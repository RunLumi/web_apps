import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPeriodRows,
  buildTimesheetCsv,
  buildTimesheetFilename,
  buildTimesheetSummary,
  computePeriodEnd,
  computeShiftDuration,
  computeTimesheet,
  createDefaultTimesheet,
  createSampleTimesheet,
  fillMonFriNineToFive,
  formatHours,
  formatMoney,
  getIsoWeekKey,
  MAX_ROWS,
  parseHexColor,
  sanitizeForWinAnsi,
  type TimesheetRow,
} from '../src/apps/contractor-timesheet-pdf-maker/timesheet.ts';

test('worked sample TS-2026-104 matches exact billing and overtime figures', () => {
  const sample = createSampleTimesheet();
  const result = computeTimesheet(sample);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  const { totals } = result;
  assert.equal(totals.periodStart, '2026-05-04');
  assert.equal(totals.periodEnd, '2026-05-10');
  assert.equal(totals.totalHours, 45.5);
  assert.equal(totals.billableHours, 43.5);
  assert.equal(totals.regularHours, 40);
  assert.equal(totals.overtimeHours, 3.5);
  assert.equal(totals.nonBillableHours, 2);
  assert.equal(Math.round(totals.billableShare * 100), 96);

  assert.equal(totals.regularPay, 3800);
  assert.equal(totals.overtimePay, 498.75);
  assert.equal(totals.laborSubtotal, 4298.75);
  assert.equal(totals.expenses, 125);
  assert.equal(totals.grandTotal, 4423.75);

  // Per-row overtime split lands cleanly on Friday (row index 4: 4.5h reg + 3.5h OT)
  assert.equal(totals.rows[4].regularHours, 4.5);
  assert.equal(totals.rows[4].overtimeHours, 3.5);
  assert.equal(totals.rows[5].nonBillableHours, 2);
  assert.equal(totals.rows[5].regularHours, 0);
  assert.equal(totals.rows[5].overtimeHours, 0);
  assert.equal(totals.overnightCount, 0);
  assert.equal(totals.billableDaysCount, 5);
});

test('overnight shifts calculate duration across midnight cleanly', () => {
  const shift1 = computeShiftDuration('22:00', '06:00', 30);
  assert.equal(shift1.valid, true);
  assert.equal(shift1.isOvernight, true);
  assert.equal(shift1.rawMinutes, 480);
  assert.equal(shift1.netMinutes, 450);

  const shift2 = computeShiftDuration('23:30', '01:15', 15);
  assert.equal(shift2.valid, true);
  assert.equal(shift2.isOvernight, true);
  assert.equal(shift2.rawMinutes, 105);
  assert.equal(shift2.netMinutes, 90);

  const sameTime = computeShiftDuration('09:00', '09:00', 0);
  assert.equal(sameTime.valid, true);
  assert.equal(sameTime.isOvernight, false);
  assert.equal(sameTime.netMinutes, 0);

  const empty = computeShiftDuration('', '', 0);
  assert.equal(empty.valid, true);
  assert.equal(empty.netMinutes, 0);
});

test('bi-weekly timesheet applies weekly overtime threshold per ISO week independently', () => {
  const base = createDefaultTimesheet('2026-05-04');
  const rows: TimesheetRow[] = [
    // Week 1: 45h billable -> 40h reg + 5h OT
    { id: 'w1-1', date: '2026-05-04', startTime: '08:00', endTime: '17:00', breakMinutes: 0, billable: true, task: '' },
    { id: 'w1-2', date: '2026-05-05', startTime: '08:00', endTime: '17:00', breakMinutes: 0, billable: true, task: '' },
    { id: 'w1-3', date: '2026-05-06', startTime: '08:00', endTime: '17:00', breakMinutes: 0, billable: true, task: '' },
    { id: 'w1-4', date: '2026-05-07', startTime: '08:00', endTime: '17:00', breakMinutes: 0, billable: true, task: '' },
    { id: 'w1-5', date: '2026-05-08', startTime: '08:00', endTime: '17:00', breakMinutes: 0, billable: true, task: '' },
    // Week 2: 35h billable -> 35h reg + 0h OT
    { id: 'w2-1', date: '2026-05-11', startTime: '09:00', endTime: '16:00', breakMinutes: 0, billable: true, task: '' },
    { id: 'w2-2', date: '2026-05-12', startTime: '09:00', endTime: '16:00', breakMinutes: 0, billable: true, task: '' },
    { id: 'w2-3', date: '2026-05-13', startTime: '09:00', endTime: '16:00', breakMinutes: 0, billable: true, task: '' },
    { id: 'w2-4', date: '2026-05-14', startTime: '09:00', endTime: '16:00', breakMinutes: 0, billable: true, task: '' },
    { id: 'w2-5', date: '2026-05-15', startTime: '09:00', endTime: '16:00', breakMinutes: 0, billable: true, task: '' },
  ];

  const result = computeTimesheet({
    ...base,
    periodMode: 'biweekly',
    periodStart: '2026-05-04',
    hourlyRate: 100,
    overtimeThresholdHours: 40,
    overtimeMultiplier: 1.5,
    rows,
  });

  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.totals.periodEnd, '2026-05-17');
  assert.equal(result.totals.weeks.length, 2);
  assert.equal(result.totals.regularHours, 75);
  assert.equal(result.totals.overtimeHours, 5);
  assert.equal(result.totals.regularPay, 7500);
  assert.equal(result.totals.overtimePay, 750);
  assert.equal(result.totals.grandTotal, 8250);
});

test('disabling overtime bills all billable hours at regular rate', () => {
  const sample = createSampleTimesheet();
  const result = computeTimesheet({ ...sample, enableOvertime: false });
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.totals.regularHours, 43.5);
  assert.equal(result.totals.overtimeHours, 0);
  assert.equal(result.totals.regularPay, 4132.5);
  assert.equal(result.totals.overtimePay, 0);
  assert.equal(result.totals.grandTotal, 4257.5);
});

test('period end calculations and ISO week grouping handle leap years cleanly', () => {
  assert.equal(computePeriodEnd('2026-05-04', 'weekly'), '2026-05-10');
  assert.equal(computePeriodEnd('2026-05-04', 'biweekly'), '2026-05-17');
  assert.equal(computePeriodEnd('2026-05-01', 'semimonthly'), '2026-05-15');
  assert.equal(computePeriodEnd('2026-02-16', 'semimonthly'), '2026-02-28');
  assert.equal(computePeriodEnd('2024-02-16', 'semimonthly'), '2024-02-29');

  // Sunday belongs to the same ISO week as its preceding Monday
  assert.equal(getIsoWeekKey('2026-05-04'), '2026-05-04');
  assert.equal(getIsoWeekKey('2026-05-10'), '2026-05-04');
  assert.equal(getIsoWeekKey('2026-05-11'), '2026-05-11');
});

test('fillMonFriNineToFive builds 40h weekly and 80h bi-weekly schedules while preserving notes', () => {
  const existing: TimesheetRow[] = [
    { id: 'x', date: '2026-05-04', startTime: '10:00', endTime: '12:00', breakMinutes: 0, billable: true, task: 'Kickoff' },
  ];
  const weekly = fillMonFriNineToFive('2026-05-04', 'weekly', existing);
  assert.equal(weekly.length, 5);
  assert.equal(weekly[0].task, 'Kickoff');
  assert.equal(weekly[0].startTime, '09:00');
  assert.equal(weekly[0].endTime, '17:00');

  const biweekly = fillMonFriNineToFive('2026-05-04', 'biweekly', []);
  assert.equal(biweekly.length, 10);

  const synced = buildPeriodRows('2026-05-04', 'weekly', existing);
  assert.equal(synced.length, 7);
  assert.equal(synced[0].task, 'Kickoff');
  assert.equal(synced[5].billable, false); // Saturday
});

test('formatting, WinAnsi sanitization, hex color parsing, and filenames work safely', () => {
  assert.equal(formatHours(8.5), '8.50');
  assert.equal(formatMoney(4423.75, 'USD'), '$4,423.75');
  assert.equal(formatMoney(1500000, 'VND', false), '1,500,000 ₫');
  assert.equal(formatMoney(1500000, 'VND', true), '1,500,000 VND');
  assert.equal(formatMoney(250, 'EUR', true), 'EUR 250.00');

  assert.equal(
    sanitizeForWinAnsi('Đặng Minh Châu — “Design” × 2 (₫)'),
    'Dang Minh Chau - "Design" x 2 (VND)',
  );

  const parsed = parseHexColor('#1e3a5f');
  assert.ok(parsed);
  assert.equal(Math.round(parsed.r * 255), 0x1e);
  assert.equal(Math.round(parsed.g * 255), 0x3a);
  assert.equal(Math.round(parsed.b * 255), 0x5f);
  assert.equal(parseHexColor('invalid'), null);

  const sample = createSampleTimesheet();
  assert.equal(
    buildTimesheetFilename(sample, 'pdf'),
    'contractor-timesheet-ts-2026-104-2026-05-04.pdf',
  );
  assert.equal(
    buildTimesheetFilename(sample, 'csv'),
    'contractor-timesheet-ts-2026-104-2026-05-04.csv',
  );
});

test('CSV export prevents formula injection and summary includes honesty note', () => {
  const sample = createSampleTimesheet();
  sample.rows[0].task = '=CMD|calc, "quoted"';
  const res = computeTimesheet(sample);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const csv = buildTimesheetCsv(sample, res.totals);
  assert.ok(csv.includes('"\'=CMD|calc, ""quoted"""'));
  assert.ok(csv.includes('TOTAL'));

  const summary = buildTimesheetSummary(sample, res.totals, {
    title: 'Contractor Timesheet',
    timesheetNo: 'Timesheet #',
    period: 'Period',
    contractor: 'Contractor',
    client: 'Client',
    projectPo: 'Project / PO #',
    taxIdRef: 'Tax ID / EIN ref',
    regularHours: 'Regular hours',
    overtimeHours: 'Overtime hours',
    nonBillableHours: 'Non-billable hours',
    laborSubtotal: 'Labor subtotal',
    expenses: 'Expenses',
    grandTotal: 'Grand total due',
    billableYes: 'Yes',
    billableNo: 'No',
    notW9Notice: 'Not an official IRS Form W-9.',
  });
  assert.ok(summary.includes('XX-XXX4821'));
  assert.ok(summary.includes('$4,423.75'));
  assert.ok(summary.includes('Not an official IRS Form W-9.'));
});

test('validation rejects invalid bounds, times, breaks, dates, and row limits', () => {
  const base = createSampleTimesheet();

  const badDate = computeTimesheet({ ...base, periodStart: '2026-02-30' });
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.error.code, 'invalidDate');

  const badTime = computeTimesheet({
    ...base,
    rows: [{ ...base.rows[0], startTime: '25:99' }],
  });
  assert.equal(badTime.ok, false);
  if (!badTime.ok) {
    assert.equal(badTime.error.code, 'invalidTime');
    assert.equal(badTime.error.rowIndex, 0);
  }

  const badBreak = computeTimesheet({
    ...base,
    rows: [{ ...base.rows[0], breakMinutes: -5 }],
  });
  assert.equal(badBreak.ok, false);
  if (!badBreak.ok) assert.equal(badBreak.error.code, 'invalidBreak');

  const hugeBreak = computeTimesheet({
    ...base,
    rows: [{ ...base.rows[0], startTime: '09:00', endTime: '11:00', breakMinutes: 150 }],
  });
  assert.equal(hugeBreak.ok, false);
  if (!hugeBreak.ok) assert.equal(hugeBreak.error.code, 'breakExceedsShift');

  const badRate = computeTimesheet({ ...base, hourlyRate: -1 });
  assert.equal(badRate.ok, false);
  if (!badRate.ok) assert.equal(badRate.error.code, 'invalidRate');

  const badMult = computeTimesheet({ ...base, overtimeMultiplier: 5 });
  assert.equal(badMult.ok, false);
  if (!badMult.ok) assert.equal(badMult.error.code, 'invalidOvertimeMultiplier');

  const badThresh = computeTimesheet({ ...base, overtimeThresholdHours: 200 });
  assert.equal(badThresh.ok, false);
  if (!badThresh.ok) assert.equal(badThresh.error.code, 'invalidOvertimeThreshold');

  const badExp = computeTimesheet({ ...base, expenses: -10 });
  assert.equal(badExp.ok, false);
  if (!badExp.ok) assert.equal(badExp.error.code, 'invalidExpenses');

  const tooMany = computeTimesheet({
    ...base,
    rows: Array.from({ length: MAX_ROWS + 1 }, (_, i) => ({
      ...base.rows[0],
      id: `r-${i}`,
    })),
  });
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) assert.equal(tooMany.error.code, 'tooManyRows');
});
