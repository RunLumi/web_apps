import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildContrastMatrix,
  buildExportFilename,
  computeHueSpreadDeg,
  computeSampleDimensions,
  contrastRatio,
  exportCssVariables,
  exportCsv,
  exportJson,
  exportPalette,
  exportScss,
  exportTailwindConfig,
  extractPaletteFromRgba,
  formatHsl,
  formatOklch,
  formatRgb,
  getExportExtension,
  getExportMimeType,
  getWcagGrade,
  MAX_FILE_BYTES,
  MAX_IMAGE_PIXELS,
  parseHexColor,
  recomputeSwatchFromHex,
  relativeLuminance,
  rgbToHex,
  rgbToHsl,
  rgbToOklch,
  slugifyToken,
  sortSwatches,
  validateImageDimensions,
  validateImageFileMeta,
  type Swatch,
} from '../src/apps/image-palette-extractor/palette.ts';

function buildSolidImage(
  blocks: ReadonlyArray<{ r: number; g: number; b: number; a?: number; pixels: number }>,
): { rgba: Uint8ClampedArray; width: number; height: number } {
  const total = blocks.reduce((acc, block) => acc + block.pixels, 0);
  const rgba = new Uint8ClampedArray(total * 4);
  let offset = 0;
  for (const block of blocks) {
    const a = block.a ?? 255;
    for (let i = 0; i < block.pixels; i += 1) {
      rgba[offset] = block.r;
      rgba[offset + 1] = block.g;
      rgba[offset + 2] = block.b;
      rgba[offset + 3] = a;
      offset += 4;
    }
  }
  return { rgba, width: total, height: 1 };
}

test('worked example: 100-pixel graphic with #1D3557, #E76F51, #F4F1DE', () => {
  const { rgba } = buildSolidImage([
    { r: 29, g: 53, b: 87, pixels: 50 },
    { r: 231, g: 111, b: 81, pixels: 30 },
    { r: 244, g: 241, b: 222, pixels: 20 },
  ]);

  const res = extractPaletteFromRgba(rgba, 10, 10, { count: 3, sortBy: 'dominance' });
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value.swatches.length, 3);
  assert.equal(res.value.stats.sampledPixels, 100);
  assert.equal(res.value.stats.skippedPixels, 0);
  assert.equal(res.value.stats.dominantHex, '#1D3557');

  const [navy, coral, cream] = res.value.swatches;
  assert.equal(navy.hex, '#1D3557');
  assert.equal(navy.share, 0.5);
  assert.equal(formatHsl(navy.hsl), 'hsl(215, 50%, 23%)');
  assert.equal(navy.bestTextHex, '#FFFFFF');
  assert.equal(navy.contrastWhite.toFixed(2), '12.36');
  assert.equal(navy.contrastBlack.toFixed(2), '1.70');

  assert.equal(coral.hex, '#E76F51');
  assert.equal(coral.share, 0.3);
  assert.equal(formatHsl(coral.hsl), 'hsl(12, 76%, 61%)');
  assert.equal(coral.bestTextHex, '#000000');
  assert.equal(coral.contrastWhite.toFixed(2), '3.09');
  assert.equal(coral.contrastBlack.toFixed(2), '6.79');

  assert.equal(cream.hex, '#F4F1DE');
  assert.equal(cream.share, 0.2);
  assert.equal(formatHsl(cream.hsl), 'hsl(52, 50%, 91%)');
  assert.equal(cream.bestTextHex, '#000000');
  assert.equal(cream.contrastWhite.toFixed(2), '1.14');
  assert.equal(cream.contrastBlack.toFixed(2), '18.48');

  assert.equal(res.value.stats.hueSpreadDeg, 197);
  assert.equal(contrastRatio(navy.rgb, cream.rgb).toFixed(2), '10.88');

  const sharesSum = res.value.swatches.reduce((sum, s) => sum + s.share, 0);
  assert.ok(Math.abs(sharesSum - 1) < 1e-9);
});

test('color conversions: HEX, RGB, HSL, OKLCH', () => {
  assert.equal(rgbToHex({ r: 255, g: 0, b: 128 }), '#FF0080');
  assert.equal(rgbToHex({ r: -10, g: 300, b: 15.6 }), '#00FF10');
  assert.equal(formatRgb({ r: 29, g: 53, b: 87 }), 'rgb(29, 53, 87)');

  const shortHex = parseHexColor('#f0a');
  if (!shortHex.ok) assert.fail(shortHex.error);
  assert.deepEqual(shortHex.value, { r: 255, g: 0, b: 170 });

  const fullHex = parseHexColor(' 1d3557 ');
  if (!fullHex.ok) assert.fail(fullHex.error);
  assert.deepEqual(fullHex.value, { r: 29, g: 53, b: 87 });

  const badHex = parseHexColor('#12345');
  assert.equal(badHex.ok, false);
  if (!badHex.ok) assert.equal(badHex.error, 'invalid_hex');

  assert.deepEqual(rgbToHsl({ r: 255, g: 0, b: 0 }), { h: 0, s: 100, l: 50 });
  assert.deepEqual(rgbToHsl({ r: 0, g: 255, b: 0 }), { h: 120, s: 100, l: 50 });
  assert.deepEqual(rgbToHsl({ r: 0, g: 0, b: 255 }), { h: 240, s: 100, l: 50 });
  assert.deepEqual(rgbToHsl({ r: 128, g: 128, b: 128 }), { h: 0, s: 0, l: 50 });

  const whiteOklch = rgbToOklch({ r: 255, g: 255, b: 255 });
  assert.equal(whiteOklch.l, 1);
  assert.equal(whiteOklch.c, 0);
  assert.equal(formatOklch(whiteOklch), 'oklch(1.000 0.000 0.0)');

  const blackOklch = rgbToOklch({ r: 0, g: 0, b: 0 });
  assert.equal(blackOklch.l, 0);
  assert.equal(blackOklch.c, 0);
});

test('WCAG 2.1 luminance, contrast ratio, grades, and matrix', () => {
  assert.equal(relativeLuminance({ r: 0, g: 0, b: 0 }), 0);
  assert.ok(Math.abs(relativeLuminance({ r: 255, g: 255, b: 255 }) - 1) < 1e-9);

  const maxContrast = contrastRatio({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 });
  assert.ok(Math.abs(maxContrast - 21) < 1e-9);
  assert.equal(getWcagGrade(21), 'AAA');
  assert.equal(getWcagGrade(7), 'AAA');
  assert.equal(getWcagGrade(4.5), 'AA');
  assert.equal(getWcagGrade(3.2), 'AA-large');
  assert.equal(getWcagGrade(2.9), 'fail');

  const { rgba } = buildSolidImage([
    { r: 0, g: 0, b: 0, pixels: 40 },
    { r: 255, g: 255, b: 255, pixels: 30 },
    { r: 59, g: 130, b: 246, pixels: 30 },
  ]);
  const res = extractPaletteFromRgba(rgba, 10, 10, { count: 3 });
  if (!res.ok) assert.fail(res.error);

  const matrix = buildContrastMatrix(res.value.swatches);
  assert.equal(matrix.headers.length, 3);
  assert.equal(matrix.rows.length, 3);
  assert.equal(matrix.rows[0].cells.length, 3);
  assert.ok(Math.abs(matrix.rows[0].cells[0].ratio - 1) < 1e-9);
  assert.equal(matrix.rows[0].vsWhite.grade, 'AAA');
});

test('alpha skipping and white/black extreme filtering', () => {
  const { rgba } = buildSolidImage([
    { r: 255, g: 0, b: 0, a: 0, pixels: 40 },
    { r: 255, g: 255, b: 255, a: 255, pixels: 30 },
    { r: 5, g: 5, b: 5, a: 255, pixels: 20 },
    { r: 42, g: 157, b: 143, a: 255, pixels: 10 },
  ]);

  const withExtremes = extractPaletteFromRgba(rgba, 10, 10, { count: 3, ignoreExtremes: false });
  if (!withExtremes.ok) assert.fail(withExtremes.error);
  assert.equal(withExtremes.value.stats.sampledPixels, 60);
  assert.equal(withExtremes.value.stats.skippedPixels, 40);

  const withoutExtremes = extractPaletteFromRgba(rgba, 10, 10, { count: 3, ignoreExtremes: true });
  if (!withoutExtremes.ok) assert.fail(withoutExtremes.error);
  assert.equal(withoutExtremes.value.stats.sampledPixels, 10);
  assert.equal(withoutExtremes.value.stats.skippedPixels, 90);
  assert.equal(withoutExtremes.value.swatches.length, 1);
  assert.equal(withoutExtremes.value.swatches[0].hex, '#2A9D8F');
});

test('sort modes and circular hue spread', () => {
  const { rgba } = buildSolidImage([
    { r: 230, g: 57, b: 70, pixels: 40 }, // red ~355°
    { r: 244, g: 162, b: 97, pixels: 25 }, // orange ~27°
    { r: 42, g: 157, b: 143, pixels: 20 }, // teal ~173°
    { r: 241, g: 250, b: 238, pixels: 15 }, // very light green/cream
  ]);

  const res = extractPaletteFromRgba(rgba, 10, 10, { count: 4, sortBy: 'dominance' });
  if (!res.ok) assert.fail(res.error);

  const byLightness = sortSwatches(res.value.swatches, 'lightness');
  assert.ok(byLightness[0].hsl.l >= byLightness[byLightness.length - 1].hsl.l);

  const bySaturation = sortSwatches(res.value.swatches, 'saturation');
  assert.ok(bySaturation[0].hsl.s >= bySaturation[bySaturation.length - 1].hsl.s);

  const byHue = sortSwatches(res.value.swatches, 'hue');
  assert.equal(byHue.length, 4);

  // Wrap-around hues 350° and 10° should have spread 20°, not 340°
  const redA: Swatch = {
    ...res.value.swatches[0],
    hsl: { h: 350, s: 80, l: 50 },
  };
  const redB: Swatch = {
    ...res.value.swatches[1],
    hsl: { h: 10, s: 80, l: 50 },
  };
  assert.equal(computeHueSpreadDeg([redA, redB]), 20);
});

test('median-cut quantizes multi-color gradient into exact requested count', () => {
  const width = 16;
  const height = 16;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      rgba[i] = x * 16;
      rgba[i + 1] = y * 16;
      rgba[i + 2] = 180;
      rgba[i + 3] = 255;
    }
  }

  for (const count of [3, 6, 12]) {
    const res = extractPaletteFromRgba(rgba, width, height, { count });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.swatches.length, count);
    const totalShare = res.value.swatches.reduce((acc, s) => acc + s.share, 0);
    assert.ok(Math.abs(totalShare - 1) < 1e-9);
  }
});

test('recomputeSwatchFromHex updates all derived metrics', () => {
  const { rgba } = buildSolidImage([{ r: 0, g: 0, b: 0, pixels: 10 }]);
  const res = extractPaletteFromRgba(rgba, 10, 1, { count: 3 });
  if (!res.ok) assert.fail(res.error);
  const swatch = res.value.swatches[0];

  const updated = recomputeSwatchFromHex(swatch, '#ffffff');
  if (!updated.ok) assert.fail(updated.error);
  assert.equal(updated.value.hex, '#FFFFFF');
  assert.equal(updated.value.bestTextHex, '#000000');
  assert.equal(updated.value.contrastWhite, 1);
  assert.ok(Math.abs(updated.value.contrastBlack - 21) < 1e-9);

  const failed = recomputeSwatchFromHex(swatch, 'not-a-color');
  assert.equal(failed.ok, false);
});

test('exporters generate valid CSS, Tailwind, JSON, SCSS, CSV and safe filenames', () => {
  const { rgba } = buildSolidImage([
    { r: 29, g: 53, b: 87, pixels: 60 },
    { r: 231, g: 111, b: 81, pixels: 40 },
  ]);
  const res = extractPaletteFromRgba(rgba, 10, 10, { count: 3 });
  if (!res.ok) assert.fail(res.error);

  const renamed: Swatch[] = [
    { ...res.value.swatches[0], label: 'Biển Đêm' },
    { ...res.value.swatches[1], label: 'Coral, "Warm"' },
  ];

  assert.equal(slugifyToken('Biển Đêm', 'fallback'), 'bien-dem');

  const css = exportCssVariables(renamed);
  assert.ok(css.includes(':root {'));
  assert.ok(css.includes('--color-bien-dem: #1D3557;'));

  const tw = exportTailwindConfig(renamed);
  assert.ok(tw.includes("'bien-dem': '#1D3557'"));

  const jsonText = exportJson(renamed, 'sunset');
  const parsed = JSON.parse(jsonText) as { name: string; count: number; colors: Array<{ hex: string }> };
  assert.equal(parsed.name, 'sunset');
  assert.equal(parsed.count, 2);
  assert.equal(parsed.colors[0].hex, '#1D3557');

  const scss = exportScss(renamed);
  assert.ok(scss.includes('$color-bien-dem: #1D3557;'));
  assert.ok(scss.includes('$color-palette: ('));

  const csv = exportCsv(renamed);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[2].includes('"Coral, ""Warm"""'));

  assert.equal(exportPalette(renamed, 'css'), css);
  assert.equal(getExportExtension('tailwind'), 'js');
  assert.equal(getExportMimeType('json'), 'application/json');
  assert.equal(buildExportFilename('My Poster!.png', 'css'), 'my-poster-palette.css');
});

test('validators and error paths', () => {
  const badType = validateImageFileMeta('image/gif', 1024);
  assert.equal(badType.ok, false);
  if (!badType.ok) assert.equal(badType.error, 'invalid_type');

  const badSize = validateImageFileMeta('image/png', MAX_FILE_BYTES + 1);
  assert.equal(badSize.ok, false);
  if (!badSize.ok) assert.equal(badSize.error, 'invalid_size');

  const okMeta = validateImageFileMeta('image/webp', 2048);
  assert.equal(okMeta.ok, true);

  const badDim = validateImageDimensions(0, 100);
  assert.equal(badDim.ok, false);
  if (!badDim.ok) assert.equal(badDim.error, 'invalid_dimensions');

  const tooMany = validateImageDimensions(6000, 5000);
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) assert.equal(tooMany.error, 'too_many_pixels');
  assert.ok(6000 * 5000 > MAX_IMAGE_PIXELS);

  assert.deepEqual(computeSampleDimensions(1200, 600, 240), { width: 240, height: 120 });
  assert.deepEqual(computeSampleDimensions(100, 80, 240), { width: 100, height: 80 });

  const shortBuffer = extractPaletteFromRgba(new Uint8ClampedArray(8), 4, 4);
  assert.equal(shortBuffer.ok, false);
  if (!shortBuffer.ok) assert.equal(shortBuffer.error, 'invalid_data');

  const badCount = extractPaletteFromRgba(new Uint8ClampedArray(16), 2, 2, { count: 2 });
  assert.equal(badCount.ok, false);
  if (!badCount.ok) assert.equal(badCount.error, 'invalid_count');

  const transparent = extractPaletteFromRgba(new Uint8ClampedArray(16), 2, 2);
  assert.equal(transparent.ok, false);
  if (!transparent.ok) assert.equal(transparent.error, 'no_usable_pixels');
});
