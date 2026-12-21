export type Sex = 'boy' | 'girl';
export type MetricId = 'weight' | 'length' | 'head';
export type UnitSystem = 'metric' | 'imperial';
export type AgeInputMode = 'dates' | 'months';
export type PercentileBand = 'belowP3' | 'p3ToP15' | 'p15ToP85' | 'p85ToP97' | 'aboveP97';

export type LmsPoint = {
  ageMonths: number;
  L: number;
  M: number;
  S: number;
};

export type GrowthVisit = {
  id: string;
  date: string;
  ageMonths: number;
  weightKg: number | null;
  lengthCm: number | null;
  headCm: number | null;
  note: string;
};

export type TrackerState = {
  sex: Sex;
  units: UnitSystem;
  birthDate: string;
  visits: GrowthVisit[];
};

export type MetricEvaluation = {
  metric: MetricId;
  valueMetric: number;
  lms: LmsPoint;
  zScore: number;
  percentile: number;
  band: PercentileBand;
};

export type VisitEvaluation = {
  visit: GrowthVisit;
  weight: MetricEvaluation | null;
  length: MetricEvaluation | null;
  head: MetricEvaluation | null;
};

export type CurvePoint = {
  ageMonths: number;
  p3: number;
  p15: number;
  p50: number;
  p85: number;
  p97: number;
};

export type MetricTrend = {
  metric: MetricId;
  latestVisitId: string;
  latestAgeMonths: number;
  latestValueMetric: number;
  latestPercentile: number;
  latestZScore: number;
  latestBand: PercentileBand;
  previousValueMetric: number | null;
  previousPercentile: number | null;
  valueDeltaMetric: number | null;
  percentileDelta: number | null;
  monthsElapsed: number | null;
};

export type BackupErrorCode =
  | 'invalidJson'
  | 'invalidSchema'
  | 'invalidSex'
  | 'invalidUnits'
  | 'emptyVisits'
  | 'tooManyVisits'
  | 'invalidVisit';

export type ParseBackupResult =
  | { ok: true; state: TrackerState }
  | { ok: false; error: BackupErrorCode };

export const METRIC_IDS: readonly MetricId[] = ['weight', 'length', 'head'];
export const REFERENCE_AGES: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 21, 24];

export const BOUNDS = {
  ageMin: 0,
  ageMax: 24,
  weightKgMin: 0.5,
  weightKgMax: 30,
  lengthCmMin: 30,
  lengthCmMax: 120,
  headCmMin: 20,
  headCmMax: 60,
  maxVisits: 60,
  maxNoteLength: 140,
} as const;

export const Z_BANDS = {
  p3: -1.8807936,
  p15: -1.0364334,
  p50: 0,
  p85: 1.0364334,
  p97: 1.8807936,
} as const;

export const KG_TO_LB = 2.2046226218;
export const CM_TO_IN = 1 / 2.54;
export const DAYS_PER_MONTH = 30.4375;

/**
 * WHO Child Growth Standards (0–24 months) LMS anchor tables.
 * L = Box-Cox power (skewness), M = median, S = generalized coefficient of variation.
 * Units: Weight (kg), Length (cm), Head circumference (cm).
 * Length-for-age and Head circumference-for-age use L = 1 (normal distribution).
 */
export const WHO_LMS_TABLES: Record<Sex, Record<MetricId, readonly LmsPoint[]>> = {
  boy: {
    weight: [
      { ageMonths: 0, L: 0.3487, M: 3.3464, S: 0.14602 },
      { ageMonths: 1, L: 0.2297, M: 4.4709, S: 0.13395 },
      { ageMonths: 2, L: 0.197, M: 5.5675, S: 0.12385 },
      { ageMonths: 3, L: 0.1738, M: 6.3762, S: 0.11727 },
      { ageMonths: 4, L: 0.1553, M: 7.0023, S: 0.11316 },
      { ageMonths: 5, L: 0.1395, M: 7.5105, S: 0.1108 },
      { ageMonths: 6, L: 0.1257, M: 7.934, S: 0.10958 },
      { ageMonths: 8, L: 0.1021, M: 8.6151, S: 0.10882 },
      { ageMonths: 10, L: 0.082, M: 9.1649, S: 0.10891 },
      { ageMonths: 12, L: 0.0644, M: 9.6479, S: 0.10925 },
      { ageMonths: 15, L: 0.0414, M: 10.3081, S: 0.10984 },
      { ageMonths: 18, L: 0.0211, M: 10.9385, S: 0.11066 },
      { ageMonths: 21, L: 0.0029, M: 11.5486, S: 0.11164 },
      { ageMonths: 24, L: -0.0137, M: 12.1515, S: 0.1127 },
    ],
    length: [
      { ageMonths: 0, L: 1, M: 49.8842, S: 0.03795 },
      { ageMonths: 1, L: 1, M: 54.7244, S: 0.03557 },
      { ageMonths: 2, L: 1, M: 58.4249, S: 0.03424 },
      { ageMonths: 3, L: 1, M: 61.4292, S: 0.03328 },
      { ageMonths: 4, L: 1, M: 63.886, S: 0.03257 },
      { ageMonths: 5, L: 1, M: 65.9026, S: 0.03204 },
      { ageMonths: 6, L: 1, M: 67.6236, S: 0.03165 },
      { ageMonths: 8, L: 1, M: 70.5994, S: 0.03124 },
      { ageMonths: 10, L: 1, M: 73.2812, S: 0.03118 },
      { ageMonths: 12, L: 1, M: 75.7488, S: 0.03137 },
      { ageMonths: 15, L: 1, M: 79.1458, S: 0.03197 },
      { ageMonths: 18, L: 1, M: 82.2587, S: 0.03279 },
      { ageMonths: 21, L: 1, M: 85.1449, S: 0.03373 },
      { ageMonths: 24, L: 1, M: 87.8161, S: 0.03479 },
    ],
    head: [
      { ageMonths: 0, L: 1, M: 34.4618, S: 0.03686 },
      { ageMonths: 1, L: 1, M: 37.2759, S: 0.03133 },
      { ageMonths: 2, L: 1, M: 39.1285, S: 0.02997 },
      { ageMonths: 3, L: 1, M: 40.5135, S: 0.02918 },
      { ageMonths: 4, L: 1, M: 41.6317, S: 0.02868 },
      { ageMonths: 5, L: 1, M: 42.5576, S: 0.02837 },
      { ageMonths: 6, L: 1, M: 43.3306, S: 0.02817 },
      { ageMonths: 8, L: 1, M: 44.525, S: 0.02798 },
      { ageMonths: 10, L: 1, M: 45.4112, S: 0.02793 },
      { ageMonths: 12, L: 1, M: 46.0661, S: 0.02795 },
      { ageMonths: 15, L: 1, M: 46.798, S: 0.02805 },
      { ageMonths: 18, L: 1, M: 47.3627, S: 0.02818 },
      { ageMonths: 21, L: 1, M: 47.8442, S: 0.02833 },
      { ageMonths: 24, L: 1, M: 48.2683, S: 0.02849 },
    ],
  },
  girl: {
    weight: [
      { ageMonths: 0, L: 0.3809, M: 3.2322, S: 0.14171 },
      { ageMonths: 1, L: 0.1714, M: 4.1873, S: 0.13724 },
      { ageMonths: 2, L: 0.0962, M: 5.1282, S: 0.13 },
      { ageMonths: 3, L: 0.0402, M: 5.8458, S: 0.12619 },
      { ageMonths: 4, L: -0.005, M: 6.4237, S: 0.12402 },
      { ageMonths: 5, L: -0.043, M: 6.8985, S: 0.12274 },
      { ageMonths: 6, L: -0.0756, M: 7.297, S: 0.12204 },
      { ageMonths: 8, L: -0.1288, M: 7.9487, S: 0.12181 },
      { ageMonths: 10, L: -0.1707, M: 8.494, S: 0.12224 },
      { ageMonths: 12, L: -0.2054, M: 8.9481, S: 0.12292 },
      { ageMonths: 15, L: -0.2465, M: 9.5997, S: 0.12416 },
      { ageMonths: 18, L: -0.2784, M: 10.2315, S: 0.12553 },
      { ageMonths: 21, L: -0.304, M: 10.8534, S: 0.12695 },
      { ageMonths: 24, L: -0.3249, M: 11.4775, S: 0.12839 },
    ],
    length: [
      { ageMonths: 0, L: 1, M: 49.1477, S: 0.0379 },
      { ageMonths: 1, L: 1, M: 53.6872, S: 0.0364 },
      { ageMonths: 2, L: 1, M: 57.0673, S: 0.03568 },
      { ageMonths: 3, L: 1, M: 59.8029, S: 0.0352 },
      { ageMonths: 4, L: 1, M: 62.0899, S: 0.03486 },
      { ageMonths: 5, L: 1, M: 64.0301, S: 0.03463 },
      { ageMonths: 6, L: 1, M: 65.7311, S: 0.03448 },
      { ageMonths: 8, L: 1, M: 68.7498, S: 0.03435 },
      { ageMonths: 10, L: 1, M: 71.4818, S: 0.03442 },
      { ageMonths: 12, L: 1, M: 74.015, S: 0.03472 },
      { ageMonths: 15, L: 1, M: 77.5082, S: 0.0354 },
      { ageMonths: 18, L: 1, M: 80.7079, S: 0.03617 },
      { ageMonths: 21, L: 1, M: 83.657, S: 0.03695 },
      { ageMonths: 24, L: 1, M: 86.4153, S: 0.03775 },
    ],
    head: [
      { ageMonths: 0, L: 1, M: 33.8787, S: 0.03496 },
      { ageMonths: 1, L: 1, M: 36.5463, S: 0.03197 },
      { ageMonths: 2, L: 1, M: 38.2521, S: 0.03097 },
      { ageMonths: 3, L: 1, M: 39.5328, S: 0.03037 },
      { ageMonths: 4, L: 1, M: 40.5817, S: 0.02997 },
      { ageMonths: 5, L: 1, M: 41.459, S: 0.0297 },
      { ageMonths: 6, L: 1, M: 42.1995, S: 0.0295 },
      { ageMonths: 8, L: 1, M: 43.3575, S: 0.02927 },
      { ageMonths: 10, L: 1, M: 44.2133, S: 0.02916 },
      { ageMonths: 12, L: 1, M: 44.8693, S: 0.02912 },
      { ageMonths: 15, L: 1, M: 45.6295, S: 0.02912 },
      { ageMonths: 18, L: 1, M: 46.2314, S: 0.02916 },
      { ageMonths: 21, L: 1, M: 46.7501, S: 0.02922 },
      { ageMonths: 24, L: 1, M: 47.2099, S: 0.02928 },
    ],
  },
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function kgToLb(kg: number): number {
  return kg * KG_TO_LB;
}

export function lbToKg(lb: number): number {
  return lb / KG_TO_LB;
}

export function cmToIn(cm: number): number {
  return cm * CM_TO_IN;
}

export function inToCm(inches: number): number {
  return inches / CM_TO_IN;
}

export function metricToDisplayValue(metric: MetricId, valueMetric: number, units: UnitSystem): number {
  if (units === 'metric') return valueMetric;
  return metric === 'weight' ? kgToLb(valueMetric) : cmToIn(valueMetric);
}

export function displayToMetricValue(metric: MetricId, displayValue: number, units: UnitSystem): number {
  if (units === 'metric') return displayValue;
  return metric === 'weight' ? lbToKg(displayValue) : inToCm(displayValue);
}

export function getMetricBounds(metric: MetricId): { min: number; max: number } {
  if (metric === 'weight') {
    return { min: BOUNDS.weightKgMin, max: BOUNDS.weightKgMax };
  }
  if (metric === 'length') {
    return { min: BOUNDS.lengthCmMin, max: BOUNDS.lengthCmMax };
  }
  return { min: BOUNDS.headCmMin, max: BOUNDS.headCmMax };
}

export function isValidIsoDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const parts = iso.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (year === undefined || month === undefined || day === undefined) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function isoToUtcMs(iso: string): number {
  const parts = iso.split('-').map(Number);
  return Date.UTC(parts[0] ?? 0, (parts[1] ?? 1) - 1, parts[2] ?? 1);
}

export function computeAgeMonthsFromDates(birthDateIso: string, visitDateIso: string): number | null {
  if (!isValidIsoDate(birthDateIso) || !isValidIsoDate(visitDateIso)) return null;
  const diffDays = (isoToUtcMs(visitDateIso) - isoToUtcMs(birthDateIso)) / 86_400_000;
  if (!Number.isFinite(diffDays) || diffDays < 0) return null;
  const months = diffDays / DAYS_PER_MONTH;
  return Math.round(months * 100) / 100;
}

export function addMonthsToIsoDate(birthDateIso: string, ageMonths: number): string {
  if (!isValidIsoDate(birthDateIso)) return '';
  const ms = isoToUtcMs(birthDateIso) + Math.round(ageMonths * DAYS_PER_MONTH) * 86_400_000;
  const dt = new Date(ms);
  const y = String(dt.getUTCFullYear()).padStart(4, '0');
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function interpolateLms(sex: Sex, metric: MetricId, ageMonths: number): LmsPoint {
  const table = WHO_LMS_TABLES[sex][metric];
  const age = clamp(ageMonths, BOUNDS.ageMin, BOUNDS.ageMax);

  const first = table[0];
  const last = table[table.length - 1];
  if (!first || !last) {
    throw new Error('WHO LMS table is unexpectedly empty.');
  }
  if (age <= first.ageMonths) return { ...first, ageMonths: age };
  if (age >= last.ageMonths) return { ...last, ageMonths: age };

  for (let i = 0; i < table.length - 1; i += 1) {
    const low = table[i];
    const high = table[i + 1];
    if (!low || !high) continue;
    if (age >= low.ageMonths && age <= high.ageMonths) {
      const span = high.ageMonths - low.ageMonths;
      const t = span === 0 ? 0 : (age - low.ageMonths) / span;
      return {
        ageMonths: age,
        L: low.L + (high.L - low.L) * t,
        M: low.M + (high.M - low.M) * t,
        S: low.S + (high.S - low.S) * t,
      };
    }
  }

  return { ...last, ageMonths: age };
}

/**
 * Exact Box-Cox LMS Z-score calculation.
 * Uses logarithmic form cleanly when L === 0 (or within 1e-7 of zero).
 */
export function calculateZScore(value: number, lms: Pick<LmsPoint, 'L' | 'M' | 'S'>): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error('Measurement value must be a positive finite number.');
  }
  if (!Number.isFinite(lms.M) || lms.M <= 0 || !Number.isFinite(lms.S) || lms.S <= 0) {
    throw new Error('LMS M and S parameters must be positive finite numbers.');
  }
  const ratio = value / lms.M;
  if (Math.abs(lms.L) < 1e-7) {
    return Math.log(ratio) / lms.S;
  }
  return (Math.pow(ratio, lms.L) - 1) / (lms.L * lms.S);
}

/**
 * Inverse Box-Cox LMS formula: computes the measurement corresponding to a target Z-score.
 */
export function valueFromZScore(z: number, lms: Pick<LmsPoint, 'L' | 'M' | 'S'>): number {
  if (Math.abs(lms.L) < 1e-7) {
    return lms.M * Math.exp(lms.S * z);
  }
  const base = Math.max(1e-9, 1 + lms.L * lms.S * z);
  return lms.M * Math.pow(base, 1 / lms.L);
}

/**
 * Abramowitz & Stegun (7.1.26) rational approximation for the standard normal CDF.
 * Maximum absolute error is below 1.5e-7 across all real Z.
 */
export function normalCdf(z: number): number {
  if (!Number.isFinite(z)) {
    return z > 0 ? 1 : 0;
  }
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const poly = ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t;
  const erf = 1 - poly * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

/**
 * Converts a Z-score to a clamped reference percentile in [0.1, 99.9].
 */
export function zScoreToPercentile(z: number): number {
  const raw = normalCdf(z) * 100;
  return clamp(Math.round(raw * 10) / 10, 0.1, 99.9);
}

export function classifyPercentile(percentile: number): PercentileBand {
  if (percentile < 3) return 'belowP3';
  if (percentile < 15) return 'p3ToP15';
  if (percentile <= 85) return 'p15ToP85';
  if (percentile <= 97) return 'p85ToP97';
  return 'aboveP97';
}

export function evaluateMeasurement(
  sex: Sex,
  metric: MetricId,
  ageMonths: number,
  valueMetric: number,
): MetricEvaluation | null {
  if (!Number.isFinite(ageMonths) || ageMonths < BOUNDS.ageMin || ageMonths > BOUNDS.ageMax) {
    return null;
  }
  const bounds = getMetricBounds(metric);
  if (!Number.isFinite(valueMetric) || valueMetric < bounds.min || valueMetric > bounds.max) {
    return null;
  }
  const lms = interpolateLms(sex, metric, ageMonths);
  const zScore = calculateZScore(valueMetric, lms);
  const percentile = zScoreToPercentile(zScore);
  return {
    metric,
    valueMetric,
    lms,
    zScore,
    percentile,
    band: classifyPercentile(percentile),
  };
}

export function sortVisits(visits: readonly GrowthVisit[]): GrowthVisit[] {
  return [...visits].sort((a, b) => a.ageMonths - b.ageMonths || a.id.localeCompare(b.id));
}

export function evaluateVisits(sex: Sex, visits: readonly GrowthVisit[]): VisitEvaluation[] {
  return sortVisits(visits).map((visit) => ({
    visit,
    weight: visit.weightKg === null ? null : evaluateMeasurement(sex, 'weight', visit.ageMonths, visit.weightKg),
    length: visit.lengthCm === null ? null : evaluateMeasurement(sex, 'length', visit.ageMonths, visit.lengthCm),
    head: visit.headCm === null ? null : evaluateMeasurement(sex, 'head', visit.ageMonths, visit.headCm),
  }));
}

export function buildPercentileCurves(
  sex: Sex,
  metric: MetricId,
  stepMonths = 0.5,
  units: UnitSystem = 'metric',
): CurvePoint[] {
  const safeStep = stepMonths > 0 ? stepMonths : 0.5;
  const points: CurvePoint[] = [];
  const totalSteps = Math.round((BOUNDS.ageMax - BOUNDS.ageMin) / safeStep);

  for (let i = 0; i <= totalSteps; i += 1) {
    const ageMonths = clamp(BOUNDS.ageMin + i * safeStep, BOUNDS.ageMin, BOUNDS.ageMax);
    const lms = interpolateLms(sex, metric, ageMonths);
    points.push({
      ageMonths,
      p3: metricToDisplayValue(metric, valueFromZScore(Z_BANDS.p3, lms), units),
      p15: metricToDisplayValue(metric, valueFromZScore(Z_BANDS.p15, lms), units),
      p50: metricToDisplayValue(metric, valueFromZScore(Z_BANDS.p50, lms), units),
      p85: metricToDisplayValue(metric, valueFromZScore(Z_BANDS.p85, lms), units),
      p97: metricToDisplayValue(metric, valueFromZScore(Z_BANDS.p97, lms), units),
    });
  }
  return points;
}

export function computeMetricTrends(evaluations: readonly VisitEvaluation[]): Record<MetricId, MetricTrend | null> {
  const result: Record<MetricId, MetricTrend | null> = {
    weight: null,
    length: null,
    head: null,
  };

  for (const metric of METRIC_IDS) {
    const withMetric: { visit: GrowthVisit; ev: MetricEvaluation }[] = [];
    for (const item of evaluations) {
      const ev = item[metric];
      if (ev !== null) {
        withMetric.push({ visit: item.visit, ev });
      }
    }
    const latest = withMetric[withMetric.length - 1];
    if (!latest) continue;
    const prev = withMetric.length >= 2 ? withMetric[withMetric.length - 2] : undefined;

    result[metric] = {
      metric,
      latestVisitId: latest.visit.id,
      latestAgeMonths: latest.visit.ageMonths,
      latestValueMetric: latest.ev.valueMetric,
      latestPercentile: latest.ev.percentile,
      latestZScore: latest.ev.zScore,
      latestBand: latest.ev.band,
      previousValueMetric: prev ? prev.ev.valueMetric : null,
      previousPercentile: prev ? prev.ev.percentile : null,
      valueDeltaMetric: prev ? latest.ev.valueMetric - prev.ev.valueMetric : null,
      percentileDelta: prev ? Math.round((latest.ev.percentile - prev.ev.percentile) * 10) / 10 : null,
      monthsElapsed: prev ? Math.round((latest.visit.ageMonths - prev.visit.ageMonths) * 100) / 100 : null,
    };
  }

  return result;
}

export function getSampleState(sex: Sex = 'boy', units: UnitSystem = 'metric'): TrackerState {
  const birthDate = '2025-06-15';
  const visits: GrowthVisit[] =
    sex === 'boy'
      ? [
          {
            id: 'sample-1',
            date: '2025-06-15',
            ageMonths: 0,
            weightKg: 3.45,
            lengthCm: 50.2,
            headCm: 34.7,
            note: '',
          },
          {
            id: 'sample-2',
            date: '2025-08-15',
            ageMonths: 2,
            weightKg: 5.65,
            lengthCm: 58.8,
            headCm: 39.3,
            note: '',
          },
          {
            id: 'sample-3',
            date: '2025-10-15',
            ageMonths: 4,
            weightKg: 7.12,
            lengthCm: 64.3,
            headCm: 41.8,
            note: '',
          },
          {
            id: 'sample-4',
            date: '2025-12-15',
            ageMonths: 6,
            weightKg: 8.08,
            lengthCm: 68.1,
            headCm: 43.5,
            note: '',
          },
          {
            id: 'sample-5',
            date: '2026-03-15',
            ageMonths: 9,
            weightKg: 9.1,
            lengthCm: 72.4,
            headCm: 45.2,
            note: '',
          },
        ]
      : [
          {
            id: 'sample-1',
            date: '2025-06-15',
            ageMonths: 0,
            weightKg: 3.3,
            lengthCm: 49.4,
            headCm: 34.1,
            note: '',
          },
          {
            id: 'sample-2',
            date: '2025-08-15',
            ageMonths: 2,
            weightKg: 5.2,
            lengthCm: 57.4,
            headCm: 38.4,
            note: '',
          },
          {
            id: 'sample-3',
            date: '2025-10-15',
            ageMonths: 4,
            weightKg: 6.52,
            lengthCm: 62.5,
            headCm: 40.8,
            note: '',
          },
          {
            id: 'sample-4',
            date: '2025-12-15',
            ageMonths: 6,
            weightKg: 7.42,
            lengthCm: 66.2,
            headCm: 42.4,
            note: '',
          },
          {
            id: 'sample-5',
            date: '2026-03-15',
            ageMonths: 9,
            weightKg: 8.38,
            lengthCm: 70.6,
            headCm: 44.0,
            note: '',
          },
        ];

  return {
    sex,
    units,
    birthDate,
    visits,
  };
}

export function buildBackupJson(state: TrackerState): string {
  const payload = {
    version: 1,
    standard: 'WHO-0-24m',
    sex: state.sex,
    units: state.units,
    birthDate: state.birthDate,
    visits: sortVisits(state.visits).map((v) => ({
      id: v.id,
      date: v.date,
      ageMonths: v.ageMonths,
      weightKg: v.weightKg,
      lengthCm: v.lengthCm,
      headCm: v.headCm,
      note: v.note,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

function isFiniteOrNull(val: unknown): val is number | null {
  return val === null || (typeof val === 'number' && Number.isFinite(val));
}

export function parseBackupJson(raw: string): ParseBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalidJson' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'invalidSchema' };
  }

  const record = parsed as Record<string, unknown>;
  if (!('sex' in record) || (record.sex !== 'boy' && record.sex !== 'girl')) {
    return { ok: false, error: 'invalidSex' };
  }
  const units: UnitSystem =
    'units' in record && record.units === 'imperial'
      ? 'imperial'
      : !('units' in record) || record.units === 'metric'
        ? 'metric'
        : (null as unknown as UnitSystem);
  if (units !== 'metric' && units !== 'imperial') {
    return { ok: false, error: 'invalidUnits' };
  }

  if (!('visits' in record) || !Array.isArray(record.visits)) {
    return { ok: false, error: 'invalidSchema' };
  }
  if (record.visits.length === 0) {
    return { ok: false, error: 'emptyVisits' };
  }
  if (record.visits.length > BOUNDS.maxVisits) {
    return { ok: false, error: 'tooManyVisits' };
  }

  const birthDate =
    'birthDate' in record && typeof record.birthDate === 'string' && isValidIsoDate(record.birthDate)
      ? record.birthDate
      : '';

  const visits: GrowthVisit[] = [];
  for (let i = 0; i < record.visits.length; i += 1) {
    const item = record.visits[i];
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      return { ok: false, error: 'invalidVisit' };
    }
    const v = item as Record<string, unknown>;
    const ageMonths = 'ageMonths' in v && typeof v.ageMonths === 'number' ? v.ageMonths : Number.NaN;
    if (!Number.isFinite(ageMonths) || ageMonths < BOUNDS.ageMin || ageMonths > BOUNDS.ageMax) {
      return { ok: false, error: 'invalidVisit' };
    }
    const weightKg = 'weightKg' in v ? v.weightKg : null;
    const lengthCm = 'lengthCm' in v ? v.lengthCm : null;
    const headCm = 'headCm' in v ? v.headCm : null;
    if (!isFiniteOrNull(weightKg) || !isFiniteOrNull(lengthCm) || !isFiniteOrNull(headCm)) {
      return { ok: false, error: 'invalidVisit' };
    }
    if (weightKg === null && lengthCm === null && headCm === null) {
      return { ok: false, error: 'invalidVisit' };
    }
    if (weightKg !== null && (weightKg < BOUNDS.weightKgMin || weightKg > BOUNDS.weightKgMax)) {
      return { ok: false, error: 'invalidVisit' };
    }
    if (lengthCm !== null && (lengthCm < BOUNDS.lengthCmMin || lengthCm > BOUNDS.lengthCmMax)) {
      return { ok: false, error: 'invalidVisit' };
    }
    if (headCm !== null && (headCm < BOUNDS.headCmMin || headCm > BOUNDS.headCmMax)) {
      return { ok: false, error: 'invalidVisit' };
    }

    const idRaw = 'id' in v && typeof v.id === 'string' && v.id.trim().length > 0 ? v.id.trim() : `visit-${i + 1}`;
    const dateRaw =
      'date' in v && typeof v.date === 'string' && isValidIsoDate(v.date) ? v.date : '';
    const noteRaw =
      'note' in v && typeof v.note === 'string' ? v.note.slice(0, BOUNDS.maxNoteLength) : '';

    visits.push({
      id: idRaw,
      date: dateRaw,
      ageMonths: Math.round(ageMonths * 100) / 100,
      weightKg,
      lengthCm,
      headCm,
      note: noteRaw,
    });
  }

  return {
    ok: true,
    state: {
      sex: record.sex,
      units,
      birthDate,
      visits: sortVisits(visits),
    },
  };
}

export function sanitizeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export type ExportLabels = {
  title: string;
  sexLabel: string;
  sexValue: string;
  standardLine: string;
  disclaimer: string;
  colDate: string;
  colAge: string;
  colWeight: string;
  colWeightZ: string;
  colWeightPct: string;
  colLength: string;
  colLengthZ: string;
  colLengthPct: string;
  colHead: string;
  colHeadZ: string;
  colHeadPct: string;
  colNote: string;
  weightUnit: string;
  lengthUnit: string;
  monthsUnit: string;
};

export function buildCsvReport(state: TrackerState, labels: ExportLabels): string {
  const evaluations = evaluateVisits(state.sex, state.visits);
  const header = [
    labels.colDate,
    `${labels.colAge} (${labels.monthsUnit})`,
    `${labels.colWeight} (${labels.weightUnit})`,
    labels.colWeightZ,
    labels.colWeightPct,
    `${labels.colLength} (${labels.lengthUnit})`,
    labels.colLengthZ,
    labels.colLengthPct,
    `${labels.colHead} (${labels.lengthUnit})`,
    labels.colHeadZ,
    labels.colHeadPct,
    labels.colNote,
  ]
    .map(sanitizeCsvCell)
    .join(',');

  const rows = evaluations.map(({ visit, weight, length, head }) => {
    const wDisp = weight ? metricToDisplayValue('weight', weight.valueMetric, state.units).toFixed(2) : '';
    const lDisp = length ? metricToDisplayValue('length', length.valueMetric, state.units).toFixed(1) : '';
    const hDisp = head ? metricToDisplayValue('head', head.valueMetric, state.units).toFixed(1) : '';

    return [
      visit.date,
      visit.ageMonths.toFixed(2),
      wDisp,
      weight ? weight.zScore.toFixed(2) : '',
      weight ? weight.percentile.toFixed(1) : '',
      lDisp,
      length ? length.zScore.toFixed(2) : '',
      length ? length.percentile.toFixed(1) : '',
      hDisp,
      head ? head.zScore.toFixed(2) : '',
      head ? head.percentile.toFixed(1) : '',
      visit.note,
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });

  return [header, ...rows].join('\n');
}

export function buildTextSummary(state: TrackerState, labels: ExportLabels): string {
  const evaluations = evaluateVisits(state.sex, state.visits);
  const lines: string[] = [
    labels.title,
    `${labels.sexLabel}: ${labels.sexValue}`,
    labels.standardLine,
    '',
  ];

  for (const { visit, weight, length, head } of evaluations) {
    const datePart = visit.date ? `${visit.date} ` : '';
    const parts: string[] = [];
    if (weight) {
      const val = metricToDisplayValue('weight', weight.valueMetric, state.units).toFixed(2);
      parts.push(
        `${labels.colWeight}: ${val} ${labels.weightUnit} (P${weight.percentile.toFixed(1)}, z=${weight.zScore.toFixed(2)})`,
      );
    }
    if (length) {
      const val = metricToDisplayValue('length', length.valueMetric, state.units).toFixed(1);
      parts.push(
        `${labels.colLength}: ${val} ${labels.lengthUnit} (P${length.percentile.toFixed(1)}, z=${length.zScore.toFixed(2)})`,
      );
    }
    if (head) {
      const val = metricToDisplayValue('head', head.valueMetric, state.units).toFixed(1);
      parts.push(
        `${labels.colHead}: ${val} ${labels.lengthUnit} (P${head.percentile.toFixed(1)}, z=${head.zScore.toFixed(2)})`,
      );
    }
    const notePart = visit.note ? ` — ${visit.note}` : '';
    lines.push(`• ${datePart}(${visit.ageMonths.toFixed(1)} ${labels.monthsUnit}): ${parts.join(' | ')}${notePart}`);
  }

  lines.push('');
  lines.push(labels.disclaimer);
  return lines.join('\n');
}
