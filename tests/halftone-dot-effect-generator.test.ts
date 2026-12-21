import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyToneCurve,
  BAYER_4X4,
  bayerThreshold,
  buildDotSvgElement,
  buildHalftonePlates,
  buildHalftoneSvg,
  clampSettings,
  CMYK_SCREEN_ANGLES,
  computeHalftoneStats,
  DEFAULT_SETTINGS,
  densityToRadius,
  DOT_SHAPES,
  escapeXml,
  floydSteinbergDitherGray,
  generatePlateDots,
  hexToRgb,
  MAX_FILE_BYTES,
  MAX_PIXELS,
  normalizeHexColor,
  renderBayerDitherPixels,
  rgbLuminance,
  rgbToCmyk,
  rotatePoint,
  validateImageDimensions,
  validateImageFileMeta,
  type HalftoneSettings,
} from '../src/apps/halftone-dot-effect-generator/halftone.ts';

function solidRgba(width: number, height: number, r: number, g: number, b: number, a = 255): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    buf[i * 4] = r;
    buf[i * 4 + 1] = g;
    buf[i * 4 + 2] = b;
    buf[i * 4 + 3] = a;
  }
  return buf;
}

test('worked example: RGB (64, 128, 192) CMYK separation & dot radii match exact math', () => {
  const cmyk = rgbToCmyk(64, 128, 192);
  assert.ok(Math.abs(cmyk.k - 63 / 255) < 1e-6);
  assert.ok(Math.abs(cmyk.c - 128 / 192) < 1e-6);
  assert.ok(Math.abs(cmyk.m - 64 / 192) < 1e-6);
  assert.equal(cmyk.y, 0);

  const cellSize = 8;
  const minR = 0;
  const maxR = 0.6;
  const rC = densityToRadius(cmyk.c, cellSize, minR, maxR, false);
  const rM = densityToRadius(cmyk.m, cellSize, minR, maxR, false);
  const rY = densityToRadius(cmyk.y, cellSize, minR, maxR, false);
  const rK = densityToRadius(cmyk.k, cellSize, minR, maxR, false);

  assert.equal(Number(rC.toFixed(2)), 3.92);
  assert.equal(Number(rM.toFixed(2)), 2.77);
  assert.equal(rY, 0);
  assert.equal(Number(rK.toFixed(2)), 2.39);
});

test('RGB -> CMYK edge cases: white, black, and primaries', () => {
  assert.deepEqual(rgbToCmyk(255, 255, 255), { c: 0, m: 0, y: 0, k: 0 });
  assert.deepEqual(rgbToCmyk(0, 0, 0), { c: 0, m: 0, y: 0, k: 1 });
  assert.deepEqual(rgbToCmyk(255, 0, 0), { c: 0, m: 1, y: 1, k: 0 });
  assert.deepEqual(rgbToCmyk(0, 255, 0), { c: 1, m: 0, y: 1, k: 0 });
  assert.deepEqual(rgbToCmyk(0, 0, 255), { c: 1, m: 1, y: 0, k: 0 });
});

test('hex normalization and Rec. 709 luminance bounds', () => {
  assert.equal(normalizeHexColor('#ABC', '#000000'), '#aabbcc');
  assert.equal(normalizeHexColor('1D4ED8', '#000000'), '#1d4ed8');
  assert.equal(normalizeHexColor('bad-hex', '#123456'), '#123456');
  assert.deepEqual(hexToRgb('#0f172a'), { r: 15, g: 23, b: 42 });
  assert.equal(rgbLuminance(0, 0, 0), 0);
  assert.ok(Math.abs(rgbLuminance(255, 255, 255) - 1) < 1e-12);
  assert.ok(rgbLuminance(0, 255, 0) > rgbLuminance(255, 0, 0));
});

test('tone curve preserves neutral values and stays clamped within [0, 1]', () => {
  assert.ok(Math.abs(applyToneCurve(0.42, 0, 0, 1) - 0.42) < 1e-6);
  assert.equal(applyToneCurve(-0.5, 100, -100, 0.4), 0);
  assert.equal(applyToneCurve(1.5, 100, 100, 2.4), 1);
  assert.ok(applyToneCurve(0.5, 0, 0, 2) > applyToneCurve(0.5, 0, 0, 0.5));
});

test('densityToRadius enforces area-proportional sqrt math, bounds, and invert mode', () => {
  assert.equal(densityToRadius(0, 10, 0, 0.6, false), 0);
  assert.equal(densityToRadius(1, 10, 0, 0.6, false), 6);
  assert.ok(Math.abs(densityToRadius(0.25, 10, 0, 0.6, false) - 3) < 1e-6);
  assert.equal(densityToRadius(0, 10, 0, 0.6, true), 6);
  assert.equal(densityToRadius(1, 10, 0, 0.6, true), 0);
  // Clamped even with extreme inputs
  assert.ok(densityToRadius(5, 100, 0, 2, false) <= 32 * 0.85 + 1e-9);
  assert.ok(densityToRadius(-5, 1, 0.1, 0.5, false) >= 4 * 0.1 - 1e-9);
});

test('screen-angle rotation symmetry & true CMYK rosette plate angles', () => {
  const cx = 50;
  const cy = 50;
  const p = { x: 80, y: 60 };
  const r90 = rotatePoint(p.x, p.y, cx, cy, Math.PI / 2);
  const r180 = rotatePoint(r90.x, r90.y, cx, cy, Math.PI / 2);
  const r360 = rotatePoint(r180.x, r180.y, cx, cy, Math.PI);
  assert.ok(Math.abs(r360.x - p.x) < 1e-6);
  assert.ok(Math.abs(r360.y - p.y) < 1e-6);

  assert.deepEqual(CMYK_SCREEN_ANGLES, { c: 15, m: 75, y: 0, k: 45 });

  const pixels = solidRgba(40, 40, 80, 110, 160);
  const cmykPlates = buildHalftonePlates(pixels, 40, 40, { ...DEFAULT_SETTINGS, mode: 'cmyk', cellSize: 8 });
  assert.equal(cmykPlates.length, 4);
  const angleByKey = Object.fromEntries(cmykPlates.map((pl) => [pl.key, pl.angleDeg]));
  assert.equal(angleByKey.c, 15);
  assert.equal(angleByKey.m, 75);
  assert.equal(angleByKey.y, 0);
  assert.equal(angleByKey.k, 45);
});

test('buildHalftonePlates produces expected plates for mono, duotone, and bayer', () => {
  const pixels = solidRgba(36, 36, 60, 80, 120);
  const mono = buildHalftonePlates(pixels, 36, 36, { ...DEFAULT_SETTINGS, mode: 'mono', cellSize: 8, angleDeg: 30 });
  assert.equal(mono.length, 1);
  assert.equal(mono[0].angleDeg, 30);
  assert.ok(mono[0].dots.length > 0);

  const duo = buildHalftonePlates(pixels, 36, 36, {
    ...DEFAULT_SETTINGS,
    mode: 'duotone',
    cellSize: 8,
    angleDeg: 15,
    misregisterPx: 2,
  });
  assert.equal(duo.length, 2);
  const duoAngles = duo.map((p) => p.angleDeg).sort((a, b) => a - b);
  assert.deepEqual(duoAngles, [15, 45]);

  const bayer = buildHalftonePlates(pixels, 36, 36, { ...DEFAULT_SETTINGS, mode: 'bayer' });
  assert.equal(bayer.length, 0);
});

test('generatePlateDots leaves pure white empty and caps dots within bounds', () => {
  const white = solidRgba(32, 32, 255, 255, 255);
  const settings: HalftoneSettings = {
    ...DEFAULT_SETTINGS,
    contrast: 0,
    brightness: 0,
    gamma: 1,
    minRadiusRatio: 0,
    invert: false,
    cellSize: 8,
  };
  assert.equal(generatePlateDots(white, 32, 32, 'mono', 45, settings).length, 0);

  const black = solidRgba(32, 32, 0, 0, 0);
  const dots = generatePlateDots(black, 32, 32, 'mono', 45, settings);
  assert.ok(dots.length > 0);
  for (const d of dots) {
    assert.ok(d.radius > 0 && d.radius <= settings.cellSize * settings.maxRadiusRatio + 1e-9);
  }
});

test('Bayer 4x4 matrix contains all integers 0..15 and dithers crisply to ink/paper', () => {
  const flat = BAYER_4X4.flat().slice().sort((a, b) => a - b);
  assert.deepEqual(flat, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  for (let y = -4; y < 8; y += 1) {
    for (let x = -4; x < 8; x += 1) {
      const t = bayerThreshold(x, y);
      assert.ok(t > 0 && t < 1);
    }
  }
  assert.equal(bayerThreshold(-1, -1), bayerThreshold(3, 3));

  const midGray = solidRgba(16, 16, 128, 128, 128);
  const out = renderBayerDitherPixels(midGray, 16, 16, {
    ...DEFAULT_SETTINGS,
    mode: 'bayer',
    cellSize: 4,
    contrast: 0,
    brightness: 0,
    gamma: 1,
    paperHex: '#ffffff',
    inkHex: '#000000',
  });
  assert.equal(out.length, 16 * 16 * 4);
  let inkPixels = 0;
  let paperPixels = 0;
  for (let i = 0; i < 16 * 16; i += 1) {
    const r = out[i * 4];
    const g = out[i * 4 + 1];
    const b = out[i * 4 + 2];
    if (r === 0 && g === 0 && b === 0) inkPixels += 1;
    else if (r === 255 && g === 255 && b === 255) paperPixels += 1;
    else assert.fail(`Unexpected intermediate pixel rgb(${r},${g},${b})`);
  }
  assert.ok(inkPixels > 0 && paperPixels > 0);
});

test('floydSteinbergDitherGray outputs strictly binary 0/255 values', () => {
  const w = 16;
  const h = 16;
  const luma = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      luma[y * w + x] = Math.round(((x + y) / (w + h - 2)) * 255);
    }
  }
  const res = floydSteinbergDitherGray(luma, w, h);
  assert.equal(res.length, w * h);
  for (const val of res) {
    assert.ok(val === 0 || val === 255);
  }
});

test('vector SVG builder escapes XML, supports all 5 shapes, and enforces element cap', () => {
  assert.equal(
    escapeXml(`<script attr="x" alt='y'>&`),
    '&lt;script attr=&quot;x&quot; alt=&apos;y&apos;&gt;&amp;',
  );

  const sampleDot = { x: 12.5, y: 20, radius: 3.2, density: 0.5, angleDeg: 45 };
  for (const shape of DOT_SHAPES) {
    const el = buildDotSvgElement(sampleDot, shape, 8);
    assert.ok(el.startsWith('<') && el.endsWith('/>'));
  }

  const pixels = solidRgba(40, 40, 40, 40, 40);
  const settings = { ...DEFAULT_SETTINGS, mode: 'mono' as const, cellSize: 8 };
  const plates = buildHalftonePlates(pixels, 40, 40, settings);
  const full = buildHalftoneSvg(plates, 40, 40, settings);
  assert.equal(full.truncated, false);
  assert.equal(full.elementCount, plates[0].dots.length);
  assert.ok(full.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(!full.svg.includes('<title'));
  assert.ok(!full.svg.includes('dir='));

  const capped = buildHalftoneSvg(plates, 40, 40, settings, 5);
  assert.equal(capped.truncated, true);
  assert.equal(capped.elementCount, 5);

  const stats = computeHalftoneStats(plates, 40, 40);
  assert.equal(stats.plateCount, 1);
  assert.equal(stats.totalDots, plates[0].dots.length);
  assert.ok(stats.inkCoverageFraction > 0 && stats.inkCoverageFraction <= 1);
});

test('file metadata, dimensions, and settings clamping enforce safety bounds', () => {
  assert.deepEqual(validateImageFileMeta('image/png', 1024), { ok: true, value: true });
  assert.deepEqual(validateImageFileMeta('image/gif', 1024), { ok: false, error: 'invalid_type' });
  assert.deepEqual(validateImageFileMeta('image/jpeg', 0), { ok: false, error: 'invalid_size' });
  assert.deepEqual(validateImageFileMeta('image/webp', MAX_FILE_BYTES + 1), { ok: false, error: 'invalid_size' });

  assert.deepEqual(validateImageDimensions(800, 600), { ok: true, value: { width: 800, height: 600 } });
  assert.deepEqual(validateImageDimensions(0, 600), { ok: false, error: 'invalid_dimensions' });
  assert.deepEqual(validateImageDimensions(10000, Math.ceil(MAX_PIXELS / 10000) + 1), {
    ok: false,
    error: 'too_many_pixels',
  });

  const clamped = clampSettings({
    ...DEFAULT_SETTINGS,
    cellSize: 999,
    angleDeg: -20,
    gamma: 99,
    minRadiusRatio: 0.9,
    maxRadiusRatio: 0.1,
    paperHex: 'not-a-color',
  });
  assert.equal(clamped.cellSize, 32);
  assert.equal(clamped.angleDeg, 0);
  assert.equal(clamped.gamma, 2.4);
  assert.equal(clamped.minRadiusRatio, 0.5);
  assert.ok(clamped.maxRadiusRatio >= clamped.minRadiusRatio);
  assert.equal(clamped.paperHex, DEFAULT_SETTINGS.paperHex);
});
