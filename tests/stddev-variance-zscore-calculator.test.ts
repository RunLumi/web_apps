import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DATASET_PRESETS,
  MAX_DATA_POINTS,
  MAX_INPUT_LENGTH,
  buildDeviationsCsv,
  classifyEmpiricalBand,
  computeStatistics,
  computeValueFromZScore,
  computeZScoreFromValue,
  erf,
  inverseNormalCdf,
  normalCdf,
  normalPdf,
  parseDataset,
  parseSingleNumber,
} from '../src/apps/stddev-variance-zscore-calculator/stats.ts';

const approx = (actual: number, expected: number, eps = 1e-6, msg?: string) => {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    msg ?? `Expected ${actual} to be within ${eps} of ${expected}`,
  );
};

test('worked textbook example [2, 4, 4, 4, 5, 5, 7, 9] matches exact statistics', () => {
  const parsed = parseDataset('2, 4, 4, 4, 5, 5, 7, 9');
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const s = computeStatistics(parsed.values);
  assert.equal(s.count, 8);
  assert.equal(s.sum, 40);
  assert.equal(s.mean, 5);
  approx(s.sumSquaredDeviations, 32, 1e-12);

  approx(s.variancePopulation, 4, 1e-12);
  approx(s.stddevPopulation, 2, 1e-12);
  approx(s.semPopulation, 2 / Math.sqrt(8), 1e-12);
  approx(s.cvPopulation ?? 0, 0.4, 1e-12);

  approx(s.varianceSample ?? 0, 32 / 7, 1e-12);
  approx(s.stddevSample ?? 0, Math.sqrt(32 / 7), 1e-12);
  approx(s.semSample ?? 0, Math.sqrt(32 / 7) / Math.sqrt(8), 1e-12);

  assert.equal(s.median, 4.5);
  assert.deepEqual(s.modes, [4]);
  assert.equal(s.modeFrequency, 3);
  assert.equal(s.min, 2);
  assert.equal(s.max, 9);
  assert.equal(s.range, 7);

  // Linear interpolation quartiles (R type 7 / Excel PERCENTILE.INC)
  assert.equal(s.q1, 4);
  assert.equal(s.q3, 5.5);
  assert.equal(s.iqr, 1.5);
  assert.equal(s.lowerFence, 1.75);
  assert.equal(s.upperFence, 7.75);
  assert.deepEqual(s.outliers, [9]);
  assert.deepEqual(s.extremeOutliers, []);
  assert.equal(s.whiskerLow, 2);
  assert.equal(s.whiskerHigh, 7);

  // Probe x = 7 under population and sample modes
  const popProbe = computeZScoreFromValue(7, s.mean, s.stddevPopulation);
  assert.ok(popProbe);
  approx(popProbe.z, 1, 1e-12);
  approx(popProbe.cdfLower, 0.8413447, 1e-6);
  approx(popProbe.cdfUpper, 0.1586553, 1e-6);
  assert.equal(popProbe.band, '1sigma');

  const sampleProbe = computeZScoreFromValue(7, s.mean, s.stddevSample!);
  assert.ok(sampleProbe);
  approx(sampleProbe.z, 2 / Math.sqrt(32 / 7), 1e-10);
  approx(sampleProbe.percentile, 82.52, 0.02);

  // Step-by-step deviations table
  assert.equal(s.rows.length, 8);
  assert.equal(s.rows[0].value, 2);
  assert.equal(s.rows[0].deviation, -3);
  assert.equal(s.rows[0].squaredDeviation, 9);
  approx(s.rows[0].zPopulation ?? 0, -1.5, 1e-12);
  assert.equal(s.rows[0].isOutlier, false);
  assert.equal(s.rows[7].value, 9);
  assert.equal(s.rows[7].deviation, 4);
  assert.equal(s.rows[7].squaredDeviation, 16);
  approx(s.rows[7].zPopulation ?? 0, 2, 1e-12);
  assert.equal(s.rows[7].isOutlier, true);
});

test('Welford algorithm stays numerically stable with huge offsets', () => {
  const shifted = [1e9 + 1, 1e9 + 2, 1e9 + 3];
  const s = computeStatistics(shifted);
  assert.equal(s.mean, 1e9 + 2);
  approx(s.sumSquaredDeviations, 2, 1e-9);
  approx(s.varianceSample ?? 0, 1, 1e-9);
  approx(s.stddevSample ?? 0, 1, 1e-9);
  approx(s.variancePopulation, 2 / 3, 1e-9);
  approx(s.stddevPopulation, Math.sqrt(2 / 3), 1e-9);

  const huge = [1e12 + 10, 1e12 + 20, 1e12 + 30];
  const sh = computeStatistics(huge);
  assert.equal(sh.mean, 1e12 + 20);
  approx(sh.varianceSample ?? 0, 100, 1e-4);
  approx(sh.stddevSample ?? 0, 10, 1e-4);
});

test('skewness and excess kurtosis match standard formulas', () => {
  const uniform = computeStatistics([1, 2, 3, 4, 5]);
  approx(uniform.skewnessPopulation ?? 1, 0, 1e-12);
  approx(uniform.skewnessSample ?? 1, 0, 1e-12);
  approx(uniform.excessKurtosisPopulation ?? 0, -1.3, 1e-12);
  approx(uniform.excessKurtosisSample ?? 0, -1.2, 1e-12);

  const rightSkew = computeStatistics([1, 2, 2, 3, 10]);
  assert.ok((rightSkew.skewnessSample ?? 0) > 1.5);
  assert.ok((rightSkew.skewnessPopulation ?? 0) > 1.0);
});

test('single value, identical values, and modes edge cases', () => {
  const single = computeStatistics([42]);
  assert.equal(single.count, 1);
  assert.equal(single.mean, 42);
  assert.equal(single.variancePopulation, 0);
  assert.equal(single.stddevPopulation, 0);
  assert.equal(single.varianceSample, null);
  assert.equal(single.stddevSample, null);
  assert.equal(single.semSample, null);
  assert.equal(single.rows[0].zPopulation, null);
  assert.deepEqual(single.modes, [42]);

  const flat = computeStatistics([7, 7, 7, 7]);
  assert.equal(flat.variancePopulation, 0);
  assert.equal(flat.varianceSample, 0);
  assert.equal(flat.skewnessPopulation, null);
  assert.equal(flat.excessKurtosisSample, null);
  assert.equal(flat.bins.length, 1);
  assert.equal(flat.bins[0].count, 4);

  const unique = computeStatistics([1, 2, 3, 4]);
  assert.deepEqual(unique.modes, []);

  const bimodal = computeStatistics([1, 2, 2, 3, 4, 4, 5]);
  assert.deepEqual(bimodal.modes, [2, 4]);
  assert.equal(bimodal.modeFrequency, 2);
});

test('extreme Tukey outliers (3×IQR) are flagged accurately', () => {
  const s = computeStatistics([10, 11, 12, 12, 13, 14, 15, 50]);
  assert.ok(s.outliers.includes(50));
  assert.ok(s.extremeOutliers.includes(50));
  const row50 = s.rows.find((r) => r.value === 50);
  assert.ok(row50);
  assert.equal(row50.isOutlier, true);
  assert.equal(row50.isExtremeOutlier, true);
});

test('normal PDF, erf, CDF, inverse CDF, and reverse probe accuracy', () => {
  approx(normalPdf(0), 1 / Math.sqrt(2 * Math.PI), 1e-12);
  approx(erf(0), 0, 1e-7);
  approx(erf(-1.5), -erf(1.5), 1e-12);

  approx(normalCdf(0), 0.5, 1e-7);
  approx(normalCdf(1), 0.8413447, 1e-6);
  approx(normalCdf(-1), 0.1586553, 1e-6);
  approx(normalCdf(1.9599639845), 0.975, 1e-6);
  approx(normalCdf(2.5758293035), 0.995, 1e-6);
  approx(normalCdf(3) - normalCdf(-3), 0.9973002, 1e-6);

  for (const p of [0.001, 0.01, 0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99, 0.999]) {
    const z = inverseNormalCdf(p);
    approx(normalCdf(z), p, 1e-6, `Round-trip failed for p=${p}`);
  }

  assert.throws(() => inverseNormalCdf(0));
  assert.throws(() => inverseNormalCdf(1));

  assert.equal(classifyEmpiricalBand(0.5), '1sigma');
  assert.equal(classifyEmpiricalBand(-1), '1sigma');
  assert.equal(classifyEmpiricalBand(1.5), '2sigma');
  assert.equal(classifyEmpiricalBand(-2.5), '3sigma');
  assert.equal(classifyEmpiricalBand(3.01), 'beyond3');

  const rev = computeValueFromZScore(1.5, 100, 15);
  assert.ok(rev);
  approx(rev.x, 122.5, 1e-12);
  approx(rev.z, 1.5, 1e-12);

  assert.equal(computeZScoreFromValue(10, 10, 0), null);
  assert.equal(computeValueFromZScore(1, 10, -2), null);
});

test('dataset parsing handles Excel columns, delimiters, and invalid inputs', () => {
  const excelPaste = '10\r\n20\t30;40, 50  −60\n1.5e2';
  const ok = parseDataset(excelPaste);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.deepEqual(ok.values, [10, 20, 30, 40, 50, -60, 150]);
  }

  assert.deepEqual(parseDataset('   '), { ok: false, code: 'empty' });
  assert.equal(parseDataset('1'.repeat(MAX_INPUT_LENGTH + 1)).ok, false);

  const invalid = parseDataset('10, foo, 20, bar');
  assert.equal(invalid.ok, false);
  if (!invalid.ok) {
    assert.equal(invalid.code, 'invalid_tokens');
    assert.deepEqual(invalid.badTokens, ['foo', 'bar']);
  }

  const tooBig = parseDataset('1e16');
  assert.equal(tooBig.ok, false);
  if (!tooBig.ok) {
    assert.equal(tooBig.code, 'out_of_bounds');
  }

  const many = Array.from({ length: MAX_DATA_POINTS + 1 }, () => '1').join(' ');
  const tooMany = parseDataset(many);
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) {
    assert.equal(tooMany.code, 'too_many_points');
  }

  assert.equal(parseSingleNumber('−3.5'), -3.5);
  assert.equal(parseSingleNumber('1e3'), 1000);
  assert.equal(parseSingleNumber('abc'), null);
});

test('histogram bins conserve total count and CSV exports valid rows', () => {
  const parsed = parseDataset(DATASET_PRESETS[0].raw);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const s = computeStatistics(parsed.values);
  const binSum = s.bins.reduce((acc, b) => acc + b.count, 0);
  assert.equal(binSum, s.count);
  assert.ok(s.bins.some((b) => b.hasOutlier), 'Exam scores preset should highlight outlier bin');

  const csv = buildDeviationsCsv(s, 'sample');
  const lines = csv.split('\n');
  assert.ok(lines[0].includes('Z-Score (Sample)'));
  assert.ok(lines.some((l) => l.includes('Outlier')));
  assert.ok(lines[lines.length - 1].startsWith('Summary,'));
});

test('all preset datasets parse cleanly and produce valid stats', () => {
  for (const preset of DATASET_PRESETS) {
    const parsed = parseDataset(preset.raw);
    assert.equal(parsed.ok, true, `Preset ${preset.id} failed to parse`);
    if (!parsed.ok) continue;
    const s = computeStatistics(parsed.values);
    assert.ok(s.count >= 5);
    assert.ok(s.stddevSample !== null && s.stddevSample > 0);
    assert.ok(s.stddevPopulation > 0);
    const probe = computeZScoreFromValue(preset.defaultProbeX, s.mean, s.stddevSample);
    assert.ok(probe);
    assert.ok(probe.cdfLower >= 0 && probe.cdfLower <= 1);
  }
});
