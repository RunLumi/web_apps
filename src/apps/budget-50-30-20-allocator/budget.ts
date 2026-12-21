export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'VND' | 'CAD' | 'AUD' | 'SGD';

export type PayFrequency = 'monthly' | 'biweekly' | 'weekly' | 'annual';

export type BucketId = 'needs' | 'wants' | 'savings';

export type PresetId = 'classic' | 'high-cost' | 'debt-payoff' | 'aggressive' | 'custom';

export type AllocationSplit = {
  needs: number;
  wants: number;
  savings: number;
};

export type BudgetItem = {
  id: string;
  name: string;
  bucket: BucketId;
  amount: number;
};

export type BudgetDocument = {
  schemaVersion: 1;
  currency: CurrencyCode;
  frequency: PayFrequency;
  incomeInput: number;
  preset: PresetId;
  customSplit: AllocationSplit;
  expectedReturnPct: number;
  items: BudgetItem[];
  exportedAt?: string;
};

export type BucketStatus = 'under' | 'on-track' | 'over';

export type BucketSummary = {
  bucket: BucketId;
  targetPct: number;
  targetAmount: number;
  plannedAmount: number;
  remaining: number;
  actualPctOfIncome: number;
  actualPctOfPlanned: number;
  status: BucketStatus;
  itemCount: number;
};

export type BudgetSummary = {
  monthlyIncome: number;
  annualIncome: number;
  totalPlanned: number;
  unallocated: number;
  totalPlannedPctOfIncome: number;
  savingsRatePct: number;
  buckets: BucketSummary[];
};

export type GrowthProjection = {
  years: number;
  monthlyContribution: number;
  contributed: number;
  futureValue: number;
  growth: number;
};

export type ImportErrorCode =
  | 'TOO_LARGE'
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA'
  | 'UNSUPPORTED_VERSION'
  | 'INVALID_CURRENCY'
  | 'INVALID_FREQUENCY'
  | 'INVALID_INCOME'
  | 'INVALID_PRESET'
  | 'INVALID_SPLIT'
  | 'INVALID_RETURN'
  | 'INVALID_ITEMS'
  | 'DUPLICATE_ITEM_ID';

export type ItemValidationCode = 'ok' | 'NAME_REQUIRED' | 'NAME_TOO_LONG' | 'AMOUNT_INVALID';

export type SplitValidationCode = 'ok' | 'OUT_OF_RANGE' | 'SUM_NOT_100';

export type ImportResult =
  | { ok: true; doc: BudgetDocument }
  | { ok: false; errorCode: ImportErrorCode };

export const CURRENCIES: readonly CurrencyCode[] = [
  'USD',
  'EUR',
  'GBP',
  'VND',
  'CAD',
  'AUD',
  'SGD',
];

export const PAY_FREQUENCIES: readonly PayFrequency[] = [
  'monthly',
  'biweekly',
  'weekly',
  'annual',
];

export const BUCKET_IDS: readonly BucketId[] = ['needs', 'wants', 'savings'];

export const PRESET_IDS: readonly PresetId[] = [
  'classic',
  'high-cost',
  'debt-payoff',
  'aggressive',
  'custom',
];

export const PRESET_SPLITS: Record<Exclude<PresetId, 'custom'>, AllocationSplit> = {
  classic: { needs: 50, wants: 30, savings: 20 },
  'high-cost': { needs: 60, wants: 20, savings: 20 },
  'debt-payoff': { needs: 70, wants: 20, savings: 10 },
  aggressive: { needs: 40, wants: 20, savings: 40 },
};

export const GROWTH_HORIZONS: readonly number[] = [1, 5, 10, 20];

export const BOUNDS = {
  schemaVersion: 1,
  maxIncome: 100_000_000_000,
  maxAmount: 100_000_000_000,
  maxItems: 120,
  maxNameLength: 80,
  minReturnPct: 0,
  maxReturnPct: 30,
  maxImportChars: 500_000,
} as const;

export const BUCKET_COLORS: Record<BucketId, { target: string; actual: string; soft: string }> = {
  needs: { target: '#bfdbfe', actual: '#2563eb', soft: 'rgba(37, 99, 235, 0.10)' },
  wants: { target: '#fde68a', actual: '#d97706', soft: 'rgba(217, 119, 6, 0.10)' },
  savings: { target: '#bbf7d0', actual: '#16a34a', soft: 'rgba(22, 163, 74, 0.10)' },
};

let idCounter = 1;

export function makeId(prefix = 'item'): string {
  const randomPart = Math.floor(Math.random() * 1_000_000)
    .toString(36)
    .padStart(4, '0');
  const next = idCounter++;
  return `${prefix}-${Date.now().toString(36)}-${next.toString(36)}-${randomPart}`;
}

export function createSampleDocument(): BudgetDocument {
  return {
    schemaVersion: 1,
    currency: 'USD',
    frequency: 'monthly',
    incomeInput: 5000,
    preset: 'classic',
    customSplit: { needs: 50, wants: 30, savings: 20 },
    expectedReturnPct: 7,
    items: [
      { id: 'sample-rent', name: 'Rent & Housing', bucket: 'needs', amount: 1650 },
      { id: 'sample-groceries', name: 'Groceries', bucket: 'needs', amount: 450 },
      { id: 'sample-utilities', name: 'Utilities & Internet', bucket: 'needs', amount: 210 },
      { id: 'sample-transit', name: 'Transit & Commute', bucket: 'needs', amount: 140 },
      { id: 'sample-dining', name: 'Dining & Coffee', bucket: 'wants', amount: 640 },
      { id: 'sample-streaming', name: 'Streaming & Subscriptions', bucket: 'wants', amount: 260 },
      { id: 'sample-shopping', name: 'Shopping & Leisure', bucket: 'wants', amount: 700 },
      { id: 'sample-index', name: 'Index Fund', bucket: 'savings', amount: 650 },
      { id: 'sample-emergency', name: 'Emergency Fund', bucket: 'savings', amount: 300 },
    ],
  };
}

export function toMonthlyIncome(incomeInput: number, frequency: PayFrequency): number {
  if (!Number.isFinite(incomeInput) || incomeInput < 0) return 0;
  switch (frequency) {
    case 'monthly':
      return incomeInput;
    case 'biweekly':
      return (incomeInput * 26) / 12;
    case 'weekly':
      return (incomeInput * 52) / 12;
    case 'annual':
      return incomeInput / 12;
  }
}

export function getActiveSplit(preset: PresetId, customSplit: AllocationSplit): AllocationSplit {
  if (preset === 'custom') return customSplit;
  return PRESET_SPLITS[preset];
}

export function validateSplit(split: AllocationSplit): SplitValidationCode {
  const values: number[] = [split.needs, split.wants, split.savings];
  for (const val of values) {
    if (!Number.isFinite(val) || val < 0 || val > 100) {
      return 'OUT_OF_RANGE';
    }
  }
  const sum = values.reduce((acc, v) => acc + v, 0);
  if (Math.abs(sum - 100) > 0.001) {
    return 'SUM_NOT_100';
  }
  return 'ok';
}

export function adjustCustomSplit(
  current: AllocationSplit,
  changed: BucketId,
  rawValue: number,
): AllocationSplit {
  const clamped = Math.max(0, Math.min(100, Math.round(Number.isFinite(rawValue) ? rawValue : 0)));
  const remaining = 100 - clamped;
  const others: BucketId[] = BUCKET_IDS.filter((id) => id !== changed);
  const first = others[0];
  const second = others[1];
  const firstOld = current[first];
  const secondOld = current[second];
  const oldSum = firstOld + secondOld;

  let firstNew = 0;
  let secondNew = 0;
  if (oldSum <= 0) {
    firstNew = Math.floor(remaining / 2);
    secondNew = remaining - firstNew;
  } else {
    firstNew = Math.round((firstOld / oldSum) * remaining);
    firstNew = Math.max(0, Math.min(remaining, firstNew));
    secondNew = remaining - firstNew;
  }

  const next: AllocationSplit = { ...current };
  next[changed] = clamped;
  next[first] = firstNew;
  next[second] = secondNew;
  return next;
}

export function validateItemInput(name: string, amount: number): ItemValidationCode {
  const trimmed = name.trim();
  if (!trimmed) return 'NAME_REQUIRED';
  if (trimmed.length > BOUNDS.maxNameLength) return 'NAME_TOO_LONG';
  if (!Number.isFinite(amount) || amount < 0 || amount > BOUNDS.maxAmount) {
    return 'AMOUNT_INVALID';
  }
  return 'ok';
}

export function calculateBudgetSummary(
  incomeInput: number,
  frequency: PayFrequency,
  split: AllocationSplit,
  items: readonly BudgetItem[],
): BudgetSummary {
  const monthlyIncome = toMonthlyIncome(incomeInput, frequency);
  const annualIncome = monthlyIncome * 12;

  const allAmounts: number[] = items.map((item) => (Number.isFinite(item.amount) && item.amount >= 0 ? item.amount : 0));
  const totalPlanned = allAmounts.reduce((acc, v) => acc + v, 0);
  const unallocated = monthlyIncome - totalPlanned;
  const totalPlannedPctOfIncome = monthlyIncome > 0 ? totalPlanned / monthlyIncome : 0;

  const buckets: BucketSummary[] = BUCKET_IDS.map((bucket) => {
    const bucketItems: BudgetItem[] = items.filter((item) => item.bucket === bucket);
    const bucketAmounts: number[] = bucketItems.map((item) =>
      Number.isFinite(item.amount) && item.amount >= 0 ? item.amount : 0,
    );
    const plannedAmount = bucketAmounts.reduce((acc, v) => acc + v, 0);
    const targetPct = split[bucket];
    const targetAmount = (monthlyIncome * targetPct) / 100;
    const remaining = targetAmount - plannedAmount;
    const actualPctOfIncome = monthlyIncome > 0 ? plannedAmount / monthlyIncome : 0;
    const actualPctOfPlanned = totalPlanned > 0 ? plannedAmount / totalPlanned : 0;

    let status: BucketStatus = 'on-track';
    const tolerance = Math.max(0.01, targetAmount * 0.005);
    if (remaining < -tolerance) {
      status = 'over';
    } else if (remaining > tolerance) {
      status = 'under';
    }

    return {
      bucket,
      targetPct,
      targetAmount,
      plannedAmount,
      remaining,
      actualPctOfIncome,
      actualPctOfPlanned,
      status,
      itemCount: bucketItems.length,
    };
  });

  const savingsBucket = buckets.find((b) => b.bucket === 'savings');
  const savingsRatePct =
    monthlyIncome > 0 && savingsBucket ? savingsBucket.plannedAmount / monthlyIncome : 0;

  return {
    monthlyIncome,
    annualIncome,
    totalPlanned,
    unallocated,
    totalPlannedPctOfIncome,
    savingsRatePct,
    buckets,
  };
}

export function calculateCompoundGrowth(
  monthlyContribution: number,
  annualReturnPct: number,
  years: number,
): GrowthProjection {
  const safeMonthly = Number.isFinite(monthlyContribution) && monthlyContribution > 0 ? monthlyContribution : 0;
  const safeReturn =
    Number.isFinite(annualReturnPct) && annualReturnPct >= BOUNDS.minReturnPct
      ? Math.min(annualReturnPct, BOUNDS.maxReturnPct)
      : 0;
  const safeYears = Number.isFinite(years) && years > 0 ? years : 0;
  const months = Math.round(safeYears * 12);
  const contributed = safeMonthly * months;

  if (safeMonthly <= 0 || months <= 0) {
    return {
      years: safeYears,
      monthlyContribution: safeMonthly,
      contributed: 0,
      futureValue: 0,
      growth: 0,
    };
  }

  const monthlyRate = safeReturn / 100 / 12;
  const futureValue =
    monthlyRate === 0
      ? contributed
      : safeMonthly * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate);

  return {
    years: safeYears,
    monthlyContribution: safeMonthly,
    contributed,
    futureValue,
    growth: futureValue - contributed,
  };
}

export function calculateGrowthSeries(
  monthlyContribution: number,
  annualReturnPct: number,
  horizons: readonly number[] = GROWTH_HORIZONS,
): GrowthProjection[] {
  return horizons.map((years) => calculateCompoundGrowth(monthlyContribution, annualReturnPct, years));
}

export type BarChartTick = {
  value: number;
  y: number;
};

export type BarChartGroup = {
  bucket: BucketId;
  centerX: number;
  targetX: number;
  actualX: number;
  barWidth: number;
  targetY: number;
  targetHeight: number;
  actualY: number;
  actualHeight: number;
  targetAmount: number;
  plannedAmount: number;
  remaining: number;
  isOver: boolean;
};

export type BarChartGeometry = {
  width: number;
  height: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
  maxValue: number;
  ticks: BarChartTick[];
  groups: BarChartGroup[];
};

function niceMax(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 1000;
  const exponent = Math.floor(Math.log10(raw));
  const base = Math.pow(10, exponent);
  const fraction = raw / base;
  let nice = 10;
  if (fraction <= 1) nice = 1;
  else if (fraction <= 1.5) nice = 1.5;
  else if (fraction <= 2) nice = 2;
  else if (fraction <= 2.5) nice = 2.5;
  else if (fraction <= 3) nice = 3;
  else if (fraction <= 4) nice = 4;
  else if (fraction <= 5) nice = 5;
  else if (fraction <= 6) nice = 6;
  else if (fraction <= 8) nice = 8;
  return nice * base;
}

export function computeBarChartGeometry(
  summary: BudgetSummary,
  width = 560,
  height = 250,
): BarChartGeometry {
  const plotLeft = 68;
  const plotRight = width - 20;
  const plotTop = 18;
  const plotBottom = height - 42;
  const plotWidth = plotRight - plotLeft;
  const plotHeight = plotBottom - plotTop;

  const candidateValues: number[] = summary.buckets.flatMap((b) => [b.targetAmount, b.plannedAmount]);
  const rawMax = Math.max(0, ...candidateValues);
  const maxValue = niceMax(rawMax * 1.1);

  const tickCount = 4;
  const ticks: BarChartTick[] = Array.from({ length: tickCount + 1 }, (_, i) => {
    const value = (maxValue / tickCount) * i;
    const y = plotBottom - (value / maxValue) * plotHeight;
    return { value, y };
  });

  const groupSlot = plotWidth / summary.buckets.length;
  const barWidth = Math.min(44, Math.max(18, groupSlot * 0.28));
  const gap = Math.min(10, Math.max(4, groupSlot * 0.05));

  const groups: BarChartGroup[] = summary.buckets.map((bucketSummary, index) => {
    const centerX = plotLeft + groupSlot * index + groupSlot / 2;
    const targetX = centerX - gap / 2 - barWidth;
    const actualX = centerX + gap / 2;
    const targetHeight = Math.max(0, (bucketSummary.targetAmount / maxValue) * plotHeight);
    const actualHeight = Math.max(0, (bucketSummary.plannedAmount / maxValue) * plotHeight);

    return {
      bucket: bucketSummary.bucket,
      centerX,
      targetX,
      actualX,
      barWidth,
      targetY: plotBottom - targetHeight,
      targetHeight,
      actualY: plotBottom - actualHeight,
      actualHeight,
      targetAmount: bucketSummary.targetAmount,
      plannedAmount: bucketSummary.plannedAmount,
      remaining: bucketSummary.remaining,
      isOver: bucketSummary.status === 'over',
    };
  });

  return {
    width,
    height,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
    maxValue,
    ticks,
    groups,
  };
}

export type DonutSlice = {
  bucket: BucketId;
  value: number;
  fraction: number;
  color: string;
  dasharray: string;
  dashoffset: number;
};

export function computeDonutSlices(
  summary: BudgetSummary,
  radius = 74,
): DonutSlice[] {
  const circumference = 2 * Math.PI * radius;
  const positiveBuckets: BucketSummary[] = summary.buckets.filter((b) => b.plannedAmount > 0);
  const values: number[] = positiveBuckets.map((b) => b.plannedAmount);
  const total = values.reduce((acc, v) => acc + v, 0);

  if (total <= 0) return [];

  let offset = 0;
  return positiveBuckets.map((bucketSummary) => {
    const fraction = bucketSummary.plannedAmount / total;
    const arcLength = fraction * circumference;
    const slice: DonutSlice = {
      bucket: bucketSummary.bucket,
      value: bucketSummary.plannedAmount,
      fraction,
      color: BUCKET_COLORS[bucketSummary.bucket].actual,
      dasharray: `${arcLength} ${Math.max(0, circumference - arcLength)}`,
      dashoffset: -offset,
    };
    offset += arcLength;
    return slice;
  });
}

function escapeCsvCell(value: string): string {
  const needsNeutralize = /^[=+\-@\t\r]/.test(value);
  const safe = needsNeutralize ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildBudgetCsv(
  doc: BudgetDocument,
  summary: BudgetSummary,
): string {
  const lines: string[] = [];
  lines.push(['Section', 'Bucket', 'Name', 'Amount', 'Currency', 'TargetPct', 'TargetAmount', 'Variance'].map(escapeCsvCell).join(','));

  for (const b of summary.buckets) {
    lines.push(
      [
        'Summary',
        b.bucket,
        b.bucket,
        b.plannedAmount.toFixed(2),
        doc.currency,
        b.targetPct.toFixed(1),
        b.targetAmount.toFixed(2),
        b.remaining.toFixed(2),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  for (const item of doc.items) {
    lines.push(
      [
        'Item',
        item.bucket,
        item.name,
        item.amount.toFixed(2),
        doc.currency,
        '',
        '',
        '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return lines.join('\r\n');
}

export function exportBudgetJson(doc: BudgetDocument): string {
  return JSON.stringify(
    {
      schemaVersion: BOUNDS.schemaVersion,
      currency: doc.currency,
      frequency: doc.frequency,
      incomeInput: doc.incomeInput,
      preset: doc.preset,
      customSplit: doc.customSplit,
      expectedReturnPct: doc.expectedReturnPct,
      items: doc.items,
      ...(doc.exportedAt ? { exportedAt: doc.exportedAt } : {}),
    },
    null,
    2,
  );
}

function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && (CURRENCIES as readonly string[]).includes(value);
}

function isPayFrequency(value: unknown): value is PayFrequency {
  return typeof value === 'string' && (PAY_FREQUENCIES as readonly string[]).includes(value);
}

function isPresetId(value: unknown): value is PresetId {
  return typeof value === 'string' && (PRESET_IDS as readonly string[]).includes(value);
}

function isBucketId(value: unknown): value is BucketId {
  return typeof value === 'string' && (BUCKET_IDS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function importBudgetJson(raw: string): ImportResult {
  if (raw.length > BOUNDS.maxImportChars) {
    return { ok: false, errorCode: 'TOO_LARGE' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, errorCode: 'INVALID_JSON' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, errorCode: 'INVALID_SCHEMA' };
  }

  if (!('schemaVersion' in parsed) || parsed.schemaVersion !== BOUNDS.schemaVersion) {
    return { ok: false, errorCode: 'UNSUPPORTED_VERSION' };
  }

  if (!('currency' in parsed) || !isCurrencyCode(parsed.currency)) {
    return { ok: false, errorCode: 'INVALID_CURRENCY' };
  }

  if (!('frequency' in parsed) || !isPayFrequency(parsed.frequency)) {
    return { ok: false, errorCode: 'INVALID_FREQUENCY' };
  }

  if (
    !('incomeInput' in parsed) ||
    typeof parsed.incomeInput !== 'number' ||
    !Number.isFinite(parsed.incomeInput) ||
    parsed.incomeInput < 0 ||
    parsed.incomeInput > BOUNDS.maxIncome
  ) {
    return { ok: false, errorCode: 'INVALID_INCOME' };
  }

  if (!('preset' in parsed) || !isPresetId(parsed.preset)) {
    return { ok: false, errorCode: 'INVALID_PRESET' };
  }

  if (!('customSplit' in parsed) || !isRecord(parsed.customSplit)) {
    return { ok: false, errorCode: 'INVALID_SPLIT' };
  }

  const rawSplit = parsed.customSplit;
  if (
    !('needs' in rawSplit) ||
    typeof rawSplit.needs !== 'number' ||
    !('wants' in rawSplit) ||
    typeof rawSplit.wants !== 'number' ||
    !('savings' in rawSplit) ||
    typeof rawSplit.savings !== 'number'
  ) {
    return { ok: false, errorCode: 'INVALID_SPLIT' };
  }

  const customSplit: AllocationSplit = {
    needs: rawSplit.needs,
    wants: rawSplit.wants,
    savings: rawSplit.savings,
  };
  if (validateSplit(customSplit) !== 'ok') {
    return { ok: false, errorCode: 'INVALID_SPLIT' };
  }

  if (
    !('expectedReturnPct' in parsed) ||
    typeof parsed.expectedReturnPct !== 'number' ||
    !Number.isFinite(parsed.expectedReturnPct) ||
    parsed.expectedReturnPct < BOUNDS.minReturnPct ||
    parsed.expectedReturnPct > BOUNDS.maxReturnPct
  ) {
    return { ok: false, errorCode: 'INVALID_RETURN' };
  }

  if (!('items' in parsed) || !Array.isArray(parsed.items) || parsed.items.length > BOUNDS.maxItems) {
    return { ok: false, errorCode: 'INVALID_ITEMS' };
  }

  const seenIds = new Set<string>();
  const items: BudgetItem[] = [];
  for (const rawItem of parsed.items) {
    if (!isRecord(rawItem)) {
      return { ok: false, errorCode: 'INVALID_ITEMS' };
    }
    if (!('id' in rawItem) || typeof rawItem.id !== 'string' || !rawItem.id.trim()) {
      return { ok: false, errorCode: 'INVALID_ITEMS' };
    }
    const id = rawItem.id.trim();
    if (seenIds.has(id)) {
      return { ok: false, errorCode: 'DUPLICATE_ITEM_ID' };
    }
    seenIds.add(id);

    if (!('name' in rawItem) || typeof rawItem.name !== 'string') {
      return { ok: false, errorCode: 'INVALID_ITEMS' };
    }
    if (!('bucket' in rawItem) || !isBucketId(rawItem.bucket)) {
      return { ok: false, errorCode: 'INVALID_ITEMS' };
    }
    if (!('amount' in rawItem) || typeof rawItem.amount !== 'number') {
      return { ok: false, errorCode: 'INVALID_ITEMS' };
    }
    if (validateItemInput(rawItem.name, rawItem.amount) !== 'ok') {
      return { ok: false, errorCode: 'INVALID_ITEMS' };
    }

    items.push({
      id,
      name: rawItem.name.trim(),
      bucket: rawItem.bucket,
      amount: rawItem.amount,
    });
  }

  const exportedAt =
    'exportedAt' in parsed && typeof parsed.exportedAt === 'string'
      ? parsed.exportedAt.slice(0, 32)
      : undefined;

  return {
    ok: true,
    doc: {
      schemaVersion: 1,
      currency: parsed.currency,
      frequency: parsed.frequency,
      incomeInput: parsed.incomeInput,
      preset: parsed.preset,
      customSplit,
      expectedReturnPct: parsed.expectedReturnPct,
      items,
      ...(exportedAt ? { exportedAt } : {}),
    },
  };
}

export type SummaryTextLabels = {
  heading: string;
  monthlyIncome: string;
  rule: string;
  totalPlanned: string;
  unallocated: string;
  savingsRate: string;
  target: string;
  planned: string;
  remaining: string;
  overBy: string;
  growthHeading: string;
  yearsUnit: string;
  bucketNames: Record<BucketId, string>;
  formatMoney: (value: number) => string;
  formatPct: (fraction: number) => string;
};

export function buildSummaryText(
  summary: BudgetSummary,
  projections: readonly GrowthProjection[],
  splitLabel: string,
  expectedReturnPct: number,
  labels: SummaryTextLabels,
): string {
  const lines: string[] = [
    labels.heading,
    `${labels.monthlyIncome}: ${labels.formatMoney(summary.monthlyIncome)}`,
    `${labels.rule}: ${splitLabel}`,
    `${labels.totalPlanned}: ${labels.formatMoney(summary.totalPlanned)} (${labels.formatPct(summary.totalPlannedPctOfIncome)})`,
    `${labels.unallocated}: ${labels.formatMoney(summary.unallocated)}`,
    `${labels.savingsRate}: ${labels.formatPct(summary.savingsRatePct)}`,
    '',
  ];

  for (const b of summary.buckets) {
    const variance =
      b.remaining < 0
        ? `${labels.overBy} ${labels.formatMoney(Math.abs(b.remaining))}`
        : `${labels.remaining}: ${labels.formatMoney(b.remaining)}`;
    lines.push(
      `${labels.bucketNames[b.bucket]} (${b.targetPct}%) — ${labels.target}: ${labels.formatMoney(b.targetAmount)} | ${labels.planned}: ${labels.formatMoney(b.plannedAmount)} (${labels.formatPct(b.actualPctOfIncome)}) | ${variance}`,
    );
  }

  if (projections.length > 0) {
    lines.push('', `${labels.growthHeading} (${expectedReturnPct}%)`);
    for (const p of projections) {
      lines.push(
        `${p.years} ${labels.yearsUnit}: ${labels.formatMoney(p.futureValue)}`,
      );
    }
  }

  return lines.join('\n');
}
