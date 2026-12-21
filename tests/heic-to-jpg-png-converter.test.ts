import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOutputFilename,
  buildStoredZip,
  buildZipFilename,
  computeBatchSummary,
  computeSizeDelta,
  computeTargetDimensions,
  crc32,
  dateToDosDateTime,
  deduplicateFilenames,
  DEFAULT_SETTINGS,
  detectInputFormatLabel,
  getExtension,
  getMattePresetId,
  HEIC_BRANDS,
  HEIF_SEQUENCE_BRANDS,
  isHeicBrand,
  isHeicLikeFile,
  isSupportedInputMimeOrName,
  isValidHexColor,
  normalizeHexColor,
  parseIspeBoxDimensions,
  sanitizeFilenameFragment,
  sniffHeicHeader,
  stripExtension,
  validateSettings,
} from '../src/apps/heic-to-jpg-png-converter/heicConvert.ts';

function makeBox(type: string, payload: Uint8Array, extended = false): Uint8Array {
  const headerSize = extended ? 16 : 8;
  const out = new Uint8Array(headerSize + payload.length);
  const view = new DataView(out.buffer);
  if (extended) {
    view.setUint32(0, 1, false);
    for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
    view.setUint32(8, 0, false);
    view.setUint32(12, out.length, false);
  } else {
    view.setUint32(0, out.length, false);
    for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
  }
  out.set(payload, headerSize);
  return out;
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const chunk of chunks) total += chunk.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function makeFtypPayload(major: string, minorVersion: number, compat: string[]): Uint8Array {
  const out = new Uint8Array(8 + compat.length * 4);
  const view = new DataView(out.buffer);
  for (let i = 0; i < 4; i += 1) out[i] = major.charCodeAt(i);
  view.setUint32(4, minorVersion, false);
  for (let c = 0; c < compat.length; c += 1) {
    const brand = compat[c];
    for (let i = 0; i < 4; i += 1) out[8 + c * 4 + i] = brand.charCodeAt(i);
  }
  return out;
}

function makeIspeBox(width: number, height: number): Uint8Array {
  const payload = new Uint8Array(12);
  const view = new DataView(payload.buffer);
  view.setUint32(0, 0, false);
  view.setUint32(4, width, false);
  view.setUint32(8, height, false);
  return makeBox('ispe', payload);
}

function makeSyntheticHeic(
  major: string,
  compat: string[],
  ispeSizes: Array<{ width: number; height: number }>,
  extendedFtyp = false,
): Uint8Array {
  const ftyp = makeBox('ftyp', makeFtypPayload(major, 0, compat), extendedFtyp);
  const ipco = makeBox('ipco', concatBytes(...ispeSizes.map((s) => makeIspeBox(s.width, s.height))));
  const iprp = makeBox('iprp', ipco);
  const metaFullBoxHeader = new Uint8Array(4);
  const meta = makeBox('meta', concatBytes(metaFullBoxHeader, iprp));
  return concatBytes(ftyp, meta);
}

test('sniffHeicHeader recognizes all 10 required HEIC/HEIF brands and extracts largest ispe dimensions', () => {
  const expectedBrands = [
    'heic',
    'heix',
    'hevc',
    'hevx',
    'heim',
    'heis',
    'hevm',
    'hevs',
    'mif1',
    'msf1',
  ];
  assert.deepEqual(Array.from(HEIC_BRANDS), expectedBrands);

  for (const brand of expectedBrands) {
    const buf = makeSyntheticHeic(brand, [brand], [
      { width: 320, height: 240 },
      { width: 4032, height: 3024 },
    ]);
    const info = sniffHeicHeader(buf);
    assert.equal(info.isHeic, true, `expected ${brand} to be recognized as HEIC/HEIF`);
    assert.equal(info.isSequence, HEIF_SEQUENCE_BRANDS.includes(brand), `sequence flag mismatch for ${brand}`);
    assert.equal(info.majorBrand, brand);
    assert.ok(info.matchedBrands.includes(brand));
    assert.equal(info.width, 4032);
    assert.equal(info.height, 3024);
    assert.equal(isHeicBrand(brand), true);
  }
});

test('sniffHeicHeader handles extended ftyp box, AVIF separation, MP4, and truncated inputs', () => {
  const extHeic = makeSyntheticHeic('heic', ['heic', 'mif1'], [{ width: 1200, height: 900 }], true);
  const extInfo = sniffHeicHeader(extHeic);
  assert.equal(extInfo.isHeic, true);
  assert.equal(extInfo.isSequence, false);
  assert.equal(extInfo.width, 1200);
  assert.equal(extInfo.height, 900);

  // Pure AVIF with mif1 compatible brand should NOT be misclassified as HEIC
  const pureAvif = makeSyntheticHeic('avif', ['avif', 'mif1', 'miaf'], [{ width: 800, height: 600 }]);
  const avifInfo = sniffHeicHeader(pureAvif);
  assert.equal(avifInfo.isHeic, false);
  assert.equal(avifInfo.majorBrand, 'avif');
  assert.equal(avifInfo.width, null);

  // MP4 container
  const mp4 = makeBox('ftyp', makeFtypPayload('isom', 512, ['isom', 'mp42']));
  const mp4Info = sniffHeicHeader(mp4);
  assert.equal(mp4Info.isHeic, false);
  assert.equal(mp4Info.majorBrand, 'isom');
  assert.equal(mp4Info.height, null);

  // Truncated / empty / garbage bytes
  assert.equal(sniffHeicHeader(new Uint8Array(0)).isHeic, false);
  assert.equal(sniffHeicHeader(new Uint8Array(12)).isHeic, false);
  assert.equal(parseIspeBoxDimensions(new Uint8Array([1, 2, 3, 4])), null);

  // Out-of-range ispe dimensions ignored
  const badIspe = makeSyntheticHeic('heic', ['heic'], [{ width: 0, height: 100 }, { width: 70000, height: 70000 }]);
  const badInfo = sniffHeicHeader(badIspe);
  assert.equal(badInfo.isHeic, true);
  assert.equal(badInfo.width, null);
  assert.equal(badInfo.height, null);
});

test('isSupportedInputMimeOrName, isHeicLikeFile, and detectInputFormatLabel handle iPhone and web formats', () => {
  assert.equal(isSupportedInputMimeOrName('image/heic', 'IMG_001.HEIC'), true);
  assert.equal(isSupportedInputMimeOrName('', 'photo.heif'), true);
  assert.equal(isSupportedInputMimeOrName('', 'burst.hif'), true);
  assert.equal(isSupportedInputMimeOrName('image/png', 'logo.png'), true);
  assert.equal(isSupportedInputMimeOrName('application/pdf', 'doc.pdf'), false);
  assert.equal(isSupportedInputMimeOrName('', 'archive.zip'), false);

  assert.equal(isHeicLikeFile('', 'IMG_1024.HEIC'), true);
  assert.equal(isHeicLikeFile('image/heif', 'unnamed'), true);
  assert.equal(isHeicLikeFile('image/jpeg', 'photo.jpg'), false);

  const heicInfo = sniffHeicHeader(makeSyntheticHeic('heic', ['heic'], [{ width: 640, height: 480 }]));
  const heifInfo = sniffHeicHeader(makeSyntheticHeic('mif1', ['mif1'], [{ width: 640, height: 480 }]));
  const seqInfo = sniffHeicHeader(makeSyntheticHeic('hevc', ['hevc', 'msf1'], [{ width: 640, height: 480 }]));

  assert.equal(detectInputFormatLabel('', 'renamed.bin', heicInfo), 'HEIC');
  assert.equal(detectInputFormatLabel('', 'renamed.bin', heifInfo), 'HEIF');
  assert.equal(detectInputFormatLabel('', 'renamed.bin', seqInfo), 'HEICS');
  assert.equal(detectInputFormatLabel('image/webp', 'a.webp'), 'WEBP');
  assert.equal(detectInputFormatLabel('', 'a.JPEG'), 'JPG');
  assert.equal(detectInputFormatLabel('', 'noext'), 'IMG');

  assert.equal(getExtension('folder/IMG_1024.HEIC'), 'heic');
  assert.equal(getExtension('README'), '');
  assert.equal(stripExtension('folder/IMG_1024.HEIC'), 'IMG_1024');
});

test('color helpers and validateSettings enforce strict bounds', () => {
  assert.equal(isValidHexColor('#FFFFFF'), true);
  assert.equal(isValidHexColor('#0f766e'), true);
  assert.equal(isValidHexColor('#FFF'), false);
  assert.equal(isValidHexColor('not-a-hex'), false);

  assert.equal(normalizeHexColor('abc'), '#AABBCC');
  assert.equal(normalizeHexColor('#00ff88'), '#00FF88');
  assert.equal(normalizeHexColor('xyz'), null);

  assert.equal(getMattePresetId('#ffffff'), 'white');
  assert.equal(getMattePresetId('#000'), 'black');
  assert.equal(getMattePresetId('#e5e7eb'), 'light-gray');
  assert.equal(getMattePresetId('#123456'), 'custom');

  assert.deepEqual(validateSettings(DEFAULT_SETTINGS), []);

  const invalidJpeg = {
    ...DEFAULT_SETTINGS,
    format: 'jpeg' as const,
    quality: 5,
    matteColor: '#GGG',
    resize: { mode: 'bounding-box' as const, maxWidth: 10.5, maxHeight: 20000, scalePct: 100 },
    filename: { prefix: 'p'.repeat(65), suffix: 's'.repeat(65), lowercase: false },
  };
  assert.deepEqual(validateSettings(invalidJpeg), [
    'quality-range',
    'matte-hex',
    'max-width-range',
    'max-height-range',
    'prefix-length',
    'suffix-length',
  ]);

  // Matte hex error is ignored when outputting lossless PNG
  const pngWithBadMatte = { ...DEFAULT_SETTINGS, format: 'png' as const, matteColor: 'bad' };
  assert.deepEqual(validateSettings(pngWithBadMatte), []);

  const badScale = {
    ...DEFAULT_SETTINGS,
    resize: { ...DEFAULT_SETTINGS.resize, mode: 'scale' as const, scalePct: 10 },
  };
  assert.deepEqual(validateSettings(badScale), ['scale-range']);
});

test('computeTargetDimensions supports all 5 modes without upscaling', () => {
  assert.deepEqual(
    computeTargetDimensions(4032, 3024, { mode: 'original', maxWidth: 800, maxHeight: 800, scalePct: 50 }),
    { width: 4032, height: 3024, scaled: false },
  );

  // Max width downscales landscape and leaves smaller image untouched
  assert.deepEqual(
    computeTargetDimensions(2400, 1200, { mode: 'max-width', maxWidth: 1200, maxHeight: 1200, scalePct: 100 }),
    { width: 1200, height: 600, scaled: true },
  );
  assert.deepEqual(
    computeTargetDimensions(800, 600, { mode: 'max-width', maxWidth: 1200, maxHeight: 1200, scalePct: 100 }),
    { width: 800, height: 600, scaled: false },
  );

  // Max height
  assert.deepEqual(
    computeTargetDimensions(1000, 2000, { mode: 'max-height', maxWidth: 1600, maxHeight: 1000, scalePct: 100 }),
    { width: 500, height: 1000, scaled: true },
  );

  // Bounding box
  assert.deepEqual(
    computeTargetDimensions(4032, 3024, { mode: 'bounding-box', maxWidth: 1600, maxHeight: 1600, scalePct: 100 }),
    { width: 1600, height: 1200, scaled: true },
  );
  assert.deepEqual(
    computeTargetDimensions(800, 800, { mode: 'bounding-box', maxWidth: 1600, maxHeight: 1600, scalePct: 100 }),
    { width: 800, height: 800, scaled: false },
  );

  // Scale %
  assert.deepEqual(
    computeTargetDimensions(1000, 500, { mode: 'scale', maxWidth: 1600, maxHeight: 1600, scalePct: 50 }),
    { width: 500, height: 250, scaled: true },
  );

  assert.throws(() =>
    computeTargetDimensions(0, 500, { mode: 'original', maxWidth: 1600, maxHeight: 1600, scalePct: 100 }),
  );
});

test('worked example from locales EN/VI matches exact dimensions, savings, names, and ZIP byte size', () => {
  const filenameOpts = { prefix: 'web-', suffix: '-jpg', lowercase: true };
  const resizeOpts = { mode: 'bounding-box' as const, maxWidth: 1600, maxHeight: 1600, scalePct: 100 };

  assert.deepEqual(computeTargetDimensions(4032, 3024, resizeOpts), {
    width: 1600,
    height: 1200,
    scaled: true,
  });
  assert.deepEqual(computeTargetDimensions(800, 800, resizeOpts), {
    width: 800,
    height: 800,
    scaled: false,
  });
  assert.deepEqual(computeTargetDimensions(1000, 1000, resizeOpts), {
    width: 1000,
    height: 1000,
    scaled: false,
  });

  const rawNames = [
    buildOutputFilename('IMG_1024.HEIC', 'jpeg', filenameOpts),
    buildOutputFilename('Sticker.heic', 'jpeg', filenameOpts),
    buildOutputFilename('sticker.heif', 'jpeg', filenameOpts),
  ];
  const uniqueNames = deduplicateFilenames(rawNames);
  assert.deepEqual(uniqueNames, [
    'web-img_1024-jpg.jpg',
    'web-sticker-jpg.jpg',
    'web-sticker-jpg-2.jpg',
  ]);

  const d1 = computeSizeDelta(1_800_000, 420_000);
  const d2 = computeSizeDelta(120_000, 90_000);
  const d3 = computeSizeDelta(280_000, 140_000);
  assert.equal(d1.direction, 'saved');
  assert.equal(Number(d1.deltaPct.toFixed(1)), -76.7);
  assert.equal(Number(d2.deltaPct.toFixed(1)), -25.0);
  assert.equal(Number(d3.deltaPct.toFixed(1)), -50.0);

  const summary = computeBatchSummary([
    { id: '1', name: 'IMG_1024.HEIC', inputBytes: 1_800_000, outputBytes: 420_000, status: 'done' },
    { id: '2', name: 'Sticker.heic', inputBytes: 120_000, outputBytes: 90_000, status: 'done' },
    { id: '3', name: 'sticker.heif', inputBytes: 280_000, outputBytes: 140_000, status: 'done' },
  ]);
  assert.equal(summary.totalInputBytes, 2_200_000);
  assert.equal(summary.totalOutputBytes, 650_000);
  assert.equal(summary.netDeltaBytes, -1_550_000);
  assert.equal(Number(summary.netDeltaPct.toFixed(1)), -70.5);
  assert.equal(summary.largestSaving?.name, 'IMG_1024.HEIC');
  assert.equal(summary.largestSaving?.savedBytes, 1_380_000);
  assert.equal(Number((summary.largestSaving?.savedPct ?? 0).toFixed(1)), 76.7);

  assert.equal(buildZipFilename('jpeg', 3), 'heic-batch-3-jpg.zip');

  const zipBytes = buildStoredZip([
    { name: uniqueNames[0], data: new Uint8Array(420_000) },
    { name: uniqueNames[1], data: new Uint8Array(90_000) },
    { name: uniqueNames[2], data: new Uint8Array(140_000) },
  ]);
  assert.equal(zipBytes.byteLength - 650_000, 370);
  assert.equal(zipBytes.byteLength, 650_370);
});

test('crc32, dateToDosDateTime, sanitizeFilenameFragment, and buildStoredZip conform to spec', () => {
  const vector = new TextEncoder().encode('123456789');
  assert.equal(crc32(vector), 0xcbf43926);

  const dosMin = dateToDosDateTime(new Date('1970-01-01T00:00:00Z'));
  assert.equal(dosMin.dosDate, (1 << 5) | 1);
  assert.equal(dosMin.dosTime, 0);

  assert.equal(sanitizeFilenameFragment('My Photo: 2026?.heic'), 'My-Photo-2026.heic');

  const entryA = new TextEncoder().encode('hello');
  const entryB = new TextEncoder().encode('world!');
  const zip = buildStoredZip([
    { name: '../dir/same.jpg', data: entryA },
    { name: 'dir/same.jpg', data: entryB },
  ]);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

  // Local file header signature, UTF-8 flag, stored method 0, CRC
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint16(6, true), 0x0800);
  assert.equal(view.getUint16(8, true), 0);
  assert.equal(view.getUint32(14, true), crc32(entryA));
  assert.equal(view.getUint32(18, true), entryA.length);

  // End of central directory signature and entry count
  const eocdOffset = zip.byteLength - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), 2);
  assert.equal(view.getUint16(eocdOffset + 10, true), 2);

  // Central directory signature
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  assert.equal(view.getUint32(cdOffset, true), 0x02014b50);

  // Confirm duplicate filename was deduplicated
  const zipText = new TextDecoder().decode(zip);
  assert.ok(zipText.includes('dir/same.jpg'));
  assert.ok(zipText.includes('dir/same-2.jpg'));
});
