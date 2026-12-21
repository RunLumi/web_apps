import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDownloadFilename,
  bytesToBase64,
  crc32Hex,
  decodeImageInput,
  detectImageFormat,
  formatByteSize,
  MAX_INPUT_LENGTH,
  parseImageDimensions,
  SAMPLE_CSS_URL,
  SAMPLE_MISMATCH_URI,
  SAMPLE_PNG_BASE64,
  SAMPLE_PNG_DATA_URI,
  SAMPLE_SVG_DATA_URI,
  sanitizeFilenameBase,
  truncateTextForPreview,
} from '../src/apps/base64-to-image-decoder/base64Decode.ts';

function toUrlSafeNoPad(b64: string): string {
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function wrapLines(b64: string, width = 40): string {
  const chunks: string[] = [];
  for (let i = 0; i < b64.length; i += width) {
    chunks.push(b64.slice(i, i + width));
  }
  return chunks.join('\r\n');
}

function buildGifBytes(width: number, height: number, version: 'GIF89a' | 'GIF87a' = 'GIF89a'): Uint8Array {
  const buf = new Uint8Array(14);
  for (let i = 0; i < 6; i++) buf[i] = version.charCodeAt(i);
  buf[6] = width & 0xff;
  buf[7] = (width >>> 8) & 0xff;
  buf[8] = height & 0xff;
  buf[9] = (height >>> 8) & 0xff;
  return buf;
}

function buildJpegWithSof(marker: number, width: number, height: number): Uint8Array {
  return new Uint8Array([
    0xff, 0xd8, // SOI
    0xff, 0xe0, 0x00, 0x06, 0x4a, 0x46, 0x49, 0x46, // APP0 segment (len 6)
    0xff, marker, 0x00, 0x11, 0x08, // SOF0/SOF2 segment (len 17, precision 8)
    (height >>> 8) & 0xff, height & 0xff,
    (width >>> 8) & 0xff, width & 0xff,
    0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
    0xff, 0xd9, // EOI
  ]);
}

function buildWebpVp8x(width: number, height: number): Uint8Array {
  const buf = new Uint8Array(30);
  buf.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  buf.set([0x16, 0x00, 0x00, 0x00], 4);
  buf.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  buf.set([0x56, 0x50, 0x38, 0x58], 12); // VP8X
  buf.set([0x0a, 0x00, 0x00, 0x00], 16); // size 10
  const wMinus1 = width - 1;
  const hMinus1 = height - 1;
  buf[24] = wMinus1 & 0xff;
  buf[25] = (wMinus1 >>> 8) & 0xff;
  buf[26] = (wMinus1 >>> 16) & 0xff;
  buf[27] = hMinus1 & 0xff;
  buf[28] = (hMinus1 >>> 8) & 0xff;
  buf[29] = (hMinus1 >>> 16) & 0xff;
  return buf;
}

function buildWebpVp8l(width: number, height: number): Uint8Array {
  const buf = new Uint8Array(25);
  buf.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  buf.set([0x11, 0x00, 0x00, 0x00], 4);
  buf.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  buf.set([0x56, 0x50, 0x38, 0x4c], 12); // VP8L
  buf.set([0x05, 0x00, 0x00, 0x00], 16); // size 5
  buf[20] = 0x2f; // VP8L signature
  const bits = ((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14);
  buf[21] = bits & 0xff;
  buf[22] = (bits >>> 8) & 0xff;
  buf[23] = (bits >>> 16) & 0xff;
  buf[24] = (bits >>> 24) & 0xff;
  return buf;
}

function buildWebpVp8Lossy(width: number, height: number): Uint8Array {
  const buf = new Uint8Array(30);
  buf.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  buf.set([0x16, 0x00, 0x00, 0x00], 4);
  buf.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  buf.set([0x56, 0x50, 0x38, 0x20], 12); // VP8 
  buf.set([0x0a, 0x00, 0x00, 0x00], 16); // size 10
  buf[23] = 0x9d;
  buf[24] = 0x01;
  buf[25] = 0x2a;
  buf[26] = width & 0xff;
  buf[27] = (width >>> 8) & 0x3f;
  buf[28] = height & 0xff;
  buf[29] = (height >>> 8) & 0x3f;
  return buf;
}

function buildBmpInfoHeader(width: number, heightSigned: number): Uint8Array {
  const buf = new Uint8Array(54);
  buf[0] = 0x42; // B
  buf[1] = 0x4d; // M
  buf[14] = 40; // BITMAPINFOHEADER
  const view = new DataView(buf.buffer);
  view.setInt32(18, width, true);
  view.setInt32(22, heightSigned, true);
  return buf;
}

function buildBmpCoreHeader(width: number, height: number): Uint8Array {
  const buf = new Uint8Array(26);
  buf[0] = 0x42; // B
  buf[1] = 0x4d; // M
  buf[14] = 12; // BITMAPCOREHEADER
  const view = new DataView(buf.buffer);
  view.setUint16(18, width, true);
  view.setUint16(20, height, true);
  return buf;
}

function buildIcoMultiFrame(): Uint8Array {
  const buf = new Uint8Array(6 + 2 * 16);
  buf[2] = 0x01; // ICO type
  buf[4] = 0x02; // 2 frames
  // Frame 1: 16x16
  buf[6] = 16;
  buf[7] = 16;
  // Frame 2: 0x0 -> 256x256
  buf[22] = 0;
  buf[23] = 0;
  return buf;
}

function buildIsoBmff(brand: string, width: number, height: number): Uint8Array {
  const buf = new Uint8Array(40);
  const view = new DataView(buf.buffer);
  // ftyp box (20 bytes)
  view.setUint32(0, 20, false);
  for (let i = 0; i < 4; i++) buf[4 + i] = 'ftyp'.charCodeAt(i);
  for (let i = 0; i < 4; i++) buf[8 + i] = brand.charCodeAt(i);
  for (let i = 0; i < 4; i++) buf[16 + i] = 'mif1'.charCodeAt(i);
  // ispe box (20 bytes)
  view.setUint32(20, 20, false);
  for (let i = 0; i < 4; i++) buf[24 + i] = 'ispe'.charCodeAt(i);
  buf[28] = 0; // version 0
  view.setUint32(32, width, false);
  view.setUint32(36, height, false);
  return buf;
}

test('CRC-32 matches standard IEEE 802.3 test vector', () => {
  const vector = new TextEncoder().encode('123456789');
  assert.equal(crc32Hex(vector), 'CBF43926');
});

test('decodes preloaded worked-example 48x48 PNG with exact metrics', () => {
  const res = decodeImageInput(SAMPLE_PNG_DATA_URI, 'badge');
  assert.equal(res.ok, true);
  if (!res.ok) return;
  const v = res.value;
  assert.equal(v.detectedFormat, 'png');
  assert.equal(v.detectedMime, 'image/png');
  assert.equal(v.detectedExt, 'png');
  assert.equal(v.declaredMime, 'image/png');
  assert.equal(v.mimeMismatch, false);
  assert.equal(v.width, 48);
  assert.equal(v.height, 48);
  assert.equal(v.byteLength, 680);
  assert.equal(v.base64Length, 908);
  assert.equal(v.inputLength, 930);
  assert.equal(v.crc32Hex, '7716C6F7');
  assert.equal(v.magicBytesHex, '89 50 4E 47 0D 0A 1A 0A 00 00 00 0D 49 48 44 52');
  assert.equal(v.suggestedFilename, 'badge.png');
  assert.equal(v.sourceWrapper, 'data-uri');
  assert.ok(Math.abs(v.overheadFraction - (908 - 680) / 680) < 1e-9);
});

test('extracts raw Base64, CSS url(), HTML <img>, and JSON-quoted strings', () => {
  const rawRes = decodeImageInput(SAMPLE_PNG_BASE64);
  assert.equal(rawRes.ok, true);
  if (rawRes.ok) {
    assert.equal(rawRes.value.sourceWrapper, 'raw');
    assert.equal(rawRes.value.detectedFormat, 'png');
    assert.equal(rawRes.value.declaredMime, null);
    assert.equal(rawRes.value.mimeMismatch, false);
    assert.equal(rawRes.value.crc32Hex, '7716C6F7');
  }

  const cssRes = decodeImageInput(SAMPLE_CSS_URL);
  assert.equal(cssRes.ok, true);
  if (cssRes.ok) {
    assert.equal(cssRes.value.sourceWrapper, 'css-url');
    assert.equal(cssRes.value.detectedFormat, 'png');
    assert.equal(cssRes.value.crc32Hex, '7716C6F7');
  }

  const cssBgRes = decodeImageInput(`background-image: url('${SAMPLE_PNG_DATA_URI}');`);
  assert.equal(cssBgRes.ok, true);
  if (cssBgRes.ok) {
    assert.equal(cssBgRes.value.sourceWrapper, 'css-url');
    assert.equal(cssBgRes.value.byteLength, 680);
  }

  const htmlRes = decodeImageInput(`<img alt="badge" src="${SAMPLE_PNG_DATA_URI}" />`);
  assert.equal(htmlRes.ok, true);
  if (htmlRes.ok) {
    assert.equal(htmlRes.value.sourceWrapper, 'html-img');
    assert.equal(htmlRes.value.detectedFormat, 'png');
    assert.equal(htmlRes.value.byteLength, 680);
  }

  const jsonEscaped = JSON.stringify(SAMPLE_PNG_DATA_URI).replace(/\//g, '\\/');
  const jsonRes = decodeImageInput(jsonEscaped);
  assert.equal(jsonRes.ok, true);
  if (jsonRes.ok) {
    assert.equal(jsonRes.value.sourceWrapper, 'json-string');
    assert.equal(jsonRes.value.detectedFormat, 'png');
    assert.equal(jsonRes.value.crc32Hex, '7716C6F7');
  }
});

test('repairs URL-safe Base64, MIME line wraps, and missing = padding', () => {
  const mutated = wrapLines(toUrlSafeNoPad(SAMPLE_PNG_BASE64), 36);
  const res = decodeImageInput(mutated);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.value.detectedFormat, 'png');
  assert.equal(res.value.crc32Hex, '7716C6F7');
  assert.equal(res.value.urlSafeConverted, true);
  assert.equal(res.value.whitespaceStripped, true);
  assert.equal(res.value.paddingAdded, 1);
  assert.ok(res.value.warnings.includes('url_safe_base64'));
  assert.ok(res.value.warnings.includes('padding_repaired'));
  assert.ok(res.value.warnings.includes('whitespace_stripped'));
});

test('handles UTF-8 URL-encoded SVG Data URI and sanitizes script tags for preview', () => {
  const res = decodeImageInput(SAMPLE_SVG_DATA_URI);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.value.detectedFormat, 'svg');
  assert.equal(res.value.detectedMime, 'image/svg+xml');
  assert.equal(res.value.isUtf8SvgUri, true);
  assert.equal(res.value.width, 64);
  assert.equal(res.value.height, 64);
  assert.ok(res.value.previewDataUri.startsWith('data:image/svg+xml;charset=utf-8,'));

  // SVG with script tag + viewBox only + stray % in stop offset
  const evilSvg =
    'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><script>alert(1)</script><rect width="100%" height="100%" onclick="evil()"/></svg>';
  const evilRes = decodeImageInput(evilSvg);
  assert.equal(evilRes.ok, true);
  if (!evilRes.ok) return;
  assert.equal(evilRes.value.detectedFormat, 'svg');
  assert.equal(evilRes.value.width, 120);
  assert.equal(evilRes.value.height, 80);
  assert.ok(evilRes.value.warnings.includes('svg_script_stripped'));
  assert.equal(evilRes.value.previewDataUri.includes('script'), false);
  assert.equal(evilRes.value.previewDataUri.includes('onclick'), false);
});

test('detects magic bytes and exact dimensions for GIF, JPEG SOF0/SOF2, WebP VP8/VP8L/VP8X, BMP, ICO, AVIF, and HEIC', () => {
  const gif89 = buildGifBytes(320, 240, 'GIF89a');
  assert.equal(detectImageFormat(gif89).format, 'gif');
  assert.deepEqual(parseImageDimensions(gif89, 'gif'), { width: 320, height: 240, frameCount: null });

  const gif87 = buildGifBytes(120, 90, 'GIF87a');
  assert.equal(detectImageFormat(gif87).format, 'gif');
  assert.deepEqual(parseImageDimensions(gif87, 'gif'), { width: 120, height: 90, frameCount: null });

  const jpgSof0 = buildJpegWithSof(0xc0, 1920, 1080);
  assert.equal(detectImageFormat(jpgSof0).format, 'jpeg');
  assert.deepEqual(parseImageDimensions(jpgSof0, 'jpeg'), { width: 1920, height: 1080, frameCount: null });

  const jpgSof2 = buildJpegWithSof(0xc2, 800, 600);
  assert.equal(detectImageFormat(jpgSof2).format, 'jpeg');
  assert.deepEqual(parseImageDimensions(jpgSof2, 'jpeg'), { width: 800, height: 600, frameCount: null });

  const vp8x = buildWebpVp8x(1024, 768);
  assert.equal(detectImageFormat(vp8x).format, 'webp');
  assert.deepEqual(parseImageDimensions(vp8x, 'webp'), { width: 1024, height: 768, frameCount: null });

  const vp8l = buildWebpVp8l(512, 256);
  assert.equal(detectImageFormat(vp8l).format, 'webp');
  assert.deepEqual(parseImageDimensions(vp8l, 'webp'), { width: 512, height: 256, frameCount: null });

  const vp8 = buildWebpVp8Lossy(640, 480);
  assert.equal(detectImageFormat(vp8).format, 'webp');
  assert.deepEqual(parseImageDimensions(vp8, 'webp'), { width: 640, height: 480, frameCount: null });

  const bmpInfo = buildBmpInfoHeader(200, -150);
  assert.equal(detectImageFormat(bmpInfo).format, 'bmp');
  assert.deepEqual(parseImageDimensions(bmpInfo, 'bmp'), { width: 200, height: 150, frameCount: null });

  const bmpCore = buildBmpCoreHeader(64, 32);
  assert.equal(detectImageFormat(bmpCore).format, 'bmp');
  assert.deepEqual(parseImageDimensions(bmpCore, 'bmp'), { width: 64, height: 32, frameCount: null });

  const ico = buildIcoMultiFrame();
  assert.equal(detectImageFormat(ico).format, 'ico');
  assert.deepEqual(parseImageDimensions(ico, 'ico'), { width: 256, height: 256, frameCount: 2 });

  const avif = buildIsoBmff('avif', 1280, 720);
  assert.equal(detectImageFormat(avif).format, 'avif');
  assert.deepEqual(parseImageDimensions(avif, 'avif'), { width: 1280, height: 720, frameCount: null });

  const heic = buildIsoBmff('heic', 4032, 3024);
  assert.equal(detectImageFormat(heic).format, 'heic');
  assert.deepEqual(parseImageDimensions(heic, 'heic'), { width: 4032, height: 3024, frameCount: null });
});

test('flags MIME mismatch and tolerates standard MIME aliases', () => {
  const mismatch = decodeImageInput(SAMPLE_MISMATCH_URI);
  assert.equal(mismatch.ok, true);
  if (!mismatch.ok) return;
  assert.equal(mismatch.value.declaredMime, 'image/jpeg');
  assert.equal(mismatch.value.detectedMime, 'image/png');
  assert.equal(mismatch.value.detectedExt, 'png');
  assert.equal(mismatch.value.mimeMismatch, true);
  assert.ok(mismatch.value.warnings.includes('mime_mismatch'));

  const jpgAlias = `data:image/jpg;base64,${bytesToBase64(buildJpegWithSof(0xc0, 10, 10))}`;
  const aliasRes = decodeImageInput(jpgAlias);
  assert.equal(aliasRes.ok, true);
  if (!aliasRes.ok) return;
  assert.equal(aliasRes.value.detectedFormat, 'jpeg');
  assert.equal(aliasRes.value.mimeMismatch, false);
});

test('handles unknown binary signatures safely without breaking download', () => {
  const mystery = bytesToBase64(new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05]));
  const res = decodeImageInput(mystery);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.value.detectedFormat, 'unknown');
  assert.equal(res.value.detectedExt, 'bin');
  assert.equal(res.value.isSupportedImage, false);
  assert.equal(res.value.isSafeForPreview, false);
  assert.ok(res.value.warnings.includes('unknown_signature'));
});

test('rejects invalid, empty, malformed, and oversized inputs', () => {
  assert.deepEqual(decodeImageInput('   '), { ok: false, error: 'empty' });
  assert.deepEqual(decodeImageInput('not!valid@base64#'), { ok: false, error: 'invalid_base64' });
  assert.deepEqual(decodeImageInput('abcde'), { ok: false, error: 'invalid_base64' });
  assert.deepEqual(decodeImageInput('ab=c'), { ok: false, error: 'invalid_base64' });
  assert.deepEqual(decodeImageInput('ab==='), { ok: false, error: 'invalid_base64' });
  assert.deepEqual(decodeImageInput('data:image/png,hello'), { ok: false, error: 'invalid_base64' });
  assert.deepEqual(decodeImageInput('data:image/svg+xml;utf8,<div>not svg</div>'), {
    ok: false,
    error: 'invalid_svg',
  });
  assert.deepEqual(decodeImageInput('A'.repeat(MAX_INPUT_LENGTH + 1)), {
    ok: false,
    error: 'too_large',
  });
});

test('helpers handle filename sanitization, byte formatting, truncation, and round-trip', () => {
  assert.equal(sanitizeFilenameBase('  my:bad/file name.png  '), 'my-bad-file-name');
  assert.equal(sanitizeFilenameBase('...'), 'decoded-image');
  assert.equal(buildDownloadFilename('avatar.jpeg', 'png'), 'avatar.png');
  assert.equal(formatByteSize(0), '0 B');
  assert.equal(formatByteSize(680), '680 B');
  assert.equal(formatByteSize(2048), '2.00 KB');
  assert.equal(formatByteSize(2 * 1024 * 1024), '2.00 MB');

  const trunc = truncateTextForPreview('abcdefghij', 4);
  assert.equal(trunc.truncated, true);
  assert.equal(trunc.text, 'abcd');
  assert.equal(trunc.shown, 4);
  assert.equal(trunc.total, 10);

  const sampleBytes = new Uint8Array([0, 1, 2, 127, 128, 254, 255]);
  const reDecoded = decodeImageInput(bytesToBase64(sampleBytes));
  assert.equal(reDecoded.ok, true);
  if (reDecoded.ok) {
    assert.deepEqual(Array.from(reDecoded.value.bytes), Array.from(sampleBytes));
  }
});
