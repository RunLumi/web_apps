import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  ACCELERATION_TYPES,
  buildDilutionChartGeometry,
  buildOfferSummaryText,
  buildVestingChartGeometry,
  buildVestingCsv,
  CURRENCIES,
  CURRENCY_SYMBOLS,
  DEFAULT_INPUT,
  LIMITS,
  simulateEquity,
  VESTING_SCHEDULES,
  type AccelerationType,
  type CurrencyCode,
  type DilutionStage,
  type EquityInput,
  type FundingRoundInput,
  type VestingPoint,
  type VestingSchedule,
} from './equity';

type EditableRound = {
  id: string;
  name: string;
  preMoneyValuation: string;
  amountRaised: string;
  poolRefreshPct: string;
};

type FormState = {
  currency: CurrencyCode;
  grantedShares: string;
  totalCompanyShares: string;
  strikePrice: string;
  currentSharePrice: string;
  vestingMonths: string;
  cliffMonths: string;
  vestingSchedule: VestingSchedule;
  acceleration: AccelerationType;
  annualBaseSalary: string;
  targetExitValuation: string;
  liquidationPrefMultiple: string;
  rounds: EditableRound[];
};

function toEditableRounds(rounds: readonly FundingRoundInput[]): EditableRound[] {
  return rounds.map((r) => ({
    id: r.id,
    name: r.name,
    preMoneyValuation: String(r.preMoneyValuation),
    amountRaised: String(r.amountRaised),
    poolRefreshPct: String(r.poolRefreshPct),
  }));
}

function toFormState(input: EquityInput): FormState {
  return {
    currency: input.currency,
    grantedShares: String(input.grantedShares),
    totalCompanyShares: String(input.totalCompanyShares),
    strikePrice: String(input.strikePrice),
    currentSharePrice: String(input.currentSharePrice),
    vestingMonths: String(input.vestingMonths),
    cliffMonths: String(input.cliffMonths),
    vestingSchedule: input.vestingSchedule,
    acceleration: input.acceleration,
    annualBaseSalary: String(input.annualBaseSalary),
    targetExitValuation: String(input.targetExitValuation),
    liquidationPrefMultiple: String(input.liquidationPrefMultiple),
    rounds: toEditableRounds(input.rounds),
  };
}

function parseField(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toEquityInput(form: FormState): EquityInput {
  return {
    currency: form.currency,
    grantedShares: parseField(form.grantedShares),
    totalCompanyShares: parseField(form.totalCompanyShares),
    strikePrice: parseField(form.strikePrice),
    currentSharePrice: parseField(form.currentSharePrice),
    vestingMonths: parseField(form.vestingMonths),
    cliffMonths: parseField(form.cliffMonths),
    vestingSchedule: form.vestingSchedule,
    acceleration: form.acceleration,
    annualBaseSalary: parseField(form.annualBaseSalary),
    targetExitValuation: parseField(form.targetExitValuation),
    liquidationPrefMultiple: parseField(form.liquidationPrefMultiple),
    rounds: form.rounds.map((r) => ({
      id: r.id,
      name: r.name,
      preMoneyValuation: parseField(r.preMoneyValuation),
      amountRaised: parseField(r.amountRaised),
      poolRefreshPct: parseField(r.poolRefreshPct),
    })),
  };
}

function interpolate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

const COLOR_VESTING = '#2563eb';
const COLOR_CLIFF = '#d97706';
const COLOR_GRANT = '#059669';
const COLOR_ROUND = '#2563eb';
const COLOR_EXIT = '#7c3aed';
const COLOR_NEGATIVE = '#b91c1c';
const COLOR_POSITIVE = '#15803d';

function VestingScheduleChart({
  points,
  inspectMonth,
  onInspectMonth,
  ariaLabel,
  cliffBadge,
  monthShort,
  formatCompactShares,
}: {
  points: readonly VestingPoint[];
  inspectMonth: number;
  onInspectMonth: (month: number) => void;
  ariaLabel: string;
  cliffBadge: string;
  monthShort: string;
  formatCompactShares: (val: number) => string;
}) {
  const geo = useMemo(() => buildVestingChartGeometry(points), [points]);
  const safeMonth = Math.min(Math.max(0, Math.round(inspectMonth)), geo.maxMonth);
  const activeCoord = geo.allPoints[safeMonth] ?? geo.allPoints[geo.allPoints.length - 1];

  const handlePointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * geo.width;
    const frac = Math.min(1, Math.max(0, (svgX - geo.padLeft) / geo.plotW));
    onInspectMonth(Math.round(frac * geo.maxMonth));
  };

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${geo.width} ${geo.height}`}
      width="100%"
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse' || e.buttons === 1) handlePointer(e);
      }}
      onPointerDown={handlePointer}
      style={{
        direction: 'ltr',
        display: 'block',
        height: 'auto',
        maxWidth: '100%',
        touchAction: 'pan-y',
        cursor: 'crosshair',
      }}
    >
      {geo.yTicks.map((tick, idx) => (
        <g key={`vy-${idx}`}>
          <line
            x1={geo.padLeft}
            y1={tick.pos}
            x2={geo.padLeft + geo.plotW}
            y2={tick.pos}
            stroke="currentColor"
            strokeOpacity={idx === 0 ? 0.35 : 0.12}
            strokeWidth="1"
          />
          <text
            x={geo.padLeft - 8}
            y={tick.pos + 4}
            textAnchor="end"
            fontSize="11"
            fill="currentColor"
            fillOpacity="0.72"
          >
            {formatCompactShares(tick.value)}
          </text>
        </g>
      ))}

      <path d={geo.areaPath} fill={COLOR_VESTING} fillOpacity="0.18" />
      <path
        d={geo.linePath}
        fill="none"
        stroke={COLOR_VESTING}
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {geo.cliffPoint && (
        <g>
          <line
            x1={geo.cliffPoint.x}
            y1={geo.padTop}
            x2={geo.cliffPoint.x}
            y2={geo.padTop + geo.plotH}
            stroke={COLOR_CLIFF}
            strokeDasharray="4 4"
            strokeWidth="1.5"
            strokeOpacity="0.85"
          />
          <circle
            cx={geo.cliffPoint.x}
            cy={geo.cliffPoint.y}
            r="5"
            fill={COLOR_CLIFF}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <text
            x={Math.min(
              Math.max(geo.cliffPoint.x + 6, geo.padLeft + 4),
              geo.width - geo.padRight - 72,
            )}
            y={geo.padTop + 12}
            fontSize="11"
            fontWeight="700"
            fill={COLOR_CLIFF}
          >
            {cliffBadge} ({monthShort}
            {geo.cliffPoint.month})
          </text>
        </g>
      )}

      {geo.milestonePoints.map((pt) => (
        <circle
          key={`ms-${pt.month}`}
          cx={pt.x}
          cy={pt.y}
          r={pt.isCliff ? 4.5 : 3}
          fill={pt.isCliff ? COLOR_CLIFF : COLOR_VESTING}
          fillOpacity={pt.isCliff ? 1 : 0.78}
        />
      ))}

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
            cy={activeCoord.y}
            r="5.5"
            fill={COLOR_VESTING}
            stroke="#ffffff"
            strokeWidth="2"
          />
        </g>
      )}

      {geo.xTicks.map((tick, idx) => (
        <g key={`vx-${idx}`}>
          <line
            x1={tick.pos}
            y1={geo.padTop + geo.plotH}
            x2={tick.pos}
            y2={geo.padTop + geo.plotH + 5}
            stroke="currentColor"
            strokeOpacity="0.3"
            strokeWidth="1"
          />
          <text
            x={tick.pos}
            y={geo.padTop + geo.plotH + 20}
            textAnchor="middle"
            fontSize="11"
            fill="currentColor"
            fillOpacity="0.72"
          >
            {monthShort}
            {tick.value}
          </text>
        </g>
      ))}
    </svg>
  );
}

function OwnershipDilutionChart({
  stages,
  ariaLabel,
  grantLabel,
  exitLabel,
  formatPct,
  formatDilutionDelta,
}: {
  stages: readonly DilutionStage[];
  ariaLabel: string;
  grantLabel: string;
  exitLabel: string;
  formatPct: (pct: number) => string;
  formatDilutionDelta: (pct: number) => string;
}) {
  const geo = useMemo(() => buildDilutionChartGeometry(stages), [stages]);

  const barLabel = (kind: DilutionStage['kind'], rawLabel: string): string => {
    if (kind === 'grant') return grantLabel;
    if (kind === 'exit') return exitLabel;
    return rawLabel.length > 14 ? `${rawLabel.slice(0, 12)}…` : rawLabel;
  };

  const barColor = (kind: DilutionStage['kind']): string => {
    if (kind === 'grant') return COLOR_GRANT;
    if (kind === 'exit') return COLOR_EXIT;
    return COLOR_ROUND;
  };

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${geo.width} ${geo.height}`}
      width="100%"
      style={{
        direction: 'ltr',
        display: 'block',
        height: 'auto',
        maxWidth: '100%',
      }}
    >
      {geo.yTicks.map((tick, idx) => (
        <g key={`dy-${idx}`}>
          <line
            x1={geo.padLeft}
            y1={tick.pos}
            x2={geo.padLeft + geo.plotW}
            y2={tick.pos}
            stroke="currentColor"
            strokeOpacity={idx === 0 ? 0.35 : 0.12}
            strokeWidth="1"
          />
          <text
            x={geo.padLeft - 8}
            y={tick.pos + 4}
            textAnchor="end"
            fontSize="11"
            fill="currentColor"
            fillOpacity="0.72"
          >
            {formatPct(tick.value)}
          </text>
        </g>
      ))}

      <line
        x1={geo.padLeft}
        y1={geo.initialLineY}
        x2={geo.padLeft + geo.plotW}
        y2={geo.initialLineY}
        stroke={COLOR_GRANT}
        strokeOpacity="0.55"
        strokeWidth="1.25"
        strokeDasharray="5 4"
      />

      {geo.bars.map((bar) => (
        <g key={bar.id}>
          <rect
            x={bar.x}
            y={bar.y}
            width={bar.barWidth}
            height={bar.barHeight}
            rx="4"
            fill={barColor(bar.kind)}
            fillOpacity={bar.kind === 'exit' ? 0.85 : 0.78}
          />
          <text
            x={bar.centerX}
            y={Math.max(14, bar.y - 8)}
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="700"
            fill="currentColor"
          >
            {formatPct(bar.ownershipPct)}
          </text>
          <text
            x={bar.centerX}
            y={geo.padTop + geo.plotH + 18}
            textAnchor="middle"
            fontSize="11"
            fill="currentColor"
            fillOpacity="0.88"
          >
            {barLabel(bar.kind, bar.label)}
          </text>
          {bar.kind === 'round' && bar.roundDilutionPct > 0 && (
            <text
              x={bar.centerX}
              y={geo.padTop + geo.plotH + 34}
              textAnchor="middle"
              fontSize="10"
              fill={COLOR_NEGATIVE}
            >
              {formatDilutionDelta(bar.roundDilutionPct)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const nextRoundIdRef = useRef(DEFAULT_INPUT.rounds.length + 1);
  const [form, setForm] = useState<FormState>(() => toFormState(DEFAULT_INPUT));
  const [inspectMonth, setInspectMonth] = useState<number>(DEFAULT_INPUT.cliffMonths);

  const symbol = CURRENCY_SYMBOLS[form.currency];

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateRound = (
    id: string,
    field: keyof Omit<EditableRound, 'id'>,
    value: string,
  ) => {
    setForm((prev) => ({
      ...prev,
      rounds: prev.rounds.map((r) => (r.id === id ? { ...r, [field]: value } : r)),
    }));
  };

  const addRound = () => {
    if (form.rounds.length >= LIMITS.maxRounds) return;
    const idx = nextRoundIdRef.current++;
    const labelNumber = form.rounds.length + 1;
    const lastRound = form.rounds[form.rounds.length - 1];
    const prevPre = lastRound ? parseField(lastRound.preMoneyValuation) : 15_000_000;
    const prevRaised = lastRound ? parseField(lastRound.amountRaised) : 3_000_000;
    const prevPost =
      Number.isFinite(prevPre) && Number.isFinite(prevRaised) ? prevPre + prevRaised : 60_000_000;
    const nextPre = Math.round((prevPost * 2) / 1_000_000) * 1_000_000;
    const nextRaised = Math.round((nextPre * 0.25) / 1_000_000) * 1_000_000;

    setForm((prev) => ({
      ...prev,
      rounds: [
        ...prev.rounds,
        {
          id: `round-${idx}`,
          name: `${ui.defaultRoundPrefix} ${labelNumber}`,
          preMoneyValuation: String(Math.max(1_000_000, nextPre)),
          amountRaised: String(Math.max(500_000, nextRaised)),
          poolRefreshPct: '5',
        },
      ],
    }));
  };

  const removeRound = (id: string) => {
    setForm((prev) => ({
      ...prev,
      rounds: prev.rounds.filter((r) => r.id !== id),
    }));
  };

  const resetDefaults = () => {
    nextRoundIdRef.current = DEFAULT_INPUT.rounds.length + 1;
    setForm(toFormState(DEFAULT_INPUT));
    setInspectMonth(DEFAULT_INPUT.cliffMonths);
  };

  const sim = useMemo(() => simulateEquity(toEquityInput(form)), [form]);

  const formatMoney = (value: number, maxDecimals = 0): string => {
    const absVal = Math.abs(value);
    const num = formatNumber(lang, absVal, {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDecimals,
    });
    const sign = value < -0.5 ? '−' : '';
    return `${sign}${symbol}${num}`;
  };

  const formatMoneyCompact = (value: number): string => {
    const absVal = Math.abs(value);
    const num = formatNumber(lang, absVal, {
      notation: absVal >= 1_000_000 ? 'compact' : 'standard',
      maximumFractionDigits: absVal >= 1_000_000 ? 1 : 0,
    });
    const sign = value < -0.5 ? '−' : '';
    return `${sign}${symbol}${num}`;
  };

  const formatSharePrice = (value: number): string => {
    const absVal = Math.abs(value);
    const num = formatNumber(lang, absVal, {
      minimumFractionDigits: 2,
      maximumFractionDigits: absVal < 10 ? 3 : 2,
    });
    const sign = value < -0.0005 ? '−' : '';
    return `${sign}${symbol}${num}`;
  };

  const formatShares = (value: number): string =>
    formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });

  const formatCompactShares = (value: number): string =>
    formatNumber(lang, Math.round(value), {
      notation: value >= 1000 ? 'compact' : 'standard',
      maximumFractionDigits: value >= 1000 ? 1 : 0,
    });

  const formatPct = (pct: number): string =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatPctShort = (pct: number): string =>
    formatNumber(lang, pct / 100, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

  const formatSignedPctShort = (pct: number): string => {
    const absText = formatPctShort(Math.abs(pct));
    if (Math.abs(pct) < 0.05) return absText;
    return pct > 0 ? `+${absText}` : `−${absText}`;
  };

  const formatMultiple = (value: number): string =>
    `${formatNumber(lang, value, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}x`;

  const currencyLabel = (code: CurrencyCode): string => {
    if (code === 'USD') return ui.currencyUSD;
    if (code === 'EUR') return ui.currencyEUR;
    return ui.currencyGBP;
  };

  const scheduleLabel = (sched: VestingSchedule): string => {
    if (sched === 'monthly') return ui.scheduleMonthly;
    if (sched === 'quarterly') return ui.scheduleQuarterly;
    return ui.scheduleAnnual;
  };

  const accelerationLabel = (accel: AccelerationType): string => {
    if (accel === 'none') return ui.accelNone;
    if (accel === 'single') return ui.accelSingle;
    return ui.accelDouble;
  };

  const accelerationNote = (accel: AccelerationType): string => {
    if (accel === 'none') return ui.accelNoteNone;
    if (accel === 'single') return ui.accelNoteSingle;
    return ui.accelNoteDouble;
  };

  const errorMessage = !sim.ok
    ? `${sim.roundIndex !== undefined ? `${ui.err_roundPrefix} ${sim.roundIndex + 1}: ` : ''}${
        ui[`err_${sim.error}`] ?? ui.err_invalidNumber
      }`
    : null;

  const csv = useMemo(() => {
    if (!sim.ok) return '';
    return buildVestingCsv(
      sim.data.vestingSchedulePoints,
      {
        month: ui.csvMonth,
        vestedFractionPct: ui.csvVestedPct,
        vestedShares: ui.csvVestedShares,
        newlyVestedShares: ui.csvNewlyVested,
        unvestedShares: ui.csvUnvestedShares,
        currentGrossValue: ui.csvGrossValue,
        intrinsicSpread: ui.csvIntrinsicSpread,
        isCliff: ui.csvCliff,
      },
      ui.yesLabel,
      ui.noLabel,
    );
  }, [sim, ui]);

  const summaryText = useMemo(() => {
    if (!sim.ok) return '';
    return buildOfferSummaryText(
      sim.data,
      {
        title: ui.summaryDocTitle,
        grantLabel: ui.summaryGrantLabel,
        ownershipLabel: ui.summaryOwnershipLabel,
        exerciseCostLabel: ui.statExerciseCost,
        currentPriceLabel: ui.currentSharePriceLabel,
        vestingLabel: ui.vestingMonthsLabel,
        vestingMonthsUnit: ui.monthsUnit,
        cliffLabel: ui.cliffMonthsLabel,
        roundsHeading: ui.roundsTitle,
        noRoundsLabel: ui.noRoundsLabel,
        dilutionTag: ui.dilutionCol,
        sharePriceTag: ui.newSharePriceCol,
        targetExitHeading: ui.targetExitLabel,
        grossProceedsLabel: ui.grossProceedsCol,
        netGainLabel: ui.netGainCol,
        annualizedLabel: ui.annualizedCol,
        totalAnnualCompLabel: ui.totalAnnualCompCol,
        prefStackLabel: ui.prefStackLabel,
        disclaimer: ui.disclaimer,
      },
      (v) => formatMoney(v),
      formatSharePrice,
      formatShares,
      formatPct,
    );
  }, [sim, lang, form.currency, ui]);

  const activeVestPoint = sim.ok
    ? sim.data.vestingSchedulePoints[
        Math.min(Math.max(0, Math.round(inspectMonth)), sim.data.input.vestingMonths)
      ] ?? sim.data.vestingSchedulePoints[sim.data.vestingSchedulePoints.length - 1]
    : null;

  const milestoneRows = useMemo(() => {
    if (!sim.ok) return [];
    const pts = sim.data.vestingSchedulePoints;
    const maxM = sim.data.input.vestingMonths;
    const cliffM = sim.data.input.cliffMonths;
    const seen = new Set<number>();
    const out: VestingPoint[] = [];
    for (const pt of pts) {
      const keep =
        pt.month === 0 ||
        pt.month === cliffM ||
        pt.month === maxM ||
        pt.month % 12 === 0 ||
        (sim.data.input.vestingSchedule === 'quarterly' && pt.month % 3 === 0 && pt.month >= cliffM && pt.newlyVestedShares > 0);
      if (keep && !seen.has(pt.month)) {
        seen.add(pt.month);
        out.push(pt);
      }
    }
    return out;
  }, [sim]);

  const roundStages = sim.ok
    ? sim.data.dilutionStages.filter((s) => s.kind === 'round')
    : [];

  return (
    <div className="stack">
      <div
        className="panel"
        style={{
          borderInlineStart: '3px solid #d97706',
          background: 'rgba(217, 119, 6, 0.06)',
        }}
      >
        <p className="meta" style={{ margin: 0 }}>
          {ui.disclaimer}
        </p>
      </div>

      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2>{ui.grantSectionTitle}</h2>
          <button type="button" className="btn" onClick={resetDefaults}>
            {ui.resetDefaults}
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: '0.9rem',
            alignItems: 'end',
          }}
        >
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
            {ui.grantedSharesLabel}
            <input
              type="number"
              min={LIMITS.minGrantedShares}
              max={LIMITS.maxGrantedShares}
              step="1"
              value={form.grantedShares}
              onChange={(e) => updateField('grantedShares', e.target.value)}
            />
          </label>

          <label>
            {ui.totalSharesLabel}
            <input
              type="number"
              min={LIMITS.minTotalShares}
              max={LIMITS.maxTotalShares}
              step="1"
              value={form.totalCompanyShares}
              onChange={(e) => updateField('totalCompanyShares', e.target.value)}
            />
          </label>

          <label>
            {ui.strikePriceLabel}
            <input
              type="number"
              min={LIMITS.minPrice}
              max={LIMITS.maxPrice}
              step="any"
              value={form.strikePrice}
              onChange={(e) => updateField('strikePrice', e.target.value)}
            />
          </label>

          <label>
            {ui.currentSharePriceLabel}
            <input
              type="number"
              min={LIMITS.minPrice}
              max={LIMITS.maxPrice}
              step="any"
              value={form.currentSharePrice}
              onChange={(e) => updateField('currentSharePrice', e.target.value)}
            />
          </label>

          <label>
            {ui.vestingMonthsLabel}
            <input
              type="number"
              min={LIMITS.minVestingMonths}
              max={LIMITS.maxVestingMonths}
              step="1"
              value={form.vestingMonths}
              onChange={(e) => {
                const raw = e.target.value;
                updateField('vestingMonths', raw);
                const parsed = Number(raw);
                if (
                  Number.isInteger(parsed) &&
                  parsed >= LIMITS.minVestingMonths &&
                  parsed <= LIMITS.maxVestingMonths
                ) {
                  setInspectMonth((prev) => Math.min(prev, parsed));
                }
              }}
            />
          </label>

          <label>
            {ui.cliffMonthsLabel}
            <input
              type="number"
              min={LIMITS.minCliffMonths}
              max={LIMITS.maxVestingMonths}
              step="1"
              value={form.cliffMonths}
              onChange={(e) => updateField('cliffMonths', e.target.value)}
            />
          </label>

          <label>
            {ui.vestingScheduleLabel}
            <select
              value={form.vestingSchedule}
              onChange={(e) => updateField('vestingSchedule', e.target.value as VestingSchedule)}
            >
              {VESTING_SCHEDULES.map((sched) => (
                <option key={sched} value={sched}>
                  {scheduleLabel(sched)}
                </option>
              ))}
            </select>
          </label>

          <label>
            {ui.accelerationLabel}
            <select
              value={form.acceleration}
              onChange={(e) => updateField('acceleration', e.target.value as AccelerationType)}
            >
              {ACCELERATION_TYPES.map((accel) => (
                <option key={accel} value={accel}>
                  {accelerationLabel(accel)}
                </option>
              ))}
            </select>
          </label>

          <label>
            {ui.annualBaseSalaryLabel}
            <input
              type="number"
              min={LIMITS.minBaseSalary}
              max={LIMITS.maxBaseSalary}
              step="1000"
              value={form.annualBaseSalary}
              onChange={(e) => updateField('annualBaseSalary', e.target.value)}
            />
          </label>

          <label>
            {ui.targetExitLabel}
            <input
              type="number"
              min={LIMITS.minExitValuation}
              max={LIMITS.maxExitValuation}
              step="1000000"
              value={form.targetExitValuation}
              onChange={(e) => updateField('targetExitValuation', e.target.value)}
            />
          </label>

          <label>
            {ui.liquidationPrefLabel}
            <input
              type="number"
              min={LIMITS.minLiquidationPref}
              max={LIMITS.maxLiquidationPref}
              step="0.5"
              value={form.liquidationPrefMultiple}
              onChange={(e) => updateField('liquidationPrefMultiple', e.target.value)}
            />
          </label>
        </div>

        <p className="meta" style={{ margin: 0 }}>
          {accelerationNote(form.acceleration)}
        </p>
      </section>

      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <div className="row" style={{ gap: '0.6rem', flexWrap: 'wrap' }}>
            <h2>{ui.roundsTitle}</h2>
            <span className="meta" dir="ltr">
              {form.rounds.length} / {LIMITS.maxRounds} {ui.roundsCountSuffix}
            </span>
          </div>
          <button
            type="button"
            className="btn"
            disabled={form.rounds.length >= LIMITS.maxRounds}
            onClick={addRound}
          >
            {ui.addRound}
          </button>
        </div>

        {form.rounds.length === 0 ? (
          <p className="meta" style={{ margin: 0 }}>
            {ui.noRoundsLabel}
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.roundNameCol}</th>
                  <th>{ui.preMoneyCol}</th>
                  <th>{ui.amountRaisedCol}</th>
                  <th>{ui.poolRefreshCol}</th>
                  <th>{ui.dilutionCol}</th>
                  <th>{ui.newSharePriceCol}</th>
                  <th>{ui.ownershipAfterCol}</th>
                  <th>{ui.paperValueCol}</th>
                  <th>{ui.actionsCol}</th>
                </tr>
              </thead>
              <tbody>
                {form.rounds.map((round, index) => {
                  const stage = roundStages[index];
                  return (
                    <tr key={round.id}>
                      <td>
                        <input
                          type="text"
                          aria-label={`${ui.roundNameCol} ${index + 1}`}
                          value={round.name}
                          maxLength={40}
                          onChange={(e) => updateRound(round.id, 'name', e.target.value)}
                          style={{ minWidth: '6.5rem' }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          aria-label={`${ui.preMoneyCol} ${index + 1}`}
                          min={LIMITS.minRoundPreMoney}
                          max={LIMITS.maxRoundValuation}
                          step="1000000"
                          value={round.preMoneyValuation}
                          onChange={(e) =>
                            updateRound(round.id, 'preMoneyValuation', e.target.value)
                          }
                          style={{ minWidth: '7.8rem' }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          aria-label={`${ui.amountRaisedCol} ${index + 1}`}
                          min={LIMITS.minRoundRaised}
                          max={LIMITS.maxRoundValuation}
                          step="500000"
                          value={round.amountRaised}
                          onChange={(e) => updateRound(round.id, 'amountRaised', e.target.value)}
                          style={{ minWidth: '7.2rem' }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          aria-label={`${ui.poolRefreshCol} ${index + 1}`}
                          min={LIMITS.minPoolRefreshPct}
                          max={LIMITS.maxPoolRefreshPct}
                          step="0.5"
                          value={round.poolRefreshPct}
                          onChange={(e) =>
                            updateRound(round.id, 'poolRefreshPct', e.target.value)
                          }
                          style={{ minWidth: '4.6rem' }}
                        />
                      </td>
                      <td dir="ltr">
                        {stage ? (
                          <span style={{ color: COLOR_NEGATIVE }}>
                            −{formatPct(stage.roundDilutionPct)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td dir="ltr">{stage ? formatSharePrice(stage.sharePrice) : '—'}</td>
                      <td dir="ltr">
                        {stage ? <strong>{formatPct(stage.employeeOwnershipPct)}</strong> : '—'}
                      </td>
                      <td dir="ltr">{stage ? formatMoney(stage.paperGrossValue) : '—'}</td>
                      <td>
                        <button
                          type="button"
                          className="btn"
                          aria-label={`${ui.removeRound} ${index + 1}`}
                          onClick={() => removeRound(round.id)}
                        >
                          {ui.removeRound}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="meta" style={{ margin: 0 }}>
          {ui.poolShuffleHint}
        </p>

        {errorMessage && <p role="alert">{errorMessage}</p>}
      </section>

      {sim.ok && (
        <>
          <section className="stack" aria-live="polite">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2>{ui.summarySectionTitle}</h2>
              <div className="actions" style={{ flexWrap: 'wrap' }}>
                <Copy common={common} text={summaryText}>
                  {ui.copyOfferSummary}
                </Copy>
                <Download
                  common={common}
                  text={'\ufeff' + csv}
                  name="startup-equity-vesting-schedule.csv"
                  type="text/csv"
                />
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '0.85rem',
              }}
            >
              <div className="panel stack" style={{ gap: '0.2rem' }}>
                <span className="meta">{ui.statInitialOwnership}</span>
                <span className="stat" dir="ltr">
                  {formatPct(sim.data.initialOwnershipPct)}
                </span>
                <span className="meta" dir="ltr">
                  {formatShares(sim.data.input.grantedShares)} /{' '}
                  {formatCompactShares(sim.data.input.totalCompanyShares)}
                </span>
              </div>

              <div className="panel stack" style={{ gap: '0.2rem' }}>
                <span className="meta">{ui.statPostDilutionOwnership}</span>
                <span className="stat" dir="ltr">
                  {formatPct(sim.data.finalOwnershipPct)}
                </span>
                <span className="meta" dir="ltr" style={{ color: COLOR_NEGATIVE }}>
                  {interpolate(ui.cumulativeDilutionBadge, {
                    pct: formatPctShort(sim.data.cumulativeDilutionPct),
                  })}
                </span>
              </div>

              <div className="panel stack" style={{ gap: '0.2rem' }}>
                <span className="meta">{ui.statExerciseCost}</span>
                <span className="stat" dir="ltr">
                  {formatMoney(sim.data.totalExerciseCost)}
                </span>
                <span className="meta" dir="ltr">
                  {interpolate(ui.currentPaperNote, {
                    value: formatMoney(sim.data.currentPaperGrossValue),
                  })}
                </span>
              </div>

              <div className="panel stack" style={{ gap: '0.2rem' }}>
                <span className="meta">{ui.statTargetNetGain}</span>
                <span
                  className="stat"
                  dir="ltr"
                  style={{
                    color:
                      sim.data.targetScenario.netPreTaxGain > 0
                        ? COLOR_POSITIVE
                        : sim.data.targetScenario.netPreTaxGain < 0
                          ? COLOR_NEGATIVE
                          : undefined,
                  }}
                >
                  {formatMoney(sim.data.targetScenario.netPreTaxGain)}
                </span>
                <span className="meta" dir="ltr">
                  {interpolate(ui.annualizedGainNote, {
                    target: formatMoneyCompact(sim.data.targetScenario.exitValuation),
                    value: formatMoney(sim.data.targetScenario.annualizedNetGain),
                  })}
                </span>
              </div>
            </div>
          </section>

          <div className="split">
            <section className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h3>{ui.vestingChartTitle}</h3>
                <span className="meta">
                  {scheduleLabel(sim.data.input.vestingSchedule)}
                </span>
              </div>

              <VestingScheduleChart
                points={sim.data.vestingSchedulePoints}
                inspectMonth={inspectMonth}
                onInspectMonth={setInspectMonth}
                ariaLabel={ui.vestingChartAria}
                cliffBadge={ui.cliffMarkerLabel}
                monthShort={ui.monthShortPrefix}
                formatCompactShares={formatCompactShares}
              />

              <label className="range">
                <span className="row">
                  <span>{ui.inspectMonthLabel}</span>
                  <strong dir="ltr">
                    {ui.monthShortPrefix}
                    {activeVestPoint?.month ?? 0} ({formatPctShort((activeVestPoint?.vestedFraction ?? 0) * 100)})
                  </strong>
                </span>
                <input
                  type="range"
                  aria-label={ui.inspectMonthLabel}
                  min={0}
                  max={sim.data.input.vestingMonths}
                  step={1}
                  value={activeVestPoint?.month ?? 0}
                  onChange={(e) => setInspectMonth(Number(e.target.value))}
                />
              </label>

              {activeVestPoint && (
                <div className="pair">
                  <div className="row">
                    <span className="meta">{ui.vestedSharesCol}</span>
                    <strong dir="ltr">{formatShares(activeVestPoint.vestedShares)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.unvestedSharesCol}</span>
                    <strong dir="ltr">{formatShares(activeVestPoint.unvestedShares)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.currentGrossValueCol}</span>
                    <strong dir="ltr">{formatMoney(activeVestPoint.paperGrossValue)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.intrinsicSpreadCol}</span>
                    <strong dir="ltr">{formatMoney(activeVestPoint.intrinsicSpread)}</strong>
                  </div>
                </div>
              )}
            </section>

            <section className="panel stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h3>{ui.dilutionChartTitle}</h3>
                <span className="meta" dir="ltr">
                  {formatPct(sim.data.initialOwnershipPct)} → {formatPct(sim.data.finalOwnershipPct)}
                </span>
              </div>

              <OwnershipDilutionChart
                stages={sim.data.dilutionStages}
                ariaLabel={ui.dilutionChartAria}
                grantLabel={ui.stageGrantLabel}
                exitLabel={ui.stageExitLabel}
                formatPct={formatPct}
                formatDilutionDelta={(pct) => `−${formatPctShort(pct)}`}
              />

              <div className="stack" style={{ gap: '0.35rem' }}>
                <div className="row">
                  <span className="meta">{ui.totalRaisedLabel}</span>
                  <strong dir="ltr">{formatMoney(sim.data.totalCapitalRaised)}</strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.prefStackLabel}</span>
                  <strong dir="ltr">
                    {formatMoney(sim.data.liquidationPrefStack)} (
                    {formatMultiple(sim.data.input.liquidationPrefMultiple)})
                  </strong>
                </div>
                <div className="row">
                  <span className="meta">{ui.finalTotalSharesLabel}</span>
                  <strong dir="ltr">
                    {formatShares(sim.data.totalFullyDilutedSharesAfter)}
                  </strong>
                </div>
              </div>

              <p className="meta" style={{ margin: 0 }}>
                {ui.liquidationPrefNote}
              </p>
            </section>
          </div>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3>{ui.exitMatrixTitle}</h3>
              <span className="meta">
                {interpolate(ui.exitMatrixSubtitle, {
                  years: formatNumber(lang, sim.data.vestingYears, { maximumFractionDigits: 2 }),
                  salary: formatMoney(sim.data.input.annualBaseSalary),
                })}
              </span>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.exitValuationCol}</th>
                    <th>{ui.exitSharePriceCol}</th>
                    <th>{ui.grossProceedsCol}</th>
                    <th>{ui.exerciseCostCol}</th>
                    <th>{ui.netGainCol}</th>
                    <th>{ui.annualizedCol}</th>
                    <th>{ui.totalAnnualCompCol}</th>
                    <th>{ui.vsSalaryCol}</th>
                    <th>{ui.prefStatusCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {sim.data.exitScenarios.map((row) => (
                    <tr
                      key={row.exitValuation}
                      style={
                        row.isTarget
                          ? { background: 'rgba(37, 99, 235, 0.08)', fontWeight: 600 }
                          : undefined
                      }
                    >
                      <td dir="ltr">
                        {formatMoneyCompact(row.exitValuation)}
                        {row.isTarget && (
                          <span className="meta" style={{ marginInlineStart: '0.4rem' }}>
                            ({ui.targetBadge})
                          </span>
                        )}
                      </td>
                      <td dir="ltr">{formatSharePrice(row.sharePriceAtExit)}</td>
                      <td dir="ltr">{formatMoney(row.grossProceeds)}</td>
                      <td dir="ltr">{formatMoney(row.exerciseCost)}</td>
                      <td
                        dir="ltr"
                        style={{
                          color:
                            row.netPreTaxGain > 0
                              ? COLOR_POSITIVE
                              : row.netPreTaxGain < 0
                                ? COLOR_NEGATIVE
                                : undefined,
                        }}
                      >
                        {formatMoney(row.netPreTaxGain)}
                      </td>
                      <td dir="ltr">{formatMoney(row.annualizedNetGain)}</td>
                      <td dir="ltr">{formatMoney(row.totalAnnualComp)}</td>
                      <td dir="ltr">
                        {row.equityVsSalaryPct !== null
                          ? formatSignedPctShort(row.equityVsSalaryPct)
                          : ui.notApplicable}
                      </td>
                      <td>
                        <span
                          style={{
                            color: row.clearsLiquidationPref ? COLOR_POSITIVE : COLOR_NEGATIVE,
                          }}
                        >
                          {row.clearsLiquidationPref ? ui.prefClearedBadge : ui.prefUnderBadge}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel stack">
            <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
              <h3>{ui.milestonesTitle}</h3>
              <span className="meta">
                {interpolate(ui.cliffSummaryNote, {
                  month: sim.data.input.cliffMonths,
                  shares: formatShares(sim.data.cliffShares),
                  monthly: formatShares(sim.data.monthlyAfterCliffShares),
                })}
              </span>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.monthCol}</th>
                    <th>{ui.vestedPctCol}</th>
                    <th>{ui.vestedSharesCol}</th>
                    <th>{ui.newlyVestedCol}</th>
                    <th>{ui.unvestedSharesCol}</th>
                    <th>{ui.currentGrossValueCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {milestoneRows.map((pt) => (
                    <tr
                      key={pt.month}
                      style={
                        pt.isCliff ? { background: 'rgba(217, 119, 6, 0.08)' } : undefined
                      }
                    >
                      <td dir="ltr">
                        {ui.monthShortPrefix}
                        {pt.month}
                        {pt.isCliff && (
                          <span
                            className="meta"
                            style={{ marginInlineStart: '0.4rem', color: COLOR_CLIFF }}
                          >
                            ({ui.cliffMarkerLabel})
                          </span>
                        )}
                      </td>
                      <td dir="ltr">{formatPctShort(pt.vestedFraction * 100)}</td>
                      <td dir="ltr">{formatShares(pt.vestedShares)}</td>
                      <td dir="ltr">{formatShares(pt.newlyVestedShares)}</td>
                      <td dir="ltr">{formatShares(pt.unvestedShares)}</td>
                      <td dir="ltr">{formatMoney(pt.paperGrossValue)}</td>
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
