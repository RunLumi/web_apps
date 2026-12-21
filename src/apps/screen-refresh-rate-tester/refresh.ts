export const NOMINAL_RATES: readonly number[] = [
  30, 50, 59.94, 60, 75, 90, 100, 120, 144, 165, 240, 360, 480,
];

export const SPEED_PRESETS: readonly number[] = [240, 480, 720, 960, 1440, 1920];

export const MAX_HISTORY_FRAMES = 120;
export const MAX_ANALYSIS_FRAMES = 300;
export const MIN_VALID_DELTA_MS = 0.5;
export const MAX_VALID_DELTA_MS = 1000;
export const DROP_THRESHOLD_MULTIPLIER = 1.5;
export const FRAME_SKIP_SLOTS = 12;

export type StabilityGrade = 'A+' | 'A' | 'B' | 'C' | 'D';
export type DisplayMode = 'all' | 'motion' | 'frameskip' | 'vsync';
export type ContrastTheme = 'dark' | 'gray';
export type SampleStatus = 'accepted' | 'ignored_tiny' | 'throttled_gap';

export type HistogramBin = {
  label: string;
  minMs: number;
  maxMs: number;
  count: number;
  fraction: number;
  isNominal: boolean;
  isDrop: boolean;
};

export type RefreshStats = {
  totalFrames: number;
  windowFrames: number;
  throttledGaps: number;
  instantHz: number;
  medianDeltaMs: number;
  medianHz: number;
  trimmedMeanDeltaMs: number;
  trimmedMeanHz: number;
  nominalHz: number;
  nominalIntervalMs: number;
  dropThresholdMs: number;
  onePercentLowFps: number;
  jitterMs: number;
  minDeltaMs: number;
  maxDeltaMs: number;
  droppedFrames: number;
  dropRate: number;
  stabilityGrade: StabilityGrade;
  isThrottled: boolean;
};

export type RefreshStatsOptions = {
  totalFrames?: number;
  throttledGaps?: number;
  isHidden?: boolean;
};

export type FrameReport = {
  schemaVersion: 1;
  generatedAt: string;
  visibilityState: string;
  speedPxPerSec: number;
  stats: RefreshStats;
  recentDeltasMs: number[];
  histogram: HistogramBin[];
};

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function classifyFrameDelta(deltaMs: number): SampleStatus {
  if (!Number.isFinite(deltaMs) || deltaMs < MIN_VALID_DELTA_MS) {
    return 'ignored_tiny';
  }
  if (deltaMs > MAX_VALID_DELTA_MS) {
    return 'throttled_gap';
  }
  return 'accepted';
}

export function snapToNominalHz(measuredHz: number): number {
  if (!Number.isFinite(measuredHz) || measuredHz <= 0) return 0;
  let best = NOMINAL_RATES[0];
  let bestDiff = Math.abs(measuredHz - best);
  for (let i = 1; i < NOMINAL_RATES.length; i += 1) {
    const candidate = NOMINAL_RATES[i];
    const diff = Math.abs(measuredHz - candidate);
    if (diff < bestDiff) {
      best = candidate;
      bestDiff = diff;
    }
  }
  return best;
}

export function computeMedian(sortedValues: readonly number[]): number {
  const len = sortedValues.length;
  if (len === 0) return 0;
  const mid = Math.floor(len / 2);
  if (len % 2 === 1) return sortedValues[mid];
  return (sortedValues[mid - 1] + sortedValues[mid]) / 2;
}

export function computeTrimmedMean(sortedValues: readonly number[], trimFraction = 0.1): number {
  const len = sortedValues.length;
  if (len === 0) return 0;
  const safeFraction = Math.max(0, Math.min(0.45, trimFraction));
  const trimCount = Math.floor(len * safeFraction);
  const start = trimCount;
  const end = len - trimCount;
  if (end <= start) {
    return computeMedian(sortedValues);
  }
  let sum = 0;
  for (let i = start; i < end; i += 1) {
    sum += sortedValues[i];
  }
  return sum / (end - start);
}

export function computeStdDev(values: readonly number[], mean: number): number {
  const len = values.length;
  if (len <= 1 || !Number.isFinite(mean)) return 0;
  let sumSq = 0;
  for (let i = 0; i < len; i += 1) {
    const diff = values[i] - mean;
    sumSq += diff * diff;
  }
  return Math.sqrt(sumSq / len);
}

export function computeOnePercentLowFps(sortedDeltasAsc: readonly number[]): number {
  const len = sortedDeltasAsc.length;
  if (len === 0) return 0;
  const worstCount = Math.max(1, Math.ceil(len * 0.01));
  let sum = 0;
  for (let i = len - worstCount; i < len; i += 1) {
    sum += sortedDeltasAsc[i];
  }
  const avgWorst = sum / worstCount;
  if (!Number.isFinite(avgWorst) || avgWorst <= 0) return 0;
  return 1000 / avgWorst;
}

export function countDroppedFrames(
  deltasMs: readonly number[],
  nominalIntervalMs: number,
): number {
  if (!Number.isFinite(nominalIntervalMs) || nominalIntervalMs <= 0) return 0;
  const threshold = nominalIntervalMs * DROP_THRESHOLD_MULTIPLIER;
  let dropped = 0;
  for (let i = 0; i < deltasMs.length; i += 1) {
    if (deltasMs[i] > threshold) dropped += 1;
  }
  return dropped;
}

export function computeStabilityGrade(
  jitterMs: number,
  nominalIntervalMs: number,
  dropRate: number,
  sampleCount: number,
): StabilityGrade {
  if (sampleCount <= 0 || nominalIntervalMs <= 0 || !Number.isFinite(jitterMs)) {
    return 'D';
  }
  const relJitter = jitterMs / nominalIntervalMs;
  if (dropRate === 0 && relJitter <= 0.05) return 'A+';
  if (dropRate <= 0.005 && relJitter <= 0.1) return 'A';
  if (dropRate <= 0.02 && relJitter <= 0.2) return 'B';
  if (dropRate <= 0.05 && relJitter <= 0.35) return 'C';
  return 'D';
}

export function detectThrottling(
  medianHz: number,
  throttledGaps: number,
  isHidden: boolean,
): boolean {
  if (isHidden) return true;
  if (throttledGaps > 0) return true;
  if (medianHz > 0 && medianHz < 32) return true;
  return false;
}

export function computeRefreshStats(
  deltasMs: readonly number[],
  options: RefreshStatsOptions = {},
): RefreshStats {
  const valid: number[] = [];
  for (let i = 0; i < deltasMs.length; i += 1) {
    const value = deltasMs[i];
    if (classifyFrameDelta(value) === 'accepted') {
      valid.push(value);
    }
  }

  const throttledGaps = options.throttledGaps ?? 0;
  const isHidden = options.isHidden ?? false;
  const totalFrames = options.totalFrames ?? valid.length;

  if (valid.length === 0) {
    return {
      totalFrames,
      windowFrames: 0,
      throttledGaps,
      instantHz: 0,
      medianDeltaMs: 0,
      medianHz: 0,
      trimmedMeanDeltaMs: 0,
      trimmedMeanHz: 0,
      nominalHz: 0,
      nominalIntervalMs: 0,
      dropThresholdMs: 0,
      onePercentLowFps: 0,
      jitterMs: 0,
      minDeltaMs: 0,
      maxDeltaMs: 0,
      droppedFrames: 0,
      dropRate: 0,
      stabilityGrade: 'D',
      isThrottled: detectThrottling(0, throttledGaps, isHidden),
    };
  }

  const sorted = [...valid].sort((a, b) => a - b);
  const lastDelta = valid[valid.length - 1];
  const instantHz = 1000 / lastDelta;
  const medianDeltaMs = computeMedian(sorted);
  const medianHz = medianDeltaMs > 0 ? 1000 / medianDeltaMs : 0;
  const trimmedMeanDeltaMs = computeTrimmedMean(sorted, 0.1);
  const trimmedMeanHz = trimmedMeanDeltaMs > 0 ? 1000 / trimmedMeanDeltaMs : 0;
  const nominalHz = snapToNominalHz(medianHz);
  const nominalIntervalMs = nominalHz > 0 ? 1000 / nominalHz : 0;
  const dropThresholdMs = nominalIntervalMs * DROP_THRESHOLD_MULTIPLIER;
  const onePercentLowFps = computeOnePercentLowFps(sorted);
  const jitterMs = computeStdDev(valid, trimmedMeanDeltaMs);
  const minDeltaMs = sorted[0];
  const maxDeltaMs = sorted[sorted.length - 1];
  const droppedFrames = countDroppedFrames(valid, nominalIntervalMs);
  const dropRate = droppedFrames / valid.length;
  const stabilityGrade = computeStabilityGrade(jitterMs, nominalIntervalMs, dropRate, valid.length);
  const isThrottled = detectThrottling(medianHz, throttledGaps, isHidden);

  return {
    totalFrames,
    windowFrames: valid.length,
    throttledGaps,
    instantHz,
    medianDeltaMs,
    medianHz,
    trimmedMeanDeltaMs,
    trimmedMeanHz,
    nominalHz,
    nominalIntervalMs,
    dropThresholdMs,
    onePercentLowFps,
    jitterMs,
    minDeltaMs,
    maxDeltaMs,
    droppedFrames,
    dropRate,
    stabilityGrade,
    isThrottled,
  };
}

export function buildIntervalHistogram(
  deltasMs: readonly number[],
  nominalIntervalMs: number,
  requestedBins = 8,
): HistogramBin[] {
  const valid = deltasMs.filter((d) => classifyFrameDelta(d) === 'accepted');
  if (valid.length === 0) return [];

  const binCount = Math.max(4, Math.min(16, Math.round(requestedBins)));
  let dataMin = valid[0];
  let dataMax = valid[0];
  for (let i = 1; i < valid.length; i += 1) {
    if (valid[i] < dataMin) dataMin = valid[i];
    if (valid[i] > dataMax) dataMax = valid[i];
  }

  let minEdge: number;
  let maxEdge: number;
  if (nominalIntervalMs > 0) {
    minEdge = Math.max(0, Math.min(dataMin, nominalIntervalMs * 0.6));
    const upperTarget = Math.max(dataMax, nominalIntervalMs * 1.9);
    const upperCap = nominalIntervalMs * 3.2;
    maxEdge = Math.min(upperTarget, upperCap);
    if (maxEdge <= minEdge + 1) {
      maxEdge = minEdge + Math.max(4, nominalIntervalMs);
    }
  } else {
    minEdge = Math.max(0, dataMin);
    maxEdge = Math.max(dataMax, minEdge + 4);
  }

  const width = (maxEdge - minEdge) / binCount;
  const counts = new Array<number>(binCount).fill(0);

  for (let i = 0; i < valid.length; i += 1) {
    const idx = Math.floor((valid[i] - minEdge) / width);
    const clamped = Math.max(0, Math.min(binCount - 1, idx));
    counts[clamped] += 1;
  }

  const dropThreshold = nominalIntervalMs > 0 ? nominalIntervalMs * DROP_THRESHOLD_MULTIPLIER : Infinity;
  const bins: HistogramBin[] = [];

  for (let i = 0; i < binCount; i += 1) {
    const minMs = minEdge + i * width;
    const maxMs = i === binCount - 1 ? maxEdge : minEdge + (i + 1) * width;
    const isLast = i === binCount - 1;
    const isNominal =
      nominalIntervalMs > 0 &&
      nominalIntervalMs >= minMs &&
      (isLast ? nominalIntervalMs <= maxMs : nominalIntervalMs < maxMs);
    const isDrop = nominalIntervalMs > 0 && (minMs + maxMs) / 2 > dropThreshold;
    const suffix = isLast && dataMax > maxEdge ? '+' : '';

    bins.push({
      label: `${roundTo(minMs, 1).toFixed(1)}–${roundTo(maxMs, 1).toFixed(1)}${suffix}`,
      minMs: roundTo(minMs, 2),
      maxMs: roundTo(maxMs, 2),
      count: counts[i],
      fraction: counts[i] / valid.length,
      isNominal,
      isDrop,
    });
  }

  return bins;
}

export function buildDiagnosticReport(
  stats: RefreshStats,
  recentDeltasMs: readonly number[],
  histogram: readonly HistogramBin[],
  meta: {
    generatedAt: string;
    visibilityState: string;
    speedPxPerSec: number;
  },
): FrameReport {
  return {
    schemaVersion: 1,
    generatedAt: meta.generatedAt,
    visibilityState: meta.visibilityState,
    speedPxPerSec: meta.speedPxPerSec,
    stats: {
      totalFrames: stats.totalFrames,
      windowFrames: stats.windowFrames,
      throttledGaps: stats.throttledGaps,
      instantHz: roundTo(stats.instantHz, 2),
      medianDeltaMs: roundTo(stats.medianDeltaMs, 3),
      medianHz: roundTo(stats.medianHz, 2),
      trimmedMeanDeltaMs: roundTo(stats.trimmedMeanDeltaMs, 3),
      trimmedMeanHz: roundTo(stats.trimmedMeanHz, 2),
      nominalHz: stats.nominalHz,
      nominalIntervalMs: roundTo(stats.nominalIntervalMs, 3),
      dropThresholdMs: roundTo(stats.dropThresholdMs, 3),
      onePercentLowFps: roundTo(stats.onePercentLowFps, 2),
      jitterMs: roundTo(stats.jitterMs, 3),
      minDeltaMs: roundTo(stats.minDeltaMs, 3),
      maxDeltaMs: roundTo(stats.maxDeltaMs, 3),
      droppedFrames: stats.droppedFrames,
      dropRate: roundTo(stats.dropRate, 4),
      stabilityGrade: stats.stabilityGrade,
      isThrottled: stats.isThrottled,
    },
    recentDeltasMs: recentDeltasMs.slice(-MAX_HISTORY_FRAMES).map((d) => roundTo(d, 3)),
    histogram: histogram.map((b) => ({
      ...b,
      fraction: roundTo(b.fraction, 4),
    })),
  };
}

export function calculateStripPosition(
  elapsedSec: number,
  speedPxPerSec: number,
  trackWidth: number,
  itemSpan: number,
): number {
  if (trackWidth <= 0 || itemSpan <= 0 || !Number.isFinite(elapsedSec)) return 0;
  const period = trackWidth + itemSpan;
  const raw = (elapsedSec * speedPxPerSec) % period;
  return (raw < 0 ? raw + period : raw) - itemSpan;
}

export function calculateVsyncBarX(
  elapsedSec: number,
  speedPxPerSec: number,
  usableWidth: number,
): number {
  if (usableWidth <= 0 || !Number.isFinite(elapsedSec) || speedPxPerSec <= 0) return 0;
  const travel = Math.abs(elapsedSec * speedPxPerSec) % (usableWidth * 2);
  return travel <= usableWidth ? travel : usableWidth * 2 - travel;
}
