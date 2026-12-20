import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CURATED_CITIES,
  DEFAULT_DATE,
  DEFAULT_ZONE_IDS,
  MAX_ZONES,
  buildDayGrid,
  classifyLocalMinute,
  computeOverlapStats,
  decodeShareQuery,
  encodeShareQuery,
  evaluateMeetingSlot,
  findBestWindows,
  formatClockTime,
  formatDayOffsetBadge,
  formatHourTick,
  formatOffsetLabel,
  formatRelativeOffsetHours,
  formatScheduleText,
  generateIcsEvent,
  getCityDisplayLabel,
  getLocalParts,
  isDstAt,
  isValidIsoDate,
  isValidTimeZone,
  makeWorkHoursConfig,
  parseIsoDateToUtcMs,
  reorderZones,
  searchCities,
  validateWorkHours,
} from '../src/apps/world-clock-meeting-planner/timezones.ts';

describe('world-clock-meeting-planner: curated cities & validation', () => {
  it('contains 40+ unique valid IANA cities including UTC and half/quarter-hour zones', () => {
    assert.ok(CURATED_CITIES.length >= 40, `expected >= 40 cities, got ${CURATED_CITIES.length}`);
    const seen = new Set<string>();
    for (const entry of CURATED_CITIES) {
      assert.equal(seen.has(entry.id), false, `duplicate zone ${entry.id}`);
      seen.add(entry.id);
      assert.equal(isValidTimeZone(entry.id), true, `invalid IANA zone ${entry.id}`);
    }
    assert.equal(seen.has('UTC'), true);
    assert.equal(seen.has('America/Los_Angeles'), true);
    assert.equal(seen.has('America/New_York'), true);
    assert.equal(seen.has('Europe/London'), true);
    assert.equal(seen.has('Asia/Ho_Chi_Minh'), true);
    assert.equal(seen.has('Asia/Kolkata'), true);
    assert.equal(seen.has('Asia/Kathmandu'), true);
  });

  it('rejects invalid timezone IDs', () => {
    assert.equal(isValidTimeZone(''), false);
    assert.equal(isValidTimeZone('Mars/Olympus_Mons'), false);
    assert.equal(isValidTimeZone('a'.repeat(80)), false);
  });

  it('searches cities by name, country, and IANA id with exclusions and region filter', () => {
    const vn = searchCities('ho chi minh');
    assert.ok(vn.some((c) => c.id === 'Asia/Ho_Chi_Minh'));

    const excluded = searchCities('ho chi minh', ['Asia/Ho_Chi_Minh']);
    assert.equal(excluded.some((c) => c.id === 'Asia/Ho_Chi_Minh'), false);

    const asia = searchCities('', [], 'Asia');
    assert.ok(asia.length >= 10);
    assert.ok(asia.every((c) => c.region === 'Asia'));

    assert.equal(getCityDisplayLabel('Asia/Ho_Chi_Minh'), 'Ho Chi Minh City');
    assert.equal(getCityDisplayLabel('America/Los_Angeles'), 'San Francisco');
  });

  it('validates ISO dates strictly and rejects impossible dates', () => {
    assert.equal(isValidIsoDate('2026-06-15'), true);
    assert.equal(isValidIsoDate('2024-02-29'), true);
    assert.equal(isValidIsoDate('2026-02-29'), false);
    assert.equal(isValidIsoDate('2026-02-30'), false);
    assert.equal(isValidIsoDate('2026-13-01'), false);
    assert.equal(isValidIsoDate('1969-12-31'), false);
    assert.equal(isValidIsoDate('2101-01-01'), false);
    assert.equal(isValidIsoDate('15-06-2026'), false);

    const bad = parseIsoDateToUtcMs('2026-02-30');
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.equal(bad.error, 'INVALID_DATE');
  });
});

describe('world-clock-meeting-planner: DST accuracy & formatting', () => {
  it('computes exact offsets in summer (DST) vs winter (standard time)', () => {
    const summerUtc = Date.UTC(2026, 5, 15, 14, 0, 0); // 2026-06-15 14:00 UTC
    const winterUtc = Date.UTC(2026, 0, 15, 14, 0, 0); // 2026-01-15 14:00 UTC

    // Northern hemisphere DST active in June
    const sfSummer = getLocalParts(summerUtc, 'America/Los_Angeles');
    assert.equal(sfSummer.offsetMinutes, -420);
    assert.equal(sfSummer.hour, 7);
    assert.equal(sfSummer.isDst, true);

    const nySummer = getLocalParts(summerUtc, 'America/New_York');
    assert.equal(nySummer.offsetMinutes, -240);
    assert.equal(nySummer.hour, 10);
    assert.equal(nySummer.isDst, true);

    const lonSummer = getLocalParts(summerUtc, 'Europe/London');
    assert.equal(lonSummer.offsetMinutes, 60);
    assert.equal(lonSummer.hour, 15);
    assert.equal(lonSummer.isDst, true);

    // Vietnam has no DST year-round
    const hcmcSummer = getLocalParts(summerUtc, 'Asia/Ho_Chi_Minh');
    assert.equal(hcmcSummer.offsetMinutes, 420);
    assert.equal(hcmcSummer.hour, 21);
    assert.equal(hcmcSummer.isDst, false);

    // Winter standard time
    const sfWinter = getLocalParts(winterUtc, 'America/Los_Angeles');
    assert.equal(sfWinter.offsetMinutes, -480);
    assert.equal(sfWinter.hour, 6);
    assert.equal(sfWinter.isDst, false);

    const nyWinter = getLocalParts(winterUtc, 'America/New_York');
    assert.equal(nyWinter.offsetMinutes, -300);
    assert.equal(nyWinter.hour, 9);
    assert.equal(nyWinter.isDst, false);

    const lonWinter = getLocalParts(winterUtc, 'Europe/London');
    assert.equal(lonWinter.offsetMinutes, 0);
    assert.equal(lonWinter.hour, 14);
    assert.equal(lonWinter.isDst, false);

    const hcmcWinter = getLocalParts(winterUtc, 'Asia/Ho_Chi_Minh');
    assert.equal(hcmcWinter.offsetMinutes, 420);
    assert.equal(hcmcWinter.hour, 21);
    assert.equal(hcmcWinter.isDst, false);
  });

  it('handles Southern hemisphere DST (Sydney) and non-integer UTC offsets', () => {
    const janUtc = Date.UTC(2026, 0, 15, 0, 0, 0);
    const julUtc = Date.UTC(2026, 6, 15, 0, 0, 0);

    assert.equal(isDstAt(janUtc, 'Australia/Sydney'), true);
    assert.equal(isDstAt(julUtc, 'Australia/Sydney'), false);

    const mumbai = getLocalParts(janUtc, 'Asia/Kolkata');
    assert.equal(mumbai.offsetMinutes, 330);
    assert.equal(mumbai.offsetLabel, 'UTC+5:30');
    assert.equal(mumbai.hour, 5);
    assert.equal(mumbai.minute, 30);

    const ktm = getLocalParts(janUtc, 'Asia/Kathmandu');
    assert.equal(ktm.offsetMinutes, 345);
    assert.equal(ktm.offsetLabel, 'UTC+5:45');
  });

  it('handles the US/UK spring-forward mismatch week (2026-03-15)', () => {
    // US springs forward on 2026-03-08; UK springs forward on 2026-03-29
    const midMarch = Date.UTC(2026, 2, 15, 14, 0, 0);
    const ny = getLocalParts(midMarch, 'America/New_York');
    const lon = getLocalParts(midMarch, 'Europe/London');
    assert.equal(ny.offsetMinutes, -240); // EDT (UTC-4)
    assert.equal(lon.offsetMinutes, 0); // GMT (UTC+0)
    assert.equal(ny.hour, 10);
    assert.equal(lon.hour, 14); // 4-hour gap instead of usual 5!
  });

  it('formats offsets, relative hours, clock times, hour ticks, and day badges', () => {
    assert.equal(formatOffsetLabel(0), 'UTC+0');
    assert.equal(formatOffsetLabel(420), 'UTC+7');
    assert.equal(formatOffsetLabel(-240), 'UTC-4');
    assert.equal(formatOffsetLabel(330), 'UTC+5:30');

    assert.equal(formatRelativeOffsetHours(0), '0h');
    assert.equal(formatRelativeOffsetHours(14), '+14h');
    assert.equal(formatRelativeOffsetHours(-3.5), '-3.5h');

    assert.equal(formatClockTime(0, 5, true), '00:05');
    assert.equal(formatClockTime(14, 30, true), '14:30');
    assert.equal(formatClockTime(0, 5, false), '12:05 AM');
    assert.equal(formatClockTime(12, 0, false), '12:00 PM');
    assert.equal(formatClockTime(14, 30, false), '2:30 PM');

    assert.equal(formatHourTick(0, true), '00');
    assert.equal(formatHourTick(0, false), '12a');
    assert.equal(formatHourTick(12, false), '12p');
    assert.equal(formatHourTick(15, false), '3p');

    assert.equal(formatDayOffsetBadge(0), '');
    assert.equal(formatDayOffsetBadge(1), '+1d');
    assert.equal(formatDayOffsetBadge(-1), '-1d');
  });
});

describe('world-clock-meeting-planner: overlap scoring & worked example', () => {
  it('classifies local minutes into core, flex, and off bands', () => {
    const work = makeWorkHoursConfig(9, 17);
    assert.equal(classifyLocalMinute(9 * 60, work), 'core');
    assert.equal(classifyLocalMinute(16 * 60 + 59, work), 'core');
    assert.equal(classifyLocalMinute(7 * 60, work), 'flex');
    assert.equal(classifyLocalMinute(17 * 60, work), 'flex');
    assert.equal(classifyLocalMinute(20 * 60 + 59, work), 'flex');
    assert.equal(classifyLocalMinute(21 * 60, work), 'off');
    assert.equal(classifyLocalMinute(6 * 60 + 59, work), 'off');
  });

  it('verifies the worked example: SF, NY, London, HCMC on 2026-06-15 at 14:00 UTC (60m)', () => {
    const res = evaluateMeetingSlot(
      '2026-06-15',
      840, // 14:00 UTC
      60,
      DEFAULT_ZONE_IDS,
      'America/Los_Angeles',
      makeWorkHoursConfig(9, 17),
    );
    if (!res.ok) assert.fail(res.error);
    const slot = res.value;
    assert.equal(slot.coreCount, 2);
    assert.equal(slot.flexCount, 1);
    assert.equal(slot.offCount, 1);
    assert.equal(slot.score, 64); // (55 flex + 100 core + 100 core + 0 off) / 4 = 63.75 -> 64

    const defaultStats = computeOverlapStats(
      '2026-06-15',
      60,
      DEFAULT_ZONE_IDS,
      'America/Los_Angeles',
      makeWorkHoursConfig(9, 17),
    );
    if (!defaultStats.ok) assert.fail(defaultStats.error);
    assert.equal(defaultStats.value.coreAllHours, 0);
    assert.equal(defaultStats.value.awakeAllHours, 0);

    const [sf, ny, lon, hcmc] = slot.zones;
    assert.equal(sf?.startLocal.hour, 7);
    assert.equal(sf?.endLocal.hour, 8);
    assert.equal(sf?.band, 'flex');

    assert.equal(ny?.startLocal.hour, 10);
    assert.equal(ny?.endLocal.hour, 11);
    assert.equal(ny?.band, 'core');

    assert.equal(lon?.startLocal.hour, 15);
    assert.equal(lon?.endLocal.hour, 16);
    assert.equal(lon?.band, 'core');

    assert.equal(hcmc?.startLocal.hour, 21);
    assert.equal(hcmc?.endLocal.hour, 22);
    assert.equal(hcmc?.band, 'off');
  });

  it('computes overlap stats and finds 100% core overlap for NY + London', () => {
    const statsRes = computeOverlapStats(
      '2026-06-15',
      60,
      ['America/New_York', 'Europe/London'],
      'America/New_York',
      makeWorkHoursConfig(9, 17),
    );
    if (!statsRes.ok) assert.fail(statsRes.error);
    // NY (UTC-4) 09:00-12:00 = London (UTC+1) 14:00-17:00 => 3 core hours
    assert.equal(statsRes.value.coreAllHours, 3);
    assert.equal(statsRes.value.bestCoreCount, 2);
    assert.equal(statsRes.value.bestScore, 100);

    const bestRes = findBestWindows(
      '2026-06-15',
      60,
      ['America/New_York', 'Europe/London'],
      'America/New_York',
      makeWorkHoursConfig(9, 17),
      30,
      5,
    );
    if (!bestRes.ok) assert.fail(bestRes.error);
    assert.ok(bestRes.value.length >= 3);
    assert.equal(bestRes.value[0]?.coreCount, 2);
    assert.equal(bestRes.value[0]?.score, 100);
  });

  it('rejects invalid inputs cleanly via discriminated union errors', () => {
    const badDate = evaluateMeetingSlot('2026-99-99', 600, 60, ['UTC'], 'UTC');
    assert.equal(badDate.ok, false);
    if (!badDate.ok) assert.equal(badDate.error, 'INVALID_DATE');

    const badTime = evaluateMeetingSlot(DEFAULT_DATE, 1440, 60, ['UTC'], 'UTC');
    assert.equal(badTime.ok, false);
    if (!badTime.ok) assert.equal(badTime.error, 'INVALID_TIME');

    const badDur = evaluateMeetingSlot(DEFAULT_DATE, 600, 5, ['UTC'], 'UTC');
    assert.equal(badDur.ok, false);
    if (!badDur.ok) assert.equal(badDur.error, 'INVALID_DURATION');

    const empty = evaluateMeetingSlot(DEFAULT_DATE, 600, 60, [], 'UTC');
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'EMPTY_ZONES');

    const tooMany = evaluateMeetingSlot(
      DEFAULT_DATE,
      600,
      60,
      CURATED_CITIES.slice(0, MAX_ZONES + 1).map((c) => c.id),
      'UTC',
    );
    assert.equal(tooMany.ok, false);
    if (!tooMany.ok) assert.equal(tooMany.error, 'TOO_MANY_ZONES');

    const badZone = evaluateMeetingSlot(DEFAULT_DATE, 600, 60, ['Invalid/Zone'], 'Invalid/Zone');
    assert.equal(badZone.ok, false);
    if (!badZone.ok) assert.equal(badZone.error, 'INVALID_ZONE');

    const badWork = validateWorkHours({ coreStart: 17, coreEnd: 9, flexStart: 7, flexEnd: 21 });
    assert.equal(badWork.ok, false);
    if (!badWork.ok) assert.equal(badWork.error, 'INVALID_WORK_HOURS');
  });
});

describe('world-clock-meeting-planner: grid, URL share, reorder, and exports', () => {
  it('builds a 24-hour heatmap grid aligned to UTC with meeting span highlighted', () => {
    const res = buildDayGrid(
      '2026-06-15',
      DEFAULT_ZONE_IDS,
      'America/Los_Angeles',
      870, // 14:30 UTC
      60, // 14:30 - 15:30 UTC spans columns 14 and 15
      makeWorkHoursConfig(9, 17),
    );
    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.length, 4);
    const sfRow = res.value[0];
    assert.ok(sfRow);
    assert.equal(sfRow.isHome, true);
    assert.equal(sfRow.cells.length, 24);
    assert.equal(sfRow.cells[14]?.isSelectedHour, true);
    assert.equal(sfRow.cells[14]?.isInMeetingSpan, true);
    assert.equal(sfRow.cells[15]?.isInMeetingSpan, true);
    assert.equal(sfRow.cells[16]?.isInMeetingSpan, false);
  });

  it('round-trips shareable URL query strings and safely handles malformed inputs', () => {
    const state = {
      zones: ['Europe/London', 'Asia/Tokyo', 'America/New_York'],
      homeZone: 'Asia/Tokyo',
      date: '2026-11-02',
      utcMin: 780,
      durationMin: 90,
      coreStart: 8,
      coreEnd: 18,
      use24Hour: false,
      title: 'Q4 Launch Sync',
    };
    const qs = encodeShareQuery(state);
    const decoded = decodeShareQuery('?' + qs);
    assert.deepEqual(decoded, state);

    const fallback = decodeShareQuery(
      '?zones=Bad/Zone,UTC,UTC&date=2026-02-30&utcMin=9999&dur=13&ws=20&we=5',
    );
    assert.deepEqual(fallback.zones, ['UTC']);
    assert.equal(fallback.homeZone, 'UTC');
    assert.equal(fallback.date, DEFAULT_DATE);
    assert.equal(fallback.utcMin, 840);
    assert.equal(fallback.durationMin, 60);
    assert.equal(fallback.coreStart, 9);
    assert.equal(fallback.coreEnd, 17);
  });

  it('reorders zones safely without mutating input', () => {
    const start: string[] = ['A', 'B', 'C'];
    const moved = reorderZones(start, 2, 0);
    assert.deepEqual(moved, ['C', 'A', 'B']);
    assert.deepEqual(start, ['A', 'B', 'C']);
    assert.deepEqual(reorderZones(start, -1, 2), ['A', 'B', 'C']);
  });

  it('formats human-readable schedule text and RFC 5545 .ics events', () => {
    const res = evaluateMeetingSlot(
      '2026-06-15',
      840,
      60,
      ['America/New_York', 'Europe/London'],
      'America/New_York',
    );
    if (!res.ok) assert.fail(res.error);
    const text = formatScheduleText(res.value, {
      title: 'Design Review',
      dateStr: '2026-06-15',
      use24Hour: true,
      labels: {
        defaultTitle: 'Team Meeting',
        utcLabel: 'UTC',
        durationSuffix: 'min',
        scoreLabel: 'Overlap',
        dstTag: 'DST',
      },
    });
    assert.ok(text.includes('Design Review'));
    assert.ok(text.includes('14:00 – 15:00 UTC'));
    assert.ok(text.includes('New York'));
    assert.ok(text.includes('London'));
    assert.ok(text.includes('[DST]'));

    const ics = generateIcsEvent(res.value, {
      title: 'Design, Review; Q2',
      use24Hour: true,
      defaultTitle: 'Team Meeting',
      descriptionLines: ['Line 1', 'Line 2'],
    });
    assert.ok(ics.includes('BEGIN:VCALENDAR\r\n'));
    assert.ok(ics.includes('BEGIN:VEVENT\r\n'));
    assert.ok(ics.includes('DTSTART:20260615T140000Z\r\n'));
    assert.ok(ics.includes('DTEND:20260615T150000Z\r\n'));
    assert.ok(ics.includes('SUMMARY:Design\\, Review\\; Q2\r\n'));
    assert.ok(ics.includes('DESCRIPTION:Line 1\\nLine 2\r\n'));
    assert.ok(ics.includes('END:VCALENDAR\r\n'));
  });
});
