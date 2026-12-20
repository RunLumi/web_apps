import assert from 'node:assert/strict';
import test from 'node:test';
import {
  binomialSeriesWinProbability,
  buildLogisticCurvePoints,
  buildSeriesScorelines,
  calculateSeriesOdds,
  calculateSingleMatch,
  calculateTournamentPerformance,
  expectedScore,
  expectedSeriesGames,
  ratingDiffForProbability,
  solveTournamentPerformanceRating,
} from '../src/apps/elo-rating-calculator/elo.ts';

function assertClose(actual: number, expected: number, eps = 1e-6, message?: string) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    message ?? `Expected ${actual} to be within ${eps} of ${expected}`,
  );
}

test('equal ratings give 50% expected score and ±16 at K=32 with zero-sum balance', () => {
  const win = calculateSingleMatch({
    ratingA: 1500,
    ratingB: 1500,
    kFactorA: 32,
    outcome: 'win',
  });
  assert.equal(win.ok, true);
  if (!win.ok) return;

  assertClose(win.value.expectedA, 0.5, 1e-12);
  assertClose(win.value.expectedB, 0.5, 1e-12);
  assertClose(win.value.deltaA, 16, 1e-12);
  assertClose(win.value.deltaB, -16, 1e-12);
  assertClose(win.value.newRatingA, 1516, 1e-12);
  assertClose(win.value.newRatingB, 1484, 1e-12);
  assertClose(win.value.zeroSumDiff, 0, 1e-12);
  assert.equal(win.value.isZeroSum, true);

  const drawRow = win.value.whatIf.find((row) => row.outcome === 'draw');
  const lossRow = win.value.whatIf.find((row) => row.outcome === 'loss');
  assert.ok(drawRow && lossRow);
  assertClose(drawRow.deltaA, 0, 1e-12);
  assertClose(drawRow.deltaB, 0, 1e-12);
  assertClose(lossRow.deltaA, -16, 1e-12);
  assertClose(lossRow.deltaB, 16, 1e-12);
});

test('400-point gap gives exact 1/11 vs 10/11 expected scores (9.09% / 90.91%)', () => {
  const upset = calculateSingleMatch({
    ratingA: 1400,
    ratingB: 1800,
    kFactorA: 32,
    outcome: 'win',
  });
  assert.equal(upset.ok, true);
  if (!upset.ok) return;

  assertClose(upset.value.expectedA, 1 / 11, 1e-12);
  assertClose(upset.value.expectedB, 10 / 11, 1e-12);
  assertClose(upset.value.deltaA, (32 * 10) / 11, 1e-12);
  assertClose(upset.value.deltaB, (-32 * 10) / 11, 1e-12);
  assertClose(upset.value.zeroSumDiff, 0, 1e-12);
  assert.equal(upset.value.isZeroSum, true);
});

test('independent K-factors yield symmetric expected scores but non-zero-sum deltas', () => {
  const result = calculateSingleMatch({
    ratingA: 1200,
    ratingB: 1500,
    kFactorA: 40,
    kFactorB: 20,
    independentK: true,
    outcome: 'win',
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;

  const expectedA = expectedScore(1200, 1500);
  assertClose(result.value.expectedA + result.value.expectedB, 1, 1e-12);
  assertClose(result.value.deltaA, 40 * (1 - expectedA), 1e-12);
  assertClose(result.value.deltaB, -20 * (1 - expectedA), 1e-12);
  assert.equal(result.value.isZeroSum, false);
  assert.ok(result.value.zeroSumDiff > 0);
});

test('GM showdown preset at K=10 computes small exact deltas', () => {
  const gm = calculateSingleMatch({
    ratingA: 2780,
    ratingB: 2740,
    kFactorA: 10,
    outcome: 'draw',
  });
  assert.equal(gm.ok, true);
  if (!gm.ok) return;

  const expectedA = 1 / (1 + Math.pow(10, -40 / 400));
  assertClose(gm.value.expectedA, expectedA, 1e-12);
  assertClose(gm.value.deltaA, 10 * (0.5 - expectedA), 1e-12);
  assertClose(gm.value.deltaA + gm.value.deltaB, 0, 1e-12);
});

test('TPR binary search converges to exact inverse-logistic root', () => {
  // Symmetric case: 1/2 against {1200, 2000} -> exact TPR is 1600
  const sym = solveTournamentPerformanceRating([1200, 2000], 1);
  assert.equal(sym.status, 'exact');
  assert.ok(sym.rating !== null);
  assertClose(sym.rating, 1600, 1e-9);

  // Asymmetric 5-game tournament: plug solved TPR back into Σ E(TPR, R_i)
  const opponents = [1620, 1710, 1580, 1850, 1740];
  const tourney = calculateTournamentPerformance({
    playerRating: 1650,
    kFactor: 20,
    games: [
      { id: '1', opponentRating: 1620, result: 'win' },
      { id: '2', opponentRating: 1710, result: 'draw' },
      { id: '3', opponentRating: 1580, result: 'win' },
      { id: '4', opponentRating: 1850, result: 'loss' },
      { id: '5', opponentRating: 1740, result: 'win' },
    ],
  });
  assert.equal(tourney.ok, true);
  if (!tourney.ok) return;

  assert.equal(tourney.value.actualScore, 3.5);
  assert.equal(tourney.value.wins, 3);
  assert.equal(tourney.value.draws, 1);
  assert.equal(tourney.value.losses, 1);
  assert.equal(tourney.value.tprStatus, 'exact');
  assert.ok(tourney.value.tprRating !== null);

  const checkSum = opponents.reduce(
    (acc, r) => acc + expectedScore(tourney.value.tprRating!, r),
    0,
  );
  assertClose(checkSum, 3.5, 1e-9);
  assertClose(
    tourney.value.totalDelta,
    20 * (tourney.value.actualScore - tourney.value.expectedScore),
    1e-12,
  );
});

test('TPR flags perfect (100%) and zero (0%) scores cleanly with FIDE ±400 reference', () => {
  const allWins = calculateTournamentPerformance({
    playerRating: 1500,
    kFactor: 20,
    games: [
      { id: '1', opponentRating: 1400, result: 'win' },
      { id: '2', opponentRating: 1600, result: 'win' },
    ],
  });
  assert.equal(allWins.ok, true);
  if (allWins.ok) {
    assert.equal(allWins.value.tprStatus, 'allWins');
    assert.equal(allWins.value.tprRating, null);
    assertClose(allWins.value.fideReferenceTpr, 1900, 1e-9);
  }

  const allLosses = calculateTournamentPerformance({
    playerRating: 1500,
    kFactor: 20,
    games: [
      { id: '1', opponentRating: 1400, result: 'loss' },
      { id: '2', opponentRating: 1600, result: 'loss' },
    ],
  });
  assert.equal(allLosses.ok, true);
  if (allLosses.ok) {
    assert.equal(allLosses.value.tprStatus, 'allLosses');
    assert.equal(allLosses.value.tprRating, null);
    assertClose(allLosses.value.fideReferenceTpr, 1100, 1e-9);
  }
});

test('exact binomial series odds match known Bo3/Bo5/Bo7 values and scorelines sum to 1', () => {
  // 50% per game -> exactly 50% in every odd Best-of-N format
  for (const fmt of [3, 5, 7, 9] as const) {
    assertClose(binomialSeriesWinProbability(0.5, fmt), 0.5, 1e-12);
    const lines = buildSeriesScorelines(0.5, fmt);
    const sum = lines.reduce((acc, row) => acc + row.probability, 0);
    assertClose(sum, 1, 1e-12);
  }

  // 70% single-game win probability: Bo3 = 0.784, Bo5 = 0.83692, Bo7 = 0.873964
  assertClose(binomialSeriesWinProbability(0.7, 3), 0.784, 1e-12);
  assertClose(binomialSeriesWinProbability(0.7, 5), 0.83692, 1e-12);
  assertClose(binomialSeriesWinProbability(0.7, 7), 0.873964, 1e-12);

  // Verify calculateSeriesOdds using exact Elo gap for p = 0.7
  const diff70 = ratingDiffForProbability(0.7);
  assert.ok(diff70 !== null);
  const series = calculateSeriesOdds({
    ratingA: 1500 + diff70,
    ratingB: 1500,
    bestOf: 3,
  });
  assert.equal(series.ok, true);
  if (!series.ok) return;

  assertClose(series.value.singleGameWinProbA, 0.7, 1e-12);
  assertClose(series.value.seriesWinProbA, 0.784, 1e-12);
  assertClose(series.value.seriesWinProbB, 0.216, 1e-12);
  assertClose(expectedSeriesGames(series.value.scorelines), 2 * (0.49 + 0.09) + 3 * (0.294 + 0.126), 1e-12);
});

test('logistic curve points span -800 to +800 symmetrically', () => {
  const pts = buildLogisticCurvePoints();
  assert.equal(pts[0].diff, -800);
  assert.equal(pts[pts.length - 1].diff, 800);
  const mid = pts.find((p) => p.diff === 0);
  assert.ok(mid);
  assertClose(mid.expected, 0.5, 1e-12);
  assertClose(pts[0].expected + pts[pts.length - 1].expected, 1, 1e-12);
  assertClose(pts[0].expected, 1 / 101, 1e-12);
});

test('invalid rating, K-factor, empty/oversized tournament, and invalid series guards', () => {
  assert.deepEqual(
    calculateSingleMatch({ ratingA: -1, ratingB: 1500, kFactorA: 32, outcome: 'win' }),
    { ok: false, error: 'ratingOutOfRange' },
  );
  assert.deepEqual(
    calculateSingleMatch({ ratingA: 1500, ratingB: 5001, kFactorA: 32, outcome: 'win' }),
    { ok: false, error: 'ratingOutOfRange' },
  );
  assert.deepEqual(
    calculateSingleMatch({ ratingA: 1500, ratingB: 1500, kFactorA: 0, outcome: 'win' }),
    { ok: false, error: 'kOutOfRange' },
  );
  assert.deepEqual(
    calculateSingleMatch({ ratingA: 1500, ratingB: 1500, kFactorA: 129, outcome: 'win' }),
    { ok: false, error: 'kOutOfRange' },
  );
  assert.deepEqual(
    calculateSingleMatch({
      ratingA: 1500,
      ratingB: 1500,
      kFactorA: 32,
      kFactorB: 200,
      independentK: true,
      outcome: 'win',
    }),
    { ok: false, error: 'kOutOfRange' },
  );
  assert.deepEqual(
    calculateSingleMatch({ ratingA: Number.NaN, ratingB: 1500, kFactorA: 32, outcome: 'win' }),
    { ok: false, error: 'invalidNumber' },
  );

  assert.deepEqual(
    calculateTournamentPerformance({ playerRating: 1500, kFactor: 20, games: [] }),
    { ok: false, error: 'noGames' },
  );
  assert.deepEqual(
    calculateTournamentPerformance({
      playerRating: 1500,
      kFactor: 20,
      games: Array.from({ length: 31 }, (_, i) => ({
        id: String(i),
        opponentRating: 1500,
        result: 'win' as const,
      })),
    }),
    { ok: false, error: 'tooManyGames' },
  );

  assert.deepEqual(
    calculateSeriesOdds({ ratingA: 1500, ratingB: 1500, bestOf: 4 as 3 }),
    { ok: false, error: 'invalidSeriesLength' },
  );
});
