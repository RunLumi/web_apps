import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildIcsCalendar,
  buildIcsFilename,
  buildPresetDateTime,
  computeBreakdown,
  computeRingArc,
  countWorkdaysAndWeekends,
  DEFAULT_CONFIG,
  escapeIcsText,
  foldIcsLine,
  isValidTimeZone,
  parseConfigFromHash,
  parseDateYmd,
  parseTimeHm,
  serializeConfigToHash,
  validateConfig,
  zonedDateTimeToUtcMs,
  type CountdownConfig,
} from '../src/apps/event-countdown-timer/countdown.ts';

describe('event-countdown-timer pure logic', () => {
  it('validates calendar dates and times strictly', () => {
    assert.deepEqual(parseDateYmd('2026-12-31'), { year: 2026, month: 12, day: 31 });
    assert.equal(parseDateYmd('2026-02-30'), null);
    assert.equal(parseDateYmd('2024-02-29')?.day, 29);
    assert.equal(parseDateYmd('2026-02-29'), null);
    assert.equal(parseDateYmd('1969-12-31'), null);
    assert.equal(parseDateYmd('2101-01-01'), null);
    assert.equal(parseDateYmd('not-a-date'), null);

    assert.deepEqual(parseTimeHm('00:00'), { hour: 0, minute: 0 });
    assert.deepEqual(parseTimeHm('23:59'), { hour: 23, minute: 59 });
    assert.equal(parseTimeHm('24:00'), null);
    assert.equal(parseTimeHm('12:60'), null);
    assert.equal(parseTimeHm('9:05'), null);
  });

  it('validates timezones accurately', () => {
    assert.equal(isValidTimeZone('local'), true);
    assert.equal(isValidTimeZone('UTC'), true);
    assert.equal(isValidTimeZone('Asia/Ho_Chi_Minh'), true);
    assert.equal(isValidTimeZone('America/New_York'), true);
    assert.equal(isValidTimeZone('Mars/Olympus_Mons'), false);
    assert.equal(isValidTimeZone(''), false);
  });

  it('converts wall-clock times across UTC and IANA timezones accurately including DST', () => {
    const utcMs = zonedDateTimeToUtcMs('2027-01-01', '00:00', 'UTC');
    assert.equal(utcMs, Date.UTC(2027, 0, 1, 0, 0, 0));

    // Ho Chi Minh is UTC+7 with no DST
    const hcmMs = zonedDateTimeToUtcMs('2027-01-01', '07:00', 'Asia/Ho_Chi_Minh');
    assert.equal(hcmMs, utcMs);

    // New York winter (EST = UTC-5)
    const nyWinter = zonedDateTimeToUtcMs('2026-12-31', '19:00', 'America/New_York');
    assert.equal(nyWinter, utcMs);

    // New York summer (EDT = UTC-4)
    const nySummer = zonedDateTimeToUtcMs('2026-07-01', '12:00', 'America/New_York');
    assert.equal(nySummer, Date.UTC(2026, 6, 1, 16, 0, 0));

    // Invalid date returns null
    assert.equal(zonedDateTimeToUtcMs('2026-02-30', '10:00', 'UTC'), null);
  });

  it('verifies the worked example (2026-10-03 12:00 UTC -> 2027-01-01 00:00 UTC, start 2026-01-01)', () => {
    const cfg: CountdownConfig = {
      ...DEFAULT_CONFIG,
      title: 'New Year 2027',
      date: '2027-01-01',
      time: '00:00',
      tz: 'UTC',
      startDate: '2026-01-01',
    };
    const nowMs = Date.UTC(2026, 9, 3, 12, 0, 0); // Oct 3, 2026 12:00 UTC (Saturday)
    const bd = computeBreakdown(cfg, nowMs);
    assert.ok(bd);
    assert.equal(bd.mode, 'countdown');
    assert.equal(bd.days, 89);
    assert.equal(bd.hours, 12);
    assert.equal(bd.minutes, 0);
    assert.equal(bd.seconds, 0);
    assert.equal(bd.totalWeeks, 12);
    assert.equal(bd.remainderDaysAfterWeeks, 5);
    assert.equal(bd.totalHours, 2148);
    // 275.5 elapsed out of 365 days = 0.7547945205479452
    assert.ok(bd.progressFraction !== null);
    assert.ok(Math.abs(bd.progressFraction - 275.5 / 365) < 1e-9);
    // Oct 4 (Sun) to Jan 1 (Fri): 90 days = 12 full weeks (60 weekdays, 24 weekends) + 6 days (Sun,Mon,Tue,Wed,Thu,Fri = 5 weekdays, 1 weekend)
    assert.equal(bd.workdays, 65);
    assert.equal(bd.weekendDays, 25);
    assert.equal(bd.workdays + bd.weekendDays, 90);
  });

  it('switches cleanly to elapsed count-up mode when target is in the past and now mode at zero', () => {
    const cfg: CountdownConfig = {
      ...DEFAULT_CONFIG,
      date: '2026-01-01',
      time: '00:00',
      tz: 'UTC',
      startDate: '',
    };
    const atTarget = computeBreakdown(cfg, Date.UTC(2026, 0, 1, 0, 0, 0, 500));
    assert.ok(atTarget);
    assert.equal(atTarget.mode, 'now');

    const afterTarget = computeBreakdown(cfg, Date.UTC(2026, 0, 3, 5, 30, 15));
    assert.ok(afterTarget);
    assert.equal(afterTarget.mode, 'elapsed');
    assert.equal(afterTarget.days, 2);
    assert.equal(afterTarget.hours, 5);
    assert.equal(afterTarget.minutes, 30);
    assert.equal(afterTarget.seconds, 15);
    assert.equal(afterTarget.progressFraction, null);
    assert.equal(afterTarget.ringFractions.days, Math.min(1, 2 / 365));
  });

  it('computes workdays and weekend counts in O(1) across ranges', () => {
    // Same day
    assert.deepEqual(
      countWorkdaysAndWeekends({ year: 2026, month: 6, day: 1 }, { year: 2026, month: 6, day: 1 }),
      { workdays: 0, weekendDays: 0 },
    );
    // Monday June 1 to Friday June 5 -> Tue,Wed,Thu,Fri = 4 workdays, 0 weekends
    assert.deepEqual(
      countWorkdaysAndWeekends({ year: 2026, month: 6, day: 1 }, { year: 2026, month: 6, day: 5 }),
      { workdays: 4, weekendDays: 0 },
    );
    // Full week -> 5 workdays, 2 weekends
    assert.deepEqual(
      countWorkdaysAndWeekends({ year: 2026, month: 6, day: 1 }, { year: 2026, month: 6, day: 8 }),
      { workdays: 5, weekendDays: 2 },
    );
    // Symmetric regardless of order
    assert.deepEqual(
      countWorkdaysAndWeekends({ year: 2026, month: 6, day: 8 }, { year: 2026, month: 6, day: 1 }),
      { workdays: 5, weekendDays: 2 },
    );
  });

  it('computes SVG ring arc dashoffset with clamping', () => {
    const r = 50;
    const expectedC = 2 * Math.PI * r;
    const empty = computeRingArc(r, 0);
    assert.ok(Math.abs(empty.circumference - expectedC) < 1e-9);
    assert.ok(Math.abs(empty.dashOffset - expectedC) < 1e-9);

    const half = computeRingArc(r, 0.5);
    assert.ok(Math.abs(half.dashOffset - expectedC * 0.5) < 1e-9);

    const over = computeRingArc(r, 1.8);
    assert.equal(over.dashOffset, 0);

    const under = computeRingArc(r, -0.4);
    assert.ok(Math.abs(under.dashOffset - expectedC) < 1e-9);
  });

  it('builds accurate presets including leap-day safety for +1y', () => {
    const leapNow = Date.UTC(2024, 1, 29, 10, 0, 0); // Feb 29, 2024
    const p1y = buildPresetDateTime('plus-1y', leapNow, 'UTC');
    assert.equal(p1y.date, '2025-02-28');
    assert.equal(p1y.startDate, '2024-02-29');

    const p30 = buildPresetDateTime('plus-30d', Date.UTC(2026, 9, 1, 10, 0, 0), 'UTC');
    assert.equal(p30.date, '2026-10-31');

    const p90 = buildPresetDateTime('plus-90d', Date.UTC(2026, 9, 1, 10, 0, 0), 'UTC');
    assert.equal(p90.date, '2026-12-30');

    const pNy = buildPresetDateTime('new-year', Date.UTC(2026, 9, 1, 10, 0, 0), 'UTC');
    assert.equal(pNy.date, '2027-01-01');
    assert.equal(pNy.time, '00:00');
  });

  it('round-trips shareable URL hash state and rejects invalid params', () => {
    const original: CountdownConfig = {
      title: 'Product Launch v2.0',
      subtitle: 'Live keynote & public rollout',
      date: '2027-03-15',
      time: '14:30',
      tz: 'Asia/Tokyo',
      startDate: '2026-11-01',
      style: 'flip',
      accent: 'emerald',
      showSeconds: false,
      milestoneAlert: true,
    };
    const serialized = serializeConfigToHash(original);
    assert.equal(serialized.startsWith('#'), false);

    const parsed = parseConfigFromHash('#' + serialized);
    assert.deepEqual(parsed, original);

    // Reject invalid values gracefully
    assert.equal(parseConfigFromHash('#date=2026-02-30&tz=Fake/Zone&style=unknown'), null);
    assert.equal(parseConfigFromHash(''), null);
    const partial = parseConfigFromHash('#title=Hello&accent=rose&date=bad&sec=0');
    assert.deepEqual(partial, { title: 'Hello', accent: 'rose', showSeconds: false });
  });

  it('validates config bounds and start-before-target rule', () => {
    assert.deepEqual(validateConfig(DEFAULT_CONFIG), []);
    const bad: CountdownConfig = {
      ...DEFAULT_CONFIG,
      title: 'A'.repeat(120),
      subtitle: 'B'.repeat(200),
      date: '2026-02-30',
      time: '25:99',
      tz: 'Invalid/Zone',
      startDate: 'bad-date',
    };
    const errs = validateConfig(bad);
    assert.ok(errs.includes('errTitleTooLong'));
    assert.ok(errs.includes('errSubtitleTooLong'));
    assert.ok(errs.includes('errInvalidDate'));
    assert.ok(errs.includes('errInvalidTime'));
    assert.ok(errs.includes('errInvalidTimezone'));
    assert.ok(errs.includes('errInvalidStartDate'));

    const inverted: CountdownConfig = {
      ...DEFAULT_CONFIG,
      date: '2027-01-01',
      time: '00:00',
      startDate: '2027-01-01',
    };
    assert.deepEqual(validateConfig(inverted), ['errStartAfterTarget']);
  });

  it('builds RFC 5545 .ics calendar file with proper escaping, CRLF, and line folding', () => {
    assert.equal(escapeIcsText('A, B; C\\D\nLine 2'), 'A\\, B\\; C\\\\D\\nLine 2');
    assert.equal(buildIcsFilename('Tết Nguyên Đán 2027!'), 'tet-nguyen-dan-2027.ics');

    const folded = foldIcsLine('DESCRIPTION:' + 'x'.repeat(120));
    const foldedLines = folded.split('\r\n');
    assert.ok(foldedLines.length >= 2);
    assert.ok(foldedLines[0].length <= 75);
    assert.ok(foldedLines[1].startsWith(' '));

    const ics = buildIcsCalendar(
      {
        ...DEFAULT_CONFIG,
        title: 'Launch, Q1; Alpha',
        subtitle: 'Doors open\nBe early!',
        date: '2027-01-01',
        time: '00:00',
        tz: 'UTC',
      },
      'Launch, Q1; Alpha',
      Date.UTC(2026, 9, 3, 12, 0, 0),
    );
    assert.ok(ics.includes('BEGIN:VCALENDAR\r\n'));
    assert.ok(ics.includes('DTSTAMP:20261003T120000Z\r\n'));
    assert.ok(ics.includes('DTSTART:20270101T000000Z\r\n'));
    assert.ok(ics.includes('DTEND:20270101T010000Z\r\n'));
    assert.ok(ics.includes('SUMMARY:Launch\\, Q1\\; Alpha\r\n'));
    assert.ok(ics.includes('DESCRIPTION:Doors open\\nBe early!\r\n'));
    assert.ok(ics.includes('@runlumi.app\r\n'));
    assert.equal(ics.includes('example.com'), false);
    assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  });
});
