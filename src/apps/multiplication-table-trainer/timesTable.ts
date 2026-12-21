export type TableRange = 10 | 12 | 15 | 20;
export type ParityFilter = 'all' | 'even' | 'odd';
export type QuizMode = 'typed' | 'choice' | 'sprint' | 'drill';
export type DrillLength = 10 | 20 | 30;
export type RngFn = () => number;

export const TABLE_RANGES: readonly TableRange[] = [10, 12, 15, 20];
export const DRILL_LENGTHS: readonly DrillLength[] = [10, 20, 30];
export const DEFAULT_TABLE_RANGE: TableRange = 12;
export const DEFAULT_SELECTED_A = 6;
export const DEFAULT_SELECTED_B = 4;
export const FOCUS_TABLE_MIN = 2;
export const FOCUS_TABLE_MAX = 12;
export const DEFAULT_FOCUS_TABLES: readonly number[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const SPRINT_DURATION_SECONDS = 60;
export const MAX_ANSWER_VALUE = 10000;

export type CellFlags = {
  row: number;
  col: number;
  product: number;
  isSelected: boolean;
  isCommutativePartner: boolean;
  inSelectedRow: boolean;
  inSelectedCol: boolean;
  isSquare: boolean;
  matchesParity: boolean;
  matchesFactor: boolean;
  isDimmed: boolean;
  heatLevel: number;
};

export type FactBreakdown = {
  a: number;
  b: number;
  product: number;
  repeatedAddTerms: number[];
  repeatedAddText: string;
  isSquare: boolean;
  isEven: boolean;
  commutativeA: number;
  commutativeB: number;
  factorsOfProduct: number[];
};

export type FactPair = {
  a: number;
  b: number;
};

export type QuizQuestion = {
  id: string;
  a: number;
  b: number;
  answer: number;
  choices: number[];
};

export type QuizAttempt = {
  a: number;
  b: number;
  expected: number;
  userAnswer: number;
  correct: boolean;
  responseMs: number;
  timestamp: number;
};

export type MissedFact = {
  key: string;
  a: number;
  b: number;
  answer: number;
  missCount: number;
  lastUserAnswer: number;
};

export type QuizStats = {
  total: number;
  correct: number;
  wrong: number;
  accuracyFraction: number;
  streak: number;
  bestStreak: number;
  avgResponseMs: number;
  fastestResponseMs: number;
  missedFacts: MissedFact[];
};

export type AnswerParseResult =
  | { ok: true; value: number }
  | { ok: false; errorKey: 'errEmptyAnswer' | 'errInvalidAnswer' | 'errOutOfBoundsAnswer' };

/**
 * Deterministic Mulberry32 PRNG returning values in [0, 1).
 * Used for reproducible quiz generation in tests and optionally in drills.
 */
export function createSeededRng(seed: number): RngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function isValidTableRange(value: number): value is TableRange {
  return value === 10 || value === 12 || value === 15 || value === 20;
}

export function clampFactor(value: number, maxRange: TableRange): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(maxRange, Math.round(value)));
}

export function factKey(a: number, b: number): string {
  return `${a}x${b}`;
}

export function normalizeFocusTables(tables: readonly number[], maxRange: TableRange = 12): number[] {
  const unique = new Set<number>();
  for (const raw of tables) {
    if (!Number.isFinite(raw)) continue;
    const val = Math.round(raw);
    if (val >= 1 && val <= maxRange) {
      unique.add(val);
    }
  }
  const sorted = [...unique].sort((x, y) => x - y);
  if (sorted.length === 0) {
    const upper = Math.min(FOCUS_TABLE_MAX, maxRange);
    const fallback: number[] = [];
    for (let n = FOCUS_TABLE_MIN; n <= upper; n += 1) {
      fallback.push(n);
    }
    return fallback;
  }
  return sorted;
}

export function buildMultiplicationGrid(maxRange: TableRange): number[][] {
  const rows: number[][] = [];
  for (let r = 1; r <= maxRange; r += 1) {
    const row: number[] = [];
    for (let c = 1; c <= maxRange; c += 1) {
      row.push(r * c);
    }
    rows.push(row);
  }
  return rows;
}

export function getProductHeatLevel(product: number, maxRange: TableRange): number {
  const maxProduct = maxRange * maxRange;
  if (maxProduct <= 1) return 0;
  const clamped = Math.max(1, Math.min(maxProduct, product));
  // Mild square-root curve keeps smaller table products visually distinguishable.
  return Math.sqrt(clamped / maxProduct);
}

export function getCellFlags(
  row: number,
  col: number,
  selectedA: number,
  selectedB: number,
  maxRange: TableRange,
  parity: ParityFilter,
  showSquares: boolean,
  factorFilter: number | null,
): CellFlags {
  const product = row * col;
  const isSelected = row === selectedA && col === selectedB;
  const isCommutativePartner = selectedA !== selectedB && row === selectedB && col === selectedA;
  const inSelectedRow = row === selectedA;
  const inSelectedCol = col === selectedB;
  const isSquare = showSquares && row === col;
  const matchesParity =
    parity === 'all' ? true : parity === 'even' ? product % 2 === 0 : product % 2 !== 0;
  const matchesFactor =
    factorFilter === null || factorFilter <= 0
      ? true
      : product % factorFilter === 0;
  const hasFilter = parity !== 'all' || (factorFilter !== null && factorFilter > 0);
  const isDimmed = hasFilter && !(matchesParity && matchesFactor);

  return {
    row,
    col,
    product,
    isSelected,
    isCommutativePartner,
    inSelectedRow,
    inSelectedCol,
    isSquare,
    matchesParity,
    matchesFactor,
    isDimmed,
    heatLevel: getProductHeatLevel(product, maxRange),
  };
}

export function getFactorsOfProduct(product: number): number[] {
  const n = Math.abs(Math.round(product));
  if (!Number.isFinite(n) || n <= 0) return [];
  const small: number[] = [];
  const large: number[] = [];
  const limit = Math.floor(Math.sqrt(n));
  for (let i = 1; i <= limit; i += 1) {
    if (n % i === 0) {
      small.push(i);
      const pair = n / i;
      if (pair !== i) {
        large.push(pair);
      }
    }
  }
  large.reverse();
  return [...small, ...large];
}

export function getFactBreakdown(a: number, b: number): FactBreakdown {
  const safeA = Math.max(1, Math.min(20, Math.round(a)));
  const safeB = Math.max(1, Math.min(20, Math.round(b)));
  const product = safeA * safeB;
  const repeatedAddTerms: number[] = Array.from({ length: safeA }, () => safeB);
  const repeatedAddText = `${safeA} × ${safeB} = ${repeatedAddTerms.join(' + ')} = ${product}`;

  return {
    a: safeA,
    b: safeB,
    product,
    repeatedAddTerms,
    repeatedAddText,
    isSquare: safeA === safeB,
    isEven: product % 2 === 0,
    commutativeA: safeB,
    commutativeB: safeA,
    factorsOfProduct: getFactorsOfProduct(product),
  };
}

export function getFilterFactorOptions(maxRange: TableRange): number[] {
  const factors: number[] = [];
  for (let n = 2; n <= maxRange; n += 1) {
    factors.push(n);
  }
  return factors;
}

export function buildReferenceChartText(maxRange: TableRange, separator = '\t'): string {
  const lines: string[] = [];
  const header: string[] = ['×'];
  for (let c = 1; c <= maxRange; c += 1) {
    header.push(String(c));
  }
  lines.push(header.join(separator));

  for (let r = 1; r <= maxRange; r += 1) {
    const row: string[] = [String(r)];
    for (let c = 1; c <= maxRange; c += 1) {
      row.push(String(r * c));
    }
    lines.push(row.join(separator));
  }
  return lines.join('\n');
}

export function parseUserAnswer(raw: string): AnswerParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, errorKey: 'errEmptyAnswer' };
  }
  if (!/^-?\d+$/.test(trimmed)) {
    return { ok: false, errorKey: 'errInvalidAnswer' };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_ANSWER_VALUE) {
    return { ok: false, errorKey: 'errOutOfBoundsAnswer' };
  }
  return { ok: true, value };
}

export function shuffleArray<T>(items: readonly T[], rng: RngFn = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function generateChoices(
  a: number,
  b: number,
  rng: RngFn = Math.random,
  count = 4,
): number[] {
  const answer = a * b;
  const targetCount = Math.max(2, Math.min(6, Math.round(count)));
  const pool = new Set<number>([answer]);

  const rawCandidates: number[] = [
    (a + 1) * b,
    (a - 1) * b,
    a * (b + 1),
    a * (b - 1),
    (a + 1) * (b + 1),
    (a - 1) * (b - 1),
    answer + 10,
    answer - 10,
    answer + 2,
    answer - 2,
    answer + 1,
    answer - 1,
    answer + a,
    answer - a,
    answer + b,
    answer - b,
  ];
  const smartCandidates: number[] = rawCandidates.filter(
    (candidate) => candidate > 0 && candidate !== answer,
  );

  const shuffledCandidates = shuffleArray(smartCandidates, rng);
  for (const cand of shuffledCandidates) {
    if (pool.size >= targetCount) break;
    pool.add(cand);
  }

  let fallbackOffset = 3;
  while (pool.size < targetCount) {
    const next = answer + fallbackOffset;
    if (next > 0) pool.add(next);
    fallbackOffset += 1;
  }

  return shuffleArray([...pool], rng);
}

export function buildCandidatePool(
  focusTables: readonly number[],
  maxRange: TableRange,
  missedFacts: readonly MissedFact[] = [],
  practiceMissedOnly = false,
): FactPair[] {
  if (practiceMissedOnly && missedFacts.length > 0) {
    return missedFacts.map((m) => ({ a: m.a, b: m.b }));
  }
  const tables = normalizeFocusTables(focusTables, maxRange);
  const pairs: FactPair[] = [];
  for (const a of tables) {
    for (let b = 1; b <= maxRange; b += 1) {
      pairs.push({ a, b });
    }
  }
  return pairs;
}

export function pickNextQuestion(
  focusTables: readonly number[],
  maxRange: TableRange,
  rng: RngFn = Math.random,
  options?: {
    previousKey?: string;
    missedFacts?: readonly MissedFact[];
    practiceMissedOnly?: boolean;
    sequence?: number;
  },
): QuizQuestion {
  const pool = buildCandidatePool(
    focusTables,
    maxRange,
    options?.missedFacts,
    options?.practiceMissedOnly,
  );
  const filtered: FactPair[] =
    pool.length > 1 && options?.previousKey
      ? pool.filter((pair) => factKey(pair.a, pair.b) !== options.previousKey)
      : pool;

  const activePool = filtered.length > 0 ? filtered : pool;
  const idx = Math.min(activePool.length - 1, Math.floor(rng() * activePool.length));
  const chosen = activePool[idx];
  const answer = chosen.a * chosen.b;
  const seq = options?.sequence ?? 0;

  return {
    id: `${factKey(chosen.a, chosen.b)}-${seq}`,
    a: chosen.a,
    b: chosen.b,
    answer,
    choices: generateChoices(chosen.a, chosen.b, rng, 4),
  };
}

export function evaluateAttempt(
  question: QuizQuestion,
  userAnswer: number,
  responseMs: number,
  timestamp = Date.now(),
): QuizAttempt {
  const safeMs = Number.isFinite(responseMs) && responseMs >= 0 ? Math.round(responseMs) : 0;
  return {
    a: question.a,
    b: question.b,
    expected: question.answer,
    userAnswer,
    correct: userAnswer === question.answer,
    responseMs: safeMs,
    timestamp,
  };
}

/**
 * Computes active missed-facts review deck from ordered attempts.
 * Missing a fact adds/increments it; answering it correctly later marks it mastered and removes it.
 */
export function computeMissedFacts(attempts: readonly QuizAttempt[]): MissedFact[] {
  const map = new Map<string, MissedFact>();
  for (const attempt of attempts) {
    const key = factKey(attempt.a, attempt.b);
    if (attempt.correct) {
      map.delete(key);
    } else {
      const existing = map.get(key);
      if (existing) {
        map.set(key, {
          ...existing,
          missCount: existing.missCount + 1,
          lastUserAnswer: attempt.userAnswer,
        });
      } else {
        map.set(key, {
          key,
          a: attempt.a,
          b: attempt.b,
          answer: attempt.expected,
          missCount: 1,
          lastUserAnswer: attempt.userAnswer,
        });
      }
    }
  }
  return [...map.values()].sort(
    (x, y) => y.missCount - x.missCount || x.a - y.a || x.b - y.b,
  );
}

export function computeQuizStats(attempts: readonly QuizAttempt[]): QuizStats {
  const total = attempts.length;
  if (total === 0) {
    return {
      total: 0,
      correct: 0,
      wrong: 0,
      accuracyFraction: 0,
      streak: 0,
      bestStreak: 0,
      avgResponseMs: 0,
      fastestResponseMs: 0,
      missedFacts: [],
    };
  }

  let correct = 0;
  let streak = 0;
  let bestStreak = 0;
  const responseTimes: number[] = [];

  for (const attempt of attempts) {
    if (attempt.correct) {
      correct += 1;
      streak += 1;
      if (streak > bestStreak) bestStreak = streak;
    } else {
      streak = 0;
    }
    responseTimes.push(Math.max(0, attempt.responseMs));
  }

  const totalResponseMs = responseTimes.reduce((sum, ms) => sum + ms, 0);
  const fastestResponseMs = Math.min(...responseTimes);

  return {
    total,
    correct,
    wrong: total - correct,
    accuracyFraction: correct / total,
    streak,
    bestStreak,
    avgResponseMs: Math.round(totalResponseMs / total),
    fastestResponseMs,
    missedFacts: computeMissedFacts(attempts),
  };
}

export function getQuizTargetCount(mode: QuizMode, drillLength: DrillLength): number | null {
  return mode === 'drill' ? drillLength : null;
}
