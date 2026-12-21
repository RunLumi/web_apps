export const APP_ID = 'lumi-net-worth-tracker' as const;
export const SCHEMA_VERSION = 1 as const;

export const CURRENCIES = [
  'USD',
  'EUR',
  'GBP',
  'VND',
  'JPY',
  'CAD',
  'AUD',
  'SGD',
] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const ASSET_CATEGORIES = [
  'cash',
  'retirement',
  'brokerage',
  'real-estate',
  'vehicles',
  'crypto',
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export const LIABILITY_CATEGORIES = [
  'mortgage',
  'auto-loan',
  'student-loans',
  'credit-cards',
  'other-debt',
] as const;
export type LiabilityCategory = (typeof LIABILITY_CATEGORIES)[number];

export type ItemCategory = AssetCategory | LiabilityCategory;
export type ItemSide = 'asset' | 'liability';

export const LIQUIDITY_LEVELS = ['liquid', 'semi-liquid', 'illiquid'] as const;
export type Liquidity = (typeof LIQUIDITY_LEVELS)[number];

export const DEFAULT_MILESTONES: readonly number[] = [
  50_000,
  100_000,
  250_000,
  500_000,
  1_000_000,
];

export const BOUNDS = {
  maxValue: 1_000_000_000_000,
  maxItemsPerSnapshot: 200,
  maxSnapshots: 240,
  maxMilestones: 12,
  maxNameLength: 80,
  maxLabelLength: 40,
  maxImportChars: 512_000,
} as const;

export const ASSET_CATEGORY_COLORS: Record<AssetCategory, string> = {
  cash: '#0ea5e9',
  retirement: '#2563eb',
  brokerage: '#7c3aed',
  'real-estate': '#16a34a',
  vehicles: '#d97706',
  crypto: '#e11d48',
};

export const LIABILITY_CATEGORY_COLORS: Record<LiabilityCategory, string> = {
  mortgage: '#dc2626',
  'auto-loan': '#ea580c',
  'student-loans': '#ca8a04',
  'credit-cards': '#be123c',
  'other-debt': '#64748b',
};

export type BalanceItem = {
  id: string;
  name: string;
  side: ItemSide;
  category: ItemCategory;
  value: number;
  liquidity: Liquidity;
};

export type Snapshot = {
  id: string;
  date: string; // YYYY-MM-DD
  label: string;
  items: BalanceItem[];
};

export type NetWorthDocument = {
  app: typeof APP_ID;
  schemaVersion: typeof SCHEMA_VERSION;
  exportedAt: string;
  currency: CurrencyCode;
  monthlyExpenses: number;
  milestones: number[];
  activeSnapshotId: string;
  snapshots: Snapshot[];
};

export type SnapshotTotals = {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  liquidAssets: number;
  semiLiquidAssets: number;
  illiquidAssets: number;
  liquidLiabilities: number;
  liquidNetWorth: number;
  debtToAssetRatio: number | null;
  assetByCategory: Record<AssetCategory, number>;
  liabilityByCategory: Record<LiabilityCategory, number>;
};

export type SnapshotSummary = {
  id: string;
  date: string;
  label: string;
  totals: SnapshotTotals;
};

export type TimelineMetrics = {
  latest: SnapshotSummary | null;
  previous: SnapshotSummary | null;
  earliest: SnapshotSummary | null;
  ytdBaseline: SnapshotSummary | null;
  momChange: number | null;
  momChangePct: number | null;
  periodChange: number | null;
  periodChangePct: number | null;
  ytdChange: number | null;
  ytdChangePct: number | null;
  monthsElapsed: number;
  monthlyPace: number | null;
  cagr: number | null;
};

export type MilestoneStatus = {
  target: number;
  reached: boolean;
  progress: number;
  remaining: number;
  isNext: boolean;
};

export type DonutArc = {
  category: AssetCategory;
  value: number;
  share: number;
  color: string;
  path: string;
  isFullCircle: boolean;
};

export type TrajectoryPoint = {
  id: string;
  date: string;
  label: string;
  x: number;
  assetBarX: number;
  liabilityBarX: number;
  barWidth: number;
  assetsY: number;
  liabilitiesY: number;
  netWorthY: number;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
};

export type TrajectoryGeometry = {
  width: number;
  height: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
  zeroY: number;
  yMin: number;
  yMax: number;
  ticks: Array<{ value: number; y: number }>;
  points: TrajectoryPoint[];
  linePath: string;
};

export type ImportErrorCode =
  | 'TOO_LARGE'
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA'
  | 'UNSUPPORTED_VERSION'
  | 'INVALID_CURRENCY'
  | 'INVALID_EXPENSES'
  | 'INVALID_MILESTONES'
  | 'INVALID_SNAPSHOTS'
  | 'DUPLICATE_SNAPSHOT_ID'
  | 'INVALID_DATE'
  | 'INVALID_ITEM'
  | 'DUPLICATE_ITEM_ID'
  | 'INVALID_ACTIVE_SNAPSHOT';

export type ImportResult =
  | { ok: true; doc: NetWorthDocument }
  | { ok: false; errorCode: ImportErrorCode };

const DATE_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const CURRENCY_SET: ReadonlySet<string> = new Set(CURRENCIES);
const ASSET_CATEGORY_SET: ReadonlySet<string> = new Set(ASSET_CATEGORIES);
const LIABILITY_CATEGORY_SET: ReadonlySet<string> = new Set(LIABILITY_CATEGORIES);
const LIQUIDITY_SET: ReadonlySet<string> = new Set(LIQUIDITY_LEVELS);

export function isValidIsoDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

export function isAssetCategory(category: ItemCategory): category is AssetCategory {
  return ASSET_CATEGORY_SET.has(category);
}

export function isLiabilityCategory(category: ItemCategory): category is LiabilityCategory {
  return LIABILITY_CATEGORY_SET.has(category);
}

export function isValidCategoryForSide(side: ItemSide, category: string): category is ItemCategory {
  return side === 'asset'
    ? ASSET_CATEGORY_SET.has(category)
    : LIABILITY_CATEGORY_SET.has(category);
}

export function isCurrencyCode(value: string): value is CurrencyCode {
  return CURRENCY_SET.has(value);
}

export function defaultLiquidityForCategory(category: ItemCategory): Liquidity {
  switch (category) {
    case 'cash':
    case 'brokerage':
    case 'credit-cards':
      return 'liquid';
    case 'crypto':
    case 'auto-loan':
    case 'other-debt':
      return 'semi-liquid';
    case 'retirement':
    case 'real-estate':
    case 'vehicles':
    case 'mortgage':
    case 'student-loans':
      return 'illiquid';
  }
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function isFiniteInBounds(value: unknown, min = 0, max = BOUNDS.maxValue): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

export function validateItemInput(input: {
  name: string;
  side: ItemSide;
  category: string;
  value: number;
  liquidity: string;
}): 'ok' | 'NAME_REQUIRED' | 'NAME_TOO_LONG' | 'INVALID_CATEGORY' | 'INVALID_LIQUIDITY' | 'INVALID_VALUE' {
  const trimmed = input.name.trim();
  if (!trimmed) return 'NAME_REQUIRED';
  if (trimmed.length > BOUNDS.maxNameLength) return 'NAME_TOO_LONG';
  if (!isValidCategoryForSide(input.side, input.category)) return 'INVALID_CATEGORY';
  if (!LIQUIDITY_SET.has(input.liquidity)) return 'INVALID_LIQUIDITY';
  if (!isFiniteInBounds(input.value, 0, BOUNDS.maxValue)) return 'INVALID_VALUE';
  return 'ok';
}

export function createEmptyAssetRecord(): Record<AssetCategory, number> {
  return {
    cash: 0,
    retirement: 0,
    brokerage: 0,
    'real-estate': 0,
    vehicles: 0,
    crypto: 0,
  };
}

export function createEmptyLiabilityRecord(): Record<LiabilityCategory, number> {
  return {
    mortgage: 0,
    'auto-loan': 0,
    'student-loans': 0,
    'credit-cards': 0,
    'other-debt': 0,
  };
}

export function calculateSnapshotTotals(items: readonly BalanceItem[]): SnapshotTotals {
  const assetByCategory = createEmptyAssetRecord();
  const liabilityByCategory = createEmptyLiabilityRecord();

  let totalAssets = 0;
  let totalLiabilities = 0;
  let liquidAssets = 0;
  let semiLiquidAssets = 0;
  let illiquidAssets = 0;
  let liquidLiabilities = 0;

  for (const item of items) {
    const val = Number.isFinite(item.value) && item.value > 0 ? item.value : 0;
    if (item.side === 'asset') {
      totalAssets += val;
      if (isAssetCategory(item.category)) {
        assetByCategory[item.category] += val;
      }
      if (item.liquidity === 'liquid') liquidAssets += val;
      else if (item.liquidity === 'semi-liquid') semiLiquidAssets += val;
      else illiquidAssets += val;
    } else {
      totalLiabilities += val;
      if (isLiabilityCategory(item.category)) {
        liabilityByCategory[item.category] += val;
      }
      if (item.liquidity === 'liquid') liquidLiabilities += val;
    }
  }

  const netWorth = totalAssets - totalLiabilities;
  const liquidNetWorth = liquidAssets - liquidLiabilities;
  const debtToAssetRatio =
    totalAssets > 0 ? totalLiabilities / totalAssets : totalLiabilities > 0 ? null : 0;

  return {
    totalAssets,
    totalLiabilities,
    netWorth,
    liquidAssets,
    semiLiquidAssets,
    illiquidAssets,
    liquidLiabilities,
    liquidNetWorth,
    debtToAssetRatio,
    assetByCategory,
    liabilityByCategory,
  };
}

export function calculateRunwayMonths(
  liquidAssets: number,
  monthlyExpenses: number,
): number | null {
  if (!Number.isFinite(liquidAssets) || !Number.isFinite(monthlyExpenses) || monthlyExpenses <= 0) {
    return null;
  }
  return Math.max(0, liquidAssets) / monthlyExpenses;
}

export function sortSnapshotsAscending(snapshots: readonly Snapshot[]): Snapshot[] {
  return [...snapshots].sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  );
}

export function calculateSnapshotSeries(snapshots: readonly Snapshot[]): SnapshotSummary[] {
  return sortSnapshotsAscending(snapshots).map((snap) => ({
    id: snap.id,
    date: snap.date,
    label: snap.label,
    totals: calculateSnapshotTotals(snap.items),
  }));
}

function daysBetweenIsoDates(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.max(0, (endUtc - startUtc) / 86_400_000);
}

function safePctChange(current: number, base: number): number | null {
  if (!Number.isFinite(base) || base <= 0) return null;
  return (current - base) / base;
}

export function calculateTimelineMetrics(series: readonly SnapshotSummary[]): TimelineMetrics {
  if (series.length === 0) {
    return {
      latest: null,
      previous: null,
      earliest: null,
      ytdBaseline: null,
      momChange: null,
      momChangePct: null,
      periodChange: null,
      periodChangePct: null,
      ytdChange: null,
      ytdChangePct: null,
      monthsElapsed: 0,
      monthlyPace: null,
      cagr: null,
    };
  }

  const earliest = series[0];
  const latest = series[series.length - 1];
  const previous = series.length >= 2 ? series[series.length - 2] : null;

  const latestYear = latest.date.slice(0, 4);
  const priorYearSnaps: SnapshotSummary[] = series.filter(
    (s) => s.date.slice(0, 4) < latestYear,
  );
  const sameYearSnaps: SnapshotSummary[] = series.filter(
    (s) => s.date.slice(0, 4) === latestYear,
  );
  const ytdBaseline =
    priorYearSnaps.length > 0
      ? priorYearSnaps[priorYearSnaps.length - 1]
      : sameYearSnaps.length >= 2
        ? sameYearSnaps[0]
        : null;

  const momChange = previous ? latest.totals.netWorth - previous.totals.netWorth : null;
  const momChangePct = previous
    ? safePctChange(latest.totals.netWorth, previous.totals.netWorth)
    : null;

  const periodChange =
    series.length >= 2 ? latest.totals.netWorth - earliest.totals.netWorth : null;
  const periodChangePct =
    series.length >= 2 ? safePctChange(latest.totals.netWorth, earliest.totals.netWorth) : null;

  const ytdChange = ytdBaseline ? latest.totals.netWorth - ytdBaseline.totals.netWorth : null;
  const ytdChangePct = ytdBaseline
    ? safePctChange(latest.totals.netWorth, ytdBaseline.totals.netWorth)
    : null;

  const days = daysBetweenIsoDates(earliest.date, latest.date);
  const monthsElapsed = days / 30.4375;

  const monthlyPace =
    series.length >= 2 && monthsElapsed > 0 && periodChange !== null
      ? periodChange / monthsElapsed
      : null;

  let cagr: number | null = null;
  if (
    series.length >= 2 &&
    monthsElapsed >= 1 &&
    earliest.totals.netWorth > 0 &&
    latest.totals.netWorth >= 0
  ) {
    const ratio = latest.totals.netWorth / earliest.totals.netWorth;
    const years = monthsElapsed / 12;
    const annualized = Math.pow(ratio, 1 / years) - 1;
    if (Number.isFinite(annualized)) {
      cagr = annualized;
    }
  }

  return {
    latest,
    previous,
    earliest,
    ytdBaseline,
    momChange,
    momChangePct,
    periodChange,
    periodChangePct,
    ytdChange,
    ytdChangePct,
    monthsElapsed,
    monthlyPace,
    cagr,
  };
}

export function normalizeMilestones(targets: readonly number[]): number[] {
  const unique = new Set<number>();
  for (const t of targets) {
    if (isFiniteInBounds(t, 1, BOUNDS.maxValue)) {
      unique.add(Math.round(t));
    }
  }
  return [...unique].sort((a, b) => a - b).slice(0, BOUNDS.maxMilestones);
}

export function calculateMilestones(
  netWorth: number,
  targets: readonly number[],
): MilestoneStatus[] {
  const sorted = normalizeMilestones(targets);
  let nextAssigned = false;

  return sorted.map((target) => {
    const reached = netWorth >= target;
    const rawProgress = target > 0 ? netWorth / target : 0;
    const progress = Math.max(0, Math.min(1, rawProgress));
    const remaining = Math.max(0, target - netWorth);
    const isNext = !reached && !nextAssigned;
    if (isNext) nextAssigned = true;
    return { target, reached, progress, remaining, isNext };
  });
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export function computeDonutArcs(
  assetByCategory: Record<AssetCategory, number>,
  cx = 110,
  cy = 110,
  radius = 82,
): DonutArc[] {
  const entries = ASSET_CATEGORIES.map((category) => ({
    category,
    value: Math.max(0, assetByCategory[category]),
  })).filter((entry) => entry.value > 0);

  const total = entries.reduce((sum, entry) => sum + entry.value, 0);
  if (total <= 0) return [];

  if (entries.length === 1) {
    const only = entries[0];
    const top = polarToCartesian(cx, cy, radius, 0);
    const bottom = polarToCartesian(cx, cy, radius, 180);
    const path = [
      `M ${top.x.toFixed(2)} ${top.y.toFixed(2)}`,
      `A ${radius} ${radius} 0 1 1 ${bottom.x.toFixed(2)} ${bottom.y.toFixed(2)}`,
      `A ${radius} ${radius} 0 1 1 ${top.x.toFixed(2)} ${top.y.toFixed(2)}`,
    ].join(' ');
    return [
      {
        category: only.category,
        value: only.value,
        share: 1,
        color: ASSET_CATEGORY_COLORS[only.category],
        path,
        isFullCircle: true,
      },
    ];
  }

  let currentAngle = 0;
  const gapDeg = 1.2;

  return entries.map((entry) => {
    const share = entry.value / total;
    const sweep = share * 360;
    const startAngle = currentAngle + gapDeg / 2;
    const endAngle = currentAngle + sweep - gapDeg / 2;
    currentAngle += sweep;

    const safeEnd = Math.max(startAngle + 0.1, endAngle);
    const start = polarToCartesian(cx, cy, radius, safeEnd);
    const end = polarToCartesian(cx, cy, radius, startAngle);
    const largeArc = safeEnd - startAngle > 180 ? 1 : 0;
    const path = `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;

    return {
      category: entry.category,
      value: entry.value,
      share,
      color: ASSET_CATEGORY_COLORS[entry.category],
      path,
      isFullCircle: false,
    };
  });
}

function niceStep(range: number, targetTicks: number): number {
  if (range <= 0) return 1;
  const rough = range / Math.max(1, targetTicks);
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / mag;
  if (norm <= 1) return mag;
  if (norm <= 2) return 2 * mag;
  if (norm <= 5) return 5 * mag;
  return 10 * mag;
}

export function computeTrajectoryGeometry(
  series: readonly SnapshotSummary[],
  width = 640,
  height = 260,
): TrajectoryGeometry {
  const plotLeft = 64;
  const plotRight = width - 20;
  const plotTop = 20;
  const plotBottom = height - 38;
  const plotW = Math.max(1, plotRight - plotLeft);
  const plotH = Math.max(1, plotBottom - plotTop);

  let rawMin = 0;
  let rawMax = 1000;
  if (series.length > 0) {
    rawMin = Math.min(0, ...series.map((s) => s.totals.netWorth));
    rawMax = Math.max(
      1,
      ...series.map((s) =>
        Math.max(s.totals.totalAssets, s.totals.totalLiabilities, s.totals.netWorth),
      ),
    );
  }

  const step = niceStep(rawMax - rawMin, 4);
  const yMin = rawMin < 0 ? Math.floor(rawMin / step) * step : 0;
  const yMax = Math.max(yMin + step, Math.ceil(rawMax / step) * step);
  const ySpan = yMax - yMin;

  const toY = (val: number) => plotBottom - ((val - yMin) / ySpan) * plotH;
  const zeroY = toY(0);

  const ticks: Array<{ value: number; y: number }> = [];
  for (let v = yMin; v <= yMax + step * 0.001; v += step) {
    ticks.push({ value: v, y: toY(v) });
  }

  const count = series.length;
  const slotW = count > 0 ? plotW / count : plotW;
  const barWidth = Math.min(22, Math.max(6, slotW * 0.24));
  const gap = Math.min(4, barWidth * 0.25);

  const points: TrajectoryPoint[] = series.map((snap, i) => {
    const x = count === 1 ? plotLeft + plotW / 2 : plotLeft + slotW * i + slotW / 2;
    const assetBarX = x - barWidth - gap / 2;
    const liabilityBarX = x + gap / 2;
    return {
      id: snap.id,
      date: snap.date,
      label: snap.label,
      x,
      assetBarX,
      liabilityBarX,
      barWidth,
      assetsY: toY(snap.totals.totalAssets),
      liabilitiesY: toY(snap.totals.totalLiabilities),
      netWorthY: toY(snap.totals.netWorth),
      totalAssets: snap.totals.totalAssets,
      totalLiabilities: snap.totals.totalLiabilities,
      netWorth: snap.totals.netWorth,
    };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.netWorthY.toFixed(1)}`)
    .join(' ');

  return {
    width,
    height,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
    zeroY,
    yMin,
    yMax,
    ticks,
    points,
    linePath,
  };
}

export function exportDocumentJson(doc: NetWorthDocument): string {
  const clean: NetWorthDocument = {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: doc.exportedAt,
    currency: doc.currency,
    monthlyExpenses: doc.monthlyExpenses,
    milestones: normalizeMilestones(doc.milestones),
    activeSnapshotId: doc.activeSnapshotId,
    snapshots: sortSnapshotsAscending(doc.snapshots).map((snap) => ({
      id: snap.id,
      date: snap.date,
      label: snap.label,
      items: snap.items.map((item) => ({
        id: item.id,
        name: item.name,
        side: item.side,
        category: item.category,
        value: item.value,
        liquidity: item.liquidity,
      })),
    })),
  };
  return JSON.stringify(clean, null, 2);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function importDocumentJson(raw: string): ImportResult {
  if (raw.length > BOUNDS.maxImportChars) {
    return { ok: false, errorCode: 'TOO_LARGE' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, errorCode: 'INVALID_JSON' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, errorCode: 'INVALID_SCHEMA' };
  }

  if (parsed.app !== APP_ID) {
    return { ok: false, errorCode: 'INVALID_SCHEMA' };
  }

  if (parsed.schemaVersion !== SCHEMA_VERSION) {
    return { ok: false, errorCode: 'UNSUPPORTED_VERSION' };
  }

  if (typeof parsed.currency !== 'string' || !isCurrencyCode(parsed.currency)) {
    return { ok: false, errorCode: 'INVALID_CURRENCY' };
  }
  const currency: CurrencyCode = parsed.currency;

  if (!isFiniteInBounds(parsed.monthlyExpenses, 0, BOUNDS.maxValue)) {
    return { ok: false, errorCode: 'INVALID_EXPENSES' };
  }
  const monthlyExpenses = parsed.monthlyExpenses;

  if (
    !Array.isArray(parsed.milestones) ||
    parsed.milestones.length > BOUNDS.maxMilestones
  ) {
    return { ok: false, errorCode: 'INVALID_MILESTONES' };
  }
  const rawMilestones: number[] = [];
  for (const m of parsed.milestones) {
    if (!isFiniteInBounds(m, 1, BOUNDS.maxValue)) {
      return { ok: false, errorCode: 'INVALID_MILESTONES' };
    }
    rawMilestones.push(m);
  }
  const milestones = normalizeMilestones(rawMilestones);

  if (
    !Array.isArray(parsed.snapshots) ||
    parsed.snapshots.length === 0 ||
    parsed.snapshots.length > BOUNDS.maxSnapshots
  ) {
    return { ok: false, errorCode: 'INVALID_SNAPSHOTS' };
  }

  const seenSnapIds = new Set<string>();
  const snapshots: Snapshot[] = [];

  for (const rawSnap of parsed.snapshots) {
    if (!isPlainObject(rawSnap)) {
      return { ok: false, errorCode: 'INVALID_SNAPSHOTS' };
    }
    if (typeof rawSnap.id !== 'string' || !rawSnap.id.trim() || rawSnap.id.length > 64) {
      return { ok: false, errorCode: 'INVALID_SNAPSHOTS' };
    }
    const snapId = rawSnap.id.trim();
    if (seenSnapIds.has(snapId)) {
      return { ok: false, errorCode: 'DUPLICATE_SNAPSHOT_ID' };
    }
    seenSnapIds.add(snapId);

    if (typeof rawSnap.date !== 'string' || !isValidIsoDate(rawSnap.date)) {
      return { ok: false, errorCode: 'INVALID_DATE' };
    }

    const label =
      typeof rawSnap.label === 'string' && rawSnap.label.trim()
        ? rawSnap.label.trim().slice(0, BOUNDS.maxLabelLength)
        : rawSnap.date;

    if (
      !Array.isArray(rawSnap.items) ||
      rawSnap.items.length > BOUNDS.maxItemsPerSnapshot
    ) {
      return { ok: false, errorCode: 'INVALID_ITEM' };
    }

    const seenItemIds = new Set<string>();
    const items: BalanceItem[] = [];

    for (const rawItem of rawSnap.items) {
      if (!isPlainObject(rawItem)) {
        return { ok: false, errorCode: 'INVALID_ITEM' };
      }
      if (typeof rawItem.id !== 'string' || !rawItem.id.trim() || rawItem.id.length > 64) {
        return { ok: false, errorCode: 'INVALID_ITEM' };
      }
      const itemId = rawItem.id.trim();
      if (seenItemIds.has(itemId)) {
        return { ok: false, errorCode: 'DUPLICATE_ITEM_ID' };
      }
      seenItemIds.add(itemId);

      if (typeof rawItem.name !== 'string') {
        return { ok: false, errorCode: 'INVALID_ITEM' };
      }
      const itemName = rawItem.name.trim();
      if (!itemName || itemName.length > BOUNDS.maxNameLength) {
        return { ok: false, errorCode: 'INVALID_ITEM' };
      }

      if (rawItem.side !== 'asset' && rawItem.side !== 'liability') {
        return { ok: false, errorCode: 'INVALID_ITEM' };
      }
      const side: ItemSide = rawItem.side;

      if (typeof rawItem.category !== 'string' || !isValidCategoryForSide(side, rawItem.category)) {
        return { ok: false, errorCode: 'INVALID_ITEM' };
      }
      const category: ItemCategory = rawItem.category;

      if (!isFiniteInBounds(rawItem.value, 0, BOUNDS.maxValue)) {
        return { ok: false, errorCode: 'INVALID_ITEM' };
      }

      if (typeof rawItem.liquidity !== 'string' || !LIQUIDITY_SET.has(rawItem.liquidity)) {
        return { ok: false, errorCode: 'INVALID_ITEM' };
      }
      const liquidity = rawItem.liquidity as Liquidity;

      items.push({
        id: itemId,
        name: itemName,
        side,
        category,
        value: rawItem.value,
        liquidity,
      });
    }

    snapshots.push({
      id: snapId,
      date: rawSnap.date,
      label,
      items,
    });
  }

  const activeId =
    typeof parsed.activeSnapshotId === 'string' ? parsed.activeSnapshotId.trim() : '';
  if (!seenSnapIds.has(activeId)) {
    return { ok: false, errorCode: 'INVALID_ACTIVE_SNAPSHOT' };
  }

  const exportedAt =
    typeof parsed.exportedAt === 'string' && parsed.exportedAt.length <= 40
      ? parsed.exportedAt
      : new Date().toISOString().slice(0, 10);

  return {
    ok: true,
    doc: {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      exportedAt,
      currency,
      monthlyExpenses,
      milestones,
      activeSnapshotId: activeId,
      snapshots: sortSnapshotsAscending(snapshots),
    },
  };
}

export function csvCell(value: string | number): string {
  const str = String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildCsvLedger(
  snapshots: readonly Snapshot[],
  currency: CurrencyCode,
): string {
  const header = [
    'snapshot_date',
    'snapshot_label',
    'item_id',
    'side',
    'category',
    'name',
    'liquidity',
    'value',
    'currency',
  ].join(',');

  const lines: string[] = [header];
  for (const snap of sortSnapshotsAscending(snapshots)) {
    for (const item of snap.items) {
      lines.push(
        [
          csvCell(snap.date),
          csvCell(snap.label),
          csvCell(item.id),
          csvCell(item.side),
          csvCell(item.category),
          csvCell(item.name),
          csvCell(item.liquidity),
          csvCell(item.value),
          csvCell(currency),
        ].join(','),
      );
    }
  }
  return lines.join('\n');
}

function buildSampleSnapshot(
  id: string,
  date: string,
  label: string,
  v: {
    hysa: number;
    checking: number;
    k401: number;
    ira: number;
    brokerage: number;
    home: number;
    car: number;
    crypto: number;
    mortgage: number;
    autoLoan: number;
    studentLoans: number;
    creditCards: number;
  },
): Snapshot {
  return {
    id,
    date,
    label,
    items: [
      { id: `${id}-hysa`, name: 'High-Yield Savings', side: 'asset', category: 'cash', value: v.hysa, liquidity: 'liquid' },
      { id: `${id}-chk`, name: 'Checking Buffer', side: 'asset', category: 'cash', value: v.checking, liquidity: 'liquid' },
      { id: `${id}-401k`, name: '401(k) Plan', side: 'asset', category: 'retirement', value: v.k401, liquidity: 'illiquid' },
      { id: `${id}-ira`, name: 'Roth IRA', side: 'asset', category: 'retirement', value: v.ira, liquidity: 'semi-liquid' },
      { id: `${id}-etf`, name: 'Index ETF Portfolio', side: 'asset', category: 'brokerage', value: v.brokerage, liquidity: 'liquid' },
      { id: `${id}-home`, name: 'Primary Residence', side: 'asset', category: 'real-estate', value: v.home, liquidity: 'illiquid' },
      { id: `${id}-car`, name: 'Everyday Vehicle', side: 'asset', category: 'vehicles', value: v.car, liquidity: 'illiquid' },
      { id: `${id}-btc`, name: 'Digital Assets', side: 'asset', category: 'crypto', value: v.crypto, liquidity: 'semi-liquid' },
      { id: `${id}-mtg`, name: 'Primary Mortgage', side: 'liability', category: 'mortgage', value: v.mortgage, liquidity: 'illiquid' },
      { id: `${id}-auto`, name: 'Auto Loan', side: 'liability', category: 'auto-loan', value: v.autoLoan, liquidity: 'semi-liquid' },
      { id: `${id}-edu`, name: 'Student Loans', side: 'liability', category: 'student-loans', value: v.studentLoans, liquidity: 'illiquid' },
      { id: `${id}-cc`, name: 'Credit Cards', side: 'liability', category: 'credit-cards', value: v.creditCards, liquidity: 'liquid' },
    ],
  };
}

export function createSampleDocument(): NetWorthDocument {
  const snapshots: Snapshot[] = [
    buildSampleSnapshot('snap-2026-07', '2026-07-01', 'Jul 2026', {
      hysa: 22_500,
      checking: 5_200,
      k401: 80_500,
      ira: 20_800,
      brokerage: 40_200,
      home: 334_000,
      car: 20_600,
      crypto: 12_700,
      mortgage: 253_800,
      autoLoan: 12_600,
      studentLoans: 16_500,
      creditCards: 3_600,
    }),
    buildSampleSnapshot('snap-2026-08', '2026-08-01', 'Aug 2026', {
      hysa: 23_800,
      checking: 5_500,
      k401: 83_200,
      ira: 21_500,
      brokerage: 42_100,
      home: 335_200,
      car: 20_300,
      crypto: 13_400,
      mortgage: 252_600,
      autoLoan: 12_000,
      studentLoans: 16_000,
      creditCards: 3_600,
    }),
    buildSampleSnapshot('snap-2026-09', '2026-09-01', 'Sep 2026', {
      hysa: 24_900,
      checking: 5_600,
      k401: 82_900,
      ira: 21_100,
      brokerage: 41_400,
      home: 336_000,
      car: 20_000,
      crypto: 10_700,
      mortgage: 251_500,
      autoLoan: 11_400,
      studentLoans: 15_500,
      creditCards: 3_100,
    }),
    buildSampleSnapshot('snap-2026-10', '2026-10-01', 'Oct 2026', {
      hysa: 26_100,
      checking: 5_900,
      k401: 86_400,
      ira: 22_300,
      brokerage: 43_600,
      home: 337_200,
      car: 19_700,
      crypto: 7_000,
      mortgage: 250_300,
      autoLoan: 10_700,
      studentLoans: 15_000,
      creditCards: 2_900,
    }),
    buildSampleSnapshot('snap-2026-11', '2026-11-01', 'Nov 2026', {
      hysa: 27_200,
      checking: 6_200,
      k401: 89_500,
      ira: 23_300,
      brokerage: 46_000,
      home: 338_500,
      car: 19_300,
      crypto: 7_400,
      mortgage: 249_100,
      autoLoan: 10_100,
      studentLoans: 14_500,
      creditCards: 2_700,
    }),
    buildSampleSnapshot('snap-2026-12', '2026-12-01', 'Dec 2026', {
      hysa: 28_500,
      checking: 6_500,
      k401: 92_000,
      ira: 24_000,
      brokerage: 48_000,
      home: 340_000,
      car: 19_000,
      crypto: 8_000,
      mortgage: 248_000,
      autoLoan: 9_500,
      studentLoans: 14_000,
      creditCards: 2_500,
    }),
  ];

  return {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: '2026-12-01',
    currency: 'USD',
    monthlyExpenses: 4_150,
    milestones: [...DEFAULT_MILESTONES],
    activeSnapshotId: 'snap-2026-12',
    snapshots,
  };
}
