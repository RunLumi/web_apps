export type ProtocolId = 'cooper' | 'run15' | 'rockport' | 'hr-ratio';
export type UnitSystem = 'metric' | 'imperial';
export type Sex = 'male' | 'female';
export type AgeBandId = '20-29' | '30-39' | '40-49' | '50-59' | '60+';
export type FitnessTier =
  | 'very-poor'
  | 'poor'
  | 'fair'
  | 'good'
  | 'excellent'
  | 'superior';
export type HrMaxMode = 'tanaka' | 'measured';
export type RaceDistanceId = '5k' | '10k' | 'half' | 'marathon';
export type TrainingZoneId = 'easy' | 'aerobic' | 'threshold' | 'interval' | 'repetition';

export type Vo2Input = {
  protocol: ProtocolId;
  unitSystem: UnitSystem;
  sex: Sex;
  age: number;
  // Cooper 12-min run (stored internally in meters)
  cooperDistanceMeters: number;
  // 1.5-mile run (minutes + seconds)
  run15Minutes: number;
  run15Seconds: number;
  // Rockport 1-mile walk
  weightKg: number;
  rockportMinutes: number;
  rockportSeconds: number;
  rockportHrBpm: number;
  // Uth-Sørensen heart rate ratio
  hrMaxMode: HrMaxMode;
  measuredHrMax: number;
  hrRest: number;
};

export type ValidationIssue = {
  field:
    | 'age'
    | 'cooperDistanceMeters'
    | 'run15Time'
    | 'weightKg'
    | 'rockportTime'
    | 'rockportHrBpm'
    | 'measuredHrMax'
    | 'hrRest'
    | 'vo2Range';
  code:
    | 'invalidNumber'
    | 'outOfRange'
    | 'hrRestMustBeLower'
    | 'vo2OutOfRange';
  min?: number;
  max?: number;
};

export type NormBand = {
  tier: FitnessTier;
  min: number;
  max: number;
};

export type NormSet = {
  ageBand: AgeBandId;
  sex: Sex;
  // Threshold lower bounds for [poor, fair, good, excellent, superior]
  thresholds: readonly [number, number, number, number, number];
  bands: NormBand[];
  chartMin: number;
  chartMax: number;
};

export type FitnessClassification = {
  tier: FitnessTier;
  percentile: number; // 1..99
  ageBand: AgeBandId;
  usedYoungerNote: boolean;
  fitnessAge: number;
  fitnessAgeBound: 'low' | 'high' | null;
  deltaToNextTier: number | null;
  nextTier: FitnessTier | null;
  normSet: NormSet;
};

export type RacePrediction = {
  id: RaceDistanceId;
  distanceMeters: number;
  timeSeconds: number;
  pacePerKmSeconds: number;
  pacePerMileSeconds: number;
};

export type TrainingZone = {
  id: TrainingZoneId;
  minPct: number; // fraction e.g. 0.59
  maxPct: number; // fraction e.g. 0.74
  // Slower pace corresponds to minPct; faster pace corresponds to maxPct
  slowPacePerKmSeconds: number;
  fastPacePerKmSeconds: number;
  slowPacePerMileSeconds: number;
  fastPacePerMileSeconds: number;
};

export type Vo2Result = {
  protocol: ProtocolId;
  vo2Max: number;
  effectiveHrMax: number | null;
  hrReserve: number | null;
  classification: FitnessClassification;
  racePredictions: RacePrediction[];
  trainingZones: TrainingZone[];
  warnings: ('ageUnder20' | 'protocolEstimateNote')[];
};

export type ValidationOutcome =
  | { ok: true; result: Vo2Result }
  | { ok: false; issues: ValidationIssue[] };

export const METERS_PER_MILE = 1609.344;
export const KG_TO_LB = 2.2046226218;
export const PROTOCOL_ORDER: readonly ProtocolId[] = ['cooper', 'run15', 'rockport', 'hr-ratio'];
export const AGE_BAND_ORDER: readonly AgeBandId[] = ['20-29', '30-39', '40-49', '50-59', '60+'];
export const TIER_ORDER: readonly FitnessTier[] = [
  'very-poor',
  'poor',
  'fair',
  'good',
  'excellent',
  'superior',
];

export const TIER_COLORS: Record<FitnessTier, string> = {
  'very-poor': '#dc2626',
  poor: '#ea580c',
  fair: '#ca8a04',
  good: '#16a34a',
  excellent: '#0284c7',
  superior: '#7c3aed',
};

export const BOUNDS = {
  age: { min: 13, max: 90 },
  cooperDistanceMeters: { min: 600, max: 5000 },
  run15TotalSeconds: { min: 360, max: 1800 }, // 6:00 to 30:00
  weightKg: { min: 30, max: 220 },
  rockportTotalSeconds: { min: 480, max: 2100 }, // 8:00 to 35:00
  rockportHrBpm: { min: 60, max: 220 },
  measuredHrMax: { min: 100, max: 230 },
  hrRest: { min: 30, max: 120 },
  vo2Plausible: { min: 10, max: 95 },
} as const;

export const DEFAULT_INPUT: Vo2Input = {
  protocol: 'cooper',
  unitSystem: 'metric',
  sex: 'male',
  age: 32,
  cooperDistanceMeters: 2600,
  run15Minutes: 11,
  run15Seconds: 15,
  weightKg: 75,
  rockportMinutes: 14,
  rockportSeconds: 0,
  rockportHrBpm: 135,
  hrMaxMode: 'tanaka',
  measuredHrMax: 186,
  hrRest: 58,
};

// Cooper Institute / ACSM cardiorespiratory fitness percentile cutoffs (mL/kg/min)
// Each tuple is lower bound for: [poor, fair, good, excellent, superior]
export const NORMS: Record<Sex, Record<AgeBandId, readonly [number, number, number, number, number]>> = {
  male: {
    '20-29': [33.0, 36.5, 42.5, 46.5, 52.5],
    '30-39': [31.5, 35.5, 41.0, 45.0, 49.5],
    '40-49': [30.2, 33.6, 39.0, 43.8, 48.1],
    '50-59': [26.1, 31.0, 35.8, 41.0, 45.4],
    '60+': [20.5, 26.1, 32.3, 36.5, 44.3],
  },
  female: {
    '20-29': [23.6, 29.0, 33.0, 37.0, 41.1],
    '30-39': [22.8, 27.0, 31.5, 35.7, 40.1],
    '40-49': [21.0, 24.5, 29.0, 32.9, 37.0],
    '50-59': [20.2, 22.8, 27.0, 31.5, 35.8],
    '60+': [17.5, 20.2, 24.5, 30.3, 31.5],
  },
};

const RACE_DISTANCES: readonly { id: RaceDistanceId; meters: number }[] = [
  { id: '5k', meters: 5000 },
  { id: '10k', meters: 10000 },
  { id: 'half', meters: 21097.5 },
  { id: 'marathon', meters: 42195 },
];

const ZONE_DEFS: readonly { id: TrainingZoneId; minPct: number; maxPct: number }[] = [
  { id: 'easy', minPct: 0.59, maxPct: 0.74 },
  { id: 'aerobic', minPct: 0.75, maxPct: 0.84 },
  { id: 'threshold', minPct: 0.85, maxPct: 0.88 },
  { id: 'interval', minPct: 0.95, maxPct: 1.0 },
  { id: 'repetition', minPct: 1.05, maxPct: 1.15 },
];

export function metersToMiles(meters: number): number {
  return meters / METERS_PER_MILE;
}

export function milesToMeters(miles: number): number {
  return miles * METERS_PER_MILE;
}

export function kgToLb(kg: number): number {
  return kg * KG_TO_LB;
}

export function lbToKg(lb: number): number {
  return lb / KG_TO_LB;
}

export function roundTo(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function tanakaHrMax(age: number): number {
  return 208 - 0.7 * age;
}

export function getAgeBand(age: number): AgeBandId {
  if (age < 30) return '20-29';
  if (age < 40) return '30-39';
  if (age < 50) return '40-49';
  if (age < 60) return '50-59';
  return '60+';
}

export function getNormSet(sex: Sex, ageBand: AgeBandId): NormSet {
  const thresholds = NORMS[sex][ageBand];
  const [poor, fair, good, excellent, superior] = thresholds;
  const chartMin = Math.max(12, Math.floor((poor - 8) / 2) * 2);
  const chartMax = Math.ceil((superior + 10) / 2) * 2;
  const bands: NormBand[] = [
    { tier: 'very-poor', min: chartMin, max: poor },
    { tier: 'poor', min: poor, max: fair },
    { tier: 'fair', min: fair, max: good },
    { tier: 'good', min: good, max: excellent },
    { tier: 'excellent', min: excellent, max: superior },
    { tier: 'superior', min: superior, max: chartMax },
  ];
  return { ageBand, sex, thresholds, bands, chartMin, chartMax };
}

export function calcCooperVo2(distanceMeters: number): number {
  return (distanceMeters - 504.9) / 44.73;
}

export function calcRun15Vo2(timeMinutes: number): number {
  return 3.5 + 483 / timeMinutes;
}

export function calcRockportVo2(params: {
  weightKg: number;
  age: number;
  sex: Sex;
  timeMinutes: number;
  hrBpm: number;
}): number {
  const weightLb = kgToLb(params.weightKg);
  const sexFactor = params.sex === 'male' ? 1 : 0;
  return (
    132.853 -
    0.0769 * weightLb -
    0.3877 * params.age +
    6.315 * sexFactor -
    3.2649 * params.timeMinutes -
    0.1565 * params.hrBpm
  );
}

export function calcHrRatioVo2(hrMax: number, hrRest: number): number {
  return 15.3 * (hrMax / hrRest);
}

function interpolatePercentile(vo2: number, thresholds: readonly [number, number, number, number, number]): number {
  const [t10, t25, t50, t70, t90] = thresholds;
  // Piecewise linear across Cooper Institute percentile anchors
  if (vo2 < t10) {
    const low = Math.max(10, t10 - 10);
    return Math.max(1, Math.min(9, Math.round(1 + ((vo2 - low) / (t10 - low)) * 8)));
  }
  if (vo2 < t25) {
    return Math.round(10 + ((vo2 - t10) / (t25 - t10)) * 15);
  }
  if (vo2 < t50) {
    return Math.round(25 + ((vo2 - t25) / (t50 - t25)) * 25);
  }
  if (vo2 < t70) {
    return Math.round(50 + ((vo2 - t50) / (t70 - t50)) * 20);
  }
  if (vo2 < t90) {
    return Math.round(70 + ((vo2 - t70) / (t90 - t70)) * 20);
  }
  const high = t90 + 10;
  return Math.min(99, Math.round(90 + Math.min(1, (vo2 - t90) / (high - t90)) * 9));
}

export function estimateFitnessAge(vo2: number, sex: Sex): { fitnessAge: number; bound: 'low' | 'high' | null } {
  // Anchors at midpoints of the 'Good' band for each age decade center (25, 35, 45, 55, 65)
  const anchors: { age: number; vo2: number }[] = [
    { age: 25, vo2: (NORMS[sex]['20-29'][2] + NORMS[sex]['20-29'][3]) / 2 },
    { age: 35, vo2: (NORMS[sex]['30-39'][2] + NORMS[sex]['30-39'][3]) / 2 },
    { age: 45, vo2: (NORMS[sex]['40-49'][2] + NORMS[sex]['40-49'][3]) / 2 },
    { age: 55, vo2: (NORMS[sex]['50-59'][2] + NORMS[sex]['50-59'][3]) / 2 },
    { age: 65, vo2: (NORMS[sex]['60+'][2] + NORMS[sex]['60+'][3]) / 2 },
  ];

  // Above youngest anchor: extrapolate downward with gentle slope down to floor 20
  if (vo2 >= anchors[0].vo2) {
    const slope = (anchors[1].vo2 - anchors[0].vo2) / (anchors[1].age - anchors[0].age); // negative
    const est = anchors[0].age + (vo2 - anchors[0].vo2) / slope;
    if (est <= 20) return { fitnessAge: 20, bound: 'low' };
    return { fitnessAge: Math.round(est), bound: null };
  }

  // Below oldest anchor: extrapolate upward up to cap 80
  const last = anchors[anchors.length - 1];
  const prev = anchors[anchors.length - 2];
  if (vo2 <= last.vo2) {
    const slope = (last.vo2 - prev.vo2) / (last.age - prev.age); // negative
    const est = last.age + (vo2 - last.vo2) / slope;
    if (est >= 80) return { fitnessAge: 80, bound: 'high' };
    return { fitnessAge: Math.round(est), bound: null };
  }

  for (let i = 0; i < anchors.length - 1; i++) {
    const hi = anchors[i];
    const lo = anchors[i + 1];
    if (vo2 <= hi.vo2 && vo2 >= lo.vo2) {
      const frac = (hi.vo2 - vo2) / (hi.vo2 - lo.vo2);
      return { fitnessAge: Math.round(hi.age + frac * (lo.age - hi.age)), bound: null };
    }
  }

  return { fitnessAge: 45, bound: null };
}

export function classifyVo2(vo2: number, sex: Sex, age: number): FitnessClassification {
  const ageBand = getAgeBand(age);
  const normSet = getNormSet(sex, ageBand);
  const [poor, fair, good, excellent, superior] = normSet.thresholds;

  let tier: FitnessTier = 'very-poor';
  let deltaToNextTier: number | null = null;
  let nextTier: FitnessTier | null = null;

  if (vo2 >= superior) {
    tier = 'superior';
  } else if (vo2 >= excellent) {
    tier = 'excellent';
    nextTier = 'superior';
    deltaToNextTier = roundTo(superior - vo2, 1);
  } else if (vo2 >= good) {
    tier = 'good';
    nextTier = 'excellent';
    deltaToNextTier = roundTo(excellent - vo2, 1);
  } else if (vo2 >= fair) {
    tier = 'fair';
    nextTier = 'good';
    deltaToNextTier = roundTo(good - vo2, 1);
  } else if (vo2 >= poor) {
    tier = 'poor';
    nextTier = 'fair';
    deltaToNextTier = roundTo(fair - vo2, 1);
  } else {
    tier = 'very-poor';
    nextTier = 'poor';
    deltaToNextTier = roundTo(poor - vo2, 1);
  }

  const percentile = interpolatePercentile(vo2, normSet.thresholds);
  const ageEst = estimateFitnessAge(vo2, sex);

  return {
    tier,
    percentile,
    ageBand,
    usedYoungerNote: age < 20,
    fitnessAge: ageEst.fitnessAge,
    fitnessAgeBound: ageEst.bound,
    deltaToNextTier,
    nextTier,
    normSet,
  };
}

// Jack Daniels & Gilbert (1979) oxygen cost equations
export function danielsVo2AtVelocity(metersPerMin: number): number {
  return -4.6 + 0.182258 * metersPerMin + 0.000104 * metersPerMin * metersPerMin;
}

export function danielsPercentVo2Max(timeMinutes: number): number {
  return (
    0.8 +
    0.1894393 * Math.exp(-0.012778 * timeMinutes) +
    0.2989558 * Math.exp(-0.1932605 * timeMinutes)
  );
}

export function danielsVdot(distanceMeters: number, timeMinutes: number): number {
  return danielsVo2AtVelocity(distanceMeters / timeMinutes) / danielsPercentVo2Max(timeMinutes);
}

export function velocityForTargetVo2(targetVo2: number): number {
  const a = 0.000104;
  const b = 0.182258;
  const c = -(4.6 + targetVo2);
  const disc = b * b - 4 * a * c;
  if (disc <= 0) return 0;
  return (-b + Math.sqrt(disc)) / (2 * a);
}

export function predictRaceTimeSeconds(vdot: number, distanceMeters: number): number {
  // Binary search duration in minutes where danielsVdot(distanceMeters, t) === vdot
  // Note: danielsVdot is strictly decreasing as t increases in practical running ranges.
  let lo = Math.max(1, distanceMeters / 500); // faster than world record
  let hi = distanceMeters / 40; // very slow walk (~2.4 km/h)
  for (let i = 0; i < 64; i++) {
    const mid = (lo + hi) / 2;
    const est = danielsVdot(distanceMeters, mid);
    if (est > vdot) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return ((lo + hi) / 2) * 60;
}

export function buildRacePredictions(vdot: number): RacePrediction[] {
  return RACE_DISTANCES.map(({ id, meters }) => {
    const timeSeconds = predictRaceTimeSeconds(vdot, meters);
    const pacePerKmSeconds = timeSeconds / (meters / 1000);
    const pacePerMileSeconds = timeSeconds / (meters / METERS_PER_MILE);
    return {
      id,
      distanceMeters: meters,
      timeSeconds,
      pacePerKmSeconds,
      pacePerMileSeconds,
    };
  });
}

export function buildTrainingZones(vdot: number): TrainingZone[] {
  return ZONE_DEFS.map(({ id, minPct, maxPct }) => {
    const slowV = velocityForTargetVo2(vdot * minPct); // m/min
    const fastV = velocityForTargetVo2(vdot * maxPct); // m/min
    return {
      id,
      minPct,
      maxPct,
      slowPacePerKmSeconds: 60000 / slowV,
      fastPacePerKmSeconds: 60000 / fastV,
      slowPacePerMileSeconds: (60 * METERS_PER_MILE) / slowV,
      fastPacePerMileSeconds: (60 * METERS_PER_MILE) / fastV,
    };
  });
}

export function validateAndCompute(input: Vo2Input): ValidationOutcome {
  const issues: ValidationIssue[] = [];

  if (!Number.isFinite(input.age)) {
    issues.push({ field: 'age', code: 'invalidNumber' });
  } else if (input.age < BOUNDS.age.min || input.age > BOUNDS.age.max) {
    issues.push({ field: 'age', code: 'outOfRange', min: BOUNDS.age.min, max: BOUNDS.age.max });
  }

  let rawVo2 = Number.NaN;
  let effectiveHrMax: number | null = null;
  let hrReserve: number | null = null;

  if (input.protocol === 'cooper') {
    if (!Number.isFinite(input.cooperDistanceMeters)) {
      issues.push({ field: 'cooperDistanceMeters', code: 'invalidNumber' });
    } else if (
      input.cooperDistanceMeters < BOUNDS.cooperDistanceMeters.min ||
      input.cooperDistanceMeters > BOUNDS.cooperDistanceMeters.max
    ) {
      issues.push({
        field: 'cooperDistanceMeters',
        code: 'outOfRange',
        min: BOUNDS.cooperDistanceMeters.min,
        max: BOUNDS.cooperDistanceMeters.max,
      });
    } else {
      rawVo2 = calcCooperVo2(input.cooperDistanceMeters);
    }
  } else if (input.protocol === 'run15') {
    if (!Number.isFinite(input.run15Minutes) || !Number.isFinite(input.run15Seconds)) {
      issues.push({ field: 'run15Time', code: 'invalidNumber' });
    } else {
      const totalSeconds = input.run15Minutes * 60 + input.run15Seconds;
      if (
        input.run15Seconds < 0 ||
        input.run15Seconds >= 60 ||
        input.run15Minutes < 0 ||
        totalSeconds < BOUNDS.run15TotalSeconds.min ||
        totalSeconds > BOUNDS.run15TotalSeconds.max
      ) {
        issues.push({
          field: 'run15Time',
          code: 'outOfRange',
          min: BOUNDS.run15TotalSeconds.min / 60,
          max: BOUNDS.run15TotalSeconds.max / 60,
        });
      } else {
        rawVo2 = calcRun15Vo2(totalSeconds / 60);
      }
    }
  } else if (input.protocol === 'rockport') {
    let validRockport = true;
    if (!Number.isFinite(input.weightKg)) {
      issues.push({ field: 'weightKg', code: 'invalidNumber' });
      validRockport = false;
    } else if (input.weightKg < BOUNDS.weightKg.min || input.weightKg > BOUNDS.weightKg.max) {
      issues.push({
        field: 'weightKg',
        code: 'outOfRange',
        min: BOUNDS.weightKg.min,
        max: BOUNDS.weightKg.max,
      });
      validRockport = false;
    }

    if (!Number.isFinite(input.rockportMinutes) || !Number.isFinite(input.rockportSeconds)) {
      issues.push({ field: 'rockportTime', code: 'invalidNumber' });
      validRockport = false;
    } else {
      const totalSeconds = input.rockportMinutes * 60 + input.rockportSeconds;
      if (
        input.rockportSeconds < 0 ||
        input.rockportSeconds >= 60 ||
        input.rockportMinutes < 0 ||
        totalSeconds < BOUNDS.rockportTotalSeconds.min ||
        totalSeconds > BOUNDS.rockportTotalSeconds.max
      ) {
        issues.push({
          field: 'rockportTime',
          code: 'outOfRange',
          min: BOUNDS.rockportTotalSeconds.min / 60,
          max: BOUNDS.rockportTotalSeconds.max / 60,
        });
        validRockport = false;
      }
    }

    if (!Number.isFinite(input.rockportHrBpm)) {
      issues.push({ field: 'rockportHrBpm', code: 'invalidNumber' });
      validRockport = false;
    } else if (
      input.rockportHrBpm < BOUNDS.rockportHrBpm.min ||
      input.rockportHrBpm > BOUNDS.rockportHrBpm.max
    ) {
      issues.push({
        field: 'rockportHrBpm',
        code: 'outOfRange',
        min: BOUNDS.rockportHrBpm.min,
        max: BOUNDS.rockportHrBpm.max,
      });
      validRockport = false;
    }

    if (validRockport && Number.isFinite(input.age) && input.age >= BOUNDS.age.min && input.age <= BOUNDS.age.max) {
      const timeMinutes = (input.rockportMinutes * 60 + input.rockportSeconds) / 60;
      rawVo2 = calcRockportVo2({
        weightKg: input.weightKg,
        age: input.age,
        sex: input.sex,
        timeMinutes,
        hrBpm: input.rockportHrBpm,
      });
    }
  } else {
    let validHr = true;
    if (input.hrMaxMode === 'measured') {
      if (!Number.isFinite(input.measuredHrMax)) {
        issues.push({ field: 'measuredHrMax', code: 'invalidNumber' });
        validHr = false;
      } else if (
        input.measuredHrMax < BOUNDS.measuredHrMax.min ||
        input.measuredHrMax > BOUNDS.measuredHrMax.max
      ) {
        issues.push({
          field: 'measuredHrMax',
          code: 'outOfRange',
          min: BOUNDS.measuredHrMax.min,
          max: BOUNDS.measuredHrMax.max,
        });
        validHr = false;
      } else {
        effectiveHrMax = input.measuredHrMax;
      }
    } else if (Number.isFinite(input.age) && input.age >= BOUNDS.age.min && input.age <= BOUNDS.age.max) {
      effectiveHrMax = tanakaHrMax(input.age);
    } else {
      validHr = false;
    }

    if (!Number.isFinite(input.hrRest)) {
      issues.push({ field: 'hrRest', code: 'invalidNumber' });
      validHr = false;
    } else if (input.hrRest < BOUNDS.hrRest.min || input.hrRest > BOUNDS.hrRest.max) {
      issues.push({
        field: 'hrRest',
        code: 'outOfRange',
        min: BOUNDS.hrRest.min,
        max: BOUNDS.hrRest.max,
      });
      validHr = false;
    }

    if (validHr && effectiveHrMax !== null) {
      if (input.hrRest >= effectiveHrMax) {
        issues.push({ field: 'hrRest', code: 'hrRestMustBeLower' });
      } else {
        hrReserve = effectiveHrMax - input.hrRest;
        rawVo2 = calcHrRatioVo2(effectiveHrMax, input.hrRest);
      }
    }
  }

  if (issues.length > 0 || !Number.isFinite(rawVo2)) {
    return { ok: false, issues };
  }

  if (rawVo2 < BOUNDS.vo2Plausible.min || rawVo2 > BOUNDS.vo2Plausible.max) {
    return {
      ok: false,
      issues: [
        {
          field: 'vo2Range',
          code: 'vo2OutOfRange',
          min: BOUNDS.vo2Plausible.min,
          max: BOUNDS.vo2Plausible.max,
        },
      ],
    };
  }

  const vo2Max = roundTo(rawVo2, 1);
  const classification = classifyVo2(rawVo2, input.sex, input.age);
  const racePredictions = buildRacePredictions(rawVo2);
  const trainingZones = buildTrainingZones(rawVo2);

  const warnings: ('ageUnder20' | 'protocolEstimateNote')[] = [];
  if (input.age < 20) warnings.push('ageUnder20');
  if (input.protocol === 'hr-ratio') warnings.push('protocolEstimateNote');

  return {
    ok: true,
    result: {
      protocol: input.protocol,
      vo2Max,
      effectiveHrMax: effectiveHrMax !== null ? roundTo(effectiveHrMax, 1) : null,
      hrReserve: hrReserve !== null ? roundTo(hrReserve, 1) : null,
      classification,
      racePredictions,
      trainingZones,
      warnings,
    },
  };
}

export function formatDuration(totalSeconds: number): string {
  const rounded = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${minutes}:${pad(seconds)}`;
}

export function formatPace(secondsPerUnit: number): string {
  const rounded = Math.max(0, Math.round(secondsPerUnit));
  const minutes = Math.floor(rounded / 60);
  const seconds = rounded % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function csvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export type ExportLabels = {
  protocolName: string;
  tierName: string;
  sexName: string;
  summaryTitle: string;
  vo2Label: string;
  unitVo2: string;
  tierLabel: string;
  percentileLabel: string;
  fitnessAgeLabel: string;
  ageBandLabel: string;
  raceHeading: string;
  zoneHeading: string;
  distanceNames: Record<RaceDistanceId, string>;
  zoneNames: Record<TrainingZoneId, string>;
  paceUnit: string;
  disclaimer: string;
  colSection: string;
  colMetric: string;
  colValue: string;
  colDetail: string;
};

export function buildTextSummary(
  result: Vo2Result,
  unitSystem: UnitSystem,
  labels: ExportLabels,
): string {
  const ageStr =
    result.classification.fitnessAgeBound === 'low'
      ? `< ${result.classification.fitnessAge}`
      : result.classification.fitnessAgeBound === 'high'
        ? `> ${result.classification.fitnessAge}`
        : String(result.classification.fitnessAge);

  const lines = [
    labels.summaryTitle,
    `${labels.protocolName}`,
    `${labels.vo2Label}: ${result.vo2Max.toFixed(1)} ${labels.unitVo2}`,
    `${labels.tierLabel}: ${labels.tierName} (${labels.sexName}, ${labels.ageBandLabel} ${result.classification.ageBand})`,
    `${labels.percentileLabel}: ${result.classification.percentile}%`,
    `${labels.fitnessAgeLabel}: ${ageStr}`,
    '',
    labels.raceHeading,
    ...result.racePredictions.map((r) => {
      const pace = unitSystem === 'metric' ? r.pacePerKmSeconds : r.pacePerMileSeconds;
      return `- ${labels.distanceNames[r.id]}: ${formatDuration(r.timeSeconds)} (${formatPace(pace)} ${labels.paceUnit})`;
    }),
    '',
    labels.zoneHeading,
    ...result.trainingZones.map((z) => {
      const fast = unitSystem === 'metric' ? z.fastPacePerKmSeconds : z.fastPacePerMileSeconds;
      const slow = unitSystem === 'metric' ? z.slowPacePerKmSeconds : z.slowPacePerMileSeconds;
      return `- ${labels.zoneNames[z.id]} (${Math.round(z.minPct * 100)}-${Math.round(z.maxPct * 100)}%): ${formatPace(fast)}–${formatPace(slow)} ${labels.paceUnit}`;
    }),
    '',
    labels.disclaimer,
  ];
  return lines.join('\n');
}

export function buildCsvExport(
  result: Vo2Result,
  unitSystem: UnitSystem,
  labels: ExportLabels,
): string {
  const rows: (string | number)[][] = [
    [labels.colSection, labels.colMetric, labels.colValue, labels.colDetail],
    [labels.summaryTitle, labels.protocolName, `${result.vo2Max.toFixed(1)} ${labels.unitVo2}`, ''],
    [labels.summaryTitle, labels.tierLabel, labels.tierName, `${labels.sexName} ${result.classification.ageBand}`],
    [labels.summaryTitle, labels.percentileLabel, `${result.classification.percentile}%`, ''],
    [labels.summaryTitle, labels.fitnessAgeLabel, result.classification.fitnessAge, result.classification.fitnessAgeBound ?? ''],
  ];

  for (const r of result.racePredictions) {
    const pace = unitSystem === 'metric' ? r.pacePerKmSeconds : r.pacePerMileSeconds;
    rows.push([
      labels.raceHeading,
      labels.distanceNames[r.id],
      formatDuration(r.timeSeconds),
      `${formatPace(pace)} ${labels.paceUnit}`,
    ]);
  }

  for (const z of result.trainingZones) {
    const fast = unitSystem === 'metric' ? z.fastPacePerKmSeconds : z.fastPacePerMileSeconds;
    const slow = unitSystem === 'metric' ? z.slowPacePerKmSeconds : z.slowPacePerMileSeconds;
    rows.push([
      labels.zoneHeading,
      labels.zoneNames[z.id],
      `${formatPace(fast)}-${formatPace(slow)} ${labels.paceUnit}`,
      `${Math.round(z.minPct * 100)}-${Math.round(z.maxPct * 100)}%`,
    ]);
  }

  return rows.map((row) => row.map(csvCell).join(',')).join('\n');
}
