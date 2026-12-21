export type CountryPresetId = 'us' | 'uk' | 'ca' | 'eu' | 'au' | 'vn' | 'custom';
export type ShopPresetId = 'digital' | 'candle' | 'pod-tee' | 'jewelry';
export type OffsiteAdsRate = 0 | 12 | 15;
export type AdMode = 'spend' | 'roas';
export type TargetMode = 'profit' | 'margin';

export const OFFSITE_ADS_CAP = 100;
export const MAX_MONEY = 1_000_000;
export const MAX_QTY = 1000;
export const MAX_PCT = 99;
export const MAX_MONTHLY_ORDERS = 500;
export const MIN_MONTHLY_ORDERS = 10;
export const DEFAULT_CURRENCY_CONVERSION_PCT = 2.5;

export type CountryPreset = {
  id: Exclude<CountryPresetId, 'custom'>;
  symbol: string;
  paymentPct: number;
  paymentFixed: number;
  regulatoryPct: number;
};

export const COUNTRY_PRESET_ORDER: readonly CountryPresetId[] = [
  'us',
  'uk',
  'ca',
  'eu',
  'au',
  'vn',
  'custom',
];

export const COUNTRY_PRESETS: Record<Exclude<CountryPresetId, 'custom'>, CountryPreset> = {
  us: { id: 'us', symbol: '$', paymentPct: 3.0, paymentFixed: 0.25, regulatoryPct: 0.0 },
  uk: { id: 'uk', symbol: '£', paymentPct: 4.0, paymentFixed: 0.2, regulatoryPct: 0.32 },
  ca: { id: 'ca', symbol: 'CA$', paymentPct: 3.0, paymentFixed: 0.25, regulatoryPct: 0.0 },
  eu: { id: 'eu', symbol: '€', paymentPct: 4.0, paymentFixed: 0.3, regulatoryPct: 0.4 },
  au: { id: 'au', symbol: 'A$', paymentPct: 3.0, paymentFixed: 0.25, regulatoryPct: 0.0 },
  vn: { id: 'vn', symbol: '$', paymentPct: 4.5, paymentFixed: 0.25, regulatoryPct: 0.0 },
};

export type EtsyInput = {
  itemPrice: number;
  quantity: number;
  shippingCharged: number;
  giftWrapCharged: number;
  discountPct: number;
  cogsPerUnit: number;
  actualShippingCost: number;
  adMode: AdMode;
  adSpendPerOrder: number;
  adRoas: number;
  listingFeeUnit: number;
  autoRenewSold: boolean;
  transactionPct: number;
  paymentPct: number;
  paymentFixed: number;
  offsiteAdsRate: OffsiteAdsRate;
  regulatoryPct: number;
  currencyConversionEnabled: boolean;
  currencyConversionPct: number;
  monthlyOrders: number;
  offsiteAdsSharePct: number;
};

export type ShopPreset = {
  id: ShopPresetId;
  values: Pick<
    EtsyInput,
    | 'itemPrice'
    | 'quantity'
    | 'shippingCharged'
    | 'giftWrapCharged'
    | 'discountPct'
    | 'cogsPerUnit'
    | 'actualShippingCost'
    | 'adMode'
    | 'adSpendPerOrder'
    | 'adRoas'
    | 'monthlyOrders'
    | 'offsiteAdsSharePct'
  >;
};

export const SHOP_PRESET_ORDER: readonly ShopPresetId[] = [
  'candle',
  'digital',
  'pod-tee',
  'jewelry',
];

export const SHOP_PRESETS: Record<ShopPresetId, ShopPreset> = {
  candle: {
    id: 'candle',
    values: {
      itemPrice: 28,
      quantity: 1,
      shippingCharged: 5.5,
      giftWrapCharged: 0,
      discountPct: 0,
      cogsPerUnit: 7.5,
      actualShippingCost: 5.2,
      adMode: 'spend',
      adSpendPerOrder: 2.5,
      adRoas: 4,
      monthlyOrders: 60,
      offsiteAdsSharePct: 15,
    },
  },
  digital: {
    id: 'digital',
    values: {
      itemPrice: 9.5,
      quantity: 1,
      shippingCharged: 0,
      giftWrapCharged: 0,
      discountPct: 0,
      cogsPerUnit: 0,
      actualShippingCost: 0,
      adMode: 'spend',
      adSpendPerOrder: 1.2,
      adRoas: 5,
      monthlyOrders: 150,
      offsiteAdsSharePct: 15,
    },
  },
  'pod-tee': {
    id: 'pod-tee',
    values: {
      itemPrice: 32,
      quantity: 1,
      shippingCharged: 4.99,
      giftWrapCharged: 0,
      discountPct: 10,
      cogsPerUnit: 13.5,
      actualShippingCost: 4.75,
      adMode: 'spend',
      adSpendPerOrder: 3,
      adRoas: 4,
      monthlyOrders: 80,
      offsiteAdsSharePct: 12,
    },
  },
  jewelry: {
    id: 'jewelry',
    values: {
      itemPrice: 68,
      quantity: 1,
      shippingCharged: 0,
      giftWrapCharged: 5,
      discountPct: 0,
      cogsPerUnit: 18,
      actualShippingCost: 4.8,
      adMode: 'spend',
      adSpendPerOrder: 6,
      adRoas: 4,
      monthlyOrders: 40,
      offsiteAdsSharePct: 15,
    },
  },
};

export const DEFAULT_ETSY_INPUT: EtsyInput = {
  ...SHOP_PRESETS.candle.values,
  listingFeeUnit: 0.2,
  autoRenewSold: true,
  transactionPct: 6.5,
  paymentPct: COUNTRY_PRESETS.us.paymentPct,
  paymentFixed: COUNTRY_PRESETS.us.paymentFixed,
  offsiteAdsRate: 0,
  regulatoryPct: COUNTRY_PRESETS.us.regulatoryPct,
  currencyConversionEnabled: false,
  currencyConversionPct: DEFAULT_CURRENCY_CONVERSION_PCT,
};

export type EtsyOrderResult = {
  grossItemSubtotal: number;
  discountAmount: number;
  discountedItemTotal: number;
  shippingCharged: number;
  giftWrapCharged: number;
  orderRevenue: number;
  listingFee: number;
  transactionFee: number;
  paymentProcessingFee: number;
  offsiteAdsFee: number;
  offsiteAdsCapped: boolean;
  regulatoryFee: number;
  currencyConversionFee: number;
  totalEtsyFees: number;
  effectiveFeePct: number;
  etsyAdsCost: number;
  totalCogs: number;
  actualShippingCost: number;
  totalCosts: number;
  netProfit: number;
  profitPerUnit: number;
  netMarginPct: number;
  roiPct: number;
  breakEvenPrice: number | null;
};

export type MonthlySimulationResult = {
  orders: number;
  offsiteAdsSharePct: number;
  offsiteAdsRateApplied: OffsiteAdsRate;
  blendedRevenue: number;
  blendedFeesPerOrder: number;
  blendedEffectiveFeePct: number;
  blendedProfitPerOrder: number;
  monthlyRevenue: number;
  monthlyFees: number;
  monthlyProfit: number;
  annualRunRateProfit: number;
  annualRunRateRevenue: number;
};

export type SensitivityPoint = {
  price: number;
  netProfit: number;
  marginPct: number;
  effectiveFeePct: number;
};

export type TargetPriceResult = {
  mode: TargetMode;
  targetValue: number;
  requiredPrice: number | null;
  projectedOrder: EtsyOrderResult | null;
};

function isFiniteNonNeg(value: number, max = MAX_MONEY): boolean {
  return Number.isFinite(value) && value >= 0 && value <= max;
}

function isFinitePct(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= MAX_PCT;
}

export function isValidEtsyInput(input: EtsyInput): boolean {
  if (!Number.isFinite(input.itemPrice) || input.itemPrice < 0 || input.itemPrice > MAX_MONEY) {
    return false;
  }
  if (
    !Number.isInteger(input.quantity) ||
    input.quantity < 1 ||
    input.quantity > MAX_QTY
  ) {
    return false;
  }
  if (
    !isFiniteNonNeg(input.shippingCharged) ||
    !isFiniteNonNeg(input.giftWrapCharged) ||
    !isFiniteNonNeg(input.cogsPerUnit) ||
    !isFiniteNonNeg(input.actualShippingCost) ||
    !isFiniteNonNeg(input.adSpendPerOrder) ||
    !isFiniteNonNeg(input.adRoas, 10_000) ||
    !isFiniteNonNeg(input.listingFeeUnit) ||
    !isFiniteNonNeg(input.paymentFixed)
  ) {
    return false;
  }
  if (
    !isFinitePct(input.discountPct) ||
    !isFinitePct(input.transactionPct) ||
    !isFinitePct(input.paymentPct) ||
    !isFinitePct(input.regulatoryPct) ||
    !isFinitePct(input.currencyConversionPct)
  ) {
    return false;
  }
  if (
    input.offsiteAdsRate !== 0 &&
    input.offsiteAdsRate !== 12 &&
    input.offsiteAdsRate !== 15
  ) {
    return false;
  }
  if (
    !Number.isFinite(input.monthlyOrders) ||
    input.monthlyOrders < 0 ||
    input.monthlyOrders > 100_000
  ) {
    return false;
  }
  if (
    !Number.isFinite(input.offsiteAdsSharePct) ||
    input.offsiteAdsSharePct < 0 ||
    input.offsiteAdsSharePct > 100
  ) {
    return false;
  }

  const baseRate = getBasePercentRate(input);
  if (baseRate >= 1) {
    return false;
  }
  return true;
}

function getBasePercentRate(input: EtsyInput): number {
  const conversion = input.currencyConversionEnabled ? input.currencyConversionPct : 0;
  const roasRate =
    input.adMode === 'roas' && input.adRoas > 0 ? 100 / input.adRoas : 0;
  return (
    (input.transactionPct + input.paymentPct + input.regulatoryPct + conversion + roasRate) / 100
  );
}

function getFixedOrderCosts(input: EtsyInput): number {
  const listingFee = input.autoRenewSold ? input.listingFeeUnit * input.quantity : 0;
  const totalCogs = input.cogsPerUnit * input.quantity;
  const adSpend = input.adMode === 'spend' ? input.adSpendPerOrder : 0;
  return totalCogs + input.actualShippingCost + listingFee + input.paymentFixed + adSpend;
}

export function solvePriceForTargetProfit(
  input: EtsyInput,
  targetProfit: number,
): number | null {
  if (!Number.isFinite(targetProfit) || !isValidEtsyInput(input)) {
    return null;
  }
  const discountFactor = 1 - input.discountPct / 100;
  if (discountFactor <= 0) {
    return null;
  }

  const baseRate = getBasePercentRate(input);
  const offRate = input.offsiteAdsRate / 100;
  const fixedCosts = getFixedOrderCosts(input);
  const extras = input.shippingCharged + input.giftWrapCharged;

  let requiredRevenue: number | null = null;

  const uncappedDenom = 1 - baseRate - offRate;
  if (uncappedDenom > 0) {
    const r1 = (fixedCosts + targetProfit) / uncappedDenom;
    if (offRate === 0 || offRate * r1 <= OFFSITE_ADS_CAP + 1e-9) {
      requiredRevenue = r1;
    }
  }

  if (requiredRevenue === null && offRate > 0) {
    const cappedDenom = 1 - baseRate;
    if (cappedDenom > 0) {
      const r2 = (fixedCosts + OFFSITE_ADS_CAP + targetProfit) / cappedDenom;
      if (offRate * r2 >= OFFSITE_ADS_CAP - 1e-9) {
        requiredRevenue = r2;
      }
    }
  }

  if (requiredRevenue === null || !Number.isFinite(requiredRevenue)) {
    return null;
  }

  const rawPrice = (requiredRevenue - extras) / (discountFactor * input.quantity);
  return Math.max(0, rawPrice);
}

export function solvePriceForTargetMargin(
  input: EtsyInput,
  targetMarginPct: number,
): number | null {
  if (
    !Number.isFinite(targetMarginPct) ||
    targetMarginPct < -500 ||
    targetMarginPct >= 100 ||
    !isValidEtsyInput(input)
  ) {
    return null;
  }
  const discountFactor = 1 - input.discountPct / 100;
  if (discountFactor <= 0) {
    return null;
  }

  const marginFraction = targetMarginPct / 100;
  const baseRate = getBasePercentRate(input);
  const offRate = input.offsiteAdsRate / 100;
  const fixedCosts = getFixedOrderCosts(input);
  const extras = input.shippingCharged + input.giftWrapCharged;

  let requiredRevenue: number | null = null;

  const uncappedDenom = 1 - baseRate - offRate - marginFraction;
  if (uncappedDenom > 0) {
    const r1 = fixedCosts / uncappedDenom;
    if (offRate === 0 || offRate * r1 <= OFFSITE_ADS_CAP + 1e-9) {
      requiredRevenue = r1;
    }
  }

  if (requiredRevenue === null && offRate > 0) {
    const cappedDenom = 1 - baseRate - marginFraction;
    if (cappedDenom > 0) {
      const r2 = (fixedCosts + OFFSITE_ADS_CAP) / cappedDenom;
      if (offRate * r2 >= OFFSITE_ADS_CAP - 1e-9) {
        requiredRevenue = r2;
      }
    }
  }

  if (requiredRevenue === null || !Number.isFinite(requiredRevenue)) {
    return null;
  }

  const rawPrice = (requiredRevenue - extras) / (discountFactor * input.quantity);
  return Math.max(0, rawPrice);
}

export function calculateEtsyOrder(input: EtsyInput): EtsyOrderResult | null {
  if (!isValidEtsyInput(input)) {
    return null;
  }

  const grossItemSubtotal = input.itemPrice * input.quantity;
  const discountAmount = grossItemSubtotal * (input.discountPct / 100);
  const discountedItemTotal = grossItemSubtotal - discountAmount;
  const orderRevenue = discountedItemTotal + input.shippingCharged + input.giftWrapCharged;

  const listingFee = input.autoRenewSold ? input.listingFeeUnit * input.quantity : 0;
  const transactionFee = orderRevenue * (input.transactionPct / 100);
  const paymentProcessingFee = orderRevenue * (input.paymentPct / 100) + input.paymentFixed;
  const rawOffsiteAdsFee = orderRevenue * (input.offsiteAdsRate / 100);
  const offsiteAdsFee = Math.min(rawOffsiteAdsFee, OFFSITE_ADS_CAP);
  const offsiteAdsCapped = input.offsiteAdsRate > 0 && rawOffsiteAdsFee > OFFSITE_ADS_CAP;
  const regulatoryFee = orderRevenue * (input.regulatoryPct / 100);
  const currencyConversionFee = input.currencyConversionEnabled
    ? orderRevenue * (input.currencyConversionPct / 100)
    : 0;

  const totalEtsyFees =
    listingFee +
    transactionFee +
    paymentProcessingFee +
    offsiteAdsFee +
    regulatoryFee +
    currencyConversionFee;

  const effectiveFeePct = orderRevenue > 0 ? (totalEtsyFees / orderRevenue) * 100 : 0;
  const etsyAdsCost =
    input.adMode === 'roas'
      ? input.adRoas > 0
        ? orderRevenue / input.adRoas
        : 0
      : input.adSpendPerOrder;

  const totalCogs = input.cogsPerUnit * input.quantity;
  const totalCosts = totalCogs + input.actualShippingCost + totalEtsyFees + etsyAdsCost;
  const netProfit = orderRevenue - totalCosts;
  const profitPerUnit = netProfit / input.quantity;
  const netMarginPct = orderRevenue > 0 ? (netProfit / orderRevenue) * 100 : 0;
  const roiPct = totalCosts > 0 ? (netProfit / totalCosts) * 100 : 0;
  const breakEvenPrice = solvePriceForTargetProfit(input, 0);

  return {
    grossItemSubtotal,
    discountAmount,
    discountedItemTotal,
    shippingCharged: input.shippingCharged,
    giftWrapCharged: input.giftWrapCharged,
    orderRevenue,
    listingFee,
    transactionFee,
    paymentProcessingFee,
    offsiteAdsFee,
    offsiteAdsCapped,
    regulatoryFee,
    currencyConversionFee,
    totalEtsyFees,
    effectiveFeePct,
    etsyAdsCost,
    totalCogs,
    actualShippingCost: input.actualShippingCost,
    totalCosts,
    netProfit,
    profitPerUnit,
    netMarginPct,
    roiPct,
    breakEvenPrice,
  };
}

export function solveTargetPrice(
  input: EtsyInput,
  mode: TargetMode,
  targetValue: number,
): TargetPriceResult {
  const requiredPrice =
    mode === 'profit'
      ? solvePriceForTargetProfit(input, targetValue)
      : solvePriceForTargetMargin(input, targetValue);

  const projectedOrder =
    requiredPrice !== null
      ? calculateEtsyOrder({ ...input, itemPrice: requiredPrice })
      : null;

  return {
    mode,
    targetValue,
    requiredPrice,
    projectedOrder,
  };
}

export function simulateMonthlyShop(input: EtsyInput): MonthlySimulationResult | null {
  if (!isValidEtsyInput(input)) {
    return null;
  }

  const offsiteAdsRateApplied: OffsiteAdsRate =
    input.offsiteAdsRate > 0 ? input.offsiteAdsRate : 15;

  const organic = calculateEtsyOrder({ ...input, offsiteAdsRate: 0 });
  const offsite = calculateEtsyOrder({ ...input, offsiteAdsRate: offsiteAdsRateApplied });
  if (!organic || !offsite) {
    return null;
  }

  const offsiteShare = input.offsiteAdsSharePct / 100;
  const organicShare = 1 - offsiteShare;

  const blendedRevenue = organic.orderRevenue;
  const blendedFeesPerOrder =
    organic.totalEtsyFees * organicShare + offsite.totalEtsyFees * offsiteShare;
  const blendedEffectiveFeePct =
    blendedRevenue > 0 ? (blendedFeesPerOrder / blendedRevenue) * 100 : 0;
  const blendedProfitPerOrder =
    organic.netProfit * organicShare + offsite.netProfit * offsiteShare;

  const monthlyRevenue = blendedRevenue * input.monthlyOrders;
  const monthlyFees = blendedFeesPerOrder * input.monthlyOrders;
  const monthlyProfit = blendedProfitPerOrder * input.monthlyOrders;

  return {
    orders: input.monthlyOrders,
    offsiteAdsSharePct: input.offsiteAdsSharePct,
    offsiteAdsRateApplied,
    blendedRevenue,
    blendedFeesPerOrder,
    blendedEffectiveFeePct,
    blendedProfitPerOrder,
    monthlyRevenue,
    monthlyFees,
    monthlyProfit,
    annualRunRateProfit: monthlyProfit * 12,
    annualRunRateRevenue: monthlyRevenue * 12,
  };
}

export function buildSensitivityCurve(
  input: EtsyInput,
  steps = 25,
): SensitivityPoint[] {
  const base = calculateEtsyOrder(input);
  if (!base || steps < 2) {
    return [];
  }

  const anchor = Math.max(input.itemPrice, base.breakEvenPrice ?? 0, 10);
  const minPrice = Math.max(
    1,
    Math.floor(Math.min(input.itemPrice, base.breakEvenPrice ?? input.itemPrice) * 0.45),
  );
  const maxPrice = Math.ceil(anchor * 1.65);
  const span = Math.max(10, maxPrice - minPrice);

  const points: SensitivityPoint[] = [];
  for (let i = 0; i < steps; i++) {
    const price = minPrice + (span * i) / (steps - 1);
    const res = calculateEtsyOrder({ ...input, itemPrice: price });
    if (!res) continue;
    points.push({
      price,
      netProfit: res.netProfit,
      marginPct: res.netMarginPct,
      effectiveFeePct: res.effectiveFeePct,
    });
  }
  return points;
}

export function escapeCsvCell(value: string): string {
  const needsFormulaGuard =
    /^[=+\-@\t\r]/.test(value) && !/^-?\d+(\.\d+)?$/.test(value);
  const safe = needsFormulaGuard ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function buildEtsyCsv(
  result: EtsyOrderResult,
  monthly: MonthlySimulationResult | null,
  labels: Record<string, string>,
): string {
  const header = [
    escapeCsvCell(labels.colItem ?? 'Item'),
    escapeCsvCell(labels.colAmount ?? 'Amount'),
  ].join(',');

  const rows: Array<[string, string]> = [
    [labels.grossItemSubtotal ?? 'Gross item subtotal', result.grossItemSubtotal.toFixed(2)],
    [labels.discountAmount ?? 'Sale discount', (-result.discountAmount).toFixed(2)],
    [labels.shippingCharged ?? 'Shipping charged', result.shippingCharged.toFixed(2)],
    [labels.giftWrapCharged ?? 'Gift wrap charged', result.giftWrapCharged.toFixed(2)],
    [labels.orderRevenue ?? 'Order revenue', result.orderRevenue.toFixed(2)],
    [labels.listingFee ?? 'Listing fee', result.listingFee.toFixed(2)],
    [labels.transactionFee ?? 'Transaction fee', result.transactionFee.toFixed(2)],
    [labels.paymentProcessingFee ?? 'Etsy Payments fee', result.paymentProcessingFee.toFixed(2)],
    [labels.offsiteAdsFee ?? 'Offsite Ads fee', result.offsiteAdsFee.toFixed(2)],
    [labels.regulatoryFee ?? 'Regulatory operating fee', result.regulatoryFee.toFixed(2)],
    [labels.currencyConversionFee ?? 'Currency conversion fee', result.currencyConversionFee.toFixed(2)],
    [labels.totalEtsyFees ?? 'Total Etsy fees', result.totalEtsyFees.toFixed(2)],
    [labels.effectiveFeePct ?? 'Effective fee (%)', result.effectiveFeePct.toFixed(2)],
    [labels.totalCogs ?? 'Total COGS', result.totalCogs.toFixed(2)],
    [labels.actualShippingCost ?? 'Actual shipping label', result.actualShippingCost.toFixed(2)],
    [labels.etsyAdsCost ?? 'Etsy Ads cost', result.etsyAdsCost.toFixed(2)],
    [labels.totalCosts ?? 'Total costs & fees', result.totalCosts.toFixed(2)],
    [labels.netProfit ?? 'Net profit', result.netProfit.toFixed(2)],
    [labels.profitPerUnit ?? 'Net profit per unit', result.profitPerUnit.toFixed(2)],
    [labels.netMargin ?? 'Net margin (%)', result.netMarginPct.toFixed(2)],
    [labels.roi ?? 'ROI (%)', result.roiPct.toFixed(2)],
    [
      labels.breakEvenPrice ?? 'Break-even price',
      result.breakEvenPrice !== null ? result.breakEvenPrice.toFixed(2) : 'N/A',
    ],
  ];

  if (monthly) {
    rows.push(
      [labels.monthlyOrders ?? 'Monthly orders', String(monthly.orders)],
      [labels.blendedFeePct ?? 'Blended effective fee (%)', monthly.blendedEffectiveFeePct.toFixed(2)],
      [labels.monthlyRevenue ?? 'Monthly revenue', monthly.monthlyRevenue.toFixed(2)],
      [labels.monthlyProfit ?? 'Monthly profit', monthly.monthlyProfit.toFixed(2)],
      [labels.annualRunRate ?? 'Annual run rate profit', monthly.annualRunRateProfit.toFixed(2)],
    );
  }

  return [
    header,
    ...rows.map(([label, val]) => `${escapeCsvCell(label)},${escapeCsvCell(val)}`),
  ].join('\n');
}

export function buildBreakdownSummaryText(
  result: EtsyOrderResult,
  monthly: MonthlySimulationResult | null,
  symbol: string,
  labels: Record<string, string>,
): string {
  const money = (v: number) => `${v < 0 ? '-' : ''}${symbol}${Math.abs(v).toFixed(2)}`;
  const lines = [
    `${labels.orderRevenue ?? 'Order revenue'}: ${money(result.orderRevenue)}`,
    `${labels.listingFee ?? 'Listing fee'}: ${money(result.listingFee)}`,
    `${labels.transactionFee ?? 'Transaction fee'}: ${money(result.transactionFee)}`,
    `${labels.paymentProcessingFee ?? 'Etsy Payments fee'}: ${money(result.paymentProcessingFee)}`,
    `${labels.offsiteAdsFee ?? 'Offsite Ads fee'}: ${money(result.offsiteAdsFee)}`,
    `${labels.regulatoryFee ?? 'Regulatory operating fee'}: ${money(result.regulatoryFee)}`,
    `${labels.currencyConversionFee ?? 'Currency conversion fee'}: ${money(result.currencyConversionFee)}`,
    `${labels.totalEtsyFees ?? 'Total Etsy fees'}: ${money(result.totalEtsyFees)} (${result.effectiveFeePct.toFixed(2)}%)`,
    `${labels.totalCogs ?? 'Total COGS'}: ${money(result.totalCogs)}`,
    `${labels.actualShippingCost ?? 'Actual shipping label'}: ${money(result.actualShippingCost)}`,
    `${labels.etsyAdsCost ?? 'Etsy Ads cost'}: ${money(result.etsyAdsCost)}`,
    `${labels.netProfit ?? 'Net profit'}: ${money(result.netProfit)} (${result.netMarginPct.toFixed(2)}%)`,
    `${labels.breakEvenPrice ?? 'Break-even price'}: ${result.breakEvenPrice !== null ? money(result.breakEvenPrice) : '—'}`,
  ];
  if (monthly) {
    lines.push(
      `${labels.monthlyProfit ?? 'Monthly profit'} (${monthly.orders}): ${money(monthly.monthlyProfit)}`,
      `${labels.annualRunRate ?? 'Annual run rate profit'}: ${money(monthly.annualRunRateProfit)}`,
    );
  }
  return lines.join('\n');
}
