// Pure TypeScript ISO 32000-1 §7.6.3 Standard Security Handler (V=2, R=3, RC4-128)
// Zero React, DOM, fetch, storage, pdf-lib, or pdfjs dependencies.

/** Exact 32-byte PDF password padding string (ISO 32000-1 §7.6.3.3). */
export const PDF_PASSWORD_PADDING: Uint8Array = new Uint8Array([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
  0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
]);

export const MAX_PASSWORD_LENGTH = 127;
export const RECOMMENDED_MAX_PDF_BYTES = 25 * 1024 * 1024;

export type PdfEncryptErrorCode =
  | 'invalid_pdf'
  | 'already_encrypted'
  | 'unsupported_xref'
  | 'missing_root'
  | 'empty_password'
  | 'password_too_long'
  | 'corrupt_object'
  | 'not_encrypted';

export class PdfEncryptError extends Error {
  readonly code: PdfEncryptErrorCode;

  constructor(code: PdfEncryptErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfEncryptError';
    this.code = code;
  }
}

export interface PdfPermissions {
  printLowRes: boolean; // Bit 3
  modifyContent: boolean; // Bit 4
  copyText: boolean; // Bit 5
  annotate: boolean; // Bit 6
  fillForms: boolean; // Bit 9
  accessibility: boolean; // Bit 10
  assemble: boolean; // Bit 11
  printHighRes: boolean; // Bit 12
}

export type PermissionPresetId =
  | 'viewOnly'
  | 'viewPrint'
  | 'viewPrintForms'
  | 'fullAccess'
  | 'custom';

export const PERMISSION_PRESETS: Record<Exclude<PermissionPresetId, 'custom'>, PdfPermissions> = {
  viewOnly: {
    printLowRes: false,
    modifyContent: false,
    copyText: false,
    annotate: false,
    fillForms: false,
    accessibility: false,
    assemble: false,
    printHighRes: false,
  },
  viewPrint: {
    printLowRes: true,
    modifyContent: false,
    copyText: false,
    annotate: false,
    fillForms: false,
    accessibility: false,
    assemble: false,
    printHighRes: true,
  },
  viewPrintForms: {
    printLowRes: true,
    modifyContent: false,
    copyText: false,
    annotate: true,
    fillForms: true,
    accessibility: true,
    assemble: false,
    printHighRes: true,
  },
  fullAccess: {
    printLowRes: true,
    modifyContent: true,
    copyText: true,
    annotate: true,
    fillForms: true,
    accessibility: true,
    assemble: true,
    printHighRes: true,
  },
};

export const PERMISSION_KEYS: readonly (keyof PdfPermissions)[] = [
  'printLowRes',
  'printHighRes',
  'copyText',
  'accessibility',
  'annotate',
  'fillForms',
  'assemble',
  'modifyContent',
];

/**
 * Encodes 8 boolean permission flags into an ISO 32000-1 Table 22 signed 32-bit /P integer.
 * Bits 1-2 are 0; bits 7-8 and 13-32 are required to be 1.
 * All denied => -3904 (0xFFFFF0C0). All allowed => -4 (0xFFFFFFFC).
 */
export function encodePermissions(perms: PdfPermissions): number {
  let mask = 0xfffff0c0; // bits 7-8 and 13-32 set to 1
  const allowLowPrint = perms.printLowRes || perms.printHighRes;
  if (allowLowPrint) mask |= 1 << 2; // bit 3
  if (perms.modifyContent) mask |= 1 << 3; // bit 4
  if (perms.copyText) mask |= 1 << 4; // bit 5
  if (perms.annotate) mask |= 1 << 5; // bit 6
  if (perms.fillForms) mask |= 1 << 8; // bit 9
  if (perms.accessibility) mask |= 1 << 9; // bit 10
  if (perms.assemble) mask |= 1 << 10; // bit 11
  if (perms.printHighRes) mask |= 1 << 11; // bit 12
  return mask | 0; // force signed 32-bit int
}

/** Decodes an ISO 32000-1 Table 22 signed 32-bit /P integer into boolean flags. */
export function decodePermissions(p: number): PdfPermissions {
  const val = p | 0;
  return {
    printLowRes: (val & (1 << 2)) !== 0,
    modifyContent: (val & (1 << 3)) !== 0,
    copyText: (val & (1 << 4)) !== 0,
    annotate: (val & (1 << 5)) !== 0,
    fillForms: (val & (1 << 8)) !== 0,
    accessibility: (val & (1 << 9)) !== 0,
    assemble: (val & (1 << 10)) !== 0,
    printHighRes: (val & (1 << 11)) !== 0,
  };
}

export function detectPermissionPreset(perms: PdfPermissions): PermissionPresetId {
  const target = encodePermissions(perms);
  const presetIds: Exclude<PermissionPresetId, 'custom'>[] = [
    'viewOnly',
    'viewPrint',
    'viewPrintForms',
    'fullAccess',
  ];
  for (const id of presetIds) {
    if (encodePermissions(PERMISSION_PRESETS[id]) === target) {
      return id;
    }
  }
  return 'custom';
}

// ---------------------------------------------------------------------------
// Hex & Byte Utilities
// ---------------------------------------------------------------------------

export function bytesToHex(bytes: Uint8Array, upper = true): string {
  const digits = upper ? '0123456789ABCDEF' : '0123456789abcdef';
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    out += digits[(b >>> 4) & 0x0f] + digits[b & 0x0f];
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[\s\0]+/g, '');
  const padded = clean.length % 2 === 1 ? clean + '0' : clean;
  const out = new Uint8Array(padded.length / 2);
  for (let i = 0; i < out.length; i++) {
    const hi = parseInt(padded[i * 2], 16);
    const lo = parseInt(padded[i * 2 + 1], 16);
    out[i] = ((Number.isNaN(hi) ? 0 : hi) << 4) | (Number.isNaN(lo) ? 0 : lo);
  }
  return out;
}

export function bytesToLatin1(bytes: Uint8Array): string {
  let out = '';
  const chunk = 0x4000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const end = Math.min(i + chunk, bytes.length);
    let part = '';
    for (let j = i; j < end; j++) {
      part += String.fromCharCode(bytes[j]);
    }
    out += part;
  }
  return out;
}

export function latin1ToBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

export function hasNonLatin1Chars(str: string): boolean {
  for (let i = 0; i < str.length; i++) {
    if (str.charCodeAt(i) > 0xff) return true;
  }
  return false;
}

function concatBytes(...arrays: readonly Uint8Array[]): Uint8Array {
  let total = 0;
  for (const a of arrays) total += a.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array, length: number): boolean {
  if (a.length < length || b.length < length) return false;
  let diff = 0;
  for (let i = 0; i < length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function int32ToLeBytes(val: number): Uint8Array {
  return new Uint8Array([
    val & 0xff,
    (val >>> 8) & 0xff,
    (val >>> 16) & 0xff,
    (val >>> 24) & 0xff,
  ]);
}

// ---------------------------------------------------------------------------
// Pure-TS MD5 (RFC 1321)
// ---------------------------------------------------------------------------

const MD5_SHIFTS: readonly number[] = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_K: Uint32Array = new Uint32Array(64);
for (let i = 0; i < 64; i++) {
  MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
}

function rotl32(x: number, c: number): number {
  return ((x << c) | (x >>> (32 - c))) >>> 0;
}

export function md5(input: Uint8Array): Uint8Array {
  const origLen = input.length;
  const bitLen = origLen * 8;
  const bitLenLow = bitLen >>> 0;
  const bitLenHigh = Math.floor(origLen / 0x20000000) >>> 0;

  const padLen = ((56 - ((origLen + 1) % 64)) + 64) % 64;
  const totalLen = origLen + 1 + padLen + 8;
  const buf = new Uint8Array(totalLen);
  buf.set(input, 0);
  buf[origLen] = 0x80;

  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  view.setUint32(totalLen - 8, bitLenLow, true);
  view.setUint32(totalLen - 4, bitLenHigh, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  const m = new Uint32Array(16);

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      m[i] = view.getUint32(offset + i * 4, true);
    }

    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;

    for (let i = 0; i < 64; i++) {
      let f = 0;
      let g = 0;
      if (i < 16) {
        f = ((b & c) | (~b & d)) >>> 0;
        g = i;
      } else if (i < 32) {
        f = ((d & b) | (~d & c)) >>> 0;
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = (b ^ c ^ d) >>> 0;
        g = (3 * i + 5) % 16;
      } else {
        f = (c ^ (b | ~d)) >>> 0;
        g = (7 * i) % 16;
      }

      const temp = d;
      d = c;
      c = b;
      const sum = (a + f + MD5_K[i] + m[g]) >>> 0;
      b = (b + rotl32(sum, MD5_SHIFTS[i])) >>> 0;
      a = temp;
    }

    a0 = (a0 + a) >>> 0;
    b0 = (b0 + b) >>> 0;
    c0 = (c0 + c) >>> 0;
    d0 = (d0 + d) >>> 0;
  }

  const out = new Uint8Array(16);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, a0, true);
  outView.setUint32(4, b0, true);
  outView.setUint32(8, c0, true);
  outView.setUint32(12, d0, true);
  return out;
}

export function md5Hex(text: string): string {
  return bytesToHex(md5(new TextEncoder().encode(text)), false);
}

// ---------------------------------------------------------------------------
// Pure-TS RC4 Stream Cipher
// ---------------------------------------------------------------------------

export function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  if (key.length === 0) {
    return data.slice();
  }
  const s = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    s[i] = i;
  }
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 0xff;
    const tmp = s[i];
    s[i] = s[j];
    s[j] = tmp;
  }

  const out = new Uint8Array(data.length);
  let x = 0;
  let y = 0;
  for (let i = 0; i < data.length; i++) {
    x = (x + 1) & 0xff;
    y = (y + s[x]) & 0xff;
    const tmp = s[x];
    s[x] = s[y];
    s[y] = tmp;
    out[i] = data[i] ^ s[(s[x] + s[y]) & 0xff];
  }
  return out;
}

// ---------------------------------------------------------------------------
// ISO 32000-1 §7.6.3 Algorithms 1–7 (V=2, R=3, Length=128)
// ---------------------------------------------------------------------------

export function encodePasswordBytes(password: string | Uint8Array): Uint8Array {
  if (password instanceof Uint8Array) {
    return password;
  }
  // ISO 32000-1 R=3 uses PDFDocEncoding/Latin-1 bytes for passwords.
  const out = new Uint8Array(password.length);
  for (let i = 0; i < password.length; i++) {
    const code = password.charCodeAt(i);
    out[i] = code <= 0xff ? code : 0x3f;
  }
  return out;
}

/** Pads or truncates password to exact 32 bytes (ISO 32000-1 §7.6.3.3). */
export function padPassword(password: string | Uint8Array): Uint8Array {
  const raw = encodePasswordBytes(password);
  const out = new Uint8Array(32);
  if (raw.length >= 32) {
    out.set(raw.subarray(0, 32), 0);
  } else {
    out.set(raw, 0);
    out.set(PDF_PASSWORD_PADDING.subarray(0, 32 - raw.length), raw.length);
  }
  return out;
}

/** Algorithm 3: Compute /O (owner password hash, 32 bytes) for R=3, 128-bit. */
export function computeOwnerValue(
  ownerPassword: string | Uint8Array,
  userPassword: string | Uint8Array,
): Uint8Array {
  const paddedOwner = padPassword(ownerPassword);
  let hash = md5(paddedOwner);
  for (let i = 0; i < 50; i++) {
    hash = md5(hash);
  }
  const rc4Key = hash.subarray(0, 16);

  const paddedUser = padPassword(userPassword);
  let out = rc4(rc4Key, paddedUser);
  const iterKey = new Uint8Array(16);
  for (let i = 1; i <= 19; i++) {
    for (let k = 0; k < 16; k++) {
      iterKey[k] = rc4Key[k] ^ i;
    }
    out = new Uint8Array(rc4(iterKey, out));
  }
  return out;
}

/** Algorithm 2: Compute 16-byte file encryption key for V=2, R=3, 128-bit. */
export function computeEncryptionKey(
  userPassword: string | Uint8Array,
  ownerValue: Uint8Array,
  permissionsInt: number,
  fileId: Uint8Array,
): Uint8Array {
  const paddedUser = padPassword(userPassword);
  const pBytes = int32ToLeBytes(permissionsInt);
  let hash = md5(concatBytes(paddedUser, ownerValue, pBytes, fileId));
  for (let i = 0; i < 50; i++) {
    hash = md5(hash.subarray(0, 16));
  }
  return hash.subarray(0, 16);
}

/** Algorithm 5: Compute /U (user password hash, 32 bytes) for R=3, 128-bit. */
export function computeUserValue(
  encryptionKey: Uint8Array,
  fileId: Uint8Array,
  uPadding: Uint8Array = PDF_PASSWORD_PADDING.subarray(0, 16),
): Uint8Array {
  const seedHash = md5(concatBytes(PDF_PASSWORD_PADDING, fileId));
  let out = rc4(encryptionKey, seedHash);
  const iterKey = new Uint8Array(encryptionKey.length);
  for (let i = 1; i <= 19; i++) {
    for (let k = 0; k < encryptionKey.length; k++) {
      iterKey[k] = encryptionKey[k] ^ i;
    }
    out = new Uint8Array(rc4(iterKey, out));
  }
  const result = new Uint8Array(32);
  result.set(out.subarray(0, 16), 0);
  result.set(uPadding.subarray(0, 16), 16);
  return result;
}

/** Algorithm 1: Compute per-object RC4 key for (objNum, genNum). */
export function computeObjectKey(
  fileEncryptionKey: Uint8Array,
  objNum: number,
  genNum: number,
): Uint8Array {
  const material = new Uint8Array(fileEncryptionKey.length + 5);
  material.set(fileEncryptionKey, 0);
  material[fileEncryptionKey.length] = objNum & 0xff;
  material[fileEncryptionKey.length + 1] = (objNum >>> 8) & 0xff;
  material[fileEncryptionKey.length + 2] = (objNum >>> 16) & 0xff;
  material[fileEncryptionKey.length + 3] = genNum & 0xff;
  material[fileEncryptionKey.length + 4] = (genNum >>> 8) & 0xff;
  const digest = md5(material);
  const keyLen = Math.min(16, fileEncryptionKey.length + 5);
  return digest.subarray(0, keyLen);
}

/** Algorithm 6: Authenticate user password against /U, /O, /P, /ID[0]. */
export function authenticateUserPassword(
  candidate: string | Uint8Array,
  ownerValue: Uint8Array,
  userValue: Uint8Array,
  permissionsInt: number,
  fileId: Uint8Array,
): Uint8Array | null {
  const key = computeEncryptionKey(candidate, ownerValue, permissionsInt, fileId);
  const computedU = computeUserValue(key, fileId);
  return constantTimeEqual(computedU, userValue, 16) ? key : null;
}

/** Algorithm 7: Authenticate owner password against /O, then recover user password & key. */
export function authenticateOwnerPassword(
  candidate: string | Uint8Array,
  ownerValue: Uint8Array,
  userValue: Uint8Array,
  permissionsInt: number,
  fileId: Uint8Array,
): Uint8Array | null {
  const paddedOwner = padPassword(candidate);
  let hash = md5(paddedOwner);
  for (let i = 0; i < 50; i++) {
    hash = md5(hash.subarray(0, 16));
  }
  const ownerRc4Key = hash.subarray(0, 16);
  let out = ownerValue.slice(0, 32);
  const iterKey = new Uint8Array(16);
  for (let i = 19; i >= 0; i--) {
    for (let k = 0; k < 16; k++) {
      iterKey[k] = ownerRc4Key[k] ^ i;
    }
    out = new Uint8Array(rc4(iterKey, out));
  }
  return authenticateUserPassword(out, ownerValue, userValue, permissionsInt, fileId);
}

// ---------------------------------------------------------------------------
// Password Strength Estimator & Random Generator
// ---------------------------------------------------------------------------

export type StrengthGrade = 'empty' | 'weak' | 'fair' | 'strong' | 'excellent';

export type PasswordWarning =
  | 'tooShort'
  | 'commonPassword'
  | 'repeatedChars'
  | 'sequentialChars'
  | 'singleClass'
  | 'nonLatin1';

export interface PasswordStrength {
  score: number; // 0..100
  entropyBits: number;
  grade: StrengthGrade;
  warnings: PasswordWarning[];
  hasNonLatin1: boolean;
  classes: {
    lower: boolean;
    upper: boolean;
    digit: boolean;
    symbol: boolean;
  };
}

const COMMON_WEAK_PASSWORDS: ReadonlySet<string> = new Set([
  'password',
  'password1',
  'password123',
  '123456',
  '12345678',
  '123456789',
  '1234567890',
  'qwerty',
  'qwerty123',
  'admin',
  'admin123',
  'letmein',
  'welcome',
  'abc123',
  'iloveyou',
  'secret',
  'test1234',
  'pdf123',
  'matkhau',
  'matkhau123',
]);

function hasSequentialRun(str: string): boolean {
  if (str.length < 4) return false;
  const lower = str.toLowerCase();
  const rows = [
    'abcdefghijklmnopqrstuvwxyz',
    '01234567890',
    'qwertyuiop',
    'asdfghjkl',
    'zxcvbnm',
  ];
  for (let i = 0; i <= lower.length - 4; i++) {
    const seg = lower.slice(i, i + 4);
    const rev = seg.split('').reverse().join('');
    for (const row of rows) {
      if (row.includes(seg) || row.includes(rev)) return true;
    }
  }
  return false;
}

export function estimatePasswordStrength(password: string): PasswordStrength {
  const nonLatin1 = hasNonLatin1Chars(password);
  const classes = {
    lower: /[a-z]/.test(password),
    upper: /[A-Z]/.test(password),
    digit: /[0-9]/.test(password),
    symbol: /[^a-zA-Z0-9]/.test(password),
  };

  if (password.length === 0) {
    return {
      score: 0,
      entropyBits: 0,
      grade: 'empty',
      warnings: [],
      hasNonLatin1: false,
      classes,
    };
  }

  let poolSize = 0;
  if (classes.lower) poolSize += 26;
  if (classes.upper) poolSize += 26;
  if (classes.digit) poolSize += 10;
  if (classes.symbol) poolSize += 33;
  if (poolSize === 0) poolSize = 26;

  const classCount =
    (classes.lower ? 1 : 0) +
    (classes.upper ? 1 : 0) +
    (classes.digit ? 1 : 0) +
    (classes.symbol ? 1 : 0);

  const uniqueRatio = new Set(password).size / password.length;
  let entropyBits = password.length * Math.log2(poolSize) * (0.4 + 0.6 * uniqueRatio);

  const warnings: PasswordWarning[] = [];
  if (password.length < 8) {
    warnings.push('tooShort');
  }
  if (COMMON_WEAK_PASSWORDS.has(password.toLowerCase())) {
    warnings.push('commonPassword');
    entropyBits = Math.min(entropyBits, 18);
  }
  if (/(.)\1{2,}/.test(password)) {
    warnings.push('repeatedChars');
    entropyBits *= 0.8;
  }
  if (hasSequentialRun(password)) {
    warnings.push('sequentialChars');
    entropyBits *= 0.8;
  }
  if (classCount === 1 && password.length < 14) {
    warnings.push('singleClass');
    entropyBits *= 0.85;
  }
  if (nonLatin1) {
    warnings.push('nonLatin1');
  }

  const roundedEntropy = Math.max(0, Math.round(entropyBits));
  const rawScore = Math.min(100, Math.round((roundedEntropy / 80) * 100));
  const score = warnings.includes('commonPassword') ? Math.min(rawScore, 22) : rawScore;

  let grade: StrengthGrade = 'weak';
  if (score >= 85 && password.length >= 12) {
    grade = 'excellent';
  } else if (score >= 60 && password.length >= 8) {
    grade = 'strong';
  } else if (score >= 35) {
    grade = 'fair';
  } else {
    grade = 'weak';
  }

  return {
    score,
    entropyBits: roundedEntropy,
    grade,
    warnings,
    hasNonLatin1: nonLatin1,
    classes,
  };
}

const PASSWORD_ALPHABET_LOWER = 'abcdefghjkmnpqrstuvwxyz';
const PASSWORD_ALPHABET_UPPER = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const PASSWORD_ALPHABET_DIGIT = '23456789';
const PASSWORD_ALPHABET_SYMBOL = '!@#$%&*?-_+=';
const PASSWORD_ALPHABET_ALL =
  PASSWORD_ALPHABET_LOWER +
  PASSWORD_ALPHABET_UPPER +
  PASSWORD_ALPHABET_DIGIT +
  PASSWORD_ALPHABET_SYMBOL;

/** Generates a strong printable-ASCII password from caller-supplied random uint32 values. */
export function generateStrongPassword(length: number, randomValues: Uint32Array): string {
  const safeLen = Math.max(8, Math.min(32, Math.floor(length)));
  if (randomValues.length < safeLen * 2) {
    throw new Error('Insufficient random values provided.');
  }
  const chars: string[] = [
    PASSWORD_ALPHABET_LOWER[randomValues[0] % PASSWORD_ALPHABET_LOWER.length],
    PASSWORD_ALPHABET_UPPER[randomValues[1] % PASSWORD_ALPHABET_UPPER.length],
    PASSWORD_ALPHABET_DIGIT[randomValues[2] % PASSWORD_ALPHABET_DIGIT.length],
    PASSWORD_ALPHABET_SYMBOL[randomValues[3] % PASSWORD_ALPHABET_SYMBOL.length],
  ];
  for (let i = 4; i < safeLen; i++) {
    chars.push(PASSWORD_ALPHABET_ALL[randomValues[i] % PASSWORD_ALPHABET_ALL.length]);
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomValues[safeLen + i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

// ---------------------------------------------------------------------------
// Classic PDF Lexer, Trailer/XRef Parser, Object Encryptor & Verifier
// ---------------------------------------------------------------------------

interface XrefEntry {
  objNum: number;
  genNum: number;
  offset: number;
  inUse: boolean;
}

interface ParsedTrailer {
  entries: Map<number, XrefEntry>;
  trailerDictText: string;
  rootRef: string;
  infoRef: string | null;
  fileId: Uint8Array | null;
  encryptRef: { objNum: number; genNum: number } | null;
  otherTrailerEntries: string[];
  pdfVersion: string;
}

type StreamLengthSpec =
  | { kind: 'int'; value: number }
  | { kind: 'ref'; objNum: number; genNum: number };

function isWhitespace(b: number): boolean {
  return b === 0x00 || b === 0x09 || b === 0x0a || b === 0x0c || b === 0x0d || b === 0x20;
}

function isDelimiter(b: number): boolean {
  return (
    b === 0x28 || // (
    b === 0x29 || // )
    b === 0x3c || // <
    b === 0x3e || // >
    b === 0x5b || // [
    b === 0x5d || // ]
    b === 0x7b || // {
    b === 0x7d || // }
    b === 0x2f || // /
    b === 0x25 // %
  );
}

function isTokenEnd(b: number): boolean {
  return isWhitespace(b) || isDelimiter(b);
}

function isDigit(b: number): boolean {
  return b >= 0x30 && b <= 0x39;
}

function isOctalDigit(b: number): boolean {
  return b >= 0x30 && b <= 0x37;
}

function isHexDigit(b: number): boolean {
  return (
    (b >= 0x30 && b <= 0x39) ||
    (b >= 0x41 && b <= 0x46) ||
    (b >= 0x61 && b <= 0x66)
  );
}

function readAscii(bytes: Uint8Array, start: number, end: number): string {
  let s = '';
  const limit = Math.min(end, bytes.length);
  for (let i = start; i < limit; i++) {
    s += String.fromCharCode(bytes[i]);
  }
  return s;
}

function matchesAscii(bytes: Uint8Array, offset: number, text: string): boolean {
  if (offset < 0 || offset + text.length > bytes.length) return false;
  for (let i = 0; i < text.length; i++) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

function skipWhitespaceAndComments(bytes: Uint8Array, start: number, end: number): number {
  let pos = start;
  while (pos < end) {
    const b = bytes[pos];
    if (isWhitespace(b)) {
      pos++;
      continue;
    }
    if (b === 0x25) {
      // % comment until CR/LF
      pos++;
      while (pos < end && bytes[pos] !== 0x0a && bytes[pos] !== 0x0d) {
        pos++;
      }
      continue;
    }
    break;
  }
  return pos;
}

/** Parses a PDF literal string starting at '(' (bytes[start] === 0x28). */
function readLiteralString(
  bytes: Uint8Array,
  start: number,
  end: number,
): { raw: Uint8Array; nextPos: number } {
  let pos = start + 1; // skip '('
  let depth = 1;
  const out: number[] = [];

  while (pos < end && depth > 0) {
    const b = bytes[pos];
    if (b === 0x5c) {
      // backslash escape
      pos++;
      if (pos >= end) break;
      const esc = bytes[pos];
      if (esc === 0x6e) {
        out.push(0x0a);
        pos++;
      } else if (esc === 0x72) {
        out.push(0x0d);
        pos++;
      } else if (esc === 0x74) {
        out.push(0x09);
        pos++;
      } else if (esc === 0x62) {
        out.push(0x08);
        pos++;
      } else if (esc === 0x66) {
        out.push(0x0c);
        pos++;
      } else if (esc === 0x28) {
        out.push(0x28);
        pos++;
      } else if (esc === 0x29) {
        out.push(0x29);
        pos++;
      } else if (esc === 0x5c) {
        out.push(0x5c);
        pos++;
      } else if (esc === 0x0d) {
        pos++;
        if (pos < end && bytes[pos] === 0x0a) pos++;
      } else if (esc === 0x0a) {
        pos++;
      } else if (isOctalDigit(esc)) {
        let octal = String.fromCharCode(esc);
        pos++;
        if (pos < end && isOctalDigit(bytes[pos])) {
          octal += String.fromCharCode(bytes[pos]);
          pos++;
          if (pos < end && isOctalDigit(bytes[pos])) {
            octal += String.fromCharCode(bytes[pos]);
            pos++;
          }
        }
        out.push(parseInt(octal, 8) & 0xff);
      } else {
        out.push(esc);
        pos++;
      }
      continue;
    }

    if (b === 0x28) {
      depth++;
      out.push(b);
      pos++;
      continue;
    }
    if (b === 0x29) {
      depth--;
      if (depth > 0) out.push(b);
      pos++;
      continue;
    }
    if (b === 0x0d) {
      // Unescaped CR or CRLF normalized to LF per ISO 32000-1 §7.3.4.2
      out.push(0x0a);
      pos++;
      if (pos < end && bytes[pos] === 0x0a) pos++;
      continue;
    }

    out.push(b);
    pos++;
  }

  return { raw: new Uint8Array(out), nextPos: pos };
}

/** Parses a PDF hex string starting at '<' (not '<<'). */
function readHexString(
  bytes: Uint8Array,
  start: number,
  end: number,
): { raw: Uint8Array; nextPos: number } {
  let pos = start + 1;
  let hex = '';
  while (pos < end) {
    const b = bytes[pos];
    if (b === 0x3e) {
      pos++;
      break;
    }
    if (isHexDigit(b)) {
      hex += String.fromCharCode(b);
    }
    pos++;
  }
  return { raw: hexToBytes(hex), nextPos: pos };
}

function readBalancedDict(
  bytes: Uint8Array,
  start: number,
  end: number,
): { text: string; nextPos: number } | null {
  const dictStart = skipWhitespaceAndComments(bytes, start, end);
  if (!matchesAscii(bytes, dictStart, '<<')) return null;

  let pos = dictStart + 2;
  let depth = 1;
  while (pos < end && depth > 0) {
    const b = bytes[pos];
    if (b === 0x25) {
      while (pos < end && bytes[pos] !== 0x0a && bytes[pos] !== 0x0d) pos++;
      continue;
    }
    if (b === 0x28) {
      pos = readLiteralString(bytes, pos, end).nextPos;
      continue;
    }
    if (b === 0x3c && pos + 1 < end && bytes[pos + 1] === 0x3c) {
      depth++;
      pos += 2;
      continue;
    }
    if (b === 0x3e && pos + 1 < end && bytes[pos + 1] === 0x3e) {
      depth--;
      pos += 2;
      continue;
    }
    if (b === 0x3c) {
      pos = readHexString(bytes, pos, end).nextPos;
      continue;
    }
    pos++;
  }

  if (depth !== 0) return null;
  return { text: readAscii(bytes, dictStart, pos), nextPos: pos };
}

function findPdfVersion(bytes: Uint8Array): string {
  const scanEnd = Math.min(bytes.length, 1024);
  for (let i = 0; i < scanEnd - 7; i++) {
    if (matchesAscii(bytes, i, '%PDF-')) {
      const ver = readAscii(bytes, i + 5, i + 8);
      if (/^\d\.\d$/.test(ver)) {
        return ver;
      }
    }
  }
  throw new PdfEncryptError('invalid_pdf', 'Missing %PDF- header.');
}

function bumpPdfVersionIfNeeded(version: string): string {
  const parts = version.split('.');
  const major = Number(parts[0]);
  const minor = Number(parts[1]);
  if (Number.isNaN(major) || Number.isNaN(minor)) return '1.4';
  // Standard Security Handler V=2, R=3, 128-bit requires PDF 1.4+
  if (major < 1 || (major === 1 && minor < 4)) return '1.4';
  return `${major}.${minor}`;
}

function findLastStartXref(bytes: Uint8Array): number {
  const tailStart = Math.max(0, bytes.length - 4096);
  const tail = readAscii(bytes, tailStart, bytes.length);
  const idx = tail.lastIndexOf('startxref');
  if (idx === -1) {
    throw new PdfEncryptError('invalid_pdf', 'Missing startxref marker.');
  }
  const after = tail.slice(idx + 'startxref'.length);
  const match = after.match(/^\s*(\d+)/);
  if (!match) {
    throw new PdfEncryptError('invalid_pdf', 'Invalid startxref offset.');
  }
  const offset = Number(match[1]);
  if (!Number.isFinite(offset) || offset < 0 || offset >= bytes.length) {
    throw new PdfEncryptError('invalid_pdf', 'startxref offset out of bounds.');
  }
  return offset;
}

function parseTrailerEntries(dictText: string): {
  rootRef: string | null;
  infoRef: string | null;
  fileId: Uint8Array | null;
  encryptRef: { objNum: number; genNum: number } | null;
  prevOffset: number | null;
  otherEntries: string[];
} {
  const bytes = latin1ToBytes(dictText);
  const end = bytes.length;
  let pos = skipWhitespaceAndComments(bytes, 0, end);
  if (!matchesAscii(bytes, pos, '<<')) {
    throw new PdfEncryptError('invalid_pdf', 'Invalid trailer dictionary.');
  }
  pos += 2;

  const state: {
    rootRef: string | null;
    infoRef: string | null;
    fileId: Uint8Array | null;
    encryptRef: { objNum: number; genNum: number } | null;
    prevOffset: number | null;
  } = {
    rootRef: null,
    infoRef: null,
    fileId: null,
    encryptRef: null,
    prevOffset: null,
  };
  const otherEntries: string[] = [];

  const readValue = (startPos: number): { start: number; end: number } => {
    let p = skipWhitespaceAndComments(bytes, startPos, end);
    const valStart = p;
    if (matchesAscii(bytes, p, '<<')) {
      const d = readBalancedDict(bytes, p, end);
      return { start: valStart, end: d ? d.nextPos : end };
    }
    if (bytes[p] === 0x5b) {
      // array [...]
      let depth = 1;
      p++;
      while (p < end && depth > 0) {
        if (bytes[p] === 0x28) {
          p = readLiteralString(bytes, p, end).nextPos;
          continue;
        }
        if (bytes[p] === 0x3c && p + 1 < end && bytes[p + 1] === 0x3c) {
          p += 2;
          continue;
        }
        if (bytes[p] === 0x3e && p + 1 < end && bytes[p + 1] === 0x3e) {
          p += 2;
          continue;
        }
        if (bytes[p] === 0x3c) {
          p = readHexString(bytes, p, end).nextPos;
          continue;
        }
        if (bytes[p] === 0x5b) depth++;
        else if (bytes[p] === 0x5d) depth--;
        p++;
      }
      return { start: valStart, end: p };
    }
    if (bytes[p] === 0x28) {
      const lit = readLiteralString(bytes, p, end);
      return { start: valStart, end: lit.nextPos };
    }
    if (bytes[p] === 0x3c) {
      const hex = readHexString(bytes, p, end);
      return { start: valStart, end: hex.nextPos };
    }
    if (bytes[p] === 0x2f) {
      p++;
      while (p < end && !isTokenEnd(bytes[p])) p++;
      return { start: valStart, end: p };
    }
    // Check indirect ref: int int R
    const slice = readAscii(bytes, p, Math.min(end, p + 64));
    const refMatch = slice.match(/^(\d+)\s+(\d+)\s+R(?=[\s/<>[\]()%{}]|$)/);
    if (refMatch) {
      return { start: valStart, end: p + refMatch[0].length };
    }
    while (p < end && !isTokenEnd(bytes[p])) p++;
    return { start: valStart, end: p };
  };

  while (pos < end) {
    pos = skipWhitespaceAndComments(bytes, pos, end);
    if (pos >= end || matchesAscii(bytes, pos, '>>')) break;
    if (bytes[pos] !== 0x2f) {
      pos++;
      continue;
    }
    const keyStart = pos;
    pos++;
    while (pos < end && !isTokenEnd(bytes[pos])) pos++;
    const key = readAscii(bytes, keyStart, pos);

    const val = readValue(pos);
    const valText = readAscii(bytes, val.start, val.end).trim();
    pos = val.end;

    if (key === '/Root') {
      state.rootRef = valText;
    } else if (key === '/Info') {
      state.infoRef = valText;
    } else if (key === '/Encrypt') {
      const m = valText.match(/^(\d+)\s+(\d+)\s+R$/);
      if (m) {
        state.encryptRef = { objNum: Number(m[1]), genNum: Number(m[2]) };
      } else {
        state.encryptRef = { objNum: -1, genNum: 0 };
      }
    } else if (key === '/Prev') {
      const prev = Number(valText);
      if (Number.isFinite(prev) && prev >= 0) state.prevOffset = prev;
    } else if (key === '/ID') {
      const idBytes = bytes.subarray(val.start, val.end);
      let ip = skipWhitespaceAndComments(idBytes, 0, idBytes.length);
      if (ip < idBytes.length && idBytes[ip] === 0x5b) {
        ip = skipWhitespaceAndComments(idBytes, ip + 1, idBytes.length);
        if (ip < idBytes.length && idBytes[ip] === 0x3c) {
          state.fileId = readHexString(idBytes, ip, idBytes.length).raw;
        } else if (ip < idBytes.length && idBytes[ip] === 0x28) {
          state.fileId = readLiteralString(idBytes, ip, idBytes.length).raw;
        }
      }
    } else if (
      key === '/Size' ||
      key === '/XRefStm' ||
      key === '/Length'
    ) {
      // Dropped / rebuilt
    } else {
      otherEntries.push(`${key} ${valText}`);
    }
  }

  return {
    rootRef: state.rootRef,
    infoRef: state.infoRef,
    fileId: state.fileId,
    encryptRef: state.encryptRef,
    prevOffset: state.prevOffset,
    otherEntries,
  };
}

function parseClassicXrefChain(bytes: Uint8Array): ParsedTrailer {
  const pdfVersion = findPdfVersion(bytes);
  const startOffset = findLastStartXref(bytes);

  const entries = new Map<number, XrefEntry>();
  const visited = new Set<number>();
  const state: {
    curOffset: number | null;
    primaryTrailerText: string;
    rootRef: string | null;
    infoRef: string | null;
    fileId: Uint8Array | null;
    encryptRef: { objNum: number; genNum: number } | null;
    otherTrailerEntries: string[];
  } = {
    curOffset: startOffset,
    primaryTrailerText: '',
    rootRef: null,
    infoRef: null,
    fileId: null,
    encryptRef: null,
    otherTrailerEntries: [],
  };

  while (state.curOffset !== null && !visited.has(state.curOffset)) {
    visited.add(state.curOffset);
    let pos = skipWhitespaceAndComments(bytes, state.curOffset, bytes.length);

    if (!matchesAscii(bytes, pos, 'xref')) {
      // Likely a PDF 1.5+ compressed cross-reference stream
      throw new PdfEncryptError(
        'unsupported_xref',
        'Compressed cross-reference streams must be re-saved with classic xref table first.',
      );
    }
    pos += 4;

    while (pos < bytes.length) {
      pos = skipWhitespaceAndComments(bytes, pos, bytes.length);
      if (matchesAscii(bytes, pos, 'trailer')) {
        pos += 7;
        break;
      }
      const headerSlice = readAscii(bytes, pos, Math.min(bytes.length, pos + 64));
      const subMatch = headerSlice.match(/^(\d+)\s+(\d+)/);
      if (!subMatch) {
        throw new PdfEncryptError('invalid_pdf', 'Malformed xref subsection header.');
      }
      const firstObj = Number(subMatch[1]);
      const count = Number(subMatch[2]);
      pos += subMatch[0].length;

      for (let i = 0; i < count; i++) {
        pos = skipWhitespaceAndComments(bytes, pos, bytes.length);
        const entryText = readAscii(bytes, pos, Math.min(bytes.length, pos + 20));
        const em = entryText.match(/^(\d{10})\s+(\d{5})\s+([nf])/);
        if (!em) {
          throw new PdfEncryptError('invalid_pdf', 'Malformed xref table entry.');
        }
        const objNum = firstObj + i;
        if (!entries.has(objNum)) {
          entries.set(objNum, {
            objNum,
            offset: Number(em[1]),
            genNum: Number(em[2]),
            inUse: em[3] === 'n',
          });
        }
        pos += em[0].length;
        // advance to end of line
        while (pos < bytes.length && (bytes[pos] === 0x20 || bytes[pos] === 0x0d || bytes[pos] === 0x0a)) {
          pos++;
        }
      }
    }

    const trailerDict = readBalancedDict(bytes, pos, bytes.length);
    if (!trailerDict) {
      throw new PdfEncryptError('invalid_pdf', 'Missing trailer dictionary.');
    }

    const parsed = parseTrailerEntries(trailerDict.text);
    if (!state.primaryTrailerText) {
      state.primaryTrailerText = trailerDict.text;
      state.otherTrailerEntries = parsed.otherEntries;
    }
    if (!state.rootRef && parsed.rootRef) state.rootRef = parsed.rootRef;
    if (!state.infoRef && parsed.infoRef) state.infoRef = parsed.infoRef;
    if (!state.fileId && parsed.fileId) state.fileId = parsed.fileId;
    if (!state.encryptRef && parsed.encryptRef) state.encryptRef = parsed.encryptRef;

    state.curOffset = parsed.prevOffset;
  }

  if (!state.rootRef) {
    throw new PdfEncryptError('missing_root', 'Trailer dictionary is missing /Root reference.');
  }

  return {
    entries,
    trailerDictText: state.primaryTrailerText,
    rootRef: state.rootRef,
    infoRef: state.infoRef,
    fileId: state.fileId,
    encryptRef: state.encryptRef,
    otherTrailerEntries: state.otherTrailerEntries,
    pdfVersion,
  };
}

function locateObjectBody(
  bytes: Uint8Array,
  offset: number,
  expectedObjNum: number,
): { bodyStart: number; genNum: number } {
  const pos = skipWhitespaceAndComments(bytes, offset, bytes.length);
  const head = readAscii(bytes, pos, Math.min(bytes.length, pos + 64));
  const match = head.match(/^(\d+)\s+(\d+)\s+obj(?=[\s/<>[\]()%{}]|$)/);
  if (!match) {
    throw new PdfEncryptError('corrupt_object', `Invalid object header for object ${expectedObjNum}.`);
  }
  const objNum = Number(match[1]);
  if (objNum !== expectedObjNum) {
    throw new PdfEncryptError('corrupt_object', `Object number mismatch: expected ${expectedObjNum}, got ${objNum}.`);
  }
  return {
    bodyStart: pos + match[0].length,
    genNum: Number(match[2]),
  };
}

function readIntegerObjectValue(bytes: Uint8Array, entries: Map<number, XrefEntry>, objNum: number): number | null {
  const entry = entries.get(objNum);
  if (!entry || !entry.inUse) return null;
  try {
    const { bodyStart } = locateObjectBody(bytes, entry.offset, objNum);
    const slice = readAscii(bytes, bodyStart, Math.min(bytes.length, bodyStart + 64));
    const m = slice.match(/^\s*(\d+)\s+endobj/);
    return m ? Number(m[1]) : null;
  } catch {
    return null;
  }
}

function findStreamEndFallback(bytes: Uint8Array, streamStart: number): number {
  const marker = 'endstream';
  let pos = streamStart;
  while (pos + marker.length <= bytes.length) {
    if (matchesAscii(bytes, pos, marker)) {
      let end = pos;
      if (end > streamStart && bytes[end - 1] === 0x0a) {
        end--;
        if (end > streamStart && bytes[end - 1] === 0x0d) end--;
      } else if (end > streamStart && bytes[end - 1] === 0x0d) {
        end--;
      }
      return end;
    }
    pos++;
  }
  throw new PdfEncryptError('corrupt_object', 'Unterminated PDF stream.');
}

interface TransformStats {
  stringsCount: number;
  streamsCount: number;
}

/**
 * Parses a single indirect object's body starting right after `<objNum> <genNum> obj`,
 * transforming every PDF string (literal or hex) and stream payload with RC4(objKey).
 * Encrypted strings are emitted as uppercase hex strings `<HEX>` for lossless binary safety.
 */
function transformObjectBody(
  bytes: Uint8Array,
  bodyStart: number,
  objKey: Uint8Array,
  entries: Map<number, XrefEntry>,
  stats: TransformStats,
): Uint8Array {
  const chunks: Uint8Array[] = [];
  const end = bytes.length;
  let pos = bodyStart;
  let dictDepth = 0;
  let streamLengthSpec: StreamLengthSpec | null = null;
  let seenTopDict = false;

  const pushSlice = (from: number, to: number) => {
    if (to > from) {
      chunks.push(bytes.subarray(from, to));
    }
  };

  while (pos < end) {
    const wsStart = pos;
    while (pos < end && isWhitespace(bytes[pos])) pos++;
    pushSlice(wsStart, pos);
    if (pos >= end) break;

    const b = bytes[pos];

    // Comment
    if (b === 0x25) {
      const cStart = pos;
      pos++;
      while (pos < end && bytes[pos] !== 0x0a && bytes[pos] !== 0x0d) pos++;
      pushSlice(cStart, pos);
      continue;
    }

    // Literal string (...)
    if (b === 0x28) {
      const lit = readLiteralString(bytes, pos, end);
      const transformed = rc4(objKey, lit.raw);
      chunks.push(latin1ToBytes('<' + bytesToHex(transformed, true) + '>'));
      stats.stringsCount++;
      pos = lit.nextPos;
      continue;
    }

    // Dict open <<
    if (b === 0x3c && pos + 1 < end && bytes[pos + 1] === 0x3c) {
      dictDepth++;
      seenTopDict = true;
      chunks.push(bytes.subarray(pos, pos + 2));
      pos += 2;
      continue;
    }

    // Dict close >>
    if (b === 0x3e && pos + 1 < end && bytes[pos + 1] === 0x3e) {
      dictDepth = Math.max(0, dictDepth - 1);
      chunks.push(bytes.subarray(pos, pos + 2));
      pos += 2;
      continue;
    }

    // Hex string <...>
    if (b === 0x3c) {
      const hex = readHexString(bytes, pos, end);
      const transformed = rc4(objKey, hex.raw);
      chunks.push(latin1ToBytes('<' + bytesToHex(transformed, true) + '>'));
      stats.stringsCount++;
      pos = hex.nextPos;
      continue;
    }

    // PDF Name /Foo
    if (b === 0x2f) {
      const nameStart = pos;
      pos++;
      while (pos < end && !isTokenEnd(bytes[pos])) pos++;
      const name = readAscii(bytes, nameStart, pos);
      pushSlice(nameStart, pos);

      // Record top-level stream dictionary /Length (exact match, not /Length1)
      if (dictDepth === 1 && name === '/Length') {
        const valPos = skipWhitespaceAndComments(bytes, pos, end);
        const look = readAscii(bytes, valPos, Math.min(end, valPos + 48));
        const refMatch = look.match(/^(\d+)\s+(\d+)\s+R(?=[\s/<>[\]()%{}]|$)/);
        if (refMatch) {
          streamLengthSpec = {
            kind: 'ref',
            objNum: Number(refMatch[1]),
            genNum: Number(refMatch[2]),
          };
        } else {
          const intMatch = look.match(/^(\d+)(?=[\s/<>[\]()%{}]|$)/);
          if (intMatch) {
            streamLengthSpec = { kind: 'int', value: Number(intMatch[1]) };
          }
        }
      }
      continue;
    }

    // Delimiters: [ ] { } > )
    if (isDelimiter(b)) {
      chunks.push(bytes.subarray(pos, pos + 1));
      pos++;
      continue;
    }

    // Regular token / keyword
    const tokStart = pos;
    while (pos < end && !isTokenEnd(bytes[pos])) pos++;
    const token = readAscii(bytes, tokStart, pos);

    if (dictDepth === 0 && seenTopDict && token === 'stream') {
      // Per ISO 32000-1 §7.3.8.1, stream keyword is followed by CRLF or LF (rarely CR)
      let eolEnd = pos;
      if (eolEnd < end && bytes[eolEnd] === 0x0d) {
        eolEnd++;
        if (eolEnd < end && bytes[eolEnd] === 0x0a) eolEnd++;
      } else if (eolEnd < end && bytes[eolEnd] === 0x0a) {
        eolEnd++;
      }
      // Emit 'stream' + exact original EOL
      pushSlice(tokStart, eolEnd);

      const streamStart = eolEnd;
      let resolvedLen: number | null = null;
      if (streamLengthSpec) {
        if (streamLengthSpec.kind === 'int') {
          resolvedLen = streamLengthSpec.value;
        } else {
          resolvedLen = readIntegerObjectValue(bytes, entries, streamLengthSpec.objNum);
        }
      }

      let streamEnd: number;
      if (
        resolvedLen !== null &&
        resolvedLen >= 0 &&
        streamStart + resolvedLen <= end
      ) {
        streamEnd = streamStart + resolvedLen;
      } else {
        streamEnd = findStreamEndFallback(bytes, streamStart);
      }

      const rawStream = bytes.subarray(streamStart, streamEnd);
      const transformedStream = rc4(objKey, rawStream);
      chunks.push(transformedStream);
      stats.streamsCount++;

      // Skip optional EOL before endstream
      let afterStream = streamEnd;
      const eolStart = afterStream;
      if (afterStream < end && bytes[afterStream] === 0x0d) {
        afterStream++;
        if (afterStream < end && bytes[afterStream] === 0x0a) afterStream++;
      } else if (afterStream < end && bytes[afterStream] === 0x0a) {
        afterStream++;
      }
      if (eolStart === afterStream) {
        chunks.push(latin1ToBytes('\n'));
      } else {
        pushSlice(eolStart, afterStream);
      }

      // Skip any extra spaces before endstream
      const preEndStream = afterStream;
      while (afterStream < end && isWhitespace(bytes[afterStream])) afterStream++;
      pushSlice(preEndStream, afterStream);

      if (matchesAscii(bytes, afterStream, 'endstream')) {
        chunks.push(latin1ToBytes('endstream'));
        pos = afterStream + 'endstream'.length;
      } else {
        pos = afterStream;
      }
      continue;
    }

    if (dictDepth === 0 && token === 'endobj') {
      chunks.push(latin1ToBytes('endobj'));
      break;
    }

    pushSlice(tokStart, pos);
  }

  return concatBytes(...chunks);
}

// ---------------------------------------------------------------------------
// /Encrypt Dictionary Parser & Public Encrypt / Verify API
// ---------------------------------------------------------------------------

export interface EncryptOptions {
  userPassword: string;
  ownerPassword?: string;
  permissions: PdfPermissions;
  /** Optional 16-byte file ID (defaults to deterministic MD5 hash if omitted). */
  fileId?: Uint8Array;
  /** Optional 16-byte /U trailing padding for deterministic output in tests. */
  uPadding?: Uint8Array;
}

export interface EncryptPdfResult {
  bytes: Uint8Array;
  pdfVersion: string;
  sizeBefore: number;
  sizeAfter: number;
  objectCount: number;
  encryptedStringsCount: number;
  encryptedStreamsCount: number;
  encryptObjNum: number;
  permissionsInt: number;
  permissions: PdfPermissions;
  fileIdHex: string;
  ownerHashHex: string;
  userHashHex: string;
  encryptDictPreview: string;
}

export interface PdfEncryptDictionary {
  filter: string;
  v: number;
  r: number;
  length: number;
  p: number;
  o: Uint8Array;
  u: Uint8Array;
  fileId: Uint8Array;
  encryptObjNum: number;
}

export interface VerifyPasswordResult {
  valid: boolean;
  role: 'user' | 'owner' | null;
  permissionsInt: number;
  permissions: PdfPermissions;
  v: number;
  r: number;
  keyLengthBits: number;
  fileIdHex: string;
  ownerHashHex: string;
  userHashHex: string;
}

function buildEncryptDictString(
  permissionsInt: number,
  ownerValue: Uint8Array,
  userValue: Uint8Array,
): string {
  const oHex = bytesToHex(ownerValue, true);
  const uHex = bytesToHex(userValue, true);
  return `<< /Filter /Standard /V 2 /R 3 /Length 128 /P ${permissionsInt} /O <${oHex}> /U <${uHex}> >>`;
}

function formatXrefEntry(offset: number, genNum: number, flag: 'n' | 'f'): string {
  return `${String(offset).padStart(10, '0')} ${String(genNum).padStart(5, '0')} ${flag} \n`;
}

function defaultFileId(pdfBytes: Uint8Array): Uint8Array {
  // Deterministic fallback for pure-TS node usage when PDF has no /ID.
  return md5(concatBytes(pdfBytes.subarray(0, Math.min(pdfBytes.length, 4096)), int32ToLeBytes(pdfBytes.length)));
}

/**
 * Encrypts a classic-xref uncompressed PDF using ISO 32000-1 §7.6.3
 * Standard Security Handler (V=2, R=3, RC4-128 bit).
 */
export function encryptPdfBytes(
  inputBytes: Uint8Array,
  options: EncryptOptions,
): EncryptPdfResult {
  if (options.userPassword.length === 0) {
    throw new PdfEncryptError('empty_password', 'User password cannot be empty.');
  }
  if (options.userPassword.length > MAX_PASSWORD_LENGTH) {
    throw new PdfEncryptError('password_too_long', `Password exceeds ${MAX_PASSWORD_LENGTH} characters.`);
  }
  const effectiveOwner =
    options.ownerPassword && options.ownerPassword.length > 0
      ? options.ownerPassword
      : options.userPassword;
  if (effectiveOwner.length > MAX_PASSWORD_LENGTH) {
    throw new PdfEncryptError('password_too_long', `Owner password exceeds ${MAX_PASSWORD_LENGTH} characters.`);
  }

  const trailer = parseClassicXrefChain(inputBytes);
  if (trailer.encryptRef) {
    throw new PdfEncryptError('already_encrypted', 'PDF is already encrypted.');
  }

  const fileId =
    options.fileId && options.fileId.length > 0
      ? options.fileId.slice()
      : trailer.fileId && trailer.fileId.length > 0
        ? trailer.fileId.slice()
        : defaultFileId(inputBytes);

  const permissionsInt = encodePermissions(options.permissions);
  const ownerValue = computeOwnerValue(effectiveOwner, options.userPassword);
  const fileKey = computeEncryptionKey(options.userPassword, ownerValue, permissionsInt, fileId);
  const userValue = computeUserValue(fileKey, fileId, options.uPadding);
  const encryptDictText = buildEncryptDictString(permissionsInt, ownerValue, userValue);

  const outVersion = bumpPdfVersionIfNeeded(trailer.pdfVersion);
  const headerBytes = new Uint8Array([
    ...latin1ToBytes(`%PDF-${outVersion}\n%`),
    0xe2, 0xe3, 0xcf, 0xd3, 0x0a,
  ]);

  const liveObjects = [...trailer.entries.values()]
    .filter((entry) => entry.inUse && entry.objNum > 0)
    .sort((a, b) => a.objNum - b.objNum);

  let maxObjNum = 0;
  for (const entry of liveObjects) {
    if (entry.objNum > maxObjNum) maxObjNum = entry.objNum;
  }
  const encryptObjNum = maxObjNum + 1;

  const chunks: Uint8Array[] = [headerBytes];
  let cursor = headerBytes.length;

  const newOffsets = new Map<number, { offset: number; genNum: number }>();
  const stats: TransformStats = { stringsCount: 0, streamsCount: 0 };

  for (const entry of liveObjects) {
    const { bodyStart, genNum } = locateObjectBody(inputBytes, entry.offset, entry.objNum);
    const objKey = computeObjectKey(fileKey, entry.objNum, genNum);
    const transformedBody = transformObjectBody(
      inputBytes,
      bodyStart,
      objKey,
      trailer.entries,
      stats,
    );

    const objHeader = latin1ToBytes(`${entry.objNum} ${genNum} obj\n`);
    const objFooter = latin1ToBytes('\n');
    const objBytes = concatBytes(objHeader, transformedBody, objFooter);

    newOffsets.set(entry.objNum, { offset: cursor, genNum });
    chunks.push(objBytes);
    cursor += objBytes.length;
  }

  // Append /Encrypt indirect object (strings inside /Encrypt are NEVER encrypted!)
  const encryptObjBytes = latin1ToBytes(`${encryptObjNum} 0 obj\n${encryptDictText}\nendobj\n`);
  newOffsets.set(encryptObjNum, { offset: cursor, genNum: 0 });
  chunks.push(encryptObjBytes);
  cursor += encryptObjBytes.length;

  // Build classic xref table with linked free list for gaps
  const totalSize = encryptObjNum + 1;
  const freeNums: number[] = [];
  for (let i = 1; i < totalSize; i++) {
    if (!newOffsets.has(i)) freeNums.push(i);
  }
  const nextFreeMap = new Map<number, number>();
  for (let i = 0; i < freeNums.length; i++) {
    nextFreeMap.set(freeNums[i], i + 1 < freeNums.length ? freeNums[i + 1] : 0);
  }
  const firstFree = freeNums.length > 0 ? freeNums[0] : 0;

  const xrefLines: string[] = [`xref\n0 ${totalSize}\n`, formatXrefEntry(firstFree, 65535, 'f')];
  for (let i = 1; i < totalSize; i++) {
    const live = newOffsets.get(i);
    if (live) {
      xrefLines.push(formatXrefEntry(live.offset, live.genNum, 'n'));
    } else {
      const nextFree = nextFreeMap.get(i) ?? 0;
      xrefLines.push(formatXrefEntry(nextFree, 65535, 'f'));
    }
  }

  const xrefOffset = cursor;
  const fileIdHex = bytesToHex(fileId, true);
  const trailerParts: string[] = [
    `/Size ${totalSize}`,
    `/Root ${trailer.rootRef}`,
  ];
  if (trailer.infoRef) trailerParts.push(`/Info ${trailer.infoRef}`);
  for (const extra of trailer.otherTrailerEntries) {
    trailerParts.push(extra);
  }
  trailerParts.push(`/Encrypt ${encryptObjNum} 0 R`);
  trailerParts.push(`/ID [<${fileIdHex}> <${fileIdHex}>]`);

  const footerText =
    xrefLines.join('') +
    `trailer\n<< ${trailerParts.join(' ')} >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  chunks.push(latin1ToBytes(footerText));
  const outBytes = concatBytes(...chunks);

  return {
    bytes: outBytes,
    pdfVersion: outVersion,
    sizeBefore: inputBytes.length,
    sizeAfter: outBytes.length,
    objectCount: liveObjects.length,
    encryptedStringsCount: stats.stringsCount,
    encryptedStreamsCount: stats.streamsCount,
    encryptObjNum,
    permissionsInt,
    permissions: decodePermissions(permissionsInt),
    fileIdHex,
    ownerHashHex: bytesToHex(ownerValue, true),
    userHashHex: bytesToHex(userValue, true),
    encryptDictPreview: encryptDictText,
  };
}

/** Parses the /Encrypt dictionary from an encrypted classic-xref PDF. */
export function parseEncryptDictionary(pdfBytes: Uint8Array): PdfEncryptDictionary {
  const trailer = parseClassicXrefChain(pdfBytes);
  if (!trailer.encryptRef || trailer.encryptRef.objNum < 0) {
    throw new PdfEncryptError('not_encrypted', 'PDF does not contain a standard /Encrypt reference.');
  }
  if (!trailer.fileId) {
    throw new PdfEncryptError('invalid_pdf', 'Encrypted PDF is missing /ID in trailer.');
  }

  const entry = trailer.entries.get(trailer.encryptRef.objNum);
  if (!entry || !entry.inUse) {
    throw new PdfEncryptError('corrupt_object', 'Missing /Encrypt indirect object.');
  }

  const { bodyStart } = locateObjectBody(pdfBytes, entry.offset, entry.objNum);
  const dict = readBalancedDict(pdfBytes, bodyStart, pdfBytes.length);
  if (!dict) {
    throw new PdfEncryptError('corrupt_object', 'Malformed /Encrypt dictionary.');
  }

  const text = dict.text;
  const filterMatch = text.match(/\/Filter\s*\/([A-Za-z0-9]+)/);
  const vMatch = text.match(/\/V\s+(\d+)/);
  const rMatch = text.match(/\/R\s+(\d+)/);
  const lenMatch = text.match(/\/Length\s+(\d+)/);
  const pMatch = text.match(/\/P\s+(-?\d+)/);

  const extractDictString = (key: string): Uint8Array => {
    const keyIdx = text.indexOf(key);
    if (keyIdx === -1) {
      throw new PdfEncryptError('corrupt_object', `Missing ${key} in /Encrypt dictionary.`);
    }
    const dictBytes = latin1ToBytes(text);
    const valPos = skipWhitespaceAndComments(dictBytes, keyIdx + key.length, dictBytes.length);
    if (dictBytes[valPos] === 0x3c) {
      return readHexString(dictBytes, valPos, dictBytes.length).raw;
    }
    if (dictBytes[valPos] === 0x28) {
      return readLiteralString(dictBytes, valPos, dictBytes.length).raw;
    }
    throw new PdfEncryptError('corrupt_object', `Invalid ${key} string in /Encrypt dictionary.`);
  };

  return {
    filter: filterMatch ? filterMatch[1] : 'Standard',
    v: vMatch ? Number(vMatch[1]) : 0,
    r: rMatch ? Number(rMatch[1]) : 0,
    length: lenMatch ? Number(lenMatch[1]) : 40,
    p: pMatch ? Number(pMatch[1]) | 0 : 0,
    o: extractDictString('/O'),
    u: extractDictString('/U'),
    fileId: trailer.fileId,
    encryptObjNum: entry.objNum,
  };
}

/**
 * Mathematically verifies a candidate password against an encrypted PDF's
 * /Encrypt dictionary using ISO 32000-1 Algorithms 6 (user) and 7 (owner).
 */
export function verifyPdfPassword(
  encryptedPdfBytes: Uint8Array,
  candidatePassword: string,
): VerifyPasswordResult {
  const dict = parseEncryptDictionary(encryptedPdfBytes);
  const permissions = decodePermissions(dict.p);

  const userKey = authenticateUserPassword(
    candidatePassword,
    dict.o,
    dict.u,
    dict.p,
    dict.fileId,
  );
  if (userKey) {
    return {
      valid: true,
      role: 'user',
      permissionsInt: dict.p,
      permissions,
      v: dict.v,
      r: dict.r,
      keyLengthBits: dict.length,
      fileIdHex: bytesToHex(dict.fileId, true),
      ownerHashHex: bytesToHex(dict.o, true),
      userHashHex: bytesToHex(dict.u, true),
    };
  }

  const ownerKey = authenticateOwnerPassword(
    candidatePassword,
    dict.o,
    dict.u,
    dict.p,
    dict.fileId,
  );
  if (ownerKey) {
    return {
      valid: true,
      role: 'owner',
      permissionsInt: dict.p,
      permissions,
      v: dict.v,
      r: dict.r,
      keyLengthBits: dict.length,
      fileIdHex: bytesToHex(dict.fileId, true),
      ownerHashHex: bytesToHex(dict.o, true),
      userHashHex: bytesToHex(dict.u, true),
    };
  }

  return {
    valid: false,
    role: null,
    permissionsInt: dict.p,
    permissions,
    v: dict.v,
    r: dict.r,
    keyLengthBits: dict.length,
    fileIdHex: bytesToHex(dict.fileId, true),
    ownerHashHex: bytesToHex(dict.o, true),
    userHashHex: bytesToHex(dict.u, true),
  };
}

/**
 * Decrypts all objects in an encrypted classic-xref PDF using either the user
 * or owner password (used for round-trip verification in unit tests).
 */
export function decryptPdfObjectsWithPassword(
  encryptedPdfBytes: Uint8Array,
  password: string,
): { role: 'user' | 'owner'; objects: Map<number, Uint8Array> } {
  const trailer = parseClassicXrefChain(encryptedPdfBytes);
  const dict = parseEncryptDictionary(encryptedPdfBytes);

  let fileKey = authenticateUserPassword(password, dict.o, dict.u, dict.p, dict.fileId);
  let role: 'user' | 'owner' = 'user';
  if (!fileKey) {
    fileKey = authenticateOwnerPassword(password, dict.o, dict.u, dict.p, dict.fileId);
    role = 'owner';
  }
  if (!fileKey) {
    throw new PdfEncryptError('not_encrypted', 'Invalid password for encrypted PDF.');
  }

  const objects = new Map<number, Uint8Array>();
  const stats: TransformStats = { stringsCount: 0, streamsCount: 0 };

  for (const entry of trailer.entries.values()) {
    if (!entry.inUse || entry.objNum <= 0 || entry.objNum === dict.encryptObjNum) continue;
    const { bodyStart, genNum } = locateObjectBody(encryptedPdfBytes, entry.offset, entry.objNum);
    const objKey = computeObjectKey(fileKey, entry.objNum, genNum);
    const decryptedBody = transformObjectBody(
      encryptedPdfBytes,
      bodyStart,
      objKey,
      trailer.entries,
      stats,
    );
    objects.set(entry.objNum, decryptedBody);
  }

  return { role, objects };
}

export function sanitizeEncryptedFilename(originalName: string): string {
  const trimmed = originalName.trim();
  const base = trimmed.replace(/\.pdf$/i, '').replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '');
  return `${base || 'document'}-protected.pdf`;
}

export function isLargePdfFile(bytesLength: number): boolean {
  return bytesLength > RECOMMENDED_MAX_PDF_BYTES;
}
