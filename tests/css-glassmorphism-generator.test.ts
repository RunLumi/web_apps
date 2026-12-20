import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BACKDROPS,
  PRESETS,
  buildBackdropFilterValue,
  buildBoxShadowValue,
  buildFallbackAlpha,
  buildGlassCss,
  buildGlassHtml,
  buildGlassTailwind,
  buildGrainDataUri,
  buildOutputForTab,
  compositeOver,
  contrastRatio,
  createDefaultPreset,
  evaluateReadability,
  getBackdropById,
  getBackdropExtremes,
  getGlassStats,
  getPresetById,
  getRecommendedTextColor,
  getWcagLevel,
  hexToRgbaString,
  isValidHexColor,
  normalizeHex6,
  parseHexRgb,
  relativeLuminance,
  rgbToHex,
  validateGlassConfig,
  type GlassConfig,
  type GlassPreset,
  type Rgb,
} from '../src/apps/css-glassmorphism-generator/glass.ts';

test('catalog contains 8 valid presets and 5 rich backdrops', () => {
  assert.equal(PRESETS.length, 8);
  assert.equal(BACKDROPS.length, 5);

  const seenPresets = new Set<string>();
  for (const preset of PRESETS as readonly GlassPreset[]) {
    assert.ok(!seenPresets.has(preset.id), `Duplicate preset id: ${preset.id}`);
    seenPresets.add(preset.id);
    const check = validateGlassConfig(preset.config);
    if (!check.ok) {
      assert.fail(`Preset ${preset.id} failed validation: ${check.error}`);
    }
    const backdrop = getBackdropById(preset.recommendedBackdrop);
    assert.equal(backdrop.id, preset.recommendedBackdrop);
  }

  const def = createDefaultPreset();
  assert.equal(def.id, 'frosted-light');
  assert.equal(def.recommendedBackdrop, 'aurora-mesh');
});

test('worked example: Apple Toolbar on Geometric Light matches exact WCAG & byte counts', () => {
  const preset = getPresetById('apple-toolbar');
  assert.ok(preset, 'apple-toolbar preset must exist');
  const backdrop = getBackdropById('geometric-light');

  const report = evaluateReadability(preset.config, backdrop.lightExtreme, backdrop.darkExtreme);
  assert.equal(report.compositedOnLight, '#f8fafc');
  assert.equal(report.compositedOnDark, '#dce2e9');
  assert.equal(report.ratioOnLight.toFixed(2), '17.06');
  assert.equal(report.ratioOnDark.toFixed(2), '13.69');
  assert.equal(report.worstRatio.toFixed(2), '13.69');
  assert.equal(report.worstLevel, 'AAA');
  assert.equal(report.aaPass, true);
  assert.equal(report.aaaPass, true);

  const stats = getGlassStats(preset.config, report, { includeFallback: true });
  assert.equal(stats.cssBytes, 497);
  assert.equal(stats.blurPx, 24);
  assert.equal(stats.saturationPercent, 180);
  assert.equal(stats.opacityFraction, 0.72);
});

test('hex color validation, normalization, and RGB conversion', () => {
  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor(' #0F172A '), true);
  assert.equal(isValidHexColor('#12345'), false);
  assert.equal(isValidHexColor('ffffff'), false);
  assert.equal(isValidHexColor('#gggggg'), false);

  assert.equal(normalizeHex6('#abc'), '#aabbcc');
  assert.equal(normalizeHex6('  #0F172A '), '#0f172a');
  assert.equal(normalizeHex6('invalid', '#123456'), '#123456');
  assert.equal(normalizeHex6('invalid', 'also-bad'), '#ffffff');

  const parsed = parseHexRgb('#38bdf8');
  if (!parsed.ok) assert.fail(parsed.error);
  assert.deepEqual(parsed.value, { r: 56, g: 189, b: 248 });
  assert.equal(rgbToHex(parsed.value), '#38bdf8');

  const bad = parseHexRgb('not-a-color');
  if (bad.ok) assert.fail('Expected parseHexRgb to reject invalid hex');
  assert.equal(bad.error, 'invalid_tint_color');

  assert.equal(hexToRgbaString('#0f172a', 0.62), 'rgba(15, 23, 42, 0.62)');
});

test('WCAG 2.1 luminance, alpha compositing, and contrast thresholds', () => {
  const black: Rgb = { r: 0, g: 0, b: 0 };
  const white: Rgb = { r: 255, g: 255, b: 255 };

  assert.equal(relativeLuminance(black), 0);
  assert.ok(Math.abs(relativeLuminance(white) - 1) < 1e-6);
  assert.ok(Math.abs(contrastRatio(black, white) - 21) < 1e-6);
  assert.ok(Math.abs(contrastRatio(white, white) - 1) < 1e-6);

  const half = compositeOver(white, 0.5, black);
  assert.deepEqual(half, { r: 128, g: 128, b: 128 });

  assert.equal(getWcagLevel(7.0), 'AAA');
  assert.equal(getWcagLevel(6.99), 'AA');
  assert.equal(getWcagLevel(4.5), 'AA');
  assert.equal(getWcagLevel(4.49), 'AA Large');
  assert.equal(getWcagLevel(3.0), 'AA Large');
  assert.equal(getWcagLevel(2.99), 'Fail');
});

test('backdrop extremes cover built-in, solid, and custom photo modes', () => {
  const aurora = getBackdropExtremes('aurora-mesh', '#123456', false);
  assert.deepEqual(aurora, { light: '#2563eb', dark: '#0b1026' });

  const solid = getBackdropExtremes('solid', '#abc', false);
  assert.deepEqual(solid, { light: '#aabbcc', dark: '#aabbcc' });

  const photo = getBackdropExtremes('aurora-mesh', '#123456', true);
  assert.deepEqual(photo, { light: '#ffffff', dark: '#000000' });
});

test('validateGlassConfig catches every out-of-range or invalid field', () => {
  const base: GlassConfig = createDefaultPreset().config;

  const cases: { patch: Partial<GlassConfig>; expected: string }[] = [
    { patch: { blur: -1 }, expected: 'invalid_blur' },
    { patch: { blur: 41 }, expected: 'invalid_blur' },
    { patch: { opacity: -0.01 }, expected: 'invalid_opacity' },
    { patch: { opacity: 0.95 }, expected: 'invalid_opacity' },
    { patch: { saturation: 40 }, expected: 'invalid_saturation' },
    { patch: { saturation: 230 }, expected: 'invalid_saturation' },
    { patch: { tintColor: 'blue' }, expected: 'invalid_tint_color' },
    { patch: { borderColor: '#12' }, expected: 'invalid_border_color' },
    { patch: { borderWidth: 5 }, expected: 'invalid_border_width' },
    { patch: { borderOpacity: 101 }, expected: 'invalid_border_opacity' },
    { patch: { radius: 49 }, expected: 'invalid_radius' },
    { patch: { textColor: 'rgb(0,0,0)' }, expected: 'invalid_text_color' },
  ];

  for (const item of cases) {
    const res = validateGlassConfig({ ...base, ...item.patch });
    if (res.ok) {
      assert.fail(`Expected error ${item.expected} for patch ${JSON.stringify(item.patch)}`);
    }
    assert.equal(res.error, item.expected);
  }
});

test('CSS, Tailwind, and HTML generators respect all toggles and options', () => {
  const smoked = getPresetById('smoked-obsidian');
  assert.ok(smoked, 'smoked-obsidian preset must exist');

  const cssWithFallback = buildGlassCss(smoked.config, { includeFallback: true });
  assert.ok(cssWithFallback.includes('backdrop-filter: blur(20px) saturate(150%);'));
  assert.ok(cssWithFallback.includes('-webkit-backdrop-filter: blur(20px) saturate(150%);'));
  assert.ok(cssWithFallback.includes('@supports not ((backdrop-filter: blur(1px))'));
  assert.ok(cssWithFallback.includes('data:image/svg+xml,'));
  assert.ok(buildGrainDataUri().includes('feTurbulence'));

  const cssNoFallback = buildGlassCss(smoked.config, { includeFallback: false });
  assert.ok(!cssNoFallback.includes('@supports'));

  const flatConfig: GlassConfig = {
    ...smoked.config,
    blur: 0,
    saturation: 100,
    borderWidth: 0,
    shadow: false,
    specular: false,
    grain: false,
  };
  assert.equal(buildBackdropFilterValue(flatConfig), 'none');
  assert.equal(buildBoxShadowValue(flatConfig), 'none');
  const flatCss = buildGlassCss(flatConfig, { includeFallback: true });
  assert.ok(flatCss.includes('border: none;'));
  assert.ok(!flatCss.includes('backdrop-filter:'));
  assert.ok(!flatCss.includes('box-shadow:'));
  assert.ok(!flatCss.includes('@supports'));

  const tw = buildGlassTailwind(smoked.config);
  assert.ok(tw.includes('bg-[#0f172a]/[0.62]'));
  assert.ok(tw.includes('backdrop-blur-[20px]'));
  assert.ok(tw.includes('backdrop-saturate-[1.5]'));
  assert.ok(tw.includes('rounded-[20px]'));
  assert.ok(tw.includes('text-[#f8fafc]'));

  const html = buildGlassHtml(smoked.config, { includeFallback: true });
  assert.ok(html.startsWith('<style>'));
  assert.ok(html.includes('class="glass-card"'));
  assert.ok(!html.includes('<script'));

  assert.equal(buildOutputForTab(smoked.config, 'css', { includeFallback: false }), cssNoFallback);
  assert.equal(buildOutputForTab(smoked.config, 'tailwind'), tw);
  assert.equal(buildOutputForTab(smoked.config, 'html', { includeFallback: true }), html);

  assert.equal(buildFallbackAlpha(0.1), 0.84);
  assert.equal(buildFallbackAlpha(0.8), 0.95);
});

test('getRecommendedTextColor selects highest worst-case contrast option', () => {
  const lightGlass = getPresetById('matte-paper-glass')!.config;
  assert.equal(getRecommendedTextColor(lightGlass, '#f8fafc', '#94a3b8'), '#0f172a');

  const darkGlass = getPresetById('smoked-obsidian')!.config;
  assert.equal(getRecommendedTextColor(darkGlass, '#3b82f6', '#020617'), '#f8fafc');
});
