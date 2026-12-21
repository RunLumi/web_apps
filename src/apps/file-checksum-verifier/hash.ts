export type HashAlgo = 'CRC-32' | 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';

export type DigestFormat = 'hex-lower' | 'hex-upper' | 'base64';

export type AlgoStatus = 'non-crypto' | 'legacy' | 'recommended';

export type AlgoMeta = {
  id: HashAlgo;
  bits: number;
  bytes: number;
  hexLength: number;
  collisionBits: number;
  status: AlgoStatus;
  year: number;
};

export const HASH_ALGOS: readonly HashAlgo[] = [
  'CRC-32',
  'MD5',
  'SHA-1',
  'SHA-256',
  'SHA-384',
  'SHA-512',
];

export const ALGO_META: Record<HashAlgo, AlgoMeta> = {
  'CRC-32': {
    id: 'CRC-32',
    bits: 32,
    bytes: 4,
    hexLength: 8,
    collisionBits: 0,
    status: 'non-crypto',
    year: 1975,
  },
  MD5: {
    id: 'MD5',
    bits: 128,
    bytes: 16,
    hexLength: 32,
    collisionBits: 18,
    status: 'legacy',
    year: 1992,
  },
  'SHA-1': {
    id: 'SHA-1',
    bits: 160,
    bytes: 20,
    hexLength: 40,
    collisionBits: 63,
    status: 'legacy',
    year: 1995,
  },
  'SHA-256': {
    id: 'SHA-256',
    bits: 256,
    bytes: 32,
    hexLength: 64,
    collisionBits: 128,
    status: 'recommended',
    year: 2001,
  },
  'SHA-384': {
    id: 'SHA-384',
    bits: 384,
    bytes: 48,
    hexLength: 96,
    collisionBits: 192,
    status: 'recommended',
    year: 2001,
  },
  'SHA-512': {
    id: 'SHA-512',
    bits: 512,
    bytes: 64,
    hexLength: 128,
    collisionBits: 256,
    status: 'recommended',
    year: 2001,
  },
};

export const MAX_FILE_COUNT = 25;
export const MAX_FILE_BYTES = 100_000_000;
export const MAX_TEXT_BYTES = 2_000_000;
export const MAX_MANIFEST_BYTES = 500_000;

export type DigestSet = Record<HashAlgo, Uint8Array>;
export type HexDigestSet = Record<HashAlgo, string>;

export type ChecksumFormatKind = 'gnu' | 'bsd' | 'hex' | 'base64' | 'invalid';

export type ParsedExpected = {
  normalizedHex: string | null;
  algo: HashAlgo | null;
  filename: string | null;
  format: ChecksumFormatKind;
  rawNormalized: string;
};

export type VerificationStatus = 'empty' | 'invalid' | 'match' | 'mismatch';

export type VerificationResult = {
  status: VerificationStatus;
  algo: HashAlgo | null;
  expectedHex: string | null;
  actualHex: string | null;
  expectedFilename: string | null;
  format: ChecksumFormatKind;
};

export type ManifestEntry = {
  hash: string;
  algo: HashAlgo | null;
  filename: string;
  line: number;
  format: 'gnu' | 'bsd' | 'raw';
};

const utf8Encoder = new TextEncoder();

export function utf8Bytes(text: string): Uint8Array {
  return utf8Encoder.encode(text);
}

const HEX_DIGITS = '0123456789abcdef';

export function bytesToHex(bytes: Uint8Array, uppercase = false): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    out += HEX_DIGITS[(b >>> 4) & 0x0f] + HEX_DIGITS[b & 0x0f];
  }
  return uppercase ? out.toUpperCase() : out;
}

export function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length === 0 || hex.length % 2 !== 0) return null;
  if (!/^[0-9a-fA-F]+$/.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += B64_CHARS[(triplet >>> 18) & 0x3f];
    out += B64_CHARS[(triplet >>> 12) & 0x3f];
    out += has1 ? B64_CHARS[(triplet >>> 6) & 0x3f] : '=';
    out += has2 ? B64_CHARS[triplet & 0x3f] : '=';
  }
  return out;
}

function base64ToBytes(raw: string): Uint8Array | null {
  const cleaned = raw.trim();
  if (!cleaned || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned) || cleaned.length % 4 !== 0) {
    return null;
  }
  const pad = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  const outLen = (cleaned.length / 4) * 3 - pad;
  const out = new Uint8Array(outLen);
  let pos = 0;
  for (let i = 0; i < cleaned.length; i += 4) {
    const c0 = B64_CHARS.indexOf(cleaned[i]);
    const c1 = B64_CHARS.indexOf(cleaned[i + 1]);
    const c2 = cleaned[i + 2] === '=' ? 0 : B64_CHARS.indexOf(cleaned[i + 2]);
    const c3 = cleaned[i + 3] === '=' ? 0 : B64_CHARS.indexOf(cleaned[i + 3]);
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) return null;
    const triplet = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    if (pos < outLen) out[pos++] = (triplet >>> 16) & 0xff;
    if (pos < outLen) out[pos++] = (triplet >>> 8) & 0xff;
    if (pos < outLen) out[pos++] = triplet & 0xff;
  }
  return out;
}

export function formatDigest(bytes: Uint8Array, format: DigestFormat): string {
  if (format === 'base64') return bytesToBase64(bytes);
  return bytesToHex(bytes, format === 'hex-upper');
}

export function constantTimeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i += 1) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

// ---------- CRC-32 (IEEE 802.3, polynomial 0xedb88320) ----------
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let bit = 0; bit < 8; bit += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function crc32Number(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function crc32Bytes(data: Uint8Array): Uint8Array {
  const value = crc32Number(data);
  const out = new Uint8Array(4);
  const view = new DataView(out.buffer);
  view.setUint32(0, value, false);
  return out;
}

// ---------- MD5 (RFC 1321) ----------
const MD5_SHIFTS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_TABLE = new Uint32Array(64);
for (let i = 0; i < 64; i += 1) {
  MD5_TABLE[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
}

function rotl32(value: number, shift: number): number {
  return ((value << shift) | (value >>> (32 - shift))) >>> 0;
}

export function md5Bytes(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(data);
  buf[data.length] = 0x80;
  const view = new DataView(buf.buffer);
  const lowBits = bitLen >>> 0;
  const highBits = Math.floor(bitLen / 0x100000000) >>> 0;
  view.setUint32(paddedLen - 8, lowBits, true);
  view.setUint32(paddedLen - 4, highBits, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;
  const words = new Uint32Array(16);

  for (let offset = 0; offset < paddedLen; offset += 64) {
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
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) % 16;
      }
      const next = (a + (f >>> 0) + MD5_TABLE[i] + words[g]) >>> 0;
      a = d;
      d = c;
      c = b;
      b = (b + rotl32(next, MD5_SHIFTS[i])) >>> 0;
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

// ---------- SHA-1 (FIPS 180-4) ----------
export function sha1Bytes(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(data);
  buf[data.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000) >>> 0, false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 80; i += 1) {
      w[i] = rotl32(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    for (let i = 0; i < 80; i += 1) {
      let f = 0;
      let k = 0;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const temp = (rotl32(a, 5) + (f >>> 0) + e + k + w[i]) >>> 0;
      e = d;
      d = c;
      c = rotl32(b, 30);
      b = a;
      a = temp;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  const out = new Uint8Array(20);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  return out;
}

// ---------- SHA-256 (FIPS 180-4) ----------
function firstPrimes(count: number): number[] {
  const primes: number[] = [];
  let candidate = 2;
  while (primes.length < count) {
    let isPrime = true;
    for (const p of primes) {
      if (p * p > candidate) break;
      if (candidate % p === 0) {
        isPrime = false;
        break;
      }
    }
    if (isPrime) primes.push(candidate);
    candidate += 1;
  }
  return primes;
}

function fracToU32(value: number): number {
  return Math.floor((value - Math.floor(value)) * 0x100000000) >>> 0;
}

const SHA256_PRIMES = firstPrimes(64);
const SHA256_INIT = SHA256_PRIMES.slice(0, 8).map((p) => fracToU32(Math.sqrt(p)));
const SHA256_K = new Uint32Array(SHA256_PRIMES.map((p) => fracToU32(Math.cbrt(p))));

function rotr32(value: number, shift: number): number {
  return ((value >>> shift) | (value << (32 - shift))) >>> 0;
}

export function sha256Bytes(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(data);
  buf[data.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000) >>> 0, false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = SHA256_INIT[0];
  let h1 = SHA256_INIT[1];
  let h2 = SHA256_INIT[2];
  let h3 = SHA256_INIT[3];
  let h4 = SHA256_INIT[4];
  let h5 = SHA256_INIT[5];
  let h6 = SHA256_INIT[6];
  let h7 = SHA256_INIT[7];
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr32(w[i - 15], 7) ^ rotr32(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr32(w[i - 2], 17) ^ rotr32(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const s1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + (ch >>> 0) + SHA256_K[i] + w[i]) >>> 0;
      const s0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + (maj >>> 0)) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

export async function computeBytesDigests(bytes: Uint8Array): Promise<DigestSet> {
  const crc = crc32Bytes(bytes);
  const md5 = md5Bytes(bytes);
  const subtle = typeof globalThis.crypto !== 'undefined' ? globalThis.crypto.subtle : undefined;
  if (subtle) {
    const bufferCopy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const [s1, s256, s384, s512] = await Promise.all([
      subtle.digest('SHA-1', bufferCopy),
      subtle.digest('SHA-256', bufferCopy),
      subtle.digest('SHA-384', bufferCopy),
      subtle.digest('SHA-512', bufferCopy),
    ]);
    return {
      'CRC-32': crc,
      MD5: md5,
      'SHA-1': new Uint8Array(s1),
      'SHA-256': new Uint8Array(s256),
      'SHA-384': new Uint8Array(s384),
      'SHA-512': new Uint8Array(s512),
    };
  }
  throw new Error('subtle-unavailable');
}

export function digestsToHexMap(digests: DigestSet, uppercase = false): HexDigestSet {
  return {
    'CRC-32': bytesToHex(digests['CRC-32'], uppercase),
    MD5: bytesToHex(digests.MD5, uppercase),
    'SHA-1': bytesToHex(digests['SHA-1'], uppercase),
    'SHA-256': bytesToHex(digests['SHA-256'], uppercase),
    'SHA-384': bytesToHex(digests['SHA-384'], uppercase),
    'SHA-512': bytesToHex(digests['SHA-512'], uppercase),
  };
}

export function detectAlgoByHexLength(hex: string): HashAlgo | null {
  switch (hex.length) {
    case 8:
      return 'CRC-32';
    case 32:
      return 'MD5';
    case 40:
      return 'SHA-1';
    case 64:
      return 'SHA-256';
    case 96:
      return 'SHA-384';
    case 128:
      return 'SHA-512';
    default:
      return null;
  }
}

export function detectAlgoByByteLength(length: number): HashAlgo | null {
  switch (length) {
    case 4:
      return 'CRC-32';
    case 16:
      return 'MD5';
    case 20:
      return 'SHA-1';
    case 32:
      return 'SHA-256';
    case 48:
      return 'SHA-384';
    case 64:
      return 'SHA-512';
    default:
      return null;
  }
}

function parseAlgoPrefix(label: string): HashAlgo | null {
  const norm = label.toUpperCase().replace(/[\s_-]+/g, '');
  if (norm === 'CRC32') return 'CRC-32';
  if (norm === 'MD5') return 'MD5';
  if (norm === 'SHA1') return 'SHA-1';
  if (norm === 'SHA256') return 'SHA-256';
  if (norm === 'SHA384') return 'SHA-384';
  if (norm === 'SHA512') return 'SHA-512';
  return null;
}

export function parseExpectedChecksum(raw: string): ParsedExpected {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { normalizedHex: null, algo: null, filename: null, format: 'invalid', rawNormalized: '' };
  }

  // BSD style: SHA256 (file.zip) = <hex>
  const bsdMatch = trimmed.match(/^(CRC-?32|MD5|SHA-?1|SHA-?256|SHA-?384|SHA-?512)\s*\((.+?)\)\s*=\s*([0-9a-fA-F]+)$/i);
  if (bsdMatch) {
    const hex = bsdMatch[3].toLowerCase();
    const algoFromLen = detectAlgoByHexLength(hex);
    const algoFromPrefix = parseAlgoPrefix(bsdMatch[1]);
    return {
      normalizedHex: hex,
      algo: algoFromLen ?? algoFromPrefix,
      filename: bsdMatch[2].trim(),
      format: 'bsd',
      rawNormalized: hex,
    };
  }

  // GNU coreutils style: <hex>  <filename> or <hex> *<filename>
  const gnuMatch = trimmed.match(/^([0-9a-fA-F]{8,128})(?:\s+\*?|\t+\*?)(.+)$/);
  if (gnuMatch) {
    const hex = gnuMatch[1].toLowerCase();
    const algo = detectAlgoByHexLength(hex);
    if (algo) {
      return {
        normalizedHex: hex,
        algo,
        filename: gnuMatch[2].trim(),
        format: 'gnu',
        rawNormalized: hex,
      };
    }
  }

  // Optional label prefix like "sha256:..." or "0x..."
  let candidate = trimmed;
  let hintAlgo: HashAlgo | null = null;
  const labelMatch = candidate.match(/^(crc-?32|md5|sha-?1|sha-?256|sha-?384|sha-?512)\s*[:=]\s*(.+)$/i);
  if (labelMatch) {
    hintAlgo = parseAlgoPrefix(labelMatch[1]);
    candidate = labelMatch[2].trim();
  } else if (/^0x/i.test(candidate)) {
    candidate = candidate.slice(2);
  }

  // Plain hex (allow whitespace or colons inside hex pairs like "AB:CD:...")
  const compactHex = candidate.replace(/[\s:]+/g, '');
  if (/^[0-9a-fA-F]+$/.test(compactHex)) {
    const lower = compactHex.toLowerCase();
    const algo = detectAlgoByHexLength(lower) ?? (hintAlgo && ALGO_META[hintAlgo].hexLength === lower.length ? hintAlgo : null);
    if (algo) {
      return {
        normalizedHex: lower,
        algo,
        filename: null,
        format: 'hex',
        rawNormalized: lower,
      };
    }
  }

  // Base64 digest fallback
  const b64Bytes = base64ToBytes(candidate);
  if (b64Bytes) {
    const algo = detectAlgoByByteLength(b64Bytes.length);
    if (algo) {
      const hex = bytesToHex(b64Bytes, false);
      return {
        normalizedHex: hex,
        algo,
        filename: null,
        format: 'base64',
        rawNormalized: hex,
      };
    }
  }

  return { normalizedHex: null, algo: null, filename: null, format: 'invalid', rawNormalized: trimmed };
}

export function verifyDigest(actualHexMap: HexDigestSet, expectedRaw: string): VerificationResult {
  if (!expectedRaw.trim()) {
    return {
      status: 'empty',
      algo: null,
      expectedHex: null,
      actualHex: null,
      expectedFilename: null,
      format: 'invalid',
    };
  }
  const parsed = parseExpectedChecksum(expectedRaw);
  if (!parsed.normalizedHex || !parsed.algo) {
    return {
      status: 'invalid',
      algo: null,
      expectedHex: null,
      actualHex: null,
      expectedFilename: null,
      format: 'invalid',
    };
  }
  const actual = actualHexMap[parsed.algo].toLowerCase();
  const match = constantTimeEqual(actual, parsed.normalizedHex);
  return {
    status: match ? 'match' : 'mismatch',
    algo: parsed.algo,
    expectedHex: parsed.normalizedHex,
    actualHex: actual,
    expectedFilename: parsed.filename,
    format: parsed.format,
  };
}

export function parseManifest(text: string): ManifestEntry[] {
  const lines = text.split(/\r?\n/);
  const entries: ManifestEntry[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    const parsed = parseExpectedChecksum(line);
    if (!parsed.normalizedHex || !parsed.algo) continue;
    entries.push({
      hash: parsed.normalizedHex,
      algo: parsed.algo,
      filename: parsed.filename ?? '',
      line: i + 1,
      format: parsed.format === 'gnu' || parsed.format === 'bsd' ? parsed.format : 'raw',
    });
  }
  return entries;
}

export function normalizeFilename(name: string): string {
  const trimmed = name.trim().replace(/\\/g, '/').replace(/^\.\//, '');
  const parts = trimmed.split('/');
  return parts[parts.length - 1] || trimmed;
}

export function matchManifestEntry(
  filename: string,
  entries: readonly ManifestEntry[],
): ManifestEntry | null {
  const target = normalizeFilename(filename);
  const exact = entries.find((e) => e.filename && normalizeFilename(e.filename) === target);
  if (exact) return exact;
  const caseFold = entries.find(
    (e) => e.filename && normalizeFilename(e.filename).toLowerCase() === target.toLowerCase(),
  );
  if (caseFold) return caseFold;
  if (entries.length === 1 && !entries[0].filename) return entries[0];
  return null;
}

export function buildSumManifest(
  rows: readonly { filename: string; hex: string }[],
  uppercase = false,
): string {
  return (
    rows
      .map((r) => `${uppercase ? r.hex.toUpperCase() : r.hex.toLowerCase()}  ${r.filename}`)
      .join('\n') + (rows.length > 0 ? '\n' : '')
  );
}

function sanitizeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export type CsvReportRow = {
  filename: string;
  sizeBytes: number;
  digests: HexDigestSet;
  status: string;
  matchedAlgo: string;
};

export function buildCsvReport(rows: readonly CsvReportRow[]): string {
  const header = [
    'filename',
    'size_bytes',
    'crc32',
    'md5',
    'sha1',
    'sha256',
    'sha384',
    'sha512',
    'verification_status',
    'matched_algorithm',
  ].join(',');
  const lines = rows.map((row) =>
    [
      sanitizeCsvCell(row.filename),
      String(row.sizeBytes),
      sanitizeCsvCell(row.digests['CRC-32']),
      sanitizeCsvCell(row.digests.MD5),
      sanitizeCsvCell(row.digests['SHA-1']),
      sanitizeCsvCell(row.digests['SHA-256']),
      sanitizeCsvCell(row.digests['SHA-384']),
      sanitizeCsvCell(row.digests['SHA-512']),
      sanitizeCsvCell(row.status),
      sanitizeCsvCell(row.matchedAlgo),
    ].join(','),
  );
  return [header, ...lines].join('\n') + '\n';
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
