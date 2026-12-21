export type UnitSystem = 'metric' | 'imperial';
export type Sex = 'male' | 'female';
export type BmrFormula = 'mifflin' | 'harris' | 'katch';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very' | 'extra' | 'custom';
export type GoalId =
  | 'aggressiveCut'
  | 'steadyCut'
  | 'mildCut'
  | 'maintain'
  | 'leanBulk'
  | 'bulk';
export type MacroPresetId = 'balanced' | 'highProtein' | 'lowerCarb' | 'endurance' | 'custom';
export type MacroKey = 'protein' | 'carbs' | 'fat';
export type PresetId = 'officeRunner' | 'activeWoman' | 'deskWorker' | 'enduranceAthlete';

export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;
export const KCAL_PER_KG = 7700;
export const KCAL_PER_LB = 3500;
export const KCAL_PER_GRAM: Record<MacroKey, number> = {
  protein: 4,
  carbs: 4,
  fat: 9,
};

export const SAFETY_FLOOR_KCAL: Record<Sex, number> = {
  female: 1200,
  male: 1500,
};

export const BMR_FORMULA_LIST: readonly BmrFormula[] = ['mifflin', 'harris', 'katch'] as const;

export const ACTIVITY_MULTIPLIERS: Record<Exclude<ActivityLevel, 'custom'>, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  extra: 1.9,
};

export const ACTIVITY_LEVEL_LIST: readonly ActivityLevel[] = [
  'sedentary',
  'light',
  'moderate',
  'very',
  'extra',
  'custom',
] as const;

export const GOAL_DELTAS: Record<GoalId, number> = {
  aggressiveCut: -750,
  steadyCut: -500,
  mildCut: -250,
  maintain: 0,
  leanBulk: 250,
  bulk: 500,
};

export const GOAL_LIST: readonly GoalId[] = [
  'aggressiveCut',
  'steadyCut',
  'mildCut',
  'maintain',
  'leanBulk',
  'bulk',
] as const;

export interface MacroSplit {
  protein: number;
  carbs: number;
  fat: number;
}

export const MACRO_PRESETS: Record<Exclude<MacroPresetId, 'custom'>, MacroSplit> = {
  balanced: { protein: 30, carbs: 40, fat: 30 },
  highProtein: { protein: 35, carbs: 35, fat: 30 },
  lowerCarb: { protein: 35, carbs: 20, fat: 45 },
  endurance: { protein: 20, carbs: 55, fat: 25 },
};

export const MACRO_PRESET_LIST: readonly MacroPresetId[] = [
  'balanced',
  'highProtein',
  'lowerCarb',
  'endurance',
  'custom',
] as const;

export const MACRO_COLORS: Record<MacroKey, string> = {
  protein: '#2563eb',
  carbs: '#059669',
  fat: '#d97706',
};

export const MEAL_COUNTS: readonly (3 | 4 | 5)[] = [3, 4, 5] as const;

export const LIMITS = {
  minAge: 15,
  maxAge: 100,
  minWeightKg: 30,
  maxWeightKg: 300,
  minHeightCm: 120,
  maxHeightCm: 250,
  minBodyFatPct: 3,
  maxBodyFatPct: 65,
  minCustomActivity: 1.0,
  maxCustomActivity: 2.5,
  minGoalWeightKg: 30,
  maxGoalWeightKg: 300,
  projectionWeeks: 12,
} as const;

export interface TdeeInput {
  sex: Sex;
  age: number;
  weightKg: number;
  heightCm: number;
  bodyFatPct: number | null;
  formula: BmrFormula;
  activity: ActivityLevel;
  customMultiplier: number;
  goal: GoalId;
  macroPreset: MacroPresetId;
  macroSplit: MacroSplit;
  goalWeightKg: number | null;
  startDateIso?: string;
}

export const DEFAULT_INPUT: TdeeInput = {
  sex: 'male',
  age: 30,
  weightKg: 75,
  heightCm: 178,
  bodyFatPct: 18,
  formula: 'mifflin',
  activity: 'moderate',
  customMultiplier: 1.55,
  goal: 'steadyCut',
  macroPreset: 'balanced',
  macroSplit: { ...MACRO_PRESETS.balanced },
  goalWeightKg: 70,
};

export const PRESET_PROFILES: Record<PresetId, TdeeInput> = {
  officeRunner: { ...DEFAULT_INPUT, macroSplit: { ...MACRO_PRESETS.balanced } },
  activeWoman: {
    sex: 'female',
    age: 28,
    weightKg: 62,
    heightCm: 165,
    bodyFatPct: 24,
    formula: 'mifflin',
    activity: 'light',
    customMultiplier: 1.375,
    goal: 'mildCut',
    macroPreset: 'highProtein',
    macroSplit: { ...MACRO_PRESETS.highProtein },
    goalWeightKg: 58,
  },
  deskWorker: {
    sex: 'male',
    age: 35,
    weightKg: 82,
    heightCm: 176,
    bodyFatPct: 25,
    formula: 'mifflin',
    activity: 'sedentary',
    customMultiplier: 1.2,
    goal: 'maintain',
    macroPreset: 'lowerCarb',
    macroSplit: { ...MACRO_PRESETS.lowerCarb },
    goalWeightKg: 82,
  },
  enduranceAthlete: {
    sex: 'female',
    age: 26,
    weightKg: 58,
    heightCm: 168,
    bodyFatPct: 17,
    formula: 'katch',
    activity: 'very',
    customMultiplier: 1.725,
    goal: 'maintain',
    macroPreset: 'endurance',
    macroSplit: { ...MACRO_PRESETS.endurance },
    goalWeightKg: 58,
  },
};

export const PRESET_LIST: readonly PresetId[] = [
  'officeRunner',
  'activeWoman',
  'deskWorker',
  'enduranceAthlete',
] as const;

export type TdeeErrorCode =
  | 'invalidNumber'
  | 'ageRange'
  | 'weightRange'
  | 'heightRange'
  | 'bodyFatRange'
  | 'bodyFatRequiredForKatch'
  | 'customActivityRange'
  | 'goalWeightRange'
  | 'macroSum';

export interface FormulaEstimate {
  formula: BmrFormula;
  available: boolean;
  bmrExact: number | null;
  bmr: number | null;
  tdeeExact: number | null;
  tdee: number | null;
  deltaFromActive: number | null;
}

export interface MacroDetail {
  key: MacroKey;
  pct: number;
  caloriesExact: number;
  calories: number;
  gramsExact: number;
  grams: number;
  gramsPerKg: number;
}

export interface MealProteinRow {
  meals: 3 | 4 | 5;
  gramsPerMeal: number;
}

export interface GoalOptionSummary {
  id: GoalId;
  deltaKcal: number;
  calories: number;
  weeklyKg: number;
  weeklyLb: number;
  belowSafetyFloor: boolean;
}

export interface ProjectionPoint {
  week: number;
  dateIso: string;
  linearWeightKg: number;
  linearWeightLb: number;
  adaptedWeightKg: number;
  adaptedWeightLb: number;
  cumulativeDeltaKg: number;
  cumulativeDeltaLb: number;
  dailyTdeeAtWeek: number;
  dailyBalanceKcal: number;
}

export interface GoalProjection {
  goalWeightKg: number;
  goalWeightLb: number;
  deltaToGoalKg: number;
  deltaToGoalLb: number;
  weeklyRateKg: number;
  weeklyRateLb: number;
  directionStatus: 'onTrack' | 'atGoal' | 'mismatch';
  estimatedWeeks: number | null;
  estimatedDays: number | null;
  targetDateIso: string | null;
  timeline: ProjectionPoint[];
}

export interface TdeeResult {
  sex: Sex;
  age: number;
  weightKg: number;
  weightLb: number;
  heightCm: number;
  bodyFatPct: number | null;
  leanBodyMassKg: number | null;
  leanBodyMassLb: number | null;
  fatMassKg: number | null;
  bmi: number;
  activity: ActivityLevel;
  activityMultiplier: number;
  formula: BmrFormula;
  bmrExact: number;
  bmr: number;
  tdeeExact: number;
  tdee: number;
  estimates: FormulaEstimate[];
  goal: GoalId;
  goalDeltaKcal: number;
  targetCaloriesExact: number;
  targetCalories: number;
  safetyFloorCalories: number;
  belowSafetyFloor: boolean;
  highDeficitPctWarning: boolean;
  goalOptions: GoalOptionSummary[];
  macroPreset: MacroPresetId;
  macroSplit: MacroSplit;
  macros: MacroDetail[];
  mealProtein: MealProteinRow[];
  projection: GoalProjection | null;
  startDateIso: string;
}

export type TdeeCalculation = { ok: true; data: TdeeResult } | { ok: false; error: TdeeErrorCode };

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

export function cmToFtIn(cm: number): { feet: number; inches: number } {
  const totalInches = cm / CM_PER_IN;
  let feet = Math.floor(totalInches / 12);
  let inches = Math.round((totalInches - feet * 12) * 10) / 10;
  if (inches >= 12) {
    feet += 1;
    inches = 0;
  }
  return { feet, inches };
}

export function ftInToCm(feet: number, inches: number): number {
  return (feet * 12 + inches) * CM_PER_IN;
}

export function calcMifflinStJeor(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

export function calcRevisedHarrisBenedict(
  sex: Sex,
  weightKg: number,
  heightCm: number,
  age: number,
): number {
  if (sex === 'male') {
    return 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * age;
  }
  return 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.33 * age;
}

export function calcKatchMcArdle(weightKg: number, bodyFatPct: number): number {
  const leanBodyMassKg = weightKg * (1 - bodyFatPct / 100);
  return 370 + 21.6 * leanBodyMassKg;
}

function calcBmrByFormula(
  formula: BmrFormula,
  sex: Sex,
  weightKg: number,
  heightCm: number,
  age: number,
  bodyFatPct: number | null,
): number | null {
  if (formula === 'mifflin') return calcMifflinStJeor(sex, weightKg, heightCm, age);
  if (formula === 'harris') return calcRevisedHarrisBenedict(sex, weightKg, heightCm, age);
  if (bodyFatPct === null) return null;
  return calcKatchMcArdle(weightKg, bodyFatPct);
}

/**
 * Rebalances macro percentages when one slider changes so the sum stays exactly 100.
 */
export function rebalanceMacros(
  current: MacroSplit,
  changed: MacroKey,
  rawValue: number,
): MacroSplit {
  const value = Math.max(0, Math.min(100, Math.round(rawValue)));
  const remaining = 100 - value;
  const others: MacroKey[] =
    changed === 'protein'
      ? ['carbs', 'fat']
      : changed === 'carbs'
        ? ['protein', 'fat']
        : ['protein', 'carbs'];
  const k1 = others[0];
  const k2 = others[1];
  const prevSum = current[k1] + current[k2];

  let v1: number;
  if (prevSum <= 0) {
    v1 = Math.floor(remaining / 2);
  } else {
    v1 = Math.round((current[k1] / prevSum) * remaining);
  }
  v1 = Math.max(0, Math.min(remaining, v1));
  const v2 = remaining - v1;

  const next: MacroSplit = { ...current };
  next[changed] = value;
  next[k1] = v1;
  next[k2] = v2;
  return next;
}

export function normalizeIsoDate(iso?: string): string {
  if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const parsed = new Date(`${iso}T00:00:00Z`);
    if (!Number.isNaN(parsed.getTime())) return iso;
  }
  return '2026-01-01';
}

export function addDaysIso(startIso: string, days: number): string {
  const base = new Date(`${startIso}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + Math.round(days));
  const y = base.getUTCFullYear();
  const m = String(base.getUTCMonth() + 1).padStart(2, '0');
  const d = String(base.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getActivityMultiplier(activity: ActivityLevel, customMultiplier: number): number {
  if (activity === 'custom') return customMultiplier;
  return ACTIVITY_MULTIPLIERS[activity];
}

function buildGoalProjection(
  input: TdeeInput,
  activityMultiplier: number,
  targetCaloriesExact: number,
  goalDeltaKcal: number,
  startDateIso: string,
): GoalProjection | null {
  if (input.goalWeightKg === null) return null;
  const goalWeightKg = input.goalWeightKg;
  const deltaToGoalKg = goalWeightKg - input.weightKg;
  const weeklyRateKg = (goalDeltaKcal * 7) / KCAL_PER_KG;

  let directionStatus: 'onTrack' | 'atGoal' | 'mismatch';
  let estimatedWeeks: number | null = null;
  let estimatedDays: number | null = null;
  let targetDateIso: string | null = null;

  if (Math.abs(deltaToGoalKg) < 0.05) {
    directionStatus = 'atGoal';
    estimatedWeeks = 0;
    estimatedDays = 0;
    targetDateIso = startDateIso;
  } else if (goalDeltaKcal === 0) {
    directionStatus = 'mismatch';
  } else if (
    (deltaToGoalKg < 0 && goalDeltaKcal > 0) ||
    (deltaToGoalKg > 0 && goalDeltaKcal < 0)
  ) {
    directionStatus = 'mismatch';
  } else {
    directionStatus = 'onTrack';
    estimatedWeeks = Math.abs(deltaToGoalKg) / Math.abs(weeklyRateKg);
    estimatedDays = Math.round(estimatedWeeks * 7);
    targetDateIso = addDaysIso(startDateIso, estimatedDays);
  }

  const timeline: ProjectionPoint[] = [];
  let adaptedWeightKg = input.weightKg;
  const fixedIntake = targetCaloriesExact;

  for (let week = 0; week <= LIMITS.projectionWeeks; week++) {
    const linearWeightKg = Math.max(25, input.weightKg + weeklyRateKg * week);
    if (week > 0) {
      // Simulate daily metabolic adaptation using current weight's Mifflin-St Jeor BMR
      // (or Katch-McArdle kept proportional) with a mild 5% adaptive thermogenesis factor
      // when in a deficit.
      for (let day = 0; day < 7; day++) {
        const bmrAtWeight = calcMifflinStJeor(
          input.sex,
          adaptedWeightKg,
          input.heightCm,
          input.age,
        );
        const baselineAtStart = calcMifflinStJeor(
          input.sex,
          input.weightKg,
          input.heightCm,
          input.age,
        );
        const baseTdeeAtWeight = bmrAtWeight * activityMultiplier;
        const weightRatio = adaptedWeightKg / input.weightKg;
        const adaptationFactor =
          goalDeltaKcal < 0 && weightRatio < 1
            ? Math.max(0.92, 1 - (1 - weightRatio) * 0.45)
            : 1;
        const tdeeDelta =
          baseTdeeAtWeight * adaptationFactor - baselineAtStart * activityMultiplier;
        const effectiveBalance = goalDeltaKcal - tdeeDelta;
        adaptedWeightKg = Math.max(25, adaptedWeightKg + effectiveBalance / KCAL_PER_KG);
      }
    }

    const bmrNow = calcMifflinStJeor(input.sex, adaptedWeightKg, input.heightCm, input.age);
    const tdeeNow = bmrNow * activityMultiplier;
    const balanceNow = fixedIntake - tdeeNow;
    const cumulativeDeltaKg = linearWeightKg - input.weightKg;

    timeline.push({
      week,
      dateIso: addDaysIso(startDateIso, week * 7),
      linearWeightKg,
      linearWeightLb: kgToLb(linearWeightKg),
      adaptedWeightKg,
      adaptedWeightLb: kgToLb(adaptedWeightKg),
      cumulativeDeltaKg,
      cumulativeDeltaLb: kgToLb(cumulativeDeltaKg),
      dailyTdeeAtWeek: Math.round(tdeeNow),
      dailyBalanceKcal: Math.round(balanceNow),
    });
  }

  return {
    goalWeightKg,
    goalWeightLb: kgToLb(goalWeightKg),
    deltaToGoalKg,
    deltaToGoalLb: kgToLb(deltaToGoalKg),
    weeklyRateKg,
    weeklyRateLb: kgToLb(weeklyRateKg),
    directionStatus,
    estimatedWeeks,
    estimatedDays,
    targetDateIso,
    timeline,
  };
}

export function calculateTdee(input: TdeeInput): TdeeCalculation {
  if (
    !Number.isFinite(input.age) ||
    !Number.isFinite(input.weightKg) ||
    !Number.isFinite(input.heightCm)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  const age = Math.round(input.age);
  if (!Number.isInteger(input.age) || age < LIMITS.minAge || age > LIMITS.maxAge) {
    return { ok: false, error: 'ageRange' };
  }
  if (input.weightKg < LIMITS.minWeightKg || input.weightKg > LIMITS.maxWeightKg) {
    return { ok: false, error: 'weightRange' };
  }
  if (input.heightCm < LIMITS.minHeightCm || input.heightCm > LIMITS.maxHeightCm) {
    return { ok: false, error: 'heightRange' };
  }

  if (input.bodyFatPct !== null) {
    if (!Number.isFinite(input.bodyFatPct)) {
      return { ok: false, error: 'invalidNumber' };
    }
    if (input.bodyFatPct < LIMITS.minBodyFatPct || input.bodyFatPct > LIMITS.maxBodyFatPct) {
      return { ok: false, error: 'bodyFatRange' };
    }
  }

  if (input.formula === 'katch' && input.bodyFatPct === null) {
    return { ok: false, error: 'bodyFatRequiredForKatch' };
  }

  if (input.activity === 'custom') {
    if (!Number.isFinite(input.customMultiplier)) {
      return { ok: false, error: 'invalidNumber' };
    }
    if (
      input.customMultiplier < LIMITS.minCustomActivity ||
      input.customMultiplier > LIMITS.maxCustomActivity
    ) {
      return { ok: false, error: 'customActivityRange' };
    }
  }

  if (input.goalWeightKg !== null) {
    if (!Number.isFinite(input.goalWeightKg)) {
      return { ok: false, error: 'invalidNumber' };
    }
    if (
      input.goalWeightKg < LIMITS.minGoalWeightKg ||
      input.goalWeightKg > LIMITS.maxGoalWeightKg
    ) {
      return { ok: false, error: 'goalWeightRange' };
    }
  }

  const macroSplit =
    input.macroPreset === 'custom' ? input.macroSplit : MACRO_PRESETS[input.macroPreset];
  if (
    !Number.isFinite(macroSplit.protein) ||
    !Number.isFinite(macroSplit.carbs) ||
    !Number.isFinite(macroSplit.fat)
  ) {
    return { ok: false, error: 'invalidNumber' };
  }
  const sum = macroSplit.protein + macroSplit.carbs + macroSplit.fat;
  if (Math.abs(sum - 100) > 0.01) {
    return { ok: false, error: 'macroSum' };
  }

  const activityMultiplier = getActivityMultiplier(input.activity, input.customMultiplier);
  const activeBmrExact = calcBmrByFormula(
    input.formula,
    input.sex,
    input.weightKg,
    input.heightCm,
    age,
    input.bodyFatPct,
  );
  if (activeBmrExact === null) {
    return { ok: false, error: 'bodyFatRequiredForKatch' };
  }

  const activeBmr = Math.round(activeBmrExact);
  const activeTdeeExact = activeBmrExact * activityMultiplier;
  const activeTdee = Math.round(activeTdeeExact);

  const estimates: FormulaEstimate[] = BMR_FORMULA_LIST.map((formula) => {
    const bmrExact = calcBmrByFormula(
      formula,
      input.sex,
      input.weightKg,
      input.heightCm,
      age,
      input.bodyFatPct,
    );
    if (bmrExact === null) {
      return {
        formula,
        available: false,
        bmrExact: null,
        bmr: null,
        tdeeExact: null,
        tdee: null,
        deltaFromActive: null,
      };
    }
    const bmr = Math.round(bmrExact);
    const tdeeExact = bmrExact * activityMultiplier;
    const tdee = Math.round(tdeeExact);
    return {
      formula,
      available: true,
      bmrExact,
      bmr,
      tdeeExact,
      tdee,
      deltaFromActive: tdee - activeTdee,
    };
  });

  const goalDeltaKcal = GOAL_DELTAS[input.goal];
  const targetCaloriesExact = activeTdeeExact + goalDeltaKcal;
  const targetCalories = Math.round(targetCaloriesExact);
  const safetyFloorCalories = SAFETY_FLOOR_KCAL[input.sex];
  const belowSafetyFloor = targetCalories < safetyFloorCalories;
  const highDeficitPctWarning = goalDeltaKcal < 0 && Math.abs(goalDeltaKcal) / activeTdeeExact > 0.25;

  const goalOptions: GoalOptionSummary[] = GOAL_LIST.map((id) => {
    const delta = GOAL_DELTAS[id];
    const calories = Math.round(activeTdeeExact + delta);
    const weeklyKg = (delta * 7) / KCAL_PER_KG;
    return {
      id,
      deltaKcal: delta,
      calories,
      weeklyKg,
      weeklyLb: kgToLb(weeklyKg),
      belowSafetyFloor: calories < safetyFloorCalories,
    };
  });

  const macroKeys: readonly MacroKey[] = ['protein', 'carbs', 'fat'] as const;
  const macros: MacroDetail[] = macroKeys.map((key) => {
    const pct = macroSplit[key];
    const caloriesExact = targetCaloriesExact * (pct / 100);
    const gramsExact = caloriesExact / KCAL_PER_GRAM[key];
    return {
      key,
      pct,
      caloriesExact,
      calories: Math.round(caloriesExact),
      gramsExact,
      grams: Math.round(gramsExact),
      gramsPerKg: gramsExact / input.weightKg,
    };
  });

  const proteinGramsExact = macros[0].gramsExact;
  const mealProtein: MealProteinRow[] = MEAL_COUNTS.map((meals) => ({
    meals,
    gramsPerMeal: Math.round((proteinGramsExact / meals) * 10) / 10,
  }));

  const leanBodyMassKg =
    input.bodyFatPct !== null ? input.weightKg * (1 - input.bodyFatPct / 100) : null;
  const fatMassKg = leanBodyMassKg !== null ? input.weightKg - leanBodyMassKg : null;
  const heightM = input.heightCm / 100;
  const bmi = input.weightKg / (heightM * heightM);

  const startDateIso = normalizeIsoDate(input.startDateIso);
  const projection = buildGoalProjection(
    { ...input, age },
    activityMultiplier,
    targetCaloriesExact,
    goalDeltaKcal,
    startDateIso,
  );

  return {
    ok: true,
    data: {
      sex: input.sex,
      age,
      weightKg: input.weightKg,
      weightLb: kgToLb(input.weightKg),
      heightCm: input.heightCm,
      bodyFatPct: input.bodyFatPct,
      leanBodyMassKg,
      leanBodyMassLb: leanBodyMassKg !== null ? kgToLb(leanBodyMassKg) : null,
      fatMassKg,
      bmi,
      activity: input.activity,
      activityMultiplier,
      formula: input.formula,
      bmrExact: activeBmrExact,
      bmr: activeBmr,
      tdeeExact: activeTdeeExact,
      tdee: activeTdee,
      estimates,
      goal: input.goal,
      goalDeltaKcal,
      targetCaloriesExact,
      targetCalories,
      safetyFloorCalories,
      belowSafetyFloor,
      highDeficitPctWarning,
      goalOptions,
      macroPreset: input.macroPreset,
      macroSplit: { ...macroSplit },
      macros,
      mealProtein,
      projection,
      startDateIso,
    },
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export interface CsvLabels {
  week: string;
  date: string;
  linearWeight: string;
  adaptedWeight: string;
  cumulativeChange: string;
  dailyTdee: string;
  dailyBalance: string;
  kcalUnit: string;
}

export function buildProjectionCsv(
  data: TdeeResult,
  unit: UnitSystem,
  labels: CsvLabels,
): string {
  if (!data.projection) return '';
  const unitLabel = unit === 'metric' ? 'kg' : 'lb';
  const header = [
    labels.week,
    labels.date,
    `${labels.linearWeight} (${unitLabel})`,
    `${labels.adaptedWeight} (${unitLabel})`,
    `${labels.cumulativeChange} (${unitLabel})`,
    `${labels.dailyTdee} (${labels.kcalUnit})`,
    `${labels.dailyBalance} (${labels.kcalUnit})`,
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = data.projection.timeline.map((pt) => {
    const lin = unit === 'metric' ? pt.linearWeightKg : pt.linearWeightLb;
    const adp = unit === 'metric' ? pt.adaptedWeightKg : pt.adaptedWeightLb;
    const dlt = unit === 'metric' ? pt.cumulativeDeltaKg : pt.cumulativeDeltaLb;
    return [
      String(pt.week),
      pt.dateIso,
      lin.toFixed(1),
      adp.toFixed(1),
      (dlt > 0 ? '+' : '') + dlt.toFixed(1),
      String(pt.dailyTdeeAtWeek),
      (pt.dailyBalanceKcal > 0 ? '+' : '') + String(pt.dailyBalanceKcal),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [header, ...rows].join('\n');
}

export interface PlanSummaryLabels {
  title: string;
  bmrLabel: string;
  tdeeLabel: string;
  targetLabel: string;
  formulaLabel: string;
  activityLabel: string;
  goalLabel: string;
  macrosLabel: string;
  proteinName: string;
  carbsName: string;
  fatName: string;
  kcalUnit: string;
  gramUnit: string;
  perDay: string;
  etaLabel: string;
  weeksUnit: string;
  formulaName: string;
  activityName: string;
  goalName: string;
}

export function buildPlanSummaryText(data: TdeeResult, labels: PlanSummaryLabels): string {
  const p = data.macros[0];
  const c = data.macros[1];
  const f = data.macros[2];
  const lines: string[] = [
    labels.title,
    `${labels.formulaLabel}: ${labels.formulaName}`,
    `${labels.activityLabel}: ${labels.activityName} (×${data.activityMultiplier})`,
    `${labels.bmrLabel}: ${data.bmr} ${labels.kcalUnit}${labels.perDay}`,
    `${labels.tdeeLabel}: ${data.tdee} ${labels.kcalUnit}${labels.perDay}`,
    `${labels.goalLabel}: ${labels.goalName} → ${data.targetCalories} ${labels.kcalUnit}${labels.perDay}`,
    `${labels.macrosLabel}: ${labels.proteinName} ${p.grams}${labels.gramUnit} (${p.pct}%) | ${labels.carbsName} ${c.grams}${labels.gramUnit} (${c.pct}%) | ${labels.fatName} ${f.grams}${labels.gramUnit} (${f.pct}%)`,
  ];
  if (
    data.projection &&
    data.projection.directionStatus === 'onTrack' &&
    data.projection.estimatedWeeks !== null &&
    data.projection.targetDateIso !== null
  ) {
    lines.push(
      `${labels.etaLabel}: ~${data.projection.estimatedWeeks.toFixed(1)} ${labels.weeksUnit} (${data.projection.targetDateIso})`,
    );
  }
  return lines.join('\n');
}
