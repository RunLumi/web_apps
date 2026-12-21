import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStoredZip,
  colorDistanceRgb,
  computeRenderScale,
  crc32,
  cropRgbaBuffer,
  DEFAULT_EXTRACT_OPTIONS,
  estimateEffectiveResolution,
  expandBoundsWithPadding,
  extractTransparentPixels,
  findOpaqueBounds,
  hexToRgb,
  normalizeHexColor,
  parsePageRange,
  processPagePixels,
  rgbToHex,
  sanitizeBaseName,
  sanitizePngFilename,
  sanitizeZipFilename,
} from '../src/apps/pdf-to-transparent-png/transparentPng.ts';

function makeSolidBuffer(
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < buf.length; i += 4) {
    buf[i] = r;
    buf[i + 1] = g;
    buf[i + 2] = b;
    buf[i + 3] = a;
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
  const i = (y * width + x) * 4;
  buf[i] = r;
  buf[i + 1] = g;
  buf[i + 2] = b;
  buf[i + 3] = a;
}

function getPixel(buf: Uint8ClampedArray, width: number, x: number, y: number) {
  const i = (y * width + x) * 4;
  return { r: buf[i], g: buf[i + 1], b: buf[i + 2], a: buf[i + 3] };
}

test('color normalization and distance helpers', () => {
  assert.equal(normalizeHexColor('#FFF'), '#ffffff');
  assert.equal(normalizeHexColor('0f172a'), '#0f172a');
  assert.equal(normalizeHexColor('bad-hex', '#123456'), '#123456');
  assert.deepEqual(hexToRgb('#0f172a'), { r: 15, g: 23, b: 42 });
  assert.equal(rgbToHex(15, 23, 42), '#0f172a');
  assert.equal(rgbToHex(300, -5, 128), '#ff0080');
  assert.equal(colorDistanceRgb(255, 255, 255, 255, 255, 255), 0);
  assert.ok(Math.abs(colorDistanceRgb(0, 0, 0, 255, 255, 255) - Math.sqrt(3 * 255 * 255)) < 1e-9);
});

test('worked example: 10x10 frame with 4x4 navy mark trims to 6x6 (84% transparent, 64% area saved)', () => {
  const width = 10;
  const height = 10;
  const src = makeSolidBuffer(width, height, 255, 255, 255, 255);
  for (let y = 3; y <= 6; y++) {
    for (let x = 3; x <= 6; x++) {
      setPixel(src, width, x, y, 15, 23, 42, 255);
    }
  }
  const snapshot = new Uint8ClampedArray(src);

  const result = processPagePixels(src, width, height, {
    ...DEFAULT_EXTRACT_OPTIONS,
    mode: 'knockout',
    keyColor: '#ffffff',
    tolerance: 28,
    feather: 18,
    decontaminate: true,
    autoTrim: true,
    trimPaddingPx: 1,
  });

  // Source buffer must never be mutated
  assert.deepEqual(src, snapshot);

  assert.equal(result.stats.pixelCount, 100);
  assert.equal(result.stats.transparentPixelCount, 84);
  assert.equal(result.stats.opaquePixelCount, 16);
  assert.ok(Math.abs(result.stats.transparentShare - 0.84) < 1e-9);
  assert.ok(Math.abs(result.stats.opaqueShare - 0.16) < 1e-9);
  assert.equal(result.stats.isEmpty, false);

  assert.deepEqual(result.rawBounds, { x: 3, y: 3, width: 4, height: 4 });
  assert.deepEqual(result.trimmedBounds, { x: 2, y: 2, width: 6, height: 6 });
  assert.equal(result.outputWidth, 6);
  assert.equal(result.outputHeight, 6);
  assert.equal(result.wasTrimmed, true);
  assert.ok(Math.abs(result.areaReductionShare - 0.64) < 1e-9);

  // Corner of trimmed output is transparent padding; center pixel is exact navy mark.
  assert.deepEqual(getPixel(result.pixels, 6, 0, 0), { r: 0, g: 0, b: 0, a: 0 });
  assert.deepEqual(getPixel(result.pixels, 6, 2, 2), { r: 15, g: 23, b: 42, a: 255 });
});

test('native mode preserves existing alpha channel and cleans RGB on fully transparent pixels', () => {
  const src = makeSolidBuffer(2, 1, 255, 255, 255, 0);
  setPixel(src, 2, 1, 0, 12, 140, 130, 180);

  const extracted = extractTransparentPixels(src, 2, 1, {
    ...DEFAULT_EXTRACT_OPTIONS,
    mode: 'native',
    recolorEnabled: false,
  });

  assert.deepEqual(getPixel(extracted.pixels, 2, 0, 0), { r: 0, g: 0, b: 0, a: 0 });
  assert.deepEqual(getPixel(extracted.pixels, 2, 1, 0), { r: 12, g: 140, b: 130, a: 180 });
  assert.equal(extracted.stats.transparentPixelCount, 1);
  assert.equal(extracted.stats.semiTransparentPixelCount, 1);
  assert.equal(extracted.stats.opaquePixelCount, 0);
});

test('knockout feather and edge decontamination remove white halos on blended edge pixels', () => {
  // 50% blend of pure black ink (0,0,0) and white paper (255,255,255) -> (128,128,128)
  const src = makeSolidBuffer(3, 1, 255, 255, 255, 255);
  setPixel(src, 3, 1, 0, 128, 128, 128, 255); // distance from white ≈ 219.97
  setPixel(src, 3, 2, 0, 210, 210, 210, 255); // distance from white ≈ 77.94

  // Tolerance 58 + feather 40 spans [58..98], so pixel 2 sits right near the midpoint (alpha ~0.5)
  const withDecontam = extractTransparentPixels(src, 3, 1, {
    ...DEFAULT_EXTRACT_OPTIONS,
    mode: 'knockout',
    keyColor: '#ffffff',
    tolerance: 58,
    feather: 40,
    decontaminate: true,
  });
  const withoutDecontam = extractTransparentPixels(src, 3, 1, {
    ...DEFAULT_EXTRACT_OPTIONS,
    mode: 'knockout',
    keyColor: '#ffffff',
    tolerance: 58,
    feather: 40,
    decontaminate: false,
  });

  // Pixel 0 (exact white) is knocked out completely
  assert.deepEqual(getPixel(withDecontam.pixels, 3, 0, 0), { r: 0, g: 0, b: 0, a: 0 });
  // Pixel 1 (dark gray, far beyond feather) remains fully opaque
  assert.deepEqual(getPixel(withDecontam.pixels, 3, 1, 0), { r: 128, g: 128, b: 128, a: 255 });

  // Pixel 2 is semi-transparent, and decontamination lowers its RGB significantly to remove white halo
  const pDecontam = getPixel(withDecontam.pixels, 3, 2, 0);
  const pRaw = getPixel(withoutDecontam.pixels, 3, 2, 0);
  assert.ok(pDecontam.a > 80 && pDecontam.a < 180, `Expected mid alpha, got ${pDecontam.a}`);
  assert.equal(pDecontam.a, pRaw.a);
  assert.ok(
    pDecontam.r < pRaw.r - 40,
    `Expected decontaminated RGB (${pDecontam.r}) to be much darker than raw (${pRaw.r})`,
  );
});

test('optional ink recolor replaces opaque and semi-transparent RGB while preserving alpha', () => {
  const src = makeSolidBuffer(2, 1, 0, 0, 0, 0);
  setPixel(src, 2, 1, 0, 200, 40, 20, 140);

  const res = extractTransparentPixels(src, 2, 1, {
    ...DEFAULT_EXTRACT_OPTIONS,
    mode: 'native',
    recolorEnabled: true,
    recolorColor: '#ffffff',
  });

  assert.deepEqual(getPixel(res.pixels, 2, 0, 0), { r: 0, g: 0, b: 0, a: 0 });
  assert.deepEqual(getPixel(res.pixels, 2, 1, 0), { r: 255, g: 255, b: 255, a: 140 });
});

test('findOpaqueBounds, expandBoundsWithPadding, and cropRgbaBuffer handle empty and clamped cases', () => {
  const empty = makeSolidBuffer(5, 5, 0, 0, 0, 0);
  assert.equal(findOpaqueBounds(empty, 5, 5), null);

  const processedEmpty = processPagePixels(empty, 5, 5, {
    ...DEFAULT_EXTRACT_OPTIONS,
    mode: 'native',
    autoTrim: true,
    trimPaddingPx: 4,
  });
  assert.equal(processedEmpty.stats.isEmpty, true);
  assert.equal(processedEmpty.rawBounds, null);
  assert.equal(processedEmpty.wasTrimmed, false);
  assert.equal(processedEmpty.areaReductionShare, 0);

  const expanded = expandBoundsWithPadding({ x: 1, y: 2, width: 3, height: 4 }, 10, 8, 7);
  assert.deepEqual(expanded, { x: 0, y: 0, width: 8, height: 7 });

  const grid = makeSolidBuffer(4, 4, 255, 255, 255, 255);
  setPixel(grid, 4, 2, 1, 10, 20, 30, 255);
  const cropped = cropRgbaBuffer(grid, 4, 4, { x: 2, y: 1, width: 2, height: 2 });
  assert.equal(cropped.length, 16);
  assert.deepEqual(getPixel(cropped, 2, 0, 0), { r: 10, g: 20, b: 30, a: 255 });
});

test('computeRenderScale and estimateEffectiveResolution enforce max pixel cap', () => {
  const letterScale = computeRenderScale(150, 612, 792);
  assert.ok(Math.abs(letterScale - 150 / 72) < 1e-9);

  const letterRes = estimateEffectiveResolution(150, 612, 792);
  assert.equal(letterRes.widthPx, 1275);
  assert.equal(letterRes.heightPx, 1650);
  assert.equal(letterRes.capped, false);

  // Huge CAD sheet at 400 DPI hits MAX_RENDER_SIDE_PX (4200)
  const huge = estimateEffectiveResolution(400, 1200, 2400);
  assert.equal(huge.capped, true);
  assert.equal(huge.heightPx, 4200);
  assert.equal(huge.widthPx, 2100);
});

test('parsePageRange handles blank, mixed ranges, deduplication, and invalid input', () => {
  assert.deepEqual(parsePageRange('', 4), { pages: [1, 2, 3, 4], error: null });
  assert.deepEqual(parsePageRange('3, 1-2, 2, 5', 6), { pages: [1, 2, 3, 5], error: null });
  assert.deepEqual(parsePageRange('1, , 2', 4), { pages: [], error: 'syntax' });
  assert.deepEqual(parsePageRange('abc', 4), { pages: [], error: 'syntax' });
  assert.deepEqual(parsePageRange('0', 4), { pages: [], error: 'out-of-range' });
  assert.deepEqual(parsePageRange('3-1', 4), { pages: [], error: 'out-of-range' });
  assert.deepEqual(parsePageRange('2-7', 5), { pages: [], error: 'out-of-range' });
  assert.deepEqual(parsePageRange('1', 0), { pages: [], error: 'out-of-range' });
});

test('filename sanitizers produce clean predictable names', () => {
  assert.equal(sanitizeBaseName('My Brand Logo (Final).PDF'), 'My-Brand-Logo-Final');
  assert.equal(sanitizeBaseName('   .pdf'), 'document');
  assert.equal(
    sanitizePngFilename('seal.pdf', 2, 12, true),
    'seal-p02-transparent-trimmed.png',
  );
  assert.equal(
    sanitizePngFilename('seal.pdf', 3, 120, false),
    'seal-p003-transparent.png',
  );
  assert.equal(sanitizeZipFilename('seal.pdf'), 'seal-transparent-pngs.zip');
});

test('crc32 matches standard test vector and buildStoredZip creates a valid archive', () => {
  const vector = new TextEncoder().encode('123456789');
  assert.equal(crc32(vector), 0xcbf43926);

  const fileA = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
  const fileB = new TextEncoder().encode('hello-lumi');
  const zip = buildStoredZip([
    { name: 'page-01.png', data: fileA },
    { name: 'note.txt', data: fileB },
  ]);

  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // First local file header signature PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint16(6, true), 0x0800); // UTF-8 flag
  assert.equal(view.getUint16(8, true), 0); // STORE method
  assert.equal(view.getUint32(14, true), crc32(fileA));
  assert.equal(view.getUint32(18, true), fileA.length);

  // Verify payload bytes stored verbatim right after local header + filename
  const nameLen = view.getUint16(26, true);
  assert.equal(nameLen, 'page-01.png'.length);
  assert.deepEqual(zip.subarray(30 + nameLen, 30 + nameLen + fileA.length), fileA);

  // EOCD record at tail
  const eocdOffset = zip.length - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), 2);
  assert.equal(view.getUint16(eocdOffset + 10, true), 2);
  const centralOffset = view.getUint32(eocdOffset + 16, true);
  assert.equal(view.getUint32(centralOffset, true), 0x02014b50);
});

test('invalid RGBA dimensions and buffer lengths throw RangeError', () => {
  assert.throws(
    () => extractTransparentPixels(new Uint8ClampedArray(12), 2, 2, DEFAULT_EXTRACT_OPTIONS),
    RangeError,
  );
  assert.throws(
    () => findOpaqueBounds(new Uint8ClampedArray(0), 0, 1),
    RangeError,
  );
});
