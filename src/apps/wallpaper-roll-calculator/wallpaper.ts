export type UnitSystem = 'metric' | 'imperial';

export type PatternMatchType = 'free' | 'straight' | 'half_drop';

export type RollPresetId =
  | 'euro_single'
  | 'us_single_205'
  | 'us_double_205'
  | 'us_single_27'
  | 'us_double_27'
  | 'peel_24_12'
  | 'peel_18_18'
  | 'custom';

export type OpeningKind = 'door' | 'window';

export type RollPreset = {
  id: RollPresetId;
  widthCm: number;
  lengthCm: number;
  imperialWidthLabel: string;
  imperialLengthLabel: string;
  metricWidthLabel: string;
  metricLengthLabel: string;
  isStandardSingleEuroEquiv: number;
};

export type WallInput = {
  id: string;
  label: string;
  widthCm: number;
  heightCm: number;
};

export type OpeningInput = {
  id: string;
  label: string;
  kind: OpeningKind;
  wallId: string;
  widthCm: number;
  heightCm: number;
  fullHeight: boolean;
};

export type WallpaperInput = {
  walls: WallInput[];
  openings: OpeningInput[];
  rollPreset: RollPresetId;
  customRollWidthCm: number;
  customRollLengthCm: number;
  patternMatch: PatternMatchType;
  patternRepeatCm: number;
  trimAllowanceCm: number;
  includeSpareRoll: boolean;
  pricePerRoll: number | null;
};

export type WallBreakdown = {
  id: string;
  label: string;
  widthCm: number;
  heightCm: number;
  grossAreaM2: number;
  openingAreaM2: number;
  grossStrips: number;
  deductedStrips: number;
  netStrips: number;
  rawDropCm: number;
  cutLengthCm: number;
  patternWastePerStripCm: number;
  stripsPerRoll: number;
  partialOpeningsCount: number;
  fullHeightOpeningsCount: number;
};

export type StripAllocation = {
  stripIndex: number; // 1-based overall strip index
  wallId: string;
  wallLabel: string;
  wallStripIndex: number; // 1-based index on wall
  rollNumber: number; // 1-based roll number
  slotInRoll: number; // 0-based slot inside that roll
  phaseOffsetCm: number; // 0 or repeat/2 for half-drop
  wallHeightCm: number;
  trimAllowanceCm: number;
  rawDropCm: number;
  cutLengthCm: number;
  patternWasteCm: number;
};

export type RollCutPlan = {
  rollNumber: number;
  totalLengthCm: number;
  usedCutLengthCm: number;
  endOffcutCm: number;
  strips: StripAllocation[];
};

export type WallpaperErrorCode =
  | 'no_walls'
  | 'invalid_wall'
  | 'invalid_opening'
  | 'invalid_roll'
  | 'invalid_repeat'
  | 'invalid_trim'
  | 'invalid_price'
  | 'roll_too_short'
  | 'zero_strips';

export type WallpaperCalculationResult = {
  ok: true;
  rollWidthCm: number;
  rollLengthCm: number;
  rollAreaM2: number;
  rollAreaSqFt: number;
  patternMatch: PatternMatchType;
  patternRepeatCm: number;
  trimAllowanceCm: number;
  wallResults: WallBreakdown[];
  stripAllocations: StripAllocation[];
  rollPlans: RollCutPlan[];
  totalGrossAreaM2: number;
  totalOpeningAreaM2: number;
  totalNetAreaM2: number;
  totalGrossAreaSqFt: number;
  totalOpeningAreaSqFt: number;
  totalNetAreaSqFt: number;
  totalGrossStrips: number;
  totalDeductedStrips: number;
  totalNetStrips: number;
  minStripsPerRoll: number;
  maxStripsPerRoll: number;
  uniformCutLengthCm: number | null;
  uniformStripsPerRoll: number | null;
  rollsRequired: number;
  spareRolls: number;
  recommendedRolls: number;
  naiveRolls: number;
  naiveUnderOrder: number;
  freeMatchRolls: number;
  patternPenaltyRolls: number;
  totalMaterialLengthCm: number;
  totalWallCoverageLengthCm: number;
  totalWasteLengthCm: number;
  wasteFraction: number;
  patternWasteLengthCm: number;
  trimWasteLengthCm: number;
  endOffcutWasteLengthCm: number;
  partialOpeningsCount: number;
  fullHeightOpeningsCount: number;
  primerLiters: number;
  primerQuarts: number;
  pasteLiters: number;
  pastePackets: number;
  pasteGallons: number;
  materialCost: number | null;
  recommendedCost: number | null;
  pricePerRoll: number | null;
  hasMixedHeights: boolean;
  warnings: ('mixed_heights' | 'partial_openings' | 'half_drop_saves_vs_straight')[];
};

export type WallpaperCalculationError = {
  ok: false;
  code: WallpaperErrorCode;
};

export type WallpaperCalculationOutput = WallpaperCalculationResult | WallpaperCalculationError;

export const CM_PER_INCH = 2.54;
export const CM_PER_FOOT = 30.48;
export const CM_PER_METER = 100;
export const SQFT_PER_M2 = 10.7639104167;
export const QUARTS_PER_LITER = 1.0566882;
export const GALLONS_PER_LITER = 0.26417205;

const EPS = 1e-9;

export const MAX_WALLS = 20;
export const MAX_OPENINGS = 30;
export const MAX_DIMENSION_CM = 10000; // 100 m
export const MAX_ROLL_WIDTH_CM = 500; // 5 m
export const MAX_ROLL_LENGTH_CM = 10000; // 100 m
export const MAX_REPEAT_CM = 300; // 3 m
export const MAX_TRIM_CM = 100; // 1 m
export const MAX_PRICE = 100000;

export const ROLL_PRESETS: readonly RollPreset[] = [
  {
    id: 'euro_single',
    widthCm: 53,
    lengthCm: 1005,
    imperialWidthLabel: '20.87 in',
    imperialLengthLabel: '32.97 ft',
    metricWidthLabel: '53 cm',
    metricLengthLabel: '10.05 m',
    isStandardSingleEuroEquiv: 1,
  },
  {
    id: 'us_single_205',
    widthCm: 20.5 * CM_PER_INCH,
    lengthCm: 16.5 * CM_PER_FOOT,
    imperialWidthLabel: '20.5 in',
    imperialLengthLabel: '16.5 ft',
    metricWidthLabel: '52.1 cm',
    metricLengthLabel: '5.03 m',
    isStandardSingleEuroEquiv: 0.5,
  },
  {
    id: 'us_double_205',
    widthCm: 20.5 * CM_PER_INCH,
    lengthCm: 33 * CM_PER_FOOT,
    imperialWidthLabel: '20.5 in',
    imperialLengthLabel: '33 ft',
    metricWidthLabel: '52.1 cm',
    metricLengthLabel: '10.06 m',
    isStandardSingleEuroEquiv: 1,
  },
  {
    id: 'us_single_27',
    widthCm: 27 * CM_PER_INCH,
    lengthCm: 13.5 * CM_PER_FOOT,
    imperialWidthLabel: '27 in',
    imperialLengthLabel: '13.5 ft',
    metricWidthLabel: '68.6 cm',
    metricLengthLabel: '4.11 m',
    isStandardSingleEuroEquiv: 0.53,
  },
  {
    id: 'us_double_27',
    widthCm: 27 * CM_PER_INCH,
    lengthCm: 27 * CM_PER_FOOT,
    imperialWidthLabel: '27 in',
    imperialLengthLabel: '27 ft',
    metricWidthLabel: '68.6 cm',
    metricLengthLabel: '8.23 m',
    isStandardSingleEuroEquiv: 1.06,
  },
  {
    id: 'peel_24_12',
    widthCm: 24 * CM_PER_INCH,
    lengthCm: 12 * CM_PER_FOOT,
    imperialWidthLabel: '24 in',
    imperialLengthLabel: '12 ft',
    metricWidthLabel: '61 cm',
    metricLengthLabel: '3.66 m',
    isStandardSingleEuroEquiv: 0.42,
  },
  {
    id: 'peel_18_18',
    widthCm: 18 * CM_PER_INCH,
    lengthCm: 18 * CM_PER_FOOT,
    imperialWidthLabel: '18 in',
    imperialLengthLabel: '18 ft',
    metricWidthLabel: '45.7 cm',
    metricLengthLabel: '5.49 m',
    isStandardSingleEuroEquiv: 0.47,
  },
  {
    id: 'custom',
    widthCm: 53,
    lengthCm: 1005,
    imperialWidthLabel: '',
    imperialLengthLabel: '',
    metricWidthLabel: '',
    metricLengthLabel: '',
    isStandardSingleEuroEquiv: 1,
  },
];

export const ROLL_PALETTE: readonly string[] = [
  '#2563eb',
  '#0d9488',
  '#d97706',
  '#7c3aed',
  '#db2777',
  '#059669',
  '#4f46e5',
  '#dc2626',
];

export function getRollPreset(id: RollPresetId): RollPreset {
  return ROLL_PRESETS.find((preset) => preset.id === id) ?? ROLL_PRESETS[0];
}

export function createDefaultInput(): WallpaperInput {
  return {
    walls: [
      { id: 'w1', label: 'Wall 1', widthCm: 360, heightCm: 240 },
      { id: 'w2', label: 'Wall 2', widthCm: 300, heightCm: 240 },
    ],
    openings: [
      {
        id: 'o1',
        label: 'Door 1',
        kind: 'door',
        wallId: 'w1',
        widthCm: 90,
        heightCm: 200,
        fullHeight: false,
      },
    ],
    rollPreset: 'euro_single',
    customRollWidthCm: 53,
    customRollLengthCm: 1005,
    patternMatch: 'straight',
    patternRepeatCm: 53,
    trimAllowanceCm: 10,
    includeSpareRoll: true,
    pricePerRoll: null,
  };
}

/**
 * Exact cut length consumed per vertical strip on a roll, accounting for
 * free/random, straight match, and sequential single-roll half-drop offset match.
 */
export function computeCutLengthCm(
  rawDropCm: number,
  patternMatch: PatternMatchType,
  patternRepeatCm: number,
): number {
  if (patternMatch === 'free' || patternRepeatCm <= EPS) {
    return rawDropCm;
  }
  if (patternMatch === 'straight') {
    return Math.ceil(rawDropCm / patternRepeatCm - EPS) * patternRepeatCm;
  }
  // Half-drop sequential phase math:
  // Odd strips start at phase 0, even strips start at phase R/2.
  // Next opposite-phase mark >= rawDrop is (ceil((rawDrop - R/2) / R) + 0.5) * R.
  const halfRepeat = patternRepeatCm / 2;
  const k = Math.ceil((rawDropCm - halfRepeat) / patternRepeatCm - EPS);
  return Math.max(0, k + 0.5) * patternRepeatCm;
}

export function computeStripsPerRoll(rollLengthCm: number, cutLengthCm: number): number {
  if (cutLengthCm <= EPS || rollLengthCm + EPS < cutLengthCm) return 0;
  return Math.floor(rollLengthCm / cutLengthCm + EPS);
}

/**
 * Pack vertical strips into rolls sequentially (preserving roll order so walls
 * with different heights share partially used rolls realistically).
 */
function packStripsIntoRolls(
  strips: Omit<StripAllocation, 'rollNumber' | 'slotInRoll'>[],
  rollLengthCm: number,
): RollCutPlan[] {
  const plans: RollCutPlan[] = [];
  let currentRoll: RollCutPlan | null = null;
  let remainingCm = 0;

  for (const strip of strips) {
    if (!currentRoll || remainingCm + EPS < strip.cutLengthCm) {
      const rollNumber = plans.length + 1;
      currentRoll = {
        rollNumber,
        totalLengthCm: rollLengthCm,
        usedCutLengthCm: 0,
        endOffcutCm: rollLengthCm,
        strips: [],
      };
      plans.push(currentRoll);
      remainingCm = rollLengthCm;
    }

    const slotInRoll = currentRoll.strips.length;
    currentRoll.strips.push({
      ...strip,
      rollNumber: currentRoll.rollNumber,
      slotInRoll,
    });
    currentRoll.usedCutLengthCm += strip.cutLengthCm;
    remainingCm = Math.max(0, rollLengthCm - currentRoll.usedCutLengthCm);
    currentRoll.endOffcutCm = remainingCm;
  }

  return plans;
}

export function calculateWallpaper(input: WallpaperInput): WallpaperCalculationOutput {
  if (!Array.isArray(input.walls) || input.walls.length === 0 || input.walls.length > MAX_WALLS) {
    return { ok: false, code: 'no_walls' };
  }

  for (const wall of input.walls) {
    if (
      !Number.isFinite(wall.widthCm) ||
      !Number.isFinite(wall.heightCm) ||
      wall.widthCm <= 0 ||
      wall.heightCm <= 0 ||
      wall.widthCm > MAX_DIMENSION_CM ||
      wall.heightCm > MAX_DIMENSION_CM
    ) {
      return { ok: false, code: 'invalid_wall' };
    }
  }

  if (!Array.isArray(input.openings) || input.openings.length > MAX_OPENINGS) {
    return { ok: false, code: 'invalid_opening' };
  }

  for (const opening of input.openings) {
    if (
      !Number.isFinite(opening.widthCm) ||
      !Number.isFinite(opening.heightCm) ||
      opening.widthCm <= 0 ||
      opening.heightCm <= 0 ||
      opening.widthCm > MAX_DIMENSION_CM ||
      opening.heightCm > MAX_DIMENSION_CM
    ) {
      return { ok: false, code: 'invalid_opening' };
    }
  }

  const preset = getRollPreset(input.rollPreset);
  const rollWidthCm = input.rollPreset === 'custom' ? input.customRollWidthCm : preset.widthCm;
  const rollLengthCm = input.rollPreset === 'custom' ? input.customRollLengthCm : preset.lengthCm;

  if (
    !Number.isFinite(rollWidthCm) ||
    !Number.isFinite(rollLengthCm) ||
    rollWidthCm <= 0 ||
    rollLengthCm <= 0 ||
    rollWidthCm > MAX_ROLL_WIDTH_CM ||
    rollLengthCm > MAX_ROLL_LENGTH_CM
  ) {
    return { ok: false, code: 'invalid_roll' };
  }

  if (
    !Number.isFinite(input.trimAllowanceCm) ||
    input.trimAllowanceCm < 0 ||
    input.trimAllowanceCm > MAX_TRIM_CM
  ) {
    return { ok: false, code: 'invalid_trim' };
  }

  const effectiveRepeatCm = input.patternMatch === 'free' ? 0 : input.patternRepeatCm;
  if (
    input.patternMatch !== 'free' &&
    (!Number.isFinite(input.patternRepeatCm) ||
      input.patternRepeatCm < 0 ||
      input.patternRepeatCm > MAX_REPEAT_CM)
  ) {
    return { ok: false, code: 'invalid_repeat' };
  }

  if (
    input.pricePerRoll !== null &&
    (!Number.isFinite(input.pricePerRoll) ||
      input.pricePerRoll < 0 ||
      input.pricePerRoll > MAX_PRICE)
  ) {
    return { ok: false, code: 'invalid_price' };
  }

  const wallResults: WallBreakdown[] = [];
  const rawStrips: Omit<StripAllocation, 'rollNumber' | 'slotInRoll'>[] = [];
  const freeRawStrips: Omit<StripAllocation, 'rollNumber' | 'slotInRoll'>[] = [];
  const straightRawStrips: Omit<StripAllocation, 'rollNumber' | 'slotInRoll'>[] = [];

  let totalGrossAreaM2 = 0;
  let totalOpeningAreaM2 = 0;
  let totalGrossStrips = 0;
  let totalDeductedStrips = 0;
  let totalNetStrips = 0;
  let partialOpeningsCount = 0;
  let fullHeightOpeningsCount = 0;
  let globalStripIndex = 0;

  for (const wall of input.walls) {
    const grossAreaM2 = (wall.widthCm * wall.heightCm) / 10000;
    const wallOpenings = input.openings.filter((o) => o.wallId === wall.id);

    let openingAreaM2 = 0;
    let deductedStrips = 0;
    let wallPartialOpenings = 0;
    let wallFullHeightOpenings = 0;

    for (const opening of wallOpenings) {
      const cappedOpeningArea =
        (Math.min(opening.widthCm, wall.widthCm) * Math.min(opening.heightCm, wall.heightCm)) /
        10000;
      openingAreaM2 += cappedOpeningArea;

      if (opening.fullHeight) {
        wallFullHeightOpenings += 1;
        // Conservative paperhanger rule: only whole roll widths strictly spanned by the opening
        // are deducted so adjacent door trim seams never run short.
        deductedStrips += Math.floor(opening.widthCm / rollWidthCm + EPS);
      } else {
        wallPartialOpenings += 1;
      }
    }

    const grossStrips = Math.ceil(wall.widthCm / rollWidthCm - EPS);
    const boundedDeducted = Math.min(grossStrips, deductedStrips);
    const netStrips = Math.max(0, grossStrips - boundedDeducted);

    const rawDropCm = wall.heightCm + input.trimAllowanceCm;
    const cutLengthCm = computeCutLengthCm(rawDropCm, input.patternMatch, effectiveRepeatCm);
    const stripsPerRoll = computeStripsPerRoll(rollLengthCm, cutLengthCm);

    if (netStrips > 0 && stripsPerRoll === 0) {
      return { ok: false, code: 'roll_too_short' };
    }

    const freeCutCm = rawDropCm;
    const straightCutCm = computeCutLengthCm(rawDropCm, 'straight', effectiveRepeatCm);

    wallResults.push({
      id: wall.id,
      label: wall.label,
      widthCm: wall.widthCm,
      heightCm: wall.heightCm,
      grossAreaM2,
      openingAreaM2,
      grossStrips,
      deductedStrips: boundedDeducted,
      netStrips,
      rawDropCm,
      cutLengthCm,
      patternWastePerStripCm: Math.max(0, cutLengthCm - rawDropCm),
      stripsPerRoll,
      partialOpeningsCount: wallPartialOpenings,
      fullHeightOpeningsCount: wallFullHeightOpenings,
    });

    totalGrossAreaM2 += grossAreaM2;
    totalOpeningAreaM2 += openingAreaM2;
    totalGrossStrips += grossStrips;
    totalDeductedStrips += boundedDeducted;
    totalNetStrips += netStrips;
    partialOpeningsCount += wallPartialOpenings;
    fullHeightOpeningsCount += wallFullHeightOpenings;

    for (let i = 0; i < netStrips; i += 1) {
      globalStripIndex += 1;
      const phaseOffsetCm =
        input.patternMatch === 'half_drop' && effectiveRepeatCm > EPS && i % 2 === 1
          ? effectiveRepeatCm / 2
          : 0;

      const baseStrip = {
        stripIndex: globalStripIndex,
        wallId: wall.id,
        wallLabel: wall.label,
        wallStripIndex: i + 1,
        phaseOffsetCm,
        wallHeightCm: wall.heightCm,
        trimAllowanceCm: input.trimAllowanceCm,
        rawDropCm,
        cutLengthCm,
        patternWasteCm: Math.max(0, cutLengthCm - rawDropCm),
      };
      rawStrips.push(baseStrip);

      freeRawStrips.push({
        ...baseStrip,
        phaseOffsetCm: 0,
        cutLengthCm: freeCutCm,
        patternWasteCm: 0,
      });

      straightRawStrips.push({
        ...baseStrip,
        phaseOffsetCm: 0,
        cutLengthCm: straightCutCm,
        patternWasteCm: Math.max(0, straightCutCm - rawDropCm),
      });
    }
  }

  if (totalNetStrips === 0) {
    return { ok: false, code: 'zero_strips' };
  }

  // Also count openings whose wallId doesn't match any existing wall cleanly? Ignore orphaned safely.
  const rollPlans = packStripsIntoRolls(rawStrips, rollLengthCm);
  const stripAllocations = rollPlans.flatMap((plan) => plan.strips);

  const freePlans =
    rawStrips.every((s) => s.rawDropCm <= rollLengthCm + EPS)
      ? packStripsIntoRolls(freeRawStrips, rollLengthCm)
      : [];
  const straightPlans =
    rawStrips.every(
      (s) =>
        computeCutLengthCm(s.rawDropCm, 'straight', effectiveRepeatCm) <= rollLengthCm + EPS,
    )
      ? packStripsIntoRolls(straightRawStrips, rollLengthCm)
      : [];

  const rollsRequired = rollPlans.length;
  const freeMatchRolls = freePlans.length > 0 ? freePlans.length : rollsRequired;
  const straightMatchRolls = straightPlans.length;
  const patternPenaltyRolls = Math.max(0, rollsRequired - freeMatchRolls);

  const spareRolls = input.includeSpareRoll ? 1 : 0;
  const recommendedRolls = rollsRequired + spareRolls;

  const rollAreaM2 = (rollWidthCm * rollLengthCm) / 10000;
  const rollAreaSqFt = rollAreaM2 * SQFT_PER_M2;
  const totalNetAreaM2 = Math.max(0, totalGrossAreaM2 - totalOpeningAreaM2);
  const totalGrossAreaSqFt = totalGrossAreaM2 * SQFT_PER_M2;
  const totalOpeningAreaSqFt = totalOpeningAreaM2 * SQFT_PER_M2;
  const totalNetAreaSqFt = totalNetAreaM2 * SQFT_PER_M2;

  const naiveRolls = totalNetAreaM2 > EPS ? Math.ceil(totalNetAreaM2 / rollAreaM2 - EPS) : 0;
  const naiveUnderOrder = rollsRequired - naiveRolls;

  const uniqueHeights = new Set(input.walls.map((w) => Math.round(w.heightCm * 100)));
  const hasMixedHeights = uniqueHeights.size > 1;

  const activeWalls = wallResults.filter((w) => w.netStrips > 0);
  const minStripsPerRoll = Math.min(...activeWalls.map((w) => w.stripsPerRoll));
  const maxStripsPerRoll = Math.max(...activeWalls.map((w) => w.stripsPerRoll));
  const uniformCutLengthCm = hasMixedHeights ? null : activeWalls[0].cutLengthCm;
  const uniformStripsPerRoll = hasMixedHeights ? null : activeWalls[0].stripsPerRoll;

  const totalMaterialLengthCm = rollsRequired * rollLengthCm;
  const totalWallCoverageLengthCm = stripAllocations.reduce((sum, s) => sum + s.wallHeightCm, 0);
  const trimWasteLengthCm = stripAllocations.reduce((sum, s) => sum + s.trimAllowanceCm, 0);
  const patternWasteLengthCm = stripAllocations.reduce((sum, s) => sum + s.patternWasteCm, 0);
  const endOffcutWasteLengthCm = rollPlans.reduce((sum, p) => sum + p.endOffcutCm, 0);
  const totalWasteLengthCm = Math.max(0, totalMaterialLengthCm - totalWallCoverageLengthCm);
  const wasteFraction =
    totalMaterialLengthCm > EPS ? Math.min(1, totalWasteLengthCm / totalMaterialLengthCm) : 0;

  // Primer coverage ~9.3 m²/L (375 sq ft/gal); paste coverage ~5.0 m²/L (~1 standard packet per 5 Euro-equiv rolls)
  const primerLiters = totalGrossAreaM2 / 9.3;
  const primerQuarts = primerLiters * QUARTS_PER_LITER;
  const pasteLiters = totalGrossAreaM2 / 5.0;
  const pasteGallons = pasteLiters * GALLONS_PER_LITER;
  const euroEquivRolls = (rollsRequired * rollAreaM2) / (0.53 * 10.05);
  const pastePackets = Math.max(1, Math.ceil(euroEquivRolls / 5 - EPS));

  const materialCost = input.pricePerRoll !== null ? rollsRequired * input.pricePerRoll : null;
  const recommendedCost =
    input.pricePerRoll !== null ? recommendedRolls * input.pricePerRoll : null;

  const warnings: WallpaperCalculationResult['warnings'] = [];
  if (hasMixedHeights) warnings.push('mixed_heights');
  if (partialOpeningsCount > 0) warnings.push('partial_openings');
  if (
    input.patternMatch === 'half_drop' &&
    effectiveRepeatCm > EPS &&
    straightMatchRolls > 0 &&
    rollPlans.reduce((sum, p) => sum + p.usedCutLengthCm, 0) + EPS <
      straightPlans.reduce((sum, p) => sum + p.usedCutLengthCm, 0)
  ) {
    warnings.push('half_drop_saves_vs_straight');
  }

  return {
    ok: true,
    rollWidthCm,
    rollLengthCm,
    rollAreaM2,
    rollAreaSqFt,
    patternMatch: input.patternMatch,
    patternRepeatCm: effectiveRepeatCm,
    trimAllowanceCm: input.trimAllowanceCm,
    wallResults,
    stripAllocations,
    rollPlans,
    totalGrossAreaM2,
    totalOpeningAreaM2,
    totalNetAreaM2,
    totalGrossAreaSqFt,
    totalOpeningAreaSqFt,
    totalNetAreaSqFt,
    totalGrossStrips,
    totalDeductedStrips,
    totalNetStrips,
    minStripsPerRoll,
    maxStripsPerRoll,
    uniformCutLengthCm,
    uniformStripsPerRoll,
    rollsRequired,
    spareRolls,
    recommendedRolls,
    naiveRolls,
    naiveUnderOrder,
    freeMatchRolls,
    patternPenaltyRolls,
    totalMaterialLengthCm,
    totalWallCoverageLengthCm,
    totalWasteLengthCm,
    wasteFraction,
    patternWasteLengthCm,
    trimWasteLengthCm,
    endOffcutWasteLengthCm,
    partialOpeningsCount,
    fullHeightOpeningsCount,
    primerLiters,
    primerQuarts,
    pasteLiters,
    pastePackets,
    pasteGallons,
    materialCost,
    recommendedCost,
    pricePerRoll: input.pricePerRoll,
    hasMixedHeights,
    warnings,
  };
}

// ---------- SVG Diagram Geometry ----------

export type WallDiagramStripRect = {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rollNumber: number;
  color: string;
  stripIndex: number;
  wallStripIndex: number;
  isHalfDropOffset: boolean;
};

export type WallDiagramOpeningRect = {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  kind: OpeningKind;
  fullHeight: boolean;
};

export type WallDiagramBox = {
  wallId: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  dimensionText: string;
  strips: WallDiagramStripRect[];
  openings: WallDiagramOpeningRect[];
};

export type WallDiagramGeometry = {
  viewWidth: number;
  viewHeight: number;
  walls: WallDiagramBox[];
};

export function buildWallDiagramGeometry(
  result: WallpaperCalculationResult,
  openings: OpeningInput[],
  formatDim: (cm: number) => string,
): WallDiagramGeometry {
  const viewWidth = 760;
  const viewHeight = 230;
  const padX = 20;
  const padTop = 28;
  const padBottom = 42;
  const gap = 16;

  const usableWidth = viewWidth - padX * 2 - gap * Math.max(0, result.wallResults.length - 1);
  const usableHeight = viewHeight - padTop - padBottom;

  const totalWallWidthCm = Math.max(
    1,
    result.wallResults.reduce((sum, w) => sum + w.widthCm, 0),
  );
  const maxWallHeightCm = Math.max(1, ...result.wallResults.map((w) => w.heightCm));

  const scaleX = usableWidth / totalWallWidthCm;
  const scaleY = usableHeight / maxWallHeightCm;
  // Keep vertical/horizontal readable even for very wide walls
  const scale = Math.min(scaleX, scaleY * 1.45);
  const renderWidthScale = usableWidth / totalWallWidthCm;
  const effectiveHeightScale = Math.min(scaleY, Math.max(scale, scaleY * 0.65));

  const walls: WallDiagramBox[] = [];
  let cursorX = padX;

  for (const wall of result.wallResults) {
    const wPx = Math.max(36, wall.widthCm * renderWidthScale);
    const hPx = Math.max(44, wall.heightCm * effectiveHeightScale);
    const yTop = padTop + (usableHeight - hPx);

    const wallStrips = result.stripAllocations.filter((s) => s.wallId === wall.id);
    const stripCount = Math.max(1, wallStrips.length);
    const stripWPx = wallStrips.length > 0 ? wPx / stripCount : 0;

    const stripRects: WallDiagramStripRect[] = wallStrips.map((strip, idx) => ({
      key: `ws-${strip.stripIndex}`,
      x: cursorX + idx * stripWPx,
      y: yTop,
      width: stripWPx,
      height: hPx,
      rollNumber: strip.rollNumber,
      color: ROLL_PALETTE[(strip.rollNumber - 1) % ROLL_PALETTE.length],
      stripIndex: strip.stripIndex,
      wallStripIndex: strip.wallStripIndex,
      isHalfDropOffset: strip.phaseOffsetCm > EPS,
    }));

    const wallOpenings = openings.filter((o) => o.wallId === wall.id);
    const openingGap = wallOpenings.length > 0 ? wPx / (wallOpenings.length + 1) : 0;
    const openingRects: WallDiagramOpeningRect[] = wallOpenings.map((opening, idx) => {
      const ow = Math.min(wPx * 0.85, Math.max(10, (opening.widthCm / wall.widthCm) * wPx));
      const oh = Math.min(hPx, Math.max(10, (opening.heightCm / wall.heightCm) * hPx));
      const ox = Math.min(
        cursorX + wPx - ow,
        Math.max(cursorX, cursorX + openingGap * (idx + 1) - ow / 2),
      );
      const oy = opening.kind === 'door' || opening.fullHeight ? yTop + hPx - oh : yTop + (hPx - oh) * 0.45;
      return {
        key: `wo-${opening.id}`,
        x: ox,
        y: oy,
        width: ow,
        height: oh,
        label: opening.label,
        kind: opening.kind,
        fullHeight: opening.fullHeight,
      };
    });

    walls.push({
      wallId: wall.id,
      label: wall.label,
      x: cursorX,
      y: yTop,
      width: wPx,
      height: hPx,
      dimensionText: `${formatDim(wall.widthCm)} × ${formatDim(wall.heightCm)}`,
      strips: stripRects,
      openings: openingRects,
    });

    cursorX += wPx + gap;
  }

  return {
    viewWidth,
    viewHeight,
    walls,
  };
}

export type RollCutSegment = {
  key: string;
  x: number;
  width: number;
  kind: 'wall_drop' | 'trim' | 'pattern_waste' | 'end_offcut';
  color: string;
  stripIndex?: number;
};

export type RollCutRow = {
  rollNumber: number;
  label: string;
  color: string;
  y: number;
  barHeight: number;
  segments: RollCutSegment[];
  usedCm: number;
  offcutCm: number;
  stripCount: number;
};

export type RollCutDiagramGeometry = {
  viewWidth: number;
  viewHeight: number;
  barStartX: number;
  barWidth: number;
  rows: RollCutRow[];
  hiddenRollCount: number;
};

export function buildRollCutDiagramGeometry(
  result: WallpaperCalculationResult,
  rollLabelPrefix: string,
  maxVisibleRolls = 8,
): RollCutDiagramGeometry {
  const viewWidth = 760;
  const barStartX = 86;
  const padRight = 24;
  const barWidth = viewWidth - barStartX - padRight;
  const padTop = 20;
  const rowGap = 14;
  const barHeight = 28;
  const padBottom = 18;

  const visiblePlans = result.rollPlans.slice(0, maxVisibleRolls);
  const hiddenRollCount = Math.max(0, result.rollPlans.length - visiblePlans.length);
  const viewHeight = padTop + visiblePlans.length * barHeight + Math.max(0, visiblePlans.length - 1) * rowGap + padBottom;

  const rows: RollCutRow[] = visiblePlans.map((plan, rIdx) => {
    const color = ROLL_PALETTE[(plan.rollNumber - 1) % ROLL_PALETTE.length];
    const scale = barWidth / Math.max(1, plan.totalLengthCm);
    const segments: RollCutSegment[] = [];
    let cursorX = barStartX;

    for (const strip of plan.strips) {
      const wallW = strip.wallHeightCm * scale;
      if (wallW > 0.2) {
        segments.push({
          key: `r${plan.rollNumber}-s${strip.stripIndex}-wall`,
          x: cursorX,
          width: wallW,
          kind: 'wall_drop',
          color,
          stripIndex: strip.stripIndex,
        });
        cursorX += wallW;
      }

      const trimW = strip.trimAllowanceCm * scale;
      if (trimW > 0.2) {
        segments.push({
          key: `r${plan.rollNumber}-s${strip.stripIndex}-trim`,
          x: cursorX,
          width: trimW,
          kind: 'trim',
          color,
        });
        cursorX += trimW;
      }

      const patW = strip.patternWasteCm * scale;
      if (patW > 0.2) {
        segments.push({
          key: `r${plan.rollNumber}-s${strip.stripIndex}-pat`,
          x: cursorX,
          width: patW,
          kind: 'pattern_waste',
          color: '#f59e0b',
        });
        cursorX += patW;
      }
    }

    const remainingW = Math.max(0, barStartX + barWidth - cursorX);
    if (remainingW > 0.2) {
      segments.push({
        key: `r${plan.rollNumber}-offcut`,
        x: cursorX,
        width: remainingW,
        kind: 'end_offcut',
        color: '#94a3b8',
      });
    }

    return {
      rollNumber: plan.rollNumber,
      label: `${rollLabelPrefix} ${plan.rollNumber}`,
      color,
      y: padTop + rIdx * (barHeight + rowGap),
      barHeight,
      segments,
      usedCm: plan.usedCutLengthCm,
      offcutCm: plan.endOffcutCm,
      stripCount: plan.strips.length,
    };
  });

  return {
    viewWidth,
    viewHeight,
    barStartX,
    barWidth,
    rows,
    hiddenRollCount,
  };
}

// ---------- Unit Conversion Helpers ----------

export function cmToUnit(cm: number, unit: 'm' | 'cm' | 'ft' | 'in'): number {
  switch (unit) {
    case 'm':
      return cm / CM_PER_METER;
    case 'ft':
      return cm / CM_PER_FOOT;
    case 'in':
      return cm / CM_PER_INCH;
    default:
      return cm;
  }
}

export function unitToCm(value: number, unit: 'm' | 'cm' | 'ft' | 'in'): number {
  switch (unit) {
    case 'm':
      return value * CM_PER_METER;
    case 'ft':
      return value * CM_PER_FOOT;
    case 'in':
      return value * CM_PER_INCH;
    default:
      return value;
  }
}

export function roundDisplay(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

// ---------- Export Text Shopping List ----------

export function buildShoppingListText(
  result: WallpaperCalculationResult,
  labels: {
    heading: string;
    rollSize: string;
    matchType: string;
    patternRepeat: string;
    trimAllowance: string;
    wallsHeading: string;
    wallLineStrips: string;
    wallLineCut: string;
    wallLinePerRoll: string;
    summaryHeading: string;
    stripsTotal: string;
    stripsPerRoll: string;
    cutLength: string;
    rollsRequired: string;
    spareRoll: string;
    totalToBuy: string;
    naiveComparison: string;
    wasteRate: string;
    suppliesHeading: string;
    primer: string;
    paste: string;
    costHeading: string;
    materialCost: string;
    totalWithSpare: string;
  },
  formatters: {
    formatMajor: (cm: number) => string;
    formatMinor: (cm: number) => string;
    formatPercent: (fraction: number) => string;
    formatPrimer: (liters: number, quarts: number) => string;
    formatPaste: (liters: number, packets: number, gallons: number) => string;
    formatMoney: (value: number) => string;
    matchTypeLabel: string;
    rollPresetLabel: string;
  },
): string {
  const lines: string[] = [
    labels.heading,
    '='.repeat(Math.max(24, labels.heading.length)),
    `${labels.rollSize}: ${formatters.rollPresetLabel} (${formatters.formatMinor(result.rollWidthCm)} × ${formatters.formatMajor(result.rollLengthCm)})`,
    `${labels.matchType}: ${formatters.matchTypeLabel}`,
    `${labels.patternRepeat}: ${formatters.formatMinor(result.patternRepeatCm)}`,
    `${labels.trimAllowance}: ${formatters.formatMinor(result.trimAllowanceCm)}`,
    '',
    labels.wallsHeading,
  ];

  for (const wall of result.wallResults) {
    lines.push(
      `- ${wall.label}: ${formatters.formatMajor(wall.widthCm)} × ${formatters.formatMajor(wall.heightCm)} -> ${wall.netStrips} ${labels.wallLineStrips} (${labels.wallLineCut} ${formatters.formatMinor(wall.cutLengthCm)}, ${wall.stripsPerRoll} ${labels.wallLinePerRoll})`,
    );
  }

  lines.push('', labels.summaryHeading);
  lines.push(`- ${labels.stripsTotal}: ${result.totalNetStrips}`);
  lines.push(
    `- ${labels.stripsPerRoll}: ${
      result.uniformStripsPerRoll !== null
        ? result.uniformStripsPerRoll
        : `${result.minStripsPerRoll}–${result.maxStripsPerRoll}`
    }`,
  );
  if (result.uniformCutLengthCm !== null) {
    lines.push(`- ${labels.cutLength}: ${formatters.formatMinor(result.uniformCutLengthCm)}`);
  }
  lines.push(`- ${labels.rollsRequired}: ${result.rollsRequired}`);
  if (result.spareRolls > 0) {
    lines.push(`- ${labels.spareRoll}: +${result.spareRolls}`);
  }
  lines.push(`- ${labels.totalToBuy}: ${result.recommendedRolls}`);
  lines.push(`- ${labels.naiveComparison}: ${result.naiveRolls}`);
  lines.push(`- ${labels.wasteRate}: ${formatters.formatPercent(result.wasteFraction)}`);

  lines.push('', labels.suppliesHeading);
  lines.push(`- ${labels.primer}: ${formatters.formatPrimer(result.primerLiters, result.primerQuarts)}`);
  lines.push(
    `- ${labels.paste}: ${formatters.formatPaste(result.pasteLiters, result.pastePackets, result.pasteGallons)}`,
  );

  if (result.materialCost !== null && result.recommendedCost !== null) {
    lines.push('', labels.costHeading);
    lines.push(`- ${labels.materialCost}: ${formatters.formatMoney(result.materialCost)}`);
    lines.push(`- ${labels.totalWithSpare}: ${formatters.formatMoney(result.recommendedCost)}`);
  }

  return lines.join('\n');
}
