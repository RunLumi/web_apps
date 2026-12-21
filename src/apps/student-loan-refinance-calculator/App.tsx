import { useRef, useState } from 'react';
import {
  IconAlertTriangle,
  IconCalculator,
  IconChevronDown,
  IconChevronUp,
  IconCircleCheck,
  IconInfoCircle,
  IconPlus,
  IconRestore,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildScheduleCsv,
  buildTrajectoryCsv,
  calculateStudentLoanPlan,
  LIMITS,
  PRESETS,
  REFI_TERM_OPTIONS,
  type LoanInput,
  type LoanType,
  type PaymentMode,
  type PresetId,
  type RefiTermYears,
  type ScenarioId,
  type ScenarioSummary,
  type ScheduleRow,
  type StrategyId,
  type YearlyScheduleRow,
} from './studentLoan';

type EditableLoan = {
  id: string;
  name: string;
  balance: string;
  aprPct: string;
  minPayment: string;
  termYears: string;
  paymentMode: PaymentMode;
  type: LoanType;
};

function buildEditableFromPreset(
  presetId: PresetId,
  ui: Record<string, string>,
): EditableLoan[] {
  const preset = PRESETS[presetId];
  return preset.loans.map((loan) => ({
    id: loan.id,
    name: ui[loan.nameKey] ?? loan.nameKey,
    balance: String(loan.balance),
    aprPct: String(loan.aprPct),
    minPayment: '200',
    termYears: String(loan.termYears),
    paymentMode: loan.paymentMode,
    type: loan.type,
  }));
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toLoanInputs(rows: readonly EditableLoan[]): LoanInput[] {
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    balance: parseField(row.balance),
    aprPct: parseField(row.aprPct),
    minPayment: parseField(row.minPayment),
    termYears: parseField(row.termYears),
    paymentMode: row.paymentMode,
    type: row.type,
  }));
}

function formatMonthYear(
  lang: AppProps['lang'],
  baseYear: number,
  baseMonthIndex: number,
  monthsAhead: number,
): string {
  const target = new Date(baseYear, baseMonthIndex + monthsAhead, 1);
  try {
    return new Intl.DateTimeFormat(getLocale(lang).code, {
      month: 'short',
      year: 'numeric',
    }).format(target);
  } catch {
    return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`;
  }
}

function buildPolylinePoints<T>(
  series: readonly T[],
  getX: (item: T) => number,
  getY: (item: T) => number,
  maxX: number,
  maxY: number,
  padLeft: number,
  padTop: number,
  plotW: number,
  plotH: number,
): string {
  const safeMaxX = Math.max(1, maxX);
  const safeMaxY = Math.max(1, maxY);
  const step = Math.max(1, Math.floor(series.length / 220));
  const coords: string[] = [];

  for (let i = 0; i < series.length; i += step) {
    const item = series[i];
    const x = padLeft + (getX(item) / safeMaxX) * plotW;
    const y = padTop + plotH - (Math.min(Math.max(getY(item), 0), safeMaxY) / safeMaxY) * plotH;
    coords.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }

  const last = series[series.length - 1];
  if (last && (series.length - 1) % step !== 0) {
    const x = padLeft + (getX(last) / safeMaxX) * plotW;
    const y = padTop + plotH - (Math.min(Math.max(getY(last), 0), safeMaxY) / safeMaxY) * plotH;
    coords.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }

  return coords.join(' ');
}

function getBaseYearMonth(): { year: number; monthIndex: number } {
  const now = new Date();
  return { year: now.getFullYear(), monthIndex: now.getMonth() };
}

export default function App({ lang, ui, common }: AppProps) {
  const dir = getLocale(lang).dir;
  const nextIdRef = useRef<number>(10);
  const baseDateRef = useRef<{ year: number; monthIndex: number }>(getBaseYearMonth());

  const initialPreset = PRESETS.undergrad;
  const [activePreset, setActivePreset] = useState<PresetId | null>('undergrad');
  const [loans, setLoans] = useState<EditableLoan[]>(() =>
    buildEditableFromPreset('undergrad', ui),
  );
  const [strategy, setStrategy] = useState<StrategyId>(initialPreset.strategy);
  const [extraPayment, setExtraPayment] = useState<string>(
    String(initialPreset.extraMonthlyPayment),
  );
  const [refiAprPct, setRefiAprPct] = useState<string>(String(initialPreset.refiAprPct));
  const [refiTermYears, setRefiTermYears] = useState<RefiTermYears>(initialPreset.refiTermYears);
  const [originationFee, setOriginationFee] = useState<string>(
    String(initialPreset.originationFee),
  );
  const [rollFeeIntoLoan, setRollFeeIntoLoan] = useState<boolean>(initialPreset.rollFeeIntoLoan);
  const [applyExtraToRefi, setApplyExtraToRefi] = useState<boolean>(initialPreset.applyExtraToRefi);

  const [scheduleExpanded, setScheduleExpanded] = useState<boolean>(true);
  const [scheduleScenario, setScheduleScenario] = useState<ScenarioId>('refi');
  const [scheduleGranularity, setScheduleGranularity] = useState<'yearly' | 'monthly'>('yearly');

  const formatMoney = (value: number): string =>
    formatNumber(lang, value, {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatCompactMoney = (value: number): string =>
    formatNumber(lang, value, {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    });

  const formatApr = (pct: number): string =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatInt = (value: number): string =>
    formatNumber(lang, value, { maximumFractionDigits: 0 });

  const formatSignedMoney = (value: number): string => {
    if (value > 0) return `+${formatMoney(value)}`;
    return formatMoney(value);
  };

  const applyPreset = (presetId: PresetId) => {
    const preset = PRESETS[presetId];
    setActivePreset(presetId);
    setLoans(buildEditableFromPreset(presetId, ui));
    setStrategy(preset.strategy);
    setExtraPayment(String(preset.extraMonthlyPayment));
    setRefiAprPct(String(preset.refiAprPct));
    setRefiTermYears(preset.refiTermYears);
    setOriginationFee(String(preset.originationFee));
    setRollFeeIntoLoan(preset.rollFeeIntoLoan);
    setApplyExtraToRefi(preset.applyExtraToRefi);
  };

  const updateLoan = (
    id: string,
    field: keyof Omit<EditableLoan, 'id'>,
    value: string,
  ) => {
    setActivePreset(null);
    setLoans((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  };

  const addLoan = () => {
    if (loans.length >= LIMITS.maxLoans) return;
    setActivePreset(null);
    const idNum = nextIdRef.current++;
    setLoans((prev) => [
      ...prev,
      {
        id: `loan-${idNum}`,
        name: `${ui.newLoanDefaultName} ${prev.length + 1}`,
        balance: '10000',
        aprPct: '6.50',
        minPayment: '115',
        termYears: '10',
        paymentMode: 'term',
        type: 'federal',
      },
    ]);
  };

  const removeLoan = (id: string) => {
    if (loans.length <= LIMITS.minLoans) return;
    setActivePreset(null);
    setLoans((prev) => prev.filter((row) => row.id !== id));
  };

  const calc = calculateStudentLoanPlan({
    loans: toLoanInputs(loans),
    strategy,
    extraMonthlyPayment: parseField(extraPayment),
    refiAprPct: parseField(refiAprPct),
    refiTermYears,
    originationFee: parseField(originationFee),
    rollFeeIntoLoan,
    applyExtraToRefi,
  });

  const errorMessage = !calc.ok
    ? `${calc.loanIndex !== undefined ? `${ui.errRowPrefix} ${calc.loanIndex + 1}: ` : ''}${
        ui[`err_${calc.error}`] ?? ui.err_invalidNumber
      }`
    : null;

  const trajectoryCsv = calc.ok
    ? buildTrajectoryCsv(calc.data.trajectory, {
        month: ui.csvMonth,
        currentBalance: ui.csvCurrentBalance,
        strategyBalance: ui.csvStrategyBalance,
        refiBalance: ui.csvRefiBalance,
        currentCumInterest: ui.csvCurrentCumInterest,
        refiCumInterest: ui.csvRefiCumInterest,
      })
    : '';

  const getScenario = (id: ScenarioId): ScenarioSummary | null => {
    if (!calc.ok) return null;
    if (id === 'current') return calc.data.current;
    if (id === 'strategy') return calc.data.extraStrategy;
    return calc.data.refi;
  };

  const activeScheduleScenario = getScenario(scheduleScenario);
  const activeScheduleRows: readonly ScheduleRow[] | readonly YearlyScheduleRow[] =
    activeScheduleScenario
      ? scheduleGranularity === 'monthly'
        ? activeScheduleScenario.monthlySchedule
        : activeScheduleScenario.yearlySchedule
      : [];

  const scheduleCsv = activeScheduleScenario
    ? buildScheduleCsv(activeScheduleRows, scheduleGranularity, {
        period: scheduleGranularity === 'monthly' ? ui.csvMonth : ui.csvYear,
        startingBalance: ui.csvStartingBalance,
        payment: ui.csvPayment,
        principal: ui.csvPrincipal,
        interest: ui.csvInterest,
        endingBalance: ui.csvEndingBalance,
        cumulativeInterest: ui.csvCumulativeInterest,
      })
    : '';

  const buildExecutiveSummary = (): string => {
    if (!calc.ok) return '';
    const d = calc.data;
    const strategyLabel = strategy === 'avalanche' ? ui.strategyAvalanche : ui.strategySnowball;
    const breakEvenLine = d.breakEven.hasFee
      ? d.breakEven.breakEvenMonth !== null
        ? `${ui.breakEvenLabel}: ${ui.monthLabel} ${formatInt(d.breakEven.breakEvenMonth)}`
        : `${ui.breakEvenLabel}: ${ui.breakEvenNeverShort}`
      : `${ui.breakEvenLabel}: ${ui.noFeeImmediateLabel}`;

    const lines: string[] = [
      ui.summaryHeading,
      `${ui.totalBalanceLabel}: ${formatMoney(d.portfolio.totalBalance)} | ${ui.weightedAprLabel}: ${formatApr(d.portfolio.weightedAvgAprPct)} | ${ui.federalShareLabel}: ${formatPercent(lang, d.portfolio.federalSharePct / 100)}`,
      '',
      `1. ${ui.currentPlanTitle}: ${formatMoney(d.current.baseMonthlyPayment)} ${ui.perMonthUnit} | ${formatInt(d.current.monthsToPayoff)} ${ui.monthsUnit} | ${ui.totalInterestLabel}: ${formatMoney(d.current.totalInterest)} | ${ui.totalPaidLabel}: ${formatMoney(d.current.totalPaid)}`,
      `2. ${strategyLabel} + ${ui.extraShortLabel} (${formatMoney(parseField(extraPayment) || 0)}): ${formatMoney(d.extraStrategy.effectiveMonthlyBudget)} ${ui.perMonthUnit} | ${formatInt(d.extraStrategy.monthsToPayoff)} ${ui.monthsUnit} | ${ui.totalInterestLabel}: ${formatMoney(d.extraStrategy.totalInterest)} | ${ui.totalPaidLabel}: ${formatMoney(d.extraStrategy.totalPaid)} | ${ui.netSavingsShortLabel}: ${formatMoney(d.extraStrategy.netSavingsVsCurrent)}`,
      `3. ${ui.refiPlanTitle} (${formatApr(parseField(refiAprPct) || 0)}, ${formatInt(refiTermYears)} ${ui.yearsUnit}): ${formatMoney(d.refi.effectiveMonthlyBudget)} ${ui.perMonthUnit} | ${formatInt(d.refi.monthsToPayoff)} ${ui.monthsUnit} | ${ui.totalInterestLabel}: ${formatMoney(d.refi.totalInterest)} | ${ui.totalPaidLabel}: ${formatMoney(d.refi.totalPaid)} | ${ui.netSavingsShortLabel}: ${formatMoney(d.refi.netSavingsVsCurrent)}`,
      breakEvenLine,
    ];

    if (d.portfolio.federalCount > 0) {
      lines.push('', ui.federalWarningShort);
    }
    return lines.join('\n');
  };

  const renderTrajectoryChart = () => {
    if (!calc.ok) return null;
    const { trajectory, maxSimulatedMonths, refi, portfolio } = calc.data;
    const width = 680;
    const height = 280;
    const padLeft = 74;
    const padRight = 20;
    const padTop = 18;
    const padBottom = 42;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    let maxBal = Math.max(portfolio.totalBalance, refi.initialBalance);
    for (const pt of trajectory) {
      if (pt.currentBalance > maxBal) maxBal = pt.currentBalance;
      if (pt.strategyBalance > maxBal) maxBal = pt.strategyBalance;
      if (pt.refiBalance > maxBal) maxBal = pt.refiBalance;
    }
    if (maxBal <= 0) maxBal = 1;

    const yTicks = 4;
    const xTicks = Math.min(6, Math.max(1, maxSimulatedMonths));

    const currentPts = buildPolylinePoints(
      trajectory,
      (p) => p.month,
      (p) => p.currentBalance,
      maxSimulatedMonths,
      maxBal,
      padLeft,
      padTop,
      plotW,
      plotH,
    );
    const strategyPts = buildPolylinePoints(
      trajectory,
      (p) => p.month,
      (p) => p.strategyBalance,
      maxSimulatedMonths,
      maxBal,
      padLeft,
      padTop,
      plotW,
      plotH,
    );
    const refiPts = buildPolylinePoints(
      trajectory,
      (p) => p.month,
      (p) => p.refiBalance,
      maxSimulatedMonths,
      maxBal,
      padLeft,
      padTop,
      plotW,
      plotH,
    );

    const strategyLegend =
      strategy === 'avalanche' ? ui.legendStrategyAvalanche : ui.legendStrategySnowball;

    return (
      <section className="panel stack">
        <h3>{ui.trajectoryChartTitle}</h3>
        <div className="actions" style={{ gap: '1rem', fontSize: '0.88rem', flexWrap: 'wrap' }}>
          <span className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
            <span
              aria-hidden="true"
              style={{
                width: '18px',
                height: '0px',
                borderTop: '3px dotted #64748b',
                display: 'inline-block',
              }}
            />
            {ui.legendCurrent}
          </span>
          <span className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
            <span
              aria-hidden="true"
              style={{
                width: '18px',
                height: '0px',
                borderTop: '3px dashed #16a34a',
                display: 'inline-block',
              }}
            />
            {strategyLegend}
          </span>
          <span className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
            <span
              aria-hidden="true"
              style={{
                width: '18px',
                height: '3px',
                background: '#2563eb',
                display: 'inline-block',
              }}
            />
            {ui.legendRefi}
          </span>
        </div>

        <svg
          role="img"
          aria-label={ui.trajectoryChartAria}
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          style={{ display: 'block', height: 'auto', maxWidth: '100%' }}
        >
          {Array.from({ length: yTicks + 1 }, (_, i) => {
            const frac = i / yTicks;
            const y = padTop + plotH - frac * plotH;
            const val = maxBal * frac;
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
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatCompactMoney(val)}
                </text>
              </g>
            );
          })}

          {Array.from({ length: xTicks + 1 }, (_, i) => {
            const m = Math.round((maxSimulatedMonths * i) / xTicks);
            const x = padLeft + (m / Math.max(1, maxSimulatedMonths)) * plotW;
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
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {`${ui.chartMonthPrefix} ${formatInt(m)}`}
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
            strokeOpacity="0.3"
            strokeWidth="1"
          />
          <line
            x1={padLeft}
            y1={padTop + plotH}
            x2={padLeft + plotW}
            y2={padTop + plotH}
            stroke="currentColor"
            strokeOpacity="0.3"
            strokeWidth="1"
          />

          <text
            x={padLeft + plotW / 2}
            y={height - 4}
            textAnchor="middle"
            fontSize="11"
            fill="currentColor"
            fillOpacity="0.75"
          >
            {ui.chartMonthsAxis}
          </text>

          <polyline
            fill="none"
            stroke="#64748b"
            strokeWidth="2.2"
            strokeDasharray="3 4"
            strokeLinejoin="round"
            points={currentPts}
          />
          <polyline
            fill="none"
            stroke="#16a34a"
            strokeWidth="2.5"
            strokeDasharray="7 4"
            strokeLinejoin="round"
            points={strategyPts}
          />
          <polyline
            fill="none"
            stroke="#2563eb"
            strokeWidth="2.8"
            strokeLinejoin="round"
            points={refiPts}
          />
        </svg>
      </section>
    );
  };

  const renderStackedBarChart = () => {
    if (!calc.ok) return null;
    const { current, extraStrategy, refi, portfolio } = calc.data;
    const strategyLabel = strategy === 'avalanche' ? ui.strategyAvalanche : ui.strategySnowball;
    const bars: Array<{
      id: ScenarioId;
      label: string;
      principal: number;
      interest: number;
      fee: number;
      total: number;
    }> = [
      {
        id: 'current',
        label: ui.currentPlanTitle,
        principal: portfolio.totalBalance,
        interest: current.totalInterest,
        fee: 0,
        total: current.totalPaid,
      },
      {
        id: 'strategy',
        label: `${strategyLabel} + ${ui.extraShortLabel}`,
        principal: portfolio.totalBalance,
        interest: extraStrategy.totalInterest,
        fee: 0,
        total: extraStrategy.totalPaid,
      },
      {
        id: 'refi',
        label: ui.refiPlanTitle,
        principal: portfolio.totalBalance,
        interest: refi.totalInterest,
        fee: refi.upfrontFee + refi.financedFee,
        total: refi.totalPaid,
      },
    ];

    const width = 680;
    const height = 196;
    const padLeft = 148;
    const padRight = 96;
    const padTop = 18;
    const rowH = 54;
    const barH = 26;
    const plotW = width - padLeft - padRight;
    const maxTotal = Math.max(1, ...bars.map((b) => b.total));

    return (
      <section className="panel stack">
        <h3>{ui.costBarChartTitle}</h3>
        <div className="actions" style={{ gap: '1rem', fontSize: '0.88rem', flexWrap: 'wrap' }}>
          <span className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
            <span
              aria-hidden="true"
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '3px',
                background: '#2563eb',
                display: 'inline-block',
              }}
            />
            {ui.barLegendPrincipal}
          </span>
          <span className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
            <span
              aria-hidden="true"
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '3px',
                background: '#f59e0b',
                display: 'inline-block',
              }}
            />
            {ui.barLegendInterest}
          </span>
          <span className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
            <span
              aria-hidden="true"
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '3px',
                background: '#ef4444',
                display: 'inline-block',
              }}
            />
            {ui.barLegendFee}
          </span>
        </div>

        <svg
          role="img"
          aria-label={ui.costBarChartAria}
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          style={{ display: 'block', height: 'auto', maxWidth: '100%' }}
        >
          {bars.map((bar, index) => {
            const y = padTop + index * rowH;
            const pW = (Math.max(0, bar.principal) / maxTotal) * plotW;
            const iW = (Math.max(0, bar.interest) / maxTotal) * plotW;
            const fW = (Math.max(0, bar.fee) / maxTotal) * plotW;
            const endX = padLeft + pW + iW + fW + 8;

            return (
              <g key={bar.id}>
                <text
                  x={padLeft - 10}
                  y={y + barH / 2 + 4}
                  textAnchor="end"
                  fontSize="12"
                  fill="currentColor"
                >
                  {bar.label}
                </text>
                <rect
                  x={padLeft}
                  y={y}
                  width={plotW}
                  height={barH}
                  rx="4"
                  fill="currentColor"
                  fillOpacity="0.06"
                />
                <rect x={padLeft} y={y} width={pW} height={barH} rx="4" fill="#2563eb" />
                {iW > 0 && (
                  <rect x={padLeft + pW} y={y} width={iW} height={barH} fill="#f59e0b" />
                )}
                {fW > 0 && (
                  <rect
                    x={padLeft + pW + iW}
                    y={y}
                    width={Math.max(2, fW)}
                    height={barH}
                    rx="2"
                    fill="#ef4444"
                  />
                )}
                <text
                  x={endX}
                  y={y + barH / 2 + 4}
                  textAnchor="start"
                  fontSize="11.5"
                  fontWeight="600"
                  fill="currentColor"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatCompactMoney(bar.total)}
                </text>
              </g>
            );
          })}
        </svg>
      </section>
    );
  };

  const renderScenarioCard = (
    summary: ScenarioSummary,
    title: string,
    subtitle: string,
    accentColor: string,
    isBest: boolean,
  ) => {
    const payoffDateStr = summary.unreachable
      ? ui.notPaidOffLabel
      : formatMonthYear(
          lang,
          baseDateRef.current.year,
          baseDateRef.current.monthIndex,
          summary.monthsToPayoff,
        );

    const savingsColor =
      summary.netSavingsVsCurrent > 0
        ? '#15803d'
        : summary.netSavingsVsCurrent < 0
          ? '#b91c1c'
          : undefined;

    return (
      <div
        key={summary.id}
        className="panel stack"
        style={{
          borderTop: `3px solid ${accentColor}`,
          background: isBest ? 'rgba(37, 99, 235, 0.04)' : undefined,
        }}
      >
        <div className="row" style={{ alignItems: 'flex-start', gap: '0.5rem' }}>
          <div className="stack" style={{ gap: '0.15rem' }}>
            <h3>{title}</h3>
            <span className="meta">{subtitle}</span>
          </div>
          {summary.unreachable ? (
            <span
              className="meta"
              style={{
                padding: '0.18rem 0.5rem',
                borderRadius: '999px',
                background: 'rgba(220, 38, 38, 0.14)',
                color: '#b91c1c',
                fontWeight: 600,
              }}
            >
              {ui.unreachableBadge}
            </span>
          ) : (
            isBest && (
              <span
                className="meta"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  padding: '0.18rem 0.5rem',
                  borderRadius: '999px',
                  background: 'rgba(22, 163, 74, 0.14)',
                  color: '#15803d',
                  fontWeight: 600,
                }}
              >
                <IconCircleCheck size={14} aria-hidden />
                {ui.lowestTotalCostBadge}
              </span>
            )
          )}
        </div>

        <div className="stack" style={{ gap: '0.15rem' }}>
          <span className="meta">{ui.monthlyPaymentLabel}</span>
          <span className="stat" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatMoney(summary.effectiveMonthlyBudget)}
            <span className="meta"> {ui.perMonthUnit}</span>
          </span>
        </div>

        <div className="stack" style={{ gap: '0.35rem', fontVariantNumeric: 'tabular-nums' }}>
          <div className="row">
            <span>{ui.payoffTimeLabel}</span>
            <strong dir="ltr">
              {summary.unreachable
                ? ui.notPaidOffLabel
                : `${formatInt(summary.monthsToPayoff)} ${ui.monthsUnit}`}
            </strong>
          </div>
          <div className="row">
            <span>{ui.payoffDateLabel}</span>
            <strong>{payoffDateStr}</strong>
          </div>
          <div className="row">
            <span>{ui.totalInterestLabel}</span>
            <strong dir="ltr">{formatMoney(summary.totalInterest)}</strong>
          </div>
          {summary.upfrontFee + summary.financedFee > 0 && (
            <div className="row">
              <span>{ui.originationFeeShortLabel}</span>
              <strong dir="ltr">{formatMoney(summary.upfrontFee + summary.financedFee)}</strong>
            </div>
          )}
          <div className="row">
            <span>{ui.totalPaidLabel}</span>
            <strong dir="ltr">{formatMoney(summary.totalPaid)}</strong>
          </div>

          {summary.id !== 'current' && (
            <>
              <div className="row">
                <span>{ui.netSavingsShortLabel}</span>
                <strong dir="ltr" style={{ color: savingsColor }}>
                  {formatSignedMoney(summary.netSavingsVsCurrent)}
                </strong>
              </div>
              <div className="row">
                <span>{ui.monthsSavedLabel}</span>
                <strong dir="ltr">
                  {formatInt(summary.monthsSavedVsCurrent)} {ui.monthsUnit}
                </strong>
              </div>
            </>
          )}

          {summary.id === 'refi' && calc.ok && (
            <div className="row">
              <span>{ui.monthlyDeltaLabel}</span>
              <strong
                dir="ltr"
                style={{
                  color: calc.data.refiMonthlyDeltaVsCurrent <= 0 ? '#15803d' : undefined,
                }}
              >
                {formatSignedMoney(calc.data.refiMonthlyDeltaVsCurrent)} {ui.perMonthUnit}
              </strong>
            </div>
          )}
        </div>
      </div>
    );
  };

  const presetButtons: Array<{ id: PresetId; label: string }> = [
    { id: 'undergrad', label: ui.presetUndergrad },
    { id: 'grad', label: ui.presetGrad },
    { id: 'aggressive', label: ui.presetAggressive },
  ];

  const strategyTitleLabel =
    strategy === 'avalanche' ? ui.strategyAvalanche : ui.strategySnowball;

  return (
    <div className="stack" dir={dir}>
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <IconCalculator size={20} aria-hidden />
            {ui.presetsTitle}
          </h2>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            {presetButtons.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={activePreset === preset.id ? 'btn primary' : 'btn'}
                aria-pressed={activePreset === preset.id}
                onClick={() => applyPreset(preset.id)}
              >
                {preset.label}
              </button>
            ))}
            <button type="button" className="btn" onClick={() => applyPreset('undergrad')}>
              <IconRestore size={16} aria-hidden />
              {ui.resetBtn}
            </button>
          </div>
        </div>

        {calc.ok && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '0.75rem',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <div className="panel stack" style={{ gap: '0.15rem', padding: '0.75rem' }}>
              <span className="meta">{ui.totalBalanceLabel}</span>
              <strong className="stat" dir="ltr" style={{ fontSize: '1.25rem' }}>
                {formatMoney(calc.data.portfolio.totalBalance)}
              </strong>
            </div>
            <div className="panel stack" style={{ gap: '0.15rem', padding: '0.75rem' }}>
              <span className="meta">{ui.weightedAprLabel}</span>
              <strong className="stat" dir="ltr" style={{ fontSize: '1.25rem' }}>
                {formatApr(calc.data.portfolio.weightedAvgAprPct)}
              </strong>
            </div>
            <div className="panel stack" style={{ gap: '0.15rem', padding: '0.75rem' }}>
              <span className="meta">{ui.totalMinPaymentLabel}</span>
              <strong className="stat" dir="ltr" style={{ fontSize: '1.25rem' }}>
                {formatMoney(calc.data.portfolio.totalMinPayment)}
              </strong>
            </div>
            <div className="panel stack" style={{ gap: '0.15rem', padding: '0.75rem' }}>
              <span className="meta">{ui.federalShareLabel}</span>
              <strong className="stat" dir="ltr" style={{ fontSize: '1.25rem' }}>
                {formatPercent(lang, calc.data.portfolio.federalSharePct / 100)}
              </strong>
            </div>
          </div>
        )}
      </section>

      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2>{ui.portfolioTitle}</h2>
          <button
            type="button"
            className="btn"
            onClick={addLoan}
            disabled={loans.length >= LIMITS.maxLoans}
          >
            <IconPlus size={16} aria-hidden />
            {ui.addLoanBtn} ({formatInt(loans.length)}/{formatInt(LIMITS.maxLoans)})
          </button>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colLoanName}</th>
                <th>{ui.colBalance}</th>
                <th>{ui.colApr}</th>
                <th>{ui.colType}</th>
                <th>{ui.colPaymentBasis}</th>
                <th>{ui.colPaymentValue}</th>
                <th>{ui.colResolvedMin}</th>
                <th>{ui.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {loans.map((loan, index) => {
                const resolved =
                  calc.ok && calc.data.resolvedLoans[index]
                    ? calc.data.resolvedLoans[index].resolvedMinPayment
                    : null;
                return (
                  <tr key={loan.id}>
                    <td>
                      <input
                        type="text"
                        aria-label={`${ui.colLoanName} ${index + 1}`}
                        maxLength={LIMITS.maxNameLength}
                        placeholder={ui.loanNamePlaceholder}
                        value={loan.name}
                        onChange={(e) => updateLoan(loan.id, 'name', e.target.value)}
                        style={{ minWidth: '10rem' }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        aria-label={`${ui.colBalance} ${index + 1}`}
                        min={LIMITS.minBalance}
                        max={LIMITS.maxBalance}
                        step="any"
                        value={loan.balance}
                        onChange={(e) => updateLoan(loan.id, 'balance', e.target.value)}
                        style={{ minWidth: '6.5rem' }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        aria-label={`${ui.colApr} ${index + 1}`}
                        min={LIMITS.minAprPct}
                        max={LIMITS.maxAprPct}
                        step="0.01"
                        value={loan.aprPct}
                        onChange={(e) => updateLoan(loan.id, 'aprPct', e.target.value)}
                        style={{ minWidth: '5.25rem' }}
                      />
                    </td>
                    <td>
                      <select
                        aria-label={`${ui.colType} ${index + 1}`}
                        value={loan.type}
                        onChange={(e) => updateLoan(loan.id, 'type', e.target.value)}
                      >
                        <option value="federal">{ui.loanTypeFederal}</option>
                        <option value="private">{ui.loanTypePrivate}</option>
                      </select>
                    </td>
                    <td>
                      <select
                        aria-label={`${ui.colPaymentBasis} ${index + 1}`}
                        value={loan.paymentMode}
                        onChange={(e) => updateLoan(loan.id, 'paymentMode', e.target.value)}
                      >
                        <option value="term">{ui.basisTerm}</option>
                        <option value="payment">{ui.basisPayment}</option>
                      </select>
                    </td>
                    <td>
                      {loan.paymentMode === 'term' ? (
                        <input
                          type="number"
                          aria-label={`${ui.basisTerm} ${index + 1}`}
                          min={LIMITS.minTermYears}
                          max={LIMITS.maxTermYears}
                          step="1"
                          value={loan.termYears}
                          onChange={(e) => updateLoan(loan.id, 'termYears', e.target.value)}
                          style={{ minWidth: '4.75rem' }}
                        />
                      ) : (
                        <input
                          type="number"
                          aria-label={`${ui.basisPayment} ${index + 1}`}
                          min={LIMITS.minPayment}
                          max={LIMITS.maxPayment}
                          step="any"
                          value={loan.minPayment}
                          onChange={(e) => updateLoan(loan.id, 'minPayment', e.target.value)}
                          style={{ minWidth: '5.5rem' }}
                        />
                      )}
                    </td>
                    <td dir="ltr" style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                      {resolved !== null ? formatMoney(resolved) : '—'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn"
                        aria-label={`${ui.removeLoanBtn} ${loan.name || index + 1}`}
                        disabled={loans.length <= LIMITS.minLoans}
                        onClick={() => removeLoan(loan.id)}
                      >
                        <IconTrash size={15} aria-hidden />
                        {ui.removeLoanBtn}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {calc.ok && calc.data.portfolio.federalCount > 0 && (
          <div
            role="note"
            className="panel"
            style={{
              borderLeft: '4px solid #d97706',
              background: 'rgba(217, 119, 6, 0.08)',
              display: 'flex',
              gap: '0.65rem',
              alignItems: 'flex-start',
            }}
          >
            <IconAlertTriangle size={20} style={{ color: '#b45309', flexShrink: 0, marginTop: '0.1rem' }} aria-hidden />
            <div className="stack" style={{ gap: '0.25rem' }}>
              <strong>{ui.federalWarningTitle}</strong>
              <p className="meta" style={{ margin: 0 }}>
                {ui.federalWarningBody} ({formatInt(calc.data.portfolio.federalCount)}{' '}
                {ui.federalLoansCountLabel}: {formatMoney(calc.data.portfolio.federalBalance)}).
              </p>
            </div>
          </div>
        )}
      </section>

      <div className="pair">
        <section className="panel stack">
          <h3>{ui.strategySectionTitle}</h3>
          <div className="actions" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className={strategy === 'avalanche' ? 'btn primary' : 'btn'}
              aria-pressed={strategy === 'avalanche'}
              onClick={() => setStrategy('avalanche')}
            >
              {ui.strategyAvalanche}
            </button>
            <button
              type="button"
              className={strategy === 'snowball' ? 'btn primary' : 'btn'}
              aria-pressed={strategy === 'snowball'}
              onClick={() => setStrategy('snowball')}
            >
              {ui.strategySnowball}
            </button>
          </div>
          <span className="meta">
            {strategy === 'avalanche' ? ui.strategyAvalancheDesc : ui.strategySnowballDesc}
          </span>

          <label>
            {ui.extraMonthlyPaymentLabel}
            <input
              type="number"
              min={LIMITS.minExtraPayment}
              max={LIMITS.maxExtraPayment}
              step="any"
              value={extraPayment}
              onChange={(e) => setExtraPayment(e.target.value)}
            />
          </label>

          {calc.ok && (
            <div className="row" style={{ fontVariantNumeric: 'tabular-nums' }}>
              <span className="meta">{ui.combinedMonthlyBudgetLabel}</span>
              <strong dir="ltr">
                {formatMoney(calc.data.portfolio.monthlyBudgetWithExtra)} {ui.perMonthUnit}
              </strong>
            </div>
          )}
        </section>

        <section className="panel stack">
          <h3>{ui.refiSectionTitle}</h3>
          <div className="pair" style={{ gap: '0.75rem' }}>
            <label>
              {ui.refiAprLabel}
              <input
                type="number"
                min={LIMITS.minRefiAprPct}
                max={LIMITS.maxRefiAprPct}
                step="0.05"
                value={refiAprPct}
                onChange={(e) => setRefiAprPct(e.target.value)}
              />
            </label>
            <label>
              {ui.originationFeeLabel}
              <input
                type="number"
                min={LIMITS.minOriginationFee}
                max={LIMITS.maxOriginationFee}
                step="any"
                value={originationFee}
                onChange={(e) => setOriginationFee(e.target.value)}
              />
            </label>
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.refiTermLabel}</span>
            <div className="actions" style={{ flexWrap: 'wrap' }}>
              {REFI_TERM_OPTIONS.map((term) => (
                <button
                  key={term}
                  type="button"
                  className={refiTermYears === term ? 'btn primary' : 'btn'}
                  aria-pressed={refiTermYears === term}
                  onClick={() => setRefiTermYears(term)}
                >
                  {formatInt(term)} {ui.yearsShortUnit}
                </button>
              ))}
            </div>
          </div>

          <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
            <input
              type="checkbox"
              checked={rollFeeIntoLoan}
              onChange={(e) => setRollFeeIntoLoan(e.target.checked)}
            />
            <span>{ui.rollFeeLabel}</span>
          </label>

          <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
            <input
              type="checkbox"
              checked={applyExtraToRefi}
              onChange={(e) => setApplyExtraToRefi(e.target.checked)}
            />
            <span>{ui.applyExtraToRefiLabel}</span>
          </label>
        </section>
      </div>

      {errorMessage && (
        <p role="alert" className="panel" style={{ borderLeft: '4px solid #dc2626' }}>
          {errorMessage}
        </p>
      )}

      {calc.ok && (
        <>
          <section className="stack" aria-live="polite">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <h2>{ui.comparisonTitle}</h2>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <Download
                  common={common}
                  text={'\ufeff' + trajectoryCsv}
                  name="student-loan-comparison.csv"
                  type="text/csv"
                />
                <Copy common={common} text={buildExecutiveSummary()}>
                  {ui.copySummaryBtn}
                </Copy>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '1rem',
              }}
            >
              {renderScenarioCard(
                calc.data.current,
                ui.currentPlanTitle,
                ui.currentPlanSubtitle,
                '#64748b',
                calc.data.bestScenarioByTotalCost === 'current',
              )}
              {renderScenarioCard(
                calc.data.extraStrategy,
                `${strategyTitleLabel} + ${ui.extraShortLabel}`,
                ui.strategyPlanSubtitle,
                '#16a34a',
                calc.data.bestScenarioByTotalCost === 'strategy',
              )}
              {renderScenarioCard(
                calc.data.refi,
                ui.refiPlanTitle,
                `${formatApr(parseField(refiAprPct) || 0)} · ${formatInt(refiTermYears)} ${ui.yearsUnit}`,
                '#2563eb',
                calc.data.bestScenarioByTotalCost === 'refi',
              )}
            </div>

            <div
              className="panel"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '1rem',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconInfoCircle size={18} aria-hidden />
                <strong>{ui.breakEvenLabel}:</strong>
                <span>
                  {!calc.data.breakEven.hasFee
                    ? calc.data.breakEven.breakEvenMonth === 0
                      ? ui.noFeeImmediateLabel
                      : ui.breakEvenNeverShort
                    : calc.data.breakEven.breakEvenMonth !== null
                      ? `${ui.monthLabel} ${formatInt(calc.data.breakEven.breakEvenMonth)} (${formatMonthYear(
                          lang,
                          baseDateRef.current.year,
                          baseDateRef.current.monthIndex,
                          calc.data.breakEven.breakEvenMonth,
                        )})`
                      : ui.breakEvenNeverShort}
                </span>
              </div>

              <div className="row" style={{ gap: '0.5rem' }}>
                <span className="meta">{ui.refiVsStrategyLabel}</span>
                <strong
                  dir="ltr"
                  style={{
                    color:
                      calc.data.refiNetSavingsVsStrategy > 0
                        ? '#15803d'
                        : calc.data.refiNetSavingsVsStrategy < 0
                          ? '#b91c1c'
                          : undefined,
                  }}
                >
                  {formatSignedMoney(calc.data.refiNetSavingsVsStrategy)}
                </strong>
              </div>
            </div>
          </section>

          <div className="stack">
            {renderTrajectoryChart()}
            {renderStackedBarChart()}
          </div>

          <section className="panel stack">
            <h3>{ui.payoffOrderTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colOrder}</th>
                    <th>{ui.colLoanName}</th>
                    <th>{ui.colType}</th>
                    <th>{ui.colBalance}</th>
                    <th>{ui.colApr}</th>
                    <th>{ui.colPayoffMonth}</th>
                    <th>{ui.colInterestPaid}</th>
                  </tr>
                </thead>
                <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {calc.data.extraStrategy.payoffOrder.map((item, idx) => (
                    <tr key={item.id}>
                      <td dir="ltr">{formatInt(idx + 1)}</td>
                      <td>{item.name}</td>
                      <td>{item.type === 'federal' ? ui.loanTypeFederal : ui.loanTypePrivate}</td>
                      <td dir="ltr">{formatMoney(item.originalBalance)}</td>
                      <td dir="ltr">{formatApr(item.aprPct)}</td>
                      <td>
                        {item.payoffMonth !== null ? (
                          <span>
                            {ui.monthLabel}{' '}
                            <strong dir="ltr">{formatInt(item.payoffMonth)}</strong>{' '}
                            <span className="meta">
                              (
                              {formatMonthYear(
                                lang,
                                baseDateRef.current.year,
                                baseDateRef.current.monthIndex,
                                item.payoffMonth,
                              )}
                              )
                            </span>
                          </span>
                        ) : (
                          ui.notPaidOffLabel
                        )}
                      </td>
                      <td dir="ltr">{formatMoney(item.totalInterestPaid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <button
                type="button"
                className="btn"
                aria-expanded={scheduleExpanded}
                onClick={() => setScheduleExpanded((prev) => !prev)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
              >
                <IconTable size={18} aria-hidden />
                {ui.scheduleTitle}
                {scheduleExpanded ? (
                  <IconChevronUp size={16} aria-hidden />
                ) : (
                  <IconChevronDown size={16} aria-hidden />
                )}
              </button>

              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <Download
                  common={common}
                  text={'\ufeff' + scheduleCsv}
                  name={`student-loan-${scheduleScenario}-${scheduleGranularity}.csv`}
                  type="text/csv"
                />
                <Copy common={common} text={scheduleCsv}>
                  {ui.copyCsvBtn}
                </Copy>
              </div>
            </div>

            {scheduleExpanded && (
              <>
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div className="actions" style={{ flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={scheduleScenario === 'refi' ? 'btn primary' : 'btn'}
                      aria-pressed={scheduleScenario === 'refi'}
                      onClick={() => setScheduleScenario('refi')}
                    >
                      {ui.refiPlanTitle}
                    </button>
                    <button
                      type="button"
                      className={scheduleScenario === 'strategy' ? 'btn primary' : 'btn'}
                      aria-pressed={scheduleScenario === 'strategy'}
                      onClick={() => setScheduleScenario('strategy')}
                    >
                      {`${strategyTitleLabel} + ${ui.extraShortLabel}`}
                    </button>
                    <button
                      type="button"
                      className={scheduleScenario === 'current' ? 'btn primary' : 'btn'}
                      aria-pressed={scheduleScenario === 'current'}
                      onClick={() => setScheduleScenario('current')}
                    >
                      {ui.currentPlanTitle}
                    </button>
                  </div>

                  <div className="actions">
                    <button
                      type="button"
                      className={scheduleGranularity === 'yearly' ? 'btn primary' : 'btn'}
                      aria-pressed={scheduleGranularity === 'yearly'}
                      onClick={() => setScheduleGranularity('yearly')}
                    >
                      {ui.yearlyTab}
                    </button>
                    <button
                      type="button"
                      className={scheduleGranularity === 'monthly' ? 'btn primary' : 'btn'}
                      aria-pressed={scheduleGranularity === 'monthly'}
                      onClick={() => setScheduleGranularity('monthly')}
                    >
                      {ui.monthlyTab}
                    </button>
                  </div>
                </div>

                <div className="table-scroll" style={{ maxHeight: '420px', overflowY: 'auto' }}>
                  <table>
                    <thead>
                      <tr>
                        <th>
                          {scheduleGranularity === 'monthly' ? ui.colMonth : ui.colYear}
                        </th>
                        <th>{ui.colStartBalance}</th>
                        <th>{ui.colPayment}</th>
                        <th>{ui.colPrincipal}</th>
                        <th>{ui.colInterest}</th>
                        <th>{ui.colEndBalance}</th>
                        <th>{ui.colCumInterest}</th>
                      </tr>
                    </thead>
                    <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {activeScheduleRows.map((row) => {
                        const period =
                          scheduleGranularity === 'monthly'
                            ? (row as ScheduleRow).month
                            : (row as YearlyScheduleRow).year;
                        return (
                          <tr key={`${scheduleScenario}-${scheduleGranularity}-${period}`}>
                            <td dir="ltr">{formatInt(period)}</td>
                            <td dir="ltr">{formatMoney(row.startingBalance)}</td>
                            <td dir="ltr">{formatMoney(row.payment)}</td>
                            <td dir="ltr">{formatMoney(row.principal)}</td>
                            <td dir="ltr">{formatMoney(row.interest)}</td>
                            <td dir="ltr">{formatMoney(row.endingBalance)}</td>
                            <td dir="ltr">{formatMoney(row.cumulativeInterest)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          <section className="panel stack" style={{ gap: '0.4rem' }}>
            <p className="meta" style={{ margin: 0 }}>
              {ui.formulaNote}
            </p>
            <p className="meta" style={{ margin: 0 }}>
              {ui.disclaimer}
            </p>
          </section>
        </>
      )}
    </div>
  );
}
