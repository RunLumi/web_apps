export type RoomId = 'living' | 'bedroom' | 'kitchen' | 'office' | 'garage';

export type PresetId = 'studio' | '1br' | '2br' | '3br' | '4br';

export type PackingStyle = 'minimalist' | 'average' | 'collector';

export type AccessCondition = 'ground' | 'elevator' | 'stairs1' | 'stairs2' | 'longCarry';

export type VolumeUnit = 'ft3' | 'm3';

export type BoxType = 'small' | 'medium' | 'large' | 'wardrobe' | 'dish';

export type TruckFitStatus = 'too-small' | 'tight' | 'ideal' | 'extra-room';

export type CatalogItem = {
  id: string;
  room: RoomId;
  volumeFt3: number;
  blankets: number;
  labelKey: string;
};

export type CustomItem = {
  id: string;
  name: string;
  room: RoomId;
  qty: number;
  volumeFt3: number;
};

export type TruckSpec = {
  id: string;
  capacityFt3: number;
  lengthFt: number;
  labelKey: string;
};

export type TruckComparison = TruckSpec & {
  utilizationPct: number;
  status: TruckFitStatus;
  remainingFt3: number;
  isMinimumFit: boolean;
  isRecommended: boolean;
};

export type BoxEstimate = {
  counts: Record<BoxType, number>;
  volumesFt3: Record<BoxType, number>;
  totalBoxes: number;
  totalBoxVolumeFt3: number;
  tapeRolls: number;
  movingBlankets: number;
  bubbleWrapRolls: number;
};

export type CarryTimeBreakdown = {
  loadHours: number;
  unloadHours: number;
  totalHours: number;
};

export type CarryTimeEstimate = {
  twoMovers: CarryTimeBreakdown;
  threeMovers: CarryTimeBreakdown;
  hoursSavedWithThree: number;
};

export type RoomSummary = {
  room: RoomId;
  itemCount: number;
  volumeFt3: number;
  sharePct: number;
};

export type MovingInput = {
  preset: PresetId;
  packingStyle: PackingStyle;
  bufferPct: number;
  originAccess: AccessCondition;
  destinationAccess: AccessCondition;
  unit: VolumeUnit;
  quantities: Record<string, number>;
  customItems: CustomItem[];
};

export type MovingResult = {
  furnitureVolumeFt3: number;
  totalFurnitureCount: number;
  boxes: BoxEstimate;
  rawSubtotalFt3: number;
  bufferVolumeFt3: number;
  effectiveVolumeFt3: number;
  rooms: RoomSummary[];
  trucks: TruckComparison[];
  minimumFitTruck: TruckComparison | null;
  recommendedTruck: TruckComparison | null;
  overflowFt3: number;
  carryTime: CarryTimeEstimate;
};

export type CustomItemValidationError =
  | 'errCustomNameRequired'
  | 'errCustomQtyRange'
  | 'errCustomVolumeRange'
  | 'errCustomLimitReached';

export const M3_PER_FT3 = 0.028316846592;
export const FT3_PER_M3 = 1 / M3_PER_FT3;

export const BOUNDS = {
  minItemQty: 0,
  maxItemQty: 99,
  minCustomQty: 1,
  maxCustomQty: 99,
  minCustomVolumeFt3: 0.1,
  maxCustomVolumeFt3: 500,
  maxCustomItems: 40,
  maxCustomNameLen: 60,
  minBufferPct: 0,
  maxBufferPct: 25,
  defaultBufferPct: 10,
} as const;

export const ROOM_ORDER: readonly RoomId[] = [
  'living',
  'bedroom',
  'kitchen',
  'office',
  'garage',
];

export const PRESET_ORDER: readonly PresetId[] = ['studio', '1br', '2br', '3br', '4br'];

export const PACKING_STYLES: readonly PackingStyle[] = ['minimalist', 'average', 'collector'];

export const ACCESS_ORDER: readonly AccessCondition[] = [
  'ground',
  'elevator',
  'stairs1',
  'stairs2',
  'longCarry',
];

export const BOX_ORDER: readonly BoxType[] = ['small', 'medium', 'large', 'wardrobe', 'dish'];

export const BOX_VOLUMES_FT3: Record<BoxType, number> = {
  small: 1.5,
  medium: 3.0,
  large: 4.5,
  wardrobe: 12.0,
  dish: 5.25,
};

export const PACKING_STYLE_MULTIPLIERS: Record<PackingStyle, number> = {
  minimalist: 0.75,
  average: 1.0,
  collector: 1.35,
};

export const BASE_BOXES_BY_PRESET: Record<PresetId, Record<BoxType, number>> = {
  studio: { small: 8, medium: 6, large: 3, wardrobe: 1, dish: 1 },
  '1br': { small: 12, medium: 10, large: 5, wardrobe: 2, dish: 2 },
  '2br': { small: 18, medium: 14, large: 8, wardrobe: 3, dish: 3 },
  '3br': { small: 26, medium: 20, large: 11, wardrobe: 4, dish: 4 },
  '4br': { small: 34, medium: 26, large: 14, wardrobe: 5, dish: 5 },
};

export const ACCESS_MULTIPLIERS: Record<AccessCondition, number> = {
  ground: 1.0,
  elevator: 1.25,
  stairs1: 1.35,
  stairs2: 1.65,
  longCarry: 1.2,
};

export const TRUCK_SIZES: readonly TruckSpec[] = [
  { id: 'cargo-van', capacityFt3: 240, lengthFt: 9, labelKey: 'truckCargoVan' },
  { id: '10ft', capacityFt3: 400, lengthFt: 10, labelKey: 'truck10ft' },
  { id: '12ft', capacityFt3: 475, lengthFt: 12, labelKey: 'truck12ft' },
  { id: '15ft', capacityFt3: 760, lengthFt: 15, labelKey: 'truck15ft' },
  { id: '17ft', capacityFt3: 865, lengthFt: 17, labelKey: 'truck17ft' },
  { id: '20ft', capacityFt3: 1015, lengthFt: 20, labelKey: 'truck20ft' },
  { id: '26ft', capacityFt3: 1680, lengthFt: 26, labelKey: 'truck26ft' },
];

export const CATALOG_ITEMS: readonly CatalogItem[] = [
  // Living room
  { id: 'sofa-3', room: 'living', volumeFt3: 50, blankets: 2, labelKey: 'itemSofa3' },
  { id: 'loveseat', room: 'living', volumeFt3: 25, blankets: 1, labelKey: 'itemLoveseat' },
  { id: 'coffee-table', room: 'living', volumeFt3: 10, blankets: 1, labelKey: 'itemCoffeeTable' },
  { id: 'tv-stand', room: 'living', volumeFt3: 15, blankets: 1, labelKey: 'itemTvStand' },
  { id: 'tv-flat', room: 'living', volumeFt3: 6, blankets: 1, labelKey: 'itemTvFlat' },
  { id: 'bookshelf', room: 'living', volumeFt3: 18, blankets: 1, labelKey: 'itemBookshelf' },
  { id: 'floor-lamp', room: 'living', volumeFt3: 4, blankets: 0, labelKey: 'itemFloorLamp' },
  { id: 'rug-large', room: 'living', volumeFt3: 6, blankets: 0, labelKey: 'itemRugLarge' },

  // Bedroom
  { id: 'bed-queen', room: 'bedroom', volumeFt3: 60, blankets: 2, labelKey: 'itemBedQueen' },
  { id: 'bed-twin', room: 'bedroom', volumeFt3: 40, blankets: 1, labelKey: 'itemBedTwin' },
  { id: 'dresser', room: 'bedroom', volumeFt3: 30, blankets: 2, labelKey: 'itemDresser' },
  { id: 'nightstand', room: 'bedroom', volumeFt3: 6, blankets: 1, labelKey: 'itemNightstand' },
  { id: 'wardrobe-armoire', room: 'bedroom', volumeFt3: 38, blankets: 2, labelKey: 'itemArmoire' },
  { id: 'mirror-tall', room: 'bedroom', volumeFt3: 4, blankets: 1, labelKey: 'itemMirrorTall' },

  // Kitchen & Dining
  { id: 'dining-table', room: 'kitchen', volumeFt3: 35, blankets: 2, labelKey: 'itemDiningTable' },
  { id: 'dining-chair', room: 'kitchen', volumeFt3: 6, blankets: 0, labelKey: 'itemDiningChair' },
  { id: 'fridge', room: 'kitchen', volumeFt3: 45, blankets: 2, labelKey: 'itemFridge' },
  { id: 'microwave-rack', room: 'kitchen', volumeFt3: 12, blankets: 1, labelKey: 'itemMicrowaveRack' },
  { id: 'bar-stool', room: 'kitchen', volumeFt3: 5, blankets: 0, labelKey: 'itemBarStool' },
  { id: 'washer-dryer', room: 'kitchen', volumeFt3: 25, blankets: 1, labelKey: 'itemWasherDryer' },

  // Home Office
  { id: 'desk', room: 'office', volumeFt3: 28, blankets: 1, labelKey: 'itemDesk' },
  { id: 'office-chair', room: 'office', volumeFt3: 12, blankets: 0, labelKey: 'itemOfficeChair' },
  { id: 'filing-cabinet', room: 'office', volumeFt3: 10, blankets: 1, labelKey: 'itemFilingCabinet' },
  { id: 'monitor-pc', room: 'office', volumeFt3: 4, blankets: 0, labelKey: 'itemMonitorPc' },
  { id: 'printer', room: 'office', volumeFt3: 5, blankets: 0, labelKey: 'itemPrinter' },

  // Garage / Storage
  { id: 'bike', room: 'garage', volumeFt3: 12, blankets: 0, labelKey: 'itemBike' },
  { id: 'storage-tote', room: 'garage', volumeFt3: 4, blankets: 0, labelKey: 'itemStorageTote' },
  { id: 'shelving-rack', room: 'garage', volumeFt3: 15, blankets: 0, labelKey: 'itemShelvingRack' },
  { id: 'lawn-mower', room: 'garage', volumeFt3: 16, blankets: 0, labelKey: 'itemLawnMower' },
  { id: 'toolbox', room: 'garage', volumeFt3: 10, blankets: 0, labelKey: 'itemToolbox' },
  { id: 'suitcase', room: 'garage', volumeFt3: 5, blankets: 0, labelKey: 'itemSuitcase' },
];

export const PRESET_QUANTITIES: Record<PresetId, Record<string, number>> = {
  studio: {
    loveseat: 1,
    'coffee-table': 1,
    'tv-stand': 1,
    'tv-flat': 1,
    'floor-lamp': 1,
    'bed-twin': 1,
    dresser: 1,
    nightstand: 1,
    'bar-stool': 2,
    desk: 1,
    'office-chair': 1,
    suitcase: 2,
  },
  '1br': {
    'sofa-3': 1,
    'coffee-table': 1,
    'tv-stand': 1,
    'tv-flat': 1,
    bookshelf: 1,
    'floor-lamp': 1,
    'rug-large': 1,
    'bed-queen': 1,
    dresser: 1,
    nightstand: 2,
    'mirror-tall': 1,
    'dining-table': 1,
    'dining-chair': 4,
    desk: 1,
    'office-chair': 1,
    'monitor-pc': 1,
    'storage-tote': 2,
    suitcase: 2,
  },
  '2br': {
    'sofa-3': 1,
    loveseat: 1,
    'coffee-table': 1,
    'tv-stand': 1,
    'tv-flat': 1,
    bookshelf: 1,
    'floor-lamp': 2,
    'rug-large': 1,
    'bed-queen': 1,
    'bed-twin': 1,
    dresser: 2,
    nightstand: 3,
    'mirror-tall': 1,
    'dining-table': 1,
    'dining-chair': 4,
    'microwave-rack': 1,
    desk: 1,
    'office-chair': 1,
    'filing-cabinet': 1,
    'monitor-pc': 2,
    bike: 1,
    'storage-tote': 4,
    suitcase: 2,
  },
  '3br': {
    'sofa-3': 1,
    loveseat: 2,
    'coffee-table': 1,
    'tv-stand': 1,
    'tv-flat': 2,
    bookshelf: 2,
    'floor-lamp': 2,
    'rug-large': 2,
    'bed-queen': 2,
    'bed-twin': 1,
    dresser: 3,
    nightstand: 4,
    'wardrobe-armoire': 1,
    'mirror-tall': 2,
    'dining-table': 1,
    'dining-chair': 6,
    fridge: 1,
    'microwave-rack': 1,
    'bar-stool': 2,
    'washer-dryer': 2,
    desk: 1,
    'office-chair': 1,
    'filing-cabinet': 1,
    'monitor-pc': 2,
    printer: 1,
    bike: 2,
    'storage-tote': 6,
    'shelving-rack': 1,
    'lawn-mower': 1,
    toolbox: 1,
    suitcase: 4,
  },
  '4br': {
    'sofa-3': 2,
    loveseat: 2,
    'coffee-table': 2,
    'tv-stand': 2,
    'tv-flat': 3,
    bookshelf: 3,
    'floor-lamp': 3,
    'rug-large': 2,
    'bed-queen': 2,
    'bed-twin': 2,
    dresser: 4,
    nightstand: 6,
    'wardrobe-armoire': 1,
    'mirror-tall': 2,
    'dining-table': 1,
    'dining-chair': 8,
    fridge: 1,
    'microwave-rack': 1,
    'bar-stool': 4,
    'washer-dryer': 2,
    desk: 2,
    'office-chair': 2,
    'filing-cabinet': 2,
    'monitor-pc': 2,
    printer: 1,
    bike: 3,
    'storage-tote': 8,
    'shelving-rack': 2,
    'lawn-mower': 1,
    toolbox: 1,
    suitcase: 4,
  },
};

export function createPresetQuantities(preset: PresetId): Record<string, number> {
  const source = PRESET_QUANTITIES[preset];
  const result: Record<string, number> = {};
  for (const item of CATALOG_ITEMS) {
    result[item.id] = source[item.id] ?? 0;
  }
  return result;
}

export function createDefaultInput(): MovingInput {
  return {
    preset: '2br',
    packingStyle: 'average',
    bufferPct: BOUNDS.defaultBufferPct,
    originAccess: 'stairs1',
    destinationAccess: 'ground',
    unit: 'ft3',
    quantities: createPresetQuantities('2br'),
    customItems: [],
  };
}

export function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function clampBuffer(value: number): number {
  if (!Number.isFinite(value)) return BOUNDS.defaultBufferPct;
  return Math.max(BOUNDS.minBufferPct, Math.min(BOUNDS.maxBufferPct, Math.round(value)));
}

export function ft3ToM3(ft3: number): number {
  return ft3 * M3_PER_FT3;
}

export function m3ToFt3(m3: number): number {
  return m3 * FT3_PER_M3;
}

export function convertVolume(ft3: number, unit: VolumeUnit): number {
  return unit === 'm3' ? ft3ToM3(ft3) : ft3;
}

export function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function validateCustomItem(
  name: string,
  qty: number,
  volumeDisplay: number,
  unit: VolumeUnit,
  existingCount: number,
): CustomItemValidationError[] {
  const errors: CustomItemValidationError[] = [];
  if (existingCount >= BOUNDS.maxCustomItems) {
    errors.push('errCustomLimitReached');
  }
  if (!name.trim()) {
    errors.push('errCustomNameRequired');
  }
  if (!Number.isInteger(qty) || qty < BOUNDS.minCustomQty || qty > BOUNDS.maxCustomQty) {
    errors.push('errCustomQtyRange');
  }
  const volumeFt3 = unit === 'm3' ? m3ToFt3(volumeDisplay) : volumeDisplay;
  if (
    !Number.isFinite(volumeFt3) ||
    volumeFt3 < BOUNDS.minCustomVolumeFt3 ||
    volumeFt3 > BOUNDS.maxCustomVolumeFt3
  ) {
    errors.push('errCustomVolumeRange');
  }
  return errors;
}

export function getTruckFitStatus(utilizationPct: number): TruckFitStatus {
  if (utilizationPct > 100) return 'too-small';
  if (utilizationPct > 88) return 'tight';
  if (utilizationPct >= 60) return 'ideal';
  return 'extra-room';
}

export function calculateEstimate(input: MovingInput): MovingResult {
  const safeBufferPct = clampBuffer(input.bufferPct);
  const styleMult = PACKING_STYLE_MULTIPLIERS[input.packingStyle];

  const roomTotals: Record<RoomId, { count: number; volume: number }> = {
    living: { count: 0, volume: 0 },
    bedroom: { count: 0, volume: 0 },
    kitchen: { count: 0, volume: 0 },
    office: { count: 0, volume: 0 },
    garage: { count: 0, volume: 0 },
  };

  let furnitureVolumeFt3 = 0;
  let totalFurnitureCount = 0;
  let catalogBlankets = 0;

  for (const item of CATALOG_ITEMS) {
    const qty = clampInt(input.quantities[item.id] ?? 0, BOUNDS.minItemQty, BOUNDS.maxItemQty);
    if (qty <= 0) continue;
    const itemVol = qty * item.volumeFt3;
    roomTotals[item.room].count += qty;
    roomTotals[item.room].volume += itemVol;
    furnitureVolumeFt3 += itemVol;
    totalFurnitureCount += qty;
    catalogBlankets += qty * item.blankets;
  }

  let customItemUnits = 0;
  for (const custom of input.customItems) {
    const qty = clampInt(custom.qty, BOUNDS.minCustomQty, BOUNDS.maxCustomQty);
    const vol = Number.isFinite(custom.volumeFt3)
      ? Math.max(BOUNDS.minCustomVolumeFt3, Math.min(BOUNDS.maxCustomVolumeFt3, custom.volumeFt3))
      : BOUNDS.minCustomVolumeFt3;
    const totalVol = qty * vol;
    roomTotals[custom.room].count += qty;
    roomTotals[custom.room].volume += totalVol;
    furnitureVolumeFt3 += totalVol;
    totalFurnitureCount += qty;
    customItemUnits += qty;
  }

  const baseBoxes = BASE_BOXES_BY_PRESET[input.preset];
  const counts: Record<BoxType, number> = {
    small: Math.round(baseBoxes.small * styleMult),
    medium: Math.round(baseBoxes.medium * styleMult),
    large: Math.round(baseBoxes.large * styleMult),
    wardrobe: Math.round(baseBoxes.wardrobe * styleMult),
    dish: Math.round(baseBoxes.dish * styleMult),
  };

  const volumesFt3: Record<BoxType, number> = {
    small: roundTo(counts.small * BOX_VOLUMES_FT3.small, 2),
    medium: roundTo(counts.medium * BOX_VOLUMES_FT3.medium, 2),
    large: roundTo(counts.large * BOX_VOLUMES_FT3.large, 2),
    wardrobe: roundTo(counts.wardrobe * BOX_VOLUMES_FT3.wardrobe, 2),
    dish: roundTo(counts.dish * BOX_VOLUMES_FT3.dish, 2),
  };

  const boxCountsList: number[] = BOX_ORDER.map((type) => counts[type]);
  const totalBoxes = boxCountsList.reduce((acc, n) => acc + n, 0);

  const boxVolumesList: number[] = BOX_ORDER.map((type) => volumesFt3[type]);
  const totalBoxVolumeFt3 = roundTo(
    boxVolumesList.reduce((acc, n) => acc + n, 0),
    2,
  );

  const tapeRolls = totalBoxes > 0 ? Math.max(1, Math.ceil(totalBoxes / 10)) : 0;
  const bubbleWrapRolls =
    totalBoxes > 0 ? Math.ceil(counts.dish * 0.75 + totalBoxes * 0.05) : 0;
  const movingBlankets = catalogBlankets + Math.ceil(customItemUnits * 0.5);

  const rawSubtotalFt3 = roundTo(furnitureVolumeFt3 + totalBoxVolumeFt3, 2);
  const bufferVolumeFt3 = roundTo(rawSubtotalFt3 * (safeBufferPct / 100), 3);
  const effectiveVolumeFt3 = roundTo(rawSubtotalFt3 + bufferVolumeFt3, 3);

  const rooms: RoomSummary[] = ROOM_ORDER.map((room) => {
    const vol = roundTo(roomTotals[room].volume, 2);
    const sharePct =
      furnitureVolumeFt3 > 0 ? roundTo((vol / furnitureVolumeFt3) * 100, 1) : 0;
    return {
      room,
      itemCount: roomTotals[room].count,
      volumeFt3: vol,
      sharePct,
    };
  });

  const preliminaryTrucks: TruckComparison[] = TRUCK_SIZES.map((spec) => {
    const rawUtil = spec.capacityFt3 > 0 ? (effectiveVolumeFt3 / spec.capacityFt3) * 100 : 0;
    const utilizationPct = roundTo(rawUtil, 1);
    const status = getTruckFitStatus(utilizationPct);
    const remainingFt3 = roundTo(spec.capacityFt3 - effectiveVolumeFt3, 2);
    return {
      ...spec,
      utilizationPct,
      status,
      remainingFt3,
      isMinimumFit: false,
      isRecommended: false,
    };
  });

  const fittingTrucks: TruckComparison[] = preliminaryTrucks.filter(
    (truck) => truck.utilizationPct <= 100,
  );
  const minFitId = fittingTrucks.length > 0 ? fittingTrucks[0].id : null;

  // Prefer the smallest truck with comfortable fit (<= 88%); fall back to smallest fitting truck.
  const comfortableTrucks: TruckComparison[] = fittingTrucks.filter(
    (truck) => truck.utilizationPct <= 88,
  );
  const recommendedId =
    comfortableTrucks.length > 0
      ? comfortableTrucks[0].id
      : minFitId;

  const trucks: TruckComparison[] = preliminaryTrucks.map((truck) => ({
    ...truck,
    isMinimumFit: truck.id === minFitId,
    isRecommended: truck.id === recommendedId,
  }));

  const minimumFitTruck = trucks.find((truck) => truck.isMinimumFit) ?? null;
  const recommendedTruck = trucks.find((truck) => truck.isRecommended) ?? null;
  const largestCapacity = TRUCK_SIZES[TRUCK_SIZES.length - 1].capacityFt3;
  const overflowFt3 =
    effectiveVolumeFt3 > largestCapacity ? roundTo(effectiveVolumeFt3 - largestCapacity, 2) : 0;

  const originMult = ACCESS_MULTIPLIERS[input.originAccess];
  const destMult = ACCESS_MULTIPLIERS[input.destinationAccess];
  const baseLoad2 = effectiveVolumeFt3 > 0 ? (effectiveVolumeFt3 / 260) * originMult : 0;
  const baseUnload2 = effectiveVolumeFt3 > 0 ? (effectiveVolumeFt3 / 300) * destMult : 0;

  const twoLoad = effectiveVolumeFt3 > 0 ? roundTo(0.25 + baseLoad2, 2) : 0;
  const twoUnload = effectiveVolumeFt3 > 0 ? roundTo(0.25 + baseUnload2, 2) : 0;
  const threeLoad = effectiveVolumeFt3 > 0 ? roundTo(0.2 + baseLoad2 / 1.38, 2) : 0;
  const threeUnload = effectiveVolumeFt3 > 0 ? roundTo(0.2 + baseUnload2 / 1.38, 2) : 0;

  const twoTotal = roundTo(twoLoad + twoUnload, 2);
  const threeTotal = roundTo(threeLoad + threeUnload, 2);

  return {
    furnitureVolumeFt3: roundTo(furnitureVolumeFt3, 2),
    totalFurnitureCount,
    boxes: {
      counts,
      volumesFt3,
      totalBoxes,
      totalBoxVolumeFt3,
      tapeRolls,
      movingBlankets,
      bubbleWrapRolls,
    },
    rawSubtotalFt3,
    bufferVolumeFt3,
    effectiveVolumeFt3,
    rooms,
    trucks,
    minimumFitTruck,
    recommendedTruck,
    overflowFt3,
    carryTime: {
      twoMovers: { loadHours: twoLoad, unloadHours: twoUnload, totalHours: twoTotal },
      threeMovers: { loadHours: threeLoad, unloadHours: threeUnload, totalHours: threeTotal },
      hoursSavedWithThree: roundTo(Math.max(0, twoTotal - threeTotal), 2),
    },
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export type ExportLabels = {
  presetLabel: string;
  packingStyleLabel: string;
  originAccessLabel: string;
  destAccessLabel: string;
  unitLabel: string;
  roomLabels: Record<RoomId, string>;
  itemLabels: Record<string, string>;
  boxLabels: Record<BoxType, string>;
  truckLabels: Record<string, string>;
  statusLabels: Record<TruckFitStatus, string>;
  checklistTitle: string;
  recommendedTruckHeading: string;
  volumeSummaryHeading: string;
  boxesHeading: string;
  suppliesHeading: string;
  tapeLabel: string;
  blanketsLabel: string;
  bubbleWrapLabel: string;
  carryTimeHeading: string;
  twoMoversLabel: string;
  threeMoversLabel: string;
  truckComparisonHeading: string;
  inventoryHeading: string;
  multipleTripsLabel: string;
  loadLabel: string;
  unloadLabel: string;
  totalLabel: string;
  hoursUnit: string;
  rollsUnit: string;
  furnitureLabel: string;
  boxesVolLabel: string;
  bufferLabel: string;
  effectiveLabel: string;
  csvColSection: string;
  csvColCategory: string;
  csvColItem: string;
  csvColQty: string;
  csvColUnitVol: string;
  csvColTotalVol: string;
  csvColNotes: string;
  csvSecSummary: string;
  csvSecInventory: string;
  csvSecBoxes: string;
  csvSecSupplies: string;
  csvSecTrucks: string;
  dayOfTasks: string[];
};

function fmtExportVol(ft3: number, unit: VolumeUnit): string {
  const val = convertVolume(ft3, unit);
  return `${roundTo(val, unit === 'm3' ? 2 : 1)} ${unit === 'm3' ? 'm³' : 'ft³'}`;
}

export function buildChecklistText(
  input: MovingInput,
  result: MovingResult,
  labels: ExportLabels,
): string {
  const lines: string[] = [];
  lines.push(labels.checklistTitle);
  lines.push('='.repeat(Math.min(48, Math.max(20, labels.checklistTitle.length))));
  lines.push(`${labels.presetLabel} | ${labels.packingStyleLabel}`);
  lines.push('');

  lines.push(labels.recommendedTruckHeading);
  if (result.recommendedTruck) {
    const rec = result.recommendedTruck;
    lines.push(
      `- ${labels.truckLabels[rec.id]} (${fmtExportVol(rec.capacityFt3, input.unit)}) — ${rec.utilizationPct}% [${labels.statusLabels[rec.status]}]`,
    );
  } else {
    lines.push(`- ${labels.multipleTripsLabel} (+${fmtExportVol(result.overflowFt3, input.unit)})`);
  }
  lines.push('');

  lines.push(labels.volumeSummaryHeading);
  lines.push(`- ${labels.furnitureLabel}: ${fmtExportVol(result.furnitureVolumeFt3, input.unit)}`);
  lines.push(`- ${labels.boxesVolLabel}: ${fmtExportVol(result.boxes.totalBoxVolumeFt3, input.unit)}`);
  lines.push(
    `- ${labels.bufferLabel} (${input.bufferPct}%): ${fmtExportVol(result.bufferVolumeFt3, input.unit)}`,
  );
  lines.push(`- ${labels.effectiveLabel}: ${fmtExportVol(result.effectiveVolumeFt3, input.unit)}`);
  lines.push('');

  lines.push(labels.boxesHeading);
  for (const boxType of BOX_ORDER) {
    lines.push(`- [ ] ${labels.boxLabels[boxType]}: ${result.boxes.counts[boxType]}`);
  }
  lines.push('');

  lines.push(labels.suppliesHeading);
  lines.push(`- [ ] ${labels.tapeLabel}: ${result.boxes.tapeRolls} ${labels.rollsUnit}`);
  lines.push(`- [ ] ${labels.blanketsLabel}: ${result.boxes.movingBlankets}`);
  lines.push(`- [ ] ${labels.bubbleWrapLabel}: ${result.boxes.bubbleWrapRolls} ${labels.rollsUnit}`);
  lines.push('');

  lines.push(labels.carryTimeHeading);
  lines.push(`${labels.originAccessLabel} → ${labels.destAccessLabel}`);
  lines.push(
    `- ${labels.twoMoversLabel}: ${result.carryTime.twoMovers.totalHours} ${labels.hoursUnit} (${labels.loadLabel} ${result.carryTime.twoMovers.loadHours} / ${labels.unloadLabel} ${result.carryTime.twoMovers.unloadHours})`,
  );
  lines.push(
    `- ${labels.threeMoversLabel}: ${result.carryTime.threeMovers.totalHours} ${labels.hoursUnit} (${labels.loadLabel} ${result.carryTime.threeMovers.loadHours} / ${labels.unloadLabel} ${result.carryTime.threeMovers.unloadHours})`,
  );
  lines.push('');

  lines.push(labels.inventoryHeading);
  for (const room of ROOM_ORDER) {
    const roomItems: string[] = [];
    for (const item of CATALOG_ITEMS) {
      if (item.room !== room) continue;
      const qty = clampInt(input.quantities[item.id] ?? 0, BOUNDS.minItemQty, BOUNDS.maxItemQty);
      if (qty > 0) {
        roomItems.push(
          `  - [ ] ${labels.itemLabels[item.id]} ×${qty} (${fmtExportVol(qty * item.volumeFt3, input.unit)})`,
        );
      }
    }
    for (const custom of input.customItems) {
      if (custom.room !== room) continue;
      roomItems.push(
        `  - [ ] ${custom.name} ×${custom.qty} (${fmtExportVol(custom.qty * custom.volumeFt3, input.unit)})`,
      );
    }
    if (roomItems.length > 0) {
      lines.push(`${labels.roomLabels[room]}:`);
      lines.push(...roomItems);
    }
  }
  lines.push('');

  for (const task of labels.dayOfTasks) {
    lines.push(`- [ ] ${task}`);
  }

  return lines.join('\n');
}

export function buildCsvReport(
  input: MovingInput,
  result: MovingResult,
  labels: ExportLabels,
): string {
  const rows: string[][] = [
    [
      labels.csvColSection,
      labels.csvColCategory,
      labels.csvColItem,
      labels.csvColQty,
      `${labels.csvColUnitVol} (${labels.unitLabel})`,
      `${labels.csvColTotalVol} (${labels.unitLabel})`,
      labels.csvColNotes,
    ],
  ];

  const volNum = (ft3: number) => String(roundTo(convertVolume(ft3, input.unit), input.unit === 'm3' ? 2 : 1));

  rows.push([
    labels.csvSecSummary,
    labels.presetLabel,
    labels.furnitureLabel,
    String(result.totalFurnitureCount),
    '',
    volNum(result.furnitureVolumeFt3),
    labels.packingStyleLabel,
  ]);
  rows.push([
    labels.csvSecSummary,
    labels.presetLabel,
    labels.boxesVolLabel,
    String(result.boxes.totalBoxes),
    '',
    volNum(result.boxes.totalBoxVolumeFt3),
    '',
  ]);
  rows.push([
    labels.csvSecSummary,
    labels.presetLabel,
    `${labels.bufferLabel} (${input.bufferPct}%)`,
    '',
    '',
    volNum(result.bufferVolumeFt3),
    '',
  ]);
  rows.push([
    labels.csvSecSummary,
    labels.presetLabel,
    labels.effectiveLabel,
    '',
    '',
    volNum(result.effectiveVolumeFt3),
    result.recommendedTruck ? labels.truckLabels[result.recommendedTruck.id] : labels.multipleTripsLabel,
  ]);

  for (const item of CATALOG_ITEMS) {
    const qty = clampInt(input.quantities[item.id] ?? 0, BOUNDS.minItemQty, BOUNDS.maxItemQty);
    if (qty <= 0) continue;
    rows.push([
      labels.csvSecInventory,
      labels.roomLabels[item.room],
      labels.itemLabels[item.id],
      String(qty),
      volNum(item.volumeFt3),
      volNum(qty * item.volumeFt3),
      '',
    ]);
  }
  for (const custom of input.customItems) {
    rows.push([
      labels.csvSecInventory,
      labels.roomLabels[custom.room],
      custom.name,
      String(custom.qty),
      volNum(custom.volumeFt3),
      volNum(custom.qty * custom.volumeFt3),
      '',
    ]);
  }

  for (const boxType of BOX_ORDER) {
    rows.push([
      labels.csvSecBoxes,
      labels.boxesHeading,
      labels.boxLabels[boxType],
      String(result.boxes.counts[boxType]),
      volNum(BOX_VOLUMES_FT3[boxType]),
      volNum(result.boxes.volumesFt3[boxType]),
      '',
    ]);
  }

  rows.push([
    labels.csvSecSupplies,
    labels.suppliesHeading,
    labels.tapeLabel,
    String(result.boxes.tapeRolls),
    '',
    '',
    labels.rollsUnit,
  ]);
  rows.push([
    labels.csvSecSupplies,
    labels.suppliesHeading,
    labels.blanketsLabel,
    String(result.boxes.movingBlankets),
    '',
    '',
    '',
  ]);
  rows.push([
    labels.csvSecSupplies,
    labels.suppliesHeading,
    labels.bubbleWrapLabel,
    String(result.boxes.bubbleWrapRolls),
    '',
    '',
    labels.rollsUnit,
  ]);

  for (const truck of result.trucks) {
    rows.push([
      labels.csvSecTrucks,
      labels.truckComparisonHeading,
      labels.truckLabels[truck.id],
      '1',
      volNum(truck.capacityFt3),
      volNum(result.effectiveVolumeFt3),
      `${truck.utilizationPct}% - ${labels.statusLabels[truck.status]}`,
    ]);
  }

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
