import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADAPTIVE_SAFE_ZONE,
  ANDROID_ADAPTIVE_SPEC,
  ANDROID_MIPMAP_SPECS,
  BOUNDS,
  buildStoredZip,
  buildXcodeContentsJson,
  computeAdaptiveSafeZone,
  computeDrawRect,
  countZipFiles,
  crc32,
  DEFAULT_STORE_SETTINGS,
  detectImageFormatLabel,
  estimateStoredZipSize,
  getActiveExportSpecs,
  getEffectivePaddingPct,
  hasTransparentPixels,
  IOS_ICON_SPECS,
  isSupportedImageInput,
  normalizeHexColor,
  PLAY_STORE_SPEC,
  validateStoreSettings,
} from '../src/apps/app-store-icon-pack-resizer/storeIcons.ts';

test('defines official iOS, Google Play, Android mipmap, and adaptive specs', () => {
  assert.deepEqual(
    IOS_ICON_SPECS.map((s) => s.size),
    [1024, 180, 167, 152, 120, 87, 80, 76, 60, 58, 40],
  );
  assert.ok(IOS_ICON_SPECS.every((s) => s.noAlphaRequired && s.zipPath.startsWith('ios/')));

  assert.equal(PLAY_STORE_SPEC.size, 512);
  assert.equal(PLAY_STORE_SPEC.zipPath, 'play-store-512.png');

  assert.deepEqual(
    ANDROID_MIPMAP_SPECS.map((s) => s.size),
    [48, 72, 96, 144, 192],
  );
  assert.deepEqual(
    ANDROID_MIPMAP_SPECS.map((s) => s.zipPath),
    [
      'android/mipmap-mdpi/ic_launcher.png',
      'android/mipmap-hdpi/ic_launcher.png',
      'android/mipmap-xhdpi/ic_launcher.png',
      'android/mipmap-xxhdpi/ic_launcher.png',
      'android/mipmap-xxxhdpi/ic_launcher.png',
    ],
  );

  assert.equal(ANDROID_ADAPTIVE_SPEC.size, 432);
  assert.equal(ANDROID_ADAPTIVE_SPEC.adaptiveForeground, true);
  assert.equal(ANDROID_ADAPTIVE_SPEC.zipPath, 'android/mipmap-xxxhdpi/ic_launcher_foreground.png');
});

test('verifies worked example counts and Android 432x432 66% safe-zone math', () => {
  // Full default pack: 11 iOS + Contents.json + 1 Play + 5 mipmaps + 1 adaptive = 19 files
  assert.equal(getActiveExportSpecs(DEFAULT_STORE_SETTINGS).length, 18);
  assert.equal(countZipFiles(DEFAULT_STORE_SETTINGS), 19);

  // Toggling individual platform groups updates counts accurately
  assert.equal(
    countZipFiles({
      ...DEFAULT_STORE_SETTINGS,
      includePlayStore: false,
      includeAndroidMipmap: false,
      includeAndroidAdaptive: false,
    }),
    12, // 11 iOS PNGs + ios/Contents.json
  );
  assert.equal(
    countZipFiles({
      ...DEFAULT_STORE_SETTINGS,
      includeIos: false,
      includeAndroidMipmap: false,
      includeAndroidAdaptive: false,
    }),
    1, // play-store-512.png only
  );

  const zone = computeAdaptiveSafeZone(432);
  assert.equal(zone.canvasSize, 432);
  assert.equal(zone.safeRatio, 0.66);
  assert.ok(Math.abs(zone.innerSize - 285.12) < 1e-9);
  assert.ok(Math.abs(zone.insetPx - 73.44) < 1e-9);
  assert.ok(Math.abs(zone.squareAreaRatio - 0.4356) < 1e-9);

  // Effective padding enforces 17% on adaptive foreground when enabled
  assert.equal(getEffectivePaddingPct(ANDROID_ADAPTIVE_SPEC, DEFAULT_STORE_SETTINGS), 17);
  assert.equal(getEffectivePaddingPct(IOS_ICON_SPECS[0], DEFAULT_STORE_SETTINGS), 0);
  assert.equal(
    getEffectivePaddingPct(ANDROID_ADAPTIVE_SPEC, {
      ...DEFAULT_STORE_SETTINGS,
      adaptiveSafePadding: false,
      paddingPct: 5,
    }),
    5,
  );
  assert.equal(
    getEffectivePaddingPct(ANDROID_ADAPTIVE_SPEC, {
      ...DEFAULT_STORE_SETTINGS,
      adaptiveSafePadding: true,
      paddingPct: 22,
    }),
    22,
  );

  const rect = computeDrawRect(1024, 1024, 432, 'contain', ADAPTIVE_SAFE_ZONE.paddingPct);
  assert.ok(Math.abs(rect.dx - 73.44) < 1e-9);
  assert.ok(Math.abs(rect.dy - 73.44) < 1e-9);
  assert.ok(Math.abs(rect.dw - 285.12) < 1e-9);
  assert.ok(Math.abs(rect.dh - 285.12) < 1e-9);
});

test('computes contain and cover draw rectangles accurately for non-square inputs', () => {
  // Landscape 200x100 contained inside 100x100 with 0% padding
  const containWide = computeDrawRect(200, 100, 100, 'contain', 0);
  assert.equal(containWide.sx, 0);
  assert.equal(containWide.sy, 0);
  assert.equal(containWide.dw, 100);
  assert.equal(containWide.dh, 50);
  assert.equal(containWide.dx, 0);
  assert.equal(containWide.dy, 25);

  // Portrait 100x200 covered inside 100x100 with 10% padding
  const coverTall = computeDrawRect(100, 200, 100, 'cover', 10);
  assert.equal(coverTall.sx, 0);
  assert.equal(coverTall.sy, 50);
  assert.equal(coverTall.sw, 100);
  assert.equal(coverTall.sh, 100);
  assert.equal(coverTall.dx, 10);
  assert.equal(coverTall.dy, 10);
  assert.equal(coverTall.dw, 80);
  assert.equal(coverTall.dh, 80);

  // Out-of-bounds padding clamps to [0..25]
  const clampedHigh = computeDrawRect(500, 500, 100, 'contain', 50);
  assert.equal(clampedHigh.dx, BOUNDS.paddingMax);
  assert.equal(clampedHigh.dw, 100 - BOUNDS.paddingMax * 2);
});

test('detects alpha transparency accurately from RGBA pixel buffers', () => {
  const opaque = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255]);
  const semiTransparent = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 180]);
  const fullyTransparent = new Uint8ClampedArray([0, 0, 0, 0]);

  assert.equal(hasTransparentPixels(opaque), false);
  assert.equal(hasTransparentPixels(semiTransparent), true);
  assert.equal(hasTransparentPixels(fullyTransparent), true);
});

test('normalizes colors, checks image formats, and validates settings', () => {
  assert.equal(normalizeHexColor('#0af'), '#00AAFF');
  assert.equal(normalizeHexColor('1d4ed8'), '#1D4ED8');
  assert.equal(normalizeHexColor('#12345'), null);
  assert.equal(normalizeHexColor('blue'), null);

  assert.equal(isSupportedImageInput('image/png', 'icon.bin'), true);
  assert.equal(isSupportedImageInput('', 'logo.WEBP'), true);
  assert.equal(isSupportedImageInput('image/svg+xml', 'mark.svg'), true);
  assert.equal(isSupportedImageInput('image/jpeg', 'pic.jpg'), true);
  assert.equal(isSupportedImageInput('application/pdf', 'doc.pdf'), false);

  assert.equal(detectImageFormatLabel('image/svg+xml', 'a.svg'), 'SVG');
  assert.equal(detectImageFormatLabel('image/webp', 'a.webp'), 'WebP');
  assert.equal(detectImageFormatLabel('image/jpeg', 'a.jpeg'), 'JPEG');
  assert.equal(detectImageFormatLabel('image/png', 'a.png'), 'PNG');

  assert.deepEqual(validateStoreSettings(DEFAULT_STORE_SETTINGS), []);

  assert.deepEqual(
    validateStoreSettings({
      ...DEFAULT_STORE_SETTINGS,
      paddingPct: -2,
      backgroundColor: 'not-a-hex',
      appName: 'A'.repeat(31),
      includeIos: false,
      includePlayStore: false,
      includeAndroidMipmap: false,
      includeAndroidAdaptive: false,
    }),
    ['padding-range', 'bg-hex', 'app-name-length', 'no-platform-selected'],
  );
});

test('builds valid Xcode Contents.json referencing all 11 iOS icon filenames', () => {
  const raw = buildXcodeContentsJson();
  const parsed = JSON.parse(raw) as {
    images: Array<{ filename: string; idiom: string; scale: string; size: string }>;
    info: { author: string; version: number };
  };

  assert.equal(parsed.info.author, 'xcode');
  assert.equal(parsed.info.version, 1);

  const referenced = new Set(parsed.images.map((img) => img.filename));
  for (const spec of IOS_ICON_SPECS) {
    assert.ok(referenced.has(spec.filename), `Missing ${spec.filename} in Contents.json`);
  }

  const marketing = parsed.images.find((img) => img.idiom === 'ios-marketing');
  assert.ok(marketing);
  assert.equal(marketing.filename, 'icon-1024.png');
  assert.equal(marketing.size, '1024x1024');
  assert.equal(marketing.scale, '1x');
});

test('computes IEEE 802.3 CRC-32 and builds valid stored ZIP archive', () => {
  const encoder = new TextEncoder();
  assert.equal(crc32(encoder.encode('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0x00000000);

  const entries = [
    { name: 'ios/icon-1024.png', data: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) },
    { name: 'ios/Contents.json', data: encoder.encode(buildXcodeContentsJson()) },
    { name: 'play-store-512.png', data: new Uint8Array([1, 2, 3, 4, 5]) },
    { name: 'android/mipmap-xxxhdpi/ic_launcher_foreground.png', data: new Uint8Array([9, 8, 7]) },
  ];

  const zip = buildStoredZip(entries);
  assert.equal(
    zip.length,
    estimateStoredZipSize(entries.map((e) => ({ name: e.name, byteLength: e.data.length }))),
  );

  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const decoder = new TextDecoder();

  let offset = 0;
  for (const entry of entries) {
    assert.equal(view.getUint32(offset, true), 0x04034b50);
    assert.equal(view.getUint16(offset + 6, true), 0x0800);
    assert.equal(view.getUint16(offset + 8, true), 0);
    assert.equal(view.getUint32(offset + 14, true), crc32(entry.data));
    const size = view.getUint32(offset + 22, true);
    assert.equal(size, entry.data.length);
    const nameLen = view.getUint16(offset + 26, true);
    assert.equal(decoder.decode(zip.slice(offset + 30, offset + 30 + nameLen)), entry.name);
    const dataStart = offset + 30 + nameLen;
    assert.deepEqual(zip.slice(dataStart, dataStart + size), entry.data);
    offset = dataStart + size;
  }

  const centralStart = offset;
  for (const entry of entries) {
    assert.equal(view.getUint32(offset, true), 0x02014b50);
    const nameLen = view.getUint16(offset + 28, true);
    assert.equal(decoder.decode(zip.slice(offset + 46, offset + 46 + nameLen)), entry.name);
    offset += 46 + nameLen;
  }

  assert.equal(view.getUint32(offset, true), 0x06054b50);
  assert.equal(view.getUint16(offset + 8, true), entries.length);
  assert.equal(view.getUint32(offset + 12, true), offset - centralStart);
  assert.equal(view.getUint32(offset + 16, true), centralStart);
  assert.equal(offset + 22, zip.length);
});
