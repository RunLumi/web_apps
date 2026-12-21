export const MAX_SUBSCRIPTIONS = 40;
export const MAX_NAME_LENGTH = 80;
export const MAX_COST = 1_000_000_000;
export const MAX_HOURLY_WAGE = 10_000_000;
export const MIN_RETURN_PCT = 0;
export const MAX_RETURN_PCT = 12;
export const DEFAULT_RETURN_PCT = 7;
export const MAX_IMPORT_BYTES = 100_000;
export const EXPORT_SCHEMA_APP = 'subscription-audit-calculator';
export const EXPORT_SCHEMA_VERSION = 1;

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'VND', 'JPY'] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const CURRENCY_DECIMALS: Record<CurrencyCode, number> = {
  USD: 2,
  EUR: 2,
  GBP: 2,
  CAD: 2,
  AUD: 2,
  VND: 0,
  JPY: 0,
};

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  CAD: 'CA$',
  AUD: 'A$',
  VND: '₫',
  JPY: '¥',
};

export const BILLING_CYCLES = [
  'weekly',
  'monthly',
  'quarterly',
  'semi_annual',
  'annual',
  'biennial',
] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];

export const CYCLE_PER_YEAR: Record<BillingCycle, number> = {
  weekly: 52,
  monthly: 12,
  quarterly: 4,
  semi_annual: 2,
  annual: 1,
  biennial: 0.5,
};

export const CATEGORIES = [
  'streaming',
  'saas',
  'cloud_ai',
  'music',
  'fitness',
  'news',
  'utilities',
  'other',
] as const;
export type SubscriptionCategory = (typeof CATEGORIES)[number];

export const CATEGORY_COLORS: Record<SubscriptionCategory, string> = {
  streaming: '#e11d48',
  saas: '#2563eb',
  cloud_ai: '#7c3aed',
  music: '#0891b2',
  fitness: '#16a34a',
  news: '#d97706',
  utilities: '#475569',
  other: '#9333ea',
};

export const USAGE_STATUSES = ['essential', 'weekly', 'rarely', 'forgot'] as const;
export type UsageStatus = (typeof USAGE_STATUSES)[number];

export const STATUS_COLORS: Record<UsageStatus, string> = {
  essential: '#16a34a',
  weekly: '#2563eb',
  rarely: '#d97706',
  forgot: '#dc2626',
};

export const PRESET_KEYS = ['personal', 'indie_dev', 'family'] as const;
export type PresetKey = (typeof PRESET_KEYS)[number];

export type FilterMode = 'all' | 'active' | 'leaks' | 'paused';
export type SortMode = 'annual_desc' | 'annual_asc' | 'name_asc' | 'renewal_asc';

export type SubscriptionItem = {
  id: string;
  name: string;
  cost: number;
  cycle: BillingCycle;
  category: SubscriptionCategory;
  status: UsageStatus;
  renewalDay: number | null;
  active: boolean;
};

export type AuditSettings = {
  currency: CurrencyCode;
  hourlyWage: number | null;
  annualReturnPct: number;
  simulateCutLeaks: boolean;
};

export type PeriodTotals = {
  daily: number;
  weekly: number;
  monthly: number;
  annual: number;
  fiveYear: number;
};

export type CategoryRow = {
  category: SubscriptionCategory;
  count: number;
  baselineAnnual: number;
  effectiveAnnual: number;
  effectiveMonthly: number;
  leakAnnual: number;
  share: number;
  color: string;
};

export type StatusRow = {
  status: UsageStatus;
  count: number;
  annual: number;
  monthly: number;
  share: number;
  color: string;
};

export type NormalizedItem = {
  item: SubscriptionItem;
  annual: number;
  monthly: number;
  weekly: number;
  daily: number;
  fiveYear: number;
  isLeak: boolean;
  effectiveAnnual: number;
};

export type CompoundMilestone = {
  years: number;
  contributions: number;
  interestEarned: number;
  futureValue: number;
};

export type CompoundYearPoint = {
  year: number;
  contributions: number;
  interestEarned: number;
  futureValue: number;
};

export type WorkHoursSummary = {
  baselineMonthly: number;
  baselineAnnual: number;
  effectiveMonthly: number;
  effectiveAnnual: number;
  leakMonthly: number;
  leakAnnual: number;
};

export type AuditResult = {
  normalizedItems: NormalizedItem[];
  activeCount: number;
  pausedCount: number;
  leakCount: number;
  pausedAnnual: number;
  baseline: PeriodTotals;
  keep: PeriodTotals;
  leak: PeriodTotals;
  effective: PeriodTotals;
  leakShare: number;
  keepShare: number;
  categoryBreakdown: CategoryRow[];
  statusBreakdown: StatusRow[];
  workHours: WorkHoursSummary | null;
  milestones: CompoundMilestone[];
  yearlyGrowth: CompoundYearPoint[];
};

export type ValidationErrorCode =
  | 'nameRequired'
  | 'nameTooLong'
  | 'invalidCost'
  | 'costOutOfRange'
  | 'invalidCycle'
  | 'invalidCategory'
  | 'invalidStatus'
  | 'invalidRenewalDay'
  | 'maxSubscriptionsReached'
  | 'invalidCurrency'
  | 'invalidWage'
  | 'invalidReturnPct'
  | 'importTooLarge'
  | 'importInvalidJson'
  | 'importInvalidSchema'
  | 'importInvalidItem';

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ValidationErrorCode };

export const DEFAULT_SETTINGS: AuditSettings = {
  currency: 'USD',
  hourlyWage: 30,
  annualReturnPct: DEFAULT_RETURN_PCT,
  simulateCutLeaks: false,
};

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && (CURRENCIES as readonly string[]).includes(value);
}

export function isBillingCycle(value: unknown): value is BillingCycle {
  return typeof value === 'string' && (BILLING_CYCLES as readonly string[]).includes(value);
}

export function isCategory(value: unknown): value is SubscriptionCategory {
  return typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);
}

export function isUsageStatus(value: unknown): value is UsageStatus {
  return typeof value === 'string' && (USAGE_STATUSES as readonly string[]).includes(value);
}

export function isLeakStatus(status: UsageStatus): boolean {
  return status === 'rarely' || status === 'forgot';
}

export function normalizeToAnnual(cost: number, cycle: BillingCycle): number {
  if (!Number.isFinite(cost) || cost < 0) return 0;
  return cost * CYCLE_PER_YEAR[cycle];
}

export function makePeriodTotals(annual: number): PeriodTotals {
  const safeAnnual = Number.isFinite(annual) && annual > 0 ? annual : 0;
  return {
    daily: safeAnnual / 365,
    weekly: safeAnnual / 52,
    monthly: safeAnnual / 12,
    annual: safeAnnual,
    fiveYear: safeAnnual * 5,
  };
}

export function computeFutureValueMonthly(
  monthlyContribution: number,
  annualReturnPct: number,
  years: number,
): CompoundMilestone {
  const safeMonthly =
    Number.isFinite(monthlyContribution) && monthlyContribution > 0 ? monthlyContribution : 0;
  const safeYears = Number.isFinite(years) && years > 0 ? Math.round(years) : 0;
  const safeRate =
    Number.isFinite(annualReturnPct) && annualReturnPct >= 0
      ? Math.min(annualReturnPct, MAX_RETURN_PCT)
      : 0;
  const months = safeYears * 12;
  const contributions = safeMonthly * months;

  if (safeMonthly === 0 || months === 0) {
    return { years: safeYears, contributions: 0, interestEarned: 0, futureValue: 0 };
  }

  const monthlyRate = safeRate / 100 / 12;
  if (monthlyRate === 0) {
    return {
      years: safeYears,
      contributions,
      interestEarned: 0,
      futureValue: contributions,
    };
  }

  const futureValue = safeMonthly * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate);
  const interestEarned = Math.max(0, futureValue - contributions);
  return { years: safeYears, contributions, interestEarned, futureValue };
}

export function getPresetItems(preset: PresetKey): SubscriptionItem[] {
  switch (preset) {
    case 'personal':
      return [
        {
          id: 'p-1',
          name: 'StreamMax HD',
          cost: 15.49,
          cycle: 'monthly',
          category: 'streaming',
          status: 'weekly',
          renewalDay: 12,
          active: true,
        },
        {
          id: 'p-2',
          name: 'CloudVault 2TB',
          cost: 9.99,
          cycle: 'monthly',
          category: 'cloud_ai',
          status: 'essential',
          renewalDay: 3,
          active: true,
        },
        {
          id: 'p-3',
          name: 'SoundFlow Music',
          cost: 11.99,
          cycle: 'monthly',
          category: 'music',
          status: 'essential',
          renewalDay: 18,
          active: true,
        },
        {
          id: 'p-4',
          name: 'IronPeak Gym',
          cost: 45,
          cycle: 'monthly',
          category: 'fitness',
          status: 'rarely',
          renewalDay: 1,
          active: true,
        },
        {
          id: 'p-5',
          name: 'Morning Wire News',
          cost: 120,
          cycle: 'annual',
          category: 'news',
          status: 'forgot',
          renewalDay: 25,
          active: true,
        },
        {
          id: 'p-6',
          name: 'KeyShield Pass',
          cost: 36,
          cycle: 'annual',
          category: 'saas',
          status: 'essential',
          renewalDay: 15,
          active: true,
        },
        {
          id: 'p-7',
          name: 'FreshBox Snack',
          cost: 9.5,
          cycle: 'weekly',
          category: 'other',
          status: 'rarely',
          renewalDay: 5,
          active: true,
        },
        {
          id: 'p-8',
          name: 'PhoneCare Plan',
          cost: 14,
          cycle: 'monthly',
          category: 'utilities',
          status: 'weekly',
          renewalDay: 22,
          active: true,
        },
      ];
    case 'indie_dev':
      return [
        {
          id: 'd-1',
          name: 'AI Code Copilot',
          cost: 20,
          cycle: 'monthly',
          category: 'cloud_ai',
          status: 'essential',
          renewalDay: 4,
          active: true,
        },
        {
          id: 'd-2',
          name: 'Cloud VPS Cluster',
          cost: 48,
          cycle: 'monthly',
          category: 'cloud_ai',
          status: 'essential',
          renewalDay: 1,
          active: true,
        },
        {
          id: 'd-3',
          name: 'Design Pro Suite',
          cost: 180,
          cycle: 'annual',
          category: 'saas',
          status: 'weekly',
          renewalDay: 14,
          active: true,
        },
        {
          id: 'd-4',
          name: 'Error Tracking Plus',
          cost: 29,
          cycle: 'monthly',
          category: 'saas',
          status: 'rarely',
          renewalDay: 9,
          active: true,
        },
        {
          id: 'd-5',
          name: 'Domain Portfolio',
          cost: 140,
          cycle: 'annual',
          category: 'utilities',
          status: 'essential',
          renewalDay: 27,
          active: true,
        },
        {
          id: 'd-6',
          name: 'Stock Photo Pack',
          cost: 39,
          cycle: 'quarterly',
          category: 'saas',
          status: 'forgot',
          renewalDay: 11,
          active: true,
        },
        {
          id: 'd-7',
          name: 'Legacy CI Runner',
          cost: 19,
          cycle: 'monthly',
          category: 'cloud_ai',
          status: 'forgot',
          renewalDay: 19,
          active: true,
        },
        {
          id: 'd-8',
          name: 'Tech Digest Sub',
          cost: 60,
          cycle: 'semi_annual',
          category: 'news',
          status: 'weekly',
          renewalDay: 21,
          active: true,
        },
      ];
    case 'family':
      return [
        {
          id: 'f-1',
          name: 'Home Fiber 1Gbps',
          cost: 79,
          cycle: 'monthly',
          category: 'utilities',
          status: 'essential',
          renewalDay: 2,
          active: true,
        },
        {
          id: 'f-2',
          name: 'Family Music Plan',
          cost: 16.99,
          cycle: 'monthly',
          category: 'music',
          status: 'essential',
          renewalDay: 10,
          active: true,
        },
        {
          id: 'f-3',
          name: 'Cinema Stream Trio',
          cost: 29.99,
          cycle: 'monthly',
          category: 'streaming',
          status: 'weekly',
          renewalDay: 16,
          active: true,
        },
        {
          id: 'f-4',
          name: 'Family Photos 5TB',
          cost: 119.88,
          cycle: 'annual',
          category: 'cloud_ai',
          status: 'essential',
          renewalDay: 7,
          active: true,
        },
        {
          id: 'f-5',
          name: 'Smart Doorbell Cloud',
          cost: 100,
          cycle: 'annual',
          category: 'utilities',
          status: 'weekly',
          renewalDay: 20,
          active: true,
        },
        {
          id: 'f-6',
          name: 'Sports Add-on Pass',
          cost: 24.99,
          cycle: 'monthly',
          category: 'streaming',
          status: 'rarely',
          renewalDay: 23,
          active: true,
        },
        {
          id: 'f-7',
          name: 'Kids Activity App',
          cost: 7.99,
          cycle: 'monthly',
          category: 'other',
          status: 'forgot',
          renewalDay: 13,
          active: true,
        },
        {
          id: 'f-8',
          name: 'Home Fitness Studio',
          cost: 39,
          cycle: 'monthly',
          category: 'fitness',
          status: 'rarely',
          renewalDay: 28,
          active: true,
        },
      ];
  }
}

export function validateSubscriptionDraft(
  raw: {
    name: string;
    cost: number;
    cycle: unknown;
    category: unknown;
    status: unknown;
    renewalDay: number | null;
    active: boolean;
  },
  existingCount: number,
  isEditing: boolean,
  id: string,
): ValidationResult<SubscriptionItem> {
  if (!isEditing && existingCount >= MAX_SUBSCRIPTIONS) {
    return { ok: false, error: 'maxSubscriptionsReached' };
  }
  const name = raw.name.trim();
  if (!name) return { ok: false, error: 'nameRequired' };
  if (name.length > MAX_NAME_LENGTH) return { ok: false, error: 'nameTooLong' };
  if (!Number.isFinite(raw.cost)) return { ok: false, error: 'invalidCost' };
  if (raw.cost < 0 || raw.cost > MAX_COST) return { ok: false, error: 'costOutOfRange' };
  if (!isBillingCycle(raw.cycle)) return { ok: false, error: 'invalidCycle' };
  if (!isCategory(raw.category)) return { ok: false, error: 'invalidCategory' };
  if (!isUsageStatus(raw.status)) return { ok: false, error: 'invalidStatus' };

  let renewalDay: number | null = null;
  if (raw.renewalDay !== null) {
    if (
      !Number.isFinite(raw.renewalDay) ||
      !Number.isInteger(raw.renewalDay) ||
      raw.renewalDay < 1 ||
      raw.renewalDay > 31
    ) {
      return { ok: false, error: 'invalidRenewalDay' };
    }
    renewalDay = raw.renewalDay;
  }

  return {
    ok: true,
    data: {
      id: id.trim() || `sub-${Date.now()}`,
      name,
      cost: Math.round(raw.cost * 100) / 100,
      cycle: raw.cycle,
      category: raw.category,
      status: raw.status,
      renewalDay,
      active: Boolean(raw.active),
    },
  };
}

export function validateAuditSettings(raw: AuditSettings): ValidationResult<AuditSettings> {
  if (!isCurrencyCode(raw.currency)) return { ok: false, error: 'invalidCurrency' };
  if (raw.hourlyWage !== null) {
    if (!Number.isFinite(raw.hourlyWage) || raw.hourlyWage < 0 || raw.hourlyWage > MAX_HOURLY_WAGE) {
      return { ok: false, error: 'invalidWage' };
    }
  }
  if (
    !Number.isFinite(raw.annualReturnPct) ||
    raw.annualReturnPct < MIN_RETURN_PCT ||
    raw.annualReturnPct > MAX_RETURN_PCT
  ) {
    return { ok: false, error: 'invalidReturnPct' };
  }
  return {
    ok: true,
    data: {
      currency: raw.currency,
      hourlyWage: raw.hourlyWage === null ? null : raw.hourlyWage,
      annualReturnPct: raw.annualReturnPct,
      simulateCutLeaks: Boolean(raw.simulateCutLeaks),
    },
  };
}

export function calculateAudit(
  items: readonly SubscriptionItem[],
  settings: AuditSettings,
): AuditResult {
  const safeReturnPct = Number.isFinite(settings.annualReturnPct)
    ? Math.min(Math.max(settings.annualReturnPct, MIN_RETURN_PCT), MAX_RETURN_PCT)
    : DEFAULT_RETURN_PCT;

  let activeCount = 0;
  let pausedCount = 0;
  let leakCount = 0;
  let pausedAnnual = 0;
  let baselineAnnual = 0;
  let keepAnnual = 0;
  let leakAnnual = 0;

  const categoryMap = new Map<
    SubscriptionCategory,
    { count: number; baselineAnnual: number; effectiveAnnual: number; leakAnnual: number }
  >();
  for (const cat of CATEGORIES) {
    categoryMap.set(cat, { count: 0, baselineAnnual: 0, effectiveAnnual: 0, leakAnnual: 0 });
  }

  const statusMap = new Map<UsageStatus, { count: number; annual: number }>();
  for (const st of USAGE_STATUSES) {
    statusMap.set(st, { count: 0, annual: 0 });
  }

  const normalizedItems: NormalizedItem[] = items.map((item) => {
    const annual = normalizeToAnnual(item.cost, item.cycle);
    const isLeak = isLeakStatus(item.status);
    let effectiveAnnual = 0;

    if (item.active) {
      activeCount += 1;
      baselineAnnual += annual;
      if (isLeak) {
        leakCount += 1;
        leakAnnual += annual;
        effectiveAnnual = settings.simulateCutLeaks ? 0 : annual;
      } else {
        keepAnnual += annual;
        effectiveAnnual = annual;
      }

      const catAcc = categoryMap.get(item.category)!;
      catAcc.count += 1;
      catAcc.baselineAnnual += annual;
      catAcc.effectiveAnnual += effectiveAnnual;
      if (isLeak) catAcc.leakAnnual += annual;

      const statusAcc = statusMap.get(item.status)!;
      statusAcc.count += 1;
      statusAcc.annual += annual;
    } else {
      pausedCount += 1;
      pausedAnnual += annual;
    }

    return {
      item,
      annual,
      monthly: annual / 12,
      weekly: annual / 52,
      daily: annual / 365,
      fiveYear: annual * 5,
      isLeak,
      effectiveAnnual,
    };
  });

  const effectiveAnnualTotal = settings.simulateCutLeaks ? keepAnnual : baselineAnnual;
  const baseline = makePeriodTotals(baselineAnnual);
  const keep = makePeriodTotals(keepAnnual);
  const leak = makePeriodTotals(leakAnnual);
  const effective = makePeriodTotals(effectiveAnnualTotal);

  const leakShare = baselineAnnual > 0 ? leakAnnual / baselineAnnual : 0;
  const keepShare = baselineAnnual > 0 ? keepAnnual / baselineAnnual : 0;

  const categoryBreakdown: CategoryRow[] = CATEGORIES.map((category) => {
    const acc = categoryMap.get(category)!;
    const shareBase = settings.simulateCutLeaks ? effectiveAnnualTotal : baselineAnnual;
    return {
      category,
      count: acc.count,
      baselineAnnual: acc.baselineAnnual,
      effectiveAnnual: acc.effectiveAnnual,
      effectiveMonthly: acc.effectiveAnnual / 12,
      leakAnnual: acc.leakAnnual,
      share: shareBase > 0 ? acc.effectiveAnnual / shareBase : 0,
      color: CATEGORY_COLORS[category],
    };
  })
    .filter((row) => row.count > 0 && (row.baselineAnnual > 0 || row.effectiveAnnual > 0))
    .sort((a, b) => b.effectiveAnnual - a.effectiveAnnual || b.baselineAnnual - a.baselineAnnual);

  const statusBreakdown: StatusRow[] = USAGE_STATUSES.map((status) => {
    const acc = statusMap.get(status)!;
    return {
      status,
      count: acc.count,
      annual: acc.annual,
      monthly: acc.annual / 12,
      share: baselineAnnual > 0 ? acc.annual / baselineAnnual : 0,
      color: STATUS_COLORS[status],
    };
  });

  let workHours: WorkHoursSummary | null = null;
  if (settings.hourlyWage !== null && Number.isFinite(settings.hourlyWage) && settings.hourlyWage > 0) {
    const wage = settings.hourlyWage;
    workHours = {
      baselineMonthly: baseline.monthly / wage,
      baselineAnnual: baseline.annual / wage,
      effectiveMonthly: effective.monthly / wage,
      effectiveAnnual: effective.annual / wage,
      leakMonthly: leak.monthly / wage,
      leakAnnual: leak.annual / wage,
    };
  }

  const milestones: CompoundMilestone[] = [10, 20, 30].map((years) =>
    computeFutureValueMonthly(leak.monthly, safeReturnPct, years),
  );

  const yearlyGrowth: CompoundYearPoint[] = Array.from({ length: 11 }, (_, year) => ({
    year,
    ...computeFutureValueMonthly(leak.monthly, safeReturnPct, year),
  }));

  return {
    normalizedItems,
    activeCount,
    pausedCount,
    leakCount,
    pausedAnnual,
    baseline,
    keep,
    leak,
    effective,
    leakShare,
    keepShare,
    categoryBreakdown,
    statusBreakdown,
    workHours,
    milestones,
    yearlyGrowth,
  };
}

export function filterAndSortItems(
  items: readonly NormalizedItem[],
  filter: FilterMode,
  sort: SortMode,
): NormalizedItem[] {
  const filtered = items.filter((entry) => {
    if (filter === 'active') return entry.item.active;
    if (filter === 'leaks') return entry.item.active && entry.isLeak;
    if (filter === 'paused') return !entry.item.active;
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (sort) {
      case 'annual_asc':
        return a.annual - b.annual || a.item.name.localeCompare(b.item.name);
      case 'name_asc':
        return a.item.name.localeCompare(b.item.name);
      case 'renewal_asc': {
        const da = a.item.renewalDay ?? 99;
        const db = b.item.renewalDay ?? 99;
        return da - db || b.annual - a.annual;
      }
      case 'annual_desc':
      default:
        return b.annual - a.annual || a.item.name.localeCompare(b.item.name);
    }
  });
}

export function exportAuditJson(
  items: readonly SubscriptionItem[],
  settings: AuditSettings,
): string {
  return JSON.stringify(
    {
      app: EXPORT_SCHEMA_APP,
      version: EXPORT_SCHEMA_VERSION,
      settings: {
        currency: settings.currency,
        hourlyWage: settings.hourlyWage,
        annualReturnPct: settings.annualReturnPct,
        simulateCutLeaks: settings.simulateCutLeaks,
      },
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        cost: item.cost,
        cycle: item.cycle,
        category: item.category,
        status: item.status,
        renewalDay: item.renewalDay,
        active: item.active,
      })),
    },
    null,
    2,
  );
}

export function parseAuditImportJson(
  rawJson: string,
): ValidationResult<{ items: SubscriptionItem[]; settings: AuditSettings }> {
  if (rawJson.length > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'importTooLarge' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'importInvalidJson' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'importInvalidSchema' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.app !== EXPORT_SCHEMA_APP || obj.version !== EXPORT_SCHEMA_VERSION) {
    return { ok: false, error: 'importInvalidSchema' };
  }
  if (!Array.isArray(obj.items) || obj.items.length > MAX_SUBSCRIPTIONS) {
    return { ok: false, error: 'importInvalidSchema' };
  }

  const rawSettings = obj.settings;
  if (!rawSettings || typeof rawSettings !== 'object' || Array.isArray(rawSettings)) {
    return { ok: false, error: 'importInvalidSchema' };
  }
  const s = rawSettings as Record<string, unknown>;
  const settingsCheck = validateAuditSettings({
    currency: s.currency as CurrencyCode,
    hourlyWage: s.hourlyWage === null || s.hourlyWage === undefined ? null : Number(s.hourlyWage),
    annualReturnPct: Number(s.annualReturnPct),
    simulateCutLeaks: Boolean(s.simulateCutLeaks),
  });
  if (!settingsCheck.ok) {
    return { ok: false, error: 'importInvalidSchema' };
  }

  const items: SubscriptionItem[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < obj.items.length; i += 1) {
    const entry = obj.items[i];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return { ok: false, error: 'importInvalidItem' };
    }
    const e = entry as Record<string, unknown>;
    if (typeof e.name !== 'string') {
      return { ok: false, error: 'importInvalidItem' };
    }
    if (typeof e.cost !== 'number') {
      return { ok: false, error: 'importInvalidItem' };
    }
    if (typeof e.active !== 'boolean') {
      return { ok: false, error: 'importInvalidItem' };
    }
    const renewalRaw =
      e.renewalDay === null || e.renewalDay === undefined ? null : e.renewalDay;
    if (renewalRaw !== null && typeof renewalRaw !== 'number') {
      return { ok: false, error: 'importInvalidItem' };
    }

    let id =
      typeof e.id === 'string' && e.id.trim().length > 0 && e.id.trim().length <= 40
        ? e.id.trim()
        : `imp-${i + 1}`;
    if (seenIds.has(id)) id = `imp-${i + 1}`;
    seenIds.add(id);

    const validated = validateSubscriptionDraft(
      {
        name: e.name,
        cost: e.cost,
        cycle: e.cycle,
        category: e.category,
        status: e.status,
        renewalDay: renewalRaw as number | null,
        active: e.active,
      },
      items.length,
      false,
      id,
    );
    if (!validated.ok) {
      return { ok: false, error: 'importInvalidItem' };
    }
    items.push(validated.data);
  }

  return { ok: true, data: { items, settings: settingsCheck.data } };
}

/**
 * Escapes a CSV cell safely and mitigates spreadsheet formula injection
 * by prefixing values starting with =, +, -, @, tab, or CR with a single quote.
 */
export function csvEscape(value: string | number): string {
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) {
    text = "'" + text;
  }
  if (/[",\r\n]/.test(text)) {
    return '"' + text.replaceAll('"', '""') + '"';
  }
  return text;
}

export type CsvLabels = {
  name: string;
  cost: string;
  currency: string;
  cycle: string;
  category: string;
  status: string;
  renewalDay: string;
  active: string;
  monthly: string;
  annual: string;
  fiveYear: string;
  activeYes: string;
  activeNo: string;
  cycles: Record<BillingCycle, string>;
  categories: Record<SubscriptionCategory, string>;
  statuses: Record<UsageStatus, string>;
};

export function buildAuditCsv(
  items: readonly SubscriptionItem[],
  currency: CurrencyCode,
  labels: CsvLabels,
): string {
  const decimals = CURRENCY_DECIMALS[currency];
  const header = [
    labels.name,
    labels.cost,
    labels.currency,
    labels.cycle,
    labels.category,
    labels.status,
    labels.renewalDay,
    labels.active,
    labels.monthly,
    labels.annual,
    labels.fiveYear,
  ]
    .map(csvEscape)
    .join(',');

  const rows = items.map((item) => {
    const annual = normalizeToAnnual(item.cost, item.cycle);
    const monthly = annual / 12;
    const fiveYear = annual * 5;
    return [
      item.name,
      item.cost.toFixed(decimals),
      currency,
      labels.cycles[item.cycle],
      labels.categories[item.category],
      labels.statuses[item.status],
      item.renewalDay === null ? '' : String(item.renewalDay),
      item.active ? labels.activeYes : labels.activeNo,
      monthly.toFixed(decimals),
      annual.toFixed(decimals),
      fiveYear.toFixed(decimals),
    ]
      .map(csvEscape)
      .join(',');
  });

  return [header, ...rows].join('\n');
}

export type ActionListLabels = {
  title: string;
  noLeaks: string;
  totalSavingsLabel: string;
  annualSuffix: string;
  monthlySuffix: string;
  growthLine: string;
  reviewHeading: string;
  cancelHeading: string;
  renewalPrefix: string;
  formatMoney: (value: number) => string;
  years10Value: string;
};

export function buildActionListText(
  result: AuditResult,
  labels: ActionListLabels,
): string {
  const leaks = result.normalizedItems
    .filter((entry) => entry.item.active && entry.isLeak)
    .sort((a, b) => b.annual - a.annual);

  if (leaks.length === 0) {
    return `${labels.title}\n${labels.noLeaks}`;
  }

  const cancelItems = leaks.filter((e) => e.item.status === 'forgot');
  const reviewItems = leaks.filter((e) => e.item.status === 'rarely');
  const lines: string[] = [labels.title, ''];

  if (cancelItems.length > 0) {
    lines.push(labels.cancelHeading);
    for (const entry of cancelItems) {
      const renewal =
        entry.item.renewalDay !== null ? ` (${labels.renewalPrefix} ${entry.item.renewalDay})` : '';
      lines.push(
        `- ${entry.item.name}: ${labels.formatMoney(entry.monthly)}${labels.monthlySuffix} / ${labels.formatMoney(entry.annual)}${labels.annualSuffix}${renewal}`,
      );
    }
    lines.push('');
  }

  if (reviewItems.length > 0) {
    lines.push(labels.reviewHeading);
    for (const entry of reviewItems) {
      const renewal =
        entry.item.renewalDay !== null ? ` (${labels.renewalPrefix} ${entry.item.renewalDay})` : '';
      lines.push(
        `- ${entry.item.name}: ${labels.formatMoney(entry.monthly)}${labels.monthlySuffix} / ${labels.formatMoney(entry.annual)}${labels.annualSuffix}${renewal}`,
      );
    }
    lines.push('');
  }

  lines.push(
    `${labels.totalSavingsLabel}: ${labels.formatMoney(result.leak.monthly)}${labels.monthlySuffix} | ${labels.formatMoney(result.leak.annual)}${labels.annualSuffix}`,
  );
  lines.push(`${labels.growthLine}: ${labels.years10Value}`);
  return lines.join('\n');
}
