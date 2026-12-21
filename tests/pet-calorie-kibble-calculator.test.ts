import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildCsvReport,
  buildFeedingSummary,
  calculatePetCalories,
  CAT_LIFE_STAGES,
  computeRer,
  convertDryEnergyValue,
  DEFAULT_INPUT,
  DOG_LIFE_STAGES,
  getLifeStageFactor,
  kgToLb,
  lbToKg,
  PRESETS,
  sanitizeCsvCell,
  validateInput,
  type CalculatorInput,
  type ExportLabels,
} from '../src/apps/pet-calorie-kibble-calculator/petCalories.ts';

const SAMPLE_LABELS: ExportLabels = {
  title: 'Pet Feeding Plan',
  speciesLabel: 'Species',
  speciesValue: 'Dog',
  weightLabel: 'Current weight',
  targetWeightLabel: 'Target weight',
  lifeStageLabel: 'Life stage',
  lifeStageValue: 'Neutered adult',
  rerLabel: 'RER',
  merLabel: 'MER',
  treatBudgetLabel: 'Treats',
  wetCaloriesLabel: 'Wet food',
  dryDailyLabel: 'Dry kibble daily',
  dryPerMealLabel: 'Per meal',
  bagDurationLabel: 'Bag duration',
  monthlyCostLabel: 'Monthly cost',
  mealsPerDayLabel: 'Meals per day',
  transitionHeading: '7-Day Transition',
  colDayRange: 'Days',
  colNewPct: 'New %',
  colOldPct: 'Old %',
  colNewGramsMeal: 'New g/meal',
  colOldGramsMeal: 'Old g/meal',
  dayRangeLabels: {
    transDays12: 'Days 1–2',
    transDays34: 'Days 3–4',
    transDays56: 'Days 5–6',
    transDay7Plus: 'Day 7+',
  },
  daysUnit: 'days',
};

describe('petCalories veterinary RER/MER math', () => {
  it('computes exact AAHA/WSAVA RER = 70 * (weight_kg)^0.75', () => {
    assert.ok(Math.abs(computeRer(1) - 70) < 1e-9);
    assert.ok(Math.abs(computeRer(10) - 70 * Math.pow(10, 0.75)) < 1e-9);
    assert.ok(Math.abs(computeRer(10) - 393.6389276332444) < 1e-6);
    assert.ok(Math.abs(computeRer(4.5) - 70 * Math.pow(4.5, 0.75)) < 1e-9);
  });

  it('exposes exact dog and cat life-stage multipliers', () => {
    assert.equal(DOG_LIFE_STAGES.length, 9);
    assert.equal(getLifeStageFactor('dog', 'neutered_adult'), 1.6);
    assert.equal(getLifeStageFactor('dog', 'intact_adult'), 1.8);
    assert.equal(getLifeStageFactor('dog', 'weight_loss'), 1.0);
    assert.equal(getLifeStageFactor('dog', 'inactive'), 1.3);
    assert.equal(getLifeStageFactor('dog', 'senior'), 1.4);
    assert.equal(getLifeStageFactor('dog', 'puppy_under_4m'), 3.0);
    assert.equal(getLifeStageFactor('dog', 'puppy_4_12m'), 2.0);
    assert.equal(getLifeStageFactor('dog', 'active'), 2.5);
    assert.equal(getLifeStageFactor('dog', 'working'), 4.0);

    assert.equal(CAT_LIFE_STAGES.length, 6);
    assert.equal(getLifeStageFactor('cat', 'neutered_adult'), 1.2);
    assert.equal(getLifeStageFactor('cat', 'intact_adult'), 1.4);
    assert.equal(getLifeStageFactor('cat', 'weight_loss'), 0.8);
    assert.equal(getLifeStageFactor('cat', 'senior'), 1.1);
    assert.equal(getLifeStageFactor('cat', 'kitten'), 2.5);
    assert.equal(getLifeStageFactor('cat', 'active'), 1.6);
  });

  it('verifies the worked example (10 kg neutered adult dog, 10% treats, 360 kcal/cup)', () => {
    const result = calculatePetCalories(DEFAULT_INPUT);
    assert.equal(validateInput(DEFAULT_INPUT).length, 0);

    assert.ok(Math.abs(result.rerKcal - 393.64) < 0.01);
    assert.ok(Math.abs(result.merKcal - 629.82) < 0.01);
    assert.ok(Math.abs(result.treatKcal - 62.98) < 0.01);
    assert.ok(Math.abs(result.mealsBudgetKcal - 566.84) < 0.01);
    assert.equal(result.wetKcalTotal, 0);
    assert.ok(Math.abs(result.dryKcalPerGram - 3.6) < 1e-9);
    assert.ok(Math.abs(result.dryGramsPerDay - 157.46) < 0.02);
    assert.ok(Math.abs(result.dryCupsPerDay - 1.5746) < 0.002);
    assert.ok(Math.abs(result.dryGramsPerMeal - 78.73) < 0.02);
    assert.ok(Math.abs(result.dryCupsPerMeal - 0.7873) < 0.002);
    assert.ok(result.bagDays !== null && Math.abs(result.bagDays - 76.21) < 0.05);
    assert.ok(Math.abs(result.totalMonthlyCost - 18.90) < 0.05);
    assert.equal(result.isLargeWeightShift, false);
  });

  it('deducts wet food calories from dry kibble ration and flags excess wet calories', () => {
    const mixed: CalculatorInput = {
      ...DEFAULT_INPUT,
      wetEnabled: true,
      wetKcalPerUnit: 85,
      wetUnitsPerDay: 1,
      wetPricePerUnit: 1.5,
    };
    const res = calculatePetCalories(mixed);
    assert.equal(res.wetKcalTotal, 85);
    assert.ok(Math.abs(res.dryKcalRemaining - (566.84 - 85)) < 0.02);
    assert.ok(Math.abs(res.dryGramsPerDay - 133.84) < 0.02);
    assert.ok(Math.abs(res.dryGramsPerMeal - 66.92) < 0.02);
    assert.equal(res.wetExceedsBudget, false);
    assert.ok(Math.abs(res.wetMonthlyCost - 45) < 1e-9);

    const excess: CalculatorInput = {
      ...DEFAULT_INPUT,
      wetEnabled: true,
      wetKcalPerUnit: 400,
      wetUnitsPerDay: 2,
    };
    const resExcess = calculatePetCalories(excess);
    assert.equal(resExcess.wetExceedsBudget, true);
    assert.equal(resExcess.dryKcalRemaining, 0);
    assert.equal(resExcess.dryGramsPerDay, 0);
    assert.equal(resExcess.bagDays, null);
    assert.ok(resExcess.wetExcessKcal > 200);
  });

  it('uses target ideal weight when enabled and flags large shifts > 20%', () => {
    const weightLoss: CalculatorInput = {
      ...DEFAULT_INPUT,
      currentWeight: 28,
      useTargetWeight: true,
      targetWeight: 20,
      lifeStage: 'weight_loss',
      merFactor: 1.0,
    };
    const res = calculatePetCalories(weightLoss);
    assert.equal(res.effectiveWeightKg, 20);
    assert.ok(Math.abs(res.rerKcal - computeRer(20)) < 1e-6);
    assert.ok(res.rerKcal < res.rerCurrentKcal);
    assert.equal(res.isLargeWeightShift, true);
    assert.ok(res.weightDiffPct < -20);
  });

  it('converts kg <-> lb and dry energy units accurately', () => {
    assert.ok(Math.abs(lbToKg(kgToLb(12.5)) - 12.5) < 1e-9);
    const kgResult = calculatePetCalories(DEFAULT_INPUT);
    const lbResult = calculatePetCalories({
      ...DEFAULT_INPUT,
      weightUnit: 'lb',
      currentWeight: kgToLb(10),
      bagWeight: kgToLb(12),
    });
    assert.ok(Math.abs(kgResult.merKcal - lbResult.merKcal) < 1e-6);
    assert.ok(Math.abs((kgResult.bagDays ?? 0) - (lbResult.bagDays ?? 0)) < 1e-6);

    assert.equal(convertDryEnergyValue(360, 'kcal_per_cup', 'kcal_per_100g', 100), 360);
    assert.equal(convertDryEnergyValue(360, 'kcal_per_cup', 'kcal_per_kg', 100), 3600);
    assert.equal(convertDryEnergyValue(4000, 'kcal_per_kg', 'kcal_per_cup', 95), 380);
  });

  it('builds exact 7-day transition schedule summing to 100%', () => {
    const res = calculatePetCalories(DEFAULT_INPUT);
    assert.equal(res.transitionSchedule.length, 4);
    assert.equal(res.transitionSchedule[0].newPct, 25);
    assert.equal(res.transitionSchedule[0].oldPct, 75);
    assert.equal(res.transitionSchedule[3].newPct, 100);
    assert.equal(res.transitionSchedule[3].oldPct, 0);
    for (const row of res.transitionSchedule) {
      assert.equal(row.newPct + row.oldPct, 100);
      assert.ok(Math.abs(row.newGramsPerDay + row.oldGramsPerDay - res.dryGramsPerDay) < 1e-6);
      assert.ok(Math.abs(row.newGramsPerMeal + row.oldGramsPerMeal - res.dryGramsPerMeal) < 1e-6);
    }
  });

  it('validates all presets cleanly and rejects out-of-range inputs', () => {
    for (const preset of Object.values(PRESETS)) {
      const merged: CalculatorInput = { ...DEFAULT_INPUT, ...preset };
      assert.deepEqual(validateInput(merged), []);
      const out = calculatePetCalories(merged);
      assert.ok(out.merKcal > 0 && Number.isFinite(out.merKcal));
      assert.ok(Math.abs(out.shareDryPct + out.shareWetPct + out.shareTreatPct - 100) < 1e-6);
    }

    assert.ok(validateInput({ ...DEFAULT_INPUT, currentWeight: 0 }).includes('errCurrentWeight'));
    assert.ok(validateInput({ ...DEFAULT_INPUT, currentWeight: 200 }).includes('errCurrentWeight'));
    assert.ok(
      validateInput({ ...DEFAULT_INPUT, useTargetWeight: true, targetWeight: 0 }).includes(
        'errTargetWeight',
      ),
    );
    assert.ok(validateInput({ ...DEFAULT_INPUT, merFactor: 0.2 }).includes('errMerFactor'));
    assert.ok(validateInput({ ...DEFAULT_INPUT, merFactor: 6 }).includes('errMerFactor'));
    assert.ok(validateInput({ ...DEFAULT_INPUT, dryKcalValue: 50 }).includes('errDryKcal'));
    assert.ok(validateInput({ ...DEFAULT_INPUT, gramsPerCup: 10 }).includes('errGramsPerCup'));
    assert.ok(validateInput({ ...DEFAULT_INPUT, treatBudgetPct: 25 }).includes('errTreatPct'));
    assert.ok(
      validateInput({ ...DEFAULT_INPUT, wetEnabled: true, wetKcalPerUnit: 5 }).includes(
        'errWetKcalUnit',
      ),
    );
    assert.ok(
      validateInput({ ...DEFAULT_INPUT, wetEnabled: true, wetUnitsPerDay: -1 }).includes(
        'errWetUnitsPerDay',
      ),
    );
    assert.ok(validateInput({ ...DEFAULT_INPUT, bagWeight: 0 }).includes('errBagWeight'));
    assert.ok(validateInput({ ...DEFAULT_INPUT, bagPrice: -5 }).includes('errBagPrice'));
  });

  it('produces formula-safe CSV and readable feeding summary exports', () => {
    assert.equal(sanitizeCsvCell('=SUM(A1)'), "'=SUM(A1)");
    assert.equal(sanitizeCsvCell('+123'), "'+123");
    assert.equal(sanitizeCsvCell('a,b'), '"a,b"');

    const res = calculatePetCalories(DEFAULT_INPUT);
    const summary = buildFeedingSummary(res, DEFAULT_INPUT, SAMPLE_LABELS);
    assert.ok(summary.includes('394 kcal/day'));
    assert.ok(summary.includes('630 kcal/day'));

    const csv = buildCsvReport(res, DEFAULT_INPUT, SAMPLE_LABELS);
    assert.ok(csv.includes('Days 1–2'));
    assert.ok(csv.includes('25%'));
    assert.ok(csv.includes('100%'));
  });
});
