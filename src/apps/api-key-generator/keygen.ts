import { formatNumber } from '../../lib/i18n/format.ts';
import type { LocaleId } from '../../lib/i18n/locales.ts';

export type KeyFormat = 'nanoid' | 'api-key' | 'hex' | 'base64url' | 'custom';
export type ApiKeyEncoding = 'base64url' | 'base62' | 'hex';
export type GetBytesFn = (length: number) => Uint8Array;

export type KeyGenOptions = {
  format: KeyFormat;
  encoding?: ApiKeyEncoding;
  length?: number;
  bytes?: number;
  count?: number;
  prefix?: string;
  customAlphabet?: string;
};

export type KeyGenErrorCode =
  | 'invalid-format'
  | 'invalid-encoding'
  | 'invalid-length'
  | 'invalid-bytes'
  | 'invalid-count'
  | 'invalid-prefix'
  | 'invalid-alphabet'
  | 'rng-unavailable'
  | 'rng-failed';

export type CollisionEstimate = {
  mantissa: number;
  exponent: number;
  log10: number;
  formatted: string;
};

export type KeyGenSuccess = {
  ok: true;
  keys: string[];
  format: KeyFormat;
  encoding: ApiKeyEncoding | null;
  prefix: string;
  alphabetSize: number;
  secretLength: number;
  bytesUsed: number | null;
  entropyBits: number;
  collision1Pct: CollisionEstimate;
  dedupedAlphabet: string | null;
  removedDuplicates: number;
};

export type KeyGenFailure = {
  ok: false;
  error: KeyGenErrorCode;
};

export type KeyGenResult = KeyGenSuccess | KeyGenFailure;

export const NANOID_ALPHABET =
  '_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const BASE62_ALPHABET =
  '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export const HEX_ALPHABET = '0123456789abcdef';

export const DEFAULT_NANOID_LENGTH = 21;
export const DEFAULT_CUSTOM_LENGTH = 24;
export const DEFAULT_BYTES = 32;
export const DEFAULT_COUNT = 5;
export const DEFAULT_PREFIX = 'sk_live_';

export const MIN_LENGTH = 4;
export const MAX_LENGTH = 256;
export const MIN_BYTES = 8;
export const MAX_BYTES = 128;
export const MIN_COUNT = 1;
export const MAX_COUNT = 50;
export const MAX_PREFIX_LENGTH = 64;
export const MIN_ALPHABET_SIZE = 2;
export const MAX_ALPHABET_SIZE = 256;

const VALID_FORMATS: ReadonlySet<string> = new Set<KeyFormat>([
  'nanoid',
  'api-key',
  'hex',
  'base64url',
  'custom',
]);

const VALID_ENCODINGS: ReadonlySet<string> = new Set<ApiKeyEncoding>([
  'base64url',
  'base62',
  'hex',
]);

const BASE64URL_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const MAX_REJECTION_ROUNDS = 1000;
const INVALID_PREFIX_PATTERN = /[\s\x00-\x1f\x7f]/;
const LOG2_62 = Math.log2(62);
const LOG10_2 = Math.log10(2);
const HALF_LOG2_002 = 0.5 * Math.log2(0.02);

export function getDefaultCryptoBytes(length: number): Uint8Array {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('rng-unavailable');
  }
  const bytes = new Uint8Array(length);
  // Web Crypto limits getRandomValues to 65,536 bytes per call.
  const maxChunk = 65536;
  for (let offset = 0; offset < length; offset += maxChunk) {
    const slice = bytes.subarray(offset, Math.min(offset + maxChunk, length));
    cryptoObj.getRandomValues(slice);
  }
  return bytes;
}

export function dedupeAlphabet(raw: string): {
  chars: string[];
  text: string;
  removedCount: number;
} {
  const inputChars = Array.from(raw);
  const seen = new Set<string>();
  const chars: string[] = [];
  for (const ch of inputChars) {
    if (!seen.has(ch)) {
      seen.add(ch);
      chars.push(ch);
    }
  }
  return {
    chars,
    text: chars.join(''),
    removedCount: inputChars.length - chars.length,
  };
}

export function validatePrefix(prefix: string): { ok: true; value: string } | KeyGenFailure {
  if (prefix.length > MAX_PREFIX_LENGTH) {
    return { ok: false, error: 'invalid-prefix' };
  }
  if (INVALID_PREFIX_PATTERN.test(prefix)) {
    return { ok: false, error: 'invalid-prefix' };
  }
  return { ok: true, value: prefix };
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i]!.toString(16).padStart(2, '0');
  }
  return out;
}

export function encodeBase64Url(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i]!;
    const hasB1 = i + 1 < len;
    const hasB2 = i + 2 < len;
    const b1 = hasB1 ? bytes[i + 1]! : 0;
    const b2 = hasB2 ? bytes[i + 2]! : 0;

    out += BASE64URL_CHARS[b0 >> 2]!;
    out += BASE64URL_CHARS[((b0 & 0x03) << 4) | (b1 >> 4)]!;
    if (hasB1) {
      out += BASE64URL_CHARS[((b1 & 0x0f) << 2) | (b2 >> 6)]!;
    }
    if (hasB2) {
      out += BASE64URL_CHARS[b2 & 0x3f]!;
    }
  }
  return out;
}

export function sampleFromAlphabet(
  alphabet: readonly string[],
  length: number,
  getBytes: GetBytesFn = getDefaultCryptoBytes,
): { ok: true; value: string } | KeyGenFailure {
  const size = alphabet.length;
  if (size < MIN_ALPHABET_SIZE || size > MAX_ALPHABET_SIZE) {
    return { ok: false, error: 'invalid-alphabet' };
  }
  if (!Number.isInteger(length) || length < 1) {
    return { ok: false, error: 'invalid-length' };
  }

  // Largest multiple of `size` <= 256 so every index [0, size - 1] has equal probability.
  const limit = 256 - (256 % size);
  const chars: string[] = [];
  let rounds = 0;

  while (chars.length < length) {
    if (rounds >= MAX_REJECTION_ROUNDS) {
      return { ok: false, error: 'rng-failed' };
    }
    rounds++;

    const remaining = length - chars.length;
    let bytes: Uint8Array;
    try {
      bytes = getBytes(remaining);
    } catch (err) {
      if (err instanceof Error && err.message === 'rng-unavailable') {
        return { ok: false, error: 'rng-unavailable' };
      }
      return { ok: false, error: 'rng-failed' };
    }

    if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
      return { ok: false, error: 'rng-failed' };
    }

    for (let i = 0; i < bytes.length && chars.length < length; i++) {
      const byte = bytes[i]!;
      if (byte < limit) {
        chars.push(alphabet[byte % size]!);
      }
    }
  }

  return { ok: true, value: chars.join('') };
}

function drawRandomBytes(
  count: number,
  getBytes: GetBytesFn,
): { ok: true; bytes: Uint8Array } | KeyGenFailure {
  let bytes: Uint8Array;
  try {
    bytes = getBytes(count);
  } catch (err) {
    if (err instanceof Error && err.message === 'rng-unavailable') {
      return { ok: false, error: 'rng-unavailable' };
    }
    return { ok: false, error: 'rng-failed' };
  }
  if (!(bytes instanceof Uint8Array) || bytes.length !== count) {
    return { ok: false, error: 'rng-failed' };
  }
  return { ok: true, bytes };
}

/**
 * Estimate the number of generated keys required for a 1% collision probability
 * using the birthday bound: sqrt(2 * 2^H * 0.01).
 * Computed in log2/log10 space to avoid IEEE-754 overflow for H >= 1024.
 */
export function estimateCollision1Pct(entropyBits: number): CollisionEstimate {
  if (!Number.isFinite(entropyBits) || entropyBits <= 0) {
    return { mantissa: 0, exponent: 0, log10: 0, formatted: '0' };
  }
  const log2N = entropyBits / 2 + HALF_LOG2_002;
  const log10N = log2N * LOG10_2;
  let exponent = Math.floor(log10N);
  let mantissa = Math.pow(10, log10N - exponent);
  if (mantissa >= 9.995) {
    mantissa = 1;
    exponent += 1;
  }
  const roundedMantissa = Number(mantissa.toFixed(2));
  const formatted =
    exponent >= 6
      ? `${roundedMantissa.toFixed(2)} × 10^${exponent}`
      : Math.round(Math.pow(10, log10N)).toLocaleString('en-US');

  return {
    mantissa: roundedMantissa,
    exponent,
    log10: log10N,
    formatted,
  };
}

/**
 * The threshold as the page shows it, with the locale's separators: an en-US "1,265" reads as
 * one point something where the comma is the decimal mark.
 */
export function formatCollision(estimate: CollisionEstimate, lang: LocaleId): string {
  if (estimate.mantissa === 0) return formatNumber(lang, 0);
  if (estimate.exponent >= 6) {
    const mantissa = formatNumber(lang, estimate.mantissa, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${mantissa} × 10^${estimate.exponent}`;
  }
  return formatNumber(lang, Math.round(Math.pow(10, estimate.log10)));
}

export function base62LengthForBytes(bytes: number): number {
  return Math.ceil((bytes * 8) / LOG2_62);
}

const NANOID_CHARS = Array.from(NANOID_ALPHABET);
const BASE62_CHARS = Array.from(BASE62_ALPHABET);

export function generateKeys(
  options: KeyGenOptions,
  getBytes: GetBytesFn = getDefaultCryptoBytes,
): KeyGenResult {
  const { format } = options;
  if (!VALID_FORMATS.has(format)) {
    return { ok: false, error: 'invalid-format' };
  }

  const count = options.count ?? DEFAULT_COUNT;
  if (!Number.isInteger(count) || count < MIN_COUNT || count > MAX_COUNT) {
    return { ok: false, error: 'invalid-count' };
  }

  if (format === 'nanoid') {
    const length = options.length ?? DEFAULT_NANOID_LENGTH;
    if (!Number.isInteger(length) || length < MIN_LENGTH || length > MAX_LENGTH) {
      return { ok: false, error: 'invalid-length' };
    }
    const keys: string[] = [];
    for (let i = 0; i < count; i++) {
      const sample = sampleFromAlphabet(NANOID_CHARS, length, getBytes);
      if (!sample.ok) return sample;
      keys.push(sample.value);
    }
    const entropyBits = length * Math.log2(NANOID_CHARS.length);
    return {
      ok: true,
      keys,
      format,
      encoding: null,
      prefix: '',
      alphabetSize: NANOID_CHARS.length,
      secretLength: length,
      bytesUsed: null,
      entropyBits,
      collision1Pct: estimateCollision1Pct(entropyBits),
      dedupedAlphabet: null,
      removedDuplicates: 0,
    };
  }

  if (format === 'hex') {
    const bytes = options.bytes ?? DEFAULT_BYTES;
    if (!Number.isInteger(bytes) || bytes < MIN_BYTES || bytes > MAX_BYTES) {
      return { ok: false, error: 'invalid-bytes' };
    }
    const keys: string[] = [];
    for (let i = 0; i < count; i++) {
      const drawn = drawRandomBytes(bytes, getBytes);
      if (!drawn.ok) return drawn;
      keys.push(bytesToHex(drawn.bytes));
    }
    const entropyBits = bytes * 8;
    return {
      ok: true,
      keys,
      format,
      encoding: 'hex',
      prefix: '',
      alphabetSize: 16,
      secretLength: bytes * 2,
      bytesUsed: bytes,
      entropyBits,
      collision1Pct: estimateCollision1Pct(entropyBits),
      dedupedAlphabet: null,
      removedDuplicates: 0,
    };
  }

  if (format === 'base64url') {
    const bytes = options.bytes ?? DEFAULT_BYTES;
    if (!Number.isInteger(bytes) || bytes < MIN_BYTES || bytes > MAX_BYTES) {
      return { ok: false, error: 'invalid-bytes' };
    }
    const keys: string[] = [];
    for (let i = 0; i < count; i++) {
      const drawn = drawRandomBytes(bytes, getBytes);
      if (!drawn.ok) return drawn;
      keys.push(encodeBase64Url(drawn.bytes));
    }
    const entropyBits = bytes * 8;
    const secretLength = Math.ceil((bytes * 4) / 3);
    return {
      ok: true,
      keys,
      format,
      encoding: 'base64url',
      prefix: '',
      alphabetSize: 64,
      secretLength,
      bytesUsed: bytes,
      entropyBits,
      collision1Pct: estimateCollision1Pct(entropyBits),
      dedupedAlphabet: null,
      removedDuplicates: 0,
    };
  }

  if (format === 'api-key') {
    const encoding: ApiKeyEncoding = options.encoding ?? 'base64url';
    if (!VALID_ENCODINGS.has(encoding)) {
      return { ok: false, error: 'invalid-encoding' };
    }
    const bytes = options.bytes ?? DEFAULT_BYTES;
    if (!Number.isInteger(bytes) || bytes < MIN_BYTES || bytes > MAX_BYTES) {
      return { ok: false, error: 'invalid-bytes' };
    }
    const prefixCheck = validatePrefix(options.prefix ?? '');
    if (!prefixCheck.ok) return prefixCheck;
    const prefix = prefixCheck.value;

    const keys: string[] = [];
    let alphabetSize: number;
    let secretLength: number;
    let entropyBits: number;

    if (encoding === 'base62') {
      secretLength = base62LengthForBytes(bytes);
      alphabetSize = BASE62_CHARS.length;
      entropyBits = secretLength * LOG2_62;
      for (let i = 0; i < count; i++) {
        const sample = sampleFromAlphabet(BASE62_CHARS, secretLength, getBytes);
        if (!sample.ok) return sample;
        keys.push(prefix + sample.value);
      }
    } else if (encoding === 'hex') {
      alphabetSize = 16;
      secretLength = bytes * 2;
      entropyBits = bytes * 8;
      for (let i = 0; i < count; i++) {
        const drawn = drawRandomBytes(bytes, getBytes);
        if (!drawn.ok) return drawn;
        keys.push(prefix + bytesToHex(drawn.bytes));
      }
    } else {
      alphabetSize = 64;
      secretLength = Math.ceil((bytes * 4) / 3);
      entropyBits = bytes * 8;
      for (let i = 0; i < count; i++) {
        const drawn = drawRandomBytes(bytes, getBytes);
        if (!drawn.ok) return drawn;
        keys.push(prefix + encodeBase64Url(drawn.bytes));
      }
    }

    return {
      ok: true,
      keys,
      format,
      encoding,
      prefix,
      alphabetSize,
      secretLength,
      bytesUsed: encoding === 'base62' ? null : bytes,
      entropyBits,
      collision1Pct: estimateCollision1Pct(entropyBits),
      dedupedAlphabet: null,
      removedDuplicates: 0,
    };
  }

  // format === 'custom'
  const length = options.length ?? DEFAULT_CUSTOM_LENGTH;
  if (!Number.isInteger(length) || length < MIN_LENGTH || length > MAX_LENGTH) {
    return { ok: false, error: 'invalid-length' };
  }
  // Keys are listed one per line, so a pasted line break must not become a key character.
  const rawAlphabet = (options.customAlphabet ?? '').replace(/[\r\n]/g, '');
  const deduped = dedupeAlphabet(rawAlphabet);
  if (
    deduped.chars.length < MIN_ALPHABET_SIZE ||
    deduped.chars.length > MAX_ALPHABET_SIZE
  ) {
    return { ok: false, error: 'invalid-alphabet' };
  }

  const keys: string[] = [];
  for (let i = 0; i < count; i++) {
    const sample = sampleFromAlphabet(deduped.chars, length, getBytes);
    if (!sample.ok) return sample;
    keys.push(sample.value);
  }
  const entropyBits = length * Math.log2(deduped.chars.length);
  return {
    ok: true,
    keys,
    format,
    encoding: null,
    prefix: '',
    alphabetSize: deduped.chars.length,
    secretLength: length,
    bytesUsed: null,
    entropyBits,
    collision1Pct: estimateCollision1Pct(entropyBits),
    dedupedAlphabet: deduped.text,
    removedDuplicates: deduped.removedCount,
  };
}
