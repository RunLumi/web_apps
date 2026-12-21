export type HashFamily = 'argon2' | 'bcrypt';
export type Argon2Variant = 'argon2id' | 'argon2i' | 'argon2d';
export type BcryptVersion = '2a' | '2b';
export type BcryptParsedVersion = '2a' | '2b' | '2y';
export type ComplianceGrade = 'strong' | 'acceptable' | 'weak';
export type Argon2PresetId = 'owasp-min' | 'balanced' | 'high-security' | 'custom';
export type SegmentKind = 'algorithm' | 'version' | 'params' | 'salt' | 'digest';

export type ValidationErrorCode =
  | 'empty-password'
  | 'password-too-long'
  | 'invalid-cost'
  | 'invalid-memory'
  | 'invalid-iterations'
  | 'invalid-parallelism'
  | 'invalid-hash-length'
  | 'invalid-salt-length'
  | 'memory-below-parallelism'
  | 'invalid-salt-hex'
  | 'empty-hash'
  | 'invalid-hash-format';

export type ComplianceReasonCode =
  | 'argon2-strong'
  | 'argon2-meets-owasp'
  | 'argon2-below-owasp'
  | 'argon2-variant-argon2d'
  | 'argon2-variant-argon2i'
  | 'argon2-legacy-version'
  | 'argon2-missing-version'
  | 'salt-too-short'
  | 'digest-too-short'
  | 'bcrypt-strong'
  | 'bcrypt-meets-owasp'
  | 'bcrypt-below-owasp'
  | 'bcrypt-version-2a'
  | 'bcrypt-version-2y';

export type Argon2Params = {
  memorySize: number;
  iterations: number;
  parallelism: number;
  hashLength: number;
  saltBytes: number;
};

export type Argon2Preset = {
  id: Exclude<Argon2PresetId, 'custom'>;
  memorySize: number;
  iterations: number;
  parallelism: number;
  hashLength: number;
  saltBytes: number;
};

export type HashSegment = {
  kind: SegmentKind;
  raw: string;
  share: number;
};

export type ComplianceResult = {
  grade: ComplianceGrade;
  reasons: ComplianceReasonCode[];
};

export type InspectedBcryptHash = {
  family: 'bcrypt';
  algorithm: 'bcrypt';
  version: BcryptParsedVersion;
  costFactor: number;
  rounds: number;
  saltEncoded: string;
  saltBytes: number;
  saltEncoding: 'bcrypt-radix64';
  digestEncoded: string;
  digestBytes: number;
  totalLength: number;
  segments: HashSegment[];
  compliance: ComplianceResult;
};

export type InspectedArgon2Hash = {
  family: 'argon2';
  algorithm: Argon2Variant;
  version: number | null;
  memorySize: number;
  memoryMiB: number;
  iterations: number;
  parallelism: number;
  saltEncoded: string;
  saltBytes: number;
  saltEncoding: 'base64-nopad';
  digestEncoded: string;
  digestBytes: number;
  totalLength: number;
  segments: HashSegment[];
  compliance: ComplianceResult;
};

export type InspectedHash = InspectedBcryptHash | InspectedArgon2Hash;

export type InspectResult =
  | { ok: true; data: InspectedHash }
  | { ok: false; error: ValidationErrorCode };

export const MAX_PASSWORD_BYTES = 1024;
export const BCRYPT_MAX_BYTES = 72;
export const BCRYPT_COST_MIN = 4;
export const BCRYPT_COST_MAX = 13;
export const BCRYPT_COST_DEFAULT = 10;
export const BCRYPT_WARN_COST = 12;
export const BCRYPT_SALT_BYTES = 16;

export const ARGON2_MEM_MIN_KIB = 8;
export const ARGON2_MEM_MAX_KIB = 262_144;
export const ARGON2_ITER_MIN = 1;
export const ARGON2_ITER_MAX = 20;
export const ARGON2_PAR_MIN = 1;
export const ARGON2_PAR_MAX = 8;
export const ARGON2_HASH_LEN_MIN = 16;
export const ARGON2_HASH_LEN_MAX = 64;
export const ARGON2_SALT_LEN_MIN = 8;
export const ARGON2_SALT_LEN_MAX = 32;
export const ARGON2_SALT_DEFAULT_BYTES = 16;

export const ARGON2_PRESETS: readonly Argon2Preset[] = [
  {
    id: 'owasp-min',
    memorySize: 19_456,
    iterations: 2,
    parallelism: 1,
    hashLength: 32,
    saltBytes: 16,
  },
  {
    id: 'balanced',
    memorySize: 65_536,
    iterations: 3,
    parallelism: 1,
    hashLength: 32,
    saltBytes: 16,
  },
  {
    id: 'high-security',
    memorySize: 131_072,
    iterations: 4,
    parallelism: 2,
    hashLength: 32,
    saltBytes: 16,
  },
];

const SAMPLE_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+';
const BCRYPT_HASH_RE = /^\$(2a|2b|2y)\$(\d{2})\$([./A-Za-z0-9]{22})([./A-Za-z0-9]{31})$/;
const ARGON2_HASH_RE =
  /^\$(argon2id|argon2i|argon2d)(?:\$v=(\d+))?\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;
const HEX_RE = /^[0-9a-fA-F]+$/;

const textEncoder = new TextEncoder();

export type RandomFiller = (buffer: Uint8Array<ArrayBuffer>) => Uint8Array<ArrayBuffer>;

function defaultRandomFiller(buffer: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  return globalThis.crypto.getRandomValues(buffer);
}

export function utf8ByteLength(input: string): number {
  return textEncoder.encode(input).byteLength;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function decodeSaltHex(raw: string):
  | { ok: true; bytes: Uint8Array<ArrayBuffer> }
  | { ok: false; error: ValidationErrorCode } {
  const cleaned = raw.replaceAll(/\s+/g, '');
  if (!cleaned || cleaned.length % 2 !== 0 || !HEX_RE.test(cleaned)) {
    return { ok: false, error: 'invalid-salt-hex' };
  }
  const byteCount = cleaned.length / 2;
  const bytes = new Uint8Array(new ArrayBuffer(byteCount));
  for (let i = 0; i < byteCount; i++) {
    bytes[i] = Number.parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return { ok: true, bytes };
}

export function generateRandomBytes(
  length: number,
  fill: RandomFiller = defaultRandomFiller,
): Uint8Array<ArrayBuffer> {
  const safeLen = Math.max(1, Math.min(64, Math.floor(length)));
  const buffer = new Uint8Array(new ArrayBuffer(safeLen));
  return fill(buffer);
}

export function generateSamplePassword(
  length = 20,
  fill: RandomFiller = defaultRandomFiller,
): string {
  const safeLen = Math.max(12, Math.min(64, Math.floor(length)));
  const random = generateRandomBytes(safeLen, fill);
  let out = '';
  for (let i = 0; i < safeLen; i++) {
    out += SAMPLE_CHARSET[random[i] % SAMPLE_CHARSET.length];
  }
  return out;
}

export function estimateArgon2MemoryMiB(memorySizeKiB: number): number {
  return memorySizeKiB / 1024;
}

export function estimateBcryptRounds(costFactor: number): number {
  return 2 ** costFactor;
}

export function base64NoPadByteLength(encoded: string): number {
  const len = encoded.length;
  if (len === 0) return 0;
  return Math.floor((len * 3) / 4);
}

export function applyBcryptVersionPrefix(encoded: string, version: BcryptVersion): string {
  if (!BCRYPT_HASH_RE.test(encoded)) return encoded;
  return `$${version}$${encoded.slice(4)}`;
}

export function detectHashFamily(raw: string): HashFamily | null {
  const trimmed = raw.trim();
  if (trimmed.startsWith('$argon2')) return 'argon2';
  if (trimmed.startsWith('$2a$') || trimmed.startsWith('$2b$') || trimmed.startsWith('$2y$')) {
    return 'bcrypt';
  }
  return null;
}

export function findMatchingArgon2Preset(params: Argon2Params): Argon2PresetId {
  for (const preset of ARGON2_PRESETS) {
    if (
      preset.memorySize === params.memorySize &&
      preset.iterations === params.iterations &&
      preset.parallelism === params.parallelism &&
      preset.hashLength === params.hashLength &&
      preset.saltBytes === params.saltBytes
    ) {
      return preset.id;
    }
  }
  return 'custom';
}

export function validateBcryptOptions(
  password: string,
  costFactor: number,
  saltBytes = BCRYPT_SALT_BYTES,
): ValidationErrorCode | null {
  if (password.length === 0) return 'empty-password';
  if (utf8ByteLength(password) > MAX_PASSWORD_BYTES) return 'password-too-long';
  if (!Number.isInteger(costFactor) || costFactor < BCRYPT_COST_MIN || costFactor > BCRYPT_COST_MAX) {
    return 'invalid-cost';
  }
  if (!Number.isInteger(saltBytes) || saltBytes !== BCRYPT_SALT_BYTES) {
    return 'invalid-salt-length';
  }
  return null;
}

export function validateArgon2Options(
  password: string,
  params: Argon2Params,
): ValidationErrorCode | null {
  if (password.length === 0) return 'empty-password';
  if (utf8ByteLength(password) > MAX_PASSWORD_BYTES) return 'password-too-long';
  if (
    !Number.isInteger(params.parallelism) ||
    params.parallelism < ARGON2_PAR_MIN ||
    params.parallelism > ARGON2_PAR_MAX
  ) {
    return 'invalid-parallelism';
  }
  if (
    !Number.isInteger(params.memorySize) ||
    params.memorySize < ARGON2_MEM_MIN_KIB ||
    params.memorySize > ARGON2_MEM_MAX_KIB
  ) {
    return 'invalid-memory';
  }
  if (params.memorySize < 8 * params.parallelism) {
    return 'memory-below-parallelism';
  }
  if (
    !Number.isInteger(params.iterations) ||
    params.iterations < ARGON2_ITER_MIN ||
    params.iterations > ARGON2_ITER_MAX
  ) {
    return 'invalid-iterations';
  }
  if (
    !Number.isInteger(params.hashLength) ||
    params.hashLength < ARGON2_HASH_LEN_MIN ||
    params.hashLength > ARGON2_HASH_LEN_MAX
  ) {
    return 'invalid-hash-length';
  }
  if (
    !Number.isInteger(params.saltBytes) ||
    params.saltBytes < ARGON2_SALT_LEN_MIN ||
    params.saltBytes > ARGON2_SALT_LEN_MAX
  ) {
    return 'invalid-salt-length';
  }
  return null;
}

function normalizeShares(parts: { kind: SegmentKind; raw: string }[]): HashSegment[] {
  const lengths: number[] = parts.map((part) => part.raw.length);
  const total = lengths.reduce((sum, n) => sum + n, 0) || 1;
  return parts.map((part) => ({
    kind: part.kind,
    raw: part.raw,
    share: part.raw.length / total,
  }));
}

export function evaluateBcryptCompliance(
  costFactor: number,
  version: BcryptParsedVersion,
): ComplianceResult {
  const reasons: ComplianceReasonCode[] = [];
  if (version === '2a') reasons.push('bcrypt-version-2a');
  if (version === '2y') reasons.push('bcrypt-version-2y');

  if (costFactor >= 12) {
    reasons.unshift('bcrypt-strong');
    return { grade: 'strong', reasons };
  }
  if (costFactor >= 10) {
    reasons.unshift('bcrypt-meets-owasp');
    return { grade: 'acceptable', reasons };
  }
  reasons.unshift('bcrypt-below-owasp');
  return { grade: 'weak', reasons };
}

function meetsOwaspArgon2Minimum(memorySize: number, iterations: number): boolean {
  if (memorySize >= 47_104 && iterations >= 1) return true;
  if (memorySize >= 19_456 && iterations >= 2) return true;
  if (memorySize >= 12_288 && iterations >= 3) return true;
  if (memorySize >= 9_216 && iterations >= 4) return true;
  if (memorySize >= 7_168 && iterations >= 5) return true;
  return false;
}

export function evaluateArgon2Compliance(
  variant: Argon2Variant,
  version: number | null,
  memorySize: number,
  iterations: number,
  saltBytes: number,
  digestBytes: number,
): ComplianceResult {
  const reasons: ComplianceReasonCode[] = [];
  let hasHardWeakness = false;

  if (variant === 'argon2d') reasons.push('argon2-variant-argon2d');
  if (variant === 'argon2i') reasons.push('argon2-variant-argon2i');

  if (version === null) {
    reasons.push('argon2-missing-version');
  } else if (version < 19) {
    reasons.push('argon2-legacy-version');
    hasHardWeakness = true;
  }

  if (saltBytes < 16) {
    reasons.push('salt-too-short');
    hasHardWeakness = true;
  }

  if (digestBytes < 16) {
    reasons.push('digest-too-short');
    hasHardWeakness = true;
  }

  const meetsMin = meetsOwaspArgon2Minimum(memorySize, iterations);
  const meetsStrong =
    variant === 'argon2id' &&
    version === 19 &&
    !hasHardWeakness &&
    digestBytes >= 32 &&
    ((memorySize >= 65_536 && iterations >= 3) || (memorySize >= 131_072 && iterations >= 2));

  if (meetsStrong) {
    reasons.unshift('argon2-strong');
    return { grade: 'strong', reasons };
  }
  if (meetsMin && !hasHardWeakness) {
    reasons.unshift('argon2-meets-owasp');
    return { grade: 'acceptable', reasons };
  }
  reasons.unshift('argon2-below-owasp');
  return { grade: 'weak', reasons };
}

export function inspectBcryptHash(raw: string): InspectResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'empty-hash' };
  const match = BCRYPT_HASH_RE.exec(trimmed);
  if (!match) return { ok: false, error: 'invalid-hash-format' };

  const version = match[1] as BcryptParsedVersion;
  const costStr = match[2];
  const costFactor = Number.parseInt(costStr, 10);
  if (!Number.isInteger(costFactor) || costFactor < 4 || costFactor > 31) {
    return { ok: false, error: 'invalid-hash-format' };
  }
  const saltEncoded = match[3];
  const digestEncoded = match[4];

  const segments = normalizeShares([
    { kind: 'version', raw: `$${version}$` },
    { kind: 'params', raw: `${costStr}$` },
    { kind: 'salt', raw: saltEncoded },
    { kind: 'digest', raw: digestEncoded },
  ]);

  return {
    ok: true,
    data: {
      family: 'bcrypt',
      algorithm: 'bcrypt',
      version,
      costFactor,
      rounds: estimateBcryptRounds(costFactor),
      saltEncoded,
      saltBytes: BCRYPT_SALT_BYTES,
      saltEncoding: 'bcrypt-radix64',
      digestEncoded,
      digestBytes: 23,
      totalLength: trimmed.length,
      segments,
      compliance: evaluateBcryptCompliance(costFactor, version),
    },
  };
}

export function inspectArgon2Hash(raw: string): InspectResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'empty-hash' };
  const match = ARGON2_HASH_RE.exec(trimmed);
  if (!match) return { ok: false, error: 'invalid-hash-format' };

  const algorithm = match[1] as Argon2Variant;
  const versionRaw = match[2];
  const version = versionRaw !== undefined ? Number.parseInt(versionRaw, 10) : null;
  const memorySize = Number.parseInt(match[3], 10);
  const iterations = Number.parseInt(match[4], 10);
  const parallelism = Number.parseInt(match[5], 10);
  const saltEncoded = match[6];
  const digestEncoded = match[7];

  if (
    !Number.isFinite(memorySize) ||
    !Number.isFinite(iterations) ||
    !Number.isFinite(parallelism) ||
    parallelism < 1 ||
    iterations < 1 ||
    memorySize < 8 * parallelism ||
    (version !== null && (!Number.isInteger(version) || version < 1))
  ) {
    return { ok: false, error: 'invalid-hash-format' };
  }

  const saltBytes = base64NoPadByteLength(saltEncoded);
  const digestBytes = base64NoPadByteLength(digestEncoded);
  if (saltBytes < 1 || digestBytes < 1) {
    return { ok: false, error: 'invalid-hash-format' };
  }

  const rawParts: { kind: SegmentKind; raw: string }[] = [
    { kind: 'algorithm', raw: `$${algorithm}` },
  ];
  if (version !== null) {
    rawParts.push({ kind: 'version', raw: `$v=${version}` });
  }
  rawParts.push(
    { kind: 'params', raw: `$m=${memorySize},t=${iterations},p=${parallelism}$` },
    { kind: 'salt', raw: saltEncoded },
    { kind: 'digest', raw: `$${digestEncoded}` },
  );

  return {
    ok: true,
    data: {
      family: 'argon2',
      algorithm,
      version,
      memorySize,
      memoryMiB: estimateArgon2MemoryMiB(memorySize),
      iterations,
      parallelism,
      saltEncoded,
      saltBytes,
      saltEncoding: 'base64-nopad',
      digestEncoded,
      digestBytes,
      totalLength: trimmed.length,
      segments: normalizeShares(rawParts),
      compliance: evaluateArgon2Compliance(
        algorithm,
        version,
        memorySize,
        iterations,
        saltBytes,
        digestBytes,
      ),
    },
  };
}

export function inspectHash(raw: string): InspectResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'empty-hash' };
  const family = detectHashFamily(trimmed);
  if (family === 'bcrypt') return inspectBcryptHash(trimmed);
  if (family === 'argon2') return inspectArgon2Hash(trimmed);
  return { ok: false, error: 'invalid-hash-format' };
}
