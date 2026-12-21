export type AreaUnit = 'sqft' | 'sqm';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'VND';

export type SplitMethod = 'hybrid' | 'pure' | 'equal';

export type AmenityKey =
  | 'privateBath'
  | 'balcony'
  | 'walkInCloset'
  | 'acCornerWindow'
  | 'parkingSpot'
  | 'streetNoise';

export type UtilityKey = 'electric' | 'water' | 'gas' | 'wifi' | 'trash';

export type PresetId = 'city3bed' | 'house4bedCouple' | 'studio2bed' | 'loftGarage';

export type RoomInput = {
  id: string;
  name: string;
  area: number;
  occupants: number;
  amenities: Record<AmenityKey, boolean>;
  customAdjustmentPct: number;
};

export type UtilityInput = Record<UtilityKey, number>;

export type RentSplitInput = {
  totalRent: number;
  commonArea: number;
  useAutoCommonShare: boolean;
  manualCommonPct: number;
  coupleSurchargePct: number;
  areaUnit: AreaUnit;
  currency: CurrencyCode;
  rooms: RoomInput[];
  includeUtilities: boolean;
  utilities: UtilityInput;
};

export type SplitErrorKey =
  | 'invalidNumber'
  | 'rentRange'
  | 'commonAreaRange'
  | 'manualCommonPctRange'
  | 'coupleSurchargeRange'
  | 'roomCountRange'
  | 'roomAreaRange'
  | 'occupantsRange'
  | 'customAdjustmentRange'
  | 'utilityRange';

export type RoomResult = {
  id: string;
  name: string;
  area: number;
  areaShareOfBedrooms: number;
  areaShareOfHome: number;
  occupants: number;
  amenities: Record<AmenityKey, boolean>;
  activeAmenities: AmenityKey[];
  amenityPctDelta: number;
  customAdjustmentPct: number;
  totalPctDelta: number;
  amenityMultiplier: number;
  coupleWeightFactor: number;
  adjustedScore: number;
  scoreShare: number;

  // Hybrid method (exact penny-reconciled)
  hybridCommon: number;
  hybridPrivate: number;
  hybridTotal: number;
  hybridPerPerson: number;
  hybridShare: number;

  // Pure Area + Amenities method (exact penny-reconciled)
  pureTotal: number;
  purePerPerson: number;
  pureShare: number;

  // Equal per-person baseline (exact penny-reconciled)
  equalTotal: number;
  equalPerPerson: number;
  equalShare: number;

  // Difference vs equal baseline
  hybridDiffVsEqual: number;
  pureDiffVsEqual: number;

  // Utilities (exact penny-reconciled per person)
  utilitiesShare: number;
  utilitiesPerPerson: number;

  // All-in totals (rent + utilities)
  hybridAllIn: number;
  hybridAllInPerPerson: number;
  pureAllIn: number;
  equalAllIn: number;
};

export type SplitData = {
  currency: CurrencyCode;
  decimals: number;
  areaUnit: AreaUnit;
  totalRent: number;
  commonArea: number;
  totalBedroomArea: number;
  totalHomeArea: number;
  totalOccupants: number;
  useAutoCommonShare: boolean;
  effectiveCommonPct: number;
  commonPoolAmount: number;
  privatePoolAmount: number;
  coupleSurchargePct: number;
  includeUtilities: boolean;
  totalUtilities: number;
  totalAllIn: number;
  commonPerPerson: number;
  utilitiesPerPerson: number;
  equalPerPerson: number;
  sumHybridCheck: number;
  sumPureCheck: number;
  sumEqualCheck: number;
  sumUtilitiesCheck: number;
  sumAllInCheck: number;
  rooms: RoomResult[];
};

export type SplitResult =
  | { ok: true; data: SplitData }
  | { ok: false; error: SplitErrorKey };

export const SQFT_TO_SQM = 0.09290304;

export const CURRENCY_CODES: readonly CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'VND',
];

export const CURRENCY_DECIMALS: Record<CurrencyCode, number> = {
  USD: 2,
  EUR: 2,
  GBP: 2,
  CAD: 2,
  AUD: 2,
  VND: 0,
};

export const AMENITY_KEYS: readonly AmenityKey[] = [
  'privateBath',
  'balcony',
  'walkInCloset',
  'acCornerWindow',
  'parkingSpot',
  'streetNoise',
];

export const AMENITY_PCT: Record<AmenityKey, number> = {
  privateBath: 15,
  balcony: 8,
  walkInCloset: 6,
  acCornerWindow: 5,
  parkingSpot: 7,
  streetNoise: -8,
};

export const UTILITY_KEYS: readonly UtilityKey[] = [
  'electric',
  'water',
  'gas',
  'wifi',
  'trash',
];

export const PRESET_IDS: readonly PresetId[] = [
  'city3bed',
  'house4bedCouple',
  'studio2bed',
  'loftGarage',
];

export const LIMITS = {
  minRent: 1,
  maxRent: 1_000_000_000,
  minCommonArea: 0,
  maxCommonArea: 50_000,
  minManualCommonPct: 0,
  maxManualCommonPct: 80,
  minCoupleSurchargePct: 0,
  maxCoupleSurchargePct: 50,
  minRooms: 2,
  maxRooms: 12,
  minRoomArea: 1,
  maxRoomArea: 20_000,
  minOccupants: 1,
  maxOccupants: 2,
  minCustomAdjustmentPct: -40,
  maxCustomAdjustmentPct: 40,
  minAmenityMultiplier: 0.25,
  minUtility: 0,
  maxUtility: 100_000_000,
} as const;

export function emptyAmenities(): Record<AmenityKey, boolean> {
  return {
    privateBath: false,
    balcony: false,
    walkInCloset: false,
    acCornerWindow: false,
    parkingSpot: false,
    streetNoise: false,
  };
}

function withAmenities(keys: readonly AmenityKey[]): Record<AmenityKey, boolean> {
  const map = emptyAmenities();
  for (const key of keys) {
    map[key] = true;
  }
  return map;
}

export function getPresetInput(presetId: PresetId): RentSplitInput {
  switch (presetId) {
    case 'city3bed':
      return {
        totalRent: 3600,
        commonArea: 480,
        useAutoCommonShare: true,
        manualCommonPct: 45,
        coupleSurchargePct: 15,
        areaUnit: 'sqft',
        currency: 'USD',
        includeUtilities: true,
        utilities: { electric: 110, water: 45, gas: 35, wifi: 70, trash: 20 },
        rooms: [
          {
            id: 'r1',
            name: 'Master',
            area: 220,
            occupants: 1,
            amenities: withAmenities(['privateBath', 'walkInCloset', 'balcony']),
            customAdjustmentPct: 0,
          },
          {
            id: 'r2',
            name: 'Mid',
            area: 160,
            occupants: 1,
            amenities: withAmenities(['acCornerWindow']),
            customAdjustmentPct: 0,
          },
          {
            id: 'r3',
            name: 'Small',
            area: 120,
            occupants: 1,
            amenities: withAmenities(['streetNoise']),
            customAdjustmentPct: 0,
          },
        ],
      };
    case 'house4bedCouple':
      return {
        totalRent: 4400,
        commonArea: 720,
        useAutoCommonShare: true,
        manualCommonPct: 50,
        coupleSurchargePct: 15,
        areaUnit: 'sqft',
        currency: 'USD',
        includeUtilities: true,
        utilities: { electric: 150, water: 65, gas: 55, wifi: 80, trash: 30 },
        rooms: [
          {
            id: 'r1',
            name: 'Primary',
            area: 240,
            occupants: 2,
            amenities: withAmenities(['privateBath', 'walkInCloset']),
            customAdjustmentPct: 0,
          },
          {
            id: 'r2',
            name: 'Room B',
            area: 155,
            occupants: 1,
            amenities: withAmenities(['balcony']),
            customAdjustmentPct: 0,
          },
          {
            id: 'r3',
            name: 'Room C',
            area: 145,
            occupants: 1,
            amenities: withAmenities(['acCornerWindow']),
            customAdjustmentPct: 0,
          },
          {
            id: 'r4',
            name: 'Room D',
            area: 115,
            occupants: 1,
            amenities: withAmenities(['streetNoise']),
            customAdjustmentPct: 0,
          },
        ],
      };
    case 'studio2bed':
      return {
        totalRent: 2400,
        commonArea: 260,
        useAutoCommonShare: true,
        manualCommonPct: 40,
        coupleSurchargePct: 15,
        areaUnit: 'sqft',
        currency: 'USD',
        includeUtilities: true,
        utilities: { electric: 65, water: 25, gas: 20, wifi: 50, trash: 0 },
        rooms: [
          {
            id: 'r1',
            name: 'Room A',
            area: 175,
            occupants: 1,
            amenities: withAmenities(['acCornerWindow', 'walkInCloset']),
            customAdjustmentPct: 0,
          },
          {
            id: 'r2',
            name: 'Room B',
            area: 130,
            occupants: 1,
            amenities: withAmenities(['streetNoise']),
            customAdjustmentPct: 0,
          },
        ],
      };
    case 'loftGarage':
      return {
        totalRent: 3900,
        commonArea: 640,
        useAutoCommonShare: true,
        manualCommonPct: 50,
        coupleSurchargePct: 15,
        areaUnit: 'sqft',
        currency: 'USD',
        includeUtilities: true,
        utilities: { electric: 115, water: 40, gas: 35, wifi: 75, trash: 25 },
        rooms: [
          {
            id: 'r1',
            name: 'Suite',
            area: 210,
            occupants: 1,
            amenities: withAmenities(['privateBath', 'parkingSpot', 'balcony']),
            customAdjustmentPct: 0,
          },
          {
            id: 'r2',
            name: 'Corner',
            area: 170,
            occupants: 1,
            amenities: withAmenities(['acCornerWindow', 'parkingSpot']),
            customAdjustmentPct: 0,
          },
          {
            id: 'r3',
            name: 'Interior',
            area: 140,
            occupants: 1,
            amenities: emptyAmenities(),
            customAdjustmentPct: 0,
          },
        ],
      };
  }
}

export const DEFAULT_INPUT: RentSplitInput = getPresetInput('city3bed');

export function convertAreaValue(value: number, from: AreaUnit, to: AreaUnit): number {
  if (!Number.isFinite(value) || value < 0 || from === to) return value;
  if (from === 'sqft' && to === 'sqm') {
    return Math.round(value * SQFT_TO_SQM * 10) / 10;
  }
  return Math.round(value / SQFT_TO_SQM);
}

/**
 * Largest-remainder (Hamilton) allocation over integer minor units.
 * Guarantees the returned integer array sums strictly to `totalMinor`.
 */
export function allocateMinorUnits(totalMinor: number, weights: readonly number[]): number[] {
  const n = weights.length;
  if (n === 0) return [];
  const safeTotal = Math.round(totalMinor);
  if (safeTotal === 0) return new Array<number>(n).fill(0);

  const weightSum = weights.reduce((acc, w) => acc + Math.max(0, w), 0);
  const effectiveWeights = weightSum > 0 ? weights.map((w) => Math.max(0, w)) : new Array<number>(n).fill(1);
  const effectiveSum = effectiveWeights.reduce((acc, w) => acc + w, 0);

  const quotas = effectiveWeights.map((w) => (safeTotal * w) / effectiveSum);
  const floors = quotas.map((q) => Math.floor(q));
  let remainder = safeTotal - floors.reduce((acc, f) => acc + f, 0);

  const ranked = quotas
    .map((q, idx) => ({
      idx,
      frac: q - floors[idx],
      weight: effectiveWeights[idx],
    }))
    .sort((a, b) => {
      if (Math.abs(b.frac - a.frac) > 1e-12) return b.frac - a.frac;
      if (Math.abs(b.weight - a.weight) > 1e-12) return b.weight - a.weight;
      return a.idx - b.idx;
    });

  let cursor = 0;
  while (remainder > 0) {
    floors[ranked[cursor % n].idx] += 1;
    remainder -= 1;
    cursor += 1;
  }

  return floors;
}

function roundToFactor(minor: number, factor: number): number {
  return factor === 1 ? minor : minor / factor;
}

function validateInput(input: RentSplitInput): SplitErrorKey | null {
  if (
    !Number.isFinite(input.totalRent) ||
    !Number.isFinite(input.commonArea) ||
    !Number.isFinite(input.manualCommonPct) ||
    !Number.isFinite(input.coupleSurchargePct)
  ) {
    return 'invalidNumber';
  }
  if (input.totalRent < LIMITS.minRent || input.totalRent > LIMITS.maxRent) {
    return 'rentRange';
  }
  if (input.commonArea < LIMITS.minCommonArea || input.commonArea > LIMITS.maxCommonArea) {
    return 'commonAreaRange';
  }
  if (
    input.manualCommonPct < LIMITS.minManualCommonPct ||
    input.manualCommonPct > LIMITS.maxManualCommonPct
  ) {
    return 'manualCommonPctRange';
  }
  if (
    input.coupleSurchargePct < LIMITS.minCoupleSurchargePct ||
    input.coupleSurchargePct > LIMITS.maxCoupleSurchargePct
  ) {
    return 'coupleSurchargeRange';
  }
  if (input.rooms.length < LIMITS.minRooms || input.rooms.length > LIMITS.maxRooms) {
    return 'roomCountRange';
  }

  for (const room of input.rooms) {
    if (
      !Number.isFinite(room.area) ||
      !Number.isFinite(room.occupants) ||
      !Number.isFinite(room.customAdjustmentPct)
    ) {
      return 'invalidNumber';
    }
    if (room.area < LIMITS.minRoomArea || room.area > LIMITS.maxRoomArea) {
      return 'roomAreaRange';
    }
    if (
      !Number.isInteger(room.occupants) ||
      room.occupants < LIMITS.minOccupants ||
      room.occupants > LIMITS.maxOccupants
    ) {
      return 'occupantsRange';
    }
    if (
      room.customAdjustmentPct < LIMITS.minCustomAdjustmentPct ||
      room.customAdjustmentPct > LIMITS.maxCustomAdjustmentPct
    ) {
      return 'customAdjustmentRange';
    }
  }

  if (input.includeUtilities) {
    for (const key of UTILITY_KEYS) {
      const val = input.utilities[key];
      if (!Number.isFinite(val)) return 'invalidNumber';
      if (val < LIMITS.minUtility || val > LIMITS.maxUtility) return 'utilityRange';
    }
  }

  return null;
}

export function calculateRentSplit(input: RentSplitInput): SplitResult {
  const error = validateInput(input);
  if (error) return { ok: false, error };

  const decimals = CURRENCY_DECIMALS[input.currency];
  const factor = Math.pow(10, decimals);

  const totalRentMinor = Math.round(input.totalRent * factor);
  const totalUtilitiesMinor = input.includeUtilities
    ? UTILITY_KEYS.reduce((acc, k) => acc + Math.round(input.utilities[k] * factor), 0)
    : 0;

  const totalBedroomArea = input.rooms.reduce((acc, r) => acc + r.area, 0);
  const totalHomeArea = input.commonArea + totalBedroomArea;
  const totalOccupants = input.rooms.reduce((acc, r) => acc + r.occupants, 0);

  const autoCommonPct =
    totalHomeArea > 0
      ? Math.min(LIMITS.maxManualCommonPct, Math.max(0, (input.commonArea / totalHomeArea) * 100))
      : 0;
  const effectiveCommonPct = input.useAutoCommonShare ? autoCommonPct : input.manualCommonPct;

  const commonPoolMinor = Math.round((totalRentMinor * effectiveCommonPct) / 100);
  const privatePoolMinor = totalRentMinor - commonPoolMinor;

  const roomMeta = input.rooms.map((room) => {
    const activeAmenities = AMENITY_KEYS.filter((k) => room.amenities[k]);
    const amenityPctDelta = activeAmenities.reduce((acc, k) => acc + AMENITY_PCT[k], 0);
    const totalPctDelta = amenityPctDelta + room.customAdjustmentPct;
    const amenityMultiplier = Math.max(
      LIMITS.minAmenityMultiplier,
      1 + totalPctDelta / 100,
    );
    const coupleWeightFactor = 1 + ((room.occupants - 1) * input.coupleSurchargePct) / 100;
    const adjustedScore = room.area * amenityMultiplier * coupleWeightFactor;
    return {
      room,
      activeAmenities,
      amenityPctDelta,
      totalPctDelta,
      amenityMultiplier,
      coupleWeightFactor,
      adjustedScore,
    };
  });

  const occupantWeights = input.rooms.map((r) => r.occupants);
  const scoreWeights = roomMeta.map((m) => m.adjustedScore);
  const totalScore = scoreWeights.reduce((acc, s) => acc + s, 0);

  const commonMinorShares = allocateMinorUnits(commonPoolMinor, occupantWeights);
  const privateMinorShares = allocateMinorUnits(privatePoolMinor, scoreWeights);
  const hybridMinorShares = commonMinorShares.map((c, i) => c + privateMinorShares[i]);

  const pureMinorShares = allocateMinorUnits(totalRentMinor, scoreWeights);
  const equalMinorShares = allocateMinorUnits(totalRentMinor, occupantWeights);
  const utilityMinorShares = allocateMinorUnits(totalUtilitiesMinor, occupantWeights);

  const rooms: RoomResult[] = roomMeta.map((meta, idx) => {
    const hybridCommon = roundToFactor(commonMinorShares[idx], factor);
    const hybridPrivate = roundToFactor(privateMinorShares[idx], factor);
    const hybridTotal = roundToFactor(hybridMinorShares[idx], factor);
    const pureTotal = roundToFactor(pureMinorShares[idx], factor);
    const equalTotal = roundToFactor(equalMinorShares[idx], factor);
    const utilitiesShare = roundToFactor(utilityMinorShares[idx], factor);

    const occ = meta.room.occupants;
    const hybridAllInMinor = hybridMinorShares[idx] + utilityMinorShares[idx];
    const pureAllInMinor = pureMinorShares[idx] + utilityMinorShares[idx];
    const equalAllInMinor = equalMinorShares[idx] + utilityMinorShares[idx];

    return {
      id: meta.room.id,
      name: meta.room.name,
      area: meta.room.area,
      areaShareOfBedrooms: totalBedroomArea > 0 ? meta.room.area / totalBedroomArea : 0,
      areaShareOfHome: totalHomeArea > 0 ? meta.room.area / totalHomeArea : 0,
      occupants: occ,
      amenities: meta.room.amenities,
      activeAmenities: meta.activeAmenities,
      amenityPctDelta: meta.amenityPctDelta,
      customAdjustmentPct: meta.room.customAdjustmentPct,
      totalPctDelta: meta.totalPctDelta,
      amenityMultiplier: meta.amenityMultiplier,
      coupleWeightFactor: meta.coupleWeightFactor,
      adjustedScore: meta.adjustedScore,
      scoreShare: totalScore > 0 ? meta.adjustedScore / totalScore : 0,

      hybridCommon,
      hybridPrivate,
      hybridTotal,
      hybridPerPerson: roundToFactor(Math.round(hybridMinorShares[idx] / occ), factor),
      hybridShare: totalRentMinor > 0 ? hybridMinorShares[idx] / totalRentMinor : 0,

      pureTotal,
      purePerPerson: roundToFactor(Math.round(pureMinorShares[idx] / occ), factor),
      pureShare: totalRentMinor > 0 ? pureMinorShares[idx] / totalRentMinor : 0,

      equalTotal,
      equalPerPerson: roundToFactor(Math.round(equalMinorShares[idx] / occ), factor),
      equalShare: totalRentMinor > 0 ? equalMinorShares[idx] / totalRentMinor : 0,

      hybridDiffVsEqual: roundToFactor(hybridMinorShares[idx] - equalMinorShares[idx], factor),
      pureDiffVsEqual: roundToFactor(pureMinorShares[idx] - equalMinorShares[idx], factor),

      utilitiesShare,
      utilitiesPerPerson: roundToFactor(Math.round(utilityMinorShares[idx] / occ), factor),

      hybridAllIn: roundToFactor(hybridAllInMinor, factor),
      hybridAllInPerPerson: roundToFactor(Math.round(hybridAllInMinor / occ), factor),
      pureAllIn: roundToFactor(pureAllInMinor, factor),
      equalAllIn: roundToFactor(equalAllInMinor, factor),
    };
  });

  const sumHybridMinor = hybridMinorShares.reduce((acc, v) => acc + v, 0);
  const sumPureMinor = pureMinorShares.reduce((acc, v) => acc + v, 0);
  const sumEqualMinor = equalMinorShares.reduce((acc, v) => acc + v, 0);
  const sumUtilitiesMinor = utilityMinorShares.reduce((acc, v) => acc + v, 0);
  const sumAllInMinor = sumHybridMinor + sumUtilitiesMinor;

  return {
    ok: true,
    data: {
      currency: input.currency,
      decimals,
      areaUnit: input.areaUnit,
      totalRent: roundToFactor(totalRentMinor, factor),
      commonArea: input.commonArea,
      totalBedroomArea,
      totalHomeArea,
      totalOccupants,
      useAutoCommonShare: input.useAutoCommonShare,
      effectiveCommonPct,
      commonPoolAmount: roundToFactor(commonPoolMinor, factor),
      privatePoolAmount: roundToFactor(privatePoolMinor, factor),
      coupleSurchargePct: input.coupleSurchargePct,
      includeUtilities: input.includeUtilities,
      totalUtilities: roundToFactor(totalUtilitiesMinor, factor),
      totalAllIn: roundToFactor(sumAllInMinor, factor),
      commonPerPerson: roundToFactor(Math.round(commonPoolMinor / totalOccupants), factor),
      utilitiesPerPerson: roundToFactor(Math.round(totalUtilitiesMinor / totalOccupants), factor),
      equalPerPerson: roundToFactor(Math.round(totalRentMinor / totalOccupants), factor),
      sumHybridCheck: roundToFactor(sumHybridMinor, factor),
      sumPureCheck: roundToFactor(sumPureMinor, factor),
      sumEqualCheck: roundToFactor(sumEqualMinor, factor),
      sumUtilitiesCheck: roundToFactor(sumUtilitiesMinor, factor),
      sumAllInCheck: roundToFactor(sumAllInMinor, factor),
      rooms,
    },
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export type CsvLabels = {
  room: string;
  area: string;
  occupants: string;
  multiplier: string;
  hybridCommon: string;
  hybridPrivate: string;
  hybridRent: string;
  hybridPerPerson: string;
  pureRent: string;
  equalRent: string;
  diffVsEqual: string;
  utilities: string;
  allIn: string;
  totalRow: string;
};

export function buildBreakdownCsv(data: SplitData, labels: CsvLabels): string {
  const d = data.decimals;
  const fmt = (n: number) => n.toFixed(d);
  const header = [
    labels.room,
    `${labels.area} (${data.areaUnit})`,
    labels.occupants,
    labels.multiplier,
    labels.hybridCommon,
    labels.hybridPrivate,
    labels.hybridRent,
    labels.hybridPerPerson,
    labels.pureRent,
    labels.equalRent,
    labels.diffVsEqual,
    labels.utilities,
    labels.allIn,
  ].map(escapeCsvCell);

  const rows = data.rooms.map((r) =>
    [
      r.name,
      String(r.area),
      String(r.occupants),
      r.amenityMultiplier.toFixed(2) + 'x',
      fmt(r.hybridCommon),
      fmt(r.hybridPrivate),
      fmt(r.hybridTotal),
      fmt(r.hybridPerPerson),
      fmt(r.pureTotal),
      fmt(r.equalTotal),
      fmt(r.hybridDiffVsEqual),
      fmt(r.utilitiesShare),
      fmt(r.hybridAllIn),
    ].map(escapeCsvCell),
  );

  const totalLine = [
    labels.totalRow,
    String(data.totalBedroomArea),
    String(data.totalOccupants),
    '',
    fmt(data.commonPoolAmount),
    fmt(data.privatePoolAmount),
    fmt(data.sumHybridCheck),
    '',
    fmt(data.sumPureCheck),
    fmt(data.sumEqualCheck),
    '0' + (d > 0 ? '.' + '0'.repeat(d) : ''),
    fmt(data.sumUtilitiesCheck),
    fmt(data.sumAllInCheck),
  ].map(escapeCsvCell);

  return [header, ...rows, totalLine].map((line) => line.join(',')).join('\n');
}

export type SummaryLabels = {
  heading: string;
  rentLine: string;
  commonPoolLine: string;
  privatePoolLine: string;
  utilitiesLine: string;
  methodLine: string;
  roomHeader: string;
  perPerson: string;
  rentOnly: string;
  utilitiesLabel: string;
  allIn: string;
  vsEqual: string;
  totalCheck: string;
};

export function buildAgreementSummary(
  data: SplitData,
  labels: SummaryLabels,
  formatMoney: (value: number) => string,
  unitLabel: string,
): string {
  const lines: string[] = [
    labels.heading,
    `${labels.rentLine}: ${formatMoney(data.totalRent)}`,
    `${labels.commonPoolLine} (${data.effectiveCommonPct.toFixed(1)}%): ${formatMoney(data.commonPoolAmount)}`,
    `${labels.privatePoolLine} (${(100 - data.effectiveCommonPct).toFixed(1)}%): ${formatMoney(data.privatePoolAmount)}`,
  ];
  if (data.includeUtilities && data.totalUtilities > 0) {
    lines.push(`${labels.utilitiesLine}: ${formatMoney(data.totalUtilities)}`);
  }
  lines.push(`${labels.methodLine}`);
  lines.push('');

  for (const r of data.rooms) {
    const deltaSign = r.hybridDiffVsEqual > 0 ? '+' : '';
    const peopleNote = r.occupants > 1 ? ` ×${r.occupants} (${formatMoney(r.hybridPerPerson)} ${labels.perPerson})` : '';
    const utilNote =
      data.includeUtilities && data.totalUtilities > 0
        ? ` | ${labels.utilitiesLabel}: ${formatMoney(r.utilitiesShare)} | ${labels.allIn}: ${formatMoney(r.hybridAllIn)}`
        : '';
    lines.push(
      `• ${r.name} (${r.area} ${unitLabel}, ${r.amenityMultiplier.toFixed(2)}×)${peopleNote}: ${labels.rentOnly} ${formatMoney(r.hybridTotal)} (${labels.vsEqual}: ${deltaSign}${formatMoney(r.hybridDiffVsEqual)})${utilNote}`,
    );
  }

  lines.push('');
  lines.push(
    `${labels.totalCheck}: ${formatMoney(data.sumHybridCheck)}${
      data.includeUtilities && data.totalUtilities > 0
        ? ` + ${formatMoney(data.sumUtilitiesCheck)} = ${formatMoney(data.sumAllInCheck)}`
        : ''
    }`,
  );
  return lines.join('\n');
}
