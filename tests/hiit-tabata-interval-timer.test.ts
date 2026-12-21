import assert from 'node:assert/strict';
import test from 'node:test';
import {
  JSON_SCHEMA_ID,
  WORKOUT_PRESETS,
  compileWorkout,
  computeTotalDurationSec,
  exportWorkoutJson,
  findMatchingPresetId,
  formatCompactDuration,
  formatDurationSec,
  formatRemainingMs,
  formatWorkRestRatio,
  formatWorkoutSummary,
  getNextPhaseStartMs,
  getPrevPhaseStartMs,
  parseExerciseList,
  parseWorkoutJson,
  resolveExerciseName,
  resolvePhaseAt,
  validateWorkoutConfig,
  type WorkoutConfig,
} from '../src/apps/hiit-tabata-interval-timer/timer.ts';

function getPreset(id: string) {
  const preset = WORKOUT_PRESETS.find((p) => p.id === id);
  assert.ok(preset, `Preset ${id} should exist`);
  return preset;
}

test('Classic Tabata preset matches exact 20/10 x 8 = 240s worked example', () => {
  const workout = compileWorkout(getPreset('tabata').config);
  assert.equal(workout.stats.totalDurationSec, 240);
  assert.equal(workout.stats.totalWorkSec, 160);
  assert.equal(workout.stats.totalRestSec, 80);
  assert.equal(workout.stats.totalWorkIntervals, 8);
  assert.equal(workout.stats.workRestRatioLabel, '2 : 1');
  assert.equal(workout.stats.workRestRatio, 2);
  assert.equal(Math.round(workout.stats.workFraction * 1000) / 10, 66.7);
  assert.equal(workout.stats.estimatedKcalMin, 31);
  assert.equal(workout.stats.estimatedKcalMax, 44);
  assert.equal(workout.segments.length, 16);
  assert.equal(workout.segments[0].type, 'work');
  assert.equal(workout.segments[1].type, 'rest');
  assert.equal(workout.segments[15].type, 'rest');
  assert.equal(workout.segments[15].nextPhaseType, 'done');
});

test('all 6 workout presets compile to exact expected durations and ratios', () => {
  const expectations: Record<string, { total: number; work: number; rest: number; ratio: string }> = {
    tabata: { total: 240, work: 160, rest: 80, ratio: '2 : 1' },
    hiit3030: { total: 600, work: 300, rest: 300, ratio: '1 : 1' },
    circuit4020: { total: 480, work: 320, rest: 160, ratio: '2 : 1' },
    emom10: { total: 600, work: 600, rest: 0, ratio: '1 : 0' },
    norwegian4x4: { total: 1680, work: 960, rest: 720, ratio: '4 : 3' },
    boxing5: { total: 1200, work: 900, rest: 300, ratio: '3 : 1' },
  };

  assert.equal(WORKOUT_PRESETS.length, 6);
  for (const preset of WORKOUT_PRESETS) {
    const exp = expectations[preset.id];
    const compiled = compileWorkout(preset.config);
    assert.equal(compiled.stats.totalDurationSec, exp.total, `${preset.id} total`);
    assert.equal(compiled.stats.totalWorkSec, exp.work, `${preset.id} work`);
    assert.equal(compiled.stats.totalRestSec, exp.rest, `${preset.id} rest`);
    assert.equal(compiled.stats.workRestRatioLabel, exp.ratio, `${preset.id} ratio`);
    assert.equal(computeTotalDurationSec(preset.config), exp.total, `${preset.id} computeTotal`);
    assert.equal(findMatchingPresetId(preset.config), preset.id);
  }
});

test('multi-cycle timeline compiles Prep -> Work/Rest x Rounds x Cycles w/ Cycle Rest -> Cooldown', () => {
  const config: WorkoutConfig = {
    prepSec: 10,
    workSec: 30,
    restSec: 15,
    rounds: 3,
    cycles: 2,
    cycleRestSec: 60,
    cooldownSec: 45,
    exercises: ['Push-ups', 'Squats', 'Plank'],
    includeTrailingRest: false,
  };

  const workout = compileWorkout(config);
  const types = workout.segments.map((s) => s.type);
  assert.deepEqual(types, [
    'prep',
    'work',
    'rest',
    'work',
    'rest',
    'work',
    'cycleRest',
    'work',
    'rest',
    'work',
    'rest',
    'work',
    'cooldown',
  ]);
  // 10 + (30+15+30+15+30) + 60 + (30+15+30+15+30) + 45 = 10 + 120 + 60 + 120 + 45 = 355
  assert.equal(workout.stats.totalDurationSec, 355);
  assert.equal(workout.stats.totalWorkSec, 180);
  assert.equal(workout.stats.totalRestSec, 120); // 4*15 + 60
  assert.equal(workout.stats.totalCycleRestSec, 60);
  assert.equal(workout.stats.totalPrepSec, 10);
  assert.equal(workout.stats.totalCooldownSec, 45);
  assert.equal(workout.segments[0].nextWorkExerciseName, 'Push-ups');
  assert.equal(workout.segments[2].nextWorkExerciseName, 'Squats');
  assert.equal(workout.segments[6].type, 'cycleRest');
  assert.equal(workout.segments[6].nextWorkExerciseName, 'Push-ups');
  assert.equal(workout.segments[12].nextPhaseType, 'done');
});

test('phase boundary lookups, clamping, countdown ticks, and done state work accurately', () => {
  const workout = compileWorkout(getPreset('tabata').config);

  const ready = resolvePhaseAt(workout, -500, false);
  assert.equal(ready.status, 'ready');
  assert.equal(ready.elapsedMs, 0);
  assert.equal(ready.segmentIndex, 0);
  assert.equal(ready.currentSegment?.type, 'work');
  assert.equal(ready.countdownSecond, null);

  const workMid = resolvePhaseAt(workout, 10000, true);
  assert.equal(workMid.status, 'active');
  assert.equal(workMid.segmentIndex, 0);
  assert.equal(workMid.phaseRemainingMs, 10000);
  assert.equal(workMid.phaseProgress, 0.5);
  assert.equal(workMid.countdownSecond, null);

  assert.equal(resolvePhaseAt(workout, 17000, true).countdownSecond, 3);
  assert.equal(resolvePhaseAt(workout, 18100, true).countdownSecond, 2);
  assert.equal(resolvePhaseAt(workout, 19500, true).countdownSecond, 1);

  // Exact transition boundary at 20000ms enters rest phase index 1
  const atRest = resolvePhaseAt(workout, 20000, true);
  assert.equal(atRest.segmentIndex, 1);
  assert.equal(atRest.currentSegment?.type, 'rest');
  assert.equal(atRest.phaseElapsedMs, 0);
  assert.equal(atRest.phaseRemainingMs, 10000);

  // Exact end and past end return done
  const doneExact = resolvePhaseAt(workout, 240000, true);
  assert.equal(doneExact.status, 'done');
  assert.equal(doneExact.remainingTotalMs, 0);
  assert.equal(doneExact.totalProgress, 1);

  const donePast = resolvePhaseAt(workout, 999999, true);
  assert.equal(donePast.status, 'done');
  assert.equal(donePast.elapsedMs, 240000);
});

test('skip next and prev phase navigation handles 1.5s restart rule', () => {
  const workout = compileWorkout(getPreset('tabata').config);
  assert.equal(getNextPhaseStartMs(workout, 0), 20000);
  assert.equal(getNextPhaseStartMs(workout, 1), 30000);
  assert.equal(getNextPhaseStartMs(workout, 15), 240000);

  // At 500ms into segment 1 (rest), prev jumps back to segment 0 (start = 0)
  assert.equal(getPrevPhaseStartMs(workout, 20500), 0);
  // At 3000ms into segment 1 (rest), prev restarts segment 1 (start = 20000)
  assert.equal(getPrevPhaseStartMs(workout, 23000), 20000);
  // When done, prev jumps to start of last segment (230000)
  assert.equal(getPrevPhaseStartMs(workout, 240000), 230000);
});

test('work:rest ratio handles zero rest, zero work, exact fractions, and decimals', () => {
  assert.equal(formatWorkRestRatio(600, 0).label, '1 : 0');
  assert.equal(formatWorkRestRatio(0, 60).label, '0 : 1');
  assert.equal(formatWorkRestRatio(160, 80).label, '2 : 1');
  assert.equal(formatWorkRestRatio(960, 720).label, '4 : 3');
  assert.equal(formatWorkRestRatio(137, 91).label, '1.5 : 1');
  assert.equal(formatWorkRestRatio(53, 137).label, '1 : 2.6');
});

test('exercise parsing and round cycling work across multiple rounds and cycles', () => {
  const parsed = parseExerciseList('  Burpees \n Mountain Climbers, , Jump Squats  ');
  assert.deepEqual(parsed, ['Burpees', 'Mountain Climbers', 'Jump Squats']);
  assert.equal(resolveExerciseName(parsed, 1, 1, 4), 'Burpees');
  assert.equal(resolveExerciseName(parsed, 2, 1, 4), 'Mountain Climbers');
  assert.equal(resolveExerciseName(parsed, 3, 1, 4), 'Jump Squats');
  assert.equal(resolveExerciseName(parsed, 4, 1, 4), 'Burpees');
  assert.equal(resolveExerciseName(parsed, 1, 2, 4), 'Mountain Climbers');
  assert.equal(resolveExerciseName([], 1), null);
});

test('duration and remaining time formatters handle sub-hour and multi-hour values', () => {
  assert.equal(formatDurationSec(240), '04:00');
  assert.equal(formatCompactDuration(240), '4:00');
  assert.equal(formatDurationSec(3665), '1:01:05');
  assert.equal(formatCompactDuration(3665), '1:01:05');
  assert.equal(formatRemainingMs(0), '00:00');
  assert.equal(formatRemainingMs(1), '00:01');
  assert.equal(formatRemainingMs(19100), '00:20');
  assert.equal(formatRemainingMs(20000), '00:20');
});

test('validation enforces numeric bounds and detects invalid workouts', () => {
  const base = getPreset('tabata').config;
  assert.equal(validateWorkoutConfig(base).valid, true);
  assert.deepEqual(validateWorkoutConfig({ ...base, prepSec: -1 }), {
    valid: false,
    error: 'errorPrepSec',
  });
  assert.deepEqual(validateWorkoutConfig({ ...base, workSec: 0 }), {
    valid: false,
    error: 'errorWorkSec',
  });
  assert.deepEqual(validateWorkoutConfig({ ...base, restSec: 1801 }), {
    valid: false,
    error: 'errorRestSec',
  });
  assert.deepEqual(validateWorkoutConfig({ ...base, rounds: 51 }), {
    valid: false,
    error: 'errorRounds',
  });
  assert.deepEqual(validateWorkoutConfig({ ...base, cycles: 11 }), {
    valid: false,
    error: 'errorCycles',
  });
  assert.deepEqual(validateWorkoutConfig({ ...base, workSec: 20.5 }), {
    valid: false,
    error: 'errorWorkSec',
  });
  assert.deepEqual(
    validateWorkoutConfig({ ...base, workSec: 3600, rounds: 50, cycles: 2 }),
    { valid: false, error: 'errorTotalDuration' },
  );
});

test('JSON export/import round-trips cleanly and rejects malformed payloads', () => {
  const workout = compileWorkout({
    ...getPreset('tabata').config,
    exercises: ['Burpees', 'Jump Squats'],
  });
  const exported = exportWorkoutJson('My Tabata', workout);
  const rawObj = JSON.parse(exported);
  assert.equal(rawObj.schema, JSON_SCHEMA_ID);
  assert.equal(rawObj.totalDurationSec, 240);

  const imported = parseWorkoutJson(exported);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.name, 'My Tabata');
    assert.equal(imported.config.workSec, 20);
    assert.deepEqual(imported.config.exercises, ['Burpees', 'Jump Squats']);
  }

  assert.deepEqual(parseWorkoutJson('{not-json'), { ok: false, error: 'invalidJson' });
  assert.deepEqual(parseWorkoutJson('[]'), { ok: false, error: 'invalidJson' });
  assert.deepEqual(
    parseWorkoutJson(JSON.stringify({ workSec: 0, restSec: 10, prepSec: 0, rounds: 8 })),
    { ok: false, error: 'errorWorkSec' },
  );

  const summary = formatWorkoutSummary('My Tabata', workout, {
    title: 'Summary',
    total: 'Total',
    work: 'Work',
    rest: 'Rest',
    ratio: 'Ratio',
    rounds: 'Rounds',
    cycles: 'Cycles',
    prep: 'Prep',
    cooldown: 'Cooldown',
    estKcal: 'Energy',
    exercises: 'Exercises',
    kcalUnit: 'kcal',
  });
  assert.ok(summary.includes('4:00'));
  assert.ok(summary.includes('2 : 1'));
  assert.ok(summary.includes('Burpees, Jump Squats'));
});
