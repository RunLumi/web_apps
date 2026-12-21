export type UnitSystem = 'imperial' | 'metric';
export type FulfillmentMode = 'fba' | 'fbm';
export type StorageSeason = 'off-peak' | 'peak';
export type PpcMode = 'acos' | 'unit';
export type TargetMode = 'profit' | 'margin';

export type SizeTierId =
  | 'small-standard'
  | 'large-standard'
  | 'large-bulky'
  | 'extra-large-0-50'
  | 'extra-large-50-70'
  | 'extra-large-70-150'
  | 'extra-large-150-plus';

export type CategoryId =
  | 'amazon-device'
  | 'home-kitchen'
  | 'electronics'
  | 'apparel'
  | 'beauty-health'
  | 'toys'
  | 'books'
  | 'automotive'
  | 'grocery'
  | 'pet'
  | 'sports'
  | 'custom';

export type ProductPresetId =
  | 'baking-mat'
  | 'desk-lamp'
  | 'water-bottle'
  | 'electronics-hub';

export type CategoryDef = {
  id: CategoryId;
  /** Standard rate (%) when not tiered */
  ratePct: number;
  /** Optional low-price rate (%) for items priced <= threshold */
  lowRatePct?: number;
  /** Price threshold ($) for tiered referral fee */
  threshold?: number;
};

export type SizeClassification = {
  tier: SizeTierId;
  isOversize: boolean;
  longestIn: number;
  medianIn: number;
  shortestIn: number;
  lengthPlusGirthIn: number;
  unitWeightLb: number;
  unitWeightOz: number;
  dimWeightLb: number;
  shippingWeightLb: number;
  usedDimWeight: boolean;
  cubicFeet: number;
  baseFulfillmentFee: number;
};

export type FbaInput = {
  sellingPrice: number;
  category: CategoryId;
  customReferralPct: number;
  lengthIn: number;
  widthIn: number;
  heightIn: number;
  weightLb: number;
  unitCost: number;
  freightDutyPerUnit: number;
  prepPackagingPerUnit: number;
  inboundPlacementPerUnit: number;
  lowInventoryFeePerUnit: number;
  storageSeason: StorageSeason;
  storageMonths: number;
  storageOffPeakStdRate: number;
  storagePeakStdRate: number;
  storageOffPeakOverRate: number;
  storagePeakOverRate: number;
  /** Null/NaN uses automatic 2025/2026 schedule */
  fbaFeeOverride: number | null;
  fbmShippingCost: number;
  fbmPickPackCost: number;
  ppcMode: PpcMode;
  ppcAcosPct: number;
  ppcSpendPerUnit: number;
  returnRatePct: number;
  monthlyUnits: number;
};

export type ChannelBreakdown = {
  mode: FulfillmentMode;
  sellingPrice: number;
  referralRatePct: number;
  referralFee: number;
  minReferralApplied: boolean;
  fulfillmentFee: number;
  inboundPlacementFee: number;
  lowInventoryFee: number;
  monthlyStoragePerMonth: number;
  storageFee: number;
  landedCogs: number;
  ppcCost: number;
  refundAdminFee: number;
  returnCost: number;
  totalMarketplaceFees: number;
  totalCosts: number;
  netProfit: number;
  netMarginPct: number;
  roiPct: number;
  effectiveFeePct: number;
  monthlyRevenue: number;
  monthlyProfit: number;
  annualProfit: number;
};

export type FbaComparisonResult = {
  size: SizeClassification;
  fba: ChannelBreakdown;
  fbm: ChannelBreakdown;
  profitDeltaFbaMinusFbm: number;
  breakEvenFba: number | null;
  breakEvenFbm: number | null;
};

export type SensitivityPoint = {
  price: number;
  fbaProfit: number;
  fbmProfit: number;
  fbaMarginPct: number;
  fbmMarginPct: number;
};

export type SolverResult = {
  requiredPrice: number | null;
  projected: ChannelBreakdown | null;
};

export const DIM_DIVISOR_IN = 139;
export const CUBIC_IN_PER_CU_FT = 1728;
export const MIN_REFERRAL_FEE = 0.3;
export const REFUND_ADMIN_PCT = 0.2;
export const REFUND_ADMIN_CAP = 5;

export const MAX_MONEY = 100000;
export const MAX_DIM_IN = 200;
export const MAX_WEIGHT_LB = 500;
export const MAX_PCT = 99;
export const MAX_MONTHS = 24;
export const MAX_MONTHLY_UNITS = 100000;

export const DEFAULT_STORAGE_RATES = {
  offPeakStd: 0.78,
  peakStd: 2.4,
  offPeakOver: 0.56,
  peakOver: 1.4,
} as const;

export const CATEGORY_ORDER: readonly CategoryId[] = [
  'home-kitchen',
  'electronics',
  'apparel',
  'beauty-health',
  'toys',
  'books',
  'automotive',
  'grocery',
  'pet',
  'sports',
  'amazon-device',
  'custom',
];

export const CATEGORIES: Record<CategoryId, CategoryDef> = {
  'amazon-device': { id: 'amazon-device', ratePct: 45 },
  'home-kitchen': { id: 'home-kitchen', ratePct: 15 },
  electronics: { id: 'electronics', ratePct: 8 },
  apparel: { id: 'apparel', ratePct: 17 },
  'beauty-health': { id: 'beauty-health', ratePct: 15, lowRatePct: 8, threshold: 10 },
  toys: { id: 'toys', ratePct: 15 },
  books: { id: 'books', ratePct: 15 },
  automotive: { id: 'automotive', ratePct: 12 },
  grocery: { id: 'grocery', ratePct: 15, lowRatePct: 8, threshold: 10 },
  pet: { id: 'pet', ratePct: 15 },
  sports: { id: 'sports', ratePct: 15 },
  custom: { id: 'custom', ratePct: 15 },
};

export const PRODUCT_PRESET_ORDER: readonly ProductPresetId[] = [
  'desk-lamp',
  'baking-mat',
  'water-bottle',
  'electronics-hub',
];

export const PRODUCT_PRESETS: Record<
  ProductPresetId,
  {
    values: Pick<
      FbaInput,
      | 'sellingPrice'
      | 'category'
      | 'lengthIn'
      | 'widthIn'
      | 'heightIn'
      | 'weightLb'
      | 'unitCost'
      | 'freightDutyPerUnit'
      | 'prepPackagingPerUnit'
      | 'inboundPlacementPerUnit'
      | 'fbmShippingCost'
      | 'fbmPickPackCost'
      | 'ppcMode'
      | 'ppcAcosPct'
      | 'ppcSpendPerUnit'
      | 'returnRatePct'
      | 'monthlyUnits'
    >;
  }
> = {
  'desk-lamp': {
    values: {
      sellingPrice: 34.99,
      category: 'home-kitchen',
      lengthIn: 11,
      widthIn: 7,
      heightIn: 5,
      weightLb: 1.85,
      unitCost: 7.8,
      freightDutyPerUnit: 1.95,
      prepPackagingPerUnit: 0.5,
      inboundPlacementPerUnit: 0.3,
      fbmShippingCost: 8.4,
      fbmPickPackCost: 1.1,
      ppcMode: 'acos',
      ppcAcosPct: 15,
      ppcSpendPerUnit: 5.25,
      returnRatePct: 4,
      monthlyUnits: 300,
    },
  },
  'baking-mat': {
    values: {
      sellingPrice: 16.99,
      category: 'home-kitchen',
      lengthIn: 12,
      widthIn: 3,
      heightIn: 0.5,
      weightLb: 0.55,
      unitCost: 2.4,
      freightDutyPerUnit: 0.65,
      prepPackagingPerUnit: 0.35,
      inboundPlacementPerUnit: 0.21,
      fbmShippingCost: 4.5,
      fbmPickPackCost: 0.75,
      ppcMode: 'acos',
      ppcAcosPct: 12,
      ppcSpendPerUnit: 2.04,
      returnRatePct: 2,
      monthlyUnits: 450,
    },
  },
  'water-bottle': {
    values: {
      sellingPrice: 24.99,
      category: 'sports',
      lengthIn: 10.5,
      widthIn: 3.5,
      heightIn: 3.5,
      weightLb: 0.95,
      unitCost: 4.5,
      freightDutyPerUnit: 1.1,
      prepPackagingPerUnit: 0.4,
      inboundPlacementPerUnit: 0.27,
      fbmShippingCost: 6.2,
      fbmPickPackCost: 0.85,
      ppcMode: 'acos',
      ppcAcosPct: 14,
      ppcSpendPerUnit: 3.5,
      returnRatePct: 3,
      monthlyUnits: 600,
    },
  },
  'electronics-hub': {
    values: {
      sellingPrice: 42.99,
      category: 'electronics',
      lengthIn: 6,
      widthIn: 4,
      heightIn: 1.2,
      weightLb: 0.42,
      unitCost: 10.5,
      freightDutyPerUnit: 1.2,
      prepPackagingPerUnit: 0.5,
      inboundPlacementPerUnit: 0.24,
      fbmShippingCost: 5.1,
      fbmPickPackCost: 0.9,
      ppcMode: 'acos',
      ppcAcosPct: 16,
      ppcSpendPerUnit: 6.88,
      returnRatePct: 5,
      monthlyUnits: 250,
    },
  },
};

export const DEFAULT_FBA_INPUT: FbaInput = {
  ...PRODUCT_PRESETS['desk-lamp'].values,
  customReferralPct: 15,
  lowInventoryFeePerUnit: 0,
  storageSeason: 'off-peak',
  storageMonths: 1,
  storageOffPeakStdRate: DEFAULT_STORAGE_RATES.offPeakStd,
  storagePeakStdRate: DEFAULT_STORAGE_RATES.peakStd,
  storageOffPeakOverRate: DEFAULT_STORAGE_RATES.offPeakOver,
  storagePeakOverRate: DEFAULT_STORAGE_RATES.peakOver,
  fbaFeeOverride: null,
};

export const IN_PER_CM = 1 / 2.54;
export const CM_PER_IN = 2.54;
export const LB_PER_KG = 2.2046226218;
export const KG_PER_LB = 1 / LB_PER_KG;

export function cmToIn(cm: number): number {
  return cm * IN_PER_CM;
}

export function inToCm(inches: number): number {
  return inches * CM_PER_IN;
}

export function kgToLb(kg: number): number {
  return kg * LB_PER_KG;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

export function isFiniteInRange(val: number, min: number, max: number): boolean {
  return Number.isFinite(val) && val >= min && val <= max;
}

function smallStandardFee(weightOz: number): number {
  if (weightOz <= 2) return 3.06;
  if (weightOz <= 4) return 3.15;
  if (weightOz <= 6) return 3.24;
  if (weightOz <= 8) return 3.33;
  if (weightOz <= 10) return 3.43;
  if (weightOz <= 12) return 3.53;
  if (weightOz <= 14) return 3.6;
  return 3.65;
}

function largeStandardFee(shippingWeightLb: number): number {
  const oz = shippingWeightLb * 16;
  if (oz <= 4) return 3.68;
  if (oz <= 8) return 3.9;
  if (oz <= 12) return 4.15;
  if (oz <= 16) return 4.55;
  if (shippingWeightLb <= 1.25) return 4.99;
  if (shippingWeightLb <= 1.5) return 5.37;
  if (shippingWeightLb <= 1.75) return 5.52;
  if (shippingWeightLb <= 2) return 5.77;
  if (shippingWeightLb <= 2.25) return 5.87;
  if (shippingWeightLb <= 2.5) return 6.05;
  if (shippingWeightLb <= 2.75) return 6.21;
  if (shippingWeightLb <= 3) return 6.62;
  const extraQuarterLbIntervals = Math.ceil(Math.max(0, shippingWeightLb - 3) * 4 - 1e-9);
  return 6.92 + extraQuarterLbIntervals * 0.08;
}

/**
 * Classifies US FBA size tier (2025/2026 editable planning baseline) and
 * computes dimensional weight (L*W*H / 139), shipping weight, cubic feet,
 * and standard non-apparel baseline fulfillment fee.
 */
export function classifyFbaSize(
  lengthIn: number,
  widthIn: number,
  heightIn: number,
  weightLb: number,
): SizeClassification {
  const dims = [lengthIn, widthIn, heightIn].sort((a, b) => b - a);
  const longestIn = dims[0];
  const medianIn = dims[1];
  const shortestIn = dims[2];
  const lengthPlusGirthIn = longestIn + 2 * (medianIn + shortestIn);
  const volumeCuIn = lengthIn * widthIn * heightIn;
  const cubicFeet = volumeCuIn / CUBIC_IN_PER_CU_FT;
  const dimWeightLb = volumeCuIn / DIM_DIVISOR_IN;
  const unitWeightOz = weightLb * 16;

  // Small standard uses unit weight only (max 16 oz = 1 lb)
  if (weightLb <= 1 && longestIn <= 15 && medianIn <= 12 && shortestIn <= 0.75) {
    return {
      tier: 'small-standard',
      isOversize: false,
      longestIn,
      medianIn,
      shortestIn,
      lengthPlusGirthIn,
      unitWeightLb: weightLb,
      unitWeightOz,
      dimWeightLb,
      shippingWeightLb: weightLb,
      usedDimWeight: false,
      cubicFeet,
      baseFulfillmentFee: round2(smallStandardFee(unitWeightOz)),
    };
  }

  const shippingWeightLb = Math.max(weightLb, dimWeightLb);
  const usedDimWeight = dimWeightLb > weightLb + 1e-9;

  // Large standard uses greater of unit weight or dimensional weight
  if (shippingWeightLb <= 20 && longestIn <= 18 && medianIn <= 14 && shortestIn <= 8) {
    return {
      tier: 'large-standard',
      isOversize: false,
      longestIn,
      medianIn,
      shortestIn,
      lengthPlusGirthIn,
      unitWeightLb: weightLb,
      unitWeightOz,
      dimWeightLb,
      shippingWeightLb,
      usedDimWeight,
      cubicFeet,
      baseFulfillmentFee: round2(largeStandardFee(shippingWeightLb)),
    };
  }

  // Large bulky (replaces Small/Medium/Large Oversize under Amazon's 2024+ tiering)
  if (
    shippingWeightLb <= 50 &&
    longestIn <= 59 &&
    medianIn <= 33 &&
    shortestIn <= 33 &&
    lengthPlusGirthIn <= 130
  ) {
    const extraLb = Math.max(0, Math.ceil(shippingWeightLb - 1 - 1e-9));
    return {
      tier: 'large-bulky',
      isOversize: true,
      longestIn,
      medianIn,
      shortestIn,
      lengthPlusGirthIn,
      unitWeightLb: weightLb,
      unitWeightOz,
      dimWeightLb,
      shippingWeightLb,
      usedDimWeight,
      cubicFeet,
      baseFulfillmentFee: round2(9.61 + extraLb * 0.38),
    };
  }

  // Extra-Large tiers
  if (shippingWeightLb <= 50) {
    const extraLb = Math.max(0, Math.ceil(shippingWeightLb - 1 - 1e-9));
    return {
      tier: 'extra-large-0-50',
      isOversize: true,
      longestIn,
      medianIn,
      shortestIn,
      lengthPlusGirthIn,
      unitWeightLb: weightLb,
      unitWeightOz,
      dimWeightLb,
      shippingWeightLb,
      usedDimWeight,
      cubicFeet,
      baseFulfillmentFee: round2(26.33 + extraLb * 0.38),
    };
  }

  if (shippingWeightLb <= 70) {
    const extraLb = Math.max(0, Math.ceil(shippingWeightLb - 51 - 1e-9));
    return {
      tier: 'extra-large-50-70',
      isOversize: true,
      longestIn,
      medianIn,
      shortestIn,
      lengthPlusGirthIn,
      unitWeightLb: weightLb,
      unitWeightOz,
      dimWeightLb,
      shippingWeightLb,
      usedDimWeight,
      cubicFeet,
      baseFulfillmentFee: round2(40.12 + extraLb * 0.75),
    };
  }

  if (shippingWeightLb <= 150) {
    const extraLb = Math.max(0, Math.ceil(shippingWeightLb - 71 - 1e-9));
    return {
      tier: 'extra-large-70-150',
      isOversize: true,
      longestIn,
      medianIn,
      shortestIn,
      lengthPlusGirthIn,
      unitWeightLb: weightLb,
      unitWeightOz,
      dimWeightLb,
      shippingWeightLb,
      usedDimWeight,
      cubicFeet,
      baseFulfillmentFee: round2(54.81 + extraLb * 0.75),
    };
  }

  // Extra-Large 150+ lb uses unit weight only
  const extraLb = Math.max(0, Math.ceil(weightLb - 151 - 1e-9));
  return {
    tier: 'extra-large-150-plus',
    isOversize: true,
    longestIn,
    medianIn,
    shortestIn,
    lengthPlusGirthIn,
    unitWeightLb: weightLb,
    unitWeightOz,
    dimWeightLb,
    shippingWeightLb: weightLb,
    usedDimWeight: false,
    cubicFeet,
    baseFulfillmentFee: round2(194.95 + extraLb * 0.19),
  };
}

export function getReferralRatePct(
  category: CategoryId,
  sellingPrice: number,
  customReferralPct: number,
): number {
  if (category === 'custom') return customReferralPct;
  const def = CATEGORIES[category];
  if (def.threshold !== undefined && def.lowRatePct !== undefined && sellingPrice <= def.threshold) {
    return def.lowRatePct;
  }
  return def.ratePct;
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function isValidInput(input: FbaInput): boolean {
  if (!isFiniteInRange(input.sellingPrice, 0, MAX_MONEY)) return false;
  if (!isFiniteInRange(input.customReferralPct, 0, MAX_PCT)) return false;
  if (!isFiniteInRange(input.lengthIn, 0.01, MAX_DIM_IN)) return false;
  if (!isFiniteInRange(input.widthIn, 0.01, MAX_DIM_IN)) return false;
  if (!isFiniteInRange(input.heightIn, 0.01, MAX_DIM_IN)) return false;
  if (!isFiniteInRange(input.weightLb, 0.01, MAX_WEIGHT_LB)) return false;
  if (!isFiniteInRange(input.unitCost, 0, MAX_MONEY)) return false;
  if (!isFiniteInRange(input.freightDutyPerUnit, 0, MAX_MONEY)) return false;
  if (!isFiniteInRange(input.prepPackagingPerUnit, 0, MAX_MONEY)) return false;
  if (!isFiniteInRange(input.inboundPlacementPerUnit, 0, MAX_MONEY)) return false;
  if (!isFiniteInRange(input.lowInventoryFeePerUnit, 0, MAX_MONEY)) return false;
  if (!isFiniteInRange(input.storageMonths, 0, MAX_MONTHS)) return false;
  if (!isFiniteInRange(input.storageOffPeakStdRate, 0, MAX_MONEY)) return false;
  if (!isFiniteInRange(input.storagePeakStdRate, 0, MAX_MONEY)) return false;
  if (!isFiniteInRange(input.storageOffPeakOverRate, 0, MAX_MONEY)) return false;
  if (!isFiniteInRange(input.storagePeakOverRate, 0, MAX_MONEY)) return false;
  if (
    input.fbaFeeOverride !== null &&
    !isFiniteInRange(input.fbaFeeOverride, 0, MAX_MONEY)
  ) {
    return false;
  }
  if (!isFiniteInRange(input.fbmShippingCost, 0, MAX_MONEY)) return false;
  if (!isFiniteInRange(input.fbmPickPackCost, 0, MAX_MONEY)) return false;
  if (input.ppcMode === 'acos' && !isFiniteInRange(input.ppcAcosPct, 0, MAX_PCT)) return false;
  if (input.ppcMode === 'unit' && !isFiniteInRange(input.ppcSpendPerUnit, 0, MAX_MONEY)) {
    return false;
  }
  if (!isFiniteInRange(input.returnRatePct, 0, MAX_PCT)) return false;
  if (!isFiniteInRange(input.monthlyUnits, 0, MAX_MONTHLY_UNITS)) return false;
  return true;
}

function computeChannel(
  input: FbaInput,
  size: SizeClassification,
  mode: FulfillmentMode,
  sellingPrice: number,
): ChannelBreakdown {
  const referralRatePct = getReferralRatePct(
    input.category,
    sellingPrice,
    input.customReferralPct,
  );
  const rawReferral = sellingPrice * (referralRatePct / 100);
  const minReferralApplied = sellingPrice > 0 && rawReferral < MIN_REFERRAL_FEE;
  const referralFee = sellingPrice > 0 ? Math.max(MIN_REFERRAL_FEE, rawReferral) : 0;

  const isFba = mode === 'fba';
  const fulfillmentFee = isFba
    ? input.fbaFeeOverride !== null
      ? input.fbaFeeOverride
      : size.baseFulfillmentFee
    : input.fbmShippingCost + input.fbmPickPackCost;

  const inboundPlacementFee = isFba ? input.inboundPlacementPerUnit : 0;
  const lowInventoryFee = isFba ? input.lowInventoryFeePerUnit : 0;

  const storageRatePerCuFt = size.isOversize
    ? input.storageSeason === 'peak'
      ? input.storagePeakOverRate
      : input.storageOffPeakOverRate
    : input.storageSeason === 'peak'
      ? input.storagePeakStdRate
      : input.storageOffPeakStdRate;

  const monthlyStoragePerMonth = isFba ? size.cubicFeet * storageRatePerCuFt : 0;
  const storageFee = monthlyStoragePerMonth * input.storageMonths;

  const landedCogs =
    input.unitCost + input.freightDutyPerUnit + input.prepPackagingPerUnit;

  const ppcCost =
    input.ppcMode === 'acos'
      ? sellingPrice * (input.ppcAcosPct / 100)
      : input.ppcSpendPerUnit;

  // Conservative return allowance: refunded buyer price minus Amazon's refunded referral fee portion.
  // Amazon retains a refund administration fee of min($5.00, 20% * referralFee) on returned orders.
  const refundAdminFee = Math.min(REFUND_ADMIN_CAP, referralFee * REFUND_ADMIN_PCT);
  const referralCreditedOnReturn = Math.max(0, referralFee - refundAdminFee);
  const returnCost =
    (input.returnRatePct / 100) * Math.max(0, sellingPrice - referralCreditedOnReturn);

  const totalMarketplaceFees = isFba
    ? referralFee + fulfillmentFee + inboundPlacementFee + lowInventoryFee + storageFee
    : referralFee;

  const totalCosts = isFba
    ? totalMarketplaceFees + landedCogs + ppcCost + returnCost
    : referralFee + fulfillmentFee + landedCogs + ppcCost + returnCost;

  const netProfit = sellingPrice - totalCosts;
  const netMarginPct = sellingPrice > 0 ? (netProfit / sellingPrice) * 100 : 0;
  const investmentBase = landedCogs + fulfillmentFee + inboundPlacementFee + storageFee;
  const roiPct = investmentBase > 0 ? (netProfit / investmentBase) * 100 : 0;
  const effectiveFeePct = sellingPrice > 0 ? (totalMarketplaceFees / sellingPrice) * 100 : 0;

  const monthlyRevenue = sellingPrice * input.monthlyUnits;
  const monthlyProfit = netProfit * input.monthlyUnits;
  const annualProfit = monthlyProfit * 12;

  return {
    mode,
    sellingPrice,
    referralRatePct,
    referralFee,
    minReferralApplied,
    fulfillmentFee,
    inboundPlacementFee,
    lowInventoryFee,
    monthlyStoragePerMonth,
    storageFee,
    landedCogs,
    ppcCost,
    refundAdminFee,
    returnCost,
    totalMarketplaceFees,
    totalCosts,
    netProfit,
    netMarginPct,
    roiPct,
    effectiveFeePct,
    monthlyRevenue,
    monthlyProfit,
    annualProfit,
  };
}

function solveMetricThreshold(
  input: FbaInput,
  size: SizeClassification,
  mode: FulfillmentMode,
  evalFn: (ch: ChannelBreakdown) => number,
  target: number,
): number | null {
  const catDef = CATEGORIES[input.category];
  const segments: Array<[number, number]> =
    input.category !== 'custom' && catDef.threshold !== undefined
      ? [
          [0.01, catDef.threshold],
          [catDef.threshold + 0.01, MAX_MONEY],
        ]
      : [[0.01, MAX_MONEY]];

  for (const [segMin, segMax] of segments) {
    const lowVal = evalFn(computeChannel(input, size, mode, segMin));
    const highVal = evalFn(computeChannel(input, size, mode, segMax));

    if (lowVal >= target - 1e-9) {
      return round2(segMin);
    }
    if (highVal < target - 1e-9) {
      continue;
    }

    let lo = segMin;
    let hi = segMax;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      const val = evalFn(computeChannel(input, size, mode, mid));
      if (val >= target) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    const candidate = Math.ceil(hi * 100 - 1e-9) / 100;
    const clamped = Math.min(segMax, Math.max(segMin, candidate));
    if (evalFn(computeChannel(input, size, mode, clamped)) >= target - 1e-6) {
      return round2(clamped);
    }
    const nextCent = round2(clamped + 0.01);
    if (nextCent <= segMax && evalFn(computeChannel(input, size, mode, nextCent)) >= target - 1e-6) {
      return nextCent;
    }
  }

  return null;
}

export function calculateFbaComparison(input: FbaInput): FbaComparisonResult | null {
  if (!isValidInput(input)) return null;
  const size = classifyFbaSize(input.lengthIn, input.widthIn, input.heightIn, input.weightLb);
  const fba = computeChannel(input, size, 'fba', input.sellingPrice);
  const fbm = computeChannel(input, size, 'fbm', input.sellingPrice);
  const breakEvenFba = solveMetricThreshold(input, size, 'fba', (c) => c.netProfit, 0);
  const breakEvenFbm = solveMetricThreshold(input, size, 'fbm', (c) => c.netProfit, 0);

  return {
    size,
    fba,
    fbm,
    profitDeltaFbaMinusFbm: fba.netProfit - fbm.netProfit,
    breakEvenFba,
    breakEvenFbm,
  };
}

export function solveTargetPrice(
  input: FbaInput,
  mode: FulfillmentMode,
  targetMode: TargetMode,
  targetValue: number,
): SolverResult {
  if (!isValidInput(input)) return { requiredPrice: null, projected: null };
  if (targetMode === 'profit' && !isFiniteInRange(targetValue, 0, MAX_MONEY)) {
    return { requiredPrice: null, projected: null };
  }
  if (targetMode === 'margin' && !isFiniteInRange(targetValue, 0, 95)) {
    return { requiredPrice: null, projected: null };
  }

  const size = classifyFbaSize(input.lengthIn, input.widthIn, input.heightIn, input.weightLb);
  const price = solveMetricThreshold(
    input,
    size,
    mode,
    targetMode === 'profit' ? (c) => c.netProfit : (c) => c.netMarginPct,
    targetValue,
  );
  if (price === null) {
    return { requiredPrice: null, projected: null };
  }
  return {
    requiredPrice: price,
    projected: computeChannel(input, size, mode, price),
  };
}

export function buildSensitivityCurve(
  input: FbaInput,
  steps = 25,
): SensitivityPoint[] {
  if (!isValidInput(input) || steps < 2) return [];
  const size = classifyFbaSize(input.lengthIn, input.widthIn, input.heightIn, input.weightLb);
  const baseBe = solveMetricThreshold(input, size, 'fba', (c) => c.netProfit, 0) ?? 10;
  const maxAnchor = Math.max(input.sellingPrice * 1.55, baseBe * 1.75, 25);
  const minPrice = Math.max(2, Math.floor(Math.min(input.sellingPrice * 0.45, baseBe * 0.6)));
  const maxPrice = Math.ceil(maxAnchor);

  const points: SensitivityPoint[] = [];
  for (let i = 0; i < steps; i++) {
    const price = round2(minPrice + ((maxPrice - minPrice) * i) / (steps - 1));
    const fba = computeChannel(input, size, 'fba', price);
    const fbm = computeChannel(input, size, 'fbm', price);
    points.push({
      price,
      fbaProfit: fba.netProfit,
      fbmProfit: fbm.netProfit,
      fbaMarginPct: fba.netMarginPct,
      fbmMarginPct: fbm.netMarginPct,
    });
  }
  return points;
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function buildFbaCsv(
  curve: SensitivityPoint[],
  ui: Record<string, string>,
): string {
  const header = [
    ui.colPrice,
    ui.colFbaProfit,
    ui.colFbaMargin,
    ui.colFbmProfit,
    ui.colFbmMargin,
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = curve.map((p) =>
    [
      p.price.toFixed(2),
      p.fbaProfit.toFixed(2),
      p.fbaMarginPct.toFixed(2) + '%',
      p.fbmProfit.toFixed(2),
      p.fbmMarginPct.toFixed(2) + '%',
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header, ...rows].join('\n');
}

export function buildSummaryText(
  result: FbaComparisonResult,
  activeMode: FulfillmentMode,
  tierLabel: string,
  ui: Record<string, string>,
): string {
  const ch = activeMode === 'fba' ? result.fba : result.fbm;
  const be = activeMode === 'fba' ? result.breakEvenFba : result.breakEvenFbm;
  const lines = [
    `${ui.modeLabel}: ${activeMode === 'fba' ? ui.modeFba : ui.modeFbm}`,
    `${ui.sizeTierLabel}: ${tierLabel}`,
    `${ui.dimWeightLabel}: ${result.size.dimWeightLb.toFixed(2)} lb | ${ui.shippingWeightLabel}: ${result.size.shippingWeightLb.toFixed(2)} lb`,
    `${ui.sellingPrice}: $${ch.sellingPrice.toFixed(2)}`,
    `${ui.referralFee} (${ch.referralRatePct.toFixed(1)}%): $${ch.referralFee.toFixed(2)}`,
    `${activeMode === 'fba' ? ui.fbaFulfillmentFee : ui.fbmFulfillmentCost}: $${ch.fulfillmentFee.toFixed(2)}`,
    `${ui.storageFee}: $${ch.storageFee.toFixed(2)}`,
    `${ui.landedCogsLabel}: $${ch.landedCogs.toFixed(2)}`,
    `${ui.ppcCost}: $${ch.ppcCost.toFixed(2)}`,
    `${ui.returnCost}: $${ch.returnCost.toFixed(2)}`,
    `${ui.netProfitLabel}: $${ch.netProfit.toFixed(2)} (${ch.netMarginPct.toFixed(2)}% | ROI ${ch.roiPct.toFixed(2)}%)`,
    `${ui.breakEvenPrice}: ${be !== null ? '$' + be.toFixed(2) : ui.notAvailable}`,
    `${ui.monthlyProfit}: $${ch.monthlyProfit.toFixed(2)} | ${ui.annualProfit}: $${ch.annualProfit.toFixed(2)}`,
  ];
  return lines.join('\n');
}
