import { useState, type PointerEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildCashChartGeometry,
  buildMrrChartGeometry,
  buildSaasCsv,
  CURRENCIES,
  CURRENCY_META,
  DEFAULT_INPUT,
  forecastSaas,
  LIMITS,
  PRESET_IDS,
  PRESETS,
  type CurrencyCode,
  type PresetId,
  type SaasChartPoint,
  type SaasInput,
} from './saas';

type NumericField = Exclude<keyof SaasInput, 'currency'>;

type FormState = Record<NumericField, string> & {
  currency: CurrencyCode;
};

type ChartTab = 'mrr' | 'cash';

function toFormState(input: SaasInput): FormState {
  return {
    currency: input.currency,
    startingMrr: String(input.startingMrr),
    newCustomersPerMonth: String(input.newCustomersPerMonth),
    arpu: String(input.arpu),
    monthlyChurnPct: String(input.monthlyChurnPct),
    monthlyExpansionPct: String(input.monthlyExpansionPct),
    grossMarginPct: String(input.grossMarginPct),
    cac: String(input.cac),
    startingCash: String(input.startingCash),
    monthlyFixedOpEx: String(input.monthlyFixedOpEx),
    horizonMonths: String(input.horizonMonths),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): SaasInput {
  return {
    currency: form.currency,
    startingMrr: parseField(form.startingMrr),
    newCustomersPerMonth: parseField(form.newCustomersPerMonth),
    arpu: parseField(form.arpu),
    monthlyChurnPct: parseField(form.monthlyChurnPct),
    monthlyExpansionPct: parseField(form.monthlyExpansionPct),
    grossMarginPct: parseField(form.grossMarginPct),
    cac: parseField(form.cac),
    startingCash: parseField(form.startingCash),
    monthlyFixedOpEx: parseField(form.monthlyFixedOpEx),
    horizonMonths: parseField(form.horizonMonths),
  };
}

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

const COLOR_MRR = '#2563eb';
const COLOR_STEADY = '#d97706';
const COLOR_CASH_POS = '#0d9488';
const COLOR_CASH_NEG = '#e11d48';
const COLOR_BREAKEVEN = '#059669';

function MrrChart({
  points,
  steadyStateMrr,
  inspectMonth,
  onInspectMonth,
  chartAriaLabel,
  monthTagTemplate,
  steadyBadge,
  formatCompact,
}: {
  points: readonly SaasChartPoint[];
  steadyStateMrr: number | null;
  inspectMonth: number;
  onInspectMonth: (month: number) => void;
  chartAriaLabel: string;
  monthTagTemplate: string;
  steadyBadge: string;
  formatCompact: (value: number) => string;
}) {
  const geo = buildMrrChartGeometry(points, steadyStateMrr);
  const maxMonth = Math.max(1, points[points.length - 1]?.month ?? 1);
  const safeMonth = Math.min(Math.max(0, inspectMonth), maxMonth);
  const activeCoord = geo.coords[safeMonth] ?? geo.coords[geo.coords.length - 1];

  const handlePointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * geo.width;
    const ratio = (svgX - geo.padLeft) / geo.plotW;
    const clamped = Math.min(Math.max(ratio, 0), 1);
    onInspectMonth(Math.round(clamped * maxMonth));
  };

  return (
    <svg
      role="img"
      aria-label={chartAriaLabel}
      viewBox={`0 0 ${geo.width} ${geo.height}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        direction: 'ltr',
        touchAction: 'pan-y',
      }}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse' || e.buttons === 1) handlePointer(e);
      }}
      onPointerDown={handlePointer}
    >
      {geo.yTicks.map((tick, idx) => {
        const y = geo.padTop + (1 - tick / geo.maxVal) * geo.plotH;
        return (
          <g key={idx}>
            <line
              x1={geo.padLeft}
              y1={y}
              x2={geo.width - geo.padRight}
              y2={y}
              stroke="currentColor"
              strokeOpacity={idx === 0 ? 0.35 : 0.14}
              strokeWidth="1"
            />
            <text
              x={geo.padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fill="currentColor"
              fillOpacity="0.72"
              fontSize="11"
            >
              {formatCompact(tick)}
            </text>
          </g>
        );
      })}

      <path d={geo.areaPath} fill={COLOR_MRR} fillOpacity="0.16" />
      <path
        d={geo.linePath}
        fill="none"
        stroke={COLOR_MRR}
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {geo.steadyStateY !== null && (
        <g>
          <line
            x1={geo.padLeft}
            y1={geo.steadyStateY}
            x2={geo.width - geo.padRight}
            y2={geo.steadyStateY}
            stroke={COLOR_STEADY}
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />
          <text
            x={geo.width - geo.padRight - 4}
            y={Math.max(geo.padTop + 11, geo.steadyStateY - 5)}
            textAnchor="end"
            fill={COLOR_STEADY}
            fontSize="10.5"
            fontWeight="700"
          >
            {steadyBadge}
          </text>
        </g>
      )}

      {activeCoord && (
        <g>
          <line
            x1={activeCoord.x}
            y1={geo.padTop}
            x2={activeCoord.x}
            y2={geo.padTop + geo.plotH}
            stroke="currentColor"
            strokeOpacity="0.4"
            strokeWidth="1.2"
          />
          <circle
            cx={activeCoord.x}
            cy={activeCoord.yMrr}
            r="4.5"
            fill={COLOR_MRR}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </g>
      )}

      {geo.xTicks.map((m) => {
        const x = geo.padLeft + (m / maxMonth) * geo.plotW;
        return (
          <g key={m}>
            <line
              x1={x}
              y1={geo.padTop + geo.plotH}
              x2={x}
              y2={geo.padTop + geo.plotH + 5}
              stroke="currentColor"
              strokeOpacity="0.3"
              strokeWidth="1"
            />
            <text
              x={x}
              y={geo.height - 14}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity="0.72"
              fontSize="11"
            >
              {interpolate(monthTagTemplate, { month: m })}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function CashChart({
  points,
  breakevenMonth,
  cashOutMonth,
  inspectMonth,
  onInspectMonth,
  chartAriaLabel,
  monthTagTemplate,
  breakevenBadge,
  cashOutBadge,
  formatCompact,
}: {
  points: readonly SaasChartPoint[];
  breakevenMonth: number | null;
  cashOutMonth: number | null;
  inspectMonth: number;
  onInspectMonth: (month: number) => void;
  chartAriaLabel: string;
  monthTagTemplate: string;
  breakevenBadge: string;
  cashOutBadge: string;
  formatCompact: (value: number) => string;
}) {
  const geo = buildCashChartGeometry(points);
  const maxMonth = Math.max(1, points[points.length - 1]?.month ?? 1);
  const safeMonth = Math.min(Math.max(0, inspectMonth), maxMonth);
  const activeCoord = geo.coords[safeMonth] ?? geo.coords[geo.coords.length - 1];
  const activePoint = points[safeMonth] ?? points[points.length - 1];
  const beCoord =
    breakevenMonth !== null && breakevenMonth <= maxMonth
      ? geo.coords.find((c) => c.month === breakevenMonth)
      : undefined;
  const outCoord =
    cashOutMonth !== null && cashOutMonth <= maxMonth
      ? geo.coords.find((c) => c.month === cashOutMonth)
      : undefined;
  const span = Math.max(1, geo.maxVal - geo.minVal);

  const handlePointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * geo.width;
    const ratio = (svgX - geo.padLeft) / geo.plotW;
    const clamped = Math.min(Math.max(ratio, 0), 1);
    onInspectMonth(Math.round(clamped * maxMonth));
  };

  const endsNegative = (points[points.length - 1]?.cash ?? 0) < 0;
  const strokeColor = endsNegative ? COLOR_CASH_NEG : COLOR_CASH_POS;

  return (
    <svg
      role="img"
      aria-label={chartAriaLabel}
      viewBox={`0 0 ${geo.width} ${geo.height}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        direction: 'ltr',
        touchAction: 'pan-y',
      }}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse' || e.buttons === 1) handlePointer(e);
      }}
      onPointerDown={handlePointer}
    >
      {geo.yTicks.map((tick, idx) => {
        const y = geo.padTop + (1 - (tick - geo.minVal) / span) * geo.plotH;
        const isZero = Math.abs(tick) < 1e-6;
        return (
          <g key={idx}>
            <line
              x1={geo.padLeft}
              y1={y}
              x2={geo.width - geo.padRight}
              y2={y}
              stroke="currentColor"
              strokeOpacity={isZero ? 0.55 : 0.14}
              strokeWidth={isZero ? '1.5' : '1'}
            />
            <text
              x={geo.padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fill="currentColor"
              fillOpacity={isZero ? 0.92 : 0.72}
              fontSize="11"
            >
              {formatCompact(tick)}
            </text>
          </g>
        );
      })}

      <path d={geo.areaPath} fill={strokeColor} fillOpacity="0.16" />
      <path
        d={geo.linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {beCoord && (
        <g>
          <line
            x1={beCoord.x}
            y1={geo.padTop}
            x2={beCoord.x}
            y2={geo.padTop + geo.plotH}
            stroke={COLOR_BREAKEVEN}
            strokeWidth="1.4"
            strokeDasharray="4 4"
          />
          <text
            x={Math.min(Math.max(beCoord.x + 4, geo.padLeft + 4), geo.width - geo.padRight - 72)}
            y={geo.padTop + 12}
            fill={COLOR_BREAKEVEN}
            fontSize="10.5"
            fontWeight="700"
          >
            {breakevenBadge} ({interpolate(monthTagTemplate, { month: breakevenMonth ?? 0 })})
          </text>
        </g>
      )}

      {outCoord && (
        <g>
          <line
            x1={outCoord.x}
            y1={geo.padTop}
            x2={outCoord.x}
            y2={geo.padTop + geo.plotH}
            stroke={COLOR_CASH_NEG}
            strokeWidth="1.4"
            strokeDasharray="4 4"
          />
          <text
            x={Math.min(Math.max(outCoord.x + 4, geo.padLeft + 4), geo.width - geo.padRight - 72)}
            y={geo.padTop + (beCoord ? 26 : 12)}
            fill={COLOR_CASH_NEG}
            fontSize="10.5"
            fontWeight="700"
          >
            {cashOutBadge} ({interpolate(monthTagTemplate, { month: cashOutMonth ?? 0 })})
          </text>
        </g>
      )}

      {activeCoord && activePoint && (
        <g>
          <line
            x1={activeCoord.x}
            y1={geo.padTop}
            x2={activeCoord.x}
            y2={geo.padTop + geo.plotH}
            stroke="currentColor"
            strokeOpacity="0.4"
            strokeWidth="1.2"
          />
          <circle
            cx={activeCoord.x}
            cy={activeCoord.yCash}
            r="4.5"
            fill={activePoint.cash < 0 ? COLOR_CASH_NEG : COLOR_CASH_POS}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </g>
      )}

      {geo.xTicks.map((m) => {
        const x = geo.padLeft + (m / maxMonth) * geo.plotW;
        return (
          <g key={m}>
            <line
              x1={x}
              y1={geo.padTop + geo.plotH}
              x2={x}
              y2={geo.padTop + geo.plotH + 5}
              stroke="currentColor"
              strokeOpacity="0.3"
              strokeWidth="1"
            />
            <text
              x={x}
              y={geo.height - 14}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity="0.72"
              fontSize="11"
            >
              {interpolate(monthTagTemplate, { month: m })}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));
  const [activePreset, setActivePreset] = useState<PresetId | null>('seed-bootstrapped');
  const [chartTab, setChartTab] = useState<ChartTab>('mrr');
  const [inspectMonth, setInspectMonth] = useState<number>(DEFAULT_INPUT.horizonMonths);

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (field !== 'currency') {
      setActivePreset(null);
    }
  };

  const applyPreset = (presetId: PresetId) => {
    const preset = PRESETS[presetId];
    setForm({ ...toFormState(preset), currency: form.currency });
    setActivePreset(presetId);
    setInspectMonth(preset.horizonMonths);
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_INPUT));
    setActivePreset('seed-bootstrapped');
    setChartTab('mrr');
    setInspectMonth(DEFAULT_INPUT.horizonMonths);
  };

  const res = forecastSaas(toInput(form));
  const currencyMeta = CURRENCY_META[form.currency];

  const formatMoney = (value: number, decimals = 2): string => {
    const formatted = formatNumber(lang, Math.abs(value), {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    const signed = value < -0.005 ? `−${formatted}` : formatted;
    return `${currencyMeta.symbol}${signed}`;
  };

  const formatMoneyWhole = (value: number): string => {
    const formatted = formatNumber(lang, Math.abs(value), {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
    const signed = value < -0.5 ? `−${formatted}` : formatted;
    return `${currencyMeta.symbol}${signed}`;
  };

  const formatCompact = (value: number): string => {
    const absVal = Math.abs(value);
    const num = formatNumber(lang, absVal, {
      notation: absVal >= 1000 ? 'compact' : 'standard',
      maximumFractionDigits: absVal >= 1000 ? 1 : 0,
    });
    const signed = value < -0.5 ? `−${num}` : num;
    return `${currencyMeta.symbol}${signed}`;
  };

  const formatPct = (pct: number): string =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const formatOneDec = (val: number): string =>
    formatNumber(lang, val, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const formatRatio = (val: number | null, digits = 1): string =>
    val === null
      ? ui.notApplicable
      : `${formatNumber(lang, val, {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        })}${ui.ratioSuffix}`;

  const formatInt = (val: number): string =>
    formatNumber(lang, val, { maximumFractionDigits: 0 });

  const presetLabel = (presetId: PresetId): string => {
    if (presetId === 'seed-bootstrapped') return ui.presetSeedBootstrapped;
    if (presetId === 'vc-growth') return ui.presetVcGrowth;
    if (presetId === 'ramen-saas') return ui.presetRamenSaas;
    return ui.presetHighChurn;
  };

  const currencyLabel = (code: CurrencyCode): string => {
    if (code === 'USD') return ui.currencyUSD;
    if (code === 'EUR') return ui.currencyEUR;
    return ui.currencyGBP;
  };

  const csv = res.ok
    ? buildSaasCsv(res.data.schedule, {
        month: ui.colMonth,
        startingMrr: ui.colStartMrr,
        newMrr: ui.colNewMrr,
        expansionMrr: ui.colExpansion,
        churnedMrr: ui.colChurned,
        netNewMrr: ui.colNetNew,
        endingMrr: ui.colEndMrr,
        endingArr: ui.colEndArr,
        grossProfit: ui.colGrossProfit,
        acquisitionSpend: ui.colAcqSpend,
        fixedOpEx: ui.colOpEx,
        netCashFlow: ui.colNetCash,
        endingCash: ui.colEndCash,
        quickRatio: ui.colQuickRatio,
      })
    : '';

  const runwayDisplay = (): string => {
    if (!res.ok) return ui.notApplicable;
    if (res.data.isDefaultAlive) return ui.defaultAlive;
    return interpolate(ui.runwayMonthsValue, {
      months: formatOneDec(res.data.exactRunwayMonths ?? 0),
    });
  };

  const runwayNote = (): string => {
    if (!res.ok) return '';
    if (res.data.isDefaultAlive) {
      if (res.data.breakevenMonth === 1) return ui.defaultAliveImmediate;
      if (res.data.breakevenMonth !== null) {
        return interpolate(ui.defaultAliveNote, {
          month: formatInt(res.data.breakevenMonth),
        });
      }
      return ui.defaultAlive;
    }
    return interpolate(ui.runwayDepletedNote, {
      month: formatInt(res.data.cashOutMonth ?? 1),
    });
  };

  const summaryText = res.ok
    ? [
        ui.summaryTitle,
        `${ui.statEndingArr}: ${formatMoney(res.data.endingArr)} (${formatMoney(res.data.endingMrr)})`,
        `${ui.statRunway}: ${runwayDisplay()} — ${runwayNote()}`,
        `${ui.statNrr}: ${formatPct(res.data.nrrAnnualizedPct)} | ${ui.metricGrr}: ${formatPct(res.data.grrAnnualizedPct)}`,
        `${ui.statLtvCac}: ${formatRatio(res.data.ltvToCac)} | ${ui.metricLtv}: ${res.data.ltv !== null ? formatMoney(res.data.ltv) : ui.infiniteNote}`,
        `${ui.metricCacPayback}: ${res.data.cacPaybackMonths !== null ? interpolate(ui.monthsUnit, { months: formatOneDec(res.data.cacPaybackMonths) }) : ui.notApplicable}`,
        `${ui.metricQuickRatioM1}: ${formatRatio(res.data.quickRatioMonth1, 2)}`,
        `${ui.metricRuleOf40}: ${res.data.ruleOf40 !== null ? formatOneDec(res.data.ruleOf40) : ui.notApplicable}`,
        ui.disclaimer,
      ].join('\n')
    : '';

  const grrBench = (grr: number): string =>
    grr >= 90 ? ui.benchStrong : grr >= 80 ? ui.benchHealthy : grr >= 65 ? ui.benchWatch : ui.benchRisk;

  const ltvCacBench = (ratio: number | null): string =>
    ratio === null
      ? ui.notApplicable
      : ratio >= 5
        ? ui.benchStrong
        : ratio >= 3
          ? ui.benchHealthy
          : ratio >= 1.5
            ? ui.benchWatch
            : ui.benchRisk;

  const paybackBench = (months: number | null): string =>
    months === null
      ? ui.notApplicable
      : months <= 6
        ? ui.benchStrong
        : months <= 12
          ? ui.benchHealthy
          : months <= 18
            ? ui.benchWatch
            : ui.benchRisk;

  const quickBench = (qr: number | null): string =>
    qr === null
      ? ui.notApplicable
      : qr >= 4
        ? ui.benchStrong
        : qr >= 2
          ? ui.benchHealthy
          : qr >= 1
            ? ui.benchWatch
            : ui.benchRisk;

  const rule40Bench = (score: number | null): string =>
    score === null
      ? ui.notApplicable
      : score >= 40
        ? ui.benchStrong
        : score >= 20
          ? ui.benchHealthy
          : score >= 0
            ? ui.benchWatch
            : ui.benchRisk;

  const activePoint = res.ok
    ? res.data.chartPoints[Math.min(Math.max(0, inspectMonth), res.data.input.horizonMonths)] ??
      res.data.chartPoints[res.data.chartPoints.length - 1]
    : null;

  const healthRows = res.ok
    ? [
        {
          label: ui.metricStartingArr,
          value: formatMoneyWhole(res.data.startingArr),
          bench: '',
        },
        {
          label: ui.metricEndingMrr,
          value: `${formatMoney(res.data.endingMrr)} (${res.data.totalNetNewMrr >= 0 ? '+' : ''}${formatMoneyWhole(res.data.totalNetNewMrr)})`,
          bench: res.data.totalNetNewMrr > 0 ? ui.benchHealthy : ui.benchRisk,
        },
        {
          label: ui.metricLtv,
          value: res.data.ltv !== null ? formatMoney(res.data.ltv) : ui.infiniteNote,
          bench: ltvCacBench(res.data.ltvToCac),
        },
        {
          label: ui.metricCacPayback,
          value:
            res.data.cacPaybackMonths !== null
              ? interpolate(ui.monthsUnit, { months: formatOneDec(res.data.cacPaybackMonths) })
              : ui.notApplicable,
          bench: paybackBench(res.data.cacPaybackMonths),
        },
        {
          label: ui.metricGrr,
          value: formatPct(res.data.grrAnnualizedPct),
          bench: grrBench(res.data.grrAnnualizedPct),
        },
        {
          label: ui.metricQuickRatioM1,
          value: formatRatio(res.data.quickRatioMonth1, 2),
          bench: quickBench(res.data.quickRatioMonth1),
        },
        {
          label: interpolate(ui.metricQuickRatioEnd, { month: formatInt(res.data.input.horizonMonths) }),
          value: formatRatio(res.data.quickRatioEnding, 2),
          bench: quickBench(res.data.quickRatioEnding),
        },
        {
          label: ui.metricRuleOf40,
          value: res.data.ruleOf40 !== null ? formatOneDec(res.data.ruleOf40) : ui.notApplicable,
          bench: rule40Bench(res.data.ruleOf40),
        },
        {
          label: ui.metricGrowthAndMargin,
          value: `${res.data.trailingAnnualGrowthPct !== null ? formatPct(res.data.trailingAnnualGrowthPct) : ui.notApplicable} / ${res.data.endingNetMarginPct !== null ? formatPct(res.data.endingNetMarginPct) : ui.notApplicable}`,
          bench: '',
        },
        {
          label: ui.metricSteadyState,
          value:
            res.data.steadyStateMrr !== null
              ? formatMoneyWhole(res.data.steadyStateMrr)
              : ui.metricNoCeiling,
          bench: res.data.steadyStateMrr === null ? ui.benchStrong : '',
        },
        {
          label: ui.metricBreakeven,
          value:
            res.data.breakevenMonth !== null
              ? interpolate(ui.monthTag, { month: formatInt(res.data.breakevenMonth) })
              : ui.metricBreakevenNotReached,
          bench: res.data.isDefaultAlive ? ui.benchStrong : ui.benchRisk,
        },
        {
          label: ui.metricPeakBurn,
          value: formatMoneyWhole(res.data.peakMonthlyBurn),
          bench: '',
        },
        {
          label: interpolate(ui.metricEndingCash, { month: formatInt(res.data.input.horizonMonths) }),
          value: formatMoney(res.data.endingCash),
          bench: res.data.endingCash >= 0 ? ui.benchHealthy : ui.benchRisk,
        },
      ]
    : [];

  return (
    <div className="stack">
      <div className="panel stack">
        <span className="meta">
          <strong>{ui.presetsHeading}</strong>
        </span>
        <div className="actions">
          {PRESET_IDS.map((presetId) => (
            <button
              key={presetId}
              type="button"
              className={activePreset === presetId ? 'btn primary' : 'btn'}
              aria-pressed={activePreset === presetId}
              onClick={() => applyPreset(presetId)}
            >
              {presetLabel(presetId)}
            </button>
          ))}
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <h2>{ui.inputsHeading}</h2>

          <div className="pair">
            <label>
              {ui.currencyLabel}
              <select
                value={form.currency}
                onChange={(e) => updateField('currency', e.target.value as CurrencyCode)}
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {currencyLabel(code)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.horizonMonths}
              <input
                type="number"
                min={LIMITS.minHorizonMonths}
                max={LIMITS.maxHorizonMonths}
                step={1}
                value={form.horizonMonths}
                onChange={(e) => {
                  const val = e.target.value;
                  updateField('horizonMonths', val);
                  const parsed = Number(val);
                  if (
                    Number.isInteger(parsed) &&
                    parsed >= LIMITS.minHorizonMonths &&
                    parsed <= LIMITS.maxHorizonMonths
                  ) {
                    setInspectMonth((prev) => Math.min(prev, parsed));
                  }
                }}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.startingMrr}
              <input
                type="number"
                min={LIMITS.minStartingMrr}
                max={LIMITS.maxStartingMrr}
                step="any"
                value={form.startingMrr}
                onChange={(e) => updateField('startingMrr', e.target.value)}
              />
            </label>
            <label>
              {ui.newCustomersPerMonth}
              <input
                type="number"
                min={LIMITS.minNewCustomers}
                max={LIMITS.maxNewCustomers}
                step={1}
                value={form.newCustomersPerMonth}
                onChange={(e) => updateField('newCustomersPerMonth', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.arpu}
              <input
                type="number"
                min={LIMITS.minArpu}
                max={LIMITS.maxArpu}
                step="any"
                value={form.arpu}
                onChange={(e) => updateField('arpu', e.target.value)}
              />
            </label>
            <label>
              {ui.cac}
              <input
                type="number"
                min={LIMITS.minCac}
                max={LIMITS.maxCac}
                step="any"
                value={form.cac}
                onChange={(e) => updateField('cac', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.monthlyChurnPct}
              <input
                type="number"
                min={LIMITS.minChurnPct}
                max={LIMITS.maxChurnPct}
                step="0.1"
                value={form.monthlyChurnPct}
                onChange={(e) => updateField('monthlyChurnPct', e.target.value)}
              />
            </label>
            <label>
              {ui.monthlyExpansionPct}
              <input
                type="number"
                min={LIMITS.minExpansionPct}
                max={LIMITS.maxExpansionPct}
                step="0.1"
                value={form.monthlyExpansionPct}
                onChange={(e) => updateField('monthlyExpansionPct', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.grossMarginPct}
              <input
                type="number"
                min={LIMITS.minGrossMarginPct}
                max={LIMITS.maxGrossMarginPct}
                step="0.5"
                value={form.grossMarginPct}
                onChange={(e) => updateField('grossMarginPct', e.target.value)}
              />
            </label>
            <label>
              {ui.startingCash}
              <input
                type="number"
                min={LIMITS.minStartingCash}
                max={LIMITS.maxStartingCash}
                step="any"
                value={form.startingCash}
                onChange={(e) => updateField('startingCash', e.target.value)}
              />
            </label>
          </div>

          <label>
            {ui.monthlyFixedOpEx}
            <input
              type="number"
              min={LIMITS.minOpEx}
              max={LIMITS.maxOpEx}
              step="any"
              value={form.monthlyFixedOpEx}
              onChange={(e) => updateField('monthlyFixedOpEx', e.target.value)}
            />
          </label>

          <div className="actions">
            <button type="button" className="btn" onClick={reset}>
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.summaryHeading}</h2>
          {res.ok ? (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <span>{ui.statEndingArr}</span>
                  <span className="stat" dir="ltr">
                    {formatMoneyWhole(res.data.endingArr)}
                  </span>
                  <span className="meta" dir="ltr">
                    {interpolate(ui.endingMrrMeta, { mrr: formatMoney(res.data.endingMrr) })}
                  </span>
                </div>
                <div className="stack">
                  <span>{ui.statRunway}</span>
                  <span
                    className="stat"
                    style={{ color: res.data.isDefaultAlive ? COLOR_BREAKEVEN : COLOR_CASH_NEG }}
                  >
                    {runwayDisplay()}
                  </span>
                  <span className="meta">{runwayNote()}</span>
                </div>
              </div>

              <div className="pair">
                <div className="stack">
                  <span>{ui.statNrr}</span>
                  <span className="stat" dir="ltr">
                    {formatPct(res.data.nrrAnnualizedPct)}
                  </span>
                  <span className="meta" dir="ltr">
                    {interpolate(ui.grrMeta, { grr: formatPct(res.data.grrAnnualizedPct) })}
                  </span>
                </div>
                <div className="stack">
                  <span>{ui.statLtvCac}</span>
                  <span className="stat" dir="ltr">
                    {formatRatio(res.data.ltvToCac)}
                  </span>
                  <span className="meta" dir="ltr">
                    {interpolate(ui.ltvMeta, {
                      ltv: res.data.ltv !== null ? formatMoney(res.data.ltv) : ui.infiniteNote,
                    })}
                  </span>
                </div>
              </div>

              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="saas-mrr-runway-forecast.csv"
                  type="text/csv"
                />
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
              </div>

              <p className="meta">{ui.disclaimer}</p>
            </div>
          ) : (
            <p role="alert">{ui['err_' + res.error] ?? ui.err_invalidNumber}</p>
          )}
        </div>
      </div>

      {res.ok && (
        <>
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <h3>{ui.chartHeading}</h3>
              <div className="actions" role="tablist" aria-label={ui.chartHeading}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartTab === 'mrr'}
                  className={chartTab === 'mrr' ? 'btn primary' : 'btn'}
                  onClick={() => setChartTab('mrr')}
                >
                  {ui.tabMrrChart}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartTab === 'cash'}
                  className={chartTab === 'cash' ? 'btn primary' : 'btn'}
                  onClick={() => setChartTab('cash')}
                >
                  {ui.tabCashChart}
                </button>
              </div>
            </div>

            {chartTab === 'mrr' ? (
              <MrrChart
                points={res.data.chartPoints}
                steadyStateMrr={res.data.steadyStateMrr}
                inspectMonth={inspectMonth}
                onInspectMonth={setInspectMonth}
                chartAriaLabel={ui.mrrChartAria}
                monthTagTemplate={ui.monthTag}
                steadyBadge={ui.legendSteadyState}
                formatCompact={formatCompact}
              />
            ) : (
              <CashChart
                points={res.data.chartPoints}
                breakevenMonth={res.data.breakevenMonth}
                cashOutMonth={res.data.cashOutMonth}
                inspectMonth={inspectMonth}
                onInspectMonth={setInspectMonth}
                chartAriaLabel={ui.cashChartAria}
                monthTagTemplate={ui.monthTag}
                breakevenBadge={ui.legendBreakeven}
                cashOutBadge={ui.legendCashOut}
                formatCompact={formatCompact}
              />
            )}

            <label className="range">
              <span className="row">
                {ui.inspectMonthLabel}
                <strong dir="ltr">
                  {interpolate(ui.monthTag, {
                    month: formatInt(Math.min(inspectMonth, res.data.input.horizonMonths)),
                  })}
                </strong>
              </span>
              <input
                type="range"
                aria-label={ui.inspectMonthLabel}
                min={0}
                max={res.data.input.horizonMonths}
                step={1}
                value={Math.min(inspectMonth, res.data.input.horizonMonths)}
                onChange={(e) => setInspectMonth(Number(e.target.value))}
              />
            </label>

            {activePoint && (
              <div className="pair">
                <div className="stack">
                  <div className="row">
                    <span>{ui.inspectTotalMrr}</span>
                    <strong dir="ltr">{formatMoney(activePoint.mrr)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.inspectNewMrr}</span>
                    <strong dir="ltr">{formatMoney(activePoint.newMrr)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.inspectExpansionMrr}</span>
                    <strong dir="ltr">{formatMoney(activePoint.expansionMrr)}</strong>
                  </div>
                </div>
                <div className="stack">
                  <div className="row">
                    <span>{ui.inspectChurnedMrr}</span>
                    <strong dir="ltr">{formatMoney(activePoint.churnedMrr)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.inspectNetCashFlow}</span>
                    <strong dir="ltr">{formatMoney(activePoint.netCashFlow)}</strong>
                  </div>
                  <div className="row">
                    <span>{ui.inspectEndingCash}</span>
                    <strong dir="ltr">{formatMoney(activePoint.cash)}</strong>
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="panel stack">
            <h3>{ui.healthHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.metricLabel}</th>
                    <th>{ui.valueLabel}</th>
                    <th>{ui.benchmarkLabel}</th>
                  </tr>
                </thead>
                <tbody>
                  {healthRows.map((row) => (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      <td dir="ltr">{row.value}</td>
                      <td>{row.bench}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel stack">
            <h3>{ui.tableHeading}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colMonth}</th>
                    <th>{ui.colStartMrr}</th>
                    <th>{ui.colNewMrr}</th>
                    <th>{ui.colExpansion}</th>
                    <th>{ui.colChurned}</th>
                    <th>{ui.colNetNew}</th>
                    <th>{ui.colEndMrr}</th>
                    <th>{ui.colEndArr}</th>
                    <th>{ui.colGrossProfit}</th>
                    <th>{ui.colAcqSpend}</th>
                    <th>{ui.colOpEx}</th>
                    <th>{ui.colNetCash}</th>
                    <th>{ui.colEndCash}</th>
                    <th>{ui.colQuickRatio}</th>
                  </tr>
                </thead>
                <tbody>
                  {res.data.schedule.map((row) => (
                    <tr key={row.month}>
                      <td dir="ltr">{interpolate(ui.monthTag, { month: formatInt(row.month) })}</td>
                      <td dir="ltr">{formatMoneyWhole(row.startingMrr)}</td>
                      <td dir="ltr">{formatMoneyWhole(row.newMrr)}</td>
                      <td dir="ltr">{formatMoneyWhole(row.expansionMrr)}</td>
                      <td dir="ltr">{formatMoneyWhole(row.churnedMrr)}</td>
                      <td dir="ltr">{formatMoneyWhole(row.netNewMrr)}</td>
                      <td dir="ltr">{formatMoneyWhole(row.endingMrr)}</td>
                      <td dir="ltr">{formatMoneyWhole(row.endingArr)}</td>
                      <td dir="ltr">{formatMoneyWhole(row.grossProfit)}</td>
                      <td dir="ltr">{formatMoneyWhole(row.acquisitionSpend)}</td>
                      <td dir="ltr">{formatMoneyWhole(row.fixedOpEx)}</td>
                      <td dir="ltr">{formatMoneyWhole(row.netCashFlow)}</td>
                      <td dir="ltr">{formatMoneyWhole(row.endingCash)}</td>
                      <td dir="ltr">{formatRatio(row.quickRatio, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
