export type DisplayStyle = 'rings' | 'flip' | 'poster';
export type AccentId = 'indigo' | 'emerald' | 'rose' | 'amber' | 'sky' | 'violet';
export type PresetId = 'new-year' | 'plus-30d' | 'plus-90d' | 'plus-1y';

export type ValidationErrorKey =
  | 'errTitleTooLong'
  | 'errSubtitleTooLong'
  | 'errInvalidDate'
  | 'errInvalidTime'
  | 'errInvalidTimezone'
  | 'errInvalidStartDate'
  | 'errStartAfterTarget';

export type CountdownConfig = {
  title: string;
  subtitle: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  tz: string; // 'local' or IANA timezone
  startDate: string; // '' or YYYY-MM-DD
  style: DisplayStyle;
  accent: AccentId;
  showSeconds: boolean;
  milestoneAlert: boolean;
};

export type AccentPalette = {
  id: AccentId;
  primary: string;
  secondary: string;
  softBg: string;
  track: string;
  badgeText: string;
};

export type TimezoneOption = {
  id: string;
  labelKey: string;
};

export type CountdownBreakdown = {
  mode: 'countdown' | 'elapsed' | 'now';
  targetMs: number;
  nowMs: number;
  diffMs: number;
  signedDiffMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalWeeks: number;
  remainderDaysAfterWeeks: number;
  totalHours: number;
  totalMinutes: number;
  totalSeconds: number;
  workdays: number;
  weekendDays: number;
  progressFraction: number | null;
  ringFractions: {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  };
};

export type ZonedYmdHm = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

export const BOUNDS = {
  maxTitleLength: 100,
  maxSubtitleLength: 180,
  minYear: 1970,
  maxYear: 2100,
} as const;

export const DISPLAY_STYLES: readonly DisplayStyle[] = ['rings', 'flip', 'poster'];
export const ACCENT_IDS: readonly AccentId[] = ['indigo', 'emerald', 'rose', 'amber', 'sky', 'violet'];
export const PRESET_IDS: readonly PresetId[] = ['new-year', 'plus-30d', 'plus-90d', 'plus-1y'];

export const ACCENT_PALETTES: Record<AccentId, AccentPalette> = {
  indigo: {
    id: 'indigo',
    primary: '#4f46e5',
    secondary: '#6366f1',
    softBg: 'rgba(79, 70, 229, 0.11)',
    track: 'rgba(79, 70, 229, 0.18)',
    badgeText: '#4338ca',
  },
  emerald: {
    id: 'emerald',
    primary: '#059669',
    secondary: '#10b981',
    softBg: 'rgba(5, 150, 105, 0.11)',
    track: 'rgba(5, 150, 105, 0.18)',
    badgeText: '#047857',
  },
  rose: {
    id: 'rose',
    primary: '#e11d48',
    secondary: '#f43f5e',
    softBg: 'rgba(225, 29, 72, 0.11)',
    track: 'rgba(225, 29, 72, 0.18)',
    badgeText: '#be123c',
  },
  amber: {
    id: 'amber',
    primary: '#d97706',
    secondary: '#f59e0b',
    softBg: 'rgba(217, 119, 6, 0.12)',
    track: 'rgba(217, 119, 6, 0.2)',
    badgeText: '#b45309',
  },
  sky: {
    id: 'sky',
    primary: '#0284c7',
    secondary: '#0ea5e9',
    softBg: 'rgba(2, 132, 199, 0.11)',
    track: 'rgba(2, 132, 199, 0.18)',
    badgeText: '#0369a1',
  },
  violet: {
    id: 'violet',
    primary: '#7c3aed',
    secondary: '#8b5cf6',
    softBg: 'rgba(124, 58, 237, 0.11)',
    track: 'rgba(124, 58, 237, 0.18)',
    badgeText: '#6d28d9',
  },
};

export const TIMEZONE_OPTIONS: readonly TimezoneOption[] = [
  { id: 'local', labelKey: 'tzLocal' },
  { id: 'UTC', labelKey: 'tzUtc' },
  { id: 'America/New_York', labelKey: 'tzNewYork' },
  { id: 'America/Chicago', labelKey: 'tzChicago' },
  { id: 'America/Los_Angeles', labelKey: 'tzLosAngeles' },
  { id: 'Europe/London', labelKey: 'tzLondon' },
  { id: 'Europe/Paris', labelKey: 'tzParis' },
  { id: 'Europe/Berlin', labelKey: 'tzBerlin' },
  { id: 'Asia/Dubai', labelKey: 'tzDubai' },
  { id: 'Asia/Ho_Chi_Minh', labelKey: 'tzHoChiMinh' },
  { id: 'Asia/Singapore', labelKey: 'tzSingapore' },
  { id: 'Asia/Tokyo', labelKey: 'tzTokyo' },
  { id: 'Asia/Seoul', labelKey: 'tzSeoul' },
  { id: 'Australia/Sydney', labelKey: 'tzSydney' },
];

export const DEFAULT_CONFIG: CountdownConfig = {
  title: '',
  subtitle: '',
  date: '2027-01-01',
  time: '00:00',
  tz: 'UTC',
  startDate: '2026-01-01',
  style: 'rings',
  accent: 'indigo',
  showSeconds: true,
  milestoneAlert: true,
};

const MS_PER_SECOND = 1_000;
const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

export function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export function formatDateYmd(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

export function parseDateYmd(dateStr: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < BOUNDS.minYear || year > BOUNDS.maxYear) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function parseTimeHm(timeStr: string): { hour: number; minute: number } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

export function isValidTimeZone(tz: string): boolean {
  const trimmed = tz.trim();
  if (!trimmed || trimmed.length > 64) return false;
  if (trimmed === 'local' || trimmed === 'UTC') return true;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function getZonedParts(ms: number, tz: string): ZonedYmdHm {
  if (tz === 'UTC') {
    const d = new Date(ms);
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      second: d.getUTCSeconds(),
    };
  }
  if (tz === 'local') {
    const d = new Date(ms);
    return {
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
      hour: d.getHours(),
      minute: d.getMinutes(),
      second: d.getSeconds(),
    };
  }
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(new Date(ms));
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  const hourRaw = map.hour ?? 0;
  return {
    year: map.year ?? 1970,
    month: map.month ?? 1,
    day: map.day ?? 1,
    hour: hourRaw === 24 ? 0 : hourRaw,
    minute: map.minute ?? 0,
    second: map.second ?? 0,
  };
}

/**
 * Converts a wall-clock date/time in the given timezone ('local', 'UTC', or IANA id)
 * to a UTC epoch timestamp in milliseconds. Uses 2-pass offset refinement for DST accuracy.
 */
export function zonedDateTimeToUtcMs(dateStr: string, timeStr: string, tz: string): number | null {
  const date = parseDateYmd(dateStr);
  const time = parseTimeHm(timeStr);
  if (!date || !time || !isValidTimeZone(tz)) return null;

  if (tz === 'UTC') {
    return Date.UTC(date.year, date.month - 1, date.day, time.hour, time.minute, 0, 0);
  }
  if (tz === 'local') {
    return new Date(date.year, date.month - 1, date.day, time.hour, time.minute, 0, 0).getTime();
  }

  const desiredAsUtc = Date.UTC(date.year, date.month - 1, date.day, time.hour, time.minute, 0, 0);
  let guess = desiredAsUtc;
  for (let pass = 0; pass < 2; pass++) {
    const p = getZonedParts(guess, tz);
    const actualAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, 0);
    guess += desiredAsUtc - actualAsUtc;
  }
  return guess;
}

export function validateConfig(config: CountdownConfig): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];
  if (config.title.length > BOUNDS.maxTitleLength) errors.push('errTitleTooLong');
  if (config.subtitle.length > BOUNDS.maxSubtitleLength) errors.push('errSubtitleTooLong');

  const parsedDate = parseDateYmd(config.date);
  if (!parsedDate) errors.push('errInvalidDate');

  const parsedTime = parseTimeHm(config.time);
  if (!parsedTime) errors.push('errInvalidTime');

  if (!isValidTimeZone(config.tz)) errors.push('errInvalidTimezone');

  if (config.startDate.trim() !== '') {
    const parsedStart = parseDateYmd(config.startDate);
    if (!parsedStart) {
      errors.push('errInvalidStartDate');
    } else if (parsedDate && parsedTime && isValidTimeZone(config.tz)) {
      const startMs = zonedDateTimeToUtcMs(config.startDate, '00:00', config.tz);
      const targetMs = zonedDateTimeToUtcMs(config.date, config.time, config.tz);
      if (startMs !== null && targetMs !== null && startMs >= targetMs) {
        errors.push('errStartAfterTarget');
      }
    }
  }
  return errors;
}

/**
 * Counts weekdays (Mon-Fri) and weekend days (Sat-Sun) between two calendar dates
 * in O(1) time. Counts days strictly after the earlier date up to and including the later date.
 */
export function countWorkdaysAndWeekends(
  a: { year: number; month: number; day: number },
  b: { year: number; month: number; day: number },
): { workdays: number; weekendDays: number } {
  const dayA = Math.floor(Date.UTC(a.year, a.month - 1, a.day) / MS_PER_DAY);
  const dayB = Math.floor(Date.UTC(b.year, b.month - 1, b.day) / MS_PER_DAY);
  const startDay = Math.min(dayA, dayB);
  const endDay = Math.max(dayA, dayB);
  const totalDays = endDay - startDay;
  if (totalDays <= 0) return { workdays: 0, weekendDays: 0 };

  const fullWeeks = Math.floor(totalDays / 7);
  let workdays = fullWeeks * 5;
  let weekendDays = fullWeeks * 2;
  const remainder = totalDays % 7;

  for (let i = 1; i <= remainder; i++) {
    const d = new Date((startDay + i) * MS_PER_DAY);
    const dow = d.getUTCDay();
    if (dow === 0 || dow === 6) {
      weekendDays += 1;
    } else {
      workdays += 1;
    }
  }
  return { workdays, weekendDays };
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function computeRingArc(radius: number, fraction: number): { circumference: number; dashOffset: number } {
  const safeRadius = Math.max(0, radius);
  const circumference = 2 * Math.PI * safeRadius;
  const dashOffset = circumference * (1 - clamp01(fraction));
  return { circumference, dashOffset };
}

export function computeBreakdown(config: CountdownConfig, nowMs: number): CountdownBreakdown | null {
  const targetMs = zonedDateTimeToUtcMs(config.date, config.time, config.tz);
  if (targetMs === null || !Number.isFinite(nowMs)) return null;

  const signedDiffMs = targetMs - nowMs;
  const mode: CountdownBreakdown['mode'] =
    Math.abs(signedDiffMs) < MS_PER_SECOND ? 'now' : signedDiffMs > 0 ? 'countdown' : 'elapsed';

  const diffMs = Math.abs(signedDiffMs);
  const totalSeconds = Math.floor(diffMs / MS_PER_SECOND);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(diffMs / MS_PER_MINUTE);
  const minutes = totalMinutes % 60;
  const totalHours = Math.floor(diffMs / MS_PER_HOUR);
  const hours = totalHours % 24;
  const days = Math.floor(diffMs / MS_PER_DAY);
  const totalWeeks = Math.floor(days / 7);
  const remainderDaysAfterWeeks = days % 7;

  const nowParts = getZonedParts(nowMs, config.tz);
  const targetParts = getZonedParts(targetMs, config.tz);
  const { workdays, weekendDays } = countWorkdaysAndWeekends(
    { year: nowParts.year, month: nowParts.month, day: nowParts.day },
    { year: targetParts.year, month: targetParts.month, day: targetParts.day },
  );

  let progressFraction: number | null = null;
  if (config.startDate.trim() !== '') {
    const startMs = zonedDateTimeToUtcMs(config.startDate, '00:00', config.tz);
    if (startMs !== null && targetMs > startMs) {
      progressFraction = clamp01((nowMs - startMs) / (targetMs - startMs));
    }
  }

  const daysRing =
    progressFraction !== null
      ? mode === 'elapsed'
        ? 1
        : clamp01(1 - progressFraction)
      : clamp01(days / 365);

  return {
    mode,
    targetMs,
    nowMs,
    diffMs,
    signedDiffMs,
    days,
    hours,
    minutes,
    seconds,
    totalWeeks,
    remainderDaysAfterWeeks,
    totalHours,
    totalMinutes,
    totalSeconds,
    workdays,
    weekendDays,
    progressFraction,
    ringFractions: {
      days: daysRing,
      hours: clamp01(hours / 24),
      minutes: clamp01(minutes / 60),
      seconds: clamp01(seconds / 60),
    },
  };
}

export function addCalendarDays(
  ymd: { year: number; month: number; day: number },
  deltaDays: number,
): { year: number; month: number; day: number } {
  const d = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day + deltaDays));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

export function buildPresetDateTime(
  presetId: PresetId,
  nowMs: number,
  tz: string,
): { date: string; time: string; startDate: string } {
  const nowParts = getZonedParts(nowMs, tz);
  const startDate = formatDateYmd(nowParts.year, nowParts.month, nowParts.day);
  const baseYmd = { year: nowParts.year, month: nowParts.month, day: nowParts.day };

  if (presetId === 'new-year') {
    const nextYear = Math.min(BOUNDS.maxYear, nowParts.year + 1);
    return {
      date: formatDateYmd(nextYear, 1, 1),
      time: '00:00',
      startDate,
    };
  }
  if (presetId === 'plus-30d') {
    const target = addCalendarDays(baseYmd, 30);
    return { date: formatDateYmd(target.year, target.month, target.day), time: '09:00', startDate };
  }
  if (presetId === 'plus-90d') {
    const target = addCalendarDays(baseYmd, 90);
    return { date: formatDateYmd(target.year, target.month, target.day), time: '09:00', startDate };
  }
  const targetYear = Math.min(BOUNDS.maxYear, nowParts.year + 1);
  // Handle Feb 29 safely when adding 1 year
  const maxDayInMonth = new Date(Date.UTC(targetYear, nowParts.month, 0)).getUTCDate();
  const safeDay = Math.min(nowParts.day, maxDayInMonth);
  return {
    date: formatDateYmd(targetYear, nowParts.month, safeDay),
    time: '09:00',
    startDate,
  };
}

function isDisplayStyle(v: string): v is DisplayStyle {
  return (DISPLAY_STYLES as readonly string[]).includes(v);
}

function isAccentId(v: string): v is AccentId {
  return (ACCENT_IDS as readonly string[]).includes(v);
}

/**
 * Serializes config into a URL hash query string (without leading `#`),
 * ready for `location.origin + location.pathname + '#' + result`.
 */
export function serializeConfigToHash(config: CountdownConfig): string {
  const params = new URLSearchParams();
  if (config.title.trim()) params.set('title', config.title.trim().slice(0, BOUNDS.maxTitleLength));
  if (config.subtitle.trim()) params.set('note', config.subtitle.trim().slice(0, BOUNDS.maxSubtitleLength));
  if (parseDateYmd(config.date)) params.set('date', config.date);
  if (parseTimeHm(config.time)) params.set('time', config.time);
  if (isValidTimeZone(config.tz)) params.set('tz', config.tz);
  if (config.startDate.trim() && parseDateYmd(config.startDate)) params.set('start', config.startDate);
  params.set('style', config.style);
  params.set('accent', config.accent);
  params.set('sec', config.showSeconds ? '1' : '0');
  params.set('alert', config.milestoneAlert ? '1' : '0');
  return params.toString();
}

/**
 * Safely parses URL hash or query parameters into a partial validated CountdownConfig.
 * Returns null if empty or no valid known keys are found.
 */
export function parseConfigFromHash(rawHash: string): Partial<CountdownConfig> | null {
  const cleaned = rawHash.trim().replace(/^[#?]+/, '');
  if (!cleaned) return null;

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(cleaned);
  } catch {
    return null;
  }

  const patch: Partial<CountdownConfig> = {};
  let matched = 0;

  const title = params.get('title');
  if (title !== null) {
    patch.title = title.slice(0, BOUNDS.maxTitleLength);
    matched += 1;
  }

  const note = params.get('note');
  if (note !== null) {
    patch.subtitle = note.slice(0, BOUNDS.maxSubtitleLength);
    matched += 1;
  }

  const date = params.get('date');
  if (date !== null && parseDateYmd(date)) {
    patch.date = date.trim();
    matched += 1;
  }

  const time = params.get('time');
  if (time !== null && parseTimeHm(time)) {
    patch.time = time.trim();
    matched += 1;
  }

  const tz = params.get('tz');
  if (tz !== null && isValidTimeZone(tz)) {
    patch.tz = tz.trim();
    matched += 1;
  }

  const start = params.get('start');
  if (start !== null) {
    if (start.trim() === '' || parseDateYmd(start)) {
      patch.startDate = start.trim();
      matched += 1;
    }
  }

  const style = params.get('style');
  if (style !== null && isDisplayStyle(style)) {
    patch.style = style;
    matched += 1;
  }

  const accent = params.get('accent');
  if (accent !== null && isAccentId(accent)) {
    patch.accent = accent;
    matched += 1;
  }

  const sec = params.get('sec');
  if (sec === '0' || sec === '1') {
    patch.showSeconds = sec === '1';
    matched += 1;
  }

  const alert = params.get('alert');
  if (alert === '0' || alert === '1') {
    patch.milestoneAlert = alert === '1';
    matched += 1;
  }

  return matched > 0 ? patch : null;
}

export function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('\r\n', '\n')
    .replaceAll('\r', '\n')
    .replaceAll('\n', '\\n')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,');
}

function formatIcsUtcStamp(ms: number): string {
  const d = new Date(ms);
  return (
    String(d.getUTCFullYear()).padStart(4, '0') +
    pad2(d.getUTCMonth() + 1) +
    pad2(d.getUTCDate()) +
    'T' +
    pad2(d.getUTCHours()) +
    pad2(d.getUTCMinutes()) +
    pad2(d.getUTCSeconds()) +
    'Z'
  );
}

/**
 * Folds an iCalendar line to at most 75 UTF-8 octets per RFC 5545 Section 3.1.
 */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const maxBytes = 75;
  if (encoder.encode(line).length <= maxBytes) return line;

  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    const limit = chunks.length === 0 ? maxBytes : maxBytes - 1;
    if (currentBytes + chBytes > limit && current.length > 0) {
      chunks.push(current);
      current = ch;
      currentBytes = chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks.join('\r\n ');
}

export function buildIcsFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'event-countdown'}.ics`;
}

export function buildIcsCalendar(
  config: CountdownConfig,
  displayTitle: string,
  nowMs: number,
): string {
  const targetMs = zonedDateTimeToUtcMs(config.date, config.time, config.tz);
  if (targetMs === null) return '';

  const safeTitle = (displayTitle.trim() || 'Event Countdown').slice(0, BOUNDS.maxTitleLength);
  const uidSlug = safeTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24) || 'event';

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RunLumi//Event Countdown Timer//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uidSlug}-${targetMs}@runlumi.app`,
    `DTSTAMP:${formatIcsUtcStamp(nowMs)}`,
    `DTSTART:${formatIcsUtcStamp(targetMs)}`,
    `DTEND:${formatIcsUtcStamp(targetMs + MS_PER_HOUR)}`,
    `SUMMARY:${escapeIcsText(safeTitle)}`,
  ];

  if (config.subtitle.trim()) {
    lines.push(`DESCRIPTION:${escapeIcsText(config.subtitle.trim())}`);
  }

  lines.push('STATUS:CONFIRMED', 'TRANSP:TRANSPARENT', 'END:VEVENT', 'END:VCALENDAR');
  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}

export function getResolvedTimezoneLabel(tz: string): string {
  if (tz === 'UTC') return 'UTC';
  if (tz === 'local') {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
    } catch {
      return 'Local';
    }
  }
  return tz;
}
