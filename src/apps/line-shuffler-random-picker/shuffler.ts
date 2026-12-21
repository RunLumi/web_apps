export type DrawMode = 'shuffle' | 'pick' | 'groups';
export type RngMode = 'seed' | 'crypto';

export const BOUNDS = {
  maxInputChars: 250_000,
  maxEntries: 10_000,
  minPickCount: 1,
  maxPickCount: 10_000,
  minGroupCount: 2,
  maxGroupCount: 100,
  maxHistoryItems: 10,
  maxWeight: 1_000_000,
  maxSeedLength: 128,
} as const;

export const DEFAULT_SEED = 'raffle-2026';

export const SAMPLE_PLAIN_LINES = [
  'Maya Lin',
  'Omar Farooq',
  'Sofia Morales',
  'Kenji Takahashi',
  'Nadia Benali',
  'Liam O’Connor',
  'Priya Nair',
  'Lucas Ferreira',
  'Hannah Lindqvist',
  'Minh Nguyen',
  'Chloé Laurent',
  'David Kim',
].join('\n');

export const SAMPLE_WEIGHTED_LINES = [
  'Maya Lin | 5',
  'Omar Farooq | 3',
  'Sofia Morales | 4',
  'Kenji Takahashi | 2',
  'Nadia Benali | 6',
  'Liam O’Connor | 1',
  'Priya Nair | 3',
  'Lucas Ferreira | 2',
  'Hannah Lindqvist | 4',
  'Minh Nguyen | 5',
  'Chloé Laurent | 2',
  'David Kim | 3',
].join('\n');

export type CleanupOptions = {
  trimWhitespace: boolean;
  ignoreBlankLines: boolean;
  removeDuplicates: boolean;
  caseSensitiveDuplicates: boolean;
  stripPrefixes: boolean;
  weightedMode: boolean;
};

export const DEFAULT_CLEANUP_OPTIONS: CleanupOptions = {
  trimWhitespace: true,
  ignoreBlankLines: true,
  removeDuplicates: true,
  caseSensitiveDuplicates: false,
  stripPrefixes: true,
  weightedMode: false,
};

export type PoolEntry = {
  id: number;
  raw: string;
  label: string;
  weight: number;
  odds: number; // fraction in [0, 1]
};

export type InvalidWeightLine = {
  lineNumber: number;
  raw: string;
};

export type ParsedPool = {
  rawLineCount: number;
  nonEmptyRawCount: number;
  blankLinesRemoved: number;
  duplicatesRemoved: number;
  prefixesStripped: number;
  invalidWeightLines: InvalidWeightLine[];
  entries: PoolEntry[];
  uniqueCount: number;
  totalWeight: number;
  tooLong: boolean;
  tooManyEntries: boolean;
};

export type DrawErrorCode =
  | 'emptyPool'
  | 'tooLong'
  | 'tooManyEntries'
  | 'invalidPickCount'
  | 'pickExceedsPool'
  | 'invalidGroupCount'
  | 'groupsExceedPool'
  | 'emptySeed'
  | 'seedTooLong'
  | 'cryptoUnavailable';

export type ShuffleResult = {
  mode: 'shuffle';
  items: PoolEntry[];
  rngMode: RngMode;
  seedUsed: string | null;
  seedHash: number | null;
};

export type PickResult = {
  mode: 'pick';
  items: PoolEntry[];
  withReplacement: boolean;
  weighted: boolean;
  rngMode: RngMode;
  seedUsed: string | null;
  seedHash: number | null;
};

export type GroupsResult = {
  mode: 'groups';
  groups: PoolEntry[][];
  rngMode: RngMode;
  seedUsed: string | null;
  seedHash: number | null;
};

export type DrawResult = ShuffleResult | PickResult | GroupsResult;

export type DrawOutcome =
  | { ok: true; result: DrawResult }
  | { ok: false; error: DrawErrorCode };

export type DrawRequest = {
  mode: DrawMode;
  rngMode: RngMode;
  seed: string;
  pickCount: number;
  withReplacement: boolean;
  weighted: boolean;
  groupCount: number;
};

export type DrawHistoryEntry = {
  id: number;
  timeLabel: string;
  mode: DrawMode;
  rngMode: RngMode;
  seedUsed: string | null;
  poolSize: number;
  itemCount: number;
  groupCount: number;
  preview: string[];
  outputText: string;
};

export type OutputFormatOptions = {
  numberOutput: boolean;
  groupPrefix: string;
};

export type CsvHeaders = {
  rank: string;
  pick: string;
  group: string;
  member: string;
  item: string;
  weight: string;
  odds: string;
};

/**
 * FNV-1a 32-bit hash for converting arbitrary text seeds into a uint32 state.
 */
export function hashSeedToUint32(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Mulberry32 deterministic 32-bit PRNG returning uniform floats in [0, 1).
 */
export function createMulberry32(seed: number | string): () => number {
  let state = (typeof seed === 'string' ? hashSeedToUint32(seed) : seed) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Cryptographically strong RNG backed by Web Crypto (`crypto.getRandomValues`).
 */
export function createCryptoRng(): (() => number) | null {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    return null;
  }
  const buffer = new Uint32Array(1);
  return () => {
    cryptoObj.getRandomValues(buffer);
    return buffer[0] / 4294967296;
  };
}

/**
 * Generates an 8-character lowercase hex seed suitable for reproducible draws.
 */
export function generateSeedString(rng?: () => number): string {
  const source = rng ?? createCryptoRng();
  if (source) {
    const value = Math.floor(source() * 0x100000000) >>> 0;
    return value.toString(16).padStart(8, '0');
  }
  return ((Date.now() ^ 0x9e3779b9) >>> 0).toString(16).padStart(8, '0');
}

const LEADING_PREFIX_RE = /^(?:[-*•–—]\s+|\d+[.)]\s+|\[\s*[xX ]?\s*\]\s+)/;
const PIPE_WEIGHT_RE = /^(.+?)\s*\|\s*([+-]?\d+(?:\.\d+)?)\s*$/;
// Require at least one letter or whitespace in the label so times like "10:30" are not split.
const COLON_WEIGHT_RE = /^((?=.*[\p{L}\s]).+?)\s*:\s*([+-]?\d+(?:\.\d+)?)\s*$/u;

export function stripLeadingPrefix(line: string): { text: string; stripped: boolean } {
  const cleaned = line.replace(LEADING_PREFIX_RE, '');
  return { text: cleaned, stripped: cleaned !== line };
}

export function parseWeightedLine(
  line: string,
): { label: string; weight: number; valid: boolean } {
  const pipeMatch = PIPE_WEIGHT_RE.exec(line);
  const match = pipeMatch ?? COLON_WEIGHT_RE.exec(line);
  if (!match) {
    return { label: line, weight: 1, valid: true };
  }
  const label = match[1].trim();
  const numeric = Number(match[2]);
  if (!label || !Number.isFinite(numeric) || numeric <= 0 || numeric > BOUNDS.maxWeight) {
    return { label: line, weight: 0, valid: false };
  }
  return { label, weight: numeric, valid: true };
}

/**
 * Parses and cleans the raw multiline input into a normalized entry pool with statistics.
 */
export function parsePool(rawText: string, options: CleanupOptions): ParsedPool {
  if (rawText.length > BOUNDS.maxInputChars) {
    return {
      rawLineCount: 0,
      nonEmptyRawCount: 0,
      blankLinesRemoved: 0,
      duplicatesRemoved: 0,
      prefixesStripped: 0,
      invalidWeightLines: [],
      entries: [],
      uniqueCount: 0,
      totalWeight: 0,
      tooLong: true,
      tooManyEntries: false,
    };
  }

  const lines = rawText.length === 0 ? [] : rawText.split(/\r?\n/);
  const rawLineCount = lines.length;
  let nonEmptyRawCount = 0;
  let blankLinesRemoved = 0;
  let duplicatesRemoved = 0;
  let prefixesStripped = 0;
  const invalidWeightLines: InvalidWeightLine[] = [];
  const seen = new Set<string>();
  const intermediate: Array<{ id: number; raw: string; label: string; weight: number }> = [];
  let tooManyEntries = false;

  for (let i = 0; i < lines.length; i += 1) {
    const original = lines[i];
    if (original.trim().length > 0) {
      nonEmptyRawCount += 1;
    }

    let working = options.trimWhitespace ? original.trim() : original;
    if (working.trim().length === 0) {
      if (options.ignoreBlankLines) {
        blankLinesRemoved += 1;
        continue;
      }
    }

    if (options.stripPrefixes) {
      const stripped = stripLeadingPrefix(working);
      if (stripped.stripped) {
        prefixesStripped += 1;
        working = options.trimWhitespace ? stripped.text.trim() : stripped.text;
      }
    }

    if (options.ignoreBlankLines && working.trim().length === 0) {
      blankLinesRemoved += 1;
      continue;
    }

    let label = working;
    let weight = 1;
    if (options.weightedMode) {
      const parsed = parseWeightedLine(working);
      if (!parsed.valid) {
        invalidWeightLines.push({ lineNumber: i + 1, raw: original.trim() });
        continue;
      }
      label = parsed.label;
      weight = parsed.weight;
    }

    if (options.removeDuplicates) {
      const key = options.caseSensitiveDuplicates ? label : label.toLowerCase();
      if (seen.has(key)) {
        duplicatesRemoved += 1;
        continue;
      }
      seen.add(key);
    }

    if (intermediate.length >= BOUNDS.maxEntries) {
      tooManyEntries = true;
      break;
    }

    intermediate.push({
      id: intermediate.length + 1,
      raw: original,
      label,
      weight,
    });
  }

  const weights: number[] = intermediate.map((item) => item.weight);
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);

  const entries: PoolEntry[] = intermediate.map((item) => ({
    ...item,
    odds: totalWeight > 0 ? item.weight / totalWeight : 0,
  }));

  return {
    rawLineCount,
    nonEmptyRawCount,
    blankLinesRemoved,
    duplicatesRemoved,
    prefixesStripped,
    invalidWeightLines,
    entries,
    uniqueCount: entries.length,
    totalWeight,
    tooLong: false,
    tooManyEntries,
  };
}

/**
 * Unbiased Fisher–Yates shuffle returning a new array without mutating input.
 */
export function fisherYatesShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Efraimidis–Spirakis weighted sampling without replacement (exact, unbiased).
 * Uses log-space keys ln(u) / w for numerical stability across large weights.
 */
export function weightedSampleWithoutReplacement(
  entries: readonly PoolEntry[],
  count: number,
  rng: () => number,
): PoolEntry[] {
  const keyed = entries.map((entry, index) => {
    const u = Math.max(rng(), Number.MIN_VALUE);
    const key = Math.log(u) / Math.max(entry.weight, Number.MIN_VALUE);
    return { entry, key, index };
  });
  keyed.sort((a, b) => b.key - a.key || a.index - b.index);
  return keyed.slice(0, count).map((k) => k.entry);
}

/**
 * Cumulative-weight binary search for O(k log n) weighted sampling with replacement.
 */
export function weightedSampleWithReplacement(
  entries: readonly PoolEntry[],
  count: number,
  rng: () => number,
): PoolEntry[] {
  const cumulative: number[] = [];
  let running = 0;
  for (let i = 0; i < entries.length; i += 1) {
    running += entries[i].weight;
    cumulative.push(running);
  }
  const picked: PoolEntry[] = [];
  for (let k = 0; k < count; k += 1) {
    const target = rng() * running;
    let lo = 0;
    let hi = cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cumulative[mid] <= target) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    picked.push(entries[lo]);
  }
  return picked;
}

/**
 * Picks K random winners from the entry pool.
 */
export function pickEntries(
  entries: readonly PoolEntry[],
  count: number,
  options: { withReplacement: boolean; weighted: boolean },
  rng: () => number,
): PoolEntry[] {
  if (options.weighted) {
    if (options.withReplacement) {
      return weightedSampleWithReplacement(entries, count, rng);
    }
    return weightedSampleWithoutReplacement(entries, count, rng);
  }

  if (options.withReplacement) {
    const picked: PoolEntry[] = [];
    for (let i = 0; i < count; i += 1) {
      const idx = Math.floor(rng() * entries.length);
      picked.push(entries[idx]);
    }
    return picked;
  }

  return fisherYatesShuffle(entries, rng).slice(0, count);
}

/**
 * Shuffles entries with Fisher–Yates and deals them round-robin into N balanced groups.
 */
export function splitIntoGroups(
  entries: readonly PoolEntry[],
  groupCount: number,
  rng: () => number,
): PoolEntry[][] {
  const shuffled = fisherYatesShuffle(entries, rng);
  const groups: PoolEntry[][] = Array.from({ length: groupCount }, () => []);
  for (let i = 0; i < shuffled.length; i += 1) {
    groups[i % groupCount].push(shuffled[i]);
  }
  return groups;
}

/**
 * Executes a validated draw request against a parsed pool.
 */
export function runDraw(
  pool: ParsedPool,
  request: DrawRequest,
  rngOverride?: () => number,
): DrawOutcome {
  if (pool.tooLong) return { ok: false, error: 'tooLong' };
  if (pool.tooManyEntries) return { ok: false, error: 'tooManyEntries' };
  if (pool.entries.length === 0) return { ok: false, error: 'emptyPool' };

  let rng: () => number;
  let seedUsed: string | null = null;
  let seedHash: number | null = null;

  if (rngOverride) {
    rng = rngOverride;
    if (request.rngMode === 'seed') {
      seedUsed = request.seed.trim();
      seedHash = hashSeedToUint32(seedUsed);
    }
  } else if (request.rngMode === 'seed') {
    const trimmedSeed = request.seed.trim();
    if (!trimmedSeed) return { ok: false, error: 'emptySeed' };
    if (trimmedSeed.length > BOUNDS.maxSeedLength) return { ok: false, error: 'seedTooLong' };
    seedUsed = trimmedSeed;
    seedHash = hashSeedToUint32(trimmedSeed);
    rng = createMulberry32(seedHash);
  } else {
    const cryptoRng = createCryptoRng();
    if (!cryptoRng) return { ok: false, error: 'cryptoUnavailable' };
    rng = cryptoRng;
  }

  if (request.mode === 'shuffle') {
    return {
      ok: true,
      result: {
        mode: 'shuffle',
        items: fisherYatesShuffle(pool.entries, rng),
        rngMode: request.rngMode,
        seedUsed,
        seedHash,
      },
    };
  }

  if (request.mode === 'pick') {
    const count = Math.floor(request.pickCount);
    if (
      !Number.isFinite(request.pickCount) ||
      count < BOUNDS.minPickCount ||
      count > BOUNDS.maxPickCount
    ) {
      return { ok: false, error: 'invalidPickCount' };
    }
    if (!request.withReplacement && count > pool.entries.length) {
      return { ok: false, error: 'pickExceedsPool' };
    }
    return {
      ok: true,
      result: {
        mode: 'pick',
        items: pickEntries(
          pool.entries,
          count,
          { withReplacement: request.withReplacement, weighted: request.weighted },
          rng,
        ),
        withReplacement: request.withReplacement,
        weighted: request.weighted,
        rngMode: request.rngMode,
        seedUsed,
        seedHash,
      },
    };
  }

  const groupCount = Math.floor(request.groupCount);
  if (
    !Number.isFinite(request.groupCount) ||
    groupCount < BOUNDS.minGroupCount ||
    groupCount > BOUNDS.maxGroupCount
  ) {
    return { ok: false, error: 'invalidGroupCount' };
  }
  if (groupCount > pool.entries.length) {
    return { ok: false, error: 'groupsExceedPool' };
  }

  return {
    ok: true,
    result: {
      mode: 'groups',
      groups: splitIntoGroups(pool.entries, groupCount, rng),
      rngMode: request.rngMode,
      seedUsed,
      seedHash,
    },
  };
}

/**
 * Formats a draw result as plain text suitable for display, clipboard copy, or .txt export.
 */
export function formatResultText(result: DrawResult, options: OutputFormatOptions): string {
  if (result.mode === 'groups') {
    return result.groups
      .map((group, gi) => {
        const heading = `${options.groupPrefix} ${gi + 1}`;
        const rows = group.map((entry, mi) =>
          options.numberOutput ? `${mi + 1}. ${entry.label}` : entry.label,
        );
        return [heading, ...rows].join('\n');
      })
      .join('\n\n');
  }

  return result.items
    .map((entry, idx) => (options.numberOutput ? `${idx + 1}. ${entry.label}` : entry.label))
    .join('\n');
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

/**
 * Formats a draw result as RFC 4180 CSV with localized headers.
 */
export function formatResultCsv(result: DrawResult, headers: CsvHeaders): string {
  if (result.mode === 'groups') {
    const lines = [[headers.group, headers.member, headers.item, headers.weight].map(escapeCsvCell).join(',')];
    for (let gi = 0; gi < result.groups.length; gi += 1) {
      const group = result.groups[gi];
      for (let mi = 0; mi < group.length; mi += 1) {
        const entry = group[mi];
        lines.push([gi + 1, mi + 1, entry.label, entry.weight].map(escapeCsvCell).join(','));
      }
    }
    return lines.join('\n');
  }

  const firstHeader = result.mode === 'pick' ? headers.pick : headers.rank;
  const lines = [[firstHeader, headers.item, headers.weight, headers.odds].map(escapeCsvCell).join(',')];
  for (let i = 0; i < result.items.length; i += 1) {
    const entry = result.items[i];
    const oddsPct = (entry.odds * 100).toFixed(2);
    lines.push([i + 1, entry.label, entry.weight, oddsPct].map(escapeCsvCell).join(','));
  }
  return lines.join('\n');
}

/**
 * Formats the 32-bit seed hash as an uppercase 8-digit hex string for display/audit logs.
 */
export function formatSeedHex(seedHash: number): string {
  return `0x${(seedHash >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}
