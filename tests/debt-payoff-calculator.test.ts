import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPayoffCsv,
  calculateDebtPayoff,
  DEFAULT_INPUT,
  LIMITS,
} from '../src/apps/debt-payoff-calculator/debt.ts';

test('default scenario matches worked example and conservation laws', () => {
  const res = calculateDebtPayoff(DEFAULT_INPUT);
  if (!res.ok) assert.fail(`Expected ok result, got error: ${res.error}`);

  const d = res.data;
  assert.equal(d.totalBalance, 11700);
  assert.equal(d.totalMinPayment, 335);
  assert.equal(d.extraMonthlyPayment, 200);
  assert.equal(d.monthlyBudget, 535);

  // Strategy flags
  assert.equal(d.avalanche.paidOff, true);
  assert.equal(d.avalanche.unreachable, false);
  assert.equal(d.snowball.paidOff, true);
  assert.equal(d.snowball.unreachable, false);
  assert.equal(d.minimums.paidOff, true);
  assert.equal(d.minimums.unreachable, false);

  // Avalanche exact totals
  assert.equal(d.avalanche.monthsToPayoff, 27);
  assert.equal(d.avalanche.totalInterest, 2238.32);
  assert.equal(d.avalanche.totalPaid, 13938.32);
  assert.equal(d.avalanche.interestSavedVsMinimum, 3064.56);
  assert.equal(d.avalanche.monthsSavedVsMinimum, 31);

  // Snowball exact totals
  assert.equal(d.snowball.monthsToPayoff, 27);
  assert.equal(d.snowball.totalInterest, 2269.6);
  assert.equal(d.snowball.totalPaid, 13969.6);
  assert.equal(d.snowball.interestSavedVsMinimum, 3033.28);
  assert.equal(d.snowball.monthsSavedVsMinimum, 31);

  // Minimums exact totals
  assert.equal(d.minimums.monthsToPayoff, 58);
  assert.equal(d.minimums.totalInterest, 5302.88);
  assert.equal(d.minimums.totalPaid, 17002.88);

  // Avalanche <= Snowball interest
  assert.ok(d.avalanche.totalInterest <= d.snowball.totalInterest);
  assert.equal(d.interestDiffBetweenStrategies, 31.28);
  assert.equal(d.recommendedStrategy, 'avalanche');

  // Cent-exact conservation for all three strategies
  for (const s of [d.avalanche, d.snowball, d.minimums]) {
    assert.equal(
      Math.round((d.totalBalance + s.totalInterest) * 100),
      Math.round(s.totalPaid * 100),
      `${s.id}: totalPaid must equal totalBalance + totalInterest`,
    );
    const sumDebtInterestCents = s.payoffOrder.reduce(
      (sum, item) => sum + Math.round(item.totalInterestPaid * 100),
      0,
    );
    assert.equal(sumDebtInterestCents, Math.round(s.totalInterest * 100));
    assert.equal(s.monthlySeries[0].remainingBalance, d.totalBalance);
    assert.equal(s.monthlySeries[s.monthlySeries.length - 1].remainingBalance, 0);
  }
});

test('rollover budget stays capped at monthlyBudget and boosts target debt', () => {
  const res = calculateDebtPayoff(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const budgetCents = Math.round(res.data.monthlyBudget * 100);
  for (const s of [res.data.avalanche, res.data.snowball]) {
    for (let i = 1; i < s.monthlySeries.length - 1; i++) {
      // Every non-final month uses the full budget because rollover stays fixed
      assert.equal(
        Math.round(s.monthlySeries[i].paymentMade * 100),
        budgetCents,
        `${s.id} month ${i} should spend the full rolled-over budget`,
      );
    }
    const last = s.monthlySeries[s.monthlySeries.length - 1];
    assert.ok(Math.round(last.paymentMade * 100) <= budgetCents);
  }
});

test('payoff order follows highest APR for avalanche and smallest balance for snowball', () => {
  const res = calculateDebtPayoff(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  assert.deepEqual(
    res.data.avalanche.payoffOrder.map((p) => ({ name: p.name, month: p.payoffMonth })),
    [
      { name: 'Credit Card A', month: 16 },
      { name: 'Store Card', month: 19 },
      { name: 'Personal Loan', month: 27 },
    ],
  );

  assert.deepEqual(
    res.data.snowball.payoffOrder.map((p) => ({ name: p.name, month: p.payoffMonth })),
    [
      { name: 'Store Card', month: 6 },
      { name: 'Credit Card A', month: 19 },
      { name: 'Personal Loan', month: 27 },
    ],
  );

  assert.deepEqual(
    res.data.minimums.payoffOrder.map((p) => ({ name: p.name, month: p.payoffMonth })),
    [
      { name: 'Store Card', month: 45 },
      { name: 'Personal Loan', month: 47 },
      { name: 'Credit Card A', month: 58 },
    ],
  );
});

test('0% APR debt accrues zero interest and pays off cleanly', () => {
  const res = calculateDebtPayoff({
    debts: [{ id: 'zero', name: 'Promo 0%', balance: 1000, aprPct: 0, minPayment: 100 }],
    extraMonthlyPayment: 0,
  });
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.avalanche.monthsToPayoff, 10);
  assert.equal(res.data.avalanche.totalInterest, 0);
  assert.equal(res.data.avalanche.totalPaid, 1000);
  assert.equal(res.data.snowball.monthsToPayoff, 10);
  assert.equal(res.data.minimums.monthsToPayoff, 10);
  assert.equal(res.data.interestDiffBetweenStrategies, 0);
  assert.equal(res.data.recommendedStrategy, 'tie');
});

test('handles unreachable debt when payments do not cover monthly interest', () => {
  // $5,000 at 24% APR accrues $100 interest in month 1; $80 payment never pays it down
  const resAllUnreachable = calculateDebtPayoff({
    debts: [{ id: 'u1', name: 'High APR', balance: 5000, aprPct: 24, minPayment: 80 }],
    extraMonthlyPayment: 0,
  });
  if (!resAllUnreachable.ok) assert.fail(resAllUnreachable.error);

  assert.equal(resAllUnreachable.data.avalanche.unreachable, true);
  assert.equal(resAllUnreachable.data.avalanche.paidOff, false);
  assert.equal(resAllUnreachable.data.avalanche.monthsToPayoff, LIMITS.maxMonths);
  assert.equal(resAllUnreachable.data.avalanche.interestSavedVsMinimum, null);
  assert.equal(resAllUnreachable.data.minimums.unreachable, true);
  assert.equal(resAllUnreachable.data.avalanche.payoffOrder[0].payoffMonth, null);

  // Adding extra $100/mo makes Avalanche & Snowball reachable while Minimums stays unreachable
  const resPartial = calculateDebtPayoff({
    debts: [{ id: 'u2', name: 'High APR', balance: 5000, aprPct: 24, minPayment: 80 }],
    extraMonthlyPayment: 100,
  });
  if (!resPartial.ok) assert.fail(resPartial.error);

  assert.equal(resPartial.data.minimums.unreachable, true);
  assert.equal(resPartial.data.avalanche.paidOff, true);
  assert.equal(resPartial.data.avalanche.unreachable, false);
  assert.equal(resPartial.data.avalanche.interestSavedVsMinimum, null);
  assert.equal(resPartial.data.avalanche.monthsSavedVsMinimum, null);
});

test('caps extreme compounding growth safely without integer overflow', () => {
  const res = calculateDebtPayoff({
    debts: [{ id: 'huge', name: 'Extreme', balance: 1_000_000, aprPct: 100, minPayment: 1 }],
    extraMonthlyPayment: 0,
  });
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.avalanche.unreachable, true);
  assert.ok(Number.isFinite(res.data.avalanche.totalInterest));
  assert.ok(Number.isSafeInteger(Math.round(res.data.avalanche.totalInterest * 100)));
});

test('validates inputs strictly with discriminated error codes', () => {
  const empty = calculateDebtPayoff({ debts: [], extraMonthlyPayment: 0 });
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error, 'noDebts');

  const tooMany = calculateDebtPayoff({
    debts: Array.from({ length: LIMITS.maxDebts + 1 }, (_, i) => ({
      id: `d-${i}`,
      name: `Card ${i}`,
      balance: 100,
      aprPct: 10,
      minPayment: 20,
    })),
    extraMonthlyPayment: 0,
  });
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) assert.equal(tooMany.error, 'tooManyDebts');

  const badName = calculateDebtPayoff({
    debts: [{ id: '1', name: '   ', balance: 100, aprPct: 10, minPayment: 20 }],
    extraMonthlyPayment: 0,
  });
  assert.equal(badName.ok, false);
  if (!badName.ok) {
    assert.equal(badName.error, 'debtNameEmpty');
    assert.equal(badName.debtIndex, 0);
  }

  const badBal = calculateDebtPayoff({
    debts: [{ id: '1', name: 'Card', balance: 0, aprPct: 10, minPayment: 20 }],
    extraMonthlyPayment: 0,
  });
  assert.equal(badBal.ok, false);
  if (!badBal.ok) assert.equal(badBal.error, 'balanceRange');

  const badApr = calculateDebtPayoff({
    debts: [{ id: '1', name: 'Card', balance: 100, aprPct: 101, minPayment: 20 }],
    extraMonthlyPayment: 0,
  });
  assert.equal(badApr.ok, false);
  if (!badApr.ok) assert.equal(badApr.error, 'aprRange');

  const badMin = calculateDebtPayoff({
    debts: [{ id: '1', name: 'Card', balance: 100, aprPct: 10, minPayment: 0 }],
    extraMonthlyPayment: 0,
  });
  assert.equal(badMin.ok, false);
  if (!badMin.ok) assert.equal(badMin.error, 'minPaymentRange');

  const badExtra = calculateDebtPayoff({
    debts: [{ id: '1', name: 'Card', balance: 100, aprPct: 10, minPayment: 20 }],
    extraMonthlyPayment: -5,
  });
  assert.equal(badExtra.ok, false);
  if (!badExtra.ok) assert.equal(badExtra.error, 'extraPaymentRange');

  const nanInput = calculateDebtPayoff({
    debts: [{ id: '1', name: 'Card', balance: Number.NaN, aprPct: 10, minPayment: 20 }],
    extraMonthlyPayment: 0,
  });
  assert.equal(nanInput.ok, false);
  if (!nanInput.ok) assert.equal(nanInput.error, 'invalidNumber');
});

test('exports RFC-4180 compliant CSV with escaped headers and exact row count', () => {
  const res = calculateDebtPayoff(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const csv = buildPayoffCsv(res.data.combinedSeries, {
    month: 'Month',
    avalancheBalance: 'Avalanche, "Balance"',
    avalancheInterest: 'Avalanche Interest',
    snowballBalance: 'Snowball Balance',
    snowballInterest: 'Snowball Interest',
    minimumsBalance: 'Minimums Balance',
    minimumsInterest: 'Minimums Interest',
  });

  const rows = csv.split('\r\n');
  assert.equal(rows.length, res.data.maxSimulatedMonths + 2); // header + month 0..58
  assert.equal(
    rows[0],
    'Month,"Avalanche, ""Balance""",Avalanche Interest,Snowball Balance,Snowball Interest,Minimums Balance,Minimums Interest',
  );
  assert.equal(rows[1], '0,11700.00,0.00,11700.00,0.00,11700.00,0.00');
  assert.ok(rows[rows.length - 1].startsWith('58,0.00,0.00,0.00,0.00,0.00,'));
});

test('runs that never pay off are not compared with each other', () => {
  // Both runs stop at the simulation guard in different months (561 and 560).
  const res = calculateDebtPayoff({
    debts: [
      { id: 'a', name: 'a', balance: 10000, aprPct: 36, minPayment: 100 },
      { id: 'b', name: 'b', balance: 5000, aprPct: 12, minPayment: 10 },
    ],
    extraMonthlyPayment: 10,
  });
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.avalanche.unreachable, true);
  assert.equal(res.data.snowball.unreachable, true);
  assert.equal(res.data.recommendedStrategy, 'tie');
  assert.equal(res.data.interestDiffBetweenStrategies, 0);
  assert.equal(res.data.monthsDiffBetweenStrategies, 0);
});

test('CSV follows a semicolon layout with decimal commas and quotes only what needs it', () => {
  const labels = {
    month: 'Month',
    avalancheBalance: 'Balance; avalanche',
    avalancheInterest: 'Interest, avalanche',
    snowballBalance: 'Say "snow"',
    snowballInterest: 'd',
    minimumsBalance: 'e',
    minimumsInterest: 'f',
  };
  const point = {
    month: 1,
    avalancheBalance: 1234.5,
    avalancheInterest: 0.07,
    snowballBalance: 10_000_000,
    snowballInterest: 0,
    minimumsBalance: 2,
    minimumsInterest: 3,
  };
  const semicolon = { delimiter: ';', decimal: ',' } as const;
  const rows = buildPayoffCsv([point], labels, semicolon).split('\r\n');
  assert.equal(rows[0], 'Month;"Balance; avalanche";Interest, avalanche;"Say ""snow""";d;e;f');
  assert.equal(rows[1], '1;1234,50;0,07;10000000,00;0,00;2,00;3,00');

  // Boundary: an empty series is the header alone.
  assert.equal(buildPayoffCsv([], labels, semicolon).split('\r\n').length, 1);

  // Failure path: with the default layout a comma label is quoted and a semicolon label is not.
  assert.ok(
    buildPayoffCsv([point], labels).startsWith('Month,Balance; avalanche,"Interest, avalanche",'),
  );
});
