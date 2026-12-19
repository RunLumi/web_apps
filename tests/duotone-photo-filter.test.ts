import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDuotonePixels,
  hexToRgb,
  MAX_CONTRAST,
  MIN_CONTRAST,
  PRESET_IDS,
  PRESETS,
  type Rgb,
} from '../src/apps/duotone-photo-filter/filter.ts';

test('hexToRgb parses valid hex colors and rejects invalid ones', () => {
  assert.deepEqual(hexToRgb('#0f172a'), [15, 23, 42]);
  assert.deepEqual(hexToRgb('  #F6E7CB '), [246, 231, 203]);
  assert.deepEqual(hexToRgb('0b2545'), [11, 37, 69]);
  assert.deepEqual(hexToRgb('#fff'), [255, 255, 255]);
  assert.deepEqual(hexToRgb('0af'), [0, 170, 255]);

  assert.equal(hexToRgb(''), null);
  assert.equal(hexToRgb('#12'), null);
  assert.equal(hexToRgb('#12345'), null);
  assert.equal(hexToRgb('#1234567'), null);
  assert.equal(hexToRgb('#gggggg'), null);
  assert.equal(hexToRgb('rgb(0,0,0)'), null);
});

test('all presets define valid hex endpoints and contrast bounds', () => {
  assert.equal(PRESET_IDS.length, 6);
  for (const id of PRESET_IDS) {
    const preset = PRESETS[id];
    assert.ok(hexToRgb(preset.shadow), `preset ${id} shadow should parse`);
    assert.ok(hexToRgb(preset.highlight), `preset ${id} highlight should parse`);
    assert.ok(
      preset.contrast >= MIN_CONTRAST && preset.contrast <= MAX_CONTRAST,
      `preset ${id} contrast out of range`,
    );
  }
});

test('applyDuotonePixels does not mutate input buffer and preserves alpha', () => {
  const input = new Uint8ClampedArray([
    10, 20, 30, 0,
    120, 180, 60, 128,
    240, 245, 250, 255,
  ]);
  const snapshot = new Uint8ClampedArray(input);
  const shadow: Rgb = [15, 23, 42];
  const highlight: Rgb = [255, 255, 255];

  const output = applyDuotonePixels(input, {
    shadow,
    highlight,
    intensity: 100,
    contrast: 15,
  });

  assert.notEqual(output, input);
  assert.deepEqual(input, snapshot);
  assert.equal(output.length, input.length);
  assert.equal(output[3], 0);
  assert.equal(output[7], 128);
  assert.equal(output[11], 255);
});

test('applyDuotonePixels uses BT.709 perceptual luminance weighting', () => {
  const black: Rgb = [0, 0, 0];
  const white: Rgb = [255, 255, 255];
  // Pure red, pure green, pure blue
  const input = new Uint8ClampedArray([
    255, 0, 0, 255,
    0, 255, 0, 255,
    0, 0, 255, 255,
  ]);

  const out = applyDuotonePixels(input, {
    shadow: black,
    highlight: white,
    intensity: 100,
    contrast: 0,
  });

  // R: 0.2126 * 255 = 54.213 -> 54
  assert.deepEqual([...out.slice(0, 4)], [54, 54, 54, 255]);
  // G: 0.7152 * 255 = 182.376 -> 182
  assert.deepEqual([...out.slice(4, 8)], [182, 182, 182, 255]);
  // B: 0.0722 * 255 = 18.411 -> 18
  assert.deepEqual([...out.slice(8, 12)], [18, 18, 18, 255]);
});

test('shadow and highlight endpoints map black and white pixels exactly', () => {
  const shadow = hexToRgb(PRESETS.cyanotype.shadow)!;
  const highlight = hexToRgb(PRESETS.cyanotype.highlight)!;
  const input = new Uint8ClampedArray([
    0, 0, 0, 255,
    255, 255, 255, 255,
  ]);

  const out = applyDuotonePixels(input, {
    shadow,
    highlight,
    intensity: 100,
    contrast: 15,
  });

  assert.deepEqual([...out.slice(0, 4)], [...shadow, 255]);
  assert.deepEqual([...out.slice(4, 8)], [...highlight, 255]);
});

test('matches the worked Sepia example in locale docs', () => {
  const shadow = hexToRgb(PRESETS.sepia.shadow)!;
  const highlight = hexToRgb(PRESETS.sepia.highlight)!;
  const input = new Uint8ClampedArray([51, 153, 204, 255]);

  const out = applyDuotonePixels(input, {
    shadow,
    highlight,
    intensity: 100,
    contrast: PRESETS.sepia.contrast,
  });

  assert.deepEqual([...out], [151, 137, 115, 255]);
});

test('intensity controls blend between original pixel and duotone output', () => {
  const shadow: Rgb = [0, 0, 0];
  const highlight: Rgb = [255, 255, 255];
  const input = new Uint8ClampedArray([255, 0, 0, 200]);

  const identity = applyDuotonePixels(input, {
    shadow,
    highlight,
    intensity: 0,
    contrast: 40,
  });
  assert.deepEqual([...identity], [255, 0, 0, 200]);

  const negativeIntensity = applyDuotonePixels(input, {
    shadow,
    highlight,
    intensity: -25,
    contrast: 40,
  });
  assert.deepEqual([...negativeIntensity], [255, 0, 0, 200]);

  const half = applyDuotonePixels(input, {
    shadow,
    highlight,
    intensity: 50,
    contrast: 0,
  });
  // Full duotone for (255, 0, 0) is (54.213, 54.213, 54.213).
  // 50% blend: R = round(255 + (54.213 - 255) * 0.5) = 155, G/B = round(54.213 * 0.5) = 27
  assert.deepEqual([...half], [155, 27, 27, 200]);

  const clampedOver = applyDuotonePixels(input, {
    shadow,
    highlight,
    intensity: 150,
    contrast: 0,
  });
  assert.deepEqual([...clampedOver], [54, 54, 54, 200]);
});

test('contrast curve clamps luminance to [0, 1] and handles negative contrast', () => {
  const shadow: Rgb = [10, 20, 30];
  const highlight: Rgb = [210, 220, 230];
  // Dark gray (L ~= 0.1) and light gray (L ~= 0.9)
  const input = new Uint8ClampedArray([
    25, 25, 25, 255,
    230, 230, 230, 255,
  ]);

  // High contrast +80 (factor 1.8): (0.098 - 0.5)*1.8 + 0.5 < 0 -> clamped to 0 (shadow)
  // (0.902 - 0.5)*1.8 + 0.5 > 1 -> clamped to 1 (highlight)
  const high = applyDuotonePixels(input, {
    shadow,
    highlight,
    intensity: 100,
    contrast: 80,
  });
  assert.deepEqual([...high.slice(0, 4)], [...shadow, 255]);
  assert.deepEqual([...high.slice(4, 8)], [...highlight, 255]);

  // Negative contrast -50 (factor 0.5) compresses range toward midpoint
  const low = applyDuotonePixels(input, {
    shadow,
    highlight,
    intensity: 100,
    contrast: -50,
  });
  assert.ok(low[0] > shadow[0] && low[0] < low[4]);
  assert.ok(low[4] < highlight[0]);

  // Extreme negative contrast does not invert tones (factor clamped >= 0)
  const flat = applyDuotonePixels(input, {
    shadow,
    highlight,
    intensity: 100,
    contrast: -200,
  });
  assert.deepEqual([...flat.slice(0, 4)], [110, 120, 130, 255]);
  assert.deepEqual([...flat.slice(4, 8)], [110, 120, 130, 255]);
});

test('handles empty pixel buffers gracefully', () => {
  const out = applyDuotonePixels(new Uint8ClampedArray(0), {
    shadow: [0, 0, 0],
    highlight: [255, 255, 255],
    intensity: 100,
    contrast: 0,
  });
  assert.equal(out.length, 0);
});
