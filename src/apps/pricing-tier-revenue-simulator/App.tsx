import { useMemo, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
  IconCircleCheck,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  buildCsvReport,
  buildMarkdownSummary,
  cloneTiers,
  createNewTier,
  DEFAULT_LEVERS,
  DEFAULT_TIERS,
  MAX_TIERS,
  MIN_TIERS,
  PRESET_ORDER,
  PRESETS,
  simulatePricing,
  validateSimulationInput,
  type PresetId,
  type PricingTier,
  type ReportLabels,
  type ScenarioLevers,
  type SnapshotResult,
} from './pricingSim';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  'default-trio': 'presetDefaultTrio',
  'annual-push': 'presetAnnualPush',
  'price-lift': 'presetPriceLift',
  'enterprise-mix': 'presetEnterpriseMix',
};

const COLOR_MONTHLY = '#2563eb';
const COLOR_ANNUAL = '#16a34a';
const COLOR_BASELINE = '#64748b';
const COLOR_SCENARIO = '#2563eb';
const COLOR_RECOGNIZED = '#f59e0b';

function fmtTemplate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

function fmtUsd(lang: AppProps['lang'], value: number, digits = 0): string {
  return formatNumber(lang, value, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSignedUsd(lang: AppProps['lang'], value: number, digits = 0): string {
  const formatted = fmtUsd(lang, Math.abs(value), digits);
  if (Math.abs(value) < 0.005) return formatted;
  return value > 0 ? `+${formatted}` : `-${formatted}`;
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

function fmtPct(lang: AppProps['lang'], pctValue: number, digits = 1): string {
  return formatNumber(lang, pctValue / 100, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtSignedPct(lang: AppProps['lang'], pctValue: number, digits = 1): string {
  const formatted = fmtPct(lang, Math.abs(pctValue), digits);
  if (Math.abs(pctValue) < 0.005) return formatted;
  return pctValue > 0 ? `+${formatted}` : `-${formatted}`;
}

function fmtSignedPp(lang: AppProps['lang'], value: number, unitPp: string, digits = 1): string {
  const num = formatNumber(lang, Math.abs(value), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  const sign = Math.abs(value) < 0.005 ? '' : value > 0 ? '+' : '-';
  return `${sign}${num} ${unitPp}`;
}

function parseFinite(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

type TierChartMode = 'scenario' | 'baseline';

function TierRevenueStackedSvg({
  lang,
  snapshot,
  ui,
  activeIndex,
  onSelectIndex,
}: {
  lang: AppProps['lang'];
  snapshot: SnapshotResult;
  ui: Record<string, string>;
  activeIndex: number | null;
  onSelectIndex: (idx: number | null) => void;
}) {
  const width = 620;
  const height = 250;
  const padLeft = 66;
  const padRight = 20;
  const padTop = 30;
  const padBottom = 50;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const totals: number[] = snapshot.tiers.map((t) => t.totalMrr);
  const rawMax = Math.max(100, ...totals);
  const maxVal = rawMax * 1.15;

  const yScale = (v: number) => padTop + innerH - (Math.max(0, Math.min(maxVal, v)) / maxVal) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const slotW = innerW / Math.max(1, snapshot.tiers.length);
  const barW = Math.min(76, slotW * 0.56);

  return (
    <svg
      role="img"
      aria-label={ui.chartTierSvgAria}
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
              strokeOpacity={t === 0 ? 0.25 : 0.12}
              strokeDasharray={t === 0 ? undefined : '3 3'}
            />
            <text
              x={padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fontSize={11}
              fill="currentColor"
              opacity={0.72}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtUsdCompact(lang, maxVal * t)}
            </text>
          </g>
        );
      })}

      {snapshot.tiers.map((tier, idx) => {
        const cx = padLeft + slotW * idx + slotW / 2;
        const x = cx - barW / 2;
        const monthlyH = Math.max(0, yScale(0) - yScale(tier.monthlyMrr));
        const annualH = Math.max(0, yScale(tier.monthlyMrr) - yScale(tier.totalMrr));
        const yMonthly = yScale(tier.monthlyMrr);
        const yAnnual = yScale(tier.totalMrr);
        const isDimmed = activeIndex !== null && activeIndex !== idx;
        const annualShare = tier.totalMrr > 0 ? Math.round((tier.annualMrr / tier.totalMrr) * 100) : 0;
        const shortName = tier.name.length > 14 ? `${tier.name.slice(0, 12)}..` : tier.name;

        return (
          <g
            key={tier.id}
            opacity={isDimmed ? 0.45 : 1}
            style={{ cursor: 'pointer' }}
            onClick={() => onSelectIndex(activeIndex === idx ? null : idx)}
          >
            {tier.monthlyMrr > 0 && (
              <rect
                x={x}
                y={yMonthly}
                width={barW}
                height={Math.max(1, monthlyH)}
                rx={tier.annualMrr > 0 ? 0 : 4}
                fill={COLOR_MONTHLY}
                fillOpacity={0.9}
              />
            )}
            {tier.annualMrr > 0 && (
              <rect
                x={x}
                y={yAnnual}
                width={barW}
                height={Math.max(1, annualH)}
                rx={4}
                fill={COLOR_ANNUAL}
                fillOpacity={0.9}
              />
            )}
            <text
              x={cx}
              y={Math.max(14, yAnnual - 7)}
              textAnchor="middle"
              fontSize={11}
              fontWeight={600}
              fill="currentColor"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtUsdCompact(lang, tier.totalMrr)}
            </text>
            <text
              x={cx}
              y={height - padBottom + 17}
              textAnchor="middle"
              fontSize={11}
              fontWeight={activeIndex === idx ? 700 : 500}
              fill="currentColor"
            >
              {shortName}
            </text>
            <text
              x={cx}
              y={height - padBottom + 32}
              textAnchor="middle"
              fontSize={10}
              fill="currentColor"
              opacity={0.72}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtTemplate(ui.chartAnnualShareTag, { pct: formatPercent(lang, annualShare / 100) })}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function CashFlow12mSvg({
  lang,
  baseline,
  scenario,
  showRecognized,
  ui,
}: {
  lang: AppProps['lang'];
  baseline: SnapshotResult;
  scenario: SnapshotResult;
  showRecognized: boolean;
  ui: Record<string, string>;
}) {
  const width = 620;
  const height = 250;
  const padLeft = 68;
  const padRight = 22;
  const padTop = 26;
  const padBottom = 42;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const allValues: number[] = [
    ...baseline.projection12m.map((p) => p.cumulativeCash),
    ...scenario.projection12m.map((p) => p.cumulativeCash),
  ];
  if (showRecognized) {
    allValues.push(...scenario.projection12m.map((p) => p.cumulativeRecognized));
  }
  const maxVal = Math.max(100, ...allValues) * 1.1;

  const xScale = (monthIdx: number) => padLeft + (monthIdx / 11) * innerW;
  const yScale = (v: number) => padTop + innerH - (Math.max(0, Math.min(maxVal, v)) / maxVal) * innerH;

  const linePath = (points: readonly number[]) =>
    points.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xScale(i).toFixed(1)} ${yScale(v).toFixed(1)}`).join(' ');

  const areaPath = (points: readonly number[]) => {
    const line = linePath(points);
    const y0 = yScale(0).toFixed(1);
    return `${line} L ${xScale(11).toFixed(1)} ${y0} L ${xScale(0).toFixed(1)} ${y0} Z`;
  };

  const basePoints: number[] = baseline.projection12m.map((p) => p.cumulativeCash);
  const scenPoints: number[] = scenario.projection12m.map((p) => p.cumulativeCash);
  const recPoints: number[] = scenario.projection12m.map((p) => p.cumulativeRecognized);

  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const monthLabels = [1, 3, 6, 9, 12];

  return (
    <svg
      role="img"
      aria-label={ui.chartCashSvgAria}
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
              strokeOpacity={t === 0 ? 0.25 : 0.12}
              strokeDasharray={t === 0 ? undefined : '3 3'}
            />
            <text
              x={padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fontSize={11}
              fill="currentColor"
              opacity={0.72}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtUsdCompact(lang, maxVal * t)}
            </text>
          </g>
        );
      })}

      {monthLabels.map((m) => {
        const x = xScale(m - 1);
        return (
          <text
            key={m}
            x={x}
            y={height - padBottom + 18}
            textAnchor="middle"
            fontSize={11}
            fill="currentColor"
            opacity={0.78}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {`${ui.monthShortPrefix}${m}`}
          </text>
        );
      })}

      {/* Soft fill under scenario curve */}
      <path d={areaPath(scenPoints)} fill={COLOR_SCENARIO} fillOpacity={0.08} />

      {/* Baseline cumulative cash */}
      <path
        d={linePath(basePoints)}
        fill="none"
        stroke={COLOR_BASELINE}
        strokeWidth={2.2}
        strokeDasharray="6 4"
      />

      {/* Optional recognized revenue */}
      {showRecognized && (
        <path
          d={linePath(recPoints)}
          fill="none"
          stroke={COLOR_RECOGNIZED}
          strokeWidth={2}
          strokeDasharray="3 3"
        />
      )}

      {/* Scenario cumulative cash */}
      <path d={linePath(scenPoints)} fill="none" stroke={COLOR_SCENARIO} strokeWidth={2.6} />

      {/* Key endpoint markers: M1 upfront bump and M12 total */}
      <circle cx={xScale(0)} cy={yScale(basePoints[0] ?? 0)} r={4} fill={COLOR_BASELINE} stroke="#fff" strokeWidth={1.3} />
      <circle cx={xScale(0)} cy={yScale(scenPoints[0] ?? 0)} r={4.5} fill={COLOR_SCENARIO} stroke="#fff" strokeWidth={1.5} />
      <circle cx={xScale(11)} cy={yScale(basePoints[11] ?? 0)} r={4} fill={COLOR_BASELINE} stroke="#fff" strokeWidth={1.3} />
      <circle cx={xScale(11)} cy={yScale(scenPoints[11] ?? 0)} r={4.5} fill={COLOR_SCENARIO} stroke="#fff" strokeWidth={1.5} />

      <text
        x={xScale(0) + 8}
        y={Math.max(14, yScale(scenPoints[0] ?? 0) - 8)}
        textAnchor="start"
        fontSize={10.5}
        fontWeight={600}
        fill={COLOR_SCENARIO}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {fmtUsdCompact(lang, scenPoints[0] ?? 0)}
      </text>
      <text
        x={xScale(11) - 6}
        y={Math.max(14, yScale(scenPoints[11] ?? 0) - 9)}
        textAnchor="end"
        fontSize={10.5}
        fontWeight={600}
        fill={COLOR_SCENARIO}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {fmtUsdCompact(lang, scenPoints[11] ?? 0)}
      </text>
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const dir = getLocale(lang).dir;

  const [activePreset, setActivePreset] = useState<PresetId>('default-trio');
  const [tiers, setTiers] = useState<PricingTier[]>(() => cloneTiers(DEFAULT_TIERS));
  const [levers, setLevers] = useState<ScenarioLevers>({ ...DEFAULT_LEVERS });
  const [tierChartMode, setTierChartMode] = useState<TierChartMode>('scenario');
  const [selectedTierIdx, setSelectedTierIdx] = useState<number | null>(null);
  const [showRecognizedLine, setShowRecognizedLine] = useState(true);
  const [showMarkdownPreview, setShowMarkdownPreview] = useState(false);

  const errors = useMemo(() => validateSimulationInput(tiers, levers), [tiers, levers]);
  const isValid = errors.length === 0;

  const result = useMemo(
    () => (isValid ? simulatePricing(tiers, levers) : null),
    [tiers, levers, isValid],
  );

  const applyPreset = (presetId: PresetId) => {
    const preset = PRESETS[presetId];
    setActivePreset(presetId);
    setTiers(cloneTiers(preset.tiers));
    setLevers({ ...preset.levers });
    setSelectedTierIdx(null);
  };

  const resetLevers = () => {
    setLevers({ ...DEFAULT_LEVERS });
  };

  const updateTier = <K extends keyof PricingTier>(index: number, key: K, value: PricingTier[K]) => {
    setTiers((prev) => prev.map((tier, i) => (i === index ? { ...tier, [key]: value } : tier)));
  };

  const addTier = () => {
    if (tiers.length >= MAX_TIERS) return;
    setTiers((prev) => [...prev, createNewTier(prev.length, ui.defaultNewTierPrefix)]);
  };

  const removeTier = (index: number) => {
    if (tiers.length <= MIN_TIERS) return;
    setTiers((prev) => prev.filter((_, i) => i !== index));
    if (selectedTierIdx !== null) {
      if (selectedTierIdx === index) setSelectedTierIdx(null);
      else if (selectedTierIdx > index) setSelectedTierIdx(selectedTierIdx - 1);
    }
  };

  const reportLabels = useMemo<ReportLabels>(
    () => ({
      title: ui.reportTitle,
      metric: ui.colMetric,
      baseline: ui.colBaseline,
      scenario: ui.colScenario,
      delta: ui.colDelta,
      mrr: ui.metricMrr,
      arr: ui.metricArr,
      arpu: ui.metricArpu,
      customers: ui.metricCustomers,
      discountLeakage: ui.metricDiscountLeakage,
      upfrontCash: ui.metricUpfrontCash,
      cumulativeCash12m: ui.metricCumulativeCash12m,
      annualRetention: ui.metricAnnualRetention,
      grossProfitArr: ui.metricGrossProfitArr,
      tierHeading: ui.tierBreakdownHeading,
      tier: ui.colTier,
      listPrice: ui.colListPrice,
      annualDiscount: ui.colAnnualDiscount,
      annualAdoption: ui.colAnnualAdoption,
      monthlyMrr: ui.colMonthlyMrr,
      annualMrr: ui.colAnnualMrr,
      totalMrr: ui.colTotalMrr,
      leversNote: ui.leversHeading,
    }),
    [ui],
  );

  const markdownSummary = useMemo(
    () => (result ? buildMarkdownSummary(result, levers, reportLabels) : ''),
    [result, levers, reportLabels],
  );

  const csvReport = useMemo(() => (result ? buildCsvReport(result) : ''), [result]);

  const activeTierOutcome =
    result && selectedTierIdx !== null
      ? (tierChartMode === 'scenario' ? result.scenario : result.baseline).tiers[selectedTierIdx] ?? null
      : null;

  const isBlanketDiscountTradeoff =
    result !== null &&
    result.deltas.upfrontCashMonth1 > 0 &&
    result.deltas.cumulativeCash12m < 0 &&
    levers.annualDiscountShiftPp > 0;

  return (
    <div className="stack" dir={dir}>
      {/* Preset bar */}
      <section className="panel stack" style={{ gap: '0.65rem' }}>
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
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

          <button type="button" className="btn" onClick={() => applyPreset('default-trio')}>
            <IconRefresh size={16} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>
      </section>

      {/* Validation errors */}
      {errors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)' }}>
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden />
            <strong>{ui.fixErrorsTitle}</strong>
          </div>
          <ul style={{ margin: '0.5rem 0 0', paddingInlineStart: '1.25rem' }}>
            {errors.map((err, idx) => {
              const label =
                err.tierIndex !== undefined
                  ? `${ui.tierRowLabel} ${err.tierIndex + 1}: ${ui[err.code]}`
                  : ui[err.code];
              return <li key={`${err.code}-${idx}`}>{label}</li>;
            })}
          </ul>
        </div>
      )}

      {/* Tier Pricing Matrix */}
      <section className="panel stack">
        <div
          className="row"
          style={{ flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div className="stack" style={{ gap: '0.2rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconTable size={19} aria-hidden />
              {ui.tiersHeading}
            </h2>
            <span className="meta">
              {fmtTemplate(ui.tiersCountNote, { count: tiers.length, min: MIN_TIERS, max: MAX_TIERS })}
            </span>
          </div>

          <button
            type="button"
            className="btn primary"
            disabled={tiers.length >= MAX_TIERS}
            onClick={addTier}
          >
            <IconPlus size={16} aria-hidden />
            {ui.addTierBtn}
          </button>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colTierName}</th>
                <th>{ui.colMonthlyPrice}</th>
                <th>{ui.colAnnualDiscount}</th>
                <th>{ui.colCustomers}</th>
                <th>{ui.colAnnualAdoption}</th>
                <th>{ui.colMonthlyChurn}</th>
                <th>{ui.colGrossMargin}</th>
                <th>{ui.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {tiers.map((tier, idx) => (
                <tr key={tier.id}>
                  <td style={{ minWidth: '7.5rem' }}>
                    <input
                      type="text"
                      aria-label={fmtTemplate(ui.ariaTierName, { index: idx + 1 })}
                      value={tier.name}
                      onChange={(e) => updateTier(idx, 'name', e.target.value)}
                      style={{ width: '100%' }}
                    />
                  </td>
                  <td style={{ minWidth: '6.2rem' }}>
                    <input
                      type="number"
                      aria-label={fmtTemplate(ui.ariaTierPrice, { name: tier.name || String(idx + 1) })}
                      min={BOUNDS.minPrice}
                      max={BOUNDS.maxPrice}
                      step="1"
                      value={Number.isFinite(tier.monthlyPrice) ? tier.monthlyPrice : ''}
                      onChange={(e) => updateTier(idx, 'monthlyPrice', parseFinite(e.target.value))}
                      style={{ width: '100%', fontVariantNumeric: 'tabular-nums' }}
                    />
                  </td>
                  <td style={{ minWidth: '5.5rem' }}>
                    <input
                      type="number"
                      aria-label={fmtTemplate(ui.ariaTierDiscount, { name: tier.name || String(idx + 1) })}
                      min={BOUNDS.minDiscountPct}
                      max={BOUNDS.maxDiscountPct}
                      step="1"
                      value={Number.isFinite(tier.annualDiscountPct) ? tier.annualDiscountPct : ''}
                      onChange={(e) => updateTier(idx, 'annualDiscountPct', parseFinite(e.target.value))}
                      style={{ width: '100%', fontVariantNumeric: 'tabular-nums' }}
                    />
                  </td>
                  <td style={{ minWidth: '6.2rem' }}>
                    <input
                      type="number"
                      aria-label={fmtTemplate(ui.ariaTierCustomers, { name: tier.name || String(idx + 1) })}
                      min={BOUNDS.minCustomers}
                      max={BOUNDS.maxCustomers}
                      step="1"
                      value={Number.isFinite(tier.customers) ? tier.customers : ''}
                      onChange={(e) => updateTier(idx, 'customers', parseFinite(e.target.value))}
                      style={{ width: '100%', fontVariantNumeric: 'tabular-nums' }}
                    />
                  </td>
                  <td style={{ minWidth: '5.5rem' }}>
                    <input
                      type="number"
                      aria-label={fmtTemplate(ui.ariaTierAdoption, { name: tier.name || String(idx + 1) })}
                      min={BOUNDS.minAdoptionPct}
                      max={BOUNDS.maxAdoptionPct}
                      step="1"
                      value={Number.isFinite(tier.annualAdoptionPct) ? tier.annualAdoptionPct : ''}
                      onChange={(e) => updateTier(idx, 'annualAdoptionPct', parseFinite(e.target.value))}
                      style={{ width: '100%', fontVariantNumeric: 'tabular-nums' }}
                    />
                  </td>
                  <td style={{ minWidth: '5.5rem' }}>
                    <input
                      type="number"
                      aria-label={fmtTemplate(ui.ariaTierChurn, { name: tier.name || String(idx + 1) })}
                      min={BOUNDS.minChurnPct}
                      max={BOUNDS.maxChurnPct}
                      step="0.1"
                      value={Number.isFinite(tier.monthlyChurnPct) ? tier.monthlyChurnPct : ''}
                      onChange={(e) => updateTier(idx, 'monthlyChurnPct', parseFinite(e.target.value))}
                      style={{ width: '100%', fontVariantNumeric: 'tabular-nums' }}
                    />
                  </td>
                  <td style={{ minWidth: '5.5rem' }}>
                    <input
                      type="number"
                      aria-label={fmtTemplate(ui.ariaTierMargin, { name: tier.name || String(idx + 1) })}
                      min={BOUNDS.minMarginPct}
                      max={BOUNDS.maxMarginPct}
                      step="1"
                      value={Number.isFinite(tier.grossMarginPct) ? tier.grossMarginPct : ''}
                      onChange={(e) => updateTier(idx, 'grossMarginPct', parseFinite(e.target.value))}
                      style={{ width: '100%', fontVariantNumeric: 'tabular-nums' }}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn"
                      disabled={tiers.length <= MIN_TIERS}
                      aria-label={fmtTemplate(ui.removeTierAria, { name: tier.name || String(idx + 1) })}
                      onClick={() => removeTier(idx)}
                    >
                      <IconTrash size={16} aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Main split workbench: What-If Levers + Live KPI Comparison */}
      <div className="split">
        {/* Left: Global Lever Sliders */}
        <section className="panel stack">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.leversHeading}
            </h2>
            <button type="button" className="btn" onClick={resetLevers}>
              <IconRefresh size={15} aria-hidden />
              {ui.resetLeversBtn}
            </button>
          </div>

          <Range
            label={ui.leverPriceLabel}
            value={levers.priceAdjustmentPct}
            min={BOUNDS.minPriceAdjPct}
            max={BOUNDS.maxPriceAdjPct}
            step={1}
            unit="%"
            onChange={(v) => setLevers((prev) => ({ ...prev, priceAdjustmentPct: v }))}
          />

          <Range
            label={ui.leverDiscountLabel}
            value={levers.annualDiscountShiftPp}
            min={BOUNDS.minDiscountShiftPp}
            max={BOUNDS.maxDiscountShiftPp}
            step={1}
            unit={` ${ui.unitPp}`}
            onChange={(v) => setLevers((prev) => ({ ...prev, annualDiscountShiftPp: v }))}
          />

          <Range
            label={ui.leverAdoptionLabel}
            value={levers.annualAdoptionShiftPp}
            min={BOUNDS.minAdoptionShiftPp}
            max={BOUNDS.maxAdoptionShiftPp}
            step={1}
            unit={` ${ui.unitPp}`}
            onChange={(v) => setLevers((prev) => ({ ...prev, annualAdoptionShiftPp: v }))}
          />

          <Range
            label={ui.leverElasticityLabel}
            value={levers.elasticityFactor}
            min={BOUNDS.minElasticity}
            max={BOUNDS.maxElasticity}
            step={0.05}
            unit=""
            onChange={(v) => setLevers((prev) => ({ ...prev, elasticityFactor: v }))}
          />

          <div className="meta" style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start' }}>
            <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
            <span>{ui.elasticityExplain}</span>
          </div>

          {result && result.elasticityWarning && (
            <div
              role="alert"
              style={{
                padding: '0.7rem 0.85rem',
                borderRadius: '0.6rem',
                border: '1px solid var(--bad, #dc2626)',
                display: 'flex',
                gap: '0.5rem',
                alignItems: 'flex-start',
              }}
            >
              <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0, marginTop: '0.1rem' }} />
              <div className="stack" style={{ gap: '0.15rem' }}>
                <strong>{ui.elasticityWarnTitle}</strong>
                <span className="meta">
                  {fmtTemplate(ui.elasticityWarnBody, {
                    dropPct: fmtPct(lang, result.scenario.customerDropOffPct, 1),
                    lost: formatNumber(lang, Math.round(Math.abs(result.deltas.customers))),
                  })}
                </span>
              </div>
            </div>
          )}

          {levers.priceAdjustmentPct < 0 && (
            <div
              style={{
                padding: '0.65rem 0.85rem',
                borderRadius: '0.6rem',
                border: '1px solid var(--border, rgba(125,125,125,0.28))',
                display: 'flex',
                gap: '0.45rem',
                alignItems: 'flex-start',
              }}
            >
              <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
              <span className="meta">{ui.priceCutNote}</span>
            </div>
          )}

          {isBlanketDiscountTradeoff && result && (
            <div
              style={{
                padding: '0.65rem 0.85rem',
                borderRadius: '0.6rem',
                border: '1px solid #d97706',
                display: 'flex',
                gap: '0.45rem',
                alignItems: 'flex-start',
              }}
            >
              <IconAlertTriangle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
              <span className="meta">
                {fmtTemplate(ui.discountTradeoffNote, {
                  upfront: fmtSignedUsd(lang, result.deltas.upfrontCashMonth1, 0),
                  cash12m: fmtSignedUsd(lang, result.deltas.cumulativeCash12m, 0),
                })}
              </span>
            </div>
          )}
        </section>

        {/* Right: Baseline vs Scenario KPI Summary */}
        <section className="panel stack">
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconCalculator size={19} aria-hidden />
            {ui.kpiHeading}
          </h2>

          {result ? (
            <>
              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.metricMrr}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtUsd(lang, result.scenario.totalMrr, 2)}
                  </strong>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.colBaseline}: {fmtUsd(lang, result.baseline.totalMrr, 0)} ·{' '}
                    {fmtSignedUsd(lang, result.deltas.mrr, 0)} ({fmtSignedPct(lang, result.deltas.mrrPct, 1)})
                  </span>
                </div>

                <div className="stat">
                  <span className="meta">{ui.metricArr}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtUsd(lang, result.scenario.totalArr, 0)}
                  </strong>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.colBaseline}: {fmtUsd(lang, result.baseline.totalArr, 0)} ·{' '}
                    {fmtSignedUsd(lang, result.deltas.arr, 0)}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.metricArpu}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtUsd(lang, result.scenario.effectiveArpu, 2)}
                  </strong>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.colBaseline}: {fmtUsd(lang, result.baseline.effectiveArpu, 2)} ·{' '}
                    {fmtSignedUsd(lang, result.deltas.arpu, 2)}
                  </span>
                </div>

                <div className="stat">
                  <span className="meta">{ui.metricDiscountLeakage}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtPct(lang, result.scenario.discountLeakagePct, 2)} ({fmtUsd(lang, result.scenario.discountLeakageArr, 0)})
                  </strong>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.colBaseline}: {fmtPct(lang, result.baseline.discountLeakagePct, 2)} ·{' '}
                    {fmtSignedUsd(lang, result.deltas.discountLeakageArr, 0)}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.metricUpfrontCash}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtUsd(lang, result.scenario.upfrontCashMonth1, 0)}
                  </strong>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtTemplate(ui.deferredNote, {
                      amount: fmtUsd(lang, result.scenario.deferredRevenueMonth1, 0),
                    })}{' '}
                    · {fmtSignedUsd(lang, result.deltas.upfrontCashMonth1, 0)}
                  </span>
                </div>

                <div className="stat">
                  <span className="meta">{ui.metricCumulativeCash12m}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtUsd(lang, result.scenario.cumulativeCash12m, 0)}
                  </strong>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.colBaseline}: {fmtUsd(lang, result.baseline.cumulativeCash12m, 0)} ·{' '}
                    {fmtSignedUsd(lang, result.deltas.cumulativeCash12m, 0)}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stat">
                  <span className="meta">{ui.metricAnnualRetention}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtPct(lang, result.scenario.annualRetentionPct, 1)}
                  </strong>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.colBaseline}: {fmtPct(lang, result.baseline.annualRetentionPct, 1)} ·{' '}
                    {fmtSignedPp(lang, result.deltas.annualRetentionPctPp, ui.unitPp, 2)}
                  </span>
                </div>

                <div className="stat">
                  <span className="meta">{ui.metricGrossProfitArr}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtUsd(lang, result.scenario.grossProfitArr, 0)}
                  </strong>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtTemplate(ui.marginCustomersNote, {
                      margin: fmtPct(lang, result.scenario.blendedGrossMarginPct, 1),
                      customers: formatNumber(lang, Math.round(result.scenario.totalCustomers)),
                    })}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <p className="meta">{ui.waitingValidInputs}</p>
          )}
        </section>
      </div>

      {/* 2 Interactive SVG Charts */}
      {result && (
        <div className="split">
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.chartTierTitle}</h2>
              <div className="actions" style={{ gap: '0.35rem' }}>
                <button
                  type="button"
                  className={`btn ${tierChartMode === 'scenario' ? 'primary' : ''}`}
                  aria-pressed={tierChartMode === 'scenario'}
                  onClick={() => setTierChartMode('scenario')}
                >
                  {ui.colScenario}
                </button>
                <button
                  type="button"
                  className={`btn ${tierChartMode === 'baseline' ? 'primary' : ''}`}
                  aria-pressed={tierChartMode === 'baseline'}
                  onClick={() => setTierChartMode('baseline')}
                >
                  {ui.colBaseline}
                </button>
              </div>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.9rem', justifyContent: 'flex-start', fontSize: '0.85rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: COLOR_MONTHLY, display: 'inline-block' }} />
                {ui.legendMonthlyMrr}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: COLOR_ANNUAL, display: 'inline-block' }} />
                {ui.legendAnnualMrr}
              </span>
            </div>

            <TierRevenueStackedSvg
              lang={lang}
              snapshot={tierChartMode === 'scenario' ? result.scenario : result.baseline}
              ui={ui}
              activeIndex={selectedTierIdx}
              onSelectIndex={setSelectedTierIdx}
            />

            {activeTierOutcome ? (
              <div className="meta" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', flexWrap: 'wrap', fontVariantNumeric: 'tabular-nums' }}>
                <IconCircleCheck size={15} aria-hidden />
                <strong>{activeTierOutcome.name}:</strong>
                <span>
                  {ui.legendMonthlyMrr} {fmtUsd(lang, activeTierOutcome.monthlyMrr, 0)} ·{' '}
                  {ui.legendAnnualMrr} {fmtUsd(lang, activeTierOutcome.annualMrr, 0)} ·{' '}
                  {ui.metricDiscountLeakage} {fmtUsd(lang, activeTierOutcome.discountLeakageArr, 0)}
                </span>
              </div>
            ) : (
              <span className="meta">{ui.chartTierHint}</span>
            )}
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.chartCashTitle}</h2>
              <button
                type="button"
                className={`btn ${showRecognizedLine ? 'primary' : ''}`}
                aria-pressed={showRecognizedLine}
                onClick={() => setShowRecognizedLine((v) => !v)}
              >
                {ui.toggleRecognizedLine}
              </button>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.9rem', justifyContent: 'flex-start', fontSize: '0.85rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 12, height: 3, background: COLOR_SCENARIO, display: 'inline-block' }} />
                {ui.legendScenarioCash}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: 12, height: 0, borderTop: `2px dashed ${COLOR_BASELINE}`, display: 'inline-block' }} />
                {ui.legendBaselineCash}
              </span>
              {showRecognizedLine && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ width: 12, height: 0, borderTop: `2px dashed ${COLOR_RECOGNIZED}`, display: 'inline-block' }} />
                  {ui.legendRecognizedRev}
                </span>
              )}
            </div>

            <CashFlow12mSvg
              lang={lang}
              baseline={result.baseline}
              scenario={result.scenario}
              showRecognized={showRecognizedLine}
              ui={ui}
            />

            <span className="meta">{ui.chartCashHint}</span>
          </section>
        </div>
      )}

      {/* Detailed Scenario Tier Breakdown Table */}
      {result && (
        <section className="panel stack">
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.tierBreakdownHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colTier}</th>
                  <th>{ui.colListPrice}</th>
                  <th>{ui.colAnnualPrice}</th>
                  <th>{ui.colAnnualDiscount}</th>
                  <th>{ui.colAnnualAdoption}</th>
                  <th>{ui.colMonthlyMrr}</th>
                  <th>{ui.colAnnualMrr}</th>
                  <th>{ui.colTotalMrr}</th>
                  <th>{ui.colLeakageArr}</th>
                  <th>{ui.colRetention12m}</th>
                </tr>
              </thead>
              <tbody>
                {result.scenario.tiers.map((t, idx) => {
                  const baseTier = result.baseline.tiers[idx];
                  const mrrDelta = baseTier ? t.totalMrr - baseTier.totalMrr : 0;
                  return (
                    <tr key={t.id}>
                      <td><strong>{t.name}</strong></td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtUsd(lang, t.listPrice, 2)}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtUsd(lang, t.annualUpfrontPrice, 0)}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtPct(lang, t.annualDiscountPct, 0)}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtPct(lang, t.annualAdoptionPct, 0)}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtUsd(lang, t.monthlyMrr, 0)}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtUsd(lang, t.annualMrr, 0)}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        <strong>{fmtUsd(lang, t.totalMrr, 0)}</strong>
                        {Math.abs(mrrDelta) >= 1 && (
                          <div className="meta">{fmtSignedUsd(lang, mrrDelta, 0)}</div>
                        )}
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtUsd(lang, t.discountLeakageArr, 0)}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtPct(lang, t.annualRetentionPct, 1)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Copyable Markdown Summary & CSV Export */}
      {result && (
        <section className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{ui.exportHeading}</h2>
            <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <Copy text={markdownSummary} common={common}>
                {ui.copyMarkdownBtn}
              </Copy>
              <Download
                common={common}
                text={csvReport}
                name="pricing-tier-simulation.csv"
                type="text/csv"
              />
              <button
                type="button"
                className="btn"
                aria-expanded={showMarkdownPreview}
                onClick={() => setShowMarkdownPreview((v) => !v)}
              >
                {showMarkdownPreview ? ui.hidePreviewBtn : ui.showPreviewBtn}
              </button>
            </div>
          </div>

          {showMarkdownPreview && (
            <pre className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', overflowX: 'auto', margin: 0 }}>
              {markdownSummary}
            </pre>
          )}
        </section>
      )}
    </div>
  );
}
