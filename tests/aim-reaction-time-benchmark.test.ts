import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AIM_TARGET_COUNT,
  AIM_TARGET_SIZES,
  FALSE_START_PENALTY_MS,
  MAX_HISTORY_RECORDS,
  WAIT_MAX_MS,
  WAIT_MIN_MS,
  buildDistributionCurve,
  classifyReactionTier,
  computeAimStats,
  computeBestStreak,
  computeReactionStats,
  computeWaitDelayMs,
  escapeCsvCell,
  exportHistoryToCsv,
  fasterThanFraction,
  formatResultCardText,
  generateNextTargetPosition,
  historyReducer,
  meanOf,
  medianOf,
  nextDeterministicRandom,
  normalCdf,
  normalPdf,
  reactionLogNormalCdf,
  reactionLogNormalPdf,
  stdDevOf,
  trimmedMeanOf,
  validateReactionTrial,
  type AimSessionRecord,
  type ReactionSessionRecord,
  type ResultCardLabels,
} from '../src/apps/aim-reaction-time-benchmark/benchmark.ts';

function assertClose(actual: number, expected: number, tolerance = 1e-6) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

test('worked example matches exact statistics and percentile curve', () => {
  const trials = [212, 238, 224, 246, 230];
  const stats = computeReactionStats(trials, 1);
  assert.ok(stats);

  assert.equal(stats.count, 5);
  assert.equal(stats.medianMs, 230);
  assert.equal(stats.meanMs, 230);
  assertClose(stats.trimmedMeanMs, 230.66666666666666, 1e-6);
  assert.equal(stats.minMs, 212);
  assert.equal(stats.maxMs, 246);
  assertClose(stats.stdDevMs, 11.661903789690601, 1e-6);
  assert.equal(stats.falseStarts, 1);
  assert.equal(stats.penaltyMs, FALSE_START_PENALTY_MS);
  assert.equal(stats.adjustedMeanMs, 280);
  assertClose(stats.fasterThanFraction * 100, 63.6, 0.05);
  assert.equal(stats.tier, 'average');
});

test('validateReactionTrial enforces bounds and rejects invalid values', () => {
  assert.deepEqual(validateReactionTrial(NaN), { ok: false, error: 'invalid_number' });
  assert.deepEqual(validateReactionTrial(Infinity), { ok: false, error: 'invalid_number' });
  assert.deepEqual(validateReactionTrial(0.5), { ok: false, error: 'too_small' });
  assert.deepEqual(validateReactionTrial(-20), { ok: false, error: 'too_small' });
  assert.deepEqual(validateReactionTrial(10001), { ok: false, error: 'too_large' });
  assert.deepEqual(validateReactionTrial(214.36), { ok: true, value: 214.4 });
  assert.deepEqual(validateReactionTrial(1), { ok: true, value: 1 });
  assert.deepEqual(validateReactionTrial(10000), { ok: true, value: 10000 });
});

test('computeWaitDelayMs maps [0, 1] safely to [1500, 4500]', () => {
  assert.equal(computeWaitDelayMs(0), WAIT_MIN_MS);
  assert.equal(computeWaitDelayMs(1), WAIT_MAX_MS);
  assert.equal(computeWaitDelayMs(0.5), 3000);
  assert.equal(computeWaitDelayMs(-5), WAIT_MIN_MS);
  assert.equal(computeWaitDelayMs(99), WAIT_MAX_MS);
  assert.equal(computeWaitDelayMs(NaN), 3000);
});

test('basic descriptive helpers handle empty, small, and even arrays', () => {
  assert.equal(medianOf([]), 0);
  assert.equal(medianOf([300, 200]), 250);
  assert.equal(medianOf([240, 200, 220]), 220);

  assert.equal(meanOf([]), 0);
  assert.equal(trimmedMeanOf([]), 0);
  assert.equal(trimmedMeanOf([200, 300]), 250);
  assert.equal(trimmedMeanOf([100, 210, 220, 230, 900]), 220);

  assert.equal(stdDevOf([]), 0);
  assert.equal(stdDevOf([250]), 0);
  assertClose(stdDevOf([200, 250, 300]), Math.sqrt(5000 / 3), 1e-6);

  assert.equal(computeReactionStats([]), null);
  assert.equal(computeReactionStats([NaN, -5, 99999]), null);
});

test('computeReactionStats filters invalid entries and clamps falseStarts', () => {
  const stats = computeReactionStats([200, NaN, 220, 240, 15000], -3);
  assert.ok(stats);
  assert.equal(stats.count, 3);
  assert.equal(stats.medianMs, 220);
  assert.equal(stats.falseStarts, 0);
  assert.equal(stats.penaltyMs, 0);
});

test('log-normal human visual reaction distribution matches reference quantiles', () => {
  assertClose(normalPdf(0), 1 / Math.sqrt(2 * Math.PI), 1e-9);
  assertClose(normalCdf(0), 0.5, 1e-7);

  assert.equal(reactionLogNormalPdf(0), 0);
  assert.equal(reactionLogNormalPdf(-10), 0);
  assert.equal(reactionLogNormalCdf(0), 0);

  assertClose(fasterThanFraction(180) * 100, 91.4, 0.05);
  assertClose(fasterThanFraction(250) * 100, 50.0, 0.05);
  assertClose(fasterThanFraction(310) * 100, 18.5, 0.05);

  assert.ok(fasterThanFraction(180) > fasterThanFraction(250));
  assert.ok(fasterThanFraction(250) > fasterThanFraction(310));
});

test('classifyReactionTier matches exact latency boundaries', () => {
  assert.equal(classifyReactionTier(150), 'elite');
  assert.equal(classifyReactionTier(189.9), 'elite');
  assert.equal(classifyReactionTier(190), 'fast');
  assert.equal(classifyReactionTier(229.9), 'fast');
  assert.equal(classifyReactionTier(230), 'average');
  assert.equal(classifyReactionTier(279.9), 'average');
  assert.equal(classifyReactionTier(280), 'relaxed');
  assert.equal(classifyReactionTier(339.9), 'relaxed');
  assert.equal(classifyReactionTier(340), 'slow');
});

test('buildDistributionCurve builds valid SVG paths, markers, and clamped user pin', () => {
  const readyCurve = buildDistributionCurve({ userMs: null });
  assert.equal(readyCurve.userMarker, null);
  assert.equal(readyCurve.markers.length, 3);
  assert.ok(readyCurve.linePath.startsWith('M '));
  assert.ok(readyCurve.areaPath.endsWith(' Z'));
  assert.ok(readyCurve.ticks.some((t) => t.ms === 250));

  const userCurve = buildDistributionCurve({ userMs: 220 });
  assert.ok(userCurve.userMarker);
  assert.equal(userCurve.userMarker.clamped, false);
  assert.equal(userCurve.userMarker.ms, 220);

  const clampedLow = buildDistributionCurve({ userMs: 50 });
  assert.ok(clampedLow.userMarker);
  assert.equal(clampedLow.userMarker.clamped, true);
  assert.equal(clampedLow.userMarker.x, clampedLow.padLeft);

  const clampedHigh = buildDistributionCurve({ userMs: 700 });
  assert.ok(clampedHigh.userMarker);
  assert.equal(clampedHigh.userMarker.clamped, true);
  assert.equal(clampedHigh.userMarker.x, clampedHigh.width - clampedHigh.padRight);
});

test('deterministic target position generator stays bounded and avoids overlap', () => {
  const r1 = nextDeterministicRandom(42);
  const r2 = nextDeterministicRandom(42);
  assert.deepEqual(r1, r2);
  assert.ok(r1.value >= 0 && r1.value < 1);

  const sizePx = AIM_TARGET_SIZES.medium;
  const arenaWidth = 640;
  const arenaHeight = 360;

  const first = generateNextTargetPosition({
    arenaWidth,
    arenaHeight,
    targetSizePx: sizePx,
    seed: 1337,
    previous: null,
  });
  const firstAgain = generateNextTargetPosition({
    arenaWidth,
    arenaHeight,
    targetSizePx: sizePx,
    seed: 1337,
    previous: null,
  });
  assert.deepEqual(first, firstAgain);
  assert.equal(first.distancePx, 0);

  let prev = first;
  for (let i = 0; i < AIM_TARGET_COUNT; i++) {
    const next = generateNextTargetPosition({
      arenaWidth,
      arenaHeight,
      targetSizePx: sizePx,
      seed: prev.nextSeed,
      previous: { cx: prev.cx, cy: prev.cy },
    });
    assert.ok(next.x >= 0 && next.x + next.sizePx <= arenaWidth);
    assert.ok(next.y >= 0 && next.y + next.sizePx <= arenaHeight);
    assert.ok(next.distancePx > 0);
    prev = next;
  }

  // Tiny arena clamps safely without NaN
  const tiny = generateNextTargetPosition({
    arenaWidth: 40,
    arenaHeight: 40,
    targetSizePx: 68,
    seed: 9,
    previous: null,
  });
  assert.ok(Number.isFinite(tiny.x) && Number.isFinite(tiny.y));
  assert.ok(tiny.x >= 0 && tiny.y >= 0);
});

test('computeBestStreak and computeAimStats compute accuracy, TTK, TPS, and px/ms', () => {
  assert.equal(computeBestStreak([]), 0);
  assert.equal(computeBestStreak([false, false]), 0);
  assert.equal(computeBestStreak([true, true, false, true, true, true, false, true]), 3);

  const empty = computeAimStats({
    hits: 0,
    misses: 0,
    hitTimesMs: [],
    distancesPx: [],
    hitFlags: [],
    totalDurationMs: 0,
  });
  assert.equal(empty.accuracy, 0);
  assert.equal(empty.targetsPerSec, 0);
  assert.equal(empty.distanceNormalizedSpeedPxPerMs, 0);
  assert.equal(empty.bestStreak, 0);

  const stats = computeAimStats({
    hits: 4,
    misses: 1,
    hitTimesMs: [400, 500, 300, 400],
    distancesPx: [0, 250, 150, 200],
    hitFlags: [true, true, false, true, true],
    totalDurationMs: 1600,
  });
  assert.equal(stats.totalClicks, 5);
  assertClose(stats.accuracy, 0.8, 1e-6);
  assert.equal(stats.avgTimeToHitMs, 400);
  assert.equal(stats.medianTimeToHitMs, 400);
  assert.equal(stats.minTimeToHitMs, 300);
  assert.equal(stats.maxTimeToHitMs, 500);
  assertClose(stats.targetsPerSec, 2.5, 1e-6);
  assert.equal(stats.totalDistancePx, 600);
  assert.equal(stats.avgDistancePx, 200);
  // Individual speeds: 250/500 = 0.5, 150/300 = 0.5, 200/400 = 0.5 -> mean = 0.5 px/ms
  assertClose(stats.distanceNormalizedSpeedPxPerMs, 0.5, 1e-6);
  assert.equal(stats.bestStreak, 2);
});

test('historyReducer adds, deduplicates, caps, removes, and clears records', () => {
  const mkReaction = (id: string, medianMs: number): ReactionSessionRecord => ({
    id,
    timestampIso: '2026-12-21T00:00:00.000Z',
    kind: 'reaction',
    trialCount: 5,
    medianMs,
    meanMs: medianMs,
    trimmedMeanMs: medianMs,
    minMs: medianMs - 10,
    maxMs: medianMs + 10,
    stdDevMs: 5,
    falseStarts: 0,
    penaltyMs: 0,
    fasterThanFraction: 0.5,
    trialsMs: [medianMs],
  });

  let state = historyReducer([], { type: 'add', record: mkReaction('a', 240) });
  state = historyReducer(state, { type: 'add', record: mkReaction('b', 220) });
  assert.deepEqual(
    state.map((r) => r.id),
    ['b', 'a'],
  );

  // Deduplicate on re-add
  state = historyReducer(state, { type: 'add', record: mkReaction('a', 210) });
  assert.deepEqual(
    state.map((r) => r.id),
    ['a', 'b'],
  );
  assert.equal(state[0].kind === 'reaction' ? state[0].medianMs : 0, 210);

  // Remove single item
  state = historyReducer(state, { type: 'remove', id: 'a' });
  assert.deepEqual(
    state.map((r) => r.id),
    ['b'],
  );

  // Cap at MAX_HISTORY_RECORDS
  for (let i = 0; i < MAX_HISTORY_RECORDS + 10; i++) {
    state = historyReducer(state, { type: 'add', record: mkReaction(`r-${i}`, 250) });
  }
  assert.equal(state.length, MAX_HISTORY_RECORDS);

  // Clear all
  state = historyReducer(state, { type: 'clear' });
  assert.equal(state.length, 0);
});

test('escapeCsvCell neutralizes formulas and quotes RFC 4180 delimiters', () => {
  assert.equal(escapeCsvCell('plain'), 'plain');
  assert.equal(escapeCsvCell('a,b'), '"a,b"');
  assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeCsvCell('+SUM(A1)'), "'+SUM(A1)");
  assert.equal(escapeCsvCell('@cmd'), "'@cmd");
});

test('exportHistoryToCsv and formatResultCardText handle both reaction and aim records', () => {
  const rx: ReactionSessionRecord = {
    id: 'rx-1',
    timestampIso: '2026-12-21T04:00:00.000Z',
    kind: 'reaction',
    trialCount: 5,
    medianMs: 230,
    meanMs: 230,
    trimmedMeanMs: 230.7,
    minMs: 212,
    maxMs: 246,
    stdDevMs: 11.7,
    falseStarts: 1,
    penaltyMs: 50,
    fasterThanFraction: 0.636,
    trialsMs: [212, 238, 224, 246, 230],
  };

  const aim: AimSessionRecord = {
    id: 'aim-1',
    timestampIso: '2026-12-21T04:05:00.000Z',
    kind: 'aim',
    targetSize: 'medium',
    targetSizePx: 48,
    hits: 30,
    misses: 2,
    accuracy: 30 / 32,
    avgTimeToHitMs: 412.5,
    medianTimeToHitMs: 400,
    targetsPerSec: 2.42,
    distanceNormalizedSpeedPxPerMs: 0.68,
    bestStreak: 16,
    totalDurationMs: 12375,
  };

  const csv = exportHistoryToCsv([rx, aim]);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].startsWith('timestamp,mode,config,primary_ms'));
  assert.ok(lines[1].includes(',reaction,5_trials,230.0,'));
  assert.ok(lines[1].includes('212.0;238.0;224.0;246.0;230.0'));
  assert.ok(lines[2].includes(',aim,medium_48px,412.5,'));
  assert.ok(lines[2].includes(',30,2,93.8,2.42,0.68,16,'));

  const labels: ResultCardLabels = {
    titleReaction: 'Visual Reaction',
    titleAim: 'Aim Grid',
    median: 'Median',
    mean: 'Mean',
    trimmedMean: 'Trimmed',
    minMax: 'Min/Max',
    stdDev: 'Sigma',
    falseStarts: 'False starts',
    fasterThan: 'Faster than',
    trials: 'Trials',
    avgTimeToHit: 'Avg TTK',
    accuracy: 'Accuracy',
    hitsMisses: 'Hits/Misses',
    effectiveSpeed: 'Speed',
    distanceSpeed: 'Travel speed',
    bestStreak: 'Best streak',
    msUnit: 'ms',
    tpsUnit: 'targets/s',
    pxPerMsUnit: 'px/ms',
    pxUnit: 'px',
  };

  const rxCard = formatResultCardText(rx, labels);
  assert.ok(rxCard.includes('Median: 230.0 ms'));
  assert.ok(rxCard.includes('Faster than: 63.6%'));

  const aimCard = formatResultCardText(aim, labels);
  assert.ok(aimCard.includes('Aim Grid (48 px)'));
  assert.ok(aimCard.includes('Accuracy: 93.8%'));
  assert.ok(aimCard.includes('Best streak: 16'));
});
