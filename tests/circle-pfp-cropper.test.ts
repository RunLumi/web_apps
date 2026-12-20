import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildExportFilename,
  clampAngle,
  clampBorderWidth,
  clampPanNormalized,
  clampPanOffsetPx,
  clampRingGap,
  clampRotation,
  clampWebpQuality,
  clampZoom,
  computeBorderRadii,
  computeCoverScale,
  computeDrawTransform,
  computeGradientLine,
  computeMaxPanOffset,
  computeScaledImageSize,
  formatByteSize,
  formatResolution,
  getCanvasMimeType,
  MAX_FILE_BYTES,
  MAX_IMAGE_PIXELS,
  normalizeHexColor,
  validateExportConfig,
  validateImageDimensions,
  validateImageFileMeta,
} from '../src/apps/circle-pfp-cropper/cropper.ts';

function assertClose(actual: number, expected: number, eps = 1e-6, message?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    message ?? `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

describe('circle-pfp-cropper geometry and math', () => {
  it('matches the documented worked example exactly', () => {
    // Source: 1200x800 landscape, Output: 512x512 PNG, Ring-gap border: 12px border + 8px gap, Zoom: 1.5x, Rotation: 0°
    const radii = computeBorderRadii(512, 12, 8, 'ring');
    assert.equal(radii.scaleFactor, 1);
    assert.equal(radii.outerRadius, 256);
    assert.equal(radii.borderWidth, 12);
    assert.equal(radii.borderStrokeRadius, 250);
    assert.equal(radii.borderInnerRadius, 244);
    assert.equal(radii.ringGap, 8);
    assert.equal(radii.imageClipRadius, 236);
    assert.equal(radii.imageDiameter, 472);

    const coverScale = computeCoverScale(1200, 800, radii.imageDiameter);
    assertClose(coverScale, 0.59);

    const scaled = computeScaledImageSize(1200, 800, radii.imageDiameter, 1.5);
    assertClose(scaled.width, 1062);
    assertClose(scaled.height, 708);

    const maxPan = computeMaxPanOffset(1200, 800, radii.imageDiameter, 1.5);
    assertClose(maxPan.x, 295);
    assertClose(maxPan.y, 118);

    const dt = computeDrawTransform({
      srcWidth: 1200,
      srcHeight: 800,
      canvasSize: 512,
      clipDiameter: radii.imageDiameter,
      transform: {
        zoom: 1.5,
        rotationDeg: 0,
        flipX: false,
        flipY: false,
        panX: 0,
        panY: 0,
      },
    });
    assertClose(dt.scale, 0.885);
    assertClose(dt.drawWidth, 1062);
    assertClose(dt.drawHeight, 708);
    assert.equal(dt.offsetX, 0);
    assert.equal(dt.offsetY, 0);
  });

  it('scales border width and ring gap proportionally across output presets', () => {
    const at256 = computeBorderRadii(256, 12, 8, 'ring');
    assert.equal(at256.scaleFactor, 0.5);
    assert.equal(at256.borderWidth, 6);
    assert.equal(at256.ringGap, 4);
    assert.equal(at256.imageClipRadius, 118);

    const at1024 = computeBorderRadii(1024, 12, 8, 'ring');
    assert.equal(at1024.scaleFactor, 2);
    assert.equal(at1024.borderWidth, 24);
    assert.equal(at1024.ringGap, 16);
    assert.equal(at1024.imageClipRadius, 472);

    const at2048 = computeBorderRadii(2048, 12, 8, 'ring');
    assert.equal(at2048.scaleFactor, 4);
    assert.equal(at2048.borderWidth, 48);
    assert.equal(at2048.ringGap, 32);
    assert.equal(at2048.imageClipRadius, 944);
  });

  it('ignores ring gap for solid and gradient border styles', () => {
    const solid = computeBorderRadii(512, 16, 12, 'solid');
    assert.equal(solid.ringGap, 0);
    assert.equal(solid.imageClipRadius, 240);

    const gradient = computeBorderRadii(512, 16, 12, 'gradient');
    assert.equal(gradient.ringGap, 0);
    assert.equal(gradient.imageClipRadius, 240);
  });

  it('clamps extreme border width and invalid output sizes safely', () => {
    const clamped = computeBorderRadii(512, 999, 999, 'ring');
    assert.equal(clamped.borderWidth, 40);
    assert.equal(clamped.ringGap, 24);
    assert.ok(clamped.imageClipRadius >= 1);

    const fallback = computeBorderRadii(-10, -5, -3, 'solid');
    assert.equal(fallback.outputSize, 512);
    assert.equal(fallback.borderWidth, 0);
    assert.equal(fallback.ringGap, 0);
    assert.equal(fallback.imageClipRadius, 256);
  });

  it('computes cover scale correctly for landscape, portrait, square, and invalid inputs', () => {
    assertClose(computeCoverScale(2000, 1000, 500), 0.5);
    assertClose(computeCoverScale(1000, 2000, 500), 0.5);
    assertClose(computeCoverScale(500, 500, 500), 1);
    assert.equal(computeCoverScale(0, 500, 500), 1);
    assert.equal(computeCoverScale(500, -100, 500), 1);
    assert.equal(computeCoverScale(Number.NaN, 500, 500), 1);
  });

  it('clamps pan offsets cleanly at 0°, 90°, and arbitrary rotations', () => {
    // Square image at zoom 1 has zero pan slack
    assert.deepEqual(clampPanOffsetPx(100, -100, 800, 800, 400, 1, 0), { x: 0, y: 0 });
    assert.deepEqual(clampPanOffsetPx(100, -100, 800, 800, 400, 1, 45), { x: 0, y: 0 });

    // Landscape 1200x800 at diameter 400, zoom 1 -> scaled 600x400, maxX = 100, maxY = 0
    const clamped0 = clampPanOffsetPx(250, 90, 1200, 800, 400, 1, 0);
    assertClose(clamped0.x, 100);
    assertClose(clamped0.y, 0);

    // Rotated 90°: local X aligns with screen Y, so max vertical pan becomes 100 and horizontal becomes 0
    const clamped90 = clampPanOffsetPx(250, 250, 1200, 800, 400, 1, 90);
    assertClose(clamped90.x, 0);
    assertClose(clamped90.y, 100);

    // Normalized pan clamps symmetrically and guards NaN
    const norm = clampPanNormalized(10, -10, 1200, 800, 400, 1, 0);
    assertClose(norm.x, 0.25);
    assertClose(norm.y, 0);

    const safeNan = clampPanNormalized(Number.NaN, Number.POSITIVE_INFINITY, 1200, 800, 400, 2, 0);
    assert.deepEqual(safeNan, { x: 0, y: 0 });
  });

  it('builds complete draw transforms with flip and rotation', () => {
    const dt = computeDrawTransform({
      srcWidth: 1000,
      srcHeight: 1000,
      canvasSize: 512,
      clipDiameter: 480,
      transform: {
        zoom: 2,
        rotationDeg: 90,
        flipX: true,
        flipY: false,
        panX: 5,
        panY: -5,
      },
    });
    assert.equal(dt.centerX, 256);
    assert.equal(dt.centerY, 256);
    assert.equal(dt.scaleX, -1);
    assert.equal(dt.scaleY, 1);
    assertClose(dt.rotationRad, Math.PI / 2);
    assertClose(dt.drawWidth, 960);
    assertClose(dt.drawHeight, 960);
    // Max pan in each axis is (960 - 480) / 2 = 240
    assertClose(dt.offsetX, 240);
    assertClose(dt.offsetY, -240);
  });

  it('computes CSS-style gradient line endpoints around the avatar circle', () => {
    const up = computeGradientLine(512, 0);
    assertClose(up.x0, 256);
    assertClose(up.y0, 512);
    assertClose(up.x1, 256);
    assertClose(up.y1, 0);

    const right = computeGradientLine(512, 90);
    assertClose(right.x0, 0);
    assertClose(right.y0, 256);
    assertClose(right.x1, 512);
    assertClose(right.y1, 256);

    const down = computeGradientLine(512, 180);
    assertClose(down.x0, 256);
    assertClose(down.y0, 0);
    assertClose(down.x1, 256);
    assertClose(down.y1, 512);

    const diag = computeGradientLine(512, 135);
    assert.ok(diag.x0 < diag.x1);
    assert.ok(diag.y0 < diag.y1);
  });

  it('clamps numeric control parameters cleanly', () => {
    assert.equal(clampZoom(0.2), 1);
    assert.equal(clampZoom(9), 5);
    assert.equal(clampZoom(Number.NaN), 1);

    assert.equal(clampRotation(-300), -180);
    assert.equal(clampRotation(270), 180);
    assert.equal(clampRotation(Number.NaN), 0);

    assert.equal(clampBorderWidth(-4), 0);
    assert.equal(clampBorderWidth(12.6), 13);
    assert.equal(clampBorderWidth(80), 40);

    assert.equal(clampRingGap(-2), 0);
    assert.equal(clampRingGap(42), 24);

    assert.equal(clampAngle(-45), 315);
    assert.equal(clampAngle(450), 90);

    assert.equal(clampWebpQuality(0.1), 0.5);
    assert.equal(clampWebpQuality(1.5), 1);
    assert.equal(clampWebpQuality(Number.NaN), 0.92);
  });

  it('normalizes hex color strings with fallback handling', () => {
    assert.equal(normalizeHexColor('#ABC'), '#aabbcc');
    assert.equal(normalizeHexColor('  #6366F1 '), '#6366f1');
    assert.equal(normalizeHexColor('not-a-color', '#123456'), '#123456');
    assert.equal(normalizeHexColor('bad', 'also-bad'), '#000000');
  });
});

describe('circle-pfp-cropper validation and formatting', () => {
  it('validates image file metadata with discriminated unions', () => {
    const okRes = validateImageFileMeta('image/png', 1024);
    if (!okRes.ok) assert.fail(okRes.error);
    assert.equal(okRes.value, true);

    const badType = validateImageFileMeta('image/svg+xml', 1024);
    if (badType.ok) assert.fail('Expected invalid_type');
    assert.equal(badType.error, 'invalid_type');

    const emptyFile = validateImageFileMeta('image/jpeg', 0);
    if (emptyFile.ok) assert.fail('Expected file_too_large for zero byte file');
    assert.equal(emptyFile.error, 'file_too_large');

    const tooLarge = validateImageFileMeta('image/webp', MAX_FILE_BYTES + 1);
    if (tooLarge.ok) assert.fail('Expected file_too_large');
    assert.equal(tooLarge.error, 'file_too_large');
  });

  it('validates image dimensions and megapixel limits', () => {
    const okRes = validateImageDimensions(1920, 1080);
    if (!okRes.ok) assert.fail(okRes.error);
    assert.deepEqual(okRes.value, { width: 1920, height: 1080 });

    const zeroDim = validateImageDimensions(0, 100);
    if (zeroDim.ok) assert.fail('Expected invalid_dimensions');
    assert.equal(zeroDim.error, 'invalid_dimensions');

    const huge = validateImageDimensions(6000, 5000);
    assert.ok(6000 * 5000 > MAX_IMAGE_PIXELS);
    if (huge.ok) assert.fail('Expected too_many_pixels');
    assert.equal(huge.error, 'too_many_pixels');
  });

  it('validates export configuration and MIME mapping', () => {
    const okRes = validateExportConfig(1024, 'webp', 0.85);
    if (!okRes.ok) assert.fail(okRes.error);
    assert.deepEqual(okRes.value, { size: 1024, format: 'webp', quality: 0.85 });
    assert.equal(getCanvasMimeType(okRes.value.format), 'image/webp');
    assert.equal(getCanvasMimeType('png'), 'image/png');

    const badSize = validateExportConfig(300, 'png', 0.9);
    if (badSize.ok) assert.fail('Expected invalid_size');
    assert.equal(badSize.error, 'invalid_size');

    const badFormat = validateExportConfig(512, 'gif', 0.9);
    if (badFormat.ok) assert.fail('Expected invalid_format');
    assert.equal(badFormat.error, 'invalid_format');
  });

  it('formats resolution, byte size, and safe export filenames', () => {
    assert.equal(formatResolution(512), '512 × 512 px');
    assert.equal(formatResolution(2048), '2048 × 2048 px');
    assert.equal(formatResolution(0), '0 × 0 px');

    assert.equal(formatByteSize(0), '0 B');
    assert.equal(formatByteSize(842), '842 B');
    assert.equal(formatByteSize(2048), '2.0 KB');
    assert.equal(formatByteSize(1_572_864), '1.50 MB');

    assert.equal(buildExportFilename('My Portrait Photo.JPEG', 512, 'png'), 'my-portrait-photo-pfp-512.png');
    assert.equal(buildExportFilename('Ảnh đại diện.png', 1024, 'webp'), 'ảnh-đại-diện-pfp-1024.webp');
    assert.equal(buildExportFilename('...!!!', 256, 'png'), 'avatar-pfp-256.png');
  });
});
