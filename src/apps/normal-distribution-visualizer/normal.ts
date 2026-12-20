export type CalcMode = 'probability' | 'quantile';
export type ProbRegion = 'left' | 'right' | 'between' | 'outside';
export type InvRegion = 'left' | 'right' | 'center' | 'twoTailed';

export type ValidationField = 'mean' | 'sd' | 'x' | 'a' | 'b' | 'probability';

export type ValidationErrorCode =
  | 'empty'
  | 'invalid_number'
  | 'mean_out_of_range'
  | 'sd_out_of_range'
  | 'x_out_of_range'
  | 'bounds_order'
  | 'prob_out_of_range';

export type ValidationError = {
  ok: false;
  field: ValidationField;
  error: ValidationErrorCode;
};

export type NormalInterval = {
  fromZ: number;
  toZ: number;
};

export type NormalMarkerInfo = {
  x: number;
  z: number;
  pdf: number;
};

export type NormalResult = {
  mode: CalcMode;
  region: ProbRegion | InvRegion;
  mean: number;
  sd: number;
  probability: number;
  complementProbability: number;
  x1: number;
  x2: number | null;
  z1: number;
  z2: number | null;
  percentile: number | null;
  shadedIntervals: NormalInterval[];
  markerZs: number[];
  markersInfo: NormalMarkerInfo[];
  isSymmetric: boolean;
};

export type NormalCalculationResult =
  | { ok: true; value: NormalResult }
  | ValidationError;

export type PresetId =
  | 'standardNormal'
  | 'iqScores'
  | 'rule68'
  | 'rule95'
  | 'rule997'
  | 'confidence95';

export type NormalPreset = {
  id: PresetId;
  labelKey: string;
  mode: CalcMode;
  region: ProbRegion | InvRegion;
  mean?: number;
  sd?: number;
  x?: number;
  a?: number;
  b?: number;
  sigmaSpan?: number;
  probability?: number;
};

export const DEFAULT_MODE: CalcMode = 'probability';
export const DEFAULT_PROB_REGION: ProbRegion = 'between';
export const DEFAULT_INV_REGION: InvRegion = 'center';
export const DEFAULT_MEAN = 100;
export const DEFAULT_SD = 15;
export const DEFAULT_X = 115;
export const DEFAULT_A = 85;
export const DEFAULT_B = 115;
export const DEFAULT_PROBABILITY = 0.95;

export const MIN_MEAN = -1_000_000;
export const MAX_MEAN = 1_000_000;
export const MIN_SD = 1e-6;
export const MAX_SD = 1_000_000;
export const MAX_X_ABS = 1_000_000_000;
export const MIN_PROB = 1e-9;
export const MAX_PROB = 1 - 1e-9;

export const NORMAL_PRESETS: readonly NormalPreset[] = [
  {
    id: 'standardNormal',
    labelKey: 'presetStandardNormal',
    mode: 'probability',
    region: 'between',
    mean: 0,
    sd: 1,
    a: -1,
    b: 1,
  },
  {
    id: 'iqScores',
    labelKey: 'presetIqScores',
    mode: 'probability',
    region: 'between',
    mean: 100,
    sd: 15,
    a: 85,
    b: 115,
  },
  {
    id: 'rule68',
    labelKey: 'presetRule68',
    mode: 'probability',
    region: 'between',
    sigmaSpan: 1,
  },
  {
    id: 'rule95',
    labelKey: 'presetRule95',
    mode: 'probability',
    region: 'between',
    sigmaSpan: 2,
  },
  {
    id: 'rule997',
    labelKey: 'presetRule997',
    mode: 'probability',
    region: 'between',
    sigmaSpan: 3,
  },
  {
    id: 'confidence95',
    labelKey: 'presetConfidence95',
    mode: 'quantile',
    region: 'center',
    mean: 0,
    sd: 1,
    probability: 0.95,
  },
];

const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);

/** Standard normal probability density function φ(z). */
export function standardNormalPdf(z: number): number {
  return INV_SQRT_2PI * Math.exp(-0.5 * z * z);
}

/** Normal probability density function f(x; μ, σ). */
export function normalPdf(x: number, mean = 0, sd = 1): number {
  if (!Number.isFinite(x) || !Number.isFinite(mean) || !Number.isFinite(sd) || sd <= 0) {
    return NaN;
  }
  const z = (x - mean) / sd;
  return standardNormalPdf(z) / sd;
}

/**
 * Standard normal CDF Φ(z) to near IEEE-754 double precision (~1e-15).
 * Uses Marsaglia's positive-term Taylor series for |z| < 2.2 and Laplace's
 * continued fraction for the Mills ratio (modified Lentz) for |z| >= 2.2.
 */
export function standardNormalCdf(z: number): number {
  if (Number.isNaN(z)) return NaN;
  if (z === -Infinity) return 0;
  if (z === Infinity) return 1;
  if (z === 0) return 0.5;

  const absZ = Math.abs(z);

  if (absZ < 2.2) {
    // Φ(z) = 0.5 + φ(z) * (z + z^3/3 + z^5/(3*5) + ...)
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

  // Upper tail Q(absZ) = φ(absZ) * 1 / (absZ + 1 / (absZ + 2 / (absZ + 3 / ...)))
  // Modified Lentz's algorithm for continued fraction b0 + a1/(b1 + a2/(b2 + ...))
  const tiny = 1e-300;
  let f = absZ;
  if (f === 0) f = tiny;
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

  const tail = standardNormalPdf(absZ) / f;
  const clampedTail = Math.max(0, Math.min(0.5, tail));
  return z >= 0 ? 1 - clampedTail : clampedTail;
}

/** Normal cumulative distribution function P(X <= x) for N(μ, σ²). */
export function normalCdf(x: number, mean = 0, sd = 1): number {
  if (!Number.isFinite(x) && x !== Infinity && x !== -Infinity) return NaN;
  if (!Number.isFinite(mean) || !Number.isFinite(sd) || sd <= 0) return NaN;
  return standardNormalCdf((x - mean) / sd);
}

/** Complementary error function erfc(x) = 2 * Φ(-x * √2) for x >= 0. */
export function erfc(x: number): number {
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity) return 0;
  if (x === -Infinity) return 2;
  if (x >= 0) return 2 * standardNormalCdf(-x * Math.SQRT2);
  return 2 - 2 * standardNormalCdf(x * Math.SQRT2);
}

/** Error function erf(x) = 1 - erfc(x). */
export function erf(x: number): number {
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity) return 1;
  if (x === -Infinity) return -1;
  return 2 * standardNormalCdf(x * Math.SQRT2) - 1;
}

/**
 * Peter John Acklam's inverse standard normal CDF Φ⁻¹(p), refined with two
 * Halley steps against standardNormalCdf/standardNormalPdf for ~1e-15 precision.
 */
export function standardNormalInvCdf(p: number): number {
  if (Number.isNaN(p) || p < 0 || p > 1) return NaN;
  if (p === 0) return -Infinity;
  if (p === 1) return Infinity;
  if (p === 0.5) return 0;

  // Coefficients for rational approximations.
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

  // Two Halley refinement steps for full double precision.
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

/** Inverse CDF (quantile function) for N(μ, σ²). */
export function normalInvCdf(p: number, mean = 0, sd = 1): number {
  if (!Number.isFinite(mean) || !Number.isFinite(sd) || sd <= 0) return NaN;
  const z = standardNormalInvCdf(p);
  if (!Number.isFinite(z)) return z;
  return mean + z * sd;
}

/** Parses a trimmed numeric string strictly without allowing empty/garbage values. */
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

/** Formats a floating-point number cleanly for editable inputs and CSV output. */
export function formatPlainNumber(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return '';
  const rounded = Object.is(Number(value.toFixed(maxDecimals)), -0)
    ? 0
    : Number(value.toFixed(maxDecimals));
  return rounded.toString();
}

function validateDistribution(
  meanRaw: string,
  sdRaw: string,
): { ok: true; mean: number; sd: number } | ValidationError {
  const parsedMean = parseNumericInput(meanRaw);
  if (!parsedMean.ok) {
    return { ok: false, field: 'mean', error: parsedMean.error };
  }
  if (parsedMean.value < MIN_MEAN || parsedMean.value > MAX_MEAN) {
    return { ok: false, field: 'mean', error: 'mean_out_of_range' };
  }

  const parsedSd = parseNumericInput(sdRaw);
  if (!parsedSd.ok) {
    return { ok: false, field: 'sd', error: parsedSd.error };
  }
  if (parsedSd.value < MIN_SD || parsedSd.value > MAX_SD) {
    return { ok: false, field: 'sd', error: 'sd_out_of_range' };
  }

  return { ok: true, mean: parsedMean.value, sd: parsedSd.value };
}

/** Validates inputs and computes probability or quantile results for N(μ, σ²). */
export function calculateNormal(params: {
  mode: CalcMode;
  probRegion: ProbRegion;
  invRegion: InvRegion;
  meanRaw: string;
  sdRaw: string;
  xRaw: string;
  aRaw: string;
  bRaw: string;
  probRaw: string;
}): NormalCalculationResult {
  const dist = validateDistribution(params.meanRaw, params.sdRaw);
  if (!dist.ok) return dist;

  const { mean, sd } = dist;

  if (params.mode === 'probability') {
    const region = params.probRegion;

    if (region === 'left' || region === 'right') {
      const parsedX = parseNumericInput(params.xRaw);
      if (!parsedX.ok) {
        return { ok: false, field: 'x', error: parsedX.error };
      }
      if (Math.abs(parsedX.value) > MAX_X_ABS) {
        return { ok: false, field: 'x', error: 'x_out_of_range' };
      }
      const x1 = parsedX.value;
      const z1 = (x1 - mean) / sd;
      const cdf = standardNormalCdf(z1);
      const probability = region === 'left' ? cdf : 1 - cdf;

      return {
        ok: true,
        value: {
          mode: 'probability',
          region,
          mean,
          sd,
          probability,
          complementProbability: 1 - probability,
          x1,
          x2: null,
          z1,
          z2: null,
          percentile: cdf,
          shadedIntervals:
            region === 'left'
              ? [{ fromZ: -Infinity, toZ: z1 }]
              : [{ fromZ: z1, toZ: Infinity }],
          markerZs: [z1],
          markersInfo: [{ x: x1, z: z1, pdf: normalPdf(x1, mean, sd) }],
          isSymmetric: false,
        },
      };
    }

    // Between or outside
    const parsedA = parseNumericInput(params.aRaw);
    if (!parsedA.ok) {
      return { ok: false, field: 'a', error: parsedA.error };
    }
    if (Math.abs(parsedA.value) > MAX_X_ABS) {
      return { ok: false, field: 'a', error: 'x_out_of_range' };
    }

    const parsedB = parseNumericInput(params.bRaw);
    if (!parsedB.ok) {
      return { ok: false, field: 'b', error: parsedB.error };
    }
    if (Math.abs(parsedB.value) > MAX_X_ABS) {
      return { ok: false, field: 'b', error: 'x_out_of_range' };
    }

    if (parsedA.value > parsedB.value) {
      return { ok: false, field: 'b', error: 'bounds_order' };
    }

    const x1 = parsedA.value;
    const x2 = parsedB.value;
    const z1 = (x1 - mean) / sd;
    const z2 = (x2 - mean) / sd;
    const betweenProb = Math.max(0, Math.min(1, standardNormalCdf(z2) - standardNormalCdf(z1)));
    const probability = region === 'between' ? betweenProb : Math.max(0, 1 - betweenProb);
    const isSymmetric = Math.abs(z1 + z2) < 1e-6;

    return {
      ok: true,
      value: {
        mode: 'probability',
        region,
        mean,
        sd,
        probability,
        complementProbability: 1 - probability,
        x1,
        x2,
        z1,
        z2,
        percentile: null,
        shadedIntervals:
          region === 'between'
            ? [{ fromZ: z1, toZ: z2 }]
            : [
                { fromZ: -Infinity, toZ: z1 },
                { fromZ: z2, toZ: Infinity },
              ],
        markerZs: [z1, z2],
        markersInfo: [
          { x: x1, z: z1, pdf: normalPdf(x1, mean, sd) },
          { x: x2, z: z2, pdf: normalPdf(x2, mean, sd) },
        ],
        isSymmetric,
      },
    };
  }

  // Quantile (Inverse CDF) mode
  const parsedP = parseNumericInput(params.probRaw);
  if (!parsedP.ok) {
    return { ok: false, field: 'probability', error: parsedP.error };
  }
  const p = parsedP.value;
  if (p < MIN_PROB || p > MAX_PROB) {
    return { ok: false, field: 'probability', error: 'prob_out_of_range' };
  }

  const region = params.invRegion;

  if (region === 'left' || region === 'right') {
    const cdf = region === 'left' ? p : 1 - p;
    const z1 = standardNormalInvCdf(cdf);
    const x1 = mean + z1 * sd;
    return {
      ok: true,
      value: {
        mode: 'quantile',
        region,
        mean,
        sd,
        probability: p,
        complementProbability: 1 - p,
        x1,
        x2: null,
        z1,
        z2: null,
        percentile: cdf,
        shadedIntervals:
          region === 'left'
            ? [{ fromZ: -Infinity, toZ: z1 }]
            : [{ fromZ: z1, toZ: Infinity }],
        markerZs: [z1],
        markersInfo: [{ x: x1, z: z1, pdf: normalPdf(x1, mean, sd) }],
        isSymmetric: false,
      },
    };
  }

  // Center or two-tailed critical
  const upperCdf = region === 'center' ? (1 + p) / 2 : 1 - p / 2;
  const z2 = standardNormalInvCdf(upperCdf);
  const z1 = -z2;
  const x1 = mean + z1 * sd;
  const x2 = mean + z2 * sd;

  return {
    ok: true,
    value: {
      mode: 'quantile',
      region,
      mean,
      sd,
      probability: p,
      complementProbability: 1 - p,
      x1,
      x2,
      z1,
      z2,
      percentile: null,
      shadedIntervals:
        region === 'center'
          ? [{ fromZ: z1, toZ: z2 }]
          : [
              { fromZ: -Infinity, toZ: z1 },
              { fromZ: z2, toZ: Infinity },
            ],
      markerZs: [z1, z2],
      markersInfo: [
        { x: x1, z: z1, pdf: normalPdf(x1, mean, sd) },
        { x: x2, z: z2, pdf: normalPdf(x2, mean, sd) },
      ],
      isSymmetric: true,
    },
  };
}

export type EmpiricalRuleRow = {
  sigma: number;
  lower: number;
  upper: number;
  insideProb: number;
  outsideProb: number;
};

/** Returns the 68-95-99.7 empirical rule table rows for the given μ and σ. */
export function buildEmpiricalRuleRows(mean: number, sd: number): EmpiricalRuleRow[] {
  return [1, 2, 3].map((sigma) => {
    const insideProb = standardNormalCdf(sigma) - standardNormalCdf(-sigma);
    return {
      sigma,
      lower: mean - sigma * sd,
      upper: mean + sigma * sd,
      insideProb,
      outsideProb: Math.max(0, 1 - insideProb),
    };
  });
}

export type CurveTick = {
  z: number;
  svgX: number;
  xValue: number;
  isMean: boolean;
};

export type CurveMarker = {
  z: number;
  svgX: number;
  topSvgY: number;
  xValue: number;
  labelSvgX: number;
  labelSvgY: number;
};

export type CurveGeometry = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  baselineY: number;
  zMin: number;
  zMax: number;
  curvePath: string;
  shadedPaths: string[];
  ticks: CurveTick[];
  markers: CurveMarker[];
};

/** Builds responsive SVG path and axis geometry for a normal bell curve. */
export function buildCurveGeometry(
  result: NormalResult,
  options?: {
    width?: number;
    height?: number;
    samples?: number;
  },
): CurveGeometry {
  const width = options?.width ?? 640;
  const height = options?.height ?? 300;
  const samples = options?.samples ?? 180;
  const padLeft = 28;
  const padRight = 28;
  const padTop = 34;
  const padBottom = 56;

  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const baselineY = padTop + plotH;

  let maxAbsMarker = 3.5;
  for (const z of result.markerZs) {
    if (Number.isFinite(z)) {
      maxAbsMarker = Math.max(maxAbsMarker, Math.min(5, Math.abs(z) + 0.5));
    }
  }
  const zMax = Math.max(4, Math.ceil(maxAbsMarker * 2) / 2);
  const zMin = -zMax;
  const zSpan = zMax - zMin;
  const peakPdf = standardNormalPdf(0);

  const toSvgX = (z: number): number => padLeft + ((z - zMin) / zSpan) * plotW;
  const toSvgY = (pdfStd: number): number => baselineY - (pdfStd / peakPdf) * (plotH * 0.92);

  // Main bell curve stroke path
  const curveParts: string[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const z = zMin + (zSpan * i) / samples;
    const x = toSvgX(z);
    const y = toSvgY(standardNormalPdf(z));
    curveParts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  const curvePath = curveParts.join(' ');

  // Shaded area closed paths
  const shadedPaths: string[] = [];
  for (const interval of result.shadedIntervals) {
    const lo = Math.max(zMin, interval.fromZ);
    const hi = Math.min(zMax, interval.toZ);
    if (hi <= lo) continue;
    const steps = Math.max(12, Math.ceil(((hi - lo) / zSpan) * samples));
    const parts: string[] = [`M ${toSvgX(lo).toFixed(2)} ${baselineY.toFixed(2)}`];
    for (let i = 0; i <= steps; i += 1) {
      const z = lo + ((hi - lo) * i) / steps;
      parts.push(`L ${toSvgX(z).toFixed(2)} ${toSvgY(standardNormalPdf(z)).toFixed(2)}`);
    }
    parts.push(`L ${toSvgX(hi).toFixed(2)} ${baselineY.toFixed(2)}`);
    parts.push('Z');
    shadedPaths.push(parts.join(' '));
  }

  // Integer sigma ticks (-3..+3)
  const ticks: CurveTick[] = [];
  for (let z = -3; z <= 3; z += 1) {
    ticks.push({
      z,
      svgX: toSvgX(z),
      xValue: result.mean + z * result.sd,
      isMean: z === 0,
    });
  }

  // Boundary markers with gentle horizontal label separation when close
  const rawMarkers: CurveMarker[] = result.markerZs
    .filter((z) => Number.isFinite(z))
    .map((z) => {
      const clampedZ = Math.max(zMin, Math.min(zMax, z));
      const svgX = toSvgX(clampedZ);
      const topSvgY = toSvgY(standardNormalPdf(clampedZ));
      return {
        z,
        svgX,
        topSvgY,
        xValue: result.mean + z * result.sd,
        labelSvgX: Math.max(padLeft + 26, Math.min(width - padRight - 26, svgX)),
        labelSvgY: Math.max(16, Math.min(baselineY - 12, topSvgY - 10)),
      };
    });

  if (rawMarkers.length === 2 && Math.abs(rawMarkers[1].labelSvgX - rawMarkers[0].labelSvgX) < 62) {
    const mid = (rawMarkers[0].svgX + rawMarkers[1].svgX) / 2;
    rawMarkers[0].labelSvgX = Math.max(padLeft + 28, mid - 34);
    rawMarkers[1].labelSvgX = Math.min(width - padRight - 28, mid + 34);
    rawMarkers[1].labelSvgY = Math.max(16, rawMarkers[0].labelSvgY - 14);
  }

  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    baselineY,
    zMin,
    zMax,
    curvePath,
    shadedPaths,
    ticks,
    markers: rawMarkers,
  };
}

/** Generates CSV points (x, z, pdf, cdf) across μ ± 4σ. */
export function buildCurveCsv(mean: number, sd: number, samples = 160): string {
  const safeSamples = Math.max(20, Math.min(1000, Math.round(samples)));
  const rows: string[] = ['x,z,pdf,cdf'];
  for (let i = 0; i <= safeSamples; i += 1) {
    const z = -4 + (8 * i) / safeSamples;
    const x = mean + z * sd;
    const pdf = normalPdf(x, mean, sd);
    const cdf = standardNormalCdf(z);
    rows.push(
      `${x.toFixed(6)},${z.toFixed(4)},${pdf.toExponential(6)},${cdf.toFixed(8)}`,
    );
  }
  return rows.join('\n');
}
