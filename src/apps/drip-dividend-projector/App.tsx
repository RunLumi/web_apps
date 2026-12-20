import { useState, type PointerEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildDripCsv,
  buildIncomeChartGeometry,
  buildPortfolioChartGeometry,
  CURRENCIES,
  CURRENCY_META,
  DEFAULT_INPUT,
  ENTRY_MODES,
  LIMITS,
  PAYOUT_FREQUENCIES,
  simulateDrip,
  type CurrencyCode,
  type DripInput,
  type DripYearlyRow,
  type EntryMode,
  type PayoutFrequency,
} from './drip';

type ChartTab = 'income' | 'portfolio';

type NumericField =
  | 'initialInvestment'
  | 'startingShares'
  | 'sharePrice'
  | 'annualYieldPct'
  | 'dividendGrowthPct'
  | 'priceGrowthPct'
  | 'monthlyContribution'
  | 'dividendTaxPct'
  | 'horizonYears'
  | 'targetMonthlyIncome';

type FormState = Record<NumericField, string> & {
  currency: CurrencyCode;
  entryMode: EntryMode;
  payoutFrequency: PayoutFrequency;
  dripEnabled: boolean;
};

function toFormState(input: DripInput): FormState {
  return {
    currency: input.currency,
    entryMode: input.entryMode,
    initialInvestment: String(input.initialInvestment),
    startingShares: String(input.startingShares),
    sharePrice: String(input.sharePrice),
    annualYieldPct: String(input.annualYieldPct),
    dividendGrowthPct: String(input.dividendGrowthPct),
    priceGrowthPct: String(input.priceGrowthPct),
    monthlyContribution: String(input.monthlyContribution),
    payoutFrequency: input.payoutFrequency,
    dividendTaxPct: String(input.dividendTaxPct),
    horizonYears: String(input.horizonYears),
    dripEnabled: input.dripEnabled,
    targetMonthlyIncome: String(input.targetMonthlyIncome),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): DripInput {
  return {
    currency: form.currency,
    entryMode: form.entryMode,
    initialInvestment: parseField(form.initialInvestment),
    startingShares: parseField(form.startingShares),
    sharePrice: parseField(form.sharePrice),
    annualYieldPct: parseField(form.annualYieldPct),
    dividendGrowthPct: parseField(form.dividendGrowthPct),
    priceGrowthPct: parseField(form.priceGrowthPct),
    monthlyContribution: parseField(form.monthlyContribution),
    payoutFrequency: form.payoutFrequency,
    dividendTaxPct: parseField(form.dividendTaxPct),
    horizonYears: parseField(form.horizonYears),
    dripEnabled: form.dripEnabled,
    targetMonthlyIncome:
      form.targetMonthlyIncome.trim() === '' ? 0 : Number(form.targetMonthlyIncome),
  };
}

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

const COLOR_DRIP = '#059669';
const COLOR_CASH = '#2563eb';
const COLOR_CASH_TOTAL = '#6366f1';
const COLOR_BASIS = '#64748b';
const COLOR_TARGET = '#d97706';

function IncomeSnowballChart({
  rows,
  targetMonthlyIncome,
  inspectYear,
  onInspectYear,
  chartAriaLabel,
  yearShortPrefix,
  targetBadge,
  formatCompact,
}: {
  rows: readonly DripYearlyRow[];
  targetMonthlyIncome: number;
  inspectYear: number;
  onInspectYear: (year: number) => void;
  chartAriaLabel: string;
  yearShortPrefix: string;
  targetBadge: string;
  formatCompact: (value: number) => string;
}) {
  const geo = buildIncomeChartGeometry(rows, targetMonthlyIncome);
  const maxYear = Math.max(1, rows.length);
  const safeYear = Math.min(Math.max(1, inspectYear), maxYear);

  const handlePointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rows.length === 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * geo.width;
    const ratio = (svgX - geo.padLeft) / geo.plotW;
    const clamped = Math.min(Math.max(ratio, 0), 0.9999);
    const idx = Math.floor(clamped * rows.length);
    const targetRow = rows[idx];
    if (targetRow) onInspectYear(targetRow.year);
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

      {geo.bars.map((bar) => {
        const isActive = bar.year === safeYear;
        return (
          <g key={bar.year} opacity={isActive ? 1 : 0.82}>
            <rect
              x={bar.x}
              y={bar.cashTopY}
              width={bar.barW}
              height={bar.cashH}
              fill={COLOR_CASH}
              rx="1.5"
            />
            {bar.bonusH > 0 && (
              <rect
                x={bar.x}
                y={bar.bonusTopY}
                width={bar.barW}
                height={bar.bonusH}
                fill={COLOR_DRIP}
                rx="1.5"
              />
            )}
            {isActive && (
              <rect
                x={bar.x - 1}
                y={bar.bonusTopY - 1}
                width={bar.barW + 2}
                height={bar.cashH + bar.bonusH + 2}
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.65"
                strokeWidth="1.5"
                rx="2"
              />
            )}
          </g>
        );
      })}

      {geo.targetLineY !== null && (
        <g>
          <line
            x1={geo.padLeft}
            y1={geo.targetLineY}
            x2={geo.width - geo.padRight}
            y2={geo.targetLineY}
            stroke={COLOR_TARGET}
            strokeWidth="2"
            strokeDasharray="6 4"
          />
          <text
            x={geo.padLeft + 6}
            y={Math.max(geo.padTop + 11, geo.targetLineY - 5)}
            fill={COLOR_TARGET}
            fontSize="10.5"
            fontWeight="700"
          >
            {targetBadge} ({formatCompact(targetMonthlyIncome * 12)})
          </text>
        </g>
      )}

      {geo.xTicks.map((yr) => {
        const bar = geo.bars.find((b) => b.year === yr);
        if (!bar) return null;
        const cx = bar.x + bar.barW / 2;
        return (
          <g key={yr}>
            <line
              x1={cx}
              y1={geo.padTop + geo.plotH}
              x2={cx}
              y2={geo.padTop + geo.plotH + 5}
              stroke="currentColor"
              strokeOpacity="0.3"
              strokeWidth="1"
            />
            <text
              x={cx}
              y={geo.height - 16}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity="0.72"
              fontSize="11"
            >
              {yearShortPrefix}
              {yr}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function PortfolioComparisonChart({
  rows,
  initialCostBasis,
  inspectYear,
  onInspectYear,
  chartAriaLabel,
  yearShortPrefix,
  formatCompact,
}: {
  rows: readonly DripYearlyRow[];
  initialCostBasis: number;
  inspectYear: number;
  onInspectYear: (year: number) => void;
  chartAriaLabel: string;
  yearShortPrefix: string;
  formatCompact: (value: number) => string;
}) {
  const geo = buildPortfolioChartGeometry(rows, initialCostBasis);
  const maxYear = Math.max(1, rows.length);
  const safeYear = Math.min(Math.max(0, inspectYear), maxYear);
  const activeCoord = geo.coords[safeYear] ?? geo.coords[geo.coords.length - 1];

  const handlePointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * geo.width;
    const ratio = (svgX - geo.padLeft) / geo.plotW;
    const clamped = Math.min(Math.max(ratio, 0), 1);
    const nearest = Math.round(clamped * maxYear);
    onInspectYear(Math.max(1, nearest));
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

      <path d={geo.dripAreaPath} fill={COLOR_DRIP} fillOpacity="0.18" />
      <path
        d={geo.basisLinePath}
        fill="none"
        stroke={COLOR_BASIS}
        strokeWidth="1.6"
        strokeDasharray="3 3"
        strokeLinejoin="round"
      />
      <path
        d={geo.cashStockLinePath}
        fill="none"
        stroke={COLOR_CASH}
        strokeWidth="2"
        strokeDasharray="6 4"
        strokeLinejoin="round"
      />
      <path
        d={geo.cashTotalLinePath}
        fill="none"
        stroke={COLOR_CASH_TOTAL}
        strokeWidth="2"
        strokeDasharray="2 3"
        strokeLinejoin="round"
      />
      <path
        d={geo.dripLinePath}
        fill="none"
        stroke={COLOR_DRIP}
        strokeWidth="2.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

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
            cy={activeCoord.yDrip}
            r="4.5"
            fill={COLOR_DRIP}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <circle
            cx={activeCoord.x}
            cy={activeCoord.yCashTotal}
            r="4"
            fill={COLOR_CASH_TOTAL}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <circle
            cx={activeCoord.x}
            cy={activeCoord.yCashStock}
            r="3.5"
            fill={COLOR_CASH}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </g>
      )}

      {geo.xTicks.map((yr) => {
        const x = geo.padLeft + (yr / maxYear) * geo.plotW;
        return (
          <g key={yr}>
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
              y={geo.height - 16}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity="0.72"
              fontSize="11"
            >
              {yearShortPrefix}
              {yr}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));
  const [chartTab, setChartTab] = useState<ChartTab>('income');
  const [inspectYear, setInspectYear] = useState<number>(DEFAULT_INPUT.horizonYears);

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_INPUT));
    setChartTab('income');
    setInspectYear(DEFAULT_INPUT.horizonYears);
  };

  const sim = simulateDrip(toInput(form));
  const meta = CURRENCY_META[form.currency];

  const formatMoney = (value: number): string => {
    const formatted = formatNumber(lang, Math.abs(value), {
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals,
    });
    const signed = value < -0.005 ? `−${formatted}` : formatted;
    return `${meta.symbol}${signed}`;
  };

  const formatSignedMoney = (value: number): string => {
    const formatted = formatNumber(lang, Math.abs(value), {
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals,
    });
    if (Math.abs(value) < 0.005) return `${meta.symbol}${formatted}`;
    return value > 0 ? `+${meta.symbol}${formatted}` : `−${meta.symbol}${formatted}`;
  };

  const formatCompact = (value: number): string => {
    const absVal = Math.abs(value);
    const num = formatNumber(lang, absVal, {
      notation: absVal >= 1000 ? 'compact' : 'standard',
      maximumFractionDigits: absVal >= 1000 ? 1 : 0,
    });
    const signed = value < -0.5 ? `−${num}` : num;
    return `${meta.symbol}${signed}`;
  };

  const formatShares = (value: number): string =>
    formatNumber(lang, value, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatPct2 = (pct: number): string =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatInt = (val: number): string =>
    formatNumber(lang, val, { maximumFractionDigits: 0 });

  const currencyLabel = (code: CurrencyCode): string => {
    if (code === 'USD') return ui.currencyUSD;
    if (code === 'EUR') return ui.currencyEUR;
    return ui.currencyGBP;
  };

  const entryModeLabel = (mode: EntryMode): string =>
    mode === 'amount' ? ui.entryModeAmount : ui.entryModeShares;

  const payoutFreqLabel = (freq: PayoutFrequency): string => {
    if (freq === 'quarterly') return ui.freqQuarterly;
    if (freq === 'monthly') return ui.freqMonthly;
    if (freq === 'semiannual') return ui.freqSemiannual;
    return ui.freqAnnual;
  };

  const formatHitYear = (yr: number | null): string => {
    if (!sim.ok) return '';
    if (sim.data.input.targetMonthlyIncome <= 0) return ui.crossoverDisabled;
    if (yr === null) return ui.crossoverNotHit;
    return interpolate(ui.yearLabel, { year: formatInt(yr) });
  };

  const csv = sim.ok
    ? buildDripCsv(
        sim.data.yearlySchedule,
        {
          year: ui.colYear,
          sharePrice: ui.colSharePrice,
          annualDps: ui.colDps,
          outOfPocketBasis: ui.colBasis,
          dripShares: ui.colDripShares,
          extraDripShares: ui.colExtraShares,
          dripNetDividend: ui.colDripNetDiv,
          dripMonthlyIncome: ui.colDripMonthly,
          dripYieldOnCostPct: ui.colDripYoc,
          dripPortfolioValue: ui.colDripValue,
          cashShares: ui.colCashShares,
          cashNetDividend: ui.colCashNetDiv,
          cashStockValue: ui.colCashStock,
          cashCumulativeDividends: ui.colCashCumDiv,
          bonusPortfolioValue: ui.colBonusValue,
          bonusNetDividend: ui.colBonusDiv,
        },
        meta.decimals,
      )
    : '';

  const summaryText = sim.ok
    ? [
        ui.summaryTemplateTitle,
        `${ui.statAnnualIncome} (${ui.statModeDrip}): ${formatMoney(sim.data.drip.endingNetDividend)} (${formatMoney(sim.data.drip.endingMonthlyIncome)}/mo)`,
        `${ui.statYieldOnCost} (${ui.statModeDrip}): ${formatPct2(sim.data.drip.yieldOnCostPct)} (${formatPct2(sim.data.drip.netYieldOnCostPct)} net)`,
        `${ui.statEndingPortfolioDrip}: ${formatMoney(sim.data.drip.endingStockValue)}`,
        `${ui.rowEndingShares}: ${formatShares(sim.data.drip.endingShares)} (+${formatShares(sim.data.extraDripShares)})`,
        `${ui.statDripBonusIncome}: ${formatSignedMoney(sim.data.bonusAnnualNetIncome)}`,
        `${ui.rowTotalWealth} (${ui.statModeCash}): ${formatMoney(sim.data.cash.endingTotalWealth)}`,
        `${ui.basisSummaryRow}: ${formatMoney(sim.data.totalOutOfPocketBasis)}`,
        sim.data.input.targetMonthlyIncome > 0
          ? sim.data.drip.targetHitYear !== null
            ? interpolate(ui.crossoverDripHit, { year: formatInt(sim.data.drip.targetHitYear) })
            : ui.crossoverNotHit
          : '',
        ui.disclaimer,
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  const activeRow = sim.ok
    ? sim.data.yearlySchedule[
        Math.min(Math.max(1, inspectYear), sim.data.input.horizonYears) - 1
      ] ?? sim.data.yearlySchedule[sim.data.yearlySchedule.length - 1]
    : null;

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.inputsTitle}</h2>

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
              {ui.entryModeLabel}
              <select
                value={form.entryMode}
                onChange={(e) => updateField('entryMode', e.target.value as EntryMode)}
              >
                {ENTRY_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {entryModeLabel(mode)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            {form.entryMode === 'amount' ? (
              <label>
                {ui.initialInvestment}
                <input
                  type="number"
                  min={LIMITS.minInitialInvestment}
                  max={LIMITS.maxInitialInvestment}
                  step="any"
                  value={form.initialInvestment}
                  onChange={(e) => updateField('initialInvestment', e.target.value)}
                />
              </label>
            ) : (
              <label>
                {ui.startingShares}
                <input
                  type="number"
                  min={LIMITS.minStartingShares}
                  max={LIMITS.maxStartingShares}
                  step="any"
                  value={form.startingShares}
                  onChange={(e) => updateField('startingShares', e.target.value)}
                />
              </label>
            )}
            <label>
              {ui.sharePrice}
              <input
                type="number"
                min={LIMITS.minSharePrice}
                max={LIMITS.maxSharePrice}
                step="any"
                value={form.sharePrice}
                onChange={(e) => updateField('sharePrice', e.target.value)}
              />
            </label>
          </div>

          {sim.ok && (
            <p className="meta" dir="ltr">
              {interpolate(ui.startingSummary, {
                shares: formatShares(sim.data.initialShares),
                value: formatMoney(sim.data.initialCostBasis),
              })}
            </p>
          )}

          <div className="pair">
            <label>
              {ui.annualYieldPct}
              <input
                type="number"
                min={LIMITS.minAnnualYieldPct}
                max={LIMITS.maxAnnualYieldPct}
                step="any"
                value={form.annualYieldPct}
                onChange={(e) => updateField('annualYieldPct', e.target.value)}
              />
            </label>
            <label>
              {ui.dividendGrowthPct}
              <input
                type="number"
                min={LIMITS.minDividendGrowthPct}
                max={LIMITS.maxDividendGrowthPct}
                step="any"
                value={form.dividendGrowthPct}
                onChange={(e) => updateField('dividendGrowthPct', e.target.value)}
              />
            </label>
          </div>

          {sim.ok && (
            <p className="meta" dir="ltr">
              {interpolate(ui.initialDpsNote, {
                dps: formatMoney(sim.data.initialAnnualDps),
                income: formatMoney(sim.data.initialAnnualGrossIncome),
              })}
            </p>
          )}

          <div className="pair">
            <label>
              {ui.priceGrowthPct}
              <input
                type="number"
                min={LIMITS.minPriceGrowthPct}
                max={LIMITS.maxPriceGrowthPct}
                step="any"
                value={form.priceGrowthPct}
                onChange={(e) => updateField('priceGrowthPct', e.target.value)}
              />
            </label>
            <label>
              {ui.monthlyContribution}
              <input
                type="number"
                min={LIMITS.minMonthlyContribution}
                max={LIMITS.maxMonthlyContribution}
                step="any"
                value={form.monthlyContribution}
                onChange={(e) => updateField('monthlyContribution', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.payoutFrequency}
              <select
                value={form.payoutFrequency}
                onChange={(e) => updateField('payoutFrequency', e.target.value as PayoutFrequency)}
              >
                {PAYOUT_FREQUENCIES.map((freq) => (
                  <option key={freq} value={freq}>
                    {payoutFreqLabel(freq)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.dividendTaxPct}
              <input
                type="number"
                min={LIMITS.minDividendTaxPct}
                max={LIMITS.maxDividendTaxPct}
                step="any"
                value={form.dividendTaxPct}
                onChange={(e) => updateField('dividendTaxPct', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.horizonYears}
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
                    setInspectYear((prev) => Math.min(Math.max(1, prev), parsed));
                  }
                }}
              />
            </label>
            <label>
              {ui.targetMonthlyIncome}
              <input
                type="number"
                min={LIMITS.minTargetMonthlyIncome}
                max={LIMITS.maxTargetMonthlyIncome}
                step="any"
                value={form.targetMonthlyIncome}
                onChange={(e) => updateField('targetMonthlyIncome', e.target.value)}
              />
            </label>
          </div>

          <div className="stack">
            <span className="meta">
              <strong>{ui.dripModeLabel}</strong>
            </span>
            <div className="actions">
              <button
                type="button"
                className={form.dripEnabled ? 'btn primary' : 'btn'}
                aria-pressed={form.dripEnabled}
                onClick={() => updateField('dripEnabled', true)}
              >
                {ui.dripOnLabel}
              </button>
              <button
                type="button"
                className={!form.dripEnabled ? 'btn primary' : 'btn'}
                aria-pressed={!form.dripEnabled}
                onClick={() => updateField('dripEnabled', false)}
              >
                {ui.dripOffLabel}
              </button>
              <button type="button" className="btn" onClick={reset}>
                {ui.resetDefaults}
              </button>
            </div>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.summaryTitle}</h2>
          {sim.ok ? (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <span>{ui.statAnnualIncome}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(sim.data.active.endingNetDividend)}
                  </span>
                  <span className="meta">
                    {interpolate(ui.statMonthlyIncomeNote, {
                      monthly: formatMoney(sim.data.active.endingMonthlyIncome),
                      mode: form.dripEnabled ? ui.statModeDrip : ui.statModeCash,
                    })}
                  </span>
                </div>
                <div className="stack">
                  <span>{ui.statYieldOnCost}</span>
                  <span className="stat" dir="ltr">
                    {formatPct2(sim.data.active.yieldOnCostPct)}
                  </span>
                  <span className="meta">
                    {interpolate(ui.statNetYocNote, {
                      netYoc: formatPct2(sim.data.active.netYieldOnCostPct),
                    })}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stack">
                  <span>{ui.statEndingPortfolioDrip}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(sim.data.drip.endingStockValue)}
                  </span>
                  <span className="meta">
                    {interpolate(ui.statExtraSharesNote, {
                      shares: formatShares(sim.data.extraDripShares),
                    })}
                  </span>
                </div>
                <div className="stack">
                  <span>{ui.statDripBonusIncome}</span>
                  <span className="stat" dir="ltr" style={{ color: COLOR_DRIP }}>
                    {formatSignedMoney(sim.data.bonusAnnualNetIncome)}
                  </span>
                  <span className="meta">
                    {interpolate(ui.statDripBonusMonthlyNote, {
                      monthly: formatMoney(Math.max(0, sim.data.bonusMonthlyNetIncome)),
                    })}
                  </span>
                </div>
              </div>

              <div className="stack">
                <div className="row">
                  <span>{ui.basisSummaryRow}</span>
                  <strong dir="ltr">{formatMoney(sim.data.totalOutOfPocketBasis)}</strong>
                </div>
                {sim.data.totalContributions > 0 && sim.data.initialCostBasis > 0 && (
                  <div className="row">
                    <span>{ui.initialBasisYocRow}</span>
                    <strong dir="ltr">{formatPct2(sim.data.active.initialBasisYieldOnCostPct)}</strong>
                  </div>
                )}
                <div className="row">
                  <span>{ui.taxWithheldRow}</span>
                  <strong dir="ltr">{formatMoney(sim.data.drip.cumulativeTaxWithheld)}</strong>
                </div>
              </div>

              <div className="panel stack">
                <strong>{ui.crossoverTitle}</strong>
                {sim.data.input.targetMonthlyIncome > 0 ? (
                  <>
                    <div className="row">
                      <span>{ui.statModeDrip}</span>
                      <strong dir="ltr" style={{ color: sim.data.drip.targetHitYear !== null ? COLOR_DRIP : undefined }}>
                        {sim.data.drip.targetHitYear !== null
                          ? interpolate(ui.crossoverDripHit, {
                              year: formatInt(sim.data.drip.targetHitYear),
                            })
                          : ui.crossoverNotHit}
                      </strong>
                    </div>
                    <div className="row">
                      <span>{ui.statModeCash}</span>
                      <strong dir="ltr">
                        {sim.data.cash.targetHitYear !== null
                          ? interpolate(ui.crossoverCashHit, {
                              year: formatInt(sim.data.cash.targetHitYear),
                            })
                          : ui.crossoverNotHit}
                      </strong>
                    </div>
                  </>
                ) : (
                  <span className="meta">{ui.crossoverDisabled}</span>
                )}
              </div>

              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="drip-dividend-projection.csv"
                  type="text/csv"
                />
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
              </div>

              <p className="meta">{ui.methodologyNote}</p>
              <p className="meta">{ui.disclaimer}</p>
            </div>
          ) : (
            <p role="alert">{ui['err_' + sim.error] ?? ui.err_invalidNumber}</p>
          )}
        </div>
      </div>

      {sim.ok && (
        <>
          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <h3>{ui.chartTitle}</h3>
              <div className="actions">
                <button
                  type="button"
                  className={chartTab === 'income' ? 'btn primary' : 'btn'}
                  aria-pressed={chartTab === 'income'}
                  onClick={() => setChartTab('income')}
                >
                  {ui.chartTabIncome}
                </button>
                <button
                  type="button"
                  className={chartTab === 'portfolio' ? 'btn primary' : 'btn'}
                  aria-pressed={chartTab === 'portfolio'}
                  onClick={() => setChartTab('portfolio')}
                >
                  {ui.chartTabPortfolio}
                </button>
              </div>
            </div>

            {chartTab === 'income' ? (
              <>
                <div className="actions" style={{ gap: '1rem' }}>
                  <span className="row" style={{ gap: '0.4rem' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: '12px',
                        height: '12px',
                        borderRadius: '3px',
                        background: COLOR_CASH,
                        display: 'inline-block',
                      }}
                    />
                    {ui.legendCashIncome}
                  </span>
                  <span className="row" style={{ gap: '0.4rem' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: '12px',
                        height: '12px',
                        borderRadius: '3px',
                        background: COLOR_DRIP,
                        display: 'inline-block',
                      }}
                    />
                    {ui.legendBonusIncome}
                  </span>
                  {sim.data.input.targetMonthlyIncome > 0 && (
                    <span className="row" style={{ gap: '0.4rem' }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: '14px',
                          height: '0',
                          borderTop: `3px dashed ${COLOR_TARGET}`,
                          display: 'inline-block',
                        }}
                      />
                      {ui.legendTargetLine}
                    </span>
                  )}
                </div>

                <IncomeSnowballChart
                  rows={sim.data.yearlySchedule}
                  targetMonthlyIncome={sim.data.input.targetMonthlyIncome}
                  inspectYear={inspectYear}
                  onInspectYear={setInspectYear}
                  chartAriaLabel={ui.incomeChartAriaLabel}
                  yearShortPrefix={ui.yearShortPrefix}
                  targetBadge={ui.crossoverTargetBadge}
                  formatCompact={formatCompact}
                />
              </>
            ) : (
              <>
                <div className="actions" style={{ gap: '1rem' }}>
                  <span className="row" style={{ gap: '0.4rem' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: '14px',
                        height: '0',
                        borderTop: `3px solid ${COLOR_DRIP}`,
                        display: 'inline-block',
                      }}
                    />
                    {ui.legendDripPortfolio}
                  </span>
                  <span className="row" style={{ gap: '0.4rem' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: '14px',
                        height: '0',
                        borderTop: `2.5px dashed ${COLOR_CASH}`,
                        display: 'inline-block',
                      }}
                    />
                    {ui.legendCashStock}
                  </span>
                  <span className="row" style={{ gap: '0.4rem' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: '14px',
                        height: '0',
                        borderTop: `2.5px dotted ${COLOR_CASH_TOTAL}`,
                        display: 'inline-block',
                      }}
                    />
                    {ui.legendCashTotal}
                  </span>
                  <span className="row" style={{ gap: '0.4rem' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: '14px',
                        height: '0',
                        borderTop: `2px dashed ${COLOR_BASIS}`,
                        display: 'inline-block',
                      }}
                    />
                    {ui.legendCostBasis}
                  </span>
                </div>

                <PortfolioComparisonChart
                  rows={sim.data.yearlySchedule}
                  initialCostBasis={sim.data.initialCostBasis}
                  inspectYear={inspectYear}
                  onInspectYear={setInspectYear}
                  chartAriaLabel={ui.portfolioChartAriaLabel}
                  yearShortPrefix={ui.yearShortPrefix}
                  formatCompact={formatCompact}
                />
              </>
            )}

            {activeRow && (
              <div className="stack">
                <label className="range">
                  <span className="row">
                    <span>{ui.inspectYearLabel}</span>
                    <strong>
                      {interpolate(ui.yearLabel, { year: formatInt(activeRow.year) })}
                    </strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.inspectYearLabel}
                    min={1}
                    max={sim.data.input.horizonYears}
                    step={1}
                    value={Math.min(Math.max(1, inspectYear), sim.data.input.horizonYears)}
                    onChange={(e) => setInspectYear(Number(e.target.value))}
                  />
                </label>

                <div
                  className="actions"
                  style={{ gap: '0.75rem', justifyContent: 'space-between' }}
                >
                  <span className="meta">
                    {ui.inspectDripIncome}:{' '}
                    <strong dir="ltr">{formatMoney(activeRow.dripNetDividend)}</strong>
                  </span>
                  <span className="meta">
                    {ui.inspectCashIncome}:{' '}
                    <strong dir="ltr">{formatMoney(activeRow.cashNetDividend)}</strong>
                  </span>
                  <span className="meta">
                    {ui.inspectBonusIncome}:{' '}
                    <strong dir="ltr" style={{ color: COLOR_DRIP }}>
                      {formatSignedMoney(activeRow.bonusAnnualNetDividend)}
                    </strong>
                  </span>
                  <span className="meta">
                    {ui.inspectDripValue}:{' '}
                    <strong dir="ltr">{formatMoney(activeRow.dripPortfolioValue)}</strong>
                  </span>
                  <span className="meta">
                    {ui.inspectCashTotal}:{' '}
                    <strong dir="ltr">{formatMoney(activeRow.cashTotalWealth)}</strong>
                  </span>
                  <span className="meta">
                    {ui.inspectExtraShares}:{' '}
                    <strong dir="ltr">
                      +{formatShares(activeRow.extraDripSharesCumulative)}
                    </strong>
                  </span>
                  <span className="meta">
                    {ui.inspectYoc}:{' '}
                    <strong dir="ltr">{formatPct2(activeRow.dripYieldOnCostPct)}</strong>
                  </span>
                </div>
              </div>
            )}
          </section>

          <section className="panel stack">
            <h3>{ui.comparisonTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.metricCol}</th>
                    <th>{ui.dripCol}</th>
                    <th>{ui.cashCol}</th>
                    <th>{ui.advantageCol}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.rowEndingShares}</td>
                    <td dir="ltr">{formatShares(sim.data.drip.endingShares)}</td>
                    <td dir="ltr">{formatShares(sim.data.cash.endingShares)}</td>
                    <td dir="ltr" style={{ color: COLOR_DRIP, fontWeight: 600 }}>
                      +{formatShares(sim.data.extraDripShares)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowExtraShares}</td>
                    <td dir="ltr">{formatShares(sim.data.extraDripShares)}</td>
                    <td dir="ltr">{formatShares(0)}</td>
                    <td dir="ltr" style={{ color: COLOR_DRIP, fontWeight: 600 }}>
                      +{formatShares(sim.data.extraDripShares)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowEndingDps}</td>
                    <td dir="ltr">{formatMoney(sim.data.drip.endingAnnualDps)}</td>
                    <td dir="ltr">{formatMoney(sim.data.cash.endingAnnualDps)}</td>
                    <td dir="ltr">—</td>
                  </tr>
                  <tr>
                    <td>{ui.rowGrossDividend}</td>
                    <td dir="ltr">{formatMoney(sim.data.drip.endingGrossDividend)}</td>
                    <td dir="ltr">{formatMoney(sim.data.cash.endingGrossDividend)}</td>
                    <td dir="ltr" style={{ color: COLOR_DRIP, fontWeight: 600 }}>
                      {formatSignedMoney(
                        sim.data.drip.endingGrossDividend - sim.data.cash.endingGrossDividend,
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowNetDividend}</td>
                    <td dir="ltr">
                      <strong>{formatMoney(sim.data.drip.endingNetDividend)}</strong>
                    </td>
                    <td dir="ltr">{formatMoney(sim.data.cash.endingNetDividend)}</td>
                    <td dir="ltr" style={{ color: COLOR_DRIP, fontWeight: 700 }}>
                      {formatSignedMoney(sim.data.bonusAnnualNetIncome)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowMonthlyIncome}</td>
                    <td dir="ltr">{formatMoney(sim.data.drip.endingMonthlyIncome)}</td>
                    <td dir="ltr">{formatMoney(sim.data.cash.endingMonthlyIncome)}</td>
                    <td dir="ltr" style={{ color: COLOR_DRIP, fontWeight: 600 }}>
                      {formatSignedMoney(sim.data.bonusMonthlyNetIncome)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowCumulativeNetDiv}</td>
                    <td dir="ltr">{formatMoney(sim.data.drip.cumulativeNetDividends)}</td>
                    <td dir="ltr">{formatMoney(sim.data.cash.cumulativeNetDividends)}</td>
                    <td dir="ltr" style={{ color: COLOR_DRIP, fontWeight: 600 }}>
                      {formatSignedMoney(sim.data.bonusCumulativeNetDividends)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowStockValue}</td>
                    <td dir="ltr">
                      <strong>{formatMoney(sim.data.drip.endingStockValue)}</strong>
                    </td>
                    <td dir="ltr">{formatMoney(sim.data.cash.endingStockValue)}</td>
                    <td dir="ltr" style={{ color: COLOR_DRIP, fontWeight: 700 }}>
                      {formatSignedMoney(sim.data.bonusPortfolioValue)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowCashBalance}</td>
                    <td dir="ltr">{formatMoney(sim.data.drip.endingCashBalance)}</td>
                    <td dir="ltr">{formatMoney(sim.data.cash.endingCashBalance)}</td>
                    <td dir="ltr">{formatSignedMoney(-sim.data.cash.endingCashBalance)}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowTotalWealth}</td>
                    <td dir="ltr">
                      <strong>{formatMoney(sim.data.drip.endingTotalWealth)}</strong>
                    </td>
                    <td dir="ltr">{formatMoney(sim.data.cash.endingTotalWealth)}</td>
                    <td dir="ltr" style={{ color: COLOR_DRIP, fontWeight: 700 }}>
                      {formatSignedMoney(sim.data.bonusTotalWealth)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowYocGross}</td>
                    <td dir="ltr">{formatPct2(sim.data.drip.yieldOnCostPct)}</td>
                    <td dir="ltr">{formatPct2(sim.data.cash.yieldOnCostPct)}</td>
                    <td dir="ltr" style={{ color: COLOR_DRIP, fontWeight: 600 }}>
                      +{formatPct2(sim.data.drip.yieldOnCostPct - sim.data.cash.yieldOnCostPct)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowYocNet}</td>
                    <td dir="ltr">{formatPct2(sim.data.drip.netYieldOnCostPct)}</td>
                    <td dir="ltr">{formatPct2(sim.data.cash.netYieldOnCostPct)}</td>
                    <td dir="ltr" style={{ color: COLOR_DRIP, fontWeight: 600 }}>
                      +{formatPct2(
                        sim.data.drip.netYieldOnCostPct - sim.data.cash.netYieldOnCostPct,
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowTargetHit}</td>
                    <td dir="ltr">{formatHitYear(sim.data.drip.targetHitYear)}</td>
                    <td dir="ltr">{formatHitYear(sim.data.cash.targetHitYear)}</td>
                    <td dir="ltr">—</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel stack">
            <h3>{ui.tableTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colYear}</th>
                    <th>{ui.colSharePrice}</th>
                    <th>{ui.colDps}</th>
                    <th>{ui.colBasis}</th>
                    <th>{ui.colDripShares}</th>
                    <th>{ui.colExtraShares}</th>
                    <th>{ui.colDripNetDiv}</th>
                    <th>{ui.colDripMonthly}</th>
                    <th>{ui.colDripYoc}</th>
                    <th>{ui.colDripValue}</th>
                    <th>{ui.colCashNetDiv}</th>
                    <th>{ui.colBonusDiv}</th>
                  </tr>
                </thead>
                <tbody>
                  {sim.data.yearlySchedule.map((row) => {
                    const isTargetYear = row.year === sim.data.drip.targetHitYear;
                    return (
                      <tr
                        key={row.year}
                        style={
                          isTargetYear
                            ? { background: 'rgba(5, 150, 105, 0.09)', fontWeight: 600 }
                            : undefined
                        }
                      >
                        <td dir="ltr">
                          {formatInt(row.year)}
                          {isTargetYear && (
                            <>
                              {' '}
                              <span
                                className="meta"
                                style={{ color: COLOR_DRIP, fontWeight: 700 }}
                              >
                                ({ui.crossoverTargetBadge})
                              </span>
                            </>
                          )}
                        </td>
                        <td dir="ltr">{formatMoney(row.endingSharePrice)}</td>
                        <td dir="ltr">{formatMoney(row.annualDps)}</td>
                        <td dir="ltr">{formatMoney(row.outOfPocketBasis)}</td>
                        <td dir="ltr">{formatShares(row.dripShares)}</td>
                        <td dir="ltr">+{formatShares(row.extraDripSharesCumulative)}</td>
                        <td dir="ltr">{formatMoney(row.dripNetDividend)}</td>
                        <td dir="ltr">{formatMoney(row.dripMonthlyIncome)}</td>
                        <td dir="ltr">{formatPct2(row.dripYieldOnCostPct)}</td>
                        <td dir="ltr">{formatMoney(row.dripPortfolioValue)}</td>
                        <td dir="ltr">{formatMoney(row.cashNetDividend)}</td>
                        <td dir="ltr" style={{ color: COLOR_DRIP }}>
                          {formatSignedMoney(row.bonusAnnualNetDividend)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
