import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARGON2_PRESETS,
  applyBcryptVersionPrefix,
  base64NoPadByteLength,
  bytesToHex,
  decodeSaltHex,
  detectHashFamily,
  estimateArgon2MemoryMiB,
  estimateBcryptRounds,
  evaluateArgon2Compliance,
  evaluateBcryptCompliance,
  findMatchingArgon2Preset,
  generateRandomBytes,
  generateSamplePassword,
  inspectHash,
  utf8ByteLength,
  validateArgon2Options,
  validateBcryptOptions,
} from '../src/apps/bcrypt-argon2-hash-tester/hashInspector.ts';

// Structural PHC format strings for parser/dissector verification (not credential vectors)
const SAMPLE_SALT_22 = 'N9qo8uLOickgx2ZMRZoMye'; // 22 bcrypt radix-64 chars = 16 bytes
const SAMPLE_DIGEST_31 = 'IjZAgcfl7p92ldGxad68LJZdL17lhWy'; // 31 bcrypt radix-64 chars = 23 bytes
const SAMPLE_BCRYPT_2B_10 = `$2b$10$${SAMPLE_SALT_22}${SAMPLE_DIGEST_31}`;
const SAMPLE_BCRYPT_2B_12 = `$2b$12$${SAMPLE_SALT_22}${SAMPLE_DIGEST_31}`;
const SAMPLE_BCRYPT_2A_08 = `$2a$08$${SAMPLE_SALT_22}${SAMPLE_DIGEST_31}`;
const SAMPLE_BCRYPT_2Y_11 = `$2y$11$${SAMPLE_SALT_22}${SAMPLE_DIGEST_31}`;

const SAMPLE_ARGON2_SALT_16 = 'c2FsdDE2Ynl0ZXNsb25nIQ'; // 22 unpadded b64 chars = 16 bytes
const SAMPLE_ARGON2_SALT_8 = 'c2FsdDhieXQ'; // 11 unpadded b64 chars = 8 bytes
const SAMPLE_ARGON2_DIGEST_32 = 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY'; // 43 unpadded b64 chars = 32 bytes
const SAMPLE_ARGON2_DIGEST_12 = 'MDEyMzQ1Njc4OWFi'; // 16 unpadded b64 chars = 12 bytes

const SAMPLE_ARGON2ID_OWASP_MIN = `$argon2id$v=19$m=19456,t=2,p=1$${SAMPLE_ARGON2_SALT_16}$${SAMPLE_ARGON2_DIGEST_32}`;
const SAMPLE_ARGON2ID_BALANCED = `$argon2id$v=19$m=65536,t=3,p=1$${SAMPLE_ARGON2_SALT_16}$${SAMPLE_ARGON2_DIGEST_32}`;
const SAMPLE_ARGON2ID_HIGH = `$argon2id$v=19$m=131072,t=4,p=2$${SAMPLE_ARGON2_SALT_16}$${SAMPLE_ARGON2_DIGEST_32}`;

test('worked example: Argon2id OWASP Minimum vs Balanced and Bcrypt 10 vs 12', () => {
  const minRes = inspectHash(SAMPLE_ARGON2ID_OWASP_MIN);
  assert.equal(minRes.ok, true);
  if (minRes.ok && minRes.data.family === 'argon2') {
    assert.equal(minRes.data.algorithm, 'argon2id');
    assert.equal(minRes.data.version, 19);
    assert.equal(minRes.data.memorySize, 19_456);
    assert.equal(minRes.data.memoryMiB, 19);
    assert.equal(minRes.data.iterations, 2);
    assert.equal(minRes.data.parallelism, 1);
    assert.equal(minRes.data.saltBytes, 16);
    assert.equal(minRes.data.digestBytes, 32);
    assert.equal(minRes.data.compliance.grade, 'acceptable');
    assert.ok(minRes.data.compliance.reasons.includes('argon2-meets-owasp'));
  }

  const balRes = inspectHash(SAMPLE_ARGON2ID_BALANCED);
  assert.equal(balRes.ok, true);
  if (balRes.ok && balRes.data.family === 'argon2') {
    assert.equal(balRes.data.memoryMiB, 64);
    assert.equal(balRes.data.iterations, 3);
    assert.equal(balRes.data.compliance.grade, 'strong');
    assert.ok(balRes.data.compliance.reasons.includes('argon2-strong'));
  }

  const bcrypt10 = inspectHash(SAMPLE_BCRYPT_2B_10);
  assert.equal(bcrypt10.ok, true);
  if (bcrypt10.ok && bcrypt10.data.family === 'bcrypt') {
    assert.equal(bcrypt10.data.totalLength, 60);
    assert.equal(bcrypt10.data.version, '2b');
    assert.equal(bcrypt10.data.costFactor, 10);
    assert.equal(bcrypt10.data.rounds, 1024);
    assert.equal(bcrypt10.data.saltBytes, 16);
    assert.equal(bcrypt10.data.saltEncoded.length, 22);
    assert.equal(bcrypt10.data.digestBytes, 23);
    assert.equal(bcrypt10.data.digestEncoded.length, 31);
    assert.equal(bcrypt10.data.compliance.grade, 'acceptable');
  }

  const bcrypt12 = inspectHash(SAMPLE_BCRYPT_2B_12);
  assert.equal(bcrypt12.ok, true);
  if (bcrypt12.ok && bcrypt12.data.family === 'bcrypt') {
    assert.equal(bcrypt12.data.rounds, 4096);
    assert.equal(bcrypt12.data.compliance.grade, 'strong');
  }
});

test('inspects all Bcrypt prefixes ($2a$, $2b$, $2y$) and compliance notes', () => {
  const res2a = inspectHash(SAMPLE_BCRYPT_2A_08);
  assert.equal(res2a.ok, true);
  if (res2a.ok && res2a.data.family === 'bcrypt') {
    assert.equal(res2a.data.version, '2a');
    assert.equal(res2a.data.costFactor, 8);
    assert.equal(res2a.data.compliance.grade, 'weak');
    assert.ok(res2a.data.compliance.reasons.includes('bcrypt-below-owasp'));
    assert.ok(res2a.data.compliance.reasons.includes('bcrypt-version-2a'));
  }

  const res2y = inspectHash(SAMPLE_BCRYPT_2Y_11);
  assert.equal(res2y.ok, true);
  if (res2y.ok && res2y.data.family === 'bcrypt') {
    assert.equal(res2y.data.version, '2y');
    assert.equal(res2y.data.compliance.grade, 'acceptable');
    assert.ok(res2y.data.compliance.reasons.includes('bcrypt-version-2y'));
  }
});

test('inspects Argon2i, Argon2d, omitted version, legacy version, and weak salt/digest', () => {
  const argon2d = `$argon2d$v=19$m=65536,t=3,p=1$${SAMPLE_ARGON2_SALT_16}$${SAMPLE_ARGON2_DIGEST_32}`;
  const resD = inspectHash(argon2d);
  assert.equal(resD.ok, true);
  if (resD.ok && resD.data.family === 'argon2') {
    assert.equal(resD.data.algorithm, 'argon2d');
    assert.equal(resD.data.compliance.grade, 'acceptable');
    assert.ok(resD.data.compliance.reasons.includes('argon2-variant-argon2d'));
  }

  const argon2iNoVersion = `$argon2i$m=19456,t=2,p=1$${SAMPLE_ARGON2_SALT_16}$${SAMPLE_ARGON2_DIGEST_32}`;
  const resI = inspectHash(argon2iNoVersion);
  assert.equal(resI.ok, true);
  if (resI.ok && resI.data.family === 'argon2') {
    assert.equal(resI.data.algorithm, 'argon2i');
    assert.equal(resI.data.version, null);
    assert.ok(resI.data.compliance.reasons.includes('argon2-variant-argon2i'));
    assert.ok(resI.data.compliance.reasons.includes('argon2-missing-version'));
  }

  const legacy = `$argon2id$v=16$m=65536,t=3,p=1$${SAMPLE_ARGON2_SALT_16}$${SAMPLE_ARGON2_DIGEST_32}`;
  const resLegacy = inspectHash(legacy);
  assert.equal(resLegacy.ok, true);
  if (resLegacy.ok && resLegacy.data.family === 'argon2') {
    assert.equal(resLegacy.data.compliance.grade, 'weak');
    assert.ok(resLegacy.data.compliance.reasons.includes('argon2-legacy-version'));
  }

  const weakSaltDigest = `$argon2id$v=19$m=65536,t=3,p=1$${SAMPLE_ARGON2_SALT_8}$${SAMPLE_ARGON2_DIGEST_12}`;
  const resWeak = inspectHash(weakSaltDigest);
  assert.equal(resWeak.ok, true);
  if (resWeak.ok && resWeak.data.family === 'argon2') {
    assert.equal(resWeak.data.compliance.grade, 'weak');
    assert.ok(resWeak.data.compliance.reasons.includes('salt-too-short'));
    assert.ok(resWeak.data.compliance.reasons.includes('digest-too-short'));
  }
});

test('segment shares sum to 1.0 for both Bcrypt and Argon2', () => {
  for (const hash of [SAMPLE_BCRYPT_2B_10, SAMPLE_ARGON2ID_HIGH]) {
    const res = inspectHash(hash);
    assert.equal(res.ok, true);
    if (res.ok) {
      const shares: number[] = res.data.segments.map((s) => s.share);
      const total = shares.reduce((sum, n) => sum + n, 0);
      assert.ok(Math.abs(total - 1) < 1e-9, `Expected sum 1, got ${total}`);
    }
  }
});

test('rejects empty and malformed hash inputs cleanly', () => {
  assert.deepEqual(inspectHash('   '), { ok: false, error: 'empty-hash' });
  assert.deepEqual(inspectHash('not-a-hash'), { ok: false, error: 'invalid-hash-format' });
  assert.deepEqual(inspectHash('$2b$10$short$hash'), { ok: false, error: 'invalid-hash-format' });
  assert.deepEqual(inspectHash('$2b$03$' + SAMPLE_SALT_22 + SAMPLE_DIGEST_31), {
    ok: false,
    error: 'invalid-hash-format',
  });
  assert.deepEqual(
    inspectHash(`$argon2id$v=19$m=8,t=2,p=2$${SAMPLE_ARGON2_SALT_16}$${SAMPLE_ARGON2_DIGEST_32}`),
    { ok: false, error: 'invalid-hash-format' },
  );
});

test('validates Bcrypt and Argon2 generation option bounds strictly', () => {
  assert.equal(validateBcryptOptions('', 10), 'empty-password');
  assert.equal(validateBcryptOptions('a'.repeat(1025), 10), 'password-too-long');
  assert.equal(validateBcryptOptions('secret', 3), 'invalid-cost');
  assert.equal(validateBcryptOptions('secret', 14), 'invalid-cost');
  assert.equal(validateBcryptOptions('secret', 10.5), 'invalid-cost');
  assert.equal(validateBcryptOptions('secret', 10, 12), 'invalid-salt-length');
  assert.equal(validateBcryptOptions('secret', 10, 16), null);

  const validArgon2 = {
    memorySize: 19_456,
    iterations: 2,
    parallelism: 1,
    hashLength: 32,
    saltBytes: 16,
  };
  assert.equal(validateArgon2Options('secret', validArgon2), null);
  assert.equal(validateArgon2Options('', validArgon2), 'empty-password');
  assert.equal(validateArgon2Options('a'.repeat(1025), validArgon2), 'password-too-long');
  assert.equal(
    validateArgon2Options('secret', { ...validArgon2, memorySize: 4 }),
    'invalid-memory',
  );
  assert.equal(
    validateArgon2Options('secret', { ...validArgon2, memorySize: 300_000 }),
    'invalid-memory',
  );
  assert.equal(
    validateArgon2Options('secret', { ...validArgon2, memorySize: 16, parallelism: 4 }),
    'memory-below-parallelism',
  );
  assert.equal(
    validateArgon2Options('secret', { ...validArgon2, iterations: 0 }),
    'invalid-iterations',
  );
  assert.equal(
    validateArgon2Options('secret', { ...validArgon2, parallelism: 9 }),
    'invalid-parallelism',
  );
  assert.equal(
    validateArgon2Options('secret', { ...validArgon2, hashLength: 12 }),
    'invalid-hash-length',
  );
  assert.equal(
    validateArgon2Options('secret', { ...validArgon2, saltBytes: 4 }),
    'invalid-salt-length',
  );
});

test('helpers: UTF-8 length, prefix switching, presets, hex codec, RNG, estimators', () => {
  assert.equal(utf8ByteLength('abc'), 3);
  assert.equal(utf8ByteLength('việt'), 6);
  assert.equal(utf8ByteLength('🔐'), 4);

  assert.equal(detectHashFamily(SAMPLE_BCRYPT_2B_10), 'bcrypt');
  assert.equal(detectHashFamily(SAMPLE_ARGON2ID_OWASP_MIN), 'argon2');
  assert.equal(detectHashFamily('sha256:abc'), null);

  assert.equal(applyBcryptVersionPrefix(SAMPLE_BCRYPT_2A_08, '2b').startsWith('$2b$08$'), true);
  assert.equal(applyBcryptVersionPrefix(SAMPLE_BCRYPT_2B_10, '2a').startsWith('$2a$10$'), true);
  assert.equal(applyBcryptVersionPrefix('invalid', '2b'), 'invalid');

  assert.equal(estimateArgon2MemoryMiB(19_456), 19);
  assert.equal(estimateArgon2MemoryMiB(65_536), 64);
  assert.equal(estimateBcryptRounds(10), 1024);
  assert.equal(estimateBcryptRounds(13), 8192);
  assert.equal(base64NoPadByteLength(SAMPLE_ARGON2_SALT_16), 16);
  assert.equal(base64NoPadByteLength(SAMPLE_ARGON2_DIGEST_32), 32);

  for (const preset of ARGON2_PRESETS) {
    assert.equal(
      findMatchingArgon2Preset({
        memorySize: preset.memorySize,
        iterations: preset.iterations,
        parallelism: preset.parallelism,
        hashLength: preset.hashLength,
        saltBytes: preset.saltBytes,
      }),
      preset.id,
    );
  }
  assert.equal(
    findMatchingArgon2Preset({
      memorySize: 32_768,
      iterations: 2,
      parallelism: 1,
      hashLength: 32,
      saltBytes: 16,
    }),
    'custom',
  );

  const deterministicFiller = (buf: Uint8Array<ArrayBuffer>) => {
    for (let i = 0; i < buf.length; i++) {
      buf[i] = i;
    }
    return buf;
  };
  const bytes = generateRandomBytes(16, deterministicFiller);
  assert.equal(bytes.length, 16);
  const hex = bytesToHex(bytes);
  assert.equal(hex, '000102030405060708090a0b0c0d0e0f');
  const decoded = decodeSaltHex('0001 0203 0405 0607 0809 0a0b 0c0d 0e0f');
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.deepEqual(Array.from(decoded.bytes), Array.from(bytes));
  }
  assert.deepEqual(decodeSaltHex('zz'), { ok: false, error: 'invalid-salt-hex' });
  assert.deepEqual(decodeSaltHex('abc'), { ok: false, error: 'invalid-salt-hex' });

  const pw1 = generateSamplePassword(20, deterministicFiller);
  const pw2 = generateSamplePassword(20, deterministicFiller);
  assert.equal(pw1.length, 20);
  assert.equal(pw1, pw2);

  assert.equal(evaluateBcryptCompliance(12, '2b').grade, 'strong');
  assert.equal(evaluateArgon2Compliance('argon2id', 19, 12_288, 3, 16, 32).grade, 'acceptable');
  assert.equal(evaluateArgon2Compliance('argon2id', 19, 8_192, 1, 16, 32).grade, 'weak');
});
