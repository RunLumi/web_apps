/**
 * Pure TypeScript authenticated encryption & envelope codec using the standard Web Crypto API.
 * Zero DOM/React imports so unit tests run identically in Node 20+ and modern browsers.
 *
 * Binary Envelope Format (compact, versioned, self-describing):
 *   Offset  Size   Field
 *   ------  ----   -----
 *   0       4 B    Magic bytes: "LUMI" (0x4C 0x55 0x4D 0x49)
 *   4       1 B    Format version: 0x01
 *   5       1 B    PBKDF2 iteration preset ID (1 = 100k, 2 = 250k, 3 = 600k)
 *   6       16 B   Random CSPRNG salt (128-bit)
 *   22      12 B   Random CSPRNG IV / nonce (96-bit)
 *   34      N B    AES-256-GCM ciphertext + 16-byte authentication tag (128-bit)
 */

export const ENVELOPE_MAGIC = [0x4c, 0x55, 0x4d, 0x49] as const;
export const ENVELOPE_VERSION = 1;
export const SALT_BYTES = 16;
export const IV_BYTES = 12;
export const TAG_BYTES = 16;
export const HEADER_BYTES = ENVELOPE_MAGIC.length + 1 + 1 + SALT_BYTES + IV_BYTES; // 34 bytes
export const OVERHEAD_BYTES = HEADER_BYTES + TAG_BYTES; // 50 bytes

export const MAX_PLAINTEXT_BYTES = 65_536; // 64 KiB UTF-8
export const MAX_PASSPHRASE_LENGTH = 512;
export const MAX_ENVELOPE_BYTES = OVERHEAD_BYTES + MAX_PLAINTEXT_BYTES;
export const MAX_INPUT_CHARS = 160_000;

export const HASH_PARAM = 'enc';
export const ALGORITHM_NAME = 'AES-256-GCM';
export const KDF_NAME = 'PBKDF2-HMAC-SHA256';
export const JSON_ALGORITHM = 'A256GCM';
export const JSON_KDF = 'PBKDF2-SHA256';

export type IterationId = 1 | 2 | 3;

export interface IterationPreset {
  id: IterationId;
  iterations: number;
}

export const ITERATION_PRESETS: readonly IterationPreset[] = [
  { id: 1, iterations: 100_000 },
  { id: 2, iterations: 250_000 },
  { id: 3, iterations: 600_000 },
] as const;

export const DEFAULT_ITERATION_ID: IterationId = 3;

export type CryptoErrorCode =
  | 'crypto-unavailable'
  | 'empty-plaintext'
  | 'plaintext-too-large'
  | 'empty-passphrase'
  | 'passphrase-too-long'
  | 'empty-payload'
  | 'payload-too-large'
  | 'invalid-base64url'
  | 'invalid-json'
  | 'invalid-envelope'
  | 'invalid-magic'
  | 'unsupported-version'
  | 'unsupported-iterations'
  | 'invalid-salt'
  | 'invalid-iv'
  | 'auth-failed';

export class CryptoToolError extends Error {
  readonly code: CryptoErrorCode;

  constructor(code: CryptoErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'CryptoToolError';
    this.code = code;
  }
}

export interface ParsedEnvelope {
  version: number;
  iterId: IterationId;
  iterations: number;
  salt: Uint8Array<ArrayBuffer>;
  iv: Uint8Array<ArrayBuffer>;
  ciphertextWithTag: Uint8Array<ArrayBuffer>;
  rawBytes: Uint8Array<ArrayBuffer>;
  totalBytes: number;
  headerBytes: number;
  ciphertextBytes: number;
  tagBytes: number;
  saltHex: string;
  ivHex: string;
  base64url: string;
}

export interface JsonEnvelope {
  v: number;
  alg: typeof JSON_ALGORITHM;
  kdf: typeof JSON_KDF;
  iter: number;
  salt: string;
  iv: string;
  ct: string;
}

export interface EncryptOptions {
  iterId?: IterationId;
  salt?: Uint8Array;
  iv?: Uint8Array;
}

export interface EncryptResult {
  envelope: ParsedEnvelope;
  base64url: string;
  hashFragment: string;
  json: JsonEnvelope;
  jsonText: string;
  plaintextBytes: number;
  overheadBytes: number;
}

export interface DecryptResult {
  plaintext: string;
  plaintextBytes: number;
  envelope: ParsedEnvelope;
}

export type StrengthTier = 'weak' | 'fair' | 'strong' | 'very-strong';
export type CrackTier = 'instant' | 'hours' | 'years' | 'centuries' | 'cosmic';

export interface PassphraseStrength {
  length: number;
  poolSize: number;
  poolBits: number;
  shannonBits: number;
  effectiveBits: number;
  scorePercent: number;
  tier: StrengthTier;
  crackTier: CrackTier;
}

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

export const DEMO_PLAINTEXT =
  'Launch code: AURORA-742\nMeeting: Thu 15:30 UTC (Room 4B)\nBackup recovery phrase stored offline.';
export const DEMO_PASSPHRASE = 'maple-orbit-velvet-cedar';

// Pre-encrypted with DEMO_PLAINTEXT, DEMO_PASSPHRASE, PBKDF2-SHA256 600,000 iterations (verified in unit tests).
export const DEMO_ENVELOPE_BASE64URL =
  'TFVNSQEDHZoK5VZgJmRC1G4s5z54K7cRxiKcnolkVCeGTDNnnfQQglypTU1l0jq8Fq-JFv7JFjuGQ0GCHoa_y69rvh8oMcpIWDZ_dvRYEPhG2VNgkHb3pDkYyHd2nw5kzs_n2G4kmlQs5L7eFRs24pJFkxTQHRuPuXJwverD_5LyeCSTOyFDbgYygb-4G9d1sw';

/** Copies any byte view into an owned ArrayBuffer-backed Uint8Array for strict TS 5.8 Web Crypto typing. */
export function toOwnedBytes(input: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(new ArrayBuffer(input.byteLength));
  copy.set(input);
  return copy;
}

export function utf8ByteLength(text: string): number {
  return utf8Encoder.encode(text).byteLength;
}

export function getIterationsForId(iterId: IterationId): number {
  const found = ITERATION_PRESETS.find((preset) => preset.id === iterId);
  if (!found) {
    throw new CryptoToolError('unsupported-iterations', `Unsupported iteration preset ID: ${iterId}`);
  }
  return found.iterations;
}

export function findIterationId(iterations: number): IterationId | null {
  const found = ITERATION_PRESETS.find((preset) => preset.iterations === iterations);
  return found ? found.id : null;
}

export function getWebCrypto(): Crypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle || typeof c.getRandomValues !== 'function') {
    throw new CryptoToolError('crypto-unavailable', 'Web Crypto API is unavailable in this environment.');
  }
  return c;
}

export function getRandomBytes(length: number): Uint8Array<ArrayBuffer> {
  const cryptoApi = getWebCrypto();
  const buffer = new Uint8Array(new ArrayBuffer(length));
  cryptoApi.getRandomValues(buffer);
  return buffer;
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.byteLength; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.byteLength));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const BASE64URL_RE = /^[A-Za-z0-9_-]*$/;

export function decodeBase64Url(input: string): Uint8Array<ArrayBuffer> {
  const cleaned = input.replace(/\s+/g, '');
  if (!cleaned) {
    throw new CryptoToolError('empty-payload', 'Encoded payload is empty.');
  }
  if (cleaned.length > MAX_INPUT_CHARS) {
    throw new CryptoToolError('payload-too-large', 'Encoded payload exceeds maximum supported size.');
  }
  if (!BASE64URL_RE.test(cleaned) || cleaned.length % 4 === 1) {
    throw new CryptoToolError('invalid-base64url', 'Payload is not valid base64url text.');
  }
  const padLen = (4 - (cleaned.length % 4)) % 4;
  const padded = cleaned.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new CryptoToolError('invalid-base64url', 'Failed to decode base64url payload.');
  }
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function buildShareHash(base64url: string): string {
  return `${HASH_PARAM}=${base64url}`;
}

export function extractHashPayload(rawHashOrUrl: string): string | null {
  const trimmed = rawHashOrUrl.trim();
  if (!trimmed) return null;

  let fragment = '';
  const hashIndex = trimmed.indexOf('#');
  if (hashIndex !== -1) {
    fragment = trimmed.slice(hashIndex + 1);
  } else if (trimmed.startsWith(`${HASH_PARAM}=`)) {
    fragment = trimmed;
  } else {
    return null;
  }

  const params = new URLSearchParams(fragment);
  const value = params.get(HASH_PARAM);
  if (!value) return null;
  return value.trim() || null;
}

export function packEnvelope(parts: {
  iterId: IterationId;
  salt: Uint8Array;
  iv: Uint8Array;
  ciphertextWithTag: Uint8Array;
}): Uint8Array<ArrayBuffer> {
  if (parts.salt.byteLength !== SALT_BYTES) {
    throw new CryptoToolError('invalid-salt', `Salt must be exactly ${SALT_BYTES} bytes.`);
  }
  if (parts.iv.byteLength !== IV_BYTES) {
    throw new CryptoToolError('invalid-iv', `IV must be exactly ${IV_BYTES} bytes.`);
  }
  // Validate iterId
  getIterationsForId(parts.iterId);

  const total = HEADER_BYTES + parts.ciphertextWithTag.byteLength;
  if (parts.ciphertextWithTag.byteLength < TAG_BYTES || total > MAX_ENVELOPE_BYTES) {
    throw new CryptoToolError('invalid-envelope', 'Ciphertext size is outside valid bounds.');
  }

  const buffer = new Uint8Array(new ArrayBuffer(total));
  buffer.set(ENVELOPE_MAGIC, 0);
  buffer[4] = ENVELOPE_VERSION;
  buffer[5] = parts.iterId;
  buffer.set(parts.salt, 6);
  buffer.set(parts.iv, 6 + SALT_BYTES);
  buffer.set(parts.ciphertextWithTag, HEADER_BYTES);
  return buffer;
}

export function parseEnvelope(input: Uint8Array): ParsedEnvelope {
  if (input.byteLength > MAX_ENVELOPE_BYTES) {
    throw new CryptoToolError('payload-too-large', 'Envelope exceeds maximum allowed size.');
  }
  if (input.byteLength < OVERHEAD_BYTES) {
    throw new CryptoToolError('invalid-envelope', `Envelope is shorter than ${OVERHEAD_BYTES} bytes.`);
  }

  const rawBytes = toOwnedBytes(input);

  for (let i = 0; i < ENVELOPE_MAGIC.length; i++) {
    if (rawBytes[i] !== ENVELOPE_MAGIC[i]) {
      throw new CryptoToolError('invalid-magic', 'Envelope header magic does not match.');
    }
  }

  const version = rawBytes[4];
  if (version !== ENVELOPE_VERSION) {
    throw new CryptoToolError('unsupported-version', `Unsupported envelope version: ${version}.`);
  }

  const rawIterId = rawBytes[5];
  if (rawIterId !== 1 && rawIterId !== 2 && rawIterId !== 3) {
    throw new CryptoToolError('unsupported-iterations', `Unsupported iteration preset ID: ${rawIterId}.`);
  }
  const iterId: IterationId = rawIterId;
  const iterations = getIterationsForId(iterId);

  const salt = toOwnedBytes(rawBytes.subarray(6, 6 + SALT_BYTES));
  const iv = toOwnedBytes(rawBytes.subarray(6 + SALT_BYTES, HEADER_BYTES));
  const ciphertextWithTag = toOwnedBytes(rawBytes.subarray(HEADER_BYTES));

  return {
    version,
    iterId,
    iterations,
    salt,
    iv,
    ciphertextWithTag,
    rawBytes,
    totalBytes: rawBytes.byteLength,
    headerBytes: HEADER_BYTES,
    ciphertextBytes: Math.max(0, ciphertextWithTag.byteLength - TAG_BYTES),
    tagBytes: TAG_BYTES,
    saltHex: bytesToHex(salt),
    ivHex: bytesToHex(iv),
    base64url: encodeBase64Url(rawBytes),
  };
}

export function toJsonEnvelope(envelope: ParsedEnvelope): JsonEnvelope {
  return {
    v: envelope.version,
    alg: JSON_ALGORITHM,
    kdf: JSON_KDF,
    iter: envelope.iterations,
    salt: encodeBase64Url(envelope.salt),
    iv: encodeBase64Url(envelope.iv),
    ct: encodeBase64Url(envelope.ciphertextWithTag),
  };
}

export function parseJsonEnvelope(raw: string): ParsedEnvelope {
  if (raw.length > MAX_INPUT_CHARS) {
    throw new CryptoToolError('payload-too-large', 'JSON envelope exceeds maximum supported size.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CryptoToolError('invalid-json', 'Input is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new CryptoToolError('invalid-envelope', 'JSON envelope must be an object.');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.v !== ENVELOPE_VERSION) {
    throw new CryptoToolError('unsupported-version', 'Unsupported JSON envelope version.');
  }
  if (obj.alg !== JSON_ALGORITHM || obj.kdf !== JSON_KDF) {
    throw new CryptoToolError('invalid-envelope', 'Unsupported encryption algorithm or KDF.');
  }
  if (typeof obj.iter !== 'number') {
    throw new CryptoToolError('unsupported-iterations', 'Missing or invalid iteration count.');
  }
  const iterId = findIterationId(obj.iter);
  if (!iterId) {
    throw new CryptoToolError('unsupported-iterations', `Unsupported iteration count: ${obj.iter}.`);
  }
  if (typeof obj.salt !== 'string' || typeof obj.iv !== 'string' || typeof obj.ct !== 'string') {
    throw new CryptoToolError('invalid-envelope', 'Missing salt, iv, or ct field in JSON envelope.');
  }

  const salt = decodeBase64Url(obj.salt);
  const iv = decodeBase64Url(obj.iv);
  const ciphertextWithTag = decodeBase64Url(obj.ct);

  const packed = packEnvelope({ iterId, salt, iv, ciphertextWithTag });
  return parseEnvelope(packed);
}

/**
 * Parses any supported encrypted input:
 * - Full shareable URL containing `#enc=...`
 * - Fragment string `#enc=...` or `enc=...`
 * - JSON envelope `{ "v": 1, "alg": "A256GCM", ... }`
 * - Raw base64url envelope string
 */
export function parseEnvelopeInput(raw: string): ParsedEnvelope {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new CryptoToolError('empty-payload', 'Encrypted payload is empty.');
  }
  if (trimmed.length > MAX_INPUT_CHARS) {
    throw new CryptoToolError('payload-too-large', 'Encrypted payload exceeds maximum supported size.');
  }

  if (trimmed.startsWith('{')) {
    return parseJsonEnvelope(trimmed);
  }

  const fromHash = extractHashPayload(trimmed);
  const candidate = fromHash ?? trimmed;
  const bytes = decodeBase64Url(candidate);
  return parseEnvelope(bytes);
}

export function estimateEnvelopeBytes(plaintext: string): {
  plaintextBytes: number;
  overheadBytes: number;
  totalBytes: number;
  base64urlLength: number;
} {
  const plaintextBytes = utf8ByteLength(plaintext);
  const totalBytes = plaintextBytes + OVERHEAD_BYTES;
  const base64urlLength = Math.ceil((totalBytes * 4) / 3);
  return {
    plaintextBytes,
    overheadBytes: OVERHEAD_BYTES,
    totalBytes,
    base64urlLength,
  };
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  usages: KeyUsage[],
): Promise<CryptoKey> {
  const cryptoApi = getWebCrypto();
  const passphraseBytes = toOwnedBytes(utf8Encoder.encode(passphrase));
  const saltBytes = toOwnedBytes(salt);

  const baseKey = await cryptoApi.subtle.importKey('raw', passphraseBytes, 'PBKDF2', false, [
    'deriveKey',
  ]);

  return cryptoApi.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    usages,
  );
}

export async function encryptText(
  plaintext: string,
  passphrase: string,
  options: EncryptOptions = {},
): Promise<EncryptResult> {
  if (!plaintext) {
    throw new CryptoToolError('empty-plaintext', 'Plaintext message cannot be empty.');
  }
  const plaintextBytes = toOwnedBytes(utf8Encoder.encode(plaintext));
  if (plaintextBytes.byteLength > MAX_PLAINTEXT_BYTES) {
    throw new CryptoToolError(
      'plaintext-too-large',
      `Plaintext exceeds maximum size of ${MAX_PLAINTEXT_BYTES} bytes.`,
    );
  }
  if (!passphrase) {
    throw new CryptoToolError('empty-passphrase', 'Passphrase cannot be empty.');
  }
  if (passphrase.length > MAX_PASSPHRASE_LENGTH) {
    throw new CryptoToolError(
      'passphrase-too-long',
      `Passphrase exceeds maximum length of ${MAX_PASSPHRASE_LENGTH} characters.`,
    );
  }

  const iterId: IterationId = options.iterId ?? DEFAULT_ITERATION_ID;
  const iterations = getIterationsForId(iterId);
  const salt = options.salt ? toOwnedBytes(options.salt) : getRandomBytes(SALT_BYTES);
  const iv = options.iv ? toOwnedBytes(options.iv) : getRandomBytes(IV_BYTES);

  if (salt.byteLength !== SALT_BYTES) {
    throw new CryptoToolError('invalid-salt', `Salt must be ${SALT_BYTES} bytes.`);
  }
  if (iv.byteLength !== IV_BYTES) {
    throw new CryptoToolError('invalid-iv', `IV must be ${IV_BYTES} bytes.`);
  }

  const cryptoApi = getWebCrypto();
  const key = await deriveAesKey(passphrase, salt, iterations, ['encrypt']);
  const cipherBuffer = await cryptoApi.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      tagLength: TAG_BYTES * 8,
    },
    key,
    plaintextBytes,
  );

  const ciphertextWithTag = new Uint8Array(cipherBuffer);
  const packed = packEnvelope({ iterId, salt, iv, ciphertextWithTag });
  const envelope = parseEnvelope(packed);
  const json = toJsonEnvelope(envelope);

  return {
    envelope,
    base64url: envelope.base64url,
    hashFragment: buildShareHash(envelope.base64url),
    json,
    jsonText: JSON.stringify(json, null, 2),
    plaintextBytes: plaintextBytes.byteLength,
    overheadBytes: OVERHEAD_BYTES,
  };
}

export async function decryptText(rawInput: string, passphrase: string): Promise<DecryptResult> {
  if (!passphrase) {
    throw new CryptoToolError('empty-passphrase', 'Passphrase cannot be empty.');
  }
  if (passphrase.length > MAX_PASSPHRASE_LENGTH) {
    throw new CryptoToolError(
      'passphrase-too-long',
      `Passphrase exceeds maximum length of ${MAX_PASSPHRASE_LENGTH} characters.`,
    );
  }

  const envelope = parseEnvelopeInput(rawInput);
  const cryptoApi = getWebCrypto();
  const key = await deriveAesKey(passphrase, envelope.salt, envelope.iterations, ['decrypt']);

  let plainBuffer: ArrayBuffer;
  try {
    plainBuffer = await cryptoApi.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: envelope.iv,
        tagLength: TAG_BYTES * 8,
      },
      key,
      envelope.ciphertextWithTag,
    );
  } catch {
    throw new CryptoToolError(
      'auth-failed',
      'Decryption failed: wrong passphrase or tampered ciphertext.',
    );
  }

  const plainBytes = new Uint8Array(plainBuffer);
  let plaintext: string;
  try {
    plaintext = utf8Decoder.decode(plainBytes);
  } catch {
    throw new CryptoToolError('auth-failed', 'Decrypted bytes are not valid UTF-8 text.');
  }

  return {
    plaintext,
    plaintextBytes: plainBytes.byteLength,
    envelope,
  };
}

/** Calculates Shannon entropy + character-class pool entropy with repetition penalty. */
export function estimatePassphraseEntropy(passphrase: string): PassphraseStrength {
  if (!passphrase) {
    return {
      length: 0,
      poolSize: 0,
      poolBits: 0,
      shannonBits: 0,
      effectiveBits: 0,
      scorePercent: 0,
      tier: 'weak',
      crackTier: 'instant',
    };
  }

  const length = Array.from(passphrase).length;
  let hasLower = false;
  let hasUpper = false;
  let hasDigit = false;
  let hasSpaceOrDash = false;
  let hasSymbol = false;
  let hasUnicode = false;

  const freq = new Map<string, number>();
  for (const ch of passphrase) {
    freq.set(ch, (freq.get(ch) ?? 0) + 1);
    const code = ch.codePointAt(0) ?? 0;
    if (ch >= 'a' && ch <= 'z') hasLower = true;
    else if (ch >= 'A' && ch <= 'Z') hasUpper = true;
    else if (ch >= '0' && ch <= '9') hasDigit = true;
    else if (ch === ' ' || ch === '-' || ch === '_') hasSpaceOrDash = true;
    else if (code < 128) hasSymbol = true;
    else hasUnicode = true;
  }

  let poolSize = 0;
  if (hasLower) poolSize += 26;
  if (hasUpper) poolSize += 26;
  if (hasDigit) poolSize += 10;
  if (hasSpaceOrDash) poolSize += 3;
  if (hasSymbol) poolSize += 30;
  if (hasUnicode) poolSize += 128;

  const poolBits = poolSize > 0 ? length * Math.log2(poolSize) : 0;

  // Total Shannon entropy across characters in the string
  let perCharShannon = 0;
  for (const count of freq.values()) {
    const p = count / length;
    perCharShannon -= p * Math.log2(p);
  }
  const shannonBits = perCharShannon * length;

  // Conservative penalty for heavy repetition / low unique-char ratio
  const uniqueRatio = freq.size / length;
  let penalty = 0;
  if (length < 8) penalty += 14;
  else if (length < 12) penalty += 6;
  if (/(.)\1{2,}/.test(passphrase)) penalty += 10;
  if (uniqueRatio < 0.5 && length >= 6) penalty += 8;

  // Blend pool & Shannon entropy conservatively so short or repetitive strings are never inflated
  const rawEstimate = Math.min(poolBits, shannonBits * 1.6);
  const effectiveBits = Math.max(0, Math.round((rawEstimate - penalty) * 10) / 10);

  let tier: StrengthTier;
  let crackTier: CrackTier;
  if (effectiveBits < 40) {
    tier = 'weak';
    crackTier = 'instant';
  } else if (effectiveBits < 60) {
    tier = 'fair';
    crackTier = 'hours';
  } else if (effectiveBits < 80) {
    tier = 'strong';
    crackTier = 'years';
  } else {
    tier = 'very-strong';
    crackTier = effectiveBits >= 100 ? 'cosmic' : 'centuries';
  }

  const scorePercent = Math.max(0, Math.min(100, Math.round((effectiveBits / 110) * 100)));

  return {
    length,
    poolSize,
    poolBits: Math.round(poolBits * 10) / 10,
    shannonBits: Math.round(shannonBits * 10) / 10,
    effectiveBits,
    scorePercent,
    tier,
    crackTier,
  };
}

/** Rejection-sampled uniform random integer in [0, max) using Web Crypto CSPRNG (zero modulo bias). */
function randomInt(max: number): number {
  const cryptoApi = getWebCrypto();
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const buf = new Uint32Array(1);
  let value: number;
  do {
    cryptoApi.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % max;
}

// 70-character unambiguous alphabet (omits visually confusing 0/O, 1/l/I)
const RANDOM_KEY_ALPHABET =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*-_+=.?';

export function generateRandomKey(length = 24): string {
  const clamped = Math.max(12, Math.min(64, Math.floor(length)));
  let result = '';
  for (let i = 0; i < clamped; i++) {
    result += RANDOM_KEY_ALPHABET[randomInt(RANDOM_KEY_ALPHABET.length)];
  }
  return result;
}

// 256 clean, distinct, easy-to-type English words (exact 8 bits/word entropy).
const PASSPHRASE_WORDS: readonly string[] = [
  'acorn', 'alder', 'amber', 'anchor', 'anvil', 'apple', 'apron', 'arbor',
  'arrow', 'aspen', 'atlas', 'autumn', 'badge', 'baker', 'bamboo', 'barrel',
  'basin', 'beacon', 'beech', 'bench', 'berry', 'birch', 'bison', 'blade',
  'bloom', 'board', 'boulder', 'branch', 'brass', 'breeze', 'brick', 'bridge',
  'brook', 'brush', 'buckle', 'buoy', 'cabin', 'cactus', 'cairn', 'camel',
  'candle', 'canopy', 'canyon', 'carbon', 'carpet', 'castle', 'cedar', 'cellar',
  'chalk', 'chart', 'cherry', 'chisel', 'cider', 'cipher', 'circle', 'cliff',
  'clock', 'cloud', 'clover', 'cobalt', 'coffee', 'collar', 'comet', 'compass',
  'copper', 'coral', 'cornet', 'cotton', 'cradle', 'crane', 'crater', 'creek',
  'crown', 'crystal', 'curtain', 'cyclone', 'dagger', 'daisy', 'dawn', 'delta',
  'desert', 'dial', 'dock', 'dolphin', 'domino', 'dragon', 'drift', 'drum',
  'dune', 'eagle', 'ember', 'emerald', 'engine', 'epoch', 'fable', 'falcon',
  'feather', 'fennel', 'fern', 'ferry', 'fiddle', 'field', 'fig', 'finch',
  'fjord', 'flame', 'flask', 'flint', 'flora', 'flute', 'forest', 'forge',
  'fossil', 'fountain', 'fox', 'frame', 'frost', 'gable', 'galaxy', 'garden',
  'garnet', 'gate', 'geyser', 'ginger', 'glacier', 'globe', 'glory', 'goose',
  'granite', 'grape', 'gravel', 'grove', 'guitar', 'harbor', 'harvest', 'haven',
  'hawk', 'hazel', 'hearth', 'helix', 'hemlock', 'heron', 'hill', 'hollow',
  'honey', 'horizon', 'horn', 'hound', 'icicle', 'indigo', 'inlet', 'iris',
  'iron', 'island', 'ivory', 'jacket', 'jade', 'jasper', 'jester', 'juniper',
  'kayak', 'kettle', 'kestrel', 'kidney', 'kiln', 'kite', 'knight', 'knoll',
  'ladder', 'lagoon', 'lantern', 'larch', 'lark', 'latch', 'laurel', 'lava',
  'ledge', 'lemon', 'lichen', 'lilac', 'linden', 'linen', 'lizard', 'locket',
  'locus', 'lodge', 'lotus', 'lumber', 'lunar', 'magnet', 'maple', 'marble',
  'margin', 'marsh', 'marten', 'meadow', 'melon', 'mesa', 'meteor', 'miller',
  'mineral', 'mint', 'mirror', 'mitten', 'monarch', 'moose', 'mortar', 'mosaic',
  'moss', 'moth', 'mullet', 'myrtle', 'nectar', 'needle', 'nickel', 'nimbus',
  'north', 'nutmeg', 'oasis', 'ochre', 'olive', 'onyx', 'opal', 'orbit',
  'orchid', 'osprey', 'otter', 'owl', 'oxygen', 'paddle', 'palace', 'palm',
  'panther', 'paper', 'parade', 'parcel', 'parlor', 'parrot', 'pastel', 'path',
  'pebble', 'pedal', 'pelican', 'pencil', 'pepper', 'perch', 'petal', 'pewter',
  'photon', 'picket', 'pigeon', 'pillar', 'pilot', 'pine', 'pipit', 'planet',
];

export function generatePassphrase(wordCount = 7): string {
  const clamped = Math.max(4, Math.min(12, Math.floor(wordCount)));
  const words: string[] = [];
  for (let i = 0; i < clamped; i++) {
    words.push(PASSPHRASE_WORDS[randomInt(PASSPHRASE_WORDS.length)]);
  }
  return words.join('-');
}
