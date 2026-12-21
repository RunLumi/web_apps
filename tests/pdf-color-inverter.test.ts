import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampOptions,
  classifyWcagGrade,
  computeRenderScale,
  contrastRatio,
  DEFAULT_INVERT_OPTIONS,
  estimateEffectiveResolution,
  hslToRgb,
  INVERT_PRESETS,
  MAX_PAGE_RENDER_DIM,
  parseHexColor,
  parsePageRange,
  relativeLuminance,
  resolvePresetColors,
  rgbToHsl,
  sanitizeOutputFilename,
  sanitizePngFilename,
  transformImageData,
  type InvertOptions,
} from '../src/apps/pdf-color-inverter/invertPdf.ts';

test('parseHexColor supports 3-digit, 6-digit, and rejects invalid inputs', () => {
  assert.deepEqual(parseHexColor('#fff'), { r: 255, g: 255, b: 255 });
  assert.deepEqual(parseHexColor('0f172a'), { r: 15, g: 23, b: 42 });
  assert.deepEqual(parseHexColor('  #E8EAED '), { r: 232, g: 234, b: 237 });
  assert.equal(parseHexColor('#12345'), null);
  assert.equal(parseHexColor('not-a-color'), null);
  assert.equal(parseHexColor(''), null);
});

test('hslToRgb round-trips primary and neutral colors accurately', () => {
  const samples = [
    { r: 0, g: 0, b: 0 },
    { r: 255, g: 255, b: 255 },
    { r: 128, g: 128, b: 128 },
    { r: 37, g: 99, b: 235 },
    { r: 220, g: 38, b: 38 },
    { r: 13, g: 148, b: 136 },
  ];
  for (const sample of samples) {
    const hsl = rgbToHsl(sample.r, sample.g, sample.b);
    const back = hslToRgb(hsl.h, hsl.s, hsl.l);
    assert.ok(Math.abs(back.r - sample.r) <= 1, `R mismatch for ${JSON.stringify(sample)}`);
    assert.ok(Math.abs(back.g - sample.g) <= 1, `G mismatch for ${JSON.stringify(sample)}`);
    assert.ok(Math.abs(back.b - sample.b) <= 1, `B mismatch for ${JSON.stringify(sample)}`);
  }
});

test('WCAG contrast ratios match expected grades for all built-in presets', () => {
  const black = { r: 0, g: 0, b: 0 };
  const white = { r: 255, g: 255, b: 255 };
  assert.equal(relativeLuminance(0, 0, 0), 0);
  assert.ok(Math.abs(relativeLuminance(255, 255, 255) - 1) < 1e-6);
  assert.ok(Math.abs(contrastRatio(black, white) - 21) < 1e-4);
  assert.equal(classifyWcagGrade(21), 'AAA');
  assert.equal(classifyWcagGrade(5.0), 'AA');
  assert.equal(classifyWcagGrade(3.5), 'A');
  assert.equal(classifyWcagGrade(2.1), 'low');

  for (const preset of INVERT_PRESETS) {
    const resolved = resolvePresetColors({
      ...DEFAULT_INVERT_OPTIONS,
      mode: preset.id,
      customBg: preset.bgHex,
      customFg: preset.fgHex,
    });
    const ratio = contrastRatio(resolved.bg, resolved.fg);
    assert.ok(ratio >= 13, `Preset ${preset.id} ratio ${ratio.toFixed(2)} should be >= 13`);
    assert.equal(classifyWcagGrade(ratio), 'AAA');
  }
});

test('smart-dark maps pure white to #121417 and pure black to #e8eaed without mutating input', () => {
  const source = new Uint8ClampedArray([
    255, 255, 255, 255, // pure white paper
    0, 0, 0, 180,       // pure black text with custom alpha
  ]);
  const snapshot = new Uint8ClampedArray(source);

  const result = transformImageData(source, DEFAULT_INVERT_OPTIONS);

  // Input buffer must remain untouched.
  assert.deepEqual(source, snapshot);

  // White -> #121417 (18, 20, 23), alpha preserved.
  assert.deepEqual([...result.pixels.slice(0, 4)], [18, 20, 23, 255]);
  // Black -> #e8eaed (232, 234, 237), alpha preserved.
  assert.deepEqual([...result.pixels.slice(4, 8)], [232, 234, 237, 180]);

  assert.equal(result.metrics.pixelCount, 2);
  assert.equal(result.metrics.darkPixelShareBefore, 0.5);
  assert.equal(result.metrics.darkPixelShareAfter, 0.5);
  assert.ok(result.metrics.paletteContrastRatio > 15 && result.metrics.paletteContrastRatio < 16);
  assert.equal(result.metrics.wcagGrade, 'AAA');
});

test('worked example: smart-dark on 90% white / 10% black page produces exact verified metrics', () => {
  // 10 pixels: 9 white background + 1 black text pixel (representative document page)
  const buffer = new Uint8ClampedArray(10 * 4);
  for (let i = 0; i < 9; i++) {
    buffer[i * 4] = 255;
    buffer[i * 4 + 1] = 255;
    buffer[i * 4 + 2] = 255;
    buffer[i * 4 + 3] = 255;
  }
  buffer[36] = 0;
  buffer[37] = 0;
  buffer[38] = 0;
  buffer[39] = 255;

  const { pixels, metrics } = transformImageData(buffer, {
    mode: 'smart-dark',
    strength: 100,
    contrast: 1,
    brightness: 0,
    preserveHue: false,
    customBg: '#161b22',
    customFg: '#f0f6fc',
  });

  // White pixel -> rgb(18, 20, 23); Black pixel -> rgb(232, 234, 237)
  assert.deepEqual([...pixels.slice(0, 3)], [18, 20, 23]);
  assert.deepEqual([...pixels.slice(36, 39)], [232, 234, 237]);
  assert.equal((metrics.avgLuminanceBefore * 100).toFixed(1), '90.0');
  assert.equal((metrics.avgLuminanceAfter * 100).toFixed(1), '8.8');
  assert.equal((metrics.estimatedOledSavingsFraction * 100).toFixed(1), '90.1');
  assert.equal(metrics.paletteContrastRatio.toFixed(1), '15.3');
  assert.equal(metrics.wcagGrade, 'AAA');
});

test('classic-invert flips channels with 255 - c and supports strength blending', () => {
  const source = new Uint8ClampedArray([
    37, 99, 235, 255, // vivid blue
  ]);

  const full = transformImageData(source, {
    ...DEFAULT_INVERT_OPTIONS,
    mode: 'classic-invert',
    strength: 100,
    preserveHue: false,
  });
  assert.deepEqual([...full.pixels], [218, 156, 20, 255]);

  const zero = transformImageData(source, {
    ...DEFAULT_INVERT_OPTIONS,
    mode: 'classic-invert',
    strength: 0,
    preserveHue: false,
  });
  assert.deepEqual([...zero.pixels], [37, 99, 235, 255]);
});

test('preserveHue keeps blue chart pixels blue instead of flipping them to orange', () => {
  const bluePixel = new Uint8ClampedArray([37, 99, 235, 255]);
  const originalHue = rgbToHsl(37, 99, 235).h;

  const classic = transformImageData(bluePixel, {
    ...DEFAULT_INVERT_OPTIONS,
    mode: 'classic-invert',
    preserveHue: false,
  });
  const hueClassic = rgbToHsl(classic.pixels[0], classic.pixels[1], classic.pixels[2]).h;
  assert.ok(Math.abs(hueClassic - originalHue) > 120, 'Classic invert should rotate hue ~180 deg');

  const smartHue = transformImageData(bluePixel, {
    ...DEFAULT_INVERT_OPTIONS,
    mode: 'smart-dark',
    preserveHue: true,
  });
  const huePreserved = rgbToHsl(smartHue.pixels[0], smartHue.pixels[1], smartHue.pixels[2]).h;
  const hueDiff = Math.min(Math.abs(huePreserved - originalHue), 360 - Math.abs(huePreserved - originalHue));
  assert.ok(hueDiff < 10, `Expected preserved hue within 10 deg, got diff ${hueDiff.toFixed(2)}`);
});

test('custom mode, contrast, and brightness clamp out-of-range parameters safely', () => {
  const clamped = clampOptions({
    mode: 'custom',
    strength: 250,
    contrast: 5,
    brightness: -120,
    preserveHue: false,
    customBg: 'INVALID',
    customFg: '#abcdef',
  });
  assert.equal(clamped.strength, 100);
  assert.equal(clamped.contrast, 1.6);
  assert.equal(clamped.brightness, -40);
  assert.equal(clamped.customBg, '#161b22');
  assert.equal(clamped.customFg, '#abcdef');

  const white = new Uint8ClampedArray([255, 255, 255, 255]);
  const customOptions: InvertOptions = {
    mode: 'custom',
    strength: 100,
    contrast: 1,
    brightness: 0,
    preserveHue: false,
    customBg: '#201030',
    customFg: '#f5e9d4',
  };
  const out = transformImageData(white, customOptions);
  assert.deepEqual([...out.pixels.slice(0, 3)], [32, 16, 48]);
});

test('transformImageData throws for non-RGBA buffer length', () => {
  assert.throws(() => transformImageData(new Uint8ClampedArray([1, 2, 3]), DEFAULT_INVERT_OPTIONS));
});

test('parsePageRange handles empty, singles, ranges, deduplication, and invalid syntax', () => {
  assert.deepEqual(parsePageRange('', 4), { pages: [1, 2, 3, 4], error: null, invalidToken: null });
  assert.deepEqual(parsePageRange('1-3, 5, 2', 6), { pages: [1, 2, 3, 5], error: null, invalidToken: null });
  assert.deepEqual(parsePageRange(' 2 - 4 , 4 ', 5), { pages: [2, 3, 4], error: null, invalidToken: null });

  assert.equal(parsePageRange('1-7', 5).error, 'outOfBounds');
  assert.equal(parsePageRange('0', 5).error, 'outOfBounds');
  assert.equal(parsePageRange('4-2', 5).error, 'reversedRange');
  assert.equal(parsePageRange('1, abc', 5).error, 'invalidSyntax');
  assert.equal(parsePageRange('1,,2', 5).error, 'invalidSyntax');
  assert.equal(parsePageRange('1', 0).error, 'invalidTotal');
});

test('computeRenderScale and effective resolution cap huge blueprints cleanly', () => {
  const normal = estimateEffectiveResolution(612, 792, 144);
  assert.deepEqual(normal, { widthPx: 1224, heightPx: 1584 });

  const scale = computeRenderScale(240, 4000, 3000);
  const capped = estimateEffectiveResolution(4000, 3000, 240);
  assert.ok(capped.widthPx <= MAX_PAGE_RENDER_DIM);
  assert.ok(capped.heightPx <= MAX_PAGE_RENDER_DIM);
  assert.ok(scale < 240 / 72);
});

test('filename sanitizers produce safe download names', () => {
  assert.equal(sanitizeOutputFilename('Quarterly Report 2026.pdf', 'smart-dark'), 'Quarterly-Report-2026-smart-dark.pdf');
  assert.equal(sanitizeOutputFilename('   .pdf', 'sepia-night'), 'document-sepia-night.pdf');
  assert.equal(sanitizePngFilename('notes/v2?.pdf', 3, 'midnight-blue'), 'notes-v2-page-3-midnight-blue.png');
});
