export type ConcreteShape = 'slab' | 'column' | 'footing';
export type UnitSystem = 'imperial' | 'metric';

export type ConcreteInput = {
  shape: ConcreteShape;
  units: UnitSystem;
  length: number;
  width: number;
  thickness: number;
  diameter: number;
  height: number;
  quantity: number;
  wastePct: number;
};

export type ConcreteResult = {
  input: ConcreteInput;
  netCubicFeet: number;
  netCubicYards: number;
  netCubicMeters: number;
  totalCubicFeet: number;
  totalCubicYards: number;
  totalCubicMeters: number;
  bags40lb: number;
  bags60lb: number;
  bags80lb: number;
  bags25kg: number;
  weightLb: number;
  weightKg: number;
};

export const CUBIC_METERS_PER_CUBIC_FOOT = 0.028316846592;
export const CUBIC_FEET_PER_CUBIC_YARD = 27;

export const BAG_YIELD_40LB_CUFT = 0.30;
export const BAG_YIELD_60LB_CUFT = 0.45;
export const BAG_YIELD_80LB_CUFT = 0.60;
export const BAG_YIELD_25KG_M3 = 0.0125;

// Dry pre-mixed concrete density matches standard 40/60/80 lb bag yield (133.333... lb/cu ft)
const DRY_MIX_LB_PER_CUFT = 40 / BAG_YIELD_40LB_CUFT;
const KG_PER_LB = 0.45359237;
const MAX_DIMENSION = 100000;
const MAX_QUANTITY = 1000;
const MAX_WASTE_PCT = 50;

export const DEFAULT_CONCRETE_INPUT: ConcreteInput = {
  shape: 'slab',
  units: 'imperial',
  length: 10,
  width: 10,
  thickness: 4,
  diameter: 12,
  height: 4,
  quantity: 1,
  wastePct: 10,
};

function isValidDimension(value: number): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= MAX_DIMENSION;
}

function isValidConcreteInput(input: ConcreteInput): boolean {
  if (input.shape !== 'slab' && input.shape !== 'column' && input.shape !== 'footing') {
    return false;
  }
  if (input.units !== 'imperial' && input.units !== 'metric') {
    return false;
  }
  if (
    typeof input.quantity !== 'number' ||
    !Number.isInteger(input.quantity) ||
    input.quantity < 1 ||
    input.quantity > MAX_QUANTITY
  ) {
    return false;
  }
  if (
    typeof input.wastePct !== 'number' ||
    !Number.isFinite(input.wastePct) ||
    input.wastePct < 0 ||
    input.wastePct > MAX_WASTE_PCT
  ) {
    return false;
  }

  if (input.shape === 'column') {
    return isValidDimension(input.diameter) && isValidDimension(input.height);
  }
  return (
    isValidDimension(input.length) &&
    isValidDimension(input.width) &&
    isValidDimension(input.thickness)
  );
}

function ceilBagCount(volume: number, yieldPerBag: number): number {
  return Math.max(1, Math.ceil(volume / yieldPerBag - 1e-9));
}

function unitVolumeCubicFeet(input: ConcreteInput): number {
  if (input.units === 'imperial') {
    if (input.shape === 'slab') {
      return input.length * input.width * (input.thickness / 12);
    }
    if (input.shape === 'column') {
      const radiusFt = input.diameter / 24;
      return Math.PI * radiusFt * radiusFt * input.height;
    }
    return input.length * (input.width / 12) * (input.thickness / 12);
  }

  let unitCubicMeters: number;
  if (input.shape === 'slab') {
    unitCubicMeters = input.length * input.width * (input.thickness / 100);
  } else if (input.shape === 'column') {
    const radiusMeters = input.diameter / 200;
    unitCubicMeters = Math.PI * radiusMeters * radiusMeters * input.height;
  } else {
    unitCubicMeters = input.length * (input.width / 100) * (input.thickness / 100);
  }
  return unitCubicMeters / CUBIC_METERS_PER_CUBIC_FOOT;
}

/**
 * Calculates net and waste-adjusted concrete volumes, pre-mixed bag counts,
 * and estimated dry mix weights for slabs, cylindrical columns, and footings.
 */
export function calculateConcrete(input: ConcreteInput): ConcreteResult | null {
  if (!isValidConcreteInput(input)) return null;

  const netCubicFeet = unitVolumeCubicFeet(input) * input.quantity;
  const netCubicYards = netCubicFeet / CUBIC_FEET_PER_CUBIC_YARD;
  const netCubicMeters = netCubicFeet * CUBIC_METERS_PER_CUBIC_FOOT;

  const wasteMultiplier = 1 + input.wastePct / 100;
  const totalCubicFeet = netCubicFeet * wasteMultiplier;
  const totalCubicYards = totalCubicFeet / CUBIC_FEET_PER_CUBIC_YARD;
  const totalCubicMeters = totalCubicFeet * CUBIC_METERS_PER_CUBIC_FOOT;

  const bags40lb = ceilBagCount(totalCubicFeet, BAG_YIELD_40LB_CUFT);
  const bags60lb = ceilBagCount(totalCubicFeet, BAG_YIELD_60LB_CUFT);
  const bags80lb = ceilBagCount(totalCubicFeet, BAG_YIELD_80LB_CUFT);
  const bags25kg = ceilBagCount(totalCubicMeters, BAG_YIELD_25KG_M3);

  const weightLb = totalCubicFeet * DRY_MIX_LB_PER_CUFT;
  const weightKg = weightLb * KG_PER_LB;

  return {
    input: { ...input },
    netCubicFeet,
    netCubicYards,
    netCubicMeters,
    totalCubicFeet,
    totalCubicYards,
    totalCubicMeters,
    bags40lb,
    bags60lb,
    bags80lb,
    bags25kg,
    weightLb,
    weightKg,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

/**
 * Builds an RFC-4180 CSV summary of concrete volumes, bag counts, and dry weights.
 */
export function buildConcreteCsv(
  result: ConcreteResult,
  labels: Record<string, string>,
): string {
  const label = (key: string, fallback: string) => labels[key] ?? fallback;

  const shapeLabel =
    result.input.shape === 'slab'
      ? label('shapeSlab', 'Slab / Patio')
      : result.input.shape === 'column'
        ? label('shapeColumn', 'Round Column / Sonotube')
        : label('shapeFooting', 'Footing / Curb');

  const unitLabel =
    result.input.units === 'imperial'
      ? label('unitsImperial', 'Imperial (ft / in)')
      : label('unitsMetric', 'Metric (m / cm)');

  const rows: [string, string][] = [
    [label('csvItem', 'Item'), label('csvValue', 'Value')],
    [label('shapeLabel', 'Shape'), shapeLabel],
    [label('unitsLabel', 'Units'), unitLabel],
    [label('quantity', 'Quantity'), String(result.input.quantity)],
    [label('wasteFactor', 'Waste allowance (%)'), String(result.input.wastePct)],
    [label('netCubicYards', 'Net volume (cu yd)'), result.netCubicYards.toFixed(4)],
    [label('netCubicFeet', 'Net volume (cu ft)'), result.netCubicFeet.toFixed(4)],
    [label('netCubicMeters', 'Net volume (m3)'), result.netCubicMeters.toFixed(4)],
    [label('totalCubicYards', 'Total with waste (cu yd)'), result.totalCubicYards.toFixed(4)],
    [label('totalCubicFeet', 'Total with waste (cu ft)'), result.totalCubicFeet.toFixed(4)],
    [label('totalCubicMeters', 'Total with waste (m3)'), result.totalCubicMeters.toFixed(4)],
    [label('bag40lb', '40 lb bags (0.30 cu ft)'), String(result.bags40lb)],
    [label('bag60lb', '60 lb bags (0.45 cu ft)'), String(result.bags60lb)],
    [label('bag80lb', '80 lb bags (0.60 cu ft)'), String(result.bags80lb)],
    [label('bag25kg', '25 kg bags (0.0125 m3)'), String(result.bags25kg)],
    [label('dryWeightLb', 'Estimated dry weight (lb)'), result.weightLb.toFixed(2)],
    [label('dryWeightKg', 'Estimated dry weight (kg)'), result.weightKg.toFixed(2)],
  ];

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}
