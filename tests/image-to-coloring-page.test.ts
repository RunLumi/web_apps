import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildExportFilename,
  computePrintableSheetLayout,
  computeProcessSize,
  DEFAULT_SETTINGS,
  dilateInk,
  INK_COLORS,
  normalizeSettings,
  removeSpeckles,
  renderLineArt,
  rgbaToGrayscale,
  sanitizeFilenameStem,
  sanitizeTitle,
  separableGaussianBlur,
  sobelGradientMagnitude,
  validateImageFileMeta,
} from '../src/apps/image-to-coloring-page/lineArt.ts';

function makeSolidImage(
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    buf[o] = r;
    buf[o + 1] = g;
    buf[o + 2] = b;
    buf[o + 3] = a;
  }
  return buf;
}

function setPixel(
  buf: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): void {
  const o = (y * width + x) * 4;
  buf[o] = r;
  buf[o + 1] = g;
  buf[o + 2] = b;
  buf[o + 3] = a;
}

function makeFramedSquareScene(width = 100, height = 100): Uint8ClampedArray {
  const buf = makeSolidImage(width, height, 255, 255, 255);
  // Crisp dark 40x40 outline box in the center with a light-gray interior
  for (let y = 30; y < 70; y++) {
    for (let x = 30; x < 70; x++) {
      const onBorder = x < 32 || x >= 68 || y < 32 || y >= 68;
      if (onBorder) {
        setPixel(buf, width, x, y, 10, 10, 10);
      } else {
        setPixel(buf, width, x, y, 220, 220, 220);
      }
    }
  }
  // Add three isolated 1px noise dots in white space
  setPixel(buf, width, 10, 10, 0, 0, 0);
  setPixel(buf, width, 85, 12, 0, 0, 0);
  setPixel(buf, width, 14, 88, 0, 0, 0);
  return buf;
}

test('rgbaToGrayscale applies Rec.709 weights and composites alpha over white', () => {
  const rgba = new Uint8ClampedArray([
    255, 0, 0, 255,     // pure red
    0, 255, 0, 255,     // pure green
    0, 0, 255, 255,     // pure blue
    0, 0, 0, 0,         // fully transparent -> white paper (255)
    0, 0, 0, 128,       // ~50% black over white
  ]);
  const gray = rgbaToGrayscale(rgba, 5, 1);
  assert.ok(Math.abs(gray[0] - 0.2126 * 255) < 0.01);
  assert.ok(Math.abs(gray[1] - 0.7152 * 255) < 0.01);
  assert.ok(Math.abs(gray[2] - 0.0722 * 255) < 0.01);
  assert.equal(gray[3], 255);
  assert.ok(gray[4] > 125 && gray[4] < 130);
});

test('rgbaToGrayscale rejects invalid dimensions or mismatched buffer length', () => {
  assert.throws(() => rgbaToGrayscale(new Uint8ClampedArray(16), 0, 4));
  assert.throws(() => rgbaToGrayscale(new Uint8ClampedArray(12), 2, 2));
});

test('separableGaussianBlur preserves flat fields and smooths impulses', () => {
  const flat = new Float32Array(25).fill(180);
  const blurredFlat = separableGaussianBlur(flat, 5, 5, 1.2);
  for (let i = 0; i < blurredFlat.length; i++) {
    assert.ok(Math.abs(blurredFlat[i] - 180) < 0.001);
  }

  const impulse = new Float32Array(25);
  impulse[12] = 255;
  const blurredImpulse = separableGaussianBlur(impulse, 5, 5, 1.0);
  assert.ok(blurredImpulse[12] < 255 && blurredImpulse[12] > 0);
  assert.ok(blurredImpulse[11] > 0 && blurredImpulse[13] > 0);
  assert.ok(Math.abs(blurredImpulse[11] - blurredImpulse[13]) < 0.001);
});

test('sobelGradientMagnitude is zero on flat fields and peaks on step edges', () => {
  const flat = new Float32Array(36).fill(120);
  const magFlat = sobelGradientMagnitude(flat, 6, 6);
  assert.equal(magFlat.reduce((a, b) => a + b, 0), 0);

  const edge = new Float32Array(36);
  for (let y = 0; y < 6; y++) {
    for (let x = 3; x < 6; x++) {
      edge[y * 6 + x] = 255;
    }
  }
  const magEdge = sobelGradientMagnitude(edge, 6, 6);
  assert.ok(magEdge[2 * 6 + 2] > 200);
  assert.ok(magEdge[2 * 6 + 3] > 200);
  assert.equal(magEdge[2 * 6 + 1], 0);
});

test('dilateInk widens stroke thickness across levels 0..3', () => {
  const single = new Float32Array(49);
  single[3 * 7 + 3] = 1;
  const d0 = dilateInk(single, 7, 7, 0);
  const d1 = dilateInk(single, 7, 7, 1);
  const d2 = dilateInk(single, 7, 7, 2);
  const d3 = dilateInk(single, 7, 7, 3);
  const count = (m: Float32Array) => m.filter((v) => v > 0.5).length;
  assert.equal(count(d0), 1);
  assert.equal(count(d1), 5);
  assert.equal(count(d2), 9);
  assert.ok(count(d3) > 9);
});

test('removeSpeckles removes tiny isolated noise dots while keeping larger shapes', () => {
  const w = 12;
  const h = 12;
  const mask = new Float32Array(w * h);
  // 1px isolated dot
  mask[1 * w + 1] = 1;
  // 2px isolated speck
  mask[1 * w + 9] = 1;
  mask[1 * w + 10] = 1;
  // 3x3 solid square (9px) — should survive maxArea=4
  for (let y = 5; y < 8; y++) {
    for (let x = 5; x < 8; x++) {
      mask[y * w + x] = 1;
    }
  }
  const cleaned = removeSpeckles(mask, w, h, 4, 0.25);
  assert.equal(cleaned.removedComponents, 2);
  assert.equal(cleaned.removedPixels, 3);
  assert.equal(cleaned.mask[1 * w + 1], 0);
  assert.equal(cleaned.mask[1 * w + 9], 0);
  assert.equal(cleaned.mask[6 * w + 6], 1);
});

test('all four algorithms produce clean white background and crisp edges on synthetic scene', () => {
  const src = makeFramedSquareScene(100, 100);
  for (const algorithm of ['xdog', 'bold-kids', 'pencil', 'stencil'] as const) {
    const result = renderLineArt(src, 100, 100, {
      ...DEFAULT_SETTINGS,
      algorithm,
      thickness: 2,
      speckleCleanup: 2,
    });
    assert.equal(result.rgba.length, 100 * 100 * 4);
    assert.equal(result.stats.totalPixels, 10000);
    assert.ok(result.stats.inkPixels > 100, `${algorithm} should detect square border ink`);
    assert.ok(result.stats.inkCoverage > 0.01 && result.stats.inkCoverage < 0.85, `${algorithm} ink coverage out of sane range: ${result.stats.inkCoverage}`);
    assert.ok(result.stats.paperWhiteFraction > 0.3, `${algorithm} should keep white coloring space`);
    // Corner pixel (0,0) far from border must be pure white paper
    assert.equal(result.rgba[0], 255, `${algorithm} corner R`);
    assert.equal(result.rgba[1], 255, `${algorithm} corner G`);
    assert.equal(result.rgba[2], 255, `${algorithm} corner B`);
    assert.equal(result.rgba[3], 255, `${algorithm} corner A`);
  }
});

test('bold-kids produces thicker ink coverage than xdog at default thickness and cleans speckles', () => {
  const src = makeFramedSquareScene(100, 100);
  const xdog = renderLineArt(src, 100, 100, { algorithm: 'xdog', thickness: 1, speckleCleanup: 2 });
  const bold = renderLineArt(src, 100, 100, { algorithm: 'bold-kids', thickness: 2, speckleCleanup: 2 });
  assert.ok(bold.stats.inkCoverage > xdog.stats.inkCoverage);
  // Isolated noise dot at (10,10) should be cleaned away in xdog
  assert.equal(xdog.inkMask[10 * 100 + 10], 0);
});

test('thickness progression monotonically increases ink coverage', () => {
  const src = makeFramedSquareScene(100, 100);
  const t1 = renderLineArt(src, 100, 100, { algorithm: 'xdog', thickness: 1 });
  const t2 = renderLineArt(src, 100, 100, { algorithm: 'xdog', thickness: 2 });
  const t3 = renderLineArt(src, 100, 100, { algorithm: 'xdog', thickness: 3 });
  const t4 = renderLineArt(src, 100, 100, { algorithm: 'xdog', thickness: 4 });
  assert.ok(t1.stats.inkCoverage < t2.stats.inkCoverage);
  assert.ok(t2.stats.inkCoverage < t3.stats.inkCoverage);
  assert.ok(t3.stats.inkCoverage < t4.stats.inkCoverage);
});

test('ink color, invert chalkboard mode, soft shade hint, and transparent PNG background work properly', () => {
  const src = makeFramedSquareScene(100, 100);

  const blueprint = renderLineArt(src, 100, 100, { algorithm: 'xdog', inkColor: 'blueprint', thickness: 2 });
  const borderIdx = (30 * 100 + 50) * 4;
  assert.ok(blueprint.rgba[borderIdx + 2] > blueprint.rgba[borderIdx], 'blueprint ink should favor blue channel');
  assert.ok(blueprint.inkMask[30 * 100 + 50] > 0.5);
  assert.ok(INK_COLORS.blueprint.rgb[2] > INK_COLORS.blueprint.rgb[0]);

  const inverted = renderLineArt(src, 100, 100, { algorithm: 'xdog', invert: true });
  assert.equal(inverted.rgba[0], 22);
  assert.equal(inverted.rgba[1], 27);
  assert.equal(inverted.rgba[2], 34);
  assert.ok(inverted.rgba[borderIdx] > 200, 'chalkboard ink should be bright white');

  const transparent = renderLineArt(src, 100, 100, { algorithm: 'xdog', transparentBg: true });
  assert.equal(transparent.rgba[3], 0, 'white paper becomes alpha 0 in transparent mode');
  assert.ok(transparent.rgba[borderIdx + 3] > 200, 'ink remains opaque in transparent mode');

  const shaded = renderLineArt(src, 100, 100, { algorithm: 'xdog', softShadeHint: true });
  const plain = renderLineArt(src, 100, 100, { algorithm: 'xdog', softShadeHint: false });
  assert.ok(shaded.stats.inkCoverage > plain.stats.inkCoverage);
});

test('pure white image produces zero ink coverage and minimal toner rating', () => {
  const white = makeSolidImage(64, 64, 255, 255, 255);
  const res = renderLineArt(white, 64, 64, { algorithm: 'xdog' });
  assert.equal(res.stats.inkPixels, 0);
  assert.equal(res.stats.inkCoverage, 0);
  assert.equal(res.stats.paperWhiteFraction, 1);
  assert.equal(res.stats.tonerRating, 'minimal');
});

test('computePrintableSheetLayout produces exact 200 DPI dimensions for US Letter and A4', () => {
  const letter = computePrintableSheetLayout(960, 720, 'letter', true, true);
  assert.equal(letter.canvasWidth, 1700);
  assert.equal(letter.canvasHeight, 2200);
  assert.equal(letter.frameW, 1520);
  assert.equal(letter.frameH, 2020);
  assert.equal(letter.drawW, 1428);
  assert.equal(letter.drawH, 1071);

  const a4 = computePrintableSheetLayout(960, 720, 'a4', true, true);
  assert.equal(a4.canvasWidth, 1654);
  assert.equal(a4.canvasHeight, 2339);
  assert.equal(a4.frameW, 1474);
  assert.equal(a4.frameH, 2159);
  assert.equal(a4.drawW, 1382);
  assert.ok(Math.abs(a4.drawW / a4.drawH - 4 / 3) < 0.01);

  const fullNoHeader = computePrintableSheetLayout(960, 720, 'letter', false, false);
  assert.equal(fullNoHeader.headerHeight, 0);
  assert.ok(fullNoHeader.drawW > letter.drawW);
});

test('normalizeSettings clamps out-of-range inputs safely', () => {
  const clamped = normalizeSettings({
    algorithm: 'unknown' as never,
    thickness: 99,
    detail: -5,
    smoothing: 10,
    threshold: 999,
    speckleCleanup: -2,
    inkColor: 'neon' as never,
  });
  assert.equal(clamped.algorithm, 'xdog');
  assert.equal(clamped.thickness, 4);
  assert.equal(clamped.detail, 10);
  assert.equal(clamped.smoothing, 3);
  assert.equal(clamped.threshold, 95);
  assert.equal(clamped.speckleCleanup, 0);
  assert.equal(clamped.inkColor, 'black');
});

test('computeProcessSize, validateImageFileMeta, and filename/title helpers handle edge cases', () => {
  assert.deepEqual(computeProcessSize(800, 600, 1280), { width: 800, height: 600 });
  assert.deepEqual(computeProcessSize(2560, 1920, 1280), { width: 1280, height: 960 });
  assert.throws(() => computeProcessSize(0, 100));

  assert.deepEqual(validateImageFileMeta('image/png', 'cat.png', 1024), { ok: true });
  assert.deepEqual(validateImageFileMeta('', 'photo.WEBP', 2048), { ok: true });
  assert.deepEqual(validateImageFileMeta('application/pdf', 'doc.pdf', 1024), { ok: false, code: 'type' });
  assert.deepEqual(validateImageFileMeta('image/png', 'huge.png', 30 * 1024 * 1024), { ok: false, code: 'size' });
  assert.deepEqual(validateImageFileMeta('image/jpeg', 'empty.jpg', 0), { ok: false, code: 'empty' });

  assert.equal(sanitizeFilenameStem('Sunny Garden House!!.png'), 'sunny-garden-house');
  assert.equal(buildExportFilename('My Photo.jpg', 'letter-200dpi'), 'my-photo-letter-200dpi.png');
  assert.equal(sanitizeTitle('  Whale   &  Waves  '), 'Whale & Waves');
});

test('worked example numbers match exact XDoG output and printable sheet math', () => {
  const src = makeFramedSquareScene(100, 100);
  const res = renderLineArt(src, 100, 100, {
    algorithm: 'xdog',
    thickness: 2,
    detail: 58,
    smoothing: 1,
    threshold: 55,
    speckleCleanup: 2,
    softShadeHint: false,
    inkColor: 'black',
    invert: false,
  });
  const sheet = computePrintableSheetLayout(960, 720, 'letter', true, true);
  assert.equal(res.stats.totalPixels, 10000);
  assert.equal(res.stats.inkPixels, 604);
  assert.equal(res.stats.inkCoverage, 0.0604);
  assert.equal(res.stats.paperWhiteFraction, 0.9396);
  assert.equal(res.stats.removedSpeckles, 3);
  assert.equal(res.stats.tonerRating, 'minimal');
  assert.equal(sheet.canvasWidth, 1700);
  assert.equal(sheet.canvasHeight, 2200);
  assert.equal(sheet.frameW, 1520);
  assert.equal(sheet.frameH, 2020);
  assert.equal(sheet.drawX, 136);
  assert.equal(sheet.drawY, 610);
  assert.equal(sheet.drawW, 1428);
  assert.equal(sheet.drawH, 1071);
});
