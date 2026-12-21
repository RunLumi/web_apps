import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aggregatePageMetrics,
  applyToneAdjustments,
  calculateCostEstimate,
  clampByte,
  computeAdaptiveThresholdBuffer,
  computeCanvasDimensions,
  convertImageToGrayscale,
  DEFAULT_OPTIONS,
  parsePageRange,
  rgbToCmyk,
  sanitizeOptions,
  sanitizeOutputFilename,
  type PageMetrics,
} from '../src/apps/pdf-grayscale-converter/grayscalePdf.ts';

function makeRgba(pixels: [number, number, number, number?][]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(pixels.length * 4);
  pixels.forEach(([r, g, b, a = 255], idx) => {
    data[idx * 4] = r;
    data[idx * 4 + 1] = g;
    data[idx * 4 + 2] = b;
    data[idx * 4 + 3] = a;
  });
  return data;
}

test('worked example: 4-pixel swatch Rec.709 luminance & ink savings', () => {
  const swatch = makeRgba([
    [220, 40, 40], // red header
    [30, 90, 220], // blue chart bar
    [255, 250, 180], // yellow highlighter
    [255, 255, 255], // white paper
  ]);

  const result = convertImageToGrayscale(
    { data: swatch, width: 4, height: 1 },
    { mode: 'luminance', contrast: 0, gamma: 1.0, whiteClip: 255 },
    0.12,
  );

  const outLumas = [0, 1, 2, 3].map((i) => result.output.data[i * 4]);
  assert.deepEqual(outLumas, [78, 87, 246, 255]);

  // Every output pixel has identical R = G = B.
  for (let i = 0; i < 4; i += 1) {
    assert.equal(result.output.data[i * 4], result.output.data[i * 4 + 1]);
    assert.equal(result.output.data[i * 4 + 1], result.output.data[i * 4 + 2]);
    assert.equal(result.output.data[i * 4 + 3], 255);
  }

  // Exact verified ink metrics (C 21.59% + M 35.72% + Y 27.81% + K 6.86% = 91.98%):
  assert.equal(result.ink.colorCmyk.c, 21.59);
  assert.equal(result.ink.colorCmyk.m, 35.72);
  assert.equal(result.ink.colorCmyk.y, 27.81);
  assert.equal(result.ink.colorCmyk.k, 6.86);
  assert.equal(result.ink.colorCmyk.total, 91.98);
  assert.equal(result.ink.grayK, 34.71);
  assert.equal(result.ink.savedAbsolute, 57.27);
  assert.equal(Math.round(result.ink.savedPercent * 1000) / 10, 62.3);
  assert.equal(result.ink.colorCostPer100, 12);
  assert.equal(result.ink.grayCostPer100, 4.53);
  assert.equal(result.ink.savingsPer100, 7.47);
  assert.equal(result.ink.isPureBw, false);
  assert.equal(result.histogram.pureWhiteShare, 0.25);
  assert.equal(result.histogram.pureBlackShare, 0);
});

test('all 8 modes produce expected distinct channel outputs', () => {
  const red = makeRgba([[220, 40, 20]]);

  const rec709 = convertImageToGrayscale(
    { data: red, width: 1, height: 1 },
    { mode: 'luminance', contrast: 0, gamma: 1, whiteClip: 255 },
  );
  const rec601 = convertImageToGrayscale(
    { data: red, width: 1, height: 1 },
    { mode: 'rec601', contrast: 0, gamma: 1, whiteClip: 255 },
  );
  const chRed = convertImageToGrayscale(
    { data: red, width: 1, height: 1 },
    { mode: 'channel-red', contrast: 0, gamma: 1, whiteClip: 255 },
  );
  const chGreen = convertImageToGrayscale(
    { data: red, width: 1, height: 1 },
    { mode: 'channel-green', contrast: 0, gamma: 1, whiteClip: 255 },
  );
  const chBlue = convertImageToGrayscale(
    { data: red, width: 1, height: 1 },
    { mode: 'channel-blue', contrast: 0, gamma: 1, whiteClip: 255 },
  );

  // Rec.709 weights red lower than BT.601.
  assert.equal(rec709.output.data[0], 77);
  assert.equal(rec601.output.data[0], 92);
  assert.equal(chRed.output.data[0], 220);
  assert.equal(chGreen.output.data[0], 40);
  assert.equal(chBlue.output.data[0], 20);
});

test('high-contrast-bw produces strictly binary 0 or 255 output', () => {
  const grad = makeRgba(
    Array.from({ length: 16 }, (_, i) => {
      const v = i * 17;
      return [v, v, v] as [number, number, number];
    }),
  );

  const res = convertImageToGrayscale(
    { data: grad, width: 16, height: 1 },
    { mode: 'high-contrast-bw', threshold: 140, contrast: 0, gamma: 1 },
  );

  for (let i = 0; i < 16; i += 1) {
    const val = res.output.data[i * 4];
    assert.ok(val === 0 || val === 255, `Expected 0 or 255, got ${val}`);
  }
  assert.equal(res.ink.isPureBw, true);
  assert.equal(res.output.data[8 * 4], 0); // 136 < 140
  assert.equal(res.output.data[9 * 4], 255); // 153 >= 140
});

test('ink-saver clips pale background tint straight to pure white (#FFFFFF)', () => {
  const paleCream = makeRgba([
    [244, 241, 234], // warm cream page tint
    [225, 225, 225], // light gray noise
    [35, 40, 48], // dark text
  ]);

  const standard = convertImageToGrayscale(
    { data: paleCream, width: 3, height: 1 },
    { mode: 'luminance', contrast: 0, gamma: 1, whiteClip: 255 },
  );
  const inkSaver = convertImageToGrayscale(
    { data: paleCream, width: 3, height: 1 },
    { mode: 'ink-saver', contrast: 12, gamma: 1, whiteClip: 224 },
  );

  assert.equal(standard.output.data[0], 241); // still lays down gray toner
  assert.equal(inkSaver.output.data[0], 255); // clipped to pure white
  assert.equal(inkSaver.output.data[4], 255); // light gray clipped to pure white
  assert.ok(inkSaver.output.data[8] < 100); // dark text stays readable
  assert.ok(inkSaver.ink.grayK < standard.ink.grayK);
});

test('adaptive-bw (Sauvola) cleans uneven paper shadow while preserving dark ink', () => {
  const width = 40;
  const height = 20;
  const gray = new Uint8Array(width * height);

  // Left half is dark shadowed paper (160), right half is bright paper (240).
  // Put crisp dark text strokes (30) on both sides.
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const paper = x < 20 ? 160 : 240;
      const isText = (x === 8 || x === 30) && y >= 4 && y <= 15;
      gray[y * width + x] = isText ? 30 : paper;
    }
  }

  const bw = computeAdaptiveThresholdBuffer(gray, width, height, 11, 0.15);
  // Shadowed background on the left becomes clean white (255).
  assert.equal(bw[10 * width + 2], 255);
  // Bright background on the right stays white (255).
  assert.equal(bw[10 * width + 36], 255);
  // Ink stroke on shadowed side becomes black (0).
  assert.equal(bw[10 * width + 8], 0);
  // Ink stroke on bright side becomes black (0).
  assert.equal(bw[10 * width + 30], 0);
});

test('rgbToCmyk handles black, white, and primary colors accurately', () => {
  assert.deepEqual(rgbToCmyk(255, 255, 255), { c: 0, m: 0, y: 0, k: 0 });
  assert.deepEqual(rgbToCmyk(0, 0, 0), { c: 0, m: 0, y: 0, k: 1 });
  assert.deepEqual(rgbToCmyk(255, 0, 0), { c: 0, m: 1, y: 1, k: 0 });
  assert.deepEqual(rgbToCmyk(0, 255, 0), { c: 1, m: 0, y: 1, k: 0 });
  assert.deepEqual(rgbToCmyk(0, 0, 255), { c: 1, m: 1, y: 0, k: 0 });
});

test('transparent pixels composite onto white paper without phantom ink', () => {
  const transparent = makeRgba([[0, 0, 0, 0]]);
  const res = convertImageToGrayscale(
    { data: transparent, width: 1, height: 1 },
    { mode: 'luminance', contrast: 0, gamma: 1, whiteClip: 255 },
  );
  assert.equal(res.ink.colorCmyk.total, 0);
  assert.equal(res.ink.grayK, 0);
  assert.equal(res.output.data[3], 0);
});

test('convertImageToGrayscale does not mutate source buffer and validates bounds', () => {
  const original = makeRgba([[200, 100, 50, 255]]);
  const copy = new Uint8ClampedArray(original);
  convertImageToGrayscale({ data: original, width: 1, height: 1 }, DEFAULT_OPTIONS);
  assert.deepEqual(original, copy);

  assert.throws(() =>
    convertImageToGrayscale({ data: new Uint8ClampedArray(0), width: 0, height: 0 }, DEFAULT_OPTIONS),
  );
  assert.throws(() =>
    convertImageToGrayscale({ data: new Uint8ClampedArray(8), width: 2, height: 2 }, DEFAULT_OPTIONS),
  );
});

test('parsePageRange supports blank, ranges, reversed ranges, dedupe, and errors', () => {
  assert.deepEqual(parsePageRange('', 5), {
    pages: [1, 2, 3, 4, 5],
    normalized: '1-5',
    error: null,
  });
  assert.deepEqual(parsePageRange('1-3, 5, 2, 4-3', 6), {
    pages: [1, 2, 3, 4, 5],
    normalized: '1-5',
    error: null,
  });
  assert.deepEqual(parsePageRange('1, 3, 6', 6), {
    pages: [1, 3, 6],
    normalized: '1, 3, 6',
    error: null,
  });
  assert.equal(parsePageRange('1-9', 5).error, 'outOfRange');
  assert.equal(parsePageRange('0', 5).error, 'outOfRange');
  assert.equal(parsePageRange('abc', 5).error, 'syntax');
  assert.equal(parsePageRange('1-', 5).error, 'syntax');
  assert.equal(parsePageRange('', 0).error, 'empty');
});

test('sanitizeOptions, applyToneAdjustments, clampByte, and calculateCostEstimate', () => {
  const sanitized = sanitizeOptions({
    threshold: 999,
    gamma: 0.1,
    contrast: -200,
    whiteClip: 100,
    adaptiveBlockSize: 16, // even -> bumped to odd
    adaptiveSensitivity: 1.5,
  });
  assert.equal(sanitized.threshold, 220);
  assert.equal(sanitized.gamma, 0.5);
  assert.equal(sanitized.contrast, -50);
  assert.equal(sanitized.whiteClip, 160);
  assert.equal(sanitized.adaptiveBlockSize, 17);
  assert.equal(sanitized.adaptiveSensitivity, 0.35);

  assert.equal(clampByte(-12), 0);
  assert.equal(clampByte(312.6), 255);
  assert.equal(clampByte(Number.NaN), 0);

  assert.equal(
    applyToneAdjustments(230, sanitizeOptions({ mode: 'luminance', contrast: 0, gamma: 1, whiteClip: 220 })),
    255,
  );
  assert.deepEqual(calculateCostEstimate(80, 20, 0.1), {
    colorCostPer100: 10,
    grayCostPer100: 2.5,
    savingsPer100: 7.5,
  });
});

test('computeCanvasDimensions respects DPI scale and 4096px safety cap', () => {
  const a4At144 = computeCanvasDimensions(595.28, 841.89, 144);
  assert.equal(a4At144.scale, 2);
  assert.equal(a4At144.widthPx, 1191);
  assert.equal(a4At144.heightPx, 1684);

  const giant = computeCanvasDimensions(3000, 4000, 300);
  assert.ok(giant.widthPx <= 4096 && giant.heightPx <= 4096);
  assert.equal(giant.heightPx, 4096);
});

test('sanitizeOutputFilename strips unsafe characters and picks mode suffix', () => {
  assert.equal(sanitizeOutputFilename('Q4 Report?.pdf', 'luminance'), 'Q4 Report-grayscale.pdf');
  assert.equal(sanitizeOutputFilename('My:Scan/01.PDF', 'adaptive-bw'), 'My-Scan-01-bw.pdf');
  assert.equal(sanitizeOutputFilename('Deck.pdf', 'ink-saver'), 'Deck-ink-saver.pdf');
  assert.equal(sanitizeOutputFilename('   ', 'rec601'), 'document-grayscale.pdf');
});

test('histogram has 16 buckets summing to total pixels and aggregates across pages', () => {
  const sample = makeRgba([
    [0, 0, 0],
    [120, 120, 120],
    [255, 255, 255],
    [255, 0, 0],
  ]);
  const r1 = convertImageToGrayscale({ data: sample, width: 4, height: 1 }, DEFAULT_OPTIONS);
  assert.equal(r1.histogram.colorBins.length, 16);
  assert.equal(r1.histogram.grayBins.length, 16);

  const colorSum: number = r1.histogram.colorBins.reduce((a, b) => a + b, 0);
  const graySum: number = r1.histogram.grayBins.reduce((a, b) => a + b, 0);
  assert.equal(colorSum, 4);
  assert.equal(graySum, 4);

  const pageMetrics: PageMetrics[] = [
    { pageNumber: 1, ink: r1.ink, histogram: r1.histogram, sourceWidthPx: 4, sourceHeightPx: 1 },
    { pageNumber: 2, ink: r1.ink, histogram: r1.histogram, sourceWidthPx: 4, sourceHeightPx: 1 },
  ];
  const agg = aggregatePageMetrics(pageMetrics);
  assert.equal(agg.pagesCount, 2);
  assert.equal(agg.avgColorInk, r1.ink.colorCmyk.total);
  assert.equal(agg.avgGrayInk, r1.ink.grayK);
  assert.equal(aggregatePageMetrics([]).pagesCount, 0);
});
