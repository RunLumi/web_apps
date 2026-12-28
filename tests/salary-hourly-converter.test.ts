import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSalaryCsv,
  calculateSalary,
  DEFAULT_INPUT,
  PAY_PERIODS,
  type PayPeriod,
  type SalaryCsvLabels,
} from '../src/apps/salary-hourly-converter/salary.ts';

function approxEqual(actual: number, expected: number, epsilon = 1e-2, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    msg ?? `Expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

const SAMPLE_LABELS: SalaryCsvLabels = {
  metricCol: 'Pay period',
  adjustedCol: 'Adjusted pay',
  unadjustedCol: 'Unadjusted (52 wks)',
  differenceCol: 'Difference',
  periodLabels: {
    hourly: 'Hourly',
    daily: 'Daily',
    weekly: 'Weekly',
    biweekly: 'Biweekly (26/yr)',
    semimonthly: 'Semi-monthly (24/yr)',
    monthly: 'Monthly (12/yr)',
    annual: 'Annual',
  },
  effectiveHourlyLabel: 'Effective hourly rate',
  effectiveDailyLabel: 'Effective daily rate',
  paidHoursLabel: 'Total paid hours',
  unpaidHoursLabel: 'Unpaid hours off',
  paidTimeOffHoursLabel: 'Paid PTO & holiday hours',
  actualWorkedHoursLabel: 'Actual hours worked',
};

test('default $50/hr worked example matches exact figures', () => {
  const res = calculateSalary(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const d = res.data;
  assert.equal(d.totalScheduledDays, 260);
  assert.equal(d.totalScheduledHours, 2080);
  assert.equal(d.paidDays, 260);
  assert.equal(d.paidHours, 2080);
  assert.equal(d.totalUnpaidDays, 0);
  assert.equal(d.totalPaidTimeOffDays, 25);
  assert.equal(d.totalPaidTimeOffHours, 200);
  assert.equal(d.actualWorkedDays, 235);
  assert.equal(d.actualWorkedHours, 1880);
  assert.equal(d.hasUnpaidAdjustment, false);

  approxEqual(d.adjusted.hourly, 50.0, 1e-6);
  approxEqual(d.adjusted.daily, 400.0, 1e-6);
  approxEqual(d.adjusted.weekly, 2000.0, 1e-6);
  approxEqual(d.adjusted.biweekly, 4000.0, 1e-6);
  approxEqual(d.adjusted.semimonthly, 4333.33, 0.01);
  approxEqual(d.adjusted.monthly, 8666.67, 0.01);
  approxEqual(d.adjusted.annual, 104000.0, 1e-6);

  approxEqual(d.effectiveHourlyRate, 55.32, 0.01);
  approxEqual(d.effectiveDailyRate, 442.55, 0.01);
  approxEqual(d.effectivePremiumPct, 10.64, 0.01);
});

test('all 7 pay periods round-trip accurately with and without unpaid days', () => {
  const scenarios = [
    DEFAULT_INPUT,
    {
      ...DEFAULT_INPUT,
      amount: 72.5,
      unpaidVacationDays: 10,
      unpaidHolidays: 2,
      paidPtoDays: 15,
      paidHolidays: 8,
    },
    {
      ...DEFAULT_INPUT,
      amount: 38.25,
      hoursPerWeek: 32,
      daysPerWeek: 4,
      weeksPerYear: 50,
      unpaidVacationDays: 4,
      paidPtoDays: 10,
      paidHolidays: 6,
    },
  ];

  for (const base of scenarios) {
    const first = calculateSalary(base);
    if (!first.ok) assert.fail(first.error);

    for (const period of PAY_PERIODS) {
      const roundTrip = calculateSalary({
        ...base,
        period: period as PayPeriod,
        amount: first.data.adjusted[period],
      });
      if (!roundTrip.ok) assert.fail(`${period}: ${roundTrip.error}`);

      approxEqual(
        roundTrip.data.adjusted.annual,
        first.data.adjusted.annual,
        1e-6,
        `Round-trip annual mismatch for ${period}`,
      );
      approxEqual(
        roundTrip.data.adjusted.hourly,
        first.data.adjusted.hourly,
        1e-6,
        `Round-trip hourly mismatch for ${period}`,
      );
      approxEqual(
        roundTrip.data.effectiveHourlyRate,
        first.data.effectiveHourlyRate,
        1e-6,
        `Round-trip effective hourly mismatch for ${period}`,
      );
    }
  }
});

test('unpaid vacation days reduce annual gross pay vs unadjusted 52 weeks', () => {
  const res = calculateSalary({
    ...DEFAULT_INPUT,
    unpaidVacationDays: 10,
    unpaidHolidays: 0,
  });
  if (!res.ok) assert.fail(res.error);

  const d = res.data;
  assert.equal(d.hasUnpaidAdjustment, true);
  assert.equal(d.paidDays, 250);
  assert.equal(d.paidHours, 2000);
  assert.equal(d.totalUnpaidDays, 10);
  assert.equal(d.totalUnpaidHours, 80);
  assert.equal(d.actualWorkedDays, 225);
  assert.equal(d.actualWorkedHours, 1800);

  approxEqual(d.adjusted.annual, 100000.0, 1e-6);
  approxEqual(d.unadjusted.annual, 104000.0, 1e-6);
  approxEqual(d.differenceAnnual, -4000.0, 1e-6);
  approxEqual(d.differencePct, -3.846, 0.01);
  approxEqual(d.adjusted.monthly, 8333.33, 0.01);
  approxEqual(d.adjusted.biweekly, 3846.15, 0.01);
  approxEqual(d.adjusted.weekly, 2000.0, 1e-6);
  approxEqual(d.adjusted.daily, 400.0, 1e-6);
  approxEqual(d.adjusted.hourly, 50.0, 1e-6);
  approxEqual(d.effectiveHourlyRate, 100000 / 1800, 1e-6);
});

test('annual salary with paid PTO increases effective hourly rate without changing gross', () => {
  const res = calculateSalary({
    ...DEFAULT_INPUT,
    period: 'annual',
    amount: 104000,
    paidPtoDays: 20,
    paidHolidays: 10,
  });
  if (!res.ok) assert.fail(res.error);

  const d = res.data;
  approxEqual(d.adjusted.annual, 104000, 1e-6);
  approxEqual(d.adjusted.hourly, 50, 1e-6);
  assert.equal(d.actualWorkedHours, 2080 - 30 * 8);
  approxEqual(d.effectiveHourlyRate, 104000 / 1840, 1e-6);
});

test('boundary values: zero amount and zero time off', () => {
  const zeroAmount = calculateSalary({
    ...DEFAULT_INPUT,
    amount: 0,
  });
  if (!zeroAmount.ok) assert.fail(zeroAmount.error);
  assert.equal(zeroAmount.data.adjusted.annual, 0);
  assert.equal(zeroAmount.data.effectiveHourlyRate, 0);
  assert.equal(zeroAmount.data.effectivePremiumPct, 0);

  const noTimeOff = calculateSalary({
    ...DEFAULT_INPUT,
    paidPtoDays: 0,
    paidHolidays: 0,
  });
  if (!noTimeOff.ok) assert.fail(noTimeOff.error);
  assert.equal(noTimeOff.data.actualWorkedHours, 2080);
  approxEqual(noTimeOff.data.effectiveHourlyRate, 50, 1e-6);
  approxEqual(noTimeOff.data.effectivePremiumPct, 0, 1e-6);
});

test('invalid bounds return discriminated union errors', () => {
  const invalidPeriod = calculateSalary({
    ...DEFAULT_INPUT,
    period: 'quarterly' as PayPeriod,
  });
  assert.equal(invalidPeriod.ok, false);
  if (!invalidPeriod.ok) assert.equal(invalidPeriod.error, 'invalidPeriod');

  const nanAmount = calculateSalary({ ...DEFAULT_INPUT, amount: Number.NaN });
  assert.equal(nanAmount.ok, false);
  if (!nanAmount.ok) assert.equal(nanAmount.error, 'invalidNumber');

  const negAmount = calculateSalary({ ...DEFAULT_INPUT, amount: -1 });
  assert.equal(negAmount.ok, false);
  if (!negAmount.ok) assert.equal(negAmount.error, 'amountRange');

  const badHours = calculateSalary({ ...DEFAULT_INPUT, hoursPerWeek: 170 });
  assert.equal(badHours.ok, false);
  if (!badHours.ok) assert.equal(badHours.error, 'hoursPerWeekRange');

  const badHoursPerDay = calculateSalary({
    ...DEFAULT_INPUT,
    hoursPerWeek: 40,
    daysPerWeek: 1,
  });
  assert.equal(badHoursPerDay.ok, false);
  if (!badHoursPerDay.ok) assert.equal(badHoursPerDay.error, 'hoursPerDayExceeds24');

  const badWeeks = calculateSalary({ ...DEFAULT_INPUT, weeksPerYear: 53 });
  assert.equal(badWeeks.ok, false);
  if (!badWeeks.ok) assert.equal(badWeeks.error, 'weeksPerYearRange');

  const unpaidAllDays = calculateSalary({
    ...DEFAULT_INPUT,
    unpaidVacationDays: 250,
    unpaidHolidays: 10,
  });
  assert.equal(unpaidAllDays.ok, false);
  if (!unpaidAllDays.ok) assert.equal(unpaidAllDays.error, 'unpaidExceedsScheduledDays');

  const unpaidMoreThanDays = calculateSalary({
    ...DEFAULT_INPUT,
    unpaidVacationDays: 270,
  });
  assert.equal(unpaidMoreThanDays.ok, false);
  if (!unpaidMoreThanDays.ok) assert.equal(unpaidMoreThanDays.error, 'unpaidExceedsScheduledDays');

  const paidOffAllDays = calculateSalary({
    ...DEFAULT_INPUT,
    unpaidVacationDays: 10,
    paidPtoDays: 240,
    paidHolidays: 10,
  });
  assert.equal(paidOffAllDays.ok, false);
  if (!paidOffAllDays.ok) assert.equal(paidOffAllDays.error, 'paidTimeOffExceedsPaidDays');
});

test('CSV export follows RFC-4180 quoting and includes all 7 periods and summary metrics', () => {
  const res = calculateSalary({
    ...DEFAULT_INPUT,
    unpaidVacationDays: 10,
  });
  if (!res.ok) assert.fail(res.error);

  const csv = buildSalaryCsv(res.data, {
    ...SAMPLE_LABELS,
    metricCol: 'Pay, "Period"',
  });

  const lines = csv.split('\r\n');
  assert.equal(lines[0], '"Pay, ""Period""",Adjusted pay,Unadjusted (52 wks),Difference');
  assert.equal(lines.length, 1 + 7 + 6);
  assert.ok(lines.some((line) => line.startsWith('Hourly,50.00,50.00,0.00')));
  assert.ok(lines.some((line) => line.startsWith('Annual,100000.00,104000.00,-4000.00')));
  assert.ok(lines.some((line) => line.startsWith('Effective hourly rate,55.56,')));
  assert.ok(lines.some((line) => line.startsWith('Actual hours worked,1800.00,')));
});

test('buildSalaryCsv uses the semicolon layout with decimal commas and quotes fields containing ;', () => {
  const res = calculateSalary(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const csv = buildSalaryCsv(
    res.data,
    { ...SAMPLE_LABELS, differenceCol: 'Diff; net' },
    { delimiter: ';', decimal: ',' },
  );

  const lines = csv.split('\r\n');
  assert.equal(lines[0], 'Pay period;Adjusted pay;Unadjusted (52 wks);"Diff; net"');
  assert.ok(lines.some((line) => line.startsWith('Hourly;50,00;50,00;0,00')));
  assert.ok(!csv.includes('.00'));
});

test('buildSalaryCsv defaults to the comma layout with decimal points', () => {
  const res = calculateSalary(DEFAULT_INPUT);
  if (!res.ok) assert.fail(res.error);
  assert.equal(
    buildSalaryCsv(res.data, SAMPLE_LABELS),
    buildSalaryCsv(res.data, SAMPLE_LABELS, { delimiter: ',', decimal: '.' }),
  );
});

test('time off equal to a fractional schedule is rejected despite float error', () => {
  // 1.1 weeks x 3 days is 3.3000000000000003 in floating point.
  const short = { ...DEFAULT_INPUT, weeksPerYear: 1.1, daysPerWeek: 3, hoursPerWeek: 24 };

  const unpaid = calculateSalary({ ...short, unpaidVacationDays: 3.3, paidPtoDays: 0, paidHolidays: 0 });
  assert.deepEqual(unpaid, { ok: false, error: 'unpaidExceedsScheduledDays' });

  const paid = calculateSalary({ ...short, paidPtoDays: 3.3, paidHolidays: 0 });
  assert.deepEqual(paid, { ok: false, error: 'paidTimeOffExceedsPaidDays' });

  const justBelow = calculateSalary({ ...short, paidPtoDays: 3.2, paidHolidays: 0 });
  assert.ok(justBelow.ok);
});
