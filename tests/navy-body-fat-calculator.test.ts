import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildSummaryText,
  calculateBodyFat,
  calculateGoalBodyFat,
  cmToIn,
  DEFAULT_INPUT,
  getAceCategory,
  getFfmiCategory,
  getNavyStandard,
  inToCm,
  kgToLb,
  lbToKg,
  PRESET_PROFILES,
} from '../src/apps/navy-body-fat-calculator/bodyFat.ts';

describe('navy-body-fat-calculator core math', () => {
  it('matches the worked male example exactly (178 cm, 78 kg, neck 38, waist 86, age 30)', () => {
    const res = calculateBodyFat(DEFAULT_INPUT);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const d = res.data;
    assert.ok(Math.abs(d.navyBodyFatPct - 17.2) < 0.05, `Expected ~17.20%, got ${d.navyBodyFatPct}`);
    assert.ok(Math.abs(d.army2023BodyFatPct - 19.77) < 0.05);
    assert.ok(Math.abs(d.ymcaBodyFatPct - 16.28) < 0.05);
    assert.ok(Math.abs(d.deurenbergBodyFatPct - 20.24) < 0.05);
    assert.ok(Math.abs(d.methodSpreadPct - 3.96) < 0.05);
    assert.equal(d.confidence, 'high');

    assert.ok(Math.abs(d.fatMassKg - 13.42) < 0.05);
    assert.ok(Math.abs(d.leanBodyMassKg - 64.58) < 0.05);
    assert.ok(Math.abs(d.ffmi - 20.38) < 0.05);
    assert.ok(Math.abs(d.normalizedFfmi - 20.5) < 0.05);
    assert.equal(d.ffmiCategory, 'aboveAverage');
    assert.equal(d.aceCategory, 'fitness');

    assert.equal(d.navyStandard.bracket, '30-39');
    assert.equal(d.navyStandard.ageMaxPct, 24);
    assert.equal(d.navyStandard.hardCapPct, 26);
    assert.equal(d.navyStandard.status, 'withinAgeStandard');
    assert.ok(Math.abs(d.navyStandard.marginPct - -6.8) < 0.05);

    assert.equal(d.goal.targetBfPct, 14);
    assert.ok(Math.abs(d.goal.targetWeightKg - 75.09) < 0.05);
    assert.ok(Math.abs(d.goal.weightDeltaKg - -2.91) < 0.05);
    assert.equal(d.goal.direction, 'lose');
  });

  it('computes the female Hodgdon-Beckett, Army 2023, YMCA, and Deurenberg presets accurately', () => {
    const res = calculateBodyFat(PRESET_PROFILES.balancedFemale);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const d = res.data;
    assert.ok(Math.abs(d.navyBodyFatPct - 26.41) < 0.05);
    assert.ok(Math.abs(d.army2023BodyFatPct - 24.87) < 0.05);
    assert.ok(Math.abs(d.ymcaBodyFatPct - 22.7) < 0.05);
    assert.ok(Math.abs(d.deurenbergBodyFatPct - 27.49) < 0.05);
    assert.equal(d.aceCategory, 'average');
    assert.equal(d.navyStandard.bracket, '22-29');
    assert.equal(d.navyStandard.ageMaxPct, 34);
    assert.equal(d.navyStandard.status, 'withinAgeStandard');
    assert.ok(Math.abs(d.leanBodyMassKg - 44.16) < 0.05);
    assert.equal(d.goal.targetBfPct, 22);
    assert.ok(d.goal.targetWeightKg < d.weightKg);
  });

  it('highlights wide spread for muscular male builds where BMI overestimates fat', () => {
    const res = calculateBodyFat(PRESET_PROFILES.muscularMale);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const d = res.data;
    assert.ok(Math.abs(d.navyBodyFatPct - 12.57) < 0.05);
    assert.ok(Math.abs(d.deurenbergBodyFatPct - 21.66) < 0.05);
    assert.equal(d.aceCategory, 'athletes');
    assert.equal(d.confidence, 'wide');
    assert.ok(d.methodSpreadPct > 8);
    assert.equal(d.ffmiCategory, 'excellent');
  });

  it('detects Navy age-standard exceedance and hard-cap exceedance correctly', () => {
    const recomp = calculateBodyFat(PRESET_PROFILES.recompFemale);
    assert.equal(recomp.ok, true);
    if (recomp.ok) {
      assert.equal(recomp.data.navyStandard.bracket, '30-39');
      assert.equal(recomp.data.navyStandard.status, 'exceedsHardCap');
      assert.equal(recomp.data.aceCategory, 'aboveAverage');
    }

    const mid = getNavyStandard(20, 24, 'male');
    assert.equal(mid.bracket, '17-21');
    assert.equal(mid.status, 'exceedsAgeStandardWithinCap');
    assert.equal(mid.marginPct, 2);

    const senior = getNavyStandard(45, 25.5, 'male');
    assert.equal(senior.bracket, '40+');
    assert.equal(senior.status, 'withinAgeStandard');
  });

  it('handles ACE and FFMI boundary thresholds cleanly for both sexes', () => {
    assert.equal(getAceCategory(5.9, 'male'), 'essential');
    assert.equal(getAceCategory(6.0, 'male'), 'athletes');
    assert.equal(getAceCategory(14.0, 'male'), 'fitness');
    assert.equal(getAceCategory(18.0, 'male'), 'average');
    assert.equal(getAceCategory(25.0, 'male'), 'aboveAverage');

    assert.equal(getAceCategory(13.9, 'female'), 'essential');
    assert.equal(getAceCategory(14.0, 'female'), 'athletes');
    assert.equal(getAceCategory(21.0, 'female'), 'fitness');
    assert.equal(getAceCategory(25.0, 'female'), 'average');
    assert.equal(getAceCategory(32.0, 'female'), 'aboveAverage');

    assert.equal(getFfmiCategory(17.9, 'male'), 'belowAverage');
    assert.equal(getFfmiCategory(24.5, 'male'), 'superior');
    assert.equal(getFfmiCategory(17.5, 'female'), 'aboveAverage');
  });

  it('round-trips metric and imperial units losslessly', () => {
    const cm = 178.4;
    const kg = 77.6;
    assert.ok(Math.abs(inToCm(cmToIn(cm)) - cm) < 1e-10);
    assert.ok(Math.abs(lbToKg(kgToLb(kg)) - kg) < 1e-10);
  });

  it('computes goal body fat solver for lose, gain, and maintain directions', () => {
    const gain = calculateGoalBodyFat(70, 63, 18, 'male');
    assert.equal(gain.direction, 'gain');
    assert.ok(Math.abs(gain.targetWeightKg - 63 / 0.82) < 1e-6);

    const maintain = calculateGoalBodyFat(75, 63, 16, 'male');
    assert.equal(maintain.direction, 'maintain');

    // Out-of-range target is safely clamped
    const clamped = calculateGoalBodyFat(75, 63, 4, 'male');
    assert.equal(clamped.targetBfPct, 10);
  });

  it('returns clear validation errors for invalid, out-of-range, and impossible measurements', () => {
    assert.deepEqual(
      calculateBodyFat({ ...DEFAULT_INPUT, age: Number.NaN }),
      { ok: false, error: 'invalidNumber' },
    );
    assert.deepEqual(
      calculateBodyFat({ ...DEFAULT_INPUT, age: 16 }),
      { ok: false, error: 'ageRange' },
    );
    assert.deepEqual(
      calculateBodyFat({ ...DEFAULT_INPUT, heightCm: 100 }),
      { ok: false, error: 'heightRange' },
    );
    assert.deepEqual(
      calculateBodyFat({ ...DEFAULT_INPUT, weightKg: 20 }),
      { ok: false, error: 'weightRange' },
    );
    assert.deepEqual(
      calculateBodyFat({ ...DEFAULT_INPUT, neckCm: 15 }),
      { ok: false, error: 'neckRange' },
    );
    assert.deepEqual(
      calculateBodyFat({ ...DEFAULT_INPUT, waistCm: 210 }),
      { ok: false, error: 'waistRange' },
    );
    assert.deepEqual(
      calculateBodyFat({ ...DEFAULT_INPUT, neckCm: 42, waistCm: 42 }),
      { ok: false, error: 'waistRange' },
    );
    assert.deepEqual(
      calculateBodyFat({ ...DEFAULT_INPUT, neckCm: 50, waistCm: 48 }),
      { ok: false, error: 'waistLessThanNeck' },
    );
    assert.deepEqual(
      calculateBodyFat({ ...PRESET_PROFILES.balancedFemale, hipCm: null }),
      { ok: false, error: 'invalidNumber' },
    );
    assert.deepEqual(
      calculateBodyFat({ ...PRESET_PROFILES.balancedFemale, hipCm: 50 }),
      { ok: false, error: 'hipRange' },
    );
    // Extreme small waist-neck delta yields invalid physiological body fat
    const extreme = calculateBodyFat({ ...DEFAULT_INPUT, neckCm: 45, waistCm: 46 });
    assert.equal(extreme.ok, false);
  });

  it('builds a clean multiline copy summary', () => {
    const text = buildSummaryText({
      title: 'US Navy Body Fat Assessment Summary',
      profileLabel: 'Profile',
      sexName: 'Male',
      ageFormatted: '30 yrs',
      measurementsFormatted: '178.0 cm, 78.0 kg',
      navyLabel: 'US Navy body fat',
      navyValueFormatted: '17.2%',
      aceCategoryName: 'Fitness',
      fatMassLabel: 'Fat mass',
      fatMassFormatted: '13.4 kg',
      lbmLabel: 'Lean body mass',
      lbmFormatted: '64.6 kg',
      ffmiLabel: 'FFMI',
      ffmiFormatted: '20.4 / 20.5',
      navyStandardLabel: 'US Navy standard',
      navyStandardValueFormatted: 'Within age-adjusted standard',
      comparisonLabel: '4-method check',
      armyLabel: 'US Army 2023',
      armyValueFormatted: '19.8%',
      ymcaLabel: 'YMCA',
      ymcaValueFormatted: '16.3%',
      deurenbergLabel: 'Deurenberg',
      deurenbergValueFormatted: '20.2%',
      goalLabel: 'Goal solver',
      goalValueFormatted: '14.0% -> 75.1 kg (−2.9 kg)',
    });
    assert.match(text, /17\.2%/);
    assert.match(text, /75\.1 kg/);
    assert.equal(text.split('\n').length, 8);
  });
});
