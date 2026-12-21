export type Species = 'dog' | 'cat';
export type WeightUnit = 'kg' | 'lb';
export type DryEnergyUnit = 'kcal_per_cup' | 'kcal_per_100g' | 'kcal_per_kg';
export type WetUnitType = 'can' | 'pouch';
export type MealsPerDay = 1 | 2 | 3 | 4;

export type DogLifeStageId =
  | 'neutered_adult'
  | 'intact_adult'
  | 'weight_loss'
  | 'inactive'
  | 'senior'
  | 'puppy_under_4m'
  | 'puppy_4_12m'
  | 'active'
  | 'working';

export type CatLifeStageId =
  | 'neutered_adult'
  | 'intact_adult'
  | 'weight_loss'
  | 'senior'
  | 'kitten'
  | 'active';

export type LifeStageId = DogLifeStageId | CatLifeStageId;

export type PresetId =
  | 'dog-medium-neutered'
  | 'dog-weight-loss'
  | 'dog-active-sport'
  | 'cat-indoor-neutered'
  | 'cat-weight-loss';

export interface LifeStageSpec {
  id: LifeStageId;
  species: Species;
  factor: number;
}

export const DOG_LIFE_STAGES: readonly LifeStageSpec[] = [
  { id: 'neutered_adult', species: 'dog', factor: 1.6 },
  { id: 'intact_adult', species: 'dog', factor: 1.8 },
  { id: 'weight_loss', species: 'dog', factor: 1.0 },
  { id: 'inactive', species: 'dog', factor: 1.3 },
  { id: 'senior', species: 'dog', factor: 1.4 },
  { id: 'puppy_under_4m', species: 'dog', factor: 3.0 },
  { id: 'puppy_4_12m', species: 'dog', factor: 2.0 },
  { id: 'active', species: 'dog', factor: 2.5 },
  { id: 'working', species: 'dog', factor: 4.0 },
];

export const CAT_LIFE_STAGES: readonly LifeStageSpec[] = [
  { id: 'neutered_adult', species: 'cat', factor: 1.2 },
  { id: 'intact_adult', species: 'cat', factor: 1.4 },
  { id: 'weight_loss', species: 'cat', factor: 0.8 },
  { id: 'senior', species: 'cat', factor: 1.1 },
  { id: 'kitten', species: 'cat', factor: 2.5 },
  { id: 'active', species: 'cat', factor: 1.6 },
];

export const KG_TO_LB = 2.2046226218487757;
export const DAYS_PER_MONTH = 30;

export const BOUNDS = {
  minWeightKg: 0.2,
  maxWeightKg: 120,
  minWeightLb: 0.4,
  maxWeightLb: 265,
  minMerFactor: 0.7,
  maxMerFactor: 5.0,
  minDryKcalCup: 100,
  maxDryKcalCup: 1200,
  minDryKcal100g: 150,
  maxDryKcal100g: 650,
  minDryKcalKg: 1500,
  maxDryKcalKg: 6500,
  minGramsPerCup: 30,
  maxGramsPerCup: 250,
  minWetKcalUnit: 10,
  maxWetKcalUnit: 1500,
  minWetUnitsPerDay: 0,
  maxWetUnitsPerDay: 20,
  minTreatPct: 0,
  maxTreatPct: 15,
  minBagWeightKg: 0.1,
  maxBagWeightKg: 50,
  minBagWeightLb: 0.2,
  maxBagWeightLb: 110,
  minPrice: 0,
  maxPrice: 10000,
} as const;

export type ValidationErrorKey =
  | 'errCurrentWeight'
  | 'errTargetWeight'
  | 'errMerFactor'
  | 'errDryKcal'
  | 'errGramsPerCup'
  | 'errWetKcalUnit'
  | 'errWetUnitsPerDay'
  | 'errTreatPct'
  | 'errBagWeight'
  | 'errBagPrice'
  | 'errWetPrice';

export interface CalculatorInput {
  species: Species;
  weightUnit: WeightUnit;
  currentWeight: number;
  useTargetWeight: boolean;
  targetWeight: number;
  lifeStage: LifeStageId;
  merFactor: number;
  dryEnergyUnit: DryEnergyUnit;
  dryKcalValue: number;
  gramsPerCup: number;
  wetEnabled: boolean;
  wetUnitType: WetUnitType;
  wetKcalPerUnit: number;
  wetUnitsPerDay: number;
  wetPricePerUnit: number;
  treatBudgetPct: number;
  mealsPerDay: MealsPerDay;
  bagWeight: number;
  bagPrice: number;
}

export interface TransitionStage {
  dayRangeKey: 'transDays12' | 'transDays34' | 'transDays56' | 'transDay7Plus';
  newPct: number;
  oldPct: number;
  newGramsPerDay: number;
  oldGramsPerDay: number;
  newGramsPerMeal: number;
  oldGramsPerMeal: number;
  newCupsPerMeal: number;
  oldCupsPerMeal: number;
}

export interface CalculationResult {
  species: Species;
  weightUnit: WeightUnit;
  currentWeightKg: number;
  effectiveWeightKg: number;
  targetWeightKg: number | null;
  weightDiffKg: number;
  weightDiffPct: number;
  isLargeWeightShift: boolean;
  rerCurrentKcal: number;
  rerKcal: number;
  merFactor: number;
  merKcal: number;
  treatBudgetPct: number;
  treatKcal: number;
  mealsBudgetKcal: number;
  dryKcalPerGram: number;
  dryKcalPerCup: number;
  dryKcalPer100g: number;
  dryKcalPerKg: number;
  wetKcalTotal: number;
  dryKcalRemaining: number;
  wetExceedsBudget: boolean;
  wetExcessKcal: number;
  totalAllocatedKcal: number;
  dryGramsPerDay: number;
  dryCupsPerDay: number;
  dryGramsPerMeal: number;
  dryCupsPerMeal: number;
  dryKcalPerMeal: number;
  wetUnitsPerMeal: number;
  wetKcalPerMeal: number;
  totalKcalPerMeal: number;
  mealsPerDay: MealsPerDay;
  shareDryPct: number;
  shareWetPct: number;
  shareTreatPct: number;
  bagWeightGrams: number;
  bagDays: number | null;
  bagsPerMonth: number | null;
  dryDailyCost: number;
  dryMonthlyCost: number;
  wetDailyCost: number;
  wetMonthlyCost: number;
  totalMonthlyCost: number;
  transitionSchedule: TransitionStage[];
}

export const DEFAULT_INPUT: CalculatorInput = {
  species: 'dog',
  weightUnit: 'kg',
  currentWeight: 10,
  useTargetWeight: false,
  targetWeight: 10,
  lifeStage: 'neutered_adult',
  merFactor: 1.6,
  dryEnergyUnit: 'kcal_per_cup',
  dryKcalValue: 360,
  gramsPerCup: 100,
  wetEnabled: false,
  wetUnitType: 'pouch',
  wetKcalPerUnit: 85,
  wetUnitsPerDay: 1,
  wetPricePerUnit: 0,
  treatBudgetPct: 10,
  mealsPerDay: 2,
  bagWeight: 12,
  bagPrice: 48,
};

export const PRESET_ORDER: readonly PresetId[] = [
  'dog-medium-neutered',
  'dog-weight-loss',
  'dog-active-sport',
  'cat-indoor-neutered',
  'cat-weight-loss',
];

export const PRESETS: Record<PresetId, Partial<CalculatorInput>> = {
  'dog-medium-neutered': {
    species: 'dog',
    weightUnit: 'kg',
    currentWeight: 10,
    useTargetWeight: false,
    targetWeight: 10,
    lifeStage: 'neutered_adult',
    merFactor: 1.6,
    dryEnergyUnit: 'kcal_per_cup',
    dryKcalValue: 360,
    gramsPerCup: 100,
    wetEnabled: false,
    wetUnitType: 'pouch',
    wetKcalPerUnit: 85,
    wetUnitsPerDay: 1,
    wetPricePerUnit: 0,
    treatBudgetPct: 10,
    mealsPerDay: 2,
    bagWeight: 12,
    bagPrice: 48,
  },
  'dog-weight-loss': {
    species: 'dog',
    weightUnit: 'kg',
    currentWeight: 28,
    useTargetWeight: true,
    targetWeight: 23,
    lifeStage: 'weight_loss',
    merFactor: 1.0,
    dryEnergyUnit: 'kcal_per_cup',
    dryKcalValue: 320,
    gramsPerCup: 95,
    wetEnabled: true,
    wetUnitType: 'can',
    wetKcalPerUnit: 180,
    wetUnitsPerDay: 0.5,
    wetPricePerUnit: 2.5,
    treatBudgetPct: 8,
    mealsPerDay: 2,
    bagWeight: 10,
    bagPrice: 54,
  },
  'dog-active-sport': {
    species: 'dog',
    weightUnit: 'kg',
    currentWeight: 22,
    useTargetWeight: false,
    targetWeight: 22,
    lifeStage: 'active',
    merFactor: 2.5,
    dryEnergyUnit: 'kcal_per_kg',
    dryKcalValue: 4100,
    gramsPerCup: 105,
    wetEnabled: false,
    wetUnitType: 'can',
    wetKcalPerUnit: 250,
    wetUnitsPerDay: 1,
    wetPricePerUnit: 0,
    treatBudgetPct: 10,
    mealsPerDay: 2,
    bagWeight: 15,
    bagPrice: 72,
  },
  'cat-indoor-neutered': {
    species: 'cat',
    weightUnit: 'kg',
    currentWeight: 4.5,
    useTargetWeight: false,
    targetWeight: 4.5,
    lifeStage: 'neutered_adult',
    merFactor: 1.2,
    dryEnergyUnit: 'kcal_per_100g',
    dryKcalValue: 375,
    gramsPerCup: 95,
    wetEnabled: true,
    wetUnitType: 'pouch',
    wetKcalPerUnit: 70,
    wetUnitsPerDay: 1,
    wetPricePerUnit: 1.2,
    treatBudgetPct: 10,
    mealsPerDay: 3,
    bagWeight: 4,
    bagPrice: 32,
  },
  'cat-weight-loss': {
    species: 'cat',
    weightUnit: 'kg',
    currentWeight: 6.2,
    useTargetWeight: true,
    targetWeight: 4.8,
    lifeStage: 'weight_loss',
    merFactor: 0.8,
    dryEnergyUnit: 'kcal_per_100g',
    dryKcalValue: 330,
    gramsPerCup: 90,
    wetEnabled: true,
    wetUnitType: 'pouch',
    wetKcalPerUnit: 65,
    wetUnitsPerDay: 1,
    wetPricePerUnit: 1.2,
    treatBudgetPct: 5,
    mealsPerDay: 3,
    bagWeight: 3.5,
    bagPrice: 34,
  },
};

export function lbToKg(lb: number): number {
  return lb / KG_TO_LB;
}

export function kgToLb(kg: number): number {
  return kg * KG_TO_LB;
}

export function toKg(value: number, unit: WeightUnit): number {
  return unit === 'lb' ? lbToKg(value) : value;
}

export function fromKg(kg: number, unit: WeightUnit): number {
  return unit === 'lb' ? kgToLb(kg) : kg;
}

export function getLifeStages(species: Species): readonly LifeStageSpec[] {
  return species === 'dog' ? DOG_LIFE_STAGES : CAT_LIFE_STAGES;
}

export function getLifeStageFactor(species: Species, stageId: LifeStageId): number {
  const list = getLifeStages(species);
  const found = list.find((item) => item.id === stageId);
  return found ? found.factor : list[0].factor;
}

export function computeRer(weightKg: number): number {
  return 70 * Math.pow(weightKg, 0.75);
}

export function convertDryEnergyValue(
  value: number,
  fromUnit: DryEnergyUnit,
  toUnit: DryEnergyUnit,
  gramsPerCup: number,
): number {
  if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(gramsPerCup) || gramsPerCup <= 0) {
    return value;
  }
  let kcalPerGram = 0;
  if (fromUnit === 'kcal_per_cup') kcalPerGram = value / gramsPerCup;
  else if (fromUnit === 'kcal_per_100g') kcalPerGram = value / 100;
  else kcalPerGram = value / 1000;

  if (toUnit === 'kcal_per_cup') return Number((kcalPerGram * gramsPerCup).toFixed(1));
  if (toUnit === 'kcal_per_100g') return Number((kcalPerGram * 100).toFixed(1));
  return Math.round(kcalPerGram * 1000);
}

export function getDryKcalBounds(unit: DryEnergyUnit): { min: number; max: number } {
  if (unit === 'kcal_per_cup') {
    return { min: BOUNDS.minDryKcalCup, max: BOUNDS.maxDryKcalCup };
  }
  if (unit === 'kcal_per_100g') {
    return { min: BOUNDS.minDryKcal100g, max: BOUNDS.maxDryKcal100g };
  }
  return { min: BOUNDS.minDryKcalKg, max: BOUNDS.maxDryKcalKg };
}

export function validateInput(input: CalculatorInput): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];
  const minW = input.weightUnit === 'lb' ? BOUNDS.minWeightLb : BOUNDS.minWeightKg;
  const maxW = input.weightUnit === 'lb' ? BOUNDS.maxWeightLb : BOUNDS.maxWeightKg;

  if (!Number.isFinite(input.currentWeight) || input.currentWeight < minW || input.currentWeight > maxW) {
    errors.push('errCurrentWeight');
  }

  if (input.useTargetWeight) {
    if (!Number.isFinite(input.targetWeight) || input.targetWeight < minW || input.targetWeight > maxW) {
      errors.push('errTargetWeight');
    }
  }

  if (
    !Number.isFinite(input.merFactor) ||
    input.merFactor < BOUNDS.minMerFactor ||
    input.merFactor > BOUNDS.maxMerFactor
  ) {
    errors.push('errMerFactor');
  }

  const dryBounds = getDryKcalBounds(input.dryEnergyUnit);
  if (
    !Number.isFinite(input.dryKcalValue) ||
    input.dryKcalValue < dryBounds.min ||
    input.dryKcalValue > dryBounds.max
  ) {
    errors.push('errDryKcal');
  }

  if (
    !Number.isFinite(input.gramsPerCup) ||
    input.gramsPerCup < BOUNDS.minGramsPerCup ||
    input.gramsPerCup > BOUNDS.maxGramsPerCup
  ) {
    errors.push('errGramsPerCup');
  }

  if (input.wetEnabled) {
    if (
      !Number.isFinite(input.wetKcalPerUnit) ||
      input.wetKcalPerUnit < BOUNDS.minWetKcalUnit ||
      input.wetKcalPerUnit > BOUNDS.maxWetKcalUnit
    ) {
      errors.push('errWetKcalUnit');
    }
    if (
      !Number.isFinite(input.wetUnitsPerDay) ||
      input.wetUnitsPerDay < BOUNDS.minWetUnitsPerDay ||
      input.wetUnitsPerDay > BOUNDS.maxWetUnitsPerDay
    ) {
      errors.push('errWetUnitsPerDay');
    }
    if (
      !Number.isFinite(input.wetPricePerUnit) ||
      input.wetPricePerUnit < BOUNDS.minPrice ||
      input.wetPricePerUnit > BOUNDS.maxPrice
    ) {
      errors.push('errWetPrice');
    }
  }

  if (
    !Number.isFinite(input.treatBudgetPct) ||
    input.treatBudgetPct < BOUNDS.minTreatPct ||
    input.treatBudgetPct > BOUNDS.maxTreatPct
  ) {
    errors.push('errTreatPct');
  }

  const minBag = input.weightUnit === 'lb' ? BOUNDS.minBagWeightLb : BOUNDS.minBagWeightKg;
  const maxBag = input.weightUnit === 'lb' ? BOUNDS.maxBagWeightLb : BOUNDS.maxBagWeightKg;
  if (!Number.isFinite(input.bagWeight) || input.bagWeight < minBag || input.bagWeight > maxBag) {
    errors.push('errBagWeight');
  }

  if (
    !Number.isFinite(input.bagPrice) ||
    input.bagPrice < BOUNDS.minPrice ||
    input.bagPrice > BOUNDS.maxPrice
  ) {
    errors.push('errBagPrice');
  }

  return errors;
}

export function buildTransitionSchedule(
  dryGramsPerDay: number,
  dryCupsPerDay: number,
  mealsPerDay: MealsPerDay,
): TransitionStage[] {
  const steps: Array<{
    dayRangeKey: TransitionStage['dayRangeKey'];
    newPct: number;
    oldPct: number;
  }> = [
    { dayRangeKey: 'transDays12', newPct: 25, oldPct: 75 },
    { dayRangeKey: 'transDays34', newPct: 50, oldPct: 50 },
    { dayRangeKey: 'transDays56', newPct: 75, oldPct: 25 },
    { dayRangeKey: 'transDay7Plus', newPct: 100, oldPct: 0 },
  ];

  return steps.map((step) => {
    const newGramsPerDay = (dryGramsPerDay * step.newPct) / 100;
    const oldGramsPerDay = (dryGramsPerDay * step.oldPct) / 100;
    const newGramsPerMeal = newGramsPerDay / mealsPerDay;
    const oldGramsPerMeal = oldGramsPerDay / mealsPerDay;
    const newCupsPerMeal = (dryCupsPerDay * step.newPct) / 100 / mealsPerDay;
    const oldCupsPerMeal = (dryCupsPerDay * step.oldPct) / 100 / mealsPerDay;
    return {
      dayRangeKey: step.dayRangeKey,
      newPct: step.newPct,
      oldPct: step.oldPct,
      newGramsPerDay,
      oldGramsPerDay,
      newGramsPerMeal,
      oldGramsPerMeal,
      newCupsPerMeal,
      oldCupsPerMeal,
    };
  });
}

export function calculatePetCalories(input: CalculatorInput): CalculationResult {
  const currentWeightKg = toKg(input.currentWeight, input.weightUnit);
  const targetWeightKg = input.useTargetWeight ? toKg(input.targetWeight, input.weightUnit) : null;
  const effectiveWeightKg = targetWeightKg ?? currentWeightKg;
  const weightDiffKg = effectiveWeightKg - currentWeightKg;
  const weightDiffPct = currentWeightKg > 0 ? (weightDiffKg / currentWeightKg) * 100 : 0;
  const isLargeWeightShift = Math.abs(weightDiffPct) > 20;

  const rerCurrentKcal = computeRer(currentWeightKg);
  const rerKcal = computeRer(effectiveWeightKg);
  const merKcal = rerKcal * input.merFactor;

  const treatKcal = (merKcal * input.treatBudgetPct) / 100;
  const mealsBudgetKcal = Math.max(0, merKcal - treatKcal);

  let dryKcalPerGram = 0;
  if (input.dryEnergyUnit === 'kcal_per_cup') {
    dryKcalPerGram = input.dryKcalValue / input.gramsPerCup;
  } else if (input.dryEnergyUnit === 'kcal_per_100g') {
    dryKcalPerGram = input.dryKcalValue / 100;
  } else {
    dryKcalPerGram = input.dryKcalValue / 1000;
  }

  const dryKcalPerCup = dryKcalPerGram * input.gramsPerCup;
  const dryKcalPer100g = dryKcalPerGram * 100;
  const dryKcalPerKg = dryKcalPerGram * 1000;

  const wetKcalTotal = input.wetEnabled ? input.wetKcalPerUnit * input.wetUnitsPerDay : 0;
  const wetExceedsBudget = input.wetEnabled && wetKcalTotal > mealsBudgetKcal;
  const wetExcessKcal = wetExceedsBudget ? wetKcalTotal - mealsBudgetKcal : 0;
  const dryKcalRemaining = Math.max(0, mealsBudgetKcal - wetKcalTotal);
  const totalAllocatedKcal = dryKcalRemaining + wetKcalTotal + treatKcal;

  const dryGramsPerDay = dryKcalPerGram > 0 ? dryKcalRemaining / dryKcalPerGram : 0;
  const dryCupsPerDay = dryKcalPerCup > 0 ? dryKcalRemaining / dryKcalPerCup : 0;
  const dryGramsPerMeal = dryGramsPerDay / input.mealsPerDay;
  const dryCupsPerMeal = dryCupsPerDay / input.mealsPerDay;
  const dryKcalPerMeal = dryKcalRemaining / input.mealsPerDay;
  const wetUnitsPerMeal = input.wetEnabled ? input.wetUnitsPerDay / input.mealsPerDay : 0;
  const wetKcalPerMeal = wetKcalTotal / input.mealsPerDay;
  const totalKcalPerMeal = (dryKcalRemaining + wetKcalTotal) / input.mealsPerDay;

  const denom = totalAllocatedKcal > 0 ? totalAllocatedKcal : 1;
  const shareDryPct = (dryKcalRemaining / denom) * 100;
  const shareWetPct = (wetKcalTotal / denom) * 100;
  const shareTreatPct = (treatKcal / denom) * 100;

  const bagWeightGrams = toKg(input.bagWeight, input.weightUnit) * 1000;
  const bagDays = dryGramsPerDay > 0 ? bagWeightGrams / dryGramsPerDay : null;
  const bagsPerMonth = bagDays !== null && bagDays > 0 ? DAYS_PER_MONTH / bagDays : null;
  const dryDailyCost = bagDays !== null && bagDays > 0 ? input.bagPrice / bagDays : 0;
  const dryMonthlyCost = dryDailyCost * DAYS_PER_MONTH;

  const wetDailyCost = input.wetEnabled ? input.wetUnitsPerDay * input.wetPricePerUnit : 0;
  const wetMonthlyCost = wetDailyCost * DAYS_PER_MONTH;
  const totalMonthlyCost = dryMonthlyCost + wetMonthlyCost;

  const transitionSchedule = buildTransitionSchedule(dryGramsPerDay, dryCupsPerDay, input.mealsPerDay);

  return {
    species: input.species,
    weightUnit: input.weightUnit,
    currentWeightKg,
    effectiveWeightKg,
    targetWeightKg,
    weightDiffKg,
    weightDiffPct,
    isLargeWeightShift,
    rerCurrentKcal,
    rerKcal,
    merFactor: input.merFactor,
    merKcal,
    treatBudgetPct: input.treatBudgetPct,
    treatKcal,
    mealsBudgetKcal,
    dryKcalPerGram,
    dryKcalPerCup,
    dryKcalPer100g,
    dryKcalPerKg,
    wetKcalTotal,
    dryKcalRemaining,
    wetExceedsBudget,
    wetExcessKcal,
    totalAllocatedKcal,
    dryGramsPerDay,
    dryCupsPerDay,
    dryGramsPerMeal,
    dryCupsPerMeal,
    dryKcalPerMeal,
    wetUnitsPerMeal,
    wetKcalPerMeal,
    totalKcalPerMeal,
    mealsPerDay: input.mealsPerDay,
    shareDryPct,
    shareWetPct,
    shareTreatPct,
    bagWeightGrams,
    bagDays,
    bagsPerMonth,
    dryDailyCost,
    dryMonthlyCost,
    wetDailyCost,
    wetMonthlyCost,
    totalMonthlyCost,
    transitionSchedule,
  };
}

export function sanitizeCsvCell(value: string | number): string {
  const str = String(value);
  const formulaRisk = /^[=+\-@\t\r]/.test(str);
  const safe = formulaRisk ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export interface ExportLabels {
  title: string;
  speciesLabel: string;
  speciesValue: string;
  weightLabel: string;
  targetWeightLabel: string;
  lifeStageLabel: string;
  lifeStageValue: string;
  rerLabel: string;
  merLabel: string;
  treatBudgetLabel: string;
  wetCaloriesLabel: string;
  dryDailyLabel: string;
  dryPerMealLabel: string;
  bagDurationLabel: string;
  monthlyCostLabel: string;
  mealsPerDayLabel: string;
  transitionHeading: string;
  colDayRange: string;
  colNewPct: string;
  colOldPct: string;
  colNewGramsMeal: string;
  colOldGramsMeal: string;
  dayRangeLabels: Record<TransitionStage['dayRangeKey'], string>;
  daysUnit: string;
}

export function buildFeedingSummary(
  result: CalculationResult,
  input: CalculatorInput,
  labels: ExportLabels,
): string {
  const unitLabel = input.weightUnit;
  const effWeightDisp = fromKg(result.effectiveWeightKg, unitLabel).toFixed(1);
  const curWeightDisp = fromKg(result.currentWeightKg, unitLabel).toFixed(1);

  const lines: string[] = [
    labels.title,
    `- ${labels.speciesLabel}: ${labels.speciesValue} (${labels.lifeStageValue}, ${result.merFactor.toFixed(1)}×)`,
    `- ${labels.weightLabel}: ${curWeightDisp} ${unitLabel}` +
      (result.targetWeightKg !== null
        ? ` → ${labels.targetWeightLabel}: ${effWeightDisp} ${unitLabel}`
        : ''),
    `- ${labels.rerLabel}: ${Math.round(result.rerKcal)} kcal/day`,
    `- ${labels.merLabel}: ${Math.round(result.merKcal)} kcal/day`,
    `- ${labels.treatBudgetLabel} (${result.treatBudgetPct}%): ${Math.round(result.treatKcal)} kcal/day`,
    `- ${labels.wetCaloriesLabel}: ${Math.round(result.wetKcalTotal)} kcal/day`,
    `- ${labels.dryDailyLabel}: ${Math.round(result.dryKcalRemaining)} kcal | ${result.dryGramsPerDay.toFixed(1)} g (${result.dryCupsPerDay.toFixed(2)} cups)`,
    `- ${labels.dryPerMealLabel} (${result.mealsPerDay}x): ${result.dryGramsPerMeal.toFixed(1)} g (${result.dryCupsPerMeal.toFixed(2)} cups)`,
    `- ${labels.bagDurationLabel}: ${result.bagDays !== null ? `${result.bagDays.toFixed(1)} ${labels.daysUnit}` : '—'}`,
    `- ${labels.monthlyCostLabel}: ${result.totalMonthlyCost.toFixed(2)}`,
  ];
  return lines.join('\n');
}

export function buildCsvReport(
  result: CalculationResult,
  input: CalculatorInput,
  labels: ExportLabels,
): string {
  const rows: Array<Array<string | number>> = [
    ['metric', 'value', 'unit'],
    [labels.speciesLabel, labels.speciesValue, ''],
    [labels.lifeStageLabel, labels.lifeStageValue, `${result.merFactor.toFixed(1)}x`],
    [labels.weightLabel, Number(fromKg(result.currentWeightKg, input.weightUnit).toFixed(2)), input.weightUnit],
    [
      labels.targetWeightLabel,
      result.targetWeightKg !== null ? Number(fromKg(result.targetWeightKg, input.weightUnit).toFixed(2)) : '',
      result.targetWeightKg !== null ? input.weightUnit : '',
    ],
    [labels.rerLabel, Math.round(result.rerKcal), 'kcal/day'],
    [labels.merLabel, Math.round(result.merKcal), 'kcal/day'],
    [labels.treatBudgetLabel, Math.round(result.treatKcal), `kcal/day (${result.treatBudgetPct}%)`],
    [labels.wetCaloriesLabel, Math.round(result.wetKcalTotal), 'kcal/day'],
    [labels.dryDailyLabel, Number(result.dryGramsPerDay.toFixed(1)), `g/day (${result.dryCupsPerDay.toFixed(2)} cups)`],
    [
      `${labels.dryPerMealLabel} (${result.mealsPerDay})`,
      Number(result.dryGramsPerMeal.toFixed(1)),
      `g/meal (${result.dryCupsPerMeal.toFixed(2)} cups)`,
    ],
    [
      labels.bagDurationLabel,
      result.bagDays !== null ? Number(result.bagDays.toFixed(1)) : '',
      labels.daysUnit,
    ],
    [labels.monthlyCostLabel, Number(result.totalMonthlyCost.toFixed(2)), '30-day est.'],
    [],
    [labels.transitionHeading],
    [labels.colDayRange, labels.colNewPct, labels.colOldPct, labels.colNewGramsMeal, labels.colOldGramsMeal],
    ...result.transitionSchedule.map((row) => [
      labels.dayRangeLabels[row.dayRangeKey],
      `${row.newPct}%`,
      `${row.oldPct}%`,
      Number(row.newGramsPerMeal.toFixed(1)),
      Number(row.oldGramsPerMeal.toFixed(1)),
    ]),
  ];

  return rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\n');
}
