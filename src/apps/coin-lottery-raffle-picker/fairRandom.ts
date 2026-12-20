export const UINT32_RANGE = 0x1_0000_0000;
export const MAX_UINT32 = 0xffff_ffff;
export const MAX_REJECTION_ATTEMPTS = 1024;

export const COIN_BATCH_SIZES = [1, 5, 10, 50, 100, 1000] as const;
export type CoinBatchSize = (typeof COIN_BATCH_SIZES)[number];
export type CoinSide = 'heads' | 'tails';
export const MAX_COIN_TALLY_DISPLAY = 60;

export const LOTTERY_PRESET_IDS = [
  'powerball',
  'megaMillions',
  'euroMillions',
  'lotto649',
  'vietlottMega645',
  'custom',
] as const;
export type LotteryPresetId = (typeof LOTTERY_PRESET_IDS)[number];

export const MIN_LOTTERY_LINES = 1;
export const MAX_LOTTERY_LINES = 10;
export const MIN_LOTTERY_MAIN_COUNT = 1;
export const MAX_LOTTERY_MAIN_COUNT = 12;
export const MAX_LOTTERY_MAIN_MAX = 99;
export const MAX_LOTTERY_BONUS_COUNT = 4;
export const MAX_LOTTERY_BONUS_MAX = 99;

export const MIN_RAFFLE_ENTRIES = 2;
export const MAX_RAFFLE_ENTRIES = 200;
export const MAX_RAFFLE_LABEL_LENGTH = 60;
export const MIN_RAFFLE_WEIGHT = 0.01;
export const MAX_RAFFLE_WEIGHT = 10000;
export const WEIGHT_TICKET_SCALE = 100;
export const MIN_RAFFLE_WINNERS = 1;
export const MAX_RAFFLE_WINNERS = 50;

export type Uint32Rng = () => number;

export type RejectionStats = {
  range: number;
  limit: number;
  discardedValues: number;
  acceptanceRate: number;
  rejectionProbability: number;
};

export type UnbiasedIntResult = {
  value: number;
  rejected: number;
};

export type CoinFlipStats = {
  total: number;
  heads: number;
  tails: number;
  headsRate: number;
  tailsRate: number;
  /** Signed percentage-point deviation of Heads from 50% (e.g., +4 means 54% Heads). */
  deviationPct: number;
  currentStreakSide: CoinSide | null;
  currentStreakLength: number;
  longestHeadsStreak: number;
  longestTailsStreak: number;
  longestStreakSide: CoinSide | null;
  longestStreakLength: number;
  lastSide: CoinSide | null;
  totalRejected: number;
};

export type CoinBatchResult = {
  flips: CoinSide[];
  rejected: number;
};

export type LotteryPresetSpec = {
  id: LotteryPresetId;
  mainCount: number;
  mainMax: number;
  bonusCount: number;
  bonusMax: number;
  bonusColor: string;
};

export type LotteryErrorCode =
  | 'invalidMainCount'
  | 'invalidMainMax'
  | 'invalidBonusCount'
  | 'invalidBonusMax'
  | 'invalidLineCount';

export type LotteryLine = {
  index: number;
  main: number[];
  bonus: number[];
  rejected: number;
};

export type LotteryDrawResult =
  | {
      ok: true;
      lines: LotteryLine[];
      totalRejected: number;
      mainOdds: number;
      fullOdds: number;
    }
  | {
      ok: false;
      error: LotteryErrorCode;
    };

export type RaffleEntry = {
  id: string;
  label: string;
  weight: number;
  tickets: number;
};

export type RaffleEntryOdds = RaffleEntry & {
  probability: number;
};

export type RaffleErrorCode =
  | 'empty'
  | 'tooFew'
  | 'tooMany'
  | 'invalidWeight'
  | 'labelTooLong'
  | 'invalidWinnerCount'
  | 'tooManyWinners';

export type ParseRaffleResult =
  | {
      ok: true;
      entries: RaffleEntry[];
      totalWeight: number;
      totalTickets: number;
    }
  | {
      ok: false;
      error: RaffleErrorCode;
      line?: number;
      value?: string;
    };

export type RaffleWinner = {
  rank: number;
  drawIndex: number;
  entry: RaffleEntry;
  initialProbability: number;
  drawProbability: number;
  ticketsAtDraw: number;
  totalTicketsAtDraw: number;
  rejected: number;
};

export type RaffleResult =
  | {
      ok: true;
      winners: RaffleWinner[];
      remaining: RaffleEntry[];
      withoutReplacement: boolean;
      totalRejected: number;
      initialOdds: RaffleEntryOdds[];
    }
  | {
      ok: false;
      error: RaffleErrorCode;
    };

export type RaffleAuditLabels = {
  header: string;
  modeLine: string;
  winnerLine: (rank: number, label: string, initialPct: string, drawPct: string) => string;
  rejectedLine: string;
  remainingLabel: string;
  noneLabel: string;
};

export const LOTTERY_PRESETS: Record<LotteryPresetId, LotteryPresetSpec> = {
  powerball: {
    id: 'powerball',
    mainCount: 5,
    mainMax: 69,
    bonusCount: 1,
    bonusMax: 26,
    bonusColor: '#dc2626',
  },
  megaMillions: {
    id: 'megaMillions',
    mainCount: 5,
    mainMax: 70,
    bonusCount: 1,
    bonusMax: 25,
    bonusColor: '#d97706',
  },
  euroMillions: {
    id: 'euroMillions',
    mainCount: 5,
    mainMax: 50,
    bonusCount: 2,
    bonusMax: 12,
    bonusColor: '#ca8a04',
  },
  lotto649: {
    id: 'lotto649',
    mainCount: 6,
    mainMax: 49,
    bonusCount: 0,
    bonusMax: 0,
    bonusColor: '#2563eb',
  },
  vietlottMega645: {
    id: 'vietlottMega645',
    mainCount: 6,
    mainMax: 45,
    bonusCount: 0,
    bonusMax: 0,
    bonusColor: '#059669',
  },
  custom: {
    id: 'custom',
    mainCount: 6,
    mainMax: 49,
    bonusCount: 1,
    bonusMax: 10,
    bonusColor: '#7c3aed',
  },
};

const NUMERIC_WEIGHT_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
const INVALID_WEIGHT_TOKEN_RE = /^(?:nan|inf|infinity|[+-]inf(?:inity)?)$/i;

/**
 * Draws a cryptographically secure unsigned 32-bit integer in [0, 2^32 - 1]
 * from the browser/Node Web Crypto API.
 */
export function cryptoUint32(): number {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Cryptographically secure random generator is unavailable.');
  }
  const buffer = new Uint32Array(1);
  cryptoObj.getRandomValues(buffer);
  return buffer[0];
}

/**
 * Returns the exact upper exclusive acceptance threshold so raw values in
 * [0, limit) map uniformly onto [0, range - 1] with zero modulo bias.
 */
export function rejectionSampleLimit(range: number): number {
  if (!Number.isInteger(range) || range < 1 || range > UINT32_RANGE) {
    throw new RangeError(`Range must be an integer between 1 and ${UINT32_RANGE}.`);
  }
  const remainder = UINT32_RANGE % range;
  return UINT32_RANGE - remainder;
}

/**
 * Computes exact rejection-sampling metadata for any range in [1, 2^32].
 */
export function rejectionSampleStats(range: number): RejectionStats {
  const limit = rejectionSampleLimit(range);
  const discardedValues = UINT32_RANGE - limit;
  const acceptanceRate = limit / UINT32_RANGE;
  return {
    range,
    limit,
    discardedValues,
    acceptanceRate,
    rejectionProbability: discardedValues / UINT32_RANGE,
  };
}

/**
 * Draws an unbiased integer uniformly in [0, range - 1] using rejection sampling
 * over unsigned 32-bit CSPRNG outputs (zero modulo bias).
 */
export function nextUnbiasedInt(
  range: number,
  rng: Uint32Rng = cryptoUint32,
  maxAttempts = MAX_REJECTION_ATTEMPTS,
): UnbiasedIntResult {
  const limit = rejectionSampleLimit(range);
  let rejected = 0;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const raw = rng();
    if (!Number.isInteger(raw) || raw < 0 || raw > MAX_UINT32) {
      throw new RangeError(`RNG sample must be an integer between 0 and ${MAX_UINT32}.`);
    }
    if (raw < limit) {
      return {
        value: raw % range,
        rejected,
      };
    }
    rejected += 1;
  }

  throw new Error('Rejection sampling exceeded maximum attempts.');
}

/**
 * Draws an unbiased integer uniformly in [min, max] inclusive.
 */
export function randomIntInclusive(
  min: number,
  max: number,
  rng: Uint32Rng = cryptoUint32,
): UnbiasedIntResult {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) {
    throw new RangeError('Bounds must be safe integers with min <= max.');
  }
  const span = max - min + 1;
  const sample = nextUnbiasedInt(span, rng);
  return {
    value: min + sample.value,
    rejected: sample.rejected,
  };
}

export function createEmptyCoinStats(): CoinFlipStats {
  return {
    total: 0,
    heads: 0,
    tails: 0,
    headsRate: 0,
    tailsRate: 0,
    deviationPct: 0,
    currentStreakSide: null,
    currentStreakLength: 0,
    longestHeadsStreak: 0,
    longestTailsStreak: 0,
    longestStreakSide: null,
    longestStreakLength: 0,
    lastSide: null,
    totalRejected: 0,
  };
}

function finalizeCoinStreak(
  headsStreak: number,
  tailsStreak: number,
): { side: CoinSide | null; length: number } {
  if (headsStreak === 0 && tailsStreak === 0) {
    return { side: null, length: 0 };
  }
  if (headsStreak >= tailsStreak) {
    return { side: 'heads', length: headsStreak };
  }
  return { side: 'tails', length: tailsStreak };
}

/**
 * Incrementally folds a batch of coin flips into running statistics so very
 * large sessions remain exact and O(batch.length).
 */
export function mergeCoinStats(
  previous: CoinFlipStats,
  incoming: readonly CoinSide[],
  incomingRejected = 0,
): CoinFlipStats {
  let heads = previous.heads;
  let tails = previous.tails;
  let currentStreakSide: CoinSide | null = previous.currentStreakSide;
  let currentStreakLength = previous.currentStreakLength;
  let longestHeadsStreak = previous.longestHeadsStreak;
  let longestTailsStreak = previous.longestTailsStreak;
  let lastSide: CoinSide | null = previous.lastSide;

  for (let i = 0; i < incoming.length; i += 1) {
    const side = incoming[i];
    if (side === 'heads') {
      heads += 1;
    } else {
      tails += 1;
    }

    if (side === currentStreakSide) {
      currentStreakLength += 1;
    } else {
      currentStreakSide = side;
      currentStreakLength = 1;
    }

    if (side === 'heads' && currentStreakLength > longestHeadsStreak) {
      longestHeadsStreak = currentStreakLength;
    }
    if (side === 'tails' && currentStreakLength > longestTailsStreak) {
      longestTailsStreak = currentStreakLength;
    }

    lastSide = side;
  }

  const total = heads + tails;
  const headsRate = total > 0 ? heads / total : 0;
  const tailsRate = total > 0 ? tails / total : 0;
  const deviationPct = total > 0 ? (headsRate - 0.5) * 100 : 0;
  const longest = finalizeCoinStreak(longestHeadsStreak, longestTailsStreak);

  return {
    total,
    heads,
    tails,
    headsRate,
    tailsRate,
    deviationPct: Object.is(deviationPct, -0) ? 0 : deviationPct,
    currentStreakSide,
    currentStreakLength,
    longestHeadsStreak,
    longestTailsStreak,
    longestStreakSide: longest.side,
    longestStreakLength: longest.length,
    lastSide,
    totalRejected: previous.totalRejected + incomingRejected,
  };
}

export function computeCoinStats(flips: readonly CoinSide[], totalRejected = 0): CoinFlipStats {
  return mergeCoinStats(createEmptyCoinStats(), flips, totalRejected);
}

export function flipCoinBatch(count: number, rng: Uint32Rng = cryptoUint32): CoinBatchResult {
  if (!Number.isInteger(count) || count < 1 || count > 1000) {
    throw new RangeError('Coin flip batch size must be an integer between 1 and 1000.');
  }
  const flips: CoinSide[] = [];
  let rejected = 0;

  for (let i = 0; i < count; i += 1) {
    const draw = nextUnbiasedInt(2, rng);
    flips.push(draw.value === 0 ? 'heads' : 'tails');
    rejected += draw.rejected;
  }

  return { flips, rejected };
}

/**
 * Exact binomial coefficient C(n, k) using integer multiplication/division.
 */
export function combinations(n: number, k: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n) {
    return 0;
  }
  const effectiveK = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= effectiveK; i += 1) {
    result = (result * (n - effectiveK + i)) / i;
  }
  return Math.round(result);
}

export function validateLotteryConfig(
  config: Pick<LotteryPresetSpec, 'mainCount' | 'mainMax' | 'bonusCount' | 'bonusMax'>,
  lineCount: number,
): LotteryErrorCode | null {
  if (
    !Number.isInteger(config.mainCount) ||
    config.mainCount < MIN_LOTTERY_MAIN_COUNT ||
    config.mainCount > MAX_LOTTERY_MAIN_COUNT
  ) {
    return 'invalidMainCount';
  }
  if (
    !Number.isInteger(config.mainMax) ||
    config.mainMax < config.mainCount ||
    config.mainMax > MAX_LOTTERY_MAIN_MAX
  ) {
    return 'invalidMainMax';
  }
  if (
    !Number.isInteger(config.bonusCount) ||
    config.bonusCount < 0 ||
    config.bonusCount > MAX_LOTTERY_BONUS_COUNT
  ) {
    return 'invalidBonusCount';
  }
  if (config.bonusCount > 0) {
    if (
      !Number.isInteger(config.bonusMax) ||
      config.bonusMax < config.bonusCount ||
      config.bonusMax > MAX_LOTTERY_BONUS_MAX
    ) {
      return 'invalidBonusMax';
    }
  }
  if (
    !Number.isInteger(lineCount) ||
    lineCount < MIN_LOTTERY_LINES ||
    lineCount > MAX_LOTTERY_LINES
  ) {
    return 'invalidLineCount';
  }
  return null;
}

/**
 * Draws `count` unique integers in [1, max] sorted ascending using a partial
 * Fisher-Yates shuffle backed by zero-bias rejection sampling.
 */
export function drawUniqueSorted(
  count: number,
  max: number,
  rng: Uint32Rng = cryptoUint32,
): { numbers: number[]; rejected: number } {
  if (count === 0) return { numbers: [], rejected: 0 };
  if (!Number.isInteger(count) || !Number.isInteger(max) || count < 0 || max < count) {
    throw new RangeError('Invalid draw count or pool size.');
  }

  const pool: number[] = [];
  for (let n = 1; n <= max; n += 1) {
    pool.push(n);
  }

  const picked: number[] = [];
  let rejected = 0;

  for (let i = 0; i < count; i += 1) {
    const remaining = pool.length - i;
    const draw = nextUnbiasedInt(remaining, rng);
    const chosenIdx = i + draw.value;
    const chosenVal = pool[chosenIdx];
    pool[chosenIdx] = pool[i];
    pool[i] = chosenVal;
    picked.push(chosenVal);
    rejected += draw.rejected;
  }

  picked.sort((a, b) => a - b);
  return { numbers: picked, rejected };
}

export function generateLotteryDraw(
  config: Pick<LotteryPresetSpec, 'mainCount' | 'mainMax' | 'bonusCount' | 'bonusMax'>,
  lineCount: number,
  rng: Uint32Rng = cryptoUint32,
): LotteryDrawResult {
  const err = validateLotteryConfig(config, lineCount);
  if (err) {
    return { ok: false, error: err };
  }

  const lines: LotteryLine[] = [];
  let totalRejected = 0;

  for (let i = 0; i < lineCount; i += 1) {
    const mainDraw = drawUniqueSorted(config.mainCount, config.mainMax, rng);
    const bonusDraw =
      config.bonusCount > 0
        ? drawUniqueSorted(config.bonusCount, config.bonusMax, rng)
        : { numbers: [], rejected: 0 };

    const lineRejected = mainDraw.rejected + bonusDraw.rejected;
    totalRejected += lineRejected;
    lines.push({
      index: i + 1,
      main: mainDraw.numbers,
      bonus: bonusDraw.numbers,
      rejected: lineRejected,
    });
  }

  const mainOdds = combinations(config.mainMax, config.mainCount);
  const bonusOdds = config.bonusCount > 0 ? combinations(config.bonusMax, config.bonusCount) : 1;

  return {
    ok: true,
    lines,
    totalRejected,
    mainOdds,
    fullOdds: mainOdds * bonusOdds,
  };
}

export function roundRaffleWeight(weight: number): number {
  const rounded = Math.round(weight * WEIGHT_TICKET_SCALE) / WEIGHT_TICKET_SCALE;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function parseSingleRaffleToken(
  rawToken: string,
  lineNumber: number,
  index: number,
): { ok: true; entry: RaffleEntry } | { ok: false; error: RaffleErrorCode; line: number; value: string } {
  const trimmed = rawToken.trim();
  const colonIdx = trimmed.lastIndexOf(':');

  let label = trimmed;
  let weight = 1;

  if (colonIdx >= 0) {
    const possibleLabel = trimmed.slice(0, colonIdx).trim();
    const possibleWeightStr = trimmed.slice(colonIdx + 1).trim();

    if (
      possibleWeightStr === '' ||
      NUMERIC_WEIGHT_RE.test(possibleWeightStr) ||
      INVALID_WEIGHT_TOKEN_RE.test(possibleWeightStr)
    ) {
      if (!NUMERIC_WEIGHT_RE.test(possibleWeightStr)) {
        return {
          ok: false,
          error: 'invalidWeight',
          line: lineNumber,
          value: possibleWeightStr || trimmed,
        };
      }

      const parsedWeight = Number(possibleWeightStr);
      if (
        !Number.isFinite(parsedWeight) ||
        parsedWeight < MIN_RAFFLE_WEIGHT ||
        parsedWeight > MAX_RAFFLE_WEIGHT
      ) {
        return {
          ok: false,
          error: 'invalidWeight',
          line: lineNumber,
          value: possibleWeightStr,
        };
      }

      label = possibleLabel;
      weight = roundRaffleWeight(parsedWeight);
    }
  }

  if (!label) {
    return {
      ok: false,
      error: 'invalidWeight',
      line: lineNumber,
      value: trimmed,
    };
  }

  if (label.length > MAX_RAFFLE_LABEL_LENGTH) {
    return {
      ok: false,
      error: 'labelTooLong',
      line: lineNumber,
      value: label.slice(0, 20),
    };
  }

  return {
    ok: true,
    entry: {
      id: `raffle-${index}-${lineNumber}`,
      label,
      weight,
      tickets: Math.round(weight * WEIGHT_TICKET_SCALE),
    },
  };
}

/**
 * Parses weighted raffle entries from newline-separated `Name:weight` lines or
 * bulk comma/semicolon-separated names.
 */
export function parseRaffleEntries(raw: string): ParseRaffleResult {
  const lines = raw.split(/\r?\n/);
  const entries: RaffleEntry[] = [];
  let totalWeight = 0;
  let totalTickets = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const trimmedLine = lines[i].trim();
    if (!trimmedLine) continue;

    // Support bulk comma/semicolon lists on lines that do not carry colon weights.
    const tokens =
      !trimmedLine.includes(':') && (trimmedLine.includes(',') || trimmedLine.includes(';'))
        ? trimmedLine.split(/[,;]+/)
        : [trimmedLine];

    for (let t = 0; t < tokens.length; t += 1) {
      const token = tokens[t].trim();
      if (!token) continue;

      if (entries.length >= MAX_RAFFLE_ENTRIES) {
        return {
          ok: false,
          error: 'tooMany',
          line: i + 1,
        };
      }

      const parsed = parseSingleRaffleToken(token, i + 1, entries.length);
      if (!parsed.ok) {
        return parsed;
      }

      entries.push(parsed.entry);
      totalWeight += parsed.entry.weight;
      totalTickets += parsed.entry.tickets;
    }
  }

  if (entries.length === 0) {
    return { ok: false, error: 'empty' };
  }

  if (entries.length < MIN_RAFFLE_ENTRIES) {
    return { ok: false, error: 'tooFew' };
  }

  return {
    ok: true,
    entries,
    totalWeight: roundRaffleWeight(totalWeight),
    totalTickets,
  };
}

/**
 * Computes exact starting win probability per entrant using integer tickets.
 */
export function computeRaffleOdds(entries: readonly RaffleEntry[]): RaffleEntryOdds[] {
  const totalTickets = entries.reduce((sum, entry) => sum + entry.tickets, 0);
  if (totalTickets <= 0) return [];
  return entries.map((entry) => ({
    ...entry,
    probability: entry.tickets / totalTickets,
  }));
}

function selectByTicket(pool: readonly RaffleEntry[], ticket: number): number {
  let cursor = 0;
  for (let i = 0; i < pool.length; i += 1) {
    cursor += pool[i].tickets;
    if (ticket < cursor) {
      return i;
    }
  }
  return pool.length - 1;
}

/**
 * Runs an exact weighted raffle draw using scaled integer tickets and
 * zero-bias rejection sampling over Uint32 CSPRNG outputs.
 */
export function runWeightedRaffle(
  entries: readonly RaffleEntry[],
  winnerCount: number,
  withoutReplacement: boolean,
  rng: Uint32Rng = cryptoUint32,
): RaffleResult {
  if (entries.length === 0) {
    return { ok: false, error: 'empty' };
  }
  if (entries.length < MIN_RAFFLE_ENTRIES) {
    return { ok: false, error: 'tooFew' };
  }
  if (
    !Number.isInteger(winnerCount) ||
    winnerCount < MIN_RAFFLE_WINNERS ||
    winnerCount > MAX_RAFFLE_WINNERS
  ) {
    return { ok: false, error: 'invalidWinnerCount' };
  }
  if (withoutReplacement && winnerCount > entries.length) {
    return { ok: false, error: 'tooManyWinners' };
  }

  const initialOdds = computeRaffleOdds(entries);
  const initialProbById = new Map<string, number>();
  for (let i = 0; i < initialOdds.length; i += 1) {
    initialProbById.set(initialOdds[i].id, initialOdds[i].probability);
  }

  const pool = entries.slice();
  const winners: RaffleWinner[] = [];
  let totalRejected = 0;

  for (let rank = 1; rank <= winnerCount; rank += 1) {
    const totalTicketsAtDraw = pool.reduce((sum, entry) => sum + entry.tickets, 0);
    const draw = nextUnbiasedInt(totalTicketsAtDraw, rng);
    const chosenIdx = selectByTicket(pool, draw.value);
    const chosen = pool[chosenIdx];

    totalRejected += draw.rejected;
    winners.push({
      rank,
      drawIndex: draw.value,
      entry: chosen,
      initialProbability: initialProbById.get(chosen.id) ?? 0,
      drawProbability: chosen.tickets / totalTicketsAtDraw,
      ticketsAtDraw: chosen.tickets,
      totalTicketsAtDraw,
      rejected: draw.rejected,
    });

    if (withoutReplacement) {
      pool.splice(chosenIdx, 1);
    }
  }

  return {
    ok: true,
    winners,
    remaining: pool,
    withoutReplacement,
    totalRejected,
    initialOdds,
  };
}

export function formatRaffleAuditLog(
  result: Extract<RaffleResult, { ok: true }>,
  formatPct: (fraction: number) => string,
  labels: RaffleAuditLabels,
): string {
  const lines: string[] = [labels.header, labels.modeLine];

  for (let i = 0; i < result.winners.length; i += 1) {
    const w = result.winners[i];
    lines.push(
      labels.winnerLine(
        w.rank,
        w.entry.label,
        formatPct(w.initialProbability),
        formatPct(w.drawProbability),
      ),
    );
  }

  lines.push(labels.rejectedLine);
  const remainingText =
    result.remaining.length > 0
      ? result.remaining.map((entry) => entry.label).join(', ')
      : labels.noneLabel;
  lines.push(`${labels.remainingLabel}: ${remainingText}`);

  return lines.join('\n');
}
