import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCssExport,
  buildJsonExport,
  buildScssExport,
  buildSwatchSheetSvg,
  buildTailwindExport,
  clampCoordinate,
  contrastRatio,
  describeColor,
  escapeXml,
  evaluateContrast,
  extractDominantPalette,
  extractLoupeGrid,
  findClosestCssColor,
  formatPaletteExport,
  oklchToRgb,
  parseHex,
  pickReadableInk,
  PURE_BLACK,
  PURE_WHITE,
  relativeLuminance,
  rgbToCmyk,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
  rgbToLinear,
  rgbToOklch,
  sampleAverageRgba,
  sanitizeCssToken,
  simulateCvd,
  stepCoordinate,
  validateImageFileMeta,
  type ExportSwatch,
} from '../src/apps/image-eyedropper-color-picker/colorMath.ts';

test('parseHex and rgbToHex handle 3-digit, 6-digit, and invalid inputs', () => {
  assert.deepEqual(parseHex('#fff'), { r: 255, g: 255, b: 255 });
  assert.deepEqual(parseHex('000'), { r: 0, g: 0, b: 0 });
  assert.deepEqual(parseHex('#1e5a78'), { r: 30, g: 90, b: 120 });
  assert.equal(parseHex('#12345'), null);
  assert.equal(parseHex('zzzzzz'), null);
  assert.equal(rgbToHex({ r: 30, g: 90, b: 120 }), '#1E5A78');
  assert.equal(rgbToHex({ r: -5, g: 300, b: 12.4 }), '#00FF0C');
});

test('worked example #1E5A78 and #F6E7C8 match documented locale values', () => {
  const deep = parseHex('#1E5A78')!;
  const cream = parseHex('#F6E7C8')!;
  const info = describeColor(deep);

  assert.equal(info.hex, '#1E5A78');
  assert.equal(info.rgbText, 'rgb(30, 90, 120)');
  assert.equal(info.hslText, 'hsl(200, 60%, 29%)');
  assert.equal(info.hsvText, 'hsv(200°, 75%, 47%)');
  assert.equal(info.cmykText, 'cmyk(75%, 25%, 0%, 53%)');
  assert.equal(info.oklchText, 'oklch(44.3% 0.078 234.4)');
  assert.equal(info.nearest.name, 'darkslategray');
  assert.equal(info.nearest.hex, '#2F4F4F');
  assert.equal(info.nearest.distance, 6.7);

  assert.equal(Number(info.whiteContrast.ratio.toFixed(2)), 7.53);
  assert.equal(info.whiteContrast.badge, 'AAA');
  assert.equal(info.whiteContrast.apcaLc, -90.7);

  assert.equal(Number(info.blackContrast.ratio.toFixed(2)), 2.79);
  assert.equal(info.blackContrast.badge, 'Fail');
  assert.equal(info.blackContrast.apcaLc, 18.1);
  assert.equal(info.bestInk, '#FFFFFF');

  const pair = evaluateContrast(deep, cream);
  assert.equal(Number(pair.ratio.toFixed(2)), 6.16);
  assert.equal(pair.levelNormal, 'AA');
  assert.equal(pair.levelLarge, 'AAA');
  assert.equal(pair.apcaLc, 72.5);
});

test('sRGB <-> Linear, HSL, HSV, CMYK, and OKLCH conversions are accurate', () => {
  assert.equal(relativeLuminance(PURE_BLACK), 0);
  assert.equal(Number(relativeLuminance(PURE_WHITE).toFixed(6)), 1);
  assert.equal(contrastRatio(PURE_WHITE, PURE_BLACK), 21);

  assert.deepEqual(rgbToLinear({ r: 0, g: 255, b: 0 }), { r: 0, g: 1, b: 0 });
  assert.deepEqual(rgbToHsl({ r: 255, g: 0, b: 0 }), { h: 0, s: 100, l: 50 });
  assert.deepEqual(rgbToHsv({ r: 0, g: 0, b: 255 }), { h: 240, s: 100, v: 100 });
  assert.deepEqual(rgbToCmyk({ r: 0, g: 0, b: 0 }), { c: 0, m: 0, y: 0, k: 100 });
  assert.deepEqual(rgbToCmyk({ r: 0, g: 255, b: 255 }), { c: 100, m: 0, y: 0, k: 0 });

  // OKLCH round-trip within ±1 per channel
  const samples = [
    { r: 30, g: 90, b: 120 },
    { r: 217, g: 67, b: 48 },
    { r: 229, g: 174, b: 43 },
    { r: 246, g: 231, b: 200 },
  ];
  for (const s of samples) {
    const round = oklchToRgb(rgbToOklch(s));
    assert.ok(Math.abs(round.r - s.r) <= 1, `R mismatch for ${rgbToHex(s)}`);
    assert.ok(Math.abs(round.g - s.g) <= 1, `G mismatch for ${rgbToHex(s)}`);
    assert.ok(Math.abs(round.b - s.b) <= 1, `B mismatch for ${rgbToHex(s)}`);
  }
});

test('sampleAverageRgba averages area neighborhoods and clamps cleanly at edges', () => {
  // 3×3 image with alternating red/blue values
  const data = new Uint8ClampedArray([
    100, 0, 0, 255, 200, 0, 0, 255, 100, 0, 0, 255,
    200, 0, 0, 255, 100, 0, 0, 255, 200, 0, 0, 255,
    100, 0, 0, 255, 200, 0, 0, 255, 100, 0, 0, 255,
  ]);
  const centerSingle = sampleAverageRgba(data, 3, 3, 1, 1, 0);
  assert.deepEqual(centerSingle.rgb, { r: 100, g: 0, b: 0 });
  assert.equal(centerSingle.sampleCount, 1);

  const fullAvg = sampleAverageRgba(data, 3, 3, 1, 1, 1);
  // (5*100 + 4*200) / 9 = 1300 / 9 = 144.44 -> 144
  assert.deepEqual(fullAvg.rgb, { r: 144, g: 0, b: 0 });
  assert.equal(fullAvg.sampleCount, 9);

  // Corner (0,0) with radius 1 clamps to 2×2 = 4 pixels: 100,200,200,100 => 150
  const corner = sampleAverageRgba(data, 3, 3, 0, 0, 1);
  assert.deepEqual(corner.rgb, { r: 150, g: 0, b: 0 });
  assert.equal(corner.sampleCount, 4);

  // Empty buffer edge case
  assert.equal(sampleAverageRgba(new Uint8ClampedArray(), 0, 0, 0, 0, 1).sampleCount, 0);
});

test('sampleAverageRgba ignores fully transparent pixels in alpha-weighted average', () => {
  const data = new Uint8ClampedArray([
    255, 0, 0, 255,
    0, 255, 0, 0,
  ]);
  const res = sampleAverageRgba(data, 2, 1, 0, 0, 1);
  assert.deepEqual(res.rgb, { r: 255, g: 0, b: 0 });
  assert.equal(res.sampleCount, 2);
});

test('extractLoupeGrid returns centered 11×11 grid with null outside bounds', () => {
  const w = 4;
  const h = 4;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = i * 10;
    data[i * 4 + 1] = 100;
    data[i * 4 + 2] = 200;
    data[i * 4 + 3] = 255;
  }
  const grid = extractLoupeGrid(data, w, h, 0, 0, 11);
  assert.equal(grid.size, 11);
  assert.equal(grid.pixels.length, 121);
  assert.equal(grid.centerIndex, 60);
  assert.equal(grid.pixels[0], null); // (-5, -5) outside
  assert.equal(grid.pixels[grid.centerIndex], '#0064C8');
});

test('simulateCvd preserves normal color and neutralizes achromatopsia', () => {
  const sample = { r: 217, g: 67, b: 48 };
  assert.deepEqual(simulateCvd(sample, 'normal'), sample);
  const protan = simulateCvd(sample, 'protanopia');
  assert.notDeepEqual(protan, sample);

  const gray = simulateCvd(sample, 'achromatopsia');
  assert.equal(gray.r, gray.g);
  assert.equal(gray.g, gray.b);
});

test('findClosestCssColor finds exact matches and reasonable perceptual matches', () => {
  assert.equal(findClosestCssColor({ r: 255, g: 99, b: 71 }).name, 'tomato');
  assert.equal(findClosestCssColor({ r: 102, g: 51, b: 153 }).name, 'rebeccapurple');
  assert.equal(findClosestCssColor({ r: 0, g: 0, b: 0 }).name, 'black');
});

test('pickReadableInk chooses white on dark colors and black on light colors', () => {
  assert.equal(pickReadableInk({ r: 15, g: 23, b: 42 }), '#FFFFFF');
  assert.equal(pickReadableInk({ r: 245, g: 236, b: 220 }), '#000000');
});

test('extractDominantPalette isolates regions and shares sum to 1', () => {
  const width = 40;
  const height = 20;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (x < 20) {
        data[idx] = 20;
        data[idx + 1] = 80;
        data[idx + 2] = 160;
        data[idx + 3] = 255;
      } else if (x < 32) {
        data[idx] = 220;
        data[idx + 1] = 70;
        data[idx + 2] = 50;
        data[idx + 3] = 255;
      } else {
        data[idx] = 240;
        data[idx + 1] = 190;
        data[idx + 2] = 60;
        data[idx + 3] = 255;
      }
    }
  }
  const palette = extractDominantPalette(data, width, height, 6);
  assert.equal(palette.length, 3);
  assert.equal(palette[0].hex, '#1450A0');
  assert.equal(palette[1].hex, '#DC4632');
  assert.equal(palette[2].hex, '#F0BE3C');
  const sum = palette.reduce((acc, s) => acc + s.share, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);

  // Empty buffer
  assert.deepEqual(extractDominantPalette(new Uint8ClampedArray(), 0, 0, 8), []);
});

test('export formatters generate valid CSS, Tailwind v4, SCSS, JSON, and escaped SVG', () => {
  const swatches: ExportSwatch[] = [
    {
      name: 'darkslategray',
      hex: '#1E5A78',
      rgb: { r: 30, g: 90, b: 120 },
      oklch: 'oklch(44.3% 0.078 234.4)',
      subtitle: 'darkslategray · 50%',
      textColor: '#FFFFFF',
    },
    {
      name: 'darkslategray',
      hex: '#2F4F4F',
      rgb: { r: 47, g: 79, b: 79 },
      oklch: 'oklch(41.0% 0.037 196.1)',
      subtitle: 'darkslategray · 50%',
      textColor: '#FFFFFF',
    },
  ];

  const css = buildCssExport(swatches);
  assert.match(css, /^:root \{/);
  assert.match(css, /--color-darkslategray: #1E5A78;/);
  assert.match(css, /--color-darkslategray-2: #2F4F4F;/);

  const tw = buildTailwindExport(swatches);
  assert.match(tw, /^@theme \{/);
  assert.match(tw, /--color-darkslategray: #1E5A78;/);

  const scss = buildScssExport(swatches);
  assert.match(scss, /\$color-darkslategray: #1E5A78;/);

  const parsed = JSON.parse(buildJsonExport(swatches)) as { palette: { token: string; hex: string }[] };
  assert.equal(parsed.palette.length, 2);
  assert.equal(parsed.palette[0].token, 'darkslategray');
  assert.equal(parsed.palette[1].token, 'darkslategray-2');

  assert.equal(formatPaletteExport('css', []), '');
  assert.equal(sanitizeCssToken('123 Warm Blue!', 'fallback'), 'c-123-warm-blue');

  const svg = buildSwatchSheetSvg('Demo <Palette> & "Test"', swatches);
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.includes('Demo &lt;Palette&gt; &amp; &quot;Test&quot;'));
  assert.equal(escapeXml("<a&b>"), '&lt;a&amp;b&gt;');
});

test('validateImageFileMeta and coordinate helpers enforce bounds cleanly', () => {
  assert.deepEqual(validateImageFileMeta('photo.png', 'image/png', 1024), { ok: true });
  assert.deepEqual(validateImageFileMeta('art.svg', '', 200), { ok: true });
  assert.deepEqual(validateImageFileMeta('empty.png', 'image/png', 0), { ok: false, code: 'empty' });
  assert.deepEqual(validateImageFileMeta('huge.jpg', 'image/jpeg', 30 * 1024 * 1024), {
    ok: false,
    code: 'tooLarge',
  });
  assert.deepEqual(validateImageFileMeta('doc.pdf', 'application/pdf', 1000), {
    ok: false,
    code: 'type',
  });

  assert.deepEqual(clampCoordinate(-5, 999, 100, 50), { x: 0, y: 49 });
  assert.deepEqual(stepCoordinate(10, 10, 100, 100, 'ArrowRight', false), { x: 11, y: 10 });
  assert.deepEqual(stepCoordinate(10, 10, 100, 100, 'ArrowDown', true), { x: 10, y: 20 });
  assert.deepEqual(stepCoordinate(10, 10, 100, 100, 'Home', false), { x: 0, y: 0 });
  assert.deepEqual(stepCoordinate(10, 10, 100, 100, 'End', false), { x: 99, y: 99 });
  assert.equal(stepCoordinate(10, 10, 100, 100, 'Escape', false), null);
});
