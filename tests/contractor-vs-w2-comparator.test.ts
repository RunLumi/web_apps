import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADDITIONAL_MEDICARE_THRESHOLD,
  buildCsvReport,
  buildSummaryText,
  calculateContractor,
  calculateW2,
  compareOffers,
  DEFAULT_INPUT,
  DEFAULT_SS_WAGE_BASE,
  PRESET_ORDER,
  PRESETS,
  recommendedBillableWeeks,
  SE_NET_EARNINGS_FACTOR,
  solveBreakEvenHourlyRate,
  validateInput,
  type ComparatorInput,
} from '../src/apps/contractor-vs-w2-comparator/offerCompare.ts';

function approx(actual: number, expected: number, tolerance = 0.02, message?: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    message ?? `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

test('default Software Engineer preset matches worked example exactly', () => {
  const result = compareOffers(DEFAULT_INPUT);

  // W-2 side
  approx(result.w2.cashGross, 150_000);
  approx(result.w2.employerMatchValue, 6_000);
  approx(result.w2.totalCompensation, 165_200);
  approx(result.w2.ssTax, 9_300);
  approx(result.w2.medicareTax, 2_175);
  approx(result.w2.additionalMedicareTax, 0);
  approx(result.w2.incomeTax, 40_500);
  approx(result.w2.totalTax, 51_975);
  approx(result.w2.effectiveTaxRatePct, 34.65);
  approx(result.w2.netCashTakeHome, 98_025);
  approx(result.w2.trueNetWealth, 106_025);

  // 1099 side
  assert.equal(result.contractor.billableHoursPerYear, 1_840);
  approx(result.contractor.grossRevenue, 174_800);
  approx(result.contractor.netBusinessProfit, 166_300);
  approx(result.contractor.seTaxableEarnings, 166_300 * SE_NET_EARNINGS_FACTOR);
  approx(result.contractor.seTax, 23_497.44);
  approx(result.contractor.seHalfDeduction, 11_748.72);
  approx(result.contractor.qbiDeduction, 26_350.26);
  approx(result.contractor.qbiTaxSavings, 5_797.06);
  approx(result.contractor.totalTax, 53_273.23);
  approx(result.contractor.effectiveTaxRatePct, 30.48);
  approx(result.contractor.netCashTakeHome, 90_226.77);
  approx(result.contractor.trueNetWealth, 105_226.77);

  // Verdict & break-even
  assert.equal(result.winner, 'w2');
  approx(result.annualAdvantage, -798.23);
  approx(result.breakEvenHourlyRate, 95.67);
  approx(result.multiplierVsW2Nominal, 1.33, 0.01);
});

test('all presets validate cleanly and break-even solver matches W-2 trueNetWealth', () => {
  for (const presetId of PRESET_ORDER) {
    const preset = PRESETS[presetId];
    assert.deepEqual(validateInput(preset), [], `Preset ${presetId} should be valid`);
    const result = compareOffers(preset);
    const atBreakEven = calculateContractor(preset.contractor, preset.tax, result.breakEvenHourlyRate);
    approx(
      atBreakEven.trueNetWealth,
      result.w2.trueNetWealth,
      20,
      `Preset ${presetId} break-even rate should match W-2 wealth`,
    );
  }
});

test('Staff Consultant preset applies Social Security cap and 0.9% Additional Medicare', () => {
  const input = PRESETS['staff-consultant'];
  const result = compareOffers(input);

  // W-2 cashGross = $210,000 (> $176,100 SS cap and > $200,000 Add'l Medicare)
  approx(result.w2.ssTax, DEFAULT_SS_WAGE_BASE * 0.062);
  approx(result.w2.additionalMedicareTax, (210_000 - ADDITIONAL_MEDICARE_THRESHOLD) * 0.009);

  // 1099 net profit = $225,000 - $14,000 = $211,000; seTaxable = 211,000 * 0.9235 = $194,858.50
  approx(result.contractor.seTaxableEarnings, 211_000 * SE_NET_EARNINGS_FACTOR);
  approx(result.contractor.seSsTax, DEFAULT_SS_WAGE_BASE * 0.124);
  approx(result.contractor.seAdditionalMedicareTax, 0);
  // Half-SE deduction excludes 0.9% Additional Medicare
  approx(
    result.contractor.seHalfDeduction,
    (result.contractor.seSsTax + result.contractor.seMedicareTax) * 0.5,
  );
});

test('half-SE deduction excludes 0.9% Additional Medicare above $200k SE earnings', () => {
  const highInput: ComparatorInput = {
    ...DEFAULT_INPUT,
    contractor: {
      ...DEFAULT_INPUT.contractor,
      hourlyRate: 180,
      billableHoursPerWeek: 40,
      billableWeeksPerYear: 46,
      businessExpenses: 10_000,
      enableSeHalfDeduction: true,
    },
    tax: {
      ...DEFAULT_INPUT.tax,
      includeAdditionalMedicare: true,
    },
  };
  const c = calculateContractor(highInput.contractor, highInput.tax);
  assert.ok(c.seTaxableEarnings > ADDITIONAL_MEDICARE_THRESHOLD);
  assert.ok(c.seAdditionalMedicareTax > 0);
  approx(c.seHalfDeduction, (c.seSsTax + c.seMedicareTax) * 0.5);
  assert.ok(c.seHalfDeduction < c.seTax * 0.5);
});

test('toggling QBI 20% deduction affects federal tax only and shifts break-even rate', () => {
  const withQbi = compareOffers(DEFAULT_INPUT);
  const withoutQbiInput: ComparatorInput = {
    ...DEFAULT_INPUT,
    contractor: { ...DEFAULT_INPUT.contractor, enableQbiDeduction: false },
  };
  const withoutQbi = compareOffers(withoutQbiInput);

  assert.equal(withoutQbi.contractor.qbiDeduction, 0);
  assert.equal(withoutQbi.contractor.qbiTaxSavings, 0);
  approx(withoutQbi.contractor.stateIncomeTax, withQbi.contractor.stateIncomeTax);
  assert.ok(withoutQbi.contractor.federalIncomeTax > withQbi.contractor.federalIncomeTax);
  assert.ok(withoutQbi.breakEvenHourlyRate > withQbi.breakEvenHourlyRate);
});

test('toggling half-SE deduction increases taxes and raises break-even rate', () => {
  const withHalf = compareOffers(DEFAULT_INPUT);
  const withoutHalf = compareOffers({
    ...DEFAULT_INPUT,
    contractor: { ...DEFAULT_INPUT.contractor, enableSeHalfDeduction: false },
  });

  assert.equal(withoutHalf.contractor.seHalfDeduction, 0);
  assert.ok(withoutHalf.contractor.incomeTax > withHalf.contractor.incomeTax);
  assert.ok(withoutHalf.breakEvenHourlyRate > withHalf.breakEvenHourlyRate);
});

test('higher self-paid health premium lowers 1099 net wealth and raises break-even rate', () => {
  const base = compareOffers(DEFAULT_INPUT);
  const pricierHealth = compareOffers({
    ...DEFAULT_INPUT,
    contractor: { ...DEFAULT_INPUT.contractor, healthInsurancePremium: 15_000 },
  });

  assert.ok(pricierHealth.contractor.trueNetWealth < base.contractor.trueNetWealth);
  assert.ok(pricierHealth.breakEvenHourlyRate > base.breakEvenHourlyRate);
});

test('deductions clamp safely when expenses and benefits exceed revenue', () => {
  const lowRev = calculateContractor(
    {
      hourlyRate: 10,
      billableHoursPerWeek: 10,
      billableWeeksPerYear: 10,
      businessExpenses: 5_000,
      healthInsurancePremium: 10_000,
      solo401kContribution: 10_000,
      enableQbiDeduction: true,
      enableSeHalfDeduction: true,
    },
    DEFAULT_INPUT.tax,
  );

  assert.equal(lowRev.netBusinessProfit, 0);
  assert.equal(lowRev.seTax, 0);
  assert.equal(lowRev.incomeTax, 0);
  assert.equal(lowRev.qbiDeduction, 0);
  assert.equal(lowRev.effectiveHealthDeduction, 0);
  assert.equal(lowRev.effectiveRetirementDeduction, 0);
});

test('recommendedBillableWeeks converts W-2 PTO and holidays accurately', () => {
  assert.equal(recommendedBillableWeeks(20, 10), 46);
  assert.equal(recommendedBillableWeeks(20, 11), 45.8);
  assert.equal(recommendedBillableWeeks(0, 0), 52);
  assert.equal(recommendedBillableWeeks(100, 40), 24);
});

test('editable Social Security wage base cap shifts payroll and SE taxes', () => {
  const lowCap = calculateW2(DEFAULT_INPUT.w2, { ...DEFAULT_INPUT.tax, ssWageBase: 100_000 });
  const highCap = calculateW2(DEFAULT_INPUT.w2, { ...DEFAULT_INPUT.tax, ssWageBase: 200_000 });
  approx(lowCap.ssTax, 6_200);
  approx(highCap.ssTax, 9_300);

  const beLowCap = solveBreakEvenHourlyRate(
    lowCap.trueNetWealth,
    DEFAULT_INPUT.contractor,
    { ...DEFAULT_INPUT.tax, ssWageBase: 100_000 },
  );
  assert.ok(beLowCap > 0 && Number.isFinite(beLowCap));
});

test('validateInput catches out-of-range, NaN, and excessive time-off inputs', () => {
  const invalid: ComparatorInput = {
    w2: {
      baseSalary: -1,
      annualBonus: Number.NaN,
      employerMatchPct: 120,
      employerHealthValue: -50,
      ptoDays: 100,
      paidHolidays: 40,
      annualPerks: 1_000_000,
    },
    contractor: {
      hourlyRate: 0,
      billableHoursPerWeek: 100,
      billableWeeksPerYear: 60,
      businessExpenses: -10,
      healthInsurancePremium: 200_000,
      solo401kContribution: 300_000,
      enableQbiDeduction: true,
      enableSeHalfDeduction: true,
    },
    tax: {
      federalTaxRatePct: 80,
      stateTaxRatePct: -2,
      ssWageBase: -1,
      includeAdditionalMedicare: true,
    },
  };

  const errs = validateInput(invalid);
  assert.ok(errs.includes('errW2BaseSalary'));
  assert.ok(errs.includes('errW2AnnualBonus'));
  assert.ok(errs.includes('errW2MatchPct'));
  assert.ok(errs.includes('errW2HealthValue'));
  assert.ok(errs.includes('errW2Perks'));
  assert.ok(errs.includes('errHourlyRate'));
  assert.ok(errs.includes('errHoursPerWeek'));
  assert.ok(errs.includes('errWeeksPerYear'));
  assert.ok(errs.includes('errBusinessExpenses'));
  assert.ok(errs.includes('errSelfHealth'));
  assert.ok(errs.includes('errSolo401k'));
  assert.ok(errs.includes('errFederalTaxRate'));
  assert.ok(errs.includes('errStateTaxRate'));
  assert.ok(errs.includes('errSsWageBase'));
});

test('sensitivityCurve is strictly increasing and spans break-even & current rates', () => {
  const result = compareOffers(DEFAULT_INPUT);
  const curve = result.sensitivityCurve;
  assert.ok(curve.length >= 20);
  assert.ok(curve[0].hourlyRate < result.breakEvenHourlyRate);
  assert.ok(curve[curve.length - 1].hourlyRate > result.breakEvenHourlyRate);
  assert.ok(curve[0].hourlyRate <= DEFAULT_INPUT.contractor.hourlyRate);
  assert.ok(curve[curve.length - 1].hourlyRate >= DEFAULT_INPUT.contractor.hourlyRate);

  for (let i = 1; i < curve.length; i += 1) {
    assert.ok(curve[i].hourlyRate > curve[i - 1].hourlyRate);
    assert.ok(curve[i].trueNetWealth > curve[i - 1].trueNetWealth);
  }
});

test('buildSummaryText and buildCsvReport emit well-formed exports with disclaimers', () => {
  const result = compareOffers(DEFAULT_INPUT);
  const summary = buildSummaryText(result, DEFAULT_INPUT);
  assert.ok(summary.includes('$95.67/hr'));
  assert.ok(summary.includes('not tax, legal, or financial advice'));

  const csv = buildCsvReport(result, DEFAULT_INPUT);
  const lines = csv.split('\n');
  assert.equal(lines[0], 'Metric,W-2 Full-Time,1099 Contractor,Difference (1099 - W-2)');
  assert.ok(lines.length >= 20);
  assert.ok(csv.includes('95.67'));
});
