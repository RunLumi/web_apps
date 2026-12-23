import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildScheduleCsv,
  calculateMortgagePayoff,
  DEFAULT_INPUT,
} from '../src/apps/mortgage-payoff-calculator/mortgage.ts';

function assertScheduleConserved(
  rows: {
    month: number;
    startingBalance: number;
    basePayment: number;
    extraPayment: number;
    totalPayment: number;
    principal: number;
    interest: number;
    endingBalance: number;
  }[],
) {
  assert.ok(rows.length > 0);
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const startCents = Math.round(row.startingBalance * 100);
    const baseCents = Math.round(row.basePayment * 100);
    const extraCents = Math.round(row.extraPayment * 100);
    const totalCents = Math.round(row.totalPayment * 100);
    const principalCents = Math.round(row.principal * 100);
    const interestCents = Math.round(row.interest * 100);
    const endCents = Math.round(row.endingBalance * 100);

    assert.equal(baseCents + extraCents, totalCents, `month ${row.month} payment sum`);
    assert.equal(principalCents + interestCents, totalCents, `month ${row.month} P+I sum`);
    assert.equal(startCents - principalCents, endCents, `month ${row.month} balance delta`);
    assert.ok(endCents >= 0, `month ${row.month} negative balance`);

    if (i > 0) {
      const prevEndCents = Math.round(rows[i - 1].endingBalance * 100);
      assert.equal(startCents, prevEndCents, `month ${row.month} rollover continuity`);
    }
  }
  assert.equal(rows[rows.length - 1].endingBalance, 0);
}

describe('mortgage-payoff-calculator', () => {
  it('matches the verified default worked example ($350,000, 6.5%, 30 yrs, +$300/mo)', () => {
    const res = calculateMortgagePayoff(DEFAULT_INPUT);
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.baseMonthlyPayment, 2212.24);
    assert.equal(res.data.standardPayoffMonths, 360);
    assert.equal(res.data.standardTotalInterest, 446404.05);
    assert.equal(res.data.standardTotalPaid, 796404.05);

    assert.equal(res.data.acceleratedPayoffMonths, 261);
    assert.equal(res.data.acceleratedTotalInterest, 303411.04);
    assert.equal(res.data.acceleratedTotalExtraPaid, 78000);
    assert.equal(res.data.acceleratedTotalPaid, 653411.04);

    assert.equal(res.data.monthsSaved, 99);
    assert.equal(res.data.yearsSavedWhole, 8);
    assert.equal(res.data.monthsSavedRemainder, 3);
    assert.equal(res.data.interestSaved, 142993.01);

    assert.equal(res.data.balanceSeries.length, 31);
    assert.equal(res.data.balanceSeries[0].standardBalance, 350000);
    assert.equal(res.data.balanceSeries[0].acceleratedBalance, 350000);
    assert.equal(res.data.balanceSeries[30].standardBalance, 0);
    assert.equal(res.data.balanceSeries[30].acceleratedBalance, 0);

    assert.equal(res.data.yearlySchedule.length, 22);
    assertScheduleConserved(res.data.monthlySchedule);
  });

  it('produces zero savings when no extra payments or biweekly mode are set', () => {
    const res = calculateMortgagePayoff({
      ...DEFAULT_INPUT,
      extraMonthly: 0,
      extraYearly: 0,
      extraOneTime: 0,
      biweeklyMode: false,
    });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.monthsSaved, 0);
    assert.equal(res.data.interestSaved, 0);
    assert.equal(res.data.acceleratedTotalExtraPaid, 0);
    assert.equal(res.data.standardPayoffMonths, res.data.acceleratedPayoffMonths);
    assert.equal(res.data.standardTotalInterest, res.data.acceleratedTotalInterest);
    assertScheduleConserved(res.data.monthlySchedule);
  });

  it('handles 0% APR cleanly with zero interest and 0.00 ending balance', () => {
    const res = calculateMortgagePayoff({
      ...DEFAULT_INPUT,
      annualRatePct: 0,
      extraMonthly: 0,
    });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.baseMonthlyPayment, 972.22);
    assert.equal(res.data.standardTotalInterest, 0);
    assert.equal(res.data.standardTotalPaid, 350000);
    assert.equal(res.data.monthlySchedule.at(-1)?.endingBalance, 0);
    assertScheduleConserved(res.data.monthlySchedule);

    const withExtra = calculateMortgagePayoff({
      ...DEFAULT_INPUT,
      annualRatePct: 0,
      extraMonthly: 500,
    });
    if (!withExtra.ok) assert.fail(withExtra.error);

    assert.ok(withExtra.data.acceleratedPayoffMonths < 360);
    assert.equal(withExtra.data.interestSaved, 0);
    assert.equal(withExtra.data.acceleratedTotalPaid, 350000);
    assertScheduleConserved(withExtra.data.monthlySchedule);
  });

  it('applies biweekly mode as exactly 1 extra full monthly payment per year', () => {
    const res = calculateMortgagePayoff({
      ...DEFAULT_INPUT,
      extraMonthly: 0,
      biweeklyMode: true,
    });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.biweeklyHalfPayment, 1106.12);
    assert.equal(res.data.biweeklyAnnualExtra, 2212.24);
    assert.equal(res.data.acceleratedPayoffMonths, 290);
    assert.equal(res.data.monthsSaved, 70);
    assert.equal(res.data.yearsSavedWhole, 5);
    assert.equal(res.data.monthsSavedRemainder, 10);
    assert.equal(res.data.acceleratedTotalInterest, 344606.11);
    assert.equal(res.data.interestSaved, 101797.94);

    // Every full 12-month year should pay exact baseMonthlyPayment in extra principal
    const firstYearExtraCents = res.data.monthlySchedule
      .slice(0, 12)
      .reduce((sum, r) => sum + Math.round(r.extraPayment * 100), 0);
    assert.equal(firstYearExtraCents, Math.round(res.data.baseMonthlyPayment * 100));
    assertScheduleConserved(res.data.monthlySchedule);
  });

  it('applies extra yearly payments strictly at every month 12', () => {
    const res = calculateMortgagePayoff({
      ...DEFAULT_INPUT,
      extraMonthly: 0,
      extraYearly: 3000,
    });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.acceleratedPayoffMonths, 276);
    assert.equal(res.data.monthsSaved, 84);
    assert.equal(res.data.interestSaved, 122005.67);

    for (const row of res.data.monthlySchedule.slice(0, 36)) {
      if (row.month % 12 === 0) {
        assert.equal(row.extraPayment, 3000);
      } else {
        assert.equal(row.extraPayment, 0);
      }
    }
    assertScheduleConserved(res.data.monthlySchedule);
  });

  it('applies one-time lump sum strictly at the chosen month', () => {
    const res = calculateMortgagePayoff({
      ...DEFAULT_INPUT,
      extraMonthly: 0,
      extraOneTime: 20000,
      extraOneTimeMonth: 1,
    });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.acceleratedPayoffMonths, 306);
    assert.equal(res.data.monthsSaved, 54);
    assert.equal(res.data.interestSaved, 100017.84);
    assert.equal(res.data.monthlySchedule[0].extraPayment, 20000);
    assert.equal(res.data.monthlySchedule[1].extraPayment, 0);

    const midLoan = calculateMortgagePayoff({
      ...DEFAULT_INPUT,
      extraMonthly: 0,
      extraOneTime: 15000,
      extraOneTimeMonth: 24,
    });
    if (!midLoan.ok) assert.fail(midLoan.error);
    assert.equal(midLoan.data.monthlySchedule[22].extraPayment, 0);
    assert.equal(midLoan.data.monthlySchedule[23].extraPayment, 15000);
    assert.equal(midLoan.data.monthlySchedule[24].extraPayment, 0);
    assertScheduleConserved(midLoan.data.monthlySchedule);
  });

  it('caps payoff cleanly at 0.00 when a huge lump sum exceeds remaining balance', () => {
    const res = calculateMortgagePayoff({
      ...DEFAULT_INPUT,
      extraMonthly: 0,
      extraOneTime: 500000,
      extraOneTimeMonth: 1,
    });
    if (!res.ok) assert.fail(res.error);

    assert.equal(res.data.acceleratedPayoffMonths, 1);
    assert.equal(res.data.monthlySchedule[0].endingBalance, 0);
    assert.equal(res.data.monthlySchedule[0].principal, 350000);
    assertScheduleConserved(res.data.monthlySchedule);
  });

  it('combines monthly, yearly, one-time, and biweekly extra payments cleanly', () => {
    const res = calculateMortgagePayoff({
      loanBalance: 350000,
      annualRatePct: 6.5,
      remainingTermYears: 30,
      extraMonthly: 300,
      extraYearly: 2000,
      extraOneTime: 10000,
      extraOneTimeMonth: 12,
      biweeklyMode: true,
    });
    if (!res.ok) assert.fail(res.error);

    assert.ok(res.data.acceleratedPayoffMonths < 261);
    assert.ok(res.data.interestSaved > 142993.01);
    assert.equal(res.data.balanceSeries.at(-1)?.acceleratedBalance, 0);
    assertScheduleConserved(res.data.monthlySchedule);
  });

  it('rejects invalid numbers and out-of-range inputs', () => {
    const cases: [Partial<typeof DEFAULT_INPUT>, string][] = [
      [{ loanBalance: Number.NaN }, 'invalidNumber'],
      [{ annualRatePct: Number.POSITIVE_INFINITY }, 'invalidNumber'],
      [{ loanBalance: 500 }, 'loanBalanceRange'],
      [{ loanBalance: 200_000_000 }, 'loanBalanceRange'],
      [{ annualRatePct: -1 }, 'annualRateRange'],
      [{ annualRatePct: 31 }, 'annualRateRange'],
      [{ remainingTermYears: 0 }, 'remainingTermRange'],
      [{ remainingTermYears: 15.5 }, 'remainingTermRange'],
      [{ remainingTermYears: 51 }, 'remainingTermRange'],
      [{ extraMonthly: -10 }, 'extraMonthlyRange'],
      [{ extraYearly: -1 }, 'extraYearlyRange'],
      [{ extraOneTime: -50 }, 'extraOneTimeRange'],
      [{ extraOneTimeMonth: 0 }, 'extraOneTimeMonthRange'],
      [{ extraOneTimeMonth: 361 }, 'extraOneTimeMonthRange'],
      [{ extraOneTimeMonth: 1.5 }, 'extraOneTimeMonthRange'],
    ];

    for (const [override, expected] of cases) {
      const res = calculateMortgagePayoff({ ...DEFAULT_INPUT, ...override });
      assert.equal(res.ok, false);
      if (!res.ok) {
        assert.equal(res.error, expected);
      }
    }
  });

  it('exports RFC-4180 CSV with proper escaping and CRLF line endings', () => {
    const res = calculateMortgagePayoff(DEFAULT_INPUT);
    if (!res.ok) assert.fail(res.error);

    const csv = buildScheduleCsv(res.data.monthlySchedule.slice(0, 2), {
      month: 'Month',
      year: 'Year',
      startingBalance: 'Starting, "Balance"',
      basePayment: 'Base',
      extraPayment: 'Extra',
      totalPayment: 'Total',
      principal: 'Principal',
      interest: 'Interest',
      endingBalance: 'Ending',
    });

    const lines = csv.split('\r\n');
    assert.equal(lines.length, 3);
    assert.equal(
      lines[0],
      'Month,Year,"Starting, ""Balance""",Base,Extra,Total,Principal,Interest,Ending',
    );
    assert.equal(lines[1], '1,1,350000.00,2212.24,300.00,2512.24,616.41,1895.83,349383.59');
  });

  it('exports semicolon CSV with decimal commas for ; locales and quotes ; inside headers', () => {
    const res = calculateMortgagePayoff(DEFAULT_INPUT);
    if (!res.ok) assert.fail(res.error);

    const csv = buildScheduleCsv(
      res.data.monthlySchedule.slice(0, 2),
      {
        month: 'Month',
        year: 'Year',
        startingBalance: 'Balance; start',
        basePayment: 'Base',
        extraPayment: 'Extra',
        totalPayment: 'Total',
        principal: 'Principal',
        interest: 'Interest',
        endingBalance: 'Ending',
      },
      { delimiter: ';', decimal: ',' },
    );

    const lines = csv.split('\r\n');
    assert.equal(lines.length, 3);
    assert.equal(lines[0], 'Month;Year;"Balance; start";Base;Extra;Total;Principal;Interest;Ending');
    assert.equal(lines[1], '1;1;350000,00;2212,24;300,00;2512,24;616,41;1895,83;349383,59');
  });
});
