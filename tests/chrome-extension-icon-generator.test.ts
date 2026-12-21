import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_EXT_SIZES,
  BOUNDS,
  buildActionStateSnippet,
  buildManifestV3Snippet,
  buildStoredZip,
  computeCornerRadiusPx,
  computeDisabledRgba,
  computeDrawRect,
  computeStoreSafeZone,
  crc32,
  DEFAULT_EXT_SETTINGS,
  detectImageFormatLabel,
  DISABLED_VARIANT_SIZES,
  estimateStoredZipSize,
  getActiveExportEntries,
  iconFilename,
  iconZipPath,
  isSupportedImageInput,
  isValidIconDir,
  normalizeHexColor,
  normalizeIconDir,
  REQUIRED_EXT_SIZES,
  STORE_SAFE_ZONE,
  validateExtSettings,
} from '../src/apps/chrome-extension-icon-generator/extIcons.ts';

test('defines official Manifest V3 required, optional, and disabled sizes', () => {
  assert.deepEqual([...REQUIRED_EXT_SIZES], [16, 32, 48, 128]);
  assert.deepEqual([...ALL_EXT_SIZES], [16, 32, 48, 128, 256, 512]);
  assert.deepEqual([...DISABLED_VARIANT_SIZES], [16, 32]);
  assert.equal(iconFilename(16, false), 'icon-16.png');
  assert.equal(iconFilename(128, false), 'icon-128.png');
  assert.equal(iconFilename(16, true), 'icon-16-disabled.png');
  assert.equal(iconFilename(32, true), 'icon-32-disabled.png');
});

test('verifies Chrome Web Store 128x128 / 96x96 safe-zone worked example math', () => {
  const zone = computeStoreSafeZone(128);
  assert.equal(zone.canvasSize, 128);
  assert.equal(zone.insetPx, 16);
  assert.equal(zone.innerSize, 96);
  assert.equal(zone.linearRatio, 0.75);
  assert.equal(zone.areaRatio, 0.5625);
  assert.equal(STORE_SAFE_ZONE.paddingPct, 12.5);

  // Applying 12.5% padding on a 128x128 square places artwork strictly in [16..112]
  const rect = computeDrawRect(512, 512, 128, 'contain', STORE_SAFE_ZONE.paddingPct);
  assert.equal(rect.dx, 16);
  assert.equal(rect.dy, 16);
  assert.equal(rect.dw, 96);
  assert.equal(rect.dh, 96);

  // Required-only pack in "icons/" -> 4 PNGs + manifest.json = 5 files
  const reqEntries = getActiveExportEntries({
    ...DEFAULT_EXT_SETTINGS,
    include256: false,
    include512: false,
    includeDisabled: false,
  });
  assert.equal(reqEntries.length, 4);
  assert.equal(reqEntries.length + 1, 5);

  // With disabled 16/32 variants -> 6 PNGs + manifest.json = 7 files
  const withDisabled = getActiveExportEntries({
    ...DEFAULT_EXT_SETTINGS,
    include256: false,
    include512: false,
    includeDisabled: true,
  });
  assert.equal(withDisabled.length, 6);
  assert.equal(withDisabled.length + 1, 7);

  // With 256, 512, and disabled enabled -> 8 PNGs + manifest.json = 9 files
  const allEntries = getActiveExportEntries({
    ...DEFAULT_EXT_SETTINGS,
    include256: true,
    include512: true,
    includeDisabled: true,
  });
  assert.equal(allEntries.length, 8);
  assert.equal(allEntries.length + 1, 9);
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

  // Landscape 200x100 covered inside 128x128 with 12.5% padding -> crops center 100x100
  const coverWide = computeDrawRect(200, 100, 128, 'cover', 12.5);
  assert.equal(coverWide.sx, 50);
  assert.equal(coverWide.sy, 0);
  assert.equal(coverWide.sw, 100);
  assert.equal(coverWide.sh, 100);
  assert.equal(coverWide.dx, 16);
  assert.equal(coverWide.dy, 16);
  assert.equal(coverWide.dw, 96);
  assert.equal(coverWide.dh, 96);

  // Portrait 100x300 covered inside 100x100 with 10% padding
  const coverTall = computeDrawRect(100, 300, 100, 'cover', 10);
  assert.equal(coverTall.sx, 0);
  assert.equal(coverTall.sy, 100);
  assert.equal(coverTall.sw, 100);
  assert.equal(coverTall.sh, 100);
  assert.equal(coverTall.dx, 10);
  assert.equal(coverTall.dy, 10);
  assert.equal(coverTall.dw, 80);
  assert.equal(coverTall.dh, 80);

  // Padding clamps to bounds
  const clamped = computeDrawRect(100, 100, 100, 'contain', 99);
  assert.equal(clamped.dx, BOUNDS.paddingMax);
  assert.equal(clamped.dw, 100 - BOUNDS.paddingMax * 2);
});

test('clamps corner radius and computes Rec. 709 disabled grayscale pixels', () => {
  assert.equal(computeCornerRadiusPx(128, 0), 0);
  assert.equal(computeCornerRadiusPx(128, 25), 32);
  assert.equal(computeCornerRadiusPx(128, 50), 64);
  assert.equal(computeCornerRadiusPx(128, 80), 64);
  assert.equal(computeCornerRadiusPx(128, -5), 0);

  // Pure red (255,0,0,200) at 50% opacity -> luma round(0.2126 * 255) = 54, alpha = 100
  assert.deepEqual(computeDisabledRgba(255, 0, 0, 200, 50), [54, 54, 54, 100]);
  // Pure white at 100% opacity
  assert.deepEqual(computeDisabledRgba(255, 255, 255, 255, 100), [255, 255, 255, 255]);
  // Pure green clamps opacity lower bound to 20%
  assert.deepEqual(computeDisabledRgba(0, 255, 0, 255, 0), [182, 182, 182, 51]);
});

test('normalizes colors, paths, and detects supported image formats', () => {
  assert.equal(normalizeHexColor('#fff'), '#FFFFFF');
  assert.equal(normalizeHexColor('0af'), '#00AAFF');
  assert.equal(normalizeHexColor('#2563eb'), '#2563EB');
  assert.equal(normalizeHexColor('#12345'), null);
  assert.equal(normalizeHexColor('red'), null);

  assert.equal(normalizeIconDir('  /icons//v3/  '), 'icons/v3');
  assert.equal(normalizeIconDir('assets\\ext-icons\\'), 'assets/ext-icons');
  assert.equal(iconZipPath('icons/', 'icon-16.png'), 'icons/icon-16.png');
  assert.equal(iconZipPath('', 'icon-16.png'), 'icon-16.png');

  assert.equal(isValidIconDir(''), true);
  assert.equal(isValidIconDir('icons/mv3'), true);
  assert.equal(isValidIconDir('../evil'), false);
  assert.equal(isValidIconDir('icons/./bad'), false);
  assert.equal(isValidIconDir('icons/bad name!'), false);

  assert.equal(isSupportedImageInput('image/png', 'logo.bin'), true);
  assert.equal(isSupportedImageInput('', 'brand.SVG'), true);
  assert.equal(isSupportedImageInput('image/webp', 'icon.webp'), true);
  assert.equal(isSupportedImageInput('image/jpeg', 'photo.jpg'), true);
  assert.equal(isSupportedImageInput('application/pdf', 'doc.pdf'), false);

  assert.equal(detectImageFormatLabel('image/svg+xml', 'a.svg'), 'SVG');
  assert.equal(detectImageFormatLabel('image/webp', 'a.webp'), 'WebP');
  assert.equal(detectImageFormatLabel('image/jpeg', 'a.jpeg'), 'JPEG');
  assert.equal(detectImageFormatLabel('image/png', 'a.png'), 'PNG');
});

test('validates settings boundaries and returns exact error codes', () => {
  assert.deepEqual(validateExtSettings(DEFAULT_EXT_SETTINGS), []);

  assert.deepEqual(
    validateExtSettings({
      ...DEFAULT_EXT_SETTINGS,
      paddingPct: -1,
      radiusPct: 60,
      backgroundMode: 'solid',
      backgroundColor: 'not-a-hex',
      includeDisabled: true,
      disabledOpacityPct: 10,
      extensionName: 'X'.repeat(46),
      iconDir: '../escape',
    }),
    [
      'padding-range',
      'radius-range',
      'bg-hex',
      'disabled-opacity-range',
      'extension-name-length',
      'icon-dir-invalid',
    ],
  );

  // When transparent background & disabled off, invalid bg hex / opacity are ignored
  assert.deepEqual(
    validateExtSettings({
      ...DEFAULT_EXT_SETTINGS,
      backgroundMode: 'transparent',
      backgroundColor: 'bad',
      includeDisabled: false,
      disabledOpacityPct: 0,
    }),
    [],
  );
});

test('builds valid Manifest V3 and action state snippets', () => {
  const snippet = buildManifestV3Snippet({
    ...DEFAULT_EXT_SETTINGS,
    extensionName: 'Tab Organizer',
    iconDir: 'assets/icons/',
  });
  const parsed = JSON.parse(snippet);
  assert.equal(parsed.manifest_version, 3);
  assert.equal(parsed.name, 'Tab Organizer');
  assert.deepEqual(parsed.icons, {
    '16': 'assets/icons/icon-16.png',
    '32': 'assets/icons/icon-32.png',
    '48': 'assets/icons/icon-48.png',
    '128': 'assets/icons/icon-128.png',
  });
  assert.deepEqual(parsed.action.default_icon, parsed.icons);
  assert.equal(parsed.action.default_title, 'Tab Organizer');

  // Empty iconDir places PNGs at archive root
  const rootParsed = JSON.parse(
    buildManifestV3Snippet({
      ...DEFAULT_EXT_SETTINGS,
      iconDir: '',
      extensionName: '   ',
    }),
  );
  assert.equal(rootParsed.name, DEFAULT_EXT_SETTINGS.extensionName);
  assert.equal(rootParsed.icons['128'], 'icon-128.png');

  const actionJs = buildActionStateSnippet({
    ...DEFAULT_EXT_SETTINGS,
    iconDir: 'icons',
  });
  assert.match(actionJs, /chrome\.action\.setIcon/);
  assert.match(actionJs, /icons\/icon-16\.png/);
  assert.match(actionJs, /icons\/icon-32-disabled\.png/);
});

test('computes IEEE 802.3 CRC-32 test vector', () => {
  const encoder = new TextEncoder();
  assert.equal(crc32(encoder.encode('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0x00000000);
});

test('builds valid stored ZIP archive matching size estimate and payload bytes', () => {
  const encoder = new TextEncoder();
  const entries = [
    { name: 'icons/icon-16.png', data: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]) },
    { name: 'manifest.json', data: encoder.encode('{"manifest_version":3}') },
    { name: 'icons/biểu-tượng.txt', data: encoder.encode('UTF-8 safe!') },
  ];

  const zip = buildStoredZip(entries);
  const expectedSize = estimateStoredZipSize(
    entries.map((entry) => ({ name: entry.name, byteLength: entry.data.length })),
  );
  assert.equal(zip.length, expectedSize);

  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const decoder = new TextDecoder();

  // Verify every local file header and exact payload round-trip
  let offset = 0;
  for (const entry of entries) {
    assert.equal(view.getUint32(offset, true), 0x04034b50); // Local header signature
    assert.equal(view.getUint16(offset + 6, true), 0x0800); // UTF-8 flag
    assert.equal(view.getUint16(offset + 8, true), 0); // Method 0: STORE
    const storedCrc = view.getUint32(offset + 14, true);
    assert.equal(storedCrc, crc32(entry.data));
    const compSize = view.getUint32(offset + 18, true);
    const uncompSize = view.getUint32(offset + 22, true);
    assert.equal(compSize, entry.data.length);
    assert.equal(uncompSize, entry.data.length);
    const nameLen = view.getUint16(offset + 26, true);
    const nameBytes = zip.slice(offset + 30, offset + 30 + nameLen);
    assert.equal(decoder.decode(nameBytes), entry.name);
    const dataStart = offset + 30 + nameLen;
    assert.deepEqual(zip.slice(dataStart, dataStart + uncompSize), entry.data);
    offset = dataStart + uncompSize;
  }

  // Verify central directory headers
  const centralStart = offset;
  for (const entry of entries) {
    assert.equal(view.getUint32(offset, true), 0x02014b50);
    const nameLen = view.getUint16(offset + 28, true);
    assert.equal(decoder.decode(zip.slice(offset + 46, offset + 46 + nameLen)), entry.name);
    offset += 46 + nameLen;
  }

  // Verify End of Central Directory record
  assert.equal(view.getUint32(offset, true), 0x06054b50);
  assert.equal(view.getUint16(offset + 8, true), entries.length);
  assert.equal(view.getUint16(offset + 10, true), entries.length);
  assert.equal(view.getUint32(offset + 12, true), offset - centralStart);
  assert.equal(view.getUint32(offset + 16, true), centralStart);
  assert.equal(offset + 22, zip.length);
});
