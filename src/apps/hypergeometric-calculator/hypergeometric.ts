export const MIN_DECK_SIZE = 1;
export const MAX_DECK_SIZE = 500;
export const MAX_DECK_LINES = 500;

export type HypergeometricInput = {
  N: number; // Population / deck size
  K: number; // Successes in deck
  n: number; // Draws / sample size
  k: number; // Target successes in hand
};

export type HypergeometricErrorCode =
  | 'NON_INTEGER'
  | 'INVALID_POPULATION'
  | 'POPULATION_TOO_LARGE'
  | 'INVALID_SUCCESSES'
  | 'INVALID_DRAWS'
  | 'INVALID_TARGET';

export type DistributionRow = {
  x: number;
  ways: bigint;
  probability: number;
  cumulativeAtMost: number;
  cumulativeAtLeast: number;
};

export type HypergeometricResult = {
  input: HypergeometricInput;
  totalWays: bigint;
  exact: number;
  atLeast: number;
  atMost: number;
  greaterThan: number;
  lessThan: number;
  mean: number;
  variance: number;
  stdDev: number;
  minX: number;
  maxX: number;
  distribution: DistributionRow[];
};

export type CalculationResponse =
  | { ok: true; data: HypergeometricResult }
  | { ok: false; error: HypergeometricErrorCode };

export type PresetId = 'standard-aces' | 'poker-flush' | 'mtg-lands' | 'commander-sol-ring';

export type DeckPreset = {
  id: PresetId;
  input: HypergeometricInput;
};

export const DEFAULT_INPUT: HypergeometricInput = {
  N: 52,
  K: 4,
  n: 5,
  k: 1,
};

export const DECK_PRESETS: readonly DeckPreset[] = [
  { id: 'standard-aces', input: { N: 52, K: 4, n: 5, k: 1 } },
  { id: 'poker-flush', input: { N: 47, K: 9, n: 2, k: 1 } },
  { id: 'mtg-lands', input: { N: 60, K: 24, n: 7, k: 3 } },
  { id: 'commander-sol-ring', input: { N: 99, K: 1, n: 8, k: 1 } },
];

export type DeckParseErrorCode =
  | 'EMPTY_DECK'
  | 'TOO_MANY_LINES'
  | 'INVALID_COUNT'
  | 'DECK_TOO_LARGE';

export type DeckCardGroup = {
  name: string;
  count: number;
};

export type ParsedDeck = {
  cards: string[];
  groups: DeckCardGroup[];
};

export type DeckParseResponse =
  | { ok: true; data: ParsedDeck }
  | { ok: false; error: DeckParseErrorCode };

export type DrawErrorCode = 'EMPTY_DECK' | 'INVALID_DRAW_COUNT';

export type DrawResult = {
  hand: string[];
  remaining: string[];
  shuffled: string[];
};

export type DrawResponse =
  | { ok: true; data: DrawResult }
  | { ok: false; error: DrawErrorCode };

export type Rng = () => number;

/**
 * Exact BigInt binomial coefficient C(n, k) without floating-point overflow.
 */
export function combinations(n: number, k: number): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k)) {
    throw new RangeError('Binomial coefficient arguments must be integers.');
  }
  if (n < 0 || k < 0 || k > n) return 0n;
  if (k === 0 || k === n) return 1n;
  const effectiveK = Math.min(k, n - k);
  let result = 1n;
  for (let i = 1; i <= effectiveK; i += 1) {
    result = (result * BigInt(n - effectiveK + i)) / BigInt(i);
  }
  return result;
}

/**
 * Converts a non-negative BigInt ratio (numerator / denominator) to an IEEE-754 number
 * while preserving full 53-bit precision across normal floating-point magnitudes.
 */
export function bigIntRatioToNumber(numerator: bigint, denominator: bigint): number {
  if (denominator <= 0n || numerator <= 0n) return 0;
  if (numerator >= denominator) return 1;

  const numBits = numerator.toString(2).length;
  const denBits = denominator.toString(2).length;
  const shift = Math.max(0, 54 + denBits - numBits);

  if (shift > 1074) {
    return 0;
  }

  const shiftedNumerator = numerator << BigInt(shift);
  const quotient = (shiftedNumerator + denominator / 2n) / denominator;
  const value = Number(quotient) * Math.pow(2, -shift);

  // numerator < denominator here, so the result must never round up to a certain 1.
  return Math.min(1 - Number.EPSILON / 2, Math.max(0, value));
}

/**
 * Strictly parses an integer string (rejects decimals, empty strings, trailing text).
 */
export function parseStrictInteger(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed)) return null;
  return parsed;
}

/**
 * Validates hypergeometric calculator inputs and returns exact probabilities
 * using BigInt combinations.
 */
export function calculateHypergeometric(input: HypergeometricInput): CalculationResponse {
  const { N, K, n, k } = input;

  if (
    !Number.isInteger(N) ||
    !Number.isInteger(K) ||
    !Number.isInteger(n) ||
    !Number.isInteger(k)
  ) {
    return { ok: false, error: 'NON_INTEGER' };
  }
  if (N < MIN_DECK_SIZE) {
    return { ok: false, error: 'INVALID_POPULATION' };
  }
  if (N > MAX_DECK_SIZE) {
    return { ok: false, error: 'POPULATION_TOO_LARGE' };
  }
  if (K < 0 || K > N) {
    return { ok: false, error: 'INVALID_SUCCESSES' };
  }
  if (n < 0 || n > N) {
    return { ok: false, error: 'INVALID_DRAWS' };
  }
  const maxPossibleK = Math.min(n, K);
  if (k < 0 || k > maxPossibleK) {
    return { ok: false, error: 'INVALID_TARGET' };
  }

  const minX = Math.max(0, n - (N - K));
  const maxX = maxPossibleK;
  const totalWays = combinations(N, n);

  const rowWays: { x: number; ways: bigint }[] = [];
  for (let x = minX; x <= maxX; x += 1) {
    const ways = combinations(K, x) * combinations(N - K, n - x);
    rowWays.push({ x, ways });
  }

  let runningAtMost = 0n;
  let exactWays = 0n;
  let lessThanWays = 0n;
  let greaterThanWays = 0n;

  const distribution: DistributionRow[] = rowWays.map(({ x, ways }) => {
    const atLeastWays = totalWays - runningAtMost;
    runningAtMost += ways;

    if (x === k) {
      exactWays = ways;
    } else if (x < k) {
      lessThanWays += ways;
    } else {
      greaterThanWays += ways;
    }

    return {
      x,
      ways,
      probability: bigIntRatioToNumber(ways, totalWays),
      cumulativeAtMost: bigIntRatioToNumber(runningAtMost, totalWays),
      cumulativeAtLeast: bigIntRatioToNumber(atLeastWays, totalWays),
    };
  });

  const atLeastWays = exactWays + greaterThanWays;
  const atMostWays = exactWays + lessThanWays;

  const p = K / N;
  const mean = n * p;
  const finitePopCorrection = N > 1 ? (N - n) / (N - 1) : 0;
  const variance = Math.max(0, n * p * (1 - p) * finitePopCorrection);
  const stdDev = Math.sqrt(variance);

  return {
    ok: true,
    data: {
      input: { N, K, n, k },
      totalWays,
      exact: bigIntRatioToNumber(exactWays, totalWays),
      atLeast: bigIntRatioToNumber(atLeastWays, totalWays),
      atMost: bigIntRatioToNumber(atMostWays, totalWays),
      greaterThan: bigIntRatioToNumber(greaterThanWays, totalWays),
      lessThan: bigIntRatioToNumber(lessThanWays, totalWays),
      mean,
      variance,
      stdDev,
      minX,
      maxX,
      distribution,
    },
  };
}

/**
 * Parses a custom decklist where each non-empty line is either:
 * - `<card name>` (1 copy)
 * - `<count> x <card name>` or `<count>x <card name>` or `<count>× <card name>`
 * - `<count> <card name>`
 * Lines starting with `#` or `//` are ignored as comments.
 */
export function parseDeckText(raw: string): DeckParseResponse {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#') && !line.startsWith('//'));

  if (lines.length === 0) {
    return { ok: false, error: 'EMPTY_DECK' };
  }
  if (lines.length > MAX_DECK_LINES) {
    return { ok: false, error: 'TOO_MANY_LINES' };
  }

  const cards: string[] = [];
  const groups: DeckCardGroup[] = [];

  for (const line of lines) {
    let count = 1;
    let name = line;

    const timesMatch = line.match(/^(\d+)\s*[x×]\s+(.+)$/i);
    const spaceMatch = timesMatch ? null : line.match(/^(\d+)\s+(.+)$/);

    if (timesMatch) {
      count = Number(timesMatch[1]);
      name = timesMatch[2].trim();
    } else if (spaceMatch) {
      count = Number(spaceMatch[1]);
      name = spaceMatch[2].trim();
    }

    if (!Number.isSafeInteger(count) || count < 1 || count > MAX_DECK_SIZE) {
      return { ok: false, error: 'INVALID_COUNT' };
    }
    if (!name) {
      return { ok: false, error: 'EMPTY_DECK' };
    }
    if (cards.length + count > MAX_DECK_SIZE) {
      return { ok: false, error: 'DECK_TOO_LARGE' };
    }

    groups.push({ name, count });
    for (let i = 0; i < count; i += 1) {
      cards.push(name);
    }
  }

  if (cards.length === 0) {
    return { ok: false, error: 'EMPTY_DECK' };
  }

  return { ok: true, data: { cards, groups } };
}

/**
 * Unbiased cryptographically secure integer in [0, maxExclusive - 1]
 * using rejection sampling to eliminate modulo bias.
 */
function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;

  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const range = 0x100000000;
    const limit = range - (range % maxExclusive);
    const buf = new Uint32Array(1);
    let sample = 0;
    do {
      cryptoObj.getRandomValues(buf);
      sample = buf[0] ?? 0;
    } while (sample >= limit);
    return sample % maxExclusive;
  }

  return Math.floor(Math.random() * maxExclusive);
}

/**
 * Returns a new array shuffled uniformly via the Fisher-Yates (Knuth) algorithm.
 * Accepts an optional RNG returning values in [0, 1) for deterministic testing.
 */
export function shuffleDeck<T>(cards: readonly T[], rng?: Rng): T[] {
  const result = cards.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    let j: number;
    if (rng) {
      const sample = rng();
      const clamped = Number.isFinite(sample) ? Math.min(0.999999999999, Math.max(0, sample)) : 0;
      j = Math.floor(clamped * (i + 1));
    } else {
      j = secureRandomInt(i + 1);
    }
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

/**
 * Shuffles a deck with Fisher-Yates and draws `drawCount` cards from the top.
 */
export function drawHand(deck: readonly string[], drawCount: number, rng?: Rng): DrawResponse {
  if (deck.length === 0) {
    return { ok: false, error: 'EMPTY_DECK' };
  }
  if (!Number.isInteger(drawCount) || drawCount < 0 || drawCount > deck.length) {
    return { ok: false, error: 'INVALID_DRAW_COUNT' };
  }
  const shuffled = shuffleDeck(deck, rng);
  return {
    ok: true,
    data: {
      hand: shuffled.slice(0, drawCount),
      remaining: shuffled.slice(drawCount),
      shuffled,
    },
  };
}

/**
 * Counts how many cards in a list match a case-insensitive substring query.
 */
export function countMatchingCards(cards: readonly string[], query: string): number {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return 0;
  return cards.filter((card) => card.toLowerCase().includes(normalized)).length;
}

/**
 * Formats a probability (0..1) as a localized percentage string. A possible but
 * uncertain outcome is never shown as 0% or 100%: it becomes "<0.01%" or ">99.99%".
 */
export function formatPercent(probability: number, lang: string, digits = 2): string {
  const formatter = new Intl.NumberFormat(lang, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  const text = formatter.format(probability);
  const step = 10 ** -(digits + 2);
  if (probability > 0 && text === formatter.format(0)) return `<${formatter.format(step)}`;
  if (probability < 1 && text === formatter.format(1)) return `>${formatter.format(1 - step)}`;
  return text;
}

/**
 * Index of the tab that an arrow, Home or End key moves to, or null for other keys.
 */
export function nextTabIndex(key: string, current: number, count: number, rtl = false): number | null {
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return null;
  const step = (key === 'ArrowRight') !== rtl ? 1 : -1;
  return (current + step + count) % count;
}

/**
 * Formats a number with locale grouping and bounded fractional digits.
 */
export function formatNumber(value: number, lang: string, maximumFractionDigits = 4): string {
  return new Intl.NumberFormat(lang, {
    maximumFractionDigits,
  }).format(value);
}

/**
 * Formats a BigInt with locale grouping.
 */
export function formatBigInt(value: bigint, lang: string): string {
  return new Intl.NumberFormat(lang).format(value);
}
