/**
 * Pure TypeScript PDF encryption inspection, permission bitmask decoding,
 * MD5 + RC4 crypto primitives, and ISO 32000-1 Standard Security Handler (V=2, R=3)
 * RC4-128 encryption / verification / decryption utilities.
 *
 * Strictly zero DOM, React, fetch, storage, Node, pdf-lib, or pdfjs imports.
 * Only unlocks PDFs when the caller supplies the valid password they already know.
 */

export const MAX_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_PAGES_PROCESS = 200;
export const DPI_OPTIONS = [150, 200, 300] as const;
export type DpiOption = (typeof DPI_OPTIONS)[number];

export const DEFAULT_SAMPLE_FILENAME = 'lumi-protected-sample.pdf';
export const DEFAULT_SAMPLE_PASSWORD = 'lumi2026';

/**
 * ISO 32000-1 Section 7.6.3.3 official 32-byte password padding string.
 */
export const STANDARD_PADDING: Readonly<Uint8Array> = new Uint8Array([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
  0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
]);

export type PdfAlgorithm = 'none' | 'RC4-40' | 'RC4-128' | 'AES-128' | 'AES-256' | 'unknown';

export type PermissionFlagKey =
  | 'canPrint'
  | 'canModify'
  | 'canCopy'
  | 'canAnnotate'
  | 'canFillForms'
  | 'canExtractAccessible'
  | 'canAssemble'
  | 'canPrintHighRes';

export const PERMISSION_FLAGS: ReadonlyArray<{ key: PermissionFlagKey; bit: number }> = [
  { key: 'canPrint', bit: 3 },
  { key: 'canModify', bit: 4 },
  { key: 'canCopy', bit: 5 },
  { key: 'canAnnotate', bit: 6 },
  { key: 'canFillForms', bit: 9 },
  { key: 'canExtractAccessible', bit: 10 },
  { key: 'canAssemble', bit: 11 },
  { key: 'canPrintHighRes', bit: 12 },
];

export type PdfPermissions = {
  rawMask: number;
  canPrint: boolean;
  canModify: boolean;
  canCopy: boolean;
  canAnnotate: boolean;
  canFillForms: boolean;
  canExtractAccessible: boolean;
  canAssemble: boolean;
  canPrintHighRes: boolean;
};

export type PdfEncryptionInfo = {
  isEncrypted: boolean;
  filter: string | null;
  version: number | null;
  revision: number | null;
  keyLengthBits: number | null;
  algorithm: PdfAlgorithm;
  algorithmLabel: string;
  cfm: string | null;
  encryptMetadata: boolean | null;
  hasFileId: boolean;
  isStandardHandler: boolean;
  permissions: PdfPermissions | null;
};

export type PasswordVerificationResult = {
  valid: boolean;
  matchedAs: 'user' | 'owner' | 'none';
  fileKey: Uint8Array | null;
};

export type UnlockReport = {
  before: PdfEncryptionInfo;
  after: PdfEncryptionInfo;
  pageCount: number;
  inputSizeBytes: number;
  outputSizeBytes: number;
  dpi: DpiOption;
  permissionsRestored: number;
  outputFilename: string;
};

/* -------------------------------------------------------------------------- */
/* Byte / Hex / Encoding Helpers                                              */
/* -------------------------------------------------------------------------- */

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  const cleaned = hex.replace(/\s+/g, '');
  const padded = cleaned.length % 2 === 1 ? `${cleaned}0` : cleaned;
  const out = new Uint8Array(padded.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    const byte = parseInt(padded.slice(i * 2, i * 2 + 2), 16);
    out[i] = Number.isNaN(byte) ? 0 : byte;
  }
  return out;
}

function bytesToLatin1(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let result = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    result += String.fromCharCode(...slice);
  }
  return result;
}

function latin1ToBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i += 1) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function concatBytes(parts: ReadonlyArray<Uint8Array>): Uint8Array {
  const lengths: number[] = parts.map((p) => p.length);
  const total = lengths.reduce((sum, len) => sum + len, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (let i = 0; i < parts.length; i += 1) {
    out.set(parts[i], offset);
    offset += parts[i].length;
  }
  return out;
}

function constantTimeEqualPrefix(a: Uint8Array, b: Uint8Array, length: number): boolean {
  if (a.length < length || b.length < length) return false;
  let diff = 0;
  for (let i = 0; i < length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function int32ToLeBytes(value: number): Uint8Array {
  const out = new Uint8Array(4);
  const v = value | 0;
  out[0] = v & 0xff;
  out[1] = (v >>> 8) & 0xff;
  out[2] = (v >>> 16) & 0xff;
  out[3] = (v >>> 24) & 0xff;
  return out;
}

/* -------------------------------------------------------------------------- */
/* RFC 1321 MD5 (Pure TypeScript)                                             */
/* -------------------------------------------------------------------------- */

const MD5_SHIFTS: Readonly<number[]> = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_K: Readonly<Uint32Array> = (() => {
  const table = new Uint32Array(64);
  for (let i = 0; i < 64; i += 1) {
    table[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
  }
  return table;
})();

function rotateLeft32(x: number, bits: number): number {
  return ((x << bits) | (x >>> (32 - bits))) >>> 0;
}

export function md5(input: Uint8Array): Uint8Array {
  const bitLen = BigInt(input.length) * 8n;
  const padLen = ((56 - ((input.length + 1) % 64)) + 64) % 64;
  const padded = new Uint8Array(input.length + 1 + padLen + 8);
  padded.set(input, 0);
  padded[input.length] = 0x80;

  // Append 64-bit little-endian message length in bits.
  const lenOffset = padded.length - 8;
  for (let i = 0; i < 8; i += 1) {
    padded[lenOffset + i] = Number((bitLen >> BigInt(i * 8)) & 0xffn);
  }

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  const view = new DataView(padded.buffer, padded.byteOffset, padded.byteLength);
  const words = new Uint32Array(16);

  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let j = 0; j < 16; j += 1) {
      words[j] = view.getUint32(offset + j * 4, true);
    }

    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;

    for (let i = 0; i < 64; i += 1) {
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
      const sum = (a + f + MD5_K[i] + words[g]) >>> 0;
      b = (b + rotateLeft32(sum, MD5_SHIFTS[i])) >>> 0;
      a = temp;
    }

    a0 = (a0 + a) >>> 0;
    b0 = (b0 + b) >>> 0;
    c0 = (c0 + c) >>> 0;
    d0 = (d0 + d) >>> 0;
  }

  const digest = new Uint8Array(16);
  const outView = new DataView(digest.buffer);
  outView.setUint32(0, a0, true);
  outView.setUint32(4, b0, true);
  outView.setUint32(8, c0, true);
  outView.setUint32(12, d0, true);
  return digest;
}

/* -------------------------------------------------------------------------- */
/* RC4 Stream Cipher (Pure TypeScript)                                        */
/* -------------------------------------------------------------------------- */

export function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  if (key.length === 0) {
    throw new Error('RC4 key must not be empty');
  }
  const s = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) {
    s[i] = i;
  }
  let j = 0;
  for (let i = 0; i < 256; i += 1) {
    j = (j + s[i] + key[i % key.length]) & 0xff;
    const tmp = s[i];
    s[i] = s[j];
    s[j] = tmp;
  }

  const out = new Uint8Array(data.length);
  let i = 0;
  j = 0;
  for (let k = 0; k < data.length; k += 1) {
    i = (i + 1) & 0xff;
    j = (j + s[i]) & 0xff;
    const tmp = s[i];
    s[i] = s[j];
    s[j] = tmp;
    out[k] = data[k] ^ s[(s[i] + s[j]) & 0xff];
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Permissions Bitmask Helpers                                                */
/* -------------------------------------------------------------------------- */

export function decodePdfPermissions(rawMask: number): PdfPermissions {
  const mask = rawMask | 0;
  return {
    rawMask: mask,
    canPrint: (mask & (1 << 2)) !== 0,
    canModify: (mask & (1 << 3)) !== 0,
    canCopy: (mask & (1 << 4)) !== 0,
    canAnnotate: (mask & (1 << 5)) !== 0,
    canFillForms: (mask & (1 << 8)) !== 0,
    canExtractAccessible: (mask & (1 << 9)) !== 0,
    canAssemble: (mask & (1 << 10)) !== 0,
    canPrintHighRes: (mask & (1 << 11)) !== 0,
  };
}

export function encodePdfPermissions(flags: Partial<Omit<PdfPermissions, 'rawMask'>>): number {
  // ISO 32000-1 Table 22: bits 1-2 must be 0, bits 7-8 and 13-32 must be 1.
  let mask = 0xfffff0c0;
  if (flags.canPrint) mask |= 1 << 2;
  if (flags.canModify) mask |= 1 << 3;
  if (flags.canCopy) mask |= 1 << 4;
  if (flags.canAnnotate) mask |= 1 << 5;
  if (flags.canFillForms) mask |= 1 << 8;
  if (flags.canExtractAccessible) mask |= 1 << 9;
  if (flags.canAssemble) mask |= 1 << 10;
  if (flags.canPrintHighRes) mask |= 1 << 11;
  return mask | 0;
}

export function countRestrictedPermissions(perms: PdfPermissions | null): number {
  if (!perms) return 0;
  let restricted = 0;
  for (const item of PERMISSION_FLAGS) {
    if (!perms[item.key]) {
      restricted += 1;
    }
  }
  return restricted;
}

/* -------------------------------------------------------------------------- */
/* PDF Encryption Dictionary Inspector                                        */
/* -------------------------------------------------------------------------- */

function extractBalancedDict(source: string, startPos: number): string | null {
  if (source.slice(startPos, startPos + 2) !== '<<') return null;
  let depth = 0;
  let i = startPos;
  const len = source.length;
  while (i < len) {
    const ch = source[i];
    if (ch === '%') {
      while (i < len && source[i] !== '\n' && source[i] !== '\r') i += 1;
      continue;
    }
    if (ch === '(') {
      let parenDepth = 1;
      i += 1;
      while (i < len && parenDepth > 0) {
        if (source[i] === '\\') {
          i += 2;
          continue;
        }
        if (source[i] === '(') parenDepth += 1;
        else if (source[i] === ')') parenDepth -= 1;
        i += 1;
      }
      continue;
    }
    if (ch === '<' && source[i + 1] === '<') {
      depth += 1;
      i += 2;
      continue;
    }
    if (ch === '>' && source[i + 1] === '>') {
      depth -= 1;
      i += 2;
      if (depth === 0) {
        return source.slice(startPos, i);
      }
      continue;
    }
    i += 1;
  }
  return null;
}

function findIndirectObjectDict(source: string, objNum: number, genNum: number): string | null {
  const headerPattern = new RegExp(`(?:^|[\\r\\n\\s])${objNum}\\s+${genNum}\\s+obj\\b`, 'g');
  const matchState: { lastEnd: number } = { lastEnd: -1 };
  let match: RegExpExecArray | null = headerPattern.exec(source);
  while (match !== null) {
    matchState.lastEnd = match.index + match[0].length;
    match = headerPattern.exec(source);
  }
  if (matchState.lastEnd === -1) return null;

  let pos = matchState.lastEnd;
  while (pos < source.length && /\s/.test(source[pos])) {
    pos += 1;
  }
  return extractBalancedDict(source, pos);
}

function parseDictName(dict: string, key: string): string | null {
  const m = dict.match(new RegExp(`/${key}\\s*/([^\\s/<>\\[\\]()%]+)`));
  return m ? m[1] : null;
}

function parseDictInt(dict: string, key: string): number | null {
  const m = dict.match(new RegExp(`/${key}\\s+(-?\\d+)(?![\\d.])`));
  if (!m) return null;
  const parsed = parseInt(m[1], 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseDictBool(dict: string, key: string): boolean | null {
  const m = dict.match(new RegExp(`/${key}\\s+(true|false)\\b`));
  if (!m) return null;
  return m[1] === 'true';
}

function resolveAlgorithm(
  version: number | null,
  keyLengthBits: number | null,
  cfm: string | null,
): { algorithm: PdfAlgorithm; algorithmLabel: string; resolvedBits: number | null } {
  if (version === 1) {
    return { algorithm: 'RC4-40', algorithmLabel: 'RC4-40', resolvedBits: keyLengthBits ?? 40 };
  }
  if (version === 2) {
    const bits = keyLengthBits ?? 128;
    const alg: PdfAlgorithm = bits <= 40 ? 'RC4-40' : 'RC4-128';
    return { algorithm: alg, algorithmLabel: `RC4-${bits}`, resolvedBits: bits };
  }
  if (version === 4) {
    const bits = keyLengthBits ?? 128;
    if (cfm === 'V2') {
      return { algorithm: 'RC4-128', algorithmLabel: `RC4-${bits}`, resolvedBits: bits };
    }
    if (cfm === 'AESV3') {
      return { algorithm: 'AES-256', algorithmLabel: 'AES-256', resolvedBits: 256 };
    }
    return { algorithm: 'AES-128', algorithmLabel: `AES-${bits}`, resolvedBits: bits };
  }
  if (version === 5) {
    return { algorithm: 'AES-256', algorithmLabel: 'AES-256', resolvedBits: keyLengthBits ?? 256 };
  }
  if (cfm === 'AESV3') {
    return { algorithm: 'AES-256', algorithmLabel: 'AES-256', resolvedBits: 256 };
  }
  if (cfm === 'AESV2') {
    return { algorithm: 'AES-128', algorithmLabel: 'AES-128', resolvedBits: 128 };
  }
  if (cfm === 'V2') {
    return { algorithm: 'RC4-128', algorithmLabel: 'RC4-128', resolvedBits: keyLengthBits ?? 128 };
  }
  return { algorithm: 'unknown', algorithmLabel: 'unknown', resolvedBits: keyLengthBits };
}

export function createUnencryptedInfo(hasFileId = false): PdfEncryptionInfo {
  return {
    isEncrypted: false,
    filter: null,
    version: null,
    revision: null,
    keyLengthBits: null,
    algorithm: 'none',
    algorithmLabel: 'none',
    cfm: null,
    encryptMetadata: null,
    hasFileId,
    isStandardHandler: false,
    permissions: null,
  };
}

/**
 * Parses raw PDF bytes to detect and decode the `/Encrypt` dictionary,
 * encryption handler, algorithm, bit strength, revision, metadata flag,
 * and `/P` permissions bitmask.
 */
export function inspectPdfEncryption(bytes: Uint8Array): PdfEncryptionInfo {
  const source = bytesToLatin1(bytes);
  const hasFileId = /\/ID\s*\[/.test(source);

  const encryptRefRegex = /\/Encrypt\s+(\d+)\s+(\d+)\s+R\b/g;
  const refState: { objNum: number; genNum: number; found: boolean } = {
    objNum: -1,
    genNum: -1,
    found: false,
  };
  let refMatch: RegExpExecArray | null = encryptRefRegex.exec(source);
  while (refMatch !== null) {
    refState.objNum = parseInt(refMatch[1], 10);
    refState.genNum = parseInt(refMatch[2], 10);
    refState.found = true;
    refMatch = encryptRefRegex.exec(source);
  }

  let encryptDict: string | null = null;
  if (refState.found) {
    encryptDict = findIndirectObjectDict(source, refState.objNum, refState.genNum);
  }

  if (!encryptDict) {
    // Check for inline /Encrypt << ... >> dictionary in trailer or XRef stream.
    const inlineRegex = /\/Encrypt\s*<</g;
    const inlineState: { pos: number } = { pos: -1 };
    let inlineMatch: RegExpExecArray | null = inlineRegex.exec(source);
    while (inlineMatch !== null) {
      inlineState.pos = inlineMatch.index + inlineMatch[0].length - 2;
      inlineMatch = inlineRegex.exec(source);
    }
    if (inlineState.pos !== -1) {
      encryptDict = extractBalancedDict(source, inlineState.pos);
    }
  }

  if (!encryptDict) {
    if (refState.found) {
      // Encrypted reference exists (possibly inside a compressed ObjStm we cannot expand here).
      return {
        isEncrypted: true,
        filter: null,
        version: null,
        revision: null,
        keyLengthBits: null,
        algorithm: 'unknown',
        algorithmLabel: 'unknown',
        cfm: null,
        encryptMetadata: null,
        hasFileId,
        isStandardHandler: false,
        permissions: null,
      };
    }
    return createUnencryptedInfo(hasFileId);
  }

  const filter = parseDictName(encryptDict, 'Filter');
  const version = parseDictInt(encryptDict, 'V');
  const revision = parseDictInt(encryptDict, 'R');
  const rawLength = parseDictInt(encryptDict, 'Length');
  const rawP = parseDictInt(encryptDict, 'P');
  const encryptMetadata = parseDictBool(encryptDict, 'EncryptMetadata');
  const cfm = parseDictName(encryptDict, 'CFM');

  const resolved = resolveAlgorithm(version, rawLength, cfm);
  const effectiveEncryptMetadata = encryptMetadata !== null ? encryptMetadata : true;

  return {
    isEncrypted: true,
    filter,
    version,
    revision,
    keyLengthBits: resolved.resolvedBits,
    algorithm: resolved.algorithm,
    algorithmLabel: resolved.algorithmLabel,
    cfm,
    encryptMetadata: effectiveEncryptMetadata,
    hasFileId,
    isStandardHandler: filter === 'Standard',
    permissions: rawP !== null ? decodePdfPermissions(rawP) : null,
  };
}

/* -------------------------------------------------------------------------- */
/* ISO 32000-1 Standard Security Handler V=2, R=3 (RC4-128)                   */
/* -------------------------------------------------------------------------- */

export function padPdfPassword(password: string): Uint8Array {
  const out = new Uint8Array(32);
  const raw = new Uint8Array(Math.min(password.length, 32));
  for (let i = 0; i < raw.length; i += 1) {
    raw[i] = password.charCodeAt(i) & 0xff;
  }
  out.set(raw, 0);
  if (raw.length < 32) {
    out.set(STANDARD_PADDING.subarray(0, 32 - raw.length), raw.length);
  }
  return out;
}

/**
 * Algorithm 3 (ISO 32000-1 Section 7.6.3.4): Compute the 32-byte `/O` owner entry for R=3 (128-bit).
 */
export function computeOwnerEntryR3(ownerPassword: string, userPassword: string): Uint8Array {
  const effectiveOwner = ownerPassword.length > 0 ? ownerPassword : userPassword;
  const paddedOwner = padPdfPassword(effectiveOwner);
  let keyHash = md5(paddedOwner);
  for (let i = 0; i < 50; i += 1) {
    keyHash = md5(keyHash.subarray(0, 16));
  }
  const rc4Key = keyHash.subarray(0, 16);

  const paddedUser = padPdfPassword(userPassword);
  let data = rc4(rc4Key, paddedUser);
  const tempKey = new Uint8Array(rc4Key.length);
  for (let i = 1; i <= 19; i += 1) {
    for (let k = 0; k < rc4Key.length; k += 1) {
      tempKey[k] = rc4Key[k] ^ i;
    }
    data = rc4(tempKey, data);
  }
  return data;
}

/**
 * Algorithm 2 (ISO 32000-1 Section 7.6.3.3): Compute the 16-byte file encryption key for V=2, R=3.
 */
export function computeFileEncryptionKeyR3(
  userPassword: string,
  ownerEntry: Uint8Array,
  permissionsMask: number,
  fileId: Uint8Array,
  encryptMetadata = true,
): Uint8Array {
  const paddedUser = padPdfPassword(userPassword);
  const pBytes = int32ToLeBytes(permissionsMask);
  const parts: Uint8Array[] = [paddedUser, ownerEntry, pBytes, fileId];
  if (!encryptMetadata) {
    parts.push(new Uint8Array([0xff, 0xff, 0xff, 0xff]));
  }
  let hash = md5(concatBytes(parts));
  for (let i = 0; i < 50; i += 1) {
    hash = md5(hash.subarray(0, 16));
  }
  return hash.subarray(0, 16);
}

/**
 * Algorithm 5 (ISO 32000-1 Section 7.6.3.4): Compute the 32-byte `/U` user entry for R=3.
 */
export function computeUserEntryR3(fileKey: Uint8Array, fileId: Uint8Array): Uint8Array {
  const seed = md5(concatBytes([STANDARD_PADDING, fileId]));
  let encrypted = rc4(fileKey, seed);
  const tempKey = new Uint8Array(fileKey.length);
  for (let i = 1; i <= 19; i += 1) {
    for (let k = 0; k < fileKey.length; k += 1) {
      tempKey[k] = fileKey[k] ^ i;
    }
    encrypted = rc4(tempKey, encrypted);
  }
  // Trailing 16 bytes are arbitrary per spec; deterministic padding yields repeatable outputs.
  const out = new Uint8Array(32);
  out.set(encrypted, 0);
  out.set(STANDARD_PADDING.subarray(0, 16), 16);
  return out;
}

/**
 * Algorithm 6 & Algorithm 7: Verify either the user password or owner password against R=3 entries.
 */
export function verifyPasswordR3(
  password: string,
  ownerEntry: Uint8Array,
  userEntry: Uint8Array,
  permissionsMask: number,
  fileId: Uint8Array,
  encryptMetadata = true,
): PasswordVerificationResult {
  if (ownerEntry.length !== 32 || userEntry.length !== 32) {
    return { valid: false, matchedAs: 'none', fileKey: null };
  }

  // First try as user password (Algorithm 6).
  const userKey = computeFileEncryptionKeyR3(
    password,
    ownerEntry,
    permissionsMask,
    fileId,
    encryptMetadata,
  );
  const expectedUserEntry = computeUserEntryR3(userKey, fileId);
  if (constantTimeEqualPrefix(expectedUserEntry, userEntry, 16)) {
    return { valid: true, matchedAs: 'user', fileKey: userKey };
  }

  // Next try as owner password (Algorithm 7).
  const paddedOwner = padPdfPassword(password);
  let ownerHash = md5(paddedOwner);
  for (let i = 0; i < 50; i += 1) {
    ownerHash = md5(ownerHash.subarray(0, 16));
  }
  const rc4Key = ownerHash.subarray(0, 16);
  let recoveredUser = new Uint8Array(ownerEntry);
  const tempKey = new Uint8Array(rc4Key.length);
  for (let i = 19; i >= 0; i -= 1) {
    for (let k = 0; k < rc4Key.length; k += 1) {
      tempKey[k] = rc4Key[k] ^ i;
    }
    recoveredUser = new Uint8Array(rc4(tempKey, recoveredUser));
  }

  // Compute user file key using the recovered 32-byte padded user password.
  const pBytes = int32ToLeBytes(permissionsMask);
  const parts: Uint8Array[] = [recoveredUser, ownerEntry, pBytes, fileId];
  if (!encryptMetadata) {
    parts.push(new Uint8Array([0xff, 0xff, 0xff, 0xff]));
  }
  let ownerUserKeyHash = md5(concatBytes(parts));
  for (let i = 0; i < 50; i += 1) {
    ownerUserKeyHash = md5(ownerUserKeyHash.subarray(0, 16));
  }
  const ownerDerivedFileKey = ownerUserKeyHash.subarray(0, 16);
  const expectedFromOwner = computeUserEntryR3(ownerDerivedFileKey, fileId);
  if (constantTimeEqualPrefix(expectedFromOwner, userEntry, 16)) {
    return { valid: true, matchedAs: 'owner', fileKey: ownerDerivedFileKey };
  }

  return { valid: false, matchedAs: 'none', fileKey: null };
}

/**
 * Algorithm 1 (ISO 32000-1 Section 7.6.2): Derive per-object RC4 key.
 */
export function deriveObjectKey(
  fileKey: Uint8Array,
  objNum: number,
  genNum: number,
): Uint8Array {
  const objBytes = new Uint8Array([
    objNum & 0xff,
    (objNum >>> 8) & 0xff,
    (objNum >>> 16) & 0xff,
    genNum & 0xff,
    (genNum >>> 8) & 0xff,
  ]);
  const digest = md5(concatBytes([fileKey, objBytes]));
  const keyLen = Math.min(fileKey.length + 5, 16);
  return digest.subarray(0, keyLen);
}

export function cryptObjectBytesR3(
  fileKey: Uint8Array,
  objNum: number,
  genNum: number,
  data: Uint8Array,
): Uint8Array {
  return rc4(deriveObjectKey(fileKey, objNum, genNum), data);
}

/* -------------------------------------------------------------------------- */
/* Full Classic PDF RC4-128 (V=2, R=3) Encryptor & Decryptor                  */
/* -------------------------------------------------------------------------- */

function decodePdfLiteralString(src: string, openIndex: number): { bytes: Uint8Array; endIndex: number } {
  const out: number[] = [];
  let depth = 1;
  let i = openIndex + 1;
  while (i < src.length && depth > 0) {
    const ch = src[i];
    if (ch === '\\') {
      const next = src[i + 1];
      if (next === 'n') {
        out.push(0x0a);
        i += 2;
      } else if (next === 'r') {
        out.push(0x0d);
        i += 2;
      } else if (next === 't') {
        out.push(0x09);
        i += 2;
      } else if (next === 'b') {
        out.push(0x08);
        i += 2;
      } else if (next === 'f') {
        out.push(0x0c);
        i += 2;
      } else if (next === '(') {
        out.push(0x28);
        i += 2;
      } else if (next === ')') {
        out.push(0x29);
        i += 2;
      } else if (next === '\\') {
        out.push(0x5c);
        i += 2;
      } else if (next === '\r') {
        i += src[i + 2] === '\n' ? 3 : 2;
      } else if (next === '\n') {
        i += 2;
      } else if (next >= '0' && next <= '7') {
        let octal = next;
        let step = 2;
        if (src[i + 2] >= '0' && src[i + 2] <= '7') {
          octal += src[i + 2];
          step = 3;
          if (src[i + 3] >= '0' && src[i + 3] <= '7') {
            octal += src[i + 3];
            step = 4;
          }
        }
        out.push(parseInt(octal, 8) & 0xff);
        i += step;
      } else if (next !== undefined) {
        out.push(next.charCodeAt(0) & 0xff);
        i += 2;
      } else {
        i += 1;
      }
      continue;
    }
    if (ch === '(') {
      depth += 1;
      out.push(0x28);
      i += 1;
      continue;
    }
    if (ch === ')') {
      depth -= 1;
      if (depth > 0) {
        out.push(0x29);
      }
      i += 1;
      continue;
    }
    if (ch === '\r') {
      out.push(0x0a);
      i += src[i + 1] === '\n' ? 2 : 1;
      continue;
    }
    out.push(ch.charCodeAt(0) & 0xff);
    i += 1;
  }
  return { bytes: new Uint8Array(out), endIndex: i };
}

function cryptPdfObjectHeaderStrings(headerText: string, objKey: Uint8Array): string {
  let out = '';
  let i = 0;
  const len = headerText.length;

  while (i < len) {
    const ch = headerText[i];
    // Preserve comments verbatim.
    if (ch === '%') {
      const start = i;
      while (i < len && headerText[i] !== '\n' && headerText[i] !== '\r') i += 1;
      out += headerText.slice(start, i);
      continue;
    }
    // Literal string (...)
    if (ch === '(') {
      const decoded = decodePdfLiteralString(headerText, i);
      const crypted = rc4(objKey, decoded.bytes);
      out += `<${bytesToHex(crypted)}>`;
      i = decoded.endIndex;
      continue;
    }
    // Dictionary delimiter << or >>
    if (ch === '<' && headerText[i + 1] === '<') {
      out += '<<';
      i += 2;
      continue;
    }
    if (ch === '>' && headerText[i + 1] === '>') {
      out += '>>';
      i += 2;
      continue;
    }
    // Hex string <...>
    if (ch === '<') {
      const closeIdx = headerText.indexOf('>', i + 1);
      if (closeIdx !== -1) {
        const hexBody = headerText.slice(i + 1, closeIdx);
        const rawBytes = hexToBytes(hexBody);
        const crypted = rc4(objKey, rawBytes);
        out += `<${bytesToHex(crypted)}>`;
        i = closeIdx + 1;
        continue;
      }
    }
    out += ch;
    i += 1;
  }
  return out;
}

type ParsedIndirectObject = {
  objNum: number;
  genNum: number;
  bodyBytes: Uint8Array;
};

function parseClassicObjects(bytes: Uint8Array): {
  headerLine: string;
  objects: ParsedIndirectObject[];
  rootRef: string | null;
  infoRef: string | null;
  fileIdHex: string | null;
} {
  const source = bytesToLatin1(bytes);
  const firstLineEnd = source.indexOf('\n');
  const headerLine = firstLineEnd !== -1 ? source.slice(0, firstLineEnd).trim() : '%PDF-1.7';

  // Restrict scanning before xref table so trailer tokens are parsed separately.
  const xrefPos = source.lastIndexOf('\nxref');
  const objectSection = xrefPos !== -1 ? source.slice(0, xrefPos) : source;
  const trailerSection = xrefPos !== -1 ? source.slice(xrefPos) : source;

  const rootMatch = trailerSection.match(/\/Root\s+(\d+\s+\d+\s+R)/);
  const infoMatch = trailerSection.match(/\/Info\s+(\d+\s+\d+\s+R)/);
  const idMatch = trailerSection.match(/\/ID\s*\[\s*<([0-9a-fA-F]+)>/);

  const objects: ParsedIndirectObject[] = [];
  const objRegex = /(?:^|[\r\n])(\d+)\s+(\d+)\s+obj\b/g;
  let match: RegExpExecArray | null = objRegex.exec(objectSection);

  while (match !== null) {
    const objNum = parseInt(match[1], 10);
    const genNum = parseInt(match[2], 10);
    let bodyStart = match.index + match[0].length;
    if (objectSection[bodyStart] === '\r' && objectSection[bodyStart + 1] === '\n') {
      bodyStart += 2;
    } else if (objectSection[bodyStart] === '\n' || objectSection[bodyStart] === '\r') {
      bodyStart += 1;
    }

    // Check if object contains a stream strictly after its top-level dictionary `>>`,
    // using direct /Length to avoid false hits on embedded `endstream` or `(stream)` text.
    const nextEndObj = objectSection.indexOf('endobj', bodyStart);
    let bodyEnd = nextEndObj;

    let dictStart = bodyStart;
    while (dictStart < objectSection.length && /\s/.test(objectSection[dictStart])) {
      dictStart += 1;
    }
    if (objectSection.slice(dictStart, dictStart + 2) === '<<') {
      const dictText = extractBalancedDict(objectSection, dictStart);
      if (dictText) {
        const afterDict = dictStart + dictText.length;
        const streamTail = objectSection.slice(afterDict, afterDict + 32);
        const streamMatch = streamTail.match(/^(\s*)stream(\r\n|\n|\r)/);
        if (streamMatch) {
          const dataStart = afterDict + streamMatch[0].length;
          const lenMatch = dictText.match(/\/Length\s+(\d+)(?![\d.])/);
          if (lenMatch) {
            const streamLen = parseInt(lenMatch[1], 10);
            const afterStream = dataStart + streamLen;
            const endObjAfterStream = objectSection.indexOf('endobj', afterStream);
            if (endObjAfterStream !== -1) {
              bodyEnd = endObjAfterStream;
            }
          }
        }
      }
    }

    if (bodyEnd === -1) break;
    let trimmedEnd = bodyEnd;
    while (
      trimmedEnd > bodyStart &&
      (objectSection[trimmedEnd - 1] === '\n' || objectSection[trimmedEnd - 1] === '\r')
    ) {
      trimmedEnd -= 1;
    }

    objects.push({
      objNum,
      genNum,
      bodyBytes: bytes.subarray(bodyStart, trimmedEnd),
    });

    objRegex.lastIndex = bodyEnd + 6;
    match = objRegex.exec(objectSection);
  }

  return {
    headerLine,
    objects,
    rootRef: rootMatch ? rootMatch[1] : null,
    infoRef: infoMatch ? infoMatch[1] : null,
    fileIdHex: idMatch ? idMatch[1] : null,
  };
}

function cryptObjectBody(obj: ParsedIndirectObject, fileKey: Uint8Array): Uint8Array {
  const objKey = deriveObjectKey(fileKey, obj.objNum, obj.genNum);
  const bodyStr = bytesToLatin1(obj.bodyBytes);

  // Locate stream keyword strictly after the top-level dictionary `>>`.
  let streamKeywordIdx = -1;
  if (bodyStr.trimStart().startsWith('<<')) {
    const startOffset = bodyStr.indexOf('<<');
    const dict = extractBalancedDict(bodyStr, startOffset);
    if (dict) {
      const afterDict = startOffset + dict.length;
      const tail = bodyStr.slice(afterDict);
      const sm = tail.match(/^(\s*)stream(?:\r\n|\n|\r)/);
      if (sm) {
        streamKeywordIdx = afterDict + sm[1].length;
      }
    }
  }

  if (streamKeywordIdx === -1) {
    const cryptedText = cryptPdfObjectHeaderStrings(bodyStr, objKey);
    return latin1ToBytes(cryptedText);
  }

  const dictPart = bodyStr.slice(0, streamKeywordIdx);
  const lenMatch = dictPart.match(/\/Length\s+(\d+)(?![\d.])/);
  const afterStreamWord = streamKeywordIdx + 6;
  const eol = bodyStr.slice(afterStreamWord, afterStreamWord + 2) === '\r\n' ? '\r\n' : '\n';
  const dataStart = afterStreamWord + eol.length;

  let dataEnd = -1;
  if (lenMatch) {
    dataEnd = dataStart + parseInt(lenMatch[1], 10);
  } else {
    const endIdx = bodyStr.indexOf('endstream', dataStart);
    dataEnd = endIdx !== -1 ? endIdx : bodyStr.length;
    while (dataEnd > dataStart && (bodyStr[dataEnd - 1] === '\n' || bodyStr[dataEnd - 1] === '\r')) {
      dataEnd -= 1;
    }
  }

  const cryptedDict = cryptPdfObjectHeaderStrings(dictPart, objKey);
  const rawStreamBytes = obj.bodyBytes.subarray(dataStart, dataEnd);
  const cryptedStream = rc4(objKey, rawStreamBytes);
  const trailing = obj.bodyBytes.subarray(dataEnd);

  return concatBytes([
    latin1ToBytes(`${cryptedDict}stream${eol}`),
    cryptedStream,
    trailing,
  ]);
}

function assembleClassicPdf(
  headerLine: string,
  objects: ReadonlyArray<ParsedIndirectObject>,
  rootRef: string,
  infoRef: string | null,
  encryptRef: string | null,
  fileIdHex: string | null,
): Uint8Array<ArrayBuffer> {
  const chunks: Uint8Array[] = [];
  let cursor = 0;

  const push = (part: Uint8Array) => {
    chunks.push(part);
    cursor += part.length;
  };

  // Standard PDF binary comment header after version line.
  push(latin1ToBytes(`${headerLine}\n`));
  push(new Uint8Array([0x25, 0x81, 0x82, 0x83, 0x84, 0x0a]));

  const maxObjNums: number[] = objects.map((o) => o.objNum);
  const maxObjNum = maxObjNums.reduce((m, v) => Math.max(m, v), 0);
  const offsets = new Map<number, { offset: number; gen: number }>();

  const sorted = [...objects].sort((a, b) => a.objNum - b.objNum);
  for (const obj of sorted) {
    offsets.set(obj.objNum, { offset: cursor, gen: obj.genNum });
    push(latin1ToBytes(`${obj.objNum} ${obj.genNum} obj\n`));
    push(obj.bodyBytes);
    push(latin1ToBytes('\nendobj\n'));
  }

  const xrefOffset = cursor;
  const size = maxObjNum + 1;
  let xref = `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let n = 1; n < size; n += 1) {
    const entry = offsets.get(n);
    if (entry) {
      const offStr = String(entry.offset).padStart(10, '0');
      const genStr = String(entry.gen).padStart(5, '0');
      xref += `${offStr} ${genStr} n \n`;
    } else {
      xref += '0000000000 65535 f \n';
    }
  }
  push(latin1ToBytes(xref));

  const trailerParts: string[] = [`/Size ${size}`, `/Root ${rootRef}`];
  if (infoRef) trailerParts.push(`/Info ${infoRef}`);
  if (encryptRef) trailerParts.push(`/Encrypt ${encryptRef}`);
  if (fileIdHex) trailerParts.push(`/ID [<${fileIdHex}> <${fileIdHex}>]`);

  const trailer = `trailer\n<< ${trailerParts.join(' ')} >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  push(latin1ToBytes(trailer));

  const combined = concatBytes(chunks);
  const out = new Uint8Array(new ArrayBuffer(combined.length));
  out.set(combined, 0);
  return out;
}

export type EncryptPdfOptions = {
  userPassword: string;
  ownerPassword?: string;
  permissionsMask?: number;
  fileId?: Uint8Array;
};

/**
 * Encrypts a classic (non-object-stream) PDF byte buffer using ISO 32000-1
 * Standard Security Handler V=2, R=3 (RC4-128).
 */
export function encryptPdfBytesRC4_128(
  rawPdfBytes: Uint8Array,
  options: EncryptPdfOptions,
): Uint8Array<ArrayBuffer> {
  const parsed = parseClassicObjects(rawPdfBytes);
  if (!parsed.rootRef || parsed.objects.length === 0) {
    throw new Error('Could not locate classic PDF objects or trailer /Root');
  }

  const permissionsMask =
    options.permissionsMask !== undefined
      ? options.permissionsMask | 0
      : encodePdfPermissions({
          canPrint: true,
          canModify: false,
          canCopy: false,
          canAnnotate: false,
          canFillForms: false,
          canExtractAccessible: true,
          canAssemble: false,
          canPrintHighRes: false,
        });

  const fileId =
    options.fileId && options.fileId.length === 16
      ? new Uint8Array(options.fileId)
      : md5(rawPdfBytes);
  const fileIdHex = bytesToHex(fileId);

  const ownerPassword =
    options.ownerPassword && options.ownerPassword.length > 0
      ? options.ownerPassword
      : `${options.userPassword}-owner`;

  const ownerEntry = computeOwnerEntryR3(ownerPassword, options.userPassword);
  const fileKey = computeFileEncryptionKeyR3(
    options.userPassword,
    ownerEntry,
    permissionsMask,
    fileId,
    true,
  );
  const userEntry = computeUserEntryR3(fileKey, fileId);

  const encryptedObjects: ParsedIndirectObject[] = parsed.objects.map((obj) => ({
    objNum: obj.objNum,
    genNum: obj.genNum,
    bodyBytes: cryptObjectBody(obj, fileKey),
  }));

  const objNums: number[] = encryptedObjects.map((o) => o.objNum);
  const encryptObjNum = objNums.reduce((m, v) => Math.max(m, v), 0) + 1;
  const encryptDictStr =
    `<< /Filter /Standard /V 2 /R 3 /Length 128 /P ${permissionsMask} ` +
    `/O <${bytesToHex(ownerEntry)}> /U <${bytesToHex(userEntry)}> >>`;

  encryptedObjects.push({
    objNum: encryptObjNum,
    genNum: 0,
    bodyBytes: latin1ToBytes(encryptDictStr),
  });

  return assembleClassicPdf(
    parsed.headerLine,
    encryptedObjects,
    parsed.rootRef,
    parsed.infoRef,
    `${encryptObjNum} 0 R`,
    fileIdHex,
  );
}

/**
 * Pure-TS decryption helper for classic RC4-128 (V=2, R=3) PDFs.
 * Verifies the user-provided password first and throws on incorrect password.
 */
export function decryptPdfBytesRC4_128(
  encryptedPdfBytes: Uint8Array,
  password: string,
): { bytes: Uint8Array<ArrayBuffer>; matchedAs: 'user' | 'owner' } {
  const source = bytesToLatin1(encryptedPdfBytes);
  const encryptRefMatch = source.match(/\/Encrypt\s+(\d+)\s+(\d+)\s+R\b/);
  if (!encryptRefMatch) {
    throw new Error('PDF does not contain an /Encrypt reference');
  }
  const encryptObjNum = parseInt(encryptRefMatch[1], 10);
  const encryptGenNum = parseInt(encryptRefMatch[2], 10);
  const encryptDict = findIndirectObjectDict(source, encryptObjNum, encryptGenNum);
  if (!encryptDict) {
    throw new Error('Could not locate /Encrypt dictionary');
  }

  const version = parseDictInt(encryptDict, 'V');
  const revision = parseDictInt(encryptDict, 'R');
  const permissionsMask = parseDictInt(encryptDict, 'P');
  const encryptMetadata = parseDictBool(encryptDict, 'EncryptMetadata') ?? true;
  if (version !== 2 || revision !== 3 || permissionsMask === null) {
    throw new Error('Only Standard V=2 R=3 (RC4-128) is supported by the pure-TS helper');
  }

  const oMatch = encryptDict.match(/\/O\s*<([0-9a-fA-F]+)>/);
  const uMatch = encryptDict.match(/\/U\s*<([0-9a-fA-F]+)>/);
  const idMatch = source.match(/\/ID\s*\[\s*<([0-9a-fA-F]+)>/);
  if (!oMatch || !uMatch || !idMatch) {
    throw new Error('Missing /O, /U, or /ID entries in encrypted PDF');
  }

  const verification = verifyPasswordR3(
    password,
    hexToBytes(oMatch[1]),
    hexToBytes(uMatch[1]),
    permissionsMask,
    hexToBytes(idMatch[1]),
    encryptMetadata,
  );
  if (!verification.valid || !verification.fileKey || verification.matchedAs === 'none') {
    throw new Error('Incorrect password');
  }

  const parsed = parseClassicObjects(encryptedPdfBytes);
  if (!parsed.rootRef) {
    throw new Error('Missing trailer /Root reference');
  }

  const decryptedObjects: ParsedIndirectObject[] = parsed.objects
    .filter((obj) => obj.objNum !== encryptObjNum)
    .map((obj) => ({
      objNum: obj.objNum,
      genNum: obj.genNum,
      bodyBytes: cryptObjectBody(obj, verification.fileKey!),
    }));

  return {
    bytes: assembleClassicPdf(
      parsed.headerLine,
      decryptedObjects,
      parsed.rootRef,
      parsed.infoRef,
      null,
      parsed.fileIdHex,
    ),
    matchedAs: verification.matchedAs,
  };
}

/* -------------------------------------------------------------------------- */
/* Filename, Scaling, and Report Helpers                                      */
/* -------------------------------------------------------------------------- */

export function buildUnlockedFilename(originalName: string): string {
  const trimmed = originalName.trim();
  const baseName = trimmed.split(/[/\\]/).pop() ?? '';
  const withoutCtrl = baseName.replace(/[\u0000-\u001f\u007f]+/g, '');
  const sanitized = withoutCtrl.replace(/[<>:"/\\|?*]+/g, '-').trim();
  const stripped = sanitized.replace(/(?:\.pdf)+$/i, '').replace(/[-_\s]+$/g, '');
  const core = stripped.length > 0 ? stripped : 'document';
  const cleanCore = core.endsWith('-unlocked') ? core.slice(0, -'-unlocked'.length) : core;
  const finalBase = cleanCore.length > 0 ? cleanCore : 'document';
  return `${finalBase}-unlocked.pdf`;
}

export function computeCanvasDimensions(
  widthPt: number,
  heightPt: number,
  dpi: DpiOption,
  maxSidePx = 4200,
): { scale: number; widthPx: number; heightPx: number } {
  const safeW = Math.max(1, widthPt);
  const safeH = Math.max(1, heightPt);
  const desiredScale = dpi / 72;
  const rawW = safeW * desiredScale;
  const rawH = safeH * desiredScale;
  const longest = Math.max(rawW, rawH);
  const capFactor = longest > maxSidePx ? maxSidePx / longest : 1;
  const scale = desiredScale * capFactor;
  return {
    scale,
    widthPx: Math.max(1, Math.round(safeW * scale)),
    heightPx: Math.max(1, Math.round(safeH * scale)),
  };
}

export function buildUnlockReport(params: {
  before: PdfEncryptionInfo;
  after: PdfEncryptionInfo;
  pageCount: number;
  inputSizeBytes: number;
  outputSizeBytes: number;
  dpi: DpiOption;
  outputFilename: string;
}): UnlockReport {
  return {
    before: params.before,
    after: params.after,
    pageCount: params.pageCount,
    inputSizeBytes: params.inputSizeBytes,
    outputSizeBytes: params.outputSizeBytes,
    dpi: params.dpi,
    permissionsRestored: countRestrictedPermissions(params.before.permissions),
    outputFilename: params.outputFilename,
  };
}
