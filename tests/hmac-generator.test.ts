import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHmac,
  constantTimeEqual,
  MAX_MESSAGE_BYTES,
  MAX_SECRET_BYTES,
  verifyHmac,
} from '../src/apps/hmac-generator/hmac.ts';

const MSG = 'The quick brown fox jumps over the lazy dog';
const KEY = 'key';

test('computes standard HMAC test vectors for SHA-1, SHA-256, SHA-384, and SHA-512', async () => {
  assert.equal(
    await computeHmac(MSG, KEY, 'SHA-1', 'hex'),
    'de7c9b85b8b78aa6bc8a7a36f70a90701c9db4d9',
  );
  assert.equal(
    await computeHmac(MSG, KEY, 'SHA-256', 'hex'),
    'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8',
  );
  assert.equal(
    await computeHmac(MSG, KEY, 'SHA-384', 'hex'),
    'd7f4727e2c0b39ae0f1e40cc96f60242d5b7801841cea6fc592c5d3e1ae50700582a96cf35e1e554995fe4e03381c237',
  );
  assert.equal(
    await computeHmac(MSG, KEY, 'SHA-512', 'hex'),
    'b42af09057bac1e2d41708e48a902e09b5ff7f12ab428a4fe86653c73dd248fb82f948a549f7b791a5b41915ee4d1ec3935357e4e2317250d0372afa2ebeeb3a',
  );
});

test('formats SHA-256 HMAC consistently across hex, base64, and unpadded base64url', async () => {
  const b64 = await computeHmac(MSG, KEY, 'SHA-256', 'base64');
  const b64url = await computeHmac(MSG, KEY, 'SHA-256', 'base64url');
  assert.equal(b64, '97yD9DBThCSxMpjmqm+xQ+9NWaFJRhdZl0edvC0aPNg=');
  assert.equal(b64url, '97yD9DBThCSxMpjmqm-xQ-9NWaFJRhdZl0edvC0aPNg');
  assert.ok(!b64url.includes('+') && !b64url.includes('/') && !b64url.includes('='));
});

test('constantTimeEqual compares UTF-8 strings accurately', () => {
  assert.equal(constantTimeEqual('abc', 'abc'), true);
  assert.equal(constantTimeEqual('abc', 'abd'), false);
  assert.equal(constantTimeEqual('abc', 'abcd'), false);
  assert.equal(constantTimeEqual('Việt', 'Việt'), true);
  assert.equal(constantTimeEqual('Việt', 'Viet'), false);
});

test('verifyHmac is case-insensitive for hex and case-sensitive for base64', async () => {
  const upperHex =
    'F7BC83F430538424B13298E6AA6FB143EF4D59A14946175997479DBC2D1A3CD8';
  assert.equal((await verifyHmac(MSG, KEY, upperHex, 'SHA-256', 'hex')).match, true);
  assert.equal((await verifyHmac(MSG, KEY, 'deadbeef', 'SHA-256', 'hex')).match, false);

  const b64 = await computeHmac(MSG, KEY, 'SHA-256', 'base64');
  assert.equal((await verifyHmac(MSG, KEY, b64, 'SHA-256', 'base64')).match, true);
  assert.equal((await verifyHmac(MSG, KEY, b64.toLowerCase(), 'SHA-256', 'base64')).match, false);
});

test('rejects empty secrets and enforces byte-length limits', async () => {
  await assert.rejects(() => computeHmac(MSG, '', 'SHA-256', 'hex'), /empty-secret/);
  await assert.rejects(
    () => computeHmac('a'.repeat(MAX_MESSAGE_BYTES + 1), KEY, 'SHA-256', 'hex'),
    /limit/,
  );
  await assert.rejects(
    () => computeHmac(MSG, 'k'.repeat(MAX_SECRET_BYTES + 1), 'SHA-256', 'hex'),
    /limit/,
  );
});
