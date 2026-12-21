import { useMemo, useState } from 'react';
import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconCircleCheck,
  IconDownload,
  IconLayoutGrid,
  IconPrinter,
  IconRefresh,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { Copy } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  buildExportFilename,
  buildMonthCalendars,
  cloneShiftTimes,
  computeAutoOffsets,
  computeShiftDurationHours,
  CREW_IDS,
  DEFAULT_CUSTOM_PATTERN,
  DEFAULT_OVERTIME_THRESHOLD,
  DEFAULT_START_DATE,
  formatPatternCode,
  generateCsv,
  generateIcs,
  generatePrintableSummary,
  generateSchedule,
  getPattern,
  isValidTime,
  MAX_CREWS,
  MAX_CUSTOM_CYCLE,
  MAX_MONTHS,
  MIN_CREWS,
  MIN_MONTHS,
  parseIsoDate,
  ROTATION_PATTERNS,
  validateCustomPattern,
  WORK_SHIFT_CODES,
  type CrewStats,
  type PatternId,
  type ShiftCode,
  type ShiftLabelSet,
  type ShiftTimesMap,
  type WorkShiftCode,
} from './shift';

type ViewMode = 'calendar' | 'matrix';

const SHIFT_COLORS: Record<ShiftCode, { bg: string; fg: string; border: string; bar: string }> = {
  D: { bg: '#fef3c7', fg: '#92400e', border: '#fcd34d', bar: '#f59e0b' },
  E: { bg: '#dbeafe', fg: '#1e40af', border: '#93c5fd', bar: '#3b82f6' },
  N: { bg: '#e0e7ff', fg: '#312e81', border: '#a5b4fc', bar: '#4f46e5' },
  O: { bg: '#f1f5f9', fg: '#475569', border: '#cbd5e1', bar: '#94a3b8' },
};

const PATTERN_UI_KEY: Record<PatternId, string> = {
  'panama-223': 'patternPanama',
  'four-on-four-off': 'patternFourFour',
  'dupont-28': 'patternDupont',
  'continental-222': 'patternContinental',
  'fire-24-48': 'patternFire2448',
  'pitman-nights': 'patternPitman',
  'alternating-52-43': 'patternAlternating',
  custom: 'patternCustom',
};

function getLocalizedCalendarNames(lang: AppProps['lang']): {
  monthNames: string[];
  weekdayShort: string[];
} {
  const localeCode = getLocale(lang).code;
  try {
    const monthFmt = new Intl.DateTimeFormat(localeCode, { month: 'long', timeZone: 'UTC' });
    const weekdayFmt = new Intl.DateTimeFormat(localeCode, { weekday: 'short', timeZone: 'UTC' });
    const monthNames = Array.from({ length: 12 }, (_, idx) =>
      monthFmt.format(new Date(Date.UTC(2026, idx, 15))),
    );
    // 2026-01-04 is Sunday (0) .. 2026-01-10 is Saturday (6)
    const weekdayShort = Array.from({ length: 7 }, (_, dow) =>
      weekdayFmt.format(new Date(Date.UTC(2026, 0, 4 + dow))),
    );
    return { monthNames, weekdayShort };
  } catch {
    return {
      monthNames: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'],
      weekdayShort: ['0', '1', '2', '3', '4', '5', '6'],
    };
  }
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

function shiftBadgeText(code: ShiftCode, ui: Record<string, string>): string {
  if (code === 'D') return ui.badgeDay;
  if (code === 'E') return ui.badgeEvening;
  if (code === 'N') return ui.badgeNight;
  return ui.badgeOff;
}

function shiftNameText(code: ShiftCode, labels: ShiftLabelSet): string {
  if (code === 'D') return labels.day;
  if (code === 'E') return labels.evening;
  if (code === 'N') return labels.night;
  return labels.off;
}

function ShiftMixChart({
  stats,
  labels,
  lang,
  ariaLabel,
}: {
  stats: CrewStats;
  labels: ShiftLabelSet;
  lang: AppProps['lang'];
  ariaLabel: string;
}) {
  const width = 420;
  const barY = 8;
  const barH = 26;
  const segments: { code: ShiftCode; label: string; fraction: number; count: number }[] = [
    { code: 'D', label: labels.day, fraction: stats.dayFraction, count: stats.dayShifts },
    { code: 'E', label: labels.evening, fraction: stats.eveningFraction, count: stats.eveningShifts },
    { code: 'N', label: labels.night, fraction: stats.nightFraction, count: stats.nightShifts },
    { code: 'O', label: labels.off, fraction: stats.offFraction, count: stats.offDays },
  ];
  const activeSegments = segments.filter((s) => s.count > 0);
  let cursor = 0;

  return (
    <div className="sws-mix-wrap">
      <svg
        viewBox={`0 0 ${width} 68`}
        width="100%"
        role="img"
        aria-label={ariaLabel}
        style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
      >
        <rect x={0} y={barY} width={width} height={barH} rx={8} fill="#e2e8f0" />
        <clipPath id="sws-bar-clip">
          <rect x={0} y={barY} width={width} height={barH} rx={8} />
        </clipPath>
        <g clipPath="url(#sws-bar-clip)">
          {activeSegments.map((seg) => {
            const segW = Math.max(0, seg.fraction * width);
            const x = cursor;
            cursor += segW;
            return (
              <g key={seg.code}>
                <rect x={x} y={barY} width={segW} height={barH} fill={SHIFT_COLORS[seg.code].bar} />
                {segW >= 46 && (
                  <text
                    x={x + segW / 2}
                    y={barY + barH / 2 + 4}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={700}
                    fill="#ffffff"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatPercent(lang, seg.fraction)}
                  </text>
                )}
              </g>
            );
          })}
        </g>
        {segments.map((seg, idx) => {
          const colW = width / 4;
          const lx = idx * colW + 4;
          const ly = 54;
          return (
            <g key={seg.code}>
              <rect x={lx} y={ly - 9} width={10} height={10} rx={2} fill={SHIFT_COLORS[seg.code].bar} />
              <text
                x={lx + 14}
                y={ly}
                fontSize={11}
                fill="currentColor"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {seg.label}: {seg.count} ({formatPercent(lang, seg.fraction)})
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const STYLES = `
.sws-root { width: 100%; }
.sws-chips { display: flex; flex-wrap: wrap; gap: 0.4rem; }
.sws-chip {
  border: 1px solid var(--line, #cbd5e1);
  background: var(--surface, #fff);
  color: inherit;
  border-radius: 999px;
  padding: 0.3rem 0.65rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}
.sws-chip:hover { border-color: var(--accent, #2563eb); }
.sws-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  padding: 0.1rem 0.42rem;
  font-size: 0.72rem;
  font-weight: 700;
  border: 1px solid transparent;
  line-height: 1.3;
  white-space: nowrap;
}
.sws-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 0.6rem;
}
.sws-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.65rem 0.85rem;
  border-radius: 10px;
  font-size: 0.9rem;
  font-weight: 600;
}
.sws-banner.ok { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
.sws-banner.gap { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
.sws-months {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 0.9rem;
}
.sws-month-card {
  border: 1px solid var(--line, #cbd5e1);
  border-radius: 10px;
  padding: 0.7rem;
  background: var(--surface, #fff);
  min-width: 0;
  break-inside: avoid;
}
.sws-month-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 700;
  font-size: 0.95rem;
  margin-bottom: 0.45rem;
}
.sws-cal-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 3px;
}
.sws-dow {
  text-align: center;
  font-size: 0.7rem;
  font-weight: 700;
  opacity: 0.72;
  padding-bottom: 0.2rem;
}
.sws-cell {
  border-radius: 6px;
  border: 1px solid var(--line, #e2e8f0);
  min-height: 44px;
  padding: 0.2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  font-size: 0.72rem;
  position: relative;
}
.sws-cell.empty { border-color: transparent; background: transparent; }
.sws-cell.outside { opacity: 0.42; background: transparent; }
.sws-cell.weekend { box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.14); }
.sws-cell.has-gap { outline: 2px solid #dc2626; outline-offset: -2px; }
.sws-day-num {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}
.sws-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 0.9rem;
  font-size: 0.8rem;
  align-items: center;
}
.sws-time-row {
  display: grid;
  grid-template-columns: minmax(72px, 1fr) minmax(0, 1fr) minmax(0, 1fr) auto;
  gap: 0.4rem;
  align-items: center;
}
.sws-crew-row {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(72px, 0.7fr);
  gap: 0.5rem;
  align-items: center;
}
.sws-mix-wrap { width: 100%; }
.sws-pattern-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.8rem;
}
.sws-alert {
  padding: 0.65rem 0.85rem;
  border-radius: 8px;
  background: #fee2e2;
  color: #991b1b;
  border: 1px solid #fca5a5;
  font-size: 0.88rem;
  font-weight: 600;
}
@media print {
  .sws-no-print { display: none !important; }
  .sws-root .split { display: block !important; }
  .sws-month-card { border-color: #94a3b8; page-break-inside: avoid; }
  .sws-months { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
`;

export default function App({ lang, ui, common }: AppProps) {
  const initialPattern = getPattern('dupont-28');
  const [patternId, setPatternId] = useState<PatternId>('dupont-28');
  const [customInput, setCustomInput] = useState<string>(DEFAULT_CUSTOM_PATTERN);
  const [startDate, setStartDate] = useState<string>(DEFAULT_START_DATE);
  const [monthsInput, setMonthsInput] = useState<string>('1');
  const [weekStart, setWeekStart] = useState<0 | 1>(1);
  const [crewCount, setCrewCount] = useState<number>(4);
  const [crewLabels, setCrewLabels] = useState<string[]>([
    `${ui.crewLabelPrefix} A`,
    `${ui.crewLabelPrefix} B`,
    `${ui.crewLabelPrefix} C`,
    `${ui.crewLabelPrefix} D`,
  ]);
  const [crewOffsets, setCrewOffsets] = useState<number[]>(() =>
    computeAutoOffsets(initialPattern.sequence.length, 4),
  );
  const [shiftTimes, setShiftTimes] = useState<ShiftTimesMap>(() =>
    cloneShiftTimes(initialPattern.defaultTimes),
  );
  const [overtimeInput, setOvertimeInput] = useState<string>(String(DEFAULT_OVERTIME_THRESHOLD));
  const [selectedCrew, setSelectedCrew] = useState<string>('A');
  const [exportTarget, setExportTarget] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('calendar');

  const dir = getLocale(lang).dir;
  const { monthNames, weekdayShort } = useMemo(() => getLocalizedCalendarNames(lang), [lang]);

  const orderedWeekdays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => weekdayShort[(weekStart + i) % 7]),
    [weekdayShort, weekStart],
  );

  const shiftLabels: ShiftLabelSet = useMemo(
    () => ({
      day: ui.dayShift,
      evening: ui.eveningShift,
      night: ui.nightShift,
      off: ui.offShift,
    }),
    [ui.dayShift, ui.eveningShift, ui.nightShift, ui.offShift],
  );

  const customValidation = useMemo(() => validateCustomPattern(customInput), [customInput]);

  const parsedMonths = Number(monthsInput);
  const dateValid = parseIsoDate(startDate) !== null;
  const monthsValid =
    monthsInput.trim() !== '' &&
    Number.isInteger(parsedMonths) &&
    parsedMonths >= MIN_MONTHS &&
    parsedMonths <= MAX_MONTHS;
  const crewsValid = Number.isInteger(crewCount) && crewCount >= MIN_CREWS && crewCount <= MAX_CREWS;
  const timesValid = WORK_SHIFT_CODES.every(
    (code) => isValidTime(shiftTimes[code].start) && isValidTime(shiftTimes[code].end),
  );

  const customErrorMsg =
    patternId === 'custom' && !customValidation.valid
      ? customValidation.error === 'invalidChars'
        ? ui.errorCustomInvalid
        : customValidation.error === 'tooLong'
          ? ui.errorCustomTooLong
          : ui.errorCustomEmpty
      : '';

  const validationError = !dateValid
    ? ui.errorDate
    : !monthsValid
      ? ui.errorMonths
      : !crewsValid
        ? ui.errorCrews
        : !timesValid
          ? ui.errorTimes
          : customErrorMsg;

  const parsedOvertime = Number(overtimeInput);
  const overtimeThreshold =
    overtimeInput.trim() !== '' && Number.isFinite(parsedOvertime) && parsedOvertime > 0
      ? Math.min(168, parsedOvertime)
      : DEFAULT_OVERTIME_THRESHOLD;

  const schedule = useMemo(() => {
    if (validationError) return null;
    return generateSchedule({
      patternId,
      customSequence: patternId === 'custom' ? customValidation.tokens : undefined,
      startDate,
      months: parsedMonths,
      crewCount,
      crewOffsets: crewOffsets.slice(0, crewCount),
      crewLabels: crewLabels.slice(0, crewCount),
      shiftTimes,
      overtimeThreshold,
    });
  }, [
    validationError,
    patternId,
    customValidation.tokens,
    startDate,
    parsedMonths,
    crewCount,
    crewOffsets,
    crewLabels,
    shiftTimes,
    overtimeThreshold,
  ]);

  const monthCalendars = useMemo(() => {
    if (!schedule) return [];
    return buildMonthCalendars(schedule.days, weekStart);
  }, [schedule, weekStart]);

  const activeCrewId =
    schedule && schedule.crews.some((c) => c.id === selectedCrew) ? selectedCrew : 'A';
  const focusStats = schedule?.crewStats.find((s) => s.crewId === activeCrewId) ?? null;

  const patternDisplayName = ui[PATTERN_UI_KEY[patternId]] ?? ui.patternDupont;

  const effectiveExportTarget =
    exportTarget === 'ALL' || (schedule && schedule.crews.some((c) => c.id === exportTarget))
      ? exportTarget
      : 'ALL';

  const summaryText = useMemo(() => {
    if (!schedule) return '';
    return generatePrintableSummary(schedule, {
      patternName: patternDisplayName,
      shiftLabels,
      headers: {
        pattern: ui.summaryPattern,
        range: ui.summaryRange,
        cycle: ui.summaryCycle,
        coverage: ui.summaryCoverage,
        crew: ui.colCrew,
        hours: ui.colHours,
        avgWeek: ui.colAvgWeek,
        weekend: ui.colWeekend,
        nights: ui.colNights,
        streak: ui.colStretch,
        rest: ui.colRest,
        daysUnit: ui.daysUnit,
      },
    });
  }, [schedule, patternDisplayName, shiftLabels, ui]);

  function handlePatternChange(nextId: PatternId) {
    setPatternId(nextId);
    const nextPattern = getPattern(nextId);
    const nextSeq =
      nextId === 'custom'
        ? validateCustomPattern(customInput).tokens.length || nextPattern.sequence.length
        : nextPattern.sequence.length;
    setShiftTimes(cloneShiftTimes(nextPattern.defaultTimes));
    const nextCrews = nextPattern.recommendedCrews;
    setCrewCount(nextCrews);
    setCrewOffsets(computeAutoOffsets(nextSeq, nextCrews));
    setSelectedCrew('A');
  }

  function handleCrewCountChange(nextCount: number) {
    setCrewCount(nextCount);
    const cycleLen =
      patternId === 'custom'
        ? Math.max(1, customValidation.tokens.length)
        : getPattern(patternId).sequence.length;
    setCrewOffsets(computeAutoOffsets(cycleLen, nextCount));
    if (!CREW_IDS.slice(0, nextCount).includes(selectedCrew)) {
      setSelectedCrew('A');
    }
  }

  function handleAutoStagger() {
    const cycleLen =
      patternId === 'custom'
        ? Math.max(1, customValidation.tokens.length)
        : getPattern(patternId).sequence.length;
    setCrewOffsets(computeAutoOffsets(cycleLen, crewCount));
  }

  function handleAppendToken(token: ShiftCode) {
    const current = validateCustomPattern(customInput).tokens;
    if (current.length >= MAX_CUSTOM_CYCLE) return;
    setCustomInput(formatPatternCode([...current, token]));
  }

  function handleUndoToken() {
    const current = validateCustomPattern(customInput).tokens;
    if (current.length === 0) return;
    setCustomInput(formatPatternCode(current.slice(0, -1)));
  }

  function handleTimeChange(code: WorkShiftCode, field: 'start' | 'end', value: string) {
    setShiftTimes((prev) => ({
      ...prev,
      [code]: { ...prev[code], [field]: value },
    }));
  }

  function handleDownloadIcs() {
    if (!schedule) return;
    const ics = generateIcs(schedule, {
      crewId: effectiveExportTarget,
      patternName: patternDisplayName,
      shiftLabels,
    });
    triggerDownload(
      ics,
      buildExportFilename(patternId, effectiveExportTarget, schedule.startDate, 'ics'),
      'text/calendar',
    );
  }

  function handleDownloadCsv() {
    if (!schedule) return;
    const csv = generateCsv(schedule, {
      crewId: effectiveExportTarget,
      shiftLabels,
      weekdayNames: weekdayShort,
      yesLabel: ui.yes,
      noLabel: ui.no,
    });
    triggerDownload(
      csv,
      buildExportFilename(patternId, effectiveExportTarget, schedule.startDate, 'csv'),
      'text/csv',
    );
  }

  const cycleLengthDisplay =
    patternId === 'custom'
      ? customValidation.tokens.length
      : getPattern(patternId).sequence.length;

  return (
    <div className="sws-root" dir={dir}>
      <style>{STYLES}</style>
      <div className="split">
        <div className="stack sws-no-print">
          <div className="panel stack">
            <label>
              {ui.pattern}
              <select
                value={patternId}
                onChange={(e) => handlePatternChange(e.target.value as PatternId)}
              >
                {ROTATION_PATTERNS.map((pat) => (
                  <option key={pat.id} value={pat.id}>
                    {ui[PATTERN_UI_KEY[pat.id]]}
                  </option>
                ))}
              </select>
            </label>

            <div className="meta sws-pattern-code" dir="ltr">
              {patternId === 'custom'
                ? customValidation.tokens.length > 0
                  ? formatPatternCode(customValidation.tokens)
                  : '—'
                : formatPatternCode(getPattern(patternId).sequence)}{' '}
              · {cycleLengthDisplay} {ui.daysUnit} ({ui.cycleDaysLabel})
            </div>

            {patternId === 'custom' && (
              <div className="stack">
                <label>
                  {ui.customPattern}
                  <input
                    type="text"
                    dir="ltr"
                    value={customInput}
                    maxLength={120}
                    onChange={(e) => setCustomInput(e.target.value.toUpperCase())}
                    aria-describedby="sws-custom-hint"
                  />
                </label>
                <div id="sws-custom-hint" className="meta">
                  {ui.customPatternHint}
                </div>
                <div className="sws-chips">
                  <button
                    type="button"
                    className="sws-chip"
                    style={{
                      background: SHIFT_COLORS.D.bg,
                      color: SHIFT_COLORS.D.fg,
                      borderColor: SHIFT_COLORS.D.border,
                    }}
                    onClick={() => handleAppendToken('D')}
                  >
                    {ui.customTokenDay}
                  </button>
                  <button
                    type="button"
                    className="sws-chip"
                    style={{
                      background: SHIFT_COLORS.E.bg,
                      color: SHIFT_COLORS.E.fg,
                      borderColor: SHIFT_COLORS.E.border,
                    }}
                    onClick={() => handleAppendToken('E')}
                  >
                    {ui.customTokenEvening}
                  </button>
                  <button
                    type="button"
                    className="sws-chip"
                    style={{
                      background: SHIFT_COLORS.N.bg,
                      color: SHIFT_COLORS.N.fg,
                      borderColor: SHIFT_COLORS.N.border,
                    }}
                    onClick={() => handleAppendToken('N')}
                  >
                    {ui.customTokenNight}
                  </button>
                  <button
                    type="button"
                    className="sws-chip"
                    style={{
                      background: SHIFT_COLORS.O.bg,
                      color: SHIFT_COLORS.O.fg,
                      borderColor: SHIFT_COLORS.O.border,
                    }}
                    onClick={() => handleAppendToken('O')}
                  >
                    {ui.customTokenOff}
                  </button>
                  <button type="button" className="sws-chip" onClick={handleUndoToken}>
                    <IconArrowBackUp size={14} aria-hidden /> {ui.customUndo}
                  </button>
                  <button
                    type="button"
                    className="sws-chip"
                    onClick={() => setCustomInput('')}
                  >
                    <IconTrash size={14} aria-hidden /> {ui.customClear}
                  </button>
                </div>
              </div>
            )}

            <div className="pair">
              <label>
                {ui.startDate}
                <input
                  type="date"
                  dir="ltr"
                  value={startDate}
                  min="1970-01-01"
                  max="2100-12-31"
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </label>

              <label>
                {ui.months}
                <input
                  type="number"
                  dir="ltr"
                  min={MIN_MONTHS}
                  max={MAX_MONTHS}
                  step={1}
                  value={monthsInput}
                  onChange={(e) => setMonthsInput(e.target.value)}
                />
              </label>
            </div>

            <div className="pair">
              <label>
                {ui.crewCount}
                <select
                  value={crewCount}
                  onChange={(e) => handleCrewCountChange(Number(e.target.value))}
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} {ui.crewsUnit}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {ui.weekStart}
                <select
                  value={weekStart}
                  onChange={(e) => setWeekStart(Number(e.target.value) as 0 | 1)}
                >
                  <option value={1}>{ui.monday}</option>
                  <option value={0}>{ui.sunday}</option>
                </select>
              </label>
            </div>

            <label>
              {ui.overtimeThreshold}
              <input
                type="number"
                dir="ltr"
                min={1}
                max={168}
                step={0.5}
                value={overtimeInput}
                onChange={(e) => setOvertimeInput(e.target.value)}
              />
            </label>
          </div>

          <div className="panel stack">
            <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
              <strong>{ui.crewOffsets}</strong>
              <button type="button" className="sws-chip" onClick={handleAutoStagger}>
                <IconRefresh size={14} aria-hidden /> {ui.autoStagger}
              </button>
            </div>
            {Array.from({ length: crewCount }, (_, idx) => (
              <div className="sws-crew-row" key={CREW_IDS[idx]}>
                <label>
                  <span className="meta">
                    {ui.crewLabelPrefix} {CREW_IDS[idx]}
                  </span>
                  <input
                    type="text"
                    maxLength={32}
                    value={crewLabels[idx]}
                    onChange={(e) => {
                      const next = [...crewLabels];
                      next[idx] = e.target.value;
                      setCrewLabels(next);
                    }}
                  />
                </label>
                <label>
                  <span className="meta">{ui.offsetLabel}</span>
                  <input
                    type="number"
                    dir="ltr"
                    min={0}
                    max={Math.max(0, cycleLengthDisplay - 1)}
                    step={1}
                    value={crewOffsets[idx]}
                    onChange={(e) => {
                      const next = [...crewOffsets];
                      next[idx] = Math.max(0, Math.floor(Number(e.target.value) || 0));
                      setCrewOffsets(next);
                    }}
                  />
                </label>
              </div>
            ))}
          </div>

          <div className="panel stack">
            <strong>{ui.shiftTimes}</strong>
            {WORK_SHIFT_CODES.map((code) => {
              const duration = computeShiftDurationHours(
                shiftTimes[code].start,
                shiftTimes[code].end,
              );
              const shiftLabel = shiftNameText(code, shiftLabels);
              return (
                <div className="sws-time-row" key={code}>
                  <span
                    className="sws-badge"
                    style={{
                      background: SHIFT_COLORS[code].bg,
                      color: SHIFT_COLORS[code].fg,
                      borderColor: SHIFT_COLORS[code].border,
                      justifyContent: 'flex-start',
                    }}
                  >
                    {shiftLabel}
                  </span>
                  <input
                    type="time"
                    dir="ltr"
                    aria-label={`${shiftLabel} ${ui.startTime}`}
                    value={shiftTimes[code].start}
                    onChange={(e) => handleTimeChange(code, 'start', e.target.value)}
                  />
                  <input
                    type="time"
                    dir="ltr"
                    aria-label={`${shiftLabel} ${ui.endTime}`}
                    value={shiftTimes[code].end}
                    onChange={(e) => handleTimeChange(code, 'end', e.target.value)}
                  />
                  <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {duration}
                    {ui.hoursShort}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="stack">
          {validationError && (
            <div className="sws-alert" role="alert">
              <IconAlertTriangle size={18} aria-hidden style={{ verticalAlign: 'middle' }} />{' '}
              {validationError}
            </div>
          )}

          {schedule && focusStats && (
            <>
              <div
                className={`sws-banner ${schedule.coverage.gapDays === 0 ? 'ok' : 'gap'}`}
                role="status"
                aria-live="polite"
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  {schedule.coverage.gapDays === 0 ? (
                    <IconCircleCheck size={18} aria-hidden />
                  ) : (
                    <IconAlertTriangle size={18} aria-hidden />
                  )}
                  {schedule.coverage.gapDays === 0 ? ui.coverageFull : ui.coverageGaps}
                </span>
                <span dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {schedule.coverage.coveredDays}/{schedule.coverage.totalDays}{' '}
                  {ui.daysUnit} ({formatPercent(lang, schedule.coverage.coverageFraction)})
                  {schedule.coverage.firstGapDate
                    ? ` · ${ui.firstGap}: ${schedule.coverage.firstGapDate}`
                    : ''}
                </span>
              </div>

              <div className="panel stack sws-no-print">
                <div className="pair">
                  <label>
                    {ui.selectedCrew}
                    <select
                      value={activeCrewId}
                      onChange={(e) => setSelectedCrew(e.target.value)}
                    >
                      {schedule.crews.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    {ui.viewMode}
                    <select
                      value={viewMode}
                      onChange={(e) => setViewMode(e.target.value as ViewMode)}
                    >
                      <option value="calendar">{ui.viewCalendar}</option>
                      <option value="matrix">{ui.viewMatrix}</option>
                    </select>
                  </label>
                </div>

                <div className="actions">
                  <label style={{ minWidth: '140px' }}>
                    <span className="meta">{ui.exportTarget}</span>
                    <select
                      value={effectiveExportTarget}
                      onChange={(e) => setExportTarget(e.target.value)}
                    >
                      <option value="ALL">{ui.allCrews}</option>
                      {schedule.crews.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="button" className="btn primary" onClick={handleDownloadIcs}>
                    <IconDownload size={18} aria-hidden />
                    {ui.exportIcs}
                  </button>
                  <button type="button" className="btn" onClick={handleDownloadCsv}>
                    <IconDownload size={18} aria-hidden />
                    {ui.exportCsv}
                  </button>
                  <Copy text={summaryText} common={common}>
                    {ui.copySummary}
                  </Copy>
                  <button type="button" className="btn" onClick={() => window.print()}>
                    <IconPrinter size={18} aria-hidden />
                    {ui.printSchedule}
                  </button>
                </div>
              </div>

              <div className="panel stack">
                <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
                  <strong>
                    {ui.telemetryHeading} — {focusStats.label}
                  </strong>
                  <span className="meta" dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {schedule.startDate} → {schedule.endDate} ({schedule.days.length} {ui.daysUnit})
                  </span>
                </div>

                <div className="sws-stats">
                  <div className="stat">
                    <span className="meta">{ui.totalHours}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, focusStats.totalHours, { maximumFractionDigits: 1 })}
                      {ui.hoursShort}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.avgHoursWeek}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, focusStats.avgHoursPerWeek, { maximumFractionDigits: 2 })}
                      {ui.hoursShort}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.overtimeHours}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, focusStats.overtimeHours, { maximumFractionDigits: 1 })}
                      {ui.hoursShort}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.weekendShifts}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, focusStats.weekendShifts)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.nightShifts}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, focusStats.nightShifts)}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.longestStretch}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, focusStats.longestWorkStretch)} {ui.daysUnit}
                    </strong>
                  </div>
                  <div className="stat">
                    <span className="meta">{ui.longestRest}</span>
                    <strong dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {formatNumber(lang, focusStats.longestRestBlock)} {ui.daysUnit}
                    </strong>
                  </div>
                </div>

                <div>
                  <div className="meta" style={{ marginBottom: '0.25rem' }}>
                    {ui.shiftMixHeading}
                  </div>
                  <ShiftMixChart
                    stats={focusStats}
                    labels={shiftLabels}
                    lang={lang}
                    ariaLabel={ui.shiftMixAria}
                  />
                </div>
              </div>

              <div className="panel stack">
                <strong>{ui.crewComparisonHeading}</strong>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>{ui.colCrew}</th>
                        <th>{ui.colOffset}</th>
                        <th>{ui.colHours}</th>
                        <th>{ui.colAvgWeek}</th>
                        <th>{ui.colOvertime}</th>
                        <th>{ui.colWeekend}</th>
                        <th>{ui.colNights}</th>
                        <th>{ui.colStretch}</th>
                        <th>{ui.colRest}</th>
                      </tr>
                    </thead>
                    <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {schedule.crewStats.map((stat) => (
                        <tr key={stat.crewId}>
                          <td>
                            <strong>{stat.label}</strong>
                          </td>
                          <td dir="ltr">+{stat.offset}</td>
                          <td dir="ltr">
                            {formatNumber(lang, stat.totalHours, { maximumFractionDigits: 1 })}
                            {ui.hoursShort}
                          </td>
                          <td dir="ltr">
                            {formatNumber(lang, stat.avgHoursPerWeek, { maximumFractionDigits: 2 })}
                            {ui.hoursShort}
                          </td>
                          <td dir="ltr">
                            {formatNumber(lang, stat.overtimeHours, { maximumFractionDigits: 1 })}
                            {ui.hoursShort}
                          </td>
                          <td dir="ltr">{formatNumber(lang, stat.weekendShifts)}</td>
                          <td dir="ltr">{formatNumber(lang, stat.nightShifts)}</td>
                          <td dir="ltr">
                            {stat.longestWorkStretch} {ui.daysUnit}
                          </td>
                          <td dir="ltr">
                            {stat.longestRestBlock} {ui.daysUnit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="panel stack">
                <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    {viewMode === 'calendar' ? (
                      <IconLayoutGrid size={18} aria-hidden />
                    ) : (
                      <IconTable size={18} aria-hidden />
                    )}
                    {viewMode === 'calendar'
                      ? `${ui.viewCalendar} — ${focusStats.label}`
                      : ui.viewMatrix}
                  </strong>
                  <div className="sws-legend">
                    <span className="meta">{ui.legend}:</span>
                    {(['D', 'E', 'N', 'O'] as ShiftCode[]).map((code) => (
                      <span
                        key={code}
                        className="sws-badge"
                        style={{
                          background: SHIFT_COLORS[code].bg,
                          color: SHIFT_COLORS[code].fg,
                          borderColor: SHIFT_COLORS[code].border,
                        }}
                      >
                        {shiftBadgeText(code, ui)} · {shiftNameText(code, shiftLabels)}
                      </span>
                    ))}
                  </div>
                </div>

                {viewMode === 'calendar' ? (
                  <div className="sws-months">
                    {monthCalendars.map((grid) => (
                      <div className="sws-month-card" key={`${grid.year}-${grid.month}`}>
                        <div className="sws-month-title">
                          <span>
                            {monthNames[grid.month - 1]} {grid.year}
                          </span>
                          <span className="meta" dir="ltr">
                            {patternDisplayName}
                          </span>
                        </div>
                        <div className="sws-cal-grid">
                          {orderedWeekdays.map((wd, idx) => (
                            <div className="sws-dow" key={idx}>
                              {wd}
                            </div>
                          ))}
                          {grid.weeks.flat().map((cell, idx) => {
                            if (cell.day === null) {
                              return <div className="sws-cell empty" key={`e-${idx}`} />;
                            }
                            const sd = cell.scheduleDay;
                            if (!sd) {
                              return (
                                <div
                                  className="sws-cell outside"
                                  key={cell.isoDate ?? idx}
                                  title={ui.outsideRange}
                                >
                                  <span className="sws-day-num">{cell.day}</span>
                                </div>
                              );
                            }
                            const code = sd.crewShifts[activeCrewId];
                            const palette = SHIFT_COLORS[code];
                            const missingHint =
                              sd.missingShifts.length > 0
                                ? ` · ${ui.missingPrefix}: ${sd.missingShifts.map((m) => shiftNameText(m, shiftLabels)).join(', ')}`
                                : '';
                            return (
                              <div
                                key={sd.isoDate}
                                className={`sws-cell${sd.isWeekend ? ' weekend' : ''}${sd.isCovered ? '' : ' has-gap'}`}
                                style={{
                                  background: palette.bg,
                                  color: palette.fg,
                                  borderColor: palette.border,
                                }}
                                title={`${sd.isoDate} · ${shiftNameText(code, shiftLabels)} (${ui.cycleBadge} ${sd.crewCycleDays[activeCrewId]}/${schedule.cycleLength})${missingHint}`}
                              >
                                <span className="sws-day-num">{cell.day}</span>
                                <span style={{ fontWeight: 700, fontSize: '0.72rem' }}>
                                  {shiftBadgeText(code, ui)}
                                </span>
                                {!sd.isCovered && (
                                  <span style={{ fontSize: '0.58rem', fontWeight: 800, color: '#991b1b' }}>
                                    {ui.gapBadge}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>{ui.dateCol}</th>
                          {schedule.crews.map((c) => (
                            <th key={c.id}>{c.label}</th>
                          ))}
                          <th>{ui.activeCount}</th>
                          <th>{ui.statusCol}</th>
                        </tr>
                      </thead>
                      <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {schedule.days.map((day) => (
                          <tr key={day.isoDate}>
                            <td dir="ltr" style={{ whiteSpace: 'nowrap' }}>
                              <strong>{day.isoDate}</strong>{' '}
                              <span className="meta">
                                {weekdayShort[day.dayOfWeek]}
                                {day.isWeekend ? ` · ${ui.weekendTag}` : ''}
                              </span>
                            </td>
                            {schedule.crews.map((c) => {
                              const code = day.crewShifts[c.id];
                              return (
                                <td key={c.id}>
                                  <span
                                    className="sws-badge"
                                    style={{
                                      background: SHIFT_COLORS[code].bg,
                                      color: SHIFT_COLORS[code].fg,
                                      borderColor: SHIFT_COLORS[code].border,
                                    }}
                                  >
                                    {shiftBadgeText(code, ui)}
                                  </span>
                                </td>
                              );
                            })}
                            <td dir="ltr">
                              {day.activeCrews}/{schedule.crews.length}
                            </td>
                            <td>
                              {day.isCovered ? (
                                <span
                                  className="sws-badge"
                                  style={{
                                    background: '#dcfce7',
                                    color: '#166534',
                                    borderColor: '#86efac',
                                  }}
                                >
                                  {ui.coveredShort}
                                </span>
                              ) : (
                                <span
                                  className="sws-badge"
                                  style={{
                                    background: '#fee2e2',
                                    color: '#991b1b',
                                    borderColor: '#fca5a5',
                                  }}
                                >
                                  {ui.gapBadge}:{' '}
                                  {day.missingShifts
                                    .map((m) => shiftBadgeText(m, ui))
                                    .join('/')}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
