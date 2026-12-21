export type IngredientUnit = 'oz' | 'ml' | 'cl' | 'dash' | 'part';

export type OutputUnit = 'ml' | 'l' | 'oz' | 'cups' | 'quarts';

export type IngredientCategory =
  | 'spirit'
  | 'liqueur'
  | 'citrus'
  | 'syrup'
  | 'mixer'
  | 'sparkling'
  | 'water';

export type CitrusType = 'lime' | 'lemon' | 'orange' | 'grapefruit';

export type TechniqueId = 'shaken' | 'stirred' | 'built' | 'topped' | 'custom';

export type ScaleMode = 'servings' | 'targetVolume';

export type ChillingMethod = 'fridge' | 'iceTub';

export type PresetId =
  | 'negroni'
  | 'margarita'
  | 'old-fashioned'
  | 'daiquiri'
  | 'espresso-martini'
  | 'aperol-spritz'
  | 'moscow-mule'
  | 'paloma'
  | 'french-75'
  | 'sangria-punch'
  | 'whiskey-sour';

export type IngredientInput = {
  id: string;
  name: string;
  amount: number;
  unit: IngredientUnit;
  abvPercent: number;
  brix: number;
  acidPercent: number;
  category: IngredientCategory;
  addBeforeServing: boolean;
  citrusType?: CitrusType | null;
};

export type BatchInput = {
  recipeName: string;
  technique: TechniqueId;
  dilutionPercent: number;
  scaleMode: ScaleMode;
  guests: number;
  drinksPerGuest: number;
  targetVolume: number;
  targetVolumeUnit: OutputUnit;
  wasteBufferPercent: number;
  chillingMethod: ChillingMethod;
  ingredients: IngredientInput[];
};

export type BatchPreset = {
  id: PresetId;
  technique: TechniqueId;
  dilutionPercent: number;
  ingredients: IngredientInput[];
};

export type BatchErrorCode =
  | 'empty_ingredients'
  | 'too_many_ingredients'
  | 'invalid_ingredient_amount'
  | 'invalid_ingredient_abv'
  | 'invalid_ingredient_brix'
  | 'invalid_ingredient_acid'
  | 'zero_recipe_volume'
  | 'invalid_guests'
  | 'invalid_drinks_per_guest'
  | 'invalid_target_volume'
  | 'invalid_dilution'
  | 'invalid_waste_buffer';

export type BottleCounts = {
  count750ml: number;
  count1000ml: number;
  count1750ml: number;
  bestSizeMl: 750 | 1000 | 1750;
  bestCount: number;
  wasteMl: number;
};

export type ComputedIngredient = {
  id: string;
  name: string;
  category: IngredientCategory;
  addBeforeServing: boolean;
  citrusType: CitrusType | null;
  perServingMl: number;
  totalMl: number;
  totalMassG: number;
  ethanolMl: number;
  sugarG: number;
  acidG: number;
  abvPercent: number;
  brix: number;
  acidPercent: number;
  sharePercent: number;
  bottles: BottleCounts | null;
  citrusFruitCount: number | null;
};

export type FreezerStatus = 'pourable' | 'slushy' | 'freeze_solid';

export type BalanceProfile =
  | 'balanced_sour'
  | 'spirit_forward'
  | 'sessionable_fizzy'
  | 'tart'
  | 'sweet'
  | 'neutral';

export type LayerBreakdown = {
  spiritsMl: number;
  liqueursMl: number;
  produceAndMixersMl: number;
  dilutionWaterMl: number;
  sparklingToppersMl: number;
};

export type CitrusSummaryItem = {
  citrusType: CitrusType;
  juiceMl: number;
  fruitCount: number;
  yieldPerFruitMl: number;
};

export type IcePlan = {
  servingIceLb: number;
  chillingIceLb: number;
  totalIceLb: number;
  totalIceKg: number;
  bags5Lb: number;
  bags7Lb: number;
  bags2Kg: number;
};

export type BatchResultData = {
  servings: number;
  scaleFactor: number;
  perServingBatchableMl: number;
  perServingTopperMl: number;
  perServingDilutionMl: number;
  perServingTotalMl: number;
  undilutedBatchMl: number;
  dilutionWaterMl: number;
  preBatchTotalMl: number;
  topperTotalMl: number;
  finalServedTotalMl: number;
  effectiveDilutionRatio: number;
  preBatchAbvPercent: number;
  servedAbvPercent: number;
  preBatchBrix: number;
  servedBrix: number;
  servedAcidPercent: number;
  sugarToAcidRatio: number | null;
  totalSugarG: number;
  totalAcidG: number;
  totalEthanolMl: number;
  totalMassG: number;
  estimatedFreezingPointC: number;
  freezerStatus: FreezerStatus;
  balanceProfile: BalanceProfile;
  hasSparklingToppers: boolean;
  ingredients: ComputedIngredient[];
  layers: LayerBreakdown;
  citrusSummary: CitrusSummaryItem[];
  ice: IcePlan;
};

export type BatchCalculationResult =
  | { ok: true; data: BatchResultData }
  | { ok: false; error: BatchErrorCode };

export const ML_PER_OZ = 29.5735295625;
export const ML_PER_CL = 10;
export const ML_PER_DASH = 0.9;
export const ML_PER_PART = 30;
export const ML_PER_CUP = 236.5882365;
export const ML_PER_QUART = 946.352946;
export const LB_PER_KG = 2.2046226218;
export const KG_PER_2KG_BAG = 2;
export const SERVING_ICE_LB_PER_DRINK = 0.65;
export const CHILLING_ICE_LB_PER_LITER = 2.2;

export const MAX_INGREDIENTS = 24;
export const MAX_GUESTS = 500;
export const MAX_DRINKS_PER_GUEST = 12;
export const MAX_TARGET_VOLUME_ML = 200_000;
export const MAX_DILUTION_PERCENT = 45;
export const MAX_WASTE_BUFFER_PERCENT = 25;

export const TECHNIQUE_DEFAULT_DILUTION: Record<Exclude<TechniqueId, 'custom'>, number> = {
  shaken: 28,
  stirred: 20,
  built: 10,
  topped: 10,
};

export const CITRUS_YIELD_ML: Record<CitrusType, number> = {
  lime: 25,
  lemon: 40,
  orange: 75,
  grapefruit: 130,
};

export const TARGET_CONTAINER_PRESETS_ML = [750, 1000, 1750, 5000, 19000] as const;

export const UNIT_TO_ML: Record<IngredientUnit, number> = {
  oz: ML_PER_OZ,
  ml: 1,
  cl: ML_PER_CL,
  dash: ML_PER_DASH,
  part: ML_PER_PART,
};

export const OUTPUT_UNIT_TO_ML: Record<OutputUnit, number> = {
  ml: 1,
  l: 1000,
  oz: ML_PER_OZ,
  cups: ML_PER_CUP,
  quarts: ML_PER_QUART,
};

export function toMl(amount: number, unit: IngredientUnit): number {
  return amount * UNIT_TO_ML[unit];
}

export function fromMl(ml: number, unit: OutputUnit): number {
  return ml / OUTPUT_UNIT_TO_ML[unit];
}

export function convertOutputUnit(value: number, from: OutputUnit, to: OutputUnit): number {
  if (from === to) return value;
  const ml = value * OUTPUT_UNIT_TO_ML[from];
  return fromMl(ml, to);
}

export function estimateDensityGPerMl(abvPercent: number, brix: number): number {
  const e = Math.max(0, Math.min(1, abvPercent / 100));
  const b = Math.max(0, Math.min(0.85, brix / 100));
  // Smooth physical approximation for ethanol-water-sucrose mixtures at ~20°C
  const ethanolTerm = 1 - 0.105 * e - 0.095 * e * e;
  const sugarTerm = 0.45 * b;
  return Math.max(0.79, Math.min(1.45, ethanolTerm + sugarTerm));
}

export function detectCitrusType(name: string): CitrusType | null {
  const lower = name.toLowerCase();
  if (/\b(lime|chanh xanh|chánh xanh)\b/.test(lower)) return 'lime';
  if (/\b(lemon|chanh vàng|chanh)\b/.test(lower)) return 'lemon';
  if (/\b(grapefruit|bưởi)\b/.test(lower)) return 'grapefruit';
  if (/\b(orange juice|fresh orange|nước cam|cam)\b/.test(lower) && !/\b(liqueur|curacao|cointreau|triple sec|bitters|aperol)\b/.test(lower)) {
    return 'orange';
  }
  return null;
}

export function calculateBottleCounts(totalMl: number): BottleCounts {
  const safeMl = Math.max(0, totalMl);
  const sizes: readonly (750 | 1000 | 1750)[] = [750, 1000, 1750];
  const count750ml = Math.ceil(safeMl / 750);
  const count1000ml = Math.ceil(safeMl / 1000);
  const count1750ml = Math.ceil(safeMl / 1750);

  let bestSizeMl: 750 | 1000 | 1750 = 750;
  let bestCount = count750ml;
  let minWaste = count750ml * 750 - safeMl;

  for (const size of sizes) {
    const count = Math.ceil(safeMl / size);
    const waste = count * size - safeMl;
    // Pick lowest waste; prefer larger single bottles when waste ties or is very close (≤ 50 ml)
    if (waste < minWaste || (waste === minWaste && size > bestSizeMl)) {
      bestSizeMl = size;
      bestCount = count;
      minWaste = waste;
    }
  }

  return {
    count750ml,
    count1000ml,
    count1750ml,
    bestSizeMl,
    bestCount,
    wasteMl: Math.max(0, minWaste),
  };
}

export function defaultBrixForCategory(category: IngredientCategory): number {
  switch (category) {
    case 'spirit':
      return 0;
    case 'liqueur':
      return 24;
    case 'citrus':
      return 8;
    case 'syrup':
      return 50;
    case 'mixer':
      return 8;
    case 'sparkling':
      return 4;
    case 'water':
      return 0;
  }
}

export function defaultAbvForCategory(category: IngredientCategory): number {
  switch (category) {
    case 'spirit':
      return 40;
    case 'liqueur':
      return 20;
    default:
      return 0;
  }
}

export function defaultAcidForCategory(category: IngredientCategory): number {
  switch (category) {
    case 'citrus':
      return 6;
    case 'mixer':
      return 0.2;
    case 'sparkling':
      return 0.2;
    default:
      return 0;
  }
}

export function estimateFreezingPointC(abvPercent: number, brixPercent: number): number {
  // Empirical cocktail freezing point approximation: ethanol dominates (~ -0.58°C per % ABV),
  // dissolved sugars add modest depression (~ -0.10°C per °Brix).
  const point = -(0.58 * abvPercent + 0.1 * brixPercent);
  return Math.max(-45, Math.min(0, Math.round(point * 10) / 10));
}

export function classifyFreezerStatus(freezingPointC: number): FreezerStatus {
  // Standard home freezer is around -18°C (0°F).
  if (freezingPointC <= -17.5) return 'pourable';
  if (freezingPointC <= -12.0) return 'slushy';
  return 'freeze_solid';
}

export function classifyBalance(
  abvPercent: number,
  brix: number,
  acidPercent: number,
  hasSparkling: boolean,
): BalanceProfile {
  if (hasSparkling && abvPercent < 15) return 'sessionable_fizzy';
  if (acidPercent < 0.25 && abvPercent >= 18) return 'spirit_forward';
  if (acidPercent >= 0.4) {
    const ratio = brix / acidPercent;
    if (ratio < 8) return 'tart';
    if (ratio > 18) return 'sweet';
    return 'balanced_sour';
  }
  if (brix >= 14) return 'sweet';
  return 'neutral';
}

export const BATCH_PRESETS: readonly BatchPreset[] = [
  {
    id: 'margarita',
    technique: 'shaken',
    dilutionPercent: 28,
    ingredients: [
      {
        id: 'tequila',
        name: 'Blanco Tequila',
        amount: 2,
        unit: 'oz',
        abvPercent: 40,
        brix: 0,
        acidPercent: 0,
        category: 'spirit',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'cointreau',
        name: 'Orange Liqueur (Triple Sec)',
        amount: 0.75,
        unit: 'oz',
        abvPercent: 40,
        brix: 24,
        acidPercent: 0,
        category: 'liqueur',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'lime',
        name: 'Fresh Lime Juice',
        amount: 1,
        unit: 'oz',
        abvPercent: 0,
        brix: 8,
        acidPercent: 6,
        category: 'citrus',
        addBeforeServing: false,
        citrusType: 'lime',
      },
      {
        id: 'agave',
        name: 'Agave Syrup (1:1)',
        amount: 0.25,
        unit: 'oz',
        abvPercent: 0,
        brix: 50,
        acidPercent: 0,
        category: 'syrup',
        addBeforeServing: false,
        citrusType: null,
      },
    ],
  },
  {
    id: 'negroni',
    technique: 'stirred',
    dilutionPercent: 20,
    ingredients: [
      {
        id: 'gin',
        name: 'London Dry Gin',
        amount: 1,
        unit: 'oz',
        abvPercent: 40,
        brix: 0,
        acidPercent: 0,
        category: 'spirit',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'campari',
        name: 'Campari',
        amount: 1,
        unit: 'oz',
        abvPercent: 24,
        brix: 24,
        acidPercent: 0,
        category: 'liqueur',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'vermouth',
        name: 'Sweet Vermouth',
        amount: 1,
        unit: 'oz',
        abvPercent: 16,
        brix: 16,
        acidPercent: 0.6,
        category: 'liqueur',
        addBeforeServing: false,
        citrusType: null,
      },
    ],
  },
  {
    id: 'old-fashioned',
    technique: 'stirred',
    dilutionPercent: 20,
    ingredients: [
      {
        id: 'bourbon',
        name: 'Bourbon Whiskey',
        amount: 2,
        unit: 'oz',
        abvPercent: 45,
        brix: 0,
        acidPercent: 0,
        category: 'spirit',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'rich-syrup',
        name: 'Rich Simple Syrup (2:1)',
        amount: 0.25,
        unit: 'oz',
        abvPercent: 0,
        brix: 66.7,
        acidPercent: 0,
        category: 'syrup',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'bitters',
        name: 'Angostura Bitters',
        amount: 2,
        unit: 'dash',
        abvPercent: 44.7,
        brix: 2,
        acidPercent: 0,
        category: 'liqueur',
        addBeforeServing: false,
        citrusType: null,
      },
    ],
  },
  {
    id: 'daiquiri',
    technique: 'shaken',
    dilutionPercent: 28,
    ingredients: [
      {
        id: 'rum',
        name: 'White Rum',
        amount: 2,
        unit: 'oz',
        abvPercent: 40,
        brix: 0,
        acidPercent: 0,
        category: 'spirit',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'lime',
        name: 'Fresh Lime Juice',
        amount: 1,
        unit: 'oz',
        abvPercent: 0,
        brix: 8,
        acidPercent: 6,
        category: 'citrus',
        addBeforeServing: false,
        citrusType: 'lime',
      },
      {
        id: 'simple',
        name: 'Simple Syrup (1:1)',
        amount: 0.75,
        unit: 'oz',
        abvPercent: 0,
        brix: 50,
        acidPercent: 0,
        category: 'syrup',
        addBeforeServing: false,
        citrusType: null,
      },
    ],
  },
  {
    id: 'espresso-martini',
    technique: 'shaken',
    dilutionPercent: 28,
    ingredients: [
      {
        id: 'vodka',
        name: 'Vodka',
        amount: 1.5,
        unit: 'oz',
        abvPercent: 40,
        brix: 0,
        acidPercent: 0,
        category: 'spirit',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'espresso',
        name: 'Fresh Chilled Espresso',
        amount: 1,
        unit: 'oz',
        abvPercent: 0,
        brix: 1,
        acidPercent: 0.1,
        category: 'mixer',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'coffee-liq',
        name: 'Coffee Liqueur',
        amount: 0.75,
        unit: 'oz',
        abvPercent: 20,
        brix: 35,
        acidPercent: 0,
        category: 'liqueur',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'simple',
        name: 'Simple Syrup (1:1)',
        amount: 0.25,
        unit: 'oz',
        abvPercent: 0,
        brix: 50,
        acidPercent: 0,
        category: 'syrup',
        addBeforeServing: false,
        citrusType: null,
      },
    ],
  },
  {
    id: 'aperol-spritz',
    technique: 'topped',
    dilutionPercent: 10,
    ingredients: [
      {
        id: 'aperol',
        name: 'Aperol',
        amount: 2,
        unit: 'oz',
        abvPercent: 11,
        brix: 27,
        acidPercent: 0,
        category: 'liqueur',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'prosecco',
        name: 'Prosecco',
        amount: 3,
        unit: 'oz',
        abvPercent: 11,
        brix: 1.2,
        acidPercent: 0.6,
        category: 'sparkling',
        addBeforeServing: true,
        citrusType: null,
      },
      {
        id: 'soda',
        name: 'Soda Water',
        amount: 1,
        unit: 'oz',
        abvPercent: 0,
        brix: 0,
        acidPercent: 0,
        category: 'sparkling',
        addBeforeServing: true,
        citrusType: null,
      },
    ],
  },
  {
    id: 'moscow-mule',
    technique: 'built',
    dilutionPercent: 10,
    ingredients: [
      {
        id: 'vodka',
        name: 'Vodka',
        amount: 2,
        unit: 'oz',
        abvPercent: 40,
        brix: 0,
        acidPercent: 0,
        category: 'spirit',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'lime',
        name: 'Fresh Lime Juice',
        amount: 0.5,
        unit: 'oz',
        abvPercent: 0,
        brix: 8,
        acidPercent: 6,
        category: 'citrus',
        addBeforeServing: false,
        citrusType: 'lime',
      },
      {
        id: 'ginger-beer',
        name: 'Ginger Beer',
        amount: 4,
        unit: 'oz',
        abvPercent: 0,
        brix: 10,
        acidPercent: 0.2,
        category: 'sparkling',
        addBeforeServing: true,
        citrusType: null,
      },
    ],
  },
  {
    id: 'paloma',
    technique: 'built',
    dilutionPercent: 10,
    ingredients: [
      {
        id: 'tequila',
        name: 'Blanco Tequila',
        amount: 2,
        unit: 'oz',
        abvPercent: 40,
        brix: 0,
        acidPercent: 0,
        category: 'spirit',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'lime',
        name: 'Fresh Lime Juice',
        amount: 0.5,
        unit: 'oz',
        abvPercent: 0,
        brix: 8,
        acidPercent: 6,
        category: 'citrus',
        addBeforeServing: false,
        citrusType: 'lime',
      },
      {
        id: 'gf-soda',
        name: 'Grapefruit Soda',
        amount: 4,
        unit: 'oz',
        abvPercent: 0,
        brix: 11,
        acidPercent: 0.35,
        category: 'sparkling',
        addBeforeServing: true,
        citrusType: null,
      },
    ],
  },
  {
    id: 'french-75',
    technique: 'topped',
    dilutionPercent: 25,
    ingredients: [
      {
        id: 'gin',
        name: 'London Dry Gin',
        amount: 1,
        unit: 'oz',
        abvPercent: 40,
        brix: 0,
        acidPercent: 0,
        category: 'spirit',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'lemon',
        name: 'Fresh Lemon Juice',
        amount: 0.5,
        unit: 'oz',
        abvPercent: 0,
        brix: 8,
        acidPercent: 6,
        category: 'citrus',
        addBeforeServing: false,
        citrusType: 'lemon',
      },
      {
        id: 'simple',
        name: 'Simple Syrup (1:1)',
        amount: 0.5,
        unit: 'oz',
        abvPercent: 0,
        brix: 50,
        acidPercent: 0,
        category: 'syrup',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'champagne',
        name: 'Brut Champagne',
        amount: 3,
        unit: 'oz',
        abvPercent: 12,
        brix: 0.8,
        acidPercent: 0.65,
        category: 'sparkling',
        addBeforeServing: true,
        citrusType: null,
      },
    ],
  },
  {
    id: 'sangria-punch',
    technique: 'built',
    dilutionPercent: 10,
    ingredients: [
      {
        id: 'red-wine',
        name: 'Dry Red Wine',
        amount: 3,
        unit: 'oz',
        abvPercent: 13,
        brix: 0.5,
        acidPercent: 0.6,
        category: 'liqueur',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'brandy',
        name: 'Spanish Brandy',
        amount: 0.75,
        unit: 'oz',
        abvPercent: 40,
        brix: 0,
        acidPercent: 0,
        category: 'spirit',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'triple-sec',
        name: 'Orange Liqueur',
        amount: 0.5,
        unit: 'oz',
        abvPercent: 40,
        brix: 24,
        acidPercent: 0,
        category: 'liqueur',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'orange-juice',
        name: 'Fresh Orange Juice',
        amount: 1,
        unit: 'oz',
        abvPercent: 0,
        brix: 11,
        acidPercent: 0.9,
        category: 'citrus',
        addBeforeServing: false,
        citrusType: 'orange',
      },
      {
        id: 'simple',
        name: 'Simple Syrup (1:1)',
        amount: 0.25,
        unit: 'oz',
        abvPercent: 0,
        brix: 50,
        acidPercent: 0,
        category: 'syrup',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'club-soda',
        name: 'Club Soda',
        amount: 1.5,
        unit: 'oz',
        abvPercent: 0,
        brix: 0,
        acidPercent: 0,
        category: 'sparkling',
        addBeforeServing: true,
        citrusType: null,
      },
    ],
  },
  {
    id: 'whiskey-sour',
    technique: 'shaken',
    dilutionPercent: 28,
    ingredients: [
      {
        id: 'bourbon',
        name: 'Bourbon Whiskey',
        amount: 2,
        unit: 'oz',
        abvPercent: 45,
        brix: 0,
        acidPercent: 0,
        category: 'spirit',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'lemon',
        name: 'Fresh Lemon Juice',
        amount: 0.75,
        unit: 'oz',
        abvPercent: 0,
        brix: 8,
        acidPercent: 6,
        category: 'citrus',
        addBeforeServing: false,
        citrusType: 'lemon',
      },
      {
        id: 'simple',
        name: 'Simple Syrup (1:1)',
        amount: 0.75,
        unit: 'oz',
        abvPercent: 0,
        brix: 50,
        acidPercent: 0,
        category: 'syrup',
        addBeforeServing: false,
        citrusType: null,
      },
      {
        id: 'bitters',
        name: 'Angostura Bitters',
        amount: 2,
        unit: 'dash',
        abvPercent: 44.7,
        brix: 2,
        acidPercent: 0,
        category: 'liqueur',
        addBeforeServing: false,
        citrusType: null,
      },
    ],
  },
];

export const DEFAULT_PRESET: BatchPreset = BATCH_PRESETS[0];

export function clonePresetIngredients(preset: BatchPreset): IngredientInput[] {
  return preset.ingredients.map((item) => ({ ...item }));
}

export const DEFAULT_BATCH_INPUT: BatchInput = {
  recipeName: 'Margarita',
  technique: DEFAULT_PRESET.technique,
  dilutionPercent: DEFAULT_PRESET.dilutionPercent,
  scaleMode: 'servings',
  guests: 12,
  drinksPerGuest: 2,
  targetVolume: 5,
  targetVolumeUnit: 'l',
  wasteBufferPercent: 0,
  chillingMethod: 'iceTub',
  ingredients: clonePresetIngredients(DEFAULT_PRESET),
};

export function calculateBatch(input: BatchInput): BatchCalculationResult {
  if (!input.ingredients || input.ingredients.length === 0) {
    return { ok: false, error: 'empty_ingredients' };
  }
  if (input.ingredients.length > MAX_INGREDIENTS) {
    return { ok: false, error: 'too_many_ingredients' };
  }
  if (
    !Number.isFinite(input.dilutionPercent) ||
    input.dilutionPercent < 0 ||
    input.dilutionPercent > MAX_DILUTION_PERCENT
  ) {
    return { ok: false, error: 'invalid_dilution' };
  }
  if (
    !Number.isFinite(input.wasteBufferPercent) ||
    input.wasteBufferPercent < 0 ||
    input.wasteBufferPercent > MAX_WASTE_BUFFER_PERCENT
  ) {
    return { ok: false, error: 'invalid_waste_buffer' };
  }

  let perServingBatchableMl = 0;
  let perServingTopperMl = 0;

  for (const ing of input.ingredients) {
    if (!Number.isFinite(ing.amount) || ing.amount < 0 || ing.amount > 10_000) {
      return { ok: false, error: 'invalid_ingredient_amount' };
    }
    if (!Number.isFinite(ing.abvPercent) || ing.abvPercent < 0 || ing.abvPercent > 100) {
      return { ok: false, error: 'invalid_ingredient_abv' };
    }
    if (!Number.isFinite(ing.brix) || ing.brix < 0 || ing.brix > 85) {
      return { ok: false, error: 'invalid_ingredient_brix' };
    }
    if (!Number.isFinite(ing.acidPercent) || ing.acidPercent < 0 || ing.acidPercent > 10) {
      return { ok: false, error: 'invalid_ingredient_acid' };
    }

    const ml = toMl(ing.amount, ing.unit);
    const shouldHoldForServing = ing.addBeforeServing || ing.category === 'sparkling';
    if (shouldHoldForServing) {
      perServingTopperMl += ml;
    } else {
      perServingBatchableMl += ml;
    }
  }

  const perServingRawTotalMl = perServingBatchableMl + perServingTopperMl;
  if (perServingRawTotalMl <= 0) {
    return { ok: false, error: 'zero_recipe_volume' };
  }

  const dilutionFraction = input.dilutionPercent / 100;
  const perServingDilutionMl = perServingBatchableMl * dilutionFraction;
  const perServingTotalMl = perServingRawTotalMl + perServingDilutionMl;

  let baseServings = 0;
  if (input.scaleMode === 'servings') {
    if (!Number.isFinite(input.guests) || input.guests < 1 || input.guests > MAX_GUESTS) {
      return { ok: false, error: 'invalid_guests' };
    }
    if (
      !Number.isFinite(input.drinksPerGuest) ||
      input.drinksPerGuest < 0.5 ||
      input.drinksPerGuest > MAX_DRINKS_PER_GUEST
    ) {
      return { ok: false, error: 'invalid_drinks_per_guest' };
    }
    baseServings = input.guests * input.drinksPerGuest;
  } else {
    const targetMl = input.targetVolume * OUTPUT_UNIT_TO_ML[input.targetVolumeUnit];
    if (!Number.isFinite(targetMl) || targetMl <= 0 || targetMl > MAX_TARGET_VOLUME_ML) {
      return { ok: false, error: 'invalid_target_volume' };
    }
    baseServings = targetMl / perServingTotalMl;
  }

  const wasteMultiplier = 1 + input.wasteBufferPercent / 100;
  const scaleFactor = baseServings * wasteMultiplier;

  const undilutedBatchMl = perServingBatchableMl * scaleFactor;
  const dilutionWaterMl = perServingDilutionMl * scaleFactor;
  const preBatchTotalMl = undilutedBatchMl + dilutionWaterMl;
  const topperTotalMl = perServingTopperMl * scaleFactor;
  const finalServedTotalMl = preBatchTotalMl + topperTotalMl;

  let preBatchEthanolMl = 0;
  let preBatchSugarG = 0;
  let preBatchAcidG = 0;
  let preBatchMassG = dilutionWaterMl; // water density = 1.000 g/ml

  let topperEthanolMl = 0;
  let topperSugarG = 0;
  let topperAcidG = 0;
  let topperMassG = 0;

  let spiritsMl = 0;
  let liqueursMl = 0;
  let produceAndMixersMl = 0;
  let extraWaterMl = 0;

  const citrusMap = new Map<CitrusType, number>();
  const computedIngredients: ComputedIngredient[] = [];

  for (const ing of input.ingredients) {
    const perServingMl = toMl(ing.amount, ing.unit);
    const totalMl = perServingMl * scaleFactor;
    const density = estimateDensityGPerMl(ing.abvPercent, ing.brix);
    const totalMassG = totalMl * density;
    const ethanolMl = totalMl * (ing.abvPercent / 100);
    const sugarG = totalMassG * (ing.brix / 100);
    const acidG = totalMassG * (ing.acidPercent / 100);
    const addBeforeServing = ing.addBeforeServing || ing.category === 'sparkling';

    if (addBeforeServing) {
      topperEthanolMl += ethanolMl;
      topperSugarG += sugarG;
      topperAcidG += acidG;
      topperMassG += totalMassG;
    } else {
      preBatchEthanolMl += ethanolMl;
      preBatchSugarG += sugarG;
      preBatchAcidG += acidG;
      preBatchMassG += totalMassG;

      switch (ing.category) {
        case 'spirit':
          spiritsMl += totalMl;
          break;
        case 'liqueur':
          liqueursMl += totalMl;
          break;
        case 'water':
          extraWaterMl += totalMl;
          break;
        default:
          produceAndMixersMl += totalMl;
          break;
      }
    }

    const citrusType =
      ing.citrusType !== undefined
        ? ing.citrusType
        : ing.category === 'citrus'
          ? detectCitrusType(ing.name)
          : null;

    let citrusFruitCount: number | null = null;
    if (citrusType && totalMl > 0) {
      citrusFruitCount = Math.ceil(totalMl / CITRUS_YIELD_ML[citrusType]);
      citrusMap.set(citrusType, (citrusMap.get(citrusType) ?? 0) + totalMl);
    }

    const needsBottles = ing.category !== 'water' && ing.category !== 'citrus' && totalMl > 0;
    const bottles = needsBottles ? calculateBottleCounts(totalMl) : null;

    computedIngredients.push({
      id: ing.id,
      name: ing.name,
      category: ing.category,
      addBeforeServing,
      citrusType,
      perServingMl,
      totalMl,
      totalMassG,
      ethanolMl,
      sugarG,
      acidG,
      abvPercent: ing.abvPercent,
      brix: ing.brix,
      acidPercent: ing.acidPercent,
      sharePercent: finalServedTotalMl > 0 ? (totalMl / finalServedTotalMl) * 100 : 0,
      bottles,
      citrusFruitCount,
    });
  }

  const totalEthanolMl = preBatchEthanolMl + topperEthanolMl;
  const totalSugarG = preBatchSugarG + topperSugarG;
  const totalAcidG = preBatchAcidG + topperAcidG;
  const totalMassG = preBatchMassG + topperMassG;

  const preBatchAbvPercent = preBatchTotalMl > 0 ? (preBatchEthanolMl / preBatchTotalMl) * 100 : 0;
  const servedAbvPercent = finalServedTotalMl > 0 ? (totalEthanolMl / finalServedTotalMl) * 100 : 0;
  const preBatchBrix = preBatchMassG > 0 ? (preBatchSugarG / preBatchMassG) * 100 : 0;
  const servedBrix = totalMassG > 0 ? (totalSugarG / totalMassG) * 100 : 0;
  const servedAcidPercent = totalMassG > 0 ? (totalAcidG / totalMassG) * 100 : 0;
  const sugarToAcidRatio = servedAcidPercent > 0.01 ? servedBrix / servedAcidPercent : null;

  const effectiveDilutionRatio =
    undilutedBatchMl > 0 ? dilutionWaterMl / (undilutedBatchMl + dilutionWaterMl) : 0;

  const estimatedFreezingPointC = estimateFreezingPointC(preBatchAbvPercent, preBatchBrix);
  const freezerStatus = classifyFreezerStatus(estimatedFreezingPointC);
  const hasSparklingToppers = topperTotalMl > 0;
  const balanceProfile = classifyBalance(
    servedAbvPercent,
    servedBrix,
    servedAcidPercent,
    hasSparklingToppers,
  );

  const citrusSummary: CitrusSummaryItem[] = Array.from(citrusMap.entries()).map(
    ([citrusType, juiceMl]) => ({
      citrusType,
      juiceMl,
      yieldPerFruitMl: CITRUS_YIELD_ML[citrusType],
      fruitCount: Math.ceil(juiceMl / CITRUS_YIELD_ML[citrusType]),
    }),
  );

  const servingIceLb = baseServings * SERVING_ICE_LB_PER_DRINK;
  const batchLiters = finalServedTotalMl / 1000;
  const chillingIceLb =
    input.chillingMethod === 'iceTub' ? Math.max(5, batchLiters * CHILLING_ICE_LB_PER_LITER) : 0;
  const totalIceLb = servingIceLb + chillingIceLb;
  const totalIceKg = totalIceLb / LB_PER_KG;

  const ice: IcePlan = {
    servingIceLb,
    chillingIceLb,
    totalIceLb,
    totalIceKg,
    bags5Lb: Math.ceil(totalIceLb / 5),
    bags7Lb: Math.ceil(totalIceLb / 7),
    bags2Kg: Math.ceil(totalIceKg / KG_PER_2KG_BAG),
  };

  return {
    ok: true,
    data: {
      servings: baseServings,
      scaleFactor,
      perServingBatchableMl,
      perServingTopperMl,
      perServingDilutionMl,
      perServingTotalMl,
      undilutedBatchMl,
      dilutionWaterMl,
      preBatchTotalMl,
      topperTotalMl,
      finalServedTotalMl,
      effectiveDilutionRatio,
      preBatchAbvPercent,
      servedAbvPercent,
      preBatchBrix,
      servedBrix,
      servedAcidPercent,
      sugarToAcidRatio,
      totalSugarG,
      totalAcidG,
      totalEthanolMl,
      totalMassG,
      estimatedFreezingPointC,
      freezerStatus,
      balanceProfile,
      hasSparklingToppers,
      ingredients: computedIngredients,
      layers: {
        spiritsMl,
        liqueursMl,
        produceAndMixersMl,
        dilutionWaterMl: dilutionWaterMl + extraWaterMl,
        sparklingToppersMl: topperTotalMl,
      },
      citrusSummary,
      ice,
    },
  };
}
