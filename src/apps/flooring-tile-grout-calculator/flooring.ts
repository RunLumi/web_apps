export type UnitSystem = 'imperial' | 'metric';
export type MaterialMode = 'tile' | 'plank';
export type PatternId = 'straight' | 'runningBond' | 'offsetThird' | 'diagonal';
export type ZoneKind = 'add' | 'cutout';
export type GroutType = 'sanded' | 'unsanded';
export type PresetId =
  | 'kitchenPorcelain'
  | 'bathroomCeramic'
  | 'livingRoomLvp'
  | 'entrywayHerringbone';

export type RoomZone = {
  id: string;
  name: string;
  kind: ZoneKind;
  length: number;
  width: number;
};

export type FlooringInput = {
  units: UnitSystem;
  materialMode: MaterialMode;
  pattern: PatternId;
  useCustomWaste: boolean;
  customWastePct: number;
  zones: RoomZone[];
  // Piece dimensions: inches (imperial) or cm (metric)
  pieceLength: number;
  pieceWidth: number;
  // Tile depth: inches (imperial) or cm (metric)
  tileDepth: number;
  // Grout joint width: inches (imperial) or mm (metric)
  jointWidth: number;
  // Coverages: sq ft (imperial) or m² (metric)
  boxCoverage: number;
  mortarCoverage: number;
  underlaymentCoverage: number;
  // Grout bag weight: lb (imperial) or kg (metric)
  groutBagWeight: number;
  // Pricing (currency-agnostic unit price)
  pricePerBox: number;
  pricePerGroutBag: number;
  pricePerMortarBag: number;
  pricePerUnderlaymentRoll: number;
  includeLabor: boolean;
  laborPerArea: number;
};

export type ZoneSummary = {
  id: string;
  name: string;
  kind: ZoneKind;
  lengthFt: number;
  widthFt: number;
  areaSqFt: number;
  areaSqM: number;
  perimeterFt: number;
  perimeterM: number;
};

export type CostBreakdownItem = {
  key: 'material' | 'grout' | 'mortar' | 'underlayment' | 'labor';
  amount: number;
  share: number;
};

export type FlooringResult = {
  units: UnitSystem;
  materialMode: MaterialMode;
  pattern: PatternId;
  wastePct: number;
  zones: ZoneSummary[];
  grossAreaSqFt: number;
  grossAreaSqM: number;
  cutoutAreaSqFt: number;
  cutoutAreaSqM: number;
  netAreaSqFt: number;
  netAreaSqM: number;
  wasteAreaSqFt: number;
  wasteAreaSqM: number;
  totalAreaSqFt: number;
  totalAreaSqM: number;
  perimeterFt: number;
  perimeterM: number;
  baseboardFt: number;
  baseboardM: number;
  pieceAreaSqFt: number;
  pieceAreaSqM: number;
  netPieces: number;
  totalPieces: number;
  boxes: number;
  purchasedAreaSqFt: number;
  purchasedAreaSqM: number;
  // Tile-only fields
  groutWeightLb: number;
  groutWeightKg: number;
  groutBags: number;
  groutType: GroutType;
  jointWidthIn: number;
  jointWidthMm: number;
  mortarBags: number;
  // Plank-only fields
  underlaymentRolls: number;
  // Costs
  materialCost: number;
  groutCost: number;
  mortarCost: number;
  underlaymentCost: number;
  laborCost: number;
  totalCost: number;
  costPerNetSqFt: number;
  costPerNetSqM: number;
  costItems: CostBreakdownItem[];
};

export type FlooringErrorKey =
  | 'errorNoZones'
  | 'errorTooManyZones'
  | 'errorInvalidZone'
  | 'errorNetArea'
  | 'errorInvalidPiece'
  | 'errorInvalidGrout'
  | 'errorInvalidWaste'
  | 'errorInvalidCoverage'
  | 'errorInvalidPrice';

export type FlooringOutcome =
  | { ok: true; data: FlooringResult }
  | { ok: false; errorKey: FlooringErrorKey };

export type LayoutZoneBox = {
  id: string;
  name: string;
  kind: ZoneKind;
  x: number;
  y: number;
  width: number;
  height: number;
  lengthFt: number;
  widthFt: number;
  areaSqFt: number;
};

export type LayoutTileRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type LayoutPreviewZone = LayoutZoneBox & {
  rotatedDeg: number;
  tiles: LayoutTileRect[];
  clippedCount: boolean;
  centerX: number;
  centerY: number;
};

export type LayoutPreview = {
  viewWidth: number;
  viewHeight: number;
  addZones: LayoutPreviewZone[];
  cutoutZones: LayoutZoneBox[];
  scalePxPerFt: number;
  isSimplified: boolean;
};

export const MAX_ZONES = 12;
export const MAX_ROOM_DIM_FT = 1000;
export const MAX_ROOM_DIM_M = 300;
export const MAX_PIECE_DIM_IN = 240;
export const MAX_PIECE_DIM_CM = 600;
export const MAX_DEPTH_IN = 4;
export const MAX_DEPTH_CM = 10;
export const MAX_JOINT_IN = 2;
export const MAX_JOINT_MM = 50;
export const MAX_WASTE_PCT = 60;
export const MAX_COVERAGE_SQFT = 5000;
export const MAX_COVERAGE_SQM = 500;
export const MAX_BAG_WEIGHT_LB = 200;
export const MAX_BAG_WEIGHT_KG = 100;
export const MAX_UNIT_PRICE = 100000;

export const METERS_PER_FOOT = 0.3048;
export const CM_PER_INCH = 2.54;
export const MM_PER_INCH = 25.4;
export const INCHES_PER_FOOT = 12;
export const SQIN_PER_SQFT = 144;
export const SQM_PER_SQFT = METERS_PER_FOOT * METERS_PER_FOOT;
export const KG_PER_LB = 0.45359237;
export const CUIN_PER_CUCM = 1 / 16.387064;

// Universal dry-yield grout powder density: 1.7 g/cm³ (standard ISO/EN & TCNA-aligned factor)
export const GROUT_DENSITY_G_PER_CM3 = 1.7;
export const GROUT_DENSITY_LB_PER_IN3 =
  (GROUT_DENSITY_G_PER_CM3 * 16.387064) / (KG_PER_LB * 1000);

export const SANDED_THRESHOLD_IN = 0.125;
export const SANDED_THRESHOLD_MM = 3;
export const BASEBOARD_WASTE_FACTOR = 1.1;

export const PATTERN_WASTE_PCT: Record<PatternId, number> = {
  straight: 10,
  runningBond: 12,
  offsetThird: 15,
  diagonal: 18,
};

export const FLOORING_PRESETS: Record<PresetId, FlooringInput> = {
  kitchenPorcelain: {
    units: 'imperial',
    materialMode: 'tile',
    pattern: 'runningBond',
    useCustomWaste: false,
    customWastePct: 12,
    zones: [
      { id: 'z1', name: 'Kitchen Floor', kind: 'add', length: 14, width: 12 },
      { id: 'z2', name: 'Kitchen Island', kind: 'cutout', length: 6, width: 3 },
    ],
    pieceLength: 24,
    pieceWidth: 12,
    tileDepth: 0.375,
    jointWidth: 0.1875,
    boxCoverage: 16,
    mortarCoverage: 50,
    underlaymentCoverage: 100,
    groutBagWeight: 10,
    pricePerBox: 58,
    pricePerGroutBag: 18,
    pricePerMortarBag: 24,
    pricePerUnderlaymentRoll: 38,
    includeLabor: true,
    laborPerArea: 7,
  },
  bathroomCeramic: {
    units: 'imperial',
    materialMode: 'tile',
    pattern: 'straight',
    useCustomWaste: false,
    customWastePct: 10,
    zones: [
      { id: 'z1', name: 'Main Floor', kind: 'add', length: 8, width: 6 },
      { id: 'z2', name: 'Vanity', kind: 'cutout', length: 2, width: 3 },
    ],
    pieceLength: 12,
    pieceWidth: 12,
    tileDepth: 0.375,
    jointWidth: 0.125,
    boxCoverage: 15,
    mortarCoverage: 50,
    underlaymentCoverage: 100,
    groutBagWeight: 10,
    pricePerBox: 45,
    pricePerGroutBag: 16,
    pricePerMortarBag: 22,
    pricePerUnderlaymentRoll: 38,
    includeLabor: true,
    laborPerArea: 6,
  },
  livingRoomLvp: {
    units: 'imperial',
    materialMode: 'plank',
    pattern: 'offsetThird',
    useCustomWaste: false,
    customWastePct: 15,
    zones: [
      { id: 'z1', name: 'Living Area', kind: 'add', length: 18, width: 14 },
      { id: 'z2', name: 'Hallway', kind: 'add', length: 10, width: 4 },
    ],
    pieceLength: 48,
    pieceWidth: 7,
    tileDepth: 0.25,
    jointWidth: 0.0625,
    boxCoverage: 22,
    mortarCoverage: 50,
    underlaymentCoverage: 100,
    groutBagWeight: 10,
    pricePerBox: 72,
    pricePerGroutBag: 16,
    pricePerMortarBag: 22,
    pricePerUnderlaymentRoll: 38,
    includeLabor: true,
    laborPerArea: 4,
  },
  entrywayHerringbone: {
    units: 'imperial',
    materialMode: 'tile',
    pattern: 'diagonal',
    useCustomWaste: false,
    customWastePct: 18,
    zones: [
      { id: 'z1', name: 'Foyer', kind: 'add', length: 10, width: 8 },
      { id: 'z2', name: 'Coat Closet', kind: 'cutout', length: 3, width: 2 },
    ],
    pieceLength: 12,
    pieceWidth: 3,
    tileDepth: 0.375,
    jointWidth: 0.0625,
    boxCoverage: 10,
    mortarCoverage: 50,
    underlaymentCoverage: 100,
    groutBagWeight: 10,
    pricePerBox: 64,
    pricePerGroutBag: 18,
    pricePerMortarBag: 22,
    pricePerUnderlaymentRoll: 38,
    includeLabor: true,
    laborPerArea: 9,
  },
};

export const DEFAULT_FLOORING_INPUT: FlooringInput = FLOORING_PRESETS.kitchenPorcelain;

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function getEffectiveWastePct(input: Pick<FlooringInput, 'pattern' | 'useCustomWaste' | 'customWastePct'>): number {
  return input.useCustomWaste ? input.customWastePct : PATTERN_WASTE_PCT[input.pattern];
}

export function convertFlooringInput(input: FlooringInput, nextUnits: UnitSystem): FlooringInput {
  if (input.units === nextUnits) return input;
  const toMetric = nextUnits === 'metric';
  const roomFactor = toMetric ? METERS_PER_FOOT : 1 / METERS_PER_FOOT;
  const pieceFactor = toMetric ? CM_PER_INCH : 1 / CM_PER_INCH;
  const jointFactor = toMetric ? MM_PER_INCH : 1 / MM_PER_INCH;
  const areaFactor = toMetric ? SQM_PER_SQFT : 1 / SQM_PER_SQFT;
  const weightFactor = toMetric ? KG_PER_LB : 1 / KG_PER_LB;
  // Price per sq ft -> price per m² (divides by SQM_PER_SQFT)
  const laborFactor = toMetric ? 1 / SQM_PER_SQFT : SQM_PER_SQFT;

  return {
    ...input,
    units: nextUnits,
    zones: input.zones.map((z) => ({
      ...z,
      length: Number.isFinite(z.length) && z.length > 0 ? roundTo(z.length * roomFactor, 2) : z.length,
      width: Number.isFinite(z.width) && z.width > 0 ? roundTo(z.width * roomFactor, 2) : z.width,
    })),
    pieceLength: roundTo(input.pieceLength * pieceFactor, 2),
    pieceWidth: roundTo(input.pieceWidth * pieceFactor, 2),
    tileDepth: roundTo(input.tileDepth * pieceFactor, 2),
    jointWidth: roundTo(input.jointWidth * jointFactor, toMetric ? 2 : 4),
    boxCoverage: roundTo(input.boxCoverage * areaFactor, 2),
    mortarCoverage: roundTo(input.mortarCoverage * areaFactor, 2),
    underlaymentCoverage: roundTo(input.underlaymentCoverage * areaFactor, 2),
    groutBagWeight: roundTo(input.groutBagWeight * weightFactor, 2),
    laborPerArea: roundTo(input.laborPerArea * laborFactor, 2),
  };
}

/**
 * Computes dry grout weight using the exact industry formula:
 * ((L + W) / (L * W)) * jointWidth * tileDepth * densityFactor * totalArea
 * All inputs are passed in Imperial (in, sq ft) and returned in lb.
 */
export function calculateGroutWeightLb(
  pieceLengthIn: number,
  pieceWidthIn: number,
  jointWidthIn: number,
  tileDepthIn: number,
  totalAreaSqFt: number,
): number {
  const perimeterOverArea = (pieceLengthIn + pieceWidthIn) / (pieceLengthIn * pieceWidthIn);
  const avgDepthIn = perimeterOverArea * jointWidthIn * tileDepthIn;
  const volumeCuIn = avgDepthIn * SQIN_PER_SQFT * totalAreaSqFt;
  return volumeCuIn * GROUT_DENSITY_LB_PER_IN3;
}

export function recommendGroutType(
  jointWidth: number,
  units: UnitSystem,
): GroutType {
  if (units === 'metric') {
    return jointWidth >= SANDED_THRESHOLD_MM - 1e-9 ? 'sanded' : 'unsanded';
  }
  return jointWidth >= SANDED_THRESHOLD_IN - 1e-9 ? 'sanded' : 'unsanded';
}

function isFiniteInRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

export function calculateFlooring(input: FlooringInput): FlooringOutcome {
  const { units, materialMode, zones } = input;
  const isMetric = units === 'metric';

  if (zones.length === 0) {
    return { ok: false, errorKey: 'errorNoZones' };
  }
  if (zones.length > MAX_ZONES) {
    return { ok: false, errorKey: 'errorTooManyZones' };
  }

  const maxRoomDim = isMetric ? MAX_ROOM_DIM_M : MAX_ROOM_DIM_FT;
  const zoneSummaries: ZoneSummary[] = [];
  let grossAreaSqFt = 0;
  let cutoutAreaSqFt = 0;
  let perimeterFt = 0;

  for (const zone of zones) {
    if (
      !Number.isFinite(zone.length) ||
      !Number.isFinite(zone.width) ||
      zone.length <= 0 ||
      zone.width <= 0 ||
      zone.length > maxRoomDim ||
      zone.width > maxRoomDim
    ) {
      return { ok: false, errorKey: 'errorInvalidZone' };
    }
    const lengthFt = isMetric ? zone.length / METERS_PER_FOOT : zone.length;
    const widthFt = isMetric ? zone.width / METERS_PER_FOOT : zone.width;
    const areaSqFt = lengthFt * widthFt;
    const areaSqM = areaSqFt * SQM_PER_SQFT;
    const zonePerimFt = 2 * (lengthFt + widthFt);
    const zonePerimM = zonePerimFt * METERS_PER_FOOT;

    if (zone.kind === 'add') {
      grossAreaSqFt += areaSqFt;
      perimeterFt += zonePerimFt;
    } else {
      cutoutAreaSqFt += areaSqFt;
    }

    zoneSummaries.push({
      id: zone.id,
      name: zone.name,
      kind: zone.kind,
      lengthFt,
      widthFt,
      areaSqFt,
      areaSqM,
      perimeterFt: zonePerimFt,
      perimeterM: zonePerimM,
    });
  }

  const netAreaSqFt = grossAreaSqFt - cutoutAreaSqFt;
  if (netAreaSqFt <= 0) {
    return { ok: false, errorKey: 'errorNetArea' };
  }

  const maxPieceDim = isMetric ? MAX_PIECE_DIM_CM : MAX_PIECE_DIM_IN;
  if (
    !Number.isFinite(input.pieceLength) ||
    !Number.isFinite(input.pieceWidth) ||
    input.pieceLength <= 0 ||
    input.pieceWidth <= 0 ||
    input.pieceLength > maxPieceDim ||
    input.pieceWidth > maxPieceDim
  ) {
    return { ok: false, errorKey: 'errorInvalidPiece' };
  }

  const wastePct = getEffectiveWastePct(input);
  if (!isFiniteInRange(wastePct, 0, MAX_WASTE_PCT)) {
    return { ok: false, errorKey: 'errorInvalidWaste' };
  }

  const maxCoverage = isMetric ? MAX_COVERAGE_SQM : MAX_COVERAGE_SQFT;
  if (!Number.isFinite(input.boxCoverage) || input.boxCoverage <= 0 || input.boxCoverage > maxCoverage) {
    return { ok: false, errorKey: 'errorInvalidCoverage' };
  }

  const maxDepth = isMetric ? MAX_DEPTH_CM : MAX_DEPTH_IN;
  const maxJoint = isMetric ? MAX_JOINT_MM : MAX_JOINT_IN;
  const maxBagWeight = isMetric ? MAX_BAG_WEIGHT_KG : MAX_BAG_WEIGHT_LB;

  if (materialMode === 'tile') {
    if (
      !Number.isFinite(input.tileDepth) ||
      input.tileDepth <= 0 ||
      input.tileDepth > maxDepth ||
      !Number.isFinite(input.jointWidth) ||
      input.jointWidth <= 0 ||
      input.jointWidth > maxJoint ||
      !Number.isFinite(input.groutBagWeight) ||
      input.groutBagWeight <= 0 ||
      input.groutBagWeight > maxBagWeight
    ) {
      return { ok: false, errorKey: 'errorInvalidGrout' };
    }
    if (
      !Number.isFinite(input.mortarCoverage) ||
      input.mortarCoverage <= 0 ||
      input.mortarCoverage > maxCoverage
    ) {
      return { ok: false, errorKey: 'errorInvalidCoverage' };
    }
  } else {
    if (
      !Number.isFinite(input.underlaymentCoverage) ||
      input.underlaymentCoverage <= 0 ||
      input.underlaymentCoverage > maxCoverage
    ) {
      return { ok: false, errorKey: 'errorInvalidCoverage' };
    }
  }

  if (
    !isFiniteInRange(input.pricePerBox, 0, MAX_UNIT_PRICE) ||
    !isFiniteInRange(input.pricePerGroutBag, 0, MAX_UNIT_PRICE) ||
    !isFiniteInRange(input.pricePerMortarBag, 0, MAX_UNIT_PRICE) ||
    !isFiniteInRange(input.pricePerUnderlaymentRoll, 0, MAX_UNIT_PRICE) ||
    !isFiniteInRange(input.laborPerArea, 0, MAX_UNIT_PRICE)
  ) {
    return { ok: false, errorKey: 'errorInvalidPrice' };
  }

  const grossAreaSqM = grossAreaSqFt * SQM_PER_SQFT;
  const cutoutAreaSqM = cutoutAreaSqFt * SQM_PER_SQFT;
  const netAreaSqM = netAreaSqFt * SQM_PER_SQFT;
  const wasteAreaSqFt = netAreaSqFt * (wastePct / 100);
  const wasteAreaSqM = wasteAreaSqFt * SQM_PER_SQFT;
  const totalAreaSqFt = netAreaSqFt + wasteAreaSqFt;
  const totalAreaSqM = totalAreaSqFt * SQM_PER_SQFT;

  const perimeterM = perimeterFt * METERS_PER_FOOT;
  const baseboardFt = perimeterFt * BASEBOARD_WASTE_FACTOR;
  const baseboardM = baseboardFt * METERS_PER_FOOT;

  const pieceLengthIn = isMetric ? input.pieceLength / CM_PER_INCH : input.pieceLength;
  const pieceWidthIn = isMetric ? input.pieceWidth / CM_PER_INCH : input.pieceWidth;
  const pieceAreaSqFt = (pieceLengthIn * pieceWidthIn) / SQIN_PER_SQFT;
  const pieceAreaSqM = pieceAreaSqFt * SQM_PER_SQFT;

  const netPieces = Math.ceil(netAreaSqFt / pieceAreaSqFt - 1e-9);
  const totalPieces = Math.ceil(totalAreaSqFt / pieceAreaSqFt - 1e-9);

  const boxCoverageSqFt = isMetric ? input.boxCoverage / SQM_PER_SQFT : input.boxCoverage;
  const boxes = Math.ceil(totalAreaSqFt / boxCoverageSqFt - 1e-9);
  const purchasedAreaSqFt = boxes * boxCoverageSqFt;
  const purchasedAreaSqM = purchasedAreaSqFt * SQM_PER_SQFT;

  const tileDepthIn = isMetric ? input.tileDepth / CM_PER_INCH : input.tileDepth;
  const jointWidthIn = isMetric ? input.jointWidth / MM_PER_INCH : input.jointWidth;
  const jointWidthMm = isMetric ? input.jointWidth : input.jointWidth * MM_PER_INCH;

  let groutWeightLb = 0;
  let groutWeightKg = 0;
  let groutBags = 0;
  let mortarBags = 0;
  let underlaymentRolls = 0;
  const groutType = recommendGroutType(input.jointWidth, units);

  if (materialMode === 'tile') {
    groutWeightLb = calculateGroutWeightLb(
      pieceLengthIn,
      pieceWidthIn,
      jointWidthIn,
      tileDepthIn,
      totalAreaSqFt,
    );
    groutWeightKg = groutWeightLb * KG_PER_LB;
    const bagWeightLb = isMetric ? input.groutBagWeight / KG_PER_LB : input.groutBagWeight;
    groutBags = Math.ceil(groutWeightLb / bagWeightLb - 1e-9);

    const mortarCoverageSqFt = isMetric
      ? input.mortarCoverage / SQM_PER_SQFT
      : input.mortarCoverage;
    mortarBags = Math.ceil(totalAreaSqFt / mortarCoverageSqFt - 1e-9);
  } else {
    const underlaymentCoverageSqFt = isMetric
      ? input.underlaymentCoverage / SQM_PER_SQFT
      : input.underlaymentCoverage;
    underlaymentRolls = Math.ceil(totalAreaSqFt / underlaymentCoverageSqFt - 1e-9);
  }

  const materialCost = boxes * input.pricePerBox;
  const groutCost = materialMode === 'tile' ? groutBags * input.pricePerGroutBag : 0;
  const mortarCost = materialMode === 'tile' ? mortarBags * input.pricePerMortarBag : 0;
  const underlaymentCost =
    materialMode === 'plank' ? underlaymentRolls * input.pricePerUnderlaymentRoll : 0;
  const laborArea = isMetric ? netAreaSqM : netAreaSqFt;
  const laborCost = input.includeLabor ? laborArea * input.laborPerArea : 0;
  const totalCost = materialCost + groutCost + mortarCost + underlaymentCost + laborCost;

  const costPerNetSqFt = totalCost / netAreaSqFt;
  const costPerNetSqM = totalCost / netAreaSqM;

  const rawItems: Array<{ key: CostBreakdownItem['key']; amount: number }> =
    materialMode === 'tile'
      ? [
          { key: 'material', amount: materialCost },
          { key: 'grout', amount: groutCost },
          { key: 'mortar', amount: mortarCost },
          ...(input.includeLabor && laborCost > 0 ? [{ key: 'labor' as const, amount: laborCost }] : []),
        ]
      : [
          { key: 'material', amount: materialCost },
          { key: 'underlayment', amount: underlaymentCost },
          ...(input.includeLabor && laborCost > 0 ? [{ key: 'labor' as const, amount: laborCost }] : []),
        ];

  const costItems: CostBreakdownItem[] = rawItems.map((item) => ({
    key: item.key,
    amount: item.amount,
    share: totalCost > 0 ? item.amount / totalCost : 0,
  }));

  return {
    ok: true,
    data: {
      units,
      materialMode,
      pattern: input.pattern,
      wastePct,
      zones: zoneSummaries,
      grossAreaSqFt,
      grossAreaSqM,
      cutoutAreaSqFt,
      cutoutAreaSqM,
      netAreaSqFt,
      netAreaSqM,
      wasteAreaSqFt,
      wasteAreaSqM,
      totalAreaSqFt,
      totalAreaSqM,
      perimeterFt,
      perimeterM,
      baseboardFt,
      baseboardM,
      pieceAreaSqFt,
      pieceAreaSqM,
      netPieces,
      totalPieces,
      boxes,
      purchasedAreaSqFt,
      purchasedAreaSqM,
      groutWeightLb,
      groutWeightKg,
      groutBags,
      groutType,
      jointWidthIn,
      jointWidthMm,
      mortarBags,
      underlaymentRolls,
      materialCost,
      groutCost,
      mortarCost,
      underlaymentCost,
      laborCost,
      totalCost,
      costPerNetSqFt,
      costPerNetSqM,
      costItems,
    },
  };
}

/**
 * Generates pure SVG layout coordinates for the scaled top-down room & tile preview.
 */
export function buildLayoutPreview(
  zones: ZoneSummary[],
  pieceLengthIn: number,
  pieceWidthIn: number,
  pattern: PatternId,
  viewWidth = 600,
  viewHeight = 360,
): LayoutPreview {
  const addList = zones.filter((z) => z.kind === 'add');
  const cutList = zones.filter((z) => z.kind === 'cutout');

  const padX = 48;
  const padY = 44;
  const gapFt = 1.5;

  if (addList.length === 0) {
    return {
      viewWidth,
      viewHeight,
      addZones: [],
      cutoutZones: [],
      scalePxPerFt: 1,
      isSimplified: false,
    };
  }

  const totalWidthFt =
    addList.reduce((acc, z) => acc + z.lengthFt, 0) + gapFt * Math.max(0, addList.length - 1);
  const maxHeightFt = Math.max(...addList.map((z) => z.widthFt));

  const availW = Math.max(40, viewWidth - padX * 2);
  const availH = Math.max(40, viewHeight - padY * 2);
  const scalePxPerFt = Math.min(availW / totalWidthFt, availH / maxHeightFt);

  const drawnW = totalWidthFt * scalePxPerFt;
  const drawnH = maxHeightFt * scalePxPerFt;
  const startX = (viewWidth - drawnW) / 2;
  const startY = (viewHeight - drawnH) / 2;

  const baseTileW = Math.max(0.15, pieceLengthIn / INCHES_PER_FOOT);
  const baseTileH = Math.max(0.15, pieceWidthIn / INCHES_PER_FOOT);
  const MAX_TILES_PER_ZONE = 420;

  let cursorX = startX;
  let isSimplified = false;
  const addZones: LayoutPreviewZone[] = [];

  for (const zone of addList) {
    const zW = zone.lengthFt * scalePxPerFt;
    const zH = zone.widthFt * scalePxPerFt;
    const zX = cursorX;
    const zY = startY + (drawnH - zH) / 2;
    cursorX += zW + gapFt * scalePxPerFt;

    const isDiagonal = pattern === 'diagonal';
    const rotatedDeg = isDiagonal ? 45 : 0;

    // Expand grid bounds for rotated 45° tiling so corners are completely covered
    const coverSpan = isDiagonal ? Math.hypot(zW, zH) : 0;
    const originX = isDiagonal ? zX + zW / 2 - coverSpan / 2 : zX;
    const originY = isDiagonal ? zY + zH / 2 - coverSpan / 2 : zY;
    const spanW = isDiagonal ? coverSpan : zW;
    const spanH = isDiagonal ? coverSpan : zH;

    let stepW = baseTileW * scalePxPerFt;
    let stepH = baseTileH * scalePxPerFt;

    let cols = Math.ceil(spanW / stepW) + 2;
    let rows = Math.ceil(spanH / stepH) + 1;
    let clippedCount = false;

    if (cols * rows > MAX_TILES_PER_ZONE) {
      const ratio = Math.sqrt((cols * rows) / MAX_TILES_PER_ZONE);
      stepW *= ratio;
      stepH *= ratio;
      cols = Math.ceil(spanW / stepW) + 2;
      rows = Math.ceil(spanH / stepH) + 1;
      clippedCount = true;
      isSimplified = true;
    }

    const tiles: LayoutTileRect[] = [];
    for (let r = 0; r < rows; r++) {
      let rowOffset = 0;
      if (pattern === 'runningBond' || pattern === 'diagonal') {
        rowOffset = r % 2 === 1 ? -stepW / 2 : 0;
      } else if (pattern === 'offsetThird') {
        rowOffset = -((r % 3) * (stepW / 3));
      }
      const ty = originY + r * stepH;
      for (let c = -1; c < cols; c++) {
        const tx = originX + c * stepW + rowOffset;
        if (tx + stepW < originX || tx > originX + spanW) continue;
        if (ty + stepH < originY || ty > originY + spanH) continue;
        tiles.push({ x: tx, y: ty, width: stepW, height: stepH });
      }
    }

    addZones.push({
      id: zone.id,
      name: zone.name,
      kind: 'add',
      x: zX,
      y: zY,
      width: zW,
      height: zH,
      lengthFt: zone.lengthFt,
      widthFt: zone.widthFt,
      areaSqFt: zone.areaSqFt,
      rotatedDeg,
      tiles,
      clippedCount,
      centerX: zX + zW / 2,
      centerY: zY + zH / 2,
    });
  }

  // Position cutout zones cleanly inside the largest add zone (stacked neatly if multiple)
  const cutoutZones: LayoutZoneBox[] = [];
  if (cutList.length > 0 && addZones.length > 0) {
    const primary = [...addZones].sort((a, b) => b.areaSqFt - a.areaSqFt)[0];
    const totalCutH = cutList.reduce(
      (sum, c) => sum + Math.min(primary.height * 0.78, c.widthFt * scalePxPerFt),
      0,
    );
    let cutCursorY = primary.y + Math.max(8, (primary.height - totalCutH) / 2);

    for (const cut of cutList) {
      const cW = Math.min(primary.width * 0.82, cut.lengthFt * scalePxPerFt);
      const cH = Math.min(primary.height * 0.72, cut.widthFt * scalePxPerFt);
      const cX = primary.x + (primary.width - cW) / 2;
      const cY = Math.min(primary.y + primary.height - cH - 6, Math.max(primary.y + 6, cutCursorY));
      cutCursorY += cH + 8;
      cutoutZones.push({
        id: cut.id,
        name: cut.name,
        kind: 'cutout',
        x: cX,
        y: cY,
        width: cW,
        height: cH,
        lengthFt: cut.lengthFt,
        widthFt: cut.widthFt,
        areaSqFt: cut.areaSqFt,
      });
    }
  }

  return {
    viewWidth,
    viewHeight,
    addZones,
    cutoutZones,
    scalePxPerFt,
    isSimplified,
  };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats an RFC 4180 CSV cell.
 */
export function sanitizeCsvCell(value: string | number): string {
  const raw = String(value);
  const needsPrefix =
    typeof value === 'string' && /^[=+\-@\t\r]/.test(raw);
  const safe = needsPrefix ? "'" + raw : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export type ShoppingExportRow = {
  item: string;
  quantity: string;
  notes: string;
  cost: string;
};

export function buildShoppingCsv(
  headers: [string, string, string, string],
  rows: ShoppingExportRow[],
): string {
  const lines = [
    headers.map((h) => sanitizeCsvCell(h)).join(','),
    ...rows.map((r) =>
      [r.item, r.quantity, r.notes, r.cost].map((v) => sanitizeCsvCell(v)).join(','),
    ),
  ];
  return lines.join('\r\n');
}

export function buildShoppingListText(
  title: string,
  metaLines: string[],
  rows: ShoppingExportRow[],
  totalLine: string,
): string {
  const itemLines = rows.map(
    (r) => `- ${r.item}: ${r.quantity}${r.notes ? ` (${r.notes})` : ''}${r.cost ? ` — ${r.cost}` : ''}`,
  );
  return [title, ...metaLines, '', ...itemLines, '', totalLine].join('\n');
}
