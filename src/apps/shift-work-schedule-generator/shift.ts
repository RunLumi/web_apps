export type ShiftCode = 'D' | 'E' | 'N' | 'O';
export type WorkShiftCode = 'D' | 'E' | 'N';

export type PatternId =
  | 'panama-223'
  | 'four-on-four-off'
  | 'dupont-28'
  | 'continental-222'
  | 'fire-24-48'
  | 'pitman-nights'
  | 'alternating-52-43'
  | 'custom';

export interface ShiftTime {
  start: string; // HH:MM
  end: string; // HH:MM
}

export type ShiftTimesMap = Record<WorkShiftCode, ShiftTime>;

export interface RotationPattern {
  id: PatternId;
  sequence: ShiftCode[];
  defaultTimes: ShiftTimesMap;
  recommendedCrews: number;
  maxRecommendedCrews: number;
}

export interface CrewScheduleConfig {
  id: string;
  label: string;
  offset: number; // 0 .. cycleLength - 1
}

export interface ScheduleDay {
  isoDate: string; // YYYY-MM-DD
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  dayOfWeek: number; // 0=Sun..6=Sat (UTC)
  isWeekend: boolean;
  dayIndex: number; // 0-based index from startDate
  crewShifts: Record<string, ShiftCode>;
  crewCycleDays: Record<string, number>; // 1-based cycle day
  activeCrews: number;
  dayCount: number;
  eveningCount: number;
  nightCount: number;
  missingShifts: WorkShiftCode[];
  isCovered: boolean;
}

export interface CrewStats {
  crewId: string;
  label: string;
  offset: number;
  totalDays: number;
  workDays: number;
  offDays: number;
  dayShifts: number;
  eveningShifts: number;
  nightShifts: number;
  totalHours: number;
  avgHoursPerWeek: number;
  overtimeHours: number;
  weekendShifts: number;
  longestWorkStretch: number;
  longestRestBlock: number;
  dayFraction: number;
  eveningFraction: number;
  nightFraction: number;
  offFraction: number;
}

export interface CoverageSummary {
  requiredShifts: WorkShiftCode[];
  totalDays: number;
  coveredDays: number;
  gapDays: number;
  coverageFraction: number;
  firstGapDate: string | null;
}

export interface GeneratedSchedule {
  patternId: PatternId;
  sequence: ShiftCode[];
  cycleLength: number;
  startDate: string;
  endDate: string;
  months: number;
  shiftTimes: ShiftTimesMap;
  shiftDurations: Record<WorkShiftCode, number>;
  crews: CrewScheduleConfig[];
  days: ScheduleDay[];
  crewStats: CrewStats[];
  coverage: CoverageSummary;
}

export interface MonthCalendarCell {
  isoDate: string | null;
  day: number | null;
  scheduleDay: ScheduleDay | null;
}

export interface MonthCalendarGrid {
  year: number;
  month: number; // 1..12
  weeks: MonthCalendarCell[][];
}

export interface ShiftLabelSet {
  day: string;
  evening: string;
  night: string;
  off: string;
}

export const MIN_YEAR = 1970;
export const MAX_YEAR = 2100;
export const MIN_MONTHS = 1;
export const MAX_MONTHS = 12;
export const MIN_CREWS = 1;
export const MAX_CREWS = 4;
export const MAX_CUSTOM_CYCLE = 56;
export const DEFAULT_OVERTIME_THRESHOLD = 40;
export const DEFAULT_START_DATE = '2026-01-01';
export const DEFAULT_CUSTOM_PATTERN = 'DD-EE-OO';

export const CREW_IDS: readonly string[] = ['A', 'B', 'C', 'D'];
export const WORK_SHIFT_CODES: readonly WorkShiftCode[] = ['D', 'E', 'N'];
export const ALL_SHIFT_CODES: readonly ShiftCode[] = ['D', 'E', 'N', 'O'];

const TWELVE_HOUR_TIMES: ShiftTimesMap = {
  D: { start: '07:00', end: '19:00' },
  E: { start: '15:00', end: '23:00' },
  N: { start: '19:00', end: '07:00' },
};

const EIGHT_HOUR_TIMES: ShiftTimesMap = {
  D: { start: '06:00', end: '14:00' },
  E: { start: '14:00', end: '22:00' },
  N: { start: '22:00', end: '06:00' },
};

const FIRE_24_TIMES: ShiftTimesMap = {
  D: { start: '07:00', end: '19:00' },
  E: { start: '15:00', end: '23:00' },
  N: { start: '07:00', end: '07:00' }, // 24h duty
};

const TEN_HOUR_TIMES: ShiftTimesMap = {
  D: { start: '07:00', end: '17:00' },
  E: { start: '13:00', end: '23:00' },
  N: { start: '21:00', end: '07:00' },
};

function expandPattern(raw: string): ShiftCode[] {
  return raw
    .toUpperCase()
    .split('')
    .filter((ch): ch is ShiftCode => ch === 'D' || ch === 'E' || ch === 'N' || ch === 'O');
}

export const ROTATION_PATTERNS: readonly RotationPattern[] = [
  {
    id: 'panama-223',
    // 14-day cycle: 2 on, 2 off, 3 on, 2 off, 2 on, 3 off (7 work / 7 off = 42h/wk at 12h)
    sequence: expandPattern('DD-OO-DDD-OO-DD-OOO'),
    defaultTimes: TWELVE_HOUR_TIMES,
    recommendedCrews: 2,
    maxRecommendedCrews: 4,
  },
  {
    id: 'four-on-four-off',
    // 8-day cycle: 4 on, 4 off (42h/wk at 12h)
    sequence: expandPattern('DDDD-OOOO'),
    defaultTimes: TWELVE_HOUR_TIMES,
    recommendedCrews: 2,
    maxRecommendedCrews: 4,
  },
  {
    id: 'dupont-28',
    // 28-day DuPont classic: 4N 3O 3D 1O 3N 3O 4D 7O (7D + 7N + 14O = 42h/wk at 12h; 4 crews = 24/7)
    sequence: expandPattern('NNNN-OOO-DDD-O-NNN-OOO-DDDD-OOOOOOO'),
    defaultTimes: TWELVE_HOUR_TIMES,
    recommendedCrews: 4,
    maxRecommendedCrews: 4,
  },
  {
    id: 'continental-222',
    // 8-day Continental 2-2-2: 2D 2E 2N 2O (42h/wk at 8h; 4 crews = 24/7)
    sequence: expandPattern('DD-EE-NN-OO'),
    defaultTimes: EIGHT_HOUR_TIMES,
    recommendedCrews: 4,
    maxRecommendedCrews: 4,
  },
  {
    id: 'fire-24-48',
    // 3-day Fire/EMS 24h on / 48h off (56h/wk avg; 3 crews = 24/7)
    sequence: expandPattern('N-OO'),
    defaultTimes: FIRE_24_TIMES,
    recommendedCrews: 3,
    maxRecommendedCrews: 4,
  },
  {
    id: 'pitman-nights',
    // 14-day Pitman fixed nights: 2N 2O 3N 2O 2N 3O (42h/wk at 12h)
    sequence: expandPattern('NN-OO-NNN-OO-NN-OOO'),
    defaultTimes: TWELVE_HOUR_TIMES,
    recommendedCrews: 2,
    maxRecommendedCrews: 4,
  },
  {
    id: 'alternating-52-43',
    // 14-day 5-2 / 4-3 alternating: 5D 2O 4D 3O (45h/wk at 10h)
    sequence: expandPattern('DDDDD-OO-DDDD-OOO'),
    defaultTimes: TEN_HOUR_TIMES,
    recommendedCrews: 2,
    maxRecommendedCrews: 4,
  },
  {
    id: 'custom',
    sequence: expandPattern(DEFAULT_CUSTOM_PATTERN),
    defaultTimes: EIGHT_HOUR_TIMES,
    recommendedCrews: 2,
    maxRecommendedCrews: 4,
  },
];

export function getPattern(id: PatternId): RotationPattern {
  const found = ROTATION_PATTERNS.find((p) => p.id === id);
  return found ?? ROTATION_PATTERNS[0];
}

export function cloneShiftTimes(times: ShiftTimesMap): ShiftTimesMap {
  return {
    D: { start: times.D.start, end: times.D.end },
    E: { start: times.E.start, end: times.E.end },
    N: { start: times.N.start, end: times.N.end },
  };
}

export function parseCustomPattern(raw: string): ShiftCode[] {
  const tokens = expandPattern(raw);
  if (tokens.length > MAX_CUSTOM_CYCLE) {
    return tokens.slice(0, MAX_CUSTOM_CYCLE);
  }
  return tokens;
}

export function validateCustomPattern(raw: string): {
  valid: boolean;
  tokens: ShiftCode[];
  error: 'empty' | 'tooLong' | 'invalidChars' | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, tokens: [], error: 'empty' };
  }
  // Allow D/E/N/O plus separators like dash, space, slash, comma
  if (/[^DENOdeno\s\-/,]/.test(trimmed)) {
    return { valid: false, tokens: [], error: 'invalidChars' };
  }
  const tokens = expandPattern(trimmed);
  if (tokens.length === 0) {
    return { valid: false, tokens: [], error: 'empty' };
  }
  if (tokens.length > MAX_CUSTOM_CYCLE) {
    return { valid: false, tokens: [], error: 'tooLong' };
  }
  return { valid: true, tokens, error: null };
}

export function formatPatternCode(sequence: readonly ShiftCode[]): string {
  if (sequence.length === 0) return '';
  const groups: string[] = [];
  let current = sequence[0];
  let count = 1;
  for (let i = 1; i < sequence.length; i++) {
    if (sequence[i] === current) {
      count++;
    } else {
      groups.push(current.repeat(count));
      current = sequence[i];
      count = 1;
    }
  }
  groups.push(current.repeat(count));
  return groups.join('-');
}

export function computeAutoOffsets(cycleLength: number, crewCount: number): number[] {
  const safeCycle = Math.max(1, Math.floor(cycleLength));
  const safeCrews = Math.min(MAX_CREWS, Math.max(MIN_CREWS, Math.floor(crewCount)));
  return Array.from({ length: safeCrews }, (_, idx) => Math.floor((idx * safeCycle) / safeCrews));
}

export function normalizeOffset(offset: number, cycleLength: number): number {
  const safeCycle = Math.max(1, Math.floor(cycleLength));
  const raw = Math.trunc(Number.isFinite(offset) ? offset : 0);
  return ((raw % safeCycle) + safeCycle) % safeCycle;
}

export function parseTimeToMinutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isValidTime(value: string): boolean {
  return parseTimeToMinutes(value) !== null;
}

/**
 * Computes shift duration in hours from HH:MM start/end.
 * When start === end (e.g. 07:00 to 07:00), duration is 24 hours (standard Fire/EMS duty).
 * When end < start (e.g. 19:00 to 07:00), shift crosses midnight into the next day.
 */
export function computeShiftDurationHours(start: string, end: string): number {
  const s = parseTimeToMinutes(start);
  const e = parseTimeToMinutes(end);
  if (s === null || e === null) return 0;
  let diff = e - s;
  if (diff <= 0) diff += 1440;
  return Math.round((diff / 60) * 100) / 100;
}

export function pad2(n: number): string {
  return n < 10 ? '0' + String(n) : String(n);
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

export function daysInUtcMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function parseIsoDate(
  value: string,
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_YEAR || year > MAX_YEAR) return null;
  if (month < 1 || month > 12) return null;
  const maxDay = daysInUtcMonth(year, month);
  if (day < 1 || day > maxDay) return null;
  return { year, month, day };
}

export function addUtcDays(
  year: number,
  month: number,
  day: number,
  offsetDays: number,
): { year: number; month: number; day: number; dayOfWeek: number; isoDate: string } {
  const dt = new Date(Date.UTC(year, month - 1, day + offsetDays));
  const y = dt.getUTCFullYear();
  const m = dt.getUTCMonth() + 1;
  const d = dt.getUTCDate();
  return {
    year: y,
    month: m,
    day: d,
    dayOfWeek: dt.getUTCDay(),
    isoDate: formatIsoDate(y, m, d),
  };
}

export function computeRangeTotalDays(startDate: string, months: number): number {
  const parsed = parseIsoDate(startDate);
  if (!parsed) return 0;
  const clampedMonths = Math.min(MAX_MONTHS, Math.max(MIN_MONTHS, Math.floor(months)));
  const totalMonthIndex = parsed.year * 12 + (parsed.month - 1) + clampedMonths;
  const endYear = Math.floor(totalMonthIndex / 12);
  const endMonth = (totalMonthIndex % 12) + 1;
  const endDay = Math.min(parsed.day, daysInUtcMonth(endYear, endMonth));
  const startMs = Date.UTC(parsed.year, parsed.month - 1, parsed.day);
  const endMs = Date.UTC(endYear, endMonth - 1, endDay);
  return Math.round((endMs - startMs) / 86_400_000);
}

export function getRequiredWorkShifts(sequence: readonly ShiftCode[]): WorkShiftCode[] {
  const seen = new Set<WorkShiftCode>();
  for (const code of sequence) {
    if (code === 'D' || code === 'E' || code === 'N') {
      seen.add(code);
    }
  }
  return WORK_SHIFT_CODES.filter((code) => seen.has(code));
}

export function generateSchedule(options: {
  patternId: PatternId;
  customSequence?: ShiftCode[];
  startDate: string;
  months: number;
  crewCount: number;
  crewOffsets?: number[];
  crewLabels?: string[];
  shiftTimes: ShiftTimesMap;
  overtimeThreshold?: number;
}): GeneratedSchedule | null {
  const parsedStart = parseIsoDate(options.startDate);
  if (!parsedStart) return null;

  const months = Math.floor(options.months);
  if (!Number.isFinite(months) || months < MIN_MONTHS || months > MAX_MONTHS) return null;

  const crewCount = Math.floor(options.crewCount);
  if (!Number.isFinite(crewCount) || crewCount < MIN_CREWS || crewCount > MAX_CREWS) return null;

  for (const code of WORK_SHIFT_CODES) {
    if (!isValidTime(options.shiftTimes[code].start) || !isValidTime(options.shiftTimes[code].end)) {
      return null;
    }
  }

  const pattern = getPattern(options.patternId);
  const sequence =
    options.patternId === 'custom'
      ? options.customSequence && options.customSequence.length > 0
        ? options.customSequence.slice(0, MAX_CUSTOM_CYCLE)
        : []
      : pattern.sequence;

  if (sequence.length === 0) return null;

  const totalDays = computeRangeTotalDays(options.startDate, months);
  if (totalDays <= 0) return null;

  const cycleLength = sequence.length;
  const autoOffsets = computeAutoOffsets(cycleLength, crewCount);
  const crews: CrewScheduleConfig[] = Array.from({ length: crewCount }, (_, idx) => {
    const id = CREW_IDS[idx];
    const customLabel = options.crewLabels?.[idx]?.trim();
    const rawOffset = options.crewOffsets?.[idx];
    return {
      id,
      label: customLabel && customLabel.length > 0 ? customLabel.slice(0, 32) : `Crew ${id}`,
      offset: normalizeOffset(rawOffset !== undefined ? rawOffset : autoOffsets[idx], cycleLength),
    };
  });

  const shiftDurations: Record<WorkShiftCode, number> = {
    D: computeShiftDurationHours(options.shiftTimes.D.start, options.shiftTimes.D.end),
    E: computeShiftDurationHours(options.shiftTimes.E.start, options.shiftTimes.E.end),
    N: computeShiftDurationHours(options.shiftTimes.N.start, options.shiftTimes.N.end),
  };

  const requiredShifts = getRequiredWorkShifts(sequence);
  const overtimeThreshold =
    options.overtimeThreshold !== undefined && Number.isFinite(options.overtimeThreshold) && options.overtimeThreshold > 0
      ? options.overtimeThreshold
      : DEFAULT_OVERTIME_THRESHOLD;

  const days: ScheduleDay[] = [];
  let coveredDays = 0;
  let firstGapDate: string | null = null;

  for (let i = 0; i < totalDays; i++) {
    const cur = addUtcDays(parsedStart.year, parsedStart.month, parsedStart.day, i);
    const isWeekend = cur.dayOfWeek === 0 || cur.dayOfWeek === 6;
    const crewShifts: Record<string, ShiftCode> = {};
    const crewCycleDays: Record<string, number> = {};
    let dayCount = 0;
    let eveningCount = 0;
    let nightCount = 0;

    for (const crew of crews) {
      const cyclePos = (i + crew.offset) % cycleLength;
      const code = sequence[cyclePos];
      crewShifts[crew.id] = code;
      crewCycleDays[crew.id] = cyclePos + 1;
      if (code === 'D') dayCount++;
      else if (code === 'E') eveningCount++;
      else if (code === 'N') nightCount++;
    }

    const missingShifts: WorkShiftCode[] = [];
    for (const req of requiredShifts) {
      if (req === 'D' && dayCount === 0) missingShifts.push('D');
      if (req === 'E' && eveningCount === 0) missingShifts.push('E');
      if (req === 'N' && nightCount === 0) missingShifts.push('N');
    }

    const isCovered = requiredShifts.length > 0 ? missingShifts.length === 0 : true;
    if (isCovered) coveredDays++;
    else if (firstGapDate === null) firstGapDate = cur.isoDate;

    days.push({
      isoDate: cur.isoDate,
      year: cur.year,
      month: cur.month,
      day: cur.day,
      dayOfWeek: cur.dayOfWeek,
      isWeekend,
      dayIndex: i,
      crewShifts,
      crewCycleDays,
      activeCrews: dayCount + eveningCount + nightCount,
      dayCount,
      eveningCount,
      nightCount,
      missingShifts,
      isCovered,
    });
  }

  const crewStats: CrewStats[] = crews.map((crew) => {
    let dayShifts = 0;
    let eveningShifts = 0;
    let nightShifts = 0;
    let offDays = 0;
    let weekendShifts = 0;
    let totalHours = 0;
    let curWork = 0;
    let curRest = 0;
    let longestWorkStretch = 0;
    let longestRestBlock = 0;

    for (const d of days) {
      const code = d.crewShifts[crew.id];
      if (code === 'O') {
        offDays++;
        curRest++;
        curWork = 0;
        if (curRest > longestRestBlock) longestRestBlock = curRest;
      } else {
        if (code === 'D') dayShifts++;
        else if (code === 'E') eveningShifts++;
        else if (code === 'N') nightShifts++;
        totalHours += shiftDurations[code];
        if (d.isWeekend) weekendShifts++;
        curWork++;
        curRest = 0;
        if (curWork > longestWorkStretch) longestWorkStretch = curWork;
      }
    }

    const roundedTotalHours = Math.round(totalHours * 100) / 100;
    const workDays = dayShifts + eveningShifts + nightShifts;
    const avgHoursPerWeek = Math.round(((roundedTotalHours / totalDays) * 7) * 100) / 100;
    const proratedThreshold = (totalDays / 7) * overtimeThreshold;
    const overtimeHours = Math.round(Math.max(0, roundedTotalHours - proratedThreshold) * 100) / 100;

    return {
      crewId: crew.id,
      label: crew.label,
      offset: crew.offset,
      totalDays,
      workDays,
      offDays,
      dayShifts,
      eveningShifts,
      nightShifts,
      totalHours: roundedTotalHours,
      avgHoursPerWeek,
      overtimeHours,
      weekendShifts,
      longestWorkStretch,
      longestRestBlock,
      dayFraction: dayShifts / totalDays,
      eveningFraction: eveningShifts / totalDays,
      nightFraction: nightShifts / totalDays,
      offFraction: offDays / totalDays,
    };
  });

  const coverage: CoverageSummary = {
    requiredShifts,
    totalDays,
    coveredDays,
    gapDays: totalDays - coveredDays,
    coverageFraction: coveredDays / totalDays,
    firstGapDate,
  };

  return {
    patternId: options.patternId,
    sequence,
    cycleLength,
    startDate: days[0].isoDate,
    endDate: days[days.length - 1].isoDate,
    months,
    shiftTimes: cloneShiftTimes(options.shiftTimes),
    shiftDurations,
    crews,
    days,
    crewStats,
    coverage,
  };
}

export function buildMonthCalendars(
  days: readonly ScheduleDay[],
  weekStart: 0 | 1 = 1,
): MonthCalendarGrid[] {
  const byMonth = new Map<string, ScheduleDay[]>();
  for (const d of days) {
    const key = `${d.year}-${pad2(d.month)}`;
    const existing = byMonth.get(key);
    if (existing) existing.push(d);
    else byMonth.set(key, [d]);
  }

  const grids: MonthCalendarGrid[] = [];
  for (const monthDays of byMonth.values()) {
    const year = monthDays[0].year;
    const month = monthDays[0].month;
    const dayMap = new Map<number, ScheduleDay>();
    for (const d of monthDays) {
      dayMap.set(d.day, d);
    }

    const totalInMonth = daysInUtcMonth(year, month);
    const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const leadingBlanks = (firstDow - weekStart + 7) % 7;
    const cells: MonthCalendarCell[] = [];

    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ isoDate: null, day: null, scheduleDay: null });
    }
    for (let dayNum = 1; dayNum <= totalInMonth; dayNum++) {
      const sd = dayMap.get(dayNum) ?? null;
      cells.push({
        isoDate: formatIsoDate(year, month, dayNum),
        day: dayNum,
        scheduleDay: sd,
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ isoDate: null, day: null, scheduleDay: null });
    }

    const weeks: MonthCalendarCell[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }

    grids.push({ year, month, weeks });
  }
  return grids;
}

/**
 * Escapes text per RFC 5545 Section 3.3.11.
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function utf8ByteLength(str: string): number {
  let bytes = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i++; // surrogate pair
    } else bytes += 3;
  }
  return bytes;
}

/**
 * Folds an RFC 5545 content line to <= 75 UTF-8 octets per line using CRLF + SPACE
 * without splitting multi-byte UTF-8 code points or surrogate pairs.
 */
export function foldIcsLine(line: string, maxOctets = 75): string {
  if (utf8ByteLength(line) <= maxOctets) return line;
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = maxOctets;

  for (const ch of line) {
    const chBytes = utf8ByteLength(ch);
    if (currentBytes + chBytes > limit && current.length > 0) {
      parts.push(current);
      current = ch;
      currentBytes = chBytes;
      limit = maxOctets - 1; // continuation line starts with single space (1 octet)
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) parts.push(current);
  return parts.join('\r\n ');
}

function formatIcsDateTime(year: number, month: number, day: number, time: string): string {
  const [hh, mm] = time.split(':');
  return `${String(year).padStart(4, '0')}${pad2(month)}${pad2(day)}T${hh}${mm}00`;
}

/**
 * Generates an RFC 5545 compliant .ics calendar string (CRLF endings, 75-octet folding).
 * Export either a single crewId or 'ALL' crews.
 */
export function generateIcs(
  schedule: GeneratedSchedule,
  options: {
    crewId: string | 'ALL';
    patternName: string;
    shiftLabels: ShiftLabelSet;
  },
): string {
  const targetCrews =
    options.crewId === 'ALL'
      ? schedule.crews
      : schedule.crews.filter((c) => c.id === options.crewId);

  const calTitle =
    targetCrews.length === 1
      ? `${targetCrews[0].label} - ${options.patternName}`
      : `${options.patternName} (${targetCrews.length})`;

  const dtStamp = `${schedule.startDate.replaceAll('-', '')}T000000Z`;
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RunLumi//Shift Work Schedule Generator//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calTitle)}`,
  ];

  const shiftLabelFor = (code: WorkShiftCode): string => {
    if (code === 'D') return options.shiftLabels.day;
    if (code === 'E') return options.shiftLabels.evening;
    return options.shiftLabels.night;
  };

  for (const crew of targetCrews) {
    for (const day of schedule.days) {
      const code = day.crewShifts[crew.id];
      if (code === 'O') continue;

      const time = schedule.shiftTimes[code];
      const startMin = parseTimeToMinutes(time.start) ?? 0;
      const endMin = parseTimeToMinutes(time.end) ?? 0;
      const endsNextDay = endMin <= startMin;
      const endDateObj = endsNextDay
        ? addUtcDays(day.year, day.month, day.day, 1)
        : { year: day.year, month: day.month, day: day.day };

      const durationHours = schedule.shiftDurations[code];
      const label = shiftLabelFor(code);
      const summary = `${crew.label} - ${label} (${durationHours}h)`;
      const description = `${options.patternName} | ${time.start}-${time.end} (${durationHours}h) | Cycle ${day.crewCycleDays[crew.id]}/${schedule.cycleLength}`;
      const uid = `shift-${schedule.patternId}-${crew.id}-${day.isoDate}-${code}@runlumi.app`;

      lines.push(
        'BEGIN:VEVENT',
        `UID:${uid}`,
        `DTSTAMP:${dtStamp}`,
        `DTSTART:${formatIcsDateTime(day.year, day.month, day.day, time.start)}`,
        `DTEND:${formatIcsDateTime(endDateObj.year, endDateObj.month, endDateObj.day, time.end)}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        `DESCRIPTION:${escapeIcsText(description)}`,
        'CATEGORIES:WORK,SHIFT',
        'TRANSP:OPAQUE',
        'END:VEVENT',
      );
    }
  }

  lines.push('END:VCALENDAR');
  return lines.map((l) => foldIcsLine(l)).join('\r\n') + '\r\n';
}

/**
 * Neutralizes spreadsheet formula injection (OWASP CSV injection prevention)
 * and applies RFC 4180 quoting.
 */
export function escapeCsvCell(raw: string | number | boolean): string {
  let str = String(raw);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  if (/[",\r\n]/.test(str)) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

export function generateCsv(
  schedule: GeneratedSchedule,
  options: {
    crewId: string | 'ALL';
    shiftLabels: ShiftLabelSet;
    weekdayNames: readonly string[]; // index 0=Sun..6=Sat
    yesLabel: string;
    noLabel: string;
  },
): string {
  const targetCrews =
    options.crewId === 'ALL'
      ? schedule.crews
      : schedule.crews.filter((c) => c.id === options.crewId);

  const labelFor = (code: ShiftCode): string => {
    if (code === 'D') return options.shiftLabels.day;
    if (code === 'E') return options.shiftLabels.evening;
    if (code === 'N') return options.shiftLabels.night;
    return options.shiftLabels.off;
  };

  const rows: string[] = [
    [
      'Date',
      'Weekday',
      'Crew',
      'ShiftCode',
      'ShiftName',
      'StartTime',
      'EndTime',
      'Hours',
      'Weekend',
      'CycleDay',
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const day of schedule.days) {
    const weekday = options.weekdayNames[day.dayOfWeek] ?? '';
    for (const crew of targetCrews) {
      const code = day.crewShifts[crew.id];
      const isOff = code === 'O';
      const startTime = isOff ? '' : schedule.shiftTimes[code].start;
      const endTime = isOff ? '' : schedule.shiftTimes[code].end;
      const hours = isOff ? 0 : schedule.shiftDurations[code];
      rows.push(
        [
          day.isoDate,
          weekday,
          crew.label,
          code,
          labelFor(code),
          startTime,
          endTime,
          hours,
          day.isWeekend ? options.yesLabel : options.noLabel,
          `${day.crewCycleDays[crew.id]}/${schedule.cycleLength}`,
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }
  }

  return rows.join('\r\n') + '\r\n';
}

export function generatePrintableSummary(
  schedule: GeneratedSchedule,
  options: {
    patternName: string;
    shiftLabels: ShiftLabelSet;
    headers: {
      pattern: string;
      range: string;
      cycle: string;
      coverage: string;
      crew: string;
      hours: string;
      avgWeek: string;
      weekend: string;
      nights: string;
      streak: string;
      rest: string;
      daysUnit: string;
    };
  },
): string {
  const pct = Math.round(schedule.coverage.coverageFraction * 100);
  const lines: string[] = [
    `${options.headers.pattern}: ${options.patternName} (${formatPatternCode(schedule.sequence)})`,
    `${options.headers.range}: ${schedule.startDate} -> ${schedule.endDate} (${schedule.days.length} ${options.headers.daysUnit})`,
    `${options.headers.cycle}: ${schedule.cycleLength} ${options.headers.daysUnit}`,
    `${options.shiftLabels.day}: ${schedule.shiftTimes.D.start}-${schedule.shiftTimes.D.end} (${schedule.shiftDurations.D}h) | ${options.shiftLabels.evening}: ${schedule.shiftTimes.E.start}-${schedule.shiftTimes.E.end} (${schedule.shiftDurations.E}h) | ${options.shiftLabels.night}: ${schedule.shiftTimes.N.start}-${schedule.shiftTimes.N.end} (${schedule.shiftDurations.N}h)`,
    `${options.headers.coverage}: ${schedule.coverage.coveredDays}/${schedule.coverage.totalDays} (${pct}%)`,
    '',
    [
      options.headers.crew,
      options.headers.hours,
      options.headers.avgWeek,
      options.headers.weekend,
      options.headers.nights,
      options.headers.streak,
      options.headers.rest,
    ].join(' | '),
  ];

  for (const stat of schedule.crewStats) {
    lines.push(
      [
        stat.label,
        `${stat.totalHours}h`,
        `${stat.avgHoursPerWeek}h`,
        String(stat.weekendShifts),
        String(stat.nightShifts),
        `${stat.longestWorkStretch} ${options.headers.daysUnit}`,
        `${stat.longestRestBlock} ${options.headers.daysUnit}`,
      ].join(' | '),
    );
  }

  return lines.join('\n');
}

export function buildExportFilename(
  patternId: PatternId,
  crewId: string | 'ALL',
  startDate: string,
  ext: 'ics' | 'csv',
): string {
  const crewPart = crewId === 'ALL' ? 'all-crews' : `crew-${crewId.toLowerCase()}`;
  return `shift-schedule-${patternId}-${crewPart}-${startDate}.${ext}`;
}
