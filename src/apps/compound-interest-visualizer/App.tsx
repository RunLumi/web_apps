import { useState, type PointerEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildGrowthCsv,
  buildStackedChartGeometry,
  COMPOUNDING_FREQUENCIES,
  CONTRIBUTION_FREQUENCIES,
  CONTRIBUTION_TIMINGS,
  CURRENCIES,
  CURRENCY_META,
  DEFAULT_INPUT,
  LIMITS,
  simulateCompoundGrowth,
  type CompoundChartPoint,
  type CompoundingFrequency,
  type CompoundInput,
  type ContributionFrequency,
  type ContributionTiming,
  type CurrencyCode,
  type MilestoneHit,
} from './compound';

type NumericField =
  | 'initialPrincipal'
  | 'regularContribution'
  | 'annualReturnPct'
  | 'horizonYears'
  | 'inflationPct'
  | 'annualStepUpPct'
  | 'annualTaxDragPct';

type FormState = Record<NumericField, string> & {
  currency: CurrencyCode;
  contributionFrequency: ContributionFrequency;
  contributionTiming: ContributionTiming;
  compoundingFrequency: CompoundingFrequency;
};

function toFormState(input: CompoundInput): FormState {
  return {
    currency: input.currency,
    initialPrincipal: String(input.initialPrincipal),
    regularContribution: String(input.regularContribution),
    contributionFrequency: input.contributionFrequency,
    contributionTiming: input.contributionTiming,
    annualReturnPct: String(input.annualReturnPct),
    compoundingFrequency: input.compoundingFrequency,
    horizonYears: String(input.horizonYears),
    inflationPct: String(input.inflationPct),
    annualStepUpPct: String(input.annualStepUpPct),
    annualTaxDragPct: String(input.annualTaxDragPct),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): CompoundInput {
  return {
    currency: form.currency,
    initialPrincipal: parseField(form.initialPrincipal),
    regularContribution: parseField(form.regularContribution),
    contributionFrequency: form.contributionFrequency,
    contributionTiming: form.contributionTiming,
    annualReturnPct: parseField(form.annualReturnPct),
    compoundingFrequency: form.compoundingFrequency,
    horizonYears: parseField(form.horizonYears),
    inflationPct: parseField(form.inflationPct),
    annualStepUpPct: parseField(form.annualStepUpPct),
    annualTaxDragPct: parseField(form.annualTaxDragPct),
  };
}

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

const COLOR_PRINCIPAL = '#475569';
const COLOR_CONTRIB = '#059669';
const COLOR_INTEREST = '#2563eb';
const COLOR_REAL = '#d97706';
const COLOR_HIGH = '#0d9488';
const COLOR_LOW = '#e11d48';

function StackedGrowthChart({
  points,
  crossoverYear,
  showComparison,
  inspectYear,
  onInspectYear,
  chartAriaLabel,
  yearShortPrefix,
  crossoverBadge,
  formatCompact,
}: {
  points: readonly CompoundChartPoint[];
  crossoverYear: number | null;
  showComparison: boolean;
  inspectYear: number;
  onInspectYear: (year: number) => void;
  chartAriaLabel: string;
  yearShortPrefix: string;
  crossoverBadge: string;
  formatCompact: (value: number) => string;
}) {
  const geo = buildStackedChartGeometry(points, showComparison);
  const maxYear = Math.max(1, points[points.length - 1]?.year ?? 1);
  const safeInspectYear = Math.min(Math.max(0, inspectYear), maxYear);
  const activeCoord = geo.coords[safeInspectYear] ?? geo.coords[geo.coords.length - 1];
  const crossoverCoord =
    crossoverYear !== null ? geo.coords.find((c) => c.year === crossoverYear) : undefined;

  const handlePointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * geo.width;
    const ratio = (svgX - geo.padLeft) / geo.plotW;
    const clamped = Math.min(Math.max(ratio, 0), 1);
    const nearest = Math.round(clamped * maxYear);
    onInspectYear(nearest);
  };

  return (
    <svg
      role="img"
      aria-label={chartAriaLabel}
      viewBox={`0 0 ${geo.width} ${geo.height}`}
      style={{ width: '100%', height: 'auto', display: 'block', direction: 'ltr', touchAction: 'pan-y' }}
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

      <path d={geo.principalPath} fill={COLOR_PRINCIPAL} fillOpacity="0.58" />
      <path d={geo.contributionsPath} fill={COLOR_CONTRIB} fillOpacity="0.48" />
      <path d={geo.interestPath} fill={COLOR_INTEREST} fillOpacity="0.45" />

      <path
        d={geo.totalLinePath}
        fill="none"
        stroke={COLOR_INTEREST}
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {showComparison && (
        <>
          <path
            d={geo.highLinePath}
            fill="none"
            stroke={COLOR_HIGH}
            strokeWidth="1.9"
            strokeDasharray="3 3"
            strokeLinejoin="round"
          />
          <path
            d={geo.lowLinePath}
            fill="none"
            stroke={COLOR_LOW}
            strokeWidth="1.9"
            strokeDasharray="3 3"
            strokeLinejoin="round"
          />
        </>
      )}

      <path
        d={geo.realLinePath}
        fill="none"
        stroke={COLOR_REAL}
        strokeWidth="2.2"
        strokeDasharray="6 4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {crossoverCoord && (
        <g>
          <line
            x1={crossoverCoord.x}
            y1={geo.padTop}
            x2={crossoverCoord.x}
            y2={geo.padTop + geo.plotH}
            stroke={COLOR_CONTRIB}
            strokeOpacity="0.65"
            strokeDasharray="4 4"
            strokeWidth="1.25"
          />
          <text
            x={Math.min(Math.max(crossoverCoord.x + 4, geo.padLeft + 4), geo.width - geo.padRight - 64)}
            y={geo.padTop + 12}
            fill={COLOR_CONTRIB}
            fontSize="10.5"
            fontWeight="700"
          >
            {crossoverBadge} ({yearShortPrefix}
            {crossoverYear})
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
            cy={activeCoord.yTotal}
            r="4.5"
            fill={COLOR_INTEREST}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <circle
            cx={activeCoord.x}
            cy={activeCoord.yReal}
            r="4"
            fill={COLOR_REAL}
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
  const [showComparison, setShowComparison] = useState<boolean>(false);
  const [inspectYear, setInspectYear] = useState<number>(DEFAULT_INPUT.horizonYears);

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_INPUT));
    setShowComparison(false);
    setInspectYear(DEFAULT_INPUT.horizonYears);
  };

  const sim = simulateCompoundGrowth(toInput(form));
  const meta = CURRENCY_META[form.currency];

  const formatMoney = (value: number, forceDecimals?: number): string => {
    const decimals = forceDecimals ?? meta.decimals;
    const formatted = formatNumber(lang, Math.abs(value), {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    const signed = value < -0.005 ? `−${formatted}` : formatted;
    return form.currency === 'VND' ? `${signed} ${meta.symbol}` : `${meta.symbol}${signed}`;
  };

  const formatCompact = (value: number): string => {
    const absVal = Math.abs(value);
    const num = formatNumber(lang, absVal, {
      notation: absVal >= 1000 ? 'compact' : 'standard',
      maximumFractionDigits: absVal >= 1000 ? 1 : 0,
    });
    const signed = value < -0.5 ? `−${num}` : num;
    return form.currency === 'VND' ? `${signed}${meta.symbol}` : `${meta.symbol}${signed}`;
  };

  const formatPct = (pct: number): string =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const formatPct2 = (pct: number): string =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatSignedPct = (pct: number): string => {
    const absText = formatPct(Math.abs(pct));
    if (Math.abs(pct) < 0.05) return absText;
    return pct > 0 ? `+${absText}` : `−${absText}`;
  };

  const formatOneDecimal = (val: number): string =>
    formatNumber(lang, val, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const formatInt = (val: number): string =>
    formatNumber(lang, val, { maximumFractionDigits: 0 });

  const currencyLabel = (code: CurrencyCode): string => {
    if (code === 'USD') return ui.currencyUSD;
    if (code === 'EUR') return ui.currencyEUR;
    if (code === 'GBP') return ui.currencyGBP;
    if (code === 'VND') return ui.currencyVND;
    return ui.currencyJPY;
  };

  const contribFreqLabel = (freq: ContributionFrequency): string => {
    if (freq === 'monthly') return ui.freqMonthly;
    if (freq === 'biweekly') return ui.freqBiweekly;
    if (freq === 'quarterly') return ui.freqQuarterly;
    return ui.freqAnnual;
  };

  const timingLabel = (timing: ContributionTiming): string =>
    timing === 'end' ? ui.timingEnd : ui.timingBeginning;

  const compFreqLabel = (freq: CompoundingFrequency): string => {
    if (freq === 'daily') return ui.compDaily;
    if (freq === 'monthly') return ui.compMonthly;
    if (freq === 'quarterly') return ui.compQuarterly;
    if (freq === 'semiannual') return ui.compSemiannual;
    return ui.compAnnual;
  };

  const milestoneStatus = (hit: MilestoneHit): string => {
    if (hit.alreadyReached) return ui.milestoneAlready;
    if (hit.reachedYear === null || hit.reachedMonth === null) return ui.milestoneUnreached;
    return interpolate(ui.milestoneReached, {
      year: formatOneDecimal(hit.reachedYear),
      month: formatInt(hit.reachedMonth),
    });
  };

  const csv = sim.ok
    ? buildGrowthCsv(
        sim.data.yearlySchedule,
        {
          year: ui.yearCol,
          startingBalance: ui.startingCol,
          annualContribution: ui.annualContribCol,
          annualInterest: ui.annualInterestCol,
          totalContributed: ui.totalContribCol,
          totalInterest: ui.totalInterestCol,
          endingBalance: ui.endingColShort,
          realBalance: ui.realColShort,
        },
        meta.decimals,
      )
    : '';

  const summaryText = sim.ok
    ? [
        ui.summaryTemplateTitle,
        `${ui.statFutureValue}: ${formatMoney(sim.data.endingBalance)}`,
        `${ui.statRealValue}: ${formatMoney(sim.data.realBalance)}`,
        `${ui.statTotalContributed}: ${formatMoney(sim.data.totalContributed)}`,
        `${ui.statTotalInterest}: ${formatMoney(sim.data.totalInterest)} (${formatPct(sim.data.interestSharePct)})`,
        `${ui.effectiveApyLabel}: ${formatPct2(sim.data.effectiveAnnualRatePct)}`,
        sim.data.crossoverYear !== null
          ? `${ui.crossoverLabel}: ${interpolate(ui.yearLabel, { year: formatInt(sim.data.crossoverYear) })}`
          : `${ui.crossoverLabel}: ${ui.crossoverNotReached}`,
        sim.data.delayComparison
          ? `${interpolate(ui.costOfWaitingTitle, { years: formatInt(sim.data.delayComparison.delayYears) })}: ${formatMoney(sim.data.delayComparison.costOfWaitingNominal)}`
          : '',
        ui.disclaimer,
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  const activePoint = sim.ok
    ? sim.data.chartPoints[Math.min(Math.max(0, inspectYear), sim.data.input.horizonYears)] ??
      sim.data.chartPoints[sim.data.chartPoints.length - 1]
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
                  if (Number.isInteger(parsed) && parsed >= LIMITS.minHorizonYears && parsed <= LIMITS.maxHorizonYears) {
                    setInspectYear((prev) => Math.min(prev, parsed));
                  }
                }}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.initialPrincipal}
              <input
                type="number"
                min={LIMITS.minPrincipal}
                max={LIMITS.maxPrincipal}
                step="any"
                value={form.initialPrincipal}
                onChange={(e) => updateField('initialPrincipal', e.target.value)}
              />
            </label>
            <label>
              {ui.regularContribution}
              <input
                type="number"
                min={LIMITS.minContribution}
                max={LIMITS.maxContribution}
                step="any"
                value={form.regularContribution}
                onChange={(e) => updateField('regularContribution', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.contributionFrequency}
              <select
                value={form.contributionFrequency}
                onChange={(e) =>
                  updateField('contributionFrequency', e.target.value as ContributionFrequency)
                }
              >
                {CONTRIBUTION_FREQUENCIES.map((freq) => (
                  <option key={freq} value={freq}>
                    {contribFreqLabel(freq)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {ui.contributionTiming}
              <select
                value={form.contributionTiming}
                onChange={(e) =>
                  updateField('contributionTiming', e.target.value as ContributionTiming)
                }
              >
                {CONTRIBUTION_TIMINGS.map((timing) => (
                  <option key={timing} value={timing}>
                    {timingLabel(timing)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.annualReturnPct}
              <input
                type="number"
                min={LIMITS.minAnnualReturnPct}
                max={LIMITS.maxAnnualReturnPct}
                step="any"
                value={form.annualReturnPct}
                onChange={(e) => updateField('annualReturnPct', e.target.value)}
              />
            </label>
            <label>
              {ui.compoundingFrequency}
              <select
                value={form.compoundingFrequency}
                onChange={(e) =>
                  updateField('compoundingFrequency', e.target.value as CompoundingFrequency)
                }
              >
                {COMPOUNDING_FREQUENCIES.map((freq) => (
                  <option key={freq} value={freq}>
                    {compFreqLabel(freq)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="panel stack">
            <span className="meta">
              <strong>{ui.advancedToggle}</strong>
            </span>
            <div className="pair">
              <label>
                {ui.inflationPct}
                <input
                  type="number"
                  min={LIMITS.minInflationPct}
                  max={LIMITS.maxInflationPct}
                  step="any"
                  value={form.inflationPct}
                  onChange={(e) => updateField('inflationPct', e.target.value)}
                />
              </label>
              <label>
                {ui.annualStepUpPct}
                <input
                  type="number"
                  min={LIMITS.minStepUpPct}
                  max={LIMITS.maxStepUpPct}
                  step="any"
                  value={form.annualStepUpPct}
                  onChange={(e) => updateField('annualStepUpPct', e.target.value)}
                />
              </label>
            </div>
            <label>
              {ui.annualTaxDragPct}
              <input
                type="number"
                min={LIMITS.minTaxDragPct}
                max={LIMITS.maxTaxDragPct}
                step="any"
                value={form.annualTaxDragPct}
                onChange={(e) => updateField('annualTaxDragPct', e.target.value)}
              />
            </label>
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={reset}>
              {ui.resetDefaults}
            </button>
          </div>
        </div>

        <div className="panel stack">
          <h2>{ui.summaryTitle}</h2>
          {sim.ok ? (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <span>{ui.statFutureValue}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(sim.data.endingBalance)}
                  </span>
                  <span className="meta" dir="ltr">
                    {interpolate(ui.realRateNote, {
                      apy: formatPct2(sim.data.effectiveAnnualRatePct),
                      real: formatPct2(sim.data.realEffectiveAnnualRatePct),
                    })}
                  </span>
                </div>
                <div className="stack">
                  <span>{ui.statTotalInterest}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(sim.data.totalInterest)}
                  </span>
                  <span className="meta">
                    {interpolate(ui.interestShareNote, {
                      pct: formatPct(sim.data.interestSharePct),
                    })}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stack">
                  <span>{ui.statRealValue}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(sim.data.realBalance)}
                  </span>
                </div>
                <div className="stack">
                  <span>{ui.statTotalContributed}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(sim.data.totalContributed)}
                  </span>
                </div>
              </div>

              <div className="stack">
                <div className="row">
                  <span>{ui.netReturnLabel}</span>
                  <strong dir="ltr">{formatPct2(sim.data.netAnnualReturnPct)}</strong>
                </div>
                <div className="row">
                  <span>{ui.effectiveApyLabel}</span>
                  <strong dir="ltr">{formatPct2(sim.data.effectiveAnnualRatePct)}</strong>
                </div>
                <div className="row">
                  <span>{ui.year1ContribLabel}</span>
                  <strong dir="ltr">{formatMoney(sim.data.annualizedContributionYear1)}</strong>
                </div>
                {sim.data.input.annualStepUpPct > 0 && (
                  <div className="row">
                    <span>{ui.finalYearContribLabel}</span>
                    <strong dir="ltr">{formatMoney(sim.data.annualizedContributionFinalYear)}</strong>
                  </div>
                )}
              </div>

              {sim.data.delayComparison && (
                <div className="panel stack">
                  <strong>
                    {interpolate(ui.costOfWaitingTitle, {
                      years: formatInt(sim.data.delayComparison.delayYears),
                    })}
                  </strong>
                  <p className="meta">
                    {interpolate(ui.costOfWaitingDesc, {
                      delayedYears: formatInt(sim.data.delayComparison.delayedHorizonYears),
                      fullYears: formatInt(sim.data.input.horizonYears),
                      fullValue: formatMoney(sim.data.endingBalance),
                      delayedValue: formatMoney(sim.data.delayComparison.delayedEndingBalance),
                    })}
                  </p>
                  <div className="row">
                    <span>{ui.costOfWaitingNominalLabel}</span>
                    <strong dir="ltr" style={{ color: COLOR_LOW }}>
                      {formatMoney(sim.data.delayComparison.costOfWaitingNominal)}
                    </strong>
                  </div>
                  <div className="row">
                    <span>{ui.costOfWaitingRealLabel}</span>
                    <strong dir="ltr">{formatMoney(sim.data.delayComparison.costOfWaitingReal)}</strong>
                  </div>
                </div>
              )}

              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="compound-interest-growth.csv"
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
              <button
                type="button"
                className={showComparison ? 'btn primary' : 'btn'}
                aria-pressed={showComparison}
                onClick={() => setShowComparison((prev) => !prev)}
              >
                {ui.toggleComparison}
              </button>
            </div>

            <div className="actions" style={{ gap: '1rem' }}>
              <span className="row" style={{ gap: '0.4rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '3px',
                    background: COLOR_PRINCIPAL,
                    opacity: 0.72,
                    display: 'inline-block',
                  }}
                />
                {ui.legendPrincipal}
              </span>
              <span className="row" style={{ gap: '0.4rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '3px',
                    background: COLOR_CONTRIB,
                    opacity: 0.65,
                    display: 'inline-block',
                  }}
                />
                {ui.legendContributions}
              </span>
              <span className="row" style={{ gap: '0.4rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '3px',
                    background: COLOR_INTEREST,
                    opacity: 0.65,
                    display: 'inline-block',
                  }}
                />
                {ui.legendInterest}
              </span>
              <span className="row" style={{ gap: '0.4rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '14px',
                    height: '0',
                    borderTop: `3px dashed ${COLOR_REAL}`,
                    display: 'inline-block',
                  }}
                />
                {ui.legendReal}
              </span>
              {showComparison && (
                <>
                  <span className="row" style={{ gap: '0.4rem' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: '14px',
                        height: '0',
                        borderTop: `2.5px dotted ${COLOR_HIGH}`,
                        display: 'inline-block',
                      }}
                    />
                    {ui.legendHigh}
                  </span>
                  <span className="row" style={{ gap: '0.4rem' }}>
                    <span
                      aria-hidden="true"
                      style={{
                        width: '14px',
                        height: '0',
                        borderTop: `2.5px dotted ${COLOR_LOW}`,
                        display: 'inline-block',
                      }}
                    />
                    {ui.legendLow}
                  </span>
                </>
              )}
            </div>

            <StackedGrowthChart
              points={sim.data.chartPoints}
              crossoverYear={sim.data.crossoverYear}
              showComparison={showComparison}
              inspectYear={inspectYear}
              onInspectYear={setInspectYear}
              chartAriaLabel={ui.chartAriaLabel}
              yearShortPrefix={ui.yearShortPrefix}
              crossoverBadge={ui.crossoverBadge}
              formatCompact={formatCompact}
            />

            {activePoint && (
              <div className="stack">
                <label className="range">
                  <span className="row">
                    <span>{ui.inspectYearLabel}</span>
                    <strong>
                      {interpolate(ui.yearLabel, { year: formatInt(activePoint.year) })}
                    </strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.inspectYearLabel}
                    min={0}
                    max={sim.data.input.horizonYears}
                    step={1}
                    value={Math.min(Math.max(0, inspectYear), sim.data.input.horizonYears)}
                    onChange={(e) => setInspectYear(Number(e.target.value))}
                  />
                </label>

                <div
                  className="actions"
                  style={{ gap: '0.75rem', justifyContent: 'space-between' }}
                >
                  <span className="meta">
                    {ui.inspectNominal}:{' '}
                    <strong dir="ltr">{formatMoney(activePoint.endingBalance)}</strong>
                  </span>
                  <span className="meta">
                    {ui.inspectReal}:{' '}
                    <strong dir="ltr">{formatMoney(activePoint.realBalance)}</strong>
                  </span>
                  <span className="meta">
                    {ui.inspectPrincipal}:{' '}
                    <strong dir="ltr">{formatMoney(activePoint.principalLayer)}</strong>
                  </span>
                  <span className="meta">
                    {ui.inspectContrib}:{' '}
                    <strong dir="ltr">{formatMoney(activePoint.contributionsLayer)}</strong>
                  </span>
                  <span className="meta">
                    {ui.inspectInterest}:{' '}
                    <strong dir="ltr">{formatMoney(activePoint.interestLayer)}</strong>
                  </span>
                </div>
              </div>
            )}
          </section>

          <div className="split">
            <section className="panel stack">
              <h3>{ui.milestonesTitle}</h3>
              <div className="row">
                <span>
                  <strong>{ui.crossoverLabel}</strong>
                </span>
                <span className="meta" dir="ltr">
                  {sim.data.input.regularContribution <= 0
                    ? ui.crossoverNoContrib
                    : sim.data.crossoverYear !== null
                      ? interpolate(ui.crossoverDesc, {
                          year: formatInt(sim.data.crossoverYear),
                        })
                      : ui.crossoverNotReached}
                </span>
              </div>
              <div className="table-scroll">
                <table>
                  <tbody>
                    {sim.data.milestones.map((hit) => (
                      <tr key={hit.amount}>
                        <td dir="ltr">
                          <strong>{formatCompact(hit.amount)}</strong>
                        </td>
                        <td>{milestoneStatus(hit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel stack">
              <h3>{ui.ruleOf72Title}</h3>
              <div className="row">
                <span>{ui.rule72EstimateLabel}</span>
                <strong dir="ltr">
                  {sim.data.ruleOf72.rule72NominalYears !== null
                    ? interpolate(ui.rule72YearsUnit, {
                        years: formatOneDecimal(sim.data.ruleOf72.rule72NominalYears),
                      })
                    : ui.rule72NoDouble}
                </strong>
              </div>
              <div className="row">
                <span>{ui.rule72ExactLabel}</span>
                <strong dir="ltr">
                  {sim.data.ruleOf72.exactNominalDoublingYears !== null
                    ? interpolate(ui.rule72YearsUnit, {
                        years: formatOneDecimal(sim.data.ruleOf72.exactNominalDoublingYears),
                      })
                    : ui.rule72NoDouble}
                </strong>
              </div>
              <div className="row">
                <span>{ui.rule72RealLabel}</span>
                <strong dir="ltr">
                  {sim.data.ruleOf72.exactRealDoublingYears !== null
                    ? interpolate(ui.rule72YearsUnit, {
                        years: formatOneDecimal(sim.data.ruleOf72.exactRealDoublingYears),
                      })
                    : ui.rule72NoDouble}
                </strong>
              </div>
            </section>
          </div>

          <section className="panel stack">
            <h3>{ui.comparisonTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.scenarioCol}</th>
                    <th>{ui.netRateCol}</th>
                    <th>{ui.apyCol}</th>
                    <th>{ui.endingCol}</th>
                    <th>{ui.realCol}</th>
                    <th>{ui.interestCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {[sim.data.scenarios.low, sim.data.scenarios.baseline, sim.data.scenarios.high].map(
                    (sc) => {
                      const label =
                        sc.id === 'low'
                          ? interpolate(ui.scenarioLow, {
                              rate: formatSignedPct(sc.annualReturnPct - sim.data.input.annualReturnPct),
                            })
                          : sc.id === 'high'
                            ? interpolate(ui.scenarioHigh, {
                                rate: formatSignedPct(sc.annualReturnPct - sim.data.input.annualReturnPct),
                              })
                            : interpolate(ui.scenarioBaseline, {
                                rate: formatPct(sc.annualReturnPct),
                              });
                      return (
                        <tr
                          key={sc.id}
                          style={
                            sc.id === 'baseline'
                              ? { fontWeight: 600, background: 'rgba(37, 99, 235, 0.08)' }
                              : undefined
                          }
                        >
                          <td>{label}</td>
                          <td dir="ltr">{formatPct2(sc.netAnnualReturnPct)}</td>
                          <td dir="ltr">{formatPct2(sc.effectiveAnnualRatePct)}</td>
                          <td dir="ltr">{formatMoney(sc.endingBalance)}</td>
                          <td dir="ltr">{formatMoney(sc.realBalance)}</td>
                          <td dir="ltr">{formatMoney(sc.totalInterest)}</td>
                        </tr>
                      );
                    },
                  )}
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
                    <th>{ui.yearCol}</th>
                    <th>{ui.startingCol}</th>
                    <th>{ui.annualContribCol}</th>
                    <th>{ui.annualInterestCol}</th>
                    <th>{ui.totalContribCol}</th>
                    <th>{ui.totalInterestCol}</th>
                    <th>{ui.endingColShort}</th>
                    <th>{ui.realColShort}</th>
                  </tr>
                </thead>
                <tbody>
                  {sim.data.yearlySchedule.map((row) => {
                    const isFirstCrossover = row.year === sim.data.crossoverYear;
                    return (
                      <tr
                        key={row.year}
                        style={
                          isFirstCrossover
                            ? { background: 'rgba(5, 150, 105, 0.09)', fontWeight: 600 }
                            : undefined
                        }
                      >
                        <td dir="ltr">
                          {formatInt(row.year)}
                          {isFirstCrossover && (
                            <>
                              {' '}
                              <span
                                className="meta"
                                style={{ color: COLOR_CONTRIB, fontWeight: 700 }}
                              >
                                ({ui.crossoverBadge})
                              </span>
                            </>
                          )}
                        </td>
                        <td dir="ltr">{formatMoney(row.startingBalance)}</td>
                        <td dir="ltr">{formatMoney(row.annualContribution)}</td>
                        <td dir="ltr">{formatMoney(row.annualInterest)}</td>
                        <td dir="ltr">{formatMoney(row.totalContributed)}</td>
                        <td dir="ltr">{formatMoney(row.totalInterest)}</td>
                        <td dir="ltr">{formatMoney(row.endingBalance)}</td>
                        <td dir="ltr">{formatMoney(row.realBalance)}</td>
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
