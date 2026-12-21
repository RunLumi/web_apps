/**
 * Pure RFC 9562 UUID (v4 / v7) & ULID bulk generator, formatter,
 * converter (lossless 128-bit UUID <-> ULID), and bit-level inspector.
 *
 * Zero React, DOM, storage, or network imports so Node 24 runs unit tests directly.
 */

export type IdKind = 'uuidv4' | 'uuidv7' | 'ulid';
export type LetterCase = 'lower' | 'upper';
export type WrapperMode = 'none' | 'braces' | 'urn' | 'single' | 'double';
export type OutputFormat = 'lines' | 'csv' | 'json' | 'sql' | 'custom';
export type TimestampMode = 'now' | 'custom';

export type RngFn = (length: number) => Uint8Array;

export const MIN_BULK_COUNT = 1;
export const MAX_BULK_COUNT = 5000;
export const DEFAULT_BULK_COUNT = 10;
export const MAX_AFFIX_LENGTH = 64;
export const MAX_SEPARATOR_LENGTH = 16;

export const MAX_UNIX_MS_48BIT = 0xffff_ffff_ffff; // 281,474,976,710,655 (10889-08-02T05:31:50.655Z)
export const NIL_UUID = '00000000-0000-0000-0000-000000000000';
export const MAX_UUID = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
export const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Offset between Gregorian epoch (1582-10-15T00:00:00Z) and Unix epoch (1970-01-01T00:00:00Z) in 100ns ticks. */
const GREGORIAN_TO_UNIX_100NS = 122192928000000000n;
const MASK_80BIT = (1n << 80n) - 1n;

const CROCKFORD_DECODE_MAP: Readonly<Record<string, number>> = buildCrockfordDecodeMap();

function buildCrockfordDecodeMap(): Record<string, number> {
  const map: Record<string, number> = {};
  for (let i = 0; i < CROCKFORD_ALPHABET.length; i += 1) {
    const ch = CROCKFORD_ALPHABET[i];
    map[ch] = i;
    map[ch.toLowerCase()] = i;
  }
  // Crockford Base32 visual ambiguity aliases
  map.I = 1;
  map.i = 1;
  map.L = 1;
  map.l = 1;
  map.O = 0;
  map.o = 0;
  return map;
}

export function defaultRng(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  const c = globalThis.crypto;
  if (!c || typeof c.getRandomValues !== 'function') {
    throw new Error('Web Crypto API (crypto.getRandomValues) is unavailable.');
  }
  c.getRandomValues(bytes);
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(clean) || clean.length % 2 !== 0) {
    throw new Error('Invalid hexadecimal string.');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToBinary(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(2).padStart(8, '0');
  }
  return out;
}

export function bytesToUuid(bytes: Uint8Array): string {
  if (bytes.length !== 16) {
    throw new Error('UUID requires exactly 16 bytes.');
  }
  const h = bytesToHex(bytes);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

export function bytesToUlid(bytes: Uint8Array): string {
  if (bytes.length !== 16) {
    throw new Error('ULID requires exactly 16 bytes.');
  }
  let value = 0n;
  for (let i = 0; i < 16; i += 1) {
    value = (value << 8n) | BigInt(bytes[i]);
  }
  const chars = new Array<string>(26);
  for (let i = 25; i >= 0; i -= 1) {
    chars[i] = CROCKFORD_ALPHABET[Number(value & 31n)];
    value >>= 5n;
  }
  return chars.join('');
}

export function normalizeUuidInput(raw: string): string | null {
  let s = raw.trim();
  if (!s) return null;
  if (s.toLowerCase().startsWith('urn:uuid:')) {
    s = s.slice(9);
  } else if (s.startsWith('{') && s.endsWith('}')) {
    s = s.slice(1, -1);
  } else if (s.startsWith('(') && s.endsWith(')')) {
    s = s.slice(1, -1);
  }
  const lower = s.toLowerCase();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(lower)) {
    return lower;
  }
  if (/^[0-9a-f]{32}$/.test(lower)) {
    return `${lower.slice(0, 8)}-${lower.slice(8, 12)}-${lower.slice(12, 16)}-${lower.slice(16, 20)}-${lower.slice(20, 32)}`;
  }
  return null;
}

export function uuidToBytes(raw: string): Uint8Array {
  const normalized = normalizeUuidInput(raw);
  if (!normalized) {
    throw new Error('Invalid UUID format.');
  }
  return hexToBytes(normalized.replaceAll('-', ''));
}

export function isValidUlid(raw: string): boolean {
  let s = raw.trim();
  if (s.toLowerCase().startsWith('urn:ulid:')) {
    s = s.slice(9);
  }
  if (s.length !== 26) return false;
  for (let i = 0; i < 26; i += 1) {
    if (CROCKFORD_DECODE_MAP[s[i]] === undefined) return false;
  }
  // Top 2 bits of the 130-bit Base32 representation must be zero for 128-bit values.
  return CROCKFORD_DECODE_MAP[s[0]] <= 7;
}

export function ulidToBytes(raw: string): Uint8Array {
  let s = raw.trim();
  if (s.toLowerCase().startsWith('urn:ulid:')) {
    s = s.slice(9);
  }
  if (s.length !== 26) {
    throw new Error('ULID must be exactly 26 Crockford Base32 characters.');
  }
  let value = 0n;
  for (let i = 0; i < 26; i += 1) {
    const digit = CROCKFORD_DECODE_MAP[s[i]];
    if (digit === undefined) {
      throw new Error(`Invalid Crockford Base32 character: ${s[i]}`);
    }
    if (i === 0 && digit > 7) {
      throw new Error('ULID overflows 128 bits (first character must be 0–7).');
    }
    value = (value << 5n) | BigInt(digit);
  }
  const out = new Uint8Array(16);
  for (let i = 15; i >= 0; i -= 1) {
    out[i] = Number(value & 0xffn);
    value >>= 8n;
  }
  return out;
}

/** Losslessly convert any UUID (128-bit) into its 26-char Crockford Base32 ULID representation. */
export function uuidToUlid(raw: string): string {
  return bytesToUlid(uuidToBytes(raw));
}

/** Losslessly convert any 26-char ULID (128-bit) into its canonical lowercase hyphenated UUID representation. */
export function ulidToUuid(raw: string): string {
  return bytesToUuid(ulidToBytes(raw));
}

function writeTimestamp48(bytes: Uint8Array, timestampMs: number): void {
  if (!Number.isInteger(timestampMs) || timestampMs < 0 || timestampMs > MAX_UNIX_MS_48BIT) {
    throw new Error('Timestamp must be an integer between 0 and 281474976710655 ms.');
  }
  let ts = BigInt(timestampMs);
  for (let i = 5; i >= 0; i -= 1) {
    bytes[i] = Number(ts & 0xffn);
    ts >>= 8n;
  }
}

function readUint48(bytes: Uint8Array, offset = 0): number {
  let ts = 0n;
  for (let i = 0; i < 6; i += 1) {
    ts = (ts << 8n) | BigInt(bytes[offset + i]);
  }
  return Number(ts);
}

function readBigUint80(bytes: Uint8Array, offset = 6): bigint {
  let v = 0n;
  for (let i = 0; i < 10; i += 1) {
    v = (v << 8n) | BigInt(bytes[offset + i]);
  }
  return v;
}

function writeBigUint80(bytes: Uint8Array, value: bigint, offset = 6): void {
  let v = value & MASK_80BIT;
  for (let i = 9; i >= 0; i -= 1) {
    bytes[offset + i] = Number(v & 0xffn);
    v >>= 8n;
  }
}

export type GenerateOptions = {
  kind: IdKind;
  count: number;
  timestampMs?: number;
  monotonic?: boolean;
  sortOutput?: boolean;
  rng?: RngFn;
};

export type GeneratedItem = {
  value: string;
  timestampMs: number | null;
};

export type GenerationResult = {
  kind: IdKind;
  items: GeneratedItem[];
  baseTimestampMs: number | null;
  finalTimestampMs: number | null;
  timestampOverflows: number;
  isStrictlySorted: boolean;
};

export type ValidationErrorKey =
  | 'errCountInvalid'
  | 'errTimestampInvalid'
  | 'errPrefixTooLong'
  | 'errSuffixTooLong'
  | 'errSeparatorTooLong';

export function validateGenerateParams(
  count: number,
  kind: IdKind,
  timestampMode: TimestampMode,
  customTimestampMs: number | null,
): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];
  if (!Number.isInteger(count) || count < MIN_BULK_COUNT || count > MAX_BULK_COUNT) {
    errors.push('errCountInvalid');
  }
  if (kind !== 'uuidv4' && timestampMode === 'custom') {
    if (
      customTimestampMs === null ||
      !Number.isFinite(customTimestampMs) ||
      !Number.isInteger(customTimestampMs) ||
      customTimestampMs < 0 ||
      customTimestampMs > MAX_UNIX_MS_48BIT
    ) {
      errors.push('errTimestampInvalid');
    }
  }
  return errors;
}

export function generateUuidV4Bytes(rng: RngFn = defaultRng): Uint8Array {
  const raw = rng(16);
  const bytes = new Uint8Array(raw);
  if (bytes.length !== 16) {
    throw new Error('RNG must return 16 bytes for UUID v4.');
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // Version 4 (0100)
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // Variant 10xx (RFC 9562)
  return bytes;
}

export function generateUuidV4(rng: RngFn = defaultRng): string {
  return bytesToUuid(generateUuidV4Bytes(rng));
}

export function generateUuidV7Bytes(
  timestampMs: number,
  rng: RngFn = defaultRng,
  randAOverride?: number,
): Uint8Array {
  const raw = rng(10);
  if (raw.length !== 10) {
    throw new Error('RNG must return 10 bytes for UUID v7.');
  }
  const bytes = new Uint8Array(16);
  writeTimestamp48(bytes, timestampMs);

  const randA =
    randAOverride !== undefined
      ? randAOverride & 0x0fff
      : ((raw[0] << 8) | raw[1]) & 0x0fff;

  bytes[6] = 0x70 | ((randA >> 8) & 0x0f); // Version 7 (0111) + high 4 bits of rand_a
  bytes[7] = randA & 0xff; // low 8 bits of rand_a
  bytes[8] = (raw[2] & 0x3f) | 0x80; // Variant 10xx + 6 bits of rand_b
  for (let i = 3; i < 10; i += 1) {
    bytes[6 + i] = raw[i];
  }
  return bytes;
}

export function generateUuidV7(timestampMs: number = Date.now(), rng: RngFn = defaultRng): string {
  return bytesToUuid(generateUuidV7Bytes(timestampMs, rng));
}

export function generateUlidBytes(
  timestampMs: number,
  rng: RngFn = defaultRng,
  random80Override?: bigint,
): Uint8Array {
  const bytes = new Uint8Array(16);
  writeTimestamp48(bytes, timestampMs);
  if (random80Override !== undefined) {
    writeBigUint80(bytes, random80Override, 6);
  } else {
    const raw = rng(10);
    if (raw.length !== 10) {
      throw new Error('RNG must return 10 bytes for ULID.');
    }
    for (let i = 0; i < 10; i += 1) {
      bytes[6 + i] = raw[i];
    }
  }
  return bytes;
}

export function generateUlid(timestampMs: number = Date.now(), rng: RngFn = defaultRng): string {
  return bytesToUlid(generateUlidBytes(timestampMs, rng));
}

export function generateBatch(options: GenerateOptions): GenerationResult {
  const {
    kind,
    count,
    monotonic = true,
    sortOutput = false,
    rng = defaultRng,
  } = options;

  if (!Number.isInteger(count) || count < MIN_BULK_COUNT || count > MAX_BULK_COUNT) {
    throw new Error(`Count must be an integer between ${MIN_BULK_COUNT} and ${MAX_BULK_COUNT}.`);
  }

  const baseTs = options.timestampMs !== undefined ? Math.trunc(options.timestampMs) : Date.now();
  if (kind !== 'uuidv4' && (baseTs < 0 || baseTs > MAX_UNIX_MS_48BIT || !Number.isFinite(baseTs))) {
    throw new Error('Timestamp must be between 0 and 281474976710655 ms.');
  }

  const items: GeneratedItem[] = [];
  let currentTs = baseTs;
  let timestampOverflows = 0;

  if (kind === 'uuidv4') {
    for (let i = 0; i < count; i += 1) {
      items.push({ value: generateUuidV4(rng), timestampMs: null });
    }
    if (sortOutput) {
      items.sort((a, b) => (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
    }
  } else if (kind === 'uuidv7') {
    let randA = 0;
    for (let i = 0; i < count; i += 1) {
      if (monotonic) {
        if (i === 0) {
          const seed = rng(2);
          if (seed.length !== 2) {
            throw new Error('RNG must return 2 bytes for UUID v7 monotonic seed.');
          }
          // RFC 9562 Section 6.2 Method 1: clear MSB when seeding multi-ID batch for rollover headroom.
          randA = count > 1 ? ((seed[0] << 8) | seed[1]) & 0x07ff : ((seed[0] << 8) | seed[1]) & 0x0fff;
        } else {
          randA += 1;
          if (randA > 0x0fff) {
            if (currentTs >= MAX_UNIX_MS_48BIT) {
              throw new Error('UUID v7 timestamp overflowed 48-bit maximum.');
            }
            currentTs += 1;
            timestampOverflows += 1;
            const seed = rng(2);
            if (seed.length !== 2) {
              throw new Error('RNG must return 2 bytes for UUID v7 monotonic seed.');
            }
            randA = ((seed[0] << 8) | seed[1]) & 0x07ff;
          }
        }
        items.push({
          value: bytesToUuid(generateUuidV7Bytes(currentTs, rng, randA)),
          timestampMs: currentTs,
        });
      } else {
        items.push({
          value: generateUuidV7(currentTs, rng),
          timestampMs: currentTs,
        });
      }
    }
    if (sortOutput && !monotonic) {
      items.sort((a, b) => (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
    }
  } else {
    let rand80 = 0n;
    for (let i = 0; i < count; i += 1) {
      if (monotonic) {
        if (i === 0) {
          const seed = rng(10);
          if (seed.length !== 10) {
            throw new Error('RNG must return 10 bytes for ULID monotonic seed.');
          }
          rand80 = readBigUint80(seed, 0);
        } else {
          rand80 += 1n;
          if (rand80 > MASK_80BIT) {
            if (currentTs >= MAX_UNIX_MS_48BIT) {
              throw new Error('ULID timestamp overflowed 48-bit maximum.');
            }
            currentTs += 1;
            timestampOverflows += 1;
            rand80 = 0n;
          }
        }
        items.push({
          value: bytesToUlid(generateUlidBytes(currentTs, rng, rand80)),
          timestampMs: currentTs,
        });
      } else {
        items.push({
          value: generateUlid(currentTs, rng),
          timestampMs: currentTs,
        });
      }
    }
    if (sortOutput && !monotonic) {
      items.sort((a, b) => (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
    }
  }

  let isStrictlySorted = true;
  for (let i = 1; i < items.length; i += 1) {
    if (items[i].value <= items[i - 1].value) {
      isStrictlySorted = false;
      break;
    }
  }

  return {
    kind,
    items,
    baseTimestampMs: kind === 'uuidv4' ? null : baseTs,
    finalTimestampMs: kind === 'uuidv4' ? null : currentTs,
    timestampOverflows,
    isStrictlySorted,
  };
}

export type FormatOptions = {
  kind: IdKind;
  letterCase: LetterCase;
  stripHyphens: boolean;
  wrapper: WrapperMode;
  prefix: string;
  suffix: string;
  outputFormat: OutputFormat;
  customSeparator: string;
};

export const DEFAULT_FORMAT_OPTIONS: FormatOptions = {
  kind: 'uuidv7',
  letterCase: 'lower',
  stripHyphens: false,
  wrapper: 'none',
  prefix: '',
  suffix: '',
  outputFormat: 'lines',
  customSeparator: ', ',
};

export function unescapeSeparator(raw: string): string {
  return raw
    .replaceAll('\\n', '\n')
    .replaceAll('\\r', '\r')
    .replaceAll('\\t', '\t');
}

export function transformSingleId(value: string, options: FormatOptions, forSql = false): string {
  let core = value;
  if (options.stripHyphens) {
    core = core.replaceAll('-', '');
  }
  core = options.letterCase === 'upper' ? core.toUpperCase() : core.toLowerCase();

  let wrapped = core;
  switch (options.wrapper) {
    case 'braces':
      wrapped = `{${core}}`;
      break;
    case 'urn':
      wrapped = options.kind === 'ulid' ? `urn:ulid:${core}` : `urn:uuid:${core}`;
      break;
    case 'single':
      wrapped = forSql ? core : `'${core}'`;
      break;
    case 'double':
      wrapped = `"${core}"`;
      break;
    default:
      break;
  }

  return `${options.prefix}${wrapped}${options.suffix}`;
}

function escapeCsvCell(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n') || value.includes('\r')) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

function escapeSqlLiteral(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

export function formatIdentifiers(values: readonly string[], options: FormatOptions): string {
  if (values.length === 0) return '';

  const isSql = options.outputFormat === 'sql';
  const transformed = values.map((v) => transformSingleId(v, options, isSql));

  switch (options.outputFormat) {
    case 'lines':
      return transformed.join('\n');
    case 'csv':
      return ['id', ...transformed.map(escapeCsvCell)].join('\n');
    case 'json':
      return JSON.stringify(transformed, null, 2);
    case 'sql': {
      const rows = transformed.map((v) => `  (${escapeSqlLiteral(v)})`).join(',\n');
      return `VALUES\n${rows};`;
    }
    case 'custom':
      return transformed.join(unescapeSeparator(options.customSeparator));
  }
}

export function getExportFileMeta(format: OutputFormat, kind: IdKind): {
  filename: string;
  mimeType: string;
} {
  const base = `${kind}-batch`;
  switch (format) {
    case 'json':
      return { filename: `${base}.json`, mimeType: 'application/json' };
    case 'csv':
      return { filename: `${base}.csv`, mimeType: 'text/csv' };
    case 'sql':
      return { filename: `${base}.sql`, mimeType: 'application/sql' };
    default:
      return { filename: `${base}.txt`, mimeType: 'text/plain' };
  }
}

/** Parse a UTC datetime-local string (`YYYY-MM-DDTHH:mm:ss` or with `.sss`) into Unix ms. */
export function parseUtcDateTimeInput(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  // Treat naive ISO inputs explicitly as UTC so behavior never drifts by browser timezone.
  const hasZone = /[zZ]$|[+-]\d{2}:\d{2}$/.test(s);
  const candidate = hasZone ? s : `${s}Z`;
  const parsed = Date.parse(candidate);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > MAX_UNIX_MS_48BIT) {
    return null;
  }
  return parsed;
}

/** Format Unix ms into UTC input value `YYYY-MM-DDTHH:mm:ss.SSS`. */
export function formatUtcDateTimeInput(ms: number): string {
  const clamped = Math.max(0, Math.min(MAX_UNIX_MS_48BIT, Math.trunc(ms)));
  return new Date(clamped).toISOString().slice(0, 23);
}

export type BitSegment = {
  key: string;
  labelKey: string;
  bitStart: number;
  bitEnd: number;
  bitCount: number;
  hex: string;
  binary: string;
  color: string;
};

export type InspectorExtraField = {
  labelKey: string;
  value: string;
  mono?: boolean;
};

export type InspectionSuccess = {
  valid: true;
  input: string;
  detectedFormat: 'uuid' | 'ulid';
  canonicalUuid: string;
  canonicalUlid: string;
  compactHex: string;
  bytes: Uint8Array;
  binaryString: string;
  isNil: boolean;
  isMax: boolean;
  version: number | null;
  versionLabelKey: string;
  variantKey: string;
  variantBits: string;
  timestampMs: number | null;
  timestampIso: string | null;
  relativeOffsetMs: number | null;
  extraFields: InspectorExtraField[];
  segments: BitSegment[];
};

export type InspectionFailure = {
  valid: false;
  input: string;
  errorKey: 'errInspectEmpty' | 'errInspectInvalid';
};

export type InspectionResult = InspectionSuccess | InspectionFailure;

function sliceBitsBinary(binary128: string, start: number, end: number): string {
  return binary128.slice(start, end);
}

function binaryToHex(bin: string): string {
  const padLen = Math.ceil(bin.length / 4) * 4;
  const padded = bin.padStart(padLen, '0');
  let out = '';
  for (let i = 0; i < padded.length; i += 4) {
    out += Number.parseInt(padded.slice(i, i + 4), 2).toString(16);
  }
  return out;
}

function makeSegment(
  key: string,
  labelKey: string,
  bitStart: number,
  bitEnd: number,
  binary128: string,
  color: string,
): BitSegment {
  const binary = sliceBitsBinary(binary128, bitStart, bitEnd);
  return {
    key,
    labelKey,
    bitStart,
    bitEnd,
    bitCount: bitEnd - bitStart,
    hex: binaryToHex(binary),
    binary,
    color,
  };
}

function detectVariant(variantByte: number): { variantKey: string; variantBits: string } {
  if ((variantByte & 0x80) === 0) {
    return { variantKey: 'variantNcs', variantBits: '0xxx' };
  }
  if ((variantByte & 0xc0) === 0x80) {
    return { variantKey: 'variantRfc', variantBits: '10xx' };
  }
  if ((variantByte & 0xe0) === 0xc0) {
    return { variantKey: 'variantMs', variantBits: '110x' };
  }
  return { variantKey: 'variantFuture', variantBits: '111x' };
}

function versionToLabelKey(version: number, isNil: boolean, isMax: boolean): string {
  if (isNil) return 'verNil';
  if (isMax) return 'verMax';
  switch (version) {
    case 1:
      return 'verV1';
    case 2:
      return 'verV2';
    case 3:
      return 'verV3';
    case 4:
      return 'verV4';
    case 5:
      return 'verV5';
    case 6:
      return 'verV6';
    case 7:
      return 'verV7';
    case 8:
      return 'verV8';
    default:
      return 'verUnknown';
  }
}

function gregorian100nsToUnixMs(ticks: bigint): number | null {
  const unix100ns = ticks - GREGORIAN_TO_UNIX_100NS;
  const unixMsBig = unix100ns / 10000n;
  const unixMs = Number(unixMsBig);
  if (!Number.isFinite(unixMs)) return null;
  const d = new Date(unixMs);
  if (Number.isNaN(d.getTime())) return null;
  return unixMs;
}

export function inspectIdentifier(raw: string, nowMs: number = Date.now()): InspectionResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, input: raw, errorKey: 'errInspectEmpty' };
  }

  let detectedFormat: 'uuid' | 'ulid';
  let bytes: Uint8Array;

  const normalizedUuid = normalizeUuidInput(trimmed);
  if (normalizedUuid) {
    detectedFormat = 'uuid';
    bytes = hexToBytes(normalizedUuid.replaceAll('-', ''));
  } else if (isValidUlid(trimmed)) {
    detectedFormat = 'ulid';
    bytes = ulidToBytes(trimmed);
  } else {
    return { valid: false, input: raw, errorKey: 'errInspectInvalid' };
  }

  const canonicalUuid = bytesToUuid(bytes);
  const canonicalUlid = bytesToUlid(bytes);
  const compactHex = bytesToHex(bytes);
  const binaryString = bytesToBinary(bytes);
  const isNil = canonicalUuid === NIL_UUID;
  const isMax = canonicalUuid === MAX_UUID;

  const versionNibble = (bytes[6] >> 4) & 0x0f;
  const { variantKey, variantBits } = detectVariant(bytes[8]);

  let timestampMs: number | null = null;
  const extraFields: InspectorExtraField[] = [];
  let segments: BitSegment[];
  let version: number | null = versionNibble;
  let versionLabelKey = versionToLabelKey(versionNibble, isNil, isMax);

  if (detectedFormat === 'ulid') {
    version = null;
    versionLabelKey = 'verUlid';
    timestampMs = readUint48(bytes, 0);
    const tsChars = canonicalUlid.slice(0, 10);
    const randChars = canonicalUlid.slice(10, 26);
    const randHex = compactHex.slice(12);
    extraFields.push(
      { labelKey: 'fieldUlidTsChars', value: tsChars, mono: true },
      { labelKey: 'fieldUlidRandChars', value: randChars, mono: true },
      { labelKey: 'fieldUlidRandHex', value: `0x${randHex}`, mono: true },
    );
    segments = [
      makeSegment('ulid-ts', 'segTimestamp48', 0, 48, binaryString, '#2563eb'),
      makeSegment('ulid-rand', 'segRandom80', 48, 128, binaryString, '#16a34a'),
    ];
  } else if (isNil || isMax) {
    version = isNil ? 0 : 15;
    segments = [
      makeSegment(
        'special-all',
        isNil ? 'segNilAllZero' : 'segMaxAllOne',
        0,
        128,
        binaryString,
        isNil ? '#64748b' : '#f59e0b',
      ),
    ];
  } else if (versionNibble === 7) {
    timestampMs = readUint48(bytes, 0);
    const randA = ((bytes[6] & 0x0f) << 8) | bytes[7];
    const randBBin = binaryString.slice(66, 128);
    const randBHex = binaryToHex(randBBin);
    extraFields.push(
      {
        labelKey: 'fieldRandA',
        value: `0x${randA.toString(16).padStart(3, '0')} (${randA})`,
        mono: true,
      },
      { labelKey: 'fieldRandB', value: `0x${randBHex}`, mono: true },
    );
    segments = [
      makeSegment('v7-ts', 'segTimestamp48', 0, 48, binaryString, '#2563eb'),
      makeSegment('v7-ver', 'segVersion4', 48, 52, binaryString, '#8b5cf6'),
      makeSegment('v7-randa', 'segRandA12', 52, 64, binaryString, '#0ea5e9'),
      makeSegment('v7-var', 'segVariant2', 64, 66, binaryString, '#ef4444'),
      makeSegment('v7-randb', 'segRandB62', 66, 128, binaryString, '#16a34a'),
    ];
  } else if (versionNibble === 1) {
    const tLow = BigInt(`0x${compactHex.slice(0, 8)}`);
    const tMid = BigInt(`0x${compactHex.slice(8, 12)}`);
    const tHi = BigInt(`0x${compactHex.slice(13, 16)}`);
    const ticks = (tHi << 48n) | (tMid << 32n) | tLow;
    timestampMs = gregorian100nsToUnixMs(ticks);
    const clockSeq = ((bytes[8] & 0x3f) << 8) | bytes[9];
    const nodeHex = compactHex.slice(20, 32);
    const isMulticast = (bytes[10] & 0x01) === 1;
    extraFields.push(
      {
        labelKey: 'fieldClockSeq',
        value: `0x${clockSeq.toString(16).padStart(4, '0')} (${clockSeq})`,
        mono: true,
      },
      {
        labelKey: 'fieldNode',
        value: `${nodeHex.match(/.{2}/g)?.join(':') ?? nodeHex}`,
        mono: true,
      },
      {
        labelKey: 'fieldNodeType',
        value: isMulticast ? 'nodeMulticast' : 'nodeUnicast',
      },
    );
    segments = [
      makeSegment('v1-low', 'segTimeLow32', 0, 32, binaryString, '#2563eb'),
      makeSegment('v1-mid', 'segTimeMid16', 32, 48, binaryString, '#0ea5e9'),
      makeSegment('v1-ver', 'segVersion4', 48, 52, binaryString, '#8b5cf6'),
      makeSegment('v1-hi', 'segTimeHigh12', 52, 64, binaryString, '#06b6d4'),
      makeSegment('v1-var', 'segVariant2', 64, 66, binaryString, '#ef4444'),
      makeSegment('v1-clk', 'segClockSeq14', 66, 80, binaryString, '#f59e0b'),
      makeSegment('v1-node', 'segNode48', 80, 128, binaryString, '#16a34a'),
    ];
  } else if (versionNibble === 6) {
    const tHi = BigInt(`0x${compactHex.slice(0, 8)}`);
    const tMid = BigInt(`0x${compactHex.slice(8, 12)}`);
    const tLow = BigInt(`0x${compactHex.slice(13, 16)}`);
    const ticks = (tHi << 28n) | (tMid << 12n) | tLow;
    timestampMs = gregorian100nsToUnixMs(ticks);
    const clockSeq = ((bytes[8] & 0x3f) << 8) | bytes[9];
    const nodeHex = compactHex.slice(20, 32);
    const isMulticast = (bytes[10] & 0x01) === 1;
    extraFields.push(
      {
        labelKey: 'fieldClockSeq',
        value: `0x${clockSeq.toString(16).padStart(4, '0')} (${clockSeq})`,
        mono: true,
      },
      {
        labelKey: 'fieldNode',
        value: `${nodeHex.match(/.{2}/g)?.join(':') ?? nodeHex}`,
        mono: true,
      },
      {
        labelKey: 'fieldNodeType',
        value: isMulticast ? 'nodeMulticast' : 'nodeUnicast',
      },
    );
    segments = [
      makeSegment('v6-hi', 'segTimeHigh32', 0, 32, binaryString, '#2563eb'),
      makeSegment('v6-mid', 'segTimeMid16', 32, 48, binaryString, '#0ea5e9'),
      makeSegment('v6-ver', 'segVersion4', 48, 52, binaryString, '#8b5cf6'),
      makeSegment('v6-low', 'segTimeLow12', 52, 64, binaryString, '#06b6d4'),
      makeSegment('v6-var', 'segVariant2', 64, 66, binaryString, '#ef4444'),
      makeSegment('v6-clk', 'segClockSeq14', 66, 80, binaryString, '#f59e0b'),
      makeSegment('v6-node', 'segNode48', 80, 128, binaryString, '#16a34a'),
    ];
  } else if (versionNibble === 8) {
    const customA = ((bytes[6] & 0x0f) << 8) | bytes[7];
    const customBBin = binaryString.slice(66, 128);
    extraFields.push(
      { labelKey: 'fieldCustomA', value: `0x${customA.toString(16).padStart(3, '0')}`, mono: true },
      { labelKey: 'fieldCustomB', value: `0x${binaryToHex(customBBin)}`, mono: true },
    );
    segments = [
      makeSegment('v8-ca', 'segCustomA48', 0, 48, binaryString, '#2563eb'),
      makeSegment('v8-ver', 'segVersion4', 48, 52, binaryString, '#8b5cf6'),
      makeSegment('v8-cb', 'segCustomB12', 52, 64, binaryString, '#0ea5e9'),
      makeSegment('v8-var', 'segVariant2', 64, 66, binaryString, '#ef4444'),
      makeSegment('v8-cc', 'segCustomC62', 66, 128, binaryString, '#16a34a'),
    ];
  } else {
    // v2, v3, v4, v5, or unknown version
    const entropyLabel =
      versionNibble === 4 ? 'segRandom122' : versionNibble === 3 || versionNibble === 5 ? 'segHashBits' : 'segPayload';
    if (versionNibble === 4) {
      extraFields.push({ labelKey: 'fieldEntropyBits', value: '122' });
    } else if (versionNibble === 3) {
      extraFields.push({ labelKey: 'fieldHashAlgo', value: 'MD5 (122-bit truncated)' });
    } else if (versionNibble === 5) {
      extraFields.push({ labelKey: 'fieldHashAlgo', value: 'SHA-1 (122-bit truncated)' });
    }
    segments = [
      makeSegment('vg-a', entropyLabel, 0, 48, binaryString, '#2563eb'),
      makeSegment('vg-ver', 'segVersion4', 48, 52, binaryString, '#8b5cf6'),
      makeSegment('vg-b', entropyLabel, 52, 64, binaryString, '#0ea5e9'),
      makeSegment('vg-var', 'segVariant2', 64, 66, binaryString, '#ef4444'),
      makeSegment('vg-c', entropyLabel, 66, 128, binaryString, '#16a34a'),
    ];
  }

  let timestampIso: string | null = null;
  let relativeOffsetMs: number | null = null;
  if (timestampMs !== null) {
    const d = new Date(timestampMs);
    if (!Number.isNaN(d.getTime())) {
      timestampIso = d.toISOString();
      relativeOffsetMs = timestampMs - nowMs;
    }
  }

  return {
    valid: true,
    input: raw,
    detectedFormat,
    canonicalUuid,
    canonicalUlid,
    compactHex,
    bytes,
    binaryString,
    isNil,
    isMax,
    version,
    versionLabelKey,
    variantKey,
    variantBits,
    timestampMs,
    timestampIso,
    relativeOffsetMs,
    extraFields,
    segments,
  };
}
