import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_INPUT,
  PRESETS,
  buildLevainSchedule,
  calculateSourdough,
  formatBlendSum,
  formatRecipeSummary,
} from '../src/apps/sourdough-calculator/sourdough.ts';

function assertClose(actual: number, expected: number, epsilon = 1e-6, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    msg ?? `Expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

test('default worked example: 500 g flour, 75% hydration, 20% levain @ 100%, 2% salt', () => {
  const res = calculateSourdough(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const r = res.value;
  assert.equal(r.loaves, 1);
  assertClose(r.totalFlour, 500);
  assertClose(r.mainFlour, 450);
  assertClose(r.flourMix.breadFlourGrams, 450);
  assertClose(r.flourMix.wholeWheatGrams, 0);
  assertClose(r.flourMix.ryeGrams, 0);
  assertClose(r.starterFlour, 50);
  assertClose(r.starterWater, 50);
  assertClose(r.levainWeight, 100);
  assertClose(r.totalWater, 375);
  assertClose(r.waterToAdd, 325);
  assertClose(r.salt, 10);
  assertClose(r.totalDoughWeight, 885);
  assertClose(r.doughWeightPerLoaf, 885);
  assertClose(r.trueHydrationPct, 75.0);
  assert.equal(r.starterWaterExceedsTarget, false);
  assertClose(r.bakersPercentages.waterToAdd, 65.0);
  assertClose(r.bakersPercentages.starterWater, 10.0);
  assertClose(r.bakersPercentages.totalWater, 75.0);
  assertClose(r.bakersPercentages.mainFlour, 90.0);
  assertClose(r.bakersPercentages.starterFlour, 10.0);
  assertClose(r.bakersPercentages.totalFlour, 100.0);
  assertClose(r.bakersPercentages.levain, 20.0);
  assertClose(r.bakersPercentages.salt, 2.0);
  assertClose(r.bakersPercentages.totalDough, 177.0);
});

test('stiff starter (50% hydration) preserves exact 75% true hydration and 885 g total', () => {
  const res = calculateSourdough({
    ...DEFAULT_INPUT,
    starterHydrationPct: 50,
  });
  if (!res.ok) assert.fail(res.error);

  const r = res.value;
  assertClose(r.levainWeight, 100);
  assertClose(r.starterFlour, 100 / 1.5);
  assertClose(r.starterWater, 100 / 3);
  assertClose(r.mainFlour, 500 - 100 / 1.5);
  assertClose(r.waterToAdd, 375 - 100 / 3);
  assertClose(r.totalFlour, 500);
  assertClose(r.totalWater, 375);
  assertClose(r.totalDoughWeight, 885);
  assertClose(r.trueHydrationPct, 75.0);
  assert.equal(r.starterWaterExceedsTarget, false);
});

test('by-dough-weight mode: 2 loaves x 900 g = 1800 g exact', () => {
  const res = calculateSourdough({
    ...DEFAULT_INPUT,
    mode: 'by-dough-weight',
    loaves: 2,
    targetDoughPerLoaf: 900,
    hydrationPct: 75,
    inoculationPct: 20,
    starterHydrationPct: 100,
    saltPct: 2,
  });
  if (!res.ok) assert.fail(res.error);

  const r = res.value;
  const expectedFlour = 1800 / 1.77;
  assert.equal(r.loaves, 2);
  assertClose(r.totalDoughWeight, 1800);
  assertClose(r.doughWeightPerLoaf, 900);
  assertClose(r.totalFlour, expectedFlour);
  assertClose(r.totalWater, expectedFlour * 0.75);
  assertClose(r.levainWeight, expectedFlour * 0.2);
  assertClose(r.salt, expectedFlour * 0.02);
  assertClose(
    r.mainFlour + r.waterToAdd + r.levainWeight + r.salt,
    1800,
    1e-6,
    'mixing ingredients must sum to 1800 g',
  );
  assertClose(r.trueHydrationPct, 75.0);
});

test('flour blend splits main added flour accurately', () => {
  const res = calculateSourdough({
    ...DEFAULT_INPUT,
    flourBlend: { breadFlourPct: 70, wholeWheatPct: 10, ryePct: 20 },
  });
  if (!res.ok) assert.fail(res.error);

  const r = res.value;
  assertClose(r.mainFlour, 450);
  assertClose(r.flourMix.breadFlourGrams, 315);
  assertClose(r.flourMix.wholeWheatGrams, 45);
  assertClose(r.flourMix.ryeGrams, 90);
  assertClose(
    r.flourMix.breadFlourGrams + r.flourMix.wholeWheatGrams + r.flourMix.ryeGrams,
    r.mainFlour,
  );
});

test('flour blend sum validation rejects totals not equal to 100%', () => {
  const over = calculateSourdough({
    ...DEFAULT_INPUT,
    flourBlend: { breadFlourPct: 80, wholeWheatPct: 15, ryePct: 10 },
  });
  assert.equal(over.ok, false);
  if (!over.ok) {
    assert.equal(over.error, 'blend_sum');
    assert.equal(over.blendSum, 105);
  }

  const under = calculateSourdough({
    ...DEFAULT_INPUT,
    flourBlend: { breadFlourPct: 80, wholeWheatPct: 10, ryePct: 0 },
  });
  assert.equal(under.ok, false);
  if (!under.ok) {
    assert.equal(under.error, 'blend_sum');
    assert.equal(under.blendSum, 90);
  }
});

test('impossible low-hydration warning when starter water exceeds target hydration', () => {
  // 80% inoculation @ 100% hydration contributes 40% water relative to total flour,
  // exceeding target hydration of 35%.
  const res = calculateSourdough({
    ...DEFAULT_INPUT,
    hydrationPct: 35,
    inoculationPct: 80,
    starterHydrationPct: 100,
  });
  if (!res.ok) assert.fail(res.error);

  const r = res.value;
  assert.equal(r.starterWaterExceedsTarget, true);
  assertClose(r.starterWater, 200);
  assert.equal(r.waterToAdd, 0);
  assertClose(r.totalWater, 200);
  assertClose(r.trueHydrationPct, 40);
  assertClose(r.totalDoughWeight, 710); // 300 g added flour + 400 g levain + 10 g salt
  assertClose(r.excessWaterFromStarter, 25);
  assertClose(r.minAchievableHydrationPct, 40);
});

test('by-dough-weight mode still hits the dough weight when no water can be added', () => {
  const res = calculateSourdough({
    ...DEFAULT_INPUT,
    mode: 'by-dough-weight',
    targetDoughPerLoaf: 710,
    hydrationPct: 35,
    inoculationPct: 80,
  });
  if (!res.ok) assert.fail(res.error);

  const r = res.value;
  assert.equal(r.starterWaterExceedsTarget, true);
  assert.equal(r.waterToAdd, 0);
  assertClose(r.totalDoughWeight, 710);
  assertClose(r.totalFlour, 500);
  assertClose(r.mainFlour + r.levainWeight + r.salt, 710);
  assertClose(r.trueHydrationPct, 40);
  assertClose(r.excessWaterFromStarter, 25);
});

test('levain build ratios for liquid (100%) and stiff (50%) starters', () => {
  const build122 = buildLevainSchedule(100, 100, '1:2:2');
  assertClose(build122.seedGrams, 20);
  assertClose(build122.flourGrams, 40);
  assertClose(build122.waterGrams, 40);
  assertClose(build122.totalGrams, 100);

  const build133 = buildLevainSchedule(140, 100, '1:3:3');
  assertClose(build133.seedGrams, 20);
  assertClose(build133.flourGrams, 60);
  assertClose(build133.waterGrams, 60);

  const buildStiff = buildLevainSchedule(100, 50, '1:2:2');
  assertClose(buildStiff.seedParts, 1);
  assertClose(buildStiff.flourParts, 2);
  assertClose(buildStiff.waterParts, 1);
  assertClose(buildStiff.seedGrams, 25);
  assertClose(buildStiff.flourGrams, 50);
  assertClose(buildStiff.waterGrams, 25);
  assertClose(buildStiff.waterGrams / buildStiff.flourGrams, 0.5);
});

test('validation rejects invalid loaves, weights, percentages, and blend values', () => {
  const invalidCases: Array<[Partial<typeof DEFAULT_INPUT>, string]> = [
    [{ loaves: 0 }, 'invalid_loaves'],
    [{ loaves: 1.5 }, 'invalid_loaves'],
    [{ loaves: 51 }, 'invalid_loaves'],
    [{ totalFlourPerLoaf: 20 }, 'invalid_flour'],
    [{ mode: 'by-dough-weight', targetDoughPerLoaf: Number.NaN }, 'invalid_dough_weight'],
    [{ hydrationPct: 20 }, 'invalid_hydration'],
    [{ hydrationPct: 160 }, 'invalid_hydration'],
    [{ inoculationPct: 0 }, 'invalid_inoculation'],
    [{ starterHydrationPct: 10 }, 'invalid_starter_hydration'],
    [{ saltPct: 12 }, 'invalid_salt'],
    [{ flourBlend: { breadFlourPct: -5, wholeWheatPct: 105, ryePct: 0 } }, 'invalid_blend_value'],
  ];

  for (const [override, expectedError] of invalidCases) {
    const res = calculateSourdough({ ...DEFAULT_INPUT, ...override });
    assert.equal(res.ok, false, `Expected error ${expectedError} for ${JSON.stringify(override)}`);
    if (!res.ok) assert.equal(res.error, expectedError);
  }
});

test('all presets compute valid recipes matching their target hydration', () => {
  assert.equal(PRESETS.length, 5);
  for (const preset of PRESETS) {
    const res = calculateSourdough({
      ...DEFAULT_INPUT,
      hydrationPct: preset.hydrationPct,
      inoculationPct: preset.inoculationPct,
      starterHydrationPct: preset.starterHydrationPct,
      saltPct: preset.saltPct,
      flourBlend: preset.flourBlend,
    });
    if (!res.ok) assert.fail(`Preset ${preset.id} failed: ${res.error}`);
    assertClose(res.value.trueHydrationPct, preset.hydrationPct);
    assert.equal(res.value.starterWaterExceedsTarget, false);
  }
});

test('formatRecipeSummary includes key weights and levain build', () => {
  const res = calculateSourdough(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const summary = formatRecipeSummary(
    res.value,
    {
      title: 'Sourdough Recipe',
      totalDough: 'Total dough weight',
      trueHydration: 'True hydration',
      breadFlour: 'Bread flour (added)',
      wholeWheat: 'Whole wheat flour (added)',
      ryeFlour: 'Rye flour (added)',
      waterToAdd: 'Water to add',
      levain: 'Levain / starter',
      salt: 'Salt',
      levainBuildTitle: 'Levain build helper',
      seedStarter: 'Seed starter',
      buildFlour: 'Fresh flour',
      buildWater: 'Water',
      loavesSuffix: 'loaf',
      unitG: 'g',
    },
    (n, d = 1) => n.toFixed(d).replace(/\.0$/, ''),
  );

  assert.match(summary, /885 g/);
  assert.match(summary, /75%/);
  assert.match(summary, /450 g/);
  assert.match(summary, /325 g/);
  assert.match(summary, /100 g/);
  assert.match(summary, /10 g/);
  assert.match(summary, /20 g/);
  assert.match(summary, /40 g/);
});

test('each bound named in the error messages is accepted and the next step past it is rejected', () => {
  const bounds: Array<[keyof typeof DEFAULT_INPUT, number, number, number, string]> = [
    ['loaves', 1, 50, 1, 'invalid_loaves'],
    ['totalFlourPerLoaf', 50, 50000, 0.1, 'invalid_flour'],
    ['targetDoughPerLoaf', 50, 50000, 0.1, 'invalid_dough_weight'],
    ['hydrationPct', 30, 150, 0.1, 'invalid_hydration'],
    ['inoculationPct', 1, 100, 0.1, 'invalid_inoculation'],
    ['starterHydrationPct', 20, 500, 0.1, 'invalid_starter_hydration'],
    ['saltPct', 0, 10, 0.1, 'invalid_salt'],
  ];

  for (const [field, min, max, step, error] of bounds) {
    const mode = field === 'targetDoughPerLoaf' ? 'by-dough-weight' : 'by-flour';
    const run = (value: number) => calculateSourdough({ ...DEFAULT_INPUT, mode, [field]: value });
    for (const value of [min, max]) assert.equal(run(value).ok, true, `${field} ${value}`);
    for (const value of [min - step, max + step]) {
      const res = run(value);
      assert.equal(res.ok, false, `${field} ${value}`);
      if (!res.ok) assert.equal(res.error, error);
    }
  }
});

test('a blend within the sum tolerance never adds or removes flour the user did not ask for', () => {
  for (const [breadFlourPct, wholeWheatPct] of [
    [50, 49.995],
    [50.005, 50],
  ]) {
    const res = calculateSourdough({
      ...DEFAULT_INPUT,
      loaves: 50,
      totalFlourPerLoaf: 50000,
      flourBlend: { breadFlourPct, wholeWheatPct, ryePct: 0 },
    });
    if (!res.ok) assert.fail(res.error);
    const { flourMix, mainFlour } = res.value;
    assert.equal(flourMix.ryeGrams, 0);
    assertClose(flourMix.breadFlourGrams + flourMix.wholeWheatGrams, mainFlour);
  }
});

test('a rejected blend sum is never printed as 100%', () => {
  const fmt = (n: number, d = 1) => String(Number(n.toFixed(d)));
  for (const wholeWheatPct of [49.96, 49.98, 50.02]) {
    const res = calculateSourdough({
      ...DEFAULT_INPUT,
      flourBlend: { breadFlourPct: 50, wholeWheatPct, ryePct: 0 },
    });
    if (res.ok) assert.fail('expected blend_sum');
    assert.notEqual(formatBlendSum(res.blendSum!, fmt), '100%');
  }
});
