import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAffineMatrix,
  buildOutputFilename,
  buildStoreZipBytes,
  buildTransformMatrix,
  clampQualityPct,
  clampStraightenDeg,
  computeExportGeometry,
  computeLargestInscribedRect,
  computeRotatedBoundingBox,
  crc32,
  dedupeFilenames,
  DEFAULT_TRANSFORM,
  formatByteSize,
  isTransformModified,
  MAX_BATCH_FILES,
  MAX_FILE_BYTES,
  normalizeImageMime,
  normalizeQuarterTurn,
  resolveOutputMime,
  rotateTransformBy180,
  rotateTransformBy90,
  sanitizeSuffix,
  summarizeTransformBadges,
  toggleFlipHorizontal,
  toggleFlipVertical,
  validateBatchAdmission,
  validateImageFileMeta,
} from '../src/apps/bulk-image-flip-rotate/transform.ts';

describe('bulk-image-flip-rotate transform helpers', () => {
  it('normalizes quarter turns and steps CW, CCW, and 180° accurately', () => {
    assert.equal(normalizeQuarterTurn(0), 0);
    assert.equal(normalizeQuarterTurn(90), 90);
    assert.equal(normalizeQuarterTurn(360), 0);
    assert.equal(normalizeQuarterTurn(-90), 270);
    assert.equal(normalizeQuarterTurn(450), 90);
    assert.equal(normalizeQuarterTurn(Number.NaN), 0);

    const cw = rotateTransformBy90(DEFAULT_TRANSFORM, 'cw');
    assert.equal(cw.rotationDeg, 90);
    const cw2 = rotateTransformBy90(cw, 'cw');
    assert.equal(cw2.rotationDeg, 180);
    const ccw = rotateTransformBy90(DEFAULT_TRANSFORM, 'ccw');
    assert.equal(ccw.rotationDeg, 270);
    const flipped180 = rotateTransformBy180(cw);
    assert.equal(flipped180.rotationDeg, 270);
  });

  it('toggles horizontal and vertical flips and summarizes badges cleanly', () => {
    assert.equal(isTransformModified(DEFAULT_TRANSFORM), false);
    const h = toggleFlipHorizontal(DEFAULT_TRANSFORM);
    assert.equal(h.flipH, true);
    assert.equal(h.flipV, false);
    assert.equal(isTransformModified(h), true);

    const hv = toggleFlipVertical(h);
    assert.equal(hv.flipH, true);
    assert.equal(hv.flipV, true);

    const badges = summarizeTransformBadges({
      rotationDeg: 90,
      straightenDeg: -3.5,
      flipH: true,
      flipV: true,
    });
    assert.deepEqual(badges, {
      rotationLabel: '90°',
      straightenLabel: '-3.5°',
      hasFlipH: true,
      hasFlipV: true,
      isModified: true,
    });

    const posBadges = summarizeTransformBadges({
      rotationDeg: 0,
      straightenDeg: 4.5,
      flipH: false,
      flipV: false,
    });
    assert.equal(posBadges.straightenLabel, '+4.5°');
    assert.equal(posBadges.rotationLabel, '');
  });

  it('clamps straighten angles to [-45, 45] in 0.5° steps and clamps quality', () => {
    assert.equal(clampStraightenDeg(60), 45);
    assert.equal(clampStraightenDeg(-60), -45);
    assert.equal(clampStraightenDeg(3.24), 3);
    assert.equal(clampStraightenDeg(3.26), 3.5);
    assert.equal(clampStraightenDeg(-0), 0);
    assert.equal(clampStraightenDeg(Number.POSITIVE_INFINITY), 0);

    assert.equal(clampQualityPct(5), 10);
    assert.equal(clampQualityPct(120), 100);
    assert.equal(clampQualityPct(84.6), 85);
    assert.equal(clampQualityPct(Number.NaN), 90);
  });

  it('matches exact right-angle rotated bounding boxes without floating-point drift', () => {
    const r0 = computeRotatedBoundingBox(1200, 800, 0);
    assert.equal(r0.roundedWidth, 1200);
    assert.equal(r0.roundedHeight, 800);

    const r90 = computeRotatedBoundingBox(1200, 800, 90);
    assert.equal(r90.width, 800);
    assert.equal(r90.height, 1200);
    assert.equal(r90.roundedWidth, 800);
    assert.equal(r90.roundedHeight, 1200);

    const r180 = computeRotatedBoundingBox(1200, 800, 180);
    assert.equal(r180.roundedWidth, 1200);
    assert.equal(r180.roundedHeight, 800);

    const r45Square = computeRotatedBoundingBox(1000, 1000, 45);
    assert.ok(Math.abs(r45Square.width - 1000 * Math.SQRT2) < 1e-6);
    assert.ok(Math.abs(r45Square.height - 1000 * Math.SQRT2) < 1e-6);
  });

  it('reproduces the worked example (horizon.png 1200×800 straightened by +5°)', () => {
    const fullGeom = computeExportGeometry(
      1200,
      800,
      { rotationDeg: 0, straightenDeg: 5, flipH: false, flipV: false },
      false,
    );
    assert.equal(fullGeom.rotatedWidth, 1265);
    assert.equal(fullGeom.rotatedHeight, 902);
    assert.equal(fullGeom.outputWidth, 1265);
    assert.equal(fullGeom.outputHeight, 902);
    assert.equal(fullGeom.autoCropped, false);

    const cropGeom = computeExportGeometry(
      1200,
      800,
      { rotationDeg: 0, straightenDeg: 5, flipH: false, flipV: false },
      true,
    );
    assert.equal(cropGeom.autoCropped, true);
    assert.ok(Math.abs(cropGeom.cropRect.scale - 0.8874) < 0.0005);
    assert.equal(cropGeom.outputWidth, 1065);
    assert.equal(cropGeom.outputHeight, 710);
    assert.ok(Math.abs(cropGeom.areaRetainedFraction - 0.7874) < 0.0005);

    const outName = buildOutputFilename('horizon.png', '_rotated', 'image/webp');
    assert.equal(outName, 'horizon_rotated.webp');
  });

  it('guarantees inscribed auto-crop corners stay inside rotated source bounds', () => {
    const cases: Array<[number, number, number]> = [
      [1200, 800, 4.5],
      [1200, 800, -12.5],
      [900, 1200, 22],
      [1000, 1000, 45],
      [1920, 1080, 1.5],
    ];
    for (const [w, h, deg] of cases) {
      const rect = computeLargestInscribedRect(w, h, deg);
      const rad = (Math.abs(deg) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const hx = rect.width / 2;
      const hy = rect.height / 2;

      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const px = sx * hx;
          const py = sy * hy;
          const ux = px * cos + py * sin;
          const uy = -px * sin + py * cos;
          assert.ok(
            Math.abs(ux) <= w / 2 + 1e-6 && Math.abs(uy) <= h / 2 + 1e-6,
            `Corner (${px},${py}) outside for ${w}x${h}@${deg}°`,
          );
        }
      }
      assert.ok(Math.abs(rect.width / rect.height - w / h) < 1e-6);
    }
  });

  it('computes exact 2D affine matrices for flip, rotate, and combined ops', () => {
    const flipM = buildTransformMatrix(100, 50, 100, 50, {
      rotationDeg: 0,
      straightenDeg: 0,
      flipH: true,
      flipV: false,
    });
    assert.deepEqual(applyAffineMatrix(flipM, 0, 0), { x: 100, y: 0 });
    assert.deepEqual(applyAffineMatrix(flipM, 100, 50), { x: 0, y: 50 });

    const rot90M = buildTransformMatrix(100, 50, 50, 100, {
      rotationDeg: 90,
      straightenDeg: 0,
      flipH: false,
      flipV: false,
    });
    assert.deepEqual(applyAffineMatrix(rot90M, 0, 0), { x: 50, y: 0 });
    assert.deepEqual(applyAffineMatrix(rot90M, 100, 0), { x: 50, y: 100 });
    assert.deepEqual(applyAffineMatrix(rot90M, 0, 50), { x: 0, y: 0 });

    const bothM = buildTransformMatrix(100, 50, 100, 50, {
      rotationDeg: 180,
      straightenDeg: 0,
      flipH: true,
      flipV: true,
    });
    // 180° rotation + flipH + flipV cancels back to identity!
    assert.deepEqual(applyAffineMatrix(bothM, 12, 34), { x: 12, y: 34 });
  });

  it('validates files, batch caps, suffixes, MIME resolution, and deduplication', () => {
    assert.equal(normalizeImageMime('image/jpg', 'a.dat'), 'image/jpeg');
    assert.equal(normalizeImageMime('', 'photo.WEBP'), 'image/webp');
    assert.equal(normalizeImageMime('image/gif', 'anim.gif'), null);

    assert.deepEqual(validateImageFileMeta('empty.png', 'image/png', 0), {
      ok: false,
      error: 'empty',
    });
    assert.deepEqual(validateImageFileMeta('huge.png', 'image/png', MAX_FILE_BYTES + 1), {
      ok: false,
      error: 'too_large',
    });
    assert.deepEqual(validateImageFileMeta('doc.pdf', 'application/pdf', 1024), {
      ok: false,
      error: 'unsupported_type',
    });
    assert.deepEqual(validateImageFileMeta('ok.jpg', 'image/jpeg', 2048), {
      ok: true,
      mime: 'image/jpeg',
    });

    assert.deepEqual(validateBatchAdmission(38, 5, MAX_BATCH_FILES), {
      acceptedCount: 2,
      rejectedCount: 3,
    });
    assert.deepEqual(validateBatchAdmission(0, 4, MAX_BATCH_FILES), {
      acceptedCount: 4,
      rejectedCount: 0,
    });

    assert.equal(resolveOutputMime('image/png', 'original'), 'image/png');
    assert.equal(resolveOutputMime('image/png', 'image/jpeg'), 'image/jpeg');
    assert.equal(sanitizeSuffix(' /_bad:name*? '), '_badname');
    assert.equal(buildOutputFilename('cat.JPG', '_flipped', 'image/png'), 'cat_flipped.png');

    assert.deepEqual(
      dedupeFilenames(['photo_rotated.jpg', 'PHOTO_ROTATED.JPG', 'photo_rotated.jpg']),
      ['photo_rotated.jpg', 'PHOTO_ROTATED (2).JPG', 'photo_rotated (3).jpg'],
    );
    assert.equal(formatByteSize(0), '0 B');
    assert.equal(formatByteSize(1536), '1.5 KB');
    assert.equal(formatByteSize(2 * 1024 * 1024), '2.00 MB');
  });

  it('computes the standard IEEE 802.3 CRC-32 test vector', () => {
    const encoder = new TextEncoder();
    assert.equal(crc32(encoder.encode('123456789')), 0xcbf43926);
    assert.equal(crc32(new Uint8Array(0)), 0x00000000);
  });

  it('builds valid STORE ZIP archives with UTF-8 names, CRC checks, and deduping', () => {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const payloadA = encoder.encode('hello-image-bytes');
    const payloadB = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    const zip = buildStoreZipBytes([
      { name: 'ảnh-mẫu.png', data: payloadA },
      { name: 'ảnh-mẫu.png', data: payloadB },
    ]);
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

    // Local Header #1
    assert.equal(view.getUint32(0, true), 0x04034b50);
    assert.equal(view.getUint16(6, true), 0x0800); // UTF-8 flag
    assert.equal(view.getUint16(8, true), 0); // STORE method
    assert.equal(view.getUint32(14, true), crc32(payloadA));
    assert.equal(view.getUint32(18, true), payloadA.length);
    const name1Len = view.getUint16(26, true);
    const name1 = decoder.decode(zip.subarray(30, 30 + name1Len));
    assert.equal(name1, 'ảnh-mẫu.png');
    assert.deepEqual(zip.subarray(30 + name1Len, 30 + name1Len + payloadA.length), payloadA);

    // Local Header #2 (auto-deduplicated!)
    const offset2 = 30 + name1Len + payloadA.length;
    assert.equal(view.getUint32(offset2, true), 0x04034b50);
    assert.equal(view.getUint32(offset2 + 14, true), crc32(payloadB));
    const name2Len = view.getUint16(offset2 + 26, true);
    const name2 = decoder.decode(zip.subarray(offset2 + 30, offset2 + 30 + name2Len));
    assert.equal(name2, 'ảnh-mẫu (2).png');

    // End of Central Directory Record (last 22 bytes)
    const eocd = zip.length - 22;
    assert.equal(view.getUint32(eocd, true), 0x06054b50);
    assert.equal(view.getUint16(eocd + 8, true), 2);
    assert.equal(view.getUint16(eocd + 10, true), 2);
    const cdOffset = view.getUint32(eocd + 16, true);
    assert.equal(view.getUint32(cdOffset, true), 0x02014b50);

    // Empty ZIP still produces a valid 22-byte EOCD
    const emptyZip = buildStoreZipBytes([]);
    assert.equal(emptyZip.length, 22);
    const emptyView = new DataView(emptyZip.buffer);
    assert.equal(emptyView.getUint32(0, true), 0x06054b50);
    assert.equal(emptyView.getUint16(10, true), 0);
  });
});
