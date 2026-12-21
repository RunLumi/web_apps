import { useId, useMemo, useState } from 'react';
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
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  BOUNDS,
  buildCsvReport,
  buildTextSummary,
  DEFAULT_INPUT,
  PRESET_ORDER,
  PRESETS,
  simulateRetirement,
  SWR_COMPARISON_RATES,
  validateInput,
  type ContributionMode,
  type DisplayMode,
  type LedgerRow,
  type PresetId,
  type SimulationResult,
  type SimulatorInput,
  type SwrScenarioResult,
} from './retirementSim';

const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  balanced: 'presetBalanced',
  'early-fire': 'presetEarlyFire',
  'late-catchup': 'presetLateCatchup',
  conservative: 'presetConservative',
};

const SWR_COLORS: Record<number, string> = {
  3.0: '#16a34a',
  3.5: '#0ea5e9',
  4.0: '#2563eb',
  4.5: '#d97706',
};

const PRIMARY_COLOR = '#7c3aed';
const ACCUM_COLOR = '#2563eb';
const BREAKDOWN_COLORS = {
  starting: '#64748b',
  employee: '#2563eb',
  employer: '#16a34a',
  growth: '#9333ea',
} as const;

type LedgerFilter = 'all' | 'accumulation' | 'retirement';

type FormStrings = {
  currentAge: string;
  retirementAge: string;
  horizonAge: string;
  currentBalance: string;
  annualSalary: string;
  employeeContribPct: string;
  employeeContribFixed: string;
  irsBaseLimit: string;
  irsCatchUpLimit: string;
  tier1MatchPct: string;
  tier1CapPct: string;
  tier2MatchPct: string;
  tier2CapPct: string;
  annualSalaryGrowthPct: string;
  preRetirementReturnPct: string;
  inflationPct: string;
  postRetirementReturnPct: string;
  otherRetirementIncome: string;
};

function toFormStrings(input: SimulatorInput): FormStrings {
  return {
    currentAge: String(input.currentAge),
    retirementAge: String(input.retirementAge),
    horizonAge: String(input.horizonAge),
    currentBalance: String(input.currentBalance),
    annualSalary: String(input.annualSalary),
    employeeContribPct: String(input.employeeContribPct),
    employeeContribFixed: String(input.employeeContribFixed),
    irsBaseLimit: String(input.irsBaseLimit),
    irsCatchUpLimit: String(input.irsCatchUpLimit),
    tier1MatchPct: String(input.tier1MatchPct),
    tier1CapPct: String(input.tier1CapPct),
    tier2MatchPct: String(input.tier2MatchPct),
    tier2CapPct: String(input.tier2CapPct),
    annualSalaryGrowthPct: String(input.annualSalaryGrowthPct),
    preRetirementReturnPct: String(input.preRetirementReturnPct),
    inflationPct: String(input.inflationPct),
    postRetirementReturnPct: String(input.postRetirementReturnPct),
    otherRetirementIncome: String(input.otherRetirementIncome),
  };
}

function parseFinite(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  return Number(trimmed);
}

function fmtUsd(lang: AppProps['lang'], value: number, digits = 0): string {
  return formatNumber(lang, value, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtUsdCompact(lang: AppProps['lang'], value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${formatNumber(lang, abs / 1_000_000, {
      maximumFractionDigits: abs >= 10_000_000 ? 0 : 2,
    })}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${formatNumber(lang, abs / 1_000, {
      maximumFractionDigits: abs >= 100_000 ? 0 : 0,
    })}k`;
  }
  return fmtUsd(lang, value, 0);
}

function fmtRate(lang: AppProps['lang'], pct: number): string {
  return formatNumber(lang, pct / 100, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function getSwrColor(swrPct: number): string {
  return SWR_COLORS[swrPct] ?? PRIMARY_COLOR;
}

function TrajectoryChartSvg({
  lang,
  input,
  result,
  displayMode,
  ui,
}: {
  lang: AppProps['lang'];
  input: SimulatorInput;
  result: SimulationResult;
  displayMode: DisplayMode;
  ui: Record<string, string>;
}) {
  const isReal = displayMode === 'real';
  const width = 680;
  const height = 280;
  const padLeft = 64;
  const padRight = 22;
  const padTop = 32;
  const padBottom = 46;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const accumPoints: Array<{ age: number; val: number }> = [
    { age: input.currentAge, val: input.currentBalance },
    ...result.ledger
      .filter((row: LedgerRow) => row.phase === 'accumulation')
      .map((row: LedgerRow) => ({
        age: row.age,
        val: isReal ? row.endBalanceReal : row.endBalanceNominal,
      })),
  ];

  const allVals: number[] = [
    ...accumPoints.map((pt) => pt.val),
    ...result.primaryScenario.points.map((pt) => (isReal ? pt.balanceReal : pt.balanceNominal)),
    ...result.swrComparisons.flatMap((s: SwrScenarioResult) =>
      s.points.map((pt) => (isReal ? pt.balanceReal : pt.balanceNominal)),
    ),
  ];

  const rawMax = allVals.reduce((acc, v) => (v > acc ? v : acc), 1000);
  const maxVal = Math.max(1000, rawMax * 1.08);
  const minAge = input.currentAge;
  const maxAge = input.horizonAge;
  const ageSpan = Math.max(1, maxAge - minAge);

  const xScale = (age: number) => padLeft + ((age - minAge) / ageSpan) * innerW;
  const yScale = (v: number) => padTop + innerH - (Math.max(0, Math.min(maxVal, v)) / maxVal) * innerH;

  const buildPath = (pts: Array<{ age: number; val: number }>) =>
    pts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xScale(pt.age).toFixed(1)} ${yScale(pt.val).toFixed(1)}`).join(' ');

  const accumPath = buildPath(accumPoints);
  const retireX = xScale(input.retirementAge);
  const retireY = yScale(isReal ? result.retirementBalanceReal : result.retirementBalanceNominal);
  const accumAreaPath = `${accumPath} L ${retireX.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${xScale(minAge).toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

  const yTicks: number[] = [0, 0.25, 0.5, 0.75, 1];
  const tickCount = 6;
  const xStep = Math.max(1, Math.round(ageSpan / tickCount / 5) * 5 || Math.ceil(ageSpan / tickCount));
  const xTicks: number[] = [];
  for (let age = minAge; age < maxAge; age += xStep) {
    xTicks.push(age);
  }
  if (!xTicks.includes(maxAge)) xTicks.push(maxAge);

  const primaryMatchesPreset = SWR_COMPARISON_RATES.some(
    (r) => Math.abs(r - input.primarySwrPct) < 0.01,
  );

  return (
    <svg
      role="img"
      aria-label={ui.chartSvgAria}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        overflow: 'visible',
        direction: 'ltr',
      }}
    >
      {yTicks.map((t) => {
        const y = yScale(maxVal * t);
        return (
          <g key={t}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y}
              y2={y}
              stroke="currentColor"
              strokeOpacity={t === 0 ? 0.25 : 0.1}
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

      {xTicks.map((age) => (
        <text
          key={age}
          x={xScale(age)}
          y={height - padBottom + 18}
          textAnchor="middle"
          fontSize={11}
          fill="currentColor"
          opacity={0.72}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {age}
        </text>
      ))}

      <text
        x={padLeft + innerW / 2}
        y={height - 8}
        textAnchor="middle"
        fontSize={11}
        fill="currentColor"
        opacity={0.75}
      >
        {ui.chartAxisAge}
      </text>

      {/* Accumulation area fill */}
      <path d={accumAreaPath} fill={ACCUM_COLOR} fillOpacity={0.1} />

      {/* Retirement marker */}
      <line
        x1={retireX}
        x2={retireX}
        y1={padTop - 4}
        y2={padTop + innerH}
        stroke="currentColor"
        strokeOpacity={0.4}
        strokeWidth={1.5}
        strokeDasharray="5 4"
      />
      <text
        x={retireX}
        y={padTop - 10}
        textAnchor="middle"
        fontSize={11}
        fontWeight={600}
        fill="currentColor"
        opacity={0.9}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {ui.chartRetireMarker} ({input.retirementAge})
      </text>

      {/* Multi-SWR comparison fan lines */}
      {result.swrComparisons.map((scenario: SwrScenarioResult) => {
        const isActive = Math.abs(scenario.swrPct - input.primarySwrPct) < 0.01;
        const pts = scenario.points.map((pt) => ({
          age: pt.age,
          val: isReal ? pt.balanceReal : pt.balanceNominal,
        }));
        return (
          <path
            key={scenario.swrPct}
            d={buildPath(pts)}
            fill="none"
            stroke={getSwrColor(scenario.swrPct)}
            strokeWidth={isActive ? 3 : 1.75}
            strokeOpacity={isActive ? 1 : 0.72}
            strokeDasharray={isActive ? undefined : '5 3'}
          />
        );
      })}

      {/* Custom primary SWR line if not one of the 4 preset rates */}
      {!primaryMatchesPreset && (
        <path
          d={buildPath(
            result.primaryScenario.points.map((pt) => ({
              age: pt.age,
              val: isReal ? pt.balanceReal : pt.balanceNominal,
            })),
          )}
          fill="none"
          stroke={PRIMARY_COLOR}
          strokeWidth={3}
        />
      )}

      {/* Accumulation line */}
      <path d={accumPath} fill="none" stroke={ACCUM_COLOR} strokeWidth={2.75} />

      {/* Retirement point dot */}
      <circle
        cx={retireX}
        cy={retireY}
        r={5}
        fill={ACCUM_COLOR}
        stroke="#ffffff"
        strokeWidth={1.75}
      />
    </svg>
  );
}

function BreakdownBarSvg({
  segments,
  total,
  ariaLabel,
}: {
  segments: Array<{ key: string; value: number; color: string }>;
  total: number;
  ariaLabel: string;
}) {
  const safeTotal = Math.max(1, total);
  let cursor = 0;
  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox="0 0 600 28"
      style={{
        width: '100%',
        height: '28px',
        display: 'block',
        borderRadius: '8px',
        overflow: 'hidden',
        direction: 'ltr',
      }}
    >
      <rect x={0} y={0} width={600} height={28} fill="currentColor" fillOpacity={0.08} />
      {segments.map((seg) => {
        const w = (Math.max(0, seg.value) / safeTotal) * 600;
        const x = cursor;
        cursor += w;
        if (w <= 0) return null;
        return <rect key={seg.key} x={x} y={0} width={w} height={28} fill={seg.color} />;
      })}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;

  const [activePreset, setActivePreset] = useState<PresetId>('balanced');
  const [input, setInput] = useState<SimulatorInput>(DEFAULT_INPUT);
  const [form, setForm] = useState<FormStrings>(() => toFormStrings(DEFAULT_INPUT));
  const [displayMode, setDisplayMode] = useState<DisplayMode>('real');
  const [showLedger, setShowLedger] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('all');

  const errors = useMemo(() => validateInput(input), [input]);
  const isValid = errors.length === 0;

  const result = useMemo(
    () => (isValid ? simulateRetirement(input) : null),
    [input, isValid],
  );

  const applyPreset = (presetId: PresetId) => {
    const next: SimulatorInput = { ...DEFAULT_INPUT, ...PRESETS[presetId] };
    setActivePreset(presetId);
    setInput(next);
    setForm(toFormStrings(next));
  };

  const updateField = (key: keyof FormStrings, raw: string) => {
    setForm((prev) => ({ ...prev, [key]: raw }));
    setInput((prev) => ({ ...prev, [key]: parseFinite(raw) }));
  };

  const isReal = displayMode === 'real';

  const summaryText = useMemo(() => {
    if (!result) return '';
    return buildTextSummary(
      input,
      result,
      displayMode,
      {
        title: ui.chartHeading,
        displayMode: ui.displayModeLabel,
        modeNominal: ui.modeNominal,
        modeReal: ui.modeReal,
        ages: `${ui.currentAgeLabel} / ${ui.retirementAgeLabel} / ${ui.horizonAgeLabel}`,
        retirementBalance: ui.kpiRetirementBalance,
        primarySwr: ui.primarySwrLabel,
        annualWithdrawal: ui.kpiSafeAnnual,
        monthlyWithdrawal: ui.kpiSafeMonthly,
        totalMonthlyIncome: ui.kpiTotalMonthly,
        horizonBalance: ui.kpiHorizonBalance,
        depletionAge: ui.matrixDepletion,
        lastsFullHorizon: ui.statusLastsFull,
        matrixHeading: ui.matrixHeading,
        disclaimer: `${ui.disclaimerTitle}: ${ui.disclaimerBody}`,
      },
      (v) => fmtUsd(lang, v, 0),
    );
  }, [displayMode, input, lang, result, ui]);

  const csvText = useMemo(() => {
    if (!result) return '';
    return buildCsvReport(result, displayMode, {
      year: ui.colYear,
      age: ui.colAge,
      phase: ui.colPhase,
      phaseAccumulation: ui.phaseAccumulation,
      phaseRetirement: ui.phaseRetirement,
      salary: ui.colSalary,
      employeeContrib: ui.colEmployee,
      employerMatch: ui.colMatch,
      irsLimit: ui.colIrsLimit,
      withdrawal: ui.colWithdrawal,
      otherIncome: ui.colOtherIncome,
      growth: ui.colGrowth,
      endBalance: ui.colEndBalance,
    });
  }, [displayMode, result, ui]);

  const filteredLedger: LedgerRow[] = useMemo(() => {
    if (!result) return [];
    if (ledgerFilter === 'all') return result.ledger;
    return result.ledger.filter((row: LedgerRow) => row.phase === ledgerFilter);
  }, [ledgerFilter, result]);

  const breakdownSegments = useMemo(() => {
    if (!result) return [];
    const b = result.breakdown;
    return [
      {
        key: 'starting',
        label: ui.breakdownStarting,
        value: isReal ? b.startingBalanceReal : b.startingBalanceNominal,
        color: BREAKDOWN_COLORS.starting,
      },
      {
        key: 'employee',
        label: ui.breakdownEmployee,
        value: isReal ? b.employeeTotalReal : b.employeeTotalNominal,
        color: BREAKDOWN_COLORS.employee,
      },
      {
        key: 'employer',
        label: ui.breakdownEmployer,
        value: isReal ? b.employerTotalReal : b.employerTotalNominal,
        color: BREAKDOWN_COLORS.employer,
      },
      {
        key: 'growth',
        label: ui.breakdownGrowth,
        value: isReal ? b.investmentGrowthReal : b.investmentGrowthNominal,
        color: BREAKDOWN_COLORS.growth,
      },
    ];
  }, [isReal, result, ui]);

  const breakdownTotal = useMemo(() => {
    const vals: number[] = breakdownSegments.map((s) => Math.max(0, s.value));
    return vals.reduce((acc, v) => acc + v, 0);
  }, [breakdownSegments]);

  const primaryMatchesPreset = SWR_COMPARISON_RATES.some(
    (r) => Math.abs(r - input.primarySwrPct) < 0.01,
  );

  return (
    <div className="stack" dir={dir}>
      {/* Preset & Display Mode Bar */}
      <section className="panel stack">
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.75rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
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

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <div
              role="tablist"
              aria-label={ui.displayModeLabel}
              className="actions"
              style={{ gap: '0.35rem', flexWrap: 'wrap' }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={displayMode === 'real'}
                className={`btn ${displayMode === 'real' ? 'primary' : ''}`}
                onClick={() => setDisplayMode('real')}
              >
                {ui.modeReal}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={displayMode === 'nominal'}
                className={`btn ${displayMode === 'nominal' ? 'primary' : ''}`}
                onClick={() => setDisplayMode('nominal')}
              >
                {ui.modeNominal}
              </button>
            </div>
            <button type="button" className="btn" onClick={() => applyPreset(activePreset)}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetDefaults}
            </button>
          </div>
        </div>
      </section>

      {errors.length > 0 && (
        <div className="panel" role="alert" style={{ borderColor: 'var(--bad, #dc2626)' }}>
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start', alignItems: 'center' }}>
            <IconAlertTriangle size={18} aria-hidden />
            <strong>{ui.fixErrorsTitle}</strong>
          </div>
          <ul style={{ margin: '0.5rem 0 0', paddingInlineStart: '1.25rem' }}>
            {errors.map((errKey) => (
              <li key={errKey}>{ui[errKey]}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main Split Workbench */}
      <div className="split">
        {/* Left: Inputs */}
        <div className="stack">
          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconAdjustments size={19} aria-hidden />
              {ui.accumulationHeading}
            </h2>

            <div className="pair">
              <label htmlFor={`${uid}-cur-age`}>
                <span>{ui.currentAgeLabel}</span>
                <input
                  id={`${uid}-cur-age`}
                  type="number"
                  min={BOUNDS.minCurrentAge}
                  max={BOUNDS.maxCurrentAge}
                  step={1}
                  value={form.currentAge}
                  onChange={(e) => updateField('currentAge', e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-ret-age`}>
                <span>{ui.retirementAgeLabel}</span>
                <input
                  id={`${uid}-ret-age`}
                  type="number"
                  min={BOUNDS.minRetirementAge}
                  max={BOUNDS.maxRetirementAge}
                  step={1}
                  value={form.retirementAge}
                  onChange={(e) => updateField('retirementAge', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-horizon-age`}>
                <span>{ui.horizonAgeLabel}</span>
                <input
                  id={`${uid}-horizon-age`}
                  type="number"
                  min={BOUNDS.minHorizonAge}
                  max={BOUNDS.maxHorizonAge}
                  step={1}
                  value={form.horizonAge}
                  onChange={(e) => updateField('horizonAge', e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-balance`}>
                <span>{ui.currentBalanceLabel}</span>
                <input
                  id={`${uid}-balance`}
                  type="number"
                  min={BOUNDS.minBalance}
                  max={BOUNDS.maxBalance}
                  step={1000}
                  value={form.currentBalance}
                  onChange={(e) => updateField('currentBalance', e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label htmlFor={`${uid}-salary`}>
                <span>{ui.annualSalaryLabel}</span>
                <input
                  id={`${uid}-salary`}
                  type="number"
                  min={BOUNDS.minSalary}
                  max={BOUNDS.maxSalary}
                  step={1000}
                  value={form.annualSalary}
                  onChange={(e) => updateField('annualSalary', e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-contrib-mode`}>
                <span>{ui.contribModeLabel}</span>
                <select
                  id={`${uid}-contrib-mode`}
                  value={input.contributionMode}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      contributionMode: e.target.value as ContributionMode,
                    }))
                  }
                >
                  <option value="percent">{ui.contribModePercent}</option>
                  <option value="fixed">{ui.contribModeFixed}</option>
                </select>
              </label>
            </div>

            {input.contributionMode === 'percent' ? (
              <label htmlFor={`${uid}-contrib-pct`}>
                <span>{ui.contribPctLabel}</span>
                <input
                  id={`${uid}-contrib-pct`}
                  type="number"
                  min={BOUNDS.minContribPct}
                  max={BOUNDS.maxContribPct}
                  step={0.5}
                  value={form.employeeContribPct}
                  onChange={(e) => updateField('employeeContribPct', e.target.value)}
                />
              </label>
            ) : (
              <label htmlFor={`${uid}-contrib-fixed`}>
                <span>{ui.contribFixedLabel}</span>
                <input
                  id={`${uid}-contrib-fixed`}
                  type="number"
                  min={BOUNDS.minContribFixed}
                  max={BOUNDS.maxContribFixed}
                  step={500}
                  value={form.employeeContribFixed}
                  onChange={(e) => updateField('employeeContribFixed', e.target.value)}
                />
                <span className="meta">{ui.contribFixedHint}</span>
              </label>
            )}

            <div
              className="stack"
              style={{
                gap: '0.6rem',
                padding: '0.75rem',
                borderRadius: '0.6rem',
                border: '1px solid var(--border, rgba(125,125,125,0.25))',
              }}
            >
              <label
                htmlFor={`${uid}-apply-irs`}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}
              >
                <input
                  id={`${uid}-apply-irs`}
                  type="checkbox"
                  checked={input.applyIrsLimit}
                  onChange={(e) =>
                    setInput((prev) => ({ ...prev, applyIrsLimit: e.target.checked }))
                  }
                />
                <strong>{ui.applyIrsLimitLabel}</strong>
              </label>

              <div className="pair">
                <label htmlFor={`${uid}-irs-base`}>
                  <span>{ui.irsBaseLimitLabel}</span>
                  <input
                    id={`${uid}-irs-base`}
                    type="number"
                    min={BOUNDS.minIrsLimit}
                    max={BOUNDS.maxIrsLimit}
                    step={500}
                    disabled={!input.applyIrsLimit}
                    value={form.irsBaseLimit}
                    onChange={(e) => updateField('irsBaseLimit', e.target.value)}
                  />
                </label>

                <label htmlFor={`${uid}-irs-catchup`}>
                  <span>{ui.irsCatchUpLimitLabel}</span>
                  <input
                    id={`${uid}-irs-catchup`}
                    type="number"
                    min={BOUNDS.minCatchUpLimit}
                    max={BOUNDS.maxCatchUpLimit}
                    step={500}
                    disabled={!input.applyIrsLimit}
                    value={form.irsCatchUpLimit}
                    onChange={(e) => updateField('irsCatchUpLimit', e.target.value)}
                  />
                </label>
              </div>
              <span className="meta">{ui.irsNote}</span>
            </div>

            <div className="stack" style={{ gap: '0.5rem' }}>
              <strong style={{ fontSize: '0.95rem' }}>{ui.matchHeading}</strong>
              <div className="pair">
                <label htmlFor={`${uid}-t1-match`}>
                  <span>{ui.tier1MatchPctLabel}</span>
                  <input
                    id={`${uid}-t1-match`}
                    type="number"
                    min={BOUNDS.minMatchPct}
                    max={BOUNDS.maxMatchPct}
                    step={5}
                    value={form.tier1MatchPct}
                    onChange={(e) => updateField('tier1MatchPct', e.target.value)}
                  />
                </label>
                <label htmlFor={`${uid}-t1-cap`}>
                  <span>{ui.tier1CapPctLabel}</span>
                  <input
                    id={`${uid}-t1-cap`}
                    type="number"
                    min={BOUNDS.minMatchCapPct}
                    max={BOUNDS.maxMatchCapPct}
                    step={0.5}
                    value={form.tier1CapPct}
                    onChange={(e) => updateField('tier1CapPct', e.target.value)}
                  />
                </label>
              </div>
              <div className="pair">
                <label htmlFor={`${uid}-t2-match`}>
                  <span>{ui.tier2MatchPctLabel}</span>
                  <input
                    id={`${uid}-t2-match`}
                    type="number"
                    min={BOUNDS.minMatchPct}
                    max={BOUNDS.maxMatchPct}
                    step={5}
                    value={form.tier2MatchPct}
                    onChange={(e) => updateField('tier2MatchPct', e.target.value)}
                  />
                </label>
                <label htmlFor={`${uid}-t2-cap`}>
                  <span>{ui.tier2CapPctLabel}</span>
                  <input
                    id={`${uid}-t2-cap`}
                    type="number"
                    min={BOUNDS.minMatchCapPct}
                    max={BOUNDS.maxMatchCapPct}
                    step={0.5}
                    value={form.tier2CapPct}
                    onChange={(e) => updateField('tier2CapPct', e.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="stack" style={{ gap: '0.5rem' }}>
              <strong style={{ fontSize: '0.95rem' }}>{ui.growthAssumptionsHeading}</strong>
              <div className="pair">
                <label htmlFor={`${uid}-sal-growth`}>
                  <span>{ui.salaryGrowthLabel}</span>
                  <input
                    id={`${uid}-sal-growth`}
                    type="number"
                    min={BOUNDS.minSalaryGrowthPct}
                    max={BOUNDS.maxSalaryGrowthPct}
                    step={0.25}
                    value={form.annualSalaryGrowthPct}
                    onChange={(e) => updateField('annualSalaryGrowthPct', e.target.value)}
                  />
                </label>
                <label htmlFor={`${uid}-pre-ret`}>
                  <span>{ui.preReturnLabel}</span>
                  <input
                    id={`${uid}-pre-ret`}
                    type="number"
                    min={BOUNDS.minReturnPct}
                    max={BOUNDS.maxReturnPct}
                    step={0.25}
                    value={form.preRetirementReturnPct}
                    onChange={(e) => updateField('preRetirementReturnPct', e.target.value)}
                  />
                </label>
              </div>
              <label htmlFor={`${uid}-inflation`}>
                <span>{ui.inflationLabel}</span>
                <input
                  id={`${uid}-inflation`}
                  type="number"
                  min={BOUNDS.minInflationPct}
                  max={BOUNDS.maxInflationPct}
                  step={0.25}
                  value={form.inflationPct}
                  onChange={(e) => updateField('inflationPct', e.target.value)}
                />
              </label>
            </div>
          </section>

          <section className="panel stack">
            <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <IconCalculator size={19} aria-hidden />
              {ui.decumulationHeading}
            </h2>

            <div className="pair">
              <label htmlFor={`${uid}-post-ret`}>
                <span>{ui.postReturnLabel}</span>
                <input
                  id={`${uid}-post-ret`}
                  type="number"
                  min={BOUNDS.minReturnPct}
                  max={BOUNDS.maxReturnPct}
                  step={0.25}
                  value={form.postRetirementReturnPct}
                  onChange={(e) => updateField('postRetirementReturnPct', e.target.value)}
                />
              </label>

              <label htmlFor={`${uid}-other-inc`}>
                <span>{ui.otherIncomeLabel}</span>
                <input
                  id={`${uid}-other-inc`}
                  type="number"
                  min={BOUNDS.minOtherIncome}
                  max={BOUNDS.maxOtherIncome}
                  step={500}
                  value={form.otherRetirementIncome}
                  onChange={(e) => updateField('otherRetirementIncome', e.target.value)}
                />
                <span className="meta">{ui.otherIncomeHint}</span>
              </label>
            </div>

            <Range
              label={ui.primarySwrLabel}
              value={input.primarySwrPct}
              min={BOUNDS.minPrimarySwrPct}
              max={BOUNDS.maxPrimarySwrPct}
              step={0.1}
              unit="%"
              onChange={(v) => setInput((prev) => ({ ...prev, primarySwrPct: v }))}
            />
          </section>
        </div>

        {/* Right: Results & Visualizations */}
        <div className="stack">
          {result && (
            <>
              {/* Smart Alerts (IRS Cap / Unclaimed Match / Catch-Up) */}
              {(result.firstYearWasCapped ||
                result.firstYearUnclaimedMatch > 1 ||
                result.yearsWithCatchUp > 0) && (
                <section className="panel stack" style={{ gap: '0.5rem' }}>
                  {result.firstYearWasCapped && (
                    <div
                      style={{
                        display: 'flex',
                        gap: '0.5rem',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        fontSize: '0.92rem',
                      }}
                    >
                      <IconInfoCircle size={17} aria-hidden />
                      <span>
                        <strong>{ui.irsCappedBadge}</strong> (
                        <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {fmtUsd(lang, result.firstYearIrsLimit)}
                        </span>
                        )
                      </span>
                    </div>
                  )}
                  {result.firstYearUnclaimedMatch > 1 && (
                    <div
                      style={{
                        display: 'flex',
                        gap: '0.5rem',
                        alignItems: 'flex-start',
                        fontSize: '0.92rem',
                        color: 'var(--bad, #b45309)',
                      }}
                    >
                      <IconAlertTriangle size={17} aria-hidden style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>
                        <strong>{ui.unclaimedMatchAlert}</strong>{' '}
                        <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {fmtUsd(lang, result.firstYearUnclaimedMatch)}
                        </span>{' '}
                        — {ui.unclaimedMatchHint}
                      </span>
                    </div>
                  )}
                  {result.yearsWithCatchUp > 0 && input.applyIrsLimit && (
                    <div
                      className="meta"
                      style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center' }}
                    >
                      <IconCircleCheck size={16} aria-hidden />
                      <span>
                        {ui.catchUpSummary}{' '}
                        <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {result.yearsWithCatchUp} {ui.yearsUnit}
                        </strong>
                      </span>
                    </div>
                  )}
                </section>
              )}

              {/* Primary KPI Grid */}
              <section
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                  gap: '0.75rem',
                }}
              >
                <div className="panel stack" style={{ gap: '0.25rem' }}>
                  <span className="meta">{ui.kpiRetirementBalance}</span>
                  <div className="stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtUsd(
                      lang,
                      isReal ? result.retirementBalanceReal : result.retirementBalanceNominal,
                    )}
                  </div>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.retirementAgeLabel}: {input.retirementAge}
                  </span>
                </div>

                <div className="panel stack" style={{ gap: '0.25rem' }}>
                  <span className="meta">{ui.kpiSafeMonthly}</span>
                  <div className="stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtUsd(
                      lang,
                      isReal
                        ? result.primaryScenario.initialMonthlyWithdrawalReal
                        : result.primaryScenario.initialMonthlyWithdrawalNominal,
                    )}
                  </div>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtRate(lang, input.primarySwrPct)} ·{' '}
                    {fmtUsd(
                      lang,
                      isReal
                        ? result.primaryScenario.initialAnnualWithdrawalReal
                        : result.primaryScenario.initialAnnualWithdrawalNominal,
                    )}
                  </span>
                </div>

                <div className="panel stack" style={{ gap: '0.25rem' }}>
                  <span className="meta">{ui.kpiTotalMonthly}</span>
                  <div className="stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtUsd(
                      lang,
                      isReal
                        ? result.primaryScenario.totalFirstYearMonthlyIncomeReal
                        : result.primaryScenario.totalFirstYearMonthlyIncomeNominal,
                    )}
                  </div>
                  <span className="meta">{isReal ? ui.modeReal : ui.modeNominal}</span>
                </div>

                <div className="panel stack" style={{ gap: '0.25rem' }}>
                  <span className="meta">{ui.kpiHorizonBalance}</span>
                  <div className="stat" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtUsd(
                      lang,
                      isReal
                        ? result.primaryScenario.horizonBalanceReal
                        : result.primaryScenario.horizonBalanceNominal,
                    )}
                  </div>
                  <span
                    className="meta"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      color: result.primaryScenario.lastsFullHorizon
                        ? '#15803d'
                        : '#b45309',
                    }}
                  >
                    {result.primaryScenario.lastsFullHorizon ? (
                      <>
                        <IconCircleCheck size={15} aria-hidden />
                        {ui.statusLastsFull}
                      </>
                    ) : (
                      <>
                        <IconAlertTriangle size={15} aria-hidden />
                        {ui.statusDepletesAt} {result.primaryScenario.depletionAge}
                      </>
                    )}
                  </span>
                </div>
              </section>

              {/* Lifetime Portfolio Trajectory Chart */}
              <section className="panel stack">
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <h2 style={{ margin: 0 }}>{ui.chartHeading}</h2>
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.chartSubtitle}
                  </p>
                </div>

                <TrajectoryChartSvg
                  lang={lang}
                  input={input}
                  result={result}
                  displayMode={displayMode}
                  ui={ui}
                />

                <div
                  className="row"
                  style={{
                    flexWrap: 'wrap',
                    gap: '0.65rem 1rem',
                    justifyContent: 'flex-start',
                    fontSize: '0.85rem',
                  }}
                >
                  {SWR_COMPARISON_RATES.map((rate) => {
                    const isActive = Math.abs(rate - input.primarySwrPct) < 0.01;
                    return (
                      <span
                        key={rate}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          fontWeight: isActive ? 700 : 400,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        <span
                          aria-hidden
                          style={{
                            width: 14,
                            height: isActive ? 4 : 3,
                            borderRadius: 2,
                            background: getSwrColor(rate),
                            display: 'inline-block',
                          }}
                        />
                        {fmtRate(lang, rate)}
                      </span>
                    );
                  })}
                  {!primaryMatchesPreset && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      <span
                        aria-hidden
                        style={{
                          width: 14,
                          height: 4,
                          borderRadius: 2,
                          background: PRIMARY_COLOR,
                          display: 'inline-block',
                        }}
                      />
                      {ui.chartLegendPrimary} ({fmtRate(lang, input.primarySwrPct)})
                    </span>
                  )}
                </div>
              </section>

              {/* 4-Rate Safe Withdrawal Comparison Matrix */}
              <section className="panel stack">
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <h2 style={{ margin: 0 }}>{ui.matrixHeading}</h2>
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.matrixSubtitle}
                  </p>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
                    gap: '0.7rem',
                  }}
                >
                  {result.swrComparisons.map((scenario: SwrScenarioResult) => {
                    const isSelected = Math.abs(scenario.swrPct - input.primarySwrPct) < 0.01;
                    const color = getSwrColor(scenario.swrPct);
                    const annW = isReal
                      ? scenario.initialAnnualWithdrawalReal
                      : scenario.initialAnnualWithdrawalNominal;
                    const moW = isReal
                      ? scenario.initialMonthlyWithdrawalReal
                      : scenario.initialMonthlyWithdrawalNominal;
                    const totMo = isReal
                      ? scenario.totalFirstYearMonthlyIncomeReal
                      : scenario.totalFirstYearMonthlyIncomeNominal;
                    const peak = isReal ? scenario.peakBalanceReal : scenario.peakBalanceNominal;
                    const endBal = isReal
                      ? scenario.horizonBalanceReal
                      : scenario.horizonBalanceNominal;

                    return (
                      <button
                        key={scenario.swrPct}
                        type="button"
                        onClick={() =>
                          setInput((prev) => ({ ...prev, primarySwrPct: scenario.swrPct }))
                        }
                        aria-pressed={isSelected}
                        className="panel stack"
                        style={{
                          gap: '0.45rem',
                          textAlign: 'start',
                          cursor: 'pointer',
                          borderWidth: isSelected ? 2 : 1,
                          borderColor: isSelected ? color : undefined,
                          padding: '0.85rem',
                          background: isSelected ? 'var(--panel, transparent)' : undefined,
                        }}
                      >
                        <div
                          className="row"
                          style={{
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '0.4rem',
                            width: '100%',
                          }}
                        >
                          <strong
                            style={{
                              fontSize: '1.15rem',
                              color,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {fmtRate(lang, scenario.swrPct)}
                          </strong>
                          {isSelected && (
                            <span
                              className="meta"
                              style={{ fontWeight: 600, color }}
                            >
                              {ui.matrixSelected}
                            </span>
                          )}
                        </div>

                        <div className="stack" style={{ gap: '0.2rem', fontSize: '0.88rem' }}>
                          <div className="row" style={{ justifyContent: 'space-between', gap: '0.4rem' }}>
                            <span className="meta">{ui.matrixMonthlyIncome}</span>
                            <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {fmtUsd(lang, moW)}
                            </strong>
                          </div>
                          <div className="row" style={{ justifyContent: 'space-between', gap: '0.4rem' }}>
                            <span className="meta">{ui.matrixAnnualIncome}</span>
                            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {fmtUsd(lang, annW)}
                            </span>
                          </div>
                          <div className="row" style={{ justifyContent: 'space-between', gap: '0.4rem' }}>
                            <span className="meta">{ui.matrixTotalMonthly}</span>
                            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {fmtUsd(lang, totMo)}
                            </span>
                          </div>
                          <div className="row" style={{ justifyContent: 'space-between', gap: '0.4rem' }}>
                            <span className="meta">{ui.matrixPeak}</span>
                            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {fmtUsdCompact(lang, peak)}
                            </span>
                          </div>
                          <div className="row" style={{ justifyContent: 'space-between', gap: '0.4rem' }}>
                            <span className="meta">{ui.matrixHorizon}</span>
                            <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {fmtUsdCompact(lang, endBal)}
                            </strong>
                          </div>
                        </div>

                        <div
                          className="meta"
                          style={{
                            marginTop: '0.15rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            color: scenario.lastsFullHorizon ? '#15803d' : '#b45309',
                            fontWeight: 600,
                          }}
                        >
                          {scenario.lastsFullHorizon ? (
                            <>
                              <IconCircleCheck size={14} aria-hidden />
                              {ui.statusLastsFull}
                            </>
                          ) : (
                            <>
                              <IconAlertTriangle size={14} aria-hidden />
                              {ui.statusDepletesAt} {scenario.depletionAge}
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Contribution Source Breakdown */}
              <section className="panel stack">
                <div className="stack" style={{ gap: '0.2rem' }}>
                  <h2 style={{ margin: 0 }}>{ui.breakdownHeading}</h2>
                  <p className="meta" style={{ margin: 0 }}>
                    {ui.breakdownSubtitle}
                  </p>
                </div>

                <BreakdownBarSvg
                  segments={breakdownSegments}
                  total={breakdownTotal}
                  ariaLabel={ui.breakdownSvgAria}
                />

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                    gap: '0.6rem',
                  }}
                >
                  {breakdownSegments.map((seg) => {
                    const share = breakdownTotal > 0 ? Math.max(0, seg.value) / breakdownTotal : 0;
                    return (
                      <div key={seg.key} className="stack" style={{ gap: '0.15rem' }}>
                        <span
                          className="meta"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                        >
                          <span
                            aria-hidden
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: '50%',
                              background: seg.color,
                              display: 'inline-block',
                              flexShrink: 0,
                            }}
                          />
                          {seg.label}
                        </span>
                        <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {fmtUsd(lang, seg.value)}
                        </strong>
                        <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatPercent(lang, share)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Export & Summary */}
              <section className="panel stack">
                <h2 style={{ margin: 0 }}>{ui.exportHeading}</h2>
                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <Copy text={summaryText} common={common}>
                    {ui.copySummary}
                  </Copy>
                  <Download
                    common={common}
                    text={csvText}
                    name={`retirement-swr-${input.currentAge}-${input.retirementAge}-${input.horizonAge}.csv`}
                    type="text/csv"
                  />
                </div>
                <pre
                  dir="ltr"
                  className="output"
                  style={{
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                    fontSize: '0.84rem',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {summaryText}
                </pre>
              </section>

              {/* Expandable Year-by-Year Ledger */}
              <section className="panel stack">
                <div
                  className="row"
                  style={{
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.6rem',
                  }}
                >
                  <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                    <IconTable size={19} aria-hidden />
                    {ui.ledgerHeading}
                  </h2>
                  <button
                    type="button"
                    className="btn"
                    aria-expanded={showLedger}
                    onClick={() => setShowLedger((prev) => !prev)}
                  >
                    {showLedger ? ui.ledgerHide : ui.ledgerShow}
                  </button>
                </div>

                {showLedger && (
                  <>
                    <div className="actions" style={{ flexWrap: 'wrap', gap: '0.4rem' }}>
                      {(['all', 'accumulation', 'retirement'] as LedgerFilter[]).map((f) => (
                        <button
                          key={f}
                          type="button"
                          className={`btn ${ledgerFilter === f ? 'primary' : ''}`}
                          aria-pressed={ledgerFilter === f}
                          onClick={() => setLedgerFilter(f)}
                        >
                          {f === 'all'
                            ? ui.ledgerFilterAll
                            : f === 'accumulation'
                              ? ui.ledgerFilterAccum
                              : ui.ledgerFilterRetire}
                        </button>
                      ))}
                    </div>

                    <div className="table-scroll">
                      <table style={{ fontVariantNumeric: 'tabular-nums' }}>
                        <thead>
                          <tr>
                            <th>{ui.colYear}</th>
                            <th>{ui.colAge}</th>
                            <th>{ui.colPhase}</th>
                            <th>{ui.colSalary}</th>
                            <th>{ui.colEmployee}</th>
                            <th>{ui.colMatch}</th>
                            <th>{ui.colWithdrawal}</th>
                            <th>{ui.colOtherIncome}</th>
                            <th>{ui.colGrowth}</th>
                            <th>{ui.colEndBalance}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredLedger.map((row: LedgerRow) => (
                            <tr key={row.yearIndex}>
                              <td>{row.yearIndex}</td>
                              <td>
                                {row.age}
                                {row.phase === 'accumulation' && row.isCatchUpYear && (
                                  <span className="meta"> ({ui.catchUpTag})</span>
                                )}
                              </td>
                              <td>
                                {row.phase === 'accumulation'
                                  ? ui.phaseAccumulation
                                  : ui.phaseRetirement}
                              </td>
                              <td>
                                {row.phase === 'accumulation'
                                  ? fmtUsd(lang, isReal ? row.salaryReal : row.salaryNominal)
                                  : '—'}
                              </td>
                              <td>
                                {row.phase === 'accumulation'
                                  ? fmtUsd(
                                      lang,
                                      isReal ? row.employeeContribReal : row.employeeContribNominal,
                                    )
                                  : '—'}
                                {row.phase === 'accumulation' && row.wasIrsCapped && (
                                  <span className="meta"> ({ui.cappedTag})</span>
                                )}
                              </td>
                              <td>
                                {row.phase === 'accumulation'
                                  ? fmtUsd(
                                      lang,
                                      isReal ? row.employerMatchReal : row.employerMatchNominal,
                                    )
                                  : '—'}
                              </td>
                              <td>
                                {row.phase === 'retirement'
                                  ? fmtUsd(
                                      lang,
                                      isReal ? row.withdrawalReal : row.withdrawalNominal,
                                    )
                                  : '—'}
                              </td>
                              <td>
                                {row.phase === 'retirement'
                                  ? fmtUsd(
                                      lang,
                                      isReal ? row.otherIncomeReal : row.otherIncomeNominal,
                                    )
                                  : '—'}
                              </td>
                              <td>
                                {fmtUsd(lang, isReal ? row.growthReal : row.growthNominal)}
                              </td>
                              <td>
                                <strong>
                                  {fmtUsd(lang, isReal ? row.endBalanceReal : row.endBalanceNominal)}
                                </strong>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            </>
          )}

          {/* Non-financial-advice disclaimer */}
          <section className="panel stack" style={{ gap: '0.3rem' }}>
            <div className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start', alignItems: 'center' }}>
              <IconInfoCircle size={17} aria-hidden />
              <strong>{ui.disclaimerTitle}</strong>
            </div>
            <p className="meta" style={{ margin: 0 }}>
              {ui.disclaimerBody}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
