import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addBusinessDays,
  countBusinessDays,
  formatDayIndexToIso,
  parseHolidayList,
  parseIsoDateToDayIndex,
} from '../src/apps/business-days-calculator/workdays.ts';

describe('business-days-calculator workdays logic', () => {
  it('computes the worked January 2026 example accurately', () => {
    const parsed = parseHolidayList('2026-01-01');
    assert.deepEqual([...parsed.valid], ['2026-01-01']);
    assert.deepEqual(parsed.invalid, []);

    const res = countBusinessDays('2026-01-01', '2026-01-31', {
      inclusive: true,
      weekend: 'sat-sun',
      holidays: parsed.valid,
    });

    assert.deepEqual(res, {
      businessDays: 21,
      calendarDays: 31,
      weekendDays: 9,
      holidaysExcluded: 1,
      direction: 1,
    });
  });

  it('handles inclusive vs exclusive end dates and same-day ranges', () => {
    const monToFriInc = countBusinessDays('2026-01-05', '2026-01-09', {
      inclusive: true,
      weekend: 'sat-sun',
      holidays: new Set(),
    });
    assert.deepEqual(monToFriInc, {
      businessDays: 5,
      calendarDays: 5,
      weekendDays: 0,
      holidaysExcluded: 0,
      direction: 1,
    });

    const monToFriExc = countBusinessDays('2026-01-05', '2026-01-09', {
      inclusive: false,
      weekend: 'sat-sun',
      holidays: new Set(),
    });
    assert.deepEqual(monToFriExc, {
      businessDays: 4,
      calendarDays: 4,
      weekendDays: 0,
      holidaysExcluded: 0,
      direction: 1,
    });

    const sameDayInc = countBusinessDays('2026-01-05', '2026-01-05', {
      inclusive: true,
      weekend: 'sat-sun',
      holidays: new Set(),
    });
    assert.deepEqual(sameDayInc, {
      businessDays: 1,
      calendarDays: 1,
      weekendDays: 0,
      holidaysExcluded: 0,
      direction: 0,
    });

    const sameDayExc = countBusinessDays('2026-01-05', '2026-01-05', {
      inclusive: false,
      weekend: 'sat-sun',
      holidays: new Set(),
    });
    assert.deepEqual(sameDayExc, {
      businessDays: 0,
      calendarDays: 0,
      weekendDays: 0,
      holidaysExcluded: 0,
      direction: 0,
    });
  });

  it('handles reversed dates with direction -1', () => {
    const res = countBusinessDays('2026-01-31', '2026-01-01', {
      inclusive: true,
      weekend: 'sat-sun',
      holidays: new Set(['2026-01-01']),
    });
    assert.deepEqual(res, {
      businessDays: 21,
      calendarDays: 31,
      weekendDays: 9,
      holidaysExcluded: 1,
      direction: -1,
    });

    const revExc = countBusinessDays('2026-01-09', '2026-01-05', {
      inclusive: false,
      weekend: 'sat-sun',
      holidays: new Set(),
    });
    assert.deepEqual(revExc, {
      businessDays: 4,
      calendarDays: 4,
      weekendDays: 0,
      holidaysExcluded: 0,
      direction: -1,
    });
  });

  it('supports Fri-Sat and Sun-only weekend presets and avoids double-counting weekend holidays', () => {
    // 2026-01-02 (Fri), 2026-01-03 (Sat), 2026-01-04 (Sun), 2026-01-05 (Mon)
    const friSat = countBusinessDays('2026-01-02', '2026-01-05', {
      inclusive: true,
      weekend: 'fri-sat',
      holidays: new Set(['2026-01-03']), // Saturday holiday should not be excluded twice
    });
    assert.deepEqual(friSat, {
      businessDays: 2,
      calendarDays: 4,
      weekendDays: 2,
      holidaysExcluded: 0,
      direction: 1,
    });

    const sunOnly = countBusinessDays('2026-01-02', '2026-01-05', {
      inclusive: true,
      weekend: 'sun-only',
      holidays: new Set(['2026-01-03', '2026-01-04']), // Sat is workday, Sun is weekend
    });
    assert.deepEqual(sunOnly, {
      businessDays: 2,
      calendarDays: 4,
      weekendDays: 1,
      holidaysExcluded: 1,
      direction: 1,
    });
  });

  it('validates leap years and rejects impossible calendar dates like 2026-02-30', () => {
    assert.notEqual(parseIsoDateToDayIndex('2024-02-29'), null);
    assert.equal(parseIsoDateToDayIndex('2025-02-29'), null);
    assert.equal(parseIsoDateToDayIndex('2026-02-30'), null);
    assert.equal(parseIsoDateToDayIndex('2026-13-01'), null);
    assert.equal(parseIsoDateToDayIndex('2026-1-1'), null);

    const leapSpan = countBusinessDays('2024-02-26', '2024-03-01', {
      inclusive: true,
      weekend: 'sat-sun',
      holidays: new Set(),
    });
    // 2024-02-26 Mon, 27 Tue, 28 Wed, 29 Thu, 03-01 Fri => 5 business days
    assert.deepEqual(leapSpan, {
      businessDays: 5,
      calendarDays: 5,
      weekendDays: 0,
      holidaysExcluded: 0,
      direction: 1,
    });

    assert.equal(
      countBusinessDays('2026-02-30', '2026-03-05', {
        inclusive: true,
        weekend: 'sat-sun',
        holidays: new Set(),
      }),
      null,
    );
  });

  it('enforces the 40,000 calendar day span bound', () => {
    const start = '2000-01-01';
    const startIdx = parseIsoDateToDayIndex(start)!;
    const okEnd = formatDayIndexToIso(startIdx + 40_000);
    const badEnd = formatDayIndexToIso(startIdx + 40_001);

    const okRes = countBusinessDays(start, okEnd, {
      inclusive: true,
      weekend: 'sat-sun',
      holidays: new Set(),
    });
    assert.ok(okRes !== null);
    assert.equal(okRes.calendarDays, 40_001);

    const badRes = countBusinessDays(start, badEnd, {
      inclusive: true,
      weekend: 'sat-sun',
      holidays: new Set(),
    });
    assert.equal(badRes, null);
  });

  it('parses holiday lists with mixed delimiters, invalid entries, and 500-entry limit', () => {
    const parsed = parseHolidayList('2026-01-01, 2026-02-30\n2026-12-25\n2026-01-01\nbad-date');
    assert.deepEqual([...parsed.valid], ['2026-01-01', '2026-12-25']);
    assert.deepEqual(parsed.invalid, ['2026-02-30', 'bad-date']);

    const baseIdx = parseIsoDateToDayIndex('2026-01-01')!;
    const manyDates = Array.from({ length: 520 }, (_, i) => formatDayIndexToIso(baseIdx + i)).join('\n');
    const bounded = parseHolidayList(manyDates);
    assert.equal(bounded.valid.size, 500);
    assert.equal(bounded.invalid.length, 0);
  });

  it('adds and subtracts business days across weekends, holidays, and DST windows', () => {
    // 2026-01-01 (Thu, holiday) + 1 business day = 2026-01-02 (Fri)
    //Wait: starting from 2025-12-31 (Wed) + 1 business day with 2026-01-01 holiday => 2026-01-02 (Fri)
    const addAcrossHoliday = addBusinessDays('2025-12-31', 1, {
      weekend: 'sat-sun',
      holidays: new Set(['2026-01-01']),
    });
    assert.deepEqual(addAcrossHoliday, {
      targetDate: '2026-01-02',
      calendarDaysElapsed: 2,
      weekendDaysSkipped: 0,
      holidaysSkipped: 1,
    });

    // 2026-01-02 (Fri) + 5 business days => skips Sat Jan 3, Sun Jan 4 => 2026-01-09 (Fri)
    const addFive = addBusinessDays('2026-01-02', 5, {
      weekend: 'sat-sun',
      holidays: new Set(),
    });
    assert.deepEqual(addFive, {
      targetDate: '2026-01-09',
      calendarDaysElapsed: 7,
      weekendDaysSkipped: 2,
      holidaysSkipped: 0,
    });

    // Subtracting 2 business days from 2026-01-05 (Mon) with 2026-01-01 holiday:
    // steps back: Jan 4 (Sun, skip), Jan 3 (Sat, skip), Jan 2 (Fri, -1), Jan 1 (Thu holiday, skip), Dec 31 (Wed, -2)
    const subTwo = addBusinessDays('2026-01-05', -2, {
      weekend: 'sat-sun',
      holidays: new Set(['2026-01-01']),
    });
    assert.deepEqual(subTwo, {
      targetDate: '2025-12-31',
      calendarDaysElapsed: 5,
      weekendDaysSkipped: 2,
      holidaysSkipped: 1,
    });

    // Zero offset returns startDate
    const zero = addBusinessDays('2026-01-01', 0, {
      weekend: 'sat-sun',
      holidays: new Set(['2026-01-01']),
    });
    assert.deepEqual(zero, {
      targetDate: '2026-01-01',
      calendarDaysElapsed: 0,
      weekendDaysSkipped: 0,
      holidaysSkipped: 0,
    });

    // DST spring-forward week (2026-03-06 Fri to 2026-03-10 Tue) stays exact
    const dstForward = addBusinessDays('2026-03-06', 2, {
      weekend: 'sat-sun',
      holidays: new Set(),
    });
    assert.deepEqual(dstForward, {
      targetDate: '2026-03-10',
      calendarDaysElapsed: 4,
      weekendDaysSkipped: 2,
      holidaysSkipped: 0,
    });

    // Invalid inputs / out-of-bounds offset
    assert.equal(addBusinessDays('2026-02-30', 5, { weekend: 'sat-sun', holidays: new Set() }), null);
    assert.equal(addBusinessDays('2026-01-01', 10_001, { weekend: 'sat-sun', holidays: new Set() }), null);
    assert.equal(addBusinessDays('2026-01-01', -10_001, { weekend: 'sat-sun', holidays: new Set() }), null);
    assert.equal(addBusinessDays('2026-01-01', 2.5, { weekend: 'sat-sun', holidays: new Set() }), null);
  });
});
