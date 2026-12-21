import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildExportFilename,
  buildMonthCalendars,
  computeAutoOffsets,
  computeShiftDurationHours,
  escapeCsvCell,
  escapeIcsText,
  foldIcsLine,
  formatPatternCode,
  generateCsv,
  generateIcs,
  generatePrintableSummary,
  generateSchedule,
  getPattern,
  parseIsoDate,
  ROTATION_PATTERNS,
  validateCustomPattern,
} from '../src/apps/shift-work-schedule-generator/shift.ts';

const EN_LABELS = { day: 'Day', evening: 'Evening', night: 'Night', off: 'Off' };
const EN_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

test('all 8 rotation patterns are defined with valid sequences', () => {
  assert.equal(ROTATION_PATTERNS.length, 8);
  assert.equal(getPattern('panama-223').sequence.length, 14);
  assert.equal(getPattern('four-on-four-off').sequence.length, 8);
  assert.equal(getPattern('dupont-28').sequence.length, 28);
  assert.equal(getPattern('continental-222').sequence.length, 8);
  assert.equal(getPattern('fire-24-48').sequence.length, 3);
  assert.equal(getPattern('pitman-nights').sequence.length, 14);
  assert.equal(getPattern('alternating-52-43').sequence.length, 14);
  assert.equal(getPattern('custom').sequence.length, 6);
  assert.equal(formatPatternCode(getPattern('panama-223').sequence), 'DD-OO-DDD-OO-DD-OOO');
  assert.equal(formatPatternCode(getPattern('continental-222').sequence), 'DD-EE-NN-OO');
  assert.equal(formatPatternCode(getPattern('fire-24-48').sequence), 'N-OO');
});

test('shift duration handles daytime, overnight, and 24-hour duty shifts', () => {
  assert.equal(computeShiftDurationHours('07:00', '19:00'), 12);
  assert.equal(computeShiftDurationHours('19:00', '07:00'), 12);
  assert.equal(computeShiftDurationHours('06:00', '14:00'), 8);
  assert.equal(computeShiftDurationHours('22:00', '06:00'), 8);
  assert.equal(computeShiftDurationHours('07:00', '17:00'), 10);
  assert.equal(computeShiftDurationHours('07:00', '07:00'), 24);
  assert.equal(computeShiftDurationHours('07:30', '16:00'), 8.5);
  assert.equal(computeShiftDurationHours('bad', '16:00'), 0);
});

test('date parsing enforces strict YYYY-MM-DD and year bounds', () => {
  assert.deepEqual(parseIsoDate('2026-01-01'), { year: 2026, month: 1, day: 1 });
  assert.deepEqual(parseIsoDate('2024-02-29'), { year: 2024, month: 2, day: 29 });
  assert.equal(parseIsoDate('2026-02-29'), null);
  assert.equal(parseIsoDate('2026-02-30'), null);
  assert.equal(parseIsoDate('2026-13-01'), null);
  assert.equal(parseIsoDate('1969-12-31'), null);
  assert.equal(parseIsoDate('2101-01-01'), null);
  assert.equal(parseIsoDate('2026/01/01'), null);
});

test('DuPont 4-week with 4 crews delivers 100% 24/7 Day+Night coverage and exact worked example', () => {
  const pattern = getPattern('dupont-28');
  const schedule = generateSchedule({
    patternId: 'dupont-28',
    startDate: '2026-01-01',
    months: 1,
    crewCount: 4,
    shiftTimes: pattern.defaultTimes,
  });

  assert.ok(schedule !== null);
  assert.equal(schedule.days.length, 31);
  assert.equal(schedule.startDate, '2026-01-01');
  assert.equal(schedule.endDate, '2026-01-31');
  assert.equal(schedule.cycleLength, 28);
  assert.deepEqual(computeAutoOffsets(28, 4), [0, 7, 14, 21]);

  // Every single day of Jan 2026 has exactly 1 Day crew + 1 Night crew = 0 coverage gaps!
  assert.equal(schedule.coverage.coveredDays, 31);
  assert.equal(schedule.coverage.gapDays, 0);
  assert.equal(schedule.coverage.firstGapDate, null);
  assert.equal(schedule.coverage.coverageFraction, 1);
  for (const d of schedule.days) {
    assert.equal(d.dayCount, 1);
    assert.equal(d.nightCount, 1);
    assert.equal(d.activeCrews, 2);
  }

  // Crew A starts Jan 1 at index 0 (4N 3O 3D 1O 3N 3O 4D 7O + Jan 29-31 = NNN)
  const crewA = schedule.crewStats[0];
  assert.equal(crewA.dayShifts, 7);
  assert.equal(crewA.nightShifts, 10);
  assert.equal(crewA.eveningShifts, 0);
  assert.equal(crewA.workDays, 17);
  assert.equal(crewA.offDays, 14);
  assert.equal(crewA.totalHours, 204);
  assert.equal(crewA.longestWorkStretch, 4);
  assert.equal(crewA.longestRestBlock, 7);
  // Check exact weekend shifts and avgHoursPerWeek for worked example
  assert.equal(crewA.avgHoursPerWeek, 46.06);
  // Jan 2026 weekends: 3(Sat),4(Sun), 10(Sat),11(Sun), 17(Sat),18(Sun), 24(Sat),25(Sun), 31(Sat)
  // Day indices (0-based): 2(N),3(N), 9(D),10(O), 16(O),17(D), 23(O),24(O), 30(N) -> 5 weekend shifts
  assert.equal(crewA.weekendShifts, 5);

  // Over an exact 28-day cycle (Feb 1-28, 2026), every crew averages EXACTLY 42.0 h/wk!
  const feb = generateSchedule({
    patternId: 'dupont-28',
    startDate: '2026-02-01',
    months: 1,
    crewCount: 4,
    shiftTimes: pattern.defaultTimes,
  });
  assert.ok(feb !== null);
  assert.equal(feb.days.length, 28);
  for (const stat of feb.crewStats) {
    assert.equal(stat.dayShifts, 7);
    assert.equal(stat.nightShifts, 7);
    assert.equal(stat.offDays, 14);
    assert.equal(stat.totalHours, 168);
    assert.equal(stat.avgHoursPerWeek, 42);
    assert.equal(stat.overtimeHours, 8);
    assert.equal(stat.longestWorkStretch, 4);
    assert.equal(stat.longestRestBlock, 7);
  }
});

test('Continental 2-2-2 (8h) with 4 crews covers D+E+N every day at 42 h/wk', () => {
  const pattern = getPattern('continental-222');
  const schedule = generateSchedule({
    patternId: 'continental-222',
    startDate: '2026-01-01',
    months: 2,
    crewCount: 4,
    shiftTimes: pattern.defaultTimes,
  });
  assert.ok(schedule !== null);
  assert.equal(schedule.coverage.gapDays, 0);
  assert.deepEqual(schedule.coverage.requiredShifts, ['D', 'E', 'N']);
  for (const d of schedule.days) {
    assert.equal(d.dayCount, 1);
    assert.equal(d.eveningCount, 1);
    assert.equal(d.nightCount, 1);
  }
});

test('Fire/EMS 24/48 with 3 crews gives 100% coverage and 56 h/wk average', () => {
  const pattern = getPattern('fire-24-48');
  const schedule = generateSchedule({
    patternId: 'fire-24-48',
    startDate: '2026-03-01',
    months: 3, // Mar(31)+Apr(30)+May(31)=92 days, wait check Mar 1..May 31
    crewCount: 3,
    shiftTimes: pattern.defaultTimes,
  });
  assert.ok(schedule !== null);
  assert.equal(schedule.shiftDurations.N, 24);
  assert.equal(schedule.coverage.gapDays, 0);
  assert.deepEqual(computeAutoOffsets(3, 3), [0, 1, 2]);

  // 92 days (indices 0..91): Crew A (off 0) -> 0,3..90 = 31 shifts; Crew B (off 1) -> 2,5..89 = 30; Crew C (off 2) -> 1,4..91 = 31
  assert.equal(schedule.days.length, 92);
  assert.equal(schedule.crewStats[0].nightShifts, 31);
  assert.equal(schedule.crewStats[0].totalHours, 744);
  assert.equal(schedule.crewStats[1].nightShifts, 30);
  assert.equal(schedule.crewStats[1].totalHours, 720);
  assert.equal(schedule.crewStats[2].nightShifts, 31);
  assert.equal(schedule.crewStats[2].totalHours, 744);
  // Over 90 days (e.g. Apr-Jun 2026: 30+31+30 = 91, wait Feb-Apr 2026: 28+31+30 = 89; Jun 1 + 3m = 92; Jan 1 + 1m = 31; Sep+Oct+Nov = 91; 2026-01-01 + 3m = 31+28+31 = 90 days!)
  const q1 = generateSchedule({
    patternId: 'fire-24-48',
    startDate: '2026-01-01',
    months: 3,
    crewCount: 3,
    shiftTimes: pattern.defaultTimes,
  });
  assert.ok(q1 !== null);
  assert.equal(q1.days.length, 90);
  for (const s of q1.crewStats) {
    assert.equal(s.nightShifts, 30);
    assert.equal(s.totalHours, 720);
    assert.equal(s.avgHoursPerWeek, 56);
  }
});

test('coverage gap detection flags missing shifts when only 1 crew works Panama 2-2-3', () => {
  const pattern = getPattern('panama-223');
  const oneCrew = generateSchedule({
    patternId: 'panama-223',
    startDate: '2026-01-01',
    months: 1,
    crewCount: 1,
    shiftTimes: pattern.defaultTimes,
  });
  assert.ok(oneCrew !== null);
  assert.ok(oneCrew.coverage.gapDays > 0);
  assert.equal(oneCrew.coverage.firstGapDate, '2026-01-03'); // DD-O...

  const twoCrews = generateSchedule({
    patternId: 'panama-223',
    startDate: '2026-01-01',
    months: 1,
    crewCount: 2,
    shiftTimes: pattern.defaultTimes,
  });
  assert.ok(twoCrews !== null);
  assert.equal(twoCrews.coverage.gapDays, 0);
});

test('custom pattern validation accepts D/E/N/O and rejects invalid/empty/overlong input', () => {
  assert.equal(validateCustomPattern('dd-ee-nn-oo').valid, true);
  assert.deepEqual(validateCustomPattern('d e / n , o').tokens, ['D', 'E', 'N', 'O']);
  assert.equal(validateCustomPattern('').error, 'empty');
  assert.equal(validateCustomPattern('---').error, 'empty');
  assert.equal(validateCustomPattern('DDXOO').error, 'invalidChars');
  assert.equal(validateCustomPattern('D'.repeat(57)).error, 'tooLong');
  assert.equal(validateCustomPattern('D'.repeat(56)).valid, true);
});

test('month calendar grid builds aligned Monday-start weeks', () => {
  const pattern = getPattern('dupont-28');
  const schedule = generateSchedule({
    patternId: 'dupont-28',
    startDate: '2026-01-01',
    months: 2,
    crewCount: 2,
    shiftTimes: pattern.defaultTimes,
  });
  assert.ok(schedule !== null);
  const grids = buildMonthCalendars(schedule.days, 1);
  assert.equal(grids.length, 2);
  // Jan 1, 2026 is Thursday -> Mon, Tue, Wed are 3 leading blanks
  assert.equal(grids[0].year, 2026);
  assert.equal(grids[0].month, 1);
  assert.equal(grids[0].weeks[0][0].day, null);
  assert.equal(grids[0].weeks[0][2].day, null);
  assert.equal(grids[0].weeks[0][3].day, 1);
  assert.equal(grids[0].weeks[0][3].scheduleDay?.isoDate, '2026-01-01');
  assert.equal(grids[1].month, 2);
});

test('ICS generator emits RFC 5545 CRLF, 75-octet folding, overnight DTEND, and escapes text', () => {
  const pattern = getPattern('fire-24-48');
  const schedule = generateSchedule({
    patternId: 'fire-24-48',
    startDate: '2026-01-01',
    months: 1,
    crewCount: 1,
    crewLabels: ['Station 1, Alpha; Team\\B'],
    shiftTimes: pattern.defaultTimes,
  });
  assert.ok(schedule !== null);
  const ics = generateIcs(schedule, {
    crewId: 'A',
    patternName: '24/48 Fire / EMS, Alpha; Test',
    shiftLabels: EN_LABELS,
  });

  // CRLF exclusively (no bare LF)
  assert.ok(ics.endsWith('\r\n'));
  const withoutCrlf = ics.replaceAll('\r\n', '');
  assert.equal(withoutCrlf.includes('\n'), false);
  assert.equal(withoutCrlf.includes('\r'), false);

  // Every unfolded-split physical line <= 75 UTF-8 octets
  const physicalLines = ics.split('\r\n');
  for (const line of physicalLines) {
    assert.ok(
      Buffer.byteLength(line, 'utf8') <= 75,
      `Line exceeds 75 octets (${Buffer.byteLength(line, 'utf8')}): ${line}`,
    );
  }

  // First 24h shift on 2026-01-01 07:00 ends 2026-01-02 07:00
  assert.ok(ics.includes('DTSTART:20260101T070000\r\n'));
  assert.ok(ics.includes('DTEND:20260102T070000\r\n'));
  assert.equal(escapeIcsText('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne');

  // UTF-8 multi-byte folding never corrupts Vietnamese characters
  const viLong = 'SUMMARY:' + 'Ca trực đêm đội sản xuất '.repeat(8);
  const folded = foldIcsLine(viLong, 75);
  for (const seg of folded.split('\r\n')) {
    assert.ok(Buffer.byteLength(seg, 'utf8') <= 75);
  }
  assert.equal(folded.replaceAll('\r\n ', ''), viLong);
});

test('CSV export neutralizes spreadsheet formula injection and formats cleanly', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeCsvCell('-1+2'), "'-1+2");
  assert.equal(escapeCsvCell('@evil'), "'@evil");
  assert.equal(escapeCsvCell('Team, "A"'), '"Team, ""A"""');

  const pattern = getPattern('panama-223');
  const schedule = generateSchedule({
    patternId: 'panama-223',
    startDate: '2026-01-01',
    months: 1,
    crewCount: 1,
    crewLabels: ['=HYPERLINK("bad")'],
    shiftTimes: pattern.defaultTimes,
  });
  assert.ok(schedule !== null);
  const csv = generateCsv(schedule, {
    crewId: 'A',
    shiftLabels: EN_LABELS,
    weekdayNames: EN_WEEKDAYS,
    yesLabel: 'Yes',
    noLabel: 'No',
  });
  const lines = csv.trim().split('\r\n');
  assert.equal(lines.length, 32); // header + 31 days
  assert.ok(lines[1].includes(`"'=HYPERLINK(""bad"")"`));

  const summary = generatePrintableSummary(schedule, {
    patternName: '2-2-3 Panama (12h)',
    shiftLabels: EN_LABELS,
    headers: {
      pattern: 'Pattern',
      range: 'Range',
      cycle: 'Cycle',
      coverage: 'Coverage',
      crew: 'Crew',
      hours: 'Hours',
      avgWeek: 'Avg/wk',
      weekend: 'Weekend',
      nights: 'Nights',
      streak: 'Max stretch',
      rest: 'Max rest',
      daysUnit: 'days',
    },
  });
  assert.ok(summary.includes('2-2-3 Panama (12h)'));
  assert.equal(
    buildExportFilename('dupont-28', 'ALL', '2026-01-01', 'ics'),
    'shift-schedule-dupont-28-all-crews-2026-01-01.ics',
  );
  assert.equal(
    buildExportFilename('panama-223', 'A', '2026-01-01', 'csv'),
    'shift-schedule-panama-223-crew-a-2026-01-01.csv',
  );
});

test('generateSchedule rejects out-of-bounds inputs safely', () => {
  const pattern = getPattern('panama-223');
  assert.equal(
    generateSchedule({
      patternId: 'panama-223',
      startDate: 'invalid',
      months: 1,
      crewCount: 2,
      shiftTimes: pattern.defaultTimes,
    }),
    null,
  );
  assert.equal(
    generateSchedule({
      patternId: 'panama-223',
      startDate: '2026-01-01',
      months: 13,
      crewCount: 2,
      shiftTimes: pattern.defaultTimes,
    }),
    null,
  );
  assert.equal(
    generateSchedule({
      patternId: 'panama-223',
      startDate: '2026-01-01',
      months: 1,
      crewCount: 5,
      shiftTimes: pattern.defaultTimes,
    }),
    null,
  );
  assert.equal(
    generateSchedule({
      patternId: 'custom',
      customSequence: [],
      startDate: '2026-01-01',
      months: 1,
      crewCount: 2,
      shiftTimes: pattern.defaultTimes,
    }),
    null,
  );
  assert.equal(
    generateSchedule({
      patternId: 'panama-223',
      startDate: '2026-01-01',
      months: 1,
      crewCount: 2,
      shiftTimes: {
        D: { start: '25:00', end: '19:00' },
        E: { start: '15:00', end: '23:00' },
        N: { start: '19:00', end: '07:00' },
      },
    }),
    null,
  );
});
