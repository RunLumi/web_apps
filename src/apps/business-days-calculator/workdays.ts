export type WeekendPreset = 'sat-sun' | 'fri-sat' | 'sun-only';

export type CountBusinessDaysOptions = {
  inclusive: boolean;
  weekend: WeekendPreset;
  holidays: Set<string>;
};

export type CountBusinessDaysResult = {
  businessDays: number;
  calendarDays: number;
  weekendDays: number;
  holidaysExcluded: number;
  direction: 1 | -1 | 0;
};

export type AddBusinessDaysOptions = {
  weekend: WeekendPreset;
  holidays: Set<string>;
};

export type AddBusinessDaysResult = {
  targetDate: string;
  calendarDaysElapsed: number;
  weekendDaysSkipped: number;
  holidaysSkipped: number;
};

export const MAX_CALENDAR_SPAN = 40_000;
export const MAX_BUSINESS_DAY_OFFSET = 10_000;
export const MAX_HOLIDAY_ENTRIES = 500;

const MS_PER_DAY = 86_400_000;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parses a strict YYYY-MM-DD calendar date into an integer UTC day index
 * (days since 1970-01-01). Rejects impossible calendar dates like 2026-02-30.
 */
export function parseIsoDateToDayIndex(iso: string): number | null {
  const match = ISO_DATE_RE.exec(iso.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const d = new Date(0);
  d.setUTCFullYear(year, month - 1, day);
  d.setUTCHours(0, 0, 0, 0);

  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }

  return Math.floor(d.getTime() / MS_PER_DAY);
}

/**
 * Formats an integer UTC day index back to YYYY-MM-DD.
 */
export function formatDayIndexToIso(dayIndex: number): string {
  const d = new Date(dayIndex * MS_PER_DAY);
  const year = String(d.getUTCFullYear()).padStart(4, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns true if the given UTC day index falls on a weekend for the preset.
 * Note: 1970-01-01 (dayIndex 0) was a Thursday (weekday 4).
 */
export function isWeekendDay(dayIndex: number, weekend: WeekendPreset): boolean {
  const weekday = (((dayIndex + 4) % 7) + 7) % 7; // 0 = Sun, 1 = Mon, ..., 6 = Sat
  if (weekend === 'sat-sun') return weekday === 6 || weekday === 0;
  if (weekend === 'fri-sat') return weekday === 5 || weekday === 6;
  return weekday === 0;
}

/**
 * Parses newline- or comma-separated YYYY-MM-DD holiday dates (up to 500 entries).
 */
export function parseHolidayList(raw: string): { valid: Set<string>; invalid: string[] } {
  const valid = new Set<string>();
  const invalid: string[] = [];

  if (!raw.trim()) {
    return { valid, invalid };
  }

  const tokens = raw
    .split(/[\r\n,]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .slice(0, MAX_HOLIDAY_ENTRIES);

  for (const token of tokens) {
    const dayIndex = parseIsoDateToDayIndex(token);
    if (dayIndex === null) {
      invalid.push(token);
    } else {
      valid.add(formatDayIndexToIso(dayIndex));
    }
  }

  return { valid, invalid };
}

/**
 * Counts non-empty holiday tokens so callers can detect overflow past MAX_HOLIDAY_ENTRIES.
 */
export function countHolidayEntries(raw: string): number {
  if (!raw.trim()) return 0;
  return raw
    .split(/[\r\n,]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0).length;
}

function toHolidayDaySet(holidays: Set<string>): Set<number> {
  const days = new Set<number>();
  for (const iso of holidays) {
    const dayIndex = parseIsoDateToDayIndex(iso);
    if (dayIndex !== null) {
      days.add(dayIndex);
    }
  }
  return days;
}

/**
 * Counts business days, calendar days, weekend days, and working-day holidays
 * between two UTC calendar dates (span bounded to <= 40,000 calendar days).
 */
export function countBusinessDays(
  startIso: string,
  endIso: string,
  opts: CountBusinessDaysOptions,
): CountBusinessDaysResult | null {
  const startDay = parseIsoDateToDayIndex(startIso);
  const endDay = parseIsoDateToDayIndex(endIso);
  if (startDay === null || endDay === null) return null;

  const diff = endDay - startDay;
  if (Math.abs(diff) > MAX_CALENDAR_SPAN) return null;

  const direction: 1 | -1 | 0 = diff > 0 ? 1 : diff < 0 ? -1 : 0;

  if (direction === 0 && !opts.inclusive) {
    return {
      businessDays: 0,
      calendarDays: 0,
      weekendDays: 0,
      holidaysExcluded: 0,
      direction: 0,
    };
  }

  let rangeStart: number;
  let rangeEnd: number;
  if (direction >= 0) {
    rangeStart = startDay;
    rangeEnd = opts.inclusive ? endDay : endDay - 1;
  } else {
    // Reversed range: startDay > endDay. Excluding endIso excludes endDay.
    rangeStart = opts.inclusive ? endDay : endDay + 1;
    rangeEnd = startDay;
  }

  const holidayDays = toHolidayDaySet(opts.holidays);
  let calendarDays = 0;
  let weekendDays = 0;
  let holidaysExcluded = 0;
  let businessDays = 0;

  for (let day = rangeStart; day <= rangeEnd; day += 1) {
    calendarDays += 1;
    if (isWeekendDay(day, opts.weekend)) {
      weekendDays += 1;
    } else if (holidayDays.has(day)) {
      holidaysExcluded += 1;
    } else {
      businessDays += 1;
    }
  }

  return {
    businessDays,
    calendarDays,
    weekendDays,
    holidaysExcluded,
    direction,
  };
}

/**
 * Adds or subtracts an integer number of business days (-10,000..10,000)
 * from a UTC calendar date, skipping weekends and holidays.
 */
export function addBusinessDays(
  startIso: string,
  deltaDays: number,
  opts: AddBusinessDaysOptions,
): AddBusinessDaysResult | null {
  const startDay = parseIsoDateToDayIndex(startIso);
  if (startDay === null) return null;

  if (
    !Number.isInteger(deltaDays) ||
    deltaDays < -MAX_BUSINESS_DAY_OFFSET ||
    deltaDays > MAX_BUSINESS_DAY_OFFSET
  ) {
    return null;
  }

  if (deltaDays === 0) {
    return {
      targetDate: formatDayIndexToIso(startDay),
      calendarDaysElapsed: 0,
      weekendDaysSkipped: 0,
      holidaysSkipped: 0,
    };
  }

  const step = deltaDays > 0 ? 1 : -1;
  let remaining = Math.abs(deltaDays);
  let currentDay = startDay;
  let calendarDaysElapsed = 0;
  let weekendDaysSkipped = 0;
  let holidaysSkipped = 0;
  const holidayDays = toHolidayDaySet(opts.holidays);

  while (remaining > 0) {
    currentDay += step;
    calendarDaysElapsed += 1;

    if (calendarDaysElapsed > MAX_CALENDAR_SPAN * 2) {
      return null;
    }

    if (isWeekendDay(currentDay, opts.weekend)) {
      weekendDaysSkipped += 1;
    } else if (holidayDays.has(currentDay)) {
      holidaysSkipped += 1;
    } else {
      remaining -= 1;
    }
  }

  return {
    targetDate: formatDayIndexToIso(currentDay),
    calendarDaysElapsed,
    weekendDaysSkipped,
    holidaysSkipped,
  };
}
