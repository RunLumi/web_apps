export const MAX_INPUT_LENGTH = 24 * 1024 * 1024;
export const MAX_TXT_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_FILENAME_LENGTH = 100;
export const MAX_PREVIEW_CODE_CHARS = 8000;

export type ImageFormatId =
  | 'png'
  | 'jpeg'
  | 'gif'
  | 'webp'
  | 'bmp'
  | 'ico'
  | 'avif'
  | 'heic'
  | 'svg'
  | 'unknown';

export type SourceWrapper =
  | 'raw'
  | 'data-uri'
  | 'css-url'
  | 'html-img'
  | 'json-string'
  | 'svg-uri';

export type DecodeWarningCode =
  | 'mime_mismatch'
  | 'unknown_signature'
  | 'url_safe_base64'
  | 'padding_repaired'
  | 'whitespace_stripped'
  | 'missing_dimensions'
  | 'svg_script_stripped';

export type DecodeErrorCode =
  | 'empty'
  | 'too_large'
  | 'invalid_base64'
  | 'invalid_svg'
  | 'not_image_data';

export type DecodedImageInfo = {
  bytes: Uint8Array;
  byteLength: number;
  rawBase64: string;
  normalizedDataUri: string;
  previewDataUri: string;
  detectedFormat: ImageFormatId;
  detectedMime: string;
  detectedExt: string;
  declaredMime: string | null;
  mimeMismatch: boolean;
  isSupportedImage: boolean;
  isSafeForPreview: boolean;
  sourceWrapper: SourceWrapper;
  urlSafeConverted: boolean;
  whitespaceStripped: boolean;
  paddingAdded: number;
  isUtf8SvgUri: boolean;
  width: number | null;
  height: number | null;
  frameCount: number | null;
  svgText: string | null;
  inputLength: number;
  base64Length: number;
  overheadFraction: number;
  crc32Hex: string;
  magicBytesHex: string;
  magicByteCount: number;
  suggestedFilename: string;
  warnings: DecodeWarningCode[];
};

export type DecodeResult =
  | { ok: true; value: DecodedImageInfo }
  | { ok: false; error: DecodeErrorCode };

export const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAACb0lEQVR42u3a60sVQRjHcf+CYO+396KiVFQUFSaKilJRlpgoJmaJeUHFK2pZWZZRREQREUV0ISIKESkiiggpQqL+i971UkL8iQdcjPO4zu7OrGfAgXn/+cLZs8/MOVlZm0vCpeTXQimog7q1Huq2BqjbG6HuaIK6sxnqrtNQd7dA29MKbW8btH3t0PZ3QivsgnagB1pRL/TiPuglA9BLh6CXDUMvH4VecQ7iwDnHoORWQ8mrgSi8UTkG4+BFGIfGYRy+DOPIRPwgJbsKG4U3jl6DUXUd5vEbkBpvVt+EWXMLUuPNE7dh1t6B1Hiz7i7M+nvI2AeWBW813IfUeOvkA1iND9eOkAFvNT0KCJAAb516jMTesPP/FlKbJ95qfoJE8X4EJ7x15inslufpESLxfgQnvN36Ij1ANN6P4IC3z74kAhLAr+y4eLvtFREgAL/l2Z/UJiNi4O2O10SAIHxgRES83fmGCBCID4qIgne63hIBgvGBESHxTvcUEcAZv/h38r+9bkQIvNMznR4gEs8cwYh3emeIAI4fG5aAtSJY8E7fOyKAcTATHsCAd/rfEwEhpkpRHyFWvDP4gQgIORLzfojD4N2hj0RAhHme19doWLw7/IkIiHgYifsii4J3Rz6nB8Q5SUUdJaLi3dEvREDMY2DYYS4O3j3/lQjgcIZlHafj4t2xWSKA0wE8Cbx74RsRwPH2QDTeu/SdCOB89SES743/oG8meF59LA9mieJTAZyvPlgHszB478pcQIAEeG/iZ0CABHjv6q/gG2qp8csrk/He5G+2X2mkxvsRMuP9CJnxq1fGPrBRlyj85p84ZFxLJKbLmljre0MAAAAASUVORK5CYII=';

export const SAMPLE_PNG_DATA_URI = `data:image/png;base64,${SAMPLE_PNG_BASE64}`;

export const SAMPLE_SVG_DATA_URI =
  'data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2064%2064%22%20width%3D%2264%22%20height%3D%2264%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%230f766e%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2338bdf8%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20x%3D%224%22%20y%3D%224%22%20width%3D%2256%22%20height%3D%2256%22%20rx%3D%2214%22%20fill%3D%22url(%23g)%22%2F%3E%3Ccircle%20cx%3D%2232%22%20cy%3D%2228%22%20r%3D%2211%22%20fill%3D%22%23fef08a%22%2F%3E%3Cpath%20d%3D%22M12%2048%20L26%2034%20L36%2044%20L44%2036%20L52%2048%20Z%22%20fill%3D%22%23f8fafc%22%20opacity%3D%220.92%22%2F%3E%3C%2Fsvg%3E';

export const SAMPLE_CSS_URL = `url("${SAMPLE_PNG_DATA_URI}")`;

export const SAMPLE_MISMATCH_URI = `data:image/jpeg;base64,${SAMPLE_PNG_BASE64}`;

// Precomputed standard Base64 alphabet lookup table (-1 invalid, -2 padding)
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_LOOKUP = new Int8Array(128).fill(-1);
for (let i = 0; i < B64_CHARS.length; i++) {
  B64_LOOKUP[B64_CHARS.charCodeAt(i)] = i;
}

// Precomputed IEEE 802.3 CRC-32 table (polynomial 0xEDB88320)
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    const idx = (crc ^ bytes[i]) & 0xff;
    crc = CRC32_TABLE[idx] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function crc32Hex(bytes: Uint8Array): string {
  return crc32(bytes).toString(16).toUpperCase().padStart(8, '0');
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;

    const triple = (b0 << 16) | (b1 << 8) | b2;
    parts.push(
      B64_CHARS[(triple >>> 18) & 63] +
        B64_CHARS[(triple >>> 12) & 63] +
        (hasB1 ? B64_CHARS[(triple >>> 6) & 63] : '=') +
        (hasB2 ? B64_CHARS[triple & 63] : '='),
    );
  }
  return parts.join('');
}

export function formatHexPreview(bytes: Uint8Array, maxBytes = 16): string {
  const count = Math.min(bytes.length, maxBytes);
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    parts.push(bytes[i].toString(16).toUpperCase().padStart(2, '0'));
  }
  return parts.join(' ');
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function sanitizeFilenameBase(raw: string, fallback = 'decoded-image'): string {
  const stripped = raw
    .trim()
    .replace(/\.[a-z0-9]{1,8}$/i, '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, MAX_FILENAME_LENGTH);
  return stripped || fallback;
}

export function buildDownloadFilename(base: string, ext: string): string {
  const cleanBase = sanitizeFilenameBase(base);
  const cleanExt = ext.replace(/^\.+/, '').toLowerCase() || 'bin';
  return `${cleanBase}.${cleanExt}`;
}

export function truncateTextForPreview(
  text: string,
  maxChars = MAX_PREVIEW_CODE_CHARS,
): { text: string; truncated: boolean; shown: number; total: number } {
  if (text.length <= maxChars) {
    return { text, truncated: false, shown: text.length, total: text.length };
  }
  return {
    text: text.slice(0, maxChars),
    truncated: true,
    shown: maxChars,
    total: text.length,
  };
}

function normalizeMimeAlias(mime: string): string {
  const lower = mime.trim().toLowerCase();
  if (lower === 'image/jpg' || lower === 'image/pjpeg') return 'image/jpeg';
  if (lower === 'image/x-png') return 'image/png';
  if (
    lower === 'image/vnd.microsoft.icon' ||
    lower === 'image/ico' ||
    lower === 'image/icon'
  ) {
    return 'image/x-icon';
  }
  if (lower === 'image/x-ms-bmp' || lower === 'image/x-bmp') return 'image/bmp';
  if (lower === 'image/svg') return 'image/svg+xml';
  if (lower === 'image/x-webp') return 'image/webp';
  return lower;
}

function unescapeHtmlAttr(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function unwrapOuterContainer(input: string): {
  inner: string;
  wrapper: SourceWrapper;
} {
  let current = input.trim();
  let wrapper: SourceWrapper = 'raw';

  for (let pass = 0; pass < 4; pass++) {
    const prev = current;

    // 1. JSON-quoted string (or double-encoded JSON string)
    if (current.startsWith('"') && current.endsWith('"') && current.length >= 2) {
      try {
        const parsed: unknown = JSON.parse(current);
        if (typeof parsed === 'string') {
          current = parsed.trim();
          if (wrapper === 'raw') wrapper = 'json-string';
          continue;
        }
      } catch {
        // Fallback manual unescape if string contains raw newlines
        const body = current.slice(1, -1);
        if (body.length > 0 && !/[^\\]"/.test(body)) {
          current = body
            .replace(/\\\//g, '/')
            .replace(/\\"/g, '"')
            .replace(/\\\\/g, '\\')
            .replace(/\\n/g, '\n')
            .replace(/\\r/g, '\r')
            .replace(/\\t/g, '\t')
            .trim();
          if (wrapper === 'raw') wrapper = 'json-string';
          continue;
        }
      }
    }

    // 2. HTML <img ... src="..."> tag
    const imgMatch = current.match(
      /<img\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'=<>`]+))/i,
    );
    if (imgMatch && /^<img\b/i.test(current)) {
      const src = imgMatch[1] ?? imgMatch[2] ?? imgMatch[3] ?? '';
      current = unescapeHtmlAttr(src).trim();
      wrapper = 'html-img';
      continue;
    }

    // 3. CSS background/url(...) declaration
    const cssMatch = current.match(
      /(?:background(?:-image)?\s*:\s*[^;]*?)?url\(\s*(?:"([^"]+)"|'([^']+)'|([^)]+?))\s*\)\s*;?$/i,
    );
    if (
      cssMatch &&
      (/^\s*url\(/i.test(current) || /^\s*background(?:-image)?\s*:/i.test(current))
    ) {
      const target = cssMatch[1] ?? cssMatch[2] ?? cssMatch[3] ?? '';
      current = target.trim();
      wrapper = 'css-url';
      continue;
    }

    // 4. Single-quoted or backtick wrapper
    if (
      ((current.startsWith("'") && current.endsWith("'")) ||
        (current.startsWith('`') && current.endsWith('`'))) &&
      current.length >= 2
    ) {
      current = current
        .slice(1, -1)
        .replace(/\\'/g, "'")
        .replace(/\\\//g, '/')
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '\r')
        .trim();
      if (wrapper === 'raw') wrapper = 'json-string';
      continue;
    }

    if (current === prev) break;
  }

  return { inner: current, wrapper };
}

function safeDecodePercentEncoded(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    // Protect isolated '%' characters not followed by two hex digits
    const protectedStr = raw.replace(/%(?![0-9a-fA-F]{2})/g, '%25');
    try {
      return decodeURIComponent(protectedStr);
    } catch {
      return raw;
    }
  }
}

export function sanitizeSvgForPreview(svgText: string): {
  sanitized: string;
  stripped: boolean;
} {
  let stripped = false;
  let cleaned = svgText.replace(
    /<script\b[\s\S]*?<\/script\s*>/gi,
    () => {
      stripped = true;
      return '';
    },
  );
  cleaned = cleaned.replace(
    /<script\b[^>]*\/\s*>/gi,
    () => {
      stripped = true;
      return '';
    },
  );
  cleaned = cleaned.replace(
    /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    () => {
      stripped = true;
      return '';
    },
  );
  cleaned = cleaned.replace(
    /\s+(?:xlink:)?href\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi,
    () => {
      stripped = true;
      return '';
    },
  );
  return { sanitized: cleaned, stripped };
}

type Base64DecodeResult =
  | {
      ok: true;
      bytes: Uint8Array;
      canonicalBase64: string;
      urlSafeConverted: boolean;
      whitespaceStripped: boolean;
      paddingAdded: number;
    }
  | { ok: false; error: 'invalid_base64' };

function decodeBase64Forgiving(input: string): Base64DecodeResult {
  const whitespaceStripped = /\s/.test(input);
  let cleaned = input.replace(/\s+/g, '');

  if (cleaned.length === 0) {
    return { ok: false, error: 'invalid_base64' };
  }

  const urlSafeConverted = /[-_]/.test(cleaned);
  if (urlSafeConverted) {
    cleaned = cleaned.replace(/-/g, '+').replace(/_/g, '/');
  }

  // Reject characters outside the standard Base64 alphabet
  if (!/^[A-Za-z0-9+/=]+$/.test(cleaned)) {
    return { ok: false, error: 'invalid_base64' };
  }

  // Validate '=' only appears as at most 2 trailing pad chars
  const firstPad = cleaned.indexOf('=');
  if (firstPad !== -1) {
    const padTail = cleaned.slice(firstPad);
    if (!/^={1,2}$/.test(padTail)) {
      return { ok: false, error: 'invalid_base64' };
    }
    if (cleaned.length % 4 !== 0) {
      return { ok: false, error: 'invalid_base64' };
    }
  }

  const mod = cleaned.length % 4;
  if (mod === 1) {
    return { ok: false, error: 'invalid_base64' };
  }

  let paddingAdded = 0;
  if (mod === 2) {
    cleaned += '==';
    paddingAdded = 2;
  } else if (mod === 3) {
    cleaned += '=';
    paddingAdded = 1;
  }

  const padCount = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  const outLen = (cleaned.length / 4) * 3 - padCount;
  const bytes = new Uint8Array(outLen);

  let outIdx = 0;
  for (let i = 0; i < cleaned.length; i += 4) {
    const c0 = cleaned.charCodeAt(i);
    const c1 = cleaned.charCodeAt(i + 1);
    const c2 = cleaned.charCodeAt(i + 2);
    const c3 = cleaned.charCodeAt(i + 3);

    const v0 = c0 < 128 ? B64_LOOKUP[c0] : -1;
    const v1 = c1 < 128 ? B64_LOOKUP[c1] : -1;
    const v2 = c2 === 61 ? 0 : c2 < 128 ? B64_LOOKUP[c2] : -1;
    const v3 = c3 === 61 ? 0 : c3 < 128 ? B64_LOOKUP[c3] : -1;

    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) {
      return { ok: false, error: 'invalid_base64' };
    }

    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    if (outIdx < outLen) bytes[outIdx++] = (triple >>> 16) & 0xff;
    if (outIdx < outLen) bytes[outIdx++] = (triple >>> 8) & 0xff;
    if (outIdx < outLen) bytes[outIdx++] = triple & 0xff;
  }

  return {
    ok: true,
    bytes,
    canonicalBase64: cleaned,
    urlSafeConverted,
    whitespaceStripped,
    paddingAdded,
  };
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  if (offset < 0 || offset + length > bytes.length) return '';
  let out = '';
  for (let i = offset; i < offset + length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function readU16BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function readU16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readU24LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);
}

function readU32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function readU32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function readI32LE(bytes: Uint8Array, offset: number): number {
  return (
    bytes[offset] |
    (bytes[offset + 1] << 8) |
    (bytes[offset + 2] << 16) |
    (bytes[offset + 3] << 24)
  );
}

function looksLikeSvgText(text: string): boolean {
  let cursor = text.replace(/^\uFEFF/, '').trimStart();
  // Strip leading XML declarations, comments, and DOCTYPE headers
  for (let i = 0; i < 16; i++) {
    if (cursor.startsWith('<?')) {
      const end = cursor.indexOf('?>');
      if (end === -1) return false;
      cursor = cursor.slice(end + 2).trimStart();
      continue;
    }
    if (cursor.startsWith('<!--')) {
      const end = cursor.indexOf('-->');
      if (end === -1) return false;
      cursor = cursor.slice(end + 3).trimStart();
      continue;
    }
    if (/^<!DOCTYPE\s+/i.test(cursor)) {
      const end = cursor.indexOf('>');
      if (end === -1) return false;
      cursor = cursor.slice(end + 1).trimStart();
      continue;
    }
    break;
  }
  return /^<svg(?=[\s>/])/i.test(cursor);
}

export function detectImageFormat(bytes: Uint8Array): {
  format: ImageFormatId;
  mime: string;
  ext: string;
  svgText: string | null;
} {
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { format: 'png', mime: 'image/png', ext: 'png', svgText: null };
  }

  // JPEG: FF D8 FF
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return { format: 'jpeg', mime: 'image/jpeg', ext: 'jpg', svgText: null };
  }

  // GIF: GIF87a or GIF89a
  if (bytes.length >= 6) {
    const header6 = readAscii(bytes, 0, 6);
    if (header6 === 'GIF87a' || header6 === 'GIF89a') {
      return { format: 'gif', mime: 'image/gif', ext: 'gif', svgText: null };
    }
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    readAscii(bytes, 0, 4) === 'RIFF' &&
    readAscii(bytes, 8, 4) === 'WEBP'
  ) {
    return { format: 'webp', mime: 'image/webp', ext: 'webp', svgText: null };
  }

  // BMP: BM header + minimum 14-byte file header
  if (bytes.length >= 14 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return { format: 'bmp', mime: 'image/bmp', ext: 'bmp', svgText: null };
  }

  // ICO: 00 00 01 00 + non-zero count
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x00 &&
    bytes[1] === 0x00 &&
    bytes[2] === 0x01 &&
    bytes[3] === 0x00
  ) {
    const count = readU16LE(bytes, 4);
    if (count >= 1 && bytes.length >= 6 + count * 16) {
      return { format: 'ico', mime: 'image/x-icon', ext: 'ico', svgText: null };
    }
  }

  // AVIF / HEIC via ISO BMFF ftyp box
  if (bytes.length >= 12 && readAscii(bytes, 4, 4) === 'ftyp') {
    const boxSize = Math.min(readU32BE(bytes, 0) || bytes.length, bytes.length);
    const brands: string[] = [readAscii(bytes, 8, 4)];
    for (let pos = 16; pos + 4 <= Math.min(boxSize, 128); pos += 4) {
      brands.push(readAscii(bytes, pos, 4));
    }
    const lowerBrands = brands.map((b) => b.toLowerCase());
    if (
      lowerBrands.some((b) => b === 'avif' || b === 'avis' || b === 'avio' || b === 'ma1a' || b === 'ma1b')
    ) {
      return { format: 'avif', mime: 'image/avif', ext: 'avif', svgText: null };
    }
    if (
      lowerBrands.some(
        (b) =>
          b === 'heic' ||
          b === 'heix' ||
          b === 'hevc' ||
          b === 'hevx' ||
          b === 'heim' ||
          b === 'heis' ||
          b === 'mif1' ||
          b === 'msf1',
      )
    ) {
      return { format: 'heic', mime: 'image/heic', ext: 'heic', svgText: null };
    }
  }

  // SVG XML sniff (UTF-8)
  if (bytes.length >= 4 && bytes.length <= 8 * 1024 * 1024) {
    try {
      const sampleEnd = Math.min(bytes.length, 4096);
      const head = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, sampleEnd));
      if (looksLikeSvgText(head)) {
        const fullText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
        return {
          format: 'svg',
          mime: 'image/svg+xml',
          ext: 'svg',
          svgText: fullText,
        };
      }
    } catch {
      // ignore decode errors
    }
  }

  return {
    format: 'unknown',
    mime: 'application/octet-stream',
    ext: 'bin',
    svgText: null,
  };
}

function parseSvgNumericAttr(raw: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.endsWith('%')) return null;
  const match = trimmed.match(/^([+-]?\d+(?:\.\d+)?)(?:px)?$/i);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : null;
}

function parseSvgDimensions(svgText: string): { width: number | null; height: number | null } {
  const openTagMatch = svgText.match(/<svg\b([^>]*)>/i);
  if (!openTagMatch) return { width: null, height: null };
  const attrs = openTagMatch[1];

  const widthMatch = attrs.match(/\bwidth\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
  const heightMatch = attrs.match(/\bheight\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
  const viewBoxMatch = attrs.match(/\bviewBox\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);

  let width = parseSvgNumericAttr(widthMatch ? (widthMatch[1] ?? widthMatch[2] ?? widthMatch[3] ?? null) : null);
  let height = parseSvgNumericAttr(heightMatch ? (heightMatch[1] ?? heightMatch[2] ?? heightMatch[3] ?? null) : null);

  if ((width === null || height === null) && viewBoxMatch) {
    const vbRaw = (viewBoxMatch[1] ?? viewBoxMatch[2] ?? viewBoxMatch[3] ?? '').trim();
    const parts = vbRaw.split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every((n) => Number.isFinite(n))) {
      const vbW = parts[2];
      const vbH = parts[3];
      if (vbW > 0 && width === null) width = Math.round(vbW * 100) / 100;
      if (vbH > 0 && height === null) height = Math.round(vbH * 100) / 100;
    }
  }

  return { width, height };
}

function parseJpegDimensions(bytes: Uint8Array): { width: number | null; height: number | null } {
  let pos = 2;
  while (pos + 1 < bytes.length) {
    if (bytes[pos] !== 0xff) {
      pos++;
      continue;
    }
    while (pos < bytes.length && bytes[pos] === 0xff) {
      pos++;
    }
    if (pos >= bytes.length) break;
    const marker = bytes[pos++];

    // EOI or SOS — stop scanning headers
    if (marker === 0xd9 || marker === 0xda) break;
    // Standalone markers without length field
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;

    if (pos + 2 > bytes.length) break;
    const segLen = readU16BE(bytes, pos);
    if (segLen < 2 || pos + segLen > bytes.length) break;

    const isSof =
      marker === 0xc0 ||
      marker === 0xc1 ||
      marker === 0xc2 ||
      marker === 0xc3 ||
      marker === 0xc5 ||
      marker === 0xc6 ||
      marker === 0xc7 ||
      marker === 0xc9 ||
      marker === 0xca ||
      marker === 0xcb ||
      marker === 0xcd ||
      marker === 0xce ||
      marker === 0xcf;

    if (isSof && segLen >= 7) {
      const height = readU16BE(bytes, pos + 3);
      const width = readU16BE(bytes, pos + 5);
      if (width > 0 && height > 0) {
        return { width, height };
      }
      return { width: null, height: null };
    }

    pos += segLen;
  }
  return { width: null, height: null };
}

function parseWebpDimensions(bytes: Uint8Array): { width: number | null; height: number | null } {
  if (bytes.length < 20) return { width: null, height: null };
  let pos = 12;
  while (pos + 8 <= bytes.length) {
    const chunkId = readAscii(bytes, pos, 4);
    const chunkSize = readU32LE(bytes, pos + 4);
    const dataStart = pos + 8;

    if (chunkId === 'VP8X' && bytes.length >= dataStart + 10) {
      const width = readU24LE(bytes, dataStart + 4) + 1;
      const height = readU24LE(bytes, dataStart + 7) + 1;
      if (width > 0 && height > 0) return { width, height };
    }

    if (chunkId === 'VP8L' && bytes.length >= dataStart + 5 && bytes[dataStart] === 0x2f) {
      const bits = readU32LE(bytes, dataStart + 1);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >>> 14) & 0x3fff) + 1;
      if (width > 0 && height > 0) return { width, height };
    }

    if (chunkId === 'VP8 ' && bytes.length >= dataStart + 10) {
      // Keyframe start code: 9D 01 2A at dataStart + 3
      if (
        bytes[dataStart + 3] === 0x9d &&
        bytes[dataStart + 4] === 0x01 &&
        bytes[dataStart + 5] === 0x2a
      ) {
        const width = readU16LE(bytes, dataStart + 6) & 0x3fff;
        const height = readU16LE(bytes, dataStart + 8) & 0x3fff;
        if (width > 0 && height > 0) return { width, height };
      }
    }

    pos = dataStart + chunkSize + (chunkSize % 2);
  }
  return { width: null, height: null };
}

function parseIsoBmffIspeDimensions(bytes: Uint8Array): {
  width: number | null;
  height: number | null;
} {
  // Scan for 'ispe' full box: [4-byte size]['ispe'][1-byte version][3-byte flags][4-byte width][4-byte height]
  const limit = Math.min(bytes.length - 16, 65536);
  for (let i = 4; i <= limit; i++) {
    if (
      bytes[i] === 0x69 && // i
      bytes[i + 1] === 0x73 && // s
      bytes[i + 2] === 0x70 && // p
      bytes[i + 3] === 0x65 // e
    ) {
      const boxSize = readU32BE(bytes, i - 4);
      const version = bytes[i + 4];
      if (boxSize === 20 && version === 0) {
        const width = readU32BE(bytes, i + 8);
        const height = readU32BE(bytes, i + 12);
        if (width > 0 && width <= 65535 && height > 0 && height <= 65535) {
          return { width, height };
        }
      }
    }
  }
  return { width: null, height: null };
}

export function parseImageDimensions(
  bytes: Uint8Array,
  format: ImageFormatId,
  svgText: string | null = null,
): { width: number | null; height: number | null; frameCount: number | null } {
  if (format === 'png' && bytes.length >= 24 && readAscii(bytes, 12, 4) === 'IHDR') {
    const width = readU32BE(bytes, 16);
    const height = readU32BE(bytes, 20);
    return {
      width: width > 0 ? width : null,
      height: height > 0 ? height : null,
      frameCount: null,
    };
  }

  if (format === 'gif' && bytes.length >= 10) {
    const width = readU16LE(bytes, 6);
    const height = readU16LE(bytes, 8);
    return {
      width: width > 0 ? width : null,
      height: height > 0 ? height : null,
      frameCount: null,
    };
  }

  if (format === 'bmp' && bytes.length >= 22) {
    const dibSize = readU32LE(bytes, 14);
    if (dibSize === 12 && bytes.length >= 22) {
      const width = readU16LE(bytes, 18);
      const height = readU16LE(bytes, 20);
      return {
        width: width > 0 ? width : null,
        height: height > 0 ? height : null,
        frameCount: null,
      };
    }
    if (dibSize >= 40 && bytes.length >= 26) {
      const width = Math.abs(readI32LE(bytes, 18));
      const height = Math.abs(readI32LE(bytes, 22));
      return {
        width: width > 0 ? width : null,
        height: height > 0 ? height : null,
        frameCount: null,
      };
    }
    return { width: null, height: null, frameCount: null };
  }

  if (format === 'ico' && bytes.length >= 6) {
    const frameCount = readU16LE(bytes, 4);
    let maxW = 0;
    let maxH = 0;
    for (let i = 0; i < frameCount; i++) {
      const entry = 6 + i * 16;
      if (entry + 2 > bytes.length) break;
      const w = bytes[entry] === 0 ? 256 : bytes[entry];
      const h = bytes[entry + 1] === 0 ? 256 : bytes[entry + 1];
      if (w * h >= maxW * maxH) {
        maxW = w;
        maxH = h;
      }
    }
    return {
      width: maxW > 0 ? maxW : null,
      height: maxH > 0 ? maxH : null,
      frameCount: frameCount > 0 ? frameCount : null,
    };
  }

  if (format === 'jpeg') {
    const dims = parseJpegDimensions(bytes);
    return { width: dims.width, height: dims.height, frameCount: null };
  }

  if (format === 'webp') {
    const dims = parseWebpDimensions(bytes);
    return { width: dims.width, height: dims.height, frameCount: null };
  }

  if (format === 'avif' || format === 'heic') {
    const dims = parseIsoBmffIspeDimensions(bytes);
    return { width: dims.width, height: dims.height, frameCount: null };
  }

  if (format === 'svg' && svgText) {
    const dims = parseSvgDimensions(svgText);
    return { width: dims.width, height: dims.height, frameCount: null };
  }

  return { width: null, height: null, frameCount: null };
}

export function decodeImageInput(rawInput: string, customBaseName = 'decoded-image'): DecodeResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }
  if (trimmed.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: 'too_large' };
  }

  const { inner, wrapper: outerWrapper } = unwrapOuterContainer(trimmed);
  if (!inner) {
    return { ok: false, error: 'empty' };
  }

  let declaredMime: string | null = null;
  let sourceWrapper: SourceWrapper = outerWrapper;
  let bytes: Uint8Array;
  let rawBase64 = '';
  let urlSafeConverted = false;
  let whitespaceStripped = false;
  let paddingAdded = 0;
  let isUtf8SvgUri = false;
  let svgTextFromUri: string | null = null;

  const dataUriMatch = inner.match(/^data:([^;,]*?)((?:;[^,]*)*),(.*)$/is);
  if (dataUriMatch) {
    const rawDeclared = (dataUriMatch[1] ?? '').trim().toLowerCase();
    const paramsChunk = (dataUriMatch[2] ?? '').toLowerCase();
    const payload = dataUriMatch[3] ?? '';
    const hasBase64Flag = /;\s*base64\b/.test(paramsChunk);
    declaredMime = rawDeclared || null;

    if (sourceWrapper === 'raw') {
      sourceWrapper = 'data-uri';
    }

    const normalizedDeclared = rawDeclared ? normalizeMimeAlias(rawDeclared) : '';
    if (!hasBase64Flag && normalizedDeclared === 'image/svg+xml') {
      const decodedSvg = safeDecodePercentEncoded(payload).trim();
      if (!decodedSvg || !looksLikeSvgText(decodedSvg)) {
        return { ok: false, error: 'invalid_svg' };
      }
      isUtf8SvgUri = true;
      if (outerWrapper === 'raw') {
        sourceWrapper = 'svg-uri';
      }
      svgTextFromUri = decodedSvg;
      bytes = new TextEncoder().encode(decodedSvg);
      rawBase64 = bytesToBase64(bytes);
    } else if (!hasBase64Flag) {
      // Allow forgiving raw SVG without explicit MIME if it starts with <svg
      if (!rawDeclared && payload.trim().startsWith('%3Csvg')) {
        const decodedSvg = safeDecodePercentEncoded(payload).trim();
        if (looksLikeSvgText(decodedSvg)) {
          isUtf8SvgUri = true;
          sourceWrapper = 'svg-uri';
          svgTextFromUri = decodedSvg;
          bytes = new TextEncoder().encode(decodedSvg);
          rawBase64 = bytesToBase64(bytes);
        } else {
          return { ok: false, error: 'invalid_base64' };
        }
      } else {
        return { ok: false, error: 'invalid_base64' };
      }
    } else {
      const decoded = decodeBase64Forgiving(payload);
      if (!decoded.ok) {
        return { ok: false, error: 'invalid_base64' };
      }
      bytes = decoded.bytes;
      rawBase64 = decoded.canonicalBase64;
      urlSafeConverted = decoded.urlSafeConverted;
      whitespaceStripped = decoded.whitespaceStripped;
      paddingAdded = decoded.paddingAdded;
    }
  } else {
    // Raw Base64 string (possibly with whitespace/MIME line wraps/URL-safe chars/missing padding)
    const decoded = decodeBase64Forgiving(inner);
    if (!decoded.ok) {
      return { ok: false, error: 'invalid_base64' };
    }
    bytes = decoded.bytes;
    rawBase64 = decoded.canonicalBase64;
    urlSafeConverted = decoded.urlSafeConverted;
    whitespaceStripped = decoded.whitespaceStripped;
    paddingAdded = decoded.paddingAdded;
  }

  if (bytes.length === 0) {
    return { ok: false, error: 'not_image_data' };
  }

  const detected = detectImageFormat(bytes);
  const svgText = detected.svgText ?? svgTextFromUri;
  const dims = parseImageDimensions(bytes, detected.format, svgText);

  const normalizedDeclared = declaredMime ? normalizeMimeAlias(declaredMime) : null;
  const normalizedDetected = normalizeMimeAlias(detected.mime);
  const mimeMismatch =
    Boolean(normalizedDeclared) &&
    detected.format !== 'unknown' &&
    normalizedDeclared !== normalizedDetected;

  const warnings: DecodeWarningCode[] = [];
  if (mimeMismatch) warnings.push('mime_mismatch');
  if (detected.format === 'unknown') warnings.push('unknown_signature');
  if (urlSafeConverted) warnings.push('url_safe_base64');
  if (paddingAdded > 0) warnings.push('padding_repaired');
  if (whitespaceStripped) warnings.push('whitespace_stripped');
  if (detected.format !== 'unknown' && (dims.width === null || dims.height === null)) {
    warnings.push('missing_dimensions');
  }

  let normalizedDataUri = '';
  let previewDataUri = '';
  if (detected.format === 'svg' && svgText) {
    const sanitized = sanitizeSvgForPreview(svgText);
    if (sanitized.stripped) {
      warnings.push('svg_script_stripped');
    }
    normalizedDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
    previewDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanitized.sanitized)}`;
  } else {
    const mimeForUri =
      detected.format !== 'unknown'
        ? detected.mime
        : normalizedDeclared || 'application/octet-stream';
    normalizedDataUri = `data:${mimeForUri};base64,${rawBase64}`;
    previewDataUri = normalizedDataUri;
  }

  const isSupportedImage = detected.format !== 'unknown';
  const isSafeForPreview = isSupportedImage;

  const overheadFraction = bytes.length > 0 ? (rawBase64.length - bytes.length) / bytes.length : 0;

  return {
    ok: true,
    value: {
      bytes,
      byteLength: bytes.length,
      rawBase64,
      normalizedDataUri,
      previewDataUri,
      detectedFormat: detected.format,
      detectedMime: detected.mime,
      detectedExt: detected.ext,
      declaredMime,
      mimeMismatch,
      isSupportedImage,
      isSafeForPreview,
      sourceWrapper,
      urlSafeConverted,
      whitespaceStripped,
      paddingAdded,
      isUtf8SvgUri,
      width: dims.width,
      height: dims.height,
      frameCount: dims.frameCount,
      svgText,
      inputLength: trimmed.length,
      base64Length: rawBase64.length,
      overheadFraction,
      crc32Hex: crc32Hex(bytes),
      magicBytesHex: formatHexPreview(bytes, 16),
      magicByteCount: Math.min(bytes.length, 16),
      suggestedFilename: buildDownloadFilename(customBaseName, detected.ext),
      warnings,
    },
  };
}
