import { useState, type MouseEvent } from 'react';
import {
  IconActivity,
  IconAdjustments,
  IconAlertTriangle,
  IconArrowsExchange,
  IconCalculator,
  IconCheck,
  IconInfoCircle,
  IconRefresh,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildExecutiveSummary,
  buildReportCsv,
  calculateRoas,
  CURVE_ROAS_MAX,
  CURVE_ROAS_MIN,
  DEFAULT_INPUT,
  INDUSTRY_PRESETS,
  LIMITS,
  PRESET_IDS,
  type BusinessMode,
  type HealthStatus,
  type PresetId,
  type RoasInput,
  type RoasResultData,
  type ScenarioSnapshot,
} from './roas';

type NumericField = Exclude<keyof RoasInput, 'mode'>;

type FormState = Record<NumericField, string> & {
  mode: BusinessMode;
};

function toFormState(input: RoasInput): FormState {
  return {
    mode: input.mode,
    aov: String(input.aov),
    cogs: String(input.cogs),
    shipping: String(input.shipping),
    packaging: String(input.packaging),
    paymentPct: String(input.paymentPct),
    paymentFixed: String(input.paymentFixed),
    refundRatePct: String(input.refundRatePct),
    mrr: String(input.mrr),
    grossMarginPct: String(input.grossMarginPct),
    monthlyChurnPct: String(input.monthlyChurnPct),
    closeRatePct: String(input.closeRatePct),
    targetMarginPct: String(input.targetMarginPct),
    monthlyAdSpend: String(input.monthlyAdSpend),
    organicRevenue: String(input.organicRevenue),
    cpc: String(input.cpc),
    cvrPct: String(input.cvrPct),
    ctrPct: String(input.ctrPct),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): RoasInput {
  return {
    mode: form.mode,
    aov: parseField(form.aov),
    cogs: parseField(form.cogs),
    shipping: parseField(form.shipping),
    packaging: parseField(form.packaging),
    paymentPct: parseField(form.paymentPct),
    paymentFixed: parseField(form.paymentFixed),
    refundRatePct: parseField(form.refundRatePct),
    mrr: parseField(form.mrr),
    grossMarginPct: parseField(form.grossMarginPct),
    monthlyChurnPct: parseField(form.monthlyChurnPct),
    closeRatePct: parseField(form.closeRatePct),
    targetMarginPct: parseField(form.targetMarginPct),
    monthlyAdSpend: parseField(form.monthlyAdSpend),
    organicRevenue: parseField(form.organicRevenue),
    cpc: parseField(form.cpc),
    cvrPct: parseField(form.cvrPct),
    ctrPct: parseField(form.ctrPct),
  };
}

function fmtMoney(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtCompact(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, {
    notation: Math.abs(value) >= 1000 ? 'compact' : 'standard',
    maximumFractionDigits: Math.abs(value) >= 1000 ? 1 : 0,
  });
}

function fmtRatio(lang: AppProps['lang'], value: number): string {
  return (
    formatNumber(lang, value, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + '×'
  );
}

function fmtDecimalPct(lang: AppProps['lang'], pctPoints: number): string {
  return formatNumber(lang, pctPoints / 100, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { maximumFractionDigits: 0 });
}

function fmtOneDecimal(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function fmtSignedMoney(lang: AppProps['lang'], value: number): string {
  const absFormatted = fmtMoney(lang, Math.abs(value));
  if (value > 0.004) return '+' + absFormatted;
  if (value < -0.004) return '−' + absFormatted;
  return absFormatted;
}

function statusColors(status: HealthStatus): { bg: string; border: string; text: string } {
  if (status === 'profitable') {
    return {
      bg: 'rgba(16, 185, 129, 0.14)',
      border: 'rgba(16, 185, 129, 0.45)',
      text: '#047857',
    };
  }
  if (status === 'marginal') {
    return {
      bg: 'rgba(217, 119, 6, 0.14)',
      border: 'rgba(217, 119, 6, 0.45)',
      text: '#b45309',
    };
  }
  return {
    bg: 'rgba(220, 38, 38, 0.13)',
    border: 'rgba(220, 38, 38, 0.42)',
    text: '#b91c1c',
  };
}

function statusText(ui: AppProps['ui'], status: HealthStatus): string {
  if (status === 'profitable') return ui.statusProfitable;
  if (status === 'marginal') return ui.statusMarginal;
  return ui.statusLosing;
}

const CHART_W = 640;
const CHART_H = 300;
const PAD_L = 68;
const PAD_R = 24;
const PAD_T = 24;
const PAD_B = 42;
const PLOT_W = CHART_W - PAD_L - PAD_R;
const PLOT_H = CHART_H - PAD_T - PAD_B;

function ProfitCurveChart({
  lang,
  ui,
  data,
}: {
  lang: AppProps['lang'];
  ui: AppProps['ui'];
  data: RoasResultData;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const curve = data.profitCurve;
  const profits = curve.map((p) => p.netProfit);
  const rawMin = Math.min(0, ...profits);
  const rawMax = Math.max(0, ...profits);
  const span = Math.max(1, rawMax - rawMin);
  const minY = rawMin - span * 0.08;
  const maxY = rawMax + span * 0.08;

  const xForRoas = (roas: number) =>
    PAD_L + ((roas - CURVE_ROAS_MIN) / (CURVE_ROAS_MAX - CURVE_ROAS_MIN)) * PLOT_W;
  const yForProfit = (profit: number) => PAD_T + ((maxY - profit) / (maxY - minY)) * PLOT_H;

  const zeroY = yForProfit(0);

  const linePath = curve
    .map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${xForRoas(pt.roas).toFixed(2)} ${yForProfit(pt.netProfit).toFixed(2)}`,
    )
    .join(' ');

  // Build loss and profit shaded areas split cleanly at break-even X
  const beClamped = Math.min(CURVE_ROAS_MAX, Math.max(CURVE_ROAS_MIN, data.breakEvenRoas));
  const beX = xForRoas(beClamped);
  const firstX = xForRoas(CURVE_ROAS_MIN);
  const lastX = xForRoas(CURVE_ROAS_MAX);
  const firstY = yForProfit(curve[0].netProfit);
  const lastY = yForProfit(curve[curve.length - 1].netProfit);

  const lossAreaPath =
    data.breakEvenRoas > CURVE_ROAS_MIN
      ? `M ${firstX.toFixed(2)} ${zeroY.toFixed(2)} L ${firstX.toFixed(2)} ${firstY.toFixed(2)} L ${beX.toFixed(2)} ${
          data.breakEvenRoas <= CURVE_ROAS_MAX
            ? zeroY.toFixed(2)
            : lastY.toFixed(2)
        } L ${beX.toFixed(2)} ${zeroY.toFixed(2)} Z`
      : '';

  const profitAreaPath =
    data.breakEvenRoas < CURVE_ROAS_MAX
      ? `M ${beX.toFixed(2)} ${zeroY.toFixed(2)} L ${beX.toFixed(2)} ${
          data.breakEvenRoas >= CURVE_ROAS_MIN
            ? zeroY.toFixed(2)
            : firstY.toFixed(2)
        } L ${lastX.toFixed(2)} ${lastY.toFixed(2)} L ${lastX.toFixed(2)} ${zeroY.toFixed(2)} Z`
      : '';

  const yTicks = [minY, minY + (maxY - minY) * 0.25, 0, minY + (maxY - minY) * 0.75, maxY].filter(
    (v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > (maxY - minY) * 0.08,
  );
  const xTicks = [0.5, 1, 2, 3, 4, 5, 6];

  const showBe = data.breakEvenRoas >= CURVE_ROAS_MIN && data.breakEvenRoas <= CURVE_ROAS_MAX;
  const showTarget =
    data.targetRoas !== null &&
    data.targetRoas >= CURVE_ROAS_MIN &&
    data.targetRoas <= CURVE_ROAS_MAX;
  const targetProfit =
    data.targetRoas !== null
      ? data.monthlyAdSpend * (data.targetRoas * data.contributionMarginRatio - 1)
      : 0;
  const showCurrent = data.actualRoas >= CURVE_ROAS_MIN && data.actualRoas <= CURVE_ROAS_MAX;

  const currentColors = statusColors(data.healthStatus);

  const inspected = hoverIdx !== null ? curve[hoverIdx] : null;

  const handleSvgMove = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * CHART_W;
    const frac = (svgX - PAD_L) / PLOT_W;
    const rawIdx = Math.round(frac * (curve.length - 1));
    const clampedIdx = Math.max(0, Math.min(curve.length - 1, rawIdx));
    setHoverIdx(clampedIdx);
  };

  return (
    <div className="stack">
      <div style={{ width: '100%', overflow: 'hidden' }}>
        <svg
          role="img"
          aria-label={ui.chartAriaLabel}
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          style={{ width: '100%', height: 'auto', display: 'block', cursor: 'crosshair' }}
          onMouseMove={handleSvgMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Plot background */}
          <rect
            x={PAD_L}
            y={PAD_T}
            width={PLOT_W}
            height={PLOT_H}
            fill="rgba(128,128,128,0.04)"
            rx={4}
          />

          {/* Horizontal gridlines + Y ticks */}
          {yTicks.map((tick, idx) => {
            const y = yForProfit(tick);
            const isZero = Math.abs(tick) < 0.01;
            return (
              <g key={idx}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={CHART_W - PAD_R}
                  y2={y}
                  stroke={isZero ? 'currentColor' : 'rgba(128,128,128,0.22)'}
                  strokeOpacity={isZero ? 0.55 : 1}
                  strokeWidth={isZero ? 1.5 : 1}
                  strokeDasharray={isZero ? '5 4' : undefined}
                />
                <text
                  x={PAD_L - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  opacity={0.72}
                >
                  {fmtCompact(lang, tick)}
                </text>
              </g>
            );
          })}

          {/* Vertical X gridlines + ROAS ticks */}
          {xTicks.map((roasTick) => {
            const x = xForRoas(roasTick);
            return (
              <g key={roasTick}>
                <line
                  x1={x}
                  y1={PAD_T}
                  x2={x}
                  y2={PAD_T + PLOT_H}
                  stroke="rgba(128,128,128,0.14)"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={PAD_T + PLOT_H + 18}
                  textAnchor="middle"
                  fontSize="11"
                  fill="currentColor"
                  opacity={0.72}
                >
                  {formatNumber(lang, roasTick, { maximumFractionDigits: 1 })}×
                </text>
              </g>
            );
          })}

          {/* Shaded loss and profit zones */}
          {lossAreaPath && <path d={lossAreaPath} fill="rgba(220, 38, 38, 0.14)" />}
          {profitAreaPath && <path d={profitAreaPath} fill="rgba(16, 185, 129, 0.16)" />}

          {/* Profit line */}
          <path
            d={linePath}
            fill="none"
            stroke="#2563eb"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Axis labels */}
          <text
            x={PAD_L + PLOT_W / 2}
            y={CHART_H - 6}
            textAnchor="middle"
            fontSize="11"
            fill="currentColor"
            opacity={0.75}
          >
            {ui.chartAxisRoas}
          </text>
          <text
            x={14}
            y={PAD_T + PLOT_H / 2}
            textAnchor="middle"
            fontSize="11"
            fill="currentColor"
            opacity={0.75}
            transform={`rotate(-90 14 ${PAD_T + PLOT_H / 2})`}
          >
            {ui.chartAxisProfit}
          </text>

          {/* Break-even marker */}
          {showBe && (
            <g>
              <line
                x1={xForRoas(data.breakEvenRoas)}
                y1={PAD_T}
                x2={xForRoas(data.breakEvenRoas)}
                y2={PAD_T + PLOT_H}
                stroke="#64748b"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <circle
                cx={xForRoas(data.breakEvenRoas)}
                cy={zeroY}
                r={5}
                fill="#ffffff"
                stroke="#334155"
                strokeWidth={2.2}
              />
              <text
                x={xForRoas(data.breakEvenRoas)}
                y={Math.max(PAD_T + 12, zeroY - 10)}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fill="currentColor"
              >
                {ui.chartBreakEvenMarker} {fmtRatio(lang, data.breakEvenRoas)}
              </text>
            </g>
          )}

          {/* Target marker */}
          {showTarget && data.targetRoas !== null && (
            <g>
              <circle
                cx={xForRoas(data.targetRoas)}
                cy={yForProfit(targetProfit)}
                r={5}
                fill="#059669"
                stroke="#ffffff"
                strokeWidth={2}
              />
              <text
                x={xForRoas(data.targetRoas)}
                y={Math.max(PAD_T + 12, yForProfit(targetProfit) - 10)}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fill="#047857"
              >
                {ui.chartTargetMarker} {fmtRatio(lang, data.targetRoas)}
              </text>
            </g>
          )}

          {/* Current ROAS marker */}
          {showCurrent && (
            <g>
              <circle
                cx={xForRoas(data.actualRoas)}
                cy={yForProfit(data.netProfit)}
                r={6.5}
                fill={currentColors.text}
                stroke="#ffffff"
                strokeWidth={2.2}
              />
            </g>
          )}

          {/* Interactive hover guide & point */}
          {inspected && (
            <g>
              <line
                x1={xForRoas(inspected.roas)}
                y1={PAD_T}
                x2={xForRoas(inspected.roas)}
                y2={PAD_T + PLOT_H}
                stroke="#2563eb"
                strokeWidth={1.2}
                strokeDasharray="2 2"
                opacity={0.7}
              />
              <circle
                cx={xForRoas(inspected.roas)}
                cy={yForProfit(inspected.netProfit)}
                r={5}
                fill="#2563eb"
                stroke="#ffffff"
                strokeWidth={2}
              />
            </g>
          )}
        </svg>
      </div>

      {/* Legend */}
      <div className="actions" style={{ gap: '0.85rem', fontSize: '0.85rem' }}>
        <span className="row" style={{ gap: '0.35rem', width: 'auto' }}>
          <span
            aria-hidden="true"
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '2px',
              background: 'rgba(220, 38, 38, 0.35)',
              display: 'inline-block',
            }}
          />
          {ui.chartLossZone}
        </span>
        <span className="row" style={{ gap: '0.35rem', width: 'auto' }}>
          <span
            aria-hidden="true"
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '2px',
              background: 'rgba(16, 185, 129, 0.4)',
              display: 'inline-block',
            }}
          />
          {ui.chartProfitZone}
        </span>
        <span className="row" style={{ gap: '0.35rem', width: 'auto' }}>
          <span
            aria-hidden="true"
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '999px',
              border: '2px solid #334155',
              background: '#fff',
              display: 'inline-block',
            }}
          />
          {ui.chartBreakEvenMarker}: <strong dir="ltr">{fmtRatio(lang, data.breakEvenRoas)}</strong>
        </span>
        {data.targetRoas !== null && (
          <span className="row" style={{ gap: '0.35rem', width: 'auto' }}>
            <span
              aria-hidden="true"
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '999px',
                background: '#059669',
                display: 'inline-block',
              }}
            />
            {ui.chartTargetMarker}: <strong dir="ltr">{fmtRatio(lang, data.targetRoas)}</strong>
          </span>
        )}
        <span className="row" style={{ gap: '0.35rem', width: 'auto' }}>
          <span
            aria-hidden="true"
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '999px',
              background: currentColors.text,
              display: 'inline-block',
            }}
          />
          {ui.chartCurrentMarker}: <strong dir="ltr">{fmtRatio(lang, data.actualRoas)}</strong>
        </span>
      </div>

      {/* Hover readout bar */}
      <div
        className="output"
        style={{
          padding: '0.6rem 0.8rem',
          fontSize: '0.88rem',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.9rem',
          justifyContent: 'space-between',
        }}
        aria-live="polite"
      >
        {inspected ? (
          <>
            <span>
              {ui.chartRoasReadout}: <strong dir="ltr">{fmtRatio(lang, inspected.roas)}</strong>
            </span>
            <span>
              {ui.chartRevenueReadout}: <strong dir="ltr">{fmtMoney(lang, inspected.revenue)}</strong>
            </span>
            <span>
              {ui.chartGrossProfitReadout}:{' '}
              <strong dir="ltr">{fmtMoney(lang, inspected.grossProfit)}</strong>
            </span>
            <span>
              {ui.chartNetProfitReadout}:{' '}
              <strong dir="ltr">{fmtSignedMoney(lang, inspected.netProfit)}</strong>
            </span>
            <span>
              {ui.chartPoasReadout}: <strong dir="ltr">{fmtRatio(lang, inspected.poas)}</strong>
            </span>
          </>
        ) : (
          <span className="meta">{ui.chartInspectHint}</span>
        )}
      </div>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));
  const [activePreset, setActivePreset] = useState<PresetId | null>('dtc-apparel');
  const [scenarioA, setScenarioA] = useState<ScenarioSnapshot | null>(null);
  const [scenarioB, setScenarioB] = useState<ScenarioSnapshot | null>(null);

  const updateNumber = (field: NumericField) => (value: string) => {
    setActivePreset(null);
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const setMode = (mode: BusinessMode) => {
    setActivePreset(null);
    setForm((prev) => ({ ...prev, mode }));
  };

  const applyPreset = (presetId: PresetId) => {
    setActivePreset(presetId);
    setForm(toFormState(INDUSTRY_PRESETS[presetId]));
  };

  const reset = () => {
    setActivePreset('dtc-apparel');
    setForm(toFormState(DEFAULT_INPUT));
  };

  const parsedInput = toInput(form);
  const calc = calculateRoas(parsedInput);

  const presetLabel = (id: PresetId) => ui['preset_' + id] ?? id;

  const saveScenario = (slot: 'A' | 'B') => {
    if (!calc.ok) return;
    const label = activePreset
      ? presetLabel(activePreset)
      : form.mode === 'ecommerce'
        ? ui.modeEcommerce
        : ui.modeSaas;
    const snapshot: ScenarioSnapshot = {
      slot,
      label,
      input: { ...parsedInput },
      data: calc.data,
    };
    if (slot === 'A') setScenarioA(snapshot);
    else setScenarioB(snapshot);
  };

  const loadScenario = (snapshot: ScenarioSnapshot) => {
    setActivePreset(null);
    setForm(toFormState(snapshot.input));
  };

  const csvText = calc.ok
    ? buildReportCsv(calc.data, {
        section: ui.csvSection,
        metric: ui.csvMetric,
        value: ui.csvValue,
        unitEconomics: ui.csvUnitEconomics,
        funnel: ui.csvFunnel,
        curve: ui.csvCurve,
        mode: ui.csvMode,
        unitRevenue: form.mode === 'ecommerce' ? ui.aov : ui.ltvRevenueLabel,
        variableCost: ui.variableCostLabel,
        contributionMargin: ui.contributionMarginLabel,
        contributionMarginPct: ui.contributionMarginLabel + ' (%)',
        breakEvenRoas: ui.breakEvenRoasLabel,
        maxAllowableCpa: ui.maxAllowableCpaLabel,
        targetRoas: ui.targetRoasLabel,
        targetCpa: ui.targetCpaLabel,
        adSpend: ui.adSpendLabel,
        organicRevenue: ui.organicRevenue,
        clicks: ui.clicksLabel,
        impressions: ui.impressionsLabel,
        cpm: ui.cpmLabel,
        leads: ui.leadsLabel,
        cpl: ui.cplLabel,
        conversions: form.mode === 'ecommerce' ? ui.conversionsLabel : ui.conversionsSaasLabel,
        revenue: ui.attributedRevenueLabel,
        blendedRevenue: ui.blendedRevenueLabel,
        grossProfit: ui.grossProfitLabel,
        netProfit: ui.netProfitLabel,
        actualRoas: ui.actualRoasLabel,
        actualCpa: ui.actualCpaLabel,
        mer: ui.merLabel,
        poas: ui.poasLabel,
        roasMultiple: ui.csvRoasMultiple,
        projectedNetProfit: ui.csvProjectedNetProfit,
      })
    : '';

  const summaryText = calc.ok
    ? buildExecutiveSummary(
        calc.data,
        {
          heading: ui.summaryHeading,
          modeValue: `${ui.modeLabel}: ${calc.data.mode === 'ecommerce' ? ui.modeEcommerce : ui.modeSaas}`,
          contributionMargin: ui.contributionMarginLabel,
          breakEvenRoas: ui.breakEvenRoasLabel,
          maxCpa: ui.maxAllowableCpaLabel,
          targetRoas: ui.targetRoasLabel,
          unreachable: ui.targetUnreachable,
          adSpend: ui.adSpendLabel,
          actualRoas: ui.actualRoasLabel,
          actualCpa: ui.actualCpaLabel,
          mer: ui.merLabel,
          poas: ui.poasLabel,
          netProfit: ui.netProfitLabel,
          statusLabel: statusText(ui, calc.data.healthStatus),
          payback: ui.paybackLabel,
          ltvToCac: ui.ltvToCacLabel,
        },
        {
          money: (n) => fmtMoney(lang, n),
          ratio: (n) => fmtRatio(lang, n),
          pct: (fraction) => formatPercent(lang, fraction),
          months: (n) => `${fmtOneDecimal(lang, n)} ${ui.monthsUnit}`,
        },
      )
    : '';

  const badgeColors = calc.ok ? statusColors(calc.data.healthStatus) : null;

  return (
    <div className="stack">
      {/* Mode switcher & industry presets */}
      <div className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <div className="actions" role="group" aria-label={ui.modeLabel}>
            <button
              type="button"
              className={form.mode === 'ecommerce' ? 'btn primary' : 'btn'}
              aria-pressed={form.mode === 'ecommerce'}
              onClick={() => setMode('ecommerce')}
            >
              <IconCalculator size={17} aria-hidden />
              {ui.modeEcommerce}
            </button>
            <button
              type="button"
              className={form.mode === 'saas' ? 'btn primary' : 'btn'}
              aria-pressed={form.mode === 'saas'}
              onClick={() => setMode('saas')}
            >
              <IconActivity size={17} aria-hidden />
              {ui.modeSaas}
            </button>
          </div>
          <button type="button" className="btn" onClick={reset}>
            <IconRefresh size={16} aria-hidden />
            {ui.resetDefaults}
          </button>
        </div>

        <div className="stack" style={{ gap: '0.4rem' }}>
          <span className="meta">{ui.presetsLabel}</span>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {PRESET_IDS.map((presetId) => {
              const isSelected = activePreset === presetId;
              return (
                <button
                  key={presetId}
                  type="button"
                  className={isSelected ? 'btn primary' : 'btn'}
                  aria-pressed={isSelected}
                  onClick={() => applyPreset(presetId)}
                >
                  {presetLabel(presetId)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main split: Inputs on left, Live CFO KPIs on right */}
      <div className="split">
        <div className="stack">
          <div className="panel stack">
            <h2 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
              <IconAdjustments size={20} aria-hidden />
              {ui.unitInputsTitle}
            </h2>

            {form.mode === 'ecommerce' ? (
              <>
                <div className="pair">
                  <label>
                    {ui.aov}
                    <input
                      type="number"
                      min={LIMITS.minAov}
                      max={LIMITS.maxAov}
                      step="any"
                      value={form.aov}
                      onChange={(e) => updateNumber('aov')(e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.cogs}
                    <input
                      type="number"
                      min={LIMITS.minCost}
                      max={LIMITS.maxCost}
                      step="any"
                      value={form.cogs}
                      onChange={(e) => updateNumber('cogs')(e.target.value)}
                    />
                  </label>
                </div>

                <div className="pair">
                  <label>
                    {ui.shipping}
                    <input
                      type="number"
                      min={LIMITS.minCost}
                      max={LIMITS.maxCost}
                      step="any"
                      value={form.shipping}
                      onChange={(e) => updateNumber('shipping')(e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.packaging}
                    <input
                      type="number"
                      min={LIMITS.minCost}
                      max={LIMITS.maxCost}
                      step="any"
                      value={form.packaging}
                      onChange={(e) => updateNumber('packaging')(e.target.value)}
                    />
                  </label>
                </div>

                <div className="pair">
                  <label>
                    {ui.paymentPct}
                    <input
                      type="number"
                      min={LIMITS.minPaymentPct}
                      max={LIMITS.maxPaymentPct}
                      step="any"
                      value={form.paymentPct}
                      onChange={(e) => updateNumber('paymentPct')(e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.paymentFixed}
                    <input
                      type="number"
                      min={LIMITS.minPaymentFixed}
                      max={LIMITS.maxPaymentFixed}
                      step="any"
                      value={form.paymentFixed}
                      onChange={(e) => updateNumber('paymentFixed')(e.target.value)}
                    />
                  </label>
                </div>

                <div className="pair">
                  <label>
                    {ui.refundRatePct}
                    <input
                      type="number"
                      min={LIMITS.minRefundRatePct}
                      max={LIMITS.maxRefundRatePct}
                      step="any"
                      value={form.refundRatePct}
                      onChange={(e) => updateNumber('refundRatePct')(e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.targetMarginPct}
                    <input
                      type="number"
                      min={LIMITS.minTargetMarginPct}
                      max={LIMITS.maxTargetMarginPct}
                      step="any"
                      value={form.targetMarginPct}
                      onChange={(e) => updateNumber('targetMarginPct')(e.target.value)}
                    />
                  </label>
                </div>
              </>
            ) : (
              <>
                <div className="pair">
                  <label>
                    {ui.mrr}
                    <input
                      type="number"
                      min={LIMITS.minMrr}
                      max={LIMITS.maxMrr}
                      step="any"
                      value={form.mrr}
                      onChange={(e) => updateNumber('mrr')(e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.grossMarginPct}
                    <input
                      type="number"
                      min={LIMITS.minGrossMarginPct}
                      max={LIMITS.maxGrossMarginPct}
                      step="any"
                      value={form.grossMarginPct}
                      onChange={(e) => updateNumber('grossMarginPct')(e.target.value)}
                    />
                  </label>
                </div>

                <div className="pair">
                  <label>
                    {ui.monthlyChurnPct}
                    <input
                      type="number"
                      min={LIMITS.minMonthlyChurnPct}
                      max={LIMITS.maxMonthlyChurnPct}
                      step="any"
                      value={form.monthlyChurnPct}
                      onChange={(e) => updateNumber('monthlyChurnPct')(e.target.value)}
                    />
                  </label>
                  <label>
                    {ui.closeRatePct}
                    <input
                      type="number"
                      min={LIMITS.minCloseRatePct}
                      max={LIMITS.maxCloseRatePct}
                      step="any"
                      value={form.closeRatePct}
                      onChange={(e) => updateNumber('closeRatePct')(e.target.value)}
                    />
                  </label>
                </div>

                <label>
                  {ui.targetMarginPct}
                  <input
                    type="number"
                    min={LIMITS.minTargetMarginPct}
                    max={LIMITS.maxTargetMarginPct}
                    step="any"
                    value={form.targetMarginPct}
                    onChange={(e) => updateNumber('targetMarginPct')(e.target.value)}
                  />
                </label>
              </>
            )}
          </div>

          <div className="panel stack">
            <h2 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
              <IconActivity size={20} aria-hidden />
              {ui.funnelInputsTitle}
            </h2>

            <div className="pair">
              <label>
                {ui.monthlyAdSpend}
                <input
                  type="number"
                  min={LIMITS.minAdSpend}
                  max={LIMITS.maxAdSpend}
                  step="any"
                  value={form.monthlyAdSpend}
                  onChange={(e) => updateNumber('monthlyAdSpend')(e.target.value)}
                />
              </label>
              <label>
                {ui.organicRevenue}
                <input
                  type="number"
                  min={LIMITS.minOrganicRevenue}
                  max={LIMITS.maxOrganicRevenue}
                  step="any"
                  value={form.organicRevenue}
                  onChange={(e) => updateNumber('organicRevenue')(e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.cpc}
                <input
                  type="number"
                  min={LIMITS.minCpc}
                  max={LIMITS.maxCpc}
                  step="any"
                  value={form.cpc}
                  onChange={(e) => updateNumber('cpc')(e.target.value)}
                />
              </label>
              <label>
                {form.mode === 'ecommerce' ? ui.cvrPct : ui.cvrLabelSaas}
                <input
                  type="number"
                  min={LIMITS.minCvrPct}
                  max={LIMITS.maxCvrPct}
                  step="any"
                  value={form.cvrPct}
                  onChange={(e) => updateNumber('cvrPct')(e.target.value)}
                />
              </label>
            </div>

            <label>
              {ui.ctrPct}
              <input
                type="number"
                min={LIMITS.minCtrPct}
                max={LIMITS.maxCtrPct}
                step="any"
                value={form.ctrPct}
                onChange={(e) => updateNumber('ctrPct')(e.target.value)}
              />
              <span className="meta">{ui.ctrHint}</span>
            </label>
          </div>
        </div>

        {/* Summary & KPIs */}
        <div className="panel stack">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2>{ui.summaryTitle}</h2>
            {calc.ok && badgeColors && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.25rem 0.65rem',
                  borderRadius: '999px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  background: badgeColors.bg,
                  border: `1px solid ${badgeColors.border}`,
                  color: badgeColors.text,
                }}
              >
                {calc.data.healthStatus === 'losing' ? (
                  <IconAlertTriangle size={14} aria-hidden />
                ) : (
                  <IconCheck size={14} aria-hidden />
                )}
                {statusText(ui, calc.data.healthStatus)}
              </span>
            )}
          </div>

          {calc.ok ? (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack" style={{ gap: '0.15rem' }}>
                  <span className="meta">{ui.breakEvenRoasLabel}</span>
                  <span className="stat" dir="ltr">
                    {fmtRatio(lang, calc.data.breakEvenRoas)}
                  </span>
                  <span className="meta">{ui.breakEvenSubLabel}</span>
                </div>
                <div className="stack" style={{ gap: '0.15rem' }}>
                  <span className="meta">{ui.netProfitLabel}</span>
                  <span
                    className="stat"
                    dir="ltr"
                    style={{
                      color: badgeColors?.text,
                    }}
                  >
                    {fmtSignedMoney(lang, calc.data.netProfit)}
                  </span>
                  <span className="meta">
                    {calc.data.netProfit >= 0 ? ui.profitSurplus : ui.profitDeficit}
                  </span>
                </div>
              </div>

              <div className="stack">
                <div className="row">
                  <span>{ui.contributionMarginLabel}</span>
                  <strong dir="ltr">
                    {fmtMoney(lang, calc.data.contributionMargin)} (
                    {fmtDecimalPct(lang, calc.data.contributionMarginRatio * 100)})
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.maxAllowableCpaLabel}</span>
                  <strong dir="ltr">{fmtMoney(lang, calc.data.maxAllowableCpa)}</strong>
                </div>
                {calc.data.mode === 'saas' && calc.data.maxAllowableCpl !== null && (
                  <div className="row">
                    <span>{ui.maxAllowableCplLabel}</span>
                    <strong dir="ltr">{fmtMoney(lang, calc.data.maxAllowableCpl)}</strong>
                  </div>
                )}
                <div className="row">
                  <span>{ui.targetRoasLabel}</span>
                  <strong dir="ltr">
                    {calc.data.targetRoas !== null
                      ? fmtRatio(lang, calc.data.targetRoas)
                      : ui.targetUnreachable}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.targetCpaLabel}</span>
                  <strong dir="ltr">
                    {calc.data.targetCpa !== null
                      ? fmtMoney(lang, calc.data.targetCpa)
                      : ui.targetUnreachable}
                  </strong>
                </div>
                {calc.data.mode === 'saas' && calc.data.targetCpl !== null && (
                  <div className="row">
                    <span>{ui.targetCplLabel}</span>
                    <strong dir="ltr">{fmtMoney(lang, calc.data.targetCpl)}</strong>
                  </div>
                )}
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid rgba(128,128,128,0.2)', margin: '0.15rem 0' }} />

              <div className="stack">
                <div className="row">
                  <span>{ui.actualRoasLabel}</span>
                  <strong dir="ltr">{fmtRatio(lang, calc.data.actualRoas)}</strong>
                </div>
                <div className="row">
                  <span>{ui.actualCpaLabel}</span>
                  <strong dir="ltr">
                    {calc.data.actualCpa !== null
                      ? fmtMoney(lang, calc.data.actualCpa)
                      : ui.funnelNotSet}
                  </strong>
                </div>
                <div className="row">
                  <span>
                    {ui.merLabel} <span className="meta">({ui.merHint})</span>
                  </span>
                  <strong dir="ltr">{fmtRatio(lang, calc.data.mer)}</strong>
                </div>
                <div className="row">
                  <span>
                    {ui.poasLabel} <span className="meta">({ui.poasHint})</span>
                  </span>
                  <strong dir="ltr">{fmtRatio(lang, calc.data.poas)}</strong>
                </div>
                <div className="row">
                  <span>{ui.roasGapLabel}</span>
                  <strong dir="ltr">
                    {(calc.data.breakEvenRoasGap >= 0 ? '+' : '−') +
                      fmtRatio(lang, Math.abs(calc.data.breakEvenRoasGap))}
                  </strong>
                </div>
                {calc.data.breakEvenCpaGap !== null && (
                  <div className="row">
                    <span>{ui.cpaHeadroomLabel}</span>
                    <strong dir="ltr">{fmtSignedMoney(lang, calc.data.breakEvenCpaGap)}</strong>
                  </div>
                )}
                {calc.data.netMarginAfterAdsRatio !== null && (
                  <div className="row">
                    <span>{ui.netMarginAfterAdsLabel}</span>
                    <strong dir="ltr">
                      {fmtDecimalPct(lang, calc.data.netMarginAfterAdsRatio * 100)}
                    </strong>
                  </div>
                )}
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid rgba(128,128,128,0.2)', margin: '0.15rem 0' }} />

              {calc.data.mode === 'ecommerce' ? (
                <div className="stack">
                  <div className="row">
                    <span>{ui.netRevenuePerOrderLabel}</span>
                    <strong dir="ltr">{fmtMoney(lang, calc.data.netRevenuePerOrder)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.paymentFeeLabel}</span>
                    <strong dir="ltr">{fmtMoney(lang, calc.data.paymentFeePerOrder)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.variableCostLabel}</span>
                    <strong dir="ltr">{fmtMoney(lang, calc.data.totalVariableCostPerOrder)}</strong>
                  </div>
                  {calc.data.effectiveMarginOnNetRevenue !== null && (
                    <div className="row">
                      <span>{ui.effectiveMarginLabel}</span>
                      <strong dir="ltr">
                        {fmtDecimalPct(lang, calc.data.effectiveMarginOnNetRevenue * 100)}
                      </strong>
                    </div>
                  )}
                </div>
              ) : (
                <div className="stack">
                  {calc.data.avgLifespanMonths !== null && (
                    <div className="row">
                      <span>{ui.avgLifespanLabel}</span>
                      <strong dir="ltr">
                        {fmtOneDecimal(lang, calc.data.avgLifespanMonths)} {ui.monthsUnit}
                      </strong>
                    </div>
                  )}
                  {calc.data.ltvRevenue !== null && (
                    <div className="row">
                      <span>{ui.ltvRevenueLabel}</span>
                      <strong dir="ltr">{fmtMoney(lang, calc.data.ltvRevenue)}</strong>
                    </div>
                  )}
                  {calc.data.paybackMonths !== null && (
                    <div className="row">
                      <span>{ui.paybackLabel}</span>
                      <strong dir="ltr">
                        {fmtOneDecimal(lang, calc.data.paybackMonths)} {ui.monthsUnit}
                      </strong>
                    </div>
                  )}
                  {calc.data.ltvToCac !== null && (
                    <div className="row">
                      <span>{ui.ltvToCacLabel}</span>
                      <strong dir="ltr">{fmtRatio(lang, calc.data.ltvToCac)}</strong>
                    </div>
                  )}
                </div>
              )}

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <Download
                  common={common}
                  text={'\ufeff' + csvText}
                  name="roas-cpa-analysis.csv"
                  type="text/csv"
                />
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
                <button type="button" className="btn" onClick={() => saveScenario('A')}>
                  <IconArrowsExchange size={16} aria-hidden />
                  {ui.saveScenarioA}
                </button>
                <button type="button" className="btn" onClick={() => saveScenario('B')}>
                  <IconArrowsExchange size={16} aria-hidden />
                  {ui.saveScenarioB}
                </button>
              </div>

              <p className="meta" style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-start' }}>
                <IconInfoCircle size={16} aria-hidden style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                <span>{ui.formulaNote}</span>
              </p>
              <p className="meta">{ui.disclaimer}</p>
            </div>
          ) : (
            <p role="alert" style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
              <IconAlertTriangle size={18} aria-hidden style={{ flexShrink: 0 }} />
              <span>{ui['err_' + calc.error] ?? ui.err_invalidNumber}</span>
            </p>
          )}
        </div>
      </div>

      {calc.ok && (
        <>
          {/* Funnel Breakdown */}
          <section className="panel stack">
            <h3>{ui.funnelTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.impressionsLabel}</th>
                    <th>{ui.cpmLabel}</th>
                    <th>{ui.clicksLabel}</th>
                    {calc.data.mode === 'saas' && (
                      <>
                        <th>{ui.leadsLabel}</th>
                        <th>{ui.cplLabel}</th>
                      </>
                    )}
                    <th>
                      {calc.data.mode === 'ecommerce'
                        ? ui.conversionsLabel
                        : ui.conversionsSaasLabel}
                    </th>
                    <th>{ui.attributedRevenueLabel}</th>
                    <th>{ui.blendedRevenueLabel}</th>
                    <th>{ui.grossProfitLabel}</th>
                    <th>{ui.adSpendLabel}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td dir="ltr">
                      {calc.data.impressions !== null
                        ? fmtInt(lang, calc.data.impressions)
                        : ui.funnelNotSet}
                    </td>
                    <td dir="ltr">
                      {calc.data.cpm !== null ? fmtMoney(lang, calc.data.cpm) : ui.funnelNotSet}
                    </td>
                    <td dir="ltr">{fmtInt(lang, calc.data.clicks)}</td>
                    {calc.data.mode === 'saas' && (
                      <>
                        <td dir="ltr">
                          {calc.data.leads !== null
                            ? fmtOneDecimal(lang, calc.data.leads)
                            : ui.funnelNotSet}
                        </td>
                        <td dir="ltr">
                          {calc.data.cpl !== null
                            ? fmtMoney(lang, calc.data.cpl)
                            : ui.funnelNotSet}
                        </td>
                      </>
                    )}
                    <td dir="ltr">{fmtOneDecimal(lang, calc.data.conversions)}</td>
                    <td dir="ltr">{fmtMoney(lang, calc.data.revenue)}</td>
                    <td dir="ltr">{fmtMoney(lang, calc.data.blendedRevenue)}</td>
                    <td dir="ltr">{fmtMoney(lang, calc.data.grossProfit)}</td>
                    <td dir="ltr">{fmtMoney(lang, calc.data.monthlyAdSpend)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Interactive Profit vs. ROAS Curve */}
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.15rem' }}>
              <h3>{ui.curveTitle}</h3>
              <p className="meta">{ui.curveSubtitle}</p>
            </div>
            <ProfitCurveChart lang={lang} ui={ui} data={calc.data} />
          </section>

          {/* Sensitivity Matrix + Lever Impact */}
          <section className="panel stack">
            <div className="stack" style={{ gap: '0.15rem' }}>
              <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconTable size={20} aria-hidden />
                {ui.matrixTitle}
              </h3>
              <p className="meta">{ui.matrixSubtitle}</p>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.matrixCornerLabel}</th>
                    {calc.data.sensitivity.cpcValues.map((cpcVal, idx) => (
                      <th key={idx} dir="ltr" style={{ textAlign: 'center' }}>
                        {fmtMoney(lang, cpcVal)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {calc.data.sensitivity.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      <th scope="row" dir="ltr" style={{ whiteSpace: 'nowrap' }}>
                        {fmtDecimalPct(lang, calc.data.sensitivity.cvrValues[rIdx])}
                      </th>
                      {row.map((cell, cIdx) => {
                        const cellColors = statusColors(cell.status);
                        return (
                          <td
                            key={cIdx}
                            aria-current={cell.isCurrent ? 'true' : undefined}
                            style={{
                              padding: '0.2rem',
                              textAlign: 'center',
                              background: cellColors.bg,
                              border: cell.isCurrent
                                ? `2px solid ${cellColors.text}`
                                : `1px solid ${cellColors.border}`,
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setActivePreset(null);
                                setForm((prev) => ({
                                  ...prev,
                                  cpc: String(cell.cpc),
                                  cvrPct: String(cell.cvrPct),
                                }));
                              }}
                              style={{
                                width: '100%',
                                background: 'transparent',
                                border: 'none',
                                color: 'inherit',
                                padding: '0.35rem 0.25rem',
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                                fontSize: '0.82rem',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '0.1rem',
                              }}
                            >
                              <strong dir="ltr" style={{ color: cellColors.text }}>
                                {fmtCompact(lang, cell.netProfit)}
                              </strong>
                              <span dir="ltr" className="meta" style={{ fontSize: '0.76rem' }}>
                                {fmtRatio(lang, cell.roas)}
                              </span>
                              {cell.isCurrent && (
                                <span
                                  style={{
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    color: cellColors.text,
                                  }}
                                >
                                  {ui.matrixSelectedBadge}
                                </span>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="meta">{ui.matrixHint}</p>

            {/* Lever comparison strip */}
            <div className="output stack" style={{ padding: '0.8rem', gap: '0.45rem' }}>
              <strong>{ui.leverTitle}</strong>
              <div className="pair">
                <div className="row">
                  <span>{ui.leverCvrLift}</span>
                  <strong dir="ltr">
                    {fmtSignedMoney(lang, calc.data.leverImpact.cvrLift20ProfitDelta)}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.leverCpcDrop}</span>
                  <strong dir="ltr">
                    {fmtSignedMoney(lang, calc.data.leverImpact.cpcDrop20ProfitDelta)}
                  </strong>
                </div>
              </div>
              <p className="meta" style={{ margin: 0 }}>
                {calc.data.leverImpact.strongerLever === 'cpc'
                  ? ui.leverStrongerCpc
                  : calc.data.leverImpact.strongerLever === 'cvr'
                    ? ui.leverStrongerCvr
                    : ui.leverStrongerEqual}{' '}
                {ui.leverNote}
              </p>
            </div>
          </section>

          {/* Scenario A/B comparison drawer */}
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3 className="row" style={{ justifyContent: 'flex-start', gap: '0.45rem' }}>
                <IconArrowsExchange size={20} aria-hidden />
                {ui.scenariosTitle}
              </h3>
              {(scenarioA || scenarioB) && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setScenarioA(null);
                    setScenarioB(null);
                  }}
                >
                  <IconTrash size={16} aria-hidden />
                  {ui.clearScenarios}
                </button>
              )}
            </div>

            {!scenarioA && !scenarioB ? (
              <p className="meta">{ui.scenarioEmptyHint}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.scenarioMetricCol}</th>
                      <th>
                        {ui.scenarioALabel}
                        {scenarioA && (
                          <div className="meta" style={{ fontWeight: 400 }}>
                            {scenarioA.label}{' '}
                            <button
                              type="button"
                              className="btn"
                              style={{ padding: '0.1rem 0.45rem', fontSize: '0.75rem' }}
                              onClick={() => loadScenario(scenarioA)}
                            >
                              {ui.loadScenario}
                            </button>
                          </div>
                        )}
                      </th>
                      <th>
                        {ui.scenarioBLabel}
                        {scenarioB && (
                          <div className="meta" style={{ fontWeight: 400 }}>
                            {scenarioB.label}{' '}
                            <button
                              type="button"
                              className="btn"
                              style={{ padding: '0.1rem 0.45rem', fontSize: '0.75rem' }}
                              onClick={() => loadScenario(scenarioB)}
                            >
                              {ui.loadScenario}
                            </button>
                          </div>
                        )}
                      </th>
                      <th>{ui.scenarioDeltaCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{ui.scenarioModeCol}</td>
                      <td>
                        {scenarioA
                          ? scenarioA.data.mode === 'ecommerce'
                            ? ui.modeEcommerce
                            : ui.modeSaas
                          : ui.funnelNotSet}
                      </td>
                      <td>
                        {scenarioB
                          ? scenarioB.data.mode === 'ecommerce'
                            ? ui.modeEcommerce
                            : ui.modeSaas
                          : ui.funnelNotSet}
                      </td>
                      <td>{ui.funnelNotSet}</td>
                    </tr>
                    <tr>
                      <td>{ui.contributionMarginLabel}</td>
                      <td dir="ltr">
                        {scenarioA ? fmtMoney(lang, scenarioA.data.contributionMargin) : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioB ? fmtMoney(lang, scenarioB.data.contributionMargin) : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioA && scenarioB
                          ? fmtSignedMoney(
                              lang,
                              scenarioB.data.contributionMargin - scenarioA.data.contributionMargin,
                            )
                          : ui.funnelNotSet}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.breakEvenRoasLabel}</td>
                      <td dir="ltr">
                        {scenarioA ? fmtRatio(lang, scenarioA.data.breakEvenRoas) : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioB ? fmtRatio(lang, scenarioB.data.breakEvenRoas) : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioA && scenarioB
                          ? (scenarioB.data.breakEvenRoas - scenarioA.data.breakEvenRoas >= 0
                              ? '+'
                              : '−') +
                            fmtRatio(
                              lang,
                              Math.abs(
                                scenarioB.data.breakEvenRoas - scenarioA.data.breakEvenRoas,
                              ),
                            )
                          : ui.funnelNotSet}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.maxAllowableCpaLabel}</td>
                      <td dir="ltr">
                        {scenarioA ? fmtMoney(lang, scenarioA.data.maxAllowableCpa) : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioB ? fmtMoney(lang, scenarioB.data.maxAllowableCpa) : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioA && scenarioB
                          ? fmtSignedMoney(
                              lang,
                              scenarioB.data.maxAllowableCpa - scenarioA.data.maxAllowableCpa,
                            )
                          : ui.funnelNotSet}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.actualRoasLabel}</td>
                      <td dir="ltr">
                        {scenarioA ? fmtRatio(lang, scenarioA.data.actualRoas) : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioB ? fmtRatio(lang, scenarioB.data.actualRoas) : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioA && scenarioB
                          ? (scenarioB.data.actualRoas - scenarioA.data.actualRoas >= 0
                              ? '+'
                              : '−') +
                            fmtRatio(
                              lang,
                              Math.abs(scenarioB.data.actualRoas - scenarioA.data.actualRoas),
                            )
                          : ui.funnelNotSet}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.actualCpaLabel}</td>
                      <td dir="ltr">
                        {scenarioA && scenarioA.data.actualCpa !== null
                          ? fmtMoney(lang, scenarioA.data.actualCpa)
                          : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioB && scenarioB.data.actualCpa !== null
                          ? fmtMoney(lang, scenarioB.data.actualCpa)
                          : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioA &&
                        scenarioB &&
                        scenarioA.data.actualCpa !== null &&
                        scenarioB.data.actualCpa !== null
                          ? fmtSignedMoney(
                              lang,
                              scenarioB.data.actualCpa - scenarioA.data.actualCpa,
                            )
                          : ui.funnelNotSet}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.poasLabel}</td>
                      <td dir="ltr">
                        {scenarioA ? fmtRatio(lang, scenarioA.data.poas) : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioB ? fmtRatio(lang, scenarioB.data.poas) : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioA && scenarioB
                          ? (scenarioB.data.poas - scenarioA.data.poas >= 0 ? '+' : '−') +
                            fmtRatio(lang, Math.abs(scenarioB.data.poas - scenarioA.data.poas))
                          : ui.funnelNotSet}
                      </td>
                    </tr>
                    <tr>
                      <td>{ui.merLabel}</td>
                      <td dir="ltr">
                        {scenarioA ? fmtRatio(lang, scenarioA.data.mer) : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioB ? fmtRatio(lang, scenarioB.data.mer) : ui.funnelNotSet}
                      </td>
                      <td dir="ltr">
                        {scenarioA && scenarioB
                          ? (scenarioB.data.mer - scenarioA.data.mer >= 0 ? '+' : '−') +
                            fmtRatio(lang, Math.abs(scenarioB.data.mer - scenarioA.data.mer))
                          : ui.funnelNotSet}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <strong>{ui.netProfitLabel}</strong>
                      </td>
                      <td dir="ltr">
                        <strong>
                          {scenarioA
                            ? fmtSignedMoney(lang, scenarioA.data.netProfit)
                            : ui.funnelNotSet}
                        </strong>
                      </td>
                      <td dir="ltr">
                        <strong>
                          {scenarioB
                            ? fmtSignedMoney(lang, scenarioB.data.netProfit)
                            : ui.funnelNotSet}
                        </strong>
                      </td>
                      <td dir="ltr">
                        <strong>
                          {scenarioA && scenarioB
                            ? fmtSignedMoney(
                                lang,
                                scenarioB.data.netProfit - scenarioA.data.netProfit,
                              )
                            : ui.funnelNotSet}
                        </strong>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
