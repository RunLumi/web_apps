export type CiMode = 'oneMean' | 'oneProportion' | 'twoMean' | 'sampleSize';
export type MeanDist = 't' | 'z';
export type PropMethod = 'wilson' | 'wald' | 'agrestiCoull';
export type SampleSizeKind = 'proportion' | 'mean';

export const STANDARD_CONFIDENCE_LEVELS: readonly number[] = [0.8, 0.9, 0.95, 0.99, 0.999];
export const CHART_CONFIDENCE_LEVELS: readonly number[] = [0.99, 0.95, 0.9, 0.8];

export const DEFAULT_MODE: CiMode = 'oneMean';
export const DEFAULT_CONFIDENCE_PCT = 95;

// One-Sample Mean defaults (t = 2.0639, df = 24, SE = 3.0000, MOE = ±6.1917, CI = [93.8083, 106.1917])
export const DEFAULT_MEAN = 100;
export const DEFAULT_SD = 15;
export const DEFAULT_N = 25;
export const DEFAULT_MEAN_DIST: MeanDist = 't';

// One-Sample Proportion defaults
export const DEFAULT_SUCCESSES = 60;
export const DEFAULT_TRIALS = 100;
export const DEFAULT_PROP_METHOD: PropMethod = 'wilson';

// Two-Sample Mean (Welch's t) defaults
export const DEFAULT_MEAN_1 = 54.2;
export const DEFAULT_SD_1 = 8.5;
export const DEFAULT_N_1 = 30;
export const DEFAULT_MEAN_2 = 48.8;
export const DEFAULT_SD_2 = 9.2;
export const DEFAULT_N_2 = 28;

// Sample Size Planner defaults
export const DEFAULT_SS_KIND: SampleSizeKind = 'proportion';
export const DEFAULT_SS_P_EXPECTED = 0.5;
export const DEFAULT_SS_SIGMA = 15;
export const DEFAULT_SS_MOE_PROP_PCT = 3;
export const DEFAULT_SS_MOE_MEAN = 5;
export const DEFAULT_SS_POPULATION = '';
export const DEFAULT_SS_RESPONSE_RATE_PCT = 100;

export const MIN_CONFIDENCE_PCT = 1;
export const MAX_CONFIDENCE_PCT = 99.99;
export const MAX_ABS_MEAN = 1_000_000_000;
export const MAX_SD = 1_000_000_000;
export const MAX_N = 1_000_000_000;

export type ValidationField =
  | 'confidence'
  | 'mean'
  | 'sd'
  | 'n'
  | 'successes'
  | 'trials'
  | 'mean1'
  | 'sd1'
  | 'n1'
  | 'mean2'
  | 'sd2'
  | 'n2'
  | 'pExpected'
  | 'sigma'
  | 'moe'
  | 'population'
  | 'responseRate';

export type ValidationErrorCode =
  | 'empty'
  | 'invalid_number'
  | 'confidence_out_of_range'
  | 'mean_out_of_range'
  | 'sd_out_of_range'
  | 'n_invalid_integer'
  | 'n_min_one'
  | 'n_min_two'
  | 'n_out_of_range'
  | 'successes_invalid_integer'
  | 'successes_out_of_range'
  | 'p_out_of_range'
  | 'moe_prop_out_of_range'
  | 'moe_mean_out_of_range'
  | 'population_invalid'
  | 'response_rate_out_of_range';

export type ValidationError = {
  ok: false;
  field: ValidationField;
  error: ValidationErrorCode;
};

export type ComparisonRow = {
  confidence: number;
  criticalValue: number;
  marginOfError: number;
  lower: number;
  upper: number;
  width: number;
  isCurrent: boolean;
};

export type SampleSizeComparisonRow = {
  confidence: number;
  zCritical: number;
  nInfinite: number;
  nRequired: number;
  nToInvite: number;
  isCurrent: boolean;
};

export type OneMeanResult = {
  mode: 'oneMean';
  mean: number;
  sd: number;
  n: number;
  dist: MeanDist;
  confidence: number;
  alpha: number;
  df: number | null;
  criticalValue: number;
  standardError: number;
  marginOfError: number;
  lower: number;
  upper: number;
  width: number;
  isSmallSampleZWarning: boolean;
  comparison: ComparisonRow[];
  chartLevels: ComparisonRow[];
};

export type OneProportionResult = {
  mode: 'oneProportion';
  successes: number;
  trials: number;
  method: PropMethod;
  confidence: number;
  alpha: number;
  pHat: number;
  center: number;
  criticalValue: number;
  standardError: number;
  marginOfError: number;
  lower: number;
  upper: number;
  width: number;
  isBoundary: boolean;
  isSmallCountWarning: boolean;
  adjustedN: number | null;
  adjustedP: number | null;
  comparison: ComparisonRow[];
  chartLevels: ComparisonRow[];
};

export type TwoMeanResult = {
  mode: 'twoMean';
  mean1: number;
  sd1: number;
  n1: number;
  mean2: number;
  sd2: number;
  n2: number;
  confidence: number;
  alpha: number;
  diff: number;
  df: number;
  criticalValue: number;
  standardError: number;
  marginOfError: number;
  lower: number;
  upper: number;
  width: number;
  containsZero: boolean;
  comparison: ComparisonRow[];
  chartLevels: ComparisonRow[];
};

export type SampleSizeResult = {
  mode: 'sampleSize';
  kind: SampleSizeKind;
  confidence: number;
  alpha: number;
  zCritical: number;
  marginOfError: number; // fraction for proportion, data units for mean
  pExpected: number | null;
  sigma: number | null;
  population: number | null;
  responseRate: number; // fraction (0, 1]
  nInfiniteExact: number;
  nInfinite: number;
  nAdjustedExact: number;
  nRequired: number;
  nToInvite: number;
  fpcApplied: boolean;
  fpcFactor: number | null;
  comparison: SampleSizeComparisonRow[];
};

export type CiResult =
  | OneMeanResult
  | OneProportionResult
  | TwoMeanResult
  | SampleSizeResult;

export type CalcResponse<T> = { ok: true; value: T } | ValidationError;

// ---------------------------------------------------------------------------
// High-precision special functions (pure TypeScript, zero dependencies)
// ---------------------------------------------------------------------------

const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);

/** Standard normal PDF φ(z). */
export function standardNormalPdf(z: number): number {
  return INV_SQRT_2PI * Math.exp(-0.5 * z * z);
}

/** Standard normal CDF Φ(z) accurate to ~1e-15 across all finite z. */
export function standardNormalCdf(z: number): number {
  if (Number.isNaN(z)) return NaN;
  if (z === -Infinity) return 0;
  if (z === Infinity) return 1;
  if (z === 0) return 0.5;

  const absZ = Math.abs(z);

  if (absZ < 2.2) {
    const z2 = absZ * absZ;
    let term = absZ;
    let sum = absZ;
    for (let k = 3; k <= 201; k += 2) {
      term *= z2 / k;
      sum += term;
      if (term <= sum * 1e-16) break;
    }
    const upper = 0.5 + standardNormalPdf(absZ) * sum;
    return z >= 0 ? Math.min(1, upper) : Math.max(0, 1 - upper);
  }

  // Modified Lentz algorithm for Laplace's continued fraction of Mills ratio
  const tiny = 1e-300;
  let f = absZ;
  let c = f;
  let d = 0;

  for (let i = 1; i <= 200; i += 1) {
    const a = i;
    const b = absZ;
    d = b + a * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + a / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = c * d;
    f *= delta;
    if (Math.abs(delta - 1) < 1e-15) break;
  }

  const tail = Math.max(0, Math.min(0.5, standardNormalPdf(absZ) / f));
  return z >= 0 ? 1 - tail : tail;
}

/** Inverse standard normal CDF Φ⁻¹(p) via Acklam rational approx + Halley steps. */
export function standardNormalInvCdf(p: number): number {
  if (Number.isNaN(p) || p < 0 || p > 1) return NaN;
  if (p === 0) return -Infinity;
  if (p === 1) return Infinity;
  if (p === 0.5) return 0;

  const a1 = -3.969683028665376e1;
  const a2 = 2.209460984245205e2;
  const a3 = -2.759285104469687e2;
  const a4 = 1.38357751867269e2;
  const a5 = -3.066479806614716e1;
  const a6 = 2.506628277459239;

  const b1 = -5.447609879822406e1;
  const b2 = 1.615858368580409e2;
  const b3 = -1.556989798598866e2;
  const b4 = 6.680131188771972e1;
  const b5 = -1.328068155288572e1;

  const c1 = -7.784894002430293e-3;
  const c2 = -3.223964580411365e-1;
  const c3 = -2.400758277161838;
  const c4 = -2.549732539343734;
  const c5 = 4.374664141464968;
  const c6 = 2.938163982698783;

  const d1 = 7.784695709041462e-3;
  const d2 = 3.224671290700398e-1;
  const d3 = 2.445134137142996;
  const d4 = 3.754408661907416;

  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  let z: number;
  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    z =
      (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
      ((((d1 * q + d2) * q + d3) * q + d4) * q + 1);
  } else if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    z =
      ((((((a1 * r + a2) * r + a3) * r + a4) * r + a5) * r + a6) * q) /
      (((((b1 * r + b2) * r + b3) * r + b4) * r + b5) * r + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    z =
      -(((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
      ((((d1 * q + d2) * q + d3) * q + d4) * q + 1);
  }

  for (let i = 0; i < 2; i += 1) {
    const pdf = standardNormalPdf(z);
    if (pdf === 0) break;
    const err = standardNormalCdf(z) - p;
    const u = err / pdf;
    const denom = 1 + 0.5 * z * u;
    if (denom === 0 || !Number.isFinite(denom)) break;
    z -= u / denom;
  }

  return z;
}

const LANCZOS_G = 7;
const LANCZOS_COEFFS: readonly number[] = [
  0.9999999999998099,
  676.5203681218851,
  -1259.1392167224028,
  771.3234287776531,
  -176.6150291621406,
  12.507343278686905,
  -0.13857109526572012,
  9.984369578019572e-6,
  1.5056327351493116e-7,
];

/** Natural log of the Gamma function ln Γ(x) for x > 0 (Lanczos g=7, 9 terms). */
export function logGamma(x: number): number {
  if (!Number.isFinite(x) || x <= 0) return NaN;
  if (x < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  }
  const xm1 = x - 1;
  let sum = LANCZOS_COEFFS[0];
  for (let i = 1; i < LANCZOS_COEFFS.length; i += 1) {
    sum += LANCZOS_COEFFS[i] / (xm1 + i);
  }
  const t = xm1 + LANCZOS_G + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (xm1 + 0.5) * Math.log(t) - t + Math.log(sum);
}

/** Continued fraction evaluator for regularized incomplete beta (modified Lentz). */
function betaContinuedFraction(x: number, a: number, b: number): number {
  const maxIter = 300;
  const eps = 3e-15;
  const fpMin = 1e-300;

  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;

  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < fpMin) d = fpMin;
  d = 1 / d;
  let h = d;

  for (let m = 1; m <= maxIter; m += 1) {
    const m2 = 2 * m;
    // Even step
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpMin) d = fpMin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpMin) c = fpMin;
    d = 1 / d;
    h *= d * c;

    // Odd step
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpMin) d = fpMin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpMin) c = fpMin;
    d = 1 / d;
    const delta = d * c;
    h *= delta;

    if (Math.abs(delta - 1) <= eps) break;
  }

  return h;
}

/** Regularized incomplete beta function I_x(a, b) for 0 <= x <= 1, a > 0, b > 0. */
export function regularizedIncompleteBeta(x: number, a: number, b: number): number {
  if (Number.isNaN(x) || Number.isNaN(a) || Number.isNaN(b)) return NaN;
  if (x < 0 || x > 1 || a <= 0 || b <= 0) return NaN;
  if (x === 0) return 0;
  if (x === 1) return 1;

  const lnBt =
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x);
  const bt = lnBt < -740 ? 0 : Math.exp(lnBt);

  if (x < (a + 1) / (a + b + 2)) {
    return Math.max(0, Math.min(1, (bt * betaContinuedFraction(x, a, b)) / a));
  }
  return Math.max(0, Math.min(1, 1 - (bt * betaContinuedFraction(1 - x, b, a)) / b));
}

/** Student's t probability density function f(t; df) for df > 0. */
export function studentTPdf(t: number, df: number): number {
  if (!Number.isFinite(df) || df <= 0) return NaN;
  if (!Number.isFinite(t)) return 0;
  const lnCoeff =
    logGamma(0.5 * (df + 1)) - logGamma(0.5 * df) - 0.5 * Math.log(df * Math.PI);
  return Math.exp(lnCoeff - 0.5 * (df + 1) * Math.log1p((t * t) / df));
}

/** Student's t cumulative distribution function P(T <= t) for df > 0. */
export function studentTCdf(t: number, df: number): number {
  if (Number.isNaN(t) || Number.isNaN(df) || df <= 0) return NaN;
  if (t === -Infinity) return 0;
  if (t === Infinity) return 1;
  if (t === 0) return 0.5;
  if (df > 1e7) return standardNormalCdf(t);

  const x = df / (df + t * t);
  const ib = regularizedIncompleteBeta(x, 0.5 * df, 0.5);
  const upper = 1 - 0.5 * ib;
  return t >= 0 ? Math.max(0.5, Math.min(1, upper)) : Math.max(0, Math.min(0.5, 1 - upper));
}

/**
 * Inverse Student's t CDF (quantile function) for 0 < p < 1 and df > 0.
 * Uses closed-form expressions for df=1 and df=2, and safeguarded Newton–Raphson
 * with bisection fallback for all other degrees of freedom (~1e-12 accuracy).
 */
export function studentTInvCdf(p: number, df: number): number {
  if (Number.isNaN(p) || Number.isNaN(df) || p < 0 || p > 1 || df <= 0) return NaN;
  if (p === 0) return -Infinity;
  if (p === 1) return Infinity;
  if (p === 0.5) return 0;
  if (df === 1) return Math.tan(Math.PI * (p - 0.5));
  if (df === 2) {
    return (2 * p - 1) * Math.sqrt(1 / (2 * p * (1 - p)));
  }
  if (df > 1e7) return standardNormalInvCdf(p);

  const sign = p >= 0.5 ? 1 : -1;
  const q = p >= 0.5 ? p : 1 - p;

  const z = standardNormalInvCdf(q);
  // Hill / Cornish-Fisher seed for fast convergence when df >= 3
  let x = z;
  if (df > 2) {
    const z3 = z * z * z;
    const z5 = z3 * z * z;
    const g1 = (z3 + z) / 4;
    const g2 = (5 * z5 + 16 * z3 + 3 * z) / 96;
    x = z + g1 / df + g2 / (df * df);
  } else {
    x = Math.tan(Math.PI * (q - 0.5));
  }

  let lo = 0;
  let hi = Math.max(1, Math.abs(x) * 1.5 + 1);
  while (studentTCdf(hi, df) < q && hi < 1e12) {
    lo = hi;
    hi *= 2;
  }

  if (x <= lo || x >= hi || !Number.isFinite(x)) {
    x = 0.5 * (lo + hi);
  }

  for (let i = 0; i < 80; i += 1) {
    const cdf = studentTCdf(x, df);
    const diff = cdf - q;
    if (diff < 0) lo = x;
    else hi = x;

    if (Math.abs(diff) <= 1e-13 || hi - lo <= 1e-12 * Math.max(1, Math.abs(x))) {
      break;
    }

    const pdf = studentTPdf(x, df);
    let next = pdf > 1e-300 ? x - diff / pdf : NaN;
    if (!Number.isFinite(next) || next <= lo || next >= hi) {
      next = 0.5 * (lo + hi);
    }
    x = next;
  }

  return sign * x;
}

// ---------------------------------------------------------------------------
// Parsing and formatting helpers
// ---------------------------------------------------------------------------

/** Strictly parses a finite numeric string. */
export function parseNumericInput(
  raw: string,
): { ok: true; value: number } | { ok: false; error: 'empty' | 'invalid_number' } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'empty' };
  const normalized = trimmed.replaceAll(' ', '');
  const numericPattern = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
  if (!numericPattern.test(normalized)) {
    return { ok: false, error: 'invalid_number' };
  }
  const value = Number(normalized);
  if (!Number.isFinite(value)) {
    return { ok: false, error: 'invalid_number' };
  }
  return { ok: true, value };
}

/** Clean plain numeric representation for CSV/formulas without -0. */
export function formatPlainNumber(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return '';
  const fixed = Number(value.toFixed(maxDecimals));
  return (Object.is(fixed, -0) ? 0 : fixed).toString();
}

function validateConfidencePct(
  raw: string,
): { ok: true; confidence: number } | ValidationError {
  const parsed = parseNumericInput(raw);
  if (!parsed.ok) return { ok: false, field: 'confidence', error: parsed.error };
  if (parsed.value < MIN_CONFIDENCE_PCT || parsed.value > MAX_CONFIDENCE_PCT) {
    return { ok: false, field: 'confidence', error: 'confidence_out_of_range' };
  }
  return { ok: true, confidence: parsed.value / 100 };
}

function validatePositiveSd(
  raw: string,
  field: ValidationField,
): { ok: true; value: number } | ValidationError {
  const parsed = parseNumericInput(raw);
  if (!parsed.ok) return { ok: false, field, error: parsed.error };
  if (parsed.value <= 0 || parsed.value > MAX_SD) {
    return { ok: false, field, error: 'sd_out_of_range' };
  }
  return { ok: true, value: parsed.value };
}

function validateMean(
  raw: string,
  field: ValidationField,
): { ok: true; value: number } | ValidationError {
  const parsed = parseNumericInput(raw);
  if (!parsed.ok) return { ok: false, field, error: parsed.error };
  if (Math.abs(parsed.value) > MAX_ABS_MEAN) {
    return { ok: false, field, error: 'mean_out_of_range' };
  }
  return { ok: true, value: parsed.value };
}

function validateSampleN(
  raw: string,
  field: ValidationField,
  minN: 1 | 2,
): { ok: true; value: number } | ValidationError {
  const parsed = parseNumericInput(raw);
  if (!parsed.ok) return { ok: false, field, error: parsed.error };
  if (!Number.isInteger(parsed.value)) {
    return { ok: false, field, error: 'n_invalid_integer' };
  }
  if (parsed.value < minN) {
    return { ok: false, field, error: minN === 2 ? 'n_min_two' : 'n_min_one' };
  }
  if (parsed.value > MAX_N) {
    return { ok: false, field, error: 'n_out_of_range' };
  }
  return { ok: true, value: parsed.value };
}

function isSameConfidence(a: number, b: number): boolean {
  return Math.abs(a - b) < 1e-6;
}

// ---------------------------------------------------------------------------
// Core CI & Sample Size Calculators
// ---------------------------------------------------------------------------

function buildOneMeanLevel(
  mean: number,
  sd: number,
  n: number,
  dist: MeanDist,
  confidence: number,
  currentConfidence: number,
): ComparisonRow {
  const se = sd / Math.sqrt(n);
  const pUpper = (1 + confidence) / 2;
  const criticalValue =
    dist === 't' ? studentTInvCdf(pUpper, n - 1) : standardNormalInvCdf(pUpper);
  const marginOfError = criticalValue * se;
  const lower = mean - marginOfError;
  const upper = mean + marginOfError;
  return {
    confidence,
    criticalValue,
    marginOfError,
    lower,
    upper,
    width: upper - lower,
    isCurrent: isSameConfidence(confidence, currentConfidence),
  };
}

/** One-Sample Mean confidence interval using Student's t or normal z distribution. */
export function calculateOneMeanCI(params: {
  meanRaw: string;
  sdRaw: string;
  nRaw: string;
  dist: MeanDist;
  confidencePctRaw: string;
}): CalcResponse<OneMeanResult> {
  const confRes = validateConfidencePct(params.confidencePctRaw);
  if (!confRes.ok) return confRes;
  const meanRes = validateMean(params.meanRaw, 'mean');
  if (!meanRes.ok) return meanRes;
  const sdRes = validatePositiveSd(params.sdRaw, 'sd');
  if (!sdRes.ok) return sdRes;
  const nRes = validateSampleN(params.nRaw, 'n', params.dist === 't' ? 2 : 1);
  if (!nRes.ok) return nRes;

  const { confidence } = confRes;
  const mean = meanRes.value;
  const sd = sdRes.value;
  const n = nRes.value;
  const df = params.dist === 't' ? n - 1 : null;
  const se = sd / Math.sqrt(n);
  const current = buildOneMeanLevel(mean, sd, n, params.dist, confidence, confidence);

  const comparison: ComparisonRow[] = STANDARD_CONFIDENCE_LEVELS.map((lvl) =>
    buildOneMeanLevel(mean, sd, n, params.dist, lvl, confidence),
  );
  const chartLevels: ComparisonRow[] = CHART_CONFIDENCE_LEVELS.map((lvl) =>
    buildOneMeanLevel(mean, sd, n, params.dist, lvl, confidence),
  );

  return {
    ok: true,
    value: {
      mode: 'oneMean',
      mean,
      sd,
      n,
      dist: params.dist,
      confidence,
      alpha: 1 - confidence,
      df,
      criticalValue: current.criticalValue,
      standardError: se,
      marginOfError: current.marginOfError,
      lower: current.lower,
      upper: current.upper,
      width: current.width,
      isSmallSampleZWarning: params.dist === 'z' && n < 30,
      comparison,
      chartLevels,
    },
  };
}

function computeProportionInterval(
  x: number,
  n: number,
  method: PropMethod,
  confidence: number,
): {
  pHat: number;
  center: number;
  criticalValue: number;
  standardError: number;
  marginOfError: number;
  lower: number;
  upper: number;
  adjustedN: number | null;
  adjustedP: number | null;
} {
  const pHat = x / n;
  const z = standardNormalInvCdf((1 + confidence) / 2);
  const z2 = z * z;

  if (method === 'wilson') {
    const denom = 1 + z2 / n;
    const center = (pHat + z2 / (2 * n)) / denom;
    const halfWidth = (z / denom) * Math.sqrt((pHat * (1 - pHat)) / n + z2 / (4 * n * n));
    const lower = Math.max(0, center - halfWidth);
    const upper = Math.min(1, center + halfWidth);
    const se = Math.sqrt((pHat * (1 - pHat)) / n);
    return {
      pHat,
      center,
      criticalValue: z,
      standardError: se,
      marginOfError: halfWidth,
      lower,
      upper,
      adjustedN: null,
      adjustedP: null,
    };
  }

  if (method === 'agrestiCoull') {
    const nTilde = n + z2;
    const pTilde = (x + z2 / 2) / nTilde;
    const se = Math.sqrt((pTilde * (1 - pTilde)) / nTilde);
    const halfWidth = z * se;
    const lower = Math.max(0, pTilde - halfWidth);
    const upper = Math.min(1, pTilde + halfWidth);
    return {
      pHat,
      center: pTilde,
      criticalValue: z,
      standardError: se,
      marginOfError: halfWidth,
      lower,
      upper,
      adjustedN: nTilde,
      adjustedP: pTilde,
    };
  }

  // Wald normal approximation
  const se = Math.sqrt((pHat * (1 - pHat)) / n);
  const halfWidth = z * se;
  const lower = Math.max(0, pHat - halfWidth);
  const upper = Math.min(1, pHat + halfWidth);
  return {
    pHat,
    center: pHat,
    criticalValue: z,
    standardError: se,
    marginOfError: halfWidth,
    lower,
    upper,
    adjustedN: null,
    adjustedP: null,
  };
}

/** One-Sample Proportion CI supporting Wilson Score (default), Wald, and Agresti-Coull. */
export function calculateOneProportionCI(params: {
  successesRaw: string;
  trialsRaw: string;
  method: PropMethod;
  confidencePctRaw: string;
}): CalcResponse<OneProportionResult> {
  const confRes = validateConfidencePct(params.confidencePctRaw);
  if (!confRes.ok) return confRes;
  const trialsRes = validateSampleN(params.trialsRaw, 'trials', 1);
  if (!trialsRes.ok) return trialsRes;

  const parsedX = parseNumericInput(params.successesRaw);
  if (!parsedX.ok) return { ok: false, field: 'successes', error: parsedX.error };
  if (!Number.isInteger(parsedX.value)) {
    return { ok: false, field: 'successes', error: 'successes_invalid_integer' };
  }
  const x = parsedX.value;
  const n = trialsRes.value;
  if (x < 0 || x > n) {
    return { ok: false, field: 'successes', error: 'successes_out_of_range' };
  }

  const { confidence } = confRes;
  const current = computeProportionInterval(x, n, params.method, confidence);

  const comparison: ComparisonRow[] = STANDARD_CONFIDENCE_LEVELS.map((lvl) => {
    const row = computeProportionInterval(x, n, params.method, lvl);
    return {
      confidence: lvl,
      criticalValue: row.criticalValue,
      marginOfError: row.marginOfError,
      lower: row.lower,
      upper: row.upper,
      width: row.upper - row.lower,
      isCurrent: isSameConfidence(lvl, confidence),
    };
  });

  const chartLevels: ComparisonRow[] = CHART_CONFIDENCE_LEVELS.map((lvl) => {
    const row = computeProportionInterval(x, n, params.method, lvl);
    return {
      confidence: lvl,
      criticalValue: row.criticalValue,
      marginOfError: row.marginOfError,
      lower: row.lower,
      upper: row.upper,
      width: row.upper - row.lower,
      isCurrent: isSameConfidence(lvl, confidence),
    };
  });

  return {
    ok: true,
    value: {
      mode: 'oneProportion',
      successes: x,
      trials: n,
      method: params.method,
      confidence,
      alpha: 1 - confidence,
      pHat: current.pHat,
      center: current.center,
      criticalValue: current.criticalValue,
      standardError: current.standardError,
      marginOfError: current.marginOfError,
      lower: current.lower,
      upper: current.upper,
      width: current.upper - current.lower,
      isBoundary: x === 0 || x === n,
      isSmallCountWarning: x < 5 || n - x < 5,
      adjustedN: current.adjustedN,
      adjustedP: current.adjustedP,
      comparison,
      chartLevels,
    },
  };
}

function buildTwoMeanLevel(
  diff: number,
  se: number,
  df: number,
  confidence: number,
  currentConfidence: number,
): ComparisonRow {
  const crit = studentTInvCdf((1 + confidence) / 2, df);
  const moe = crit * se;
  const lower = diff - moe;
  const upper = diff + moe;
  return {
    confidence,
    criticalValue: crit,
    marginOfError: moe,
    lower,
    upper,
    width: upper - lower,
    isCurrent: isSameConfidence(confidence, currentConfidence),
  };
}

/** Two-Sample Mean difference CI using Welch's t and Welch–Satterthwaite degrees of freedom. */
export function calculateTwoMeanCI(params: {
  mean1Raw: string;
  sd1Raw: string;
  n1Raw: string;
  mean2Raw: string;
  sd2Raw: string;
  n2Raw: string;
  confidencePctRaw: string;
}): CalcResponse<TwoMeanResult> {
  const confRes = validateConfidencePct(params.confidencePctRaw);
  if (!confRes.ok) return confRes;
  const mean1Res = validateMean(params.mean1Raw, 'mean1');
  if (!mean1Res.ok) return mean1Res;
  const sd1Res = validatePositiveSd(params.sd1Raw, 'sd1');
  if (!sd1Res.ok) return sd1Res;
  const n1Res = validateSampleN(params.n1Raw, 'n1', 2);
  if (!n1Res.ok) return n1Res;
  const mean2Res = validateMean(params.mean2Raw, 'mean2');
  if (!mean2Res.ok) return mean2Res;
  const sd2Res = validatePositiveSd(params.sd2Raw, 'sd2');
  if (!sd2Res.ok) return sd2Res;
  const n2Res = validateSampleN(params.n2Raw, 'n2', 2);
  if (!n2Res.ok) return n2Res;

  const { confidence } = confRes;
  const mean1 = mean1Res.value;
  const sd1 = sd1Res.value;
  const n1 = n1Res.value;
  const mean2 = mean2Res.value;
  const sd2 = sd2Res.value;
  const n2 = n2Res.value;

  const diff = mean1 - mean2;
  const v1 = (sd1 * sd1) / n1;
  const v2 = (sd2 * sd2) / n2;
  const sumV = v1 + v2;
  const se = Math.sqrt(sumV);
  const denom = (v1 * v1) / (n1 - 1) + (v2 * v2) / (n2 - 1);
  const df = (sumV * sumV) / denom;

  const current = buildTwoMeanLevel(diff, se, df, confidence, confidence);
  const comparison: ComparisonRow[] = STANDARD_CONFIDENCE_LEVELS.map((lvl) =>
    buildTwoMeanLevel(diff, se, df, lvl, confidence),
  );
  const chartLevels: ComparisonRow[] = CHART_CONFIDENCE_LEVELS.map((lvl) =>
    buildTwoMeanLevel(diff, se, df, lvl, confidence),
  );

  return {
    ok: true,
    value: {
      mode: 'twoMean',
      mean1,
      sd1,
      n1,
      mean2,
      sd2,
      n2,
      confidence,
      alpha: 1 - confidence,
      diff,
      df,
      criticalValue: current.criticalValue,
      standardError: se,
      marginOfError: current.marginOfError,
      lower: current.lower,
      upper: current.upper,
      width: current.width,
      containsZero: current.lower <= 0 && current.upper >= 0,
      comparison,
      chartLevels,
    },
  };
}

function solveSampleSizeForLevel(
  variance: number,
  marginOfError: number,
  population: number | null,
  responseRate: number,
  confidence: number,
): {
  zCritical: number;
  nInfiniteExact: number;
  nInfinite: number;
  nAdjustedExact: number;
  nRequired: number;
  nToInvite: number;
} {
  const z = standardNormalInvCdf((1 + confidence) / 2);
  const nInfiniteExact = (z * z * variance) / (marginOfError * marginOfError);
  const nInfinite = Math.ceil(nInfiniteExact);
  const nAdjustedExact =
    population === null
      ? nInfiniteExact
      : nInfiniteExact / (1 + (nInfiniteExact - 1) / population);
  const nRequired = Math.max(1, Math.ceil(nAdjustedExact));
  const nToInvite = Math.ceil(nRequired / responseRate);
  return {
    zCritical: z,
    nInfiniteExact,
    nInfinite,
    nAdjustedExact,
    nRequired,
    nToInvite,
  };
}

/** Sample Size Planner with optional Finite Population Correction (FPC) and response rate inflation. */
export function calculateSampleSize(params: {
  kind: SampleSizeKind;
  confidencePctRaw: string;
  pExpectedRaw: string;
  sigmaRaw: string;
  moeRaw: string; // percent for proportion (e.g. "3" for ±3%), data units for mean
  populationRaw: string; // empty string for infinite population
  responseRatePctRaw: string; // (0, 100]
}): CalcResponse<SampleSizeResult> {
  const confRes = validateConfidencePct(params.confidencePctRaw);
  if (!confRes.ok) return confRes;

  let pExpected: number | null = null;
  let sigma: number | null = null;
  let variance: number;
  let moe: number;

  if (params.kind === 'proportion') {
    const parsedP = parseNumericInput(params.pExpectedRaw);
    if (!parsedP.ok) return { ok: false, field: 'pExpected', error: parsedP.error };
    if (parsedP.value <= 0 || parsedP.value >= 1) {
      return { ok: false, field: 'pExpected', error: 'p_out_of_range' };
    }
    pExpected = parsedP.value;
    variance = pExpected * (1 - pExpected);

    const parsedMoe = parseNumericInput(params.moeRaw);
    if (!parsedMoe.ok) return { ok: false, field: 'moe', error: parsedMoe.error };
    if (parsedMoe.value <= 0 || parsedMoe.value >= 50) {
      return { ok: false, field: 'moe', error: 'moe_prop_out_of_range' };
    }
    moe = parsedMoe.value / 100;
  } else {
    const sdRes = validatePositiveSd(params.sigmaRaw, 'sigma');
    if (!sdRes.ok) return sdRes;
    sigma = sdRes.value;
    variance = sigma * sigma;

    const parsedMoe = parseNumericInput(params.moeRaw);
    if (!parsedMoe.ok) return { ok: false, field: 'moe', error: parsedMoe.error };
    if (parsedMoe.value <= 0 || parsedMoe.value > MAX_SD) {
      return { ok: false, field: 'moe', error: 'moe_mean_out_of_range' };
    }
    moe = parsedMoe.value;
  }

  let population: number | null = null;
  const trimmedPop = params.populationRaw.trim();
  if (trimmedPop !== '') {
    const parsedPop = parseNumericInput(trimmedPop);
    if (!parsedPop.ok) {
      return { ok: false, field: 'population', error: parsedPop.error };
    }
    if (!Number.isInteger(parsedPop.value) || parsedPop.value < 2 || parsedPop.value > MAX_N) {
      return { ok: false, field: 'population', error: 'population_invalid' };
    }
    population = parsedPop.value;
  }

  const parsedResp = parseNumericInput(params.responseRatePctRaw);
  if (!parsedResp.ok) return { ok: false, field: 'responseRate', error: parsedResp.error };
  if (parsedResp.value <= 0 || parsedResp.value > 100) {
    return { ok: false, field: 'responseRate', error: 'response_rate_out_of_range' };
  }
  const responseRate = parsedResp.value / 100;

  const { confidence } = confRes;
  const current = solveSampleSizeForLevel(variance, moe, population, responseRate, confidence);
  const fpcApplied = population !== null;
  const fpcFactor =
    population !== null && current.nRequired < population
      ? Math.sqrt((population - current.nRequired) / (population - 1))
      : population !== null
        ? 0
        : null;

  const comparison: SampleSizeComparisonRow[] = STANDARD_CONFIDENCE_LEVELS.map((lvl) => {
    const row = solveSampleSizeForLevel(variance, moe, population, responseRate, lvl);
    return {
      confidence: lvl,
      zCritical: row.zCritical,
      nInfinite: row.nInfinite,
      nRequired: row.nRequired,
      nToInvite: row.nToInvite,
      isCurrent: isSameConfidence(lvl, confidence),
    };
  });

  return {
    ok: true,
    value: {
      mode: 'sampleSize',
      kind: params.kind,
      confidence,
      alpha: 1 - confidence,
      zCritical: current.zCritical,
      marginOfError: moe,
      pExpected,
      sigma,
      population,
      responseRate,
      nInfiniteExact: current.nInfiniteExact,
      nInfinite: current.nInfinite,
      nAdjustedExact: current.nAdjustedExact,
      nRequired: current.nRequired,
      nToInvite: current.nToInvite,
      fpcApplied,
      fpcFactor,
      comparison,
    },
  };
}

// ---------------------------------------------------------------------------
// SVG Geometry Builders (pure coordinates, zero DOM dependencies)
// ---------------------------------------------------------------------------

export type IntervalBarItem = {
  confidence: number;
  lower: number;
  upper: number;
  x1: number;
  x2: number;
  y: number;
  height: number;
  isCurrent: boolean;
};

export type IntervalChartTick = {
  value: number;
  svgX: number;
};

export type IntervalChartGeometry = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  axisY: number;
  xMin: number;
  xMax: number;
  estimateValue: number;
  estimateX: number;
  activeLowerX: number;
  activeUpperX: number;
  activeY: number;
  zeroLineX: number | null;
  bars: IntervalBarItem[];
  ticks: IntervalChartTick[];
};

function computeNiceStep(span: number, targetTicks = 5): number {
  if (!Number.isFinite(span) || span <= 0) return 1;
  const raw = span / targetTicks;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  if (norm < 1.5) return 1 * mag;
  if (norm < 3) return 2 * mag;
  if (norm < 7) return 5 * mag;
  return 10 * mag;
}

/** Builds SVG geometry for the nested Confidence Interval & Error Bar Diagram. */
export function buildIntervalChartGeometry(
  result: OneMeanResult | OneProportionResult | TwoMeanResult,
): IntervalChartGeometry {
  const width = 620;
  const height = 228;
  const padLeft = 48;
  const padRight = 32;
  const plotW = width - padLeft - padRight;
  const axisY = 178;

  const estimateValue =
    result.mode === 'oneMean'
      ? result.mean
      : result.mode === 'oneProportion'
        ? result.pHat
        : result.diff;

  let minVal = result.lower;
  let maxVal = result.upper;
  for (const row of result.chartLevels) {
    if (row.lower < minVal) minVal = row.lower;
    if (row.upper > maxVal) maxVal = row.upper;
  }
  if (result.mode === 'oneProportion') {
    minVal = Math.min(minVal, result.pHat);
    maxVal = Math.max(maxVal, result.pHat);
  }
  if (result.mode === 'twoMean') {
    // Include 0 line if within a reasonable distance (within 1.5x the widest span)
    const wideSpan = Math.max(1e-9, maxVal - minVal);
    if (0 >= minVal - wideSpan * 0.6 && 0 <= maxVal + wideSpan * 0.6) {
      minVal = Math.min(minVal, 0);
      maxVal = Math.max(maxVal, 0);
    }
  }

  let span = maxVal - minVal;
  if (span <= 0) {
    span = result.mode === 'oneProportion' ? 0.1 : Math.max(1, Math.abs(estimateValue) * 0.1);
    minVal -= span / 2;
    maxVal += span / 2;
  }

  const padding = span * 0.14;
  let xMin = minVal - padding;
  let xMax = maxVal + padding;
  if (result.mode === 'oneProportion') {
    xMin = Math.max(0, xMin);
    xMax = Math.min(1, xMax);
    if (xMax - xMin < 1e-6) {
      xMin = 0;
      xMax = 1;
    }
  }

  const toX = (val: number): number => padLeft + ((val - xMin) / (xMax - xMin)) * plotW;

  const rowSpacing = 28;
  const startY = 36;
  const bars: IntervalBarItem[] = result.chartLevels.map((lvl, idx) => ({
    confidence: lvl.confidence,
    lower: lvl.lower,
    upper: lvl.upper,
    x1: toX(lvl.lower),
    x2: toX(lvl.upper),
    y: startY + idx * rowSpacing,
    height: lvl.isCurrent ? 14 : 10,
    isCurrent: lvl.isCurrent,
  }));

  const step = computeNiceStep(xMax - xMin, 5);
  const firstTick = Math.ceil(xMin / step) * step;
  const ticks: IntervalChartTick[] = [];
  for (let v = firstTick; v <= xMax + step * 1e-6; v += step) {
    const cleanV = Math.abs(v) < step * 1e-9 ? 0 : v;
    if (cleanV < xMin - step * 1e-6 || cleanV > xMax + step * 1e-6) continue;
    ticks.push({ value: cleanV, svgX: toX(cleanV) });
  }

  const zeroLineX = result.mode === 'twoMean' && 0 >= xMin && 0 <= xMax ? toX(0) : null;

  return {
    width,
    height,
    padLeft,
    padRight,
    axisY,
    xMin,
    xMax,
    estimateValue,
    estimateX: toX(estimateValue),
    activeLowerX: toX(result.lower),
    activeUpperX: toX(result.upper),
    activeY: startY + bars.length * rowSpacing + 6,
    zeroLineX,
    bars,
    ticks,
  };
}

export type SampleBarItem = {
  confidence: number;
  nRequired: number;
  nToInvite: number;
  y: number;
  barWidth: number;
  inviteBarWidth: number;
  isCurrent: boolean;
};

export type SampleBarChartGeometry = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  barHeight: number;
  maxVal: number;
  bars: SampleBarItem[];
};

/** Builds horizontal SVG bar chart geometry comparing sample sizes across confidence levels. */
export function buildSampleSizeChartGeometry(result: SampleSizeResult): SampleBarChartGeometry {
  const width = 620;
  const padLeft = 64;
  const padRight = 92;
  const plotW = width - padLeft - padRight;
  const barHeight = 20;
  const gap = 16;
  const startY = 24;
  const height = startY + result.comparison.length * (barHeight + gap) + 12;

  const maxVal = Math.max(
    1,
    ...result.comparison.map((r) => (result.responseRate < 1 ? r.nToInvite : r.nRequired)),
  );

  const bars: SampleBarItem[] = result.comparison.map((r, idx) => ({
    confidence: r.confidence,
    nRequired: r.nRequired,
    nToInvite: r.nToInvite,
    y: startY + idx * (barHeight + gap),
    barWidth: Math.max(4, (r.nRequired / maxVal) * plotW),
    inviteBarWidth: Math.max(4, (r.nToInvite / maxVal) * plotW),
    isCurrent: r.isCurrent,
  }));

  return {
    width,
    height,
    padLeft,
    padRight,
    barHeight,
    maxVal,
    bars,
  };
}

// ---------------------------------------------------------------------------
// CSV Export
// ---------------------------------------------------------------------------

function csvCell(val: string | number): string {
  const s = String(val);
  if (/[",\n\r]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
  return s;
}

/** Generates a CSV comparison table across standard confidence levels. */
export function buildComparisonCsv(result: CiResult): string {
  if (result.mode === 'sampleSize') {
    const header = [
      'confidence_level',
      'z_critical',
      'n_infinite',
      'n_required',
      'n_to_invite',
    ].join(',');
    const lines: string[] = [header];
    for (const row of result.comparison) {
      lines.push(
        [
          csvCell(`${(row.confidence * 100).toFixed(1)}%`),
          csvCell(row.zCritical.toFixed(4)),
          csvCell(row.nInfinite),
          csvCell(row.nRequired),
          csvCell(row.nToInvite),
        ].join(','),
      );
    }
    return lines.join('\n');
  }

  const critHeader =
    result.mode === 'oneMean' && result.dist === 't'
      ? 't_critical'
      : result.mode === 'twoMean'
        ? 't_critical'
        : 'z_critical';
  const header = [
    'confidence_level',
    critHeader,
    'margin_of_error',
    'lower_bound',
    'upper_bound',
    'width',
  ].join(',');
  const lines: string[] = [header];
  for (const row of result.comparison) {
    lines.push(
      [
        csvCell(`${(row.confidence * 100).toFixed(1)}%`),
        csvCell(row.criticalValue.toFixed(4)),
        csvCell(row.marginOfError.toFixed(6)),
        csvCell(row.lower.toFixed(6)),
        csvCell(row.upper.toFixed(6)),
        csvCell(row.width.toFixed(6)),
      ].join(','),
    );
  }
  return lines.join('\n');
}
