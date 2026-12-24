import type { CsvLayout } from '../../lib/i18n/format';
import { numberSeparators, parseLocalizedNumber } from '../../lib/i18n/numbers.ts';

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

// Reads a typed field with the page locale's separators, so "4,99" works where the comma is the
// decimal mark. Empty or non-numeric text gives NaN, which calculatePod rejects.
export function parsePodField(raw: string, locale?: string): number {
  return parseLocalizedNumber(raw, locale) ?? Number.NaN;
}

// Writes a default value into a field with the locale's decimal mark and no grouping.
export function formatPodField(value: number, locale?: string): string {
  const text = String(value);
  return numberSeparators(locale).decimal === ',' ? text.replace('.', ',') : text;
}

// The fields that stop a calculation. Both fee rates are listed when only their sum is too high.
export function invalidPodFields(input: PodInput): Array<keyof PodInput> {
  const invalid = (Object.keys(input) as Array<keyof PodInput>).filter((key) => {
    if (key === 'retailPrice') return !isValidMoney(input[key]) || input[key] === 0;
    return key.endsWith('Pct') ? !isValidPct(input[key]) : !isValidMoney(input[key]);
  });
  if (
    invalid.length === 0 &&
    (input.transactionPct + input.paymentPct) / 100 >= 1
  ) {
    return ['transactionPct', 'paymentPct'];
  }
  return invalid;
}

export function calculatePod(input: PodInput): PodResult | null {
  if (invalidPodFields(input).length > 0) {
    return null;
  }

  const feeRate = (input.transactionPct + input.paymentPct) / 100;
  const discountRate = input.discountPct / 100;
  const discountedPrice = input.retailPrice * (1 - discountRate);
  const discountAmount = input.retailPrice - discountedPrice;
  const grossRevenue = discountedPrice + input.shippingCharged;

  const transactionFee = grossRevenue * (input.transactionPct / 100);
  const paymentFee = grossRevenue * (input.paymentPct / 100) + input.paymentFixed;
  const listingFee = input.listingFee;
  const totalFees = transactionFee + paymentFee + listingFee;

  const totalCost = input.baseCost + input.fulfillmentShipping + totalFees + input.adCostPerOrder;
  // Money that cancels exactly can leave float noise such as -1.8e-15, which would show as "-0.00".
  // The tolerance is far below a cent, so a real loss keeps its sign.
  const difference = grossRevenue - totalCost;
  const netProfit =
    Math.abs(difference) <= Math.max(grossRevenue, totalCost) * Number.EPSILON * 8 ? 0 : difference;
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

function escapeCsvCell(value: string, delimiter: string): string {
  if (value.includes(delimiter) || /["\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function buildPodCsv(
  result: PodResult,
  labels: Record<string, string>,
  { delimiter, decimal }: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const header = [
    escapeCsvCell(labels.metric ?? 'Metric', delimiter),
    escapeCsvCell(labels.value ?? 'Value', delimiter),
  ].join(delimiter);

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

  const lines = rows.map(([label, val]) =>
    [escapeCsvCell(label, delimiter), val.replace('.', decimal)].join(delimiter),
  );
  return [header, ...lines].join('\n');
}
