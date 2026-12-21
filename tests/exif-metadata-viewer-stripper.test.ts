import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildReportJson,
  buildReportText,
  buildSampleJpegWithMetadata,
  buildSampleTiffExif,
  detectImageFormat,
  dmsToDecimal,
  ImageParseError,
  MAX_FILE_BYTES,
  parseImageMetadata,
  parseTiffExif,
  SAMPLE_JPEG_FILENAME,
  sanitizeOutputFilename,
  sanitizeReportFilename,
  stripImageMetadataLossless,
} from '../src/apps/exif-metadata-viewer-stripper/exif.ts';

function u32be(val: number): Uint8Array {
  return new Uint8Array([
    (val >> 24) & 0xff,
    (val >> 16) & 0xff,
    (val >> 8) & 0xff,
    val & 0xff,
  ]);
}

function u32le(val: number): Uint8Array {
  return new Uint8Array([
    val & 0xff,
    (val >> 8) & 0xff,
    (val >> 16) & 0xff,
    (val >> 24) & 0xff,
  ]);
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const enc = new TextEncoder();
  const typeBytes = enc.encode(type);
  const crc = new Uint8Array([0x01, 0x02, 0x03, 0x04]); // preserved verbatim
  return concatBytes([u32be(data.length), typeBytes, data, crc]);
}

function buildTestPng(): Uint8Array {
  const enc = new TextEncoder();
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrData = concatBytes([u32be(16), u32be(12), new Uint8Array([8, 2, 0, 0, 0])]);
  const srgb = makePngChunk('sRGB', new Uint8Array([0]));
  const gama = makePngChunk('gAMA', u32be(45455));
  const iccp = makePngChunk('iCCP', concatBytes([enc.encode('DisplayP3\0'), new Uint8Array([0, 1, 2])]));
  const text = makePngChunk('tEXt', enc.encode('Author\0Jane Doe'));
  const itxt = makePngChunk('iTXt', enc.encode('Software\0\0\0\0\0DemoEditor 3.1'));
  const ztxt = makePngChunk('zTXt', concatBytes([enc.encode('Comment\0'), new Uint8Array([0, 0x78, 0x9c, 0x03])]));
  const phys = makePngChunk('pHYs', concatBytes([u32be(2835), u32be(2835), new Uint8Array([1])]));
  const time = makePngChunk('tIME', new Uint8Array([0x07, 0xe9, 6, 15, 14, 32, 10])); // 2025-06-15 14:32:10
  const exif = makePngChunk('eXIf', buildSampleTiffExif(true));
  const idat = makePngChunk('IDAT', new Uint8Array([0x10, 0x20, 0x30, 0x40]));
  const iend = makePngChunk('IEND', new Uint8Array(0));
  return concatBytes([sig, makePngChunk('IHDR', ihdrData), srgb, gama, iccp, text, itxt, ztxt, phys, time, exif, idat, iend]);
}

function makeWebpChunk(fourCC: string, data: Uint8Array): Uint8Array {
  const enc = new TextEncoder();
  const pad = data.length % 2 === 1 ? new Uint8Array([0]) : new Uint8Array(0);
  return concatBytes([enc.encode(fourCC), u32le(data.length), data, pad]);
}

function buildTestWebp(): Uint8Array {
  const enc = new TextEncoder();
  // VP8X flags: ICC(0x20) | EXIF(0x08) | XMP(0x04) = 0x2C
  const vp8xPayload = new Uint8Array([0x2c, 0, 0, 0, 99, 0, 0, 49, 0, 0]); // 100x50
  const iccp = makeWebpChunk('ICCP', new Uint8Array([1, 2, 3, 4]));
  const vp8 = makeWebpChunk('VP8 ', new Uint8Array([0xaa, 0xbb, 0xcc, 0xdd]));
  const exif = makeWebpChunk('EXIF', buildSampleTiffExif(true));
  const xmp = makeWebpChunk(
    'XMP ',
    enc.encode('<rdf:Description xmp:CreatorTool="WebP Studio" />'),
  );
  const body = concatBytes([makeWebpChunk('VP8X', vp8xPayload), iccp, vp8, exif, xmp]);
  return concatBytes([enc.encode('RIFF'), u32le(4 + body.length), enc.encode('WEBP'), body]);
}

test('dmsToDecimal converts N/S/E/W accurately and rejects non-finite input', () => {
  assert.equal(dmsToDecimal(37, 46, 29.64, 'N'), 37.7749);
  assert.equal(dmsToDecimal(122, 25, 9.84, 'W'), -122.4194);
  assert.equal(dmsToDecimal(33, 52, 7.68, 'S'), -33.8688);
  assert.equal(dmsToDecimal(151, 12, 33.48, 'E'), 151.2093);
  assert.equal(dmsToDecimal(Number.NaN, 0, 0, 'N'), null);
});

test('parses built-in synthetic sample JPEG with EXIF, GPS, XMP, ICC, thumbnail, and COM', () => {
  const bytes = buildSampleJpegWithMetadata();
  assert.equal(detectImageFormat(bytes), 'jpeg');

  const meta = parseImageMetadata(bytes);
  assert.equal(meta.format, 'jpeg');
  assert.equal(meta.width, 8);
  assert.equal(meta.height, 8);
  assert.equal(meta.endianness, 'little');
  assert.equal(meta.segments.length, 4); // APP1 EXIF, APP1 XMP, APP2 ICC, COM
  assert.equal(meta.hasThumbnail, true);
  assert.equal(meta.hasIccProfile, true);
  assert.equal(meta.hasXmp, true);

  assert.ok(meta.gps);
  assert.equal(meta.gps.latitude, 37.7749);
  assert.equal(meta.gps.longitude, -122.4194);
  assert.equal(meta.gps.altitudeMeters, 16);
  assert.equal(meta.gps.formatted, '37.774900, -122.419400');

  const byName = new Map(meta.tags.map((t) => [t.name, t.value]));
  assert.equal(byName.get('Make'), 'RunLumi');
  assert.equal(byName.get('Model'), 'RunLumi Cam X1');
  assert.equal(byName.get('BodySerialNumber'), 'RLX1-0049281');
  assert.equal(byName.get('DateTimeOriginal'), '2025:06:15 14:32:10');
  assert.equal(byName.get('ExposureTime'), '1/250 s');
  assert.equal(byName.get('FNumber'), 'f/2.8');
  assert.equal(byName.get('ISOSpeedRatings'), '200');
  assert.equal(byName.get('FocalLength'), '35 mm');
  assert.equal(byName.get('JPEG Comment'), 'Demo sample created by RunLumi EXIF Inspector');

  assert.equal(meta.audit.score, 100);
  assert.equal(meta.audit.level, 'critical');
  assert.equal(meta.audit.flags.length, 7);
});

test('parses Big-Endian (MM) TIFF EXIF accurately', () => {
  const tiff = buildSampleTiffExif(false);
  const parsed = parseTiffExif(tiff);
  assert.ok(parsed);
  assert.equal(parsed.endianness, 'big');
  assert.equal(parsed.gps?.formatted, '37.774900, -122.419400');
  assert.equal(parsed.tags.find((t) => t.name === 'Model')?.value, 'RunLumi Cam X1');
  assert.equal(parsed.tags.find((t) => t.name === 'BodySerialNumber')?.value, 'RLX1-0049281');
});

test('lossless JPEG strip removes all metadata and keeps compressed scan bytes identical', () => {
  const sample = buildSampleJpegWithMetadata();
  const res = stripImageMetadataLossless(sample, { preserveIcc: false });
  assert.equal(res.scanIdentical, true);
  assert.ok(res.bytesSaved > 0);
  assert.equal(res.bytesAfter, sample.length - res.bytesSaved);
  assert.equal(res.preservedSegments.length, 0);

  const after = parseImageMetadata(res.bytes);
  assert.equal(after.format, 'jpeg');
  assert.equal(after.width, 8);
  assert.equal(after.height, 8);
  assert.equal(after.tags.length, 0);
  assert.equal(after.segments.length, 0);
  assert.equal(after.gps, null);
  assert.equal(after.hasXmp, false);
  assert.equal(after.hasIccProfile, false);
  assert.equal(after.audit.score, 0);
  assert.equal(after.audit.level, 'clean');
});

test('lossless JPEG strip honors preserveIcc toggle', () => {
  const sample = buildSampleJpegWithMetadata();
  const withIcc = stripImageMetadataLossless(sample, { preserveIcc: true });
  const withoutIcc = stripImageMetadataLossless(sample, { preserveIcc: false });

  assert.equal(withIcc.scanIdentical, true);
  assert.equal(withIcc.preservedSegments.length, 1);
  assert.equal(withIcc.preservedSegments[0].label, 'APP2 (ICC)');
  assert.ok(withIcc.bytesAfter > withoutIcc.bytesAfter);

  const after = parseImageMetadata(withIcc.bytes);
  assert.equal(after.hasIccProfile, true);
  assert.equal(after.gps, null);
  assert.equal(after.hasXmp, false);
  assert.equal(after.audit.score, 0);
  assert.equal(after.audit.level, 'clean');
});

test('parses and losslessly strips PNG metadata chunks while preserving critical chunks', () => {
  const png = buildTestPng();
  const before = parseImageMetadata(png);
  assert.equal(before.format, 'png');
  assert.equal(before.width, 16);
  assert.equal(before.height, 12);
  assert.equal(before.hasIccProfile, true);
  assert.ok(before.gps);
  assert.equal(before.gps.formatted, '37.774900, -122.419400');
  assert.ok(before.tags.some((t) => t.name === 'Author' && t.value === 'Jane Doe'));
  assert.ok(before.tags.some((t) => t.name === 'tIME' && t.value === '2025-06-15 14:32:10 UTC'));
  assert.ok(before.tags.some((t) => t.name === 'pHYs'));
  assert.ok(before.tags.some((t) => t.name === 'Comment'));

  const stripped = stripImageMetadataLossless(png, { preserveIcc: false });
  assert.equal(stripped.scanIdentical, true);
  assert.ok(stripped.bytesSaved > 0);
  const after = parseImageMetadata(stripped.bytes);
  assert.equal(after.format, 'png');
  assert.equal(after.width, 16);
  assert.equal(after.height, 12);
  assert.equal(after.tags.length, 0);
  assert.equal(after.hasIccProfile, false);
  assert.equal(after.audit.score, 0);

  const strippedKeepIcc = stripImageMetadataLossless(png, { preserveIcc: true });
  const afterKeepIcc = parseImageMetadata(strippedKeepIcc.bytes);
  assert.equal(afterKeepIcc.hasIccProfile, true);
  assert.equal(afterKeepIcc.gps, null);
  assert.equal(afterKeepIcc.audit.score, 0);
});

test('parses and losslessly strips WebP EXIF and XMP chunks and updates VP8X flags', () => {
  const webp = buildTestWebp();
  const before = parseImageMetadata(webp);
  assert.equal(before.format, 'webp');
  assert.equal(before.width, 100);
  assert.equal(before.height, 50);
  assert.equal(before.hasXmp, true);
  assert.equal(before.hasIccProfile, true);
  assert.ok(before.gps);

  const stripped = stripImageMetadataLossless(webp, { preserveIcc: true });
  assert.equal(stripped.scanIdentical, true);
  const after = parseImageMetadata(stripped.bytes);
  assert.equal(after.format, 'webp');
  assert.equal(after.width, 100);
  assert.equal(after.height, 50);
  assert.equal(after.hasXmp, false);
  assert.equal(after.gps, null);
  assert.equal(after.hasIccProfile, true);
  assert.equal(after.audit.score, 0);

  // Verify VP8X flag bits: ICCP (0x20) still set, EXIF (0x08) and XMP (0x04) cleared
  const vp8xFlags = stripped.bytes[20];
  assert.equal(vp8xFlags & 0x20, 0x20);
  assert.equal(vp8xFlags & 0x08, 0);
  assert.equal(vp8xFlags & 0x04, 0);

  // Verify RIFF size matches bytes.length - 8
  const riffSize = new DataView(stripped.bytes.buffer).getUint32(4, true);
  assert.equal(riffSize, stripped.bytes.length - 8);
});

test('report builders and filename sanitizers produce clean outputs', () => {
  const sample = buildSampleJpegWithMetadata();
  const before = parseImageMetadata(sample);
  const stripResult = stripImageMetadataLossless(sample, { preserveIcc: false });
  const after = parseImageMetadata(stripResult.bytes);

  assert.equal(sanitizeOutputFilename('vacation photo.JPG'), 'vacation photo-clean.jpg');
  assert.equal(sanitizeReportFilename('vacation.png', 'json'), 'vacation-exif-report.json');
  assert.equal(sanitizeReportFilename('vacation.webp', 'txt'), 'vacation-exif-report.txt');

  const json = JSON.parse(
    buildReportJson({ fileName: SAMPLE_JPEG_FILENAME, before, after, stripResult }),
  );
  assert.equal(json.privacyRiskBefore.score, 100);
  assert.equal(json.privacyRiskAfter.score, 0);
  assert.equal(json.scanIdentical, true);
  assert.equal(json.remainingTagsAfter, 0);

  const txt = buildReportText({ fileName: SAMPLE_JPEG_FILENAME, before, after, stripResult });
  assert.ok(txt.includes('37.774900, -122.419400'));
  assert.ok(txt.includes('RunLumi Cam X1'));
  assert.ok(txt.includes('Remaining Tags After Strip: 0'));
});

test('parses and losslessly strips JPEG APP13 Photoshop/IPTC segment', () => {
  const enc = new TextEncoder();
  const base = buildSampleJpegWithMetadata();
  const bylineVal = enc.encode('Alice Tester');
  const cityVal = enc.encode('Hanoi');
  const iptcPayload = concatBytes([
    enc.encode('Photoshop 3.0\0'),
    new Uint8Array([0x1c, 0x02, 80, 0x00, bylineVal.length]),
    bylineVal,
    new Uint8Array([0x1c, 0x02, 90, 0x00, cityVal.length]),
    cityVal,
  ]);
  const app13Len = iptcPayload.length + 2;
  const app13 = concatBytes([
    new Uint8Array([0xff, 0xed, (app13Len >> 8) & 0xff, app13Len & 0xff]),
    iptcPayload,
  ]);
  // Insert APP13 right after SOI (offset 2)
  const jpegWithIptc = concatBytes([base.subarray(0, 2), app13, base.subarray(2)]);
  const parsed = parseImageMetadata(jpegWithIptc);
  assert.equal(parsed.hasIptc, true);
  assert.equal(parsed.segments.length, 5);
  assert.ok(parsed.tags.some((t) => t.source === 'IPTC' && t.name === 'By-line' && t.value === 'Alice Tester'));
  assert.ok(parsed.tags.some((t) => t.source === 'IPTC' && t.name === 'City' && t.value === 'Hanoi'));

  const stripped = stripImageMetadataLossless(jpegWithIptc, { preserveIcc: false });
  assert.equal(stripped.scanIdentical, true);
  const after = parseImageMetadata(stripped.bytes);
  assert.equal(after.hasIptc, false);
  assert.equal(after.tags.length, 0);
  assert.equal(after.audit.score, 0);
});

test('rejects empty, unsupported, truncated, and oversized buffers cleanly', () => {
  assert.throws(
    () => parseImageMetadata(new Uint8Array(0)),
    (err) => err instanceof ImageParseError && err.code === 'empty',
  );
  assert.throws(
    () => parseImageMetadata(new Uint8Array([1, 2, 3, 4, 5, 6])),
    (err) => err instanceof ImageParseError && err.code === 'unsupported',
  );
  assert.throws(
    () => parseImageMetadata(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x05, 0x00])),
    (err) => err instanceof ImageParseError && err.code === 'corrupt',
  );
  assert.throws(
    () => parseImageMetadata(new Uint8Array(MAX_FILE_BYTES + 1)),
    (err) => err instanceof ImageParseError && err.code === 'tooLarge',
  );
});
