export type BenchmarkMode = 'reaction' | 'aim';
export type ReactionSetSize = 5 | 10;
export type AimTargetSize = 'small' | 'medium' | 'large';
export type ReactionTier = 'elite' | 'fast' | 'average' | 'relaxed' | 'slow';

export const REACTION_SET_OPTIONS: readonly ReactionSetSize[] = [5, 10];
export const WAIT_MIN_MS = 1500;
export const WAIT_MAX_MS = 4500;
export const FALSE_START_PENALTY_MS = 50;
export const MIN_TRIAL_MS = 1;
export const MAX_TRIAL_MS = 10000;

export const AIM_TARGET_COUNT = 30;
export const AIM_TARGET_SIZES: Record<AimTargetSize, number> = {
  small: 32,
  medium: 48,
  large: 68,
};
export const DEFAULT_ARENA_WIDTH = 640;
export const DEFAULT_ARENA_HEIGHT = 360;
export const ARENA_PADDING_PX = 10;
export const MAX_HISTORY_RECORDS = 50;

/**
 * Human simple visual reaction time reference distribution modeled as log-normal.
 * Median = 250 ms (ln 250 ≈ 5.52146), shape sigma = 0.24.
 */
export const HUMAN_REACTION_MEDIAN_MS = 250;
export const HUMAN_REACTION_MU: number = Math.log(HUMAN_REACTION_MEDIAN_MS);
export const HUMAN_REACTION_SIGMA = 0.24;

export const REFERENCE_MARKERS = [
  { id: 'esports', ms: 180 },
  { id: 'average', ms: 250 },
  { id: 'relaxed', ms: 310 },
] as const;

export type ReferenceMarkerId = (typeof REFERENCE_MARKERS)[number]['id'];

export type TrialValidationError = 'invalid_number' | 'too_small' | 'too_large';

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: TrialValidationError };

export function validateReactionTrial(rawMs: number): ValidationResult<number> {
  if (!Number.isFinite(rawMs)) {
    return { ok: false, error: 'invalid_number' };
  }
  if (rawMs < MIN_TRIAL_MS) {
    return { ok: false, error: 'too_small' };
  }
  if (rawMs > MAX_TRIAL_MS) {
    return { ok: false, error: 'too_large' };
  }
  return { ok: true, value: Math.round(rawMs * 10) / 10 };
}

export function computeWaitDelayMs(unitRandom: number): number {
  const safe = Number.isFinite(unitRandom) ? Math.min(1, Math.max(0, unitRandom)) : 0.5;
  return Math.round(WAIT_MIN_MS + safe * (WAIT_MAX_MS - WAIT_MIN_MS));
}

export function medianOf(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function meanOf(values: readonly number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
  }
  return sum / values.length;
}

export function trimmedMeanOf(values: readonly number[]): number {
  if (values.length === 0) return 0;
  if (values.length < 3) return meanOf(values);
  const sorted = [...values].sort((a, b) => a - b);
  return meanOf(sorted.slice(1, sorted.length - 1));
}

export function stdDevOf(values: readonly number[]): number {
  if (values.length < 2) return 0;
  const avg = meanOf(values);
  let sqSum = 0;
  for (let i = 0; i < values.length; i++) {
    const diff = values[i] - avg;
    sqSum += diff * diff;
  }
  return Math.sqrt(sqSum / values.length);
}

/**
 * Standard normal probability density function.
 */
export function normalPdf(z: number): number {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
}

/**
 * Abramowitz & Stegun approximation for error function erf(x), max error < 1.5e-7.
 */
function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const p = 0.3275911;
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const t = 1 / (1 + p * absX);
  const poly = ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t;
  const y = 1 - poly * Math.exp(-absX * absX);
  return sign * y;
}

/**
 * Standard normal cumulative distribution function Phi(z).
 */
export function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

export function reactionLogNormalPdf(
  ms: number,
  mu: number = HUMAN_REACTION_MU,
  sigma: number = HUMAN_REACTION_SIGMA,
): number {
  if (!Number.isFinite(ms) || ms <= 0 || sigma <= 0) return 0;
  const z = (Math.log(ms) - mu) / sigma;
  return normalPdf(z) / (ms * sigma);
}

export function reactionLogNormalCdf(
  ms: number,
  mu: number = HUMAN_REACTION_MU,
  sigma: number = HUMAN_REACTION_SIGMA,
): number {
  if (!Number.isFinite(ms) || ms <= 0 || sigma <= 0) return 0;
  const z = (Math.log(ms) - mu) / sigma;
  return normalCdf(z);
}

/**
 * Returns the estimated fraction (0..1) of the reference human population
 * that reacts slower than the given reaction time in ms.
 * Lower reaction time -> higher faster-than fraction.
 */
export function fasterThanFraction(
  ms: number,
  mu: number = HUMAN_REACTION_MU,
  sigma: number = HUMAN_REACTION_SIGMA,
): number {
  const cdf = reactionLogNormalCdf(ms, mu, sigma);
  return Math.min(0.999, Math.max(0.001, 1 - cdf));
}

export function classifyReactionTier(ms: number): ReactionTier {
  if (ms < 190) return 'elite';
  if (ms < 230) return 'fast';
  if (ms < 280) return 'average';
  if (ms < 340) return 'relaxed';
  return 'slow';
}

export type ReactionStats = {
  count: number;
  meanMs: number;
  medianMs: number;
  trimmedMeanMs: number;
  minMs: number;
  maxMs: number;
  stdDevMs: number;
  falseStarts: number;
  penaltyMs: number;
  adjustedMeanMs: number;
  fasterThanFraction: number;
  tier: ReactionTier;
};

export function computeReactionStats(
  trialsMs: readonly number[],
  falseStarts = 0,
): ReactionStats | null {
  const validTrials: number[] = [];
  for (let i = 0; i < trialsMs.length; i++) {
    const check = validateReactionTrial(trialsMs[i]);
    if (check.ok) validTrials.push(check.value);
  }
  if (validTrials.length === 0) return null;

  const safeFalseStarts = Number.isFinite(falseStarts) ? Math.max(0, Math.round(falseStarts)) : 0;
  const meanMs = meanOf(validTrials);
  const medianMs = medianOf(validTrials);
  const trimmedMeanMs = trimmedMeanOf(validTrials);
  const minMs = Math.min(...validTrials);
  const maxMs = Math.max(...validTrials);
  const stdDevMs = stdDevOf(validTrials);
  const penaltyMs = safeFalseStarts * FALSE_START_PENALTY_MS;
  const adjustedMeanMs = meanMs + penaltyMs;
  const faster = fasterThanFraction(medianMs);

  return {
    count: validTrials.length,
    meanMs,
    medianMs,
    trimmedMeanMs,
    minMs,
    maxMs,
    stdDevMs,
    falseStarts: safeFalseStarts,
    penaltyMs,
    adjustedMeanMs,
    fasterThanFraction: faster,
    tier: classifyReactionTier(medianMs),
  };
}

export type CurvePoint = {
  ms: number;
  pdf: number;
  x: number;
  y: number;
};

export type CurveMarker = {
  id: ReferenceMarkerId | 'user';
  ms: number;
  x: number;
  y: number;
  clamped: boolean;
};

export type DistributionCurve = {
  minMs: number;
  maxMs: number;
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  baselineY: number;
  points: CurvePoint[];
  linePath: string;
  areaPath: string;
  ticks: { ms: number; x: number }[];
  markers: CurveMarker[];
  userMarker: CurveMarker | null;
};

export function buildDistributionCurve(options?: {
  minMs?: number;
  maxMs?: number;
  steps?: number;
  width?: number;
  height?: number;
  padLeft?: number;
  padRight?: number;
  padTop?: number;
  padBottom?: number;
  userMs?: number | null;
}): DistributionCurve {
  const minMs = options?.minMs ?? 100;
  const maxMs = options?.maxMs ?? 480;
  const steps = options?.steps ?? 96;
  const width = options?.width ?? 520;
  const height = options?.height ?? 220;
  const padLeft = options?.padLeft ?? 24;
  const padRight = options?.padRight ?? 24;
  const padTop = options?.padTop ?? 28;
  const padBottom = options?.padBottom ?? 36;

  const plotW = Math.max(10, width - padLeft - padRight);
  const plotH = Math.max(10, height - padTop - padBottom);
  const baselineY = padTop + plotH;

  const rawPoints: { ms: number; pdf: number }[] = [];
  let maxPdf = 0;
  for (let i = 0; i <= steps; i++) {
    const ms = minMs + ((maxMs - minMs) * i) / steps;
    const pdf = reactionLogNormalPdf(ms);
    if (pdf > maxPdf) maxPdf = pdf;
    rawPoints.push({ ms, pdf });
  }
  const safeMaxPdf = maxPdf > 0 ? maxPdf : 1;

  const toX = (ms: number): number => {
    const clamped = Math.min(maxMs, Math.max(minMs, ms));
    return padLeft + ((clamped - minMs) / (maxMs - minMs)) * plotW;
  };
  const toY = (pdf: number): number => baselineY - (pdf / safeMaxPdf) * plotH;

  const points: CurvePoint[] = rawPoints.map((pt) => ({
    ms: Math.round(pt.ms * 10) / 10,
    pdf: pt.pdf,
    x: roundCoord(toX(pt.ms)),
    y: roundCoord(toY(pt.pdf)),
  }));

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const lastPt = points[points.length - 1];
  const firstPt = points[0];
  const areaPath = `${linePath} L ${lastPt.x} ${roundCoord(baselineY)} L ${firstPt.x} ${roundCoord(baselineY)} Z`;

  const tickValues = [150, 200, 250, 300, 350, 400, 450];
  const ticks = tickValues
    .filter((v) => v >= minMs && v <= maxMs)
    .map((ms) => ({ ms, x: roundCoord(toX(ms)) }));

  const markers: CurveMarker[] = REFERENCE_MARKERS.map((m) => {
    const pdf = reactionLogNormalPdf(m.ms);
    return {
      id: m.id,
      ms: m.ms,
      x: roundCoord(toX(m.ms)),
      y: roundCoord(toY(pdf)),
      clamped: m.ms < minMs || m.ms > maxMs,
    };
  });

  let userMarker: CurveMarker | null = null;
  if (options?.userMs !== null && options?.userMs !== undefined && Number.isFinite(options.userMs) && options.userMs > 0) {
    const clamped = options.userMs < minMs || options.userMs > maxMs;
    const plottedMs = Math.min(maxMs, Math.max(minMs, options.userMs));
    const pdf = reactionLogNormalPdf(plottedMs);
    userMarker = {
      id: 'user',
      ms: Math.round(options.userMs * 10) / 10,
      x: roundCoord(toX(plottedMs)),
      y: roundCoord(toY(pdf)),
      clamped,
    };
  }

  return {
    minMs,
    maxMs,
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    baselineY: roundCoord(baselineY),
    points,
    linePath,
    areaPath,
    ticks,
    markers,
    userMarker,
  };
}

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Deterministic PRNG step (Mulberry32 style) returning next uint32 seed and unit float [0, 1).
 */
export function nextDeterministicRandom(seed: number): { value: number; nextSeed: number } {
  const nextSeed = (seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(nextSeed ^ (nextSeed >>> 15), 1 | nextSeed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextSeed };
}

export type TargetPosition = {
  x: number;
  y: number;
  cx: number;
  cy: number;
  sizePx: number;
  distancePx: number;
  nextSeed: number;
};

export function generateNextTargetPosition(options: {
  arenaWidth: number;
  arenaHeight: number;
  targetSizePx: number;
  seed: number;
  previous?: { cx: number; cy: number } | null;
  paddingPx?: number;
  minDistancePx?: number;
}): TargetPosition {
  const padding = options.paddingPx ?? ARENA_PADDING_PX;
  const arenaW = Math.max(options.targetSizePx + 2, options.arenaWidth);
  const arenaH = Math.max(options.targetSizePx + 2, options.arenaHeight);
  const sizePx = Math.max(12, Math.min(options.targetSizePx, Math.min(arenaW, arenaH) - 2));

  const maxPadX = Math.max(0, (arenaW - sizePx) / 2);
  const maxPadY = Math.max(0, (arenaH - sizePx) / 2);
  const safePadX = Math.min(padding, maxPadX);
  const safePadY = Math.min(padding, maxPadY);

  const minX = safePadX;
  const maxX = Math.max(minX, arenaW - sizePx - safePadX);
  const minY = safePadY;
  const maxY = Math.max(minY, arenaH - sizePx - safePadY);

  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const minDist =
    options.minDistancePx ??
    Math.min(Math.max(sizePx * 1.4, 48), Math.hypot(spanX, spanY) * 0.45);

  let currentSeed = options.seed >>> 0;
  let chosenX = minX + spanX / 2;
  let chosenY = minY + spanY / 2;
  let bestDist = -1;

  const attempts = options.previous ? 16 : 1;
  for (let i = 0; i < attempts; i++) {
    const rx = nextDeterministicRandom(currentSeed);
    currentSeed = rx.nextSeed;
    const ry = nextDeterministicRandom(currentSeed);
    currentSeed = ry.nextSeed;

    const x = minX + rx.value * spanX;
    const y = minY + ry.value * spanY;
    const cx = x + sizePx / 2;
    const cy = y + sizePx / 2;

    if (!options.previous) {
      chosenX = x;
      chosenY = y;
      bestDist = 0;
      break;
    }

    const dist = Math.hypot(cx - options.previous.cx, cy - options.previous.cy);
    if (dist >= minDist) {
      chosenX = x;
      chosenY = y;
      bestDist = dist;
      break;
    }
    if (dist > bestDist) {
      chosenX = x;
      chosenY = y;
      bestDist = dist;
    }
  }

  const roundedX = Math.round(chosenX);
  const roundedY = Math.round(chosenY);
  const cx = roundedX + sizePx / 2;
  const cy = roundedY + sizePx / 2;
  const distancePx = options.previous
    ? Math.hypot(cx - options.previous.cx, cy - options.previous.cy)
    : 0;

  return {
    x: roundedX,
    y: roundedY,
    cx,
    cy,
    sizePx,
    distancePx,
    nextSeed: currentSeed,
  };
}

export function computeBestStreak(hitFlags: readonly boolean[]): number {
  let best = 0;
  let current = 0;
  for (let i = 0; i < hitFlags.length; i++) {
    if (hitFlags[i]) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 0;
    }
  }
  return best;
}

export type AimStats = {
  hits: number;
  misses: number;
  totalClicks: number;
  accuracy: number;
  avgTimeToHitMs: number;
  medianTimeToHitMs: number;
  minTimeToHitMs: number;
  maxTimeToHitMs: number;
  targetsPerSec: number;
  totalDurationMs: number;
  totalDistancePx: number;
  avgDistancePx: number;
  distanceNormalizedSpeedPxPerMs: number;
  bestStreak: number;
};

export function computeAimStats(input: {
  hits: number;
  misses: number;
  hitTimesMs: readonly number[];
  distancesPx: readonly number[];
  hitFlags: readonly boolean[];
  totalDurationMs: number;
}): AimStats {
  const hits = Math.max(0, Math.round(input.hits));
  const misses = Math.max(0, Math.round(input.misses));
  const totalClicks = hits + misses;
  const accuracy = totalClicks > 0 ? hits / totalClicks : 0;

  const validTimes = input.hitTimesMs.filter((t) => Number.isFinite(t) && t > 0);
  const avgTimeToHitMs = validTimes.length > 0 ? meanOf(validTimes) : 0;
  const medianTimeToHitMs = validTimes.length > 0 ? medianOf(validTimes) : 0;
  const minTimeToHitMs = validTimes.length > 0 ? Math.min(...validTimes) : 0;
  const maxTimeToHitMs = validTimes.length > 0 ? Math.max(...validTimes) : 0;

  const totalDurationMs =
    Number.isFinite(input.totalDurationMs) && input.totalDurationMs > 0
      ? input.totalDurationMs
      : validTimes.reduce((acc, v) => acc + v, 0);
  const targetsPerSec = totalDurationMs > 0 ? hits / (totalDurationMs / 1000) : 0;

  const pairCount = Math.min(input.hitTimesMs.length, input.distancesPx.length);
  let totalDistancePx = 0;
  let movedCount = 0;
  let speedSum = 0;
  for (let i = 0; i < pairCount; i++) {
    const dist = input.distancesPx[i];
    const dt = input.hitTimesMs[i];
    if (Number.isFinite(dist) && dist > 0) {
      totalDistancePx += dist;
      movedCount += 1;
      if (Number.isFinite(dt) && dt > 0) {
        speedSum += dist / dt;
      }
    }
  }
  const avgDistancePx = movedCount > 0 ? totalDistancePx / movedCount : 0;
  const distanceNormalizedSpeedPxPerMs = movedCount > 0 ? speedSum / movedCount : 0;
  const bestStreak = computeBestStreak(input.hitFlags);

  return {
    hits,
    misses,
    totalClicks,
    accuracy,
    avgTimeToHitMs,
    medianTimeToHitMs,
    minTimeToHitMs,
    maxTimeToHitMs,
    targetsPerSec,
    totalDurationMs,
    totalDistancePx,
    avgDistancePx,
    distanceNormalizedSpeedPxPerMs,
    bestStreak,
  };
}

export type ReactionSessionRecord = {
  id: string;
  timestampIso: string;
  kind: 'reaction';
  trialCount: number;
  medianMs: number;
  meanMs: number;
  trimmedMeanMs: number;
  minMs: number;
  maxMs: number;
  stdDevMs: number;
  falseStarts: number;
  penaltyMs: number;
  fasterThanFraction: number;
  trialsMs: number[];
};

export type AimSessionRecord = {
  id: string;
  timestampIso: string;
  kind: 'aim';
  targetSize: AimTargetSize;
  targetSizePx: number;
  hits: number;
  misses: number;
  accuracy: number;
  avgTimeToHitMs: number;
  medianTimeToHitMs: number;
  targetsPerSec: number;
  distanceNormalizedSpeedPxPerMs: number;
  bestStreak: number;
  totalDurationMs: number;
};

export type SessionRecord = ReactionSessionRecord | AimSessionRecord;

export type HistoryAction =
  | { type: 'add'; record: SessionRecord }
  | { type: 'remove'; id: string }
  | { type: 'clear' };

export function historyReducer(
  state: readonly SessionRecord[],
  action: HistoryAction,
): SessionRecord[] {
  switch (action.type) {
    case 'add': {
      const next = [action.record, ...state.filter((item) => item.id !== action.record.id)];
      return next.slice(0, MAX_HISTORY_RECORDS);
    }
    case 'remove':
      return state.filter((item) => item.id !== action.id);
    case 'clear':
      return [];
  }
}

/**
 * RFC 4180 CSV cell escaping with formula-injection neutralization.
 */
export function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function exportHistoryToCsv(records: readonly SessionRecord[]): string {
  const headers = [
    'timestamp',
    'mode',
    'config',
    'primary_ms',
    'mean_ms',
    'trimmed_mean_ms',
    'min_ms',
    'max_ms',
    'std_dev_ms',
    'false_starts',
    'penalty_ms',
    'faster_than_pct',
    'hits',
    'misses',
    'accuracy_pct',
    'targets_per_sec',
    'speed_px_per_ms',
    'best_streak',
    'trials_ms',
  ];

  const rows = records.map((record) => {
    if (record.kind === 'reaction') {
      return [
        record.timestampIso,
        'reaction',
        `${record.trialCount}_trials`,
        record.medianMs.toFixed(1),
        record.meanMs.toFixed(1),
        record.trimmedMeanMs.toFixed(1),
        record.minMs.toFixed(1),
        record.maxMs.toFixed(1),
        record.stdDevMs.toFixed(1),
        record.falseStarts,
        record.penaltyMs,
        (record.fasterThanFraction * 100).toFixed(1),
        '',
        '',
        '',
        '',
        '',
        '',
        record.trialsMs.map((v) => v.toFixed(1)).join(';'),
      ]
        .map(escapeCsvCell)
        .join(',');
    }

    return [
      record.timestampIso,
      'aim',
      `${record.targetSize}_${record.targetSizePx}px`,
      record.avgTimeToHitMs.toFixed(1),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      record.hits,
      record.misses,
      (record.accuracy * 100).toFixed(1),
      record.targetsPerSec.toFixed(2),
      record.distanceNormalizedSpeedPxPerMs.toFixed(2),
      record.bestStreak,
      '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\r\n');
}

export type ResultCardLabels = {
  titleReaction: string;
  titleAim: string;
  median: string;
  mean: string;
  trimmedMean: string;
  minMax: string;
  stdDev: string;
  falseStarts: string;
  fasterThan: string;
  trials: string;
  avgTimeToHit: string;
  accuracy: string;
  hitsMisses: string;
  effectiveSpeed: string;
  distanceSpeed: string;
  bestStreak: string;
  msUnit: string;
  tpsUnit: string;
  pxPerMsUnit: string;
  pxUnit: string;
};

export function formatResultCardText(
  record: SessionRecord,
  labels: ResultCardLabels,
): string {
  if (record.kind === 'reaction') {
    const pct = (record.fasterThanFraction * 100).toFixed(1);
    return [
      `${labels.titleReaction} (${record.trialCount})`,
      `${labels.median}: ${record.medianMs.toFixed(1)} ${labels.msUnit}`,
      `${labels.mean}: ${record.meanMs.toFixed(1)} ${labels.msUnit}`,
      `${labels.trimmedMean}: ${record.trimmedMeanMs.toFixed(1)} ${labels.msUnit}`,
      `${labels.minMax}: ${record.minMs.toFixed(1)} / ${record.maxMs.toFixed(1)} ${labels.msUnit}`,
      `${labels.stdDev}: ${record.stdDevMs.toFixed(1)} ${labels.msUnit}`,
      `${labels.falseStarts}: ${record.falseStarts} (+${record.penaltyMs} ${labels.msUnit})`,
      `${labels.fasterThan}: ${pct}%`,
      `${labels.trials}: ${record.trialsMs.map((t) => `${Math.round(t)}`).join(', ')} ${labels.msUnit}`,
    ].join('\n');
  }

  const accPct = (record.accuracy * 100).toFixed(1);
  return [
    `${labels.titleAim} (${record.targetSizePx} ${labels.pxUnit})`,
    `${labels.avgTimeToHit}: ${record.avgTimeToHitMs.toFixed(1)} ${labels.msUnit}`,
    `${labels.accuracy}: ${accPct}%`,
    `${labels.hitsMisses}: ${record.hits} / ${record.misses}`,
    `${labels.effectiveSpeed}: ${record.targetsPerSec.toFixed(2)} ${labels.tpsUnit}`,
    `${labels.distanceSpeed}: ${record.distanceNormalizedSpeedPxPerMs.toFixed(2)} ${labels.pxPerMsUnit}`,
    `${labels.bestStreak}: ${record.bestStreak}`,
  ].join('\n');
}
