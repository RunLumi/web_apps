export type UnitSystem = 'metric' | 'imperial';
export type ClockFormat = '24h' | '12h';
export type ExerciseIntensity = 'light' | 'moderate' | 'vigorous' | 'heavy';
export type ClimateId = 'temperate' | 'warm' | 'hot-humid' | 'dry-altitude';
export type LifeStageId = 'none' | 'pregnancy' | 'breastfeeding';
export type ContainerPresetId = 'glass' | 'standard' | 'sport' | 'liter' | 'custom';
export type PresetId = 'desk' | 'runner' | 'hike' | 'nursing';
export type OverhydrationLevel = 'normal' | 'caution' | 'high';
export type SlotPhase = 'wake' | 'day' | 'taper';

export const KG_TO_LB = 2.2046226218;
export const ML_PER_FL_OZ = 29.5735295625;
export const ML_PER_US_CUP = 236.5882365;
export const FOOD_WATER_FRACTION = 0.2;

export const MIN_WEIGHT_KG = 25;
export const MAX_WEIGHT_KG = 250;
export const MIN_RATE_ML_PER_KG = 25;
export const MAX_RATE_ML_PER_KG = 45;
export const DEFAULT_RATE_ML_PER_KG = 33;
export const MIN_EXERCISE_MINUTES = 0;
export const MAX_EXERCISE_MINUTES = 240;
export const MIN_CONTAINER_ML = 100;
export const MAX_CONTAINER_ML = 2500;
export const MIN_COFFEE_CUPS = 0;
export const MAX_COFFEE_CUPS = 8;
export const MIN_ALCOHOL_DRINKS = 0;
export const MAX_ALCOHOL_DRINKS = 6;
export const MIN_AWAKE_MINUTES = 240;
export const MAX_AWAKE_MINUTES = 1200;
export const CAUTION_THRESHOLD_ML = 4000;
export const HIGH_THRESHOLD_ML = 5000;
export const ALCOHOL_WATER_ML_PER_DRINK = 250;
export const HIGH_CAFFEINE_THRESHOLD_CUPS = 5;
export const TAPER_BUFFER_MINUTES = 60;

export const EXERCISE_RATES_ML_PER_HOUR: Record<ExerciseIntensity, number> = {
  light: 300,
  moderate: 550,
  vigorous: 850,
  heavy: 1200,
};

export const CLIMATE_ADDONS_ML: Record<ClimateId, number> = {
  temperate: 0,
  warm: 300,
  'hot-humid': 600,
  'dry-altitude': 500,
};

export const LIFE_STAGE_ADDONS_ML: Record<LifeStageId, number> = {
  none: 0,
  pregnancy: 300,
  breastfeeding: 700,
};

export const CONTAINER_PRESETS_ML: Record<Exclude<ContainerPresetId, 'custom'>, number> = {
  glass: 250,
  standard: 500,
  sport: 750,
  liter: 1000,
};

export type HydrationInput = {
  weightKg: number;
  baselineRateMlPerKg: number;
  includeFoodOffset: boolean;
  exerciseMinutes: number;
  exerciseIntensity: ExerciseIntensity;
  climate: ClimateId;
  lifeStage: LifeStageId;
  containerMl: number;
  coffeeCups: number;
  alcoholDrinks: number;
  wakeMinutesOfDay: number;
  bedMinutesOfDay: number;
};

export type HydrationBreakdown = {
  baselineTotalMl: number;
  foodOffsetMl: number;
  baselineDrinkingMl: number;
  exerciseMl: number;
  climateMl: number;
  lifeStageMl: number;
  addonsMl: number;
  totalWaterMl: number;
  drinkingGoalMl: number;
  containersExact: number;
  fullContainersCount: number;
  usCupsExact: number;
  flOzExact: number;
  totalFlOzExact: number;
  overhydrationLevel: OverhydrationLevel;
  electrolyteReminder: boolean;
  highCaffeineNote: boolean;
  suggestedAlcoholWaterMl: number;
  maxHourlySafeMl: number;
};

export type ScheduleSlot = {
  id: string;
  index: number;
  minutesOfDay: number;
  amountMl: number;
  cumulativeMl: number;
  phase: SlotPhase;
};

export type HydrationPreset = {
  id: PresetId;
  weightKg: number;
  baselineRateMlPerKg: number;
  includeFoodOffset: boolean;
  exerciseMinutes: number;
  exerciseIntensity: ExerciseIntensity;
  climate: ClimateId;
  lifeStage: LifeStageId;
  containerPreset: Exclude<ContainerPresetId, 'custom'>;
  wakeTime: string;
  bedTime: string;
  coffeeCups: number;
  alcoholDrinks: number;
};

export const HYDRATION_PRESETS: readonly HydrationPreset[] = [
  {
    id: 'desk',
    weightKg: 70,
    baselineRateMlPerKg: 33,
    includeFoodOffset: true,
    exerciseMinutes: 0,
    exerciseIntensity: 'light',
    climate: 'temperate',
    lifeStage: 'none',
    containerPreset: 'standard',
    wakeTime: '07:00',
    bedTime: '23:00',
    coffeeCups: 2,
    alcoholDrinks: 0,
  },
  {
    id: 'runner',
    weightKg: 65,
    baselineRateMlPerKg: 33,
    includeFoodOffset: true,
    exerciseMinutes: 45,
    exerciseIntensity: 'vigorous',
    climate: 'temperate',
    lifeStage: 'none',
    containerPreset: 'sport',
    wakeTime: '06:00',
    bedTime: '22:00',
    coffeeCups: 1,
    alcoholDrinks: 0,
  },
  {
    id: 'hike',
    weightKg: 78,
    baselineRateMlPerKg: 35,
    includeFoodOffset: true,
    exerciseMinutes: 120,
    exerciseIntensity: 'heavy',
    climate: 'hot-humid',
    lifeStage: 'none',
    containerPreset: 'liter',
    wakeTime: '06:30',
    bedTime: '22:30',
    coffeeCups: 0,
    alcoholDrinks: 0,
  },
  {
    id: 'nursing',
    weightKg: 62,
    baselineRateMlPerKg: 33,
    includeFoodOffset: true,
    exerciseMinutes: 20,
    exerciseIntensity: 'light',
    climate: 'temperate',
    lifeStage: 'breastfeeding',
    containerPreset: 'standard',
    wakeTime: '06:30',
    bedTime: '22:30',
    coffeeCups: 1,
    alcoholDrinks: 0,
  },
];

export type HydrationValidationError =
  | 'weight'
  | 'rate'
  | 'exercise'
  | 'container'
  | 'time'
  | 'awake-window'
  | 'beverages';

export function kgToLb(kg: number): number {
  return kg * KG_TO_LB;
}

export function lbToKg(lb: number): number {
  return lb / KG_TO_LB;
}

export function mlToFlOz(ml: number): number {
  return ml / ML_PER_FL_OZ;
}

export function flOzToMl(flOz: number): number {
  return flOz * ML_PER_FL_OZ;
}

export function mlToCups(ml: number): number {
  return ml / ML_PER_US_CUP;
}

export function parseTimeInput(value: string): number | null {
  const trimmed = value.trim();
  const match = /^(\d{2}):(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function formatTime(minutesOfDay: number, format: ClockFormat): string {
  const wrapped = ((Math.round(minutesOfDay) % 1440) + 1440) % 1440;
  const hours24 = Math.floor(wrapped / 60);
  const mins = wrapped % 60;
  const mm = String(mins).padStart(2, '0');
  if (format === '24h') {
    return `${String(hours24).padStart(2, '0')}:${mm}`;
  }
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${mm} ${suffix}`;
}

export function computeAwakeMinutes(wakeMinutesOfDay: number, bedMinutesOfDay: number): number {
  const wake = ((wakeMinutesOfDay % 1440) + 1440) % 1440;
  const bed = ((bedMinutesOfDay % 1440) + 1440) % 1440;
  const diff = (bed - wake + 1440) % 1440;
  return diff === 0 ? 1440 : diff;
}

export function validateHydrationInput(input: HydrationInput): HydrationValidationError | null {
  if (!Number.isFinite(input.weightKg) || input.weightKg < MIN_WEIGHT_KG || input.weightKg > MAX_WEIGHT_KG) {
    return 'weight';
  }
  if (
    !Number.isFinite(input.baselineRateMlPerKg) ||
    input.baselineRateMlPerKg < MIN_RATE_ML_PER_KG ||
    input.baselineRateMlPerKg > MAX_RATE_ML_PER_KG
  ) {
    return 'rate';
  }
  if (
    !Number.isFinite(input.exerciseMinutes) ||
    input.exerciseMinutes < MIN_EXERCISE_MINUTES ||
    input.exerciseMinutes > MAX_EXERCISE_MINUTES
  ) {
    return 'exercise';
  }
  if (
    !Number.isFinite(input.containerMl) ||
    input.containerMl < MIN_CONTAINER_ML ||
    input.containerMl > MAX_CONTAINER_ML
  ) {
    return 'container';
  }
  if (
    !Number.isFinite(input.coffeeCups) ||
    input.coffeeCups < MIN_COFFEE_CUPS ||
    input.coffeeCups > MAX_COFFEE_CUPS ||
    !Number.isFinite(input.alcoholDrinks) ||
    input.alcoholDrinks < MIN_ALCOHOL_DRINKS ||
    input.alcoholDrinks > MAX_ALCOHOL_DRINKS
  ) {
    return 'beverages';
  }
  if (
    !Number.isFinite(input.wakeMinutesOfDay) ||
    !Number.isFinite(input.bedMinutesOfDay) ||
    input.wakeMinutesOfDay < 0 ||
    input.wakeMinutesOfDay >= 1440 ||
    input.bedMinutesOfDay < 0 ||
    input.bedMinutesOfDay >= 1440
  ) {
    return 'time';
  }
  const awake = computeAwakeMinutes(input.wakeMinutesOfDay, input.bedMinutesOfDay);
  if (awake < MIN_AWAKE_MINUTES || awake > MAX_AWAKE_MINUTES) {
    return 'awake-window';
  }
  return null;
}

export function calculateHydration(input: HydrationInput): HydrationBreakdown {
  const err = validateHydrationInput(input);
  if (err) {
    throw new RangeError(`Invalid hydration input: ${err}`);
  }

  const baselineTotalMl = Math.round(input.weightKg * input.baselineRateMlPerKg);
  const foodOffsetMl = input.includeFoodOffset ? Math.round(baselineTotalMl * FOOD_WATER_FRACTION) : 0;
  const baselineDrinkingMl = baselineTotalMl - foodOffsetMl;
  const exerciseMl = Math.round((input.exerciseMinutes / 60) * EXERCISE_RATES_ML_PER_HOUR[input.exerciseIntensity]);
  const climateMl = CLIMATE_ADDONS_ML[input.climate];
  const lifeStageMl = LIFE_STAGE_ADDONS_ML[input.lifeStage];
  const addonsMl = climateMl + lifeStageMl;
  const totalWaterMl = baselineTotalMl + exerciseMl + addonsMl;
  const drinkingGoalMl = baselineDrinkingMl + exerciseMl + addonsMl;

  const containersExact = drinkingGoalMl / input.containerMl;
  const fullContainersCount = Math.ceil(containersExact);
  const usCupsExact = mlToCups(drinkingGoalMl);
  const flOzExact = mlToFlOz(drinkingGoalMl);
  const totalFlOzExact = mlToFlOz(totalWaterMl);

  let overhydrationLevel: OverhydrationLevel = 'normal';
  if (drinkingGoalMl >= HIGH_THRESHOLD_ML) {
    overhydrationLevel = 'high';
  } else if (drinkingGoalMl >= CAUTION_THRESHOLD_ML) {
    overhydrationLevel = 'caution';
  }

  const electrolyteReminder =
    input.exerciseMinutes >= 90 ||
    (input.exerciseMinutes >= 45 && input.exerciseIntensity === 'heavy') ||
    (input.exerciseMinutes >= 60 && input.climate === 'hot-humid');

  return {
    baselineTotalMl,
    foodOffsetMl,
    baselineDrinkingMl,
    exerciseMl,
    climateMl,
    lifeStageMl,
    addonsMl,
    totalWaterMl,
    drinkingGoalMl,
    containersExact,
    fullContainersCount,
    usCupsExact,
    flOzExact,
    totalFlOzExact,
    overhydrationLevel,
    electrolyteReminder,
    highCaffeineNote: input.coffeeCups >= HIGH_CAFFEINE_THRESHOLD_CUPS,
    suggestedAlcoholWaterMl: Math.round(input.alcoholDrinks) * ALCOHOL_WATER_ML_PER_DRINK,
    maxHourlySafeMl: 1000,
  };
}

export function buildHourlySchedule(
  drinkingGoalMl: number,
  wakeMinutesOfDay: number,
  bedMinutesOfDay: number,
): ScheduleSlot[] {
  if (!Number.isFinite(drinkingGoalMl) || drinkingGoalMl <= 0) {
    return [];
  }
  const awakeMinutes = computeAwakeMinutes(wakeMinutesOfDay, bedMinutesOfDay);
  if (awakeMinutes < MIN_AWAKE_MINUTES || awakeMinutes > MAX_AWAKE_MINUTES) {
    return [];
  }

  const activeSpanMinutes = Math.max(180, awakeMinutes - TAPER_BUFFER_MINUTES);
  const slotCount = Math.max(4, Math.min(16, Math.floor(activeSpanMinutes / 60) + 1));
  const stepMinutes = slotCount > 1 ? activeSpanMinutes / (slotCount - 1) : 0;

  const weights: number[] = [];
  const phases: SlotPhase[] = [];
  for (let i = 0; i < slotCount; i += 1) {
    if (i === 0) {
      weights.push(1.15);
      phases.push('wake');
    } else if (i === slotCount - 1 && slotCount >= 6) {
      weights.push(0.6);
      phases.push('taper');
    } else {
      weights.push(1);
      phases.push('day');
    }
  }

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  const rawAmounts = weights.map((w) => (drinkingGoalMl * w) / totalWeight);
  const amounts = rawAmounts.map((val) => Math.floor(val));
  let remainder = drinkingGoalMl - amounts.reduce((acc, v) => acc + v, 0);

  const rankedRemainders = rawAmounts
    .map((val, idx) => ({ idx, frac: val - Math.floor(val) }))
    .sort((a, b) => b.frac - a.frac || a.idx - b.idx);

  for (let i = 0; i < remainder; i += 1) {
    amounts[rankedRemainders[i % rankedRemainders.length].idx] += 1;
  }

  let cumulative = 0;
  return amounts.map((amountMl, index) => {
    cumulative += amountMl;
    const rawTime = wakeMinutesOfDay + Math.round(index * stepMinutes);
    const minutesOfDay = ((rawTime % 1440) + 1440) % 1440;
    return {
      id: `slot-${index}`,
      index,
      minutesOfDay,
      amountMl,
      cumulativeMl: cumulative,
      phase: phases[index],
    };
  });
}

export type StackSegment = {
  key: 'baseline' | 'exercise' | 'addons' | 'food';
  ml: number;
  fraction: number;
  x: number;
  width: number;
};

export function buildStackChartSegments(
  breakdown: HydrationBreakdown,
  barX: number,
  barWidth: number,
): StackSegment[] {
  const total = breakdown.totalWaterMl;
  if (total <= 0 || barWidth <= 0) return [];

  const rawEntries: Array<{ key: StackSegment['key']; ml: number }> = [
    { key: 'baseline', ml: breakdown.baselineDrinkingMl },
    { key: 'exercise', ml: breakdown.exerciseMl },
    { key: 'addons', ml: breakdown.addonsMl },
    { key: 'food', ml: breakdown.foodOffsetMl },
  ];
  const entries = rawEntries.filter((item) => item.ml > 0);

  let cursor = barX;
  return entries.map((item, idx) => {
    const fraction = item.ml / total;
    const isLast = idx === entries.length - 1;
    const width = isLast ? Math.max(0, barX + barWidth - cursor) : Math.max(0, fraction * barWidth);
    const seg: StackSegment = {
      key: item.key,
      ml: item.ml,
      fraction,
      x: cursor,
      width,
    };
    cursor += width;
    return seg;
  });
}

export function formatVolume(ml: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    return `${mlToFlOz(ml).toFixed(1)} fl oz`;
  }
  if (ml >= 1000) {
    return `${(ml / 1000).toFixed(2)} L`;
  }
  return `${Math.round(ml)} mL`;
}

export function formatSlotVolume(ml: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    return `${mlToFlOz(ml).toFixed(1)} fl oz`;
  }
  return `${Math.round(ml)} mL`;
}

export function getProgressFraction(completedMl: number, goalMl: number): number {
  if (!Number.isFinite(completedMl) || !Number.isFinite(goalMl) || goalMl <= 0) return 0;
  return Math.max(0, Math.min(1, completedMl / goalMl));
}

export function getContainerPresetMl(preset: ContainerPresetId, customMl: number): number {
  if (preset === 'custom') return customMl;
  return CONTAINER_PRESETS_ML[preset];
}
