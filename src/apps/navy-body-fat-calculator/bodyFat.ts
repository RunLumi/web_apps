export type Sex = 'male' | 'female';
export type UnitSystem = 'metric' | 'imperial';

export type AceCategory = 'essential' | 'athletes' | 'fitness' | 'average' | 'aboveAverage';
export type FfmiCategory = 'belowAverage' | 'average' | 'aboveAverage' | 'excellent' | 'superior';
export type NavyStandardStatus =
  | 'withinAgeStandard'
  | 'exceedsAgeStandardWithinCap'
  | 'exceedsHardCap';
export type ConfidenceLevel = 'high' | 'moderate' | 'wide';
export type MethodId = 'navy' | 'army2023' | 'ymca' | 'deurenberg';
export type PresetId = 'balancedMale' | 'balancedFemale' | 'muscularMale' | 'recompFemale';
export type AgeBracketId = '17-21' | '22-29' | '30-39' | '40+';

export type ValidationError =
  | 'invalidNumber'
  | 'ageRange'
  | 'heightRange'
  | 'weightRange'
  | 'neckRange'
  | 'waistRange'
  | 'hipRange'
  | 'waistLessThanNeck'
  | 'sumLessThanNeck'
  | 'invalidBodyDensity';

export interface BodyFatInput {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  neckCm: number;
  waistCm: number;
  hipCm: number | null;
  targetBfPct: number;
}

export interface AceBand {
  category: AceCategory;
  min: number;
  max: number;
  color: string;
}

export interface MethodEstimate {
  id: MethodId;
  bodyFatPct: number;
  rawBodyFatPct: number;
  clamped: boolean;
  deltaFromNavy: number;
}

export interface NavyStandardResult {
  bracket: AgeBracketId;
  ageMaxPct: number;
  hardCapPct: number;
  marginPct: number;
  status: NavyStandardStatus;
}

export interface GoalResult {
  targetBfPct: number;
  targetWeightKg: number;
  targetWeightLb: number;
  targetFatMassKg: number;
  targetFatMassLb: number;
  weightDeltaKg: number;
  weightDeltaLb: number;
  direction: 'lose' | 'gain' | 'maintain';
}

export interface BodyFatResult {
  sex: Sex;
  age: number;
  heightCm: number;
  heightIn: number;
  weightKg: number;
  weightLb: number;
  neckCm: number;
  neckIn: number;
  waistCm: number;
  waistIn: number;
  hipCm: number | null;
  hipIn: number | null;
  navyBodyFatPct: number;
  army2023BodyFatPct: number;
  ymcaBodyFatPct: number;
  deurenbergBodyFatPct: number;
  methods: MethodEstimate[];
  methodMinPct: number;
  methodMaxPct: number;
  methodSpreadPct: number;
  methodAveragePct: number;
  confidence: ConfidenceLevel;
  fatMassKg: number;
  fatMassLb: number;
  leanBodyMassKg: number;
  leanBodyMassLb: number;
  bmi: number;
  ffmi: number;
  normalizedFfmi: number;
  ffmiCategory: FfmiCategory;
  aceCategory: AceCategory;
  aceBands: AceBand[];
  navyStandard: NavyStandardResult;
  goal: GoalResult;
}

export type CalculationOutput =
  | { ok: true; data: BodyFatResult }
  | { ok: false; error: ValidationError };

export const CM_PER_IN = 2.54;
export const KG_PER_LB = 0.45359237;

export const LIMITS = {
  minAge: 17,
  maxAge: 90,
  minHeightCm: 120,
  maxHeightCm: 230,
  minWeightKg: 30,
  maxWeightKg: 250,
  minNeckCm: 20,
  maxNeckCm: 65,
  minWaistCm: 45,
  maxWaistCm: 200,
  minHipCm: 60,
  maxHipCm: 200,
  minDisplayBf: 2,
  maxDisplayBf: 65,
} as const;

export const GOAL_RANGES: Record<Sex, { min: number; max: number; defaultPct: number }> = {
  male: { min: 10, max: 28, defaultPct: 14 },
  female: { min: 16, max: 36, defaultPct: 22 },
};

export const ACE_BANDS: Record<Sex, AceBand[]> = {
  male: [
    { category: 'essential', min: 2, max: 6, color: '#2563eb' },
    { category: 'athletes', min: 6, max: 14, color: '#059669' },
    { category: 'fitness', min: 14, max: 18, color: '#10b981' },
    { category: 'average', min: 18, max: 25, color: '#d97706' },
    { category: 'aboveAverage', min: 25, max: 40, color: '#dc2626' },
  ],
  female: [
    { category: 'essential', min: 10, max: 14, color: '#2563eb' },
    { category: 'athletes', min: 14, max: 21, color: '#059669' },
    { category: 'fitness', min: 21, max: 25, color: '#10b981' },
    { category: 'average', min: 25, max: 32, color: '#d97706' },
    { category: 'aboveAverage', min: 32, max: 48, color: '#dc2626' },
  ],
};

export const NAVY_AGE_STANDARDS: Record<
  Sex,
  { bracket: AgeBracketId; maxAge: number; maxPct: number }[]
> = {
  male: [
    { bracket: '17-21', maxAge: 21, maxPct: 22 },
    { bracket: '22-29', maxAge: 29, maxPct: 23 },
    { bracket: '30-39', maxAge: 39, maxPct: 24 },
    { bracket: '40+', maxAge: 150, maxPct: 26 },
  ],
  female: [
    { bracket: '17-21', maxAge: 21, maxPct: 33 },
    { bracket: '22-29', maxAge: 29, maxPct: 34 },
    { bracket: '30-39', maxAge: 39, maxPct: 35 },
    { bracket: '40+', maxAge: 150, maxPct: 36 },
  ],
};

export const PRESET_LIST: PresetId[] = [
  'balancedMale',
  'balancedFemale',
  'muscularMale',
  'recompFemale',
];

export const PRESET_PROFILES: Record<PresetId, BodyFatInput> = {
  balancedMale: {
    sex: 'male',
    age: 30,
    heightCm: 178,
    weightKg: 78,
    neckCm: 38,
    waistCm: 86,
    hipCm: null,
    targetBfPct: 14,
  },
  balancedFemale: {
    sex: 'female',
    age: 28,
    heightCm: 165,
    weightKg: 60,
    neckCm: 32,
    waistCm: 72,
    hipCm: 96,
    targetBfPct: 22,
  },
  muscularMale: {
    sex: 'male',
    age: 26,
    heightCm: 182,
    weightKg: 88,
    neckCm: 41,
    waistCm: 84,
    hipCm: null,
    targetBfPct: 11,
  },
  recompFemale: {
    sex: 'female',
    age: 36,
    heightCm: 162,
    weightKg: 72,
    neckCm: 34,
    waistCm: 86,
    hipCm: 106,
    targetBfPct: 28,
  },
};

export const DEFAULT_INPUT: BodyFatInput = PRESET_PROFILES.balancedMale;

export function cmToIn(cm: number): number {
  return cm / CM_PER_IN;
}

export function inToCm(inches: number): number {
  return inches * CM_PER_IN;
}

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function getAceCategory(bodyFatPct: number, sex: Sex): AceCategory {
  if (sex === 'male') {
    if (bodyFatPct < 6) return 'essential';
    if (bodyFatPct < 14) return 'athletes';
    if (bodyFatPct < 18) return 'fitness';
    if (bodyFatPct < 25) return 'average';
    return 'aboveAverage';
  }
  if (bodyFatPct < 14) return 'essential';
  if (bodyFatPct < 21) return 'athletes';
  if (bodyFatPct < 25) return 'fitness';
  if (bodyFatPct < 32) return 'average';
  return 'aboveAverage';
}

export function getAceColor(category: AceCategory): string {
  switch (category) {
    case 'essential':
      return '#2563eb';
    case 'athletes':
      return '#059669';
    case 'fitness':
      return '#10b981';
    case 'average':
      return '#d97706';
    case 'aboveAverage':
      return '#dc2626';
  }
}

export function getFfmiCategory(normalizedFfmi: number, sex: Sex): FfmiCategory {
  if (sex === 'male') {
    if (normalizedFfmi < 18) return 'belowAverage';
    if (normalizedFfmi < 20) return 'average';
    if (normalizedFfmi < 22) return 'aboveAverage';
    if (normalizedFfmi < 24) return 'excellent';
    return 'superior';
  }
  if (normalizedFfmi < 14) return 'belowAverage';
  if (normalizedFfmi < 16) return 'average';
  if (normalizedFfmi < 18) return 'aboveAverage';
  if (normalizedFfmi < 20) return 'excellent';
  return 'superior';
}

export function getNavyStandard(age: number, bodyFatPct: number, sex: Sex): NavyStandardResult {
  const table = NAVY_AGE_STANDARDS[sex];
  const row = table.find((item) => age <= item.maxAge) ?? table[table.length - 1];
  const hardCapPct = sex === 'male' ? 26 : 36;
  const status: NavyStandardStatus =
    bodyFatPct <= row.maxPct
      ? 'withinAgeStandard'
      : bodyFatPct <= hardCapPct
        ? 'exceedsAgeStandardWithinCap'
        : 'exceedsHardCap';

  return {
    bracket: row.bracket,
    ageMaxPct: row.maxPct,
    hardCapPct,
    marginPct: bodyFatPct - row.maxPct,
    status,
  };
}

export function getConfidenceLevel(spreadPct: number): ConfidenceLevel {
  if (spreadPct <= 4) return 'high';
  if (spreadPct <= 8) return 'moderate';
  return 'wide';
}

export function calculateGoalBodyFat(
  currentWeightKg: number,
  leanBodyMassKg: number,
  targetBfPct: number,
  sex: Sex,
): GoalResult {
  const bounds = GOAL_RANGES[sex];
  const safeTarget = clamp(targetBfPct, bounds.min, bounds.max);
  const targetWeightKg = leanBodyMassKg / (1 - safeTarget / 100);
  const targetFatMassKg = targetWeightKg - leanBodyMassKg;
  const weightDeltaKg = targetWeightKg - currentWeightKg;
  const direction: GoalResult['direction'] =
    Math.abs(weightDeltaKg) < 0.05 ? 'maintain' : weightDeltaKg < 0 ? 'lose' : 'gain';

  return {
    targetBfPct: safeTarget,
    targetWeightKg,
    targetWeightLb: kgToLb(targetWeightKg),
    targetFatMassKg,
    targetFatMassLb: kgToLb(targetFatMassKg),
    weightDeltaKg,
    weightDeltaLb: kgToLb(weightDeltaKg),
    direction,
  };
}

function normalizeMethod(
  id: MethodId,
  rawBodyFatPct: number,
  navyPct: number,
): MethodEstimate {
  const clampedPct = clamp(rawBodyFatPct, LIMITS.minDisplayBf, LIMITS.maxDisplayBf);
  return {
    id,
    bodyFatPct: clampedPct,
    rawBodyFatPct,
    clamped: Math.abs(clampedPct - rawBodyFatPct) > 0.001,
    deltaFromNavy: clampedPct - navyPct,
  };
}

/**
 * Pure calculation for US Navy (Hodgdon-Beckett 1984 Siri/density), US Army One-Site 2023
 * (Taylor-McClung), YMCA, and Deurenberg BMI-based body fat estimates.
 */
export function calculateBodyFat(input: BodyFatInput): CalculationOutput {
  const { sex, age, heightCm, weightKg, neckCm, waistCm, hipCm, targetBfPct } = input;

  if (
    !Number.isFinite(age) ||
    !Number.isFinite(heightCm) ||
    !Number.isFinite(weightKg) ||
    !Number.isFinite(neckCm) ||
    !Number.isFinite(waistCm) ||
    !Number.isFinite(targetBfPct)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (age < LIMITS.minAge || age > LIMITS.maxAge) {
    return { ok: false, error: 'ageRange' };
  }
  if (heightCm < LIMITS.minHeightCm || heightCm > LIMITS.maxHeightCm) {
    return { ok: false, error: 'heightRange' };
  }
  if (weightKg < LIMITS.minWeightKg || weightKg > LIMITS.maxWeightKg) {
    return { ok: false, error: 'weightRange' };
  }
  if (neckCm < LIMITS.minNeckCm || neckCm > LIMITS.maxNeckCm) {
    return { ok: false, error: 'neckRange' };
  }
  if (waistCm < LIMITS.minWaistCm || waistCm > LIMITS.maxWaistCm) {
    return { ok: false, error: 'waistRange' };
  }

  let validatedHipCm: number | null = null;
  if (sex === 'female') {
    if (hipCm === null || !Number.isFinite(hipCm)) {
      return { ok: false, error: 'invalidNumber' };
    }
    if (hipCm < LIMITS.minHipCm || hipCm > LIMITS.maxHipCm) {
      return { ok: false, error: 'hipRange' };
    }
    if (waistCm + hipCm <= neckCm) {
      return { ok: false, error: 'sumLessThanNeck' };
    }
    validatedHipCm = hipCm;
  } else if (waistCm <= neckCm) {
    return { ok: false, error: 'waistLessThanNeck' };
  }

  const heightIn = cmToIn(heightCm);
  const weightLb = kgToLb(weightKg);
  const neckIn = cmToIn(neckCm);
  const waistIn = cmToIn(waistCm);
  const hipIn = validatedHipCm !== null ? cmToIn(validatedHipCm) : null;

  // 1. US Navy Hodgdon & Beckett (1984) body density -> Siri equation (canonical cm)
  const density =
    sex === 'male'
      ? 1.0324 - 0.19077 * Math.log10(waistCm - neckCm) + 0.15456 * Math.log10(heightCm)
      : 1.29579 -
        0.35004 * Math.log10(waistCm + validatedHipCm! - neckCm) +
        0.221 * Math.log10(heightCm);

  if (!Number.isFinite(density) || density <= 0.85 || density >= 1.15) {
    return { ok: false, error: 'invalidBodyDensity' };
  }

  const navyRaw = 495 / density - 450;
  if (!Number.isFinite(navyRaw) || navyRaw < LIMITS.minDisplayBf || navyRaw > LIMITS.maxDisplayBf) {
    return { ok: false, error: 'invalidBodyDensity' };
  }

  // 2. US Army One-Site 2023 (Army Directive 2023-11, Taylor-McClung equations)
  const army2023Raw =
    sex === 'male'
      ? -26.97 - 0.12 * weightLb + 1.99 * waistIn
      : -9.15 - 0.015 * weightLb + 1.27 * waistIn;

  // 3. YMCA circumference-weight equation
  const ymcaRaw =
    sex === 'male'
      ? ((-98.42 + 4.15 * waistIn - 0.082 * weightLb) / weightLb) * 100
      : ((-76.76 + 4.15 * waistIn - 0.082 * weightLb) / weightLb) * 100;

  // 4. Deurenberg (1991) BMI-based comparison
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  const deurenbergRaw = 1.2 * bmi + 0.23 * age - 10.8 * (sex === 'male' ? 1 : 0) - 5.4;

  const methods: MethodEstimate[] = [
    normalizeMethod('navy', navyRaw, navyRaw),
    normalizeMethod('army2023', army2023Raw, navyRaw),
    normalizeMethod('ymca', ymcaRaw, navyRaw),
    normalizeMethod('deurenberg', deurenbergRaw, navyRaw),
  ];

  const methodValues = methods.map((m) => m.bodyFatPct);
  const methodMinPct = Math.min(...methodValues);
  const methodMaxPct = Math.max(...methodValues);
  const methodSpreadPct = methodMaxPct - methodMinPct;
  const methodAveragePct = methodValues.reduce((sum, v) => sum + v, 0) / methodValues.length;
  const confidence = getConfidenceLevel(methodSpreadPct);

  const fatMassKg = weightKg * (navyRaw / 100);
  const leanBodyMassKg = weightKg - fatMassKg;
  const ffmi = leanBodyMassKg / (heightM * heightM);
  const normalizedFfmi = ffmi + 6.1 * (1.8 - heightM);
  const aceCategory = getAceCategory(navyRaw, sex);
  const ffmiCategory = getFfmiCategory(normalizedFfmi, sex);
  const navyStandard = getNavyStandard(age, navyRaw, sex);
  const goal = calculateGoalBodyFat(weightKg, leanBodyMassKg, targetBfPct, sex);

  return {
    ok: true,
    data: {
      sex,
      age,
      heightCm,
      heightIn,
      weightKg,
      weightLb,
      neckCm,
      neckIn,
      waistCm,
      waistIn,
      hipCm: validatedHipCm,
      hipIn,
      navyBodyFatPct: navyRaw,
      army2023BodyFatPct: methods[1].bodyFatPct,
      ymcaBodyFatPct: methods[2].bodyFatPct,
      deurenbergBodyFatPct: methods[3].bodyFatPct,
      methods,
      methodMinPct,
      methodMaxPct,
      methodSpreadPct,
      methodAveragePct,
      confidence,
      fatMassKg,
      fatMassLb: kgToLb(fatMassKg),
      leanBodyMassKg,
      leanBodyMassLb: kgToLb(leanBodyMassKg),
      bmi,
      ffmi,
      normalizedFfmi,
      ffmiCategory,
      aceCategory,
      aceBands: ACE_BANDS[sex],
      navyStandard,
      goal,
    },
  };
}

export interface SummaryCopyPayload {
  title: string;
  profileLabel: string;
  sexName: string;
  ageFormatted: string;
  measurementsFormatted: string;
  navyLabel: string;
  navyValueFormatted: string;
  aceCategoryName: string;
  fatMassLabel: string;
  fatMassFormatted: string;
  lbmLabel: string;
  lbmFormatted: string;
  ffmiLabel: string;
  ffmiFormatted: string;
  comparisonLabel: string;
  armyLabel: string;
  armyValueFormatted: string;
  ymcaLabel: string;
  ymcaValueFormatted: string;
  deurenbergLabel: string;
  deurenbergValueFormatted: string;
  goalLabel: string;
  goalValueFormatted: string;
  navyStandardLabel: string;
  navyStandardValueFormatted: string;
}

export function buildSummaryText(p: SummaryCopyPayload): string {
  return [
    p.title,
    `${p.profileLabel}: ${p.sexName}, ${p.ageFormatted} · ${p.measurementsFormatted}`,
    `${p.navyLabel}: ${p.navyValueFormatted} (${p.aceCategoryName})`,
    `${p.fatMassLabel}: ${p.fatMassFormatted} | ${p.lbmLabel}: ${p.lbmFormatted}`,
    `${p.ffmiLabel}: ${p.ffmiFormatted}`,
    `${p.navyStandardLabel}: ${p.navyStandardValueFormatted}`,
    `${p.comparisonLabel}: ${p.armyLabel} ${p.armyValueFormatted} · ${p.ymcaLabel} ${p.ymcaValueFormatted} · ${p.deurenbergLabel} ${p.deurenbergValueFormatted}`,
    `${p.goalLabel}: ${p.goalValueFormatted}`,
  ].join('\n');
}
