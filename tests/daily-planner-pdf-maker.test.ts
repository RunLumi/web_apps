import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToIsoDate,
  buildDailyPlannerLayout,
  buildDropletSvgPath,
  buildPlannerFilename,
  buildSheetDays,
  DEFAULT_PLANNER_CONFIG,
  EMPTY_AGENDA,
  formatClockLabel,
  generateTimeSlots,
  getWeekdayIndex,
  HOLE_PUNCH_EXTRA_PT,
  LAYOUT_ARCHETYPE_IDS,
  PALETTE_IDS,
  PAPER_SIZE_IDS,
  PAPER_SPECS,
  parseIsoDate,
  round2,
  sanitizeTitleText,
  sanitizeWinAnsi,
  validatePlannerConfig,
  wrapTextToWidth,
  type PlannerConfig,
} from '../src/apps/daily-planner-pdf-maker/planner.ts';

function makeConfig(overrides: Partial<PlannerConfig> = {}): PlannerConfig {
  return {
    ...DEFAULT_PLANNER_CONFIG,
    agenda: { ...EMPTY_AGENDA },
    ...overrides,
  };
}

test('worked example matches documented A4 Classic Time-Block 7-day geometry', () => {
  const cfg = makeConfig({
    mode: 'blank',
    archetype: 'classic',
    paper: 'a4',
    startHour: 6,
    endHour: 21,
    intervalMinutes: 60,
    clockFormat: '12h',
    packDays: 7,
    autoDate: true,
    startDate: '2026-10-14',
    holePunchMargin: true,
    showWater: true,
    showEnergy: true,
    showGratitude: true,
    showTomorrow: true,
    showPageNumbers: true,
  });

  assert.deepEqual(validatePlannerConfig(cfg), []);

  const layout = buildDailyPlannerLayout(cfg);
  assert.equal(layout.pageWidth, 595.28);
  assert.equal(layout.pageHeight, 841.89);
  assert.equal(layout.marginLeftPt, 28 + HOLE_PUNCH_EXTRA_PT);
  assert.equal(layout.marginRightPt, 28);
  assert.equal(round2(layout.safeRect.width), 519.28);
  assert.equal(layout.totalSlots, 15);

  const prio = layout.sections.find((s) => s.id === 'priorities')!;
  const sched = layout.scheduleSections[0];
  assert.equal(round2(prio.box.width), 228.73);
  assert.equal(round2(sched.box.width), 279.55);
  assert.equal(round2(sched.box.height), 626.29);
  assert.equal(round2(sched.rows[0].row.height), 40.55);
  assert.equal(buildPlannerFilename(cfg), 'daily-planner-classic-a4-7days.pdf');

  const days = buildSheetDays(cfg);
  assert.equal(days.length, 7);
  assert.equal(days[0].isoDate, '2026-10-14');
  assert.equal(days[0].weekdayIndex, 3); // Wednesday
  assert.equal(days[6].isoDate, '2026-10-20');
  assert.equal(days[6].weekdayIndex, 2); // Tuesday
});

test('all archetypes and paper sizes produce bounded geometry inside safe area', () => {
  for (const paper of PAPER_SIZE_IDS) {
    const spec = PAPER_SPECS[paper];
    for (const archetype of LAYOUT_ARCHETYPE_IDS) {
      for (const holePunchMargin of [false, true]) {
        const cfg = makeConfig({
          paper,
          archetype,
          holePunchMargin,
          startHour: 5,
          endHour: 23,
          intervalMinutes: 30,
          showWater: true,
          showEnergy: true,
          showGratitude: true,
          showTomorrow: true,
          showPageNumbers: true,
        });
        const layout = buildDailyPlannerLayout(cfg);

        assert.equal(layout.totalSlots, 36);
        assert.ok(layout.headerBox.y >= 0);
        assert.ok(layout.headerBox.x + layout.headerBox.width <= spec.widthPt + 0.01);

        if (holePunchMargin) {
          assert.equal(layout.marginLeftPt, spec.marginLeftPt + HOLE_PUNCH_EXTRA_PT);
          assert.equal(layout.punchGuides.length, paper === 'a5' ? 2 : 3);
        } else {
          assert.equal(layout.punchGuides.length, 0);
        }

        for (const s of layout.scheduleSections) {
          assert.ok(s.box.width > 80, `${paper}/${archetype} schedule width`);
          assert.ok(s.box.height > 80, `${paper}/${archetype} schedule height`);
          assert.ok(s.box.x >= layout.marginLeftPt - 0.01);
          assert.ok(s.box.x + s.box.width <= spec.widthPt - spec.marginRightPt + 0.01);
          assert.ok(s.box.y + s.box.height < spec.heightPt);
        }

        for (const sec of layout.sections) {
          assert.ok(sec.box.width > 80, `${paper}/${archetype}/${sec.id} width`);
          assert.ok(sec.box.height >= 24, `${paper}/${archetype}/${sec.id} height`);
          assert.ok(sec.box.x >= layout.marginLeftPt - 0.01);
          assert.ok(sec.box.x + sec.box.width <= spec.widthPt - spec.marginRightPt + 0.01);
        }

        assert.equal(layout.waterModule?.droplets.length, 8);
        assert.equal(layout.energyModule?.circles.length, 5);
        assert.ok(layout.gratitudeModule !== null);
        assert.ok(layout.tomorrowModule !== null);
      }
    }
  }
});

test('minimal archetype generates dot-grid points and executive splits morning/afternoon', () => {
  const minimal = buildDailyPlannerLayout(makeConfig({ archetype: 'minimal', paper: 'letter' }));
  const notes = minimal.sections.find((s) => s.id === 'notes')!;
  assert.equal(notes.kind, 'dot');
  assert.ok(notes.dots.length > 100);
  assert.ok(minimal.headerFocusBox !== null);

  const exec = buildDailyPlannerLayout(
    makeConfig({ archetype: 'executive', startHour: 8, endHour: 18, intervalMinutes: 60 }),
  );
  assert.equal(exec.scheduleSections.length, 2);
  assert.equal(exec.scheduleSections[0].titleKey, 'morning');
  assert.equal(exec.scheduleSections[0].rows.length, 4); // 8,9,10,11
  assert.equal(exec.scheduleSections[1].titleKey, 'afternoon');
  assert.equal(exec.scheduleSections[1].rows.length, 6); // 12..17
  const waiting = exec.sections.find((s) => s.id === 'waiting')!;
  assert.ok(waiting.rows.every((r) => r.dashed));
});

test('executive handles morning-only or afternoon-only hour spans cleanly', () => {
  const amOnly = buildDailyPlannerLayout(
    makeConfig({ archetype: 'executive', startHour: 6, endHour: 11 }),
  );
  assert.equal(amOnly.scheduleSections.length, 1);
  assert.equal(amOnly.scheduleSections[0].titleKey, 'morning');

  const pmOnly = buildDailyPlannerLayout(
    makeConfig({ archetype: 'executive', startHour: 13, endHour: 20 }),
  );
  assert.equal(pmOnly.scheduleSections.length, 1);
  assert.equal(pmOnly.scheduleSections[0].titleKey, 'afternoon');
});

test('optional bottom modules reclaim vertical body height when disabled', () => {
  const allOn = buildDailyPlannerLayout(makeConfig());
  const allOff = buildDailyPlannerLayout(
    makeConfig({
      showWater: false,
      showEnergy: false,
      showGratitude: false,
      showTomorrow: false,
      showPageNumbers: false,
    }),
  );
  assert.equal(allOff.waterModule, null);
  assert.equal(allOff.energyModule, null);
  assert.equal(allOff.gratitudeModule, null);
  assert.equal(allOff.tomorrowModule, null);
  assert.equal(allOff.footerY, null);
  assert.ok(allOff.scheduleSections[0].box.height > allOn.scheduleSections[0].box.height + 90);
});

test('time slot generator formats 12h and 24h accurately across 30m and 60m intervals', () => {
  const slots12 = generateTimeSlots(8, 13, 30, '12h');
  assert.equal(slots12.length, 10);
  assert.equal(slots12[0].key, '08:00');
  assert.equal(slots12[0].label, '8:00 AM');
  assert.equal(slots12[0].shortLabel, '8 AM');
  assert.equal(slots12[1].key, '08:30');
  assert.equal(slots12[1].label, '8:30 AM');
  assert.equal(slots12[1].shortLabel, '8:30');
  assert.equal(slots12[1].isHour, false);
  assert.equal(slots12[8].key, '12:00');
  assert.equal(slots12[8].label, '12:00 PM');
  assert.equal(slots12[8].isAfternoon, true);

  const slots24 = generateTimeSlots(9, 12, 60, '24h');
  assert.deepEqual(
    slots24.map((s) => s.label),
    ['09:00', '10:00', '11:00'],
  );
  assert.equal(formatClockLabel(0, 0, '12h'), '12:00 AM');
  assert.equal(formatClockLabel(12, 30, '12h'), '12:30 PM');
  assert.equal(formatClockLabel(23, 0, '24h'), '23:00');
});

test('date helpers handle leap years, month ends, year ends, and invalid dates', () => {
  assert.deepEqual(parseIsoDate('2026-10-14'), { year: 2026, month: 10, day: 14 });
  assert.equal(parseIsoDate('2026-02-30'), null);
  assert.equal(parseIsoDate('2025-02-29'), null);
  assert.deepEqual(parseIsoDate('2024-02-29'), { year: 2024, month: 2, day: 29 });
  assert.equal(parseIsoDate('14-10-2026'), null);

  assert.equal(addDaysToIsoDate('2024-02-28', 1), '2024-02-29');
  assert.equal(addDaysToIsoDate('2024-02-28', 2), '2024-03-01');
  assert.equal(addDaysToIsoDate('2026-02-28', 1), '2026-03-01');
  assert.equal(addDaysToIsoDate('2026-12-31', 1), '2027-01-01');
  assert.equal(getWeekdayIndex('2026-10-14'), 3);

  const undated = buildSheetDays(makeConfig({ autoDate: false, packDays: 3 }));
  assert.equal(undated.length, 3);
  assert.equal(undated[0].isoDate, null);

  const agenda = buildSheetDays(makeConfig({ mode: 'agenda', packDays: 14 }));
  assert.equal(agenda.length, 1);
  assert.equal(agenda[0].isoDate, '2026-10-14');
});

test('validation rejects out-of-range hours, short spans, bad pack counts, and invalid dates', () => {
  assert.ok(
    validatePlannerConfig(makeConfig({ startHour: 4 })).some((e) => e.code === 'INVALID_START_HOUR'),
  );
  assert.ok(
    validatePlannerConfig(makeConfig({ endHour: 24 })).some((e) => e.code === 'INVALID_END_HOUR'),
  );
  assert.ok(
    validatePlannerConfig(makeConfig({ startHour: 10, endHour: 11 })).some(
      (e) => e.code === 'SPAN_TOO_SHORT',
    ),
  );
  assert.ok(
    validatePlannerConfig(makeConfig({ packDays: 0 })).some((e) => e.code === 'INVALID_PACK_DAYS'),
  );
  assert.ok(
    validatePlannerConfig(makeConfig({ packDays: 15 })).some((e) => e.code === 'INVALID_PACK_DAYS'),
  );
  assert.ok(
    validatePlannerConfig(makeConfig({ startDate: '2026-02-30' })).some(
      (e) => e.code === 'INVALID_START_DATE',
    ),
  );
  assert.deepEqual(
    validatePlannerConfig(makeConfig({ autoDate: false, mode: 'blank', startDate: 'invalid' })),
    [],
  );
});

test('WinAnsi sanitizer transliterates Vietnamese diacritics and smart punctuation safely', () => {
  assert.equal(
    sanitizeWinAnsi('Lịch làm việc — ưu tiên “Độ tập trung” • 9→11…'),
    'Lich lam viec - uu tien "Do tap trung" - 9->11...',
  );
  assert.equal(sanitizeWinAnsi('Ghi chú 📝 sáng nay'), 'Ghi chu  sang nay');
  assert.equal(sanitizeTitleText('   Kế hoạch   Tuần   '), 'Ke hoach Tuan');
});

test('filename generator, palette registry, droplet SVG path, and text wrapper work accurately', () => {
  assert.equal(
    buildPlannerFilename(makeConfig({ archetype: 'deep-work', paper: 'letter', packDays: 1 })),
    'daily-planner-deep-work-letter-1day.pdf',
  );
  assert.equal(
    buildPlannerFilename(makeConfig({ mode: 'agenda', archetype: 'minimal', paper: 'a5' })),
    'daily-planner-minimal-a5-2026-10-14.pdf',
  );
  assert.equal(PALETTE_IDS.length, 5);

  const dPath = buildDropletSvgPath(0, 0, 6);
  assert.ok(dPath.startsWith('M ') && dPath.endsWith('Z'));

  const wrapped = wrapTextToWidth(
    'One two three four five six seven eight',
    55,
    (s) => s.length * 5,
    3,
  );
  assert.equal(wrapped.length, 3);
  assert.ok(wrapped.every((line) => line.length * 5 <= 55));
});
