import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  buildSummaryText,
  calculateBodyMetrics,
  classifyBmi,
  classifyBri,
  classifyPonderalIndex,
  classifyWhr,
  classifyWhtr,
  cmToFtIn,
  cmToIn,
  computeBri,
  DEFAULT_INPUT,
  ftInToCm,
  inToCm,
  kgToLb,
  lbToKg,
  PRESET_LIST,
  PRESET_PROFILES,
} from '../src/apps/bmi-waist-height-calculator/bodyMetrics.ts';

function approx(actual: number, expected: number, eps = 1e-3): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

test('worked example: 175 cm, 72 kg, 82 cm waist, 98 cm hip (male)', () => {
  const globalRes = calculateBodyMetrics({
    heightCm: 175,
    weightKg: 72,
    waistCm: 82,
    hipCm: 98,
    sex: 'male',
    standard: 'global',
  });
  assert.equal(globalRes.ok, true);
  if (!globalRes.ok) return;

  const d = globalRes.data;
  approx(d.bmi, 23.5102, 1e-3);
  assert.equal(d.bmiCategory, 'normal');
  assert.equal(d.bmiGlobalCategory, 'normal');
  assert.equal(d.bmiAsianCategory, 'overweight');

  approx(d.newBmi, 23.1037, 1e-3);
  approx(d.newBmiDelta, -0.4065, 1e-3);
  assert.equal(d.newBmiCategory, 'normal');

  approx(d.whtr, 0.4686, 1e-3);
  assert.equal(d.whtrCategory, 'healthy');

  approx(d.ponderalIndex, 13.4344, 1e-3);
  assert.equal(d.ponderalCategory, 'typical');

  approx(d.bri, 2.7883, 1e-3);
  assert.equal(d.briCategory, 'healthy');

  assert.notEqual(d.whr, null);
  approx(d.whr ?? 0, 0.8367, 1e-3);
  assert.equal(d.whrCategory, 'low');

  approx(d.healthyWeightMinKg, 56.65625, 1e-3);
  approx(d.healthyWeightMaxKg, 76.25625, 1e-3);
  assert.equal(d.weightDeltaToHealthyKg, 0);

  approx(d.targetWaistMinCm, 70.0, 1e-3);
  approx(d.targetWaistMaxCm, 85.75, 1e-3);
  approx(d.halfHeightCm, 87.5, 1e-3);
  assert.equal(d.waistDeltaToHealthyCm, 0);
  assert.equal(d.disagreementFlag, false);

  const asianRes = calculateBodyMetrics({ ...DEFAULT_INPUT, standard: 'asian' });
  assert.equal(asianRes.ok, true);
  if (!asianRes.ok) return;
  assert.equal(asianRes.data.bmiCategory, 'overweight');
  approx(asianRes.data.healthyWeightMaxKg, 70.13125, 1e-3);
  approx(asianRes.data.weightDeltaToHealthyKg, -1.86875, 1e-3);
  assert.equal(asianRes.data.disagreementFlag, true);
});

test('Trefethen New BMI reduces score for tall people and raises it for shorter people', () => {
  const tall = calculateBodyMetrics(PRESET_PROFILES.tallAthlete);
  assert.equal(tall.ok, true);
  if (tall.ok) {
    assert.ok(tall.data.newBmi < tall.data.bmi);
    approx(tall.data.bmi, 24.414, 1e-2);
    approx(tall.data.newBmi, 22.905, 1e-2);
  }

  const petite = calculateBodyMetrics(PRESET_PROFILES.petiteWoman);
  assert.equal(petite.ok, true);
  if (petite.ok) {
    assert.ok(petite.data.newBmi > petite.data.bmi);
    approx(petite.data.bmi, 22.189, 1e-2);
    approx(petite.data.newBmi, 23.097, 1e-2);
  }

  // Crossover height is 1.3^2 = 1.69 m
  const crossover = calculateBodyMetrics({
    heightCm: 169,
    weightKg: 65,
    waistCm: 76,
    hipCm: null,
    sex: 'female',
    standard: 'global',
  });
  assert.equal(crossover.ok, true);
  if (crossover.ok) {
    approx(crossover.data.newBmi, crossover.data.bmi, 1e-3);
  }
});

test('WHO Global vs Asian-Pacific classification boundaries', () => {
  assert.equal(classifyBmi(18.4, 'global'), 'underweight');
  assert.equal(classifyBmi(18.5, 'global'), 'normal');
  assert.equal(classifyBmi(24.9, 'global'), 'normal');
  assert.equal(classifyBmi(25.0, 'global'), 'overweight');
  assert.equal(classifyBmi(29.9, 'global'), 'overweight');
  assert.equal(classifyBmi(30.0, 'global'), 'obese1');
  assert.equal(classifyBmi(35.0, 'global'), 'obese2');
  assert.equal(classifyBmi(40.0, 'global'), 'obese3');

  assert.equal(classifyBmi(18.4, 'asian'), 'underweight');
  assert.equal(classifyBmi(18.5, 'asian'), 'normal');
  assert.equal(classifyBmi(22.9, 'asian'), 'normal');
  assert.equal(classifyBmi(23.0, 'asian'), 'overweight');
  assert.equal(classifyBmi(24.9, 'asian'), 'overweight');
  assert.equal(classifyBmi(25.0, 'asian'), 'obese1');
  assert.equal(classifyBmi(29.9, 'asian'), 'obese1');
  assert.equal(classifyBmi(30.0, 'asian'), 'obese2');
});

test('WHtR, Ponderal, BRI, and WHR boundary classifications', () => {
  assert.equal(classifyWhtr(0.399), 'veryLow');
  assert.equal(classifyWhtr(0.4), 'healthy');
  assert.equal(classifyWhtr(0.499), 'healthy');
  assert.equal(classifyWhtr(0.5), 'increased');
  assert.equal(classifyWhtr(0.599), 'increased');
  assert.equal(classifyWhtr(0.6), 'high');

  assert.equal(classifyPonderalIndex(10.9), 'low');
  assert.equal(classifyPonderalIndex(11.0), 'typical');
  assert.equal(classifyPonderalIndex(14.0), 'typical');
  assert.equal(classifyPonderalIndex(14.1), 'elevated');

  assert.equal(classifyBri(2.4), 'low');
  assert.equal(classifyBri(2.5), 'healthy');
  assert.equal(classifyBri(4.99), 'healthy');
  assert.equal(classifyBri(5.0), 'increased');
  assert.equal(classifyBri(6.9), 'high');

  assert.equal(classifyWhr(0.89, 'male'), 'low');
  assert.equal(classifyWhr(0.9, 'male'), 'moderate');
  assert.equal(classifyWhr(0.99, 'male'), 'moderate');
  assert.equal(classifyWhr(1.0, 'male'), 'high');

  assert.equal(classifyWhr(0.79, 'female'), 'low');
  assert.equal(classifyWhr(0.8, 'female'), 'moderate');
  assert.equal(classifyWhr(0.84, 'female'), 'moderate');
  assert.equal(classifyWhr(0.85, 'female'), 'high');

  // Extreme geometry clamps safely (never NaN)
  assert.ok(Number.isFinite(computeBri(100, 350)));
});

test('optional hip omitted yields null WHR and valid result', () => {
  const res = calculateBodyMetrics({ ...DEFAULT_INPUT, hipCm: null });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.data.hipCm, null);
  assert.equal(res.data.hipIn, null);
  assert.equal(res.data.whr, null);
  assert.equal(res.data.whrCategory, null);
});

test('delta to healthy weight & target waist when underweight or overweight', () => {
  const under = calculateBodyMetrics({
    heightCm: 180,
    weightKg: 54,
    waistCm: 66,
    hipCm: null,
    sex: 'male',
    standard: 'global',
  });
  assert.equal(under.ok, true);
  if (under.ok) {
    assert.ok(under.data.weightDeltaToHealthyKg > 0);
    approx(under.data.healthyWeightMinKg, 18.5 * 1.8 * 1.8, 1e-3);
    assert.ok(under.data.waistDeltaToHealthyCm > 0);
    approx(under.data.targetWaistMinCm, 72.0, 1e-3);
  }

  const over = calculateBodyMetrics(PRESET_PROFILES.centralRisk);
  assert.equal(over.ok, true);
  if (over.ok) {
    assert.ok(over.data.weightDeltaToHealthyKg < 0);
    assert.ok(over.data.waistDeltaToHealthyCm < 0);
    assert.equal(over.data.whtrCategory, 'increased');
    assert.equal(over.data.whrCategory, 'moderate');
  }
});

test('lossless unit conversions including ft/in carry edge case', () => {
  const ftIn = cmToFtIn(175);
  assert.equal(ftIn.feet, 5);
  approx(ftIn.inches, 8.9, 1e-2);
  approx(ftInToCm(ftIn.feet, ftIn.inches), 175.006, 0.1);

  // Just below 6 ft (182.88 cm) rounds to 6 ft 0 in instead of 5 ft 12 in
  const carry = cmToFtIn(182.85);
  assert.equal(carry.feet, 6);
  assert.equal(carry.inches, 0);

  approx(inToCm(cmToIn(82)), 82, 1e-6);
  approx(lbToKg(kgToLb(72)), 72, 1e-6);
});

test('all 4 presets compute cleanly', () => {
  for (const id of PRESET_LIST) {
    const res = calculateBodyMetrics(PRESET_PROFILES[id]);
    assert.equal(res.ok, true, `Preset ${id} failed`);
  }
});

test('validation rejects invalid and out-of-bounds inputs', () => {
  assert.deepEqual(calculateBodyMetrics({ ...DEFAULT_INPUT, heightCm: Number.NaN }), {
    ok: false,
    error: 'invalidNumber',
  });
  assert.deepEqual(calculateBodyMetrics({ ...DEFAULT_INPUT, weightKg: Number.POSITIVE_INFINITY }), {
    ok: false,
    error: 'invalidNumber',
  });
  assert.deepEqual(calculateBodyMetrics({ ...DEFAULT_INPUT, heightCm: 99 }), {
    ok: false,
    error: 'heightRange',
  });
  assert.deepEqual(calculateBodyMetrics({ ...DEFAULT_INPUT, heightCm: 251 }), {
    ok: false,
    error: 'heightRange',
  });
  assert.deepEqual(calculateBodyMetrics({ ...DEFAULT_INPUT, weightKg: 24 }), {
    ok: false,
    error: 'weightRange',
  });
  assert.deepEqual(calculateBodyMetrics({ ...DEFAULT_INPUT, weightKg: 351 }), {
    ok: false,
    error: 'weightRange',
  });
  assert.deepEqual(calculateBodyMetrics({ ...DEFAULT_INPUT, waistCm: 39 }), {
    ok: false,
    error: 'waistRange',
  });
  assert.deepEqual(calculateBodyMetrics({ ...DEFAULT_INPUT, waistCm: 201 }), {
    ok: false,
    error: 'waistRange',
  });
  assert.deepEqual(calculateBodyMetrics({ ...DEFAULT_INPUT, hipCm: 49 }), {
    ok: false,
    error: 'hipRange',
  });
  assert.deepEqual(calculateBodyMetrics({ ...DEFAULT_INPUT, hipCm: 221 }), {
    ok: false,
    error: 'hipRange',
  });
});

test('buildSummaryText includes WHR line only when provided', () => {
  const withWhr = buildSummaryText({
    title: 'Summary',
    standardLabel: 'Standard',
    standardName: 'WHO Global',
    measurementsLabel: 'Measurements',
    bmiLabel: 'BMI',
    bmiCategoryName: 'Healthy',
    newBmiLabel: 'New BMI',
    whtrLabel: 'WHtR',
    whtrCategoryName: 'Healthy',
    ponderalLabel: 'Ponderal',
    briLabel: 'BRI',
    whrLabel: 'WHR',
    whrCategoryName: 'Low',
    healthyWeightLabel: 'Healthy weight',
    targetWaistLabel: 'Target waist',
    halfHeightLabel: 'Half height',
    weightUnit: 'kg',
    lengthUnit: 'cm',
    heightFormatted: '175.0 cm',
    weightFormatted: '72.0 kg',
    waistFormatted: 'Waist 82.0 cm',
    hipFormatted: 'Hip 98.0 cm',
    healthyWeightRangeFormatted: '56.7–76.3',
    targetWaistRangeFormatted: '70.0–85.8',
    halfHeightFormatted: '87.5',
    bmiFormatted: '23.5',
    newBmiFormatted: '23.1',
    whtrFormatted: '0.47',
    ponderalFormatted: '13.4',
    briFormatted: '2.79',
    whrFormatted: '0.84',
  });
  assert.ok(withWhr.includes('WHR: 0.84 (Low)'));
  assert.ok(withWhr.includes('Hip 98.0 cm'));

  const withoutWhr = buildSummaryText({
    title: 'Summary',
    standardLabel: 'Standard',
    standardName: 'WHO Global',
    measurementsLabel: 'Measurements',
    bmiLabel: 'BMI',
    bmiCategoryName: 'Healthy',
    newBmiLabel: 'New BMI',
    whtrLabel: 'WHtR',
    whtrCategoryName: 'Healthy',
    ponderalLabel: 'Ponderal',
    briLabel: 'BRI',
    whrLabel: 'WHR',
    whrCategoryName: '',
    healthyWeightLabel: 'Healthy weight',
    targetWaistLabel: 'Target waist',
    halfHeightLabel: 'Half height',
    weightUnit: 'kg',
    lengthUnit: 'cm',
    heightFormatted: '175.0 cm',
    weightFormatted: '72.0 kg',
    waistFormatted: 'Waist 82.0 cm',
    hipFormatted: null,
    healthyWeightRangeFormatted: '56.7–76.3',
    targetWaistRangeFormatted: '70.0–85.8',
    halfHeightFormatted: '87.5',
    bmiFormatted: '23.5',
    newBmiFormatted: '23.1',
    whtrFormatted: '0.47',
    ponderalFormatted: '13.4',
    briFormatted: '2.79',
    whrFormatted: null,
  });
  assert.ok(!withoutWhr.includes('WHR:'));
  assert.ok(!withoutWhr.includes('Hip'));
});

test('EN and VI locales have exact ui parity and zero forbidden strings', () => {
  const en = JSON.parse(
    readFileSync(new URL('../src/apps/bmi-waist-height-calculator/locales/en.json', import.meta.url), 'utf8'),
  ) as { ui: Record<string, string>; steps: string[]; faqs: { q: string; a: string }[] };
  const vi = JSON.parse(
    readFileSync(new URL('../src/apps/bmi-waist-height-calculator/locales/vi.json', import.meta.url), 'utf8'),
  ) as { ui: Record<string, string>; steps: string[]; faqs: { q: string; a: string }[] };

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(enKeys, viKeys);
  assert.equal(en.steps.length, 3);
  assert.equal(vi.steps.length, 3);
  assert.equal(en.faqs.length, 3);
  assert.equal(vi.faqs.length, 3);

  for (const [langName, doc] of [
    ['en', en],
    ['vi', vi],
  ] as const) {
    const raw = JSON.stringify(doc);
    assert.ok(!/\bTODO\b/i.test(raw), `${langName} contains TODO`);
    assert.ok(!/noindex/i.test(raw), `${langName} contains noindex`);
    assert.ok(!/https?:\/\//i.test(raw), `${langName} contains external URL`);
    for (const [k, v] of Object.entries(doc.ui)) {
      assert.ok(v.trim().length > 0, `${langName}.ui.${k} is empty`);
    }
  }
});
