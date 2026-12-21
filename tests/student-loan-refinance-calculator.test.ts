import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildScheduleCsv,
  buildTrajectoryCsv,
  calculateMonthlyPayment,
  calculateStudentLoanPlan,
  csvCell,
  LIMITS,
  PRESETS,
  type CalculatorInput,
  type LoanInput,
  type PresetConfig,
} from '../src/apps/student-loan-refinance-calculator/studentLoan.ts';

function presetToInput(preset: PresetConfig): CalculatorInput {
  return {
    loans: preset.loans.map((loan) => ({
      id: loan.id,
      name: loan.nameKey,
      balance: loan.balance,
      aprPct: loan.aprPct,
      minPayment: 0,
      termYears: loan.termYears,
      paymentMode: loan.paymentMode,
      type: loan.type,
    })),
    strategy: preset.strategy,
    extraMonthlyPayment: preset.extraMonthlyPayment,
    refiAprPct: preset.refiAprPct,
    refiTermYears: preset.refiTermYears,
    originationFee: preset.originationFee,
    rollFeeIntoLoan: preset.rollFeeIntoLoan,
    applyExtraToRefi: preset.applyExtraToRefi,
  };
}

test('calculateMonthlyPayment matches textbook PMT formula and handles 0% APR', () => {
  assert.equal(calculateMonthlyPayment(32000, 5.25, 84), 456.05);
  assert.equal(calculateMonthlyPayment(8500, 4.99, 120), 90.11);
  assert.equal(calculateMonthlyPayment(14000, 6.53, 120), 159.18);
  assert.equal(calculateMonthlyPayment(9500, 8.75, 120), 119.06);
  assert.equal(calculateMonthlyPayment(12000, 0, 12), 1000);
  assert.equal(calculateMonthlyPayment(0, 5, 60), 0);
  assert.equal(calculateMonthlyPayment(10000, 5, 0), 0);
});

test('Undergrad Federal Mix preset matches exact worked example figures', () => {
  const res = calculateStudentLoanPlan(presetToInput(PRESETS.undergrad));
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const { data } = res;
  assert.equal(data.portfolio.totalBalance, 32000);
  assert.equal(Number(data.portfolio.weightedAvgAprPct.toFixed(2)), 6.78);
  assert.equal(data.portfolio.federalBalance, 22500);
  assert.equal(data.portfolio.privateBalance, 9500);
  assert.equal(Number(data.portfolio.federalSharePct.toFixed(1)), 70.3);
  assert.equal(data.portfolio.federalCount, 2);
  assert.equal(data.portfolio.privateCount, 1);
  assert.equal(data.portfolio.totalMinPayment, 368.35);
  assert.equal(data.portfolio.monthlyBudgetWithExtra, 468.35);

  // Current Plan
  assert.equal(data.current.monthsToPayoff, 120);
  assert.equal(data.current.totalInterest, 12203.02);
  assert.equal(data.current.totalPaid, 44203.02);
  assert.equal(data.current.unreachable, false);

  // Avalanche + $100/mo extra
  assert.equal(data.extraStrategy.monthsToPayoff, 86);
  assert.equal(data.extraStrategy.monthsSavedVsCurrent, 34);
  assert.equal(data.extraStrategy.totalInterest, 8000.42);
  assert.equal(data.extraStrategy.totalPaid, 40000.42);
  assert.equal(data.extraStrategy.netSavingsVsCurrent, 4202.6);
  assert.deepEqual(
    data.extraStrategy.payoffOrder.map((x) => [x.id, x.payoffMonth]),
    [
      ['u-3', 53],
      ['u-2', 78],
      ['u-1', 86],
    ],
  );

  // Refinance (5.25%, 7 yr, $0 fee)
  assert.equal(data.refi.monthsToPayoff, 84);
  assert.equal(data.refi.baseMonthlyPayment, 456.05);
  assert.equal(data.refiMonthlyDeltaVsCurrent, 87.7);
  assert.equal(data.refi.totalInterest, 6308.59);
  assert.equal(data.refi.totalPaid, 38308.59);
  assert.equal(data.refi.netSavingsVsCurrent, 5894.43);
  assert.equal(data.refi.monthsSavedVsCurrent, 36);
  assert.equal(data.refiNetSavingsVsStrategy, 1691.83);
  assert.equal(data.breakEven.hasFee, false);
  assert.equal(data.breakEven.breakEvenMonth, 0);
  assert.equal(data.bestScenarioByTotalCost, 'refi');
});

test('Grad School High-APR preset solves origination fee break-even month accurately', () => {
  const res = calculateStudentLoanPlan(presetToInput(PRESETS.grad));
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const { data } = res;
  assert.equal(data.portfolio.totalBalance, 100000);
  assert.equal(data.current.monthsToPayoff, 120);
  assert.equal(data.current.totalInterest, 45861.25);
  assert.equal(data.refi.monthsToPayoff, 120);
  assert.equal(data.refi.baseMonthlyPayment, 1097.69);
  assert.equal(data.refi.upfrontFee, 500);
  assert.equal(data.refi.totalInterest, 31723.19);
  assert.equal(data.refi.totalPaid, 132223.19);
  assert.equal(data.refi.netSavingsVsCurrent, 13638.06);
  assert.equal(data.refiMonthlyDeltaVsCurrent, -117.81);
  assert.equal(data.breakEven.hasFee, true);
  assert.equal(data.breakEven.breakEvenMonth, 3);
});

test('Aggressive 5-Year Refi preset cuts payoff in half with zero federal loans', () => {
  const res = calculateStudentLoanPlan(presetToInput(PRESETS.aggressive));
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const { data } = res;
  assert.equal(data.portfolio.federalCount, 0);
  assert.equal(data.portfolio.federalSharePct, 0);
  assert.equal(data.current.monthsToPayoff, 120);
  assert.equal(data.refi.monthsToPayoff, 60);
  assert.equal(data.refi.baseMonthlyPayment, 753.93);
  assert.equal(data.refi.totalInterest, 5236.03);
  assert.equal(data.refi.netSavingsVsCurrent, 13841.93);
  assert.equal(data.refi.monthsSavedVsCurrent, 60);
});

test('Avalanche yields less or equal total interest than Snowball and prioritizes highest APR', () => {
  const base = presetToInput(PRESETS.undergrad);
  const avalancheRes = calculateStudentLoanPlan({ ...base, strategy: 'avalanche' });
  const snowballRes = calculateStudentLoanPlan({ ...base, strategy: 'snowball' });
  assert.equal(avalancheRes.ok, true);
  assert.equal(snowballRes.ok, true);
  if (!avalancheRes.ok || !snowballRes.ok) return;

  assert.ok(avalancheRes.data.extraStrategy.totalInterest <= snowballRes.data.extraStrategy.totalInterest);
  // Smallest balance in undergrad preset is u-1 ($8,500)
  assert.equal(snowballRes.data.extraStrategy.payoffOrder[0].id, 'u-1');
  // Highest APR in undergrad preset is u-3 (8.75%)
  assert.equal(avalancheRes.data.extraStrategy.payoffOrder[0].id, 'u-3');
});

test('Rolling origination fee into loan increases principal, payment, and total interest', () => {
  const base = presetToInput(PRESETS.grad);
  const upfront = calculateStudentLoanPlan({ ...base, originationFee: 2000, rollFeeIntoLoan: false });
  const financed = calculateStudentLoanPlan({ ...base, originationFee: 2000, rollFeeIntoLoan: true });
  assert.equal(upfront.ok, true);
  assert.equal(financed.ok, true);
  if (!upfront.ok || !financed.ok) return;

  assert.equal(upfront.data.refi.initialBalance, 100000);
  assert.equal(upfront.data.refi.upfrontFee, 2000);
  assert.equal(upfront.data.refi.financedFee, 0);

  assert.equal(financed.data.refi.initialBalance, 102000);
  assert.equal(financed.data.refi.upfrontFee, 0);
  assert.equal(financed.data.refi.financedFee, 2000);
  assert.ok(financed.data.refi.baseMonthlyPayment > upfront.data.refi.baseMonthlyPayment);
  assert.ok(financed.data.refi.totalInterest > upfront.data.refi.totalInterest);
  assert.ok(financed.data.refi.totalPaid > upfront.data.refi.totalPaid);
});

test('applyExtraToRefi accelerates refinanced loan payoff and reduces interest', () => {
  const base = presetToInput(PRESETS.undergrad);
  const withoutExtra = calculateStudentLoanPlan({ ...base, applyExtraToRefi: false });
  const withExtra = calculateStudentLoanPlan({ ...base, applyExtraToRefi: true });
  assert.equal(withoutExtra.ok, true);
  assert.equal(withExtra.ok, true);
  if (!withoutExtra.ok || !withExtra.ok) return;

  assert.ok(withExtra.data.refi.monthsToPayoff < withoutExtra.data.refi.monthsToPayoff);
  assert.ok(withExtra.data.refi.totalInterest < withoutExtra.data.refi.totalInterest);
  assert.equal(withExtra.data.refi.effectiveMonthlyBudget, withoutExtra.data.refi.baseMonthlyPayment + 100);
});

test('Zero APR refinance and unrecouped origination fee break-even edge cases', () => {
  const base = presetToInput(PRESETS.undergrad);
  const zeroApr = calculateStudentLoanPlan({ ...base, refiAprPct: 0, refiTermYears: 5 });
  assert.equal(zeroApr.ok, true);
  if (!zeroApr.ok) return;
  assert.equal(zeroApr.data.refi.totalInterest, 0);
  assert.equal(zeroApr.data.refi.monthsToPayoff, 60);

  const badRefi = calculateStudentLoanPlan({
    ...base,
    refiAprPct: 11,
    refiTermYears: 20,
    originationFee: 2000,
  });
  assert.equal(badRefi.ok, true);
  if (!badRefi.ok) return;
  assert.equal(badRefi.data.breakEven.breakEvenMonth, null);
  assert.ok(badRefi.data.refi.netSavingsVsCurrent < 0);
});

test('Custom minimum payment below monthly interest triggers unreachable cap cleanly', () => {
  const res = calculateStudentLoanPlan({
    loans: [
      {
        id: 'x-1',
        name: 'Underpaid Loan',
        balance: 50000,
        aprPct: 12,
        minPayment: 100, // interest is $500/mo
        termYears: 10,
        paymentMode: 'payment',
        type: 'private',
      },
    ],
    strategy: 'avalanche',
    extraMonthlyPayment: 0,
    refiAprPct: 6,
    refiTermYears: 10,
    originationFee: 0,
    rollFeeIntoLoan: false,
    applyExtraToRefi: false,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.current.unreachable, true);
  assert.equal(res.data.current.monthsToPayoff, LIMITS.maxSimulationMonths);
  assert.equal(res.data.refi.unreachable, false);
  assert.equal(res.data.bestScenarioByTotalCost, 'refi');
});

test('Amortization schedule yearly aggregation matches monthly totals and closes at zero', () => {
  const res = calculateStudentLoanPlan(presetToInput(PRESETS.undergrad));
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const { refi } = res.data;
  const lastMonth = refi.monthlySchedule[refi.monthlySchedule.length - 1];
  const lastYear = refi.yearlySchedule[refi.yearlySchedule.length - 1];
  assert.equal(lastMonth.endingBalance, 0);
  assert.equal(lastYear.endingBalance, 0);
  assert.equal(lastMonth.cumulativeInterest, refi.totalInterest);
  assert.equal(lastYear.cumulativeInterest, refi.totalInterest);
  assert.equal(lastMonth.cumulativePrincipal, 32000);
});

test('CSV helpers neutralize spreadsheet formula prefixes and quote values safely', () => {
  assert.equal(csvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(csvCell('+100'), `"'+100"`);
  assert.equal(csvCell('-50'), `"'-50"`);
  assert.equal(csvCell('@cmd'), `"'@cmd"`);
  assert.equal(csvCell('Loan "A"'), `"Loan ""A"""`);

  const res = calculateStudentLoanPlan(presetToInput(PRESETS.undergrad));
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const schedCsv = buildScheduleCsv(res.data.refi.yearlySchedule, 'yearly', {
    period: 'Year',
    startingBalance: 'Start',
    payment: 'Payment',
    principal: 'Principal',
    interest: 'Interest',
    endingBalance: 'End',
    cumulativeInterest: 'CumInt',
  });
  assert.equal(schedCsv.split('\n').length, 8); // header + 7 years

  const trajCsv = buildTrajectoryCsv(res.data.trajectory, {
    month: 'Month',
    currentBalance: 'Current',
    strategyBalance: 'Strategy',
    refiBalance: 'Refi',
    currentCumInterest: 'CurInt',
    refiCumInterest: 'RefiInt',
  });
  assert.equal(trajCsv.split('\n').length, 1 + res.data.trajectory.length);
});

test('Validation rejects out-of-bounds, empty, and non-finite inputs', () => {
  const validLoan: LoanInput = {
    id: 'v-1',
    name: 'Valid Loan',
    balance: 10000,
    aprPct: 6,
    minPayment: 120,
    termYears: 10,
    paymentMode: 'term',
    type: 'federal',
  };
  const validBase: CalculatorInput = {
    loans: [validLoan],
    strategy: 'avalanche',
    extraMonthlyPayment: 0,
    refiAprPct: 5,
    refiTermYears: 10,
    originationFee: 0,
    rollFeeIntoLoan: false,
    applyExtraToRefi: false,
  };

  assert.deepEqual(calculateStudentLoanPlan({ ...validBase, loans: [] }), {
    ok: false,
    error: 'noLoans',
  });
  assert.deepEqual(
    calculateStudentLoanPlan({
      ...validBase,
      loans: Array.from({ length: 11 }, (_, i) => ({ ...validLoan, id: `l-${i}` })),
    }),
    { ok: false, error: 'tooManyLoans' },
  );
  assert.deepEqual(
    calculateStudentLoanPlan({ ...validBase, loans: [{ ...validLoan, name: '   ' }] }),
    { ok: false, error: 'loanNameEmpty', loanIndex: 0 },
  );
  assert.deepEqual(
    calculateStudentLoanPlan({ ...validBase, loans: [{ ...validLoan, balance: 0 }] }),
    { ok: false, error: 'balanceRange', loanIndex: 0 },
  );
  assert.deepEqual(
    calculateStudentLoanPlan({ ...validBase, loans: [{ ...validLoan, aprPct: 45 }] }),
    { ok: false, error: 'aprRange', loanIndex: 0 },
  );
  assert.deepEqual(
    calculateStudentLoanPlan({ ...validBase, loans: [{ ...validLoan, termYears: 35 }] }),
    { ok: false, error: 'termRange', loanIndex: 0 },
  );
  assert.deepEqual(
    calculateStudentLoanPlan({
      ...validBase,
      loans: [{ ...validLoan, paymentMode: 'payment', minPayment: 0 }],
    }),
    { ok: false, error: 'minPaymentRange', loanIndex: 0 },
  );
  assert.deepEqual(calculateStudentLoanPlan({ ...validBase, extraMonthlyPayment: -1 }), {
    ok: false,
    error: 'extraPaymentRange',
  });
  assert.deepEqual(calculateStudentLoanPlan({ ...validBase, refiAprPct: 31 }), {
    ok: false,
    error: 'refiAprRange',
  });
  assert.deepEqual(
    calculateStudentLoanPlan({ ...validBase, refiTermYears: 12 as 10 }),
    { ok: false, error: 'refiTermInvalid' },
  );
  assert.deepEqual(calculateStudentLoanPlan({ ...validBase, originationFee: 60000 }), {
    ok: false,
    error: 'originationFeeRange',
  });
  assert.deepEqual(calculateStudentLoanPlan({ ...validBase, refiAprPct: Number.NaN }), {
    ok: false,
    error: 'invalidNumber',
  });
});
