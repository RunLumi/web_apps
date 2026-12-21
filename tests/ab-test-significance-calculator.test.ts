import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRESETS,
  bayesianProbBBeatsA,
  buildCsv,
  csvCell,
  erf,
  erfc,
  formatPValueExact,
  normalCdf,
  normalInv,
  regularizedBeta,
  sampleSizePerVariant,
  srmChiSquared,
  wilsonInterval,
  zTestTwoProportions,
} from '../src/apps/ab-test-significance-calculator/stats.ts';

function approxEqual(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

test('erf, erfc, normalCdf, and normalInv match high-precision references', () => {
  approxEqual(erf(0), 0, 1e-12, 'erf(0)');
  approxEqual(erf(1), 0.8427007929497149, 1e-12, 'erf(1)');
  approxEqual(erf(-1), -0.8427007929497149, 1e-12, 'erf(-1)');
  approxEqual(erf(3), 0.9999779095030014, 1e-12, 'erf(3)');
  approxEqual(erfc(3), 2.209049699858544e-5, 1e-12, 'erfc(3)');
  approxEqual(erfc(5), 1.537459794428035e-12, 1e-15, 'erfc(5)');

  approxEqual(normalCdf(0), 0.5, 1e-12, 'normalCdf(0)');
  approxEqual(normalCdf(1.959963984540054), 0.975, 1e-12, 'normalCdf(1.96)');
  approxEqual(normalCdf(-1.959963984540054), 0.025, 1e-12, 'normalCdf(-1.96)');
  approxEqual(normalCdf(2.5758293035489004), 0.995, 1e-12, 'normalCdf(2.576)');

  approxEqual(normalInv(0.5), 0, 1e-12, 'normalInv(0.5)');
  approxEqual(normalInv(0.95), 1.6448536269514722, 1e-12, 'normalInv(0.95)');
  approxEqual(normalInv(0.975), 1.959963984540054, 1e-12, 'normalInv(0.975)');
  approxEqual(normalInv(0.995), 2.5758293035489004, 1e-12, 'normalInv(0.995)');
  approxEqual(normalInv(0.025), -1.959963984540054, 1e-12, 'normalInv(0.025)');
  approxEqual(normalInv(0.8), 0.8416212335729143, 1e-12, 'normalInv(0.80)');

  assert.throws(() => normalInv(0), RangeError);
  assert.throws(() => normalInv(1), RangeError);
  assert.throws(() => normalInv(-0.1), RangeError);
  assert.throws(() => normalInv(Number.NaN), RangeError);
});

test('regularizedBeta matches exact analytical Beta CDF values', () => {
  // Beta(1, 1) is Uniform(0, 1)
  approxEqual(regularizedBeta(0.37, 1, 1), 0.37, 1e-12, 'Beta(1,1)');
  // Beta(2, 1) CDF is x^2
  approxEqual(regularizedBeta(0.5, 2, 1), 0.25, 1e-12, 'Beta(2,1)');
  // Beta(1, 2) CDF is 1 - (1-x)^2
  approxEqual(regularizedBeta(0.25, 1, 2), 0.4375, 1e-12, 'Beta(1,2)');
  // Beta(2, 2) CDF is 3x^2 - 2x^3
  approxEqual(regularizedBeta(0.5, 2, 2), 0.5, 1e-12, 'Beta(2,2) at 0.5');
  approxEqual(regularizedBeta(0.2, 2, 2), 0.104, 1e-12, 'Beta(2,2) at 0.2');
});

test('wilsonInterval handles typical and edge-case proportions accurately', () => {
  // 50 / 100 at 95%
  const mid = wilsonInterval(50, 100, 0.95);
  approxEqual(mid.point, 0.5, 1e-12, 'point');
  approxEqual(mid.lower, 0.4038315329466248, 1e-6, 'lower 50/100');
  approxEqual(mid.upper, 0.5961684670533752, 1e-6, 'upper 50/100');

  // Zero successes must stay within [0, 1] and produce positive upper bound
  const zero = wilsonInterval(0, 100, 0.95);
  assert.equal(zero.lower, 0);
  assert.ok(zero.upper > 0.03 && zero.upper < 0.04);

  // All successes must stay within [0, 1] and produce upper === 1
  const full = wilsonInterval(100, 100, 0.95);
  assert.equal(full.upper, 1);
  assert.ok(full.lower > 0.96 && full.lower < 0.97);

  assert.throws(() => wilsonInterval(10, 5, 0.95), RangeError);
  assert.throws(() => wilsonInterval(0, 0, 0.95), RangeError);
});

test('srmChiSquared detects broken splits and clears healthy splits', () => {
  const healthy = srmChiSquared(12400, 12480, 0.5);
  approxEqual(healthy.chiSquared, 0.2572347266881029, 1e-8, 'healthy chi2');
  assert.equal(healthy.isMismatch, false);
  assert.equal(healthy.severity, 'ok');
  assert.ok(healthy.pValue > 0.5);

  const srmPreset = PRESETS.find((p) => p.id === 'srmTrafficBug')!;
  const broken = srmChiSquared(
    srmPreset.controlVisitors,
    srmPreset.variantVisitors,
    srmPreset.expectedVariantShare,
  );
  approxEqual(broken.chiSquared, 144.5, 1e-8, 'broken chi2');
  assert.equal(broken.isMismatch, true);
  assert.equal(broken.severity, 'critical');
  assert.ok(broken.pValue < 0.0001);

  // 80/20 split matching expected 20% variant share
  const split8020 = srmChiSquared(8000, 2000, 0.2);
  approxEqual(split8020.chiSquared, 0, 1e-12, '80/20 exact');
  approxEqual(split8020.pValue, 1, 1e-12, '80/20 p=1');
  assert.equal(split8020.isMismatch, false);

  assert.throws(() => srmChiSquared(0, 0, 0.5), RangeError);
});

test('bayesianProbBBeatsA handles symmetry, small samples, and large samples', () => {
  // Identical small samples => exact 50/50
  const sym = bayesianProbBBeatsA(1, 2, 1, 2);
  approxEqual(sym.probBBeatsA, 0.5, 1e-6, 'symmetric small P(B>A)');
  approxEqual(sym.expectedLossB, sym.expectedLossA, 1e-6, 'symmetric expected loss');

  // Clear winner checkout preset
  const clear = bayesianProbBBeatsA(496, 12400, 612, 12480);
  assert.ok(clear.probBBeatsA > 0.999);
  assert.ok(clear.expectedLossB < 0.0001);
  assert.ok(clear.expectedLossA > 0.008);

  // Boundary between small numerical and large Gaussian approximation stays consistent
  const nearBoundary = bayesianProbBBeatsA(50, 120, 62, 120);
  assert.ok(nearBoundary.probBBeatsA > 0.9 && nearBoundary.probBBeatsA < 0.98);
  approxEqual(
    nearBoundary.probBBeatsA + nearBoundary.probABeatsB,
    1,
    1e-12,
    'probabilities sum to 1',
  );
});

test('zTestTwoProportions matches worked example and all 4 presets', () => {
  // Clear Winner Checkout (worked example)
  const winner = zTestTwoProportions(PRESETS[0])!;
  assert.ok(winner !== null);
  approxEqual(winner.rateA, 0.04, 1e-12, 'winner rateA');
  approxEqual(winner.rateB, 612 / 12480, 1e-12, 'winner rateB');
  approxEqual(winner.absoluteLift, 612 / 12480 - 0.04, 1e-12, 'winner absLift');
  approxEqual(winner.relativeLift!, (612 / 12480 - 0.04) / 0.04, 1e-12, 'winner relLift');
  approxEqual(winner.zScore, 3.45569, 1e-4, 'winner z-score');
  assert.ok(winner.pValue < 0.001);
  assert.equal(winner.isSignificant, true);
  assert.equal(winner.outcome, 'winner_b');
  assert.equal(winner.srm.isMismatch, false);
  assert.ok(winner.achievedPower > 0.9);
  assert.ok(winner.relativeLiftInterval !== null);
  assert.ok(winner.relativeLiftInterval!.lower > 0);
  assert.ok(winner.relativeLiftInterval!.upper > winner.relativeLift!);

  // Inconclusive Hero Test
  const inc = zTestTwoProportions(PRESETS[1])!;
  assert.equal(inc.isSignificant, false);
  assert.equal(inc.outcome, 'inconclusive');
  assert.equal(inc.srm.isMismatch, false);
  assert.ok(inc.pValue > 0.4);

  // SRM Traffic Bug Warning
  const srm = zTestTwoProportions(PRESETS[2])!;
  assert.equal(srm.srm.isMismatch, true);
  assert.equal(srm.srm.severity, 'critical');

  // Subtle Pricing Lift
  const subtle = zTestTwoProportions(PRESETS[3])!;
  assert.equal(subtle.srm.isMismatch, false);
  assert.ok(subtle.relativeLift! > 0.08 && subtle.relativeLift! < 0.09);
  // Check exact significance status for reporting
  assert.equal(subtle.outcome, subtle.isSignificant ? 'winner_b' : 'inconclusive');

  // One-sided test gives half the p-value of two-sided when lift > 0
  const oneSided = zTestTwoProportions({ ...PRESETS[0], tails: 'one-sided' })!;
  approxEqual(oneSided.pValue, winner.pValue / 2, 1e-10, 'one-sided p = two-sided p / 2');

  // Variant A wins when B converts significantly lower
  const winnerA = zTestTwoProportions({
    controlVisitors: 10000,
    controlConversions: 500,
    variantVisitors: 10000,
    variantConversions: 400,
    confidenceLevel: 0.95,
    tails: 'two-sided',
  })!;
  assert.equal(winnerA.outcome, 'winner_a');
  assert.ok(winnerA.zScore < -3);
});

test('zTestTwoProportions rejects invalid inputs cleanly', () => {
  const base = PRESETS[0];
  assert.equal(zTestTwoProportions({ ...base, controlVisitors: 0 }), null);
  assert.equal(zTestTwoProportions({ ...base, controlConversions: base.controlVisitors + 1 }), null);
  assert.equal(zTestTwoProportions({ ...base, variantConversions: -1 }), null);
  assert.equal(zTestTwoProportions({ ...base, controlVisitors: 100.5 }), null);
  assert.equal(zTestTwoProportions({ ...base, confidenceLevel: 1 }), null);
  assert.equal(zTestTwoProportions({ ...base, confidenceLevel: 0.5 }), null);
  assert.equal(zTestTwoProportions({ ...base, expectedVariantShare: 0 }), null);
});

test('sampleSizePerVariant computes exact sample sizes, Bonferroni, splits, and full weeks', () => {
  // Baseline 4%, +15% relative MDE (target 4.6%), 95% confidence, 80% power, two-sided, 50/50
  const res = sampleSizePerVariant({
    baselineRate: 0.04,
    mdeMode: 'relative',
    mdeValue: 0.15,
    confidenceLevel: 0.95,
    power: 0.8,
    tails: 'two-sided',
    variantShare: 0.5,
    dailyVisitors: 2500,
    variantsCount: 2,
    bonferroni: false,
  })!;
  assert.ok(res !== null);
  approxEqual(res.targetRate, 0.046, 1e-12, 'target rate');
  assert.equal(res.controlVisitors, res.visitorsPerVariant);
  assert.equal(res.totalSampleSize, res.controlVisitors * 2);
  // Classic two-proportion result for 4% vs 4.6% at 95%/80% is ~17,916 per variant (~35,832 total)
  assert.ok(res.controlVisitors > 17500 && res.controlVisitors < 18500);
  assert.equal(res.recommendedDaysFullWeeks, res.estimatedWeeks * 7);
  assert.ok(res.recommendedDaysFullWeeks >= res.estimatedDays);
  assert.equal(res.recommendedDaysFullWeeks % 7, 0);

  // Absolute MDE mode: 4% + 0.6pp === 4.6% (must match relative 15% exactly!)
  const absRes = sampleSizePerVariant({
    baselineRate: 0.04,
    mdeMode: 'absolute',
    mdeValue: 0.006,
    confidenceLevel: 0.95,
    power: 0.8,
    tails: 'two-sided',
    variantShare: 0.5,
    dailyVisitors: 2500,
    variantsCount: 2,
    bonferroni: false,
  })!;
  assert.equal(absRes.controlVisitors, res.controlVisitors);

  // Bonferroni with 4 variants adjusts alpha from 0.05 to 0.05 / 3 and increases sample size
  const bonf = sampleSizePerVariant({
    baselineRate: 0.04,
    mdeMode: 'relative',
    mdeValue: 0.15,
    confidenceLevel: 0.95,
    power: 0.8,
    tails: 'two-sided',
    variantShare: 0.5,
    dailyVisitors: 2500,
    variantsCount: 4,
    bonferroni: true,
  })!;
  assert.equal(bonf.bonferroniApplied, true);
  approxEqual(bonf.alphaAdjusted, 0.05 / 3, 1e-12, 'bonferroni alpha');
  assert.ok(bonf.controlVisitors > res.controlVisitors);
  assert.equal(bonf.totalSampleSize, bonf.controlVisitors + 3 * bonf.visitorsPerVariant);

  // 80/20 unequal split increases total required sample size vs 50/50
  const split8020 = sampleSizePerVariant({
    baselineRate: 0.04,
    mdeMode: 'relative',
    mdeValue: 0.15,
    confidenceLevel: 0.95,
    power: 0.8,
    tails: 'two-sided',
    variantShare: 0.2,
    dailyVisitors: 2500,
    variantsCount: 2,
    bonferroni: false,
  })!;
  assert.ok(split8020.totalSampleSize > res.totalSampleSize);
  assert.ok(split8020.controlVisitors > split8020.visitorsPerVariant);

  // Invalid bounds
  assert.equal(
    sampleSizePerVariant({
      baselineRate: 0,
      mdeMode: 'relative',
      mdeValue: 0.15,
      confidenceLevel: 0.95,
      power: 0.8,
      tails: 'two-sided',
      variantShare: 0.5,
      dailyVisitors: 2500,
      variantsCount: 2,
      bonferroni: false,
    }),
    null,
  );
  assert.equal(
    sampleSizePerVariant({
      baselineRate: 0.95,
      mdeMode: 'absolute',
      mdeValue: 0.1,
      confidenceLevel: 0.95,
      power: 0.8,
      tails: 'two-sided',
      variantShare: 0.5,
      dailyVisitors: 2500,
      variantsCount: 2,
      bonferroni: false,
    }),
    null,
  );
  assert.equal(
    sampleSizePerVariant({
      baselineRate: 0.04,
      mdeMode: 'relative',
      mdeValue: 0.15,
      confidenceLevel: 0.95,
      power: 0.8,
      tails: 'two-sided',
      variantShare: 0.5,
      dailyVisitors: 0,
      variantsCount: 2,
      bonferroni: false,
    }),
    null,
  );
});

test('csvCell neutralizes spreadsheet formula injection and escapes quotes', () => {
  assert.equal(csvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(csvCell('+15.2%'), "'+15.2%");
  assert.equal(csvCell('-0.35 pp'), "'-0.35 pp");
  assert.equal(csvCell('@cmd'), "'@cmd");
  assert.equal(csvCell('a, "b"'), '"a, ""b"""');
  assert.equal(csvCell(42), '42');
  assert.equal(buildCsv([['Metric', 'Value'], ['Lift', '+10%']]), "Metric,Value\r\nLift,'+10%");
  assert.equal(formatPValueExact(0.00002), '< 0.0001');
  assert.equal(formatPValueExact(0.04123), '0.0412');
});
