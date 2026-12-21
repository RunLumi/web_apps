export type VariableCostMode = 'perUnit' | 'percentOfPrice';

export type FixedCostItem = {
  id: string;
  labelKey?: string;
  customLabel?: string;
  amount: number;
};

export type VariableCostItem = {
  id: string;
  labelKey?: string;
  customLabel?: string;
  mode: VariableCostMode;
  value: number;
};

export type PresetId = 'coffee' | 'skincare' | 'saas' | 'ceramics';

export type ScenarioId = 'priceDown20' | 'base' | 'priceUp20' | 'varDown15' | 'fixedUp25';

export type BreakEvenInput = {
  sellingPrice: number;
  fixedCosts: readonly FixedCostItem[];
  variableCosts: readonly VariableCostItem[];
  expectedUnits: number;
  targetProfit: number;
  daysInMonth?: number;
};

export type BreakEvenError =
  | 'invalidNumber'
  | 'sellingPriceRange'
  | 'fixedCostRange'
  | 'variableCostDollarRange'
  | 'variableCostPercentRange'
  | 'expectedUnitsRange'
  | 'targetProfitRange'
  | 'tooManyItems'
  | 'nonPositiveMargin';

export type ScenarioRow = {
  id: ScenarioId;
  isBase: boolean;
  priceDeltaPct: number;
  variableDeltaPct: number;
  fixedDeltaPct: number;
  sellingPrice: number;
  fixedCosts: number;
  variableCostPerUnit: number;
  contributionMargin: number;
  contributionMarginRatio: number;
  profitable: boolean;
  breakEvenUnitsExact: number | null;
  breakEvenUnitsRounded: number | null;
  breakEvenRevenue: number | null;
  profitAtExpectedVolume: number;
  deltaVsBaseUnits: number | null;
};

export type PriceCurvePoint = {
  priceFactor: number;
  price: number;
  variableCostPerUnit: number;
  profit: number;
};

export type BreakEvenResult = {
  sellingPrice: number;
  totalFixedCosts: number;
  variableDollarPerUnit: number;
  variablePercentTotal: number;
  variableCostPerUnit: number;
  variableCostPctOfPrice: number;
  contributionMargin: number;
  contributionMarginRatio: number;
  breakEvenUnitsExact: number;
  breakEvenUnitsRounded: number;
  breakEvenRevenue: number;
  breakEvenRevenueRounded: number;
  targetProfit: number;
  targetProfitUnitsExact: number;
  targetProfitUnitsRounded: number;
  targetProfitRevenue: number;
  targetProfitRevenueRounded: number;
  expectedUnits: number;
  expectedRevenue: number;
  expectedVariableCosts: number;
  expectedTotalCosts: number;
  expectedContribution: number;
  expectedProfit: number;
  profitMarginPct: number | null;
  marginOfSafetyUnits: number;
  marginOfSafetyRevenue: number;
  marginOfSafetyPct: number | null;
  dol: number | null;
  daysInMonth: number;
  daysToBreakEven: number | null;
  breaksEvenWithinMonth: boolean;
  breakEvenPriceAtExpectedVolume: number | null;
  scenarios: ScenarioRow[];
  priceCurve: PriceCurvePoint[];
  curveVolume: number;
};

export type BreakEvenOutcome =
  | { ok: true; data: BreakEvenResult }
  | { ok: false; error: BreakEvenError };

export type BreakEvenPreset = {
  id: PresetId;
  sellingPrice: number;
  expectedUnits: number;
  targetProfit: number;
  fixedCosts: FixedCostItem[];
  variableCosts: VariableCostItem[];
};

export const LIMITS = {
  minSellingPrice: 0.01,
  maxSellingPrice: 10_000_000,
  minCost: 0,
  maxFixedCostItem: 100_000_000,
  maxVariableDollarItem: 10_000_000,
  maxVariablePercentItem: 99.9,
  maxExpectedUnits: 100_000_000,
  maxTargetProfit: 100_000_000,
  maxItemsPerGroup: 25,
  defaultDaysInMonth: 30,
} as const;

export const PRESETS: readonly BreakEvenPreset[] = [
  {
    id: 'coffee',
    sellingPrice: 5.5,
    expectedUnits: 4500,
    targetProfit: 5000,
    fixedCosts: [
      { id: 'fx-rent', labelKey: 'itemRent', amount: 4200 },
      { id: 'fx-salaries', labelKey: 'itemSalaries', amount: 6500 },
      { id: 'fx-software', labelKey: 'itemSoftwarePos', amount: 250 },
      { id: 'fx-insurance', labelKey: 'itemInsuranceUtilities', amount: 900 },
      { id: 'fx-marketing', labelKey: 'itemMarketing', amount: 650 },
    ],
    variableCosts: [
      { id: 'vc-ingredients', labelKey: 'itemBeansMilk', mode: 'perUnit', value: 1.15 },
      { id: 'vc-packaging', labelKey: 'itemCupsPackaging', mode: 'perUnit', value: 0.35 },
      { id: 'vc-fee', labelKey: 'itemPaymentFee', mode: 'percentOfPrice', value: 2.9 },
    ],
  },
  {
    id: 'skincare',
    sellingPrice: 48,
    expectedUnits: 650,
    targetProfit: 8000,
    fixedCosts: [
      { id: 'fx-studio', labelKey: 'itemStudioRent', amount: 1800 },
      { id: 'fx-team', labelKey: 'itemTeamOps', amount: 5200 },
      { id: 'fx-store', labelKey: 'itemSoftwareStore', amount: 450 },
      { id: 'fx-ins', labelKey: 'itemInsurance', amount: 300 },
      { id: 'fx-ads', labelKey: 'itemMarketingAds', amount: 3500 },
    ],
    variableCosts: [
      { id: 'vc-formula', labelKey: 'itemMaterialsFormula', mode: 'perUnit', value: 8.5 },
      { id: 'vc-box', labelKey: 'itemPackagingBottle', mode: 'perUnit', value: 3.2 },
      { id: 'vc-ship', labelKey: 'itemFulfillmentShipping', mode: 'perUnit', value: 5.8 },
      { id: 'vc-pay', labelKey: 'itemPaymentFee', mode: 'percentOfPrice', value: 2.9 },
    ],
  },
  {
    id: 'saas',
    sellingPrice: 49,
    expectedUnits: 750,
    targetProfit: 10000,
    fixedCosts: [
      { id: 'fx-eng', labelKey: 'itemSalariesEng', amount: 18000 },
      { id: 'fx-cloud', labelKey: 'itemCloudBase', amount: 1400 },
      { id: 'fx-tools', labelKey: 'itemSoftwareTools', amount: 650 },
      { id: 'fx-legal', labelKey: 'itemInsuranceLegal', amount: 450 },
      { id: 'fx-growth', labelKey: 'itemContentMarketing', amount: 2500 },
    ],
    variableCosts: [
      { id: 'vc-api', labelKey: 'itemHostingPerSeat', mode: 'perUnit', value: 3.8 },
      { id: 'vc-support', labelKey: 'itemSupportPerSeat', mode: 'perUnit', value: 2.2 },
      { id: 'vc-stripe', labelKey: 'itemPaymentFee', mode: 'percentOfPrice', value: 2.9 },
      { id: 'vc-partner', labelKey: 'itemPartnerCommission', mode: 'percentOfPrice', value: 5 },
    ],
  },
  {
    id: 'ceramics',
    sellingPrice: 36,
    expectedUnits: 140,
    targetProfit: 2500,
    fixedCosts: [
      { id: 'fx-rent', labelKey: 'itemStudioRent', amount: 1100 },
      { id: 'fx-kiln', labelKey: 'itemKilnUtilities', amount: 380 },
      { id: 'fx-shop', labelKey: 'itemSoftwareStore', amount: 70 },
      { id: 'fx-ins', labelKey: 'itemInsurance', amount: 120 },
      { id: 'fx-booth', labelKey: 'itemBoothPromo', amount: 330 },
    ],
    variableCosts: [
      { id: 'vc-clay', labelKey: 'itemClayGlaze', mode: 'perUnit', value: 4.5 },
      { id: 'vc-wrap', labelKey: 'itemPackagingProtective', mode: 'perUnit', value: 2.9 },
      { id: 'vc-ship', labelKey: 'itemShippingSubsidy', mode: 'perUnit', value: 4.1 },
      { id: 'vc-mkt', labelKey: 'itemMarketplaceFee', mode: 'percentOfPrice', value: 6.5 },
    ],
  },
];

export const DEFAULT_PRESET_ID: PresetId = 'coffee';

export function getPreset(id: PresetId): BreakEvenPreset {
  return PRESETS.find((p) => p.id === id) ?? PRESETS[0];
}

export function clonePresetInput(id: PresetId): BreakEvenInput {
  const preset = getPreset(id);
  return {
    sellingPrice: preset.sellingPrice,
    expectedUnits: preset.expectedUnits,
    targetProfit: preset.targetProfit,
    fixedCosts: preset.fixedCosts.map((item) => ({ ...item })),
    variableCosts: preset.variableCosts.map((item) => ({ ...item })),
    daysInMonth: LIMITS.defaultDaysInMonth,
  };
}

function isFiniteNum(value: number): boolean {
  return typeof value === 'number' && Number.isFinite(value);
}

function ceilUnits(exact: number): number {
  if (exact <= 0) return 0;
  return Math.ceil(exact - 1e-12);
}

function validateInput(input: BreakEvenInput): BreakEvenError | null {
  if (
    !isFiniteNum(input.sellingPrice) ||
    !isFiniteNum(input.expectedUnits) ||
    !isFiniteNum(input.targetProfit)
  ) {
    return 'invalidNumber';
  }
  if (
    input.sellingPrice < LIMITS.minSellingPrice ||
    input.sellingPrice > LIMITS.maxSellingPrice
  ) {
    return 'sellingPriceRange';
  }
  if (input.expectedUnits < 0 || input.expectedUnits > LIMITS.maxExpectedUnits) {
    return 'expectedUnitsRange';
  }
  if (input.targetProfit < 0 || input.targetProfit > LIMITS.maxTargetProfit) {
    return 'targetProfitRange';
  }
  if (
    input.fixedCosts.length > LIMITS.maxItemsPerGroup ||
    input.variableCosts.length > LIMITS.maxItemsPerGroup
  ) {
    return 'tooManyItems';
  }
  for (const item of input.fixedCosts) {
    if (!isFiniteNum(item.amount)) return 'invalidNumber';
    if (item.amount < LIMITS.minCost || item.amount > LIMITS.maxFixedCostItem) {
      return 'fixedCostRange';
    }
  }
  for (const item of input.variableCosts) {
    if (!isFiniteNum(item.value)) return 'invalidNumber';
    if (item.mode === 'percentOfPrice') {
      if (item.value < LIMITS.minCost || item.value > LIMITS.maxVariablePercentItem) {
        return 'variableCostPercentRange';
      }
    } else {
      if (item.value < LIMITS.minCost || item.value > LIMITS.maxVariableDollarItem) {
        return 'variableCostDollarRange';
      }
    }
  }
  return null;
}

export function sumCostTotals(
  sellingPrice: number,
  fixedCosts: readonly FixedCostItem[],
  variableCosts: readonly VariableCostItem[],
): {
  totalFixedCosts: number;
  variableDollarPerUnit: number;
  variablePercentTotal: number;
  variableCostPerUnit: number;
} {
  let totalFixedCosts = 0;
  for (const item of fixedCosts) {
    if (isFiniteNum(item.amount) && item.amount >= 0) totalFixedCosts += item.amount;
  }
  let variableDollarPerUnit = 0;
  let variablePercentTotal = 0;
  for (const item of variableCosts) {
    if (!isFiniteNum(item.value) || item.value < 0) continue;
    if (item.mode === 'percentOfPrice') variablePercentTotal += item.value;
    else variableDollarPerUnit += item.value;
  }
  const safePrice = isFiniteNum(sellingPrice) && sellingPrice > 0 ? sellingPrice : 0;
  const variableCostPerUnit = variableDollarPerUnit + safePrice * (variablePercentTotal / 100);
  return {
    totalFixedCosts,
    variableDollarPerUnit,
    variablePercentTotal,
    variableCostPerUnit,
  };
}

export function calculateBreakEven(input: BreakEvenInput): BreakEvenOutcome {
  const err = validateInput(input);
  if (err) return { ok: false, error: err };

  const daysInMonth =
    input.daysInMonth && isFiniteNum(input.daysInMonth) && input.daysInMonth > 0
      ? input.daysInMonth
      : LIMITS.defaultDaysInMonth;

  const { sellingPrice, expectedUnits, targetProfit } = input;
  const {
    totalFixedCosts,
    variableDollarPerUnit,
    variablePercentTotal,
    variableCostPerUnit,
  } = sumCostTotals(sellingPrice, input.fixedCosts, input.variableCosts);

  const contributionMargin = sellingPrice - variableCostPerUnit;
  if (contributionMargin <= 1e-12) {
    return { ok: false, error: 'nonPositiveMargin' };
  }

  const contributionMarginRatio = contributionMargin / sellingPrice;
  const variableCostPctOfPrice = (variableCostPerUnit / sellingPrice) * 100;

  const breakEvenUnitsExact = totalFixedCosts / contributionMargin;
  const breakEvenUnitsRounded = ceilUnits(breakEvenUnitsExact);
  const breakEvenRevenue = breakEvenUnitsExact * sellingPrice;
  const breakEvenRevenueRounded = breakEvenUnitsRounded * sellingPrice;

  const targetProfitUnitsExact = (totalFixedCosts + targetProfit) / contributionMargin;
  const targetProfitUnitsRounded = ceilUnits(targetProfitUnitsExact);
  const targetProfitRevenue = targetProfitUnitsExact * sellingPrice;
  const targetProfitRevenueRounded = targetProfitUnitsRounded * sellingPrice;

  const expectedRevenue = expectedUnits * sellingPrice;
  const expectedVariableCosts = expectedUnits * variableCostPerUnit;
  const expectedTotalCosts = totalFixedCosts + expectedVariableCosts;
  const expectedContribution = expectedUnits * contributionMargin;
  const expectedProfit = expectedContribution - totalFixedCosts;
  const profitMarginPct = expectedRevenue > 0 ? (expectedProfit / expectedRevenue) * 100 : null;

  const marginOfSafetyUnits = expectedUnits - breakEvenUnitsExact;
  const marginOfSafetyRevenue = marginOfSafetyUnits * sellingPrice;
  const marginOfSafetyPct =
    expectedUnits > 0 ? (marginOfSafetyUnits / expectedUnits) * 100 : null;

  const dol = expectedProfit > 1e-9 ? expectedContribution / expectedProfit : null;

  const daysToBreakEven =
    expectedUnits > 0 ? (breakEvenUnitsExact / expectedUnits) * daysInMonth : null;
  const breaksEvenWithinMonth =
    daysToBreakEven !== null && daysToBreakEven <= daysInMonth + 1e-9;

  const pctShare = variablePercentTotal / 100;
  const breakEvenPriceAtExpectedVolume =
    expectedUnits > 0 && pctShare < 1
      ? (totalFixedCosts / expectedUnits + variableDollarPerUnit) / (1 - pctShare)
      : null;

  const scenarioDefs: ReadonlyArray<{
    id: ScenarioId;
    isBase: boolean;
    priceDeltaPct: number;
    variableDeltaPct: number;
    fixedDeltaPct: number;
  }> = [
    { id: 'priceDown20', isBase: false, priceDeltaPct: -20, variableDeltaPct: 0, fixedDeltaPct: 0 },
    { id: 'base', isBase: true, priceDeltaPct: 0, variableDeltaPct: 0, fixedDeltaPct: 0 },
    { id: 'priceUp20', isBase: false, priceDeltaPct: 20, variableDeltaPct: 0, fixedDeltaPct: 0 },
    { id: 'varDown15', isBase: false, priceDeltaPct: 0, variableDeltaPct: -15, fixedDeltaPct: 0 },
    { id: 'fixedUp25', isBase: false, priceDeltaPct: 0, variableDeltaPct: 0, fixedDeltaPct: 25 },
  ];

  const scenarios: ScenarioRow[] = scenarioDefs.map((def) => {
    const sPrice = sellingPrice * (1 + def.priceDeltaPct / 100);
    const sFixed = totalFixedCosts * (1 + def.fixedDeltaPct / 100);
    const sVarFactor = 1 + def.variableDeltaPct / 100;
    const sVarDollar = variableDollarPerUnit * sVarFactor;
    const sVarPct = (variablePercentTotal * sVarFactor) / 100;
    const sVarPerUnit = sVarDollar + sPrice * sVarPct;
    const sCM = sPrice - sVarPerUnit;
    const sCMRatio = sPrice > 0 ? sCM / sPrice : 0;
    const profitable = sCM > 1e-12;
    const sBepExact = profitable ? sFixed / sCM : null;
    const sBepRounded = sBepExact !== null ? ceilUnits(sBepExact) : null;
    const sBepRev = sBepExact !== null ? sBepExact * sPrice : null;
    const sProfit = expectedUnits * sCM - sFixed;
    const deltaVsBaseUnits =
      sBepExact !== null ? sBepExact - breakEvenUnitsExact : null;

    return {
      id: def.id,
      isBase: def.isBase,
      priceDeltaPct: def.priceDeltaPct,
      variableDeltaPct: def.variableDeltaPct,
      fixedDeltaPct: def.fixedDeltaPct,
      sellingPrice: sPrice,
      fixedCosts: sFixed,
      variableCostPerUnit: sVarPerUnit,
      contributionMargin: sCM,
      contributionMarginRatio: sCMRatio,
      profitable,
      breakEvenUnitsExact: sBepExact,
      breakEvenUnitsRounded: sBepRounded,
      breakEvenRevenue: sBepRev,
      profitAtExpectedVolume: sProfit,
      deltaVsBaseUnits,
    };
  });

  // Price sensitivity curve from -30% to +40% in 5% increments (15 points)
  const curveVolume = expectedUnits > 0 ? expectedUnits : Math.max(breakEvenUnitsRounded, 1);
  const priceCurve: PriceCurvePoint[] = [];
  for (let delta = -30; delta <= 40; delta += 5) {
    const priceFactor = 1 + delta / 100;
    const p = sellingPrice * priceFactor;
    const v = variableDollarPerUnit + p * pctShare;
    const profit = curveVolume * (p - v) - totalFixedCosts;
    priceCurve.push({
      priceFactor,
      price: p,
      variableCostPerUnit: v,
      profit,
    });
  }

  return {
    ok: true,
    data: {
      sellingPrice,
      totalFixedCosts,
      variableDollarPerUnit,
      variablePercentTotal,
      variableCostPerUnit,
      variableCostPctOfPrice,
      contributionMargin,
      contributionMarginRatio,
      breakEvenUnitsExact,
      breakEvenUnitsRounded,
      breakEvenRevenue,
      breakEvenRevenueRounded,
      targetProfit,
      targetProfitUnitsExact,
      targetProfitUnitsRounded,
      targetProfitRevenue,
      targetProfitRevenueRounded,
      expectedUnits,
      expectedRevenue,
      expectedVariableCosts,
      expectedTotalCosts,
      expectedContribution,
      expectedProfit,
      profitMarginPct,
      marginOfSafetyUnits,
      marginOfSafetyRevenue,
      marginOfSafetyPct,
      dol,
      daysInMonth,
      daysToBreakEven,
      breaksEvenWithinMonth,
      breakEvenPriceAtExpectedVolume,
      scenarios,
      priceCurve,
      curveVolume,
    },
  };
}

/**
 * Computes a clean human-friendly axis maximum and tick step.
 */
export function niceAxisScale(rawMax: number, targetTicks = 4): { max: number; step: number } {
  const safeMax = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 10;
  const roughStep = safeMax / targetTicks;
  const power = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const fraction = roughStep / power;
  let niceFraction: number;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 2.5) niceFraction = 2.5;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;
  const step = niceFraction * power;
  const max = Math.ceil(safeMax / step) * step;
  return { max, step };
}

/**
 * Computes X-axis and Y-axis bounds for the Break-Even Crossover chart.
 */
export function computeCrossoverBounds(result: BreakEvenResult): {
  xMax: number;
  xStep: number;
  yMax: number;
  yStep: number;
} {
  const rawX = Math.max(
    result.breakEvenUnitsExact * 1.75,
    result.expectedUnits * 1.35,
    result.targetProfit > 0 ? result.targetProfitUnitsExact * 1.15 : 0,
    result.breakEvenUnitsExact === 0 ? 100 : 10,
  );
  const xScale = niceAxisScale(rawX, 4);
  const maxRevenue = xScale.max * result.sellingPrice;
  const maxCost = result.totalFixedCosts + xScale.max * result.variableCostPerUnit;
  const rawY = Math.max(maxRevenue, maxCost, result.totalFixedCosts * 1.25, 100) * 1.05;
  const yScale = niceAxisScale(rawY, 4);
  return {
    xMax: xScale.max,
    xStep: xScale.step,
    yMax: yScale.max,
    yStep: yScale.step,
  };
}

/**
 * Formula-injection-safe CSV cell escaping (protects Excel/Sheets from = + - @ \t \r).
 */
export function escapeCsvCell(value: string | number | null): string {
  if (value === null) return '';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    return String(Number(value.toFixed(2)));
  }
  const safe = /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
  if (/[",\n\r]/.test(safe)) {
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  return safe;
}

export type ScenarioCsvHeaders = {
  scenario: string;
  sellingPrice: string;
  fixedCosts: string;
  variableCostPerUnit: string;
  contributionMargin: string;
  cmRatioPct: string;
  breakEvenUnits: string;
  breakEvenRevenue: string;
  profitAtExpected: string;
  deltaUnitsVsBase: string;
};

export function buildSensitivityCsv(
  scenarios: readonly ScenarioRow[],
  headers: ScenarioCsvHeaders,
  labelForScenario: (id: ScenarioId) => string,
  notProfitableLabel: string,
): string {
  const rows: string[] = [
    [
      headers.scenario,
      headers.sellingPrice,
      headers.fixedCosts,
      headers.variableCostPerUnit,
      headers.contributionMargin,
      headers.cmRatioPct,
      headers.breakEvenUnits,
      headers.breakEvenRevenue,
      headers.profitAtExpected,
      headers.deltaUnitsVsBase,
    ]
      .map((cell) => escapeCsvCell(cell))
      .join(','),
  ];

  for (const row of scenarios) {
    rows.push(
      [
        labelForScenario(row.id),
        row.sellingPrice,
        row.fixedCosts,
        row.variableCostPerUnit,
        row.contributionMargin,
        row.contributionMarginRatio * 100,
        row.profitable ? row.breakEvenUnitsRounded : notProfitableLabel,
        row.profitable ? row.breakEvenRevenue : notProfitableLabel,
        row.profitAtExpectedVolume,
        row.deltaVsBaseUnits !== null ? row.deltaVsBaseUnits : notProfitableLabel,
      ]
        .map((cell) => escapeCsvCell(cell))
        .join(','),
    );
  }
  return rows.join('\n');
}

export function compactNumberLabel(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k`;
  if (abs === 0) return '0';
  if (abs < 10) return `${sign}${abs.toFixed(1).replace(/\.0$/, '')}`;
  return `${sign}${Math.round(abs)}`;
}
