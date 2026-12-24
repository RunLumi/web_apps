import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLOR_PRESETS,
  DEFAULT_HEX,
  DEFAULT_TOKEN_NAME,
  SHADE_STOPS,
  contrastRatio,
  formatExport,
  generateShadeScale,
  getExportExtension,
  getExportMimeType,
  gradeWcag,
  hasRepeatedShades,
  parseHex,
  roundContrast,
  sanitizeTokenName,
} from '../src/apps/tailwind-color-shades/shades.ts';

const HEX_6_RE = /^#[0-9a-f]{6}$/;

test('parseHex normalizes 3- and 6-digit hex inputs and rejects invalid strings', () => {
  assert.equal(parseHex('#4F46E5'), '#4f46e5');
  assert.equal(parseHex('4f46e5'), '#4f46e5');
  assert.equal(parseHex(' #f0a '), '#ff00aa');
  assert.equal(parseHex('09c'), '#0099cc');
  assert.equal(parseHex(''), null);
  assert.equal(parseHex('#12345'), null);
  assert.equal(parseHex('#gggggg'), null);
  assert.equal(parseHex('rebeccapurple'), null);
});

test('generateShadeScale produces 11 ordered stops with monotonically decreasing lightness', () => {
  for (const preset of COLOR_PRESETS) {
    const scale = generateShadeScale(preset.hex, 'nearest');
    assert.equal(scale.length, 11);
    assert.deepEqual(
      scale.map((s) => s.stop),
      [...SHADE_STOPS],
    );
    for (let i = 0; i < scale.length; i++) {
      assert.match(scale[i].hex, HEX_6_RE);
      assert.ok(scale[i].rgb.r >= 0 && scale[i].rgb.r <= 255);
      assert.ok(scale[i].rgb.g >= 0 && scale[i].rgb.g <= 255);
      assert.ok(scale[i].rgb.b >= 0 && scale[i].rgb.b <= 255);
      if (i > 0) {
        assert.ok(
          scale[i - 1].oklch.l > scale[i].oklch.l,
          `${preset.key}: expected L(${scale[i - 1].stop})=${scale[i - 1].oklch.l} > L(${scale[i].stop})=${scale[i].oklch.l}`,
        );
      }
    }
    const baseSwatches = scale.filter((s) => s.isBase);
    assert.equal(baseSwatches.length, 1);
    assert.equal(baseSwatches[0].hex, preset.hex);
  }
});

test('worked example: Indigo #4f46e5 brand scale matches documented values', () => {
  const scale = generateShadeScale(DEFAULT_HEX, 'nearest');
  const byStop = new Map(scale.map((s) => [s.stop, s]));

  assert.equal(byStop.get(50)?.hex, '#f3f5ff');
  assert.equal(byStop.get(600)?.hex, '#4f46e5');
  assert.equal(byStop.get(600)?.isBase, true);
  assert.equal(byStop.get(600)?.contrastWhite, 6.29);
  assert.equal(byStop.get(600)?.wcagWhite, 'AA');
  assert.equal(byStop.get(950)?.hex, '#11004f');

  const css = formatExport(scale, DEFAULT_TOKEN_NAME, 'tailwind-v4');
  assert.ok(css.startsWith('@theme {\n'));
  assert.ok(css.includes('  --color-brand-50: #f3f5ff;'));
  assert.ok(css.includes('  --color-brand-600: #4f46e5;'));
  assert.ok(css.includes('  --color-brand-950: #11004f;'));
  assert.ok(css.endsWith('\n}'));
});

test('lockBase = "500" anchors the exact input hex at stop 500', () => {
  const scale = generateShadeScale('#4f46e5', '500');
  const s500 = scale.find((s) => s.stop === 500);
  assert.ok(s500);
  assert.equal(s500.hex, '#4f46e5');
  assert.equal(s500.isBase, true);
  assert.equal(scale.filter((s) => s.isBase).length, 1);

  for (let i = 1; i < scale.length; i++) {
    assert.ok(scale[i - 1].oklch.l > scale[i].oklch.l);
  }
});

test('extreme saturated and neutral colors clamp cleanly to valid sRGB hex values', () => {
  const extremes = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff', '#000000', '#ffffff'];
  for (const hex of extremes) {
    for (const mode of ['nearest', '500'] as const) {
      const scale = generateShadeScale(hex, mode);
      assert.equal(scale.length, 11);
      const base = scale.filter((s) => s.isBase);
      assert.equal(base.length, 1);
      assert.equal(base[0].hex, hex);
      for (let i = 0; i < scale.length; i++) {
        assert.match(scale[i].hex, HEX_6_RE);
        if (i > 0) {
          assert.ok(scale[i - 1].oklch.l >= scale[i].oklch.l - 1e-4);
        }
      }
    }
  }
});

test('generateShadeScale throws on invalid hex input', () => {
  assert.throws(() => generateShadeScale('not-a-color'));
  assert.throws(() => generateShadeScale('#1234'));
});

test('WCAG contrast calculation and grading match standard thresholds', () => {
  assert.equal(roundContrast(contrastRatio('#000000', '#ffffff')), 21);
  assert.equal(roundContrast(contrastRatio('#ffffff', '#ffffff')), 1);
  assert.equal(roundContrast(contrastRatio('#4f46e5', '#ffffff')), 6.29);

  assert.equal(gradeWcag(7), 'AAA');
  assert.equal(gradeWcag(6.99), 'AA');
  assert.equal(gradeWcag(4.5), 'AA');
  assert.equal(gradeWcag(4.49), 'large');
  assert.equal(gradeWcag(3), 'large');
  assert.equal(gradeWcag(2.99), 'fail');
});

test('sanitizeTokenName produces clean CSS/Tailwind slugs', () => {
  assert.equal(sanitizeTokenName('Brand'), 'brand');
  assert.equal(sanitizeTokenName('  Ocean Blue!  '), 'ocean-blue');
  assert.equal(sanitizeTokenName('primary_action__color'), 'primary-action-color');
  assert.equal(sanitizeTokenName('Màu xanh dương'), 'mau-xanh-duong');
  assert.equal(sanitizeTokenName('!!!'), 'brand');
  assert.equal(sanitizeTokenName('   '), 'brand');
  assert.ok(sanitizeTokenName('a'.repeat(80)).length <= 40);
});

test('all 5 export formats generate valid outputs for simple and hyphenated names', () => {
  const scale = generateShadeScale('#0d9488', 'nearest');

  const v4 = formatExport(scale, 'Ocean Blue', 'tailwind-v4');
  assert.ok(v4.startsWith('@theme {\n'));
  assert.equal((v4.match(/--color-ocean-blue-\d+: #[0-9a-f]{6};/g) ?? []).length, 11);

  const v3Hyphen = formatExport(scale, 'Ocean Blue', 'tailwind-v3');
  assert.ok(v3Hyphen.includes("'ocean-blue': {"));
  assert.equal((v3Hyphen.match(/\d+: '#[0-9a-f]{6}',/g) ?? []).length, 11);

  const v3Simple = formatExport(scale, 'brand', 'tailwind-v3');
  assert.ok(v3Simple.includes('        brand: {'));

  const cssVars = formatExport(scale, 'brand', 'css-vars');
  assert.ok(cssVars.startsWith(':root {\n'));
  assert.equal((cssVars.match(/--color-brand-\d+: #[0-9a-f]{6};/g) ?? []).length, 11);

  const oklch = formatExport(scale, 'brand', 'oklch');
  assert.ok(oklch.startsWith('@theme {\n'));
  assert.equal((oklch.match(/--color-brand-\d+: oklch\([0-9.]+ [0-9.]+ [0-9.]+\);/g) ?? []).length, 11);

  const jsonText = formatExport(scale, 'Ocean Blue', 'json');
  const parsed = JSON.parse(jsonText) as Record<string, Record<string, string>>;
  assert.ok(parsed['ocean-blue']);
  assert.equal(Object.keys(parsed['ocean-blue']).length, 11);
  for (const stop of SHADE_STOPS) {
    assert.match(parsed['ocean-blue'][String(stop)], HEX_6_RE);
  }

  assert.equal(getExportExtension('tailwind-v4'), 'css');
  assert.equal(getExportExtension('tailwind-v3'), 'js');
  assert.equal(getExportExtension('css-vars'), 'css');
  assert.equal(getExportExtension('oklch'), 'css');
  assert.equal(getExportExtension('json'), 'json');

  assert.equal(getExportMimeType('tailwind-v4'), 'text/css');
  assert.equal(getExportMimeType('tailwind-v3'), 'text/javascript');
  assert.equal(getExportMimeType('json'), 'application/json');
});

test('swatch label ink keeps at least 4.5:1 contrast, including mid-tones', () => {
  // Indigo 500 and Amber 500 give neither white nor #111827 4.5:1.
  const hexes = [...COLOR_PRESETS.map((p) => p.hex), '#000000', '#ffffff', '#777777', '#808080'];
  for (const hex of hexes) {
    for (const swatch of generateShadeScale(hex)) {
      assert.ok(
        contrastRatio(swatch.hex, swatch.bestInk) >= 4.5,
        `${swatch.hex} with ${swatch.bestInk}`,
      );
    }
  }
});

test('hasRepeatedShades flags a clipped Lock to 500 scale but not Nearest stop', () => {
  for (const hex of ['#000000', '#ffffff']) {
    assert.equal(hasRepeatedShades(generateShadeScale(hex, '500')), true);
    assert.equal(hasRepeatedShades(generateShadeScale(hex, 'nearest')), false);
  }
  assert.equal(hasRepeatedShades(generateShadeScale(DEFAULT_HEX, '500')), false);
});
