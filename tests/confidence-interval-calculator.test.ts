import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_MEAN,
  DEFAULT_N,
  DEFAULT_SD,
  buildComparisonCsv,
  buildIntervalChartGeometry,
  buildSampleSizeChartGeometry,
  calculateOneMeanCI,
  calculateOneProportionCI,
  calculateSampleSize,
  calculateTwoMeanCI,
  logGamma,
  regularizedIncompleteBeta,
  standardNormalCdf,
  standardNormalInvCdf,
  studentTCdf,
  studentTInvCdf,
  studentTPdf,
} from '../src/apps/confidence-interval-calculator/ci.ts';

function approxEqual(actual: number, expected: number, tol: number, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg ? msg + ': ' : ''}expected ${actual} to be within ${tol} of ${expected} (diff=${Math.abs(actual - expected)})`,
  );
}

describe('Special statistical functions', () => {
  it('computes standard normal CDF and inverse CDF accurately', () => {
    approxEqual(standardNormalCdf(0), 0.5, 1e-14);
    approxEqual(standardNormalCdf(1.959963984540054), 0.975, 1e-12);
    approxEqual(standardNormalCdf(-1.959963984540054), 0.025, 1e-12);
    approxEqual(standardNormalInvCdf(0.95), 1.6448536269514722, 1e-12);
    approxEqual(standardNormalInvCdf(0.975), 1.959963984540054, 1e-12);
    approxEqual(standardNormalInvCdf(0.995), 2.5758293035489004, 1e-12);
    approxEqual(standardNormalInvCdf(0.9995), 3.2905267314919255, 1e-11);
  });

  it('computes logGamma and regularizedIncompleteBeta accurately', () => {
    approxEqual(logGamma(1), 0, 1e-13);
    approxEqual(logGamma(5), Math.log(24), 1e-12);
    approxEqual(logGamma(0.5), 0.5 * Math.log(Math.PI), 1e-12);
    approxEqual(regularizedIncompleteBeta(0, 2, 3), 0, 1e-15);
    approxEqual(regularizedIncompleteBeta(1, 2, 3), 1, 1e-15);
    approxEqual(regularizedIncompleteBeta(0.5, 2, 2), 0.5, 1e-12);
    // I_0.5(2, 5) = sum_{j=2}^{6} C(6,j) * 0.5^6 = (15+20+15+6+1)/64 = 57/64 = 0.890625
    approxEqual(regularizedIncompleteBeta(0.5, 2, 5), 57 / 64, 1e-12);
  });

  it('computes Student t PDF, CDF, and inverse CDF against exact tables', () => {
    // df = 1 (Cauchy): CDF(1) = 0.75, invCDF(0.975) = tan(0.475*pi) = 12.7062047361747
    approxEqual(studentTCdf(1, 1), 0.75, 1e-12, 't CDF df=1');
    approxEqual(studentTInvCdf(0.975, 1), 12.7062047361747, 1e-10, 't invCDF df=1');
    // df = 2: invCDF(0.975) = 4.302652729749464
    approxEqual(studentTInvCdf(0.975, 2), 4.302652729749464, 1e-10, 't invCDF df=2');
    // df = 5: invCDF(0.975) = 2.5705818356363146
    approxEqual(studentTInvCdf(0.975, 5), 2.5705818356363146, 1e-9, 't invCDF df=5');
    // df = 10: invCDF(0.975) = 2.2281388519862735
    approxEqual(studentTInvCdf(0.975, 10), 2.2281388519862735, 1e-9, 't invCDF df=10');
    // df = 24: invCDF(0.975) = 2.063898561628021
    approxEqual(studentTInvCdf(0.975, 24), 2.063898561628021, 1e-9, 't invCDF df=24');
    // df = 29: invCDF(0.995) = 2.756385903670335
    approxEqual(studentTInvCdf(0.995, 29), 2.756385903670335, 1e-9, 't invCDF df=29');
    // Fractional df (Welch-Satterthwaite) round-trip
    const dfFrac = 54.6873;
    const tCrit = studentTInvCdf(0.975, dfFrac);
    approxEqual(studentTCdf(tCrit, dfFrac), 0.975, 1e-11, 'fractional df round-trip');
    // Symmetry
    approxEqual(studentTInvCdf(0.025, 24), -studentTInvCdf(0.975, 24), 1e-12);
    assert.ok(studentTPdf(0, 24) > studentTPdf(2, 24));
    // Huge df approaches standard normal
    approxEqual(studentTInvCdf(0.975, 1e8), 1.959963984540054, 1e-9);
  });
});

describe('One-Sample Mean CI', () => {
  it('matches the worked default example (x̄=100, s=15, n=25, 95%, t)', () => {
    const res = calculateOneMeanCI({
      meanRaw: String(DEFAULT_MEAN),
      sdRaw: String(DEFAULT_SD),
      nRaw: String(DEFAULT_N),
      dist: 't',
      confidencePctRaw: '95',
    });
    if (!res.ok) assert.fail(res.error);
    const v = res.value;
    assert.equal(v.df, 24);
    approxEqual(v.criticalValue, 2.0639, 1e-4);
    approxEqual(v.standardError, 3.0, 1e-12);
    approxEqual(v.marginOfError, 6.1917, 1e-4);
    approxEqual(v.lower, 93.8083, 1e-4);
    approxEqual(v.upper, 106.1917, 1e-4);
    approxEqual(v.width, 12.3834, 1e-4);
    assert.equal(v.isSmallSampleZWarning, false);
    assert.equal(v.comparison.length, 5);
    assert.equal(v.comparison.find((r) => r.isCurrent)?.confidence, 0.95);
  });

  it('computes z-interval and flags small sample warning when n < 30', () => {
    const res = calculateOneMeanCI({
      meanRaw: '100',
      sdRaw: '15',
      nRaw: '25',
      dist: 'z',
      confidencePctRaw: '95',
    });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.df, null);
    approxEqual(res.value.criticalValue, 1.96, 1e-4);
    approxEqual(res.value.marginOfError, 5.8799, 1e-4);
    assert.equal(res.value.isSmallSampleZWarning, true);
  });

  it('supports custom confidence levels and rejects invalid inputs', () => {
    const custom = calculateOneMeanCI({
      meanRaw: '50',
      sdRaw: '10',
      nRaw: '100',
      dist: 't',
      confidencePctRaw: '97.5',
    });
    if (!custom.ok) assert.fail(custom.error);
    assert.equal(custom.value.comparison.some((r) => r.isCurrent), false);

    const nOneT = calculateOneMeanCI({
      meanRaw: '10',
      sdRaw: '2',
      nRaw: '1',
      dist: 't',
      confidencePctRaw: '95',
    });
    assert.equal(nOneT.ok, false);
    if (!nOneT.ok) assert.equal(nOneT.error, 'n_min_two');

    const badSd = calculateOneMeanCI({
      meanRaw: '10',
      sdRaw: '0',
      nRaw: '20',
      dist: 't',
      confidencePctRaw: '95',
    });
    assert.equal(badSd.ok, false);
    if (!badSd.ok) assert.equal(badSd.error, 'sd_out_of_range');

    const badConf = calculateOneMeanCI({
      meanRaw: '10',
      sdRaw: '2',
      nRaw: '20',
      dist: 't',
      confidencePctRaw: '100',
    });
    assert.equal(badConf.ok, false);
    if (!badConf.ok) assert.equal(badConf.error, 'confidence_out_of_range');
  });
});

describe('One-Sample Proportion CI', () => {
  it('computes Wilson Score, Wald, and Agresti-Coull intervals for x=60, n=100, 95%', () => {
    const wilson = calculateOneProportionCI({
      successesRaw: '60',
      trialsRaw: '100',
      method: 'wilson',
      confidencePctRaw: '95',
    });
    if (!wilson.ok) assert.fail(wilson.error);
    approxEqual(wilson.value.pHat, 0.6, 1e-12);
    // Exact Wilson 95% for 60/100: [0.501996..., 0.690634...]
    approxEqual(wilson.value.lower, 0.502, 1e-4);
    approxEqual(wilson.value.upper, 0.6906, 1e-4);
    assert.equal(wilson.value.isBoundary, false);
    assert.equal(wilson.value.isSmallCountWarning, false);

    const wald = calculateOneProportionCI({
      successesRaw: '60',
      trialsRaw: '100',
      method: 'wald',
      confidencePctRaw: '95',
    });
    if (!wald.ok) assert.fail(wald.error);
    approxEqual(wald.value.lower, 0.504, 1e-4);
    approxEqual(wald.value.upper, 0.696, 1e-4);

    const ac = calculateOneProportionCI({
      successesRaw: '60',
      trialsRaw: '100',
      method: 'agrestiCoull',
      confidencePctRaw: '95',
    });
    if (!ac.ok) assert.fail(ac.error);
    assert.ok(ac.value.lower > 0.501 && ac.value.lower < 0.504);
    assert.ok(ac.value.upper > 0.69 && ac.value.upper < 0.692);
  });

  it('handles x=0 and x=n boundary cases gracefully with Wilson Score', () => {
    const zero = calculateOneProportionCI({
      successesRaw: '0',
      trialsRaw: '50',
      method: 'wilson',
      confidencePctRaw: '95',
    });
    if (!zero.ok) assert.fail(zero.error);
    assert.equal(zero.value.lower, 0);
    // z^2 / (n + z^2) = 3.8414588 / 53.8414588 = 0.0713476
    approxEqual(zero.value.upper, 0.07135, 1e-4);
    assert.equal(zero.value.isBoundary, true);
    assert.equal(zero.value.isSmallCountWarning, true);

    const all = calculateOneProportionCI({
      successesRaw: '50',
      trialsRaw: '50',
      method: 'wilson',
      confidencePctRaw: '95',
    });
    if (!all.ok) assert.fail(all.error);
    approxEqual(all.value.lower, 1 - 0.07135, 1e-4);
    assert.equal(all.value.upper, 1);
    assert.equal(all.value.isBoundary, true);

    const acZero = calculateOneProportionCI({
      successesRaw: '0',
      trialsRaw: '50',
      method: 'agrestiCoull',
      confidencePctRaw: '95',
    });
    if (!acZero.ok) assert.fail(acZero.error);
    assert.equal(acZero.value.lower, 0);
    assert.ok(acZero.value.upper > 0.05 && acZero.value.upper < 0.12);
  });

  it('rejects successes > trials or non-integer counts', () => {
    const tooMany = calculateOneProportionCI({
      successesRaw: '101',
      trialsRaw: '100',
      method: 'wilson',
      confidencePctRaw: '95',
    });
    assert.equal(tooMany.ok, false);
    if (!tooMany.ok) assert.equal(tooMany.error, 'successes_out_of_range');

    const frac = calculateOneProportionCI({
      successesRaw: '12.5',
      trialsRaw: '100',
      method: 'wilson',
      confidencePctRaw: '95',
    });
    assert.equal(frac.ok, false);
    if (!frac.ok) assert.equal(frac.error, 'successes_invalid_integer');
  });
});

describe('Two-Sample Mean CI (Welch t)', () => {
  it('computes exact Welch-Satterthwaite df, CI, and zero-exclusion flag', () => {
    const res = calculateTwoMeanCI({
      mean1Raw: '54.2',
      sd1Raw: '8.5',
      n1Raw: '30',
      mean2Raw: '48.8',
      sd2Raw: '9.2',
      n2Raw: '28',
      confidencePctRaw: '95',
    });
    if (!res.ok) assert.fail(res.error);
    const v = res.value;
    approxEqual(v.diff, 5.4, 1e-12);
    // v1 = 72.25/30 = 2.408333..., v2 = 84.64/28 = 3.022857...
    const v1 = (8.5 * 8.5) / 30;
    const v2 = (9.2 * 9.2) / 28;
    const expectedSe = Math.sqrt(v1 + v2);
    const expectedDf =
      Math.pow(v1 + v2, 2) / ((v1 * v1) / 29 + (v2 * v2) / 27);
    approxEqual(v.standardError, expectedSe, 1e-12);
    approxEqual(v.df, expectedDf, 1e-10);
    assert.equal(v.containsZero, false);
    assert.ok(v.lower > 0 && v.upper > v.lower);
  });

  it('detects when 0 is inside the confidence interval', () => {
    const res = calculateTwoMeanCI({
      mean1Raw: '50',
      sd1Raw: '10',
      n1Raw: '20',
      mean2Raw: '48',
      sd2Raw: '10',
      n2Raw: '20',
      confidencePctRaw: '95',
    });
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.containsZero, true);
    assert.ok(res.value.lower < 0 && res.value.upper > 0);
  });
});

describe('Sample Size Planner', () => {
  it('computes proportion sample size without and with FPC & response rate', () => {
    const inf = calculateSampleSize({
      kind: 'proportion',
      confidencePctRaw: '95',
      pExpectedRaw: '0.5',
      sigmaRaw: '15',
      moeRaw: '3',
      populationRaw: '',
      responseRatePctRaw: '100',
    });
    if (!inf.ok) assert.fail(inf.error);
    // z^2 * 0.25 / 0.03^2 = 1067.071894... -> ceil = 1068
    assert.equal(inf.value.nInfinite, 1068);
    assert.equal(inf.value.nRequired, 1068);
    assert.equal(inf.value.nToInvite, 1068);
    assert.equal(inf.value.fpcApplied, false);

    const fpc = calculateSampleSize({
      kind: 'proportion',
      confidencePctRaw: '95',
      pExpectedRaw: '0.5',
      sigmaRaw: '15',
      moeRaw: '3',
      populationRaw: '5000',
      responseRatePctRaw: '40',
    });
    if (!fpc.ok) assert.fail(fpc.error);
    assert.equal(fpc.value.fpcApplied, true);
    // nAdjExact = 1067.071894 / (1 + 1066.071894/5000) = 879.5419 -> ceil = 880
    assert.equal(fpc.value.nRequired, 880);
    // ceil(880 / 0.40) = 2200
    assert.equal(fpc.value.nToInvite, 2200);
    assert.ok(fpc.value.fpcFactor !== null && fpc.value.fpcFactor < 1);
  });

  it('computes mean sample size accurately and validates inputs', () => {
    const res = calculateSampleSize({
      kind: 'mean',
      confidencePctRaw: '95',
      pExpectedRaw: '0.5',
      sigmaRaw: '15',
      moeRaw: '5',
      populationRaw: '',
      responseRatePctRaw: '80',
    });
    if (!res.ok) assert.fail(res.error);
    // z^2 * 225 / 25 = 3.84145882 * 9 = 34.5731 -> ceil = 35
    assert.equal(res.value.nRequired, 35);
    // ceil(35 / 0.8) = 44
    assert.equal(res.value.nToInvite, 44);

    const badPop = calculateSampleSize({
      kind: 'proportion',
      confidencePctRaw: '95',
      pExpectedRaw: '0.5',
      sigmaRaw: '15',
      moeRaw: '3',
      populationRaw: '1',
      responseRatePctRaw: '100',
    });
    assert.equal(badPop.ok, false);
    if (!badPop.ok) assert.equal(badPop.error, 'population_invalid');

    const badResp = calculateSampleSize({
      kind: 'proportion',
      confidencePctRaw: '95',
      pExpectedRaw: '0.5',
      sigmaRaw: '15',
      moeRaw: '3',
      populationRaw: '',
      responseRatePctRaw: '0',
    });
    assert.equal(badResp.ok, false);
    if (!badResp.ok) assert.equal(badResp.error, 'response_rate_out_of_range');
  });
});

describe('Geometry & CSV builders', () => {
  it('builds interval SVG geometry and CSV comparison cleanly', () => {
    const meanRes = calculateOneMeanCI({
      meanRaw: '100',
      sdRaw: '15',
      nRaw: '25',
      dist: 't',
      confidencePctRaw: '95',
    });
    if (!meanRes.ok) assert.fail(meanRes.error);
    const geo = buildIntervalChartGeometry(meanRes.value);
    assert.equal(geo.bars.length, 4);
    assert.ok(geo.activeLowerX < geo.estimateX && geo.estimateX < geo.activeUpperX);
    assert.ok(geo.ticks.length >= 3);
    const csv = buildComparisonCsv(meanRes.value);
    assert.ok(csv.startsWith('confidence_level,t_critical,margin_of_error,lower_bound,upper_bound,width\n'));
    assert.equal(csv.split('\n').length, 6);

    const ssRes = calculateSampleSize({
      kind: 'proportion',
      confidencePctRaw: '95',
      pExpectedRaw: '0.5',
      sigmaRaw: '15',
      moeRaw: '3',
      populationRaw: '5000',
      responseRatePctRaw: '50',
    });
    if (!ssRes.ok) assert.fail(ssRes.error);
    const ssGeo = buildSampleSizeChartGeometry(ssRes.value);
    assert.equal(ssGeo.bars.length, 5);
    assert.ok(ssGeo.bars[4].nRequired > ssGeo.bars[0].nRequired);
    const ssCsv = buildComparisonCsv(ssRes.value);
    assert.ok(ssCsv.startsWith('confidence_level,z_critical,n_infinite,n_required,n_to_invite\n'));
  });
});
