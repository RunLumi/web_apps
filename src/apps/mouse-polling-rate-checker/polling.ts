export const STANDARD_POLLING_RATES = [125, 250, 500, 1000, 2000, 4000, 8000] as const;

export type StandardPollingRate = (typeof STANDARD_POLLING_RATES)[number];

export type CaptureMode = 'coalesced' | 'standard';

export type DemoProfileId = 'office-125' | 'gaming-1000' | 'esports-4000';

export type DataSource = 'live' | DemoProfileId;

export type StabilityTier = 'locked' | 'steady' | 'moderate' | 'jittery' | 'insufficient';

export type SpecTierKey =
  | 'office'
  | 'entry'
  | 'standard'
  | 'gaming'
  | 'pro'
  | 'esports'
  | 'ultra';

export const MIN_INTERVAL_MS = 0.05; // 20,000 Hz ceiling rejects duplicate 0 ms artifacts
export const MAX_INTERVAL_MS = 250; // 4 Hz floor skips idle pauses between sweeps
export const MAX_SAMPLES = 4000;
export const LIVE_CURRENT_WINDOW_SIZE = 24;
export const TIME_SERIES_MAX_POINTS = 120;
export const DEFAULT_HISTOGRAM_BINS = 12;
export const SPEC_TOLERANCE_RATIO = 0.15;

export type PointerPoint = {
  timeMs: number;
  x: number;
  y: number;
};

export type PollingSample = {
  index: number;
  timeMs: number;
  intervalMs: number;
  hz: number;
  x: number;
  y: number;
  coalescedCount: number;
};

export type PollingStats = {
  sampleCount: number;
  durationMs: number;
  currentHz: number;
  avgHz: number;
  medianHz: number;
  peakHz: number;
  minHz: number;
  p95Hz: number;
  p5Hz: number;
  avgIntervalMs: number;
  medianIntervalMs: number;
  minIntervalMs: number;
  maxIntervalMs: number;
  p95IntervalMs: number;
  intervalStdDevMs: number;
  jitterMs: number;
  cvPercent: number;
  closestSpecHz: StandardPollingRate;
  specIntervalMs: number;
  specDeviationPercent: number;
  withinSpecPercent: number;
  stabilityTier: StabilityTier;
  avgCoalescedPerEvent: number;
};

export type HistogramBin = {
  minMs: number;
  maxMs: number;
  count: number;
  fraction: number;
  isSpecBin: boolean;
  isOverflow: boolean;
};

export type TimeSeriesPoint = {
  index: number;
  timeMs: number;
  hz: number;
  intervalMs: number;
  isPeak: boolean;
};

export type SpecReferenceRow = {
  hz: StandardPollingRate;
  intervalMs: number;
  tierKey: SpecTierKey;
};

export const SPEC_REFERENCE_ROWS: readonly SpecReferenceRow[] = [
  { hz: 125, intervalMs: 8, tierKey: 'office' },
  { hz: 250, intervalMs: 4, tierKey: 'entry' },
  { hz: 500, intervalMs: 2, tierKey: 'standard' },
  { hz: 1000, intervalMs: 1, tierKey: 'gaming' },
  { hz: 2000, intervalMs: 0.5, tierKey: 'pro' },
  { hz: 4000, intervalMs: 0.25, tierKey: 'esports' },
  { hz: 8000, intervalMs: 0.125, tierKey: 'ultra' },
];

export type ProcessPointerResult = {
  newSamples: PollingSample[];
  nextLastTimeMs: number | null;
  nextIndex: number;
  ignoredPauseCount: number;
  ignoredDuplicateCount: number;
};

export type ReportLabels = {
  title: string;
  sourceLabel: string;
  sourceValue: string;
  modeLabel: string;
  modeValue: string;
  samplesLabel: string;
  durationLabel: string;
  currentHzLabel: string;
  avgHzLabel: string;
  medianHzLabel: string;
  peakHzLabel: string;
  p95HzLabel: string;
  closestSpecLabel: string;
  deviationLabel: string;
  avgIntervalLabel: string;
  medianIntervalLabel: string;
  p95IntervalLabel: string;
  stdDevLabel: string;
  jitterLabel: string;
  cvLabel: string;
  withinSpecLabel: string;
  stabilityLabel: string;
  stabilityValue: string;
  coalescedLabel: string;
  hzUnit: string;
  msUnit: string;
};

export function isValidInterval(intervalMs: number): boolean {
  return Number.isFinite(intervalMs) && intervalMs >= MIN_INTERVAL_MS && intervalMs <= MAX_INTERVAL_MS;
}

/**
 * Snaps a measured Hz value to the nearest standard USB/wireless polling rate
 * using logarithmic (octave) distance so midpoints are geometrically fair
 * (e.g., 125 <-> 250 midpoint is ~176.8 Hz, 1000 <-> 2000 is ~1414 Hz).
 */
export function snapToStandardPollingRate(hz: number): StandardPollingRate {
  if (!Number.isFinite(hz) || hz <= 0) {
    return STANDARD_POLLING_RATES[0];
  }

  let bestRate: StandardPollingRate = STANDARD_POLLING_RATES[0];
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const rate of STANDARD_POLLING_RATES) {
    const distance = Math.abs(Math.log2(hz / rate));
    if (distance < bestDistance) {
      bestDistance = distance;
      bestRate = rate;
    }
  }

  return bestRate;
}

export function computePercentile(sortedValues: readonly number[], percentile: number): number {
  const n = sortedValues.length;
  if (n === 0) return 0;
  if (n === 1) return sortedValues[0];

  const clampedP = Math.min(1, Math.max(0, percentile));
  const position = clampedP * (n - 1);
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sortedValues[lower];

  const weight = position - lower;
  return sortedValues[lower] + (sortedValues[upper] - sortedValues[lower]) * weight;
}

export function processPointerBatch(
  points: readonly PointerPoint[],
  lastTimeMs: number | null,
  startIndex: number,
  coalescedCount: number,
): ProcessPointerResult {
  const newSamples: PollingSample[] = [];
  let cursorTime = lastTimeMs;
  let nextIndex = startIndex;
  let ignoredPauseCount = 0;
  let ignoredDuplicateCount = 0;
  const safeCoalescedCount = Math.max(1, Math.floor(coalescedCount));

  for (const point of points) {
    if (!Number.isFinite(point.timeMs) || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
      ignoredDuplicateCount += 1;
      continue;
    }

    if (cursorTime === null) {
      cursorTime = point.timeMs;
      continue;
    }

    const deltaMs = point.timeMs - cursorTime;
    if (deltaMs < MIN_INTERVAL_MS) {
      ignoredDuplicateCount += 1;
      continue;
    }

    if (deltaMs > MAX_INTERVAL_MS) {
      ignoredPauseCount += 1;
      cursorTime = point.timeMs;
      continue;
    }

    const hz = 1000 / deltaMs;
    newSamples.push({
      index: nextIndex,
      timeMs: point.timeMs,
      intervalMs: deltaMs,
      hz,
      x: point.x,
      y: point.y,
      coalescedCount: safeCoalescedCount,
    });
    nextIndex += 1;
    cursorTime = point.timeMs;
  }

  return {
    newSamples,
    nextLastTimeMs: cursorTime,
    nextIndex,
    ignoredPauseCount,
    ignoredDuplicateCount,
  };
}

export function appendSamplesWithLimit(
  existing: readonly PollingSample[],
  incoming: readonly PollingSample[],
  maxSamples = MAX_SAMPLES,
): PollingSample[] {
  if (incoming.length === 0) return existing.slice();
  const limit = Math.max(1, Math.floor(maxSamples));
  const combined = existing.concat(incoming);
  if (combined.length <= limit) return combined;
  return combined.slice(combined.length - limit);
}

export function computeStabilityTier(
  sampleCount: number,
  cvPercent: number,
  withinSpecFraction: number,
): StabilityTier {
  if (sampleCount < 10) return 'insufficient';
  if (cvPercent <= 8 && withinSpecFraction >= 0.85) return 'locked';
  if (cvPercent <= 18 && withinSpecFraction >= 0.65) return 'steady';
  if (cvPercent <= 35) return 'moderate';
  return 'jittery';
}

export function computePollingStats(
  samples: readonly PollingSample[],
  currentWindowSize = LIVE_CURRENT_WINDOW_SIZE,
): PollingStats {
  const n = samples.length;
  if (n === 0) {
    return {
      sampleCount: 0,
      durationMs: 0,
      currentHz: 0,
      avgHz: 0,
      medianHz: 0,
      peakHz: 0,
      minHz: 0,
      p95Hz: 0,
      p5Hz: 0,
      avgIntervalMs: 0,
      medianIntervalMs: 0,
      minIntervalMs: 0,
      maxIntervalMs: 0,
      p95IntervalMs: 0,
      intervalStdDevMs: 0,
      jitterMs: 0,
      cvPercent: 0,
      closestSpecHz: 125,
      specIntervalMs: 8,
      specDeviationPercent: 0,
      withinSpecPercent: 0,
      stabilityTier: 'insufficient',
      avgCoalescedPerEvent: 0,
    };
  }

  let intervalSum = 0;
  let coalescedSum = 0;
  let successiveDiffSum = 0;
  const intervals: number[] = new Array(n);
  const hzValues: number[] = new Array(n);

  for (let i = 0; i < n; i += 1) {
    const dt = samples[i].intervalMs;
    intervals[i] = dt;
    hzValues[i] = 1000 / dt;
    intervalSum += dt;
    coalescedSum += samples[i].coalescedCount;
    if (i > 0) {
      successiveDiffSum += Math.abs(dt - samples[i - 1].intervalMs);
    }
  }

  const avgIntervalMs = intervalSum / n;
  const avgHz = avgIntervalMs > 0 ? 1000 / avgIntervalMs : 0;

  let sqDiffSum = 0;
  for (let i = 0; i < n; i += 1) {
    const diff = intervals[i] - avgIntervalMs;
    sqDiffSum += diff * diff;
  }
  const intervalStdDevMs = Math.sqrt(sqDiffSum / n);
  const jitterMs = n > 1 ? successiveDiffSum / (n - 1) : 0;
  const cvPercent = avgIntervalMs > 0 ? (intervalStdDevMs / avgIntervalMs) * 100 : 0;

  const sortedIntervals = intervals.slice().sort((a, b) => a - b);
  const sortedHz = hzValues.slice().sort((a, b) => a - b);

  const medianIntervalMs = computePercentile(sortedIntervals, 0.5);
  const medianHz = medianIntervalMs > 0 ? 1000 / medianIntervalMs : 0;
  const minIntervalMs = sortedIntervals[0];
  const maxIntervalMs = sortedIntervals[n - 1];
  const p95IntervalMs = computePercentile(sortedIntervals, 0.95);

  const peakHz = sortedHz[n - 1];
  const minHz = sortedHz[0];
  const p95Hz = computePercentile(sortedHz, 0.95);
  const p5Hz = computePercentile(sortedHz, 0.05);

  const windowCount = Math.max(1, Math.min(n, Math.floor(currentWindowSize)));
  let windowIntervalSum = 0;
  for (let i = n - windowCount; i < n; i += 1) {
    windowIntervalSum += samples[i].intervalMs;
  }
  const currentHz = windowIntervalSum > 0 ? (1000 * windowCount) / windowIntervalSum : 0;

  const closestSpecHz = snapToStandardPollingRate(medianHz);
  const specIntervalMs = 1000 / closestSpecHz;
  const specDeviationPercent = ((medianHz - closestSpecHz) / closestSpecHz) * 100;

  const tolerance = specIntervalMs * SPEC_TOLERANCE_RATIO;
  let withinCount = 0;
  for (let i = 0; i < n; i += 1) {
    if (Math.abs(samples[i].intervalMs - specIntervalMs) <= tolerance) {
      withinCount += 1;
    }
  }
  const withinSpecPercent = withinCount / n;
  const stabilityTier = computeStabilityTier(n, cvPercent, withinSpecPercent);

  return {
    sampleCount: n,
    durationMs: intervalSum,
    currentHz,
    avgHz,
    medianHz,
    peakHz,
    minHz,
    p95Hz,
    p5Hz,
    avgIntervalMs,
    medianIntervalMs,
    minIntervalMs,
    maxIntervalMs,
    p95IntervalMs,
    intervalStdDevMs,
    jitterMs,
    cvPercent,
    closestSpecHz,
    specIntervalMs,
    specDeviationPercent,
    withinSpecPercent,
    stabilityTier,
    avgCoalescedPerEvent: coalescedSum / n,
  };
}

export function buildIntervalHistogram(
  samples: readonly PollingSample[],
  specIntervalMs: number,
  binCount = DEFAULT_HISTOGRAM_BINS,
): HistogramBin[] {
  const safeBins = Math.max(4, Math.min(24, Math.floor(binCount)));
  if (samples.length === 0) return [];

  const safeSpec = Number.isFinite(specIntervalMs) && specIntervalMs > 0 ? specIntervalMs : 1;
  const sorted = samples.map((s) => s.intervalMs).sort((a, b) => a - b);
  const p98 = computePercentile(sorted, 0.98);
  const minBound = 0;
  const maxBound = Math.max(
    safeSpec * 2,
    Math.min(safeSpec * 3, Math.max(p98 * 1.15, safeSpec * 1.6)),
  );
  const step = (maxBound - minBound) / safeBins;

  const counts: number[] = new Array(safeBins).fill(0);
  for (const dt of sorted) {
    let idx = Math.floor((dt - minBound) / step);
    if (idx < 0) idx = 0;
    if (idx >= safeBins) idx = safeBins - 1;
    counts[idx] += 1;
  }

  const total = samples.length;
  const bins: HistogramBin[] = [];
  for (let i = 0; i < safeBins; i += 1) {
    const bMin = minBound + i * step;
    const bMax = bMin + step;
    const isOverflow = i === safeBins - 1;
    const isSpecBin = safeSpec >= bMin && (isOverflow ? true : safeSpec < bMax);
    bins.push({
      minMs: bMin,
      maxMs: bMax,
      count: counts[i],
      fraction: counts[i] / total,
      isSpecBin,
      isOverflow,
    });
  }

  return bins;
}

export function buildTimeSeries(
  samples: readonly PollingSample[],
  maxPoints = TIME_SERIES_MAX_POINTS,
): TimeSeriesPoint[] {
  const n = samples.length;
  if (n === 0) return [];

  const limit = Math.max(10, Math.floor(maxPoints));
  const points: TimeSeriesPoint[] = [];

  if (n <= limit) {
    let elapsed = 0;
    for (let i = 0; i < n; i += 1) {
      elapsed += samples[i].intervalMs;
      points.push({
        index: samples[i].index,
        timeMs: elapsed,
        hz: 1000 / samples[i].intervalMs,
        intervalMs: samples[i].intervalMs,
        isPeak: false,
      });
    }
  } else {
    let elapsed = 0;
    const cumulativeMs: number[] = new Array(n);
    for (let i = 0; i < n; i += 1) {
      elapsed += samples[i].intervalMs;
      cumulativeMs[i] = elapsed;
    }

    const bucketSize = n / limit;
    for (let b = 0; b < limit; b += 1) {
      const start = Math.floor(b * bucketSize);
      const end = Math.min(n, Math.floor((b + 1) * bucketSize));
      if (end <= start) continue;

      let sumDt = 0;
      let maxHzInBucket = 0;
      for (let i = start; i < end; i += 1) {
        sumDt += samples[i].intervalMs;
        const sampleHz = 1000 / samples[i].intervalMs;
        if (sampleHz > maxHzInBucket) maxHzInBucket = sampleHz;
      }
      const count = end - start;
      const avgDt = sumDt / count;
      // Blend toward peak only when selecting peak index? Keep true bucket mean Hz for accuracy.
      const bucketHz = avgDt > 0 ? 1000 / avgDt : maxHzInBucket;
      points.push({
        index: samples[end - 1].index,
        timeMs: cumulativeMs[end - 1],
        hz: bucketHz,
        intervalMs: avgDt,
        isPeak: false,
      });
    }
  }

  let peakIdx = 0;
  for (let i = 1; i < points.length; i += 1) {
    if (points[i].hz > points[peakIdx].hz) {
      peakIdx = i;
    }
  }
  points[peakIdx].isPeak = true;

  return points;
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianLike(rng: () => number): number {
  // Sum of 4 uniforms approximates standard normal with bounded tails
  return (rng() + rng() + rng() + rng() - 2) * 0.866;
}

export function generateDemoTrace(profile: DemoProfileId, sampleCount = 180): PollingSample[] {
  const count = Math.max(20, Math.min(MAX_SAMPLES, Math.floor(sampleCount)));

  const config: Record<
    DemoProfileId,
    {
      seed: number;
      baseIntervalMs: number;
      sigmaMs: number;
      spikeEvery: number;
      spikeDeltaMs: number;
      coalescedBase: number;
    }
  > = {
    'office-125': {
      seed: 125007,
      baseIntervalMs: 8.0,
      sigmaMs: 0.42,
      spikeEvery: 29,
      spikeDeltaMs: 2.1,
      coalescedBase: 1,
    },
    'gaming-1000': {
      seed: 100042,
      baseIntervalMs: 1.0,
      sigmaMs: 0.055,
      spikeEvery: 47,
      spikeDeltaMs: 0.34,
      coalescedBase: 7,
    },
    'esports-4000': {
      seed: 400099,
      baseIntervalMs: 0.25,
      sigmaMs: 0.016,
      spikeEvery: 53,
      spikeDeltaMs: 0.11,
      coalescedBase: 28,
    },
  };

  const cfg = config[profile];
  const rng = createMulberry32(cfg.seed);
  const samples: PollingSample[] = [];
  let elapsed = 0;

  for (let i = 0; i < count; i += 1) {
    const rawNoise = gaussianLike(rng) * cfg.sigmaMs;
    const isSpike = i > 0 && i % cfg.spikeEvery === 0;
    const intervalMs = Math.max(
      MIN_INTERVAL_MS,
      Math.min(MAX_INTERVAL_MS, cfg.baseIntervalMs + rawNoise + (isSpike ? cfg.spikeDeltaMs : 0)),
    );
    elapsed += intervalMs;
    const angle = (i / count) * Math.PI * 6;
    const x = 320 + Math.cos(angle) * 140;
    const y = 140 + Math.sin(angle) * 90;
    const coalescedJitter = cfg.coalescedBase > 1 ? Math.floor(rng() * 3) - 1 : 0;

    samples.push({
      index: i + 1,
      timeMs: elapsed,
      intervalMs,
      hz: 1000 / intervalMs,
      x,
      y,
      coalescedCount: Math.max(1, cfg.coalescedBase + coalescedJitter),
    });
  }

  return samples;
}

export function exportSamplesToCsv(samples: readonly PollingSample[]): string {
  const lines = ['sample,time_ms,interval_ms,hz,x,y,coalesced_count'];
  for (const s of samples) {
    lines.push(
      [
        s.index,
        s.timeMs.toFixed(3),
        s.intervalMs.toFixed(3),
        s.hz.toFixed(1),
        s.x.toFixed(1),
        s.y.toFixed(1),
        s.coalescedCount,
      ].join(','),
    );
  }
  return lines.join('\n');
}

export function formatDiagnosticReport(stats: PollingStats, labels: ReportLabels): string {
  const sign = stats.specDeviationPercent >= 0 ? '+' : '';
  return [
    labels.title,
    `${labels.sourceLabel}: ${labels.sourceValue}`,
    `${labels.modeLabel}: ${labels.modeValue}`,
    `${labels.samplesLabel}: ${stats.sampleCount}`,
    `${labels.durationLabel}: ${stats.durationMs.toFixed(1)} ${labels.msUnit}`,
    `${labels.currentHzLabel}: ${stats.currentHz.toFixed(1)} ${labels.hzUnit}`,
    `${labels.avgHzLabel}: ${stats.avgHz.toFixed(1)} ${labels.hzUnit}`,
    `${labels.medianHzLabel}: ${stats.medianHz.toFixed(1)} ${labels.hzUnit}`,
    `${labels.peakHzLabel}: ${stats.peakHz.toFixed(1)} ${labels.hzUnit}`,
    `${labels.p95HzLabel}: ${stats.p95Hz.toFixed(1)} ${labels.hzUnit}`,
    `${labels.closestSpecLabel}: ${stats.closestSpecHz} ${labels.hzUnit} (${labels.deviationLabel}: ${sign}${stats.specDeviationPercent.toFixed(1)}%)`,
    `${labels.avgIntervalLabel}: ${stats.avgIntervalMs.toFixed(3)} ${labels.msUnit}`,
    `${labels.medianIntervalLabel}: ${stats.medianIntervalMs.toFixed(3)} ${labels.msUnit}`,
    `${labels.p95IntervalLabel}: ${stats.p95IntervalMs.toFixed(3)} ${labels.msUnit}`,
    `${labels.stdDevLabel}: ${stats.intervalStdDevMs.toFixed(3)} ${labels.msUnit}`,
    `${labels.jitterLabel}: ${stats.jitterMs.toFixed(3)} ${labels.msUnit}`,
    `${labels.cvLabel}: ${stats.cvPercent.toFixed(1)}%`,
    `${labels.withinSpecLabel}: ${(stats.withinSpecPercent * 100).toFixed(1)}%`,
    `${labels.stabilityLabel}: ${labels.stabilityValue}`,
    `${labels.coalescedLabel}: ${stats.avgCoalescedPerEvent.toFixed(1)}`,
  ].join('\n');
}
