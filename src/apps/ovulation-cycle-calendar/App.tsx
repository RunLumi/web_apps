import { useEffect, useId, useMemo, useState, type CSSProperties } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalendar,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCircleCheck,
  IconEyeOff,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconShieldLock,
  IconSparkles,
  IconTrash,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  analyzeCycleHistory,
  BOUNDS,
  buildIcsCalendar,
  buildMultiMonthCalendar,
  buildTextSummary,
  buildWheelGeometry,
  classifyDate,
  DEFAULT_INPUT,
  getYearMonth,
  localDateToIso,
  parseIsoDateUtc,
  projectCycles,
  shiftYearMonth,
  validateCycleInput,
  type CalendarDayInfo,
  type CycleInput,
  type CyclePhaseId,
  type WheelGeometry,
} from './cycle';

const SAMPLE_HISTORY_DATES = '2026-09-07\n2026-10-06\n2026-11-03\n2026-12-01';

const PHASE_COLORS: Record<
  CyclePhaseId,
  { stroke: string; fill: string; border: string; text: string }
> = {
  menstrual: {
    stroke: '#e11d48',
    fill: 'rgba(225, 29, 72, 0.16)',
    border: 'rgba(225, 29, 72, 0.5)',
    text: '#be123c',
  },
  follicular: {
    stroke: '#64748b',
    fill: 'rgba(100, 116, 139, 0.1)',
    border: 'rgba(100, 116, 139, 0.35)',
    text: '#475569',
  },
  fertile: {
    stroke: '#0d9488',
    fill: 'rgba(13, 148, 136, 0.16)',
    border: 'rgba(13, 148, 136, 0.55)',
    text: '#0f766e',
  },
  ovulation: {
    stroke: '#7c3aed',
    fill: 'rgba(124, 58, 237, 0.22)',
    border: '#7c3aed',
    text: '#6d28d9',
  },
  pms: {
    stroke: '#d97706',
    fill: 'rgba(217, 119, 6, 0.14)',
    border: 'rgba(217, 119, 6, 0.65)',
    text: '#b45309',
  },
  luteal: {
    stroke: '#4f46e5',
    fill: 'rgba(79, 70, 229, 0.12)',
    border: 'rgba(79, 70, 229, 0.42)',
    text: '#4338ca',
  },
};

const PHASE_LABEL_KEYS: Record<CyclePhaseId, string> = {
  menstrual: 'phaseMenstrual',
  follicular: 'phaseFollicular',
  fertile: 'phaseFertile',
  ovulation: 'phaseOvulation',
  pms: 'phasePms',
  luteal: 'phaseLuteal',
};

const PHASE_NOTE_KEYS: Record<CyclePhaseId, string> = {
  menstrual: 'phaseNoteMenstrual',
  follicular: 'phaseNoteFollicular',
  fertile: 'phaseNoteFertile',
  ovulation: 'phaseNoteOvulation',
  pms: 'phaseNotePms',
  luteal: 'phaseNoteLuteal',
};

function formatShortDate(lang: AppProps['lang'], iso: string): string {
  const ts = parseIsoDateUtc(iso);
  if (ts === null) return iso;
  try {
    return new Intl.DateTimeFormat(getLocale(lang).code, {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(ts));
  } catch {
    return iso;
  }
}

function formatFullDate(lang: AppProps['lang'], iso: string): string {
  const ts = parseIsoDateUtc(iso);
  if (ts === null) return iso;
  try {
    return new Intl.DateTimeFormat(getLocale(lang).code, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(ts));
  } catch {
    return iso;
  }
}

function formatMonthTitle(lang: AppProps['lang'], year: number, month: number): string {
  try {
    return new Intl.DateTimeFormat(getLocale(lang).code, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month, 1)));
  } catch {
    return `${year}-${String(month + 1).padStart(2, '0')}`;
  }
}

function CycleWheelSvg({
  geometry,
  cycleLength,
  ui,
}: {
  geometry: WheelGeometry;
  cycleLength: number;
  ui: Record<string, string>;
}) {
  const { size, cx, cy, radius, strokeWidth, segments, pmsArc, ovulationX, ovulationY, markerDay, markerX, markerY, markerPhase, dayTicks } =
    geometry;
  const activeColor = markerPhase ? PHASE_COLORS[markerPhase].stroke : '#4f46e5';

  return (
    <svg
      role="img"
      aria-label={ui.wheelAria}
      viewBox={`0 0 ${size} ${size}`}
      style={{
        width: '100%',
        maxWidth: '280px',
        height: 'auto',
        display: 'block',
        margin: '0 auto',
        direction: 'ltr',
      }}
    >
      {/* Subtle base track */}
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.08}
        strokeWidth={strokeWidth}
      />

      {/* Main phase arcs */}
      {segments.map((seg) => (
        <path
          key={seg.id}
          d={seg.path}
          fill="none"
          stroke={PHASE_COLORS[seg.id].stroke}
          strokeWidth={strokeWidth}
          strokeOpacity={seg.id === 'follicular' ? 0.42 : seg.id === 'luteal' ? 0.52 : 0.85}
          strokeLinecap="butt"
        />
      ))}

      {/* Inner dashed PMS / late luteal window */}
      {pmsArc && (
        <path
          d={pmsArc.path}
          fill="none"
          stroke={PHASE_COLORS.pms.stroke}
          strokeWidth={6}
          strokeDasharray="6 4"
          strokeLinecap="round"
        />
      )}

      {/* Day ticks */}
      {dayTicks.map((t) => (
        <line
          key={t.day}
          x1={t.x1}
          y1={t.y1}
          x2={t.x2}
          y2={t.y2}
          stroke="currentColor"
          strokeOpacity={t.major ? 0.55 : 0.22}
          strokeWidth={t.major ? 1.5 : 1}
        />
      ))}

      {/* Day 1 anchor dot at 12 o'clock */}
      <circle
        cx={cx}
        cy={cy - radius - strokeWidth / 2 - 12}
        r={3}
        fill={PHASE_COLORS.menstrual.stroke}
      />

      {/* Peak ovulation marker */}
      <circle
        cx={ovulationX}
        cy={ovulationY}
        r={8}
        fill={PHASE_COLORS.ovulation.stroke}
        stroke="#ffffff"
        strokeWidth={2.5}
      />

      {/* Current / selected day pointer */}
      {markerDay !== null && markerX !== null && markerY !== null && (
        <circle
          cx={markerX}
          cy={markerY}
          r={6}
          fill={activeColor}
          stroke="#ffffff"
          strokeWidth={2}
        />
      )}

      {/* Center readout */}
      <text
        x={cx}
        y={cy - 18}
        textAnchor="middle"
        fontSize={12}
        fill="currentColor"
        opacity={0.72}
      >
        {ui.wheelCenterDay}
      </text>
      <text
        x={cx}
        y={cy + 14}
        textAnchor="middle"
        fontSize={34}
        fontWeight={700}
        fill="currentColor"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {markerDay !== null ? String(markerDay) : '—'}
      </text>
      <text
        x={cx}
        y={cy + 36}
        textAnchor="middle"
        fontSize={12}
        fill="currentColor"
        opacity={0.72}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {`${ui.ofWord} ${cycleLength}`}
      </text>
      {markerPhase && (
        <text
          x={cx}
          y={cy + 58}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill={activeColor}
        >
          {ui[PHASE_LABEL_KEYS[markerPhase]]}
        </text>
      )}
    </svg>
  );
}

function getCellStyle(day: CalendarDayInfo, isSelected: boolean): CSSProperties {
  const base: CSSProperties = {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '38px',
    padding: '0.2rem 0.1rem',
    borderRadius: '0.45rem',
    border: '1px solid transparent',
    background: 'transparent',
    color: 'inherit',
    cursor: 'pointer',
    fontSize: '0.82rem',
    fontWeight: day.isOvulationPeak || day.isPeriodStart ? 700 : 500,
    opacity: day.inCurrentMonth ? 1 : 0.35,
    fontVariantNumeric: 'tabular-nums',
    lineHeight: 1.15,
    minWidth: 0,
    width: '100%',
  };

  if (day.phase === 'ovulation') {
    base.background = PHASE_COLORS.ovulation.fill;
    base.border = `2px solid ${PHASE_COLORS.ovulation.border}`;
  } else if (day.phase === 'menstrual') {
    base.background = PHASE_COLORS.menstrual.fill;
    base.border = `1px solid ${PHASE_COLORS.menstrual.border}`;
  } else if (day.phase === 'fertile') {
    base.background = PHASE_COLORS.fertile.fill;
    base.border = `1px solid ${PHASE_COLORS.fertile.border}`;
  } else if (day.phase === 'pms') {
    base.background = PHASE_COLORS.pms.fill;
    base.border = `1px dashed ${PHASE_COLORS.pms.border}`;
  }

  if (day.isToday) {
    base.boxShadow = '0 0 0 2px var(--accent, #2563eb) inset';
  }
  if (isSelected) {
    base.outline = '2px solid currentColor';
    base.outlineOffset = '1px';
  }

  return base;
}

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;
  const isRtl = dir === 'rtl';

  const [input, setInput] = useState<CycleInput>(DEFAULT_INPUT);
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedIso, setSelectedIso] = useState<string>(DEFAULT_INPUT.lastPeriodStart);
  const [todayIso, setTodayIso] = useState<string | null>(null);
  const [discreetMode, setDiscreetMode] = useState(false);

  // Optional multi-cycle history calculator (in-memory only)
  const [showHistory, setShowHistory] = useState(false);
  const [historyText, setHistoryText] = useState('');
  const [historyDateDraft, setHistoryDateDraft] = useState('2026-12-01');
  const [appliedNotice, setAppliedNotice] = useState(false);

  // Set real local "today" only after mount so SSR and hydration are deterministic
  useEffect(() => {
    setTodayIso(localDateToIso(new Date()));
  }, []);

  const errors = useMemo(() => validateCycleInput(input), [input]);
  const isValid = errors.length === 0;

  const cycles = useMemo(
    () => (isValid ? projectCycles(input, 6) : []),
    [input, isValid],
  );
  const currentCycle = cycles[0] ?? null;

  const anchorYm = useMemo(() => getYearMonth(input.lastPeriodStart), [input.lastPeriodStart]);
  const viewYm = useMemo(
    () => shiftYearMonth(anchorYm.year, anchorYm.month, monthOffset),
    [anchorYm.year, anchorYm.month, monthOffset],
  );

  const monthGrids = useMemo(
    () => (isValid ? buildMultiMonthCalendar(viewYm.year, viewYm.month, 3, input, todayIso) : []),
    [viewYm.year, viewYm.month, input, isValid, todayIso],
  );

  const selectedDayInfo = useMemo(
    () => (isValid ? classifyDate(selectedIso, input, 12) : null),
    [selectedIso, input, isValid],
  );

  const wheelMarkerDay = useMemo(() => {
    if (!isValid) return null;
    if (selectedDayInfo && selectedDayInfo.cycleDay !== null) {
      return selectedDayInfo.cycleDay;
    }
    if (todayIso) {
      const todayInfo = classifyDate(todayIso, input, 12);
      if (todayInfo.cycleDay !== null) return todayInfo.cycleDay;
    }
    return 1;
  }, [isValid, selectedDayInfo, todayIso, input]);

  const wheelGeometry = useMemo(
    () => (isValid ? buildWheelGeometry(input, wheelMarkerDay, 280) : null),
    [isValid, input, wheelMarkerDay],
  );

  const historyAnalysis = useMemo(
    () => analyzeCycleHistory(historyText),
    [historyText],
  );

  const icsContent = useMemo(() => {
    if (!isValid || cycles.length === 0) return '';
    return buildIcsCalendar(
      cycles,
      {
        calendarName: ui.icsCalendarName,
        discreetCalendarName: ui.icsDiscreetCalendarName,
        periodTitle: ui.icsPeriodTitle,
        periodDesc: ui.icsPeriodDesc,
        fertileTitle: ui.icsFertileTitle,
        fertileDesc: ui.icsFertileDesc,
        ovulationTitle: ui.icsOvulationTitle,
        ovulationDesc: ui.icsOvulationDesc,
        pmsTitle: ui.icsPmsTitle,
        pmsDesc: ui.icsPmsDesc,
        discreetPeriodTitle: ui.icsDiscreetPeriodTitle,
        discreetFertileTitle: ui.icsDiscreetFertileTitle,
        discreetOvulationTitle: ui.icsDiscreetOvulationTitle,
        discreetPmsTitle: ui.icsDiscreetPmsTitle,
        discreetDesc: ui.icsDiscreetDesc,
      },
      { discreet: discreetMode, dtStampIso: input.lastPeriodStart },
    );
  }, [isValid, cycles, ui, discreetMode, input.lastPeriodStart]);

  const summaryText = useMemo(() => {
    if (!isValid || cycles.length === 0) return '';
    return buildTextSummary(
      cycles,
      {
        header: discreetMode ? ui.summaryHeaderDiscreet : ui.summaryHeader,
        cyclePrefix: ui.colCycle,
        period: discreetMode ? ui.icsDiscreetPeriodTitle : ui.colPeriod,
        fertile: discreetMode ? ui.icsDiscreetFertileTitle : ui.colFertile,
        ovulation: discreetMode ? ui.icsDiscreetOvulationTitle : ui.colOvulation,
        pms: discreetMode ? ui.icsDiscreetPmsTitle : ui.colPms,
        nextPeriod: ui.colNextPeriod,
        disclaimer: discreetMode ? ui.icsDiscreetDesc : ui.disclaimerBody,
        discreetNote: ui.summaryDiscreetNote,
      },
      discreetMode,
    );
  }, [isValid, cycles, ui, discreetMode]);

  const weekdayLabels = [
    ui.wdSun,
    ui.wdMon,
    ui.wdTue,
    ui.wdWed,
    ui.wdThu,
    ui.wdFri,
    ui.wdSat,
  ];

  const handleReset = () => {
    setInput(DEFAULT_INPUT);
    setMonthOffset(0);
    setSelectedIso(DEFAULT_INPUT.lastPeriodStart);
    setAppliedNotice(false);
  };

  const handleAddHistoryDate = () => {
    const trimmed = historyDateDraft.trim();
    if (!trimmed) return;
    setAppliedNotice(false);
    setHistoryText((prev) => {
      const existing = prev.trim();
      if (!existing) return trimmed;
      return `${existing}\n${trimmed}`;
    });
  };

  const handleRemoveHistoryDate = (target: string) => {
    setAppliedNotice(false);
    const remaining: string[] = historyAnalysis.sortedDates.filter((d) => d !== target);
    setHistoryText(remaining.join('\n'));
  };

  const handleApplyHistory = () => {
    if (historyAnalysis.averageRounded === null || !historyAnalysis.latestDate) return;
    const nextStart = historyAnalysis.latestDate;
    const nextCycleLen = historyAnalysis.averageRounded;
    setInput((prev) => ({
      ...prev,
      lastPeriodStart: nextStart,
      cycleLength: nextCycleLen,
    }));
    setSelectedIso(nextStart);
    setMonthOffset(0);
    setAppliedNotice(true);
  };

  const phaseBreakdownRows = useMemo(() => {
    if (!isValid || !wheelGeometry) return [];
    const counts = {
      menstrual: 0,
      follicular: 0,
      fertile: 0,
      luteal: 0,
    };
    for (const seg of wheelGeometry.segments) {
      const days = seg.endDay - seg.startDay + 1;
      if (seg.id === 'menstrual' || seg.id === 'follicular' || seg.id === 'fertile' || seg.id === 'luteal') {
        counts[seg.id] += Math.max(0, days);
      }
    }
    const items: Array<{ id: CyclePhaseId; days: number }> = [
      { id: 'menstrual', days: counts.menstrual },
      { id: 'follicular', days: counts.follicular },
      { id: 'fertile', days: counts.fertile },
      { id: 'luteal', days: counts.luteal },
    ];
    return items.filter((item) => item.days > 0);
  }, [isValid, wheelGeometry]);

  const buildDayAriaLabel = (day: CalendarDayInfo): string => {
    const dateLabel = formatFullDate(lang, day.iso);
    if (day.cycleDay === null || day.phase === null) {
      return dateLabel;
    }
    const parts: string[] = [
      dateLabel,
      `${ui.dayPrefix} ${day.cycleDay} ${ui.ofWord} ${day.cycleLength}`,
      ui[PHASE_LABEL_KEYS[day.phase]],
    ];
    if (day.isToday) parts.push(ui.todayLabel);
    return parts.join(' — ');
  };

  return (
    <div className="stack" dir={dir}>
      {/* Privacy reassurance badge */}
      <section
        className="panel"
        style={{
          borderColor: 'rgba(13, 148, 136, 0.4)',
          background: 'rgba(13, 148, 136, 0.06)',
        }}
      >
        <div
          className="row"
          style={{
            justifyContent: 'flex-start',
            alignItems: 'flex-start',
            gap: '0.65rem',
            flexWrap: 'wrap',
          }}
        >
          <IconShieldLock size={20} aria-hidden style={{ color: '#0d9488', flexShrink: 0, marginTop: '0.1rem' }} />
          <div className="stack" style={{ gap: '0.15rem', flex: '1 1 220px' }}>
            <strong style={{ fontSize: '0.96rem' }}>{ui.privacyBadgeTitle}</strong>
            <span className="meta">{ui.privacyBadgeBody}</span>
          </div>
        </div>
      </section>

      {/* Validation alert */}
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

      {/* Main split workbench: Parameters + Phase Wheel */}
      <div className="split">
        <div className="stack">
          <section className="panel stack">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconAdjustments size={19} aria-hidden />
                {ui.inputsHeading}
              </h2>
              <button type="button" className="btn" onClick={handleReset}>
                <IconRefresh size={16} aria-hidden />
                {ui.resetDefaults}
              </button>
            </div>

            <label htmlFor={`${uid}-start`}>
              <span>{ui.lastPeriodLabel}</span>
              <input
                id={`${uid}-start`}
                type="date"
                value={input.lastPeriodStart}
                style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                onChange={(e) => {
                  const val = e.target.value;
                  setInput((prev) => ({ ...prev, lastPeriodStart: val }));
                  if (parseIsoDateUtc(val) !== null) {
                    setSelectedIso(val);
                    setMonthOffset(0);
                  }
                }}
              />
            </label>

            <Range
              label={ui.cycleLengthLabel}
              value={input.cycleLength}
              min={BOUNDS.minCycleLength}
              max={BOUNDS.maxCycleLength}
              step={1}
              unit={` ${ui.daysUnit}`}
              onChange={(v) => setInput((prev) => ({ ...prev, cycleLength: v }))}
            />

            <Range
              label={ui.periodDurationLabel}
              value={input.periodDuration}
              min={BOUNDS.minPeriodDuration}
              max={BOUNDS.maxPeriodDuration}
              step={1}
              unit={` ${ui.daysUnit}`}
              onChange={(v) => setInput((prev) => ({ ...prev, periodDuration: v }))}
            />

            <Range
              label={ui.lutealLengthLabel}
              value={input.lutealLength}
              min={BOUNDS.minLutealLength}
              max={BOUNDS.maxLutealLength}
              step={1}
              unit={` ${ui.daysUnit}`}
              onChange={(v) => setInput((prev) => ({ ...prev, lutealLength: v }))}
            />

            <span className="meta" style={{ display: 'inline-flex', alignItems: 'flex-start', gap: '0.35rem' }}>
              <IconInfoCircle size={15} aria-hidden style={{ flexShrink: 0, marginTop: '0.12rem' }} />
              {ui.lutealHint}
            </span>
          </section>

          {/* Optional Multi-Cycle History Average Calculator */}
          <section className="panel stack">
            <button
              type="button"
              className="btn"
              aria-expanded={showHistory}
              onClick={() => setShowHistory((s) => !s)}
              style={{ justifyContent: 'space-between', width: '100%' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <IconSparkles size={17} aria-hidden />
                {ui.historyToggle}
              </span>
              <span style={{ fontSize: '0.85rem' }}>{showHistory ? '−' : '+'}</span>
            </button>

            {showHistory && (
              <div className="stack" style={{ gap: '0.75rem' }}>
                <p className="meta" style={{ margin: 0 }}>{ui.historyDesc}</p>

                <div className="pair" style={{ alignItems: 'flex-end' }}>
                  <label htmlFor={`${uid}-hist-add`}>
                    <span>{ui.historyAddDateLabel}</span>
                    <input
                      id={`${uid}-hist-add`}
                      type="date"
                      value={historyDateDraft}
                      style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                      onChange={(e) => setHistoryDateDraft(e.target.value)}
                    />
                  </label>
                  <button type="button" className="btn" onClick={handleAddHistoryDate}>
                    <IconPlus size={16} aria-hidden />
                    {ui.historyAddBtn}
                  </button>
                </div>

                <label htmlFor={`${uid}-hist-paste`}>
                  <span>{ui.historyPasteLabel}</span>
                  <textarea
                    id={`${uid}-hist-paste`}
                    rows={4}
                    placeholder={ui.historyPastePlaceholder}
                    value={historyText}
                    style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}
                    onChange={(e) => {
                      setHistoryText(e.target.value);
                      setAppliedNotice(false);
                    }}
                  />
                </label>

                <div className="actions" style={{ flexWrap: 'wrap', gap: '0.45rem' }}>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setHistoryText(SAMPLE_HISTORY_DATES);
                      setAppliedNotice(false);
                    }}
                  >
                    <IconCalendar size={16} aria-hidden />
                    {ui.historyLoadSample}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setHistoryText('');
                      setAppliedNotice(false);
                    }}
                  >
                    <IconTrash size={16} aria-hidden />
                    {ui.historyClearBtn}
                  </button>
                </div>

                {historyAnalysis.sortedDates.length > 0 && (
                  <div className="stack" style={{ gap: '0.35rem' }}>
                    <span className="meta">{ui.historyDatesListLabel}</span>
                    <div className="actions" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                      {historyAnalysis.sortedDates.map((d) => (
                        <button
                          key={d}
                          type="button"
                          className="btn"
                          aria-label={`${ui.historyRemoveDateAria}: ${d}`}
                          style={{
                            padding: '0.25rem 0.55rem',
                            fontSize: '0.82rem',
                            direction: 'ltr',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                          onClick={() => handleRemoveHistoryDate(d)}
                        >
                          {d}
                          <IconTrash size={13} aria-hidden />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {historyAnalysis.invalidEntries.length > 0 && (
                  <div className="meta" role="alert" style={{ color: '#b45309' }}>
                    {ui.historyInvalidWarning}:{' '}
                    <span style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>
                      {historyAnalysis.invalidEntries.join(', ')}
                    </span>
                  </div>
                )}

                {historyAnalysis.truncatedCount > 0 && (
                  <div className="meta" style={{ color: '#b45309' }}>
                    {ui.historyTruncatedWarning}
                  </div>
                )}

                {historyAnalysis.ignoredIntervals.length > 0 && (
                  <div className="meta" style={{ color: '#b45309' }}>
                    {ui.historyIgnoredGaps}:{' '}
                    <span style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                      {historyAnalysis.ignoredIntervals.join(', ')}
                    </span>
                  </div>
                )}

                {historyAnalysis.averageExact === null ? (
                  <span className="meta">{ui.historyNeedMore}</span>
                ) : (
                  <div className="stack" style={{ gap: '0.6rem' }}>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                        gap: '0.5rem',
                      }}
                    >
                      <div className="stat">
                        <span className="meta">{ui.historyStatAvg}</span>
                        <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(lang, historyAnalysis.averageExact, {
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 1,
                          })}{' '}
                          {ui.daysUnit}
                        </strong>
                      </div>
                      <div className="stat">
                        <span className="meta">{ui.historyStatRange}</span>
                        <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {historyAnalysis.minDays}–{historyAnalysis.maxDays} {ui.daysUnit}
                        </strong>
                      </div>
                      <div className="stat">
                        <span className="meta">{ui.historyStatStdDev}</span>
                        <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(lang, historyAnalysis.stdDev ?? 0, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{' '}
                          {ui.daysUnit}
                        </strong>
                      </div>
                      <div className="stat">
                        <span className="meta">{ui.historyStatRegularity}</span>
                        <strong
                          style={{
                            color: historyAnalysis.regularity === 'regular' ? '#0f766e' : '#b45309',
                          }}
                        >
                          {historyAnalysis.regularity === 'regular'
                            ? ui.historyRegular
                            : ui.historyVariable}
                        </strong>
                      </div>
                    </div>

                    <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {ui.historyStatIntervals}:{' '}
                      <span style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>
                        {historyAnalysis.validIntervals.join(', ')}
                      </span>{' '}
                      · {ui.historyRegularRule}
                    </span>

                    <div className="actions" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <button type="button" className="btn primary" onClick={handleApplyHistory}>
                        <IconCircleCheck size={16} aria-hidden />
                        {ui.historyApplyBtn}
                      </button>
                      {appliedNotice && (
                        <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: '#0f766e' }}>
                          <IconCheck size={15} aria-hidden />
                          {ui.historyAppliedNotice}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right: Key Summary Cards + Circular Phase Wheel */}
        <div className="stack">
          {currentCycle && (
            <section className="panel stack">
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                  gap: '0.6rem',
                }}
              >
                <div className="stat" style={{ borderInlineStart: `4px solid ${PHASE_COLORS.menstrual.stroke}` }}>
                  <span className="meta">{ui.summaryNextPeriod}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatShortDate(lang, currentCycle.nextPeriodStart)}
                  </strong>
                  <span className="meta" style={{ direction: 'ltr', fontVariantNumeric: 'tabular-nums' }}>
                    {currentCycle.nextPeriodStart}
                  </span>
                </div>

                <div className="stat" style={{ borderInlineStart: `4px solid ${PHASE_COLORS.ovulation.stroke}` }}>
                  <span className="meta">{ui.summaryOvulation}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatShortDate(lang, currentCycle.ovulationDate)}
                  </strong>
                  <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {ui.dayPrefix} {currentCycle.ovulationDay} · {currentCycle.ovulationDate}
                  </span>
                </div>

                <div className="stat" style={{ borderInlineStart: `4px solid ${PHASE_COLORS.fertile.stroke}` }}>
                  <span className="meta">{ui.summaryFertile}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatShortDate(lang, currentCycle.fertileStart)} – {formatShortDate(lang, currentCycle.fertileEnd)}
                  </strong>
                </div>

                <div className="stat" style={{ borderInlineStart: `4px solid ${PHASE_COLORS.pms.stroke}` }}>
                  <span className="meta">{ui.summaryPms}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {currentCycle.pmsStart && currentCycle.pmsEnd
                      ? `${formatShortDate(lang, currentCycle.pmsStart)} – ${formatShortDate(lang, currentCycle.pmsEnd)}`
                      : ui.summaryNone}
                  </strong>
                </div>
              </div>
            </section>
          )}

          {wheelGeometry && (
            <section className="panel stack">
              <h2 style={{ margin: 0 }}>{ui.wheelHeading}</h2>
              <CycleWheelSvg geometry={wheelGeometry} cycleLength={input.cycleLength} ui={ui} />

              <div className="stack" style={{ gap: '0.35rem' }}>
                <span className="meta">{ui.wheelPhaseShareLabel}</span>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                    gap: '0.4rem',
                  }}
                >
                  {phaseBreakdownRows.map((row) => (
                    <div
                      key={row.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.4rem',
                        padding: '0.35rem 0.55rem',
                        borderRadius: '0.45rem',
                        border: `1px solid ${PHASE_COLORS[row.id].border}`,
                        background: PHASE_COLORS[row.id].fill,
                        fontSize: '0.82rem',
                      }}
                    >
                      <span>{ui[PHASE_LABEL_KEYS[row.id]]}</span>
                      <strong style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                        {formatPercent(lang, row.days / input.cycleLength)}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* 3-Month Color-Coded Calendar Grid */}
      {isValid && monthGrids.length > 0 && (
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
              <IconCalendar size={19} aria-hidden />
              {ui.calendarHeading}
            </h2>

            <div className="actions" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                aria-label={ui.prevMonthAria}
                onClick={() => setMonthOffset((m) => m - 1)}
              >
                <IconChevronLeft
                  size={17}
                  aria-hidden
                  style={{ transform: isRtl ? 'scaleX(-1)' : undefined }}
                />
              </button>
              <button type="button" className="btn" onClick={() => setMonthOffset(0)}>
                {ui.jumpStartBtn}
              </button>
              <button
                type="button"
                className="btn"
                aria-label={ui.nextMonthAria}
                onClick={() => setMonthOffset((m) => m + 1)}
              >
                <IconChevronRight
                  size={17}
                  aria-hidden
                  style={{ transform: isRtl ? 'scaleX(-1)' : undefined }}
                />
              </button>
            </div>
          </div>

          {/* Legend */}
          <div
            className="actions"
            aria-label={ui.legendLabel}
            style={{ flexWrap: 'wrap', gap: '0.65rem', fontSize: '0.84rem' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '14px',
                  height: '14px',
                  borderRadius: '4px',
                  background: PHASE_COLORS.menstrual.fill,
                  border: `1px solid ${PHASE_COLORS.menstrual.border}`,
                }}
              />
              {ui.phaseMenstrual}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '14px',
                  height: '14px',
                  borderRadius: '4px',
                  background: PHASE_COLORS.fertile.fill,
                  border: `1px solid ${PHASE_COLORS.fertile.border}`,
                }}
              />
              {ui.phaseFertile}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '14px',
                  height: '14px',
                  borderRadius: '50%',
                  background: PHASE_COLORS.ovulation.fill,
                  border: `2px solid ${PHASE_COLORS.ovulation.border}`,
                }}
              />
              {ui.phaseOvulation}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '14px',
                  height: '14px',
                  borderRadius: '4px',
                  background: PHASE_COLORS.pms.fill,
                  border: `1px dashed ${PHASE_COLORS.pms.border}`,
                }}
              />
              {ui.phasePms}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '14px',
                  height: '14px',
                  borderRadius: '4px',
                  boxShadow: '0 0 0 2px var(--accent, #2563eb) inset',
                }}
              />
              {ui.todayLabel}
            </span>
          </div>

          {/* 3-Month Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
              gap: '1rem',
            }}
          >
            {monthGrids.map((mg) => (
              <div
                key={mg.monthIso}
                className="stack"
                style={{
                  gap: '0.45rem',
                  padding: '0.75rem',
                  borderRadius: '0.6rem',
                  border: '1px solid var(--border, rgba(125,125,125,0.22))',
                  minWidth: 0,
                }}
              >
                <strong style={{ textAlign: 'center', fontSize: '0.96rem' }}>
                  {formatMonthTitle(lang, mg.year, mg.month)}
                </strong>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                    gap: '2px',
                    textAlign: 'center',
                  }}
                >
                  {weekdayLabels.map((wd) => (
                    <span
                      key={wd}
                      className="meta"
                      style={{ fontSize: '0.74rem', fontWeight: 600, padding: '0.2rem 0' }}
                    >
                      {wd}
                    </span>
                  ))}

                  {mg.weeks.flat().map((day) => {
                    const isSelected = day.iso === selectedIso;
                    return (
                      <button
                        key={`${mg.monthIso}-${day.iso}`}
                        type="button"
                        aria-label={buildDayAriaLabel(day)}
                        aria-pressed={isSelected}
                        style={getCellStyle(day, isSelected)}
                        onClick={() => setSelectedIso(day.iso)}
                      >
                        <span>{day.dayOfMonth}</span>
                        {day.isOvulationPeak && (
                          <span
                            aria-hidden="true"
                            style={{
                              width: '5px',
                              height: '5px',
                              borderRadius: '50%',
                              background: PHASE_COLORS.ovulation.stroke,
                              marginTop: '1px',
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Selected Day Details */}
          <div
            style={{
              padding: '0.75rem 0.9rem',
              borderRadius: '0.55rem',
              border: '1px solid var(--border, rgba(125,125,125,0.22))',
            }}
          >
            <div
              className="row"
              style={{
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.45rem',
              }}
            >
              <strong style={{ fontSize: '0.94rem' }}>
                {ui.selectedDayHeading}: {formatFullDate(lang, selectedIso)}
              </strong>
              {selectedDayInfo?.isOvulationPeak && (
                <span
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    padding: '0.15rem 0.5rem',
                    borderRadius: '999px',
                    background: PHASE_COLORS.ovulation.fill,
                    border: `1px solid ${PHASE_COLORS.ovulation.border}`,
                    color: PHASE_COLORS.ovulation.text,
                  }}
                >
                  {ui.selectedDayPeakBadge}
                </span>
              )}
            </div>

            {selectedDayInfo && selectedDayInfo.phase !== null && selectedDayInfo.cycleDay !== null ? (
              <div className="stack" style={{ gap: '0.25rem', marginTop: '0.35rem' }}>
                <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {ui.selectedDayCycleLabel} #{selectedDayInfo.cycleNumber} · {ui.dayPrefix}{' '}
                  {selectedDayInfo.cycleDay} {ui.ofWord} {input.cycleLength} ·{' '}
                  {ui.selectedDayPhaseLabel}: <strong>{ui[PHASE_LABEL_KEYS[selectedDayInfo.phase]]}</strong>
                </span>
                <span className="meta">{ui[PHASE_NOTE_KEYS[selectedDayInfo.phase]]}</span>
              </div>
            ) : (
              <p className="meta" style={{ margin: '0.35rem 0 0' }}>
                {ui.selectedDayOutside}
              </p>
            )}
          </div>
        </section>
      )}

      {/* 6-Cycle Upcoming Timeline Table */}
      {isValid && cycles.length > 0 && (
        <section className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.timelineHeading}</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colCycle}</th>
                  <th>{ui.colPeriod}</th>
                  <th>{ui.colFertile}</th>
                  <th>{ui.colOvulation}</th>
                  <th>{ui.colPms}</th>
                  <th>{ui.colNextPeriod}</th>
                </tr>
              </thead>
              <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                {cycles.map((c) => (
                  <tr key={c.cycleNumber}>
                    <td style={{ fontWeight: 600 }}>#{c.cycleNumber}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatShortDate(lang, c.periodStart)} – {formatShortDate(lang, c.periodEnd)}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatShortDate(lang, c.fertileStart)} – {formatShortDate(lang, c.fertileEnd)}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                      {formatShortDate(lang, c.ovulationDate)}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {c.pmsStart && c.pmsEnd
                        ? `${formatShortDate(lang, c.pmsStart)} – ${formatShortDate(lang, c.pmsEnd)}`
                        : ui.summaryNone}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatShortDate(lang, c.nextPeriodStart)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Export & Discreet Mode */}
      {isValid && cycles.length > 0 && (
        <section className="panel stack">
          <h2 style={{ margin: 0 }}>{ui.exportHeading}</h2>

          <label
            htmlFor={`${uid}-discreet`}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.6rem',
              cursor: 'pointer',
            }}
          >
            <input
              id={`${uid}-discreet`}
              type="checkbox"
              checked={discreetMode}
              onChange={(e) => setDiscreetMode(e.target.checked)}
              style={{ width: 'auto', marginTop: '0.2rem' }}
            />
            <span className="stack" style={{ gap: '0.15rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                <IconEyeOff size={16} aria-hidden />
                {ui.discreetToggleLabel}
              </span>
              <span className="meta">{ui.discreetToggleHint}</span>
            </span>
          </label>

          <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <Download
              common={common}
              text={icsContent}
              name={discreetMode ? 'personal-schedule.ics' : 'cycle-calendar.ics'}
              type="text/calendar"
            />
            <Copy text={summaryText} common={common} />
          </div>

          <div className="stack" style={{ gap: '0.35rem' }}>
            <span className="meta">{ui.summaryPreviewLabel}</span>
            <pre
              dir={dir}
              className="output"
              style={{
                margin: 0,
                maxHeight: '220px',
                overflow: 'auto',
                whiteSpace: 'pre-wrap',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {summaryText}
            </pre>
          </div>
        </section>
      )}

      {/* Non-contraceptive educational disclaimer */}
      <section
        className="panel"
        role="note"
        style={{ borderColor: 'rgba(217, 119, 6, 0.45)', background: 'rgba(217, 119, 6, 0.06)' }}
      >
        <div className="row" style={{ justifyContent: 'flex-start', alignItems: 'flex-start', gap: '0.6rem' }}>
          <IconAlertTriangle size={19} aria-hidden style={{ color: '#d97706', flexShrink: 0, marginTop: '0.1rem' }} />
          <div className="stack" style={{ gap: '0.2rem' }}>
            <strong>{ui.disclaimerTitle}</strong>
            <span className="meta">{ui.disclaimerBody}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
