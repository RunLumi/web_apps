import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvReport,
  buildTextSummary,
  computeEmployerMatch,
  computeMaxEmployerMatch,
  DEFAULT_INPUT,
  PRESET_ORDER,
  PRESETS,
  simulateRetirement,
  SWR_COMPARISON_RATES,
  validateInput,
  type SimulatorInput,
} from '../src/apps/retirement-swr-simulator/retirementSim.ts';

test('default input passes validation and preserves accounting identity', () => {
  assert.deepEqual(validateInput(DEFAULT_INPUT), []);

  const result = simulateRetirement(DEFAULT_INPUT);
  assert.equal(result.accumulationYears, 33);
  assert.equal(result.retirementYears, 30);
  assert.equal(result.ledger.length, 63);
  assert.equal(result.swrComparisons.length, SWR_COMPARISON_RATES.length);

  const sumComponents =
    result.breakdown.startingBalanceNominal +
    result.breakdown.employeeTotalNominal +
    result.breakdown.employerTotalNominal +
    result.breakdown.investmentGrowthNominal;
  assert.ok(Math.abs(sumComponents - result.retirementBalanceNominal) < 0.01);
});

test('worked example matches documented numbers exactly', () => {
  const exampleInput: SimulatorInput = {
    ...DEFAULT_INPUT,
    currentAge: 35,
    retirementAge: 65,
    horizonAge: 95,
    currentBalance: 50_000,
    annualSalary: 100_000,
    employeeContribPct: 10,
  };

  assert.deepEqual(validateInput(exampleInput), []);
  const r = simulateRetirement(exampleInput);

  assert.equal(Math.round(r.firstYearEmployerMatch), 4_000);
  assert.equal(Math.round(r.retirementBalanceNominal), 2_258_876);
  assert.equal(Math.round(r.retirementBalanceReal), 1_076_903);
  assert.equal(Math.round(r.primaryScenario.initialAnnualWithdrawalReal), 43_076);
  assert.equal(Math.round(r.primaryScenario.initialMonthlyWithdrawalReal), 3_590);
  assert.equal(Math.round(r.primaryScenario.totalFirstYearMonthlyIncomeReal), 5_590);
  assert.equal(Math.round(r.primaryScenario.horizonBalanceReal), 474_269);
  assert.equal(r.primaryScenario.depletionAge, null);
  assert.equal(r.primaryScenario.lastsFullHorizon, true);

  const expectedMonthlyReal = [2_692, 3_141, 3_590, 4_038];
  const expectedEndingReal = [995_399, 734_834, 474_269, 213_705];
  r.swrComparisons.forEach((s, i) => {
    assert.equal(s.swrPct, SWR_COMPARISON_RATES[i]);
    assert.equal(Math.round(s.initialMonthlyWithdrawalReal), expectedMonthlyReal[i]);
    assert.equal(Math.round(s.horizonBalanceReal), expectedEndingReal[i]);
    assert.equal(s.depletionAge, null);
  });
});

test('tiered employer match handles below tier 1, partial tier 2, full match, and zero salary', () => {
  assert.equal(computeEmployerMatch(0, 5_000, 100, 3, 50, 2), 0);
  assert.equal(computeEmployerMatch(100_000, 0, 100, 3, 50, 2), 0);
  // 2% contribution -> Tier 1 only = $2,000
  assert.equal(Math.round(computeEmployerMatch(100_000, 2_000, 100, 3, 50, 2)), 2_000);
  // 4% contribution -> Tier 1 ($3,000) + half of 1% Tier 2 ($500) = $3,500
  assert.equal(Math.round(computeEmployerMatch(100_000, 4_000, 100, 3, 50, 2)), 3_500);
  // 10% contribution -> full cap ($3,000 + $1,000 = $4,000)
  assert.equal(Math.round(computeEmployerMatch(100_000, 10_000, 100, 3, 50, 2)), 4_000);
  assert.equal(Math.round(computeMaxEmployerMatch(100_000, 100, 3, 50, 2)), 4_000);

  const lowContrib = simulateRetirement({
    ...DEFAULT_INPUT,
    annualSalary: 100_000,
    employeeContribPct: 2,
  });
  assert.equal(Math.round(lowContrib.firstYearUnclaimedMatch), 2_000);
});

test('IRS deferral limit and age 50+ catch-up cap enforce correctly across age transition', () => {
  const input: SimulatorInput = {
    ...DEFAULT_INPUT,
    currentAge: 49,
    retirementAge: 52,
    horizonAge: 85,
    annualSalary: 200_000,
    contributionMode: 'percent',
    employeeContribPct: 25,
    inflationPct: 0,
    applyIrsLimit: true,
    irsBaseLimit: 23_500,
    irsCatchUpLimit: 7_500,
  };

  const capped = simulateRetirement(input);
  // Year 1 (age 49): capped at $23,500
  assert.equal(capped.ledger[0].isCatchUpYear, false);
  assert.equal(capped.ledger[0].wasIrsCapped, true);
  assert.equal(capped.ledger[0].employeeContribNominal, 23_500);
  // Year 2 (age 50): catch-up unlocks -> $31,000
  assert.equal(capped.ledger[1].isCatchUpYear, true);
  assert.equal(capped.ledger[1].wasIrsCapped, true);
  assert.equal(capped.ledger[1].employeeContribNominal, 31_000);
  assert.equal(capped.yearsCappedByIrs, 3);
  assert.equal(capped.yearsWithCatchUp, 2);

  // Disabling cap allows full 25% of $200,000 = $50,000
  const uncapped = simulateRetirement({ ...input, applyIrsLimit: false });
  assert.equal(uncapped.ledger[0].employeeContribNominal, 50_000);
  assert.equal(uncapped.yearsCappedByIrs, 0);
  assert.ok(uncapped.retirementBalanceNominal > capped.retirementBalanceNominal);
});

test('fixed dollar contribution mode respects inflation indexing and IRS cap', () => {
  const fixed = simulateRetirement({
    ...DEFAULT_INPUT,
    contributionMode: 'fixed',
    employeeContribFixed: 30_000,
    applyIrsLimit: true,
    irsBaseLimit: 23_500,
    inflationPct: 0,
  });
  assert.equal(fixed.firstYearWasCapped, true);
  assert.equal(fixed.firstYearEmployeeContrib, 23_500);
});

test('zero inflation makes nominal and real values identical', () => {
  const r = simulateRetirement({ ...DEFAULT_INPUT, inflationPct: 0 });
  assert.ok(Math.abs(r.retirementBalanceNominal - r.retirementBalanceReal) < 0.001);
  assert.ok(
    Math.abs(
      r.primaryScenario.horizonBalanceNominal - r.primaryScenario.horizonBalanceReal,
    ) < 0.001,
  );
  assert.ok(
    Math.abs(
      r.primaryScenario.initialAnnualWithdrawalNominal -
        r.primaryScenario.initialAnnualWithdrawalReal,
    ) < 0.001,
  );
});

test('all built-in presets validate and exhibit expected monotonicity across SWR rates', () => {
  for (const presetId of PRESET_ORDER) {
    const inp: SimulatorInput = { ...DEFAULT_INPUT, ...PRESETS[presetId] };
    assert.deepEqual(validateInput(inp), [], `Preset ${presetId} should be valid`);
    const r = simulateRetirement(inp);
    assert.equal(r.swrComparisons.length, 4);
    for (let i = 1; i < r.swrComparisons.length; i += 1) {
      assert.ok(
        r.swrComparisons[i].initialAnnualWithdrawalReal >=
          r.swrComparisons[i - 1].initialAnnualWithdrawalReal,
      );
      assert.ok(
        r.swrComparisons[i].horizonBalanceReal <= r.swrComparisons[i - 1].horizonBalanceReal,
      );
    }
  }
});

test('early-fire preset depletes at 4.5% SWR and CSV/summary builders work safely', () => {
  const inp: SimulatorInput = { ...DEFAULT_INPUT, ...PRESETS['early-fire'] };
  const r = simulateRetirement(inp);
  const swr45 = r.swrComparisons[3];
  assert.equal(swr45.swrPct, 4.5);
  assert.equal(swr45.lastsFullHorizon, false);
  assert.ok(swr45.depletionAge !== null && swr45.depletionAge < inp.horizonAge);
  assert.equal(swr45.horizonBalanceReal, 0);

  const csv = buildCsvReport(r, 'real', {
    year: 'Year',
    age: 'Age',
    phase: 'Phase, Kind',
    phaseAccumulation: 'Accumulation',
    phaseRetirement: 'Retirement',
    salary: 'Salary',
    employeeContrib: 'Employee',
    employerMatch: 'Match',
    irsLimit: 'IRS Limit',
    withdrawal: 'Withdrawal',
    otherIncome: 'Other',
    growth: 'Growth',
    endBalance: 'End',
  });
  const lines = csv.split('\n');
  assert.equal(lines.length, r.ledger.length + 1);
  assert.ok(lines[0].includes('"Phase, Kind"'));

  const summary = buildTextSummary(
    inp,
    r,
    'real',
    {
      title: 'Summary',
      displayMode: 'Mode',
      modeNominal: 'Nominal',
      modeReal: 'Real',
      ages: 'Ages',
      retirementBalance: 'Ret Bal',
      primarySwr: 'SWR',
      annualWithdrawal: 'Annual',
      monthlyWithdrawal: 'Monthly',
      totalMonthlyIncome: 'Total Mo',
      horizonBalance: 'End Bal',
      depletionAge: 'Depletes',
      lastsFullHorizon: 'Lasts',
      matrixHeading: 'Matrix',
      disclaimer: 'Note',
    },
    (v) => `$${Math.round(v)}`,
  );
  assert.ok(summary.includes('3.0%:'));
  assert.ok(summary.includes('4.5%:'));
  assert.ok(summary.includes('Depletes'));
});

test('validateInput catches out-of-range, non-integer age, NaN, and inverted age bounds', () => {
  assert.ok(validateInput({ ...DEFAULT_INPUT, currentAge: 17 }).includes('errCurrentAge'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, currentAge: 32.5 }).includes('errCurrentAge'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, retirementAge: 20 }).includes('errRetirementAge'));
  assert.ok(
    validateInput({ ...DEFAULT_INPUT, currentAge: 65, retirementAge: 65 }).includes(
      'errRetirementOrder',
    ),
  );
  assert.ok(validateInput({ ...DEFAULT_INPUT, horizonAge: 80 }).includes('errHorizonAge'));
  assert.ok(
    validateInput({ ...DEFAULT_INPUT, retirementAge: 85, horizonAge: 85 }).includes(
      'errHorizonOrder',
    ),
  );
  assert.ok(validateInput({ ...DEFAULT_INPUT, currentBalance: -1 }).includes('errBalance'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, annualSalary: Number.NaN }).includes('errSalary'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, employeeContribPct: 120 }).includes('errContribPct'));
  assert.ok(
    validateInput({
      ...DEFAULT_INPUT,
      contributionMode: 'fixed',
      employeeContribFixed: 250_000,
    }).includes('errContribFixed'),
  );
  assert.ok(validateInput({ ...DEFAULT_INPUT, irsBaseLimit: -100 }).includes('errIrsLimit'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, irsCatchUpLimit: 200_000 }).includes('errCatchUpLimit'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, tier1MatchPct: 250 }).includes('errMatchPct'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, tier2CapPct: 60 }).includes('errMatchCapPct'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, annualSalaryGrowthPct: 25 }).includes('errSalaryGrowth'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, preRetirementReturnPct: -10 }).includes('errPreReturn'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, postRetirementReturnPct: 20 }).includes('errPostReturn'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, inflationPct: 15 }).includes('errInflation'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, otherRetirementIncome: -5 }).includes('errOtherIncome'));
  assert.ok(validateInput({ ...DEFAULT_INPUT, primarySwrPct: 7.0 }).includes('errPrimarySwr'));
});
