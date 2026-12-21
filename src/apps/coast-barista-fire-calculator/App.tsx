import { useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalculator,
  IconCircleCheck,
  IconInfoCircle,
  IconRefresh,
  IconSparkles,
  IconTable,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildProjectionCsv,
  buildSummaryText,
  calculateCoastBarista,
  CURRENCIES,
  DEFAULT_INPUT,
  isCurrencyCode,
  LIMITS,
  PRESETS,
  type CoastBaristaErrorCode,
  type CoastBaristaInput,
  type CoastBaristaResult,
  type CurrencyCode,
  type PresetId,
  type TrajectoryPoint,
  type TrajectoryStatus,
} from './coastFire';

type FormState = {
  currency: CurrencyCode;
  currentAge: string;
  targetRetirementAge: string;
  currentPortfolio: string;
  annualSpending: string;
  annualContribution: string;
  nominalReturnPct: string;
  inflationPct: string;
  swrPct: string;
  baristaAnnualIncome: string;
  healthInsuranceBridge: string;
  baristaAnnualSpending: string;
};

const ERROR_KEYS: Record<CoastBaristaErrorCode, string> = {
  invalidNumber: 'errInvalidNumber',
  invalidCurrentAge: 'errInvalidCurrentAge',
  invalidTargetAge: 'errInvalidTargetAge',
  invalidPortfolio: 'errInvalidPortfolio',
  invalidAnnualSpending: 'errInvalidAnnualSpending',
  invalidContribution: 'errInvalidContribution',
  invalidNominalReturn: 'errInvalidNominalReturn',
  invalidInflation: 'errInvalidInflation',
  invalidSwr: 'errInvalidSwr',
  invalidBaristaIncome: 'errInvalidBaristaIncome',
  invalidHealthBridge: 'errInvalidHealthBridge',
  invalidBaristaSpending: 'errInvalidBaristaSpending',
};

const CURRENCY_LABEL_KEYS: Record<CurrencyCode, string> = {
  USD: 'currencyUSD',
  EUR: 'currencyEUR',
  GBP: 'currencyGBP',
  VND: 'currencyVND',
  CAD: 'currencyCAD',
  AUD: 'currencyAUD',
  SGD: 'currencySGD',
};

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  starter26: 'presetStarter26',
  midCareer35: 'presetMidCareer35',
  coasting40: 'presetCoasting40',
  barista45: 'presetBarista45',
};

function toFormState(input: CoastBaristaInput): FormState {
  return {
    currency: input.currency,
    currentAge: String(input.currentAge),
    targetRetirementAge: String(input.targetRetirementAge),
    currentPortfolio: String(input.currentPortfolio),
    annualSpending: String(input.annualSpending),
    annualContribution: String(input.annualContribution),
    nominalReturnPct: String(input.nominalReturnPct),
    inflationPct: String(input.inflationPct),
    swrPct: String(input.swrPct),
    baristaAnnualIncome: String(input.baristaAnnualIncome),
    healthInsuranceBridge: String(input.healthInsuranceBridge),
    baristaAnnualSpending: String(input.baristaAnnualSpending),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): CoastBaristaInput {
  return {
    currency: form.currency,
    currentAge: parseField(form.currentAge),
    targetRetirementAge: parseField(form.targetRetirementAge),
    currentPortfolio: parseField(form.currentPortfolio),
    annualSpending: parseField(form.annualSpending),
    annualContribution: parseField(form.annualContribution),
    nominalReturnPct: parseField(form.nominalReturnPct),
    inflationPct: parseField(form.inflationPct),
    swrPct: parseField(form.swrPct),
    baristaAnnualIncome: parseField(form.baristaAnnualIncome),
    healthInsuranceBridge: parseField(form.healthInsuranceBridge),
    baristaAnnualSpending: parseField(form.baristaAnnualSpending),
  };
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in values ? String(values[key]) : '',
  );
}

function getCurrencySymbol(code: CurrencyCode): string {
  const match = CURRENCIES.find((c) => c.code === code);
  return match ? match.symbol : '$';
}

function getErrorMessage(
  code: CoastBaristaErrorCode,
  ui: Record<string, string>,
  formatMoney: (n: number) => string,
): string {
  const template = ui[ERROR_KEYS[code]] ?? ui.errInvalidNumber ?? '';
  switch (code) {
    case 'invalidCurrentAge':
      return fill(template, { min: LIMITS.minAge, max: LIMITS.maxAge });
    case 'invalidTargetAge':
      return fill(template, { max: LIMITS.maxTargetAge });
    case 'invalidPortfolio':
    case 'invalidContribution':
    case 'invalidBaristaIncome':
    case 'invalidHealthBridge':
      return fill(template, { max: formatMoney(LIMITS.maxMoney) });
    case 'invalidAnnualSpending':
    case 'invalidBaristaSpending':
      return fill(template, {
        min: formatMoney(LIMITS.minSpending),
        max: formatMoney(LIMITS.maxMoney),
      });
    case 'invalidNominalReturn':
      return fill(template, { min: LIMITS.minNominalReturn, max: LIMITS.maxNominalReturn });
    case 'invalidInflation':
      return fill(template, { min: LIMITS.minInflation, max: LIMITS.maxInflation });
    case 'invalidSwr':
      return fill(template, { min: LIMITS.minSwr, max: LIMITS.maxSwr });
    default:
      return template;
  }
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));
  const [activePreset, setActivePreset] = useState<PresetId | null>(null);
  const [showAllRows, setShowAllRows] = useState(false);

  const dir = getLocale(lang).dir;

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setActivePreset(null);
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const applyPreset = (id: PresetId) => {
    const found = PRESETS.find((p) => p.id === id);
    if (!found) return;
    setActivePreset(id);
    setForm({ ...toFormState(found.input), currency: form.currency });
  };

  const resetDefaults = () => {
    setActivePreset(null);
    setForm(toFormState(DEFAULT_INPUT));
    setShowAllRows(false);
  };

  const parsedInput = toInput(form);
  const calc = calculateCoastBarista(parsedInput);
  const result: CoastBaristaResult | null = calc.ok ? calc.data : null;

  const formatMoney = (value: number) =>
    formatNumber(lang, value, {
      style: 'currency',
      currency: form.currency,
      maximumFractionDigits: 0,
    });

  const formatCompactMoney = (value: number) => {
    const sym = getCurrencySymbol(form.currency);
    if (value >= 1_000_000_000) {
      return `${sym}${formatNumber(lang, value / 1_000_000_000, { maximumFractionDigits: 1 })}B`;
    }
    if (value >= 1_000_000) {
      return `${sym}${formatNumber(lang, value / 1_000_000, { maximumFractionDigits: 1 })}M`;
    }
    if (value >= 1_000) {
      return `${sym}${formatNumber(lang, value / 1_000, { maximumFractionDigits: 0 })}k`;
    }
    return formatMoney(value);
  };

  const formatDecimal = (value: number, digits: number = 1) =>
    formatNumber(lang, value, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });

  const formatPct = (fraction: number, digits: number = 2) =>
    formatNumber(lang, fraction, {
      style: 'percent',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });

  const formatAgeText = (age: number | null, already: boolean) => {
    if (already) return ui.alreadyReached;
    if (age === null) return ui.unreachable;
    return `${ui.agePrefix} ${formatDecimal(age, 1)}`;
  };

  const formatYearsSaved = (years: number | null) => {
    if (years === null) return '—';
    return `${formatDecimal(years, 1)} ${ui.yearsUnit}`;
  };

  const statusLabel = (s: TrajectoryStatus): string => {
    switch (s) {
      case 'full':
        return ui.statusFull;
      case 'coast':
        return ui.statusCoast;
      case 'barista':
        return ui.statusBarista;
      default:
        return ui.statusAccumulating;
    }
  };

  const statusBadgeColor = (s: TrajectoryStatus): { bg: string; fg: string } => {
    switch (s) {
      case 'full':
        return { bg: 'rgba(22, 163, 74, 0.14)', fg: '#15803d' };
      case 'coast':
        return { bg: 'rgba(37, 99, 235, 0.14)', fg: '#1d4ed8' };
      case 'barista':
        return { bg: 'rgba(217, 119, 6, 0.14)', fg: '#b45309' };
      default:
        return { bg: 'rgba(100, 116, 139, 0.14)', fg: '#475569' };
    }
  };

  const summaryText = result
    ? buildSummaryText(
        result,
        {
          title: ui.summaryTitle,
          realReturn: ui.realReturnBadge,
          fullFire: ui.statFullFire,
          coastToday: ui.statCoastToday,
          funded: ui.statCoastFunded.replace('{pct}', '').trim(),
          surplus: ui.statCoastSurplus.replace(': {amount}', '').trim(),
          shortfall: ui.statCoastShortfall.replace(': {amount}', '').trim(),
          coastAge: ui.statCoastAge,
          baristaFire: ui.statBaristaFire,
          baristaSavings: ui.statBaristaSub.split('·')[0]?.replace('{gap}', '').trim() ?? '',
          fullFireAge: ui.statFullFire,
          yearsSaved: fill(ui.statYearsSaved, { target: result.input.targetRetirementAge }),
          alreadyReached: ui.alreadyReached,
          unreachable: ui.unreachable,
          yearsUnit: ui.yearsUnit,
          ageUnit: ui.agePrefix,
          disclaimer: ui.disclaimer,
        },
        {
          money: formatMoney,
          percent: (f) => formatPct(f, 2),
          decimal: formatDecimal,
        },
      )
    : '';

  const csvText = result
    ? buildProjectionCsv(result, {
        year: ui.csvYear,
        age: ui.csvAge,
        keepSaving: ui.csvKeepSaving,
        stopSavingNow: ui.csvStopSavingNow,
        coastAtTarget: ui.csvCoastAtTarget,
        coastThreshold: ui.csvCoastThreshold,
        fullTarget: ui.csvFullTarget,
        baristaTarget: ui.csvBaristaTarget,
        status: ui.csvStatus,
        statusFull: ui.csvStatusFull,
        statusCoast: ui.csvStatusCoast,
        statusBarista: ui.csvStatusBarista,
        statusAccumulating: ui.csvStatusAccumulating,
      })
    : '';

  const renderChart = (data: CoastBaristaResult) => {
    const width = 740;
    const height = 320;
    const padLeft = 74;
    const padRight = 24;
    const padTop = 22;
    const padBottom = 46;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const minAge = data.input.currentAge;
    const maxAge = data.input.targetRetirementAge;
    const ageSpan = Math.max(1, maxAge - minAge);

    const candidateMaxes: number[] = [data.fullFireNumber, data.baristaFireNumber, 1];
    for (const pt of data.trajectory) {
      candidateMaxes.push(pt.keepSaving, pt.stopSavingNow, pt.coastAtTargetPath);
    }
    const rawMax = candidateMaxes.reduce((acc, v) => (v > acc ? v : acc), 1);
    const yMax = rawMax * 1.08;

    const xForAge = (age: number) => padLeft + ((age - minAge) / ageSpan) * plotW;
    const yForVal = (val: number) =>
      padTop + plotH - (Math.max(0, Math.min(val, yMax)) / yMax) * plotH;

    const toPolyline = (pick: (pt: TrajectoryPoint) => number) =>
      data.trajectory
        .map((pt) => `${xForAge(pt.age).toFixed(1)},${yForVal(pick(pt)).toFixed(1)}`)
        .join(' ');

    const keepPoints = toPolyline((pt) => pt.keepSaving);
    const stopNowPoints = toPolyline((pt) => pt.stopSavingNow);
    const coastPathPoints = toPolyline((pt) => pt.coastAtTargetPath);

    const yTicks = 4;
    const xTickCount = Math.min(7, Math.max(2, Math.round(ageSpan / 5)));

    const coastStopMarker =
      data.coastStopAgeForChart !== null && !data.coast.alreadyReached
        ? (() => {
            const cAge = data.coastStopAgeForChart;
            const cVal =
              data.fullFireNumber /
              Math.pow(1 + data.realReturn, Math.max(0, maxAge - cAge));
            return { x: xForAge(cAge), y: yForVal(cVal), age: cAge };
          })()
        : null;

    return (
      <section className="panel stack">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h3 style={{ margin: 0 }}>{ui.chartTitle}</h3>
        </div>

        <div className="actions" style={{ gap: '0.9rem', fontSize: '0.86rem', flexWrap: 'wrap' }}>
          <span className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
            <span
              aria-hidden="true"
              style={{ width: '18px', height: '3px', background: '#2563eb', display: 'inline-block' }}
            />
            {ui.chartLegendKeep}
          </span>
          <span className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
            <span
              aria-hidden="true"
              style={{ width: '18px', height: '0px', borderTop: '2.5px dashed #64748b', display: 'inline-block' }}
            />
            {ui.chartLegendCoastNow}
          </span>
          <span className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
            <span
              aria-hidden="true"
              style={{ width: '18px', height: '3px', background: '#d97706', display: 'inline-block' }}
            />
            {ui.chartLegendCoastTarget}
          </span>
          <span className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
            <span
              aria-hidden="true"
              style={{ width: '18px', height: '0px', borderTop: '2.5px dashed #7c3aed', display: 'inline-block' }}
            />
            {ui.chartLegendFull}
          </span>
          <span className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
            <span
              aria-hidden="true"
              style={{ width: '18px', height: '0px', borderTop: '2.5px dotted #16a34a', display: 'inline-block' }}
            />
            {ui.chartLegendBarista}
          </span>
          {coastStopMarker && (
            <span className="row" style={{ gap: '0.4rem', alignItems: 'center' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '999px',
                  background: '#d97706',
                  display: 'inline-block',
                }}
              />
              {ui.chartLegendCoastDot}
            </span>
          )}
        </div>

        <svg
          role="img"
          aria-label={ui.chartAriaLabel}
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          style={{
            direction: 'ltr',
            fontVariantNumeric: 'tabular-nums',
            display: 'block',
            height: 'auto',
            maxWidth: '100%',
          }}
        >
          {Array.from({ length: yTicks + 1 }, (_, i) => {
            const frac = i / yTicks;
            const y = padTop + plotH - frac * plotH;
            const val = yMax * frac;
            return (
              <g key={`y-${i}`}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={padLeft + plotW}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity="0.14"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity="0.72"
                >
                  {formatCompactMoney(val)}
                </text>
              </g>
            );
          })}

          {Array.from({ length: xTickCount + 1 }, (_, i) => {
            const age = minAge + Math.round((ageSpan * i) / xTickCount);
            const x = xForAge(age);
            return (
              <g key={`x-${i}`}>
                <line
                  x1={x}
                  y1={padTop + plotH}
                  x2={x}
                  y2={padTop + plotH + 5}
                  stroke="currentColor"
                  strokeOpacity="0.3"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={padTop + plotH + 20}
                  textAnchor="middle"
                  fontSize="11"
                  fill="currentColor"
                  fillOpacity="0.72"
                >
                  {formatNumber(lang, age, { maximumFractionDigits: 0 })}
                </text>
              </g>
            );
          })}

          <line
            x1={padLeft}
            y1={padTop}
            x2={padLeft}
            y2={padTop + plotH}
            stroke="currentColor"
            strokeOpacity="0.32"
            strokeWidth="1"
          />
          <line
            x1={padLeft}
            y1={padTop + plotH}
            x2={padLeft + plotW}
            y2={padTop + plotH}
            stroke="currentColor"
            strokeOpacity="0.32"
            strokeWidth="1"
          />

          <text
            x={padLeft + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            fontSize="11"
            fill="currentColor"
            fillOpacity="0.78"
          >
            {ui.chartAxisAge}
          </text>

          {/* Horizontal Barista FIRE Target */}
          <line
            x1={padLeft}
            y1={yForVal(data.baristaFireNumber)}
            x2={padLeft + plotW}
            y2={yForVal(data.baristaFireNumber)}
            stroke="#16a34a"
            strokeWidth="2"
            strokeDasharray="3 4"
          />

          {/* Horizontal Full FIRE Target */}
          <line
            x1={padLeft}
            y1={yForVal(data.fullFireNumber)}
            x2={padLeft + plotW}
            y2={yForVal(data.fullFireNumber)}
            stroke="#7c3aed"
            strokeWidth="2"
            strokeDasharray="8 4"
          />

          {/* Coast Path (Stop Saving Now) */}
          <polyline
            fill="none"
            stroke="#64748b"
            strokeWidth="2.2"
            strokeDasharray="6 4"
            strokeLinejoin="round"
            points={stopNowPoints}
          />

          {/* Coast-at-Target Path */}
          <polyline
            fill="none"
            stroke="#d97706"
            strokeWidth="2.6"
            strokeLinejoin="round"
            points={coastPathPoints}
          />

          {/* Current Path (Keep Saving) */}
          <polyline
            fill="none"
            stroke="#2563eb"
            strokeWidth="2.8"
            strokeLinejoin="round"
            points={keepPoints}
          />

          {coastStopMarker && (
            <g>
              <line
                x1={coastStopMarker.x}
                y1={coastStopMarker.y}
                x2={coastStopMarker.x}
                y2={padTop + plotH}
                stroke="#d97706"
                strokeOpacity="0.45"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
              <circle
                cx={coastStopMarker.x}
                cy={coastStopMarker.y}
                r="5.5"
                fill="#d97706"
                stroke="#ffffff"
                strokeWidth="2"
              />
              <text
                x={coastStopMarker.x}
                y={Math.max(padTop + 12, coastStopMarker.y - 10)}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#b45309"
              >
                {formatDecimal(coastStopMarker.age, 1)}
              </text>
            </g>
          )}
        </svg>
      </section>
    );
  };

  const renderTable = (data: CoastBaristaResult) => {
    const allRows: TrajectoryPoint[] = data.trajectory;
    const keyRows: TrajectoryPoint[] = allRows.filter((pt, idx) => {
      if (idx === 0 || idx === allRows.length - 1) return true;
      if (pt.yearOffset % 5 === 0) return true;
      const prev = allRows[idx - 1];
      return prev ? prev.status !== pt.status : false;
    });

    const visibleRows = showAllRows ? allRows : keyRows;
    const canToggle = allRows.length > keyRows.length;

    return (
      <section className="panel stack">
        <div
          className="row"
          style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <h3 className="row" style={{ margin: 0, gap: '0.45rem', alignItems: 'center' }}>
            <IconTable size={18} aria-hidden="true" />
            {ui.tableTitle}
          </h3>
          {canToggle && (
            <button
              type="button"
              className="btn"
              onClick={() => setShowAllRows((prev) => !prev)}
            >
              {showAllRows
                ? ui.toggleShowKey
                : fill(ui.toggleShowAll, { count: allRows.length })}
            </button>
          )}
        </div>

        <div className="table-scroll">
          <table style={{ fontVariantNumeric: 'tabular-nums' }}>
            <thead>
              <tr>
                <th>{ui.tableYear}</th>
                <th>{ui.tableAge}</th>
                <th>{ui.tableKeepSaving}</th>
                <th>{ui.tableStopNow}</th>
                <th>{ui.tableCoastPath}</th>
                <th>{ui.tableCoastNeeded}</th>
                <th>{ui.tableStatus}</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((pt) => {
                const badge = statusBadgeColor(pt.status);
                return (
                  <tr key={pt.yearOffset}>
                    <td>{formatNumber(lang, pt.yearOffset, { maximumFractionDigits: 0 })}</td>
                    <td>{formatDecimal(pt.age, 1)}</td>
                    <td style={{ direction: 'ltr', textAlign: 'end' }}>{formatMoney(pt.keepSaving)}</td>
                    <td style={{ direction: 'ltr', textAlign: 'end' }}>{formatMoney(pt.stopSavingNow)}</td>
                    <td style={{ direction: 'ltr', textAlign: 'end' }}>{formatMoney(pt.coastAtTargetPath)}</td>
                    <td style={{ direction: 'ltr', textAlign: 'end' }}>{formatMoney(pt.coastNeededAtAge)}</td>
                    <td>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '0.15rem 0.55rem',
                          borderRadius: '999px',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          background: badge.bg,
                          color: badge.fg,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {statusLabel(pt.status)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );
  };

  const fundedBarPct = result ? Math.min(100, Math.max(0, result.coast.fundedPct * 100)) : 0;

  return (
    <div className="stack" dir={dir}>
      <p className="meta row" style={{ gap: '0.45rem', alignItems: 'flex-start', margin: 0 }}>
        <IconInfoCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
        <span>{ui.disclaimer}</span>
      </p>

      {/* Scenario Presets + Reset */}
      <section className="panel stack" style={{ gap: '0.65rem' }}>
        <div
          className="row"
          style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
        >
          <span className="meta row" style={{ gap: '0.4rem', alignItems: 'center', fontWeight: 600 }}>
            <IconSparkles size={16} aria-hidden="true" />
            {ui.presetsLabel}
          </span>
          <button type="button" className="btn" onClick={resetDefaults}>
            <IconRefresh size={16} aria-hidden="true" />
            {ui.resetDefaults}
          </button>
        </div>
        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={activePreset === preset.id ? 'btn primary' : 'btn'}
              onClick={() => applyPreset(preset.id)}
            >
              {ui[PRESET_LABEL_KEYS[preset.id]]}
            </button>
          ))}
        </div>
      </section>

      <div className="split">
        {/* Left: Inputs */}
        <div className="stack">
          <section className="panel stack">
            <h3 className="row" style={{ margin: 0, gap: '0.45rem', alignItems: 'center' }}>
              <IconCalculator size={18} aria-hidden="true" />
              {ui.inputsTitle}
            </h3>

            <label className="stack" style={{ gap: '0.25rem' }}>
              <span>{ui.currencyLabel}</span>
              <select
                value={form.currency}
                onChange={(e) => {
                  const val = e.target.value;
                  if (isCurrencyCode(val)) {
                    updateField('currency', val);
                  }
                }}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {ui[CURRENCY_LABEL_KEYS[c.code]]}
                  </option>
                ))}
              </select>
            </label>

            <div className="pair">
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.currentAgeLabel}</span>
                <input
                  type="number"
                  min={LIMITS.minAge}
                  max={LIMITS.maxAge}
                  step="1"
                  value={form.currentAge}
                  onChange={(e) => updateField('currentAge', e.target.value)}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
              </label>

              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.targetAgeLabel}</span>
                <input
                  type="number"
                  min={LIMITS.minTargetAge}
                  max={LIMITS.maxTargetAge}
                  step="1"
                  value={form.targetRetirementAge}
                  onChange={(e) => updateField('targetRetirementAge', e.target.value)}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
              </label>
            </div>

            <div className="pair">
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.currentPortfolioLabel}</span>
                <input
                  type="number"
                  min={0}
                  max={LIMITS.maxMoney}
                  step="1000"
                  value={form.currentPortfolio}
                  onChange={(e) => updateField('currentPortfolio', e.target.value)}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
              </label>

              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.annualSpendingLabel}</span>
                <input
                  type="number"
                  min={LIMITS.minSpending}
                  max={LIMITS.maxMoney}
                  step="1000"
                  value={form.annualSpending}
                  onChange={(e) => updateField('annualSpending', e.target.value)}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
                <span className="meta">{ui.annualSpendingHint}</span>
              </label>
            </div>

            <label className="stack" style={{ gap: '0.25rem' }}>
              <span>{ui.annualContributionLabel}</span>
              <input
                type="number"
                min={0}
                max={LIMITS.maxMoney}
                step="1000"
                value={form.annualContribution}
                onChange={(e) => updateField('annualContribution', e.target.value)}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              />
            </label>

            <div className="pair">
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.nominalReturnLabel}</span>
                <input
                  type="number"
                  min={LIMITS.minNominalReturn}
                  max={LIMITS.maxNominalReturn}
                  step="0.1"
                  value={form.nominalReturnPct}
                  onChange={(e) => updateField('nominalReturnPct', e.target.value)}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
              </label>

              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.inflationLabel}</span>
                <input
                  type="number"
                  min={LIMITS.minInflation}
                  max={LIMITS.maxInflation}
                  step="0.1"
                  value={form.inflationPct}
                  onChange={(e) => updateField('inflationPct', e.target.value)}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
              </label>
            </div>

            <label className="stack" style={{ gap: '0.25rem' }}>
              <span className="row" style={{ justifyContent: 'space-between' }}>
                <span>{ui.swrLabel}</span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatDecimal(parsedInput.swrPct || 4, 2)}%
                </strong>
              </span>
              <input
                type="range"
                aria-label={ui.swrLabel}
                min={LIMITS.minSwr}
                max={LIMITS.maxSwr}
                step={0.05}
                value={
                  Number.isFinite(parsedInput.swrPct)
                    ? Math.min(LIMITS.maxSwr, Math.max(LIMITS.minSwr, parsedInput.swrPct))
                    : 4.0
                }
                onChange={(e) => updateField('swrPct', e.target.value)}
              />
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatDecimal(LIMITS.minSwr, 1)}%
                </span>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatDecimal(LIMITS.maxSwr, 1)}%
                </span>
              </div>
            </label>

            {result && (
              <div
                className="row"
                style={{
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '8px',
                  background: result.realReturnWarning
                    ? 'rgba(217, 119, 6, 0.14)'
                    : 'rgba(37, 99, 235, 0.1)',
                }}
              >
                <span className="meta" style={{ fontWeight: 600 }}>
                  {ui.realReturnBadge}
                </span>
                <strong style={{ fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                  {formatPct(result.realReturn, 2)}
                </strong>
              </div>
            )}

            {result?.realReturnWarning && (
              <div
                role="alert"
                className="row"
                style={{
                  gap: '0.45rem',
                  alignItems: 'flex-start',
                  padding: '0.6rem 0.75rem',
                  borderRadius: '8px',
                  background: 'rgba(217, 119, 6, 0.14)',
                  color: '#92400e',
                  fontSize: '0.88rem',
                }}
              >
                <IconAlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span>{ui.realReturnWarning}</span>
              </div>
            )}
          </section>

          <section className="panel stack">
            <h3 className="row" style={{ margin: 0, gap: '0.45rem', alignItems: 'center' }}>
              <IconAdjustments size={18} aria-hidden="true" />
              {ui.baristaInputsTitle}
            </h3>

            <div className="pair">
              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.baristaIncomeLabel}</span>
                <input
                  type="number"
                  min={0}
                  max={LIMITS.maxMoney}
                  step="1000"
                  value={form.baristaAnnualIncome}
                  onChange={(e) => updateField('baristaAnnualIncome', e.target.value)}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
              </label>

              <label className="stack" style={{ gap: '0.25rem' }}>
                <span>{ui.healthBridgeLabel}</span>
                <input
                  type="number"
                  min={0}
                  max={LIMITS.maxMoney}
                  step="500"
                  value={form.healthInsuranceBridge}
                  onChange={(e) => updateField('healthInsuranceBridge', e.target.value)}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                />
              </label>
            </div>

            <label className="stack" style={{ gap: '0.25rem' }}>
              <span>{ui.baristaSpendingLabel}</span>
              <input
                type="number"
                min={LIMITS.minSpending}
                max={LIMITS.maxMoney}
                step="1000"
                value={form.baristaAnnualSpending}
                onChange={(e) => updateField('baristaAnnualSpending', e.target.value)}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              />
            </label>

            {result && (
              <p className="meta" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>
                {result.baristaIncomeCoversAll
                  ? fill(ui.baristaCoveredHint, {
                      need: formatMoney(result.baristaTotalAnnualNeed),
                    })
                  : fill(ui.baristaNeedHint, {
                      need: formatMoney(result.baristaTotalAnnualNeed),
                      draw: formatMoney(result.baristaNetWithdrawal),
                    })}
              </p>
            )}
          </section>
        </div>

        {/* Right: Results */}
        <div className="stack">
          {!calc.ok && (
            <section
              role="alert"
              className="panel row"
              style={{
                gap: '0.5rem',
                alignItems: 'flex-start',
                borderColor: '#dc2626',
                color: '#b91c1c',
              }}
            >
              <IconAlertTriangle size={20} aria-hidden="true" style={{ flexShrink: 0 }} />
              <span>{getErrorMessage(calc.error, ui, formatMoney)}</span>
            </section>
          )}

          {result && (
            <>
              {(result.fullFire.alreadyReached ||
                result.coast.alreadyReached ||
                result.barista.alreadyReached) && (
                <div
                  className="panel row"
                  style={{
                    gap: '0.55rem',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    background: 'rgba(22, 163, 74, 0.1)',
                    borderColor: 'rgba(22, 163, 74, 0.35)',
                  }}
                >
                  <IconCircleCheck size={20} aria-hidden="true" style={{ color: '#15803d' }} />
                  <div className="actions" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
                    {result.fullFire.alreadyReached && (
                      <strong style={{ color: '#15803d' }}>{ui.alreadyFullBadge}</strong>
                    )}
                    {result.coast.alreadyReached && !result.fullFire.alreadyReached && (
                      <strong style={{ color: '#1d4ed8' }}>{ui.alreadyCoastingBadge}</strong>
                    )}
                    {result.barista.alreadyReached && (
                      <strong style={{ color: '#b45309' }}>{ui.alreadyBaristaBadge}</strong>
                    )}
                  </div>
                </div>
              )}

              <section className="panel stack">
                <h3 style={{ margin: 0 }}>{ui.resultsTitle}</h3>

                <div className="pair">
                  <div className="stat stack" style={{ gap: '0.2rem' }}>
                    <span className="meta">{ui.statFullFire}</span>
                    <strong style={{ fontSize: '1.35rem', fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {formatMoney(result.fullFireNumber)}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fill(ui.statFullFireSub, {
                        swr: `${formatDecimal(result.input.swrPct, 2)}%`,
                        age: formatAgeText(
                          result.fullFire.ageReached,
                          result.fullFire.alreadyReached,
                        ),
                      })}
                    </span>
                  </div>

                  <div className="stat stack" style={{ gap: '0.25rem' }}>
                    <span className="meta">{ui.statCoastToday}</span>
                    <strong style={{ fontSize: '1.35rem', fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {formatMoney(result.coastFireToday)}
                    </strong>
                    <div
                      aria-label={fill(ui.statCoastFunded, {
                        pct: formatPercent(lang, result.coast.fundedPct),
                      })}
                      style={{
                        width: '100%',
                        height: '6px',
                        borderRadius: '999px',
                        background: 'rgba(100, 116, 139, 0.2)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${fundedBarPct}%`,
                          height: '100%',
                          background: result.coast.alreadyReached ? '#16a34a' : '#2563eb',
                        }}
                      />
                    </div>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fill(ui.statCoastFunded, { pct: formatPct(result.coast.fundedPct, 1) })} ·{' '}
                      {result.coast.surplus >= 0
                        ? fill(ui.statCoastSurplus, { amount: formatMoney(result.coast.surplus) })
                        : fill(ui.statCoastShortfall, {
                            amount: formatMoney(Math.abs(result.coast.surplus)),
                          })}
                    </span>
                  </div>
                </div>

                <div className="pair">
                  <div className="stat stack" style={{ gap: '0.2rem' }}>
                    <span className="meta">{ui.statCoastAge}</span>
                    <strong style={{ fontSize: '1.35rem', fontVariantNumeric: 'tabular-nums' }}>
                      {formatAgeText(result.coast.ageReached, result.coast.alreadyReached)}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fill(ui.statCoastAgeSub, {
                        target: formatNumber(lang, result.input.targetRetirementAge, {
                          maximumFractionDigits: 0,
                        }),
                      })}
                    </span>
                  </div>

                  <div className="stat stack" style={{ gap: '0.2rem' }}>
                    <span className="meta">{ui.statBaristaFire}</span>
                    <strong style={{ fontSize: '1.35rem', fontVariantNumeric: 'tabular-nums', direction: 'ltr' }}>
                      {formatMoney(result.baristaFireNumber)}
                    </strong>
                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {fill(ui.statBaristaSub, {
                        gap: formatMoney(result.baristaGapVsFull),
                        age: formatAgeText(
                          result.barista.ageReached,
                          result.barista.alreadyReached,
                        ),
                      })}
                    </span>
                  </div>
                </div>

                <div
                  className="row"
                  style={{
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                    padding: '0.6rem 0.75rem',
                    borderRadius: '8px',
                    background: 'rgba(100, 116, 139, 0.08)',
                  }}
                >
                  <span className="meta" style={{ fontWeight: 600 }}>
                    {fill(ui.statYearsSaved, {
                      target: formatNumber(lang, result.input.targetRetirementAge, {
                        maximumFractionDigits: 0,
                      }),
                    })}
                  </span>
                  <div className="actions" style={{ gap: '1rem', fontVariantNumeric: 'tabular-nums' }}>
                    <span>
                      <strong>
                        {fill(ui.statYearsSavedCoast, {
                          years: formatYearsSaved(result.coast.yearsSavedVsTarget),
                        })}
                      </strong>
                    </span>
                    <span>
                      <strong>
                        {fill(ui.statYearsSavedFull, {
                          years: formatYearsSaved(result.fullFire.yearsSavedVsTarget),
                        })}
                      </strong>
                    </span>
                  </div>
                </div>
              </section>

              <section className="panel stack" style={{ gap: '0.6rem' }}>
                <h3 style={{ margin: 0 }}>
                  {fill(ui.pathComparisonTitle, {
                    target: formatNumber(lang, result.input.targetRetirementAge, {
                      maximumFractionDigits: 0,
                    }),
                  })}
                </h3>
                <div className="stack" style={{ gap: '0.45rem', fontVariantNumeric: 'tabular-nums' }}>
                  <div className="row" style={{ justifyContent: 'space-between', gap: '0.5rem' }}>
                    <span className="meta">
                      {fill(ui.pathKeepSaving, {
                        contrib: formatMoney(result.input.annualContribution),
                      })}
                    </span>
                    <strong style={{ direction: 'ltr', color: '#2563eb' }}>
                      {formatMoney(result.projectedKeepSavingAtTarget)}
                    </strong>
                  </div>
                  <div className="row" style={{ justifyContent: 'space-between', gap: '0.5rem' }}>
                    <span className="meta">{ui.pathStopNow}</span>
                    <strong style={{ direction: 'ltr', color: '#475569' }}>
                      {formatMoney(result.projectedCoastNowAtTarget)}
                    </strong>
                  </div>
                  <div className="row" style={{ justifyContent: 'space-between', gap: '0.5rem' }}>
                    <span className="meta">{ui.pathCoastAtTarget}</span>
                    <strong style={{ direction: 'ltr', color: '#b45309' }}>
                      {formatMoney(result.projectedCoastAtTargetAge)}
                    </strong>
                  </div>
                </div>

                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.25rem' }}>
                  <Copy text={summaryText} common={common}>
                    {ui.copySummary}
                  </Copy>
                  <Download
                    common={common}
                    text={csvText}
                    name={ui.csvFileName}
                    type="text/csv"
                  />
                </div>
              </section>
            </>
          )}
        </div>
      </div>

      {result && renderChart(result)}
      {result && renderTable(result)}
    </div>
  );
}
