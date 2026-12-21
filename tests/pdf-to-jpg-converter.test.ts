import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aggregateBatchMetrics,
  buildStoredZip,
  clampQuality,
  computeRenderDimensions,
  crc32,
  dedupeFilenames,
  estimateJpgBytes,
  formatJpgFilename,
  formatZipFilename,
  isLightHexColor,
  matchMattePreset,
  MAX_EDGE_PX,
  MAX_PIXELS,
  normalizeHexColor,
  parsePageRange,
  sanitizeBaseName,
} from '../src/apps/pdf-to-jpg-converter/pdfToJpg.ts';

test('computeRenderDimensions matches exact US Letter pixel specs for 72–400 DPI', () => {
  const d72 = computeRenderDimensions(612, 792, 72);
  assert.equal(d72.widthPx, 612);
  assert.equal(d72.heightPx, 792);
  assert.equal(d72.effectiveDpi, 72);
  assert.equal(d72.capped, false);

  const d150 = computeRenderDimensions(612, 792, 150);
  assert.equal(d150.widthPx, 1275);
  assert.equal(d150.heightPx, 1650);
  assert.equal(d150.megapixels, 2.1);
  assert.equal(d150.capped, false);

  const d200 = computeRenderDimensions(612, 792, 200);
  assert.equal(d200.widthPx, 1700);
  assert.equal(d200.heightPx, 2200);
  assert.equal(d200.megapixels, 3.74);
  assert.equal(d200.capped, false);

  const d300 = computeRenderDimensions(612, 792, 300);
  assert.equal(d300.widthPx, 2550);
  assert.equal(d300.heightPx, 3300);
  assert.equal(d300.megapixels, 8.42);
  assert.equal(d300.effectiveDpi, 300);
  assert.equal(d300.capped, false);

  // 400 DPI raw US Letter is 3400 × 4400 px -> capped safely to 4096 px max edge
  const d400 = computeRenderDimensions(612, 792, 400);
  assert.equal(d400.rawWidthPx, 3400);
  assert.equal(d400.rawHeightPx, 4400);
  assert.equal(d400.widthPx, 3165);
  assert.equal(d400.heightPx, 4096);
  assert.equal(d400.megapixels, 12.96);
  assert.equal(d400.effectiveDpi, 372.4);
  assert.equal(d400.capped, true);
});

test('computeRenderDimensions enforces maxPixels ceiling for square posters and supports rotation', () => {
  const poster = computeRenderDimensions(1440, 1440, 300);
  assert.equal(poster.capped, true);
  assert.ok(poster.widthPx <= MAX_EDGE_PX);
  assert.ok(poster.heightPx <= MAX_EDGE_PX);
  assert.ok(poster.widthPx * poster.heightPx <= MAX_PIXELS);
  assert.equal(poster.widthPx, 4000);
  assert.equal(poster.heightPx, 4000);

  const rot90 = computeRenderDimensions(612, 792, 300, { rotation: 90 });
  assert.equal(rot90.widthPx, 3300);
  assert.equal(rot90.heightPx, 2550);
  assert.equal(rot90.rotated, true);

  const rot180 = computeRenderDimensions(612, 792, 300, { rotation: 180 });
  assert.equal(rot180.widthPx, 2550);
  assert.equal(rot180.heightPx, 3300);
  assert.equal(rot180.rotated, false);

  const rot270 = computeRenderDimensions(612, 792, 300, { rotation: 270 });
  assert.equal(rot270.widthPx, 3300);
  assert.equal(rot270.heightPx, 2550);
  assert.equal(rot270.rotated, true);
});

test('estimateJpgBytes matches worked example and scales monotonically with quality & resolution', () => {
  assert.equal(estimateJpgBytes(1275, 1650, 90, 0.9), 258558);
  assert.equal(estimateJpgBytes(2550, 3300, 90, 0.78), 896334);
  assert.equal(estimateJpgBytes(0, 1000, 90), 0);

  const q40 = estimateJpgBytes(2550, 3300, 40);
  const q75 = estimateJpgBytes(2550, 3300, 75);
  const q100 = estimateJpgBytes(2550, 3300, 100);
  assert.ok(q40 > 0 && q40 < q75 && q75 < q100);

  assert.equal(clampQuality(10), 40);
  assert.equal(clampQuality(120), 100);
  assert.equal(clampQuality(87.6), 88);
  assert.equal(clampQuality(Number.NaN), 90);
});

test('parsePageRange handles empty, ranges, deduplication, and invalid/out-of-range inputs', () => {
  assert.deepEqual(parsePageRange('', 4), { pages: [1, 2, 3, 4], error: '' });
  assert.deepEqual(parsePageRange('1-3, 5', 6), { pages: [1, 2, 3, 5], error: '' });
  assert.deepEqual(parsePageRange('4, 2-3, 2, 1', 5), { pages: [1, 2, 3, 4], error: '' });

  assert.equal(parsePageRange('0', 4).error, 'outOfRange');
  assert.equal(parsePageRange('1-7', 4).error, 'outOfRange');
  assert.equal(parsePageRange('5-2', 6).error, 'invalid');
  assert.equal(parsePageRange('1, , 3', 5).error, 'invalid');
  assert.equal(parsePageRange('abc', 5).error, 'invalid');
  assert.equal(parsePageRange('', 0).error, 'empty');
});

test('filename template engine formats, pads, sanitizes paths, and deduplicates collisions', () => {
  assert.equal(
    formatJpgFilename('{name}-p{page}-{dpi}dpi.jpg', {
      name: 'annual-report.pdf',
      page: 2,
      totalPages: 4,
      dpi: 300,
      quality: 90,
    }),
    'annual-report-p02-300dpi.jpg',
  );

  // 120 pages -> 3-digit zero padding
  assert.equal(
    formatJpgFilename('{name}_page_{page}_q{quality}.jpeg', {
      name: 'C:\\docs\\Q4: Report?.pdf',
      page: 7,
      totalPages: 120,
      dpi: 200,
      quality: 85,
    }),
    'Q4-Report_page_007_q85.jpeg',
  );

  // Path traversal stripping & missing extension normalization
  const unsafe = formatJpgFilename('../../evil/name:{page}', {
    name: '../secret.pdf',
    page: 1,
    totalPages: 3,
    dpi: 150,
    quality: 80,
  });
  assert.ok(!unsafe.includes('/') && !unsafe.includes('\\') && !unsafe.includes('..'));
  assert.ok(unsafe.endsWith('.jpg'));

  assert.equal(sanitizeBaseName('   ///..pdf  '), 'document');
  assert.equal(formatZipFilename('annual-report.pdf', 300), 'annual-report-300dpi-jpg.zip');

  assert.deepEqual(dedupeFilenames(['page.jpg', 'page.jpg', 'page-2.jpg', 'page.jpg']), [
    'page.jpg',
    'page-2.jpg',
    'page-2-2.jpg',
    'page-3.jpg',
  ]);
});

test('matte color helpers normalize hex codes, classify presets, and check contrast luminance', () => {
  assert.equal(normalizeHexColor('#FFF'), '#ffffff');
  assert.equal(normalizeHexColor('  #0F172A '), '#0f172a');
  assert.equal(normalizeHexColor('invalid'), '#ffffff');

  assert.equal(matchMattePreset('#fff'), 'white');
  assert.equal(matchMattePreset('#f8f4e8'), 'cream');
  assert.equal(matchMattePreset('#0f172a'), 'slate');
  assert.equal(matchMattePreset('#224466'), 'custom');

  assert.equal(isLightHexColor('#ffffff'), true);
  assert.equal(isLightHexColor('#f8f4e8'), true);
  assert.equal(isLightHexColor('#0f172a'), false);
});

test('aggregateBatchMetrics computes accurate totals, averages, and capped counts', () => {
  const empty = aggregateBatchMetrics([]);
  assert.equal(empty.totalPages, 0);
  assert.equal(empty.totalBytes, 0);

  const stats = aggregateBatchMetrics([
    { pageNumber: 1, widthPx: 2550, heightPx: 3300, bytes: 800_000, capped: false },
    { pageNumber: 2, widthPx: 3165, heightPx: 4096, bytes: 1_200_000, capped: true },
  ]);
  assert.equal(stats.totalPages, 2);
  assert.equal(stats.totalBytes, 2_000_000);
  assert.equal(stats.avgBytesPerPage, 1_000_000);
  assert.equal(stats.cappedCount, 1);
  assert.equal(stats.maxWidthPx, 3165);
  assert.equal(stats.maxHeightPx, 4096);
  assert.equal(stats.totalMegapixels, 21.38);
});

test('crc32 matches standard IEEE 802.3 test vectors', () => {
  assert.equal(crc32(new Uint8Array([])), 0x00000000);
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('buildStoredZip creates a valid ZIP archive with intact CRC-32 and round-trip payloads', () => {
  const payloadA = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]);
  const payloadB = new TextEncoder().encode('second-entry-data-check');
  const fixedDate = new Date(2026, 4, 15, 10, 30, 0);

  const zip = buildStoredZip(
    [
      { name: 'report-p01-300dpi.jpg', data: payloadA },
      { name: 'report-p02-300dpi.jpg', data: payloadB },
    ],
    fixedDate,
  );

  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const decoder = new TextDecoder();

  // Verify EOCD record at tail of archive
  const eocdOffset = zip.byteLength - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 10, true), 2);
  const centralSize = view.getUint32(eocdOffset + 12, true);
  const centralOffset = view.getUint32(eocdOffset + 16, true);
  assert.equal(centralOffset + centralSize, eocdOffset);

  // Walk Central Directory entries and verify local headers + payloads
  let cdPos = centralOffset;
  const expected = [
    { name: 'report-p01-300dpi.jpg', data: payloadA },
    { name: 'report-p02-300dpi.jpg', data: payloadB },
  ];

  for (const exp of expected) {
    assert.equal(view.getUint32(cdPos, true), 0x02014b50);
    const cdCrc = view.getUint32(cdPos + 16, true);
    const cdSize = view.getUint32(cdPos + 20, true);
    const cdNameLen = view.getUint16(cdPos + 28, true);
    const localOffset = view.getUint32(cdPos + 42, true);
    const cdName = decoder.decode(zip.subarray(cdPos + 46, cdPos + 46 + cdNameLen));

    assert.equal(cdName, exp.name);
    assert.equal(cdCrc, crc32(exp.data));
    assert.equal(cdSize, exp.data.length);

    // Check matching Local File Header and payload bytes
    assert.equal(view.getUint32(localOffset, true), 0x04034b50);
    assert.equal(view.getUint16(localOffset + 8, true), 0); // STORE method
    const lfhNameLen = view.getUint16(localOffset + 26, true);
    const dataStart = localOffset + 30 + lfhNameLen;
    const extracted = zip.subarray(dataStart, dataStart + cdSize);
    assert.deepEqual(extracted, exp.data);

    cdPos += 46 + cdNameLen;
  }

  assert.equal(cdPos, eocdOffset);
});
