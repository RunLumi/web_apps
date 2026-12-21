/**
 * Pure NIST SP 811 engineering & everyday unit conversion engine.
 * Zero React, DOM, fetch, or storage dependencies.
 */

export type CategoryId =
  | 'length'
  | 'mass'
  | 'volume'
  | 'pressure'
  | 'torque'
  | 'energy'
  | 'power'
  | 'speed'
  | 'temperature';

export type UnitId =
  // Length
  | 'nm'
  | 'um'
  | 'mm'
  | 'cm'
  | 'm'
  | 'km'
  | 'in'
  | 'ft'
  | 'yd'
  | 'mi'
  | 'nmi'
  // Mass
  | 'ug'
  | 'mg'
  | 'g'
  | 'kg'
  | 't'
  | 'oz'
  | 'lb'
  | 'st'
  | 'short-ton'
  | 'long-ton'
  // Volume
  | 'mL'
  | 'L'
  | 'm3'
  | 'tsp'
  | 'tbsp'
  | 'fl-oz-us'
  | 'cup-us'
  | 'pt-us'
  | 'qt-us'
  | 'gal-us'
  | 'gal-uk'
  | 'in3'
  | 'ft3'
  // Pressure
  | 'Pa'
  | 'kPa'
  | 'MPa'
  | 'bar'
  | 'mbar'
  | 'atm'
  | 'psi'
  | 'mmHg'
  | 'inHg'
  // Torque
  | 'Nm'
  | 'kNm'
  | 'mNm'
  | 'Ncm'
  | 'lbf-ft'
  | 'lbf-in'
  | 'kgf-m'
  | 'ozf-in'
  // Energy
  | 'J'
  | 'kJ'
  | 'MJ'
  | 'cal'
  | 'kcal'
  | 'Wh'
  | 'kWh'
  | 'BTU'
  | 'ft-lbf'
  | 'eV'
  // Power
  | 'W'
  | 'kW'
  | 'MW'
  | 'hp-mech'
  | 'hp-metric'
  | 'BTU-h'
  | 'ft-lbf-s'
  // Speed
  | 'm-s'
  | 'km-h'
  | 'mph'
  | 'ft-s'
  | 'knot'
  | 'Mach'
  // Temperature
  | 'C'
  | 'F'
  | 'K'
  | 'R';

export type UnitSystemTag = 'si' | 'imperial' | 'other';

export type UnitDef = {
  id: UnitId;
  symbol: string;
  nameKey: string;
  system: UnitSystemTag;
  /** Exact conversion factor to category SI base unit (multiplicative categories). */
  toBase?: number;
  /** Exact flag for NIST SP 811 derived/defined constants. */
  exact: boolean;
  /** Optional custom converters for affine categories (temperature -> K). */
  toBaseFn?: (v: number) => number;
  fromBaseFn?: (k: number) => number;
};

export type CategoryDef = {
  id: CategoryId;
  nameKey: string;
  baseUnitId: UnitId;
  defaultFrom: UnitId;
  defaultTo: UnitId;
  defaultValue: string;
  isAffine: boolean;
  units: readonly UnitDef[];
};

export type BenchmarkPreset = {
  id: string;
  category: CategoryId;
  unitId: UnitId;
  targetUnitId: UnitId;
  value: number;
  labelKey: string;
  summaryKey: string;
};

export type ConversionErrorCode =
  | 'empty'
  | 'invalid-number'
  | 'out-of-range'
  | 'below-absolute-zero';

export type ValidationResult =
  | { ok: true; value: number }
  | { ok: false; code: ConversionErrorCode };

export const MIN_SIG_DIGITS = 2;
export const MAX_SIG_DIGITS = 10;
export const DEFAULT_SIG_DIGITS = 6;
export const MAX_ABS_INPUT = 1e18;

// Exact defining constants (CGPM / SI 2019 / NIST SP 811)
const G0 = 9.80665; // exact standard gravity, m/s²
const INCH_M = 0.0254; // exact international inch, m
const FOOT_M = 0.3048; // exact international foot, m
const YARD_M = 0.9144; // exact international yard, m
const MILE_M = 1609.344; // exact international mile, m
const NMI_M = 1852; // exact international nautical mile, m
const LB_KG = 0.45359237; // exact international avoirdupois pound, kg
const IN3_M3 = INCH_M * INCH_M * INCH_M; // 1.6387064e-5 m³ exact
const FT3_M3 = FOOT_M * FOOT_M * FOOT_M; // 0.028316846592 m³ exact
const GAL_US_M3 = 231 * IN3_M3; // 3.785411784e-3 m³ exact
const GAL_UK_M3 = 4.54609e-3; // exact Imperial gallon = 4.54609 L
const LBF_N = LB_KG * G0; // exact pound-force, N
const PSI_PA = LBF_N / (INCH_M * INCH_M); // NIST SP 811 psi -> Pa
const TORR_PA = 101325 / 760; // exact standard torr (1/760 atm)
const INHG_PA = 133.322387415 * 25.4; // conventional inHg at 0 °C (3386.38864... Pa)
const LBFFT_NM = LBF_N * FOOT_M; // 1.3558179483314004 N·m exact
const LBFIN_NM = LBF_N * INCH_M; // 0.1129848290276167 N·m exact
const BTU_IT_J = 1055.05585262; // exact International Table BTU, J
const EV_J = 1.602176634e-19; // exact 2019 SI elementary charge * 1 V, J
const SPEED_OF_SOUND_MS = 343; // ISA dry air at 20 °C, 1 atm (reference)

export const CATEGORIES: readonly CategoryDef[] = [
  {
    id: 'length',
    nameKey: 'catLength',
    baseUnitId: 'm',
    defaultFrom: 'in',
    defaultTo: 'mm',
    defaultValue: '1',
    isAffine: false,
    units: [
      { id: 'nm', symbol: 'nm', nameKey: 'uNm', system: 'si', toBase: 1e-9, exact: true },
      { id: 'um', symbol: 'µm', nameKey: 'uUm', system: 'si', toBase: 1e-6, exact: true },
      { id: 'mm', symbol: 'mm', nameKey: 'uMm', system: 'si', toBase: 1e-3, exact: true },
      { id: 'cm', symbol: 'cm', nameKey: 'uCm', system: 'si', toBase: 1e-2, exact: true },
      { id: 'm', symbol: 'm', nameKey: 'uM', system: 'si', toBase: 1, exact: true },
      { id: 'km', symbol: 'km', nameKey: 'uKm', system: 'si', toBase: 1000, exact: true },
      { id: 'in', symbol: 'in', nameKey: 'uIn', system: 'imperial', toBase: INCH_M, exact: true },
      { id: 'ft', symbol: 'ft', nameKey: 'uFt', system: 'imperial', toBase: FOOT_M, exact: true },
      { id: 'yd', symbol: 'yd', nameKey: 'uYd', system: 'imperial', toBase: YARD_M, exact: true },
      { id: 'mi', symbol: 'mi', nameKey: 'uMi', system: 'imperial', toBase: MILE_M, exact: true },
      { id: 'nmi', symbol: 'nmi', nameKey: 'uNmi', system: 'other', toBase: NMI_M, exact: true },
    ],
  },
  {
    id: 'mass',
    nameKey: 'catMass',
    baseUnitId: 'kg',
    defaultFrom: 'lb',
    defaultTo: 'kg',
    defaultValue: '10',
    isAffine: false,
    units: [
      { id: 'ug', symbol: 'µg', nameKey: 'uUg', system: 'si', toBase: 1e-9, exact: true },
      { id: 'mg', symbol: 'mg', nameKey: 'uMg', system: 'si', toBase: 1e-6, exact: true },
      { id: 'g', symbol: 'g', nameKey: 'uG', system: 'si', toBase: 1e-3, exact: true },
      { id: 'kg', symbol: 'kg', nameKey: 'uKg', system: 'si', toBase: 1, exact: true },
      { id: 't', symbol: 't', nameKey: 'uT', system: 'si', toBase: 1000, exact: true },
      { id: 'oz', symbol: 'oz', nameKey: 'uOz', system: 'imperial', toBase: LB_KG / 16, exact: true },
      { id: 'lb', symbol: 'lb', nameKey: 'uLb', system: 'imperial', toBase: LB_KG, exact: true },
      { id: 'st', symbol: 'st', nameKey: 'uSt', system: 'imperial', toBase: LB_KG * 14, exact: true },
      {
        id: 'short-ton',
        symbol: 'short ton',
        nameKey: 'uShortTon',
        system: 'imperial',
        toBase: LB_KG * 2000,
        exact: true,
      },
      {
        id: 'long-ton',
        symbol: 'long ton',
        nameKey: 'uLongTon',
        system: 'imperial',
        toBase: LB_KG * 2240,
        exact: true,
      },
    ],
  },
  {
    id: 'volume',
    nameKey: 'catVolume',
    baseUnitId: 'm3',
    defaultFrom: 'gal-us',
    defaultTo: 'L',
    defaultValue: '1',
    isAffine: false,
    units: [
      { id: 'mL', symbol: 'mL', nameKey: 'uMl', system: 'si', toBase: 1e-6, exact: true },
      { id: 'L', symbol: 'L', nameKey: 'uL', system: 'si', toBase: 1e-3, exact: true },
      { id: 'm3', symbol: 'm³', nameKey: 'uM3', system: 'si', toBase: 1, exact: true },
      {
        id: 'tsp',
        symbol: 'tsp',
        nameKey: 'uTsp',
        system: 'imperial',
        toBase: GAL_US_M3 / 768,
        exact: true,
      },
      {
        id: 'tbsp',
        symbol: 'tbsp',
        nameKey: 'uTbsp',
        system: 'imperial',
        toBase: GAL_US_M3 / 256,
        exact: true,
      },
      {
        id: 'fl-oz-us',
        symbol: 'fl oz (US)',
        nameKey: 'uFlOzUs',
        system: 'imperial',
        toBase: GAL_US_M3 / 128,
        exact: true,
      },
      {
        id: 'cup-us',
        symbol: 'cup (US)',
        nameKey: 'uCupUs',
        system: 'imperial',
        toBase: GAL_US_M3 / 16,
        exact: true,
      },
      {
        id: 'pt-us',
        symbol: 'pt (US)',
        nameKey: 'uPtUs',
        system: 'imperial',
        toBase: GAL_US_M3 / 8,
        exact: true,
      },
      {
        id: 'qt-us',
        symbol: 'qt (US)',
        nameKey: 'uQtUs',
        system: 'imperial',
        toBase: GAL_US_M3 / 4,
        exact: true,
      },
      {
        id: 'gal-us',
        symbol: 'gal (US)',
        nameKey: 'uGalUs',
        system: 'imperial',
        toBase: GAL_US_M3,
        exact: true,
      },
      {
        id: 'gal-uk',
        symbol: 'gal (UK)',
        nameKey: 'uGalUk',
        system: 'imperial',
        toBase: GAL_UK_M3,
        exact: true,
      },
      { id: 'in3', symbol: 'in³', nameKey: 'uIn3', system: 'imperial', toBase: IN3_M3, exact: true },
      { id: 'ft3', symbol: 'ft³', nameKey: 'uFt3', system: 'imperial', toBase: FT3_M3, exact: true },
    ],
  },
  {
    id: 'pressure',
    nameKey: 'catPressure',
    baseUnitId: 'Pa',
    defaultFrom: 'atm',
    defaultTo: 'psi',
    defaultValue: '1',
    isAffine: false,
    units: [
      { id: 'Pa', symbol: 'Pa', nameKey: 'uPa', system: 'si', toBase: 1, exact: true },
      { id: 'kPa', symbol: 'kPa', nameKey: 'uKpa', system: 'si', toBase: 1000, exact: true },
      { id: 'MPa', symbol: 'MPa', nameKey: 'uMpa', system: 'si', toBase: 1e6, exact: true },
      { id: 'bar', symbol: 'bar', nameKey: 'uBar', system: 'other', toBase: 1e5, exact: true },
      { id: 'mbar', symbol: 'mbar', nameKey: 'uMbar', system: 'other', toBase: 100, exact: true },
      { id: 'atm', symbol: 'atm', nameKey: 'uAtm', system: 'other', toBase: 101325, exact: true },
      { id: 'psi', symbol: 'psi', nameKey: 'uPsi', system: 'imperial', toBase: PSI_PA, exact: false },
      {
        id: 'mmHg',
        symbol: 'mmHg / torr',
        nameKey: 'uMmhg',
        system: 'other',
        toBase: TORR_PA,
        exact: false,
      },
      {
        id: 'inHg',
        symbol: 'inHg',
        nameKey: 'uInhg',
        system: 'imperial',
        toBase: INHG_PA,
        exact: false,
      },
    ],
  },
  {
    id: 'torque',
    nameKey: 'catTorque',
    baseUnitId: 'Nm',
    defaultFrom: 'Nm',
    defaultTo: 'lbf-ft',
    defaultValue: '100',
    isAffine: false,
    units: [
      { id: 'Nm', symbol: 'N·m', nameKey: 'uNmT', system: 'si', toBase: 1, exact: true },
      { id: 'kNm', symbol: 'kN·m', nameKey: 'uKnm', system: 'si', toBase: 1000, exact: true },
      { id: 'mNm', symbol: 'mN·m', nameKey: 'uMnm', system: 'si', toBase: 1e-3, exact: true },
      { id: 'Ncm', symbol: 'N·cm', nameKey: 'uNcm', system: 'si', toBase: 1e-2, exact: true },
      {
        id: 'lbf-ft',
        symbol: 'lbf·ft',
        nameKey: 'uLbfFt',
        system: 'imperial',
        toBase: LBFFT_NM,
        exact: false,
      },
      {
        id: 'lbf-in',
        symbol: 'lbf·in',
        nameKey: 'uLbfIn',
        system: 'imperial',
        toBase: LBFIN_NM,
        exact: false,
      },
      { id: 'kgf-m', symbol: 'kgf·m', nameKey: 'uKgfM', system: 'other', toBase: G0, exact: true },
      {
        id: 'ozf-in',
        symbol: 'ozf·in',
        nameKey: 'uOzfIn',
        system: 'imperial',
        toBase: LBFIN_NM / 16,
        exact: false,
      },
    ],
  },
  {
    id: 'energy',
    nameKey: 'catEnergy',
    baseUnitId: 'J',
    defaultFrom: 'kWh',
    defaultTo: 'MJ',
    defaultValue: '1',
    isAffine: false,
    units: [
      { id: 'J', symbol: 'J', nameKey: 'uJ', system: 'si', toBase: 1, exact: true },
      { id: 'kJ', symbol: 'kJ', nameKey: 'uKj', system: 'si', toBase: 1000, exact: true },
      { id: 'MJ', symbol: 'MJ', nameKey: 'uMj', system: 'si', toBase: 1e6, exact: true },
      { id: 'cal', symbol: 'cal', nameKey: 'uCal', system: 'other', toBase: 4.184, exact: true },
      { id: 'kcal', symbol: 'kcal', nameKey: 'uKcal', system: 'other', toBase: 4184, exact: true },
      { id: 'Wh', symbol: 'Wh', nameKey: 'uWh', system: 'other', toBase: 3600, exact: true },
      { id: 'kWh', symbol: 'kWh', nameKey: 'uKwh', system: 'other', toBase: 3.6e6, exact: true },
      {
        id: 'BTU',
        symbol: 'BTU',
        nameKey: 'uBtu',
        system: 'imperial',
        toBase: BTU_IT_J,
        exact: true,
      },
      {
        id: 'ft-lbf',
        symbol: 'ft·lbf',
        nameKey: 'uFtLbf',
        system: 'imperial',
        toBase: LBFFT_NM,
        exact: false,
      },
      { id: 'eV', symbol: 'eV', nameKey: 'uEv', system: 'si', toBase: EV_J, exact: true },
    ],
  },
  {
    id: 'power',
    nameKey: 'catPower',
    baseUnitId: 'W',
    defaultFrom: 'hp-mech',
    defaultTo: 'W',
    defaultValue: '1',
    isAffine: false,
    units: [
      { id: 'W', symbol: 'W', nameKey: 'uW', system: 'si', toBase: 1, exact: true },
      { id: 'kW', symbol: 'kW', nameKey: 'uKw', system: 'si', toBase: 1000, exact: true },
      { id: 'MW', symbol: 'MW', nameKey: 'uMw', system: 'si', toBase: 1e6, exact: true },
      {
        id: 'hp-mech',
        symbol: 'hp (mech)',
        nameKey: 'uHpMech',
        system: 'imperial',
        toBase: 550 * LBFFT_NM,
        exact: false,
      },
      {
        id: 'hp-metric',
        symbol: 'hp (metric)',
        nameKey: 'uHpMetric',
        system: 'other',
        toBase: 75 * G0,
        exact: true,
      },
      {
        id: 'BTU-h',
        symbol: 'BTU/h',
        nameKey: 'uBtuH',
        system: 'imperial',
        toBase: BTU_IT_J / 3600,
        exact: false,
      },
      {
        id: 'ft-lbf-s',
        symbol: 'ft·lbf/s',
        nameKey: 'uFtLbfS',
        system: 'imperial',
        toBase: LBFFT_NM,
        exact: false,
      },
    ],
  },
  {
    id: 'speed',
    nameKey: 'catSpeed',
    baseUnitId: 'm-s',
    defaultFrom: 'mph',
    defaultTo: 'km-h',
    defaultValue: '60',
    isAffine: false,
    units: [
      { id: 'm-s', symbol: 'm/s', nameKey: 'uMs', system: 'si', toBase: 1, exact: true },
      {
        id: 'km-h',
        symbol: 'km/h',
        nameKey: 'uKmh',
        system: 'si',
        toBase: 1 / 3.6,
        exact: false,
      },
      {
        id: 'mph',
        symbol: 'mph',
        nameKey: 'uMph',
        system: 'imperial',
        toBase: MILE_M / 3600,
        exact: true,
      },
      {
        id: 'ft-s',
        symbol: 'ft/s',
        nameKey: 'uFtS',
        system: 'imperial',
        toBase: FOOT_M,
        exact: true,
      },
      {
        id: 'knot',
        symbol: 'knot',
        nameKey: 'uKnot',
        system: 'other',
        toBase: NMI_M / 3600,
        exact: false,
      },
      {
        id: 'Mach',
        symbol: 'Mach',
        nameKey: 'uMach',
        system: 'other',
        toBase: SPEED_OF_SOUND_MS,
        exact: false,
      },
    ],
  },
  {
    id: 'temperature',
    nameKey: 'catTemperature',
    baseUnitId: 'K',
    defaultFrom: 'C',
    defaultTo: 'F',
    defaultValue: '100',
    isAffine: true,
    units: [
      {
        id: 'C',
        symbol: '°C',
        nameKey: 'uC',
        system: 'si',
        exact: true,
        toBaseFn: (v) => v + 273.15,
        fromBaseFn: (k) => k - 273.15,
      },
      {
        id: 'F',
        symbol: '°F',
        nameKey: 'uF',
        system: 'imperial',
        exact: true,
        toBaseFn: (v) => (v + 459.67) * (5 / 9),
        fromBaseFn: (k) => k * (9 / 5) - 459.67,
      },
      {
        id: 'K',
        symbol: 'K',
        nameKey: 'uK',
        system: 'si',
        exact: true,
        toBaseFn: (v) => v,
        fromBaseFn: (k) => k,
      },
      {
        id: 'R',
        symbol: '°R',
        nameKey: 'uR',
        system: 'imperial',
        exact: true,
        toBaseFn: (v) => v * (5 / 9),
        fromBaseFn: (k) => k * (9 / 5),
      },
    ],
  },
];

export const ENGINEERING_BENCHMARKS: readonly BenchmarkPreset[] = [
  {
    id: 'atm-pressure',
    category: 'pressure',
    unitId: 'atm',
    targetUnitId: 'kPa',
    value: 1,
    labelKey: 'bmAtmLabel',
    summaryKey: 'bmAtmSummary',
  },
  {
    id: 'lug-torque',
    category: 'torque',
    unitId: 'Nm',
    targetUnitId: 'lbf-ft',
    value: 100,
    labelKey: 'bmLugLabel',
    summaryKey: 'bmLugSummary',
  },
  {
    id: 'kwh-mj',
    category: 'energy',
    unitId: 'kWh',
    targetUnitId: 'MJ',
    value: 1,
    labelKey: 'bmKwhLabel',
    summaryKey: 'bmKwhSummary',
  },
  {
    id: 'hp-watts',
    category: 'power',
    unitId: 'hp-mech',
    targetUnitId: 'W',
    value: 1,
    labelKey: 'bmHpLabel',
    summaryKey: 'bmHpSummary',
  },
  {
    id: 'inch-mm',
    category: 'length',
    unitId: 'in',
    targetUnitId: 'mm',
    value: 1,
    labelKey: 'bmInchLabel',
    summaryKey: 'bmInchSummary',
  },
  {
    id: 'water-boil',
    category: 'temperature',
    unitId: 'C',
    targetUnitId: 'F',
    value: 100,
    labelKey: 'bmBoilLabel',
    summaryKey: 'bmBoilSummary',
  },
  {
    id: 'highway-60',
    category: 'speed',
    unitId: 'mph',
    targetUnitId: 'km-h',
    value: 60,
    labelKey: 'bmSpeedLabel',
    summaryKey: 'bmSpeedSummary',
  },
  {
    id: 'gallon-liter',
    category: 'volume',
    unitId: 'gal-us',
    targetUnitId: 'L',
    value: 1,
    labelKey: 'bmGalLabel',
    summaryKey: 'bmGalSummary',
  },
];

export const TEMP_REFERENCE_POINTS: readonly { kelvin: number; labelKey: string }[] = [
  { kelvin: 0, labelKey: 'tempRefAbsZero' },
  { kelvin: 273.15, labelKey: 'tempRefFreeze' },
  { kelvin: 293.15, labelKey: 'tempRefRoom' },
  { kelvin: 310.15, labelKey: 'tempRefBody' },
  { kelvin: 373.15, labelKey: 'tempRefBoil' },
];

export function getCategoryDef(categoryId: CategoryId): CategoryDef {
  const found = CATEGORIES.find((c) => c.id === categoryId);
  if (!found) throw new Error(`Unknown category: ${categoryId}`);
  return found;
}

export function getUnitDef(category: CategoryDef, unitId: UnitId): UnitDef {
  const found = category.units.find((u) => u.id === unitId);
  if (!found) throw new Error(`Unknown unit ${unitId} in category ${category.id}`);
  return found;
}

export function toBaseValue(unit: UnitDef, value: number): number {
  if (unit.toBaseFn) return unit.toBaseFn(value);
  return value * (unit.toBase ?? 1);
}

export function fromBaseValue(unit: UnitDef, baseValue: number): number {
  if (unit.fromBaseFn) return unit.fromBaseFn(baseValue);
  return baseValue / (unit.toBase ?? 1);
}

export function validateInput(
  raw: string,
  category: CategoryDef,
  fromUnit: UnitDef,
): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, code: 'empty' };
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return { ok: false, code: 'invalid-number' };
  if (Math.abs(parsed) > MAX_ABS_INPUT) return { ok: false, code: 'out-of-range' };

  if (category.id === 'temperature') {
    const kelvin = toBaseValue(fromUnit, parsed);
    // Allow tiny floating-point rounding tolerance around 0 K
    if (kelvin < -1e-9) {
      return { ok: false, code: 'below-absolute-zero' };
    }
  }

  return { ok: true, value: parsed };
}

export function convertValue(
  value: number,
  category: CategoryDef,
  fromUnit: UnitDef,
  toUnit: UnitDef,
): number {
  if (fromUnit.id === toUnit.id) return value;
  const baseVal = toBaseValue(fromUnit, value);
  const converted = fromBaseValue(toUnit, baseVal);
  // Clamp floating-point -0 to 0
  return Object.is(converted, -0) ? 0 : converted;
}

export function getConversionFactor(
  category: CategoryDef,
  fromUnit: UnitDef,
  toUnit: UnitDef,
): number | null {
  if (category.isAffine) return null;
  if (fromUnit.id === toUnit.id) return 1;
  return (fromUnit.toBase ?? 1) / (toUnit.toBase ?? 1);
}

export function getTemperatureFormula(fromId: UnitId, toId: UnitId): string {
  if (fromId === toId) {
    const sym = fromId === 'K' ? 'K' : `°${fromId}`;
    return `${sym} = ${sym}`;
  }
  const map: Record<string, string> = {
    'C->F': '°F = (°C × 9/5) + 32',
    'C->K': 'K = °C + 273.15',
    'C->R': '°R = (°C + 273.15) × 9/5',
    'F->C': '°C = (°F − 32) × 5/9',
    'F->K': 'K = (°F + 459.67) × 5/9',
    'F->R': '°R = °F + 459.67',
    'K->C': '°C = K − 273.15',
    'K->F': '°F = (K × 9/5) − 459.67',
    'K->R': '°R = K × 9/5',
    'R->C': '°C = (°R − 491.67) × 5/9',
    'R->F': '°F = °R − 459.67',
    'R->K': 'K = °R × 5/9',
  };
  return map[`${fromId}->${toId}`] ?? '';
}

export function clampSigDigits(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_SIG_DIGITS;
  return Math.min(MAX_SIG_DIGITS, Math.max(MIN_SIG_DIGITS, Math.round(n)));
}

/**
 * Formats a converted value cleanly with configurable significant digits
 * and optional forced scientific notation.
 */
export function formatEngineeringValue(
  value: number,
  sigDigits: number,
  scientific: boolean,
): string {
  if (!Number.isFinite(value)) return '—';
  const digits = clampSigDigits(sigDigits);
  const abs = Math.abs(value);
  if (abs === 0) return '0';

  if (scientific || abs >= 1e9 || abs < 1e-6) {
    const raw = value.toExponential(digits - 1);
    // Strip redundant trailing zeros in mantissa
    const [mantissa, exp] = raw.split('e');
    const cleanMantissa = mantissa.includes('.')
      ? mantissa.replace(/\.?0+$/, '')
      : mantissa;
    return `${cleanMantissa}e${exp}`;
  }

  // Round to significant digits and remove trailing zeros after decimal
  const precisionStr = value.toPrecision(digits);
  if (precisionStr.includes('e') || precisionStr.includes('E')) {
    const num = Number(precisionStr);
    // If converting back to fixed is readable, prefer fixed
    if (Math.abs(num) >= 1e-6 && Math.abs(num) < 1e9) {
      return num.toString();
    }
    const [m, e] = precisionStr.toLowerCase().split('e');
    const cm = m.includes('.') ? m.replace(/\.?0+$/, '') : m;
    return `${cm}e${e}`;
  }
  return precisionStr.includes('.')
    ? precisionStr.replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1')
    : precisionStr;
}

export function convertAllInCategory(
  value: number,
  category: CategoryDef,
  fromUnit: UnitDef,
  sigDigits: number,
  scientific: boolean,
): { unit: UnitDef; value: number; formatted: string; factorFromSource: number | null }[] {
  return category.units.map((unit) => {
    const converted = convertValue(value, category, fromUnit, unit);
    const factorFromSource = getConversionFactor(category, fromUnit, unit);
    return {
      unit,
      value: converted,
      formatted: formatEngineeringValue(converted, sigDigits, scientific),
      factorFromSource,
    };
  });
}

function escapeCsvCell(text: string): string {
  if (/[",\n\r]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function buildMatrixCsv(
  categoryLabel: string,
  fromSymbol: string,
  fromValueRaw: string,
  headers: {
    unit: string;
    symbol: string;
    value: string;
    factor: string;
    system: string;
  },
  rows: readonly {
    name: string;
    symbol: string;
    formatted: string;
    factorFormatted: string;
    systemLabel: string;
  }[],
): string {
  const lines: string[] = [
    [headers.unit, headers.symbol, headers.value, headers.factor, headers.system]
      .map(escapeCsvCell)
      .join(','),
  ];
  for (const row of rows) {
    lines.push(
      [row.name, row.symbol, row.formatted, row.factorFormatted, row.systemLabel]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  // Metadata comment row omitted so spreadsheet import stays clean
  void categoryLabel;
  void fromSymbol;
  void fromValueRaw;
  return lines.join('\r\n') + '\r\n';
}

export function buildMatrixPlainText(
  heading: string,
  rows: readonly {
    symbol: string;
    formatted: string;
  }[],
): string {
  const lines = [heading, ...rows.map((r) => `${r.formatted} ${r.symbol}`)];
  return lines.join('\n');
}

export type LogScaleItem = {
  id: UnitId;
  symbol: string;
  log10Factor: number;
  normalized: number; // 0..1 across category span
  isBase: boolean;
  isFrom: boolean;
  isTo: boolean;
};

/**
 * Computes relative logarithmic positions of every unit inside a
 * multiplicative category for the SVG magnitude comparison chart.
 */
export function computeLogScaleItems(
  category: CategoryDef,
  fromId: UnitId,
  toId: UnitId,
): LogScaleItem[] {
  if (category.isAffine) return [];
  const raw = category.units.map((u) => ({
    unit: u,
    log10Factor: Math.log10(u.toBase ?? 1),
  }));
  const sorted = [...raw].sort((a, b) => a.log10Factor - b.log10Factor);
  const minLog = sorted[0].log10Factor;
  const maxLog = sorted[sorted.length - 1].log10Factor;
  const span = Math.max(maxLog - minLog, 1);

  return sorted.map(({ unit, log10Factor }) => ({
    id: unit.id,
    symbol: unit.symbol,
    log10Factor,
    normalized: (log10Factor - minLog) / span,
    isBase: unit.id === category.baseUnitId,
    isFrom: unit.id === fromId,
    isTo: unit.id === toId,
  }));
}

export function formatExactPowerLabel(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e6 || abs < 1e-4) {
    const [m, e] = value.toExponential(4).split('e');
    const cleanM = m.includes('.') ? m.replace(/\.?0+$/, '') : m;
    return `${cleanM}×10^${Number(e)}`;
  }
  return formatEngineeringValue(value, 6, false);
}
