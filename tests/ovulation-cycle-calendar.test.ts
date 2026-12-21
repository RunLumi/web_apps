import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addDaysIso,
  analyzeCycleHistory,
  buildCalendarMonth,
  buildIcsCalendar,
  buildMultiMonthCalendar,
  buildTextSummary,
  buildWheelGeometry,
  classifyDate,
  DEFAULT_INPUT,
  diffDaysIso,
  parseIsoDateUtc,
  projectCycles,
  shiftYearMonth,
  validateCycleInput,
  type IcsLabels,
} from '../src/apps/ovulation-cycle-calendar/cycle.ts';

const ICS_LABELS: IcsLabels = {
  calendarName: 'Cycle Calendar (Estimates)',
  discreetCalendarName: 'Personal Schedule',
  periodTitle: 'Estimated Period',
  periodDesc: 'Estimated menstrual window. Not for contraception or diagnosis.',
  fertileTitle: 'Estimated Fertile Window',
  fertileDesc: 'Estimated fertile window. Not for contraception or diagnosis.',
  ovulationTitle: 'Estimated Peak Ovulation',
  ovulationDesc: 'Estimated peak ovulation day. Not for contraception or diagnosis.',
  pmsTitle: 'Estimated PMS Window',
  pmsDesc: 'Late luteal / pre-period window estimate.',
  discreetPeriodTitle: 'Personal check-in A',
  discreetFertileTitle: 'Personal window B',
  discreetOvulationTitle: 'Mid-cycle note',
  discreetPmsTitle: 'Personal check-in C',
  discreetDesc: 'Private calendar reminder generated locally.',
};

test('strict UTC date parsing accepts leap day 2024-02-29 and rejects impossible dates', () => {
  assert.notEqual(parseIsoDateUtc('2024-02-29'), null);
  assert.equal(parseIsoDateUtc('2026-02-29'), null);
  assert.equal(parseIsoDateUtc('2026-02-30'), null);
  assert.equal(parseIsoDateUtc('2026-13-01'), null);
  assert.equal(parseIsoDateUtc('2026-00-10'), null);
  assert.equal(parseIsoDateUtc('not-a-date'), null);
  assert.equal(parseIsoDateUtc('2026-12-1'), null);
});

test('UTC date arithmetic is exact across DST boundaries and year rollover', () => {
  // US spring forward (2026-03-08) and fall back (2026-11-01)
  assert.equal(diffDaysIso('2026-03-07', '2026-03-09'), 2);
  assert.equal(addDaysIso('2026-03-07', 2), '2026-03-09');
  assert.equal(diffDaysIso('2026-10-31', '2026-11-02'), 2);
  assert.equal(addDaysIso('2026-10-31', 2), '2026-11-02');
  // Year rollover
  assert.equal(addDaysIso('2026-12-29', 4), '2027-01-02');
  assert.equal(diffDaysIso('2026-12-29', '2027-01-26'), 28);
});

test('validateCycleInput enforces bounds and period-ovulation overlap check', () => {
  assert.deepEqual(validateCycleInput(DEFAULT_INPUT), []);
  assert.ok(validateCycleInput({ ...DEFAULT_INPUT, lastPeriodStart: '2026-02-30' }).includes('errInvalidStartDate'));
  assert.ok(validateCycleInput({ ...DEFAULT_INPUT, cycleLength: 20 }).includes('errCycleLength'));
  assert.ok(validateCycleInput({ ...DEFAULT_INPUT, cycleLength: 46 }).includes('errCycleLength'));
  assert.ok(validateCycleInput({ ...DEFAULT_INPUT, periodDuration: 1 }).includes('errPeriodDuration'));
  assert.ok(validateCycleInput({ ...DEFAULT_INPUT, periodDuration: 11 }).includes('errPeriodDuration'));
  assert.ok(validateCycleInput({ ...DEFAULT_INPUT, lutealLength: 9 }).includes('errLutealLength'));
  assert.ok(validateCycleInput({ ...DEFAULT_INPUT, lutealLength: 17 }).includes('errLutealLength'));
  // Cycle 21, luteal 16 => ovulationDay = 6. Period 6 overlaps ovulation!
  assert.deepEqual(
    validateCycleInput({ lastPeriodStart: '2026-12-01', cycleLength: 21, periodDuration: 6, lutealLength: 16 }),
    ['errPeriodExceedsOvulation'],
  );
  // Period 5 ends before Day 6 ovulation => valid!
  assert.deepEqual(
    validateCycleInput({ lastPeriodStart: '2026-12-01', cycleLength: 21, periodDuration: 5, lutealLength: 16 }),
    [],
  );
});

test('worked example default projection matches Cycle 1 and Cycle 2 exact dates', () => {
  const cycles = projectCycles(DEFAULT_INPUT, 6);
  assert.equal(cycles.length, 6);

  const c1 = cycles[0];
  assert.equal(c1.periodStart, '2026-12-01');
  assert.equal(c1.periodEnd, '2026-12-05');
  assert.equal(c1.nextPeriodStart, '2026-12-29');
  assert.equal(c1.ovulationDate, '2026-12-15');
  assert.equal(c1.ovulationDay, 15);
  assert.equal(c1.fertileStart, '2026-12-10');
  assert.equal(c1.fertileEnd, '2026-12-16');
  assert.equal(c1.pmsStart, '2026-12-24');
  assert.equal(c1.pmsEnd, '2026-12-28');

  const c2 = cycles[1];
  assert.equal(c2.periodStart, '2026-12-29');
  assert.equal(c2.periodEnd, '2027-01-02');
  assert.equal(c2.ovulationDate, '2027-01-12');
  assert.equal(c2.fertileStart, '2027-01-07');
  assert.equal(c2.fertileEnd, '2027-01-13');
  assert.equal(c2.nextPeriodStart, '2027-01-26');
});

test('luteal phase length accurately anchors ovulation to next period start', () => {
  const longCycle = projectCycles(
    { lastPeriodStart: '2026-12-01', cycleLength: 35, periodDuration: 5, lutealLength: 12 },
    1,
  )[0];
  assert.equal(longCycle.nextPeriodStart, '2027-01-05');
  assert.equal(diffDaysIso(longCycle.ovulationDate, longCycle.nextPeriodStart), 12);
  assert.equal(longCycle.ovulationDay, 24);
  assert.equal(longCycle.ovulationDate, '2026-12-24');
});

test('classifyDate identifies phases cleanly and returns null prior to start date', () => {
  assert.equal(classifyDate('2026-11-30', DEFAULT_INPUT).phase, null);
  assert.equal(classifyDate('2026-12-01', DEFAULT_INPUT).phase, 'menstrual');
  assert.equal(classifyDate('2026-12-01', DEFAULT_INPUT).isPeriodStart, true);
  assert.equal(classifyDate('2026-12-07', DEFAULT_INPUT).phase, 'follicular');
  assert.equal(classifyDate('2026-12-10', DEFAULT_INPUT).phase, 'fertile');
  assert.equal(classifyDate('2026-12-15', DEFAULT_INPUT).phase, 'ovulation');
  assert.equal(classifyDate('2026-12-15', DEFAULT_INPUT).isOvulationPeak, true);
  assert.equal(classifyDate('2026-12-16', DEFAULT_INPUT).phase, 'fertile');
  assert.equal(classifyDate('2026-12-20', DEFAULT_INPUT).phase, 'luteal');
  assert.equal(classifyDate('2026-12-24', DEFAULT_INPUT).phase, 'pms');
  assert.equal(classifyDate('2026-12-29', DEFAULT_INPUT).cycleNumber, 2);
  assert.equal(classifyDate('2026-12-29', DEFAULT_INPUT).cycleDay, 1);
});

test('analyzeCycleHistory matches exact worked example stats (Regular)', () => {
  const res = analyzeCycleHistory('2026-09-07\n2026-10-06\n2026-11-03\n2026-12-01');
  assert.deepEqual(res.validIntervals, [29, 28, 28]);
  assert.equal(res.averageExact, 28.3);
  assert.equal(res.averageRounded, 28);
  assert.equal(res.minDays, 28);
  assert.equal(res.maxDays, 29);
  assert.equal(res.rangeDays, 1);
  assert.equal(res.stdDev, 0.47);
  assert.equal(res.regularity, 'regular');
  assert.equal(res.latestDate, '2026-12-01');
});

test('analyzeCycleHistory detects Variable cycles, ignores bad tokens/gaps, and caps at 12 dates', () => {
  const variable = analyzeCycleHistory('2026-01-01, 2026-01-24, 2026-02-28, bad-token, 2026-03-28');
  assert.deepEqual(variable.invalidEntries, ['bad-token']);
  assert.deepEqual(variable.validIntervals, [23, 35, 28]);
  assert.equal(variable.regularity, 'variable');

  const gapped = analyzeCycleHistory(['2026-01-01', '2026-01-10', '2026-02-07', '2026-06-01']);
  assert.deepEqual(gapped.ignoredIntervals, [9, 114]);
  assert.deepEqual(gapped.validIntervals, [28]);

  const many: string[] = [];
  for (let i = 0; i < 15; i++) {
    many.push(addDaysIso('2025-01-01', i * 28));
  }
  const capped = analyzeCycleHistory(many);
  assert.equal(capped.sortedDates.length, 12);
  assert.equal(capped.truncatedCount, 3);
  assert.equal(capped.averageRounded, 28);
});

test('calendar month builder creates valid multi-month grids across year boundary', () => {
  assert.deepEqual(shiftYearMonth(2026, 11, 1), { year: 2027, month: 0 });
  assert.deepEqual(shiftYearMonth(2027, 0, -1), { year: 2026, month: 11 });

  const dec = buildCalendarMonth(2026, 11, DEFAULT_INPUT, '2026-12-15');
  assert.equal(dec.monthIso, '2026-12');
  const inMonth = dec.weeks.flat().filter((d) => d.inCurrentMonth);
  assert.equal(inMonth.length, 31);
  const todayCell = inMonth.find((d) => d.isToday);
  assert.equal(todayCell?.iso, '2026-12-15');
  assert.equal(todayCell?.isOvulationPeak, true);

  const three = buildMultiMonthCalendar(2026, 11, 3, DEFAULT_INPUT, null);
  assert.deepEqual(
    three.map((m) => m.monthIso),
    ['2026-12', '2027-01', '2027-02'],
  );
});

test('buildWheelGeometry produces finite arcs, ticks, and peak ovulation marker', () => {
  const geom = buildWheelGeometry(DEFAULT_INPUT, 15, 280);
  assert.equal(geom.ovulationDay, 15);
  assert.equal(geom.dayTicks.length, 28);
  assert.equal(geom.markerDay, 15);
  assert.equal(geom.markerPhase, 'ovulation');
  assert.ok(geom.segments.length >= 4);
  assert.ok(geom.pmsArc !== null);
  for (const seg of geom.segments) {
    assert.ok(!seg.path.includes('NaN'));
  }

  // Short cycle edge case (21d, 5d period, 16d luteal -> follicular length 0)
  const shortGeom = buildWheelGeometry(
    { lastPeriodStart: '2026-12-01', cycleLength: 21, periodDuration: 5, lutealLength: 16 },
    6,
    280,
  );
  assert.equal(shortGeom.ovulationDay, 6);
  assert.ok(shortGeom.segments.every((s) => !s.path.includes('NaN')));
});

test('buildIcsCalendar generates valid RFC 5545 output with discreet mode and UTF-8 safe folding', () => {
  const cycles = projectCycles(DEFAULT_INPUT, 2);
  const ics = buildIcsCalendar(cycles, ICS_LABELS, {
    discreet: false,
    dtStampIso: '2026-12-01',
  });

  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(ics.includes('VERSION:2.0\r\n'));
  assert.ok(!ics.includes('example.com'));
  // Period 2026-12-01..2026-12-05 -> exclusive DTEND 20261206
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20261201\r\n'));
  assert.ok(ics.includes('DTEND;VALUE=DATE:20261206\r\n'));
  // Unique UIDs
  const uids = [...ics.matchAll(/^UID:(.+)\r$/gm)].map((m) => m[1]);
  assert.equal(uids.length, 8); // 2 cycles * 4 events each
  assert.equal(new Set(uids).size, 8);

  // Discreet mode hides reproductive terms
  const discreetIcs = buildIcsCalendar(cycles, ICS_LABELS, {
    discreet: true,
    dtStampIso: '2026-12-01',
  });
  assert.ok(!/ovulation|fertile|period|pms|menstrual/i.test(
    discreetIcs
      .split('\r\n')
      .filter((l) => l.startsWith('SUMMARY:') || l.startsWith('DESCRIPTION:') || l.startsWith('X-WR-CALNAME:'))
      .join('\n'),
  ));
  assert.ok(discreetIcs.includes('SUMMARY:Personal check-in A\r\n'));

  // Vietnamese UTF-8 byte folding check (every physical line <= 75 bytes)
  const viIcs = buildIcsCalendar(cycles, {
    ...ICS_LABELS,
    periodDesc:
      'Cửa sổ hành kinh ước tính. Chỉ mang tính tham khảo cá nhân — không dùng để tránh thai hoặc chẩn đoán bệnh lý.',
  });
  const enc = new TextEncoder();
  for (const line of viIcs.split('\r\n')) {
    assert.ok(
      enc.encode(line).length <= 75,
      `Line exceeds 75 UTF-8 bytes (${enc.encode(line).length}): ${line}`,
    );
  }
});

test('buildTextSummary outputs expected dates and respects discreet wording', () => {
  const cycles = projectCycles(DEFAULT_INPUT, 2);
  const summary = buildTextSummary(cycles, {
    header: 'Schedule',
    cyclePrefix: 'Cycle',
    period: 'Period',
    fertile: 'Fertile',
    ovulation: 'Ovulation',
    pms: 'PMS',
    nextPeriod: 'Next',
    disclaimer: 'Estimates only.',
  });
  assert.ok(summary.includes('2026-12-01 -> 2026-12-05'));
  assert.ok(summary.includes('2026-12-15'));
  assert.ok(summary.includes('Estimates only.'));

  const discreet = buildTextSummary(
    cycles,
    {
      header: 'Personal',
      cyclePrefix: 'Block',
      period: 'Note A',
      fertile: 'Window B',
      ovulation: 'Mid',
      pms: 'Note C',
      nextPeriod: 'Next',
      disclaimer: 'Private.',
      discreetNote: 'Neutral labels active.',
    },
    true,
  );
  assert.ok(discreet.includes('Neutral labels active.'));
  assert.ok(!/ovulation|fertile|period/i.test(discreet));
});
