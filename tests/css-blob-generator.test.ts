import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_RADIUS_KEYS,
  DEFAULT_PRESET,
  PRESETS,
  PREVIEW_FRAME_STYLE,
  clampRadius,
  createDefaultConfig,
  formatBackgroundValue,
  formatBlobSnippet,
  formatBorderRadiusRule,
  formatBorderRadiusValue,
  fromSymmetric,
  isSymmetric,
  randomizeBlob,
  setRadius,
  setSymmetricEdge,
  toSymmetric,
  validateAngle,
  validateBlobConfig,
  validateBlobRadii,
  validateDimensions,
  validateHexColor,
  validateRadiusValue,
  validateSelector,
} from '../src/apps/css-blob-generator/blob.ts';

describe('css-blob-generator pure logic', () => {
  it('formats the default Liquid drop 8-value CSS border-radius accurately', () => {
    assert.equal(DEFAULT_PRESET.id, 'liquidDrop');
    assert.equal(formatBorderRadiusValue(DEFAULT_PRESET.radii), '30% 70% 70% 30% / 30% 30% 70% 70%');
    assert.equal(
      formatBorderRadiusRule(DEFAULT_PRESET.radii),
      'border-radius: 30% 70% 70% 30% / 30% 30% 70% 70%;',
    );
    assert.equal(isSymmetric(DEFAULT_PRESET.radii), true);
  });

  it('clamps radii strictly to 0–100 integer percentages', () => {
    assert.equal(clampRadius(-15), 0);
    assert.equal(clampRadius(145), 100);
    assert.equal(clampRadius(33.7), 34);
    assert.equal(clampRadius(Number.NaN), 0);
    assert.equal(clampRadius(Number.POSITIVE_INFINITY), 0);

    const formatted = formatBorderRadiusValue({
      hTL: -10,
      hTR: 120,
      hBR: 50.4,
      hBL: 50.6,
      vTL: 0,
      vTR: 100,
      vBR: Number.NaN,
      vBL: 42,
    });
    assert.equal(formatted, '0% 100% 50% 51% / 0% 100% 0% 42%');
  });

  it('links complementary corners in symmetric (organic) mode', () => {
    const radii = fromSymmetric({ top: 30, right: 30, bottom: 30, left: 30 });
    assert.equal(formatBorderRadiusValue(radii), '30% 70% 70% 30% / 30% 30% 70% 70%');
    assert.equal(isSymmetric(radii), true);
    assert.deepEqual(toSymmetric(radii), { top: 30, right: 30, bottom: 30, left: 30 });

    const updated = setSymmetricEdge(radii, 'top', 65);
    assert.equal(updated.hTL, 65);
    assert.equal(updated.hTR, 35);
    assert.equal(isSymmetric(updated), true);

    const clamped = setSymmetricEdge(radii, 'bottom', 150);
    assert.equal(clamped.hBL, 100);
    assert.equal(clamped.hBR, 0);
    assert.equal(isSymmetric(clamped), true);
  });

  it('allows independent corner editing in freeform 8-value mode', () => {
    const freeform = setRadius(DEFAULT_PRESET.radii, 'hTR', 40);
    assert.equal(freeform.hTL, 30);
    assert.equal(freeform.hTR, 40);
    assert.equal(isSymmetric(freeform), false);

    const clamped = setRadius(freeform, 'vBR', -25);
    assert.equal(clamped.vBR, 0);
  });

  it('produces deterministic, bounded shapes for seeded randomizeBlob', () => {
    const a1 = randomizeBlob(42, 'symmetric');
    const a2 = randomizeBlob(42, 'symmetric');
    const a3 = randomizeBlob(99, 'symmetric');
    assert.deepEqual(a1, a2);
    assert.notDeepEqual(a1, a3);
    assert.equal(isSymmetric(a1), true);
    for (const key of ALL_RADIUS_KEYS) {
      assert.ok(a1[key] >= 15 && a1[key] <= 85, `expected ${key}=${a1[key]} in [15, 85]`);
    }

    const f1 = randomizeBlob(12345, 'full', 10, 90);
    const f2 = randomizeBlob(12345, 'full', 10, 90);
    assert.deepEqual(f1, f2);
    for (const key of ALL_RADIUS_KEYS) {
      assert.ok(f1[key] >= 10 && f1[key] <= 90, `expected ${key}=${f1[key]} in [10, 90]`);
    }
  });

  it('validates all built-in presets', () => {
    const expectedIds = ['liquidDrop', 'pebble', 'squircle', 'egg', 'leaf', 'cloud'];
    assert.deepEqual(
      PRESETS.map((p) => p.id),
      expectedIds,
    );
    for (const preset of PRESETS) {
      const radiiRes = validateBlobRadii(preset.radii);
      assert.equal(radiiRes.ok, true, `preset ${preset.id} radii should be valid`);
      const dimRes = validateDimensions(preset.width, preset.height);
      assert.equal(dimRes.ok, true, `preset ${preset.id} dimensions should be valid`);
      if (preset.mode === 'symmetric') {
        assert.equal(isSymmetric(preset.radii), true, `preset ${preset.id} should be symmetric`);
      }
    }
  });

  it('formats solid and linear-gradient fills and full CSS snippets', () => {
    const config = createDefaultConfig();
    assert.equal(
      formatBackgroundValue({ ...config.fill, mode: 'solid', color: '#10B981' }),
      '#10b981',
    );
    assert.equal(
      formatBackgroundValue(config.fill),
      'linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)',
    );

    const snippet = formatBlobSnippet(config);
    assert.equal(
      snippet,
      [
        '.blob {',
        '  width: 240px;',
        '  height: 240px;',
        '  border-radius: 30% 70% 70% 30% / 30% 30% 70% 70%;',
        '  background: linear-gradient(135deg, #2563eb 0%, #7c3aed 100%);',
        '}',
      ].join('\n'),
    );
  });

  it('validates config inputs with discriminated union error results', () => {
    const good = validateBlobConfig(createDefaultConfig());
    assert.equal(good.ok, true);

    const badRadius = validateRadiusValue(101, 'hTL');
    assert.equal(badRadius.ok, false);
    if (!badRadius.ok) assert.equal(badRadius.error, 'out_of_range');

    const nanRadius = validateRadiusValue(Number.NaN, 'vTL');
    assert.equal(nanRadius.ok, false);
    if (!nanRadius.ok) assert.equal(nanRadius.error, 'not_finite');

    const badDim = validateDimensions(40, 200);
    assert.equal(badDim.ok, false);
    if (!badDim.ok) assert.equal(badDim.error, 'invalid_dimension');

    const badAngle = validateAngle(400);
    assert.equal(badAngle.ok, false);
    if (!badAngle.ok) assert.equal(badAngle.error, 'invalid_angle');

    const badHex = validateHexColor('blue');
    assert.equal(badHex.ok, false);
    if (!badHex.ok) assert.equal(badHex.error, 'invalid_hex');

    const badSelector = validateSelector('.blob { color: red; }');
    assert.equal(badSelector.ok, false);
    if (!badSelector.ok) assert.equal(badSelector.error, 'invalid_selector');

    const goodSelector = validateSelector('#hero-blob');
    assert.equal(goodSelector.ok, true);
    if (goodSelector.ok) assert.equal(goodSelector.value, '#hero-blob');
  });

  it('rejects selectors that would produce invalid CSS', () => {
    for (const bad of ['-', '.-', '#-', '.-1', '-2col', '.1a']) {
      assert.equal(validateSelector(bad).ok, false, `${bad} should be rejected`);
      const snippet = formatBlobSnippet({ ...createDefaultConfig(), selector: bad });
      assert.ok(snippet.startsWith('.blob {'), `${bad} should not reach the snippet`);
    }
    for (const good of ['.blob', '#shape', 'div', '.-hero', '_a', '.--x']) {
      assert.equal(validateSelector(good).ok, true, `${good} should be accepted`);
    }
  });

  it('keeps the preview column shrinkable so wide shapes are not clipped', () => {
    assert.equal(PREVIEW_FRAME_STYLE.gridTemplateColumns, 'minmax(0, 1fr)');
  });
});
