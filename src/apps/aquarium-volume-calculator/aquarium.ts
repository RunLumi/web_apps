export type TankShape = 'rectangular' | 'cube' | 'cylinder' | 'bowfront';
export type UnitSystem = 'imperial' | 'metric';
export type WaterType = 'freshwater' | 'saltwater';

export type AquariumInput = {
  shape: TankShape;
  units: UnitSystem;
  /** Length for rectangular/bowfront, side length for cube (ignored for cylinder). */
  length: number;
  /** Depth (front-to-back) for rectangular, side depth for bowfront (ignored for cube/cylinder). */
  width: number;
  /** Tank outer height. */
  height: number;
  /** Outer diameter for cylinder tanks. */
  diameter: number;
  /** Extra center bow projection beyond side width for bowfront tanks. */
  bowDepth: number;
  /** Glass wall and bottom thickness in millimeters (0 allowed for inner-only sizing). */
  glassThicknessMm: number;
  /** Distance from the top rim down to the water surface (in active units). */
  headroom: number;
  /** Average depth of sand/gravel substrate on the tank floor (in active units). */
  substrateDepth: number;
  waterType: WaterType;
  /** Ambient room temperature (in °F for imperial, °C for metric). */
  roomTemp: number;
  /** Desired water temperature (in °F for imperial, °C for metric). */
  targetTemp: number;
};

export type AquariumErrorCode =
  | 'invalid_dimensions'
  | 'dimensions_too_large'
  | 'invalid_bow_depth'
  | 'invalid_glass_thickness'
  | 'wall_too_thick'
  | 'invalid_headroom'
  | 'invalid_substrate'
  | 'no_water_depth'
  | 'invalid_temperature';

export type VolumeUnits = {
  liters: number;
  usGal: number;
  ukGal: number;
};

export type WeightUnits = {
  kg: number;
  lb: number;
};

export type HeaterRecommendation = {
  deltaTC: number;
  deltaTF: number;
  rawWatts: number;
  recommendedWatts: number;
  splitRecommended: boolean;
  splitHeaterCount: number;
  splitHeaterWatts: number;
  exceedsSingleMax: boolean;
};

export type AquariumCalculation = {
  shape: TankShape;
  units: UnitSystem;
  waterType: WaterType;
  waterDensity: number;
  outerCm: {
    length: number;
    width: number;
    height: number;
    diameter: number;
    bowDepth: number;
  };
  innerHeightCm: number;
  waterDepthCm: number;
  substrateDepthCm: number;
  headroomCm: number;
  glassThicknessMm: number;
  grossVolume: VolumeUnits;
  innerCapacity: VolumeUnits;
  glassDisplacement: VolumeUnits;
  headroomLoss: VolumeUnits;
  substrateDisplacement: VolumeUnits;
  netVolume: VolumeUnits;
  glassWeight: WeightUnits;
  waterWeight: WeightUnits;
  substrateWeight: WeightUnits;
  totalWeight: WeightUnits;
  heater: HeaterRecommendation;
  footprintAreaCm2: number;
  footprintAreaSqIn: number;
  floorLoadKgPerM2: number;
  floorLoadLbPerSqFt: number;
  fillRatio: number;
  substrateRatio: number;
  headroomRatio: number;
  isApproxFormula: boolean;
};

export type AquariumResult =
  | { ok: true; data: AquariumCalculation }
  | { ok: false; error: AquariumErrorCode };

export type AquariumPresetId =
  | '10gal-std'
  | '20gal-long'
  | '40gal-breeder'
  | '75gal'
  | '60cm-rimless';

export type AquariumPreset = {
  id: AquariumPresetId;
  shape: TankShape;
  units: UnitSystem;
  length: number;
  width: number;
  height: number;
  glassThicknessMm: number;
  headroom: number;
  substrateDepth: number;
};

export const CM_PER_INCH = 2.54;
export const MM_PER_CM = 10;
export const CM3_PER_LITER = 1000;
export const LITERS_PER_US_GAL = 3.785411784;
export const LITERS_PER_UK_GAL = 4.54609;
export const LB_PER_KG = 2.20462262185;
export const SQ_CM_PER_SQ_IN = CM_PER_INCH * CM_PER_INCH;
export const SQ_CM_PER_SQ_M = 10000;
export const SQ_IN_PER_SQ_FT = 144;

export const GLASS_DENSITY_G_CM3 = 2.5;
export const SUBSTRATE_DENSITY_G_CM3 = 1.5;
export const FRESHWATER_DENSITY_G_CM3 = 1.0;
export const SALTWATER_DENSITY_G_CM3 = 1.025;

/** Typical heater power factor: 0.2 W per liter per °C of heating delta (~0.76 W/gal/°C). */
export const HEATER_WATTS_PER_LITER_PER_C = 0.2;

export const STANDARD_HEATER_WATTAGES = [
  25, 50, 75, 100, 150, 200, 250, 300, 400, 500,
] as const;

export const MAX_DIMENSION_CM = 1000;
export const MAX_GLASS_THICKNESS_MM = 100;
export const MIN_TEMP_C = -20;
export const MAX_TEMP_C = 50;

export const SPLIT_TIP_MIN_LITERS = 150;
export const SPLIT_TIP_MIN_WATTS = 200;
export const SINGLE_HEATER_MAX_W = 500;

export const AQUARIUM_PRESETS: readonly AquariumPreset[] = [
  {
    id: '10gal-std',
    shape: 'rectangular',
    units: 'imperial',
    length: 20,
    width: 10,
    height: 12,
    glassThicknessMm: 5,
    headroom: 1,
    substrateDepth: 1.5,
  },
  {
    id: '20gal-long',
    shape: 'rectangular',
    units: 'imperial',
    length: 30,
    width: 12,
    height: 12,
    glassThicknessMm: 6,
    headroom: 1,
    substrateDepth: 1.5,
  },
  {
    id: '40gal-breeder',
    shape: 'rectangular',
    units: 'imperial',
    length: 36,
    width: 18,
    height: 16,
    glassThicknessMm: 6,
    headroom: 1,
    substrateDepth: 2,
  },
  {
    id: '75gal',
    shape: 'rectangular',
    units: 'imperial',
    length: 48,
    width: 18,
    height: 21,
    glassThicknessMm: 10,
    headroom: 1.5,
    substrateDepth: 2,
  },
  {
    id: '60cm-rimless',
    shape: 'rectangular',
    units: 'metric',
    length: 60,
    width: 30,
    height: 36,
    glassThicknessMm: 6,
    headroom: 2,
    substrateDepth: 4,
  },
];

export const DEFAULT_AQUARIUM_INPUT: AquariumInput = {
  shape: 'rectangular',
  units: 'imperial',
  length: 36,
  width: 18,
  height: 16,
  diameter: 24,
  bowDepth: 4,
  glassThicknessMm: 6,
  headroom: 1,
  substrateDepth: 2,
  waterType: 'freshwater',
  roomTemp: 69,
  targetTemp: 78,
};

export type DecimalSeparator = '.' | ',';

/**
 * Reads a typed number in the page locale. Comma-decimal locales read "1,5" and "1.5" as 1.5 and
 * "1.000" as 1000; point-decimal locales accept a comma only between groups of three digits.
 * Returns NaN for anything else.
 */
export function parseDecimal(raw: string, decimal: DecimalSeparator): number {
  const text = raw.trim();
  const grouped =
    decimal === ','
      ? /^-?[1-9]\d{0,2}([.\s])\d{3}(?:\1\d{3})*(?:,\d+)?$/
      : /^-?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/;
  if (grouped.test(text)) {
    const plain =
      decimal === ',' ? text.replace(/[.\s]/g, '').replace(',', '.') : text.replace(/,/g, '');
    return Number(plain);
  }
  const normalized = decimal === ',' ? text.replace(',', '.') : text;
  return /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized) ? Number(normalized) : Number.NaN;
}

/** Writes a number into an input field so that parseDecimal reads the same value back. */
export function toFieldValue(value: number, decimal: DecimalSeparator): string {
  const text = String(value);
  if (decimal === '.') return text;
  return text.replace('.', ',');
}

export function toCm(value: number, units: UnitSystem): number {
  return units === 'imperial' ? value * CM_PER_INCH : value;
}

export function fromCm(valueCm: number, units: UnitSystem): number {
  return units === 'imperial' ? valueCm / CM_PER_INCH : valueCm;
}

export function convertLengthUnit(value: number, from: UnitSystem, to: UnitSystem): number {
  if (from === to) return value;
  return from === 'imperial' ? value * CM_PER_INCH : value / CM_PER_INCH;
}

export function toCelsius(value: number, units: UnitSystem): number {
  return units === 'imperial' ? ((value - 32) * 5) / 9 : value;
}

export function fromCelsius(valueC: number, units: UnitSystem): number {
  return units === 'imperial' ? (valueC * 9) / 5 + 32 : valueC;
}

export function convertTempUnit(value: number, from: UnitSystem, to: UnitSystem): number {
  if (from === to) return value;
  return fromCelsius(toCelsius(value, from), to);
}

export function toVolumeUnits(liters: number): VolumeUnits {
  return {
    liters,
    usGal: liters / LITERS_PER_US_GAL,
    ukGal: liters / LITERS_PER_UK_GAL,
  };
}

export function toWeightUnits(kg: number): WeightUnits {
  return {
    kg,
    lb: kg * LB_PER_KG,
  };
}

export function roundUpStandardHeater(watts: number): number {
  if (!Number.isFinite(watts) || watts <= 0) return 0;
  for (const size of STANDARD_HEATER_WATTAGES) {
    if (size >= watts) return size;
  }
  return SINGLE_HEATER_MAX_W;
}

/** Heater as bought: "3×250 W" when one standard heater is not enough, not the 750 W total. */
export function formatHeaterWatts(
  heater: HeaterRecommendation,
  unit: string,
  formatWatts: (watts: number) => string,
): string {
  return heater.exceedsSingleMax
    ? `${heater.splitHeaterCount}×${formatWatts(heater.splitHeaterWatts)} ${unit}`
    : `${formatWatts(heater.recommendedWatts)} ${unit}`;
}

export function recommendHeater(netLiters: number, deltaTC: number): HeaterRecommendation {
  const safeDeltaC = Math.max(0, deltaTC);
  const deltaTF = (safeDeltaC * 9) / 5;
  const rawWatts = Math.max(0, netLiters) * safeDeltaC * HEATER_WATTS_PER_LITER_PER_C;

  if (rawWatts === 0) {
    return {
      deltaTC: safeDeltaC,
      deltaTF,
      rawWatts: 0,
      recommendedWatts: 0,
      splitRecommended: false,
      splitHeaterCount: 0,
      splitHeaterWatts: 0,
      exceedsSingleMax: false,
    };
  }

  if (rawWatts > SINGLE_HEATER_MAX_W) {
    const count = Math.ceil(rawWatts / 300);
    const perHeater = roundUpStandardHeater(rawWatts / count);
    return {
      deltaTC: safeDeltaC,
      deltaTF,
      rawWatts,
      recommendedWatts: count * perHeater,
      splitRecommended: true,
      splitHeaterCount: count,
      splitHeaterWatts: perHeater,
      exceedsSingleMax: true,
    };
  }

  const singleWatts = roundUpStandardHeater(rawWatts);
  const splitRecommended =
    netLiters >= SPLIT_TIP_MIN_LITERS || rawWatts >= SPLIT_TIP_MIN_WATTS;
  const splitHeaterWatts = roundUpStandardHeater(rawWatts / 2);

  return {
    deltaTC: safeDeltaC,
    deltaTF,
    rawWatts,
    recommendedWatts: singleWatts,
    splitRecommended,
    splitHeaterCount: 2,
    splitHeaterWatts,
    exceedsSingleMax: false,
  };
}

export function calculateAquarium(input: AquariumInput): AquariumResult {
  const { shape, units, waterType } = input;

  if (!Number.isFinite(input.glassThicknessMm) || input.glassThicknessMm < 0 || input.glassThicknessMm > MAX_GLASS_THICKNESS_MM) {
    return { ok: false, error: 'invalid_glass_thickness' };
  }

  if (!Number.isFinite(input.headroom) || input.headroom < 0) {
    return { ok: false, error: 'invalid_headroom' };
  }

  if (!Number.isFinite(input.substrateDepth) || input.substrateDepth < 0) {
    return { ok: false, error: 'invalid_substrate' };
  }

  if (!Number.isFinite(input.roomTemp) || !Number.isFinite(input.targetTemp)) {
    return { ok: false, error: 'invalid_temperature' };
  }

  const roomTempC = toCelsius(input.roomTemp, units);
  const targetTempC = toCelsius(input.targetTemp, units);

  if (
    roomTempC < MIN_TEMP_C ||
    roomTempC > MAX_TEMP_C ||
    targetTempC < MIN_TEMP_C ||
    targetTempC > MAX_TEMP_C
  ) {
    return { ok: false, error: 'invalid_temperature' };
  }

  const tCm = input.glassThicknessMm / MM_PER_CM;
  const headroomCm = toCm(input.headroom, units);
  const substrateCm = toCm(input.substrateDepth, units);

  let lengthCm = 0;
  let widthCm = 0;
  let heightCm = 0;
  let diameterCm = 0;
  let bowDepthCm = 0;
  let outerAreaCm2 = 0;
  let innerAreaCm2 = 0;

  if (shape === 'cylinder') {
    if (!Number.isFinite(input.diameter) || input.diameter <= 0 || !Number.isFinite(input.height) || input.height <= 0) {
      return { ok: false, error: 'invalid_dimensions' };
    }
    diameterCm = toCm(input.diameter, units);
    heightCm = toCm(input.height, units);
    if (diameterCm > MAX_DIMENSION_CM || heightCm > MAX_DIMENSION_CM) {
      return { ok: false, error: 'dimensions_too_large' };
    }
    const outerR = diameterCm / 2;
    const innerR = outerR - tCm;
    if (innerR <= 0 || heightCm - tCm <= 0) {
      return { ok: false, error: 'wall_too_thick' };
    }
    outerAreaCm2 = Math.PI * outerR * outerR;
    innerAreaCm2 = Math.PI * innerR * innerR;
  } else if (shape === 'cube') {
    if (!Number.isFinite(input.length) || input.length <= 0) {
      return { ok: false, error: 'invalid_dimensions' };
    }
    lengthCm = toCm(input.length, units);
    widthCm = lengthCm;
    heightCm = lengthCm;
    if (lengthCm > MAX_DIMENSION_CM) {
      return { ok: false, error: 'dimensions_too_large' };
    }
    const innerSide = lengthCm - 2 * tCm;
    if (innerSide <= 0 || heightCm - tCm <= 0) {
      return { ok: false, error: 'wall_too_thick' };
    }
    outerAreaCm2 = lengthCm * widthCm;
    innerAreaCm2 = innerSide * innerSide;
  } else if (shape === 'rectangular') {
    if (
      !Number.isFinite(input.length) ||
      input.length <= 0 ||
      !Number.isFinite(input.width) ||
      input.width <= 0 ||
      !Number.isFinite(input.height) ||
      input.height <= 0
    ) {
      return { ok: false, error: 'invalid_dimensions' };
    }
    lengthCm = toCm(input.length, units);
    widthCm = toCm(input.width, units);
    heightCm = toCm(input.height, units);
    if (
      lengthCm > MAX_DIMENSION_CM ||
      widthCm > MAX_DIMENSION_CM ||
      heightCm > MAX_DIMENSION_CM
    ) {
      return { ok: false, error: 'dimensions_too_large' };
    }
    const innerL = lengthCm - 2 * tCm;
    const innerW = widthCm - 2 * tCm;
    if (innerL <= 0 || innerW <= 0 || heightCm - tCm <= 0) {
      return { ok: false, error: 'wall_too_thick' };
    }
    outerAreaCm2 = lengthCm * widthCm;
    innerAreaCm2 = innerL * innerW;
  } else {
    // bowfront: rectangular base plus parabolic front arc segment approximation (2/3 * L * bowDepth)
    if (
      !Number.isFinite(input.length) ||
      input.length <= 0 ||
      !Number.isFinite(input.width) ||
      input.width <= 0 ||
      !Number.isFinite(input.height) ||
      input.height <= 0
    ) {
      return { ok: false, error: 'invalid_dimensions' };
    }
    if (!Number.isFinite(input.bowDepth) || input.bowDepth < 0) {
      return { ok: false, error: 'invalid_bow_depth' };
    }
    lengthCm = toCm(input.length, units);
    widthCm = toCm(input.width, units);
    heightCm = toCm(input.height, units);
    bowDepthCm = toCm(input.bowDepth, units);
    if (
      lengthCm > MAX_DIMENSION_CM ||
      widthCm > MAX_DIMENSION_CM ||
      heightCm > MAX_DIMENSION_CM
    ) {
      return { ok: false, error: 'dimensions_too_large' };
    }
    if (bowDepthCm > lengthCm / 2) {
      return { ok: false, error: 'invalid_bow_depth' };
    }
    if (widthCm + bowDepthCm > MAX_DIMENSION_CM) {
      return { ok: false, error: 'dimensions_too_large' };
    }
    const innerL = lengthCm - 2 * tCm;
    const innerW = widthCm - 2 * tCm;
    if (innerL <= 0 || innerW <= 0 || heightCm - tCm <= 0) {
      return { ok: false, error: 'wall_too_thick' };
    }
    outerAreaCm2 = lengthCm * widthCm + (2 / 3) * lengthCm * bowDepthCm;
    innerAreaCm2 = innerL * innerW + (2 / 3) * innerL * bowDepthCm;
  }

  const innerHeightCm = heightCm - tCm;
  const waterDepthCm = innerHeightCm - headroomCm - substrateCm;

  if (waterDepthCm <= 0) {
    return { ok: false, error: 'no_water_depth' };
  }

  const grossCm3 = outerAreaCm2 * heightCm;
  const innerCapacityCm3 = innerAreaCm2 * innerHeightCm;
  const glassCm3 = grossCm3 - innerCapacityCm3;
  const headroomLossCm3 = innerAreaCm2 * headroomCm;
  const substrateCm3 = innerAreaCm2 * substrateCm;
  const netWaterCm3 = innerAreaCm2 * waterDepthCm;

  const waterDensity =
    waterType === 'saltwater' ? SALTWATER_DENSITY_G_CM3 : FRESHWATER_DENSITY_G_CM3;

  const glassKg = (glassCm3 * GLASS_DENSITY_G_CM3) / 1000;
  const waterKg = (netWaterCm3 * waterDensity) / 1000;
  const substrateKg = (substrateCm3 * SUBSTRATE_DENSITY_G_CM3) / 1000;
  const totalKg = glassKg + waterKg + substrateKg;

  const netLiters = netWaterCm3 / CM3_PER_LITER;
  const heater = recommendHeater(netLiters, targetTempC - roomTempC);

  const footprintAreaSqM = outerAreaCm2 / SQ_CM_PER_SQ_M;
  const footprintAreaSqIn = outerAreaCm2 / SQ_CM_PER_SQ_IN;
  const footprintAreaSqFt = footprintAreaSqIn / SQ_IN_PER_SQ_FT;

  const totalLb = totalKg * LB_PER_KG;

  return {
    ok: true,
    data: {
      shape,
      units,
      waterType,
      waterDensity,
      outerCm: {
        length: lengthCm,
        width: widthCm,
        height: heightCm,
        diameter: diameterCm,
        bowDepth: bowDepthCm,
      },
      innerHeightCm,
      waterDepthCm,
      substrateDepthCm: substrateCm,
      headroomCm,
      glassThicknessMm: input.glassThicknessMm,
      grossVolume: toVolumeUnits(grossCm3 / CM3_PER_LITER),
      innerCapacity: toVolumeUnits(innerCapacityCm3 / CM3_PER_LITER),
      glassDisplacement: toVolumeUnits(glassCm3 / CM3_PER_LITER),
      headroomLoss: toVolumeUnits(headroomLossCm3 / CM3_PER_LITER),
      substrateDisplacement: toVolumeUnits(substrateCm3 / CM3_PER_LITER),
      netVolume: toVolumeUnits(netLiters),
      glassWeight: toWeightUnits(glassKg),
      waterWeight: toWeightUnits(waterKg),
      substrateWeight: toWeightUnits(substrateKg),
      totalWeight: toWeightUnits(totalKg),
      heater,
      footprintAreaCm2: outerAreaCm2,
      footprintAreaSqIn,
      floorLoadKgPerM2: totalKg / footprintAreaSqM,
      floorLoadLbPerSqFt: totalLb / footprintAreaSqFt,
      fillRatio: waterDepthCm / innerHeightCm,
      substrateRatio: substrateCm / innerHeightCm,
      headroomRatio: headroomCm / innerHeightCm,
      isApproxFormula: shape === 'bowfront',
    },
  };
}
