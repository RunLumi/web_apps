export type HmacAlgo = 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';
export type OutputFormat = 'hex' | 'base64' | 'base64url';

export const MAX_MESSAGE_BYTES = 1_000_000;
export const MAX_SECRET_BYTES = 65_536;

const encoder = new TextEncoder();

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return globalThis.btoa(binary);
}

function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeSignature(bytes: Uint8Array, format: OutputFormat): string {
  switch (format) {
    case 'hex':
      return toHex(bytes);
    case 'base64':
      return toBase64(bytes);
    case 'base64url':
      return toBase64Url(bytes);
  }
}

/**
 * Compares two UTF-8 strings in constant time with respect to the longer byte
 * length using an XOR accumulator, without early-returning on mismatch.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Prepares a pasted signature for comparison: trims whitespace, drops a header
 * prefix that names the selected algorithm (such as `sha256=` in GitHub's
 * X-Hub-Signature-256) and lowercases hex. A prefix for another algorithm is kept,
 * so it does not match. Slack's `v0=` version prefix is dropped for SHA-256 hex, and
 * Base64URL padding is dropped because the computed value is unpadded.
 */
export function normalizeExpected(expected: string, algo: HmacAlgo, format: OutputFormat): string {
  const trimmed = expected.trim();
  const prefix = `${algo.replace('-', '').toLowerCase()}=`;
  const prefixes = algo === 'SHA-256' && format === 'hex' ? [prefix, 'v0='] : [prefix];
  const found = prefixes.find((p) => trimmed.toLowerCase().startsWith(p));
  const value = found ? trimmed.slice(found.length).trim() : trimmed;
  if (format === 'hex') return value.toLowerCase();
  return format === 'base64url' ? value.replace(/=+$/, '') : value;
}

/**
 * Computes an HMAC digest using Web Crypto (`crypto.subtle`) and formats it
 * as lowercase hex, standard Base64, or unpadded Base64URL.
 */
export async function computeHmac(
  message: string,
  secret: string,
  algo: HmacAlgo,
  format: OutputFormat,
): Promise<string> {
  const secretBytes = encoder.encode(secret);
  if (secretBytes.length === 0) {
    throw new Error('empty-secret');
  }
  const messageBytes = encoder.encode(message);
  if (messageBytes.length > MAX_MESSAGE_BYTES || secretBytes.length > MAX_SECRET_BYTES) {
    throw new Error('limit');
  }

  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('unsupported');
  }

  const key = await subtle.importKey(
    'raw',
    secretBytes,
    { name: 'HMAC', hash: { name: algo } },
    false,
    ['sign'],
  );
  const signatureBuffer = await subtle.sign('HMAC', key, messageBytes);
  return encodeSignature(new Uint8Array(signatureBuffer), format);
}

/**
 * Computes the expected HMAC signature and compares it against `expected`
 * in constant time (case-insensitive for hex; case-sensitive for Base64/Base64URL).
 */
export async function verifyHmac(
  message: string,
  secret: string,
  expected: string,
  algo: HmacAlgo,
  format: OutputFormat,
): Promise<{ match: boolean; computed: string }> {
  const computed = await computeHmac(message, secret, algo, format);
  const match = constantTimeEqual(computed, normalizeExpected(expected, algo, format));
  return { match, computed };
}
