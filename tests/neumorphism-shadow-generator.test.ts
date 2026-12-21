import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DIRECTION_PRESETS,
  NEUMORPH_BOUNDS,
  PALETTES,
  buildBackgroundValue,
  buildBoxShadowValue,
  buildCssVariablesCode,
  buildOutputForTab,
  buildPlainCssCode,
  buildTailwindClassCode,
  buildTokensJsonCode,
  computeLightVector,
  computeNeumorph,
  contrastRatio,
  createDefaultConfig,
  deriveShadowColors,
  evaluateSurfaceContrast,
  findDirectionPreset,
  getExportFilename,
  getExportMimeType,
  getWcagLevel,
  hexToRgb,
  hexToRgbaString,
  isValidHexColor,
  normalizeAngle,
  normalizeHex6,
  oklabToRgb,
  relativeLuminance,
  rgbToHsl,
  rgbToOklab,
} from '../src/apps/neumorphism-shadow-generator/neumorph.ts';

test('hex validation, normalization, and rgba formatting', () => {
  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor('0f172a'), true);
  assert.equal(isValidHexColor('  #E0E5EC  '), true);
  assert.equal(isValidHexColor('#12345'), false);
  assert.equal(isValidHexColor('not-a-color'), false);

  assert.equal(normalizeHex6('#f8c'), '#ff88cc');
  assert.equal(normalizeHex6('111827'), '#111827');
  assert.equal(normalizeHex6('invalid', '#abc'), '#aabbcc');
  assert.equal(hexToRgbaString('#0f172a', 0.5), 'rgba(15, 23, 42, 0.5)');
  assert.equal(hexToRgbaString('#fff', 1.5), 'rgba(255, 255, 255, 1)');
  assert.equal(hexToRgbaString('#000', -0.2), 'rgba(0, 0, 0, 0)');
});

test('OKLab and HSL round-trip accuracy', () => {
  const samples = ['#e0e5ec', '#111827', '#f8fafc', '#2563eb', '#dce8e1', '#ebe4d8'];
  for (const hex of samples) {
    const rgb = hexToRgb(hex);
    const back = oklabToRgb(rgbToOklab(rgb));
    assert.ok(Math.abs(rgb.r - back.r) <= 1, `r mismatch for ${hex}: ${rgb.r} vs ${back.r}`);
    assert.ok(Math.abs(rgb.g - back.g) <= 1, `g mismatch for ${hex}: ${rgb.g} vs ${back.g}`);
    assert.ok(Math.abs(rgb.b - back.b) <= 1, `b mismatch for ${hex}: ${rgb.b} vs ${back.b}`);
  }
  assert.deepEqual(rgbToHsl({ r: 255, g: 255, b: 255 }), { h: 0, s: 0, l: 100 });
  assert.deepEqual(rgbToHsl({ r: 0, g: 0, b: 0 }), { h: 0, s: 0, l: 0 });
});

test('exact worked example matches default Cloud Gray output', () => {
  const state = computeNeumorph(createDefaultConfig());

  assert.equal(state.colors.baseHex, '#e0e5ec');
  assert.equal(state.colors.lightHex, '#ffffff');
  assert.equal(state.colors.darkHex, '#bbc0c7');
  assert.equal(state.vector.angle, 315);
  assert.equal(state.vector.shadowX, 10);
  assert.equal(state.vector.shadowY, 10);
  assert.equal(state.vector.highlightX, -10);
  assert.equal(state.vector.highlightY, -10);
  assert.equal(state.vector.gradientAngle, 135);
  assert.equal(state.activeDirection, 'top-left');
  assert.equal(state.boxShadow, '10px 10px 28px #bbc0c7, -10px -10px 28px #ffffff');
  assert.equal(state.contrast.ratio.toFixed(2), '11.56');
  assert.equal(state.contrast.level, 'AAA');
  assert.equal(state.contrast.recommendedInk, '#0f172a');
  assert.equal(state.contrast.recommendedRatio.toFixed(2), '14.10');
});

test('very dark and very bright bases derive balanced shadows without muddy clipping', () => {
  const dark = deriveShadowColors('#111827', 0.2, 0, 1);
  assert.equal(dark.isVeryDark, true);
  assert.equal(dark.isVeryLight, false);
  assert.notEqual(dark.lightHex, '#111827');
  assert.notEqual(dark.darkHex, '#000000');
  assert.ok(relativeLuminance(dark.lightHex) > relativeLuminance(dark.baseHex));
  assert.ok(relativeLuminance(dark.darkHex) < relativeLuminance(dark.baseHex));

  const bright = deriveShadowColors('#f8fafc', 0.14, 0, 1);
  assert.equal(bright.isVeryLight, true);
  assert.equal(bright.isVeryDark, false);
  assert.equal(bright.lightHex, '#ffffff');
  assert.ok(relativeLuminance(bright.darkHex) < relativeLuminance(bright.baseHex));
  assert.ok(relativeLuminance(bright.darkHex) > 0.55);
});

test('warmth shifts highlight and shadow color temperature cleanly', () => {
  const cool = deriveShadowColors('#e0e5ec', 0.18, -25, 1);
  const warm = deriveShadowColors('#e0e5ec', 0.18, 25, 1);
  const coolLightLab = rgbToOklab(hexToRgb(cool.lightHex));
  const warmLightLab = rgbToOklab(hexToRgb(warm.lightHex));
  const coolDarkLab = rgbToOklab(hexToRgb(cool.darkHex));
  const warmDarkLab = rgbToOklab(hexToRgb(warm.darkHex));

  assert.ok(warmLightLab.b > coolLightLab.b);
  assert.ok(warmDarkLab.b < coolDarkLab.b);
});

test('opacity below 1 outputs rgba shadow layers', () => {
  const state = computeNeumorph({ ...createDefaultConfig(), opacity: 0.65 });
  assert.match(state.colors.lightCss, /^rgba\(/);
  assert.match(state.colors.darkCss, /^rgba\(/);
  assert.match(state.boxShadow, /rgba\(/);
});

test('light vector math handles cardinal angles, presets, and wrapping', () => {
  assert.equal(normalizeAngle(-45), 315);
  assert.equal(normalizeAngle(720), 0);
  assert.equal(normalizeAngle(Number.NaN), 0);

  const top = computeLightVector(0, 10);
  assert.equal(top.shadowX, 0);
  assert.equal(top.shadowY, 10);
  assert.equal(top.gradientAngle, 180);

  const right = computeLightVector(90, 10);
  assert.equal(right.shadowX, -10);
  assert.equal(right.shadowY, 0);
  assert.equal(right.gradientAngle, 270);

  const bottom = computeLightVector(180, 10);
  assert.equal(bottom.shadowX, 0);
  assert.equal(bottom.shadowY, -10);
  assert.equal(bottom.gradientAngle, 0);

  const left = computeLightVector(270, 10);
  assert.equal(left.shadowX, 10);
  assert.equal(left.shadowY, 0);
  assert.equal(left.gradientAngle, 90);

  for (const preset of DIRECTION_PRESETS) {
    assert.equal(findDirectionPreset(preset.angle), preset.id);
  }
  assert.equal(findDirectionPreset(12), null);
});

test('all 4 surface shapes generate accurate shadows and backgrounds', () => {
  const vector = computeLightVector(315, 14);
  const colors = deriveShadowColors('#e0e5ec', 0.16, 0, 1);

  assert.equal(buildBackgroundValue(vector, colors, 'flat'), '#e0e5ec');
  assert.equal(buildBackgroundValue(vector, colors, 'pressed'), '#e0e5ec');
  assert.match(buildBackgroundValue(vector, colors, 'convex'), /^linear-gradient\(135deg,/);
  assert.match(buildBackgroundValue(vector, colors, 'concave'), /^linear-gradient\(135deg,/);
  assert.ok(
    buildBackgroundValue(vector, colors, 'convex') !==
      buildBackgroundValue(vector, colors, 'concave'),
  );

  const outerShadow = buildBoxShadowValue(vector, 28, colors, 'flat');
  const insetShadow = buildBoxShadowValue(vector, 28, colors, 'pressed');
  assert.equal(outerShadow.includes('inset '), false);
  assert.equal(insetShadow.startsWith('inset '), true);
  assert.equal(insetShadow.split('inset ').length - 1, 2);
});

test('all 6 curated palettes pass WCAG AA contrast with default ink', () => {
  for (const palette of PALETTES) {
    const contrast = evaluateSurfaceContrast(palette.baseColor, palette.textColor);
    assert.equal(
      contrast.aaPass,
      true,
      `Palette ${palette.id} (${palette.baseColor} / ${palette.textColor}) ratio ${contrast.ratio.toFixed(2)} below AA`,
    );
  }
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.equal(getWcagLevel(7.1), 'AAA');
  assert.equal(getWcagLevel(4.5), 'AA');
  assert.equal(getWcagLevel(3.2), 'AA Large');
  assert.equal(getWcagLevel(2.1), 'Fail');
});

test('export formatters emit valid CSS Vars, Plain CSS, Tailwind, and JSON tokens', () => {
  const state = computeNeumorph({ ...createDefaultConfig(), shape: 'convex' });

  const cssVars = buildCssVariablesCode(state);
  assert.match(cssVars, /:root\s*\{/);
  assert.match(cssVars, /--nm-bg:\s*#e0e5ec;/);
  assert.match(cssVars, /var\(--nm-shadow\)/);

  const plainCss = buildPlainCssCode(state);
  assert.match(plainCss, /width:\s*200px;/);
  assert.match(plainCss, /linear-gradient\(135deg,/);

  const tw = buildTailwindClassCode(state);
  assert.match(tw, /rounded-\[28px\]/);
  assert.match(tw, /bg-\[linear-gradient\(135deg,/);
  assert.match(tw, /shadow-\[10px_10px_28px_#bbc0c7,-10px_-10px_28px_#ffffff\]/);

  const tokensRaw = buildTokensJsonCode(state);
  const parsed = JSON.parse(tokensRaw) as {
    neumorphism: {
      shape: string;
      surface: { base: { value: string } };
      accessibility: { contrastRatio: number; wcagLevel: string };
    };
  };
  assert.equal(parsed.neumorphism.shape, 'convex');
  assert.equal(parsed.neumorphism.surface.base.value, '#e0e5ec');
  assert.equal(parsed.neumorphism.accessibility.wcagLevel, 'AAA');

  assert.equal(buildOutputForTab(state, 'css-vars'), cssVars);
  assert.equal(buildOutputForTab(state, 'css'), plainCss);
  assert.equal(buildOutputForTab(state, 'tailwind'), tw);
  assert.equal(buildOutputForTab(state, 'tokens'), tokensRaw);

  assert.equal(getExportFilename('css-vars'), 'neumorphism-vars.css');
  assert.equal(getExportFilename('tokens'), 'neumorphism-tokens.json');
  assert.equal(getExportMimeType('tokens'), 'application/json');
  assert.equal(getExportMimeType('css'), 'text/css');
});

test('computeNeumorph clamps invalid and out-of-bounds numbers safely', () => {
  const clamped = computeNeumorph({
    baseColor: 'not-hex',
    size: 9999,
    radius: -50,
    distance: Number.NaN,
    blur: 500,
    intensity: 2,
    opacity: -1,
    warmth: 999,
    angle: Number.POSITIVE_INFINITY,
    shape: 'flat',
    textColor: 'not-ink',
  });

  assert.equal(clamped.config.baseColor, '#e0e5ec');
  assert.equal(clamped.config.textColor, '#1e293b');
  assert.equal(clamped.config.size, NEUMORPH_BOUNDS.size.max);
  assert.equal(clamped.config.radius, NEUMORPH_BOUNDS.radius.min);
  assert.equal(clamped.config.distance, NEUMORPH_BOUNDS.distance.min);
  assert.equal(clamped.config.blur, NEUMORPH_BOUNDS.blur.max);
  assert.equal(clamped.config.intensity, NEUMORPH_BOUNDS.intensity.max);
  assert.equal(clamped.config.opacity, NEUMORPH_BOUNDS.opacity.min);
  assert.equal(clamped.config.warmth, NEUMORPH_BOUNDS.warmth.max);
  assert.equal(clamped.config.angle, 0);
});
