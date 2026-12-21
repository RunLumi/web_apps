import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  CryptoToolError,
  DEMO_ENVELOPE_BASE64URL,
  DEMO_PASSPHRASE,
  DEMO_PLAINTEXT,
  HEADER_BYTES,
  IV_BYTES,
  MAX_PASSPHRASE_LENGTH,
  MAX_PLAINTEXT_BYTES,
  OVERHEAD_BYTES,
  SALT_BYTES,
  TAG_BYTES,
  buildShareHash,
  decodeBase64Url,
  decryptText,
  encodeBase64Url,
  encryptText,
  estimateEnvelopeBytes,
  estimatePassphraseEntropy,
  extractHashPayload,
  generatePassphrase,
  generateRandomKey,
  parseEnvelope,
  parseEnvelopeInput,
  parseJsonEnvelope,
  utf8ByteLength,
} from '../src/apps/aes-gcm-text-encryptor/crypto.ts';

function assertCryptoError(
  fn: () => unknown | Promise<unknown>,
  expectedCode: string,
): Promise<void> {
  return Promise.resolve()
    .then(fn)
    .then(
      () => {
        assert.fail(`Expected CryptoToolError(${expectedCode}) but succeeded`);
      },
      (err: unknown) => {
        assert.ok(err instanceof CryptoToolError, `Expected CryptoToolError, got ${String(err)}`);
        assert.equal(err.code, expectedCode);
      },
    );
}

test('pre-encrypted demo envelope decrypts cleanly with demo passphrase', async () => {
  const result = await decryptText(DEMO_ENVELOPE_BASE64URL, DEMO_PASSPHRASE);
  assert.equal(result.plaintext, DEMO_PLAINTEXT);
  assert.equal(result.envelope.version, 1);
  assert.equal(result.envelope.iterations, 600_000);
  assert.equal(result.envelope.salt.byteLength, SALT_BYTES);
  assert.equal(result.envelope.iv.byteLength, IV_BYTES);
  assert.equal(result.envelope.tagBytes, TAG_BYTES);
  assert.equal(result.envelope.headerBytes, HEADER_BYTES);
});

test('worked example exact byte and base64url length matches real encryption', async () => {
  const message = 'Transfer approved: REF-9042';
  const estimate = estimateEnvelopeBytes(message);
  assert.equal(estimate.plaintextBytes, 27);
  assert.equal(estimate.overheadBytes, 50);
  assert.equal(estimate.totalBytes, 77);
  assert.equal(estimate.base64urlLength, 103);

  const encrypted = await encryptText(message, 'example-secret-key', { iterId: 3 });
  assert.equal(encrypted.plaintextBytes, 27);
  assert.equal(encrypted.envelope.totalBytes, 77);
  assert.equal(encrypted.envelope.ciphertextBytes, 27);
  assert.equal(encrypted.base64url.length, 103);
  assert.ok(!encrypted.base64url.includes('='));

  const decrypted = await decryptText(encrypted.base64url, 'example-secret-key');
  assert.equal(decrypted.plaintext, message);
});

test('round-trip encryption & decryption supports multiline, Vietnamese Unicode, and emoji', async () => {
  const samples = [
    'Simple ASCII note.',
    'Line 1\nLine 2\r\nLine 3\tTabbed',
    'Ghi chú bí mật: Tiếng Việt có dấu đầy đủ — Đặng Vũ Ngọc Ánh 🔐🛡️🚀',
  ];
  for (const sample of samples) {
    const enc = await encryptText(sample, 'mật-khẩu-bảo-mật-2026', { iterId: 1 });
    assert.equal(enc.plaintextBytes, utf8ByteLength(sample));
    assert.equal(enc.envelope.totalBytes, utf8ByteLength(sample) + OVERHEAD_BYTES);
    const dec = await decryptText(enc.base64url, 'mật-khẩu-bảo-mật-2026');
    assert.equal(dec.plaintext, sample);
  }
});

test('repeated encryptions generate unique random salt, IV, and ciphertext', async () => {
  const note = 'Identical secret message';
  const pass = 'identical-passphrase-123';
  const a = await encryptText(note, pass, { iterId: 1 });
  const b = await encryptText(note, pass, { iterId: 1 });

  assert.notEqual(a.envelope.saltHex, b.envelope.saltHex);
  assert.notEqual(a.envelope.ivHex, b.envelope.ivHex);
  assert.notEqual(a.base64url, b.base64url);
});

test('all three PBKDF2 iteration presets round-trip accurately', async () => {
  const expected: Array<[1 | 2 | 3, number]> = [
    [1, 100_000],
    [2, 250_000],
    [3, 600_000],
  ];
  for (const [iterId, iterations] of expected) {
    const enc = await encryptText('Preset check', 'strong-passphrase-here', { iterId });
    assert.equal(enc.envelope.iterId, iterId);
    assert.equal(enc.envelope.iterations, iterations);
    const dec = await decryptText(enc.base64url, 'strong-passphrase-here');
    assert.equal(dec.plaintext, 'Preset check');
    assert.equal(dec.envelope.iterations, iterations);
  }
});

test('wrong passphrase fails cleanly with auth-failed', async () => {
  const enc = await encryptText('Top secret', 'correct-horse-battery-staple', { iterId: 1 });
  await assertCryptoError(
    () => decryptText(enc.base64url, 'correct-horse-battery-staplE'),
    'auth-failed',
  );
  await assertCryptoError(
    () => decryptText(enc.base64url, 'completely-wrong'),
    'auth-failed',
  );
});

test('flipping a single bit in salt, IV, ciphertext, or tag fails authentication', async () => {
  const enc = await encryptText('Integrity protected payload', 'integrity-key-99', { iterId: 1 });
  const positions = [
    6, // salt byte
    6 + SALT_BYTES, // IV byte
    HEADER_BYTES, // first ciphertext byte
    enc.envelope.rawBytes.byteLength - 1, // last auth tag byte
  ];

  for (const pos of positions) {
    const mutated = new Uint8Array(enc.envelope.rawBytes);
    mutated[pos] ^= 0x01; // flip exactly 1 bit
    const mutatedB64 = encodeBase64Url(mutated);
    await assertCryptoError(() => decryptText(mutatedB64, 'integrity-key-99'), 'auth-failed');
  }
});

test('shareable #enc= URL fragment packs, extracts, and decrypts cleanly', async () => {
  const enc = await encryptText('Shareable note', 'share-pass-42', { iterId: 1 });
  const fragment = buildShareHash(enc.base64url);
  assert.equal(fragment, `enc=${enc.base64url}`);

  const fullUrl = `https://runlumi.app/webapps/aes-gcm-text-encryptor#${fragment}`;
  assert.equal(extractHashPayload(fullUrl), enc.base64url);
  assert.equal(extractHashPayload(`#${fragment}`), enc.base64url);
  assert.equal(extractHashPayload(fragment), enc.base64url);
  assert.equal(extractHashPayload('#other=123'), null);
  assert.equal(extractHashPayload(''), null);

  const dec = await decryptText(fullUrl, 'share-pass-42');
  assert.equal(dec.plaintext, 'Shareable note');
});

test('JSON envelope round-trips and rejects malformed or unsupported fields', async () => {
  const enc = await encryptText('JSON note', 'json-pass-77', { iterId: 2 });
  const parsed = parseJsonEnvelope(enc.jsonText);
  assert.equal(parsed.base64url, enc.base64url);
  assert.equal(parsed.iterations, 250_000);

  const dec = await decryptText(enc.jsonText, 'json-pass-77');
  assert.equal(dec.plaintext, 'JSON note');

  await assertCryptoError(() => parseJsonEnvelope('{bad json'), 'invalid-json');
  await assertCryptoError(
    () => parseJsonEnvelope(JSON.stringify({ ...enc.json, v: 99 })),
    'unsupported-version',
  );
  await assertCryptoError(
    () => parseJsonEnvelope(JSON.stringify({ ...enc.json, alg: 'A128CBC' })),
    'invalid-envelope',
  );
  await assertCryptoError(
    () => parseJsonEnvelope(JSON.stringify({ ...enc.json, iter: 5000 })),
    'unsupported-iterations',
  );
  await assertCryptoError(
    () => parseJsonEnvelope(JSON.stringify({ ...enc.json, ct: undefined })),
    'invalid-envelope',
  );
});

test('strict base64url and binary header validation rejects corrupt envelopes', async () => {
  await assertCryptoError(() => decodeBase64Url(''), 'empty-payload');
  await assertCryptoError(() => decodeBase64Url('abc+def'), 'invalid-base64url');
  await assertCryptoError(() => decodeBase64Url('abcde'), 'invalid-base64url'); // len % 4 === 1
  await assertCryptoError(() => parseEnvelope(new Uint8Array(10)), 'invalid-envelope');

  // Bad magic
  const badMagic = new Uint8Array(OVERHEAD_BYTES);
  badMagic.set([0x41, 0x42, 0x43, 0x44], 0);
  await assertCryptoError(() => parseEnvelope(badMagic), 'invalid-magic');

  // Bad version
  const badVer = new Uint8Array(OVERHEAD_BYTES);
  badVer.set([0x4c, 0x55, 0x4d, 0x49, 2, 3], 0);
  await assertCryptoError(() => parseEnvelope(badVer), 'unsupported-version');

  // Bad iter preset id
  const badIter = new Uint8Array(OVERHEAD_BYTES);
  badIter.set([0x4c, 0x55, 0x4d, 0x49, 1, 9], 0);
  await assertCryptoError(() => parseEnvelope(badIter), 'unsupported-iterations');

  await assertCryptoError(() => parseEnvelopeInput('   '), 'empty-payload');
});

test('input bounds are strictly enforced', async () => {
  await assertCryptoError(() => encryptText('', 'valid-pass'), 'empty-plaintext');
  await assertCryptoError(() => encryptText('hello', ''), 'empty-passphrase');
  await assertCryptoError(
    () => encryptText('a'.repeat(MAX_PLAINTEXT_BYTES + 1), 'valid-pass'),
    'plaintext-too-large',
  );
  await assertCryptoError(
    () => encryptText('hello', 'x'.repeat(MAX_PASSPHRASE_LENGTH + 1)),
    'passphrase-too-long',
  );
  await assertCryptoError(() => decryptText(DEMO_ENVELOPE_BASE64URL, ''), 'empty-passphrase');
  await assertCryptoError(
    () => decryptText(DEMO_ENVELOPE_BASE64URL, 'x'.repeat(MAX_PASSPHRASE_LENGTH + 1)),
    'passphrase-too-long',
  );
});

test('entropy estimator and CSPRNG generators behave properly', () => {
  const empty = estimatePassphraseEntropy('');
  assert.equal(empty.effectiveBits, 0);
  assert.equal(empty.tier, 'weak');

  const weak = estimatePassphraseEntropy('aaaaaa');
  assert.equal(weak.tier, 'weak');

  const key = generateRandomKey(24);
  assert.equal(key.length, 24);
  const keyStrength = estimatePassphraseEntropy(key);
  assert.ok(keyStrength.effectiveBits >= 80, `Expected strong random key, got ${keyStrength.effectiveBits}`);
  assert.equal(keyStrength.tier, 'very-strong');

  const phrase = generatePassphrase(7);
  const parts = phrase.split('-');
  assert.equal(parts.length, 7);
  assert.notEqual(generatePassphrase(7), generatePassphrase(7));
});

test('en and vi locale files have exact ui key parity and non-empty values', () => {
  const en = JSON.parse(
    fs.readFileSync(new URL('../src/apps/aes-gcm-text-encryptor/locales/en.json', import.meta.url), 'utf8'),
  ) as { ui: Record<string, string> };
  const vi = JSON.parse(
    fs.readFileSync(new URL('../src/apps/aes-gcm-text-encryptor/locales/vi.json', import.meta.url), 'utf8'),
  ) as { ui: Record<string, string> };

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(enKeys, viKeys);

  for (const key of enKeys) {
    assert.ok(en.ui[key].trim().length > 0, `Empty en.ui.${key}`);
    assert.ok(vi.ui[key].trim().length > 0, `Empty vi.ui.${key}`);
  }
});
