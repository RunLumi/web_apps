import { useEffect, useState } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalendar,
  IconClock,
  IconDownload,
  IconInfoCircle,
  IconMoon,
  IconRefresh,
  IconSparkles,
  IconSun,
} from '@tabler/icons-react';
import { Copy, Range } from '../../components/Controls';
import { formatPercent } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  AGE_GUIDELINES,
  DEFAULT_CAFFEINE_HALF_LIFE_HOURS,
  DEFAULT_CAFFEINE_TARGET_FRACTION,
  DEFAULT_CYCLE_MINUTES,
  DEFAULT_FALLBACK_TIME,
  DEFAULT_ONSET_MINUTES,
  DEFAULT_REMINDER_LEAD_MINUTES,
  MAX_CAFFEINE_HALF_LIFE_HOURS,
  MAX_CYCLE_MINUTES,
  MAX_ONSET_MINUTES,
  MIN_CAFFEINE_HALF_LIFE_HOURS,
  MIN_CYCLE_MINUTES,
  MIN_ONSET_MINUTES,
  buildCycleWave,
  buildWindDownSchedule,
  calculateCaffeineCutoff,
  calculateSleepOptions,
  formatDuration,
  formatTime,
  formatTimeInputValue,
  formatUtcStamp,
  generateBedtimeIcs,
  getAgeGuideline,
  isValidCycleMinutes,
  isValidHalfLife,
  isValidOnsetMinutes,
  parseTimeInput,
  pickDefaultCycles,
  type AgeGroupId,
  type CaffeineTargetFraction,
  type CalendarDateParts,
  type ClockFormat,
  type SleepMode,
  type SleepOption,
  type WindDownStepId,
} from './sleep';

const FALLBACK_DATE: CalendarDateParts = { year: 2026, month: 1, day: 1 };

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

function getLocalClockSnapshot(): { timeStr: string; dateParts: CalendarDateParts; utcStamp: string } {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  return {
    timeStr: formatTimeInputValue(minutes),
    dateParts: {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
    },
    utcStamp: formatUtcStamp(now),
  };
}

function ageLabel(id: AgeGroupId, ui: Record<string, string>): string {
  if (id === 'child') return ui.ageChild;
  if (id === 'teen') return ui.ageTeen;
  if (id === 'older-adult') return ui.ageOlderAdult;
  return ui.ageAdult;
}

function qualityLabel(quality: SleepOption['quality'], ui: Record<string, string>): string {
  if (quality === 'optimal') return ui.recommendedBadge;
  if (quality === 'adequate') return ui.adequateBadge;
  return ui.shortBadge;
}

function dayOffsetLabel(offset: number, ui: Record<string, string>): string {
  if (offset < 0) return ui.dayPrev;
  if (offset > 0) return ui.dayNext;
  return ui.daySame;
}

function stepText(id: WindDownStepId, ui: Record<string, string>): { title: string; desc: string } {
  switch (id) {
    case 'caffeine':
      return { title: ui.stepCaffeine, desc: ui.stepCaffeineDesc };
    case 'meal':
      return { title: ui.stepMeal, desc: ui.stepMealDesc };
    case 'brightLight':
      return { title: ui.stepBrightLight, desc: ui.stepBrightLightDesc };
    case 'screens':
      return { title: ui.stepScreens, desc: ui.stepScreensDesc };
    case 'coolRoom':
      return { title: ui.stepCoolRoom, desc: ui.stepCoolRoomDesc };
    case 'lightsOut':
      return { title: ui.stepLightsOut, desc: ui.stepLightsOutDesc };
  }
}

function formatCaffeinePercent(lang: AppProps['lang'], fraction: CaffeineTargetFraction): string {
  return formatPercent(lang, fraction);
}

export default function App({ lang, ui, common }: AppProps) {
  const [mode, setMode] = useState<SleepMode>('wake-at');
  const [targetTime, setTargetTime] = useState('07:00');
  const [clockFormat, setClockFormat] = useState<ClockFormat>('24h');
  const [cycleMinutes, setCycleMinutes] = useState(DEFAULT_CYCLE_MINUTES);
  const [onsetMinutes, setOnsetMinutes] = useState(DEFAULT_ONSET_MINUTES);
  const [ageGroup, setAgeGroup] = useState<AgeGroupId>('adult');
  const [halfLifeHours, setHalfLifeHours] = useState(DEFAULT_CAFFEINE_HALF_LIFE_HOURS);
  const [targetRemaining, setTargetRemaining] = useState<CaffeineTargetFraction>(
    DEFAULT_CAFFEINE_TARGET_FRACTION,
  );
  const [repeatDaily, setRepeatDaily] = useState(true);
  const [selectedCycles, setSelectedCycles] = useState<number>(5);
  const [checkedSteps, setCheckedSteps] = useState<Partial<Record<WindDownStepId, boolean>>>({});

  // SSR-safe local clock state: starts at DEFAULT_FALLBACK_TIME until hydrated.
  const [nowTimeStr, setNowTimeStr] = useState(DEFAULT_FALLBACK_TIME);
  const [todayParts, setTodayParts] = useState<CalendarDateParts>(FALLBACK_DATE);
  const [nowUtcStamp, setNowUtcStamp] = useState('20260101T000000Z');

  useEffect(() => {
    const sync = () => {
      const snap = getLocalClockSnapshot();
      setNowTimeStr(snap.timeStr);
      setTodayParts(snap.dateParts);
      setNowUtcStamp(snap.utcStamp);
    };
    sync();
    if (mode !== 'sleep-now') return;
    const id = window.setInterval(sync, 30000);
    return () => window.clearInterval(id);
  }, [mode]);

  const refreshNow = () => {
    const snap = getLocalClockSnapshot();
    setNowTimeStr(snap.timeStr);
    setTodayParts(snap.dateParts);
    setNowUtcStamp(snap.utcStamp);
  };

  const anchorStr = mode === 'sleep-now' ? nowTimeStr : targetTime;
  const anchorMinutes = parseTimeInput(anchorStr);
  const paramsValid =
    isValidCycleMinutes(cycleMinutes) &&
    isValidOnsetMinutes(onsetMinutes) &&
    isValidHalfLife(halfLifeHours);

  let errorMsg = '';
  if (anchorMinutes === null) {
    errorMsg = ui.errorInvalidTime;
  } else if (!paramsValid) {
    errorMsg = ui.errorInvalidParams;
  }

  const options =
    errorMsg || anchorMinutes === null
      ? null
      : calculateSleepOptions({
          mode,
          anchorMinutesOfDay: anchorMinutes,
          cycleMinutes,
          onsetMinutes,
          ageGroup,
        });

  const activeOption: SleepOption | null = options
    ? options.find((opt) => opt.cycles === selectedCycles) ??
      options.find((opt) => opt.cycles === pickDefaultCycles(options)) ??
      options[0]
    : null;

  const guideline = getAgeGuideline(ageGroup);

  const bedtimeMinutes =
    activeOption && anchorMinutes !== null
      ? mode === 'wake-at'
        ? activeOption.targetMinutesOfDay
        : anchorMinutes
      : null;

  const bedtimeDayOffset =
    activeOption !== null ? (mode === 'wake-at' ? activeOption.dayOffset : 0) : 0;

  const wakeMinutes =
    activeOption && anchorMinutes !== null
      ? mode === 'wake-at'
        ? anchorMinutes
        : activeOption.targetMinutesOfDay
      : null;

  const wakeDayOffset =
    activeOption !== null ? (mode === 'wake-at' ? 0 : activeOption.dayOffset) : 0;

  const caffeine =
    bedtimeMinutes !== null && paramsValid
      ? calculateCaffeineCutoff({
          bedtimeMinutesOfDay: bedtimeMinutes,
          bedtimeDayOffset,
          halfLifeHours,
          targetRemainingFraction: targetRemaining,
        })
      : null;

  const windDown =
    bedtimeMinutes !== null && caffeine !== null
      ? buildWindDownSchedule(bedtimeMinutes, bedtimeDayOffset, caffeine.minutesBeforeBed)
      : [];

  const wave =
    activeOption !== null
      ? buildCycleWave(activeOption.cycles, cycleMinutes, onsetMinutes)
      : null;

  const fmtDur = (mins: number) => formatDuration(mins, ui.unitH, ui.unitM);
  const caffeinePct = formatCaffeinePercent(lang, targetRemaining);

  const summary =
    activeOption && bedtimeMinutes !== null && wakeMinutes !== null && caffeine !== null
      ? [
          ui.summaryTitle,
          `${ui.summaryCycles}: ${fillTemplate(ui.cyclesCount, { count: activeOption.cycles })}`,
          `${ui.bedtimeLabel}: ${formatTime(bedtimeMinutes, clockFormat)}`,
          `${ui.wakeUpLabel}: ${formatTime(wakeMinutes, clockFormat)}`,
          `${ui.summarySleep}: ${fmtDur(activeOption.sleepMinutes)}`,
          `${ui.summaryInBed}: ${fmtDur(activeOption.totalInBedMinutes)}`,
          `${ui.summaryCaffeine}: ${formatTime(caffeine.cutoffMinutesOfDay, clockFormat)}`,
        ].join('\n')
      : '';

  const handleDownloadIcs = () => {
    if (!activeOption || bedtimeMinutes === null || wakeMinutes === null || !caffeine) return;
    const icsTitle = fillTemplate(ui.icsTitle, { cycles: activeOption.cycles });
    const icsDescription = fillTemplate(ui.icsDescription, {
      bed: formatTime(bedtimeMinutes, clockFormat),
      wake: formatTime(wakeMinutes, clockFormat),
      sleep: fmtDur(activeOption.sleepMinutes),
      caffeine: formatTime(caffeine.cutoffMinutesOfDay, clockFormat),
    });
    const ics = generateBedtimeIcs({
      title: icsTitle,
      description: icsDescription,
      bedtimeDate: todayParts,
      bedtimeMinutesOfDay: bedtimeMinutes,
      wakeMinutesOfDay: wakeMinutes,
      reminderLeadMinutes: DEFAULT_REMINDER_LEAD_MINUTES,
      repeatDaily,
      uid: `sleep-cycle-${activeOption.cycles}c-${bedtimeMinutes}@runlumi.app`,
      dtStampUtc: nowUtcStamp,
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    a.download = `sleep-schedule-${activeOption.cycles}-cycles.ics`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };

  const subtitle =
    mode === 'wake-at'
      ? ui.resultSubtitleWake
      : mode === 'bed-at'
        ? ui.resultSubtitleBed
        : ui.resultSubtitleNow;

  const toggleStep = (id: WindDownStepId) => {
    setCheckedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleModeChange = (nextMode: SleepMode) => {
    setMode(nextMode);
    if (nextMode === 'bed-at' && targetTime === '07:00') {
      setTargetTime('23:00');
    } else if (nextMode === 'wake-at' && targetTime === '23:00') {
      setTargetTime('07:00');
    }
  };

  return (
    <div className="split">
      <div className="stack">
        <div className="actions" role="group" aria-label={ui.modeLabel}>
          <button
            type="button"
            className="btn"
            aria-pressed={mode === 'wake-at'}
            onClick={() => handleModeChange('wake-at')}
          >
            <IconSun size={18} aria-hidden />
            {ui.modeWakeAt}
          </button>
          <button
            type="button"
            className="btn"
            aria-pressed={mode === 'bed-at'}
            onClick={() => handleModeChange('bed-at')}
          >
            <IconMoon size={18} aria-hidden />
            {ui.modeBedAt}
          </button>
          <button
            type="button"
            className="btn"
            aria-pressed={mode === 'sleep-now'}
            onClick={() => handleModeChange('sleep-now')}
          >
            <IconClock size={18} aria-hidden />
            {ui.modeSleepNow}
          </button>
        </div>

        <div className="panel stack">
          {mode === 'sleep-now' ? (
            <div className="stack">
              <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <p className="meta">{ui.currentTimeLabel}</p>
                  <span className="stat" dir="ltr">
                    {anchorMinutes !== null ? formatTime(anchorMinutes, clockFormat) : nowTimeStr}
                  </span>
                </div>
                <button type="button" className="btn" onClick={refreshNow}>
                  <IconRefresh size={18} aria-hidden />
                  {ui.refreshTime}
                </button>
              </div>
              <p className="meta">{ui.clockSyncHint}</p>
            </div>
          ) : (
            <label>
              {mode === 'wake-at' ? ui.wakeTimeLabel : ui.bedTimeLabel}
              <input
                type="time"
                dir="ltr"
                value={targetTime}
                onChange={(e) => setTargetTime(e.target.value)}
              />
            </label>
          )}

          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="meta">{ui.clockFormatLabel}</span>
            <div className="actions" role="group" aria-label={ui.clockFormatLabel}>
              <button
                type="button"
                className="btn"
                aria-pressed={clockFormat === '12h'}
                onClick={() => setClockFormat('12h')}
              >
                {ui.format12h}
              </button>
              <button
                type="button"
                className="btn"
                aria-pressed={clockFormat === '24h'}
                onClick={() => setClockFormat('24h')}
              >
                {ui.format24h}
              </button>
            </div>
          </div>
        </div>

        <div className="panel stack">
          <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
            <IconAdjustments size={18} aria-hidden />
            <h2>{ui.personalizeHeading}</h2>
          </div>

          <Range
            label={ui.cycleLengthLabel}
            value={cycleMinutes}
            min={MIN_CYCLE_MINUTES}
            max={MAX_CYCLE_MINUTES}
            step={1}
            unit={` ${ui.unitMin}`}
            onChange={setCycleMinutes}
          />

          <Range
            label={ui.onsetLabel}
            value={onsetMinutes}
            min={MIN_ONSET_MINUTES}
            max={MAX_ONSET_MINUTES}
            step={1}
            unit={` ${ui.unitMin}`}
            onChange={setOnsetMinutes}
          />

          <label>
            {ui.ageGroupLabel}
            <select
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value as AgeGroupId)}
            >
              {AGE_GUIDELINES.map((g) => (
                <option key={g.id} value={g.id}>
                  {ageLabel(g.id, ui)} ({fillTemplate(ui.ageRangeYears, { range: g.ageRange })})
                </option>
              ))}
            </select>
            <span className="meta">
              {ui.ageGuidelineLabel}:{' '}
              {fillTemplate(ui.hoursBand, { min: guideline.minHours, max: guideline.maxHours })}
            </span>
          </label>
        </div>

        <div className="panel stack">
          <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
            <IconSparkles size={18} aria-hidden />
            <h2>{ui.caffeineHeading}</h2>
          </div>

          <Range
            label={ui.caffeineHalfLifeLabel}
            value={halfLifeHours}
            min={MIN_CAFFEINE_HALF_LIFE_HOURS}
            max={MAX_CAFFEINE_HALF_LIFE_HOURS}
            step={0.5}
            unit={` ${ui.unitHour}`}
            onChange={setHalfLifeHours}
          />

          <label>
            {ui.caffeineTargetLabel}
            <select
              value={String(targetRemaining)}
              onChange={(e) =>
                setTargetRemaining(Number(e.target.value) as CaffeineTargetFraction)
              }
            >
              <option value="0.25">{ui.caffeineTarget25}</option>
              <option value="0.125">{ui.caffeineTarget125}</option>
            </select>
          </label>

          <label className="row">
            <span>{ui.repeatDailyLabel}</span>
            <input
              type="checkbox"
              checked={repeatDaily}
              onChange={(e) => setRepeatDaily(e.target.checked)}
            />
          </label>
        </div>
      </div>

      <div className="panel stack">
        <h2>{ui.resultHeading}</h2>

        {errorMsg ? (
          <div className="row" role="alert" style={{ gap: 8, justifyContent: 'flex-start', color: 'var(--risk)' }}>
            <IconAlertTriangle size={18} aria-hidden />
            <span>{errorMsg}</span>
          </div>
        ) : options && activeOption && bedtimeMinutes !== null && wakeMinutes !== null && caffeine && wave ? (
          <div className="stack" aria-live="polite">
            <p className="meta">{subtitle}</p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 12,
              }}
            >
              {options.map((opt) => {
                const isSelected = opt.cycles === activeOption.cycles;
                const badgeColor =
                  opt.quality === 'optimal'
                    ? 'var(--green)'
                    : opt.quality === 'adequate'
                      ? 'var(--blue)'
                      : 'var(--risk)';
                const cardBorder = isSelected
                  ? 'var(--blue)'
                  : opt.recommended
                    ? 'var(--green)'
                    : 'var(--border)';
                const cardBg = isSelected ? 'var(--soft)' : 'var(--white)';

                return (
                  <button
                    key={opt.cycles}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedCycles(opt.cycles)}
                    style={{
                      textAlign: 'start',
                      padding: 14,
                      borderRadius: 10,
                      border: `2px solid ${cardBorder}`,
                      background: cardBg,
                      color: 'var(--ink)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-block',
                        fontSize: 12,
                        fontWeight: 700,
                        color: badgeColor,
                      }}
                    >
                      {qualityLabel(opt.quality, ui)}
                    </span>
                    <span className="stat" dir="ltr" style={{ fontSize: 28, lineHeight: 1.1 }}>
                      {formatTime(opt.targetMinutesOfDay, clockFormat)}
                    </span>
                    <span style={{ fontWeight: 600, fontSize: 14 }}>
                      {fillTemplate(ui.cyclesCount, { count: opt.cycles })}
                    </span>
                    <span className="meta" dir="ltr">
                      {ui.sleepTimeStat}: {fmtDur(opt.sleepMinutes)}
                    </span>
                    <span className="meta" dir="ltr">
                      {ui.timeInBedStat}: {fmtDur(opt.totalInBedMinutes)}
                    </span>
                    <span className="meta">{dayOffsetLabel(opt.dayOffset, ui)}</span>
                  </button>
                );
              })}
            </div>

            <p className="meta" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconInfoCircle size={16} aria-hidden />
              <span>{ui.cycleNote}</span>
            </p>

            <div className="pair">
              <div
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--white)',
                }}
              >
                <p className="meta">{ui.selectedScheduleHeading}</p>
                <div className="row" style={{ gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
                  <span>
                    {ui.bedtimeLabel}:{' '}
                    <code className="output" dir="ltr">
                      {formatTime(bedtimeMinutes, clockFormat)}
                    </code>{' '}
                    <span className="meta">({dayOffsetLabel(bedtimeDayOffset, ui)})</span>
                  </span>
                  <span>
                    {ui.wakeUpLabel}:{' '}
                    <code className="output" dir="ltr">
                      {formatTime(wakeMinutes, clockFormat)}
                    </code>{' '}
                    <span className="meta">({dayOffsetLabel(wakeDayOffset, ui)})</span>
                  </span>
                </div>
              </div>

              <div
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--white)',
                }}
              >
                <p className="meta">{ui.caffeineCutoffLabel}</p>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                  <code className="output" dir="ltr">
                    {formatTime(caffeine.cutoffMinutesOfDay, clockFormat)}
                  </code>
                  <span className="meta">
                    {fillTemplate(ui.caffeineCutoffMeta, {
                      hours: fmtDur(caffeine.minutesBeforeBed),
                      pct: caffeinePct,
                    })}
                  </span>
                </div>
              </div>
            </div>

            <div className="actions">
              <Copy common={common} text={summary}>
                {ui.copySchedule}
              </Copy>
              <button type="button" className="btn primary" onClick={handleDownloadIcs}>
                <IconDownload size={18} aria-hidden />
                {ui.downloadIcs}
              </button>
            </div>

            <div className="stack">
              <h3>{ui.waveHeading}</h3>
              <div
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  background: 'var(--white)',
                  padding: 10,
                  overflow: 'hidden',
                }}
              >
                <svg
                  viewBox={`0 0 ${wave.width} ${wave.height}`}
                  role="img"
                  aria-label={ui.waveAriaLabel}
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                >
                  {/* Stage bands */}
                  {wave.deepZones.map((zone, idx) => (
                    <rect
                      key={`deep-${idx}`}
                      x={zone.x}
                      y={wave.padTop}
                      width={zone.width}
                      height={wave.height - wave.padTop - wave.padBottom}
                      fill="var(--blue)"
                      opacity={0.09}
                    />
                  ))}
                  {wave.remZones.map((zone, idx) => (
                    <rect
                      key={`rem-${idx}`}
                      x={zone.x}
                      y={wave.padTop}
                      width={zone.width}
                      height={wave.height - wave.padTop - wave.padBottom}
                      fill="var(--green)"
                      opacity={0.11}
                    />
                  ))}

                  {/* Horizontal reference lines */}
                  {(
                    [
                      ['awake', ui.waveStageAwake, wave.stageY.awake],
                      ['rem', ui.waveStageRem, wave.stageY.rem],
                      ['light', ui.waveStageLight, wave.stageY.light],
                      ['deep', ui.waveStageDeep, wave.stageY.deep],
                    ] as const
                  ).map(([key, label, y]) => (
                    <g key={key}>
                      <line
                        x1={wave.padLeft}
                        x2={wave.width - wave.padRight}
                        y1={y}
                        y2={y}
                        stroke="var(--rule)"
                        strokeWidth={1}
                      />
                      <text
                        x={wave.padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        fill="var(--slate)"
                        fontSize={11}
                      >
                        {label}
                      </text>
                    </g>
                  ))}

                  {/* Onset marker */}
                  <line
                    x1={wave.onsetEndX}
                    x2={wave.onsetEndX}
                    y1={wave.padTop}
                    y2={wave.height - wave.padBottom}
                    stroke="var(--strong)"
                    strokeDasharray="3 3"
                    strokeWidth={1}
                  />
                  <text
                    x={(wave.padLeft + wave.onsetEndX) / 2}
                    y={wave.padTop - 8}
                    textAnchor="middle"
                    fill="var(--slate)"
                    fontSize={10}
                  >
                    {ui.waveOnsetLabel}
                  </text>

                  {/* Cycle wave area & stroke */}
                  <path d={wave.areaD} fill="var(--blue)" opacity={0.12} />
                  <path
                    d={wave.pathD}
                    fill="none"
                    stroke="var(--blue)"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Optimal wake window markers */}
                  {wave.cycleMarkers.map((marker) => (
                    <g key={marker.cycle}>
                      <line
                        x1={marker.x}
                        x2={marker.x}
                        y1={wave.padTop}
                        y2={wave.height - wave.padBottom}
                        stroke={marker.cycle === activeOption.cycles ? 'var(--green)' : 'var(--border)'}
                        strokeDasharray="4 3"
                        strokeWidth={marker.cycle === activeOption.cycles ? 2 : 1}
                      />
                      <circle
                        cx={marker.x}
                        cy={marker.cycle === activeOption.cycles ? wave.stageY.awake : wave.stageY.awake + 10}
                        r={marker.cycle === activeOption.cycles ? 4.5 : 3}
                        fill={marker.cycle === activeOption.cycles ? 'var(--green)' : 'var(--blue)'}
                      />
                      <text
                        x={marker.x}
                        y={wave.height - 12}
                        textAnchor="middle"
                        fill={marker.cycle === activeOption.cycles ? 'var(--green)' : 'var(--slate)'}
                        fontSize={11}
                        fontWeight={marker.cycle === activeOption.cycles ? 700 : 400}
                      >
                        {fillTemplate(ui.waveCycleShort, { n: marker.cycle })}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
              <div className="row" style={{ gap: 16, flexWrap: 'wrap', justifyContent: 'flex-start' }}>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, background: 'var(--blue)', opacity: 0.25, display: 'inline-block' }} />
                  {ui.waveLegendDeep}
                </span>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, background: 'var(--green)', opacity: 0.3, display: 'inline-block' }} />
                  {ui.waveLegendRem}
                </span>
                <span className="meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--green)', display: 'inline-block' }} />
                  {ui.waveLegendWake}
                </span>
              </div>
              <p className="meta">{ui.waveCaption}</p>
            </div>

            <div className="stack">
              <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}>
                <IconCalendar size={18} aria-hidden />
                <h3>{ui.windDownHeading}</h3>
              </div>
              <p className="meta">{ui.windDownHint}</p>

              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{ui.colDone}</th>
                      <th scope="col">{ui.colTime}</th>
                      <th scope="col">{ui.colLead}</th>
                      <th scope="col">{ui.colStep}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {windDown.map((item) => {
                      const info = stepText(item.id, ui);
                      const checked = Boolean(checkedSteps[item.id]);
                      return (
                        <tr key={item.id}>
                          <td>
                            <input
                              type="checkbox"
                              checked={checked}
                              aria-label={info.title}
                              onChange={() => toggleStep(item.id)}
                            />
                          </td>
                          <td>
                            <code className="output" dir="ltr">
                              {formatTime(item.minutesOfDay, clockFormat)}
                            </code>
                          </td>
                          <td dir="ltr" className="meta">
                            {item.offsetMinutesBeforeBed === 0
                              ? ui.leadLightsOut
                              : fillTemplate(ui.leadBefore, { time: fmtDur(item.offsetMinutesBeforeBed) })}
                          </td>
                          <td>
                            <strong style={{ textDecoration: checked ? 'line-through' : 'none' }}>
                              {info.title}
                            </strong>
                            <div className="meta">{info.desc}</div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
