import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBlurFilterCss,
  buildOutputFilename,
  checkSafeZoneOverlap,
  clamp,
  computeFrameGeometry,
  computeSafeZoneRects,
  dedupeFilenames,
  DEFAULT_SETTINGS,
  DEMO_SCENES,
  extractDominantColorsFromPixels,
  FORMAT_PRESETS,
  formatAspectRatioLabel,
  formatByteSize,
  getFormatPreset,
  hexToRgba,
  isValidHexColor,
  MAX_BATCH_FILES,
  MAX_PHOTO_BYTES,
  normalizeHexColor,
  resolveSolidBackdropHex,
  sanitizeSettings,
  validateBatchAdmission,
  validatePhotoFileMeta,
} from '../src/apps/blurred-background-vertical-crop/frame.ts';

test('worked example: 1440x1080 4:3 coastal-pier to 9:16 Reel centered and shifted -10%', () => {
  const centered = computeFrameGeometry(1440, 1080, {
    ...DEFAULT_SETTINGS,
    formatId: 'reels-9-16',
    fgScalePct: 100,
    fgOffsetYPct: 0,
    bgZoom: 1.12,
    blurPx: 36,
  });

  assert.equal(centered.canvasWidth, 1080);
  assert.equal(centered.canvasHeight, 1920);
  assert.equal(centered.foreground.width, 1080);
  assert.equal(centered.foreground.height, 810);
  assert.equal(centered.foreground.x, 0);
  assert.equal(centered.foreground.y, 555);
  assert.equal(centered.marginTopPx, 555);
  assert.equal(centered.marginBottomPx, 555);
  assert.equal(centered.background.width, 2867);
  assert.equal(centered.background.height, 2150);
  assert.ok(centered.background.x < 0);
  assert.ok(centered.background.y < 0);
  assert.ok(centered.bgWidthOverflowPx > 0);
  assert.ok(centered.bgHeightOverflowPx > 0);

  const lifted = computeFrameGeometry(1440, 1080, {
    ...DEFAULT_SETTINGS,
    formatId: 'reels-9-16',
    fgScalePct: 100,
    fgOffsetYPct: -10,
    bgZoom: 1.12,
  });

  assert.equal(lifted.appliedOffsetYPx, -192);
  assert.equal(lifted.foreground.y, 363);
  assert.equal(lifted.marginTopPx, 363);
  assert.equal(lifted.marginBottomPx, 747);
  assert.equal(lifted.offsetClamped, false);

  const tiktokZones = computeSafeZoneRects(1080, 1920, 'tiktok');
  assert.ok(tiktokZones !== null);
  assert.equal(tiktokZones.bottom.height, 461);
  assert.ok(lifted.marginBottomPx > tiktokZones.bottom.height);

  assert.equal(
    buildOutputFilename('coastal-pier.jpg', '-vertical', 'jpeg'),
    'coastal-pier-vertical.jpg',
  );
});

test('all 6 format presets and 3 demo scenes match expected specs', () => {
  assert.equal(FORMAT_PRESETS.length, 6);
  assert.deepEqual(
    FORMAT_PRESETS.map((p) => [p.id, p.width, p.height, p.ratioLabel]),
    [
      ['reels-9-16', 1080, 1920, '9:16'],
      ['feed-4-5', 1080, 1350, '4:5'],
      ['square-1-1', 1080, 1080, '1:1'],
      ['youtube-16-9', 1920, 1080, '16:9'],
      ['pinterest-2-3', 1000, 1500, '2:3'],
      ['portrait-3-4', 1080, 1440, '3:4'],
    ],
  );
  assert.equal(getFormatPreset('youtube-16-9').width, 1920);
  assert.equal(DEMO_SCENES.length, 3);
  assert.deepEqual(
    DEMO_SCENES.map((s) => [s.id, s.width, s.height]),
    [
      ['coastal-pier', 1440, 1080],
      ['dusk-ridge', 1600, 1066],
      ['neon-rain-street', 1920, 1080],
    ],
  );
});

test('foreground scale, vertical offset clamping, radius and border bounds', () => {
  const scaled = computeFrameGeometry(1600, 1066, {
    ...DEFAULT_SETTINGS,
    formatId: 'reels-9-16',
    fgScalePct: 80,
    fgOffsetYPct: -30,
    cornerRadiusPx: 64,
    borderPx: 24,
  });

  assert.equal(scaled.foreground.width, 864);
  assert.equal(scaled.foreground.x, 108);
  assert.ok(scaled.foreground.y >= 0);
  assert.ok(scaled.foreground.y + scaled.foreground.height <= scaled.canvasHeight);

  // Extreme push past top edge clamps cleanly to y = 0
  const clampedTop = computeFrameGeometry(1440, 1080, {
    ...DEFAULT_SETTINGS,
    formatId: 'reels-9-16',
    fgScalePct: 100,
    fgOffsetYPct: -30,
  });
  assert.equal(clampedTop.foreground.y, 0);
  assert.equal(clampedTop.offsetClamped, true);

  // Same-aspect square photo has zero vertical slack so offset clamps to 0
  const square = computeFrameGeometry(1080, 1080, {
    ...DEFAULT_SETTINGS,
    formatId: 'square-1-1',
    fgScalePct: 100,
    fgOffsetYPct: 20,
  });
  assert.equal(square.foreground.y, 0);
  assert.equal(square.appliedOffsetYPx, 0);
  assert.equal(square.offsetClamped, true);
});

test('computeFrameGeometry rejects invalid source dimensions', () => {
  assert.throws(() => computeFrameGeometry(0, 1080, DEFAULT_SETTINGS));
  assert.throws(() => computeFrameGeometry(1440, -100, DEFAULT_SETTINGS));
  assert.throws(() => computeFrameGeometry(Number.NaN, 1080, DEFAULT_SETTINGS));
  assert.throws(() => computeFrameGeometry(Infinity, 1080, DEFAULT_SETTINGS));
});

test('blur filter css scales accurately for preview and export', () => {
  const full = buildBlurFilterCss({
    ...DEFAULT_SETTINGS,
    blurPx: 40,
    brightnessPct: -20,
    saturationPct: 130,
  });
  assert.equal(full, 'blur(40px) brightness(0.8) saturate(130%)');

  const half = buildBlurFilterCss(
    {
      ...DEFAULT_SETTINGS,
      blurPx: 40,
      brightnessPct: 15,
      saturationPct: 90,
    },
    0.5,
  );
  assert.equal(half, 'blur(20px) brightness(1.15) saturate(90%)');
});

test('safe-zone overlap detection reports clear and overlapping zones accurately', () => {
  const noneOverlap = checkSafeZoneOverlap(
    { x: 0, y: 0, width: 1080, height: 1920 },
    1080,
    1920,
    'none',
  );
  assert.equal(noneOverlap.anyOverlap, false);

  // Full-width centered 4:3 inside 9:16 overlaps right icon rail (y=36%-76% on TikTok)
  const centeredOverlap = checkSafeZoneOverlap(
    { x: 0, y: 555, width: 1080, height: 810 },
    1080,
    1920,
    'tiktok',
  );
  assert.equal(centeredOverlap.overlapsTop, false);
  assert.equal(centeredOverlap.overlapsBottom, false);
  assert.equal(centeredOverlap.overlapsRight, true);
  assert.equal(centeredOverlap.anyOverlap, true);

  // Small centered inset card clears every Reels zone
  const insetClear = checkSafeZoneOverlap(
    { x: 180, y: 400, width: 700, height: 525 },
    1080,
    1920,
    'reels',
  );
  assert.equal(insetClear.anyOverlap, false);

  // Low card triggers bottom caption overlap on Shorts
  const bottomOverlap = checkSafeZoneOverlap(
    { x: 100, y: 1200, width: 700, height: 500 },
    1080,
    1920,
    'shorts',
  );
  assert.equal(bottomOverlap.overlapsBottom, true);
  assert.equal(bottomOverlap.anyOverlap, true);
});

test('dominant color extraction picks distinct two-tone palette and handles empty buffers', () => {
  const empty = extractDominantColorsFromPixels([]);
  assert.equal(isValidHexColor(empty.dominantHex), true);
  assert.equal(isValidHexColor(empty.secondaryHex), true);

  // Build synthetic image: 65% deep teal (#184E77) + 35% warm coral (#F08050)
  const pixels: number[] = [];
  for (let i = 0; i < 650; i += 1) pixels.push(24, 78, 119, 255);
  for (let i = 0; i < 350; i += 1) pixels.push(240, 128, 80, 255);

  const palette = extractDominantColorsFromPixels(pixels);
  assert.equal(palette.dominantHex, '#184E77');
  assert.equal(palette.secondaryHex, '#F08050');

  // Single-color image derives a distinct complementary shade
  const mono: number[] = [];
  for (let i = 0; i < 200; i += 1) mono.push(40, 60, 120, 255);
  const monoPalette = extractDominantColorsFromPixels(mono);
  assert.notEqual(monoPalette.dominantHex, monoPalette.secondaryHex);
});

test('hex color helpers, solid mat resolver, and settings sanitization clamp bounds', () => {
  assert.equal(isValidHexColor('#abc'), true);
  assert.equal(isValidHexColor('#112233'), true);
  assert.equal(isValidHexColor('#12345'), false);
  assert.equal(isValidHexColor('blue'), false);
  assert.equal(normalizeHexColor('#f0a', '#000000'), '#FF00AA');
  assert.equal(normalizeHexColor('bad', '#123456'), '#123456');
  assert.equal(hexToRgba('#00FF00', 0.5), 'rgba(0, 255, 0, 0.5)');

  assert.equal(
    resolveSolidBackdropHex({ ...DEFAULT_SETTINGS, backdropMode: 'dominant' }, '#334455'),
    '#334455',
  );
  assert.equal(
    resolveSolidBackdropHex({ ...DEFAULT_SETTINGS, backdropMode: 'solid', solidMatPreset: 'white' }, '#334455'),
    '#FFFFFF',
  );
  assert.equal(
    resolveSolidBackdropHex({ ...DEFAULT_SETTINGS, backdropMode: 'solid', solidMatPreset: 'black' }, '#334455'),
    '#0B0D12',
  );

  const sanitized = sanitizeSettings({
    blurPx: 999,
    bgZoom: 0.4,
    brightnessPct: -120,
    saturationPct: 500,
    fgScalePct: 10,
    fgOffsetYPct: 99,
    cornerRadiusPx: -8,
    shadowPct: 150,
    borderPx: 40,
    qualityPct: 12,
    suffix: 'my / reel : *2026*',
    tintColor: 'nope',
  });
  assert.equal(sanitized.blurPx, 80);
  assert.equal(sanitized.bgZoom, 1);
  assert.equal(sanitized.brightnessPct, -60);
  assert.equal(sanitized.saturationPct, 200);
  assert.equal(sanitized.fgScalePct, 60);
  assert.equal(sanitized.fgOffsetYPct, 30);
  assert.equal(sanitized.cornerRadiusPx, 0);
  assert.equal(sanitized.shadowPct, 100);
  assert.equal(sanitized.borderPx, 24);
  assert.equal(sanitized.qualityPct, 50);
  assert.equal(sanitized.suffix, 'my-reel-2026');
  assert.equal(sanitized.tintColor, '#0F172A');
  assert.equal(clamp(Number.NaN, 5, 10), 5);
});

test('filenames, deduplication, file validation, batch limits, and format helpers', () => {
  assert.equal(
    buildOutputFilename('sunset.raw.png', '-9x16', 'webp'),
    'sunset.raw-9x16.webp',
  );
  assert.equal(
    buildOutputFilename('noext', '', 'png'),
    'noext.png',
  );
  assert.deepEqual(
    dedupeFilenames(['shot-vertical.jpg', 'shot-vertical.jpg', 'Shot-Vertical.jpg']),
    ['shot-vertical.jpg', 'shot-vertical-2.jpg', 'Shot-Vertical-3.jpg'],
  );

  assert.equal(validatePhotoFileMeta({ name: 'a.jpg', type: 'image/jpeg', size: 1024 }), 'ok');
  assert.equal(validatePhotoFileMeta({ name: 'a.webp', type: '', size: 1024 }), 'ok');
  assert.equal(validatePhotoFileMeta({ name: 'a.jpg', type: 'image/jpeg', size: 0 }), 'empty');
  assert.equal(
    validatePhotoFileMeta({ name: 'big.png', type: 'image/png', size: MAX_PHOTO_BYTES + 1 }),
    'tooLarge',
  );
  assert.equal(validatePhotoFileMeta({ name: 'doc.pdf', type: 'application/pdf', size: 500 }), 'type');

  assert.deepEqual(validateBatchAdmission(18, 5), { accepted: 2, skipped: 3 });
  assert.deepEqual(validateBatchAdmission(MAX_BATCH_FILES, 3), { accepted: 0, skipped: 3 });
  assert.deepEqual(validateBatchAdmission(0, 3), { accepted: 3, skipped: 0 });

  assert.equal(formatAspectRatioLabel(1920, 1080), '16:9');
  assert.equal(formatAspectRatioLabel(1440, 1080), '4:3');
  assert.equal(formatAspectRatioLabel(1600, 1066), '3:2');
  assert.equal(formatAspectRatioLabel(1080, 1920), '9:16');
  assert.equal(formatAspectRatioLabel(0, 100), '—');
  assert.equal(formatByteSize(2_500_000), '2.50 MB');
  assert.equal(formatByteSize(45_200), '45.2 kB');
});
