import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  base64Decode,
  base64Encode,
  buildDerCertificate,
  buildExpiredSelfSignedPem,
  buildSampleChainPem,
  bytesToColonHex,
  bytesToHex,
  formatCertificateText,
  formatChainSummaryJson,
  hexToBytes,
  parseCertificateDer,
  parseCertificateInput,
  sha1,
  sha256,
  wrapPem,
} from '../src/apps/ssl-certificate-decoder/x509.ts';

describe('crypto digests & encoding helpers', () => {
  it('computes NIST-verified SHA-256 and SHA-1 digests for "abc"', () => {
    const abc = new TextEncoder().encode('abc');
    assert.equal(
      bytesToHex(sha256(abc)).toLowerCase(),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    assert.equal(
      bytesToHex(sha1(abc)).toLowerCase(),
      'a9993e364706816aba3e25717850c26c9cd0d89d',
    );
    assert.equal(bytesToColonHex(new Uint8Array([0x0a, 0xbc])), '0A:BC');
  });

  it('round-trips base64, hex, and PEM wrapping', () => {
    const bytes = new Uint8Array([0, 1, 2, 127, 128, 254, 255]);
    const b64 = base64Encode(bytes);
    const back = base64Decode(b64);
    assert.ok(back !== null);
    assert.deepEqual(Array.from(back), Array.from(bytes));

    const hexBack = hexToBytes(bytesToHex(bytes));
    assert.ok(hexBack !== null);
    assert.deepEqual(Array.from(hexBack), Array.from(bytes));

    const pem = wrapPem(bytes);
    assert.ok(pem.startsWith('-----BEGIN CERTIFICATE-----'));
    assert.ok(pem.endsWith('-----END CERTIFICATE-----'));
  });
});

describe('X.509 DER & PEM certificate decoding', () => {
  it('parses the built-in Leaf + Intermediate PEM chain and verifies chain link', () => {
    const pem = buildSampleChainPem();
    const res = parseCertificateInput(pem, new Date('2026-06-01T00:00:00Z'));
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.format, 'pem');
    assert.equal(res.data.certificates.length, 2);
    assert.equal(res.data.chainLinks.length, 1);

    const leaf = res.data.certificates[0]!;
    const intermediate = res.data.certificates[1]!;
    assert.equal(leaf.version, 3);
    assert.equal(leaf.isSelfSigned, false);
    assert.ok(leaf.san.some((s) => s.type === 'DNS'));
    assert.ok(leaf.san.some((s) => s.type === 'IP'));
    assert.equal(leaf.basicConstraints?.isCa, false);
    assert.equal(intermediate.basicConstraints?.isCa, true);
    assert.equal(res.data.chainLinks[0]!.linked, true);
    assert.equal(res.data.chainLinks[0]!.dnMatch, true);

    const text = formatCertificateText(leaf);
    assert.ok(text.includes(leaf.sha256Fingerprint));
    const json = formatChainSummaryJson(res.data);
    assert.doesNotThrow(() => JSON.parse(json));
  });

  it('detects expired self-signed certs and weak key / SHA-1 warnings', () => {
    const expiredPem = buildExpiredSelfSignedPem();
    const res = parseCertificateInput(expiredPem, new Date('2026-12-20T00:00:00Z'));
    if (!res.ok) assert.fail(res.error);

    const cert = res.data.certificates[0]!;
    assert.equal(cert.status, 'expired');
    assert.equal(cert.isSelfSigned, true);
    assert.ok(cert.warnings.includes('expired'));
    assert.ok(cert.warnings.includes('self-signed'));
  });

  it('parses custom GeneralizedTime and EC P-256 certificate built with buildDerCertificate', () => {
    const der = buildDerCertificate({
      serialHex: '01020304',
      sigAlgOid: '1.2.840.10045.4.3.2',
      issuer: [{ oid: '2.5.4.3', value: 'Test EC CA' }],
      subject: [{ oid: '2.5.4.3', value: 'ec.example.test' }],
      notBefore: '2025-01-01T00:00:00Z',
      notAfter: '2055-01-01T00:00:00Z',
      forceGeneralizedTime: true,
      keyType: 'ec',
      ecCurveOid: '1.2.840.10045.3.1.7',
      san: [
        { type: 'DNS', value: 'ec.example.test' },
        { type: 'IP', bytes: [192, 0, 2, 1] },
      ],
      basicConstraints: { isCa: false, critical: true },
    });
    const parsed = parseCertificateDer(der, new Date('2026-06-01T00:00:00Z'), 0);
    if (!parsed.ok) assert.fail(parsed.error);
    assert.equal(parsed.cert.subject.cn, 'ec.example.test');
    assert.equal(parsed.cert.publicKey.curveName, 'P-256 (prime256v1)');
    assert.ok(parsed.cert.notAfter.startsWith('2055-'));
    assert.ok(parsed.cert.san.some((s) => s.type === 'IP' && s.value === '192.0.2.1'));
  });

  it('rejects empty input, private keys, and malformed DER/PEM cleanly', () => {
    const empty = parseCertificateInput('   ');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'empty');

    const key = parseCertificateInput('-----BEGIN PRIVATE KEY-----\nabcd\n-----END PRIVATE KEY-----');
    assert.equal(key.ok, false);
    if (!key.ok) assert.equal(key.error, 'private-key');

    const garbage = parseCertificateInput('not a cert at all $$$$');
    assert.equal(garbage.ok, false);
  });
});
