import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  calculateMortgagePayoff,
  DEFAULT_INPUT,
} from '../src/apps/mortgage-payoff-calculator/mortgage.ts';

const en = JSON.parse(
  fs.readFileSync(
    new URL('../src/apps/mortgage-payoff-calculator/locales/en.json', import.meta.url),
    'utf8',
  ),
) as { ui: { formulaNote: string } };

test('the formula note says interest is charged on the remaining balance, as the code does', () => {
  assert.match(en.ui.formulaNote, /Interest is calculated each month on the remaining balance/);
  assert.doesNotMatch(en.ui.formulaNote, /on principal and interest/);

  const res = calculateMortgagePayoff(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);
  for (const row of res.data.monthlySchedule) {
    const expected = Math.round(Math.round(row.startingBalance * 100) * (6.5 / 100 / 12));
    assert.equal(Math.round(row.interest * 100), expected, `month ${row.month}`);
  }

  // Boundary: at 0% no interest is charged in any month.
  const zero = calculateMortgagePayoff({ ...DEFAULT_INPUT, annualRatePct: 0 });
  if (!zero.ok) assert.fail(zero.error);
  assert.ok(zero.data.monthlySchedule.every((row) => row.interest === 0));
});
