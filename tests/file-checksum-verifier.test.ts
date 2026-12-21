import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALGO_META,
  HASH_ALGOS,
  buildCsvReport,
  buildSumManifest,
  bytesToBase64,
  bytesToHex,
  computeBytesDigests,
  constantTimeEqual,
  crc32Bytes,
  crc32Number,
  detectAlgoByHexLength,
  digestsToHexMap,
  formatByteSize,
  formatDigest,
  hexToBytes,
  matchManifestEntry,
  md5Bytes,
  parseExpectedChecksum,
  parseManifest,
  sha1Bytes,
  sha256Bytes,
  utf8Bytes,
  verifyDigest,
} from '../src/apps/file-checksum-verifier/hash.ts';

test('CRC-32 matches IEEE 802.3 standard test vectors', () => {
  assert.equal(bytesToHex(crc32Bytes(utf8Bytes(''))), '00000000');
  assert.equal(bytesToHex(crc32Bytes(utf8Bytes('123456789'))), 'cbf43926');
  assert.equal(bytesToHex(crc32Bytes(utf8Bytes('hello'))), '3610a686');
  assert.equal(crc32Number(utf8Bytes('123456789')), 0xcbf43926);
});

test('MD5 matches RFC 1321 official test vectors', () => {
  assert.equal(bytesToHex(md5Bytes(utf8Bytes(''))), 'd41d8cd98f00b204e9800998ecf8427e');
  assert.equal(bytesToHex(md5Bytes(utf8Bytes('a'))), '0cc175b9c0f1b6a831c399e269772661');
  assert.equal(bytesToHex(md5Bytes(utf8Bytes('abc'))), '900150983cd24fb0d6963f7d28e17f72');
  assert.equal(bytesToHex(md5Bytes(utf8Bytes('hello'))), '5d41402abc4b2a76b9719d911017c592');
  assert.equal(
    bytesToHex(md5Bytes(utf8Bytes('message digest'))),
    'f96b697d7cb7938d525a2f31aaf161d0',
  );
  assert.equal(
    bytesToHex(md5Bytes(utf8Bytes('abcdefghijklmnopqrstuvwxyz'))),
    'c3fcd3d76192e4007dfb496cca67e13b',
  );
});

test('SHA-1 matches FIPS 180-4 official test vectors', () => {
  assert.equal(bytesToHex(sha1Bytes(utf8Bytes(''))), 'da39a3ee5e6b4b0d3255bfef95601890afd80709');
  assert.equal(bytesToHex(sha1Bytes(utf8Bytes('abc'))), 'a9993e364706816aba3e25717850c26c9cd0d89d');
  assert.equal(bytesToHex(sha1Bytes(utf8Bytes('hello'))), 'aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d');
  assert.equal(
    bytesToHex(sha1Bytes(utf8Bytes('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'))),
    '84983e441c3bd26ebaae4aa1f95129e5e54670f1',
  );
});

test('SHA-256 matches FIPS 180-4 official test vectors', () => {
  assert.equal(
    bytesToHex(sha256Bytes(utf8Bytes(''))),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  );
  assert.equal(
    bytesToHex(sha256Bytes(utf8Bytes('abc'))),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
  assert.equal(
    bytesToHex(sha256Bytes(utf8Bytes('hello'))),
    '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
  );
  assert.equal(
    bytesToHex(sha256Bytes(utf8Bytes('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'))),
    '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
  );
});

test('computeBytesDigests computes all 6 algorithms consistently', async () => {
  const bytes = utf8Bytes('hello');
  const digests = await computeBytesDigests(bytes);
  const hex = digestsToHexMap(digests);
  assert.equal(hex['CRC-32'], '3610a686');
  assert.equal(hex.MD5, '5d41402abc4b2a76b9719d911017c592');
  assert.equal(hex['SHA-1'], 'aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d');
  assert.equal(
    hex['SHA-256'],
    '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
  );
  assert.equal(
    hex['SHA-384'],
    '59e1748777448c69de6b800d7a33bbfb9ff1b463e44354c3553bcdb9c666fa90125a3c79f90397bdf5f6a13de828684f',
  );
  assert.equal(
    hex['SHA-512'],
    '9b71d224bd62f3785d96d46ad3ea3d73319bfbc2890caadae2dff72519673ca72323c3d99ba5c11d7c7acc6e14b8c5da0c4663475c2e5c3adef46f73bcdec043',
  );
  assert.equal(bytesToBase64(digests['SHA-256']), 'LPJNul+wow4m6DsqxbninhsWHlwfp0JecwQzYpOLmCQ=');
  assert.equal(formatDigest(digests['CRC-32'], 'hex-upper'), '3610A686');
  assert.equal(formatDigest(digests['CRC-32'], 'hex-lower'), '3610a686');
  assert.equal(formatDigest(digests['CRC-32'], 'base64'), 'NhCmhg==');
});

test('multi-block UTF-8 input matches pure TS and Web Crypto', async () => {
  const sample = 'RunLumi checksum verifier — kiểm tra toàn vẹn tệp tin! '.repeat(25);
  const bytes = utf8Bytes(sample);
  const digests = await computeBytesDigests(bytes);
  assert.equal(bytesToHex(sha1Bytes(bytes)), bytesToHex(digests['SHA-1']));
  assert.equal(bytesToHex(sha256Bytes(bytes)), bytesToHex(digests['SHA-256']));
});

test('hexToBytes and constantTimeEqual handle edge cases', () => {
  assert.deepEqual(hexToBytes('deadBEEF'), new Uint8Array([0xde, 0xad, 0xbe, 0xef]));
  assert.equal(hexToBytes('abc'), null);
  assert.equal(hexToBytes('zzzz'), null);
  assert.equal(hexToBytes(''), null);
  assert.equal(constantTimeEqual('abc123', 'abc123'), true);
  assert.equal(constantTimeEqual('abc123', 'abc124'), false);
  assert.equal(constantTimeEqual('abc123', 'abc12'), false);
});

test('detectAlgoByHexLength and ALGO_META align for all 6 algorithms', () => {
  for (const algo of HASH_ALGOS) {
    const meta = ALGO_META[algo];
    assert.equal(detectAlgoByHexLength('0'.repeat(meta.hexLength)), algo);
    assert.equal(meta.bytes * 2, meta.hexLength);
    assert.equal(meta.bytes * 8, meta.bits);
  }
  assert.equal(detectAlgoByHexLength('abcd'), null);
});

test('parseExpectedChecksum recognizes GNU, BSD, labeled hex, spaced hex, and Base64', () => {
  const sha256Hello = '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824';

  const gnu = parseExpectedChecksum(`${sha256Hello}  ./downloads/hello.txt`);
  assert.equal(gnu.format, 'gnu');
  assert.equal(gnu.algo, 'SHA-256');
  assert.equal(gnu.filename, './downloads/hello.txt');
  assert.equal(gnu.normalizedHex, sha256Hello);

  const gnuBin = parseExpectedChecksum(`${sha256Hello} *archive.tar.gz`);
  assert.equal(gnuBin.format, 'gnu');
  assert.equal(gnuBin.filename, 'archive.tar.gz');

  const bsd = parseExpectedChecksum(`SHA256 (release.zip) = ${sha256Hello.toUpperCase()}`);
  assert.equal(bsd.format, 'bsd');
  assert.equal(bsd.algo, 'SHA-256');
  assert.equal(bsd.filename, 'release.zip');
  assert.equal(bsd.normalizedHex, sha256Hello);

  const labeled = parseExpectedChecksum(`sha256: ${sha256Hello}`);
  assert.equal(labeled.format, 'hex');
  assert.equal(labeled.algo, 'SHA-256');
  assert.equal(labeled.normalizedHex, sha256Hello);

  const colonHex = parseExpectedChecksum('36:10:A6:86');
  assert.equal(colonHex.format, 'hex');
  assert.equal(colonHex.algo, 'CRC-32');
  assert.equal(colonHex.normalizedHex, '3610a686');

  const b64 = parseExpectedChecksum('LPJNul+wow4m6DsqxbninhsWHlwfp0JecwQzYpOLmCQ=');
  assert.equal(b64.format, 'base64');
  assert.equal(b64.algo, 'SHA-256');
  assert.equal(b64.normalizedHex, sha256Hello);

  const invalid = parseExpectedChecksum('not-a-valid-checksum!');
  assert.equal(invalid.format, 'invalid');
  assert.equal(invalid.algo, null);
});

test('verifyDigest returns match, mismatch, empty, and invalid accurately', async () => {
  const hexMap = digestsToHexMap(await computeBytesDigests(utf8Bytes('hello')));
  const empty = verifyDigest(hexMap, '   ');
  assert.equal(empty.status, 'empty');

  const invalid = verifyDigest(hexMap, 'xyz');
  assert.equal(invalid.status, 'invalid');

  const matchMd5 = verifyDigest(hexMap, '5D41402ABC4B2A76B9719D911017C592');
  assert.equal(matchMd5.status, 'match');
  assert.equal(matchMd5.algo, 'MD5');

  const mismatchSha = verifyDigest(
    hexMap,
    'SHA256 (hello.txt) = 0000000000000000000000000000000000000000000000000000000000000000',
  );
  assert.equal(mismatchSha.status, 'mismatch');
  assert.equal(mismatchSha.algo, 'SHA-256');
  assert.equal(mismatchSha.expectedFilename, 'hello.txt');
});

test('parseManifest and matchManifestEntry handle GNU, BSD, comments, and paths', () => {
  const manifestText = [
    '# Release checksums',
    '',
    '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824  ./dist/app.zip',
    'SHA1 (notes.txt) = aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d',
    '5d41402abc4b2a76b9719d911017c592 *image.png',
    '; ignored comment',
    'bad line ignored',
  ].join('\n');

  const entries = parseManifest(manifestText);
  assert.equal(entries.length, 3);
  assert.equal(entries[0].algo, 'SHA-256');
  assert.equal(entries[1].algo, 'SHA-1');
  assert.equal(entries[2].algo, 'MD5');

  assert.equal(matchManifestEntry('app.zip', entries)?.algo, 'SHA-256');
  assert.equal(matchManifestEntry('NOTES.TXT', entries)?.algo, 'SHA-1');
  assert.equal(matchManifestEntry('missing.bin', entries), null);

  const singleRaw = parseManifest('3610a686');
  assert.equal(matchManifestEntry('anything.bin', singleRaw)?.algo, 'CRC-32');
});

test('buildSumManifest, buildCsvReport, and formatByteSize produce safe valid output', async () => {
  const manifest = buildSumManifest([
    { filename: 'hello.txt', hex: '2CF24DBA5FB0A30E26E83B2AC5B9E29E1B161E5C1FA7425E73043362938B9824' },
  ]);
  assert.equal(
    manifest,
    '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824  hello.txt\n',
  );

  const digests = digestsToHexMap(await computeBytesDigests(utf8Bytes('hello')));
  const csv = buildCsvReport([
    {
      filename: '=HYPERLINK("evil")',
      sizeBytes: 5,
      digests,
      status: 'match',
      matchedAlgo: 'SHA-256',
    },
  ]);
  assert.ok(csv.startsWith('filename,size_bytes,crc32,md5,sha1,sha256,sha384,sha512,verification_status,matched_algorithm\n'));
  assert.ok(csv.includes('"\'=HYPERLINK(""evil"")"'));

  assert.equal(formatByteSize(512), '512 B');
  assert.equal(formatByteSize(2048), '2.0 KB');
  assert.equal(formatByteSize(1_048_576), '1.00 MB');
});
