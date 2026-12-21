export type BusinessMode = 'ecommerce' | 'saas';

export type PresetId =
  | 'dtc-apparel'
  | 'skincare'
  | 'electronics'
  | 'b2b-saas'
  | 'local-leadgen';

export type RoasInput = {
  mode: BusinessMode;
  // E-commerce / DTC inputs
  aov: number;
  cogs: number;
  shipping: number;
  packaging: number;
  paymentPct: number;
  paymentFixed: number;
  refundRatePct: number;
  // SaaS / Lead-Gen inputs
  mrr: number;
  grossMarginPct: number;
  monthlyChurnPct: number;
  closeRatePct: number;
  // Shared profitability & funnel inputs
  targetMarginPct: number;
  monthlyAdSpend: number;
  organicRevenue: number;
  cpc: number;
  cvrPct: number;
  ctrPct: number;
};

export type RoasErrorCode =
  | 'invalidNumber'
  | 'aovRange'
  | 'cogsRange'
  | 'shippingRange'
  | 'packagingRange'
  | 'paymentPctRange'
  | 'paymentFixedRange'
  | 'refundRateRange'
  | 'mrrRange'
  | 'grossMarginRange'
  | 'monthlyChurnRange'
  | 'closeRateRange'
  | 'targetMarginRange'
  | 'adSpendRange'
  | 'organicRevenueRange'
  | 'cpcRange'
  | 'cvrRange'
  | 'ctrRange'
  | 'nonPositiveMargin';

export type HealthStatus = 'profitable' | 'marginal' | 'losing';

export type ProfitCurvePoint = {
  roas: number;
  revenue: number;
  grossProfit: number;
  netProfit: number;
  poas: number;
};

export type SensitivityCell = {
  cpc: number;
  cvrPct: number;
  cpcFactor: number;
  cvrFactor: number;
  conversions: number;
  revenue: number;
  netProfit: number;
  roas: number;
  cpa: number | null;
  status: HealthStatus;
  isCurrent: boolean;
};

export type SensitivityMatrix = {
  cpcValues: number[];
  cvrValues: number[];
  cpcFactors: number[];
  cvrFactors: number[];
  rows: SensitivityCell[][];
};

export type LeverImpact = {
  cvrLift20ProfitDelta: number;
  cpcDrop20ProfitDelta: number;
  strongerLever: 'cvr' | 'cpc' | 'equal';
};

export type RoasResultData = {
  mode: BusinessMode;
  unitRevenue: number;
  netRevenuePerOrder: number;
  paymentFeePerOrder: number;
  totalVariableCostPerOrder: number;
  contributionMargin: number;
  contributionMarginRatio: number;
  effectiveMarginOnNetRevenue: number | null;
  avgLifespanMonths: number | null;
  ltvRevenue: number | null;
  breakEvenRoas: number;
  maxAllowableCpa: number;
  maxAllowableCpl: number | null;
  targetRoas: number | null;
  targetCpa: number | null;
  targetCpl: number | null;
  targetReachable: boolean;
  // Funnel metrics
  monthlyAdSpend: number;
  organicRevenue: number;
  clicks: number;
  impressions: number | null;
  cpm: number | null;
  leads: number | null;
  cpl: number | null;
  conversions: number;
  revenue: number;
  blendedRevenue: number;
  grossProfit: number;
  netProfit: number;
  netMarginAfterAdsRatio: number | null;
  actualRoas: number;
  actualCpa: number | null;
  mer: number;
  poas: number;
  paybackMonths: number | null;
  ltvToCac: number | null;
  breakEvenRoasGap: number;
  breakEvenCpaGap: number | null;
  healthStatus: HealthStatus;
  // Visualizations & sensitivity
  profitCurve: ProfitCurvePoint[];
  sensitivity: SensitivityMatrix;
  leverImpact: LeverImpact;
};

export type RoasResult =
  | { ok: true; data: RoasResultData }
  | { ok: false; error: RoasErrorCode };

export type ScenarioSnapshot = {
  slot: 'A' | 'B';
  label: string;
  input: RoasInput;
  data: RoasResultData;
};

export const LIMITS = {
  minAov: 1,
  maxAov: 1_000_000,
  minCost: 0,
  maxCost: 1_000_000,
  minPaymentPct: 0,
  maxPaymentPct: 30,
  minPaymentFixed: 0,
  maxPaymentFixed: 500,
  minRefundRatePct: 0,
  maxRefundRatePct: 80,
  minMrr: 1,
  maxMrr: 1_000_000,
  minGrossMarginPct: 1,
  maxGrossMarginPct: 100,
  minMonthlyChurnPct: 0.1,
  maxMonthlyChurnPct: 99,
  minCloseRatePct: 0.1,
  maxCloseRatePct: 100,
  minTargetMarginPct: 0,
  maxTargetMarginPct: 95,
  minAdSpend: 1,
  maxAdSpend: 100_000_000,
  minOrganicRevenue: 0,
  maxOrganicRevenue: 500_000_000,
  minCpc: 0.01,
  maxCpc: 1_000,
  minCvrPct: 0.05,
  maxCvrPct: 100,
  minCtrPct: 0,
  maxCtrPct: 100,
} as const;

export const CURVE_ROAS_MIN = 0.5;
export const CURVE_ROAS_MAX = 6.0;
export const CURVE_STEPS = 23; // 0.25x steps from 0.5x to 6.0x

export const SENSITIVITY_CPC_FACTORS = [0.7, 0.85, 1.0, 1.15, 1.3] as const;
export const SENSITIVITY_CVR_FACTORS = [0.6, 0.8, 1.0, 1.25, 1.5] as const;

export const INDUSTRY_PRESETS: Record<PresetId, RoasInput> = {
  'dtc-apparel': {
    mode: 'ecommerce',
    aov: 85,
    cogs: 24,
    shipping: 7.5,
    packaging: 2.0,
    paymentPct: 2.9,
    paymentFixed: 0.3,
    refundRatePct: 8,
    mrr: 150,
    grossMarginPct: 80,
    monthlyChurnPct: 3.5,
    closeRatePct: 18,
    targetMarginPct: 15,
    monthlyAdSpend: 15000,
    organicRevenue: 5000,
    cpc: 1.1,
    cvrPct: 2.6,
    ctrPct: 1.6,
  },
  skincare: {
    mode: 'ecommerce',
    aov: 72,
    cogs: 12,
    shipping: 6.0,
    packaging: 2.5,
    paymentPct: 2.9,
    paymentFixed: 0.3,
    refundRatePct: 3,
    mrr: 150,
    grossMarginPct: 80,
    monthlyChurnPct: 3.5,
    closeRatePct: 18,
    targetMarginPct: 22,
    monthlyAdSpend: 20000,
    organicRevenue: 10000,
    cpc: 1.35,
    cvrPct: 3.8,
    ctrPct: 1.8,
  },
  electronics: {
    mode: 'ecommerce',
    aov: 240,
    cogs: 148,
    shipping: 12.0,
    packaging: 3.5,
    paymentPct: 2.9,
    paymentFixed: 0.3,
    refundRatePct: 6,
    mrr: 150,
    grossMarginPct: 80,
    monthlyChurnPct: 3.5,
    closeRatePct: 18,
    targetMarginPct: 8,
    monthlyAdSpend: 25000,
    organicRevenue: 8000,
    cpc: 1.65,
    cvrPct: 1.9,
    ctrPct: 1.3,
  },
  'b2b-saas': {
    mode: 'saas',
    aov: 85,
    cogs: 24,
    shipping: 7.5,
    packaging: 2.0,
    paymentPct: 2.9,
    paymentFixed: 0.3,
    refundRatePct: 8,
    mrr: 150,
    grossMarginPct: 80,
    monthlyChurnPct: 3.5,
    closeRatePct: 18,
    targetMarginPct: 30,
    monthlyAdSpend: 12000,
    organicRevenue: 6000,
    cpc: 4.5,
    cvrPct: 4.5,
    ctrPct: 1.2,
  },
  'local-leadgen': {
    mode: 'saas',
    aov: 85,
    cogs: 24,
    shipping: 7.5,
    packaging: 2.0,
    paymentPct: 2.9,
    paymentFixed: 0.3,
    refundRatePct: 8,
    mrr: 450,
    grossMarginPct: 55,
    monthlyChurnPct: 25,
    closeRatePct: 28,
    targetMarginPct: 20,
    monthlyAdSpend: 5000,
    organicRevenue: 2500,
    cpc: 9.5,
    cvrPct: 8.0,
    ctrPct: 2.4,
  },
};

export const PRESET_IDS: readonly PresetId[] = [
  'dtc-apparel',
  'skincare',
  'electronics',
  'b2b-saas',
  'local-leadgen',
];

export const DEFAULT_INPUT: RoasInput = { ...INDUSTRY_PRESETS['dtc-apparel'] };

function isFiniteNum(v: number): boolean {
  return typeof v === 'number' && Number.isFinite(v);
}

function classifyHealth(
  netProfit: number,
  actualRoas: number,
  targetRoas: number | null,
): HealthStatus {
  if (netProfit < -0.005) return 'losing';
  if (targetRoas !== null && actualRoas >= targetRoas - 0.0005) return 'profitable';
  if (targetRoas === null && netProfit >= 0) return 'marginal';
  return 'marginal';
}

function validateInput(input: RoasInput): RoasErrorCode | null {
  if (
    !isFiniteNum(input.targetMarginPct) ||
    !isFiniteNum(input.monthlyAdSpend) ||
    !isFiniteNum(input.organicRevenue) ||
    !isFiniteNum(input.cpc) ||
    !isFiniteNum(input.cvrPct) ||
    !isFiniteNum(input.ctrPct)
  ) {
    return 'invalidNumber';
  }

  if (input.mode === 'ecommerce') {
    if (
      !isFiniteNum(input.aov) ||
      !isFiniteNum(input.cogs) ||
      !isFiniteNum(input.shipping) ||
      !isFiniteNum(input.packaging) ||
      !isFiniteNum(input.paymentPct) ||
      !isFiniteNum(input.paymentFixed) ||
      !isFiniteNum(input.refundRatePct)
    ) {
      return 'invalidNumber';
    }
    if (input.aov < LIMITS.minAov || input.aov > LIMITS.maxAov) return 'aovRange';
    if (input.cogs < LIMITS.minCost || input.cogs > LIMITS.maxCost) return 'cogsRange';
    if (input.shipping < LIMITS.minCost || input.shipping > LIMITS.maxCost) return 'shippingRange';
    if (input.packaging < LIMITS.minCost || input.packaging > LIMITS.maxCost) {
      return 'packagingRange';
    }
    if (input.paymentPct < LIMITS.minPaymentPct || input.paymentPct > LIMITS.maxPaymentPct) {
      return 'paymentPctRange';
    }
    if (
      input.paymentFixed < LIMITS.minPaymentFixed ||
      input.paymentFixed > LIMITS.maxPaymentFixed
    ) {
      return 'paymentFixedRange';
    }
    if (
      input.refundRatePct < LIMITS.minRefundRatePct ||
      input.refundRatePct > LIMITS.maxRefundRatePct
    ) {
      return 'refundRateRange';
    }
  } else {
    if (
      !isFiniteNum(input.mrr) ||
      !isFiniteNum(input.grossMarginPct) ||
      !isFiniteNum(input.monthlyChurnPct) ||
      !isFiniteNum(input.closeRatePct)
    ) {
      return 'invalidNumber';
    }
    if (input.mrr < LIMITS.minMrr || input.mrr > LIMITS.maxMrr) return 'mrrRange';
    if (
      input.grossMarginPct < LIMITS.minGrossMarginPct ||
      input.grossMarginPct > LIMITS.maxGrossMarginPct
    ) {
      return 'grossMarginRange';
    }
    if (
      input.monthlyChurnPct < LIMITS.minMonthlyChurnPct ||
      input.monthlyChurnPct > LIMITS.maxMonthlyChurnPct
    ) {
      return 'monthlyChurnRange';
    }
    if (
      input.closeRatePct < LIMITS.minCloseRatePct ||
      input.closeRatePct > LIMITS.maxCloseRatePct
    ) {
      return 'closeRateRange';
    }
  }

  if (
    input.targetMarginPct < LIMITS.minTargetMarginPct ||
    input.targetMarginPct > LIMITS.maxTargetMarginPct
  ) {
    return 'targetMarginRange';
  }
  if (input.monthlyAdSpend < LIMITS.minAdSpend || input.monthlyAdSpend > LIMITS.maxAdSpend) {
    return 'adSpendRange';
  }
  if (
    input.organicRevenue < LIMITS.minOrganicRevenue ||
    input.organicRevenue > LIMITS.maxOrganicRevenue
  ) {
    return 'organicRevenueRange';
  }
  if (input.cpc < LIMITS.minCpc || input.cpc > LIMITS.maxCpc) return 'cpcRange';
  if (input.cvrPct < LIMITS.minCvrPct || input.cvrPct > LIMITS.maxCvrPct) return 'cvrRange';
  if (input.ctrPct < LIMITS.minCtrPct || input.ctrPct > LIMITS.maxCtrPct) return 'ctrRange';

  return null;
}

function simulateFunnelPoint(
  mode: BusinessMode,
  monthlyAdSpend: number,
  cpc: number,
  cvrPct: number,
  closeRate: number,
  unitRevenue: number,
  contributionMargin: number,
): {
  conversions: number;
  revenue: number;
  grossProfit: number;
  netProfit: number;
  roas: number;
  cpa: number | null;
} {
  const clicks = monthlyAdSpend / cpc;
  const cvr = cvrPct / 100;
  const conversions = mode === 'ecommerce' ? clicks * cvr : clicks * cvr * closeRate;
  const revenue = conversions * unitRevenue;
  const grossProfit = conversions * contributionMargin;
  const netProfit = grossProfit - monthlyAdSpend;
  const roas = monthlyAdSpend > 0 ? revenue / monthlyAdSpend : 0;
  const cpa = conversions > 0 ? monthlyAdSpend / conversions : null;
  return { conversions, revenue, grossProfit, netProfit, roas, cpa };
}

export function buildProfitCurve(
  monthlyAdSpend: number,
  contributionMarginRatio: number,
): ProfitCurvePoint[] {
  const points: ProfitCurvePoint[] = [];
  const step = (CURVE_ROAS_MAX - CURVE_ROAS_MIN) / (CURVE_STEPS - 1);
  for (let i = 0; i < CURVE_STEPS; i++) {
    const roas = Number((CURVE_ROAS_MIN + i * step).toFixed(4));
    const revenue = monthlyAdSpend * roas;
    const grossProfit = revenue * contributionMarginRatio;
    const netProfit = grossProfit - monthlyAdSpend;
    const poas = monthlyAdSpend > 0 ? grossProfit / monthlyAdSpend : 0;
    points.push({ roas, revenue, grossProfit, netProfit, poas });
  }
  return points;
}

export function calculateRoas(input: RoasInput): RoasResult {
  const validationError = validateInput(input);
  if (validationError !== null) {
    return { ok: false, error: validationError };
  }

  let unitRevenue: number;
  let netRevenuePerOrder: number;
  let paymentFeePerOrder: number;
  let totalVariableCostPerOrder: number;
  let contributionMargin: number;
  let contributionMarginRatio: number;
  let effectiveMarginOnNetRevenue: number | null;
  let avgLifespanMonths: number | null = null;
  let ltvRevenue: number | null = null;
  let closeRate = 1;

  if (input.mode === 'ecommerce') {
    const refundRate = input.refundRatePct / 100;
    unitRevenue = input.aov;
    netRevenuePerOrder = input.aov * (1 - refundRate);
    paymentFeePerOrder = input.aov * (input.paymentPct / 100) + input.paymentFixed;
    totalVariableCostPerOrder =
      input.cogs + input.shipping + input.packaging + paymentFeePerOrder;
    contributionMargin = netRevenuePerOrder - totalVariableCostPerOrder;
    contributionMarginRatio = contributionMargin / input.aov;
    effectiveMarginOnNetRevenue =
      netRevenuePerOrder > 0 ? contributionMargin / netRevenuePerOrder : null;
  } else {
    const grossMargin = input.grossMarginPct / 100;
    const monthlyChurn = input.monthlyChurnPct / 100;
    closeRate = input.closeRatePct / 100;
    avgLifespanMonths = 1 / monthlyChurn;
    ltvRevenue = input.mrr * avgLifespanMonths;
    unitRevenue = ltvRevenue;
    netRevenuePerOrder = ltvRevenue;
    paymentFeePerOrder = 0;
    totalVariableCostPerOrder = ltvRevenue * (1 - grossMargin);
    contributionMargin = ltvRevenue * grossMargin;
    contributionMarginRatio = grossMargin;
    effectiveMarginOnNetRevenue = grossMargin;
  }

  if (contributionMargin <= 0 || contributionMarginRatio <= 0) {
    return { ok: false, error: 'nonPositiveMargin' };
  }

  const targetMargin = input.targetMarginPct / 100;
  const breakEvenRoas = 1 / contributionMarginRatio;
  const maxAllowableCpa = contributionMargin;
  const maxAllowableCpl = input.mode === 'saas' ? maxAllowableCpa * closeRate : null;

  const targetMarginHeadroom = contributionMarginRatio - targetMargin;
  const targetReachable = targetMarginHeadroom > 0.0001;
  const targetRoas = targetReachable ? 1 / targetMarginHeadroom : null;
  const targetCpa = targetReachable ? unitRevenue * targetMarginHeadroom : null;
  const targetCpl =
    targetReachable && targetCpa !== null && input.mode === 'saas'
      ? targetCpa * closeRate
      : null;

  // Funnel simulation
  const clicks = input.monthlyAdSpend / input.cpc;
  const ctr = input.ctrPct / 100;
  const impressions = ctr > 0 ? clicks / ctr : null;
  const cpm = impressions !== null && impressions > 0 ? (input.monthlyAdSpend / impressions) * 1000 : null;
  const cvr = input.cvrPct / 100;
  const leads = input.mode === 'saas' ? clicks * cvr : null;
  const cpl = leads !== null && leads > 0 ? input.monthlyAdSpend / leads : null;
  const conversions = input.mode === 'ecommerce' ? clicks * cvr : (leads ?? 0) * closeRate;
  const revenue = conversions * unitRevenue;
  const blendedRevenue = revenue + input.organicRevenue;
  const grossProfit = conversions * contributionMargin;
  const netProfit = grossProfit - input.monthlyAdSpend;
  const netMarginAfterAdsRatio = revenue > 0 ? netProfit / revenue : null;
  const actualRoas = revenue / input.monthlyAdSpend;
  const actualCpa = conversions > 0 ? input.monthlyAdSpend / conversions : null;
  const mer = blendedRevenue / input.monthlyAdSpend;
  const poas = grossProfit / input.monthlyAdSpend;

  const monthlyGrossProfitPerCustomer =
    input.mode === 'saas' ? input.mrr * (input.grossMarginPct / 100) : null;
  const paybackMonths =
    input.mode === 'saas' &&
    actualCpa !== null &&
    monthlyGrossProfitPerCustomer !== null &&
    monthlyGrossProfitPerCustomer > 0
      ? actualCpa / monthlyGrossProfitPerCustomer
      : null;
  const ltvToCac =
    input.mode === 'saas' && actualCpa !== null && actualCpa > 0
      ? contributionMargin / actualCpa
      : null;

  const breakEvenRoasGap = actualRoas - breakEvenRoas;
  const breakEvenCpaGap = actualCpa !== null ? maxAllowableCpa - actualCpa : null;
  const healthStatus = classifyHealth(netProfit, actualRoas, targetRoas);

  // Profit curve
  const profitCurve = buildProfitCurve(input.monthlyAdSpend, contributionMarginRatio);

  // Sensitivity Matrix (rows = CVR levels, cols = CPC levels)
  const cpcFactors = [...SENSITIVITY_CPC_FACTORS];
  const cvrFactors = [...SENSITIVITY_CVR_FACTORS];
  const cpcValues = cpcFactors.map((f) => Math.max(LIMITS.minCpc, Number((input.cpc * f).toFixed(4))));
  const cvrValues = cvrFactors.map((f) =>
    Math.min(LIMITS.maxCvrPct, Math.max(LIMITS.minCvrPct, Number((input.cvrPct * f).toFixed(4)))),
  );

  const rows: SensitivityCell[][] = cvrValues.map((cvrVal, rIdx) =>
    cpcValues.map((cpcVal, cIdx) => {
      const sim = simulateFunnelPoint(
        input.mode,
        input.monthlyAdSpend,
        cpcVal,
        cvrVal,
        closeRate,
        unitRevenue,
        contributionMargin,
      );
      return {
        cpc: cpcVal,
        cvrPct: cvrVal,
        cpcFactor: cpcFactors[cIdx],
        cvrFactor: cvrFactors[rIdx],
        conversions: sim.conversions,
        revenue: sim.revenue,
        netProfit: sim.netProfit,
        roas: sim.roas,
        cpa: sim.cpa,
        status: classifyHealth(sim.netProfit, sim.roas, targetRoas),
        isCurrent: cpcFactors[cIdx] === 1.0 && cvrFactors[rIdx] === 1.0,
      };
    }),
  );

  // Lever impact comparison (+20% CVR vs -20% CPC)
  const cvrLiftSim = simulateFunnelPoint(
    input.mode,
    input.monthlyAdSpend,
    input.cpc,
    Math.min(LIMITS.maxCvrPct, input.cvrPct * 1.2),
    closeRate,
    unitRevenue,
    contributionMargin,
  );
  const cpcDropSim = simulateFunnelPoint(
    input.mode,
    input.monthlyAdSpend,
    Math.max(LIMITS.minCpc, input.cpc * 0.8),
    input.cvrPct,
    closeRate,
    unitRevenue,
    contributionMargin,
  );
  const cvrLift20ProfitDelta = cvrLiftSim.netProfit - netProfit;
  const cpcDrop20ProfitDelta = cpcDropSim.netProfit - netProfit;
  const strongerLever: LeverImpact['strongerLever'] =
    Math.abs(cvrLift20ProfitDelta - cpcDrop20ProfitDelta) < 0.01
      ? 'equal'
      : cvrLift20ProfitDelta > cpcDrop20ProfitDelta
        ? 'cvr'
        : 'cpc';

  return {
    ok: true,
    data: {
      mode: input.mode,
      unitRevenue,
      netRevenuePerOrder,
      paymentFeePerOrder,
      totalVariableCostPerOrder,
      contributionMargin,
      contributionMarginRatio,
      effectiveMarginOnNetRevenue,
      avgLifespanMonths,
      ltvRevenue,
      breakEvenRoas,
      maxAllowableCpa,
      maxAllowableCpl,
      targetRoas,
      targetCpa,
      targetCpl,
      targetReachable,
      monthlyAdSpend: input.monthlyAdSpend,
      organicRevenue: input.organicRevenue,
      clicks,
      impressions,
      cpm,
      leads,
      cpl,
      conversions,
      revenue,
      blendedRevenue,
      grossProfit,
      netProfit,
      netMarginAfterAdsRatio,
      actualRoas,
      actualCpa,
      mer,
      poas,
      paybackMonths,
      ltvToCac,
      breakEvenRoasGap,
      breakEvenCpaGap,
      healthStatus,
      profitCurve,
      sensitivity: {
        cpcValues,
        cvrValues,
        cpcFactors,
        cvrFactors,
        rows,
      },
      leverImpact: {
        cvrLift20ProfitDelta,
        cpcDrop20ProfitDelta,
        strongerLever,
      },
    },
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export type CsvLabels = {
  section: string;
  metric: string;
  value: string;
  unitEconomics: string;
  funnel: string;
  curve: string;
  mode: string;
  unitRevenue: string;
  variableCost: string;
  contributionMargin: string;
  contributionMarginPct: string;
  breakEvenRoas: string;
  maxAllowableCpa: string;
  targetRoas: string;
  targetCpa: string;
  adSpend: string;
  organicRevenue: string;
  clicks: string;
  impressions: string;
  cpm: string;
  leads: string;
  cpl: string;
  conversions: string;
  revenue: string;
  blendedRevenue: string;
  grossProfit: string;
  netProfit: string;
  actualRoas: string;
  actualCpa: string;
  mer: string;
  poas: string;
  roasMultiple: string;
  projectedNetProfit: string;
};

export function buildReportCsv(data: RoasResultData, labels: CsvLabels): string {
  const fmt2 = (n: number) => n.toFixed(2);
  const rows: (string | number)[][] = [
    [labels.section, labels.metric, labels.value],
    [labels.unitEconomics, labels.mode, data.mode],
    [labels.unitEconomics, labels.unitRevenue, fmt2(data.unitRevenue)],
    [labels.unitEconomics, labels.variableCost, fmt2(data.totalVariableCostPerOrder)],
    [labels.unitEconomics, labels.contributionMargin, fmt2(data.contributionMargin)],
    [
      labels.unitEconomics,
      labels.contributionMarginPct,
      `${(data.contributionMarginRatio * 100).toFixed(2)}%`,
    ],
    [labels.unitEconomics, labels.breakEvenRoas, fmt2(data.breakEvenRoas)],
    [labels.unitEconomics, labels.maxAllowableCpa, fmt2(data.maxAllowableCpa)],
    [
      labels.unitEconomics,
      labels.targetRoas,
      data.targetRoas !== null ? fmt2(data.targetRoas) : 'N/A',
    ],
    [
      labels.unitEconomics,
      labels.targetCpa,
      data.targetCpa !== null ? fmt2(data.targetCpa) : 'N/A',
    ],
    [labels.funnel, labels.adSpend, fmt2(data.monthlyAdSpend)],
    [labels.funnel, labels.organicRevenue, fmt2(data.organicRevenue)],
    [labels.funnel, labels.clicks, fmt2(data.clicks)],
    [
      labels.funnel,
      labels.impressions,
      data.impressions !== null ? Math.round(data.impressions) : 'N/A',
    ],
    [labels.funnel, labels.cpm, data.cpm !== null ? fmt2(data.cpm) : 'N/A'],
    ...(data.mode === 'saas'
      ? [
          [labels.funnel, labels.leads, data.leads !== null ? fmt2(data.leads) : 'N/A'],
          [labels.funnel, labels.cpl, data.cpl !== null ? fmt2(data.cpl) : 'N/A'],
        ]
      : []),
    [labels.funnel, labels.conversions, fmt2(data.conversions)],
    [labels.funnel, labels.revenue, fmt2(data.revenue)],
    [labels.funnel, labels.blendedRevenue, fmt2(data.blendedRevenue)],
    [labels.funnel, labels.grossProfit, fmt2(data.grossProfit)],
    [labels.funnel, labels.netProfit, fmt2(data.netProfit)],
    [labels.funnel, labels.actualRoas, fmt2(data.actualRoas)],
    [
      labels.funnel,
      labels.actualCpa,
      data.actualCpa !== null ? fmt2(data.actualCpa) : 'N/A',
    ],
    [labels.funnel, labels.mer, fmt2(data.mer)],
    [labels.funnel, labels.poas, fmt2(data.poas)],
  ];

  rows.push([]);
  rows.push([labels.curve, labels.roasMultiple, labels.projectedNetProfit]);
  for (const pt of data.profitCurve) {
    rows.push([labels.curve, fmt2(pt.roas), fmt2(pt.netProfit)]);
  }

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function buildExecutiveSummary(
  data: RoasResultData,
  labels: {
    heading: string;
    modeValue: string;
    contributionMargin: string;
    breakEvenRoas: string;
    maxCpa: string;
    targetRoas: string;
    unreachable: string;
    adSpend: string;
    actualRoas: string;
    actualCpa: string;
    mer: string;
    poas: string;
    netProfit: string;
    statusLabel: string;
    payback?: string;
    ltvToCac?: string;
  },
  formatters: {
    money: (n: number) => string;
    ratio: (n: number) => string;
    pct: (fraction: number) => string;
    months?: (n: number) => string;
  },
): string {
  const lines = [
    labels.heading,
    `${labels.modeValue}`,
    `${labels.contributionMargin}: ${formatters.money(data.contributionMargin)} (${formatters.pct(data.contributionMarginRatio)})`,
    `${labels.breakEvenRoas}: ${formatters.ratio(data.breakEvenRoas)}`,
    `${labels.maxCpa}: ${formatters.money(data.maxAllowableCpa)}`,
    `${labels.targetRoas}: ${data.targetRoas !== null ? formatters.ratio(data.targetRoas) : labels.unreachable}`,
    `${labels.adSpend}: ${formatters.money(data.monthlyAdSpend)}`,
    `${labels.actualRoas}: ${formatters.ratio(data.actualRoas)}`,
    `${labels.actualCpa}: ${data.actualCpa !== null ? formatters.money(data.actualCpa) : '—'}`,
    `${labels.mer}: ${formatters.ratio(data.mer)}`,
    `${labels.poas}: ${formatters.ratio(data.poas)}`,
    `${labels.netProfit}: ${formatters.money(data.netProfit)}`,
  ];
  if (data.mode === 'saas' && data.paybackMonths !== null && labels.payback && formatters.months) {
    lines.push(`${labels.payback}: ${formatters.months(data.paybackMonths)}`);
  }
  if (data.mode === 'saas' && data.ltvToCac !== null && labels.ltvToCac) {
    lines.push(`${labels.ltvToCac}: ${formatters.ratio(data.ltvToCac)}`);
  }
  lines.push(labels.statusLabel);
  return lines.join('\n');
}
