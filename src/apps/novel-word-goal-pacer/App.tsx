import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalendar,
  IconCheck,
  IconClipboard,
  IconDownload,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconTable,
  IconTrash,
  IconUpload,
  IconX,
} from '@tabler/icons-react';
import { Copy, Download } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  applyPreset,
  buildCheckInSummary,
  buildScheduleCsv,
  calculatePace,
  createLogId,
  DEFAULT_CONFIG,
  diffDays,
  exportBackupJson,
  LIMITS,
  parseBackupJson,
  PRESETS,
  removeSessionLog,
  SAMPLE_LOGS,
  STRATEGIES,
  upsertSessionLog,
  WEEKDAYS,
  type PacerConfig,
  type PacerErrorCode,
  type PacerStatus,
  type PacerSummary,
  type PresetId,
  type SessionLog,
  type StrategyId,
  type Weekday,
} from './pacer';

type TableTab = 'logs' | 'schedule';

type FormState = {
  projectTitle: string;
  targetWords: string;
  startingWords: string;
  startDate: string;
  endDate: string;
  asOfDate: string;
  strategy: StrategyId;
  restDays: Weekday[];
  weekendMultiplier: string;
};

type LogFormState = {
  date: string;
  words: string;
  note: string;
};

type NoticeState = {
  kind: 'success' | 'error';
  text: string;
};

const MAX_BAR_CHART_DAYS = 60;

function configToForm(config: PacerConfig): FormState {
  return {
    projectTitle: config.projectTitle,
    targetWords: String(config.targetWords),
    startingWords: String(config.startingWords),
    startDate: config.startDate,
    endDate: config.endDate,
    asOfDate: config.asOfDate,
    strategy: config.strategy,
    restDays: [...config.restDays],
    weekendMultiplier: String(config.weekendMultiplier),
  };
}

function parseNumeric(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function formToConfig(form: FormState): PacerConfig {
  return {
    projectTitle: form.projectTitle,
    targetWords: parseNumeric(form.targetWords),
    startingWords: parseNumeric(form.startingWords),
    startDate: form.startDate,
    endDate: form.endDate,
    asOfDate: form.asOfDate,
    strategy: form.strategy,
    restDays: form.restDays,
    weekendMultiplier: parseNumeric(form.weekendMultiplier),
  };
}

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${key}}`, String(value));
  }
  return out;
}

function formatInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { maximumFractionDigits: 0 });
}

function formatCompact(lang: AppProps['lang'], value: number): string {
  if (Math.abs(value) >= 1000) {
    return formatNumber(lang, value, {
      notation: 'compact',
      maximumFractionDigits: 1,
    });
  }
  return formatInt(lang, value);
}

function formatDisplayDate(lang: AppProps['lang'], iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return iso;
  const dt = new Date(Date.UTC(year, month - 1, day));
  try {
    return new Intl.DateTimeFormat(getLocale(lang).code, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return iso;
  }
}

function getErrorText(ui: Record<string, string>, code: PacerErrorCode): string {
  return ui[`err_${code}`] ?? ui.err_invalidBackupFormat;
}

function getPresetLabel(ui: Record<string, string>, id: PresetId): string {
  switch (id) {
    case 'nanowrimo':
      return ui.presetNanowrimo;
    case 'epic-fantasy':
      return ui.presetEpicFantasy;
    case 'novella':
      return ui.presetNovella;
    case 'thesis':
      return ui.presetThesis;
    case 'short-story':
      return ui.presetShortStory;
  }
}

function getStrategyLabel(ui: Record<string, string>, id: StrategyId): string {
  switch (id) {
    case 'steady':
      return ui.strategySteady;
    case 'ramp-up':
      return ui.strategyRampUp;
    case 'front-load':
      return ui.strategyFrontLoad;
    case 'weekend-boost':
      return ui.strategyWeekendBoost;
  }
}

function getWeekdayShort(ui: Record<string, string>, day: Weekday): string {
  switch (day) {
    case 1:
      return ui.dayShortMon;
    case 2:
      return ui.dayShortTue;
    case 3:
      return ui.dayShortWed;
    case 4:
      return ui.dayShortThu;
    case 5:
      return ui.dayShortFri;
    case 6:
      return ui.dayShortSat;
    case 0:
      return ui.dayShortSun;
  }
}

function getStatusInfo(
  ui: Record<string, string>,
  status: PacerStatus,
): { label: string; bg: string; fg: string } {
  switch (status) {
    case 'complete':
      return { label: ui.statusComplete, bg: 'rgba(16, 185, 129, 0.16)', fg: '#047857' };
    case 'ahead':
      return { label: ui.statusAhead, bg: 'rgba(16, 185, 129, 0.14)', fg: '#047857' };
    case 'on-track':
      return { label: ui.statusOnTrack, bg: 'rgba(37, 99, 235, 0.14)', fg: '#1d4ed8' };
    case 'behind':
      return { label: ui.statusBehind, bg: 'rgba(217, 119, 6, 0.16)', fg: '#b45309' };
    case 'not-started':
      return { label: ui.statusNotStarted, bg: 'rgba(100, 116, 139, 0.16)', fg: '#475569' };
  }
}

function CumulativePaceChart({
  lang,
  ui,
  config,
  summary,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  config: PacerConfig;
  summary: PacerSummary;
}) {
  const width = 680;
  const height = 270;
  const padLeft = 56;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 38;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const scheduleLen = summary.schedule.length;
  const forecastEndOffset =
    summary.forecastLine.length === 2
      ? Math.min(summary.forecastLine[1].dayOffsetFromStart, Math.round(scheduleLen * 1.45))
      : 0;
  const maxDayIndex = Math.max(scheduleLen - 1, forecastEndOffset, 1);

  let maxWords = Math.max(config.targetWords, summary.totalCurrentAsOf);
  for (const day of summary.schedule) {
    if (day.cumulativeTarget > maxWords) maxWords = day.cumulativeTarget;
    if (day.cumulativeActual !== null && day.cumulativeActual > maxWords) {
      maxWords = day.cumulativeActual;
    }
  }
  const yMax = Math.max(100, Math.ceil(maxWords * 1.05));

  const xOf = (dayIdx: number) => padLeft + (dayIdx / maxDayIndex) * innerW;
  const yOf = (words: number) => padTop + innerH - (words / yMax) * innerH;

  const targetPoints: string[] = [
    `${xOf(0).toFixed(1)},${yOf(config.startingWords).toFixed(1)}`,
  ];
  for (let i = 0; i < scheduleLen; i++) {
    targetPoints.push(`${xOf(i).toFixed(1)},${yOf(summary.schedule[i].cumulativeTarget).toFixed(1)}`);
  }

  const actualCoords: { x: number; y: number }[] = [];
  for (let i = 0; i < scheduleLen; i++) {
    const val = summary.schedule[i].cumulativeActual;
    if (val !== null) {
      actualCoords.push({ x: xOf(i), y: yOf(val) });
    }
  }
  const actualPolyline = actualCoords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const lastActual = actualCoords[actualCoords.length - 1];

  const hasForecast = summary.forecastLine.length === 2;
  const forecastStart = hasForecast ? summary.forecastLine[0] : null;
  const forecastEnd = hasForecast ? summary.forecastLine[1] : null;

  const forecastEndClamped =
    forecastStart && forecastEnd
      ? (() => {
          const totalSpan = forecastEnd.dayOffsetFromStart - forecastStart.dayOffsetFromStart;
          if (forecastEnd.dayOffsetFromStart <= maxDayIndex || totalSpan <= 0) {
            return { x: xOf(forecastEnd.dayOffsetFromStart), y: yOf(forecastEnd.words) };
          }
          const t = (maxDayIndex - forecastStart.dayOffsetFromStart) / totalSpan;
          const interpWords =
            forecastStart.words + (forecastEnd.words - forecastStart.words) * t;
          return { x: xOf(maxDayIndex), y: yOf(interpWords) };
        })()
      : null;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const tickCount = Math.min(6, maxDayIndex + 1);
  const xTickIndices: number[] = [];
  for (let i = 0; i < tickCount; i++) {
    const idx = tickCount === 1 ? 0 : Math.round((i / (tickCount - 1)) * (scheduleLen - 1));
    if (!xTickIndices.includes(idx)) xTickIndices.push(idx);
  }

  const asOfIdx = diffDays(config.startDate, config.asOfDate);
  const showAsOfMarker = asOfIdx >= 0 && asOfIdx <= maxDayIndex;

  return (
    <div className="stack">
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3>{ui.curveTitle}</h3>
        <div className="row" style={{ gap: '0.85rem', flexWrap: 'wrap', fontSize: '0.82rem' }}>
          <span className="row" style={{ gap: '0.35rem' }}>
            <span
              aria-hidden="true"
              style={{
                width: '18px',
                height: '0',
                borderTop: '2px dashed #64748b',
                display: 'inline-block',
              }}
            />
            {ui.curveLegendTarget}
          </span>
          <span className="row" style={{ gap: '0.35rem' }}>
            <span
              aria-hidden="true"
              style={{
                width: '18px',
                height: '3px',
                borderRadius: '2px',
                background: '#2563eb',
                display: 'inline-block',
              }}
            />
            {ui.curveLegendActual}
          </span>
          {hasForecast && (
            <span className="row" style={{ gap: '0.35rem' }}>
              <span
                aria-hidden="true"
                style={{
                  width: '18px',
                  height: '0',
                  borderTop: '2px dotted #d97706',
                  display: 'inline-block',
                }}
              />
              {ui.curveLegendForecast}
            </span>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-label={ui.curveAriaLabel}
        style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
      >
        {yTicks.map((ratio) => {
          const val = Math.round(yMax * ratio);
          const y = yOf(val);
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeOpacity={ratio === 0 ? 0.25 : 0.1}
                strokeWidth={1}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize={11}
                fill="currentColor"
                fillOpacity={0.65}
              >
                {formatCompact(lang, val)}
              </text>
            </g>
          );
        })}

        {/* Goal ceiling line */}
        <line
          x1={padLeft}
          y1={yOf(config.targetWords)}
          x2={width - padRight}
          y2={yOf(config.targetWords)}
          stroke="#10b981"
          strokeOpacity={0.35}
          strokeDasharray="3 4"
          strokeWidth={1.2}
        />

        {/* As-of vertical marker */}
        {showAsOfMarker && (
          <line
            x1={xOf(asOfIdx)}
            y1={padTop}
            x2={xOf(asOfIdx)}
            y2={padTop + innerH}
            stroke="#2563eb"
            strokeOpacity={0.22}
            strokeDasharray="2 3"
            strokeWidth={1.5}
          />
        )}

        {/* Dashed target pace curve */}
        <polyline
          points={targetPoints.join(' ')}
          fill="none"
          stroke="#64748b"
          strokeWidth={2}
          strokeDasharray="6 4"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Dotted forecast extension */}
        {forecastStart && forecastEndClamped && (
          <line
            x1={xOf(forecastStart.dayOffsetFromStart)}
            y1={yOf(forecastStart.words)}
            x2={forecastEndClamped.x}
            y2={forecastEndClamped.y}
            stroke="#d97706"
            strokeWidth={2.2}
            strokeDasharray="3 5"
            strokeLinecap="round"
          />
        )}

        {/* Solid actual progress curve */}
        {actualCoords.length >= 2 && (
          <polyline
            points={actualPolyline}
            fill="none"
            stroke="#2563eb"
            strokeWidth={2.8}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* End marker dot on actual curve */}
        {lastActual && (
          <circle
            cx={lastActual.x}
            cy={lastActual.y}
            r={4.5}
            fill="#2563eb"
            stroke="#ffffff"
            strokeWidth={1.8}
          />
        )}

        {/* Forecast endpoint dot */}
        {forecastEndClamped && (
          <circle
            cx={forecastEndClamped.x}
            cy={forecastEndClamped.y}
            r={3.5}
            fill="#d97706"
            stroke="#ffffff"
            strokeWidth={1.5}
          />
        )}

        {/* X-axis ticks */}
        {xTickIndices.map((idx) => (
          <text
            key={idx}
            x={xOf(idx)}
            y={height - 12}
            textAnchor="middle"
            fontSize={11}
            fill="currentColor"
            fillOpacity={0.65}
          >
            {ui.axisDayPrefix}
            {idx + 1}
          </text>
        ))}
      </svg>
    </div>
  );
}

function DailyWordBarChart({
  lang,
  ui,
  summary,
}: {
  lang: AppProps['lang'];
  ui: Record<string, string>;
  summary: PacerSummary;
}) {
  const width = 680;
  const height = 240;
  const padLeft = 56;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 36;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const days = summary.schedule.slice(0, MAX_BAR_CHART_DAYS);
  const truncated = summary.schedule.length > MAX_BAR_CHART_DAYS;

  let maxVal = 100;
  for (const d of days) {
    if (d.targetWords > maxVal) maxVal = d.targetWords;
    if (d.actualWords > maxVal) maxVal = d.actualWords;
  }
  const yMax = Math.ceil(maxVal * 1.15);
  const slotW = days.length > 0 ? innerW / days.length : innerW;
  const barW = Math.max(3, Math.min(26, slotW * 0.68));
  const yOf = (val: number) => padTop + innerH - (val / yMax) * innerH;
  const yTicks = [0, 0.5, 1];
  const labelEvery = Math.max(1, Math.ceil(days.length / 10));

  return (
    <div className="stack">
      <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3>{ui.barsTitle}</h3>
        <div className="row" style={{ gap: '0.85rem', flexWrap: 'wrap', fontSize: '0.82rem' }}>
          <span className="row" style={{ gap: '0.35rem' }}>
            <span
              aria-hidden="true"
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '2px',
                background: '#10b981',
                display: 'inline-block',
              }}
            />
            {ui.barsLegendBeat}
          </span>
          <span className="row" style={{ gap: '0.35rem' }}>
            <span
              aria-hidden="true"
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '2px',
                background: '#3b82f6',
                display: 'inline-block',
              }}
            />
            {ui.barsLegendUnder}
          </span>
          <span className="row" style={{ gap: '0.35rem' }}>
            <span
              aria-hidden="true"
              style={{
                width: '16px',
                height: '0',
                borderTop: '2px solid #475569',
                display: 'inline-block',
              }}
            />
            {ui.barsLegendTarget}
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-label={ui.barsAriaLabel}
        style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
      >
        {yTicks.map((ratio) => {
          const val = Math.round(yMax * ratio);
          const y = yOf(val);
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeOpacity={ratio === 0 ? 0.25 : 0.1}
                strokeWidth={1}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize={11}
                fill="currentColor"
                fillOpacity={0.65}
              >
                {formatCompact(lang, val)}
              </text>
            </g>
          );
        })}

        {days.map((day, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          const bx = cx - barW / 2;
          const barTop = yOf(day.actualWords);
          const barH = Math.max(0, padTop + innerH - barTop);
          const targetY = yOf(day.targetWords);
          const beat = day.hasLog && day.actualWords >= day.targetWords && (!day.isRestDay || day.actualWords > 0);
          const barFill = beat ? '#10b981' : '#3b82f6';

          return (
            <g key={day.date}>
              {/* Subtle rest-day background */}
              {day.isRestDay && (
                <rect
                  x={padLeft + idx * slotW}
                  y={padTop}
                  width={slotW}
                  height={innerH}
                  fill="currentColor"
                  fillOpacity={0.05}
                />
              )}

              {/* Highlight as-of column */}
              {day.isAsOf && (
                <rect
                  x={padLeft + idx * slotW}
                  y={padTop}
                  width={slotW}
                  height={innerH}
                  fill="#2563eb"
                  fillOpacity={0.08}
                />
              )}

              {/* Actual word bar */}
              {day.actualWords > 0 && (
                <rect
                  x={bx}
                  y={barTop}
                  width={barW}
                  height={barH}
                  rx={2}
                  fill={barFill}
                  fillOpacity={0.88}
                />
              )}

              {/* Scheduled target cap marker */}
              {day.targetWords > 0 && (
                <line
                  x1={padLeft + idx * slotW + 1}
                  y1={targetY}
                  x2={padLeft + (idx + 1) * slotW - 1}
                  y2={targetY}
                  stroke="#334155"
                  strokeWidth={2}
                  strokeOpacity={0.78}
                />
              )}

              {/* X-axis label */}
              {(idx === 0 || idx === days.length - 1 || (idx + 1) % labelEvery === 0) && (
                <text
                  x={cx}
                  y={height - 12}
                  textAnchor="middle"
                  fontSize={10.5}
                  fill="currentColor"
                  fillOpacity={0.65}
                >
                  {day.dayNumber}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {truncated && (
        <p className="meta">
          {fillTemplate(ui.barsTruncatedNote, {
            shown: formatInt(lang, MAX_BAR_CHART_DAYS),
            total: formatInt(lang, summary.schedule.length),
          })}
        </p>
      )}
    </div>
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [form, setForm] = useState<FormState>(() => configToForm(DEFAULT_CONFIG));
  const [logs, setLogs] = useState<SessionLog[]>(() => [...SAMPLE_LOGS]);
  const [logForm, setLogForm] = useState<LogFormState>({
    date: '2026-11-11',
    words: '1800',
    note: '',
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [logError, setLogError] = useState<PacerErrorCode | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [tableTab, setTableTab] = useState<TableTab>('logs');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const configCandidate = useMemo(() => formToConfig(form), [form]);
  const result = useMemo(() => calculatePace(configCandidate, logs), [configCandidate, logs]);

  const updateForm = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setNotice(null);
  };

  const toggleRestDay = (day: Weekday) => {
    setForm((prev) => {
      const exists = prev.restDays.includes(day);
      const next = exists
        ? prev.restDays.filter((item) => item !== day)
        : [...prev.restDays, day];
      return { ...prev, restDays: next };
    });
  };

  const handleApplyPreset = (presetId: PresetId) => {
    const base = result.ok ? configCandidate : DEFAULT_CONFIG;
    const nextConfig = applyPreset(
      {
        ...base,
        projectTitle: form.projectTitle,
        restDays: form.restDays,
        weekendMultiplier: Number.isFinite(parseNumeric(form.weekendMultiplier))
          ? parseNumeric(form.weekendMultiplier)
          : 2,
      },
      presetId,
    );
    setForm(configToForm(nextConfig));
    setNotice(null);
  };

  const handleLoadSample = () => {
    setForm(configToForm(DEFAULT_CONFIG));
    setLogs([...SAMPLE_LOGS]);
    setLogForm({ date: '2026-11-11', words: '1800', note: '' });
    setEditingId(null);
    setLogError(null);
    setNotice(null);
  };

  const handleClearLogs = () => {
    setLogs([]);
    setEditingId(null);
    setLogError(null);
    setNotice(null);
  };

  const handleLogSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const id = editingId ?? createLogId(logs);
    const words = parseNumeric(logForm.words);
    const next = upsertSessionLog(logs, {
      id,
      date: logForm.date,
      words,
      note: logForm.note,
    });
    if (!next.ok) {
      setLogError(next.error);
      return;
    }
    setLogs(next.data);
    setLogError(null);
    setEditingId(null);
    setNotice(null);
    setLogForm((prev) => ({ ...prev, words: '', note: '' }));
  };

  const handleEditLog = (entry: SessionLog) => {
    setEditingId(entry.id);
    setLogForm({
      date: entry.date,
      words: String(entry.words),
      note: entry.note,
    });
    setLogError(null);
    setTableTab('logs');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setLogForm({ date: form.asOfDate, words: '', note: '' });
    setLogError(null);
  };

  const handleDeleteLog = (id: string) => {
    setLogs((prev) => removeSessionLog(prev, id));
    if (editingId === id) {
      setEditingId(null);
      setLogError(null);
    }
  };

  const handleDownloadJson = () => {
    if (!backupJson) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([backupJson], { type: 'application/json;charset=utf-8' }),
    );
    a.download = 'novel-word-goal-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > LIMITS.maxImportBytes) {
      setNotice({ kind: 'error', text: getErrorText(ui, 'backupTooLarge') });
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (!parsed.ok) {
        setNotice({ kind: 'error', text: getErrorText(ui, parsed.error) });
        return;
      }
      setForm(configToForm(parsed.data.config));
      setLogs(parsed.data.logs);
      setEditingId(null);
      setLogError(null);
      setNotice({
        kind: 'success',
        text: fillTemplate(ui.importSuccess, { count: formatInt(lang, parsed.data.logs.length) }),
      });
    } catch {
      setNotice({ kind: 'error', text: getErrorText(ui, 'invalidJson') });
    }
  };

  const effectiveProjectTitle = form.projectTitle.trim() || ui.defaultProjectTitle;

  const backupJson = useMemo(() => {
    if (!result.ok) return '';
    return exportBackupJson(configCandidate, logs);
  }, [result.ok, configCandidate, logs]);

  const scheduleCsv = useMemo(() => {
    if (!result.ok) return '';
    return buildScheduleCsv(result.data, logs, {
      day: ui.colDay,
      date: ui.colDate,
      restDay: ui.colRest,
      planned: ui.colPlanned,
      cumulativeTarget: ui.colCumTarget,
      actual: ui.colActual,
      cumulativeActual: ui.colCumActual,
      delta: ui.colDelta,
      notes: ui.colNote,
      yes: ui.yesLabel,
      no: ui.noLabel,
    });
  }, [result, logs, ui]);

  const checkInText = useMemo(() => {
    if (!result.ok) return '';
    return buildCheckInSummary(
      effectiveProjectTitle,
      configCandidate,
      result.data,
      {
        heading: ui.defaultProjectTitle,
        progress: ui.checkInProgressLabel,
        wordsUnit: ui.wordsUnit,
        par: ui.checkInParLabel,
        ahead: ui.checkInAheadLabel,
        behind: ui.checkInBehindLabel,
        onTrack: ui.checkInOnTrackLabel,
        complete: ui.checkInCompleteLabel,
        streak: ui.checkInStreakLabel,
        daysUnit: ui.daysUnit,
        dailyTarget: ui.checkInDailyTargetLabel,
        rollingPace: ui.checkInRollingLabel,
        projectedFinish: ui.checkInProjectedLabel,
        perDayUnit: ui.perDayUnit,
        noVelocity: ui.noVelocityLabel,
      },
      (v) => formatInt(lang, v),
      (f) => formatPercent(lang, f),
    );
  }, [result, configCandidate, effectiveProjectTitle, ui, lang]);

  const statusMeta = result.ok ? getStatusInfo(ui, result.data.status) : null;
  const clampedBarPct = result.ok
    ? Math.max(0, Math.min(100, result.data.completionFraction * 100))
    : 0;
  const parMarkerPct = result.ok
    ? Math.max(0, Math.min(100, result.data.parFraction * 100))
    : 0;

  return (
    <div className="stack">
      <div className="split">
        {/* Left: Project Setup */}
        <section className="stack">
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <IconAdjustments size={20} aria-hidden />
            <h2>{ui.setupHeading}</h2>
          </div>

          <div className="stack">
            <span className="meta">{ui.presetsLabel}</span>
            <div className="actions">
              {PRESETS.map((preset) => {
                const isActive =
                  result.ok &&
                  configCandidate.targetWords === preset.targetWords &&
                  result.data.totalDays === preset.days;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={isActive ? 'btn primary' : 'btn'}
                    aria-pressed={isActive}
                    onClick={() => handleApplyPreset(preset.id)}
                  >
                    {getPresetLabel(ui, preset.id)}
                  </button>
                );
              })}
            </div>
          </div>

          <label>
            {ui.projectTitleLabel}
            <input
              type="text"
              maxLength={LIMITS.maxTitleLength}
              placeholder={ui.projectTitlePlaceholder}
              value={form.projectTitle}
              onChange={(e) => updateForm('projectTitle', e.target.value)}
            />
          </label>

          <div className="pair">
            <label>
              {ui.targetWordsLabel}
              <input
                type="number"
                min={LIMITS.minTargetWords}
                max={LIMITS.maxTargetWords}
                step={1}
                value={form.targetWords}
                onChange={(e) => updateForm('targetWords', e.target.value)}
              />
            </label>
            <label>
              {ui.startingWordsLabel}
              <input
                type="number"
                min={LIMITS.minStartingWords}
                step={1}
                value={form.startingWords}
                onChange={(e) => updateForm('startingWords', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.startDateLabel}
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => updateForm('startDate', e.target.value)}
              />
            </label>
            <label>
              {ui.endDateLabel}
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => updateForm('endDate', e.target.value)}
              />
            </label>
          </div>

          <div className="pair">
            <label>
              {ui.asOfDateLabel}
              <input
                type="date"
                value={form.asOfDate}
                onChange={(e) => updateForm('asOfDate', e.target.value)}
              />
            </label>
            <label>
              {ui.strategyLabel}
              <select
                value={form.strategy}
                onChange={(e) => updateForm('strategy', e.target.value as StrategyId)}
              >
                {STRATEGIES.map((strategy) => (
                  <option key={strategy} value={strategy}>
                    {getStrategyLabel(ui, strategy)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {form.strategy === 'weekend-boost' && (
            <label>
              {ui.weekendMultiplierLabel}
              <input
                type="number"
                min={LIMITS.minWeekendMultiplier}
                max={LIMITS.maxWeekendMultiplier}
                step="0.25"
                value={form.weekendMultiplier}
                onChange={(e) => updateForm('weekendMultiplier', e.target.value)}
              />
              <span className="meta">{ui.weekendMultiplierHint}</span>
            </label>
          )}

          <div className="stack">
            <span className="meta">{ui.restDaysLabel}</span>
            <div className="actions">
              {WEEKDAYS.map((day) => {
                const selected = form.restDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    className={selected ? 'btn primary' : 'btn'}
                    aria-pressed={selected}
                    onClick={() => toggleRestDay(day)}
                  >
                    {getWeekdayShort(ui, day)}
                  </button>
                );
              })}
            </div>
            <span className="meta">{ui.restDaysHint}</span>
          </div>

          <div className="actions">
            <button type="button" className="btn" onClick={handleLoadSample}>
              <IconRefresh size={16} aria-hidden />
              {ui.resetSampleBtn}
            </button>
            <button
              type="button"
              className="btn"
              onClick={handleClearLogs}
              disabled={logs.length === 0}
            >
              <IconTrash size={16} aria-hidden />
              {ui.clearLogsBtn}
            </button>
          </div>
        </section>

        {/* Right: Pace Snapshot */}
        <section className="panel stack" aria-live="polite">
          <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
            <div className="row" style={{ gap: '0.5rem' }}>
              <IconSparkles size={20} aria-hidden />
              <h2>{ui.summaryHeading}</h2>
            </div>
            {statusMeta && (
              <span
                style={{
                  padding: '0.2rem 0.65rem',
                  borderRadius: '999px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  background: statusMeta.bg,
                  color: statusMeta.fg,
                }}
              >
                {statusMeta.label}
              </span>
            )}
          </div>

          {result.ok ? (
            <div className="stack">
              <div className="stack">
                <span className="meta">
                  {fillTemplate(ui.totalProgressLabel, {
                    date: formatDisplayDate(lang, result.data.asOfDate),
                  })}
                </span>
                <div className="row" style={{ alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span className="stat" dir="ltr">
                    {formatInt(lang, result.data.totalCurrentAsOf)}
                  </span>
                  <span className="meta" dir="ltr">
                    / {formatInt(lang, configCandidate.targetWords)} {ui.wordsUnit} (
                    {formatPercent(lang, result.data.completionFraction)})
                  </span>
                </div>

                {/* Progress bar with par marker */}
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    height: '14px',
                    borderRadius: '7px',
                    background: 'rgba(100, 116, 139, 0.2)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${clampedBarPct}%`,
                      height: '100%',
                      background:
                        result.data.status === 'complete' || result.data.status === 'ahead'
                          ? '#10b981'
                          : result.data.status === 'behind'
                            ? '#d97706'
                            : '#2563eb',
                      transition: 'width 160ms ease',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: `${parMarkerPct}%`,
                      width: '2px',
                      background: '#0f172a',
                      opacity: 0.65,
                    }}
                  />
                </div>
              </div>

              <div className="pair">
                <div className="row">
                  <span>{ui.metricPar}</span>
                  <strong dir="ltr">{formatInt(lang, result.data.parWordsAsOf)}</strong>
                </div>
                <div className="row">
                  <span>{ui.metricDelta}</span>
                  <strong
                    dir="ltr"
                    style={{
                      color:
                        result.data.deltaFromPar >= 0 ? '#047857' : '#b45309',
                    }}
                  >
                    {result.data.deltaFromPar > 0 ? '+' : ''}
                    {formatInt(lang, result.data.deltaFromPar)}
                  </strong>
                </div>
              </div>

              <div className="pair">
                <div className="row">
                  <span>{ui.metricRemaining}</span>
                  <strong dir="ltr">{formatInt(lang, result.data.remainingWordsToGoal)}</strong>
                </div>
                <div className="row">
                  <span>{ui.metricRemainingDays}</span>
                  <strong dir="ltr">
                    {formatInt(lang, result.data.remainingWritingDays)} {ui.daysUnit}
                  </strong>
                </div>
              </div>

              <div className="pair">
                <div className="row">
                  <span>{ui.metricDynamicTarget}</span>
                  <strong dir="ltr">
                    {formatInt(lang, result.data.dynamicDailyTarget)} {ui.perDayUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.metricPlannedAvg}</span>
                  <strong dir="ltr">
                    {formatInt(lang, Math.round(result.data.plannedAveragePerWritingDay))}{' '}
                    {ui.perDayUnit}
                  </strong>
                </div>
              </div>

              <div className="pair">
                <div className="row">
                  <span>{ui.metricRolling7}</span>
                  <strong dir="ltr">
                    {formatInt(lang, Math.round(result.data.rolling7DayAverage))} {ui.perDayUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.metricLoggedAvg}</span>
                  <strong dir="ltr">
                    {formatInt(lang, Math.round(result.data.averagePerLoggedDay))} {ui.perDayUnit}
                  </strong>
                </div>
              </div>

              <div className="row" style={{ flexWrap: 'wrap', gap: '0.35rem' }}>
                <span className="row" style={{ gap: '0.35rem' }}>
                  <IconCalendar size={16} aria-hidden />
                  {ui.metricProjectedFinish}
                </span>
                <strong dir="ltr">
                  {result.data.projectedFinishDate
                    ? `${formatDisplayDate(lang, result.data.projectedFinishDate)} (${
                        result.data.projectedDaysDelta === 0
                          ? ui.onDeadlineLabel
                          : (result.data.projectedDaysDelta ?? 0) < 0
                            ? fillTemplate(ui.daysEarlyLabel, {
                                n: formatInt(lang, Math.abs(result.data.projectedDaysDelta ?? 0)),
                              })
                            : fillTemplate(ui.daysLateLabel, {
                                n: formatInt(lang, result.data.projectedDaysDelta ?? 0),
                              })
                      })`
                    : ui.noVelocityLabel}
                </strong>
              </div>

              <div className="pair">
                <div className="row">
                  <span>{ui.metricCurrentStreak}</span>
                  <strong dir="ltr">
                    {formatInt(lang, result.data.currentStreak)} {ui.daysUnit}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.metricLongestStreak}</span>
                  <strong dir="ltr">
                    {formatInt(lang, result.data.longestStreak)} {ui.daysUnit}
                  </strong>
                </div>
              </div>

              <div className="pair">
                <div className="row">
                  <span>{ui.metricDaysBeatPar}</span>
                  <strong dir="ltr">
                    {formatInt(lang, result.data.daysBeatPar)} /{' '}
                    {formatInt(lang, result.data.writingDays)}
                  </strong>
                </div>
                <div className="row">
                  <span>{ui.metricBestDay}</span>
                  <strong dir="ltr">
                    {result.data.bestDayDate
                      ? `${formatInt(lang, result.data.bestDayWords)} (${result.data.bestDayDate})`
                      : '—'}
                  </strong>
                </div>
              </div>

              {(result.data.logsBeforeStartDate > 0 || result.data.logsAfterEndDate > 0) && (
                <p className="meta">
                  {fillTemplate(ui.outsideRangeNote, {
                    before: formatInt(lang, result.data.logsBeforeStartDate),
                    after: formatInt(lang, result.data.logsAfterEndDate),
                  })}
                </p>
              )}

              <p className="meta">{ui.formulaNote}</p>
            </div>
          ) : (
            <p role="alert" className="row" style={{ gap: '0.45rem', justifyContent: 'flex-start' }}>
              <IconAlertTriangle size={18} aria-hidden />
              <span>{getErrorText(ui, result.error)}</span>
            </p>
          )}
        </section>
      </div>

      {/* Charts */}
      {result.ok && (
        <section className="panel stack">
          <h2>{ui.chartsHeading}</h2>
          <CumulativePaceChart
            lang={lang}
            ui={ui}
            config={configCandidate}
            summary={result.data}
          />
          <DailyWordBarChart lang={lang} ui={ui} summary={result.data} />
        </section>
      )}

      {/* Session Log Form + Check-in & Backup */}
      <div className="split">
        <section className="panel stack">
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <IconPlus size={20} aria-hidden />
            <h2>{ui.logFormHeading}</h2>
          </div>

          <form className="stack" onSubmit={handleLogSubmit}>
            <div className="pair">
              <label>
                {ui.logDateLabel}
                <input
                  type="date"
                  value={logForm.date}
                  onChange={(e) => setLogForm((prev) => ({ ...prev, date: e.target.value }))}
                  required
                />
              </label>
              <label>
                {ui.logWordsLabel}
                <input
                  type="number"
                  min={0}
                  max={LIMITS.maxWordsPerEntry}
                  step={1}
                  value={logForm.words}
                  onChange={(e) => setLogForm((prev) => ({ ...prev, words: e.target.value }))}
                  required
                />
              </label>
            </div>

            <label>
              {ui.logNoteLabel}
              <input
                type="text"
                maxLength={LIMITS.maxNoteLength}
                placeholder={ui.logNotePlaceholder}
                value={logForm.note}
                onChange={(e) => setLogForm((prev) => ({ ...prev, note: e.target.value }))}
              />
            </label>

            {logError && (
              <p role="alert" className="row" style={{ gap: '0.4rem', justifyContent: 'flex-start' }}>
                <IconAlertTriangle size={16} aria-hidden />
                <span>{getErrorText(ui, logError)}</span>
              </p>
            )}

            <div className="actions">
              <button type="submit" className="btn primary">
                {editingId ? <IconCheck size={16} aria-hidden /> : <IconPlus size={16} aria-hidden />}
                {editingId ? ui.updateLogBtn : ui.addLogBtn}
              </button>
              {editingId && (
                <button type="button" className="btn" onClick={handleCancelEdit}>
                  <IconX size={16} aria-hidden />
                  {ui.cancelEditBtn}
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="panel stack">
          <div className="row" style={{ gap: '0.5rem', justifyContent: 'flex-start' }}>
            <IconClipboard size={20} aria-hidden />
            <h2>{ui.checkInHeading}</h2>
          </div>

          {result.ok && (
            <>
              <pre className="output" dir="ltr" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
                {checkInText}
              </pre>
              <div className="actions">
                <Copy common={common} text={checkInText}>
                  {ui.copyCheckInBtn}
                </Copy>
              </div>
            </>
          )}

          <h3>{ui.backupHeading}</h3>
          <div className="actions">
            <button
              type="button"
              className="btn primary"
              disabled={!backupJson}
              onClick={handleDownloadJson}
            >
              <IconDownload size={16} aria-hidden />
              {ui.downloadJsonBtn}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <IconUpload size={16} aria-hidden />
              {ui.importJsonBtn}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              aria-label={ui.importJsonBtn}
              onChange={handleImportFile}
            />
            <Download
              common={common}
              text={'\ufeff' + scheduleCsv}
              name="novel-word-goal-schedule.csv"
              type="text/csv"
            />
            <Copy common={common} text={scheduleCsv}>
              {ui.copyCsvBtn}
            </Copy>
          </div>

          {notice && (
            <p
              role={notice.kind === 'error' ? 'alert' : 'status'}
              className="row"
              style={{ gap: '0.4rem', justifyContent: 'flex-start' }}
            >
              {notice.kind === 'error' ? (
                <IconAlertTriangle size={16} aria-hidden />
              ) : (
                <IconCheck size={16} aria-hidden />
              )}
              <span>{notice.text}</span>
            </p>
          )}

          <p className="meta row" style={{ gap: '0.4rem', justifyContent: 'flex-start', alignItems: 'flex-start' }}>
            <IconInfoCircle size={16} aria-hidden />
            <span>{ui.privacyNote}</span>
          </p>
        </section>
      </div>

      {/* Tabbed Session Logs & Full Schedule Table */}
      <section className="panel stack">
        <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <div className="row" style={{ gap: '0.5rem' }}>
            <IconTable size={20} aria-hidden />
            <h2>
              {tableTab === 'logs'
                ? fillTemplate(ui.tableLogsHeading, { count: formatInt(lang, logs.length) })
                : ui.viewScheduleTab}
            </h2>
          </div>
          <div className="actions">
            <button
              type="button"
              className={tableTab === 'logs' ? 'btn primary' : 'btn'}
              aria-pressed={tableTab === 'logs'}
              onClick={() => setTableTab('logs')}
            >
              {ui.viewLogsTab}
            </button>
            <button
              type="button"
              className={tableTab === 'schedule' ? 'btn primary' : 'btn'}
              aria-pressed={tableTab === 'schedule'}
              onClick={() => setTableTab('schedule')}
            >
              {ui.viewScheduleTab}
            </button>
          </div>
        </div>

        {tableTab === 'logs' ? (
          logs.length === 0 ? (
            <p className="meta">{ui.emptyLogsMessage}</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.colDate}</th>
                    <th>{ui.logWordsLabel}</th>
                    <th>{ui.colNote}</th>
                    <th>{ui.colActions}</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((entry) => (
                    <tr key={entry.id}>
                      <td dir="ltr">{entry.date}</td>
                      <td dir="ltr">
                        <strong>{formatInt(lang, entry.words)}</strong>
                      </td>
                      <td>{entry.note || '—'}</td>
                      <td>
                        <div className="actions">
                          <button
                            type="button"
                            className="btn"
                            onClick={() => handleEditLog(entry)}
                          >
                            {ui.editBtn}
                          </button>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => handleDeleteLog(entry.id)}
                          >
                            {ui.deleteBtn}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : result.ok ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{ui.colDay}</th>
                  <th>{ui.colDate}</th>
                  <th>{ui.colRest}</th>
                  <th>{ui.colPlanned}</th>
                  <th>{ui.colCumTarget}</th>
                  <th>{ui.colActual}</th>
                  <th>{ui.colCumActual}</th>
                  <th>{ui.colDelta}</th>
                </tr>
              </thead>
              <tbody>
                {result.data.schedule.map((day) => (
                  <tr
                    key={day.date}
                    aria-current={day.isAsOf ? 'true' : undefined}
                    style={
                      day.isAsOf
                        ? { fontWeight: 600, background: 'rgba(37, 99, 235, 0.08)' }
                        : day.isRestDay
                          ? { opacity: 0.72 }
                          : undefined
                    }
                  >
                    <td dir="ltr">{formatInt(lang, day.dayNumber)}</td>
                    <td dir="ltr">{day.date}</td>
                    <td>{day.isRestDay ? ui.yesLabel : ui.noLabel}</td>
                    <td dir="ltr">{formatInt(lang, day.targetWords)}</td>
                    <td dir="ltr">{formatInt(lang, day.cumulativeTarget)}</td>
                    <td dir="ltr">{day.hasLog ? formatInt(lang, day.actualWords) : '—'}</td>
                    <td dir="ltr">
                      {day.cumulativeActual !== null
                        ? formatInt(lang, day.cumulativeActual)
                        : '—'}
                    </td>
                    <td
                      dir="ltr"
                      style={
                        day.cumulativeDelta === null
                          ? undefined
                          : {
                              color:
                                day.cumulativeDelta >= 0 ? '#047857' : '#b45309',
                            }
                      }
                    >
                      {day.cumulativeDelta === null
                        ? '—'
                        : `${day.cumulativeDelta > 0 ? '+' : ''}${formatInt(
                            lang,
                            day.cumulativeDelta,
                          )}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}
