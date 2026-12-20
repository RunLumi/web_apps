import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SAMPLE_BASE64,
  DEFAULT_SAMPLE_TEXT,
  MAX_BASE64_CHARS,
  MAX_FILE_BYTES,
  MAX_TEXT_BYTES,
  decodeToBytes,
  decodeToText,
  encodeBytes,
  encodeText,
  formatHexDump,
  sniffFileType,
  wrapBase64,
} from '../src/apps/base64-encoder-decoder/base64.ts';

test('worked example: UTF-8 emoji text encodes and decodes cleanly', () => {
  const std = encodeText(DEFAULT_SAMPLE_TEXT, { variant: 'standard' });
  if (!std.ok) assert.fail(std.error);
  assert.equal(std.value, DEFAULT_SAMPLE_BASE64);
  assert.equal(std.inputBytes, 20);
  assert.equal(std.outputBytes, 28);
  assert.equal(std.overheadRatio, 0.4);

  const url = encodeText(DEFAULT_SAMPLE_TEXT, {
    variant: 'url',
    stripPadding: true,
  });
  if (!url.ok) assert.fail(url.error);
  assert.equal(url.value, 'SGVsbG8sIFJ1bkx1bWkhIPCfmoA');
  assert.equal(url.inputBytes, 20);
  assert.equal(url.outputBytes, 27);
  assert.equal(url.overheadRatio, 0.35);

  const decodedStd = decodeToText(std.value, { variant: 'standard' });
  if (!decodedStd.ok) assert.fail(decodedStd.error);
  assert.equal(decodedStd.text, DEFAULT_SAMPLE_TEXT);
  assert.equal(decodedStd.inputBytes, 28);
  assert.equal(decodedStd.outputBytes, 20);

  const decodedUrl = decodeToText(url.value, { variant: 'url' });
  if (!decodedUrl.ok) assert.fail(decodedUrl.error);
  assert.equal(decodedUrl.text, DEFAULT_SAMPLE_TEXT);
});

test('UTF-8 safety: Vietnamese diacritics, Japanese, and multi-emoji round-trip', () => {
  const samples: string[] = [
    '',
    'f',
    'fo',
    'foo',
    'foob',
    'fooba',
    'foobar',
    'Xin chào Việt Nam! Đường phố rất đẹp.',
    'こんにちは世界 🚀🎉🇻🇳',
  ];

  for (const sample of samples) {
    const encoded = encodeText(sample, { variant: 'standard' });
    if (!encoded.ok) assert.fail(encoded.error);
    const decoded = decodeToText(encoded.value, { variant: 'standard' });
    if (!decoded.ok) assert.fail(decoded.error);
    assert.equal(decoded.text, sample);

    const encodedUrl = encodeText(sample, { variant: 'url', stripPadding: true });
    if (!encodedUrl.ok) assert.fail(encodedUrl.error);
    const decodedUrl = decodeToText(encodedUrl.value, { variant: 'url' });
    if (!decodedUrl.ok) assert.fail(decodedUrl.error);
    assert.equal(decodedUrl.text, sample);
  }
});

test('RFC 4648 test vectors and Base64URL alphabet mapping', () => {
  const vectors: Array<[string, string]> = [
    ['', ''],
    ['f', 'Zg=='],
    ['fo', 'Zm8='],
    ['foo', 'Zm9v'],
    ['foob', 'Zm9vYg=='],
    ['fooba', 'Zm9vYmE='],
    ['foobar', 'Zm9vYmFy'],
  ];

  for (const [plain, expected] of vectors) {
    const res = encodeText(plain);
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value, expected);
  }

  // Bytes that produce '+' (0xfb -> '+') and '/' (0xff -> '/') in standard Base64.
  const raw = new Uint8Array([0xfb, 0xff, 0xfe]);
  const std = encodeBytes(raw, { variant: 'standard' });
  if (!std.ok) assert.fail(std.error);
  assert.equal(std.value, '+//+');

  const url = encodeBytes(raw, { variant: 'url' });
  if (!url.ok) assert.fail(url.error);
  assert.equal(url.value, '-__-');

  const roundTrip = decodeToBytes(url.value, { variant: 'url' });
  if (!roundTrip.ok) assert.fail(roundTrip.error);
  assert.deepEqual(Array.from(roundTrip.bytes), [0xfb, 0xff, 0xfe]);
});

test('line wrapping for PEM (64) and MIME (76) and whitespace decode toggle', () => {
  const payload = 'A'.repeat(180);
  const pem = wrapBase64(payload, 'pem64');
  assert.deepEqual(
    pem.split('\n').map((line: string) => line.length),
    [64, 64, 52],
  );

  const mime = wrapBase64(payload, 'mime76');
  assert.deepEqual(
    mime.split('\n').map((line: string) => line.length),
    [76, 76, 28],
  );

  const longInput = 'RunLumi Unicode Test 🚀 — '.repeat(6);
  const wrapped = encodeText(longInput, { wrap: 'mime76' });
  if (!wrapped.ok) assert.fail(wrapped.error);
  assert.ok(wrapped.value.includes('\n'));

  const okDecoded = decodeToText(wrapped.value, { ignoreWhitespace: true });
  if (!okDecoded.ok) assert.fail(okDecoded.error);
  assert.equal(okDecoded.text, longInput);

  const rejectedWhitespace = decodeToText(wrapped.value, { ignoreWhitespace: false });
  assert.equal(rejectedWhitespace.ok, false);
  if (!rejectedWhitespace.ok) {
    assert.equal(rejectedWhitespace.error, 'invalid-char');
  }
});

test('strict validation error cases', () => {
  const badChar = decodeToText('SGVs@G8=');
  assert.equal(badChar.ok, false);
  if (!badChar.ok) assert.equal(badChar.error, 'invalid-char');

  const mixedToStd = decodeToText('-__-', { variant: 'standard' });
  assert.equal(mixedToStd.ok, false);
  if (!mixedToStd.ok) assert.equal(mixedToStd.error, 'mixed-alphabet');

  const mixedToUrl = decodeToText('+//+', { variant: 'url' });
  assert.equal(mixedToUrl.ok, false);
  if (!mixedToUrl.ok) assert.equal(mixedToUrl.error, 'mixed-alphabet');

  const badLenStd = decodeToText('SGVsbG8', { variant: 'standard', strict: true });
  assert.equal(badLenStd.ok, false);
  if (!badLenStd.ok) assert.equal(badLenStd.error, 'invalid-length');

  const relaxedLenStd = decodeToText('SGVsbG8', { variant: 'standard', strict: false });
  if (!relaxedLenStd.ok) assert.fail(relaxedLenStd.error);
  assert.equal(relaxedLenStd.text, 'Hello');

  const impossibleLenUrl = decodeToText('abcde', { variant: 'url' });
  assert.equal(impossibleLenUrl.ok, false);
  if (!impossibleLenUrl.ok) assert.equal(impossibleLenUrl.error, 'invalid-length');

  const badPadMid = decodeToText('SG=sbG8=');
  assert.equal(badPadMid.ok, false);
  if (!badPadMid.ok) assert.equal(badPadMid.error, 'invalid-padding');

  const badPadCount = decodeToText('Zg===');
  assert.equal(badPadCount.ok, false);
  if (!badPadCount.ok) assert.equal(badPadCount.error, 'invalid-padding');

  // 'Zh==' has non-zero trailing pad bits for single byte 'f' ('Zg==').
  const nonCanonicalStrict = decodeToText('Zh==', { strict: true });
  assert.equal(nonCanonicalStrict.ok, false);
  if (!nonCanonicalStrict.ok) assert.equal(nonCanonicalStrict.error, 'invalid-non-canonical');

  const nonCanonicalRelaxed = decodeToText('Zh==', { strict: false });
  if (!nonCanonicalRelaxed.ok) assert.fail(nonCanonicalRelaxed.error);
  assert.equal(nonCanonicalRelaxed.text, 'f');

  // Invalid UTF-8 bytes decoded as text must fail, while binary decode succeeds.
  const pngPrefixText = decodeToText('iVBORw0KGgo=');
  assert.equal(pngPrefixText.ok, false);
  if (!pngPrefixText.ok) assert.equal(pngPrefixText.error, 'invalid-utf8');
});

test('magic-byte sniffers detect PNG, JPEG, GIF, WebP, PDF, ZIP, GZIP, and unknown', () => {
  const png = decodeToBytes('iVBORw0KGgo=');
  if (!png.ok) assert.fail(png.error);
  assert.equal(sniffFileType(png.bytes).kind, 'png');
  assert.equal(sniffFileType(png.bytes).extension, 'png');

  assert.equal(sniffFileType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).kind, 'jpeg');
  assert.equal(sniffFileType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).extension, 'jpg');

  assert.equal(
    sniffFileType(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])).kind,
    'gif',
  );
  assert.equal(
    sniffFileType(
      new Uint8Array([
        0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
      ]),
    ).kind,
    'webp',
  );
  assert.equal(
    sniffFileType(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])).kind,
    'pdf',
  );
  assert.equal(sniffFileType(new Uint8Array([0x50, 0x4b, 0x03, 0x04])).kind, 'zip');
  assert.equal(sniffFileType(new Uint8Array([0x1f, 0x8b, 0x08, 0x00])).kind, 'gzip');
  assert.equal(sniffFileType(new Uint8Array([0x01, 0x02, 0x03])).kind, 'unknown');
  assert.equal(sniffFileType(new Uint8Array([0x01, 0x02, 0x03])).extension, 'bin');
});

test('hex dump formatting and size limits', () => {
  assert.equal(formatHexDump(new Uint8Array(0)), '');

  const sample = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x41, 0x42, 0x43,
  ]);
  const dump = formatHexDump(sample);
  assert.ok(dump.startsWith('00000000  89 50 4e 47 0d 0a 1a 0a  41 42 43'));
  assert.ok(dump.includes('|.PNG....ABC|'));

  const truncated = formatHexDump(new Uint8Array(40), { maxBytes: 16 });
  assert.equal(truncated.split('\n').length, 1);

  const oversizedText = encodeText('a'.repeat(MAX_TEXT_BYTES + 1));
  assert.equal(oversizedText.ok, false);
  if (!oversizedText.ok) assert.equal(oversizedText.error, 'limit');

  const oversizedFile = encodeBytes(new Uint8Array(MAX_FILE_BYTES + 1));
  assert.equal(oversizedFile.ok, false);
  if (!oversizedFile.ok) assert.equal(oversizedFile.error, 'limit');

  const oversizedDecode = decodeToBytes('A'.repeat(MAX_BASE64_CHARS + 1));
  assert.equal(oversizedDecode.ok, false);
  if (!oversizedDecode.ok) assert.equal(oversizedDecode.error, 'limit');
});
