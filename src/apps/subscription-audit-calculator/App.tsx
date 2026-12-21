import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconClock,
  IconEdit,
  IconInfoCircle,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconRestore,
  IconScissors,
  IconSparkles,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BILLING_CYCLES,
  CATEGORIES,
  CATEGORY_COLORS,
  CURRENCIES,
  CURRENCY_DECIMALS,
  CURRENCY_SYMBOLS,
  DEFAULT_RETURN_PCT,
  DEFAULT_SETTINGS,
  MAX_RETURN_PCT,
  MAX_SUBSCRIPTIONS,
  MIN_RETURN_PCT,
  PRESET_KEYS,
  STATUS_COLORS,
  USAGE_STATUSES,
  buildActionListText,
  buildAuditCsv,
  calculateAudit,
  exportAuditJson,
  filterAndSortItems,
  getPresetItems,
  isLeakStatus,
  parseAuditImportJson,
  validateSubscriptionDraft,
  type AuditSettings,
  type BillingCycle,
  type CategoryRow,
  type CompoundYearPoint,
  type CurrencyCode,
  type FilterMode,
  type PresetKey,
  type SortMode,
  type SubscriptionCategory,
  type SubscriptionItem,
  type UsageStatus,
  type ValidationErrorCode,
} from './audit';

type FormDraft = {
  name: string;
  cost: string;
  cycle: BillingCycle;
  category: SubscriptionCategory;
  status: UsageStatus;
  renewalDay: string;
  active: boolean;
};

const EMPTY_DRAFT: FormDraft = {
  name: '',
  cost: '',
  cycle: 'monthly',
  category: 'saas',
  status: 'weekly',
  renewalDay: '',
  active: true,
};

function formatMoney(
  lang: AppProps['lang'],
  value: number,
  currency: CurrencyCode,
  compact = false,
): string {
  const decimals = compact ? 0 : CURRENCY_DECIMALS[currency];
  try {
    return formatNumber(lang, value, {
      style: 'currency',
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  } catch {
    const formatted = formatNumber(lang, value, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${CURRENCY_SYMBOLS[currency]}${formatted}`;
  }
}

function formatCompactAxis(lang: AppProps['lang'], value: number, currency: CurrencyCode): string {
  if (value >= 1_000_000) {
    return `${CURRENCY_SYMBOLS[currency]}${formatNumber(lang, value / 1_000_000, {
      maximumFractionDigits: 1,
    })}M`;
  }
  if (value >= 1_000) {
    return `${CURRENCY_SYMBOLS[currency]}${formatNumber(lang, value / 1_000, {
      maximumFractionDigits: value >= 10_000 ? 0 : 1,
    })}k`;
  }
  return formatMoney(lang, value, currency, true);
}

function errorText(ui: Record<string, string>, code: ValidationErrorCode): string {
  switch (code) {
    case 'nameRequired':
      return ui.errNameRequired;
    case 'nameTooLong':
      return ui.errNameTooLong;
    case 'invalidCost':
      return ui.errInvalidCost;
    case 'costOutOfRange':
      return ui.errCostOutOfRange;
    case 'invalidCycle':
      return ui.errInvalidCycle;
    case 'invalidCategory':
      return ui.errInvalidCategory;
    case 'invalidStatus':
      return ui.errInvalidStatus;
    case 'invalidRenewalDay':
      return ui.errInvalidRenewalDay;
    case 'maxSubscriptionsReached':
      return ui.errMaxReached;
    case 'invalidCurrency':
      return ui.errInvalidCurrency;
    case 'invalidWage':
      return ui.errInvalidWage;
    case 'invalidReturnPct':
      return ui.errInvalidReturnPct;
    case 'importTooLarge':
      return ui.errImportTooLarge;
    case 'importInvalidJson':
      return ui.errImportInvalidJson;
    case 'importInvalidSchema':
      return ui.errImportInvalidSchema;
    case 'importInvalidItem':
      return ui.errImportInvalidItem;
  }
}

function cycleLabel(ui: Record<string, string>, cycle: BillingCycle): string {
  switch (cycle) {
    case 'weekly':
      return ui.cycleWeekly;
    case 'monthly':
      return ui.cycleMonthly;
    case 'quarterly':
      return ui.cycleQuarterly;
    case 'semi_annual':
      return ui.cycleSemiAnnual;
    case 'annual':
      return ui.cycleAnnual;
    case 'biennial':
      return ui.cycleBiennial;
  }
}

function categoryLabel(ui: Record<string, string>, category: SubscriptionCategory): string {
  switch (category) {
    case 'streaming':
      return ui.catStreaming;
    case 'saas':
      return ui.catSaas;
    case 'cloud_ai':
      return ui.catCloudAi;
    case 'music':
      return ui.catMusic;
    case 'fitness':
      return ui.catFitness;
    case 'news':
      return ui.catNews;
    case 'utilities':
      return ui.catUtilities;
    case 'other':
      return ui.catOther;
  }
}

function statusLabel(ui: Record<string, string>, status: UsageStatus): string {
  switch (status) {
    case 'essential':
      return ui.statusEssential;
    case 'weekly':
      return ui.statusWeekly;
    case 'rarely':
      return ui.statusRarely;
    case 'forgot':
      return ui.statusForgot;
  }
}

function presetLabel(ui: Record<string, string>, preset: PresetKey): string {
  switch (preset) {
    case 'personal':
      return ui.presetPersonal;
    case 'indie_dev':
      return ui.presetIndieDev;
    case 'family':
      return ui.presetFamily;
  }
}

function CategoryDonutChart({
  rows,
  totalAnnual,
  currency,
  lang,
  ui,
}: {
  rows: readonly CategoryRow[];
  totalAnnual: number;
  currency: CurrencyCode;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const radius = 64;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    let offset = 0;
    return rows
      .filter((row) => row.effectiveAnnual > 0)
      .map((row) => {
        const fraction = totalAnnual > 0 ? row.effectiveAnnual / totalAnnual : 0;
        const length = fraction * circumference;
        const segment = {
          category: row.category,
          color: row.color,
          dashArray: `${Math.max(0, length)} ${circumference}`,
          dashOffset: -offset,
        };
        offset += length;
        return segment;
      });
  }, [rows, totalAnnual, circumference]);

  if (totalAnnual <= 0 || segments.length === 0) {
    return <p className="meta">{ui.chartCategoryEmpty}</p>;
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '1rem',
        alignItems: 'center',
      }}
    >
      <div style={{ maxWidth: 220, width: '100%', margin: '0 auto' }}>
        <svg
          viewBox="0 0 180 180"
          role="img"
          aria-label={ui.chartCategoryAria}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          <circle
            cx="90"
            cy="90"
            r={radius}
            fill="none"
            stroke="var(--border, #d1d5db)"
            strokeOpacity="0.35"
            strokeWidth={strokeWidth}
          />
          <g transform="rotate(-90 90 90)">
            {segments.map((seg) => (
              <circle
                key={seg.category}
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={seg.dashArray}
                strokeDashoffset={seg.dashOffset}
              />
            ))}
          </g>
          <text
            x="90"
            y="84"
            textAnchor="middle"
            fill="var(--muted, #64748b)"
            fontSize="11"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {ui.chartCategoryCenter}
          </text>
          <text
            x="90"
            y="102"
            textAnchor="middle"
            fill="currentColor"
            fontSize="14"
            fontWeight="700"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {formatCompactAxis(lang, totalAnnual, currency)}
          </text>
        </svg>
      </div>

      <div className="stack" style={{ gap: '0.55rem' }}>
        {rows
          .filter((row) => row.effectiveAnnual > 0)
          .map((row) => (
            <div key={row.category} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <div className="row" style={{ gap: '0.5rem', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                  <span
                    aria-hidden
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      backgroundColor: row.color,
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {categoryLabel(ui, row.category)}
                  </span>
                </span>
                <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {formatMoney(lang, row.effectiveAnnual, currency, true)} · {formatPercent(lang, row.share)}
                </span>
              </div>
              <div
                aria-hidden
                style={{
                  height: 6,
                  borderRadius: 999,
                  background: 'var(--border, #e2e8f0)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${Math.min(100, Math.max(2, row.share * 100))}%`,
                    height: '100%',
                    backgroundColor: row.color,
                    borderRadius: 999,
                  }}
                />
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}

function KeepLeakGrowthChart({
  keepAnnual,
  leakAnnual,
  yearlyGrowth,
  currency,
  lang,
  ui,
}: {
  keepAnnual: number;
  leakAnnual: number;
  yearlyGrowth: readonly CompoundYearPoint[];
  currency: CurrencyCode;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const baseline = keepAnnual + leakAnnual;
  const keepPct = baseline > 0 ? keepAnnual / baseline : 0;
  const leakPct = baseline > 0 ? leakAnnual / baseline : 0;

  const bars = yearlyGrowth.slice(1); // Years 1..10
  const maxVal = Math.max(1, ...bars.map((p) => p.futureValue));

  const chartWidth = 420;
  const chartHeight = 190;
  const padLeft = 56;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 28;
  const innerW = chartWidth - padLeft - padRight;
  const innerH = chartHeight - padTop - padBottom;
  const slotW = innerW / Math.max(1, bars.length);
  const barW = Math.max(12, slotW * 0.62);

  const yTicks = [0, 0.5, 1];

  return (
    <div className="stack" style={{ gap: '0.85rem' }}>
      <div className="stack" style={{ gap: '0.35rem' }}>
        <div
          style={{
            display: 'flex',
            height: 16,
            borderRadius: 999,
            overflow: 'hidden',
            background: 'var(--border, #e2e8f0)',
          }}
        >
          {keepAnnual > 0 && (
            <div
              style={{
                width: `${keepPct * 100}%`,
                backgroundColor: '#2563eb',
              }}
            />
          )}
          {leakAnnual > 0 && (
            <div
              style={{
                width: `${leakPct * 100}%`,
                backgroundColor: '#dc2626',
              }}
            />
          )}
        </div>
        <div
          className="row"
          style={{
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
            fontSize: '0.85rem',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span aria-hidden style={{ width: 9, height: 9, borderRadius: 2, background: '#2563eb' }} />
            {ui.keepLabel}: <strong>{formatMoney(lang, keepAnnual, currency, true)}</strong> ({formatPercent(lang, keepPct)})
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span aria-hidden style={{ width: 9, height: 9, borderRadius: 2, background: '#dc2626' }} />
            {ui.leakLabel}: <strong>{formatMoney(lang, leakAnnual, currency, true)}</strong> ({formatPercent(lang, leakPct)})
          </span>
        </div>
      </div>

      {leakAnnual <= 0 ? (
        <p className="meta">{ui.opportunityNoLeak}</p>
      ) : (
        <div style={{ width: '100%' }}>
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            role="img"
            aria-label={ui.chartGrowthAria}
            style={{ width: '100%', height: 'auto', display: 'block' }}
          >
            {yTicks.map((t) => {
              const val = maxVal * t;
              const y = padTop + innerH - t * innerH;
              return (
                <g key={t}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={chartWidth - padRight}
                    y2={y}
                    stroke="var(--border, #cbd5e1)"
                    strokeOpacity={t === 0 ? '0.9' : '0.45'}
                    strokeDasharray={t === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={padLeft - 6}
                    y={y + 4}
                    textAnchor="end"
                    fill="var(--muted, #64748b)"
                    fontSize="10"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatCompactAxis(lang, val, currency)}
                  </text>
                </g>
              );
            })}

            {bars.map((point, idx) => {
              const x = padLeft + idx * slotW + (slotW - barW) / 2;
              const contribH = (point.contributions / maxVal) * innerH;
              const interestH = (point.interestEarned / maxVal) * innerH;
              const contribY = padTop + innerH - contribH;
              const interestY = contribY - interestH;
              const showValue = point.year === 10;

              return (
                <g key={point.year}>
                  <rect
                    x={x}
                    y={contribY}
                    width={barW}
                    height={Math.max(0, contribH)}
                    rx={2}
                    fill="#0891b2"
                  />
                  {interestH > 0.5 && (
                    <rect
                      x={x}
                      y={interestY}
                      width={barW}
                      height={interestH}
                      rx={2}
                      fill="#16a34a"
                    />
                  )}
                  <text
                    x={x + barW / 2}
                    y={chartHeight - 10}
                    textAnchor="middle"
                    fill="var(--muted, #64748b)"
                    fontSize="10"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {ui.yearAxisPrefix}
                    {point.year}
                  </text>
                  {showValue && (
                    <text
                      x={x + barW / 2}
                      y={Math.max(11, interestY - 4)}
                      textAnchor="end"
                      fill="currentColor"
                      fontSize="10"
                      fontWeight="700"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatCompactAxis(lang, point.futureValue, currency)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          <div
            className="row"
            style={{
              gap: '1rem',
              fontSize: '0.82rem',
              justifyContent: 'center',
              flexWrap: 'wrap',
              marginTop: '0.25rem',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span aria-hidden style={{ width: 9, height: 9, borderRadius: 2, background: '#0891b2' }} />
              {ui.contributedLabel}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span aria-hidden style={{ width: 9, height: 9, borderRadius: 2, background: '#16a34a' }} />
              {ui.growthLabel}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const [items, setItems] = useState<SubscriptionItem[]>(() => getPresetItems('personal'));
  const [settings, setSettings] = useState<AuditSettings>(DEFAULT_SETTINGS);
  const [wageInput, setWageInput] = useState<string>(String(DEFAULT_SETTINGS.hourlyWage ?? ''));
  const [returnInput, setReturnInput] = useState<string>(String(DEFAULT_RETURN_PCT));
  const [settingsError, setSettingsError] = useState<ValidationErrorCode | null>(null);

  const [draft, setDraft] = useState<FormDraft>(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<ValidationErrorCode | null>(null);

  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [sortMode, setSortMode] = useState<SortMode>('annual_desc');
  const [importError, setImportError] = useState<ValidationErrorCode | null>(null);
  const [importOk, setImportOk] = useState<boolean>(false);

  const nextIdRef = useRef(1);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const audit = useMemo(() => calculateAudit(items, settings), [items, settings]);
  const visibleItems = useMemo(
    () => filterAndSortItems(audit.normalizedItems, filterMode, sortMode),
    [audit.normalizedItems, filterMode, sortMode],
  );

  const money = (value: number, compact = false) =>
    formatMoney(lang, value, settings.currency, compact);

  const hoursFmt = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const loadPreset = (preset: PresetKey) => {
    setItems(getPresetItems(preset));
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setFormError(null);
    setImportError(null);
    setImportOk(false);
  };

  const resetAll = () => {
    setItems(getPresetItems('personal'));
    setSettings(DEFAULT_SETTINGS);
    setWageInput(String(DEFAULT_SETTINGS.hourlyWage ?? ''));
    setReturnInput(String(DEFAULT_RETURN_PCT));
    setSettingsError(null);
    setDraft(EMPTY_DRAFT);
    setEditingId(null);
    setFormError(null);
    setFilterMode('all');
    setSortMode('annual_desc');
    setImportError(null);
    setImportOk(false);
  };

  const clearAllItems = () => {
    setItems([]);
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setFormError(null);
    setImportError(null);
    setImportOk(false);
  };

  const handleWageChange = (raw: string) => {
    setWageInput(raw);
    if (raw.trim() === '') {
      setSettings((prev) => ({ ...prev, hourlyWage: null }));
      setSettingsError(null);
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10_000_000) {
      setSettingsError('invalidWage');
      return;
    }
    setSettingsError(null);
    setSettings((prev) => ({ ...prev, hourlyWage: parsed }));
  };

  const handleReturnChange = (raw: string) => {
    setReturnInput(raw);
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < MIN_RETURN_PCT || parsed > MAX_RETURN_PCT) {
      setSettingsError('invalidReturnPct');
      return;
    }
    setSettingsError(null);
    setSettings((prev) => ({ ...prev, annualReturnPct: parsed }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const costNum = draft.cost.trim() === '' ? Number.NaN : Number(draft.cost);
    const renewalNum =
      draft.renewalDay.trim() === '' ? null : Number(draft.renewalDay.trim());
    const id = editingId ?? `u-${Date.now()}-${nextIdRef.current++}`;
    const result = validateSubscriptionDraft(
      {
        name: draft.name,
        cost: costNum,
        cycle: draft.cycle,
        category: draft.category,
        status: draft.status,
        renewalDay: renewalNum,
        active: draft.active,
      },
      items.length,
      editingId !== null,
      id,
    );

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setFormError(null);
    if (editingId !== null) {
      setItems((prev) => prev.map((it) => (it.id === editingId ? result.data : it)));
      setEditingId(null);
    } else {
      setItems((prev) => [...prev, result.data]);
    }
    setDraft(EMPTY_DRAFT);
  };

  const startEdit = (item: SubscriptionItem) => {
    setEditingId(item.id);
    setDraft({
      name: item.name,
      cost: String(item.cost),
      cycle: item.cycle,
      category: item.category,
      status: item.status,
      renewalDay: item.renewalDay === null ? '' : String(item.renewalDay),
      active: item.active,
    });
    setFormError(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setFormError(null);
  };

  const toggleActive = (id: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, active: !it.active } : it)),
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    if (editingId === id) {
      cancelEdit();
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    setImportOk(false);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 100_000) {
      setImportError('importTooLarge');
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseAuditImportJson(text);
      if (!parsed.ok) {
        setImportError(parsed.error);
        return;
      }
      setItems(parsed.data.items);
      setSettings(parsed.data.settings);
      setWageInput(
        parsed.data.settings.hourlyWage === null
          ? ''
          : String(parsed.data.settings.hourlyWage),
      );
      setReturnInput(String(parsed.data.settings.annualReturnPct));
      setEditingId(null);
      setDraft(EMPTY_DRAFT);
      setFormError(null);
      setSettingsError(null);
      setImportOk(true);
    } catch {
      setImportError('importInvalidJson');
    }
  };

  const csvOutput = useMemo(
    () =>
      buildAuditCsv(items, settings.currency, {
        name: ui.csvColName,
        cost: ui.csvColCost,
        currency: ui.csvColCurrency,
        cycle: ui.csvColCycle,
        category: ui.csvColCategory,
        status: ui.csvColStatus,
        renewalDay: ui.csvColRenewalDay,
        active: ui.csvColActive,
        monthly: ui.csvColMonthly,
        annual: ui.csvColAnnual,
        fiveYear: ui.csvColFiveYear,
        activeYes: ui.csvYes,
        activeNo: ui.csvNo,
        cycles: {
          weekly: ui.cycleWeekly,
          monthly: ui.cycleMonthly,
          quarterly: ui.cycleQuarterly,
          semi_annual: ui.cycleSemiAnnual,
          annual: ui.cycleAnnual,
          biennial: ui.cycleBiennial,
        },
        categories: {
          streaming: ui.catStreaming,
          saas: ui.catSaas,
          cloud_ai: ui.catCloudAi,
          music: ui.catMusic,
          fitness: ui.catFitness,
          news: ui.catNews,
          utilities: ui.catUtilities,
          other: ui.catOther,
        },
        statuses: {
          essential: ui.statusEssential,
          weekly: ui.statusWeekly,
          rarely: ui.statusRarely,
          forgot: ui.statusForgot,
        },
      }),
    [items, settings.currency, ui],
  );

  const jsonBackup = useMemo(
    () => exportAuditJson(items, settings),
    [items, settings],
  );

  const actionListText = useMemo(() => {
    const tenYear = audit.milestones[0];
    return buildActionListText(audit, {
      title: ui.actionHeadingTitle,
      noLeaks: ui.actionNoLeaks,
      totalSavingsLabel: ui.actionTotalSavings,
      annualSuffix: ui.perYearShort,
      monthlySuffix: ui.perMonthShort,
      growthLine: ui.actionGrowthLine,
      reviewHeading: ui.actionReviewHeading,
      cancelHeading: ui.actionCancelHeading,
      renewalPrefix: ui.renewalShort,
      formatMoney: (v) => formatMoney(lang, v, settings.currency),
      years10Value: formatMoney(lang, tenYear.futureValue, settings.currency),
    });
  }, [audit, lang, settings.currency, ui]);

  const effectiveCategories = audit.categoryBreakdown;

  return (
    <div className="stack" dir={dir}>
      {/* Top Workbench Settings & Starter Presets */}
      <section className="panel stack" style={{ gap: '0.9rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <h2 style={{ margin: 0 }}>{ui.workbenchTitle}</h2>
          <span
            className="meta"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.84rem' }}
          >
            <IconInfoCircle size={15} aria-hidden />
            {ui.privacyNote}
          </span>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap' }}>
          <span className="meta" style={{ alignSelf: 'center', fontWeight: 600 }}>
            {ui.presetsLabel}:
          </span>
          {PRESET_KEYS.map((preset) => (
            <button
              key={preset}
              type="button"
              className="btn"
              onClick={() => loadPreset(preset)}
            >
              {presetLabel(ui, preset)}
            </button>
          ))}
          <button type="button" className="btn" onClick={resetAll}>
            <IconRestore size={16} aria-hidden />
            {ui.resetBtn}
          </button>
          <button type="button" className="btn" onClick={clearAllItems}>
            <IconTrash size={16} aria-hidden />
            {ui.clearAllBtn}
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: '0.75rem',
            alignItems: 'end',
          }}
        >
          <label>
            {ui.currencyLabel}
            <select
              value={settings.currency}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  currency: e.target.value as CurrencyCode,
                }))
              }
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code} ({CURRENCY_SYMBOLS[code]})
                </option>
              ))}
            </select>
          </label>

          <label>
            {ui.hourlyWageLabel}
            <input
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              placeholder={ui.hourlyWagePlaceholder}
              value={wageInput}
              onChange={(e) => handleWageChange(e.target.value)}
            />
          </label>

          <label>
            {ui.returnRateLabel}
            <input
              type="number"
              min={MIN_RETURN_PCT}
              max={MAX_RETURN_PCT}
              step="0.5"
              inputMode="decimal"
              value={returnInput}
              onChange={(e) => handleReturnChange(e.target.value)}
            />
          </label>

          <button
            type="button"
            className={settings.simulateCutLeaks ? 'btn primary' : 'btn'}
            aria-pressed={settings.simulateCutLeaks}
            onClick={() =>
              setSettings((prev) => ({
                ...prev,
                simulateCutLeaks: !prev.simulateCutLeaks,
              }))
            }
            style={{ width: '100%', justifyContent: 'center' }}
          >
            <IconScissors size={17} aria-hidden />
            {settings.simulateCutLeaks ? ui.simulateCutActiveBtn : ui.simulateCutBtn}
          </button>
        </div>

        {settingsError && (
          <p role="alert" style={{ color: '#dc2626', margin: 0, fontWeight: 500 }}>
            {errorText(ui, settingsError)}
          </p>
        )}

        {settings.simulateCutLeaks && (
          <div
            className="panel"
            style={{
              padding: '0.65rem 0.9rem',
              borderColor: '#16a34a',
              background: 'rgba(22, 163, 74, 0.08)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <IconSparkles size={18} aria-hidden />
            <span>{ui.simulateBanner}</span>
          </div>
        )}
      </section>

      {/* Normalized Spend Totals */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: '0.75rem',
        }}
      >
        {(
          [
            { label: ui.kpiDaily, val: audit.effective.daily, base: audit.baseline.daily },
            { label: ui.kpiWeekly, val: audit.effective.weekly, base: audit.baseline.weekly },
            { label: ui.kpiMonthly, val: audit.effective.monthly, base: audit.baseline.monthly, highlight: true },
            { label: ui.kpiAnnual, val: audit.effective.annual, base: audit.baseline.annual, highlight: true },
            { label: ui.kpiFiveYear, val: audit.effective.fiveYear, base: audit.baseline.fiveYear },
          ] as const
        ).map((kpi) => (
          <div
            key={kpi.label}
            className="panel stat"
            style={{
              gap: '0.25rem',
              borderColor: 'highlight' in kpi && kpi.highlight ? 'var(--accent, #2563eb)' : undefined,
            }}
          >
            <span className="meta">{kpi.label}</span>
            <strong
              style={{
                fontSize: 'highlight' in kpi && kpi.highlight ? '1.35rem' : '1.12rem',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {money(kpi.val)}
            </strong>
            {settings.simulateCutLeaks && audit.leak.annual > 0 && (
              <span
                className="meta"
                style={{ fontSize: '0.78rem', textDecoration: 'line-through', fontVariantNumeric: 'tabular-nums' }}
              >
                {ui.baselinePrefix} {money(kpi.base)}
              </span>
            )}
          </div>
        ))}
      </section>

      {/* Leak Savings + Work Hours + Opportunity Cost */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
          gap: '0.85rem',
        }}
      >
        <div
          className="panel stack"
          style={{
            gap: '0.45rem',
            borderColor: audit.leak.annual > 0 ? '#d97706' : '#16a34a',
          }}
        >
          <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
            {audit.leak.annual > 0 ? (
              <IconAlertTriangle size={18} aria-hidden />
            ) : (
              <IconCheck size={18} aria-hidden />
            )}
            <h3 style={{ margin: 0 }}>{ui.leakCardTitle}</h3>
          </div>
          {audit.leak.annual > 0 ? (
            <>
              <div style={{ fontSize: '1.45rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                {money(audit.leak.annual)}{' '}
                <span className="meta" style={{ fontSize: '0.9rem', fontWeight: 500 }}>
                  {ui.perYearShort}
                </span>
              </div>
              <div style={{ fontSize: '1rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                {money(audit.leak.monthly)} {ui.perMonthShort}
              </div>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatPercent(lang, audit.leakShare)} {ui.leakShareLabel} · {audit.leakCount}{' '}
                {ui.leakCountSuffix} · {audit.activeCount} {ui.kpiActiveMeta} / {audit.pausedCount}{' '}
                {ui.kpiPausedMeta}
              </span>
            </>
          ) : (
            <>
              <strong>{ui.noLeaksTitle}</strong>
              <p className="meta" style={{ margin: 0 }}>
                {ui.noLeaksHint}
              </p>
            </>
          )}
        </div>

        <div className="panel stack" style={{ gap: '0.45rem' }}>
          <div className="row" style={{ gap: '0.45rem', alignItems: 'center' }}>
            <IconClock size={18} aria-hidden />
            <h3 style={{ margin: 0 }}>{ui.workHoursTitle}</h3>
          </div>
          {audit.workHours ? (
            <>
              <div style={{ fontSize: '1.45rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                {hoursFmt(audit.workHours.effectiveMonthly)}{' '}
                <span className="meta" style={{ fontSize: '0.9rem', fontWeight: 500 }}>
                  {ui.workHoursPerMonth}
                </span>
              </div>
              <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {hoursFmt(audit.workHours.effectiveAnnual)} {ui.workHoursPerYear}
              </div>
              <span className="meta" style={{ margin: 0 }}>
                {audit.leak.annual > 0
                  ? `${ui.workHoursLeakHint} ${hoursFmt(audit.workHours.leakMonthly)} ${ui.workHoursPerMonth} (${hoursFmt(audit.workHours.leakAnnual)} ${ui.workHoursPerYear})`
                  : ui.workHoursCaption}
              </span>
            </>
          ) : (
            <p className="meta" style={{ margin: 0 }}>
              {ui.workHoursUnset}
            </p>
          )}
        </div>

        <div className="panel stack" style={{ gap: '0.45rem' }}>
          <h3 style={{ margin: 0 }}>{ui.opportunityTitle}</h3>
          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {ui.opportunityRateNote}{' '}
            {formatNumber(lang, settings.annualReturnPct, { maximumFractionDigits: 1 })}%
          </span>
          {audit.leak.annual > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.5rem' }}>
              {audit.milestones.map((m) => (
                <div
                  key={m.years}
                  style={{
                    padding: '0.45rem',
                    borderRadius: 8,
                    border: '1px solid var(--border, #e2e8f0)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.15rem',
                    minWidth: 0,
                  }}
                >
                  <span className="meta" style={{ fontSize: '0.78rem' }}>
                    {m.years === 10
                      ? ui.yearShort10
                      : m.years === 20
                        ? ui.yearShort20
                        : ui.yearShort30}
                  </span>
                  <strong
                    style={{
                      fontSize: '0.92rem',
                      fontVariantNumeric: 'tabular-nums',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {money(m.futureValue, true)}
                  </strong>
                  <span
                    className="meta"
                    style={{ fontSize: '0.72rem', fontVariantNumeric: 'tabular-nums' }}
                  >
                    +{money(m.interestEarned, true)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="meta" style={{ margin: 0 }}>
              {ui.opportunityNoLeak}
            </p>
          )}
        </div>
      </section>

      {/* 2 Crisp SVG Visualizations */}
      <section className="split">
        <div className="panel stack" style={{ gap: '0.75rem' }}>
          <div>
            <h2 style={{ margin: 0 }}>{ui.chartCategoryTitle}</h2>
            <p className="meta" style={{ margin: '0.15rem 0 0' }}>
              {ui.chartCategorySubtitle}
            </p>
          </div>
          <CategoryDonutChart
            rows={effectiveCategories}
            totalAnnual={audit.effective.annual}
            currency={settings.currency}
            lang={lang}
            ui={ui}
          />
        </div>

        <div className="panel stack" style={{ gap: '0.75rem' }}>
          <div>
            <h2 style={{ margin: 0 }}>{ui.chartGrowthTitle}</h2>
            <p className="meta" style={{ margin: '0.15rem 0 0' }}>
              {ui.chartGrowthSubtitle}
            </p>
          </div>
          <KeepLeakGrowthChart
            keepAnnual={audit.keep.annual}
            leakAnnual={audit.leak.annual}
            yearlyGrowth={audit.yearlyGrowth}
            currency={settings.currency}
            lang={lang}
            ui={ui}
          />
        </div>
      </section>

      {/* Add / Edit Subscription Form + Ledger Controls */}
      <section className="split" style={{ alignItems: 'start' }}>
        <form className="panel stack" onSubmit={handleSubmit} noValidate style={{ gap: '0.75rem' }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0 }}>{editingId ? ui.formEditTitle : ui.formAddTitle}</h2>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {items.length} / {MAX_SUBSCRIPTIONS} {ui.formCountLabel}
            </span>
          </div>

          <label>
            {ui.nameLabel}
            <input
              type="text"
              maxLength={80}
              placeholder={ui.namePlaceholder}
              value={draft.name}
              onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
            />
          </label>

          <div className="pair">
            <label>
              {ui.costLabel} ({CURRENCY_SYMBOLS[settings.currency]})
              <input
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                placeholder={ui.costPlaceholder}
                value={draft.cost}
                onChange={(e) => setDraft((prev) => ({ ...prev, cost: e.target.value }))}
              />
            </label>

            <label>
              {ui.cycleLabel}
              <select
                value={draft.cycle}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, cycle: e.target.value as BillingCycle }))
                }
              >
                {BILLING_CYCLES.map((c) => (
                  <option key={c} value={c}>
                    {cycleLabel(ui, c)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.categoryLabel}
              <select
                value={draft.category}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    category: e.target.value as SubscriptionCategory,
                  }))
                }
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {categoryLabel(ui, cat)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {ui.statusLabel}
              <select
                value={draft.status}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, status: e.target.value as UsageStatus }))
                }
              >
                {USAGE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {statusLabel(ui, st)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            {ui.renewalDayLabel}
            <input
              type="number"
              min={1}
              max={31}
              step={1}
              inputMode="numeric"
              placeholder={ui.renewalDayPlaceholder}
              value={draft.renewalDay}
              onChange={(e) => setDraft((prev) => ({ ...prev, renewalDay: e.target.value }))}
            />
          </label>

          <label className="row" style={{ gap: '0.5rem', alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(e) => setDraft((prev) => ({ ...prev, active: e.target.checked }))}
            />
            <span>{ui.activeLabel}</span>
          </label>

          {formError && (
            <p role="alert" style={{ color: '#dc2626', margin: 0, fontWeight: 500 }}>
              {errorText(ui, formError)}
            </p>
          )}

          <div className="actions">
            <button type="submit" className="btn primary">
              {editingId ? <IconCheck size={17} aria-hidden /> : <IconPlus size={17} aria-hidden />}
              {editingId ? ui.saveBtn : ui.addBtn}
            </button>
            {editingId && (
              <button type="button" className="btn" onClick={cancelEdit}>
                <IconX size={17} aria-hidden />
                {ui.cancelEditBtn}
              </button>
            )}
          </div>
        </form>

        {/* Action List & Export / Import */}
        <div className="panel stack" style={{ gap: '0.75rem' }}>
          <h2 style={{ margin: 0 }}>{ui.actionListTitle}</h2>

          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <Copy text={actionListText} common={common}>
              {ui.copyActionListBtn}
            </Copy>
            <Download
              common={common}
              text={csvOutput}
              name="subscription-audit.csv"
              type="text/csv"
            />
            <Download
              common={common}
              text={jsonBackup}
              name="subscription-audit-backup.json"
              type="application/json"
            />
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={17} aria-hidden />
              {ui.importJsonBtn}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              style={{ display: 'none' }}
            />
          </div>

          {importError && (
            <p role="alert" style={{ color: '#dc2626', margin: 0, fontWeight: 500 }}>
              {errorText(ui, importError)}
            </p>
          )}
          {importOk && (
            <p role="status" style={{ color: '#16a34a', margin: 0, fontWeight: 500 }}>
              {ui.importSuccess}
            </p>
          )}

          <pre
            className="output"
            dir="ltr"
            style={{
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              margin: 0,
              fontSize: '0.88rem',
              maxHeight: 280,
              overflowY: 'auto',
            }}
          >
            {actionListText}
          </pre>
        </div>
      </section>

      {/* Subscription Ledger Table */}
      <section className="panel stack" style={{ gap: '0.8rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', alignItems: 'end', flexWrap: 'wrap', gap: '0.75rem' }}
        >
          <h2 style={{ margin: 0 }}>{ui.listTitle}</h2>
          <div className="row" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
            <label style={{ minWidth: 140 }}>
              {ui.filterLabel}
              <select
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value as FilterMode)}
              >
                <option value="all">{ui.filterAll}</option>
                <option value="active">{ui.filterActive}</option>
                <option value="leaks">{ui.filterLeaks}</option>
                <option value="paused">{ui.filterPaused}</option>
              </select>
            </label>
            <label style={{ minWidth: 160 }}>
              {ui.sortLabel}
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
              >
                <option value="annual_desc">{ui.sortAnnualDesc}</option>
                <option value="annual_asc">{ui.sortAnnualAsc}</option>
                <option value="name_asc">{ui.sortNameAsc}</option>
                <option value="renewal_asc">{ui.sortRenewalAsc}</option>
              </select>
            </label>
          </div>
        </div>

        {visibleItems.length === 0 ? (
          <p className="meta" style={{ margin: 0 }}>
            {ui.emptyTableMessage}
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colName}</th>
                  <th>{ui.colCategory}</th>
                  <th>{ui.colCycle}</th>
                  <th>{ui.colMonthly}</th>
                  <th>{ui.colAnnual}</th>
                  <th>{ui.colStatus}</th>
                  <th>{ui.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {visibleItems.map((entry) => {
                  const { item } = entry;
                  const leakHighlight = item.active && isLeakStatus(item.status);
                  const catColor = CATEGORY_COLORS[item.category];
                  return (
                    <tr
                      key={item.id}
                      style={{
                        opacity: item.active ? 1 : 0.6,
                        background: leakHighlight ? 'rgba(217, 119, 6, 0.06)' : undefined,
                      }}
                    >
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                          <strong>{item.name}</strong>
                          <span className="meta" style={{ fontSize: '0.78rem', fontVariantNumeric: 'tabular-nums' }}>
                            {money(item.cost)} · {cycleLabel(ui, item.cycle)}
                            {item.renewalDay !== null
                              ? ` · ${ui.renewalShort} ${item.renewalDay}`
                              : ''}
                            {!item.active ? ` · ${ui.pausedBadge}` : ''}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}>
                          <span
                            aria-hidden
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: 999,
                              backgroundColor: catColor,
                            }}
                          />
                          {categoryLabel(ui, item.category)}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{cycleLabel(ui, item.cycle)}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {money(entry.monthly)}
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {money(entry.annual)}
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.15rem 0.5rem',
                            borderRadius: 999,
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            border: `1px solid ${STATUS_COLORS[item.status]}`,
                            color: STATUS_COLORS[item.status],
                          }}
                        >
                          {statusLabel(ui, item.status)}
                        </span>
                      </td>
                      <td>
                        <div className="row" style={{ gap: '0.35rem', flexWrap: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn"
                            title={item.active ? ui.togglePauseLabel : ui.toggleResumeLabel}
                            aria-label={item.active ? ui.togglePauseLabel : ui.toggleResumeLabel}
                            onClick={() => toggleActive(item.id)}
                            style={{ padding: '0.3rem 0.45rem' }}
                          >
                            {item.active ? (
                              <IconPlayerPause size={15} aria-hidden />
                            ) : (
                              <IconPlayerPlay size={15} aria-hidden />
                            )}
                          </button>
                          <button
                            type="button"
                            className="btn"
                            title={ui.editLabel}
                            aria-label={ui.editLabel}
                            onClick={() => startEdit(item)}
                            style={{ padding: '0.3rem 0.45rem' }}
                          >
                            <IconEdit size={15} aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="btn"
                            title={ui.removeLabel}
                            aria-label={ui.removeLabel}
                            onClick={() => removeItem(item.id)}
                            style={{ padding: '0.3rem 0.45rem' }}
                          >
                            <IconTrash size={15} aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
