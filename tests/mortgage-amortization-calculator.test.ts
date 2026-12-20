import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildAmortizationChartGeometry,
  buildAmortizationCsv,
  buildDonutGeometry,
  calculateMortgage,
  convertDownPayment,
  DEFAULT_INPUT,
  monthlyPrincipalAndInterest,
  sanitizeCsvCell,
  type AmortizationCsvHeaders,
  type MortgageInput,
} from '../src/apps/mortgage-amortization-calculator/mortgage.ts';

function approxEqual(actual: number, expected: number, tolerance = 0.01, msg?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${msg ? msg + ': ' : ''}expected ${actual} to be within ${tolerance} of ${expected} (diff=${Math.abs(actual - expected)})`,
  );
}

const SAMPLE_HEADERS: AmortizationCsvHeaders = {
  period: 'Period',
  date: 'Date',
  beginningBalance: 'Beginning Balance',
  principal: 'Principal',
  extraPrincipal: 'Extra Principal',
  interest: 'Interest',
  propertyTax: 'Property Tax',
  insurance: 'Insurance',
  pmi: 'PMI',
  hoa: 'HOA',
  totalPayment: 'Total Payment',
  endingBalance: 'Ending Balance',
  cumulativeInterest: 'Cumulative Interest',
  ltvPct: 'LTV (%)',
};

describe('mortgage-amortization-calculator pure logic', () => {
  it('computes classic $400k home / 20% down ($320k loan) / 6.5% / 30yr P&I = $2,022.62/mo', () => {
    const pi = monthlyPrincipalAndInterest(320_000, 6.5, 360);
    approxEqual(pi, 2022.62, 0.01, 'monthly P&I');

    const result = calculateMortgage(DEFAULT_INPUT);
    assert.equal(result.ok, true);
    if (!result.ok) return;

    assert.equal(result.data.loanAmount, 320_000);
    assert.equal(result.data.downPaymentAmount, 80_000);
    approxEqual(result.data.downPaymentPct, 20, 1e-6);
    approxEqual(result.data.initialLtvPct, 80, 1e-6);

    approxEqual(result.data.active.monthlyPI, 2022.62, 0.01, 'P&I');
    approxEqual(result.data.monthlyPropertyTax, 400, 0.01, 'Property tax');
    approxEqual(result.data.monthlyInsurance, 125, 0.01, 'Insurance');
    assert.equal(result.data.active.initialMonthlyPmi, 0, 'PMI must be 0 at 80% LTV');
    assert.equal(result.data.active.pmiAppliesInitially, false);
    assert.equal(result.data.active.pmiDropOffMonth, null);
    approxEqual(result.data.monthlyHoa, 150, 0.01, 'HOA');
    approxEqual(result.data.initialBreakdown.total, 2697.62, 0.01, 'Total monthly PITI+HOA');

    assert.equal(result.data.active.actualMonths, 360);
    assert.equal(result.data.active.payoffYear, 2055);
    assert.equal(result.data.active.payoffMonth, 12);
    assert.equal(result.data.active.monthlySchedule[359]?.endingBalance, 0);
    approxEqual(result.data.active.totalPrincipal, 320_000, 0.01, 'Total principal repaid');
    approxEqual(result.data.active.totalInterest, 408_142.36, 0.1, 'Total interest over 30y');
  });

  it('handles 0% interest edge case accurately', () => {
    const input: MortgageInput = {
      ...DEFAULT_INPUT,
      annualRatePct: 0,
      termYears: 20,
      annualPropertyTax: 0,
      annualInsurance: 0,
      monthlyHoa: 0,
      pmiRatePct: 0,
      extraMonthlyPrincipal: 0,
    };

    const result = calculateMortgage(input);
    assert.equal(result.ok, true);
    if (!result.ok) return;

    approxEqual(result.data.active.monthlyPI, 320_000 / 240, 1e-6);
    assert.equal(result.data.active.totalInterest, 0);
    approxEqual(result.data.active.totalPrincipal, 320_000, 0.01);
    assert.equal(result.data.active.actualMonths, 240);
    assert.equal(result.data.active.monthlySchedule[239]?.endingBalance, 0);
  });

  it('handles down payment bidirectional toggle conversion cleanly', () => {
    assert.equal(convertDownPayment(400_000, 20, 'percent', 'amount'), 80_000);
    assert.equal(convertDownPayment(400_000, 80_000, 'amount', 'percent'), 20);
    assert.equal(convertDownPayment(450_000, 10, 'percent', 'amount'), 45_000);
    assert.equal(convertDownPayment(450_000, 45_000, 'amount', 'percent'), 10);
    assert.equal(convertDownPayment(400_000, 15, 'percent', 'percent'), 15);
  });

  it('automatically applies and drops off PMI once beginning LTV reaches <= 80%', () => {
    const input: MortgageInput = {
      ...DEFAULT_INPUT,
      homePrice: 400_000,
      downPaymentMode: 'percent',
      downPaymentValue: 10, // $360,000 loan, 90% LTV
      annualRatePct: 6.5,
      termYears: 30,
      pmiRatePct: 0.5, // $150/mo
      extraMonthlyPrincipal: 0,
    };

    const result = calculateMortgage(input);
    assert.equal(result.ok, true);
    if (!result.ok) return;

    assert.equal(result.data.loanAmount, 360_000);
    approxEqual(result.data.initialLtvPct, 90, 1e-6);
    assert.equal(result.data.active.pmiAppliesInitially, true);
    approxEqual(result.data.active.initialMonthlyPmi, 150, 0.01);

    const dropOff = result.data.active.pmiDropOffMonth;
    assert.ok(dropOff !== null && dropOff > 1 && dropOff < 360, 'PMI should drop off mid-term');

    const dropOffRow = result.data.active.monthlySchedule[dropOff - 1]!;
    const priorRow = result.data.active.monthlySchedule[dropOff - 2]!;
    assert.ok(priorRow.beginningBalance > 320_000, 'Prior month beginning balance > 80% LTV');
    assert.ok(priorRow.pmi > 0, 'Prior month must charge PMI');
    assert.ok(dropOffRow.beginningBalance <= 320_000 + 1e-6, 'Drop-off month beginning balance <= 80% LTV');
    assert.equal(dropOffRow.pmi, 0, 'PMI must be 0 on drop-off month');
    assert.equal(dropOffRow.isPmiDropOff, true);

    // Every month after drop-off must have 0 PMI
    for (let i = dropOff - 1; i < result.data.active.monthlySchedule.length; i++) {
      assert.equal(result.data.active.monthlySchedule[i]!.pmi, 0);
    }
    assert.equal(result.data.active.pmiMonthsCharged, dropOff - 1);
    approxEqual(result.data.active.totalPmi, (dropOff - 1) * 150, 0.01);
  });

  it('reduces term, total interest, and PMI drop-off time with extra monthly principal', () => {
    const baseInput: MortgageInput = {
      ...DEFAULT_INPUT,
      downPaymentMode: 'percent',
      downPaymentValue: 10,
      pmiRatePct: 0.5,
      extraMonthlyPrincipal: 0,
    };
    const extraInput: MortgageInput = {
      ...baseInput,
      extraMonthlyPrincipal: 300,
    };

    const res = calculateMortgage(extraInput);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.ok(res.data.monthsSaved > 0, 'months saved should be positive');
    assert.ok(res.data.interestSaved > 0, 'interest saved should be positive');
    assert.ok(res.data.pmiSaved > 0, 'PMI saved should be positive when LTV starts > 80%');
    assert.ok(
      res.data.active.pmiDropOffMonth! < res.data.baseline.pmiDropOffMonth!,
      'PMI should drop off earlier with extra principal',
    );
    assert.equal(res.data.active.monthlySchedule[res.data.active.actualMonths - 1]!.endingBalance, 0);
    approxEqual(res.data.active.totalPrincipal, 360_000, 0.01);
  });

  it('ensures yearly schedule sums exactly match monthly schedule totals', () => {
    const input: MortgageInput = {
      ...DEFAULT_INPUT,
      downPaymentMode: 'amount',
      downPaymentValue: 40_000,
      pmiRatePct: 0.75,
      extraMonthlyPrincipal: 250,
    };
    const res = calculateMortgage(input);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const { monthlySchedule, yearlySchedule } = res.data.active;
    const sum = (arr: readonly number[]): number => arr.reduce((a, b) => a + b, 0);

    approxEqual(
      sum(yearlySchedule.map((r) => r.principal)),
      sum(monthlySchedule.map((r) => r.principal)),
      1e-6,
      'Principal sum',
    );
    approxEqual(
      sum(yearlySchedule.map((r) => r.extraPrincipal)),
      sum(monthlySchedule.map((r) => r.extraPrincipal)),
      1e-6,
      'Extra principal sum',
    );
    approxEqual(
      sum(yearlySchedule.map((r) => r.interest)),
      sum(monthlySchedule.map((r) => r.interest)),
      1e-6,
      'Interest sum',
    );
    approxEqual(
      sum(yearlySchedule.map((r) => r.pmi)),
      sum(monthlySchedule.map((r) => r.pmi)),
      1e-6,
      'PMI sum',
    );
    approxEqual(
      sum(yearlySchedule.map((r) => r.propertyTax)),
      sum(monthlySchedule.map((r) => r.propertyTax)),
      1e-6,
      'Tax sum',
    );
    approxEqual(
      sum(yearlySchedule.map((r) => r.insurance)),
      sum(monthlySchedule.map((r) => r.insurance)),
      1e-6,
      'Insurance sum',
    );
    approxEqual(
      sum(yearlySchedule.map((r) => r.hoa)),
      sum(monthlySchedule.map((r) => r.hoa)),
      1e-6,
      'HOA sum',
    );
    approxEqual(
      sum(yearlySchedule.map((r) => r.totalPayment)),
      sum(monthlySchedule.map((r) => r.totalPayment)),
      1e-6,
      'Total payment sum',
    );
    assert.equal(
      yearlySchedule.reduce((a, r) => a + r.monthsCount, 0),
      monthlySchedule.length,
    );
  });

  it('builds donut and amortization chart geometries safely', () => {
    const res = calculateMortgage({
      ...DEFAULT_INPUT,
      downPaymentValue: 10,
      extraMonthlyPrincipal: 200,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const donut = buildDonutGeometry([
      { key: 'pi', value: res.data.initialBreakdown.principalAndInterest, color: '#2563eb' },
      { key: 'tax', value: res.data.initialBreakdown.propertyTax, color: '#0d9488' },
      { key: 'ins', value: res.data.initialBreakdown.insurance, color: '#d97706' },
      { key: 'pmi', value: res.data.initialBreakdown.pmi, color: '#e11d48' },
      { key: 'hoa', value: res.data.initialBreakdown.hoa, color: '#7c3aed' },
    ]);
    assert.equal(donut.segments.length, 5);
    approxEqual(
      donut.segments.reduce((acc, seg) => acc + seg.fraction, 0),
      1,
      1e-9,
    );

    const chart = buildAmortizationChartGeometry(
      res.data.active.monthlySchedule,
      res.data.baseline.monthlySchedule,
      res.data.loanAmount,
      res.data.active.pmiDropOffMonth,
      true,
    );
    assert.ok(chart.balancePath.startsWith('M'));
    assert.ok(chart.principalAreaPath.endsWith('Z'));
    assert.ok(chart.interestAreaPath.endsWith('Z'));
    assert.ok(chart.baselineBalancePath !== null && chart.baselineBalancePath.startsWith('M'));
    assert.ok(chart.pmiDropOffX !== null && chart.pmiDropOffX > chart.padLeft);
  });

  it('exports formula-safe CSV for both yearly and monthly schedules', () => {
    assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(sanitizeCsvCell('+cmd|"/C calc"!A0'), "'+cmd|\"/C calc\"!A0".replaceAll('"', '""').replace(/^/, '"') + '"');
    assert.equal(sanitizeCsvCell('-100'), "'-100");
    assert.equal(sanitizeCsvCell('@HYPERLINK("x")'), "\"'@HYPERLINK(\"\"x\"\")\"");
    assert.equal(sanitizeCsvCell('Regular, Text'), '"Regular, Text"');
    assert.equal(sanitizeCsvCell(2022.62), '2022.62');

    const res = calculateMortgage(DEFAULT_INPUT);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const yearlyCsv = buildAmortizationCsv(
      'yearly',
      res.data.active.monthlySchedule,
      res.data.active.yearlySchedule,
      { ...SAMPLE_HEADERS, period: '=EVIL()' },
    );
    const yearlyLines = yearlyCsv.split('\r\n');
    assert.equal(yearlyLines.length, 31); // header + 30 years
    assert.ok(yearlyLines[0]!.startsWith("'=EVIL(),Date,"));

    const monthlyCsv = buildAmortizationCsv(
      'monthly',
      res.data.active.monthlySchedule,
      res.data.active.yearlySchedule,
      SAMPLE_HEADERS,
    );
    const monthlyLines = monthlyCsv.split('\r\n');
    assert.equal(monthlyLines.length, 361); // header + 360 months
    assert.ok(monthlyLines[1]!.startsWith('1,2026-01,320000.00,'));
  });

  it('rejects out-of-range and invalid inputs with specific error codes', () => {
    const cases: Array<[Partial<MortgageInput>, string]> = [
      [{ homePrice: Number.NaN }, 'invalidNumber'],
      [{ homePrice: 500 }, 'homePriceRange'],
      [{ downPaymentMode: 'percent', downPaymentValue: 100 }, 'downPaymentRange'],
      [{ downPaymentMode: 'amount', downPaymentValue: 400_000 }, 'downPaymentRange'],
      [{ annualRatePct: -1 }, 'annualRateRange'],
      [{ annualRatePct: 35 }, 'annualRateRange'],
      [{ termYears: 0 }, 'termYearsRange'],
      [{ termYears: 15.5 }, 'termYearsRange'],
      [{ startYear: 1900 }, 'startYearRange'],
      [{ startMonth: 13 }, 'startMonthRange'],
      [{ annualPropertyTax: -5 }, 'annualPropertyTaxRange'],
      [{ annualInsurance: -5 }, 'annualInsuranceRange'],
      [{ monthlyHoa: -1 }, 'monthlyHoaRange'],
      [{ pmiRatePct: 6 }, 'pmiRateRange'],
      [{ extraMonthlyPrincipal: -10 }, 'extraMonthlyPrincipalRange'],
    ];

    for (const [override, expectedError] of cases) {
      const res = calculateMortgage({ ...DEFAULT_INPUT, ...override });
      assert.equal(res.ok, false, `Expected failure for ${JSON.stringify(override)}`);
      if (!res.ok) {
        assert.equal(res.error, expectedError);
      }
    }
  });
});
