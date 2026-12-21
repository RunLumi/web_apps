export type OperationId = 'add' | 'sub' | 'mul' | 'div' | 'pct' | 'sq';

export type DifficultyId = 'warmup' | 'standard' | 'sharp' | 'quant' | 'custom';

export type DrillMode = 'timed' | 'fixed';

export type OperandRange = {
  min: number;
  max: number;
};

export type DrillConfig = {
  operations: OperationId[];
  difficulty: DifficultyId;
  mode: DrillMode;
  durationSeconds: number;
  questionCount: number;
  nonNegativeSub: boolean;
  autoSubmit: boolean;
  addSubRange: OperandRange;
  mulDivLeftRange: OperandRange;
  mulDivRightRange: OperandRange;
  pctMaxBase: number;
  squareRange: OperandRange;
  seed: number;
};

export type ConfigErrorKey =
  | 'errNoOperations'
  | 'errDurationBounds'
  | 'errQuestionCountBounds'
  | 'errAddSubRange'
  | 'errMulDivLeftRange'
  | 'errMulDivRightRange'
  | 'errPctMaxBase'
  | 'errSquareRange'
  | 'errSeedBounds';

export type StrategyHintKey =
  | 'hintAddRound'
  | 'hintAddSplit'
  | 'hintSubCountUp'
  | 'hintSubSplit'
  | 'hintMulSplit'
  | 'hintMulNearBase'
  | 'hintDivInvert'
  | 'hintPctAnchor'
  | 'hintSqIdentity';

export type StrategyHint = {
  key: StrategyHintKey;
  params: Record<string, number>;
};

export type DrillProblem = {
  id: number;
  op: OperationId;
  a: number;
  b: number;
  answer: number;
  symbol: string;
  hint: StrategyHint;
};

export type InputCheckStatus =
  | 'empty'
  | 'incomplete'
  | 'invalid'
  | 'auto-correct'
  | 'match-wait-enter'
  | 'mismatch';

export type AttemptRecord = {
  problem: DrillProblem;
  submittedRaw: string;
  submittedValue: number | null;
  correct: boolean;
  skipped: boolean;
  elapsedMs: number;
};

export type OperationBreakdown = {
  op: OperationId;
  total: number;
  correct: number;
  wrong: number;
  accuracy: number;
  avgTimeMs: number;
};

export type SessionAnalytics = {
  totalAnswered: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  accuracy: number;
  ppm: number;
  rawPpm: number;
  avgTimeMs: number;
  avgCorrectTimeMs: number;
  bestStreak: number;
  speedRating: number;
  elapsedTotalMs: number;
  perOperation: OperationBreakdown[];
  reviewQueue: AttemptRecord[];
  weakSpots: DrillProblem[];
};

export type SessionSummary = {
  id: number;
  timestampIso: string;
  mode: DrillMode;
  difficulty: DifficultyId;
  operations: OperationId[];
  correctCount: number;
  totalAnswered: number;
  accuracy: number;
  ppm: number;
  avgTimeMs: number;
  bestStreak: number;
  speedRating: number;
  elapsedTotalMs: number;
};

export type SessionHistoryAction =
  | { type: 'add'; session: SessionSummary }
  | { type: 'remove'; id: number }
  | { type: 'clear' };

export const ALL_OPERATIONS: readonly OperationId[] = ['add', 'sub', 'mul', 'div', 'pct', 'sq'];

export const OPERATION_SYMBOLS: Record<OperationId, string> = {
  add: '+',
  sub: '−',
  mul: '×',
  div: '÷',
  pct: '%',
  sq: 'n²',
};

export const TIMED_DURATIONS: readonly number[] = [30, 60, 120];
export const FIXED_COUNTS: readonly number[] = [10, 20, 50];
export const MAX_HISTORY_ITEMS = 50;
export const DEFAULT_SEED = 43701;

export const MIN_DURATION_SECONDS = 10;
export const MAX_DURATION_SECONDS = 600;
export const MIN_QUESTION_COUNT = 5;
export const MAX_QUESTION_COUNT = 100;
export const MAX_ADD_SUB = 9999;
export const MAX_MUL_LEFT = 999;
export const MAX_MUL_RIGHT = 99;
export const MIN_PCT_BASE = 20;
export const MAX_PCT_BASE = 10000;
export const MAX_SQUARE_N = 100;
export const MAX_SEED = 999999999;

export type DifficultyPreset = {
  id: Exclude<DifficultyId, 'custom'>;
  operations: OperationId[];
  addSubRange: OperandRange;
  mulDivLeftRange: OperandRange;
  mulDivRightRange: OperandRange;
  pctMaxBase: number;
  squareRange: OperandRange;
  ratingWeight: number;
};

export const DIFFICULTY_PRESETS: Record<Exclude<DifficultyId, 'custom'>, DifficultyPreset> = {
  warmup: {
    id: 'warmup',
    operations: ['add', 'sub', 'mul', 'div'],
    addSubRange: { min: 1, max: 12 },
    mulDivLeftRange: { min: 1, max: 12 },
    mulDivRightRange: { min: 1, max: 12 },
    pctMaxBase: 100,
    squareRange: { min: 2, max: 12 },
    ratingWeight: 0.85,
  },
  standard: {
    id: 'standard',
    operations: ['add', 'sub', 'mul', 'div'],
    addSubRange: { min: 2, max: 100 },
    mulDivLeftRange: { min: 2, max: 100 },
    mulDivRightRange: { min: 2, max: 12 },
    pctMaxBase: 200,
    squareRange: { min: 2, max: 20 },
    ratingWeight: 1.0,
  },
  sharp: {
    id: 'sharp',
    operations: ['add', 'sub', 'mul', 'div', 'pct', 'sq'],
    addSubRange: { min: 11, max: 999 },
    mulDivLeftRange: { min: 3, max: 99 },
    mulDivRightRange: { min: 2, max: 25 },
    pctMaxBase: 500,
    squareRange: { min: 11, max: 35 },
    ratingWeight: 1.25,
  },
  quant: {
    id: 'quant',
    operations: ['add', 'sub', 'mul', 'div', 'pct', 'sq'],
    addSubRange: { min: 25, max: 999 },
    mulDivLeftRange: { min: 12, max: 99 },
    mulDivRightRange: { min: 3, max: 25 },
    pctMaxBase: 1000,
    squareRange: { min: 12, max: 50 },
    ratingWeight: 1.45,
  },
};

const PCT_RATES: Record<DifficultyId, readonly number[]> = {
  warmup: [10, 20, 25, 50, 75, 100],
  standard: [5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 80, 90],
  sharp: [5, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 60, 65, 70, 75, 80, 85, 90, 95],
  quant: [4, 5, 6, 8, 10, 12, 15, 16, 18, 20, 24, 25, 30, 35, 40, 45, 50, 60, 65, 75, 80, 85, 90, 95, 125],
  custom: [5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 80, 90],
};

export function createDefaultConfig(): DrillConfig {
  const preset = DIFFICULTY_PRESETS.standard;
  return {
    operations: [...preset.operations],
    difficulty: 'standard',
    mode: 'timed',
    durationSeconds: 120,
    questionCount: 20,
    nonNegativeSub: true,
    autoSubmit: true,
    addSubRange: { ...preset.addSubRange },
    mulDivLeftRange: { ...preset.mulDivLeftRange },
    mulDivRightRange: { ...preset.mulDivRightRange },
    pctMaxBase: preset.pctMaxBase,
    squareRange: { ...preset.squareRange },
    seed: DEFAULT_SEED,
  };
}

export function applyDifficultyPreset(
  config: DrillConfig,
  difficulty: Exclude<DifficultyId, 'custom'>,
): DrillConfig {
  const preset = DIFFICULTY_PRESETS[difficulty];
  return {
    ...config,
    difficulty,
    operations: [...preset.operations],
    addSubRange: { ...preset.addSubRange },
    mulDivLeftRange: { ...preset.mulDivLeftRange },
    mulDivRightRange: { ...preset.mulDivRightRange },
    pctMaxBase: preset.pctMaxBase,
    squareRange: { ...preset.squareRange },
  };
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/**
 * Deterministic 32-bit PRNG (Mulberry32). Returns values in [0, 1).
 */
export function createRng(seed: number): () => number {
  let state = (Math.trunc(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(rng: () => number, min: number, max: number): number {
  const lo = Math.min(Math.trunc(min), Math.trunc(max));
  const hi = Math.max(Math.trunc(min), Math.trunc(max));
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function isValidIntRange(range: OperandRange, minBound: number, maxBound: number): boolean {
  return (
    Number.isInteger(range.min) &&
    Number.isInteger(range.max) &&
    range.min >= minBound &&
    range.max <= maxBound &&
    range.min <= range.max
  );
}

export function validateConfig(
  config: DrillConfig,
): { ok: true; config: DrillConfig } | { ok: false; errorKey: ConfigErrorKey } {
  if (!config.operations || config.operations.length === 0) {
    return { ok: false, errorKey: 'errNoOperations' };
  }
  if (
    !Number.isInteger(config.durationSeconds) ||
    config.durationSeconds < MIN_DURATION_SECONDS ||
    config.durationSeconds > MAX_DURATION_SECONDS
  ) {
    return { ok: false, errorKey: 'errDurationBounds' };
  }
  if (
    !Number.isInteger(config.questionCount) ||
    config.questionCount < MIN_QUESTION_COUNT ||
    config.questionCount > MAX_QUESTION_COUNT
  ) {
    return { ok: false, errorKey: 'errQuestionCountBounds' };
  }
  if (!isValidIntRange(config.addSubRange, 0, MAX_ADD_SUB)) {
    return { ok: false, errorKey: 'errAddSubRange' };
  }
  if (!isValidIntRange(config.mulDivLeftRange, 1, MAX_MUL_LEFT)) {
    return { ok: false, errorKey: 'errMulDivLeftRange' };
  }
  if (!isValidIntRange(config.mulDivRightRange, 1, MAX_MUL_RIGHT)) {
    return { ok: false, errorKey: 'errMulDivRightRange' };
  }
  if (
    !Number.isInteger(config.pctMaxBase) ||
    config.pctMaxBase < MIN_PCT_BASE ||
    config.pctMaxBase > MAX_PCT_BASE
  ) {
    return { ok: false, errorKey: 'errPctMaxBase' };
  }
  if (!isValidIntRange(config.squareRange, 1, MAX_SQUARE_N)) {
    return { ok: false, errorKey: 'errSquareRange' };
  }
  if (!Number.isInteger(config.seed) || config.seed < 0 || config.seed > MAX_SEED) {
    return { ok: false, errorKey: 'errSeedBounds' };
  }

  const dedupedOps = ALL_OPERATIONS.filter((op) => config.operations.includes(op));
  if (dedupedOps.length === 0) {
    return { ok: false, errorKey: 'errNoOperations' };
  }

  return {
    ok: true,
    config: {
      ...config,
      operations: dedupedOps,
      addSubRange: { ...config.addSubRange },
      mulDivLeftRange: { ...config.mulDivLeftRange },
      mulDivRightRange: { ...config.mulDivRightRange },
      squareRange: { ...config.squareRange },
    },
  };
}

export function buildStrategyHint(op: OperationId, a: number, b: number): StrategyHint {
  switch (op) {
    case 'add': {
      const target = Math.max(a, b);
      const small = Math.min(a, b);
      const rem = small % 10;
      if (rem >= 7) {
        const up = 10 - rem;
        return {
          key: 'hintAddRound',
          params: { target, small, rounded: small + up, diff: up },
        };
      }
      const tens = Math.floor(small / 10) * 10;
      return {
        key: 'hintAddSplit',
        params: { target, tens, ones: rem, mid: target + tens },
      };
    }
    case 'sub': {
      const ones = b % 10;
      const tens = Math.floor(b / 10) * 10;
      if (ones >= 7 && a > b) {
        const rounded = b + (10 - ones);
        return {
          key: 'hintSubCountUp',
          params: { a, b, rounded, diff: 10 - ones },
        };
      }
      return {
        key: 'hintSubSplit',
        params: { a, tens, ones, mid: a - tens },
      };
    }
    case 'mul': {
      const big = Math.max(a, b);
      const small = Math.min(a, b);
      const nearestTen = Math.round(big / 10) * 10;
      const diff = big - nearestTen;
      if (nearestTen >= 10 && Math.abs(diff) <= 2 && diff !== 0) {
        return {
          key: 'hintMulNearBase',
          params: { big, small, base: nearestTen, diff: Math.abs(diff), baseProd: nearestTen * small },
        };
      }
      const tens = Math.floor(big / 10) * 10;
      const ones = big % 10;
      return {
        key: 'hintMulSplit',
        params: { small, tens, ones, p1: tens * small, p2: ones * small },
      };
    }
    case 'div': {
      return {
        key: 'hintDivInvert',
        params: { a, b, q: a / b },
      };
    }
    case 'pct': {
      return {
        key: 'hintPctAnchor',
        params: { rate: a, base: b, tenPct: b / 10, answer: (a * b) / 100 },
      };
    }
    case 'sq': {
      const base = Math.round(a / 10) * 10;
      const d = Math.abs(a - base);
      const lo = a - d;
      const hi = a + d;
      return {
        key: 'hintSqIdentity',
        params: { n: a, lo, hi, d, dSq: d * d },
      };
    }
  }
}

export function formatProblemPrompt(problem: DrillProblem, pctOfWord = 'of'): string {
  switch (problem.op) {
    case 'add':
      return `${problem.a} + ${problem.b}`;
    case 'sub':
      return `${problem.a} − ${problem.b}`;
    case 'mul':
      return `${problem.a} × ${problem.b}`;
    case 'div':
      return `${problem.a} ÷ ${problem.b}`;
    case 'pct':
      return `${problem.a}% ${pctOfWord} ${problem.b}`;
    case 'sq':
      return `${problem.a}²`;
  }
}

export function generateProblem(
  id: number,
  config: DrillConfig,
  rng: () => number,
): DrillProblem {
  const ops: readonly OperationId[] = config.operations.length > 0 ? config.operations : ['add'];
  const op: OperationId = ops[randomInt(rng, 0, ops.length - 1)] ?? 'add';

  switch (op) {
    case 'add': {
      const a = randomInt(rng, config.addSubRange.min, config.addSubRange.max);
      const b = randomInt(rng, config.addSubRange.min, config.addSubRange.max);
      return {
        id,
        op,
        a,
        b,
        answer: a + b,
        symbol: '+',
        hint: buildStrategyHint(op, a, b),
      };
    }
    case 'sub': {
      let a = randomInt(rng, config.addSubRange.min, config.addSubRange.max);
      let b = randomInt(rng, config.addSubRange.min, config.addSubRange.max);
      if (config.nonNegativeSub && a < b) {
        const tmp = a;
        a = b;
        b = tmp;
      }
      return {
        id,
        op,
        a,
        b,
        answer: a - b,
        symbol: '−',
        hint: buildStrategyHint(op, a, b),
      };
    }
    case 'mul': {
      const left = randomInt(rng, config.mulDivLeftRange.min, config.mulDivLeftRange.max);
      const right = randomInt(rng, config.mulDivRightRange.min, config.mulDivRightRange.max);
      const swap = rng() < 0.5;
      const a = swap ? right : left;
      const b = swap ? left : right;
      return {
        id,
        op,
        a,
        b,
        answer: a * b,
        symbol: '×',
        hint: buildStrategyHint(op, a, b),
      };
    }
    case 'div': {
      const divisor = randomInt(
        rng,
        Math.max(1, config.mulDivRightRange.min),
        Math.max(1, config.mulDivRightRange.max),
      );
      const quotient = randomInt(
        rng,
        Math.max(1, config.mulDivLeftRange.min),
        Math.max(1, config.mulDivLeftRange.max),
      );
      const dividend = divisor * quotient;
      return {
        id,
        op,
        a: dividend,
        b: divisor,
        answer: quotient,
        symbol: '÷',
        hint: buildStrategyHint(op, dividend, divisor),
      };
    }
    case 'pct': {
      const pool = PCT_RATES[config.difficulty] ?? PCT_RATES.standard;
      const rate = pool[randomInt(rng, 0, pool.length - 1)];
      const step = 100 / gcd(rate, 100);
      const maxK = Math.max(1, Math.floor(config.pctMaxBase / step));
      const k = randomInt(rng, 1, maxK);
      const base = k * step;
      const answer = (rate * base) / 100;
      return {
        id,
        op,
        a: rate,
        b: base,
        answer,
        symbol: '%',
        hint: buildStrategyHint(op, rate, base),
      };
    }
    case 'sq': {
      const n = randomInt(rng, config.squareRange.min, config.squareRange.max);
      return {
        id,
        op,
        a: n,
        b: 2,
        answer: n * n,
        symbol: 'n²',
        hint: buildStrategyHint(op, n, 2),
      };
    }
  }
}

export function generateProblemSet(config: DrillConfig, count: number): DrillProblem[] {
  const safeCount = Math.max(0, Math.min(500, Math.trunc(count)));
  const rng = createRng(config.seed);
  const out: DrillProblem[] = [];
  for (let i = 0; i < safeCount; i++) {
    out.push(generateProblem(i + 1, config, rng));
  }
  return out;
}

export const PREVIEW_SAMPLE_PROBLEM: DrillProblem = {
  id: 0,
  op: 'mul',
  a: 24,
  b: 7,
  answer: 168,
  symbol: '×',
  hint: buildStrategyHint('mul', 24, 7),
};

export function evaluateTypedInput(
  raw: string,
  expectedAnswer: number,
  autoSubmit: boolean,
): InputCheckStatus {
  const trimmed = raw.trim();
  if (trimmed === '') return 'empty';
  if (trimmed === '-') return 'incomplete';
  if (!/^-?\d+$/.test(trimmed)) return 'invalid';
  const numeric = Number(trimmed);
  if (!Number.isSafeInteger(numeric)) return 'invalid';
  if (numeric === expectedAnswer) {
    return autoSubmit ? 'auto-correct' : 'match-wait-enter';
  }
  return 'mismatch';
}

export function checkSubmittedAnswer(
  raw: string,
  expectedAnswer: number,
): { ok: boolean; valid: boolean; parsed: number | null } {
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return { ok: false, valid: false, parsed: null };
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed)) {
    return { ok: false, valid: false, parsed: null };
  }
  return {
    ok: parsed === expectedAnswer,
    valid: true,
    parsed,
  };
}

export function computeSpeedRating(
  ppm: number,
  accuracy: number,
  bestStreak: number,
  difficulty: DifficultyId,
  totalAnswered: number,
): number {
  if (totalAnswered <= 0) return 1000;
  const mult = difficulty === 'custom' ? 1.0 : DIFFICULTY_PRESETS[difficulty].ratingWeight;
  const speedPart = Math.min(Math.max(ppm, 0), 80) * 14 * mult;
  const accFactor = Math.pow(Math.max(0, Math.min(accuracy, 1)), 1.35);
  const streakBonus = Math.min(Math.max(bestStreak, 0), 25) * 4;
  return Math.round(800 + speedPart * accFactor + streakBonus);
}

export function computeSessionAnalytics(
  attempts: readonly AttemptRecord[],
  elapsedTotalMs: number,
  difficulty: DifficultyId,
): SessionAnalytics {
  const totalAnswered = attempts.length;
  let correctCount = 0;
  let wrongCount = 0;
  let skippedCount = 0;
  let totalTimeMs = 0;
  let correctTimeMs = 0;
  let currentStreak = 0;
  let bestStreak = 0;

  const opMap = new Map<OperationId, { total: number; correct: number; wrong: number; timeMs: number }>();

  for (const attempt of attempts) {
    const t = Math.max(0, attempt.elapsedMs);
    totalTimeMs += t;
    if (attempt.correct) {
      correctCount++;
      correctTimeMs += t;
      currentStreak++;
      if (currentStreak > bestStreak) bestStreak = currentStreak;
    } else {
      wrongCount++;
      if (attempt.skipped) skippedCount++;
      currentStreak = 0;
    }

    const existing = opMap.get(attempt.problem.op) ?? {
      total: 0,
      correct: 0,
      wrong: 0,
      timeMs: 0,
    };
    existing.total++;
    existing.timeMs += t;
    if (attempt.correct) existing.correct++;
    else existing.wrong++;
    opMap.set(attempt.problem.op, existing);
  }

  const safeElapsedMs = elapsedTotalMs > 0 ? elapsedTotalMs : Math.max(totalTimeMs, 1);
  const minutes = safeElapsedMs / 60000;
  const accuracy = totalAnswered > 0 ? correctCount / totalAnswered : 0;
  const ppm = totalAnswered > 0 ? correctCount / minutes : 0;
  const rawPpm = totalAnswered > 0 ? totalAnswered / minutes : 0;
  const avgTimeMs = totalAnswered > 0 ? totalTimeMs / totalAnswered : 0;
  const avgCorrectTimeMs = correctCount > 0 ? correctTimeMs / correctCount : 0;
  const speedRating = computeSpeedRating(ppm, accuracy, bestStreak, difficulty, totalAnswered);

  const perOperation: OperationBreakdown[] = ALL_OPERATIONS.filter((op) => opMap.has(op)).map(
    (op) => {
      const bucket = opMap.get(op)!;
      return {
        op,
        total: bucket.total,
        correct: bucket.correct,
        wrong: bucket.wrong,
        accuracy: bucket.total > 0 ? bucket.correct / bucket.total : 0,
        avgTimeMs: bucket.total > 0 ? bucket.timeMs / bucket.total : 0,
      };
    },
  );

  // Build mistake + slowest review queue (missed first, then slowest correct)
  const missed = attempts.filter((a) => !a.correct);
  const slowestCorrect = [...attempts.filter((a) => a.correct)]
    .sort((a, b) => b.elapsedMs - a.elapsedMs)
    .filter((a) => a.elapsedMs >= avgCorrectTimeMs * 1.15 || missed.length === 0)
    .slice(0, 5);

  const reviewQueue: AttemptRecord[] = [...missed, ...slowestCorrect].slice(0, 25);

  // Deduplicated weak-spot retry queue
  const seenKeys = new Set<string>();
  const weakSpots: DrillProblem[] = [];
  const pushUnique = (problem: DrillProblem): void => {
    const key = `${problem.op}:${problem.a}:${problem.b}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    weakSpots.push({ ...problem, id: weakSpots.length + 1 });
  };
  for (const a of missed) pushUnique(a.problem);
  if (weakSpots.length < 3) {
    for (const a of slowestCorrect) {
      pushUnique(a.problem);
      if (weakSpots.length >= 5) break;
    }
  }

  return {
    totalAnswered,
    correctCount,
    wrongCount,
    skippedCount,
    accuracy,
    ppm,
    rawPpm,
    avgTimeMs,
    avgCorrectTimeMs,
    bestStreak,
    speedRating,
    elapsedTotalMs: safeElapsedMs,
    perOperation,
    reviewQueue,
    weakSpots,
  };
}

export function sessionHistoryReducer(
  state: SessionSummary[],
  action: SessionHistoryAction,
): SessionSummary[] {
  switch (action.type) {
    case 'add':
      return [action.session, ...state].slice(0, MAX_HISTORY_ITEMS);
    case 'remove':
      return state.filter((item) => item.id !== action.id);
    case 'clear':
      return [];
  }
}

export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(str);
  const safe = needsFormulaGuard ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function exportHistoryToCsv(sessions: readonly SessionSummary[]): string {
  const headers = [
    'Session',
    'Timestamp',
    'Mode',
    'Difficulty',
    'Operations',
    'Correct',
    'Total',
    'AccuracyPct',
    'PPM',
    'AvgTimeSec',
    'BestStreak',
    'SpeedRating',
    'DurationSec',
  ];
  const lines = [headers.join(',')];
  for (const s of sessions) {
    lines.push(
      [
        s.id,
        s.timestampIso,
        s.mode,
        s.difficulty,
        s.operations.join(' '),
        s.correctCount,
        s.totalAnswered,
        (s.accuracy * 100).toFixed(1),
        s.ppm.toFixed(1),
        (s.avgTimeMs / 1000).toFixed(2),
        s.bestStreak,
        s.speedRating,
        (s.elapsedTotalMs / 1000).toFixed(1),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return lines.join('\n');
}

export function exportAttemptsToCsv(attempts: readonly AttemptRecord[]): string {
  const headers = [
    'Index',
    'Operation',
    'Question',
    'Submitted',
    'CorrectAnswer',
    'Result',
    'TimeSec',
  ];
  const lines = [headers.join(',')];
  attempts.forEach((a, idx) => {
    lines.push(
      [
        idx + 1,
        a.problem.op,
        formatProblemPrompt(a.problem, 'of'),
        a.skipped ? 'SKIP' : a.submittedRaw,
        a.problem.answer,
        a.correct ? 'CORRECT' : a.skipped ? 'SKIPPED' : 'WRONG',
        (a.elapsedMs / 1000).toFixed(2),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  });
  return lines.join('\n');
}
