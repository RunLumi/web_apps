export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'VND' | 'CAD' | 'AUD' | 'SGD';

export type PresetId = 'dtc-ecommerce' | 'subscription-box' | 'digital-saas';

export type LtvMode = 'repeats' | 'churn';

export type CurrencyMeta = {
  code: CurrencyCode;
  decimals: number;
  symbol: string;
};

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  USD: { code: 'USD', decimals: 2, symbol: '$' },
  EUR: { code: 'EUR', decimals: 2, symbol: '€' },
  GBP: { code: 'GBP', decimals: 2, symbol: '£' },
  VND: { code: 'VND', decimals: 0, symbol: '₫' },
  CAD: { code: 'CAD', decimals: 2, symbol: 'CA$' },
  AUD: { code: 'AUD', decimals: 2, symbol: 'A$' },
  SGD: { code: 'SGD', decimals: 2, symbol: 'S$' },
};

export const CURRENCY_ORDER: readonly CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'VND',
  'CAD',
  'AUD',
  'SGD',
];

export const PRESET_ORDER: readonly PresetId[] = [
  'dtc-ecommerce',
  'subscription-box',
  'digital-saas',
];

export type UnitEconomicsInput = {
  sellingPrice: number;
  discountPct: number;
  returnRatePct: number;
  cogs: number;
  inboundFreight: number;
  outboundShipping: number;
  packaging: number;
  paymentProcessingPct: number;
  paymentFixedFee: number;
  marketplaceCommissionPct: number;
  variableSupport: number;
  cac: number;
  monthlyFixedOverhead: number;
  monthlyUnits: number;
  ltvMode: LtvMode;
  expectedLifetimeOrders: number;
  monthlyChurnPct: number;
};

export type ValidationErrorKey =
  | 'errSellingPrice'
  | 'errDiscountPct'
  | 'errReturnRatePct'
  | 'errCogs'
  | 'errInboundFreight'
  | 'errOutboundShipping'
  | 'errPackaging'
  | 'errPaymentProcessingPct'
  | 'errPaymentFixedFee'
  | 'errMarketplaceCommissionPct'
  | 'errVariableSupport'
  | 'errCac'
  | 'errMonthlyFixedOverhead'
  | 'errMonthlyUnits'
  | 'errExpectedLifetimeOrders'
  | 'errMonthlyChurnPct'
  | 'errZeroNetRevenue';

export type FieldBounds = {
  min: number;
  max: number;
};

export const BOUNDS = {
  sellingPrice: { min: 0.01, max: 1_000_000_000 } satisfies FieldBounds,
  discountPct: { min: 0, max: 99.9 } satisfies FieldBounds,
  returnRatePct: { min: 0, max: 99.9 } satisfies FieldBounds,
  costAmount: { min: 0, max: 1_000_000_000 } satisfies FieldBounds,
  paymentProcessingPct: { min: 0, max: 50 } satisfies FieldBounds,
  marketplaceCommissionPct: { min: 0, max: 90 } satisfies FieldBounds,
  monthlyFixedOverhead: { min: 0, max: 100_000_000_000 } satisfies FieldBounds,
  monthlyUnits: { min: 0, max: 100_000_000 } satisfies FieldBounds,
  expectedLifetimeOrders: { min: 1, max: 1_000 } satisfies FieldBounds,
  monthlyChurnPct: { min: 0.1, max: 100 } satisfies FieldBounds,
};

export const PRESETS: Record<PresetId, UnitEconomicsInput> = {
  'dtc-ecommerce': {
    sellingPrice: 80,
    discountPct: 10,
    returnRatePct: 5,
    cogs: 18,
    inboundFreight: 2,
    outboundShipping: 7,
    packaging: 2,
    paymentProcessingPct: 2.5,
    paymentFixedFee: 0.3,
    marketplaceCommissionPct: 0,
    variableSupport: 1.3,
    cac: 16,
    monthlyFixedOverhead: 10000,
    monthlyUnits: 800,
    ltvMode: 'repeats',
    expectedLifetimeOrders: 2.5,
    monthlyChurnPct: 20,
  },
  'subscription-box': {
    sellingPrice: 55,
    discountPct: 10,
    returnRatePct: 4,
    cogs: 14,
    inboundFreight: 1.5,
    outboundShipping: 6.5,
    packaging: 2.5,
    paymentProcessingPct: 2.9,
    paymentFixedFee: 0.3,
    marketplaceCommissionPct: 5,
    variableSupport: 1.2,
    cac: 14,
    monthlyFixedOverhead: 6000,
    monthlyUnits: 2000,
    ltvMode: 'churn',
    expectedLifetimeOrders: 8,
    monthlyChurnPct: 12,
  },
  'digital-saas': {
    sellingPrice: 49,
    discountPct: 0,
    returnRatePct: 2,
    cogs: 0,
    inboundFreight: 0,
    outboundShipping: 0,
    packaging: 0,
    paymentProcessingPct: 2.9,
    paymentFixedFee: 0.3,
    marketplaceCommissionPct: 5,
    variableSupport: 4.5,
    cac: 25,
    monthlyFixedOverhead: 12000,
    monthlyUnits: 1200,
    ltvMode: 'churn',
    expectedLifetimeOrders: 16,
    monthlyChurnPct: 6,
  },
};

export const DEFAULT_PRESET: PresetId = 'dtc-ecommerce';

export const DEFAULT_INPUT: UnitEconomicsInput = { ...PRESETS[DEFAULT_PRESET] };

export type WaterfallStepId =
  | 'grossPrice'
  | 'discount'
  | 'returns'
  | 'netRevenue'
  | 'directCogs'
  | 'cm1'
  | 'fulfillment'
  | 'feesAndSupport'
  | 'cm2'
  | 'cac'
  | 'cm3';

export type WaterfallStep = {
  id: WaterfallStepId;
  kind: 'start' | 'deduction' | 'subtotal' | 'final';
  value: number;
  startY: number;
  endY: number;
  pctOfGross: number;
  pctOfNet: number;
};

export type UnitEconomicsResult = {
  // Per-unit revenue waterfall
  sellingPrice: number;
  discountAmount: number;
  priceAfterDiscount: number;
  returnAllowance: number;
  netRevenue: number;

  // Per-unit direct product costs (COGS)
  cogs: number;
  inboundFreight: number;
  totalDirectCogs: number;

  // Gross Profit / CM1
  grossProfit: number;
  grossMarginFraction: number;
  cm1: number;
  cm1MarginFraction: number;

  // Per-unit fulfillment, payment, marketplace, support
  outboundShipping: number;
  packaging: number;
  totalFulfillment: number;
  paymentPercentFee: number;
  paymentFixedFee: number;
  totalPaymentFees: number;
  marketplaceCommission: number;
  variableSupport: number;
  totalFeesAndSupport: number;
  totalVariableOrderCosts: number;

  // CM2 (before CAC)
  cm2: number;
  cm2MarginFraction: number;

  // CM3 (after CAC — exact unit contribution profit)
  cac: number;
  cm3: number;
  cm3MarginFraction: number;
  totalUnitCost: number;

  // Break-even (monthly, covering fixed overhead)
  monthlyFixedOverhead: number;
  monthlyUnits: number;
  breakEvenUnits: number | null;
  breakEvenUnitsExact: number | null;
  breakEvenNetRevenue: number | null;
  breakEvenGrossRevenue: number | null;
  breakEvenUnitsPreCac: number | null;
  breakEvenNetRevenuePreCac: number | null;

  // Monthly projection at current volume
  monthlyGrossRevenue: number;
  monthlyNetRevenue: number;
  monthlyGrossProfit: number;
  monthlyCm2: number;
  monthlyCm3: number;
  monthlyOperatingProfit: number;
  monthlyOperatingProfitPreCac: number;
  marginOfSafetyUnits: number | null;
  marginOfSafetyFraction: number | null;

  // LTV & CAC payback
  expectedLifetimeOrders: number;
  revenueLtv: number;
  grossProfitLtv: number;
  contributionLtv: number;
  netLifetimeProfit: number;
  ltvToCacContribution: number | null;
  ltvToCacGross: number | null;
  cacPaybackOrders: number | null;
  cacPaybackMonths: number | null;

  // Diagnostic flags
  unitProfitablePreCac: boolean;
  unitProfitablePostCac: boolean;
  aboveBreakEven: boolean | null;

  // Chart data
  waterfall: WaterfallStep[];
};

export type CurvePoint = {
  units: number;
  netRevenue: number;
  profitCm3: number;
  profitCm2: number;
};

export type ValidationResult = {
  valid: boolean;
  errors: ValidationErrorKey[];
};

function isFiniteInRange(value: number, bounds: FieldBounds): boolean {
  return Number.isFinite(value) && value >= bounds.min && value <= bounds.max;
}

export function validateInput(input: UnitEconomicsInput): ValidationResult {
  const errors: ValidationErrorKey[] = [];

  if (!isFiniteInRange(input.sellingPrice, BOUNDS.sellingPrice)) errors.push('errSellingPrice');
  if (!isFiniteInRange(input.discountPct, BOUNDS.discountPct)) errors.push('errDiscountPct');
  if (!isFiniteInRange(input.returnRatePct, BOUNDS.returnRatePct)) errors.push('errReturnRatePct');
  if (!isFiniteInRange(input.cogs, BOUNDS.costAmount)) errors.push('errCogs');
  if (!isFiniteInRange(input.inboundFreight, BOUNDS.costAmount)) errors.push('errInboundFreight');
  if (!isFiniteInRange(input.outboundShipping, BOUNDS.costAmount)) errors.push('errOutboundShipping');
  if (!isFiniteInRange(input.packaging, BOUNDS.costAmount)) errors.push('errPackaging');
  if (!isFiniteInRange(input.paymentProcessingPct, BOUNDS.paymentProcessingPct)) {
    errors.push('errPaymentProcessingPct');
  }
  if (!isFiniteInRange(input.paymentFixedFee, BOUNDS.costAmount)) errors.push('errPaymentFixedFee');
  if (!isFiniteInRange(input.marketplaceCommissionPct, BOUNDS.marketplaceCommissionPct)) {
    errors.push('errMarketplaceCommissionPct');
  }
  if (!isFiniteInRange(input.variableSupport, BOUNDS.costAmount)) errors.push('errVariableSupport');
  if (!isFiniteInRange(input.cac, BOUNDS.costAmount)) errors.push('errCac');
  if (!isFiniteInRange(input.monthlyFixedOverhead, BOUNDS.monthlyFixedOverhead)) {
    errors.push('errMonthlyFixedOverhead');
  }
  if (!isFiniteInRange(input.monthlyUnits, BOUNDS.monthlyUnits)) errors.push('errMonthlyUnits');

  if (input.ltvMode === 'repeats') {
    if (!isFiniteInRange(input.expectedLifetimeOrders, BOUNDS.expectedLifetimeOrders)) {
      errors.push('errExpectedLifetimeOrders');
    }
  } else {
    if (!isFiniteInRange(input.monthlyChurnPct, BOUNDS.monthlyChurnPct)) {
      errors.push('errMonthlyChurnPct');
    }
  }

  if (
    errors.length === 0 &&
    input.sellingPrice * (1 - input.discountPct / 100) * (1 - input.returnRatePct / 100) <= 0
  ) {
    errors.push('errZeroNetRevenue');
  }

  return { valid: errors.length === 0, errors };
}

export function calculateUnitEconomics(input: UnitEconomicsInput): UnitEconomicsResult {
  const sellingPrice = input.sellingPrice;
  const discountAmount = sellingPrice * (input.discountPct / 100);
  const priceAfterDiscount = sellingPrice - discountAmount;
  const returnAllowance = priceAfterDiscount * (input.returnRatePct / 100);
  const netRevenue = priceAfterDiscount - returnAllowance;

  const cogs = input.cogs;
  const inboundFreight = input.inboundFreight;
  const totalDirectCogs = cogs + inboundFreight;

  const grossProfit = netRevenue - totalDirectCogs;
  const grossMarginFraction = netRevenue > 0 ? grossProfit / netRevenue : 0;
  const cm1 = grossProfit;
  const cm1MarginFraction = grossMarginFraction;

  const outboundShipping = input.outboundShipping;
  const packaging = input.packaging;
  const totalFulfillment = outboundShipping + packaging;

  // Payment processors typically charge on collected gross after discount (non-refundable on returns)
  const paymentPercentFee = priceAfterDiscount * (input.paymentProcessingPct / 100);
  const paymentFixedFee = input.paymentFixedFee;
  const totalPaymentFees = paymentPercentFee + paymentFixedFee;

  // Marketplace/affiliate commissions generally claw back on refunded orders
  const marketplaceCommission = netRevenue * (input.marketplaceCommissionPct / 100);
  const variableSupport = input.variableSupport;
  const totalFeesAndSupport = totalPaymentFees + marketplaceCommission + variableSupport;
  const totalVariableOrderCosts = totalFulfillment + totalFeesAndSupport;

  const cm2 = cm1 - totalVariableOrderCosts;
  const cm2MarginFraction = netRevenue > 0 ? cm2 / netRevenue : 0;

  const cac = input.cac;
  const cm3 = cm2 - cac;
  const cm3MarginFraction = netRevenue > 0 ? cm3 / netRevenue : 0;
  const totalUnitCost = totalDirectCogs + totalVariableOrderCosts + cac;

  const monthlyFixedOverhead = input.monthlyFixedOverhead;
  const monthlyUnits = input.monthlyUnits;

  const breakEvenUnitsExact =
    cm3 > 0 ? monthlyFixedOverhead / cm3 : null;
  const breakEvenUnits =
    cm3 > 0 ? (monthlyFixedOverhead === 0 ? 0 : Math.ceil(monthlyFixedOverhead / cm3)) : null;
  const breakEvenNetRevenue = breakEvenUnits !== null ? breakEvenUnits * netRevenue : null;
  const breakEvenGrossRevenue = breakEvenUnits !== null ? breakEvenUnits * sellingPrice : null;

  const breakEvenUnitsPreCac =
    cm2 > 0 ? (monthlyFixedOverhead === 0 ? 0 : Math.ceil(monthlyFixedOverhead / cm2)) : null;
  const breakEvenNetRevenuePreCac =
    breakEvenUnitsPreCac !== null ? breakEvenUnitsPreCac * netRevenue : null;

  const monthlyGrossRevenue = monthlyUnits * sellingPrice;
  const monthlyNetRevenue = monthlyUnits * netRevenue;
  const monthlyGrossProfit = monthlyUnits * grossProfit;
  const monthlyCm2 = monthlyUnits * cm2;
  const monthlyCm3 = monthlyUnits * cm3;
  const monthlyOperatingProfit = monthlyCm3 - monthlyFixedOverhead;
  const monthlyOperatingProfitPreCac = monthlyCm2 - monthlyFixedOverhead;

  const marginOfSafetyUnits = breakEvenUnits !== null ? monthlyUnits - breakEvenUnits : null;
  const marginOfSafetyFraction =
    breakEvenUnits !== null && monthlyUnits > 0
      ? (monthlyUnits - breakEvenUnits) / monthlyUnits
      : null;

  const expectedLifetimeOrders =
    input.ltvMode === 'churn' ? 100 / input.monthlyChurnPct : input.expectedLifetimeOrders;

  const revenueLtv = netRevenue * expectedLifetimeOrders;
  const grossProfitLtv = grossProfit * expectedLifetimeOrders;
  const contributionLtv = cm2 * expectedLifetimeOrders;
  const netLifetimeProfit = contributionLtv - cac;

  const ltvToCacContribution = cac > 0 ? contributionLtv / cac : null;
  const ltvToCacGross = cac > 0 ? grossProfitLtv / cac : null;

  const cacPaybackOrders = cm2 > 0 ? cac / cm2 : null;
  const cacPaybackMonths =
    input.ltvMode === 'churn' && cm2 > 0 ? cac / cm2 : null;

  const unitProfitablePreCac = cm2 > 0;
  const unitProfitablePostCac = cm3 > 0;
  const aboveBreakEven =
    breakEvenUnits !== null ? monthlyUnits >= breakEvenUnits : null;

  const pctGross = (val: number) => (sellingPrice > 0 ? val / sellingPrice : 0);
  const pctNet = (val: number) => (netRevenue > 0 ? val / netRevenue : 0);

  const waterfall: WaterfallStep[] = [
    {
      id: 'grossPrice',
      kind: 'start',
      value: sellingPrice,
      startY: 0,
      endY: sellingPrice,
      pctOfGross: 1,
      pctOfNet: pctNet(sellingPrice),
    },
    {
      id: 'discount',
      kind: 'deduction',
      value: -discountAmount,
      startY: sellingPrice,
      endY: priceAfterDiscount,
      pctOfGross: pctGross(-discountAmount),
      pctOfNet: pctNet(-discountAmount),
    },
    {
      id: 'returns',
      kind: 'deduction',
      value: -returnAllowance,
      startY: priceAfterDiscount,
      endY: netRevenue,
      pctOfGross: pctGross(-returnAllowance),
      pctOfNet: pctNet(-returnAllowance),
    },
    {
      id: 'netRevenue',
      kind: 'subtotal',
      value: netRevenue,
      startY: 0,
      endY: netRevenue,
      pctOfGross: pctGross(netRevenue),
      pctOfNet: 1,
    },
    {
      id: 'directCogs',
      kind: 'deduction',
      value: -totalDirectCogs,
      startY: netRevenue,
      endY: cm1,
      pctOfGross: pctGross(-totalDirectCogs),
      pctOfNet: pctNet(-totalDirectCogs),
    },
    {
      id: 'cm1',
      kind: 'subtotal',
      value: cm1,
      startY: 0,
      endY: cm1,
      pctOfGross: pctGross(cm1),
      pctOfNet: pctNet(cm1),
    },
    {
      id: 'fulfillment',
      kind: 'deduction',
      value: -totalFulfillment,
      startY: cm1,
      endY: cm1 - totalFulfillment,
      pctOfGross: pctGross(-totalFulfillment),
      pctOfNet: pctNet(-totalFulfillment),
    },
    {
      id: 'feesAndSupport',
      kind: 'deduction',
      value: -totalFeesAndSupport,
      startY: cm1 - totalFulfillment,
      endY: cm2,
      pctOfGross: pctGross(-totalFeesAndSupport),
      pctOfNet: pctNet(-totalFeesAndSupport),
    },
    {
      id: 'cm2',
      kind: 'subtotal',
      value: cm2,
      startY: 0,
      endY: cm2,
      pctOfGross: pctGross(cm2),
      pctOfNet: pctNet(cm2),
    },
    {
      id: 'cac',
      kind: 'deduction',
      value: -cac,
      startY: cm2,
      endY: cm3,
      pctOfGross: pctGross(-cac),
      pctOfNet: pctNet(-cac),
    },
    {
      id: 'cm3',
      kind: 'final',
      value: cm3,
      startY: 0,
      endY: cm3,
      pctOfGross: pctGross(cm3),
      pctOfNet: pctNet(cm3),
    },
  ];

  return {
    sellingPrice,
    discountAmount,
    priceAfterDiscount,
    returnAllowance,
    netRevenue,
    cogs,
    inboundFreight,
    totalDirectCogs,
    grossProfit,
    grossMarginFraction,
    cm1,
    cm1MarginFraction,
    outboundShipping,
    packaging,
    totalFulfillment,
    paymentPercentFee,
    paymentFixedFee,
    totalPaymentFees,
    marketplaceCommission,
    variableSupport,
    totalFeesAndSupport,
    totalVariableOrderCosts,
    cm2,
    cm2MarginFraction,
    cac,
    cm3,
    cm3MarginFraction,
    totalUnitCost,
    monthlyFixedOverhead,
    monthlyUnits,
    breakEvenUnits,
    breakEvenUnitsExact,
    breakEvenNetRevenue,
    breakEvenGrossRevenue,
    breakEvenUnitsPreCac,
    breakEvenNetRevenuePreCac,
    monthlyGrossRevenue,
    monthlyNetRevenue,
    monthlyGrossProfit,
    monthlyCm2,
    monthlyCm3,
    monthlyOperatingProfit,
    monthlyOperatingProfitPreCac,
    marginOfSafetyUnits,
    marginOfSafetyFraction,
    expectedLifetimeOrders,
    revenueLtv,
    grossProfitLtv,
    contributionLtv,
    netLifetimeProfit,
    ltvToCacContribution,
    ltvToCacGross,
    cacPaybackOrders,
    cacPaybackMonths,
    unitProfitablePreCac,
    unitProfitablePostCac,
    aboveBreakEven,
    waterfall,
  };
}

export function niceMaxUnits(result: UnitEconomicsResult): number {
  const candidates: number[] = [
    Math.max(100, result.monthlyUnits * 1.45),
    result.breakEvenUnits !== null && result.breakEvenUnits > 0 ? result.breakEvenUnits * 1.8 : 0,
    result.breakEvenUnitsPreCac !== null && result.breakEvenUnitsPreCac > 0
      ? result.breakEvenUnitsPreCac * 1.4
      : 0,
  ];
  const rawMax = Math.max(...candidates, 100);
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const normalized = rawMax / magnitude;
  let niceFactor = 10;
  if (normalized <= 1.2) niceFactor = 1.2;
  else if (normalized <= 1.5) niceFactor = 1.5;
  else if (normalized <= 2) niceFactor = 2;
  else if (normalized <= 2.5) niceFactor = 2.5;
  else if (normalized <= 3) niceFactor = 3;
  else if (normalized <= 4) niceFactor = 4;
  else if (normalized <= 5) niceFactor = 5;
  else if (normalized <= 6) niceFactor = 6;
  else if (normalized <= 8) niceFactor = 8;
  return Math.max(10, Math.ceil(niceFactor * magnitude));
}

export function buildBreakEvenCurve(
  result: UnitEconomicsResult,
  steps = 40,
): { maxUnits: number; points: CurvePoint[] } {
  const maxUnits = niceMaxUnits(result);
  const count = Math.max(2, Math.floor(steps));
  const points: CurvePoint[] = [];

  for (let i = 0; i <= count; i++) {
    const units = Math.round((maxUnits * i) / count);
    points.push({
      units,
      netRevenue: units * result.netRevenue,
      profitCm3: units * result.cm3 - result.monthlyFixedOverhead,
      profitCm2: units * result.cm2 - result.monthlyFixedOverhead,
    });
  }

  return { maxUnits, points };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export type ReportLabels = {
  title: string;
  colLineItem: string;
  colPerUnit: string;
  colPctNet: string;
  colMonthly: string;
  grossPrice: string;
  discount: string;
  returns: string;
  netRevenue: string;
  cogs: string;
  inboundFreight: string;
  cm1: string;
  outboundShipping: string;
  packaging: string;
  paymentFees: string;
  marketplaceCommission: string;
  variableSupport: string;
  cm2: string;
  cac: string;
  cm3: string;
  monthlyFixedOverhead: string;
  monthlyOperatingProfit: string;
  breakEvenUnits: string;
  breakEvenNetRevenue: string;
  breakEvenUnitsPreCac: string;
  expectedLifetimeOrders: string;
  grossProfitLtv: string;
  contributionLtv: string;
  netLifetimeProfit: string;
  ltvToCac: string;
  cacPaybackOrders: string;
  notApplicable: string;
  unitsLabel: string;
};

export function buildCsvReport(
  result: UnitEconomicsResult,
  currency: CurrencyCode,
  labels: ReportLabels,
): string {
  const dec = CURRENCIES[currency].decimals;
  const fNum = (n: number) => n.toFixed(dec);
  const fPct = (fraction: number) => `${(fraction * 100).toFixed(2)}%`;

  const rows: string[][] = [
    [labels.colLineItem, `${labels.colPerUnit} (${currency})`, labels.colPctNet, `${labels.colMonthly} (${currency})`],
    [labels.grossPrice, fNum(result.sellingPrice), fPct(result.netRevenue > 0 ? result.sellingPrice / result.netRevenue : 0), fNum(result.monthlyGrossRevenue)],
    [labels.discount, fNum(-result.discountAmount), fPct(result.netRevenue > 0 ? -result.discountAmount / result.netRevenue : 0), fNum(-result.discountAmount * result.monthlyUnits)],
    [labels.returns, fNum(-result.returnAllowance), fPct(result.netRevenue > 0 ? -result.returnAllowance / result.netRevenue : 0), fNum(-result.returnAllowance * result.monthlyUnits)],
    [labels.netRevenue, fNum(result.netRevenue), fPct(1), fNum(result.monthlyNetRevenue)],
    [labels.cogs, fNum(-result.cogs), fPct(result.netRevenue > 0 ? -result.cogs / result.netRevenue : 0), fNum(-result.cogs * result.monthlyUnits)],
    [labels.inboundFreight, fNum(-result.inboundFreight), fPct(result.netRevenue > 0 ? -result.inboundFreight / result.netRevenue : 0), fNum(-result.inboundFreight * result.monthlyUnits)],
    [labels.cm1, fNum(result.cm1), fPct(result.cm1MarginFraction), fNum(result.monthlyGrossProfit)],
    [labels.outboundShipping, fNum(-result.outboundShipping), fPct(result.netRevenue > 0 ? -result.outboundShipping / result.netRevenue : 0), fNum(-result.outboundShipping * result.monthlyUnits)],
    [labels.packaging, fNum(-result.packaging), fPct(result.netRevenue > 0 ? -result.packaging / result.netRevenue : 0), fNum(-result.packaging * result.monthlyUnits)],
    [labels.paymentFees, fNum(-result.totalPaymentFees), fPct(result.netRevenue > 0 ? -result.totalPaymentFees / result.netRevenue : 0), fNum(-result.totalPaymentFees * result.monthlyUnits)],
    [labels.marketplaceCommission, fNum(-result.marketplaceCommission), fPct(result.netRevenue > 0 ? -result.marketplaceCommission / result.netRevenue : 0), fNum(-result.marketplaceCommission * result.monthlyUnits)],
    [labels.variableSupport, fNum(-result.variableSupport), fPct(result.netRevenue > 0 ? -result.variableSupport / result.netRevenue : 0), fNum(-result.variableSupport * result.monthlyUnits)],
    [labels.cm2, fNum(result.cm2), fPct(result.cm2MarginFraction), fNum(result.monthlyCm2)],
    [labels.cac, fNum(-result.cac), fPct(result.netRevenue > 0 ? -result.cac / result.netRevenue : 0), fNum(-result.cac * result.monthlyUnits)],
    [labels.cm3, fNum(result.cm3), fPct(result.cm3MarginFraction), fNum(result.monthlyCm3)],
    [labels.monthlyFixedOverhead, '', '', fNum(-result.monthlyFixedOverhead)],
    [labels.monthlyOperatingProfit, '', '', fNum(result.monthlyOperatingProfit)],
    [labels.breakEvenUnits, result.breakEvenUnits !== null ? String(result.breakEvenUnits) : labels.notApplicable, '', ''],
    [labels.breakEvenNetRevenue, result.breakEvenNetRevenue !== null ? fNum(result.breakEvenNetRevenue) : labels.notApplicable, '', ''],
    [labels.breakEvenUnitsPreCac, result.breakEvenUnitsPreCac !== null ? String(result.breakEvenUnitsPreCac) : labels.notApplicable, '', ''],
    [labels.expectedLifetimeOrders, result.expectedLifetimeOrders.toFixed(2), '', ''],
    [labels.grossProfitLtv, fNum(result.grossProfitLtv), '', ''],
    [labels.contributionLtv, fNum(result.contributionLtv), '', ''],
    [labels.netLifetimeProfit, fNum(result.netLifetimeProfit), '', ''],
    [labels.ltvToCac, result.ltvToCacContribution !== null ? `${result.ltvToCacContribution.toFixed(2)}x` : labels.notApplicable, '', ''],
    [labels.cacPaybackOrders, result.cacPaybackOrders !== null ? result.cacPaybackOrders.toFixed(2) : labels.notApplicable, '', ''],
  ];

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function buildSummaryText(
  result: UnitEconomicsResult,
  currency: CurrencyCode,
  labels: ReportLabels,
): string {
  const dec = CURRENCIES[currency].decimals;
  const fCur = (n: number) => `${n < 0 ? '-' : ''}${CURRENCIES[currency].symbol}${Math.abs(n).toFixed(dec)}`;
  const fPct = (fraction: number) => `${(fraction * 100).toFixed(2)}%`;

  const lines: string[] = [
    `${labels.title} (${currency})`,
    '--------------------------------',
    `${labels.grossPrice}: ${fCur(result.sellingPrice)}`,
    `${labels.discount}: ${fCur(-result.discountAmount)}`,
    `${labels.returns}: ${fCur(-result.returnAllowance)}`,
    `${labels.netRevenue}: ${fCur(result.netRevenue)}`,
    `${labels.cm1}: ${fCur(result.cm1)} (${fPct(result.cm1MarginFraction)})`,
    `${labels.cm2}: ${fCur(result.cm2)} (${fPct(result.cm2MarginFraction)})`,
    `${labels.cac}: ${fCur(-result.cac)}`,
    `${labels.cm3}: ${fCur(result.cm3)} (${fPct(result.cm3MarginFraction)})`,
    '',
    `${labels.monthlyFixedOverhead}: ${fCur(result.monthlyFixedOverhead)}`,
    `${labels.breakEvenUnits}: ${result.breakEvenUnits !== null ? `${result.breakEvenUnits} ${labels.unitsLabel}` : labels.notApplicable}`,
    `${labels.breakEvenNetRevenue}: ${result.breakEvenNetRevenue !== null ? fCur(result.breakEvenNetRevenue) : labels.notApplicable}`,
    `${labels.monthlyOperatingProfit} (${result.monthlyUnits} ${labels.unitsLabel}): ${fCur(result.monthlyOperatingProfit)}`,
    '',
    `${labels.expectedLifetimeOrders}: ${result.expectedLifetimeOrders.toFixed(2)}`,
    `${labels.grossProfitLtv}: ${fCur(result.grossProfitLtv)}`,
    `${labels.contributionLtv}: ${fCur(result.contributionLtv)}`,
    `${labels.netLifetimeProfit}: ${fCur(result.netLifetimeProfit)}`,
    `${labels.ltvToCac}: ${result.ltvToCacContribution !== null ? `${result.ltvToCacContribution.toFixed(2)}x` : labels.notApplicable}`,
    `${labels.cacPaybackOrders}: ${result.cacPaybackOrders !== null ? result.cacPaybackOrders.toFixed(2) : labels.notApplicable}`,
  ];

  return lines.join('\n');
}
