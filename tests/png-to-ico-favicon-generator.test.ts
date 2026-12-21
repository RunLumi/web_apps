import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildHeadSnippet,
  buildStoredZip,
  buildWebManifest,
  computeCornerRadiusPx,
  computeDrawRect,
  computeIcoByteSize,
  crc32,
  DEFAULT_PACK_SETTINGS,
  detectImageFormatLabel,
  encodeIco,
  estimateStoredZipSize,
  hasPngSignature,
  isSupportedImageInput,
  normalizeBasePath,
  normalizeHexColor,
  parseIco,
  PNG_SIGNATURE,
  validatePackSettings,
} from '../src/apps/png-to-ico-favicon-generator/icoPack.ts';

function makeFakePng(totalLength: number, fillByte = 0x42): Uint8Array {
  assert.ok(totalLength >= PNG_SIGNATURE.length);
  const bytes = new Uint8Array(totalLength);
  bytes.set(PNG_SIGNATURE, 0);
  bytes.fill(fillByte, PNG_SIGNATURE.length);
  return bytes;
}

describe('png-to-ico-favicon-generator pure logic', () => {
  it('encodes multi-resolution ICO matching exact worked example byte counts', () => {
    const png16 = makeFakePng(542, 0x16);
    const png32 = makeFakePng(1284, 0x32);
    const png48 = makeFakePng(2190, 0x48);

    const ico = encodeIco([
      { size: 48, pngBytes: png48 },
      { size: 16, pngBytes: png16 },
      { size: 32, pngBytes: png32 },
    ]);

    assert.equal(computeIcoByteSize([542, 1284, 2190]), 4070);
    assert.equal(ico.length, 4070);

    const parsed = parseIco(ico);
    assert.equal(parsed.reserved, 0);
    assert.equal(parsed.type, 1);
    assert.equal(parsed.count, 3);

    // Sorted ascending: 16, 32, 48
    assert.deepEqual(
      parsed.entries.map((e) => e.width),
      [16, 32, 48],
    );
    assert.deepEqual(
      parsed.entries.map((e) => e.height),
      [16, 32, 48],
    );
    assert.deepEqual(
      parsed.entries.map((e) => e.offset),
      [54, 54 + 542, 54 + 542 + 1284],
    );
    for (const entry of parsed.entries) {
      assert.equal(entry.planes, 1);
      assert.equal(entry.bitCount, 32);
      assert.equal(entry.colorCount, 0);
      assert.equal(entry.reserved, 0);
      assert.equal(entry.isPng, true);
    }
    assert.deepEqual(parsed.entries[0].data, png16);
    assert.deepEqual(parsed.entries[1].data, png32);
    assert.deepEqual(parsed.entries[2].data, png48);
  });

  it('writes raw 0x0 width/height bytes for 256x256 per Microsoft ICO spec', () => {
    const png16 = makeFakePng(542, 0x11);
    const png32 = makeFakePng(1284, 0x22);
    const png48 = makeFakePng(2190, 0x33);
    const png256 = makeFakePng(4096, 0x44);

    const ico = encodeIco([
      { size: 16, pngBytes: png16 },
      { size: 32, pngBytes: png32 },
      { size: 48, pngBytes: png48 },
      { size: 256, pngBytes: png256 },
    ]);

    // 6 + 4 * 16 = 70 byte header
    assert.equal(ico.length, 70 + 542 + 1284 + 2190 + 4096);

    // 4th ICONDIRENTRY starts at 6 + 3 * 16 = 54
    assert.equal(ico[54], 0);
    assert.equal(ico[55], 0);

    const parsed = parseIco(ico);
    assert.equal(parsed.entries[3].width, 256);
    assert.equal(parsed.entries[3].height, 256);
    assert.equal(parsed.entries[3].offset, 70 + 542 + 1284 + 2190);
    assert.equal(parsed.entries[3].isPng, true);
  });

  it('rejects invalid ICO encoder and parser inputs', () => {
    assert.throws(() => encodeIco([]));
    assert.throws(() => encodeIco([{ size: 0, pngBytes: makeFakePng(16) }]));
    assert.throws(() => encodeIco([{ size: 257, pngBytes: makeFakePng(16) }]));
    assert.throws(() =>
      encodeIco([
        { size: 32, pngBytes: makeFakePng(16) },
        { size: 32, pngBytes: makeFakePng(16) },
      ]),
    );
    assert.throws(() => encodeIco([{ size: 16, pngBytes: new Uint8Array([1, 2, 3, 4]) }]));
    assert.equal(hasPngSignature(new Uint8Array([0x89, 0x50])), false);

    assert.throws(() => parseIco(new Uint8Array([0, 0, 1])));
    assert.throws(() => parseIco(new Uint8Array([0, 0, 2, 0, 1, 0])));
    assert.throws(() => parseIco(new Uint8Array([0, 0, 1, 0, 0, 0])));
  });

  it('computes standard IEEE 802.3 CRC-32 checksums', () => {
    const enc = new TextEncoder();
    assert.equal(crc32(new Uint8Array()), 0x00000000);
    assert.equal(crc32(enc.encode('123456789')), 0xcbf43926);
  });

  it('builds valid method-0 stored ZIP archives matching estimated size', () => {
    const ico = encodeIco([{ size: 16, pngBytes: makeFakePng(64, 0xaa) }]);
    const manifest = new TextEncoder().encode(
      buildWebManifest({
        name: 'Test App',
        shortName: 'Test',
        themeColor: '#2563EB',
        backgroundColor: '#FFFFFF',
      }),
    );

    const entries = [
      { name: 'favicon.ico', data: ico },
      { name: 'site.webmanifest', data: manifest },
    ];
    const zip = buildStoredZip(entries);
    const estimated = estimateStoredZipSize(
      entries.map((e) => ({ name: e.name, byteLength: e.data.length })),
    );
    assert.equal(zip.length, estimated);

    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    // First local header signature
    assert.equal(view.getUint32(0, true), 0x04034b50);
    // UTF-8 flag
    assert.equal(view.getUint16(6, true), 0x0800);
    // Compression method 0 = STORE
    assert.equal(view.getUint16(8, true), 0);
    // CRC matches
    assert.equal(view.getUint32(14, true), crc32(ico));

    // EOCD at the end (no comment)
    const eocdOffset = zip.length - 22;
    assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
    assert.equal(view.getUint16(eocdOffset + 10, true), 2);

    const cdOffset = view.getUint32(eocdOffset + 16, true);
    assert.equal(view.getUint32(cdOffset, true), 0x02014b50);

    assert.throws(() => buildStoredZip([]));
    assert.throws(() =>
      buildStoredZip([
        { name: 'a.png', data: new Uint8Array([1]) },
        { name: '/a.png', data: new Uint8Array([2]) },
      ]),
    );
  });

  it('computes contain/cover draw rects and exact Apple Touch Icon safe box', () => {
    const apple = computeDrawRect(512, 512, 180, 'contain', 10);
    assert.deepEqual(apple, {
      sx: 0,
      sy: 0,
      sw: 512,
      sh: 512,
      dx: 18,
      dy: 18,
      dw: 144,
      dh: 144,
    });

    const wideContain = computeDrawRect(200, 100, 100, 'contain', 0);
    assert.deepEqual(wideContain, {
      sx: 0,
      sy: 0,
      sw: 200,
      sh: 100,
      dx: 0,
      dy: 25,
      dw: 100,
      dh: 50,
    });

    const wideCover = computeDrawRect(200, 100, 100, 'cover', 10);
    assert.deepEqual(wideCover, {
      sx: 50,
      sy: 0,
      sw: 100,
      sh: 100,
      dx: 10,
      dy: 10,
      dw: 80,
      dh: 80,
    });

    assert.equal(computeCornerRadiusPx(100, 0), 0);
    assert.equal(computeCornerRadiusPx(100, 25), 25);
    assert.equal(computeCornerRadiusPx(100, 50), 50);
    assert.equal(computeCornerRadiusPx(100, 99), 50);
    assert.throws(() => computeDrawRect(0, 100, 32, 'contain', 0));
  });

  it('generates valid site.webmanifest and escaped HTML head snippet', () => {
    const raw = buildWebManifest({
      name: 'My Cool App',
      shortName: 'Cool',
      themeColor: '#0af',
      backgroundColor: '#fff',
      basePath: 'assets/icons',
    });
    const parsed = JSON.parse(raw);
    assert.equal(parsed.name, 'My Cool App');
    assert.equal(parsed.short_name, 'Cool');
    assert.equal(parsed.theme_color, '#00AAFF');
    assert.equal(parsed.background_color, '#FFFFFF');
    assert.equal(parsed.icons[0].src, '/assets/icons/android-chrome-192x192.png');
    assert.equal(parsed.icons[1].src, '/assets/icons/android-chrome-512x512.png');

    const snippet = buildHeadSnippet({
      icoSizes: [48, 16, 32],
      themeColor: '#2563eb',
      basePath: '/icons/',
    });
    assert.ok(snippet.includes('href="/icons/favicon.ico" sizes="16x16 32x32 48x48"'));
    assert.ok(snippet.includes('href="/icons/apple-touch-icon.png"'));
    assert.ok(snippet.includes('href="/icons/site.webmanifest"'));
    assert.ok(snippet.includes('content="#2563EB"'));

    const escaped = buildHeadSnippet({
      icoSizes: [16],
      themeColor: '#000000',
      basePath: '/"test<path>/',
    });
    assert.ok(escaped.includes('&quot;test&lt;path&gt;'));
    assert.equal(normalizeBasePath(''), '/');
    assert.equal(normalizeBasePath('assets/icons'), '/assets/icons/');
  });

  it('validates settings, hex colors, and supported image inputs', () => {
    assert.deepEqual(validatePackSettings(DEFAULT_PACK_SETTINGS), []);

    const invalidErrors = validatePackSettings({
      ...DEFAULT_PACK_SETTINGS,
      icoSizes: [],
      paddingPct: 30,
      radiusPct: -1,
      backgroundMode: 'solid',
      backgroundColor: 'nope',
      themeColor: '#1234',
      manifestBgColor: '',
      appName: 'a'.repeat(61),
      shortName: 'b'.repeat(25),
      basePath: 'c'.repeat(81),
    });
    assert.ok(invalidErrors.includes('no-ico-sizes'));
    assert.ok(invalidErrors.includes('padding-range'));
    assert.ok(invalidErrors.includes('radius-range'));
    assert.ok(invalidErrors.includes('bg-hex'));
    assert.ok(invalidErrors.includes('theme-hex'));
    assert.ok(invalidErrors.includes('manifest-bg-hex'));
    assert.ok(invalidErrors.includes('app-name-length'));
    assert.ok(invalidErrors.includes('short-name-length'));
    assert.ok(invalidErrors.includes('base-path-length'));

    assert.equal(normalizeHexColor('#abc'), '#AABBCC');
    assert.equal(normalizeHexColor('0f766e'), '#0F766E');
    assert.equal(normalizeHexColor('#zzzzzz'), null);

    assert.equal(isSupportedImageInput('image/png', 'logo.png'), true);
    assert.equal(isSupportedImageInput('', 'brand.svg'), true);
    assert.equal(isSupportedImageInput('image/webp', 'icon'), true);
    assert.equal(isSupportedImageInput('image/jpeg', 'pic.jpg'), true);
    assert.equal(isSupportedImageInput('application/pdf', 'doc.pdf'), false);

    assert.equal(detectImageFormatLabel('image/svg+xml', 'a.svg'), 'SVG');
    assert.equal(detectImageFormatLabel('', 'photo.jpeg'), 'JPEG');
  });
});
