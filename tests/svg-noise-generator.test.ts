import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANGLE_MAX,
  BASE_FREQ_MAX,
  BASE_FREQ_MIN,
  BLEND_MODES,
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  CONTRAST_MAX,
  CONTRAST_MIN,
  DEFAULT_TILE_SIZE,
  NOISE_TYPES,
  OCTAVES_MAX,
  OCTAVES_MIN,
  OPACITY_MAX,
  OPACITY_MIN,
  PRESETS,
  SEED_MAX,
  SEED_MIN,
  STITCH_MODES,
  TILE_SIZE_MAX,
  TILE_SIZE_MIN,
  buildCssDataUri,
  buildCssOverlay,
  buildOutputForTab,
  buildSurfaceBackground,
  buildSvgMarkup,
  buildTailwindUtility,
  byteLength,
  computeIntercept,
  createDefaultConfig,
  createDefaultSurface,
  encodeSvgDataUri,
  formatBaseFrequency,
  getNoiseStats,
  getPreset,
  isValidHex,
  normalizeHex,
  parseFrequencyInput,
  parseSeedInput,
  randomSeed,
  validateNoiseConfig,
  validateSurfaceConfig,
  type NoiseConfig,
  type ValidationErrorCode,
} from '../src/apps/svg-noise-generator/noise.ts';

describe('svg-noise-generator', () => {
  it('provides 7 distinct style presets with valid parameters', () => {
    assert.equal(PRESETS.length, 7);
    const ids = new Set<string>();
    for (const preset of PRESETS) {
      assert.ok(!ids.has(preset.id), `duplicate preset id: ${preset.id}`);
      ids.add(preset.id);

      const res = validateNoiseConfig(preset.config);
      if (!res.ok) assert.fail(`preset ${preset.id} invalid: ${res.error}`);

      const surf = validateSurfaceConfig(preset.surface);
      if (!surf.ok) assert.fail(`preset ${preset.id} surface invalid: ${surf.error}`);
    }
    assert.equal(getPreset('film-grain').config.tileSize, DEFAULT_TILE_SIZE);
    assert.equal(getPreset('brushed-horizontal').config.lockFreq, false);
    assert.equal(getPreset('paper-fiber').config.lockFreq, false);
    assert.equal(getPreset('diagonal-linen').config.monochrome, false);
  });

  it('verifies the worked example (Film Grain default preset) with exact outputs and byte sizes', () => {
    const config = createDefaultConfig();
    assert.equal(config.type, 'fractalNoise');
    assert.equal(config.baseFreqX, 0.75);
    assert.equal(config.baseFreqY, 0.75);
    assert.equal(config.numOctaves, 4);
    assert.equal(config.seed, 42);
    assert.equal(config.stitchTiles, 'stitch');
    assert.equal(config.monochrome, true);
    assert.equal(config.contrast, 1.2);
    assert.equal(config.brightness, 0);
    assert.equal(config.opacity, 0.28);
    assert.equal(config.blendMode, 'overlay');
    assert.equal(config.tileSize, 240);

    // Midtone-centered intercept: (1 - 1.2) / 2 + 0 = -0.1
    assert.equal(computeIntercept(config.contrast, config.brightness), -0.1);

    const stats = getNoiseStats(config);
    assert.equal(stats.type, 'fractalNoise');
    assert.equal(stats.baseFrequency, '0.75');
    assert.equal(stats.svgBytes, byteLength(stats.svgMarkup));
    assert.equal(stats.dataUriBytes, byteLength(stats.dataUri));
    assert.ok(stats.svgMarkup.includes('baseFrequency="0.75"'));
    assert.ok(stats.svgMarkup.includes('slope="1.2" intercept="-0.1"'));
    assert.ok(stats.svgMarkup.includes('<feColorMatrix type="saturate" values="0" />'));
    assert.ok(stats.svgMarkup.includes('opacity="0.28"'));
    assert.ok(!stats.svgMarkup.includes('<title'));
    assert.ok(!stats.svgMarkup.includes('dir='));
    assert.ok(stats.dataUri.startsWith('data:image/svg+xml,%3Csvg'));
    assert.equal(stats.svgBytes, 636);
    assert.equal(stats.dataUriBytes, 666);
  });

  it('formats single baseFrequency when locked or equal, and dual values when unlocked and different', () => {
    assert.equal(formatBaseFrequency({ baseFreqX: 0.75, baseFreqY: 0.75 }), '0.75');
    assert.equal(formatBaseFrequency({ baseFreqX: 0.06, baseFreqY: 0.48 }), '0.06 0.48');

    const unlocked: NoiseConfig = {
      ...createDefaultConfig(),
      lockFreq: false,
      baseFreqX: 0.02,
      baseFreqY: 0.92,
    };
    const svg = buildSvgMarkup(unlocked);
    assert.ok(svg.includes('baseFrequency="0.02 0.92"'));

    const lockedOverride: NoiseConfig = {
      ...unlocked,
      lockFreq: true,
    };
    const lockedSvg = buildSvgMarkup(lockedOverride);
    assert.ok(lockedSvg.includes('baseFrequency="0.02"'));
  });

  it('omits feColorMatrix in color mode and omits feComponentTransfer at neutral contrast/brightness', () => {
    const colorNeutral: NoiseConfig = {
      ...createDefaultConfig(),
      monochrome: false,
      contrast: 1,
      brightness: 0,
      opacity: 1,
    };
    const svg = buildSvgMarkup(colorNeutral);
    assert.ok(!svg.includes('feColorMatrix'));
    assert.ok(!svg.includes('feComponentTransfer'));
    assert.ok(!svg.includes('opacity='));
  });

  it('generates clean CSS Data URI, CSS Overlay (::before), and Tailwind utility outputs', () => {
    const config = createDefaultConfig();

    const cssDataUri = buildCssDataUri(config);
    assert.ok(cssDataUri.includes('background-image: url("data:image/svg+xml,'));
    assert.ok(cssDataUri.includes('background-repeat: repeat;'));
    assert.ok(cssDataUri.includes('background-size: 240px 240px;'));

    const cssOverlay = buildCssOverlay(config);
    assert.ok(cssOverlay.includes('.grain-surface::before'));
    assert.ok(cssOverlay.includes('opacity: 0.28;'));
    assert.ok(cssOverlay.includes('mix-blend-mode: overlay;'));
    assert.ok(!cssOverlay.includes("opacity='0.28'"), 'overlay SVG should not double-apply opacity');

    const tailwind = buildTailwindUtility(config);
    assert.ok(tailwind.includes("bg-[url('data:image/svg+xml,"));
    assert.ok(tailwind.includes('bg-[length:240px_240px]'));
    assert.ok(tailwind.includes('opacity-[0.28]'));
    assert.ok(tailwind.includes('mix-blend-overlay'));
    // Extract the class attribute value and ensure no space inside bg-[url(...)]
    const urlMatch = tailwind.match(/bg-\[url\('([^']+)'\)\]/);
    assert.ok(urlMatch, 'Tailwind arbitrary url token should exist');
    assert.ok(!urlMatch[1].includes(' '), 'Tailwind arbitrary URL must encode spaces as %20');

    assert.equal(buildOutputForTab(config, 'svg'), buildSvgMarkup(config));
    assert.equal(buildOutputForTab(config, 'dataUri'), cssDataUri);
    assert.equal(buildOutputForTab(config, 'overlayCss'), cssOverlay);
    assert.equal(buildOutputForTab(config, 'tailwind'), tailwind);
  });

  it('encodes SVG data URIs safely including percent, brackets, quotes, and hashes', () => {
    const raw = '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><rect fill="#ff00aa" /></svg>';
    const encoded = encodeSvgDataUri(raw, { encodeSpaces: true });
    assert.ok(encoded.startsWith('data:image/svg+xml,'));
    assert.ok(encoded.includes('100%25'));
    assert.ok(encoded.includes('%23ff00aa'));
    assert.ok(!encoded.includes('<'));
    assert.ok(!encoded.includes('>'));
    assert.ok(!encoded.includes('"'));
    assert.ok(!encoded.includes(' '));
  });

  it('validates seed, frequency, hex colors, and config bounds with typed error codes', () => {
    const sOk = parseSeedInput('42');
    if (!sOk.ok) assert.fail(sOk.error);
    assert.equal(sOk.value, 42);

    const sZero = parseSeedInput(String(SEED_MIN));
    if (!sZero.ok) assert.fail(sZero.error);
    assert.equal(sZero.value, 0);

    const sMax = parseSeedInput(String(SEED_MAX));
    if (!sMax.ok) assert.fail(sMax.error);
    assert.equal(sMax.value, 999);

    for (const bad of ['-1', '1000', '12.5', 'abc', '']) {
      const res = parseSeedInput(bad);
      assert.equal(res.ok, false);
      if (!res.ok) assert.equal(res.error, 'invalid_seed');
    }

    const fOk = parseFrequencyInput('0.75', 'x');
    if (!fOk.ok) assert.fail(fOk.error);
    assert.equal(fOk.value, 0.75);

    const fBadLow = parseFrequencyInput(String(BASE_FREQ_MIN - 0.005), 'x');
    assert.equal(fBadLow.ok, false);
    if (!fBadLow.ok) assert.equal(fBadLow.error, 'invalid_freq_x');

    const fBadHigh = parseFrequencyInput(String(BASE_FREQ_MAX + 0.1), 'y');
    assert.equal(fBadHigh.ok, false);
    if (!fBadHigh.ok) assert.equal(fBadHigh.error, 'invalid_freq_y');

    assert.equal(isValidHex('#4f46e5'), true);
    assert.equal(isValidHex('#f0a'), true);
    assert.equal(isValidHex('4f46e5'), false);
    assert.equal(isValidHex('#gggggg'), false);
    assert.equal(normalizeHex('#F0A', '#000000'), '#ff00aa');
    assert.equal(normalizeHex('bad', '#123456'), '#123456');

    const errorCases: Array<{ patch: Partial<NoiseConfig>; expected: ValidationErrorCode }> = [
      { patch: { type: 'simplex' as NoiseConfig['type'] }, expected: 'invalid_type' },
      { patch: { stitchTiles: 'wrap' as NoiseConfig['stitchTiles'] }, expected: 'invalid_stitch' },
      { patch: { blendMode: 'darken' as NoiseConfig['blendMode'] }, expected: 'invalid_blend' },
      { patch: { baseFreqX: BASE_FREQ_MIN - 0.001 }, expected: 'invalid_freq_x' },
      { patch: { baseFreqY: BASE_FREQ_MAX + 0.01 }, expected: 'invalid_freq_y' },
      { patch: { numOctaves: OCTAVES_MIN - 1 }, expected: 'invalid_octaves' },
      { patch: { numOctaves: OCTAVES_MAX + 1 }, expected: 'invalid_octaves' },
      { patch: { seed: SEED_MAX + 1 }, expected: 'invalid_seed' },
      { patch: { tileSize: TILE_SIZE_MIN - 1 }, expected: 'invalid_tile_size' },
      { patch: { tileSize: TILE_SIZE_MAX + 1 }, expected: 'invalid_tile_size' },
      { patch: { opacity: OPACITY_MIN - 0.01 }, expected: 'invalid_opacity' },
      { patch: { opacity: OPACITY_MAX + 0.01 }, expected: 'invalid_opacity' },
      { patch: { contrast: CONTRAST_MIN - 0.1 }, expected: 'invalid_contrast' },
      { patch: { contrast: CONTRAST_MAX + 0.1 }, expected: 'invalid_contrast' },
      { patch: { brightness: BRIGHTNESS_MIN - 0.1 }, expected: 'invalid_brightness' },
      { patch: { brightness: BRIGHTNESS_MAX + 0.1 }, expected: 'invalid_brightness' },
    ];

    for (const { patch, expected } of errorCases) {
      const res = validateNoiseConfig({ ...createDefaultConfig(), ...patch });
      assert.equal(res.ok, false, `expected ${expected} to fail`);
      if (!res.ok) assert.equal(res.error, expected);
    }

    const badSurfHex = validateSurfaceConfig({ ...createDefaultSurface(), color1: 'xyz' });
    assert.equal(badSurfHex.ok, false);
    if (!badSurfHex.ok) assert.equal(badSurfHex.error, 'invalid_hex');

    const badSurfAngle = validateSurfaceConfig({ ...createDefaultSurface(), angle: ANGLE_MAX + 1 });
    assert.equal(badSurfAngle.ok, false);
    if (!badSurfAngle.ok) assert.equal(badSurfAngle.error, 'invalid_angle');
  });

  it('generates surface background CSS and keeps randomSeed within [0, 999]', () => {
    assert.equal(
      buildSurfaceBackground({ mode: 'solid', color1: '#112233', color2: '#445566', angle: 90 }),
      '#112233',
    );
    assert.equal(
      buildSurfaceBackground({ mode: 'gradient', color1: '#4f46e5', color2: '#ec4899', angle: 135 }),
      'linear-gradient(135deg, #4f46e5 0%, #ec4899 100%)',
    );

    assert.equal(NOISE_TYPES.length, 2);
    assert.equal(STITCH_MODES.length, 2);
    assert.equal(BLEND_MODES.length, 5);

    for (let i = 0; i < 50; i += 1) {
      const seed = randomSeed();
      assert.ok(Number.isInteger(seed) && seed >= SEED_MIN && seed <= SEED_MAX);
    }
  });
});
