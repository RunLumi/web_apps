import { useState, type PointerEvent } from 'react';
import { IconRestore } from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildComparisonChartGeometry,
  buildComparisonCsv,
  calculateRentVsBuy,
  DEFAULT_INPUT,
  formatYearDecimal,
  HORIZON_PRESETS,
  LIMITS,
  type ChartMode,
  type RentVsBuyInput,
  type RentVsBuySummary,
} from './rentVsBuy';

type NumericField = keyof RentVsBuyInput;
type FormState = Record<NumericField, string>;

const COLOR_BUY = '#2563eb';
const COLOR_RENT = '#d97706';
const COLOR_NET = '#059669';
const COLOR_BREAKEVEN = '#e11d48';

function toFormState(input: RentVsBuyInput): FormState {
  return {
    horizonYears: String(input.horizonYears),
    homePrice: String(input.homePrice),
    downPaymentPct: String(input.downPaymentPct),
    mortgageRatePct: String(input.mortgageRatePct),
    loanTermYears: String(input.loanTermYears),
    buyClosingCostPct: String(input.buyClosingCostPct),
    sellClosingCostPct: String(input.sellClosingCostPct),
    propertyTaxRatePct: String(input.propertyTaxRatePct),
    homeInsuranceAnnual: String(input.homeInsuranceAnnual),
    maintenanceRatePct: String(input.maintenanceRatePct),
    monthlyHoa: String(input.monthlyHoa),
    homeAppreciationPct: String(input.homeAppreciationPct),
    monthlyRent: String(input.monthlyRent),
    rentGrowthPct: String(input.rentGrowthPct),
    rentersInsuranceMonthly: String(input.rentersInsuranceMonthly),
    investmentReturnPct: String(input.investmentReturnPct),
  };
}

function parseRequired(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function parseOptionalZero(raw: string): number {
  return raw.trim() === '' ? 0 : Number(raw);
}

function toInput(form: FormState): RentVsBuyInput {
  return {
    horizonYears: parseRequired(form.horizonYears),
    homePrice: parseRequired(form.homePrice),
    downPaymentPct: parseOptionalZero(form.downPaymentPct),
    mortgageRatePct: parseOptionalZero(form.mortgageRatePct),
    loanTermYears: parseRequired(form.loanTermYears),
    buyClosingCostPct: parseOptionalZero(form.buyClosingCostPct),
    sellClosingCostPct: parseOptionalZero(form.sellClosingCostPct),
    propertyTaxRatePct: parseOptionalZero(form.propertyTaxRatePct),
    homeInsuranceAnnual: parseOptionalZero(form.homeInsuranceAnnual),
    maintenanceRatePct: parseOptionalZero(form.maintenanceRatePct),
    monthlyHoa: parseOptionalZero(form.monthlyHoa),
    homeAppreciationPct: parseOptionalZero(form.homeAppreciationPct),
    monthlyRent: parseRequired(form.monthlyRent),
    rentGrowthPct: parseOptionalZero(form.rentGrowthPct),
    rentersInsuranceMonthly: parseOptionalZero(form.rentersInsuranceMonthly),
    investmentReturnPct: parseOptionalZero(form.investmentReturnPct),
  };
}

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

function formatUsd(lang: AppProps['lang'], value: number, decimals = 2): string {
  const abs = Math.abs(value);
  const num = formatNumber(lang, abs, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return value < -0.005 ? `−$${num}` : `$${num}`;
}

function formatSignedUsd(lang: AppProps['lang'], value: number, decimals = 0): string {
  const abs = Math.abs(value);
  const num = formatNumber(lang, abs, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (Math.abs(value) < 0.5 && decimals === 0) return `$${num}`;
  return value < 0 ? `−$${num}` : `+$${num}`;
}

function formatCompactUsd(lang: AppProps['lang'], value: number): string {
  const abs = Math.abs(value);
  const num = formatNumber(lang, abs, {
    notation: abs >= 1000 ? 'compact' : 'standard',
    maximumFractionDigits: abs >= 1000 ? 1 : 0,
  });
  return value < -0.5 ? `−$${num}` : `$${num}`;
}

function formatRate(lang: AppProps['lang'], pct: number): string {
  return formatPercent(lang, pct / 100);
}

function CrossoverChart({
  lang,
  summary,
  mode,
  inspectYear,
  onInspectYear,
  ariaLabel,
  yearShortPrefix,
  breakEvenLabel,
}: {
  lang: AppProps['lang'];
  summary: RentVsBuySummary;
  mode: ChartMode;
  inspectYear: number;
  onInspectYear: (year: number) => void;
  ariaLabel: string;
  yearShortPrefix: string;
  breakEvenLabel: string;
}) {
  const geo = buildComparisonChartGeometry(summary, mode);
  const years = summary.input.horizonYears;
  const safeYear = Math.min(Math.max(1, inspectYear), years);
  const activeRow = summary.yearlyRows[safeYear - 1];
  const span = Math.max(1, geo.maxVal - geo.minVal);

  const xForYear = (year: number): number => geo.padLeft + (year / years) * geo.plotW;
  const yForValue = (val: number): number =>
    geo.padTop + (1 - (val - geo.minVal) / span) * geo.plotH;

  const handlePointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * geo.width;
    const ratio = (svgX - geo.padLeft) / geo.plotW;
    const clamped = Math.min(Math.max(ratio, 0), 1);
    const targetYear = Math.round(clamped * years);
    onInspectYear(Math.min(Math.max(1, targetYear), years));
  };

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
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
        const y = yForValue(tick);
        return (
          <g key={idx}>
            <line
              x1={geo.padLeft}
              y1={y}
              x2={geo.width - geo.padRight}
              y2={y}
              stroke="currentColor"
              strokeOpacity={tick === 0 ? 0.4 : 0.14}
              strokeWidth={tick === 0 ? 1.2 : 1}
            />
            <text
              x={geo.padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fill="currentColor"
              fillOpacity="0.72"
              fontSize="11"
            >
              {formatCompactUsd(lang, tick)}
            </text>
          </g>
        );
      })}

      <path d={geo.secondaryAreaPath} fill={COLOR_RENT} fillOpacity="0.1" />
      <path d={geo.primaryAreaPath} fill={COLOR_BUY} fillOpacity="0.12" />

      <path
        d={geo.secondaryPath}
        fill="none"
        stroke={COLOR_RENT}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d={geo.primaryPath}
        fill="none"
        stroke={COLOR_BUY}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {geo.tertiaryPath && (
        <path
          d={geo.tertiaryPath}
          fill="none"
          stroke={COLOR_NET}
          strokeWidth="2.2"
          strokeDasharray="6 4"
          strokeLinejoin="round"
        />
      )}

      {mode === 'wealth' && geo.breakEvenX !== null && geo.breakEvenY !== null && (
        <g>
          <line
            x1={geo.breakEvenX}
            y1={geo.padTop}
            x2={geo.breakEvenX}
            y2={geo.padTop + geo.plotH}
            stroke={COLOR_BREAKEVEN}
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <circle
            cx={geo.breakEvenX}
            cy={geo.breakEvenY}
            r="5.5"
            fill={COLOR_BREAKEVEN}
            stroke="#ffffff"
            strokeWidth="1.8"
          />
          <text
            x={Math.min(Math.max(geo.breakEvenX, geo.padLeft + 46), geo.width - geo.padRight - 46)}
            y={geo.padTop + 12}
            textAnchor="middle"
            fill={COLOR_BREAKEVEN}
            fontSize="10.5"
            fontWeight="700"
          >
            {breakEvenLabel}
          </text>
        </g>
      )}

      {activeRow && (
        <g>
          <line
            x1={xForYear(safeYear)}
            y1={geo.padTop}
            x2={xForYear(safeYear)}
            y2={geo.padTop + geo.plotH}
            stroke="currentColor"
            strokeOpacity="0.4"
            strokeWidth="1.2"
          />
          <circle
            cx={xForYear(safeYear)}
            cy={yForValue(
              mode === 'wealth' ? activeRow.buyerNetWorth : activeRow.cumBuyGrossUnrecoverable,
            )}
            r="4.5"
            fill={COLOR_BUY}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <circle
            cx={xForYear(safeYear)}
            cy={yForValue(
              mode === 'wealth' ? activeRow.renterNetWorth : activeRow.cumRentUnrecoverable,
            )}
            r="4.5"
            fill={COLOR_RENT}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          {mode === 'costs' && (
            <circle
              cx={xForYear(safeYear)}
              cy={yForValue(activeRow.cumBuyNetUnrecoverable)}
              r="4"
              fill={COLOR_NET}
              stroke="#ffffff"
              strokeWidth="1.5"
            />
          )}
        </g>
      )}

      {geo.xTicks.map((tick) => (
        <g key={tick.year}>
          <line
            x1={tick.x}
            y1={geo.padTop + geo.plotH}
            x2={tick.x}
            y2={geo.padTop + geo.plotH + 5}
            stroke="currentColor"
            strokeOpacity="0.3"
            strokeWidth="1"
          />
          <text
            x={tick.x}
            y={geo.height - 16}
            textAnchor="middle"
            fill="currentColor"
            fillOpacity="0.72"
            fontSize="11"
          >
            {yearShortPrefix}
            {tick.year}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));
  const [chartMode, setChartMode] = useState<ChartMode>('wealth');
  const [inspectYear, setInspectYear] = useState<number>(DEFAULT_INPUT.horizonYears);

  const updateField = <K extends NumericField>(field: K, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_INPUT));
    setChartMode('wealth');
    setInspectYear(DEFAULT_INPUT.horizonYears);
  };

  const result = calculateRentVsBuy(toInput(form));
  const parsedHorizon = Number(form.horizonYears);

  const formatInt = (val: number): string =>
    formatNumber(lang, val, { maximumFractionDigits: 0 });

  const csv = result.ok
    ? buildComparisonCsv(result.data.yearlyRows, {
        year: ui.colYear,
        homeValue: ui.colHomeValue,
        remainingLoan: ui.colRemainingLoan,
        sellCosts: ui.colSellCosts,
        buyerNetProceeds: ui.colBuyerNetProceeds,
        buyerSidePortfolio: ui.colBuyerSidePortfolio,
        buyerNetWorth: ui.colBuyerNetWorth,
        renterNetWorth: ui.colRenterNetWorth,
        buyAdvantage: ui.colBuyAdvantage,
        monthlyRent: ui.colMonthlyRent,
        annualBuyOutflow: ui.colAnnualBuyOutflow,
        annualRentOutflow: ui.colAnnualRentOutflow,
        cumBuyGrossUnrecoverable: ui.colCumBuyGross,
        cumBuyNetUnrecoverable: ui.colCumBuyNet,
        cumRentUnrecoverable: ui.colCumRent,
      })
    : '';

  const breakEvenText = result.ok
    ? result.data.breakEvenYearExact === null
      ? ui.breakEvenNever
      : result.data.breakEvenYearExact <= 0.01
        ? ui.breakEvenImmediate
        : interpolate(ui.breakEvenValue, {
            year: formatNumber(lang, Number(formatYearDecimal(result.data.breakEvenYearExact)), {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            }),
          })
    : '';

  const breakEvenNote = result.ok
    ? result.data.breakEvenMonth === null
      ? interpolate(ui.breakEvenNeverNote, { years: formatInt(result.data.input.horizonYears) })
      : interpolate(ui.breakEvenMonthNote, {
          month: formatInt(result.data.breakEvenMonth),
          totalMonths: formatInt(result.data.input.horizonYears * 12),
        })
    : '';

  const winnerBadge = result.ok
    ? result.data.horizonWinner === 'buy'
      ? ui.winnerBuyBadge
      : result.data.horizonWinner === 'rent'
        ? ui.winnerRentBadge
        : ui.winnerTieBadge
    : '';

  const summaryText = result.ok
    ? [
        ui.summaryTemplateTitle,
        `${ui.horizonYearsLabel}: ${formatInt(result.data.input.horizonYears)} ${ui.horizonPresetSuffix}`,
        `${ui.statBreakEven}: ${breakEvenText} (${breakEvenNote})`,
        `${interpolate(ui.statNetAdvantage, { years: formatInt(result.data.input.horizonYears) })}: ${formatSignedUsd(lang, result.data.netAdvantageAtHorizon, 2)} (${winnerBadge})`,
        `  - ${interpolate(ui.advantageNote, {
          buy: formatUsd(lang, result.data.buyerNetWorthAtHorizon),
          rent: formatUsd(lang, result.data.renterNetWorthAtHorizon),
        })}`,
        `${ui.statEqRent}: ${
          result.data.equivalentRentBeatsFree
            ? ui.eqRentBeatsFree
            : interpolate(ui.eqRentPerMonth, {
                amount: formatUsd(lang, result.data.equivalentBreakEvenRent),
              })
        }`,
        `${ui.rowGrossTotal}: ${ui.colBuy} ${formatUsd(lang, result.data.unrecoverable.totalBuyGrossUnrecoverable)} | ${ui.colRent} ${formatUsd(lang, result.data.unrecoverable.totalRentUnrecoverable)}`,
        `${ui.rowNetUnrecoverable}: ${ui.colBuy} ${formatUsd(lang, result.data.unrecoverable.totalBuyNetUnrecoverable)}`,
        ui.disclaimer,
      ].join('\n')
    : '';

  const safeInspectYear = result.ok
    ? Math.min(Math.max(1, inspectYear), result.data.input.horizonYears)
    : 1;
  const activeInspectRow = result.ok ? result.data.yearlyRows[safeInspectYear - 1] : null;

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0 }}>{ui.horizonTitle}</h2>
            <button type="button" className="btn" onClick={reset}>
              <IconRestore size={17} aria-hidden />
              {ui.resetDefaults}
            </button>
          </div>

          <div className="pair">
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
                  const num = Number(val);
                  if (Number.isInteger(num) && num >= LIMITS.minHorizonYears && num <= LIMITS.maxHorizonYears) {
                    setInspectYear((prev) => Math.min(prev, num));
                  }
                }}
              />
            </label>
            <div className="actions" style={{ alignItems: 'flex-end', gap: '0.35rem', flexWrap: 'wrap' }}>
              {HORIZON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={parsedHorizon === preset ? 'btn primary' : 'btn'}
                  aria-pressed={parsedHorizon === preset}
                  style={{ padding: '0.32rem 0.65rem' }}
                  onClick={() => {
                    updateField('horizonYears', String(preset));
                    setInspectYear(preset);
                  }}
                >
                  {formatInt(preset)} {ui.horizonPresetSuffix}
                </button>
              ))}
            </div>
          </div>

          <h3>{ui.buySectionTitle}</h3>

          <div className="pair">
            <label>
              {ui.homePrice}
              <input
                type="number"
                min={LIMITS.minHomePrice}
                max={LIMITS.maxHomePrice}
                step="any"
                value={form.homePrice}
                onChange={(e) => updateField('homePrice', e.target.value)}
              />
            </label>
            <label>
              {ui.downPaymentPct}
              <input
                type="number"
                min={LIMITS.minDownPaymentPct}
                max={LIMITS.maxDownPaymentPct}
                step="any"
                value={form.downPaymentPct}
                onChange={(e) => updateField('downPaymentPct', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.mortgageRatePct}
              <input
                type="number"
                min={LIMITS.minMortgageRatePct}
                max={LIMITS.maxMortgageRatePct}
                step="0.125"
                value={form.mortgageRatePct}
                onChange={(e) => updateField('mortgageRatePct', e.target.value)}
              />
            </label>
            <label>
              {ui.loanTermYears}
              <input
                type="number"
                min={LIMITS.minLoanTermYears}
                max={LIMITS.maxLoanTermYears}
                step={1}
                value={form.loanTermYears}
                onChange={(e) => updateField('loanTermYears', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.buyClosingCostPct}
              <input
                type="number"
                min={LIMITS.minBuyClosingCostPct}
                max={LIMITS.maxBuyClosingCostPct}
                step="0.1"
                value={form.buyClosingCostPct}
                onChange={(e) => updateField('buyClosingCostPct', e.target.value)}
              />
            </label>
            <label>
              {ui.sellClosingCostPct}
              <input
                type="number"
                min={LIMITS.minSellClosingCostPct}
                max={LIMITS.maxSellClosingCostPct}
                step="0.1"
                value={form.sellClosingCostPct}
                onChange={(e) => updateField('sellClosingCostPct', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.propertyTaxRatePct}
              <input
                type="number"
                min={LIMITS.minPropertyTaxRatePct}
                max={LIMITS.maxPropertyTaxRatePct}
                step="0.05"
                value={form.propertyTaxRatePct}
                onChange={(e) => updateField('propertyTaxRatePct', e.target.value)}
              />
            </label>
            <label>
              {ui.homeInsuranceAnnual}
              <input
                type="number"
                min={LIMITS.minHomeInsuranceAnnual}
                max={LIMITS.maxHomeInsuranceAnnual}
                step="any"
                value={form.homeInsuranceAnnual}
                onChange={(e) => updateField('homeInsuranceAnnual', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.maintenanceRatePct}
              <input
                type="number"
                min={LIMITS.minMaintenanceRatePct}
                max={LIMITS.maxMaintenanceRatePct}
                step="0.1"
                value={form.maintenanceRatePct}
                onChange={(e) => updateField('maintenanceRatePct', e.target.value)}
              />
            </label>
            <label>
              {ui.monthlyHoa}
              <input
                type="number"
                min={LIMITS.minMonthlyHoa}
                max={LIMITS.maxMonthlyHoa}
                step="any"
                value={form.monthlyHoa}
                onChange={(e) => updateField('monthlyHoa', e.target.value)}
              />
            </label>
          </div>

          <label>
            {ui.homeAppreciationPct}
            <input
              type="number"
              min={LIMITS.minHomeAppreciationPct}
              max={LIMITS.maxHomeAppreciationPct}
              step="0.1"
              value={form.homeAppreciationPct}
              onChange={(e) => updateField('homeAppreciationPct', e.target.value)}
            />
          </label>

          {result.ok && (
            <div className="stack" style={{ gap: '0.25rem' }}>
              <p className="meta" dir="ltr" style={{ margin: 0 }}>
                {interpolate(ui.buyUpfrontHint, {
                  upfront: formatUsd(lang, result.data.initialUpfrontCash, 0),
                  down: formatUsd(lang, result.data.downPayment, 0),
                  closing: formatUsd(lang, result.data.buyClosingCosts, 0),
                  loan: formatUsd(lang, result.data.loanAmount, 0),
                })}
              </p>
              <p className="meta" dir="ltr" style={{ margin: 0 }}>
                {interpolate(ui.buyMonthlyHint, {
                  total: formatUsd(lang, result.data.initialMonthlyBuyTotal),
                  pi: formatUsd(lang, result.data.monthlyPI),
                })}
              </p>
            </div>
          )}

          <h3>{ui.rentSectionTitle}</h3>

          <div className="pair">
            <label>
              {ui.monthlyRent}
              <input
                type="number"
                min={LIMITS.minMonthlyRent}
                max={LIMITS.maxMonthlyRent}
                step="any"
                value={form.monthlyRent}
                onChange={(e) => updateField('monthlyRent', e.target.value)}
              />
            </label>
            <label>
              {ui.rentGrowthPct}
              <input
                type="number"
                min={LIMITS.minRentGrowthPct}
                max={LIMITS.maxRentGrowthPct}
                step="0.1"
                value={form.rentGrowthPct}
                onChange={(e) => updateField('rentGrowthPct', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.rentersInsuranceMonthly}
              <input
                type="number"
                min={LIMITS.minRentersInsuranceMonthly}
                max={LIMITS.maxRentersInsuranceMonthly}
                step="any"
                value={form.rentersInsuranceMonthly}
                onChange={(e) => updateField('rentersInsuranceMonthly', e.target.value)}
              />
            </label>
            <label>
              {ui.investmentReturnPct}
              <input
                type="number"
                min={LIMITS.minInvestmentReturnPct}
                max={LIMITS.maxInvestmentReturnPct}
                step="0.1"
                value={form.investmentReturnPct}
                onChange={(e) => updateField('investmentReturnPct', e.target.value)}
              />
            </label>
          </div>

          {result.ok && (
            <p className="meta" dir="ltr" style={{ margin: 0 }}>
              {interpolate(ui.rentMonthlyHint, {
                total: formatUsd(lang, result.data.initialMonthlyRentTotal),
                diff: formatUsd(lang, Math.abs(result.data.initialMonthlyCashDiff)),
                cheaper:
                  Math.abs(result.data.initialMonthlyCashDiff) < 0.01
                    ? ui.cheaperEqual
                    : result.data.initialMonthlyCashDiff > 0
                      ? ui.cheaperRent
                      : ui.cheaperBuy,
              })}
            </p>
          )}
        </div>

        <div className="stack">
          <h2>{ui.resultsTitle}</h2>

          {!result.ok ? (
            <div className="panel" role="alert" style={{ borderColor: COLOR_BREAKEVEN }}>
              <p style={{ margin: 0, color: COLOR_BREAKEVEN, fontWeight: 600 }}>
                {ui[`err_${result.error}`] || ui.err_invalidNumber}
              </p>
            </div>
          ) : (
            <>
              <div className="pair">
                <div className="panel stat">
                  <span className="meta">{ui.statBreakEven}</span>
                  <strong
                    dir="ltr"
                    style={{
                      color: result.data.breakEvenYearExact !== null ? COLOR_NET : COLOR_RENT,
                    }}
                  >
                    {breakEvenText}
                  </strong>
                  <span className="meta">{breakEvenNote}</span>
                </div>

                <div className="panel stat">
                  <span className="meta">
                    {interpolate(ui.statNetAdvantage, {
                      years: formatInt(result.data.input.horizonYears),
                    })}
                  </span>
                  <strong
                    dir="ltr"
                    style={{
                      color:
                        result.data.horizonWinner === 'buy'
                          ? COLOR_NET
                          : result.data.horizonWinner === 'rent'
                            ? COLOR_RENT
                            : undefined,
                    }}
                  >
                    {formatSignedUsd(lang, result.data.netAdvantageAtHorizon, 0)}
                  </strong>
                  <span className="meta">
                    {winnerBadge} ·{' '}
                    <span dir="ltr">
                      {interpolate(ui.advantageNote, {
                        buy: formatCompactUsd(lang, result.data.buyerNetWorthAtHorizon),
                        rent: formatCompactUsd(lang, result.data.renterNetWorthAtHorizon),
                      })}
                    </span>
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="panel stat">
                  <span className="meta">{ui.statEqRent}</span>
                  <strong dir="ltr">
                    {result.data.equivalentRentBeatsFree
                      ? '$0'
                      : interpolate(ui.eqRentPerMonth, {
                          amount: formatUsd(lang, result.data.equivalentBreakEvenRent),
                        })}
                  </strong>
                  <span className="meta">
                    {result.data.equivalentRentBeatsFree
                      ? ui.eqRentBeatsFree
                      : interpolate(ui.eqRentNoteCurrent, {
                          delta: formatUsd(
                            lang,
                            Math.abs(
                              result.data.input.monthlyRent - result.data.equivalentBreakEvenRent,
                            ),
                          ),
                          direction:
                            result.data.input.monthlyRent >= result.data.equivalentBreakEvenRent
                              ? ui.eqRentAbove
                              : ui.eqRentBelow,
                        })}
                  </span>
                </div>

                <div className="panel stat">
                  <span className="meta">
                    {interpolate(ui.statFinalEquity, {
                      years: formatInt(result.data.input.horizonYears),
                    })}
                  </span>
                  <strong dir="ltr">{formatUsd(lang, result.data.finalBuyerNetProceeds, 0)}</strong>
                  <span className="meta" dir="ltr">
                    {interpolate(ui.finalEquityNote, {
                      value: formatCompactUsd(lang, result.data.finalHomeValue),
                      loan: formatCompactUsd(lang, result.data.finalLoanBalance),
                      fees: formatCompactUsd(lang, result.data.finalSellClosingCosts),
                    })}
                  </span>
                  {result.data.finalBuyerSidePortfolio > 0.5 && (
                    <span className="meta" dir="ltr">
                      {interpolate(ui.finalBuyerPortfolioNote, {
                        amount: formatUsd(lang, result.data.finalBuyerSidePortfolio, 0),
                      })}
                    </span>
                  )}
                </div>
              </div>

              <section className="panel stack" style={{ gap: '0.75rem' }}>
                <div
                  className="row"
                  style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}
                >
                  <h3 style={{ margin: 0 }}>{ui.chartTitle}</h3>
                  <div className="actions" role="group" aria-label={ui.chartTitle} style={{ gap: '0.35rem' }}>
                    <button
                      type="button"
                      className={chartMode === 'wealth' ? 'btn primary' : 'btn'}
                      aria-pressed={chartMode === 'wealth'}
                      style={{ padding: '0.28rem 0.65rem' }}
                      onClick={() => setChartMode('wealth')}
                    >
                      {ui.chartModeWealth}
                    </button>
                    <button
                      type="button"
                      className={chartMode === 'costs' ? 'btn primary' : 'btn'}
                      aria-pressed={chartMode === 'costs'}
                      style={{ padding: '0.28rem 0.65rem' }}
                      onClick={() => setChartMode('costs')}
                    >
                      {ui.chartModeCosts}
                    </button>
                  </div>
                </div>

                <CrossoverChart
                  lang={lang}
                  summary={result.data}
                  mode={chartMode}
                  inspectYear={safeInspectYear}
                  onInspectYear={setInspectYear}
                  ariaLabel={chartMode === 'wealth' ? ui.chartAriaWealth : ui.chartAriaCosts}
                  yearShortPrefix={ui.yearShortPrefix}
                  breakEvenLabel={
                    result.data.breakEvenYearExact !== null
                      ? `${ui.legendBreakEven} (${ui.yearShortPrefix}${formatYearDecimal(result.data.breakEvenYearExact)})`
                      : ''
                  }
                />

                <div className="row" style={{ flexWrap: 'wrap', gap: '0.85rem' }}>
                  {chartMode === 'wealth' ? (
                    <>
                      <span className="meta" style={{ color: COLOR_BUY, fontWeight: 600 }}>
                        ● {ui.legendBuyerWealth}
                      </span>
                      <span className="meta" style={{ color: COLOR_RENT, fontWeight: 600 }}>
                        ● {ui.legendRenterWealth}
                      </span>
                      {result.data.breakEvenYearExact !== null && (
                        <span className="meta" style={{ color: COLOR_BREAKEVEN, fontWeight: 600 }}>
                          ● {ui.legendBreakEven}
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="meta" style={{ color: COLOR_BUY, fontWeight: 600 }}>
                        ● {ui.legendBuyGross}
                      </span>
                      <span className="meta" style={{ color: COLOR_NET, fontWeight: 600 }}>
                        ┄ {ui.legendBuyNet}
                      </span>
                      <span className="meta" style={{ color: COLOR_RENT, fontWeight: 600 }}>
                        ● {ui.legendRentCost}
                      </span>
                    </>
                  )}
                </div>

                {activeInspectRow && (
                  <div className="stack" style={{ gap: '0.4rem' }}>
                    <label className="range" style={{ margin: 0 }}>
                      <span className="row" style={{ justifyContent: 'space-between' }}>
                        <span className="meta">{ui.inspectYearLabel}</span>
                        <strong>{interpolate(ui.inspectYearValue, { year: formatInt(safeInspectYear) })}</strong>
                      </span>
                      <input
                        type="range"
                        aria-label={ui.inspectYearLabel}
                        min={1}
                        max={result.data.input.horizonYears}
                        step={1}
                        value={safeInspectYear}
                        onChange={(e) => setInspectYear(Number(e.target.value))}
                      />
                    </label>
                    <div className="row" style={{ flexWrap: 'wrap', gap: '0.85rem' }} dir="ltr">
                      {chartMode === 'wealth' ? (
                        <>
                          <span className="meta">
                            {ui.inspectBuyerWealth}:{' '}
                            <strong>{formatUsd(lang, activeInspectRow.buyerNetWorth, 0)}</strong>
                          </span>
                          <span className="meta">
                            {ui.inspectRenterWealth}:{' '}
                            <strong>{formatUsd(lang, activeInspectRow.renterNetWorth, 0)}</strong>
                          </span>
                          <span className="meta">
                            {ui.inspectAdvantage}:{' '}
                            <strong
                              style={{
                                color: activeInspectRow.buyAdvantage >= 0 ? COLOR_NET : COLOR_RENT,
                              }}
                            >
                              {formatSignedUsd(lang, activeInspectRow.buyAdvantage, 0)}
                            </strong>
                          </span>
                          <span className="meta">
                            {ui.inspectHomeValue}:{' '}
                            <strong>{formatUsd(lang, activeInspectRow.homeValue, 0)}</strong>
                          </span>
                          <span className="meta">
                            {ui.inspectLoanBal}:{' '}
                            <strong>{formatUsd(lang, activeInspectRow.remainingLoanBalance, 0)}</strong>
                          </span>
                          <span className="meta">
                            {ui.inspectMonthlyRent}:{' '}
                            <strong>{formatUsd(lang, activeInspectRow.monthlyRentThisYear)}</strong>
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="meta">
                            {ui.inspectBuyGross}:{' '}
                            <strong>{formatUsd(lang, activeInspectRow.cumBuyGrossUnrecoverable, 0)}</strong>
                          </span>
                          <span className="meta">
                            {ui.inspectBuyNet}:{' '}
                            <strong>{formatUsd(lang, activeInspectRow.cumBuyNetUnrecoverable, 0)}</strong>
                          </span>
                          <span className="meta">
                            {ui.inspectRentTotal}:{' '}
                            <strong>{formatUsd(lang, activeInspectRow.cumRentUnrecoverable, 0)}</strong>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </section>

              <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <Copy text={summaryText} common={common}>
                  {ui.copySummary}
                </Copy>
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name={`rent-vs-buy-${result.data.input.horizonYears}yr.csv`}
                  type="text/csv"
                />
              </div>

              <p className="meta" style={{ margin: 0 }}>{ui.methodologyNote}</p>
              <p className="meta" style={{ margin: 0 }}>{ui.disclaimer}</p>
            </>
          )}
        </div>
      </div>

      {result.ok && (
        <>
          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <h2 style={{ margin: 0 }}>
              {interpolate(ui.unrecoverableTitle, {
                years: formatInt(result.data.input.horizonYears),
              })}
            </h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colCategory}</th>
                    <th>{ui.colBuy}</th>
                    <th>{ui.colRent}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{ui.rowMortgageInterest}</td>
                    <td dir="ltr">{formatUsd(lang, result.data.unrecoverable.mortgageInterest)}</td>
                    <td dir="ltr">—</td>
                  </tr>
                  <tr>
                    <td>{ui.rowPropertyTax}</td>
                    <td dir="ltr">{formatUsd(lang, result.data.unrecoverable.propertyTax)}</td>
                    <td dir="ltr">—</td>
                  </tr>
                  <tr>
                    <td>{ui.rowInsurance}</td>
                    <td dir="ltr">{formatUsd(lang, result.data.unrecoverable.homeInsurance)}</td>
                    <td dir="ltr">{formatUsd(lang, result.data.unrecoverable.rentersInsurance)}</td>
                  </tr>
                  <tr>
                    <td>{ui.rowMaintenance}</td>
                    <td dir="ltr">{formatUsd(lang, result.data.unrecoverable.maintenance)}</td>
                    <td dir="ltr">—</td>
                  </tr>
                  <tr>
                    <td>{ui.rowHoa}</td>
                    <td dir="ltr">{formatUsd(lang, result.data.unrecoverable.hoa)}</td>
                    <td dir="ltr">—</td>
                  </tr>
                  <tr>
                    <td>{ui.rowBuyClosing}</td>
                    <td dir="ltr">{formatUsd(lang, result.data.unrecoverable.buyClosingCosts)}</td>
                    <td dir="ltr">—</td>
                  </tr>
                  <tr>
                    <td>{ui.rowSellClosing}</td>
                    <td dir="ltr">{formatUsd(lang, result.data.unrecoverable.sellClosingCosts)}</td>
                    <td dir="ltr">—</td>
                  </tr>
                  <tr>
                    <td>{ui.rowRentPaid}</td>
                    <td dir="ltr">—</td>
                    <td dir="ltr">{formatUsd(lang, result.data.unrecoverable.rentPaid)}</td>
                  </tr>
                  <tr style={{ fontWeight: 700 }}>
                    <td>{ui.rowGrossTotal}</td>
                    <td dir="ltr">
                      {formatUsd(lang, result.data.unrecoverable.totalBuyGrossUnrecoverable)}
                    </td>
                    <td dir="ltr">
                      {formatUsd(lang, result.data.unrecoverable.totalRentUnrecoverable)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowAppreciationCredit}</td>
                    <td
                      dir="ltr"
                      style={{
                        color:
                          result.data.unrecoverable.homeAppreciationGain >= 0
                            ? COLOR_NET
                            : COLOR_BREAKEVEN,
                      }}
                    >
                      {formatSignedUsd(lang, -result.data.unrecoverable.homeAppreciationGain, 2)}
                    </td>
                    <td dir="ltr">—</td>
                  </tr>
                  <tr style={{ fontWeight: 700 }}>
                    <td>{ui.rowNetUnrecoverable}</td>
                    <td dir="ltr">
                      {formatUsd(lang, result.data.unrecoverable.totalBuyNetUnrecoverable)}
                    </td>
                    <td dir="ltr">
                      {formatUsd(lang, result.data.unrecoverable.totalRentUnrecoverable)}
                    </td>
                  </tr>
                  <tr>
                    <td>{ui.rowInvestmentEarnings}</td>
                    <td dir="ltr" style={{ color: COLOR_NET }}>
                      {formatUsd(lang, result.data.unrecoverable.buyerSideEarnings)}
                    </td>
                    <td dir="ltr" style={{ color: COLOR_RENT }}>
                      {formatUsd(lang, result.data.unrecoverable.rentOpportunityEarnings)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <div>
              <h2 style={{ margin: 0 }}>{ui.sensitivityTitle}</h2>
              <p className="meta" style={{ margin: '0.25rem 0 0' }}>
                {interpolate(ui.sensitivitySubtitle, {
                  years: formatInt(result.data.input.horizonYears),
                })}
              </p>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.sensitivityCorner}</th>
                    {result.data.sensitivity.appreciations.map((app) => (
                      <th key={app} dir="ltr">
                        {formatRate(lang, app)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.data.sensitivity.rates.map((rate, rIdx) => (
                    <tr key={rate}>
                      <th scope="row" dir="ltr">
                        {formatRate(lang, rate)}
                      </th>
                      {result.data.sensitivity.rows[rIdx]!.map((cell) => {
                        const bg =
                          cell.winner === 'buy'
                            ? 'rgba(5, 150, 105, 0.14)'
                            : cell.winner === 'rent'
                              ? 'rgba(217, 119, 6, 0.14)'
                              : undefined;
                        return (
                          <td
                            key={`${cell.mortgageRatePct}-${cell.homeAppreciationPct}`}
                            dir="ltr"
                            style={{
                              background: bg,
                              fontWeight: cell.isBaseline ? 700 : 500,
                              outline: cell.isBaseline ? `2px solid ${COLOR_BUY}` : undefined,
                              outlineOffset: cell.isBaseline ? '-2px' : undefined,
                            }}
                          >
                            <div>{formatSignedUsd(lang, cell.netAdvantage, 0)}</div>
                            {cell.isBaseline && (
                              <div className="meta" style={{ fontSize: '0.72rem' }}>
                                {ui.sensitivityBaselineTag}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel stack" style={{ gap: '0.75rem' }}>
            <h2 style={{ margin: 0 }}>{ui.scheduleTitle}</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colYear}</th>
                    <th>{ui.colHomeValue}</th>
                    <th>{ui.colRemainingLoan}</th>
                    <th>{ui.colSellCosts}</th>
                    <th>{ui.colBuyerNetProceeds}</th>
                    <th>{ui.colBuyerSidePortfolio}</th>
                    <th>{ui.colBuyerNetWorth}</th>
                    <th>{ui.colRenterNetWorth}</th>
                    <th>{ui.colBuyAdvantage}</th>
                    <th>{ui.colMonthlyRent}</th>
                    <th>{ui.colAnnualBuyOutflow}</th>
                    <th>{ui.colAnnualRentOutflow}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.yearlyRows.map((row) => {
                    const isBreakEvenRow =
                      result.data.breakEvenMonth !== null &&
                      Math.ceil(result.data.breakEvenMonth / 12) === row.year;
                    return (
                      <tr
                        key={row.year}
                        style={
                          isBreakEvenRow ? { background: 'rgba(5, 150, 105, 0.09)' } : undefined
                        }
                      >
                        <td dir="ltr">
                          {formatInt(row.year)}
                          {isBreakEvenRow && (
                            <>
                              {' '}
                              <span
                                className="meta"
                                style={{ color: COLOR_NET, fontWeight: 700 }}
                              >
                                ({ui.legendBreakEven})
                              </span>
                            </>
                          )}
                        </td>
                        <td dir="ltr">{formatUsd(lang, row.homeValue, 0)}</td>
                        <td dir="ltr">{formatUsd(lang, row.remainingLoanBalance, 0)}</td>
                        <td dir="ltr">{formatUsd(lang, row.sellClosingCosts, 0)}</td>
                        <td dir="ltr">{formatUsd(lang, row.buyerNetProceeds, 0)}</td>
                        <td dir="ltr">{formatUsd(lang, row.buyerSidePortfolio, 0)}</td>
                        <td dir="ltr" style={{ fontWeight: 600 }}>
                          {formatUsd(lang, row.buyerNetWorth, 0)}
                        </td>
                        <td dir="ltr" style={{ fontWeight: 600 }}>
                          {formatUsd(lang, row.renterNetWorth, 0)}
                        </td>
                        <td
                          dir="ltr"
                          style={{
                            fontWeight: 700,
                            color: row.buyAdvantage >= 0 ? COLOR_NET : COLOR_RENT,
                          }}
                        >
                          {formatSignedUsd(lang, row.buyAdvantage, 0)}
                        </td>
                        <td dir="ltr">{formatUsd(lang, row.monthlyRentThisYear)}</td>
                        <td dir="ltr">{formatUsd(lang, row.annualBuyOutflow, 0)}</td>
                        <td dir="ltr">{formatUsd(lang, row.annualRentOutflow, 0)}</td>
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
