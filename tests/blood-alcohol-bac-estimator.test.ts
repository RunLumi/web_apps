import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_ELIMINATION_RATE,
  SCENARIO_PRESETS,
  STANDARD_DRINK_GRAMS,
  WIDMARK_R,
  calculateBac,
  calculateWatsonR,
  calculateWatsonTbwLiters,
  cmToIn,
  ethanolGrams,
  flOzToMl,
  formatBac,
  formatClockOffset,
  formatDurationHours,
  getDrinkPreset,
  getImpairmentLevel,
  inToCm,
  kgToLb,
  lbToKg,
  mlToFlOz,
  validateBacInput,
  widmarkBacPercent,
  type BacProfile,
  type DrinkEntry,
} from '../src/apps/blood-alcohol-bac-estimator/bac.ts';

function baseProfile(overrides: Partial<BacProfile> = {}): BacProfile {
  return {
    sex: 'male',
    weightKg: 70,
    heightCm: 175,
    age: 30,
    model: 'widmark',
    customR: 0.68,
    mealState: 'empty',
    eliminationRate: DEFAULT_ELIMINATION_RATE,
    ...overrides,
  };
}

test('unit conversions round-trip accurately', () => {
  assert.ok(Math.abs(lbToKg(kgToLb(75)) - 75) < 1e-6);
  assert.ok(Math.abs(inToCm(cmToIn(175)) - 175) < 1e-6);
  assert.ok(Math.abs(flOzToMl(mlToFlOz(355)) - 355) < 1e-6);
});

test('ethanol grams and standard drink definitions match US/UK/AU', () => {
  // 5 fl oz (147.87 mL) of 12% wine = ~14.0 g pure ethanol (1 US standard drink)
  const wineGrams = ethanolGrams(flOzToMl(5), 12);
  assert.ok(Math.abs(wineGrams - 14.0) < 0.05);

  // 355 mL of 5% beer = 14.00475 g pure ethanol
  const beerGrams = ethanolGrams(355, 5);
  assert.ok(Math.abs(beerGrams - 14.00475) < 1e-5);

  const res = calculateBac(baseProfile(), [
    { id: 'd1', presetId: 'custom', volumeMl: 355, abvPercent: 5, startMinutes: 0 },
    { id: 'd2', presetId: 'custom', volumeMl: 355, abvPercent: 5, startMinutes: 0 },
  ]);
  assert.ok(Math.abs(res.totalEthanolGrams - 28.0095) < 0.001);
  assert.ok(Math.abs(res.standardDrinks.us - res.totalEthanolGrams / STANDARD_DRINK_GRAMS.us) < 1e-6);
  assert.ok(Math.abs(res.standardDrinks.uk - res.totalEthanolGrams / STANDARD_DRINK_GRAMS.uk) < 1e-6);
  assert.ok(Math.abs(res.standardDrinks.au - res.totalEthanolGrams / STANDARD_DRINK_GRAMS.au) < 1e-6);
});

test('worked example: 70 kg male, 2x 355 mL 5% beer, empty stomach, r = 0.68', () => {
  const drinks: DrinkEntry[] = [
    { id: 'w1', presetId: 'custom', volumeMl: 355, abvPercent: 5, startMinutes: 0 },
    { id: 'w2', presetId: 'custom', volumeMl: 355, abvPercent: 5, startMinutes: 0 },
  ];
  const profile = baseProfile({ weightKg: 70, sex: 'male', model: 'widmark', mealState: 'empty' });
  const res = calculateBac(profile, drinks);

  // Classic zero-elimination Widmark peak: 28.0095 / (70 * 1000 * 0.68) * 100 = 0.05884%
  const expectedClassic = widmarkBacPercent(res.totalEthanolGrams, 70, WIDMARK_R.male);
  assert.ok(Math.abs(res.classicWidmarkPeakBac - expectedClassic) < 1e-9);
  assert.equal(formatBac(res.classicWidmarkPeakBac), '0.059%');

  // With 30-min empty-stomach absorption & 0.015 %/hr elimination:
  // Peak occurs just before 0.5 h and is slightly below 0.059%
  assert.ok(res.peakBacAvg > 0.05 && res.peakBacAvg < 0.058);
  assert.ok(res.peakHourAvg > 0.3 && res.peakHourAvg <= 0.55);

  // Sober hour (0.00%) should be close to 0.0588 / 0.015 ≈ 3.92 h (around 3h 50m - 4h 00m)
  assert.ok(res.soberHourAvg > 3.7 && res.soberHourAvg < 4.15);

  // Slow clearance takes longer than average, fast takes shorter
  assert.ok(res.soberHourSlow > res.soberHourAvg);
  assert.ok(res.soberHourFast < res.soberHourAvg);

  // Legal limit rows check: exceeds 0.00, 0.02, 0.05, NOT 0.08
  const row00 = res.legalLimits.find((r) => r.threshold === 0)!;
  const row02 = res.legalLimits.find((r) => r.threshold === 0.02)!;
  const row05 = res.legalLimits.find((r) => r.threshold === 0.05)!;
  const row08 = res.legalLimits.find((r) => r.threshold === 0.08)!;
  assert.equal(row00.exceedsAvg, true);
  assert.equal(row02.exceedsAvg, true);
  assert.equal(row05.exceedsAvg, true);
  assert.equal(row08.exceedsAvg, false);
  assert.equal(row08.hoursFromStartAvg, 0);
  assert.ok(row05.hoursFromStartAvg! < row02.hoursFromStartAvg!);
  assert.ok(row02.hoursFromStartAvg! < row00.hoursFromStartAvg!);
});

test('Watson TBW calculation matches published equations for male and female', () => {
  // Male: 75 kg, 175 cm, 30 yr
  const maleTbw = calculateWatsonTbwLiters('male', 75, 175, 30);
  assert.ok(Math.abs(maleTbw - (2.447 - 0.09156 * 30 + 0.1074 * 175 + 0.3362 * 75)) < 1e-6);
  const maleR = calculateWatsonR('male', 75, 175, 30);
  assert.ok(maleR > 0.68 && maleR < 0.78);

  // Female: 60 kg, 165 cm, 30 yr
  const femaleTbw = calculateWatsonTbwLiters('female', 60, 165, 30);
  assert.ok(Math.abs(femaleTbw - (-2.097 + 0.1069 * 165 + 0.2466 * 60)) < 1e-6);
  const femaleR = calculateWatsonR('female', 60, 165, 30);
  assert.ok(femaleR > 0.55 && femaleR < 0.68);
});

test('meal state visibly lowers and delays peak BAC', () => {
  const drinks: DrinkEntry[] = [
    { id: 'm1', presetId: 'wine', volumeMl: 148, abvPercent: 12, startMinutes: 0 },
    { id: 'm2', presetId: 'wine', volumeMl: 148, abvPercent: 12, startMinutes: 0 },
  ];
  const empty = calculateBac(baseProfile({ mealState: 'empty' }), drinks);
  const snack = calculateBac(baseProfile({ mealState: 'snack' }), drinks);
  const full = calculateBac(baseProfile({ mealState: 'full' }), drinks);

  assert.ok(empty.peakBacAvg > snack.peakBacAvg);
  assert.ok(snack.peakBacAvg > full.peakBacAvg);
  assert.ok(empty.peakHourAvg < snack.peakHourAvg);
  assert.ok(snack.peakHourAvg < full.peakHourAvg);
});

test('female Widmark r produces higher peak BAC than male at equal weight and drinks', () => {
  const drinks: DrinkEntry[] = [
    { id: 's1', presetId: 'shot', volumeMl: 44, abvPercent: 40, startMinutes: 0 },
  ];
  const male = calculateBac(baseProfile({ sex: 'male', weightKg: 70 }), drinks);
  const female = calculateBac(baseProfile({ sex: 'female', weightKg: 70 }), drinks);
  assert.ok(female.peakBacAvg > male.peakBacAvg);
  assert.ok(female.soberHourAvg > male.soberHourAvg);
});

test('custom r model uses supplied distribution factor', () => {
  const drinks: DrinkEntry[] = [
    { id: 'c1', presetId: 'ipa', volumeMl: 473, abvPercent: 6.8, startMinutes: 0 },
  ];
  const rLow = calculateBac(baseProfile({ model: 'custom', customR: 0.5 }), drinks);
  const rHigh = calculateBac(baseProfile({ model: 'custom', customR: 0.8 }), drinks);
  assert.equal(rLow.effectiveR, 0.5);
  assert.equal(rHigh.effectiveR, 0.8);
  assert.ok(rLow.peakBacAvg > rHigh.peakBacAvg);
});

test('spaced drinks with sober gap do not accrue negative BAC credit', () => {
  const oneDrink = calculateBac(baseProfile({ weightKg: 80 }), [
    { id: 'g1', presetId: 'shot', volumeMl: 44, abvPercent: 40, startMinutes: 0 },
  ]);
  const twoSpaced = calculateBac(baseProfile({ weightKg: 80 }), [
    { id: 'g1', presetId: 'shot', volumeMl: 44, abvPercent: 40, startMinutes: 0 },
    { id: 'g2', presetId: 'shot', volumeMl: 44, abvPercent: 40, startMinutes: 360 },
  ]);
  // After 6 hours, first drink is fully cleared, so second drink peaks at same height
  assert.ok(Math.abs(twoSpaced.peakBacAvg - oneDrink.peakBacAvg) < 0.001);
  assert.ok(twoSpaced.soberHourAvg > 6);
});

test('zero-drink baseline returns zero BAC and zero clearance time', () => {
  const preset = SCENARIO_PRESETS.find((p) => p.id === 'zero-baseline')!;
  const res = calculateBac(
    {
      sex: preset.sex,
      weightKg: preset.weightKg,
      heightCm: preset.heightCm,
      age: preset.age,
      model: preset.model,
      customR: 0.55,
      mealState: preset.mealState,
      eliminationRate: preset.eliminationRate,
    },
    preset.drinks,
  );
  assert.equal(res.totalEthanolGrams, 0);
  assert.equal(res.peakBacAvg, 0);
  assert.equal(res.soberHourAvg, 0);
  assert.equal(res.impairmentLevel, 'minimal');
  assert.ok(res.legalLimits.every((row) => !row.exceedsAvg && row.hoursFromStartAvg === 0));
});

test('all scenario presets pass validation and produce valid curves', () => {
  for (const preset of SCENARIO_PRESETS) {
    const profile = {
      sex: preset.sex,
      weightKg: preset.weightKg,
      heightCm: preset.heightCm,
      age: preset.age,
      model: preset.model,
      customR: WIDMARK_R[preset.sex],
      mealState: preset.mealState,
      eliminationRate: preset.eliminationRate,
    };
    assert.equal(validateBacInput(profile, preset.drinks), null);
    const res = calculateBac(profile, preset.drinks);
    assert.ok(res.timeline.length >= 2);
    assert.ok(Number.isFinite(res.peakBacAvg));
    assert.ok(Number.isFinite(res.soberHourAvg));
  }
});

test('validation rejects out-of-range inputs', () => {
  assert.equal(validateBacInput(baseProfile({ weightKg: 20 }), []), 'weight');
  assert.equal(validateBacInput(baseProfile({ weightKg: 300 }), []), 'weight');
  assert.equal(validateBacInput(baseProfile({ weightKg: Number.NaN }), []), 'weight');
  assert.equal(validateBacInput(baseProfile({ model: 'watson', heightCm: 100 }), []), 'height');
  assert.equal(validateBacInput(baseProfile({ model: 'watson', age: 15 }), []), 'age');
  assert.equal(validateBacInput(baseProfile({ model: 'custom', customR: 0.3 }), []), 'custom-r');
  assert.equal(validateBacInput(baseProfile({ eliminationRate: 0.03 }), []), 'elimination');

  const tooMany = Array.from({ length: 21 }, (_, i) => ({
    id: `t-${i}`,
    presetId: 'shot' as const,
    volumeMl: 44,
    abvPercent: 40,
    startMinutes: 0,
  }));
  assert.equal(validateBacInput(baseProfile(), tooMany), 'drinks-count');

  assert.equal(
    validateBacInput(baseProfile(), [
      { id: 'bad-vol', presetId: 'custom', volumeMl: 5, abvPercent: 5, startMinutes: 0 },
    ]),
    'drink-volume',
  );
  assert.equal(
    validateBacInput(baseProfile(), [
      { id: 'bad-abv', presetId: 'custom', volumeMl: 100, abvPercent: 99, startMinutes: 0 },
    ]),
    'drink-abv',
  );
  assert.equal(
    validateBacInput(baseProfile(), [
      { id: 'bad-time', presetId: 'custom', volumeMl: 100, abvPercent: 5, startMinutes: -5 },
    ]),
    'drink-time',
  );
});

test('impairment level bands and formatters', () => {
  assert.equal(getImpairmentLevel(0), 'minimal');
  assert.equal(getImpairmentLevel(0.025), 'mild');
  assert.equal(getImpairmentLevel(0.06), 'moderate');
  assert.equal(getImpairmentLevel(0.1), 'high');
  assert.equal(getImpairmentLevel(0.18), 'severe');

  assert.equal(formatDurationHours(0), '0h 00m');
  assert.equal(formatDurationHours(2.5), '2h 30m');
  assert.equal(formatClockOffset(0), '0:00');
  assert.equal(formatClockOffset(75), '+1:15');
  assert.equal(getDrinkPreset('ipa').abvPercent, 6.8);
});
