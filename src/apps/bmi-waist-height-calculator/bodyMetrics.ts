export type UnitSystem = 'metric' | 'imperial';
export type BmiStandard = 'global' | 'asian';
export type Sex = 'male' | 'female';

export type BmiCategory =
  | 'underweight'
  | 'normal'
  | 'overweight'
  | 'obese1'
  | 'obese2'
  | 'obese3';

export type WhtrCategory = 'veryLow' | 'healthy' | 'increased' | 'high';
export type PonderalCategory = 'low' | 'typical' | 'elevated';
export type BriCategory = 'low' | 'healthy' | 'increased' | 'high';
export type WhrCategory = 'low' | 'moderate' | 'high';

export type PresetId = 'balancedAdult' | 'tallAthlete' | 'petiteWoman' | 'centralRisk';

export type BodyMetricsError =
  | 'invalidNumber'
  | 'heightRange'
  | 'weightRange'
  | 'waistRange'
  | 'hipRange';

export interface BodyMetricsInput {
  heightCm: number;
  weightKg: number;
  waistCm: number;
  hipCm: number | null;
  sex: Sex;
  standard: BmiStandard;
}

export interface BmiBand {
  category: BmiCategory;
  min: number;
  max: number | null;
  color: string;
}

export interface WhtrBand {
  category: WhtrCategory;
  min: number;
  max: number | null;
  color: string;
}

export interface BodyMetricsResult {
  heightCm: number;
  heightIn: number;
  weightKg: number;
  weightLb: number;
  waistCm: number;
  waistIn: number;
  hipCm: number | null;
  hipIn: number | null;
  sex: Sex;
  standard: BmiStandard;

  bmi: number;
  bmiCategory: BmiCategory;
  bmiGlobalCategory: BmiCategory;
  bmiAsianCategory: BmiCategory;
  bmiBands: readonly BmiBand[];

  newBmi: number;
  newBmiDelta: number;
  newBmiCategory: BmiCategory;

  whtr: number;
  whtrCategory: WhtrCategory;
  whtrBands: readonly WhtrBand[];

  ponderalIndex: number;
  ponderalCategory: PonderalCategory;

  bri: number;
  briCategory: BriCategory;

  whr: number | null;
  whrCategory: WhrCategory | null;

  healthyWeightMinKg: number;
  healthyWeightMaxKg: number;
  healthyWeightMinLb: number;
  healthyWeightMaxLb: number;
  weightDeltaToHealthyKg: number;
  weightDeltaToHealthyLb: number;

  targetWaistMinCm: number;
  targetWaistMaxCm: number;
  targetWaistMinIn: number;
  targetWaistMaxIn: number;
  halfHeightCm: number;
  halfHeightIn: number;
  waistDeltaToHealthyCm: number;
  waistDeltaToHealthyIn: number;

  disagreementFlag: boolean;
}

export type BodyMetricsOutput =
  | { ok: true; data: BodyMetricsResult }
  | { ok: false; error: BodyMetricsError };

export const CM_PER_INCH = 2.54;
export const INCHES_PER_FOOT = 12;
export const KG_PER_LB = 0.45359237;

export const LIMITS = {
  minHeightCm: 100,
  maxHeightCm: 250,
  minWeightKg: 25,
  maxWeightKg: 350,
  minWaistCm: 40,
  maxWaistCm: 200,
  minHipCm: 50,
  maxHipCm: 220,
} as const;

export const BMI_BANDS_GLOBAL: readonly BmiBand[] = [
  { category: 'underweight', min: 0, max: 18.5, color: '#3b82f6' },
  { category: 'normal', min: 18.5, max: 25.0, color: '#10b981' },
  { category: 'overweight', min: 25.0, max: 30.0, color: '#f59e0b' },
  { category: 'obese1', min: 30.0, max: 35.0, color: '#f97316' },
  { category: 'obese2', min: 35.0, max: 40.0, color: '#ef4444' },
  { category: 'obese3', min: 40.0, max: null, color: '#b91c1c' },
] as const;

export const BMI_BANDS_ASIAN: readonly BmiBand[] = [
  { category: 'underweight', min: 0, max: 18.5, color: '#3b82f6' },
  { category: 'normal', min: 18.5, max: 23.0, color: '#10b981' },
  { category: 'overweight', min: 23.0, max: 25.0, color: '#f59e0b' },
  { category: 'obese1', min: 25.0, max: 30.0, color: '#f97316' },
  { category: 'obese2', min: 30.0, max: null, color: '#ef4444' },
] as const;

export const WHTR_BANDS: readonly WhtrBand[] = [
  { category: 'veryLow', min: 0, max: 0.4, color: '#3b82f6' },
  { category: 'healthy', min: 0.4, max: 0.5, color: '#10b981' },
  { category: 'increased', min: 0.5, max: 0.6, color: '#f59e0b' },
  { category: 'high', min: 0.6, max: null, color: '#ef4444' },
] as const;

export const DEFAULT_INPUT: BodyMetricsInput = {
  heightCm: 175,
  weightKg: 72,
  waistCm: 82,
  hipCm: 98,
  sex: 'male',
  standard: 'global',
};

export const PRESET_LIST: readonly PresetId[] = [
  'balancedAdult',
  'tallAthlete',
  'petiteWoman',
  'centralRisk',
] as const;

export const PRESET_PROFILES: Record<PresetId, BodyMetricsInput> = {
  balancedAdult: {
    heightCm: 175,
    weightKg: 72,
    waistCm: 82,
    hipCm: 98,
    sex: 'male',
    standard: 'global',
  },
  tallAthlete: {
    heightCm: 192,
    weightKg: 90,
    waistCm: 84,
    hipCm: 102,
    sex: 'male',
    standard: 'global',
  },
  petiteWoman: {
    heightCm: 156,
    weightKg: 54,
    waistCm: 70,
    hipCm: 92,
    sex: 'female',
    standard: 'asian',
  },
  centralRisk: {
    heightCm: 170,
    weightKg: 74,
    waistCm: 93,
    hipCm: 98,
    sex: 'male',
    standard: 'global',
  },
};

export function cmToIn(cm: number): number {
  return cm / CM_PER_INCH;
}

export function inToCm(inches: number): number {
  return inches * CM_PER_INCH;
}

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

export function cmToFtIn(cm: number): { feet: number; inches: number } {
  const totalInches = cm / CM_PER_INCH;
  let feet = Math.floor(totalInches / INCHES_PER_FOOT);
  let inches = Math.round((totalInches - feet * INCHES_PER_FOOT) * 10) / 10;
  if (inches >= INCHES_PER_FOOT) {
    feet += 1;
    inches = 0;
  }
  return { feet, inches };
}

export function ftInToCm(feet: number, inches: number): number {
  return (feet * INCHES_PER_FOOT + inches) * CM_PER_INCH;
}

export function classifyBmi(bmi: number, standard: BmiStandard): BmiCategory {
  if (standard === 'asian') {
    if (bmi < 18.5) return 'underweight';
    if (bmi < 23.0) return 'normal';
    if (bmi < 25.0) return 'overweight';
    if (bmi < 30.0) return 'obese1';
    return 'obese2';
  }
  if (bmi < 18.5) return 'underweight';
  if (bmi < 25.0) return 'normal';
  if (bmi < 30.0) return 'overweight';
  if (bmi < 35.0) return 'obese1';
  if (bmi < 40.0) return 'obese2';
  return 'obese3';
}

export function classifyWhtr(whtr: number): WhtrCategory {
  if (whtr < 0.4) return 'veryLow';
  if (whtr < 0.5) return 'healthy';
  if (whtr < 0.6) return 'increased';
  return 'high';
}

export function classifyPonderalIndex(pi: number): PonderalCategory {
  if (pi < 11.0) return 'low';
  if (pi <= 14.0) return 'typical';
  return 'elevated';
}

export function classifyBri(bri: number): BriCategory {
  if (bri < 2.5) return 'low';
  if (bri < 5.0) return 'healthy';
  if (bri < 6.9) return 'increased';
  return 'high';
}

export function classifyWhr(whr: number, sex: Sex): WhrCategory {
  if (sex === 'male') {
    if (whr < 0.9) return 'low';
    if (whr < 1.0) return 'moderate';
    return 'high';
  }
  if (whr < 0.8) return 'low';
  if (whr < 0.85) return 'moderate';
  return 'high';
}

export function computeBri(heightCm: number, waistCm: number): number {
  const heightM = heightCm / 100;
  const waistM = waistCm / 100;
  const ratio = waistM / (Math.PI * heightM);
  const radicand = Math.max(0, 1 - ratio * ratio);
  return 364.2 - 365.5 * Math.sqrt(radicand);
}

export function getBmiColor(category: BmiCategory): string {
  switch (category) {
    case 'underweight':
      return '#2563eb';
    case 'normal':
      return '#059669';
    case 'overweight':
      return '#d97706';
    case 'obese1':
      return '#ea580c';
    case 'obese2':
      return '#dc2626';
    case 'obese3':
      return '#991b1b';
  }
}

export function getWhtrColor(category: WhtrCategory): string {
  switch (category) {
    case 'veryLow':
      return '#2563eb';
    case 'healthy':
      return '#059669';
    case 'increased':
      return '#d97706';
    case 'high':
      return '#dc2626';
  }
}

export function calculateBodyMetrics(input: BodyMetricsInput): BodyMetricsOutput {
  const { heightCm, weightKg, waistCm, hipCm, sex, standard } = input;

  if (
    !Number.isFinite(heightCm) ||
    !Number.isFinite(weightKg) ||
    !Number.isFinite(waistCm) ||
    (hipCm !== null && !Number.isFinite(hipCm))
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (heightCm < LIMITS.minHeightCm || heightCm > LIMITS.maxHeightCm) {
    return { ok: false, error: 'heightRange' };
  }
  if (weightKg < LIMITS.minWeightKg || weightKg > LIMITS.maxWeightKg) {
    return { ok: false, error: 'weightRange' };
  }
  if (waistCm < LIMITS.minWaistCm || waistCm > LIMITS.maxWaistCm) {
    return { ok: false, error: 'waistRange' };
  }
  if (hipCm !== null && (hipCm < LIMITS.minHipCm || hipCm > LIMITS.maxHipCm)) {
    return { ok: false, error: 'hipRange' };
  }

  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  const bmiGlobalCategory = classifyBmi(bmi, 'global');
  const bmiAsianCategory = classifyBmi(bmi, 'asian');
  const bmiCategory = standard === 'asian' ? bmiAsianCategory : bmiGlobalCategory;
  const bmiBands = standard === 'asian' ? BMI_BANDS_ASIAN : BMI_BANDS_GLOBAL;

  const newBmi = (1.3 * weightKg) / Math.pow(heightM, 2.5);
  const newBmiDelta = newBmi - bmi;
  const newBmiCategory = classifyBmi(newBmi, standard);

  const whtr = waistCm / heightCm;
  const whtrCategory = classifyWhtr(whtr);

  const ponderalIndex = weightKg / (heightM * heightM * heightM);
  const ponderalCategory = classifyPonderalIndex(ponderalIndex);

  const bri = computeBri(heightCm, waistCm);
  const briCategory = classifyBri(bri);

  const whr = hipCm !== null ? waistCm / hipCm : null;
  const whrCategory = whr !== null ? classifyWhr(whr, sex) : null;

  const healthyBmiMax = standard === 'asian' ? 22.9 : 24.9;
  const healthyWeightMinKg = 18.5 * heightM * heightM;
  const healthyWeightMaxKg = healthyBmiMax * heightM * heightM;

  let weightDeltaToHealthyKg = 0;
  if (weightKg > healthyWeightMaxKg) {
    weightDeltaToHealthyKg = healthyWeightMaxKg - weightKg;
  } else if (weightKg < healthyWeightMinKg) {
    weightDeltaToHealthyKg = healthyWeightMinKg - weightKg;
  }

  const targetWaistMinCm = 0.4 * heightCm;
  const targetWaistMaxCm = 0.49 * heightCm;
  const halfHeightCm = 0.5 * heightCm;

  let waistDeltaToHealthyCm = 0;
  if (waistCm > targetWaistMaxCm) {
    waistDeltaToHealthyCm = targetWaistMaxCm - waistCm;
  } else if (waistCm < targetWaistMinCm) {
    waistDeltaToHealthyCm = targetWaistMinCm - waistCm;
  }

  const bmiHealthy = bmiCategory === 'normal';
  const whtrHealthy = whtrCategory === 'healthy';
  const disagreementFlag = bmiHealthy !== whtrHealthy;

  return {
    ok: true,
    data: {
      heightCm,
      heightIn: cmToIn(heightCm),
      weightKg,
      weightLb: kgToLb(weightKg),
      waistCm,
      waistIn: cmToIn(waistCm),
      hipCm,
      hipIn: hipCm !== null ? cmToIn(hipCm) : null,
      sex,
      standard,
      bmi,
      bmiCategory,
      bmiGlobalCategory,
      bmiAsianCategory,
      bmiBands,
      newBmi,
      newBmiDelta,
      newBmiCategory,
      whtr,
      whtrCategory,
      whtrBands: WHTR_BANDS,
      ponderalIndex,
      ponderalCategory,
      bri,
      briCategory,
      whr,
      whrCategory,
      healthyWeightMinKg,
      healthyWeightMaxKg,
      healthyWeightMinLb: kgToLb(healthyWeightMinKg),
      healthyWeightMaxLb: kgToLb(healthyWeightMaxKg),
      weightDeltaToHealthyKg,
      weightDeltaToHealthyLb: kgToLb(weightDeltaToHealthyKg),
      targetWaistMinCm,
      targetWaistMaxCm,
      targetWaistMinIn: cmToIn(targetWaistMinCm),
      targetWaistMaxIn: cmToIn(targetWaistMaxCm),
      halfHeightCm,
      halfHeightIn: cmToIn(halfHeightCm),
      waistDeltaToHealthyCm,
      waistDeltaToHealthyIn: cmToIn(waistDeltaToHealthyCm),
      disagreementFlag,
    },
  };
}

export interface SummaryLabels {
  title: string;
  standardLabel: string;
  standardName: string;
  measurementsLabel: string;
  bmiLabel: string;
  bmiCategoryName: string;
  newBmiLabel: string;
  whtrLabel: string;
  whtrCategoryName: string;
  ponderalLabel: string;
  briLabel: string;
  whrLabel: string;
  whrCategoryName: string;
  healthyWeightLabel: string;
  targetWaistLabel: string;
  halfHeightLabel: string;
  weightUnit: string;
  lengthUnit: string;
  heightFormatted: string;
  weightFormatted: string;
  waistFormatted: string;
  hipFormatted: string | null;
  healthyWeightRangeFormatted: string;
  targetWaistRangeFormatted: string;
  halfHeightFormatted: string;
  bmiFormatted: string;
  newBmiFormatted: string;
  whtrFormatted: string;
  ponderalFormatted: string;
  briFormatted: string;
  whrFormatted: string | null;
}

export function buildSummaryText(labels: SummaryLabels): string {
  const lines: string[] = [
    labels.title,
    `${labels.standardLabel}: ${labels.standardName}`,
    `${labels.measurementsLabel}: ${labels.heightFormatted} | ${labels.weightFormatted} | ${labels.waistFormatted}${labels.hipFormatted ? ` | ${labels.hipFormatted}` : ''}`,
    `${labels.bmiLabel}: ${labels.bmiFormatted} (${labels.bmiCategoryName})`,
    `${labels.newBmiLabel}: ${labels.newBmiFormatted}`,
    `${labels.whtrLabel}: ${labels.whtrFormatted} (${labels.whtrCategoryName})`,
    `${labels.ponderalLabel}: ${labels.ponderalFormatted} kg/m³`,
    `${labels.briLabel}: ${labels.briFormatted}`,
  ];
  if (labels.whrFormatted !== null) {
    lines.push(`${labels.whrLabel}: ${labels.whrFormatted} (${labels.whrCategoryName})`);
  }
  lines.push(`${labels.healthyWeightLabel}: ${labels.healthyWeightRangeFormatted} ${labels.weightUnit}`);
  lines.push(`${labels.targetWaistLabel}: ${labels.targetWaistRangeFormatted} ${labels.lengthUnit}`);
  lines.push(`${labels.halfHeightLabel}: ${labels.halfHeightFormatted} ${labels.lengthUnit}`);
  return lines.join('\n');
}
