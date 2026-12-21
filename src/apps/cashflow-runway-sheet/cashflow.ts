export const SCHEMA_ID = 'lumi-cashflow-runway-sheet' as const;
export const SCHEMA_VERSION = 1 as const;

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'VND', 'CAD', 'AUD', 'SGD'] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const HORIZONS = [12, 18, 24, 36] as const;
export type HorizonMonths = (typeof HORIZONS)[number];

export const FREQUENCIES = ['monthly', 'quarterly', 'annual', 'one-time'] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export const INFLOW_CATEGORIES = ['revenue', 'services', 'grant', 'other-inflow'] as const;
export type InflowCategory = (typeof INFLOW_CATEGORIES)[number];

export const OUTFLOW_CATEGORIES = [
  'payroll',
  'cloud',
  'marketing',
  'rent',
  'tax',
  'other-outflow',
] as const;
export type OutflowCategory = (typeof OUTFLOW_CATEGORIES)[number];

export type CashflowCategory = InflowCategory | OutflowCategory;
export type CashflowSide = 'inflow' | 'outflow';

export const BOUNDS = {
  maxAmount: 1_000_000_000_000,
  maxStartingCash: 1_000_000_000_000,
  maxFundingInjection: 1_000_000_000_000,
  minRevenueGrowthPct: -5,
  maxRevenueGrowthPct: 20,
  minExpenseAdjustPct: -40,
  maxExpenseAdjustPct: 40,
  maxItems: 120,
  maxNameLength: 80,
  maxJsonBytes: 500_000,
  minYear: 1970,
  maxYear: 2100,
} as const;

export type CashflowItem = {
  id: string;
  name: string;
  side: CashflowSide;
  category: CashflowCategory;
  amount: number;
  frequency: Frequency;
  startMonth: string; // YYYY-MM
  endMonth?: string; // inclusive YYYY-MM
};

export type ScenarioLevers = {
  monthlyRevenueGrowthPct: number; // -5..20, compounded monthly on recurring revenue & services
  expenseAdjustPct: number; // -40..40, applied to all outflows
  fundingInjection: number; // >= 0, one-time capital injection
  fundingMonth: string; // YYYY-MM when injection hits
};

export type CashflowDocument = {
  schema: typeof SCHEMA_ID;
  version: typeof SCHEMA_VERSION;
  currency: CurrencyCode;
  startMonth: string;
  horizonMonths: HorizonMonths;
  startingCash: number;
  items: CashflowItem[];
  scenario: ScenarioLevers;
  exportedAt?: string;
};

export type MonthlyProjection = {
  index: number;
  month: string;
  openingCash: number;
  inflows: number;
  outflows: number;
  fundingInjection: number;
  netCashflow: number;
  closingCash: number;
  runningChange: number;
  reconciled: boolean;
  entryCount: number;
  inflowBreakdown: Record<InflowCategory, number>;
  outflowBreakdown: Record<OutflowCategory, number>;
};

export type DefaultStatus = 'default-alive' | 'default-dead' | 'watch';

export type ProjectionSummary = {
  rows: MonthlyProjection[];
  startingCash: number;
  totalInflows: number;
  totalOutflows: number;
  totalNetChange: number;
  finalClosingCash: number;
  reconciliationDelta: number;
  allReconciled: boolean;
  currentMonthInflows: number;
  currentMonthOutflows: number;
  currentNetCashflow: number; // positive = surplus, negative = burn
  avgMonthlyBurn: number; // positive means net burning on avg across horizon, negative means surplus
  runwayMonths: number | null; // null if cash stays >= 0 across entire horizon
  zeroCashMonth: string | null;
  lowestCash: { month: string; amount: number };
  breakEvenMonth: string | null;
  status: DefaultStatus;
};

export type ItemValidationErrorCode =
  | 'NAME_REQUIRED'
  | 'NAME_TOO_LONG'
  | 'AMOUNT_INVALID'
  | 'START_MONTH_INVALID'
  | 'END_MONTH_INVALID'
  | 'END_BEFORE_START'
  | 'ITEM_LIMIT';

export type ImportErrorCode =
  | 'TOO_LARGE'
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA'
  | 'UNSUPPORTED_VERSION'
  | 'INVALID_CURRENCY'
  | 'INVALID_HORIZON'
  | 'INVALID_START_MONTH'
  | 'INVALID_STARTING_CASH'
  | 'INVALID_ITEMS'
  | 'DUPLICATE_ITEM_ID'
  | 'INVALID_ITEM'
  | 'INVALID_SCENARIO';

export const BASELINE_SCENARIO: Readonly<ScenarioLevers> = {
  monthlyRevenueGrowthPct: 0,
  expenseAdjustPct: 0,
  fundingInjection: 0,
  fundingMonth: '2027-01',
};

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const INFLOW_SET: ReadonlySet<string> = new Set(INFLOW_CATEGORIES);
const OUTFLOW_SET: ReadonlySet<string> = new Set(OUTFLOW_CATEGORIES);
const CURRENCY_SET: ReadonlySet<string> = new Set(CURRENCIES);
const HORIZON_SET: ReadonlySet<number> = new Set(HORIZONS);
const FREQUENCY_SET: ReadonlySet<string> = new Set(FREQUENCIES);

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function isValidMonth(value: string): boolean {
  if (typeof value !== 'string') return false;
  const match = MONTH_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  return year >= BOUNDS.minYear && year <= BOUNDS.maxYear;
}

export function compareMonths(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function monthDiff(start: string, target: string): number {
  const [sy, sm] = start.split('-').map(Number);
  const [ty, tm] = target.split('-').map(Number);
  return (ty - sy) * 12 + (tm - sm);
}

export function addMonths(start: string, delta: number): string {
  const [sy, sm] = start.split('-').map(Number);
  const total = sy * 12 + (sm - 1) + delta;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function makeId(prefix = 'cf'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36).slice(-4);
  return `${prefix}-${ts}-${rand}`;
}

export function isCategoryForSide(side: CashflowSide, category: string): category is CashflowCategory {
  return side === 'inflow' ? INFLOW_SET.has(category) : OUTFLOW_SET.has(category);
}

export function itemOccursInMonth(item: CashflowItem, month: string): boolean {
  if (!isValidMonth(item.startMonth) || !isValidMonth(month)) return false;
  if (compareMonths(month, item.startMonth) < 0) return false;
  if (item.endMonth && isValidMonth(item.endMonth) && compareMonths(month, item.endMonth) > 0) {
    return false;
  }
  const diff = monthDiff(item.startMonth, month);
  if (diff < 0) return false;
  switch (item.frequency) {
    case 'monthly':
      return true;
    case 'quarterly':
      return diff % 3 === 0;
    case 'annual':
      return diff % 12 === 0;
    case 'one-time':
      return diff === 0;
  }
}

export function createSampleDocument(): CashflowDocument {
  return {
    schema: SCHEMA_ID,
    version: SCHEMA_VERSION,
    currency: 'USD',
    startMonth: '2027-01',
    horizonMonths: 24,
    startingCash: 180_000,
    items: [
      {
        id: 'cf-mrr',
        name: 'SaaS Subscriptions (MRR)',
        side: 'inflow',
        category: 'revenue',
        amount: 14_000,
        frequency: 'monthly',
        startMonth: '2027-01',
      },
      {
        id: 'cf-services',
        name: 'Advisory & Implementation',
        side: 'inflow',
        category: 'services',
        amount: 4_500,
        frequency: 'monthly',
        startMonth: '2027-01',
      },
      {
        id: 'cf-payroll',
        name: 'Team Payroll & Contractors',
        side: 'outflow',
        category: 'payroll',
        amount: 22_000,
        frequency: 'monthly',
        startMonth: '2027-01',
      },
      {
        id: 'cf-cloud',
        name: 'Cloud & Infrastructure',
        side: 'outflow',
        category: 'cloud',
        amount: 2_400,
        frequency: 'monthly',
        startMonth: '2027-01',
      },
      {
        id: 'cf-marketing',
        name: 'Marketing & Demand Gen',
        side: 'outflow',
        category: 'marketing',
        amount: 3_600,
        frequency: 'monthly',
        startMonth: '2027-01',
      },
      {
        id: 'cf-rent',
        name: 'Coworking & Operations',
        side: 'outflow',
        category: 'rent',
        amount: 1_500,
        frequency: 'monthly',
        startMonth: '2027-01',
      },
      {
        id: 'cf-tax',
        name: 'Quarterly Tax Reserve',
        side: 'outflow',
        category: 'tax',
        amount: 3_000,
        frequency: 'quarterly',
        startMonth: '2027-03',
      },
      {
        id: 'cf-annual',
        name: 'Annual Domains & Insurance',
        side: 'outflow',
        category: 'other-outflow',
        amount: 2_400,
        frequency: 'annual',
        startMonth: '2027-02',
      },
    ],
    scenario: {
      monthlyRevenueGrowthPct: 5,
      expenseAdjustPct: -10,
      fundingInjection: 0,
      fundingMonth: '2027-01',
    },
  };
}

function emptyInflowBreakdown(): Record<InflowCategory, number> {
  return {
    revenue: 0,
    services: 0,
    grant: 0,
    'other-inflow': 0,
  };
}

function emptyOutflowBreakdown(): Record<OutflowCategory, number> {
  return {
    payroll: 0,
    cloud: 0,
    marketing: 0,
    rent: 0,
    tax: 0,
    'other-outflow': 0,
  };
}

export function calculateProjection(
  doc: CashflowDocument,
  scenarioOverride?: ScenarioLevers,
): ProjectionSummary {
  const scenario: ScenarioLevers = scenarioOverride ?? doc.scenario;
  const startMonth = isValidMonth(doc.startMonth) ? doc.startMonth : '2027-01';
  const startingCash = roundMoney(Math.max(0, Math.min(BOUNDS.maxStartingCash, doc.startingCash)));
  const growthRate =
    Math.max(
      BOUNDS.minRevenueGrowthPct,
      Math.min(BOUNDS.maxRevenueGrowthPct, scenario.monthlyRevenueGrowthPct),
    ) / 100;
  const expenseMultiplier =
    1 +
    Math.max(
      BOUNDS.minExpenseAdjustPct,
      Math.min(BOUNDS.maxExpenseAdjustPct, scenario.expenseAdjustPct),
    ) /
      100;
  const injectionAmount = roundMoney(
    Math.max(0, Math.min(BOUNDS.maxFundingInjection, scenario.fundingInjection)),
  );
  const injectionMonth = isValidMonth(scenario.fundingMonth) ? scenario.fundingMonth : startMonth;

  const rows: MonthlyProjection[] = [];
  let runningCash = startingCash;
  let totalInflows = 0;
  let totalOutflows = 0;

  for (let i = 0; i < doc.horizonMonths; i += 1) {
    const month = addMonths(startMonth, i);
    const openingCash = runningCash;
    const inflowBreakdown = emptyInflowBreakdown();
    const outflowBreakdown = emptyOutflowBreakdown();
    let monthInflows = 0;
    let monthOutflows = 0;
    let entryCount = 0;

    for (const item of doc.items) {
      if (!itemOccursInMonth(item, month)) continue;
      entryCount += 1;

      if (item.side === 'inflow') {
        const shouldCompound =
          item.frequency !== 'one-time' &&
          (item.category === 'revenue' || item.category === 'services');
        const rawAmount = shouldCompound
          ? item.amount * Math.pow(1 + growthRate, i)
          : item.amount;
        const amount = roundMoney(Math.max(0, rawAmount));
        monthInflows = roundMoney(monthInflows + amount);
        if (INFLOW_SET.has(item.category)) {
          const cat = item.category as InflowCategory;
          inflowBreakdown[cat] = roundMoney(inflowBreakdown[cat] + amount);
        }
      } else {
        const amount = roundMoney(Math.max(0, item.amount * expenseMultiplier));
        monthOutflows = roundMoney(monthOutflows + amount);
        if (OUTFLOW_SET.has(item.category)) {
          const cat = item.category as OutflowCategory;
          outflowBreakdown[cat] = roundMoney(outflowBreakdown[cat] + amount);
        }
      }
    }

    const fundingThisMonth = injectionAmount > 0 && month === injectionMonth ? injectionAmount : 0;
    if (fundingThisMonth > 0) {
      monthInflows = roundMoney(monthInflows + fundingThisMonth);
      inflowBreakdown.grant = roundMoney(inflowBreakdown.grant + fundingThisMonth);
      entryCount += 1;
    }

    const netCashflow = roundMoney(monthInflows - monthOutflows);
    const closingCash = roundMoney(openingCash + netCashflow);
    const runningChange = roundMoney(closingCash - startingCash);
    const reconciled = Math.abs(openingCash + monthInflows - monthOutflows - closingCash) < 0.005;

    rows.push({
      index: i,
      month,
      openingCash,
      inflows: monthInflows,
      outflows: monthOutflows,
      fundingInjection: fundingThisMonth,
      netCashflow,
      closingCash,
      runningChange,
      reconciled,
      entryCount,
      inflowBreakdown,
      outflowBreakdown,
    });

    totalInflows = roundMoney(totalInflows + monthInflows);
    totalOutflows = roundMoney(totalOutflows + monthOutflows);
    runningCash = closingCash;
  }

  const finalClosingCash = rows.length > 0 ? rows[rows.length - 1].closingCash : startingCash;
  const totalNetChange = roundMoney(totalInflows - totalOutflows);
  const reconciliationDelta = roundMoney(
    Math.abs(startingCash + totalInflows - totalOutflows - finalClosingCash),
  );
  const allReconciled = rows.every((row) => row.reconciled) && reconciliationDelta < 0.005;

  let runwayMonths: number | null = null;
  let zeroCashMonth: string | null = null;

  if (startingCash <= 0 && (rows.length === 0 || rows[0].closingCash <= 0)) {
    runwayMonths = 0;
    zeroCashMonth = startMonth;
  } else {
    for (const row of rows) {
      if (row.closingCash < 0) {
        zeroCashMonth = row.month;
        if (row.openingCash <= 0) {
          runwayMonths = row.index;
        } else {
          const drop = row.openingCash - row.closingCash;
          const fraction = drop > 0 ? row.openingCash / drop : 0;
          runwayMonths = Math.round((row.index + fraction) * 10) / 10;
        }
        break;
      }
    }
  }

  let lowestCash = { month: startMonth, amount: startingCash };
  for (const row of rows) {
    if (row.closingCash < lowestCash.amount) {
      lowestCash = { month: row.month, amount: row.closingCash };
    }
  }

  let sawBurn = false;
  let breakEvenMonth: string | null = null;
  for (const row of rows) {
    if (row.netCashflow < 0) {
      sawBurn = true;
    } else if (sawBurn && row.netCashflow >= 0) {
      breakEvenMonth = row.month;
      break;
    }
  }
  if (!sawBurn && rows.length > 0 && rows[0].netCashflow >= 0) {
    breakEvenMonth = rows[0].month;
  }

  const lastRow = rows[rows.length - 1];
  let status: DefaultStatus = 'default-alive';
  if (zeroCashMonth !== null) {
    status = 'default-dead';
  } else if (lastRow && lastRow.netCashflow < 0) {
    status = 'watch';
  }

  const firstRow = rows[0];
  const avgMonthlyBurn = rows.length > 0 ? roundMoney(-totalNetChange / rows.length) : 0;

  return {
    rows,
    startingCash,
    totalInflows,
    totalOutflows,
    totalNetChange,
    finalClosingCash,
    reconciliationDelta,
    allReconciled,
    currentMonthInflows: firstRow ? firstRow.inflows : 0,
    currentMonthOutflows: firstRow ? firstRow.outflows : 0,
    currentNetCashflow: firstRow ? firstRow.netCashflow : 0,
    avgMonthlyBurn,
    runwayMonths,
    zeroCashMonth,
    lowestCash,
    breakEvenMonth,
    status,
  };
}

export function validateCashflowItemInput(
  input: {
    name: string;
    side: CashflowSide;
    category: CashflowCategory;
    amountRaw: string;
    frequency: Frequency;
    startMonth: string;
    endMonthRaw?: string;
  },
  existingCount: number,
): { ok: true; item: CashflowItem } | { ok: false; errorCode: ItemValidationErrorCode } {
  if (existingCount >= BOUNDS.maxItems) {
    return { ok: false, errorCode: 'ITEM_LIMIT' };
  }
  const name = input.name.trim();
  if (!name) {
    return { ok: false, errorCode: 'NAME_REQUIRED' };
  }
  if (name.length > BOUNDS.maxNameLength) {
    return { ok: false, errorCode: 'NAME_TOO_LONG' };
  }
  const amountText = input.amountRaw.trim();
  if (!amountText) {
    return { ok: false, errorCode: 'AMOUNT_INVALID' };
  }
  const amount = Number(amountText);
  if (!Number.isFinite(amount) || amount <= 0 || amount > BOUNDS.maxAmount) {
    return { ok: false, errorCode: 'AMOUNT_INVALID' };
  }
  const startMonth = input.startMonth.trim();
  if (!isValidMonth(startMonth)) {
    return { ok: false, errorCode: 'START_MONTH_INVALID' };
  }
  const endMonthTrimmed = (input.endMonthRaw ?? '').trim();
  let endMonth: string | undefined;
  if (endMonthTrimmed) {
    if (!isValidMonth(endMonthTrimmed)) {
      return { ok: false, errorCode: 'END_MONTH_INVALID' };
    }
    if (compareMonths(endMonthTrimmed, startMonth) < 0) {
      return { ok: false, errorCode: 'END_BEFORE_START' };
    }
    endMonth = endMonthTrimmed;
  }

  return {
    ok: true,
    item: {
      id: makeId('cf'),
      name,
      side: input.side,
      category: input.category,
      amount: roundMoney(amount),
      frequency: input.frequency,
      startMonth,
      ...(endMonth ? { endMonth } : {}),
    },
  };
}

export function exportDocumentJson(doc: CashflowDocument): string {
  return JSON.stringify(
    {
      ...doc,
      schema: SCHEMA_ID,
      version: SCHEMA_VERSION,
    },
    null,
    2,
  );
}

export function importDocumentJson(
  raw: string,
): { ok: true; document: CashflowDocument } | { ok: false; errorCode: ImportErrorCode } {
  if (typeof raw !== 'string' || raw.length === 0) {
    return { ok: false, errorCode: 'INVALID_JSON' };
  }
  const byteSize = new TextEncoder().encode(raw).length;
  if (byteSize > BOUNDS.maxJsonBytes) {
    return { ok: false, errorCode: 'TOO_LARGE' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, errorCode: 'INVALID_JSON' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, errorCode: 'INVALID_SCHEMA' };
  }
  const obj = parsed as Record<string, unknown>;

  if (obj.schema !== SCHEMA_ID) {
    return { ok: false, errorCode: 'INVALID_SCHEMA' };
  }
  if (obj.version !== SCHEMA_VERSION) {
    return { ok: false, errorCode: 'UNSUPPORTED_VERSION' };
  }
  if (typeof obj.currency !== 'string' || !CURRENCY_SET.has(obj.currency)) {
    return { ok: false, errorCode: 'INVALID_CURRENCY' };
  }
  if (typeof obj.horizonMonths !== 'number' || !HORIZON_SET.has(obj.horizonMonths)) {
    return { ok: false, errorCode: 'INVALID_HORIZON' };
  }
  if (typeof obj.startMonth !== 'string' || !isValidMonth(obj.startMonth)) {
    return { ok: false, errorCode: 'INVALID_START_MONTH' };
  }
  if (
    typeof obj.startingCash !== 'number' ||
    !Number.isFinite(obj.startingCash) ||
    obj.startingCash < 0 ||
    obj.startingCash > BOUNDS.maxStartingCash
  ) {
    return { ok: false, errorCode: 'INVALID_STARTING_CASH' };
  }
  if (!Array.isArray(obj.items) || obj.items.length > BOUNDS.maxItems) {
    return { ok: false, errorCode: 'INVALID_ITEMS' };
  }

  const seenIds = new Set<string>();
  const items: CashflowItem[] = [];
  for (const entry of obj.items) {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      return { ok: false, errorCode: 'INVALID_ITEM' };
    }
    const rec = entry as Record<string, unknown>;
    if (typeof rec.id !== 'string' || rec.id.trim().length === 0 || rec.id.length > 64) {
      return { ok: false, errorCode: 'INVALID_ITEM' };
    }
    if (seenIds.has(rec.id)) {
      return { ok: false, errorCode: 'DUPLICATE_ITEM_ID' };
    }
    seenIds.add(rec.id);

    if (
      typeof rec.name !== 'string' ||
      rec.name.trim().length === 0 ||
      rec.name.trim().length > BOUNDS.maxNameLength
    ) {
      return { ok: false, errorCode: 'INVALID_ITEM' };
    }
    if (rec.side !== 'inflow' && rec.side !== 'outflow') {
      return { ok: false, errorCode: 'INVALID_ITEM' };
    }
    if (typeof rec.category !== 'string' || !isCategoryForSide(rec.side, rec.category)) {
      return { ok: false, errorCode: 'INVALID_ITEM' };
    }
    if (
      typeof rec.amount !== 'number' ||
      !Number.isFinite(rec.amount) ||
      rec.amount <= 0 ||
      rec.amount > BOUNDS.maxAmount
    ) {
      return { ok: false, errorCode: 'INVALID_ITEM' };
    }
    if (typeof rec.frequency !== 'string' || !FREQUENCY_SET.has(rec.frequency)) {
      return { ok: false, errorCode: 'INVALID_ITEM' };
    }
    if (typeof rec.startMonth !== 'string' || !isValidMonth(rec.startMonth)) {
      return { ok: false, errorCode: 'INVALID_ITEM' };
    }

    let endMonth: string | undefined;
    if ('endMonth' in rec && rec.endMonth !== undefined && rec.endMonth !== null && rec.endMonth !== '') {
      if (typeof rec.endMonth !== 'string' || !isValidMonth(rec.endMonth)) {
        return { ok: false, errorCode: 'INVALID_ITEM' };
      }
      if (compareMonths(rec.endMonth, rec.startMonth) < 0) {
        return { ok: false, errorCode: 'INVALID_ITEM' };
      }
      endMonth = rec.endMonth;
    }

    items.push({
      id: rec.id.trim(),
      name: rec.name.trim(),
      side: rec.side,
      category: rec.category,
      amount: roundMoney(rec.amount),
      frequency: rec.frequency as Frequency,
      startMonth: rec.startMonth,
      ...(endMonth ? { endMonth } : {}),
    });
  }

  let scenario: ScenarioLevers = {
    monthlyRevenueGrowthPct: 0,
    expenseAdjustPct: 0,
    fundingInjection: 0,
    fundingMonth: obj.startMonth,
  };
  if ('scenario' in obj && obj.scenario !== undefined) {
    if (typeof obj.scenario !== 'object' || obj.scenario === null || Array.isArray(obj.scenario)) {
      return { ok: false, errorCode: 'INVALID_SCENARIO' };
    }
    const sc = obj.scenario as Record<string, unknown>;
    if (
      typeof sc.monthlyRevenueGrowthPct !== 'number' ||
      !Number.isFinite(sc.monthlyRevenueGrowthPct) ||
      sc.monthlyRevenueGrowthPct < BOUNDS.minRevenueGrowthPct ||
      sc.monthlyRevenueGrowthPct > BOUNDS.maxRevenueGrowthPct
    ) {
      return { ok: false, errorCode: 'INVALID_SCENARIO' };
    }
    if (
      typeof sc.expenseAdjustPct !== 'number' ||
      !Number.isFinite(sc.expenseAdjustPct) ||
      sc.expenseAdjustPct < BOUNDS.minExpenseAdjustPct ||
      sc.expenseAdjustPct > BOUNDS.maxExpenseAdjustPct
    ) {
      return { ok: false, errorCode: 'INVALID_SCENARIO' };
    }
    if (
      typeof sc.fundingInjection !== 'number' ||
      !Number.isFinite(sc.fundingInjection) ||
      sc.fundingInjection < 0 ||
      sc.fundingInjection > BOUNDS.maxFundingInjection
    ) {
      return { ok: false, errorCode: 'INVALID_SCENARIO' };
    }
    if (typeof sc.fundingMonth !== 'string' || !isValidMonth(sc.fundingMonth)) {
      return { ok: false, errorCode: 'INVALID_SCENARIO' };
    }
    scenario = {
      monthlyRevenueGrowthPct: sc.monthlyRevenueGrowthPct,
      expenseAdjustPct: sc.expenseAdjustPct,
      fundingInjection: roundMoney(sc.fundingInjection),
      fundingMonth: sc.fundingMonth,
    };
  }

  return {
    ok: true,
    document: {
      schema: SCHEMA_ID,
      version: SCHEMA_VERSION,
      currency: obj.currency as CurrencyCode,
      startMonth: obj.startMonth,
      horizonMonths: obj.horizonMonths as HorizonMonths,
      startingCash: roundMoney(obj.startingCash),
      items,
      scenario,
    },
  };
}

function escapeCsvCell(value: string): string {
  const neutralized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildCsvProjection(
  baselineRows: MonthlyProjection[],
  scenarioRows: MonthlyProjection[],
  currency: CurrencyCode,
): string {
  const header = [
    'Month',
    'Currency',
    'Opening_Cash',
    'Inflows',
    'Outflows',
    'Funding_Injection',
    'Net_Cashflow',
    'Closing_Cash',
    'Running_Change',
    'Baseline_Closing_Cash',
    'Reconciled',
  ].join(',');

  const lines: string[] = [header];
  for (let i = 0; i < scenarioRows.length; i += 1) {
    const row = scenarioRows[i];
    const baseClosing = baselineRows[i] ? baselineRows[i].closingCash : row.closingCash;
    lines.push(
      [
        escapeCsvCell(row.month),
        escapeCsvCell(currency),
        row.openingCash.toFixed(2),
        row.inflows.toFixed(2),
        row.outflows.toFixed(2),
        row.fundingInjection.toFixed(2),
        row.netCashflow.toFixed(2),
        row.closingCash.toFixed(2),
        row.runningChange.toFixed(2),
        baseClosing.toFixed(2),
        row.reconciled ? 'TRUE' : 'FALSE',
      ].join(','),
    );
  }
  return lines.join('\r\n');
}

export type RunwayCurvePoint = {
  index: number;
  month: string;
  x: number;
  y: number;
  value: number;
};

export type ChartTick = {
  value: number;
  pos: number;
  label?: string;
};

export type RunwayCurveGeometry = {
  width: number;
  height: number;
  pad: { top: number; right: number; bottom: number; left: number };
  plotW: number;
  plotH: number;
  zeroY: number;
  minVal: number;
  maxVal: number;
  yTicks: ChartTick[];
  xTicks: { index: number; x: number; label: string }[];
  baselinePoints: RunwayCurvePoint[];
  scenarioPoints: RunwayCurvePoint[];
  baselinePath: string;
  scenarioPath: string;
  scenarioAreaPath: string;
  dangerHeight: number;
};

function niceStep(range: number, targetTicks: number): number {
  if (range <= 0) return 1000;
  const rough = range / targetTicks;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const frac = rough / pow;
  if (frac <= 1) return pow;
  if (frac <= 2) return 2 * pow;
  if (frac <= 2.5) return 2.5 * pow;
  if (frac <= 5) return 5 * pow;
  return 10 * pow;
}

export function computeRunwayCurveGeometry(
  baselineRows: MonthlyProjection[],
  scenarioRows: MonthlyProjection[],
  startingCash: number,
  width = 680,
  height = 270,
): RunwayCurveGeometry {
  const pad = { top: 20, right: 20, bottom: 34, left: 68 };
  const plotW = Math.max(10, width - pad.left - pad.right);
  const plotH = Math.max(10, height - pad.top - pad.bottom);

  const allValues: number[] = [0, startingCash];
  for (const r of baselineRows) allValues.push(r.closingCash);
  for (const r of scenarioRows) allValues.push(r.closingCash);

  const rawMin = allValues.reduce((acc, v) => Math.min(acc, v), 0);
  const rawMax = allValues.reduce((acc, v) => Math.max(acc, v), 0);
  const rawRange = rawMax - rawMin || Math.max(Math.abs(startingCash), 10_000);
  const step = niceStep(rawRange, 4);
  const minVal = Math.min(0, Math.floor(rawMin / step) * step);
  const maxVal = Math.max(step, Math.ceil(rawMax / step) * step);
  const span = Math.max(1, maxVal - minVal);

  const toY = (v: number): number => pad.top + ((maxVal - v) / span) * plotH;
  const count = Math.max(1, scenarioRows.length);
  const toX = (idx: number): number =>
    count <= 1 ? pad.left + plotW / 2 : pad.left + (idx / (count - 1)) * plotW;

  const yTicks: ChartTick[] = [];
  for (let val = minVal; val <= maxVal + step * 0.01; val += step) {
    yTicks.push({ value: roundMoney(val), pos: toY(val) });
  }

  const maxXTicks = 6;
  const xStep = Math.max(1, Math.ceil((count - 1) / (maxXTicks - 1)));
  const xTicks: { index: number; x: number; label: string }[] = [];
  for (let i = 0; i < count; i += xStep) {
    xTicks.push({ index: i, x: toX(i), label: scenarioRows[i]?.month ?? '' });
  }
  if (count > 1 && xTicks[xTicks.length - 1]?.index !== count - 1) {
    xTicks.push({
      index: count - 1,
      x: toX(count - 1),
      label: scenarioRows[count - 1]?.month ?? '',
    });
  }

  const baselinePoints: RunwayCurvePoint[] = baselineRows.map((row, idx) => ({
    index: idx,
    month: row.month,
    x: toX(idx),
    y: toY(row.closingCash),
    value: row.closingCash,
  }));

  const scenarioPoints: RunwayCurvePoint[] = scenarioRows.map((row, idx) => ({
    index: idx,
    month: row.month,
    x: toX(idx),
    y: toY(row.closingCash),
    value: row.closingCash,
  }));

  const buildPath = (pts: RunwayCurvePoint[]): string =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const baselinePath = buildPath(baselinePoints);
  const scenarioPath = buildPath(scenarioPoints);
  const zeroY = toY(0);
  const scenarioAreaPath =
    scenarioPoints.length > 0
      ? `${scenarioPath} L${scenarioPoints[scenarioPoints.length - 1].x.toFixed(1)},${zeroY.toFixed(1)} L${scenarioPoints[0].x.toFixed(1)},${zeroY.toFixed(1)} Z`
      : '';

  const bottomY = pad.top + plotH;
  const dangerHeight = Math.max(0, bottomY - zeroY);

  return {
    width,
    height,
    pad,
    plotW,
    plotH,
    zeroY,
    minVal,
    maxVal,
    yTicks,
    xTicks,
    baselinePoints,
    scenarioPoints,
    baselinePath,
    scenarioPath,
    scenarioAreaPath,
    dangerHeight,
  };
}

export type GroupedBarItem = {
  index: number;
  month: string;
  inflowX: number;
  inflowY: number;
  inflowH: number;
  outflowX: number;
  outflowY: number;
  outflowH: number;
  barW: number;
  groupX: number;
  groupW: number;
  inflows: number;
  outflows: number;
  netCashflow: number;
};

export type GroupedBarGeometry = {
  width: number;
  height: number;
  pad: { top: number; right: number; bottom: number; left: number };
  plotW: number;
  plotH: number;
  baseY: number;
  maxVal: number;
  yTicks: ChartTick[];
  xTicks: { index: number; x: number; label: string }[];
  bars: GroupedBarItem[];
};

export function computeGroupedBarGeometry(
  rows: MonthlyProjection[],
  width = 680,
  height = 250,
): GroupedBarGeometry {
  const pad = { top: 20, right: 18, bottom: 34, left: 68 };
  const plotW = Math.max(10, width - pad.left - pad.right);
  const plotH = Math.max(10, height - pad.top - pad.bottom);

  const maxDataVals: number[] = [0];
  for (const r of rows) {
    maxDataVals.push(r.inflows, r.outflows);
  }
  const rawMax = maxDataVals.reduce((acc, v) => Math.max(acc, v), 0);
  const step = niceStep(rawMax || 10_000, 4);
  const maxVal = Math.max(step, Math.ceil((rawMax || 10_000) / step) * step);

  const baseY = pad.top + plotH;
  const toY = (v: number): number => baseY - (v / maxVal) * plotH;

  const yTicks: ChartTick[] = [];
  for (let val = 0; val <= maxVal + step * 0.01; val += step) {
    yTicks.push({ value: roundMoney(val), pos: toY(val) });
  }

  const count = Math.max(1, rows.length);
  const groupW = plotW / count;
  const innerPad = Math.max(1, groupW * 0.14);
  const gap = Math.max(1, Math.min(3, groupW * 0.06));
  const barW = Math.max(2, (groupW - innerPad * 2 - gap) / 2);

  const bars: GroupedBarItem[] = rows.map((row, i) => {
    const groupX = pad.left + i * groupW;
    const inflowX = groupX + innerPad;
    const outflowX = inflowX + barW + gap;
    const inflowY = toY(row.inflows);
    const outflowY = toY(row.outflows);
    return {
      index: i,
      month: row.month,
      inflowX,
      inflowY,
      inflowH: Math.max(0, baseY - inflowY),
      outflowX,
      outflowY,
      outflowH: Math.max(0, baseY - outflowY),
      barW,
      groupX,
      groupW,
      inflows: row.inflows,
      outflows: row.outflows,
      netCashflow: row.netCashflow,
    };
  });

  const maxXTicks = 6;
  const xStep = Math.max(1, Math.ceil((count - 1) / (maxXTicks - 1)));
  const xTicks: { index: number; x: number; label: string }[] = [];
  for (let i = 0; i < count; i += xStep) {
    xTicks.push({
      index: i,
      x: pad.left + i * groupW + groupW / 2,
      label: rows[i]?.month ?? '',
    });
  }
  if (count > 1 && xTicks[xTicks.length - 1]?.index !== count - 1) {
    const lastIdx = count - 1;
    xTicks.push({
      index: lastIdx,
      x: pad.left + lastIdx * groupW + groupW / 2,
      label: rows[lastIdx]?.month ?? '',
    });
  }

  return {
    width,
    height,
    pad,
    plotW,
    plotH,
    baseY,
    maxVal,
    yTicks,
    xTicks,
    bars,
  };
}
