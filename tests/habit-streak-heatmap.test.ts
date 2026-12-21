import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addHabit,
  addUtcDays,
  buildCsvLog,
  buildHeatmapGrid,
  computeMonthlySummaries,
  computeStats,
  computeWeekdayStats,
  createStarterHabits,
  cycleCellLevel,
  deleteHabit,
  diffUtcDays,
  exportBackupJson,
  getHabitLevel,
  getUtcWeekday,
  HEATMAP_WEEKS,
  isValidDateString,
  mapCombinedLevel,
  MAX_BACKUP_BYTES,
  MAX_HABITS,
  parseBackupJson,
  setCellLevel,
  updateHabit,
  type HabitRecord,
} from '../src/apps/habit-streak-heatmap/habits.ts';

const FIXED_TODAY = '2026-12-21';

describe('UTC date-only arithmetic', () => {
  it('validates real UTC calendar dates including leap years', () => {
    assert.equal(isValidDateString('2024-02-29'), true);
    assert.equal(isValidDateString('2026-02-29'), false);
    assert.equal(isValidDateString('2026-13-01'), false);
    assert.equal(isValidDateString('2026-00-10'), false);
    assert.equal(isValidDateString('2026-4-1'), false);
    assert.equal(isValidDateString('not-a-date'), false);
  });

  it('adds and diffs days cleanly across DST and year boundaries', () => {
    assert.equal(addUtcDays('2026-03-07', 2), '2026-03-09');
    assert.equal(addUtcDays('2026-12-31', 1), '2027-01-01');
    assert.equal(addUtcDays('2024-02-28', 1), '2024-02-29');
    assert.equal(diffUtcDays('2026-12-01', '2026-12-21'), 20);
    assert.equal(getUtcWeekday('2026-12-21'), 1); // Monday
  });
});

describe('Starter generator & worked example stats', () => {
  it('is deterministic and produces vivid 120-day histories for 3 habits', () => {
    const a = createStarterHabits(FIXED_TODAY);
    const b = createStarterHabits(FIXED_TODAY);
    assert.equal(a.length, 3);
    assert.deepEqual(a, b);

    const combined = computeStats(a, 'all', FIXED_TODAY);
    const walk = computeStats(a, 'starter-walk', FIXED_TODAY);
    const read = computeStats(a, 'starter-read', FIXED_TODAY);
    const deep = computeStats(a, 'starter-deep-work', FIXED_TODAY);

    assert.ok(combined.totalCheckIns > 200);
    assert.ok(walk.currentStreak >= 9);
    assert.ok(read.currentStreak >= 4);
    assert.ok(deep.currentStreak >= 1);
    assert.ok(combined.last30Rate > 0 && combined.last30Rate <= 1);
  });
});

describe('Streak math & combined intensity', () => {
  it('supports grace-period yesterday rule and ignores future check-ins', () => {
    const habit: HabitRecord = {
      id: 'h1',
      name: 'Stretch',
      color: 'emerald',
      weeklyGoal: 5,
      mode: 'binary',
      checkIns: {
        '2026-12-22': 4, // future date — must be ignored
        '2026-12-20': 4, // yesterday
        '2026-12-19': 4,
        '2026-12-18': 4,
        '2026-12-10': 4,
        '2026-12-09': 4,
        '2026-12-08': 4,
        '2026-12-07': 4,
        '2026-12-06': 4,
      },
    };
    const stats = computeStats([habit], 'h1', FIXED_TODAY);
    assert.equal(stats.currentStreak, 3); // Dec 18, 19, 20 (today Dec 21 still in grace period)
    assert.equal(stats.longestStreak, 5); // Dec 6..10
    assert.equal(stats.totalCheckIns, 8); // future Dec 22 excluded
    assert.equal(stats.last30ActiveDays, 8);
    assert.equal(stats.last30Rate, 8 / 30);
  });

  it('resets current streak to 0 when both today and yesterday are missed', () => {
    const habit: HabitRecord = {
      id: 'h1',
      name: 'Journal',
      color: 'amber',
      weeklyGoal: 7,
      mode: 'intensity',
      checkIns: {
        '2026-12-19': 3,
        '2026-12-18': 2,
      },
    };
    const stats = computeStats([habit], 'h1', FIXED_TODAY);
    assert.equal(stats.currentStreak, 0);
    assert.equal(stats.longestStreak, 2);
  });

  it('maps combined intensity ratios proportionally to levels 0..4', () => {
    assert.equal(mapCombinedLevel(0, 3), 0);
    assert.equal(mapCombinedLevel(1, 3), 1); // 1/12 = 8.3%
    assert.equal(mapCombinedLevel(3, 3), 1); // 3/12 = 25%
    assert.equal(mapCombinedLevel(4, 3), 2); // 4/12 = 33.3%
    assert.equal(mapCombinedLevel(9, 3), 3); // 9/12 = 75%
    assert.equal(mapCombinedLevel(10, 3), 4); // 10/12 = 83.3%
    assert.equal(mapCombinedLevel(12, 3), 4); // 12/12 = 100%
  });
});

describe('Cell cycling & heatmap grid builder', () => {
  it('cycles intensity 0->1->2->3->4->0 and binary 0->4->0', () => {
    let h: HabitRecord = {
      id: 'x',
      name: 'Hydrate',
      color: 'cobalt',
      weeklyGoal: 7,
      mode: 'intensity',
      checkIns: {},
    };
    h = cycleCellLevel(h, FIXED_TODAY);
    assert.equal(getHabitLevel(h, FIXED_TODAY), 1);
    h = cycleCellLevel(h, FIXED_TODAY);
    assert.equal(getHabitLevel(h, FIXED_TODAY), 2);
    h = cycleCellLevel(h, FIXED_TODAY);
    assert.equal(getHabitLevel(h, FIXED_TODAY), 3);
    h = cycleCellLevel(h, FIXED_TODAY);
    assert.equal(getHabitLevel(h, FIXED_TODAY), 4);
    h = cycleCellLevel(h, FIXED_TODAY);
    assert.equal(getHabitLevel(h, FIXED_TODAY), 0);
    assert.equal(Object.prototype.hasOwnProperty.call(h.checkIns, FIXED_TODAY), false);

    h = cycleCellLevel(h, FIXED_TODAY, 'binary');
    assert.equal(getHabitLevel(h, FIXED_TODAY), 4);
    h = cycleCellLevel(h, FIXED_TODAY, 'binary');
    assert.equal(getHabitLevel(h, FIXED_TODAY), 0);
  });

  it('builds a 52-week Sun-Sat grid with future days flagged accurately', () => {
    const habits = createStarterHabits(FIXED_TODAY);
    const grid = buildHeatmapGrid(habits, 'all', FIXED_TODAY);
    assert.equal(grid.weeks.length, HEATMAP_WEEKS);
    assert.equal(grid.weeks[0].length, 7);
    const lastWeek = grid.weeks[grid.weeks.length - 1];
    assert.equal(lastWeek[0].date, '2026-12-20'); // Sunday
    assert.equal(lastWeek[1].date, '2026-12-21'); // Monday = today
    assert.equal(lastWeek[1].isToday, true);
    assert.equal(lastWeek[1].isFuture, false);
    assert.equal(lastWeek[2].isFuture, true); // Tuesday Dec 22
    assert.ok(grid.monthLabels.length >= 10 && grid.monthLabels.length <= 13);
  });
});

describe('Weekday & monthly analytics', () => {
  it('computes 12 samples per weekday for 84-day lookback', () => {
    const habits = createStarterHabits(FIXED_TODAY);
    const single = computeWeekdayStats(habits, 'starter-walk', FIXED_TODAY, 84);
    assert.equal(single.length, 7);
    for (const row of single) {
      assert.equal(row.possibleSlots, 12);
      assert.ok(row.rate >= 0 && row.rate <= 1);
    }

    const combined = computeWeekdayStats(habits, 'all', FIXED_TODAY, 84);
    for (const row of combined) {
      assert.equal(row.possibleSlots, 36);
    }
  });

  it('computes 6 monthly summary rows newest first with exact day counts', () => {
    const habits = createStarterHabits(FIXED_TODAY);
    const rows = computeMonthlySummaries(habits, 'all', FIXED_TODAY, 6);
    assert.equal(rows.length, 6);
    assert.equal(rows[0].monthKey, '2026-12');
    assert.equal(rows[0].daysElapsed, 21);
    assert.equal(rows[0].possibleSlots, 63);
    assert.equal(rows[1].monthKey, '2026-11');
    assert.equal(rows[1].daysElapsed, 30);
    assert.equal(rows[1].possibleSlots, 90);
  });
});

describe('Habit CRUD validation & limits', () => {
  it('adds, updates, deletes habits and enforces MAX_HABITS', () => {
    let list: HabitRecord[] = [];
    for (let i = 0; i < MAX_HABITS; i += 1) {
      const res = addHabit(list, {
        name: `Habit ${i + 1}`,
        color: 'emerald',
        weeklyGoal: 5,
        mode: 'intensity',
      });
      assert.equal(res.ok, true);
      if (res.ok) list = res.habits;
    }
    assert.equal(list.length, MAX_HABITS);

    const overflow = addHabit(list, {
      name: 'One Too Many',
      color: 'rose',
      weeklyGoal: 3,
      mode: 'binary',
    });
    assert.equal(overflow.ok, false);
    if (!overflow.ok) assert.equal(overflow.error, 'errMaxHabits');

    const badName = addHabit([], { name: '   ', color: 'cobalt', weeklyGoal: 5, mode: 'binary' });
    assert.equal(badName.ok, false);
    if (!badName.ok) assert.equal(badName.error, 'errNameEmpty');

    const badGoal = addHabit([], { name: 'Walk', color: 'cobalt', weeklyGoal: 8, mode: 'binary' });
    assert.equal(badGoal.ok, false);
    if (!badGoal.ok) assert.equal(badGoal.error, 'errGoalRange');

    const targetId = list[0].id;
    const upd = updateHabit(list, targetId, {
      name: 'Morning Run',
      color: 'rose',
      weeklyGoal: 4,
      mode: 'binary',
    });
    assert.equal(upd.ok, true);
    if (upd.ok) {
      assert.equal(upd.habits[0].name, 'Morning Run');
      assert.equal(upd.habits[0].color, 'rose');
      assert.equal(upd.habits[0].weeklyGoal, 4);
    }

    const afterDel = deleteHabit(list, targetId);
    assert.equal(afterDel.length, MAX_HABITS - 1);
  });
});

describe('Backup JSON export/import & CSV log', () => {
  it('roundtrips valid backup JSON cleanly', () => {
    const starter = createStarterHabits(FIXED_TODAY);
    const raw = exportBackupJson(starter, 'violet', 'starter-walk', FIXED_TODAY);
    const parsed = parseBackupJson(raw);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.palette, 'violet');
      assert.equal(parsed.focusHabitId, 'starter-walk');
      assert.deepEqual(parsed.habits, starter);
    }
  });

  it('rejects malformed, oversized, invalid schema, and invalid date payloads', () => {
    assert.deepEqual(parseBackupJson(''), { ok: false, error: 'errImportInvalidJson' });
    assert.deepEqual(parseBackupJson('{broken'), { ok: false, error: 'errImportInvalidJson' });
    assert.deepEqual(parseBackupJson('x'.repeat(MAX_BACKUP_BYTES + 1)), {
      ok: false,
      error: 'errImportTooLarge',
    });
    assert.deepEqual(parseBackupJson('{"version":2,"habits":[]}'), {
      ok: false,
      error: 'errImportSchema',
    });
    assert.deepEqual(
      parseBackupJson('{"version":1,"habits":[{"name":"Bad","weeklyGoal":5,"checkIns":{"2026-02-30":2}}]}'),
      { ok: false, error: 'errImportInvalidDate' },
    );

    // Strips prototype-pollution keys safely
    const protoRaw = '{"version":1,"habits":[{"name":"Safe","weeklyGoal":5,"checkIns":{"__proto__":4,"2026-12-21":2}}]}';
    const protoParsed = parseBackupJson(protoRaw);
    assert.equal(protoParsed.ok, true);
    if (protoParsed.ok) {
      assert.equal(Object.keys(protoParsed.habits[0].checkIns).length, 1);
      assert.equal(protoParsed.habits[0].checkIns['2026-12-21'], 2);
    }
  });

  it('neutralizes CSV formula injection and quotes commas properly', () => {
    let h: HabitRecord = {
      id: 'h1',
      name: '=SUM(1,2)',
      color: 'emerald',
      weeklyGoal: 5,
      mode: 'binary',
      checkIns: {},
    };
    h = setCellLevel(h, FIXED_TODAY, 4);
    const csv = buildCsvLog([h]);
    const lines = csv.split('\n');
    assert.equal(lines[0], 'date,habit_id,habit_name,level,weekly_goal,mode');
    assert.equal(lines[1], '2026-12-21,h1,"\'=SUM(1,2)",4,5,binary');
  });
});
