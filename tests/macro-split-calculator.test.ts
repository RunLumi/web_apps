import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adjustMacroSplit,
  buildCsvReport,
  buildMealPlanSummary,
  calculateMacros,
  cmToFeetInches,
  DEFAULT_INPUT,
  DIET_TEMPLATES,
  feetInchesToCm,
  GOAL_PCT_DELTAS,
  katchMcArdleBmr,
  kgToLb,
  lbToKg,
  mifflinStJeorBmr,
  validateInput,
  type MacroInput,
} from '../src/apps/macro-split-calculator/macros.ts';

function assertClose(actual: number, expected: number, tolerance = 0.05, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${msg ?? 'assertClose'}: expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

test('unit conversions round-trip accurately', () => {
  assertClose(lbToKg(kgToLb(75)), 75, 1e-6, 'kg -> lb -> kg');
  assertClose(kgToLb(75), 165.3467, 0.001, '75 kg in lb');
  assertClose(feetInchesToCm(5, 9), 175.26, 0.01, '5 ft 9 in to cm');
  const fi = cmToFeetInches(175);
  assert.equal(fi.feet, 5);
  assertClose(fi.inches, 8.9, 0.1, '175 cm inches');
  const rollover = cmToFeetInches(182.87);
  assert.equal(rollover.feet, 6);
  assert.equal(rollover.inches, 0);
});

test('worked default example matches hand calculations exactly', () => {
  assert.deepEqual(validateInput(DEFAULT_INPUT), []);
  const res = calculateMacros(DEFAULT_INPUT);

  assert.equal(res.equationUsed, 'mifflin');
  assertClose(res.bmr, 1698.75, 0.01, 'Mifflin male BMR');
  assertClose(res.tdee, 2633.0625, 0.01, 'TDEE moderate 1.55x');
  assertClose(res.targetCalories, 2238.103, 0.01, 'Target -15%');
  assertClose(res.dailyDeltaKcal, -394.959, 0.01, 'Daily delta');
  assertClose(res.weeklyDeltaKcal, -2764.716, 0.05, 'Weekly delta');
  assertClose(res.weeklyWeightChangeKg, -0.3591, 0.001, 'Weekly kg change');
  assertClose(res.weeklyWeightChangeLb, -0.7916, 0.002, 'Weekly lb change');

  // High protein 40P/35C/25F
  assertClose(res.macros.protein.kcal, 895.241, 0.05, 'Protein kcal');
  assertClose(res.macros.protein.grams, 223.81, 0.05, 'Protein g');
  assertClose(res.macros.protein.gPerKg, 2.984, 0.01, 'Protein g/kg');
  assertClose(res.macros.protein.gPerLb, 1.354, 0.01, 'Protein g/lb');

  assertClose(res.macros.carbs.kcal, 783.336, 0.05, 'Carbs kcal');
  assertClose(res.macros.carbs.grams, 195.834, 0.05, 'Carbs g');
  assertClose(res.macros.carbs.gPerKg, 2.611, 0.01, 'Carbs g/kg');
  assertClose(res.macros.carbs.gPerLb, 1.184, 0.01, 'Carbs g/lb');

  assertClose(res.macros.fat.kcal, 559.526, 0.05, 'Fat kcal');
  assertClose(res.macros.fat.grams, 62.17, 0.05, 'Fat g');
  assertClose(res.macros.fat.gPerKg, 0.829, 0.01, 'Fat g/kg');
  assertClose(res.macros.fat.gPerLb, 0.376, 0.01, 'Fat g/lb');

  // Fiber & hydration
  assertClose(res.fiberGrams, 31.333, 0.05, 'Fiber 14g/1000kcal');
  assertClose(res.hydrationBaseMl, 2625, 0.1, 'Hydration base mL');
  assertClose(res.hydrationActivityMl, 500, 0.1, 'Hydration bonus mL');
  assertClose(res.hydrationTotalMl, 3125, 0.1, 'Hydration total mL');
  assertClose(res.hydrationTotalFlOz, 105.669, 0.1, 'Hydration total fl oz');

  // Per-meal (4 meals)
  assert.equal(res.meals.length, 4);
  assertClose(res.meals[0].kcal, 559.526, 0.05, 'Per meal kcal');
  assertClose(res.meals[0].proteinG, 55.953, 0.05, 'Per meal protein g');
  assertClose(res.meals[0].carbsG, 48.959, 0.05, 'Per meal carbs g');
  assertClose(res.meals[0].fatG, 15.542, 0.05, 'Per meal fat g');
  assertClose(res.meals[0].fiberG, 7.833, 0.05, 'Per meal fiber g');

  // Katch-McArdle preview at 16% body fat
  assertClose(res.lbmKg ?? 0, 63.0, 0.01, 'LBM kg');
  assertClose(res.fatMassKg ?? 0, 12.0, 0.01, 'Fat mass kg');
  assertClose(res.katchBmr ?? 0, 1730.8, 0.05, 'Katch BMR');
});

test('Mifflin female and Katch-McArdle active equations', () => {
  const femaleBmr = mifflinStJeorBmr(60, 165, 28, 'female');
  // 10*60 + 6.25*165 - 5*28 - 161 = 600 + 1031.25 - 140 - 161 = 1330.25
  assertClose(femaleBmr, 1330.25, 0.01, 'Mifflin female BMR');

  const katch = katchMcArdleBmr(80, 20);
  // LBM = 64 kg, BMR = 370 + 21.6*64 = 1752.4
  assertClose(katch.lbmKg, 64, 0.01);
  assertClose(katch.fatMassKg, 16, 0.01);
  assertClose(katch.bmr, 1752.4, 0.01);

  const katchInput: MacroInput = {
    ...DEFAULT_INPUT,
    weightKg: 80,
    bodyFatPct: 20,
    equation: 'katch',
    activity: 'light',
    goal: 'lean-bulk',
    dietTemplate: 'balanced',
    macroSplit: DIET_TEMPLATES.balanced,
  };
  const res = calculateMacros(katchInput);
  assert.equal(res.equationUsed, 'katch');
  assertClose(res.bmr, 1752.4, 0.01);
  assertClose(res.tdee, 1752.4 * 1.375, 0.05);
  assertClose(res.targetCalories, 1752.4 * 1.375 * 1.1, 0.05);
  assert.ok(res.weeklyWeightChangeKg > 0, 'lean bulk gains weight');
});

test('all goal presets and diet templates sum cleanly and match percentages', () => {
  for (const [id, delta] of Object.entries(GOAL_PCT_DELTAS)) {
    const inp: MacroInput = {
      ...DEFAULT_INPUT,
      goal: id as MacroInput['goal'],
    };
    assert.deepEqual(validateInput(inp), []);
    const res = calculateMacros(inp);
    assertClose(res.goalPct, delta, 1e-6, `goal ${id}`);
  }

  for (const [id, split] of Object.entries(DIET_TEMPLATES)) {
    assert.equal(split.protein + split.carbs + split.fat, 100, `diet ${id} sums to 100`);
  }
});

test('adjustMacroSplit locks sum to 100% across proportional and edge cases', () => {
  const s1 = adjustMacroSplit({ protein: 30, carbs: 40, fat: 30 }, 'protein', 50);
  assert.equal(s1.protein + s1.carbs + s1.fat, 100);
  assert.equal(s1.protein, 50);
  assertClose(s1.carbs, 29, 1);
  assertClose(s1.fat, 21, 1);

  const s2 = adjustMacroSplit({ protein: 100, carbs: 0, fat: 0 }, 'protein', 40);
  assert.equal(s2.protein, 40);
  assert.equal(s2.carbs, 30);
  assert.equal(s2.fat, 30);
  assert.equal(s2.protein + s2.carbs + s2.fat, 100);

  const s3 = adjustMacroSplit({ protein: 40, carbs: 35, fat: 25 }, 'carbs', 120);
  assert.equal(s3.carbs, 100);
  assert.equal(s3.protein, 0);
  assert.equal(s3.fat, 0);

  const s4 = adjustMacroSplit({ protein: 40, carbs: 35, fat: 25 }, 'fat', -10);
  assert.equal(s4.fat, 0);
  assert.equal(s4.protein + s4.carbs, 100);
});

test('custom kcal offset and advisories trigger properly', () => {
  const customInput: MacroInput = {
    ...DEFAULT_INPUT,
    sex: 'male',
    weightKg: 80,
    activity: 'sedentary',
    goal: 'custom',
    customOffsetKcal: -1000,
    macroSplit: { protein: 20, carbs: 70, fat: 10 },
    dietTemplate: 'custom',
  };
  assert.deepEqual(validateInput(customInput), []);
  const res = calculateMacros(customInput);
  assert.ok(res.advisories.includes('advisoryBelowFloor'));
  assert.ok(res.advisories.includes('advisoryFastLoss'));
  assert.ok(res.advisories.includes('advisoryLowFat'));
  assert.ok(res.advisories.includes('advisoryLowProteinCut'));
});

test('validation rejects invalid bounds and missing body fat for Katch-McArdle', () => {
  assert.ok(validateInput({ ...DEFAULT_INPUT, age: 10 }).includes('errAge'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, heightCm: 100 }).includes('errHeight'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, weightKg: 20 }).includes('errWeight'));
  assert.ok(
    validateInput({ ...DEFAULT_INPUT, equation: 'katch', bodyFatPct: null }).includes(
      'errBodyFatRequired',
    ),
  );
  assert.ok(validateInput({ ...DEFAULT_INPUT, bodyFatPct: 2 }).includes('errBodyFat'));
  assert.ok(
    validateInput({ ...DEFAULT_INPUT, goal: 'custom', customOffsetKcal: -2000 }).includes(
      'errCustomOffset',
    ),
  );
  assert.ok(
    validateInput({
      ...DEFAULT_INPUT,
      macroSplit: { protein: 40, carbs: 40, fat: 30 },
    }).includes('errMacroSum'),
  );
  assert.ok(
    validateInput({
      ...DEFAULT_INPUT,
      macroSplit: { protein: -5, carbs: 55, fat: 50 },
    }).includes('errMacroRange'),
  );
  assert.ok(validateInput({ ...DEFAULT_INPUT, mealsPerDay: 7 }).includes('errMeals'));
  assert.ok(
    validateInput({
      ...DEFAULT_INPUT,
      weightKg: 35,
      heightCm: 140,
      age: 80,
      sex: 'female',
      activity: 'sedentary',
      goal: 'custom',
      customOffsetKcal: -1000,
    }).includes('errTargetCaloriesLow'),
  );
});

test('summary and CSV exports contain expected structured values', () => {
  const res = calculateMacros(DEFAULT_INPUT);
  const summary = buildMealPlanSummary(res, {
    title: 'Macro Split Plan',
    equationLabel: 'Equation',
    bmrLabel: 'BMR',
    tdeeLabel: 'TDEE',
    targetLabel: 'Target',
    deltaLabel: 'Delta',
    weeklyLabel: 'Projected weekly change',
    proteinLabel: 'Protein',
    carbsLabel: 'Carbs',
    fatLabel: 'Fat',
    fiberLabel: 'Fiber',
    hydrationLabel: 'Hydration',
    perMealHeading: 'Per-meal split',
    mealLabel: 'Meal',
    disclaimer: 'Educational estimate only.',
  });
  assert.ok(summary.includes('2238 kcal/day'));
  assert.ok(summary.includes('224 g'));
  assert.ok(summary.includes('Meal 4'));
  assert.ok(summary.includes('Educational estimate only.'));

  const csv = buildCsvReport(res);
  const lines = csv.split('\n');
  assert.equal(lines.length, 1 + 3 + 3 + 4); // header + 3 summary + 3 macros + 4 meals
  assert.ok(lines[0].startsWith('Section,Item,Calories_kcal'));
  assert.ok(csv.includes('PerMeal,Meal 1,560'));
});
