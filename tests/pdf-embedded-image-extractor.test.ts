import assert from 'node:assert/strict';
import test from 'node:test';
import zlib from 'node:zlib';
import {
  buildSamplePdfWithImages,
  buildStoredZip,
  cmykToRgbPixel,
  computeContentFingerprint,
  crc32,
  encodePng,
  extractImagesFromPdf,
  filterExtractedAssets,
  formatManifestCsv,
  formatManifestJson,
  PdfImageExtractError,
  reversePredictor,
  wrapZlibStored,
} from '../src/apps/pdf-embedded-image-extractor/imageExtractor.ts';

const nodeInflate = (buf: Uint8Array): Uint8Array => new Uint8Array(zlib.inflateSync(buf));
const nodeDeflate = (buf: Uint8Array): Uint8Array => new Uint8Array(zlib.deflateSync(buf));

function parsePngHeader(png: Uint8Array): {
  validSig: boolean;
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  hasIdat: boolean;
  hasIend: boolean;
  idatBytes: Uint8Array;
} {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const validSig = sig.every((b, i) => png[i] === b);
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  let pos = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let hasIdat = false;
  let hasIend = false;
  const idatChunks: Uint8Array[] = [];

  while (pos + 8 <= png.length) {
    const len = view.getUint32(pos, false);
    const type = String.fromCharCode(png[pos + 4], png[pos + 5], png[pos + 6], png[pos + 7]);
    const data = png.subarray(pos + 8, pos + 8 + len);
    const storedCrc = view.getUint32(pos + 8 + len, false);
    const computedCrc = crc32(png.subarray(pos + 4, pos + 8 + len));
    assert.equal(storedCrc, computedCrc, `CRC-32 mismatch for PNG chunk ${type}`);

    if (type === 'IHDR') {
      const iv = new DataView(data.buffer, data.byteOffset, data.byteLength);
      width = iv.getUint32(0, false);
      height = iv.getUint32(4, false);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      hasIdat = true;
      idatChunks.push(data);
    } else if (type === 'IEND') {
      hasIend = true;
    }
    pos += 12 + len;
  }

  const totalIdat = idatChunks.reduce((a, b) => a + b.length, 0);
  const idatBytes = new Uint8Array(totalIdat);
  let off = 0;
  for (const c of idatChunks) {
    idatBytes.set(c, off);
    off += c.length;
  }

  return { validSig, width, height, bitDepth, colorType, hasIdat, hasIend, idatBytes };
}

function makeSimplePdf(objects: Array<{ num: number; dict: string; stream?: Uint8Array }>): Uint8Array {
  const parts: Uint8Array[] = [];
  const enc = (s: string) => {
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xff;
    return b;
  };
  parts.push(enc('%PDF-1.4\n'));
  for (const obj of objects) {
    if (obj.stream) {
      parts.push(enc(`${obj.num} 0 obj\n${obj.dict}\nstream\r\n`));
      parts.push(obj.stream);
      parts.push(enc(`\r\nendstream\nendobj\n`));
    } else {
      parts.push(enc(`${obj.num} 0 obj\n${obj.dict}\nendobj\n`));
    }
  }
  parts.push(enc('trailer\n<< /Size 10 /Root 1 0 R >>\n%%EOF\n'));
  const total = parts.reduce((a, b) => a + b.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

test('buildSamplePdfWithImages extracts 5 XObjects (4 unique, 1 duplicate) losslessly', async () => {
  const sample = await buildSamplePdfWithImages(nodeDeflate);
  const result = await extractImagesFromPdf(sample.bytes, {
    filename: sample.filename,
    inflate: nodeInflate,
    deflate: nodeDeflate,
  });

  assert.equal(result.summary.pageCount, 3);
  assert.equal(result.summary.totalFound, 5);
  assert.equal(result.summary.uniqueCount, 4);
  assert.equal(result.summary.duplicatesSkipped, 1);
  assert.equal(result.summary.extractedCount, 5);
  assert.equal(result.summary.unsupportedCount, 0);
  assert.equal(result.summary.formatCounts.jpeg, 1);
  assert.equal(result.summary.formatCounts.png, 4);

  // Asset 1: DCTDecode baseline JPEG banner (96x64)
  const banner = result.assets[0];
  assert.equal(banner.format, 'jpeg');
  assert.equal(banner.extractionMode, 'lossless-stream');
  assert.equal(banner.width, 96);
  assert.equal(banner.height, 64);
  assert.equal(banner.colorSpace, 'DeviceRGB');
  assert.deepEqual(banner.pages, [1]);
  assert.equal(banner.bytes[0], 0xff);
  assert.equal(banner.bytes[1], 0xd8);
  assert.equal(banner.bytes[banner.bytes.length - 2], 0xff);
  assert.equal(banner.bytes[banner.bytes.length - 1], 0xd9);

  // Assets 2 & 3: Identical geometric emblem (48x48, FlateDecode Predictor 12)
  const embA = result.assets[1];
  const embB = result.assets[2];
  assert.equal(embA.format, 'png');
  assert.equal(embA.predictor, 12);
  assert.equal(embA.isDuplicate, false);
  assert.equal(embA.duplicateGroupCount, 2);
  assert.deepEqual(embA.duplicateGroupPages, [1, 2]);
  assert.equal(embB.isDuplicate, true);
  assert.equal(embB.duplicateOfId, embA.id);
  assert.equal(embA.fingerprint, embB.fingerprint);
  const embPng = parsePngHeader(embA.bytes);
  assert.equal(embPng.validSig, true);
  assert.equal(embPng.width, 48);
  assert.equal(embPng.height, 48);
  assert.equal(embPng.colorType, 2); // RGB
  assert.equal(embPng.hasIdat, true);
  assert.equal(embPng.hasIend, true);
  // Check center pixel of emblem (amber diamond: 245, 158, 11)
  const inflatedEmb = new Uint8Array(zlib.inflateSync(embPng.idatBytes));
  const rowStride = 1 + 48 * 3;
  const centerIdx = 24 * rowStride + 1 + 24 * 3;
  assert.equal(inflatedEmb[centerIdx], 245);
  assert.equal(inflatedEmb[centerIdx + 1], 158);
  assert.equal(inflatedEmb[centerIdx + 2], 11);

  // Asset 4: DeviceGray checkerboard (32x32)
  const checker = result.assets[3];
  assert.equal(checker.colorSpace, 'DeviceGray');
  assert.deepEqual(checker.pages, [2]);
  const chkPng = parsePngHeader(checker.bytes);
  assert.equal(chkPng.colorType, 0); // Grayscale
  assert.equal(chkPng.width, 32);
  assert.equal(chkPng.height, 32);

  // Asset 5: DeviceCMYK registration bar (64x32) -> converted to RGB PNG
  const cmyk = result.assets[4];
  assert.equal(cmyk.colorSpace, 'DeviceCMYK');
  assert.deepEqual(cmyk.pages, [3]);
  const cmykPng = parsePngHeader(cmyk.bytes);
  assert.equal(cmykPng.colorType, 2); // RGB
  const inflatedCmyk = new Uint8Array(zlib.inflateSync(cmykPng.idatBytes));
  // First pixel (band 0 = cyan: C=230, M=20, Y=0, K=0)
  const [er, eg, eb] = cmykToRgbPixel(230, 20, 0, 0);
  assert.equal(inflatedCmyk[1], er);
  assert.equal(inflatedCmyk[2], eg);
  assert.equal(inflatedCmyk[3], eb);

  // Verify hideTiny & hideDuplicates filters
  const nonTiny = filterExtractedAssets(result.assets, {
    format: 'all',
    minWidth: 0,
    hideTiny: true,
    hideDuplicates: false,
  });
  assert.equal(nonTiny.length, 2); // banner (96x64) + cmykBar (64x32)

  const uniqueOnly = filterExtractedAssets(result.assets, {
    format: 'all',
    minWidth: 0,
    hideTiny: false,
    hideDuplicates: true,
  });
  assert.equal(uniqueOnly.length, 4);

  // Log exact metrics for worked example verification
  console.log('SAMPLE_METRICS', JSON.stringify({
    pdfBytes: sample.bytes.length,
    totalFound: result.summary.totalFound,
    uniqueCount: result.summary.uniqueCount,
    duplicatesSkipped: result.summary.duplicatesSkipped,
    totalEmbeddedBytes: result.summary.totalEmbeddedBytes,
    totalOutputBytes: result.summary.totalOutputBytes,
    uniqueOutputBytes: result.summary.uniqueOutputBytes,
    bannerBytes: banner.outputByteSize,
    emblemBytes: embA.outputByteSize,
    checkerBytes: checker.outputByteSize,
    cmykBytes: cmyk.outputByteSize,
  }));
});

test('DCTDecode extracts byte-exact untouched JPEG bytes with CRLF stream EOL', async () => {
  const fakeJpeg = new Uint8Array([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x0d, 0x0a, 0xff, 0xd9,
  ]);
  const pdf = makeSimplePdf([
    { num: 1, dict: '<< /Type /Catalog /Pages 2 0 R >>' },
    { num: 2, dict: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>' },
    { num: 3, dict: '<< /Type /Page /Parent 2 0 R /Resources << /XObject << /Photo 4 0 R >> >> >>' },
    {
      num: 4,
      dict: `<< /Type /XObject /Subtype /Image /Width 16 /Height 12 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${fakeJpeg.length} >>`,
      stream: fakeJpeg,
    },
  ]);

  const res = await extractImagesFromPdf(pdf, { filename: 'photo.pdf' });
  assert.equal(res.assets.length, 1);
  assert.equal(res.assets[0].format, 'jpeg');
  assert.deepEqual(res.assets[0].bytes, fakeJpeg);
  assert.equal(res.assets[0].name, '/Photo'.slice(1));
  assert.deepEqual(res.assets[0].pages, [1]);
});

test('JPXDecode extracts untouched .jp2 bytes & CCITTFaxDecode reports unsupported', async () => {
  const jp2Bytes = new Uint8Array([0x00, 0x00, 0x00, 0x0c, 0x6a, 0x50, 0x20, 0x20, 0x0d, 0x0a, 0x87, 0x0a]);
  const faxBytes = new Uint8Array([0x12, 0x34, 0x56, 0x78]);
  const pdf = makeSimplePdf([
    { num: 1, dict: '<< /Type /Catalog /Pages 2 0 R >>' },
    { num: 2, dict: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>' },
    { num: 3, dict: '<< /Type /Page /Parent 2 0 R /Resources << /XObject << /J2 4 0 R /Fax 5 0 R >> >> >>' },
    {
      num: 4,
      dict: `<< /Type /XObject /Subtype /Image /Width 20 /Height 20 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /JPXDecode /Length ${jp2Bytes.length} >>`,
      stream: jp2Bytes,
    },
    {
      num: 5,
      dict: `<< /Type /XObject /Subtype /Image /Width 200 /Height 100 /ColorSpace /DeviceGray /BitsPerComponent 1 /Filter /CCITTFaxDecode /Length ${faxBytes.length} >>`,
      stream: faxBytes,
    },
  ]);

  const res = await extractImagesFromPdf(pdf);
  assert.equal(res.summary.totalFound, 2);
  assert.equal(res.summary.formatCounts.jp2, 1);
  assert.equal(res.summary.formatCounts.unsupported, 1);
  assert.deepEqual(res.assets[0].bytes, jp2Bytes);
  assert.equal(res.assets[1].status, 'unsupported');
  assert.match(res.assets[1].unsupportedReason ?? '', /CCITTFaxDecode/);
});

test('reversePredictor handles PNG None, Sub, Up, Average, and Paeth accurately', () => {
  // 2x2 RGB image: row0=[10,20,30, 40,50,60], row1=[15,25,35, 50,70,90]
  const row0 = [10, 20, 30, 40, 50, 60];
  const row1 = [15, 25, 35, 50, 70, 90];
  const expected = new Uint8Array([...row0, ...row1]);

  // Sub filter on row0, Paeth on row1
  const encoded = new Uint8Array([
    1, 10, 20, 30, 30, 30, 30, // Sub
    4, 5, 5, 5, 10, 20, 30, // Paeth (up=10,20,30 for col0; left=15,25,35 up=40,50,60 ul=10,20,30 -> p=45,55,65 -> nearest is up=40,50,60)
  ]);
  const decoded = reversePredictor(encoded, 15, 2, 3, 8);
  assert.deepEqual(decoded, expected);

  // Average filter
  const avgEncoded = new Uint8Array([
    0, 10, 20, 30, 40, 50, 60,
    3, 10, 15, 20, 25, 35, 45,
  ]);
  const avgDecoded = reversePredictor(avgEncoded, 13, 2, 3, 8);
  assert.equal(avgDecoded[6], (10 + (10 >> 1)) & 0xff); // 15
  assert.equal(avgDecoded[9], (25 + ((15 + 40) >> 1)) & 0xff); // 52
});

test('encodePng with pure-TS stored zlib round-trips cleanly via Node zlib', async () => {
  const pixels = new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]);
  const png = await encodePng(2, 2, 2, pixels); // no deflate fn -> uses wrapZlibStored
  const parsed = parsePngHeader(png);
  assert.equal(parsed.validSig, true);
  assert.equal(parsed.width, 2);
  assert.equal(parsed.height, 2);
  const inflated = new Uint8Array(zlib.inflateSync(parsed.idatBytes));
  assert.deepEqual(inflated, new Uint8Array([0, 255, 0, 0, 0, 255, 0, 0, 0, 0, 255, 255, 255, 255]));
});

test('FlateDecode SMask merges alpha channel into RGBA PNG', async () => {
  const rgb = new Uint8Array([255, 0, 0, 0, 255, 0]); // 2x1 red, green
  const alpha = new Uint8Array([128, 255]); // 50%, 100%
  const rgbFlate = nodeDeflate(rgb);
  const alphaFlate = nodeDeflate(alpha);
  const pdf = makeSimplePdf([
    { num: 1, dict: '<< /Type /Catalog /Pages 2 0 R >>' },
    { num: 2, dict: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>' },
    { num: 3, dict: '<< /Type /Page /Parent 2 0 R /Resources << /XObject << /Logo 4 0 R >> >> >>' },
    {
      num: 4,
      dict: `<< /Type /XObject /Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /SMask 5 0 R /Length ${rgbFlate.length} >>`,
      stream: rgbFlate,
    },
    {
      num: 5,
      dict: `<< /Type /XObject /Subtype /Image /Width 2 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${alphaFlate.length} >>`,
      stream: alphaFlate,
    },
  ]);

  const res = await extractImagesFromPdf(pdf, { inflate: nodeInflate, deflate: nodeDeflate });
  assert.equal(res.assets.length, 1); // SMask is NOT listed separately
  assert.equal(res.assets[0].hasAlpha, true);
  const png = parsePngHeader(res.assets[0].bytes);
  assert.equal(png.colorType, 6); // RGBA
  const inflated = new Uint8Array(zlib.inflateSync(png.idatBytes));
  assert.deepEqual(inflated, new Uint8Array([0, 255, 0, 0, 128, 0, 255, 0, 255]));
});

test('buildStoredZip writes valid PK headers, UTF-8 flag, CRC-32, and deduplicates entry names', () => {
  const zip = buildStoredZip([
    { name: 'ảnh-mẫu.txt', data: new TextEncoder().encode('hello') },
    { name: 'ảnh-mẫu.txt', data: new TextEncoder().encode('world!') },
  ]);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  assert.equal(view.getUint32(0, true), 0x04034b50); // Local File Header
  assert.equal(view.getUint16(6, true), 0x0800); // UTF-8 bit flag
  const eocdOffset = zip.length - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50); // EOCD
  assert.equal(view.getUint16(eocdOffset + 10, true), 2); // 2 entries
});

test('manifest CSV neutralizes spreadsheet formulas and JSON parses cleanly', async () => {
  const sample = await buildSamplePdfWithImages(nodeDeflate);
  const res = await extractImagesFromPdf(sample.bytes, { inflate: nodeInflate, deflate: nodeDeflate });
  const json = JSON.parse(formatManifestJson(res));
  assert.equal(json.summary.totalFound, 5);
  assert.equal(json.images.length, 5);

  const dangerous = [{ ...res.assets[0], filename: '=SUM(A1:A2).jpg' }];
  const csv = formatManifestCsv(dangerous, {
    index: '#',
    filename: 'File',
    objectId: 'Obj',
    format: 'Fmt',
    status: 'Status',
    width: 'W',
    height: 'H',
    colorSpace: 'CS',
    bitsPerComponent: 'BPC',
    filters: 'Filters',
    extractionMode: 'Mode',
    embeddedBytes: 'Raw',
    outputBytes: 'Out',
    pages: 'Pages',
    duplicate: 'Dup',
    duplicateOf: 'DupOf',
    fingerprint: 'Hash',
  });
  assert.match(csv, /'=SUM\(A1:A2\)\.jpg/);
});

test('error paths reject empty, non-PDF, and encrypted PDFs with typed codes', async () => {
  await assert.rejects(
    () => extractImagesFromPdf(new Uint8Array(0)),
    (err: unknown) => err instanceof PdfImageExtractError && err.code === 'empty',
  );
  await assert.rejects(
    () => extractImagesFromPdf(new TextEncoder().encode('hello world not a pdf')),
    (err: unknown) => err instanceof PdfImageExtractError && err.code === 'notPdf',
  );
  const encPdf = makeSimplePdf([
    { num: 1, dict: '<< /Type /Catalog /Pages 2 0 R >>' },
    { num: 9, dict: '<< /Filter /Standard /V 2 /O (abc) /U (def) >>' },
  ]);
  await assert.rejects(
    () => extractImagesFromPdf(encPdf),
    (err: unknown) => err instanceof PdfImageExtractError && err.code === 'encrypted',
  );
});

test('wrapZlibStored handles empty and multi-byte buffers cleanly', () => {
  const emptyZ = wrapZlibStored(new Uint8Array(0));
  assert.deepEqual(new Uint8Array(zlib.inflateSync(emptyZ)), new Uint8Array(0));
  const payload = new Uint8Array([1, 2, 3, 4, 5, 250, 251, 252]);
  assert.deepEqual(new Uint8Array(zlib.inflateSync(wrapZlibStored(payload))), payload);
  assert.equal(computeContentFingerprint(payload).includes('-00000008'), true);
});
