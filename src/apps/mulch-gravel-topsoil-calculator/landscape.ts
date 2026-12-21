export type UnitSystem = 'imperial' | 'metric';

export type BedShape = 'rectangle' | 'circle' | 'ring' | 'triangle' | 'trapezoid';

export type MaterialId =
  | 'hardwood-mulch'
  | 'cedar-mulch'
  | 'pine-bark-nuggets'
  | 'rubber-mulch'
  | 'pea-gravel'
  | 'crushed-limestone'
  | 'river-rock'
  | 'decomposed-granite'
  | 'topsoil-compost'
  | 'play-sand'
  | 'custom';

export type BagSizeId = '2-cu-ft' | '3-cu-ft' | '40-lb' | '50-lb' | '20-l' | '40-l' | '50-l';

export type ComparisonScope = 'active-material' | 'active-zone' | 'all-zones';

export type MaterialCategory = 'mulch' | 'gravel' | 'soil' | 'custom';

export type MaterialSpec = {
  id: MaterialId;
  category: MaterialCategory;
  densityLbYd3: number;
  densityKgM3: number;
  defaultDepthIn: number;
  defaultDepthCm: number;
  defaultBagImperial: BagSizeId;
  defaultBagMetric: BagSizeId;
  defaultBagPriceUsd: number;
  defaultBulkPriceYd3: number;
  color: string;
  accent: string;
};

export type BagSizeSpec = {
  id: BagSizeId;
  kind: 'volume' | 'weight';
  amount: number;
  volumeM3: number;
  weightKg: number;
  preferredUnit: UnitSystem;
};

export type ZoneDimensions = {
  length: number;
  width: number;
  diameter: number;
  outerDiameter: number;
  innerDiameter: number;
  base: number;
  height: number;
  topWidth: number;
  bottomWidth: number;
};

export type LandscapeZone = {
  id: string;
  name: string;
  shape: BedShape;
  materialId: MaterialId;
  depth: number;
  dims: ZoneDimensions;
};

export type PricingInput = {
  bagSizeId: BagSizeId;
  bagPrice: number;
  bulkPricePerUnit: number;
  deliveryFee: number;
};

export type ValidationIssueCode =
  | 'too-many-zones'
  | 'no-zones'
  | 'invalid-depth'
  | 'invalid-length'
  | 'invalid-width'
  | 'invalid-diameter'
  | 'invalid-outer-diameter'
  | 'invalid-inner-diameter'
  | 'ring-inner-gte-outer'
  | 'invalid-base'
  | 'invalid-height'
  | 'invalid-top-width'
  | 'invalid-bottom-width'
  | 'trapezoid-zero-width'
  | 'invalid-custom-density'
  | 'invalid-waste'
  | 'invalid-bag-price'
  | 'invalid-bulk-price'
  | 'invalid-delivery-fee';

export type ValidationIssue = {
  code: ValidationIssueCode;
  zoneId?: string;
  zoneName?: string;
};

export type ZoneResult = {
  zoneId: string;
  name: string;
  shape: BedShape;
  materialId: MaterialId;
  areaM2: number;
  areaSqFt: number;
  depthM: number;
  depthCm: number;
  depthIn: number;
  baseVolumeM3: number;
  adjustedVolumeM3: number;
  adjustedVolumeYd3: number;
  adjustedVolumeCuFt: number;
  adjustedVolumeLiters: number;
  weightKg: number;
  weightLb: number;
  shortTons: number;
  metricTonnes: number;
  densityKgM3: number;
  densityLbYd3: number;
};

export type MaterialGroupTotal = {
  materialId: MaterialId;
  zoneCount: number;
  areaM2: number;
  areaSqFt: number;
  baseVolumeM3: number;
  adjustedVolumeM3: number;
  adjustedVolumeYd3: number;
  adjustedVolumeCuFt: number;
  adjustedVolumeLiters: number;
  recommendedBulkYd3: number;
  recommendedBulkM3: number;
  weightKg: number;
  weightLb: number;
  shortTons: number;
  metricTonnes: number;
  densityKgM3: number;
  densityLbYd3: number;
};

export type BagVsBulkResult = {
  scope: ComparisonScope;
  unitSystem: UnitSystem;
  volumeM3: number;
  volumeYd3: number;
  volumeCuFt: number;
  weightKg: number;
  weightLb: number;
  bagSizeId: BagSizeId;
  bagVolumeM3: number;
  bagWeightKg: number;
  bagsNeeded: number;
  baggedTotalCost: number;
  bagCostPerDisplayUnit: number;
  bulkExactCost: number;
  bulkRecommendedUnits: number;
  bulkRecommendedCost: number;
  bulkUnitPrice: number;
  deliveryFee: number;
  cheaperOption: 'bagged' | 'bulk' | 'tie';
  savings: number;
  recommendedCheaperOption: 'bagged' | 'bulk' | 'tie';
  recommendedSavings: number;
  breakEvenVolumeDisplay: number | null;
  breakEvenVolumeM3: number | null;
  breakEvenBags: number | null;
  breakEvenReason: 'crossing' | 'bulk-always-cheaper' | 'bags-always-cheaper' | 'zero-volume';
};

export type ProjectSummary = {
  totalAreaM2: number;
  totalAreaSqFt: number;
  totalBaseVolumeM3: number;
  totalAdjustedVolumeM3: number;
  totalAdjustedVolumeYd3: number;
  totalAdjustedVolumeCuFt: number;
  totalAdjustedVolumeLiters: number;
  totalWeightKg: number;
  totalWeightLb: number;
  totalShortTons: number;
  totalMetricTonnes: number;
  zones: ZoneResult[];
  groups: MaterialGroupTotal[];
  weightedDensityKgM3: number;
  weightedDensityLbYd3: number;
};

export const FT_TO_M = 0.3048;
export const IN_TO_M = 0.0254;
export const IN_TO_CM = 2.54;
export const FT_SQ_TO_M_SQ = FT_TO_M * FT_TO_M;
export const CU_FT_TO_M3 = FT_TO_M * FT_TO_M * FT_TO_M;
export const YD3_TO_CU_FT = 27;
export const YD3_TO_M3 = YD3_TO_CU_FT * CU_FT_TO_M3;
export const L_TO_M3 = 0.001;
export const LB_TO_KG = 0.45359237;
export const SHORT_TON_LB = 2000;
export const METRIC_TONNE_KG = 1000;
export const KG_M3_TO_LB_YD3 = YD3_TO_M3 / LB_TO_KG;

export const BOUNDS = {
  maxZones: 25,
  minDimImperial: 0.1,
  maxDimImperial: 1000,
  minDimMetric: 0.05,
  maxDimMetric: 300,
  minDepthIn: 0.25,
  maxDepthIn: 48,
  minDepthCm: 0.5,
  maxDepthCm: 120,
  minCustomDensityLbYd3: 50,
  maxCustomDensityLbYd3: 5000,
  minCustomDensityKgM3: 30,
  maxCustomDensityKgM3: 3000,
  minWastePct: 0,
  maxWastePct: 25,
  defaultWastePct: 10,
  minPrice: 0,
  maxBagPrice: 500,
  maxBulkPrice: 2000,
  maxDeliveryFee: 2000,
} as const;

export const SHAPE_ORDER: readonly BedShape[] = [
  'rectangle',
  'circle',
  'ring',
  'triangle',
  'trapezoid',
];

export const MATERIAL_ORDER: readonly MaterialId[] = [
  'hardwood-mulch',
  'cedar-mulch',
  'pine-bark-nuggets',
  'rubber-mulch',
  'pea-gravel',
  'crushed-limestone',
  'river-rock',
  'decomposed-granite',
  'topsoil-compost',
  'play-sand',
  'custom',
];

function lbYd3ToKgM3(lbYd3: number): number {
  return lbYd3 / KG_M3_TO_LB_YD3;
}

export const MATERIALS: Record<MaterialId, MaterialSpec> = {
  'hardwood-mulch': {
    id: 'hardwood-mulch',
    category: 'mulch',
    densityLbYd3: 600,
    densityKgM3: lbYd3ToKgM3(600),
    defaultDepthIn: 3,
    defaultDepthCm: 7.5,
    defaultBagImperial: '2-cu-ft',
    defaultBagMetric: '50-l',
    defaultBagPriceUsd: 4.5,
    defaultBulkPriceYd3: 42,
    color: '#7c4d2b',
    accent: '#a66e43',
  },
  'cedar-mulch': {
    id: 'cedar-mulch',
    category: 'mulch',
    densityLbYd3: 500,
    densityKgM3: lbYd3ToKgM3(500),
    defaultDepthIn: 3,
    defaultDepthCm: 7.5,
    defaultBagImperial: '2-cu-ft',
    defaultBagMetric: '50-l',
    defaultBagPriceUsd: 5.25,
    defaultBulkPriceYd3: 48,
    color: '#9c5a2d',
    accent: '#c77f4a',
  },
  'pine-bark-nuggets': {
    id: 'pine-bark-nuggets',
    category: 'mulch',
    densityLbYd3: 450,
    densityKgM3: lbYd3ToKgM3(450),
    defaultDepthIn: 3,
    defaultDepthCm: 7.5,
    defaultBagImperial: '2-cu-ft',
    defaultBagMetric: '50-l',
    defaultBagPriceUsd: 4.95,
    defaultBulkPriceYd3: 46,
    color: '#6b3f23',
    accent: '#915b38',
  },
  'rubber-mulch': {
    id: 'rubber-mulch',
    category: 'mulch',
    densityLbYd3: 1000,
    densityKgM3: lbYd3ToKgM3(1000),
    defaultDepthIn: 2,
    defaultDepthCm: 5,
    defaultBagImperial: '40-lb',
    defaultBagMetric: '20-l',
    defaultBagPriceUsd: 9.5,
    defaultBulkPriceYd3: 195,
    color: '#3f3f46',
    accent: '#71717a',
  },
  'pea-gravel': {
    id: 'pea-gravel',
    category: 'gravel',
    densityLbYd3: 2600,
    densityKgM3: lbYd3ToKgM3(2600),
    defaultDepthIn: 2.5,
    defaultDepthCm: 6.5,
    defaultBagImperial: '50-lb',
    defaultBagMetric: '20-l',
    defaultBagPriceUsd: 5.5,
    defaultBulkPriceYd3: 58,
    color: '#8c8375',
    accent: '#b8ae9f',
  },
  'crushed-limestone': {
    id: 'crushed-limestone',
    category: 'gravel',
    densityLbYd3: 2700,
    densityKgM3: lbYd3ToKgM3(2700),
    defaultDepthIn: 3,
    defaultDepthCm: 7.5,
    defaultBagImperial: '50-lb',
    defaultBagMetric: '20-l',
    defaultBagPriceUsd: 5.2,
    defaultBulkPriceYd3: 52,
    color: '#64748b',
    accent: '#94a3b8',
  },
  'river-rock': {
    id: 'river-rock',
    category: 'gravel',
    densityLbYd3: 2550,
    densityKgM3: lbYd3ToKgM3(2550),
    defaultDepthIn: 3,
    defaultDepthCm: 7.5,
    defaultBagImperial: '50-lb',
    defaultBagMetric: '20-l',
    defaultBagPriceUsd: 6.75,
    defaultBulkPriceYd3: 75,
    color: '#57534e',
    accent: '#a8a29e',
  },
  'decomposed-granite': {
    id: 'decomposed-granite',
    category: 'gravel',
    densityLbYd3: 2800,
    densityKgM3: lbYd3ToKgM3(2800),
    defaultDepthIn: 3,
    defaultDepthCm: 7.5,
    defaultBagImperial: '50-lb',
    defaultBagMetric: '20-l',
    defaultBagPriceUsd: 6.25,
    defaultBulkPriceYd3: 68,
    color: '#a17c58',
    accent: '#cfa982',
  },
  'topsoil-compost': {
    id: 'topsoil-compost',
    category: 'soil',
    densityLbYd3: 2000,
    densityKgM3: lbYd3ToKgM3(2000),
    defaultDepthIn: 4,
    defaultDepthCm: 10,
    defaultBagImperial: '40-lb',
    defaultBagMetric: '40-l',
    defaultBagPriceUsd: 4.9,
    defaultBulkPriceYd3: 44,
    color: '#4e3b31',
    accent: '#785e4f',
  },
  'play-sand': {
    id: 'play-sand',
    category: 'soil',
    densityLbYd3: 2700,
    densityKgM3: lbYd3ToKgM3(2700),
    defaultDepthIn: 4,
    defaultDepthCm: 10,
    defaultBagImperial: '50-lb',
    defaultBagMetric: '20-l',
    defaultBagPriceUsd: 5.75,
    defaultBulkPriceYd3: 54,
    color: '#c2a673',
    accent: '#dfca9f',
  },
  custom: {
    id: 'custom',
    category: 'custom',
    densityLbYd3: 1500,
    densityKgM3: lbYd3ToKgM3(1500),
    defaultDepthIn: 3,
    defaultDepthCm: 7.5,
    defaultBagImperial: '2-cu-ft',
    defaultBagMetric: '40-l',
    defaultBagPriceUsd: 5.0,
    defaultBulkPriceYd3: 50,
    color: '#0f766e',
    accent: '#2dd4bf',
  },
};

export const BAG_SIZE_ORDER: readonly BagSizeId[] = [
  '2-cu-ft',
  '3-cu-ft',
  '40-lb',
  '50-lb',
  '20-l',
  '40-l',
  '50-l',
];

export const BAG_SIZES: Record<BagSizeId, BagSizeSpec> = {
  '2-cu-ft': {
    id: '2-cu-ft',
    kind: 'volume',
    amount: 2,
    volumeM3: 2 * CU_FT_TO_M3,
    weightKg: 0,
    preferredUnit: 'imperial',
  },
  '3-cu-ft': {
    id: '3-cu-ft',
    kind: 'volume',
    amount: 3,
    volumeM3: 3 * CU_FT_TO_M3,
    weightKg: 0,
    preferredUnit: 'imperial',
  },
  '40-lb': {
    id: '40-lb',
    kind: 'weight',
    amount: 40,
    volumeM3: 0,
    weightKg: 40 * LB_TO_KG,
    preferredUnit: 'imperial',
  },
  '50-lb': {
    id: '50-lb',
    kind: 'weight',
    amount: 50,
    volumeM3: 0,
    weightKg: 50 * LB_TO_KG,
    preferredUnit: 'imperial',
  },
  '20-l': {
    id: '20-l',
    kind: 'volume',
    amount: 20,
    volumeM3: 20 * L_TO_M3,
    weightKg: 0,
    preferredUnit: 'metric',
  },
  '40-l': {
    id: '40-l',
    kind: 'volume',
    amount: 40,
    volumeM3: 40 * L_TO_M3,
    weightKg: 0,
    preferredUnit: 'metric',
  },
  '50-l': {
    id: '50-l',
    kind: 'volume',
    amount: 50,
    volumeM3: 50 * L_TO_M3,
    weightKg: 0,
    preferredUnit: 'metric',
  },
};

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function ceilToHalf(value: number): number {
  if (value <= 0) return 0;
  return Math.ceil(value * 2 - 1e-9) / 2;
}

export function getMaterialDensityKgM3(
  materialId: MaterialId,
  unitSystem: UnitSystem,
  customDensityDisplay: number,
): number {
  if (materialId !== 'custom') {
    return MATERIALS[materialId].densityKgM3;
  }
  if (!Number.isFinite(customDensityDisplay) || customDensityDisplay <= 0) {
    return MATERIALS.custom.densityKgM3;
  }
  return unitSystem === 'imperial'
    ? customDensityDisplay / KG_M3_TO_LB_YD3
    : customDensityDisplay;
}

export function getMaterialDensityLbYd3(
  materialId: MaterialId,
  unitSystem: UnitSystem,
  customDensityDisplay: number,
): number {
  if (materialId !== 'custom') {
    return MATERIALS[materialId].densityLbYd3;
  }
  if (!Number.isFinite(customDensityDisplay) || customDensityDisplay <= 0) {
    return MATERIALS.custom.densityLbYd3;
  }
  return unitSystem === 'imperial'
    ? customDensityDisplay
    : customDensityDisplay * KG_M3_TO_LB_YD3;
}

export function computeShapeArea(shape: BedShape, dims: ZoneDimensions): number {
  switch (shape) {
    case 'rectangle':
      return Math.max(0, dims.length) * Math.max(0, dims.width);
    case 'circle': {
      const r = Math.max(0, dims.diameter) / 2;
      return Math.PI * r * r;
    }
    case 'ring': {
      const rOuter = Math.max(0, dims.outerDiameter) / 2;
      const rInner = Math.max(0, dims.innerDiameter) / 2;
      return Math.max(0, Math.PI * (rOuter * rOuter - rInner * rInner));
    }
    case 'triangle':
      return 0.5 * Math.max(0, dims.base) * Math.max(0, dims.height);
    case 'trapezoid':
      return 0.5 * (Math.max(0, dims.topWidth) + Math.max(0, dims.bottomWidth)) * Math.max(0, dims.height);
  }
}

export function createDefaultDims(unitSystem: UnitSystem): ZoneDimensions {
  if (unitSystem === 'imperial') {
    return {
      length: 12,
      width: 6,
      diameter: 8,
      outerDiameter: 8,
      innerDiameter: 2,
      base: 10,
      height: 8,
      topWidth: 3,
      bottomWidth: 5,
    };
  }
  return {
    length: 3.6,
    width: 1.8,
    diameter: 2.4,
    outerDiameter: 2.4,
    innerDiameter: 0.6,
    base: 3.0,
    height: 2.4,
    topWidth: 0.9,
    bottomWidth: 1.5,
  };
}

export function createSampleZones(
  unitSystem: UnitSystem,
  labels: { frontBed: string; treeWell: string; gravelPath: string },
): LandscapeZone[] {
  const imperial: LandscapeZone[] = [
    {
      id: 'zone-front-bed',
      name: labels.frontBed,
      shape: 'rectangle',
      materialId: 'hardwood-mulch',
      depth: 3,
      dims: {
        length: 20,
        width: 6,
        diameter: 10,
        outerDiameter: 10,
        innerDiameter: 2,
        base: 12,
        height: 8,
        topWidth: 4,
        bottomWidth: 6,
      },
    },
    {
      id: 'zone-tree-well',
      name: labels.treeWell,
      shape: 'ring',
      materialId: 'cedar-mulch',
      depth: 3,
      dims: {
        length: 8,
        width: 8,
        diameter: 8,
        outerDiameter: 8,
        innerDiameter: 2,
        base: 8,
        height: 8,
        topWidth: 3,
        bottomWidth: 5,
      },
    },
    {
      id: 'zone-gravel-path',
      name: labels.gravelPath,
      shape: 'trapezoid',
      materialId: 'pea-gravel',
      depth: 2.5,
      dims: {
        length: 24,
        width: 4,
        diameter: 6,
        outerDiameter: 6,
        innerDiameter: 1.5,
        base: 5,
        height: 24,
        topWidth: 3,
        bottomWidth: 5,
      },
    },
  ];
  if (unitSystem === 'imperial') return imperial;
  return imperial.map((z) => convertZoneUnits(z, 'imperial', 'metric'));
}

export function convertZoneUnits(
  zone: LandscapeZone,
  from: UnitSystem,
  to: UnitSystem,
): LandscapeZone {
  if (from === to) return zone;
  const lenFactor = from === 'imperial' ? FT_TO_M : 1 / FT_TO_M;
  const depthFactor = from === 'imperial' ? IN_TO_CM : 1 / IN_TO_CM;
  const convertDim = (v: number) => (Number.isFinite(v) ? roundTo(v * lenFactor, 2) : v);
  return {
    ...zone,
    depth: Number.isFinite(zone.depth) ? roundTo(zone.depth * depthFactor, 1) : zone.depth,
    dims: {
      length: convertDim(zone.dims.length),
      width: convertDim(zone.dims.width),
      diameter: convertDim(zone.dims.diameter),
      outerDiameter: convertDim(zone.dims.outerDiameter),
      innerDiameter: convertDim(zone.dims.innerDiameter),
      base: convertDim(zone.dims.base),
      height: convertDim(zone.dims.height),
      topWidth: convertDim(zone.dims.topWidth),
      bottomWidth: convertDim(zone.dims.bottomWidth),
    },
  };
}

export function convertPricingUnits(
  pricing: PricingInput,
  from: UnitSystem,
  to: UnitSystem,
): PricingInput {
  if (from === to) return pricing;
  // Convert $/yd³ <-> $/m³ accurately: 1 m³ = 1 / YD3_TO_M3 yd³ ≈ 1.30795 yd³
  const factor = from === 'imperial' ? 1 / YD3_TO_M3 : YD3_TO_M3;
  return {
    ...pricing,
    bulkPricePerUnit: Number.isFinite(pricing.bulkPricePerUnit)
      ? roundTo(pricing.bulkPricePerUnit * factor, 2)
      : pricing.bulkPricePerUnit,
  };
}

export function convertCustomDensity(
  value: number,
  from: UnitSystem,
  to: UnitSystem,
): number {
  if (from === to || !Number.isFinite(value)) return value;
  return from === 'imperial'
    ? Math.round(value / KG_M3_TO_LB_YD3)
    : Math.round(value * KG_M3_TO_LB_YD3);
}

export function validateZone(zone: LandscapeZone, unitSystem: UnitSystem): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const minDepth = unitSystem === 'imperial' ? BOUNDS.minDepthIn : BOUNDS.minDepthCm;
  const maxDepth = unitSystem === 'imperial' ? BOUNDS.maxDepthIn : BOUNDS.maxDepthCm;
  const maxDim = unitSystem === 'imperial' ? BOUNDS.maxDimImperial : BOUNDS.maxDimMetric;
  const add = (code: ValidationIssueCode) =>
    issues.push({ code, zoneId: zone.id, zoneName: zone.name });

  if (!Number.isFinite(zone.depth) || zone.depth < minDepth || zone.depth > maxDepth) {
    add('invalid-depth');
  }

  const d = zone.dims;
  const validPos = (v: number) => Number.isFinite(v) && v > 0 && v <= maxDim;
  const validNonNeg = (v: number) => Number.isFinite(v) && v >= 0 && v <= maxDim;

  switch (zone.shape) {
    case 'rectangle':
      if (!validPos(d.length)) add('invalid-length');
      if (!validPos(d.width)) add('invalid-width');
      break;
    case 'circle':
      if (!validPos(d.diameter)) add('invalid-diameter');
      break;
    case 'ring':
      if (!validPos(d.outerDiameter)) add('invalid-outer-diameter');
      if (!validNonNeg(d.innerDiameter)) add('invalid-inner-diameter');
      if (
        validPos(d.outerDiameter) &&
        validNonNeg(d.innerDiameter) &&
        d.innerDiameter >= d.outerDiameter
      ) {
        add('ring-inner-gte-outer');
      }
      break;
    case 'triangle':
      if (!validPos(d.base)) add('invalid-base');
      if (!validPos(d.height)) add('invalid-height');
      break;
    case 'trapezoid':
      if (!validNonNeg(d.topWidth)) add('invalid-top-width');
      if (!validNonNeg(d.bottomWidth)) add('invalid-bottom-width');
      if (!validPos(d.height)) add('invalid-height');
      if (
        validNonNeg(d.topWidth) &&
        validNonNeg(d.bottomWidth) &&
        d.topWidth + d.bottomWidth <= 0
      ) {
        add('trapezoid-zero-width');
      }
      break;
  }

  return issues;
}

export function validateProject(params: {
  zones: readonly LandscapeZone[];
  unitSystem: UnitSystem;
  customDensityDisplay: number;
  wastePct: number;
  pricing: PricingInput;
}): ValidationIssue[] {
  const { zones, unitSystem, customDensityDisplay, wastePct, pricing } = params;
  const issues: ValidationIssue[] = [];

  if (zones.length === 0) {
    issues.push({ code: 'no-zones' });
  } else if (zones.length > BOUNDS.maxZones) {
    issues.push({ code: 'too-many-zones' });
  }

  for (const zone of zones) {
    issues.push(...validateZone(zone, unitSystem));
  }

  const usesCustom = zones.some((z) => z.materialId === 'custom');
  if (usesCustom) {
    const minD = unitSystem === 'imperial' ? BOUNDS.minCustomDensityLbYd3 : BOUNDS.minCustomDensityKgM3;
    const maxD = unitSystem === 'imperial' ? BOUNDS.maxCustomDensityLbYd3 : BOUNDS.maxCustomDensityKgM3;
    if (!Number.isFinite(customDensityDisplay) || customDensityDisplay < minD || customDensityDisplay > maxD) {
      issues.push({ code: 'invalid-custom-density' });
    }
  }

  if (!Number.isFinite(wastePct) || wastePct < BOUNDS.minWastePct || wastePct > BOUNDS.maxWastePct) {
    issues.push({ code: 'invalid-waste' });
  }

  if (!Number.isFinite(pricing.bagPrice) || pricing.bagPrice < BOUNDS.minPrice || pricing.bagPrice > BOUNDS.maxBagPrice) {
    issues.push({ code: 'invalid-bag-price' });
  }

  if (
    !Number.isFinite(pricing.bulkPricePerUnit) ||
    pricing.bulkPricePerUnit < BOUNDS.minPrice ||
    pricing.bulkPricePerUnit > BOUNDS.maxBulkPrice
  ) {
    issues.push({ code: 'invalid-bulk-price' });
  }

  if (
    !Number.isFinite(pricing.deliveryFee) ||
    pricing.deliveryFee < BOUNDS.minPrice ||
    pricing.deliveryFee > BOUNDS.maxDeliveryFee
  ) {
    issues.push({ code: 'invalid-delivery-fee' });
  }

  return issues;
}

export function calculateZone(
  zone: LandscapeZone,
  unitSystem: UnitSystem,
  wastePct: number,
  customDensityDisplay: number,
): ZoneResult {
  const rawArea = computeShapeArea(zone.shape, zone.dims);
  const areaM2 = unitSystem === 'imperial' ? rawArea * FT_SQ_TO_M_SQ : rawArea;
  const areaSqFt = unitSystem === 'imperial' ? rawArea : rawArea / FT_SQ_TO_M_SQ;

  const safeDepth = Math.max(0, Number.isFinite(zone.depth) ? zone.depth : 0);
  const depthM = unitSystem === 'imperial' ? safeDepth * IN_TO_M : safeDepth / 100;
  const depthCm = depthM * 100;
  const depthIn = depthM / IN_TO_M;

  const safeWaste = Math.max(0, Math.min(BOUNDS.maxWastePct, Number.isFinite(wastePct) ? wastePct : 0));
  const baseVolumeM3 = areaM2 * depthM;
  const adjustedVolumeM3 = baseVolumeM3 * (1 + safeWaste / 100);
  const adjustedVolumeYd3 = adjustedVolumeM3 / YD3_TO_M3;
  const adjustedVolumeCuFt = adjustedVolumeM3 / CU_FT_TO_M3;
  const adjustedVolumeLiters = adjustedVolumeM3 / L_TO_M3;

  const densityKgM3 = getMaterialDensityKgM3(zone.materialId, unitSystem, customDensityDisplay);
  const densityLbYd3 = getMaterialDensityLbYd3(zone.materialId, unitSystem, customDensityDisplay);

  const weightKg = adjustedVolumeM3 * densityKgM3;
  const weightLb = weightKg / LB_TO_KG;

  return {
    zoneId: zone.id,
    name: zone.name,
    shape: zone.shape,
    materialId: zone.materialId,
    areaM2,
    areaSqFt,
    depthM,
    depthCm,
    depthIn,
    baseVolumeM3,
    adjustedVolumeM3,
    adjustedVolumeYd3,
    adjustedVolumeCuFt,
    adjustedVolumeLiters,
    weightKg,
    weightLb,
    shortTons: weightLb / SHORT_TON_LB,
    metricTonnes: weightKg / METRIC_TONNE_KG,
    densityKgM3,
    densityLbYd3,
  };
}

export function calculateProject(
  zones: readonly LandscapeZone[],
  unitSystem: UnitSystem,
  wastePct: number,
  customDensityDisplay: number,
): ProjectSummary {
  const zoneResults = zones.map((zone) =>
    calculateZone(zone, unitSystem, wastePct, customDensityDisplay),
  );

  const groupMap = new Map<MaterialId, MaterialGroupTotal>();
  let totalAreaM2 = 0;
  let totalAreaSqFt = 0;
  let totalBaseVolumeM3 = 0;
  let totalAdjustedVolumeM3 = 0;
  let totalWeightKg = 0;

  for (const r of zoneResults) {
    totalAreaM2 += r.areaM2;
    totalAreaSqFt += r.areaSqFt;
    totalBaseVolumeM3 += r.baseVolumeM3;
    totalAdjustedVolumeM3 += r.adjustedVolumeM3;
    totalWeightKg += r.weightKg;

    const existing = groupMap.get(r.materialId);
    if (existing) {
      existing.zoneCount += 1;
      existing.areaM2 += r.areaM2;
      existing.areaSqFt += r.areaSqFt;
      existing.baseVolumeM3 += r.baseVolumeM3;
      existing.adjustedVolumeM3 += r.adjustedVolumeM3;
      existing.adjustedVolumeYd3 += r.adjustedVolumeYd3;
      existing.adjustedVolumeCuFt += r.adjustedVolumeCuFt;
      existing.adjustedVolumeLiters += r.adjustedVolumeLiters;
      existing.weightKg += r.weightKg;
      existing.weightLb += r.weightLb;
      existing.shortTons += r.shortTons;
      existing.metricTonnes += r.metricTonnes;
    } else {
      groupMap.set(r.materialId, {
        materialId: r.materialId,
        zoneCount: 1,
        areaM2: r.areaM2,
        areaSqFt: r.areaSqFt,
        baseVolumeM3: r.baseVolumeM3,
        adjustedVolumeM3: r.adjustedVolumeM3,
        adjustedVolumeYd3: r.adjustedVolumeYd3,
        adjustedVolumeCuFt: r.adjustedVolumeCuFt,
        adjustedVolumeLiters: r.adjustedVolumeLiters,
        recommendedBulkYd3: 0,
        recommendedBulkM3: 0,
        weightKg: r.weightKg,
        weightLb: r.weightLb,
        shortTons: r.shortTons,
        metricTonnes: r.metricTonnes,
        densityKgM3: r.densityKgM3,
        densityLbYd3: r.densityLbYd3,
      });
    }
  }

  const groups: MaterialGroupTotal[] = [...groupMap.values()].map((g) => ({
    ...g,
    recommendedBulkYd3: ceilToHalf(g.adjustedVolumeYd3),
    recommendedBulkM3: ceilToHalf(g.adjustedVolumeM3),
  }));

  const totalAdjustedVolumeYd3 = totalAdjustedVolumeM3 / YD3_TO_M3;
  const totalWeightLb = totalWeightKg / LB_TO_KG;
  const weightedDensityKgM3 =
    totalAdjustedVolumeM3 > 0 ? totalWeightKg / totalAdjustedVolumeM3 : 0;
  const weightedDensityLbYd3 = weightedDensityKgM3 * KG_M3_TO_LB_YD3;

  return {
    totalAreaM2,
    totalAreaSqFt,
    totalBaseVolumeM3,
    totalAdjustedVolumeM3,
    totalAdjustedVolumeYd3,
    totalAdjustedVolumeCuFt: totalAdjustedVolumeM3 / CU_FT_TO_M3,
    totalAdjustedVolumeLiters: totalAdjustedVolumeM3 / L_TO_M3,
    totalWeightKg,
    totalWeightLb,
    totalShortTons: totalWeightLb / SHORT_TON_LB,
    totalMetricTonnes: totalWeightKg / METRIC_TONNE_KG,
    zones: zoneResults,
    groups,
    weightedDensityKgM3,
    weightedDensityLbYd3,
  };
}

export function getBagEffectiveVolumeM3(bagSizeId: BagSizeId, densityKgM3: number): number {
  const bag = BAG_SIZES[bagSizeId];
  if (bag.kind === 'volume') return bag.volumeM3;
  if (densityKgM3 <= 0) return 0;
  return bag.weightKg / densityKgM3;
}

export function getBagEffectiveWeightKg(bagSizeId: BagSizeId, densityKgM3: number): number {
  const bag = BAG_SIZES[bagSizeId];
  if (bag.kind === 'weight') return bag.weightKg;
  return bag.volumeM3 * densityKgM3;
}

export function calculateBagVsBulk(params: {
  scope: ComparisonScope;
  unitSystem: UnitSystem;
  volumeM3: number;
  weightKg: number;
  pricing: PricingInput;
}): BagVsBulkResult {
  const { scope, unitSystem, pricing } = params;
  const volumeM3 = Math.max(0, Number.isFinite(params.volumeM3) ? params.volumeM3 : 0);
  const weightKg = Math.max(0, Number.isFinite(params.weightKg) ? params.weightKg : 0);
  const densityKgM3 = volumeM3 > 0 ? weightKg / volumeM3 : MATERIALS['hardwood-mulch'].densityKgM3;

  const bag = BAG_SIZES[pricing.bagSizeId];
  const bagVolumeM3 = getBagEffectiveVolumeM3(pricing.bagSizeId, densityKgM3);
  const bagWeightKg = getBagEffectiveWeightKg(pricing.bagSizeId, densityKgM3);

  const safeBagPrice = Math.max(0, Number.isFinite(pricing.bagPrice) ? pricing.bagPrice : 0);
  const safeBulkPrice = Math.max(0, Number.isFinite(pricing.bulkPricePerUnit) ? pricing.bulkPricePerUnit : 0);
  const safeDelivery = Math.max(0, Number.isFinite(pricing.deliveryFee) ? pricing.deliveryFee : 0);

  let bagsNeeded = 0;
  if (volumeM3 > 0) {
    if (bag.kind === 'weight' && bag.weightKg > 0) {
      bagsNeeded = Math.ceil(weightKg / bag.weightKg - 1e-9);
    } else if (bagVolumeM3 > 0) {
      bagsNeeded = Math.ceil(volumeM3 / bagVolumeM3 - 1e-9);
    }
  }

  const baggedTotalCost = bagsNeeded * safeBagPrice;

  const displayUnitVolumeM3 = unitSystem === 'imperial' ? YD3_TO_M3 : 1;
  const displayVolume = volumeM3 / displayUnitVolumeM3;
  const bulkExactCost = displayVolume > 0 ? displayVolume * safeBulkPrice + safeDelivery : 0;
  const bulkRecommendedUnits = ceilToHalf(displayVolume);
  const bulkRecommendedCost =
    bulkRecommendedUnits > 0 ? bulkRecommendedUnits * safeBulkPrice + safeDelivery : 0;

  const bagCostPerDisplayUnit =
    bagVolumeM3 > 0 ? (displayUnitVolumeM3 / bagVolumeM3) * safeBagPrice : 0;

  const eps = 0.005;
  let cheaperOption: 'bagged' | 'bulk' | 'tie' = 'tie';
  if (baggedTotalCost + eps < bulkExactCost) cheaperOption = 'bagged';
  else if (bulkExactCost + eps < baggedTotalCost) cheaperOption = 'bulk';

  let recommendedCheaperOption: 'bagged' | 'bulk' | 'tie' = 'tie';
  if (baggedTotalCost + eps < bulkRecommendedCost) recommendedCheaperOption = 'bagged';
  else if (bulkRecommendedCost + eps < baggedTotalCost) recommendedCheaperOption = 'bulk';

  const savings = Math.abs(baggedTotalCost - bulkExactCost);
  const recommendedSavings = Math.abs(baggedTotalCost - bulkRecommendedCost);

  let breakEvenVolumeDisplay: number | null = null;
  let breakEvenVolumeM3: number | null = null;
  let breakEvenBags: number | null = null;
  let breakEvenReason: BagVsBulkResult['breakEvenReason'] = 'crossing';

  const unitDiff = bagCostPerDisplayUnit - safeBulkPrice;
  if (volumeM3 <= 0 && safeBagPrice <= 0 && safeBulkPrice <= 0) {
    breakEvenReason = 'zero-volume';
  } else if (unitDiff <= 1e-9) {
    if (safeDelivery <= 0 && Math.abs(unitDiff) <= 1e-9 && bagsNeeded > 0) {
      breakEvenVolumeDisplay = 0;
      breakEvenVolumeM3 = 0;
      breakEvenBags = 0;
      breakEvenReason = 'crossing';
    } else {
      breakEvenReason = 'bags-always-cheaper';
    }
  } else if (safeDelivery <= 0) {
    breakEvenVolumeDisplay = 0;
    breakEvenVolumeM3 = 0;
    breakEvenBags = 0;
    breakEvenReason = 'bulk-always-cheaper';
  } else {
    breakEvenVolumeDisplay = safeDelivery / unitDiff;
    breakEvenVolumeM3 = breakEvenVolumeDisplay * displayUnitVolumeM3;
    breakEvenBags = bagVolumeM3 > 0 ? Math.ceil(breakEvenVolumeM3 / bagVolumeM3 - 1e-9) : null;
    breakEvenReason = 'crossing';
  }

  return {
    scope,
    unitSystem,
    volumeM3,
    volumeYd3: volumeM3 / YD3_TO_M3,
    volumeCuFt: volumeM3 / CU_FT_TO_M3,
    weightKg,
    weightLb: weightKg / LB_TO_KG,
    bagSizeId: pricing.bagSizeId,
    bagVolumeM3,
    bagWeightKg,
    bagsNeeded,
    baggedTotalCost,
    bagCostPerDisplayUnit,
    bulkExactCost,
    bulkRecommendedUnits,
    bulkRecommendedCost,
    bulkUnitPrice: safeBulkPrice,
    deliveryFee: safeDelivery,
    cheaperOption,
    savings,
    recommendedCheaperOption,
    recommendedSavings,
    breakEvenVolumeDisplay,
    breakEvenVolumeM3,
    breakEvenBags,
    breakEvenReason,
  };
}

export function getScopeTotals(
  project: ProjectSummary,
  scope: ComparisonScope,
  activeZoneId: string,
): { volumeM3: number; weightKg: number; materialId: MaterialId | 'mixed' } {
  const activeZone = project.zones.find((z) => z.zoneId === activeZoneId) ?? project.zones[0];
  if (!activeZone) {
    return { volumeM3: 0, weightKg: 0, materialId: 'hardwood-mulch' };
  }
  if (scope === 'active-zone') {
    return {
      volumeM3: activeZone.adjustedVolumeM3,
      weightKg: activeZone.weightKg,
      materialId: activeZone.materialId,
    };
  }
  if (scope === 'active-material') {
    const group = project.groups.find((g) => g.materialId === activeZone.materialId);
    return {
      volumeM3: group?.adjustedVolumeM3 ?? 0,
      weightKg: group?.weightKg ?? 0,
      materialId: activeZone.materialId,
    };
  }
  const uniqueMaterials = new Set(project.zones.map((z) => z.materialId));
  return {
    volumeM3: project.totalAdjustedVolumeM3,
    weightKg: project.totalWeightKg,
    materialId: uniqueMaterials.size === 1 ? activeZone.materialId : 'mixed',
  };
}

export function escapeCsvCell(value: string | number): string {
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function buildShoppingListText(params: {
  unitSystem: UnitSystem;
  wastePct: number;
  project: ProjectSummary;
  comparison: BagVsBulkResult;
  materialName: (id: MaterialId) => string;
  shapeName: (shape: BedShape) => string;
  bagName: (id: BagSizeId) => string;
  labels: {
    title: string;
    waste: string;
    zonesHeading: string;
    materialsHeading: string;
    comparisonHeading: string;
    bagsLabel: string;
    bulkExactLabel: string;
    bulkOrderLabel: string;
    breakEvenLabel: string;
    winnerBags: string;
    winnerBulk: string;
    winnerTie: string;
    alwaysBags: string;
    alwaysBulk: string;
    totalLine: string;
  };
}): string {
  const { unitSystem, wastePct, project, comparison, materialName, shapeName, bagName, labels } = params;
  const volUnit = unitSystem === 'imperial' ? 'yd³' : 'm³';
  const areaUnit = unitSystem === 'imperial' ? 'sq ft' : 'm²';
  const depthUnit = unitSystem === 'imperial' ? 'in' : 'cm';
  const weightUnit = unitSystem === 'imperial' ? 'tons' : 't';
  const fmt = (n: number, d = 2) => n.toFixed(d);

  const lines: string[] = [
    labels.title,
    `${labels.waste}: ${wastePct}%`,
    '',
    labels.zonesHeading,
  ];

  for (const z of project.zones) {
    const area = unitSystem === 'imperial' ? z.areaSqFt : z.areaM2;
    const depth = unitSystem === 'imperial' ? z.depthIn : z.depthCm;
    const vol = unitSystem === 'imperial' ? z.adjustedVolumeYd3 : z.adjustedVolumeM3;
    const wt = unitSystem === 'imperial' ? z.shortTons : z.metricTonnes;
    lines.push(
      `- ${z.name} (${shapeName(z.shape)}, ${materialName(z.materialId)}): ${fmt(area, 1)} ${areaUnit} × ${fmt(depth, 1)} ${depthUnit} = ${fmt(vol, 2)} ${volUnit} (${fmt(wt, 2)} ${weightUnit})`,
    );
  }

  lines.push('', labels.materialsHeading);
  for (const g of project.groups) {
    const vol = unitSystem === 'imperial' ? g.adjustedVolumeYd3 : g.adjustedVolumeM3;
    const rec = unitSystem === 'imperial' ? g.recommendedBulkYd3 : g.recommendedBulkM3;
    const wt = unitSystem === 'imperial' ? g.shortTons : g.metricTonnes;
    lines.push(
      `- ${materialName(g.materialId)}: ${fmt(vol, 2)} ${volUnit} (${labels.bulkOrderLabel}: ${fmt(rec, 1)} ${volUnit}, ${fmt(wt, 2)} ${weightUnit})`,
    );
  }

  const totalVol = unitSystem === 'imperial' ? project.totalAdjustedVolumeYd3 : project.totalAdjustedVolumeM3;
  const totalArea = unitSystem === 'imperial' ? project.totalAreaSqFt : project.totalAreaM2;
  const totalWt = unitSystem === 'imperial' ? project.totalShortTons : project.totalMetricTonnes;
  lines.push(
    '',
    `${labels.totalLine}: ${fmt(totalArea, 1)} ${areaUnit} | ${fmt(totalVol, 2)} ${volUnit} | ${fmt(totalWt, 2)} ${weightUnit}`,
    '',
    labels.comparisonHeading,
    `- ${labels.bagsLabel} (${bagName(comparison.bagSizeId)}): ${comparison.bagsNeeded} × = $${fmt(comparison.baggedTotalCost, 2)}`,
    `- ${labels.bulkExactLabel}: $${fmt(comparison.bulkExactCost, 2)} | ${labels.bulkOrderLabel}: ${fmt(comparison.bulkRecommendedUnits, 1)} ${volUnit} = $${fmt(comparison.bulkRecommendedCost, 2)}`,
    comparison.cheaperOption === 'bulk'
      ? `- ${labels.winnerBulk} ($${fmt(comparison.savings, 2)})`
      : comparison.cheaperOption === 'bagged'
        ? `- ${labels.winnerBags} ($${fmt(comparison.savings, 2)})`
        : `- ${labels.winnerTie}`,
    comparison.breakEvenReason === 'crossing' && comparison.breakEvenVolumeDisplay !== null
      ? `- ${labels.breakEvenLabel}: ${fmt(comparison.breakEvenVolumeDisplay, 2)} ${volUnit}`
      : comparison.breakEvenReason === 'bags-always-cheaper'
        ? `- ${labels.breakEvenLabel}: ${labels.alwaysBags}`
        : `- ${labels.breakEvenLabel}: ${labels.alwaysBulk}`,
  );

  return lines.join('\n');
}

export function buildCsvReport(params: {
  unitSystem: UnitSystem;
  wastePct: number;
  project: ProjectSummary;
  materialName: (id: MaterialId) => string;
  shapeName: (shape: BedShape) => string;
}): string {
  const { unitSystem, wastePct, project, materialName, shapeName } = params;
  const areaUnit = unitSystem === 'imperial' ? 'sq_ft' : 'm2';
  const depthUnit = unitSystem === 'imperial' ? 'in' : 'cm';
  const volUnit = unitSystem === 'imperial' ? 'yd3' : 'm3';
  const wtUnit = unitSystem === 'imperial' ? 'short_tons' : 'metric_tonnes';

  const header = [
    'row_type',
    'name',
    'shape',
    'material',
    `area_${areaUnit}`,
    `depth_${depthUnit}`,
    'waste_pct',
    `volume_${volUnit}`,
    'volume_cu_ft',
    'volume_liters',
    `recommended_bulk_${volUnit}`,
    `weight_${wtUnit}`,
  ].join(',');

  const rows: string[] = [header];
  for (const z of project.zones) {
    const area = unitSystem === 'imperial' ? z.areaSqFt : z.areaM2;
    const depth = unitSystem === 'imperial' ? z.depthIn : z.depthCm;
    const vol = unitSystem === 'imperial' ? z.adjustedVolumeYd3 : z.adjustedVolumeM3;
    const wt = unitSystem === 'imperial' ? z.shortTons : z.metricTonnes;
    rows.push(
      [
        'zone',
        z.name,
        shapeName(z.shape),
        materialName(z.materialId),
        area.toFixed(2),
        depth.toFixed(2),
        wastePct,
        vol.toFixed(3),
        z.adjustedVolumeCuFt.toFixed(2),
        z.adjustedVolumeLiters.toFixed(1),
        '',
        wt.toFixed(3),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  for (const g of project.groups) {
    const area = unitSystem === 'imperial' ? g.areaSqFt : g.areaM2;
    const vol = unitSystem === 'imperial' ? g.adjustedVolumeYd3 : g.adjustedVolumeM3;
    const rec = unitSystem === 'imperial' ? g.recommendedBulkYd3 : g.recommendedBulkM3;
    const wt = unitSystem === 'imperial' ? g.shortTons : g.metricTonnes;
    rows.push(
      [
        'material_total',
        `${g.zoneCount} zone(s)`,
        '',
        materialName(g.materialId),
        area.toFixed(2),
        '',
        wastePct,
        vol.toFixed(3),
        g.adjustedVolumeCuFt.toFixed(2),
        g.adjustedVolumeLiters.toFixed(1),
        rec.toFixed(1),
        wt.toFixed(3),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return rows.join('\n');
}
