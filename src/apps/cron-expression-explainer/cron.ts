export const DEFAULT_EXPRESSION = '0 9 * * 1-5';
export const MAX_EXPRESSION_LENGTH = 256;
export const ALLOWED_RUN_COUNTS = [5, 10, 20, 50] as const;
export type RunCount = (typeof ALLOWED_RUN_COUNTS)[number];

export type CronFieldName = 'minute' | 'hour' | 'dom' | 'month' | 'dow';

export type CronMacro =
  | '@yearly'
  | '@annually'
  | '@monthly'
  | '@weekly'
  | '@daily'
  | '@midnight'
  | '@hourly';

export const CRON_MACROS: Readonly<Record<CronMacro, string>> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

export type PresetId =
  | 'everyMinute'
  | 'every5Min'
  | 'hourly'
  | 'dailyMidnight'
  | 'weekdays9am'
  | 'weeklySun3am'
  | 'monthlyFirst'
  | 'quarterly'
  | 'yearly';

export const PRESETS: ReadonlyArray<{ id: PresetId; expression: string }> = [
  { id: 'everyMinute', expression: '* * * * *' },
  { id: 'every5Min', expression: '*/5 * * * *' },
  { id: 'hourly', expression: '0 * * * *' },
  { id: 'dailyMidnight', expression: '0 0 * * *' },
  { id: 'weekdays9am', expression: '0 9 * * 1-5' },
  { id: 'weeklySun3am', expression: '0 3 * * 0' },
  { id: 'monthlyFirst', expression: '0 0 1 * *' },
  { id: 'quarterly', expression: '0 0 1 */3 *' },
  { id: 'yearly', expression: '0 0 1 1 *' },
];

export const COMMON_TIMEZONES = [
  'UTC',
  'Asia/Ho_Chi_Minh',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Los_Angeles',
] as const;

export type FieldSpec = {
  name: CronFieldName;
  min: number;
  max: number;
  parseMax: number;
  maxStep: number;
  names?: Readonly<Record<string, number>>;
};

const MONTH_NAMES: Readonly<Record<string, number>> = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
};

const DOW_NAMES: Readonly<Record<string, number>> = {
  SUN: 0,
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
};

export const FIELD_SPECS: Readonly<Record<CronFieldName, FieldSpec>> = {
  minute: { name: 'minute', min: 0, max: 59, parseMax: 59, maxStep: 60 },
  hour: { name: 'hour', min: 0, max: 23, parseMax: 23, maxStep: 24 },
  dom: { name: 'dom', min: 1, max: 31, parseMax: 31, maxStep: 31 },
  month: { name: 'month', min: 1, max: 12, parseMax: 12, maxStep: 12, names: MONTH_NAMES },
  dow: { name: 'dow', min: 0, max: 6, parseMax: 7, maxStep: 7, names: DOW_NAMES },
};

export const FIELD_ORDER: readonly CronFieldName[] = ['minute', 'hour', 'dom', 'month', 'dow'];

export type FieldErrorReason =
  | 'empty-segment'
  | 'invalid-value'
  | 'out-of-range'
  | 'reversed-range'
  | 'invalid-step'
  | 'invalid-syntax';

export type CronError =
  | { code: 'empty-expression' }
  | { code: 'expression-too-long' }
  | { code: 'unknown-macro'; macro: string }
  | { code: 'wrong-field-count'; count: number }
  | { code: 'invalid-field'; field: CronFieldName; raw: string; reason: FieldErrorReason }
  | { code: 'invalid-reference-date' };

export type FieldSegmentDescription =
  | { kind: 'any' }
  | { kind: 'everyStep'; step: number }
  | { kind: 'single'; value: number }
  | { kind: 'range'; start: number; end: number }
  | { kind: 'rangeStep'; start: number; end: number; step: number }
  | { kind: 'fromStep'; start: number; step: number };

export type FieldDescription = FieldSegmentDescription | { kind: 'list'; items: FieldSegmentDescription[] };

export type ParsedField = {
  name: CronFieldName;
  raw: string;
  isWildcard: boolean;
  values: number[];
  valueSet: ReadonlySet<number>;
  description: FieldDescription;
};

export type ParsedCron = {
  raw: string;
  normalized: string;
  macro: CronMacro | null;
  fields: Record<CronFieldName, ParsedField>;
  fieldTokens: [string, string, string, string, string];
  domDowOrSemantics: boolean;
};

export type ParseResult =
  | { ok: true; cron: ParsedCron }
  | { ok: false; error: CronError };

export type WallParts = {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  weekday: number; // 0-6 (Sun=0)
};

export type NextRun = {
  index: number;
  timestamp: number;
  iso: string;
  wall: WallParts;
  deltaMs: number;
  deltaFromStartMs: number;
};

export type ScheduleResult =
  | {
      ok: true;
      cron: ParsedCron;
      timeZone: string;
      referenceTimestamp: number;
      runs: NextRun[];
      unreachable: boolean;
      runsIn7Days: number;
    }
  | { ok: false; error: CronError };

export type DurationParts = {
  days: number;
  hours: number;
  minutes: number;
};

const INTEGER_RE = /^\d+$/;
const ALPHA_RE = /^[A-Z]+$/;
const WEEKDAY_SHORT_MAP: Readonly<Record<string, number>> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const dtfCache = new Map<string, Intl.DateTimeFormat>();

function getDateTimeFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = dtfCache.get(timeZone);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
  });
  dtfCache.set(timeZone, formatter);
  return formatter;
}

export function resolveSafeTimeZone(requested: string): string {
  const candidate = requested.trim();
  if (!candidate || candidate.toUpperCase() === 'UTC') return 'UTC';
  if (candidate === 'local') {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) {
        getDateTimeFormatter(detected);
        return detected;
      }
    } catch {
      return 'UTC';
    }
    return 'UTC';
  }
  try {
    getDateTimeFormatter(candidate);
    return candidate;
  } catch {
    return 'UTC';
  }
}

export function getWallParts(timestampMs: number, timeZone: string): WallParts {
  if (timeZone === 'UTC') {
    const d = new Date(timestampMs);
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      weekday: d.getUTCDay(),
    };
  }

  const parts = getDateTimeFormatter(timeZone).formatToParts(new Date(timestampMs));
  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let weekday = 0;

  for (const part of parts) {
    if (part.type === 'year') year = Number(part.value);
    else if (part.type === 'month') month = Number(part.value);
    else if (part.type === 'day') day = Number(part.value);
    else if (part.type === 'hour') hour = Number(part.value) % 24;
    else if (part.type === 'minute') minute = Number(part.value);
    else if (part.type === 'weekday') weekday = WEEKDAY_SHORT_MAP[part.value] ?? 0;
  }

  return { year, month, day, hour, minute, weekday };
}

function wallToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): number | null {
  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  if (timeZone === 'UTC') return targetAsUtc;

  // Iterative offset refinement to handle DST transitions accurately.
  let guess = targetAsUtc;
  for (let i = 0; i < 3; i++) {
    const actual = getWallParts(guess, timeZone);
    const actualAsUtc = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      0,
      0,
    );
    const diff = targetAsUtc - actualAsUtc;
    if (diff === 0) return guess;
    guess += diff;
  }

  // Final check: verify whether the wall-clock time actually exists (DST spring-forward gap).
  const check = getWallParts(guess, timeZone);
  if (
    check.year === year &&
    check.month === month &&
    check.day === day &&
    check.hour === hour &&
    check.minute === minute
  ) {
    return guess;
  }

  return null;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

function weekdayOfDate(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function parseAtom(
  token: string,
  spec: FieldSpec,
): { ok: true; value: number } | { ok: false; reason: FieldErrorReason } {
  const upper = token.toUpperCase();
  if (spec.names && ALPHA_RE.test(upper)) {
    const mapped = spec.names[upper];
    if (mapped === undefined) return { ok: false, reason: 'invalid-value' };
    return { ok: true, value: mapped };
  }
  if (!INTEGER_RE.test(upper)) return { ok: false, reason: 'invalid-value' };
  const num = Number(upper);
  if (!Number.isSafeInteger(num) || num < spec.min || num > spec.parseMax) {
    return { ok: false, reason: 'out-of-range' };
  }
  return { ok: true, value: num };
}

function normalizeValue(value: number, spec: FieldSpec): number {
  if (spec.name === 'dow' && value === 7) return 0;
  return value;
}

function parseField(
  rawInput: string,
  spec: FieldSpec,
): { ok: true; field: ParsedField } | { ok: false; error: CronError } {
  const raw = rawInput.trim();
  const makeError = (reason: FieldErrorReason): { ok: false; error: CronError } => ({
    ok: false,
    error: { code: 'invalid-field', field: spec.name, raw, reason },
  });

  if (!raw) return makeError('empty-segment');

  const segments = raw.split(',');
  const valuesSet = new Set<number>();
  const descriptions: FieldSegmentDescription[] = [];

  for (const segment of segments) {
    if (!segment) return makeError('empty-segment');

    const slashParts = segment.split('/');
    if (slashParts.length > 2) return makeError('invalid-syntax');

    const base = slashParts[0];
    const stepStr = slashParts[1];
    let step: number | null = null;

    if (stepStr !== undefined) {
      if (!INTEGER_RE.test(stepStr)) return makeError('invalid-step');
      step = Number(stepStr);
      if (!Number.isSafeInteger(step) || step < 1 || step > spec.maxStep) {
        return makeError('invalid-step');
      }
    }

    if (base === '*') {
      if (step === null || step === 1) {
        for (let v = spec.min; v <= spec.max; v++) valuesSet.add(v);
        descriptions.push(step === null ? { kind: 'any' } : { kind: 'everyStep', step });
      } else {
        for (let v = spec.min; v <= spec.max; v += step) valuesSet.add(v);
        descriptions.push({ kind: 'everyStep', step });
      }
      continue;
    }

    if (base.includes('-')) {
      const rangeParts = base.split('-');
      if (rangeParts.length !== 2 || !rangeParts[0] || !rangeParts[1]) {
        return makeError('invalid-syntax');
      }
      const startRes = parseAtom(rangeParts[0], spec);
      if (!startRes.ok) return makeError(startRes.reason);
      const endRes = parseAtom(rangeParts[1], spec);
      if (!endRes.ok) return makeError(endRes.reason);

      const start = startRes.value;
      const end = endRes.value;
      if (start > end) return makeError('reversed-range');

      const s = step ?? 1;
      for (let v = start; v <= end; v += s) {
        valuesSet.add(normalizeValue(v, spec));
      }

      const normStart = normalizeValue(start, spec);
      const normEnd = normalizeValue(end, spec);
      descriptions.push(
        step === null
          ? { kind: 'range', start: normStart, end: normEnd }
          : { kind: 'rangeStep', start: normStart, end: normEnd, step },
      );
      continue;
    }

    const atomRes = parseAtom(base, spec);
    if (!atomRes.ok) return makeError(atomRes.reason);
    const val = atomRes.value;

    if (step === null) {
      const norm = normalizeValue(val, spec);
      valuesSet.add(norm);
      descriptions.push({ kind: 'single', value: norm });
    } else {
      for (let v = val; v <= spec.parseMax; v += step) {
        valuesSet.add(normalizeValue(v, spec));
      }
      descriptions.push({ kind: 'fromStep', start: normalizeValue(val, spec), step });
    }
  }

  const values = Array.from(valuesSet).sort((a, b) => a - b);
  const description: FieldDescription =
    descriptions.length === 1 ? descriptions[0] : { kind: 'list', items: descriptions };

  return {
    ok: true,
    field: {
      name: spec.name,
      raw,
      isWildcard: raw === '*',
      values,
      valueSet: valuesSet,
      description,
    },
  };
}

export function parseCronExpression(input: string): ParseResult {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: { code: 'empty-expression' } };
  if (trimmed.length > MAX_EXPRESSION_LENGTH) {
    return { ok: false, error: { code: 'expression-too-long' } };
  }

  let macro: CronMacro | null = null;
  let working = trimmed;

  if (trimmed.startsWith('@')) {
    const parts = trimmed.split(/\s+/);
    const lower = parts[0].toLowerCase();
    const expanded = (CRON_MACROS as Record<string, string | undefined>)[lower];
    if (parts.length !== 1 || !expanded) {
      return { ok: false, error: { code: 'unknown-macro', macro: parts[0] } };
    }
    macro = lower as CronMacro;
    working = expanded;
  }

  const tokens = working.split(/\s+/);
  if (tokens.length !== 5) {
    return { ok: false, error: { code: 'wrong-field-count', count: tokens.length } };
  }

  const minRes = parseField(tokens[0], FIELD_SPECS.minute);
  if (!minRes.ok) return { ok: false, error: minRes.error };

  const hourRes = parseField(tokens[1], FIELD_SPECS.hour);
  if (!hourRes.ok) return { ok: false, error: hourRes.error };

  const domRes = parseField(tokens[2], FIELD_SPECS.dom);
  if (!domRes.ok) return { ok: false, error: domRes.error };

  const monthRes = parseField(tokens[3], FIELD_SPECS.month);
  if (!monthRes.ok) return { ok: false, error: monthRes.error };

  const dowRes = parseField(tokens[4], FIELD_SPECS.dow);
  if (!dowRes.ok) return { ok: false, error: dowRes.error };

  const fields: Record<CronFieldName, ParsedField> = {
    minute: minRes.field,
    hour: hourRes.field,
    dom: domRes.field,
    month: monthRes.field,
    dow: dowRes.field,
  };

  const domDowOrSemantics = !fields.dom.isWildcard && !fields.dow.isWildcard;
  const fieldTokens: [string, string, string, string, string] = [
    tokens[0],
    tokens[1],
    tokens[2],
    tokens[3],
    tokens[4],
  ];

  return {
    ok: true,
    cron: {
      raw: trimmed,
      normalized: fieldTokens.join(' '),
      macro,
      fields,
      fieldTokens,
      domDowOrSemantics,
    },
  };
}

function dayMatches(cron: ParsedCron, year: number, month: number, day: number): boolean {
  const domMatch = cron.fields.dom.valueSet.has(day);
  const weekday = weekdayOfDate(year, month, day);
  const dowMatch = cron.fields.dow.valueSet.has(weekday);
  return cron.domDowOrSemantics ? domMatch || dowMatch : domMatch && dowMatch;
}

function nextGreaterOrEqual(sorted: readonly number[], value: number): number | null {
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i] >= value) return sorted[i];
  }
  return null;
}

function findNextRun(
  cron: ParsedCron,
  afterTimestampMs: number,
  timeZone: string,
  maxYear: number,
): NextRun | null {
  // Move strictly to the next whole minute boundary.
  const baseMs = (Math.floor(afterTimestampMs / 60_000) + 1) * 60_000;
  const start = getWallParts(baseMs, timeZone);

  let year = start.year;
  let month = start.month;
  let day = start.day;
  let hour = start.hour;
  let minute = start.minute;

  const { minute: minField, hour: hourField, month: monthField } = cron.fields;
  let iterations = 0;
  const maxIterations = 200_000;

  while (year <= maxYear && iterations < maxIterations) {
    iterations++;

    const nextMonth = nextGreaterOrEqual(monthField.values, month);
    if (nextMonth === null) {
      year++;
      month = monthField.values[0];
      day = 1;
      hour = 0;
      minute = 0;
      continue;
    }
    if (nextMonth !== month) {
      month = nextMonth;
      day = 1;
      hour = 0;
      minute = 0;
      continue;
    }

    const dim = daysInMonth(year, month);
    if (day > dim) {
      month++;
      if (month > 12) {
        year++;
        month = 1;
      }
      day = 1;
      hour = 0;
      minute = 0;
      continue;
    }

    if (!dayMatches(cron, year, month, day)) {
      day++;
      hour = 0;
      minute = 0;
      continue;
    }

    const nextHour = nextGreaterOrEqual(hourField.values, hour);
    if (nextHour === null) {
      day++;
      hour = 0;
      minute = 0;
      continue;
    }
    if (nextHour !== hour) {
      hour = nextHour;
      minute = 0;
      continue;
    }

    const nextMinute = nextGreaterOrEqual(minField.values, minute);
    if (nextMinute === null) {
      hour++;
      minute = 0;
      continue;
    }
    minute = nextMinute;

    const candidateMs = wallToUtcMs(year, month, day, hour, minute, timeZone);
    if (candidateMs !== null && candidateMs > afterTimestampMs) {
      const wall: WallParts = {
        year,
        month,
        day,
        hour,
        minute,
        weekday: weekdayOfDate(year, month, day),
      };
      return {
        index: 0,
        timestamp: candidateMs,
        iso: new Date(candidateMs).toISOString(),
        wall,
        deltaMs: 0,
        deltaFromStartMs: candidateMs - afterTimestampMs,
      };
    }

    // DST gap or repeated-minute tie: step forward by 1 minute.
    minute++;
    if (minute > 59) {
      minute = 0;
      hour++;
      if (hour > 23) {
        hour = 0;
        day++;
      }
    }
  }

  return null;
}

function countMatchingMinutesInDay(cron: ParsedCron, year: number, month: number, day: number): number {
  if (!cron.fields.month.valueSet.has(month)) return 0;
  if (!dayMatches(cron, year, month, day)) return 0;
  return cron.fields.hour.values.length * cron.fields.minute.values.length;
}

export function countRunsIn7Days(cron: ParsedCron, startMs: number, timeZone: string): number {
  const startFloor = Math.floor(startMs / 60_000) * 60_000;
  const endMs = startFloor + 7 * 24 * 60 * 60 * 1000;
  const firstCandidateMs = startFloor + 60_000;

  const startWall = getWallParts(firstCandidateMs, timeZone);
  const endWall = getWallParts(endMs, timeZone);

  const sameDay = (a: WallParts, b: { year: number; month: number; day: number }): boolean =>
    a.year === b.year && a.month === b.month && a.day === b.day;

  const countPartial = (
    year: number,
    month: number,
    day: number,
    minHour: number,
    minMinute: number,
    maxHour: number,
    maxMinute: number,
  ): number => {
    if (!cron.fields.month.valueSet.has(month)) return 0;
    if (!dayMatches(cron, year, month, day)) return 0;
    let total = 0;
    for (const h of cron.fields.hour.values) {
      if (h < minHour || h > maxHour) continue;
      for (const m of cron.fields.minute.values) {
        if (h === minHour && m < minMinute) continue;
        if (h === maxHour && m > maxMinute) continue;
        total++;
      }
    }
    return total;
  };

  if (sameDay(startWall, endWall)) {
    return countPartial(
      startWall.year,
      startWall.month,
      startWall.day,
      startWall.hour,
      startWall.minute,
      endWall.hour,
      endWall.minute,
    );
  }

  let total = countPartial(
    startWall.year,
    startWall.month,
    startWall.day,
    startWall.hour,
    startWall.minute,
    23,
    59,
  );

  let y = startWall.year;
  let mo = startWall.month;
  let d = startWall.day + 1;
  const advance = () => {
    if (d > daysInMonth(y, mo)) {
      d = 1;
      mo++;
      if (mo > 12) {
        mo = 1;
        y++;
      }
    }
  };
  advance();

  let guard = 0;
  while (guard < 12 && !(y === endWall.year && mo === endWall.month && d === endWall.day)) {
    guard++;
    total += countMatchingMinutesInDay(cron, y, mo, d);
    d++;
    advance();
  }

  total += countPartial(endWall.year, endWall.month, endWall.day, 0, 0, endWall.hour, endWall.minute);
  return total;
}

export function computeCronSchedule(
  expression: string,
  options: {
    referenceDate?: Date | string | number;
    timeZone?: string;
    count?: number;
  } = {},
): ScheduleResult {
  const parsed = parseCronExpression(expression);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const timeZone = resolveSafeTimeZone(options.timeZone ?? 'UTC');
  const rawCount = options.count ?? 10;
  const count = Math.max(1, Math.min(50, Math.floor(rawCount)));

  let refMs: number;
  if (options.referenceDate === undefined) {
    refMs = Date.now();
  } else if (options.referenceDate instanceof Date) {
    refMs = options.referenceDate.getTime();
  } else if (typeof options.referenceDate === 'number') {
    refMs = options.referenceDate;
  } else {
    const trimmedRef = options.referenceDate.trim();
    if (!trimmedRef) return { ok: false, error: { code: 'invalid-reference-date' } };
    // Parse YYYY-MM-DDTHH:mm as wall-clock time in the selected timezone if no offset is provided.
    const naiveMatch = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmedRef);
    if (naiveMatch) {
      const y = Number(naiveMatch[1]);
      const mo = Number(naiveMatch[2]);
      const d = Number(naiveMatch[3]);
      const h = Number(naiveMatch[4]);
      const m = Number(naiveMatch[5]);
      if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo) || h > 23 || m > 59) {
        return { ok: false, error: { code: 'invalid-reference-date' } };
      }
      const resolved = wallToUtcMs(y, mo, d, h, m, timeZone);
      if (resolved === null) {
        // Handle DST gap gracefully by falling back to UTC interpretation.
        refMs = Date.UTC(y, mo - 1, d, h, m, 0, 0);
      } else {
        refMs = resolved;
      }
    } else {
      refMs = Date.parse(trimmedRef);
    }
  }

  if (!Number.isFinite(refMs)) {
    return { ok: false, error: { code: 'invalid-reference-date' } };
  }

  const startYear = getWallParts(refMs, timeZone).year;
  const maxYear = startYear + 100;
  const runs: NextRun[] = [];
  let cursorMs = refMs;
  let unreachable = false;

  for (let i = 0; i < count; i++) {
    const next = findNextRun(parsed.cron, cursorMs, timeZone, maxYear);
    if (!next) {
      unreachable = true;
      break;
    }
    const deltaMs = i === 0 ? next.timestamp - refMs : next.timestamp - cursorMs;
    runs.push({
      ...next,
      index: i + 1,
      deltaMs,
      deltaFromStartMs: next.timestamp - refMs,
    });
    cursorMs = next.timestamp;
  }

  const runsIn7Days = unreachable && runs.length === 0 ? 0 : countRunsIn7Days(parsed.cron, refMs, timeZone);

  return {
    ok: true,
    cron: parsed.cron,
    timeZone,
    referenceTimestamp: refMs,
    runs,
    unreachable,
    runsIn7Days,
  };
}

export function decomposeDuration(ms: number): DurationParts {
  const totalMinutes = Math.max(0, Math.round(ms / 60_000));
  const days = Math.floor(totalMinutes / 1440);
  const remAfterDays = totalMinutes % 1440;
  const hours = Math.floor(remAfterDays / 60);
  const minutes = remAfterDays % 60;
  return { days, hours, minutes };
}

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatWallDateTime(wall: WallParts): string {
  return `${wall.year}-${pad2(wall.month)}-${pad2(wall.day)} ${pad2(wall.hour)}:${pad2(wall.minute)}`;
}

export function formatDateTimeInputValue(timestampMs: number, timeZone: string): string {
  const wall = getWallParts(timestampMs, timeZone);
  return `${wall.year}-${pad2(wall.month)}-${pad2(wall.day)}T${pad2(wall.hour)}:${pad2(wall.minute)}`;
}

export function updateFieldToken(
  currentExpression: string,
  field: CronFieldName,
  newValue: string,
): string {
  const trimmed = currentExpression.trim();
  let tokens: string[];

  if (trimmed.startsWith('@')) {
    const expanded = (CRON_MACROS as Record<string, string | undefined>)[trimmed.toLowerCase()];
    tokens = expanded ? expanded.split(/\s+/) : ['*', '*', '*', '*', '*'];
  } else {
    tokens = trimmed ? trimmed.split(/\s+/) : ['*', '*', '*', '*', '*'];
    while (tokens.length < 5) tokens.push('*');
    if (tokens.length > 5) tokens = tokens.slice(0, 5);
  }

  const idx = FIELD_ORDER.indexOf(field);
  tokens[idx] = newValue.trim() || '*';
  return tokens.join(' ');
}

export function extractFieldTokens(expression: string): [string, string, string, string, string] {
  const trimmed = expression.trim();
  if (trimmed.startsWith('@')) {
    const expanded = (CRON_MACROS as Record<string, string | undefined>)[trimmed.toLowerCase()];
    if (expanded) {
      const parts = expanded.split(/\s+/);
      return [parts[0], parts[1], parts[2], parts[3], parts[4]];
    }
  }
  const parts = trimmed ? trimmed.split(/\s+/) : [];
  return [
    parts[0] ?? '*',
    parts[1] ?? '*',
    parts[2] ?? '*',
    parts[3] ?? '*',
    parts[4] ?? '*',
  ];
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function buildRunsCsv(
  runs: readonly NextRun[],
  timeZone: string,
  weekdayLabels: readonly string[],
  headers: readonly [string, string, string, string, string, string],
  formatDelta: (parts: DurationParts) => string,
): string {
  const lines = [headers.map(csvEscape).join(',')];
  for (const run of runs) {
    const localStr = `${formatWallDateTime(run.wall)} (${timeZone})`;
    const weekday = weekdayLabels[run.wall.weekday] ?? '';
    const deltaSeconds = String(Math.round(run.deltaMs / 1000));
    const deltaHuman = formatDelta(decomposeDuration(run.deltaMs));
    lines.push(
      [String(run.index), run.iso, localStr, weekday, deltaSeconds, deltaHuman]
        .map(csvEscape)
        .join(','),
    );
  }
  return lines.join('\n');
}
