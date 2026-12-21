/**
 * Pure domain logic for Habit Streak Calendar & Contribution Heatmap.
 * Zero React, DOM, storage, or network dependencies. All dates use strict UTC YYYY-MM-DD strings.
 */

export const MAX_HABITS = 12;
export const MIN_WEEKLY_GOAL = 1;
export const MAX_WEEKLY_GOAL = 7;
export const MAX_HABIT_NAME_LEN = 48;
export const HEATMAP_WEEKS = 52;
export const WEEKDAY_LOOKBACK_DAYS = 84; // 12 full weeks
export const MAX_BACKUP_BYTES = 2_000_000;
export const BACKUP_APP_ID = 'habit-streak-heatmap';
export const BACKUP_VERSION = 1;

export type IntensityLevel = 0 | 1 | 2 | 3 | 4;
export type CheckInMode = 'intensity' | 'binary';
export type PaletteId = 'emerald' | 'cobalt' | 'amber' | 'rose' | 'violet' | 'monochrome';

export type PaletteSpec = {
  id: PaletteId;
  /** Levels 1..4 light-to-dark hex fills */
  levels: readonly [string, string, string, string];
  /** Primary swatch / accent color */
  accent: string;
};

export const PALETTE_ORDER: readonly PaletteId[] = [
  'emerald',
  'cobalt',
  'amber',
  'rose',
  'violet',
  'monochrome',
];

export const PALETTES: Record<PaletteId, PaletteSpec> = {
  emerald: {
    id: 'emerald',
    levels: ['#bbf7d0', '#4ade80', '#16a34a', '#166534'],
    accent: '#16a34a',
  },
  cobalt: {
    id: 'cobalt',
    levels: ['#bfdbfe', '#60a5fa', '#2563eb', '#1e40af'],
    accent: '#2563eb',
  },
  amber: {
    id: 'amber',
    levels: ['#fde68a', '#fbbf24', '#d97706', '#92400e'],
    accent: '#d97706',
  },
  rose: {
    id: 'rose',
    levels: ['#fecdd3', '#fb7185', '#e11d48', '#9f1239'],
    accent: '#e11d48',
  },
  violet: {
    id: 'violet',
    levels: ['#ddd6fe', '#a78bfa', '#7c3aed', '#5b21b6'],
    accent: '#7c3aed',
  },
  monochrome: {
    id: 'monochrome',
    levels: ['#cbd5e1', '#94a3b8', '#475569', '#0f172a'],
    accent: '#475569',
  },
};

export const LEVEL_ZERO_FILL = 'rgba(148, 163, 184, 0.22)';
export const LEVEL_ZERO_STROKE = 'rgba(148, 163, 184, 0.30)';

export function isPaletteId(value: unknown): value is PaletteId {
  return typeof value === 'string' && PALETTE_ORDER.includes(value as PaletteId);
}

export function isCheckInMode(value: unknown): value is CheckInMode {
  return value === 'intensity' || value === 'binary';
}

export function isIntensityLevel(value: unknown): value is IntensityLevel {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 4
  );
}

export type HabitRecord = {
  id: string;
  name: string;
  color: PaletteId;
  weeklyGoal: number;
  mode: CheckInMode;
  checkIns: Record<string, IntensityLevel>;
};

export type StarterHabitNames = {
  walk: string;
  read: string;
  deepWork: string;
};

export const DEFAULT_STARTER_NAMES: StarterHabitNames = {
  walk: 'Morning Walk',
  read: 'Read 20 Pages',
  deepWork: 'Deep Work 90m',
};

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function toUtcDateString(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getUtcToday(now: Date = new Date()): string {
  return toUtcDateString(now);
}

export function isValidDateString(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function parseUtcDate(value: string): Date {
  if (!isValidDateString(value)) {
    throw new Error(`Invalid UTC date string: ${value}`);
  }
  const match = DATE_RE.exec(value)!;
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

export function addUtcDays(dateStr: string, deltaDays: number): string {
  const dt = parseUtcDate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + Math.trunc(deltaDays));
  return toUtcDateString(dt);
}

export function diffUtcDays(fromDate: string, toDate: string): number {
  const a = parseUtcDate(fromDate).getTime();
  const b = parseUtcDate(toDate).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** Returns 0 (Sunday) through 6 (Saturday) in UTC. */
export function getUtcWeekday(dateStr: string): number {
  return parseUtcDate(dateStr).getUTCDay();
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getPaletteColor(paletteId: PaletteId, level: IntensityLevel): string {
  if (level <= 0) return LEVEL_ZERO_FILL;
  const spec = PALETTES[paletteId];
  return spec.levels[level - 1];
}

/** Deterministic Mulberry32 PRNG */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates 3 realistic starter habits with rich deterministic 120-day check-in history
 * ending on `today` so streaks, heatmaps, weekday bars, and monthly tables look vivid on load.
 */
export function createStarterHabits(
  today: string,
  names: StarterHabitNames = DEFAULT_STARTER_NAMES,
): HabitRecord[] {
  const rng = createSeededRng(20261221);
  const days = 120;

  const walkCheckIns: Record<string, IntensityLevel> = {};
  const readCheckIns: Record<string, IntensityLevel> = {};
  const deepWorkCheckIns: Record<string, IntensityLevel> = {};

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const dateStr = addUtcDays(today, -offset);
    const weekday = getUtcWeekday(dateStr);
    const isWeekend = weekday === 0 || weekday === 6;

    // Morning Walk: high consistency (~84%), active 9-day streak ending today
    if (offset < 9) {
      walkCheckIns[dateStr] = (offset % 3 === 0 ? 4 : offset % 2 === 0 ? 3 : 2) as IntensityLevel;
    } else {
      const pWalk = isWeekend ? 0.72 : 0.86;
      const r = rng();
      if (r < pWalk) {
        const intensity = rng();
        walkCheckIns[dateStr] = intensity > 0.7 ? 4 : intensity > 0.4 ? 3 : intensity > 0.16 ? 2 : 1;
      }
    }

    // Read 20 Pages: binary habit (~72%), slightly stronger on evenings/weekends, active 4-day streak
    if (offset < 4) {
      readCheckIns[dateStr] = 4;
    } else {
      const pRead = isWeekend ? 0.82 : 0.68;
      if (rng() < pRead) {
        readCheckIns[dateStr] = 4;
      }
    }

    // Deep Work 90m: strong Mon-Fri habit (~88%), light on weekends (~25%)
    if (offset === 0) {
      deepWorkCheckIns[dateStr] = 3;
    } else {
      const pWork = isWeekend ? 0.24 : weekday === 5 ? 0.74 : 0.90;
      const r = rng();
      if (r < pWork) {
        const intensity = rng();
        deepWorkCheckIns[dateStr] = intensity > 0.62 ? 4 : intensity > 0.30 ? 3 : intensity > 0.10 ? 2 : 1;
      }
    }
  }

  return [
    {
      id: 'starter-walk',
      name: names.walk,
      color: 'emerald',
      weeklyGoal: 6,
      mode: 'intensity',
      checkIns: walkCheckIns,
    },
    {
      id: 'starter-read',
      name: names.read,
      color: 'cobalt',
      weeklyGoal: 5,
      mode: 'binary',
      checkIns: readCheckIns,
    },
    {
      id: 'starter-deep-work',
      name: names.deepWork,
      color: 'violet',
      weeklyGoal: 5,
      mode: 'intensity',
      checkIns: deepWorkCheckIns,
    },
  ];
}

export function getHabitLevel(habit: HabitRecord, dateStr: string): IntensityLevel {
  if (FORBIDDEN_KEYS.has(dateStr)) return 0;
  const val = Object.prototype.hasOwnProperty.call(habit.checkIns, dateStr)
    ? habit.checkIns[dateStr]
    : 0;
  return isIntensityLevel(val) ? val : 0;
}

export function setCellLevel(
  habit: HabitRecord,
  dateStr: string,
  level: IntensityLevel,
): HabitRecord {
  if (!isValidDateString(dateStr) || FORBIDDEN_KEYS.has(dateStr)) return habit;
  const nextCheckIns: Record<string, IntensityLevel> = { ...habit.checkIns };
  if (level <= 0) {
    delete nextCheckIns[dateStr];
  } else {
    nextCheckIns[dateStr] = level;
  }
  return { ...habit, checkIns: nextCheckIns };
}

export function cycleCellLevel(
  habit: HabitRecord,
  dateStr: string,
  modeOverride?: CheckInMode,
): HabitRecord {
  const mode = modeOverride ?? habit.mode;
  const current = getHabitLevel(habit, dateStr);
  let next: IntensityLevel;
  if (mode === 'binary') {
    next = current > 0 ? 0 : 4;
  } else {
    next = ((current + 1) % 5) as IntensityLevel;
  }
  return setCellLevel(habit, dateStr, next);
}

export function mapCombinedLevel(
  totalIntensity: number,
  habitCount: number,
): IntensityLevel {
  if (totalIntensity <= 0 || habitCount <= 0) return 0;
  const ratio = totalIntensity / (habitCount * 4);
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

export type StreakStats = {
  currentStreak: number;
  longestStreak: number;
  last30Rate: number; // fraction 0..1
  last30ActiveDays: number;
  totalCheckIns: number;
  activeDaysAllTime: number;
  thisWeekDays: number;
  thisWeekGoal: number;
};

function computeStreaksFromActiveDates(
  activeDatesSorted: readonly string[],
  today: string,
): { currentStreak: number; longestStreak: number } {
  const eligible: string[] = activeDatesSorted.filter((d) => d <= today);
  if (eligible.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const activeSet = new Set(eligible);

  // Longest streak scan across ascending unique valid UTC dates
  let longest = 1;
  let run = 1;
  for (let i = 1; i < eligible.length; i += 1) {
    const gap = diffUtcDays(eligible[i - 1], eligible[i]);
    if (gap === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else if (gap > 1) {
      run = 1;
    }
  }

  // Current streak: start from today if active, otherwise grace-check yesterday
  let cursor = activeSet.has(today) ? today : addUtcDays(today, -1);
  let current = 0;
  while (activeSet.has(cursor)) {
    current += 1;
    cursor = addUtcDays(cursor, -1);
  }

  return { currentStreak: current, longestStreak: longest };
}

export function getStartOfWeekSunday(dateStr: string): string {
  const weekday = getUtcWeekday(dateStr);
  return addUtcDays(dateStr, -weekday);
}

export function computeStats(
  habits: readonly HabitRecord[],
  focusHabitId: string | 'all',
  today: string,
): StreakStats {
  const targetHabits: HabitRecord[] =
    focusHabitId === 'all'
      ? [...habits]
      : habits.filter((h) => h.id === focusHabitId);

  if (targetHabits.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      last30Rate: 0,
      last30ActiveDays: 0,
      totalCheckIns: 0,
      activeDaysAllTime: 0,
      thisWeekDays: 0,
      thisWeekGoal: 0,
    };
  }

  const activeDateSet = new Set<string>();
  let totalCheckIns = 0;

  for (const habit of targetHabits) {
    for (const dateStr of Object.keys(habit.checkIns)) {
      if (!isValidDateString(dateStr) || dateStr > today) continue;
      const lvl = getHabitLevel(habit, dateStr);
      if (lvl > 0) {
        activeDateSet.add(dateStr);
        totalCheckIns += 1;
      }
    }
  }

  const sortedDates = Array.from(activeDateSet).sort();
  const { currentStreak, longestStreak } = computeStreaksFromActiveDates(sortedDates, today);

  // Last 30 days (inclusive of today)
  let last30ActiveDays = 0;
  let last30CompletedSlots = 0;
  for (let i = 0; i < 30; i += 1) {
    const d = addUtcDays(today, -i);
    if (activeDateSet.has(d)) last30ActiveDays += 1;
    for (const habit of targetHabits) {
      if (getHabitLevel(habit, d) > 0) last30CompletedSlots += 1;
    }
  }
  const possibleSlots30 = 30 * targetHabits.length;
  const last30Rate = possibleSlots30 > 0 ? last30CompletedSlots / possibleSlots30 : 0;

  // This week (Sunday..today)
  const weekStart = getStartOfWeekSunday(today);
  const weekDaysElapsed = Math.max(1, diffUtcDays(weekStart, today) + 1);
  let thisWeekDays = 0;
  let thisWeekHabitSlots = 0;
  for (let i = 0; i < weekDaysElapsed; i += 1) {
    const d = addUtcDays(weekStart, i);
    if (activeDateSet.has(d)) thisWeekDays += 1;
    for (const habit of targetHabits) {
      if (getHabitLevel(habit, d) > 0) thisWeekHabitSlots += 1;
    }
  }

  const goalValues: number[] = targetHabits.map((h) => h.weeklyGoal);
  const thisWeekGoal = goalValues.reduce((sum, g) => sum + g, 0);

  return {
    currentStreak,
    longestStreak,
    last30Rate,
    last30ActiveDays,
    totalCheckIns,
    activeDaysAllTime: activeDateSet.size,
    thisWeekDays: focusHabitId === 'all' ? thisWeekHabitSlots : thisWeekDays,
    thisWeekGoal,
  };
}

export type HeatmapCell = {
  date: string;
  weekday: number;
  weekIndex: number;
  level: IntensityLevel;
  doneCount: number;
  totalHabits: number;
  intensitySum: number;
  isFuture: boolean;
  isToday: boolean;
};

export type MonthLabel = {
  weekIndex: number;
  year: number;
  monthIndex: number; // 0..11
};

export type HeatmapGrid = {
  weeks: HeatmapCell[][];
  monthLabels: MonthLabel[];
  startDate: string;
  endDate: string;
  activeDaysInRange: number;
};

export function buildHeatmapGrid(
  habits: readonly HabitRecord[],
  focusHabitId: string | 'all',
  today: string,
  weekCount = HEATMAP_WEEKS,
): HeatmapGrid {
  const safeWeeks = Math.max(4, Math.min(60, Math.trunc(weekCount)));
  const currentWeekStart = getStartOfWeekSunday(today);
  const startDate = addUtcDays(currentWeekStart, -(safeWeeks - 1) * 7);
  const endDate = addUtcDays(currentWeekStart, 6);

  const targetHabits: HabitRecord[] =
    focusHabitId === 'all'
      ? [...habits]
      : habits.filter((h) => h.id === focusHabitId);

  const weeks: HeatmapCell[][] = [];
  const monthLabels: MonthLabel[] = [];
  let prevMonthKey = '';
  let activeDaysInRange = 0;

  for (let w = 0; w < safeWeeks; w += 1) {
    const col: HeatmapCell[] = [];
    const colStart = addUtcDays(startDate, w * 7);

    // Month label logic: detect month change on the first day of this column,
    // or if the 1st of a month falls within this column.
    let labelDate = '';
    for (let d = 0; d < 7; d += 1) {
      const candidate = addUtcDays(colStart, d);
      if (d === 0 && w === 0) {
        labelDate = candidate;
      } else if (candidate.endsWith('-01')) {
        labelDate = candidate;
        break;
      }
    }
    if (labelDate) {
      const mk = getMonthKey(labelDate);
      if (mk !== prevMonthKey) {
        const dt = parseUtcDate(labelDate);
        const lastLabel = monthLabels[monthLabels.length - 1];
        if (!lastLabel || w - lastLabel.weekIndex >= 2) {
          monthLabels.push({
            weekIndex: w,
            year: dt.getUTCFullYear(),
            monthIndex: dt.getUTCMonth(),
          });
        }
        prevMonthKey = mk;
      }
    }

    for (let day = 0; day < 7; day += 1) {
      const dateStr = addUtcDays(colStart, day);
      const isFuture = dateStr > today;
      let doneCount = 0;
      let intensitySum = 0;

      if (!isFuture) {
        for (const habit of targetHabits) {
          const lvl = getHabitLevel(habit, dateStr);
          if (lvl > 0) {
            doneCount += 1;
            intensitySum += lvl;
          }
        }
      }

      const level: IntensityLevel = isFuture
        ? 0
        : focusHabitId === 'all'
          ? mapCombinedLevel(intensitySum, targetHabits.length)
          : (intensitySum as IntensityLevel);

      if (!isFuture && doneCount > 0) {
        activeDaysInRange += 1;
      }

      col.push({
        date: dateStr,
        weekday: day,
        weekIndex: w,
        level,
        doneCount,
        totalHabits: targetHabits.length,
        intensitySum,
        isFuture,
        isToday: dateStr === today,
      });
    }
    weeks.push(col);
  }

  return {
    weeks,
    monthLabels,
    startDate,
    endDate,
    activeDaysInRange,
  };
}

export type WeekdayStat = {
  weekday: number; // 0=Sun..6=Sat
  rate: number; // 0..1
  completedSlots: number;
  possibleSlots: number;
};

export function computeWeekdayStats(
  habits: readonly HabitRecord[],
  focusHabitId: string | 'all',
  today: string,
  lookbackDays = WEEKDAY_LOOKBACK_DAYS,
): WeekdayStat[] {
  const targetHabits: HabitRecord[] =
    focusHabitId === 'all'
      ? [...habits]
      : habits.filter((h) => h.id === focusHabitId);

  const safeDays = Math.max(7, Math.min(365, Math.trunc(lookbackDays)));
  const completed: number[] = [0, 0, 0, 0, 0, 0, 0];
  const possible: number[] = [0, 0, 0, 0, 0, 0, 0];

  for (let i = 0; i < safeDays; i += 1) {
    const dateStr = addUtcDays(today, -i);
    const wd = getUtcWeekday(dateStr);
    possible[wd] += targetHabits.length;
    for (const habit of targetHabits) {
      if (getHabitLevel(habit, dateStr) > 0) {
        completed[wd] += 1;
      }
    }
  }

  return [0, 1, 2, 3, 4, 5, 6].map((wd) => ({
    weekday: wd,
    completedSlots: completed[wd],
    possibleSlots: possible[wd],
    rate: possible[wd] > 0 ? completed[wd] / possible[wd] : 0,
  }));
}

export type MonthlySummaryRow = {
  monthKey: string; // YYYY-MM
  year: number;
  monthIndex: number; // 0..11
  daysElapsed: number;
  activeDays: number;
  totalCheckIns: number;
  possibleSlots: number;
  completionRate: number; // 0..1
  avgIntensity: number; // 0..4
};

export function computeMonthlySummaries(
  habits: readonly HabitRecord[],
  focusHabitId: string | 'all',
  today: string,
  months = 6,
): MonthlySummaryRow[] {
  const targetHabits: HabitRecord[] =
    focusHabitId === 'all'
      ? [...habits]
      : habits.filter((h) => h.id === focusHabitId);

  const todayDate = parseUtcDate(today);
  const baseYear = todayDate.getUTCFullYear();
  const baseMonth = todayDate.getUTCMonth();
  const rows: MonthlySummaryRow[] = [];

  for (let mOffset = 0; mOffset < months; mOffset += 1) {
    const probe = new Date(Date.UTC(baseYear, baseMonth - mOffset, 1));
    const year = probe.getUTCFullYear();
    const monthIndex = probe.getUTCMonth();
    const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    const daysElapsed =
      mOffset === 0 ? Math.min(daysInMonth, todayDate.getUTCDate()) : daysInMonth;

    let activeDays = 0;
    let totalCheckIns = 0;
    let intensitySum = 0;

    for (let day = 1; day <= daysElapsed; day += 1) {
      const dateStr = `${monthKey}-${String(day).padStart(2, '0')}`;
      let anyDone = false;
      for (const habit of targetHabits) {
        const lvl = getHabitLevel(habit, dateStr);
        if (lvl > 0) {
          anyDone = true;
          totalCheckIns += 1;
          intensitySum += lvl;
        }
      }
      if (anyDone) activeDays += 1;
    }

    const possibleSlots = daysElapsed * targetHabits.length;
    rows.push({
      monthKey,
      year,
      monthIndex,
      daysElapsed,
      activeDays,
      totalCheckIns,
      possibleSlots,
      completionRate: possibleSlots > 0 ? totalCheckIns / possibleSlots : 0,
      avgIntensity: totalCheckIns > 0 ? intensitySum / totalCheckIns : 0,
    });
  }

  return rows;
}

export type HabitDraft = {
  name: string;
  color: PaletteId;
  weeklyGoal: number;
  mode: CheckInMode;
};

export type HabitCrudError =
  | 'errMaxHabits'
  | 'errNameEmpty'
  | 'errNameTooLong'
  | 'errGoalRange'
  | 'errNotFound';

function sanitizeHabitId(raw: string, existingIds: Set<string>): string {
  const base = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'habit';
  let candidate = base;
  let counter = 2;
  while (existingIds.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export function validateHabitDraft(draft: HabitDraft): HabitCrudError | null {
  const trimmed = draft.name.trim();
  if (!trimmed) return 'errNameEmpty';
  if (trimmed.length > MAX_HABIT_NAME_LEN) return 'errNameTooLong';
  if (
    !Number.isInteger(draft.weeklyGoal) ||
    draft.weeklyGoal < MIN_WEEKLY_GOAL ||
    draft.weeklyGoal > MAX_WEEKLY_GOAL
  ) {
    return 'errGoalRange';
  }
  return null;
}

export function addHabit(
  habits: readonly HabitRecord[],
  draft: HabitDraft,
): { ok: true; habits: HabitRecord[]; habit: HabitRecord } | { ok: false; error: HabitCrudError } {
  if (habits.length >= MAX_HABITS) {
    return { ok: false, error: 'errMaxHabits' };
  }
  const validationErr = validateHabitDraft(draft);
  if (validationErr) {
    return { ok: false, error: validationErr };
  }
  const existingIds = new Set(habits.map((h) => h.id));
  const habit: HabitRecord = {
    id: sanitizeHabitId(draft.name.trim(), existingIds),
    name: draft.name.trim(),
    color: isPaletteId(draft.color) ? draft.color : 'emerald',
    weeklyGoal: draft.weeklyGoal,
    mode: isCheckInMode(draft.mode) ? draft.mode : 'intensity',
    checkIns: {},
  };
  return { ok: true, habits: [...habits, habit], habit };
}

export function updateHabit(
  habits: readonly HabitRecord[],
  id: string,
  draft: HabitDraft,
): { ok: true; habits: HabitRecord[] } | { ok: false; error: HabitCrudError } {
  const idx = habits.findIndex((h) => h.id === id);
  if (idx < 0) return { ok: false, error: 'errNotFound' };
  const validationErr = validateHabitDraft(draft);
  if (validationErr) return { ok: false, error: validationErr };

  const next = [...habits];
  next[idx] = {
    ...next[idx],
    name: draft.name.trim(),
    color: isPaletteId(draft.color) ? draft.color : next[idx].color,
    weeklyGoal: draft.weeklyGoal,
    mode: isCheckInMode(draft.mode) ? draft.mode : next[idx].mode,
  };
  return { ok: true, habits: next };
}

export function deleteHabit(habits: readonly HabitRecord[], id: string): HabitRecord[] {
  const remaining: HabitRecord[] = habits.filter((h) => h.id !== id);
  return remaining;
}

export type BackupPayload = {
  app: string;
  version: number;
  exportedAt: string;
  palette: PaletteId;
  focusHabitId: string | 'all';
  habits: HabitRecord[];
};

export function exportBackupJson(
  habits: readonly HabitRecord[],
  palette: PaletteId,
  focusHabitId: string | 'all',
  exportedAt: string = getUtcToday(),
): string {
  const payload: BackupPayload = {
    app: BACKUP_APP_ID,
    version: BACKUP_VERSION,
    exportedAt,
    palette,
    focusHabitId,
    habits: habits.map((h) => ({
      id: h.id,
      name: h.name,
      color: h.color,
      weeklyGoal: h.weeklyGoal,
      mode: h.mode,
      checkIns: { ...h.checkIns },
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export type ImportError =
  | 'errImportTooLarge'
  | 'errImportInvalidJson'
  | 'errImportSchema'
  | 'errImportTooManyHabits'
  | 'errImportInvalidHabit'
  | 'errImportInvalidDate';

export type ImportResult =
  | {
      ok: true;
      habits: HabitRecord[];
      palette?: PaletteId;
      focusHabitId?: string | 'all';
    }
  | {
      ok: false;
      error: ImportError;
    };

export function parseBackupJson(raw: string): ImportResult {
  if (typeof raw !== 'string' || raw.length === 0) {
    return { ok: false, error: 'errImportInvalidJson' };
  }
  if (raw.length > MAX_BACKUP_BYTES) {
    return { ok: false, error: 'errImportTooLarge' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'errImportInvalidJson' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'errImportSchema' };
  }

  const record = parsed as Record<string, unknown>;
  if (!('habits' in record) || !Array.isArray(record.habits)) {
    return { ok: false, error: 'errImportSchema' };
  }
  if ('version' in record && record.version !== undefined && record.version !== BACKUP_VERSION) {
    return { ok: false, error: 'errImportSchema' };
  }
  if (record.habits.length > MAX_HABITS) {
    return { ok: false, error: 'errImportTooManyHabits' };
  }

  const usedIds = new Set<string>();
  const cleanHabits: HabitRecord[] = [];

  for (const item of record.habits) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      return { ok: false, error: 'errImportInvalidHabit' };
    }
    const h = item as Record<string, unknown>;
    const rawName = 'name' in h && typeof h.name === 'string' ? h.name.trim() : '';
    if (!rawName || rawName.length > MAX_HABIT_NAME_LEN) {
      return { ok: false, error: 'errImportInvalidHabit' };
    }
    const rawGoal = 'weeklyGoal' in h ? h.weeklyGoal : 5;
    if (
      typeof rawGoal !== 'number' ||
      !Number.isInteger(rawGoal) ||
      rawGoal < MIN_WEEKLY_GOAL ||
      rawGoal > MAX_WEEKLY_GOAL
    ) {
      return { ok: false, error: 'errImportInvalidHabit' };
    }
    const rawColor = 'color' in h && isPaletteId(h.color) ? h.color : 'emerald';
    const rawMode = 'mode' in h && isCheckInMode(h.mode) ? h.mode : 'intensity';
    const rawId = 'id' in h && typeof h.id === 'string' && h.id.trim() ? h.id.trim() : rawName;
    const safeId = sanitizeHabitId(rawId, usedIds);
    usedIds.add(safeId);

    const checkIns: Record<string, IntensityLevel> = {};
    if ('checkIns' in h && h.checkIns !== undefined) {
      if (typeof h.checkIns !== 'object' || h.checkIns === null || Array.isArray(h.checkIns)) {
        return { ok: false, error: 'errImportInvalidHabit' };
      }
      const rawMap = h.checkIns as Record<string, unknown>;
      for (const dateKey of Object.keys(rawMap)) {
        if (FORBIDDEN_KEYS.has(dateKey)) continue;
        if (!isValidDateString(dateKey)) {
          return { ok: false, error: 'errImportInvalidDate' };
        }
        const rawLevel = rawMap[dateKey];
        if (!isIntensityLevel(rawLevel)) {
          return { ok: false, error: 'errImportInvalidHabit' };
        }
        if (rawLevel > 0) {
          checkIns[dateKey] = rawLevel;
        }
      }
    }

    cleanHabits.push({
      id: safeId,
      name: rawName,
      color: rawColor,
      weeklyGoal: rawGoal,
      mode: rawMode,
      checkIns,
    });
  }

  const palette = 'palette' in record && isPaletteId(record.palette) ? record.palette : undefined;
  let focusHabitId: string | 'all' | undefined;
  if ('focusHabitId' in record && typeof record.focusHabitId === 'string') {
    if (record.focusHabitId === 'all' || cleanHabits.some((h) => h.id === record.focusHabitId)) {
      focusHabitId = record.focusHabitId;
    }
  }

  return { ok: true, habits: cleanHabits, palette, focusHabitId };
}

function escapeCsvCell(value: string): string {
  const neutralized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replaceAll('"', '""')}"`;
  }
  return neutralized;
}

export function buildCsvLog(habits: readonly HabitRecord[]): string {
  const header = 'date,habit_id,habit_name,level,weekly_goal,mode';
  const rows: { date: string; line: string }[] = [];

  for (const habit of habits) {
    for (const dateStr of Object.keys(habit.checkIns)) {
      if (!isValidDateString(dateStr)) continue;
      const lvl = getHabitLevel(habit, dateStr);
      if (lvl <= 0) continue;
      const line = [
        escapeCsvCell(dateStr),
        escapeCsvCell(habit.id),
        escapeCsvCell(habit.name),
        String(lvl),
        String(habit.weeklyGoal),
        escapeCsvCell(habit.mode),
      ].join(',');
      rows.push({ date: dateStr, line });
    }
  }

  rows.sort((a, b) => (a.date === b.date ? a.line.localeCompare(b.line) : b.date.localeCompare(a.date)));
  return [header, ...rows.map((r) => r.line)].join('\n');
}
