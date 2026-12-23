export type Unit = 'cup' | 'tbsp' | 'tsp' | 'floz' | 'ml' | 'g' | 'kg' | 'oz' | 'lb';

export type IngredientId =
  | 'ap-flour'
  | 'bread-flour'
  | 'cake-flour'
  | 'whole-wheat-flour'
  | 'granulated-sugar'
  | 'brown-sugar'
  | 'powdered-sugar'
  | 'butter'
  | 'water'
  | 'milk'
  | 'heavy-cream'
  | 'honey'
  | 'maple-syrup'
  | 'olive-oil'
  | 'cocoa-powder'
  | 'rolled-oats'
  | 'white-rice'
  | 'almond-flour'
  | 'peanut-butter'
  | 'fine-salt'
  | 'kosher-salt'
  | 'chocolate-chips';

export interface IngredientDef {
  readonly id: IngredientId;
  readonly gramsPerCup: number;
  readonly uiKey: string;
}

export interface ConversionResult {
  grams: number;
  kg: number;
  oz: number;
  lb: number;
  cups: number;
  tbsp: number;
  tsp: number;
  floz: number;
  ml: number;
}

export const US_CUP_ML = 236.588;
export const GRAMS_PER_OZ = 28.349523125;
export const GRAMS_PER_LB = 453.59237;
export const MAX_AMOUNT = 100_000;

export const VOLUME_UNITS = ['cup', 'tbsp', 'tsp', 'floz', 'ml'] as const;
export const WEIGHT_UNITS = ['g', 'kg', 'oz', 'lb'] as const;
export const ALL_UNITS: readonly Unit[] = [...VOLUME_UNITS, ...WEIGHT_UNITS];

const VOLUME_TO_CUPS: Record<(typeof VOLUME_UNITS)[number], number> = {
  cup: 1,
  tbsp: 1 / 16,
  tsp: 1 / 48,
  floz: 1 / 8,
  ml: 1 / US_CUP_ML,
};

const WEIGHT_TO_GRAMS: Record<(typeof WEIGHT_UNITS)[number], number> = {
  g: 1,
  kg: 1000,
  oz: GRAMS_PER_OZ,
  lb: GRAMS_PER_LB,
};

/** Standard US cup (236.588 mL) ingredient weights in grams. */
export const INGREDIENTS: readonly IngredientDef[] = [
  { id: 'ap-flour', gramsPerCup: 120, uiKey: 'ing_ap_flour' },
  { id: 'bread-flour', gramsPerCup: 127, uiKey: 'ing_bread_flour' },
  { id: 'cake-flour', gramsPerCup: 114, uiKey: 'ing_cake_flour' },
  { id: 'whole-wheat-flour', gramsPerCup: 128, uiKey: 'ing_whole_wheat_flour' },
  { id: 'granulated-sugar', gramsPerCup: 200, uiKey: 'ing_granulated_sugar' },
  { id: 'brown-sugar', gramsPerCup: 213, uiKey: 'ing_brown_sugar' },
  { id: 'powdered-sugar', gramsPerCup: 120, uiKey: 'ing_powdered_sugar' },
  { id: 'butter', gramsPerCup: 227, uiKey: 'ing_butter' },
  { id: 'water', gramsPerCup: 237, uiKey: 'ing_water' },
  { id: 'milk', gramsPerCup: 244, uiKey: 'ing_milk' },
  { id: 'heavy-cream', gramsPerCup: 238, uiKey: 'ing_heavy_cream' },
  { id: 'honey', gramsPerCup: 340, uiKey: 'ing_honey' },
  { id: 'maple-syrup', gramsPerCup: 315, uiKey: 'ing_maple_syrup' },
  { id: 'olive-oil', gramsPerCup: 216, uiKey: 'ing_olive_oil' },
  { id: 'cocoa-powder', gramsPerCup: 85, uiKey: 'ing_cocoa_powder' },
  { id: 'rolled-oats', gramsPerCup: 90, uiKey: 'ing_rolled_oats' },
  { id: 'white-rice', gramsPerCup: 185, uiKey: 'ing_white_rice' },
  { id: 'almond-flour', gramsPerCup: 96, uiKey: 'ing_almond_flour' },
  { id: 'peanut-butter', gramsPerCup: 258, uiKey: 'ing_peanut_butter' },
  { id: 'fine-salt', gramsPerCup: 288, uiKey: 'ing_fine_salt' },
  { id: 'kosher-salt', gramsPerCup: 144, uiKey: 'ing_kosher_salt' },
  { id: 'chocolate-chips', gramsPerCup: 170, uiKey: 'ing_chocolate_chips' },
];

const INGREDIENT_MAP: ReadonlyMap<IngredientId, IngredientDef> = new Map(
  INGREDIENTS.map((item) => [item.id, item]),
);

export function getIngredient(id: IngredientId): IngredientDef | undefined {
  return INGREDIENT_MAP.get(id);
}

function isVolumeUnit(unit: Unit): unit is (typeof VOLUME_UNITS)[number] {
  return Object.prototype.hasOwnProperty.call(VOLUME_TO_CUPS, unit);
}

function isWeightUnit(unit: Unit): unit is (typeof WEIGHT_UNITS)[number] {
  return Object.prototype.hasOwnProperty.call(WEIGHT_TO_GRAMS, unit);
}

/**
 * Converts an ingredient quantity between US volume units and metric/imperial weights
 * using the ingredient's standard US cup density.
 */
export function convertIngredient(
  amount: number,
  fromUnit: Unit,
  ingredientId: IngredientId,
): ConversionResult | null {
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    return null;
  }

  const ingredient = INGREDIENT_MAP.get(ingredientId);
  if (!ingredient) {
    return null;
  }

  let cups: number;
  let grams: number;

  if (isVolumeUnit(fromUnit)) {
    cups = amount * VOLUME_TO_CUPS[fromUnit];
    grams = cups * ingredient.gramsPerCup;
  } else if (isWeightUnit(fromUnit)) {
    grams = amount * WEIGHT_TO_GRAMS[fromUnit];
    cups = grams / ingredient.gramsPerCup;
  } else {
    return null;
  }

  return {
    grams,
    kg: grams / 1000,
    oz: grams / GRAMS_PER_OZ,
    lb: grams / GRAMS_PER_LB,
    cups,
    tbsp: cups * 16,
    tsp: cups * 48,
    floz: cups * 8,
    ml: cups * US_CUP_ML,
  };
}

function escapeCsvCell(value: string, delimiter: string): string {
  if (value.includes(delimiter) || /["\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

/**
 * Builds an RFC-4180 CSV summary of converted ingredient weights and volumes.
 * Pass the locale's field separator (';' in most European locales) so spreadsheets split cells correctly.
 */
export function buildConversionCsv(
  ingredientName: string,
  rows: { unitLabel: string; value: string }[],
  headers: [string, string],
  delimiter = ',',
): string {
  const csvRows: string[][] = [];
  if (ingredientName.trim()) {
    csvRows.push([ingredientName, '']);
  }
  csvRows.push([headers[0], headers[1]]);
  for (const row of rows) {
    csvRows.push([row.unitLabel, row.value]);
  }
  return csvRows
    .map((row) => row.map((cell) => escapeCsvCell(cell, delimiter)).join(delimiter))
    .join('\r\n');
}
