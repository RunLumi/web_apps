import { useId, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  IconAdjustments,
  IconAlertTriangle,
  IconCalendar,
  IconCheck,
  IconCircleCheck,
  IconInfoCircle,
  IconPlus,
  IconRefresh,
  IconShieldLock,
  IconSparkles,
  IconStarFilled,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { Copy, Download, Range } from '../../components/Controls';
import { formatNumber, formatPercent } from '../../lib/i18n/format';
import { getLocale, type AppProps } from '../../lib/model';
import {
  addHabit,
  buildCsvLog,
  buildHeatmapGrid,
  computeMonthlySummaries,
  computeStats,
  computeWeekdayStats,
  createStarterHabits,
  cycleCellLevel,
  deleteHabit,
  exportBackupJson,
  getHabitLevel,
  getPaletteColor,
  getUtcToday,
  LEVEL_ZERO_FILL,
  LEVEL_ZERO_STROKE,
  MAX_HABIT_NAME_LEN,
  MAX_HABITS,
  MAX_WEEKLY_GOAL,
  MIN_WEEKLY_GOAL,
  PALETTE_ORDER,
  PALETTES,
  parseBackupJson,
  parseUtcDate,
  setCellLevel,
  updateHabit,
  type CheckInMode,
  type HabitDraft,
  type HabitRecord,
  type HeatmapGrid,
  type IntensityLevel,
  type PaletteId,
  type WeekdayStat,
} from './habits';

const PALETTE_LABEL_KEYS: Record<PaletteId, string> = {
  emerald: 'paletteEmerald',
  cobalt: 'paletteCobalt',
  amber: 'paletteAmber',
  rose: 'paletteRose',
  violet: 'paletteViolet',
  monochrome: 'paletteMonochrome',
};

function fmtInt(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, Math.round(value), { maximumFractionDigits: 0 });
}

function fmtDec(lang: AppProps['lang'], value: number): string {
  return formatNumber(lang, value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function fmtUtcDate(lang: AppProps['lang'], dateStr: string, opts: Intl.DateTimeFormatOptions): string {
  const code = getLocale(lang).code;
  const dt = parseUtcDate(dateStr);
  try {
    return new Intl.DateTimeFormat(code, { ...opts, timeZone: 'UTC' }).format(dt);
  } catch {
    return new Intl.DateTimeFormat('en', { ...opts, timeZone: 'UTC' }).format(dt);
  }
}

function fmtMonthShort(lang: AppProps['lang'], year: number, monthIndex: number): string {
  const code = getLocale(lang).code;
  const dt = new Date(Date.UTC(year, monthIndex, 1));
  try {
    return new Intl.DateTimeFormat(code, { month: 'short', timeZone: 'UTC' }).format(dt);
  } catch {
    return new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(dt);
  }
}

function fmtMonthYear(lang: AppProps['lang'], year: number, monthIndex: number): string {
  const code = getLocale(lang).code;
  const dt = new Date(Date.UTC(year, monthIndex, 1));
  try {
    return new Intl.DateTimeFormat(code, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(dt);
  } catch {
    return new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(dt);
  }
}

function fmtWeekdayShort(lang: AppProps['lang'], weekday: number): string {
  const code = getLocale(lang).code;
  // 2023-01-01 was a Sunday in UTC
  const dt = new Date(Date.UTC(2023, 0, 1 + weekday));
  try {
    return new Intl.DateTimeFormat(code, { weekday: 'short', timeZone: 'UTC' }).format(dt);
  } catch {
    return new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' }).format(dt);
  }
}

function replaceTokens(template: string, tokens: Record<string, string | number>): string {
  let out = template;
  for (const key of Object.keys(tokens)) {
    out = out.replaceAll(`{${key}}`, String(tokens[key]));
  }
  return out;
}

function HeatmapSvg({
  lang,
  grid,
  paletteId,
  selectedDate,
  onSelectDate,
  ui,
}: {
  lang: AppProps['lang'];
  grid: HeatmapGrid;
  paletteId: PaletteId;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  ui: Record<string, string>;
}) {
  const cellSize = 12;
  const gap = 3;
  const step = cellSize + gap;
  const labelLeft = 38;
  const labelTop = 22;
  const padRight = 8;
  const padBottom = 8;

  const totalWidth = labelLeft + grid.weeks.length * step - gap + padRight;
  const totalHeight = labelTop + 7 * step - gap + padBottom;
  const labelRows = [1, 3, 5]; // Mon, Wed, Fri

  return (
    <div style={{ overflowX: 'auto', paddingBottom: '0.25rem' }}>
      <svg
        role="img"
        aria-label={ui.heatmapSvgAria}
        viewBox={`0 0 ${totalWidth} ${totalHeight}`}
        width={totalWidth}
        height={totalHeight}
        style={{
          display: 'block',
          minWidth: '640px',
          maxWidth: '100%',
          height: 'auto',
          direction: 'ltr',
        }}
      >
        {grid.monthLabels.map((ml) => {
          const x = labelLeft + ml.weekIndex * step;
          return (
            <text
              key={`${ml.year}-${ml.monthIndex}`}
              x={x}
              y={13}
              fontSize={10}
              fill="currentColor"
              opacity={0.72}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {fmtMonthShort(lang, ml.year, ml.monthIndex)}
            </text>
          );
        })}

        {labelRows.map((wd) => (
          <text
            key={wd}
            x={labelLeft - 6}
            y={labelTop + wd * step + cellSize - 2}
            textAnchor="end"
            fontSize={10}
            fill="currentColor"
            opacity={0.68}
          >
            {fmtWeekdayShort(lang, wd)}
          </text>
        ))}

        {grid.weeks.map((week, wIdx) => (
          <g key={wIdx} transform={`translate(${labelLeft + wIdx * step}, ${labelTop})`}>
            {week.map((cell) => {
              const fill = cell.isFuture
                ? 'transparent'
                : cell.level > 0
                  ? getPaletteColor(paletteId, cell.level)
                  : LEVEL_ZERO_FILL;
              const isSelected = cell.date === selectedDate;
              const stroke = cell.isFuture
                ? 'transparent'
                : isSelected
                  ? 'currentColor'
                  : cell.isToday
                    ? PALETTES[paletteId].accent
                    : cell.level > 0
                      ? 'rgba(0, 0, 0, 0.08)'
                      : LEVEL_ZERO_STROKE;
              const strokeWidth = isSelected ? 1.8 : cell.isToday ? 1.5 : 0.8;
              const cellLabel = cell.isFuture
                ? cell.date
                : replaceTokens(ui.cellAriaTemplate, {
                    date: cell.date,
                    level: cell.level,
                    done: cell.doneCount,
                    total: cell.totalHabits,
                  });

              return (
                <rect
                  key={cell.date}
                  x={0}
                  y={cell.weekday * step}
                  width={cellSize}
                  height={cellSize}
                  rx={2.5}
                  ry={2.5}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  opacity={cell.isFuture ? 0 : 1}
                  tabIndex={cell.isFuture ? -1 : 0}
                  role={cell.isFuture ? undefined : 'button'}
                  aria-label={cell.isFuture ? undefined : cellLabel}
                  aria-pressed={cell.isFuture ? undefined : isSelected}
                  style={{ cursor: cell.isFuture ? 'default' : 'pointer', outline: 'none' }}
                  onClick={() => {
                    if (!cell.isFuture) onSelectDate(cell.date);
                  }}
                  onKeyDown={(e) => {
                    if (cell.isFuture) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectDate(cell.date);
                    }
                  }}
                />
              );
            })}
          </g>
        ))}
      </svg>
    </div>
  );
}

function WeekdayBarChartSvg({
  lang,
  stats,
  paletteId,
  ui,
}: {
  lang: AppProps['lang'];
  stats: readonly WeekdayStat[];
  paletteId: PaletteId;
  ui: Record<string, string>;
}) {
  const width = 460;
  const height = 220;
  const padLeft = 42;
  const padRight = 14;
  const padTop = 26;
  const padBottom = 34;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const rates: number[] = stats.map((s) => s.rate);
  const maxRate = Math.max(0.2, ...rates);
  const slotW = innerW / 7;
  const barW = Math.min(40, slotW * 0.62);
  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const accent = PALETTES[paletteId].accent;
  const soft = PALETTES[paletteId].levels[1];

  return (
    <svg
      role="img"
      aria-label={ui.weekdaySvgAria}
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
        const y = padTop + innerH - t * innerH;
        return (
          <g key={t}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={y}
              y2={y}
              stroke="currentColor"
              strokeOpacity={0.12}
              strokeDasharray={t === 0 ? undefined : '3 3'}
            />
            <text
              x={padLeft - 6}
              y={y + 4}
              textAnchor="end"
              fontSize={10}
              fill="currentColor"
              opacity={0.7}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatPercent(lang, t)}
            </text>
          </g>
        );
      })}

      {stats.map((s, idx) => {
        const cx = padLeft + slotW * idx + slotW / 2;
        const x = cx - barW / 2;
        const barH = Math.max(2, s.rate * innerH);
        const y = padTop + innerH - barH;
        const isBest = s.rate > 0 && s.rate >= maxRate - 0.0001;

        return (
          <g key={s.weekday}>
            <rect
              x={x}
              y={y}
              width={barW}
              height={barH}
              rx={5}
              fill={isBest ? accent : soft}
              fillOpacity={s.rate > 0 ? 0.92 : 0.3}
            />
            <text
              x={cx}
              y={Math.max(13, y - 6)}
              textAnchor="middle"
              fontSize={10}
              fontWeight={isBest ? 700 : 500}
              fill="currentColor"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatPercent(lang, s.rate)}
            </text>
            <text
              x={cx}
              y={height - padBottom + 18}
              textAnchor="middle"
              fontSize={11}
              fill="currentColor"
              opacity={0.86}
            >
              {fmtWeekdayShort(lang, s.weekday)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const DEFAULT_DRAFT: HabitDraft = {
  name: '',
  color: 'emerald',
  weeklyGoal: 5,
  mode: 'intensity',
};

export default function App({ lang, ui, common }: AppProps<Record<string, string>>) {
  const uid = useId();
  const dir = getLocale(lang).dir;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const today = useMemo(() => getUtcToday(), []);
  const starterNames = useMemo(
    () => ({
      walk: ui.starterWalk,
      read: ui.starterRead,
      deepWork: ui.starterDeepWork,
    }),
    [ui.starterWalk, ui.starterRead, ui.starterDeepWork],
  );

  const [habits, setHabits] = useState<HabitRecord[]>(() =>
    createStarterHabits(today, starterNames),
  );
  const [focusHabitId, setFocusHabitId] = useState<string | 'all'>('all');
  const [combinedPalette, setCombinedPalette] = useState<PaletteId>('emerald');
  const [selectedDate, setSelectedDate] = useState<string>(today);

  // Habit Add / Edit form state
  const [editorMode, setEditorMode] = useState<'closed' | 'add' | 'edit'>('closed');
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [draft, setDraft] = useState<HabitDraft>(DEFAULT_DRAFT);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Import/export feedback
  const [statusMessage, setStatusMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  );

  const focusedHabit = useMemo(
    () => (focusHabitId === 'all' ? null : habits.find((h) => h.id === focusHabitId) ?? null),
    [habits, focusHabitId],
  );

  const effectiveFocus: string | 'all' = focusedHabit ? focusedHabit.id : 'all';
  const activePalette: PaletteId = focusedHabit ? focusedHabit.color : combinedPalette;

  const stats = useMemo(
    () => computeStats(habits, effectiveFocus, today),
    [habits, effectiveFocus, today],
  );

  const grid = useMemo(
    () => buildHeatmapGrid(habits, effectiveFocus, today),
    [habits, effectiveFocus, today],
  );

  const weekdayStats = useMemo(
    () => computeWeekdayStats(habits, effectiveFocus, today),
    [habits, effectiveFocus, today],
  );

  const monthlySummaries = useMemo(
    () => computeMonthlySummaries(habits, effectiveFocus, today, 6),
    [habits, effectiveFocus, today],
  );

  const weekdayInsights = useMemo(() => {
    const withData: WeekdayStat[] = weekdayStats.filter((w) => w.possibleSlots > 0);
    if (withData.length === 0) return null;
    const sorted = [...withData].sort((a, b) => b.rate - a.rate || a.weekday - b.weekday);
    return { best: sorted[0], weakest: sorted[sorted.length - 1] };
  }, [weekdayStats]);

  const backupJson = useMemo(
    () => exportBackupJson(habits, combinedPalette, effectiveFocus, today),
    [habits, combinedPalette, effectiveFocus, today],
  );

  const csvLog = useMemo(() => buildCsvLog(habits), [habits]);

  const selectedDayInfo = useMemo(() => {
    const totalDone = habits.filter((h) => getHabitLevel(h, selectedDate) > 0).length;
    const totalHabits = habits.length;
    return { totalDone, totalHabits };
  }, [habits, selectedDate]);

  const handleSelectCell = (dateStr: string) => {
    setSelectedDate(dateStr);
    if (focusedHabit) {
      setHabits((prev) =>
        prev.map((h) => (h.id === focusedHabit.id ? cycleCellLevel(h, dateStr) : h)),
      );
    }
  };

  const handleCycleHabitDay = (habitId: string, dateStr: string) => {
    setHabits((prev) =>
      prev.map((h) => (h.id === habitId ? cycleCellLevel(h, dateStr) : h)),
    );
  };

  const handleSetHabitDayLevel = (habitId: string, dateStr: string, level: IntensityLevel) => {
    setHabits((prev) =>
      prev.map((h) => (h.id === habitId ? setCellLevel(h, dateStr, level) : h)),
    );
  };

  const handleSelectPalette = (pid: PaletteId) => {
    if (focusedHabit) {
      setHabits((prev) =>
        prev.map((h) => (h.id === focusedHabit.id ? { ...h, color: pid } : h)),
      );
    } else {
      setCombinedPalette(pid);
    }
  };

  const openAddEditor = () => {
    setStatusMessage(null);
    setEditorError(null);
    setConfirmDeleteId(null);
    setEditingHabitId(null);
    const nextColor = PALETTE_ORDER[habits.length % PALETTE_ORDER.length];
    setDraft({
      name: '',
      color: nextColor,
      weeklyGoal: 5,
      mode: 'intensity',
    });
    setEditorMode('add');
  };

  const openEditEditor = (habit: HabitRecord) => {
    setStatusMessage(null);
    setEditorError(null);
    setConfirmDeleteId(null);
    setEditingHabitId(habit.id);
    setDraft({
      name: habit.name,
      color: habit.color,
      weeklyGoal: habit.weeklyGoal,
      mode: habit.mode,
    });
    setEditorMode('edit');
  };

  const closeEditor = () => {
    setEditorMode('closed');
    setEditingHabitId(null);
    setEditorError(null);
  };

  const handleSaveDraft = () => {
    if (editorMode === 'add') {
      const res = addHabit(habits, draft);
      if (!res.ok) {
        setEditorError(ui[res.error]);
        return;
      }
      setHabits(res.habits);
      setFocusHabitId(res.habit.id);
      closeEditor();
      setStatusMessage({ kind: 'ok', text: ui.statusHabitAdded });
      return;
    }

    if (editorMode === 'edit' && editingHabitId) {
      const res = updateHabit(habits, editingHabitId, draft);
      if (!res.ok) {
        setEditorError(ui[res.error]);
        return;
      }
      setHabits(res.habits);
      closeEditor();
      setStatusMessage({ kind: 'ok', text: ui.statusHabitUpdated });
    }
  };

  const handleDeleteHabit = (id: string) => {
    const next = deleteHabit(habits, id);
    setHabits(next);
    if (focusHabitId === id) {
      setFocusHabitId('all');
    }
    if (editingHabitId === id) {
      closeEditor();
    }
    setConfirmDeleteId(null);
    setStatusMessage({ kind: 'ok', text: ui.statusHabitDeleted });
  };

  const handleRestoreStarter = () => {
    setHabits(createStarterHabits(today, starterNames));
    setFocusHabitId('all');
    setCombinedPalette('emerald');
    setSelectedDate(today);
    closeEditor();
    setConfirmDeleteId(null);
    setStatusMessage({ kind: 'ok', text: ui.statusStarterRestored });
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (!parsed.ok) {
        setStatusMessage({ kind: 'error', text: ui[parsed.error] });
        return;
      }
      setHabits(parsed.habits);
      if (parsed.palette) setCombinedPalette(parsed.palette);
      setFocusHabitId(parsed.focusHabitId ?? 'all');
      closeEditor();
      setStatusMessage({
        kind: 'ok',
        text: replaceTokens(ui.statusImportSuccess, { count: parsed.habits.length }),
      });
    } catch {
      setStatusMessage({ kind: 'error', text: ui.errImportInvalidJson });
    }
  };

  const thisWeekCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const h of habits) {
      const st = computeStats([h], h.id, today);
      map[h.id] = st.thisWeekDays;
    }
    return map;
  }, [habits, today]);

  const levels: IntensityLevel[] = [0, 1, 2, 3, 4];

  return (
    <div className="stack" dir={dir}>
      {/* Privacy & Focus Bar */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.65rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span
            className="meta"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.28rem 0.65rem',
              borderRadius: '999px',
              border: '1px solid var(--border, rgba(125,125,125,0.28))',
            }}
          >
            <IconShieldLock size={15} aria-hidden />
            {ui.privacyBadge}
          </span>

          <div
            className="actions"
            style={{ flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center' }}
            role="group"
            aria-label={ui.paletteGroupAria}
          >
            <span className="meta">{ui.paletteLabel}</span>
            {PALETTE_ORDER.map((pid) => {
              const selected = activePalette === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  className={`btn ${selected ? 'primary' : ''}`}
                  aria-pressed={selected}
                  aria-label={ui[PALETTE_LABEL_KEYS[pid]]}
                  onClick={() => handleSelectPalette(pid)}
                  style={{ padding: '0.3rem 0.55rem', gap: '0.35rem' }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: '0.75rem',
                      height: '0.75rem',
                      borderRadius: '999px',
                      backgroundColor: PALETTES[pid].accent,
                      border: '1px solid rgba(255,255,255,0.6)',
                      display: 'inline-block',
                    }}
                  />
                  <span>{ui[PALETTE_LABEL_KEYS[pid]]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Habit Focus Switcher */}
        <div
          className="actions"
          style={{ flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}
          role="tablist"
          aria-label={ui.focusSwitcherAria}
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectiveFocus === 'all'}
            className={`btn ${effectiveFocus === 'all' ? 'primary' : ''}`}
            onClick={() => setFocusHabitId('all')}
          >
            <IconSparkles size={16} aria-hidden />
            {ui.focusAllHabits}
          </button>

          {habits.map((h) => {
            const active = effectiveFocus === h.id;
            return (
              <button
                key={h.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`btn ${active ? 'primary' : ''}`}
                onClick={() => setFocusHabitId(h.id)}
                style={{ gap: '0.4rem' }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '0.65rem',
                    height: '0.65rem',
                    borderRadius: '999px',
                    backgroundColor: PALETTES[h.color].accent,
                    display: 'inline-block',
                  }}
                />
                <span>{h.name}</span>
              </button>
            );
          })}

          <button
            type="button"
            className="btn"
            disabled={habits.length >= MAX_HABITS}
            onClick={openAddEditor}
          >
            <IconPlus size={16} aria-hidden />
            {ui.addHabitBtn}
          </button>
        </div>
      </section>

      {statusMessage && (
        <div
          className="panel"
          role={statusMessage.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          style={{
            borderColor:
              statusMessage.kind === 'error' ? 'var(--bad, #dc2626)' : PALETTES[activePalette].accent,
            padding: '0.7rem 0.9rem',
          }}
        >
          <div
            className="row"
            style={{ gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              {statusMessage.kind === 'error' ? (
                <IconAlertTriangle size={17} aria-hidden />
              ) : (
                <IconCircleCheck size={17} aria-hidden />
              )}
              <span>{statusMessage.text}</span>
            </span>
            <button
              type="button"
              className="btn"
              onClick={() => setStatusMessage(null)}
              style={{ padding: '0.2rem 0.5rem' }}
            >
              {ui.dismissBtn}
            </button>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="panel stat" style={{ margin: 0 }}>
          <span className="meta">{ui.kpiCurrentStreak}</span>
          <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.65rem' }}>
            {fmtInt(lang, stats.currentStreak)}
          </strong>
          <span className="meta">{ui.unitDays}</span>
        </div>

        <div className="panel stat" style={{ margin: 0 }}>
          <span className="meta">{ui.kpiLongestStreak}</span>
          <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.65rem' }}>
            {fmtInt(lang, stats.longestStreak)}
          </strong>
          <span className="meta">{ui.unitDays}</span>
        </div>

        <div className="panel stat" style={{ margin: 0 }}>
          <span className="meta">{ui.kpiLast30Rate}</span>
          <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.65rem' }}>
            {formatPercent(lang, stats.last30Rate)}
          </strong>
          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {replaceTokens(ui.last30DaysSub, { done: stats.last30ActiveDays })}
          </span>
        </div>

        <div className="panel stat" style={{ margin: 0 }}>
          <span className="meta">{ui.kpiTotalCheckIns}</span>
          <strong style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.65rem' }}>
            {fmtInt(lang, stats.totalCheckIns)}
          </strong>
          <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {replaceTokens(ui.thisWeekSub, {
              done: stats.thisWeekDays,
              goal: stats.thisWeekGoal,
            })}
          </span>
        </div>
      </div>

      {/* 52-Week Contribution Heatmap */}
      <section className="panel stack" style={{ gap: '0.85rem' }}>
        <div
          className="row"
          style={{
            flexWrap: 'wrap',
            gap: '0.65rem',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div className="stack" style={{ gap: '0.2rem' }}>
            <h2
              style={{
                margin: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                fontSize: '1.1rem',
              }}
            >
              <IconCalendar size={19} aria-hidden />
              {focusedHabit
                ? replaceTokens(ui.heatmapTitleSingle, { name: focusedHabit.name })
                : ui.heatmapTitleCombined}
            </h2>
            <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {focusedHabit
                ? focusedHabit.mode === 'binary'
                  ? ui.heatmapHintBinary
                  : ui.heatmapHintIntensity
                : ui.heatmapHintCombined}{' '}
              · {replaceTokens(ui.activeDaysSummary, { count: grid.activeDaysInRange })}
            </span>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              flexWrap: 'wrap',
            }}
          >
            {focusedHabit && (
              <div className="actions" style={{ gap: '0.25rem', marginInlineEnd: '0.5rem' }}>
                <button
                  type="button"
                  className={`btn ${focusedHabit.mode === 'intensity' ? 'primary' : ''}`}
                  aria-pressed={focusedHabit.mode === 'intensity'}
                  onClick={() =>
                    setHabits((prev) =>
                      prev.map((h) =>
                        h.id === focusedHabit.id ? { ...h, mode: 'intensity' } : h,
                      ),
                    )
                  }
                  style={{ padding: '0.25rem 0.55rem', fontSize: '0.82rem' }}
                >
                  {ui.modeIntensity}
                </button>
                <button
                  type="button"
                  className={`btn ${focusedHabit.mode === 'binary' ? 'primary' : ''}`}
                  aria-pressed={focusedHabit.mode === 'binary'}
                  onClick={() =>
                    setHabits((prev) =>
                      prev.map((h) => (h.id === focusedHabit.id ? { ...h, mode: 'binary' } : h)),
                    )
                  }
                  style={{ padding: '0.25rem 0.55rem', fontSize: '0.82rem' }}
                >
                  {ui.modeBinary}
                </button>
              </div>
            )}

            <span className="meta">{ui.legendLess}</span>
            {levels.map((lvl) => (
              <span
                key={lvl}
                aria-hidden="true"
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '2.5px',
                  backgroundColor: getPaletteColor(activePalette, lvl),
                  border: `1px solid ${lvl === 0 ? LEVEL_ZERO_STROKE : 'rgba(0,0,0,0.08)'}`,
                  display: 'inline-block',
                }}
              />
            ))}
            <span className="meta">{ui.legendMore}</span>
          </div>
        </div>

        <HeatmapSvg
          lang={lang}
          grid={grid}
          paletteId={activePalette}
          selectedDate={selectedDate}
          onSelectDate={handleSelectCell}
          ui={ui}
        />

        {/* Selected-Day Quick Toggle Bar */}
        <div
          className="stack"
          style={{
            gap: '0.6rem',
            padding: '0.75rem',
            borderRadius: '0.6rem',
            border: '1px solid var(--border, rgba(125,125,125,0.25))',
          }}
        >
          <div
            className="row"
            style={{
              flexWrap: 'wrap',
              gap: '0.5rem',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <strong>
                {fmtUtcDate(lang, selectedDate, {
                  weekday: 'short',
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </strong>
              <span className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                ({replaceTokens(ui.selectedDayProgress, {
                  done: selectedDayInfo.totalDone,
                  total: selectedDayInfo.totalHabits,
                })})
              </span>
            </div>
            {selectedDate !== today && (
              <button
                type="button"
                className="btn"
                onClick={() => setSelectedDate(today)}
                style={{ padding: '0.25rem 0.6rem', fontSize: '0.84rem' }}
              >
                {ui.jumpToToday}
              </button>
            )}
          </div>

          {habits.length === 0 ? (
            <p className="meta" style={{ margin: 0 }}>
              {ui.emptyHabitsHint}
            </p>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '0.5rem',
              }}
            >
              {habits.map((h) => {
                const lvl = getHabitLevel(h, selectedDate);
                return (
                  <div
                    key={h.id}
                    className="row"
                    style={{
                      gap: '0.5rem',
                      padding: '0.45rem 0.6rem',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--border, rgba(125,125,125,0.22))',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <button
                      type="button"
                      className="btn"
                      onClick={() => handleCycleHabitDay(h.id, selectedDate)}
                      style={{
                        padding: '0.25rem 0.5rem',
                        gap: '0.4rem',
                        fontSize: '0.86rem',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: '0.7rem',
                          height: '0.7rem',
                          borderRadius: '2px',
                          backgroundColor:
                            lvl > 0 ? getPaletteColor(h.color, lvl) : LEVEL_ZERO_FILL,
                          border: `1px solid ${lvl > 0 ? 'rgba(0,0,0,0.12)' : LEVEL_ZERO_STROKE}`,
                          display: 'inline-block',
                        }}
                      />
                      <span>{h.name}</span>
                    </button>

                    <div style={{ display: 'inline-flex', gap: '0.2rem', alignItems: 'center' }}>
                      {h.mode === 'binary' ? (
                        <button
                          type="button"
                          className={`btn ${lvl > 0 ? 'primary' : ''}`}
                          onClick={() =>
                            handleSetHabitDayLevel(h.id, selectedDate, lvl > 0 ? 0 : 4)
                          }
                          style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                        >
                          <IconCheck size={13} aria-hidden />
                          {lvl > 0 ? ui.stateDone : ui.stateMissed}
                        </button>
                      ) : (
                        levels.map((step) => (
                          <button
                            key={step}
                            type="button"
                            aria-label={replaceTokens(ui.setLevelAria, {
                              name: h.name,
                              level: step,
                            })}
                            aria-pressed={lvl === step}
                            onClick={() => handleSetHabitDayLevel(h.id, selectedDate, step)}
                            style={{
                              width: '1.35rem',
                              height: '1.35rem',
                              borderRadius: '0.3rem',
                              border:
                                lvl === step
                                  ? '2px solid currentColor'
                                  : `1px solid ${LEVEL_ZERO_STROKE}`,
                              backgroundColor:
                                step > 0 ? getPaletteColor(h.color, step) : LEVEL_ZERO_FILL,
                              cursor: 'pointer',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              color: step >= 3 ? '#ffffff' : 'inherit',
                              padding: 0,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {step}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Split Analytics & Habit Manager */}
      <div className="split">
        {/* Left: Day-of-Week Strength Chart */}
        <section className="panel stack">
          <div className="stack" style={{ gap: '0.2rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.weekdayHeading}</h2>
            <span className="meta">{ui.weekdaySub}</span>
          </div>

          <WeekdayBarChartSvg
            lang={lang}
            stats={weekdayStats}
            paletteId={activePalette}
            ui={ui}
          />

          {weekdayInsights && (
            <div
              className="pair"
              style={{
                gap: '0.65rem',
                paddingTop: '0.25rem',
              }}
            >
              <div
                style={{
                  padding: '0.55rem 0.7rem',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border, rgba(125,125,125,0.22))',
                }}
              >
                <div
                  className="meta"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                >
                  <IconStarFilled size={13} aria-hidden />
                  {ui.strongestDayLabel}
                </div>
                <div style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                  {fmtWeekdayShort(lang, weekdayInsights.best.weekday)} ·{' '}
                  {formatPercent(lang, weekdayInsights.best.rate)}
                </div>
              </div>

              <div
                style={{
                  padding: '0.55rem 0.7rem',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border, rgba(125,125,125,0.22))',
                }}
              >
                <div
                  className="meta"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                >
                  <IconInfoCircle size={13} aria-hidden />
                  {ui.weakestDayLabel}
                </div>
                <div style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                  {fmtWeekdayShort(lang, weekdayInsights.weakest.weekday)} ·{' '}
                  {formatPercent(lang, weekdayInsights.weakest.rate)}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right: Habit Manager & Editor */}
        <section className="panel stack">
          <div
            className="row"
            style={{
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: '1.08rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <IconAdjustments size={18} aria-hidden />
              {replaceTokens(ui.manageHabitsHeading, {
                count: habits.length,
                max: MAX_HABITS,
              })}
            </h2>
            <button
              type="button"
              className="btn primary"
              disabled={habits.length >= MAX_HABITS}
              onClick={openAddEditor}
              style={{ padding: '0.3rem 0.65rem' }}
            >
              <IconPlus size={15} aria-hidden />
              {ui.addHabitBtn}
            </button>
          </div>

          {editorMode !== 'closed' && (
            <div
              className="stack"
              style={{
                gap: '0.65rem',
                padding: '0.75rem',
                borderRadius: '0.6rem',
                border: `1.5px solid ${PALETTES[draft.color].accent}`,
              }}
            >
              <strong>
                {editorMode === 'add' ? ui.editorAddTitle : ui.editorEditTitle}
              </strong>

              {editorError && (
                <div
                  role="alert"
                  className="meta"
                  style={{ color: 'var(--bad, #dc2626)', fontWeight: 600 }}
                >
                  {editorError}
                </div>
              )}

              <label htmlFor={`${uid}-habit-name`}>
                <span>{ui.habitNameLabel}</span>
                <input
                  id={`${uid}-habit-name`}
                  type="text"
                  maxLength={MAX_HABIT_NAME_LEN}
                  placeholder={ui.habitNamePlaceholder}
                  value={draft.name}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                />
              </label>

              <div className="pair">
                <label htmlFor={`${uid}-habit-mode`}>
                  <span>{ui.habitModeLabel}</span>
                  <select
                    id={`${uid}-habit-mode`}
                    value={draft.mode}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        mode: e.target.value as CheckInMode,
                      }))
                    }
                  >
                    <option value="intensity">{ui.modeIntensity}</option>
                    <option value="binary">{ui.modeBinary}</option>
                  </select>
                </label>

                <label htmlFor={`${uid}-habit-color`}>
                  <span>{ui.habitColorLabel}</span>
                  <select
                    id={`${uid}-habit-color`}
                    value={draft.color}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        color: e.target.value as PaletteId,
                      }))
                    }
                  >
                    {PALETTE_ORDER.map((pid) => (
                      <option key={pid} value={pid}>
                        {ui[PALETTE_LABEL_KEYS[pid]]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <Range
                label={ui.weeklyGoalLabel}
                value={draft.weeklyGoal}
                min={MIN_WEEKLY_GOAL}
                max={MAX_WEEKLY_GOAL}
                step={1}
                unit={` ${ui.daysPerWeekSuffix}`}
                onChange={(val) => setDraft((prev) => ({ ...prev, weeklyGoal: val }))}
              />

              <div className="actions" style={{ gap: '0.45rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn primary" onClick={handleSaveDraft}>
                  <IconCheck size={15} aria-hidden />
                  {ui.saveHabitBtn}
                </button>
                <button type="button" className="btn" onClick={closeEditor}>
                  {ui.cancelBtn}
                </button>
              </div>
            </div>
          )}

          {habits.length === 0 ? (
            <div className="stack" style={{ gap: '0.5rem' }}>
              <p className="meta" style={{ margin: 0 }}>
                {ui.emptyHabitsHint}
              </p>
              <div className="actions">
                <button type="button" className="btn" onClick={handleRestoreStarter}>
                  <IconRefresh size={15} aria-hidden />
                  {ui.restoreStarterBtn}
                </button>
              </div>
            </div>
          ) : (
            <div className="stack" style={{ gap: '0.45rem' }}>
              {habits.map((h) => {
                const weekDone = thisWeekCounts[h.id] ?? 0;
                const confirming = confirmDeleteId === h.id;
                return (
                  <div
                    key={h.id}
                    className="row"
                    style={{
                      padding: '0.55rem 0.65rem',
                      borderRadius: '0.5rem',
                      border: '1px solid var(--border, rgba(125,125,125,0.22))',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                    }}
                  >
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        minWidth: 0,
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: '0.8rem',
                          height: '0.8rem',
                          borderRadius: '999px',
                          backgroundColor: PALETTES[h.color].accent,
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600 }}>{h.name}</div>
                        <div className="meta" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {replaceTokens(ui.habitGoalBadge, {
                            done: weekDone,
                            goal: h.weeklyGoal,
                          })}{' '}
                          · {h.mode === 'binary' ? ui.modeBinary : ui.modeIntensity}
                        </div>
                      </div>
                    </div>

                    <div className="actions" style={{ gap: '0.35rem' }}>
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            className="btn primary"
                            onClick={() => handleDeleteHabit(h.id)}
                            style={{
                              padding: '0.25rem 0.55rem',
                              backgroundColor: '#dc2626',
                              borderColor: '#dc2626',
                              color: '#ffffff',
                              fontSize: '0.82rem',
                            }}
                          >
                            {ui.confirmDeleteBtn}
                          </button>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => setConfirmDeleteId(null)}
                            style={{ padding: '0.25rem 0.55rem', fontSize: '0.82rem' }}
                          >
                            {ui.cancelBtn}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => openEditEditor(h)}
                            style={{ padding: '0.25rem 0.55rem', fontSize: '0.82rem' }}
                          >
                            {ui.editHabitBtn}
                          </button>
                          <button
                            type="button"
                            className="btn"
                            aria-label={replaceTokens(ui.deleteHabitAria, { name: h.name })}
                            onClick={() => setConfirmDeleteId(h.id)}
                            style={{ padding: '0.25rem 0.5rem' }}
                          >
                            <IconTrash size={15} aria-hidden />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Monthly Summary Breakdown */}
      <section className="panel stack">
        <div className="stack" style={{ gap: '0.2rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.monthlyHeading}</h2>
          <span className="meta">{ui.monthlySub}</span>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{ui.colMonth}</th>
                <th>{ui.colActiveDays}</th>
                <th>{ui.colCheckIns}</th>
                <th>{ui.colCompletion}</th>
                <th>{ui.colAvgIntensity}</th>
                <th>{ui.colConsistencyBar}</th>
              </tr>
            </thead>
            <tbody>
              {monthlySummaries.map((row) => (
                <tr key={row.monthKey}>
                  <td>{fmtMonthYear(lang, row.year, row.monthIndex)}</td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtInt(lang, row.activeDays)} / {fmtInt(lang, row.daysElapsed)}
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {fmtInt(lang, row.totalCheckIns)}
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                    {formatPercent(lang, row.completionRate)}
                  </td>
                  <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {row.totalCheckIns > 0 ? `${fmtDec(lang, row.avgIntensity)} / 4` : '—'}
                  </td>
                  <td style={{ minWidth: '120px' }}>
                    <div
                      aria-hidden="true"
                      style={{
                        width: '100%',
                        height: '8px',
                        borderRadius: '999px',
                        backgroundColor: LEVEL_ZERO_FILL,
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.round(Math.min(1, row.completionRate) * 100)}%`,
                          height: '100%',
                          borderRadius: '999px',
                          backgroundColor: PALETTES[activePalette].accent,
                        }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Local Backup & Export */}
      <section className="panel stack">
        <div className="stack" style={{ gap: '0.2rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.08rem' }}>{ui.backupHeading}</h2>
          <span className="meta">{ui.backupDesc}</span>
        </div>

        <div className="actions" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <Download
            common={common}
            text={backupJson}
            name={`habit-streak-backup-${today}.json`}
            type="application/json"
          />
          <Download
            common={common}
            text={csvLog}
            name={`habit-checkins-${today}.csv`}
            type="text/csv"
          />
          <Copy text={backupJson} common={common}>
            {ui.copyJsonBtn}
          </Copy>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            style={{ display: 'none' }}
            aria-label={ui.importJsonBtn}
          />
          <button
            type="button"
            className="btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <IconUpload size={16} aria-hidden />
            {ui.importJsonBtn}
          </button>

          <button type="button" className="btn" onClick={handleRestoreStarter}>
            <IconRefresh size={16} aria-hidden />
            {ui.restoreStarterBtn}
          </button>
        </div>
      </section>
    </div>
  );
}
