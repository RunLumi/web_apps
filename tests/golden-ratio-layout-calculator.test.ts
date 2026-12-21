import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SCALE_INPUT,
  PHI,
  RATIO_PRESETS,
  SILVER_RATIO,
  applyRoundingPx,
  buildGoldenSpiralGeometry,
  calculateLayoutSplits,
  exportTokens,
  fromPx,
  generateModularScale,
  idealMajorSplitPct,
  resolveRatio,
  toPx,
  validateLayoutInput,
  validateScaleInput,
} from '../src/apps/golden-ratio-layout-calculator/goldenRatio.ts';

function parseArcEndpoints(arcPath: string): { start: [number, number]; end: [number, number] } {
  const mMatch = /M\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/.exec(arcPath);
  const aMatch = /A\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+0\s+0\s+[01]\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/.exec(arcPath);
  assert.ok(mMatch && aMatch, `Invalid arc path: ${arcPath}`);
  return {
    start: [Number(mMatch[1]), Number(mMatch[2])],
    end: [Number(aMatch[3]), Number(aMatch[4])],
  };
}

test('constants and ratio presets resolve accurately', () => {
  assert.ok(Math.abs(PHI - 1.618033988749895) < 1e-12);
  assert.ok(Math.abs(SILVER_RATIO - 2.414213562373095) < 1e-12);
  assert.equal(RATIO_PRESETS.length, 9);
  assert.ok(Math.abs(resolveRatio('golden', 1.4) - PHI) < 1e-12);
  assert.equal(resolveRatio('perfect-fifth', 1.4), 1.5);
  assert.equal(resolveRatio('major-third', 1.4), 1.25);
  assert.equal(resolveRatio('custom', 1.375), 1.375);
});

test('worked example: Golden Ratio 16px modular scale matches exact numbers', () => {
  const scale = generateModularScale({
    ...DEFAULT_SCALE_INPUT,
    ratioId: 'golden',
    baseValue: 16,
    unit: 'px',
    rootPx: 16,
    rounding: 'exact',
    stepsDown: 2,
    stepsUp: 6,
  });

  assert.equal(scale.length, 9);
  const byStep = new Map(scale.map((s) => [s.step, s]));

  const caption = byStep.get(-1);
  const body = byStep.get(0);
  const lead = byStep.get(1);
  const h4 = byStep.get(2);
  assert.ok(caption && body && lead && h4);

  assert.equal(caption.role, 'caption');
  assert.ok(Math.abs(caption.px - 9.8885) < 0.01);
  assert.ok(Math.abs(caption.rem - 0.618) < 0.001);

  assert.equal(body.role, 'body');
  assert.equal(body.px, 16);
  assert.equal(body.rem, 1);

  assert.equal(lead.role, 'lead');
  assert.ok(Math.abs(lead.px - 25.8885) < 0.01);
  assert.ok(Math.abs(lead.rem - 1.618) < 0.001);

  assert.equal(h4.role, 'h4');
  assert.ok(Math.abs(h4.px - 41.8885) < 0.01);
  assert.ok(Math.abs(h4.rem - 2.618) < 0.001);
});

test('unit conversion and rounding modes behave accurately', () => {
  assert.equal(toPx(1.5, 'rem', 16), 24);
  assert.equal(fromPx(24, 'rem', 16), 1.5);
  assert.ok(Math.abs(toPx(12, 'pt', 16) - 16) < 1e-9);
  assert.ok(Math.abs(fromPx(16, 'pt', 16) - 12) < 1e-9);

  assert.equal(applyRoundingPx(25.8885, 'exact'), 25.8885);
  assert.equal(applyRoundingPx(25.8885, 'half'), 26);
  assert.equal(applyRoundingPx(25.24, 'half'), 25);
  assert.equal(applyRoundingPx(25.3, 'half'), 25.5);
  assert.equal(applyRoundingPx(25.8885, 'integer'), 26);
  assert.equal(applyRoundingPx(25.8885, 'grid4'), 24);
  assert.equal(applyRoundingPx(26.1, 'grid4'), 28);
  assert.equal(applyRoundingPx(25.8885, 'grid8'), 24);
  assert.equal(applyRoundingPx(29, 'grid8'), 32);
  assert.equal(applyRoundingPx(0.1, 'grid8'), 8);
});

test('golden spiral geometry produces continuous quarter-circle arcs across all orientations', () => {
  for (const orientation of ['horizontal', 'vertical', 'mirror'] as const) {
    const geo = buildGoldenSpiralGeometry(8, orientation, 400);
    assert.equal(geo.boxes.length, 8);
    assert.equal(geo.orientation, orientation);

    for (let i = 1; i < geo.boxes.length; i += 1) {
      const prev = parseArcEndpoints(geo.boxes[i - 1].arcPath);
      const curr = parseArcEndpoints(geo.boxes[i].arcPath);
      const dx = Math.abs(prev.end[0] - curr.start[0]);
      const dy = Math.abs(prev.end[1] - curr.start[1]);
      assert.ok(dx < 0.05 && dy < 0.05, `${orientation} discontinuity at box ${i + 1}: (${prev.end}) vs (${curr.start})`);
    }

    const totalPct = geo.boxes.reduce((sum, b) => sum + b.pctOfTotal, 0);
    assert.ok(totalPct > 99.5 && totalPct <= 100.05, `Expected area sum ~100%, got ${totalPct}`);
  }
});

test('spiral depth clamps cleanly to bounds 1..9', () => {
  assert.equal(buildGoldenSpiralGeometry(0, 'horizontal').boxes.length, 1);
  assert.equal(buildGoldenSpiralGeometry(15, 'horizontal').boxes.length, 9);
});

test('worked example: 1440px 2-column golden split and 3-column nested split', () => {
  const twoCol = calculateLayoutSplits(
    {
      containerWidth: 1440,
      gutterPx: 24,
      columns: 'two',
      majorSplitPct: idealMajorSplitPct(PHI),
      ratio: PHI,
      rounding: 'exact',
    },
    16,
    16,
  );
  assert.equal(twoCol.innerWidthPx, 1416);
  assert.equal(twoCol.columns.length, 2);
  assert.equal(twoCol.columns[0].widthPx, 875);
  assert.equal(twoCol.columns[1].widthPx, 541);
  assert.equal(twoCol.columns[0].widthPx + twoCol.gutterTotalPx + twoCol.columns[1].widthPx, 1440);

  const threeCol = calculateLayoutSplits(
    {
      containerWidth: 1440,
      gutterPx: 24,
      columns: 'three',
      majorSplitPct: idealMajorSplitPct(PHI),
      ratio: PHI,
      rounding: 'exact',
    },
    16,
    16,
  );
  assert.equal(threeCol.gutterTotalPx, 48);
  assert.equal(threeCol.innerWidthPx, 1392);
  assert.equal(threeCol.columns.length, 3);
  const sumWidths = threeCol.columns.reduce((acc, c) => acc + c.widthPx, 0);
  assert.equal(sumWidths + threeCol.gutterTotalPx, 1440);
  assert.ok(threeCol.columns[0].widthPx > threeCol.columns[1].widthPx);
  assert.ok(threeCol.columns[1].widthPx > threeCol.columns[2].widthPx);
  assert.equal(threeCol.paddingRhythm.length, 5);
});

test('token exporters emit valid CSS, Tailwind v4, and JSON', () => {
  const scale = generateModularScale(DEFAULT_SCALE_INPUT);
  const layout = calculateLayoutSplits(
    {
      containerWidth: 1440,
      gutterPx: 24,
      columns: 'two',
      majorSplitPct: idealMajorSplitPct(PHI),
      ratio: PHI,
      rounding: 'exact',
    },
    16,
    16,
  );

  const css = exportTokens('css', scale, DEFAULT_SCALE_INPUT, layout);
  assert.match(css, /^:root \{/);
  assert.match(css, /--ratio-step-0: 16px;/);
  assert.match(css, /--layout-main:/);

  const tw = exportTokens('tailwind', scale, DEFAULT_SCALE_INPUT, layout);
  assert.match(tw, /^@theme \{/);
  assert.match(tw, /--text-scale-0: 1rem;/);
  assert.match(tw, /--aspect-harmonic:/);

  const jsonRaw = exportTokens('json', scale, DEFAULT_SCALE_INPUT, layout);
  const parsed = JSON.parse(jsonRaw);
  assert.equal(parsed.$meta.ratioPreset, 'golden');
  assert.equal(parsed.scale['step-0'].px, 16);
  assert.equal(parsed.layout.containerWidth, '1440px');
  assert.equal(parsed.layout.columns[0].widthPx, 875);
});

test('validation catches out-of-bounds and non-finite inputs', () => {
  assert.deepEqual(validateScaleInput(DEFAULT_SCALE_INPUT), []);
  assert.deepEqual(validateLayoutInput(1440, 24, 61.8), []);

  const badScale = validateScaleInput({
    ...DEFAULT_SCALE_INPUT,
    ratioId: 'custom',
    customRatio: 3.2,
    baseValue: 0,
    rootPx: 4,
    stepsDown: 5,
    stepsUp: 12,
  });
  assert.ok(badScale.includes('errBaseInvalid'));
  assert.ok(badScale.includes('errRootInvalid'));
  assert.ok(badScale.includes('errRatioInvalid'));
  assert.ok(badScale.includes('errStepsInvalid'));

  const badRem = validateScaleInput({
    ...DEFAULT_SCALE_INPUT,
    unit: 'rem',
    baseValue: 20,
  });
  assert.ok(badRem.includes('errBaseInvalid'));

  const badLayout = validateLayoutInput(200, 120, 95);
  assert.ok(badLayout.includes('errContainerInvalid'));
  assert.ok(badLayout.includes('errGutterInvalid'));
  assert.ok(badLayout.includes('errSplitInvalid'));
});
