export const ACCEPTED_IMAGE_MIMES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
] as const;

export const DECODABLE_IMAGE_MIMES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'image/bmp',
  'image/x-icon',
  'image/avif',
] as const;

export const ACCEPTED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'] as const;

export const SNIPPET_TABS = ['datauri', 'raw', 'html', 'css', 'markdown', 'react'] as const;
export type SnippetTab = (typeof SNIPPET_TABS)[number];

export const OPTIMIZE_FORMATS = ['original', 'image/webp', 'image/png', 'image/jpeg'] as const;
export type OptimizeFormat = (typeof OPTIMIZE_FORMATS)[number];

export type ReactOutputMode = 'jsx' | 'json';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_DECODE_INPUT_CHARS = 16 * 1024 * 1024;
export const MIN_OPTIMIZE_DIM = 32;
export const MAX_OPTIMIZE_DIM = 2048;
export const MIN_QUALITY_PCT = 40;
export const MAX_QUALITY_PCT = 100;
export const WARN_BYTES_THRESHOLD = 10 * 1024;
export const CRITICAL_BYTES_THRESHOLD = 50 * 1024;
export const PREVIEW_TEXT_LIMIT = 12000;

export const SAMPLE_IMAGE_NAME = 'lumi-badge-sample.png';
export const SAMPLE_WIDTH = 128;
export const SAMPLE_HEIGHT = 128;

export type Result<T, E extends string> = { ok: true; value: T } | { ok: false; error: E };

export type WarningLevel = 'ok' | 'warn' | 'critical';

export type PayloadStats = {
  binaryBytes: number;
  base64Bytes: number;
  dataUriBytes: number;
  headerBytes: number;
  overheadBytes: number;
  base64OverheadRatio: number;
  dataUriOverheadRatio: number;
  savingsBytes: number;
  savingsRatio: number;
  warningLevel: WarningLevel;
};

export type SnippetInput = {
  dataUri: string;
  rawBase64: string;
  mime: string;
  width: number;
  height: number;
  binaryBytes: number;
  altText: string;
  reactMode?: ReactOutputMode;
};

export type DecodeError =
  | 'empty'
  | 'too_large'
  | 'invalid_format'
  | 'unsupported_mime'
  | 'missing_base64_flag'
  | 'invalid_base64';

export type DecodedDataUri = {
  header: string;
  mime: string;
  detectedMime: string;
  mimeMatches: boolean;
  base64: string;
  bytes: Uint8Array;
  byteLength: number;
  base64Length: number;
  normalizedDataUri: string;
  headerHex: string;
  suggestedFilename: string;
};

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const BASE64_LOOKUP = new Int16Array(128).fill(-1);
for (let i = 0; i < BASE64_CHARS.length; i += 1) {
  BASE64_LOOKUP[BASE64_CHARS.charCodeAt(i)] = i;
}

const DECODABLE_MIME_SET: ReadonlySet<string> = new Set(DECODABLE_IMAGE_MIMES);
const UPLOAD_MIME_SET: ReadonlySet<string> = new Set(ACCEPTED_IMAGE_MIMES);

const EXT_TO_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
  'image/x-icon': 'ico',
  'image/avif': 'avif',
};

export function bytesToBase64(bytes: Uint8Array): string {
  const len = bytes.length;
  if (len === 0) return '';

  const chunks: string[] = [];
  const fullTriplets = Math.floor(len / 3) * 3;
  const CHUNK_CHARS = 16384;
  let buffer = '';

  for (let i = 0; i < fullTriplets; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    buffer +=
      BASE64_CHARS[(n >>> 18) & 63] +
      BASE64_CHARS[(n >>> 12) & 63] +
      BASE64_CHARS[(n >>> 6) & 63] +
      BASE64_CHARS[n & 63];

    if (buffer.length >= CHUNK_CHARS) {
      chunks.push(buffer);
      buffer = '';
    }
  }

  const remaining = len - fullTriplets;
  if (remaining === 1) {
    const n = bytes[fullTriplets] << 16;
    buffer += BASE64_CHARS[(n >>> 18) & 63] + BASE64_CHARS[(n >>> 12) & 63] + '==';
  } else if (remaining === 2) {
    const n = (bytes[fullTriplets] << 16) | (bytes[fullTriplets + 1] << 8);
    buffer +=
      BASE64_CHARS[(n >>> 18) & 63] +
      BASE64_CHARS[(n >>> 12) & 63] +
      BASE64_CHARS[(n >>> 6) & 63] +
      '=';
  }

  if (buffer.length > 0) chunks.push(buffer);
  return chunks.join('');
}

export function base64ToBytes(raw: string): Result<Uint8Array, 'empty' | 'invalid_base64'> {
  const clean = raw.replace(/[\r\n\t ]+/g, '');
  if (!clean) {
    return { ok: false, error: 'empty' };
  }
  if (clean.length % 4 !== 0) {
    return { ok: false, error: 'invalid_base64' };
  }

  let padding = 0;
  if (clean.endsWith('==')) padding = 2;
  else if (clean.endsWith('=')) padding = 1;

  const dataLen = clean.length - padding;
  for (let i = 0; i < dataLen; i += 1) {
    const code = clean.charCodeAt(i);
    if (code >= 128 || BASE64_LOOKUP[code] === -1) {
      return { ok: false, error: 'invalid_base64' };
    }
  }

  const outputLength = (clean.length / 4) * 3 - padding;
  const output = new Uint8Array(outputLength);
  let outIndex = 0;

  for (let i = 0; i < clean.length; i += 4) {
    const c0 = BASE64_LOOKUP[clean.charCodeAt(i)];
    const c1 = BASE64_LOOKUP[clean.charCodeAt(i + 1)];
    const c2Char = clean.charCodeAt(i + 2);
    const c3Char = clean.charCodeAt(i + 3);
    const c2 = c2Char === 61 ? 0 : BASE64_LOOKUP[c2Char];
    const c3 = c3Char === 61 ? 0 : BASE64_LOOKUP[c3Char];

    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    if (outIndex < outputLength) output[outIndex++] = (triple >>> 16) & 255;
    if (outIndex < outputLength) output[outIndex++] = (triple >>> 8) & 255;
    if (outIndex < outputLength) output[outIndex++] = triple & 255;
  }

  return { ok: true, value: output };
}

export function normalizeImageMime(rawMime: string, filename = ''): string {
  const lower = rawMime.trim().toLowerCase();
  if (lower === 'image/jpg') return 'image/jpeg';
  if (lower === 'image/vnd.microsoft.icon') return 'image/x-icon';
  if (lower && lower !== 'application/octet-stream') return lower;

  const dotIdx = filename.lastIndexOf('.');
  if (dotIdx !== -1) {
    const ext = filename.slice(dotIdx).toLowerCase();
    return EXT_TO_MIME[ext] ?? lower;
  }
  return lower;
}

export function mimeToExtension(mime: string): string {
  const normalized = normalizeImageMime(mime);
  return MIME_TO_EXT[normalized] ?? 'bin';
}

export function validateImageFileMeta(
  name: string,
  rawMime: string,
  size: number,
): Result<{ mime: string; ext: string }, 'invalid_type' | 'empty' | 'too_large'> {
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, error: 'empty' };
  }
  if (size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'too_large' };
  }
  const mime = normalizeImageMime(rawMime, name);
  if (!UPLOAD_MIME_SET.has(mime)) {
    return { ok: false, error: 'invalid_type' };
  }
  return { ok: true, value: { mime, ext: mimeToExtension(mime) } };
}

export function buildDataUri(mime: string, base64: string): string {
  const normalized = normalizeImageMime(mime) || 'image/png';
  return `data:${normalized};base64,${base64}`;
}

export function calculateBase64EncodedLength(binaryBytes: number): number {
  if (!Number.isFinite(binaryBytes) || binaryBytes <= 0) return 0;
  return Math.ceil(binaryBytes / 3) * 4;
}

export function getWarningLevel(dataUriBytes: number): WarningLevel {
  if (dataUriBytes > CRITICAL_BYTES_THRESHOLD) return 'critical';
  if (dataUriBytes > WARN_BYTES_THRESHOLD) return 'warn';
  return 'ok';
}

export function computePayloadStats(
  binaryBytes: number,
  rawBase64: string,
  dataUri: string,
  originalBytes?: number,
): PayloadStats {
  const safeBinary = Math.max(0, Math.round(binaryBytes));
  const base64Bytes = rawBase64.length;
  const dataUriBytes = dataUri.length;
  const headerBytes = Math.max(0, dataUriBytes - base64Bytes);
  const overheadBytes = dataUriBytes - safeBinary;
  const base64OverheadRatio = safeBinary > 0 ? (base64Bytes - safeBinary) / safeBinary : 0;
  const dataUriOverheadRatio = safeBinary > 0 ? (dataUriBytes - safeBinary) / safeBinary : 0;

  const hasOriginal =
    originalBytes !== undefined && Number.isFinite(originalBytes) && originalBytes > 0;
  const savingsBytes = hasOriginal ? Math.round(originalBytes) - safeBinary : 0;
  const savingsRatio = hasOriginal ? (originalBytes - safeBinary) / originalBytes : 0;

  return {
    binaryBytes: safeBinary,
    base64Bytes,
    dataUriBytes,
    headerBytes,
    overheadBytes,
    base64OverheadRatio,
    dataUriOverheadRatio,
    savingsBytes,
    savingsRatio,
    warningLevel: getWarningLevel(dataUriBytes),
  };
}

export function calculateOptimizedDimensions(
  srcWidth: number,
  srcHeight: number,
  maxDim: number,
): { width: number; height: number; scaled: boolean } {
  const safeW = Math.max(1, Math.round(Number.isFinite(srcWidth) ? srcWidth : 1));
  const safeH = Math.max(1, Math.round(Number.isFinite(srcHeight) ? srcHeight : 1));
  const clampedMax = Math.max(
    MIN_OPTIMIZE_DIM,
    Math.min(MAX_OPTIMIZE_DIM, Math.round(Number.isFinite(maxDim) ? maxDim : MAX_OPTIMIZE_DIM)),
  );

  const longest = Math.max(safeW, safeH);
  if (longest <= clampedMax) {
    return { width: safeW, height: safeH, scaled: false };
  }

  const scale = clampedMax / longest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
    scaled: true,
  };
}

export function resolveOptimizeMime(choice: OptimizeFormat, originalMime: string): string {
  if (choice === 'original') {
    return normalizeImageMime(originalMime) || 'image/png';
  }
  return choice;
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function escapeJsString(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('"', '\\"')
    .replaceAll('\r', '\\r')
    .replaceAll('\n', '\\n')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029');
}

export function escapeMarkdownAlt(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('[', '\\[').replaceAll(']', '\\]');
}

export function buildSnippet(tab: SnippetTab, input: SnippetInput): string {
  const alt = input.altText.trim() || 'Inline image';
  const hasDims = input.width > 0 && input.height > 0;

  if (tab === 'datauri') {
    return input.dataUri;
  }
  if (tab === 'raw') {
    return input.rawBase64;
  }
  if (tab === 'html') {
    const dimAttrs = hasDims ? ` width="${Math.round(input.width)}" height="${Math.round(input.height)}"` : '';
    return `<img src="${escapeHtmlAttr(input.dataUri)}" alt="${escapeHtmlAttr(alt)}"${dimAttrs} />`;
  }
  if (tab === 'css') {
    return `.asset {\n  background-image: url("${input.dataUri}");\n  background-size: contain;\n  background-repeat: no-repeat;\n}`;
  }
  if (tab === 'markdown') {
    return `![${escapeMarkdownAlt(alt)}](${input.dataUri})`;
  }

  const mode: ReactOutputMode = input.reactMode ?? 'jsx';
  if (mode === 'json') {
    return JSON.stringify(
      {
        mime: input.mime,
        width: Math.round(input.width),
        height: Math.round(input.height),
        bytes: Math.round(input.binaryBytes),
        alt,
        dataUri: input.dataUri,
      },
      null,
      2,
    );
  }

  const jsxDims = hasDims
    ? ` width={${Math.round(input.width)}} height={${Math.round(input.height)}}`
    : '';
  return `<img src="${escapeJsString(input.dataUri)}" alt="${escapeJsString(alt)}"${jsxDims} />`;
}

export function formatHeaderHex(bytes: Uint8Array, count = 16): string {
  const limit = Math.min(bytes.length, Math.max(0, count));
  const parts: string[] = [];
  for (let i = 0; i < limit; i += 1) {
    parts.push(bytes[i].toString(16).toUpperCase().padStart(2, '0'));
  }
  return parts.join(' ');
}

export function detectMagicMime(bytes: Uint8Array): string {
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
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return 'image/gif';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'image/bmp';
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x00 &&
    bytes[1] === 0x00 &&
    bytes[2] === 0x01 &&
    bytes[3] === 0x00
  ) {
    return 'image/x-icon';
  }
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70 &&
    bytes[8] === 0x61 &&
    bytes[9] === 0x76 &&
    bytes[10] === 0x69 &&
    (bytes[11] === 0x66 || bytes[11] === 0x73)
  ) {
    return 'image/avif';
  }

  // Inspect initial ASCII/UTF-8 bytes for SVG XML header
  const probeLen = Math.min(bytes.length, 256);
  let text = '';
  for (let i = 0; i < probeLen; i += 1) {
    const b = bytes[i];
    if (b === 0) break;
    text += String.fromCharCode(b);
  }
  const trimmed = text.trimStart().toLowerCase();
  if (trimmed.startsWith('<svg') || (trimmed.startsWith('<?xml') && trimmed.includes('<svg'))) {
    return 'image/svg+xml';
  }
  return 'unknown';
}

export function decodeImageDataUri(rawInput: string): Result<DecodedDataUri, DecodeError> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }
  if (trimmed.length > MAX_DECODE_INPUT_CHARS) {
    return { ok: false, error: 'too_large' };
  }
  if (!trimmed.toLowerCase().startsWith('data:')) {
    return { ok: false, error: 'invalid_format' };
  }

  const commaIndex = trimmed.indexOf(',');
  if (commaIndex === -1) {
    return { ok: false, error: 'invalid_format' };
  }

  const header = trimmed.slice(0, commaIndex);
  const metaBody = header.slice(5);
  const parts = metaBody.split(';').map((part) => part.trim().toLowerCase());
  const rawMime = parts[0] || '';
  const mime = normalizeImageMime(rawMime);

  if (!DECODABLE_MIME_SET.has(mime)) {
    return { ok: false, error: 'unsupported_mime' };
  }

  const hasBase64Flag = parts.slice(1).includes('base64');
  if (!hasBase64Flag) {
    return { ok: false, error: 'missing_base64_flag' };
  }

  const payloadRaw = trimmed.slice(commaIndex + 1);
  const decoded = base64ToBytes(payloadRaw);
  if (!decoded.ok) {
    return { ok: false, error: 'invalid_base64' };
  }

  const cleanBase64 = payloadRaw.replace(/[\r\n\t ]+/g, '');
  const bytes = decoded.value;
  const detectedMime = detectMagicMime(bytes);
  const mimeMatches = detectedMime === 'unknown' || detectedMime === mime;

  return {
    ok: true,
    value: {
      header,
      mime,
      detectedMime,
      mimeMatches,
      base64: cleanBase64,
      bytes,
      byteLength: bytes.length,
      base64Length: cleanBase64.length,
      normalizedDataUri: buildDataUri(mime, cleanBase64),
      headerHex: formatHeaderHex(bytes, 16),
      suggestedFilename: buildDownloadFilename('decoded-image', mimeToExtension(mime)),
    },
  };
}

export function formatByteSize(bytes: number): string {
  const safe = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  if (safe < 1024) {
    return `${Math.round(safe)} B`;
  }
  if (safe < 1024 * 1024) {
    return `${(safe / 1024).toFixed(2)} KB`;
  }
  return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildDownloadFilename(sourceName: string, ext: string): string {
  const baseWithNoPath = sourceName.split(/[\\/]/).pop() ?? 'image';
  const dotIdx = baseWithNoPath.lastIndexOf('.');
  const rawBase = dotIdx > 0 ? baseWithNoPath.slice(0, dotIdx) : baseWithNoPath;
  const cleanBase =
    rawBase
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^[-_]+|[-_]+$/g, '') || 'image';
  const cleanExt = ext.replace(/^\.+/, '').toLowerCase() || 'bin';
  return `${cleanBase}.${cleanExt}`;
}

export function truncateForPreview(
  text: string,
  limit = PREVIEW_TEXT_LIMIT,
): { text: string; truncated: boolean; totalChars: number } {
  if (text.length <= limit) {
    return { text, truncated: false, totalChars: text.length };
  }
  return {
    text: text.slice(0, limit),
    truncated: true,
    totalChars: text.length,
  };
}
