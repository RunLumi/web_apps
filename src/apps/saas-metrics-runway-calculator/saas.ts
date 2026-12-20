export const CURRENCIES = ['USD', 'EUR', 'GBP'] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; code: CurrencyCode }> = {
  USD: { symbol: '$', code: 'USD' },
  EUR: { symbol: '€', code: 'EUR' },
  GBP: { symbol: '£', code: 'GBP' },
};

export const PRESET_IDS = [
  'seed-bootstrapped',
  'vc-growth',
  'ramen-saas',
  'high-churn',
] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export type SaasInput = {
  currency: CurrencyCode;
  startingMrr: number;
  newCustomersPerMonth: number;
  arpu: number;
  monthlyChurnPct: number;
  monthlyExpansionPct: number;
  grossMarginPct: number;
  cac: number;
  startingCash: number;
  monthlyFixedOpEx: number;
  horizonMonths: number;
};

export const LIMITS = {
  minStartingMrr: 0,
  maxStartingMrr: 100_000_000,
  minNewCustomers: 0,
  maxNewCustomers: 100_000,
  minArpu: 0.01,
  maxArpu: 1_000_000,
  minChurnPct: 0,
  maxChurnPct: 100,
  minExpansionPct: 0,
  maxExpansionPct: 100,
  minGrossMarginPct: 0,
  maxGrossMarginPct: 100,
  minCac: 0,
  maxCac: 1_000_000,
  minStartingCash: 0,
  maxStartingCash: 1_000_000_000,
  minOpEx: 0,
  maxOpEx: 100_000_000,
  minHorizonMonths: 6,
  maxHorizonMonths: 36,
} as const;

export const MAX_SOLVER_MONTHS = 120;

export const PRESETS: Record<PresetId, SaasInput> = {
  'seed-bootstrapped': {
    currency: 'USD',
    startingMrr: 25_000,
    newCustomersPerMonth: 15,
    arpu: 100,
    monthlyChurnPct: 4.0,
    monthlyExpansionPct: 1.5,
    grossMarginPct: 80,
    cac: 400,
    startingCash: 300_000,
    monthlyFixedOpEx: 38_000,
    horizonMonths: 24,
  },
  'vc-growth': {
    currency: 'USD',
    startingMrr: 80_000,
    newCustomersPerMonth: 45,
    arpu: 250,
    monthlyChurnPct: 2.5,
    monthlyExpansionPct: 4.0,
    grossMarginPct: 82,
    cac: 1_800,
    startingCash: 2_500_000,
    monthlyFixedOpEx: 165_000,
    horizonMonths: 24,
  },
  'ramen-saas': {
    currency: 'USD',
    startingMrr: 18_000,
    newCustomersPerMonth: 12,
    arpu: 80,
    monthlyChurnPct: 2.5,
    monthlyExpansionPct: 1.0,
    grossMarginPct: 88,
    cac: 180,
    startingCash: 75_000,
    monthlyFixedOpEx: 9_000,
    horizonMonths: 24,
  },
  'high-churn': {
    currency: 'USD',
    startingMrr: 40_000,
    newCustomersPerMonth: 25,
    arpu: 90,
    monthlyChurnPct: 9.5,
    monthlyExpansionPct: 0.5,
    grossMarginPct: 72,
    cac: 550,
    startingCash: 250_000,
    monthlyFixedOpEx: 48_000,
    horizonMonths: 24,
  },
};

export const DEFAULT_INPUT: SaasInput = { ...PRESETS['seed-bootstrapped'] };

export type SaasErrorCode =
  | 'invalidNumber'
  | 'startingMrrRange'
  | 'newCustomersRange'
  | 'arpuRange'
  | 'churnRange'
  | 'expansionRange'
  | 'grossMarginRange'
  | 'cacRange'
  | 'startingCashRange'
  | 'opExRange'
  | 'horizonRange';

export type SaasMonthRow = {
  month: number;
  startingMrr: number;
  newMrr: number;
  expansionMrr: number;
  churnedMrr: number;
  netNewMrr: number;
  endingMrr: number;
  endingArr: number;
  grossProfit: number;
  acquisitionSpend: number;
  fixedOpEx: number;
  netCashFlow: number;
  endingCash: number;
  quickRatio: number | null;
};

export type SaasChartPoint = {
  month: number;
  mrr: number;
  newMrr: number;
  expansionMrr: number;
  churnedMrr: number;
  cash: number;
  netCashFlow: number;
};

export type SaasForecast = {
  input: SaasInput;
  schedule: SaasMonthRow[];
  chartPoints: SaasChartPoint[];
  startingArr: number;
  endingMrr: number;
  endingArr: number;
  totalNetNewMrr: number;
  monthlyNewMrr: number;
  monthlyAcquisitionSpend: number;
  monthlyTotalBurnBase: number;
  nrrAnnualizedPct: number;
  grrAnnualizedPct: number;
  ltv: number | null;
  ltvToCac: number | null;
  cacPaybackMonths: number | null;
  quickRatioMonth1: number | null;
  quickRatioEnding: number | null;
  trailingAnnualGrowthPct: number | null;
  endingNetMarginPct: number | null;
  ruleOf40: number | null;
  steadyStateMrr: number | null;
  breakevenMonth: number | null;
  cashOutMonth: number | null;
  exactRunwayMonths: number | null;
  isDefaultAlive: boolean;
  minCashInHorizon: number;
  minCashMonth: number;
  peakMonthlyBurn: number;
  endingCash: number;
};

export type SaasResult =
  | { ok: true; data: SaasForecast }
  | { ok: false; error: SaasErrorCode };

function isFiniteNum(value: number): boolean {
  return typeof value === 'number' && Number.isFinite(value);
}

export function validateInput(input: SaasInput): SaasErrorCode | null {
  const numericFields: number[] = [
    input.startingMrr,
    input.newCustomersPerMonth,
    input.arpu,
    input.monthlyChurnPct,
    input.monthlyExpansionPct,
    input.grossMarginPct,
    input.cac,
    input.startingCash,
    input.monthlyFixedOpEx,
    input.horizonMonths,
  ];
  for (const val of numericFields) {
    if (!isFiniteNum(val)) return 'invalidNumber';
  }
  if (input.startingMrr < LIMITS.minStartingMrr || input.startingMrr > LIMITS.maxStartingMrr) {
    return 'startingMrrRange';
  }
  if (
    input.newCustomersPerMonth < LIMITS.minNewCustomers ||
    input.newCustomersPerMonth > LIMITS.maxNewCustomers
  ) {
    return 'newCustomersRange';
  }
  if (input.arpu < LIMITS.minArpu || input.arpu > LIMITS.maxArpu) {
    return 'arpuRange';
  }
  if (input.monthlyChurnPct < LIMITS.minChurnPct || input.monthlyChurnPct > LIMITS.maxChurnPct) {
    return 'churnRange';
  }
  if (
    input.monthlyExpansionPct < LIMITS.minExpansionPct ||
    input.monthlyExpansionPct > LIMITS.maxExpansionPct
  ) {
    return 'expansionRange';
  }
  if (
    input.grossMarginPct < LIMITS.minGrossMarginPct ||
    input.grossMarginPct > LIMITS.maxGrossMarginPct
  ) {
    return 'grossMarginRange';
  }
  if (input.cac < LIMITS.minCac || input.cac > LIMITS.maxCac) {
    return 'cacRange';
  }
  if (
    input.startingCash < LIMITS.minStartingCash ||
    input.startingCash > LIMITS.maxStartingCash
  ) {
    return 'startingCashRange';
  }
  if (input.monthlyFixedOpEx < LIMITS.minOpEx || input.monthlyFixedOpEx > LIMITS.maxOpEx) {
    return 'opExRange';
  }
  if (
    !Number.isInteger(input.horizonMonths) ||
    input.horizonMonths < LIMITS.minHorizonMonths ||
    input.horizonMonths > LIMITS.maxHorizonMonths
  ) {
    return 'horizonRange';
  }
  return null;
}

function simulateStep(
  month: number,
  prevMrr: number,
  prevCash: number,
  input: SaasInput,
  newMrr: number,
  acquisitionSpend: number,
): SaasMonthRow {
  const churnRate = input.monthlyChurnPct / 100;
  const expansionRate = input.monthlyExpansionPct / 100;
  const grossMarginRate = input.grossMarginPct / 100;

  const churnedMrr = prevMrr * churnRate;
  const expansionMrr = prevMrr * expansionRate;
  const netNewMrr = newMrr + expansionMrr - churnedMrr;
  const endingMrr = Math.max(0, prevMrr + netNewMrr);
  const endingArr = endingMrr * 12;
  const grossProfit = endingMrr * grossMarginRate;
  const fixedOpEx = input.monthlyFixedOpEx;
  const netCashFlow = grossProfit - fixedOpEx - acquisitionSpend;
  const endingCash = prevCash + netCashFlow;
  const quickRatio = churnedMrr > 0 ? (newMrr + expansionMrr) / churnedMrr : null;

  return {
    month,
    startingMrr: prevMrr,
    newMrr,
    expansionMrr,
    churnedMrr,
    netNewMrr,
    endingMrr,
    endingArr,
    grossProfit,
    acquisitionSpend,
    fixedOpEx,
    netCashFlow,
    endingCash,
    quickRatio,
  };
}

export function forecastSaas(input: SaasInput): SaasResult {
  const validationError = validateInput(input);
  if (validationError !== null) {
    return { ok: false, error: validationError };
  }

  const churnRate = input.monthlyChurnPct / 100;
  const expansionRate = input.monthlyExpansionPct / 100;
  const grossMarginRate = input.grossMarginPct / 100;

  const monthlyNewMrr = input.newCustomersPerMonth * input.arpu;
  const monthlyAcquisitionSpend = input.newCustomersPerMonth * input.cac;
  const monthlyTotalBurnBase = input.monthlyFixedOpEx + monthlyAcquisitionSpend;

  const solverMonths = Math.max(input.horizonMonths, MAX_SOLVER_MONTHS);
  const schedule: SaasMonthRow[] = [];
  const chartPoints: SaasChartPoint[] = [
    {
      month: 0,
      mrr: input.startingMrr,
      newMrr: 0,
      expansionMrr: 0,
      churnedMrr: 0,
      cash: input.startingCash,
      netCashFlow: 0,
    },
  ];

  let prevMrr = input.startingMrr;
  let prevCash = input.startingCash;
  let breakevenMonth: number | null = null;
  let cashOutMonth: number | null = null;
  let exactRunwayMonths: number | null = null;

  let minCashInHorizon = input.startingCash;
  let minCashMonth = 0;
  let peakMonthlyBurn = 0;

  for (let m = 1; m <= solverMonths; m++) {
    const row = simulateStep(m, prevMrr, prevCash, input, monthlyNewMrr, monthlyAcquisitionSpend);

    if (breakevenMonth === null && row.netCashFlow >= -1e-9) {
      breakevenMonth = m;
    }

    if (cashOutMonth === null && row.endingCash <= 0) {
      cashOutMonth = m;
      if (prevCash <= 0) {
        exactRunwayMonths = m - 1;
      } else {
        const drop = prevCash - row.endingCash;
        exactRunwayMonths = drop > 0 ? m - 1 + prevCash / drop : m;
      }
    }

    if (m <= input.horizonMonths) {
      schedule.push(row);
      chartPoints.push({
        month: m,
        mrr: row.endingMrr,
        newMrr: row.newMrr,
        expansionMrr: row.expansionMrr,
        churnedMrr: row.churnedMrr,
        cash: row.endingCash,
        netCashFlow: row.netCashFlow,
      });

      if (row.endingCash < minCashInHorizon) {
        minCashInHorizon = row.endingCash;
        minCashMonth = m;
      }
      if (row.netCashFlow < 0 && -row.netCashFlow > peakMonthlyBurn) {
        peakMonthlyBurn = -row.netCashFlow;
      }
    }

    prevMrr = row.endingMrr;
    prevCash = row.endingCash;
  }

  const lastRow = schedule[schedule.length - 1];
  const firstRow = schedule[0];
  const endingMrr = lastRow.endingMrr;
  const endingArr = endingMrr * 12;
  const startingArr = input.startingMrr * 12;
  const totalNetNewMrr = endingMrr - input.startingMrr;

  const monthlyNetRetention = Math.max(0, 1 + expansionRate - churnRate);
  const nrrAnnualizedPct = Math.pow(monthlyNetRetention, 12) * 100;

  const monthlyGrossRetention = Math.max(0, 1 - churnRate);
  const grrAnnualizedPct = Math.pow(monthlyGrossRetention, 12) * 100;

  const grossMarginPerCustomer = input.arpu * grossMarginRate;
  const ltv = churnRate > 0 ? grossMarginPerCustomer / churnRate : null;
  const ltvToCac = ltv !== null && input.cac > 0 ? ltv / input.cac : null;
  const cacPaybackMonths =
    input.cac === 0
      ? 0
      : grossMarginPerCustomer > 0
        ? input.cac / grossMarginPerCustomer
        : null;

  const quickRatioMonth1 = firstRow.quickRatio;
  const quickRatioEnding = lastRow.quickRatio;

  const periods = Math.min(12, input.horizonMonths);
  const baseMrr =
    input.horizonMonths > 12 ? schedule[input.horizonMonths - 13].endingMrr : input.startingMrr;
  const trailingAnnualGrowthPct =
    baseMrr > 0 ? (Math.pow(endingMrr / baseMrr, 12 / periods) - 1) * 100 : null;

  const endingNetMarginPct = endingMrr > 0 ? (lastRow.netCashFlow / endingMrr) * 100 : null;
  const ruleOf40 =
    trailingAnnualGrowthPct !== null && endingNetMarginPct !== null
      ? trailingAnnualGrowthPct + endingNetMarginPct
      : null;

  const netMonthlyChurnRate = churnRate - expansionRate;
  const steadyStateMrr = netMonthlyChurnRate > 0 ? monthlyNewMrr / netMonthlyChurnRate : null;

  const isDefaultAlive = cashOutMonth === null;

  return {
    ok: true,
    data: {
      input,
      schedule,
      chartPoints,
      startingArr,
      endingMrr,
      endingArr,
      totalNetNewMrr,
      monthlyNewMrr,
      monthlyAcquisitionSpend,
      monthlyTotalBurnBase,
      nrrAnnualizedPct,
      grrAnnualizedPct,
      ltv,
      ltvToCac,
      cacPaybackMonths,
      quickRatioMonth1,
      quickRatioEnding,
      trailingAnnualGrowthPct,
      endingNetMarginPct,
      ruleOf40,
      steadyStateMrr,
      breakevenMonth,
      cashOutMonth,
      exactRunwayMonths,
      isDefaultAlive,
      minCashInHorizon,
      minCashMonth,
      peakMonthlyBurn,
      endingCash: lastRow.endingCash,
    },
  };
}

export type MrrChartCoord = {
  month: number;
  x: number;
  yMrr: number;
};

export type MrrChartGeometry = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  plotW: number;
  plotH: number;
  maxVal: number;
  yTicks: number[];
  xTicks: number[];
  coords: MrrChartCoord[];
  areaPath: string;
  linePath: string;
  steadyStateY: number | null;
};

export type CashChartCoord = {
  month: number;
  x: number;
  yCash: number;
};

export type CashChartGeometry = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  plotW: number;
  plotH: number;
  minVal: number;
  maxVal: number;
  zeroY: number;
  yTicks: number[];
  xTicks: number[];
  coords: CashChartCoord[];
  areaPath: string;
  linePath: string;
};

const CHART_WIDTH = 640;
const CHART_HEIGHT = 270;
const PAD_LEFT = 64;
const PAD_RIGHT = 20;
const PAD_TOP = 22;
const PAD_BOTTOM = 40;

function niceTicks(minVal: number, maxVal: number, count = 4): number[] {
  const span = maxVal - minVal;
  if (span <= 0) return [minVal];
  const rawStep = span / count;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  const niceFactor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  const step = niceFactor * magnitude;
  const start = Math.floor(minVal / step) * step;
  const end = Math.ceil(maxVal / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step * 0.001; v += step) {
    ticks.push(Math.abs(v) < step * 1e-6 ? 0 : v);
  }
  return ticks;
}

function buildXTicks(maxMonth: number): number[] {
  const step = maxMonth <= 12 ? 3 : maxMonth <= 24 ? 4 : 6;
  const ticks: number[] = [];
  for (let m = 0; m <= maxMonth; m += step) {
    ticks.push(m);
  }
  if (ticks[ticks.length - 1] !== maxMonth) {
    ticks.push(maxMonth);
  }
  return ticks;
}

function fmt(n: number): string {
  return n.toFixed(1);
}

export function buildMrrChartGeometry(
  points: readonly SaasChartPoint[],
  steadyStateMrr: number | null,
): MrrChartGeometry {
  const plotW = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotH = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;
  const maxMonth = Math.max(1, points[points.length - 1]?.month ?? 1);

  let dataMax = 0;
  for (const pt of points) {
    if (pt.mrr > dataMax) dataMax = pt.mrr;
  }
  const showSteady =
    steadyStateMrr !== null && steadyStateMrr > 0 && steadyStateMrr <= Math.max(dataMax, 1) * 1.6;
  const rawMax = Math.max(100, showSteady && steadyStateMrr !== null ? Math.max(dataMax, steadyStateMrr) : dataMax);
  const yTicks = niceTicks(0, rawMax * 1.08, 4);
  const maxVal = Math.max(100, yTicks[yTicks.length - 1] ?? rawMax);

  const coords: MrrChartCoord[] = points.map((pt) => {
    const x = PAD_LEFT + (pt.month / maxMonth) * plotW;
    const yMrr = PAD_TOP + (1 - pt.mrr / maxVal) * plotH;
    return { month: pt.month, x, yMrr };
  });

  const lineParts: string[] = coords.map(
    (c, idx) => `${idx === 0 ? 'M' : 'L'}${fmt(c.x)},${fmt(c.yMrr)}`,
  );
  const linePath = lineParts.join(' ');
  const baseY = PAD_TOP + plotH;
  const firstX = coords[0]?.x ?? PAD_LEFT;
  const lastX = coords[coords.length - 1]?.x ?? PAD_LEFT + plotW;
  const areaPath =
    coords.length > 0 ? `${linePath} L${fmt(lastX)},${fmt(baseY)} L${fmt(firstX)},${fmt(baseY)} Z` : '';

  const steadyStateY =
    showSteady && steadyStateMrr !== null
      ? PAD_TOP + (1 - steadyStateMrr / maxVal) * plotH
      : null;

  return {
    width: CHART_WIDTH,
    height: CHART_HEIGHT,
    padLeft: PAD_LEFT,
    padRight: PAD_RIGHT,
    padTop: PAD_TOP,
    padBottom: PAD_BOTTOM,
    plotW,
    plotH,
    maxVal,
    yTicks,
    xTicks: buildXTicks(maxMonth),
    coords,
    areaPath,
    linePath,
    steadyStateY,
  };
}

export function buildCashChartGeometry(points: readonly SaasChartPoint[]): CashChartGeometry {
  const plotW = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotH = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;
  const maxMonth = Math.max(1, points[points.length - 1]?.month ?? 1);

  let dataMin = 0;
  let dataMax = 0;
  for (const pt of points) {
    if (pt.cash < dataMin) dataMin = pt.cash;
    if (pt.cash > dataMax) dataMax = pt.cash;
  }
  if (dataMin === 0 && dataMax === 0) {
    dataMax = 1000;
  }
  const padSpan = Math.max(100, (dataMax - dataMin) * 0.08);
  const rawMin = dataMin < 0 ? dataMin - padSpan : 0;
  const rawMax = dataMax > 0 ? dataMax + padSpan : 0;
  const yTicks = niceTicks(rawMin, rawMax, 4);
  const minVal = yTicks[0] ?? rawMin;
  const maxVal = Math.max(minVal + 1, yTicks[yTicks.length - 1] ?? rawMax);
  const span = maxVal - minVal;

  const yFor = (val: number): number => PAD_TOP + (1 - (val - minVal) / span) * plotH;
  const zeroY = Math.min(Math.max(yFor(0), PAD_TOP), PAD_TOP + plotH);

  const coords: CashChartCoord[] = points.map((pt) => ({
    month: pt.month,
    x: PAD_LEFT + (pt.month / maxMonth) * plotW,
    yCash: yFor(pt.cash),
  }));

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${fmt(c.x)},${fmt(c.yCash)}`)
    .join(' ');
  const firstX = coords[0]?.x ?? PAD_LEFT;
  const lastX = coords[coords.length - 1]?.x ?? PAD_LEFT + plotW;
  const areaPath =
    coords.length > 0 ? `${linePath} L${fmt(lastX)},${fmt(zeroY)} L${fmt(firstX)},${fmt(zeroY)} Z` : '';

  return {
    width: CHART_WIDTH,
    height: CHART_HEIGHT,
    padLeft: PAD_LEFT,
    padRight: PAD_RIGHT,
    padTop: PAD_TOP,
    padBottom: PAD_BOTTOM,
    plotW,
    plotH,
    minVal,
    maxVal,
    zeroY,
    yTicks,
    xTicks: buildXTicks(maxMonth),
    coords,
    areaPath,
    linePath,
  };
}

export type SaasCsvHeaders = {
  month: string;
  startingMrr: string;
  newMrr: string;
  expansionMrr: string;
  churnedMrr: string;
  netNewMrr: string;
  endingMrr: string;
  endingArr: string;
  grossProfit: string;
  acquisitionSpend: string;
  fixedOpEx: string;
  netCashFlow: string;
  endingCash: string;
  quickRatio: string;
};

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function buildSaasCsv(schedule: readonly SaasMonthRow[], headers: SaasCsvHeaders): string {
  const headerRow: string[] = [
    headers.month,
    headers.startingMrr,
    headers.newMrr,
    headers.expansionMrr,
    headers.churnedMrr,
    headers.netNewMrr,
    headers.endingMrr,
    headers.endingArr,
    headers.grossProfit,
    headers.acquisitionSpend,
    headers.fixedOpEx,
    headers.netCashFlow,
    headers.endingCash,
    headers.quickRatio,
  ].map(escapeCsvCell);

  const lines: string[] = [headerRow.join(',')];
  for (const row of schedule) {
    const cells: string[] = [
      String(row.month),
      row.startingMrr.toFixed(2),
      row.newMrr.toFixed(2),
      row.expansionMrr.toFixed(2),
      row.churnedMrr.toFixed(2),
      row.netNewMrr.toFixed(2),
      row.endingMrr.toFixed(2),
      row.endingArr.toFixed(2),
      row.grossProfit.toFixed(2),
      row.acquisitionSpend.toFixed(2),
      row.fixedOpEx.toFixed(2),
      row.netCashFlow.toFixed(2),
      row.endingCash.toFixed(2),
      row.quickRatio !== null ? row.quickRatio.toFixed(2) : '',
    ];
    lines.push(cells.join(','));
  }
  return lines.join('\n');
}
