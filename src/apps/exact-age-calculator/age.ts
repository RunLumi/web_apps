export type CalendarDate = {
  year: number;
  month: number;
  day: number;
};

export type LeapDayPolicy = 'feb-28' | 'mar-1';

export type AgeErrorCode =
  | 'invalidBirthDate'
  | 'invalidAsOfDate'
  | 'birthDateInFuture'
  | 'dateOutOfRange';

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: AgeErrorCode };

export type WesternZodiacId =
  | 'aries'
  | 'taurus'
  | 'gemini'
  | 'cancer'
  | 'leo'
  | 'virgo'
  | 'libra'
  | 'scorpio'
  | 'sagittarius'
  | 'capricorn'
  | 'aquarius'
  | 'pisces';

export type ChineseZodiacId =
  | 'rat'
  | 'ox'
  | 'tiger'
  | 'rabbit'
  | 'dragon'
  | 'snake'
  | 'horse'
  | 'goat'
  | 'monkey'
  | 'rooster'
  | 'dog'
  | 'pig';

export type GenerationId =
  | 'greatest'
  | 'silent'
  | 'boomer'
  | 'genX'
  | 'millennial'
  | 'genZ'
  | 'genAlpha'
  | 'genBeta';

export type PlanetId = 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn';

export type ExactAgeBreakdown = {
  years: number;
  months: number;
  days: number;
};

export type CumulativeUnits = {
  totalMonths: number;
  totalWeeks: number;
  remainingWeekDays: number;
  totalDays: number;
  totalHours: number;
  totalMinutes: number;
  totalSeconds: number;
  estimatedHeartbeats: number;
  estimatedBreaths: number;
};

export type BirthdayForecastEntry = {
  ageTurning: number;
  date: CalendarDate;
  iso: string;
  weekday: number;
  isLeapObserved: boolean;
};

export type NextBirthdayInfo = {
  date: CalendarDate;
  iso: string;
  weekday: number;
  daysRemaining: number;
  turningAge: number;
  isBirthdayToday: boolean;
  isLeapObserved: boolean;
  lastBirthdayIso: string;
  yearLengthDays: number;
  daysIntoYear: number;
  yearProgressPct: number;
  forecast: BirthdayForecastEntry[];
};

export type MilestoneId =
  | 'days10000'
  | 'days15000'
  | 'days20000'
  | 'days25000'
  | 'days30000'
  | 'billionSeconds'
  | 'halfBirthday';

export type MilestoneEntry = {
  id: MilestoneId;
  date: CalendarDate | null;
  iso: string | null;
  weekday: number | null;
  daysFromAsOf: number | null;
  timeNote: string | null;
};

export type PlanetaryAgeEntry = {
  planet: PlanetId;
  orbitalDays: number;
  ageYears: number;
  nextOrbitalAge: number;
  nextBirthdayIso: string | null;
  daysUntilNext: number | null;
};

export type AgeCalculationResult = {
  birthDate: CalendarDate;
  birthIso: string;
  birthWeekday: number;
  isLeapDayBirthday: boolean;
  asOfDate: CalendarDate;
  asOfIso: string;
  asOfWeekday: number;
  leapDayPolicy: LeapDayPolicy;
  exact: ExactAgeBreakdown;
  cumulative: CumulativeUnits;
  nextBirthday: NextBirthdayInfo;
  milestones: MilestoneEntry[];
  generation: GenerationId;
  westernZodiac: WesternZodiacId;
  chineseZodiac: ChineseZodiacId;
  nearLunarNewYear: boolean;
  planetaryAges: PlanetaryAgeEntry[];
};

export type AgeInput = {
  birthDate: string;
  asOfDate: string;
  leapDayPolicy: LeapDayPolicy;
};

export const MIN_YEAR = 1;
export const MAX_YEAR = 9999;

export const DEFAULT_BIRTH_DATE = '1995-03-15';
export const DEFAULT_AS_OF_DATE = '2026-04-20';
export const LEAP_DEMO_BIRTH_DATE = '2000-02-29';

export const AVG_HEARTBEATS_PER_MINUTE = 72;
export const AVG_BREATHS_PER_MINUTE = 16;
export const BILLION_SECONDS_DAYS = 11574;
export const BILLION_SECONDS_TIME_NOTE = '+01:46:40 UTC';

export const PLANET_ORBITAL_DAYS: ReadonlyArray<{ planet: PlanetId; orbitalDays: number }> = [
  { planet: 'mercury', orbitalDays: 87.969 },
  { planet: 'venus', orbitalDays: 224.701 },
  { planet: 'mars', orbitalDays: 686.98 },
  { planet: 'jupiter', orbitalDays: 4332.589 },
  { planet: 'saturn', orbitalDays: 10759.22 },
];

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const CHINESE_ZODIAC_ORDER: readonly ChineseZodiacId[] = [
  'rat',
  'ox',
  'tiger',
  'rabbit',
  'dragon',
  'snake',
  'horse',
  'goat',
  'monkey',
  'rooster',
  'dog',
  'pig',
];

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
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
  return date.day >= 1 && date.day <= daysInMonth(date.year, date.month);
}

export function formatIsoDate(date: CalendarDate): string {
  const y = String(date.year).padStart(4, '0');
  const m = String(date.month).padStart(2, '0');
  const d = String(date.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(
  raw: string,
  errorCode: AgeErrorCode,
): Result<CalendarDate> {
  const trimmed = raw.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) {
    return { ok: false, error: errorCode };
  }
  const date: CalendarDate = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
  if (!isValidCalendarDate(date)) {
    return { ok: false, error: errorCode };
  }
  return { ok: true, value: date };
}

/**
 * Howard Hinnant's Gregorian civil-to-days algorithm relative to 1970-01-01 (day 0).
 * Completely immune to DST transitions and local timezone offsets.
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
 * Inverse of toEpochDay: converts integer Gregorian epoch day back to CalendarDate.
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

export function todayUtcIso(): string {
  const now = new Date();
  return formatIsoDate({
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
    day: now.getUTCDate(),
  });
}

export function isFeb29(date: CalendarDate): boolean {
  return date.month === 2 && date.day === 29;
}

/**
 * Returns the observed birthday in a given calendar year, applying the Feb 29 policy
 * when the target year is not a leap year.
 */
export function getObservedBirthday(
  birth: CalendarDate,
  targetYear: number,
  leapDayPolicy: LeapDayPolicy,
): { date: CalendarDate; isLeapObserved: boolean } {
  if (isFeb29(birth) && !isLeapYear(targetYear)) {
    if (leapDayPolicy === 'mar-1') {
      return {
        date: { year: targetYear, month: 3, day: 1 },
        isLeapObserved: true,
      };
    }
    return {
      date: { year: targetYear, month: 2, day: 28 },
      isLeapObserved: true,
    };
  }
  return {
    date: { year: targetYear, month: birth.month, day: birth.day },
    isLeapObserved: false,
  };
}

/**
 * Adds a non-negative integer number of calendar months to a birth date using
 * consistent month-end clamping and leap-day observance policy.
 */
function addMonthsAnchor(
  birth: CalendarDate,
  totalMonths: number,
  leapDayPolicy: LeapDayPolicy,
): CalendarDate {
  const rawMonths = birth.year * 12 + (birth.month - 1) + totalMonths;
  const targetYear = Math.floor(rawMonths / 12);
  const targetMonth = (rawMonths % 12) + 1;

  if (isFeb29(birth) && targetMonth === 2 && !isLeapYear(targetYear)) {
    return leapDayPolicy === 'mar-1'
      ? { year: targetYear, month: 3, day: 1 }
      : { year: targetYear, month: 2, day: 28 };
  }

  const maxDay = daysInMonth(targetYear, targetMonth);
  return {
    year: targetYear,
    month: targetMonth,
    day: Math.min(birth.day, maxDay),
  };
}

/**
 * Computes exact completed calendar Years, Months, Days between birth and asOf (birth <= asOf).
 * Uses the monotonic anchor-month method so month-end dates (Jan 31, Mar 31, Feb 29)
 * never produce negative borrowed days.
 */
export function computeExactAge(
  birth: CalendarDate,
  asOf: CalendarDate,
  leapDayPolicy: LeapDayPolicy,
): ExactAgeBreakdown {
  const asOfEpoch = toEpochDay(asOf);
  let totalMonths = (asOf.year - birth.year) * 12 + (asOf.month - birth.month);
  if (totalMonths < 0) totalMonths = 0;

  let anchor = addMonthsAnchor(birth, totalMonths, leapDayPolicy);
  while (totalMonths > 0 && toEpochDay(anchor) > asOfEpoch) {
    totalMonths -= 1;
    anchor = addMonthsAnchor(birth, totalMonths, leapDayPolicy);
  }

  const days = asOfEpoch - toEpochDay(anchor);
  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    days,
  };
}

export function getWesternZodiac(month: number, day: number): WesternZodiacId {
  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return 'aries';
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return 'taurus';
  if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) return 'gemini';
  if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) return 'cancer';
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return 'leo';
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return 'virgo';
  if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) return 'libra';
  if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) return 'scorpio';
  if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) return 'sagittarius';
  if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return 'capricorn';
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return 'aquarius';
  return 'pisces';
}

export function getChineseZodiac(year: number): ChineseZodiacId {
  const idx = (((year - 4) % 12) + 12) % 12;
  return CHINESE_ZODIAC_ORDER[idx];
}

export function isNearLunarNewYear(date: CalendarDate): boolean {
  return date.month === 1 || (date.month === 2 && date.day <= 20);
}

export function getGeneration(year: number): GenerationId {
  if (year <= 1927) return 'greatest';
  if (year <= 1945) return 'silent';
  if (year <= 1964) return 'boomer';
  if (year <= 1980) return 'genX';
  if (year <= 1996) return 'millennial';
  if (year <= 2012) return 'genZ';
  if (year <= 2024) return 'genAlpha';
  return 'genBeta';
}

function makeDayMilestone(
  id: MilestoneId,
  birthEpoch: number,
  asOfEpoch: number,
  dayOffset: number,
  timeNote: string | null = null,
): MilestoneEntry {
  const targetEpoch = birthEpoch + dayOffset;
  const targetDate = fromEpochDay(targetEpoch);
  if (!isValidCalendarDate(targetDate)) {
    return { id, date: null, iso: null, weekday: null, daysFromAsOf: null, timeNote };
  }
  return {
    id,
    date: targetDate,
    iso: formatIsoDate(targetDate),
    weekday: weekdayFromEpochDay(targetEpoch),
    daysFromAsOf: targetEpoch - asOfEpoch,
    timeNote,
  };
}

function addSixMonthsClamped(date: CalendarDate): CalendarDate | null {
  const rawMonths = date.year * 12 + (date.month - 1) + 6;
  const targetYear = Math.floor(rawMonths / 12);
  if (targetYear < MIN_YEAR || targetYear > MAX_YEAR) return null;
  const targetMonth = (rawMonths % 12) + 1;
  const day = Math.min(date.day, daysInMonth(targetYear, targetMonth));
  return { year: targetYear, month: targetMonth, day };
}

function buildNextBirthdayInfo(
  birth: CalendarDate,
  asOf: CalendarDate,
  birthEpoch: number,
  asOfEpoch: number,
  exactYears: number,
  leapDayPolicy: LeapDayPolicy,
): NextBirthdayInfo {
  const thisYearObs = getObservedBirthday(birth, asOf.year, leapDayPolicy);
  const thisYearEpoch = toEpochDay(thisYearObs.date);

  let nextObs: { date: CalendarDate; isLeapObserved: boolean };
  let lastObsDate: CalendarDate;
  let isBirthdayToday = false;

  if (thisYearEpoch === asOfEpoch) {
    nextObs = thisYearObs;
    isBirthdayToday = true;
    if (asOfEpoch === birthEpoch) {
      lastObsDate = birth;
    } else {
      lastObsDate = getObservedBirthday(birth, asOf.year - 1, leapDayPolicy).date;
    }
  } else if (thisYearEpoch > asOfEpoch) {
    nextObs = thisYearObs;
    lastObsDate =
      asOf.year - 1 >= birth.year
        ? getObservedBirthday(birth, asOf.year - 1, leapDayPolicy).date
        : birth;
  } else {
    nextObs = getObservedBirthday(birth, asOf.year + 1, leapDayPolicy);
    lastObsDate = thisYearObs.date;
  }

  const nextEpoch = toEpochDay(nextObs.date);
  const lastEpoch = toEpochDay(lastObsDate);
  const daysRemaining = nextEpoch - asOfEpoch;
  const turningAge = nextObs.date.year - birth.year;

  let yearLengthDays: number;
  let daysIntoYear: number;
  let yearProgressPct: number;

  if (isBirthdayToday) {
    yearLengthDays = Math.max(1, asOfEpoch - lastEpoch);
    daysIntoYear = asOfEpoch === birthEpoch ? 0 : yearLengthDays;
    yearProgressPct = exactYears > 0 ? 100 : 0;
  } else {
    yearLengthDays = Math.max(1, nextEpoch - lastEpoch);
    daysIntoYear = Math.max(0, Math.min(yearLengthDays, asOfEpoch - lastEpoch));
    yearProgressPct = Math.max(0, Math.min(100, (daysIntoYear / yearLengthDays) * 100));
  }

  const forecast: BirthdayForecastEntry[] = [];
  const startYear = isBirthdayToday && asOfEpoch === birthEpoch ? birth.year + 1 : nextObs.date.year;
  for (let i = 0; i < 10; i += 1) {
    const year = startYear + i;
    if (year > MAX_YEAR) break;
    const obs = getObservedBirthday(birth, year, leapDayPolicy);
    const epoch = toEpochDay(obs.date);
    forecast.push({
      ageTurning: year - birth.year,
      date: obs.date,
      iso: formatIsoDate(obs.date),
      weekday: weekdayFromEpochDay(epoch),
      isLeapObserved: obs.isLeapObserved,
    });
  }

  return {
    date: nextObs.date,
    iso: formatIsoDate(nextObs.date),
    weekday: weekdayFromEpochDay(nextEpoch),
    daysRemaining,
    turningAge,
    isBirthdayToday,
    isLeapObserved: nextObs.isLeapObserved,
    lastBirthdayIso: formatIsoDate(lastObsDate),
    yearLengthDays,
    daysIntoYear,
    yearProgressPct,
    forecast,
  };
}

export function calculatePlanetaryAges(
  birthEpoch: number,
  asOfEpoch: number,
  totalDays: number,
): PlanetaryAgeEntry[] {
  return PLANET_ORBITAL_DAYS.map(({ planet, orbitalDays }) => {
    const ageYears = totalDays / orbitalDays;
    const nextOrbitalAge = Math.floor(totalDays / orbitalDays) + 1;
    const nextEpoch = birthEpoch + Math.round(nextOrbitalAge * orbitalDays);
    const nextDate = fromEpochDay(nextEpoch);
    const valid = isValidCalendarDate(nextDate);
    return {
      planet,
      orbitalDays,
      ageYears,
      nextOrbitalAge,
      nextBirthdayIso: valid ? formatIsoDate(nextDate) : null,
      daysUntilNext: valid ? nextEpoch - asOfEpoch : null,
    };
  });
}

export function calculateAge(input: AgeInput): Result<AgeCalculationResult> {
  const birthRes = parseIsoDate(input.birthDate, 'invalidBirthDate');
  if (!birthRes.ok) return birthRes;

  const asOfRes = parseIsoDate(input.asOfDate, 'invalidAsOfDate');
  if (!asOfRes.ok) return asOfRes;

  const birth = birthRes.value;
  const asOf = asOfRes.value;
  const birthEpoch = toEpochDay(birth);
  const asOfEpoch = toEpochDay(asOf);

  if (birthEpoch > asOfEpoch) {
    return { ok: false, error: 'birthDateInFuture' };
  }

  const totalDays = asOfEpoch - birthEpoch;
  const exact = computeExactAge(birth, asOf, input.leapDayPolicy);
  const totalMinutes = totalDays * 1440;

  const cumulative: CumulativeUnits = {
    totalMonths: exact.years * 12 + exact.months,
    totalWeeks: Math.floor(totalDays / 7),
    remainingWeekDays: totalDays % 7,
    totalDays,
    totalHours: totalDays * 24,
    totalMinutes,
    totalSeconds: totalDays * 86400,
    estimatedHeartbeats: Math.round(totalMinutes * AVG_HEARTBEATS_PER_MINUTE),
    estimatedBreaths: Math.round(totalMinutes * AVG_BREATHS_PER_MINUTE),
  };

  const nextBirthday = buildNextBirthdayInfo(
    birth,
    asOf,
    birthEpoch,
    asOfEpoch,
    exact.years,
    input.leapDayPolicy,
  );

  // Half-birthday: 6 months after last birthday; if already passed, 6 months after next birthday
  const lastBdayParsed = parseIsoDate(nextBirthday.lastBirthdayIso, 'dateOutOfRange');
  let halfBirthdayDate: CalendarDate | null = null;
  if (lastBdayParsed.ok) {
    const candidate = addSixMonthsClamped(lastBdayParsed.value);
    if (candidate && toEpochDay(candidate) >= asOfEpoch) {
      halfBirthdayDate = candidate;
    } else if (nextBirthday.date.year <= MAX_YEAR) {
      halfBirthdayDate = addSixMonthsClamped(nextBirthday.date);
    }
  }

  const halfBirthdayEntry: MilestoneEntry = halfBirthdayDate
    ? {
        id: 'halfBirthday',
        date: halfBirthdayDate,
        iso: formatIsoDate(halfBirthdayDate),
        weekday: weekdayFromEpochDay(toEpochDay(halfBirthdayDate)),
        daysFromAsOf: toEpochDay(halfBirthdayDate) - asOfEpoch,
        timeNote: null,
      }
    : {
        id: 'halfBirthday',
        date: null,
        iso: null,
        weekday: null,
        daysFromAsOf: null,
        timeNote: null,
      };

  const milestones: MilestoneEntry[] = [
    makeDayMilestone('days10000', birthEpoch, asOfEpoch, 10000),
    makeDayMilestone('days15000', birthEpoch, asOfEpoch, 15000),
    makeDayMilestone('days20000', birthEpoch, asOfEpoch, 20000),
    makeDayMilestone('days25000', birthEpoch, asOfEpoch, 25000),
    makeDayMilestone('days30000', birthEpoch, asOfEpoch, 30000),
    makeDayMilestone(
      'billionSeconds',
      birthEpoch,
      asOfEpoch,
      BILLION_SECONDS_DAYS,
      BILLION_SECONDS_TIME_NOTE,
    ),
    halfBirthdayEntry,
  ];

  const planetaryAges = calculatePlanetaryAges(birthEpoch, asOfEpoch, totalDays);

  return {
    ok: true,
    value: {
      birthDate: birth,
      birthIso: formatIsoDate(birth),
      birthWeekday: weekdayFromEpochDay(birthEpoch),
      isLeapDayBirthday: isFeb29(birth),
      asOfDate: asOf,
      asOfIso: formatIsoDate(asOf),
      asOfWeekday: weekdayFromEpochDay(asOfEpoch),
      leapDayPolicy: input.leapDayPolicy,
      exact,
      cumulative,
      nextBirthday,
      milestones,
      generation: getGeneration(birth.year),
      westernZodiac: getWesternZodiac(birth.month, birth.day),
      chineseZodiac: getChineseZodiac(birth.year),
      nearLunarNewYear: isNearLunarNewYear(birth),
      planetaryAges,
    },
  };
}
