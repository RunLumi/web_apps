import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  randomBytes16,
  SECURE_RANDOM_UNAVAILABLE,
} from '../src/apps/pdf-password-protector/secureRandom.ts';

const originalCryptoDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

/** Runs fn with globalThis.crypto replaced by `value` (undefined hides it), then restores it. */
function withGlobalCrypto<T>(value: unknown, fn: () => T): T {
  Object.defineProperty(globalThis, 'crypto', { value, configurable: true, writable: true });
  try {
    return fn();
  } finally {
    if (originalCryptoDescriptor) {
      Object.defineProperty(globalThis, 'crypto', originalCryptoDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'crypto');
    }
  }
}

describe('PDF file ID and /U padding randomness', () => {
  it('fills exactly 16 bytes from the Web Crypto CSPRNG', () => {
    let calls = 0;
    const fakeCrypto = {
      getRandomValues<T extends ArrayBufferView>(array: T): T {
        calls += 1;
        new Uint8Array(array.buffer, array.byteOffset, array.byteLength).fill(0xab);
        return array;
      },
    };
    const bytes = withGlobalCrypto(fakeCrypto, () => randomBytes16());
    assert.equal(calls, 1);
    assert.equal(bytes.length, 16);
    assert.deepEqual([...bytes], Array(16).fill(0xab));
  });

  it('returns a new 16-byte value on every call', () => {
    const first = randomBytes16();
    const second = randomBytes16();
    assert.equal(first.length, 16);
    assert.equal(second.length, 16);
    assert.notDeepEqual(first, second);
  });

  it('fails closed with a clear error and never calls Math.random when no CSPRNG exists', () => {
    const originalRandom = Math.random;
    let mathRandomCalls = 0;
    Math.random = () => {
      mathRandomCalls += 1;
      return 0.5;
    };
    try {
      withGlobalCrypto(undefined, () => {
        assert.throws(() => randomBytes16(), { message: SECURE_RANDOM_UNAVAILABLE });
      });
      withGlobalCrypto({}, () => {
        assert.throws(() => randomBytes16(), { message: SECURE_RANDOM_UNAVAILABLE });
      });
    } finally {
      Math.random = originalRandom;
    }
    assert.equal(mathRandomCalls, 0);
  });
});
