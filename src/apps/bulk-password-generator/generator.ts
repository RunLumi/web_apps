export type GeneratorMode = 'random' | 'pattern' | 'pronounceable';

export type CapitalizeMode = 'lower' | 'title' | 'random-title';

export type PronounceableSeparator = '-' | '.' | '_' | ' ' | '';

export type PresetId =
  | 'vault-24'
  | 'pin-recovery-16'
  | 'wifi-friendly'
  | 'db-secret-48'
  | 'api-no-symbols-32'
  | 'pattern-license-key';

export type StrengthTier =
  | 'very-weak'
  | 'weak'
  | 'fair'
  | 'strong'
  | 'very-strong';

export type ScenarioId =
  | 'online-throttled'
  | 'fast-api'
  | 'gpu-cluster'
  | 'nation-state';

export type BaselineId =
  | 'lower-8'
  | 'alnum-12'
  | 'full-16'
  | 'full-24';

export type GeneratorErrorCode =
  | 'invalid-length'
  | 'invalid-batch-count'
  | 'no-char-class'
  | 'empty-pool'
  | 'min-exceeds-length'
  | 'invalid-min-count'
  | 'empty-pattern'
  | 'pattern-too-long'
  | 'trailing-escape'
  | 'invalid-syllable-count'
  | 'invalid-append-digits'
  | 'prefix-suffix-too-long'
  | 'label-prefix-too-long'
  | 'custom-symbols-too-long'
  | 'insufficient-keyspace'
  | 'uniqueness-exhausted'
  | 'rng-unavailable'
  | 'rng-failed';

export type Uint32Rng = () => number;

export interface RngTracker {
  nextUint32: () => number;
  drawn: number;
  rejected: number;
}

export interface RandomModeOptions {
  length: number;
  useUpper: boolean;
  useLower: boolean;
  useDigits: boolean;
  useSymbols: boolean;
  customSymbols: string;
  excludeAmbiguous: boolean;
  excludeBrackets: boolean;
  minUpper: number;
  minLower: number;
  minDigits: number;
  minSymbols: number;
}

export interface PatternModeOptions {
  pattern: string;
  customSymbols: string;
  excludeAmbiguous: boolean;
  excludeBrackets: boolean;
}

export interface PronounceableModeOptions {
  syllableCount: number;
  separator: PronounceableSeparator;
  capitalizeMode: CapitalizeMode;
  appendDigits: number;
  appendSymbol: boolean;
  customSymbols: string;
  excludeAmbiguous: boolean;
  excludeBrackets: boolean;
}

export interface BatchOptions {
  mode: GeneratorMode;
  batchCount: number;
  prefix: string;
  suffix: string;
  numbered: boolean;
  labelPrefix: string;
  random: RandomModeOptions;
  pattern: PatternModeOptions;
  pronounceable: PronounceableModeOptions;
}

export interface GeneratedItem {
  index: number;
  label: string;
  raw: string;
  formatted: string;
  entropyBits: number;
}

export interface CrackScenario {
  id: ScenarioId;
  guessesPerSecond: number;
  log10Seconds: number;
}

export interface EntropyBaseline {
  id: BaselineId;
  bits: number;
}

export interface EntropyBreakdown {
  entropyBits: number;
  naivePoolEntropyBits: number;
  poolSize: number;
  sampleLength: number;
  keyspaceLog10: number;
  keyspaceLabel: string;
  tier: StrengthTier;
  scenarios: CrackScenario[];
  baselines: EntropyBaseline[];
}

export interface GenerationAudit {
  drawn: number;
  rejected: number;
  duplicateRetries: number;
  uniqueGuaranteed: boolean;
  classPools: {
    upper: number;
    lower: number;
    digits: number;
    symbols: number;
  };
}

export type GenerateBatchResult =
  | {
      ok: true;
      items: GeneratedItem[];
      entropy: EntropyBreakdown;
      audit: GenerationAudit;
    }
  | {
      ok: false;
      error: GeneratorErrorCode;
    };

export interface DurationLabels {
  instant: string;
  seconds: string;
  minutes: string;
  hours: string;
  days: string;
  years: string;
  thousandYears: string;
  millionYears: string;
  billionYears: string;
  trillionYears: string;
  powYears: string;
}

export interface PresetDefinition {
  id: PresetId;
  config: BatchOptions;
}

export const UPPER_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const LOWER_CHARS = 'abcdefghijklmnopqrstuvwxyz';
export const DIGIT_CHARS = '0123456789';
export const DEFAULT_SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?/';
export const DB_SAFE_SYMBOLS = '!@#$%^&*-_=+';

export const CONSONANTS_LOWER = 'bcdfghjklmnpqrstvwxyz';
export const VOWELS_LOWER = 'aeiou';

export const AMBIGUOUS_CHARS: ReadonlySet<string> = new Set([
  '0',
  'O',
  '1',
  'l',
  'I',
  '|',
]);

export const BRACKET_CHARS: ReadonlySet<string> = new Set([
  '(',
  ')',
  '[',
  ']',
  '{',
  '}',
  '<',
  '>',
]);

export const MIN_LENGTH = 6;
export const MAX_LENGTH = 128;
export const MIN_BATCH = 1;
export const MAX_BATCH = 500;
export const MIN_SYLLABLE_COUNT = 2;
export const MAX_SYLLABLE_COUNT = 12;
export const MAX_APPEND_DIGITS = 4;
export const MAX_PREFIX_SUFFIX_LEN = 32;
export const MAX_LABEL_PREFIX_LEN = 24;
export const MAX_PATTERN_LEN = 128;
export const MAX_CUSTOM_SYMBOLS_LEN = 64;

export const SSR_PREVIEW_SEED = 0x524c554d;

export const DEFAULT_FULL_POOL_SIZE =
  UPPER_CHARS.length +
  LOWER_CHARS.length +
  DIGIT_CHARS.length +
  DEFAULT_SYMBOLS.length; // 26 + 26 + 10 + 24 = 86

export const PRONOUNCEABLE_SEPARATORS: readonly PronounceableSeparator[] = [
  '-',
  '.',
  '_',
  ' ',
  '',
];

export const CAPITALIZE_MODES: readonly CapitalizeMode[] = [
  'lower',
  'title',
  'random-title',
];

export const ATTACKER_SCENARIOS: readonly {
  id: ScenarioId;
  guessesPerSecond: number;
}[] = [
  { id: 'online-throttled', guessesPerSecond: 10 },
  { id: 'fast-api', guessesPerSecond: 1e4 },
  { id: 'gpu-cluster', guessesPerSecond: 1e10 },
  { id: 'nation-state', guessesPerSecond: 1e12 },
];

export const ENTROPY_BASELINES: readonly EntropyBaseline[] = [
  { id: 'lower-8', bits: 8 * Math.log2(LOWER_CHARS.length) },
  {
    id: 'alnum-12',
    bits: 12 * Math.log2(UPPER_CHARS.length + LOWER_CHARS.length + DIGIT_CHARS.length),
  },
  { id: 'full-16', bits: 16 * Math.log2(DEFAULT_FULL_POOL_SIZE) },
  { id: 'full-24', bits: 24 * Math.log2(DEFAULT_FULL_POOL_SIZE) },
];

export const DEFAULT_BATCH_OPTIONS: BatchOptions = {
  mode: 'random',
  batchCount: 5,
  prefix: '',
  suffix: '',
  numbered: false,
  labelPrefix: 'user-',
  random: {
    length: 20,
    useUpper: true,
    useLower: true,
    useDigits: true,
    useSymbols: true,
    customSymbols: DEFAULT_SYMBOLS,
    excludeAmbiguous: false,
    excludeBrackets: false,
    minUpper: 1,
    minLower: 1,
    minDigits: 1,
    minSymbols: 1,
  },
  pattern: {
    pattern: 'AAAA-XXXX-XXXX-9999',
    customSymbols: DEFAULT_SYMBOLS,
    excludeAmbiguous: true,
    excludeBrackets: false,
  },
  pronounceable: {
    syllableCount: 4,
    separator: '-',
    capitalizeMode: 'title',
    appendDigits: 2,
    appendSymbol: false,
    customSymbols: DEFAULT_SYMBOLS,
    excludeAmbiguous: true,
    excludeBrackets: false,
  },
};

export const PRESETS: readonly PresetDefinition[] = [
  {
    id: 'vault-24',
    config: {
      ...DEFAULT_BATCH_OPTIONS,
      mode: 'random',
      batchCount: 5,
      random: {
        length: 24,
        useUpper: true,
        useLower: true,
        useDigits: true,
        useSymbols: true,
        customSymbols: DEFAULT_SYMBOLS,
        excludeAmbiguous: false,
        excludeBrackets: false,
        minUpper: 1,
        minLower: 1,
        minDigits: 1,
        minSymbols: 1,
      },
    },
  },
  {
    id: 'pin-recovery-16',
    config: {
      ...DEFAULT_BATCH_OPTIONS,
      mode: 'pattern',
      batchCount: 10,
      pattern: {
        pattern: '9999-9999-9999-9999',
        customSymbols: DEFAULT_SYMBOLS,
        excludeAmbiguous: false,
        excludeBrackets: false,
      },
    },
  },
  {
    id: 'wifi-friendly',
    config: {
      ...DEFAULT_BATCH_OPTIONS,
      mode: 'pronounceable',
      batchCount: 5,
      pronounceable: {
        syllableCount: 4,
        separator: '-',
        capitalizeMode: 'title',
        appendDigits: 2,
        appendSymbol: false,
        customSymbols: DEFAULT_SYMBOLS,
        excludeAmbiguous: true,
        excludeBrackets: false,
      },
    },
  },
  {
    id: 'db-secret-48',
    config: {
      ...DEFAULT_BATCH_OPTIONS,
      mode: 'random',
      batchCount: 3,
      random: {
        length: 48,
        useUpper: true,
        useLower: true,
        useDigits: true,
        useSymbols: true,
        customSymbols: DB_SAFE_SYMBOLS,
        excludeAmbiguous: false,
        excludeBrackets: true,
        minUpper: 2,
        minLower: 2,
        minDigits: 2,
        minSymbols: 2,
      },
    },
  },
  {
    id: 'api-no-symbols-32',
    config: {
      ...DEFAULT_BATCH_OPTIONS,
      mode: 'random',
      batchCount: 5,
      random: {
        length: 32,
        useUpper: true,
        useLower: true,
        useDigits: true,
        useSymbols: false,
        customSymbols: DEFAULT_SYMBOLS,
        excludeAmbiguous: true,
        excludeBrackets: false,
        minUpper: 2,
        minLower: 2,
        minDigits: 2,
        minSymbols: 0,
      },
    },
  },
  {
    id: 'pattern-license-key',
    config: {
      ...DEFAULT_BATCH_OPTIONS,
      mode: 'pattern',
      batchCount: 10,
      pattern: {
        pattern: 'AAAA-XXXX-XXXX-9999',
        customSymbols: DEFAULT_SYMBOLS,
        excludeAmbiguous: true,
        excludeBrackets: false,
      },
    },
  },
];

class InternalRngError extends Error {
  readonly code: 'rng-unavailable' | 'rng-failed';
  constructor(code: 'rng-unavailable' | 'rng-failed') {
    super(code);
    this.code = code;
  }
}

export function createWebCryptoRng(): Uint32Rng {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new InternalRngError('rng-unavailable');
  }
  const buffer = new Uint32Array(1);
  return () => {
    try {
      cryptoObj.getRandomValues(buffer);
      return buffer[0] >>> 0;
    } catch {
      throw new InternalRngError('rng-failed');
    }
  };
}

/**
 * Deterministic PRNG (Mulberry32) used solely for SSR preview hydration parity
 * and repeatable tests. Production browser generation always uses Web Crypto.
 */
export function createDeterministicRng(seed: number): Uint32Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
}

export function createRngTracker(rng: Uint32Rng): RngTracker {
  const tracker: RngTracker = {
    drawn: 0,
    rejected: 0,
    nextUint32() {
      const raw = rng();
      if (!Number.isFinite(raw)) {
        throw new InternalRngError('rng-failed');
      }
      tracker.drawn += 1;
      return raw >>> 0;
    },
  };
  return tracker;
}

const MAX_UINT32_RANGE = 0x1_0000_0000;
const MAX_REJECTION_ATTEMPTS = 1000;

/**
 * Returns a uniformly distributed integer in [0, maxExclusive) using strict
 * rejection sampling over uint32 draws to eliminate modulo bias completely.
 */
export function randomIntUnbiased(
  maxExclusive: number,
  tracker: RngTracker,
): number {
  if (
    !Number.isInteger(maxExclusive) ||
    maxExclusive < 1 ||
    maxExclusive > MAX_UINT32_RANGE
  ) {
    throw new InternalRngError('rng-failed');
  }
  if (maxExclusive === 1) return 0;
  const limit = Math.floor(MAX_UINT32_RANGE / maxExclusive) * maxExclusive;
  for (let attempt = 0; attempt < MAX_REJECTION_ATTEMPTS; attempt += 1) {
    const sample = tracker.nextUint32();
    if (sample < limit) {
      return sample % maxExclusive;
    }
    tracker.rejected += 1;
  }
  throw new InternalRngError('rng-failed');
}

export function shuffleInPlace<T>(items: T[], tracker: RngTracker): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = randomIntUnbiased(i + 1, tracker);
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

function dedupeChars(input: string): string {
  const seen = new Set<string>();
  let out = '';
  for (const ch of input) {
    if (seen.has(ch)) continue;
    seen.add(ch);
    out += ch;
  }
  return out;
}

function filterChars(
  input: string,
  excludeAmbiguous: boolean,
  excludeBrackets: boolean,
  disallow?: ReadonlySet<string>,
): string {
  let out = '';
  for (const ch of dedupeChars(input)) {
    const code = ch.charCodeAt(0);
    if (code < 0x21 || code > 0x7e) continue;
    if (excludeAmbiguous && AMBIGUOUS_CHARS.has(ch)) continue;
    if (excludeBrackets && BRACKET_CHARS.has(ch)) continue;
    if (disallow && disallow.has(ch)) continue;
    out += ch;
  }
  return out;
}

export function buildCharacterPools(opts: {
  useUpper: boolean;
  useLower: boolean;
  useDigits: boolean;
  useSymbols: boolean;
  customSymbols: string;
  excludeAmbiguous: boolean;
  excludeBrackets: boolean;
}): {
  upper: string;
  lower: string;
  digits: string;
  symbols: string;
  combined: string;
} {
  const upper = opts.useUpper
    ? filterChars(UPPER_CHARS, opts.excludeAmbiguous, opts.excludeBrackets)
    : '';
  const lower = opts.useLower
    ? filterChars(LOWER_CHARS, opts.excludeAmbiguous, opts.excludeBrackets)
    : '';
  const digits = opts.useDigits
    ? filterChars(DIGIT_CHARS, opts.excludeAmbiguous, opts.excludeBrackets)
    : '';

  const used = new Set<string>();
  for (const ch of upper + lower + digits) used.add(ch);

  const symbols = opts.useSymbols
    ? filterChars(
        opts.customSymbols,
        opts.excludeAmbiguous,
        opts.excludeBrackets,
        used,
      )
    : '';

  return {
    upper,
    lower,
    digits,
    symbols,
    combined: upper + lower + digits + symbols,
  };
}

function buildBinomialTable(maxN: number): bigint[][] {
  const table: bigint[][] = [];
  for (let n = 0; n <= maxN; n += 1) {
    const row: bigint[] = new Array<bigint>(n + 1);
    row[0] = 1n;
    row[n] = 1n;
    for (let k = 1; k < n; k += 1) {
      row[k] = table[n - 1][k - 1] + table[n - 1][k];
    }
    table.push(row);
  }
  return table;
}

function bigIntLog2(value: bigint): number {
  if (value <= 0n) return 0;
  const bitLen = value.toString(2).length;
  if (bitLen <= 53) {
    return Math.log2(Number(value));
  }
  const shift = bitLen - 53;
  const top = Number(value >> BigInt(shift));
  return Math.log2(top) + shift;
}

/**
 * Computes exact log2(|Valid|) for strings of length `length` partitioned across
 * disjoint character classes with sizes `pools[i]` and minimum counts `mins[i]`.
 */
export function computeExactConstrainedEntropyBits(
  length: number,
  classes: readonly { poolSize: number; minCount: number }[],
): number {
  const active = classes.filter((c) => c.poolSize > 0);
  if (active.length === 0 || length <= 0) return 0;

  const totalPool = active.reduce((sum, c) => sum + c.poolSize, 0);
  const totalMin = active.reduce((sum, c) => sum + c.minCount, 0);
  if (totalMin === 0) {
    return length * Math.log2(totalPool);
  }
  if (totalMin > length) {
    return 0;
  }

  const binom = buildBinomialTable(length);
  const powers: bigint[][] = active.map((c) => {
    const base = BigInt(c.poolSize);
    const arr: bigint[] = new Array<bigint>(length + 1);
    arr[0] = 1n;
    for (let k = 1; k <= length; k += 1) {
      arr[k] = arr[k - 1] * base;
    }
    return arr;
  });

  // dp[remaining] = number of ways to fill `remaining` positions using remaining classes
  let dp: bigint[] = new Array<bigint>(length + 1).fill(0n);
  dp[0] = 1n;

  for (let i = 0; i < active.length; i += 1) {
    const minC = active[i].minCount;
    const pow = powers[i];
    const next: bigint[] = new Array<bigint>(length + 1).fill(0n);
    const isLast = i === active.length - 1;

    if (isLast) {
      for (let used = 0; used <= length; used += 1) {
        const ways = dp[used];
        if (ways === 0n) continue;
        const c = length - used;
        if (c < minC) continue;
        next[length] += ways * binom[length][c] * pow[c];
      }
    } else {
      for (let used = 0; used <= length; used += 1) {
        const ways = dp[used];
        if (ways === 0n) continue;
        const maxC = length - used;
        for (let c = minC; c <= maxC; c += 1) {
          next[used + c] += ways * binom[used + c][c] * pow[c];
        }
      }
    }
    dp = next;
  }

  return bigIntLog2(dp[length]);
}

export function getStrengthTier(entropyBits: number): StrengthTier {
  if (entropyBits < 36) return 'very-weak';
  if (entropyBits < 60) return 'weak';
  if (entropyBits < 80) return 'fair';
  if (entropyBits < 112) return 'strong';
  return 'very-strong';
}

export function formatKeyspaceLabel(keyspaceLog10: number): string {
  if (!Number.isFinite(keyspaceLog10) || keyspaceLog10 <= 0) return '1';
  if (keyspaceLog10 < 6) {
    return Math.round(Math.pow(10, keyspaceLog10)).toLocaleString('en-US');
  }
  return `~10^${keyspaceLog10.toFixed(1)}`;
}

export function computeEntropyBreakdown(
  entropyBits: number,
  naivePoolEntropyBits: number,
  poolSize: number,
  sampleLength: number,
): EntropyBreakdown {
  const safeBits = Math.max(0, Number.isFinite(entropyBits) ? entropyBits : 0);
  const safeNaive = Math.max(
    0,
    Number.isFinite(naivePoolEntropyBits) ? naivePoolEntropyBits : 0,
  );
  const keyspaceLog10 = safeBits * Math.LOG10E * Math.LN2;
  const avgGuessLog10 = Math.max(0, (safeBits - 1) * Math.LOG10E * Math.LN2);

  const scenarios: CrackScenario[] = ATTACKER_SCENARIOS.map((scenario) => ({
    id: scenario.id,
    guessesPerSecond: scenario.guessesPerSecond,
    log10Seconds: avgGuessLog10 - Math.log10(scenario.guessesPerSecond),
  }));

  return {
    entropyBits: safeBits,
    naivePoolEntropyBits: safeNaive,
    poolSize,
    sampleLength,
    keyspaceLog10,
    keyspaceLabel: formatKeyspaceLabel(keyspaceLog10),
    tier: getStrengthTier(safeBits),
    scenarios,
    baselines: ENTROPY_BASELINES.map((b) => ({ ...b })),
  };
}

function fillTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : '',
  );
}

export function formatDurationFromLog10(
  log10Seconds: number,
  labels: DurationLabels,
  formatNum: (value: number, maxFractionDigits?: number) => string,
): string {
  if (!Number.isFinite(log10Seconds) || log10Seconds < 0) {
    return labels.instant;
  }

  const seconds = log10Seconds < 12 ? Math.pow(10, log10Seconds) : Number.POSITIVE_INFINITY;
  if (seconds < 60) {
    return fillTemplate(labels.seconds, { n: formatNum(seconds, 1) });
  }
  const minutes = seconds / 60;
  if (minutes < 60) {
    return fillTemplate(labels.minutes, { n: formatNum(minutes, 1) });
  }
  const hours = minutes / 60;
  if (hours < 24) {
    return fillTemplate(labels.hours, { n: formatNum(hours, 1) });
  }
  const days = hours / 24;
  if (days < 365.25) {
    return fillTemplate(labels.days, { n: formatNum(days, 1) });
  }

  const log10Years = log10Seconds - Math.log10(365.25 * 24 * 3600);
  if (log10Years < 3) {
    return fillTemplate(labels.years, {
      n: formatNum(Math.pow(10, log10Years), 1),
    });
  }
  if (log10Years < 6) {
    return fillTemplate(labels.thousandYears, {
      n: formatNum(Math.pow(10, log10Years - 3), 1),
    });
  }
  if (log10Years < 9) {
    return fillTemplate(labels.millionYears, {
      n: formatNum(Math.pow(10, log10Years - 6), 1),
    });
  }
  if (log10Years < 12) {
    return fillTemplate(labels.billionYears, {
      n: formatNum(Math.pow(10, log10Years - 9), 1),
    });
  }
  if (log10Years < 15) {
    return fillTemplate(labels.trillionYears, {
      n: formatNum(Math.pow(10, log10Years - 12), 1),
    });
  }

  return fillTemplate(labels.powYears, { n: formatNum(log10Years, 1) });
}

interface ParsedPatternToken {
  kind: 'literal' | 'pool';
  value: string;
}

type ParsePatternResult =
  | {
      ok: true;
      tokens: ParsedPatternToken[];
      entropyBits: number;
      avgPoolSize: number;
      classPools: { upper: number; lower: number; digits: number; symbols: number };
    }
  | {
      ok: false;
      error: GeneratorErrorCode;
    };

export function parsePattern(opts: PatternModeOptions): ParsePatternResult {
  const { pattern, customSymbols, excludeAmbiguous, excludeBrackets } = opts;
  if (customSymbols.length > MAX_CUSTOM_SYMBOLS_LEN) {
    return { ok: false, error: 'custom-symbols-too-long' };
  }
  if (pattern.length === 0) {
    return { ok: false, error: 'empty-pattern' };
  }
  if (pattern.length > MAX_PATTERN_LEN) {
    return { ok: false, error: 'pattern-too-long' };
  }

  const upper = filterChars(UPPER_CHARS, excludeAmbiguous, excludeBrackets);
  const lower = filterChars(LOWER_CHARS, excludeAmbiguous, excludeBrackets);
  const digits = filterChars(DIGIT_CHARS, excludeAmbiguous, excludeBrackets);
  const symbols = filterChars(customSymbols, excludeAmbiguous, excludeBrackets);
  const alnum = dedupeChars(upper + lower + digits);
  const consonants = filterChars(CONSONANTS_LOWER, excludeAmbiguous, excludeBrackets);
  const vowels = filterChars(VOWELS_LOWER, excludeAmbiguous, excludeBrackets);

  const tokens: ParsedPatternToken[] = [];
  let entropyBits = 0;
  let poolSum = 0;
  let variableSlots = 0;

  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === '\\') {
      if (i + 1 >= pattern.length) {
        return { ok: false, error: 'trailing-escape' };
      }
      tokens.push({ kind: 'literal', value: pattern[i + 1] });
      i += 1;
      continue;
    }

    let pool: string | null = null;
    if (ch === 'A') pool = upper;
    else if (ch === 'a') pool = lower;
    else if (ch === '9') pool = digits;
    else if (ch === '!') pool = symbols;
    else if (ch === 'X') pool = alnum;
    else if (ch === 'c') pool = consonants;
    else if (ch === 'v') pool = vowels;

    if (pool !== null) {
      if (pool.length === 0) {
        return { ok: false, error: 'empty-pool' };
      }
      tokens.push({ kind: 'pool', value: pool });
      entropyBits += Math.log2(pool.length);
      poolSum += pool.length;
      variableSlots += 1;
    } else {
      tokens.push({ kind: 'literal', value: ch });
    }
  }

  return {
    ok: true,
    tokens,
    entropyBits,
    avgPoolSize: variableSlots > 0 ? Math.round(poolSum / variableSlots) : 0,
    classPools: {
      upper: upper.length,
      lower: lower.length,
      digits: digits.length,
      symbols: symbols.length,
    },
  };
}

function formatBatchLabel(
  numbered: boolean,
  labelPrefix: string,
  indexZeroBased: number,
  batchCount: number,
): string {
  if (!numbered) return '';
  const width = Math.max(3, String(batchCount).length);
  const seq = String(indexZeroBased + 1).padStart(width, '0');
  return `${labelPrefix}${seq}`;
}

export function generateBatch(
  options: BatchOptions,
  rng?: Uint32Rng,
): GenerateBatchResult {
  const { batchCount, prefix, suffix, numbered, labelPrefix, mode } = options;

  if (!Number.isInteger(batchCount) || batchCount < MIN_BATCH || batchCount > MAX_BATCH) {
    return { ok: false, error: 'invalid-batch-count' };
  }
  if (prefix.length > MAX_PREFIX_SUFFIX_LEN || suffix.length > MAX_PREFIX_SUFFIX_LEN) {
    return { ok: false, error: 'prefix-suffix-too-long' };
  }
  if (labelPrefix.length > MAX_LABEL_PREFIX_LEN) {
    return { ok: false, error: 'label-prefix-too-long' };
  }

  let buildOne: (tracker: RngTracker) => string;
  let entropyBreakdown: EntropyBreakdown;
  let classPools = { upper: 0, lower: 0, digits: 0, symbols: 0 };

  if (mode === 'random') {
    const r = options.random;
    if (!Number.isInteger(r.length) || r.length < MIN_LENGTH || r.length > MAX_LENGTH) {
      return { ok: false, error: 'invalid-length' };
    }
    if (r.customSymbols.length > MAX_CUSTOM_SYMBOLS_LEN) {
      return { ok: false, error: 'custom-symbols-too-long' };
    }
    if (!r.useUpper && !r.useLower && !r.useDigits && !r.useSymbols) {
      return { ok: false, error: 'no-char-class' };
    }

    const pools = buildCharacterPools({
      useUpper: r.useUpper,
      useLower: r.useLower,
      useDigits: r.useDigits,
      useSymbols: r.useSymbols,
      customSymbols: r.customSymbols,
      excludeAmbiguous: r.excludeAmbiguous,
      excludeBrackets: r.excludeBrackets,
    });

    if (pools.combined.length === 0) {
      return { ok: false, error: 'empty-pool' };
    }

    const minVals = [r.minUpper, r.minLower, r.minDigits, r.minSymbols];
    for (const m of minVals) {
      if (!Number.isInteger(m) || m < 0) {
        return { ok: false, error: 'invalid-min-count' };
      }
    }

    const effMinUpper = r.useUpper ? r.minUpper : 0;
    const effMinLower = r.useLower ? r.minLower : 0;
    const effMinDigits = r.useDigits ? r.minDigits : 0;
    const effMinSymbols = r.useSymbols ? r.minSymbols : 0;

    if (
      (effMinUpper > 0 && pools.upper.length === 0) ||
      (effMinLower > 0 && pools.lower.length === 0) ||
      (effMinDigits > 0 && pools.digits.length === 0) ||
      (effMinSymbols > 0 && pools.symbols.length === 0)
    ) {
      return { ok: false, error: 'empty-pool' };
    }

    const sumMin = effMinUpper + effMinLower + effMinDigits + effMinSymbols;
    if (sumMin > r.length) {
      return { ok: false, error: 'min-exceeds-length' };
    }

    classPools = {
      upper: pools.upper.length,
      lower: pools.lower.length,
      digits: pools.digits.length,
      symbols: pools.symbols.length,
    };

    const exactBits = computeExactConstrainedEntropyBits(r.length, [
      { poolSize: pools.upper.length, minCount: effMinUpper },
      { poolSize: pools.lower.length, minCount: effMinLower },
      { poolSize: pools.digits.length, minCount: effMinDigits },
      { poolSize: pools.symbols.length, minCount: effMinSymbols },
    ]);
    const naiveBits = r.length * Math.log2(pools.combined.length);

    entropyBreakdown = computeEntropyBreakdown(
      exactBits,
      naiveBits,
      pools.combined.length,
      r.length,
    );

    const activeRequirements: readonly { pool: string; count: number }[] = [
      { pool: pools.upper, count: effMinUpper },
      { pool: pools.lower, count: effMinLower },
      { pool: pools.digits, count: effMinDigits },
      { pool: pools.symbols, count: effMinSymbols },
    ];

    buildOne = (tracker: RngTracker) => {
      const chars: string[] = [];
      for (const req of activeRequirements) {
        for (let i = 0; i < req.count; i += 1) {
          chars.push(req.pool[randomIntUnbiased(req.pool.length, tracker)]);
        }
      }
      const remaining = r.length - chars.length;
      for (let i = 0; i < remaining; i += 1) {
        chars.push(
          pools.combined[randomIntUnbiased(pools.combined.length, tracker)],
        );
      }
      shuffleInPlace(chars, tracker);
      return chars.join('');
    };
  } else if (mode === 'pattern') {
    const parsed = parsePattern(options.pattern);
    if (!parsed.ok) {
      return { ok: false, error: parsed.error };
    }
    classPools = parsed.classPools;
    entropyBreakdown = computeEntropyBreakdown(
      parsed.entropyBits,
      parsed.entropyBits,
      parsed.avgPoolSize,
      parsed.tokens.length,
    );

    buildOne = (tracker: RngTracker) => {
      let out = '';
      for (const token of parsed.tokens) {
        if (token.kind === 'literal') {
          out += token.value;
        } else {
          out += token.value[randomIntUnbiased(token.value.length, tracker)];
        }
      }
      return out;
    };
  } else {
    const p = options.pronounceable;
    if (
      !Number.isInteger(p.syllableCount) ||
      p.syllableCount < MIN_SYLLABLE_COUNT ||
      p.syllableCount > MAX_SYLLABLE_COUNT
    ) {
      return { ok: false, error: 'invalid-syllable-count' };
    }
    if (
      !Number.isInteger(p.appendDigits) ||
      p.appendDigits < 0 ||
      p.appendDigits > MAX_APPEND_DIGITS
    ) {
      return { ok: false, error: 'invalid-append-digits' };
    }
    if (p.customSymbols.length > MAX_CUSTOM_SYMBOLS_LEN) {
      return { ok: false, error: 'custom-symbols-too-long' };
    }

    const consonants = filterChars(
      CONSONANTS_LOWER,
      p.excludeAmbiguous,
      p.excludeBrackets,
    );
    const vowels = filterChars(VOWELS_LOWER, p.excludeAmbiguous, p.excludeBrackets);
    const digits = filterChars(DIGIT_CHARS, p.excludeAmbiguous, p.excludeBrackets);
    const symbols = filterChars(
      p.customSymbols,
      p.excludeAmbiguous,
      p.excludeBrackets,
    );

    if (
      consonants.length === 0 ||
      vowels.length === 0 ||
      (p.appendDigits > 0 && digits.length === 0) ||
      (p.appendSymbol && symbols.length === 0)
    ) {
      return { ok: false, error: 'empty-pool' };
    }

    classPools = {
      upper: p.capitalizeMode === 'lower' ? 0 : consonants.length,
      lower: consonants.length + vowels.length,
      digits: p.appendDigits > 0 ? digits.length : 0,
      symbols: p.appendSymbol ? symbols.length : 0,
    };

    const syllableChoices = consonants.length * vowels.length * consonants.length;
    const capBits = p.capitalizeMode === 'random-title' ? p.syllableCount : 0;
    const digitBits = p.appendDigits > 0 ? p.appendDigits * Math.log2(digits.length) : 0;
    const symbolBits = p.appendSymbol ? Math.log2(symbols.length) : 0;
    const totalBits = p.syllableCount * Math.log2(syllableChoices) + capBits + digitBits + symbolBits;

    const sampleLength =
      p.syllableCount * 3 +
      (p.syllableCount - 1) * p.separator.length +
      p.appendDigits +
      (p.appendSymbol ? 1 : 0);

    entropyBreakdown = computeEntropyBreakdown(
      totalBits,
      totalBits,
      consonants.length + vowels.length,
      sampleLength,
    );

    buildOne = (tracker: RngTracker) => {
      const groups: string[] = [];
      for (let g = 0; g < p.syllableCount; g += 1) {
        const c1 = consonants[randomIntUnbiased(consonants.length, tracker)];
        const v = vowels[randomIntUnbiased(vowels.length, tracker)];
        const c2 = consonants[randomIntUnbiased(consonants.length, tracker)];
        const shouldTitle =
          p.capitalizeMode === 'title' ||
          (p.capitalizeMode === 'random-title' && randomIntUnbiased(2, tracker) === 1);
        groups.push((shouldTitle ? c1.toUpperCase() : c1) + v + c2);
      }
      let out = groups.join(p.separator);
      if (p.appendDigits > 0) {
        for (let d = 0; d < p.appendDigits; d += 1) {
          out += digits[randomIntUnbiased(digits.length, tracker)];
        }
      }
      if (p.appendSymbol) {
        out += symbols[randomIntUnbiased(symbols.length, tracker)];
      }
      return out;
    };
  }

  // Fast keyspace feasibility check for guaranteed unique batch
  if (entropyBreakdown.entropyBits < Math.log2(batchCount)) {
    return { ok: false, error: 'insufficient-keyspace' };
  }

  let tracker: RngTracker;
  try {
    const activeRng = rng ?? createWebCryptoRng();
    tracker = createRngTracker(activeRng);
  } catch (err) {
    if (err instanceof InternalRngError) {
      return { ok: false, error: err.code };
    }
    return { ok: false, error: 'rng-failed' };
  }

  const seen = new Set<string>();
  const items: GeneratedItem[] = [];
  let duplicateRetries = 0;
  const maxRetriesPerItem = 40;

  try {
    for (let i = 0; i < batchCount; i += 1) {
      let candidate = '';
      let accepted = false;
      for (let attempt = 0; attempt <= maxRetriesPerItem; attempt += 1) {
        const raw = buildOne(tracker);
        if (!seen.has(raw)) {
          seen.add(raw);
          candidate = raw;
          accepted = true;
          break;
        }
        duplicateRetries += 1;
      }
      if (!accepted) {
        return { ok: false, error: 'uniqueness-exhausted' };
      }

      const label = formatBatchLabel(numbered, labelPrefix, i, batchCount);
      const wrapped = `${prefix}${candidate}${suffix}`;
      const formatted = label ? `${label}: ${wrapped}` : wrapped;

      items.push({
        index: i + 1,
        label,
        raw: wrapped,
        formatted,
        entropyBits: entropyBreakdown.entropyBits,
      });
    }
  } catch (err) {
    if (err instanceof InternalRngError) {
      return { ok: false, error: err.code };
    }
    return { ok: false, error: 'rng-failed' };
  }

  return {
    ok: true,
    items,
    entropy: entropyBreakdown,
    audit: {
      drawn: tracker.drawn,
      rejected: tracker.rejected,
      duplicateRetries,
      uniqueGuaranteed: true,
      classPools,
    },
  };
}

/**
 * Neutralizes CSV spreadsheet formula injection by prefixing values that
 * begin with '=', '+', '-', '@', tab, or CR with a leading single quote.
 */
export function csvEscapeFormulaSafe(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function formatBatchForCopy(
  items: readonly GeneratedItem[],
  delimiter: 'newline' | 'comma',
  includeLabels: boolean,
): string {
  const values = items.map((item) => (includeLabels && item.label ? item.formatted : item.raw));
  return delimiter === 'comma' ? values.join(', ') : values.join('\n');
}

export function formatBatchTxt(
  items: readonly GeneratedItem[],
  includeLabels: boolean,
): string {
  return formatBatchForCopy(items, 'newline', includeLabels);
}

export function formatBatchCsv(
  items: readonly GeneratedItem[],
  headers: {
    index: string;
    label: string;
    password: string;
    entropyBits: string;
  },
): string {
  const rows: string[] = [
    [
      csvEscapeFormulaSafe(headers.index),
      csvEscapeFormulaSafe(headers.label),
      csvEscapeFormulaSafe(headers.password),
      csvEscapeFormulaSafe(headers.entropyBits),
    ].join(','),
  ];

  for (const item of items) {
    rows.push(
      [
        csvEscapeFormulaSafe(String(item.index)),
        csvEscapeFormulaSafe(item.label),
        csvEscapeFormulaSafe(item.raw),
        csvEscapeFormulaSafe(item.entropyBits.toFixed(2)),
      ].join(','),
    );
  }
  return rows.join('\n');
}
