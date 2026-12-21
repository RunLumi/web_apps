export type StoreId = 'apple' | 'google' | 'web';
export type ProgramTier = 'standard' | 'sbp';
export type RevenueStream = 'paid' | 'iap' | 'subscription';
export type TaxMode = 'inclusive' | 'exclusive';
export type TaxPresetId = 'us' | 'eu' | 'uk' | 'jp' | 'vn' | 'au' | 'custom';
export type WebFeePresetId = 'stripe' | 'mor' | 'custom';
export type PresetId = 'crossover-sub' | 'indie-paid' | 'indie-sub-eu' | 'scale-30';
export type PeriodView = 'monthly' | 'annual';

export const SBP_THRESHOLD_USD = 1_000_000;
export const APPLE_STANDARD_RATE = 0.3;
export const APPLE_SBP_RATE = 0.15;
export const APPLE_SUB_Y2_RATE = 0.15;
export const GOOGLE_STANDARD_RATE = 0.3;
export const GOOGLE_SBP_RATE = 0.15;
export const GOOGLE_SUB_RATE = 0.15;

export const APPLE_EU_STANDARD_RATE = 0.17;
export const APPLE_EU_SBP_RATE = 0.1;
export const APPLE_EU_PAYMENT_FEE = 0.03;
export const APPLE_EU_CTF_FREE_INSTALLS = 1_000_000;
export const GOOGLE_EU_ALT_BILLING_DISCOUNT = 0.04;

export const BOUNDS = {
  minPrice: 0.01,
  maxPrice: 100_000,
  minMonthlyUnits: 1,
  maxMonthlyUnits: 100_000_000,
  minTaxRatePct: 0,
  maxTaxRatePct: 40,
  minRefundRatePct: 0,
  maxRefundRatePct: 30,
  minPct: 0,
  maxPct: 100,
  minWebPct: 0,
  maxWebPct: 30,
  minWebFixed: 0,
  maxWebFixed: 50,
  minTargetNet: 0.01,
  maxTargetNet: 100_000,
  minEuSharePct: 0,
  maxEuSharePct: 100,
  minEuFirstInstalls: 0,
  maxEuFirstInstalls: 100_000_000,
  minCtfUsd: 0,
  maxCtfUsd: 5,
} as const;

export const TAX_PRESETS: Record<TaxPresetId, { ratePct: number; mode: TaxMode }> = {
  us: { ratePct: 0, mode: 'exclusive' },
  eu: { ratePct: 21, mode: 'inclusive' },
  uk: { ratePct: 20, mode: 'inclusive' },
  jp: { ratePct: 10, mode: 'inclusive' },
  vn: { ratePct: 10, mode: 'inclusive' },
  au: { ratePct: 10, mode: 'inclusive' },
  custom: { ratePct: 15, mode: 'inclusive' },
};

export const TAX_PRESET_ORDER: readonly TaxPresetId[] = [
  'us',
  'eu',
  'uk',
  'jp',
  'vn',
  'au',
  'custom',
];

export const WEB_FEE_PRESETS: Record<'stripe' | 'mor', { pct: number; fixed: number }> = {
  stripe: { pct: 2.9, fixed: 0.3 },
  mor: { pct: 5.0, fixed: 0.5 },
};

export const PRESET_ORDER: readonly PresetId[] = [
  'crossover-sub',
  'indie-paid',
  'indie-sub-eu',
  'scale-30',
];

export type CalculatorInput = {
  unitPrice: number;
  monthlyUnits: number;
  revenueStream: RevenueStream;
  programTier: ProgramTier;
  year2SharePct: number;
  annualRenewalRetentionPct: number;
  taxPreset: TaxPresetId;
  taxMode: TaxMode;
  taxRatePct: number;
  refundRatePct: number;
  webFeePreset: WebFeePresetId;
  webFeePct: number;
  webFixedFee: number;
  enableEuTerms: boolean;
  euSharePct: number;
  euAnnualFirstInstalls: number;
  euCtfPerInstallUsd: number;
  appleEuUseApplePayment: boolean;
  googleEuAltBilling: boolean;
  targetNetPerSale: number;
};

export const DEFAULT_INPUT: CalculatorInput = {
  unitPrice: 10,
  monthlyUnits: 10_000,
  revenueStream: 'subscription',
  programTier: 'sbp',
  year2SharePct: 40,
  annualRenewalRetentionPct: 55,
  taxPreset: 'us',
  taxMode: 'exclusive',
  taxRatePct: 0,
  refundRatePct: 3,
  webFeePreset: 'stripe',
  webFeePct: 2.9,
  webFixedFee: 0.3,
  enableEuTerms: false,
  euSharePct: 25,
  euAnnualFirstInstalls: 0,
  euCtfPerInstallUsd: 0.54,
  appleEuUseApplePayment: true,
  googleEuAltBilling: false,
  targetNetPerSale: 7,
};

export const PRESETS: Record<PresetId, Partial<CalculatorInput>> = {
  'crossover-sub': {
    unitPrice: 10,
    monthlyUnits: 10_000,
    revenueStream: 'subscription',
    programTier: 'sbp',
    year2SharePct: 40,
    annualRenewalRetentionPct: 55,
    taxPreset: 'us',
    taxMode: 'exclusive',
    taxRatePct: 0,
    refundRatePct: 3,
    webFeePreset: 'stripe',
    webFeePct: 2.9,
    webFixedFee: 0.3,
    enableEuTerms: false,
  },
  'indie-paid': {
    unitPrice: 4.99,
    monthlyUnits: 2_000,
    revenueStream: 'paid',
    programTier: 'sbp',
    year2SharePct: 0,
    annualRenewalRetentionPct: 0,
    taxPreset: 'us',
    taxMode: 'exclusive',
    taxRatePct: 0,
    refundRatePct: 2,
    webFeePreset: 'stripe',
    webFeePct: 2.9,
    webFixedFee: 0.3,
    enableEuTerms: false,
  },
  'indie-sub-eu': {
    unitPrice: 9.99,
    monthlyUnits: 1_200,
    revenueStream: 'subscription',
    programTier: 'sbp',
    year2SharePct: 40,
    annualRenewalRetentionPct: 60,
    taxPreset: 'eu',
    taxMode: 'inclusive',
    taxRatePct: 21,
    refundRatePct: 3,
    webFeePreset: 'mor',
    webFeePct: 5.0,
    webFixedFee: 0.5,
    enableEuTerms: false,
  },
  'scale-30': {
    unitPrice: 19.99,
    monthlyUnits: 15_000,
    revenueStream: 'subscription',
    programTier: 'standard',
    year2SharePct: 55,
    annualRenewalRetentionPct: 65,
    taxPreset: 'uk',
    taxMode: 'inclusive',
    taxRatePct: 20,
    refundRatePct: 2.5,
    webFeePreset: 'stripe',
    webFeePct: 2.9,
    webFixedFee: 0.3,
    enableEuTerms: false,
  },
};

export type ValidationErrorKey =
  | 'errUnitPrice'
  | 'errMonthlyUnits'
  | 'errTaxRate'
  | 'errRefundRate'
  | 'errYear2Share'
  | 'errRetention'
  | 'errWebFeePct'
  | 'errWebFixedFee'
  | 'errTargetNet'
  | 'errEuShare'
  | 'errEuInstalls'
  | 'errEuCtf';

export function validateInput(input: CalculatorInput): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];
  if (!Number.isFinite(input.unitPrice) || input.unitPrice < BOUNDS.minPrice || input.unitPrice > BOUNDS.maxPrice) {
    errors.push('errUnitPrice');
  }
  if (
    !Number.isFinite(input.monthlyUnits) ||
    input.monthlyUnits < BOUNDS.minMonthlyUnits ||
    input.monthlyUnits > BOUNDS.maxMonthlyUnits
  ) {
    errors.push('errMonthlyUnits');
  }
  if (!Number.isFinite(input.taxRatePct) || input.taxRatePct < BOUNDS.minTaxRatePct || input.taxRatePct > BOUNDS.maxTaxRatePct) {
    errors.push('errTaxRate');
  }
  if (
    !Number.isFinite(input.refundRatePct) ||
    input.refundRatePct < BOUNDS.minRefundRatePct ||
    input.refundRatePct > BOUNDS.maxRefundRatePct
  ) {
    errors.push('errRefundRate');
  }
  if (!Number.isFinite(input.year2SharePct) || input.year2SharePct < BOUNDS.minPct || input.year2SharePct > BOUNDS.maxPct) {
    errors.push('errYear2Share');
  }
  if (
    !Number.isFinite(input.annualRenewalRetentionPct) ||
    input.annualRenewalRetentionPct < BOUNDS.minPct ||
    input.annualRenewalRetentionPct > BOUNDS.maxPct
  ) {
    errors.push('errRetention');
  }
  if (!Number.isFinite(input.webFeePct) || input.webFeePct < BOUNDS.minWebPct || input.webFeePct > BOUNDS.maxWebPct) {
    errors.push('errWebFeePct');
  }
  if (!Number.isFinite(input.webFixedFee) || input.webFixedFee < BOUNDS.minWebFixed || input.webFixedFee > BOUNDS.maxWebFixed) {
    errors.push('errWebFixedFee');
  }
  if (
    !Number.isFinite(input.targetNetPerSale) ||
    input.targetNetPerSale < BOUNDS.minTargetNet ||
    input.targetNetPerSale > BOUNDS.maxTargetNet
  ) {
    errors.push('errTargetNet');
  }
  if (!Number.isFinite(input.euSharePct) || input.euSharePct < BOUNDS.minEuSharePct || input.euSharePct > BOUNDS.maxEuSharePct) {
    errors.push('errEuShare');
  }
  if (
    !Number.isFinite(input.euAnnualFirstInstalls) ||
    input.euAnnualFirstInstalls < BOUNDS.minEuFirstInstalls ||
    input.euAnnualFirstInstalls > BOUNDS.maxEuFirstInstalls
  ) {
    errors.push('errEuInstalls');
  }
  if (!Number.isFinite(input.euCtfPerInstallUsd) || input.euCtfPerInstallUsd < BOUNDS.minCtfUsd || input.euCtfPerInstallUsd > BOUNDS.maxCtfUsd) {
    errors.push('errEuCtf');
  }
  return errors;
}

export type UnitEconomics = {
  listPrice: number;
  consumerPrice: number;
  taxableBase: number;
  taxPerUnit: number;
};

export function computeUnitEconomics(unitPrice: number, taxMode: TaxMode, taxRatePct: number): UnitEconomics {
  const rate = Math.max(0, taxRatePct) / 100;
  if (taxMode === 'inclusive') {
    const taxableBase = rate > 0 ? unitPrice / (1 + rate) : unitPrice;
    return {
      listPrice: unitPrice,
      consumerPrice: unitPrice,
      taxableBase,
      taxPerUnit: unitPrice - taxableBase,
    };
  }
  const taxPerUnit = unitPrice * rate;
  return {
    listPrice: unitPrice,
    consumerPrice: unitPrice + taxPerUnit,
    taxableBase: unitPrice,
    taxPerUnit,
  };
}

export type PeriodBreakdown = {
  units: number;
  consumerGross: number;
  refundsTotal: number;
  taxesRemitted: number;
  preTaxGross: number;
  netProceedsBase: number;
  commissionFee: number;
  extraFee: number;
  totalFees: number;
  netPayout: number;
  effectiveTakeRatePct: number;
  keepShareOfGrossPct: number;
};

export type MonthlyCommissionPoint = {
  month: number;
  monthlyBase: number;
  cumulativeBase: number;
  tier1Amount: number;
  tier2Amount: number;
  fee: number;
  effectiveRatePct: number;
  crossedThreshold: boolean;
};

export type StoreBreakdown = {
  store: StoreId;
  monthly: PeriodBreakdown;
  annual: PeriodBreakdown;
  crossoverMonth: number | null;
  tier1AnnualBase: number;
  tier2AnnualBase: number;
  tier1AnnualFee: number;
  tier2AnnualFee: number;
  marginalRateBelow1M: number;
  marginalRateAbove1M: number;
  monthlySchedule: MonthlyCommissionPoint[];
};

export type CohortProjection = {
  currentActivePayers: number;
  retainedYear2Payers: number;
  retainedYear2AnnualGross: number;
  retainedYear2AnnualNetBase: number;
};

export type ReversePriceRow = {
  store: StoreId;
  labelKey: 'tierLabelApple30' | 'tierLabelApple15' | 'tierLabelGoogle30' | 'tierLabelGoogle15' | 'tierLabelWeb';
  effectiveRatePct: number;
  fixedFee: number;
  taxableBaseNeeded: number;
  listPriceNeeded: number;
  consumerPriceNeeded: number;
  suggestedTierPrice: number;
  expectedNetAfterRefunds: number;
};

export type FeeCurvePoint = {
  annualBaseUsd: number;
  appleRatePct: number;
  googleRatePct: number;
  webRatePct: number;
};

export type CalculationResult = {
  unit: UnitEconomics;
  stores: Record<StoreId, StoreBreakdown>;
  appleStandardAnnualFee: number;
  appleSbpAnnualSavings: number;
  googleVsAppleAnnualDiff: number;
  webVsAppleAnnualDiff: number;
  bestStore: StoreId;
  cohort: CohortProjection;
  reversePrices: ReversePriceRow[];
  feeCurve: FeeCurvePoint[];
};

/**
 * Returns the blended commission rate for a dollar of net pre-tax proceeds
 * for Apple or Google, given whether it falls inside the <= $1M tier or > $1M tier.
 */
function getStoreBlendedRate(
  store: 'apple' | 'google',
  input: CalculatorInput,
  inTier1: boolean,
): number {
  const y2Share = input.revenueStream === 'subscription' ? input.year2SharePct / 100 : 0;
  const y1Share = 1 - y2Share;

  const isSbpEligible = input.programTier === 'sbp' && inTier1;
  const euShare = input.enableEuTerms ? input.euSharePct / 100 : 0;
  const rowShare = 1 - euShare;

  if (store === 'apple') {
    const rowY1 = isSbpEligible ? APPLE_SBP_RATE : APPLE_STANDARD_RATE;
    const rowY2 = APPLE_SUB_Y2_RATE;
    const rowBlended = y1Share * rowY1 + y2Share * rowY2;

    if (!input.enableEuTerms || euShare <= 0) return rowBlended;

    // Apple EU DMA alternative business terms:
    // 10% (SBP) or 17% (standard) reduced commission (+ 3% if using Apple IAP processing)
    // For Year-2+ subs under EU alternative terms, rate is 10% (+ 3% payment fee if using Apple).
    const paymentFee = input.appleEuUseApplePayment ? APPLE_EU_PAYMENT_FEE : 0;
    const euY1 = (isSbpEligible ? APPLE_EU_SBP_RATE : APPLE_EU_STANDARD_RATE) + paymentFee;
    const euY2 = APPLE_EU_SBP_RATE + paymentFee;
    const euBlended = y1Share * euY1 + y2Share * euY2;

    return rowShare * rowBlended + euShare * euBlended;
  }

  // Google Play: ALL auto-renewable subscriptions are 15% from Day 1.
  const baseNonSub = isSbpEligible ? GOOGLE_SBP_RATE : GOOGLE_STANDARD_RATE;
  const rowBlended =
    input.revenueStream === 'subscription'
      ? GOOGLE_SUB_RATE
      : baseNonSub;

  if (!input.enableEuTerms || euShare <= 0) return rowBlended;

  // Google User Choice / Alternative billing discount (typically 4% reduction on service fee,
  // while developer pays their own payment processing fee configured in webFeePct).
  if (!input.googleEuAltBilling) return rowBlended;
  const euDiscountedStoreRate = Math.max(0, rowBlended - GOOGLE_EU_ALT_BILLING_DISCOUNT);
  const euWithOwnProcessor = euDiscountedStoreRate + input.webFeePct / 100;
  return rowShare * rowBlended + euShare * euWithOwnProcessor;
}

function computeAnnualExtraFee(store: StoreId, input: CalculatorInput): number {
  if (store !== 'apple' || !input.enableEuTerms) return 0;
  const billableInstalls = Math.max(0, input.euAnnualFirstInstalls - APPLE_EU_CTF_FREE_INSTALLS);
  return billableInstalls * input.euCtfPerInstallUsd;
}

function computeStoreCommissionAnnual(
  store: StoreId,
  annualNetBase: number,
  annualConsumerGross: number,
  annualUnits: number,
  input: CalculatorInput,
): {
  annualCommission: number;
  annualExtra: number;
  crossoverMonth: number | null;
  tier1Base: number;
  tier2Base: number;
  tier1Fee: number;
  tier2Fee: number;
  rateBelow1M: number;
  rateAbove1M: number;
  monthlySchedule: MonthlyCommissionPoint[];
} {
  const monthlyBase = annualNetBase / 12;

  if (store === 'web') {
    const rate = input.webFeePct / 100;
    // Direct web processors (e.g., Stripe) retain processing fees on gross charges.
    const annualCommission = annualConsumerGross * rate + annualUnits * input.webFixedFee;
    const effective = annualNetBase > 0 ? annualCommission / annualNetBase : 0;
    const monthlySchedule: MonthlyCommissionPoint[] = Array.from({ length: 12 }, (_, idx) => ({
      month: idx + 1,
      monthlyBase,
      cumulativeBase: monthlyBase * (idx + 1),
      tier1Amount: monthlyBase,
      tier2Amount: 0,
      fee: annualCommission / 12,
      effectiveRatePct: effective * 100,
      crossedThreshold: false,
    }));
    return {
      annualCommission,
      annualExtra: 0,
      crossoverMonth: null,
      tier1Base: annualNetBase,
      tier2Base: 0,
      tier1Fee: annualCommission,
      tier2Fee: 0,
      rateBelow1M: effective,
      rateAbove1M: effective,
      monthlySchedule,
    };
  }

  const rateBelow1M = getStoreBlendedRate(store, input, true);
  const rateAbove1M = getStoreBlendedRate(store, input, false);
  const annualExtra = computeAnnualExtraFee(store, input);

  let cumulative = 0;
  let crossoverMonth: number | null = null;
  let tier1Base = 0;
  let tier2Base = 0;
  let tier1Fee = 0;
  let tier2Fee = 0;
  const monthlySchedule: MonthlyCommissionPoint[] = [];

  for (let m = 1; m <= 12; m++) {
    const remaining = Math.max(0, SBP_THRESHOLD_USD - cumulative);
    const t1 = Math.min(monthlyBase, remaining);
    const t2 = monthlyBase - t1;
    const crossed = crossoverMonth === null && cumulative + monthlyBase > SBP_THRESHOLD_USD;
    if (crossed) crossoverMonth = m;

    const fee = t1 * rateBelow1M + t2 * rateAbove1M;
    tier1Base += t1;
    tier2Base += t2;
    tier1Fee += t1 * rateBelow1M;
    tier2Fee += t2 * rateAbove1M;
    cumulative += monthlyBase;

    monthlySchedule.push({
      month: m,
      monthlyBase,
      cumulativeBase: cumulative,
      tier1Amount: t1,
      tier2Amount: t2,
      fee,
      effectiveRatePct: monthlyBase > 0 ? (fee / monthlyBase) * 100 : 0,
      crossedThreshold: crossed,
    });
  }

  // Only mark crossover as meaningful if the store actually has a rate jump above $1M
  const meaningfulCrossover = Math.abs(rateAbove1M - rateBelow1M) > 1e-6 ? crossoverMonth : null;

  return {
    annualCommission: tier1Fee + tier2Fee,
    annualExtra,
    crossoverMonth: meaningfulCrossover,
    tier1Base,
    tier2Base,
    tier1Fee,
    tier2Fee,
    rateBelow1M,
    rateAbove1M,
    monthlySchedule,
  };
}

function buildPeriodBreakdown(
  units: number,
  consumerGross: number,
  refundsTotal: number,
  taxesRemitted: number,
  preTaxGross: number,
  netProceedsBase: number,
  commissionFee: number,
  extraFee: number,
): PeriodBreakdown {
  const totalFees = commissionFee + extraFee;
  const netPayout = consumerGross - refundsTotal - taxesRemitted - totalFees;
  const effectiveTakeRatePct = netProceedsBase > 0 ? (totalFees / netProceedsBase) * 100 : 0;
  const keepShareOfGrossPct = consumerGross > 0 ? (netPayout / consumerGross) * 100 : 0;
  return {
    units,
    consumerGross,
    refundsTotal,
    taxesRemitted,
    preTaxGross,
    netProceedsBase,
    commissionFee,
    extraFee,
    totalFees,
    netPayout,
    effectiveTakeRatePct,
    keepShareOfGrossPct,
  };
}

function suggestPsychologicalPrice(exactPrice: number): number {
  if (!Number.isFinite(exactPrice) || exactPrice <= 0) return 0;
  if (exactPrice < 1) return Math.ceil(exactPrice * 100) / 100;
  const floored = Math.floor(exactPrice);
  const candidate = floored + 0.99;
  if (candidate + 1e-9 >= exactPrice) return Number(candidate.toFixed(2));
  return Number((floored + 1.99).toFixed(2));
}

export function computeReverseTargetNet(input: CalculatorInput): ReversePriceRow[] {
  const target = input.targetNetPerSale;
  const taxRate = Math.max(0, input.taxRatePct) / 100;
  const refundRate = Math.max(0, input.refundRatePct) / 100;

  const specs: Array<{
    store: StoreId;
    labelKey: ReversePriceRow['labelKey'];
    feeRate: number;
    fixedFee: number;
    applyFeeOnGrossTaxed: boolean;
  }> = [
    { store: 'apple', labelKey: 'tierLabelApple30', feeRate: APPLE_STANDARD_RATE, fixedFee: 0, applyFeeOnGrossTaxed: false },
    { store: 'apple', labelKey: 'tierLabelApple15', feeRate: APPLE_SBP_RATE, fixedFee: 0, applyFeeOnGrossTaxed: false },
    { store: 'google', labelKey: 'tierLabelGoogle30', feeRate: GOOGLE_STANDARD_RATE, fixedFee: 0, applyFeeOnGrossTaxed: false },
    { store: 'google', labelKey: 'tierLabelGoogle15', feeRate: GOOGLE_SBP_RATE, fixedFee: 0, applyFeeOnGrossTaxed: false },
    {
      store: 'web',
      labelKey: 'tierLabelWeb',
      feeRate: input.webFeePct / 100,
      fixedFee: input.webFixedFee,
      applyFeeOnGrossTaxed: true,
    },
  ];

  return specs.map((spec) => {
    // For stores, commission is charged on taxableBase (pre-tax).
    // For web processors, % fee applies on consumerPrice = taxableBase * (1 + taxRate).
    const denom = spec.applyFeeOnGrossTaxed
      ? 1 - spec.feeRate * (1 + taxRate)
      : 1 - spec.feeRate;
    const safeDenom = Math.max(0.05, denom);
    const taxableBaseNeeded = (target + spec.fixedFee) / safeDenom;
    const consumerPriceNeeded = taxableBaseNeeded * (1 + taxRate);
    const listPriceNeeded = input.taxMode === 'inclusive' ? consumerPriceNeeded : taxableBaseNeeded;
    const expectedNetAfterRefunds = spec.applyFeeOnGrossTaxed
      ? target * (1 - refundRate) - (consumerPriceNeeded * spec.feeRate + spec.fixedFee) * refundRate
      : target * (1 - refundRate);

    return {
      store: spec.store,
      labelKey: spec.labelKey,
      effectiveRatePct: spec.feeRate * 100,
      fixedFee: spec.fixedFee,
      taxableBaseNeeded,
      listPriceNeeded,
      consumerPriceNeeded,
      suggestedTierPrice: suggestPsychologicalPrice(listPriceNeeded),
      expectedNetAfterRefunds,
    };
  });
}

export function computeFeeCurve(input: CalculatorInput): FeeCurvePoint[] {
  const unit = computeUnitEconomics(input.unitPrice, input.taxMode, input.taxRatePct);
  const refundRate = input.refundRatePct / 100;
  const netBasePerUnit = Math.max(0.0001, unit.taxableBase * (1 - refundRate));

  const volumes = [
    0, 100_000, 250_000, 500_000, 750_000, 1_000_000, 1_100_000, 1_250_000, 1_500_000, 1_750_000, 2_000_000,
  ];

  return volumes.map((annualBaseUsd) => {
    const sampleBase = annualBaseUsd === 0 ? 10_000 : annualBaseUsd;
    const annualUnits = sampleBase / netBasePerUnit;
    const annualConsumerGross = annualUnits * unit.consumerPrice;

    const apple = computeStoreCommissionAnnual('apple', sampleBase, annualConsumerGross, annualUnits, input);
    const google = computeStoreCommissionAnnual('google', sampleBase, annualConsumerGross, annualUnits, input);
    const web = computeStoreCommissionAnnual('web', sampleBase, annualConsumerGross, annualUnits, input);

    return {
      annualBaseUsd,
      appleRatePct: ((apple.annualCommission + apple.annualExtra) / sampleBase) * 100,
      googleRatePct: ((google.annualCommission + google.annualExtra) / sampleBase) * 100,
      webRatePct: ((web.annualCommission + web.annualExtra) / sampleBase) * 100,
    };
  });
}

export function calculateStoreRevenue(input: CalculatorInput): CalculationResult {
  const unit = computeUnitEconomics(input.unitPrice, input.taxMode, input.taxRatePct);
  const refundRate = input.refundRatePct / 100;
  const annualUnits = input.monthlyUnits * 12;

  const annualConsumerGross = annualUnits * unit.consumerPrice;
  const annualTaxGross = annualUnits * unit.taxPerUnit;
  const annualPreTaxGross = annualUnits * unit.taxableBase;

  const annualRefundsTotal = annualConsumerGross * refundRate;
  const annualTaxesRemitted = annualTaxGross * (1 - refundRate);
  const annualNetProceedsBase = annualPreTaxGross * (1 - refundRate);

  const buildStore = (store: StoreId): StoreBreakdown => {
    const res = computeStoreCommissionAnnual(
      store,
      annualNetProceedsBase,
      annualConsumerGross,
      annualUnits,
      input,
    );
    const annual = buildPeriodBreakdown(
      annualUnits,
      annualConsumerGross,
      annualRefundsTotal,
      annualTaxesRemitted,
      annualPreTaxGross,
      annualNetProceedsBase,
      res.annualCommission,
      res.annualExtra,
    );
    const monthly = buildPeriodBreakdown(
      input.monthlyUnits,
      annualConsumerGross / 12,
      annualRefundsTotal / 12,
      annualTaxesRemitted / 12,
      annualPreTaxGross / 12,
      annualNetProceedsBase / 12,
      res.annualCommission / 12,
      res.annualExtra / 12,
    );

    return {
      store,
      monthly,
      annual,
      crossoverMonth: res.crossoverMonth,
      tier1AnnualBase: res.tier1Base,
      tier2AnnualBase: res.tier2Base,
      tier1AnnualFee: res.tier1Fee,
      tier2AnnualFee: res.tier2Fee,
      marginalRateBelow1M: res.rateBelow1M,
      marginalRateAbove1M: res.rateAbove1M,
      monthlySchedule: res.monthlySchedule,
    };
  };

  const stores: Record<StoreId, StoreBreakdown> = {
    apple: buildStore('apple'),
    google: buildStore('google'),
    web: buildStore('web'),
  };

  // Compute Apple Standard 30% annual fee for SBP savings comparison
  const appleStandardInput: CalculatorInput = { ...input, programTier: 'standard' };
  const appleStdRes = computeStoreCommissionAnnual(
    'apple',
    annualNetProceedsBase,
    annualConsumerGross,
    annualUnits,
    appleStandardInput,
  );
  const appleStandardAnnualFee = appleStdRes.annualCommission + appleStdRes.annualExtra;
  const appleSbpAnnualSavings = Math.max(0, appleStandardAnnualFee - stores.apple.annual.totalFees);

  const googleVsAppleAnnualDiff = stores.google.annual.netPayout - stores.apple.annual.netPayout;
  const webVsAppleAnnualDiff = stores.web.annual.netPayout - stores.apple.annual.netPayout;

  const storeOrder: StoreId[] = ['apple', 'google', 'web'];
  const bestStore = storeOrder.reduce((best, id) =>
    stores[id].annual.netPayout > stores[best].annual.netPayout ? id : best,
  'apple');

  const retainedYear2Payers = Math.round(input.monthlyUnits * (input.annualRenewalRetentionPct / 100));
  const retainedYear2AnnualGross = retainedYear2Payers * 12 * unit.consumerPrice;
  const retainedYear2AnnualNetBase = retainedYear2Payers * 12 * unit.taxableBase * (1 - refundRate);

  return {
    unit,
    stores,
    appleStandardAnnualFee,
    appleSbpAnnualSavings,
    googleVsAppleAnnualDiff,
    webVsAppleAnnualDiff,
    bestStore,
    cohort: {
      currentActivePayers: input.monthlyUnits,
      retainedYear2Payers,
      retainedYear2AnnualGross,
      retainedYear2AnnualNetBase,
    },
    reversePrices: computeReverseTargetNet(input),
    feeCurve: computeFeeCurve(input),
  };
}

export function sanitizeCsvCell(value: string | number): string {
  const str = String(value);
  const dangerous = /^[=+\-@\t\r]/.test(str);
  const safe = dangerous ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function buildCsvReport(
  result: CalculationResult,
  input: CalculatorInput,
  period: PeriodView,
): string {
  const lines: string[] = [];
  lines.push(
    [
      'Store',
      'Period',
      'Units',
      'Gross Customer Spend (USD)',
      'Refunds (USD)',
      'Taxes / VAT (USD)',
      'Net Pre-Tax Proceeds Base (USD)',
      'Store / Payment Fee (USD)',
      'Extra Fees / EU CTF (USD)',
      'Total Fees (USD)',
      'Net Developer Payout (USD)',
      'Effective Take Rate (%)',
      'Keep % of Gross',
      'Crossover Month',
    ]
      .map(sanitizeCsvCell)
      .join(','),
  );

  const labelMap: Record<StoreId, string> = {
    apple: 'Apple App Store',
    google: 'Google Play Store',
    web: 'Direct Web',
  };

  const storeIds: StoreId[] = ['apple', 'google', 'web'];
  for (const id of storeIds) {
    const sb = result.stores[id];
    const p = period === 'annual' ? sb.annual : sb.monthly;
    lines.push(
      [
        labelMap[id],
        period,
        Math.round(p.units),
        p.consumerGross.toFixed(2),
        p.refundsTotal.toFixed(2),
        p.taxesRemitted.toFixed(2),
        p.netProceedsBase.toFixed(2),
        p.commissionFee.toFixed(2),
        p.extraFee.toFixed(2),
        p.totalFees.toFixed(2),
        p.netPayout.toFixed(2),
        p.effectiveTakeRatePct.toFixed(2),
        p.keepShareOfGrossPct.toFixed(2),
        sb.crossoverMonth === null ? 'None' : `Month ${sb.crossoverMonth}`,
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  lines.push('');
  lines.push(['Assumptions', 'Value'].map(sanitizeCsvCell).join(','));
  lines.push(['Unit List Price (USD)', input.unitPrice.toFixed(2)].map(sanitizeCsvCell).join(','));
  lines.push(['Monthly Units / Payers', input.monthlyUnits].map(sanitizeCsvCell).join(','));
  lines.push(['Revenue Stream', input.revenueStream].map(sanitizeCsvCell).join(','));
  lines.push(['Program Tier', input.programTier].map(sanitizeCsvCell).join(','));
  lines.push(['Tax Mode', input.taxMode].map(sanitizeCsvCell).join(','));
  lines.push(['Tax Rate (%)', input.taxRatePct.toFixed(2)].map(sanitizeCsvCell).join(','));
  lines.push(['Refund Rate (%)', input.refundRatePct.toFixed(2)].map(sanitizeCsvCell).join(','));

  if (input.revenueStream === 'subscription') {
    lines.push(['Year-2+ Revenue Share (%)', input.year2SharePct.toFixed(1)].map(sanitizeCsvCell).join(','));
    lines.push(
      ['Annual Renewal Retention (%)', input.annualRenewalRetentionPct.toFixed(1)]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  lines.push('');
  lines.push(['Reverse Target-Net Solver', 'Target Net (USD)', 'List Price Needed (USD)', 'Consumer Price (USD)', 'Suggested .99 Tier'].map(sanitizeCsvCell).join(','));
  const reverseNames: Record<ReversePriceRow['labelKey'], string> = {
    tierLabelApple30: 'Apple 30% Standard',
    tierLabelApple15: 'Apple 15% Small Business',
    tierLabelGoogle30: 'Google Play 30% Standard',
    tierLabelGoogle15: 'Google Play 15% Reduced / Sub',
    tierLabelWeb: 'Direct Web',
  };
  for (const row of result.reversePrices) {
    lines.push(
      [
        reverseNames[row.labelKey],
        input.targetNetPerSale.toFixed(2),
        row.listPriceNeeded.toFixed(2),
        row.consumerPriceNeeded.toFixed(2),
        row.suggestedTierPrice.toFixed(2),
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  return lines.join('\n');
}

export function buildMarkdownSummary(
  result: CalculationResult,
  input: CalculatorInput,
  period: PeriodView,
): string {
  const periodTitle = period === 'annual' ? 'Annual' : 'Monthly';
  const fmt = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const fmtPct = (v: number) => `${v.toFixed(2)}%`;

  const apple = period === 'annual' ? result.stores.apple.annual : result.stores.apple.monthly;
  const google = period === 'annual' ? result.stores.google.annual : result.stores.google.monthly;
  const web = period === 'annual' ? result.stores.web.annual : result.stores.web.monthly;

  const lines = [
    `### App Store vs Google Play vs Direct Web (${periodTitle})`,
    `- **Price:** ${fmt(input.unitPrice)} (${input.taxMode}, ${input.taxRatePct}% tax) | **Volume:** ${input.monthlyUnits.toLocaleString('en-US')}/mo | **Refunds:** ${input.refundRatePct}%`,
    `- **Stream:** ${input.revenueStream} | **Tier:** ${input.programTier === 'sbp' ? 'Small Business 15% (<= $1M)' : 'Standard 30%'}`,
    '',
    '| Store | Gross Spend | Taxes | Refunds | Total Fees | Net Payout | Effective Rate | Crossover |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
    `| Apple App Store | ${fmt(apple.consumerGross)} | ${fmt(apple.taxesRemitted)} | ${fmt(apple.refundsTotal)} | ${fmt(apple.totalFees)} | **${fmt(apple.netPayout)}** | ${fmtPct(apple.effectiveTakeRatePct)} | ${result.stores.apple.crossoverMonth ? `Month ${result.stores.apple.crossoverMonth}` : '—'} |`,
    `| Google Play Store | ${fmt(google.consumerGross)} | ${fmt(google.taxesRemitted)} | ${fmt(google.refundsTotal)} | ${fmt(google.totalFees)} | **${fmt(google.netPayout)}** | ${fmtPct(google.effectiveTakeRatePct)} | ${result.stores.google.crossoverMonth ? `Month ${result.stores.google.crossoverMonth}` : '—'} |`,
    `| Direct Web | ${fmt(web.consumerGross)} | ${fmt(web.taxesRemitted)} | ${fmt(web.refundsTotal)} | ${fmt(web.totalFees)} | **${fmt(web.netPayout)}** | ${fmtPct(web.effectiveTakeRatePct)} | — |`,
    '',
    `**Apple Small Business savings vs 30% Standard (annual):** ${fmt(result.appleSbpAnnualSavings)}`,
  ];

  return lines.join('\n');
}
