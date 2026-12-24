import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRentalCsv,
  calculateRental,
  DEFAULT_RENTAL_INPUT,
  type RentalInput,
} from '../src/apps/rental-property-calculator/calc.ts';
import { formatNumber } from '../src/lib/i18n/format.ts';

function assertClose(actual: number | null, expected: number, eps = 1e-6) {
  assert.notEqual(actual, null);
  assert(
    Math.abs((actual as number) - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

test('calculateRental matches worked default example exactly', () => {
  const res = calculateRental(DEFAULT_RENTAL_INPUT);
  assert.notEqual(res, null);
  if (!res) return;

  assertClose(res.downPayment, 60000);
  assertClose(res.loanAmount, 240000);
  assertClose(res.totalCashInvested, 75000);
  assertClose(res.monthlyMortgage, 1516.963256, 1e-5);
  assertClose(res.grossMonthlyRent, 2600);
  assertClose(res.monthlyVacancy, 130);
  assertClose(res.effectiveMonthlyIncome, 2470);
  assertClose(res.monthlyTax, 300);
  assertClose(res.monthlyInsurance, 100);
  assertClose(res.monthlyHoa, 0);
  assertClose(res.monthlyMaintenance, 130);
  assertClose(res.monthlyManagement, 197.6);
  assertClose(res.monthlyOperatingExpenses, 727.6);
  assertClose(res.monthlyNoi, 1742.4);
  assertClose(res.annualNoi, 20908.8);
  assertClose(res.monthlyCashFlow, 225.436744, 1e-5);
  assertClose(res.annualCashFlow, 2705.240923, 1e-4);
  assertClose(res.capRatePct, 6.9696);
  assertClose(res.cashOnCashPct, 3.606988, 1e-5);
  assertClose(res.grm, 9.615385, 1e-5);
  assertClose(res.dscr, 1.148611, 1e-5);
  assertClose(res.rentToPricePct, 0.866667, 1e-5);
});

test('the worked example in en.json matches the calculator output', () => {
  // The English example quotes the default inputs. Each figure it states must match calculateRental at the
  // precision the page shows. Annual cash flow is 12 × the unrounded monthly figure: 225.4367… × 12 is $2,705.24.
  // Multiplying the rounded $225.44 by 12 gives $2,705.28, which the calculator does not produce.
  const { example } = JSON.parse(
    readFileSync(
      new URL('../src/apps/rental-property-calculator/locales/en.json', import.meta.url),
      'utf8',
    ),
  ) as { example: string };
  const res = calculateRental(DEFAULT_RENTAL_INPUT);
  assert.notEqual(res, null);
  if (!res) return;
  assert.notEqual(res.cashOnCashPct, null);
  assert.notEqual(res.dscr, null);

  const whole = (value: number) => '$' + formatNumber('en', value, { maximumFractionDigits: 0 });
  const money = (value: number) =>
    '$' + formatNumber('en', value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const plain = (value: number) =>
    formatNumber('en', value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const figures = [
    whole(DEFAULT_RENTAL_INPUT.purchasePrice),
    `${DEFAULT_RENTAL_INPUT.downPaymentPct}%`,
    whole(res.downPayment),
    `${DEFAULT_RENTAL_INPUT.interestRatePct}%`,
    `${DEFAULT_RENTAL_INPUT.loanTermYears} years`,
    whole(DEFAULT_RENTAL_INPUT.closingCosts),
    whole(DEFAULT_RENTAL_INPUT.rehabCosts),
    whole(res.totalCashInvested),
    whole(DEFAULT_RENTAL_INPUT.monthlyRent),
    `${DEFAULT_RENTAL_INPUT.vacancyPct}%`,
    whole(res.effectiveMonthlyIncome),
    whole(res.monthlyTax),
    whole(res.monthlyInsurance),
    whole(res.monthlyMaintenance),
    money(res.monthlyManagement),
    money(res.monthlyOperatingExpenses),
    money(res.monthlyNoi),
    money(res.annualNoi),
    money(res.monthlyMortgage),
    money(res.monthlyCashFlow),
    money(res.annualCashFlow),
    `${plain(res.capRatePct)}%`,
    `${plain(res.cashOnCashPct as number)}%`,
    plain(res.dscr as number),
  ];
  for (const figure of figures) {
    assert.ok(example.includes(figure), `Expected the en.json example to state ${figure}`);
  }
});

test('handles 0% interest loan using straight principal division', () => {
  const res = calculateRental({
    ...DEFAULT_RENTAL_INPUT,
    purchasePrice: 240000,
    downPaymentPct: 25,
    interestRatePct: 0,
    loanTermYears: 15,
  });
  assert.notEqual(res, null);
  if (!res) return;

  assertClose(res.loanAmount, 180000);
  assertClose(res.monthlyMortgage, 1000);
});

test('handles 100% cash purchase with null DSCR and zero mortgage', () => {
  const res = calculateRental({
    ...DEFAULT_RENTAL_INPUT,
    downPaymentPct: 100,
  });
  assert.notEqual(res, null);
  if (!res) return;

  assertClose(res.downPayment, 300000);
  assertClose(res.loanAmount, 0);
  assertClose(res.monthlyMortgage, 0);
  assert.equal(res.dscr, null);
  assertClose(res.monthlyCashFlow, res.monthlyNoi);
});

test('handles zero total cash invested with null cashOnCashPct', () => {
  const res = calculateRental({
    ...DEFAULT_RENTAL_INPUT,
    downPaymentPct: 0,
    closingCosts: 0,
    rehabCosts: 0,
  });
  assert.notEqual(res, null);
  if (!res) return;

  assertClose(res.totalCashInvested, 0);
  assert.equal(res.cashOnCashPct, null);
});

test('handles zero rent and negative cash flow scenarios', () => {
  const zeroRent = calculateRental({
    ...DEFAULT_RENTAL_INPUT,
    monthlyRent: 0,
  });
  assert.notEqual(zeroRent, null);
  if (zeroRent) {
    assert.equal(zeroRent.grm, null);
    assertClose(zeroRent.rentToPricePct, 0);
    assert(zeroRent.monthlyNoi < 0);
    assert(zeroRent.monthlyCashFlow < 0);
  }

  const negativeCashFlow = calculateRental({
    ...DEFAULT_RENTAL_INPUT,
    monthlyRent: 1500,
    monthlyHoa: 350,
  });
  assert.notEqual(negativeCashFlow, null);
  if (negativeCashFlow) {
    assert(negativeCashFlow.monthlyCashFlow < 0);
    assert(negativeCashFlow.annualCashFlow < 0);
    assert(negativeCashFlow.cashOnCashPct !== null && negativeCashFlow.cashOnCashPct < 0);
  }
});

test('handles valid boundary values accurately', () => {
  const minPrice = calculateRental({
    ...DEFAULT_RENTAL_INPUT,
    purchasePrice: 1,
    downPaymentPct: 0,
    interestRatePct: 50,
    loanTermYears: 1,
    vacancyPct: 100,
  });
  assert.notEqual(minPrice, null);
  if (minPrice) {
    assertClose(minPrice.effectiveMonthlyIncome, 0);
    assertClose(minPrice.monthlyManagement, 0);
    assertClose(minPrice.monthlyMaintenance, 130);
  }

  const maxBounds = calculateRental({
    ...DEFAULT_RENTAL_INPUT,
    purchasePrice: 1e9,
    loanTermYears: 50,
    maintenancePct: 100,
    managementPct: 100,
  });
  assert.notEqual(maxBounds, null);
});

test('returns null for out-of-bounds or non-finite inputs', () => {
  const invalidCases: Partial<RentalInput>[] = [
    { purchasePrice: 0 },
    { purchasePrice: -100 },
    { purchasePrice: 1e9 + 1 },
    { downPaymentPct: -0.1 },
    { downPaymentPct: 100.1 },
    { interestRatePct: -1 },
    { interestRatePct: 50.1 },
    { loanTermYears: 0 },
    { loanTermYears: 50.1 },
    { closingCosts: -1 },
    { rehabCosts: -1 },
    { monthlyRent: -1 },
    { vacancyPct: -1 },
    { vacancyPct: 101 },
    { annualTax: -1 },
    { annualInsurance: -1 },
    { monthlyHoa: -1 },
    { maintenancePct: -1 },
    { maintenancePct: 101 },
    { managementPct: -1 },
    { managementPct: 101 },
    { purchasePrice: Number.NaN },
    { monthlyRent: Number.POSITIVE_INFINITY },
    { interestRatePct: Number.NEGATIVE_INFINITY },
  ];

  for (const patch of invalidCases) {
    assert.equal(
      calculateRental({ ...DEFAULT_RENTAL_INPUT, ...patch }),
      null,
      `Expected null for patch ${JSON.stringify(patch)}`,
    );
  }
});

test('buildRentalCsv outputs RFC-4180 CSV with escaping and N/A handling', () => {
  const cashRes = calculateRental({
    ...DEFAULT_RENTAL_INPUT,
    downPaymentPct: 100,
  });
  assert.notEqual(cashRes, null);
  if (!cashRes) return;

  const csv = buildRentalCsv(cashRes, {
    metric: 'Item, "Type"',
    monthly: 'Monthly',
    annual: 'Annual',
    grossRent: 'Gross rent',
    dscr: 'DSCR',
    notApplicable: 'N/A',
  });

  const lines = csv.split('\r\n');
  assert.equal(lines[0], '"Item, ""Type""",Monthly,Annual');
  assert(lines.some((line) => line === 'Gross rent,2600.00,31200.00'));
  assert(lines.some((line) => line === 'DSCR,N/A,'));
});

test('buildRentalCsv uses the locale delimiter and decimal separator', () => {
  const res = calculateRental(DEFAULT_RENTAL_INPUT);
  assert.notEqual(res, null);
  if (!res) return;

  const csv = buildRentalCsv(
    res,
    { metric: 'Posten; Betrag', monthly: 'Monatlich', annual: 'Jährlich', grossRent: 'Bruttomiete' },
    {
      delimiter: ';',
      formatNumber: (value) => value.toFixed(2).replace('.', ','),
    },
  );

  const lines = csv.split('\r\n');
  assert.equal(lines[0], '"Posten; Betrag";Monatlich;Jährlich');
  assert(lines.some((line) => line === 'Bruttomiete;2600,00;31200,00'));
  assert(lines.some((line) => line === 'Cash Flow;225,44;2705,24'));
});
