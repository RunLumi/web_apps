import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_YEAR,
  MIN_YEAR,
  SYNODIC_MONTH,
  buildLunarCalendar,
  classifyDarkness,
  classifyPhase,
  computeMoonStateFromJd,
  dateToJulianDay,
  findUpcomingMajorPhases,
  getDaysInMonth,
  getFullMoonNameKey,
  getMoonLitPath,
  getMoonSnapshotForDate,
  isLeapYear,
  julianDayToUtcDate,
  parseIsoDate,
  truePhaseJulianDay,
} from '../src/apps/moon-phase-calendar/moon.ts';

function hoursDiff(jdA: number, jdB: number): number {
  return Math.abs(jdA - jdB) * 24;
}

test('historical known New and Full Moon timestamps match within ±12h (actual ~minutes)', () => {
  const cases = [
    {
      label: 'J2000 New Moon (2000-01-06 18:14 UTC)',
      k: 0,
      type: 'new' as const,
      expectedJd: dateToJulianDay(2000, 1, 6, 18 + 14 / 60),
    },
    {
      label: 'Wolf Moon Full Moon (2024-01-25 17:54 UTC)',
      k: 297.5,
      type: 'full' as const,
      expectedJd: dateToJulianDay(2024, 1, 25, 17 + 54 / 60),
    },
    {
      label: 'North American Total Eclipse New Moon (2024-04-08 18:21 UTC)',
      k: 300,
      type: 'new' as const,
      expectedJd: dateToJulianDay(2024, 4, 8, 18 + 21 / 60),
    },
    {
      label: 'June 2026 Strawberry Full Moon (2026-06-29 23:56 UTC)',
      k: 327.5,
      type: 'full' as const,
      expectedJd: dateToJulianDay(2026, 6, 29, 23 + 56 / 60),
    },
  ];

  for (const tc of cases) {
    const computedJd = truePhaseJulianDay(tc.k, tc.type);
    const diffHours = hoursDiff(computedJd, tc.expectedJd);
    assert.ok(
      diffHours <= 0.5,
      `${tc.label}: expected within 0.5h, got ${diffHours.toFixed(3)}h (${julianDayToUtcDate(computedJd).isoTimestamp})`,
    );
  }
});

test('worked example for 2026-06-29 12:00 UTC matches documented numbers', () => {
  const res = getMoonSnapshotForDate('2026-06-29', 'northern', 12);
  if (!res.ok) assert.fail(res.error);
  const s = res.value;

  assert.equal(s.isoDate, '2026-06-29');
  assert.equal(s.phaseKey, 'full');
  assert.equal(s.fullMoonNameKey, 'strawberry');
  assert.equal(s.darknessRating, 'bright');
  assert.equal(s.mirrored, false);
  assert.equal(s.litSide, 'right');
  assert.ok(Math.abs(s.illumination - 0.9977) < 0.002, `illumination ${s.illumination}`);
  assert.ok(Math.abs(s.phaseAngle - 174.5) < 0.2, `phaseAngle ${s.phaseAngle}`);
  assert.ok(Math.abs(s.ageDays - 14.31) < 0.05, `ageDays ${s.ageDays}`);
  assert.ok(Math.abs(Math.round(s.distanceKm) - 406142) <= 2, `distanceKm ${s.distanceKm}`);
  assert.ok(Math.abs(Math.round(s.distanceMi) - 252365) <= 2, `distanceMi ${s.distanceMi}`);

  const upcoming = findUpcomingMajorPhases(s.julianDay);
  assert.equal(upcoming.length, 4);
  assert.deepEqual(
    upcoming.map((e) => ({ phase: e.phase, date: e.isoDate, utc: e.utcTime })),
    [
      { phase: 'full', date: '2026-06-29', utc: '23:57' },
      { phase: 'last-quarter', date: '2026-07-07', utc: '19:30' },
      { phase: 'new', date: '2026-07-14', utc: '09:44' },
      { phase: 'first-quarter', date: '2026-07-21', utc: '11:06' },
    ],
  );
});

test('illumination, angle, age, and distance stay within physical bounds across a full year', () => {
  const startJd = dateToJulianDay(2025, 1, 1, 12);
  for (let d = 0; d < 365; d++) {
    const s = computeMoonStateFromJd(startJd + d, 'northern');
    assert.ok(s.illumination >= 0 && s.illumination <= 1, `day ${d}: illum=${s.illumination}`);
    assert.ok(s.phaseAngle >= 0 && s.phaseAngle < 360, `day ${d}: angle=${s.phaseAngle}`);
    assert.ok(s.ageDays >= 0 && s.ageDays < SYNODIC_MONTH, `day ${d}: age=${s.ageDays}`);
    assert.ok(s.distanceKm >= 350000 && s.distanceKm <= 415000, `day ${d}: km=${s.distanceKm}`);
    assert.ok(s.distanceMi > 215000 && s.distanceMi < 260000, `day ${d}: mi=${s.distanceMi}`);
  }
});

test('hemisphere flag flips orientation, lit limb, and SVG terminator path', () => {
  // 2026-07-18 is a Waxing Crescent (right-lit in North, left-lit in South)
  const north = getMoonSnapshotForDate('2026-07-18', 'northern', 12);
  const south = getMoonSnapshotForDate('2026-07-18', 'southern', 12);
  if (!north.ok) assert.fail(north.error);
  if (!south.ok) assert.fail(south.error);

  assert.equal(north.value.mirrored, false);
  assert.equal(south.value.mirrored, true);
  assert.equal(north.value.phaseKey, south.value.phaseKey);
  assert.equal(north.value.illumination, south.value.illumination);
  assert.equal(north.value.litSide, 'right');
  assert.equal(south.value.litSide, 'left');

  const pathNorth = getMoonLitPath(north.value.phaseAngle, 70, 'northern');
  const pathSouth = getMoonLitPath(south.value.phaseAngle, 70, 'southern');
  assert.ok(pathNorth.length > 0 && pathSouth.length > 0);
  assert.notEqual(pathNorth, pathSouth);

  // Near new moon yields empty lit path; near full moon yields closed circle path
  assert.equal(getMoonLitPath(0, 70, 'northern'), '');
  assert.ok(getMoonLitPath(180, 70, 'northern').endsWith('Z'));
});

test('monthly lunar calendar day counts handle leap years and major phase markers', () => {
  assert.equal(isLeapYear(2024), true);
  assert.equal(isLeapYear(2026), false);
  assert.equal(isLeapYear(1900), false);
  assert.equal(isLeapYear(2000), true);
  assert.equal(getDaysInMonth(2024, 2), 29);
  assert.equal(getDaysInMonth(2026, 2), 28);
  assert.equal(getDaysInMonth(2026, 4), 30);
  assert.equal(getDaysInMonth(2026, 12), 31);

  const feb2024 = buildLunarCalendar(2024, 2, 'northern');
  if (!feb2024.ok) assert.fail(feb2024.error);
  assert.equal(feb2024.value.daysInMonth, 29);
  assert.equal(feb2024.value.days.length, 29);
  assert.equal(feb2024.value.fullMoonNameKey, 'snow');
  assert.equal(feb2024.value.firstWeekday, 4); // 2024-02-01 was Thursday

  const majorDays = feb2024.value.days.filter((d) => d.majorPhaseOnDay !== null);
  assert.ok(majorDays.length >= 4, `expected at least 4 major phase days, got ${majorDays.length}`);
  const feb2024Full = feb2024.value.days.find((d) => d.day === 24);
  assert.equal(feb2024Full?.majorPhaseOnDay, 'full');
});

test('upcoming 4 major phases are distinct, chronological, and in the future', () => {
  const startJd = dateToJulianDay(2026, 1, 10, 12);
  const upcoming = findUpcomingMajorPhases(startJd);
  assert.equal(upcoming.length, 4);

  const uniquePhases = new Set(upcoming.map((e) => e.phase));
  assert.equal(uniquePhases.size, 4);

  for (let i = 0; i < upcoming.length; i++) {
    assert.ok(upcoming[i].julianDay >= startJd - 0.0001);
    if (i > 0) {
      assert.ok(upcoming[i].julianDay > upcoming[i - 1].julianDay);
    }
  }
});

test('phase classification, darkness ratings, and full moon names', () => {
  assert.equal(classifyPhase(0), 'new');
  assert.equal(classifyPhase(359), 'new');
  assert.equal(classifyPhase(45), 'waxing-crescent');
  assert.equal(classifyPhase(90), 'first-quarter');
  assert.equal(classifyPhase(135), 'waxing-gibbous');
  assert.equal(classifyPhase(180), 'full');
  assert.equal(classifyPhase(225), 'waning-gibbous');
  assert.equal(classifyPhase(270), 'last-quarter');
  assert.equal(classifyPhase(315), 'waning-crescent');

  assert.equal(classifyDarkness(0.05), 'ideal');
  assert.equal(classifyDarkness(0.45), 'moderate');
  assert.equal(classifyDarkness(0.85), 'bright');

  assert.equal(getFullMoonNameKey(1), 'wolf');
  assert.equal(getFullMoonNameKey(6), 'strawberry');
  assert.equal(getFullMoonNameKey(9), 'harvest');
  assert.equal(getFullMoonNameKey(12), 'cold');
});

test('invalid inputs and boundary years return clear error codes', () => {
  const badFormat = parseIsoDate('2026/06/29');
  assert.deepEqual(badFormat, { ok: false, error: 'invalid_date' });

  const badDay = parseIsoDate('2026-02-29');
  assert.deepEqual(badDay, { ok: false, error: 'invalid_date' });

  const tooEarly = getMoonSnapshotForDate(`${MIN_YEAR - 1}-12-31`);
  assert.deepEqual(tooEarly, { ok: false, error: 'date_out_of_range' });

  const tooLate = getMoonSnapshotForDate(`${MAX_YEAR + 1}-01-01`);
  assert.deepEqual(tooLate, { ok: false, error: 'date_out_of_range' });

  const badMonth = buildLunarCalendar(2026, 13);
  assert.deepEqual(badMonth, { ok: false, error: 'invalid_month' });

  const badYear = buildLunarCalendar(1899, 6);
  assert.deepEqual(badYear, { ok: false, error: 'invalid_year' });
});
