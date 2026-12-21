/** Message of the error thrown when the browser exposes no Web Crypto CSPRNG. */
export const SECURE_RANDOM_UNAVAILABLE = 'Secure random numbers are unavailable in this browser.';

/**
 * Returns 16 bytes from the Web Crypto CSPRNG for the PDF /ID and the /U padding.
 *
 * Fails closed: Math.random() is not cryptographically secure, and a predictable file ID or
 * padding would weaken the RC4 key derived from them, so there is deliberately no fallback.
 */
export function randomBytes16(): Uint8Array {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
    throw new Error(SECURE_RANDOM_UNAVAILABLE);
  }
  const out = new Uint8Array(16);
  cryptoApi.getRandomValues(out);
  return out;
}
