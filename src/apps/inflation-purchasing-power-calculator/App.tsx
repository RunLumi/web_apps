import { useState, type PointerEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildForwardCsv,
  buildHistoricalCsv,
  buildInflationChartGeometry,
  CALC_MODES,
  calculateForwardInflation,
  calculateHistoricalInflation,
  CPI_MAX_YEAR,
  CPI_MIN_YEAR,
  CURRENCIES,
  CURRENCY_META,
  DEFAULT_FORWARD_INPUT,
  DEFAULT_HISTORICAL_INPUT,
  LIMITS,
  type BasketItemId,
  type CalcMode,
  type ChartPointInput,
  type CurrencyCode,
} from './inflation';

type FormState = {
  mode: CalcMode;
  currency: CurrencyCode;
  amount: string;
  startYear: string;
  endYear: string;
  annualRatePct: string;
  horizonYears: string;
  salaryRaisePct: string;
};

const INITIAL_FORM: FormState = {
  mode: 'historical',
  currency: DEFAULT_FORWARD_INPUT.currency,
  amount: String(DEFAULT_HISTORICAL_INPUT.amount),
  startYear: String(DEFAULT_HISTORICAL_INPUT.startYear),
  endYear: String(DEFAULT_HISTORICAL_INPUT.endYear),
  annualRatePct: String(DEFAULT_FORWARD_INPUT.annualRatePct),
  horizonYears: String(DEFAULT_FORWARD_INPUT.horizonYears),
  salaryRaisePct: String(DEFAULT_FORWARD_INPUT.salaryRaisePct),
};

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

const COLOR_NOMINAL = '#d97706';
const COLOR_REAL = '#059669';
const COLOR_HALF_LIFE = '#dc2626';

function ErosionChart({
  points,
  activeIndex,
  onSelectIndex,
  chartAriaLabel,
  tickLabel,
  halfLifeBadge,
  formatCompact,
}: {
  points: readonly ChartPointInput[];
  activeIndex: number;
  onSelectIndex: (idx: number) => void;
  chartAriaLabel: string;
  tickLabel: (label: number) => string;
  halfLifeBadge: string;
  formatCompact: (value: number) => string;
}) {
  const geo = buildInflationChartGeometry(points);
  const safeIdx = Math.min(Math.max(0, activeIndex), Math.max(0, geo.coords.length - 1));
  const activeCoord = geo.coords[safeIdx] ?? null;

  const handlePointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || points.length <= 1) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * geo.width;
    const ratio = (svgX - geo.padLeft) / geo.plotW;
    const clamped = Math.min(Math.max(ratio, 0), 1);
    onSelectIndex(Math.round(clamped * (points.length - 1)));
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

      <path d={geo.realAreaPath} fill={COLOR_REAL} fillOpacity="0.16" />
      <path
        d={geo.nominalLinePath}
        fill="none"
        stroke={COLOR_NOMINAL}
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d={geo.realLinePath}
        fill="none"
        stroke={COLOR_REAL}
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {geo.halfLifeCoord && (
        <g>
          <line
            x1={geo.halfLifeCoord.x}
            y1={geo.padTop}
            x2={geo.halfLifeCoord.x}
            y2={geo.padTop + geo.plotH}
            stroke={COLOR_HALF_LIFE}
            strokeWidth="1.5"
            strokeDasharray="5 4"
            strokeOpacity="0.85"
          />
          <circle
            cx={geo.halfLifeCoord.x}
            cy={geo.halfLifeCoord.yReal}
            r="4.5"
            fill={COLOR_HALF_LIFE}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <text
            x={
              geo.halfLifeCoord.x > geo.width - 130
                ? geo.halfLifeCoord.x - 6
                : geo.halfLifeCoord.x + 6
            }
            y={geo.padTop + 12}
            textAnchor={geo.halfLifeCoord.x > geo.width - 130 ? 'end' : 'start'}
            fill={COLOR_HALF_LIFE}
            fontSize="10.5"
            fontWeight="700"
          >
            {halfLifeBadge}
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
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <circle
            cx={activeCoord.x}
            cy={activeCoord.yNominal}
            r="4.5"
            fill={COLOR_NOMINAL}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <circle
            cx={activeCoord.x}
            cy={activeCoord.yReal}
            r="4.5"
            fill={COLOR_REAL}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </g>
      )}

      {geo.xTicks.map((idx) => {
        const coord = geo.coords[idx];
        if (!coord) return null;
        return (
          <g key={idx}>
            <line
              x1={coord.x}
              y1={geo.padTop + geo.plotH}
              x2={coord.x}
              y2={geo.padTop + geo.plotH + 5}
              stroke="currentColor"
              strokeOpacity="0.3"
              strokeWidth="1"
            />
            <text
              x={coord.x}
              y={geo.height - 16}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity="0.72"
              fontSize="11"
            >
              {tickLabel(coord.label)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [inspectIndex, setInspectIndex] = useState<number>(
    DEFAULT_HISTORICAL_INPUT.endYear - DEFAULT_HISTORICAL_INPUT.startYear,
  );

  const isHistorical = form.mode === 'historical';
  const activeCurrency: CurrencyCode = isHistorical ? 'USD' : form.currency;
  const meta = CURRENCY_META[activeCurrency];

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const switchMode = (nextMode: CalcMode) => {
    if (nextMode === form.mode) return;
    if (nextMode === 'historical') {
      const start = Number(form.startYear) || DEFAULT_HISTORICAL_INPUT.startYear;
      const end = Number(form.endYear) || DEFAULT_HISTORICAL_INPUT.endYear;
      setForm((prev) => ({
        ...prev,
        mode: 'historical',
        amount:
          prev.currency !== 'USD'
            ? String(DEFAULT_HISTORICAL_INPUT.amount)
            : prev.amount,
      }));
      setInspectIndex(Math.abs(end - start));
    } else {
      const horizon = Number(form.horizonYears) || DEFAULT_FORWARD_INPUT.horizonYears;
      setForm((prev) => ({ ...prev, mode: 'forward' }));
      setInspectIndex(Math.max(0, Math.min(LIMITS.maxHorizonYears, horizon)));
    }
  };

  const switchCurrency = (nextCurrency: CurrencyCode) => {
    setForm((prev) => ({
      ...prev,
      currency: nextCurrency,
      amount: String(CURRENCY_META[nextCurrency].defaultAmount),
    }));
  };

  const swapYears = () => {
    setForm((prev) => ({
      ...prev,
      startYear: prev.endYear,
      endYear: prev.startYear,
    }));
  };

  const reset = () => {
    setForm(INITIAL_FORM);
    setInspectIndex(DEFAULT_HISTORICAL_INPUT.endYear - DEFAULT_HISTORICAL_INPUT.startYear);
  };

  const histRes = isHistorical
    ? calculateHistoricalInflation({
        amount: parseField(form.amount),
        startYear: parseField(form.startYear),
        endYear: parseField(form.endYear),
      })
    : null;

  const fwdRes = !isHistorical
    ? calculateForwardInflation({
        currency: form.currency,
        amount: parseField(form.amount),
        annualRatePct: parseField(form.annualRatePct),
        horizonYears: parseField(form.horizonYears),
        salaryRaisePct: form.salaryRaisePct.trim() === '' ? 0 : Number(form.salaryRaisePct),
      })
    : null;

  const errorCode = isHistorical
    ? histRes && !histRes.ok
      ? histRes.error
      : null
    : fwdRes && !fwdRes.ok
      ? fwdRes.error
      : null;

  const formatMoney = (value: number, currency: CurrencyCode = activeCurrency): string => {
    const cMeta = CURRENCY_META[currency];
    const absStr = formatNumber(lang, Math.abs(value), {
      minimumFractionDigits: cMeta.decimals,
      maximumFractionDigits: cMeta.decimals,
    });
    const signed = value < -0.005 ? `−${absStr}` : absStr;
    return currency === 'VND' ? `${signed}${cMeta.symbol}` : `${cMeta.symbol}${signed}`;
  };

  const formatCompact = (value: number): string => {
    const absVal = Math.abs(value);
    const num = formatNumber(lang, absVal, {
      notation: absVal >= 1000 ? 'compact' : 'standard',
      maximumFractionDigits: absVal >= 1000 ? 1 : 0,
    });
    const signed = value < -0.5 ? `−${num}` : num;
    return activeCurrency === 'VND' ? `${signed}${meta.symbol}` : `${meta.symbol}${signed}`;
  };

  const formatPct2 = (pct: number, signed = false): string => {
    const formatted = formatNumber(lang, Math.abs(pct) / 100, {
      style: 'percent',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    if (!signed) return pct < -0.005 ? `−${formatted}` : formatted;
    if (Math.abs(pct) < 0.005) return formatted;
    return pct > 0 ? `+${formatted}` : `−${formatted}`;
  };

  const formatDec = (value: number, digits = 1): string =>
    formatNumber(lang, value, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });

  const formatInt = (value: number): string =>
    formatNumber(lang, value, { maximumFractionDigits: 0 });

  const currencyLabel = (code: CurrencyCode): string => {
    if (code === 'USD') return ui.currencyUSD;
    if (code === 'EUR') return ui.currencyEUR;
    if (code === 'GBP') return ui.currencyGBP;
    if (code === 'JPY') return ui.currencyJPY;
    return ui.currencyVND;
  };

  const basketLabel = (id: BasketItemId): string => {
    if (id === 'coffee') return ui.basketCoffee;
    if (id === 'groceries') return ui.basketGroceries;
    return ui.basketRent;
  };

  const errorMessage = (code: string): string => {
    const lookup = ui[code];
    return lookup || ui.err_invalidNumber;
  };

  const chartPoints: ChartPointInput[] =
    isHistorical && histRes?.ok
      ? histRes.data.schedule.map((row) => ({
          label: row.year,
          nominalNeeded: row.nominalNeeded,
          realValue: row.realValue,
          isHalfLifeMilestone: row.isHalfLifeMilestone,
        }))
      : !isHistorical && fwdRes?.ok
        ? fwdRes.data.schedule.map((row) => ({
            label: row.yearOffset,
            nominalNeeded: row.nominalNeeded,
            realValue: row.realValue,
            isHalfLifeMilestone: row.isHalfLifeMilestone,
          }))
        : [];

  const maxIdx = Math.max(0, chartPoints.length - 1);
  const safeIdx = Math.min(Math.max(0, inspectIndex), maxIdx);

  const activeHistRow =
    isHistorical && histRes?.ok ? histRes.data.schedule[safeIdx] ?? null : null;
  const activeFwdRow =
    !isHistorical && fwdRes?.ok ? fwdRes.data.schedule[safeIdx] ?? null : null;

  const csv =
    isHistorical && histRes?.ok
      ? buildHistoricalCsv(histRes.data.schedule, {
          year: ui.colYear,
          cpi: ui.colCpi,
          yoyInflationPct: ui.colYoY,
          cumulativeInflationPct: ui.colCumulative,
          nominalNeeded: ui.colNominalNeeded,
          realValue: ui.colRealValue,
          purchasingPowerPct: ui.colPowerPct,
        })
      : !isHistorical && fwdRes?.ok
        ? buildForwardCsv(
            fwdRes.data.schedule,
            {
              year: ui.colYear,
              nominalNeeded: ui.colNominalNeeded,
              realValue: ui.colRealValue,
              purchasingPowerPct: ui.colPowerPct,
              cumulativeInflationPct: ui.colCumulative,
              nominalSalary: ui.colNominalSalary,
              realSalary: ui.colRealSalary,
            },
            meta.decimals,
          )
        : '';

  const summaryText =
    isHistorical && histRes?.ok
      ? [
          ui.summaryTitleHist,
          interpolate(ui.statEquivalentSubHist, {
            amount: formatMoney(histRes.data.input.amount, 'USD'),
            startYear: histRes.data.input.startYear,
            equiv: formatMoney(histRes.data.equivalentAmount, 'USD'),
            endYear: histRes.data.input.endYear,
          }),
          `${ui.statRealValueLabel}: ${formatMoney(histRes.data.realValueRemaining, 'USD')} (${formatPct2(histRes.data.purchasingPowerPct)})`,
          `${ui.statCumulativeLabel}: ${formatPct2(histRes.data.cumulativeInflationPct, true)} (${formatDec(histRes.data.priceMultiplier, 2)}×)`,
          `${ui.statAnnualizedLabel}: ${formatPct2(histRes.data.annualizedRatePct)}`,
          interpolate(ui.cpiSnapshot, {
            startYear: histRes.data.input.startYear,
            startCpi: formatDec(histRes.data.startCpi, 3),
            endYear: histRes.data.input.endYear,
            endCpi: formatDec(histRes.data.endCpi, 3),
          }),
          histRes.data.rule72HalfLifeYears !== null
            ? `${ui.halfLifeRule72}: ${interpolate(ui.halfLifeYearsUnit, { years: formatDec(histRes.data.rule72HalfLifeYears, 1) })}`
            : `${ui.halfLifeRule72}: ${ui.halfLifeZeroRate}`,
          ui.disclaimer,
        ].join('\n')
      : !isHistorical && fwdRes?.ok
        ? [
            ui.summaryTitleFwd,
            `${ui.statEquivalentLabel}: ${formatMoney(fwdRes.data.futureNominalNeeded)} (${interpolate(ui.yearLabel, { year: fwdRes.data.input.horizonYears })})`,
            `${ui.statRealValueLabel}: ${formatMoney(fwdRes.data.realValueRemaining)} (${formatPct2(fwdRes.data.purchasingPowerPct)})`,
            `${ui.statCumulativeLabel}: ${formatPct2(fwdRes.data.cumulativeInflationPct, true)} (${formatDec(fwdRes.data.priceMultiplier, 2)}×)`,
            `${ui.statAnnualizedLabel}: ${formatPct2(fwdRes.data.input.annualRatePct)}`,
            `${ui.wageRealFuture}: ${formatMoney(fwdRes.data.realFutureSalary)} (${formatPct2(fwdRes.data.cumulativeRealWageChangePct, true)})`,
            fwdRes.data.rule72HalfLifeYears !== null
              ? `${ui.halfLifeRule72}: ${interpolate(ui.halfLifeYearsUnit, { years: formatDec(fwdRes.data.rule72HalfLifeYears, 1) })}`
              : `${ui.halfLifeRule72}: ${ui.halfLifeZeroRate}`,
            ui.disclaimer,
          ].join('\n')
        : '';

  const hasValidResult = Boolean((isHistorical && histRes?.ok) || (!isHistorical && fwdRes?.ok));

  const basketItems =
    isHistorical && histRes?.ok
      ? histRes.data.basket
      : !isHistorical && fwdRes?.ok
        ? fwdRes.data.basket
        : [];

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.inputsTitle}</h2>

          <div className="stack">
            <span className="meta">
              <strong>{ui.modeLabel}</strong>
            </span>
            <div className="actions">
              {CALC_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={form.mode === m ? 'btn primary' : 'btn'}
                  aria-pressed={form.mode === m}
                  onClick={() => switchMode(m)}
                >
                  {m === 'historical' ? ui.modeHistorical : ui.modeForward}
                </button>
              ))}
            </div>
          </div>

          {!isHistorical && (
            <label>
              {ui.currencyLabel}
              <select
                value={form.currency}
                onChange={(e) => switchCurrency(e.target.value as CurrencyCode)}
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {currencyLabel(code)}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label>
            {ui.amountLabel} ({meta.symbol})
            <input
              type="number"
              min={LIMITS.minAmount}
              max={LIMITS.maxAmount}
              step="any"
              value={form.amount}
              onChange={(e) => updateField('amount', e.target.value)}
            />
          </label>
          {!isHistorical && <p className="meta">{ui.amountForwardHint}</p>}

          {isHistorical ? (
            <>
              <div className="pair">
                <label>
                  {ui.startYearLabel}
                  <input
                    type="number"
                    min={CPI_MIN_YEAR}
                    max={CPI_MAX_YEAR}
                    step={1}
                    value={form.startYear}
                    onChange={(e) => updateField('startYear', e.target.value)}
                  />
                </label>
                <label>
                  {ui.endYearLabel}
                  <input
                    type="number"
                    min={CPI_MIN_YEAR}
                    max={CPI_MAX_YEAR}
                    step={1}
                    value={form.endYear}
                    onChange={(e) => updateField('endYear', e.target.value)}
                  />
                </label>
              </div>
              <div className="actions">
                <button type="button" className="btn" onClick={swapYears}>
                  {ui.swapYears}
                </button>
                <button type="button" className="btn" onClick={reset}>
                  {ui.resetDefaults}
                </button>
              </div>
              {histRes?.ok && (
                <p className="meta" dir="ltr">
                  {interpolate(ui.cpiSnapshot, {
                    startYear: histRes.data.input.startYear,
                    startCpi: formatDec(histRes.data.startCpi, 3),
                    endYear: histRes.data.input.endYear,
                    endCpi: formatDec(histRes.data.endCpi, 3),
                  })}
                </p>
              )}
            </>
          ) : (
            <>
              <div className="pair">
                <label>
                  {ui.annualRateLabel}
                  <input
                    type="number"
                    min={LIMITS.minInflationRatePct}
                    max={LIMITS.maxInflationRatePct}
                    step="any"
                    value={form.annualRatePct}
                    onChange={(e) => updateField('annualRatePct', e.target.value)}
                  />
                </label>
                <label>
                  {ui.horizonYearsLabel}
                  <input
                    type="number"
                    min={LIMITS.minHorizonYears}
                    max={LIMITS.maxHorizonYears}
                    step={1}
                    value={form.horizonYears}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateField('horizonYears', val);
                      const parsed = Number(val);
                      if (
                        Number.isInteger(parsed) &&
                        parsed >= LIMITS.minHorizonYears &&
                        parsed <= LIMITS.maxHorizonYears
                      ) {
                        setInspectIndex((prev) => Math.min(Math.max(0, prev), parsed));
                      }
                    }}
                  />
                </label>
              </div>
              <label>
                {ui.salaryRaiseLabel}
                <input
                  type="number"
                  min={LIMITS.minSalaryRaisePct}
                  max={LIMITS.maxSalaryRaisePct}
                  step="any"
                  value={form.salaryRaisePct}
                  onChange={(e) => updateField('salaryRaisePct', e.target.value)}
                />
              </label>
              <div className="actions">
                <button type="button" className="btn" onClick={reset}>
                  {ui.resetDefaults}
                </button>
              </div>
            </>
          )}

          {errorCode && (
            <div className="panel" role="alert">
              <p>{errorMessage(errorCode)}</p>
            </div>
          )}
        </div>

        <div className="stack">
          <h2>{ui.summaryTitle}</h2>

          {isHistorical && histRes?.ok && (
            <>
              <div className="pair">
                <div className="panel">
                  <span className="meta">{ui.statEquivalentLabel}</span>
                  <strong className="stat" dir="ltr">
                    {formatMoney(histRes.data.equivalentAmount, 'USD')}
                  </strong>
                  <span className="meta" dir="ltr">
                    {interpolate(ui.statEquivalentSubHist, {
                      amount: formatMoney(histRes.data.input.amount, 'USD'),
                      startYear: histRes.data.input.startYear,
                      equiv: formatMoney(histRes.data.equivalentAmount, 'USD'),
                      endYear: histRes.data.input.endYear,
                    })}
                  </span>
                </div>
                <div className="panel">
                  <span className="meta">{ui.statRealValueLabel}</span>
                  <strong className="stat" dir="ltr">
                    {formatMoney(histRes.data.realValueRemaining, 'USD')}
                  </strong>
                  <span className="meta" dir="ltr">
                    {interpolate(ui.statRealValueSub, {
                      pct: formatPct2(histRes.data.purchasingPowerPct),
                    })}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="panel">
                  <span className="meta">{ui.statCumulativeLabel}</span>
                  <strong className="stat" dir="ltr">
                    {formatPct2(histRes.data.cumulativeInflationPct, true)}
                  </strong>
                  <span className="meta" dir="ltr">
                    {interpolate(ui.statMultiplierSub, {
                      mult: formatDec(histRes.data.priceMultiplier, 2),
                      span: formatInt(histRes.data.yearSpan),
                    })}
                  </span>
                </div>
                <div className="panel">
                  <span className="meta">{ui.statAnnualizedLabel}</span>
                  <strong className="stat" dir="ltr">
                    {formatPct2(histRes.data.annualizedRatePct)}
                  </strong>
                  <span className="meta">
                    {interpolate(ui.statAnnualizedSub, {
                      span: formatInt(histRes.data.yearSpan),
                    })}
                  </span>
                </div>
              </div>

              <div className="panel">
                <div className="stack">
                  <strong>{ui.halfLifeTitle}</strong>
                  <div className="pair">
                    <div>
                      <span className="meta">{ui.halfLifeRule72}</span>
                      <p dir="ltr">
                        <strong>
                          {histRes.data.rule72HalfLifeYears !== null
                            ? interpolate(ui.halfLifeYearsUnit, {
                                years: formatDec(histRes.data.rule72HalfLifeYears, 1),
                              })
                            : ui.halfLifeZeroRate}
                        </strong>
                      </p>
                    </div>
                    <div>
                      <span className="meta">{ui.halfLifeExact}</span>
                      <p dir="ltr">
                        <strong>
                          {histRes.data.exactHalfLifeYears !== null
                            ? interpolate(ui.halfLifeYearsUnit, {
                                years: formatDec(histRes.data.exactHalfLifeYears, 1),
                              })
                            : ui.halfLifeZeroRate}
                        </strong>
                      </p>
                    </div>
                  </div>
                  <p className="meta">
                    {histRes.data.halfLifeYear !== null
                      ? interpolate(ui.halfLifeMilestoneHist, {
                          year: histRes.data.halfLifeYear,
                        })
                      : ui.halfLifeNotReached}
                  </p>
                  {histRes.data.peakYear !== null && histRes.data.peakYoYPct !== null && (
                    <p className="meta">
                      {interpolate(ui.historicalInsights, {
                        peakPct: formatPct2(histRes.data.peakYoYPct, true),
                        peakYear: histRes.data.peakYear,
                        deflationCount: formatInt(histRes.data.deflationYearsCount),
                      })}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {!isHistorical && fwdRes?.ok && (
            <>
              <div className="pair">
                <div className="panel">
                  <span className="meta">{ui.statEquivalentLabel}</span>
                  <strong className="stat" dir="ltr">
                    {formatMoney(fwdRes.data.futureNominalNeeded)}
                  </strong>
                  <span className="meta">
                    {interpolate(ui.statEquivalentSubFwd, {
                      year: formatInt(fwdRes.data.input.horizonYears),
                      amount: formatMoney(fwdRes.data.input.amount),
                    })}
                  </span>
                </div>
                <div className="panel">
                  <span className="meta">{ui.statRealValueLabel}</span>
                  <strong className="stat" dir="ltr">
                    {formatMoney(fwdRes.data.realValueRemaining)}
                  </strong>
                  <span className="meta">
                    {interpolate(ui.statRealValueSub, {
                      pct: formatPct2(fwdRes.data.purchasingPowerPct),
                    })}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="panel">
                  <span className="meta">{ui.statCumulativeLabel}</span>
                  <strong className="stat" dir="ltr">
                    {formatPct2(fwdRes.data.cumulativeInflationPct, true)}
                  </strong>
                  <span className="meta">
                    {interpolate(ui.statMultiplierSub, {
                      mult: formatDec(fwdRes.data.priceMultiplier, 2),
                      span: formatInt(fwdRes.data.input.horizonYears),
                    })}
                  </span>
                </div>
                <div className="panel">
                  <span className="meta">{ui.statAnnualizedLabel}</span>
                  <strong className="stat" dir="ltr">
                    {formatPct2(fwdRes.data.input.annualRatePct)}
                  </strong>
                  <span className="meta">{ui.statHorizonRateSub}</span>
                </div>
              </div>

              <div className="panel">
                <div className="stack">
                  <div className="row">
                    <strong>{ui.wageCardTitle}</strong>
                    <span className="meta">
                      <strong>
                        {fwdRes.data.wageStatus === 'gain'
                          ? ui.wageGainBadge
                          : fwdRes.data.wageStatus === 'loss'
                            ? ui.wageLossBadge
                            : ui.wageFlatBadge}
                      </strong>
                    </span>
                  </div>
                  <div className="pair">
                    <div>
                      <span className="meta">
                        {interpolate(ui.wageNominalFuture, {
                          year: formatInt(fwdRes.data.input.horizonYears),
                        })}
                      </span>
                      <p dir="ltr">
                        <strong>{formatMoney(fwdRes.data.nominalFutureSalary)}</strong>
                      </p>
                    </div>
                    <div>
                      <span className="meta">{ui.wageRealFuture}</span>
                      <p dir="ltr">
                        <strong>{formatMoney(fwdRes.data.realFutureSalary)}</strong>
                      </p>
                    </div>
                  </div>
                  <div className="pair">
                    <div>
                      <span className="meta">{ui.wageAnnualRealRate}</span>
                      <p dir="ltr">
                        <strong>{formatPct2(fwdRes.data.annualRealWageRatePct, true)}</strong>
                      </p>
                    </div>
                    <div>
                      <span className="meta">{ui.wageCumulativeDelta}</span>
                      <p dir="ltr">
                        <strong>
                          {formatPct2(fwdRes.data.cumulativeRealWageChangePct, true)}
                        </strong>
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="panel">
                <div className="stack">
                  <strong>{ui.halfLifeTitle}</strong>
                  <div className="pair">
                    <div>
                      <span className="meta">{ui.halfLifeRule72}</span>
                      <p dir="ltr">
                        <strong>
                          {fwdRes.data.rule72HalfLifeYears !== null
                            ? interpolate(ui.halfLifeYearsUnit, {
                                years: formatDec(fwdRes.data.rule72HalfLifeYears, 1),
                              })
                            : ui.halfLifeZeroRate}
                        </strong>
                      </p>
                    </div>
                    <div>
                      <span className="meta">{ui.halfLifeExact}</span>
                      <p dir="ltr">
                        <strong>
                          {fwdRes.data.exactHalfLifeYears !== null
                            ? interpolate(ui.halfLifeYearsUnit, {
                                years: formatDec(fwdRes.data.exactHalfLifeYears, 1),
                              })
                            : ui.halfLifeZeroRate}
                        </strong>
                      </p>
                    </div>
                  </div>
                  <p className="meta">
                    {fwdRes.data.halfLifeHorizonYear !== null
                      ? interpolate(ui.halfLifeMilestoneFwd, {
                          year: formatInt(fwdRes.data.halfLifeHorizonYear),
                        })
                      : ui.halfLifeNotReached}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {hasValidResult && (
        <>
          <div className="panel stack">
            <div className="stack">
              <h2>{ui.basketTitle}</h2>
              <p className="meta">
                {isHistorical && histRes?.ok
                  ? interpolate(ui.basketSubtitleHist, {
                      startYear: histRes.data.input.startYear,
                      endYear: histRes.data.input.endYear,
                    })
                  : fwdRes?.ok
                    ? interpolate(ui.basketSubtitleFwd, {
                        years: formatInt(fwdRes.data.input.horizonYears),
                        rate: formatPct2(fwdRes.data.input.annualRatePct),
                      })
                    : ''}
              </p>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.basketItemCol}</th>
                    <th>{ui.basketBaseCol}</th>
                    <th>{ui.basketNominalCol}</th>
                    <th>{ui.basketRealCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {basketItems.map((item) => (
                    <tr key={item.id}>
                      <td>{basketLabel(item.id)}</td>
                      <td dir="ltr">{formatMoney(item.basePrice)}</td>
                      <td dir="ltr">
                        <strong>{formatMoney(item.equivalentCost)}</strong>
                      </td>
                      <td dir="ltr">{formatMoney(item.realBuyingPower)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel stack">
            <div className="row">
              <h2>{ui.chartTitle}</h2>
              <div className="actions">
                <Copy text={summaryText} common={common}>
                  {ui.copySummary}
                </Copy>
                <Download
                  common={common}
                  text={csv}
                  name={
                    isHistorical
                      ? 'inflation-us-cpi-schedule.csv'
                      : 'inflation-forward-projection.csv'
                  }
                  type="text/csv"
                />
              </div>
            </div>

            <div className="actions">
              <span className="meta" style={{ color: COLOR_NOMINAL }}>
                <strong>● {ui.legendNominal}</strong>
              </span>
              <span className="meta" style={{ color: COLOR_REAL }}>
                <strong>● {ui.legendReal}</strong>
              </span>
              <span className="meta" style={{ color: COLOR_HALF_LIFE }}>
                <strong>● {ui.legendHalfLife}</strong>
              </span>
            </div>

            <ErosionChart
              points={chartPoints}
              activeIndex={safeIdx}
              onSelectIndex={setInspectIndex}
              chartAriaLabel={ui.chartAriaLabel}
              tickLabel={(lbl) => (isHistorical ? String(lbl) : `${ui.yearShortPrefix}${lbl}`)}
              halfLifeBadge={ui.legendHalfLife}
              formatCompact={formatCompact}
            />

            {chartPoints.length > 1 && (
              <label className="range">
                <span className="row">
                  <span>{ui.inspectYearLabel}</span>
                  <strong dir="ltr">
                    {isHistorical
                      ? String(chartPoints[safeIdx]?.label ?? '')
                      : interpolate(ui.yearLabel, {
                          year: formatInt(chartPoints[safeIdx]?.label ?? 0),
                        })}
                  </strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={maxIdx}
                  step={1}
                  value={safeIdx}
                  aria-label={ui.inspectYearLabel}
                  onChange={(e) => setInspectIndex(Number(e.target.value))}
                />
              </label>
            )}

            {activeHistRow && (
              <div className="pair">
                <div className="meta">
                  {ui.inspectNominal}: <strong dir="ltr">{formatMoney(activeHistRow.nominalNeeded, 'USD')}</strong>
                </div>
                <div className="meta">
                  {ui.inspectReal}: <strong dir="ltr">{formatMoney(activeHistRow.realValue, 'USD')}</strong>
                </div>
                <div className="meta">
                  {ui.inspectPower}: <strong dir="ltr">{formatPct2(activeHistRow.purchasingPowerPct)}</strong>
                </div>
                <div className="meta">
                  {ui.inspectCpi}: <strong dir="ltr">{formatDec(activeHistRow.cpi, 3)}</strong>
                </div>
              </div>
            )}

            {activeFwdRow && (
              <div className="pair">
                <div className="meta">
                  {ui.inspectNominal}: <strong dir="ltr">{formatMoney(activeFwdRow.nominalNeeded)}</strong>
                </div>
                <div className="meta">
                  {ui.inspectReal}: <strong dir="ltr">{formatMoney(activeFwdRow.realValue)}</strong>
                </div>
                <div className="meta">
                  {ui.inspectPower}: <strong dir="ltr">{formatPct2(activeFwdRow.purchasingPowerPct)}</strong>
                </div>
                <div className="meta">
                  {ui.inspectRealSalary}: <strong dir="ltr">{formatMoney(activeFwdRow.realSalary)}</strong>
                </div>
              </div>
            )}
          </div>

          <div className="panel stack">
            <h2>{ui.tableTitle}</h2>
            <div className="table-scroll">
              {isHistorical && histRes?.ok ? (
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colYear}</th>
                      <th>{ui.colCpi}</th>
                      <th>{ui.colYoY}</th>
                      <th>{ui.colCumulative}</th>
                      <th>{ui.colNominalNeeded}</th>
                      <th>{ui.colRealValue}</th>
                      <th>{ui.colPowerPct}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {histRes.data.schedule.map((row) => (
                      <tr key={row.year}>
                        <td dir="ltr">{row.year}</td>
                        <td dir="ltr">{formatDec(row.cpi, 3)}</td>
                        <td dir="ltr">
                          {row.yoyInflationPct === null ? '—' : formatPct2(row.yoyInflationPct, true)}
                        </td>
                        <td dir="ltr">{formatPct2(row.cumulativeInflationPct, true)}</td>
                        <td dir="ltr">{formatMoney(row.nominalNeeded, 'USD')}</td>
                        <td dir="ltr">{formatMoney(row.realValue, 'USD')}</td>
                        <td dir="ltr">{formatPct2(row.purchasingPowerPct)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : fwdRes?.ok ? (
                <table>
                  <thead>
                    <tr>
                      <th>{ui.colYear}</th>
                      <th>{ui.colNominalNeeded}</th>
                      <th>{ui.colRealValue}</th>
                      <th>{ui.colPowerPct}</th>
                      <th>{ui.colCumulative}</th>
                      <th>{ui.colNominalSalary}</th>
                      <th>{ui.colRealSalary}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fwdRes.data.schedule.map((row) => (
                      <tr key={row.yearOffset}>
                        <td dir="ltr">{row.yearOffset}</td>
                        <td dir="ltr">{formatMoney(row.nominalNeeded)}</td>
                        <td dir="ltr">{formatMoney(row.realValue)}</td>
                        <td dir="ltr">{formatPct2(row.purchasingPowerPct)}</td>
                        <td dir="ltr">{formatPct2(row.cumulativeInflationPct, true)}</td>
                        <td dir="ltr">{formatMoney(row.nominalSalary)}</td>
                        <td dir="ltr">{formatMoney(row.realSalary)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </div>
            <p className="meta">
              {isHistorical ? ui.methodologyHist : ui.methodologyFwd}
            </p>
            <p className="meta">{ui.disclaimer}</p>
          </div>
        </>
      )}
    </div>
  );
}
