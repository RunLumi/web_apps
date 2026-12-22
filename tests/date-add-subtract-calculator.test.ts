import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateBusinessDays,
  calculateCalendarCompound,
  calculateDateChain,
  DEFAULT_CHAIN_STEPS,
  DEFAULT_START_DATE,
  formatIsoDate,
  fromEpochDay,
  getDayOfYear,
  getIsoWeekInfo,
  getQuarter,
  isLeapYear,
  parseHolidayList,
  parseIsoDate,
  toEpochDay,
  WEEKEND_PRESET_DAYS,
  weekdayFromEpochDay,
} from '../src/apps/date-add-subtract-calculator/dateMath.ts';

test('leap year rules handle 4, 100, and 400 year boundaries accurately', () => {
  assert.equal(isLeapYear(2024), true);
  assert.equal(isLeapYear(2025), false);
  assert.equal(isLeapYear(2000), true);
  assert.equal(isLeapYear(1900), false);
  assert.equal(isLeapYear(2400), true);
});

test('epoch day round-trips across Gregorian dates and DST transition days', () => {
  const samples = [
    '0001-01-01',
    '1970-01-01',
    '2024-02-29',
    '2024-03-10', // US spring-forward DST
    '2024-11-03', // US fall-back DST
    '2025-03-30', // EU spring-forward DST
    '2025-10-26', // EU fall-back DST
    '9999-12-31',
  ];
  for (const iso of samples) {
    const parsed = parseIsoDate(iso);
    if (!parsed.ok) assert.fail(`Expected valid ISO date for ${iso}: ${parsed.error}`);
    const epoch = toEpochDay(parsed.value);
    const back = fromEpochDay(epoch);
    assert.equal(formatIsoDate(back), iso);
  }
  // 1970-01-01 is epoch day 0, Thursday (4)
  assert.equal(toEpochDay({ year: 1970, month: 1, day: 1 }), 0);
  assert.equal(weekdayFromEpochDay(0), 4);
});

test('ISO week numbers handle year-boundary edge cases correctly', () => {
  assert.deepEqual(getIsoWeekInfo({ year: 2020, month: 12, day: 31 }), {
    isoWeek: 53,
    isoWeekYear: 2020,
  });
  assert.deepEqual(getIsoWeekInfo({ year: 2021, month: 1, day: 1 }), {
    isoWeek: 53,
    isoWeekYear: 2020,
  });
  assert.deepEqual(getIsoWeekInfo({ year: 2023, month: 1, day: 1 }), {
    isoWeek: 52,
    isoWeekYear: 2022,
  });
  assert.deepEqual(getIsoWeekInfo({ year: 2024, month: 12, day: 30 }), {
    isoWeek: 1,
    isoWeekYear: 2025,
  });
  assert.deepEqual(getIsoWeekInfo({ year: 2025, month: 1, day: 1 }), {
    isoWeek: 1,
    isoWeekYear: 2025,
  });
});

test('day of year and quarter account for leap vs common years', () => {
  assert.equal(getDayOfYear({ year: 2024, month: 2, day: 29 }), 60);
  assert.equal(getDayOfYear({ year: 2024, month: 12, day: 31 }), 366);
  assert.equal(getDayOfYear({ year: 2025, month: 3, day: 7 }), 66);
  assert.equal(getDayOfYear({ year: 2025, month: 12, day: 31 }), 365);
  assert.equal(getQuarter({ year: 2025, month: 1, day: 1 }), 1);
  assert.equal(getQuarter({ year: 2025, month: 4, day: 1 }), 2);
  assert.equal(getQuarter({ year: 2025, month: 7, day: 1 }), 3);
  assert.equal(getQuarter({ year: 2025, month: 10, day: 1 }), 4);
});

test('Jan 31 + 1 month clamps vs rolls over in both common and leap years', () => {
  const clampCommon = calculateCalendarCompound(
    {
      startDate: '2025-01-31',
      direction: 'add',
      years: 0,
      months: 1,
      weeks: 0,
      days: 0,
      monthEndMode: 'clamp',
    },
    WEEKEND_PRESET_DAYS['sat-sun'],
    '',
  );
  if (!clampCommon.ok) assert.fail(clampCommon.error);
  assert.equal(clampCommon.value.end.iso, '2025-02-28');
  assert.equal(clampCommon.value.clamped, true);
  assert.equal(clampCommon.value.clampedFromDay, 31);
  assert.equal(clampCommon.value.clampedToDay, 28);
  assert.equal(clampCommon.value.calendarDaysDelta, 28);

  const rolloverCommon = calculateCalendarCompound(
    {
      startDate: '2025-01-31',
      direction: 'add',
      years: 0,
      months: 1,
      weeks: 0,
      days: 0,
      monthEndMode: 'rollover',
    },
    WEEKEND_PRESET_DAYS['sat-sun'],
    '',
  );
  if (!rolloverCommon.ok) assert.fail(rolloverCommon.error);
  assert.equal(rolloverCommon.value.end.iso, '2025-03-03');
  assert.equal(rolloverCommon.value.clamped, false);
  assert.equal(rolloverCommon.value.rolledOver, true);
  assert.equal(rolloverCommon.value.rolledOverDays, 3);
  assert.equal(rolloverCommon.value.calendarDaysDelta, 31);

  const clampLeap = calculateCalendarCompound(
    {
      startDate: '2024-01-31',
      direction: 'add',
      years: 0,
      months: 1,
      weeks: 0,
      days: 0,
      monthEndMode: 'clamp',
    },
    WEEKEND_PRESET_DAYS['sat-sun'],
    '',
  );
  if (!clampLeap.ok) assert.fail(clampLeap.error);
  assert.equal(clampLeap.value.end.iso, '2024-02-29');
  assert.equal(clampLeap.value.end.isLeapYear, true);
  assert.equal(clampLeap.value.clamped, true);
  assert.equal(clampLeap.value.clampedToDay, 29);

  const rolloverLeap = calculateCalendarCompound(
    {
      startDate: '2024-01-31',
      direction: 'add',
      years: 0,
      months: 1,
      weeks: 0,
      days: 0,
      monthEndMode: 'rollover',
    },
    WEEKEND_PRESET_DAYS['sat-sun'],
    '',
  );
  if (!rolloverLeap.ok) assert.fail(rolloverLeap.error);
  assert.equal(rolloverLeap.value.end.iso, '2024-03-02');
  assert.equal(rolloverLeap.value.rolledOver, true);
  assert.equal(rolloverLeap.value.rolledOverDays, 2);
});

test('subtracting compound offsets crosses year boundaries accurately', () => {
  const res = calculateCalendarCompound(
    {
      startDate: '2025-01-15',
      direction: 'subtract',
      years: 1,
      months: 2,
      weeks: 1,
      days: 3,
      monthEndMode: 'clamp',
    },
    WEEKEND_PRESET_DAYS['sat-sun'],
    '',
  );
  if (!res.ok) assert.fail(res.error);
  // 2025-01-15 - 1y 2m = 2023-11-15; - 10d = 2023-11-05
  assert.equal(res.value.afterYearsMonths.iso, '2023-11-15');
  assert.equal(res.value.end.iso, '2023-11-05');
  assert.ok(res.value.calendarDaysDelta < 0);
});

test('business days mode skips Sat-Sun weekends and custom holiday exclusions', () => {
  const res = calculateBusinessDays({
    startDate: '2025-12-24', // Wednesday
    direction: 'add',
    businessDays: 3,
    weekendDays: WEEKEND_PRESET_DAYS['sat-sun'],
    holidaysRaw: '2025-12-25, 2025-12-26\n2025-12-25',
  });
  if (!res.ok) assert.fail(res.error);
  // Thu Dec 25 (hol), Fri Dec 26 (hol), Sat 27 (wknd), Sun 28 (wknd), Mon 29 (1), Tue 30 (2), Wed 31 (3)
  assert.equal(res.value.end.iso, '2025-12-31');
  assert.equal(res.value.skippedWeekends, 2);
  assert.equal(res.value.skippedHolidays, 2);
  assert.equal(res.value.calendarDaysDelta, 7);
  assert.equal(res.value.validHolidayCount, 2);
  assert.equal(res.value.duplicateHolidayCount, 1);
  assert.deepEqual(
    res.value.skippedHolidayDates.map((d) => formatIsoDate(d)),
    ['2025-12-25', '2025-12-26'],
  );
});

test('business days mode supports Fri-Sat weekend preset', () => {
  const res = calculateBusinessDays({
    startDate: '2025-02-02', // Sunday
    direction: 'add',
    businessDays: 5,
    weekendDays: WEEKEND_PRESET_DAYS['fri-sat'],
    holidaysRaw: '',
  });
  if (!res.ok) assert.fail(res.error);
  // Mon 3 (1), Tue 4 (2), Wed 5 (3), Thu 6 (4), Fri 7 (wknd), Sat 8 (wknd), Sun 9 (5)
  assert.equal(res.value.end.iso, '2025-02-09');
  assert.equal(res.value.skippedWeekends, 2);
  assert.equal(res.value.skippedHolidays, 0);
  assert.equal(res.value.calendarDaysDelta, 7);
});

test('worked example multi-step chain matches documented outputs exactly', () => {
  const res = calculateDateChain(
    DEFAULT_START_DATE, // 2025-01-31 (Friday)
    DEFAULT_CHAIN_STEPS, // +1 month, -10 business days, +3 weeks
    'clamp',
    WEEKEND_PRESET_DAYS['sat-sun'],
    '',
  );
  if (!res.ok) assert.fail(res.error);
  assert.equal(res.value.steps.length, 3);
  assert.equal(res.value.steps[0].to.iso, '2025-02-28');
  assert.equal(res.value.steps[0].clamped, true);
  assert.equal(res.value.steps[1].to.iso, '2025-02-14');
  assert.equal(res.value.steps[1].skippedWeekends, 4);
  assert.equal(res.value.steps[2].to.iso, '2025-03-07');

  assert.equal(res.value.end.iso, '2025-03-07');
  assert.equal(res.value.end.weekday, 5); // Friday
  assert.equal(res.value.end.isoWeek, 10);
  assert.equal(res.value.end.isoWeekYear, 2025);
  assert.equal(res.value.end.dayOfYear, 66);
  assert.equal(res.value.end.daysInYear, 365);
  assert.equal(res.value.end.quarter, 1);
  assert.equal(res.value.totalCalendarDaysDelta, 35);
  assert.equal(res.value.totalSkippedWeekends, 4);
  assert.equal(res.value.totalClampedSteps, 1);
});

test('error handling rejects invalid dates, holidays, offsets, and full-week weekends', () => {
  const badDate = parseIsoDate('2023-02-29');
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.error, 'invalidStartDate');

  const badHoliday = parseHolidayList('2025-12-25, 2025-13-01');
  assert.equal(badHoliday.ok, false);
  if (!badHoliday.ok) {
    assert.equal(badHoliday.error, 'invalidHolidayDate');
    assert.equal(badHoliday.detail, '2025-13-01');
  }

  const allWeekend = calculateBusinessDays({
    startDate: '2025-01-01',
    direction: 'add',
    businessDays: 5,
    weekendDays: [0, 1, 2, 3, 4, 5, 6],
    holidaysRaw: '',
  });
  assert.equal(allWeekend.ok, false);
  if (!allWeekend.ok) assert.equal(allWeekend.error, 'allDaysWeekend');

  const negativeOffset = calculateCalendarCompound(
    {
      startDate: '2025-01-01',
      direction: 'add',
      years: 0,
      months: -1,
      weeks: 0,
      days: 0,
      monthEndMode: 'clamp',
    },
    WEEKEND_PRESET_DAYS['sat-sun'],
    '',
  );
  assert.equal(negativeOffset.ok, false);
  if (!negativeOffset.ok) assert.equal(negativeOffset.error, 'invalidOffsetNumber');

  const badChain = calculateDateChain(
    '2025-01-01',
    [],
    'clamp',
    WEEKEND_PRESET_DAYS['sat-sun'],
    '',
  );
  assert.equal(badChain.ok, false);
  if (!badChain.ok) assert.equal(badChain.error, 'invalidChainCount');

  const outOfRange = calculateCalendarCompound(
    {
      startDate: '9999-12-20',
      direction: 'add',
      years: 0,
      months: 0,
      weeks: 0,
      days: 30,
      monthEndMode: 'clamp',
    },
    WEEKEND_PRESET_DAYS['sat-sun'],
    '',
  );
  assert.equal(outOfRange.ok, false);
  if (!outOfRange.ok) assert.equal(outOfRange.error, 'dateOutOfRange');
});

test('calendar compound withholds the business-day span when the holiday list is invalid', () => {
  const offset = {
    startDate: '2025-01-01',
    direction: 'add' as const,
    years: 0,
    months: 0,
    weeks: 0,
    days: 10,
    monthEndMode: 'clamp' as const,
  };

  // 2025-01-01 + 10 days = Saturday 2025-01-11. Business days after the start, up to the end,
  // on a Sat-Sun week: Jan 2, 3, 6, 7, 8, 9, 10 = 7.
  const noHolidays = calculateCalendarCompound(offset, WEEKEND_PRESET_DAYS['sat-sun'], '');
  assert.equal(noHolidays.ok, true);
  if (noHolidays.ok) {
    assert.equal(noHolidays.value.end.iso, '2025-01-11');
    assert.equal(noHolidays.value.businessDaysBetween, 7);
  }

  const withHoliday = calculateCalendarCompound(offset, WEEKEND_PRESET_DAYS['sat-sun'], '2025-01-02');
  assert.equal(withHoliday.ok, true);
  if (withHoliday.ok) assert.equal(withHoliday.value.businessDaysBetween, 6);

  // A malformed holiday entry must not produce a span that silently ignores the holidays.
  const invalidHoliday = calculateCalendarCompound(
    offset,
    WEEKEND_PRESET_DAYS['sat-sun'],
    '2025-01-02, 2025-02-30',
  );
  assert.equal(invalidHoliday.ok, true);
  if (invalidHoliday.ok) {
    assert.equal(invalidHoliday.value.end.iso, '2025-01-11');
    assert.equal(invalidHoliday.value.businessDaysBetween, null);
  }
});
