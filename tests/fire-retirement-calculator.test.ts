import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildPlanSummary,
  buildProjectionCsv,
  calculateFire,
  computeMonthlyRate,
  computeRealAnnualReturn,
  DEFAULT_INPUT,
  solveMonthsToTarget,
  type FireInput,
} from '../src/apps/fire-retirement-calculator/fire.ts';

describe('FIRE retirement calculator', () => {
  it('computes exact Fisher real return and monthly effective rate', () => {
    const real = computeRealAnnualReturn(7, 2.5);
    assert.ok(Math.abs(real - (1.07 / 1.025 - 1)) < 1e-12);
    assert.ok(Math.abs(real * 100 - 4.3902439) < 1e-5);

    const monthly = computeMonthlyRate(real);
    assert.ok(Math.abs(Math.pow(1 + monthly, 12) - (1 + real)) < 1e-12);
    assert.equal(computeMonthlyRate(0), 0);
    assert.equal(computeMonthlyRate(-1), -1);
  });

  it('matches the worked example with default inputs', () => {
    const res = calculateFire(DEFAULT_INPUT);
    if (!res.ok) assert.fail(res.error);
    const d = res.data;

    assert.equal(d.currency, 'USD');
    assert.ok(Math.abs(d.realAnnualReturn - (1.07 / 1.025 - 1)) < 1e-12);
    assert.equal(d.annualSavings, 40000);
    assert.ok(Math.abs(d.savingsRate - 0.5) < 1e-12);

    // 5 FIRE target values
    assert.equal(d.classic.target, 1_000_000);
    assert.equal(d.lean.target, 750_000);
    assert.equal(d.fat.target, 1_500_000);
    assert.equal(d.barista.target, 700_000);
    assert.ok(Math.abs(d.coast.targetToday - 222_281.3725) < 0.01);

    // Exact monthly solvers
    assert.equal(d.classic.months, 190);
    assert.equal(d.lean.months, 151);
    assert.equal(d.fat.months, 254);
    assert.equal(d.barista.months, 143);
    assert.equal(d.coast.reached, false);
    assert.ok(d.coast.coastAgeReached !== null && Math.abs(d.coast.coastAgeReached - 34.8333) < 0.01);

    // Sensitivity table check (10% to 75%, 11 rows)
    assert.equal(d.sensitivity.length, 11);
    const s20 = d.sensitivity.find((row) => Math.abs(row.savingsRate - 0.2) < 1e-9);
    const s50 = d.sensitivity.find((row) => Math.abs(row.savingsRate - 0.5) < 1e-9);
    const s70 = d.sensitivity.find((row) => Math.abs(row.savingsRate - 0.7) < 1e-9);
    assert.ok(s20 && s50 && s70);
    assert.equal(s50.isCurrent, true);
    assert.equal(s20.isCurrent, false);
    assert.ok(s20.yearsFromZero !== null && Math.abs(s20.yearsFromZero - 38.9167) < 0.01);
    assert.ok(s50.yearsFromZero !== null && Math.abs(s50.yearsFromZero - 17.0833) < 0.01);
    assert.ok(s70.yearsFromZero !== null && Math.abs(s70.yearsFromZero - 8.8333) < 0.01);
    assert.ok(s50.yearsFromCurrent !== null && Math.abs(s50.yearsFromCurrent - 190 / 12) < 1e-9);
  });

  it('handles already reached FIRE and Coast FIRE scenarios', () => {
    const input: FireInput = {
      ...DEFAULT_INPUT,
      currentPortfolio: 1_200_000,
    };
    const res = calculateFire(input);
    if (!res.ok) assert.fail(res.error);
    const d = res.data;

    assert.equal(d.classic.alreadyReached, true);
    assert.equal(d.classic.months, 0);
    assert.equal(d.classic.gap, 0);
    assert.equal(d.lean.alreadyReached, true);
    assert.equal(d.barista.alreadyReached, true);
    assert.equal(d.coast.reached, true);
    assert.equal(d.coast.gap, 0);
    assert.equal(d.fat.alreadyReached, false);
    assert.ok(d.fat.months !== null && d.fat.months > 0);
  });

  it('handles barista side income equal to or exceeding retirement spending', () => {
    const input: FireInput = {
      ...DEFAULT_INPUT,
      sideIncome: 45_000,
      retirementExpenses: 40_000,
    };
    const res = calculateFire(input);
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.barista.target, 0);
    assert.equal(res.data.barista.alreadyReached, true);
    assert.equal(res.data.barista.gap, 0);
  });

  it('handles zero return rate and negative savings cleanly', () => {
    const zeroReturn = solveMonthsToTarget(0, 1000, 0, 12_000);
    assert.equal(zeroReturn, 12);

    const input: FireInput = {
      ...DEFAULT_INPUT,
      currentExpenses: 95_000,
      annualIncome: 80_000,
      currentPortfolio: 10_000,
    };
    const res = calculateFire(input);
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.data.annualSavings, -15_000);
    assert.ok(res.data.savingsRate < 0);
    assert.equal(res.data.classic.reached, false);
    assert.equal(res.data.classic.months, null);
    assert.equal(res.data.coast.coastAgeReached, null);
  });

  it('rejects invalid inputs with specific error codes', () => {
    const cases: Array<[Partial<FireInput>, string]> = [
      [{ currentAge: Number.NaN }, 'invalidNumber'],
      [{ currentAge: 12 }, 'invalidCurrentAge'],
      [{ currentAge: 105 }, 'invalidCurrentAge'],
      [{ targetRetirementAge: 30 }, 'invalidTargetAge'],
      [{ targetRetirementAge: 125 }, 'invalidTargetAge'],
      [{ annualIncome: 0 }, 'invalidIncome'],
      [{ currentExpenses: -100 }, 'invalidCurrentExpenses'],
      [{ retirementExpenses: 0 }, 'invalidRetirementExpenses'],
      [{ currentPortfolio: -1 }, 'invalidPortfolio'],
      [{ sideIncome: -5 }, 'invalidSideIncome'],
      [{ nominalReturnPct: 50 }, 'invalidNominalReturn'],
      [{ inflationPct: -10 }, 'invalidInflation'],
      [{ swrPct: 0.5 }, 'invalidSwr'],
      [{ swrPct: 15 }, 'invalidSwr'],
    ];

    for (const [patch, expected] of cases) {
      const res = calculateFire({ ...DEFAULT_INPUT, ...patch });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.equal(res.error, expected);
      }
    }
  });

  it('builds well-formed CSV and plain-text summary exports', () => {
    const res = calculateFire(DEFAULT_INPUT);
    if (!res.ok) assert.fail(res.error);
    const d = res.data;

    const csv = buildProjectionCsv(d, {
      year: 'Year',
      age: 'Age',
      portfolio: 'Portfolio, Real',
      contributions: 'Contributions',
      growth: 'Growth',
      classicTarget: 'Classic',
      leanTarget: 'Lean',
      fatTarget: 'Fat',
      status: 'Status',
      statusReached: 'Reached',
      statusAccumulating: 'Accumulating',
    });
    const lines = csv.split('\n');
    assert.equal(lines.length, d.projection.length + 1);
    assert.ok(lines[0].includes('"Portfolio, Real"'));
    assert.ok(lines[1].startsWith('0,30,50000.00,'));

    const summary = buildPlanSummary(
      d,
      {
        title: 'FIRE Summary',
        realReturn: 'Real Return',
        savingsRate: 'Savings Rate',
        annualSavings: 'Annual Savings',
        classicFire: 'Classic FIRE',
        leanFire: 'Lean FIRE',
        fatFire: 'Fat FIRE',
        coastFire: 'Coast FIRE',
        baristaFire: 'Barista FIRE',
        yearsToFi: 'Years to FI',
        fiAge: 'FI Age',
        alreadyReached: 'Reached',
        unreachable: 'Unreachable',
        yearsUnit: 'yrs',
        ageUnit: 'Age',
        disclaimer: 'Educational only.',
      },
      {
        money: (v) => `$${Math.round(v)}`,
        percent: (f) => `${(f * 100).toFixed(1)}%`,
        decimal: (v, digits = 1) => v.toFixed(digits),
      },
    );
    assert.ok(summary.includes('Classic FIRE: $1000000'));
    assert.ok(summary.includes('15.8 yrs'));
    assert.ok(summary.includes('Educational only.'));
  });
});
