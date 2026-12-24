export type PlatformPreset = 'etsy' | 'shopify' | 'amazon-merch' | 'custom';

export type FeePreset = {
  transactionPct: number;
  paymentPct: number;
  paymentFixed: number;
  listingFee: number;
};

export const PLATFORM_PRESETS: Record<PlatformPreset, FeePreset> = {
  etsy: { transactionPct: 6.5, paymentPct: 3.0, paymentFixed: 0.25, listingFee: 0.2 },
  shopify: { transactionPct: 0, paymentPct: 2.9, paymentFixed: 0.3, listingFee: 0 },
  'amazon-merch': { transactionPct: 15, paymentPct: 0, paymentFixed: 0, listingFee: 0 },
  custom: { transactionPct: 5, paymentPct: 2.9, paymentFixed: 0.3, listingFee: 0 },
};

export const PLATFORM_ORDER: readonly PlatformPreset[] = [
  'etsy',
  'shopify',
  'amazon-merch',
  'custom',
];

export type PodInput = {
  retailPrice: number;
  shippingCharged: number;
  baseCost: number;
  fulfillmentShipping: number;
  discountPct: number;
  transactionPct: number;
  paymentPct: number;
  paymentFixed: number;
  listingFee: number;
  adCostPerOrder: number;
  monthlyUnits: number;
};

export const DEFAULT_POD_INPUT: PodInput = {
  retailPrice: 28,
  shippingCharged: 4.99,
  baseCost: 11.5,
  fulfillmentShipping: 4.5,
  discountPct: 0,
  transactionPct: 6.5,
  paymentPct: 3.0,
  paymentFixed: 0.25,
  listingFee: 0.2,
  adCostPerOrder: 3.5,
  monthlyUnits: 100,
};

export const MAX_POD_VALUE = 1_000_000_000;
export const MAX_PCT_VALUE = 99;

export type PodResult = {
  discountedPrice: number;
  discountAmount: number;
  grossRevenue: number;
  transactionFee: number;
  paymentFee: number;
  listingFee: number;
  totalFees: number;
  baseCost: number;
  fulfillmentShipping: number;
  adCostPerOrder: number;
  totalCost: number;
  netProfit: number;
  profitMarginPct: number;
  roiPct: number | null;
  breakEvenPrice: number;
  monthlyUnits: number;
  monthlyRevenue: number;
  monthlyProfit: number;
};

function isValidMoney(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= MAX_POD_VALUE;
}

function isValidPct(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= MAX_PCT_VALUE;
}

// Rounds a money amount up to a whole cent. A break-even price must not be rounded down,
// or the price shown would still lose money. Float noise is removed before rounding up.
export function roundUpToCent(value: number): number {
  const cents = Math.ceil(Number((value * 100).toPrecision(12)));
  return cents === 0 ? 0 : cents / 100;
}

export function calculatePod(input: PodInput): PodResult | null {
  if (!Number.isFinite(input.retailPrice) || input.retailPrice <= 0 || input.retailPrice > MAX_POD_VALUE) {
    return null;
  }
  if (
    !isValidMoney(input.shippingCharged) ||
    !isValidMoney(input.baseCost) ||
    !isValidMoney(input.fulfillmentShipping) ||
    !isValidMoney(input.paymentFixed) ||
    !isValidMoney(input.listingFee) ||
    !isValidMoney(input.adCostPerOrder) ||
    !isValidMoney(input.monthlyUnits)
  ) {
    return null;
  }
  if (
    !isValidPct(input.discountPct) ||
    !isValidPct(input.transactionPct) ||
    !isValidPct(input.paymentPct)
  ) {
    return null;
  }

  const feeRate = (input.transactionPct + input.paymentPct) / 100;
  const discountRate = input.discountPct / 100;
  if (feeRate >= 1 || discountRate >= 1) {
    return null;
  }

  const discountedPrice = input.retailPrice * (1 - discountRate);
  const discountAmount = input.retailPrice - discountedPrice;
  const grossRevenue = discountedPrice + input.shippingCharged;

  const transactionFee = grossRevenue * (input.transactionPct / 100);
  const paymentFee = grossRevenue * (input.paymentPct / 100) + input.paymentFixed;
  const listingFee = input.listingFee;
  const totalFees = transactionFee + paymentFee + listingFee;

  const totalCost = input.baseCost + input.fulfillmentShipping + totalFees + input.adCostPerOrder;
  const netProfit = grossRevenue - totalCost;
  const profitMarginPct = grossRevenue > 0 ? (netProfit / grossRevenue) * 100 : 0;
  // ROI has no value without cost. Null lets the UI show a dash instead of a misleading 0%.
  const roiPct = totalCost > 0 ? (netProfit / totalCost) * 100 : null;

  const fixedCosts =
    input.baseCost + input.fulfillmentShipping + input.paymentFixed + listingFee + input.adCostPerOrder;
  const rawBreakEven = (fixedCosts / (1 - feeRate) - input.shippingCharged) / (1 - discountRate);
  const breakEvenPrice = Math.max(0, rawBreakEven);

  const monthlyRevenue = grossRevenue * input.monthlyUnits;
  const monthlyProfit = netProfit * input.monthlyUnits;

  return {
    discountedPrice,
    discountAmount,
    grossRevenue,
    transactionFee,
    paymentFee,
    listingFee,
    totalFees,
    baseCost: input.baseCost,
    fulfillmentShipping: input.fulfillmentShipping,
    adCostPerOrder: input.adCostPerOrder,
    totalCost,
    netProfit,
    profitMarginPct,
    roiPct,
    breakEvenPrice,
    monthlyUnits: input.monthlyUnits,
    monthlyRevenue,
    monthlyProfit,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function buildPodCsv(result: PodResult, labels: Record<string, string>): string {
  const header = [
    escapeCsvCell(labels.metric ?? 'Metric'),
    escapeCsvCell(labels.value ?? 'Value'),
  ].join(',');

  const breakEven = roundUpToCent(result.breakEvenPrice).toFixed(2);
  const roi = result.roiPct === null ? '' : result.roiPct.toFixed(2);

  const rows: Array<[string, string]> = [
    [labels.grossRevenue ?? 'Gross revenue per order', result.grossRevenue.toFixed(2)],
    [labels.discountedPrice ?? 'Discounted retail price', result.discountedPrice.toFixed(2)],
    [labels.baseCost ?? 'Product base cost', result.baseCost.toFixed(2)],
    [labels.fulfillmentShipping ?? 'Fulfillment shipping cost', result.fulfillmentShipping.toFixed(2)],
    [labels.transactionFee ?? 'Transaction / marketplace fee', result.transactionFee.toFixed(2)],
    [labels.paymentFee ?? 'Payment processing fee', result.paymentFee.toFixed(2)],
    [labels.listingFee ?? 'Listing fee', result.listingFee.toFixed(2)],
    [labels.totalFees ?? 'Total platform fees', result.totalFees.toFixed(2)],
    [labels.adCostPerOrder ?? 'Ad cost per order', result.adCostPerOrder.toFixed(2)],
    [labels.totalCost ?? 'Total cost per order', result.totalCost.toFixed(2)],
    [labels.netProfit ?? 'Net profit per unit', result.netProfit.toFixed(2)],
    [labels.profitMargin ?? 'Profit margin (%)', result.profitMarginPct.toFixed(2)],
    [labels.roi ?? 'ROI (%)', roi],
    [labels.breakEvenPrice ?? 'Break-even retail price', breakEven],
    [labels.monthlyUnits ?? 'Monthly units', String(result.monthlyUnits)],
    [labels.monthlyRevenue ?? 'Monthly revenue', result.monthlyRevenue.toFixed(2)],
    [labels.monthlyProfit ?? 'Monthly net profit', result.monthlyProfit.toFixed(2)],
  ];

  return [header, ...rows.map(([label, val]) => `${escapeCsvCell(label)},${val}`)].join('\n');
}
