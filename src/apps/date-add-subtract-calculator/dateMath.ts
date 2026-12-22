export type CalendarDate = {
  year: number;
  month: number;
  day: number;
};

export type Direction = 'add' | 'subtract';
export type MonthEndMode = 'clamp' | 'rollover';
export type OffsetMode = 'calendar' | 'business';
export type WeekendPreset = 'sat-sun' | 'fri-sat' | 'sun-only' | 'custom';
export type ChainUnit = 'years' | 'months' | 'weeks' | 'days' | 'business-days';

export type DateErrorCode =
  | 'invalidStartDate'
  | 'invalidOffsetNumber'
  | 'offsetOutOfRange'
  | 'invalidHolidayDate'
  | 'tooManyHolidays'
  | 'allDaysWeekend'
  | 'dateOutOfRange'
  | 'invalidChainCount';

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: DateErrorCode; detail?: string };

export type DateBreakdown = {
  date: CalendarDate;
  iso: string;
  epochDay: number;
  weekday: number;
  isoWeekday: number;
  isoWeek: number;
  isoWeekYear: number;
  dayOfYear: number;
  daysInYear: number;
  isLeapYear: boolean;
  quarter: number;
  daysInMonth: number;
};

export type HolidayParseValue = {
  dates: CalendarDate[];
  isoList: string[];
  isoSet: ReadonlySet<string>;
  duplicateCount: number;
};

export type CalendarCompoundInput = {
  startDate: string;
  direction: Direction;
  years: number;
  months: number;
  weeks: number;
  days: number;
  monthEndMode: MonthEndMode;
};

export type CalendarCompoundResult = {
  mode: 'calendar';
  direction: Direction;
  start: DateBreakdown;
  afterYearsMonths: DateBreakdown;
  end: DateBreakdown;
  years: number;
  months: number;
  weeks: number;
  days: number;
  monthEndMode: MonthEndMode;
  clamped: boolean;
  clampedFromDay: number | null;
  clampedToDay: number | null;
  rolledOver: boolean;
  rolledOverDays: number;
  calendarDaysDelta: number;
  /** null when the holiday list is invalid: no span is shown that would ignore those holidays. */
  businessDaysBetween: number | null;
};

export type BusinessDaysInput = {
  startDate: string;
  direction: Direction;
  businessDays: number;
  weekendDays: readonly number[];
  holidaysRaw: string;
};

export type BusinessDaysResult = {
  mode: 'business';
  direction: Direction;
  start: DateBreakdown;
  end: DateBreakdown;
  businessDays: number;
  calendarDaysDelta: number;
  skippedWeekends: number;
  skippedHolidays: number;
  skippedHolidayDates: CalendarDate[];
  validHolidayCount: number;
  duplicateHolidayCount: number;
};

export type ChainStepInput = {
  id: string;
  direction: Direction;
  amount: number;
  unit: ChainUnit;
};

export type ChainStepResult = {
  stepIndex: number;
  id: string;
  direction: Direction;
  amount: number;
  unit: ChainUnit;
  from: DateBreakdown;
  to: DateBreakdown;
  stepCalendarDelta: number;
  cumulativeDelta: number;
  clamped: boolean;
  clampedFromDay: number | null;
  clampedToDay: number | null;
  rolledOver: boolean;
  rolledOverDays: number;
  skippedWeekends: number;
  skippedHolidays: number;
  skippedHolidayDates: CalendarDate[];
};

export type ChainCalculationResult = {
  mode: 'chain';
  start: DateBreakdown;
  end: DateBreakdown;
  steps: ChainStepResult[];
  totalCalendarDaysDelta: number;
  totalSkippedWeekends: number;
  totalSkippedHolidays: number;
  totalClampedSteps: number;
  validHolidayCount: number;
  duplicateHolidayCount: number;
  monthEndMode: MonthEndMode;
};

export const MIN_YEAR = 1;
export const MAX_YEAR = 9999;
export const MAX_YEARS_OFFSET = 500;
export const MAX_MONTHS_OFFSET = 6000;
export const MAX_WEEKS_OFFSET = 26000;
export const MAX_DAYS_OFFSET = 182625;
export const MAX_BUSINESS_DAYS_OFFSET = 50000;
export const MAX_HOLIDAYS = 200;
export const MIN_CHAIN_STEPS = 1;
export const MAX_CHAIN_STEPS = 6;

export const WEEKEND_PRESET_DAYS: Record<Exclude<WeekendPreset, 'custom'>, number[]> = {
  'sat-sun': [0, 6],
  'fri-sat': [5, 6],
  'sun-only': [0],
};

export const DEFAULT_CHAIN_STEPS: ChainStepInput[] = [
  { id: 'step-1', direction: 'add', amount: 1, unit: 'months' },
  { id: 'step-2', direction: 'subtract', amount: 10, unit: 'business-days' },
  { id: 'step-3', direction: 'add', amount: 3, unit: 'weeks' },
];

export const DEFAULT_START_DATE = '2025-01-31';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
}

export function isValidCalendarDate(date: CalendarDate): boolean {
  if (
    !Number.isInteger(date.year) ||
    !Number.isInteger(date.month) ||
    !Number.isInteger(date.day)
  ) {
    return false;
  }
  if (date.year < MIN_YEAR || date.year > MAX_YEAR) return false;
  if (date.month < 1 || date.month > 12) return false;
  const maxDay = daysInMonth(date.year, date.month);
  return date.day >= 1 && date.day <= maxDay;
}

export function formatIsoDate(date: CalendarDate): string {
  const y = String(date.year).padStart(4, '0');
  const m = String(date.month).padStart(2, '0');
  const d = String(date.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(raw: string): Result<CalendarDate> {
  const trimmed = raw.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) {
    return { ok: false, error: 'invalidStartDate' };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date: CalendarDate = { year, month, day };
  if (!isValidCalendarDate(date)) {
    return { ok: false, error: 'invalidStartDate' };
  }
  return { ok: true, value: date };
}

/**
 * Pure Gregorian astronomical day count relative to 1970-01-01 (epochDay 0).
 * Uses Howard Hinnant's civil-to-days algorithm — zero DST or local timezone drift.
 */
export function toEpochDay(date: CalendarDate): number {
  const y = date.year - (date.month <= 2 ? 1 : 0);
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = date.month + (date.month > 2 ? -3 : 9);
  const doy = Math.floor((153 * mp + 2) / 5) + date.day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/**
 * Inverse of toEpochDay: converts integer epoch day count back to CalendarDate.
 */
export function fromEpochDay(epochDay: number): CalendarDate {
  const z = epochDay + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  let y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  if (m <= 2) y += 1;
  return { year: y, month: m, day: d };
}

/** 0 = Sunday, 1 = Monday, ..., 6 = Saturday. 1970-01-01 (day 0) is Thursday (4). */
export function weekdayFromEpochDay(epochDay: number): number {
  return (((epochDay + 4) % 7) + 7) % 7;
}

/** 1 = Monday, ..., 7 = Sunday. */
export function isoWeekdayFromEpochDay(epochDay: number): number {
  const wd = weekdayFromEpochDay(epochDay);
  return wd === 0 ? 7 : wd;
}

export function getDayOfYear(date: CalendarDate): number {
  let total = date.day;
  for (let m = 1; m < date.month; m += 1) {
    total += daysInMonth(date.year, m);
  }
  return total;
}

export function getQuarter(date: CalendarDate): number {
  return Math.floor((date.month - 1) / 3) + 1;
}

export function getIsoWeekInfo(date: CalendarDate): { isoWeek: number; isoWeekYear: number } {
  const epoch = toEpochDay(date);
  const isoWd = isoWeekdayFromEpochDay(epoch);
  const thursday = fromEpochDay(epoch + (4 - isoWd));
  const thursdayDoy = getDayOfYear(thursday);
  const isoWeek = Math.floor((thursdayDoy - 1) / 7) + 1;
  return { isoWeek, isoWeekYear: thursday.year };
}

export function buildDateBreakdown(date: CalendarDate): DateBreakdown {
  const epochDay = toEpochDay(date);
  const { isoWeek, isoWeekYear } = getIsoWeekInfo(date);
  return {
    date,
    iso: formatIsoDate(date),
    epochDay,
    weekday: weekdayFromEpochDay(epochDay),
    isoWeekday: isoWeekdayFromEpochDay(epochDay),
    isoWeek,
    isoWeekYear,
    dayOfYear: getDayOfYear(date),
    daysInYear: daysInYear(date.year),
    isLeapYear: isLeapYear(date.year),
    quarter: getQuarter(date),
    daysInMonth: daysInMonth(date.year, date.month),
  };
}

export function todayUtcIso(): string {
  const now = new Date();
  return formatIsoDate({
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
    day: now.getUTCDate(),
  });
}

export function normalizeWeekendSet(weekendDays: readonly number[]): Result<ReadonlySet<number>> {
  const set = new Set<number>();
  for (const day of weekendDays) {
    if (Number.isInteger(day) && day >= 0 && day <= 6) {
      set.add(day);
    }
  }
  if (set.size >= 7) {
    return { ok: false, error: 'allDaysWeekend' };
  }
  return { ok: true, value: set };
}

export function parseHolidayList(raw: string): Result<HolidayParseValue> {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: true,
      value: { dates: [], isoList: [], isoSet: new Set<string>(), duplicateCount: 0 },
    };
  }
  const tokens = trimmed.split(/[\s,;]+/).filter((t) => t.length > 0);
  const dates: CalendarDate[] = [];
  const isoList: string[] = [];
  const isoSet = new Set<string>();
  let duplicateCount = 0;

  for (const token of tokens) {
    const parsed = parseIsoDate(token);
    if (!parsed.ok) {
      return { ok: false, error: 'invalidHolidayDate', detail: token };
    }
    const iso = formatIsoDate(parsed.value);
    if (isoSet.has(iso)) {
      duplicateCount += 1;
      continue;
    }
    if (dates.length >= MAX_HOLIDAYS) {
      return { ok: false, error: 'tooManyHolidays' };
    }
    isoSet.add(iso);
    isoList.push(iso);
    dates.push(parsed.value);
  }

  return { ok: true, value: { dates, isoList, isoSet, duplicateCount } };
}

export function shiftMonths(
  date: CalendarDate,
  deltaMonths: number,
  monthEndMode: MonthEndMode,
): Result<{
  date: CalendarDate;
  clamped: boolean;
  clampedFromDay: number | null;
  clampedToDay: number | null;
  rolledOver: boolean;
  rolledOverDays: number;
}> {
  const totalMonths = date.year * 12 + (date.month - 1) + deltaMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (((totalMonths % 12) + 12) % 12) + 1;

  if (targetYear < MIN_YEAR || targetYear > MAX_YEAR) {
    return { ok: false, error: 'dateOutOfRange' };
  }

  const maxDay = daysInMonth(targetYear, targetMonth);
  if (date.day > maxDay) {
    if (monthEndMode === 'clamp') {
      return {
        ok: true,
        value: {
          date: { year: targetYear, month: targetMonth, day: maxDay },
          clamped: true,
          clampedFromDay: date.day,
          clampedToDay: maxDay,
          rolledOver: false,
          rolledOverDays: 0,
        },
      };
    }
    const baseEpoch = toEpochDay({ year: targetYear, month: targetMonth, day: 1 });
    const rolledDate = fromEpochDay(baseEpoch + (date.day - 1));
    if (!isValidCalendarDate(rolledDate)) {
      return { ok: false, error: 'dateOutOfRange' };
    }
    return {
      ok: true,
      value: {
        date: rolledDate,
        clamped: false,
        clampedFromDay: null,
        clampedToDay: null,
        rolledOver: true,
        rolledOverDays: date.day - maxDay,
      },
    };
  }

  return {
    ok: true,
    value: {
      date: { year: targetYear, month: targetMonth, day: date.day },
      clamped: false,
      clampedFromDay: null,
      clampedToDay: null,
      rolledOver: false,
      rolledOverDays: 0,
    },
  };
}

export function countBusinessDaysBetween(
  startEpoch: number,
  endEpoch: number,
  weekendSet: ReadonlySet<number>,
  holidayIsoSet: ReadonlySet<string>,
): number {
  if (startEpoch === endEpoch) return 0;
  const step = endEpoch > startEpoch ? 1 : -1;
  let count = 0;
  for (let day = startEpoch + step; step > 0 ? day <= endEpoch : day >= endEpoch; day += step) {
    const wd = weekdayFromEpochDay(day);
    if (weekendSet.has(wd)) continue;
    if (holidayIsoSet.size > 0) {
      const iso = formatIsoDate(fromEpochDay(day));
      if (holidayIsoSet.has(iso)) continue;
    }
    count += step;
  }
  return count;
}

export function stepBusinessDays(
  start: CalendarDate,
  signedCount: number,
  weekendSet: ReadonlySet<number>,
  holidayIsoSet: ReadonlySet<string>,
): Result<{
  date: CalendarDate;
  skippedWeekends: number;
  skippedHolidays: number;
  skippedHolidayDates: CalendarDate[];
}> {
  if (signedCount === 0) {
    return {
      ok: true,
      value: {
        date: start,
        skippedWeekends: 0,
        skippedHolidays: 0,
        skippedHolidayDates: [],
      },
    };
  }

  const dir = signedCount > 0 ? 1 : -1;
  let remaining = Math.abs(signedCount);
  let epoch = toEpochDay(start);
  let skippedWeekends = 0;
  let skippedHolidays = 0;
  const skippedHolidayDates: CalendarDate[] = [];

  const minEpoch = toEpochDay({ year: MIN_YEAR, month: 1, day: 1 });
  const maxEpoch = toEpochDay({ year: MAX_YEAR, month: 12, day: 31 });

  while (remaining > 0) {
    epoch += dir;
    if (epoch < minEpoch || epoch > maxEpoch) {
      return { ok: false, error: 'dateOutOfRange' };
    }
    const wd = weekdayFromEpochDay(epoch);
    if (weekendSet.has(wd)) {
      skippedWeekends += 1;
      continue;
    }
    if (holidayIsoSet.size > 0) {
      const currentDate = fromEpochDay(epoch);
      const iso = formatIsoDate(currentDate);
      if (holidayIsoSet.has(iso)) {
        skippedHolidays += 1;
        skippedHolidayDates.push(currentDate);
        continue;
      }
    }
    remaining -= 1;
  }

  return {
    ok: true,
    value: {
      date: fromEpochDay(epoch),
      skippedWeekends,
      skippedHolidays,
      skippedHolidayDates,
    },
  };
}

function validateNonNegativeInt(value: number, max: number): Result<number> {
  if (!Number.isFinite(value) || !Number.isInteger(value) || value < 0) {
    return { ok: false, error: 'invalidOffsetNumber' };
  }
  if (value > max) {
    return { ok: false, error: 'offsetOutOfRange' };
  }
  return { ok: true, value };
}

export function calculateCalendarCompound(
  input: CalendarCompoundInput,
  weekendDays: readonly number[],
  holidaysRaw: string,
): Result<CalendarCompoundResult> {
  const startRes = parseIsoDate(input.startDate);
  if (!startRes.ok) return startRes;

  const yearsRes = validateNonNegativeInt(input.years, MAX_YEARS_OFFSET);
  if (!yearsRes.ok) return yearsRes;
  const monthsRes = validateNonNegativeInt(input.months, MAX_MONTHS_OFFSET);
  if (!monthsRes.ok) return monthsRes;
  const weeksRes = validateNonNegativeInt(input.weeks, MAX_WEEKS_OFFSET);
  if (!weeksRes.ok) return weeksRes;
  const daysRes = validateNonNegativeInt(input.days, MAX_DAYS_OFFSET);
  if (!daysRes.ok) return daysRes;

  const weekendRes = normalizeWeekendSet(weekendDays);
  if (!weekendRes.ok) return weekendRes;

  const holidayRes = parseHolidayList(holidaysRaw);

  const sign = input.direction === 'add' ? 1 : -1;
  const totalMonths = sign * (yearsRes.value * 12 + monthsRes.value);
  const totalDays = sign * (weeksRes.value * 7 + daysRes.value);

  const monthRes = shiftMonths(startRes.value, totalMonths, input.monthEndMode);
  if (!monthRes.ok) return monthRes;

  const afterYmEpoch = toEpochDay(monthRes.value.date);
  const finalEpoch = afterYmEpoch + totalDays;
  const finalDate = fromEpochDay(finalEpoch);
  if (!isValidCalendarDate(finalDate)) {
    return { ok: false, error: 'dateOutOfRange' };
  }

  const startBreakdown = buildDateBreakdown(startRes.value);
  const afterYmBreakdown = buildDateBreakdown(monthRes.value.date);
  const endBreakdown = buildDateBreakdown(finalDate);
  const calendarDaysDelta = endBreakdown.epochDay - startBreakdown.epochDay;
  // Holidays only shape the business-day span. An invalid list yields null rather than a span
  // that silently ignores the holidays the user typed (business and chain modes already reject it).
  const businessDaysBetween = holidayRes.ok
    ? countBusinessDaysBetween(
        startBreakdown.epochDay,
        endBreakdown.epochDay,
        weekendRes.value,
        holidayRes.value.isoSet,
      )
    : null;

  return {
    ok: true,
    value: {
      mode: 'calendar',
      direction: input.direction,
      start: startBreakdown,
      afterYearsMonths: afterYmBreakdown,
      end: endBreakdown,
      years: yearsRes.value,
      months: monthsRes.value,
      weeks: weeksRes.value,
      days: daysRes.value,
      monthEndMode: input.monthEndMode,
      clamped: monthRes.value.clamped,
      clampedFromDay: monthRes.value.clampedFromDay,
      clampedToDay: monthRes.value.clampedToDay,
      rolledOver: monthRes.value.rolledOver,
      rolledOverDays: monthRes.value.rolledOverDays,
      calendarDaysDelta,
      businessDaysBetween,
    },
  };
}

export function calculateBusinessDays(input: BusinessDaysInput): Result<BusinessDaysResult> {
  const startRes = parseIsoDate(input.startDate);
  if (!startRes.ok) return startRes;

  const bizRes = validateNonNegativeInt(input.businessDays, MAX_BUSINESS_DAYS_OFFSET);
  if (!bizRes.ok) return bizRes;

  const weekendRes = normalizeWeekendSet(input.weekendDays);
  if (!weekendRes.ok) return weekendRes;

  const holidayRes = parseHolidayList(input.holidaysRaw);
  if (!holidayRes.ok) return holidayRes;

  const sign = input.direction === 'add' ? 1 : -1;
  const stepRes = stepBusinessDays(
    startRes.value,
    sign * bizRes.value,
    weekendRes.value,
    holidayRes.value.isoSet,
  );
  if (!stepRes.ok) return stepRes;

  const startBreakdown = buildDateBreakdown(startRes.value);
  const endBreakdown = buildDateBreakdown(stepRes.value.date);

  return {
    ok: true,
    value: {
      mode: 'business',
      direction: input.direction,
      start: startBreakdown,
      end: endBreakdown,
      businessDays: bizRes.value,
      calendarDaysDelta: endBreakdown.epochDay - startBreakdown.epochDay,
      skippedWeekends: stepRes.value.skippedWeekends,
      skippedHolidays: stepRes.value.skippedHolidays,
      skippedHolidayDates: stepRes.value.skippedHolidayDates,
      validHolidayCount: holidayRes.value.dates.length,
      duplicateHolidayCount: holidayRes.value.duplicateCount,
    },
  };
}

function getChainUnitMax(unit: ChainUnit): number {
  if (unit === 'years') return MAX_YEARS_OFFSET;
  if (unit === 'months') return MAX_MONTHS_OFFSET;
  if (unit === 'weeks') return MAX_WEEKS_OFFSET;
  if (unit === 'business-days') return MAX_BUSINESS_DAYS_OFFSET;
  return MAX_DAYS_OFFSET;
}

export function calculateDateChain(
  startDateRaw: string,
  steps: readonly ChainStepInput[],
  monthEndMode: MonthEndMode,
  weekendDays: readonly number[],
  holidaysRaw: string,
): Result<ChainCalculationResult> {
  const startRes = parseIsoDate(startDateRaw);
  if (!startRes.ok) return startRes;

  if (steps.length < MIN_CHAIN_STEPS || steps.length > MAX_CHAIN_STEPS) {
    return { ok: false, error: 'invalidChainCount' };
  }

  const weekendRes = normalizeWeekendSet(weekendDays);
  if (!weekendRes.ok) return weekendRes;

  const holidayRes = parseHolidayList(holidaysRaw);
  if (!holidayRes.ok) return holidayRes;

  const startBreakdown = buildDateBreakdown(startRes.value);
  let current = startBreakdown;
  const results: ChainStepResult[] = [];
  let totalSkippedWeekends = 0;
  let totalSkippedHolidays = 0;
  let totalClampedSteps = 0;

  for (let i = 0; i < steps.length; i += 1) {
    const step = steps[i];
    const amtRes = validateNonNegativeInt(step.amount, getChainUnitMax(step.unit));
    if (!amtRes.ok) return amtRes;

    const sign = step.direction === 'add' ? 1 : -1;
    let nextDate: CalendarDate;
    let clamped = false;
    let clampedFromDay: number | null = null;
    let clampedToDay: number | null = null;
    let rolledOver = false;
    let rolledOverDays = 0;
    let skippedWeekends = 0;
    let skippedHolidays = 0;
    let skippedHolidayDates: CalendarDate[] = [];

    if (step.unit === 'years' || step.unit === 'months') {
      const deltaMonths = sign * (step.unit === 'years' ? amtRes.value * 12 : amtRes.value);
      const res = shiftMonths(current.date, deltaMonths, monthEndMode);
      if (!res.ok) return res;
      nextDate = res.value.date;
      clamped = res.value.clamped;
      clampedFromDay = res.value.clampedFromDay;
      clampedToDay = res.value.clampedToDay;
      rolledOver = res.value.rolledOver;
      rolledOverDays = res.value.rolledOverDays;
      if (clamped) totalClampedSteps += 1;
    } else if (step.unit === 'weeks' || step.unit === 'days') {
      const deltaDays = sign * (step.unit === 'weeks' ? amtRes.value * 7 : amtRes.value);
      const candidate = fromEpochDay(current.epochDay + deltaDays);
      if (!isValidCalendarDate(candidate)) {
        return { ok: false, error: 'dateOutOfRange' };
      }
      nextDate = candidate;
    } else {
      const res = stepBusinessDays(
        current.date,
        sign * amtRes.value,
        weekendRes.value,
        holidayRes.value.isoSet,
      );
      if (!res.ok) return res;
      nextDate = res.value.date;
      skippedWeekends = res.value.skippedWeekends;
      skippedHolidays = res.value.skippedHolidays;
      skippedHolidayDates = res.value.skippedHolidayDates;
      totalSkippedWeekends += skippedWeekends;
      totalSkippedHolidays += skippedHolidays;
    }

    const nextBreakdown = buildDateBreakdown(nextDate);
    results.push({
      stepIndex: i + 1,
      id: step.id,
      direction: step.direction,
      amount: amtRes.value,
      unit: step.unit,
      from: current,
      to: nextBreakdown,
      stepCalendarDelta: nextBreakdown.epochDay - current.epochDay,
      cumulativeDelta: nextBreakdown.epochDay - startBreakdown.epochDay,
      clamped,
      clampedFromDay,
      clampedToDay,
      rolledOver,
      rolledOverDays,
      skippedWeekends,
      skippedHolidays,
      skippedHolidayDates,
    });
    current = nextBreakdown;
  }

  return {
    ok: true,
    value: {
      mode: 'chain',
      start: startBreakdown,
      end: current,
      steps: results,
      totalCalendarDaysDelta: current.epochDay - startBreakdown.epochDay,
      totalSkippedWeekends,
      totalSkippedHolidays,
      totalClampedSteps,
      validHolidayCount: holidayRes.value.dates.length,
      duplicateHolidayCount: holidayRes.value.duplicateCount,
      monthEndMode,
    },
  };
}
