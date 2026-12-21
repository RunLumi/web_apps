export type StatMode = 'sample' | 'population';

export type EmpiricalBand = '1sigma' | '2sigma' | '3sigma' | 'beyond3';

export type ParseErrorCode =
  | 'empty'
  | 'input_too_long'
  | 'too_many_points'
  | 'invalid_tokens'
  | 'out_of_bounds';

export type ParseResult =
  | { ok: true; values: number[] }
  | { ok: false; code: ParseErrorCode; badTokens?: string[]; count?: number };

export type PresetId = 'exam-scores' | 'api-latency' | 'bolt-tolerance' | 'coffee-sales';

export type DatasetPreset = {
  id: PresetId;
  labelKey: 'presetExamScores' | 'presetApiLatency' | 'presetBoltTolerance' | 'presetCoffeeSales';
  raw: string;
  defaultProbeX: number;
};

export const MAX_DATA_POINTS = 10_000;
export const MAX_INPUT_LENGTH = 200_000;
export const MAX_ABS_VALUE = 1e15;
export const MAX_TABLE_ROWS_DISPLAY = 250;
export const DEFAULT_MODE: StatMode = 'sample';

export const DATASET_PRESETS: readonly DatasetPreset[] = [
  {
    id: 'exam-scores',
    labelKey: 'presetExamScores',
    raw: '72, 75, 78, 80, 82, 84, 85, 86, 88, 90, 92, 95, 34',
    defaultProbeX: 90,
  },
  {
    id: 'api-latency',
    labelKey: 'presetApiLatency',
    raw: '42, 45, 47, 48, 51, 52, 54, 55, 58, 61, 63, 67, 72, 118, 129',
    defaultProbeX: 118,
  },
  {
    id: 'bolt-tolerance',
    labelKey: 'presetBoltTolerance',
    raw: '9.98, 9.99, 10.00, 10.00, 10.01, 9.99, 10.02, 10.00, 9.98, 10.01, 9.99, 10.00, 10.01, 10.00',
    defaultProbeX: 10.02,
  },
  {
    id: 'coffee-sales',
    labelKey: 'presetCoffeeSales',
    raw: '112, 118, 125, 130, 122, 138, 145, 128, 134, 140, 126, 132, 148, 136',
    defaultProbeX: 145,
  },
];

export const DEFAULT_PRESET = DATASET_PRESETS[0];

export type DeviationRow = {
  index: number;
  value: number;
  deviation: number;
  squaredDeviation: number;
  zSample: number | null;
  zPopulation: number | null;
  isOutlier: boolean;
  isExtremeOutlier: boolean;
};

export type HistogramBin = {
  start: number;
  end: number;
  count: number;
  hasOutlier: boolean;
};

export type StatsSummary = {
  count: number;
  sum: number;
  sumSquaredDeviations: number;
  mean: number;
  median: number;
  modes: number[];
  modeFrequency: number;
  min: number;
  max: number;
  range: number;
  q1: number;
  q3: number;
  iqr: number;
  lowerFence: number;
  upperFence: number;
  extremeLowerFence: number;
  extremeUpperFence: number;
  whiskerLow: number;
  whiskerHigh: number;
  outliers: number[];
  extremeOutliers: number[];
  varianceSample: number | null;
  stddevSample: number | null;
  semSample: number | null;
  cvSample: number | null;
  skewnessSample: number | null;
  excessKurtosisSample: number | null;
  variancePopulation: number;
  stddevPopulation: number;
  semPopulation: number;
  cvPopulation: number | null;
  skewnessPopulation: number | null;
  excessKurtosisPopulation: number | null;
  sortedValues: number[];
  rows: DeviationRow[];
  bins: HistogramBin[];
};

export type ZScoreProbeResult = {
  x: number;
  z: number;
  cdfLower: number;
  cdfUpper: number;
  betweenCenter: number;
  twoTail: number;
  percentile: number;
  band: EmpiricalBand;
};

const STRICT_NUMBER_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

export function parseDataset(raw: string): ParseResult {
  if (raw.length > MAX_INPUT_LENGTH) {
    return { ok: false, code: 'input_too_long' };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, code: 'empty' };
  }

  const tokens = trimmed.split(/[\s,;]+/).filter((t) => t.length > 0);
  if (tokens.length === 0) {
    return { ok: false, code: 'empty' };
  }

  if (tokens.length > MAX_DATA_POINTS) {
    return { ok: false, code: 'too_many_points', count: tokens.length };
  }

  const values: number[] = [];
  const badTokens: string[] = [];

  for (const token of tokens) {
    const cleaned = token.replace(/−/g, '-');
    if (!STRICT_NUMBER_PATTERN.test(cleaned)) {
      badTokens.push(token);
      continue;
    }
    const num = Number(cleaned);
    if (!Number.isFinite(num) || Math.abs(num) > MAX_ABS_VALUE) {
      return { ok: false, code: 'out_of_bounds', badTokens: [token] };
    }
    values.push(num === 0 ? 0 : num);
  }

  if (badTokens.length > 0) {
    return { ok: false, code: 'invalid_tokens', badTokens: badTokens.slice(0, 5) };
  }

  return { ok: true, values };
}

export function parseSingleNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/−/g, '-');
  if (!cleaned || !STRICT_NUMBER_PATTERN.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || Math.abs(num) > MAX_ABS_VALUE) return null;
  return num === 0 ? 0 : num;
}

/** Kahan compensated summation to minimize floating-point drift on large arrays. */
export function kahanSum(values: readonly number[]): number {
  let sum = 0;
  let c = 0;
  for (let i = 0; i < values.length; i++) {
    const y = values[i] - c;
    const t = sum + y;
    c = t - sum - y;
    sum = t;
  }
  return sum === 0 ? 0 : sum;
}

/**
 * One-pass Welford/Pébay algorithm for mean and central moments M2, M3, M4.
 * Avoids catastrophic cancellation on huge offsets such as 1e9 + [1, 2, 3].
 */
export function computeCentralMoments(values: readonly number[]): {
  count: number;
  mean: number;
  m2: number;
  m3: number;
  m4: number;
} {
  let n = 0;
  let mean = 0;
  let m2 = 0;
  let m3 = 0;
  let m4 = 0;

  for (let i = 0; i < values.length; i++) {
    const x = values[i];
    const n1 = n;
    n += 1;
    const delta = x - mean;
    const deltaN = delta / n;
    const deltaN2 = deltaN * deltaN;
    const term1 = delta * deltaN * n1;
    mean += deltaN;
    m4 += term1 * deltaN2 * (n * n - 3 * n + 3) + 6 * deltaN2 * m2 - 4 * deltaN * m3;
    m3 += term1 * deltaN * (n - 2) - 3 * deltaN * m2;
    m2 += term1;
  }

  // Clamp tiny floating-point rounding below zero.
  return {
    count: n,
    mean: mean === 0 ? 0 : mean,
    m2: m2 < 0 ? 0 : m2,
    m3,
    m4: m4 < 0 ? 0 : m4,
  };
}

/** Linear-interpolation quantile (R type 7 / Excel PERCENTILE.INC). */
export function quantileSorted(sorted: readonly number[], p: number): number {
  const len = sorted.length;
  if (len === 0) return 0;
  if (len === 1) return sorted[0];
  const clampedP = Math.max(0, Math.min(1, p));
  const idx = clampedP * (len - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const frac = idx - lo;
  return sorted[lo] + frac * (sorted[hi] - sorted[lo]);
}

export function computeModes(sorted: readonly number[]): { modes: number[]; frequency: number } {
  if (sorted.length === 0) return { modes: [], frequency: 0 };
  if (sorted.length === 1) return { modes: [sorted[0]], frequency: 1 };

  const counts = new Map<number, number>();
  let maxFreq = 0;
  for (let i = 0; i < sorted.length; i++) {
    const val = sorted[i] === 0 ? 0 : sorted[i];
    const next = (counts.get(val) ?? 0) + 1;
    counts.set(val, next);
    if (next > maxFreq) maxFreq = next;
  }

  // If every value occurs only once in a multi-element dataset, there is no mode.
  if (maxFreq <= 1) return { modes: [], frequency: 1 };

  const modes: number[] = [];
  for (const [val, freq] of counts.entries()) {
    if (freq === maxFreq) modes.push(val);
  }
  return { modes, frequency: maxFreq };
}

export function buildHistogramBins(
  sorted: readonly number[],
  iqr: number,
  lowerFence: number,
  upperFence: number,
): HistogramBin[] {
  const n = sorted.length;
  if (n === 0) return [];

  const min = sorted[0];
  const max = sorted[n - 1];
  const span = max - min;

  if (span === 0) {
    return [{ start: min - 0.5, end: max + 0.5, count: n, hasOutlier: false }];
  }

  let binCount: number;
  if (iqr > 0) {
    const fdWidth = (2 * iqr) / Math.cbrt(n);
    binCount = fdWidth > 0 ? Math.ceil(span / fdWidth) : Math.ceil(Math.log2(n) + 1);
  } else {
    binCount = Math.ceil(Math.log2(n) + 1);
  }
  binCount = Math.max(5, Math.min(16, binCount));

  const width = span / binCount;
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => ({
    start: min + i * width,
    end: i === binCount - 1 ? max : min + (i + 1) * width,
    count: 0,
    hasOutlier: false,
  }));

  for (let i = 0; i < n; i++) {
    const v = sorted[i];
    let idx = Math.floor((v - min) / width);
    if (idx >= binCount) idx = binCount - 1;
    if (idx < 0) idx = 0;
    bins[idx].count += 1;
    if (v < lowerFence || v > upperFence) {
      bins[idx].hasOutlier = true;
    }
  }

  return bins;
}

export function computeStatistics(values: readonly number[]): StatsSummary {
  if (values.length === 0) {
    throw new Error('Cannot compute statistics on an empty dataset');
  }

  const { count: n, mean, m2, m3, m4 } = computeCentralMoments(values);
  const sum = kahanSum(values);

  const sortedValues = [...values].sort((a, b) => a - b);
  const min = sortedValues[0];
  const max = sortedValues[n - 1];
  const range = max - min;

  const q1 = quantileSorted(sortedValues, 0.25);
  const median = quantileSorted(sortedValues, 0.5);
  const q3 = quantileSorted(sortedValues, 0.75);
  const iqr = q3 - q1;

  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const extremeLowerFence = q1 - 3 * iqr;
  const extremeUpperFence = q3 + 3 * iqr;

  const outliers: number[] = [];
  const extremeOutliers: number[] = [];
  let whiskerLow = max;
  let whiskerHigh = min;

  for (let i = 0; i < n; i++) {
    const v = sortedValues[i];
    if (v < lowerFence || v > upperFence) {
      outliers.push(v);
      if (v < extremeLowerFence || v > extremeUpperFence) {
        extremeOutliers.push(v);
      }
    } else {
      if (v < whiskerLow) whiskerLow = v;
      if (v > whiskerHigh) whiskerHigh = v;
    }
  }
  if (outliers.length === n) {
    whiskerLow = min;
    whiskerHigh = max;
  }

  const { modes, frequency: modeFrequency } = computeModes(sortedValues);

  const variancePopulation = m2 / n;
  const stddevPopulation = Math.sqrt(variancePopulation);
  const semPopulation = stddevPopulation / Math.sqrt(n);
  const cvPopulation = mean !== 0 ? stddevPopulation / Math.abs(mean) : null;

  const varianceSample = n >= 2 ? m2 / (n - 1) : null;
  const stddevSample = varianceSample !== null ? Math.sqrt(varianceSample) : null;
  const semSample = stddevSample !== null ? stddevSample / Math.sqrt(n) : null;
  const cvSample = mean !== 0 && stddevSample !== null ? stddevSample / Math.abs(mean) : null;

  let skewnessPopulation: number | null = null;
  let skewnessSample: number | null = null;
  let excessKurtosisPopulation: number | null = null;
  let excessKurtosisSample: number | null = null;

  if (m2 > 0) {
    const g1 = (Math.sqrt(n) * m3) / Math.pow(m2, 1.5);
    const g2 = (n * m4) / (m2 * m2) - 3;
    skewnessPopulation = Math.abs(g1) < 1e-15 ? 0 : g1;
    excessKurtosisPopulation = Math.abs(g2) < 1e-15 ? 0 : g2;

    if (n >= 3) {
      const s1 = (Math.sqrt(n * (n - 1)) / (n - 2)) * g1;
      skewnessSample = Math.abs(s1) < 1e-15 ? 0 : s1;
    }
    if (n >= 4) {
      const s2 = ((n - 1) / ((n - 2) * (n - 3))) * ((n + 1) * g2 + 6);
      excessKurtosisSample = Math.abs(s2) < 1e-15 ? 0 : s2;
    }
  }

  const rows: DeviationRow[] = values.map((value, idx) => {
    const deviation = value - mean;
    const squaredDeviation = deviation * deviation;
    const zSample = stddevSample !== null && stddevSample > 0 ? deviation / stddevSample : null;
    const zPopulation = stddevPopulation > 0 ? deviation / stddevPopulation : null;
    const isOutlier = value < lowerFence || value > upperFence;
    const isExtremeOutlier = value < extremeLowerFence || value > extremeUpperFence;
    return {
      index: idx + 1,
      value,
      deviation: deviation === 0 ? 0 : deviation,
      squaredDeviation,
      zSample: zSample === 0 ? 0 : zSample,
      zPopulation: zPopulation === 0 ? 0 : zPopulation,
      isOutlier,
      isExtremeOutlier,
    };
  });

  const bins = buildHistogramBins(sortedValues, iqr, lowerFence, upperFence);

  return {
    count: n,
    sum,
    sumSquaredDeviations: m2,
    mean,
    median,
    modes,
    modeFrequency,
    min,
    max,
    range,
    q1,
    q3,
    iqr,
    lowerFence,
    upperFence,
    extremeLowerFence,
    extremeUpperFence,
    whiskerLow,
    whiskerHigh,
    outliers,
    extremeOutliers,
    varianceSample,
    stddevSample,
    semSample,
    cvSample,
    skewnessSample,
    excessKurtosisSample,
    variancePopulation,
    stddevPopulation,
    semPopulation,
    cvPopulation,
    skewnessPopulation,
    excessKurtosisPopulation,
    sortedValues,
    rows,
    bins,
  };
}

/** Standard normal probability density function φ(z). */
export function normalPdf(z: number): number {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
}

/** Gauss error function erf(x) via Abramowitz & Stegun formula 7.1.26 (max error < 1.5e-7). */
export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const poly = ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t;
  const y = 1 - poly * Math.exp(-ax * ax);
  return sign * y;
}

/** Standard normal cumulative distribution function Φ(z) = P(Z ≤ z). */
export function normalCdf(z: number): number {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  const val = 0.5 * (1 + erf(z / Math.SQRT2));
  return Math.max(0, Math.min(1, val));
}

/**
 * Inverse standard normal CDF Φ⁻¹(p) via Peter J. Acklam's rational approximation.
 * Relative error is less than 1.15e-9 across (0, 1).
 */
export function inverseNormalCdf(p: number): number {
  if (!Number.isFinite(p) || p <= 0 || p >= 1) {
    throw new RangeError('Probability p must be strictly between 0 and 1');
  }

  const a = [
    -3.969683028665376e1,
    2.209460984245205e2,
    -2.759285104469687e2,
    1.38357751867269e2,
    -3.066479806614716e1,
    2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1,
    1.615858368580409e2,
    -1.556989798598866e2,
    6.680131188771972e1,
    -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3,
    -3.223964580411365e-1,
    -2.400758277161838,
    -2.549732539343734,
    4.374664141464968,
    2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3,
    3.224671290700398e-1,
    2.445134137142996,
    3.754408661907416,
  ];

  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    return (
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
    );
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  );
}

export function classifyEmpiricalBand(z: number): EmpiricalBand {
  const az = Math.abs(z);
  const eps = 1e-12;
  if (az <= 1 + eps) return '1sigma';
  if (az <= 2 + eps) return '2sigma';
  if (az <= 3 + eps) return '3sigma';
  return 'beyond3';
}

export function computeZScoreFromValue(
  x: number,
  mean: number,
  stddev: number,
): ZScoreProbeResult | null {
  if (!Number.isFinite(x) || !Number.isFinite(mean) || !Number.isFinite(stddev) || stddev <= 0) {
    return null;
  }
  const z = (x - mean) / stddev;
  return buildProbeResult(x, z);
}

export function computeValueFromZScore(
  z: number,
  mean: number,
  stddev: number,
): ZScoreProbeResult | null {
  if (!Number.isFinite(z) || !Number.isFinite(mean) || !Number.isFinite(stddev) || stddev <= 0) {
    return null;
  }
  const x = mean + z * stddev;
  return buildProbeResult(x, z);
}

function buildProbeResult(x: number, z: number): ZScoreProbeResult {
  const cleanZ = z === 0 ? 0 : z;
  const cdfLower = normalCdf(cleanZ);
  const cdfUpper = Math.max(0, 1 - cdfLower);
  const betweenCenter = Math.max(0, 2 * normalCdf(Math.abs(cleanZ)) - 1);
  const twoTail = Math.max(0, 1 - betweenCenter);
  return {
    x: x === 0 ? 0 : x,
    z: cleanZ,
    cdfLower,
    cdfUpper,
    betweenCenter,
    twoTail,
    percentile: cdfLower * 100,
    band: classifyEmpiricalBand(cleanZ),
  };
}

/** Compact fixed/decimal formatter with clean trailing zeros for plain math/CSV output. */
export function formatFixed(value: number, decimals = 4): string {
  if (!Number.isFinite(value)) return '—';
  const rounded = Number(value.toFixed(decimals));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

export function buildDeviationsCsv(stats: StatsSummary, mode: StatMode): string {
  const header =
    mode === 'sample'
      ? 'Index,Value,Deviation (x - mean),Squared Deviation,Z-Score (Sample),Z-Score (Population),Tukey Outlier'
      : 'Index,Value,Deviation (x - mean),Squared Deviation,Z-Score (Population),Z-Score (Sample),Tukey Outlier';

  const lines = stats.rows.map((row) => {
    const zFirst = mode === 'sample' ? row.zSample : row.zPopulation;
    const zSecond = mode === 'sample' ? row.zPopulation : row.zSample;
    const flag = row.isExtremeOutlier ? 'Extreme' : row.isOutlier ? 'Outlier' : 'No';
    return [
      row.index,
      row.value,
      formatFixed(row.deviation, 6),
      formatFixed(row.squaredDeviation, 6),
      zFirst === null ? '' : formatFixed(zFirst, 6),
      zSecond === null ? '' : formatFixed(zSecond, 6),
      flag,
    ].join(',');
  });

  const activeVar = mode === 'sample' ? stats.varianceSample : stats.variancePopulation;
  const activeSd = mode === 'sample' ? stats.stddevSample : stats.stddevPopulation;
  lines.push('');
  lines.push(
    [
      'Summary',
      `n=${stats.count}`,
      `Sum=${formatFixed(stats.sum, 6)}`,
      `SS=${formatFixed(stats.sumSquaredDeviations, 6)}`,
      `Mean=${formatFixed(stats.mean, 6)}`,
      `Variance=${activeVar === null ? 'N/A' : formatFixed(activeVar, 6)}`,
      `StdDev=${activeSd === null ? 'N/A' : formatFixed(activeSd, 6)}`,
    ].join(','),
  );

  return [header, ...lines].join('\n');
}
