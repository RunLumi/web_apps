export type Base64Variant = 'standard' | 'url';

export type WrapMode = 'none' | 'pem64' | 'mime76';

export type EncodeErrorCode = 'limit';

export type DecodeErrorCode =
  | 'limit'
  | 'invalid-char'
  | 'mixed-alphabet'
  | 'invalid-length'
  | 'invalid-padding'
  | 'invalid-non-canonical'
  | 'invalid-utf8';

export type EncodeOptions = {
  variant?: Base64Variant;
  stripPadding?: boolean;
  wrap?: WrapMode;
};

export type DecodeOptions = {
  variant?: Base64Variant;
  ignoreWhitespace?: boolean;
  strict?: boolean;
};

export type EncodeResult =
  | {
      ok: true;
      value: string;
      inputBytes: number;
      outputBytes: number;
      overheadRatio: number;
    }
  | { ok: false; error: EncodeErrorCode };

export type DecodeBytesResult =
  | {
      ok: true;
      bytes: Uint8Array;
      inputBytes: number;
      outputBytes: number;
      overheadRatio: number;
    }
  | { ok: false; error: DecodeErrorCode };

export type DecodeTextResult =
  | {
      ok: true;
      text: string;
      bytes: Uint8Array;
      inputBytes: number;
      outputBytes: number;
      overheadRatio: number;
    }
  | { ok: false; error: DecodeErrorCode };

export type SniffedKind =
  | 'png'
  | 'jpeg'
  | 'gif'
  | 'webp'
  | 'pdf'
  | 'zip'
  | 'gzip'
  | 'unknown';

export type SniffedFileType = {
  kind: SniffedKind;
  mime: string;
  extension: string;
  label: string;
};

export const MAX_TEXT_BYTES = 1_000_000;
export const MAX_FILE_BYTES = 10_000_000;
export const MAX_BASE64_CHARS = 14_000_000;
export const DEFAULT_SAMPLE_TEXT = 'Hello, RunLumi! 🚀';
export const DEFAULT_SAMPLE_BASE64 = 'SGVsbG8sIFJ1bkx1bWkhIPCfmoA=';

const STANDARD_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const STANDARD_LOOKUP = buildLookup(STANDARD_ALPHABET);
const URL_LOOKUP = buildLookup(URL_ALPHABET);

const utf8Encoder = new TextEncoder();
const utf8DecoderFatal = new TextDecoder('utf-8', { fatal: true });

function buildLookup(alphabet: string): Int16Array {
  const table = new Int16Array(128);
  table.fill(-1);
  for (let i = 0; i < alphabet.length; i += 1) {
    table[alphabet.charCodeAt(i)] = i;
  }
  return table;
}

export function wrapBase64(raw: string, wrap: WrapMode = 'none'): string {
  if (wrap === 'none' || raw.length === 0) return raw;
  const width = wrap === 'pem64' ? 64 : 76;
  if (raw.length <= width) return raw;
  const lines: string[] = [];
  for (let i = 0; i < raw.length; i += width) {
    lines.push(raw.slice(i, i + width));
  }
  return lines.join('\n');
}

function computeChangeRatio(inputBytes: number, outputBytes: number): number {
  if (inputBytes <= 0) return 0;
  return (outputBytes - inputBytes) / inputBytes;
}

export function encodeBytes(bytes: Uint8Array, options: EncodeOptions = {}): EncodeResult {
  const variant: Base64Variant = options.variant ?? 'standard';
  const stripPadding: boolean = options.stripPadding ?? false;
  const wrap: WrapMode = options.wrap ?? 'none';

  if (bytes.length > MAX_FILE_BYTES) {
    return { ok: false, error: 'limit' };
  }

  const inputBytes = bytes.length;
  if (inputBytes === 0) {
    return {
      ok: true,
      value: '',
      inputBytes: 0,
      outputBytes: 0,
      overheadRatio: 0,
    };
  }

  const alphabet = variant === 'url' ? URL_ALPHABET : STANDARD_ALPHABET;
  const fullChunks = Math.floor(inputBytes / 3);
  const remainder = inputBytes % 3;
  const parts: string[] = new Array(fullChunks * 4 + (remainder > 0 ? 4 : 0));

  let outIdx = 0;
  let inIdx = 0;

  for (let i = 0; i < fullChunks; i += 1) {
    const b0 = bytes[inIdx];
    const b1 = bytes[inIdx + 1];
    const b2 = bytes[inIdx + 2];
    const triple = (b0 << 16) | (b1 << 8) | b2;
    parts[outIdx] = alphabet[(triple >> 18) & 0x3f];
    parts[outIdx + 1] = alphabet[(triple >> 12) & 0x3f];
    parts[outIdx + 2] = alphabet[(triple >> 6) & 0x3f];
    parts[outIdx + 3] = alphabet[triple & 0x3f];
    inIdx += 3;
    outIdx += 4;
  }

  if (remainder === 1) {
    const b0 = bytes[inIdx];
    parts[outIdx] = alphabet[(b0 >> 2) & 0x3f];
    parts[outIdx + 1] = alphabet[(b0 << 4) & 0x3f];
    outIdx += 2;
    if (!stripPadding) {
      parts[outIdx] = '=';
      parts[outIdx + 1] = '=';
      outIdx += 2;
    }
  } else if (remainder === 2) {
    const b0 = bytes[inIdx];
    const b1 = bytes[inIdx + 1];
    const pair = (b0 << 8) | b1;
    parts[outIdx] = alphabet[(pair >> 10) & 0x3f];
    parts[outIdx + 1] = alphabet[(pair >> 4) & 0x3f];
    parts[outIdx + 2] = alphabet[(pair << 2) & 0x3f];
    outIdx += 3;
    if (!stripPadding) {
      parts[outIdx] = '=';
      outIdx += 1;
    }
  }

  parts.length = outIdx;
  const wrapped = wrapBase64(parts.join(''), wrap);
  const outputBytes = wrapped.length;

  return {
    ok: true,
    value: wrapped,
    inputBytes,
    outputBytes,
    overheadRatio: computeChangeRatio(inputBytes, outputBytes),
  };
}

export function encodeText(text: string, options: EncodeOptions = {}): EncodeResult {
  const bytes = utf8Encoder.encode(text);
  if (bytes.length > MAX_TEXT_BYTES) {
    return { ok: false, error: 'limit' };
  }
  return encodeBytes(bytes, options);
}

export function decodeToBytes(input: string, options: DecodeOptions = {}): DecodeBytesResult {
  const variant: Base64Variant = options.variant ?? 'standard';
  const ignoreWhitespace: boolean = options.ignoreWhitespace ?? true;
  const strict: boolean = options.strict ?? true;

  if (input.length > MAX_BASE64_CHARS) {
    return { ok: false, error: 'limit' };
  }

  const inputBytes = utf8Encoder.encode(input).length;
  const cleaned = ignoreWhitespace ? input.replace(/\s+/g, '') : input;

  if (cleaned.length === 0) {
    return {
      ok: true,
      bytes: new Uint8Array(0),
      inputBytes,
      outputBytes: 0,
      overheadRatio: 0,
    };
  }

  const lookup = variant === 'url' ? URL_LOOKUP : STANDARD_LOOKUP;
  const otherPlus = variant === 'url' ? 43 : 45; // '+' vs '-'
  const otherSlash = variant === 'url' ? 47 : 95; // '/' vs '_'

  // First pass: validate alphabet, mixed-alphabet chars, and padding placement.
  let firstPadIndex = -1;
  for (let i = 0; i < cleaned.length; i += 1) {
    const code = cleaned.charCodeAt(i);
    if (code === 61) {
      // '='
      if (firstPadIndex === -1) {
        firstPadIndex = i;
      }
      continue;
    }
    if (firstPadIndex !== -1) {
      return { ok: false, error: 'invalid-padding' };
    }
    if (code === otherPlus || code === otherSlash) {
      return { ok: false, error: 'mixed-alphabet' };
    }
    if (code >= 128 || lookup[code] === -1) {
      return { ok: false, error: 'invalid-char' };
    }
  }

  const padCount = firstPadIndex === -1 ? 0 : cleaned.length - firstPadIndex;
  const dataLen = cleaned.length - padCount;

  if (padCount > 2) {
    return { ok: false, error: 'invalid-padding' };
  }

  if (padCount > 0 && cleaned.length % 4 !== 0) {
    return { ok: false, error: 'invalid-padding' };
  }

  if (strict && variant === 'standard' && cleaned.length % 4 !== 0) {
    return { ok: false, error: 'invalid-length' };
  }

  const remainder = dataLen % 4;
  if (remainder === 1) {
    return { ok: false, error: 'invalid-length' };
  }

  if (padCount === 1 && remainder !== 3) {
    return { ok: false, error: 'invalid-padding' };
  }
  if (padCount === 2 && remainder !== 2) {
    return { ok: false, error: 'invalid-padding' };
  }

  const fullQuads = Math.floor(dataLen / 4);
  const tailBytes = remainder === 0 ? 0 : remainder - 1;
  const outputLength = fullQuads * 3 + tailBytes;
  const bytes = new Uint8Array(outputLength);

  let inIdx = 0;
  let outIdx = 0;

  for (let i = 0; i < fullQuads; i += 1) {
    const v0 = lookup[cleaned.charCodeAt(inIdx)];
    const v1 = lookup[cleaned.charCodeAt(inIdx + 1)];
    const v2 = lookup[cleaned.charCodeAt(inIdx + 2)];
    const v3 = lookup[cleaned.charCodeAt(inIdx + 3)];
    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    bytes[outIdx] = (triple >> 16) & 0xff;
    bytes[outIdx + 1] = (triple >> 8) & 0xff;
    bytes[outIdx + 2] = triple & 0xff;
    inIdx += 4;
    outIdx += 3;
  }

  if (remainder === 2) {
    const v0 = lookup[cleaned.charCodeAt(inIdx)];
    const v1 = lookup[cleaned.charCodeAt(inIdx + 1)];
    if (strict && (v1 & 0x0f) !== 0) {
      return { ok: false, error: 'invalid-non-canonical' };
    }
    bytes[outIdx] = ((v0 << 2) | (v1 >> 4)) & 0xff;
  } else if (remainder === 3) {
    const v0 = lookup[cleaned.charCodeAt(inIdx)];
    const v1 = lookup[cleaned.charCodeAt(inIdx + 1)];
    const v2 = lookup[cleaned.charCodeAt(inIdx + 2)];
    if (strict && (v2 & 0x03) !== 0) {
      return { ok: false, error: 'invalid-non-canonical' };
    }
    const triple = (v0 << 12) | (v1 << 6) | v2;
    bytes[outIdx] = (triple >> 10) & 0xff;
    bytes[outIdx + 1] = (triple >> 2) & 0xff;
  }

  return {
    ok: true,
    bytes,
    inputBytes,
    outputBytes: bytes.length,
    overheadRatio: computeChangeRatio(inputBytes, bytes.length),
  };
}

export function decodeToText(input: string, options: DecodeOptions = {}): DecodeTextResult {
  const res = decodeToBytes(input, options);
  if (!res.ok) return res;
  try {
    const text = utf8DecoderFatal.decode(res.bytes);
    return {
      ok: true,
      text,
      bytes: res.bytes,
      inputBytes: res.inputBytes,
      outputBytes: res.outputBytes,
      overheadRatio: res.overheadRatio,
    };
  } catch {
    return { ok: false, error: 'invalid-utf8' };
  }
}

export function sniffFileType(bytes: Uint8Array): SniffedFileType {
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
    return { kind: 'png', mime: 'image/png', extension: 'png', label: 'PNG' };
  }

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { kind: 'jpeg', mime: 'image/jpeg', extension: 'jpg', label: 'JPEG' };
  }

  // GIF: GIF87a or GIF89a
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return { kind: 'gif', mime: 'image/gif', extension: 'gif', label: 'GIF' };
  }

  // WebP: RIFF....WEBP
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
    return { kind: 'webp', mime: 'image/webp', extension: 'webp', label: 'WebP' };
  }

  // PDF: %PDF-
  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return { kind: 'pdf', mime: 'application/pdf', extension: 'pdf', label: 'PDF' };
  }

  // ZIP: PK\x03\x04, PK\x05\x06, or PK\x07\x08
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) ||
      (bytes[2] === 0x05 && bytes[3] === 0x06) ||
      (bytes[2] === 0x07 && bytes[3] === 0x08))
  ) {
    return { kind: 'zip', mime: 'application/zip', extension: 'zip', label: 'ZIP' };
  }

  // GZIP: 1F 8B
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    return { kind: 'gzip', mime: 'application/gzip', extension: 'gz', label: 'GZIP' };
  }

  return { kind: 'unknown', mime: 'application/octet-stream', extension: 'bin', label: 'BIN' };
}

export function formatHexDump(
  bytes: Uint8Array,
  options: { maxBytes?: number; bytesPerRow?: number } = {},
): string {
  const maxBytes: number = options.maxBytes ?? 256;
  const bytesPerRow: number = options.bytesPerRow ?? 16;
  if (bytes.length === 0 || maxBytes <= 0 || bytesPerRow <= 0) return '';

  const limit = Math.min(bytes.length, maxBytes);
  const lines: string[] = [];

  for (let offset = 0; offset < limit; offset += bytesPerRow) {
    const end = Math.min(offset + bytesPerRow, limit);
    const hexParts: string[] = [];
    const asciiParts: string[] = [];

    for (let i = 0; i < bytesPerRow; i += 1) {
      if (offset + i < end) {
        const byte = bytes[offset + i];
        hexParts.push(byte.toString(16).padStart(2, '0'));
        asciiParts.push(byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : '.');
      } else {
        hexParts.push('  ');
      }
      if (i === 7 && bytesPerRow === 16) {
        hexParts.push('');
      }
    }

    const addr = offset.toString(16).padStart(8, '0');
    lines.push(`${addr}  ${hexParts.join(' ')}  |${asciiParts.join('')}|`);
  }

  return lines.join('\n');
}
