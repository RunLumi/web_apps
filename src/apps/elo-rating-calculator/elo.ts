export type EloMode = 'single' | 'tournament' | 'series';

export type MatchOutcomeKey = 'win' | 'draw' | 'loss';

export type MatchScore = 1 | 0.5 | 0;

export type SeriesFormat = 3 | 5 | 7 | 9;

export type KFactorPreset = {
  value: number;
  labelKey: string;
};

export type MatchPresetId = 'equal' | 'upset' | 'gm' | 'calibration';

export type MatchPreset = {
  id: MatchPresetId;
  labelKey: string;
  ratingA: number;
  ratingB: number;
  kFactorA: number;
  kFactorB: number;
  independentK: boolean;
  outcome: MatchOutcomeKey;
};

export type EloErrorCode =
  | 'invalidNumber'
  | 'ratingOutOfRange'
  | 'kOutOfRange'
  | 'invalidScore'
  | 'noGames'
  | 'tooManyGames'
  | 'invalidSeriesLength';

export type EloResult<T> = { ok: true; value: T } | { ok: false; error: EloErrorCode };

export const MIN_RATING = 0;
export const MAX_RATING = 5000;
export const MIN_K = 1;
export const MAX_K = 128;
export const DEFAULT_SCALE = 400;
export const MIN_GAMES = 1;
export const MAX_GAMES = 30;
export const CURVE_MIN_DIFF = -800;
export const CURVE_MAX_DIFF = 800;
export const CURVE_STEP = 20;

export const MODE_ORDER: readonly EloMode[] = ['single', 'tournament', 'series'];

export const SERIES_FORMATS: readonly SeriesFormat[] = [3, 5, 7, 9];

export const OUTCOME_SCORES: Readonly<Record<MatchOutcomeKey, MatchScore>> = {
  win: 1,
  draw: 0.5,
  loss: 0,
};

export const K_PRESETS: readonly KFactorPreset[] = [
  { value: 10, labelKey: 'kPreset10' },
  { value: 16, labelKey: 'kPreset16' },
  { value: 20, labelKey: 'kPreset20' },
  { value: 24, labelKey: 'kPreset24' },
  { value: 32, labelKey: 'kPreset32' },
  { value: 40, labelKey: 'kPreset40' },
];

export const MATCH_PRESETS: readonly MatchPreset[] = [
  {
    id: 'equal',
    labelKey: 'presetEqual',
    ratingA: 1500,
    ratingB: 1500,
    kFactorA: 32,
    kFactorB: 32,
    independentK: false,
    outcome: 'win',
  },
  {
    id: 'upset',
    labelKey: 'presetUpset',
    ratingA: 1400,
    ratingB: 1800,
    kFactorA: 32,
    kFactorB: 32,
    independentK: false,
    outcome: 'win',
  },
  {
    id: 'gm',
    labelKey: 'presetGm',
    ratingA: 2780,
    ratingB: 2740,
    kFactorA: 10,
    kFactorB: 10,
    independentK: false,
    outcome: 'win',
  },
  {
    id: 'calibration',
    labelKey: 'presetCalibration',
    ratingA: 1200,
    ratingB: 1500,
    kFactorA: 40,
    kFactorB: 20,
    independentK: true,
    outcome: 'win',
  },
];

export type SingleMatchInput = {
  ratingA: number;
  ratingB: number;
  kFactorA: number;
  kFactorB?: number;
  independentK?: boolean;
  outcome: MatchOutcomeKey;
  scale?: number;
};

export type WhatIfRow = {
  outcome: MatchOutcomeKey;
  scoreA: MatchScore;
  scoreB: MatchScore;
  deltaA: number;
  newRatingA: number;
  deltaB: number;
  newRatingB: number;
  zeroSumDiff: number;
  isZeroSum: boolean;
};

export type SingleMatchOutput = {
  ratingA: number;
  ratingB: number;
  ratingDiff: number;
  kFactorA: number;
  kFactorB: number;
  independentK: boolean;
  outcome: MatchOutcomeKey;
  scoreA: MatchScore;
  scoreB: MatchScore;
  expectedA: number;
  expectedB: number;
  deltaA: number;
  newRatingA: number;
  deltaB: number;
  newRatingB: number;
  zeroSumDiff: number;
  isZeroSum: boolean;
  oddsRatioA: number;
  whatIf: readonly WhatIfRow[];
};

export type TournamentGameInput = {
  id: string;
  opponentRating: number;
  result: MatchOutcomeKey;
};

export type TournamentInput = {
  playerRating: number;
  kFactor: number;
  games: readonly TournamentGameInput[];
  scale?: number;
};

export type TournamentGameOutput = {
  id: string;
  index: number;
  opponentRating: number;
  result: MatchOutcomeKey;
  score: MatchScore;
  expected: number;
  delta: number;
};

export type TprStatus = 'exact' | 'allWins' | 'allLosses';

export type TournamentOutput = {
  playerRating: number;
  kFactor: number;
  totalGames: number;
  wins: number;
  draws: number;
  losses: number;
  actualScore: number;
  expectedScore: number;
  scoreFraction: number;
  expectedFraction: number;
  performanceDiff: number;
  totalDelta: number;
  newRating: number;
  averageOpponentRating: number;
  tprStatus: TprStatus;
  tprRating: number | null;
  fideReferenceTpr: number;
  games: readonly TournamentGameOutput[];
};

export type SeriesInput = {
  ratingA: number;
  ratingB: number;
  bestOf: SeriesFormat;
  scale?: number;
};

export type ScorelineOutcome = {
  winner: 'a' | 'b';
  scoreA: number;
  scoreB: number;
  gamesPlayed: number;
  probability: number;
};

export type SeriesComparisonRow = {
  bestOf: SeriesFormat;
  winsNeeded: number;
  winProbabilityA: number;
  winProbabilityB: number;
  expectedGames: number;
};

export type SeriesOutput = {
  ratingA: number;
  ratingB: number;
  ratingDiff: number;
  bestOf: SeriesFormat;
  winsNeeded: number;
  singleGameWinProbA: number;
  singleGameWinProbB: number;
  seriesWinProbA: number;
  seriesWinProbB: number;
  expectedGames: number;
  scorelines: readonly ScorelineOutcome[];
  comparison: readonly SeriesComparisonRow[];
};

export type CurvePoint = {
  diff: number;
  expected: number;
};

export const DEFAULT_TOURNAMENT_GAMES: readonly TournamentGameInput[] = [
  { id: 'game-1', opponentRating: 1620, result: 'win' },
  { id: 'game-2', opponentRating: 1710, result: 'draw' },
  { id: 'game-3', opponentRating: 1580, result: 'win' },
  { id: 'game-4', opponentRating: 1850, result: 'loss' },
  { id: 'game-5', opponentRating: 1740, result: 'win' },
];

export const DEFAULT_SINGLE_INPUT: SingleMatchInput = {
  ratingA: 1500,
  ratingB: 1500,
  kFactorA: 32,
  kFactorB: 32,
  independentK: false,
  outcome: 'win',
};

export function isValidRating(rating: number): boolean {
  return Number.isFinite(rating) && rating >= MIN_RATING && rating <= MAX_RATING;
}

export function isValidK(k: number): boolean {
  return Number.isFinite(k) && k >= MIN_K && k <= MAX_K;
}

export function isValidSeriesFormat(n: number): n is SeriesFormat {
  return n === 3 || n === 5 || n === 7 || n === 9;
}

/**
 * Computes Elo expected score E_A = 1 / (1 + 10^((R_B - R_A) / scale)).
 */
export function expectedScore(
  ratingA: number,
  ratingB: number,
  scale: number = DEFAULT_SCALE,
): number {
  const exponent = (ratingB - ratingA) / scale;
  return 1 / (1 + Math.pow(10, exponent));
}

/**
 * Closed-form inverse logistic curve: returns rating difference (R_A - R_B)
 * corresponding to a win probability in (0, 1).
 */
export function ratingDiffForProbability(
  prob: number,
  scale: number = DEFAULT_SCALE,
): number | null {
  if (!Number.isFinite(prob) || prob <= 0 || prob >= 1) return null;
  return -scale * Math.log10(1 / prob - 1);
}

/**
 * Raw Elo rating delta Δ = K * (S - E).
 */
export function ratingDelta(kFactor: number, actual: number, expected: number): number {
  return kFactor * (actual - expected);
}

/**
 * Exact single-match Elo calculation with independent or shared K-factor,
 * win/draw/loss what-if table for both players, and zero-sum verification.
 */
export function calculateSingleMatch(input: SingleMatchInput): EloResult<SingleMatchOutput> {
  const scale = input.scale ?? DEFAULT_SCALE;
  if (
    !Number.isFinite(input.ratingA) ||
    !Number.isFinite(input.ratingB) ||
    !Number.isFinite(input.kFactorA) ||
    !Number.isFinite(scale) ||
    scale <= 0
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (!isValidRating(input.ratingA) || !isValidRating(input.ratingB)) {
    return { ok: false, error: 'ratingOutOfRange' };
  }

  if (!isValidK(input.kFactorA)) {
    return { ok: false, error: 'kOutOfRange' };
  }

  const independentK = Boolean(input.independentK);
  const kFactorB = independentK ? (input.kFactorB ?? input.kFactorA) : input.kFactorA;
  if (!Number.isFinite(kFactorB)) {
    return { ok: false, error: 'invalidNumber' };
  }
  if (!isValidK(kFactorB)) {
    return { ok: false, error: 'kOutOfRange' };
  }

  const scoreA = OUTCOME_SCORES[input.outcome];
  if (scoreA === undefined) {
    return { ok: false, error: 'invalidScore' };
  }
  const scoreB = (1 - scoreA) as MatchScore;

  const expectedA = expectedScore(input.ratingA, input.ratingB, scale);
  const expectedB = 1 - expectedA;

  const outcomes: readonly MatchOutcomeKey[] = ['win', 'draw', 'loss'];
  const whatIf: WhatIfRow[] = outcomes.map((key) => {
    const sA = OUTCOME_SCORES[key];
    const sB = (1 - sA) as MatchScore;
    const dA = ratingDelta(input.kFactorA, sA, expectedA);
    const dB = ratingDelta(kFactorB, sB, expectedB);
    const zeroSumDiff = dA + dB;
    return {
      outcome: key,
      scoreA: sA,
      scoreB: sB,
      deltaA: dA,
      newRatingA: input.ratingA + dA,
      deltaB: dB,
      newRatingB: input.ratingB + dB,
      zeroSumDiff,
      isZeroSum: Math.abs(zeroSumDiff) < 1e-9,
    };
  });

  const selected = whatIf.find((row) => row.outcome === input.outcome)!;

  return {
    ok: true,
    value: {
      ratingA: input.ratingA,
      ratingB: input.ratingB,
      ratingDiff: input.ratingA - input.ratingB,
      kFactorA: input.kFactorA,
      kFactorB,
      independentK,
      outcome: input.outcome,
      scoreA,
      scoreB,
      expectedA,
      expectedB,
      deltaA: selected.deltaA,
      newRatingA: selected.newRatingA,
      deltaB: selected.deltaB,
      newRatingB: selected.newRatingB,
      zeroSumDiff: selected.zeroSumDiff,
      isZeroSum: selected.isZeroSum,
      oddsRatioA: expectedB > 0 ? expectedA / expectedB : Number.POSITIVE_INFINITY,
      whatIf,
    },
  };
}

/**
 * Exact binary-search inverse logistic curve solver for Tournament Performance Rating (TPR).
 * Solves Σ 1 / (1 + 10^((R_i - R) / scale)) = actualScore.
 */
export function solveTournamentPerformanceRating(
  opponentRatings: readonly number[],
  actualScore: number,
  scale: number = DEFAULT_SCALE,
): { status: TprStatus; rating: number | null } {
  const total = opponentRatings.length;
  if (total === 0) {
    return { status: 'allLosses', rating: null };
  }
  if (actualScore >= total - 1e-12) {
    return { status: 'allWins', rating: null };
  }
  if (actualScore <= 1e-12) {
    return { status: 'allLosses', rating: null };
  }

  let minOpp = opponentRatings[0];
  let maxOpp = opponentRatings[0];
  for (let i = 1; i < opponentRatings.length; i += 1) {
    const r = opponentRatings[i];
    if (r < minOpp) minOpp = r;
    if (r > maxOpp) maxOpp = r;
  }

  const evalExpected = (candidate: number): number => {
    let sum = 0;
    for (let i = 0; i < opponentRatings.length; i += 1) {
      sum += expectedScore(candidate, opponentRatings[i], scale);
    }
    return sum;
  };

  let lo = minOpp - scale * 10;
  let hi = maxOpp + scale * 10;

  while (evalExpected(lo) > actualScore) lo -= scale * 5;
  while (evalExpected(hi) < actualScore) hi += scale * 5;

  for (let iter = 0; iter < 80; iter += 1) {
    const mid = (lo + hi) * 0.5;
    if (evalExpected(mid) < actualScore) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return { status: 'exact', rating: (lo + hi) * 0.5 };
}

/**
 * Multi-game / tournament performance calculator (up to 30 games).
 */
export function calculateTournamentPerformance(
  input: TournamentInput,
): EloResult<TournamentOutput> {
  const scale = input.scale ?? DEFAULT_SCALE;
  if (!Number.isFinite(input.playerRating) || !Number.isFinite(input.kFactor) || scale <= 0) {
    return { ok: false, error: 'invalidNumber' };
  }
  if (!isValidRating(input.playerRating)) {
    return { ok: false, error: 'ratingOutOfRange' };
  }
  if (!isValidK(input.kFactor)) {
    return { ok: false, error: 'kOutOfRange' };
  }
  if (input.games.length < MIN_GAMES) {
    return { ok: false, error: 'noGames' };
  }
  if (input.games.length > MAX_GAMES) {
    return { ok: false, error: 'tooManyGames' };
  }

  let wins = 0;
  let draws = 0;
  let losses = 0;
  let actualScore = 0;
  let totalExpected = 0;
  let opponentSum = 0;
  const opponentRatings: number[] = [];
  const games: TournamentGameOutput[] = [];

  for (let i = 0; i < input.games.length; i += 1) {
    const g = input.games[i];
    if (!Number.isFinite(g.opponentRating)) {
      return { ok: false, error: 'invalidNumber' };
    }
    if (!isValidRating(g.opponentRating)) {
      return { ok: false, error: 'ratingOutOfRange' };
    }
    const score = OUTCOME_SCORES[g.result];
    if (score === undefined) {
      return { ok: false, error: 'invalidScore' };
    }

    if (g.result === 'win') wins += 1;
    else if (g.result === 'draw') draws += 1;
    else losses += 1;

    const exp = expectedScore(input.playerRating, g.opponentRating, scale);
    const delta = ratingDelta(input.kFactor, score, exp);

    actualScore += score;
    totalExpected += exp;
    opponentSum += g.opponentRating;
    opponentRatings.push(g.opponentRating);

    games.push({
      id: g.id,
      index: i + 1,
      opponentRating: g.opponentRating,
      result: g.result,
      score,
      expected: exp,
      delta,
    });
  }

  const totalGames = games.length;
  const averageOpponentRating = opponentSum / totalGames;
  const performanceDiff = actualScore - totalExpected;
  const totalDelta = input.kFactor * performanceDiff;
  const tpr = solveTournamentPerformanceRating(opponentRatings, actualScore, scale);

  const fideReferenceTpr =
    tpr.status === 'allWins'
      ? averageOpponentRating + scale
      : tpr.status === 'allLosses'
        ? averageOpponentRating - scale
        : (tpr.rating ?? averageOpponentRating);

  return {
    ok: true,
    value: {
      playerRating: input.playerRating,
      kFactor: input.kFactor,
      totalGames,
      wins,
      draws,
      losses,
      actualScore,
      expectedScore: totalExpected,
      scoreFraction: actualScore / totalGames,
      expectedFraction: totalExpected / totalGames,
      performanceDiff,
      totalDelta,
      newRating: input.playerRating + totalDelta,
      averageOpponentRating,
      tprStatus: tpr.status,
      tprRating: tpr.rating,
      fideReferenceTpr,
      games,
    },
  };
}

/**
 * Exact binomial coefficient C(n, k) for small integers.
 */
export function binomialCoefficient(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  const m = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= m; i += 1) {
    result = (result * (n - m + i)) / i;
  }
  return result;
}

/**
 * Exact binomial probability of winning a Best-of-N series given single-game win probability p.
 * P(win BoN) = Σ_{k=winsNeeded..N} C(N, k) p^k (1 - p)^(N - k)
 */
export function binomialSeriesWinProbability(gameWinProb: number, bestOf: SeriesFormat): number {
  const winsNeeded = (bestOf + 1) / 2;
  const q = 1 - gameWinProb;
  let total = 0;
  for (let k = winsNeeded; k <= bestOf; k += 1) {
    total += binomialCoefficient(bestOf, k) * Math.pow(gameWinProb, k) * Math.pow(q, bestOf - k);
  }
  return total;
}

/**
 * Computes exact scoreline distribution for a Best-of-N series.
 */
export function buildSeriesScorelines(
  gameWinProbA: number,
  bestOf: SeriesFormat,
): readonly ScorelineOutcome[] {
  const winsNeeded = (bestOf + 1) / 2;
  const q = 1 - gameWinProbA;
  const outcomes: ScorelineOutcome[] = [];

  for (let losses = 0; losses < winsNeeded; losses += 1) {
    const gamesPlayed = winsNeeded + losses;
    const prob =
      binomialCoefficient(gamesPlayed - 1, losses) *
      Math.pow(gameWinProbA, winsNeeded) *
      Math.pow(q, losses);
    outcomes.push({
      winner: 'a',
      scoreA: winsNeeded,
      scoreB: losses,
      gamesPlayed,
      probability: prob,
    });
  }

  for (let wins = winsNeeded - 1; wins >= 0; wins -= 1) {
    const gamesPlayed = winsNeeded + wins;
    const prob =
      binomialCoefficient(gamesPlayed - 1, wins) *
      Math.pow(q, winsNeeded) *
      Math.pow(gameWinProbA, wins);
    outcomes.push({
      winner: 'b',
      scoreA: wins,
      scoreB: winsNeeded,
      gamesPlayed,
      probability: prob,
    });
  }

  return outcomes;
}

/**
 * Computes expected number of games played in a Best-of-N series.
 */
export function expectedSeriesGames(scorelines: readonly ScorelineOutcome[]): number {
  let sum = 0;
  for (const row of scorelines) {
    sum += row.gamesPlayed * row.probability;
  }
  return sum;
}

/**
 * Best-of-N series probability calculator with cross-format Bo3/Bo5/Bo7/Bo9 comparison.
 */
export function calculateSeriesOdds(input: SeriesInput): EloResult<SeriesOutput> {
  const scale = input.scale ?? DEFAULT_SCALE;
  if (!Number.isFinite(input.ratingA) || !Number.isFinite(input.ratingB) || scale <= 0) {
    return { ok: false, error: 'invalidNumber' };
  }
  if (!isValidRating(input.ratingA) || !isValidRating(input.ratingB)) {
    return { ok: false, error: 'ratingOutOfRange' };
  }
  if (!isValidSeriesFormat(input.bestOf)) {
    return { ok: false, error: 'invalidSeriesLength' };
  }

  const singleGameWinProbA = expectedScore(input.ratingA, input.ratingB, scale);
  const singleGameWinProbB = 1 - singleGameWinProbA;

  const comparison: SeriesComparisonRow[] = SERIES_FORMATS.map((fmt) => {
    const lines = buildSeriesScorelines(singleGameWinProbA, fmt);
    const probA = binomialSeriesWinProbability(singleGameWinProbA, fmt);
    return {
      bestOf: fmt,
      winsNeeded: (fmt + 1) / 2,
      winProbabilityA: probA,
      winProbabilityB: 1 - probA,
      expectedGames: expectedSeriesGames(lines),
    };
  });

  const scorelines = buildSeriesScorelines(singleGameWinProbA, input.bestOf);
  const selectedComparison = comparison.find((row) => row.bestOf === input.bestOf)!;

  return {
    ok: true,
    value: {
      ratingA: input.ratingA,
      ratingB: input.ratingB,
      ratingDiff: input.ratingA - input.ratingB,
      bestOf: input.bestOf,
      winsNeeded: selectedComparison.winsNeeded,
      singleGameWinProbA,
      singleGameWinProbB,
      seriesWinProbA: selectedComparison.winProbabilityA,
      seriesWinProbB: selectedComparison.winProbabilityB,
      expectedGames: selectedComparison.expectedGames,
      scorelines,
      comparison,
    },
  };
}

/**
 * Generates sample points along the Elo logistic expected-score curve
 * from minDiff to maxDiff (inclusive) for SVG plotting.
 */
export function buildLogisticCurvePoints(
  minDiff: number = CURVE_MIN_DIFF,
  maxDiff: number = CURVE_MAX_DIFF,
  step: number = CURVE_STEP,
  scale: number = DEFAULT_SCALE,
): readonly CurvePoint[] {
  const points: CurvePoint[] = [];
  for (let diff = minDiff; diff <= maxDiff; diff += step) {
    points.push({
      diff,
      expected: expectedScore(diff, 0, scale),
    });
  }
  return points;
}

function fmtSigned(value: number, digits = 2): string {
  const fixed = Math.abs(value).toFixed(digits);
  if (Math.abs(value) < Math.pow(10, -digits) * 0.5) return fixed;
  return value >= 0 ? `+${fixed}` : `-${fixed}`;
}

export function buildSingleSummary(
  result: SingleMatchOutput,
  labels: {
    heading: string;
    playerA: string;
    playerB: string;
    ratingDiff: string;
    expectedLabel: string;
    outcomeLabel: string;
    deltaLabel: string;
    newRatingLabel: string;
    zeroSumLabel: string;
    kLabel: string;
  },
): string {
  return [
    labels.heading,
    `${labels.playerA}: ${result.ratingA.toFixed(1)} (${labels.kLabel}=${result.kFactorA})`,
    `${labels.playerB}: ${result.ratingB.toFixed(1)} (${labels.kLabel}=${result.kFactorB})`,
    `${labels.ratingDiff}: ${fmtSigned(result.ratingDiff, 1)}`,
    `${labels.expectedLabel}: ${(result.expectedA * 100).toFixed(2)}% / ${(result.expectedB * 100).toFixed(2)}%`,
    `${labels.outcomeLabel}: ${result.scoreA} - ${result.scoreB}`,
    `${labels.playerA} ${labels.deltaLabel}: ${fmtSigned(result.deltaA, 2)} -> ${labels.newRatingLabel}: ${result.newRatingA.toFixed(2)}`,
    `${labels.playerB} ${labels.deltaLabel}: ${fmtSigned(result.deltaB, 2)} -> ${labels.newRatingLabel}: ${result.newRatingB.toFixed(2)}`,
    `${labels.zeroSumLabel}: ${fmtSigned(result.zeroSumDiff, 4)}`,
  ].join('\n');
}

export function buildTournamentSummary(
  result: TournamentOutput,
  labels: {
    heading: string;
    playerRating: string;
    kLabel: string;
    gamesLabel: string;
    winShort: string;
    drawShort: string;
    lossShort: string;
    avgOppLabel: string;
    actualScoreLabel: string;
    expectedScoreLabel: string;
    deltaLabel: string;
    newRatingLabel: string;
    tprLabel: string;
    allWinsNote: string;
    allLossesNote: string;
  },
): string {
  const tprText =
    result.tprStatus === 'exact' && result.tprRating !== null
      ? result.tprRating.toFixed(1)
      : result.tprStatus === 'allWins'
        ? labels.allWinsNote.replace('{val}', result.fideReferenceTpr.toFixed(1))
        : labels.allLossesNote.replace('{val}', result.fideReferenceTpr.toFixed(1));

  return [
    labels.heading,
    `${labels.playerRating}: ${result.playerRating.toFixed(1)} (${labels.kLabel}=${result.kFactor})`,
    `${labels.gamesLabel}: ${result.totalGames} (${result.wins}${labels.winShort} / ${result.draws}${labels.drawShort} / ${result.losses}${labels.lossShort})`,
    `${labels.avgOppLabel}: ${result.averageOpponentRating.toFixed(1)}`,
    `${labels.actualScoreLabel}: ${result.actualScore.toFixed(1)} / ${result.totalGames} (${(result.scoreFraction * 100).toFixed(2)}%)`,
    `${labels.expectedScoreLabel}: ${result.expectedScore.toFixed(2)} / ${result.totalGames} (${(result.expectedFraction * 100).toFixed(2)}%)`,
    `${labels.deltaLabel}: ${fmtSigned(result.totalDelta, 2)}`,
    `${labels.newRatingLabel}: ${result.newRating.toFixed(2)}`,
    `${labels.tprLabel}: ${tprText}`,
  ].join('\n');
}
