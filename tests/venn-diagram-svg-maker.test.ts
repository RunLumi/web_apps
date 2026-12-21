import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PALETTE_IDS,
  PRESET_IDS,
  PRESET_SEEDS,
  SVG_HEIGHT,
  SVG_WIDTH,
  applyPreset,
  buildVennSvg,
  circleIntersectionArea,
  computeProportional2SetCircles,
  computeSetMetrics,
  computeVennScene,
  escapeXml,
  formatCompactNumber,
  slugifyFilename,
  solveCircleDistance,
  validateConfig,
  type PresetCopy,
  type VennConfig,
} from '../src/apps/venn-diagram-svg-maker/venn.ts';

const SAMPLE_COPY: PresetCopy = {
  title: 'Overlap Study',
  subtitle: 'Sample subtitle',
  setTitles: { a: 'Alpha', b: 'Beta', c: 'Gamma' },
  notes: {
    a: 'Item A1\nItem A2',
    b: 'Item B1',
    c: 'Item C1',
    ab: 'Shared AB',
    ac: 'Shared AC',
    bc: 'Shared BC',
    abc: 'Core ABC',
  },
};

function makeConfig(overrides: Partial<VennConfig> = {}): VennConfig {
  const base = applyPreset(PRESET_SEEDS['user-overlap'], SAMPLE_COPY);
  return { ...base, ...overrides };
}

test('circleIntersectionArea handles disjoint, tangent, nested, and identical circles', () => {
  assert.equal(circleIntersectionArea(10, 10, 25), 0);
  assert.equal(circleIntersectionArea(10, 10, 20), 0);
  const fullSmall = Math.PI * 5 * 5;
  assert.ok(Math.abs(circleIntersectionArea(10, 5, 5) - fullSmall) < 1e-9);
  assert.ok(Math.abs(circleIntersectionArea(10, 5, 0) - fullSmall) < 1e-9);
  const fullSame = Math.PI * 10 * 10;
  assert.ok(Math.abs(circleIntersectionArea(10, 10, 0) - fullSame) < 1e-9);
  // Half-overlap symmetry check: two unit circles at d=1 have area 2*pi/3 - sqrt(3)/2
  const expected = (2 * Math.PI) / 3 - Math.sqrt(3) / 2;
  assert.ok(Math.abs(circleIntersectionArea(1, 1, 1) - expected) < 1e-10);
});

test('solveCircleDistance round-trips overlap areas with high precision', () => {
  const cases = [
    { r1: 10, r2: 10, frac: 0.1 },
    { r1: 10, r2: 10, frac: 0.5 },
    { r1: 12, r2: 7, frac: 0.3 },
    { r1: 12, r2: 7, frac: 0.92 },
  ];
  for (const { r1, r2, frac } of cases) {
    const target = Math.PI * Math.min(r1, r2) ** 2 * frac;
    const d = solveCircleDistance(r1, r2, target);
    const achieved = circleIntersectionArea(r1, r2, d);
    assert.ok(Math.abs(achieved - target) < 1e-9, `Expected ${target}, got ${achieved}`);
  }
  assert.equal(solveCircleDistance(10, 8, 0), 18);
  assert.equal(solveCircleDistance(10, 8, Math.PI * 64), 2);
});

test('worked example: User Overlap Metrics (420, 180, 300) matches exact math', () => {
  const cfg = makeConfig();
  const m = computeSetMetrics(cfg);
  assert.equal(m.sizeA, 600);
  assert.equal(m.sizeB, 480);
  assert.equal(m.union, 900);
  assert.equal(m.exclusiveTotal, 720);
  assert.equal(m.sharedTotal, 180);
  assert.ok(Math.abs(m.jaccardAB - 0.2) < 1e-12);
  assert.ok(Math.abs(m.exclusiveRatio - 0.8) < 1e-12);
  assert.ok(Math.abs(m.sharedRatio - 0.2) < 1e-12);
  assert.ok(Math.abs(m.overlapCoeffAB - 0.375) < 1e-12);
  assert.ok(m.proportionalError < 1e-6);

  const prop = computeProportional2SetCircles(420, 300, 180, {
    cx: SVG_WIDTH / 2,
    cy: 320,
    maxWidth: 600,
    maxHeight: 340,
  });
  const expectedRadiusRatio = Math.sqrt(480 / 600);
  assert.ok(Math.abs(prop.br / prop.ar - expectedRadiusRatio) < 1e-9);
  assert.ok(prop.proportionalError < 1e-9);
});

test('proportional 2-set solver handles zero, degenerate, disjoint, and nested sets', () => {
  const box = { cx: 400, cy: 320, maxWidth: 600, maxHeight: 320 };

  const zero = computeProportional2SetCircles(0, 0, 0, box);
  assert.equal(zero.isZeroData, true);
  assert.ok(zero.ar > 0 && zero.br > 0);

  const onlyA = computeProportional2SetCircles(100, 0, 0, box);
  assert.equal(onlyA.isDegenerate, true);
  assert.ok(onlyA.ar > 0);
  assert.equal(onlyA.br, 0);

  const disjoint = computeProportional2SetCircles(50, 50, 0, box);
  assert.equal(disjoint.isDisjoint, true);
  assert.ok(disjoint.distance > disjoint.ar + disjoint.br);
  assert.ok(disjoint.proportionalError < 1e-9);

  const nested = computeProportional2SetCircles(120, 0, 40, box);
  assert.equal(nested.isNested, true);
  assert.ok(nested.proportionalError < 1e-9);
  assert.ok(Math.abs(nested.distance - Math.abs(nested.ar - nested.br)) < 1e-6);
});

test('symmetric 3-set region anchors satisfy exact set membership', () => {
  const cfg = applyPreset(PRESET_SEEDS['ikigai-product'], SAMPLE_COPY);
  const scene = computeVennScene(cfg);
  assert.equal(scene.circles.length, 3);
  assert.equal(scene.regions.length, 7);

  const inCircle = (x: number, y: number, id: 'a' | 'b' | 'c'): boolean => {
    const c = scene.circles.find((item) => item.id === id)!;
    return Math.hypot(x - c.cx, y - c.cy) < c.r;
  };

  for (const region of scene.regions) {
    const a = inCircle(region.anchorX, region.anchorY, 'a');
    const b = inCircle(region.anchorX, region.anchorY, 'b');
    const c = inCircle(region.anchorX, region.anchorY, 'c');
    assert.equal(a, region.id.includes('a'), `region ${region.id} membership in A`);
    assert.equal(b, region.id.includes('b'), `region ${region.id} membership in B`);
    assert.equal(c, region.id.includes('c'), `region ${region.id} membership in C`);
  }
});

test('3-set metrics compute pairwise and 3-way Jaccard correctly', () => {
  const cfg = applyPreset(PRESET_SEEDS['ikigai-product'], SAMPLE_COPY);
  // counts: a=18, b=14, c=16, ab=10, ac=12, bc=8, abc=6
  const m = computeSetMetrics(cfg);
  assert.equal(m.sizeA, 18 + 10 + 12 + 6);
  assert.equal(m.sizeB, 14 + 10 + 8 + 6);
  assert.equal(m.sizeC, 16 + 12 + 8 + 6);
  assert.equal(m.union, 18 + 14 + 16 + 10 + 12 + 8 + 6);
  assert.equal(m.exclusiveTotal, 48);
  assert.equal(m.sharedTotal, 36);
  // A ∩ B = ab + abc = 16, A ∪ B = 46 + 38 - 16 = 68
  assert.ok(Math.abs(m.jaccardAB - 16 / 68) < 1e-12);
  // 3-way overlap = 6 / 84
  assert.ok(Math.abs(m.jaccardAll - 6 / 84) < 1e-12);
});

test('buildVennSvg escapes XML and omits forbidden title/dir attributes', () => {
  const cfg = makeConfig({
    title: 'A < B & "C" \'D\'',
    subtitle: 'Check <script> & entities',
    labelPlacement: 'outside',
  });
  const svg = buildVennSvg(cfg, { ariaLabel: 'Test & Preview' });
  assert.ok(svg.startsWith(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_WIDTH} ${SVG_HEIGHT}"`));
  assert.ok(svg.endsWith('</svg>'));
  assert.ok(!svg.includes('<title>'), 'SVG must not include <title>');
  assert.ok(!svg.includes(' dir='), 'SVG must not include dir=');
  assert.ok(svg.includes('A &lt; B &amp; &quot;C&quot; &apos;D&apos;'));
  assert.ok(svg.includes('&lt;script&gt;'));
  assert.ok(svg.includes('<line '), 'outside callout mode must include leader lines');
  assert.ok(svg.includes('font-variant-numeric: tabular-nums;'), 'counts must use tabular-nums');
});

test('escapeXml, formatCompactNumber, and slugifyFilename behave cleanly', () => {
  assert.equal(escapeXml('<a&"b\'>'), '&lt;a&amp;&quot;b&apos;&gt;');
  assert.equal(formatCompactNumber(950), '950');
  assert.equal(formatCompactNumber(12_500), '12.5k');
  assert.equal(formatCompactNumber(2_000_000), '2M');
  assert.equal(slugifyFilename('Điểm giao sản phẩm!'), 'diem-giao-san-pham');
  assert.equal(slugifyFilename('   '), 'venn-diagram');
});

test('validateConfig catches out-of-bounds title, subtitle, set titles, counts, opacity, and strokeWidth', () => {
  const invalid = makeConfig({
    title: 'x'.repeat(81),
    subtitle: 'y'.repeat(121),
    setTitles: { a: 'z'.repeat(41), b: 'OK', c: 'OK' },
    counts: { a: -5, b: Number.NaN, c: 0, ab: 10, ac: 0, bc: 0, abc: 0 },
    opacity: 0.99,
    strokeWidth: 10,
  });
  const issues = validateConfig(invalid);
  assert.ok(issues.some((i) => i.field === 'title' && i.code === 'tooLong'));
  assert.ok(issues.some((i) => i.field === 'subtitle' && i.code === 'tooLong'));
  assert.ok(issues.some((i) => i.field === 'setTitle' && i.target === 'a'));
  assert.ok(issues.some((i) => i.field === 'count' && i.target === 'a' && i.code === 'outOfRange'));
  assert.ok(issues.some((i) => i.field === 'count' && i.target === 'b' && i.code === 'invalidNumber'));
  assert.ok(issues.some((i) => i.field === 'opacity'));
  assert.ok(issues.some((i) => i.field === 'strokeWidth'));
});

test('all palettes and presets generate valid SVG without errors', () => {
  for (const presetId of PRESET_IDS) {
    for (const palette of PALETTE_IDS) {
      const cfg = {
        ...applyPreset(PRESET_SEEDS[presetId], SAMPLE_COPY),
        palette,
      };
      assert.deepEqual(validateConfig(cfg), []);
      const svg = buildVennSvg(cfg);
      assert.ok(svg.includes('<circle '));
      assert.ok(svg.endsWith('</svg>'));
    }
  }
});
