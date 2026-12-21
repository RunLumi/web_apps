export type UnitSystem = 'metric' | 'imperial';
export type SexId = 'male' | 'female';
export type DistributionModel = 'widmark' | 'watson' | 'custom';
export type MealState = 'empty' | 'snack' | 'full';
export type StandardDrinkRegion = 'us' | 'uk' | 'au';
export type DrinkPresetId = 'light-beer' | 'ipa' | 'wine' | 'shot' | 'cocktail';
export type ScenarioPresetId = 'dinner-wine' | 'evening-beers' | 'zero-baseline';
export type ImpairmentLevel = 'minimal' | 'mild' | 'moderate' | 'high' | 'severe';

export type BacValidationError =
  | 'weight'
  | 'height'
  | 'age'
  | 'custom-r'
  | 'elimination'
  | 'drinks-count'
  | 'drink-volume'
  | 'drink-abv'
  | 'drink-time';

export type DrinkEntry = {
  id: string;
  presetId: DrinkPresetId | 'custom';
  volumeMl: number;
  abvPercent: number;
  startMinutes: number;
};

export type DrinkPresetSpec = {
  id: DrinkPresetId;
  volumeMl: number;
  volumeFlOz: number;
  abvPercent: number;
};

export type BacProfile = {
  sex: SexId;
  weightKg: number;
  heightCm: number;
  age: number;
  model: DistributionModel;
  customR: number;
  mealState: MealState;
  eliminationRate: number;
};

export type ScenarioPreset = {
  id: ScenarioPresetId;
  sex: SexId;
  weightKg: number;
  heightCm: number;
  age: number;
  model: DistributionModel;
  mealState: MealState;
  eliminationRate: number;
  drinks: DrinkEntry[];
};

export type TimelinePoint = {
  hour: number;
  bacAvg: number;
  bacSlow: number;
  bacFast: number;
};

export type LegalLimitRow = {
  threshold: number;
  exceedsAvg: boolean;
  hoursFromStartAvg: number | null;
  hoursFromStartSlow: number | null;
  hoursFromStartFast: number | null;
  hoursFromPeakAvg: number | null;
};

export type ImpairmentBand = {
  level: ImpairmentLevel;
  min: number;
  max: number;
};

export type BacResult = {
  effectiveR: number;
  widmarkR: number;
  watsonR: number;
  watsonTbwLiters: number;
  totalEthanolGrams: number;
  standardDrinks: Record<StandardDrinkRegion, number>;
  classicWidmarkPeakBac: number;
  watsonTheoreticalPeakBac: number;
  peakBacAvg: number;
  peakBacSlow: number;
  peakBacFast: number;
  peakHourAvg: number;
  soberHourAvg: number;
  soberHourSlow: number;
  soberHourFast: number;
  impairmentLevel: ImpairmentLevel;
  timeline: TimelinePoint[];
  chartMaxHour: number;
  chartMaxBac: number;
  legalLimits: LegalLimitRow[];
  drinkEthanolGrams: Record<string, number>;
};

export const ETHANOL_DENSITY_G_PER_ML = 0.789;
export const ML_PER_FL_OZ = 29.5735295625;
export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;
export const WATER_FRACTION_OF_BLOOD = 0.806;

export const WIDMARK_R: Record<SexId, number> = {
  male: 0.68,
  female: 0.55,
};

export const STANDARD_DRINK_GRAMS: Record<StandardDrinkRegion, number> = {
  us: 14,
  uk: 8,
  au: 10,
};

export const DEFAULT_ELIMINATION_RATE = 0.015;
export const SLOW_ELIMINATION_RATE = 0.012;
export const FAST_ELIMINATION_RATE = 0.02;

export const MIN_WEIGHT_KG = 30;
export const MAX_WEIGHT_KG = 250;
export const MIN_HEIGHT_CM = 120;
export const MAX_HEIGHT_CM = 230;
export const MIN_AGE = 18;
export const MAX_AGE = 100;
export const MIN_CUSTOM_R = 0.4;
export const MAX_CUSTOM_R = 0.85;
export const MIN_ELIMINATION_RATE = 0.012;
export const MAX_ELIMINATION_RATE = 0.02;
export const MAX_DRINKS = 20;
export const MIN_DRINK_VOLUME_ML = 10;
export const MAX_DRINK_VOLUME_ML = 2000;
export const MIN_DRINK_ABV = 0;
export const MAX_DRINK_ABV = 96;
export const MIN_DRINK_START_MIN = 0;
export const MAX_DRINK_START_MIN = 720;

export const LEGAL_THRESHOLDS: readonly number[] = [0, 0.02, 0.05, 0.08];

export const MEAL_ABSORPTION: Record<
  MealState,
  { bioavailability: number; absorptionHours: number }
> = {
  empty: { bioavailability: 1.0, absorptionHours: 0.5 },
  snack: { bioavailability: 0.9, absorptionHours: 1.0 },
  full: { bioavailability: 0.8, absorptionHours: 1.75 },
};

export const DRINK_PRESETS: readonly DrinkPresetSpec[] = [
  { id: 'light-beer', volumeMl: 355, volumeFlOz: 12, abvPercent: 4.2 },
  { id: 'ipa', volumeMl: 473, volumeFlOz: 16, abvPercent: 6.8 },
  { id: 'wine', volumeMl: 148, volumeFlOz: 5, abvPercent: 12.0 },
  { id: 'shot', volumeMl: 44, volumeFlOz: 1.5, abvPercent: 40.0 },
  { id: 'cocktail', volumeMl: 118, volumeFlOz: 4, abvPercent: 15.0 },
];

export const IMPAIRMENT_BANDS: readonly ImpairmentBand[] = [
  { level: 'minimal', min: 0, max: 0.02 },
  { level: 'mild', min: 0.02, max: 0.05 },
  { level: 'moderate', min: 0.05, max: 0.08 },
  { level: 'high', min: 0.08, max: 0.15 },
  { level: 'severe', min: 0.15, max: 0.25 },
];

export const SCENARIO_PRESETS: readonly ScenarioPreset[] = [
  {
    id: 'dinner-wine',
    sex: 'male',
    weightKg: 75,
    heightCm: 175,
    age: 34,
    model: 'widmark',
    mealState: 'full',
    eliminationRate: DEFAULT_ELIMINATION_RATE,
    drinks: [
      { id: 'p-wine-1', presetId: 'wine', volumeMl: 148, abvPercent: 12.0, startMinutes: 0 },
      { id: 'p-wine-2', presetId: 'wine', volumeMl: 148, abvPercent: 12.0, startMinutes: 45 },
    ],
  },
  {
    id: 'evening-beers',
    sex: 'male',
    weightKg: 80,
    heightCm: 178,
    age: 29,
    model: 'widmark',
    mealState: 'snack',
    eliminationRate: DEFAULT_ELIMINATION_RATE,
    drinks: [
      { id: 'p-beer-1', presetId: 'light-beer', volumeMl: 355, abvPercent: 4.2, startMinutes: 0 },
      { id: 'p-beer-2', presetId: 'light-beer', volumeMl: 355, abvPercent: 4.2, startMinutes: 50 },
      { id: 'p-beer-3', presetId: 'light-beer', volumeMl: 355, abvPercent: 4.2, startMinutes: 100 },
    ],
  },
  {
    id: 'zero-baseline',
    sex: 'female',
    weightKg: 65,
    heightCm: 165,
    age: 30,
    model: 'widmark',
    mealState: 'empty',
    eliminationRate: DEFAULT_ELIMINATION_RATE,
    drinks: [],
  },
];

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

export function cmToIn(cm: number): number {
  return cm / CM_PER_IN;
}

export function inToCm(inches: number): number {
  return inches * CM_PER_IN;
}

export function mlToFlOz(ml: number): number {
  return ml / ML_PER_FL_OZ;
}

export function flOzToMl(flOz: number): number {
  return flOz * ML_PER_FL_OZ;
}

export function ethanolGrams(volumeMl: number, abvPercent: number): number {
  return volumeMl * (abvPercent / 100) * ETHANOL_DENSITY_G_PER_ML;
}

/**
 * Watson Total Body Water (TBW) equation in liters.
 * Male:   2.447 - 0.09156 * age + 0.1074 * heightCm + 0.3362 * weightKg
 * Female: -2.097 + 0.1069 * heightCm + 0.2466 * weightKg
 */
export function calculateWatsonTbwLiters(
  sex: SexId,
  weightKg: number,
  heightCm: number,
  age: number,
): number {
  if (sex === 'male') {
    return 2.447 - 0.09156 * age + 0.1074 * heightCm + 0.3362 * weightKg;
  }
  return -2.097 + 0.1069 * heightCm + 0.2466 * weightKg;
}

/**
 * Effective Widmark distribution factor r derived from Watson TBW.
 * Whole blood is ~80.6% water (w/v), so BAC (%) = (A * 0.0806) / TBW
 * = A / (weightKg * r_eff * 10), giving r_eff = TBW / (weightKg * 0.806).
 */
export function calculateWatsonR(
  sex: SexId,
  weightKg: number,
  heightCm: number,
  age: number,
): number {
  const tbw = calculateWatsonTbwLiters(sex, weightKg, heightCm, age);
  const raw = tbw / (weightKg * WATER_FRACTION_OF_BLOOD);
  return Math.max(MIN_CUSTOM_R, Math.min(MAX_CUSTOM_R, raw));
}

export function getEffectiveR(profile: BacProfile): number {
  if (profile.model === 'custom') {
    return profile.customR;
  }
  if (profile.model === 'watson') {
    return calculateWatsonR(profile.sex, profile.weightKg, profile.heightCm, profile.age);
  }
  return WIDMARK_R[profile.sex];
}

/**
 * Classic zero-elimination Widmark peak BAC (% w/v = g ethanol per 100 mL blood).
 */
export function widmarkBacPercent(grams: number, weightKg: number, r: number): number {
  if (grams <= 0 || weightKg <= 0 || r <= 0) return 0;
  return (grams / (weightKg * 1000 * r)) * 100;
}

export function getImpairmentLevel(bac: number): ImpairmentLevel {
  if (bac < 0.02) return 'minimal';
  if (bac < 0.05) return 'mild';
  if (bac < 0.08) return 'moderate';
  if (bac < 0.15) return 'high';
  return 'severe';
}

export function getDrinkPreset(id: DrinkPresetId): DrinkPresetSpec {
  const found = DRINK_PRESETS.find((p) => p.id === id);
  return found ?? DRINK_PRESETS[0];
}

export function validateBacInput(
  profile: BacProfile,
  drinks: readonly DrinkEntry[],
): BacValidationError | null {
  if (
    !Number.isFinite(profile.weightKg) ||
    profile.weightKg < MIN_WEIGHT_KG ||
    profile.weightKg > MAX_WEIGHT_KG
  ) {
    return 'weight';
  }
  if (profile.model === 'watson') {
    if (
      !Number.isFinite(profile.heightCm) ||
      profile.heightCm < MIN_HEIGHT_CM ||
      profile.heightCm > MAX_HEIGHT_CM
    ) {
      return 'height';
    }
    if (
      !Number.isFinite(profile.age) ||
      profile.age < MIN_AGE ||
      profile.age > MAX_AGE
    ) {
      return 'age';
    }
  }
  if (profile.model === 'custom') {
    if (
      !Number.isFinite(profile.customR) ||
      profile.customR < MIN_CUSTOM_R ||
      profile.customR > MAX_CUSTOM_R
    ) {
      return 'custom-r';
    }
  }
  if (
    !Number.isFinite(profile.eliminationRate) ||
    profile.eliminationRate < MIN_ELIMINATION_RATE ||
    profile.eliminationRate > MAX_ELIMINATION_RATE
  ) {
    return 'elimination';
  }
  if (drinks.length > MAX_DRINKS) {
    return 'drinks-count';
  }
  for (const drink of drinks) {
    if (
      !Number.isFinite(drink.volumeMl) ||
      drink.volumeMl < MIN_DRINK_VOLUME_ML ||
      drink.volumeMl > MAX_DRINK_VOLUME_ML
    ) {
      return 'drink-volume';
    }
    if (
      !Number.isFinite(drink.abvPercent) ||
      drink.abvPercent < MIN_DRINK_ABV ||
      drink.abvPercent > MAX_DRINK_ABV
    ) {
      return 'drink-abv';
    }
    if (
      !Number.isFinite(drink.startMinutes) ||
      drink.startMinutes < MIN_DRINK_START_MIN ||
      drink.startMinutes > MAX_DRINK_START_MIN
    ) {
      return 'drink-time';
    }
  }
  return null;
}

function smoothstep(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return u * u * (3 - 2 * u);
}

type SimCurveResult = {
  values: number[];
  peakBac: number;
  peakHour: number;
  soberHour: number;
};

function simulateCurve(
  drinks: readonly DrinkEntry[],
  weightKg: number,
  effectiveR: number,
  mealState: MealState,
  eliminationRate: number,
  stepMinutes: number,
  maxSteps: number,
): SimCurveResult {
  const { bioavailability, absorptionHours } = MEAL_ABSORPTION[mealState];
  const stepHours = stepMinutes / 60;
  const values: number[] = new Array<number>(maxSteps + 1);
  values[0] = 0;

  const drinkSpecs = drinks.map((d) => {
    const g = ethanolGrams(d.volumeMl, d.abvPercent) * bioavailability;
    const peakContribution = widmarkBacPercent(g, weightKg, effectiveR);
    return {
      startHour: d.startMinutes / 60,
      peakContribution,
    };
  });

  const lastAbsorptionEnd =
    drinkSpecs.length > 0
      ? Math.max(...drinkSpecs.map((d) => d.startHour)) + absorptionHours
      : 0;

  let bac = 0;
  let peakBac = 0;
  let peakHour = 0;
  let soberHour = 0;

  for (let i = 1; i <= maxSteps; i++) {
    const tPrev = (i - 1) * stepHours;
    const tCurr = i * stepHours;

    let dAbsorbed = 0;
    for (let k = 0; k < drinkSpecs.length; k++) {
      const spec = drinkSpecs[k];
      if (spec.peakContribution <= 0) continue;
      const uPrev = (tPrev - spec.startHour) / absorptionHours;
      const uCurr = (tCurr - spec.startHour) / absorptionHours;
      if (uCurr > 0 && uPrev < 1) {
        dAbsorbed += spec.peakContribution * (smoothstep(uCurr) - smoothstep(uPrev));
      }
    }

    bac = Math.max(0, bac + dAbsorbed - eliminationRate * stepHours);
    if (bac < 1e-7) bac = 0;
    values[i] = bac;

    if (bac > peakBac) {
      peakBac = bac;
      peakHour = tCurr;
    }
    if (tCurr >= lastAbsorptionEnd && bac === 0 && soberHour === 0 && peakBac > 0) {
      soberHour = tCurr;
    }
  }

  if (peakBac > 0 && soberHour === 0) {
    soberHour = maxSteps * stepHours + bac / eliminationRate;
  }

  return { values, peakBac, peakHour, soberHour };
}

function findLastCrossingHour(
  values: readonly number[],
  stepHours: number,
  threshold: number,
  soberHour: number,
): number | null {
  if (threshold <= 0) {
    return soberHour > 0 ? soberHour : 0;
  }
  let peak = 0;
  for (let i = 0; i < values.length; i++) {
    if (values[i] > peak) peak = values[i];
  }
  if (peak < threshold) {
    return 0;
  }
  for (let i = values.length - 1; i >= 1; i--) {
    if (values[i] < threshold && values[i - 1] >= threshold) {
      const frac = (values[i - 1] - threshold) / (values[i - 1] - values[i]);
      return (i - 1 + frac) * stepHours;
    }
  }
  return null;
}

export function calculateBac(
  profile: BacProfile,
  drinks: readonly DrinkEntry[],
): BacResult {
  const widmarkR = WIDMARK_R[profile.sex];
  const watsonTbwLiters = calculateWatsonTbwLiters(
    profile.sex,
    profile.weightKg,
    profile.heightCm,
    profile.age,
  );
  const watsonR = calculateWatsonR(
    profile.sex,
    profile.weightKg,
    profile.heightCm,
    profile.age,
  );
  const effectiveR = getEffectiveR(profile);

  const drinkEthanolGrams: Record<string, number> = {};
  let totalEthanolGrams = 0;
  for (const drink of drinks) {
    const g = ethanolGrams(drink.volumeMl, drink.abvPercent);
    drinkEthanolGrams[drink.id] = g;
    totalEthanolGrams += g;
  }

  const standardDrinks: Record<StandardDrinkRegion, number> = {
    us: totalEthanolGrams / STANDARD_DRINK_GRAMS.us,
    uk: totalEthanolGrams / STANDARD_DRINK_GRAMS.uk,
    au: totalEthanolGrams / STANDARD_DRINK_GRAMS.au,
  };

  const classicWidmarkPeakBac = widmarkBacPercent(totalEthanolGrams, profile.weightKg, effectiveR);
  const watsonTheoreticalPeakBac = widmarkBacPercent(totalEthanolGrams, profile.weightKg, watsonR);

  const stepMinutes = 2;
  const stepHours = stepMinutes / 60;
  const maxSimHours = 36;
  const maxSteps = Math.round((maxSimHours * 60) / stepMinutes);

  const simAvg = simulateCurve(
    drinks,
    profile.weightKg,
    effectiveR,
    profile.mealState,
    profile.eliminationRate,
    stepMinutes,
    maxSteps,
  );
  const simSlow = simulateCurve(
    drinks,
    profile.weightKg,
    effectiveR,
    profile.mealState,
    SLOW_ELIMINATION_RATE,
    stepMinutes,
    maxSteps,
  );
  const simFast = simulateCurve(
    drinks,
    profile.weightKg,
    effectiveR,
    profile.mealState,
    FAST_ELIMINATION_RATE,
    stepMinutes,
    maxSteps,
  );

  const highestSober = Math.max(simAvg.soberHour, simSlow.soberHour, simFast.soberHour);
  const chartMaxHour =
    totalEthanolGrams <= 0
      ? 6
      : Math.min(maxSimHours, Math.max(6, Math.ceil(highestSober + 0.5)));

  const sampleStepMinutes = chartMaxHour <= 10 ? 10 : chartMaxHour <= 18 ? 15 : 30;
  const stride = Math.round(sampleStepMinutes / stepMinutes);
  const lastIndex = Math.min(maxSteps, Math.round((chartMaxHour * 60) / stepMinutes));

  const timeline: TimelinePoint[] = [];
  for (let i = 0; i <= lastIndex; i += stride) {
    timeline.push({
      hour: i * stepHours,
      bacAvg: simAvg.values[i],
      bacSlow: simSlow.values[i],
      bacFast: simFast.values[i],
    });
  }
  if (timeline[timeline.length - 1]?.hour < chartMaxHour) {
    timeline.push({
      hour: lastIndex * stepHours,
      bacAvg: simAvg.values[lastIndex],
      bacSlow: simSlow.values[lastIndex],
      bacFast: simFast.values[lastIndex],
    });
  }

  const maxObserved = Math.max(simAvg.peakBac, simSlow.peakBac, simFast.peakBac);
  const chartMaxBac = Math.max(0.1, Math.ceil((maxObserved + 0.015) / 0.02) * 0.02);

  const legalLimits: LegalLimitRow[] = LEGAL_THRESHOLDS.map((threshold) => {
    const exceedsAvg = threshold === 0 ? simAvg.peakBac > 0 : simAvg.peakBac >= threshold;
    const hoursFromStartAvg = findLastCrossingHour(
      simAvg.values,
      stepHours,
      threshold,
      simAvg.soberHour,
    );
    const hoursFromStartSlow = findLastCrossingHour(
      simSlow.values,
      stepHours,
      threshold,
      simSlow.soberHour,
    );
    const hoursFromStartFast = findLastCrossingHour(
      simFast.values,
      stepHours,
      threshold,
      simFast.soberHour,
    );
    const hoursFromPeakAvg =
      hoursFromStartAvg === null
        ? null
        : exceedsAvg
          ? Math.max(0, hoursFromStartAvg - simAvg.peakHour)
          : 0;
    return {
      threshold,
      exceedsAvg,
      hoursFromStartAvg,
      hoursFromStartSlow,
      hoursFromStartFast,
      hoursFromPeakAvg,
    };
  });

  return {
    effectiveR,
    widmarkR,
    watsonR,
    watsonTbwLiters,
    totalEthanolGrams,
    standardDrinks,
    classicWidmarkPeakBac,
    watsonTheoreticalPeakBac,
    peakBacAvg: simAvg.peakBac,
    peakBacSlow: simSlow.peakBac,
    peakBacFast: simFast.peakBac,
    peakHourAvg: simAvg.peakHour,
    soberHourAvg: simAvg.soberHour,
    soberHourSlow: simSlow.soberHour,
    soberHourFast: simFast.soberHour,
    impairmentLevel: getImpairmentLevel(simAvg.peakBac),
    timeline,
    chartMaxHour,
    chartMaxBac,
    legalLimits,
    drinkEthanolGrams,
  };
}

export function formatBac(bac: number): string {
  return `${bac.toFixed(3)}%`;
}

export function formatDurationHours(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return '0h 00m';
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function formatClockOffset(minutes: number): string {
  const rounded = Math.max(0, Math.round(minutes));
  if (rounded === 0) return '0:00';
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return `+${h}:${String(m).padStart(2, '0')}`;
}

export function formatVolumeValue(volumeMl: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    return `${mlToFlOz(volumeMl).toFixed(1)} fl oz`;
  }
  return `${Math.round(volumeMl)} mL`;
}
