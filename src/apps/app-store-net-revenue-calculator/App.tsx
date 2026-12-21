import { useId, useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCalculator,
  IconChevronDown,
  IconChevronUp,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconWorld,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  buildCsvReport,
  buildMarkdownSummary,
  calculateStoreRevenue,
  DEFAULT_INPUT,
  PRESET_ORDER,
  PRESETS,
  SBP_THRESHOLD_USD,
  TAX_PRESET_ORDER,
  TAX_PRESETS,
  validateInput,
  WEB_FEE_PRESETS,
  type CalculationResult,
  type CalculatorInput,
  type PeriodBreakdown,
  type PeriodView,
  type PresetId,
  type RevenueStream,
  type StoreId,
  type TaxPresetId,
  type WebFeePresetId,
} from './storeFees';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'crossover-sub': 'presetCrossoverSub',
  'indie-paid': 'presetIndiePaid',
  'indie-sub-eu': 'presetIndieSubEu',
  'scale-30': 'presetScale30',
};

const TAX_PRESET_LABEL_KEYS: Record<TaxPresetId, string> = {
  us: 'taxPresetUs',
  eu: 'taxPresetEu',
  uk: 'taxPresetUk',
  jp: 'taxPresetJp',
  vn: 'taxPresetVn',
  au: 'taxPresetAu',
  custom: 'taxPresetCustom',
};

const STORE_LABEL_KEYS: Record<StoreId, string> = {
  apple: 'storeApple',
  google: 'storeGoogle',
  web: 'storeWeb',
};

const STORE_COLORS: Record<StoreId, string> = {
  apple: '#2563eb',
  google: '#16a34a',
  web: '#9333ea',
};

function fmtUsd(lang: AppProps['lang'], value: number, digits = 2): string {
  return formatNumber(lang, value, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtUsdCompact(lang: AppProps['lang'], value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${formatNumber(lang, abs / 1_000_000, { maximumFractionDigits: abs >= 10_000_000 ? 0 : 2 })}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${formatNumber(lang, abs / 1_000, { maximumFractionDigits: abs >= 100_000 ? 0 : 1 })}k`;
  }
  return fmtUsd(lang, value, 0);
}

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function fmtPctDec(lang: AppProps['lang'], pctValue: number, digits = 2): string {
  return formatNumber(lang, pctValue / 100, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function parseFinite(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

type FormStrings = {
  unitPrice: string;
  monthlyUnits: string;
  taxRatePct: string;
  webFeePct: string;
  webFixedFee: string;
  targetNetPerSale: string;
  euAnnualFirstInstalls: string;
  euCtfPerInstallUsd: string;
};

function toFormStrings(input: CalculatorInput): FormStrings {
  return {
    unitPrice: String(input.unitPrice),
    monthlyUnits: String(input.monthlyUnits),
    taxRatePct: String(input.taxRatePct),
    webFeePct: String(input.webFeePct),
    webFixedFee: String(input.webFixedFee),
    targetNetPerSale: String(input.targetNetPerSale),
    euAnnualFirstInstalls: String(input.euAnnualFirstInstalls),
    euCtfPerInstallUsd: String(input.euCtfPerInstallUsd),
  };
}

function WaterfallSvg({
  lang,
  period,
  ui,
}: {
  lang: AppProps['lang'];
  period: PeriodBreakdown;
  ui: Record<string, string>;
}) {
  const width = 620;
  const height = 250;
  const padLeft = 64;
  const padRight = 18;
  const padTop = 32;
  const padBottom = 46;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const steps: Array<{
    key: string;
    label: string;
    start: number;
    end: number;
    delta: number;
    color: string;
    isTotal?: boolean;
  }> = [
    {
      key: 'gross',
      label: ui.wfGross,
      start: 0,
      end: period.consumerGross,
      delta: period.consumerGross,
      color: '#3b82f6',
      isTotal: true,
    },
    {
      key: 'refunds',
      label: ui.wfRefunds,
      start: period.consumerGross,
      end: period.consumerGross - period.refundsTotal,
      delta: -period.refundsTotal,
      color: '#f59e0b',
    },
    {
      key: 'taxes',
      label: ui.wfTaxes,
      start: period.consumerGross - period.refundsTotal,
      end: period.consumerGross - period.refundsTotal - period.taxesRemitted,
      delta: -period.taxesRemitted,
      color: '#8b5cf6',
    },
    {
      key: 'fees',
      label: ui.wfFees,
      start: period.consumerGross - period.refundsTotal - period.taxesRemitted,
      end: period.consumerGross - period.refundsTotal - period.taxesRemitted - period.commissionFee,
      delta: -period.commissionFee,
      color: '#ef4444',
    },
  ];

  if (period.extraFee > 0.01) {
    const afterComm = period.consumerGross - period.refundsTotal - period.taxesRemitted - period.commissionFee;
    steps.push({
      key: 'extra',
      label: ui.wfExtra,
      start: afterComm,
      end: period.netPayout,
      delta: -period.extraFee,
      color: '#ec4899',
    });
  }

  steps.push({
    key: 'net',
    label: ui.wfNet,
    start: 0,
    end: Math.max(0, period.netPayout),
    delta: period.netPayout,
    color: '#16a34a',
    isTotal: true,
  });

  const maxVal = Math.max(1, period.consumerGross);
  const yScale = (v: number) => padTop + innerH - (Math.max(0, Math.min(maxVal, v)) / maxVal) * innerH;
  const slotW = innerW / steps.length;
  const barW = Math.min(64, slotW * 0.62);

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <svg
      role="img"
      aria-label={ui.waterfallSvgAria}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible', direction: 'ltr' }}
    >
      {ticks.map((t) => {
        const y = yScale(maxVal * t);
        return (
          <g key={t}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y}
              y2={y}
              stroke="currentColor"
              strokeOpacity={0.12}
              strokeDasharray={t === 0 ? undefined : '3 3'}
            />
            <text
              x={padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fontSize={11}
              fill="currentColor"
              opacity={0.7}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtUsdCompact(lang, maxVal * t)}
            </text>
          </g>
        );
      })}

      {steps.map((s, idx) => {
        const cx = padLeft + slotW * idx + slotW / 2;
        const x = cx - barW / 2;
        const topVal = Math.max(s.start, s.end);
        const botVal = Math.min(s.start, s.end);
        const yTop = yScale(topVal);
        const yBot = yScale(botVal);
        const barH = Math.max(2, yBot - yTop);
        const nextStep = steps[idx + 1];
        const connectorY = yScale(s.end);
        const labelText = s.isTotal
          ? fmtUsdCompact(lang, s.delta)
          : s.delta === 0
            ? fmtUsdCompact(lang, 0)
            : `-${fmtUsdCompact(lang, Math.abs(s.delta))}`;

        return (
          <g key={s.key}>
            {nextStep && !nextStep.isTotal && (
              <line
                x1={x + barW}
                x2={padLeft + slotW * (idx + 1) + slotW / 2 - barW / 2}
                y1={connectorY}
                y2={connectorY}
                stroke="currentColor"
                strokeOpacity={0.35}
                strokeDasharray="3 3"
              />
            )}
            <rect
              x={x}
              y={yTop}
              width={barW}
              height={barH}
              rx={5}
              fill={s.color}
              fillOpacity={0.88}
            />
            <text
              x={cx}
              y={Math.max(14, yTop - 7)}
              textAnchor="middle"
              fontSize={11}
              fontWeight={600}
              fill="currentColor"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {labelText}
            </text>
            <text
              x={cx}
              y={height - padBottom + 18}
              textAnchor="middle"
              fontSize={11}
              fill="currentColor"
              opacity={0.85}
            >
              {s.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function FeeCurveSvg({
  lang,
  result,
  currentAnnualBase,
  ui,
}: {
  lang: AppProps['lang'];
  result: CalculationResult;
  currentAnnualBase: number;
  ui: Record<string, string>;
}) {
  const width = 620;
  const height = 250;
  const padLeft = 52;
  const padRight = 22;
  const padTop = 30;
  const padBottom = 46;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const maxX = 2_000_000;
  const allRates = result.feeCurve.flatMap((pt) => [pt.appleRatePct, pt.googleRatePct, pt.webRatePct]);
  const rawMaxY = Math.max(35, ...allRates.filter((v) => Number.isFinite(v) && v <= 100));
  const maxY = Math.min(60, Math.ceil(rawMaxY / 5) * 5);

  const xScale = (v: number) => padLeft + (Math.max(0, Math.min(maxX, v)) / maxX) * innerW;
  const yScale = (pct: number) => padTop + innerH - (Math.max(0, Math.min(maxY, pct)) / maxY) * innerH;

  const buildPath = (picker: (pt: CalculationResult['feeCurve'][number]) => number) =>
    result.feeCurve
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xScale(pt.annualBaseUsd).toFixed(1)} ${yScale(picker(pt)).toFixed(1)}`)
      .join(' ');

  const xTicks = [0, 500_000, 1_000_000, 1_500_000, 2_000_000];
  const yTicks = [0, 10, 15, 20, 30].filter((t) => t <= maxY);
  if (maxY > 30 && !yTicks.includes(maxY)) yTicks.push(maxY);

  const thresholdX = xScale(SBP_THRESHOLD_USD);
  const clampedCurrent = Math.max(0, Math.min(maxX, currentAnnualBase));
  const currentX = xScale(clampedCurrent);

  return (
    <svg
      role="img"
      aria-label={ui.curveSvgAria}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible', direction: 'ltr' }}
    >
      {yTicks.map((t) => {
        const y = yScale(t);
        return (
          <g key={t}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y}
              y2={y}
              stroke="currentColor"
              strokeOpacity={t === 15 || t === 30 ? 0.2 : 0.1}
              strokeDasharray={t === 0 ? undefined : '3 3'}
            />
            <text
              x={padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fontSize={11}
              fill="currentColor"
              opacity={0.7}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatPercent(lang, t / 100)}
            </text>
          </g>
        );
      })}

      {xTicks.map((t) => {
        const x = xScale(t);
        return (
          <text
            key={t}
            x={x}
            y={height - padBottom + 18}
            textAnchor="middle"
            fontSize={11}
            fill="currentColor"
            opacity={0.7}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {t === 0 ? '$0' : fmtUsdCompact(lang, t)}
          </text>
        );
      })}

      <text
        x={padLeft + innerW / 2}
        y={height - 8}
        textAnchor="middle"
        fontSize={11}
        fill="currentColor"
        opacity={0.75}
      >
        {ui.curveAxisX}
      </text>

      {/* $1M Threshold line */}
      <line
        x1={thresholdX}
        x2={thresholdX}
        y1={padTop - 4}
        y2={padTop + innerH}
        stroke="#f59e0b"
        strokeWidth={1.6}
        strokeDasharray="5 4"
      />
      <text
        x={thresholdX}
        y={padTop - 10}
        textAnchor="middle"
        fontSize={11}
        fontWeight={600}
        fill="#d97706"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {ui.curveThresholdLabel}
      </text>

      {/* Curves */}
      <path d={buildPath((p) => p.appleRatePct)} fill="none" stroke={STORE_COLORS.apple} strokeWidth={2.5} />
      <path d={buildPath((p) => p.googleRatePct)} fill="none" stroke={STORE_COLORS.google} strokeWidth={2.5} strokeDasharray="6 3" />
      <path d={buildPath((p) => p.webRatePct)} fill="none" stroke={STORE_COLORS.web} strokeWidth={2.5} />

      {/* Current position marker */}
      <line
        x1={currentX}
        x2={currentX}
        y1={padTop}
        y2={padTop + innerH}
        stroke="currentColor"
        strokeOpacity={0.35}
        strokeWidth={1.2}
      />
      <circle
        cx={currentX}
        cy={yScale(result.stores.apple.annual.effectiveTakeRatePct)}
        r={4.5}
        fill={STORE_COLORS.apple}
        stroke="#ffffff"
        strokeWidth={1.5}
      />
      <circle
        cx={currentX}
        cy={yScale(result.stores.google.annual.effectiveTakeRatePct)}
        r={4.5}
        fill={STORE_COLORS.google}
        stroke="#ffffff"
        strokeWidth={1.5}
      />
      <circle
        cx={currentX}
        cy={yScale(result.stores.web.annual.effectiveTakeRatePct)}
        r={4.5}
        fill={STORE_COLORS.web}
        stroke="#ffffff"
        strokeWidth={1.5}
      />
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;

  const [activePreset, setActivePreset] = useState<PresetId>('crossover-sub');
  const [input, setInput] = useState<CalculatorInput>(DEFAULT_INPUT);
  const [form, setForm] = useState<FormStrings>(() => toFormStrings(DEFAULT_INPUT));
  const [periodView, setPeriodView] = useState<PeriodView>('annual');
  const [waterfallStore, setWaterfallStore] = useState<StoreId>('apple');
  const [showSchedule, setShowSchedule] = useState(false);
  const [showEu, setShowEu] = useState(false);

  const errors = useMemo(() => validateInput(input), [input]);
  const isValid = errors.length === 0;

  const result = useMemo(
    () => (isValid ? calculateStoreRevenue(input) : null),
    [input, isValid],
  );

  const applyPreset = (presetId: PresetId) => {
    const next: CalculatorInput = { ...DEFAULT_INPUT, ...PRESETS[presetId] };
    setActivePreset(presetId);
    setInput(next);
    setForm(toFormStrings(next));
  };

  const updateNumericField = (
    key: keyof FormStrings,
    raw: string,
    extra?: Partial<CalculatorInput>,
  ) => {
    setForm((prev) => ({ ...prev, [key]: raw }));
    setInput((prev) => ({ ...prev, [key]: parseFinite(raw), ...extra }));
  };

  const selectTaxPreset = (preset: TaxPresetId) => {
    const spec = TAX_PRESETS[preset];
    setInput((prev) => ({
      ...prev,
      taxPreset: preset,
      taxRatePct: preset === 'custom' ? prev.taxRatePct : spec.ratePct,
      taxMode: preset === 'custom' ? prev.taxMode : spec.mode,
    }));
    if (preset !== 'custom') {
      setForm((prev) => ({ ...prev, taxRatePct: String(spec.ratePct) }));
    }
  };

  const selectWebPreset = (preset: WebFeePresetId) => {
    if (preset === 'custom') {
      setInput((prev) => ({ ...prev, webFeePreset: 'custom' }));
      return;
    }
    const spec = WEB_FEE_PRESETS[preset];
    setInput((prev) => ({
      ...prev,
      webFeePreset: preset,
      webFeePct: spec.pct,
      webFixedFee: spec.fixed,
    }));
    setForm((prev) => ({
      ...prev,
      webFeePct: String(spec.pct),
      webFixedFee: String(spec.fixed),
    }));
  };

  const csvReport = useMemo(
    () => (result ? buildCsvReport(result, input, periodView) : ''),
    [result, input, periodView],
  );

  const markdownSummary = useMemo(
    () => (result ? buildMarkdownSummary(result, input, periodView) : ''),
    [result, input, periodView],
  );

  const storeIds: StoreId[] = ['apple', 'google', 'web'];

  return (
    <div className="stack" dir={dir}>
      {/* Preset & period controls bar */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <IconSparkles size={15} aria-hidden />
              {ui.presetsLabel}
            </span>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
              {PRESET_ORDER.map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  className={`btn ${activePreset === presetId ? 'primary' : ''}`}
                  aria-pressed={activePreset === presetId}
                  onClick={() => applyPreset(presetId)}
                >
                  {ui[PRESET_LABEL_KEYS[presetId]]}
                </button>
              ))}
            </div>
          </div>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <div role="tablist" aria-label={ui.periodViewLabel} className="actions" style={{ gap: '0.35rem' }}>
              <button
                type="button"
                role="tab"
                aria-selected={periodView === 'annual'}
                className={`btn ${periodView === 'annual' ? 'primary' : ''}`}
                onClick={() => setPeriodView('annual')}
              >
                {ui.periodAnnual}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={periodView === 'monthly'}
                className={`btn ${periodView === 'monthly' ? 'primary' : ''}`}
                onClick={() => setPeriodView('monthly')}
              >
                {ui.periodMonthly}
              </button>
            </div>
            <button type="button" className="btn" onClick={() => applyPreset(activePreset)}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetDefaults}
            </button>
          </div>
        </div>
      </section>

      {errors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)' }}>
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden />
            <strong>{ui.fixErrorsTitle}</strong>
          </div>
          <ul style={{ margin: '0.5rem 0 0', paddingInlineStart: '1.25rem' }}>
            {errors.map((errKey) => (
              <li key={errKey}>{ui[errKey]}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main split workbench */}
      <div className="split">
        {/* Left: Inputs */}
        <div className="stack">
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.inputsHeading}
            </h2>

            <div className="pair">
              <label htmlFor={`${uid}-price`}>
                <span>{ui.unitPriceLabel}</span>
                <input
                  id={`${uid}-price`}
                  type="number"
                  min={BOUNDS.minPrice}
                  max={BOUNDS.maxPrice}
                  step="0.01"
                  value={form.unitPrice}
                  onChange={(e) => updateNumericField('unitPrice', e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-units`}>
                <span>{ui.monthlyUnitsLabel}</span>
                <input
                  id={`${uid}-units`}
                  type="number"
                  min={BOUNDS.minMonthlyUnits}
                  max={BOUNDS.maxMonthlyUnits}
                  step={100}
                  value={form.monthlyUnits}
                  onChange={(e) => updateNumericField('monthlyUnits', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-stream`}>
                <span>{ui.revenueStreamLabel}</span>
                <select
                  id={`${uid}-stream`}
                  value={input.revenueStream}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      revenueStream: e.target.value as RevenueStream,
                    }))
                  }
                >
                  <option value="paid">{ui.streamPaid}</option>
                  <option value="iap">{ui.streamIap}</option>
                  <option value="subscription">{ui.streamSubscription}</option>
                </select>
              </label>

              <label htmlFor={`${uid}-tier`}>
                <span>{ui.programTierLabel}</span>
                <select
                  id={`${uid}-tier`}
                  value={input.programTier}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      programTier: e.target.value as CalculatorInput['programTier'],
                    }))
                  }
                >
                  <option value="sbp">{ui.tierSbp}</option>
                  <option value="standard">{ui.tierStandard}</option>
                </select>
              </label>
            </div>

            {input.revenueStream === 'subscription' && (
              <div
                className="stack"
                style={{
                  gap: '0.65rem',
                  padding: '0.75rem',
                  borderRadius: '0.6rem',
                  border: '1px solid var(--border, rgba(125,125,125,0.25))',
                }}
              >
                <strong style={{ fontSize: '0.92rem' }}>{ui.subscriptionSplitHeading}</strong>
                <Range
                  label={ui.year2ShareLabel}
                  value={input.year2SharePct}
                  min={0}
                  max={100}
                  step={1}
                  unit="%"
                  onChange={(v) => setInput((prev) => ({ ...prev, year2SharePct: v }))}
                />
                <Range
                  label={ui.renewalRetentionLabel}
                  value={input.annualRenewalRetentionPct}
                  min={0}
                  max={100}
                  step={1}
                  unit="%"
                  onChange={(v) => setInput((prev) => ({ ...prev, annualRenewalRetentionPct: v }))}
                />
                {result && (
                  <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.cohortNote}: <strong>{fmtInt(lang, result.cohort.retainedYear2Payers)}</strong> ·{' '}
                    {ui.cohortAnnualBase}: <strong>{fmtUsd(lang, result.cohort.retainedYear2AnnualNetBase, 0)}</strong>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconWorld size={19} aria-hidden />
              {ui.taxHeading}
            </h2>

            <div className="stack" style={{ gap: '0.4rem' }}>
              <span className="meta">{ui.taxPresetLabel}</span>
              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                {TAX_PRESET_ORDER.map((presetId) => (
                  <button
                    key={presetId}
                    type="button"
                    className={`btn ${input.taxPreset === presetId ? 'primary' : ''}`}
                    aria-pressed={input.taxPreset === presetId}
                    onClick={() => selectTaxPreset(presetId)}
                  >
                    {ui[TAX_PRESET_LABEL_KEYS[presetId]]}
                  </button>
                ))}
              </div>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-tax-mode`}>
                <span>{ui.taxModeLabel}</span>
                <select
                  id={`${uid}-tax-mode`}
                  value={input.taxMode}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      taxPreset: 'custom',
                      taxMode: e.target.value as CalculatorInput['taxMode'],
                    }))
                  }
                >
                  <option value="inclusive">{ui.taxInclusive}</option>
                  <option value="exclusive">{ui.taxExclusive}</option>
                </select>
              </label>

              <label htmlFor={`${uid}-tax-rate`}>
                <span>{ui.taxRateLabel}</span>
                <input
                  id={`${uid}-tax-rate`}
                  type="number"
                  min={BOUNDS.minTaxRatePct}
                  max={BOUNDS.maxTaxRatePct}
                  step="0.5"
                  value={form.taxRatePct}
                  onChange={(e) =>
                    updateNumericField('taxRatePct', e.target.value, { taxPreset: 'custom' })
                  }
                />
              </label>
            </div>

            <Range
              label={ui.refundRateLabel}
              value={input.refundRatePct}
              min={BOUNDS.minRefundRatePct}
              max={BOUNDS.maxRefundRatePct}
              step={0.5}
              unit="%"
              onChange={(v) => setInput((prev) => ({ ...prev, refundRatePct: v }))}
            />

            {result && (
              <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {ui.unitBreakdownLabel}: {ui.unitCustomerPays}{' '}
                <strong>{fmtUsd(lang, result.unit.consumerPrice)}</strong> · {ui.unitTaxPortion}{' '}
                <strong>{fmtUsd(lang, result.unit.taxPerUnit)}</strong> · {ui.unitTaxableBase}{' '}
                <strong>{fmtUsd(lang, result.unit.taxableBase)}</strong>
              </div>
            )}
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconArrowsExchange size={19} aria-hidden />
              {ui.webFeesHeading}
            </h2>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
              <button
                type="button"
                className={`btn ${input.webFeePreset === 'stripe' ? 'primary' : ''}`}
                aria-pressed={input.webFeePreset === 'stripe'}
                onClick={() => selectWebPreset('stripe')}
              >
                {ui.webPresetStripe}
              </button>
              <button
                type="button"
                className={`btn ${input.webFeePreset === 'mor' ? 'primary' : ''}`}
                aria-pressed={input.webFeePreset === 'mor'}
                onClick={() => selectWebPreset('mor')}
              >
                {ui.webPresetMor}
              </button>
              <button
                type="button"
                className={`btn ${input.webFeePreset === 'custom' ? 'primary' : ''}`}
                aria-pressed={input.webFeePreset === 'custom'}
                onClick={() => selectWebPreset('custom')}
              >
                {ui.webPresetCustom}
              </button>
            </div>
            <div className="pair">
              <label htmlFor={`${uid}-web-pct`}>
                <span>{ui.webFeePctLabel}</span>
                <input
                  id={`${uid}-web-pct`}
                  type="number"
                  min={BOUNDS.minWebPct}
                  max={BOUNDS.maxWebPct}
                  step="0.1"
                  value={form.webFeePct}
                  onChange={(e) =>
                    updateNumericField('webFeePct', e.target.value, { webFeePreset: 'custom' })
                  }
                />
              </label>
              <label htmlFor={`${uid}-web-fixed`}>
                <span>{ui.webFixedFeeLabel}</span>
                <input
                  id={`${uid}-web-fixed`}
                  type="number"
                  min={BOUNDS.minWebFixed}
                  max={BOUNDS.maxWebFixed}
                  step="0.05"
                  value={form.webFixedFee}
                  onChange={(e) =>
                    updateNumericField('webFixedFee', e.target.value, { webFeePreset: 'custom' })
                  }
                />
              </label>
            </div>
            <p className="meta" style={{ margin: 0 }}>{ui.webFeePolicyNote}</p>
          </section>

          <section className="panel stack">
            <button
              type="button"
              className="btn"
              style={{ justifyContent: 'space-between', width: '100%' }}
              aria-expanded={showEu}
              onClick={() => setShowEu((prev) => !prev)}
            >
              <span>{ui.euSectionToggle}</span>
              {showEu ? <IconChevronUp size={18} aria-hidden /> : <IconChevronDown size={18} aria-hidden />}
            </button>
            {showEu && (
              <div className="stack" style={{ gap: '0.65rem' }}>
                <label className="row" style={{ gap: '0.6rem', justifyContent: 'flex-start', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={input.enableEuTerms}
                    onChange={(e) => setInput((prev) => ({ ...prev, enableEuTerms: e.target.checked }))}
                  />
                  <span>{ui.euEnableLabel}</span>
                </label>

                {input.enableEuTerms && (
                  <>
                    <Range
                      label={ui.euShareLabel}
                      value={input.euSharePct}
                      min={BOUNDS.minEuSharePct}
                      max={BOUNDS.maxEuSharePct}
                      step={1}
                      unit="%"
                      onChange={(v) => setInput((prev) => ({ ...prev, euSharePct: v }))}
                    />
                    <div className="pair">
                      <label htmlFor={`${uid}-eu-installs`}>
                        <span>{ui.euFirstInstallsLabel}</span>
                        <input
                          id={`${uid}-eu-installs`}
                          type="number"
                          min={BOUNDS.minEuFirstInstalls}
                          max={BOUNDS.maxEuFirstInstalls}
                          step={50000}
                          value={form.euAnnualFirstInstalls}
                          onChange={(e) => updateNumericField('euAnnualFirstInstalls', e.target.value)}
                        />
                      </label>
                      <label htmlFor={`${uid}-eu-ctf`}>
                        <span>{ui.euCtfPerInstallLabel}</span>
                        <input
                          id={`${uid}-eu-ctf`}
                          type="number"
                          min={BOUNDS.minCtfUsd}
                          max={BOUNDS.maxCtfUsd}
                          step="0.01"
                          value={form.euCtfPerInstallUsd}
                          onChange={(e) => updateNumericField('euCtfPerInstallUsd', e.target.value)}
                        />
                      </label>
                    </div>
                    <label className="row" style={{ gap: '0.6rem', justifyContent: 'flex-start', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={input.appleEuUseApplePayment}
                        onChange={(e) =>
                          setInput((prev) => ({ ...prev, appleEuUseApplePayment: e.target.checked }))
                        }
                      />
                      <span>{ui.euApplePaymentLabel}</span>
                    </label>
                    <label className="row" style={{ gap: '0.6rem', justifyContent: 'flex-start', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={input.googleEuAltBilling}
                        onChange={(e) =>
                          setInput((prev) => ({ ...prev, googleEuAltBilling: e.target.checked }))
                        }
                      />
                      <span>{ui.euGoogleAltBillingLabel}</span>
                    </label>
                  </>
                )}
                <p className="meta" style={{ margin: 0 }}>{ui.euDisclaimer}</p>
              </div>
            )}
          </section>
        </div>

        {/* Right: Results */}
        <div className="stack">
          {result && (
            <>
              <section className="panel stack">
                <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                  <IconCalculator size={19} aria-hidden />
                  {ui.resultsHeading}
                </h2>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                    gap: '0.75rem',
                  }}
                >
                  {storeIds.map((id) => {
                    const sb = result.stores[id];
                    const p = periodView === 'annual' ? sb.annual : sb.monthly;
                    const isBest = result.bestStore === id;
                    return (
                      <div
                        key={id}
                        className="stat stack"
                        style={{
                          gap: '0.35rem',
                          borderTop: `3px solid ${STORE_COLORS[id]}`,
                          padding: '0.85rem',
                        }}
                      >
                        <div className="row" style={{ justifyContent: 'space-between', gap: '0.35rem', alignItems: 'center' }}>
                          <strong style={{ fontSize: '0.92rem' }}>{ui[STORE_LABEL_KEYS[id]]}</strong>
                          {isBest && (
                            <span
                              className="meta"
                              style={{
                                fontWeight: 700,
                                color: '#15803d',
                                fontSize: '0.75rem',
                              }}
                            >
                              {ui.bestPayoutBadge}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '1.4rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                          {fmtUsd(lang, p.netPayout, 2)}
                        </div>
                        <span className="meta">{ui.statNetPayout}</span>
                        <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {ui.statEffectiveRate}: <strong>{fmtPctDec(lang, p.effectiveTakeRatePct, 2)}</strong>
                        </div>
                        <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {ui.statKeepOfGross}: <strong>{fmtPctDec(lang, p.keepShareOfGrossPct, 1)}</strong>
                        </div>
                        <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {ui.statTotalFees}: <strong>{fmtUsd(lang, p.totalFees, 0)}</strong>
                        </div>
                        <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {ui.statCrossoverLabel}:{' '}
                          <strong>
                            {sb.crossoverMonth !== null
                              ? `${ui.crossoverMonthPrefix} ${sb.crossoverMonth}`
                              : ui.crossoverNone}
                          </strong>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                    gap: '0.6rem',
                  }}
                >
                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.appleSbpSavingsLabel}</span>
                    <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums', color: '#15803d' }}>
                      {fmtUsd(lang, result.appleSbpAnnualSavings, 0)}
                    </strong>
                  </div>
                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.googleVsAppleLabel}</span>
                    <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                      {result.googleVsAppleAnnualDiff >= 0 ? '+' : ''}
                      {fmtUsd(lang, result.googleVsAppleAnnualDiff, 0)}
                    </strong>
                  </div>
                  <div className="stat" style={{ padding: '0.65rem 0.8rem' }}>
                    <span className="meta">{ui.webVsAppleLabel}</span>
                    <strong style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>
                      {result.webVsAppleAnnualDiff >= 0 ? '+' : ''}
                      {fmtUsd(lang, result.webVsAppleAnnualDiff, 0)}
                    </strong>
                  </div>
                </div>

                <p className="meta" style={{ margin: 0, display: 'flex', gap: '0.4rem', alignItems: 'flex-start' }}>
                  <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                  <span>{ui.thresholdNote}</span>
                </p>
              </section>

              {/* Waterfall chart */}
              <section className="panel stack">
                <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <h2 style={{ margin: 0 }}>{ui.waterfallHeading}</h2>
                  <div className="actions" style={{ gap: '0.35rem', flexWrap: 'wrap' }} role="tablist" aria-label={ui.waterfallStoreLabel}>
                    {storeIds.map((id) => (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={waterfallStore === id}
                        className={`btn ${waterfallStore === id ? 'primary' : ''}`}
                        onClick={() => setWaterfallStore(id)}
                      >
                        {ui[STORE_LABEL_KEYS[id]]}
                      </button>
                    ))}
                  </div>
                </div>
                <WaterfallSvg
                  lang={lang}
                  period={
                    periodView === 'annual'
                      ? result.stores[waterfallStore].annual
                      : result.stores[waterfallStore].monthly
                  }
                  ui={ui}
                />
              </section>

              {/* Effective fee curve SVG */}
              <section className="panel stack">
                <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <h2 style={{ margin: 0 }}>{ui.curveHeading}</h2>
                  <div className="actions" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
                    {storeIds.map((id) => (
                      <span
                        key={id}
                        className="meta"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: 12,
                            height: 3,
                            backgroundColor: STORE_COLORS[id],
                            display: 'inline-block',
                            borderRadius: 2,
                          }}
                        />
                        {ui[STORE_LABEL_KEYS[id]]}
                      </span>
                    ))}
                  </div>
                </div>
                <FeeCurveSvg
                  lang={lang}
                  result={result}
                  currentAnnualBase={result.stores.apple.annual.netProceedsBase}
                  ui={ui}
                />
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {ui.curveYouAreHere}: {fmtUsd(lang, result.stores.apple.annual.netProceedsBase, 0)} (
                  {ui.storeApple}: {fmtPctDec(lang, result.stores.apple.annual.effectiveTakeRatePct, 2)} ·{' '}
                  {ui.storeGoogle}: {fmtPctDec(lang, result.stores.google.annual.effectiveTakeRatePct, 2)} ·{' '}
                  {ui.storeWeb}: {fmtPctDec(lang, result.stores.web.annual.effectiveTakeRatePct, 2)})
                </span>
              </section>
            </>
          )}
        </div>
      </div>

      {result && (
        <>
          {/* Detailed financial breakdown table */}
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconTable size={19} aria-hidden />
              {ui.comparisonTableHeading}
            </h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colMetric}</th>
                    <th style={{ textAlign: 'end' }}>{ui.storeApple}</th>
                    <th style={{ textAlign: 'end' }}>{ui.storeGoogle}</th>
                    <th style={{ textAlign: 'end' }}>{ui.storeWeb}</th>
                  </tr>
                </thead>
                <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {(() => {
                    const a = periodView === 'annual' ? result.stores.apple.annual : result.stores.apple.monthly;
                    const g = periodView === 'annual' ? result.stores.google.annual : result.stores.google.monthly;
                    const w = periodView === 'annual' ? result.stores.web.annual : result.stores.web.monthly;
                    const rows: Array<{ label: string; av: string; gv: string; wv: string; strong?: boolean }> = [
                      { label: ui.rowUnits, av: fmtInt(lang, a.units), gv: fmtInt(lang, g.units), wv: fmtInt(lang, w.units) },
                      { label: ui.rowConsumerGross, av: fmtUsd(lang, a.consumerGross), gv: fmtUsd(lang, g.consumerGross), wv: fmtUsd(lang, w.consumerGross) },
                      { label: ui.rowRefunds, av: fmtUsd(lang, -a.refundsTotal), gv: fmtUsd(lang, -g.refundsTotal), wv: fmtUsd(lang, -w.refundsTotal) },
                      { label: ui.rowTaxes, av: fmtUsd(lang, -a.taxesRemitted), gv: fmtUsd(lang, -g.taxesRemitted), wv: fmtUsd(lang, -w.taxesRemitted) },
                      { label: ui.rowNetBase, av: fmtUsd(lang, a.netProceedsBase), gv: fmtUsd(lang, g.netProceedsBase), wv: fmtUsd(lang, w.netProceedsBase), strong: true },
                      { label: ui.rowCommission, av: fmtUsd(lang, -a.commissionFee), gv: fmtUsd(lang, -g.commissionFee), wv: fmtUsd(lang, -w.commissionFee) },
                      { label: ui.rowExtraFees, av: fmtUsd(lang, -a.extraFee), gv: fmtUsd(lang, -g.extraFee), wv: fmtUsd(lang, -w.extraFee) },
                      { label: ui.rowTotalFees, av: fmtUsd(lang, -a.totalFees), gv: fmtUsd(lang, -g.totalFees), wv: fmtUsd(lang, -w.totalFees) },
                      { label: ui.rowNetPayout, av: fmtUsd(lang, a.netPayout), gv: fmtUsd(lang, g.netPayout), wv: fmtUsd(lang, w.netPayout), strong: true },
                      { label: ui.rowEffectiveRate, av: fmtPctDec(lang, a.effectiveTakeRatePct, 2), gv: fmtPctDec(lang, g.effectiveTakeRatePct, 2), wv: fmtPctDec(lang, w.effectiveTakeRatePct, 2) },
                      { label: ui.rowKeepGross, av: fmtPctDec(lang, a.keepShareOfGrossPct, 2), gv: fmtPctDec(lang, g.keepShareOfGrossPct, 2), wv: fmtPctDec(lang, w.keepShareOfGrossPct, 2) },
                      { label: ui.rowTier1Base, av: fmtUsd(lang, result.stores.apple.tier1AnnualBase, 0), gv: fmtUsd(lang, result.stores.google.tier1AnnualBase, 0), wv: fmtUsd(lang, result.stores.web.tier1AnnualBase, 0) },
                      { label: ui.rowTier2Base, av: fmtUsd(lang, result.stores.apple.tier2AnnualBase, 0), gv: fmtUsd(lang, result.stores.google.tier2AnnualBase, 0), wv: fmtUsd(lang, result.stores.web.tier2AnnualBase, 0) },
                      {
                        label: ui.rowCrossoverMonth,
                        av: result.stores.apple.crossoverMonth ? `${ui.crossoverMonthPrefix} ${result.stores.apple.crossoverMonth}` : ui.crossoverNone,
                        gv: result.stores.google.crossoverMonth ? `${ui.crossoverMonthPrefix} ${result.stores.google.crossoverMonth}` : ui.crossoverNone,
                        wv: ui.crossoverNone,
                      },
                    ];
                    return rows.map((row) => (
                      <tr key={row.label} style={row.strong ? { fontWeight: 700 } : undefined}>
                        <td>{row.label}</td>
                        <td style={{ textAlign: 'end' }}>{row.av}</td>
                        <td style={{ textAlign: 'end' }}>{row.gv}</td>
                        <td style={{ textAlign: 'end' }}>{row.wv}</td>
                      </tr>
                    ));
                  })()}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              className="btn"
              style={{ alignSelf: 'flex-start' }}
              aria-expanded={showSchedule}
              onClick={() => setShowSchedule((prev) => !prev)}
            >
              {ui.scheduleToggle}
              {showSchedule ? <IconChevronUp size={16} aria-hidden /> : <IconChevronDown size={16} aria-hidden />}
            </button>

            {showSchedule && (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colMonth}</th>
                      <th style={{ textAlign: 'end' }}>{ui.colMonthlyBase}</th>
                      <th style={{ textAlign: 'end' }}>{ui.colCumulativeBase}</th>
                      <th style={{ textAlign: 'end' }}>{ui.colAppleFee}</th>
                      <th style={{ textAlign: 'end' }}>{ui.colAppleRate}</th>
                      <th style={{ textAlign: 'end' }}>{ui.colGoogleFee}</th>
                      <th style={{ textAlign: 'end' }}>{ui.colWebFee}</th>
                    </tr>
                  </thead>
                  <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {result.stores.apple.monthlySchedule.map((pt, idx) => {
                      const gPt = result.stores.google.monthlySchedule[idx];
                      const wPt = result.stores.web.monthlySchedule[idx];
                      return (
                        <tr key={pt.month} style={pt.crossedThreshold ? { fontWeight: 700 } : undefined}>
                          <td>
                            {ui.crossoverMonthPrefix} {pt.month}{' '}
                            {pt.crossedThreshold && (
                              <span style={{ color: '#d97706', fontSize: '0.8em' }}>({ui.crossedBadge})</span>
                            )}
                          </td>
                          <td style={{ textAlign: 'end' }}>{fmtUsd(lang, pt.monthlyBase, 0)}</td>
                          <td style={{ textAlign: 'end' }}>{fmtUsd(lang, pt.cumulativeBase, 0)}</td>
                          <td style={{ textAlign: 'end' }}>{fmtUsd(lang, pt.fee, 0)}</td>
                          <td style={{ textAlign: 'end' }}>{fmtPctDec(lang, pt.effectiveRatePct, 2)}</td>
                          <td style={{ textAlign: 'end' }}>{fmtUsd(lang, gPt.fee, 0)}</td>
                          <td style={{ textAlign: 'end' }}>{fmtUsd(lang, wPt.fee, 0)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Reverse Target-Net Price Solver */}
          <section className="panel stack">
            <h2 style={{ margin: 0 }}>{ui.reverseHeading}</h2>
            <p className="meta" style={{ margin: 0 }}>{ui.reverseSubtitle}</p>
            <div style={{ maxWidth: 320 }}>
              <label htmlFor={`${uid}-target-net`}>
                <span>{ui.targetNetLabel}</span>
                <input
                  id={`${uid}-target-net`}
                  type="number"
                  min={BOUNDS.minTargetNet}
                  max={BOUNDS.maxTargetNet}
                  step="0.50"
                  value={form.targetNetPerSale}
                  onChange={(e) => updateNumericField('targetNetPerSale', e.target.value)}
                />
              </label>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colTier}</th>
                    <th style={{ textAlign: 'end' }}>{ui.colFeeRule}</th>
                    <th style={{ textAlign: 'end' }}>{ui.colExactListPrice}</th>
                    <th style={{ textAlign: 'end' }}>{ui.colConsumerPays}</th>
                    <th style={{ textAlign: 'end' }}>{ui.colSuggestedTier}</th>
                    <th style={{ textAlign: 'end' }}>{ui.colExpectedAfterRefund}</th>
                  </tr>
                </thead>
                <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {result.reversePrices.map((row) => (
                    <tr key={row.labelKey}>
                      <td>{ui[row.labelKey]}</td>
                      <td style={{ textAlign: 'end' }}>
                        {fmtPctDec(lang, row.effectiveRatePct, row.store === 'web' ? 1 : 0)}
                        {row.fixedFee > 0 ? ` + ${fmtUsd(lang, row.fixedFee)}` : ''}
                      </td>
                      <td style={{ textAlign: 'end', fontWeight: 700 }}>
                        {fmtUsd(lang, row.listPriceNeeded)}
                      </td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, row.consumerPriceNeeded)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, row.suggestedTierPrice)}</td>
                      <td style={{ textAlign: 'end' }}>{fmtUsd(lang, row.expectedNetAfterRefunds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Export panel */}
          <section className="panel stack">
            <h2 style={{ margin: 0 }}>{ui.exportHeading}</h2>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <Copy text={markdownSummary} common={common}>
                {ui.copyMarkdownBtn}
              </Copy>
              <Copy text={csvReport} common={common}>
                {ui.copyCsvBtn}
              </Copy>
              <Download
                common={common}
                text={csvReport}
                name="app-store-net-revenue-report.csv"
                type="text/csv"
              />
            </div>
            <span className="meta">{ui.downloadCsvHint}</span>
            <pre className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
              {markdownSummary}
            </pre>
          </section>
        </>
      )}
    </div>
  );
}
