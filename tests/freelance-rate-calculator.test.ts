import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  buildRateCsv,
  calculateFreelanceRate,
  DEFAULT_INPUT,
  escapeCsvCell,
  invalidField,
  switchRateUnit,
  type CsvLabels,
} from '../src/apps/freelance-rate-calculator/rate.ts';
import { csvLayoutFor } from '../src/lib/i18n/format.ts';

function assertClose(actual: number, expected: number, tolerance = 0.01) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

const sampleCsvLabels: CsvLabels = {
  metricCol: 'Metric',
  valueCol: 'Value',
  modeRow: 'Mode',
  modeTargetToRate: 'Target -> Rate',
  modeRateToIncome: 'Rate -> Income',
  hourlyRateRow: 'Hourly rate',
  dayRateRow: 'Day rate',
  monthlyRetainerRow: 'Monthly retainer',
  annualGrossRow: 'Annual gross',
  annualNetRow: 'Annual net',
  monthlyNetRow: 'Monthly net',
  annualTaxRow: 'Tax reserve',
  annualExpensesRow: 'Expenses',
  annualBufferRow: 'Profit buffer',
  billableHoursRow: 'Billable hours',
  billableDaysRow: 'Billable days',
  nonBillableHoursRow: 'Non-billable hours',
  salaryMultipleRow: 'Salary multiple',
  utilizationCol: 'Utilization',
  billableHoursCol: 'Billable hrs/yr',
  billableDaysCol: 'Billable days/yr',
  weeklyBillableCol: 'Billable hrs/wk',
  hourlyCol: 'Hourly rate',
  dayCol: 'Day rate',
  grossRevenueCol: 'Gross revenue/yr',
  netTakeHomeCol: 'Net take-home/yr',
  monthlyNetCol: 'Monthly net',
};

test('default target-to-rate worked example matches exact math', () => {
  const res = calculateFreelanceRate(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const d = res.data;
  assert.equal(d.mode, 'target-to-rate');
  assertClose(d.preTaxIncome, 125_000, 0.001);
  assertClose(d.annualTaxReserve, 35_000, 0.001);
  assertClose(d.annualExpenses, 8_000, 0.001);
  assertClose(d.annualProfitBuffer, 13_300, 0.001);
  assertClose(d.annualGrossRevenue, 146_300, 0.001);

  // Breakdown components sum exactly to gross revenue
  assertClose(
    d.annualNetTakeHome + d.annualTaxReserve + d.annualExpenses + d.annualProfitBuffer,
    d.annualGrossRevenue,
    0.001,
  );

  assertClose(d.totalWorkingHoursPerYear, 1_840, 0.001);
  assertClose(d.billableHoursPerYear, 1_196, 0.001);
  assertClose(d.nonBillableHoursPerYear, 644, 0.001);
  assertClose(d.billableDaysPerYear, 149.5, 0.001);
  assertClose(d.weeklyBillableHours, 26, 0.001);

  assertClose(d.minimumHourlyRate, 122.32, 0.01);
  assertClose(d.minimumDayRate, 978.6, 0.01);
  assertClose(d.recommendedMonthlyRetainer, 12_191.67, 0.01);
  assertClose(d.salariedPreTaxHourly, 60.1, 0.01);
  assertClose(d.equivalentSalaryMultiple, 2.04, 0.01);
  assert.equal(d.isNetLoss, false);
});

test('utilization sensitivity matrix covers 50%, 60%, 65%, 75%, 85%', () => {
  const res = calculateFreelanceRate(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const matrix = res.data.sensitivityMatrix;
  assert.deepEqual(
    matrix.map((r) => r.billablePct),
    [50, 60, 65, 75, 85],
  );
  assert.equal(matrix.filter((r) => r.isSelected).length, 1);
  assert.equal(matrix[2].billablePct, 65);
  assert.equal(matrix[2].isSelected, true);

  assertClose(matrix[0].billableHoursPerYear, 920, 0.001);
  assertClose(matrix[0].hourlyRate, 159.02, 0.01);
  assertClose(matrix[0].dayRate, 1_272.17, 0.01);

  assertClose(matrix[1].hourlyRate, 132.52, 0.01);
  assertClose(matrix[1].dayRate, 1_060.14, 0.01);

  assertClose(matrix[3].hourlyRate, 106.01, 0.01);
  assertClose(matrix[3].dayRate, 848.12, 0.01);

  assertClose(matrix[4].billableHoursPerYear, 1_564, 0.001);
  assertClose(matrix[4].hourlyRate, 93.54, 0.01);
  assertClose(matrix[4].dayRate, 748.34, 0.01);
});

test('reverse rate-to-income mode works for both hourly and day rates', () => {
  const hourlyRes = calculateFreelanceRate({
    ...DEFAULT_INPUT,
    mode: 'rate-to-income',
    rateUnit: 'hourly',
    inputRate: 150,
  });
  assert.equal(hourlyRes.ok, true);
  if (!hourlyRes.ok) return;

  assertClose(hourlyRes.data.annualGrossRevenue, 179_400, 0.01);
  assertClose(hourlyRes.data.annualProfitBuffer, 16_309.09, 0.01);
  assertClose(hourlyRes.data.annualExpenses, 8_000, 0.01);
  assertClose(hourlyRes.data.preTaxIncome, 155_090.91, 0.01);
  assertClose(hourlyRes.data.annualTaxReserve, 43_425.45, 0.01);
  assertClose(hourlyRes.data.annualNetTakeHome, 111_665.45, 0.01);
  assertClose(hourlyRes.data.monthlyNetTakeHome, 9_305.45, 0.01);
  assertClose(hourlyRes.data.dayRate, 1_200, 0.001);

  // Day rate equivalent (150 * 8 = 1200/day) yields identical results
  const dayRes = calculateFreelanceRate({
    ...DEFAULT_INPUT,
    mode: 'rate-to-income',
    rateUnit: 'day',
    inputRate: 1_200,
  });
  assert.equal(dayRes.ok, true);
  if (!dayRes.ok) return;

  assertClose(dayRes.data.hourlyRate, 150, 0.001);
  assertClose(dayRes.data.annualGrossRevenue, hourlyRes.data.annualGrossRevenue, 0.001);
  assertClose(dayRes.data.annualNetTakeHome, hourlyRes.data.annualNetTakeHome, 0.001);
});

test('forward and reverse modes round-trip cleanly', () => {
  const forward = calculateFreelanceRate(DEFAULT_INPUT);
  assert.equal(forward.ok, true);
  if (!forward.ok) return;

  const reversed = calculateFreelanceRate({
    ...DEFAULT_INPUT,
    mode: 'rate-to-income',
    rateUnit: 'hourly',
    inputRate: forward.data.minimumHourlyRate,
  });
  assert.equal(reversed.ok, true);
  if (!reversed.ok) return;

  assertClose(reversed.data.annualGrossRevenue, forward.data.annualGrossRevenue, 0.001);
  assertClose(reversed.data.annualTaxReserve, forward.data.annualTaxReserve, 0.001);
  assertClose(reversed.data.annualProfitBuffer, forward.data.annualProfitBuffer, 0.001);
  assertClose(reversed.data.annualNetTakeHome, DEFAULT_INPUT.targetNetIncome, 0.001);
});

test('0% tax, 0 expenses, and 0% profit buffer boundary case', () => {
  const res = calculateFreelanceRate({
    ...DEFAULT_INPUT,
    targetNetIncome: 100_000,
    annualExpenses: 0,
    taxRatePct: 0,
    profitBufferPct: 0,
    workingWeeks: 50,
    hoursPerWeek: 40,
    billablePct: 100,
    hoursPerDay: 8,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assertClose(res.data.annualGrossRevenue, 100_000, 0.001);
  assertClose(res.data.annualTaxReserve, 0, 0.001);
  assertClose(res.data.annualProfitBuffer, 0, 0.001);
  assertClose(res.data.billableHoursPerYear, 2_000, 0.001);
  assertClose(res.data.billableDaysPerYear, 250, 0.001);
  assertClose(res.data.minimumHourlyRate, 50, 0.001);
  assertClose(res.data.minimumDayRate, 400, 0.001);
});

test('reverse mode handles revenue below expenses without taxing a loss', () => {
  const res = calculateFreelanceRate({
    ...DEFAULT_INPUT,
    mode: 'rate-to-income',
    rateUnit: 'hourly',
    inputRate: 2,
    annualExpenses: 8_000,
    taxRatePct: 28,
    profitBufferPct: 10,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.isNetLoss, true);
  assert.equal(res.data.annualTaxReserve, 0);
  assert.ok(res.data.annualNetTakeHome < 0);
  assertClose(
    res.data.annualNetTakeHome +
      res.data.annualTaxReserve +
      res.data.annualExpenses +
      res.data.annualProfitBuffer,
    res.data.annualGrossRevenue,
    0.001,
  );
});

test('validation rejects invalid bounds and non-finite values', () => {
  const invalidCases: Array<[Partial<typeof DEFAULT_INPUT>, string]> = [
    [{ taxRatePct: 90 }, 'taxRateRange'],
    [{ taxRatePct: 95 }, 'taxRateRange'],
    [{ taxRatePct: -1 }, 'taxRateRange'],
    [{ billablePct: 0 }, 'billablePctRange'],
    [{ billablePct: -10 }, 'billablePctRange'],
    [{ billablePct: 101 }, 'billablePctRange'],
    [{ workingWeeks: 0 }, 'workingWeeksRange'],
    [{ workingWeeks: 53 }, 'workingWeeksRange'],
    [{ hoursPerWeek: 0 }, 'hoursPerWeekRange'],
    [{ hoursPerDay: 0 }, 'hoursPerDayRange'],
    [{ hoursPerDay: 25 }, 'hoursPerDayRange'],
    [{ annualExpenses: -100 }, 'expensesRange'],
    [{ profitBufferPct: -5 }, 'profitBufferRange'],
    [{ targetNetIncome: -1 }, 'targetNetRange'],
    [{ targetNetIncome: Number.NaN }, 'invalidNumber'],
    [{ mode: 'rate-to-income', inputRate: -20 }, 'inputRateRange'],
    [{ mode: 'rate-to-income', inputRate: Number.POSITIVE_INFINITY }, 'invalidNumber'],
  ];

  for (const [override, expectedError] of invalidCases) {
    const res = calculateFreelanceRate({ ...DEFAULT_INPUT, ...override });
    assert.equal(res.ok, false, `Expected error ${expectedError} for ${JSON.stringify(override)}`);
    if (!res.ok) {
      assert.equal(res.error, expectedError);
    }
  }
});

test('RFC-4180 CSV escaping and full export format', () => {
  assert.equal(escapeCsvCell('simple'), 'simple');
  assert.equal(escapeCsvCell('hello, world'), '"hello, world"');
  assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvCell('line1\nline2'), '"line1\nline2"');

  const res = calculateFreelanceRate(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const csv = buildRateCsv(res.data, {
    ...sampleCsvLabels,
    hourlyRateRow: 'Hourly, "min" rate',
  });
  const lines = csv.split('\r\n');
  assert.ok(lines.length >= 20);
  assert.equal(lines[0], 'Metric,Value');
  assert.ok(lines.includes('"Hourly, ""min"" rate",122.32'));
  assert.ok(lines.includes('Annual gross,146300.00'));
  assert.ok(lines.some((line) => line.startsWith('65%,1196.0,149.50,26.0,122.32,978.60')));
});

test('exact break-even revenue is not reported as a net loss by float noise', () => {
  // 4.4 x 2,000 h = 8,800 gross; 8,800 / 1.1 = 8,000 expenses, but floats give -9e-13.
  const res = calculateFreelanceRate({
    ...DEFAULT_INPUT,
    mode: 'rate-to-income',
    inputRate: 4.4,
    workingWeeks: 50,
    billablePct: 100,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.isNetLoss, false);
  assert.ok(Object.is(res.data.annualNetTakeHome, 0));
  assert.ok(buildRateCsv(res.data, sampleCsvLabels).includes('Annual net,0.00'));
});

test('CSV uses semicolons and decimal commas for locales that expect them', () => {
  const res = calculateFreelanceRate(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const csv = buildRateCsv(
    res.data,
    { ...sampleCsvLabels, hourlyRateRow: 'Hourly; min' },
    csvLayoutFor('de'),
  );
  const lines = csv.split('\r\n');
  assert.equal(lines[0], 'Metric;Value');
  assert.ok(lines.includes('"Hourly; min";122,32'));
  assert.ok(lines.includes('Annual gross;146300,00'));
  assert.ok(lines.some((line) => line.startsWith('65%;1196,0;149,50;26,0;122,32;978,60')));
  assert.ok(buildRateCsv(res.data, sampleCsvLabels, csvLayoutFor('ja')).includes('146300.00'));
});

test('switching the rate unit converts, and switching straight back does not drift', () => {
  const day = switchRateUnit('150', 'day', '8');
  assert.equal(day.rate, '1200');
  const hourly = switchRateUnit('100', 'hourly', '3');
  assert.equal(hourly.rate, '33.33');
  assert.equal(switchRateUnit(hourly.rate, 'day', '3', hourly.swap).rate, '100');
  // An edited rate or changed day length is converted afresh.
  assert.equal(switchRateUnit('40', 'day', '3', hourly.swap).rate, '120');
  assert.equal(switchRateUnit(hourly.rate, 'day', '6', hourly.swap).rate, '199.98');
});

test('switching the rate unit leaves unusable input alone', () => {
  assert.deepEqual(switchRateUnit('', 'day', '8'), { rate: '' });
  assert.deepEqual(switchRateUnit('150', 'day', '0'), { rate: '150' });
});

test('profit buffer is added on top of pre-tax pay and expenses, not taken from revenue', () => {
  const res = calculateFreelanceRate(DEFAULT_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  const { preTaxIncome, annualExpenses, annualProfitBuffer } = res.data;
  assertClose(annualProfitBuffer, (preTaxIncome + annualExpenses) * 0.1, 0.001);
});

test('CSV leaves the salary multiple empty when there is no pre-tax income to compare', () => {
  const res = calculateFreelanceRate({ ...DEFAULT_INPUT, mode: 'rate-to-income', inputRate: 2 });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.ok(buildRateCsv(res.data, sampleCsvLabels).split('\r\n').includes('Salary multiple,'));
});

test('switching the rate unit does not convert with a day longer than 24 hours', () => {
  assert.deepEqual(switchRateUnit('150', 'day', '80'), { rate: '150' });
  assert.equal(switchRateUnit('10', 'day', '24').rate, '240');
});

test('invalidField names the input that caused the error', () => {
  assert.equal(invalidField(DEFAULT_INPUT), null);
  assert.equal(invalidField({ ...DEFAULT_INPUT, taxRatePct: 90 }), 'taxRatePct');
  assert.equal(invalidField({ ...DEFAULT_INPUT, hoursPerWeek: Number.NaN }), 'hoursPerWeek');
  assert.equal(invalidField({ ...DEFAULT_INPUT, mode: 'rate-to-income', inputRate: -1 }), 'inputRate');
});

test('every number input is marked invalid and pointed at the error message', () => {
  const app = readFileSync(
    new URL('../src/apps/freelance-rate-calculator/App.tsx', import.meta.url),
    'utf8',
  );
  const inputs = app.match(/<input\b[\s\S]*?\/>/g) ?? [];
  assert.equal(inputs.length, 9);
  for (const tag of inputs) {
    const field = /value=\{form\.(\w+)\}/.exec(tag)?.[1];
    assert.ok(tag.includes(`{...errorProps('${field}')}`), `${field} is not linked to the error`);
  }
  assert.match(app, /<p id=\{errorId\} role="alert">/);
  assert.match(app, /'aria-invalid': invalid === field \|\| undefined/);
  assert.match(app, /'aria-describedby': invalid === field \? errorId : undefined/);
});
