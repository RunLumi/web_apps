import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvExport,
  buildTextSummary,
  calcCooperVo2,
  calcHrRatioVo2,
  calcRockportVo2,
  calcRun15Vo2,
  classifyVo2,
  danielsVdot,
  DEFAULT_INPUT,
  estimateFitnessAge,
  formatDuration,
  formatPace,
  getAgeBand,
  kgToLb,
  lbToKg,
  metersToMiles,
  milesToMeters,
  predictRaceTimeSeconds,
  roundTo,
  tanakaHrMax,
  validateAndCompute,
  type ExportLabels,
  type Vo2Input,
} from '../src/apps/vo2-max-estimator/vo2.ts';

const SAMPLE_LABELS: ExportLabels = {
  protocolName: 'Cooper 12-Minute Run',
  tierName: 'Excellent',
  sexName: 'Male',
  summaryTitle: 'VO2 Max Estimate',
  vo2Label: 'Estimated VO2 Max',
  unitVo2: 'mL/kg/min',
  tierLabel: 'Fitness Rating',
  percentileLabel: 'Percentile',
  fitnessAgeLabel: 'Fitness Age',
  ageBandLabel: 'Age Group',
  raceHeading: 'Predicted Race Times',
  zoneHeading: 'Training Pace Zones',
  distanceNames: {
    '5k': '5K',
    '10k': '10K',
    half: 'Half Marathon',
    marathon: 'Marathon',
  },
  zoneNames: {
    easy: 'Easy',
    aerobic: 'Aerobic',
    threshold: 'Threshold',
    interval: 'Interval',
    repetition: 'Repetition',
  },
  paceUnit: 'min/km',
  disclaimer: 'Educational estimate only.',
  colSection: 'Section',
  colMetric: 'Metric',
  colValue: 'Value',
  colDetail: 'Detail',
};

describe('vo2-max-estimator unit conversions', () => {
  it('converts meters/miles and kg/lb accurately', () => {
    assert.ok(Math.abs(milesToMeters(1) - 1609.344) < 1e-6);
    assert.ok(Math.abs(metersToMiles(1609.344) - 1) < 1e-6);
    assert.ok(Math.abs(lbToKg(kgToLb(75)) - 75) < 1e-6);
  });
});

describe('vo2-max-estimator core equations', () => {
  it('computes Cooper 12-minute run accurately', () => {
    // (2600 - 504.9) / 44.73 = 46.8388...
    assert.equal(roundTo(calcCooperVo2(2600), 1), 46.8);
    // (2800 - 504.9) / 44.73 = 51.309...
    assert.equal(roundTo(calcCooperVo2(2800), 1), 51.3);
    // (3000 - 504.9) / 44.73 = 55.781...
    assert.equal(roundTo(calcCooperVo2(3000), 1), 55.8);
  });

  it('computes 1.5-mile run accurately', () => {
    // 3.5 + 483 / 10.5 = 49.5
    assert.equal(roundTo(calcRun15Vo2(10.5), 1), 49.5);
    // 3.5 + 483 / 12 = 43.75 -> 43.8
    assert.equal(roundTo(calcRun15Vo2(12), 1), 43.8);
  });

  it('computes Rockport 1-mile walk (Kline et al. 1987) accurately', () => {
    // Male, age 35, 75 kg (165.3467 lb), 14:00 walk, HR 135 bpm
    const maleVal = calcRockportVo2({
      weightKg: 75,
      age: 35,
      sex: 'male',
      timeMinutes: 14,
      hrBpm: 135,
    });
    assert.equal(roundTo(maleVal, 1), 46.0);

    // Female with identical parameters is exactly 6.315 lower
    const femaleVal = calcRockportVo2({
      weightKg: 75,
      age: 35,
      sex: 'female',
      timeMinutes: 14,
      hrBpm: 135,
    });
    assert.ok(Math.abs(maleVal - femaleVal - 6.315) < 1e-6);
  });

  it('computes Uth–Sørensen heart rate ratio and Tanaka HRmax', () => {
    assert.equal(roundTo(tanakaHrMax(30), 1), 187.0);
    // 15.3 * 187 / 58 = 49.329...
    assert.equal(roundTo(calcHrRatioVo2(187, 58), 1), 49.3);
    // Measured 190 / 55 -> 52.8545...
    assert.equal(roundTo(calcHrRatioVo2(190, 55), 1), 52.9);
  });
});

describe('norms classification & fitness age', () => {
  it('maps ages to the expected age bands', () => {
    assert.equal(getAgeBand(18), '20-29');
    assert.equal(getAgeBand(29), '20-29');
    assert.equal(getAgeBand(30), '30-39');
    assert.equal(getAgeBand(45), '40-49');
    assert.equal(getAgeBand(59), '50-59');
    assert.equal(getAgeBand(60), '60+');
    assert.equal(getAgeBand(78), '60+');
  });

  it('classifies worked example accurately (male, 32, 2600 m Cooper)', () => {
    const out = validateAndCompute(DEFAULT_INPUT);
    assert.equal(out.ok, true);
    if (!out.ok) return;

    assert.equal(out.result.vo2Max, 46.8);
    assert.equal(out.result.classification.ageBand, '30-39');
    assert.equal(out.result.classification.tier, 'excellent');
    assert.equal(out.result.classification.nextTier, 'superior');
    assert.ok(
      out.result.classification.deltaToNextTier !== null &&
        out.result.classification.deltaToNextTier > 2.5 &&
        out.result.classification.deltaToNextTier < 2.8,
    );
    assert.ok(
      out.result.classification.percentile >= 70 &&
        out.result.classification.percentile <= 85,
    );
    assert.equal(out.result.classification.fitnessAgeBound, 'low');
    assert.equal(out.result.classification.fitnessAge, 20);
  });

  it('classifies every fitness tier for female 40-49', () => {
    assert.equal(classifyVo2(18, 'female', 45).tier, 'very-poor');
    assert.equal(classifyVo2(22, 'female', 45).tier, 'poor');
    assert.equal(classifyVo2(26, 'female', 45).tier, 'fair');
    assert.equal(classifyVo2(30, 'female', 45).tier, 'good');
    assert.equal(classifyVo2(35, 'female', 45).tier, 'excellent');
    assert.equal(classifyVo2(40, 'female', 45).tier, 'superior');
    assert.equal(classifyVo2(40, 'female', 45).nextTier, null);
  });

  it('estimates fitness age smoothly across bands', () => {
    const young = estimateFitnessAge(52, 'male');
    const mid = estimateFitnessAge(41.35, 'male');
    const older = estimateFitnessAge(25, 'male');
    assert.equal(young.fitnessAge, 20);
    assert.equal(young.bound, 'low');
    assert.equal(mid.fitnessAge, 45);
    assert.equal(mid.bound, null);
    assert.ok(older.fitnessAge >= 75);
  });
});

describe('Daniels VDOT race predictions & training pace zones', () => {
  it('inverts race prediction accurately back to input VDOT', () => {
    for (const targetVdot of [35, 46.8, 55, 65]) {
      const t5k = predictRaceTimeSeconds(targetVdot, 5000) / 60;
      const t10k = predictRaceTimeSeconds(targetVdot, 10000) / 60;
      const tHalf = predictRaceTimeSeconds(targetVdot, 21097.5) / 60;
      const tMar = predictRaceTimeSeconds(targetVdot, 42195) / 60;

      assert.ok(Math.abs(danielsVdot(5000, t5k) - targetVdot) < 0.01);
      assert.ok(Math.abs(danielsVdot(10000, t10k) - targetVdot) < 0.01);
      assert.ok(Math.abs(danielsVdot(21097.5, tHalf) - targetVdot) < 0.01);
      assert.ok(Math.abs(danielsVdot(42195, tMar) - targetVdot) < 0.01);

      assert.ok(t5k < t10k && t10k < tHalf && tHalf < tMar);
    }
  });

  it('orders training pace zones monotonically faster from Easy to Repetition', () => {
    const out = validateAndCompute(DEFAULT_INPUT);
    assert.equal(out.ok, true);
    if (!out.ok) return;

    const zones = out.result.trainingZones;
    assert.equal(zones.length, 5);
    for (let i = 0; i < zones.length; i++) {
      assert.ok(zones[i].fastPacePerKmSeconds < zones[i].slowPacePerKmSeconds);
      if (i > 0) {
        assert.ok(zones[i].slowPacePerKmSeconds < zones[i - 1].slowPacePerKmSeconds);
      }
    }
  });

  it('produces sensible worked-example race times for default 2600 m Cooper', () => {
    const out = validateAndCompute(DEFAULT_INPUT);
    assert.equal(out.ok, true);
    if (!out.ok) return;

    const byId = Object.fromEntries(out.result.racePredictions.map((r) => [r.id, r]));
    // 5K should be ~21 min, 10K ~44 min, Half ~1:37, Marathon ~3:21
    assert.ok(byId['5k'].timeSeconds > 1200 && byId['5k'].timeSeconds < 1320);
    assert.ok(byId['10k'].timeSeconds > 2520 && byId['10k'].timeSeconds < 2760);
    assert.ok(byId.half.timeSeconds > 5500 && byId.half.timeSeconds < 6050);
    assert.ok(byId.marathon.timeSeconds > 11600 && byId.marathon.timeSeconds < 12600);
    assert.equal(typeof formatDuration(byId['5k'].timeSeconds), 'string');
    assert.equal(typeof formatPace(byId['5k'].pacePerKmSeconds), 'string');
  });
});

describe('validation, errors, and exports', () => {
  it('validates all four protocols on valid inputs', () => {
    const protocols: Vo2Input[] = [
      { ...DEFAULT_INPUT, protocol: 'cooper', cooperDistanceMeters: 2600 },
      { ...DEFAULT_INPUT, protocol: 'run15', run15Minutes: 10, run15Seconds: 30 },
      {
        ...DEFAULT_INPUT,
        protocol: 'rockport',
        age: 35,
        weightKg: 75,
        rockportMinutes: 14,
        rockportSeconds: 0,
        rockportHrBpm: 135,
      },
      { ...DEFAULT_INPUT, protocol: 'hr-ratio', hrMaxMode: 'tanaka', age: 30, hrRest: 58 },
      { ...DEFAULT_INPUT, protocol: 'hr-ratio', hrMaxMode: 'measured', measuredHrMax: 190, hrRest: 55 },
    ];

    for (const p of protocols) {
      const out = validateAndCompute(p);
      assert.equal(out.ok, true, `Expected valid result for protocol ${p.protocol}`);
    }
  });

  it('rejects out-of-range and invalid inputs with structured issues', () => {
    const badCooper = validateAndCompute({ ...DEFAULT_INPUT, cooperDistanceMeters: 100 });
    assert.equal(badCooper.ok, false);
    if (!badCooper.ok) assert.equal(badCooper.issues[0].field, 'cooperDistanceMeters');

    const badAge = validateAndCompute({ ...DEFAULT_INPUT, age: 120 });
    assert.equal(badAge.ok, false);
    if (!badAge.ok) assert.equal(badAge.issues[0].field, 'age');

    const badRun15 = validateAndCompute({
      ...DEFAULT_INPUT,
      protocol: 'run15',
      run15Minutes: 10,
      run15Seconds: 75,
    });
    assert.equal(badRun15.ok, false);
    if (!badRun15.ok) assert.equal(badRun15.issues[0].field, 'run15Time');

    const badHr = validateAndCompute({
      ...DEFAULT_INPUT,
      protocol: 'hr-ratio',
      hrMaxMode: 'measured',
      measuredHrMax: 120,
      hrRest: 120,
    });
    assert.equal(badHr.ok, false);
    if (!badHr.ok) assert.equal(badHr.issues[0].code, 'hrRestMustBeLower');

    const impossibleRockport = validateAndCompute({
      ...DEFAULT_INPUT,
      protocol: 'rockport',
      sex: 'female',
      age: 85,
      weightKg: 200,
      rockportMinutes: 30,
      rockportSeconds: 0,
      rockportHrBpm: 200,
    });
    assert.equal(impossibleRockport.ok, false);
    if (!impossibleRockport.ok) assert.equal(impossibleRockport.issues[0].code, 'vo2OutOfRange');

    const nanInput = validateAndCompute({ ...DEFAULT_INPUT, cooperDistanceMeters: Number.NaN });
    assert.equal(nanInput.ok, false);
    if (!nanInput.ok) assert.equal(nanInput.issues[0].code, 'invalidNumber');
  });

  it('adds ageUnder20 warning for teenagers and protocolEstimateNote for HR ratio', () => {
    const teen = validateAndCompute({ ...DEFAULT_INPUT, age: 17 });
    assert.equal(teen.ok, true);
    if (teen.ok) {
      assert.equal(teen.result.classification.usedYoungerNote, true);
      assert.ok(teen.result.warnings.includes('ageUnder20'));
    }

    const hr = validateAndCompute({ ...DEFAULT_INPUT, protocol: 'hr-ratio', age: 30, hrRest: 58 });
    assert.equal(hr.ok, true);
    if (hr.ok) {
      assert.ok(hr.result.warnings.includes('protocolEstimateNote'));
      assert.equal(hr.result.effectiveHrMax, 187);
      assert.equal(hr.result.hrReserve, 129);
    }
  });

  it('builds clean text summary and properly escaped CSV export', () => {
    const out = validateAndCompute(DEFAULT_INPUT);
    assert.equal(out.ok, true);
    if (!out.ok) return;

    const text = buildTextSummary(out.result, 'metric', SAMPLE_LABELS);
    assert.ok(text.includes('46.8 mL/kg/min'));
    assert.ok(text.includes('5K:'));
    assert.ok(text.includes('Easy'));

    const csv = buildCsvExport(out.result, 'metric', {
      ...SAMPLE_LABELS,
      protocolName: 'Cooper, 12-Min "Run"',
    });
    const lines = csv.split('\n');
    assert.equal(lines.length, 14); // header + 4 summary + 4 races + 5 zones
    assert.ok(csv.includes('"Cooper, 12-Min ""Run"""'));
  });
});
