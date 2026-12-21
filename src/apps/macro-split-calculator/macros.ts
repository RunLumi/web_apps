export type UnitSystem = 'metric' | 'imperial';
export type Sex = 'male' | 'female';
export type BmrEquation = 'mifflin' | 'katch';
export type ActivityId = 'sedentary' | 'light' | 'moderate' | 'very-active' | 'athlete';
export type GoalId =
  | 'aggressive-cut'
  | 'moderate-cut'
  | 'recomp'
  | 'maintain'
  | 'lean-bulk'
  | 'bulk'
  | 'custom';
export type DietTemplateId =
  | 'balanced'
  | 'high-protein'
  | 'lower-carb'
  | 'keto'
  | 'endurance'
  | 'plant-based'
  | 'custom';
export type MacroKey = 'protein' | 'carbs' | 'fat';

export type MacroSplit = {
  protein: number;
  carbs: number;
  fat: number;
};

export type MacroInput = {
  unitSystem: UnitSystem;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  bodyFatPct: number | null;
  equation: BmrEquation;
  activity: ActivityId;
  goal: GoalId;
  customOffsetKcal: number;
  dietTemplate: DietTemplateId;
  macroSplit: MacroSplit;
  mealsPerDay: number;
};

export type MacroDetail = {
  key: MacroKey;
  pct: number;
  kcal: number;
  grams: number;
  gPerKg: number;
  gPerLb: number;
  kcalPerGram: number;
  gramSharePct: number;
};

export type MealBreakdown = {
  mealIndex: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
};

export type AdvisoryKey =
  | 'advisoryBelowFloor'
  | 'advisoryFastLoss'
  | 'advisoryLowFat'
  | 'advisoryLowProteinCut';

export type MacroResult = {
  equationUsed: BmrEquation;
  bmr: number;
  mifflinBmr: number;
  katchBmr: number | null;
  lbmKg: number | null;
  fatMassKg: number | null;
  activityMultiplier: number;
  tdee: number;
  goalPct: number;
  targetCalories: number;
  dailyDeltaKcal: number;
  weeklyDeltaKcal: number;
  weeklyWeightChangeKg: number;
  weeklyWeightChangeLb: number;
  weeklyPctBodyWeight: number;
  weightKg: number;
  weightLb: number;
  heightCm: number;
  macros: Record<MacroKey, MacroDetail>;
  totalGrams: number;
  roundedCaloriesCheck: number;
  fiberGrams: number;
  hydrationBaseMl: number;
  hydrationActivityMl: number;
  hydrationTotalMl: number;
  hydrationTotalL: number;
  hydrationTotalFlOz: number;
  mealsPerDay: number;
  meals: MealBreakdown[];
  advisories: AdvisoryKey[];
};

export type ValidationErrorKey =
  | 'errAge'
  | 'errHeight'
  | 'errWeight'
  | 'errBodyFat'
  | 'errBodyFatRequired'
  | 'errCustomOffset'
  | 'errTargetCaloriesLow'
  | 'errMacroSum'
  | 'errMacroRange'
  | 'errMeals';

export const KG_PER_LB = 0.45359237;
export const CM_PER_INCH = 2.54;
export const FL_OZ_PER_LITER = 33.8140227;
export const KCAL_PER_KG_WEIGHT = 7700;
export const FIBER_PER_1000_KCAL = 14;
export const HYDRATION_ML_PER_KG = 35;

export const KCAL_PER_GRAM: Record<MacroKey, number> = {
  protein: 4,
  carbs: 4,
  fat: 9,
};

export const BOUNDS = {
  minAge: 14,
  maxAge: 100,
  minHeightCm: 120,
  maxHeightCm: 230,
  minWeightKg: 30,
  maxWeightKg: 300,
  minBodyFatPct: 3,
  maxBodyFatPct: 65,
  minCustomOffset: -1500,
  maxCustomOffset: 1500,
  minTargetCalories: 800,
  minMeals: 2,
  maxMeals: 6,
} as const;

export const ACTIVITY_ORDER: ActivityId[] = [
  'sedentary',
  'light',
  'moderate',
  'very-active',
  'athlete',
];

export const ACTIVITY_MULTIPLIERS: Record<ActivityId, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  'very-active': 1.725,
  athlete: 1.9,
};

export const ACTIVITY_HYDRATION_BONUS_ML: Record<ActivityId, number> = {
  sedentary: 0,
  light: 250,
  moderate: 500,
  'very-active': 750,
  athlete: 1000,
};

export type PresetGoalId = Exclude<GoalId, 'custom'>;

export const GOAL_ORDER: PresetGoalId[] = [
  'aggressive-cut',
  'moderate-cut',
  'recomp',
  'maintain',
  'lean-bulk',
  'bulk',
];

export const GOAL_PCT_DELTAS: Record<PresetGoalId, number> = {
  'aggressive-cut': -0.25,
  'moderate-cut': -0.15,
  recomp: -0.05,
  maintain: 0,
  'lean-bulk': 0.1,
  bulk: 0.2,
};

export type PresetDietId = Exclude<DietTemplateId, 'custom'>;

export const DIET_ORDER: PresetDietId[] = [
  'balanced',
  'high-protein',
  'lower-carb',
  'keto',
  'endurance',
  'plant-based',
];

export const DIET_TEMPLATES: Record<PresetDietId, MacroSplit> = {
  balanced: { protein: 30, carbs: 40, fat: 30 },
  'high-protein': { protein: 40, carbs: 35, fat: 25 },
  'lower-carb': { protein: 35, carbs: 25, fat: 40 },
  keto: { protein: 25, carbs: 5, fat: 70 },
  endurance: { protein: 20, carbs: 55, fat: 25 },
  'plant-based': { protein: 25, carbs: 50, fat: 25 },
};

export const DEFAULT_INPUT: MacroInput = {
  unitSystem: 'metric',
  sex: 'male',
  age: 30,
  heightCm: 175,
  weightKg: 75,
  bodyFatPct: 16,
  equation: 'mifflin',
  activity: 'moderate',
  goal: 'moderate-cut',
  customOffsetKcal: -300,
  dietTemplate: 'high-protein',
  macroSplit: { protein: 40, carbs: 35, fat: 25 },
  mealsPerDay: 4,
};

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  if (!Number.isFinite(cm) || cm <= 0) return { feet: 0, inches: 0 };
  const totalInches = cm / CM_PER_INCH;
  const rawFeet = Math.floor(totalInches / 12);
  const rawInches = Math.round((totalInches - rawFeet * 12) * 10) / 10;
  if (rawInches >= 12) {
    return { feet: rawFeet + 1, inches: 0 };
  }
  return { feet: rawFeet, inches: rawInches };
}

export function feetInchesToCm(feet: number, inches: number): number {
  return (feet * 12 + inches) * CM_PER_INCH;
}

export function mifflinStJeorBmr(weightKg: number, heightCm: number, age: number, sex: Sex): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

export function katchMcArdleBmr(weightKg: number, bodyFatPct: number): {
  bmr: number;
  lbmKg: number;
  fatMassKg: number;
} {
  const fatFraction = bodyFatPct / 100;
  const fatMassKg = weightKg * fatFraction;
  const lbmKg = weightKg - fatMassKg;
  return {
    bmr: 370 + 21.6 * lbmKg,
    lbmKg,
    fatMassKg,
  };
}

/**
 * Adjusts one macro percentage while locking the sum strictly to 100%.
 * Remaining percentage is redistributed proportionally across the other two macros.
 */
export function adjustMacroSplit(
  current: MacroSplit,
  changedKey: MacroKey,
  newValue: number,
): MacroSplit {
  const clamped = Math.max(0, Math.min(100, Math.round(newValue)));
  const remaining = 100 - clamped;
  const allKeys: MacroKey[] = ['protein', 'carbs', 'fat'];
  const others = allKeys.filter((k) => k !== changedKey);
  const [firstKey, secondKey] = others;
  const firstPrev = current[firstKey];
  const secondPrev = current[secondKey];
  const prevSum = firstPrev + secondPrev;

  let firstNext: number;
  let secondNext: number;
  if (prevSum <= 0) {
    firstNext = Math.ceil(remaining / 2);
    secondNext = remaining - firstNext;
  } else {
    firstNext = Math.round((firstPrev / prevSum) * remaining);
    firstNext = Math.max(0, Math.min(remaining, firstNext));
    secondNext = remaining - firstNext;
  }

  return {
    protein: changedKey === 'protein' ? clamped : firstKey === 'protein' ? firstNext : secondNext,
    carbs: changedKey === 'carbs' ? clamped : firstKey === 'carbs' ? firstNext : secondNext,
    fat: changedKey === 'fat' ? clamped : firstKey === 'fat' ? firstNext : secondNext,
  };
}

export function validateInput(input: MacroInput): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];

  if (!Number.isFinite(input.age) || input.age < BOUNDS.minAge || input.age > BOUNDS.maxAge) {
    errors.push('errAge');
  }
  if (
    !Number.isFinite(input.heightCm) ||
    input.heightCm < BOUNDS.minHeightCm ||
    input.heightCm > BOUNDS.maxHeightCm
  ) {
    errors.push('errHeight');
  }
  if (
    !Number.isFinite(input.weightKg) ||
    input.weightKg < BOUNDS.minWeightKg ||
    input.weightKg > BOUNDS.maxWeightKg
  ) {
    errors.push('errWeight');
  }

  if (input.equation === 'katch') {
    if (input.bodyFatPct === null || !Number.isFinite(input.bodyFatPct)) {
      errors.push('errBodyFatRequired');
    } else if (
      input.bodyFatPct < BOUNDS.minBodyFatPct ||
      input.bodyFatPct > BOUNDS.maxBodyFatPct
    ) {
      errors.push('errBodyFat');
    }
  } else if (input.bodyFatPct !== null) {
    if (
      !Number.isFinite(input.bodyFatPct) ||
      input.bodyFatPct < BOUNDS.minBodyFatPct ||
      input.bodyFatPct > BOUNDS.maxBodyFatPct
    ) {
      errors.push('errBodyFat');
    }
  }

  if (input.goal === 'custom') {
    if (
      !Number.isFinite(input.customOffsetKcal) ||
      input.customOffsetKcal < BOUNDS.minCustomOffset ||
      input.customOffsetKcal > BOUNDS.maxCustomOffset
    ) {
      errors.push('errCustomOffset');
    }
  }

  const splitValues: number[] = [
    input.macroSplit.protein,
    input.macroSplit.carbs,
    input.macroSplit.fat,
  ];
  const anyBadRange = splitValues.some((v) => !Number.isFinite(v) || v < 0 || v > 100);
  if (anyBadRange) {
    errors.push('errMacroRange');
  } else {
    const sum = splitValues.reduce((acc, v) => acc + v, 0);
    if (Math.round(sum) !== 100) {
      errors.push('errMacroSum');
    }
  }

  if (
    !Number.isInteger(input.mealsPerDay) ||
    input.mealsPerDay < BOUNDS.minMeals ||
    input.mealsPerDay > BOUNDS.maxMeals
  ) {
    errors.push('errMeals');
  }

  if (errors.length === 0) {
    const mifflin = mifflinStJeorBmr(input.weightKg, input.heightCm, input.age, input.sex);
    const bmr =
      input.equation === 'katch' && input.bodyFatPct !== null
        ? katchMcArdleBmr(input.weightKg, input.bodyFatPct).bmr
        : mifflin;
    const tdee = bmr * ACTIVITY_MULTIPLIERS[input.activity];
    const target =
      input.goal === 'custom'
        ? tdee + input.customOffsetKcal
        : tdee * (1 + GOAL_PCT_DELTAS[input.goal]);
    if (target < BOUNDS.minTargetCalories) {
      errors.push('errTargetCaloriesLow');
    }
  }

  return errors;
}

export function calculateMacros(input: MacroInput): MacroResult {
  const mifflinBmr = mifflinStJeorBmr(input.weightKg, input.heightCm, input.age, input.sex);
  const hasValidBodyFat =
    input.bodyFatPct !== null &&
    Number.isFinite(input.bodyFatPct) &&
    input.bodyFatPct >= BOUNDS.minBodyFatPct &&
    input.bodyFatPct <= BOUNDS.maxBodyFatPct;

  const katch = hasValidBodyFat && input.bodyFatPct !== null
    ? katchMcArdleBmr(input.weightKg, input.bodyFatPct)
    : null;

  const equationUsed: BmrEquation =
    input.equation === 'katch' && katch !== null ? 'katch' : 'mifflin';
  const bmr = equationUsed === 'katch' && katch !== null ? katch.bmr : mifflinBmr;

  const activityMultiplier = ACTIVITY_MULTIPLIERS[input.activity];
  const tdee = bmr * activityMultiplier;

  const targetCalories =
    input.goal === 'custom'
      ? tdee + input.customOffsetKcal
      : tdee * (1 + GOAL_PCT_DELTAS[input.goal]);
  const dailyDeltaKcal = targetCalories - tdee;
  const goalPct = tdee > 0 ? dailyDeltaKcal / tdee : 0;

  const weeklyDeltaKcal = dailyDeltaKcal * 7;
  const weeklyWeightChangeKg = weeklyDeltaKcal / KCAL_PER_KG_WEIGHT;
  const weeklyWeightChangeLb = kgToLb(weeklyWeightChangeKg);
  const weeklyPctBodyWeight = input.weightKg > 0 ? (weeklyWeightChangeKg / input.weightKg) * 100 : 0;

  const weightLb = kgToLb(input.weightKg);

  const rawProteinKcal = targetCalories * (input.macroSplit.protein / 100);
  const rawCarbsKcal = targetCalories * (input.macroSplit.carbs / 100);
  const rawFatKcal = targetCalories * (input.macroSplit.fat / 100);

  const proteinG = rawProteinKcal / KCAL_PER_GRAM.protein;
  const carbsG = rawCarbsKcal / KCAL_PER_GRAM.carbs;
  const fatG = rawFatKcal / KCAL_PER_GRAM.fat;
  const totalGrams = proteinG + carbsG + fatG;

  const buildDetail = (key: MacroKey, pct: number, kcal: number, grams: number): MacroDetail => ({
    key,
    pct,
    kcal,
    grams,
    gPerKg: input.weightKg > 0 ? grams / input.weightKg : 0,
    gPerLb: weightLb > 0 ? grams / weightLb : 0,
    kcalPerGram: KCAL_PER_GRAM[key],
    gramSharePct: totalGrams > 0 ? (grams / totalGrams) * 100 : 0,
  });

  const macros: Record<MacroKey, MacroDetail> = {
    protein: buildDetail('protein', input.macroSplit.protein, rawProteinKcal, proteinG),
    carbs: buildDetail('carbs', input.macroSplit.carbs, rawCarbsKcal, carbsG),
    fat: buildDetail('fat', input.macroSplit.fat, rawFatKcal, fatG),
  };

  const roundedCaloriesCheck =
    Math.round(proteinG) * KCAL_PER_GRAM.protein +
    Math.round(carbsG) * KCAL_PER_GRAM.carbs +
    Math.round(fatG) * KCAL_PER_GRAM.fat;

  const fiberGrams = (targetCalories / 1000) * FIBER_PER_1000_KCAL;
  const hydrationBaseMl = input.weightKg * HYDRATION_ML_PER_KG;
  const hydrationActivityMl = ACTIVITY_HYDRATION_BONUS_ML[input.activity];
  const hydrationTotalMl = hydrationBaseMl + hydrationActivityMl;
  const hydrationTotalL = hydrationTotalMl / 1000;
  const hydrationTotalFlOz = hydrationTotalL * FL_OZ_PER_LITER;

  const mealsPerDay = input.mealsPerDay;
  const meals: MealBreakdown[] = Array.from({ length: mealsPerDay }, (_, idx) => ({
    mealIndex: idx + 1,
    kcal: targetCalories / mealsPerDay,
    proteinG: proteinG / mealsPerDay,
    carbsG: carbsG / mealsPerDay,
    fatG: fatG / mealsPerDay,
    fiberG: fiberGrams / mealsPerDay,
  }));

  const advisories: AdvisoryKey[] = [];
  const floorKcal = input.sex === 'male' ? 1500 : 1200;
  if (targetCalories < floorKcal) {
    advisories.push('advisoryBelowFloor');
  }
  if (weeklyPctBodyWeight < -1.0) {
    advisories.push('advisoryFastLoss');
  }
  if (macros.fat.gPerKg < 0.5) {
    advisories.push('advisoryLowFat');
  }
  if (dailyDeltaKcal < -100 && macros.protein.gPerKg < 1.6) {
    advisories.push('advisoryLowProteinCut');
  }

  return {
    equationUsed,
    bmr,
    mifflinBmr,
    katchBmr: katch ? katch.bmr : null,
    lbmKg: katch ? katch.lbmKg : null,
    fatMassKg: katch ? katch.fatMassKg : null,
    activityMultiplier,
    tdee,
    goalPct,
    targetCalories,
    dailyDeltaKcal,
    weeklyDeltaKcal,
    weeklyWeightChangeKg,
    weeklyWeightChangeLb,
    weeklyPctBodyWeight,
    weightKg: input.weightKg,
    weightLb,
    heightCm: input.heightCm,
    macros,
    totalGrams,
    roundedCaloriesCheck,
    fiberGrams,
    hydrationBaseMl,
    hydrationActivityMl,
    hydrationTotalMl,
    hydrationTotalL,
    hydrationTotalFlOz,
    mealsPerDay,
    meals,
    advisories,
  };
}

export type SummaryLabels = {
  title: string;
  equationLabel: string;
  bmrLabel: string;
  tdeeLabel: string;
  targetLabel: string;
  deltaLabel: string;
  weeklyLabel: string;
  proteinLabel: string;
  carbsLabel: string;
  fatLabel: string;
  fiberLabel: string;
  hydrationLabel: string;
  perMealHeading: string;
  mealLabel: string;
  disclaimer: string;
};

function fmtSigned(n: number, digits = 0): string {
  const fixed = Math.abs(n).toFixed(digits);
  return n > 0 ? `+${fixed}` : n < 0 ? `-${fixed}` : fixed;
}

export function buildMealPlanSummary(result: MacroResult, labels: SummaryLabels): string {
  const eq = result.equationUsed === 'katch' ? 'Katch-McArdle' : 'Mifflin-St Jeor';
  const lines: string[] = [
    labels.title,
    '='.repeat(Math.max(24, labels.title.length)),
    `${labels.equationLabel}: ${eq}`,
    `${labels.bmrLabel}: ${Math.round(result.bmr)} kcal/day`,
    `${labels.tdeeLabel}: ${Math.round(result.tdee)} kcal/day (${result.activityMultiplier}x)`,
    `${labels.targetLabel}: ${Math.round(result.targetCalories)} kcal/day (${fmtSigned(result.goalPct * 100, 1)}%, ${fmtSigned(result.dailyDeltaKcal, 0)} kcal/day)`,
    `${labels.weeklyLabel}: ${fmtSigned(result.weeklyWeightChangeKg, 2)} kg/wk (${fmtSigned(result.weeklyWeightChangeLb, 2)} lb/wk)`,
    '',
    `${labels.proteinLabel}: ${Math.round(result.macros.protein.grams)} g | ${Math.round(result.macros.protein.kcal)} kcal | ${result.macros.protein.pct}% | ${result.macros.protein.gPerKg.toFixed(2)} g/kg (${result.macros.protein.gPerLb.toFixed(2)} g/lb)`,
    `${labels.carbsLabel}: ${Math.round(result.macros.carbs.grams)} g | ${Math.round(result.macros.carbs.kcal)} kcal | ${result.macros.carbs.pct}% | ${result.macros.carbs.gPerKg.toFixed(2)} g/kg (${result.macros.carbs.gPerLb.toFixed(2)} g/lb)`,
    `${labels.fatLabel}: ${Math.round(result.macros.fat.grams)} g | ${Math.round(result.macros.fat.kcal)} kcal | ${result.macros.fat.pct}% | ${result.macros.fat.gPerKg.toFixed(2)} g/kg (${result.macros.fat.gPerLb.toFixed(2)} g/lb)`,
    `${labels.fiberLabel}: ${Math.round(result.fiberGrams)} g/day`,
    `${labels.hydrationLabel}: ${result.hydrationTotalL.toFixed(2)} L/day (${result.hydrationTotalFlOz.toFixed(1)} fl oz)`,
    '',
    `${labels.perMealHeading} (${result.mealsPerDay}):`,
  ];

  for (const meal of result.meals) {
    lines.push(
      `- ${labels.mealLabel} ${meal.mealIndex}: ${Math.round(meal.kcal)} kcal | P ${meal.proteinG.toFixed(1)} g | C ${meal.carbsG.toFixed(1)} g | F ${meal.fatG.toFixed(1)} g | Fiber ${meal.fiberG.toFixed(1)} g`,
    );
  }

  lines.push('', labels.disclaimer);
  return lines.join('\n');
}

function csvCell(value: string | number): string {
  const s = String(value);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export function buildCsvReport(result: MacroResult): string {
  const rows: (string | number)[][] = [
    ['Section', 'Item', 'Calories_kcal', 'Protein_g', 'Carbs_g', 'Fat_g', 'Fiber_g', 'Share_pct', 'g_per_kg', 'g_per_lb'],
    [
      'DailySummary',
      'BMR',
      Math.round(result.bmr),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ],
    [
      'DailySummary',
      'TDEE',
      Math.round(result.tdee),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ],
    [
      'DailySummary',
      'Target',
      Math.round(result.targetCalories),
      result.macros.protein.grams.toFixed(1),
      result.macros.carbs.grams.toFixed(1),
      result.macros.fat.grams.toFixed(1),
      result.fiberGrams.toFixed(1),
      100,
      '',
      '',
    ],
    [
      'Macro',
      'Protein',
      Math.round(result.macros.protein.kcal),
      result.macros.protein.grams.toFixed(1),
      '',
      '',
      '',
      result.macros.protein.pct,
      result.macros.protein.gPerKg.toFixed(2),
      result.macros.protein.gPerLb.toFixed(2),
    ],
    [
      'Macro',
      'Carbs',
      Math.round(result.macros.carbs.kcal),
      '',
      result.macros.carbs.grams.toFixed(1),
      '',
      '',
      result.macros.carbs.pct,
      result.macros.carbs.gPerKg.toFixed(2),
      result.macros.carbs.gPerLb.toFixed(2),
    ],
    [
      'Macro',
      'Fat',
      Math.round(result.macros.fat.kcal),
      '',
      '',
      result.macros.fat.grams.toFixed(1),
      '',
      result.macros.fat.pct,
      result.macros.fat.gPerKg.toFixed(2),
      result.macros.fat.gPerLb.toFixed(2),
    ],
  ];

  for (const meal of result.meals) {
    rows.push([
      'PerMeal',
      `Meal ${meal.mealIndex}`,
      Math.round(meal.kcal),
      meal.proteinG.toFixed(1),
      meal.carbsG.toFixed(1),
      meal.fatG.toFixed(1),
      meal.fiberG.toFixed(1),
      (100 / result.mealsPerDay).toFixed(1),
      '',
      '',
    ]);
  }

  return rows.map((row) => row.map(csvCell).join(',')).join('\n');
}
