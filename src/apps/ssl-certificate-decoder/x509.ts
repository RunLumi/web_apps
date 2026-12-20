// Pure TypeScript ASN.1 DER + X.509 v3 certificate decoder with SHA-256 & SHA-1.
// Zero React/DOM/Node/network dependencies so it runs identically in browsers and Node 24.

export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const EXPIRING_SOON_DAYS = 30;

export type InputFormat = 'pem' | 'der-hex' | 'der-base64';

export type ParseErrorCode =
  | 'empty'
  | 'limit'
  | 'private-key'
  | 'invalid-pem'
  | 'invalid-der'
  | 'invalid-encoding'
  | 'no-certificate';

export type CertStatus = 'valid' | 'expiring-soon' | 'expired' | 'not-yet-valid';

export type WarningCode =
  | 'expired'
  | 'not-yet-valid'
  | 'expiring-soon'
  | 'weak-key'
  | 'sha1-sig'
  | 'md5-sig'
  | 'self-signed';

export type RdnEntry = {
  oid: string;
  shortName: string;
  value: string;
};

export type DistinguishedName = {
  rdns: RdnEntry[];
  formatted: string;
  canonical: string;
  cn: string;
  o: string;
};

export type SanEntry = {
  type: 'DNS' | 'IP' | 'URI' | 'email' | 'other';
  value: string;
};

export type BasicConstraintsInfo = {
  isCa: boolean;
  pathLen: number | null;
};

export type AiaInfo = {
  ocspUrls: string[];
  caIssuerUrls: string[];
};

export type PublicKeyInfo = {
  algorithmOid: string;
  algorithm: string;
  keySizeBits: number | null;
  curveName: string | null;
  weakKey: boolean;
};

export type CertificateExtension = {
  oid: string;
  name: string;
  critical: boolean;
  summary: string;
};

export type DecodedCertificate = {
  index: number;
  rawSizeBytes: number;
  version: 1 | 2 | 3;
  serialNumberHex: string;
  signatureAlgorithmOid: string;
  signatureAlgorithm: string;
  signatureAlgorithmWarning: 'sha1' | 'md5' | null;
  issuer: DistinguishedName;
  subject: DistinguishedName;
  notBefore: string;
  notAfter: string;
  notBeforeMs: number;
  notAfterMs: number;
  validityDays: number;
  daysRemaining: number;
  validityProgress: number;
  status: CertStatus;
  publicKey: PublicKeyInfo;
  isSelfSigned: boolean;
  sha256Fingerprint: string;
  sha1Fingerprint: string;
  extensions: CertificateExtension[];
  san: SanEntry[];
  basicConstraints: BasicConstraintsInfo | null;
  keyUsage: string[];
  extKeyUsage: string[];
  subjectKeyIdentifier: string | null;
  authorityKeyIdentifier: string | null;
  crlUrls: string[];
  aia: AiaInfo;
  warnings: WarningCode[];
  pem: string;
};

export type ChainLink = {
  childIndex: number;
  issuerIndex: number;
  dnMatch: boolean;
  keyIdMatch: boolean | null;
  issuerIsCa: boolean | null;
  linked: boolean;
};

export type ParsedCertChain = {
  format: InputFormat;
  certificates: DecodedCertificate[];
  chainLinks: ChainLink[];
};

export type ParseResult =
  | { ok: true; data: ParsedCertChain }
  | { ok: false; error: ParseErrorCode };

export type DerParseResult =
  | { ok: true; cert: DecodedCertificate }
  | { ok: false; error: ParseErrorCode };

type DerElement = {
  tag: number;
  tagClass: number;
  constructed: boolean;
  tagNumber: number;
  headerLength: number;
  contentOffset: number;
  contentLength: number;
  totalLength: number;
  start: number;
  end: number;
  valueBytes: Uint8Array;
};

const MS_PER_DAY = 86_400_000;

const OID_NAMES: Record<string, string> = {
  // Signature algorithms
  '1.2.840.113549.1.1.1': 'RSA',
  '1.2.840.113549.1.1.2': 'md2WithRSAEncryption',
  '1.2.840.113549.1.1.4': 'md5WithRSAEncryption',
  '1.2.840.113549.1.1.5': 'sha1WithRSAEncryption',
  '1.2.840.113549.1.1.10': 'RSASSA-PSS',
  '1.2.840.113549.1.1.11': 'sha256WithRSAEncryption',
  '1.2.840.113549.1.1.12': 'sha384WithRSAEncryption',
  '1.2.840.113549.1.1.13': 'sha512WithRSAEncryption',
  '1.2.840.113549.1.1.14': 'sha224WithRSAEncryption',
  '1.2.840.10045.4.1': 'ecdsa-with-SHA1',
  '1.2.840.10045.4.3.1': 'ecdsa-with-SHA224',
  '1.2.840.10045.4.3.2': 'ecdsa-with-SHA256',
  '1.2.840.10045.4.3.3': 'ecdsa-with-SHA384',
  '1.2.840.10045.4.3.4': 'ecdsa-with-SHA512',
  '1.2.840.10040.4.1': 'DSA',
  '1.2.840.10040.4.3': 'dsa-with-sha1',
  '1.3.101.110': 'X25519',
  '1.3.101.111': 'X448',
  '1.3.101.112': 'Ed25519',
  '1.3.101.113': 'Ed448',
  // EC public key & curves
  '1.2.840.10045.2.1': 'EC',
  '1.2.840.10045.3.1.7': 'P-256 (prime256v1)',
  '1.3.132.0.34': 'P-384 (secp384r1)',
  '1.3.132.0.35': 'P-521 (secp521r1)',
  '1.3.132.0.10': 'secp256k1',
  // Extensions
  '2.5.29.14': 'Subject Key Identifier',
  '2.5.29.15': 'Key Usage',
  '2.5.29.17': 'Subject Alternative Name',
  '2.5.29.18': 'Issuer Alternative Name',
  '2.5.29.19': 'Basic Constraints',
  '2.5.29.31': 'CRL Distribution Points',
  '2.5.29.32': 'Certificate Policies',
  '2.5.29.35': 'Authority Key Identifier',
  '2.5.29.37': 'Extended Key Usage',
  '1.3.6.1.5.5.7.1.1': 'Authority Information Access',
  '1.3.6.1.4.1.11129.2.4.2': 'SCT List (Certificate Transparency)',
  // AIA access methods
  '1.3.6.1.5.5.7.48.1': 'OCSP',
  '1.3.6.1.5.5.7.48.2': 'CA Issuers',
};

const DN_SHORT_NAMES: Record<string, string> = {
  '2.5.4.3': 'CN',
  '2.5.4.4': 'SN',
  '2.5.4.5': 'serialNumber',
  '2.5.4.6': 'C',
  '2.5.4.7': 'L',
  '2.5.4.8': 'ST',
  '2.5.4.9': 'street',
  '2.5.4.10': 'O',
  '2.5.4.11': 'OU',
  '2.5.4.12': 'title',
  '2.5.4.15': 'businessCategory',
  '2.5.4.17': 'postalCode',
  '2.5.4.42': 'GN',
  '2.5.4.97': 'organizationIdentifier',
  '1.2.840.113549.1.9.1': 'emailAddress',
  '0.9.2342.19200300.100.1.1': 'UID',
  '0.9.2342.19200300.100.1.25': 'DC',
  '1.3.6.1.4.1.311.60.2.1.3': 'jurisdictionC',
};

const EKU_NAMES: Record<string, string> = {
  '1.3.6.1.5.5.7.3.1': 'serverAuth',
  '1.3.6.1.5.5.7.3.2': 'clientAuth',
  '1.3.6.1.5.5.7.3.3': 'codeSigning',
  '1.3.6.1.5.5.7.3.4': 'emailProtection',
  '1.3.6.1.5.5.7.3.8': 'timeStamping',
  '1.3.6.1.5.5.7.3.9': 'OCSPSigning',
  '2.5.29.37.0': 'anyExtendedKeyUsage',
};

const CURVE_BITS: Record<string, number> = {
  '1.2.840.10045.3.1.7': 256,
  '1.3.132.0.34': 384,
  '1.3.132.0.35': 521,
  '1.3.132.0.10': 256,
};

const KEY_USAGE_BITS: string[] = [
  'digitalSignature',
  'nonRepudiation',
  'keyEncipherment',
  'dataEncipherment',
  'keyAgreement',
  'keyCertSign',
  'cRLSign',
  'encipherOnly',
  'decipherOnly',
];

const SHA256_K: Uint32Array = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

function rotl(value: number, bits: number): number {
  return (value << bits) | (value >>> (32 - bits));
}

export function sha256(input: Uint8Array): Uint8Array {
  const len = input.length;
  const bitLen = len * 8;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(input);
  buf[len] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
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
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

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

export function sha1(input: Uint8Array): Uint8Array {
  const len = input.length;
  const bitLen = len * 8;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(input);
  buf[len] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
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
      w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let i = 0; i < 80; i += 1) {
      let f: number;
      let k: number;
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
      const temp = (rotl(a, 5) + f + e + k + w[i]) >>> 0;
      e = d;
      d = c;
      c = rotl(b, 30);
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

export function bytesToHex(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 1) {
    parts.push(bytes[i].toString(16).toUpperCase().padStart(2, '0'));
  }
  return parts.join('');
}

export function bytesToColonHex(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 1) {
    parts.push(bytes[i].toString(16).toUpperCase().padStart(2, '0'));
  }
  return parts.join(':');
}

export function hexToBytes(raw: string): Uint8Array | null {
  const cleaned = raw.replaceAll(/[\s:,\-]/g, '').replace(/^0x/i, '');
  if (cleaned.length === 0 || cleaned.length % 2 !== 0) return null;
  if (!/^[0-9a-fA-F]+$/.test(cleaned)) return null;
  const out = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_LOOKUP: Int8Array = new Int8Array(128).fill(-1);
for (let i = 0; i < B64_CHARS.length; i += 1) {
  B64_LOOKUP[B64_CHARS.charCodeAt(i)] = i;
}

export function base64Encode(bytes: Uint8Array): string {
  const out: string[] = [];
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < len;
    const has2 = i + 2 < len;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    out.push(B64_CHARS[(b0 >>> 2) & 0x3f]);
    out.push(B64_CHARS[((b0 & 0x03) << 4) | ((b1 >>> 4) & 0x0f)]);
    out.push(has1 ? B64_CHARS[((b1 & 0x0f) << 2) | ((b2 >>> 6) & 0x03)] : '=');
    out.push(has2 ? B64_CHARS[b2 & 0x3f] : '=');
  }
  return out.join('');
}

export function base64Decode(raw: string): Uint8Array | null {
  const cleaned = raw.replaceAll(/\s+/g, '');
  if (cleaned.length === 0 || cleaned.length % 4 !== 0) return null;
  let padding = 0;
  if (cleaned.endsWith('==')) padding = 2;
  else if (cleaned.endsWith('=')) padding = 1;
  const outLen = (cleaned.length / 4) * 3 - padding;
  const out = new Uint8Array(outLen);
  let outPos = 0;
  for (let i = 0; i < cleaned.length; i += 4) {
    const c0 = cleaned.charCodeAt(i);
    const c1 = cleaned.charCodeAt(i + 1);
    const c2 = cleaned.charCodeAt(i + 2);
    const c3 = cleaned.charCodeAt(i + 3);
    if (c0 > 127 || c1 > 127 || c2 > 127 || c3 > 127) return null;
    const v0 = B64_LOOKUP[c0];
    const v1 = B64_LOOKUP[c1];
    const v2 = c2 === 61 && i + 2 >= cleaned.length - padding ? 0 : B64_LOOKUP[c2];
    const v3 = c3 === 61 && i + 3 >= cleaned.length - padding ? 0 : B64_LOOKUP[c3];
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return null;
    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    if (outPos < outLen) out[outPos++] = (triple >>> 16) & 0xff;
    if (outPos < outLen) out[outPos++] = (triple >>> 8) & 0xff;
    if (outPos < outLen) out[outPos++] = triple & 0xff;
  }
  return out;
}

export function wrapPem(der: Uint8Array): string {
  const b64 = base64Encode(der);
  const lines: string[] = ['-----BEGIN CERTIFICATE-----'];
  for (let i = 0; i < b64.length; i += 64) {
    lines.push(b64.slice(i, i + 64));
  }
  lines.push('-----END CERTIFICATE-----');
  return lines.join('\n');
}

export function bytesToPemOrText(bytes: Uint8Array): string {
  // Check if buffer looks like printable PEM text; otherwise convert binary DER to PEM.
  const limit = Math.min(bytes.length, 512);
  let asciiCount = 0;
  for (let i = 0; i < limit; i += 1) {
    const b = bytes[i];
    if ((b >= 0x20 && b <= 0x7e) || b === 0x09 || b === 0x0a || b === 0x0d) {
      asciiCount += 1;
    }
  }
  if (limit > 0 && asciiCount === limit) {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  return bytesToColonHex(bytes);
}

function parseDerElement(bytes: Uint8Array, offset: number, limit: number): DerElement | null {
  if (offset >= limit || offset < 0) return null;
  const first = bytes[offset];
  const tagClass = (first >>> 6) & 0x03;
  const constructed = (first & 0x20) !== 0;
  let tagNumber = first & 0x1f;
  let pos = offset + 1;

  if (tagNumber === 0x1f) {
    tagNumber = 0;
    let count = 0;
    while (true) {
      if (pos >= limit || count >= 4) return null;
      const b = bytes[pos++];
      tagNumber = (tagNumber << 7) | (b & 0x7f);
      count += 1;
      if ((b & 0x80) === 0) break;
    }
  }

  if (pos >= limit) return null;
  const lenByte = bytes[pos++];
  let contentLength = 0;

  if ((lenByte & 0x80) === 0) {
    contentLength = lenByte;
  } else {
    const numOctets = lenByte & 0x7f;
    // Reject indefinite length (0) and unreasonably large length fields.
    if (numOctets === 0 || numOctets > 4 || pos + numOctets > limit) return null;
    for (let i = 0; i < numOctets; i += 1) {
      contentLength = contentLength * 256 + bytes[pos++];
    }
    if (contentLength < 0 || !Number.isSafeInteger(contentLength)) return null;
  }

  const contentOffset = pos;
  const end = contentOffset + contentLength;
  if (end > limit) return null;

  return {
    tag: first,
    tagClass,
    constructed,
    tagNumber,
    headerLength: contentOffset - offset,
    contentOffset,
    contentLength,
    totalLength: end - offset,
    start: offset,
    end,
    valueBytes: bytes.subarray(contentOffset, end),
  };
}

function parseDerChildren(bytes: Uint8Array, start: number, end: number): DerElement[] | null {
  const children: DerElement[] = [];
  let pos = start;
  while (pos < end) {
    const el = parseDerElement(bytes, pos, end);
    if (!el) return null;
    children.push(el);
    pos = el.end;
  }
  return children;
}

function decodeOid(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const first = bytes[0];
  const arcs: string[] = [];
  if (first < 40) {
    arcs.push('0', String(first));
  } else if (first < 80) {
    arcs.push('1', String(first - 40));
  } else {
    arcs.push('2', String(first - 80));
  }
  let i = 1;
  while (i < bytes.length) {
    let val = 0n;
    while (i < bytes.length) {
      const b = bytes[i++];
      val = (val << 7n) | BigInt(b & 0x7f);
      if ((b & 0x80) === 0) break;
    }
    arcs.push(val.toString(10));
  }
  return arcs.join('.');
}

function decodeDerString(el: DerElement): string {
  const data = el.valueBytes;
  if (el.tag === 0x0c) {
    // UTF8String
    return new TextDecoder('utf-8', { fatal: false }).decode(data);
  }
  if (el.tag === 0x1e) {
    // BMPString (UTF-16BE)
    let out = '';
    for (let i = 0; i + 1 < data.length; i += 2) {
      out += String.fromCharCode((data[i] << 8) | data[i + 1]);
    }
    return out;
  }
  if (el.tag === 0x1c) {
    // UniversalString (UTF-32BE)
    let out = '';
    for (let i = 0; i + 3 < data.length; i += 4) {
      const cp =
        ((data[i] << 24) | (data[i + 1] << 16) | (data[i + 2] << 8) | data[i + 3]) >>> 0;
      if (cp <= 0x10ffff) out += String.fromCodePoint(cp);
    }
    return out;
  }
  // PrintableString (0x13), IA5String (0x16), T61String (0x14), VisibleString (0x1a), NumericString (0x12)
  let out = '';
  for (let i = 0; i < data.length; i += 1) {
    out += String.fromCharCode(data[i]);
  }
  return out;
}

function decodeAsn1Time(el: DerElement): Date | null {
  const raw = decodeDerString(el).trim();
  if (el.tag === 0x17) {
    // UTCTime: YYMMDDHHMM[SS](Z|[+-]HHMM)
    const m = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(Z|[+-]\d{4})?$/.exec(raw);
    if (!m) return null;
    const yy = Number.parseInt(m[1], 10);
    const year = yy >= 50 ? 1900 + yy : 2000 + yy;
    const month = Number.parseInt(m[2], 10);
    const day = Number.parseInt(m[3], 10);
    const hour = Number.parseInt(m[4], 10);
    const minute = Number.parseInt(m[5], 10);
    const second = m[6] ? Number.parseInt(m[6], 10) : 0;
    const tz = m[7] ?? 'Z';
    return buildValidatedUtcDate(year, month, day, hour, minute, second, tz);
  }
  if (el.tag === 0x18) {
    // GeneralizedTime: YYYYMMDDHHMM[SS][.fff](Z|[+-]HHMM)
    const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\.\d+)?(Z|[+-]\d{4})?$/.exec(raw);
    if (!m) return null;
    const year = Number.parseInt(m[1], 10);
    const month = Number.parseInt(m[2], 10);
    const day = Number.parseInt(m[3], 10);
    const hour = Number.parseInt(m[4], 10);
    const minute = Number.parseInt(m[5], 10);
    const second = m[6] ? Number.parseInt(m[6], 10) : 0;
    const tz = m[7] ?? 'Z';
    return buildValidatedUtcDate(year, month, day, hour, minute, second, tz);
  }
  return null;
}

function buildValidatedUtcDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  tz: string,
): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  const baseMs = Date.UTC(year, month - 1, day, hour, minute, second);
  const check = new Date(baseMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  if (tz === 'Z' || tz === '') return check;
  const sign = tz.startsWith('-') ? -1 : 1;
  const tzH = Number.parseInt(tz.slice(1, 3), 10);
  const tzM = Number.parseInt(tz.slice(3, 5), 10);
  const offsetMs = sign * (tzH * 60 + tzM) * 60_000;
  return new Date(baseMs - offsetMs);
}

function stripLeadingZero(bytes: Uint8Array): Uint8Array {
  let start = 0;
  while (start < bytes.length - 1 && bytes[start] === 0x00) {
    start += 1;
  }
  return bytes.subarray(start);
}

function countUnsignedBits(bytes: Uint8Array): number {
  const trimmed = stripLeadingZero(bytes);
  if (trimmed.length === 0) return 0;
  let first = trimmed[0];
  if (first === 0) return 0;
  let bits = 0;
  while (first > 0) {
    bits += 1;
    first >>>= 1;
  }
  return bits + (trimmed.length - 1) * 8;
}

function decodeBitStringInfo(bytes: Uint8Array): { unusedBits: number; data: Uint8Array } | null {
  if (bytes.length < 1) return null;
  const unusedBits = bytes[0];
  if (unusedBits > 7) return null;
  return { unusedBits, data: bytes.subarray(1) };
}

function decodeIntegerSmall(bytes: Uint8Array): number {
  let val = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    val = val * 256 + bytes[i];
  }
  return val;
}

function decodeAlgorithmIdentifier(
  bytes: Uint8Array,
  el: DerElement,
): { oid: string; name: string; paramEl: DerElement | null } | null {
  if (el.tag !== 0x30) return null;
  const parts = parseDerChildren(bytes, el.contentOffset, el.end);
  if (!parts || parts.length === 0 || parts[0].tag !== 0x06) return null;
  const oid = decodeOid(parts[0].valueBytes);
  return {
    oid,
    name: OID_NAMES[oid] ?? oid,
    paramEl: parts.length > 1 ? parts[1] : null,
  };
}

function parseDistinguishedName(bytes: Uint8Array, el: DerElement): DistinguishedName | null {
  if (el.tag !== 0x30) return null;
  const rdnSeqs = parseDerChildren(bytes, el.contentOffset, el.end);
  if (!rdnSeqs) return null;
  const rdns: RdnEntry[] = [];
  for (const rdnSet of rdnSeqs) {
    if (rdnSet.tag !== 0x31) continue;
    const atvs = parseDerChildren(bytes, rdnSet.contentOffset, rdnSet.end);
    if (!atvs) continue;
    for (const atv of atvs) {
      if (atv.tag !== 0x30) continue;
      const pair = parseDerChildren(bytes, atv.contentOffset, atv.end);
      if (!pair || pair.length < 2 || pair[0].tag !== 0x06) continue;
      const oid = decodeOid(pair[0].valueBytes);
      const shortName = DN_SHORT_NAMES[oid] ?? oid;
      const value = decodeDerString(pair[1]);
      rdns.push({ oid, shortName, value });
    }
  }
  const formatted = rdns.map((r) => `${r.shortName}=${r.value}`).join(', ');
  const canonical = rdns
    .map((r) => `${r.oid}:${r.value.trim().toLowerCase()}`)
    .sort()
    .join('|');
  const cn = rdns.find((r) => r.shortName === 'CN')?.value ?? '';
  const o = rdns.find((r) => r.shortName === 'O')?.value ?? '';
  return { rdns, formatted, canonical, cn, o };
}

function formatIpBytes(bytes: Uint8Array): string {
  if (bytes.length === 4) {
    return `${bytes[0]}.${bytes[1]}.${bytes[2]}.${bytes[3]}`;
  }
  if (bytes.length === 16) {
    const groups: number[] = [];
    for (let i = 0; i < 16; i += 2) {
      groups.push((bytes[i] << 8) | bytes[i + 1]);
    }
    // Compress the longest contiguous run of zeros (RFC 5952 style).
    let bestStart = -1;
    let bestLen = 0;
    let curStart = -1;
    let curLen = 0;
    for (let i = 0; i < groups.length; i += 1) {
      if (groups[i] === 0) {
        if (curStart === -1) curStart = i;
        curLen += 1;
        if (curLen > bestLen) {
          bestStart = curStart;
          bestLen = curLen;
        }
      } else {
        curStart = -1;
        curLen = 0;
      }
    }
    if (bestLen > 1) {
      const left = groups
        .slice(0, bestStart)
        .map((g) => g.toString(16))
        .join(':');
      const right = groups
        .slice(bestStart + bestLen)
        .map((g) => g.toString(16))
        .join(':');
      return `${left}::${right}`;
    }
    return groups.map((g) => g.toString(16)).join(':');
  }
  return bytesToColonHex(bytes);
}

function parseSanExtension(extBytes: Uint8Array): SanEntry[] {
  const outer = parseDerElement(extBytes, 0, extBytes.length);
  if (!outer || outer.tag !== 0x30) return [];
  const items = parseDerChildren(extBytes, outer.contentOffset, outer.end);
  if (!items) return [];
  const result: SanEntry[] = [];
  for (const item of items) {
    if (item.tagClass !== 2) continue;
    if (item.tagNumber === 2) {
      result.push({ type: 'DNS', value: decodeDerString(item) });
    } else if (item.tagNumber === 7) {
      result.push({ type: 'IP', value: formatIpBytes(item.valueBytes) });
    } else if (item.tagNumber === 6) {
      result.push({ type: 'URI', value: decodeDerString(item) });
    } else if (item.tagNumber === 1) {
      result.push({ type: 'email', value: decodeDerString(item) });
    } else {
      result.push({ type: 'other', value: bytesToColonHex(item.valueBytes) });
    }
  }
  return result;
}

function parseBasicConstraints(extBytes: Uint8Array): BasicConstraintsInfo | null {
  const outer = parseDerElement(extBytes, 0, extBytes.length);
  if (!outer || outer.tag !== 0x30) return null;
  const items = parseDerChildren(extBytes, outer.contentOffset, outer.end);
  if (!items) return null;
  let isCa = false;
  let pathLen: number | null = null;
  for (const item of items) {
    if (item.tag === 0x01 && item.valueBytes.length > 0) {
      isCa = item.valueBytes[0] !== 0;
    } else if (item.tag === 0x02) {
      pathLen = decodeIntegerSmall(item.valueBytes);
    }
  }
  return { isCa, pathLen };
}

function parseKeyUsage(extBytes: Uint8Array): string[] {
  const el = parseDerElement(extBytes, 0, extBytes.length);
  if (!el || el.tag !== 0x03) return [];
  const info = decodeBitStringInfo(el.valueBytes);
  if (!info) return [];
  const totalBits = info.data.length * 8 - info.unusedBits;
  const out: string[] = [];
  for (let bit = 0; bit < Math.min(totalBits, KEY_USAGE_BITS.length); bit += 1) {
    const byteIdx = Math.floor(bit / 8);
    const bitMask = 0x80 >>> (bit % 8);
    if ((info.data[byteIdx] & bitMask) !== 0) {
      out.push(KEY_USAGE_BITS[bit]);
    }
  }
  return out;
}

function parseExtKeyUsage(extBytes: Uint8Array): string[] {
  const outer = parseDerElement(extBytes, 0, extBytes.length);
  if (!outer || outer.tag !== 0x30) return [];
  const items = parseDerChildren(extBytes, outer.contentOffset, outer.end);
  if (!items) return [];
  const out: string[] = [];
  for (const item of items) {
    if (item.tag !== 0x06) continue;
    const oid = decodeOid(item.valueBytes);
    out.push(EKU_NAMES[oid] ?? oid);
  }
  return out;
}

function parseSki(extBytes: Uint8Array): string | null {
  const el = parseDerElement(extBytes, 0, extBytes.length);
  if (!el || el.tag !== 0x04) return null;
  return bytesToColonHex(el.valueBytes);
}

function parseAki(extBytes: Uint8Array): string | null {
  const outer = parseDerElement(extBytes, 0, extBytes.length);
  if (!outer || outer.tag !== 0x30) return null;
  const items = parseDerChildren(extBytes, outer.contentOffset, outer.end);
  if (!items) return null;
  for (const item of items) {
    // keyIdentifier [0] IMPLICIT OCTET STRING
    if (item.tagClass === 2 && item.tagNumber === 0) {
      return bytesToColonHex(item.valueBytes);
    }
  }
  return null;
}

function parseCrlUrls(extBytes: Uint8Array): string[] {
  const outer = parseDerElement(extBytes, 0, extBytes.length);
  if (!outer || outer.tag !== 0x30) return [];
  const points = parseDerChildren(extBytes, outer.contentOffset, outer.end);
  if (!points) return [];
  const urls: string[] = [];
  for (const dp of points) {
    if (dp.tag !== 0x30) continue;
    const fields = parseDerChildren(extBytes, dp.contentOffset, dp.end);
    if (!fields) continue;
    for (const field of fields) {
      // distributionPoint [0]
      if (field.tagClass === 2 && field.tagNumber === 0) {
        const inner = parseDerChildren(extBytes, field.contentOffset, field.end);
        if (!inner) continue;
        for (const fn of inner) {
          // fullName [0]
          if (fn.tagClass === 2 && fn.tagNumber === 0) {
            const names = parseDerChildren(extBytes, fn.contentOffset, fn.end);
            if (!names) continue;
            for (const gn of names) {
              if (gn.tagClass === 2 && gn.tagNumber === 6) {
                urls.push(decodeDerString(gn));
              }
            }
          }
        }
      }
    }
  }
  return urls;
}

function parseAia(extBytes: Uint8Array): AiaInfo {
  const ocspUrls: string[] = [];
  const caIssuerUrls: string[] = [];
  const outer = parseDerElement(extBytes, 0, extBytes.length);
  if (!outer || outer.tag !== 0x30) return { ocspUrls, caIssuerUrls };
  const descs = parseDerChildren(extBytes, outer.contentOffset, outer.end);
  if (!descs) return { ocspUrls, caIssuerUrls };
  for (const desc of descs) {
    if (desc.tag !== 0x30) continue;
    const pair = parseDerChildren(extBytes, desc.contentOffset, desc.end);
    if (!pair || pair.length < 2 || pair[0].tag !== 0x06) continue;
    const methodOid = decodeOid(pair[0].valueBytes);
    const loc = pair[1];
    if (loc.tagClass === 2 && loc.tagNumber === 6) {
      const url = decodeDerString(loc);
      if (methodOid === '1.3.6.1.5.5.7.48.1') ocspUrls.push(url);
      else if (methodOid === '1.3.6.1.5.5.7.48.2') caIssuerUrls.push(url);
    }
  }
  return { ocspUrls, caIssuerUrls };
}

function parsePublicKeyInfo(bytes: Uint8Array, el: DerElement): PublicKeyInfo {
  const fallback: PublicKeyInfo = {
    algorithmOid: '',
    algorithm: 'Unknown',
    keySizeBits: null,
    curveName: null,
    weakKey: false,
  };
  if (el.tag !== 0x30) return fallback;
  const parts = parseDerChildren(bytes, el.contentOffset, el.end);
  if (!parts || parts.length < 2) return fallback;
  const alg = decodeAlgorithmIdentifier(bytes, parts[0]);
  if (!alg || parts[1].tag !== 0x03) return fallback;
  const bitString = decodeBitStringInfo(parts[1].valueBytes);
  if (!bitString) return fallback;

  let keySizeBits: number | null = null;
  let curveName: string | null = null;
  let weakKey = false;

  if (alg.oid === '1.2.840.113549.1.1.1' || alg.oid === '1.2.840.113549.1.1.10') {
    const rsaSeq = parseDerElement(bitString.data, 0, bitString.data.length);
    if (rsaSeq && rsaSeq.tag === 0x30) {
      const rsaFields = parseDerChildren(bitString.data, rsaSeq.contentOffset, rsaSeq.end);
      if (rsaFields && rsaFields.length >= 1 && rsaFields[0].tag === 0x02) {
        keySizeBits = countUnsignedBits(rsaFields[0].valueBytes);
      }
    }
    if (keySizeBits !== null && keySizeBits < 2048) {
      weakKey = true;
    }
  } else if (alg.oid === '1.2.840.10045.2.1') {
    if (alg.paramEl && alg.paramEl.tag === 0x06) {
      const curveOid = decodeOid(alg.paramEl.valueBytes);
      curveName = OID_NAMES[curveOid] ?? curveOid;
      keySizeBits = CURVE_BITS[curveOid] ?? null;
      if (keySizeBits !== null && keySizeBits < 256) weakKey = true;
    }
  } else if (alg.oid === '1.3.101.112') {
    keySizeBits = 256;
  } else if (alg.oid === '1.3.101.113') {
    keySizeBits = 448;
  } else if (alg.oid === '1.2.840.10040.4.1') {
    if (alg.paramEl && alg.paramEl.tag === 0x30) {
      const dsaParams = parseDerChildren(bytes, alg.paramEl.contentOffset, alg.paramEl.end);
      if (dsaParams && dsaParams.length >= 1 && dsaParams[0].tag === 0x02) {
        keySizeBits = countUnsignedBits(dsaParams[0].valueBytes);
        if (keySizeBits < 2048) weakKey = true;
      }
    }
  }

  return {
    algorithmOid: alg.oid,
    algorithm: alg.name,
    keySizeBits,
    curveName,
    weakKey,
  };
}

function getSigWarning(oid: string): 'sha1' | 'md5' | null {
  if (
    oid === '1.2.840.113549.1.1.5' ||
    oid === '1.2.840.10045.4.1' ||
    oid === '1.2.840.10040.4.3'
  ) {
    return 'sha1';
  }
  if (oid === '1.2.840.113549.1.1.4' || oid === '1.2.840.113549.1.1.2') {
    return 'md5';
  }
  return null;
}

export function parseCertificateDer(
  der: Uint8Array,
  now: Date = new Date(),
  certIndex: number = 0,
): DerParseResult {
  if (der.length === 0) return { ok: false, error: 'empty' };
  if (der.length > MAX_INPUT_BYTES) return { ok: false, error: 'limit' };

  const root = parseDerElement(der, 0, der.length);
  if (!root || root.tag !== 0x30 || root.end !== der.length) {
    return { ok: false, error: 'invalid-der' };
  }

  const certSeq = parseDerChildren(der, root.contentOffset, root.end);
  if (!certSeq || certSeq.length < 3) {
    return { ok: false, error: 'invalid-der' };
  }

  const tbsEl = certSeq[0];
  const sigAlgEl = certSeq[1];
  if (tbsEl.tag !== 0x30 || sigAlgEl.tag !== 0x30 || certSeq[2].tag !== 0x03) {
    return { ok: false, error: 'invalid-der' };
  }

  const tbsFields = parseDerChildren(der, tbsEl.contentOffset, tbsEl.end);
  if (!tbsFields || tbsFields.length < 6) {
    return { ok: false, error: 'invalid-der' };
  }

  let cursor = 0;
  let version: 1 | 2 | 3 = 1;
  if (tbsFields[0].tagClass === 2 && tbsFields[0].tagNumber === 0) {
    const vInner = parseDerElement(der, tbsFields[0].contentOffset, tbsFields[0].end);
    if (!vInner || vInner.tag !== 0x02) return { ok: false, error: 'invalid-der' };
    const vNum = decodeIntegerSmall(vInner.valueBytes) + 1;
    if (vNum === 1 || vNum === 2 || vNum === 3) {
      version = vNum;
    } else {
      return { ok: false, error: 'invalid-der' };
    }
    cursor = 1;
  }

  if (tbsFields.length - cursor < 6) {
    return { ok: false, error: 'invalid-der' };
  }

  const serialEl = tbsFields[cursor];
  const tbsSigAlgEl = tbsFields[cursor + 1];
  const issuerEl = tbsFields[cursor + 2];
  const validityEl = tbsFields[cursor + 3];
  const subjectEl = tbsFields[cursor + 4];
  const spkiEl = tbsFields[cursor + 5];

  if (serialEl.tag !== 0x02) return { ok: false, error: 'invalid-der' };
  const serialNumberHex = bytesToColonHex(stripLeadingZero(serialEl.valueBytes));

  const sigAlg = decodeAlgorithmIdentifier(der, sigAlgEl) ?? decodeAlgorithmIdentifier(der, tbsSigAlgEl);
  if (!sigAlg) return { ok: false, error: 'invalid-der' };

  const issuer = parseDistinguishedName(der, issuerEl);
  const subject = parseDistinguishedName(der, subjectEl);
  if (!issuer || !subject) return { ok: false, error: 'invalid-der' };

  if (validityEl.tag !== 0x30) return { ok: false, error: 'invalid-der' };
  const validityParts = parseDerChildren(der, validityEl.contentOffset, validityEl.end);
  if (!validityParts || validityParts.length < 2) return { ok: false, error: 'invalid-der' };
  const notBeforeDate = decodeAsn1Time(validityParts[0]);
  const notAfterDate = decodeAsn1Time(validityParts[1]);
  if (!notBeforeDate || !notAfterDate) return { ok: false, error: 'invalid-der' };

  const publicKey = parsePublicKeyInfo(der, spkiEl);

  const extensions: CertificateExtension[] = [];
  let san: SanEntry[] = [];
  let basicConstraints: BasicConstraintsInfo | null = null;
  let keyUsage: string[] = [];
  let extKeyUsage: string[] = [];
  let subjectKeyIdentifier: string | null = null;
  let authorityKeyIdentifier: string | null = null;
  let crlUrls: string[] = [];
  let aia: AiaInfo = { ocspUrls: [], caIssuerUrls: [] };

  for (let i = cursor + 6; i < tbsFields.length; i += 1) {
    const opt = tbsFields[i];
    if (opt.tagClass !== 2 || opt.tagNumber !== 3) continue;
    const extSeqEl = parseDerElement(der, opt.contentOffset, opt.end);
    if (!extSeqEl || extSeqEl.tag !== 0x30) continue;
    const extItems = parseDerChildren(der, extSeqEl.contentOffset, extSeqEl.end);
    if (!extItems) continue;
    for (const extItem of extItems) {
      if (extItem.tag !== 0x30) continue;
      const fields = parseDerChildren(der, extItem.contentOffset, extItem.end);
      if (!fields || fields.length < 2 || fields[0].tag !== 0x06) continue;
      const oid = decodeOid(fields[0].valueBytes);
      let critical = false;
      let valIdx = 1;
      if (fields[1].tag === 0x01 && fields.length >= 3) {
        critical = fields[1].valueBytes.length > 0 && fields[1].valueBytes[0] !== 0;
        valIdx = 2;
      }
      if (fields[valIdx].tag !== 0x04) continue;
      const valBytes = fields[valIdx].valueBytes;
      let summary = bytesToColonHex(valBytes.subarray(0, 24)) + (valBytes.length > 24 ? '...' : '');

      if (oid === '2.5.29.17') {
        san = parseSanExtension(valBytes);
        summary = san.map((s) => `${s.type}:${s.value}`).join(', ');
      } else if (oid === '2.5.29.19') {
        basicConstraints = parseBasicConstraints(valBytes);
        if (basicConstraints) {
          summary =
            `CA:${basicConstraints.isCa ? 'TRUE' : 'FALSE'}` +
            (basicConstraints.pathLen !== null ? `, pathLen:${basicConstraints.pathLen}` : '');
        }
      } else if (oid === '2.5.29.15') {
        keyUsage = parseKeyUsage(valBytes);
        summary = keyUsage.join(', ');
      } else if (oid === '2.5.29.37') {
        extKeyUsage = parseExtKeyUsage(valBytes);
        summary = extKeyUsage.join(', ');
      } else if (oid === '2.5.29.14') {
        subjectKeyIdentifier = parseSki(valBytes);
        summary = subjectKeyIdentifier ?? summary;
      } else if (oid === '2.5.29.35') {
        authorityKeyIdentifier = parseAki(valBytes);
        summary = authorityKeyIdentifier ?? summary;
      } else if (oid === '2.5.29.31') {
        crlUrls = parseCrlUrls(valBytes);
        summary = crlUrls.join(', ');
      } else if (oid === '1.3.6.1.5.5.7.1.1') {
        aia = parseAia(valBytes);
        const parts: string[] = [];
        for (const u of aia.ocspUrls) parts.push(`OCSP:${u}`);
        for (const u of aia.caIssuerUrls) parts.push(`CA:${u}`);
        summary = parts.join(', ');
      }

      extensions.push({
        oid,
        name: OID_NAMES[oid] ?? oid,
        critical,
        summary,
      });
    }
  }

  const nowMs = now.getTime();
  const notBeforeMs = notBeforeDate.getTime();
  const notAfterMs = notAfterDate.getTime();
  const totalMs = Math.max(1, notAfterMs - notBeforeMs);
  const validityDays = Math.round(totalMs / MS_PER_DAY);
  const daysRemaining = Math.floor((notAfterMs - nowMs) / MS_PER_DAY);
  const rawProgress = (nowMs - notBeforeMs) / totalMs;
  const validityProgress = Math.max(0, Math.min(1, rawProgress));

  let status: CertStatus = 'valid';
  if (nowMs < notBeforeMs) {
    status = 'not-yet-valid';
  } else if (nowMs > notAfterMs) {
    status = 'expired';
  } else if (daysRemaining <= EXPIRING_SOON_DAYS) {
    status = 'expiring-soon';
  }

  const sigWarn = getSigWarning(sigAlg.oid);
  const isSelfSigned =
    issuer.canonical.length > 0 &&
    issuer.canonical === subject.canonical &&
    (authorityKeyIdentifier === null ||
      subjectKeyIdentifier === null ||
      authorityKeyIdentifier === subjectKeyIdentifier);

  const warnings: WarningCode[] = [];
  if (status === 'expired') warnings.push('expired');
  if (status === 'not-yet-valid') warnings.push('not-yet-valid');
  if (status === 'expiring-soon') warnings.push('expiring-soon');
  if (publicKey.weakKey) warnings.push('weak-key');
  if (sigWarn === 'sha1') warnings.push('sha1-sig');
  if (sigWarn === 'md5') warnings.push('md5-sig');
  if (isSelfSigned) warnings.push('self-signed');

  const cert: DecodedCertificate = {
    index: certIndex,
    rawSizeBytes: der.length,
    version,
    serialNumberHex,
    signatureAlgorithmOid: sigAlg.oid,
    signatureAlgorithm: sigAlg.name,
    signatureAlgorithmWarning: sigWarn,
    issuer,
    subject,
    notBefore: notBeforeDate.toISOString(),
    notAfter: notAfterDate.toISOString(),
    notBeforeMs,
    notAfterMs,
    validityDays,
    daysRemaining,
    validityProgress,
    status,
    publicKey,
    isSelfSigned,
    sha256Fingerprint: bytesToColonHex(sha256(der)),
    sha1Fingerprint: bytesToColonHex(sha1(der)),
    extensions,
    san,
    basicConstraints,
    keyUsage,
    extKeyUsage,
    subjectKeyIdentifier,
    authorityKeyIdentifier,
    crlUrls,
    aia,
    warnings,
    pem: wrapPem(der),
  };

  return { ok: true, cert };
}

export function verifyChainLinks(certs: readonly DecodedCertificate[]): ChainLink[] {
  const links: ChainLink[] = [];
  for (let i = 0; i < certs.length - 1; i += 1) {
    const child = certs[i];
    const issuer = certs[i + 1];
    const dnMatch =
      child.issuer.canonical.length > 0 && child.issuer.canonical === issuer.subject.canonical;
    const keyIdMatch =
      child.authorityKeyIdentifier !== null && issuer.subjectKeyIdentifier !== null
        ? child.authorityKeyIdentifier === issuer.subjectKeyIdentifier
        : null;
    const issuerIsCa = issuer.basicConstraints ? issuer.basicConstraints.isCa : null;
    const linked = dnMatch && keyIdMatch !== false && issuerIsCa !== false;
    links.push({
      childIndex: i,
      issuerIndex: i + 1,
      dnMatch,
      keyIdMatch,
      issuerIsCa,
      linked,
    });
  }
  return links;
}

export function parseCertificateInput(input: string, now: Date = new Date()): ParseResult {
  if (input.length > MAX_INPUT_BYTES) {
    return { ok: false, error: 'limit' };
  }
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }

  // Detect PEM blocks
  if (trimmed.includes('-----BEGIN ')) {
    const certRegex = /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/g;
    const matches: string[] = [];
    let match: RegExpExecArray | null = certRegex.exec(trimmed);
    while (match !== null) {
      matches.push(match[1]);
      match = certRegex.exec(trimmed);
    }

    if (matches.length === 0) {
      if (/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/.test(trimmed)) {
        return { ok: false, error: 'private-key' };
      }
      if (trimmed.includes('-----BEGIN CERTIFICATE-----')) {
        return { ok: false, error: 'invalid-pem' };
      }
      return { ok: false, error: 'no-certificate' };
    }

    const certificates: DecodedCertificate[] = [];
    for (let i = 0; i < matches.length; i += 1) {
      const der = base64Decode(matches[i]);
      if (!der) return { ok: false, error: 'invalid-pem' };
      const parsed = parseCertificateDer(der, now, i);
      if (!parsed.ok) return { ok: false, error: parsed.error };
      certificates.push(parsed.cert);
    }

    return {
      ok: true,
      data: {
        format: 'pem',
        certificates,
        chainLinks: verifyChainLinks(certificates),
      },
    };
  }

  // Try raw hex DER (must start with 30 and contain only hex + separators)
  const hexBytes = hexToBytes(trimmed);
  if (hexBytes && hexBytes.length > 0 && hexBytes[0] === 0x30) {
    const parsed = parseCertificateDer(hexBytes, now, 0);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    return {
      ok: true,
      data: {
        format: 'der-hex',
        certificates: [parsed.cert],
        chainLinks: [],
      },
    };
  }

  // Try raw Base64 DER
  const b64Bytes = base64Decode(trimmed);
  if (b64Bytes && b64Bytes.length > 0) {
    const parsed = parseCertificateDer(b64Bytes, now, 0);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    return {
      ok: true,
      data: {
        format: 'der-base64',
        certificates: [parsed.cert],
        chainLinks: [],
      },
    };
  }

  return { ok: false, error: 'invalid-encoding' };
}

export function formatCertificateText(cert: DecodedCertificate): string {
  const lines: string[] = [
    `Certificate #${cert.index + 1} (X.509 v${cert.version})`,
    `Subject:             ${cert.subject.formatted || '(empty)'}`,
    `Issuer:              ${cert.issuer.formatted || '(empty)'}`,
    `Serial Number:       ${cert.serialNumberHex}`,
    `Signature Algorithm: ${cert.signatureAlgorithm} (${cert.signatureAlgorithmOid})`,
    `Not Before:          ${cert.notBefore}`,
    `Not After:           ${cert.notAfter}`,
    `Status:              ${cert.status} (${cert.daysRemaining} days remaining)`,
    `Public Key:          ${cert.publicKey.algorithm}` +
      (cert.publicKey.keySizeBits ? ` ${cert.publicKey.keySizeBits}-bit` : '') +
      (cert.publicKey.curveName ? ` [${cert.publicKey.curveName}]` : ''),
    `Self-Signed:         ${cert.isSelfSigned ? 'yes' : 'no'}`,
    `SHA-256 Fingerprint: ${cert.sha256Fingerprint}`,
    `SHA-1 Fingerprint:   ${cert.sha1Fingerprint}`,
  ];
  if (cert.san.length > 0) {
    lines.push(`SANs:                ${cert.san.map((s) => `${s.type}:${s.value}`).join(', ')}`);
  }
  if (cert.basicConstraints) {
    lines.push(
      `Basic Constraints:   CA=${cert.basicConstraints.isCa}` +
        (cert.basicConstraints.pathLen !== null ? `, pathLen=${cert.basicConstraints.pathLen}` : ''),
    );
  }
  if (cert.keyUsage.length > 0) {
    lines.push(`Key Usage:           ${cert.keyUsage.join(', ')}`);
  }
  if (cert.extKeyUsage.length > 0) {
    lines.push(`Extended Key Usage:  ${cert.extKeyUsage.join(', ')}`);
  }
  if (cert.subjectKeyIdentifier) {
    lines.push(`Subject Key ID:      ${cert.subjectKeyIdentifier}`);
  }
  if (cert.authorityKeyIdentifier) {
    lines.push(`Authority Key ID:    ${cert.authorityKeyIdentifier}`);
  }
  if (cert.crlUrls.length > 0) {
    lines.push(`CRL URLs:            ${cert.crlUrls.join(', ')}`);
  }
  if (cert.aia.ocspUrls.length > 0) {
    lines.push(`AIA OCSP:            ${cert.aia.ocspUrls.join(', ')}`);
  }
  if (cert.aia.caIssuerUrls.length > 0) {
    lines.push(`AIA CA Issuers:      ${cert.aia.caIssuerUrls.join(', ')}`);
  }
  return lines.join('\n');
}

export function formatChainSummaryJson(parsed: ParsedCertChain): string {
  const payload = {
    format: parsed.format,
    certificateCount: parsed.certificates.length,
    certificates: parsed.certificates.map((c) => ({
      index: c.index,
      version: c.version,
      serialNumber: c.serialNumberHex,
      signatureAlgorithm: c.signatureAlgorithm,
      signatureAlgorithmOid: c.signatureAlgorithmOid,
      subject: c.subject.formatted,
      issuer: c.issuer.formatted,
      notBefore: c.notBefore,
      notAfter: c.notAfter,
      validityDays: c.validityDays,
      daysRemaining: c.daysRemaining,
      status: c.status,
      isSelfSigned: c.isSelfSigned,
      publicKey: {
        algorithm: c.publicKey.algorithm,
        keySizeBits: c.publicKey.keySizeBits,
        curveName: c.publicKey.curveName,
        weakKey: c.publicKey.weakKey,
      },
      fingerprints: {
        sha256: c.sha256Fingerprint,
        sha1: c.sha1Fingerprint,
      },
      san: c.san,
      basicConstraints: c.basicConstraints,
      keyUsage: c.keyUsage,
      extKeyUsage: c.extKeyUsage,
      subjectKeyIdentifier: c.subjectKeyIdentifier,
      authorityKeyIdentifier: c.authorityKeyIdentifier,
      crlUrls: c.crlUrls,
      aia: c.aia,
      warnings: c.warnings,
    })),
    chainLinks: parsed.chainLinks,
  };
  return JSON.stringify(payload, null, 2);
}

// ============================================================================
// Compact ASN.1 DER X.509 Certificate Builder (used for real built-in samples
// and deterministic unit tests — parsed by the exact same decoder above).
// ============================================================================

function concatBytes(chunks: readonly Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

function derLen(length: number): Uint8Array {
  if (length < 128) return new Uint8Array([length]);
  const bytes: number[] = [];
  let n = length;
  while (n > 0) {
    bytes.unshift(n & 0xff);
    n = Math.floor(n / 256);
  }
  return new Uint8Array([0x80 | bytes.length, ...bytes]);
}

function derTlv(tag: number, content: Uint8Array): Uint8Array {
  return concatBytes([new Uint8Array([tag]), derLen(content.length), content]);
}

function derSeq(items: readonly Uint8Array[]): Uint8Array {
  return derTlv(0x30, concatBytes(items));
}

function derSet(items: readonly Uint8Array[]): Uint8Array {
  return derTlv(0x31, concatBytes(items));
}

function derCtx(tagNum: number, content: Uint8Array, constructed: boolean = true): Uint8Array {
  return derTlv((constructed ? 0xa0 : 0x80) | tagNum, content);
}

function derInt(bytes: Uint8Array): Uint8Array {
  const needsZero = bytes.length > 0 && (bytes[0] & 0x80) !== 0;
  const payload = needsZero ? concatBytes([new Uint8Array([0]), bytes]) : bytes;
  return derTlv(0x02, payload);
}

function derBool(value: boolean): Uint8Array {
  return derTlv(0x01, new Uint8Array([value ? 0xff : 0x00]));
}

function derOctet(bytes: Uint8Array): Uint8Array {
  return derTlv(0x04, bytes);
}

function derBitString(bytes: Uint8Array, unusedBits: number = 0): Uint8Array {
  return derTlv(0x03, concatBytes([new Uint8Array([unusedBits]), bytes]));
}

function derAscii(tag: number, text: string): Uint8Array {
  const buf = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    buf[i] = text.charCodeAt(i) & 0x7f;
  }
  return derTlv(tag, buf);
}

function derUtf8(text: string): Uint8Array {
  return derTlv(0x0c, new TextEncoder().encode(text));
}

function encodeOidBytes(oid: string): Uint8Array {
  const parts = oid.split('.').map((p) => BigInt(p));
  const out: number[] = [Number(parts[0] * 40n + parts[1])];
  for (let i = 2; i < parts.length; i += 1) {
    let val = parts[i];
    if (val === 0n) {
      out.push(0);
      continue;
    }
    const enc: number[] = [];
    while (val > 0n) {
      enc.push(Number(val & 0x7fn));
      val >>= 7n;
    }
    enc.reverse();
    for (let j = 0; j < enc.length - 1; j += 1) {
      enc[j] |= 0x80;
    }
    out.push(...enc);
  }
  return derTlv(0x06, new Uint8Array(out));
}

function derName(attrs: readonly { oid: string; value: string; printable?: boolean }[]): Uint8Array {
  const rdns: Uint8Array[] = attrs.map((a) =>
    derSet([
      derSeq([
        encodeOidBytes(a.oid),
        a.printable ? derAscii(0x13, a.value) : derUtf8(a.value),
      ]),
    ]),
  );
  return derSeq(rdns);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function derTime(iso: string, forceGeneralized: boolean = false): Uint8Array {
  const d = new Date(iso);
  const yyyy = d.getUTCFullYear();
  const rest =
    pad2(d.getUTCMonth() + 1) +
    pad2(d.getUTCDate()) +
    pad2(d.getUTCHours()) +
    pad2(d.getUTCMinutes()) +
    pad2(d.getUTCSeconds()) +
    'Z';
  if (!forceGeneralized && yyyy >= 1950 && yyyy < 2050) {
    return derAscii(0x17, pad2(yyyy % 100) + rest);
  }
  return derAscii(0x18, String(yyyy) + rest);
}

function buildKeyUsageBytes(bits: readonly number[]): { bytes: Uint8Array; unused: number } {
  let maxBit = 0;
  for (const b of bits) if (b > maxBit) maxBit = b;
  const numBytes = Math.floor(maxBit / 8) + 1;
  const buf = new Uint8Array(numBytes);
  for (const b of bits) {
    buf[Math.floor(b / 8)] |= 0x80 >>> (b % 8);
  }
  const unused = 7 - (maxBit % 8);
  return { bytes: buf, unused };
}

function buildExt(oid: string, critical: boolean, value: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [encodeOidBytes(oid)];
  if (critical) parts.push(derBool(true));
  parts.push(derOctet(value));
  return derSeq(parts);
}

export type SampleCertSpec = {
  version?: 1 | 2 | 3;
  serialHex: string;
  sigAlgOid: string;
  issuer: readonly { oid: string; value: string; printable?: boolean }[];
  subject: readonly { oid: string; value: string; printable?: boolean }[];
  notBefore: string;
  notAfter: string;
  forceGeneralizedTime?: boolean;
  keyType: 'rsa' | 'ec' | 'ed25519';
  rsaBits?: number;
  ecCurveOid?: string;
  san?: readonly (
    | { type: 'DNS'; value: string }
    | { type: 'URI'; value: string }
    | { type: 'email'; value: string }
    | { type: 'IP'; bytes: readonly number[] }
  )[];
  basicConstraints?: { isCa: boolean; pathLen?: number; critical?: boolean };
  keyUsageBits?: readonly number[];
  ekuOids?: readonly string[];
  skiHex?: string;
  akiHex?: string;
  crlUrls?: readonly string[];
  ocspUrls?: readonly string[];
  caIssuerUrls?: readonly string[];
};

export function buildDerCertificate(spec: SampleCertSpec): Uint8Array {
  const version = spec.version ?? 3;
  const serialBytes = hexToBytes(spec.serialHex) ?? new Uint8Array([1]);
  const sigAlg = derSeq([encodeOidBytes(spec.sigAlgOid), derTlv(0x05, new Uint8Array([]))]);

  let spki: Uint8Array;
  if (spec.keyType === 'rsa') {
    const bits = spec.rsaBits ?? 2048;
    const modLen = Math.ceil(bits / 8);
    const mod = new Uint8Array(modLen);
    // Set highest bit so exact bit length equals rsaBits.
    const rem = bits % 8;
    mod[0] = rem === 0 ? 0x80 : 1 << (rem - 1);
    mod[modLen - 1] = 0x01;
    const rsaPub = derSeq([derInt(mod), derInt(new Uint8Array([0x01, 0x00, 0x01]))]);
    spki = derSeq([
      derSeq([encodeOidBytes('1.2.840.113549.1.1.1'), derTlv(0x05, new Uint8Array([]))]),
      derBitString(rsaPub),
    ]);
  } else if (spec.keyType === 'ec') {
    const curveOid = spec.ecCurveOid ?? '1.2.840.10045.3.1.7';
    const point = new Uint8Array(65);
    point[0] = 0x04;
    point[1] = 0xab;
    point[64] = 0xcd;
    spki = derSeq([
      derSeq([encodeOidBytes('1.2.840.10045.2.1'), encodeOidBytes(curveOid)]),
      derBitString(point),
    ]);
  } else {
    const edKey = new Uint8Array(32);
    edKey[0] = 0x42;
    edKey[31] = 0x99;
    spki = derSeq([derSeq([encodeOidBytes('1.3.101.112')]), derBitString(edKey)]);
  }

  const tbsParts: Uint8Array[] = [];
  if (version > 1) {
    tbsParts.push(derCtx(0, derInt(new Uint8Array([version - 1]))));
  }
  tbsParts.push(
    derInt(serialBytes),
    sigAlg,
    derName(spec.issuer),
    derSeq([
      derTime(spec.notBefore, spec.forceGeneralizedTime),
      derTime(spec.notAfter, spec.forceGeneralizedTime),
    ]),
    derName(spec.subject),
    spki,
  );

  const exts: Uint8Array[] = [];
  if (spec.basicConstraints) {
    const bcItems: Uint8Array[] = [];
    if (spec.basicConstraints.isCa) bcItems.push(derBool(true));
    if (spec.basicConstraints.pathLen !== undefined) {
      bcItems.push(derInt(new Uint8Array([spec.basicConstraints.pathLen])));
    }
    exts.push(buildExt('2.5.29.19', spec.basicConstraints.critical ?? true, derSeq(bcItems)));
  }
  if (spec.keyUsageBits && spec.keyUsageBits.length > 0) {
    const { bytes: kuBytes, unused } = buildKeyUsageBytes(spec.keyUsageBits);
    exts.push(buildExt('2.5.29.15', true, derBitString(kuBytes, unused)));
  }
  if (spec.ekuOids && spec.ekuOids.length > 0) {
    exts.push(buildExt('2.5.29.37', false, derSeq(spec.ekuOids.map((o) => encodeOidBytes(o)))));
  }
  if (spec.skiHex) {
    const skiBytes = hexToBytes(spec.skiHex) ?? new Uint8Array([1, 2, 3]);
    exts.push(buildExt('2.5.29.14', false, derOctet(skiBytes)));
  }
  if (spec.akiHex) {
    const akiBytes = hexToBytes(spec.akiHex) ?? new Uint8Array([1, 2, 3]);
    exts.push(buildExt('2.5.29.35', false, derSeq([derCtx(0, akiBytes, false)])));
  }
  if (spec.san && spec.san.length > 0) {
    const gns: Uint8Array[] = spec.san.map((s) => {
      if (s.type === 'DNS') return derCtx(2, new TextEncoder().encode(s.value), false);
      if (s.type === 'URI') return derCtx(6, new TextEncoder().encode(s.value), false);
      if (s.type === 'email') return derCtx(1, new TextEncoder().encode(s.value), false);
      return derCtx(7, new Uint8Array(s.bytes), false);
    });
    exts.push(buildExt('2.5.29.17', false, derSeq(gns)));
  }
  if (spec.crlUrls && spec.crlUrls.length > 0) {
    const dps = spec.crlUrls.map((u) =>
      derSeq([derCtx(0, derCtx(0, derCtx(6, new TextEncoder().encode(u), false)))]),
    );
    exts.push(buildExt('2.5.29.31', false, derSeq(dps)));
  }
  if (
    (spec.ocspUrls && spec.ocspUrls.length > 0) ||
    (spec.caIssuerUrls && spec.caIssuerUrls.length > 0)
  ) {
    const descs: Uint8Array[] = [];
    for (const u of spec.ocspUrls ?? []) {
      descs.push(
        derSeq([
          encodeOidBytes('1.3.6.1.5.5.7.48.1'),
          derCtx(6, new TextEncoder().encode(u), false),
        ]),
      );
    }
    for (const u of spec.caIssuerUrls ?? []) {
      descs.push(
        derSeq([
          encodeOidBytes('1.3.6.1.5.5.7.48.2'),
          derCtx(6, new TextEncoder().encode(u), false),
        ]),
      );
    }
    exts.push(buildExt('1.3.6.1.5.5.7.1.1', false, derSeq(descs)));
  }

  if (version === 3 && exts.length > 0) {
    tbsParts.push(derCtx(3, derSeq(exts)));
  }

  const tbs = derSeq(tbsParts);
  const sigPlaceholder = new Uint8Array(32);
  sigPlaceholder[0] = 0x55;
  sigPlaceholder[31] = 0xaa;
  return derSeq([tbs, sigAlg, derBitString(sigPlaceholder)]);
}

const SAMPLE_INTERMEDIATE_DN = [
  { oid: '2.5.4.6', value: 'US', printable: true },
  { oid: '2.5.4.10', value: 'RunLumi Trust Demo' },
  { oid: '2.5.4.3', value: 'RunLumi Demo Intermediate CA' },
];

const SAMPLE_ROOT_DN = [
  { oid: '2.5.4.6', value: 'US', printable: true },
  { oid: '2.5.4.10', value: 'RunLumi Trust Demo' },
  { oid: '2.5.4.3', value: 'RunLumi Demo Root CA' },
];

export function buildSampleChainPem(): string {
  const leafDer = buildDerCertificate({
    version: 3,
    serialHex: '04A2B1C3D4E5F607',
    sigAlgOid: '1.2.840.113549.1.1.11',
    issuer: SAMPLE_INTERMEDIATE_DN,
    subject: [
      { oid: '2.5.4.6', value: 'US', printable: true },
      { oid: '2.5.4.10', value: 'RunLumi Example Inc.' },
      { oid: '2.5.4.3', value: 'app.runlumi.example' },
    ],
    notBefore: '2026-01-01T00:00:00Z',
    notAfter: '2027-06-01T23:59:59Z',
    keyType: 'rsa',
    rsaBits: 2048,
    san: [
      { type: 'DNS', value: 'app.runlumi.example' },
      { type: 'DNS', value: '*.runlumi.example' },
      { type: 'IP', bytes: [203, 0, 113, 10] },
      {
        type: 'IP',
        bytes: [0x20, 0x01, 0x0d, 0xb8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x10],
      },
      { type: 'URI', value: 'https://runlumi.example/api' },
      { type: 'email', value: 'security@runlumi.example' },
    ],
    basicConstraints: { isCa: false, critical: true },
    keyUsageBits: [0, 2],
    ekuOids: ['1.3.6.1.5.5.7.3.1', '1.3.6.1.5.5.7.3.2'],
    skiHex: 'A1B2C3D4E5F60718293A4B5C6D7E8F90',
    akiHex: '112233445566778899AABBCCDDEEFF00',
    crlUrls: ['http://crl.runlumi.example/intermediate.crl'],
    ocspUrls: ['http://ocsp.runlumi.example'],
    caIssuerUrls: ['http://ca.runlumi.example/intermediate.crt'],
  });

  const intermediateDer = buildDerCertificate({
    version: 3,
    serialHex: '018899AABBCCDDEE',
    sigAlgOid: '1.2.840.10045.4.3.2',
    issuer: SAMPLE_ROOT_DN,
    subject: SAMPLE_INTERMEDIATE_DN,
    notBefore: '2024-01-01T00:00:00Z',
    notAfter: '2034-01-01T00:00:00Z',
    keyType: 'ec',
    ecCurveOid: '1.2.840.10045.3.1.7',
    basicConstraints: { isCa: true, pathLen: 0, critical: true },
    keyUsageBits: [0, 5, 6],
    skiHex: '112233445566778899AABBCCDDEEFF00',
    akiHex: 'F0E1D2C3B4A5968778695A4B3C2D1E0F',
    crlUrls: ['http://crl.runlumi.example/root.crl'],
  });

  return `${wrapPem(leafDer)}\n${wrapPem(intermediateDer)}`;
}

export function buildExpiredSelfSignedPem(): string {
  const dn = [
    { oid: '2.5.4.6', value: 'VN', printable: true },
    { oid: '2.5.4.10', value: 'Legacy Lab' },
    { oid: '2.5.4.3', value: 'legacy.internal.local' },
  ];
  const der = buildDerCertificate({
    version: 3,
    serialHex: '7F00AA55',
    sigAlgOid: '1.2.840.113549.1.1.5',
    issuer: dn,
    subject: dn,
    notBefore: '2020-01-01T00:00:00Z',
    notAfter: '2021-01-01T00:00:00Z',
    keyType: 'rsa',
    rsaBits: 1024,
    san: [{ type: 'DNS', value: 'legacy.internal.local' }],
    basicConstraints: { isCa: true, critical: true },
    keyUsageBits: [0, 2, 5],
    skiHex: 'DEADBEEFCAFEBABE',
    akiHex: 'DEADBEEFCAFEBABE',
  });
  return wrapPem(der);
}
