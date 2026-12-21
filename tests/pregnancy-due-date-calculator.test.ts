import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FETAL_GROWTH_DATA,
  addUtcDays,
  buildGrowthChart,
  buildTimelineChart,
  calculatePregnancy,
  diffUtcDays,
  generateMilestonesIcs,
  getFetalGrowthForWeek,
  getSeasonForDate,
  getTermWindow,
  getTrimester,
  getZodiacForDate,
  isValidCycleLength,
  parseIsoDateUtc,
  type MilestoneCalendarText,
  type MilestoneId,
} from '../src/apps/pregnancy-due-date-calculator/pregnancy.ts';

function sampleCalendarTexts(): MilestoneCalendarText {
  const ids: MilestoneId[] = [
    'conception',
    'implantation',
    'homeTest',
    'heartbeat',
    'nipt',
    'ntScan',
    'trimester2',
    'anatomyScan',
    'viability',
    'glucoseScreen',
    'tdap',
    'trimester3',
    'earlyTerm',
    'fullTerm',
    'edd',
  ];
  return Object.fromEntries(
    ids.map((id) => [
      id,
      {
        summary: `Milestone: ${id}, check; plan`,
        description: `Line 1\\path\nLine 2 for ${id}`,
      },
    ]),
  ) as MilestoneCalendarText;
}

describe('UTC date helpers', () => {
  it('validates real calendar dates including leap years', () => {
    assert.notEqual(parseIsoDateUtc('2024-02-29'), null);
    assert.equal(parseIsoDateUtc('2026-02-29'), null);
    assert.equal(parseIsoDateUtc('2026-13-01'), null);
    assert.equal(parseIsoDateUtc('2026-04-31'), null);
    assert.equal(parseIsoDateUtc('1899-12-31'), null);
    assert.equal(parseIsoDateUtc('2151-01-01'), null);
    assert.equal(parseIsoDateUtc('not-a-date'), null);
  });

  it('adds and diffs days without DST drift', () => {
    assert.equal(addUtcDays('2026-03-07', 2), '2026-03-09');
    assert.equal(addUtcDays('2024-02-28', 2), '2024-03-01');
    assert.equal(diffUtcDays('2025-12-24', '2026-09-30'), 280);
  });

  it('validates cycle length bounds', () => {
    assert.equal(isValidCycleLength(20), false);
    assert.equal(isValidCycleLength(21), true);
    assert.equal(isValidCycleLength(28), true);
    assert.equal(isValidCycleLength(40), true);
    assert.equal(isValidCycleLength(41), false);
    assert.equal(isValidCycleLength(28.5), false);
  });
});

describe('Worked example verification', () => {
  it('matches exact worked example for LMP 2025-12-22, 30-day cycle, ref 2026-04-15', () => {
    const res = calculatePregnancy({
      method: 'lmp',
      anchorDate: '2025-12-22',
      referenceDate: '2026-04-15',
      cycleLengthDays: 30,
    });
    assert.ok(res);
    assert.equal(res.cycleAdjustmentDays, 2);
    assert.equal(res.dueDate, '2026-09-30');
    assert.equal(res.effectiveLmpDate, '2025-12-24');
    assert.equal(res.conceptionDate, '2026-01-07');
    assert.equal(res.gestationalDays, 112);
    assert.equal(res.weeks, 16);
    assert.equal(res.days, 0);
    assert.equal(res.progressFraction, 0.4);
    assert.equal(res.daysRemaining, 168);
    assert.equal(res.trimester, 2);
    assert.equal(res.termWindow, 'early-gestation');
    assert.equal(res.zodiac, 'libra');
    assert.equal(res.season, 'autumn');
    assert.equal(res.growth.week, 16);
    assert.equal(res.growth.sizeId, 'avocado');
    assert.equal(res.milestones.length, 15);

    const byId = Object.fromEntries(res.milestones.map((m) => [m.id, m]));
    assert.equal(byId.trimester2.startDate, '2026-03-25');
    assert.equal(byId.trimester2.status, 'past');
    assert.equal(byId.anatomyScan.startDate, '2026-04-29');
    assert.equal(byId.anatomyScan.endDate, '2026-05-27');
    assert.equal(byId.anatomyScan.status, 'upcoming');
    assert.equal(byId.trimester3.startDate, '2026-07-08');
    assert.equal(byId.fullTerm.startDate, '2026-09-23');
    assert.equal(byId.edd.startDate, '2026-09-30');
  });
});

describe('All 4 clinical estimation methods', () => {
  it('produces identical due date across equivalent LMP, conception, IVF Day 3/5/6, and ultrasound inputs', () => {
    const ref = '2026-04-15';
    const expectedEdd = '2026-09-30';

    const lmp28 = calculatePregnancy({ method: 'lmp', anchorDate: '2025-12-24', referenceDate: ref, cycleLengthDays: 28 });
    const lmp21 = calculatePregnancy({ method: 'lmp', anchorDate: '2025-12-31', referenceDate: ref, cycleLengthDays: 21 });
    const lmp40 = calculatePregnancy({ method: 'lmp', anchorDate: '2025-12-12', referenceDate: ref, cycleLengthDays: 40 });
    const conception = calculatePregnancy({ method: 'conception', anchorDate: '2026-01-07', referenceDate: ref });
    const ivf3 = calculatePregnancy({ method: 'ivf', anchorDate: '2026-01-10', referenceDate: ref, ivfTransferDay: 3 });
    const ivf5 = calculatePregnancy({ method: 'ivf', anchorDate: '2026-01-12', referenceDate: ref, ivfTransferDay: 5 });
    const ivf6 = calculatePregnancy({ method: 'ivf', anchorDate: '2026-01-13', referenceDate: ref, ivfTransferDay: 6 });
    const us = calculatePregnancy({ method: 'ultrasound', anchorDate: expectedEdd, referenceDate: ref });

    for (const r of [lmp28, lmp21, lmp40, conception, ivf3, ivf5, ivf6, us]) {
      assert.ok(r);
      assert.equal(r.dueDate, expectedEdd);
      assert.equal(r.effectiveLmpDate, '2025-12-24');
      assert.equal(r.conceptionDate, '2026-01-07');
      assert.equal(r.gestationalDays, 112);
    }
  });

  it('returns null for invalid inputs', () => {
    assert.equal(
      calculatePregnancy({ method: 'lmp', anchorDate: '2026-02-29', referenceDate: '2026-04-15', cycleLengthDays: 28 }),
      null,
    );
    assert.equal(
      calculatePregnancy({ method: 'lmp', anchorDate: '2025-12-24', referenceDate: 'bad', cycleLengthDays: 28 }),
      null,
    );
    assert.equal(
      calculatePregnancy({ method: 'lmp', anchorDate: '2025-12-24', referenceDate: '2026-04-15', cycleLengthDays: 19 }),
      null,
    );
    assert.equal(
      calculatePregnancy({ method: 'lmp', anchorDate: '2025-12-24', referenceDate: '2026-04-15', cycleLengthDays: 42 }),
      null,
    );
    assert.equal(
      calculatePregnancy({ method: 'ivf', anchorDate: '2026-01-12', referenceDate: '2026-04-15', ivfTransferDay: 4 as 5 }),
      null,
    );
  });
});

describe('Trimester, term window, and milestone status boundaries', () => {
  it('classifies trimesters accurately', () => {
    assert.equal(getTrimester(0), 1);
    assert.equal(getTrimester(90), 1);
    assert.equal(getTrimester(91), 2);
    assert.equal(getTrimester(195), 2);
    assert.equal(getTrimester(196), 3);
    assert.equal(getTrimester(280), 3);
  });

  it('classifies ACOG term windows accurately', () => {
    assert.equal(getTermWindow(-1), 'pre-pregnancy');
    assert.equal(getTermWindow(0), 'early-gestation');
    assert.equal(getTermWindow(139), 'early-gestation');
    assert.equal(getTermWindow(140), 'pre-viable');
    assert.equal(getTermWindow(168), 'early-preterm');
    assert.equal(getTermWindow(238), 'late-preterm');
    assert.equal(getTermWindow(258), 'late-preterm');
    assert.equal(getTermWindow(259), 'early-term');
    assert.equal(getTermWindow(272), 'early-term');
    assert.equal(getTermWindow(273), 'full-term');
    assert.equal(getTermWindow(286), 'full-term');
    assert.equal(getTermWindow(287), 'late-term');
    assert.equal(getTermWindow(293), 'late-term');
    assert.equal(getTermWindow(294), 'post-term');
  });

  it('handles pre-pregnancy, exact due date, post-due, and active range milestones', () => {
    const pre = calculatePregnancy({
      method: 'ultrasound',
      anchorDate: '2026-09-30',
      referenceDate: '2025-12-20',
    });
    assert.ok(pre);
    assert.equal(pre.isPrePregnancy, true);
    assert.equal(pre.weeks, 0);
    assert.equal(pre.days, 0);
    assert.equal(pre.progressFraction, 0);

    const onDue = calculatePregnancy({
      method: 'ultrasound',
      anchorDate: '2026-09-30',
      referenceDate: '2026-09-30',
    });
    assert.ok(onDue);
    assert.equal(onDue.daysRemaining, 0);
    assert.equal(onDue.progressFraction, 1);
    assert.equal(onDue.milestones.find((m) => m.id === 'edd')?.status, 'current');

    const inAnatomy = calculatePregnancy({
      method: 'ultrasound',
      anchorDate: '2026-09-30',
      referenceDate: '2026-05-10', // day 137 -> inside 126..154
    });
    assert.ok(inAnatomy);
    assert.equal(inAnatomy.milestones.find((m) => m.id === 'anatomyScan')?.status, 'current');

    const postDue = calculatePregnancy({
      method: 'ultrasound',
      anchorDate: '2026-09-30',
      referenceDate: '2026-10-14', // 42w0d
    });
    assert.ok(postDue);
    assert.equal(postDue.isPostDue, true);
    assert.equal(postDue.daysRemaining, -14);
    assert.equal(postDue.termWindow, 'post-term');
    assert.equal(postDue.progressFraction, 1);
  });
});

describe('Zodiac, season, growth data, and charts', () => {
  it('resolves zodiac signs and Northern Hemisphere seasons', () => {
    assert.equal(getZodiacForDate('2026-01-01'), 'capricorn');
    assert.equal(getZodiacForDate('2026-04-01'), 'aries');
    assert.equal(getZodiacForDate('2026-09-30'), 'libra');
    assert.equal(getSeasonForDate('2026-01-15'), 'winter');
    assert.equal(getSeasonForDate('2026-04-15'), 'spring');
    assert.equal(getSeasonForDate('2026-07-15'), 'summer');
    assert.equal(getSeasonForDate('2026-10-15'), 'autumn');
  });

  it('contains 37 fetal growth entries (weeks 4..40) and clamps lookup cleanly', () => {
    assert.equal(FETAL_GROWTH_DATA.length, 37);
    assert.equal(getFetalGrowthForWeek(0).week, 4);
    assert.equal(getFetalGrowthForWeek(45).week, 40);
    assert.equal(getFetalGrowthForWeek(13).measurementKind, 'crl');
    assert.equal(getFetalGrowthForWeek(14).measurementKind, 'crown-heel');
    assert.equal(getFetalGrowthForWeek(40).lengthCm, 50.8);
  });

  it('builds bounded timeline and growth SVG coordinates', () => {
    const tLow = buildTimelineChart(-10);
    const tHigh = buildTimelineChart(400);
    assert.equal(tLow.markerX, tLow.padLeft);
    assert.equal(tHigh.markerX, tHigh.width - tHigh.padRight);

    const g = buildGrowthChart(16);
    assert.ok(g.pathD.startsWith('M '));
    assert.equal(g.activePoint.week, 16);
    assert.ok(g.activePoint.x >= g.padLeft && g.activePoint.x <= g.width - g.padRight);
  });
});

describe('RFC 5545 .ics export', () => {
  it('generates valid CRLF calendar with 15 escaped all-day VEVENT entries and exclusive DTEND', () => {
    const res = calculatePregnancy({
      method: 'lmp',
      anchorDate: '2025-12-22',
      referenceDate: '2026-04-15',
      cycleLengthDays: 30,
    });
    assert.ok(res);

    const ics = generateMilestonesIcs({
      milestones: res.milestones,
      calendarName: 'Pregnancy, Milestones; Test',
      texts: sampleCalendarTexts(),
      dtStampUtc: '20260415T000000Z',
      uidPrefix: 'test-preg',
    });

    assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
    assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
    assert.equal(ics.match(/BEGIN:VEVENT\r\n/g)?.length, 15);
    assert.equal(ics.match(/END:VEVENT\r\n/g)?.length, 15);
    assert.ok(ics.includes('X-WR-CALNAME:Pregnancy\\, Milestones\\; Test\r\n'));
    assert.ok(ics.includes('SUMMARY:Milestone: edd\\, check\\; plan\r\n'));
    assert.ok(ics.includes('DESCRIPTION:Line 1\\\\path\\nLine 2 for edd\r\n'));
    // Single-day EDD on 2026-09-30 -> exclusive DTEND 2026-10-01
    assert.ok(ics.includes('DTSTART;VALUE=DATE:20260930\r\nDTEND;VALUE=DATE:20261001\r\n'));
    // Range anatomyScan 2026-04-29..2026-05-27 -> exclusive DTEND 2026-05-28
    assert.ok(ics.includes('DTSTART;VALUE=DATE:20260429\r\nDTEND;VALUE=DATE:20260528\r\n'));
  });
});
