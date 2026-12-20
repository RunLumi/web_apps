import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_CONFIG,
  PALETTE_PRESETS,
  PATTERN_IDS,
  ROTATION_OPTIONS,
  SCALE_MAX,
  SCALE_MIN,
  STROKE_MAX,
  STROKE_MIN,
  clampOpacity,
  clampScale,
  clampStroke,
  computePngDimensions,
  encodeSvgDataUri,
  generateHarmonyPalette,
  generateTilePattern,
  normalizeHexColor,
  swapPaletteColors,
} from '../src/apps/seamless-tile-pattern-maker/patterns.ts';

test('all 10 patterns generate valid standalone SVG with exact viewBox and CSS data URI', () => {
  for (const pattern of PATTERN_IDS) {
    const res = generateTilePattern({
      ...DEFAULT_CONFIG,
      pattern,
    });
    assert.equal(res.ok, true, `pattern ${pattern} should succeed`);
    if (!res.ok) continue;

    const { value } = res;
    assert.ok(value.elements.length > 0, `${pattern} should emit shapes`);
    assert.ok(value.standaloneSvg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(value.standaloneSvg.endsWith('</svg>'));
    assert.ok(value.standaloneSvg.includes(`viewBox="${value.viewBox}"`));
    assert.ok(!value.standaloneSvg.includes('<title>'), `${pattern} SVG must not contain <title>`);
    assert.ok(value.cssDataUri.startsWith('url("data:image/svg+xml,'));
    assert.ok(value.cssDataUri.endsWith('")'));
    assert.ok(!value.cssDataUri.includes('#'), 'CSS data URI must percent-encode #');
    assert.ok(!value.cssDataUri.includes('<'), 'CSS data URI must percent-encode <');
    assert.ok(!value.cssDataUri.includes('>'), 'CSS data URI must percent-encode >');
    assert.ok(value.svgBytes > 100);
    assert.ok(value.cssBytes > value.svgBytes);
  }
});

test('default worked example matches exact documented numbers', () => {
  const res = generateTilePattern(DEFAULT_CONFIG);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const { value } = res;
  assert.equal(value.pattern, 'isometric-cubes');
  assert.equal(value.tileWidth, 64);
  assert.equal(value.tileHeight, 110.85);
  assert.equal(value.viewBox, '0 0 64 110.85');
  assert.equal(value.elements.length, 15);
  assert.equal(value.svgBytes, 2381);
  assert.equal(value.cssBytes, 2672);
  assert.equal(value.downloadSvgName, 'tile-isometric-cubes-64px-0deg.svg');
  assert.deepEqual(computePngDimensions(value.tileWidth, value.tileHeight, 2), {
    width: 128,
    height: 222,
  });
  assert.deepEqual(computePngDimensions(value.tileWidth, value.tileHeight, 4), {
    width: 256,
    height: 443,
  });
});

test('rotation handles orthogonal 90° swap and diagonal patternTransform cleanly', () => {
  for (const rotation of ROTATION_OPTIONS) {
    const res = generateTilePattern({
      ...DEFAULT_CONFIG,
      pattern: 'isometric-cubes',
      rotation,
    });
    assert.equal(res.ok, true);
    if (!res.ok) continue;

    if (rotation === 0) {
      assert.equal(res.value.usesPatternTransform, false);
      assert.equal(res.value.outputWidth, 64);
      assert.equal(res.value.outputHeight, 110.85);
    } else if (rotation === 90) {
      assert.equal(res.value.usesPatternTransform, false);
      assert.equal(res.value.outputWidth, 110.85);
      assert.equal(res.value.outputHeight, 64);
      assert.ok(res.value.standaloneSvg.includes('rotate(90)'));
    } else {
      assert.equal(res.value.usesPatternTransform, true);
      assert.ok(res.value.standaloneSvg.includes(`patternTransform="rotate(${rotation})"`));
      assert.equal(res.value.outputWidth, res.value.outputHeight);
    }
  }
});

test('hex validation, data URI escaping, and color utilities work reliably', () => {
  assert.equal(normalizeHexColor('#ABC'), '#aabbcc');
  assert.equal(normalizeHexColor(' #0F172A '), '#0f172a');
  assert.equal(normalizeHexColor('not-a-color'), null);
  assert.equal(normalizeHexColor('#12345'), null);
  assert.equal(normalizeHexColor('#gggggg'), null);

  const encoded = encodeSvgDataUri('<svg fill="#fff" data-x="100%">{}</svg>');
  assert.equal(
    encoded,
    "url(\"data:image/svg+xml,%3Csvg fill='%23fff' data-x='100%25'%3E%7B%7D%3C/svg%3E\")",
  );

  const swapped = swapPaletteColors(DEFAULT_CONFIG);
  assert.equal(swapped.foreground, DEFAULT_CONFIG.background);
  assert.equal(swapped.background, DEFAULT_CONFIG.foreground);
  assert.equal(swapped.accent, DEFAULT_CONFIG.accent);

  assert.equal(PALETTE_PRESETS.length, 6);
  for (const preset of PALETTE_PRESETS) {
    assert.ok(normalizeHexColor(preset.foreground));
    assert.ok(normalizeHexColor(preset.accent));
    assert.ok(normalizeHexColor(preset.background));
  }

  for (let i = 0; i < 6; i++) {
    const h = generateHarmonyPalette(i);
    assert.ok(normalizeHexColor(h.foreground));
    assert.ok(normalizeHexColor(h.accent));
    assert.ok(normalizeHexColor(h.background));
  }
});

test('clamping and PNG dimensions handle boundary cases accurately', () => {
  assert.equal(clampScale(4), SCALE_MIN);
  assert.equal(clampScale(999), SCALE_MAX);
  assert.equal(clampScale(Number.NaN), SCALE_MIN);

  assert.equal(clampStroke(0), STROKE_MIN);
  assert.equal(clampStroke(42), STROKE_MAX);
  assert.equal(clampStroke(Number.POSITIVE_INFINITY), STROKE_MIN);

  assert.equal(clampOpacity(-1), 0.1);
  assert.equal(clampOpacity(2), 1);

  assert.deepEqual(computePngDimensions(64, 64, 1), { width: 64, height: 64 });
  assert.deepEqual(computePngDimensions(64, 32, 2), { width: 128, height: 64 });
  assert.deepEqual(computePngDimensions(64, 32, 4), { width: 256, height: 128 });
});

test('invalid inputs return explicit error codes', () => {
  assert.deepEqual(
    generateTilePattern({ ...DEFAULT_CONFIG, scale: 15 }),
    { ok: false, error: 'INVALID_SCALE' },
  );
  assert.deepEqual(
    generateTilePattern({ ...DEFAULT_CONFIG, scale: 161 }),
    { ok: false, error: 'INVALID_SCALE' },
  );
  assert.deepEqual(
    generateTilePattern({ ...DEFAULT_CONFIG, strokeWidth: 0.2 }),
    { ok: false, error: 'INVALID_STROKE' },
  );
  assert.deepEqual(
    generateTilePattern({ ...DEFAULT_CONFIG, strokeWidth: 13 }),
    { ok: false, error: 'INVALID_STROKE' },
  );
  assert.deepEqual(
    generateTilePattern({ ...DEFAULT_CONFIG, opacity: 0.05 }),
    { ok: false, error: 'INVALID_OPACITY' },
  );
  assert.deepEqual(
    generateTilePattern({ ...DEFAULT_CONFIG, foreground: 'red' }),
    { ok: false, error: 'INVALID_COLOR' },
  );
  assert.deepEqual(
    generateTilePattern({ ...DEFAULT_CONFIG, background: '#12' }),
    { ok: false, error: 'INVALID_COLOR' },
  );
  assert.deepEqual(
    generateTilePattern({ ...DEFAULT_CONFIG, rotation: 60 as 0 }),
    { ok: false, error: 'INVALID_ROTATION' },
  );
});
