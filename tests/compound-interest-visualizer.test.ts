import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildGrowthCsv,
  buildStackedChartGeometry,
  COMPOUNDING_FREQUENCIES,
  DEFAULT_INPUT,
  effectiveAnnualRate,
  simulateCompoundGrowth,
  type CompoundInput,
} from '../src/apps/compound-interest-visualizer/compound.ts';

function approx(actual: number, expected: number, tolerance: number = 0.02, label: string = ''): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label ? label + ': ' : ''}expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

describe('compound-interest-visualizer', () => {
  it('matches the exact default worked example ($10,000 + $500/mo, 7%, 20y, 2.5% inflation)', () => {
    const res = simulateCompoundGrowth(DEFAULT_INPUT);
    if (!res.ok) assert.fail(res.error);
    const d = res.data;

    approx(d.endingBalance, 300_850.72, 0.02, 'endingBalance');
    approx(d.realBalance, 183_600.45, 0.02, 'realBalance');
    approx(d.totalContributed, 130_000, 0.01, 'totalContributed');
    approx(d.totalInterest, 170_850.72, 0.02, 'totalInterest');
    approx(d.interestSharePct, 56.8, 0.1, 'interestSharePct');
    approx(d.effectiveAnnualRatePct, 7.23, 0.01, 'effectiveAnnualRatePct');
    approx(d.realEffectiveAnnualRatePct, 4.61, 0.01, 'realEffectiveAnnualRatePct');
    assert.equal(d.crossoverYear, 9);

    assert.equal(d.milestones.length, 4);
    assert.equal(d.milestones[0].amount, 100_000);
    assert.equal(d.milestones[0].reachedMonth, 114);
    assert.equal(d.milestones[0].reachedYear, 9.5);
    assert.equal(d.milestones[1].amount, 250_000);
    assert.equal(d.milestones[1].reachedMonth, 216);
    assert.equal(d.milestones[1].reachedYear, 18);
    assert.equal(d.milestones[2].reachedYear, null);
    assert.equal(d.milestones[3].reachedYear, null);

    assert.ok(d.ruleOf72.rule72NominalYears !== null);
    approx(d.ruleOf72.rule72NominalYears, 72 / 7, 1e-6, 'rule72NominalYears');
    assert.ok(d.ruleOf72.exactNominalDoublingYears !== null);
    approx(d.ruleOf72.exactNominalDoublingYears, 9.93, 0.01, 'exactNominalDoublingYears');
    assert.ok(d.ruleOf72.exactRealDoublingYears !== null);
    approx(d.ruleOf72.exactRealDoublingYears, 15.37, 0.01, 'exactRealDoublingYears');

    assert.equal(d.scenarios.low.annualReturnPct, 5);
    approx(d.scenarios.low.endingBalance, 232_643.24, 0.02, 'low scenario ending');
    assert.equal(d.scenarios.high.annualReturnPct, 9);
    approx(d.scenarios.high.endingBalance, 394_034.95, 0.02, 'high scenario ending');

    assert.ok(d.delayComparison !== null);
    assert.equal(d.delayComparison.delayYears, 5);
    assert.equal(d.delayComparison.delayedHorizonYears, 15);
    approx(d.delayComparison.delayedEndingBalance, 186_970.62, 0.02, 'delayedEndingBalance');
    approx(d.delayComparison.costOfWaitingNominal, 113_880.1, 0.02, 'costOfWaitingNominal');
    approx(d.delayComparison.costOfWaitingReal, 54_503.68, 0.02, 'costOfWaitingReal');
  });

  it('matches closed-form compounding formulas across all compounding frequencies', () => {
    const principal = 25_000;
    const ratePct = 8;
    const years = 10;
    const ears: number[] = [];

    for (const freq of COMPOUNDING_FREQUENCIES) {
      const ear = effectiveAnnualRate(ratePct, freq);
      ears.push(ear);
      const res = simulateCompoundGrowth({
        ...DEFAULT_INPUT,
        initialPrincipal: principal,
        regularContribution: 0,
        annualReturnPct: ratePct,
        compoundingFrequency: freq,
        horizonYears: years,
        inflationPct: 0,
      });
      if (!res.ok) assert.fail(res.error);
      const expected = principal * Math.pow(1 + ear, years);
      approx(res.data.endingBalance, expected, 0.01, `freq=${freq}`);
      assert.equal(res.data.crossoverYear, null);
    }

    for (let i = 0; i < ears.length - 1; i++) {
      assert.ok(ears[i] > ears[i + 1], `EAR should decrease from ${COMPOUNDING_FREQUENCIES[i]} to ${COMPOUNDING_FREQUENCIES[i + 1]}`);
    }
  });

  it('distinguishes beginning vs end contribution timing accurately', () => {
    const endRes = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      initialPrincipal: 0,
      contributionTiming: 'end',
    });
    const begRes = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      initialPrincipal: 0,
      contributionTiming: 'beginning',
    });
    if (!endRes.ok) assert.fail(endRes.error);
    if (!begRes.ok) assert.fail(begRes.error);

    const monthlyFactor = 1 + 0.07 / 12;
    approx(begRes.data.endingBalance, endRes.data.endingBalance * monthlyFactor, 0.02, 'annuity due');
  });

  it('handles bi-weekly, quarterly, and annual contribution frequencies with exact annual totals', () => {
    const biweekly = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      initialPrincipal: 0,
      regularContribution: 200,
      contributionFrequency: 'biweekly',
      horizonYears: 5,
    });
    const quarterly = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      initialPrincipal: 0,
      regularContribution: 1500,
      contributionFrequency: 'quarterly',
      horizonYears: 5,
    });
    const annual = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      initialPrincipal: 0,
      regularContribution: 6000,
      contributionFrequency: 'annual',
      horizonYears: 5,
    });

    if (!biweekly.ok) assert.fail(biweekly.error);
    if (!quarterly.ok) assert.fail(quarterly.error);
    if (!annual.ok) assert.fail(annual.error);

    approx(biweekly.data.totalContributed, 200 * 26 * 5, 0.01, 'biweekly total');
    approx(quarterly.data.totalContributed, 1500 * 4 * 5, 0.01, 'quarterly total');
    approx(annual.data.totalContributed, 6000 * 5, 0.01, 'annual total');
  });

  it('applies annual contribution step-ups and tax/fee drag properly', () => {
    const stepUpRes = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      initialPrincipal: 0,
      regularContribution: 1000,
      contributionFrequency: 'monthly',
      horizonYears: 3,
      annualStepUpPct: 10,
      annualReturnPct: 0,
      inflationPct: 0,
    });
    if (!stepUpRes.ok) assert.fail(stepUpRes.error);
    approx(stepUpRes.data.yearlySchedule[0].annualContribution, 12_000, 0.01, 'year 1');
    approx(stepUpRes.data.yearlySchedule[1].annualContribution, 13_200, 0.01, 'year 2');
    approx(stepUpRes.data.yearlySchedule[2].annualContribution, 14_520, 0.01, 'year 3');
    approx(stepUpRes.data.endingBalance, 39_720, 0.01, 'step-up sum at 0%');

    const dragRes = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      annualTaxDragPct: 1.5,
    });
    const baseRes = simulateCompoundGrowth(DEFAULT_INPUT);
    if (!dragRes.ok) assert.fail(dragRes.error);
    if (!baseRes.ok) assert.fail(baseRes.error);
    assert.equal(dragRes.data.netAnnualReturnPct, 5.5);
    assert.ok(dragRes.data.endingBalance < baseRes.data.endingBalance);
  });

  it('handles edge cases: 0% return, negative returns, 1-year horizon, VND/JPY milestone scales, and clamping', () => {
    const zeroRes = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      annualReturnPct: 0,
      inflationPct: 0,
    });
    if (!zeroRes.ok) assert.fail(zeroRes.error);
    approx(zeroRes.data.endingBalance, zeroRes.data.totalContributed, 0.01);
    assert.equal(zeroRes.data.ruleOf72.rule72NominalYears, null);
    assert.equal(zeroRes.data.ruleOf72.exactNominalDoublingYears, null);

    const negRes = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      annualReturnPct: -15,
      horizonYears: 5,
    });
    if (!negRes.ok) assert.fail(negRes.error);
    assert.ok(negRes.data.totalInterest < 0);
    for (const pt of negRes.data.chartPoints) {
      assert.ok(pt.principalLayer >= 0);
      assert.ok(pt.contributionsLayer >= 0);
      assert.ok(pt.interestLayer >= 0);
    }

    const oneYearRes = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      horizonYears: 1,
    });
    if (!oneYearRes.ok) assert.fail(oneYearRes.error);
    assert.equal(oneYearRes.data.delayComparison, null);

    const vndRes = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      currency: 'VND',
      initialPrincipal: 100_000_000,
      regularContribution: 10_000_000,
    });
    if (!vndRes.ok) assert.fail(vndRes.error);
    assert.equal(vndRes.data.milestones[0].amount, 1_000_000_000);

    const jpyRes = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      currency: 'JPY',
      initialPrincipal: 1_000_000,
      regularContribution: 50_000,
    });
    if (!jpyRes.ok) assert.fail(jpyRes.error);
    assert.equal(jpyRes.data.milestones[0].amount, 10_000_000);

    const maxClampRes = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      annualReturnPct: 50,
    });
    if (!maxClampRes.ok) assert.fail(maxClampRes.error);
    assert.equal(maxClampRes.data.scenarios.high.annualReturnPct, 50);

    const minClampRes = simulateCompoundGrowth({
      ...DEFAULT_INPUT,
      annualReturnPct: -50,
    });
    if (!minClampRes.ok) assert.fail(minClampRes.error);
    assert.equal(minClampRes.data.scenarios.low.annualReturnPct, -50);
  });

  it('builds valid stacked SVG chart geometry with and without ±2% comparison overlay', () => {
    const res = simulateCompoundGrowth(DEFAULT_INPUT);
    if (!res.ok) assert.fail(res.error);

    const baseGeo = buildStackedChartGeometry(res.data.chartPoints, false);
    const cmpGeo = buildStackedChartGeometry(res.data.chartPoints, true);

    assert.equal(baseGeo.coords.length, DEFAULT_INPUT.horizonYears + 1);
    assert.ok(baseGeo.principalPath.endsWith('Z'));
    assert.ok(baseGeo.contributionsPath.endsWith('Z'));
    assert.ok(baseGeo.interestPath.endsWith('Z'));
    assert.ok(baseGeo.totalLinePath.startsWith('M'));
    assert.ok(baseGeo.realLinePath.startsWith('M'));
    assert.ok(cmpGeo.maxVal > baseGeo.maxVal, 'comparison mode should expand y-axis for +2% curve');
  });

  it('exports RFC 4180 CSV with expected row count and escaping', () => {
    const res = simulateCompoundGrowth({ ...DEFAULT_INPUT, horizonYears: 3 });
    if (!res.ok) assert.fail(res.error);

    const csv = buildGrowthCsv(
      res.data.yearlySchedule,
      {
        year: 'Year',
        startingBalance: 'Start, Value',
        annualContribution: 'Annual "Deposit"',
        annualInterest: 'Growth',
        totalContributed: 'Total Contrib',
        totalInterest: 'Total Interest',
        endingBalance: 'Ending',
        realBalance: 'Real',
      },
      2,
    );

    const lines = csv.split('\r\n');
    assert.equal(lines.length, 4);
    assert.ok(lines[0].includes('"Start, Value"'));
    assert.ok(lines[0].includes('"Annual ""Deposit"""'));
  });

  it('validates all invalid inputs and returns typed error codes', () => {
    const cases: Array<{ patch: Partial<CompoundInput>; error: string }> = [
      { patch: { currency: 'XYZ' as CompoundInput['currency'] }, error: 'invalidCurrency' },
      { patch: { contributionFrequency: 'daily' as CompoundInput['contributionFrequency'] }, error: 'invalidContributionFrequency' },
      { patch: { contributionTiming: 'mid' as CompoundInput['contributionTiming'] }, error: 'invalidContributionTiming' },
      { patch: { compoundingFrequency: 'weekly' as CompoundInput['compoundingFrequency'] }, error: 'invalidCompoundingFrequency' },
      { patch: { initialPrincipal: Number.NaN }, error: 'invalidNumber' },
      { patch: { initialPrincipal: -1 }, error: 'principalRange' },
      { patch: { regularContribution: -50 }, error: 'contributionRange' },
      { patch: { annualReturnPct: 51 }, error: 'annualReturnRange' },
      { patch: { annualReturnPct: -51 }, error: 'annualReturnRange' },
      { patch: { horizonYears: 0 }, error: 'horizonYearsRange' },
      { patch: { horizonYears: 61 }, error: 'horizonYearsRange' },
      { patch: { horizonYears: 5.5 }, error: 'horizonYearsRange' },
      { patch: { inflationPct: -1 }, error: 'inflationRange' },
      { patch: { inflationPct: 31 }, error: 'inflationRange' },
      { patch: { annualStepUpPct: 16 }, error: 'stepUpRange' },
      { patch: { annualTaxDragPct: 16 }, error: 'taxDragRange' },
    ];

    for (const c of cases) {
      const res = simulateCompoundGrowth({ ...DEFAULT_INPUT, ...c.patch });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.equal(res.error, c.error);
      }
    }
  });
});
