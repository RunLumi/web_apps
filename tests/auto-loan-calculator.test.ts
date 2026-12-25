import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import {
  buildScheduleCsv,
  calculateAutoLoan,
  DEFAULT_INPUT,
  fieldsForError,
  TERM_PRESETS,
  type CsvHeaders,
} from '../src/apps/auto-loan-calculator/loan.ts';
import { csvLayoutFor } from '../src/lib/i18n/format.ts';

function toCents(n: number): number {
  return Math.round((n + Number.EPSILON) * 100);
}

const SAMPLE_HEADERS: CsvHeaders = {
  month: 'Month',
  year: 'Year',
  startingBalance: 'Starting balance',
  basePayment: 'Base payment',
  extraPayment: 'Extra payment',
  totalPayment: 'Total payment',
  principal: 'Principal',
  interest: 'Interest',
  endingBalance: 'Ending balance',
};

test('default worked example matches exact amortization numbers', () => {
  const res = calculateAutoLoan(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const d = res.data;
  assert.equal(d.vehiclePrice, 32000);
  assert.equal(d.downPayment, 5000);
  assert.equal(d.tradeInValue, 3000);
  assert.equal(d.taxableBase, 29000);
  assert.equal(d.salesTax, 1885);
  assert.equal(d.fees, 500);
  assert.equal(d.outTheDoorPrice, 34385);
  assert.equal(d.principalFinanced, 26385);
  assert.equal(d.baseVehicleFinanced, 24000);
  assert.equal(d.taxAndFeesFinanced, 2385);
  assert.equal(d.baseMonthlyPayment, 516.25);
  assert.equal(d.effectiveMonthlyPayment, 516.25);
  assert.equal(d.totalInterest, 4590.25);
  assert.equal(d.totalLoanPayments, 30975.25);
  assert.equal(d.totalCost, 38975.25);
  assert.equal(d.basePayoffMonths, 60);
  assert.equal(d.actualPayoffMonths, 60);
  assert.equal(d.monthsSaved, 0);
  assert.equal(d.interestSaved, 0);
  assert.equal(d.monthlySchedule.length, 60);
  assert.equal(d.yearlySchedule.length, 5);

  const lastRow = d.monthlySchedule[d.monthlySchedule.length - 1];
  assert.equal(lastRow.endingBalance, 0);
  assert.equal(lastRow.extraPayment, 0);
  assert.equal(d.yearlySchedule[4].extraPayment, 0);
});

test('0% APR promotional financing charges zero interest and reaches 0.00 balance', () => {
  const res = calculateAutoLoan({
    ...DEFAULT_INPUT,
    aprPct: 0,
    vehiclePrice: 30000,
    downPayment: 6000,
    tradeInValue: 0,
    salesTaxPct: 0,
    fees: 0,
    loanTermMonths: 48,
    extraMonthlyPayment: 0,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.principalFinanced, 24000);
  assert.equal(res.data.baseMonthlyPayment, 500);
  assert.equal(res.data.totalInterest, 0);
  assert.equal(res.data.totalLoanPayments, 24000);
  assert.equal(res.data.totalCost, 30000);
  assert.equal(res.data.monthlySchedule.length, 48);
  assert.equal(res.data.monthlySchedule[47].endingBalance, 0);
  assert.ok(res.data.monthlySchedule.every((row) => row.interest === 0));
});

test('extra monthly principal payment reduces payoff months and total interest', () => {
  const res = calculateAutoLoan({
    ...DEFAULT_INPUT,
    extraMonthlyPayment: 100,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.baseMonthlyPayment, 516.25);
  assert.equal(res.data.effectiveMonthlyPayment, 616.25);
  assert.equal(res.data.actualPayoffMonths, 49);
  assert.equal(res.data.monthsSaved, 11);
  assert.equal(res.data.totalInterest, 3715.31);
  assert.equal(res.data.interestSaved, 874.94);
  assert.equal(res.data.totalCost, 38100.31);

  const lastRow = res.data.monthlySchedule[res.data.monthlySchedule.length - 1];
  assert.equal(lastRow.month, 49);
  assert.equal(lastRow.endingBalance, 0);

  const term60 = res.data.termComparison.find((row) => row.termMonths === 60);
  assert.ok(term60);
  assert.equal(term60.monthsSaved, 11);
  assert.equal(term60.interestSaved, 874.94);
});

test('huge extra payment pays off loan in month 1 with exact zero balance', () => {
  const res = calculateAutoLoan({
    ...DEFAULT_INPUT,
    extraMonthlyPayment: 50000,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.actualPayoffMonths, 1);
  assert.equal(res.data.monthsSaved, 59);
  assert.equal(res.data.monthlySchedule.length, 1);
  assert.equal(res.data.yearlySchedule.length, 1);
  assert.equal(res.data.monthlySchedule[0].endingBalance, 0);
  assert.equal(res.data.monthlySchedule[0].principal, res.data.principalFinanced);
});

test('trade-in tax credit toggle changes taxable base, sales tax, and interest', () => {
  const withCredit = calculateAutoLoan({ ...DEFAULT_INPUT, tradeInReducesTax: true });
  const withoutCredit = calculateAutoLoan({ ...DEFAULT_INPUT, tradeInReducesTax: false });
  assert.equal(withCredit.ok, true);
  assert.equal(withoutCredit.ok, true);
  if (!withCredit.ok || !withoutCredit.ok) return;

  assert.equal(withCredit.data.taxableBase, 29000);
  assert.equal(withoutCredit.data.taxableBase, 32000);
  assert.equal(withCredit.data.salesTax, 1885);
  assert.equal(withoutCredit.data.salesTax, 2080);
  assert.equal(withoutCredit.data.salesTax - withCredit.data.salesTax, 195);
  assert.equal(withoutCredit.data.principalFinanced, 26580);
  assert.equal(withoutCredit.data.baseMonthlyPayment, 520.07);
  assert.equal(withoutCredit.data.totalInterest, 4624.1);
  assert.equal(toCents(withoutCredit.data.totalInterest - withCredit.data.totalInterest), 3385);
});

test('term comparison returns 36, 48, 60, 72, and 84 months with exact figures', () => {
  const res = calculateAutoLoan(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.deepEqual(
    res.data.termComparison.map((row) => row.termMonths),
    [...TERM_PRESETS],
  );
  assert.equal(res.data.termComparison[0].monthlyPayment, 808.67);
  assert.equal(res.data.termComparison[0].totalInterest, 2727.28);
  assert.equal(res.data.termComparison[1].monthlyPayment, 625.72);
  assert.equal(res.data.termComparison[1].totalInterest, 3649.45);
  assert.equal(res.data.termComparison[2].monthlyPayment, 516.25);
  assert.equal(res.data.termComparison[2].totalInterest, 4590.25);
  assert.equal(res.data.termComparison[2].isSelected, true);
  assert.equal(res.data.termComparison[3].monthlyPayment, 443.53);
  assert.equal(res.data.termComparison[3].totalInterest, 5549.19);
  assert.equal(res.data.termComparison[4].monthlyPayment, 391.8);
  assert.equal(res.data.termComparison[4].totalInterest, 6526.39);
  assert.equal(res.data.termComparison.filter((row) => row.isSelected).length, 1);
});

test('full amortization accounting invariants hold across varied APRs and terms', () => {
  const scenarios = [
    { ...DEFAULT_INPUT, aprPct: 0, loanTermMonths: 36 },
    { ...DEFAULT_INPUT, aprPct: 4.99, loanTermMonths: 48, extraMonthlyPayment: 55.55 },
    { ...DEFAULT_INPUT, aprPct: 8.75, loanTermMonths: 72 },
    { ...DEFAULT_INPUT, aprPct: 12.9, loanTermMonths: 84, extraMonthlyPayment: 200 },
    {
      ...DEFAULT_INPUT,
      vehiclePrice: 20000,
      downPayment: 19000,
      tradeInValue: 1000,
      salesTaxPct: 8,
      fees: 350,
      aprPct: 5.5,
      loanTermMonths: 12,
    },
  ];

  for (const input of scenarios) {
    const res = calculateAutoLoan(input);
    assert.equal(res.ok, true);
    if (!res.ok) continue;

    let principalSumCents = 0;
    let interestSumCents = 0;
    let paymentSumCents = 0;

    for (const row of res.data.monthlySchedule) {
      assert.equal(toCents(row.startingBalance) - toCents(row.principal), toCents(row.endingBalance));
      assert.equal(toCents(row.principal) + toCents(row.interest), toCents(row.totalPayment));
      assert.equal(toCents(row.basePayment) + toCents(row.extraPayment), toCents(row.totalPayment));
      principalSumCents += toCents(row.principal);
      interestSumCents += toCents(row.interest);
      paymentSumCents += toCents(row.totalPayment);
    }

    assert.equal(principalSumCents, toCents(res.data.principalFinanced));
    assert.equal(interestSumCents, toCents(res.data.totalInterest));
    assert.equal(paymentSumCents, toCents(res.data.totalLoanPayments));
    assert.equal(res.data.monthlySchedule[res.data.monthlySchedule.length - 1].endingBalance, 0);
    assert.equal(
      toCents(res.data.baseVehicleFinanced) + toCents(res.data.taxAndFeesFinanced),
      toCents(res.data.principalFinanced),
    );
    assert.equal(
      res.data.yearlySchedule.reduce((acc, y) => acc + toCents(y.principal), 0),
      principalSumCents,
    );
    assert.equal(
      res.data.yearlySchedule.reduce((acc, y) => acc + toCents(y.interest), 0),
      interestSumCents,
    );
    assert.equal(res.data.yearlySchedule[res.data.yearlySchedule.length - 1].endingBalance, 0);
  }
});

test('CSV export follows RFC-4180 CRLF formatting and escapes special headers', () => {
  const res = calculateAutoLoan({ ...DEFAULT_INPUT, loanTermMonths: 12 });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const csv = buildScheduleCsv(res.data.monthlySchedule, {
    ...SAMPLE_HEADERS,
    totalPayment: 'Total, "payment"',
  });
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 13);
  assert.equal(
    lines[0],
    'Month,Year,Starting balance,Base payment,Extra payment,"Total, ""payment""",Principal,Interest,Ending balance',
  );
  assert.ok(lines[1].startsWith('1,1,26385.00,'));
  assert.ok(lines[12].endsWith(',0.00'));
});

test('invalid inputs return strict discriminated-union error codes', () => {
  const cases = [
    { input: { ...DEFAULT_INPUT, vehiclePrice: Number.NaN }, error: 'invalidNumber' },
    { input: { ...DEFAULT_INPUT, aprPct: Number.POSITIVE_INFINITY }, error: 'invalidNumber' },
    { input: { ...DEFAULT_INPUT, vehiclePrice: 50 }, error: 'vehiclePriceRange' },
    { input: { ...DEFAULT_INPUT, downPayment: -1 }, error: 'downPaymentRange' },
    { input: { ...DEFAULT_INPUT, downPayment: 33000 }, error: 'downPaymentExceedsPrice' },
    { input: { ...DEFAULT_INPUT, tradeInValue: -100 }, error: 'tradeInRange' },
    { input: { ...DEFAULT_INPUT, tradeInValue: 33000 }, error: 'tradeInRange' },
    { input: { ...DEFAULT_INPUT, salesTaxPct: 35 }, error: 'salesTaxRange' },
    { input: { ...DEFAULT_INPUT, fees: -10 }, error: 'feesRange' },
    { input: { ...DEFAULT_INPUT, aprPct: -1 }, error: 'aprRange' },
    { input: { ...DEFAULT_INPUT, aprPct: 60 }, error: 'aprRange' },
    { input: { ...DEFAULT_INPUT, loanTermMonths: 3 }, error: 'loanTermRange' },
    { input: { ...DEFAULT_INPUT, loanTermMonths: 60.5 }, error: 'loanTermRange' },
    { input: { ...DEFAULT_INPUT, extraMonthlyPayment: -5 }, error: 'extraPaymentRange' },
    {
      input: {
        ...DEFAULT_INPUT,
        vehiclePrice: 20000,
        downPayment: 15000,
        tradeInValue: 10000,
        salesTaxPct: 5,
        fees: 500,
      },
      error: 'noLoanBalance',
    },
  ] as const;

  for (const tc of cases) {
    const res = calculateAutoLoan(tc.input);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error, tc.error);
    }
  }
});

test('inclusive input limits pass at the edge and fail one step beyond it', () => {
  // Zero down, trade-in and fees keep every edge price financeable on its own.
  const edgeBase = { ...DEFAULT_INPUT, downPayment: 0, tradeInValue: 0, fees: 0 };

  const atEdge: Array<Partial<typeof DEFAULT_INPUT>> = [
    { vehiclePrice: 100 },
    { vehiclePrice: 10_000_000 },
    { aprPct: 0 },
    { aprPct: 50 },
    { salesTaxPct: 30 },
    { loanTermMonths: 6 },
    { loanTermMonths: 120 },
    { extraMonthlyPayment: 100_000 },
  ];
  for (const change of atEdge) {
    const res = calculateAutoLoan({ ...edgeBase, ...change });
    assert.equal(res.ok, true, `expected a valid result for ${JSON.stringify(change)}`);
  }

  const beyondEdge: Array<[Partial<typeof DEFAULT_INPUT>, string]> = [
    [{ vehiclePrice: 99.99 }, 'vehiclePriceRange'],
    [{ vehiclePrice: 10_000_000.01 }, 'vehiclePriceRange'],
    [{ aprPct: 50.01 }, 'aprRange'],
    [{ salesTaxPct: 30.01 }, 'salesTaxRange'],
    [{ loanTermMonths: 5 }, 'loanTermRange'],
    [{ loanTermMonths: 121 }, 'loanTermRange'],
    [{ extraMonthlyPayment: 100_000.01 }, 'extraPaymentRange'],
  ];
  for (const [change, error] of beyondEdge) {
    const res = calculateAutoLoan({ ...edgeBase, ...change });
    assert.deepEqual(res, { ok: false, error }, `expected ${error} for ${JSON.stringify(change)}`);
  }
});

test('schedule CSV follows the locale layout and still quotes cells holding the delimiter', () => {
  const res = calculateAutoLoan(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const rows = res.data.monthlySchedule;
  const french = buildScheduleCsv(rows, SAMPLE_HEADERS, csvLayoutFor('fr')).split('\r\n');
  assert.ok(french[1].startsWith('1;1;26385,00;516,25;0,00;516,25;'));
  assert.ok(french[60].endsWith(';0,00'));

  const english = buildScheduleCsv(rows, SAMPLE_HEADERS, csvLayoutFor('en')).split('\r\n');
  assert.ok(english[1].startsWith('1,1,26385.00,516.25,0.00,516.25,'));

  const tricky = { ...SAMPLE_HEADERS, month: 'Month; "n"', year: 'Year, n' };
  const header = buildScheduleCsv(rows, tricky, csvLayoutFor('fr')).split('\r\n')[0];
  assert.ok(header.startsWith('"Month; ""n""";Year, n;'));
});

test('each error names the input fields to mark invalid', () => {
  assert.deepEqual(fieldsForError('aprRange', DEFAULT_INPUT), ['aprPct']);
  assert.deepEqual(fieldsForError('noLoanBalance', DEFAULT_INPUT), ['downPayment', 'tradeInValue']);
  assert.deepEqual(
    fieldsForError('invalidNumber', { ...DEFAULT_INPUT, fees: Number.NaN, aprPct: Number.NaN }),
    ['fees', 'aprPct'],
  );
  assert.deepEqual(fieldsForError('invalidNumber', DEFAULT_INPUT), []);
});

test('near-zero APR gives the 0% payment instead of Infinity', () => {
  // At this rate (1 + r) rounds to 1, so the textbook formula divided by zero.
  const tiny = calculateAutoLoan({ ...DEFAULT_INPUT, aprPct: 0.0000000000001 });
  const zero = calculateAutoLoan({ ...DEFAULT_INPUT, aprPct: 0 });
  assert.equal(tiny.ok, true);
  assert.equal(zero.ok, true);
  if (!tiny.ok || !zero.ok) return;
  assert.ok(Number.isFinite(tiny.data.baseMonthlyPayment));
  assert.ok(Math.abs(tiny.data.baseMonthlyPayment - zero.data.baseMonthlyPayment) < 0.005);
});

test('every locale pack keeps title at 60 and description at 155 characters or fewer', () => {
  const dir = new URL('../src/apps/auto-loan-calculator/locales/', import.meta.url);
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    const pack = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(pack.title.length <= 60, `${file} title is ${pack.title.length} characters`);
    assert.ok(
      pack.description.length <= 155,
      `${file} description is ${pack.description.length} characters`,
    );
  }
});

test('the copy button names the schedule, and the copied CSV has the schedule columns', () => {
  const { ui } = JSON.parse(
    readFileSync(new URL('../src/apps/auto-loan-calculator/locales/en.json', import.meta.url), 'utf8'),
  );
  assert.match(ui.copySummary, /schedule/i);
  assert.doesNotMatch(ui.copySummary, /summary/i);

  const res = calculateAutoLoan(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const columns = [
    ui.monthCol,
    ui.yearCol,
    ui.startingBalanceCol,
    ui.basePaymentCol,
    ui.extraPaymentCol,
    ui.totalPaymentCol,
    ui.principalCol,
    ui.interestCol,
    ui.endingBalanceCol,
  ];
  const headers = Object.fromEntries(
    Object.keys(SAMPLE_HEADERS).map((key, i) => [key, columns[i]]),
  ) as CsvHeaders;
  const lines = buildScheduleCsv(res.data.monthlySchedule, headers).split('\r\n');
  assert.equal(lines[0], columns.join(','));
  assert.equal(lines.length, res.data.monthlySchedule.length + 1);
});
