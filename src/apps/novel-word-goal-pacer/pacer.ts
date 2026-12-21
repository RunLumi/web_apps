export type PresetId = 'nanowrimo' | 'epic-fantasy' | 'novella' | 'thesis' | 'short-story';

export type StrategyId = 'steady' | 'ramp-up' | 'front-load' | 'weekend-boost';

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type SessionLog = {
  id: string;
  date: string; // YYYY-MM-DD
  words: number; // integer >= 0
  note: string;
};

export type PacerConfig = {
  projectTitle: string;
  targetWords: number;
  startingWords: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (inclusive)
  strategy: StrategyId;
  restDays: Weekday[];
  weekendMultiplier: number;
  asOfDate: string; // YYYY-MM-DD
};

export type PacerPreset = {
  id: PresetId;
  targetWords: number;
  days: number;
  defaultStrategy: StrategyId;
  defaultStartDate: string;
};

export type PacerErrorCode =
  | 'invalidTitle'
  | 'invalidTargetWords'
  | 'invalidStartingWords'
  | 'startingExceedsTarget'
  | 'invalidDate'
  | 'endBeforeStart'
  | 'projectTooLong'
  | 'allRestDays'
  | 'invalidWeekendMultiplier'
  | 'invalidWords'
  | 'invalidNote'
  | 'invalidJson'
  | 'invalidBackupFormat'
  | 'backupTooLarge'
  | 'tooManyLogs'
  | 'duplicateId';

export type Result<T> = { ok: true; data: T } | { ok: false; error: PacerErrorCode };

export type ScheduleDay = {
  dayNumber: number; // 1-based
  date: string; // YYYY-MM-DD
  weekday: Weekday;
  isRestDay: boolean;
  isWeekend: boolean;
  targetWords: number;
  cumulativeTarget: number;
  actualWords: number;
  hasLog: boolean;
  cumulativeActual: number | null; // null for future dates after asOfDate with no log
  dayDelta: number | null; // actual - target for elapsed/logged days
  cumulativeDelta: number | null; // cumulativeActual - cumulativeTarget
  meetsPar: boolean;
  isAsOf: boolean;
  isFuture: boolean;
};

export type ForecastPoint = {
  date: string;
  dayOffsetFromStart: number;
  words: number;
};

export type PacerStatus = 'ahead' | 'on-track' | 'behind' | 'complete' | 'not-started';

export type PacerSummary = {
  totalDays: number;
  writingDays: number;
  restDaysCount: number;
  remainingGoalWords: number; // targetWords - startingWords
  plannedAveragePerWritingDay: number;
  asOfDate: string;
  hasLogOnAsOf: boolean;
  parWordsAsOf: number;
  wordsWrittenAsOf: number; // sum of logs <= asOfDate
  totalCurrentAsOf: number; // startingWords + wordsWrittenAsOf
  totalLoggedAllDates: number;
  totalCurrentAllDates: number; // startingWords + totalLoggedAllDates
  completionFraction: number; // 0..1+ clamped for display helpers separately
  parFraction: number;
  deltaFromPar: number; // totalCurrentAsOf - parWordsAsOf
  status: PacerStatus;
  remainingWordsToGoal: number; // max(0, targetWords - totalCurrentAsOf)
  remainingWritingDays: number;
  dynamicDailyTarget: number; // ceil(remaining / remainingWritingDays), 0 if complete or no days left
  averagePerLoggedDay: number; // avg across unique logged days > 0 up to asOfDate
  rolling7DayAverage: number; // avg across the 7-day window ending at asOfDate (clamped to startDate)
  rolling7DayDays: number;
  projectedFinishDate: string | null; // null if velocity <= 0 or already complete (uses asOfDate if complete)
  projectedDaysDelta: number | null; // positive = days late, negative = days early, 0 = on deadline
  currentStreak: number;
  longestStreak: number;
  daysLoggedCount: number;
  daysBeatPar: number;
  bestDayWords: number;
  bestDayDate: string | null;
  schedule: ScheduleDay[];
  forecastLine: ForecastPoint[];
  logsAfterEndDate: number;
  logsBeforeStartDate: number;
};

export type BackupPayload = {
  version: 1;
  app: 'novel-word-goal-pacer';
  config: PacerConfig;
  logs: SessionLog[];
};

export type ScheduleCsvLabels = {
  day: string;
  date: string;
  restDay: string;
  planned: string;
  cumulativeTarget: string;
  actual: string;
  cumulativeActual: string;
  delta: string;
  notes: string;
  yes: string;
  no: string;
};

export type CheckInLabels = {
  heading: string;
  progress: string;
  wordsUnit: string;
  par: string;
  ahead: string;
  behind: string;
  onTrack: string;
  complete: string;
  streak: string;
  daysUnit: string;
  dailyTarget: string;
  rollingPace: string;
  projectedFinish: string;
  perDayUnit: string;
  noVelocity: string;
};

export const LIMITS = {
  minTargetWords: 100,
  maxTargetWords: 1_000_000,
  minStartingWords: 0,
  minProjectDays: 1,
  maxProjectDays: 730,
  minWeekendMultiplier: 1,
  maxWeekendMultiplier: 4,
  maxWordsPerEntry: 250_000,
  maxLogs: 1000,
  maxNoteLength: 200,
  maxTitleLength: 100,
  maxImportBytes: 512 * 1024,
} as const;

export const STRATEGIES: readonly StrategyId[] = [
  'steady',
  'ramp-up',
  'front-load',
  'weekend-boost',
] as const;

export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 0] as const;

export const PRESETS: readonly PacerPreset[] = [
  {
    id: 'nanowrimo',
    targetWords: 50_000,
    days: 30,
    defaultStrategy: 'steady',
    defaultStartDate: '2026-11-01',
  },
  {
    id: 'epic-fantasy',
    targetWords: 100_000,
    days: 90,
    defaultStrategy: 'ramp-up',
    defaultStartDate: '2026-11-01',
  },
  {
    id: 'novella',
    targetWords: 25_000,
    days: 45,
    defaultStrategy: 'weekend-boost',
    defaultStartDate: '2026-11-01',
  },
  {
    id: 'thesis',
    targetWords: 20_000,
    days: 60,
    defaultStrategy: 'front-load',
    defaultStartDate: '2026-11-01',
  },
  {
    id: 'short-story',
    targetWords: 5_000,
    days: 7,
    defaultStrategy: 'steady',
    defaultStartDate: '2026-11-01',
  },
] as const;

export const DEFAULT_CONFIG: PacerConfig = {
  projectTitle: '',
  targetWords: 50_000,
  startingWords: 0,
  startDate: '2026-11-01',
  endDate: '2026-11-30',
  strategy: 'steady',
  restDays: [],
  weekendMultiplier: 2,
  asOfDate: '2026-11-10',
};

/**
 * Sample NaNoWriMo 10-day log totaling 14,000 words:
 * Days 1–3 = 1,500 + 1,000 + 1,000 = 3,500
 * Days 4–10 (7-day rolling window) = 1,800 + 1,500 + 1,400 + 1,700 + 1,200 + 1,600 + 1,300 = 10,500 (1,500/day)
 * Notes intentionally empty so locale switching never leaks another language.
 */
export const SAMPLE_LOGS: readonly SessionLog[] = [
  { id: 'sample-01', date: '2026-11-01', words: 1500, note: '' },
  { id: 'sample-02', date: '2026-11-02', words: 1000, note: '' },
  { id: 'sample-03', date: '2026-11-03', words: 1000, note: '' },
  { id: 'sample-04', date: '2026-11-04', words: 1800, note: '' },
  { id: 'sample-05', date: '2026-11-05', words: 1500, note: '' },
  { id: 'sample-06', date: '2026-11-06', words: 1400, note: '' },
  { id: 'sample-07', date: '2026-11-07', words: 1700, note: '' },
  { id: 'sample-08', date: '2026-11-08', words: 1200, note: '' },
  { id: 'sample-09', date: '2026-11-09', words: 1600, note: '' },
  { id: 'sample-10', date: '2026-11-10', words: 1300, note: '' },
];

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function parseIsoDate(iso: string): Date | null {
  if (typeof iso !== 'string') return null;
  const match = ISO_DATE_RE.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function formatIsoDate(date: Date): string {
  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, days: number): string {
  const dt = parseIsoDate(iso);
  if (!dt) return iso;
  return formatIsoDate(new Date(dt.getTime() + Math.trunc(days) * MS_PER_DAY));
}

export function diffDays(startIso: string, endIso: string): number {
  const a = parseIsoDate(startIso);
  const b = parseIsoDate(endIso);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / MS_PER_DAY);
}

export function getWeekday(iso: string): Weekday {
  const dt = parseIsoDate(iso);
  if (!dt) return 0;
  return dt.getUTCDay() as Weekday;
}

export function listDates(startIso: string, endIso: string): string[] {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start || !end || end.getTime() < start.getTime()) return [];
  const total = Math.round((end.getTime() - start.getTime()) / MS_PER_DAY) + 1;
  const result: string[] = [];
  for (let i = 0; i < total; i++) {
    result.push(formatIsoDate(new Date(start.getTime() + i * MS_PER_DAY)));
  }
  return result;
}

export function getPreset(id: PresetId): PacerPreset {
  return PRESETS.find((preset) => preset.id === id) ?? PRESETS[0];
}

export function applyPreset(current: PacerConfig, presetId: PresetId): PacerConfig {
  const preset = getPreset(presetId);
  const startDate = parseIsoDate(current.startDate) ? current.startDate : preset.defaultStartDate;
  const endDate = addDays(startDate, preset.days - 1);
  const asOfDate =
    diffDays(startDate, current.asOfDate) >= 0 && diffDays(current.asOfDate, endDate) >= 0
      ? current.asOfDate
      : startDate;
  return {
    ...current,
    targetWords: preset.targetWords,
    startingWords: 0,
    startDate,
    endDate,
    strategy: preset.defaultStrategy,
    asOfDate,
  };
}

export function normalizeRestDays(days: readonly Weekday[]): Weekday[] {
  const unique = new Set<Weekday>();
  for (const day of days) {
    if (Number.isInteger(day) && day >= 0 && day <= 6) {
      unique.add(day as Weekday);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

export function validateConfig(config: PacerConfig): Result<PacerConfig> {
  if (typeof config.projectTitle !== 'string' || config.projectTitle.length > LIMITS.maxTitleLength) {
    return { ok: false, error: 'invalidTitle' };
  }
  if (
    !Number.isFinite(config.targetWords) ||
    !Number.isInteger(config.targetWords) ||
    config.targetWords < LIMITS.minTargetWords ||
    config.targetWords > LIMITS.maxTargetWords
  ) {
    return { ok: false, error: 'invalidTargetWords' };
  }
  if (
    !Number.isFinite(config.startingWords) ||
    !Number.isInteger(config.startingWords) ||
    config.startingWords < LIMITS.minStartingWords
  ) {
    return { ok: false, error: 'invalidStartingWords' };
  }
  if (config.startingWords >= config.targetWords) {
    return { ok: false, error: 'startingExceedsTarget' };
  }
  if (!parseIsoDate(config.startDate) || !parseIsoDate(config.endDate) || !parseIsoDate(config.asOfDate)) {
    return { ok: false, error: 'invalidDate' };
  }
  const spanDays = diffDays(config.startDate, config.endDate) + 1;
  if (spanDays < LIMITS.minProjectDays) {
    return { ok: false, error: 'endBeforeStart' };
  }
  if (spanDays > LIMITS.maxProjectDays) {
    return { ok: false, error: 'projectTooLong' };
  }
  if (
    !Number.isFinite(config.weekendMultiplier) ||
    config.weekendMultiplier < LIMITS.minWeekendMultiplier ||
    config.weekendMultiplier > LIMITS.maxWeekendMultiplier
  ) {
    return { ok: false, error: 'invalidWeekendMultiplier' };
  }
  if (!STRATEGIES.includes(config.strategy)) {
    return { ok: false, error: 'invalidBackupFormat' };
  }

  const restDays = normalizeRestDays(config.restDays);
  const restSet = new Set<Weekday>(restDays);
  const dates = listDates(config.startDate, config.endDate);
  const hasWritingDay = dates.some((date) => !restSet.has(getWeekday(date)));
  if (!hasWritingDay) {
    return { ok: false, error: 'allRestDays' };
  }

  return {
    ok: true,
    data: {
      projectTitle: config.projectTitle.trim(),
      targetWords: config.targetWords,
      startingWords: config.startingWords,
      startDate: config.startDate,
      endDate: config.endDate,
      strategy: config.strategy,
      restDays,
      weekendMultiplier: config.weekendMultiplier,
      asOfDate: config.asOfDate,
    },
  };
}

export function validateSessionInput(
  date: string,
  words: number,
  note: string,
): Result<{ date: string; words: number; note: string }> {
  if (!parseIsoDate(date)) {
    return { ok: false, error: 'invalidDate' };
  }
  if (
    !Number.isFinite(words) ||
    !Number.isInteger(words) ||
    words < 0 ||
    words > LIMITS.maxWordsPerEntry
  ) {
    return { ok: false, error: 'invalidWords' };
  }
  if (typeof note !== 'string' || note.length > LIMITS.maxNoteLength) {
    return { ok: false, error: 'invalidNote' };
  }
  return {
    ok: true,
    data: {
      date: date.trim(),
      words,
      note: note.trim(),
    },
  };
}

export function createLogId(existing: readonly SessionLog[], seed?: number): string {
  const used = new Set(existing.map((entry) => entry.id));
  let counter = seed ?? existing.length + 1;
  while (used.has(`log-${counter}`)) {
    counter += 1;
  }
  return `log-${counter}`;
}

export function upsertSessionLog(
  logs: readonly SessionLog[],
  entry: SessionLog,
): Result<SessionLog[]> {
  const checked = validateSessionInput(entry.date, entry.words, entry.note);
  if (!checked.ok) return checked;
  if (!entry.id || typeof entry.id !== 'string') {
    return { ok: false, error: 'invalidBackupFormat' };
  }
  const index = logs.findIndex((item) => item.id === entry.id);
  if (index === -1 && logs.length >= LIMITS.maxLogs) {
    return { ok: false, error: 'tooManyLogs' };
  }
  const clean: SessionLog = {
    id: entry.id,
    date: checked.data.date,
    words: checked.data.words,
    note: checked.data.note,
  };
  const next =
    index === -1
      ? [...logs, clean]
      : logs.map((item, i) => (i === index ? clean : item));
  return { ok: true, data: sortLogs(next) };
}

export function removeSessionLog(logs: readonly SessionLog[], id: string): SessionLog[] {
  return logs.filter((entry) => entry.id !== id);
}

export function sortLogs(logs: readonly SessionLog[]): SessionLog[] {
  return [...logs].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

/**
 * Allocates `totalWords` as exact integers across `weights` using largest-remainder (Hamilton) method.
 * Guarantees sum(allocations) === totalWords whenever totalWeight > 0.
 * Zero-weight days strictly receive 0 words.
 */
export function allocateWeightedWords(totalWords: number, weights: readonly number[]): number[] {
  const allocations = new Array<number>(weights.length).fill(0);
  const sumWeights = weights.reduce((acc, w) => acc + (w > 0 ? w : 0), 0);
  if (totalWords <= 0 || sumWeights <= 0) return allocations;

  const floors: number[] = [];
  const remainders: { index: number; rem: number }[] = [];
  let flooredSum = 0;

  for (let i = 0; i < weights.length; i++) {
    const w = weights[i] > 0 ? weights[i] : 0;
    if (w === 0) {
      floors.push(0);
      continue;
    }
    const exact = (totalWords * w) / sumWeights;
    const fl = Math.floor(exact);
    floors.push(fl);
    flooredSum += fl;
    remainders.push({ index: i, rem: exact - fl });
  }

  for (let i = 0; i < floors.length; i++) {
    allocations[i] = floors[i];
  }

  let leftover = totalWords - flooredSum;
  remainders.sort((a, b) => {
    if (Math.abs(b.rem - a.rem) > 1e-12) return b.rem - a.rem;
    return a.index - b.index;
  });

  for (let i = 0; i < leftover && i < remainders.length; i++) {
    allocations[remainders[i].index] += 1;
  }

  return allocations;
}

export function computeStreaks(
  logs: readonly SessionLog[],
  asOfDate: string,
): { currentStreak: number; longestStreak: number } {
  const dailyTotals = new Map<string, number>();
  for (const log of logs) {
    if (!parseIsoDate(log.date) || log.words <= 0) continue;
    if (diffDays(log.date, asOfDate) < 0) continue;
    dailyTotals.set(log.date, (dailyTotals.get(log.date) ?? 0) + log.words);
  }

  const activeDates = Array.from(dailyTotals.entries())
    .filter(([, total]) => total > 0)
    .map(([date]) => date)
    .sort();

  if (activeDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longest = 1;
  let run = 1;
  for (let i = 1; i < activeDates.length; i++) {
    if (diffDays(activeDates[i - 1], activeDates[i]) === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const activeSet = new Set(activeDates);
  let cursor = activeSet.has(asOfDate) ? asOfDate : addDays(asOfDate, -1);
  let current = 0;
  while (activeSet.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  return { currentStreak: current, longestStreak: longest };
}

export function calculatePace(
  rawConfig: PacerConfig,
  rawLogs: readonly SessionLog[],
): Result<PacerSummary> {
  const validated = validateConfig(rawConfig);
  if (!validated.ok) return validated;
  const config = validated.data;

  const dates = listDates(config.startDate, config.endDate);
  const restSet = new Set<Weekday>(config.restDays);
  const remainingGoalWords = config.targetWords - config.startingWords;

  const writingIndices: number[] = [];
  for (let i = 0; i < dates.length; i++) {
    if (!restSet.has(getWeekday(dates[i]))) {
      writingIndices.push(i);
    }
  }

  const weights = new Array<number>(dates.length).fill(0);
  const writingCount = writingIndices.length;

  for (let pos = 0; pos < writingCount; pos++) {
    const idx = writingIndices[pos];
    const weekday = getWeekday(dates[idx]);
    const isWeekend = weekday === 0 || weekday === 6;

    if (config.strategy === 'steady') {
      weights[idx] = 1;
    } else if (config.strategy === 'ramp-up') {
      weights[idx] = writingCount === 1 ? 1 : 0.5 + (pos / (writingCount - 1)) * 1.0;
    } else if (config.strategy === 'front-load') {
      weights[idx] = writingCount === 1 ? 1 : 1.5 - (pos / (writingCount - 1)) * 1.0;
    } else {
      weights[idx] = isWeekend ? config.weekendMultiplier : 1;
    }
  }

  const plannedAllocations = allocateWeightedWords(remainingGoalWords, weights);

  const dailyActualMap = new Map<string, number>();
  const dailyHasLogSet = new Set<string>();
  let totalLoggedAllDates = 0;
  let logsBeforeStartDate = 0;
  let logsAfterEndDate = 0;
  let wordsWrittenBeforeStart = 0;
  let wordsWrittenAsOf = 0;

  for (const log of rawLogs) {
    if (!parseIsoDate(log.date) || !Number.isFinite(log.words) || log.words < 0) continue;
    totalLoggedAllDates += log.words;
    dailyActualMap.set(log.date, (dailyActualMap.get(log.date) ?? 0) + log.words);
    dailyHasLogSet.add(log.date);

    if (diffDays(log.date, config.asOfDate) >= 0) {
      wordsWrittenAsOf += log.words;
    }
    if (diffDays(log.date, config.startDate) > 0) {
      logsBeforeStartDate += log.words;
      if (diffDays(log.date, config.asOfDate) >= 0) {
        wordsWrittenBeforeStart += log.words;
      }
    }
    if (diffDays(config.endDate, log.date) > 0) {
      logsAfterEndDate += log.words;
    }
  }

  const hasLogOnAsOf = dailyHasLogSet.has(config.asOfDate);

  let cumulativeTarget = config.startingWords;
  let runningActual = config.startingWords + wordsWrittenBeforeStart;
  let daysBeatPar = 0;
  let parWordsAsOf =
    diffDays(config.asOfDate, config.startDate) > 0 ? config.startingWords : config.targetWords;

  const schedule: ScheduleDay[] = [];
  for (let i = 0; i < dates.length; i++) {
    const date = dates[i];
    const weekday = getWeekday(date);
    const isRestDay = restSet.has(weekday);
    const isWeekend = weekday === 0 || weekday === 6;
    const targetWords = plannedAllocations[i];
    cumulativeTarget += targetWords;

    const actualWords = dailyActualMap.get(date) ?? 0;
    const hasLog = dailyHasLogSet.has(date);
    const isFuture = diffDays(config.asOfDate, date) > 0;
    const isAsOf = date === config.asOfDate;

    if (!isFuture || hasLog) {
      runningActual += actualWords;
    }

    if (date === config.asOfDate) {
      parWordsAsOf = cumulativeTarget;
    }

    const showActual = !isFuture || hasLog;
    const cumulativeActual = showActual ? runningActual : null;
    const dayDelta = showActual ? actualWords - targetWords : null;
    const cumulativeDelta = cumulativeActual !== null ? cumulativeActual - cumulativeTarget : null;
    const meetsPar = hasLog ? actualWords >= targetWords && (!isRestDay || actualWords > 0) : false;

    if (!isFuture && !isRestDay && hasLog && actualWords >= targetWords) {
      daysBeatPar += 1;
    }

    schedule.push({
      dayNumber: i + 1,
      date,
      weekday,
      isRestDay,
      isWeekend,
      targetWords,
      cumulativeTarget,
      actualWords,
      hasLog,
      cumulativeActual,
      dayDelta,
      cumulativeDelta,
      meetsPar,
      isAsOf,
      isFuture,
    });
  }

  const totalCurrentAsOf = config.startingWords + wordsWrittenAsOf;
  const totalCurrentAllDates = config.startingWords + totalLoggedAllDates;
  const deltaFromPar = totalCurrentAsOf - parWordsAsOf;
  const remainingWordsToGoal = Math.max(0, config.targetWords - totalCurrentAsOf);

  let remainingWritingDays = 0;
  for (const day of schedule) {
    if (day.isRestDay) continue;
    const diff = diffDays(config.asOfDate, day.date);
    if (diff > 0 || (diff === 0 && !hasLogOnAsOf)) {
      remainingWritingDays += 1;
    }
  }

  const dynamicDailyTarget =
    remainingWordsToGoal === 0
      ? 0
      : remainingWritingDays > 0
        ? Math.ceil(remainingWordsToGoal / remainingWritingDays)
        : remainingWordsToGoal;

  let daysLoggedCount = 0;
  let loggedWordsSumForAvg = 0;
  let bestDayWords = 0;
  let bestDayDate: string | null = null;

  const sortedDailyEntries = Array.from(dailyActualMap.entries()).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  for (const [date, words] of sortedDailyEntries) {
    if (diffDays(date, config.asOfDate) < 0) continue;
    if (words > 0) {
      daysLoggedCount += 1;
      loggedWordsSumForAvg += words;
      if (words > bestDayWords) {
        bestDayWords = words;
        bestDayDate = date;
      }
    }
  }

  const averagePerLoggedDay =
    daysLoggedCount > 0 ? loggedWordsSumForAvg / daysLoggedCount : 0;

  // 7-day rolling window ending at asOfDate, bounded by startDate when inside project
  const rawWindowStart = addDays(config.asOfDate, -6);
  const windowStart =
    diffDays(config.startDate, config.asOfDate) >= 0 && diffDays(config.startDate, rawWindowStart) < 0
      ? config.startDate
      : rawWindowStart;
  const rolling7DayDays =
    diffDays(config.startDate, config.asOfDate) >= 0
      ? Math.max(1, diffDays(windowStart, config.asOfDate) + 1)
      : 0;

  let rolling7DaySum = 0;
  if (rolling7DayDays > 0) {
    const windowDates = listDates(windowStart, config.asOfDate);
    for (const date of windowDates) {
      rolling7DaySum += dailyActualMap.get(date) ?? 0;
    }
  }
  const rolling7DayAverage = rolling7DayDays > 0 ? rolling7DaySum / rolling7DayDays : 0;

  // Projected finish date at 7-day rolling velocity (fallback to overall average if rolling = 0)
  const projectionVelocity = rolling7DayAverage > 0 ? rolling7DayAverage : averagePerLoggedDay;
  let projectedFinishDate: string | null = null;
  let projectedDaysDelta: number | null = null;

  if (remainingWordsToGoal === 0) {
    projectedFinishDate = config.asOfDate;
    projectedDaysDelta = diffDays(config.endDate, config.asOfDate);
  } else if (projectionVelocity > 0) {
    const daysNeeded = Math.ceil(remainingWordsToGoal / projectionVelocity);
    const maxProjection = 3650; // cap at 10 years to avoid runaway dates
    if (daysNeeded <= maxProjection) {
      projectedFinishDate = addDays(config.asOfDate, daysNeeded);
      projectedDaysDelta = diffDays(config.endDate, projectedFinishDate);
    }
  }

  const forecastLine: ForecastPoint[] = [];
  if (
    remainingWordsToGoal > 0 &&
    projectionVelocity > 0 &&
    projectedFinishDate !== null &&
    diffDays(config.startDate, config.asOfDate) >= 0
  ) {
    const endOffset = diffDays(config.startDate, projectedFinishDate);
    const asOfOffset = diffDays(config.startDate, config.asOfDate);
    forecastLine.push({
      date: config.asOfDate,
      dayOffsetFromStart: asOfOffset,
      words: totalCurrentAsOf,
    });
    forecastLine.push({
      date: projectedFinishDate,
      dayOffsetFromStart: endOffset,
      words: config.targetWords,
    });
  }

  const { currentStreak, longestStreak } = computeStreaks(rawLogs, config.asOfDate);

  let status: PacerStatus;
  if (remainingWordsToGoal === 0) {
    status = 'complete';
  } else if (diffDays(config.asOfDate, config.startDate) > 0 && wordsWrittenAsOf === 0) {
    status = 'not-started';
  } else if (deltaFromPar > 0) {
    status = 'ahead';
  } else if (deltaFromPar === 0) {
    status = 'on-track';
  } else {
    status = 'behind';
  }

  return {
    ok: true,
    data: {
      totalDays: dates.length,
      writingDays: writingCount,
      restDaysCount: dates.length - writingCount,
      remainingGoalWords,
      plannedAveragePerWritingDay: writingCount > 0 ? remainingGoalWords / writingCount : 0,
      asOfDate: config.asOfDate,
      hasLogOnAsOf,
      parWordsAsOf,
      wordsWrittenAsOf,
      totalCurrentAsOf,
      totalLoggedAllDates,
      totalCurrentAllDates,
      completionFraction: config.targetWords > 0 ? totalCurrentAsOf / config.targetWords : 0,
      parFraction: config.targetWords > 0 ? parWordsAsOf / config.targetWords : 0,
      deltaFromPar,
      status,
      remainingWordsToGoal,
      remainingWritingDays,
      dynamicDailyTarget,
      averagePerLoggedDay,
      rolling7DayAverage,
      rolling7DayDays,
      projectedFinishDate,
      projectedDaysDelta,
      currentStreak,
      longestStreak,
      daysLoggedCount,
      daysBeatPar,
      bestDayWords,
      bestDayDate,
      schedule,
      forecastLine,
      logsAfterEndDate,
      logsBeforeStartDate,
    },
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function buildScheduleCsv(
  summary: PacerSummary,
  logs: readonly SessionLog[],
  labels: ScheduleCsvLabels,
): string {
  const notesByDate = new Map<string, string[]>();
  for (const log of logs) {
    const trimmed = log.note.trim();
    if (!trimmed) continue;
    const arr = notesByDate.get(log.date) ?? [];
    arr.push(trimmed);
    notesByDate.set(log.date, arr);
  }

  const header = [
    labels.day,
    labels.date,
    labels.restDay,
    labels.planned,
    labels.cumulativeTarget,
    labels.actual,
    labels.cumulativeActual,
    labels.delta,
    labels.notes,
  ].map(escapeCsvCell);

  const lines = [header.join(',')];
  for (const day of summary.schedule) {
    const noteText = (notesByDate.get(day.date) ?? []).join(' | ');
    const row = [
      day.dayNumber,
      day.date,
      day.isRestDay ? labels.yes : labels.no,
      day.targetWords,
      day.cumulativeTarget,
      day.hasLog ? day.actualWords : '',
      day.cumulativeActual ?? '',
      day.cumulativeDelta ?? '',
      noteText,
    ].map(escapeCsvCell);
    lines.push(row.join(','));
  }

  return lines.join('\r\n');
}

export function exportBackupJson(config: PacerConfig, logs: readonly SessionLog[]): string {
  const payload: BackupPayload = {
    version: 1,
    app: 'novel-word-goal-pacer',
    config: {
      ...config,
      restDays: normalizeRestDays(config.restDays),
    },
    logs: sortLogs(logs),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(raw: string): Result<{ config: PacerConfig; logs: SessionLog[] }> {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return { ok: false, error: 'invalidJson' };
  }
  if (raw.length > LIMITS.maxImportBytes) {
    return { ok: false, error: 'backupTooLarge' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalidJson' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'invalidBackupFormat' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.version !== 1) {
    return { ok: false, error: 'invalidBackupFormat' };
  }
  if (obj.app !== undefined && obj.app !== 'novel-word-goal-pacer') {
    return { ok: false, error: 'invalidBackupFormat' };
  }

  const rawConfig = obj.config;
  if (typeof rawConfig !== 'object' || rawConfig === null || Array.isArray(rawConfig)) {
    return { ok: false, error: 'invalidBackupFormat' };
  }
  const c = rawConfig as Record<string, unknown>;

  if (!Array.isArray(c.restDays)) {
    return { ok: false, error: 'invalidBackupFormat' };
  }
  const restDays: Weekday[] = [];
  for (const d of c.restDays) {
    if (typeof d !== 'number' || !Number.isInteger(d) || d < 0 || d > 6) {
      return { ok: false, error: 'invalidBackupFormat' };
    }
    restDays.push(d as Weekday);
  }

  const configCandidate: PacerConfig = {
    projectTitle: typeof c.projectTitle === 'string' ? c.projectTitle : '',
    targetWords: typeof c.targetWords === 'number' ? c.targetWords : Number.NaN,
    startingWords: typeof c.startingWords === 'number' ? c.startingWords : 0,
    startDate: typeof c.startDate === 'string' ? c.startDate : '',
    endDate: typeof c.endDate === 'string' ? c.endDate : '',
    strategy: typeof c.strategy === 'string' ? (c.strategy as StrategyId) : ('steady' as StrategyId),
    restDays,
    weekendMultiplier: typeof c.weekendMultiplier === 'number' ? c.weekendMultiplier : 2,
    asOfDate: typeof c.asOfDate === 'string' ? c.asOfDate : '',
  };

  const checkedConfig = validateConfig(configCandidate);
  if (!checkedConfig.ok) return checkedConfig;

  const rawLogs = obj.logs;
  if (!Array.isArray(rawLogs)) {
    return { ok: false, error: 'invalidBackupFormat' };
  }
  if (rawLogs.length > LIMITS.maxLogs) {
    return { ok: false, error: 'tooManyLogs' };
  }

  const logs: SessionLog[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < rawLogs.length; i++) {
    const item = rawLogs[i];
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      return { ok: false, error: 'invalidBackupFormat' };
    }
    const entry = item as Record<string, unknown>;
    const date = typeof entry.date === 'string' ? entry.date : '';
    const words = typeof entry.words === 'number' ? entry.words : Number.NaN;
    const note = typeof entry.note === 'string' ? entry.note : '';
    const checked = validateSessionInput(date, words, note);
    if (!checked.ok) return checked;

    let id = typeof entry.id === 'string' && entry.id.trim() !== '' ? entry.id.trim() : '';
    if (id && seenIds.has(id)) {
      return { ok: false, error: 'duplicateId' };
    }
    if (!id) {
      id = createLogId(logs, i + 1);
    }
    seenIds.add(id);
    logs.push({
      id,
      date: checked.data.date,
      words: checked.data.words,
      note: checked.data.note,
    });
  }

  return {
    ok: true,
    data: {
      config: checkedConfig.data,
      logs: sortLogs(logs),
    },
  };
}

export function buildProgressBar(fraction: number, width = 10): string {
  const clamped = Math.max(0, Math.min(1, fraction));
  const filled = Math.round(clamped * width);
  return '▓'.repeat(filled) + '░'.repeat(width - filled);
}

export function buildCheckInSummary(
  projectTitle: string,
  config: PacerConfig,
  summary: PacerSummary,
  labels: CheckInLabels,
  formatInt: (value: number) => string,
  formatPct: (fraction: number) => string,
): string {
  const bar = buildProgressBar(summary.completionFraction, 10);
  const pct = formatPct(summary.completionFraction);
  const statusLine =
    summary.status === 'complete'
      ? labels.complete
      : summary.deltaFromPar > 0
        ? `${labels.ahead}: +${formatInt(summary.deltaFromPar)} ${labels.wordsUnit}`
        : summary.deltaFromPar < 0
          ? `${labels.behind}: -${formatInt(Math.abs(summary.deltaFromPar))} ${labels.wordsUnit}`
          : labels.onTrack;

  const lines = [
    `${projectTitle || labels.heading} (${summary.asOfDate})`,
    `${bar} ${formatInt(summary.totalCurrentAsOf)} / ${formatInt(config.targetWords)} ${labels.wordsUnit} (${pct})`,
    `${labels.par}: ${formatInt(summary.parWordsAsOf)} · ${statusLine}`,
    `${labels.streak}: ${formatInt(summary.currentStreak)} ${labels.daysUnit} · ${labels.dailyTarget}: ${formatInt(summary.dynamicDailyTarget)} ${labels.perDayUnit}`,
    `${labels.rollingPace}: ${formatInt(Math.round(summary.rolling7DayAverage))} ${labels.perDayUnit} · ${labels.projectedFinish}: ${summary.projectedFinishDate ?? labels.noVelocity}`,
  ];
  return lines.join('\n');
}
