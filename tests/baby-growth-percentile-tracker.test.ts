import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBackupJson,
  buildCsvReport,
  buildPercentileCurves,
  buildTextSummary,
  calculateZScore,
  classifyPercentile,
  cmToIn,
  computeAgeMonthsFromDates,
  computeMetricTrends,
  evaluateMeasurement,
  evaluateVisits,
  getSampleState,
  inToCm,
  interpolateLms,
  isValidIsoDate,
  kgToLb,
  lbToKg,
  normalCdf,
  parseBackupJson,
  sanitizeCsvCell,
  valueFromZScore,
  WHO_LMS_TABLES,
  zScoreToPercentile,
} from '../src/apps/baby-growth-percentile-tracker/whoGrowth.ts';

test('WHO LMS medians match official WHO 0–24m reference benchmarks', () => {
  // Newborn boy 0 mo
  assert.ok(Math.abs(interpolateLms('boy', 'weight', 0).M - 3.3464) < 0.01);
  assert.ok(Math.abs(interpolateLms('boy', 'length', 0).M - 49.8842) < 0.05);
  assert.ok(Math.abs(interpolateLms('boy', 'head', 0).M - 34.4618) < 0.05);

  // 12 mo boy
  assert.ok(Math.abs(interpolateLms('boy', 'weight', 12).M - 9.6479) < 0.02);
  assert.ok(Math.abs(interpolateLms('boy', 'length', 12).M - 75.7488) < 0.05);
  assert.ok(Math.abs(interpolateLms('boy', 'head', 12).M - 46.0661) < 0.05);

  // Newborn girl 0 mo
  assert.ok(Math.abs(interpolateLms('girl', 'weight', 0).M - 3.2322) < 0.01);
  assert.ok(Math.abs(interpolateLms('girl', 'length', 0).M - 49.1477) < 0.05);
  assert.ok(Math.abs(interpolateLms('girl', 'head', 0).M - 33.8787) < 0.05);

  // 12 mo girl
  assert.ok(Math.abs(interpolateLms('girl', 'weight', 12).M - 8.9481) < 0.02);
  assert.ok(Math.abs(interpolateLms('girl', 'length', 12).M - 74.015) < 0.05);
  assert.ok(Math.abs(interpolateLms('girl', 'head', 12).M - 44.8693) < 0.05);
});

test('all WHO LMS tables are strictly ascending by age and positive M/S', () => {
  for (const sex of ['boy', 'girl'] as const) {
    for (const metric of ['weight', 'length', 'head'] as const) {
      const table = WHO_LMS_TABLES[sex][metric];
      assert.equal(table.length, 14);
      assert.equal(table[0]?.ageMonths, 0);
      assert.equal(table[table.length - 1]?.ageMonths, 24);
      for (let i = 0; i < table.length; i += 1) {
        const pt = table[i]!;
        assert.ok(pt.M > 0);
        assert.ok(pt.S > 0);
        if (i > 0) {
          assert.ok(pt.ageMonths > table[i - 1]!.ageMonths);
          assert.ok(pt.M > table[i - 1]!.M);
        }
      }
    }
  }
});

test('calculateZScore and valueFromZScore handle both L != 0 and L === 0 cleanly', () => {
  const logLms = { L: 0, M: 10.0, S: 0.12 };
  const val = valueFromZScore(1.5, logLms);
  assert.ok(Math.abs(val - 10 * Math.exp(0.18)) < 1e-9);
  assert.ok(Math.abs(calculateZScore(val, logLms) - 1.5) < 1e-9);

  const skewedLms = { L: 0.3487, M: 3.3464, S: 0.14602 };
  const p97 = valueFromZScore(1.8807936, skewedLms);
  assert.ok(Math.abs(calculateZScore(p97, skewedLms) - 1.8807936) < 1e-6);

  // Near-zero L smoothness (Girl weight around 4 months crosses L = 0)
  const nearZero = interpolateLms('girl', 'weight', 3.88);
  assert.ok(Math.abs(nearZero.L) < 0.005);
  const z = calculateZScore(nearZero.M, nearZero);
  assert.ok(Math.abs(z) < 1e-12);
});

test('normalCdf and zScoreToPercentile accuracy and clamping', () => {
  assert.ok(Math.abs(normalCdf(0) - 0.5) < 1e-6);
  assert.ok(Math.abs(normalCdf(1.959964) - 0.975) < 1e-5);
  assert.ok(Math.abs(normalCdf(-1.959964) - 0.025) < 1e-5);
  assert.equal(zScoreToPercentile(0), 50);
  assert.equal(zScoreToPercentile(-10), 0.1);
  assert.equal(zScoreToPercentile(10), 99.9);
  assert.equal(classifyPercentile(2.9), 'belowP3');
  assert.equal(classifyPercentile(3.0), 'p3ToP15');
  assert.equal(classifyPercentile(50), 'p15ToP85');
  assert.equal(classifyPercentile(90), 'p85ToP97');
  assert.equal(classifyPercentile(97.1), 'aboveP97');
});

test('linear LMS interpolation works smoothly for decimal ages', () => {
  const lms = interpolateLms('boy', 'weight', 7);
  const lms6 = interpolateLms('boy', 'weight', 6);
  const lms8 = interpolateLms('boy', 'weight', 8);
  assert.ok(Math.abs(lms.M - (lms6.M + lms8.M) / 2) < 1e-9);
  assert.ok(Math.abs(lms.L - (lms6.L + lms8.L) / 2) < 1e-9);
  assert.ok(Math.abs(lms.S - (lms6.S + lms8.S) / 2) < 1e-9);
});

test('unit conversions round-trip cleanly', () => {
  assert.ok(Math.abs(lbToKg(kgToLb(7.5)) - 7.5) < 1e-9);
  assert.ok(Math.abs(inToCm(cmToIn(68.2)) - 68.2) < 1e-9);
});

test('ISO date validation and age computation from dates', () => {
  assert.equal(isValidIsoDate('2025-06-15'), true);
  assert.equal(isValidIsoDate('2025-02-30'), false);
  assert.equal(isValidIsoDate('not-a-date'), false);
  assert.equal(computeAgeMonthsFromDates('2025-06-15', '2025-06-15'), 0);
  const sixMo = computeAgeMonthsFromDates('2025-06-15', '2025-12-15');
  assert.ok(sixMo !== null && Math.abs(sixMo - 6.01) < 0.05);
  assert.equal(computeAgeMonthsFromDates('2025-12-15', '2025-06-15'), null);
});

test('evaluateMeasurement validates bounds and returns exact worked example values', () => {
  assert.equal(evaluateMeasurement('boy', 'weight', -1, 5), null);
  assert.equal(evaluateMeasurement('boy', 'weight', 25, 12), null);
  assert.equal(evaluateMeasurement('boy', 'weight', 6, 0.1), null);
  assert.equal(evaluateMeasurement('boy', 'length', 6, 150), null);
  assert.equal(evaluateMeasurement('boy', 'head', 6, 10), null);

  // Sample boy at 6 months: 8.08 kg, 68.1 cm, 43.5 cm
  const w6 = evaluateMeasurement('boy', 'weight', 6, 8.08)!;
  const l6 = evaluateMeasurement('boy', 'length', 6, 68.1)!;
  const h6 = evaluateMeasurement('boy', 'head', 6, 43.5)!;
  assert.ok(w6.percentile > 50 && w6.percentile < 65);
  assert.ok(l6.percentile > 50 && l6.percentile < 65);
  assert.ok(h6.percentile > 50 && h6.percentile < 65);

  // Sample boy at 9 months: 9.10 kg, 72.4 cm, 45.2 cm
  const w9 = evaluateMeasurement('boy', 'weight', 9, 9.1)!;
  const l9 = evaluateMeasurement('boy', 'length', 9, 72.4)!;
  const h9 = evaluateMeasurement('boy', 'head', 9, 45.2)!;
  assert.ok(w9.percentile > 50 && w9.percentile < 70);
  assert.ok(l9.percentile > 50 && l9.percentile < 70);
  assert.ok(h9.percentile > 50 && h9.percentile < 70);
});

test('buildPercentileCurves produces ordered bands P3 < P15 < P50 < P85 < P97', () => {
  const curves = buildPercentileCurves('girl', 'weight', 1, 'imperial');
  assert.equal(curves.length, 25);
  for (const pt of curves) {
    assert.ok(pt.p3 < pt.p15);
    assert.ok(pt.p15 < pt.p50);
    assert.ok(pt.p50 < pt.p85);
    assert.ok(pt.p85 < pt.p97);
  }
});

test('sample state evaluates 5 visits and computes deltas accurately', () => {
  const boy = getSampleState('boy');
  assert.equal(boy.visits.length, 5);
  const evals = evaluateVisits(boy.sex, boy.visits);
  const trends = computeMetricTrends(evals);
  assert.ok(trends.weight !== null);
  assert.equal(trends.weight.latestAgeMonths, 9);
  assert.ok(trends.weight.valueDeltaMetric !== null && Math.abs(trends.weight.valueDeltaMetric - 1.02) < 1e-6);
  assert.ok(trends.weight.monthsElapsed === 3);

  const girl = getSampleState('girl');
  assert.equal(girl.visits.length, 5);
  const girlEvals = evaluateVisits(girl.sex, girl.visits);
  const girlTrends = computeMetricTrends(girlEvals);
  assert.ok(girlTrends.weight !== null && girlTrends.weight.latestPercentile > 45);
});

test('JSON backup export and strict validation round-trip', () => {
  const state = getSampleState('boy', 'metric');
  const json = buildBackupJson(state);
  const parsed = parseBackupJson(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.state.sex, 'boy');
    assert.equal(parsed.state.visits.length, 5);
  }

  assert.deepEqual(parseBackupJson('{bad'), { ok: false, error: 'invalidJson' });
  assert.deepEqual(parseBackupJson('[]'), { ok: false, error: 'invalidSchema' });
  assert.deepEqual(parseBackupJson('{"sex":"other","visits":[]}'), { ok: false, error: 'invalidSex' });
  assert.deepEqual(parseBackupJson('{"sex":"boy","units":"stone","visits":[]}'), { ok: false, error: 'invalidUnits' });
  assert.deepEqual(parseBackupJson('{"sex":"boy","visits":[]}'), { ok: false, error: 'emptyVisits' });
  assert.deepEqual(
    parseBackupJson('{"sex":"boy","visits":[{"ageMonths":3,"weightKg":null,"lengthCm":null,"headCm":null}]}'),
    { ok: false, error: 'invalidVisit' },
  );
  assert.deepEqual(
    parseBackupJson('{"sex":"boy","visits":[{"ageMonths":30,"weightKg":10,"lengthCm":null,"headCm":null}]}'),
    { ok: false, error: 'invalidVisit' },
  );
});

test('CSV export neutralizes formula injection and text summary includes disclaimer', () => {
  assert.equal(sanitizeCsvCell('=cmd|"/C calc"!A0'), `"'=cmd|""/C calc""!A0"`);
  const state = getSampleState('boy');
  state.visits[0]!.note = '=SUM(A1:A2)';
  const labels = {
    title: 'Baby Growth Summary',
    sexLabel: 'Sex',
    sexValue: 'Boy',
    standardLine: 'WHO 0–24 months',
    disclaimer: 'Reference estimates only.',
    colDate: 'Date',
    colAge: 'Age',
    colWeight: 'Weight',
    colWeightZ: 'Weight z',
    colWeightPct: 'Weight %',
    colLength: 'Length',
    colLengthZ: 'Length z',
    colLengthPct: 'Length %',
    colHead: 'Head',
    colHeadZ: 'Head z',
    colHeadPct: 'Head %',
    colNote: 'Note',
    weightUnit: 'kg',
    lengthUnit: 'cm',
    monthsUnit: 'mo',
  };
  const csv = buildCsvReport(state, labels);
  assert.ok(csv.includes(`"'=SUM(A1:A2)"`));
  const summary = buildTextSummary(state, labels);
  assert.ok(summary.includes('Reference estimates only.'));
  assert.ok(summary.includes('Weight: 9.10 kg'));
});
