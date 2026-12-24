import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addMonthsToYearMonth,
  buildFundSummary,
  calculateEmergencyFund,
  DEFAULT_FUND_INPUT,
  displayCoverageMonths,
  displayFundingPercent,
  MAX_EXPENSE_AMOUNT,
  MAX_SAVINGS_AMOUNT,
  MAX_SIMULATION_MONTHS,
  sumMonthlyEssentials,
  type FundInput,
} from '../src/apps/emergency-fund-calculator/fund.ts';

function expectOk(input: FundInput) {
  const res = calculateEmergencyFund(input);
  assert.equal(res.ok, true, `expected ok result, got ${res.ok ? 'ok' : res.error}`);
  return res.result;
}

describe('emergency-fund-calculator', () => {
  it('sums itemized essential expenses accurately', () => {
    assert.equal(sumMonthlyEssentials(DEFAULT_FUND_INPUT), 3000);
  });

  it('computes exact target, coverage, and gap for default inputs', () => {
    const result = expectOk(DEFAULT_FUND_INPUT);
    assert.equal(result.monthlyEssentials, 3000);
    assert.equal(result.targetMonths, 6);
    assert.equal(result.targetFund, 18000);
    assert.equal(result.currentSavings, 6000);
    assert.equal(result.currentCoverageMonths, 2);
    assert.equal(result.remainingGap, 12000);
    assert.ok(Math.abs(result.fundingPercent - 100 / 3) < 1e-9);
    assert.equal(result.alreadyFunded, false);
    assert.equal(result.reachable, true);
  });

  it('matches exact 0% APY worked example (12,000 / 500 = 24 months)', () => {
    const result = expectOk({
      ...DEFAULT_FUND_INPUT,
      apyPct: 0,
      startMonth: '2026-01',
    });

    assert.equal(result.monthsToGoal, 24);
    assert.equal(result.projectedDate, '2028-01');
    assert.equal(result.totalContributions, 12000);
    assert.equal(result.totalInterestEarned, 0);
    assert.equal(result.finalBalance, 18000);

    const startRow = result.milestones.find((m) => m.isStart);
    assert.ok(startRow);
    assert.equal(startRow.month, 0);
    assert.equal(startRow.date, '2026-01');

    const threeMonthRow = result.milestones.find((m) => m.milestoneMonths === 3);
    assert.ok(threeMonthRow);
    assert.equal(threeMonthRow.month, 6);
    assert.equal(threeMonthRow.balance, 9000);

    const goalRow = result.milestones.find((m) => m.isGoal);
    assert.ok(goalRow);
    assert.equal(goalRow.month, 24);
    assert.equal(goalRow.balance, 18000);
    assert.equal(goalRow.coverageMonths, 6);
  });

  it('matches verified 4% APY compounding worked example (23 months)', () => {
    const result = expectOk({
      ...DEFAULT_FUND_INPUT,
      apyPct: 4,
      startMonth: '2026-01',
    });

    assert.equal(result.monthsToGoal, 23);
    assert.equal(result.projectedDate, '2027-12');
    assert.equal(result.totalContributions, 11500);
    assert.equal(Number(result.totalInterestEarned.toFixed(2)), 908.94);
    assert.equal(Number(result.finalBalance.toFixed(2)), 18408.94);

    // Month 1 check: interest on 6000 at 4%/12 = 20, plus 500 contribution = 6520
    assert.equal(result.schedule[0].monthlyInterest, 20);
    assert.equal(result.schedule[0].balance, 6520);

    // 3-month milestone crossed in month 6 at 9,146.12
    const m3 = result.milestones.find((m) => m.milestoneMonths === 3);
    assert.ok(m3);
    assert.equal(m3.month, 6);
    assert.equal(Number(m3.balance.toFixed(2)), 9146.12);

    // Goal row reached in month 23
    const goal = result.milestones.find((m) => m.isGoal);
    assert.ok(goal);
    assert.equal(goal.month, 23);
    assert.equal(goal.date, '2027-12');
    assert.equal(Number(goal.balance.toFixed(2)), 18408.94);
  });

  it('handles already funded savings (0 months to goal)', () => {
    const result = expectOk({
      ...DEFAULT_FUND_INPUT,
      currentSavings: 20000,
      startMonth: '2026-05',
    });

    assert.equal(result.alreadyFunded, true);
    assert.equal(result.reachable, true);
    assert.equal(result.monthsToGoal, 0);
    assert.equal(result.remainingGap, 0);
    assert.equal(result.fundingPercent, 100);
    assert.ok(result.rawFundingPercent > 100);
    assert.equal(result.projectedDate, '2026-05');
    assert.equal(result.totalContributions, 0);
    assert.equal(result.totalInterestEarned, 0);
    assert.equal(result.schedule.length, 0);
    assert.equal(result.milestones.length, 1);
    assert.equal(result.milestones[0].isStart, true);
    assert.equal(result.milestones[0].isGoal, true);
  });

  it('handles unreachable plan when contribution is 0 and APY is 0%', () => {
    const result = expectOk({
      ...DEFAULT_FUND_INPUT,
      monthlyContribution: 0,
      apyPct: 0,
    });

    assert.equal(result.alreadyFunded, false);
    assert.equal(result.reachable, false);
    assert.equal(result.cappedAtMaxMonths, false);
    assert.equal(result.monthsToGoal, null);
    assert.equal(result.projectedDate, null);
    assert.equal(result.schedule.length, 0);
  });

  it('handles unreachable plan when savings and contribution are both 0 even with APY > 0', () => {
    const result = expectOk({
      ...DEFAULT_FUND_INPUT,
      currentSavings: 0,
      monthlyContribution: 0,
      apyPct: 5,
    });

    assert.equal(result.reachable, false);
    assert.equal(result.cappedAtMaxMonths, false);
    assert.equal(result.monthsToGoal, null);
  });

  it('caps simulation at 600 months for very slow growth', () => {
    const result = expectOk({
      ...DEFAULT_FUND_INPUT,
      currentSavings: 0,
      monthlyContribution: 1,
      apyPct: 0,
    });

    assert.equal(result.reachable, false);
    assert.equal(result.cappedAtMaxMonths, true);
    assert.equal(result.monthsToGoal, null);
    assert.equal(result.schedule.length, MAX_SIMULATION_MONTHS);
    assert.equal(result.finalBalance, MAX_SIMULATION_MONTHS);
  });

  it('rejects zero total expenses', () => {
    const res = calculateEmergencyFund({
      ...DEFAULT_FUND_INPUT,
      housing: 0,
      utilities: 0,
      groceries: 0,
      transport: 0,
      insurance: 0,
      debt: 0,
      other: 0,
    });
    assert.deepEqual(res, { ok: false, error: 'zeroExpenses' });
  });

  it('rejects negative inputs and out-of-range values', () => {
    assert.deepEqual(calculateEmergencyFund({ ...DEFAULT_FUND_INPUT, housing: -1 }), {
      ok: false,
      error: 'negativeValue',
    });
    assert.deepEqual(calculateEmergencyFund({ ...DEFAULT_FUND_INPUT, currentSavings: -50 }), {
      ok: false,
      error: 'negativeValue',
    });
    assert.deepEqual(calculateEmergencyFund({ ...DEFAULT_FUND_INPUT, monthlyContribution: -10 }), {
      ok: false,
      error: 'negativeValue',
    });
    assert.deepEqual(calculateEmergencyFund({ ...DEFAULT_FUND_INPUT, apyPct: -1 }), {
      ok: false,
      error: 'negativeValue',
    });
    assert.deepEqual(calculateEmergencyFund({ ...DEFAULT_FUND_INPUT, targetMonths: 0 }), {
      ok: false,
      error: 'invalidTargetMonths',
    });
    assert.deepEqual(calculateEmergencyFund({ ...DEFAULT_FUND_INPUT, targetMonths: 25 }), {
      ok: false,
      error: 'invalidTargetMonths',
    });
    assert.deepEqual(calculateEmergencyFund({ ...DEFAULT_FUND_INPUT, targetMonths: 3.5 }), {
      ok: false,
      error: 'invalidTargetMonths',
    });
    assert.deepEqual(calculateEmergencyFund({ ...DEFAULT_FUND_INPUT, apyPct: 51 }), {
      ok: false,
      error: 'invalidApy',
    });
    assert.deepEqual(calculateEmergencyFund({ ...DEFAULT_FUND_INPUT, housing: Number.NaN }), {
      ok: false,
      error: 'invalidNumber',
    });
    assert.deepEqual(calculateEmergencyFund({ ...DEFAULT_FUND_INPUT, startMonth: '2026-13' }), {
      ok: false,
      error: 'invalidStartMonth',
    });
  });

  it('never shows 100% funded while a gap remains', () => {
    const nearly = expectOk({ ...DEFAULT_FUND_INPUT, currentSavings: 17999 });
    assert.equal(displayFundingPercent(nearly, 0), 99);
    assert.equal(displayFundingPercent(nearly, 1), 99.9);

    const funded = expectOk({ ...DEFAULT_FUND_INPUT, currentSavings: 18000 });
    assert.equal(displayFundingPercent(funded, 0), 100);
    assert.equal(displayFundingPercent(funded, 1), 100);

    const partial = expectOk(DEFAULT_FUND_INPUT);
    assert.equal(displayFundingPercent(partial, 0), 33);
    assert.equal(displayFundingPercent(partial, 1), 33.3);
  });

  it('never rounds months of cover up to a threshold that is not reached', () => {
    const nearly = expectOk({ ...DEFAULT_FUND_INPUT, currentSavings: 17999 });
    assert.equal(displayCoverageMonths(nearly.currentCoverageMonths), 5.9);
    assert.equal(displayCoverageMonths(8999 / 3000), 2.9);
    assert.equal(displayCoverageMonths(6), 6);
    assert.equal(displayCoverageMonths(2100 / 3000), 0.7);
    assert.equal(displayCoverageMonths(0), 0);
  });

  it('accepts amounts at the limits and rejects amounts above them', () => {
    expectOk({ ...DEFAULT_FUND_INPUT, housing: MAX_EXPENSE_AMOUNT });
    expectOk({ ...DEFAULT_FUND_INPUT, currentSavings: MAX_SAVINGS_AMOUNT });
    expectOk({ ...DEFAULT_FUND_INPUT, monthlyContribution: MAX_SAVINGS_AMOUNT });
    assert.deepEqual(
      calculateEmergencyFund({ ...DEFAULT_FUND_INPUT, housing: MAX_EXPENSE_AMOUNT + 1 }),
      { ok: false, error: 'expenseOutOfRange' },
    );
    for (const field of ['currentSavings', 'monthlyContribution'] as const) {
      assert.deepEqual(
        calculateEmergencyFund({ ...DEFAULT_FUND_INPUT, [field]: MAX_SAVINGS_AMOUNT + 1 }),
        { ok: false, error: 'savingsOutOfRange' },
      );
    }
  });

  it('adds months cleanly across year boundaries', () => {
    assert.equal(addMonthsToYearMonth('2026-01', 0), '2026-01');
    assert.equal(addMonthsToYearMonth('2026-11', 2), '2027-01');
    assert.equal(addMonthsToYearMonth('2026-01', 23), '2027-12');
    assert.equal(addMonthsToYearMonth('2026-01', 24), '2028-01');
  });

  it('builds a clean plain-text summary using supplied labels and formatters', () => {
    const input = { ...DEFAULT_FUND_INPUT, startMonth: '2026-01' };
    const result = expectOk(input);
    const text = buildFundSummary(
      input,
      result,
      {
        title: 'Plan',
        monthlyEssentials: 'Essentials',
        targetCoverage: 'Target',
        targetFund: 'Goal',
        currentSavings: 'Current',
        currentRunway: 'Runway',
        remainingGap: 'Gap',
        monthlyContribution: 'Monthly',
        apyRate: 'APY',
        monthsToGoal: 'Months',
        projectedDate: 'Date',
        totalContributions: 'Contributions',
        interestEarned: 'Interest',
        finalBalance: 'Ending',
        alreadyFunded: 'Done',
        unreachable: 'Unreachable',
        cappedWarning: '>600',
        monthsUnit: 'mo',
      },
      {
        money: (v) => `$${v.toFixed(2)}`,
        decimal: (v, d = 1) => v.toFixed(d),
        percent: (p) => `${p.toFixed(1)}%`,
        date: (ym) => ym,
      },
    );

    assert.match(text, /Goal: \$18000\.00/);
    assert.match(text, /Months: 23 mo/);
    assert.match(text, /Date: 2027-12/);
    assert.match(text, /Interest: \$908\.94/);
  });
});
