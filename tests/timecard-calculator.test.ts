import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_OPTIONS,
  calculateTimecard,
  copyMondayToWeekdays,
  createClearedWeek,
  createDefaultWeek,
  csvEscape,
  formatDuration,
  formatHours,
  formatPay,
  formatTimecardCsv,
  formatTimecardText,
  parseTimeToMinutes,
  roundMinutes,
} from '../src/apps/timecard-calculator/timecard.ts';

test('default week computes 40.00 hours and $1,000.00 gross pay', () => {
  const week = createDefaultWeek();
  const res = calculateTimecard(week, DEFAULT_OPTIONS);
  if (!res.ok) assert.fail(res.error.message);

  assert.equal(res.value.totalMinutes, 2400);
  assert.equal(res.value.totalHours, 40);
  assert.equal(res.value.formattedTotal, '40:00');
  assert.equal(res.value.regularHours, 40);
  assert.equal(res.value.overtimeHours, 0);
  assert.equal(res.value.regularPay, 1000);
  assert.equal(res.value.overtimePay, 0);
  assert.equal(res.value.totalGrossPay, 1000);

  for (let i = 0; i < 5; i += 1) {
    assert.equal(res.value.days[i].enabled, true);
    assert.equal(res.value.days[i].netMinutes, 480);
    assert.equal(res.value.days[i].decimalHours, 8);
    assert.equal(res.value.days[i].formattedDuration, '8:00');
    assert.equal(res.value.days[i].overnight, false);
  }
  assert.equal(res.value.days[5].enabled, false);
  assert.equal(res.value.days[6].enabled, false);
});

test('worked example: adding 4h Saturday gives 44.00h, 4.00h OT at 1.5x, $1,150.00 gross', () => {
  const week = createDefaultWeek();
  week[5] = { day: 'sat', enabled: true, start: '09:00', end: '13:00', breakMinutes: 0 };

  const res = calculateTimecard(week, DEFAULT_OPTIONS);
  if (!res.ok) assert.fail(res.error.message);

  assert.equal(res.value.totalHours, 44);
  assert.equal(res.value.formattedTotal, '44:00');
  assert.equal(res.value.regularHours, 40);
  assert.equal(res.value.overtimeHours, 4);
  assert.equal(res.value.regularPay, 1000);
  assert.equal(res.value.overtimePay, 150);
  assert.equal(res.value.totalGrossPay, 1150);
});

test('overnight shift 22:00 to 06:00 computes 8h raw and subtracts break correctly', () => {
  const week = createClearedWeek();
  week[0] = { day: 'mon', enabled: true, start: '22:00', end: '06:00', breakMinutes: 0 };
  week[1] = { day: 'tue', enabled: true, start: '22:00', end: '06:00', breakMinutes: 30 };

  const res = calculateTimecard(week, { ...DEFAULT_OPTIONS, hourlyRate: 20 });
  if (!res.ok) assert.fail(res.error.message);

  assert.equal(res.value.days[0].overnight, true);
  assert.equal(res.value.days[0].rawMinutes, 480);
  assert.equal(res.value.days[0].netMinutes, 480);
  assert.equal(res.value.days[0].decimalHours, 8);

  assert.equal(res.value.days[1].overnight, true);
  assert.equal(res.value.days[1].rawMinutes, 480);
  assert.equal(res.value.days[1].netMinutes, 450);
  assert.equal(res.value.days[1].decimalHours, 7.5);
  assert.equal(res.value.days[1].formattedDuration, '7:30');

  assert.equal(res.value.totalHours, 15.5);
  assert.equal(res.value.totalGrossPay, 310);
});

test('rounding modes: exact, 5 min, 6 min (tenth-hour), 15 min (quarter-hour)', () => {
  assert.equal(roundMinutes(487, 'exact'), 487);
  assert.equal(roundMinutes(487, '5'), 485);
  assert.equal(roundMinutes(487, '6'), 486);
  assert.equal(roundMinutes(487, '15'), 480);
  assert.equal(roundMinutes(488, '15'), 495);

  const week = createClearedWeek();
  week[0] = { day: 'mon', enabled: true, start: '09:00', end: '17:07', breakMinutes: 0 };

  const rExact = calculateTimecard(week, { ...DEFAULT_OPTIONS, rounding: 'exact' });
  const r5 = calculateTimecard(week, { ...DEFAULT_OPTIONS, rounding: '5' });
  const r6 = calculateTimecard(week, { ...DEFAULT_OPTIONS, rounding: '6' });
  const r15 = calculateTimecard(week, { ...DEFAULT_OPTIONS, rounding: '15' });

  if (!rExact.ok) assert.fail(rExact.error.message);
  if (!r5.ok) assert.fail(r5.error.message);
  if (!r6.ok) assert.fail(r6.error.message);
  if (!r15.ok) assert.fail(r15.error.message);

  assert.equal(rExact.value.days[0].formattedDuration, '8:07');
  assert.equal(r5.value.days[0].formattedDuration, '8:05');
  assert.equal(r6.value.days[0].formattedDuration, '8:06');
  assert.equal(r6.value.days[0].decimalHours, 8.1);
  assert.equal(r15.value.days[0].formattedDuration, '8:00');
  assert.equal(r15.value.days[0].decimalHours, 8);
});

test('quick helpers clear week and copy Monday to Tue-Fri without touching weekend', () => {
  const cleared = createClearedWeek();
  assert.ok(cleared.every((day) => !day.enabled && day.breakMinutes === 0));

  cleared[0] = { day: 'mon', enabled: true, start: '08:00', end: '16:30', breakMinutes: 45 };
  cleared[5] = { day: 'sat', enabled: true, start: '10:00', end: '14:00', breakMinutes: 15 };
  const copied = copyMondayToWeekdays(cleared);

  for (let i = 1; i <= 4; i += 1) {
    assert.equal(copied[i].enabled, true);
    assert.equal(copied[i].start, '08:00');
    assert.equal(copied[i].end, '16:30');
    assert.equal(copied[i].breakMinutes, 45);
  }
  assert.equal(copied[5].start, '10:00');
  assert.equal(copied[5].breakMinutes, 15);
  assert.equal(copied[6].enabled, false);
});

test('validation rejects break >= shift, negative break, invalid HH:MM, and out-of-range payroll options', () => {
  const weekBreakEqual = createClearedWeek();
  weekBreakEqual[0] = { day: 'mon', enabled: true, start: '09:00', end: '10:00', breakMinutes: 60 };
  const resBreakEqual = calculateTimecard(weekBreakEqual, DEFAULT_OPTIONS);
  if (resBreakEqual.ok) assert.fail('Expected break_exceeds_shift error');
  assert.equal(resBreakEqual.error.code, 'break_exceeds_shift');
  assert.equal(resBreakEqual.error.day, 'mon');

  const weekBreakGt = createClearedWeek();
  weekBreakGt[2] = { day: 'wed', enabled: true, start: '09:00', end: '10:00', breakMinutes: 90 };
  const resBreakGt = calculateTimecard(weekBreakGt, DEFAULT_OPTIONS);
  if (resBreakGt.ok) assert.fail('Expected break_exceeds_shift error');
  assert.equal(resBreakGt.error.code, 'break_exceeds_shift');
  assert.equal(resBreakGt.error.day, 'wed');

  const weekNegBreak = createClearedWeek();
  weekNegBreak[0] = { day: 'mon', enabled: true, start: '09:00', end: '17:00', breakMinutes: -10 };
  const resNegBreak = calculateTimecard(weekNegBreak, DEFAULT_OPTIONS);
  if (resNegBreak.ok) assert.fail('Expected negative_break error');
  assert.equal(resNegBreak.error.code, 'negative_break');

  const weekBadTime = createClearedWeek();
  weekBadTime[0] = { day: 'mon', enabled: true, start: '25:00', end: '17:00', breakMinutes: 0 };
  const resBadTime = calculateTimecard(weekBadTime, DEFAULT_OPTIONS);
  if (resBadTime.ok) assert.fail('Expected invalid_time error');
  assert.equal(resBadTime.error.code, 'invalid_time');

  const weekOk = createDefaultWeek();
  const resBadRate = calculateTimecard(weekOk, { ...DEFAULT_OPTIONS, hourlyRate: -5 });
  if (resBadRate.ok) assert.fail('Expected invalid_rate error');
  assert.equal(resBadRate.error.code, 'invalid_rate');

  const resBadMult = calculateTimecard(weekOk, { ...DEFAULT_OPTIONS, overtimeMultiplier: 0.5 });
  if (resBadMult.ok) assert.fail('Expected invalid_multiplier error');
  assert.equal(resBadMult.error.code, 'invalid_multiplier');

  const resBadThreshold = calculateTimecard(weekOk, { ...DEFAULT_OPTIONS, regularThresholdHours: 200 });
  if (resBadThreshold.ok) assert.fail('Expected invalid_threshold error');
  assert.equal(resBadThreshold.error.code, 'invalid_threshold');
});

test('parseTimeToMinutes and formatDuration handle valid and invalid inputs', () => {
  assert.equal(parseTimeToMinutes('00:00'), 0);
  assert.equal(parseTimeToMinutes('09:30'), 570);
  assert.equal(parseTimeToMinutes('23:59'), 1439);
  assert.equal(parseTimeToMinutes('24:00'), null);
  assert.equal(parseTimeToMinutes('9:30'), null);
  assert.equal(parseTimeToMinutes('12:60'), null);
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(450), '7:30');
  assert.equal(formatDuration(2640), '44:00');
});

test('RFC-4180 CSV export and plain-text summary format properly', () => {
  assert.equal(csvEscape('plain'), 'plain');
  assert.equal(csvEscape('a,b'), '"a,b"');
  assert.equal(csvEscape('say "hi"'), '"say ""hi"""');
  assert.equal(csvEscape('line1\nline2'), '"line1\nline2"');

  const week = createDefaultWeek();
  week[5] = { day: 'sat', enabled: true, start: '09:00', end: '13:00', breakMinutes: 0 };
  const res = calculateTimecard(week, DEFAULT_OPTIONS);
  if (!res.ok) assert.fail(res.error.message);

  const dayNames = {
    mon: 'Mon',
    tue: 'Tue',
    wed: 'Wed',
    thu: 'Thu',
    fri: 'Fri',
    sat: 'Sat',
    sun: 'Sun',
  };

  const csv = formatTimecardCsv(res.value, {
    day: 'Day',
    enabled: 'Enabled',
    start: 'Start',
    end: 'End',
    breakMinutes: 'Break, min',
    overnight: 'Overnight',
    duration: 'Duration',
    decimalHours: 'Hours',
    yes: 'Yes',
    no: 'No',
    total: 'Total',
    regularHours: 'Regular hours',
    overtimeHours: 'Overtime hours',
    regularPay: 'Regular pay',
    overtimePay: 'Overtime pay',
    totalGrossPay: 'Total gross pay',
    dayNames,
  });

  const lines = csv.split('\r\n');
  assert.equal(lines[0], 'Day,Enabled,Start,End,"Break, min",Overnight,Duration,Hours');
  assert.equal(lines[1], 'Mon,Yes,09:00,17:30,30,No,8:00,8.00');
  assert.equal(lines[7], 'Sun,No,,,0,No,0:00,0.00');
  assert.ok(lines.includes('Total,,,,,,44:00,44.00'));
  assert.ok(lines.includes('Overtime pay,150.00'));
  assert.ok(lines.includes('Total gross pay,1150.00'));

  const text = formatTimecardText(
    res.value,
    {
      title: 'Weekly timecard summary',
      totalHours: 'Total hours',
      regularHours: 'Regular hours',
      overtimeHours: 'Overtime hours',
      regularPay: 'Regular pay',
      overtimePay: 'Overtime pay',
      totalGrossPay: 'Total gross pay',
      overnightTag: 'Overnight',
      breakUnit: 'min',
      hourUnit: 'h',
      off: 'Off',
      dayNames,
    },
    (n) => `$${n.toFixed(2)}`,
  );

  assert.ok(text.includes('Mon: 09:00–17:30, -30 min = 8:00 (8.00 h)'));
  assert.ok(text.includes('Sun: Off'));
  assert.ok(text.includes('Total hours: 44.00 h (44:00)'));
  assert.ok(text.includes('Total gross pay: $1150.00'));
});

test('hourlyRate 0 suppresses pay lines in CSV and text summaries', () => {
  const res = calculateTimecard(createDefaultWeek(), { ...DEFAULT_OPTIONS, hourlyRate: 0 });
  if (!res.ok) assert.fail(res.error.message);
  assert.equal(res.value.totalGrossPay, 0);

  const dayNames = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
  const csv = formatTimecardCsv(res.value, {
    day: 'Day', enabled: 'Enabled', start: 'Start', end: 'End', breakMinutes: 'Break',
    overnight: 'Overnight', duration: 'Duration', decimalHours: 'Hours', yes: 'Yes', no: 'No',
    total: 'Total', regularHours: 'Regular hours', overtimeHours: 'Overtime hours',
    regularPay: 'Regular pay', overtimePay: 'Overtime pay', totalGrossPay: 'Total gross pay', dayNames,
  });
  assert.ok(!csv.includes('Regular pay'));
  assert.ok(!csv.includes('Total gross pay'));
});

test('decimal hours and pay follow the locale separators', () => {
  assert.equal(formatHours('en', 7.5), '7.50');
  assert.equal(formatHours('de', 7.5), '7,50');
  assert.equal(formatHours('fr', 0), '0,00');
  assert.equal(formatPay('en', 1150), '$1,150.00');
  assert.equal(formatPay('de', 1150), '1.150,00\u00a0$');
  assert.equal(formatPay('pt-br', 1150), 'US$\u00a01.150,00');
});

test('plain-text summary prints hours with the given formatter', () => {
  const res = calculateTimecard(createDefaultWeek(), DEFAULT_OPTIONS);
  if (!res.ok) assert.fail(res.error.message);
  const dayNames = { mon: 'Mo', tue: 'Di', wed: 'Mi', thu: 'Do', fri: 'Fr', sat: 'Sa', sun: 'So' };
  const text = formatTimecardText(
    res.value,
    {
      title: 't',
      totalHours: 'total',
      regularHours: 'regular',
      overtimeHours: 'overtime',
      regularPay: 'rp',
      overtimePay: 'op',
      totalGrossPay: 'gp',
      overnightTag: 'n',
      breakUnit: 'min',
      hourUnit: 'h',
      off: 'off',
      dayNames,
    },
    (amount) => formatPay('de', amount),
    (hours) => formatHours('de', hours),
  );
  assert.ok(text.includes('Mo: 09:00–17:30, -30 min = 8:00 (8,00 h)'));
  assert.ok(text.includes('total: 40,00 h (40:00)'));
  assert.ok(text.includes('overtime: 0,00 h'));
  assert.ok(!/\d\.\d\d h/.test(text));
});

test('a day that is off ignores its break value, a worked day still rejects it', () => {
  for (const breakMinutes of [-5, 2000]) {
    const week = createDefaultWeek();
    week[0] = { ...week[0], enabled: false, breakMinutes };
    const off = calculateTimecard(week, DEFAULT_OPTIONS);
    if (!off.ok) assert.fail(off.error.message);
    assert.equal(off.value.totalMinutes, 1920);

    week[0] = { ...week[0], enabled: true };
    assert.equal(calculateTimecard(week, DEFAULT_OPTIONS).ok, false);
  }
});

test('CSV writes fractional break minutes with the layout decimal separator', () => {
  const week = createDefaultWeek();
  week[0] = { ...week[0], breakMinutes: 7.5 };
  const res = calculateTimecard(week, DEFAULT_OPTIONS);
  if (!res.ok) assert.fail(res.error.message);
  const names = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
  const labels = {
    day: 'd',
    enabled: 'e',
    start: 's',
    end: 'n',
    breakMinutes: 'b',
    overnight: 'o',
    duration: 'u',
    decimalHours: 'h',
    yes: 'Yes',
    no: 'No',
    total: 't',
    regularHours: 'rh',
    overtimeHours: 'oh',
    regularPay: 'rp',
    overtimePay: 'op',
    totalGrossPay: 'g',
    dayNames: names,
  };
  const semicolon = formatTimecardCsv(res.value, labels, { delimiter: ';', decimal: ',' });
  assert.equal(semicolon.split('\r\n')[1].split(';')[4], '7,5');
  const comma = formatTimecardCsv(res.value, labels);
  assert.equal(comma.split('\r\n')[1].split(',')[4], '7.5');
});

test('plain-text summary prints break minutes with the given formatter', () => {
  const week = createDefaultWeek();
  week[0] = { ...week[0], breakMinutes: 7.5 };
  const res = calculateTimecard(week, DEFAULT_OPTIONS);
  if (!res.ok) assert.fail(res.error.message);
  const names = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
  const text = formatTimecardText(
    res.value,
    {
      title: 't',
      totalHours: 'th',
      regularHours: 'rh',
      overtimeHours: 'oh',
      regularPay: 'rp',
      overtimePay: 'op',
      totalGrossPay: 'g',
      overnightTag: 'o',
      breakUnit: 'min',
      hourUnit: 'h',
      off: 'off',
      dayNames: names,
    },
    String,
    String,
    (value) => String(value).replace('.', ','),
  );
  assert.ok(text.includes('-7,5 min'));
});
