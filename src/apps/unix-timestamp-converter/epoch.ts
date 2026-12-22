export type EpochUnit = 'auto' | 's' | 'ms' | 'us' | 'ns';
export type ConcreteEpochUnit = 's' | 'ms' | 'us' | 'ns';
export type ModeId = 'epoch-to-date' | 'date-to-epoch' | 'batch';
export type SnippetLang = 'js' | 'python' | 'go' | 'sql' | 'shell';
export type Y2k38Status = 'safe' | 'at-limit' | 'overflow' | 'underflow';

export const DEFAULT_EPOCH = '1700000000';
export const DEFAULT_DATE_INPUT = '2023-11-14T22:13:20Z';
export const DEFAULT_BATCH_SAMPLE = [
  '0',
  '1000000000',
  '1700000000',
  '1700000000000',
  '1700000000000000',
  '1700000000000000000',
  '-14159020',
  '2147483647',
  '2147483648',
  '2026-01-01T00:00:00Z',
].join('\n');

export const MAX_SINGLE_INPUT_LENGTH = 80;
export const MAX_BATCH_INPUT_LENGTH = 100000;
export const MAX_BATCH_LINES = 200;

export const INT32_MIN = -2147483648n;
export const INT32_MAX = 2147483647n;
export const UINT32_MAX = 4294967295n;
export const JS_DATE_MAX_MS = 8640000000000000n;
export const NS_PER_SECOND = 1000000000n;
export const NS_PER_MS = 1000000n;
export const NS_PER_US = 1000n;
export const SECONDS_PER_DAY = 86400n;

// Safe astronomical bound so calendar formatting remains instant (+/- 999,999,999 years)
const MAX_ABS_SECONDS = 31556952000000000n;

export const WORLD_TIMEZONES: readonly string[] = [
  'UTC',
  'America/New_York',
  'Europe/London',
  'Asia/Ho_Chi_Minh',
  'Asia/Tokyo',
];

export const COMMON_TIMEZONES: readonly string[] = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Moscow',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Bangkok',
  'Asia/Ho_Chi_Minh',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Pacific/Auckland',
];

export type LandmarkId = 'unixEpoch' | 'billion' | 'default1700' | 'y2k38' | 'y2k' | 'moonLanding';

export type LandmarkPreset = {
  id: LandmarkId;
  epoch: string;
  unit: ConcreteEpochUnit;
};

export const LANDMARK_PRESETS: readonly LandmarkPreset[] = [
  { id: 'unixEpoch', epoch: '0', unit: 's' },
  { id: 'billion', epoch: '1000000000', unit: 's' },
  { id: 'default1700', epoch: '1700000000', unit: 's' },
  { id: 'y2k38', epoch: '2147483647', unit: 's' },
  { id: 'y2k', epoch: '946684800', unit: 's' },
  { id: 'moonLanding', epoch: '-14159020', unit: 's' },
];

export const UNIT_OPTIONS: readonly EpochUnit[] = ['auto', 's', 'ms', 'us', 'ns'];
export const SNIPPET_LANGS: readonly SnippetLang[] = ['js', 'python', 'go', 'sql', 'shell'];

export type CalendarParts = {
  year: bigint;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0 = Sunday .. 6 = Saturday
};

export type IsoWeekInfo = {
  weekYear: bigint;
  week: number;
  weekday: number; // 1 = Monday .. 7 = Sunday
};

export type EpochError =
  | { code: 'empty-input' }
  | { code: 'input-too-long' }
  | { code: 'invalid-number' }
  | { code: 'fraction-not-allowed' }
  | { code: 'out-of-range' }
  | { code: 'invalid-date-format' }
  | { code: 'invalid-calendar-date' }
  | { code: 'invalid-timezone-offset' }
  | { code: 'empty-batch' }
  | { code: 'batch-too-long' };

export type EpochConversion = {
  raw: string;
  detectedUnit: ConcreteEpochUnit;
  effectiveUnit: ConcreteEpochUnit;
  seconds: bigint;
  milliseconds: bigint;
  microseconds: bigint;
  nanoseconds: bigint;
  subSecondMs: number;
  subSecondNs: number;
  inJsDateRange: boolean;
  inSafeIntegerMs: boolean;
  calendar: CalendarParts;
  isoUtc: string;
  isoUtcDate: string;
  isoUtcFullNs: string;
  rfc2822Utc: string;
  sqlUtc: string;
  dayOfYear: number;
  isoWeek: IsoWeekInfo;
  isLeapYear: boolean;
  y2k38Status: Y2k38Status;
  fitsInt32: boolean;
  fitsUint32: boolean;
};

export type ConvertEpochResult = { ok: true; value: EpochConversion } | { ok: false; error: EpochError };

export type RelativeDelta = {
  direction: 'past' | 'future' | 'now';
  value: bigint;
  unit: 'second' | 'minute' | 'hour' | 'day' | 'month' | 'year';
};

export type TimeZoneDisplay = {
  timeZone: string;
  formatted: string;
  datePart: string;
  timePart: string;
  offset: string;
  weekday: number;
  valid: boolean;
};

export type WallDateTimeParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  ms: number;
};

export type BatchRow = {
  index: number;
  input: string;
  ok: boolean;
  kind: 'epoch' | 'date';
  unit: ConcreteEpochUnit | null;
  seconds: string;
  milliseconds: string;
  isoUtc: string;
  localFormatted: string;
  y2k38Status: Y2k38Status | null;
  error: EpochError | null;
};

export type BatchResult =
  | {
      ok: true;
      rows: BatchRow[];
      validCount: number;
      errorCount: number;
      totalLines: number;
      truncated: boolean;
    }
  | { ok: false; error: EpochError };

const RFC_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const RFC_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTH_NAME_MAP: Readonly<Record<string, number>> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;
const CUM_DAYS_COMMON = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334] as const;
const CUM_DAYS_LEAP = [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335] as const;

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function pad3(n: number): string {
  return String(n).padStart(3, '0');
}

export function pad9(n: number): string {
  return String(n).padStart(9, '0');
}

export function formatIsoYear(year: bigint): string {
  if (year < 0n) {
    const abs = -year;
    return `-${abs.toString().padStart(6, '0')}`;
  }
  if (year > 9999n) {
    return `+${year.toString().padStart(6, '0')}`;
  }
  return year.toString().padStart(4, '0');
}

export function floorDiv(a: bigint, b: bigint): bigint {
  const q = a / b;
  const r = a % b;
  if (r !== 0n && r < 0n !== b < 0n) {
    return q - 1n;
  }
  return q;
}

export function floorMod(a: bigint, b: bigint): bigint {
  const r = a % b;
  return r < 0n ? r + (b < 0n ? -b : b) : r;
}

export function isLeapYearBigInt(year: bigint): boolean {
  return (year % 4n === 0n && year % 100n !== 0n) || year % 400n === 0n;
}

export function daysInMonthBigInt(year: bigint, month: number): number {
  if (month === 2 && isLeapYearBigInt(year)) return 29;
  return DAYS_IN_MONTH[month - 1] ?? 30;
}

/**
 * Howard Hinnant's civil_from_days: converts days since 1970-01-01 to proleptic Gregorian date.
 * Exact for arbitrarily large BigInt values including negative pre-1970 and year < 0.
 */
export function daysToCivil(zInput: bigint): { year: bigint; month: number; day: number } {
  const z = zInput + 719468n;
  const era = floorDiv(z, 146097n);
  const doe = z - era * 146097n; // [0, 146096]
  const yoe = (doe - doe / 1460n + doe / 36524n - doe / 146096n) / 365n; // [0, 399]
  let y = yoe + era * 400n;
  const doy = doe - (365n * yoe + yoe / 4n - yoe / 100n); // [0, 365]
  const mp = (5n * doy + 2n) / 153n; // [0, 11]
  const d = Number(doy - (153n * mp + 2n) / 5n + 1n); // [1, 31]
  const m = Number(mp < 10n ? mp + 3n : mp - 9n); // [1, 12]
  if (m <= 2) y += 1n;
  return { year: y, month: m, day: d };
}

/**
 * Howard Hinnant's days_from_civil: converts proleptic Gregorian date to days since 1970-01-01.
 */
export function civilToDays(year: bigint, month: number, day: number): bigint {
  const y = month <= 2 ? year - 1n : year;
  const era = floorDiv(y, 400n);
  const yoe = y - era * 400n; // [0, 399]
  const m = BigInt(month);
  const d = BigInt(day);
  const mp = m > 2n ? m - 3n : m + 9n;
  const doy = (153n * mp + 2n) / 5n + d - 1n; // [0, 365]
  const doe = yoe * 365n + yoe / 4n - yoe / 100n + doy; // [0, 146096]
  return era * 146097n + doe - 719468n;
}

export function daysToWeekday(daysSinceEpoch: bigint): number {
  // 1970-01-01 was Thursday (4). Returns 0 = Sun .. 6 = Sat.
  return Number(floorMod(daysSinceEpoch + 4n, 7n));
}

export function epochSecondsToCalendar(seconds: bigint): CalendarParts {
  const days = floorDiv(seconds, SECONDS_PER_DAY);
  const secOfDay = Number(floorMod(seconds, SECONDS_PER_DAY));
  const { year, month, day } = daysToCivil(days);
  const hour = Math.floor(secOfDay / 3600);
  const minute = Math.floor((secOfDay % 3600) / 60);
  const second = secOfDay % 60;
  const weekday = daysToWeekday(days);
  return { year, month, day, hour, minute, second, weekday };
}

export function computeDayOfYear(year: bigint, month: number, day: number): number {
  const cum = isLeapYearBigInt(year) ? CUM_DAYS_LEAP : CUM_DAYS_COMMON;
  return (cum[month - 1] ?? 0) + day;
}

export function computeIsoWeek(year: bigint, month: number, day: number): IsoWeekInfo {
  const days = civilToDays(year, month, day);
  const sundayZero = daysToWeekday(days);
  const isoWeekday = sundayZero === 0 ? 7 : sundayZero; // 1 = Mon .. 7 = Sun
  const thursdayDays = days + BigInt(4 - isoWeekday);
  const thursday = daysToCivil(thursdayDays);
  const jan1OfWeekYear = civilToDays(thursday.year, 1, 1);
  const dayIndex = Number(thursdayDays - jan1OfWeekYear); // 0-based
  const week = Math.floor(dayIndex / 7) + 1;
  return { weekYear: thursday.year, week, weekday: isoWeekday };
}

export function detectEpochUnit(integerDigits: string): ConcreteEpochUnit {
  const trimmed = integerDigits.replace(/^0+/, '');
  const len = trimmed.length === 0 ? 1 : trimmed.length;
  if (len >= 18) return 'ns';
  if (len >= 15) return 'us';
  if (len >= 12) return 'ms';
  return 's';
}

export function getY2k38Status(seconds: bigint): Y2k38Status {
  if (seconds < INT32_MIN) return 'underflow';
  if (seconds === INT32_MAX) return 'at-limit';
  if (seconds > INT32_MAX) return 'overflow';
  return 'safe';
}

function formatUtcIso(cal: CalendarParts, subSecondMs: number): string {
  return `${formatIsoYear(cal.year)}-${pad2(cal.month)}-${pad2(cal.day)}T${pad2(cal.hour)}:${pad2(cal.minute)}:${pad2(cal.second)}.${pad3(subSecondMs)}Z`;
}

function formatUtcIsoFullNs(cal: CalendarParts, subSecondNs: number): string {
  return `${formatIsoYear(cal.year)}-${pad2(cal.month)}-${pad2(cal.day)}T${pad2(cal.hour)}:${pad2(cal.minute)}:${pad2(cal.second)}.${pad9(subSecondNs)}Z`;
}

function formatUtcSql(cal: CalendarParts): string {
  return `${formatIsoYear(cal.year)}-${pad2(cal.month)}-${pad2(cal.day)} ${pad2(cal.hour)}:${pad2(cal.minute)}:${pad2(cal.second)}`;
}

function formatUtcRfc2822(cal: CalendarParts): string {
  const wd = RFC_WEEKDAYS[cal.weekday] ?? 'Thu';
  const mo = RFC_MONTHS[cal.month - 1] ?? 'Jan';
  return `${wd}, ${pad2(cal.day)} ${mo} ${formatIsoYear(cal.year)} ${pad2(cal.hour)}:${pad2(cal.minute)}:${pad2(cal.second)} +0000`;
}

export function buildEpochConversion(
  raw: string,
  nanoseconds: bigint,
  detectedUnit: ConcreteEpochUnit,
  effectiveUnit: ConcreteEpochUnit,
): ConvertEpochResult {
  const seconds = floorDiv(nanoseconds, NS_PER_SECOND);
  if (seconds > MAX_ABS_SECONDS || seconds < -MAX_ABS_SECONDS) {
    return { ok: false, error: { code: 'out-of-range' } };
  }

  const milliseconds = floorDiv(nanoseconds, NS_PER_MS);
  const microseconds = floorDiv(nanoseconds, NS_PER_US);
  const subSecondNs = Number(floorMod(nanoseconds, NS_PER_SECOND));
  const subSecondMs = Math.floor(subSecondNs / 1000000);
  const calendar = epochSecondsToCalendar(seconds);
  const inJsDateRange = milliseconds >= -JS_DATE_MAX_MS && milliseconds <= JS_DATE_MAX_MS;
  const inSafeIntegerMs =
    milliseconds >= BigInt(Number.MIN_SAFE_INTEGER) && milliseconds <= BigInt(Number.MAX_SAFE_INTEGER);

  const yStr = formatIsoYear(calendar.year);
  const isoUtcDate = `${yStr}-${pad2(calendar.month)}-${pad2(calendar.day)}`;

  return {
    ok: true,
    value: {
      raw,
      detectedUnit,
      effectiveUnit,
      seconds,
      milliseconds,
      microseconds,
      nanoseconds,
      subSecondMs,
      subSecondNs,
      inJsDateRange,
      inSafeIntegerMs,
      calendar,
      isoUtc: formatUtcIso(calendar, subSecondMs),
      isoUtcDate,
      isoUtcFullNs: formatUtcIsoFullNs(calendar, subSecondNs),
      rfc2822Utc: formatUtcRfc2822(calendar),
      sqlUtc: formatUtcSql(calendar),
      dayOfYear: computeDayOfYear(calendar.year, calendar.month, calendar.day),
      isoWeek: computeIsoWeek(calendar.year, calendar.month, calendar.day),
      isLeapYear: isLeapYearBigInt(calendar.year),
      y2k38Status: getY2k38Status(seconds),
      fitsInt32: seconds >= INT32_MIN && seconds <= INT32_MAX,
      fitsUint32: seconds >= 0n && seconds <= UINT32_MAX,
    },
  };
}

function unitToScaleNs(unit: ConcreteEpochUnit): bigint {
  switch (unit) {
    case 's':
      return NS_PER_SECOND;
    case 'ms':
      return NS_PER_MS;
    case 'us':
      return NS_PER_US;
    default:
      return 1n;
  }
}

function unitFractionDigits(unit: ConcreteEpochUnit): number {
  switch (unit) {
    case 's':
      return 9;
    case 'ms':
      return 6;
    case 'us':
      return 3;
    default:
      return 0;
  }
}

/**
 * Accepts optional sign, integer digits with optional comma/underscore separators,
 * and optional fractional part (e.g. `1700000000.5` or `1,700,000,000`).
 */
const EPOCH_PATTERN = /^([+-])?(\d+(?:[_,]\d+)*)(?:\.(\d+))?$/;

export function isEpochLikeInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return EPOCH_PATTERN.test(trimmed);
}

export function convertEpochInput(
  rawInput: string,
  unitOverride: EpochUnit = 'auto',
): ConvertEpochResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: { code: 'empty-input' } };
  }
  if (trimmed.length > MAX_SINGLE_INPUT_LENGTH) {
    return { ok: false, error: { code: 'input-too-long' } };
  }

  const match = EPOCH_PATTERN.exec(trimmed);
  if (!match) {
    return { ok: false, error: { code: 'invalid-number' } };
  }

  const signStr = match[1] ?? '+';
  const intCleaned = match[2].replace(/[_,]/g, '');
  const fracStr = match[3] ?? '';

  if (!/^\d+$/.test(intCleaned)) {
    return { ok: false, error: { code: 'invalid-number' } };
  }

  // Detection reads the integer digits, so a fraction does not change the implied unit:
  // 1700000000123.456 is milliseconds with a fractional millisecond.
  const detectedUnit: ConcreteEpochUnit = detectEpochUnit(intCleaned);
  const effectiveUnit: ConcreteEpochUnit = unitOverride === 'auto' ? detectedUnit : unitOverride;

  if (fracStr && effectiveUnit === 'ns') {
    return { ok: false, error: { code: 'fraction-not-allowed' } };
  }

  const scaleNs = unitToScaleNs(effectiveUnit);
  const fracDigitsAllowed = unitFractionDigits(effectiveUnit);
  const intBig = BigInt(intCleaned);
  let absNs = intBig * scaleNs;

  if (fracStr) {
    const padded = fracStr.slice(0, fracDigitsAllowed).padEnd(fracDigitsAllowed, '0');
    absNs += BigInt(padded);
  }

  const nanoseconds = signStr === '-' && absNs !== 0n ? -absNs : absNs;
  return buildEpochConversion(trimmed, nanoseconds, detectedUnit, effectiveUnit);
}

export function resolveSafeTimeZone(tz: string, fallback: string = 'UTC'): string {
  const candidate = tz.trim();
  if (!candidate) return fallback;
  if (candidate.toLowerCase() === 'local') {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      return detected || fallback;
    } catch {
      return fallback;
    }
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate }).format(new Date(0));
    return candidate;
  } catch {
    return fallback;
  }
}

function getNumericDateParts(
  date: Date,
  timeZone: string,
): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = fmt.formatToParts(date);
  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;

  for (const part of parts) {
    const num = Number(part.value);
    if (!Number.isFinite(num)) continue;
    switch (part.type) {
      case 'year':
        year = num;
        break;
      case 'month':
        month = num;
        break;
      case 'day':
        day = num;
        break;
      case 'hour':
        hour = num === 24 ? 0 : num;
        break;
      case 'minute':
        minute = num;
        break;
      case 'second':
        second = num;
        break;
      default:
        break;
    }
  }

  return { year, month, day, hour, minute, second };
}

export function formatOffsetMinutes(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(Math.round(offsetMinutes));
  const hh = Math.floor(abs / 60);
  const mm = abs % 60;
  return `${sign}${pad2(hh)}:${pad2(mm)}`;
}

/** Exact zone offset in milliseconds. Pre-1900 local mean times can include seconds. */
export function getTimeZoneOffsetMs(utcMs: number, timeZone: string): number {
  const parts = getNumericDateParts(new Date(utcMs), timeZone);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const truncatedUtcMs = Math.floor(utcMs / 1000) * 1000;
  return asUtc - truncatedUtcMs;
}

export function getTimeZoneOffsetMinutes(utcMs: number, timeZone: string): number {
  return Math.round(getTimeZoneOffsetMs(utcMs, timeZone) / 60000);
}

export function formatInTimeZone(ms: bigint, timeZone: string): TimeZoneDisplay {
  const safeTz = resolveSafeTimeZone(timeZone);
  if (ms < -JS_DATE_MAX_MS || ms > JS_DATE_MAX_MS) {
    return {
      timeZone: safeTz,
      formatted: '',
      datePart: '',
      timePart: '',
      offset: '',
      weekday: 0,
      valid: false,
    };
  }

  const utcMs = Number(ms);
  const parts = getNumericDateParts(new Date(utcMs), safeTz);
  const offsetMin = getTimeZoneOffsetMinutes(utcMs, safeTz);
  const offset = formatOffsetMinutes(offsetMin);
  const datePart = `${String(parts.year).padStart(4, '0')}-${pad2(parts.month)}-${pad2(parts.day)}`;
  const timePart = `${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}`;
  const weekday = daysToWeekday(civilToDays(BigInt(parts.year), parts.month, parts.day));

  return {
    timeZone: safeTz,
    formatted: `${datePart} ${timePart}`,
    datePart,
    timePart,
    offset,
    weekday,
    valid: true,
  };
}

export function computeRelativeDelta(targetSeconds: bigint, nowSeconds: bigint): RelativeDelta {
  const diff = targetSeconds - nowSeconds;
  if (diff === 0n) {
    return { direction: 'now', value: 0n, unit: 'second' };
  }
  const direction: 'past' | 'future' = diff < 0n ? 'past' : 'future';
  const abs = diff < 0n ? -diff : diff;

  if (abs < 60n) return { direction, value: abs, unit: 'second' };
  if (abs < 3600n) return { direction, value: abs / 60n, unit: 'minute' };
  if (abs < 86400n) return { direction, value: abs / 3600n, unit: 'hour' };
  if (abs < 2592000n) return { direction, value: abs / 86400n, unit: 'day' };
  if (abs < 31536000n) return { direction, value: abs / 2592000n, unit: 'month' };
  return { direction, value: abs / 31536000n, unit: 'year' };
}

function validateCalendarDate(year: bigint, month: number, day: number): boolean {
  if (month < 1 || month > 12) return false;
  const maxDay = daysInMonthBigInt(year, month);
  return day >= 1 && day <= maxDay;
}

const ISO_DATE_PATTERN =
  /^([+-]\d{4,6}|\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?)?(?:\s*(Z|z|([+-])(\d{2}):?(\d{2})?))?$/;

const RFC2822_PATTERN =
  /^(?:[A-Za-z]{3},\s+)?(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?\s+(GMT|UTC|Z|([+-])(\d{2}):?(\d{2}))$/i;

export function parseDateInput(rawInput: string, assumedTimeZone: string = 'UTC'): ConvertEpochResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: { code: 'empty-input' } };
  }
  if (trimmed.length > MAX_SINGLE_INPUT_LENGTH) {
    return { ok: false, error: { code: 'input-too-long' } };
  }

  const isoMatch = ISO_DATE_PATTERN.exec(trimmed);
  if (isoMatch) {
    const year = BigInt(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const hour = isoMatch[4] !== undefined ? Number(isoMatch[4]) : 0;
    const minute = isoMatch[5] !== undefined ? Number(isoMatch[5]) : 0;
    const second = isoMatch[6] !== undefined ? Number(isoMatch[6]) : 0;
    const fracStr = isoMatch[7] ?? '';
    const tzToken = isoMatch[8];

    if (!validateCalendarDate(year, month, day)) {
      return { ok: false, error: { code: 'invalid-calendar-date' } };
    }
    if (hour > 23 || minute > 59 || second > 59) {
      return { ok: false, error: { code: 'invalid-calendar-date' } };
    }

    const nsFrac = fracStr ? BigInt(fracStr.slice(0, 9).padEnd(9, '0')) : 0n;

    if (tzToken) {
      let offsetSeconds = 0n;
      if (tzToken !== 'Z' && tzToken !== 'z') {
        const offSign = isoMatch[9] === '-' ? -1n : 1n;
        const offHour = Number(isoMatch[10] ?? '0');
        const offMin = Number(isoMatch[11] ?? '0');
        if (offHour > 23 || offMin > 59) {
          return { ok: false, error: { code: 'invalid-timezone-offset' } };
        }
        offsetSeconds = offSign * BigInt(offHour * 3600 + offMin * 60);
      }
      const days = civilToDays(year, month, day);
      const totalSeconds =
        days * SECONDS_PER_DAY + BigInt(hour * 3600 + minute * 60 + second) - offsetSeconds;
      return buildEpochConversion(trimmed, totalSeconds * NS_PER_SECOND + nsFrac, 's', 's');
    }

    // No explicit timezone offset -> interpret in assumedTimeZone if within safe JS year range
    const safeTz = resolveSafeTimeZone(assumedTimeZone);
    if (safeTz === 'UTC' || year < -270000n || year > 270000n) {
      const days = civilToDays(year, month, day);
      const totalSeconds = days * SECONDS_PER_DAY + BigInt(hour * 3600 + minute * 60 + second);
      return buildEpochConversion(trimmed, totalSeconds * NS_PER_SECOND + nsFrac, 's', 's');
    }

    const converted = wallPartsToEpochNs(
      {
        year: Number(year),
        month,
        day,
        hour,
        minute,
        second,
        ms: 0,
      },
      safeTz,
    );
    return buildEpochConversion(trimmed, converted + nsFrac, 's', 's');
  }

  const rfcMatch = RFC2822_PATTERN.exec(trimmed);
  if (rfcMatch) {
    const day = Number(rfcMatch[1]);
    const monthName = rfcMatch[2].toLowerCase();
    const month = MONTH_NAME_MAP[monthName];
    const year = BigInt(rfcMatch[3]);
    const hour = Number(rfcMatch[4]);
    const minute = Number(rfcMatch[5]);
    const second = rfcMatch[6] !== undefined ? Number(rfcMatch[6]) : 0;
    const tzSignStr = rfcMatch[8];

    if (!month || !validateCalendarDate(year, month, day)) {
      return { ok: false, error: { code: 'invalid-calendar-date' } };
    }
    if (hour > 23 || minute > 59 || second > 59) {
      return { ok: false, error: { code: 'invalid-calendar-date' } };
    }

    let offsetSeconds = 0n;
    if (tzSignStr) {
      const sign = tzSignStr === '-' ? -1n : 1n;
      const offH = Number(rfcMatch[9] ?? '0');
      const offM = Number(rfcMatch[10] ?? '0');
      if (offH > 23 || offM > 59) {
        return { ok: false, error: { code: 'invalid-timezone-offset' } };
      }
      offsetSeconds = sign * BigInt(offH * 3600 + offM * 60);
    }

    const days = civilToDays(year, month, day);
    const totalSeconds =
      days * SECONDS_PER_DAY + BigInt(hour * 3600 + minute * 60 + second) - offsetSeconds;
    return buildEpochConversion(trimmed, totalSeconds * NS_PER_SECOND, 's', 's');
  }

  return { ok: false, error: { code: 'invalid-date-format' } };
}

/**
 * Converts wall-clock date/time parts in an IANA timezone to exact UTC nanoseconds.
 * Uses two-pass offset convergence to handle DST transitions reliably.
 */
export function wallPartsToEpochNs(parts: WallDateTimeParts, timeZone: string): bigint {
  const safeTz = resolveSafeTimeZone(timeZone);
  const days = civilToDays(BigInt(parts.year), parts.month, parts.day);
  const wallSeconds =
    days * SECONDS_PER_DAY + BigInt(parts.hour * 3600 + parts.minute * 60 + parts.second);
  const wallMs = wallSeconds * 1000n + BigInt(parts.ms);

  if (safeTz === 'UTC' || wallMs < -JS_DATE_MAX_MS || wallMs > JS_DATE_MAX_MS) {
    return wallMs * NS_PER_MS;
  }

  const guessMs = Number(wallMs);
  // Exact millisecond offsets, so historical zones with second-level offsets resolve correctly.
  const offset1 = getTimeZoneOffsetMs(guessMs, safeTz);
  const candidate1 = guessMs - offset1;
  const offset2 = getTimeZoneOffsetMs(candidate1, safeTz);
  const resolvedMs = guessMs - offset2;

  return BigInt(resolvedMs) * NS_PER_MS;
}

export function buildFromWallParts(
  dateValue: string,
  timeValue: string,
  timeZone: string,
): ConvertEpochResult {
  const dMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue.trim());
  const tMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(timeValue.trim());
  if (!dMatch || !tMatch) {
    return { ok: false, error: { code: 'invalid-date-format' } };
  }

  const year = Number(dMatch[1]);
  const month = Number(dMatch[2]);
  const day = Number(dMatch[3]);
  const hour = Number(tMatch[1]);
  const minute = Number(tMatch[2]);
  const second = tMatch[3] !== undefined ? Number(tMatch[3]) : 0;

  if (!validateCalendarDate(BigInt(year), month, day) || hour > 23 || minute > 59 || second > 59) {
    return { ok: false, error: { code: 'invalid-calendar-date' } };
  }

  const ns = wallPartsToEpochNs({ year, month, day, hour, minute, second, ms: 0 }, timeZone);
  const raw = `${dateValue.trim()} ${pad2(hour)}:${pad2(minute)}:${pad2(second)} (${resolveSafeTimeZone(timeZone)})`;
  return buildEpochConversion(raw, ns, 's', 's');
}

export function buildCodeSnippets(
  seconds: bigint,
  milliseconds: bigint,
  isoUtc: string,
): Record<SnippetLang, string> {
  const secStr = seconds.toString();
  const msStr = milliseconds.toString();
  return {
    js: `// JavaScript / TypeScript\nnew Date(${msStr}).toISOString(); // "${isoUtc}"\nMath.floor(Date.parse("${isoUtc}") / 1000); // ${secStr}`,
    python: `# Python 3\nfrom datetime import datetime, timezone\ndatetime.fromtimestamp(${secStr}, tz=timezone.utc).isoformat()\nint(datetime.fromisoformat("${isoUtc.replace('Z', '+00:00')}").timestamp())`,
    go: `// Go\npackage main\nimport "time"\nt := time.Unix(${secStr}, 0).UTC()\n_ = t.Format(time.RFC3339Nano) // "${isoUtc}"`,
    sql: `-- PostgreSQL\nSELECT to_timestamp(${secStr}) AT TIME ZONE 'UTC';\nSELECT EXTRACT(EPOCH FROM TIMESTAMPTZ '${isoUtc}')::bigint;`,
    shell: `# GNU date / macOS date\ndate -u -d @${secStr} +"%Y-%m-%dT%H:%M:%SZ" # Linux\ndate -u -r ${secStr} +"%Y-%m-%dT%H:%M:%SZ" # macOS`,
  };
}

export function groupBigInt(value: bigint): string {
  const str = value.toString();
  const isNeg = str.startsWith('-');
  const digits = isNeg ? str.slice(1) : str;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return isNeg ? `-${grouped}` : grouped;
}

export function convertBatch(
  rawInput: string,
  unitOverride: EpochUnit = 'auto',
  timeZone: string = 'UTC',
): BatchResult {
  if (rawInput.length > MAX_BATCH_INPUT_LENGTH) {
    return { ok: false, error: { code: 'batch-too-long' } };
  }

  const lines = rawInput
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return { ok: false, error: { code: 'empty-batch' } };
  }

  const truncated = lines.length > MAX_BATCH_LINES;
  const slice = truncated ? lines.slice(0, MAX_BATCH_LINES) : lines;
  const safeTz = resolveSafeTimeZone(timeZone);

  const rows: BatchRow[] = [];
  let validCount = 0;
  let errorCount = 0;

  for (let i = 0; i < slice.length; i += 1) {
    const line = slice[i];
    const kind: 'epoch' | 'date' = isEpochLikeInput(line) ? 'epoch' : 'date';
    const res = kind === 'epoch' ? convertEpochInput(line, unitOverride) : parseDateInput(line, safeTz);

    if (!res.ok) {
      errorCount += 1;
      rows.push({
        index: i + 1,
        input: line,
        ok: false,
        kind,
        unit: null,
        seconds: '',
        milliseconds: '',
        isoUtc: '',
        localFormatted: '',
        y2k38Status: null,
        error: res.error,
      });
      continue;
    }

    validCount += 1;
    const tzInfo = formatInTimeZone(res.value.milliseconds, safeTz);
    rows.push({
      index: i + 1,
      input: line,
      ok: true,
      kind,
      unit: res.value.effectiveUnit,
      seconds: res.value.seconds.toString(),
      milliseconds: res.value.milliseconds.toString(),
      isoUtc: res.value.isoUtc,
      localFormatted: tzInfo.valid ? `${tzInfo.formatted} (${tzInfo.offset})` : res.value.isoUtc,
      y2k38Status: res.value.y2k38Status,
      error: null,
    });
  }

  return {
    ok: true,
    rows,
    validCount,
    errorCount,
    totalLines: lines.length,
    truncated,
  };
}

export function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildBatchCsv(rows: readonly BatchRow[], headers: readonly string[]): string {
  const lines: string[] = [headers.map(csvEscape).join(',')];
  for (const row of rows) {
    lines.push(
      [
        String(row.index),
        row.input,
        row.kind,
        row.ok ? 'ok' : 'error',
        row.unit ?? '',
        row.seconds,
        row.milliseconds,
        row.isoUtc,
        row.localFormatted,
        row.y2k38Status ?? '',
      ]
        .map(csvEscape)
        .join(','),
    );
  }
  return lines.join('\n');
}

export function buildBatchJson(rows: readonly BatchRow[]): string {
  const payload = rows.map((row) => ({
    index: row.index,
    input: row.input,
    kind: row.kind,
    ok: row.ok,
    unit: row.unit,
    seconds: row.ok ? row.seconds : null,
    milliseconds: row.ok ? row.milliseconds : null,
    isoUtc: row.ok ? row.isoUtc : null,
    timeZoneValue: row.ok ? row.localFormatted : null,
    y2k38Status: row.y2k38Status,
    error: row.error ? row.error.code : null,
  }));
  return JSON.stringify(payload, null, 2);
}
