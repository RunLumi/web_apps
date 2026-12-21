import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowsShuffle,
  IconInfoCircle,
  IconPlus,
  IconRestore,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildCapTableCsv,
  calculateCapTable,
  cloneInput,
  DEFAULT_INPUT,
  EXIT_PRESETS,
  exitSliderToValuation,
  exitValuationToSlider,
  LIMITS,
  PRESET_IDS,
  PRESETS,
  type CapTableInput,
  type CapTableResultData,
  type OptionPoolMode,
  type PresetId,
  type SafeNoteInput,
  type SafeType,
  type WaterfallDecision,
} from './capTable';

type SafeFormItem = {
  id: string;
  name: string;
  amount: string;
  valuationCap: string;
  discountPct: string;
  type: SafeType;
  proRata: boolean;
};

type FormState = {
  founderShares: string;
  existingOptionPoolShares: string;
  safes: SafeFormItem[];
  seriesAPreMoney: string;
  seriesARaised: string;
  targetOptionPoolPct: string;
  optionPoolMode: OptionPoolMode;
  exitValuation: number;
};

const COLORS = {
  founders: '#2563eb',
  safes: '#d97706',
  seriesA: '#16a34a',
  optionPool: '#7c3aed',
} as const;

function toFormState(input: CapTableInput): FormState {
  return {
    founderShares: String(input.founderShares),
    existingOptionPoolShares: String(input.existingOptionPoolShares),
    safes: input.safes.map((s) => ({
      id: s.id,
      name: s.name,
      amount: String(s.amount),
      valuationCap: s.valuationCap === null ? '' : String(s.valuationCap),
      discountPct: String(s.discountPct),
      type: s.type,
      proRata: s.proRata,
    })),
    seriesAPreMoney: String(input.seriesAPreMoney),
    seriesARaised: String(input.seriesARaised),
    targetOptionPoolPct: String(input.targetOptionPoolPct),
    optionPoolMode: input.optionPoolMode,
    exitValuation: input.exitValuation,
  };
}

function parseRequiredNum(raw: string): number {
  const trimmed = raw.trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
}

function parseOptionalCap(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  return Number(trimmed);
}

function toCapTableInput(form: FormState): CapTableInput {
  return {
    founderShares: parseRequiredNum(form.founderShares),
    existingOptionPoolShares: parseRequiredNum(form.existingOptionPoolShares),
    safes: form.safes.map(
      (s): SafeNoteInput => ({
        id: s.id,
        name: s.name.trim() || s.id,
        amount: parseRequiredNum(s.amount),
        valuationCap: parseOptionalCap(s.valuationCap),
        discountPct: parseRequiredNum(s.discountPct),
        type: s.type,
        proRata: s.proRata,
      }),
    ),
    seriesAPreMoney: parseRequiredNum(form.seriesAPreMoney),
    seriesARaised: parseRequiredNum(form.seriesARaised),
    targetOptionPoolPct: parseRequiredNum(form.targetOptionPoolPct),
    optionPoolMode: form.optionPoolMode,
    exitValuation: form.exitValuation,
  };
}

function formatMoney(lang: AppProps['lang'], value: number, digits = 0): string {
  return formatNumber(lang, value, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatCompactMoney(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: value >= 100_000_000 ? 1 : 2,
  });
}

function formatPct2(lang: AppProps['lang'], fraction: number): string {
  return formatNumber(lang, fraction, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function formatMoic(lang: AppProps['lang'], value: number): string {
  return (
    formatNumber(lang, value, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + 'x'
  );
}

function DonutChart({
  data,
  lang,
  ui,
}: {
  data: CapTableResultData;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 78;
  const strokeWidth = 28;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    { key: 'founders', label: ui.foundersLabel, pct: data.founderOwnershipPct, color: COLORS.founders },
    { key: 'safes', label: ui.safesGroupLabel, pct: data.totalSafeOwnershipPct, color: COLORS.safes },
    { key: 'seriesA', label: ui.seriesALabel, pct: data.seriesAOwnershipPct, color: COLORS.seriesA },
    { key: 'optionPool', label: ui.optionPoolLabel, pct: data.optionPoolOwnershipPct, color: COLORS.optionPool },
  ].filter((seg) => seg.pct > 0);

  let cumulative = 0;

  return (
    <div className="stack">
      <div style={{ maxWidth: '240px', width: '100%', marginInline: 'auto' }}>
        <svg
          role="img"
          aria-label={ui.donutAriaLabel}
          viewBox={`0 0 ${size} ${size}`}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="rgba(128,128,128,0.18)"
            strokeWidth={strokeWidth}
          />
          <g transform={`rotate(-90 ${cx} ${cy})`}>
            {segments.map((seg) => {
              const dashLength = Math.max(0, seg.pct * circumference);
              const dashOffset = -cumulative * circumference;
              cumulative += seg.pct;
              return (
                <circle
                  key={seg.key}
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={dashOffset}
                />
              );
            })}
          </g>
          <text
            x={cx}
            y={cy - 8}
            textAnchor="middle"
            fill="currentColor"
            fontSize="12"
            opacity="0.72"
          >
            {ui.donutCenterLabel}
          </text>
          <text
            x={cx}
            y={cy + 16}
            textAnchor="middle"
            fill="currentColor"
            fontSize="24"
            fontWeight="700"
          >
            {formatPct2(lang, data.founderOwnershipPct)}
          </text>
        </svg>
      </div>

      <div className="stack" style={{ gap: '0.4rem' }}>
        {segments.map((seg) => (
          <div className="row" key={seg.key} style={{ gap: '0.5rem' }}>
            <span className="row" style={{ gap: '0.45rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  background: seg.color,
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
              <span>{seg.label}</span>
            </span>
            <strong dir="ltr">{formatPct2(lang, seg.pct)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function ComparisonChart({
  data,
  lang,
  ui,
}: {
  data: CapTableResultData;
  lang: AppProps['lang'];
  ui: Record<string, string>;
}) {
  const rows = [
    { key: 'current', label: ui.compRowCurrent, snap: data.comparison.current },
    { key: 'post', label: ui.compRowAllPost, snap: data.comparison.allPostMoney },
    { key: 'pre', label: ui.compRowAllPre, snap: data.comparison.allPreMoney },
  ];

  const barW = 360;
  const barH = 22;
  const rowGap = 54;
  const topPad = 24;
  const svgH = topPad + rows.length * rowGap;

  return (
    <div className="stack" style={{ gap: '0.5rem' }}>
      <svg
        role="img"
        aria-label={ui.comparisonAriaLabel}
        viewBox={`0 0 ${barW} ${svgH}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        {rows.map((row, idx) => {
          const y = topPad + idx * rowGap;
          const parts = [
            { key: 'f', pct: row.snap.founderPct, color: COLORS.founders },
            { key: 's', pct: row.snap.safesPct, color: COLORS.safes },
            { key: 'a', pct: row.snap.seriesAPct, color: COLORS.seriesA },
            { key: 'p', pct: row.snap.optionPoolPct, color: COLORS.optionPool },
          ];
          let x = 0;
          return (
            <g key={row.key}>
              <text x="0" y={y - 7} fontSize="11.5" fontWeight="600" fill="currentColor">
                {row.label}
              </text>
              <text
                x={barW}
                y={y - 7}
                textAnchor="end"
                fontSize="11.5"
                fontWeight="700"
                fill="currentColor"
              >
                {formatPct2(lang, row.snap.founderPct)}
              </text>
              <rect
                x="0"
                y={y}
                width={barW}
                height={barH}
                rx="5"
                fill="rgba(128,128,128,0.16)"
              />
              {parts.map((part) => {
                const w = Math.max(0, part.pct * barW);
                const rect = (
                  <rect
                    key={part.key}
                    x={x}
                    y={y}
                    width={w}
                    height={barH}
                    fill={part.color}
                  />
                );
                x += w;
                return rect;
              })}
            </g>
          );
        })}
      </svg>

      <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
        <span className="meta">{ui.compInsightLabel}</span>
        <strong dir="ltr">
          {data.comparison.founderPctDiffPostVsPre > 0 ? '+' : ''}
          {formatNumber(lang, data.comparison.founderPctDiffPostVsPre * 100, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}{' '}
          {ui.poolSavingsUnit}
        </strong>
      </div>
      <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
        <span className="meta">{ui.compExitDiffLabel}</span>
        <strong dir="ltr">
          {data.comparison.founderExitDiffPostVsPre > 0 ? '+' : ''}
          {formatMoney(lang, data.comparison.founderExitDiffPostVsPre, 0)}
        </strong>
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(cloneInput(DEFAULT_INPUT)));
  const [activePreset, setActivePreset] = useState<PresetId | null>('typical-yc-seed');
  const [nextSafeSeq, setNextSafeSeq] = useState(4);

  const calc = useMemo(() => calculateCapTable(toCapTableInput(form)), [form]);

  const presetLabel = (id: PresetId): string => {
    switch (id) {
      case 'typical-yc-seed':
        return ui.presetTypicalYcSeed;
      case 'stacked-post-money':
        return ui.presetStackedPostMoney;
      case 'pre-vs-post-shock':
        return ui.presetPreVsPostShock;
      case 'uncapped-mfn-seed':
        return ui.presetUncappedMfnSeed;
    }
  };

  const safeTypeLabel = (type: SafeType): string => {
    switch (type) {
      case 'post-money':
        return ui.safeTypePostMoney;
      case 'pre-money':
        return ui.safeTypePreMoney;
      case 'mfn':
        return ui.safeTypeMfn;
    }
  };

  const triggerLabel = (trigger: 'cap' | 'discount' | 'series-a'): string => {
    switch (trigger) {
      case 'cap':
        return ui.triggerCap;
      case 'discount':
        return ui.triggerDiscount;
      case 'series-a':
        return ui.triggerSeriesA;
    }
  };

  const decisionLabel = (decision: WaterfallDecision): string => {
    switch (decision) {
      case 'converted':
        return ui.decisionConverted;
      case 'preference':
        return ui.decisionPreference;
      case 'pari-passu':
        return ui.decisionPariPassu;
      case 'common':
        return ui.decisionCommon;
    }
  };

  const applyPreset = (id: PresetId) => {
    setForm(toFormState(cloneInput(PRESETS[id])));
    setActivePreset(id);
  };

  const reset = () => {
    applyPreset('typical-yc-seed');
  };

  const addSafe = () => {
    if (form.safes.length >= LIMITS.maxSafes) return;
    const seq = nextSafeSeq;
    setNextSafeSeq((n) => n + 1);
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      safes: [
        ...prev.safes,
        {
          id: `safe-custom-${seq}`,
          name: `${ui.defaultSafeName} ${prev.safes.length + 1}`,
          amount: '500000',
          valuationCap: '10000000',
          discountPct: '0',
          type: 'post-money',
          proRata: false,
        },
      ],
    }));
  };

  const removeSafe = (id: string) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      safes: prev.safes.filter((s) => s.id !== id),
    }));
  };

  const updateSafe = (id: string, patch: Partial<SafeFormItem>) => {
    setActivePreset(null);
    setForm((prev) => ({
      ...prev,
      safes: prev.safes.map((s) => {
        if (s.id !== id) return s;
        const next = { ...s, ...patch };
        if (patch.type === 'mfn') {
          next.valuationCap = '';
        }
        return next;
      }),
    }));
  };

  const csvText = useMemo(() => {
    if (!calc.ok) return '';
    return buildCapTableCsv(calc.data, {
      stakeholder: ui.colStakeholder,
      type: ui.colType,
      invested: ui.colInvested,
      effectivePrice: ui.colEffectivePrice,
      trigger: ui.colTrigger,
      shares: ui.colShares,
      ownershipPct: ui.colOwnership,
      exitProceeds: ui.colExitProceeds,
      moic: ui.colMoic,
      founders: ui.foundersLabel,
      seriesA: ui.seriesALabel,
      optionPool: ui.optionPoolLabel,
      safePost: ui.safeTypePostMoney,
      safePre: ui.safeTypePreMoney,
      safeMfn: ui.safeTypeMfn,
      triggerCap: ui.triggerCap,
      triggerDiscount: ui.triggerDiscount,
      triggerSeriesA: ui.triggerSeriesA,
    });
  }, [calc, ui]);

  const summaryText = useMemo(() => {
    if (!calc.ok) return '';
    const d = calc.data;
    const lines = [
      ui.summaryHeader,
      `${ui.postMoneyValLabel}: ${formatMoney(lang, d.postMoneyValuation)}`,
      `${ui.seriesAPriceLabel}: ${formatMoney(lang, d.seriesAPrice, 4)}`,
      `${ui.totalSharesLabel}: ${formatInt(lang, d.totalShares)}`,
      `${ui.founderOwnershipLabel}: ${formatPct2(lang, d.founderOwnershipPct)}`,
      `${ui.totalSafeOwnershipLabel}: ${formatPct2(lang, d.totalSafeOwnershipPct)}`,
      `${ui.seriesAOwnershipLabel}: ${formatPct2(lang, d.seriesAOwnershipPct)}`,
      `${ui.optionPoolOwnershipLabel}: ${formatPct2(lang, d.optionPoolOwnershipPct)}`,
      `${ui.waterfallSliderLabel}: ${formatMoney(lang, d.waterfall.exitValuation)}`,
    ];
    return lines.join('\n');
  }, [calc, lang, ui]);

  const resolvedById = useMemo(() => {
    const map = new Map<string, CapTableResultData['safes'][number]>();
    if (calc.ok) {
      for (const s of calc.data.safes) map.set(s.id, s);
    }
    return map;
  }, [calc]);

  const sliderPos = exitValuationToSlider(form.exitValuation);

  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
          <strong>{ui.presetsTitle}</strong>
          <button type="button" className="btn" onClick={reset}>
            <IconRestore size={16} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap' }}>
          {PRESET_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={activePreset === id ? 'btn primary' : 'btn'}
              onClick={() => applyPreset(id)}
            >
              {presetLabel(id)}
            </button>
          ))}
        </div>
      </div>

      {!calc.ok && (
        <div
          role="alert"
          className="panel row"
          style={{
            gap: '0.6rem',
            borderColor: '#dc2626',
            color: '#dc2626',
            alignItems: 'flex-start',
          }}
        >
          <IconAlertTriangle size={20} aria-hidden style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{ui[calc.error] ?? ui.err_invalidNumber}</span>
        </div>
      )}

      <div className="split">
        <div className="stack">
          <div className="panel stack">
            <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
              <h2>{ui.safesTitle}</h2>
              <span className="meta" dir="ltr">
                {ui.safesCountLabel}: {form.safes.length}/{LIMITS.maxSafes}
              </span>
            </div>

            {form.safes.length === 0 ? (
              <p className="meta">{ui.noSafesHint}</p>
            ) : (
              <div className="stack">
                {form.safes.map((safe) => {
                  const resolved = resolvedById.get(safe.id);
                  const inheritedCap = resolved?.inheritedCapFrom;
                  const inheritedDisc = resolved?.inheritedDiscountFrom;
                  return (
                    <div
                      key={safe.id}
                      className="stack"
                      style={{
                        border: '1px solid rgba(128,128,128,0.28)',
                        borderRadius: '10px',
                        padding: '0.85rem',
                      }}
                    >
                      <div className="row" style={{ gap: '0.5rem' }}>
                        <label style={{ flex: 1 }}>
                          {ui.safeNameLabel}
                          <input
                            type="text"
                            value={safe.name}
                            maxLength={60}
                            onChange={(e) => updateSafe(safe.id, { name: e.target.value })}
                          />
                        </label>
                        <button
                          type="button"
                          className="btn"
                          aria-label={ui.removeSafe}
                          onClick={() => removeSafe(safe.id)}
                          style={{ alignSelf: 'flex-end' }}
                        >
                          <IconTrash size={16} aria-hidden />
                        </button>
                      </div>

                      <div className="pair">
                        <label>
                          {ui.safeAmountLabel}
                          <input
                            type="number"
                            dir="ltr"
                            min={LIMITS.minSafeAmount}
                            max={LIMITS.maxSafeAmount}
                            step="50000"
                            value={safe.amount}
                            onChange={(e) => updateSafe(safe.id, { amount: e.target.value })}
                          />
                        </label>
                        <label>
                          {ui.safeTypeLabel}
                          <select
                            value={safe.type}
                            onChange={(e) =>
                              updateSafe(safe.id, { type: e.target.value as SafeType })
                            }
                          >
                            <option value="post-money">{ui.safeTypePostMoney}</option>
                            <option value="pre-money">{ui.safeTypePreMoney}</option>
                            <option value="mfn">{ui.safeTypeMfn}</option>
                          </select>
                        </label>
                      </div>

                      <div className="pair">
                        <label>
                          {ui.safeCapLabel}
                          <input
                            type="number"
                            dir="ltr"
                            min={LIMITS.minSafeCap}
                            max={LIMITS.maxSafeCap}
                            step="500000"
                            placeholder={ui.safeCapPlaceholder}
                            value={safe.valuationCap}
                            onChange={(e) =>
                              updateSafe(safe.id, { valuationCap: e.target.value })
                            }
                          />
                        </label>
                        <label>
                          {ui.safeDiscountLabel}
                          <input
                            type="number"
                            dir="ltr"
                            min={LIMITS.minDiscountPct}
                            max={LIMITS.maxDiscountPct}
                            step="1"
                            value={safe.discountPct}
                            onChange={(e) =>
                              updateSafe(safe.id, { discountPct: e.target.value })
                            }
                          />
                        </label>
                      </div>

                      <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                        <label className="row" style={{ gap: '0.45rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={safe.proRata}
                            onChange={(e) => updateSafe(safe.id, { proRata: e.target.checked })}
                          />
                          <span>{ui.safeProRataLabel}</span>
                        </label>

                        {(inheritedCap || inheritedDisc) && (
                          <span
                            className="meta"
                            style={{ color: COLORS.safes, fontWeight: 600 }}
                          >
                            {ui.mfnInheritedBadge}
                            {inheritedCap && resolved?.resolvedCap !== null
                              ? `: ${formatCompactMoney(lang, resolved!.resolvedCap!)} (${ui.mfnInheritedFromPrefix} ${inheritedCap})`
                              : ''}
                            {inheritedDisc && resolved
                              ? ` · ${formatPercent(lang, resolved.resolvedDiscountPct / 100)} (${ui.mfnInheritedFromPrefix} ${inheritedDisc})`
                              : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              className="btn"
              disabled={form.safes.length >= LIMITS.maxSafes}
              onClick={addSafe}
            >
              <IconPlus size={18} aria-hidden />
              {ui.addSafe}
            </button>
          </div>

          <div className="panel stack">
            <h2>{ui.roundInputsTitle}</h2>

            <div className="pair">
              <label>
                {ui.founderSharesLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={LIMITS.minFounderShares}
                  max={LIMITS.maxFounderShares}
                  step="100000"
                  value={form.founderShares}
                  onChange={(e) => {
                    setActivePreset(null);
                    setForm((prev) => ({ ...prev, founderShares: e.target.value }));
                  }}
                />
              </label>
              <label>
                {ui.existingPoolSharesLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  max={LIMITS.maxFounderShares}
                  step="100000"
                  value={form.existingOptionPoolShares}
                  onChange={(e) => {
                    setActivePreset(null);
                    setForm((prev) => ({ ...prev, existingOptionPoolShares: e.target.value }));
                  }}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.seriesAPreMoneyLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={LIMITS.minSeriesAPreMoney}
                  max={LIMITS.maxSeriesAPreMoney}
                  step="1000000"
                  value={form.seriesAPreMoney}
                  onChange={(e) => {
                    setActivePreset(null);
                    setForm((prev) => ({ ...prev, seriesAPreMoney: e.target.value }));
                  }}
                />
              </label>
              <label>
                {ui.seriesARaisedLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={LIMITS.minSeriesARaised}
                  max={LIMITS.maxSeriesARaised}
                  step="500000"
                  value={form.seriesARaised}
                  onChange={(e) => {
                    setActivePreset(null);
                    setForm((prev) => ({ ...prev, seriesARaised: e.target.value }));
                  }}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.targetPoolPctLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={LIMITS.minTargetPoolPct}
                  max={LIMITS.maxTargetPoolPct}
                  step="1"
                  value={form.targetOptionPoolPct}
                  onChange={(e) => {
                    setActivePreset(null);
                    setForm((prev) => ({ ...prev, targetOptionPoolPct: e.target.value }));
                  }}
                />
              </label>
              <label>
                {ui.optionPoolModeLabel}
                <select
                  value={form.optionPoolMode}
                  onChange={(e) => {
                    setActivePreset(null);
                    setForm((prev) => ({
                      ...prev,
                      optionPoolMode: e.target.value as OptionPoolMode,
                    }));
                  }}
                >
                  <option value="pre-money">{ui.poolModePreMoney}</option>
                  <option value="post-money">{ui.poolModePostMoney}</option>
                </select>
              </label>
            </div>

            <div className="row" style={{ gap: '0.45rem', alignItems: 'flex-start' }}>
              <IconArrowsShuffle
                size={18}
                aria-hidden
                style={{ flexShrink: 0, marginTop: '2px', opacity: 0.75 }}
              />
              <span className="meta">
                {form.optionPoolMode === 'pre-money'
                  ? ui.poolModeHelpPre
                  : ui.poolModeHelpPost}
              </span>
            </div>
          </div>
        </div>

        <div className="stack">
          {calc.ok && (
            <>
              <div className="panel stack" aria-live="polite">
                <h2>{ui.summaryTitle}</h2>
                <div className="pair">
                  <div className="stack" style={{ gap: '0.15rem' }}>
                    <span className="meta">{ui.founderOwnershipLabel}</span>
                    <span className="stat" dir="ltr">
                      {formatPct2(lang, calc.data.founderOwnershipPct)}
                    </span>
                  </div>
                  <div className="stack" style={{ gap: '0.15rem' }}>
                    <span className="meta">{ui.seriesAPriceLabel}</span>
                    <span className="stat" dir="ltr">
                      {formatMoney(lang, calc.data.seriesAPrice, 4)}
                    </span>
                  </div>
                </div>

                <div className="stack" style={{ gap: '0.35rem' }}>
                  <div className="row">
                    <span>{ui.postMoneyValLabel}</span>
                    <strong dir="ltr">{formatMoney(lang, calc.data.postMoneyValuation)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.founderDilutionLabel}</span>
                    <strong dir="ltr">{formatPct2(lang, calc.data.founderDilutionPct)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.totalSafeRaisedLabel}</span>
                    <strong dir="ltr">{formatMoney(lang, calc.data.totalSafeRaised)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.newPoolSharesLabel}</span>
                    <strong dir="ltr">{formatInt(lang, calc.data.newOptionPoolShares)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.totalSharesLabel}</span>
                    <strong dir="ltr">{formatInt(lang, calc.data.totalShares)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.poolSavingsLabel}</span>
                    <strong dir="ltr">
                      {calc.data.poolModeComparison.founderPctSavedWithPostMoneyPool >= 0
                        ? '+'
                        : ''}
                      {formatNumber(
                        lang,
                        calc.data.poolModeComparison.founderPctSavedWithPostMoneyPool * 100,
                        { minimumFractionDigits: 2, maximumFractionDigits: 2 },
                      )}{' '}
                      {ui.poolSavingsUnit}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="panel stack">
                <h3>{ui.donutChartTitle}</h3>
                <DonutChart data={calc.data} lang={lang} ui={ui} />
              </div>

              <div className="panel stack">
                <h3>{ui.comparisonChartTitle}</h3>
                <ComparisonChart data={calc.data} lang={lang} ui={ui} />
              </div>
            </>
          )}
        </div>
      </div>

      {calc.ok && (
        <>
          <div className="panel stack">
            <h2>{ui.capTableTitle}</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colStakeholder}</th>
                    <th>{ui.colType}</th>
                    <th>{ui.colInvested}</th>
                    <th>{ui.colPreSeriesA}</th>
                    <th>{ui.colEffectivePrice}</th>
                    <th>{ui.colTrigger}</th>
                    <th>{ui.colShares}</th>
                    <th>{ui.colOwnership}</th>
                    <th>{ui.colProRata}</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.data.rows.map((row) => {
                    const resolved = row.kind === 'safe' ? resolvedById.get(row.id) : undefined;
                    const stakeholder =
                      row.kind === 'founders'
                        ? ui.foundersLabel
                        : row.kind === 'series-a'
                          ? ui.seriesALabel
                          : row.kind === 'option-pool'
                            ? ui.optionPoolLabel
                            : row.name;
                    const typeText =
                      row.kind === 'founders'
                        ? ui.typeFounders
                        : row.kind === 'series-a'
                          ? ui.typeSeriesA
                          : row.kind === 'option-pool'
                            ? ui.typeOptionPool
                            : safeTypeLabel(row.safeType ?? 'post-money');
                    return (
                      <tr key={row.id}>
                        <td>
                          <strong>{stakeholder}</strong>
                          {row.inheritedMfn && (
                            <div className="meta" style={{ color: COLORS.safes }}>
                              {ui.mfnInheritedBadge}
                            </div>
                          )}
                        </td>
                        <td>{typeText}</td>
                        <td dir="ltr">
                          {row.invested > 0 ? formatMoney(lang, row.invested) : '—'}
                        </td>
                        <td dir="ltr">
                          {resolved ? formatPct2(lang, resolved.preSeriesAOwnershipPct) : '—'}
                        </td>
                        <td dir="ltr">
                          {row.effectivePrice !== null
                            ? formatMoney(lang, row.effectivePrice, 4)
                            : '—'}
                        </td>
                        <td>{row.trigger ? triggerLabel(row.trigger) : '—'}</td>
                        <td dir="ltr">{formatInt(lang, row.shares)}</td>
                        <td dir="ltr">
                          <strong>{formatPct2(lang, row.ownershipPct)}</strong>
                        </td>
                        <td dir="ltr">
                          {row.kind === 'safe' && row.proRata
                            ? `${ui.proRataFlag} (${formatCompactMoney(lang, resolved?.proRataNextRoundAmount ?? 0)})`
                            : row.kind === 'safe'
                              ? ui.proRataNone
                              : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel stack">
            <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
              <h2>{ui.waterfallTitle}</h2>
              <strong dir="ltr">{formatCompactMoney(lang, form.exitValuation)}</strong>
            </div>

            <label className="range">
              <span className="row">
                <span>{ui.waterfallSliderLabel}</span>
                <strong dir="ltr">{formatMoney(lang, form.exitValuation)}</strong>
              </span>
              <input
                type="range"
                aria-label={ui.waterfallSliderLabel}
                min={0}
                max={100}
                step={1}
                value={sliderPos}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    exitValuation: exitSliderToValuation(Number(e.target.value)),
                  }))
                }
              />
            </label>

            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {EXIT_PRESETS.map((val) => (
                <button
                  key={val}
                  type="button"
                  className={form.exitValuation === val ? 'btn primary' : 'btn'}
                  dir="ltr"
                  onClick={() => setForm((prev) => ({ ...prev, exitValuation: val }))}
                >
                  {formatCompactMoney(lang, val)}
                </button>
              ))}
            </div>

            <div className="row" style={{ gap: '0.45rem', alignItems: 'flex-start' }}>
              <IconInfoCircle
                size={18}
                aria-hidden
                style={{ flexShrink: 0, marginTop: '2px', opacity: 0.8 }}
              />
              <span className="meta">
                {calc.data.waterfall.isPariPassu
                  ? ui.waterfallStatusPariPassu
                  : calc.data.waterfall.allConverted
                    ? ui.waterfallStatusAllConverted
                    : ui.waterfallStatusMixedPref}
              </span>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colStakeholder}</th>
                    <th>{ui.colEntryPrice}</th>
                    <th>{ui.colDecision}</th>
                    <th>{ui.colExitProceeds}</th>
                    <th>{ui.colMoic}</th>
                  </tr>
                </thead>
                <tbody>
                  {calc.data.waterfall.rows.map((wf) => {
                    const name =
                      wf.kind === 'founders'
                        ? ui.foundersLabel
                        : wf.kind === 'series-a'
                          ? ui.seriesALabel
                          : wf.kind === 'option-pool'
                            ? ui.optionPoolLabel
                            : wf.name;
                    return (
                      <tr key={wf.id}>
                        <td>
                          <strong>{name}</strong>
                        </td>
                        <td dir="ltr">
                          {wf.entryPrice !== null
                            ? formatMoney(lang, wf.entryPrice, 4)
                            : '—'}
                        </td>
                        <td>{decisionLabel(wf.decision)}</td>
                        <td dir="ltr">
                          <strong>{formatMoney(lang, wf.proceeds)}</strong>
                        </td>
                        <td dir="ltr">{wf.moic !== null ? formatMoic(lang, wf.moic) : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className="meta">{ui.waterfallNote}</p>
          </div>

          <div className="panel stack">
            <h3>{ui.exportTitle}</h3>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              <Copy text={summaryText} common={common}>
                {ui.copySummary}
              </Copy>
              <Download
                common={common}
                text={csvText}
                name="safe-cap-table.csv"
                type="text/csv"
              />
            </div>
            <p className="meta">{ui.formulaNote}</p>
            <p className="meta">{ui.disclaimer}</p>
          </div>
        </>
      )}
    </div>
  );
}
