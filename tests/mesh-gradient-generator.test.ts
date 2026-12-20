import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BLUR_MAX,
  DEFAULT_CONFIG,
  HARMONY_MODES,
  MAX_POINTS,
  MESH_PRESETS,
  MIN_POINTS,
  RADIUS_MAX,
  RADIUS_MIN,
  WALLPAPER_RESOLUTIONS,
  addMeshPoint,
  buildPngFilename,
  clampPoint,
  clonePreset,
  generateHarmonyMesh,
  generateMeshExport,
  getResolution,
  normalizeHexColor,
  removeMeshPoint,
  serializeMeshCss,
  serializeMeshSvg,
  shuffleHarmonyPositions,
  validateMeshConfig,
} from '../src/apps/mesh-gradient-generator/mesh.ts';

test('preset library has 8 curated presets with valid hex colors and point counts', () => {
  assert.equal(MESH_PRESETS.length, 8);
  const expectedIds = [
    'aurora',
    'sunset',
    'cyber',
    'matcha',
    'coral',
    'lavender',
    'amber',
    'arctic',
  ];
  assert.deepEqual(
    MESH_PRESETS.map((p) => p.id),
    expectedIds,
  );

  for (const preset of MESH_PRESETS) {
    assert.ok(normalizeHexColor(preset.baseColor), `Invalid baseColor in ${preset.id}`);
    assert.ok(
      preset.points.length >= MIN_POINTS && preset.points.length <= MAX_POINTS,
      `Point count out of range in ${preset.id}`,
    );
    for (const pt of preset.points) {
      assert.ok(normalizeHexColor(pt.color), `Invalid point color ${pt.color} in ${preset.id}`);
      assert.ok(pt.x >= 0 && pt.x <= 100, `x out of bounds in ${preset.id}`);
      assert.ok(pt.y >= 0 && pt.y <= 100, `y out of bounds in ${preset.id}`);
      assert.ok(pt.radius >= RADIUS_MIN && pt.radius <= RADIUS_MAX, `radius out of bounds in ${preset.id}`);
      assert.ok(pt.opacity >= 0.05 && pt.opacity <= 1, `opacity out of bounds in ${preset.id}`);
    }
    const validation = validateMeshConfig(clonePreset(preset));
    assert.equal(validation.ok, true, `Preset ${preset.id} should pass validation`);
  }
});

test('seeded harmony generator is strictly deterministic across all modes', () => {
  for (const harmony of HARMONY_MODES) {
    const first = generateHarmonyMesh(1337, harmony, 5, { blur: 48, grain: true });
    const second = generateHarmonyMesh(1337, harmony, 5, { blur: 48, grain: true });
    assert.deepEqual(first, second);
    assert.equal(first.points.length, 5);
    assert.ok(normalizeHexColor(first.baseColor));

    const different = generateHarmonyMesh(1338, harmony, 5, { blur: 48, grain: true });
    assert.notDeepEqual(first.points, different.points);
  }
});

test('point clamping enforces 0-100 coordinates and safe radius/opacity bounds', () => {
  const clamped = clampPoint({
    id: 'test',
    color: '#ABC',
    x: -14.56,
    y: 132.89,
    radius: 5,
    opacity: 1.8,
  });
  assert.equal(clamped.color, '#aabbcc');
  assert.equal(clamped.x, 0);
  assert.equal(clamped.y, 100);
  assert.equal(clamped.radius, RADIUS_MIN);
  assert.equal(clamped.opacity, 1);

  const clampedLow = clampPoint({
    id: 'test2',
    color: 'not-a-color',
    x: Number.NaN,
    y: 50.123,
    radius: 999,
    opacity: -1,
  });
  assert.equal(clampedLow.color, '#6366f1');
  assert.equal(clampedLow.x, 0);
  assert.equal(clampedLow.y, 50.1);
  assert.equal(clampedLow.radius, RADIUS_MAX);
  assert.equal(clampedLow.opacity, 0.05);
});

test('add and remove mesh points enforce MIN_POINTS (3) and MAX_POINTS (8)', () => {
  let cfg = clonePreset(MESH_PRESETS[0]); // 5 points
  cfg = addMeshPoint(cfg);
  assert.equal(cfg.points.length, 6);
  cfg = addMeshPoint(cfg);
  cfg = addMeshPoint(cfg);
  assert.equal(cfg.points.length, MAX_POINTS);
  // Adding past max should no-op
  const capped = addMeshPoint(cfg);
  assert.equal(capped.points.length, MAX_POINTS);

  while (cfg.points.length > MIN_POINTS) {
    cfg = removeMeshPoint(cfg, cfg.points[0].id);
  }
  assert.equal(cfg.points.length, MIN_POINTS);
  // Removing past min should no-op
  const floored = removeMeshPoint(cfg, cfg.points[0].id);
  assert.equal(floored.points.length, MIN_POINTS);
});

test('shuffleHarmonyPositions preserves colors and updates seed deterministically', () => {
  const base = clonePreset(MESH_PRESETS[0]);
  const a = shuffleHarmonyPositions(base, 999);
  const b = shuffleHarmonyPositions(base, 999);
  assert.deepEqual(a, b);
  assert.equal(a.seed, 999);
  assert.deepEqual(
    a.points.map((p) => p.color),
    base.points.map((p) => p.color),
  );
  for (const pt of a.points) {
    assert.ok(pt.x >= 0 && pt.x <= 100);
    assert.ok(pt.y >= 0 && pt.y <= 100);
  }
});

test('CSS exporter produces valid multi-layer radial-gradient syntax without SVG dependency', () => {
  const css = serializeMeshCss(DEFAULT_CONFIG);
  assert.match(css, /^\.mesh-gradient \{/);
  assert.match(css, /background-color:\s*#0b1026;/);
  const matches = css.match(/radial-gradient\(circle at \d+(?:\.\d+)?% \d+(?:\.\d+)?%, rgba\(\d+, \d+, \d+, \d+(?:\.\d+)?\) 0%, rgba\(\d+, \d+, \d+, 0\) \d+(?:\.\d+)?%\)/g);
  assert.ok(matches);
  assert.equal(matches.length, DEFAULT_CONFIG.points.length);
  assert.equal(css.includes('<svg'), false);
  assert.equal(css.includes('data:image/svg+xml'), false);
});

test('SVG exporter produces clean <svg> with <radialGradient>, blur <filter>, and optional grain', () => {
  const svg = serializeMeshSvg(DEFAULT_CONFIG, 1600, 900);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 1600 900" width="1600" height="900"/);
  assert.match(svg, /<filter id="mesh-blur"/);
  assert.match(svg, /<feGaussianBlur stdDeviation=/);
  assert.match(svg, /<filter id="mesh-grain"/);
  assert.equal((svg.match(/<radialGradient /g) ?? []).length, DEFAULT_CONFIG.points.length);
  assert.equal((svg.match(/<circle /g) ?? []).length, DEFAULT_CONFIG.points.length);
  assert.equal(svg.includes('<title>'), false);
  assert.equal(svg.includes('dir='), false);

  const cleanNoBlurNoGrain = serializeMeshSvg({ ...DEFAULT_CONFIG, blur: 0, grain: false }, 1200, 630);
  assert.equal(cleanNoBlurNoGrain.includes('id="mesh-blur"'), false);
  assert.equal(cleanNoBlurNoGrain.includes('id="mesh-grain"'), false);
});

test('wallpaper resolution presets match exact target dimensions', () => {
  assert.deepEqual(
    WALLPAPER_RESOLUTIONS.map((r) => [r.id, r.width, r.height]),
    [
      ['desktop', 1920, 1080],
      ['qhd', 2560, 1440],
      ['mobile', 1080, 1920],
      ['og', 1200, 630],
      ['square', 1080, 1080],
    ],
  );
  assert.equal(buildPngFilename('Aurora', getResolution('desktop')), 'mesh-gradient-aurora-1920x1080.png');
  assert.equal(buildPngFilename('seed-42', getResolution('og')), 'mesh-gradient-seed-42-1200x630.png');
});

test('validation rejects invalid bounds cleanly', () => {
  assert.deepEqual(generateMeshExport({ ...DEFAULT_CONFIG, seed: -1 }), {
    ok: false,
    error: 'INVALID_SEED',
  });
  assert.deepEqual(generateMeshExport({ ...DEFAULT_CONFIG, baseColor: '#12345' }), {
    ok: false,
    error: 'INVALID_COLOR',
  });
  assert.deepEqual(generateMeshExport({ ...DEFAULT_CONFIG, blur: BLUR_MAX + 1 }), {
    ok: false,
    error: 'INVALID_BLUR',
  });
  assert.deepEqual(
    generateMeshExport({ ...DEFAULT_CONFIG, points: DEFAULT_CONFIG.points.slice(0, 2) }),
    { ok: false, error: 'INVALID_POINTS_COUNT' },
  );
  assert.deepEqual(
    generateMeshExport({
      ...DEFAULT_CONFIG,
      points: [
        { ...DEFAULT_CONFIG.points[0], x: 105 },
        ...DEFAULT_CONFIG.points.slice(1),
      ],
    }),
    { ok: false, error: 'INVALID_COORD' },
  );
  assert.deepEqual(
    generateMeshExport({
      ...DEFAULT_CONFIG,
      points: [
        { ...DEFAULT_CONFIG.points[0], radius: 5 },
        ...DEFAULT_CONFIG.points.slice(1),
      ],
    }),
    { ok: false, error: 'INVALID_RADIUS' },
  );
  assert.deepEqual(
    generateMeshExport({
      ...DEFAULT_CONFIG,
      points: [
        { ...DEFAULT_CONFIG.points[0], opacity: 0 },
        ...DEFAULT_CONFIG.points.slice(1),
      ],
    }),
    { ok: false, error: 'INVALID_OPACITY' },
  );
});

test('default Aurora Borealis worked example produces exact verified metrics', () => {
  const result = generateMeshExport(DEFAULT_CONFIG, 1600, 900);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.layerCount, 5);
  assert.equal(result.value.baseColor, '#0b1026');
  assert.equal(result.value.blur, 48);
  assert.equal(result.value.grain, true);
  assert.equal(result.value.downloadNameSvg, 'mesh-gradient-42.svg');
  // Print metrics via assert message only if checked separately; verify non-zero & stable
  assert.ok(result.value.cssBytes > 300);
  assert.ok(result.value.svgBytes > 1000);
  assert.equal(result.value.cssBytes, 636);
  assert.equal(result.value.svgBytes, 2062);
  assert.ok(
    result.value.css.includes(
      'radial-gradient(circle at 18% 24%, rgba(16, 185, 129, 0.9) 0%, rgba(16, 185, 129, 0) 63.9%)',
    ),
  );
  assert.ok(result.value.svg.includes('stdDeviation="51.2"'));
  assert.ok(result.value.svg.includes('<circle cx="288" cy="216" r="714.2" fill="url(#mg-0)" />'));
});
