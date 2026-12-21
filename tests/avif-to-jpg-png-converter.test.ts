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
  isSupportedInputMimeOrName,
  isValidHexColor,
  normalizeHexColor,
  parseIspeBoxDimensions,
  sanitizeFilenameFragment,
  sniffAvifHeader,
  stripExtension,
  validateSettings,
} from '../src/apps/avif-to-jpg-png-converter/avifConvert.ts';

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
  view.setUint32(0, 0, false); // version + flags
  view.setUint32(4, width, false);
  view.setUint32(8, height, false);
  return makeBox('ispe', payload);
}

function makeSyntheticAvif(
  major: string,
  compat: string[],
  ispeSizes: Array<{ width: number; height: number }>,
  extendedFtyp = false,
): Uint8Array {
  const ftyp = makeBox('ftyp', makeFtypPayload(major, 0, compat), extendedFtyp);
  const ipco = makeBox('ipco', concatBytes(...ispeSizes.map((s) => makeIspeBox(s.width, s.height))));
  const iprp = makeBox('iprp', ipco);
  const metaFullBoxHeader = new Uint8Array(4); // version + flags
  const meta = makeBox('meta', concatBytes(metaFullBoxHeader, iprp));
  return concatBytes(ftyp, meta);
}

test('sniffAvifHeader detects still AVIF, animated AVIS, and largest ispe dimensions', () => {
  const still = makeSyntheticAvif('avif', ['avif', 'mif1', 'miaf'], [
    { width: 320, height: 240 },
    { width: 1920, height: 1080 },
  ]);
  const stillInfo = sniffAvifHeader(still);
  assert.equal(stillInfo.isAvif, true);
  assert.equal(stillInfo.isAnimated, false);
  assert.equal(stillInfo.majorBrand, 'avif');
  assert.deepEqual(stillInfo.compatibleBrands, ['avif', 'mif1', 'miaf']);
  assert.equal(stillInfo.width, 1920);
  assert.equal(stillInfo.height, 1080);

  const animated = makeSyntheticAvif('avis', ['avif', 'avis', 'msf1'], [
    { width: 800, height: 600 },
  ], true);
  const animInfo = sniffAvifHeader(animated);
  assert.equal(animInfo.isAvif, true);
  assert.equal(animInfo.isAnimated, true);
  assert.equal(animInfo.majorBrand, 'avis');
  assert.equal(animInfo.width, 800);
  assert.equal(animInfo.height, 600);
});

test('sniffAvifHeader and parseIspeBoxDimensions safely reject non-AVIF and truncated data', () => {
  const mp4 = makeBox('ftyp', makeFtypPayload('isom', 512, ['isom', 'mp42']));
  const mp4Info = sniffAvifHeader(mp4);
  assert.equal(mp4Info.isAvif, false);
  assert.equal(mp4Info.majorBrand, 'isom');
  assert.equal(mp4Info.width, null);

  const pngMagic = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]);
  assert.equal(sniffAvifHeader(pngMagic).isAvif, false);
  assert.equal(sniffAvifHeader(new Uint8Array(4)).isAvif, false);
  assert.equal(parseIspeBoxDimensions(new Uint8Array(8)), null);

  const corruptIspe = makeSyntheticAvif('avif', ['avif'], [{ width: 0, height: 500 }]);
  assert.equal(parseIspeBoxDimensions(corruptIspe), null);
});

test('color hex helpers and matte presets work as expected', () => {
  assert.equal(isValidHexColor('#FFFFFF'), true);
  assert.equal(isValidHexColor('#0a1b2c'), true);
  assert.equal(isValidHexColor('#fff'), false);
  assert.equal(isValidHexColor('GGGGGG'), false);

  assert.equal(normalizeHexColor('fff'), '#FFFFFF');
  assert.equal(normalizeHexColor('#1a2b3c'), '#1A2B3C');
  assert.equal(normalizeHexColor('invalid'), null);

  assert.equal(getMattePresetId('#ffffff'), 'white');
  assert.equal(getMattePresetId('#000'), 'black');
  assert.equal(getMattePresetId('#e5e7eb'), 'light-gray');
  assert.equal(getMattePresetId('#123456'), 'custom');
});

test('validateSettings passes default settings and catches every invalid bound', () => {
  assert.deepEqual(validateSettings(DEFAULT_SETTINGS), []);

  assert.deepEqual(
    validateSettings({
      ...DEFAULT_SETTINGS,
      format: 'jpeg',
      quality: 5,
      matteColor: 'not-hex',
      resize: { mode: 'bounding-box', maxWidth: 8, maxHeight: 20000.5, scalePct: 10 },
      filename: { prefix: 'a'.repeat(65), suffix: 'b'.repeat(65), lowercase: false },
    }).sort(),
    [
      'matte-hex',
      'max-height-range',
      'max-width-range',
      'prefix-length',
      'quality-range',
      'suffix-length',
    ],
  );

  assert.deepEqual(
    validateSettings({
      ...DEFAULT_SETTINGS,
      format: 'png',
      matteColor: 'invalid-ignored-for-png',
      resize: { mode: 'scale', maxWidth: 1600, maxHeight: 1600, scalePct: 10 },
    }),
    ['scale-range'],
  );
});

test('file extension, support checks, and format detection handle AVIF headers and extensions', () => {
  assert.equal(getExtension('C:\\photos\\hero.AVIF'), 'avif');
  assert.equal(getExtension('.hidden'), '');
  assert.equal(stripExtension('/dir/my.photo.avif'), 'my.photo');

  assert.equal(isSupportedInputMimeOrName('image/avif', 'shot.bin'), true);
  assert.equal(isSupportedInputMimeOrName('', 'shot.avif'), true);
  assert.equal(isSupportedInputMimeOrName('image/webp', 'a.webp'), true);
  assert.equal(isSupportedInputMimeOrName('application/pdf', 'doc.pdf'), false);

  const avifInfo = sniffAvifHeader(makeSyntheticAvif('avif', ['avif'], [{ width: 400, height: 300 }]));
  const avisInfo = sniffAvifHeader(makeSyntheticAvif('avis', ['avis'], [{ width: 400, height: 300 }]));
  assert.equal(detectInputFormatLabel('application/octet-stream', 'mystery.bin', avifInfo), 'AVIF');
  assert.equal(detectInputFormatLabel('image/avif', 'loop.avif', avisInfo), 'AVIS');
  assert.equal(detectInputFormatLabel('image/jpeg', 'pic.jpeg'), 'JPG');
  assert.equal(detectInputFormatLabel('', 'vector.png'), 'PNG');
  assert.equal(detectInputFormatLabel('', 'other.tiff'), 'IMG');
});

test('filename sanitization, templates, and deduplication prevent collisions', () => {
  assert.equal(sanitizeFilenameFragment('  My:Bad*File  name..v2  '), '-MyBadFile-name.v2-');
  assert.equal(
    buildOutputFilename('Hero Banner!.AVIF', 'jpeg', {
      prefix: 'web ',
      suffix: ' -opt',
      lowercase: true,
    }),
    'web-hero-banner!-opt.jpg',
  );
  assert.equal(
    buildOutputFilename('...', 'png', { prefix: '', suffix: '', lowercase: false }),
    'image.png',
  );

  assert.deepEqual(
    deduplicateFilenames(['icon.jpg', 'Icon.jpg', 'icon.jpg', 'icon-2.jpg', 'noext', 'noext']),
    ['icon.jpg', 'Icon-2.jpg', 'icon-3.jpg', 'icon-2-2.jpg', 'noext', 'noext-2'],
  );
});

test('computeTargetDimensions covers all 5 modes without upscaling fit modes', () => {
  assert.deepEqual(
    computeTargetDimensions(1000, 500, { mode: 'original', maxWidth: 100, maxHeight: 100, scalePct: 50 }),
    { width: 1000, height: 500, scaled: false },
  );
  assert.deepEqual(
    computeTargetDimensions(2000, 1000, { mode: 'max-width', maxWidth: 1000, maxHeight: 1000, scalePct: 100 }),
    { width: 1000, height: 500, scaled: true },
  );
  assert.deepEqual(
    computeTargetDimensions(600, 400, { mode: 'max-width', maxWidth: 1000, maxHeight: 1000, scalePct: 100 }),
    { width: 600, height: 400, scaled: false },
  );
  assert.deepEqual(
    computeTargetDimensions(800, 1600, { mode: 'max-height', maxWidth: 1200, maxHeight: 800, scalePct: 100 }),
    { width: 400, height: 800, scaled: true },
  );
  assert.deepEqual(
    computeTargetDimensions(2400, 1600, { mode: 'bounding-box', maxWidth: 1200, maxHeight: 1200, scalePct: 100 }),
    { width: 1200, height: 800, scaled: true },
  );
  assert.deepEqual(
    computeTargetDimensions(1000, 800, { mode: 'scale', maxWidth: 100, maxHeight: 100, scalePct: 50 }),
    { width: 500, height: 400, scaled: true },
  );
  assert.throws(() =>
    computeTargetDimensions(0, 500, { mode: 'original', maxWidth: 100, maxHeight: 100, scalePct: 100 }),
  );
});

test('CRC-32, DOS datetime, and stored ZIP archive binary layout are valid', () => {
  const vector = new TextEncoder().encode('123456789');
  assert.equal(crc32(vector), 0xcbf43926);

  const dos = dateToDosDateTime(new Date('2026-06-15T12:30:20Z'));
  assert.equal(dos.dosTime, (12 << 11) | (30 << 5) | 10);
  assert.equal(dos.dosDate, ((2026 - 1980) << 9) | (6 << 5) | 15);

  const payloadA = new Uint8Array([1, 2, 3, 4]);
  const payloadB = new TextEncoder().encode('hello zip');
  const zip = buildStoredZip([
    { name: '../nested/photo.jpg', data: payloadA },
    { name: '../nested/photo.jpg', data: payloadB },
  ]);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

  assert.equal(view.getUint32(0, true), 0x04034b50); // Local header sig
  assert.equal(view.getUint16(6, true), 0x0800); // UTF-8 flag
  assert.equal(view.getUint16(8, true), 0); // Method 0 stored
  assert.equal(view.getUint32(14, true), crc32(payloadA));

  // Verify EOCD at tail
  const eocdOffset = zip.length - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 8, true), 2);
  assert.equal(view.getUint16(eocdOffset + 10, true), 2);
});

test('worked example from EN/VI docs matches exact dimensions, deltas, summary, and ZIP byte count', () => {
  const resize = { mode: 'bounding-box' as const, maxWidth: 1200, maxHeight: 1200, scalePct: 100 };
  const filenameOpts = { prefix: 'export-', suffix: '-jpg', lowercase: true };

  const d1 = computeTargetDimensions(2400, 1600, resize);
  const d2 = computeTargetDimensions(640, 640, resize);
  const d3 = computeTargetDimensions(900, 900, resize);
  assert.deepEqual(d1, { width: 1200, height: 800, scaled: true });
  assert.deepEqual(d2, { width: 640, height: 640, scaled: false });
  assert.deepEqual(d3, { width: 900, height: 900, scaled: false });

  const names = deduplicateFilenames([
    buildOutputFilename('Mountain View.avif', 'jpeg', filenameOpts),
    buildOutputFilename('logo.avif', 'jpeg', filenameOpts),
    buildOutputFilename('Logo.png', 'jpeg', filenameOpts),
  ]);
  assert.deepEqual(names, [
    'export-mountain-view-jpg.jpg',
    'export-logo-jpg.jpg',
    'export-logo-jpg-2.jpg',
  ]);

  const delta1 = computeSizeDelta(280_000, 196_000);
  const delta2 = computeSizeDelta(45_000, 36_000);
  const delta3 = computeSizeDelta(115_000, 138_000);
  assert.equal(delta1.direction, 'saved');
  assert.equal(Math.round(delta1.deltaPct * 10) / 10, -30.0);
  assert.equal(delta2.direction, 'saved');
  assert.equal(Math.round(delta2.deltaPct * 10) / 10, -20.0);
  assert.equal(delta3.direction, 'expanded');
  assert.equal(Math.round(delta3.deltaPct * 10) / 10, 20.0);

  const summary = computeBatchSummary([
    { id: '1', name: 'Mountain View.avif', inputBytes: 280_000, outputBytes: 196_000, status: 'done' },
    { id: '2', name: 'logo.avif', inputBytes: 45_000, outputBytes: 36_000, status: 'done' },
    { id: '3', name: 'Logo.png', inputBytes: 115_000, outputBytes: 138_000, status: 'done' },
  ]);
  assert.equal(summary.totalInputBytes, 440_000);
  assert.equal(summary.totalOutputBytes, 370_000);
  assert.equal(summary.netDeltaBytes, -70_000);
  assert.equal(Math.round(summary.netDeltaPct * 10) / 10, -15.9);
  assert.equal(summary.largestSaving?.name, 'Mountain View.avif');
  assert.equal(summary.largestSaving?.savedBytes, 84_000);
  assert.equal(Math.round((summary.largestSaving?.savedPct ?? 0) * 10) / 10, 30.0);

  const zipName = buildZipFilename('jpeg', 3);
  assert.equal(zipName, 'avif-batch-3-jpg.zip');

  const zipBytes = buildStoredZip([
    { name: names[0], data: new Uint8Array(196_000) },
    { name: names[1], data: new Uint8Array(36_000) },
    { name: names[2], data: new Uint8Array(138_000) },
  ]);
  assert.equal(zipBytes.byteLength - 370_000, 386);
  assert.equal(zipBytes.byteLength, 370_386);
});
