import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ASPECT_PRESETS,
  buildExportFilename,
  CHROME_SPECS,
  computeBeautifierLayout,
  computeShadowMetrics,
  formatByteSize,
  getAutoWatermarkColor,
  getGradientEndpoints,
  getGradientPresetById,
  getRelativeLuminance,
  GRADIENT_PRESETS,
  isValidHexColor,
  MAX_BASE_AUTO_EDGE,
  MAX_FILE_BYTES,
  MAX_OUTER_RADIUS,
  MAX_PADDING,
  MAX_WINDOW_RADIUS,
  normalizeHexColor,
  sanitizeFilenameStem,
  validateImageFileMeta,
} from '../src/apps/screenshot-beautifier/canvas.ts';

test('worked example: auto fit 1200x760 with macOS chrome, 64px pad, 2x Retina', () => {
  const layout = computeBeautifierLayout({
    sourceWidth: 1200,
    sourceHeight: 760,
    aspectId: 'auto',
    chromeStyle: 'macos',
    padding: 64,
    windowRadius: 14,
    outerRadius: 0,
    shadowSoftness: 55,
    shadowElevation: 45,
    scale: 2,
  });

  assert.equal(layout.baseWidth, 1328);
  assert.equal(layout.baseHeight, 928);
  assert.equal(layout.outputWidth, 2656);
  assert.equal(layout.outputHeight, 1856);
  assert.equal(layout.headerHeight, 40);
  assert.deepEqual(layout.headerRect, { x: 64, y: 64, w: 1200, h: 40 });
  assert.deepEqual(layout.imageRect, { x: 64, y: 104, w: 1200, h: 760 });
  assert.deepEqual(layout.frameRect, { x: 64, y: 64, w: 1200, h: 800 });
});

test('worked example: Open Graph 1200x630 with macOS chrome and 48px pad at 1x', () => {
  const layout = computeBeautifierLayout({
    sourceWidth: 1200,
    sourceHeight: 760,
    aspectId: 'og',
    chromeStyle: 'macos',
    padding: 48,
    windowRadius: 14,
    outerRadius: 0,
    shadowSoftness: 50,
    shadowElevation: 40,
    scale: 1,
  });

  assert.equal(layout.baseWidth, 1200);
  assert.equal(layout.baseHeight, 630);
  assert.equal(layout.outputWidth, 1200);
  assert.equal(layout.outputHeight, 630);
  assert.deepEqual(layout.imageRect, { x: 210, y: 88, w: 780, h: 494 });
  assert.deepEqual(layout.headerRect, { x: 210, y: 48, w: 780, h: 40 });
});

test('locked social aspect presets produce exact 1x and 2x dimensions', () => {
  const expected: Record<string, [number, number]> = {
    '16:9': [1600, 900],
    '4:3': [1440, 1080],
    '1:1': [1080, 1080],
    og: [1200, 630],
    '9:16': [1080, 1920],
  };

  for (const preset of ASPECT_PRESETS) {
    if (preset.id === 'auto') continue;
    const [w, h] = expected[preset.id];
    const oneX = computeBeautifierLayout({
      sourceWidth: 1000,
      sourceHeight: 600,
      aspectId: preset.id,
      chromeStyle: 'none',
      padding: 40,
      windowRadius: 12,
      outerRadius: 0,
      shadowSoftness: 40,
      shadowElevation: 40,
      scale: 1,
    });
    const twoX = computeBeautifierLayout({
      sourceWidth: 1000,
      sourceHeight: 600,
      aspectId: preset.id,
      chromeStyle: 'none',
      padding: 40,
      windowRadius: 12,
      outerRadius: 0,
      shadowSoftness: 40,
      shadowElevation: 40,
      scale: 2,
    });
    assert.equal(oneX.outputWidth, w);
    assert.equal(oneX.outputHeight, h);
    assert.equal(twoX.outputWidth, w * 2);
    assert.equal(twoX.outputHeight, h * 2);
  }
});

test('chrome styles apply accurate header heights and glass bezel offsets', () => {
  const base = {
    sourceWidth: 800,
    sourceHeight: 500,
    aspectId: 'auto' as const,
    padding: 50,
    windowRadius: 10,
    outerRadius: 0,
    shadowSoftness: 50,
    shadowElevation: 50,
    scale: 1 as const,
  };

  const none = computeBeautifierLayout({ ...base, chromeStyle: 'none' });
  const macos = computeBeautifierLayout({ ...base, chromeStyle: 'macos' });
  const browser = computeBeautifierLayout({ ...base, chromeStyle: 'browser' });
  const glass = computeBeautifierLayout({ ...base, chromeStyle: 'glass' });

  assert.equal(none.baseWidth, 900);
  assert.equal(none.baseHeight, 600);
  assert.equal(none.headerHeight, 0);

  assert.equal(macos.baseHeight, 600 + CHROME_SPECS.macos.headerHeight);
  assert.equal(macos.imageRect.y, 50 + CHROME_SPECS.macos.headerHeight);

  assert.equal(browser.baseHeight, 600 + CHROME_SPECS.browser.headerHeight);
  assert.equal(browser.imageRect.y, 50 + CHROME_SPECS.browser.headerHeight);

  const bezel = CHROME_SPECS.glass.bezelWidth;
  assert.equal(glass.baseWidth, 900 + bezel * 2);
  assert.equal(glass.baseHeight, 600 + bezel * 2);
  assert.deepEqual(glass.glassRect, { x: 50, y: 50, w: 800 + bezel * 2, h: 500 + bezel * 2 });
  assert.deepEqual(glass.imageRect, { x: 50 + bezel, y: 50 + bezel, w: 800, h: 500 });
});

test('padding, corner radii, and oversized auto images clamp cleanly', () => {
  const clamped = computeBeautifierLayout({
    sourceWidth: 60,
    sourceHeight: 40,
    aspectId: 'auto',
    chromeStyle: 'none',
    padding: 999,
    windowRadius: 999,
    outerRadius: 999,
    shadowSoftness: 200,
    shadowElevation: -10,
    scale: 1,
  });

  assert.equal(clamped.padding, MAX_PADDING);
  assert.equal(clamped.baseWidth, 60 + MAX_PADDING * 2);
  assert.equal(clamped.windowRadius, 20); // capped at min(60,40)/2
  assert.equal(clamped.outerRadius, MAX_OUTER_RADIUS);

  const huge = computeBeautifierLayout({
    sourceWidth: 4000,
    sourceHeight: 2000,
    aspectId: 'auto',
    chromeStyle: 'none',
    padding: 0,
    windowRadius: MAX_WINDOW_RADIUS,
    outerRadius: 0,
    shadowSoftness: 50,
    shadowElevation: 50,
    scale: 1,
  });

  assert.equal(huge.imageRect.w, MAX_BASE_AUTO_EDGE);
  assert.equal(huge.imageRect.h, MAX_BASE_AUTO_EDGE / 2);

  const negative = computeBeautifierLayout({
    sourceWidth: 0,
    sourceHeight: Number.NaN,
    aspectId: 'auto',
    chromeStyle: 'none',
    padding: -40,
    windowRadius: -5,
    outerRadius: -10,
    shadowSoftness: 0,
    shadowElevation: 0,
    scale: 1,
  });

  assert.equal(negative.padding, 0);
  assert.equal(negative.windowRadius, 0);
  assert.equal(negative.outerRadius, 0);
  assert.equal(negative.imageRect.w, 1200);
  assert.equal(negative.imageRect.h, 760);
});

test('shadow metrics scale and disable cleanly at zero', () => {
  const zero = computeShadowMetrics(0, 0);
  assert.equal(zero.blur, 0);
  assert.equal(zero.offsetY, 0);
  assert.equal(zero.ambientAlpha, 0);

  const crisp = computeShadowMetrics(50, 50);
  assert.ok(crisp.blur > 0);
  assert.ok(crisp.offsetY > 0);
  assert.ok(crisp.ambientAlpha > 0 && crisp.ambientAlpha < 1);
  assert.ok(crisp.contactBlur < crisp.blur);
});

test('all 8 curated gradient presets are valid and well-formed', () => {
  assert.equal(GRADIENT_PRESETS.length, 8);
  const seenIds = new Set<string>();

  for (const preset of GRADIENT_PRESETS) {
    assert.ok(!seenIds.has(preset.id), `Duplicate preset id: ${preset.id}`);
    seenIds.add(preset.id);

    if (preset.isTransparent) {
      assert.equal(preset.stops.length, 0);
    } else {
      assert.ok(preset.stops.length >= 2, `Preset ${preset.id} must have >= 2 stops`);
      let prevOffset = -1;
      for (const stop of preset.stops) {
        assert.ok(stop.offset >= 0 && stop.offset <= 1);
        assert.ok(stop.offset >= prevOffset);
        prevOffset = stop.offset;
        assert.ok(isValidHexColor(stop.color), `Invalid hex color: ${stop.color}`);
      }
    }
    assert.equal(getGradientPresetById(preset.id).id, preset.id);
  }
});

test('gradient endpoints follow CSS linear-gradient angle convention', () => {
  const right = getGradientEndpoints(100, 100, 90);
  assert.ok(Math.abs(right.x0 - 0) < 1e-6);
  assert.ok(Math.abs(right.x1 - 100) < 1e-6);

  const down = getGradientEndpoints(100, 100, 180);
  assert.ok(Math.abs(down.y0 - 0) < 1e-6);
  assert.ok(Math.abs(down.y1 - 100) < 1e-6);

  const up = getGradientEndpoints(100, 100, 0);
  assert.ok(Math.abs(up.y0 - 100) < 1e-6);
  assert.ok(Math.abs(up.y1 - 0) < 1e-6);
});

test('hex helpers and auto watermark contrast work as expected', () => {
  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor('#667EEA'), true);
  assert.equal(isValidHexColor('667EEA'), false);
  assert.equal(isValidHexColor('#12345'), false);

  assert.equal(normalizeHexColor('#abc'), '#AABBCC');
  assert.equal(normalizeHexColor('ff0055'), '#FF0055');
  assert.equal(normalizeHexColor('xyz', '#112233'), '#112233');

  assert.ok(getRelativeLuminance('#FFFFFF') > 0.99);
  assert.ok(getRelativeLuminance('#000000') < 0.01);

  assert.match(getAutoWatermarkColor('midnight-indigo', '#000', '#000'), /255, 255, 255/);
  assert.match(getAutoWatermarkColor('warm-sand', '#FFF', '#FFF'), /24, 24, 27/);
});

test('filename sanitization and export filenames handle edge cases', () => {
  assert.equal(sanitizeFilenameStem('My Cool App! (v2).png'), 'my-cool-app-v2');
  assert.equal(sanitizeFilenameStem('!!!.png'), 'screenshot');
  assert.equal(
    buildExportFilename('Dashboard Preview.PNG', 'og', 2, 'image/png'),
    'dashboard-preview-og-2x.png',
  );
  assert.equal(
    buildExportFilename('shot.webp', '16:9', 1, 'image/jpeg'),
    'shot-16-9-1x.jpg',
  );
  assert.equal(
    buildExportFilename('shot.png', 'auto', 2, 'image/webp'),
    'shot-auto-2x.webp',
  );
});

test('file metadata validation accepts supported types and rejects invalid inputs', () => {
  assert.deepEqual(validateImageFileMeta('empty.png', 'image/png', 0), {
    ok: false,
    error: 'empty',
  });
  assert.deepEqual(validateImageFileMeta('huge.png', 'image/png', MAX_FILE_BYTES + 1), {
    ok: false,
    error: 'too_large',
  });
  assert.deepEqual(validateImageFileMeta('notes.txt', 'text/plain', 1024), {
    ok: false,
    error: 'unsupported_type',
  });
  assert.deepEqual(validateImageFileMeta('clip.webp', 'image/webp', 2048), {
    ok: true,
    value: { mime: 'image/webp', ext: '.webp' },
  });
  assert.deepEqual(validateImageFileMeta('shot.JPG', '', 2048), {
    ok: true,
    value: { mime: 'image/jpeg', ext: '.jpg' },
  });

  assert.equal(formatByteSize(0), '0 B');
  assert.equal(formatByteSize(512), '512 B');
  assert.equal(formatByteSize(2048), '2.0 KB');
  assert.equal(formatByteSize(2 * 1024 * 1024), '2.00 MB');
});

test('en.json and vi.json have exact ui key parity, 3 steps, 3 FAQs, and zero TODOs', () => {
  const enPath = path.resolve('src/apps/screenshot-beautifier/locales/en.json');
  const viPath = path.resolve('src/apps/screenshot-beautifier/locales/vi.json');
  const enRaw = fs.readFileSync(enPath, 'utf8');
  const viRaw = fs.readFileSync(viPath, 'utf8');

  assert.ok(!enRaw.includes('TODO'), 'en.json must not contain TODO');
  assert.ok(!viRaw.includes('TODO'), 'vi.json must not contain TODO');

  const en = JSON.parse(enRaw) as {
    steps: string[];
    faqs: { q: string; a: string }[];
    ui: Record<string, string>;
  };
  const vi = JSON.parse(viRaw) as {
    steps: string[];
    faqs: { q: string; a: string }[];
    ui: Record<string, string>;
  };

  assert.equal(en.steps.length, 3);
  assert.equal(vi.steps.length, 3);
  assert.equal(en.faqs.length, 3);
  assert.equal(vi.faqs.length, 3);

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(enKeys, viKeys);
});
