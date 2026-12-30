import assert from 'node:assert/strict';
import test from 'node:test';
import * as debt from '../src/apps/debt-payoff-calculator/debt.ts';

const labels = {
  month: 'Month',
  avalancheBalance: 'a',
  avalancheInterest: 'b',
  snowballBalance: 'c',
  snowballInterest: 'd',
  minimumsBalance: 'e',
  minimumsInterest: 'f',
};

test('a run stopped by the guard has no later values instead of a zero balance', () => {
  // Minimums-only passes the guard at month 144; the two extra-payment runs last to month 185.
  const res = debt.calculateDebtPayoff({
    debts: [{ id: 'a', name: 'a', balance: 1_000_000, aprPct: 100, minPayment: 1 }],
    extraMonthlyPayment: 80_000,
  });
  if (!res.ok) assert.fail(res.error);
  const { minimums, combinedSeries, maxSimulatedMonths } = res.data;
  const end = minimums.monthlySeries.length - 1;
  assert.ok(end < maxSimulatedMonths);
  // Boundary: the last simulated month keeps its value, the next one has none.
  assert.ok((combinedSeries[end].minimumsBalance ?? 0) > 0);
  assert.equal(combinedSeries[end + 1].minimumsBalance, null);
  assert.equal(combinedSeries[end + 1].minimumsInterest, null);
  const row = debt.buildPayoffCsv(combinedSeries, labels).split('\r\n')[end + 2];
  assert.ok(row.startsWith(`${end + 1},`) && row.endsWith(',,'), row);
});

test('a paid-off run stays at zero after its last month', () => {
  const res = debt.calculateDebtPayoff(debt.DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);
  const last = res.data.combinedSeries[res.data.maxSimulatedMonths];
  assert.equal(last.avalancheBalance, 0);
  assert.equal(last.snowballInterest, 0);
});

test('an added row never repeats an existing default name', () => {
  assert.equal(debt.nextDebtName('Credit Card', ['a', 'b', 'c']), 'Credit Card 4');
  // Add, remove an older row, add again: the count alone would give "Credit Card 4" twice.
  assert.equal(debt.nextDebtName('Credit Card', ['b', 'c', 'Credit Card 4']), 'Credit Card 5');
  // Boundary: surrounding spaces do not make a name different, and an empty list starts at 1.
  assert.equal(debt.nextDebtName('Credit Card', [' Credit Card 2 ']), 'Credit Card 3');
  assert.equal(debt.nextDebtName('Credit Card', []), 'Credit Card 1');
});
