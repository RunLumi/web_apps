import { useMemo, useState, type PointerEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale } from '../../lib/i18n/locales';
import type { AppProps } from '../../lib/model';
import {
  buildAmortizationChartGeometry,
  buildAmortizationCsv,
  buildDonutGeometry,
  calculateMortgage,
  convertDownPayment,
  DEFAULT_INPUT,
  LIMITS,
  TERM_PRESETS,
  type DonutSegmentInput,
  type DownPaymentMode,
  type MonthlyAmortizationRow,
  type MortgageInput,
  type ScheduleViewMode,
} from './mortgage';

type NumericField =
  | 'homePrice'
  | 'downPaymentValue'
  | 'annualRatePct'
  | 'termYears'
  | 'startYear'
  | 'annualPropertyTax'
  | 'annualInsurance'
  | 'monthlyHoa'
  | 'pmiRatePct'
  | 'extraMonthlyPrincipal';

type FormState = Record<NumericField, string> & {
  downPaymentMode: DownPaymentMode;
  startMonth: number;
};

const COLOR_PI = '#2563eb';
const COLOR_TAX = '#0d9488';
const COLOR_INS = '#d97706';
const COLOR_PMI = '#e11d48';
const COLOR_HOA = '#7c3aed';
const COLOR_PRINCIPAL = '#059669';
const COLOR_INTEREST = '#d97706';
const COLOR_BASELINE = '#64748b';

function toFormState(input: MortgageInput): FormState {
  return {
    homePrice: String(input.homePrice),
    downPaymentMode: input.downPaymentMode,
    downPaymentValue: String(input.downPaymentValue),
    annualRatePct: String(input.annualRatePct),
    termYears: String(input.termYears),
    startYear: String(input.startYear),
    startMonth: input.startMonth,
    annualPropertyTax: String(input.annualPropertyTax),
    annualInsurance: String(input.annualInsurance),
    monthlyHoa: String(input.monthlyHoa),
    pmiRatePct: String(input.pmiRatePct),
    extraMonthlyPrincipal: String(input.extraMonthlyPrincipal),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInput(form: FormState): MortgageInput {
  return {
    homePrice: parseField(form.homePrice),
    downPaymentMode: form.downPaymentMode,
    downPaymentValue: parseField(form.downPaymentValue),
    annualRatePct: parseField(form.annualRatePct),
    termYears: parseField(form.termYears),
    startYear: parseField(form.startYear),
    startMonth: form.startMonth,
    annualPropertyTax: form.annualPropertyTax.trim() === '' ? 0 : Number(form.annualPropertyTax),
    annualInsurance: form.annualInsurance.trim() === '' ? 0 : Number(form.annualInsurance),
    monthlyHoa: form.monthlyHoa.trim() === '' ? 0 : Number(form.monthlyHoa),
    pmiRatePct: form.pmiRatePct.trim() === '' ? 0 : Number(form.pmiRatePct),
    extraMonthlyPrincipal:
      form.extraMonthlyPrincipal.trim() === '' ? 0 : Number(form.extraMonthlyPrincipal),
  };
}

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

function formatMonthYear(lang: AppProps['lang'], year: number, month: number): string {
  const safeMonth = Math.min(Math.max(1, month), 12);
  const date = new Date(Date.UTC(year, safeMonth - 1, 1));
  try {
    return new Intl.DateTimeFormat(getLocale(lang).code, {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  } catch {
    return `${year}-${String(safeMonth).padStart(2, '0')}`;
  }
}

function getMonthNames(lang: AppProps['lang']): string[] {
  const names: string[] = [];
  for (let m = 1; m <= 12; m++) {
    const date = new Date(Date.UTC(2026, m - 1, 1));
    try {
      names.push(
        new Intl.DateTimeFormat(getLocale(lang).code, {
          month: 'long',
          timeZone: 'UTC',
        }).format(date),
      );
    } catch {
      names.push(String(m));
    }
  }
  return names;
}

function formatUsd(lang: AppProps['lang'], value: number): string {
  const formatted = formatNumber(lang, Math.abs(value), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < -0.005 ? `−$${formatted}` : `$${formatted}`;
}

function formatCompactUsd(lang: AppProps['lang'], value: number): string {
  const absVal = Math.abs(value);
  const num = formatNumber(lang, absVal, {
    notation: absVal >= 1000 ? 'compact' : 'standard',
    maximumFractionDigits: absVal >= 1000 ? 1 : 0,
  });
  return value < -0.5 ? `−$${num}` : `$${num}`;
}

function formatPct2(lang: AppProps['lang'], pct: number): string {
  return formatNumber(lang, pct / 100, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function PitiDonutChart({
  segments,
  totalLabel,
  centerSublabel,
  ariaLabel,
}: {
  segments: readonly DonutSegmentInput[];
  totalLabel: string;
  centerSublabel: string;
  ariaLabel: string;
}) {
  const geo = buildDonutGeometry(segments, 188, 26);

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${geo.size} ${geo.size}`}
      style={{
        width: '100%',
        maxWidth: '196px',
        height: 'auto',
        display: 'block',
        margin: '0 auto',
        direction: 'ltr',
      }}
    >
      <circle
        cx={geo.cx}
        cy={geo.cy}
        r={geo.radius}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.1"
        strokeWidth={geo.strokeWidth}
      />
      <g transform={`rotate(-90 ${geo.cx} ${geo.cy})`}>
        {geo.segments.map((seg) => (
          <circle
            key={seg.key}
            cx={geo.cx}
            cy={geo.cy}
            r={geo.radius}
            fill="none"
            stroke={seg.color}
            strokeWidth={geo.strokeWidth}
            strokeDasharray={seg.dashArray}
            strokeDashoffset={seg.dashOffset}
          />
        ))}
      </g>
      <text
        x={geo.cx}
        y={geo.cy - 2}
        textAnchor="middle"
        fill="currentColor"
        fontSize="18"
        fontWeight="700"
      >
        {totalLabel}
      </text>
      <text
        x={geo.cx}
        y={geo.cy + 16}
        textAnchor="middle"
        fill="currentColor"
        fillOpacity="0.68"
        fontSize="11"
      >
        {centerSublabel}
      </text>
    </svg>
  );
}

function AmortizationAreaChart({
  lang,
  activeRows,
  baselineRows,
  loanAmount,
  pmiDropOffMonth,
  hasExtraPrincipal,
  inspectMonth,
  onInspectMonth,
  chartAriaLabel,
  yearShortPrefix,
  pmiDropLabel,
}: {
  lang: AppProps['lang'];
  activeRows: readonly MonthlyAmortizationRow[];
  baselineRows: readonly MonthlyAmortizationRow[];
  loanAmount: number;
  pmiDropOffMonth: number | null;
  hasExtraPrincipal: boolean;
  inspectMonth: number;
  onInspectMonth: (month: number) => void;
  chartAriaLabel: string;
  yearShortPrefix: string;
  pmiDropLabel: string;
}) {
  const geo = buildAmortizationChartGeometry(
    activeRows,
    baselineRows,
    loanAmount,
    pmiDropOffMonth,
    hasExtraPrincipal,
  );
  const maxActiveMonth = Math.max(1, activeRows.length);
  const safeMonth = Math.min(Math.max(1, inspectMonth), maxActiveMonth);
  const activeRow = activeRows[safeMonth - 1];

  const xForMonth = (m: number): number => geo.padLeft + (m / geo.totalMonths) * geo.plotW;
  const yForValue = (val: number): number =>
    geo.padTop + (1 - Math.min(val, geo.maxVal) / geo.maxVal) * geo.plotH;

  const handlePointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || activeRows.length === 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * geo.width;
    const ratio = (svgX - geo.padLeft) / geo.plotW;
    const clamped = Math.min(Math.max(ratio, 0), 1);
    const target = Math.round(clamped * geo.totalMonths);
    onInspectMonth(Math.min(Math.max(1, target), maxActiveMonth));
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
              {formatCompactUsd(lang, tick)}
            </text>
          </g>
        );
      })}

      <path d={geo.interestAreaPath} fill={COLOR_INTEREST} fillOpacity="0.14" />
      <path d={geo.principalAreaPath} fill={COLOR_PRINCIPAL} fillOpacity="0.14" />
      <path d={geo.balanceAreaPath} fill={COLOR_PI} fillOpacity="0.14" />

      {geo.baselineBalancePath && (
        <path
          d={geo.baselineBalancePath}
          fill="none"
          stroke={COLOR_BASELINE}
          strokeWidth="1.8"
          strokeDasharray="6 4"
          strokeLinejoin="round"
        />
      )}

      <path
        d={geo.interestPath}
        fill="none"
        stroke={COLOR_INTEREST}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d={geo.principalPath}
        fill="none"
        stroke={COLOR_PRINCIPAL}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d={geo.balancePath}
        fill="none"
        stroke={COLOR_PI}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      {geo.pmiDropOffX !== null && (
        <g>
          <line
            x1={geo.pmiDropOffX}
            y1={geo.padTop}
            x2={geo.pmiDropOffX}
            y2={geo.padTop + geo.plotH}
            stroke={COLOR_PMI}
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />
          <text
            x={Math.min(geo.pmiDropOffX + 5, geo.width - geo.padRight - 54)}
            y={geo.padTop + 12}
            fill={COLOR_PMI}
            fontSize="10.5"
            fontWeight="700"
          >
            {pmiDropLabel}
          </text>
        </g>
      )}

      {activeRow && (
        <g>
          <line
            x1={xForMonth(safeMonth)}
            y1={geo.padTop}
            x2={xForMonth(safeMonth)}
            y2={geo.padTop + geo.plotH}
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <circle
            cx={xForMonth(safeMonth)}
            cy={yForValue(activeRow.endingBalance)}
            r="4.5"
            fill={COLOR_PI}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <circle
            cx={xForMonth(safeMonth)}
            cy={yForValue(activeRow.cumulativePrincipal)}
            r="4"
            fill={COLOR_PRINCIPAL}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <circle
            cx={xForMonth(safeMonth)}
            cy={yForValue(activeRow.cumulativeInterest)}
            r="4"
            fill={COLOR_INTEREST}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </g>
      )}

      {geo.xTicks.map((tick) => (
        <g key={tick.month}>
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
            {tick.labelYear}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));
  const [scheduleView, setScheduleView] = useState<ScheduleViewMode>('yearly');
  const [monthYearFilter, setMonthYearFilter] = useState<string>('all');
  const [inspectMonth, setInspectMonth] = useState<number>(12);

  const monthNames = useMemo(() => getMonthNames(lang), [lang]);

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const switchDownPaymentMode = (nextMode: DownPaymentMode) => {
    setForm((prev) => {
      if (prev.downPaymentMode === nextMode) return prev;
      const homePrice = parseField(prev.homePrice);
      const val = parseField(prev.downPaymentValue);
      const converted = convertDownPayment(homePrice, val, prev.downPaymentMode, nextMode);
      return {
        ...prev,
        downPaymentMode: nextMode,
        downPaymentValue: Number.isFinite(converted) ? String(converted) : prev.downPaymentValue,
      };
    });
  };

  const reset = () => {
    setForm(toFormState(DEFAULT_INPUT));
    setScheduleView('yearly');
    setMonthYearFilter('all');
    setInspectMonth(12);
  };

  const sim = calculateMortgage(toInput(form));

  const formatInt = (val: number): string =>
    formatNumber(lang, val, { maximumFractionDigits: 0 });

  const csv = sim.ok
    ? buildAmortizationCsv(
        scheduleView,
        sim.data.active.monthlySchedule,
        sim.data.active.yearlySchedule,
        {
          period: scheduleView === 'yearly' ? ui.colPeriod : ui.colMonth,
          date: ui.colDate,
          beginningBalance: ui.colBeginningBalance,
          principal: ui.colPrincipal,
          extraPrincipal: ui.colExtraPrincipal,
          interest: ui.colInterest,
          propertyTax: ui.colPropertyTax,
          insurance: ui.colInsurance,
          pmi: ui.colPmi,
          hoa: ui.colHoa,
          totalPayment: ui.colTotalPayment,
          endingBalance: ui.colEndingBalance,
          cumulativeInterest: ui.colCumulativeInterest,
          ltvPct: ui.colLtvPct,
        },
      )
    : '';

  const pmiStatusLabel = sim.ok
    ? sim.data.active.pmiAppliesInitially
      ? sim.data.active.pmiDropOffMonth !== null &&
        sim.data.active.pmiDropOffYear !== null &&
        sim.data.active.pmiDropOffCalendarMonth !== null
        ? interpolate(ui.pmiDropOffValue, {
            month: formatInt(sim.data.active.pmiDropOffMonth),
            date: formatMonthYear(
              lang,
              sim.data.active.pmiDropOffYear,
              sim.data.active.pmiDropOffCalendarMonth,
            ),
          })
        : ui.pmiNeverDrops
      : sim.data.initialLtvPct <= 80 + 1e-6
        ? ui.pmiNoneLtv
        : ui.pmiNoneRate
    : '';

  const payoffDateLabel = sim.ok
    ? formatMonthYear(lang, sim.data.active.payoffYear, sim.data.active.payoffMonth)
    : '';

  const baselinePayoffDateLabel = sim.ok
    ? formatMonthYear(lang, sim.data.baseline.payoffYear, sim.data.baseline.payoffMonth)
    : '';

  const summaryText = sim.ok
    ? [
        ui.summaryTemplateTitle,
        `${ui.homePrice}: ${formatUsd(lang, sim.data.homePrice)} | ${ui.downPaymentLabel}: ${formatUsd(lang, sim.data.downPaymentAmount)} (${formatPct2(lang, sim.data.downPaymentPct)})`,
        `${ui.statLoanAmount}: ${formatUsd(lang, sim.data.loanAmount)} (${interpolate(ui.statInitialLtvNote, { ltv: formatPct2(lang, sim.data.initialLtvPct) })})`,
        `${ui.statTotalMonthly}: ${formatUsd(lang, sim.data.initialBreakdown.total)}`,
        `  - ${ui.breakdownPI}: ${formatUsd(lang, sim.data.initialBreakdown.principalAndInterest)}`,
        `  - ${ui.breakdownTax}: ${formatUsd(lang, sim.data.initialBreakdown.propertyTax)}`,
        `  - ${ui.breakdownInsurance}: ${formatUsd(lang, sim.data.initialBreakdown.insurance)}`,
        sim.data.initialBreakdown.pmi > 0
          ? `  - ${ui.breakdownPmi}: ${formatUsd(lang, sim.data.initialBreakdown.pmi)}`
          : '',
        sim.data.initialBreakdown.hoa > 0
          ? `  - ${ui.breakdownHoa}: ${formatUsd(lang, sim.data.initialBreakdown.hoa)}`
          : '',
        `${ui.statTotalInterest}: ${formatUsd(lang, sim.data.active.totalInterest)}`,
        `${ui.statPayoffDate}: ${payoffDateLabel} (${interpolate(ui.statPayoffMonthsNote, { months: formatInt(sim.data.active.actualMonths) })})`,
        `${ui.statPmiDropOff}: ${pmiStatusLabel}`,
        sim.data.monthsSaved > 0
          ? `${ui.savingsInterestSaved}: ${formatUsd(lang, sim.data.interestSaved)} | ${ui.savingsMonthsSaved}: ${interpolate(ui.savingsMonthsValue, { months: formatInt(sim.data.monthsSaved), years: formatInt(Math.floor(sim.data.monthsSaved / 12)), rem: formatInt(sim.data.monthsSaved % 12) })}`
          : '',
        ui.disclaimer,
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  const breakdownItems = sim.ok
    ? [
        {
          key: 'pi',
          label: ui.breakdownPI,
          value: sim.data.initialBreakdown.principalAndInterest,
          color: COLOR_PI,
        },
        {
          key: 'tax',
          label: ui.breakdownTax,
          value: sim.data.initialBreakdown.propertyTax,
          color: COLOR_TAX,
        },
        {
          key: 'ins',
          label: ui.breakdownInsurance,
          value: sim.data.initialBreakdown.insurance,
          color: COLOR_INS,
        },
        {
          key: 'pmi',
          label: ui.breakdownPmi,
          value: sim.data.initialBreakdown.pmi,
          color: COLOR_PMI,
        },
        {
          key: 'hoa',
          label: ui.breakdownHoa,
          value: sim.data.initialBreakdown.hoa,
          color: COLOR_HOA,
        },
      ]
    : [];

  const visibleMonthlyRows = sim.ok
    ? monthYearFilter === 'all'
      ? sim.data.active.monthlySchedule
      : sim.data.active.monthlySchedule.filter((r) => String(r.loanYear) === monthYearFilter)
    : [];

  const safeInspectMonth = sim.ok
    ? Math.min(Math.max(1, inspectMonth), sim.data.active.monthlySchedule.length)
    : 1;
  const activeInspectRow = sim.ok ? sim.data.active.monthlySchedule[safeInspectMonth - 1] : null;

  const hasExtraPrincipal = sim.ok && sim.data.input.extraMonthlyPrincipal > 0;
  const parsedTerm = Number(form.termYears);

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <h2>{ui.inputsTitle}</h2>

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

            <div className="stack" style={{ gap: '0.35rem' }}>
              <div className="row" style={{ alignItems: 'center', gap: '0.5rem' }}>
                <label htmlFor="down-payment-input" style={{ margin: 0 }}>
                  {ui.downPaymentLabel}
                </label>
                <div
                  className="actions"
                  role="group"
                  aria-label={ui.downPaymentModeAria}
                  style={{ gap: '0.25rem' }}
                >
                  <button
                    type="button"
                    className={form.downPaymentMode === 'percent' ? 'btn primary' : 'btn'}
                    aria-pressed={form.downPaymentMode === 'percent'}
                    style={{ padding: '0.2rem 0.55rem' }}
                    onClick={() => switchDownPaymentMode('percent')}
                  >
                    {ui.downModePercent}
                  </button>
                  <button
                    type="button"
                    className={form.downPaymentMode === 'amount' ? 'btn primary' : 'btn'}
                    aria-pressed={form.downPaymentMode === 'amount'}
                    style={{ padding: '0.2rem 0.55rem' }}
                    onClick={() => switchDownPaymentMode('amount')}
                  >
                    {ui.downModeAmount}
                  </button>
                </div>
              </div>
              <input
                id="down-payment-input"
                type="number"
                min={0}
                max={
                  form.downPaymentMode === 'percent'
                    ? LIMITS.maxDownPaymentPct
                    : LIMITS.maxHomePrice
                }
                step="any"
                value={form.downPaymentValue}
                onChange={(e) => updateField('downPaymentValue', e.target.value)}
              />
            </div>
          </div>

          {sim.ok && (
            <p className="meta" dir="ltr">
              {interpolate(ui.downPaymentSummary, {
                amount: formatUsd(lang, sim.data.downPaymentAmount),
                pct: formatPct2(lang, sim.data.downPaymentPct),
                loan: formatUsd(lang, sim.data.loanAmount),
                ltv: formatPct2(lang, sim.data.initialLtvPct),
              })}
            </p>
          )}

          <div className="pair">
            <label>
              {ui.annualRatePct}
              <input
                type="number"
                min={LIMITS.minAnnualRatePct}
                max={LIMITS.maxAnnualRatePct}
                step="0.125"
                value={form.annualRatePct}
                onChange={(e) => updateField('annualRatePct', e.target.value)}
              />
            </label>

            <label>
              {ui.termYearsLabel}
              <input
                type="number"
                min={LIMITS.minTermYears}
                max={LIMITS.maxTermYears}
                step={1}
                value={form.termYears}
                onChange={(e) => updateField('termYears', e.target.value)}
              />
            </label>
          </div>

          <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
            {TERM_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={parsedTerm === preset ? 'btn primary' : 'btn'}
                aria-pressed={parsedTerm === preset}
                style={{ padding: '0.28rem 0.65rem' }}
                onClick={() => updateField('termYears', String(preset))}
              >
                {formatInt(preset)} {ui.termPresetSuffix}
              </button>
            ))}
          </div>

          <div className="pair">
            <label>
              {ui.startMonth}
              <select
                value={form.startMonth}
                onChange={(e) => updateField('startMonth', Number(e.target.value))}
              >
                {monthNames.map((name, idx) => (
                  <option key={idx + 1} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {ui.startYear}
              <input
                type="number"
                min={LIMITS.minStartYear}
                max={LIMITS.maxStartYear}
                step={1}
                value={form.startYear}
                onChange={(e) => updateField('startYear', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.annualPropertyTax}
              <input
                type="number"
                min={LIMITS.minAnnualPropertyTax}
                max={LIMITS.maxAnnualPropertyTax}
                step="any"
                value={form.annualPropertyTax}
                onChange={(e) => updateField('annualPropertyTax', e.target.value)}
              />
              {sim.ok && (
                <span className="meta" dir="ltr">
                  {interpolate(ui.monthlyEquivNote, {
                    monthly: formatUsd(lang, sim.data.monthlyPropertyTax),
                  })}
                </span>
              )}
            </label>

            <label>
              {ui.annualInsurance}
              <input
                type="number"
                min={LIMITS.minAnnualInsurance}
                max={LIMITS.maxAnnualInsurance}
                step="any"
                value={form.annualInsurance}
                onChange={(e) => updateField('annualInsurance', e.target.value)}
              />
              {sim.ok && (
                <span className="meta" dir="ltr">
                  {interpolate(ui.monthlyEquivNote, {
                    monthly: formatUsd(lang, sim.data.monthlyInsurance),
                  })}
                </span>
              )}
            </label>
          </div>

          <div className="pair">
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

            <label>
              {ui.pmiRatePct}
              <input
                type="number"
                min={LIMITS.minPmiRatePct}
                max={LIMITS.maxPmiRatePct}
                step="0.05"
                value={form.pmiRatePct}
                onChange={(e) => updateField('pmiRatePct', e.target.value)}
              />
              {sim.ok && (
                <span className="meta" dir="ltr">
                  {sim.data.active.pmiAppliesInitially
                    ? interpolate(ui.pmiActiveHint, {
                        monthly: formatUsd(lang, sim.data.active.initialMonthlyPmi),
                      })
                    : ui.pmiNotNeededHint}
                </span>
              )}
            </label>
          </div>

          <label>
            {ui.extraMonthlyPrincipal}
            <input
              type="number"
              min={LIMITS.minExtraMonthlyPrincipal}
              max={LIMITS.maxExtraMonthlyPrincipal}
              step="any"
              value={form.extraMonthlyPrincipal}
              onChange={(e) => updateField('extraMonthlyPrincipal', e.target.value)}
            />
            <span className="meta">{ui.extraPrincipalHint}</span>
          </label>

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
              <div className="pair" style={{ alignItems: 'center' }}>
                <div className="stack" style={{ gap: '0.25rem' }}>
                  <span>{ui.statTotalMonthly}</span>
                  <span className="stat" dir="ltr">
                    {formatUsd(lang, sim.data.initialBreakdown.total)}
                  </span>
                  <span className="meta">{ui.statTotalMonthlyNote}</span>
                  {sim.data.active.pmiAppliesInitially && (
                    <span className="meta" style={{ color: COLOR_PMI }}>
                      {interpolate(ui.statPostPmiNote, {
                        amount: formatUsd(lang, sim.data.active.postPmiMonthlyPayment),
                      })}
                    </span>
                  )}
                </div>

                <PitiDonutChart
                  segments={breakdownItems
                    .filter((item) => item.value > 0)
                    .map((item) => ({ key: item.key, value: item.value, color: item.color }))}
                  totalLabel={formatCompactUsd(lang, sim.data.initialBreakdown.total)}
                  centerSublabel={ui.donutCenterLabel}
                  ariaLabel={ui.donutAriaLabel}
                />
              </div>

              <div
                aria-hidden="true"
                style={{
                  display: 'flex',
                  width: '100%',
                  height: '12px',
                  borderRadius: '999px',
                  overflow: 'hidden',
                  direction: 'ltr',
                }}
              >
                {breakdownItems
                  .filter((item) => item.value > 0)
                  .map((item) => (
                    <div
                      key={item.key}
                      style={{
                        width: `${(item.value / sim.data.initialBreakdown.total) * 100}%`,
                        background: item.color,
                      }}
                    />
                  ))}
              </div>

              <div className="stack" style={{ gap: '0.4rem' }}>
                {breakdownItems.map((item) => {
                  const share =
                    sim.data.initialBreakdown.total > 0
                      ? item.value / sim.data.initialBreakdown.total
                      : 0;
                  return (
                    <div key={item.key} className="row" style={{ gap: '0.5rem' }}>
                      <span className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: '10px',
                            height: '10px',
                            borderRadius: '999px',
                            background: item.color,
                            display: 'inline-block',
                            flexShrink: 0,
                          }}
                        />
                        <span>{item.label}</span>
                      </span>
                      <span dir="ltr" style={{ whiteSpace: 'nowrap' }}>
                        <strong>{formatUsd(lang, item.value)}</strong>{' '}
                        <span className="meta">({formatPercent(lang, share)})</span>
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="pair">
                <div className="stack" style={{ gap: '0.15rem' }}>
                  <span className="meta">{ui.statLoanAmount}</span>
                  <strong dir="ltr">{formatUsd(lang, sim.data.loanAmount)}</strong>
                  <span className="meta">
                    {interpolate(ui.statInitialLtvNote, {
                      ltv: formatPct2(lang, sim.data.initialLtvPct),
                    })}
                  </span>
                </div>
                <div className="stack" style={{ gap: '0.15rem' }}>
                  <span className="meta">{ui.statTotalInterest}</span>
                  <strong dir="ltr">{formatUsd(lang, sim.data.active.totalInterest)}</strong>
                  <span className="meta">
                    {interpolate(ui.statTotalLoanCostNote, {
                      total: formatUsd(lang, sim.data.active.totalLoanCost),
                    })}
                  </span>
                </div>
              </div>

              <div className="pair">
                <div className="stack" style={{ gap: '0.15rem' }}>
                  <span className="meta">{ui.statPayoffDate}</span>
                  <strong dir="ltr">{payoffDateLabel}</strong>
                  <span className="meta">
                    {interpolate(ui.statPayoffMonthsNote, {
                      months: formatInt(sim.data.active.actualMonths),
                    })}
                  </span>
                </div>
                <div className="stack" style={{ gap: '0.15rem' }}>
                  <span className="meta">{ui.statPmiDropOff}</span>
                  <strong
                    dir="ltr"
                    style={{ color: sim.data.active.pmiAppliesInitially ? COLOR_PMI : undefined }}
                  >
                    {pmiStatusLabel}
                  </strong>
                  {sim.data.active.pmiAppliesInitially && (
                    <span className="meta">
                      {interpolate(ui.pmiTotalNote, {
                        total: formatUsd(lang, sim.data.active.totalPmi),
                        months: formatInt(sim.data.active.pmiMonthsCharged),
                      })}
                    </span>
                  )}
                </div>
              </div>

              <div className="panel stack" style={{ gap: '0.5rem' }}>
                <strong>{ui.savingsTitle}</strong>
                {hasExtraPrincipal ? (
                  <>
                    <div className="pair">
                      <div className="stack" style={{ gap: '0.1rem' }}>
                        <span className="meta">{ui.savingsMonthsSaved}</span>
                        <strong dir="ltr" style={{ color: COLOR_PRINCIPAL }}>
                          {interpolate(ui.savingsMonthsValue, {
                            months: formatInt(sim.data.monthsSaved),
                            years: formatInt(Math.floor(sim.data.monthsSaved / 12)),
                            rem: formatInt(sim.data.monthsSaved % 12),
                          })}
                        </strong>
                      </div>
                      <div className="stack" style={{ gap: '0.1rem' }}>
                        <span className="meta">{ui.savingsInterestSaved}</span>
                        <strong dir="ltr" style={{ color: COLOR_PRINCIPAL }}>
                          {formatUsd(lang, sim.data.interestSaved)}
                        </strong>
                      </div>
                    </div>
                    <div className="pair">
                      <div className="stack" style={{ gap: '0.1rem' }}>
                        <span className="meta">{ui.savingsNewPayoff}</span>
                        <strong dir="ltr">{payoffDateLabel}</strong>
                        <span className="meta">
                          {interpolate(ui.savingsBaselineNote, {
                            date: baselinePayoffDateLabel,
                            interest: formatUsd(lang, sim.data.baseline.totalInterest),
                          })}
                        </span>
                      </div>
                      {sim.data.baseline.pmiAppliesInitially && (
                        <div className="stack" style={{ gap: '0.1rem' }}>
                          <span className="meta">{ui.savingsPmiSaved}</span>
                          <strong dir="ltr" style={{ color: COLOR_PRINCIPAL }}>
                            {formatUsd(lang, sim.data.pmiSaved)}
                          </strong>
                          {sim.data.active.pmiDropOffMonth !== null &&
                            sim.data.baseline.pmiDropOffMonth !== null && (
                              <span className="meta">
                                {interpolate(ui.savingsPmiEarlierNote, {
                                  active: formatInt(sim.data.active.pmiDropOffMonth),
                                  baseline: formatInt(sim.data.baseline.pmiDropOffMonth),
                                })}
                              </span>
                            )}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <span className="meta">{ui.savingsHint}</span>
                )}
              </div>

              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name={`mortgage-amortization-${scheduleView}.csv`}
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
            <h3>{ui.chartTitle}</h3>

            <div className="actions" style={{ gap: '1rem', flexWrap: 'wrap' }}>
              <span className="row" style={{ gap: '0.4rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '14px',
                    height: '0',
                    borderTop: `3px solid ${COLOR_PI}`,
                    display: 'inline-block',
                  }}
                />
                {ui.legendBalance}
              </span>
              {hasExtraPrincipal && (
                <span className="row" style={{ gap: '0.4rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '14px',
                      height: '0',
                      borderTop: `2.5px dashed ${COLOR_BASELINE}`,
                      display: 'inline-block',
                    }}
                  />
                  {ui.legendBaselineBalance}
                </span>
              )}
              <span className="row" style={{ gap: '0.4rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '14px',
                    height: '0',
                    borderTop: `3px solid ${COLOR_PRINCIPAL}`,
                    display: 'inline-block',
                  }}
                />
                {ui.legendPrincipal}
              </span>
              <span className="row" style={{ gap: '0.4rem' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: '14px',
                    height: '0',
                    borderTop: `3px solid ${COLOR_INTEREST}`,
                    display: 'inline-block',
                  }}
                />
                {ui.legendInterest}
              </span>
              {sim.data.active.pmiDropOffMonth !== null && (
                <span className="row" style={{ gap: '0.4rem' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '14px',
                      height: '0',
                      borderTop: `2.5px dashed ${COLOR_PMI}`,
                      display: 'inline-block',
                    }}
                  />
                  {ui.legendPmiDrop}
                </span>
              )}
            </div>

            <AmortizationAreaChart
              lang={lang}
              activeRows={sim.data.active.monthlySchedule}
              baselineRows={sim.data.baseline.monthlySchedule}
              loanAmount={sim.data.loanAmount}
              pmiDropOffMonth={sim.data.active.pmiDropOffMonth}
              hasExtraPrincipal={hasExtraPrincipal}
              inspectMonth={safeInspectMonth}
              onInspectMonth={setInspectMonth}
              chartAriaLabel={ui.chartAriaLabel}
              yearShortPrefix={ui.yearShortPrefix}
              pmiDropLabel={ui.legendPmiDrop}
            />

            {activeInspectRow && (
              <div className="stack">
                <label className="range">
                  <span className="row">
                    <span>{ui.inspectMonthLabel}</span>
                    <strong dir="ltr">
                      {interpolate(ui.inspectMonthValue, {
                        month: formatInt(activeInspectRow.month),
                        date: formatMonthYear(
                          lang,
                          activeInspectRow.calendarYear,
                          activeInspectRow.calendarMonth,
                        ),
                      })}
                    </strong>
                  </span>
                  <input
                    type="range"
                    aria-label={ui.inspectMonthLabel}
                    min={1}
                    max={sim.data.active.monthlySchedule.length}
                    step={1}
                    value={safeInspectMonth}
                    onChange={(e) => setInspectMonth(Number(e.target.value))}
                  />
                </label>

                <div
                  className="actions"
                  style={{ gap: '0.85rem', justifyContent: 'space-between', flexWrap: 'wrap' }}
                >
                  <span className="meta">
                    {ui.inspectBalance}:{' '}
                    <strong dir="ltr">{formatUsd(lang, activeInspectRow.endingBalance)}</strong>
                  </span>
                  <span className="meta">
                    {ui.inspectCumPrincipal}:{' '}
                    <strong dir="ltr" style={{ color: COLOR_PRINCIPAL }}>
                      {formatUsd(lang, activeInspectRow.cumulativePrincipal)}
                    </strong>
                  </span>
                  <span className="meta">
                    {ui.inspectCumInterest}:{' '}
                    <strong dir="ltr" style={{ color: COLOR_INTEREST }}>
                      {formatUsd(lang, activeInspectRow.cumulativeInterest)}
                    </strong>
                  </span>
                  <span className="meta">
                    {ui.inspectMonthlyPI}:{' '}
                    <strong dir="ltr">{formatUsd(lang, activeInspectRow.paymentPI)}</strong>
                  </span>
                  {sim.data.active.pmiAppliesInitially && (
                    <span className="meta">
                      {ui.inspectPmi}:{' '}
                      <strong dir="ltr">{formatUsd(lang, activeInspectRow.pmi)}</strong>
                    </span>
                  )}
                  <span className="meta">
                    {ui.inspectLtv}:{' '}
                    <strong dir="ltr">{formatPct2(lang, activeInspectRow.ltvPct)}</strong>
                  </span>
                </div>
              </div>
            )}
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <h3>{ui.scheduleTitle}</h3>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={scheduleView === 'yearly' ? 'btn primary' : 'btn'}
                  aria-pressed={scheduleView === 'yearly'}
                  onClick={() => setScheduleView('yearly')}
                >
                  {ui.viewYearly}
                </button>
                <button
                  type="button"
                  className={scheduleView === 'monthly' ? 'btn primary' : 'btn'}
                  aria-pressed={scheduleView === 'monthly'}
                  onClick={() => setScheduleView('monthly')}
                >
                  {ui.viewMonthly}
                </button>
                {scheduleView === 'monthly' && (
                  <label className="row" style={{ gap: '0.4rem', margin: 0 }}>
                    <span className="meta">{ui.filterYearLabel}</span>
                    <select
                      value={monthYearFilter}
                      onChange={(e) => setMonthYearFilter(e.target.value)}
                    >
                      <option value="all">{ui.filterAllYears}</option>
                      {sim.data.active.yearlySchedule.map((yr) => (
                        <option key={yr.year} value={String(yr.year)}>
                          {interpolate(ui.yearOptionLabel, { year: formatInt(yr.year) })}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </div>

            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="meta">
                {interpolate(ui.csvDownloadNote, {
                  view: scheduleView === 'yearly' ? ui.viewYearly : ui.viewMonthly,
                })}
              </span>
              <Download
                common={common}
                text={'\ufeff' + csv}
                name={`mortgage-amortization-${scheduleView}.csv`}
                type="text/csv"
              />
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{scheduleView === 'yearly' ? ui.colPeriod : ui.colMonth}</th>
                    <th>{ui.colDate}</th>
                    <th>{ui.colBeginningBalance}</th>
                    <th>{ui.colPrincipal}</th>
                    {hasExtraPrincipal && <th>{ui.colExtraPrincipal}</th>}
                    <th>{ui.colInterest}</th>
                    <th>{ui.colPropertyTax}</th>
                    <th>{ui.colInsurance}</th>
                    {sim.data.active.pmiAppliesInitially && <th>{ui.colPmi}</th>}
                    {sim.data.monthlyHoa > 0 && <th>{ui.colHoa}</th>}
                    <th>{ui.colTotalPayment}</th>
                    <th>{ui.colEndingBalance}</th>
                    <th>{ui.colCumulativeInterest}</th>
                    <th>{ui.colLtvPct}</th>
                  </tr>
                </thead>
                <tbody>
                  {scheduleView === 'yearly'
                    ? sim.data.active.yearlySchedule.map((row) => {
                        const isPaidOff = row.endingBalance === 0;
                        const dateRange =
                          row.startCalendarYear === row.endCalendarYear
                            ? formatInt(row.startCalendarYear)
                            : `${formatInt(row.startCalendarYear)}–${formatInt(row.endCalendarYear)}`;
                        return (
                          <tr
                            key={row.year}
                            style={
                              row.containsPmiDropOff
                                ? { background: 'rgba(225, 29, 72, 0.08)' }
                                : isPaidOff
                                  ? { background: 'rgba(5, 150, 105, 0.08)' }
                                  : undefined
                            }
                          >
                            <td dir="ltr">
                              {formatInt(row.year)}
                              {row.containsPmiDropOff && (
                                <>
                                  {' '}
                                  <span
                                    className="meta"
                                    style={{ color: COLOR_PMI, fontWeight: 700 }}
                                  >
                                    ({ui.pmiDropBadge})
                                  </span>
                                </>
                              )}
                              {isPaidOff && (
                                <>
                                  {' '}
                                  <span
                                    className="meta"
                                    style={{ color: COLOR_PRINCIPAL, fontWeight: 700 }}
                                  >
                                    ({ui.paidOffBadge})
                                  </span>
                                </>
                              )}
                            </td>
                            <td dir="ltr">{dateRange}</td>
                            <td dir="ltr">{formatUsd(lang, row.beginningBalance)}</td>
                            <td dir="ltr">{formatUsd(lang, row.principal)}</td>
                            {hasExtraPrincipal && (
                              <td dir="ltr" style={{ color: COLOR_PRINCIPAL }}>
                                {formatUsd(lang, row.extraPrincipal)}
                              </td>
                            )}
                            <td dir="ltr">{formatUsd(lang, row.interest)}</td>
                            <td dir="ltr">{formatUsd(lang, row.propertyTax)}</td>
                            <td dir="ltr">{formatUsd(lang, row.insurance)}</td>
                            {sim.data.active.pmiAppliesInitially && (
                              <td dir="ltr">{formatUsd(lang, row.pmi)}</td>
                            )}
                            {sim.data.monthlyHoa > 0 && (
                              <td dir="ltr">{formatUsd(lang, row.hoa)}</td>
                            )}
                            <td dir="ltr">{formatUsd(lang, row.totalPayment)}</td>
                            <td dir="ltr">{formatUsd(lang, row.endingBalance)}</td>
                            <td dir="ltr">{formatUsd(lang, row.cumulativeInterest)}</td>
                            <td dir="ltr">{formatPct2(lang, row.ltvPct)}</td>
                          </tr>
                        );
                      })
                    : visibleMonthlyRows.map((row) => {
                        const isPaidOff = row.endingBalance === 0;
                        return (
                          <tr
                            key={row.month}
                            style={
                              row.isPmiDropOff
                                ? { background: 'rgba(225, 29, 72, 0.08)' }
                                : isPaidOff
                                  ? { background: 'rgba(5, 150, 105, 0.08)' }
                                  : undefined
                            }
                          >
                            <td dir="ltr">
                              {formatInt(row.month)}
                              {row.isPmiDropOff && (
                                <>
                                  {' '}
                                  <span
                                    className="meta"
                                    style={{ color: COLOR_PMI, fontWeight: 700 }}
                                  >
                                    ({ui.pmiDropBadge})
                                  </span>
                                </>
                              )}
                              {isPaidOff && (
                                <>
                                  {' '}
                                  <span
                                    className="meta"
                                    style={{ color: COLOR_PRINCIPAL, fontWeight: 700 }}
                                  >
                                    ({ui.paidOffBadge})
                                  </span>
                                </>
                              )}
                            </td>
                            <td dir="ltr">
                              {formatMonthYear(lang, row.calendarYear, row.calendarMonth)}
                            </td>
                            <td dir="ltr">{formatUsd(lang, row.beginningBalance)}</td>
                            <td dir="ltr">{formatUsd(lang, row.principal)}</td>
                            {hasExtraPrincipal && (
                              <td dir="ltr" style={{ color: COLOR_PRINCIPAL }}>
                                {formatUsd(lang, row.extraPrincipal)}
                              </td>
                            )}
                            <td dir="ltr">{formatUsd(lang, row.interest)}</td>
                            <td dir="ltr">{formatUsd(lang, row.propertyTax)}</td>
                            <td dir="ltr">{formatUsd(lang, row.insurance)}</td>
                            {sim.data.active.pmiAppliesInitially && (
                              <td dir="ltr">{formatUsd(lang, row.pmi)}</td>
                            )}
                            {sim.data.monthlyHoa > 0 && (
                              <td dir="ltr">{formatUsd(lang, row.hoa)}</td>
                            )}
                            <td dir="ltr">{formatUsd(lang, row.totalPayment)}</td>
                            <td dir="ltr">{formatUsd(lang, row.endingBalance)}</td>
                            <td dir="ltr">{formatUsd(lang, row.cumulativeInterest)}</td>
                            <td dir="ltr">{formatPct2(lang, row.ltvPct)}</td>
                          </tr>
                        );
                      })}
                </tbody>
                <tfoot>
                  <tr style={{ fontWeight: 700 }}>
                    <td>{ui.totalsRowLabel}</td>
                    <td>—</td>
                    <td>—</td>
                    <td dir="ltr">{formatUsd(lang, sim.data.active.totalPrincipal)}</td>
                    {hasExtraPrincipal && (
                      <td dir="ltr" style={{ color: COLOR_PRINCIPAL }}>
                        {formatUsd(
                          lang,
                          sim.data.active.monthlySchedule.reduce(
                            (acc, r) => acc + r.extraPrincipal,
                            0,
                          ),
                        )}
                      </td>
                    )}
                    <td dir="ltr">{formatUsd(lang, sim.data.active.totalInterest)}</td>
                    <td dir="ltr">{formatUsd(lang, sim.data.active.totalPropertyTax)}</td>
                    <td dir="ltr">{formatUsd(lang, sim.data.active.totalInsurance)}</td>
                    {sim.data.active.pmiAppliesInitially && (
                      <td dir="ltr">{formatUsd(lang, sim.data.active.totalPmi)}</td>
                    )}
                    {sim.data.monthlyHoa > 0 && (
                      <td dir="ltr">{formatUsd(lang, sim.data.active.totalHoa)}</td>
                    )}
                    <td dir="ltr">{formatUsd(lang, sim.data.active.totalAllInCost)}</td>
                    <td dir="ltr">{formatUsd(lang, 0)}</td>
                    <td dir="ltr">{formatUsd(lang, sim.data.active.totalInterest)}</td>
                    <td dir="ltr">{formatPct2(lang, 0)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
