export type CalcMode = 'by-flour' | 'by-dough-weight';

export type LevainRatioId = '1:1:1' | '1:2:2' | '1:3:3' | '1:4:4' | '1:5:5';

export type PresetId =
  | 'classic-country'
  | 'beginner-open'
  | 'ciabatta'
  | 'sandwich'
  | 'rye-blend';

export type FlourBlend = {
  breadFlourPct: number;
  wholeWheatPct: number;
  ryePct: number;
};

export type SourdoughInput = {
  mode: CalcMode;
  loaves: number;
  totalFlourPerLoaf: number;
  targetDoughPerLoaf: number;
  hydrationPct: number;
  inoculationPct: number;
  starterHydrationPct: number;
  saltPct: number;
  flourBlend: FlourBlend;
  levainRatio: LevainRatioId;
};

export type SourdoughPreset = {
  id: PresetId;
  uiKey: string;
  hydrationPct: number;
  inoculationPct: number;
  starterHydrationPct: number;
  saltPct: number;
  flourBlend: FlourBlend;
};

export type SourdoughErrorCode =
  | 'invalid_loaves'
  | 'invalid_flour'
  | 'invalid_dough_weight'
  | 'invalid_hydration'
  | 'invalid_inoculation'
  | 'invalid_starter_hydration'
  | 'invalid_salt'
  | 'invalid_blend_value'
  | 'blend_sum';

export type LevainBuild = {
  ratioId: LevainRatioId;
  seedParts: number;
  flourParts: number;
  waterParts: number;
  seedGrams: number;
  flourGrams: number;
  waterGrams: number;
  totalGrams: number;
};

export type FlourMixBreakdown = {
  breadFlourGrams: number;
  wholeWheatGrams: number;
  ryeGrams: number;
};

export type SourdoughRecipe = {
  mode: CalcMode;
  loaves: number;
  /** Effective total flour across the entire batch (main flour + flour in levain). */
  totalFlour: number;
  /** Effective total flour per loaf. */
  totalFlourPerLoaf: number;
  /** Effective total water across the entire batch (added water + water in levain). */
  totalWater: number;
  /** Main (added) flour across the entire batch. */
  mainFlour: number;
  /** Main flour split by bread / whole wheat / rye percentages. */
  flourMix: FlourMixBreakdown;
  /** Water to add to the dough (0 when the starter alone meets or exceeds the target). */
  waterToAdd: number;
  /** Total levain/starter weight across the entire batch. */
  levainWeight: number;
  /** Flour contributed by the levain. */
  starterFlour: number;
  /** Water contributed by the levain. */
  starterWater: number;
  /** Salt weight across the entire batch. */
  salt: number;
  /** Total dough weight across the entire batch. */
  totalDoughWeight: number;
  /** Dough weight per individual loaf. */
  doughWeightPerLoaf: number;
  /** Requested target true hydration %. */
  targetHydrationPct: number;
  /** True hydration % of the dough: the target, or the minimum achievable one if higher. */
  trueHydrationPct: number;
  /** True hydration % if 0 g water is added (only meaningful when starterWaterExceedsTarget). */
  minAchievableHydrationPct: number;
  /** Excess water (g) supplied by the starter beyond the target hydration. */
  excessWaterFromStarter: number;
  /** True when starter alone contributes more water than target hydration allows. */
  starterWaterExceedsTarget: boolean;
  /** Effective levain inoculation % of total flour. */
  inoculationPct: number;
  /** Effective starter hydration %. */
  starterHydrationPct: number;
  /** Effective salt % of total flour. */
  saltPct: number;
  /** Baker's percentages relative to total flour. */
  bakersPercentages: {
    mainFlour: number;
    starterFlour: number;
    totalFlour: number;
    waterToAdd: number;
    starterWater: number;
    totalWater: number;
    levain: number;
    salt: number;
    totalDough: number;
  };
  /** Levain build instructions to yield levainWeight at starterHydrationPct. */
  levainBuild: LevainBuild;
};

export type SourdoughResult =
  | { ok: true; value: SourdoughRecipe }
  | { ok: false; error: SourdoughErrorCode; blendSum?: number };

export const LIMITS = {
  loavesMin: 1,
  loavesMax: 50,
  weightMin: 50,
  weightMax: 50000,
  hydrationMin: 30,
  hydrationMax: 150,
  inoculationMin: 1,
  inoculationMax: 100,
  starterHydrationMin: 20,
  starterHydrationMax: 500,
  saltMin: 0,
  saltMax: 10,
  blendTolerance: 0.01,
} as const;

export const LEVAIN_RATIOS: readonly { id: LevainRatioId; multiplier: number }[] = [
  { id: '1:1:1', multiplier: 1 },
  { id: '1:2:2', multiplier: 2 },
  { id: '1:3:3', multiplier: 3 },
  { id: '1:4:4', multiplier: 4 },
  { id: '1:5:5', multiplier: 5 },
];

export const PRESETS: readonly SourdoughPreset[] = [
  {
    id: 'classic-country',
    uiKey: 'presetClassicCountry',
    hydrationPct: 75,
    inoculationPct: 20,
    starterHydrationPct: 100,
    saltPct: 2,
    flourBlend: { breadFlourPct: 90, wholeWheatPct: 10, ryePct: 0 },
  },
  {
    id: 'beginner-open',
    uiKey: 'presetBeginnerOpen',
    hydrationPct: 68,
    inoculationPct: 20,
    starterHydrationPct: 100,
    saltPct: 2,
    flourBlend: { breadFlourPct: 100, wholeWheatPct: 0, ryePct: 0 },
  },
  {
    id: 'ciabatta',
    uiKey: 'presetCiabatta',
    hydrationPct: 85,
    inoculationPct: 20,
    starterHydrationPct: 100,
    saltPct: 2.2,
    flourBlend: { breadFlourPct: 100, wholeWheatPct: 0, ryePct: 0 },
  },
  {
    id: 'sandwich',
    uiKey: 'presetSandwich',
    hydrationPct: 65,
    inoculationPct: 18,
    starterHydrationPct: 100,
    saltPct: 2,
    flourBlend: { breadFlourPct: 85, wholeWheatPct: 15, ryePct: 0 },
  },
  {
    id: 'rye-blend',
    uiKey: 'presetRyeBlend',
    hydrationPct: 72,
    inoculationPct: 20,
    starterHydrationPct: 100,
    saltPct: 2,
    flourBlend: { breadFlourPct: 70, wholeWheatPct: 10, ryePct: 20 },
  },
];

export const DEFAULT_INPUT: SourdoughInput = {
  mode: 'by-flour',
  loaves: 1,
  totalFlourPerLoaf: 500,
  targetDoughPerLoaf: 885,
  hydrationPct: 75,
  inoculationPct: 20,
  starterHydrationPct: 100,
  saltPct: 2,
  flourBlend: {
    breadFlourPct: 100,
    wholeWheatPct: 0,
    ryePct: 0,
  },
  levainRatio: '1:2:2',
};

function isFiniteInRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

/**
 * Calculates seed starter, fresh flour, and water weights needed to build
 * `levainWeight` grams of levain at `starterHydrationPct` using the chosen ratio.
 */
export function buildLevainSchedule(
  levainWeight: number,
  starterHydrationPct: number,
  ratioId: LevainRatioId,
): LevainBuild {
  const ratio = LEVAIN_RATIOS.find((item) => item.id === ratioId) ?? LEVAIN_RATIOS[1];
  const hStarter = starterHydrationPct / 100;
  const seedParts = 1;
  const flourParts = ratio.multiplier;
  const waterParts = ratio.multiplier * hStarter;
  const totalParts = seedParts + flourParts + waterParts;

  const seedGrams = (levainWeight * seedParts) / totalParts;
  const flourGrams = (levainWeight * flourParts) / totalParts;
  const waterGrams = levainWeight - seedGrams - flourGrams;

  return {
    ratioId: ratio.id,
    seedParts,
    flourParts,
    waterParts,
    seedGrams,
    flourGrams,
    waterGrams,
    totalGrams: levainWeight,
  };
}

/**
 * Calculates true baker's percentages accounting for the flour and water
 * contributed by the levain/starter.
 */
export function calculateSourdough(input: SourdoughInput): SourdoughResult {
  if (!Number.isInteger(input.loaves) || !isFiniteInRange(input.loaves, LIMITS.loavesMin, LIMITS.loavesMax)) {
    return { ok: false, error: 'invalid_loaves' };
  }

  if (
    input.mode === 'by-flour' &&
    !isFiniteInRange(input.totalFlourPerLoaf, LIMITS.weightMin, LIMITS.weightMax)
  ) {
    return { ok: false, error: 'invalid_flour' };
  }

  if (
    input.mode === 'by-dough-weight' &&
    !isFiniteInRange(input.targetDoughPerLoaf, LIMITS.weightMin, LIMITS.weightMax)
  ) {
    return { ok: false, error: 'invalid_dough_weight' };
  }

  if (!isFiniteInRange(input.hydrationPct, LIMITS.hydrationMin, LIMITS.hydrationMax)) {
    return { ok: false, error: 'invalid_hydration' };
  }

  if (!isFiniteInRange(input.inoculationPct, LIMITS.inoculationMin, LIMITS.inoculationMax)) {
    return { ok: false, error: 'invalid_inoculation' };
  }

  if (
    !isFiniteInRange(
      input.starterHydrationPct,
      LIMITS.starterHydrationMin,
      LIMITS.starterHydrationMax,
    )
  ) {
    return { ok: false, error: 'invalid_starter_hydration' };
  }

  if (!isFiniteInRange(input.saltPct, LIMITS.saltMin, LIMITS.saltMax)) {
    return { ok: false, error: 'invalid_salt' };
  }

  const { breadFlourPct, wholeWheatPct, ryePct } = input.flourBlend;
  if (
    !isFiniteInRange(breadFlourPct, 0, 100) ||
    !isFiniteInRange(wholeWheatPct, 0, 100) ||
    !isFiniteInRange(ryePct, 0, 100)
  ) {
    return { ok: false, error: 'invalid_blend_value' };
  }

  const blendSum = breadFlourPct + wholeWheatPct + ryePct;
  if (Math.abs(blendSum - 100) > LIMITS.blendTolerance) {
    return { ok: false, error: 'blend_sum', blendSum };
  }

  const targetHydration = input.hydrationPct / 100;
  const inoculation = input.inoculationPct / 100;
  const starterHydration = input.starterHydrationPct / 100;
  const saltRatio = input.saltPct / 100;

  // The levain's water cannot be taken out, so it sets a floor on the dough's hydration.
  const minHydration = (inoculation * starterHydration) / (1 + starterHydration);
  const starterWaterExceedsTarget = minHydration - targetHydration > 1e-9;
  const hydration = Math.max(targetHydration, minHydration);

  const totalFlour =
    input.mode === 'by-flour'
      ? input.totalFlourPerLoaf * input.loaves
      : (input.targetDoughPerLoaf * input.loaves) / (1 + hydration + saltRatio);

  const levainWeight = totalFlour * inoculation;
  const starterFlour = levainWeight / (1 + starterHydration);
  const starterWater = levainWeight - starterFlour;
  const mainFlour = totalFlour - starterFlour;

  const effectiveTotalFlour = mainFlour + starterFlour;
  const effectiveTotalWater = effectiveTotalFlour * hydration;
  const waterToAdd = Math.max(0, effectiveTotalWater - starterWater);
  const salt = effectiveTotalFlour * saltRatio;
  const totalDoughWeight = mainFlour + waterToAdd + levainWeight + salt;

  const minAchievableHydrationPct = minHydration * 100;
  const excessWaterFromStarter = starterWaterExceedsTarget
    ? starterWater - effectiveTotalFlour * targetHydration
    : 0;

  // Shares of the actual sum: a sum inside the tolerance must not create or remove flour.
  const breadFlourGrams = (mainFlour * breadFlourPct) / blendSum;
  const wholeWheatGrams = (mainFlour * wholeWheatPct) / blendSum;
  const ryeGrams = (mainFlour * ryePct) / blendSum;

  const levainBuild = buildLevainSchedule(
    levainWeight,
    input.starterHydrationPct,
    input.levainRatio,
  );

  return {
    ok: true,
    value: {
      mode: input.mode,
      loaves: input.loaves,
      totalFlour: effectiveTotalFlour,
      totalFlourPerLoaf: effectiveTotalFlour / input.loaves,
      totalWater: effectiveTotalWater,
      mainFlour,
      flourMix: {
        breadFlourGrams,
        wholeWheatGrams,
        ryeGrams,
      },
      waterToAdd,
      levainWeight,
      starterFlour,
      starterWater,
      salt,
      totalDoughWeight,
      doughWeightPerLoaf: totalDoughWeight / input.loaves,
      targetHydrationPct: input.hydrationPct,
      trueHydrationPct: (effectiveTotalWater / effectiveTotalFlour) * 100,
      minAchievableHydrationPct,
      excessWaterFromStarter,
      starterWaterExceedsTarget,
      inoculationPct: input.inoculationPct,
      starterHydrationPct: input.starterHydrationPct,
      saltPct: input.saltPct,
      bakersPercentages: {
        mainFlour: (mainFlour / effectiveTotalFlour) * 100,
        starterFlour: (starterFlour / effectiveTotalFlour) * 100,
        totalFlour: 100,
        waterToAdd: (waterToAdd / effectiveTotalFlour) * 100,
        starterWater: (starterWater / effectiveTotalFlour) * 100,
        totalWater: (effectiveTotalWater / effectiveTotalFlour) * 100,
        levain: input.inoculationPct,
        salt: input.saltPct,
        totalDough: (totalDoughWeight / effectiveTotalFlour) * 100,
      },
      levainBuild,
    },
  };
}

export function roundGrams(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** The rejected flour blend total, as shown next to the "must sum to 100%" message. */
export function formatBlendSum(
  sum: number,
  fmt: (n: number, maxFractionDigits?: number) => string,
): string {
  // The tolerance is 0.01, so one decimal would print a rejected 99.96 as "100%".
  return `${fmt(sum, 2)}%`;
}

export function formatRecipeSummary(
  recipe: SourdoughRecipe,
  labels: {
    title: string;
    totalDough: string;
    trueHydration: string;
    breadFlour: string;
    wholeWheat: string;
    ryeFlour: string;
    waterToAdd: string;
    levain: string;
    salt: string;
    levainBuildTitle: string;
    seedStarter: string;
    buildFlour: string;
    buildWater: string;
    loavesSuffix: string;
    unitG: string;
  },
  fmt: (n: number, maxFractionDigits?: number) => string,
): string {
  const lines: string[] = [
    labels.title,
    `${labels.totalDough}: ${fmt(recipe.totalDoughWeight, 0)} ${labels.unitG} (${recipe.loaves} ${labels.loavesSuffix})`,
    `${labels.trueHydration}: ${fmt(recipe.trueHydrationPct, 1)}%`,
    '',
  ];

  if (recipe.flourMix.breadFlourGrams > 0.05) {
    lines.push(`${labels.breadFlour}: ${fmt(recipe.flourMix.breadFlourGrams, 1)} ${labels.unitG}`);
  }
  if (recipe.flourMix.wholeWheatGrams > 0.05) {
    lines.push(`${labels.wholeWheat}: ${fmt(recipe.flourMix.wholeWheatGrams, 1)} ${labels.unitG}`);
  }
  if (recipe.flourMix.ryeGrams > 0.05) {
    lines.push(`${labels.ryeFlour}: ${fmt(recipe.flourMix.ryeGrams, 1)} ${labels.unitG}`);
  }

  lines.push(
    `${labels.waterToAdd}: ${fmt(recipe.waterToAdd, 1)} ${labels.unitG}`,
    `${labels.levain}: ${fmt(recipe.levainWeight, 1)} ${labels.unitG} (${fmt(recipe.starterFlour, 1)} ${labels.unitG} + ${fmt(recipe.starterWater, 1)} ${labels.unitG})`,
    `${labels.salt}: ${fmt(recipe.salt, 1)} ${labels.unitG}`,
    '',
    `${labels.levainBuildTitle} (${recipe.levainBuild.ratioId})`,
    `- ${labels.seedStarter}: ${fmt(recipe.levainBuild.seedGrams, 1)} ${labels.unitG}`,
    `- ${labels.buildFlour}: ${fmt(recipe.levainBuild.flourGrams, 1)} ${labels.unitG}`,
    `- ${labels.buildWater}: ${fmt(recipe.levainBuild.waterGrams, 1)} ${labels.unitG}`,
  );

  return lines.join('\n');
}
