export type PlatformId =
  | 'ebay'
  | 'poshmark'
  | 'depop'
  | 'mercari'
  | 'grailed'
  | 'etsy'
  | 'vinted'
  | 'facebook';

export type DepopMode = 'us' | 'legacy';
export type FacebookMode = 'shipped' | 'local';
export type PresetId = 'hoodie' | 'sneakers' | 'electronics' | 'tee';

export type SaleInput = {
  listPrice: number;
  itemCost: number;
  buyerShipping: number;
  sellerShippingCost: number;
  packagingCost: number;
  buyerSalesTaxPct: number;
  targetProfit: number;
};

export type FeeSettings = {
  // eBay
  ebayCategoryRatePct: number;
  ebayPromotedPct: number;
  ebayFixedFeeLow: number;
  ebayFixedFeeHigh: number;
  ebayIncludeTaxInFeeBase: boolean;
  // Poshmark
  poshShippingDiscount: number;
  // Depop
  depopMode: DepopMode;
  depopSellingFeePct: number;
  depopProcessingPct: number;
  depopProcessingFixed: number;
  depopBoosted: boolean;
  depopBoostPct: number;
  depopIncludeTaxInFeeBase: boolean;
  // Mercari
  mercariSellingFeePct: number;
  mercariProcessingPct: number;
  mercariProcessingFixed: number;
  mercariIncludeTaxInProcessing: boolean;
  // Grailed
  grailedCommissionPct: number;
  grailedProcessingPct: number;
  grailedProcessingFixed: number;
  grailedIncludeTaxInProcessing: boolean;
  // Etsy
  etsyListingFee: number;
  etsyTransactionPct: number;
  etsyProcessingPct: number;
  etsyProcessingFixed: number;
  etsyOffsiteAdsPct: number;
  etsyIncludeTaxInProcessing: boolean;
  // Facebook Marketplace
  fbMode: FacebookMode;
  fbSellingFeePct: number;
  fbMinFee: number;
};

export type PlatformResult = {
  id: PlatformId;
  grossRevenue: number;
  buyerTax: number;
  totalOrderBase: number;
  sellingFee: number;
  processingFee: number;
  fixedListingFee: number;
  adBoostFee: number;
  platformFees: number;
  shippingOutlay: number;
  packagingOutlay: number;
  totalShippingAndPackaging: number;
  itemCost: number;
  netProfit: number;
  profitMarginPct: number;
  roiOnCogsPct: number | null;
  effectiveFeePct: number;
  breakEvenPrice: number | null;
  targetListPrice: number | null;
  usesPrepaidBuyerLabel: boolean;
  isZeroFeePlatform: boolean;
  tierKey: string;
  rank: number;
  isWinner: boolean;
};

export type ComparisonResult = {
  input: SaleInput;
  platforms: PlatformResult[];
  winnerId: PlatformId;
  runnerUpId: PlatformId | null;
  profitSpread: number;
};

export type FeeErrorCode =
  | 'invalidNumber'
  | 'listPriceRange'
  | 'itemCostRange'
  | 'shippingRange'
  | 'packagingRange'
  | 'salesTaxRange'
  | 'targetProfitRange'
  | 'feeRateRange'
  | 'fixedFeeRange'
  | 'combinedRateTooHigh';

export type CalcResponse =
  | { ok: true; data: ComparisonResult }
  | { ok: false; error: FeeErrorCode };

export type PresetDefinition = {
  id: PresetId;
  input: SaleInput;
  ebayCategoryRatePct?: number;
};

export const PLATFORM_ORDER: readonly PlatformId[] = [
  'ebay',
  'poshmark',
  'depop',
  'mercari',
  'grailed',
  'etsy',
  'vinted',
  'facebook',
] as const;

export const LIMITS = {
  minListPrice: 0.01,
  maxListPrice: 100000,
  minItemCost: 0,
  maxItemCost: 100000,
  minShipping: 0,
  maxShipping: 1000,
  minPackaging: 0,
  maxPackaging: 500,
  minSalesTaxPct: 0,
  maxSalesTaxPct: 25,
  minTargetProfit: 0,
  maxTargetProfit: 100000,
  minFeePct: 0,
  maxFeePct: 50,
  minFixedFee: 0,
  maxFixedFee: 100,
} as const;

export const POSHMARK_DISCOUNT_OPTIONS = [0, 1.99, 2.96, 7.97] as const;
export const EBAY_CATEGORY_OPTIONS = [8, 12.35, 13.25, 15] as const;
export const ETSY_OFFSITE_ADS_OPTIONS = [0, 12, 15] as const;

export const DEFAULT_INPUT: SaleInput = {
  listPrice: 65,
  itemCost: 12,
  buyerShipping: 0,
  sellerShippingCost: 8.5,
  packagingCost: 0.75,
  buyerSalesTaxPct: 7.5,
  targetProfit: 35,
};

export const DEFAULT_SETTINGS: FeeSettings = {
  ebayCategoryRatePct: 13.25,
  ebayPromotedPct: 0,
  ebayFixedFeeLow: 0.3,
  ebayFixedFeeHigh: 0.4,
  ebayIncludeTaxInFeeBase: true,

  poshShippingDiscount: 0,

  depopMode: 'us',
  depopSellingFeePct: 10,
  depopProcessingPct: 3.3,
  depopProcessingFixed: 0.45,
  depopBoosted: false,
  depopBoostPct: 8,
  depopIncludeTaxInFeeBase: true,

  mercariSellingFeePct: 10,
  mercariProcessingPct: 2.9,
  mercariProcessingFixed: 0.5,
  mercariIncludeTaxInProcessing: true,

  grailedCommissionPct: 9,
  grailedProcessingPct: 3.49,
  grailedProcessingFixed: 0.49,
  grailedIncludeTaxInProcessing: true,

  etsyListingFee: 0.2,
  etsyTransactionPct: 6.5,
  etsyProcessingPct: 3.0,
  etsyProcessingFixed: 0.25,
  etsyOffsiteAdsPct: 0,
  etsyIncludeTaxInProcessing: true,

  fbMode: 'shipped',
  fbSellingFeePct: 10,
  fbMinFee: 0.8,
};

export const PRESETS: readonly PresetDefinition[] = [
  {
    id: 'hoodie',
    input: {
      listPrice: 65,
      itemCost: 12,
      buyerShipping: 0,
      sellerShippingCost: 8.5,
      packagingCost: 0.75,
      buyerSalesTaxPct: 7.5,
      targetProfit: 35,
    },
    ebayCategoryRatePct: 13.25,
  },
  {
    id: 'sneakers',
    input: {
      listPrice: 185,
      itemCost: 90,
      buyerShipping: 0,
      sellerShippingCost: 14,
      packagingCost: 1.5,
      buyerSalesTaxPct: 7.5,
      targetProfit: 50,
    },
    ebayCategoryRatePct: 8,
  },
  {
    id: 'electronics',
    input: {
      listPrice: 120,
      itemCost: 40,
      buyerShipping: 8,
      sellerShippingCost: 9.5,
      packagingCost: 1.25,
      buyerSalesTaxPct: 7.5,
      targetProfit: 45,
    },
    ebayCategoryRatePct: 13.25,
  },
  {
    id: 'tee',
    input: {
      listPrice: 14,
      itemCost: 3,
      buyerShipping: 0,
      sellerShippingCost: 4.5,
      packagingCost: 0.4,
      buyerSalesTaxPct: 7.5,
      targetProfit: 6,
    },
    ebayCategoryRatePct: 13.25,
  },
] as const;

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function ceil2(value: number): number {
  return Math.ceil((value - 1e-9) * 100) / 100;
}

function isFiniteInRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

export function validateInput(input: SaleInput, settings: FeeSettings): FeeErrorCode | null {
  const numericInputs = [
    input.listPrice,
    input.itemCost,
    input.buyerShipping,
    input.sellerShippingCost,
    input.packagingCost,
    input.buyerSalesTaxPct,
    input.targetProfit,
    settings.ebayCategoryRatePct,
    settings.ebayPromotedPct,
    settings.ebayFixedFeeLow,
    settings.ebayFixedFeeHigh,
    settings.poshShippingDiscount,
    settings.depopSellingFeePct,
    settings.depopProcessingPct,
    settings.depopProcessingFixed,
    settings.depopBoostPct,
    settings.mercariSellingFeePct,
    settings.mercariProcessingPct,
    settings.mercariProcessingFixed,
    settings.grailedCommissionPct,
    settings.grailedProcessingPct,
    settings.grailedProcessingFixed,
    settings.etsyListingFee,
    settings.etsyTransactionPct,
    settings.etsyProcessingPct,
    settings.etsyProcessingFixed,
    settings.etsyOffsiteAdsPct,
    settings.fbSellingFeePct,
    settings.fbMinFee,
  ];

  if (!numericInputs.every((v) => Number.isFinite(v))) {
    return 'invalidNumber';
  }
  if (!isFiniteInRange(input.listPrice, LIMITS.minListPrice, LIMITS.maxListPrice)) {
    return 'listPriceRange';
  }
  if (!isFiniteInRange(input.itemCost, LIMITS.minItemCost, LIMITS.maxItemCost)) {
    return 'itemCostRange';
  }
  if (
    !isFiniteInRange(input.buyerShipping, LIMITS.minShipping, LIMITS.maxShipping) ||
    !isFiniteInRange(input.sellerShippingCost, LIMITS.minShipping, LIMITS.maxShipping) ||
    !isFiniteInRange(settings.poshShippingDiscount, LIMITS.minShipping, LIMITS.maxShipping)
  ) {
    return 'shippingRange';
  }
  if (!isFiniteInRange(input.packagingCost, LIMITS.minPackaging, LIMITS.maxPackaging)) {
    return 'packagingRange';
  }
  if (!isFiniteInRange(input.buyerSalesTaxPct, LIMITS.minSalesTaxPct, LIMITS.maxSalesTaxPct)) {
    return 'salesTaxRange';
  }
  if (!isFiniteInRange(input.targetProfit, LIMITS.minTargetProfit, LIMITS.maxTargetProfit)) {
    return 'targetProfitRange';
  }

  const feeRates = [
    settings.ebayCategoryRatePct,
    settings.ebayPromotedPct,
    settings.depopSellingFeePct,
    settings.depopProcessingPct,
    settings.depopBoostPct,
    settings.mercariSellingFeePct,
    settings.mercariProcessingPct,
    settings.grailedCommissionPct,
    settings.grailedProcessingPct,
    settings.etsyTransactionPct,
    settings.etsyProcessingPct,
    settings.etsyOffsiteAdsPct,
    settings.fbSellingFeePct,
  ];
  if (!feeRates.every((r) => isFiniteInRange(r, LIMITS.minFeePct, LIMITS.maxFeePct))) {
    return 'feeRateRange';
  }

  const fixedFees = [
    settings.ebayFixedFeeLow,
    settings.ebayFixedFeeHigh,
    settings.depopProcessingFixed,
    settings.mercariProcessingFixed,
    settings.grailedProcessingFixed,
    settings.etsyListingFee,
    settings.etsyProcessingFixed,
    settings.fbMinFee,
  ];
  if (!fixedFees.every((f) => isFiniteInRange(f, LIMITS.minFixedFee, LIMITS.maxFixedFee))) {
    return 'fixedFeeRange';
  }

  // Guard against degenerate >= 100% effective take rate on any active platform.
  const taxMult = 1 + input.buyerSalesTaxPct / 100;
  const ebayRate =
    ((settings.ebayCategoryRatePct + settings.ebayPromotedPct) / 100) *
    (settings.ebayIncludeTaxInFeeBase ? taxMult : 1);
  const depopRate =
    ((settings.depopMode === 'legacy' ? settings.depopSellingFeePct : 0) +
      settings.depopProcessingPct +
      (settings.depopBoosted ? settings.depopBoostPct : 0)) /
      100 *
    (settings.depopIncludeTaxInFeeBase ? taxMult : 1);
  const mercariRate =
    settings.mercariSellingFeePct / 100 +
    (settings.mercariProcessingPct / 100) * (settings.mercariIncludeTaxInProcessing ? taxMult : 1);
  const grailedRate =
    settings.grailedCommissionPct / 100 +
    (settings.grailedProcessingPct / 100) * (settings.grailedIncludeTaxInProcessing ? taxMult : 1);
  const etsyRate =
    (settings.etsyTransactionPct + settings.etsyOffsiteAdsPct) / 100 +
    (settings.etsyProcessingPct / 100) * (settings.etsyIncludeTaxInProcessing ? taxMult : 1);
  const fbRate = settings.fbMode === 'shipped' ? settings.fbSellingFeePct / 100 : 0;

  if (
    ebayRate >= 0.99 ||
    depopRate >= 0.99 ||
    mercariRate >= 0.99 ||
    grailedRate >= 0.99 ||
    etsyRate >= 0.99 ||
    fbRate >= 0.99
  ) {
    return 'combinedRateTooHigh';
  }

  return null;
}

type CoreMetrics = {
  grossRevenue: number;
  buyerTax: number;
  totalOrderBase: number;
  sellingFee: number;
  processingFee: number;
  fixedListingFee: number;
  adBoostFee: number;
  platformFees: number;
  shippingOutlay: number;
  packagingOutlay: number;
  totalShippingAndPackaging: number;
  netProfit: number;
  usesPrepaidBuyerLabel: boolean;
  isZeroFeePlatform: boolean;
  tierKey: string;
};

function computePlatformCore(
  id: PlatformId,
  listPrice: number,
  input: SaleInput,
  settings: FeeSettings,
): CoreMetrics {
  const taxRate = input.buyerSalesTaxPct / 100;
  const subtotal = listPrice + input.buyerShipping;
  const buyerTax = round2(subtotal * taxRate);
  const totalOrderBase = round2(subtotal + buyerTax);

  let grossRevenue = round2(subtotal);
  let sellingFee = 0;
  let processingFee = 0;
  let fixedListingFee = 0;
  let adBoostFee = 0;
  let shippingOutlay = round2(input.sellerShippingCost);
  const packagingOutlay = round2(input.packagingCost);
  let usesPrepaidBuyerLabel = false;
  let isZeroFeePlatform = false;
  let tierKey = 'standard';

  switch (id) {
    case 'ebay': {
      const feeBase = settings.ebayIncludeTaxInFeeBase ? totalOrderBase : grossRevenue;
      const isLowTier = totalOrderBase <= 10;
      const fixedOrderFee = isLowTier ? settings.ebayFixedFeeLow : settings.ebayFixedFeeHigh;
      sellingFee = round2(feeBase * (settings.ebayCategoryRatePct / 100) + fixedOrderFee);
      adBoostFee = round2(feeBase * (settings.ebayPromotedPct / 100));
      tierKey = isLowTier ? 'ebayLowOrder' : 'ebayHighOrder';
      break;
    }
    case 'poshmark': {
      grossRevenue = round2(listPrice);
      usesPrepaidBuyerLabel = true;
      shippingOutlay = round2(settings.poshShippingDiscount);
      if (listPrice < 15) {
        sellingFee = 2.95;
        tierKey = 'poshFlatUnder15';
      } else {
        sellingFee = round2(listPrice * 0.2);
        tierKey = 'poshTwentyPct';
      }
      break;
    }
    case 'depop': {
      const taxBase = settings.depopIncludeTaxInFeeBase ? totalOrderBase : grossRevenue;
      sellingFee =
        settings.depopMode === 'legacy'
          ? round2(grossRevenue * (settings.depopSellingFeePct / 100))
          : 0;
      processingFee = round2(
        taxBase * (settings.depopProcessingPct / 100) + settings.depopProcessingFixed,
      );
      adBoostFee = settings.depopBoosted
        ? round2(taxBase * (settings.depopBoostPct / 100))
        : 0;
      tierKey = settings.depopMode === 'legacy' ? 'depopLegacy' : 'depopUsZero';
      break;
    }
    case 'mercari': {
      const procBase = settings.mercariIncludeTaxInProcessing ? totalOrderBase : grossRevenue;
      sellingFee = round2(grossRevenue * (settings.mercariSellingFeePct / 100));
      processingFee = round2(
        procBase * (settings.mercariProcessingPct / 100) + settings.mercariProcessingFixed,
      );
      tierKey = settings.mercariSellingFeePct === 0 ? 'mercariZeroFee' : 'mercariStandard';
      break;
    }
    case 'grailed': {
      const procBase = settings.grailedIncludeTaxInProcessing ? totalOrderBase : grossRevenue;
      sellingFee = round2(grossRevenue * (settings.grailedCommissionPct / 100));
      processingFee = round2(
        procBase * (settings.grailedProcessingPct / 100) + settings.grailedProcessingFixed,
      );
      tierKey = 'grailedStandard';
      break;
    }
    case 'etsy': {
      const procBase = settings.etsyIncludeTaxInProcessing ? totalOrderBase : grossRevenue;
      fixedListingFee = round2(settings.etsyListingFee);
      sellingFee = round2(grossRevenue * (settings.etsyTransactionPct / 100));
      processingFee = round2(
        procBase * (settings.etsyProcessingPct / 100) + settings.etsyProcessingFixed,
      );
      adBoostFee = round2(grossRevenue * (settings.etsyOffsiteAdsPct / 100));
      tierKey = settings.etsyOffsiteAdsPct > 0 ? 'etsyOffsiteAds' : 'etsyStandard';
      break;
    }
    case 'vinted': {
      grossRevenue = round2(listPrice);
      usesPrepaidBuyerLabel = true;
      isZeroFeePlatform = true;
      shippingOutlay = 0;
      tierKey = 'vintedZeroSeller';
      break;
    }
    case 'facebook': {
      if (settings.fbMode === 'local') {
        grossRevenue = round2(listPrice);
        usesPrepaidBuyerLabel = true;
        isZeroFeePlatform = true;
        shippingOutlay = 0;
        tierKey = 'fbLocalPickup';
      } else {
        const rawPct = grossRevenue * (settings.fbSellingFeePct / 100);
        const usesMin = rawPct < settings.fbMinFee;
        sellingFee = round2(Math.max(settings.fbMinFee, rawPct));
        tierKey = usesMin ? 'fbMinFeeTier' : 'fbShipped';
      }
      break;
    }
  }

  const platformFees = round2(sellingFee + processingFee + fixedListingFee);
  const totalShippingAndPackaging = round2(shippingOutlay + packagingOutlay);
  const netProfit = round2(
    grossRevenue - input.itemCost - platformFees - adBoostFee - totalShippingAndPackaging,
  );

  return {
    grossRevenue,
    buyerTax,
    totalOrderBase,
    sellingFee,
    processingFee,
    fixedListingFee,
    adBoostFee,
    platformFees,
    shippingOutlay,
    packagingOutlay,
    totalShippingAndPackaging,
    netProfit,
    usesPrepaidBuyerLabel,
    isZeroFeePlatform,
    tierKey,
  };
}

/**
 * Finds the exact smallest list price (to the penny) that yields netProfit >= targetProfit.
 * Handles piecewise cliffs (eBay $10 fixed-fee tier, Poshmark $15 flat-to-20% transition,
 * Facebook Marketplace minimum fee) with exact candidate evaluation + binary refinement.
 */
export function solveMinimumListPrice(
  id: PlatformId,
  input: SaleInput,
  settings: FeeSettings,
  targetProfit: number,
): number | null {
  const taxMult = 1 + input.buyerSalesTaxPct / 100;
  const b = input.buyerShipping;
  const baseNeeded = input.itemCost + input.packagingCost + targetProfit;

  const isFeasible = (price: number): boolean => {
    if (price < 0.01) return false;
    return computePlatformCore(id, price, input, settings).netProfit >= round2(targetProfit) - 1e-9;
  };

  const refineNear = (approx: number): number | null => {
    if (!Number.isFinite(approx)) return null;
    let candidate = Math.max(0.01, ceil2(approx));
    // Walk down up to 5 cents in case rounding favors a slightly lower price.
    for (let i = 0; i < 6; i++) {
      const prev = round2(candidate - 0.01);
      if (prev >= 0.01 && isFeasible(prev)) {
        candidate = prev;
      } else {
        break;
      }
    }
    // Walk up up to 10 cents if rounding pushed netProfit 1 cent below target.
    for (let i = 0; i < 12; i++) {
      if (isFeasible(candidate)) return round2(candidate);
      candidate = round2(candidate + 0.01);
    }
    return null;
  };

  const candidates: number[] = [];

  switch (id) {
    case 'ebay': {
      const r =
        ((settings.ebayCategoryRatePct + settings.ebayPromotedPct) / 100) *
        (settings.ebayIncludeTaxInFeeBase ? taxMult : 1);
      if (r >= 0.99) return null;
      const fixedCost = baseNeeded + input.sellerShippingCost;
      const lowP = (fixedCost + settings.ebayFixedFeeLow - b * (1 - r)) / (1 - r);
      const highP = (fixedCost + settings.ebayFixedFeeHigh - b * (1 - r)) / (1 - r);
      candidates.push(lowP, highP);
      // Also check just past the $10 total-order boundary if lowP wasn't feasible.
      const boundary = Math.max(0.01, ceil2(10 / taxMult - b + 0.01));
      candidates.push(boundary);
      break;
    }
    case 'poshmark': {
      const fixedCost = baseNeeded + settings.poshShippingDiscount;
      const under15 = fixedCost + 2.95;
      if (under15 < 15) {
        candidates.push(under15);
      }
      candidates.push(14.99);
      const over15 = fixedCost / 0.8;
      candidates.push(Math.max(15, over15));
      break;
    }
    case 'depop': {
      const baseRate = settings.depopMode === 'legacy' ? settings.depopSellingFeePct / 100 : 0;
      const taxBaseMult = settings.depopIncludeTaxInFeeBase ? taxMult : 1;
      const procRate = (settings.depopProcessingPct / 100) * taxBaseMult;
      const boostRate = settings.depopBoosted ? (settings.depopBoostPct / 100) * taxBaseMult : 0;
      const totalRate = baseRate + procRate + boostRate;
      if (totalRate >= 0.99) return null;
      const fixedCost = baseNeeded + input.sellerShippingCost + settings.depopProcessingFixed;
      candidates.push(fixedCost / (1 - totalRate) - b);
      break;
    }
    case 'mercari': {
      const r =
        settings.mercariSellingFeePct / 100 +
        (settings.mercariProcessingPct / 100) *
          (settings.mercariIncludeTaxInProcessing ? taxMult : 1);
      if (r >= 0.99) return null;
      const fixedCost = baseNeeded + input.sellerShippingCost + settings.mercariProcessingFixed;
      candidates.push(fixedCost / (1 - r) - b);
      break;
    }
    case 'grailed': {
      const r =
        settings.grailedCommissionPct / 100 +
        (settings.grailedProcessingPct / 100) *
          (settings.grailedIncludeTaxInProcessing ? taxMult : 1);
      if (r >= 0.99) return null;
      const fixedCost = baseNeeded + input.sellerShippingCost + settings.grailedProcessingFixed;
      candidates.push(fixedCost / (1 - r) - b);
      break;
    }
    case 'etsy': {
      const r =
        (settings.etsyTransactionPct + settings.etsyOffsiteAdsPct) / 100 +
        (settings.etsyProcessingPct / 100) * (settings.etsyIncludeTaxInProcessing ? taxMult : 1);
      if (r >= 0.99) return null;
      const fixedCost =
        baseNeeded +
        input.sellerShippingCost +
        settings.etsyListingFee +
        settings.etsyProcessingFixed;
      candidates.push(fixedCost / (1 - r) - b);
      break;
    }
    case 'vinted': {
      candidates.push(baseNeeded);
      break;
    }
    case 'facebook': {
      if (settings.fbMode === 'local') {
        candidates.push(baseNeeded);
      } else {
        const r = settings.fbSellingFeePct / 100;
        if (r >= 0.99) return null;
        const fixedCost = baseNeeded + input.sellerShippingCost;
        candidates.push(fixedCost + settings.fbMinFee - b);
        candidates.push(fixedCost / (1 - r) - b);
      }
      break;
    }
  }

  let best: number | null = null;
  for (const raw of candidates) {
    const refined = refineNear(raw);
    if (refined !== null && (best === null || refined < best)) {
      best = refined;
    }
  }
  return best;
}

export function evaluatePlatform(
  id: PlatformId,
  input: SaleInput,
  settings: FeeSettings,
): Omit<PlatformResult, 'rank' | 'isWinner'> {
  const core = computePlatformCore(id, input.listPrice, input, settings);
  const profitMarginPct =
    core.grossRevenue > 0 ? round2((core.netProfit / core.grossRevenue) * 100) : 0;
  const roiOnCogsPct =
    input.itemCost > 0 ? round2((core.netProfit / input.itemCost) * 100) : null;
  const effectiveFeePct =
    core.grossRevenue > 0
      ? round2(((core.platformFees + core.adBoostFee) / core.grossRevenue) * 100)
      : 0;
  const breakEvenPrice = solveMinimumListPrice(id, input, settings, 0);
  const targetListPrice = solveMinimumListPrice(id, input, settings, input.targetProfit);

  return {
    id,
    grossRevenue: core.grossRevenue,
    buyerTax: core.buyerTax,
    totalOrderBase: core.totalOrderBase,
    sellingFee: core.sellingFee,
    processingFee: core.processingFee,
    fixedListingFee: core.fixedListingFee,
    adBoostFee: core.adBoostFee,
    platformFees: core.platformFees,
    shippingOutlay: core.shippingOutlay,
    packagingOutlay: core.packagingOutlay,
    totalShippingAndPackaging: core.totalShippingAndPackaging,
    itemCost: round2(input.itemCost),
    netProfit: core.netProfit,
    profitMarginPct,
    roiOnCogsPct,
    effectiveFeePct,
    breakEvenPrice,
    targetListPrice,
    usesPrepaidBuyerLabel: core.usesPrepaidBuyerLabel,
    isZeroFeePlatform: core.isZeroFeePlatform,
    tierKey: core.tierKey,
  };
}

export function calculateComparison(
  input: SaleInput,
  settings: FeeSettings = DEFAULT_SETTINGS,
  options?: { includeZeroFeeInRanking?: boolean },
): CalcResponse {
  const error = validateInput(input, settings);
  if (error) {
    return { ok: false, error };
  }

  const evaluated = PLATFORM_ORDER.map((id) => evaluatePlatform(id, input, settings));
  evaluated.sort((a, b) => {
    if (b.netProfit !== a.netProfit) return b.netProfit - a.netProfit;
    if (a.platformFees + a.adBoostFee !== b.platformFees + b.adBoostFee) {
      return a.platformFees + a.adBoostFee - (b.platformFees + b.adBoostFee);
    }
    return PLATFORM_ORDER.indexOf(a.id) - PLATFORM_ORDER.indexOf(b.id);
  });

  const includeZero = options?.includeZeroFeeInRanking ?? true;
  const winnerPool = includeZero
    ? evaluated
    : evaluated.filter((row) => !row.isZeroFeePlatform);
  const winnerId = (winnerPool[0] ?? evaluated[0]).id;
  const runnerUpId = (winnerPool[1] ?? evaluated[1])?.id ?? null;

  const winnerRow = evaluated.find((r) => r.id === winnerId) ?? evaluated[0];
  const worstRow = evaluated[evaluated.length - 1];
  const profitSpread = round2(winnerRow.netProfit - worstRow.netProfit);

  const platforms: PlatformResult[] = evaluated.map((row, idx) => ({
    ...row,
    rank: idx + 1,
    isWinner: row.id === winnerId,
  }));

  return {
    ok: true,
    data: {
      input,
      platforms,
      winnerId,
      runnerUpId,
      profitSpread,
    },
  };
}

export type CsvLabels = {
  platform: string;
  revenue: string;
  platformFees: string;
  adBoost: string;
  shippingPack: string;
  itemCost: string;
  netProfit: string;
  marginPct: string;
  roiPct: string;
  effectiveFeePct: string;
  breakEven: string;
  targetPrice: string;
};

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildComparisonCsv(
  platforms: readonly PlatformResult[],
  platformNames: Record<PlatformId, string>,
  labels: CsvLabels,
): string {
  const header = [
    labels.platform,
    labels.revenue,
    labels.platformFees,
    labels.adBoost,
    labels.shippingPack,
    labels.itemCost,
    labels.netProfit,
    labels.marginPct,
    labels.roiPct,
    labels.effectiveFeePct,
    labels.breakEven,
    labels.targetPrice,
  ].map(escapeCsvCell);

  const rows = platforms.map((row) =>
    [
      platformNames[row.id],
      row.grossRevenue.toFixed(2),
      row.platformFees.toFixed(2),
      row.adBoostFee.toFixed(2),
      row.totalShippingAndPackaging.toFixed(2),
      row.itemCost.toFixed(2),
      row.netProfit.toFixed(2),
      row.profitMarginPct.toFixed(1),
      row.roiOnCogsPct === null ? '' : row.roiOnCogsPct.toFixed(1),
      row.effectiveFeePct.toFixed(1),
      row.breakEvenPrice === null ? '' : row.breakEvenPrice.toFixed(2),
      row.targetListPrice === null ? '' : row.targetListPrice.toFixed(2),
    ].map(escapeCsvCell),
  );

  return [header, ...rows].map((cols) => cols.join(',')).join('\n');
}

export function buildComparisonSummary(
  result: ComparisonResult,
  platformNames: Record<PlatformId, string>,
  labels: {
    header: string;
    winner: string;
    netProfit: string;
    fees: string;
    targetLabel: string;
    targetPrefix: string;
  },
): string {
  const winner = result.platforms.find((p) => p.isWinner) ?? result.platforms[0];
  const lines = [
    labels.header,
    `${labels.winner}: ${platformNames[winner.id]} ($${winner.netProfit.toFixed(2)})`,
    '---',
    ...result.platforms.map((row) => {
      const target =
        row.targetListPrice !== null
          ? ` | ${labels.targetPrefix} $${row.targetListPrice.toFixed(2)}`
          : '';
      return `#${row.rank} ${platformNames[row.id]}: ${labels.netProfit} $${row.netProfit.toFixed(2)} (${row.profitMarginPct.toFixed(1)}%) | ${labels.fees} $${(row.platformFees + row.adBoostFee).toFixed(2)}${target}`;
    }),
    `(${labels.targetLabel}: $${result.input.targetProfit.toFixed(2)})`,
  ];
  return lines.join('\n');
}
