import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASPECT_PRESETS,
  buildExportFilename,
  clamp,
  computeMockupLayout,
  computeShadowLayers,
  DEFAULT_SETTINGS,
  DEMO_HEIGHT,
  DEMO_PHONE_HEIGHT,
  DEMO_PHONE_WIDTH,
  DEMO_WIDTH,
  EXPORT_FORMATS,
  EXPORT_SCALES,
  formatBytes,
  FRAME_PRESETS,
  getAspectPreset,
  getFormatExtension,
  getFrameSpec,
  getGradientPreset,
  GRADIENT_PRESETS,
  hexLuminance,
  isBrowserFrame,
  isValidHexColor,
  MAX_CANVAS_EDGE,
  MAX_FILE_BYTES,
  MAX_HEADLINE_LENGTH,
  MAX_URL_LENGTH,
  normalizeHexColor,
  resolveCaptionTone,
  sanitizeCaptionText,
  sanitizeUrlDisplay,
  shouldUseCoverFit,
  validateImageFileMeta,
} from '../src/apps/browser-phone-mockup-generator/mockup.ts';

test('preset catalogs expose exact curated counts', () => {
  assert.equal(FRAME_PRESETS.length, 6);
  assert.equal(ASPECT_PRESETS.length, 6);
  assert.equal(GRADIENT_PRESETS.length, 8);
  assert.deepEqual(EXPORT_SCALES, [1, 2, 3]);
  assert.deepEqual(EXPORT_FORMATS, ['image/png', 'image/webp', 'image/jpeg']);
});

test('worked example: 1440x900 macos-light on 1200x630 OG at 2x export', () => {
  const layout = computeMockupLayout(DEMO_WIDTH, DEMO_HEIGHT, {
    ...DEFAULT_SETTINGS,
    frame: 'macos-light',
    aspect: 'og',
    paddingPct: 10,
    radiusPx: 16,
    shadowPct: 62,
    scalePct: 100,
    offsetXPct: 0,
    offsetYPct: 0,
    headlineText: '',
    badgeText: '',
    exportScale: 2,
  });

  assert.equal(layout.canvasWidth, 1200);
  assert.equal(layout.canvasHeight, 630);
  assert.equal(layout.exportWidth, 2400);
  assert.equal(layout.exportHeight, 1260);
  assert.equal(layout.effectiveScale, 2);
  assert.equal(layout.wasCapped, false);
  assert.equal(layout.paddingX, 120);
  assert.equal(layout.paddingY, 63);
  assert.equal(layout.captionBandHeight, 0);
  assert.ok(layout.deviceWidth > 0 && layout.deviceHeight > 0);
  assert.ok(layout.screenWidth > 0 && layout.screenHeight > 0);
  assert.ok(layout.chromeTopHeight >= 26);
  assert.equal(layout.shadowLayers.length, 3);
  assert.equal(layout.screenWidth, layout.deviceWidth);
  assert.equal(layout.screenY, layout.deviceY + layout.chromeTopHeight);
  // Check exact deterministic numbers for locale example copy
  assert.equal(layout.deviceWidth, 749);
  assert.equal(layout.deviceHeight, 504);
  assert.equal(layout.chromeTopHeight, 36);
  assert.equal(layout.screenWidth, 749);
  assert.equal(layout.screenHeight, 468);
  assert.equal(layout.deviceX, 226);
  assert.equal(layout.deviceY, 63);
  assert.equal(layout.screenshotScaleRatio, 1.04);
});

test('all 6 frames produce valid nested screen viewports inside device bounds', () => {
  for (const frame of FRAME_PRESETS) {
    const srcW = frame.id === 'phone' ? DEMO_PHONE_WIDTH : DEMO_WIDTH;
    const srcH = frame.id === 'phone' ? DEMO_PHONE_HEIGHT : DEMO_HEIGHT;
    const layout = computeMockupLayout(srcW, srcH, {
      ...DEFAULT_SETTINGS,
      frame: frame.id,
      aspect: '16:9',
    });

    assert.equal(layout.canvasWidth, 1600);
    assert.equal(layout.canvasHeight, 900);
    assert.ok(layout.deviceWidth > 60, `${frame.id} deviceWidth`);
    assert.ok(layout.deviceHeight > 60, `${frame.id} deviceHeight`);
    assert.ok(layout.screenWidth > 20, `${frame.id} screenWidth`);
    assert.ok(layout.screenHeight > 20, `${frame.id} screenHeight`);
    assert.ok(layout.screenX >= layout.deviceX, `${frame.id} screenX inside device`);
    assert.ok(layout.screenY >= layout.deviceY, `${frame.id} screenY inside device`);
    assert.ok(
      layout.screenX + layout.screenWidth <= layout.deviceX + layout.deviceWidth,
      `${frame.id} screen right edge inside device`,
    );
    assert.ok(
      layout.screenY + layout.screenHeight <= layout.deviceY + layout.deviceHeight,
      `${frame.id} screen bottom edge inside device`,
    );
  }
});

test('fixed aspect presets produce exact logical dimensions', () => {
  for (const preset of ASPECT_PRESETS) {
    if (preset.id === 'auto') continue;
    const layout = computeMockupLayout(DEMO_WIDTH, DEMO_HEIGHT, {
      ...DEFAULT_SETTINGS,
      aspect: preset.id,
      exportScale: 1,
    });
    assert.equal(layout.canvasWidth, preset.width);
    assert.equal(layout.canvasHeight, preset.height);
    assert.equal(layout.exportWidth, preset.width);
    assert.equal(layout.exportHeight, preset.height);
  }
});

test('auto aspect ratio normalizes long edge to 1600 px and respects phone portrait ratio', () => {
  const desktop = computeMockupLayout(DEMO_WIDTH, DEMO_HEIGHT, {
    ...DEFAULT_SETTINGS,
    frame: 'macos-dark',
    aspect: 'auto',
    exportScale: 1,
  });
  assert.equal(Math.max(desktop.canvasWidth, desktop.canvasHeight), 1600);
  assert.ok(desktop.canvasWidth > desktop.canvasHeight);

  const mobile = computeMockupLayout(DEMO_PHONE_WIDTH, DEMO_PHONE_HEIGHT, {
    ...DEFAULT_SETTINGS,
    frame: 'phone',
    aspect: 'auto',
    exportScale: 1,
  });
  assert.equal(Math.max(mobile.canvasWidth, mobile.canvasHeight), 1600);
  assert.ok(mobile.canvasHeight > mobile.canvasWidth);
});

test('3x export caps long edge at MAX_CANVAS_EDGE and reports wasCapped', () => {
  const layout = computeMockupLayout(DEMO_WIDTH, DEMO_HEIGHT, {
    ...DEFAULT_SETTINGS,
    aspect: '9:16', // 1080 x 1920 -> 3x would be 5760 > 4800
    exportScale: 3,
  });
  assert.equal(layout.wasCapped, true);
  assert.equal(Math.max(layout.exportWidth, layout.exportHeight), MAX_CANVAS_EDGE);
  assert.equal(layout.effectiveScale, 2.5);
  assert.equal(layout.exportWidth, 2700);
  assert.equal(layout.exportHeight, 4800);
});

test('caption band reserves vertical space when headline or badge is set', () => {
  const noCap = computeMockupLayout(DEMO_WIDTH, DEMO_HEIGHT, {
    ...DEFAULT_SETTINGS,
    headlineText: '',
    badgeText: '',
  });
  const badgeOnly = computeMockupLayout(DEMO_WIDTH, DEMO_HEIGHT, {
    ...DEFAULT_SETTINGS,
    headlineText: '',
    badgeText: 'New release',
  });
  const both = computeMockupLayout(DEMO_WIDTH, DEMO_HEIGHT, {
    ...DEFAULT_SETTINGS,
    headlineText: 'Launch your analytics faster',
    badgeText: 'v2.4',
  });

  assert.equal(noCap.captionBandHeight, 0);
  assert.ok(badgeOnly.captionBandHeight > 0);
  assert.ok(both.captionBandHeight > badgeOnly.captionBandHeight);
  assert.ok(both.deviceY > noCap.deviceY);
});

test('shadow layers scale smoothly from 0% to 100%', () => {
  assert.deepEqual(computeShadowLayers(0, 900), []);
  const mid = computeShadowLayers(62, 900);
  const full = computeShadowLayers(100, 900);
  assert.equal(mid.length, 3);
  assert.equal(full.length, 3);
  assert.ok(full[1].blur > mid[1].blur);
  assert.ok(full[1].alpha > mid[1].alpha);
});

test('file validation accepts PNG/JPEG/WebP and rejects invalid/empty/oversized files', () => {
  assert.deepEqual(validateImageFileMeta('shot.png', 'image/png', 1024), { ok: true });
  assert.deepEqual(validateImageFileMeta('shot.JPG', '', 2048), { ok: true });
  assert.deepEqual(validateImageFileMeta('shot.webp', 'image/webp', 4096), { ok: true });
  assert.deepEqual(validateImageFileMeta('empty.png', 'image/png', 0), {
    ok: false,
    error: 'empty',
  });
  assert.deepEqual(validateImageFileMeta('huge.png', 'image/png', MAX_FILE_BYTES + 1), {
    ok: false,
    error: 'too_large',
  });
  assert.deepEqual(validateImageFileMeta('notes.txt', 'text/plain', 500), {
    ok: false,
    error: 'unsupported_type',
  });
});

test('hex color validation, normalization, luminance, and caption contrast tone', () => {
  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor('1e293b'), true);
  assert.equal(isValidHexColor('#12345'), false);
  assert.equal(normalizeHexColor('#abc'), '#AABBCC');
  assert.equal(normalizeHexColor('zzz', '#112233'), '#112233');
  assert.ok(hexLuminance('#FFFFFF') > 0.99);
  assert.ok(hexLuminance('#000000') < 0.01);
  assert.equal(resolveCaptionTone('solid', 'aurora', '#FFFFFF'), 'dark');
  assert.equal(resolveCaptionTone('solid', 'aurora', '#0F172A'), 'light');
  assert.equal(resolveCaptionTone('transparent', 'aurora', '#000000'), 'dark');
  assert.equal(resolveCaptionTone('gradient', 'obsidian', '#FFFFFF'), 'light');
  assert.equal(resolveCaptionTone('gradient', 'mono', '#000000'), 'dark');
});

test('sanitizers strip control characters and enforce length limits', () => {
  assert.equal(sanitizeUrlDisplay('  runlumi.app/\n\ttest  '), 'runlumi.app/test');
  assert.equal(sanitizeUrlDisplay('a'.repeat(150)).length, MAX_URL_LENGTH);
  assert.equal(sanitizeCaptionText('  Hello\r\nWorld  ', MAX_HEADLINE_LENGTH), 'HelloWorld');
  assert.equal(sanitizeCaptionText('x'.repeat(100), MAX_HEADLINE_LENGTH).length, MAX_HEADLINE_LENGTH);
});

test('helpers: frame flags, export filename, extension, bytes, and extreme bounds', () => {
  assert.equal(isBrowserFrame('macos-light'), true);
  assert.equal(isBrowserFrame('macos-dark'), true);
  assert.equal(isBrowserFrame('phone'), false);
  assert.equal(shouldUseCoverFit('phone'), true);
  assert.equal(shouldUseCoverFit('tablet'), true);
  assert.equal(shouldUseCoverFit('plain'), false);

  assert.equal(getFormatExtension('image/png'), 'png');
  assert.equal(getFormatExtension('image/webp'), 'webp');
  assert.equal(getFormatExtension('image/jpeg'), 'jpg');
  assert.equal(
    buildExportFilename('C:\\shots\\My App Screen.PNG', 'macos-dark', 2, 'image/webp'),
    'my-app-screen-macos-dark-2x.webp',
  );
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.00 MB');

  assert.equal(clamp(NaN, 10, 20), 10);
  assert.equal(clamp(99, 10, 20), 20);
  assert.equal(getFrameSpec('glass').id, 'glass');
  assert.equal(getAspectPreset('og').width, 1200);
  assert.equal(getGradientPreset('matcha').id, 'matcha');

  // Extreme screenshot dimensions must remain finite and strictly positive.
  const tiny = computeMockupLayout(1, 1, DEFAULT_SETTINGS);
  const wide = computeMockupLayout(6000, 400, {
    ...DEFAULT_SETTINGS,
    frame: 'tablet',
    paddingPct: 24,
    scalePct: 115,
    offsetXPct: 20,
    offsetYPct: -20,
  });
  assert.ok(Number.isFinite(tiny.deviceWidth) && tiny.screenWidth >= 20);
  assert.ok(Number.isFinite(wide.deviceWidth) && wide.screenHeight >= 20);
  assert.ok(wide.drawWidth >= wide.screenWidth);
});
