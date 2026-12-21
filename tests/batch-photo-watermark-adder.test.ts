import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANCHOR_POINTS,
  buildCanvasFontCss,
  buildOutputFilename,
  clamp,
  computeAnchorPosition,
  computeLogoDimensions,
  computePillMetrics,
  computeProportionalFontSize,
  computeSafeMarginPx,
  computeTileGrid,
  dedupeFilenames,
  formatByteSize,
  hexToRgba,
  isValidHexColor,
  MAX_BATCH_FILES,
  MAX_LOGO_BYTES,
  MAX_PHOTO_BYTES,
  MAX_TILES,
  normalizeHexColor,
  sanitizeFilenameSuffix,
  validateBatchAdmission,
  validateLogoFileMeta,
  validatePhotoFileMeta,
  WATERMARK_PRESETS,
} from '../src/apps/batch-photo-watermark-adder/watermark.ts';

describe('batch-photo-watermark-adder pure logic', () => {
  it('matches the worked example across 4000px and 640px photos', () => {
    const fs4k = computeProportionalFontSize(4000, 4);
    const fsWeb = computeProportionalFontSize(640, 4);
    const margin4k = computeSafeMarginPx(4000, 2667, 4);
    const marginWeb = computeSafeMarginPx(640, 427, 4);

    assert.equal(fs4k, 160);
    assert.equal(fsWeb, 25.6);
    assert.equal(fs4k / fsWeb, 4000 / 640);
    assert.equal(margin4k, 107);
    assert.equal(marginWeb, 17);
    assert.equal(
      buildOutputFilename('coastal-ridge.jpg', '-wm', 'image/webp'),
      'coastal-ridge-wm.webp',
    );
  });

  it('enforces minimum legible font size on very small images and clamps percentage', () => {
    assert.equal(computeProportionalFontSize(120, 1), 8);
    assert.equal(computeProportionalFontSize(1000, 99), 180);
    assert.equal(computeProportionalFontSize(1000, -5), 10);
  });

  it('positions all 9 anchors accurately and symmetrically', () => {
    const imgW = 1000;
    const imgH = 800;
    const stampW = 200;
    const stampH = 50;
    const marginPct = 5; // min(1000, 800) * 0.05 = 40px

    const results = new Map(
      ANCHOR_POINTS.map((anchor) => [
        anchor,
        computeAnchorPosition(imgW, imgH, stampW, stampH, anchor, marginPct, 0),
      ]),
    );

    assert.equal(results.size, 9);

    const tl = results.get('top-left')!;
    const tc = results.get('top-center')!;
    const tr = results.get('top-right')!;
    const ml = results.get('middle-left')!;
    const c = results.get('center')!;
    const mr = results.get('middle-right')!;
    const bl = results.get('bottom-left')!;
    const bc = results.get('bottom-center')!;
    const br = results.get('bottom-right')!;

    assert.equal(tl.marginPx, 40);
    assert.equal(tl.centerX, 140);
    assert.equal(tl.centerY, 65);
    assert.equal(tl.clamped, false);

    assert.equal(tc.centerX, 500);
    assert.equal(tc.centerY, 65);

    assert.equal(tr.centerX, 860);
    assert.equal(tr.centerY, 65);

    assert.equal(ml.centerX, 140);
    assert.equal(ml.centerY, 400);

    assert.equal(c.centerX, 500);
    assert.equal(c.centerY, 400);

    assert.equal(mr.centerX, 860);
    assert.equal(mr.centerY, 400);

    assert.equal(bl.centerX, 140);
    assert.equal(bl.centerY, 735);

    assert.equal(bc.centerX, 500);
    assert.equal(bc.centerY, 735);

    assert.equal(br.centerX, 860);
    assert.equal(br.centerY, 735);

    // Symmetry check
    assert.equal(tl.centerX + br.centerX, imgW);
    assert.equal(tl.centerY + br.centerY, imgH);
  });

  it('expands bounding box for rotated stamps and clamps oversized stamps safely', () => {
    const rotated = computeAnchorPosition(1200, 900, 200, 60, 'bottom-right', 4, -30);
    assert.ok(rotated.bboxWidth > 200);
    assert.ok(rotated.bboxHeight > 60);
    assert.ok(rotated.centerX + rotated.bboxWidth / 2 <= 1200);
    assert.ok(rotated.centerY + rotated.bboxHeight / 2 <= 900);

    const oversized = computeAnchorPosition(400, 300, 600, 400, 'top-left', 10, 0);
    assert.equal(oversized.centerX, 200);
    assert.equal(oversized.centerY, 150);
    assert.equal(oversized.clamped, true);
  });

  it('scales logos proportionally and caps height for tall signatures', () => {
    const wide = computeLogoDimensions(2000, 1333, 500, 100, 20);
    assert.equal(wide.width, 400);
    assert.equal(wide.height, 80);
    assert.equal(wide.scaleRatio, 0.2);

    const tall = computeLogoDimensions(1000, 600, 100, 1000, 20);
    assert.equal(tall.height, 510); // 85% of 600
    assert.equal(tall.width, 51);
  });

  it('computes pill metrics and valid CSS font strings', () => {
    const pill = computePillMetrics(200, 40);
    assert.ok(pill.width > 200);
    assert.ok(pill.height > 40);
    assert.equal(pill.radius, Number((pill.height / 2).toFixed(2)));

    const css = buildCanvasFontCss('mono', 32, true, true);
    assert.ok(css.startsWith('italic 700 32px '));
    assert.ok(css.includes('monospace'));
  });

  it('generates diagonal tile grids with brick stagger offset and safety cap', () => {
    const unstaggered = computeTileGrid(1600, 1066, 220, 50, 0, 25, 20, false);
    const staggered = computeTileGrid(1600, 1066, 220, 50, 0, 25, 20, true);

    assert.ok(unstaggered.count > 0);
    assert.ok(staggered.count > 0);

    const row1Un = unstaggered.points.find((p) => p.row === 1 && p.col === 0)!;
    const row1St = staggered.points.find((p) => p.row === 1 && p.col === 0)!;
    assert.ok(row1Un && row1St);
    assert.equal(Number((row1St.x - row1Un.x).toFixed(2)), Number((staggered.stepX / 2).toFixed(2)));

    // Tilted grid covers near center and outer corners
    const angled = computeTileGrid(1600, 1066, 240, 56, -30, 22, 18, true);
    assert.ok(angled.count >= 6);
    assert.ok(angled.angleRad < 0);

    // Dense grid at minimum spacing stays bounded well within MAX_TILES
    const dense = computeTileGrid(4000, 4000, 20, 10, -25, 10, 8, true);
    assert.ok(dense.count > 80 && dense.count <= MAX_TILES);
    assert.equal(dense.capped, false);
    const radius = Math.hypot(20, 10) / 2;
    for (const pt of dense.points) {
      assert.ok(pt.x + radius >= 0 && pt.x - radius <= 4000);
      assert.ok(pt.y + radius >= 0 && pt.y - radius <= 4000);
    }
  });

  it('formats, sanitizes, and deduplicates output filenames cleanly', () => {
    assert.equal(sanitizeFilenameSuffix('  my:mark*2026  '), 'mymark2026');
    assert.equal(sanitizeFilenameSuffix('my mark 2026'), 'my-mark-2026');
    assert.equal(
      buildOutputFilename('IMG 001.raw.JPEG', ' _wm ', 'image/png'),
      'IMG-001.raw_wm.png',
    );
    assert.equal(buildOutputFilename('portrait', '-proof', 'image/jpeg'), 'portrait-proof.jpg');
    assert.deepEqual(
      dedupeFilenames(['shot-wm.jpg', 'shot-wm.jpg', 'Shot-WM.jpg', 'other-wm.jpg']),
      ['shot-wm.jpg', 'shot-wm-2.jpg', 'Shot-WM-3.jpg', 'other-wm.jpg'],
    );
  });

  it('validates hex colors, rgba conversion, and numeric clamping', () => {
    assert.equal(isValidHexColor('#fff'), true);
    assert.equal(isValidHexColor('#0F172A'), true);
    assert.equal(isValidHexColor('0F172A'), false);
    assert.equal(isValidHexColor('#12345'), false);
    assert.equal(normalizeHexColor('#abc'), '#AABBCC');
    assert.equal(normalizeHexColor('bad', '#FFFFFF'), '#FFFFFF');
    assert.equal(hexToRgba('#0F172A', 0.5), 'rgba(15, 23, 42, 0.5)');
    assert.equal(clamp(NaN, 5, 10), 5);
    assert.equal(clamp(20, 5, 10), 10);
  });

  it('validates photo files, logo files, batch queue limits, and byte formatting', () => {
    assert.deepEqual(validatePhotoFileMeta('shot.jpg', 'image/jpeg', 1024), { ok: true });
    assert.deepEqual(validatePhotoFileMeta('shot.webp', '', 1024), { ok: true });
    assert.deepEqual(validatePhotoFileMeta('empty.png', 'image/png', 0), {
      ok: false,
      error: 'empty',
    });
    assert.deepEqual(validatePhotoFileMeta('huge.png', 'image/png', MAX_PHOTO_BYTES + 1), {
      ok: false,
      error: 'too_large',
    });
    assert.deepEqual(validatePhotoFileMeta('doc.pdf', 'application/pdf', 2000), {
      ok: false,
      error: 'unsupported_type',
    });

    assert.deepEqual(validateLogoFileMeta('sig.svg', 'image/svg+xml', 512), { ok: true });
    assert.deepEqual(validateLogoFileMeta('sig.jpg', 'image/jpeg', 512), {
      ok: false,
      error: 'unsupported_type',
    });
    assert.deepEqual(validateLogoFileMeta('big.png', 'image/png', MAX_LOGO_BYTES + 1), {
      ok: false,
      error: 'too_large',
    });

    assert.deepEqual(validateBatchAdmission(25, 10), {
      acceptedCount: 5,
      rejectedCount: 5,
      limitReached: true,
    });
    assert.deepEqual(validateBatchAdmission(0, MAX_BATCH_FILES), {
      acceptedCount: MAX_BATCH_FILES,
      rejectedCount: 0,
      limitReached: true,
    });
    assert.deepEqual(validateBatchAdmission(2, 3), {
      acceptedCount: 3,
      rejectedCount: 0,
      limitReached: false,
    });

    assert.equal(formatByteSize(0), '0 B');
    assert.equal(formatByteSize(512), '512 B');
    assert.equal(formatByteSize(2048), '2.0 KB');
    assert.equal(formatByteSize(2 * 1024 * 1024), '2.00 MB');
  });

  it('provides 4 distinct valid watermark presets', () => {
    assert.equal(WATERMARK_PRESETS.length, 4);
    const ids = new Set(WATERMARK_PRESETS.map((p) => p.id));
    assert.equal(ids.size, 4);
    for (const preset of WATERMARK_PRESETS) {
      if (preset.settings.colorHex) {
        assert.equal(isValidHexColor(preset.settings.colorHex), true);
      }
      if (preset.settings.badgeHex) {
        assert.equal(isValidHexColor(preset.settings.badgeHex), true);
      }
    }
  });
});
