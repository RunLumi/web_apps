import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_EXPORT_OPTIONS,
  EXPORT_FORMATS,
  PRESET_IDS,
  auditContrastPairs,
  contrastLevel,
  contrastRatio,
  convertDimension,
  createPreset,
  exportTokens,
  formatCssVarName,
  formatTokenIdentifier,
  getPreviewTokens,
  importTokensFromJson,
  parseColorToRgb,
  resolveTokenValue,
  sanitizePrefix,
  summarizeTokens,
  type DesignToken,
} from '../src/apps/design-token-exporter/tokens.ts';

test('all 3 starter presets load with zero cycles and zero missing references', () => {
  for (const presetId of PRESET_IDS) {
    const tokens = createPreset(presetId);
    const summary = summarizeTokens(tokens);
    assert.ok(summary.total >= 30, `preset ${presetId} should have rich token count`);
    assert.equal(summary.cycleCount, 0, `preset ${presetId} should have no cycles`);
    assert.equal(summary.missingRefCount, 0, `preset ${presetId} should have no missing refs`);
    assert.ok(summary.aliasCount >= 6, `preset ${presetId} should use semantic aliases`);
  }
});

test('worked example numbers match Editorial Minimal preset exactly', () => {
  const tokens = createPreset('editorial-minimal');
  const summary = summarizeTokens(tokens);
  assert.equal(summary.total, 36);
  assert.deepEqual(summary.byCategory, {
    color: 18,
    spacing: 6,
    radius: 4,
    typography: 5,
    shadow: 3,
  });
  assert.equal(summary.aliasCount, 8);
  assert.equal(Math.round(summary.aliasFraction * 100), 22);

  const cssRem = exportTokens(tokens, 'css', {
    ...DEFAULT_EXPORT_OPTIONS,
    prefix: 'ds',
    namingCase: 'kebab',
    unit: 'rem',
    baseFontSize: 16,
  });
  assert.ok(cssRem.includes('--ds-spacing-4: 1rem;'));
  assert.ok(cssRem.includes('--ds-typography-xs: 0.75rem;'));
  assert.ok(cssRem.includes('--ds-typography-xl: 1.75rem;'));
  assert.ok(cssRem.includes('--ds-radius-full: 9999px;'));

  const lightAudit = auditContrastPairs(tokens, 'light');
  const textSurfaceLight = lightAudit.find((p) => p.id === 'text-surface');
  assert.ok(textSurfaceLight);
  assert.equal(textSurfaceLight.ratio, 17.72);
  assert.equal(textSurfaceLight.level, 'AAA');

  const onPrimaryLight = lightAudit.find((p) => p.id === 'on-primary');
  assert.ok(onPrimaryLight);
  assert.equal(onPrimaryLight.ratio, 5.17);
  assert.equal(onPrimaryLight.level, 'AA');

  const darkAudit = auditContrastPairs(tokens, 'dark');
  const textSurfaceDark = darkAudit.find((p) => p.id === 'text-surface');
  assert.ok(textSurfaceDark);
  assert.equal(textSurfaceDark.ratio, 16.24);
  assert.equal(textSurfaceDark.level, 'AAA');

  const onPrimaryDark = darkAudit.find((p) => p.id === 'on-primary');
  assert.ok(onPrimaryDark);
  assert.equal(onPrimaryDark.ratio, 7.83);
  assert.equal(onPrimaryDark.level, 'AAA');
});

test('alias resolver handles recursive chains and dark mode inheritance', () => {
  const tokens: DesignToken[] = [
    { id: '1', category: 'color', name: 'base.blue', value: '#2563eb', darkValue: '#60a5fa' },
    { id: '2', category: 'color', name: 'brand', value: '{color.base.blue}' },
    { id: '3', category: 'color', name: 'cta', value: '{color.brand}' },
  ];
  const ctaLight = resolveTokenValue(tokens[2], tokens, 'light');
  const ctaDark = resolveTokenValue(tokens[2], tokens, 'dark');
  assert.equal(ctaLight.isAlias, true);
  assert.equal(ctaLight.value, '#2563eb');
  assert.equal(ctaLight.error, undefined);
  assert.deepEqual(ctaLight.chain, ['color.cta', 'color.brand', 'color.base.blue']);
  assert.equal(ctaDark.value, '#60a5fa');
});

test('alias resolver detects self cycles, mutual cycles, and missing references', () => {
  const cycleTokens: DesignToken[] = [
    { id: '1', category: 'color', name: 'a', value: '{color.b}' },
    { id: '2', category: 'color', name: 'b', value: '{color.a}' },
    { id: '3', category: 'color', name: 'self', value: '{color.self}' },
    { id: '4', category: 'color', name: 'broken', value: '{color.nope}' },
  ];
  assert.equal(resolveTokenValue(cycleTokens[0], cycleTokens, 'light').error, 'cycle');
  assert.equal(resolveTokenValue(cycleTokens[2], cycleTokens, 'light').error, 'cycle');
  assert.equal(resolveTokenValue(cycleTokens[3], cycleTokens, 'light').error, 'missing');
  const summary = summarizeTokens(cycleTokens);
  assert.equal(summary.cycleCount, 3);
  assert.equal(summary.missingRefCount, 1);
});

test('unit conversion handles px, rem, zero, pill sentinel, and non-dimensions', () => {
  assert.equal(convertDimension('16px', 'rem', 16), '1rem');
  assert.equal(convertDimension('12px', 'rem', 16), '0.75rem');
  assert.equal(convertDimension('1.5rem', 'px', 16), '24px');
  assert.equal(convertDimension('20px', 'rem', 20), '1rem');
  assert.equal(convertDimension('0px', 'rem', 16), '0rem');
  assert.equal(convertDimension('9999px', 'rem', 16), '9999px');
  assert.equal(convertDimension('{spacing.4}', 'rem', 16), '{spacing.4}');
});

test('prefix sanitization and naming cases format identifiers cleanly', () => {
  assert.equal(sanitizePrefix('--ui-'), 'ui');
  assert.equal(formatCssVarName('color', 'brand.600', { prefix: '--ds-', namingCase: 'kebab' }), '--ds-color-brand-600');
  assert.equal(formatTokenIdentifier('color', 'text-muted', 'camel', 'ui'), 'uiColorTextMuted');
  assert.equal(formatTokenIdentifier('spacing', '4', 'snake', 'ds'), 'ds_spacing_4');
  assert.equal(formatTokenIdentifier('radius', 'md', 'pascal', 'app'), 'AppRadiusMd');
  assert.equal(formatTokenIdentifier('color', 'bg', 'kebab', ''), 'color-bg');
});

test('all 8 export formats generate valid, expected syntax', () => {
  const tokens = createPreset('editorial-minimal');
  for (const format of EXPORT_FORMATS) {
    const out = exportTokens(tokens, format, DEFAULT_EXPORT_OPTIONS);
    assert.ok(out.length > 50, `format ${format} should emit substantial output`);
  }

  const dtcg = JSON.parse(exportTokens(tokens, 'dtcg', DEFAULT_EXPORT_OPTIONS));
  assert.equal(dtcg.color.brand['600'].$type, 'color');
  assert.equal(dtcg.color.brand['600'].$value, '#2563eb');
  assert.equal(dtcg.color.brand['600'].$extensions.mode.dark, '#60a5fa');
  assert.equal(dtcg.color.primary.$value, '{color.brand.600}');

  const cssVars = exportTokens(tokens, 'css', { ...DEFAULT_EXPORT_OPTIONS, resolveAliases: false });
  assert.ok(cssVars.includes(':root {'));
  assert.ok(cssVars.includes('[data-theme="dark"] {'));
  assert.ok(cssVars.includes('var(--ds-color-brand-600)'));

  const cssInlined = exportTokens(tokens, 'css', { ...DEFAULT_EXPORT_OPTIONS, resolveAliases: true });
  assert.ok(cssInlined.includes('--ds-color-primary: #2563eb;'));

  const tw4 = exportTokens(tokens, 'tailwind-v4', DEFAULT_EXPORT_OPTIONS);
  assert.ok(tw4.includes('@theme {'));
  assert.ok(tw4.includes('--color-ds-brand-600: #2563eb;'));

  const tw3 = exportTokens(tokens, 'tailwind-v3', DEFAULT_EXPORT_OPTIONS);
  assert.ok(tw3.includes('module.exports = {'));
  assert.ok(tw3.includes('borderRadius'));

  const scss = exportTokens(tokens, 'scss', DEFAULT_EXPORT_OPTIONS);
  assert.ok(scss.includes('$ds-color-brand-600: #2563eb;'));
  assert.ok(scss.includes('$tokens: ('));

  const ts = exportTokens(tokens, 'typescript', DEFAULT_EXPORT_OPTIONS);
  assert.ok(ts.includes('as const;'));
  assert.ok(ts.includes('"light"'));
  assert.ok(ts.includes('"dark"'));

  const swift = exportTokens(tokens, 'swift', DEFAULT_EXPORT_OPTIONS);
  assert.ok(swift.includes('import SwiftUI'));
  assert.ok(swift.includes('public enum DesignTokens'));
  assert.ok(swift.includes('CGFloat'));

  const android = exportTokens(tokens, 'android-xml', DEFAULT_EXPORT_OPTIONS);
  assert.ok(android.includes('res/values/colors.xml'));
  assert.ok(android.includes('res/values-night/colors.xml'));
  assert.ok(android.includes('res/values/dimens.xml'));
  assert.ok(android.includes('dp</dimen>'));
  assert.ok(android.includes('sp</dimen>'));
});

test('W3C DTCG JSON round-trip and flat JSON import work accurately', () => {
  const original = createPreset('warm-botanical');
  const dtcg = exportTokens(original, 'dtcg', DEFAULT_EXPORT_OPTIONS);
  const res = importTokensFromJson(dtcg);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.count, original.length);
    const brand = res.tokens.find((t) => t.name === 'brand.600');
    assert.ok(brand);
    assert.equal(brand.value, '#1f513f');
    assert.equal(brand.darkValue, '#52b788');
  }

  const flat = importTokensFromJson(
    JSON.stringify({ 'color.primary': '#112233', 'spacing.sm': '8px', 'radius.lg': '16px' }),
  );
  assert.equal(flat.ok, true);
  if (flat.ok) {
    assert.equal(flat.count, 3);
    assert.equal(flat.tokens[0].category, 'color');
    assert.equal(flat.tokens[1].category, 'spacing');
    assert.equal(flat.tokens[2].category, 'radius');
  }
});

test('JSON importer rejects empty, invalid, oversized, empty-token, and too-deep inputs', () => {
  assert.deepEqual(importTokensFromJson('   '), { ok: false, error: 'empty' });
  assert.deepEqual(importTokensFromJson('{bad json'), { ok: false, error: 'invalid-json' });
  assert.deepEqual(importTokensFromJson('[]'), { ok: false, error: 'invalid-json' });
  assert.deepEqual(importTokensFromJson('{}'), { ok: false, error: 'no-tokens' });
  assert.deepEqual(importTokensFromJson('{"a":{"b":{"c":{"d":{"e":{"f":{"g":{"h":{"i":{"j":"1px"}}}}}}}}}}'), {
    ok: false,
    error: 'max-depth',
  });
  const huge = JSON.stringify({ a: 'x'.repeat(270_000) });
  assert.deepEqual(importTokensFromJson(huge), { ok: false, error: 'too-large' });
  const tooManyObj: Record<string, string> = {};
  for (let i = 0; i < 305; i++) tooManyObj[`spacing.s${i}`] = `${i}px`;
  assert.deepEqual(importTokensFromJson(JSON.stringify(tooManyObj)), { ok: false, error: 'too-many' });
});

test('WCAG contrast calculation and color parsing handle hex and rgb formats', () => {
  assert.deepEqual(parseColorToRgb('#fff'), [255, 255, 255]);
  assert.deepEqual(parseColorToRgb('#000000'), [0, 0, 0]);
  assert.deepEqual(parseColorToRgb('rgb(255, 0, 128)'), [255, 0, 128]);
  assert.deepEqual(parseColorToRgb('rgba(15, 23, 42, 0.5)'), [15, 23, 42]);
  assert.equal(parseColorToRgb('not-a-color'), null);

  const bw = contrastRatio('#000000', '#ffffff');
  assert.ok(bw !== null);
  assert.equal(Math.round(bw), 21);
  assert.equal(contrastLevel(bw), 'AAA');
  assert.equal(contrastLevel(5.0), 'AA');
  assert.equal(contrastLevel(3.5), 'AA-large');
  assert.equal(contrastLevel(2.1), 'fail');
});

test('preview tokens resolve cleanly for light and dark modes', () => {
  const tokens = createPreset('developer-slate');
  const light = getPreviewTokens(tokens, 'light', { unit: 'px', baseFontSize: 16 });
  const dark = getPreviewTokens(tokens, 'dark', { unit: 'rem', baseFontSize: 16 });
  assert.equal(light.primary, '#4f46e5');
  assert.equal(dark.primary, '#818cf8');
  assert.equal(light.space4, '16px');
  assert.equal(dark.space4, '1rem');
});
