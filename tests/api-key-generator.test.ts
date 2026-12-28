import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BASE62_ALPHABET,
  DEFAULT_NANOID_LENGTH,
  MAX_BYTES,
  MAX_COUNT,
  MAX_LENGTH,
  MAX_PREFIX_LENGTH,
  MIN_BYTES,
  MIN_COUNT,
  MIN_LENGTH,
  NANOID_ALPHABET,
  base62LengthForBytes,
  bytesToHex,
  dedupeAlphabet,
  encodeBase64Url,
  estimateCollision1Pct,
  formatCollision,
  generateKeys,
  sampleFromAlphabet,
  validatePrefix,
  type GetBytesFn,
} from '../src/apps/api-key-generator/keygen.ts';

function makeSequentialRng(start = 0): GetBytesFn {
  let cursor = start;
  return (length: number) => {
    const out = new Uint8Array(length);
    for (let i = 0; i < length; i++) {
      out[i] = cursor & 0xff;
      cursor++;
    }
    return out;
  };
}

function makeFixedStreamRng(stream: readonly number[]): GetBytesFn {
  let cursor = 0;
  return (length: number) => {
    const out = new Uint8Array(length);
    for (let i = 0; i < length; i++) {
      out[i] = stream[cursor % stream.length]!;
      cursor++;
    }
    return out;
  };
}

describe('api-key-generator', () => {
  it('verifies worked example: 21-char NanoID has 126 bits entropy and expected collision estimate', () => {
    const res = generateKeys({ format: 'nanoid', count: 3 }, makeSequentialRng(0));
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.keys.length, 3);
    assert.equal(res.secretLength, DEFAULT_NANOID_LENGTH);
    assert.equal(res.alphabetSize, 64);
    assert.equal(res.entropyBits, 126);
    assert.equal(res.collision1Pct.exponent, 18);
    assert.equal(res.collision1Pct.formatted, '1.30 × 10^18');

    for (const key of res.keys) {
      assert.equal(key.length, 21);
      for (const ch of key) {
        assert.ok(NANOID_ALPHABET.includes(ch));
      }
    }
    // Sequential RNG from 0 yields first 21 NanoID characters for the first key.
    assert.equal(res.keys[0], NANOID_ALPHABET.slice(0, 21));
  });

  it('verifies worked example: 32-byte Base64URL has 256 bits entropy and 43 unpadded chars', () => {
    const res = generateKeys({ format: 'base64url', bytes: 32, count: 2 }, makeSequentialRng(0));
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.keys.length, 2);
    assert.equal(res.alphabetSize, 64);
    assert.equal(res.secretLength, 43);
    assert.equal(res.bytesUsed, 32);
    assert.equal(res.entropyBits, 256);
    assert.equal(res.collision1Pct.exponent, 37);
    assert.equal(res.collision1Pct.formatted, '4.81 × 10^37');

    for (const key of res.keys) {
      assert.equal(key.length, 43);
      assert.match(key, /^[A-Za-z0-9_-]{43}$/);
      assert.ok(!key.includes('='));
    }
  });

  it('encodes hex byte lengths accurately and preserves lowercase output', () => {
    const res = generateKeys({ format: 'hex', bytes: 16, count: 2 }, makeSequentialRng(0x0a));
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.alphabetSize, 16);
    assert.equal(res.secretLength, 32);
    assert.equal(res.bytesUsed, 16);
    assert.equal(res.entropyBits, 128);
    assert.equal(res.keys[0], bytesToHex(Uint8Array.from({ length: 16 }, (_, i) => 0x0a + i)));
    assert.match(res.keys[0]!, /^[0-9a-f]{32}$/);
    assert.match(res.keys[1]!, /^[0-9a-f]{32}$/);
  });

  it('handles Base64URL encoding without padding for 1, 2, and 3 byte remainders', () => {
    assert.equal(encodeBase64Url(new Uint8Array([0xfb, 0xff])), '-_8');
    assert.equal(encodeBase64Url(new Uint8Array([0xfb])), '-w');
    assert.equal(encodeBase64Url(new Uint8Array([0, 0, 0])), 'AAAA');
  });

  it('generates prefixed API keys across base64url, base62, and hex encodings', () => {
    const b64 = generateKeys(
      { format: 'api-key', encoding: 'base64url', bytes: 24, count: 1, prefix: 'sk_live_' },
      makeSequentialRng(1),
    );
    if (!b64.ok) assert.fail(b64.error);
    assert.equal(b64.prefix, 'sk_live_');
    assert.equal(b64.secretLength, 32);
    assert.equal(b64.entropyBits, 192);
    assert.ok(b64.keys[0]!.startsWith('sk_live_'));
    assert.equal(b64.keys[0]!.length, 'sk_live_'.length + 32);

    const b62 = generateKeys(
      { format: 'api-key', encoding: 'base62', bytes: 32, count: 1, prefix: 'pk_test_' },
      makeSequentialRng(0),
    );
    if (!b62.ok) assert.fail(b62.error);
    const expectedB62Len = base62LengthForBytes(32);
    assert.equal(expectedB62Len, 43);
    assert.equal(b62.alphabetSize, 62);
    assert.equal(b62.secretLength, 43);
    assert.equal(b62.bytesUsed, null);
    assert.ok(b62.entropyBits > 256);
    assert.ok(b62.keys[0]!.startsWith('pk_test_'));
    const secret = b62.keys[0]!.slice('pk_test_'.length);
    assert.equal(secret.length, 43);
    for (const ch of secret) {
      assert.ok(BASE62_ALPHABET.includes(ch));
    }

    const hex = generateKeys(
      { format: 'api-key', encoding: 'hex', bytes: 12, count: 1, prefix: 'tok_' },
      makeSequentialRng(0xaa),
    );
    if (!hex.ok) assert.fail(hex.error);
    assert.equal(hex.secretLength, 24);
    assert.equal(hex.entropyBits, 96);
    assert.match(hex.keys[0]!, /^tok_[0-9a-f]{24}$/);
  });

  it('dedupes custom alphabets and uses unbiased rejection sampling', () => {
    const deduped = dedupeAlphabet('AABBC01122');
    assert.equal(deduped.text, 'ABC012');
    assert.equal(deduped.removedCount, 4);

    // Alphabet size 6 -> largest multiple of 6 <= 256 is 252.
    // Bytes 252, 253, 254, 255 MUST be rejected; 0 and 5 are accepted.
    const biasedStream = [252, 253, 254, 255, 0, 255, 5, 252, 1];
    const sampled = sampleFromAlphabet(deduped.chars, 3, makeFixedStreamRng(biasedStream));
    if (!sampled.ok) assert.fail(sampled.error);
    assert.equal(sampled.value, 'A2B');

    const res = generateKeys(
      { format: 'custom', customAlphabet: 'aabbcc', length: 8, count: 2 },
      makeFixedStreamRng([255, 254, 0, 1, 2]),
    );
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.dedupedAlphabet, 'abc');
    assert.equal(res.removedDuplicates, 3);
    assert.equal(res.alphabetSize, 3);
    // For alphabet size 3, limit = 256 - (256 % 3) = 255: byte 255 is rejected, 254 -> 2 ('c').
    assert.equal(res.keys[0], 'cabccabc');
    assert.ok(Math.abs(res.entropyBits - 8 * Math.log2(3)) < 1e-12);
  });

  it('never samples line breaks from a custom alphabet into a key', () => {
    const res = generateKeys(
      { format: 'custom', customAlphabet: 'ab\r\n', length: 4, count: 2 },
      makeFixedStreamRng([0, 1, 2, 3]),
    );
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.dedupedAlphabet, 'ab');
    assert.equal(res.alphabetSize, 2);
    assert.equal(res.removedDuplicates, 0);
    assert.equal(res.entropyBits, 4);
    for (const key of res.keys) assert.match(key, /^[ab]{4}$/);
  });

  it('validates prefix rules strictly', () => {
    assert.deepEqual(validatePrefix(''), { ok: true, value: '' });
    assert.deepEqual(validatePrefix('sk_live_'), { ok: true, value: 'sk_live_' });
    assert.deepEqual(validatePrefix('a'.repeat(MAX_PREFIX_LENGTH)), {
      ok: true,
      value: 'a'.repeat(MAX_PREFIX_LENGTH),
    });

    const tooLong = validatePrefix('a'.repeat(MAX_PREFIX_LENGTH + 1));
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) assert.equal(tooLong.error, 'invalid-prefix');

    const withSpace = validatePrefix('sk live_');
    assert.equal(withSpace.ok, false);
    if (!withSpace.ok) assert.equal(withSpace.error, 'invalid-prefix');

    const withControl = validatePrefix('sk_\n_');
    assert.equal(withControl.ok, false);
    if (!withControl.ok) assert.equal(withControl.error, 'invalid-prefix');
  });

  it('enforces length, byte, count, alphabet, format, and encoding bounds', () => {
    const cases: Array<[Parameters<typeof generateKeys>[0], string]> = [
      [{ format: 'nanoid', length: MIN_LENGTH - 1 }, 'invalid-length'],
      [{ format: 'nanoid', length: MAX_LENGTH + 1 }, 'invalid-length'],
      [{ format: 'nanoid', length: 12.5 }, 'invalid-length'],
      [{ format: 'hex', bytes: MIN_BYTES - 1 }, 'invalid-bytes'],
      [{ format: 'hex', bytes: MAX_BYTES + 1 }, 'invalid-bytes'],
      [{ format: 'base64url', bytes: Number.NaN }, 'invalid-bytes'],
      [{ format: 'nanoid', count: MIN_COUNT - 1 }, 'invalid-count'],
      [{ format: 'nanoid', count: MAX_COUNT + 1 }, 'invalid-count'],
      [{ format: 'custom', customAlphabet: 'a' }, 'invalid-alphabet'],
      [{ format: 'custom', customAlphabet: 'aaaa' }, 'invalid-alphabet'],
      [
        {
          format: 'custom',
          customAlphabet: Array.from({ length: 257 }, (_, i) => String.fromCodePoint(0x20 + i)).join(''),
        },
        'invalid-alphabet',
      ],
      [
        { format: 'api-key', encoding: 'base32' as never },
        'invalid-encoding',
      ],
      [{ format: 'uuid' as never }, 'invalid-format'],
      [{ format: 'api-key', prefix: 'bad prefix' }, 'invalid-prefix'],
    ];

    for (const [opts, expectedError] of cases) {
      const res = generateKeys(opts, makeSequentialRng(0));
      assert.equal(res.ok, false, `Expected error ${expectedError} for ${JSON.stringify(opts)}`);
      if (!res.ok) assert.equal(res.error, expectedError);
    }
  });

  it('handles RNG unavailable, RNG failure, and infinite rejection guard cleanly', () => {
    const unavailable = generateKeys({ format: 'nanoid', count: 1 }, () => {
      throw new Error('rng-unavailable');
    });
    assert.equal(unavailable.ok, false);
    if (!unavailable.ok) assert.equal(unavailable.error, 'rng-unavailable');

    const failed = generateKeys({ format: 'hex', bytes: 8, count: 1 }, () => {
      return new Uint8Array(4); // wrong byte count
    });
    assert.equal(failed.ok, false);
    if (!failed.ok) assert.equal(failed.error, 'rng-failed');

    // Every byte is 255 for alphabet size 3 (limit = 255 -> rejected every round).
    const stuck = generateKeys(
      { format: 'custom', customAlphabet: 'abc', length: 4, count: 1 },
      () => new Uint8Array([255, 255, 255, 255]),
    );
    assert.equal(stuck.ok, false);
    if (!stuck.ok) assert.equal(stuck.error, 'rng-failed');
  });

  it('computes collision estimates without overflow at very high entropy', () => {
    const high = estimateCollision1Pct(1024);
    assert.ok(Number.isFinite(high.mantissa));
    assert.ok(Number.isFinite(high.exponent));
    assert.ok(high.exponent > 150);

    const zero = estimateCollision1Pct(0);
    assert.equal(zero.formatted, '0');
  });

  it('works with the real global Web Crypto CSPRNG', () => {
    const res = generateKeys({ format: 'nanoid', length: 21, count: 5 });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.keys.length, 5);
    assert.equal(new Set(res.keys).size, 5);
  });
});

describe('api-key-generator collision figure per locale', () => {
  it('uses the decimal and grouping marks of the page locale', () => {
    const large = estimateCollision1Pct(126);
    assert.equal(formatCollision(large, 'en'), '1.30 × 10^18');
    assert.equal(formatCollision(large, 'de'), '1,30 × 10^18');
    // 26 bits: sqrt(0.02 × 2^26) rounds to 1,159.
    const small = estimateCollision1Pct(26);
    assert.equal(formatCollision(small, 'en'), '1,159');
    assert.equal(formatCollision(small, 'de'), '1.159');
  });

  it('switches to powers of ten at one million', () => {
    assert.equal(formatCollision(estimateCollision1Pct(45), 'de'), '838.861');
    assert.equal(formatCollision(estimateCollision1Pct(46), 'de'), '1,19 × 10^6');
  });

  it('shows zero for unusable entropy', () => {
    for (const bits of [0, -1, Number.NaN]) {
      assert.equal(formatCollision(estimateCollision1Pct(bits), 'de'), '0');
    }
  });
});
