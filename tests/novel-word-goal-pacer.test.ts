import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addDays,
  allocateWeightedWords,
  applyPreset,
  buildCheckInSummary,
  buildProgressBar,
  buildScheduleCsv,
  calculatePace,
  computeStreaks,
  createLogId,
  DEFAULT_CONFIG,
  diffDays,
  exportBackupJson,
  getWeekday,
  LIMITS,
  parseBackupJson,
  parseIsoDate,
  PRESETS,
  removeSessionLog,
  SAMPLE_LOGS,
  STRATEGIES,
  upsertSessionLog,
  validateConfig,
  type PacerConfig,
  type SessionLog,
} from '../src/apps/novel-word-goal-pacer/pacer.ts';

test('date helpers validate real calendar dates in UTC', () => {
  assert.ok(parseIsoDate('2026-11-01'));
  assert.equal(parseIsoDate('2026-02-29'), null);
  assert.equal(parseIsoDate('2024-02-29') !== null, true);
  assert.equal(parseIsoDate('2026-13-01'), null);
  assert.equal(parseIsoDate('not-a-date'), null);
  assert.equal(addDays('2026-11-10', 24), '2026-12-04');
  assert.equal(diffDays('2026-11-01', '2026-11-30'), 29);
  assert.equal(getWeekday('2026-11-01'), 0); // Sunday
  assert.equal(getWeekday('2026-11-07'), 6); // Saturday
});

test('NaNoWriMo 50,000 words / 30 days steady exact allocation', () => {
  const res = calculatePace(DEFAULT_CONFIG, []);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.totalDays, 30);
  assert.equal(res.data.writingDays, 30);
  assert.equal(Math.round(res.data.plannedAveragePerWritingDay), 1667);

  const firstTwenty = res.data.schedule.slice(0, 20);
  const lastTen = res.data.schedule.slice(20);
  assert.ok(firstTwenty.every((d) => d.targetWords === 1667));
  assert.ok(lastTen.every((d) => d.targetWords === 1666));

  const totalAllocated = res.data.schedule.reduce((acc, d) => acc + d.targetWords, 0);
  assert.equal(totalAllocated, 50_000);
  assert.equal(res.data.schedule[29].cumulativeTarget, 50_000);
});

test('exact sum invariant holds across ALL 4 strategies with starting words and rest days', () => {
  for (const strategy of STRATEGIES) {
    const config: PacerConfig = {
      projectTitle: 'Invariant check',
      targetWords: 50_000,
      startingWords: 3_333,
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      strategy,
      restDays: [3], // Wednesdays off
      weekendMultiplier: 2,
      asOfDate: '2026-11-10',
    };
    const res = calculatePace(config, []);
    assert.equal(res.ok, true, `strategy ${strategy} should succeed`);
    if (!res.ok) continue;

    const sum = res.data.schedule.reduce((acc, d) => acc + d.targetWords, 0);
    assert.equal(sum, 50_000 - 3_333, `strategy ${strategy} must sum to remaining goal`);
    assert.equal(res.data.schedule[res.data.schedule.length - 1].cumulativeTarget, 50_000);

    for (const day of res.data.schedule) {
      if (day.weekday === 3) {
        assert.equal(day.isRestDay, true);
        assert.equal(day.targetWords, 0);
      } else {
        assert.equal(day.isRestDay, false);
        assert.ok(day.targetWords > 0);
      }
    }
  }
});

test('ramp-up increases, front-load decreases, and weekend-boost weights Sat/Sun 2x', () => {
  const rampRes = calculatePace({ ...DEFAULT_CONFIG, strategy: 'ramp-up' }, []);
  assert.equal(rampRes.ok, true);
  if (rampRes.ok) {
    const first = rampRes.data.schedule[0].targetWords;
    const mid = rampRes.data.schedule[14].targetWords;
    const last = rampRes.data.schedule[29].targetWords;
    assert.ok(first < mid && mid < last, `expected ramp-up ${first} < ${mid} < ${last}`);
  }

  const frontRes = calculatePace({ ...DEFAULT_CONFIG, strategy: 'front-load' }, []);
  assert.equal(frontRes.ok, true);
  if (frontRes.ok) {
    const first = frontRes.data.schedule[0].targetWords;
    const mid = frontRes.data.schedule[14].targetWords;
    const last = frontRes.data.schedule[29].targetWords;
    assert.ok(first > mid && mid > last, `expected front-load ${first} > ${mid} > ${last}`);
  }

  const weekendRes = calculatePace(
    { ...DEFAULT_CONFIG, strategy: 'weekend-boost', weekendMultiplier: 2 },
    [],
  );
  assert.equal(weekendRes.ok, true);
  if (weekendRes.ok) {
    const sunday = weekendRes.data.schedule.find((d) => d.isWeekend);
    const monday = weekendRes.data.schedule.find((d) => !d.isWeekend);
    assert.ok(sunday && monday);
    const ratio = sunday.targetWords / monday.targetWords;
    assert.ok(ratio > 1.99 && ratio < 2.01, `expected ~2x ratio, got ${ratio}`);
  }
});

test('exact worked example matches documented NaNoWriMo catch-up numbers', () => {
  const res = calculatePace(DEFAULT_CONFIG, SAMPLE_LOGS);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const s = res.data;
  assert.equal(s.parWordsAsOf, 16_670);
  assert.equal(s.wordsWrittenAsOf, 14_000);
  assert.equal(s.totalCurrentAsOf, 14_000);
  assert.equal(s.deltaFromPar, -2_670);
  assert.equal(s.status, 'behind');
  assert.equal(s.remainingWordsToGoal, 36_000);
  assert.equal(s.remainingWritingDays, 20);
  assert.equal(s.dynamicDailyTarget, 1_800);
  assert.equal(s.averagePerLoggedDay, 1_400);
  assert.equal(s.rolling7DayDays, 7);
  assert.equal(s.rolling7DayAverage, 1_500);
  assert.equal(s.projectedFinishDate, '2026-12-04');
  assert.equal(s.projectedDaysDelta, 4);
  assert.equal(s.currentStreak, 10);
  assert.equal(s.longestStreak, 10);
  assert.equal(s.bestDayWords, 1_800);
  assert.equal(s.bestDayDate, '2026-11-04');
  assert.equal(s.daysBeatPar, 2); // Nov 4 (1800) and Nov 7 (1700) >= 1667
  assert.equal(s.forecastLine.length, 2);
});

test('unlogged asOfDate includes today in remaining writing days and preserves streak', () => {
  const res = calculatePace({ ...DEFAULT_CONFIG, asOfDate: '2026-11-11' }, SAMPLE_LOGS);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.hasLogOnAsOf, false);
  // Nov 11..30 inclusive = 20 days since Nov 11 is not logged yet
  assert.equal(res.data.remainingWritingDays, 20);
  assert.equal(res.data.dynamicDailyTarget, 1_800);
  // Streak stays alive at 10 days before the day ends
  assert.equal(res.data.currentStreak, 10);
  assert.equal(res.data.longestStreak, 10);
});

test('streak tracker handles gaps, duplicate dates, zero-word logs, and future entries', () => {
  const logs: SessionLog[] = [
    { id: '1', date: '2026-11-01', words: 500, note: '' },
    { id: '2', date: '2026-11-02', words: 500, note: '' },
    { id: '3', date: '2026-11-03', words: 500, note: '' },
    { id: '4', date: '2026-11-04', words: 0, note: 'break' },
    { id: '5', date: '2026-11-06', words: 300, note: '' },
    { id: '6', date: '2026-11-06', words: 400, note: 'evening' },
    { id: '7', date: '2026-11-07', words: 800, note: '' },
    { id: '8', date: '2026-11-10', words: 900, note: 'future' },
  ];
  const streak = computeStreaks(logs, '2026-11-07');
  assert.equal(streak.longestStreak, 3);
  assert.equal(streak.currentStreak, 2);

  const missed = computeStreaks(logs, '2026-11-09');
  assert.equal(missed.longestStreak, 3);
  assert.equal(missed.currentStreak, 0);
});

test('goal completion sets status complete and dynamic daily target to 0', () => {
  const res = calculatePace(DEFAULT_CONFIG, [
    { id: 'big', date: '2026-11-05', words: 52_000, note: 'done!' },
  ]);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.status, 'complete');
  assert.equal(res.data.remainingWordsToGoal, 0);
  assert.equal(res.data.dynamicDailyTarget, 0);
  assert.equal(res.data.projectedFinishDate, '2026-11-10');
});

test('presets apply expected targets and day spans', () => {
  assert.equal(PRESETS.length, 5);
  const fantasy = applyPreset(DEFAULT_CONFIG, 'epic-fantasy');
  assert.equal(fantasy.targetWords, 100_000);
  assert.equal(diffDays(fantasy.startDate, fantasy.endDate) + 1, 90);
  assert.equal(fantasy.strategy, 'ramp-up');

  const thesis = applyPreset(DEFAULT_CONFIG, 'thesis');
  assert.equal(thesis.targetWords, 20_000);
  assert.equal(diffDays(thesis.startDate, thesis.endDate) + 1, 60);
  assert.equal(thesis.strategy, 'front-load');

  const shortStory = applyPreset(DEFAULT_CONFIG, 'short-story');
  assert.equal(shortStory.targetWords, 5_000);
  assert.equal(diffDays(shortStory.startDate, shortStory.endDate) + 1, 7);
});

test('session log CRUD validates inputs, updates existing entries, and removes entries', () => {
  const id = createLogId(SAMPLE_LOGS);
  assert.ok(id.startsWith('log-'));

  const added = upsertSessionLog(SAMPLE_LOGS, {
    id,
    date: '2026-11-11',
    words: 2100,
    note: 'Chapter 11',
  });
  assert.equal(added.ok, true);
  if (!added.ok) return;
  assert.equal(added.data.length, 11);

  const updated = upsertSessionLog(added.data, {
    id,
    date: '2026-11-11',
    words: 2500,
    note: 'Revised Ch 11',
  });
  assert.equal(updated.ok, true);
  if (!updated.ok) return;
  assert.equal(updated.data.length, 11);
  assert.equal(updated.data.find((e) => e.id === id)?.words, 2500);

  const removed = removeSessionLog(updated.data, id);
  assert.equal(removed.length, 10);

  assert.deepEqual(
    upsertSessionLog([], { id: 'x', date: '2026-02-30', words: 100, note: '' }),
    { ok: false, error: 'invalidDate' },
  );
  assert.deepEqual(
    upsertSessionLog([], { id: 'x', date: '2026-11-01', words: -1, note: '' }),
    { ok: false, error: 'invalidWords' },
  );
  assert.deepEqual(
    upsertSessionLog([], { id: 'x', date: '2026-11-01', words: 100.5, note: '' }),
    { ok: false, error: 'invalidWords' },
  );
  assert.deepEqual(
    upsertSessionLog([], { id: 'x', date: '2026-11-01', words: LIMITS.maxWordsPerEntry + 1, note: '' }),
    { ok: false, error: 'invalidWords' },
  );
});

test('CSV export neutralizes formula injection cells', () => {
  const logs: SessionLog[] = [
    { id: 'f1', date: '2026-11-01', words: 1500, note: '=CMD("calc")' },
  ];
  const res = calculatePace(DEFAULT_CONFIG, logs);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const csv = buildScheduleCsv(res.data, logs, {
    day: 'Day',
    date: 'Date',
    restDay: 'Rest',
    planned: 'Planned',
    cumulativeTarget: 'CumTarget',
    actual: 'Actual',
    cumulativeActual: 'CumActual',
    delta: 'Delta',
    notes: 'Notes',
    yes: 'Yes',
    no: 'No',
  });
  assert.ok(csv.includes(`"'=CMD(""calc"")"`));
  assert.ok(csv.includes(`'-167`)); // negative cumulative delta neutralized
});

test('JSON backup exports and validates strictly on import', () => {
  const json = exportBackupJson(
    { ...DEFAULT_CONFIG, projectTitle: 'My Draft', restDays: [0, 6] },
    SAMPLE_LOGS,
  );
  const parsed = parseBackupJson(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.config.projectTitle, 'My Draft');
    assert.deepEqual(parsed.data.config.restDays, [0, 6]);
    assert.equal(parsed.data.logs.length, 10);
  }

  assert.deepEqual(parseBackupJson('{bad json'), { ok: false, error: 'invalidJson' });
  assert.deepEqual(parseBackupJson(''), { ok: false, error: 'invalidJson' });
  assert.deepEqual(
    parseBackupJson(JSON.stringify({ version: 2, config: DEFAULT_CONFIG, logs: [] })),
    { ok: false, error: 'invalidBackupFormat' },
  );
  assert.deepEqual(
    parseBackupJson(
      JSON.stringify({ version: 1, app: 'other-app', config: DEFAULT_CONFIG, logs: [] }),
    ),
    { ok: false, error: 'invalidBackupFormat' },
  );
  assert.deepEqual(
    parseBackupJson(
      JSON.stringify({
        version: 1,
        app: 'novel-word-goal-pacer',
        config: DEFAULT_CONFIG,
        logs: [
          { id: 'dup', date: '2026-11-01', words: 500, note: '' },
          { id: 'dup', date: '2026-11-02', words: 600, note: '' },
        ],
      }),
    ),
    { ok: false, error: 'duplicateId' },
  );
  assert.deepEqual(parseBackupJson(' '.repeat(LIMITS.maxImportBytes + 10)), {
    ok: false,
    error: 'invalidJson',
  });
  assert.deepEqual(parseBackupJson('x'.repeat(LIMITS.maxImportBytes + 10)), {
    ok: false,
    error: 'backupTooLarge',
  });
});

test('config validation enforces bounds and rejects impossible schedules', () => {
  assert.deepEqual(validateConfig({ ...DEFAULT_CONFIG, targetWords: 50 }), {
    ok: false,
    error: 'invalidTargetWords',
  });
  assert.deepEqual(validateConfig({ ...DEFAULT_CONFIG, startingWords: 50_000 }), {
    ok: false,
    error: 'startingExceedsTarget',
  });
  assert.deepEqual(
    validateConfig({ ...DEFAULT_CONFIG, startDate: '2026-11-10', endDate: '2026-11-01' }),
    { ok: false, error: 'endBeforeStart' },
  );
  assert.deepEqual(
    validateConfig({ ...DEFAULT_CONFIG, startDate: '2026-01-01', endDate: '2029-01-01' }),
    { ok: false, error: 'projectTooLong' },
  );
  assert.deepEqual(
    validateConfig({ ...DEFAULT_CONFIG, restDays: [0, 1, 2, 3, 4, 5, 6] }),
    { ok: false, error: 'allRestDays' },
  );
  assert.deepEqual(
    validateConfig({ ...DEFAULT_CONFIG, weekendMultiplier: 5 }),
    { ok: false, error: 'invalidWeekendMultiplier' },
  );
  assert.deepEqual(
    validateConfig({ ...DEFAULT_CONFIG, asOfDate: '2026-02-31' }),
    { ok: false, error: 'invalidDate' },
  );
});

test('check-in summary and allocateWeightedWords helper work cleanly', () => {
  assert.deepEqual(allocateWeightedWords(100, [0, 1, 1, 1]), [0, 34, 33, 33]);
  assert.equal(buildProgressBar(0.5, 10), '▓▓▓▓▓░░░░░');
  assert.equal(buildProgressBar(1.5, 10), '▓▓▓▓▓▓▓▓▓▓');

  const res = calculatePace(DEFAULT_CONFIG, SAMPLE_LOGS);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const text = buildCheckInSummary(
    'Autumn Draft',
    DEFAULT_CONFIG,
    res.data,
    {
      heading: 'Writing project',
      progress: 'Progress',
      wordsUnit: 'words',
      par: 'Par',
      ahead: 'Ahead',
      behind: 'Behind',
      onTrack: 'On track',
      complete: 'Complete',
      streak: 'Streak',
      daysUnit: 'days',
      dailyTarget: 'New target',
      rollingPace: '7d pace',
      projectedFinish: 'Est. finish',
      perDayUnit: 'words/day',
      noVelocity: 'n/a',
    },
    (n) => n.toLocaleString('en-US'),
    (f) => `${Math.round(f * 100)}%`,
  );
  assert.ok(text.includes('Autumn Draft (2026-11-10)'));
  assert.ok(text.includes('14,000 / 50,000 words (28%)'));
  assert.ok(text.includes('Behind: -2,670 words'));
  assert.ok(text.includes('2026-12-04'));
});
