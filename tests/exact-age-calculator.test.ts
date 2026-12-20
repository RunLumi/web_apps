import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateAge,
  DEFAULT_AS_OF_DATE,
  DEFAULT_BIRTH_DATE,
  fromEpochDay,
  getChineseZodiac,
  getGeneration,
  getWesternZodiac,
  isLeapYear,
  isNearLunarNewYear,
  toEpochDay,
} from '../src/apps/exact-age-calculator/age.ts';

describe('exact-age-calculator UTC civil date engine', () => {
  it('round-trips epoch day conversion across leap and century boundaries', () => {
    const samples = [
      { year: 1900, month: 3, day: 1 },
      { year: 1970, month: 1, day: 1 },
      { year: 2000, month: 2, day: 29 },
      { year: 2024, month: 2, day: 29 },
      { year: 2025, month: 2, day: 28 },
      { year: 2100, month: 3, day: 1 },
    ];
    for (const d of samples) {
      assert.deepEqual(fromEpochDay(toEpochDay(d)), d);
    }
    assert.equal(isLeapYear(2000), true);
    assert.equal(isLeapYear(1900), false);
    assert.equal(isLeapYear(2024), true);
    assert.equal(isLeapYear(2025), false);
  });

  it('matches the verified worked example exactly (1995-03-15 to 2026-04-20)', () => {
    const res = calculateAge({
      birthDate: DEFAULT_BIRTH_DATE,
      asOfDate: DEFAULT_AS_OF_DATE,
      leapDayPolicy: 'feb-28',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;

    assert.equal(res.value.birthWeekday, 3); // Wednesday
    assert.equal(res.value.asOfWeekday, 1); // Monday
    assert.deepEqual(res.value.exact, { years: 31, months: 1, days: 5 });

    assert.equal(res.value.cumulative.totalMonths, 373);
    assert.equal(res.value.cumulative.totalWeeks, 1622);
    assert.equal(res.value.cumulative.remainingWeekDays, 5);
    assert.equal(res.value.cumulative.totalDays, 11359);
    assert.equal(res.value.cumulative.totalHours, 272616);
    assert.equal(res.value.cumulative.totalMinutes, 16356960);
    assert.equal(res.value.cumulative.totalSeconds, 981417600);
    assert.equal(res.value.cumulative.estimatedHeartbeats, 1177701120);
    assert.equal(res.value.cumulative.estimatedBreaths, 261711360);

    assert.equal(res.value.nextBirthday.iso, '2027-03-15');
    assert.equal(res.value.nextBirthday.weekday, 1); // Monday
    assert.equal(res.value.nextBirthday.turningAge, 32);
    assert.equal(res.value.nextBirthday.daysRemaining, 329);
    assert.equal(res.value.nextBirthday.daysIntoYear, 36);
    assert.equal(res.value.nextBirthday.yearLengthDays, 365);
    assert.equal(res.value.nextBirthday.isBirthdayToday, false);
    assert.equal(res.value.nextBirthday.forecast.length, 10);

    const byId = new Map(res.value.milestones.map((m) => [m.id, m]));
    assert.equal(byId.get('days10000')?.iso, '2022-07-31');
    assert.equal(byId.get('days15000')?.iso, '2036-04-08');
    assert.equal(byId.get('days20000')?.iso, '2049-12-16');
    assert.equal(byId.get('days25000')?.iso, '2063-08-25');
    assert.equal(byId.get('days30000')?.iso, '2077-05-03');
    assert.equal(byId.get('billionSeconds')?.iso, '2026-11-21');
    assert.equal(byId.get('billionSeconds')?.timeNote, '+01:46:40 UTC');
    assert.equal(byId.get('halfBirthday')?.iso, '2026-09-15');

    assert.equal(res.value.generation, 'millennial');
    assert.equal(res.value.westernZodiac, 'pisces');
    assert.equal(res.value.chineseZodiac, 'pig');
    assert.equal(res.value.nearLunarNewYear, false);

    const planets = new Map(res.value.planetaryAges.map((p) => [p.planet, p]));
    assert.ok(Math.abs((planets.get('mercury')?.ageYears ?? 0) - 11359 / 87.969) < 1e-9);
    assert.ok(Math.abs((planets.get('venus')?.ageYears ?? 0) - 11359 / 224.701) < 1e-9);
    assert.ok(Math.abs((planets.get('mars')?.ageYears ?? 0) - 11359 / 686.98) < 1e-9);
    assert.ok(Math.abs((planets.get('jupiter')?.ageYears ?? 0) - 11359 / 4332.589) < 1e-9);
    assert.ok(Math.abs((planets.get('saturn')?.ageYears ?? 0) - 11359 / 10759.22) < 1e-9);
  });

  it('handles month-end borrow logic cleanly across Jan 31, Feb 28, and Feb 29 without negative days', () => {
    const r1 = calculateAge({
      birthDate: '2023-01-31',
      asOfDate: '2023-03-01',
      leapDayPolicy: 'feb-28',
    });
    assert.equal(r1.ok, true);
    if (r1.ok) {
      assert.deepEqual(r1.value.exact, { years: 0, months: 1, days: 1 });
      assert.equal(r1.value.cumulative.totalDays, 29);
    }

    const r2 = calculateAge({
      birthDate: '2024-01-31',
      asOfDate: '2024-03-01',
      leapDayPolicy: 'feb-28',
    });
    assert.equal(r2.ok, true);
    if (r2.ok) {
      assert.deepEqual(r2.value.exact, { years: 0, months: 1, days: 1 });
      assert.equal(r2.value.cumulative.totalDays, 30);
    }

    const r3 = calculateAge({
      birthDate: '2025-01-15',
      asOfDate: '2025-03-10',
      leapDayPolicy: 'feb-28',
    });
    assert.equal(r3.ok, true);
    if (r3.ok) {
      assert.deepEqual(r3.value.exact, { years: 0, months: 1, days: 23 });
    }

    const r4 = calculateAge({
      birthDate: '2024-01-15',
      asOfDate: '2024-03-10',
      leapDayPolicy: 'feb-28',
    });
    assert.equal(r4.ok, true);
    if (r4.ok) {
      assert.deepEqual(r4.value.exact, { years: 0, months: 1, days: 24 });
    }
  });

  it('supports both Feb 28 and Mar 1 observance policies for Feb 29 birthdays', () => {
    const feb28OnFeb28 = calculateAge({
      birthDate: '2020-02-29',
      asOfDate: '2021-02-28',
      leapDayPolicy: 'feb-28',
    });
    assert.equal(feb28OnFeb28.ok, true);
    if (feb28OnFeb28.ok) {
      assert.equal(feb28OnFeb28.value.isLeapDayBirthday, true);
      assert.deepEqual(feb28OnFeb28.value.exact, { years: 1, months: 0, days: 0 });
      assert.equal(feb28OnFeb28.value.nextBirthday.daysRemaining, 0);
      assert.equal(feb28OnFeb28.value.nextBirthday.iso, '2021-02-28');
      assert.equal(feb28OnFeb28.value.nextBirthday.isBirthdayToday, true);
      assert.equal(feb28OnFeb28.value.nextBirthday.isLeapObserved, true);
    }

    const mar1OnFeb28 = calculateAge({
      birthDate: '2020-02-29',
      asOfDate: '2021-02-28',
      leapDayPolicy: 'mar-1',
    });
    assert.equal(mar1OnFeb28.ok, true);
    if (mar1OnFeb28.ok) {
      assert.deepEqual(mar1OnFeb28.value.exact, { years: 0, months: 11, days: 30 });
      assert.equal(mar1OnFeb28.value.nextBirthday.daysRemaining, 1);
      assert.equal(mar1OnFeb28.value.nextBirthday.iso, '2021-03-01');
      assert.equal(mar1OnFeb28.value.nextBirthday.isBirthdayToday, false);
      assert.equal(mar1OnFeb28.value.nextBirthday.isLeapObserved, true);
    }

    const mar1OnMar1 = calculateAge({
      birthDate: '2020-02-29',
      asOfDate: '2021-03-01',
      leapDayPolicy: 'mar-1',
    });
    assert.equal(mar1OnMar1.ok, true);
    if (mar1OnMar1.ok) {
      assert.deepEqual(mar1OnMar1.value.exact, { years: 1, months: 0, days: 0 });
      assert.equal(mar1OnMar1.value.nextBirthday.daysRemaining, 0);
      assert.equal(mar1OnMar1.value.nextBirthday.isBirthdayToday, true);
    }
  });

  it('returns 0 days remaining when asOfDate is the exact birthday or birth date itself', () => {
    const exactBday = calculateAge({
      birthDate: '1990-07-04',
      asOfDate: '2025-07-04',
      leapDayPolicy: 'feb-28',
    });
    assert.equal(exactBday.ok, true);
    if (exactBday.ok) {
      assert.deepEqual(exactBday.value.exact, { years: 35, months: 0, days: 0 });
      assert.equal(exactBday.value.nextBirthday.daysRemaining, 0);
      assert.equal(exactBday.value.nextBirthday.isBirthdayToday, true);
      assert.equal(exactBday.value.nextBirthday.yearProgressPct, 100);
    }

    const newborn = calculateAge({
      birthDate: '2026-04-20',
      asOfDate: '2026-04-20',
      leapDayPolicy: 'feb-28',
    });
    assert.equal(newborn.ok, true);
    if (newborn.ok) {
      assert.deepEqual(newborn.value.exact, { years: 0, months: 0, days: 0 });
      assert.equal(newborn.value.cumulative.totalDays, 0);
      assert.equal(newborn.value.nextBirthday.daysRemaining, 0);
      assert.equal(newborn.value.nextBirthday.yearProgressPct, 0);
      assert.equal(newborn.value.nextBirthday.forecast[0]?.iso, '2027-04-20');
      assert.equal(newborn.value.nextBirthday.forecast[0]?.ageTurning, 1);
    }
  });

  it('computes 10,000-day milestone date accurately', () => {
    const res = calculateAge({
      birthDate: '2000-01-01',
      asOfDate: '2026-01-01',
      leapDayPolicy: 'feb-28',
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const m10k = res.value.milestones.find((m) => m.id === 'days10000');
    assert.ok(m10k && m10k.date);
    assert.equal(toEpochDay(m10k.date) - toEpochDay({ year: 2000, month: 1, day: 1 }), 10000);
    assert.equal(m10k.iso, '2027-05-19');
  });

  it('classifies Western zodiac, Chinese zodiac, lunar-year warning, and generations', () => {
    assert.equal(getWesternZodiac(12, 25), 'capricorn');
    assert.equal(getWesternZodiac(1, 10), 'capricorn');
    assert.equal(getWesternZodiac(1, 20), 'aquarius');
    assert.equal(getWesternZodiac(3, 21), 'aries');
    assert.equal(getChineseZodiac(2000), 'dragon');
    assert.equal(getChineseZodiac(2024), 'dragon');
    assert.equal(getChineseZodiac(1995), 'pig');
    assert.equal(isNearLunarNewYear({ year: 2000, month: 1, day: 15 }), true);
    assert.equal(isNearLunarNewYear({ year: 2000, month: 2, day: 20 }), true);
    assert.equal(isNearLunarNewYear({ year: 2000, month: 2, day: 21 }), false);
    assert.equal(getGeneration(1925), 'greatest');
    assert.equal(getGeneration(1940), 'silent');
    assert.equal(getGeneration(1960), 'boomer');
    assert.equal(getGeneration(1975), 'genX');
    assert.equal(getGeneration(1990), 'millennial');
    assert.equal(getGeneration(2005), 'genZ');
    assert.equal(getGeneration(2018), 'genAlpha');
    assert.equal(getGeneration(2026), 'genBeta');
  });

  it('rejects future birth dates and malformed calendar dates', () => {
    const future = calculateAge({
      birthDate: '2027-01-01',
      asOfDate: '2026-04-20',
      leapDayPolicy: 'feb-28',
    });
    assert.deepEqual(future, { ok: false, error: 'birthDateInFuture' });

    const badLeap = calculateAge({
      birthDate: '2025-02-29',
      asOfDate: '2026-04-20',
      leapDayPolicy: 'feb-28',
    });
    assert.deepEqual(badLeap, { ok: false, error: 'invalidBirthDate' });

    const badAsOf = calculateAge({
      birthDate: '1995-03-15',
      asOfDate: 'not-a-date',
      leapDayPolicy: 'feb-28',
    });
    assert.deepEqual(badAsOf, { ok: false, error: 'invalidAsOfDate' });
  });
});
