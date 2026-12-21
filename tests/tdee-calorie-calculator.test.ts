import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysIso,
  buildPlanSummaryText,
  buildProjectionCsv,
  calcKatchMcArdle,
  calcMifflinStJeor,
  calcRevisedHarrisBenedict,
  calculateTdee,
  cmToFtIn,
  DEFAULT_INPUT,
  ftInToCm,
  kgToLb,
  lbToKg,
  MACRO_PRESETS,
  PRESET_LIST,
  PRESET_PROFILES,
  rebalanceMacros,
} from '../src/apps/tdee-calorie-calculator/tdee.ts';

describe('tdee-calorie-calculator', () => {
  it('matches the exact worked example (30M, 75 kg, 178 cm, 18% BF, moderate, steady cut)', () => {
    const res = calculateTdee({
      ...DEFAULT_INPUT,
      startDateIso: '2026-01-01',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    // Mifflin-St Jeor BMR & TDEE
    assert.equal(res.data.bmrExact, 1717.5);
    assert.equal(res.data.bmr, 1718);
    assert.equal(Math.round(res.data.tdeeExact * 1000) / 1000, 2662.125);
    assert.equal(res.data.tdee, 2662);

    // Side-by-side comparison estimates
    const harris = res.data.estimates.find((e) => e.formula === 'harris');
    assert.ok(harris && harris.available);
    assert.equal(harris.bmr, 1777);
    assert.equal(harris.tdee, 2754);

    const katch = res.data.estimates.find((e) => e.formula === 'katch');
    assert.ok(katch && katch.available);
    assert.equal(katch.bmr, 1698);
    assert.equal(katch.tdee, 2633);
    assert.ok(res.data.leanBodyMassKg !== null && Math.abs(res.data.leanBodyMassKg - 61.5) < 1e-9);

    // Steady cut target
    assert.equal(res.data.goalDeltaKcal, -500);
    assert.equal(res.data.targetCalories, 2162);
    assert.equal(res.data.belowSafetyFloor, false);

    // Balanced macros 30/40/30
    const [protein, carbs, fat] = res.data.macros;
    assert.equal(protein.grams, 162);
    assert.equal(protein.calories, 649);
    assert.ok(Math.abs(protein.gramsPerKg - 2.162) < 0.01);

    assert.equal(carbs.grams, 216);
    assert.equal(carbs.calories, 865);
    assert.ok(Math.abs(carbs.gramsPerKg - 2.883) < 0.01);

    assert.equal(fat.grams, 72);
    assert.equal(fat.calories, 649);
    assert.ok(Math.abs(fat.gramsPerKg - 0.961) < 0.01);

    // Protein per meal (4 meals)
    const fourMeals = res.data.mealProtein.find((m) => m.meals === 4);
    assert.ok(fourMeals);
    assert.equal(fourMeals.gramsPerMeal, 40.5);

    // Goal projection: 75 -> 70 kg at -500 kcal/day = exactly 11.0 weeks (77 days)
    assert.ok(res.data.projection);
    assert.equal(res.data.projection.directionStatus, 'onTrack');
    assert.equal(res.data.projection.deltaToGoalKg, -5);
    assert.ok(Math.abs(res.data.projection.weeklyRateKg - -5 / 11) < 0.0001);
    assert.ok(res.data.projection.estimatedWeeks !== null);
    assert.ok(Math.abs(res.data.projection.estimatedWeeks - 11.0) < 0.0001);
    assert.equal(res.data.projection.estimatedDays, 77);
    assert.equal(res.data.projection.targetDateIso, addDaysIso('2026-01-01', 77));
    assert.equal(res.data.projection.timeline.length, 13);
  });

  it('computes female BMR accurately across Mifflin-St Jeor and Revised Harris-Benedict', () => {
    const mifflinF = calcMifflinStJeor('female', 62, 165, 28);
    assert.equal(mifflinF, 10 * 62 + 6.25 * 165 - 5 * 28 - 161);
    assert.equal(mifflinF, 1350.25);

    const harrisF = calcRevisedHarrisBenedict('female', 62, 165, 28);
    const expectedHarris = 447.593 + 9.247 * 62 + 3.098 * 165 - 4.33 * 28;
    assert.ok(Math.abs(harrisF - expectedHarris) < 1e-6);

    const katch = calcKatchMcArdle(62, 24);
    assert.ok(Math.abs(katch - (370 + 21.6 * (62 * 0.76))) < 1e-6);
  });

  it('handles missing body fat % gracefully for Katch-McArdle', () => {
    const resMifflin = calculateTdee({
      ...DEFAULT_INPUT,
      bodyFatPct: null,
      formula: 'mifflin',
    });
    assert.equal(resMifflin.ok, true);
    if (resMifflin.ok) {
      const katch = resMifflin.data.estimates.find((e) => e.formula === 'katch');
      assert.ok(katch);
      assert.equal(katch.available, false);
      assert.equal(katch.bmr, null);
      assert.equal(resMifflin.data.leanBodyMassKg, null);
    }

    const resKatch = calculateTdee({
      ...DEFAULT_INPUT,
      bodyFatPct: null,
      formula: 'katch',
    });
    assert.equal(resKatch.ok, false);
    if (!resKatch.ok) {
      assert.equal(resKatch.error, 'bodyFatRequiredForKatch');
    }
  });

  it('converts metric and imperial units accurately including inches rollover', () => {
    const kg = 75;
    assert.ok(Math.abs(lbToKg(kgToLb(kg)) - kg) < 1e-9);

    const cm = 178;
    const { feet, inches } = cmToFtIn(cm);
    assert.equal(feet, 5);
    assert.equal(inches, 10.1);
    assert.ok(Math.abs(ftInToCm(feet, inches) - cm) < 0.25);

    // Rollover edge case: 182.8 cm = 71.97 in -> should roll cleanly to 6 ft 0 in
    const rolled = cmToFtIn(182.8);
    assert.equal(rolled.feet, 6);
    assert.equal(rolled.inches, 0);
  });

  it('flags safety floors (1200 kcal female / 1500 kcal male) and >25% deficit', () => {
    const femaleLow = calculateTdee({
      ...DEFAULT_INPUT,
      sex: 'female',
      age: 40,
      weightKg: 52,
      heightCm: 158,
      activity: 'sedentary',
      goal: 'aggressiveCut',
      bodyFatPct: null,
    });
    assert.equal(femaleLow.ok, true);
    if (femaleLow.ok) {
      assert.equal(femaleLow.data.safetyFloorCalories, 1200);
      assert.equal(femaleLow.data.belowSafetyFloor, true);
      assert.equal(femaleLow.data.highDeficitPctWarning, true);
    }

    const maleLow = calculateTdee({
      ...DEFAULT_INPUT,
      sex: 'male',
      age: 45,
      weightKg: 60,
      heightCm: 168,
      activity: 'sedentary',
      goal: 'aggressiveCut',
      bodyFatPct: null,
    });
    assert.equal(maleLow.ok, true);
    if (maleLow.ok) {
      assert.equal(maleLow.data.safetyFloorCalories, 1500);
      assert.equal(maleLow.data.belowSafetyFloor, true);
    }
  });

  it('rebalances custom macro sliders to always total 100%', () => {
    for (const preset of Object.values(MACRO_PRESETS)) {
      assert.equal(preset.protein + preset.carbs + preset.fat, 100);
    }

    const s1 = rebalanceMacros({ protein: 30, carbs: 40, fat: 30 }, 'protein', 45);
    assert.equal(s1.protein, 45);
    assert.equal(s1.protein + s1.carbs + s1.fat, 100);

    const s2 = rebalanceMacros({ protein: 45, carbs: 31, fat: 24 }, 'fat', 100);
    assert.deepEqual(s2, { protein: 0, carbs: 0, fat: 100 });

    const s3 = rebalanceMacros({ protein: 0, carbs: 0, fat: 100 }, 'fat', 20);
    assert.equal(s3.fat, 20);
    assert.equal(s3.protein + s3.carbs + s3.fat, 100);
  });

  it('supports custom activity multipliers and validates bounds', () => {
    const ok = calculateTdee({
      ...DEFAULT_INPUT,
      activity: 'custom',
      customMultiplier: 1.65,
    });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.data.activityMultiplier, 1.65);
      assert.equal(ok.data.tdee, Math.round(1717.5 * 1.65));
    }

    const bad = calculateTdee({
      ...DEFAULT_INPUT,
      activity: 'custom',
      customMultiplier: 3.1,
    });
    assert.equal(bad.ok, false);
    if (!bad.ok) {
      assert.equal(bad.error, 'customActivityRange');
    }
  });

  it('detects atGoal, mismatch, and realistic metabolic adaptation on timeline', () => {
    const atGoal = calculateTdee({ ...DEFAULT_INPUT, goalWeightKg: 75, goal: 'maintain' });
    assert.equal(atGoal.ok, true);
    if (atGoal.ok && atGoal.data.projection) {
      assert.equal(atGoal.data.projection.directionStatus, 'atGoal');
      assert.equal(atGoal.data.projection.estimatedWeeks, 0);
    }

    const mismatch = calculateTdee({ ...DEFAULT_INPUT, goalWeightKg: 70, goal: 'bulk' });
    assert.equal(mismatch.ok, true);
    if (mismatch.ok && mismatch.data.projection) {
      assert.equal(mismatch.data.projection.directionStatus, 'mismatch');
      assert.equal(mismatch.data.projection.estimatedWeeks, null);
    }

    const cut = calculateTdee({ ...DEFAULT_INPUT, goalWeightKg: 65, goal: 'steadyCut' });
    assert.equal(cut.ok, true);
    if (cut.ok && cut.data.projection) {
      const week12 = cut.data.projection.timeline[12];
      // Adapted weight stays slightly higher than linear rule because BMR drops as mass drops
      assert.ok(week12.adaptedWeightKg > week12.linearWeightKg);
    }
  });

  it('validates all quick presets and rejects invalid inputs', () => {
    for (const id of PRESET_LIST) {
      const res = calculateTdee(PRESET_PROFILES[id]);
      assert.equal(res.ok, true, `Preset ${id} should be valid`);
    }

    const badAge = calculateTdee({ ...DEFAULT_INPUT, age: 12 });
    assert.equal(badAge.ok, false);
    if (!badAge.ok) assert.equal(badAge.error, 'ageRange');

    const badWeight = calculateTdee({ ...DEFAULT_INPUT, weightKg: 25 });
    assert.equal(badWeight.ok, false);
    if (!badWeight.ok) assert.equal(badWeight.error, 'weightRange');

    const badHeight = calculateTdee({ ...DEFAULT_INPUT, heightCm: 300 });
    assert.equal(badHeight.ok, false);
    if (!badHeight.ok) assert.equal(badHeight.error, 'heightRange');

    const badBf = calculateTdee({ ...DEFAULT_INPUT, bodyFatPct: 80 });
    assert.equal(badBf.ok, false);
    if (!badBf.ok) assert.equal(badBf.error, 'bodyFatRange');

    const badGoalWeight = calculateTdee({ ...DEFAULT_INPUT, goalWeightKg: 400 });
    assert.equal(badGoalWeight.ok, false);
    if (!badGoalWeight.ok) assert.equal(badGoalWeight.error, 'goalWeightRange');

    const badMacro = calculateTdee({
      ...DEFAULT_INPUT,
      macroPreset: 'custom',
      macroSplit: { protein: 40, carbs: 40, fat: 40 },
    });
    assert.equal(badMacro.ok, false);
    if (!badMacro.ok) assert.equal(badMacro.error, 'macroSum');

    const badNan = calculateTdee({ ...DEFAULT_INPUT, weightKg: Number.NaN });
    assert.equal(badNan.ok, false);
    if (!badNan.ok) assert.equal(badNan.error, 'invalidNumber');
  });

  it('builds CSV (header + 13 weeks) and readable plan summary text', () => {
    const res = calculateTdee({ ...DEFAULT_INPUT, startDateIso: '2026-01-01' });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const csv = buildProjectionCsv(res.data, 'metric', {
      week: 'Week',
      date: 'Date',
      linearWeight: 'Linear wt',
      adaptedWeight: 'Adapted wt',
      cumulativeChange: 'Change',
      dailyTdee: 'Est. TDEE',
      dailyBalance: 'Daily balance',
      kcalUnit: 'kcal',
    });
    const lines = csv.split('\n');
    assert.equal(lines.length, 14);
    assert.ok(lines[0].includes('Linear wt (kg)'));
    assert.ok(lines[1].startsWith('0,2026-01-01,75.0,75.0,0.0'));

    const text = buildPlanSummaryText(res.data, {
      title: 'Daily Calorie & Macro Plan',
      bmrLabel: 'BMR',
      tdeeLabel: 'TDEE',
      targetLabel: 'Target',
      formulaLabel: 'Formula',
      activityLabel: 'Activity',
      goalLabel: 'Goal',
      macrosLabel: 'Macros',
      proteinName: 'Protein',
      carbsName: 'Carbs',
      fatName: 'Fat',
      kcalUnit: 'kcal',
      gramUnit: 'g',
      perDay: '/day',
      etaLabel: 'Timeline',
      weeksUnit: 'weeks',
      formulaName: 'Mifflin-St Jeor',
      activityName: 'Moderate',
      goalName: 'Steady cut',
    });
    assert.ok(text.includes('2662 kcal/day'));
    assert.ok(text.includes('2162 kcal/day'));
    assert.ok(text.includes('Protein 162g (30%)'));
    assert.ok(text.includes('~11.0 weeks'));
  });
});
