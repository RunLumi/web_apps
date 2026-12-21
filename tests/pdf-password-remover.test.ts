import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUnlockedFilename,
  buildUnlockReport,
  bytesToHex,
  computeCanvasDimensions,
  computeFileEncryptionKeyR3,
  computeOwnerEntryR3,
  computeUserEntryR3,
  countRestrictedPermissions,
  cryptObjectBytesR3,
  decodePdfPermissions,
  decryptPdfBytesRC4_128,
  encodePdfPermissions,
  encryptPdfBytesRC4_128,
  hexToBytes,
  inspectPdfEncryption,
  md5,
  rc4,
  verifyPasswordR3,
} from '../src/apps/pdf-password-remover/unlockPdf.ts';

const encoder = new TextEncoder();
const decoder = new TextDecoder('latin1');

function buildMinimalClassicPdf(secretText = 'Hello Secret World (Test) 2026'): Uint8Array {
  const contentStream = `BT /F1 12 Tf 72 720 Td (${secretText}) Tj ET`;
  const objs = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Title (Confidential Q4 Report) /Author (Lumi Security) >>\nendobj\n',
  ];

  let body = '%PDF-1.7\n';
  const offsets: number[] = [0];
  for (const obj of objs) {
    offsets.push(body.length);
    body += obj;
  }
  const xrefPos = body.length;
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i += 1) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return encoder.encode(body);
}

test('RFC 1321 MD5 matches known test vectors', () => {
  assert.equal(bytesToHex(md5(encoder.encode(''))), 'd41d8cd98f00b204e9800998ecf8427e');
  assert.equal(bytesToHex(md5(encoder.encode('abc'))), '900150983cd24fb0d6963f7d28e17f72');
  assert.equal(bytesToHex(md5(encoder.encode('message digest'))), 'f96b697d7cb7938d525a2f31aaf161d0');
  assert.equal(
    bytesToHex(md5(encoder.encode('abcdefghijklmnopqrstuvwxyz'))),
    'c3fcd3d76192e4007dfb496cca67e13b',
  );
});

test('RC4 matches RFC 6229 / classic test vectors and is symmetric', () => {
  assert.equal(bytesToHex(rc4(encoder.encode('Key'), encoder.encode('Plaintext'))), 'bbf316e8d940af0ad3');
  assert.equal(bytesToHex(rc4(encoder.encode('Wiki'), encoder.encode('pedia'))), '1021bf0420');
  const key = encoder.encode('lumi-secret-key');
  const plain = encoder.encode('Binary PDF payload 0123456789!');
  const encrypted = rc4(key, plain);
  assert.notEqual(bytesToHex(encrypted), bytesToHex(plain));
  assert.equal(decoder.decode(rc4(key, encrypted)), decoder.decode(plain));
});

test('Permissions bitmask matches worked example (/P = -3388)', () => {
  const mask = encodePdfPermissions({
    canPrint: true,
    canModify: false,
    canCopy: false,
    canAnnotate: false,
    canFillForms: false,
    canExtractAccessible: true,
    canAssemble: false,
    canPrintHighRes: false,
  });
  assert.equal(mask, -3388);

  const decoded = decodePdfPermissions(-3388);
  assert.equal(decoded.rawMask, -3388);
  assert.equal(decoded.canPrint, true);
  assert.equal(decoded.canModify, false);
  assert.equal(decoded.canCopy, false);
  assert.equal(decoded.canAnnotate, false);
  assert.equal(decoded.canFillForms, false);
  assert.equal(decoded.canExtractAccessible, true);
  assert.equal(decoded.canAssemble, false);
  assert.equal(decoded.canPrintHighRes, false);
  assert.equal(countRestrictedPermissions(decoded), 6);

  const allAllowed = decodePdfPermissions(
    encodePdfPermissions({
      canPrint: true,
      canModify: true,
      canCopy: true,
      canAnnotate: true,
      canFillForms: true,
      canExtractAccessible: true,
      canAssemble: true,
      canPrintHighRes: true,
    }),
  );
  assert.equal(countRestrictedPermissions(allAllowed), 0);
});

test('inspectPdfEncryption detects RC4-40, RC4-128, AES-128, AES-256, and unencrypted PDFs', () => {
  const clean = buildMinimalClassicPdf();
  const cleanInfo = inspectPdfEncryption(clean);
  assert.equal(cleanInfo.isEncrypted, false);
  assert.equal(cleanInfo.algorithm, 'none');
  assert.equal(cleanInfo.permissions, null);

  const rc4_40 = encoder.encode(
    '%PDF-1.3\n7 0 obj\n<< /Filter /Standard /V 1 /R 2 /Length 40 /P -4 >>\nendobj\ntrailer\n<< /Encrypt 7 0 R /ID [<aa> <aa>] >>\n%%EOF',
  );
  const info40 = inspectPdfEncryption(rc4_40);
  assert.equal(info40.isEncrypted, true);
  assert.equal(info40.algorithm, 'RC4-40');
  assert.equal(info40.keyLengthBits, 40);
  assert.equal(info40.version, 1);
  assert.equal(info40.revision, 2);
  assert.equal(info40.hasFileId, true);
  assert.equal(info40.isStandardHandler, true);
  assert.equal(info40.encryptMetadata, true);

  const aes128 = encoder.encode(
    '%PDF-1.6\n9 0 obj\n<< /Filter /Standard /V 4 /R 4 /Length 128 /P -1852 /EncryptMetadata false /CF << /StdCF << /CFM /AESV2 /Length 16 >> >> /StmF /StdCF /StrF /StdCF >>\nendobj\ntrailer\n<< /Encrypt 9 0 R >>\n%%EOF',
  );
  const infoAes128 = inspectPdfEncryption(aes128);
  assert.equal(infoAes128.isEncrypted, true);
  assert.equal(infoAes128.algorithm, 'AES-128');
  assert.equal(infoAes128.keyLengthBits, 128);
  assert.equal(infoAes128.cfm, 'AESV2');
  assert.equal(infoAes128.encryptMetadata, false);

  const aes256 = encoder.encode(
    '%PDF-1.7\n12 0 obj\n<< /Filter /Standard /V 5 /R 6 /Length 256 /P -1028 /CF << /StdCF << /CFM /AESV3 /Length 32 >> >> >>\nendobj\ntrailer\n<< /Encrypt 12 0 R /ID [<0102> <0102>] >>\n%%EOF',
  );
  const infoAes256 = inspectPdfEncryption(aes256);
  assert.equal(infoAes256.isEncrypted, true);
  assert.equal(infoAes256.algorithm, 'AES-256');
  assert.equal(infoAes256.keyLengthBits, 256);
  assert.equal(infoAes256.revision, 6);
  assert.equal(infoAes256.cfm, 'AESV3');

  // Inline /Encrypt dictionary in trailer
  const inlineEnc = encoder.encode(
    '%PDF-1.4\ntrailer\n<< /Size 5 /Encrypt << /Filter /Standard /V 2 /R 3 /Length 128 /P -3388 >> >>\n%%EOF',
  );
  const infoInline = inspectPdfEncryption(inlineEnc);
  assert.equal(infoInline.isEncrypted, true);
  assert.equal(infoInline.algorithm, 'RC4-128');
  assert.equal(infoInline.permissions?.rawMask, -3388);
});

test('Standard Security Handler V=2 R=3 verifies user/owner passwords and rejects wrong passwords', () => {
  const userPw = 'lumi2026';
  const ownerPw = 'admin-master-key';
  const perms = -3388;
  const fileId = hexToBytes('0123456789abcdef0123456789abcdef');

  const ownerEntry = computeOwnerEntryR3(ownerPw, userPw);
  const fileKey = computeFileEncryptionKeyR3(userPw, ownerEntry, perms, fileId);
  const userEntry = computeUserEntryR3(fileKey, fileId);

  const okUser = verifyPasswordR3(userPw, ownerEntry, userEntry, perms, fileId);
  assert.equal(okUser.valid, true);
  assert.equal(okUser.matchedAs, 'user');
  assert.equal(bytesToHex(okUser.fileKey!), bytesToHex(fileKey));

  const okOwner = verifyPasswordR3(ownerPw, ownerEntry, userEntry, perms, fileId);
  assert.equal(okOwner.valid, true);
  assert.equal(okOwner.matchedAs, 'owner');
  assert.equal(bytesToHex(okOwner.fileKey!), bytesToHex(fileKey));

  const bad = verifyPasswordR3('wrong-password', ownerEntry, userEntry, perms, fileId);
  assert.equal(bad.valid, false);
  assert.equal(bad.matchedAs, 'none');
  assert.equal(bad.fileKey, null);

  // Per-object RC4 round-trip
  const payload = encoder.encode('Sensitive PDF stream chunk');
  const ciphertext = cryptObjectBytesR3(fileKey, 4, 0, payload);
  assert.notEqual(bytesToHex(ciphertext), bytesToHex(payload));
  const plaintext = cryptObjectBytesR3(fileKey, 4, 0, ciphertext);
  assert.equal(decoder.decode(plaintext), 'Sensitive PDF stream chunk');
});

test('Full RC4-128 classic PDF round-trip encrypts, rejects wrong password, and decrypts cleanly', () => {
  const secretPhrase = 'LUMI-SECRET-TOKEN-9942';
  const original = buildMinimalClassicPdf(secretPhrase);
  const encrypted = encryptPdfBytesRC4_128(original, {
    userPassword: 'lumi2026',
    ownerPassword: 'owner-secret',
    permissionsMask: -3388,
  });

  // Confirm ciphertext hides original plaintext strings and stream text.
  const encryptedText = decoder.decode(encrypted);
  assert.equal(encryptedText.includes(secretPhrase), false);
  assert.equal(encryptedText.includes('Confidential Q4 Report'), false);

  // Confirm inspector sees valid V=2 R=3 RC4-128 dictionary.
  const beforeInfo = inspectPdfEncryption(encrypted);
  assert.equal(beforeInfo.isEncrypted, true);
  assert.equal(beforeInfo.algorithm, 'RC4-128');
  assert.equal(beforeInfo.version, 2);
  assert.equal(beforeInfo.revision, 3);
  assert.equal(beforeInfo.keyLengthBits, 128);
  assert.equal(beforeInfo.permissions?.rawMask, -3388);
  assert.equal(countRestrictedPermissions(beforeInfo.permissions), 6);

  // Wrong password must throw cleanly.
  assert.throws(() => decryptPdfBytesRC4_128(encrypted, 'wrong-pass'), /Incorrect password/);

  // User password decrypts stream back to exact secret phrase and removes /Encrypt.
  const decryptedByUser = decryptPdfBytesRC4_128(encrypted, 'lumi2026');
  assert.equal(decryptedByUser.matchedAs, 'user');
  const decryptedText = decoder.decode(decryptedByUser.bytes);
  assert.equal(decryptedText.includes(secretPhrase), true);

  const afterInfo = inspectPdfEncryption(decryptedByUser.bytes);
  assert.equal(afterInfo.isEncrypted, false);
  assert.equal(afterInfo.algorithm, 'none');

  // Owner password also decrypts cleanly.
  const decryptedByOwner = decryptPdfBytesRC4_128(encrypted, 'owner-secret');
  assert.equal(decryptedByOwner.matchedAs, 'owner');
  assert.equal(decoder.decode(decryptedByOwner.bytes).includes(secretPhrase), true);

  // Verify unlock report summarizes cleared restrictions.
  const report = buildUnlockReport({
    before: beforeInfo,
    after: afterInfo,
    pageCount: 1,
    inputSizeBytes: encrypted.byteLength,
    outputSizeBytes: decryptedByUser.bytes.byteLength,
    dpi: 200,
    outputFilename: buildUnlockedFilename('lumi-protected-sample.pdf'),
  });
  assert.equal(report.permissionsRestored, 6);
  assert.equal(report.outputFilename, 'lumi-protected-sample-unlocked.pdf');
});

test('buildUnlockedFilename sanitizes tricky names safely', () => {
  assert.equal(buildUnlockedFilename('contract.pdf'), 'contract-unlocked.pdf');
  assert.equal(buildUnlockedFilename('report.PDF.pdf'), 'report-unlocked.pdf');
  assert.equal(buildUnlockedFilename('C:\\docs\\my:file?.pdf'), 'my-file-unlocked.pdf');
  assert.equal(buildUnlockedFilename('../secret/bank statement.pdf'), 'bank statement-unlocked.pdf');
  assert.equal(buildUnlockedFilename('already-unlocked.pdf'), 'already-unlocked.pdf');
  assert.equal(buildUnlockedFilename('   '), 'document-unlocked.pdf');
  assert.equal(buildUnlockedFilename('hợp-đồng-2026.pdf'), 'hợp-đồng-2026-unlocked.pdf');
});

test('computeCanvasDimensions respects DPI and clamps huge pages', () => {
  const a4At200 = computeCanvasDimensions(595.28, 841.89, 200);
  assert.ok(a4At200.widthPx > 1640 && a4At200.widthPx < 1660);
  assert.ok(a4At200.heightPx > 2330 && a4At200.heightPx < 2350);

  const huge = computeCanvasDimensions(2000, 4000, 300, 4200);
  assert.equal(huge.heightPx, 4200);
  assert.equal(huge.widthPx, 2100);
});
