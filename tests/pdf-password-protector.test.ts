import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  authenticateOwnerPassword,
  authenticateUserPassword,
  bytesToHex,
  bytesToLatin1,
  computeEncryptionKey,
  computeObjectKey,
  computeOwnerValue,
  computeUserValue,
  decodePermissions,
  detectPermissionPreset,
  encodePermissions,
  encryptPdfBytes,
  decryptPdfObjectsWithPassword,
  estimatePasswordStrength,
  generateStrongPassword,
  hexToBytes,
  isLargePdfFile,
  latin1ToBytes,
  md5Hex,
  padPassword,
  parseEncryptDictionary,
  PDF_PASSWORD_PADDING,
  PdfEncryptError,
  PERMISSION_PRESETS,
  rc4,
  sanitizeEncryptedFilename,
  verifyPdfPassword,
} from '../src/apps/pdf-password-protector/encryptPdf.ts';

function buildClassicTestPdf(version = '1.7'): Uint8Array {
  const stream1 = 'BT /F1 12 Tf 72 720 Td (Secret Contract Total $14,800) Tj ET';
  const stream2 = 'q 1 0 0 1 0 0 cm (Indirect Length Stream Payload) Tj Q';

  const objects: { num: number; body: string }[] = [
    { num: 1, body: '<< /Type /Catalog /Pages 2 0 R >>' },
    { num: 2, body: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>' },
    { num: 3, body: '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents [4 0 R 5 0 R] >>' },
    { num: 4, body: `<< /Length ${stream1.length} >>\nstream\n${stream1}\nendstream` },
    { num: 5, body: `<< /Length 6 0 R /Length1 999 >>\nstream\n${stream2}\nendstream` },
    { num: 6, body: String(stream2.length) },
    {
      num: 7,
      body: '<< /Title (Confidential \\(Draft\\) \\\\ \\101) /Author (Northwind Author) /Subject <48656C6C6F> >>',
    },
  ];

  let out = `%PDF-${version}\n`;
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(out.length);
    out += `${obj.num} 0 obj\n${obj.body}\nendobj\n`;
  }
  const xrefOffset = out.length;
  out += `xref\n0 ${objects.length + 1}\n`;
  out += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R /ID [<0123456789ABCDEF0123456789ABCDEF> <0123456789ABCDEF0123456789ABCDEF>] >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return latin1ToBytes(out);
}

describe('MD5 (RFC 1321 test vectors)', () => {
  it('matches all 7 standard RFC 1321 digests', () => {
    assert.equal(md5Hex(''), 'd41d8cd98f00b204e9800998ecf8427e');
    assert.equal(md5Hex('a'), '0cc175b9c0f1b6a831c399e269772661');
    assert.equal(md5Hex('abc'), '900150983cd24fb0d6963f7d28e17f72');
    assert.equal(md5Hex('message digest'), 'f96b697d7cb7938d525a2f31aaf161d0');
    assert.equal(md5Hex('abcdefghijklmnopqrstuvwxyz'), 'c3fcd3d76192e4007dfb496cca67e13b');
    assert.equal(
      md5Hex('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'),
      'd174ab98d277d9f5a5611c2c9f419d9f',
    );
    assert.equal(md5Hex('1234567890'.repeat(8)), '57edf4a22be3c955ac49da2e2107b67a');
  });
});

describe('RC4 stream cipher', () => {
  it('matches standard RC4 test vectors and round-trips symmetrically', () => {
    const enc = new TextEncoder();
    const c1 = rc4(enc.encode('Key'), enc.encode('Plaintext'));
    assert.equal(bytesToHex(c1, true), 'BBF316E8D940AF0AD3');
    assert.equal(bytesToLatin1(rc4(enc.encode('Key'), c1)), 'Plaintext');

    const c2 = rc4(enc.encode('Wiki'), enc.encode('pedia'));
    assert.equal(bytesToHex(c2, true), '1021BF0420');

    const c3 = rc4(enc.encode('Secret'), enc.encode('Attack at dawn'));
    assert.equal(bytesToHex(c3, true), '45A01F645FC35B383552544B9BF5');
  });
});

describe('ISO 32000-1 padding & permissions bitmask /P', () => {
  it('uses the exact 32-byte PDF padding string', () => {
    assert.equal(PDF_PASSWORD_PADDING.length, 32);
    assert.equal(PDF_PASSWORD_PADDING[0], 0x28);
    assert.equal(PDF_PASSWORD_PADDING[31], 0x7a);

    const paddedShort = padPassword('abc');
    assert.equal(paddedShort.length, 32);
    assert.deepEqual(paddedShort.subarray(0, 3), new Uint8Array([97, 98, 99]));
    assert.deepEqual(paddedShort.subarray(3), PDF_PASSWORD_PADDING.subarray(0, 29));

    const paddedLong = padPassword('X'.repeat(40));
    assert.equal(paddedLong.length, 32);
    assert.ok(paddedLong.every((b) => b === 0x58));
  });

  it('encodes exact worked example /P integers and decodes losslessly', () => {
    assert.equal(encodePermissions(PERMISSION_PRESETS.viewOnly), -3904);
    assert.equal(encodePermissions(PERMISSION_PRESETS.viewPrint), -1852);
    assert.equal(encodePermissions(PERMISSION_PRESETS.fullAccess), -4);

    assert.equal(detectPermissionPreset(PERMISSION_PRESETS.viewOnly), 'viewOnly');
    assert.equal(detectPermissionPreset(PERMISSION_PRESETS.viewPrint), 'viewPrint');
    assert.equal(detectPermissionPreset(PERMISSION_PRESETS.viewPrintForms), 'viewPrintForms');
    assert.equal(detectPermissionPreset(PERMISSION_PRESETS.fullAccess), 'fullAccess');

    const custom = { ...PERMISSION_PRESETS.viewOnly, copyText: true };
    assert.equal(detectPermissionPreset(custom), 'custom');
    assert.deepEqual(decodePermissions(encodePermissions(custom)), custom);

    // High-res print requires bit 3 (low-res print) set per Table 22
    const highOnly = { ...PERMISSION_PRESETS.viewOnly, printHighRes: true };
    const decodedHigh = decodePermissions(encodePermissions(highOnly));
    assert.equal(decodedHigh.printLowRes, true);
    assert.equal(decodedHigh.printHighRes, true);
  });
});

describe('ISO 32000-1 Algorithms 1–7 key derivation & authentication', () => {
  it('computes /O, encryption key, /U and authenticates user & owner passwords', () => {
    const fileId = hexToBytes('0123456789ABCDEF0123456789ABCDEF');
    const perms = encodePermissions(PERMISSION_PRESETS.viewPrint);
    const oVal = computeOwnerValue('OwnerSecret#9', 'UserOpen!1');
    const key = computeEncryptionKey('UserOpen!1', oVal, perms, fileId);
    const uVal = computeUserValue(key, fileId);

    assert.equal(oVal.length, 32);
    assert.equal(key.length, 16);
    assert.equal(uVal.length, 32);

    const userAuthKey = authenticateUserPassword('UserOpen!1', oVal, uVal, perms, fileId);
    assert.ok(userAuthKey);
    assert.deepEqual(userAuthKey, key);

    const ownerAuthKey = authenticateOwnerPassword('OwnerSecret#9', oVal, uVal, perms, fileId);
    assert.ok(ownerAuthKey);
    assert.deepEqual(ownerAuthKey, key);

    assert.equal(authenticateUserPassword('WrongPass', oVal, uVal, perms, fileId), null);
    assert.equal(authenticateOwnerPassword('WrongOwner', oVal, uVal, perms, fileId), null);

    // Per-object keys must vary by object and generation number
    const objKey1 = computeObjectKey(key, 4, 0);
    const objKey2 = computeObjectKey(key, 5, 0);
    const objKey3 = computeObjectKey(key, 4, 1);
    assert.equal(objKey1.length, 16);
    assert.notDeepEqual(objKey1, objKey2);
    assert.notDeepEqual(objKey1, objKey3);
  });
});

describe('Full PDF encryption, xref integrity & round-trip decryption', () => {
  it('encrypts strings and streams, rebuilds valid xref/startxref, and decrypts back accurately', () => {
    const source = buildClassicTestPdf('1.7');
    const fileId = hexToBytes('AABBCCDDEEFF00112233445566778899');
    const result = encryptPdfBytes(source, {
      userPassword: 'OpenMe2026!',
      ownerPassword: 'AdminLock#99',
      permissions: PERMISSION_PRESETS.viewPrint,
      fileId,
    });

    assert.equal(result.permissionsInt, -1852);
    assert.equal(result.objectCount, 7);
    assert.equal(result.encryptedStringsCount, 3);
    assert.equal(result.encryptedStreamsCount, 2);
    assert.match(result.encryptDictPreview, /\/Filter \/Standard/);
    assert.match(result.encryptDictPreview, /\/V 2/);
    assert.match(result.encryptDictPreview, /\/R 3/);
    assert.match(result.encryptDictPreview, /\/Length 128/);
    assert.match(result.encryptDictPreview, /\/P -1852/);

    // Plaintext strings and streams MUST NOT appear in clear text inside encrypted PDF
    const encryptedText = bytesToLatin1(result.bytes);
    assert.ok(!encryptedText.includes('Secret Contract Total'));
    assert.ok(!encryptedText.includes('Indirect Length Stream Payload'));
    assert.ok(!encryptedText.includes('Northwind Author'));
    assert.ok(!encryptedText.includes('<48656C6C6F>'));

    // startxref points straight to "xref\n"
    const sxMatch = encryptedText.match(/startxref\n(\d+)\n%%EOF/);
    assert.ok(sxMatch);
    const xrefOffset = Number(sxMatch[1]);
    assert.equal(encryptedText.slice(xrefOffset, xrefOffset + 5), 'xref\n');

    // Parse /Encrypt dictionary and check every password role
    const dict = parseEncryptDictionary(result.bytes);
    assert.equal(dict.filter, 'Standard');
    assert.equal(dict.v, 2);
    assert.equal(dict.r, 3);
    assert.equal(dict.length, 128);
    assert.equal(dict.p, -1852);

    const userVerify = verifyPdfPassword(result.bytes, 'OpenMe2026!');
    assert.equal(userVerify.valid, true);
    assert.equal(userVerify.role, 'user');

    const ownerVerify = verifyPdfPassword(result.bytes, 'AdminLock#99');
    assert.equal(ownerVerify.valid, true);
    assert.equal(ownerVerify.role, 'owner');

    const wrongVerify = verifyPdfPassword(result.bytes, 'OpenMe2026?');
    assert.equal(wrongVerify.valid, false);
    assert.equal(wrongVerify.role, null);

    // Round-trip decrypt with BOTH user password and owner password
    for (const [pw, expectedRole] of [
      ['OpenMe2026!', 'user'],
      ['AdminLock#99', 'owner'],
    ] as const) {
      const dec = decryptPdfObjectsWithPassword(result.bytes, pw);
      assert.equal(dec.role, expectedRole);

      const s1Text = bytesToLatin1(dec.objects.get(4)!);
      assert.ok(s1Text.includes('Secret Contract Total $14,800'));

      const s2Text = bytesToLatin1(dec.objects.get(5)!);
      assert.ok(s2Text.includes('Indirect Length Stream Payload'));

      const infoText = bytesToLatin1(dec.objects.get(7)!);
      // Title was "Confidential (Draft) \ A" => check hex-encoded decoded bytes
      assert.ok(infoText.includes(`<${bytesToHex(latin1ToBytes('Confidential (Draft) \\ A'), true)}>`));
      assert.ok(infoText.includes(`<${bytesToHex(latin1ToBytes('Northwind Author'), true)}>`));
      assert.ok(infoText.includes(`<${bytesToHex(latin1ToBytes('Hello'), true)}>`));
    }
  });

  it('bumps PDF version < 1.4 to 1.4 and handles same user/owner password', () => {
    const source = buildClassicTestPdf('1.2');
    const result = encryptPdfBytes(source, {
      userPassword: 'SinglePassword1!',
      permissions: PERMISSION_PRESETS.viewOnly,
    });
    assert.equal(result.pdfVersion, '1.4');
    assert.equal(result.permissionsInt, -3904);
    assert.ok(bytesToLatin1(result.bytes).startsWith('%PDF-1.4\n'));
    const check = verifyPdfPassword(result.bytes, 'SinglePassword1!');
    assert.equal(check.valid, true);
    assert.equal(check.role, 'user');
  });

  it('rejects invalid inputs, empty passwords, long passwords, and already-encrypted PDFs', () => {
    const source = buildClassicTestPdf('1.7');

    assert.throws(
      () =>
        encryptPdfBytes(source, {
          userPassword: '',
          permissions: PERMISSION_PRESETS.viewOnly,
        }),
      (err: unknown) => err instanceof PdfEncryptError && err.code === 'empty_password',
    );

    assert.throws(
      () =>
        encryptPdfBytes(source, {
          userPassword: 'a'.repeat(128),
          permissions: PERMISSION_PRESETS.viewOnly,
        }),
      (err: unknown) => err instanceof PdfEncryptError && err.code === 'password_too_long',
    );

    assert.throws(
      () =>
        encryptPdfBytes(latin1ToBytes('not a pdf file at all'), {
          userPassword: 'ValidPassword1!',
          permissions: PERMISSION_PRESETS.viewOnly,
        }),
      (err: unknown) => err instanceof PdfEncryptError && err.code === 'invalid_pdf',
    );

    const encrypted = encryptPdfBytes(source, {
      userPassword: 'ValidPassword1!',
      permissions: PERMISSION_PRESETS.viewOnly,
    });
    assert.throws(
      () =>
        encryptPdfBytes(encrypted.bytes, {
          userPassword: 'AnotherPassword2!',
          permissions: PERMISSION_PRESETS.viewOnly,
        }),
      (err: unknown) => err instanceof PdfEncryptError && err.code === 'already_encrypted',
    );
  });
});

describe('Password strength meter, generator & filename helpers', () => {
  it('grades empty, weak, common, sequential, non-Latin-1, and excellent passwords', () => {
    assert.equal(estimatePasswordStrength('').grade, 'empty');

    const common = estimatePasswordStrength('password123');
    assert.equal(common.grade, 'weak');
    assert.ok(common.warnings.includes('commonPassword'));

    const seq = estimatePasswordStrength('abcd1234');
    assert.ok(seq.warnings.includes('sequentialChars'));

    const rep = estimatePasswordStrength('aaabbb111!');
    assert.ok(rep.warnings.includes('repeatedChars'));

    const unicode = estimatePasswordStrength('Mậtkhẩu2026!');
    assert.equal(unicode.hasNonLatin1, true);
    assert.ok(unicode.warnings.includes('nonLatin1'));

    const strong = estimatePasswordStrength('K9#mP2$vL8@qR5!w');
    assert.equal(strong.grade, 'excellent');
    assert.ok(strong.score >= 85);
    assert.equal(strong.classes.lower, true);
    assert.equal(strong.classes.upper, true);
    assert.equal(strong.classes.digit, true);
    assert.equal(strong.classes.symbol, true);
  });

  it('generates strong deterministic passwords containing all 4 character classes', () => {
    const rand = new Uint32Array(32);
    for (let i = 0; i < rand.length; i++) rand[i] = (i * 73 + 19) >>> 0;
    const pw = generateStrongPassword(16, rand);
    assert.equal(pw.length, 16);
    assert.match(pw, /[a-z]/);
    assert.match(pw, /[A-Z]/);
    assert.match(pw, /[0-9]/);
    assert.match(pw, /[^a-zA-Z0-9]/);
  });

  it('sanitizes output filenames and detects large files', () => {
    assert.equal(sanitizeEncryptedFilename('Q4 Report.PDF'), 'Q4-Report-protected.pdf');
    assert.equal(sanitizeEncryptedFilename('   '), 'document-protected.pdf');
    assert.equal(isLargePdfFile(26 * 1024 * 1024), true);
    assert.equal(isLargePdfFile(5 * 1024 * 1024), false);
  });
});
