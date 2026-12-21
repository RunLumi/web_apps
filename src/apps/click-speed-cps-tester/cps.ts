export const DURATION_MODES = [1, 5, 10, 15, 30, 60] as const;
export type DurationMode = (typeof DURATION_MODES)[number];
export const DEFAULT_DURATION_SEC: DurationMode = 5;

export const INPUT_MODES = ['left', 'right', 'space'] as const;
export type InputMode = (typeof INPUT_MODES)[number];
export const DEFAULT_INPUT_MODE: InputMode = 'left';

export const BUCKET_SECONDS = 0.25;
export const DOUBLE_CLICK_THRESHOLD_MS = 15;
export const MAX_CLICKS_PER_RUN = 5000;
export const MAX_HISTORY_ITEMS = 50;
export const MAX_RIPPLES = 18;

export type RankTierId =
  | 'turtle'
  | 'steady'
  | 'brisk'
  | 'rapid'
  | 'cheetah'
  | 'butterfly'
  | 'pro';

export type RankTier = {
  id: RankTierId;
  minCps: number;
  maxCps: number | null;
  tone: 'neutral' | 'blue' | 'green' | 'accent';
};

export const RANK_TIERS: readonly RankTier[] = [
  { id: 'turtle', minCps: 0, maxCps: 3, tone: 'neutral' },
  { id: 'steady', minCps: 3, maxCps: 5, tone: 'neutral' },
  { id: 'brisk', minCps: 5, maxCps: 7, tone: 'blue' },
  { id: 'rapid', minCps: 7, maxCps: 9, tone: 'blue' },
  { id: 'cheetah', minCps: 9, maxCps: 12, tone: 'green' },
  { id: 'butterfly', minCps: 12, maxCps: 16, tone: 'green' },
  { id: 'pro', minCps: 16, maxCps: null, tone: 'accent' },
];

export type TechniqueId = 'normal' | 'jitter' | 'butterfly' | 'drag' | 'spacebar';
export type DoubleClickRisk = 'low' | 'medium' | 'high';

export type TechniqueGuideItem = {
  id: TechniqueId;
  typicalMinCps: number;
  typicalMaxCps: number;
  doubleClickRisk: DoubleClickRisk;
};

export const TECHNIQUE_GUIDE: readonly TechniqueGuideItem[] = [
  { id: 'normal', typicalMinCps: 4, typicalMaxCps: 7, doubleClickRisk: 'low' },
  { id: 'jitter', typicalMinCps: 9, typicalMaxCps: 14, doubleClickRisk: 'low' },
  { id: 'butterfly', typicalMinCps: 12, typicalMaxCps: 20, doubleClickRisk: 'medium' },
  { id: 'drag', typicalMinCps: 18, typicalMaxCps: 35, doubleClickRisk: 'high' },
  { id: 'spacebar', typicalMinCps: 5, typicalMaxCps: 11, doubleClickRisk: 'low' },
];

export type DoubleClickAnomaly = {
  index: number;
  fromMs: number;
  toMs: number;
  gapMs: number;
};

export type TimelineBucket = {
  index: number;
  startSec: number;
  endSec: number;
  centerSec: number;
  clicks: number;
  cps: number;
};

export type RunStats = {
  durationSec: DurationMode;
  elapsedSec: number;
  totalClicks: number;
  cps: number;
  peak1sCps: number;
  cpm: number;
  intervalsMs: number[];
  avgIntervalMs: number | null;
  minIntervalMs: number | null;
  maxIntervalMs: number | null;
  jitterStdMs: number | null;
  cv: number | null;
  consistencyFraction: number | null;
  anomalies: DoubleClickAnomaly[];
  anomalyCount: number;
  rank: RankTier;
  buckets: TimelineBucket[];
};

export type SessionRecord = {
  id: number;
  timestampIso: string;
  durationSec: DurationMode;
  inputMode: InputMode;
  totalClicks: number;
  cps: number;
  peak1sCps: number;
  cpm: number;
  avgIntervalMs: number | null;
  jitterStdMs: number | null;
  consistencyFraction: number | null;
  anomalyCount: number;
  rankId: RankTierId;
};

export type SessionState = {
  nextId: number;
  records: SessionRecord[];
};

export type SessionAction =
  | { type: 'add'; record: Omit<SessionRecord, 'id'> }
  | { type: 'remove'; id: number }
  | { type: 'clear' };

export type ChartPadding = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export type CurvePoint = {
  x: number;
  y: number;
  cps: number;
  centerSec: number;
};

export type CurveGeometry = {
  width: number;
  height: number;
  pad: ChartPadding;
  plotWidth: number;
  plotHeight: number;
  yMax: number;
  yTicks: { value: number; y: number }[];
  xTicks: { valueSec: number; x: number }[];
  avgY: number;
  points: CurvePoint[];
  polyline: string;
  areaPolygon: string;
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function isValidDurationMode(value: number): value is DurationMode {
  return (DURATION_MODES as readonly number[]).includes(value);
}

export function isValidInputMode(value: string): value is InputMode {
  return (INPUT_MODES as readonly string[]).includes(value);
}

export function getRankTier(cps: number): RankTier {
  const safeCps = Number.isFinite(cps) && cps > 0 ? cps : 0;
  for (let i = RANK_TIERS.length - 1; i >= 0; i -= 1) {
    const tier = RANK_TIERS[i];
    if (safeCps >= tier.minCps) return tier;
  }
  return RANK_TIERS[0];
}

export function normalizeTimestamps(
  timestampsMs: readonly number[],
  durationSec: DurationMode,
): number[] {
  const maxMs = durationSec * 1000;
  const cleaned: number[] = [];
  for (let i = 0; i < timestampsMs.length; i += 1) {
    const t = timestampsMs[i];
    if (!Number.isFinite(t)) continue;
    if (t < 0 || t > maxMs) continue;
    cleaned.push(t);
    if (cleaned.length >= MAX_CLICKS_PER_RUN) break;
  }
  cleaned.sort((a, b) => a - b);
  return cleaned;
}

/**
 * Computes the peak number of clicks occurring within any half-open 1,000 ms window [t, t + 1000).
 * Using a half-open window ensures a metronomic 10 CPS stream (0, 100, ..., 1000 ms) yields 10, not 11.
 */
export function computePeak1sCps(sortedTimestampsMs: readonly number[]): number {
  const len = sortedTimestampsMs.length;
  if (len === 0) return 0;
  let left = 0;
  let peak = 0;
  for (let right = 0; right < len; right += 1) {
    while (sortedTimestampsMs[right] - sortedTimestampsMs[left] >= 1000) {
      left += 1;
    }
    const count = right - left + 1;
    if (count > peak) peak = count;
  }
  return peak;
}

export function buildTimelineBuckets(
  sortedTimestampsMs: readonly number[],
  durationSec: DurationMode,
  bucketSec: number = BUCKET_SECONDS,
): TimelineBucket[] {
  const safeBucketSec = Number.isFinite(bucketSec) && bucketSec > 0 ? bucketSec : BUCKET_SECONDS;
  const bucketCount = Math.max(1, Math.round(durationSec / safeBucketSec));
  const counts = new Array<number>(bucketCount).fill(0);
  const bucketMs = safeBucketSec * 1000;

  for (let i = 0; i < sortedTimestampsMs.length; i += 1) {
    const rawIdx = Math.floor(sortedTimestampsMs[i] / bucketMs);
    const idx = Math.min(bucketCount - 1, Math.max(0, rawIdx));
    counts[idx] += 1;
  }

  const buckets: TimelineBucket[] = [];
  for (let i = 0; i < bucketCount; i += 1) {
    const startSec = i * safeBucketSec;
    const endSec = Math.min(durationSec, (i + 1) * safeBucketSec);
    const spanSec = Math.max(0.001, endSec - startSec);
    const clicks = counts[i];
    buckets.push({
      index: i,
      startSec,
      endSec,
      centerSec: startSec + spanSec / 2,
      clicks,
      cps: clicks / spanSec,
    });
  }
  return buckets;
}

export function detectDoubleClicks(
  sortedTimestampsMs: readonly number[],
  thresholdMs: number = DOUBLE_CLICK_THRESHOLD_MS,
): DoubleClickAnomaly[] {
  const anomalies: DoubleClickAnomaly[] = [];
  for (let i = 1; i < sortedTimestampsMs.length; i += 1) {
    const fromMs = sortedTimestampsMs[i - 1];
    const toMs = sortedTimestampsMs[i];
    const gapMs = toMs - fromMs;
    if (gapMs >= 0 && gapMs < thresholdMs) {
      anomalies.push({
        index: i - 1,
        fromMs,
        toMs,
        gapMs,
      });
    }
  }
  return anomalies;
}

export function analyzeRun(
  timestampsMs: readonly number[],
  durationSec: DurationMode,
  elapsedMs?: number,
): RunStats {
  const sorted = normalizeTimestamps(timestampsMs, durationSec);
  const totalClicks = sorted.length;
  const durationMs = durationSec * 1000;

  const rawElapsedMs =
    elapsedMs === undefined ? durationMs : clamp(elapsedMs, 0, durationMs);
  const elapsedSec = rawElapsedMs / 1000;
  const effectiveSec = totalClicks === 0 ? durationSec : Math.max(elapsedSec, 0.001);

  const cps = totalClicks === 0 ? 0 : totalClicks / effectiveSec;
  const cpm = cps * 60;
  const peak1sCps = computePeak1sCps(sorted);

  const intervalsMs: number[] = [];
  for (let i = 1; i < totalClicks; i += 1) {
    intervalsMs.push(sorted[i] - sorted[i - 1]);
  }

  let avgIntervalMs: number | null = null;
  let minIntervalMs: number | null = null;
  let maxIntervalMs: number | null = null;
  let jitterStdMs: number | null = null;
  let cv: number | null = null;
  let consistencyFraction: number | null = null;

  if (intervalsMs.length > 0) {
    let sum = 0;
    let min = intervalsMs[0];
    let max = intervalsMs[0];
    for (let i = 0; i < intervalsMs.length; i += 1) {
      const gap = intervalsMs[i];
      sum += gap;
      if (gap < min) min = gap;
      if (gap > max) max = gap;
    }
    const mean = sum / intervalsMs.length;
    let varianceSum = 0;
    for (let i = 0; i < intervalsMs.length; i += 1) {
      const diff = intervalsMs[i] - mean;
      varianceSum += diff * diff;
    }
    const std = Math.sqrt(varianceSum / intervalsMs.length);
    avgIntervalMs = mean;
    minIntervalMs = min;
    maxIntervalMs = max;
    jitterStdMs = std;
    if (mean > 0) {
      cv = std / mean;
      consistencyFraction = clamp(1 - cv, 0, 1);
    } else {
      cv = 0;
      consistencyFraction = 0;
    }
  }

  const anomalies = detectDoubleClicks(sorted, DOUBLE_CLICK_THRESHOLD_MS);
  const rank = getRankTier(cps);
  const buckets = buildTimelineBuckets(sorted, durationSec, BUCKET_SECONDS);

  return {
    durationSec,
    elapsedSec,
    totalClicks,
    cps,
    peak1sCps,
    cpm,
    intervalsMs,
    avgIntervalMs,
    minIntervalMs,
    maxIntervalMs,
    jitterStdMs,
    cv,
    consistencyFraction,
    anomalies,
    anomalyCount: anomalies.length,
    rank,
    buckets,
  };
}

export function appendRipple<T>(
  pool: readonly T[],
  item: T,
  maxSize: number = MAX_RIPPLES,
): T[] {
  const cap = Math.max(1, Math.floor(maxSize));
  if (pool.length < cap) return [...pool, item];
  return [...pool.slice(pool.length - cap + 1), item];
}

export function initialSessionState(): SessionState {
  return { nextId: 1, records: [] };
}

export function sessionReducer(
  state: SessionState,
  action: SessionAction,
): SessionState {
  switch (action.type) {
    case 'add': {
      const record: SessionRecord = {
        ...action.record,
        id: state.nextId,
      };
      const records = [record, ...state.records].slice(0, MAX_HISTORY_ITEMS);
      return {
        nextId: state.nextId + 1,
        records,
      };
    }
    case 'remove':
      return {
        ...state,
        records: state.records.filter((item) => item.id !== action.id),
      };
    case 'clear':
      return {
        ...state,
        records: [],
      };
  }
}

export function findBestRecordId(
  records: readonly SessionRecord[],
  durationSec?: DurationMode,
): number | null {
  let best: SessionRecord | null = null;
  for (let i = 0; i < records.length; i += 1) {
    const candidate = records[i];
    if (durationSec !== undefined && candidate.durationSec !== durationSec) continue;
    if (best === null) {
      best = candidate;
      continue;
    }
    if (candidate.cps > best.cps) {
      best = candidate;
    } else if (candidate.cps === best.cps && candidate.peak1sCps > best.peak1sCps) {
      best = candidate;
    } else if (
      candidate.cps === best.cps &&
      candidate.peak1sCps === best.peak1sCps &&
      candidate.totalClicks > best.totalClicks
    ) {
      best = candidate;
    }
  }
  return best ? best.id : null;
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = "'" + text;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function formatHistoryCsv(
  records: readonly SessionRecord[],
  headers: readonly string[],
): string {
  const rows: string[] = [headers.map((h) => escapeCsvCell(h)).join(',')];
  for (let i = 0; i < records.length; i += 1) {
    const r = records[i];
    const row = [
      r.timestampIso,
      `${r.durationSec}s`,
      r.inputMode,
      r.totalClicks,
      r.cps.toFixed(2),
      r.peak1sCps,
      Math.round(r.cpm),
      r.avgIntervalMs === null ? '' : r.avgIntervalMs.toFixed(1),
      r.jitterStdMs === null ? '' : r.jitterStdMs.toFixed(1),
      r.consistencyFraction === null ? '' : Math.round(r.consistencyFraction * 100),
      r.anomalyCount,
      r.rankId,
    ];
    rows.push(row.map((cell) => escapeCsvCell(cell)).join(','));
  }
  return rows.join('\n');
}

function niceCeiling(value: number): number {
  const target = Math.max(4, value);
  if (target <= 8) return 8;
  if (target <= 10) return 10;
  if (target <= 12) return 12;
  if (target <= 16) return 16;
  if (target <= 20) return 20;
  if (target <= 24) return 24;
  return Math.ceil(target / 4) * 4;
}

export function buildCurveGeometry(
  buckets: readonly TimelineBucket[],
  avgCps: number,
  width: number = 640,
  height: number = 210,
  pad: ChartPadding = { top: 18, right: 16, bottom: 30, left: 42 },
): CurveGeometry {
  const plotWidth = Math.max(1, width - pad.left - pad.right);
  const plotHeight = Math.max(1, height - pad.top - pad.bottom);

  let maxBucketCps = 0;
  let totalDurationSec = 0;
  for (let i = 0; i < buckets.length; i += 1) {
    if (buckets[i].cps > maxBucketCps) maxBucketCps = buckets[i].cps;
    if (buckets[i].endSec > totalDurationSec) totalDurationSec = buckets[i].endSec;
  }
  if (totalDurationSec <= 0) totalDurationSec = DEFAULT_DURATION_SEC;

  const hasData = maxBucketCps > 0 || avgCps > 0;
  const yMax = hasData ? niceCeiling(Math.max(maxBucketCps, avgCps) * 1.15) : 10;

  const toY = (cpsValue: number): number =>
    pad.top + plotHeight - clamp(cpsValue / yMax, 0, 1) * plotHeight;
  const toX = (sec: number): number =>
    pad.left + clamp(sec / totalDurationSec, 0, 1) * plotWidth;

  const yTickValues = [0, yMax / 2, yMax];
  const yTicks = yTickValues.map((value) => ({ value, y: toY(value) }));

  const xTickValues = [0, totalDurationSec / 2, totalDurationSec];
  const xTicks = xTickValues.map((valueSec) => ({ valueSec, x: toX(valueSec) }));

  const points: CurvePoint[] = buckets.map((bucket) => ({
    x: buckets.length === 1 ? pad.left + plotWidth / 2 : toX(bucket.centerSec),
    y: toY(bucket.cps),
    cps: bucket.cps,
    centerSec: bucket.centerSec,
  }));

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const baseY = pad.top + plotHeight;
  const areaPolygon =
    points.length > 0
      ? [
          `${points[0].x.toFixed(1)},${baseY.toFixed(1)}`,
          ...points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`),
          `${points[points.length - 1].x.toFixed(1)},${baseY.toFixed(1)}`,
        ].join(' ')
      : '';

  return {
    width,
    height,
    pad,
    plotWidth,
    plotHeight,
    yMax,
    yTicks,
    xTicks,
    avgY: toY(avgCps),
    points,
    polyline,
    areaPolygon,
  };
}
