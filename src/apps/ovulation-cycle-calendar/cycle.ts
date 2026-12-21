export type CycleInput = {
  lastPeriodStart: string;
  cycleLength: number;
  periodDuration: number;
  lutealLength: number;
};

export type CycleErrorKey =
  | 'errInvalidStartDate'
  | 'errCycleLength'
  | 'errPeriodDuration'
  | 'errLutealLength'
  | 'errPeriodExceedsOvulation';

export type CyclePhaseId = 'menstrual' | 'follicular' | 'fertile' | 'ovulation' | 'pms' | 'luteal';

export type ProjectedCycle = {
  cycleNumber: number;
  cycleLength: number;
  periodStart: string;
  periodEnd: string;
  fertileStart: string;
  fertileEnd: string;
  ovulationDate: string;
  ovulationDay: number; // 1-indexed within cycle
  pmsStart: string | null;
  pmsEnd: string | null;
  nextPeriodStart: string;
};

export type CalendarDayInfo = {
  iso: string;
  dayOfMonth: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  phase: CyclePhaseId | null;
  phases: CyclePhaseId[]; // secondary tags e.g. ['menstrual', 'fertile'] when short cycle overlaps
  cycleNumber: number | null;
  cycleDay: number | null;
  cycleLength: number;
  isOvulationPeak: boolean;
  isPeriodStart: boolean;
};

export type CalendarMonthGrid = {
  year: number;
  month: number; // 0-indexed (0 = Jan, 11 = Dec)
  monthIso: string; // YYYY-MM
  weeks: CalendarDayInfo[][];
};

export type HistoryAnalysis = {
  sortedDates: string[];
  invalidEntries: string[];
  intervals: number[];
  validIntervals: number[];
  ignoredIntervals: number[];
  averageExact: number | null;
  averageRounded: number | null;
  minDays: number | null;
  maxDays: number | null;
  rangeDays: number | null;
  stdDev: number | null;
  regularity: 'regular' | 'variable' | null;
  latestDate: string | null;
  truncatedCount: number;
};

export type WheelArcSegment = {
  id: 'menstrual' | 'follicular' | 'fertile' | 'luteal' | 'pms';
  startDay: number; // 1-indexed inclusive
  endDay: number; // 1-indexed inclusive
  startAngleDeg: number; // 0 deg at 12 o'clock, clockwise
  endAngleDeg: number;
  path: string;
};

export type WheelGeometry = {
  size: number;
  cx: number;
  cy: number;
  radius: number;
  strokeWidth: number;
  segments: WheelArcSegment[];
  pmsArc: WheelArcSegment | null;
  ovulationDay: number;
  ovulationAngleDeg: number;
  ovulationX: number;
  ovulationY: number;
  markerDay: number | null;
  markerAngleDeg: number | null;
  markerX: number | null;
  markerY: number | null;
  markerPhase: CyclePhaseId | null;
  dayTicks: Array<{ day: number; x1: number; y1: number; x2: number; y2: number; major: boolean }>;
};

export type SummaryLabels = {
  header: string;
  cyclePrefix: string;
  period: string;
  fertile: string;
  ovulation: string;
  pms: string;
  nextPeriod: string;
  disclaimer: string;
  discreetNote?: string;
};

export type IcsLabels = {
  calendarName: string;
  discreetCalendarName: string;
  periodTitle: string;
  periodDesc: string;
  fertileTitle: string;
  fertileDesc: string;
  ovulationTitle: string;
  ovulationDesc: string;
  pmsTitle: string;
  pmsDesc: string;
  discreetPeriodTitle: string;
  discreetFertileTitle: string;
  discreetOvulationTitle: string;
  discreetPmsTitle: string;
  discreetDesc: string;
};

export const BOUNDS = {
  minCycleLength: 21,
  maxCycleLength: 45,
  minPeriodDuration: 2,
  maxPeriodDuration: 10,
  minLutealLength: 10,
  maxLutealLength: 16,
  minHistoryDates: 2,
  maxHistoryDates: 12,
  minHistoryInterval: 15,
  maxHistoryInterval: 90,
  regularMaxRange: 4,
  regularMaxStdDev: 2.0,
  fertileDaysBefore: 5,
  fertileDaysAfter: 1,
  pmsDaysBeforeNext: 5,
} as const;

export const DEFAULT_INPUT: CycleInput = {
  lastPeriodStart: '2026-12-01',
  cycleLength: 28,
  periodDuration: 5,
  lutealLength: 14,
};

export const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Strictly parses a YYYY-MM-DD calendar date into a UTC midnight epoch timestamp.
 * Rejects impossible calendar dates like 2026-02-30.
 */
export function parseIsoDateUtc(iso: string): number | null {
  const trimmed = iso.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const ts = Date.UTC(year, month - 1, day);
  const check = new Date(ts);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ts;
}

/** Formats a UTC epoch timestamp strictly as YYYY-MM-DD. */
export function formatIsoDateUtc(ts: number): string {
  const d = new Date(ts);
  const y = String(d.getUTCFullYear()).padStart(4, '0');
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Adds an exact integer number of calendar days in UTC (DST-proof). */
export function addDaysIso(iso: string, days: number): string {
  const base = parseIsoDateUtc(iso);
  if (base === null) throw new Error(`Invalid ISO date: ${iso}`);
  return formatIsoDateUtc(base + Math.trunc(days) * MS_PER_DAY);
}

/** Exact integer day difference (b - a) in UTC (DST-proof). */
export function diffDaysIso(aIso: string, bIso: string): number {
  const a = parseIsoDateUtc(aIso);
  const b = parseIsoDateUtc(bIso);
  if (a === null || b === null) throw new Error(`Invalid ISO date pair: ${aIso}, ${bIso}`);
  return Math.round((b - a) / MS_PER_DAY);
}

/** Returns local calendar YYYY-MM-DD from a JS Date object. */
export function localDateToIso(d: Date): string {
  const y = String(d.getFullYear()).padStart(4, '0');
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Returns year and 0-indexed month from YYYY-MM-DD. */
export function getYearMonth(iso: string): { year: number; month: number } {
  const ts = parseIsoDateUtc(iso);
  if (ts === null) return { year: 2026, month: 11 };
  const d = new Date(ts);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

/** Shifts a (year, month) tuple by deltaMonths cleanly. */
export function shiftYearMonth(
  year: number,
  month: number,
  deltaMonths: number,
): { year: number; month: number } {
  const total = year * 12 + month + deltaMonths;
  const nextYear = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12;
  return { year: nextYear, month: nextMonth };
}

/** Validates cycle inputs and returns typed error keys. */
export function validateCycleInput(input: CycleInput): CycleErrorKey[] {
  const errors: CycleErrorKey[] = [];
  if (parseIsoDateUtc(input.lastPeriodStart) === null) {
    errors.push('errInvalidStartDate');
  }
  if (
    !Number.isInteger(input.cycleLength) ||
    input.cycleLength < BOUNDS.minCycleLength ||
    input.cycleLength > BOUNDS.maxCycleLength
  ) {
    errors.push('errCycleLength');
  }
  if (
    !Number.isInteger(input.periodDuration) ||
    input.periodDuration < BOUNDS.minPeriodDuration ||
    input.periodDuration > BOUNDS.maxPeriodDuration
  ) {
    errors.push('errPeriodDuration');
  }
  if (
    !Number.isInteger(input.lutealLength) ||
    input.lutealLength < BOUNDS.minLutealLength ||
    input.lutealLength > BOUNDS.maxLutealLength
  ) {
    errors.push('errLutealLength');
  }
  if (errors.length === 0) {
    const ovulationDay = input.cycleLength - input.lutealLength + 1;
    if (input.periodDuration >= ovulationDay) {
      errors.push('errPeriodExceedsOvulation');
    }
  }
  return errors;
}

/** Projects `cycleCount` consecutive cycles starting from `input.lastPeriodStart`. */
export function projectCycles(input: CycleInput, cycleCount = 6): ProjectedCycle[] {
  const count = Math.max(1, Math.min(24, Math.trunc(cycleCount)));
  const cycles: ProjectedCycle[] = [];
  const baseTs = parseIsoDateUtc(input.lastPeriodStart);
  if (baseTs === null) return cycles;

  const ovulationOffset = input.cycleLength - input.lutealLength;

  for (let i = 0; i < count; i++) {
    const startTs = baseTs + i * input.cycleLength * MS_PER_DAY;
    const nextTs = startTs + input.cycleLength * MS_PER_DAY;
    const periodEndTs = startTs + (input.periodDuration - 1) * MS_PER_DAY;
    const ovulationTs = nextTs - input.lutealLength * MS_PER_DAY;
    const fertileStartTs = Math.max(
      startTs,
      ovulationTs - BOUNDS.fertileDaysBefore * MS_PER_DAY,
    );
    const fertileEndTs = Math.min(
      nextTs - MS_PER_DAY,
      ovulationTs + BOUNDS.fertileDaysAfter * MS_PER_DAY,
    );
    const rawPmsStartTs = nextTs - BOUNDS.pmsDaysBeforeNext * MS_PER_DAY;
    const minPmsStartTs = ovulationTs + 2 * MS_PER_DAY;
    const pmsStartTs = Math.max(rawPmsStartTs, minPmsStartTs);
    const pmsEndTs = nextTs - MS_PER_DAY;
    const hasPms = pmsStartTs <= pmsEndTs;

    cycles.push({
      cycleNumber: i + 1,
      cycleLength: input.cycleLength,
      periodStart: formatIsoDateUtc(startTs),
      periodEnd: formatIsoDateUtc(periodEndTs),
      fertileStart: formatIsoDateUtc(fertileStartTs),
      fertileEnd: formatIsoDateUtc(fertileEndTs),
      ovulationDate: formatIsoDateUtc(ovulationTs),
      ovulationDay: ovulationOffset + 1,
      pmsStart: hasPms ? formatIsoDateUtc(pmsStartTs) : null,
      pmsEnd: hasPms ? formatIsoDateUtc(pmsEndTs) : null,
      nextPeriodStart: formatIsoDateUtc(nextTs),
    });
  }

  return cycles;
}

/**
 * Classifies a single ISO date against the projected cycle parameters.
 * Uses pure modular UTC arithmetic so browsing forward or backward works cleanly
 * for cycles >= 1 (and shows null for dates before lastPeriodStart).
 */
export function classifyDate(
  iso: string,
  input: CycleInput,
  maxCycles = 12,
): {
  phase: CyclePhaseId | null;
  phases: CyclePhaseId[];
  cycleNumber: number | null;
  cycleDay: number | null;
  isOvulationPeak: boolean;
  isPeriodStart: boolean;
} {
  const startTs = parseIsoDateUtc(input.lastPeriodStart);
  const targetTs = parseIsoDateUtc(iso);
  if (startTs === null || targetTs === null) {
    return {
      phase: null,
      phases: [],
      cycleNumber: null,
      cycleDay: null,
      isOvulationPeak: false,
      isPeriodStart: false,
    };
  }

  const diff = Math.round((targetTs - startTs) / MS_PER_DAY);
  if (diff < 0 || diff >= input.cycleLength * maxCycles) {
    return {
      phase: null,
      phases: [],
      cycleNumber: null,
      cycleDay: null,
      isOvulationPeak: false,
      isPeriodStart: false,
    };
  }

  const cycleNumber = Math.floor(diff / input.cycleLength) + 1;
  const cycleDay = (diff % input.cycleLength) + 1; // 1-indexed
  const ovulationDay = input.cycleLength - input.lutealLength + 1;
  const fertileStartDay = Math.max(1, ovulationDay - BOUNDS.fertileDaysBefore);
  const fertileEndDay = Math.min(input.cycleLength, ovulationDay + BOUNDS.fertileDaysAfter);
  const pmsStartDay = Math.max(
    ovulationDay + 2,
    input.cycleLength - BOUNDS.pmsDaysBeforeNext + 1,
  );

  const isPeriod = cycleDay <= input.periodDuration;
  const isOvulationPeak = cycleDay === ovulationDay;
  const isFertile = cycleDay >= fertileStartDay && cycleDay <= fertileEndDay;
  const isPms = pmsStartDay <= input.cycleLength && cycleDay >= pmsStartDay;

  const phases: CyclePhaseId[] = [];
  if (isPeriod) phases.push('menstrual');
  if (isOvulationPeak) phases.push('ovulation');
  if (isFertile && !isOvulationPeak) phases.push('fertile');
  if (isPms) phases.push('pms');

  let phase: CyclePhaseId;
  if (isOvulationPeak) {
    phase = 'ovulation';
  } else if (isPeriod) {
    phase = 'menstrual';
  } else if (isFertile) {
    phase = 'fertile';
  } else if (isPms) {
    phase = 'pms';
  } else if (cycleDay < ovulationDay) {
    phase = 'follicular';
  } else {
    phase = 'luteal';
  }

  if (phases.length === 0) phases.push(phase);

  return {
    phase,
    phases,
    cycleNumber,
    cycleDay,
    isOvulationPeak,
    isPeriodStart: cycleDay === 1,
  };
}

/** Builds a Sunday-first 6-row (or exact 4–6 row) calendar grid for a UTC month. */
export function buildCalendarMonth(
  year: number,
  month: number,
  input: CycleInput,
  todayIso: string | null = null,
  weekStartsOnMonday = false,
): CalendarMonthGrid {
  const firstTs = Date.UTC(year, month, 1);
  const firstDate = new Date(firstTs);
  const rawDow = firstDate.getUTCDay(); // 0 = Sun
  const leadingBlanks = weekStartsOnMonday ? (rawDow + 6) % 7 : rawDow;

  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const totalCells = Math.ceil((leadingBlanks + daysInMonth) / 7) * 7;
  const startGridTs = firstTs - leadingBlanks * MS_PER_DAY;

  const weeks: CalendarDayInfo[][] = [];
  for (let i = 0; i < totalCells; i += 7) {
    const row: CalendarDayInfo[] = [];
    for (let j = 0; j < 7; j++) {
      const cellTs = startGridTs + (i + j) * MS_PER_DAY;
      const cellDate = new Date(cellTs);
      const iso = formatIsoDateUtc(cellTs);
      const inCurrentMonth = cellDate.getUTCMonth() === month && cellDate.getUTCFullYear() === year;
      const cls = classifyDate(iso, input);
      row.push({
        iso,
        dayOfMonth: cellDate.getUTCDate(),
        inCurrentMonth,
        isToday: todayIso !== null && iso === todayIso,
        phase: cls.phase,
        phases: cls.phases,
        cycleNumber: cls.cycleNumber,
        cycleDay: cls.cycleDay,
        cycleLength: input.cycleLength,
        isOvulationPeak: cls.isOvulationPeak,
        isPeriodStart: cls.isPeriodStart,
      });
    }
    weeks.push(row);
  }

  return {
    year,
    month,
    monthIso: `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}`,
    weeks,
  };
}

/** Builds `count` consecutive calendar months starting from `(startYear, startMonth)`. */
export function buildMultiMonthCalendar(
  startYear: number,
  startMonth: number,
  count: number,
  input: CycleInput,
  todayIso: string | null = null,
): CalendarMonthGrid[] {
  const safeCount = Math.max(1, Math.min(6, Math.trunc(count)));
  const grids: CalendarMonthGrid[] = [];
  for (let i = 0; i < safeCount; i++) {
    const ym = shiftYearMonth(startYear, startMonth, i);
    grids.push(buildCalendarMonth(ym.year, ym.month, input, todayIso));
  }
  return grids;
}

/** Parses whitespace/comma/semicolon-separated date tokens into unique sorted dates & invalid list. */
export function parseHistoryDatesText(raw: string): {
  validDates: string[];
  invalidEntries: string[];
  truncatedCount: number;
} {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  const uniqueValid = new Set<string>();
  const invalidEntries: string[] = [];

  for (const token of tokens) {
    if (parseIsoDateUtc(token) !== null) {
      uniqueValid.add(token);
    } else {
      invalidEntries.push(token);
    }
  }

  const allSorted = [...uniqueValid].sort((a, b) => a.localeCompare(b));
  const truncatedCount = Math.max(0, allSorted.length - BOUNDS.maxHistoryDates);
  const validDates = truncatedCount > 0 ? allSorted.slice(truncatedCount) : allSorted;

  return { validDates, invalidEntries, truncatedCount };
}

/**
 * Analyzes 2–12 past cycle start dates to compute average length, min–max range,
 * population standard deviation, and regularity status (Regular vs Variable).
 */
export function analyzeCycleHistory(datesInput: string[] | string): HistoryAnalysis {
  const parsed =
    typeof datesInput === 'string'
      ? parseHistoryDatesText(datesInput)
      : parseHistoryDatesText(datesInput.join('\n'));

  const sortedDates = parsed.validDates;
  const intervals: number[] = [];
  const validIntervals: number[] = [];
  const ignoredIntervals: number[] = [];

  for (let i = 1; i < sortedDates.length; i++) {
    const gap = diffDaysIso(sortedDates[i - 1], sortedDates[i]);
    intervals.push(gap);
    if (gap >= BOUNDS.minHistoryInterval && gap <= BOUNDS.maxHistoryInterval) {
      validIntervals.push(gap);
    } else {
      ignoredIntervals.push(gap);
    }
  }

  const latestDate = sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : null;

  if (validIntervals.length === 0) {
    return {
      sortedDates,
      invalidEntries: parsed.invalidEntries,
      intervals,
      validIntervals,
      ignoredIntervals,
      averageExact: null,
      averageRounded: null,
      minDays: null,
      maxDays: null,
      rangeDays: null,
      stdDev: null,
      regularity: null,
      latestDate,
      truncatedCount: parsed.truncatedCount,
    };
  }

  const xs: number[] = validIntervals;
  const sum = xs.reduce((acc, v) => acc + v, 0);
  const mean = sum / xs.length;
  const minDays = Math.min(...xs);
  const maxDays = Math.max(...xs);
  const rangeDays = maxDays - minDays;
  const variance = xs.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / xs.length;
  const stdDev = Math.sqrt(variance);
  const averageRounded = Math.min(
    BOUNDS.maxCycleLength,
    Math.max(BOUNDS.minCycleLength, Math.round(mean)),
  );
  const regularity: 'regular' | 'variable' =
    rangeDays <= BOUNDS.regularMaxRange && stdDev <= BOUNDS.regularMaxStdDev
      ? 'regular'
      : 'variable';

  return {
    sortedDates,
    invalidEntries: parsed.invalidEntries,
    intervals,
    validIntervals,
    ignoredIntervals,
    averageExact: Number(mean.toFixed(1)),
    averageRounded,
    minDays,
    maxDays,
    rangeDays,
    stdDev: Number(stdDev.toFixed(2)),
    regularity,
    latestDate,
    truncatedCount: parsed.truncatedCount,
  };
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngleDeg: number,
  endAngleDeg: number,
): string {
  const clampedSweep = Math.min(359.9, Math.max(0, endAngleDeg - startAngleDeg));
  const start = polarToCartesian(cx, cy, r, startAngleDeg);
  const end = polarToCartesian(cx, cy, r, startAngleDeg + clampedSweep);
  const largeArc = clampedSweep > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/**
 * Computes pure SVG arc geometry for the circular Cycle Phase Wheel.
 * Day 1 starts at 12 o'clock and progresses clockwise.
 */
export function buildWheelGeometry(
  input: CycleInput,
  markerDayInput: number | null = 1,
  size = 280,
): WheelGeometry {
  const cx = size / 2;
  const cy = size / 2;
  const strokeWidth = 26;
  const radius = size / 2 - strokeWidth - 18;
  const n = input.cycleLength;
  const ovulationDay = n - input.lutealLength + 1;
  const fertileStart = Math.max(input.periodDuration + 1, ovulationDay - BOUNDS.fertileDaysBefore);
  const fertileEnd = Math.min(n, ovulationDay + BOUNDS.fertileDaysAfter);
  const pmsStart = Math.max(ovulationDay + 2, n - BOUNDS.pmsDaysBeforeNext + 1);

  const dayToStartAngle = (day: number) => ((day - 1) / n) * 360;
  const dayToEndAngle = (day: number) => (day / n) * 360;
  const dayToMidAngle = (day: number) => ((day - 0.5) / n) * 360;

  const makeSegment = (
    id: WheelArcSegment['id'],
    startDay: number,
    endDay: number,
    r = radius,
  ): WheelArcSegment | null => {
    if (endDay < startDay) return null;
    const sAngle = dayToStartAngle(startDay);
    const eAngle = dayToEndAngle(endDay);
    return {
      id,
      startDay,
      endDay,
      startAngleDeg: sAngle,
      endAngleDeg: eAngle,
      path: describeArc(cx, cy, r, sAngle, eAngle),
    };
  };

  const segments: WheelArcSegment[] = [];
  const menstrual = makeSegment('menstrual', 1, Math.min(n, input.periodDuration));
  if (menstrual) segments.push(menstrual);

  const follicular = makeSegment('follicular', input.periodDuration + 1, fertileStart - 1);
  if (follicular) segments.push(follicular);

  const fertile = makeSegment('fertile', fertileStart, fertileEnd);
  if (fertile) segments.push(fertile);

  const luteal = makeSegment('luteal', fertileEnd + 1, n);
  if (luteal) segments.push(luteal);

  const pmsArc =
    pmsStart <= n ? makeSegment('pms', pmsStart, n, radius - strokeWidth * 0.68) : null;

  const ovulationAngleDeg = dayToMidAngle(ovulationDay);
  const ovPt = polarToCartesian(cx, cy, radius, ovulationAngleDeg);

  let markerDay: number | null = null;
  let markerAngleDeg: number | null = null;
  let markerX: number | null = null;
  let markerY: number | null = null;
  let markerPhase: CyclePhaseId | null = null;

  if (markerDayInput !== null && Number.isFinite(markerDayInput)) {
    const clamped = Math.max(1, Math.min(n, Math.round(markerDayInput)));
    markerDay = clamped;
    markerAngleDeg = dayToMidAngle(clamped);
    const mPt = polarToCartesian(cx, cy, radius + strokeWidth * 0.56, markerAngleDeg);
    markerX = mPt.x;
    markerY = mPt.y;
    const targetIso = addDaysIso(input.lastPeriodStart, clamped - 1);
    markerPhase = classifyDate(targetIso, input).phase;
  }

  const dayTicks: WheelGeometry['dayTicks'] = [];
  for (let d = 1; d <= n; d++) {
    const major = d === 1 || d === ovulationDay || d === input.periodDuration + 1 || d % 7 === 0;
    const ang = dayToStartAngle(d);
    const outer = polarToCartesian(cx, cy, radius + strokeWidth / 2 + 2, ang);
    const inner = polarToCartesian(cx, cy, radius + strokeWidth / 2 + (major ? 8 : 5), ang);
    dayTicks.push({ day: d, x1: outer.x, y1: outer.y, x2: inner.x, y2: inner.y, major });
  }

  return {
    size,
    cx,
    cy,
    radius,
    strokeWidth,
    segments,
    pmsArc,
    ovulationDay,
    ovulationAngleDeg,
    ovulationX: ovPt.x,
    ovulationY: ovPt.y,
    markerDay,
    markerAngleDeg,
    markerX,
    markerY,
    markerPhase,
    dayTicks,
  };
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function utf8ByteLength(ch: string): number {
  const code = ch.codePointAt(0) ?? 0;
  if (code <= 0x7f) return 1;
  if (code <= 0x7ff) return 2;
  if (code <= 0xffff) return 3;
  return 4;
}

function foldIcsLine(line: string): string {
  const maxBytes = 74;
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const ch of line) {
    const chBytes = utf8ByteLength(ch);
    if (currentBytes + chBytes > maxBytes && current.length > 0) {
      parts.push(current);
      current = ' ' + ch;
      currentBytes = 1 + chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) parts.push(current);
  return parts.join('\r\n');
}

function isoToCompact(iso: string): string {
  return iso.replaceAll('-', '');
}

/**
 * Generates an RFC 5545 .ics calendar file for projected cycles with CRLF endings,
 * exclusive all-day DTEND dates, deterministic UIDs, and optional discreet mode.
 */
export function buildIcsCalendar(
  cycles: ProjectedCycle[],
  labels: IcsLabels,
  options: { discreet?: boolean; dtStampIso?: string } = {},
): string {
  const discreet = Boolean(options.discreet);
  const stampBase = options.dtStampIso ?? (cycles[0]?.periodStart ?? DEFAULT_INPUT.lastPeriodStart);
  const dtStamp = `${isoToCompact(stampBase)}T000000Z`;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Lumi Web Apps//Ovulation Cycle Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    foldIcsLine(`X-WR-CALNAME:${escapeIcsText(discreet ? labels.discreetCalendarName : labels.calendarName)}`),
  ];

  const pushAllDayEvent = (
    uidSuffix: string,
    startIso: string,
    endInclusiveIso: string,
    summary: string,
    description: string,
  ) => {
    const endExclusiveIso = addDaysIso(endInclusiveIso, 1);
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${uidSuffix}@ovulation-cycle-calendar.local`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${isoToCompact(startIso)}`);
    lines.push(`DTEND;VALUE=DATE:${isoToCompact(endExclusiveIso)}`);
    lines.push('TRANSP:TRANSPARENT');
    lines.push(foldIcsLine(`SUMMARY:${escapeIcsText(summary)}`));
    lines.push(foldIcsLine(`DESCRIPTION:${escapeIcsText(description)}`));
    lines.push('END:VEVENT');
  };

  for (const c of cycles) {
    const tag = `c${c.cycleNumber}-${isoToCompact(c.periodStart)}`;
    pushAllDayEvent(
      `${tag}-period`,
      c.periodStart,
      c.periodEnd,
      discreet ? labels.discreetPeriodTitle : `${labels.periodTitle} (#${c.cycleNumber})`,
      discreet ? labels.discreetDesc : labels.periodDesc,
    );
    pushAllDayEvent(
      `${tag}-fertile`,
      c.fertileStart,
      c.fertileEnd,
      discreet ? labels.discreetFertileTitle : `${labels.fertileTitle} (#${c.cycleNumber})`,
      discreet ? labels.discreetDesc : labels.fertileDesc,
    );
    pushAllDayEvent(
      `${tag}-ovulation`,
      c.ovulationDate,
      c.ovulationDate,
      discreet ? labels.discreetOvulationTitle : `${labels.ovulationTitle} (#${c.cycleNumber})`,
      discreet ? labels.discreetDesc : labels.ovulationDesc,
    );
    if (c.pmsStart && c.pmsEnd) {
      pushAllDayEvent(
        `${tag}-pms`,
        c.pmsStart,
        c.pmsEnd,
        discreet ? labels.discreetPmsTitle : `${labels.pmsTitle} (#${c.cycleNumber})`,
        discreet ? labels.discreetDesc : labels.pmsDesc,
      );
    }
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

/** Builds a clean plain-text copyable schedule summary with optional discreet wording. */
export function buildTextSummary(
  cycles: ProjectedCycle[],
  labels: SummaryLabels,
  discreet = false,
): string {
  const rows: string[] = [labels.header];
  if (discreet && labels.discreetNote) {
    rows.push(labels.discreetNote);
  }
  rows.push('');

  for (const c of cycles) {
    rows.push(`${labels.cyclePrefix} ${c.cycleNumber}`);
    rows.push(`  ${labels.period}: ${c.periodStart} -> ${c.periodEnd}`);
    rows.push(`  ${labels.fertile}: ${c.fertileStart} -> ${c.fertileEnd}`);
    rows.push(`  ${labels.ovulation}: ${c.ovulationDate}`);
    if (c.pmsStart && c.pmsEnd) {
      rows.push(`  ${labels.pms}: ${c.pmsStart} -> ${c.pmsEnd}`);
    }
    rows.push(`  ${labels.nextPeriod}: ${c.nextPeriodStart}`);
    rows.push('');
  }

  rows.push(labels.disclaimer);
  return rows.join('\n').trim();
}
