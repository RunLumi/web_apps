export type CurrencySymbol = '$' | '€' | '£' | '₫' | '¥';

export const CURRENCY_OPTIONS: readonly CurrencySymbol[] = ['$', '€', '£', '₫', '¥'];

export type DutyBase = 'fob' | 'cif';

export type WholesaleMode = 'price' | 'multiplier';

export const MAX_QTY = 10_000_000;
export const MAX_FX_RATE = 1_000_000;
export const MAX_MONEY = 100_000_000;
export const MAX_DUTY_PCT = 200;
export const MIN_TARGET_MARGIN_PCT = -500;

export type LandedCostInput = {
  currency: CurrencySymbol;
  fxRate: number;
  orderQuantity: number;
  unitFobPrice: number;
  packagingPerUnit: number;
  freightTotal: number;
  insuranceTotal: number;
  dutyBase: DutyBase;
  dutyPct: number;
  brokerageTotal: number;
  inlandFreightTotal: number;
  defectRatePct: number;
  dtcPrice: number;
  paymentFeePct: number;
  paymentFeeFixed: number;
  fulfillmentPerUnit: number;
  shippingSubsidyPerUnit: number;
  cacPerOrder: number;
  returnRatePct: number;
  wholesaleMode: WholesaleMode;
  wholesalePrice: number;
  wholesaleMultiplier: number;
  brokerCommissionPct: number;
  targetNetMarginPct: number;
};

export const DEFAULT_LANDED_INPUT: LandedCostInput = {
  currency: '$',
  fxRate: 1,
  orderQuantity: 1000,
  unitFobPrice: 12,
  packagingPerUnit: 0.8,
  freightTotal: 1800,
  insuranceTotal: 150,
  dutyBase: 'fob',
  dutyPct: 8.5,
  brokerageTotal: 350,
  inlandFreightTotal: 400,
  defectRatePct: 2,
  dtcPrice: 49,
  paymentFeePct: 2.9,
  paymentFeeFixed: 0.3,
  fulfillmentPerUnit: 4.5,
  shippingSubsidyPerUnit: 3,
  cacPerOrder: 8,
  returnRatePct: 0,
  wholesaleMode: 'price',
  wholesalePrice: 24.5,
  wholesaleMultiplier: 1.45,
  brokerCommissionPct: 0,
  targetNetMarginPct: 30,
};

export type LandedErrorCode =
  | 'invalidFxRate'
  | 'invalidQuantity'
  | 'invalidFobPrice'
  | 'invalidPackaging'
  | 'invalidFreight'
  | 'invalidInsurance'
  | 'invalidDutyPct'
  | 'invalidBrokerage'
  | 'invalidInlandFreight'
  | 'invalidDefectRate'
  | 'invalidDtcPrice'
  | 'invalidPaymentFeePct'
  | 'invalidPaymentFeeFixed'
  | 'invalidFulfillment'
  | 'invalidShippingSubsidy'
  | 'invalidCac'
  | 'invalidReturnRate'
  | 'invalidWholesalePrice'
  | 'invalidWholesaleMultiplier'
  | 'invalidBrokerCommission'
  | 'invalidTargetMargin'
  | 'noSellableUnits'
  | 'overflow';

export type CostLayersPerUnit = {
  fobGoods: number;
  packaging: number;
  freightAndInsurance: number;
  duty: number;
  brokerageAndInland: number;
};

export type ChannelMetrics = {
  grossPrice: number;
  netRevenuePerUnit: number;
  landedCostPerUnit: number;
  grossProfitPerUnit: number;
  grossMarginPct: number;
  markupPct: number | null;
  channelFeesPerUnit: number;
  adCostPerUnit: number;
  returnReservePerUnit: number;
  commissionPerUnit: number;
  netProfitPerUnit: number;
  netMarginPct: number;
  totalBatchRevenue: number;
  totalBatchFeesAndAds: number;
  totalBatchNetProfit: number;
  batchRoiPct: number | null;
  breakEvenUnits: number | null;
  priceMultiplier: number | null;
  isLoss: boolean;
};

export type SensitivityCell = {
  freightDeltaPct: number;
  dutyDeltaPts: number;
  effectiveFreightTotal: number;
  effectiveDutyPct: number;
  effectiveDutyTotal: number;
  totalInvestment: number;
  landedCostPerUnit: number;
  landedCostDelta: number;
  dtcGrossMarginPct: number;
  dtcNetMarginPct: number;
};

export type TargetPricing = {
  targetNetMarginPct: number;
  requiredDtcPrice: number | null;
  requiredWholesalePrice: number | null;
  requiredWholesaleMultiplier: number | null;
};

export type LandedCostResult = {
  input: LandedCostInput;
  unitFobConverted: number;
  packagingConverted: number;
  fobGoodsTotal: number;
  packagingTotal: number;
  merchandiseTotal: number;
  freightTotal: number;
  insuranceTotal: number;
  dutiableBase: number;
  dutyTotal: number;
  brokerageTotal: number;
  inlandFreightTotal: number;
  totalShipmentInvestment: number;
  defectUnits: number;
  sellableUnits: number;
  landedCostPerOrderedUnit: number;
  landedCostPerSellableUnit: number;
  defectCostPerSellableUnit: number;
  layersPerSellableUnit: CostLayersPerUnit;
  dtc: ChannelMetrics;
  wholesale: ChannelMetrics;
  retailDiscountPct: number;
  targetPricing: TargetPricing;
  sensitivity: SensitivityCell[];
};

export type LandedCalculation =
  | { ok: true; value: LandedCostResult }
  | { ok: false; error: LandedErrorCode };

export const FREIGHT_DELTAS_PCT: readonly number[] = [-20, 0, 20];
export const DUTY_DELTAS_PTS: readonly number[] = [-5, 0, 5];

const EPSILON = 1e-9;

function isValidNumber(value: number, min: number, max: number, allowMin: boolean = true): boolean {
  if (!Number.isFinite(value)) return false;
  if (allowMin ? value < min : value <= min) return false;
  return value <= max;
}

function validateInput(input: LandedCostInput): LandedErrorCode | null {
  if (!isValidNumber(input.fxRate, 0, MAX_FX_RATE, false)) return 'invalidFxRate';
  if (
    !Number.isFinite(input.orderQuantity) ||
    !Number.isInteger(input.orderQuantity) ||
    input.orderQuantity < 1 ||
    input.orderQuantity > MAX_QTY
  ) {
    return 'invalidQuantity';
  }
  if (!isValidNumber(input.unitFobPrice, 0, MAX_MONEY)) return 'invalidFobPrice';
  if (!isValidNumber(input.packagingPerUnit, 0, MAX_MONEY)) return 'invalidPackaging';
  if (!isValidNumber(input.freightTotal, 0, MAX_MONEY)) return 'invalidFreight';
  if (!isValidNumber(input.insuranceTotal, 0, MAX_MONEY)) return 'invalidInsurance';
  if (!isValidNumber(input.dutyPct, 0, MAX_DUTY_PCT)) return 'invalidDutyPct';
  if (!isValidNumber(input.brokerageTotal, 0, MAX_MONEY)) return 'invalidBrokerage';
  if (!isValidNumber(input.inlandFreightTotal, 0, MAX_MONEY)) return 'invalidInlandFreight';
  if (!isValidNumber(input.defectRatePct, 0, 100) || input.defectRatePct >= 100) {
    return 'invalidDefectRate';
  }
  if (!isValidNumber(input.dtcPrice, 0, MAX_MONEY, false)) return 'invalidDtcPrice';
  if (!isValidNumber(input.paymentFeePct, 0, 100) || input.paymentFeePct >= 100) {
    return 'invalidPaymentFeePct';
  }
  if (!isValidNumber(input.paymentFeeFixed, 0, MAX_MONEY)) return 'invalidPaymentFeeFixed';
  if (!isValidNumber(input.fulfillmentPerUnit, 0, MAX_MONEY)) return 'invalidFulfillment';
  if (!isValidNumber(input.shippingSubsidyPerUnit, 0, MAX_MONEY)) return 'invalidShippingSubsidy';
  if (!isValidNumber(input.cacPerOrder, 0, MAX_MONEY)) return 'invalidCac';
  if (!isValidNumber(input.returnRatePct, 0, 100) || input.returnRatePct >= 100) {
    return 'invalidReturnRate';
  }
  if (input.wholesaleMode === 'price') {
    if (!isValidNumber(input.wholesalePrice, 0, MAX_MONEY, false)) return 'invalidWholesalePrice';
  } else if (!isValidNumber(input.wholesaleMultiplier, 0, 1000, false)) {
    return 'invalidWholesaleMultiplier';
  }
  if (!isValidNumber(input.brokerCommissionPct, 0, 100) || input.brokerCommissionPct >= 100) {
    return 'invalidBrokerCommission';
  }
  if (
    !isValidNumber(input.targetNetMarginPct, MIN_TARGET_MARGIN_PCT, 100) ||
    input.targetNetMarginPct >= 100
  ) {
    return 'invalidTargetMargin';
  }
  return null;
}

function computeDutyAndTotal(
  merchandiseTotal: number,
  freightTotal: number,
  insuranceTotal: number,
  dutyBase: DutyBase,
  dutyPct: number,
  brokerageTotal: number,
  inlandFreightTotal: number,
): { dutiableBase: number; dutyTotal: number; totalInvestment: number } {
  const dutiableBase =
    dutyBase === 'cif' ? merchandiseTotal + freightTotal + insuranceTotal : merchandiseTotal;
  const dutyTotal = dutiableBase * (dutyPct / 100);
  const totalInvestment =
    merchandiseTotal + freightTotal + insuranceTotal + dutyTotal + brokerageTotal + inlandFreightTotal;
  return { dutiableBase, dutyTotal, totalInvestment };
}

export function solveTargetDtcPrice(
  landedCostPerUnit: number,
  paymentFeePct: number,
  paymentFeeFixed: number,
  fulfillmentPerUnit: number,
  shippingSubsidyPerUnit: number,
  cacPerOrder: number,
  returnRatePct: number,
  targetNetMarginPct: number,
): number | null {
  const marginRatio = targetNetMarginPct / 100;
  const returnRatio = returnRatePct / 100;
  const paymentRatio = paymentFeePct / 100;
  const denominator = (1 - marginRatio) * (1 - returnRatio) - paymentRatio;
  if (!Number.isFinite(denominator) || denominator <= EPSILON) {
    return null;
  }
  const fixedNumerator =
    landedCostPerUnit + paymentFeeFixed + fulfillmentPerUnit + shippingSubsidyPerUnit + cacPerOrder;
  const required = fixedNumerator / denominator;
  if (!Number.isFinite(required) || required <= 0) {
    return null;
  }
  return required;
}

export function solveTargetWholesalePrice(
  landedCostPerUnit: number,
  brokerCommissionPct: number,
  targetNetMarginPct: number,
): number | null {
  const marginRatio = targetNetMarginPct / 100;
  const commissionRatio = brokerCommissionPct / 100;
  const denominator = 1 - commissionRatio - marginRatio;
  if (!Number.isFinite(denominator) || denominator <= EPSILON) {
    return null;
  }
  const required = landedCostPerUnit / denominator;
  if (!Number.isFinite(required) || required <= 0) {
    return null;
  }
  return required;
}

export function calculateLandedCost(input: LandedCostInput): LandedCalculation {
  const validationError = validateInput(input);
  if (validationError !== null) {
    return { ok: false, error: validationError };
  }

  const unitFobConverted = input.unitFobPrice * input.fxRate;
  const packagingConverted = input.packagingPerUnit * input.fxRate;
  const fobGoodsTotal = unitFobConverted * input.orderQuantity;
  const packagingTotal = packagingConverted * input.orderQuantity;
  const merchandiseTotal = fobGoodsTotal + packagingTotal;

  const { dutiableBase, dutyTotal, totalInvestment } = computeDutyAndTotal(
    merchandiseTotal,
    input.freightTotal,
    input.insuranceTotal,
    input.dutyBase,
    input.dutyPct,
    input.brokerageTotal,
    input.inlandFreightTotal,
  );

  const defectUnits = input.orderQuantity * (input.defectRatePct / 100);
  const sellableUnits = input.orderQuantity - defectUnits;
  if (!Number.isFinite(sellableUnits) || sellableUnits <= EPSILON) {
    return { ok: false, error: 'noSellableUnits' };
  }

  const landedCostPerOrderedUnit = totalInvestment / input.orderQuantity;
  const landedCostPerSellableUnit = totalInvestment / sellableUnits;
  const defectCostPerSellableUnit = landedCostPerSellableUnit - landedCostPerOrderedUnit;

  const layersPerSellableUnit: CostLayersPerUnit = {
    fobGoods: fobGoodsTotal / sellableUnits,
    packaging: packagingTotal / sellableUnits,
    freightAndInsurance: (input.freightTotal + input.insuranceTotal) / sellableUnits,
    duty: dutyTotal / sellableUnits,
    brokerageAndInland: (input.brokerageTotal + input.inlandFreightTotal) / sellableUnits,
  };

  // DTC Retail Unit Economics
  const dtcReturnReserve = input.dtcPrice * (input.returnRatePct / 100);
  const dtcNetRevenue = input.dtcPrice - dtcReturnReserve;
  const dtcPaymentFee = input.dtcPrice * (input.paymentFeePct / 100) + input.paymentFeeFixed;
  const dtcChannelFees = dtcPaymentFee + input.fulfillmentPerUnit + input.shippingSubsidyPerUnit;
  const dtcGrossProfit = dtcNetRevenue - landedCostPerSellableUnit;
  const dtcGrossMarginPct = dtcNetRevenue > EPSILON ? (dtcGrossProfit / dtcNetRevenue) * 100 : 0;
  const dtcMarkupPct =
    landedCostPerSellableUnit > EPSILON ? (dtcGrossProfit / landedCostPerSellableUnit) * 100 : null;
  const dtcNetProfit = dtcNetRevenue - landedCostPerSellableUnit - dtcChannelFees - input.cacPerOrder;
  const dtcNetMarginPct = dtcNetRevenue > EPSILON ? (dtcNetProfit / dtcNetRevenue) * 100 : 0;
  const dtcContributionBeforeCogs = dtcNetRevenue - dtcChannelFees - input.cacPerOrder;
  const dtcBreakEvenUnits =
    dtcContributionBeforeCogs > EPSILON ? totalInvestment / dtcContributionBeforeCogs : null;

  const dtc: ChannelMetrics = {
    grossPrice: input.dtcPrice,
    netRevenuePerUnit: dtcNetRevenue,
    landedCostPerUnit: landedCostPerSellableUnit,
    grossProfitPerUnit: dtcGrossProfit,
    grossMarginPct: dtcGrossMarginPct,
    markupPct: dtcMarkupPct,
    channelFeesPerUnit: dtcChannelFees,
    adCostPerUnit: input.cacPerOrder,
    returnReservePerUnit: dtcReturnReserve,
    commissionPerUnit: 0,
    netProfitPerUnit: dtcNetProfit,
    netMarginPct: dtcNetMarginPct,
    totalBatchRevenue: dtcNetRevenue * sellableUnits,
    totalBatchFeesAndAds: (dtcChannelFees + input.cacPerOrder) * sellableUnits,
    totalBatchNetProfit: dtcNetProfit * sellableUnits,
    batchRoiPct:
      totalInvestment > EPSILON ? ((dtcNetProfit * sellableUnits) / totalInvestment) * 100 : null,
    breakEvenUnits: dtcBreakEvenUnits,
    priceMultiplier:
      landedCostPerSellableUnit > EPSILON ? input.dtcPrice / landedCostPerSellableUnit : null,
    isLoss: dtcNetProfit < -EPSILON,
  };

  // Wholesale B2B Unit Economics
  const effectiveWholesalePrice =
    input.wholesaleMode === 'price'
      ? input.wholesalePrice
      : landedCostPerSellableUnit * input.wholesaleMultiplier;
  if (!Number.isFinite(effectiveWholesalePrice) || effectiveWholesalePrice <= 0) {
    return { ok: false, error: 'invalidWholesalePrice' };
  }
  const wholesaleCommission = effectiveWholesalePrice * (input.brokerCommissionPct / 100);
  const wholesaleNetRevenue = effectiveWholesalePrice - wholesaleCommission;
  const wholesaleGrossProfit = effectiveWholesalePrice - landedCostPerSellableUnit;
  const wholesaleGrossMarginPct = (wholesaleGrossProfit / effectiveWholesalePrice) * 100;
  const wholesaleMarkupPct =
    landedCostPerSellableUnit > EPSILON
      ? (wholesaleGrossProfit / landedCostPerSellableUnit) * 100
      : null;
  const wholesaleNetProfit = wholesaleNetRevenue - landedCostPerSellableUnit;
  const wholesaleNetMarginPct = (wholesaleNetProfit / effectiveWholesalePrice) * 100;
  const wholesaleContributionBeforeCogs = wholesaleNetRevenue;
  const wholesaleBreakEvenUnits =
    wholesaleContributionBeforeCogs > EPSILON
      ? totalInvestment / wholesaleContributionBeforeCogs
      : null;

  const wholesale: ChannelMetrics = {
    grossPrice: effectiveWholesalePrice,
    netRevenuePerUnit: wholesaleNetRevenue,
    landedCostPerUnit: landedCostPerSellableUnit,
    grossProfitPerUnit: wholesaleGrossProfit,
    grossMarginPct: wholesaleGrossMarginPct,
    markupPct: wholesaleMarkupPct,
    channelFeesPerUnit: wholesaleCommission,
    adCostPerUnit: 0,
    returnReservePerUnit: 0,
    commissionPerUnit: wholesaleCommission,
    netProfitPerUnit: wholesaleNetProfit,
    netMarginPct: wholesaleNetMarginPct,
    totalBatchRevenue: effectiveWholesalePrice * sellableUnits,
    totalBatchFeesAndAds: wholesaleCommission * sellableUnits,
    totalBatchNetProfit: wholesaleNetProfit * sellableUnits,
    batchRoiPct:
      totalInvestment > EPSILON
        ? ((wholesaleNetProfit * sellableUnits) / totalInvestment) * 100
        : null,
    breakEvenUnits: wholesaleBreakEvenUnits,
    priceMultiplier:
      landedCostPerSellableUnit > EPSILON
        ? effectiveWholesalePrice / landedCostPerSellableUnit
        : null,
    isLoss: wholesaleNetProfit < -EPSILON,
  };

  const retailDiscountPct =
    input.dtcPrice > EPSILON ? (1 - effectiveWholesalePrice / input.dtcPrice) * 100 : 0;

  // Target Margin Reverse Pricing Solver
  const requiredDtcPrice = solveTargetDtcPrice(
    landedCostPerSellableUnit,
    input.paymentFeePct,
    input.paymentFeeFixed,
    input.fulfillmentPerUnit,
    input.shippingSubsidyPerUnit,
    input.cacPerOrder,
    input.returnRatePct,
    input.targetNetMarginPct,
  );
  const requiredWholesalePrice = solveTargetWholesalePrice(
    landedCostPerSellableUnit,
    input.brokerCommissionPct,
    input.targetNetMarginPct,
  );
  const requiredWholesaleMultiplier =
    requiredWholesalePrice !== null && landedCostPerSellableUnit > EPSILON
      ? requiredWholesalePrice / landedCostPerSellableUnit
      : null;

  const targetPricing: TargetPricing = {
    targetNetMarginPct: input.targetNetMarginPct,
    requiredDtcPrice,
    requiredWholesalePrice,
    requiredWholesaleMultiplier,
  };

  // Freight & Duty Sensitivity Matrix
  const sensitivity: SensitivityCell[] = [];
  for (const freightDeltaPct of FREIGHT_DELTAS_PCT) {
    const effectiveFreightTotal = Math.max(0, input.freightTotal * (1 + freightDeltaPct / 100));
    for (const dutyDeltaPts of DUTY_DELTAS_PTS) {
      const effectiveDutyPct = Math.max(0, input.dutyPct + dutyDeltaPts);
      const scenario = computeDutyAndTotal(
        merchandiseTotal,
        effectiveFreightTotal,
        input.insuranceTotal,
        input.dutyBase,
        effectiveDutyPct,
        input.brokerageTotal,
        input.inlandFreightTotal,
      );
      const scenarioLandedUnit = scenario.totalInvestment / sellableUnits;
      const scenarioDtcGrossMargin =
        dtcNetRevenue > EPSILON ? ((dtcNetRevenue - scenarioLandedUnit) / dtcNetRevenue) * 100 : 0;
      const scenarioDtcNetProfit =
        dtcNetRevenue - scenarioLandedUnit - dtcChannelFees - input.cacPerOrder;
      const scenarioDtcNetMargin =
        dtcNetRevenue > EPSILON ? (scenarioDtcNetProfit / dtcNetRevenue) * 100 : 0;
      sensitivity.push({
        freightDeltaPct,
        dutyDeltaPts,
        effectiveFreightTotal,
        effectiveDutyPct,
        effectiveDutyTotal: scenario.dutyTotal,
        totalInvestment: scenario.totalInvestment,
        landedCostPerUnit: scenarioLandedUnit,
        landedCostDelta: scenarioLandedUnit - landedCostPerSellableUnit,
        dtcGrossMarginPct: scenarioDtcGrossMargin,
        dtcNetMarginPct: scenarioDtcNetMargin,
      });
    }
  }

  if (
    !Number.isFinite(totalInvestment) ||
    !Number.isFinite(landedCostPerSellableUnit) ||
    !Number.isFinite(dtc.totalBatchNetProfit) ||
    !Number.isFinite(wholesale.totalBatchNetProfit)
  ) {
    return { ok: false, error: 'overflow' };
  }

  return {
    ok: true,
    value: {
      input,
      unitFobConverted,
      packagingConverted,
      fobGoodsTotal,
      packagingTotal,
      merchandiseTotal,
      freightTotal: input.freightTotal,
      insuranceTotal: input.insuranceTotal,
      dutiableBase,
      dutyTotal,
      brokerageTotal: input.brokerageTotal,
      inlandFreightTotal: input.inlandFreightTotal,
      totalShipmentInvestment: totalInvestment,
      defectUnits,
      sellableUnits,
      landedCostPerOrderedUnit,
      landedCostPerSellableUnit,
      defectCostPerSellableUnit,
      layersPerSellableUnit,
      dtc,
      wholesale,
      retailDiscountPct,
      targetPricing,
      sensitivity,
    },
  };
}

function moneyDecimals(currency: CurrencySymbol): number {
  return currency === '₫' ? 0 : 2;
}

function formatPlainMoney(value: number, currency: CurrencySymbol): string {
  const decimals = moneyDecimals(currency);
  const absFormatted = Math.abs(value).toFixed(decimals);
  const sign = value < 0 ? '-' : '';
  return currency === '₫' ? `${sign}${absFormatted}${currency}` : `${sign}${currency}${absFormatted}`;
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

function formatCsvRow(cells: readonly string[]): string {
  return cells.map(escapeCsvCell).join(',');
}

export function buildEconomicsSummary(
  result: LandedCostResult,
  labels: Record<string, string>,
): string {
  const c = result.input.currency;
  const lines: string[] = [
    labels.summaryTitle ?? 'E-Commerce Landed Cost & Wholesale Margin Summary',
    `${labels.dutyBaseLabel ?? 'Duty base'}: ${result.input.dutyBase.toUpperCase()} (${result.input.dutyPct.toFixed(1)}%)`,
    `${labels.orderQuantityLabel ?? 'Order quantity'}: ${result.input.orderQuantity} | ${labels.sellableUnitsLabel ?? 'Sellable units'}: ${Number(result.sellableUnits.toFixed(2))}`,
    `${labels.statTotalInvestment ?? 'Total shipment investment'}: ${formatPlainMoney(result.totalShipmentInvestment, c)}`,
    `${labels.statLandedUnit ?? 'Landed cost / sellable unit'}: ${formatPlainMoney(result.landedCostPerSellableUnit, c)}`,
    '',
    `${labels.dtcHeading ?? 'DTC retail'} (${formatPlainMoney(result.dtc.grossPrice, c)}):`,
    `- ${labels.grossMarginLabel ?? 'Gross margin'}: ${result.dtc.grossMarginPct.toFixed(1)}% (${formatPlainMoney(result.dtc.grossProfitPerUnit, c)}/u)`,
    `- ${labels.netProfitUnitLabel ?? 'Net profit / unit'}: ${formatPlainMoney(result.dtc.netProfitPerUnit, c)} (${result.dtc.netMarginPct.toFixed(1)}%)`,
    `- ${labels.batchNetProfitLabel ?? 'Total batch net profit'}: ${formatPlainMoney(result.dtc.totalBatchNetProfit, c)}`,
    '',
    `${labels.wholesaleHeading ?? 'Wholesale B2B'} (${formatPlainMoney(result.wholesale.grossPrice, c)}):`,
    `- ${labels.grossMarginLabel ?? 'Gross margin'}: ${result.wholesale.grossMarginPct.toFixed(1)}% (${formatPlainMoney(result.wholesale.grossProfitPerUnit, c)}/u)`,
    `- ${labels.netProfitUnitLabel ?? 'Net profit / unit'}: ${formatPlainMoney(result.wholesale.netProfitPerUnit, c)} (${result.wholesale.netMarginPct.toFixed(1)}%)`,
    `- ${labels.batchNetProfitLabel ?? 'Total batch net profit'}: ${formatPlainMoney(result.wholesale.totalBatchNetProfit, c)}`,
    '',
    `${labels.targetHeading ?? 'Target margin pricing'} (${result.targetPricing.targetNetMarginPct.toFixed(1)}%):`,
    `- ${labels.targetDtcPriceLabel ?? 'Required DTC price'}: ${result.targetPricing.requiredDtcPrice === null ? labels.notFeasible ?? 'N/A' : formatPlainMoney(result.targetPricing.requiredDtcPrice, c)}`,
    `- ${labels.targetWholesalePriceLabel ?? 'Required wholesale price'}: ${result.targetPricing.requiredWholesalePrice === null ? labels.notFeasible ?? 'N/A' : formatPlainMoney(result.targetPricing.requiredWholesalePrice, c)}`,
  ];
  return lines.join('\n');
}

export function buildLandedCostCsv(
  result: LandedCostResult,
  labels: Record<string, string>,
): string {
  const c = result.input.currency;
  const d = moneyDecimals(c);
  const lines: string[] = [];

  lines.push(formatCsvRow([labels.csvSectionShipment ?? 'Shipment & landed cost', '', '']));
  lines.push(
    formatCsvRow([
      labels.csvMetric ?? 'Metric',
      labels.csvTotal ?? 'Total',
      labels.csvPerSellable ?? 'Per sellable unit',
    ]),
  );

  const shipmentRows: Array<[string, string, string]> = [
    [
      labels.layerFob ?? 'FOB goods',
      result.fobGoodsTotal.toFixed(d),
      result.layersPerSellableUnit.fobGoods.toFixed(d),
    ],
    [
      labels.layerPackaging ?? 'Packaging & labeling',
      result.packagingTotal.toFixed(d),
      result.layersPerSellableUnit.packaging.toFixed(d),
    ],
    [
      labels.layerFreightIns ?? 'Freight & marine insurance',
      (result.freightTotal + result.insuranceTotal).toFixed(d),
      result.layersPerSellableUnit.freightAndInsurance.toFixed(d),
    ],
    [
      `${labels.layerDuty ?? 'Import duty'} (${result.input.dutyBase.toUpperCase()} ${result.input.dutyPct.toFixed(1)}%)`,
      result.dutyTotal.toFixed(d),
      result.layersPerSellableUnit.duty.toFixed(d),
    ],
    [
      labels.layerLogistics ?? 'Brokerage & inland freight',
      (result.brokerageTotal + result.inlandFreightTotal).toFixed(d),
      result.layersPerSellableUnit.brokerageAndInland.toFixed(d),
    ],
    [
      labels.statTotalInvestment ?? 'Total shipment investment',
      result.totalShipmentInvestment.toFixed(d),
      result.landedCostPerSellableUnit.toFixed(d),
    ],
    [labels.orderQuantityLabel ?? 'Order quantity', String(result.input.orderQuantity), ''],
    [labels.defectUnitsLabel ?? 'Defect / shrinkage units', result.defectUnits.toFixed(2), ''],
    [labels.sellableUnitsLabel ?? 'Sellable units', result.sellableUnits.toFixed(2), ''],
    [
      labels.landedPerOrderedLabel ?? 'Landed cost / ordered unit',
      result.landedCostPerOrderedUnit.toFixed(d),
      '',
    ],
    [
      labels.defectCostLabel ?? 'Defect cost impact / sellable unit',
      result.defectCostPerSellableUnit.toFixed(d),
      '',
    ],
  ];

  for (const row of shipmentRows) {
    lines.push(formatCsvRow(row));
  }

  lines.push('');
  lines.push(formatCsvRow([labels.csvSectionChannels ?? 'Channel unit economics', '', '']));
  lines.push(
    formatCsvRow([
      labels.csvMetric ?? 'Metric',
      labels.dtcHeading ?? 'DTC retail',
      labels.wholesaleHeading ?? 'Wholesale B2B',
    ]),
  );

  const channelRows: Array<[string, string, string]> = [
    [
      labels.sellingPriceCol ?? 'Selling price',
      result.dtc.grossPrice.toFixed(d),
      result.wholesale.grossPrice.toFixed(d),
    ],
    [
      labels.netRevenueCol ?? 'Net revenue / unit',
      result.dtc.netRevenuePerUnit.toFixed(d),
      result.wholesale.netRevenuePerUnit.toFixed(d),
    ],
    [
      labels.statLandedUnit ?? 'Landed cost / unit',
      result.dtc.landedCostPerUnit.toFixed(d),
      result.wholesale.landedCostPerUnit.toFixed(d),
    ],
    [
      labels.grossProfitUnitLabel ?? 'Gross profit / unit',
      result.dtc.grossProfitPerUnit.toFixed(d),
      result.wholesale.grossProfitPerUnit.toFixed(d),
    ],
    [
      labels.grossMarginLabel ?? 'Gross margin %',
      `${result.dtc.grossMarginPct.toFixed(2)}%`,
      `${result.wholesale.grossMarginPct.toFixed(2)}%`,
    ],
    [
      labels.markupLabel ?? 'Markup %',
      result.dtc.markupPct === null ? labels.notFeasible ?? 'N/A' : `${result.dtc.markupPct.toFixed(2)}%`,
      result.wholesale.markupPct === null
        ? labels.notFeasible ?? 'N/A'
        : `${result.wholesale.markupPct.toFixed(2)}%`,
    ],
    [
      labels.channelFeesLabel ?? 'Channel fees & commission / unit',
      result.dtc.channelFeesPerUnit.toFixed(d),
      result.wholesale.channelFeesPerUnit.toFixed(d),
    ],
    [
      labels.cacPerOrderLabel ?? 'Ad / CAC per order',
      result.dtc.adCostPerUnit.toFixed(d),
      result.wholesale.adCostPerUnit.toFixed(d),
    ],
    [
      labels.netProfitUnitLabel ?? 'Net profit / unit',
      result.dtc.netProfitPerUnit.toFixed(d),
      result.wholesale.netProfitPerUnit.toFixed(d),
    ],
    [
      labels.netMarginLabel ?? 'Net margin %',
      `${result.dtc.netMarginPct.toFixed(2)}%`,
      `${result.wholesale.netMarginPct.toFixed(2)}%`,
    ],
    [
      labels.batchRevenueLabel ?? 'Total batch revenue',
      result.dtc.totalBatchRevenue.toFixed(d),
      result.wholesale.totalBatchRevenue.toFixed(d),
    ],
    [
      labels.batchNetProfitLabel ?? 'Total batch net profit',
      result.dtc.totalBatchNetProfit.toFixed(d),
      result.wholesale.totalBatchNetProfit.toFixed(d),
    ],
    [
      labels.batchRoiLabel ?? 'Batch ROI %',
      result.dtc.batchRoiPct === null ? labels.notFeasible ?? 'N/A' : `${result.dtc.batchRoiPct.toFixed(2)}%`,
      result.wholesale.batchRoiPct === null
        ? labels.notFeasible ?? 'N/A'
        : `${result.wholesale.batchRoiPct.toFixed(2)}%`,
    ],
  ];

  for (const row of channelRows) {
    lines.push(formatCsvRow(row));
  }

  lines.push('');
  lines.push(formatCsvRow([labels.csvSectionSensitivity ?? 'Freight & duty sensitivity', '', '', '', '']));
  lines.push(
    formatCsvRow([
      labels.colFreightDelta ?? 'Freight change',
      labels.colDutyRate ?? 'Duty %',
      labels.statLandedUnit ?? 'Landed cost / unit',
      labels.colCostDelta ?? 'Cost delta / unit',
      labels.colDtcGrossMargin ?? 'DTC gross margin %',
    ]),
  );

  for (const cell of result.sensitivity) {
    const fSign = cell.freightDeltaPct > 0 ? '+' : '';
    const dSign = cell.landedCostDelta > 0 ? '+' : '';
    lines.push(
      formatCsvRow([
        `${fSign}${cell.freightDeltaPct}%`,
        `${cell.effectiveDutyPct.toFixed(1)}%`,
        cell.landedCostPerUnit.toFixed(d),
        `${dSign}${cell.landedCostDelta.toFixed(d)}`,
        `${cell.dtcGrossMarginPct.toFixed(2)}%`,
      ]),
    );
  }

  lines.push('');
  lines.push(
    formatCsvRow([
      labels.csvSectionTarget ?? 'Target net margin reverse pricing',
      `${result.targetPricing.targetNetMarginPct.toFixed(1)}%`,
    ]),
  );
  lines.push(
    formatCsvRow([
      labels.targetDtcPriceLabel ?? 'Required DTC price',
      result.targetPricing.requiredDtcPrice === null
        ? labels.notFeasible ?? 'N/A'
        : result.targetPricing.requiredDtcPrice.toFixed(d),
    ]),
  );
  lines.push(
    formatCsvRow([
      labels.targetWholesalePriceLabel ?? 'Required wholesale price',
      result.targetPricing.requiredWholesalePrice === null
        ? labels.notFeasible ?? 'N/A'
        : result.targetPricing.requiredWholesalePrice.toFixed(d),
    ]),
  );

  return lines.join('\r\n');
}
