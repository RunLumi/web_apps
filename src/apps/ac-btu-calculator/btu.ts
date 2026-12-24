export type UnitSystem = 'imperial' | 'metric';
export type SunExposure = 'shaded' | 'average' | 'sunny';
export type Insulation = 'good' | 'average' | 'poor';

export type BtuInput = {
  units: UnitSystem;
  length: number;
  width: number;
  ceilingHeight: number;
  sun: SunExposure;
  occupants: number;
  isKitchen: boolean;
  insulation: Insulation;
};

export type BtuResult = {
  areaSqFt: number;
  areaSqM: number;
  baseBtu: number;
  heightFactor: number;
  sunAdjBtu: number;
  occupantAdjBtu: number;
  kitchenAdjBtu: number;
  insulationAdjBtu: number;
  totalBtu: number;
  recommendedBtu: number;
  kwCooling: number;
  tonsCooling: number;
  hpApprox: number;
};

export const METERS_PER_FOOT = 0.3048;
export const SQM_PER_SQFT = METERS_PER_FOOT * METERS_PER_FOOT;
export const STANDARD_CEILING_FT = 8;
/** Ceilings up to 2.44 m (the metric rounding of 8 ft) count as standard height. */
export const STANDARD_CEILING_LIMIT_FT = 2.44 / METERS_PER_FOOT;
export const BTU_PER_KW = 3412.14;
export const BTU_PER_TON = 12000;
export const BTU_PER_HP = 9000;
export const BTU_PER_EXTRA_OCCUPANT = 600;
export const KITCHEN_BONUS_BTU = 4000;

export const MAX_DIMENSION = 1000;
export const MAX_CEILING_HEIGHT = 100;
export const MAX_OCCUPANTS = 500;

export const STANDARD_AC_SIZES: readonly number[] = [
  5000, 6000, 8000, 9000, 10000, 12000, 14000, 15000, 18000, 21000, 24000, 30000, 36000, 48000,
  60000,
];

export const DEFAULT_BTU_INPUT: BtuInput = {
  units: 'imperial',
  length: 15,
  width: 20,
  ceilingHeight: 8,
  sun: 'average',
  occupants: 2,
  isKitchen: false,
  insulation: 'average',
};

const SUN_RATES: Record<SunExposure, number> = {
  shaded: -0.1,
  average: 0,
  sunny: 0.1,
};

const INSULATION_RATES: Record<Insulation, number> = {
  good: -0.05,
  average: 0,
  poor: 0.15,
};

/**
 * ENERGY STAR room air conditioner base sizing table (BTU/h) by floor area (sq ft).
 * Rooms larger than 2,500 sq ft scale linearly at 20 BTU/h per sq ft.
 */
export function lookupBaseBtu(rawAreaSqFt: number): number {
  // Drop floating-point noise so a metric room of exactly 300 sq ft stays in the 300 bracket.
  const areaSqFt = Math.round(rawAreaSqFt * 1e6) / 1e6;
  if (areaSqFt <= 150) return 5000;
  if (areaSqFt <= 250) return 6000;
  if (areaSqFt <= 300) return 7000;
  if (areaSqFt <= 350) return 8000;
  if (areaSqFt <= 400) return 9000;
  if (areaSqFt <= 450) return 10000;
  if (areaSqFt <= 550) return 12000;
  if (areaSqFt <= 700) return 14000;
  if (areaSqFt <= 1000) return 18000;
  if (areaSqFt <= 1200) return 21000;
  if (areaSqFt <= 1400) return 23000;
  if (areaSqFt <= 1500) return 24000;
  if (areaSqFt <= 2000) return 30000;
  if (areaSqFt <= 2500) return 34000;
  return Math.round(areaSqFt * 20);
}

/**
 * Rounds a cooling load UP to the nearest standard residential/commercial AC unit size.
 * Loads above 60,000 BTU/h step up in 6,000 BTU/h (0.5 ton) increments.
 */
export function roundUpStandardBtu(totalBtu: number): number {
  const match = STANDARD_AC_SIZES.find((size) => size >= totalBtu - 1e-9);
  if (match !== undefined) return match;
  return Math.ceil((totalBtu - 1e-9) / 6000) * 6000;
}

export type DecimalSeparator = '.' | ',';

/**
 * Reads a typed dimension. A point or a comma marks the decimals, except that digits grouped in
 * threes with the locale's thousands separator (or spaces) are a thousands group: "1,000" is one
 * thousand in English and "4,572" is 4.572 where the decimal mark is a comma. Other text is NaN.
 */
export function parseDimension(raw: string, decimal: DecimalSeparator = '.'): number {
  const text = raw.trim();
  const group = decimal === '.' ? ',' : '\\.';
  const grouped = new RegExp(`^[1-9]\\d{0,2}(?:(?:\\s|${group})\\d{3})+(?:[${decimal}]\\d*)?$`);
  if (grouped.test(text)) {
    return Number(text.replace(new RegExp(`\\s|${group}`, 'g'), '').replace(',', '.'));
  }
  return /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text) ? Number(text.replace(',', '.')) : Number.NaN;
}

/**
 * Converts a typed dimension when the unit system changes. Six decimals keep feet-to-metre
 * conversions exact (15 ft = 4.572 m) and let a typed value survive a round trip (12.34 ft stays
 * 12.34 ft). Blank, invalid and non-positive text is left as typed.
 */
export function convertDimension(raw: string, factor: number, decimal: DecimalSeparator = '.'): string {
  const num = parseDimension(raw, decimal);
  if (!Number.isFinite(num) || num <= 0) return raw;
  const converted = Math.round(num * factor * 1e6) / 1e6;
  // Tiny results would print as "3.048e-7", which parseDimension rejects, so spell out the digits.
  const text = converted > 0 ? String(converted) : (num * factor).toFixed(20).replace(/0+$/, '');
  return text.replace('.', decimal);
}

export type BtuField = 'length' | 'width' | 'ceilingHeight' | 'occupants';

function isPositiveUpTo(value: number, max: number): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max;
}

function isWholeOccupants(value: number): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_OCCUPANTS;
}

/**
 * Lists the numeric fields that cannot be calculated: empty (NaN), zero or negative, above the
 * maximum, or an occupant count that is not a whole number from 1 to MAX_OCCUPANTS.
 */
export function invalidBtuFields(input: BtuInput): BtuField[] {
  const invalid: BtuField[] = [];
  if (!isPositiveUpTo(input.length, MAX_DIMENSION)) invalid.push('length');
  if (!isPositiveUpTo(input.width, MAX_DIMENSION)) invalid.push('width');
  if (!isPositiveUpTo(input.ceilingHeight, MAX_CEILING_HEIGHT)) invalid.push('ceilingHeight');
  if (!isWholeOccupants(input.occupants)) invalid.push('occupants');
  return invalid;
}

function isValidBtuInput(input: BtuInput): boolean {
  if (input.units !== 'imperial' && input.units !== 'metric') return false;
  if (input.sun !== 'shaded' && input.sun !== 'average' && input.sun !== 'sunny') return false;
  if (input.insulation !== 'good' && input.insulation !== 'average' && input.insulation !== 'poor') {
    return false;
  }
  if (typeof input.isKitchen !== 'boolean') return false;
  return invalidBtuFields(input).length === 0;
}

/**
 * Calculates required cooling capacity (BTU/h, kW, tons, and approximate HP)
 * based on the ENERGY STAR room sizing table with ceiling height, sun exposure,
 * occupant count, kitchen appliance heat, and envelope insulation adjustments.
 */
export function calculateBtu(input: BtuInput): BtuResult | null {
  if (!isValidBtuInput(input)) return null;

  const isImperial = input.units === 'imperial';
  const lengthFt = isImperial ? input.length : input.length / METERS_PER_FOOT;
  const widthFt = isImperial ? input.width : input.width / METERS_PER_FOOT;
  const heightFt = isImperial ? input.ceilingHeight : input.ceilingHeight / METERS_PER_FOOT;

  const areaSqFt = lengthFt * widthFt;
  const areaSqM = areaSqFt * SQM_PER_SQFT;

  const baseBtu = lookupBaseBtu(areaSqFt);
  const heightFactor = heightFt > STANDARD_CEILING_LIMIT_FT ? heightFt / STANDARD_CEILING_FT : 1;
  const heightAdjustedBase = baseBtu * heightFactor;

  // Envelope-driven adjustments scale with the height-adjusted base load,
  // while internal heat gains (occupants, kitchen) add fixed BTU offsets.
  const sunAdjBtu = heightAdjustedBase * SUN_RATES[input.sun];
  const occupantAdjBtu = input.occupants > 2 ? (input.occupants - 2) * BTU_PER_EXTRA_OCCUPANT : 0;
  const kitchenAdjBtu = input.isKitchen ? KITCHEN_BONUS_BTU : 0;
  const insulationAdjBtu = heightAdjustedBase * INSULATION_RATES[input.insulation];

  const totalBtu = Math.max(
    0,
    heightAdjustedBase + sunAdjBtu + occupantAdjBtu + kitchenAdjBtu + insulationAdjBtu,
  );
  const recommendedBtu = roundUpStandardBtu(totalBtu);

  const kwCooling = totalBtu / BTU_PER_KW;
  const tonsCooling = totalBtu / BTU_PER_TON;
  const hpApprox = totalBtu / BTU_PER_HP;

  return {
    areaSqFt,
    areaSqM,
    baseBtu,
    heightFactor,
    sunAdjBtu,
    occupantAdjBtu,
    kitchenAdjBtu,
    insulationAdjBtu,
    totalBtu,
    recommendedBtu,
    kwCooling,
    tonsCooling,
    hpApprox,
  };
}
