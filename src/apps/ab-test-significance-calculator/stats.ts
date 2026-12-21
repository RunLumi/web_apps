export const MAX_VISITORS = 100_000_000;
export const MAX_DAILY_VISITORS = 50_000_000;
export const MIN_VARIANTS = 2;
export const MAX_VARIANTS = 6;

export type TailMode = 'two-sided' | 'one-sided';
export type MdeMode = 'relative' | 'absolute';
export type ConfidenceOption = 0.9 | 0.95 | 0.99;
export type PowerOption = 0.8 | 0.85 | 0.9 | 0.95;
export type SrmSeverity = 'ok' | 'warning' | 'critical';
export type TestOutcome = 'winner_b' | 'winner_a' | 'inconclusive';

export type PresetId =
  | 'clearWinner'
  | 'inconclusiveHero'
  | 'srmTrafficBug'
  | 'subtlePricing';

export type ZTestInput = {
  controlVisitors: number;
  controlConversions: number;
  variantVisitors: number;
  variantConversions: number;
  confidenceLevel: number;
  tails: TailMode;
  expectedVariantShare?: number;
};

export type ConfidenceInterval = {
  point: number;
  lower: number;
  upper: number;
  margin: number;
};

export type SrmResult = {
  expectedControlShare: number;
  expectedVariantShare: number;
  actualControlShare: number;
  actualVariantShare: number;
  expectedControlVisitors: number;
  expectedVariantVisitors: number;
  chiSquared: number;
  pValue: number;
  isMismatch: boolean;
  severity: SrmSeverity;
};

export type BayesianResult = {
  probBBeatsA: number;
  probABeatsB: number;
  expectedLossB: number;
  expectedLossA: number;
  alphaA: number;
  betaA: number;
  alphaB: number;
  betaB: number;
  posteriorMeanA: number;
  posteriorMeanB: number;
  posteriorSdA: number;
  posteriorSdB: number;
};

export type ZTestResult = {
  controlVisitors: number;
  controlConversions: number;
  variantVisitors: number;
  variantConversions: number;
  confidenceLevel: number;
  alpha: number;
  tails: TailMode;
  rateA: number;
  rateB: number;
  seA: number;
  seB: number;
  absoluteLift: number;
  relativeLift: number | null;
  pooledRate: number;
  sePooled: number;
  seUnpooled: number;
  zScore: number;
  zCritical: number;
  pValue: number;
  isSignificant: boolean;
  outcome: TestOutcome;
  achievedPower: number;
  wilsonA: ConfidenceInterval;
  wilsonB: ConfidenceInterval;
  diffInterval: ConfidenceInterval;
  relativeLiftInterval: { lower: number; upper: number } | null;
  srm: SrmResult;
  bayesian: BayesianResult;
  criticalUpperRateB: number;
  criticalLowerRateB: number | null;
};

export type SampleSizeInput = {
  baselineRate: number;
  mdeMode: MdeMode;
  mdeValue: number;
  confidenceLevel: number;
  power: number;
  tails: TailMode;
  variantShare: number;
  dailyVisitors: number;
  variantsCount: number;
  bonferroni: boolean;
};

export type SampleSizeResult = {
  baselineRate: number;
  targetRate: number;
  absoluteMde: number;
  relativeMde: number;
  confidenceLevel: number;
  alpha: number;
  alphaAdjusted: number;
  power: number;
  tails: TailMode;
  zAlpha: number;
  zBeta: number;
  variantShare: number;
  variantsCount: number;
  bonferroniApplied: boolean;
  controlVisitors: number;
  visitorsPerVariant: number;
  totalSampleSize: number;
  dailyVisitors: number;
  estimatedDaysExact: number;
  estimatedDays: number;
  estimatedWeeks: number;
  recommendedDaysFullWeeks: number;
};

export type ZTestPreset = {
  id: PresetId;
  controlVisitors: number;
  controlConversions: number;
  variantVisitors: number;
  variantConversions: number;
  confidenceLevel: ConfidenceOption;
  tails: TailMode;
  expectedVariantShare: number;
};

export const PRESETS: readonly ZTestPreset[] = [
  {
    id: 'clearWinner',
    controlVisitors: 12400,
    controlConversions: 496,
    variantVisitors: 12480,
    variantConversions: 612,
    confidenceLevel: 0.95,
    tails: 'two-sided',
    expectedVariantShare: 0.5,
  },
  {
    id: 'inconclusiveHero',
    controlVisitors: 3200,
    controlConversions: 112,
    variantVisitors: 3180,
    variantConversions: 121,
    confidenceLevel: 0.95,
    tails: 'two-sided',
    expectedVariantShare: 0.5,
  },
  {
    id: 'srmTrafficBug',
    controlVisitors: 10850,
    controlConversions: 434,
    variantVisitors: 9150,
    variantConversions: 403,
    confidenceLevel: 0.95,
    tails: 'two-sided',
    expectedVariantShare: 0.5,
  },
  {
    id: 'subtlePricing',
    controlVisitors: 28000,
    controlConversions: 840,
    variantVisitors: 28120,
    variantConversions: 914,
    confidenceLevel: 0.95,
    tails: 'two-sided',
    expectedVariantShare: 0.5,
  },
];

export const DEFAULT_ZTEST_INPUT: ZTestInput = {
  controlVisitors: 12400,
  controlConversions: 496,
  variantVisitors: 12480,
  variantConversions: 612,
  confidenceLevel: 0.95,
  tails: 'two-sided',
  expectedVariantShare: 0.5,
};

export const DEFAULT_PLANNER_INPUT: SampleSizeInput = {
  baselineRate: 0.04,
  mdeMode: 'relative',
  mdeValue: 0.15,
  confidenceLevel: 0.95,
  power: 0.8,
  tails: 'two-sided',
  variantShare: 0.5,
  dailyVisitors: 2500,
  variantsCount: 2,
  bonferroni: false,
};

const SQRT_PI = Math.sqrt(Math.PI);
const SQRT_2PI = Math.sqrt(2 * Math.PI);
const LANCZOS_G = 7;
const LANCZOS_COEFFS = [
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

/**
 * Natural logarithm of the Gamma function via Lanczos approximation (g = 7, n = 9).
 */
export function logGamma(z: number): number {
  if (!Number.isFinite(z) || z <= 0) {
    return Number.NaN;
  }
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const shifted = z - 1;
  let x = LANCZOS_COEFFS[0];
  for (let i = 1; i < LANCZOS_COEFFS.length; i += 1) {
    x += LANCZOS_COEFFS[i] / (shifted + i);
  }
  const t = shifted + LANCZOS_G + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (shifted + 0.5) * Math.log(t) - t + Math.log(x);
}

/**
 * High-precision error function erf(x).
 * Uses Taylor series for |x| < 2.2 and Laplace continued fraction for erfc(|x|) above.
 */
export function erf(x: number): number {
  if (Number.isNaN(x)) return Number.NaN;
  if (x === 0) return 0;
  if (!Number.isFinite(x)) return x > 0 ? 1 : -1;

  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);

  if (ax < 2.2) {
    // Power series: erf(x) = (2 / sqrt(pi)) * sum_{n=0}^inf (-1)^n x^(2n+1) / (n! * (2n+1))
    let term = ax;
    let sum = term;
    const x2 = ax * ax;
    for (let n = 1; n < 100; n += 1) {
      term *= -x2 / n;
      const contrib = term / (2 * n + 1);
      sum += contrib;
      if (Math.abs(contrib) < 1e-16 * Math.abs(sum)) break;
    }
    return sign * Math.min(1, (2 / SQRT_PI) * sum);
  }

  return sign * (1 - erfcPositive(ax));
}

function erfcPositive(x: number): number {
  if (x > 27) return 0;
  // Continued fraction for erfc(x): (exp(-x^2) / sqrt(pi)) * 1 / (x + 0.5 / (x + 1 / (x + 1.5 / ...)))
  let f = 1e-30;
  let c = f;
  let d = 0;

  for (let i = 0; i < 200; i += 1) {
    const a = i === 0 ? 1 : i * 0.5;
    const b = i === 0 ? x : x;
    d = b + a * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = b + a / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const delta = c * d;
    f *= delta;
    if (Math.abs(delta - 1) < 1e-15) break;
  }

  return (Math.exp(-x * x) / SQRT_PI) * f;
}

/**
 * Complementary error function erfc(x) = 1 - erf(x), accurate in the upper tail.
 */
export function erfc(x: number): number {
  if (Number.isNaN(x)) return Number.NaN;
  if (x === 0) return 1;
  if (!Number.isFinite(x)) return x > 0 ? 0 : 2;
  if (x < 0) return 1 + erf(-x);
  if (x < 2.2) return 1 - erf(x);
  return erfcPositive(x);
}

/**
 * Standard normal probability density function phi(z).
 */
export function normalPdf(z: number): number {
  if (!Number.isFinite(z)) return 0;
  return Math.exp(-0.5 * z * z) / SQRT_2PI;
}

/**
 * Standard normal cumulative distribution function Phi(z).
 * Uses erfc in the lower tail to preserve precision for very negative z.
 */
export function normalCdf(z: number): number {
  if (Number.isNaN(z)) return Number.NaN;
  if (z === Infinity) return 1;
  if (z === -Infinity) return 0;
  if (z < 0) {
    return 0.5 * erfc(-z / Math.SQRT2);
  }
  return 1 - 0.5 * erfc(z / Math.SQRT2);
}

/**
 * Inverse standard normal CDF (quantile function) using Peter Acklam's rational
 * approximation refined with one Halley iteration to near machine precision.
 */
export function normalInv(p: number): number {
  if (!Number.isFinite(p) || p <= 0 || p >= 1) {
    throw new RangeError('Probability p must be strictly between 0 and 1.');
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
  let x: number;

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    x =
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    x =
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    x =
      -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }

  // One Halley refinement step for near double-precision accuracy
  const e = normalCdf(x) - p;
  const pdf = normalPdf(x);
  if (pdf > 0) {
    const u = e / pdf;
    x -= u / (1 + 0.5 * x * u);
  }
  return x;
}

function betaContinuedFraction(x: number, a: number, b: number): number {
  const maxIter = 300;
  const eps = 3e-15;
  const fpMin = 1e-30;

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
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpMin) d = fpMin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpMin) c = fpMin;
    d = 1 / d;
    h *= d * c;

    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpMin) d = fpMin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpMin) c = fpMin;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < eps) break;
  }

  return h;
}

/**
 * Regularized incomplete beta function I_x(a, b), i.e., Beta(a, b) CDF at x.
 */
export function regularizedBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const logBt =
    logGamma(a + b) -
    logGamma(a) -
    logGamma(b) +
    a * Math.log(x) +
    b * Math.log(1 - x);
  const bt = Math.exp(logBt);

  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betaContinuedFraction(x, a, b)) / a;
  }
  return 1 - (bt * betaContinuedFraction(1 - x, b, a)) / b;
}

function betaPdf(x: number, a: number, b: number): number {
  if (x <= 0 || x >= 1) return 0;
  const logVal =
    logGamma(a + b) -
    logGamma(a) -
    logGamma(b) +
    (a - 1) * Math.log(x) +
    (b - 1) * Math.log(1 - x);
  return Math.exp(logVal);
}

/**
 * Wilson Score confidence interval for a binomial proportion.
 */
export function wilsonInterval(
  successes: number,
  trials: number,
  confidenceLevel = 0.95,
): ConfidenceInterval {
  if (!Number.isFinite(trials) || trials <= 0) {
    throw new RangeError('Trials must be a positive number.');
  }
  if (!Number.isFinite(successes) || successes < 0 || successes > trials) {
    throw new RangeError('Successes must be between 0 and trials.');
  }
  if (!Number.isFinite(confidenceLevel) || confidenceLevel <= 0 || confidenceLevel >= 1) {
    throw new RangeError('Confidence level must be between 0 and 1.');
  }

  const z = normalInv(0.5 + confidenceLevel / 2);
  const z2 = z * z;
  const p = successes / trials;
  const denom = 1 + z2 / trials;
  const center = (p + z2 / (2 * trials)) / denom;
  const margin =
    (z / denom) * Math.sqrt((p * (1 - p)) / trials + z2 / (4 * trials * trials));

  return {
    point: p,
    lower: Math.max(0, center - margin),
    upper: Math.min(1, center + margin),
    margin,
  };
}

/**
 * Sample Ratio Mismatch (SRM) chi-squared goodness-of-fit test (df = 1).
 * Flags broken randomization splits when p < 0.001 (critical) or p < 0.01 (warning).
 */
export function srmChiSquared(
  controlVisitors: number,
  variantVisitors: number,
  expectedVariantShare = 0.5,
): SrmResult {
  if (
    !Number.isFinite(controlVisitors) ||
    !Number.isFinite(variantVisitors) ||
    controlVisitors < 0 ||
    variantVisitors < 0 ||
    controlVisitors + variantVisitors <= 0
  ) {
    throw new RangeError('Visitor counts must be non-negative with a positive total.');
  }
  if (
    !Number.isFinite(expectedVariantShare) ||
    expectedVariantShare <= 0 ||
    expectedVariantShare >= 1
  ) {
    throw new RangeError('Expected variant share must be strictly between 0 and 1.');
  }

  const total = controlVisitors + variantVisitors;
  const expectedControlShare = 1 - expectedVariantShare;
  const expectedControlVisitors = total * expectedControlShare;
  const expectedVariantVisitors = total * expectedVariantShare;

  const chiSquared =
    (controlVisitors - expectedControlVisitors) ** 2 / expectedControlVisitors +
    (variantVisitors - expectedVariantVisitors) ** 2 / expectedVariantVisitors;

  // For chi-squared with 1 degree of freedom, P(X >= x) = erfc(sqrt(x / 2))
  const pValue = erfc(Math.sqrt(Math.max(0, chiSquared) / 2));
  const severity: SrmSeverity =
    pValue < 0.001 ? 'critical' : pValue < 0.01 ? 'warning' : 'ok';

  return {
    expectedControlShare,
    expectedVariantShare,
    actualControlShare: controlVisitors / total,
    actualVariantShare: variantVisitors / total,
    expectedControlVisitors,
    expectedVariantVisitors,
    chiSquared,
    pValue,
    isMismatch: pValue < 0.001,
    severity,
  };
}

/**
 * Bayesian A/B test posterior comparison using a uniform Beta(1, 1) prior.
 * Integrates exact Beta posteriors via composite Simpson's rule for P(B > A)
 * and expected loss E[max(A - B, 0)] and E[max(B - A, 0)].
 */
export function bayesianProbBBeatsA(
  controlConversions: number,
  controlVisitors: number,
  variantConversions: number,
  variantVisitors: number,
): BayesianResult {
  const alphaA = 1 + controlConversions;
  const betaA = 1 + (controlVisitors - controlConversions);
  const alphaB = 1 + variantConversions;
  const betaB = 1 + (variantVisitors - variantConversions);

  const sumA = alphaA + betaA;
  const sumB = alphaB + betaB;
  const meanA = alphaA / sumA;
  const meanB = alphaB / sumB;
  const sdA = Math.sqrt((alphaA * betaA) / (sumA * sumA * (sumA + 1)));
  const sdB = Math.sqrt((alphaB * betaB) / (sumB * sumB * (sumB + 1)));

  // For very large samples where Beta is extremely narrow and well inside (0, 1),
  // the exact difference distribution is virtually identical to Gaussian.
  if (
    alphaA > 100 &&
    betaA > 100 &&
    alphaB > 100 &&
    betaB > 100 &&
    meanA > 6 * sdA &&
    1 - meanA > 6 * sdA &&
    meanB > 6 * sdB &&
    1 - meanB > 6 * sdB
  ) {
    const diffMean = meanB - meanA;
    const diffSd = Math.sqrt(sdA * sdA + sdB * sdB);
    const z = diffMean / diffSd;
    const probBBeatsA = normalCdf(z);
    // Expected loss of choosing B: E[max(A - B, 0)] = sigma * phi(z) - mu * Phi(-z)
    const lossB = Math.max(0, diffSd * normalPdf(z) - diffMean * (1 - probBBeatsA));
    const lossA = Math.max(0, diffSd * normalPdf(z) + diffMean * probBBeatsA);

    return {
      probBBeatsA,
      probABeatsB: 1 - probBBeatsA,
      expectedLossB: lossB,
      expectedLossA: lossA,
      alphaA,
      betaA,
      alphaB,
      betaB,
      posteriorMeanA: meanA,
      posteriorMeanB: meanB,
      posteriorSdA: sdA,
      posteriorSdB: sdB,
    };
  }

  // Numerical integration over the high-density support of B via Simpson's rule.
  const low = Math.max(1e-9, meanB - 7 * sdB);
  const high = Math.min(1 - 1e-9, meanB + 7 * sdB);
  const steps = 160; // even number for composite Simpson's rule
  const h = (high - low) / steps;

  let probIntegral = 0;
  let lossBIntegral = 0;
  let lossAIntegral = 0;

  for (let i = 0; i <= steps; i += 1) {
    const x = low + i * h;
    const weight = i === 0 || i === steps ? 1 : i % 2 === 1 ? 4 : 2;
    const pB = betaPdf(x, alphaB, betaB);
    if (pB === 0) continue;
    const cdfA = regularizedBeta(x, alphaA, betaA);
    const cdfAPlus1 = regularizedBeta(x, alphaA + 1, betaA);

    probIntegral += weight * pB * cdfA;
    // E[max(A - x, 0)] = meanA * (1 - I_x(aA+1, bA)) - x * (1 - I_x(aA, bA))
    const condLossB = Math.max(0, meanA * (1 - cdfAPlus1) - x * (1 - cdfA));
    // E[max(x - A, 0)] = x * I_x(aA, bA) - meanA * I_x(aA+1, bA)
    const condLossA = Math.max(0, x * cdfA - meanA * cdfAPlus1);

    lossBIntegral += weight * pB * condLossB;
    lossAIntegral += weight * pB * condLossA;
  }

  const scale = h / 3;
  const probBBeatsA = Math.min(1, Math.max(0, probIntegral * scale));

  return {
    probBBeatsA,
    probABeatsB: 1 - probBBeatsA,
    expectedLossB: Math.max(0, lossBIntegral * scale),
    expectedLossA: Math.max(0, lossAIntegral * scale),
    alphaA,
    betaA,
    alphaB,
    betaB,
    posteriorMeanA: meanA,
    posteriorMeanB: meanB,
    posteriorSdA: sdA,
    posteriorSdB: sdB,
  };
}

/**
 * Validates and computes a full two-proportion A/B test analysis.
 * Returns null if any input violates strict bounds.
 */
export function zTestTwoProportions(input: ZTestInput): ZTestResult | null {
  const {
    controlVisitors: nA,
    controlConversions: cA,
    variantVisitors: nB,
    variantConversions: cB,
    confidenceLevel,
    tails,
    expectedVariantShare = 0.5,
  } = input;

  if (
    !Number.isInteger(nA) ||
    !Number.isInteger(nB) ||
    !Number.isInteger(cA) ||
    !Number.isInteger(cB)
  ) {
    return null;
  }
  if (nA < 1 || nB < 1 || nA > MAX_VISITORS || nB > MAX_VISITORS) {
    return null;
  }
  if (cA < 0 || cB < 0 || cA > nA || cB > nB) {
    return null;
  }
  if (
    !Number.isFinite(confidenceLevel) ||
    confidenceLevel <= 0.5 ||
    confidenceLevel >= 1
  ) {
    return null;
  }
  if (
    !Number.isFinite(expectedVariantShare) ||
    expectedVariantShare <= 0.01 ||
    expectedVariantShare >= 0.99
  ) {
    return null;
  }

  const rateA = cA / nA;
  const rateB = cB / nB;
  const seA = Math.sqrt((rateA * (1 - rateA)) / nA);
  const seB = Math.sqrt((rateB * (1 - rateB)) / nB);
  const absoluteLift = rateB - rateA;
  const relativeLift = rateA > 0 ? (rateB - rateA) / rateA : null;

  const pooledRate = (cA + cB) / (nA + nB);
  const sePooled = Math.sqrt(pooledRate * (1 - pooledRate) * (1 / nA + 1 / nB));
  const seUnpooled = Math.sqrt(seA * seA + seB * seB);

  const zScore = sePooled > 0 ? absoluteLift / sePooled : 0;
  const alpha = 1 - confidenceLevel;
  const zTwo = normalInv(1 - alpha / 2);
  const zCritical = tails === 'two-sided' ? zTwo : normalInv(1 - alpha);

  const pValue =
    sePooled === 0
      ? 1
      : tails === 'two-sided'
        ? erfc(Math.abs(zScore) / Math.SQRT2)
        : 0.5 * erfc(zScore / Math.SQRT2);

  const isSignificant = pValue < alpha;
  const outcome: TestOutcome = isSignificant
    ? absoluteLift > 0
      ? 'winner_b'
      : 'winner_a'
    : 'inconclusive';

  // Observed post-hoc statistical power
  let achievedPower = 0;
  if (seUnpooled > 0) {
    if (tails === 'two-sided') {
      const effect = Math.abs(absoluteLift) / seUnpooled;
      achievedPower =
        1 - normalCdf(zCritical - effect) + normalCdf(-zCritical - effect);
    } else {
      const effect = absoluteLift / seUnpooled;
      achievedPower = 1 - normalCdf(zCritical - effect);
    }
  } else {
    achievedPower = absoluteLift === 0 ? alpha : 1;
  }

  const wilsonA = wilsonInterval(cA, nA, confidenceLevel);
  const wilsonB = wilsonInterval(cB, nB, confidenceLevel);

  const diffMargin = zTwo * seUnpooled;
  const diffInterval: ConfidenceInterval = {
    point: absoluteLift,
    lower: absoluteLift - diffMargin,
    upper: absoluteLift + diffMargin,
    margin: diffMargin,
  };

  let relativeLiftInterval: { lower: number; upper: number } | null = null;
  if (rateA > 0) {
    // Delta method variance for (rateB / rateA) - 1
    const relVar =
      (rateB * (1 - rateB)) / (nB * rateA * rateA) +
      (rateB * rateB * (1 - rateA)) / (nA * rateA * rateA * rateA);
    const relSe = Math.sqrt(Math.max(0, relVar));
    const relPoint = (rateB - rateA) / rateA;
    relativeLiftInterval = {
      lower: relPoint - zTwo * relSe,
      upper: relPoint + zTwo * relSe,
    };
  }

  const srm = srmChiSquared(nA, nB, expectedVariantShare);
  const bayesian = bayesianProbBBeatsA(cA, nA, cB, nB);

  return {
    controlVisitors: nA,
    controlConversions: cA,
    variantVisitors: nB,
    variantConversions: cB,
    confidenceLevel,
    alpha,
    tails,
    rateA,
    rateB,
    seA,
    seB,
    absoluteLift,
    relativeLift,
    pooledRate,
    sePooled,
    seUnpooled,
    zScore,
    zCritical,
    pValue,
    isSignificant,
    outcome,
    achievedPower: Math.min(1, Math.max(0, achievedPower)),
    wilsonA,
    wilsonB,
    diffInterval,
    relativeLiftInterval,
    srm,
    bayesian,
    criticalUpperRateB: rateA + zCritical * sePooled,
    criticalLowerRateB: tails === 'two-sided' ? rateA - zCritical * sePooled : null,
  };
}

/**
 * Computes required sample size per variant, total sample size, and estimated
 * experiment runtime rounded up to full weeks to reduce day-of-week bias.
 */
export function sampleSizePerVariant(input: SampleSizeInput): SampleSizeResult | null {
  const {
    baselineRate,
    mdeMode,
    mdeValue,
    confidenceLevel,
    power,
    tails,
    variantShare,
    dailyVisitors,
    variantsCount,
    bonferroni,
  } = input;

  if (!Number.isFinite(baselineRate) || baselineRate <= 0 || baselineRate >= 1) {
    return null;
  }
  if (!Number.isFinite(mdeValue) || mdeValue <= 0) {
    return null;
  }
  if (
    !Number.isFinite(confidenceLevel) ||
    confidenceLevel <= 0.5 ||
    confidenceLevel >= 1
  ) {
    return null;
  }
  if (!Number.isFinite(power) || power <= 0.5 || power >= 1) {
    return null;
  }
  if (!Number.isFinite(variantShare) || variantShare <= 0.05 || variantShare >= 0.95) {
    return null;
  }
  if (
    !Number.isInteger(dailyVisitors) ||
    dailyVisitors < 1 ||
    dailyVisitors > MAX_DAILY_VISITORS
  ) {
    return null;
  }
  if (
    !Number.isInteger(variantsCount) ||
    variantsCount < MIN_VARIANTS ||
    variantsCount > MAX_VARIANTS
  ) {
    return null;
  }

  const targetRate =
    mdeMode === 'relative'
      ? baselineRate * (1 + mdeValue)
      : baselineRate + mdeValue;

  if (!Number.isFinite(targetRate) || targetRate <= 0 || targetRate >= 1) {
    return null;
  }

  const absoluteMde = targetRate - baselineRate;
  const relativeMde = absoluteMde / baselineRate;
  if (absoluteMde <= 0) return null;

  const alpha = 1 - confidenceLevel;
  const bonferroniApplied = bonferroni && variantsCount > 2;
  const alphaAdjusted = bonferroniApplied ? alpha / (variantsCount - 1) : alpha;
  const zAlpha =
    tails === 'two-sided' ? normalInv(1 - alphaAdjusted / 2) : normalInv(1 - alphaAdjusted);
  const zBeta = normalInv(power);

  // Unequal allocation ratio k = nB / nA (for 50/50 split, k = 1)
  const k = variantShare / (1 - variantShare);
  const p1 = baselineRate;
  const p2 = targetRate;
  const pBar = (p1 + k * p2) / (1 + k);

  const termAlpha = zAlpha * Math.sqrt(pBar * (1 - pBar) * (1 + 1 / k));
  const termBeta = zBeta * Math.sqrt(p1 * (1 - p1) + (p2 * (1 - p2)) / k);
  const controlVisitors = Math.ceil(((termAlpha + termBeta) / absoluteMde) ** 2);
  const visitorsPerVariant = Math.ceil(controlVisitors * k);
  const totalSampleSize =
    variantsCount === 2
      ? controlVisitors + visitorsPerVariant
      : controlVisitors + (variantsCount - 1) * visitorsPerVariant;

  const estimatedDaysExact = totalSampleSize / dailyVisitors;
  const estimatedDays = Math.ceil(estimatedDaysExact);
  const estimatedWeeks = Math.max(1, Math.ceil(estimatedDays / 7));
  const recommendedDaysFullWeeks = estimatedWeeks * 7;

  return {
    baselineRate,
    targetRate,
    absoluteMde,
    relativeMde,
    confidenceLevel,
    alpha,
    alphaAdjusted,
    power,
    tails,
    zAlpha,
    zBeta,
    variantShare,
    variantsCount,
    bonferroniApplied,
    controlVisitors,
    visitorsPerVariant,
    totalSampleSize,
    dailyVisitors,
    estimatedDaysExact,
    estimatedDays,
    estimatedWeeks,
    recommendedDaysFullWeeks,
  };
}

/**
 * Formula-injection-safe CSV cell escaper (RFC 4180 + spreadsheet prefix neutralization).
 */
export function csvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsv(rows: ReadonlyArray<ReadonlyArray<string | number>>): string {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export function formatPValueExact(p: number): string {
  if (p < 0.0001) return '< 0.0001';
  return p.toFixed(4);
}
