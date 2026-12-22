import { useMemo, useState } from 'react';
import { Copy } from '../../components/Controls';
import { formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  calculateBusinessDays,
  calculateCalendarCompound,
  calculateDateChain,
  DEFAULT_CHAIN_STEPS,
  DEFAULT_START_DATE,
  formatIsoDate,
  MAX_BUSINESS_DAYS_OFFSET,
  MAX_CHAIN_STEPS,
  MAX_DAYS_OFFSET,
  MAX_MONTHS_OFFSET,
  MAX_WEEKS_OFFSET,
  MAX_YEARS_OFFSET,
  MIN_CHAIN_STEPS,
  parseHolidayList,
  todayUtcIso,
  WEEKEND_PRESET_DAYS,
  type BusinessDaysResult,
  type CalendarCompoundResult,
  type CalendarDate,
  type ChainCalculationResult,
  type ChainStepInput,
  type ChainUnit,
  type DateBreakdown,
  type DateErrorCode,
  type Direction,
  type MonthEndMode,
  type Result,
  type WeekendPreset,
} from './dateMath';

type AppMode = 'calendar' | 'business' | 'chain';

type ChainStepDraft = {
  id: string;
  direction: Direction;
  amount: string;
  unit: ChainUnit;
};

type TimelineNode = {
  label: string;
  iso: string;
  sublabel: string;
  isEdge: boolean;
  isClamped: boolean;
};

const ERROR_KEYS: Record<DateErrorCode, string> = {
  invalidStartDate: 'errorInvalidStartDate',
  invalidOffsetNumber: 'errorInvalidOffsetNumber',
  offsetOutOfRange: 'errorOffsetOutOfRange',
  invalidHolidayDate: 'errorInvalidHolidayDate',
  tooManyHolidays: 'errorTooManyHolidays',
  allDaysWeekend: 'errorAllDaysWeekend',
  dateOutOfRange: 'errorDateOutOfRange',
  invalidChainCount: 'errorInvalidChainCount',
};

const UNIT_KEYS: Record<ChainUnit, string> = {
  years: 'unitYears',
  months: 'unitMonths',
  weeks: 'unitWeeks',
  days: 'unitDays',
  'business-days': 'unitBusinessDays',
};

const DAY_KEYS: string[] = [
  'daySun',
  'dayMon',
  'dayTue',
  'dayWed',
  'dayThu',
  'dayFri',
  'daySat',
];

const CHAIN_UNITS: ChainUnit[] = ['years', 'months', 'weeks', 'days', 'business-days'];

function makeUtcDate(date: CalendarDate): Date {
  const d = new Date(0);
  d.setUTCFullYear(date.year, date.month - 1, date.day);
  d.setUTCHours(12, 0, 0, 0);
  return d;
}

function formatLocalizedDate(lang: string, date: CalendarDate): string {
  try {
    return new Intl.DateTimeFormat(lang, {
      timeZone: 'UTC',
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(makeUtcDate(date));
  } catch {
    return formatIsoDate(date);
  }
}

function formatWeekdayLong(lang: string, date: CalendarDate): string {
  try {
    return new Intl.DateTimeFormat(lang, {
      timeZone: 'UTC',
      weekday: 'long',
    }).format(makeUtcDate(date));
  } catch {
    return formatIsoDate(date);
  }
}

function parseNonNegIntDraft(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '') return 0;
  if (!/^\d+$/.test(trimmed)) return Number.NaN;
  return Number(trimmed);
}

function formatSignedDelta(lang: AppProps['lang'], delta: number, unitShort: string): string {
  const absFormatted = formatNumber(lang, Math.abs(delta), { maximumFractionDigits: 0 });
  if (delta > 0) return `+${absFormatted} ${unitShort}`;
  if (delta < 0) return `−${absFormatted} ${unitShort}`;
  return `0 ${unitShort}`;
}

function formatIsoWeekCode(breakdown: DateBreakdown): string {
  return `${String(breakdown.isoWeekYear).padStart(4, '0')}-W${String(breakdown.isoWeek).padStart(2, '0')}`;
}

function getChainUnitMax(unit: ChainUnit): number {
  if (unit === 'years') return MAX_YEARS_OFFSET;
  if (unit === 'months') return MAX_MONTHS_OFFSET;
  if (unit === 'weeks') return MAX_WEEKS_OFFSET;
  if (unit === 'business-days') return MAX_BUSINESS_DAYS_OFFSET;
  return MAX_DAYS_OFFSET;
}

function buildSummary(
  lang: AppProps['lang'],
  ui: Record<string, string>,
  res: CalendarCompoundResult | BusinessDaysResult | ChainCalculationResult,
): string {
  const lines: string[] = [];
  lines.push(`${ui.summaryStart}: ${res.start.iso} (${formatWeekdayLong(lang, res.start.date)})`);
  lines.push(`${ui.summaryResult}: ${res.end.iso} (${formatWeekdayLong(lang, res.end.date)})`);
  lines.push(
    `${ui.summaryDelta}: ${formatSignedDelta(
      lang,
      res.mode === 'chain' ? res.totalCalendarDaysDelta : res.calendarDaysDelta,
      ui.unitDaysShort,
    )}`,
  );
  lines.push(`${ui.summaryIsoWeek}: ${formatIsoWeekCode(res.end)}`);
  lines.push(`${ui.summaryDayOfYear}: ${res.end.dayOfYear} / ${res.end.daysInYear}`);
  lines.push(`${ui.summaryQuarter}: Q${res.end.quarter}`);

  if (res.mode === 'calendar' && res.clamped && res.clampedFromDay !== null && res.clampedToDay !== null) {
    lines.push(
      `${ui.summaryClamped}: ${ui.clampedDetailPrefix} ${res.clampedFromDay} ${ui.clampedDetailMid} ${res.clampedToDay}`,
    );
  }
  if (res.mode === 'business') {
    lines.push(
      `${ui.summarySkipped}: ${res.skippedWeekends} ${ui.stepNoteWeekendShort}, ${res.skippedHolidays} ${ui.stepNoteHolidayShort}`,
    );
  }
  if (res.mode === 'chain') {
    for (const step of res.steps) {
      const sign = step.direction === 'add' ? '+' : '−';
      lines.push(
        `${ui.chainStepPrefix} ${step.stepIndex}: ${sign}${step.amount} ${ui[UNIT_KEYS[step.unit]]} → ${step.to.iso}`,
      );
    }
    if (res.totalSkippedWeekends > 0 || res.totalSkippedHolidays > 0) {
      lines.push(
        `${ui.summarySkipped}: ${res.totalSkippedWeekends} ${ui.stepNoteWeekendShort}, ${res.totalSkippedHolidays} ${ui.stepNoteHolidayShort}`,
      );
    }
  }
  return lines.join('\n');
}

function MilestoneTimelineSvg({
  nodes,
  ariaLabel,
}: {
  nodes: TimelineNode[];
  ariaLabel: string;
}) {
  const count = nodes.length;
  const width = Math.max(420, count * 116);
  const height = 104;
  const padX = 56;
  const trackY = 48;
  const stepX = count > 1 ? (width - padX * 2) / (count - 1) : 0;

  return (
    <div style={{ overflowX: 'auto', width: '100%' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        role="img"
        aria-label={ariaLabel}
        style={{ display: 'block', minWidth: `${Math.min(width, 420)}px` }}
      >
        <line
          x1={padX}
          y1={trackY}
          x2={width - padX}
          y2={trackY}
          stroke="var(--line, #cbd5e1)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {nodes.map((node, idx) => {
          const cx = count === 1 ? width / 2 : padX + idx * stepX;
          const fill = node.isClamped
            ? '#d97706'
            : node.isEdge
              ? 'var(--accent, #0f766e)'
              : 'var(--bg, #ffffff)';
          const stroke = node.isClamped ? '#d97706' : 'var(--accent, #0f766e)';
          return (
            <g key={`${node.iso}-${idx}`}>
              <circle cx={cx} cy={trackY} r={node.isEdge ? 9 : 7} fill={fill} stroke={stroke} strokeWidth="2.5" />
              <text
                x={cx}
                y={22}
                textAnchor="middle"
                fontSize="11"
                fontWeight={node.isEdge ? '700' : '600'}
                fill="var(--text, #0f172a)"
              >
                {node.label}
              </text>
              <text
                x={cx}
                y={74}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="var(--text, #0f172a)"
              >
                {node.iso}
              </text>
              <text
                x={cx}
                y={90}
                textAnchor="middle"
                fontSize="10"
                fill="var(--muted, #64748b)"
              >
                {node.sublabel}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<AppMode>('calendar');
  const [startDate, setStartDate] = useState<string>(DEFAULT_START_DATE);
  const [direction, setDirection] = useState<Direction>('add');
  const [yearsDraft, setYearsDraft] = useState<string>('0');
  const [monthsDraft, setMonthsDraft] = useState<string>('1');
  const [weeksDraft, setWeeksDraft] = useState<string>('0');
  const [daysDraft, setDaysDraft] = useState<string>('0');
  const [businessDaysDraft, setBusinessDaysDraft] = useState<string>('10');
  const [monthEndMode, setMonthEndMode] = useState<MonthEndMode>('clamp');

  const [weekendPreset, setWeekendPreset] = useState<WeekendPreset>('sat-sun');
  const [customWeekendDays, setCustomWeekendDays] = useState<number[]>([0, 6]);
  const [holidaysRaw, setHolidaysRaw] = useState<string>('');

  const [chainSteps, setChainSteps] = useState<ChainStepDraft[]>(() =>
    DEFAULT_CHAIN_STEPS.map((s) => ({
      id: s.id,
      direction: s.direction,
      amount: String(s.amount),
      unit: s.unit,
    })),
  );
  const [nextStepId, setNextStepId] = useState<number>(DEFAULT_CHAIN_STEPS.length + 1);

  const activeWeekendDays: number[] =
    weekendPreset === 'custom' ? customWeekendDays : WEEKEND_PRESET_DAYS[weekendPreset];

  const holidayPreview = useMemo(() => parseHolidayList(holidaysRaw), [holidaysRaw]);

  const result: Result<CalendarCompoundResult | BusinessDaysResult | ChainCalculationResult> =
    useMemo(() => {
      if (mode === 'calendar') {
        return calculateCalendarCompound(
          {
            startDate,
            direction,
            years: parseNonNegIntDraft(yearsDraft),
            months: parseNonNegIntDraft(monthsDraft),
            weeks: parseNonNegIntDraft(weeksDraft),
            days: parseNonNegIntDraft(daysDraft),
            monthEndMode,
          },
          activeWeekendDays,
          holidaysRaw,
        );
      }
      if (mode === 'business') {
        return calculateBusinessDays({
          startDate,
          direction,
          businessDays: parseNonNegIntDraft(businessDaysDraft),
          weekendDays: activeWeekendDays,
          holidaysRaw,
        });
      }
      const parsedSteps: ChainStepInput[] = chainSteps.map((s) => ({
        id: s.id,
        direction: s.direction,
        amount: parseNonNegIntDraft(s.amount),
        unit: s.unit,
      }));
      return calculateDateChain(startDate, parsedSteps, monthEndMode, activeWeekendDays, holidaysRaw);
    }, [
      mode,
      startDate,
      direction,
      yearsDraft,
      monthsDraft,
      weeksDraft,
      daysDraft,
      businessDaysDraft,
      monthEndMode,
      activeWeekendDays,
      holidaysRaw,
      chainSteps,
    ]);

  const toggleCustomWeekend = (dayIndex: number) => {
    setWeekendPreset('custom');
    setCustomWeekendDays((prev) => {
      if (prev.includes(dayIndex)) {
        return prev.filter((d) => d !== dayIndex);
      }
      return [...prev, dayIndex].sort((a, b) => a - b);
    });
  };

  const applyPreset = (preset: WeekendPreset) => {
    setWeekendPreset(preset);
    if (preset !== 'custom') {
      setCustomWeekendDays([...WEEKEND_PRESET_DAYS[preset]]);
    }
  };

  const resetDefaults = () => {
    setStartDate(DEFAULT_START_DATE);
    setDirection('add');
    setYearsDraft('0');
    setMonthsDraft('1');
    setWeeksDraft('0');
    setDaysDraft('0');
    setBusinessDaysDraft('10');
    setMonthEndMode('clamp');
    setWeekendPreset('sat-sun');
    setCustomWeekendDays([0, 6]);
    setHolidaysRaw('');
    setChainSteps(
      DEFAULT_CHAIN_STEPS.map((s) => ({
        id: s.id,
        direction: s.direction,
        amount: String(s.amount),
        unit: s.unit,
      })),
    );
    setNextStepId(DEFAULT_CHAIN_STEPS.length + 1);
  };

  const loadWorkedExample = () => {
    setMode('chain');
    setStartDate(DEFAULT_START_DATE);
    setMonthEndMode('clamp');
    setWeekendPreset('sat-sun');
    setCustomWeekendDays([0, 6]);
    setHolidaysRaw('');
    setChainSteps(
      DEFAULT_CHAIN_STEPS.map((s) => ({
        id: s.id,
        direction: s.direction,
        amount: String(s.amount),
        unit: s.unit,
      })),
    );
    setNextStepId(DEFAULT_CHAIN_STEPS.length + 1);
  };

  const updateChainStep = (id: string, patch: Partial<ChainStepDraft>) => {
    setChainSteps((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const addChainStep = () => {
    if (chainSteps.length >= MAX_CHAIN_STEPS) return;
    const id = `step-${nextStepId}`;
    setNextStepId((n) => n + 1);
    setChainSteps((prev) => [...prev, { id, direction: 'add', amount: '7', unit: 'days' }]);
  };

  const removeChainStep = (id: string) => {
    if (chainSteps.length <= MIN_CHAIN_STEPS) return;
    setChainSteps((prev) => prev.filter((s) => s.id !== id));
  };

  const moveChainStep = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= chainSteps.length) return;
    setChainSteps((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const timelineNodes: TimelineNode[] = useMemo(() => {
    if (!result.ok) return [];
    const val = result.value;
    if (val.mode === 'chain') {
      const nodes: TimelineNode[] = [
        {
          label: ui.startNodeLabel,
          iso: val.start.iso,
          sublabel: formatWeekdayLong(lang, val.start.date).slice(0, 3),
          isEdge: true,
          isClamped: false,
        },
      ];
      for (let i = 0; i < val.steps.length; i += 1) {
        const s = val.steps[i];
        const sign = s.direction === 'add' ? '+' : '−';
        nodes.push({
          label: `${sign}${s.amount} ${ui[UNIT_KEYS[s.unit]]}`,
          iso: s.to.iso,
          sublabel: formatSignedDelta(lang, s.cumulativeDelta, ui.unitDaysShort),
          isEdge: i === val.steps.length - 1,
          isClamped: s.clamped,
        });
      }
      return nodes;
    }

    const delta = val.calendarDaysDelta;
    return [
      {
        label: ui.startNodeLabel,
        iso: val.start.iso,
        sublabel: formatWeekdayLong(lang, val.start.date).slice(0, 3),
        isEdge: true,
        isClamped: false,
      },
      {
        label: ui.resultsHeading,
        iso: val.end.iso,
        sublabel: formatSignedDelta(lang, delta, ui.unitDaysShort),
        isEdge: true,
        isClamped: val.mode === 'calendar' ? val.clamped : false,
      },
    ];
  }, [result, lang, ui]);

  const summaryText = result.ok ? buildSummary(lang, ui, result.value) : '';

  return (
    <div className="stack">
      <div className="stack">
        <span className="meta">{ui.modeLabel}</span>
        <div className="actions" role="tablist" aria-label={ui.modeLabel}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'calendar'}
            className={mode === 'calendar' ? 'btn primary' : 'btn'}
            onClick={() => setMode('calendar')}
          >
            {ui.modeCalendar}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'business'}
            className={mode === 'business' ? 'btn primary' : 'btn'}
            onClick={() => setMode('business')}
          >
            {ui.modeBusiness}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'chain'}
            className={mode === 'chain' ? 'btn primary' : 'btn'}
            onClick={() => setMode('chain')}
          >
            {ui.modeChain}
          </button>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <h2>{ui.inputsHeading}</h2>

          <div className="stack">
            <label>
              {ui.startDateLabel}
              <input
                type="date"
                dir="ltr"
                min="0001-01-01"
                max="9999-12-31"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </label>
            <div className="actions">
              <button type="button" className="btn" onClick={() => setStartDate(todayUtcIso())}>
                {ui.setToday}
              </button>
              <button type="button" className="btn" onClick={loadWorkedExample}>
                {ui.loadExample}
              </button>
              <button type="button" className="btn" onClick={resetDefaults}>
                {ui.resetDefaults}
              </button>
            </div>
          </div>

          {mode !== 'chain' && (
            <div className="stack">
              <span className="meta">{ui.directionLabel}</span>
              <div className="actions" role="group" aria-label={ui.directionLabel}>
                <button
                  type="button"
                  aria-pressed={direction === 'add'}
                  className={direction === 'add' ? 'btn primary' : 'btn'}
                  onClick={() => setDirection('add')}
                >
                  {ui.directionAdd}
                </button>
                <button
                  type="button"
                  aria-pressed={direction === 'subtract'}
                  className={direction === 'subtract' ? 'btn primary' : 'btn'}
                  onClick={() => setDirection('subtract')}
                >
                  {ui.directionSubtract}
                </button>
              </div>
            </div>
          )}

          {mode === 'calendar' && (
            <div className="pair">
              <label>
                {ui.yearsLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  max={MAX_YEARS_OFFSET}
                  step={1}
                  value={yearsDraft}
                  onChange={(e) => setYearsDraft(e.target.value)}
                />
              </label>
              <label>
                {ui.monthsLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  max={MAX_MONTHS_OFFSET}
                  step={1}
                  value={monthsDraft}
                  onChange={(e) => setMonthsDraft(e.target.value)}
                />
              </label>
              <label>
                {ui.weeksLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  max={MAX_WEEKS_OFFSET}
                  step={1}
                  value={weeksDraft}
                  onChange={(e) => setWeeksDraft(e.target.value)}
                />
              </label>
              <label>
                {ui.daysLabel}
                <input
                  type="number"
                  dir="ltr"
                  min={0}
                  max={MAX_DAYS_OFFSET}
                  step={1}
                  value={daysDraft}
                  onChange={(e) => setDaysDraft(e.target.value)}
                />
              </label>
            </div>
          )}

          {mode === 'business' && (
            <label>
              {ui.businessDaysLabel}
              <input
                type="number"
                dir="ltr"
                min={0}
                max={MAX_BUSINESS_DAYS_OFFSET}
                step={1}
                value={businessDaysDraft}
                onChange={(e) => setBusinessDaysDraft(e.target.value)}
              />
            </label>
          )}

          {mode === 'chain' && (
            <div className="stack">
              <div className="row">
                <span className="meta">{ui.chainStepsLabel}</span>
                <span className="meta">{ui.maxStepsHint}</span>
              </div>
              {chainSteps.map((step, index) => (
                <div className="panel stack" key={step.id}>
                  <div className="row">
                    <strong>{`${ui.chainStepPrefix} ${index + 1}`}</strong>
                    <div className="actions">
                      <button
                        type="button"
                        className="btn"
                        disabled={index === 0}
                        onClick={() => moveChainStep(index, -1)}
                      >
                        {ui.moveUp}
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={index === chainSteps.length - 1}
                        onClick={() => moveChainStep(index, 1)}
                      >
                        {ui.moveDown}
                      </button>
                      {chainSteps.length > MIN_CHAIN_STEPS && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => removeChainStep(step.id)}
                        >
                          {ui.removeStep}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="pair">
                    <label>
                      {ui.chainDirectionLabel}
                      <select
                        value={step.direction}
                        onChange={(e) =>
                          updateChainStep(step.id, { direction: e.target.value as Direction })
                        }
                      >
                        <option value="add">{ui.directionAdd}</option>
                        <option value="subtract">{ui.directionSubtract}</option>
                      </select>
                    </label>
                    <label>
                      {ui.chainAmountLabel}
                      <input
                        type="number"
                        dir="ltr"
                        min={0}
                        max={getChainUnitMax(step.unit)}
                        step={1}
                        value={step.amount}
                        onChange={(e) => updateChainStep(step.id, { amount: e.target.value })}
                      />
                    </label>
                  </div>
                  <label>
                    {ui.chainUnitLabel}
                    <select
                      value={step.unit}
                      onChange={(e) =>
                        updateChainStep(step.id, { unit: e.target.value as ChainUnit })
                      }
                    >
                      {CHAIN_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {ui[UNIT_KEYS[u]]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ))}
              <div className="actions">
                <button
                  type="button"
                  className="btn primary"
                  disabled={chainSteps.length >= MAX_CHAIN_STEPS}
                  onClick={addChainStep}
                >
                  {ui.addChainStep}
                </button>
              </div>
            </div>
          )}

          {(mode === 'calendar' || mode === 'chain') && (
            <div className="stack">
              <span className="meta">{ui.monthEndModeLabel}</span>
              <div className="actions" role="group" aria-label={ui.monthEndModeLabel}>
                <button
                  type="button"
                  aria-pressed={monthEndMode === 'clamp'}
                  className={monthEndMode === 'clamp' ? 'btn primary' : 'btn'}
                  onClick={() => setMonthEndMode('clamp')}
                >
                  {ui.monthEndClamp}
                </button>
                <button
                  type="button"
                  aria-pressed={monthEndMode === 'rollover'}
                  className={monthEndMode === 'rollover' ? 'btn primary' : 'btn'}
                  onClick={() => setMonthEndMode('rollover')}
                >
                  {ui.monthEndRollover}
                </button>
              </div>
              <span className="meta">{ui.monthEndHint}</span>
            </div>
          )}

          <div className="stack">
            <span className="meta">{ui.weekendPresetLabel}</span>
            <div className="actions" role="group" aria-label={ui.weekendPresetLabel}>
              <button
                type="button"
                aria-pressed={weekendPreset === 'sat-sun'}
                className={weekendPreset === 'sat-sun' ? 'btn primary' : 'btn'}
                onClick={() => applyPreset('sat-sun')}
              >
                {ui.presetSatSun}
              </button>
              <button
                type="button"
                aria-pressed={weekendPreset === 'fri-sat'}
                className={weekendPreset === 'fri-sat' ? 'btn primary' : 'btn'}
                onClick={() => applyPreset('fri-sat')}
              >
                {ui.presetFriSat}
              </button>
              <button
                type="button"
                aria-pressed={weekendPreset === 'sun-only'}
                className={weekendPreset === 'sun-only' ? 'btn primary' : 'btn'}
                onClick={() => applyPreset('sun-only')}
              >
                {ui.presetSunOnly}
              </button>
              <button
                type="button"
                aria-pressed={weekendPreset === 'custom'}
                className={weekendPreset === 'custom' ? 'btn primary' : 'btn'}
                onClick={() => applyPreset('custom')}
              >
                {ui.presetCustom}
              </button>
            </div>

            {weekendPreset === 'custom' && (
              <div className="stack">
                <span className="meta">{ui.customWeekendsLabel}</span>
                <div className="actions">
                  {DAY_KEYS.map((key, idx) => (
                    <label
                      key={key}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                    >
                      <input
                        type="checkbox"
                        checked={customWeekendDays.includes(idx)}
                        onChange={() => toggleCustomWeekend(idx)}
                      />
                      <span>{ui[key]}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="stack">
            <label>
              {ui.holidaysLabel}
              <textarea
                rows={3}
                dir="ltr"
                placeholder={ui.holidaysPlaceholder}
                value={holidaysRaw}
                onChange={(e) => setHolidaysRaw(e.target.value)}
              />
            </label>
            <span className="meta">{ui.holidaysHint}</span>
            {mode === 'calendar' && !holidayPreview.ok && (
              <div className="panel" role="alert">
                <strong>{ui[ERROR_KEYS[holidayPreview.error]]}</strong>
                {holidayPreview.detail ? (
                  <>
                    {' '}
                    <code dir="ltr">{holidayPreview.detail}</code>
                  </>
                ) : null}
              </div>
            )}
            {holidayPreview.ok && holidayPreview.value.dates.length > 0 && (
              <span className="meta">
                <strong dir="ltr">{holidayPreview.value.dates.length}</strong>{' '}
                {ui.holidaysValidBadge}
                {holidayPreview.value.duplicateCount > 0
                  ? ` · ${holidayPreview.value.duplicateCount} ${ui.holidaysDuplicateNote}`
                  : ''}
              </span>
            )}
          </div>
        </div>

        <div className="panel stack">
          <div className="row">
            <h2>{ui.resultsHeading}</h2>
            {result.ok && result.value.mode === 'calendar' && result.value.clamped && (
              <span className="meta">
                <strong>{ui.clampedBadge}</strong>
              </span>
            )}
            {result.ok && result.value.mode === 'calendar' && result.value.rolledOver && (
              <span className="meta">
                <strong>{ui.rolledOverBadge}</strong>
              </span>
            )}
          </div>

          {!result.ok ? (
            <div className="panel" role="alert">
              <strong>{ui[ERROR_KEYS[result.error]]}</strong>
              {result.detail ? (
                <>
                  {' '}
                  <code dir="ltr">{result.detail}</code>
                </>
              ) : null}
            </div>
          ) : (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <span className="meta">{ui.isoDateLabel}</span>
                  <span className="stat" dir="ltr">
                    {result.value.end.iso}
                  </span>
                </div>
                <div className="stack">
                  <span className="meta">{ui.calendarDeltaLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatSignedDelta(
                      lang,
                      result.value.mode === 'chain'
                        ? result.value.totalCalendarDaysDelta
                        : result.value.calendarDaysDelta,
                      ui.unitDaysShort,
                    )}
                  </span>
                </div>
              </div>

              <div className="stack">
                <span className="meta">{ui.localizedDateLabel}</span>
                <strong>{formatLocalizedDate(lang, result.value.end.date)}</strong>
              </div>

              {result.value.mode === 'calendar' &&
                result.value.clamped &&
                result.value.clampedFromDay !== null &&
                result.value.clampedToDay !== null && (
                  <div className="panel">
                    <span className="meta">
                      <strong>{ui.clampedBadge}:</strong> {ui.clampedDetailPrefix}{' '}
                      <strong dir="ltr">{result.value.clampedFromDay}</strong>{' '}
                      {ui.clampedDetailMid} <strong dir="ltr">{result.value.clampedToDay}</strong>
                    </span>
                  </div>
                )}

              {result.value.mode === 'calendar' && result.value.rolledOver && (
                <div className="panel">
                  <span className="meta">
                    <strong>{ui.rolledOverBadge}:</strong> {ui.rolledOverDetailPrefix}{' '}
                    <strong dir="ltr">{result.value.rolledOverDays}</strong>{' '}
                    {ui.rolledOverDetailSuffix}
                  </span>
                </div>
              )}

              <div className="stack">
                <span className="meta">{ui.breakdownHeading}</span>
                <div className="pair">
                  <div className="row">
                    <span className="meta">{ui.weekdayLabel}</span>
                    <strong>{formatWeekdayLong(lang, result.value.end.date)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.isoWeekLabel}</span>
                    <strong dir="ltr">{formatIsoWeekCode(result.value.end)}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.dayOfYearLabel}</span>
                    <strong dir="ltr">
                      {`${result.value.end.dayOfYear} / ${result.value.end.daysInYear}`}
                    </strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.quarterLabel}</span>
                    <strong dir="ltr">{`Q${result.value.end.quarter}`}</strong>
                  </div>
                  <div className="row">
                    <span className="meta">{ui.leapYearLabel}</span>
                    <strong>{result.value.end.isLeapYear ? ui.leapYearYes : ui.leapYearNo}</strong>
                  </div>
                  {result.value.mode === 'calendar' && (
                    <div className="row">
                      <span className="meta">{ui.businessSpanLabel}</span>
                      <strong dir="ltr">
                        {result.value.businessDaysBetween === null
                          ? '—'
                          : formatSignedDelta(
                              lang,
                              result.value.businessDaysBetween,
                              ui.unitDaysShort,
                            )}
                      </strong>
                    </div>
                  )}
                  {result.value.mode === 'business' && (
                    <>
                      <div className="row">
                        <span className="meta">{ui.skippedWeekendsLabel}</span>
                        <strong dir="ltr">{result.value.skippedWeekends}</strong>
                      </div>
                      <div className="row">
                        <span className="meta">{ui.skippedHolidaysLabel}</span>
                        <strong dir="ltr">{result.value.skippedHolidays}</strong>
                      </div>
                    </>
                  )}
                  {result.value.mode === 'chain' && (
                    <>
                      <div className="row">
                        <span className="meta">{ui.totalStepsLabel}</span>
                        <strong dir="ltr">{result.value.steps.length}</strong>
                      </div>
                      <div className="row">
                        <span className="meta">{ui.clampedStepsLabel}</span>
                        <strong dir="ltr">{result.value.totalClampedSteps}</strong>
                      </div>
                      <div className="row">
                        <span className="meta">{ui.skippedWeekendsLabel}</span>
                        <strong dir="ltr">{result.value.totalSkippedWeekends}</strong>
                      </div>
                      <div className="row">
                        <span className="meta">{ui.skippedHolidaysLabel}</span>
                        <strong dir="ltr">{result.value.totalSkippedHolidays}</strong>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {result.value.mode === 'business' && (
                <div className="stack">
                  <span className="meta">{ui.skippedHolidaysHeading}</span>
                  {result.value.skippedHolidayDates.length === 0 ? (
                    <span className="meta">{ui.noSkippedHolidays}</span>
                  ) : (
                    <code className="output" dir="ltr">
                      {result.value.skippedHolidayDates.map((d) => formatIsoDate(d)).join(', ')}
                    </code>
                  )}
                </div>
              )}

              <div className="stack">
                <span className="meta">{ui.summaryHeading}</span>
                <pre className="output" dir="ltr">
                  {summaryText}
                </pre>
                <div className="actions">
                  <Copy text={summaryText} common={common}>
                    {ui.copySummary}
                  </Copy>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {result.ok && (
        <div className="panel stack">
          <h2>{ui.timelineHeading}</h2>
          <MilestoneTimelineSvg nodes={timelineNodes} ariaLabel={ui.timelineAriaLabel} />
        </div>
      )}

      {result.ok && result.value.mode === 'chain' && (
        <div className="panel stack">
          <h2>{ui.chainTableHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colStep}</th>
                  <th>{ui.colOperation}</th>
                  <th>{ui.colFromDate}</th>
                  <th>{ui.colToDate}</th>
                  <th>{ui.colStepDelta}</th>
                  <th>{ui.colCumulativeDelta}</th>
                  <th>{ui.colNotes}</th>
                </tr>
              </thead>
              <tbody>
                {result.value.steps.map((step) => {
                  const sign = step.direction === 'add' ? '+' : '−';
                  const notes: string[] = [];
                  if (step.clamped && step.clampedFromDay !== null && step.clampedToDay !== null) {
                    notes.push(
                      `${ui.clampedBadge} (${step.clampedFromDay}→${step.clampedToDay})`,
                    );
                  }
                  if (step.rolledOver) {
                    notes.push(`${ui.rolledOverBadge} (+${step.rolledOverDays})`);
                  }
                  if (step.skippedWeekends > 0 || step.skippedHolidays > 0) {
                    notes.push(
                      `${ui.stepNoteSkipped}: ${step.skippedWeekends} ${ui.stepNoteWeekendShort}, ${step.skippedHolidays} ${ui.stepNoteHolidayShort}`,
                    );
                  }
                  return (
                    <tr key={step.id}>
                      <td dir="ltr">{step.stepIndex}</td>
                      <td dir="ltr">{`${sign}${step.amount} ${ui[UNIT_KEYS[step.unit]]}`}</td>
                      <td dir="ltr">{step.from.iso}</td>
                      <td dir="ltr">
                        <strong>{step.to.iso}</strong>
                      </td>
                      <td dir="ltr">
                        {formatSignedDelta(lang, step.stepCalendarDelta, ui.unitDaysShort)}
                      </td>
                      <td dir="ltr">
                        {formatSignedDelta(lang, step.cumulativeDelta, ui.unitDaysShort)}
                      </td>
                      <td>{notes.join(' · ') || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
