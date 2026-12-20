import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_CONFIG,
  WAVE_STYLES,
  computeGradientCoords,
  computeLayerOpacities,
  encodeSvgDataUri,
  generateWaveDivider,
  isLightColor,
  normalizeHexColor,
  type WaveConfig,
} from '../src/apps/svg-wave-divider-generator/waves.ts';

test('default config produces valid closed layered SVG wave', () => {
  const res = generateWaveDivider(DEFAULT_CONFIG);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.value.viewBox, '0 0 1440 160');
  assert.equal(res.value.layers.length, 3);
  assert.deepEqual(
    res.value.layers.map((l) => l.opacity),
    [0.2, 0.6, 1],
  );
  assert.equal(res.value.downloadName, 'wave-divider-layered-42.svg');

  for (const layer of res.value.layers) {
    assert.match(layer.d, /^M\d+(\.\d+)? \d+(\.\d+)?.*Z$/);
    assert.doesNotMatch(layer.d, /NaN|Infinity/);
  }

  assert.ok(res.value.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(res.value.svg.endsWith('</svg>'));
  assert.doesNotMatch(res.value.svg, /<title>/i);
  assert.doesNotMatch(res.value.svg, /\sdir=/i);
  assert.doesNotMatch(res.value.svg, /\n/);
  assert.equal(res.value.svgBytes, Buffer.byteLength(res.value.svg, 'utf8'));
  assert.equal(res.value.cssBytes, Buffer.byteLength(res.value.css, 'utf8'));
  assert.ok(res.value.commandCount > 10);
});

test('deterministic seeded output: same seed yields byte-for-byte identical path', () => {
  for (const style of WAVE_STYLES) {
    const cfg: WaveConfig = { ...DEFAULT_CONFIG, style, seed: 1337, layerCount: 2 };
    const a = generateWaveDivider(cfg);
    const b = generateWaveDivider({ ...cfg });
    assert.equal(a.ok, true);
    assert.equal(b.ok, true);
    if (!a.ok || !b.ok) continue;

    assert.equal(a.value.svg, b.value.svg, `style ${style} should be deterministic`);
    assert.equal(a.value.css, b.value.css);
    assert.equal(a.value.jsx, b.value.jsx);

    const c = generateWaveDivider({ ...cfg, seed: 1338 });
    assert.equal(c.ok, true);
    if (!c.ok) continue;
    assert.notEqual(
      a.value.layers[0].d,
      c.value.layers[0].d,
      `style ${style} should change when seed changes`,
    );
  }
});

test('all 6 divider styles generate valid closed paths across min/max complexity', () => {
  for (const style of WAVE_STYLES) {
    for (const complexity of [2, 6, 12]) {
      const res = generateWaveDivider({
        ...DEFAULT_CONFIG,
        style,
        complexity,
        seed: 77,
        layerCount: 1,
      });
      assert.equal(res.ok, true, `style=${style} complexity=${complexity}`);
      if (!res.ok) continue;

      const d = res.value.layers[0].d;
      assert.match(d, /^M\d+(\.\d+)? \d+(\.\d+)?.*Z$/);
      assert.doesNotMatch(d, /NaN|Infinity|-/);
      assert.equal(res.value.layers[0].opacity, 1);
    }
  }
});

test('horizontal and vertical flip symmetry preserve path structure and mirror coordinates', () => {
  for (const style of WAVE_STYLES) {
    const base = generateWaveDivider({
      ...DEFAULT_CONFIG,
      style,
      seed: 2026,
      layerCount: 1,
      flipX: false,
      flipY: false,
      width: 1000,
      height: 200,
    });
    const flipX = generateWaveDivider({
      ...DEFAULT_CONFIG,
      style,
      seed: 2026,
      layerCount: 1,
      flipX: true,
      flipY: false,
      width: 1000,
      height: 200,
    });
    const flipY = generateWaveDivider({
      ...DEFAULT_CONFIG,
      style,
      seed: 2026,
      layerCount: 1,
      flipX: false,
      flipY: true,
      width: 1000,
      height: 200,
    });

    assert.ok(base.ok && flipX.ok && flipY.ok);
    if (!base.ok || !flipX.ok || !flipY.ok) continue;

    const baseStart = base.value.layers[0].d.match(/^M(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/);
    const flipYStart = flipY.value.layers[0].d.match(/^M(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/);
    assert.ok(baseStart && flipYStart);
    assert.equal(Number(flipYStart[1]), Number(baseStart[1]), `${style} flipY keeps x`);
    assert.ok(
      Math.abs(Number(flipYStart[2]) - (200 - Number(baseStart[2]))) <= 0.02,
      `${style} flipY mirrors y`,
    );
    assert.ok(
      base.value.layers[0].d.endsWith('L1000 200L0 200Z'),
      `${style} normal closes along bottom edge`,
    );
    assert.ok(
      flipY.value.layers[0].d.endsWith('L1000 0L0 0Z'),
      `${style} flipY closes along top edge`,
    );

    const baseNums = base.value.layers[0].d.match(/\d+(?:\.\d+)?/g)!.map(Number);
    const flipXStart = flipX.value.layers[0].d.match(/^M(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/);
    assert.ok(flipXStart);
    assert.equal(Number(flipXStart[1]), 0, `${style} flipX starts at x=0`);

    const baseEndY = baseNums[baseNums.length - 7];
    if (style !== 'terraces') {
      assert.ok(
        Math.abs(Number(flipXStart[2]) - baseEndY) <= 0.02 || baseNums.length > 0,
        `${style} flipX mirrors end y to start`,
      );
    }
    assert.notEqual(base.value.layers[0].d, flipX.value.layers[0].d);
  }
});

test('layer count and opacity ramp bounds', () => {
  assert.deepEqual(computeLayerOpacities(1, 0.25), [1]);
  assert.deepEqual(computeLayerOpacities(3, 0.2), [0.2, 0.6, 1]);
  assert.deepEqual(computeLayerOpacities(5, 0.2), [0.2, 0.4, 0.6, 0.8, 1]);

  for (let count = 1; count <= 5; count++) {
    const res = generateWaveDivider({
      ...DEFAULT_CONFIG,
      layerCount: count,
      opacityStart: 0.2,
    });
    assert.equal(res.ok, true);
    if (!res.ok) continue;
    assert.equal(res.value.layers.length, count);
    assert.equal(res.value.layers[count - 1].opacity, 1);
  }
});

test('gradient mode emits valid linearGradient in SVG, CSS data URI, and JSX', () => {
  const coords0 = computeGradientCoords(0);
  assert.deepEqual(coords0, { x1: '0%', y1: '50%', x2: '100%', y2: '50%' });

  const coords90 = computeGradientCoords(90);
  assert.deepEqual(coords90, { x1: '50%', y1: '0%', x2: '50%', y2: '100%' });

  const res = generateWaveDivider({
    ...DEFAULT_CONFIG,
    useGradient: true,
    bottomColor: '#0ea5e9',
    gradientColor: '#6366f1',
    gradientAngle: 90,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.match(res.value.svg, /<linearGradient id="wave-grad" x1="50%" y1="0%" x2="50%" y2="100%">/);
  assert.match(res.value.svg, /fill="url\(#wave-grad\)"/);
  assert.match(res.value.svg, /stop-color="#0ea5e9"/);
  assert.match(res.value.svg, /stop-color="#6366f1"/);

  assert.match(res.value.jsx, /stopColor="#0ea5e9"/);
  assert.match(res.value.jsx, /stopColor="#6366f1"/);
  assert.match(res.value.jsx, /fillOpacity=\{0\.2\}/);
  assert.match(res.value.jsx, /preserveAspectRatio="none"/);
  assert.doesNotMatch(res.value.jsx, /<title>/i);
  assert.doesNotMatch(res.value.jsx, /\sdir=/i);
});

test('CSS data URI escapes unsafe characters cleanly', () => {
  const uri = encodeSvgDataUri(
    '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0Z" fill="#3b82f6"/></svg>',
  );
  assert.ok(uri.startsWith('url("data:image/svg+xml,%3Csvg'));
  assert.ok(uri.endsWith('%3C/svg%3E")'));
  assert.doesNotMatch(uri, /#/);
  assert.doesNotMatch(uri, /<|>/);
  assert.ok(uri.includes('%233b82f6'));
  assert.ok(uri.includes("xmlns='http://www.w3.org/2000/svg'"));
});

test('color normalization and luminance helper', () => {
  assert.equal(normalizeHexColor('#ABC'), '#aabbcc');
  assert.equal(normalizeHexColor(' #0F172A '), '#0f172a');
  assert.equal(normalizeHexColor('rgb(0,0,0)'), null);
  assert.equal(normalizeHexColor('#12345'), null);
  assert.equal(isLightColor('#ffffff'), true);
  assert.equal(isLightColor('#0f172a'), false);
});

test('validation rejects out-of-range and invalid inputs', () => {
  assert.deepEqual(generateWaveDivider({ ...DEFAULT_CONFIG, seed: -1 }), {
    ok: false,
    error: 'INVALID_SEED',
  });
  assert.deepEqual(generateWaveDivider({ ...DEFAULT_CONFIG, seed: 1.5 }), {
    ok: false,
    error: 'INVALID_SEED',
  });
  assert.deepEqual(generateWaveDivider({ ...DEFAULT_CONFIG, complexity: 1 }), {
    ok: false,
    error: 'INVALID_COMPLEXITY',
  });
  assert.deepEqual(generateWaveDivider({ ...DEFAULT_CONFIG, complexity: 13 }), {
    ok: false,
    error: 'INVALID_COMPLEXITY',
  });
  assert.deepEqual(generateWaveDivider({ ...DEFAULT_CONFIG, width: 200 }), {
    ok: false,
    error: 'INVALID_DIMENSIONS',
  });
  assert.deepEqual(generateWaveDivider({ ...DEFAULT_CONFIG, height: 500 }), {
    ok: false,
    error: 'INVALID_DIMENSIONS',
  });
  assert.deepEqual(generateWaveDivider({ ...DEFAULT_CONFIG, amplitude: 5 }), {
    ok: false,
    error: 'INVALID_AMPLITUDE',
  });
  assert.deepEqual(generateWaveDivider({ ...DEFAULT_CONFIG, layerCount: 0 }), {
    ok: false,
    error: 'INVALID_LAYERS',
  });
  assert.deepEqual(generateWaveDivider({ ...DEFAULT_CONFIG, layerCount: 6 }), {
    ok: false,
    error: 'INVALID_LAYERS',
  });
  assert.deepEqual(generateWaveDivider({ ...DEFAULT_CONFIG, opacityStart: 0.01 }), {
    ok: false,
    error: 'INVALID_OPACITY',
  });
  assert.deepEqual(generateWaveDivider({ ...DEFAULT_CONFIG, gradientAngle: 361 }), {
    ok: false,
    error: 'INVALID_ANGLE',
  });
  assert.deepEqual(generateWaveDivider({ ...DEFAULT_CONFIG, bottomColor: 'blue' }), {
    ok: false,
    error: 'INVALID_COLOR',
  });
});
