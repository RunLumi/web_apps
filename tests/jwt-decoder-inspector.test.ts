import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_REFERENCE_SEC,
  DEMO_HS256_SECRET,
  JwtToolError,
  MAX_TOKEN_LENGTH,
  SAMPLE_TOKENS,
  auditJwt,
  base64UrlDecodeBytes,
  base64UrlEncodeBytes,
  base64UrlEncodeJson,
  buildSummaryReport,
  constantTimeEqual,
  decodeBase64Flexible,
  decomposeDuration,
  evaluateTimeWindow,
  explainClaims,
  parseJwt,
  parseReferenceInputToEpoch,
  signHsJwt,
  utf8DecodeFatal,
  utf8Encode,
  verifyJwtSignature,
} from '../src/apps/jwt-decoder-inspector/jwt.ts';

function toPem(spkiBuffer: ArrayBuffer): string {
  const b64 = Buffer.from(spkiBuffer).toString('base64');
  const lines = b64.match(/.{1,64}/g) ?? [b64];
  return `-----BEGIN PUBLIC KEY-----\n${lines.join('\n')}\n-----END PUBLIC KEY-----`;
}

test('Base64URL round-trip preserves UTF-8 Vietnamese, CJK, and emojis', () => {
  const text = 'Nguyễn Minh Anh — こんにちは 🚀';
  const encoded = base64UrlEncodeBytes(utf8Encode(text));
  assert.ok(!encoded.includes('+') && !encoded.includes('/') && !encoded.includes('='));
  const decoded = utf8DecodeFatal(base64UrlDecodeBytes(encoded));
  assert.equal(decoded, text);
});

test('Base64URL rejects invalid characters and illegal length', () => {
  assert.throws(() => base64UrlDecodeBytes('abc+def'));
  assert.throws(() => base64UrlDecodeBytes('abc/def'));
  assert.throws(() => base64UrlDecodeBytes('abc='));
  assert.throws(() => base64UrlDecodeBytes('a'));
});

test('decodeBase64Flexible accepts standard and URL-safe Base64 with whitespace', () => {
  const bytes = utf8Encode('runlumi-secret-bytes');
  const std = Buffer.from(bytes).toString('base64');
  const spaced = `${std.slice(0, 8)}\n  ${std.slice(8)}`;
  assert.deepEqual(decodeBase64Flexible(spaced), bytes);
  assert.deepEqual(decodeBase64Flexible(base64UrlEncodeBytes(bytes)), bytes);
  assert.throws(
    () => decodeBase64Flexible('not!valid@base64'),
    (err: unknown) => err instanceof JwtToolError && err.code === 'invalid-secret-base64',
  );
});

test('constantTimeEqual accurately compares equal and unequal byte arrays', () => {
  assert.equal(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3])), true);
  assert.equal(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4])), false);
  assert.equal(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2])), false);
});

test('Worked example: Valid HS256 starter sample matches exact timeline and signature', async () => {
  const parsed = parseJwt(SAMPLE_TOKENS['valid-hs256']);
  assert.equal(parsed.alg, 'HS256');
  assert.equal(parsed.typ, 'JWT');
  assert.equal(parsed.kid, 'runlumi-dev-2026');
  assert.equal(parsed.payload.name, 'Nguyễn Minh Anh');
  assert.equal(parsed.payload.iss, 'https://auth.runlumi.local');
  assert.equal(parsed.payload.email, 'minh.anh@northstar.local');

  const time = evaluateTimeWindow(parsed.payload, DEFAULT_REFERENCE_SEC);
  assert.equal(time.status, 'valid');
  assert.equal(time.lifetimeSec, 14_400); // 4h
  assert.equal(time.remainingSec, 10_800); // 3h
  assert.equal(time.elapsedFraction, 0.25); // 25%

  const audit = auditJwt(parsed, DEFAULT_REFERENCE_SEC);
  assert.equal(audit.criticalCount, 0);
  assert.equal(audit.warningCount, 0);
  assert.equal(audit.riskTier, 'low');

  const verified = await verifyJwtSignature(parsed, {
    algorithm: 'HS256',
    secret: DEMO_HS256_SECRET,
    secretMode: 'utf8',
  });
  assert.equal(verified.valid, true);
  assert.equal(verified.signatureBytes, 32);

  const wrong = await verifyJwtSignature(parsed, {
    algorithm: 'HS256',
    secret: 'wrong-secret',
    secretMode: 'utf8',
  });
  assert.equal(wrong.valid, false);
});

test('parseJwt strips Bearer prefix and reports exact errors for malformed tokens', () => {
  const withBearer = parseJwt(`  Bearer ${SAMPLE_TOKENS['valid-hs256']}  `);
  assert.equal(withBearer.hadBearerPrefix, true);
  assert.equal(withBearer.alg, 'HS256');

  assert.throws(
    () => parseJwt('   '),
    (err: unknown) => err instanceof JwtToolError && err.code === 'empty-token',
  );
  assert.throws(
    () => parseJwt('a.b'),
    (err: unknown) => err instanceof JwtToolError && err.code === 'invalid-format',
  );
  assert.throws(
    () => parseJwt('a.b.c.d'),
    (err: unknown) => err instanceof JwtToolError && err.code === 'invalid-format',
  );
  assert.throws(
    () => parseJwt('a!b.c.d'),
    (err: unknown) => err instanceof JwtToolError && err.code === 'invalid-base64url-header',
  );
  assert.throws(
    () => parseJwt(`${base64UrlEncodeJson({ alg: 'HS256' })}.${base64UrlEncodeBytes(new Uint8Array([0xff, 0xfe]))}.`),
    (err: unknown) => err instanceof JwtToolError && err.code === 'invalid-utf8',
  );
  assert.throws(
    () => parseJwt(`${base64UrlEncodeBytes(utf8Encode('not-json'))}.${base64UrlEncodeJson({})}.`),
    (err: unknown) => err instanceof JwtToolError && err.code === 'invalid-json-header',
  );
  assert.throws(
    () => parseJwt(`${base64UrlEncodeJson(['array'])}.${base64UrlEncodeJson({})}.`),
    (err: unknown) => err instanceof JwtToolError && err.code === 'header-not-object',
  );
  assert.throws(
    () => parseJwt(`${base64UrlEncodeJson({ alg: 'HS256' })}.${base64UrlEncodeJson([1, 2])}.`),
    (err: unknown) => err instanceof JwtToolError && err.code === 'payload-not-object',
  );
  assert.throws(
    () => parseJwt('a'.repeat(MAX_TOKEN_LENGTH + 1)),
    (err: unknown) => err instanceof JwtToolError && err.code === 'token-too-large',
  );
});

test('Expired RS256 and insecure alg: none starter samples trigger expected audits', () => {
  const expired = parseJwt(SAMPLE_TOKENS['expired-rs256']);
  const expWindow = evaluateTimeWindow(expired.payload, DEFAULT_REFERENCE_SEC);
  assert.equal(expWindow.status, 'expired');
  assert.equal(expWindow.remainingSec, -86_400); // expired 24h ago
  assert.equal(expWindow.lifetimeSec, 36 * 86_400); // 36 days
  const expAudit = auditJwt(expired, DEFAULT_REFERENCE_SEC);
  const expCodes = new Set(expAudit.findings.map((f) => f.code));
  assert.ok(expCodes.has('expired-token'));
  assert.ok(expCodes.has('long-lifetime'));

  const insecure = parseJwt(SAMPLE_TOKENS['insecure-none']);
  const insAudit = auditJwt(insecure, DEFAULT_REFERENCE_SEC);
  const insCodes = new Set(insAudit.findings.map((f) => f.code));
  assert.ok(insCodes.has('alg-none'));
  assert.ok(insCodes.has('kid-path-traversal'));
  assert.ok(insCodes.has('missing-exp'));
  assert.ok(insCodes.has('sensitive-pii-key'));
  assert.ok(insCodes.has('missing-iss-or-aud'));
  assert.equal(insAudit.riskTier, 'critical');
  // Ensure secret value itself is never leaked into audit detail
  const piiFinding = insAudit.findings.find((f) => f.code === 'sensitive-pii-key');
  assert.equal(piiFinding?.detail, 'apiKey');
});

test('Audit detects key confusion, empty signature, SQLi kid, nested PII, and oversized token', () => {
  const confusionToken = `${base64UrlEncodeJson({
    alg: 'HS256',
    kid: 'rsa-public-key',
    jku: 'https://evil.local/jwks.json',
  })}.${base64UrlEncodeJson({
    iat: DEFAULT_REFERENCE_SEC + 900,
    nbf: DEFAULT_REFERENCE_SEC + 600,
    exp: DEFAULT_REFERENCE_SEC + 300,
    nested: { password: 'should-not-appear-in-detail' },
    blob: 'x'.repeat(4200),
  })}.`;

  const parsed = parseJwt(confusionToken);
  const audit = auditJwt(parsed, DEFAULT_REFERENCE_SEC);
  const codes = new Set(audit.findings.map((f) => f.code));
  assert.ok(codes.has('empty-signature'));
  assert.ok(codes.has('header-embedded-key'));
  assert.ok(codes.has('alg-confusion-hint'));
  assert.ok(codes.has('iat-in-future'));
  assert.ok(codes.has('nbf-in-future'));
  assert.ok(codes.has('exp-before-nbf'));
  assert.ok(codes.has('sensitive-pii-key'));
  assert.ok(codes.has('oversized-token'));
  const pii = audit.findings.find((f) => f.code === 'sensitive-pii-key');
  assert.equal(pii?.detail, 'nested.password');

  const sqliToken = `${base64UrlEncodeJson({ alg: 'HS256', kid: "key' OR '1'='1" })}.${base64UrlEncodeJson({
    iss: 'a',
    aud: 'b',
    exp: DEFAULT_REFERENCE_SEC + 60,
  })}.sig`;
  const sqliAudit = auditJwt(parseJwt(sqliToken), DEFAULT_REFERENCE_SEC);
  assert.ok(sqliAudit.findings.some((f) => f.code === 'kid-sqli-hint'));
});

test('Time-window handles not-yet-valid, no-exp, invalid-claims, and clock skew', () => {
  const nbfWindow = evaluateTimeWindow(
    { iat: 1000, nbf: 2000, exp: 3000 },
    1990,
    0,
  );
  assert.equal(nbfWindow.status, 'not-yet-valid');
  assert.equal(nbfWindow.untilActiveSec, 10);

  const skewedOk = evaluateTimeWindow({ iat: 1000, nbf: 2000, exp: 3000 }, 1990, 15);
  assert.equal(skewedOk.status, 'valid');

  assert.equal(evaluateTimeWindow({ sub: 'u' }, 1000).status, 'no-exp');
  assert.equal(evaluateTimeWindow({ nbf: 2000, exp: 2000 }, 1500).status, 'invalid-claims');
});

test('signHsJwt & verifyJwtSignature support HS256, HS384, HS512 with UTF-8 and Base64 secrets', async () => {
  const base64Secret = Buffer.from('binary-key-material-0123456789').toString('base64');
  for (const alg of ['HS256', 'HS384', 'HS512'] as const) {
    const signed = await signHsJwt(
      { alg, typ: 'JWT' },
      { sub: 'alice', name: 'Trần Văn Đức', exp: DEFAULT_REFERENCE_SEC + 3600 },
      base64Secret,
      'base64',
      alg,
    );
    const parsed = parseJwt(signed.token);
    const ok = await verifyJwtSignature(parsed, {
      algorithm: alg,
      secret: base64Secret,
      secretMode: 'base64',
    });
    assert.equal(ok.valid, true);
    assert.equal(ok.algorithm, alg);

    // Tamper payload
    const tamperedRaw = `${parsed.headerB64}.${base64UrlEncodeJson({
      ...parsed.payload,
      sub: 'mallory',
    })}.${parsed.signatureB64}`;
    const tamperedVerify = await verifyJwtSignature(parseJwt(tamperedRaw), {
      algorithm: alg,
      secret: base64Secret,
      secretMode: 'base64',
    });
    assert.equal(tamperedVerify.valid, false);
  }
});

test('RS256 & ES256 SPKI PEM offline verification succeeds for valid signatures and rejects wrong keys', async () => {
  // RS256 keypair
  const rsaPair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  const rsaSpki = toPem(await crypto.subtle.exportKey('spki', rsaPair.publicKey));
  const rsaHeader = base64UrlEncodeJson({ alg: 'RS256', typ: 'JWT' });
  const rsaPayload = base64UrlEncodeJson({ sub: 'rsa-user', exp: DEFAULT_REFERENCE_SEC + 600 });
  const rsaSig = await crypto.subtle.sign(
    { name: 'RSASSA-PKCS1-v1_5' },
    rsaPair.privateKey,
    new Uint8Array(utf8Encode(`${rsaHeader}.${rsaPayload}`)),
  );
  const rsaToken = `${rsaHeader}.${rsaPayload}.${base64UrlEncodeBytes(new Uint8Array(rsaSig))}`;
  const rsaOk = await verifyJwtSignature(parseJwt(rsaToken), {
    algorithm: 'RS256',
    publicKeyPem: rsaSpki,
  });
  assert.equal(rsaOk.valid, true);

  // ES256 keypair
  const ecPair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  );
  const ecSpki = toPem(await crypto.subtle.exportKey('spki', ecPair.publicKey));
  const ecHeader = base64UrlEncodeJson({ alg: 'ES256', typ: 'JWT' });
  const ecPayload = base64UrlEncodeJson({ sub: 'ec-user', exp: DEFAULT_REFERENCE_SEC + 600 });
  const ecSig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    ecPair.privateKey,
    new Uint8Array(utf8Encode(`${ecHeader}.${ecPayload}`)),
  );
  const ecToken = `${ecHeader}.${ecPayload}.${base64UrlEncodeBytes(new Uint8Array(ecSig))}`;
  const ecOk = await verifyJwtSignature(parseJwt(ecToken), {
    algorithm: 'ES256',
    publicKeyPem: ecSpki,
  });
  assert.equal(ecOk.valid, true);

  // Cross-key mismatch: EC public key passed to RS256 verifier
  await assert.rejects(
    () =>
      verifyJwtSignature(parseJwt(rsaToken), {
        algorithm: 'RS256',
        publicKeyPem: ecSpki,
      }),
    (err: unknown) => err instanceof JwtToolError && err.code === 'alg-key-mismatch',
  );

  // Malformed ES256 signature length (not 64 bytes) returns invalid cleanly
  const badEcToken = `${ecHeader}.${ecPayload}.${base64UrlEncodeBytes(new Uint8Array(32))}`;
  const badEcRes = await verifyJwtSignature(parseJwt(badEcToken), {
    algorithm: 'ES256',
    publicKeyPem: ecSpki,
  });
  assert.equal(badEcRes.valid, false);
});

test('explainClaims, decomposeDuration, parseReferenceInputToEpoch, and buildSummaryReport', () => {
  const parsed = parseJwt(SAMPLE_TOKENS['valid-hs256']);
  const claims = explainClaims(parsed.payload, DEFAULT_REFERENCE_SEC);
  assert.equal(claims[0].key, 'iss');
  const expClaim = claims.find((c) => c.key === 'exp');
  assert.equal(expClaim?.isTimestamp, true);
  assert.equal(expClaim?.deltaSec, 10_800);
  assert.equal(expClaim?.isoUtc, '2026-12-21 15:00:00 UTC');

  const d = decomposeDuration(90_061);
  assert.deepEqual(d, {
    direction: 'future',
    totalSeconds: 90_061,
    days: 1,
    hours: 1,
    minutes: 1,
    seconds: 1,
  });
  assert.equal(decomposeDuration(0).direction, 'now');

  assert.equal(parseReferenceInputToEpoch('2026-12-21T12:00:00'), DEFAULT_REFERENCE_SEC);
  assert.equal(parseReferenceInputToEpoch(String(DEFAULT_REFERENCE_SEC)), DEFAULT_REFERENCE_SEC);
  assert.throws(
    () => parseReferenceInputToEpoch('not-a-date'),
    (err: unknown) => err instanceof JwtToolError && err.code === 'invalid-timestamp',
  );

  const summary = buildSummaryReport(
    parsed,
    evaluateTimeWindow(parsed.payload, DEFAULT_REFERENCE_SEC),
    auditJwt(parsed, DEFAULT_REFERENCE_SEC),
    'Signature Verified',
  );
  assert.ok(summary.includes('ALG: HS256'));
  assert.ok(summary.includes('SIGNATURE: Signature Verified'));
});
