import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDiscordFilename,
  checkDiscordCompliance,
  computeDrawRect,
  DEFAULT_OPTIONS,
  DISCORD_PRESETS,
  findOptimalQuality,
  formatExtensionForMime,
  formatKiB,
  isAcceptedInputFile,
  isValidHexColor,
  PRESET_ORDER,
  quantizeChannel,
  resolveEffectiveBackground,
  resolvePresetDimensions,
  SAMPLE_SOURCE_SIZE,
  validateAssetOptions,
} from '../src/apps/discord-sticker-icon-resizer/discordAssets.ts';

test('official Discord presets match expected dimensions and byte caps', () => {
  assert.deepEqual(PRESET_ORDER, [
    'sticker',
    'emoji',
    'server-icon',
    'server-banner',
    'invite-splash',
    'avatar',
  ]);
  assert.equal(DISCORD_PRESETS.sticker.width, 320);
  assert.equal(DISCORD_PRESETS.sticker.height, 320);
  assert.equal(DISCORD_PRESETS.sticker.maxBytes, 512 * 1024);
  assert.equal(DISCORD_PRESETS.sticker.recommendedFormat, 'image/png');
  assert.equal(DISCORD_PRESETS.sticker.supportsOutline, true);

  assert.equal(DISCORD_PRESETS.emoji.width, 128);
  assert.equal(DISCORD_PRESETS.emoji.height, 128);
  assert.equal(DISCORD_PRESETS.emoji.maxBytes, 256 * 1024);

  assert.equal(DISCORD_PRESETS['server-icon'].width, 512);
  assert.equal(DISCORD_PRESETS['server-icon'].height, 512);

  assert.equal(DISCORD_PRESETS['server-banner'].width, 960);
  assert.equal(DISCORD_PRESETS['server-banner'].height, 540);
  assert.equal(DISCORD_PRESETS['server-banner'].maxBytes, 10 * 1024 * 1024);

  assert.equal(DISCORD_PRESETS['invite-splash'].width, 1920);
  assert.equal(DISCORD_PRESETS['invite-splash'].height, 1080);

  assert.deepEqual(resolvePresetDimensions('avatar', 256), { width: 256, height: 256 });
  assert.deepEqual(resolvePresetDimensions('avatar', 512), { width: 512, height: 512 });
});

test('worked example: sticker, emoji, and server banner draw rectangles match documentation', () => {
  // Custom Sticker (320x320, contain, 6% padding, 8px die-cut border)
  const sticker = computeDrawRect({
    sourceW: SAMPLE_SOURCE_SIZE,
    sourceH: SAMPLE_SOURCE_SIZE,
    targetW: 320,
    targetH: 320,
    fit: 'contain',
    paddingPct: 6,
    panXPct: 0,
    panYPct: 0,
    zoom: 1,
    cornerRadiusPct: 0,
    borderReservePx: 8,
  });
  assert.equal(sticker.padPx, 19);
  assert.equal(sticker.borderReservePx, 8);
  assert.equal(sticker.clipX, 27);
  assert.equal(sticker.clipY, 27);
  assert.equal(sticker.clipW, 266);
  assert.equal(sticker.clipH, 266);
  assert.equal(sticker.drawW, 266);
  assert.equal(sticker.drawH, 266);

  // Custom Emoji (128x128, contain, 6% padding, no border)
  const emoji = computeDrawRect({
    sourceW: SAMPLE_SOURCE_SIZE,
    sourceH: SAMPLE_SOURCE_SIZE,
    targetW: 128,
    targetH: 128,
    fit: 'contain',
    paddingPct: 6,
    panXPct: 0,
    panYPct: 0,
    zoom: 1,
    cornerRadiusPct: 0,
    borderReservePx: 0,
  });
  assert.equal(emoji.padPx, 8);
  assert.equal(emoji.clipW, 112);
  assert.equal(emoji.clipH, 112);
  assert.equal(emoji.drawW, 112);
  assert.equal(emoji.drawH, 112);

  // Server Banner (960x540, cover, 0% padding)
  const banner = computeDrawRect({
    sourceW: SAMPLE_SOURCE_SIZE,
    sourceH: SAMPLE_SOURCE_SIZE,
    targetW: 960,
    targetH: 540,
    fit: 'cover',
    paddingPct: 0,
    panXPct: 0,
    panYPct: 0,
    zoom: 1,
    cornerRadiusPct: 0,
    borderReservePx: 0,
  });
  assert.equal(banner.drawW, 960);
  assert.equal(banner.drawH, 960);
  assert.equal(banner.drawX, 0);
  assert.equal(banner.drawY, -210);
});

test('computeDrawRect handles stretch, zoom, pan, and corner radius bounds', () => {
  const stretched = computeDrawRect({
    sourceW: 400,
    sourceH: 200,
    targetW: 300,
    targetH: 300,
    fit: 'stretch',
    paddingPct: 0,
    panXPct: 0,
    panYPct: 0,
    zoom: 1,
    cornerRadiusPct: 50,
    borderReservePx: 0,
  });
  assert.equal(stretched.drawW, 300);
  assert.equal(stretched.drawH, 300);
  assert.equal(stretched.clipRadius, 150);

  const panned = computeDrawRect({
    sourceW: 512,
    sourceH: 512,
    targetW: 320,
    targetH: 320,
    fit: 'cover',
    paddingPct: 0,
    panXPct: 50,
    panYPct: -50,
    zoom: 2,
    cornerRadiusPct: 0,
    borderReservePx: 0,
  });
  assert.equal(panned.drawW, 640);
  assert.equal(panned.drawH, 640);
  // Overflow = 320 -> center is -160; shiftX = +160 -> drawX = 0; shiftY = -160 -> drawY = -320
  assert.equal(panned.drawX, 0);
  assert.equal(panned.drawY, -320);
});

test('checkDiscordCompliance reports pass, warn, and over accurately', () => {
  const pass = checkDiscordCompliance({
    presetId: 'sticker',
    avatarSize: 256,
    format: 'image/png',
    outputBytes: 120 * 1024,
    outputWidth: 320,
    outputHeight: 320,
  });
  assert.equal(pass.status, 'pass');
  assert.equal(pass.sizeOk, true);
  assert.equal(pass.formatRecommended, true);
  assert.equal(pass.dimensionsMatch, true);
  assert.equal(pass.overBytes, 0);

  const warnFormat = checkDiscordCompliance({
    presetId: 'sticker',
    avatarSize: 256,
    format: 'image/jpeg',
    outputBytes: 40 * 1024,
    outputWidth: 320,
    outputHeight: 320,
  });
  assert.equal(warnFormat.status, 'warn');
  assert.equal(warnFormat.sizeOk, true);
  assert.equal(warnFormat.formatRecommended, false);

  const warnDims = checkDiscordCompliance({
    presetId: 'emoji',
    avatarSize: 256,
    format: 'image/png',
    outputBytes: 30 * 1024,
    outputWidth: 256,
    outputHeight: 256,
  });
  assert.equal(warnDims.status, 'warn');
  assert.equal(warnDims.dimensionsMatch, false);

  const over = checkDiscordCompliance({
    presetId: 'emoji',
    avatarSize: 256,
    format: 'image/png',
    outputBytes: 270 * 1024,
    outputWidth: 128,
    outputHeight: 128,
  });
  assert.equal(over.status, 'over');
  assert.equal(over.sizeOk, false);
  assert.equal(over.overBytes, 14 * 1024);
});

test('validation rejects out-of-range options and malformed hex colors', () => {
  assert.deepEqual(validateAssetOptions(DEFAULT_OPTIONS), []);

  const invalid = validateAssetOptions({
    ...DEFAULT_OPTIONS,
    paddingPct: 40,
    panXPct: -80,
    zoom: 5,
    cornerRadiusPct: -2,
    stickerBorderPx: 20,
    qualityPct: 5,
    backgroundMode: 'solid',
    backgroundColor: 'purple',
    stickerBorderColor: '#123',
  });

  assert.deepEqual(invalid, [
    'errorPaddingRange',
    'errorPanRange',
    'errorZoomRange',
    'errorRadiusRange',
    'errorBorderRange',
    'errorQualityRange',
    'errorBackgroundColor',
    'errorBorderColor',
  ]);

  assert.equal(isValidHexColor('#5865f2'), true);
  assert.equal(isValidHexColor('#FFFFFF'), true);
  assert.equal(isValidHexColor('5865f2'), false);
  assert.equal(isValidHexColor('#fff'), false);
});

test('input MIME/extension filter and background fill handle edge cases', () => {
  assert.equal(isAcceptedInputFile('image/png', 'cat.png'), true);
  assert.equal(isAcceptedInputFile('image/svg+xml', 'logo.svg'), true);
  assert.equal(isAcceptedInputFile('', 'emblem.SVG'), true);
  assert.equal(isAcceptedInputFile('image/webp', 'sticker.webp'), true);
  assert.equal(isAcceptedInputFile('application/pdf', 'doc.pdf'), false);
  assert.equal(isAcceptedInputFile('text/plain', 'notes.txt'), false);

  assert.equal(resolveEffectiveBackground('transparent', '#5865f2', 'image/png'), null);
  assert.equal(resolveEffectiveBackground('transparent', '#5865f2', 'image/jpeg'), '#ffffff');
  assert.equal(resolveEffectiveBackground('solid', '#112233', 'image/png'), '#112233');
});

test('filename builder sanitizes unicode/symbols and maps extensions', () => {
  assert.equal(formatExtensionForMime('image/png'), 'png');
  assert.equal(formatExtensionForMime('image/webp'), 'webp');
  assert.equal(formatExtensionForMime('image/jpeg'), 'jpg');

  assert.equal(
    buildDiscordFilename('My Cool Fox!!.SVG', 'sticker', 320, 320, 'image/png'),
    'my-cool-fox-sticker-320x320.png',
  );
  assert.equal(
    buildDiscordFilename('***', 'server-icon', 512, 512, 'image/jpeg'),
    'discord-asset-server-icon-512x512.jpg',
  );
});

test('quantizeChannel snaps RGB values evenly', () => {
  assert.equal(quantizeChannel(0, 4), 0);
  assert.equal(quantizeChannel(255, 4), 255);
  assert.equal(quantizeChannel(100, 4), 85);
  assert.equal(quantizeChannel(123, 256), 123);
});

test('findOptimalQuality binary-searches highest quality under byte cap', async () => {
  // Synthetic monotonic size function: bytes = quality * 4000
  const fit = await findOptimalQuality(async (q) => q * 4000, 260_000, 95, 10);
  assert.equal(fit.withinLimit, true);
  assert.equal(fit.qualityPct, 65);
  assert.equal(fit.bytes, 260_000);

  // Already fits at initial quality
  const already = await findOptimalQuality(async (q) => q * 1000, 500_000, 92, 10);
  assert.equal(already.withinLimit, true);
  assert.equal(already.qualityPct, 92);

  // Cannot fit even at minimum quality
  const impossible = await findOptimalQuality(async (q) => q * 50_000, 100_000, 92, 10);
  assert.equal(impossible.withinLimit, false);
  assert.equal(impossible.qualityPct, 10);
});

test('formatKiB renders KB and MB cleanly', () => {
  assert.equal(formatKiB(512 * 1024), '512 KB');
  assert.equal(formatKiB(45 * 1024), '45.0 KB');
  assert.equal(formatKiB(2.5 * 1024 * 1024), '2.50 MB');
});
