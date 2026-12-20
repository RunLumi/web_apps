import assert from 'node:assert/strict';
import test from 'node:test';
import {
  base64ToBytes,
  buildDataUri,
  buildDownloadFilename,
  buildSnippet,
  bytesToBase64,
  calculateBase64EncodedLength,
  calculateOptimizedDimensions,
  computePayloadStats,
  CRITICAL_BYTES_THRESHOLD,
  decodeImageDataUri,
  detectMagicMime,
  formatByteSize,
  formatHeaderHex,
  getWarningLevel,
  MAX_UPLOAD_BYTES,
  mimeToExtension,
  normalizeImageMime,
  resolveOptimizeMime,
  truncateForPreview,
  validateImageFileMeta,
  WARN_BYTES_THRESHOLD,
} from '../src/apps/image-to-base64-converter/datauri.ts';

const SAMPLE_1X1_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const SAMPLE_1X1_PNG_URI = `data:image/png;base64,${SAMPLE_1X1_PNG_BASE64}`;

test('bytesToBase64 and base64ToBytes round-trip accurately across padding lengths', () => {
  const vectors: Uint8Array[] = [
    new Uint8Array([]),
    new Uint8Array([0x00]),
    new Uint8Array([0x4d, 0x61]),
    new Uint8Array([0x4d, 0x61, 0x6e]),
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  ];

  assert.equal(bytesToBase64(vectors[0]), '');
  assert.equal(bytesToBase64(vectors[1]), 'AA==');
  assert.equal(bytesToBase64(vectors[2]), 'TWE=');
  assert.equal(bytesToBase64(vectors[3]), 'TWFu');

  for (let i = 1; i < vectors.length; i += 1) {
    const encoded = bytesToBase64(vectors[i]);
    const decoded = base64ToBytes(encoded);
    if (!decoded.ok) assert.fail(decoded.error);
    assert.deepEqual(Array.from(decoded.value), Array.from(vectors[i]));
  }
});

test('bytesToBase64 handles multi-chunk payloads larger than internal buffer', () => {
  const size = 25000;
  const payload = new Uint8Array(size);
  for (let i = 0; i < size; i += 1) {
    payload[i] = i % 256;
  }
  const encoded = bytesToBase64(payload);
  assert.equal(encoded.length, Math.ceil(size / 3) * 4);
  const decoded = base64ToBytes(encoded);
  if (!decoded.ok) assert.fail(decoded.error);
  assert.deepEqual(Array.from(decoded.value), Array.from(payload));
});

test('base64ToBytes ignores ASCII whitespace and rejects invalid inputs', () => {
  const spaced = '  TWFu\r\nTWE=  ';
  const decoded = base64ToBytes(spaced);
  if (!decoded.ok) assert.fail(decoded.error);
  assert.deepEqual(Array.from(decoded.value), [0x4d, 0x61, 0x6e, 0x4d, 0x61]);

  const emptyRes = base64ToBytes('   \n  ');
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) assert.equal(emptyRes.error, 'empty');

  const badLen = base64ToBytes('ABC');
  assert.equal(badLen.ok, false);
  if (!badLen.ok) assert.equal(badLen.error, 'invalid_base64');

  const badChar = base64ToBytes('AB$D');
  assert.equal(badChar.ok, false);
  if (!badChar.ok) assert.equal(badChar.error, 'invalid_base64');
});

test('worked example math: 9,216-byte PNG exact overhead and warning threshold', () => {
  const binaryBytes = 9216;
  const rawLen = calculateBase64EncodedLength(binaryBytes);
  assert.equal(rawLen, 12288);

  const syntheticBytes = new Uint8Array(binaryBytes);
  const rawBase64 = bytesToBase64(syntheticBytes);
  assert.equal(rawBase64.length, 12288);

  const dataUri = buildDataUri('image/png', rawBase64);
  const header = 'data:image/png;base64,';
  assert.equal(header.length, 22);
  assert.equal(dataUri.length, 12310);

  const stats = computePayloadStats(binaryBytes, rawBase64, dataUri);
  assert.equal(stats.binaryBytes, 9216);
  assert.equal(stats.base64Bytes, 12288);
  assert.equal(stats.headerBytes, 22);
  assert.equal(stats.dataUriBytes, 12310);
  assert.equal(stats.overheadBytes, 3094);
  assert.equal((stats.base64OverheadRatio * 100).toFixed(1), '33.3');
  assert.equal((stats.dataUriOverheadRatio * 100).toFixed(1), '33.6');
  assert.equal(stats.warningLevel, 'warn');
});

test('computePayloadStats tracks optimizer savings and warning boundaries', () => {
  assert.equal(getWarningLevel(WARN_BYTES_THRESHOLD), 'ok');
  assert.equal(getWarningLevel(WARN_BYTES_THRESHOLD + 1), 'warn');
  assert.equal(getWarningLevel(CRITICAL_BYTES_THRESHOLD), 'warn');
  assert.equal(getWarningLevel(CRITICAL_BYTES_THRESHOLD + 1), 'critical');

  const stats = computePayloadStats(2000, 'AAAA'.repeat(667), 'data:image/webp;base64,' + 'AAAA'.repeat(667), 5000);
  assert.equal(stats.savingsBytes, 3000);
  assert.equal(stats.savingsRatio, 0.6);
  assert.equal(stats.warningLevel, 'ok');
});

test('validateImageFileMeta and MIME normalization', () => {
  assert.equal(normalizeImageMime('image/jpg'), 'image/jpeg');
  assert.equal(normalizeImageMime('', 'hero.WEBP'), 'image/webp');
  assert.equal(mimeToExtension('image/jpeg'), 'jpg');
  assert.equal(mimeToExtension('image/svg+xml'), 'svg');
  assert.equal(resolveOptimizeMime('original', 'image/jpg'), 'image/jpeg');
  assert.equal(resolveOptimizeMime('image/webp', 'image/png'), 'image/webp');

  const okPng = validateImageFileMeta('icon.png', 'image/png', 1024);
  if (!okPng.ok) assert.fail(okPng.error);
  assert.equal(okPng.value.mime, 'image/png');
  assert.equal(okPng.value.ext, 'png');

  const okFallback = validateImageFileMeta('logo.svg', 'application/octet-stream', 512);
  if (!okFallback.ok) assert.fail(okFallback.error);
  assert.equal(okFallback.value.mime, 'image/svg+xml');

  const empty = validateImageFileMeta('a.png', 'image/png', 0);
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, 'empty');

  const big = validateImageFileMeta('a.png', 'image/png', MAX_UPLOAD_BYTES + 1);
  assert.equal(big.ok, false);
  if (!big.ok) assert.equal(big.error, 'too_large');

  const badType = validateImageFileMeta('report.pdf', 'application/pdf', 100);
  assert.equal(badType.ok, false);
  if (!badType.ok) assert.equal(badType.error, 'invalid_type');
});

test('calculateOptimizedDimensions preserves aspect ratio without upscaling', () => {
  const noUpscale = calculateOptimizedDimensions(128, 64, 512);
  assert.deepEqual(noUpscale, { width: 128, height: 64, scaled: false });

  const downWide = calculateOptimizedDimensions(1000, 500, 250);
  assert.deepEqual(downWide, { width: 250, height: 125, scaled: true });

  const downTall = calculateOptimizedDimensions(600, 1200, 300);
  assert.deepEqual(downTall, { width: 150, height: 300, scaled: true });

  const clampedMin = calculateOptimizedDimensions(500, 500, 8);
  assert.deepEqual(clampedMin, { width: 32, height: 32, scaled: true });
});

test('buildSnippet generates safe, properly escaped output across all 6 formats', () => {
  const baseInput = {
    dataUri: SAMPLE_1X1_PNG_URI,
    rawBase64: SAMPLE_1X1_PNG_BASE64,
    mime: 'image/png',
    width: 128,
    height: 64,
    binaryBytes: 70,
    altText: 'Logo "A" <B> & [C]',
  };

  assert.equal(buildSnippet('datauri', baseInput), SAMPLE_1X1_PNG_URI);
  assert.equal(buildSnippet('raw', baseInput), SAMPLE_1X1_PNG_BASE64);

  const html = buildSnippet('html', baseInput);
  assert.ok(html.includes('alt="Logo &quot;A&quot; &lt;B&gt; &amp; [C]"'));
  assert.ok(html.includes('width="128" height="64"'));

  const css = buildSnippet('css', baseInput);
  assert.ok(css.includes(`background-image: url("${SAMPLE_1X1_PNG_URI}");`));

  const md = buildSnippet('markdown', baseInput);
  assert.ok(md.startsWith('![Logo "A" <B> & \\[C\\]]('));

  const jsx = buildSnippet('react', { ...baseInput, reactMode: 'jsx' });
  assert.ok(jsx.includes('alt="Logo \\"A\\" <B> & [C]"'));
  assert.ok(jsx.includes('width={128} height={64}'));

  const jsonStr = buildSnippet('react', { ...baseInput, reactMode: 'json' });
  const parsed = JSON.parse(jsonStr) as {
    mime: string;
    width: number;
    height: number;
    bytes: number;
    dataUri: string;
  };
  assert.equal(parsed.mime, 'image/png');
  assert.equal(parsed.width, 128);
  assert.equal(parsed.height, 64);
  assert.equal(parsed.bytes, 70);
  assert.equal(parsed.dataUri, SAMPLE_1X1_PNG_URI);
});

test('decodeImageDataUri decodes valid PNG, detects magic bytes, and flags mismatches', () => {
  const res = decodeImageDataUri(SAMPLE_1X1_PNG_URI);
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.value.mime, 'image/png');
  assert.equal(res.value.detectedMime, 'image/png');
  assert.equal(res.value.mimeMatches, true);
  assert.equal(res.value.byteLength, 70);
  assert.equal(res.value.headerHex.startsWith('89 50 4E 47 0D 0A 1A 0A'), true);
  assert.equal(res.value.suggestedFilename, 'decoded-image.png');

  // JPEG magic bytes disguised as image/png
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const spoofedUri = buildDataUri('image/png', bytesToBase64(fakeJpeg));
  const spoofedRes = decodeImageDataUri(spoofedUri);
  if (!spoofedRes.ok) assert.fail(spoofedRes.error);
  assert.equal(spoofedRes.value.detectedMime, 'image/jpeg');
  assert.equal(spoofedRes.value.mimeMatches, false);

  // SVG magic bytes detection
  const svgText = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>';
  const svgBytes = new Uint8Array(Array.from(svgText).map((ch: string) => ch.charCodeAt(0)));
  assert.equal(detectMagicMime(svgBytes), 'image/svg+xml');
  assert.equal(formatHeaderHex(fakeJpeg, 3), 'FF D8 FF');
});

test('decodeImageDataUri rejects malformed, non-image, and non-base64 URIs', () => {
  const cases: { input: string; expected: string }[] = [
    { input: '   ', expected: 'empty' },
    { input: 'https://example.com/pic.png', expected: 'invalid_format' },
    { input: 'data:text/html;base64,PHNjcmlwdD4=', expected: 'unsupported_mime' },
    { input: 'data:image/svg+xml,<svg></svg>', expected: 'missing_base64_flag' },
    { input: 'data:image/png;base64,***invalid***', expected: 'invalid_base64' },
  ];

  for (const item of cases) {
    const res = decodeImageDataUri(item.input);
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.error, item.expected);
  }
});

test('formatByteSize, buildDownloadFilename, and truncateForPreview work as expected', () => {
  assert.equal(formatByteSize(512), '512 B');
  assert.equal(formatByteSize(9216), '9.00 KB');
  assert.equal(formatByteSize(12310), '12.02 KB');
  assert.equal(formatByteSize(2 * 1024 * 1024), '2.00 MB');

  assert.equal(buildDownloadFilename('My Hero Banner!.PNG', 'webp'), 'my-hero-banner.webp');
  assert.equal(buildDownloadFilename('___', '.txt'), 'image.txt');

  const short = truncateForPreview('hello', 10);
  assert.deepEqual(short, { text: 'hello', truncated: false, totalChars: 5 });

  const long = truncateForPreview('abcdefghij', 4);
  assert.deepEqual(long, { text: 'abcd', truncated: true, totalChars: 10 });
});
