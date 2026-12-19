import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cloneState,
  formatLayerCss,
  formatTextShadowCss,
  formatTextShadowValue,
  INITIAL_STATE,
  MAX_LAYERS,
  parseState,
  PRESET_KEYS,
  PRESETS,
  RANGES,
  serializeState,
  statesEqual,
  type TextShadowLayer,
  type TextShadowState,
} from '../src/apps/css-text-shadow/shadow.ts';

test('formatLayerCss formats single layer with modern rgb space-separated syntax', () => {
  const layer: TextShadowLayer = { x: 0, y: 4, blur: 12, alpha: 45, color: '#006093' };
  assert.equal(formatLayerCss(layer), '0px 4px 12px rgb(0 96 147 / 45%)');
});

test('formatTextShadowCss handles empty, single, and multi-layer neon example', () => {
  assert.equal(formatTextShadowCss([]), 'text-shadow: none;');
  assert.equal(formatTextShadowValue([]), 'none');

  const workedExampleLayers: TextShadowLayer[] = [
    { x: 0, y: 0, blur: 6, alpha: 95, color: '#ffffff' },
    { x: 0, y: 0, blur: 18, alpha: 85, color: '#22d3ee' },
  ];
  assert.equal(
    formatTextShadowCss(workedExampleLayers),
    'text-shadow: 0px 0px 6px rgb(255 255 255 / 95%), 0px 0px 18px rgb(34 211 238 / 85%);',
  );
});

test('all presets have valid layer counts, bounds, and hex colors and round-trip via hash', () => {
  for (const key of PRESET_KEYS) {
    const preset = PRESETS[key];
    assert.ok(preset.layers.length >= 1 && preset.layers.length <= MAX_LAYERS);
    assert.match(preset.textColor, /^#[0-9a-f]{6}$/);
    assert.match(preset.bgColor, /^#[0-9a-f]{6}$/);

    for (const layer of preset.layers) {
      assert.ok(layer.x >= RANGES.x[0] && layer.x <= RANGES.x[1]);
      assert.ok(layer.y >= RANGES.y[0] && layer.y <= RANGES.y[1]);
      assert.ok(layer.blur >= RANGES.blur[0] && layer.blur <= RANGES.blur[1]);
      assert.ok(layer.alpha >= RANGES.alpha[0] && layer.alpha <= RANGES.alpha[1]);
      assert.match(layer.color, /^#[0-9a-f]{6}$/);
    }

    const encoded = serializeState(preset);
    const decoded = parseState(encoded);
    assert.notEqual(decoded, null);
    assert.ok(decoded && statesEqual(decoded, preset));
  }
});

test('parseState round-trips boundary values and accepts optional leading #', () => {
  const boundaryState: TextShadowState = {
    textColor: '#AABBCC',
    bgColor: '#001122',
    layers: [
      { x: -80, y: 80, blur: 0, alpha: 0, color: '#000000' },
      { x: 80, y: -80, blur: 120, alpha: 100, color: '#FFFFFF' },
      { x: 0, y: 0, blur: 1, alpha: 50, color: '#123456' },
      { x: -1, y: 1, blur: 60, alpha: 75, color: '#654321' },
      { x: 12, y: -12, blur: 24, alpha: 99, color: '#abcdef' },
      { x: 45, y: 45, blur: 90, alpha: 1, color: '#fedcba' },
    ],
  };

  const hash = serializeState(boundaryState);
  const parsed = parseState(hash);
  const parsedWithPrefix = parseState('#' + hash);

  assert.notEqual(parsed, null);
  assert.notEqual(parsedWithPrefix, null);
  assert.ok(parsed && statesEqual(parsed, boundaryState));
  assert.ok(parsedWithPrefix && statesEqual(parsedWithPrefix, boundaryState));
  assert.equal(parsed?.textColor, '#aabbcc');
  assert.equal(parsed?.layers[1].color, '#ffffff');
});

test('parseState rejects malformed, out-of-bounds, and over-limit hashes', () => {
  const validLayer = '0,0,6,95,ffffff';
  const validColors = 'f0fdfa,090d16';

  const invalidHashes = [
    '',
    '#',
    '##f0fdfa,090d16~0,0,6,95,ffffff',
    validColors, // 0 layers
    `${validColors}~`, // empty layer
    `${validColors}~${Array(MAX_LAYERS + 1).fill(validLayer).join('~')}`, // 7 layers
    `fff,090d16~${validLayer}`, // 3-digit text hex
    `f0fdfa,090d1g~${validLayer}`, // non-hex bg color
    `f0fdfa,090d16,000000~${validLayer}`, // extra color field
    `${validColors}~0,0,6,95,fff`, // 3-digit layer hex
    `${validColors}~0,0,6,95`, // missing field
    `${validColors}~0,0,6,95,ffffff,1`, // extra field
    `${validColors}~-81,0,6,95,ffffff`, // x below min
    `${validColors}~81,0,6,95,ffffff`, // x above max
    `${validColors}~0,-81,6,95,ffffff`, // y below min
    `${validColors}~0,81,6,95,ffffff`, // y above max
    `${validColors}~0,0,-1,95,ffffff`, // negative blur
    `${validColors}~0,0,121,95,ffffff`, // blur above max
    `${validColors}~0,0,6,-1,ffffff`, // negative alpha
    `${validColors}~0,0,6,101,ffffff`, // alpha above max
    `${validColors}~00,0,6,95,ffffff`, // leading zero
    `${validColors}~-0,0,6,95,ffffff`, // negative zero
    `${validColors}~+5,0,6,95,ffffff`, // explicit plus sign
    `${validColors}~1.5,0,6,95,ffffff`, // float
    `${validColors}~ 0,0,6,95,ffffff`, // whitespace
    `${validColors}~${validLayer}${'a'.repeat(500)}`, // oversized payload
  ];

  for (const bad of invalidHashes) {
    assert.equal(parseState(bad), null, `Expected null for invalid hash: ${bad}`);
  }
});

test('cloneState creates an independent copy of INITIAL_STATE', () => {
  const copy = cloneState(INITIAL_STATE);
  assert.ok(statesEqual(copy, INITIAL_STATE));
  copy.layers[0].blur = 99;
  assert.notEqual(INITIAL_STATE.layers[0].blur, 99);
});
