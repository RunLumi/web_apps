export type CityRegion = 'UTC' | 'Americas' | 'Europe' | 'AfricaME' | 'Asia' | 'Oceania';

export type CityEntry = {
  id: string;
  city: string;
  country: string;
  region: CityRegion;
};

export type HourBand = 'core' | 'flex' | 'off';

export type WorkHoursConfig = {
  coreStart: number;
  coreEnd: number;
  flexStart: number;
  flexEnd: number;
};

export type LocalDateTimeParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: string;
  offsetMinutes: number;
  offsetLabel: string;
  abbr: string;
  dayKey: string;
  isDst: boolean;
};

export type ZoneSlotSummary = {
  zoneId: string;
  city: string;
  country: string;
  startLocal: LocalDateTimeParts;
  endLocal: LocalDateTimeParts;
  startDayDiff: number;
  endDayDiff: number;
  band: HourBand;
  startBand: HourBand;
  endBand: HourBand;
  relativeHoursFromHome: number;
  score: number;
};

export type SlotEvaluation = {
  utcMinutes: number;
  utcStartMs: number;
  utcEndMs: number;
  durationMin: number;
  score: number;
  coreCount: number;
  flexCount: number;
  offCount: number;
  totalZones: number;
  zones: ZoneSlotSummary[];
};

export type GridHourCell = {
  utcHour: number;
  utcStartMs: number;
  local: LocalDateTimeParts;
  band: HourBand;
  dayDiff: number;
  isMidnight: boolean;
  isSelectedHour: boolean;
  isInMeetingSpan: boolean;
};

export type GridZoneRow = {
  zoneId: string;
  city: string;
  country: string;
  isHome: boolean;
  offsetMinutes: number;
  offsetLabel: string;
  relativeHoursFromHome: number;
  abbr: string;
  isDst: boolean;
  cells: GridHourCell[];
};

export type OverlapStats = {
  coreAllHours: number;
  awakeAllHours: number;
  bestScore: number;
  bestCoreCount: number;
};

export type ShareState = {
  zones: string[];
  homeZone: string;
  date: string;
  utcMin: number;
  durationMin: number;
  coreStart: number;
  coreEnd: number;
  use24Hour: boolean;
  title: string;
};

export type PlannerErrorCode =
  | 'INVALID_DATE'
  | 'INVALID_ZONE'
  | 'INVALID_TIME'
  | 'INVALID_DURATION'
  | 'INVALID_WORK_HOURS'
  | 'TOO_MANY_ZONES'
  | 'EMPTY_ZONES'
  | 'DUPLICATE_ZONE';

export type Result<T> = { ok: true; value: T } | { ok: false; error: PlannerErrorCode };

export const MIN_ZONES = 1;
export const MAX_ZONES = 10;
export const MIN_YEAR = 1970;
export const MAX_YEAR = 2100;
export const MAX_TITLE_LENGTH = 80;
export const MINUTES_PER_DAY = 1440;
export const MS_PER_MINUTE = 60_000;
export const MS_PER_HOUR = 3_600_000;
export const MS_PER_DAY = 86_400_000;

export const DEFAULT_DATE = '2026-06-15';
export const DEFAULT_UTC_MIN = 840; // 14:00 UTC
export const DEFAULT_DURATION_MIN = 60;
export const DEFAULT_STEP_MIN = 30;
export const DEFAULT_WORK_START = 9;
export const DEFAULT_WORK_END = 17;
export const DEFAULT_FLEX_START = 7;
export const DEFAULT_FLEX_END = 21;

export const DEFAULT_ZONE_IDS: readonly string[] = [
  'America/Los_Angeles',
  'America/New_York',
  'Europe/London',
  'Asia/Ho_Chi_Minh',
];

export const DURATION_OPTIONS: readonly number[] = [30, 45, 60, 90, 120];
export const STEP_OPTIONS: readonly number[] = [15, 30, 60];

export const CURATED_CITIES: readonly CityEntry[] = [
  { id: 'UTC', city: 'UTC', country: 'UTC', region: 'UTC' },
  { id: 'Pacific/Honolulu', city: 'Honolulu', country: 'US', region: 'Americas' },
  { id: 'America/Anchorage', city: 'Anchorage', country: 'US', region: 'Americas' },
  { id: 'America/Los_Angeles', city: 'San Francisco', country: 'US', region: 'Americas' },
  { id: 'America/Denver', city: 'Denver', country: 'US', region: 'Americas' },
  { id: 'America/Phoenix', city: 'Phoenix', country: 'US', region: 'Americas' },
  { id: 'America/Chicago', city: 'Chicago', country: 'US', region: 'Americas' },
  { id: 'America/Mexico_City', city: 'Mexico City', country: 'MX', region: 'Americas' },
  { id: 'America/Toronto', city: 'Toronto', country: 'CA', region: 'Americas' },
  { id: 'America/New_York', city: 'New York', country: 'US', region: 'Americas' },
  { id: 'America/Bogota', city: 'Bogota', country: 'CO', region: 'Americas' },
  { id: 'America/Halifax', city: 'Halifax', country: 'CA', region: 'Americas' },
  { id: 'America/Santiago', city: 'Santiago', country: 'CL', region: 'Americas' },
  { id: 'America/Sao_Paulo', city: 'Sao Paulo', country: 'BR', region: 'Americas' },
  {
    id: 'America/Argentina/Buenos_Aires',
    city: 'Buenos Aires',
    country: 'AR',
    region: 'Americas',
  },
  { id: 'Europe/Dublin', city: 'Dublin', country: 'IE', region: 'Europe' },
  { id: 'Europe/Lisbon', city: 'Lisbon', country: 'PT', region: 'Europe' },
  { id: 'Europe/London', city: 'London', country: 'GB', region: 'Europe' },
  { id: 'Europe/Amsterdam', city: 'Amsterdam', country: 'NL', region: 'Europe' },
  { id: 'Europe/Paris', city: 'Paris', country: 'FR', region: 'Europe' },
  { id: 'Europe/Madrid', city: 'Madrid', country: 'ES', region: 'Europe' },
  { id: 'Europe/Berlin', city: 'Berlin', country: 'DE', region: 'Europe' },
  { id: 'Europe/Zurich', city: 'Zurich', country: 'CH', region: 'Europe' },
  { id: 'Europe/Rome', city: 'Rome', country: 'IT', region: 'Europe' },
  { id: 'Europe/Stockholm', city: 'Stockholm', country: 'SE', region: 'Europe' },
  { id: 'Europe/Warsaw', city: 'Warsaw', country: 'PL', region: 'Europe' },
  { id: 'Europe/Athens', city: 'Athens', country: 'GR', region: 'Europe' },
  { id: 'Europe/Istanbul', city: 'Istanbul', country: 'TR', region: 'Europe' },
  { id: 'Africa/Lagos', city: 'Lagos', country: 'NG', region: 'AfricaME' },
  { id: 'Africa/Cairo', city: 'Cairo', country: 'EG', region: 'AfricaME' },
  { id: 'Africa/Johannesburg', city: 'Johannesburg', country: 'ZA', region: 'AfricaME' },
  { id: 'Asia/Riyadh', city: 'Riyadh', country: 'SA', region: 'AfricaME' },
  { id: 'Asia/Dubai', city: 'Dubai', country: 'AE', region: 'AfricaME' },
  { id: 'Asia/Karachi', city: 'Karachi', country: 'PK', region: 'Asia' },
  { id: 'Asia/Kolkata', city: 'Mumbai', country: 'IN', region: 'Asia' },
  { id: 'Asia/Kathmandu', city: 'Kathmandu', country: 'NP', region: 'Asia' },
  { id: 'Asia/Dhaka', city: 'Dhaka', country: 'BD', region: 'Asia' },
  { id: 'Asia/Bangkok', city: 'Bangkok', country: 'TH', region: 'Asia' },
  { id: 'Asia/Ho_Chi_Minh', city: 'Ho Chi Minh City', country: 'VN', region: 'Asia' },
  { id: 'Asia/Jakarta', city: 'Jakarta', country: 'ID', region: 'Asia' },
  { id: 'Asia/Singapore', city: 'Singapore', country: 'SG', region: 'Asia' },
  { id: 'Asia/Hong_Kong', city: 'Hong Kong', country: 'HK', region: 'Asia' },
  { id: 'Asia/Shanghai', city: 'Shanghai', country: 'CN', region: 'Asia' },
  { id: 'Asia/Taipei', city: 'Taipei', country: 'TW', region: 'Asia' },
  { id: 'Asia/Seoul', city: 'Seoul', country: 'KR', region: 'Asia' },
  { id: 'Asia/Tokyo', city: 'Tokyo', country: 'JP', region: 'Asia' },
  { id: 'Australia/Perth', city: 'Perth', country: 'AU', region: 'Oceania' },
  { id: 'Australia/Sydney', city: 'Sydney', country: 'AU', region: 'Oceania' },
  { id: 'Australia/Melbourne', city: 'Melbourne', country: 'AU', region: 'Oceania' },
  { id: 'Pacific/Auckland', city: 'Auckland', country: 'NZ', region: 'Oceania' },
];

const CITY_MAP: ReadonlyMap<string, CityEntry> = new Map(
  CURATED_CITIES.map((entry) => [entry.id, entry]),
);

const VALID_ZONE_CACHE = new Map<string, boolean>();
const FORMATTER_CACHE = new Map<string, Intl.DateTimeFormat>();

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

function getFormatter(zoneId: string): Intl.DateTimeFormat {
  const existing = FORMATTER_CACHE.get(zoneId);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: zoneId,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    timeZoneName: 'short',
  });
  FORMATTER_CACHE.set(zoneId, formatter);
  return formatter;
}

export function isValidTimeZone(zoneId: string): boolean {
  const trimmed = zoneId.trim();
  if (!trimmed || trimmed.length > 64) return false;
  const cached = VALID_ZONE_CACHE.get(trimmed);
  if (cached !== undefined) return cached;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: trimmed });
    VALID_ZONE_CACHE.set(trimmed, true);
    return true;
  } catch {
    VALID_ZONE_CACHE.set(trimmed, false);
    return false;
  }
}

export function getCityEntry(zoneId: string): CityEntry {
  const found = CITY_MAP.get(zoneId);
  if (found) return found;
  const parts = zoneId.split('/');
  const rawCity = parts[parts.length - 1] ?? zoneId;
  return {
    id: zoneId,
    city: rawCity.replaceAll('_', ' '),
    country: parts[0] ?? 'IANA',
    region: zoneId === 'UTC' ? 'UTC' : 'Europe',
  };
}

export function getCityDisplayLabel(zoneId: string): string {
  return getCityEntry(zoneId).city;
}

export function searchCities(
  query: string,
  excludeIds: readonly string[] = [],
  region: CityRegion | 'ALL' = 'ALL',
): CityEntry[] {
  const excluded = new Set(excludeIds);
  const needle = query.trim().toLowerCase();
  const out: CityEntry[] = [];
  for (const entry of CURATED_CITIES) {
    if (excluded.has(entry.id)) continue;
    if (region !== 'ALL' && entry.region !== region) continue;
    if (needle) {
      const hay = `${entry.city} ${entry.country} ${entry.id} ${entry.region}`.toLowerCase();
      if (!hay.includes(needle)) continue;
    }
    out.push(entry);
  }
  return out;
}

export function parseIsoDateToUtcMs(dateStr: string): Result<number> {
  const trimmed = dateStr.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return { ok: false, error: 'INVALID_DATE' };
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12 || day < 1 || day > 31) {
    return { ok: false, error: 'INVALID_DATE' };
  }
  const ms = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return { ok: false, error: 'INVALID_DATE' };
  }
  return { ok: true, value: ms };
}

export function isValidIsoDate(dateStr: string): boolean {
  return parseIsoDateToUtcMs(dateStr).ok;
}

export function formatDayKey(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

export function dayDiffFromDate(refDateStr: string, localDayKey: string): number {
  const ref = parseIsoDateToUtcMs(refDateStr);
  const local = parseIsoDateToUtcMs(localDayKey);
  if (!ref.ok || !local.ok) return 0;
  return Math.round((local.value - ref.value) / MS_PER_DAY);
}

export function formatOffsetLabel(offsetMinutes: number): string {
  if (offsetMinutes === 0) return 'UTC+0';
  const sign = offsetMinutes > 0 ? '+' : '-';
  const absMin = Math.abs(offsetMinutes);
  const hours = Math.floor(absMin / 60);
  const mins = absMin % 60;
  if (mins === 0) return `UTC${sign}${hours}`;
  return `UTC${sign}${hours}:${pad2(mins)}`;
}

export function formatRelativeOffsetHours(hoursDiff: number): string {
  if (Math.abs(hoursDiff) < 0.001) return '0h';
  const sign = hoursDiff > 0 ? '+' : '-';
  const abs = Math.abs(hoursDiff);
  if (Number.isInteger(abs)) return `${sign}${abs}h`;
  return `${sign}${Number(abs.toFixed(2))}h`;
}

function getRawLocalOffsetMinutes(utcMs: number, zoneId: string): number {
  const formatter = getFormatter(zoneId);
  const parts = formatter.formatToParts(new Date(utcMs));
  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  for (const part of parts) {
    if (part.type === 'year') year = Number(part.value);
    else if (part.type === 'month') month = Number(part.value);
    else if (part.type === 'day') day = Number(part.value);
    else if (part.type === 'hour') hour = Number(part.value) % 24;
    else if (part.type === 'minute') minute = Number(part.value);
  }
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const roundedUtc = Math.floor(utcMs / MS_PER_MINUTE) * MS_PER_MINUTE;
  return Math.round((asUtc - roundedUtc) / MS_PER_MINUTE);
}

export function isDstAt(utcMs: number, zoneId: string): boolean {
  const year = new Date(utcMs).getUTCFullYear();
  const janOffset = getRawLocalOffsetMinutes(Date.UTC(year, 0, 1, 12, 0, 0), zoneId);
  const julOffset = getRawLocalOffsetMinutes(Date.UTC(year, 6, 1, 12, 0, 0), zoneId);
  if (janOffset === julOffset) return false;
  const currentOffset = getRawLocalOffsetMinutes(utcMs, zoneId);
  const standardOffset = Math.min(janOffset, julOffset);
  return currentOffset > standardOffset;
}

export function getLocalParts(utcMs: number, zoneId: string): LocalDateTimeParts {
  const formatter = getFormatter(zoneId);
  const parts = formatter.formatToParts(new Date(utcMs));
  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let weekday = '';
  let abbr = '';
  for (const part of parts) {
    if (part.type === 'year') year = Number(part.value);
    else if (part.type === 'month') month = Number(part.value);
    else if (part.type === 'day') day = Number(part.value);
    else if (part.type === 'hour') hour = Number(part.value) % 24;
    else if (part.type === 'minute') minute = Number(part.value);
    else if (part.type === 'weekday') weekday = part.value;
    else if (part.type === 'timeZoneName') abbr = part.value;
  }
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const roundedUtc = Math.floor(utcMs / MS_PER_MINUTE) * MS_PER_MINUTE;
  const offsetMinutes = Math.round((asUtc - roundedUtc) / MS_PER_MINUTE);
  return {
    year,
    month,
    day,
    hour,
    minute,
    weekday,
    offsetMinutes,
    offsetLabel: formatOffsetLabel(offsetMinutes),
    abbr: abbr || formatOffsetLabel(offsetMinutes),
    dayKey: formatDayKey(year, month, day),
    isDst: isDstAt(utcMs, zoneId),
  };
}

export function formatClockTime(
  hour: number,
  minute: number,
  use24Hour: boolean = true,
): string {
  const safeHour = ((Math.floor(hour) % 24) + 24) % 24;
  const safeMin = ((Math.floor(minute) % 60) + 60) % 60;
  if (use24Hour) {
    return `${pad2(safeHour)}:${pad2(safeMin)}`;
  }
  const suffix = safeHour >= 12 ? 'PM' : 'AM';
  const h12 = safeHour % 12 === 0 ? 12 : safeHour % 12;
  return `${h12}:${pad2(safeMin)} ${suffix}`;
}

export function formatUtcMinutes(utcMinutes: number, use24Hour: boolean = true): string {
  const wrapped = ((Math.floor(utcMinutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return formatClockTime(Math.floor(wrapped / 60), wrapped % 60, use24Hour);
}

export function formatHourTick(hour: number, use24Hour: boolean = true): string {
  const safeHour = ((Math.floor(hour) % 24) + 24) % 24;
  if (use24Hour) return pad2(safeHour);
  if (safeHour === 0) return '12a';
  if (safeHour < 12) return `${safeHour}a`;
  if (safeHour === 12) return '12p';
  return `${safeHour - 12}p`;
}

export function validateWorkHours(config: WorkHoursConfig): Result<WorkHoursConfig> {
  const { coreStart, coreEnd, flexStart, flexEnd } = config;
  if (
    !Number.isInteger(coreStart) ||
    !Number.isInteger(coreEnd) ||
    !Number.isInteger(flexStart) ||
    !Number.isInteger(flexEnd) ||
    flexStart < 0 ||
    flexEnd > 24 ||
    flexStart > coreStart ||
    coreStart >= coreEnd ||
    coreEnd > flexEnd
  ) {
    return { ok: false, error: 'INVALID_WORK_HOURS' };
  }
  return { ok: true, value: { coreStart, coreEnd, flexStart, flexEnd } };
}

export function makeWorkHoursConfig(
  coreStart: number = DEFAULT_WORK_START,
  coreEnd: number = DEFAULT_WORK_END,
): WorkHoursConfig {
  const flexStart = Math.max(0, Math.min(DEFAULT_FLEX_START, coreStart));
  const flexEnd = Math.min(24, Math.max(DEFAULT_FLEX_END, coreEnd));
  return { coreStart, coreEnd, flexStart, flexEnd };
}

export function classifyLocalMinute(
  localMinuteOfDay: number,
  work: WorkHoursConfig = makeWorkHoursConfig(),
): HourBand {
  const m = ((Math.floor(localMinuteOfDay) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  if (m >= work.coreStart * 60 && m < work.coreEnd * 60) return 'core';
  if (
    (m >= work.flexStart * 60 && m < work.coreStart * 60) ||
    (m >= work.coreEnd * 60 && m < work.flexEnd * 60)
  ) {
    return 'flex';
  }
  return 'off';
}

function bandWeight(band: HourBand): number {
  if (band === 'core') return 100;
  if (band === 'flex') return 55;
  return 0;
}

function worstBand(a: HourBand, b: HourBand): HourBand {
  if (a === 'off' || b === 'off') return 'off';
  if (a === 'flex' || b === 'flex') return 'flex';
  return 'core';
}

function computeZoneIntervalScore(
  utcStartMs: number,
  durationMin: number,
  zoneId: string,
  work: WorkHoursConfig,
): { startBand: HourBand; endBand: HourBand; band: HourBand; score: number } {
  const startLocal = getLocalParts(utcStartMs, zoneId);
  const endLocal = getLocalParts(utcStartMs + (durationMin - 1) * MS_PER_MINUTE, zoneId);
  const startMin = startLocal.hour * 60 + startLocal.minute;
  const endMin = endLocal.hour * 60 + endLocal.minute;

  const startBand = classifyLocalMinute(startMin, work);
  const endBand = classifyLocalMinute(endMin, work);
  const band = worstBand(startBand, endBand);

  // Sample exact average across 15-min slices (or finer if duration < 15)
  const sampleCount = Math.max(1, Math.min(durationMin, Math.ceil(durationMin / 15)));
  let totalWeight = 0;
  for (let i = 0; i < sampleCount; i++) {
    const offsetMin = Math.floor((i * durationMin) / sampleCount);
    const local = getLocalParts(utcStartMs + offsetMin * MS_PER_MINUTE, zoneId);
    totalWeight += bandWeight(classifyLocalMinute(local.hour * 60 + local.minute, work));
  }
  return {
    startBand,
    endBand,
    band,
    score: Math.round(totalWeight / sampleCount),
  };
}

export function evaluateMeetingSlot(
  dateStr: string,
  utcMinutes: number,
  durationMin: number,
  zoneIds: readonly string[],
  homeZoneId: string,
  work: WorkHoursConfig = makeWorkHoursConfig(),
): Result<SlotEvaluation> {
  const baseDate = parseIsoDateToUtcMs(dateStr);
  if (!baseDate.ok) return baseDate;
  if (!Number.isFinite(utcMinutes) || utcMinutes < 0 || utcMinutes >= MINUTES_PER_DAY) {
    return { ok: false, error: 'INVALID_TIME' };
  }
  if (!Number.isInteger(durationMin) || durationMin < 15 || durationMin > 480) {
    return { ok: false, error: 'INVALID_DURATION' };
  }
  if (zoneIds.length < MIN_ZONES) return { ok: false, error: 'EMPTY_ZONES' };
  if (zoneIds.length > MAX_ZONES) return { ok: false, error: 'TOO_MANY_ZONES' };
  for (const zoneId of zoneIds) {
    if (!isValidTimeZone(zoneId)) return { ok: false, error: 'INVALID_ZONE' };
  }
  const workCheck = validateWorkHours(work);
  if (!workCheck.ok) return workCheck;

  const utcStartMs = baseDate.value + Math.floor(utcMinutes) * MS_PER_MINUTE;
  const utcEndMs = utcStartMs + durationMin * MS_PER_MINUTE;
  const resolvedHome =
    zoneIds.includes(homeZoneId) && isValidTimeZone(homeZoneId) ? homeZoneId : zoneIds[0]!;
  const homeParts = getLocalParts(utcStartMs, resolvedHome);

  const zones: ZoneSlotSummary[] = [];
  let coreCount = 0;
  let flexCount = 0;
  let offCount = 0;
  let totalScore = 0;

  for (const zoneId of zoneIds) {
    const entry = getCityEntry(zoneId);
    const startLocal = getLocalParts(utcStartMs, zoneId);
    const endLocal = getLocalParts(utcEndMs, zoneId);
    const interval = computeZoneIntervalScore(utcStartMs, durationMin, zoneId, work);

    if (interval.band === 'core') coreCount += 1;
    else if (interval.band === 'flex') flexCount += 1;
    else offCount += 1;

    totalScore += interval.score;

    zones.push({
      zoneId,
      city: entry.city,
      country: entry.country,
      startLocal,
      endLocal,
      startDayDiff: dayDiffFromDate(dateStr, startLocal.dayKey),
      endDayDiff: dayDiffFromDate(dateStr, endLocal.dayKey),
      band: interval.band,
      startBand: interval.startBand,
      endBand: interval.endBand,
      relativeHoursFromHome: (startLocal.offsetMinutes - homeParts.offsetMinutes) / 60,
      score: interval.score,
    });
  }

  return {
    ok: true,
    value: {
      utcMinutes: Math.floor(utcMinutes),
      utcStartMs,
      utcEndMs,
      durationMin,
      score: Math.round(totalScore / zoneIds.length),
      coreCount,
      flexCount,
      offCount,
      totalZones: zoneIds.length,
      zones,
    },
  };
}

function middayDistance(slot: SlotEvaluation): number {
  let maxDist = 0;
  for (const z of slot.zones) {
    const localMid = z.startLocal.hour + z.startLocal.minute / 60 + slot.durationMin / 120;
    const dist = Math.abs(localMid - 13);
    if (dist > maxDist) maxDist = dist;
  }
  return maxDist;
}

export function findBestWindows(
  dateStr: string,
  durationMin: number,
  zoneIds: readonly string[],
  homeZoneId: string,
  work: WorkHoursConfig = makeWorkHoursConfig(),
  stepMin: number = DEFAULT_STEP_MIN,
  limit: number = 5,
): Result<SlotEvaluation[]> {
  const safeStep = stepMin === 15 || stepMin === 30 || stepMin === 60 ? stepMin : DEFAULT_STEP_MIN;
  const candidates: SlotEvaluation[] = [];

  for (let m = 0; m < MINUTES_PER_DAY; m += safeStep) {
    const evaluated = evaluateMeetingSlot(dateStr, m, durationMin, zoneIds, homeZoneId, work);
    if (!evaluated.ok) return evaluated;
    candidates.push(evaluated.value);
  }

  candidates.sort((a, b) => {
    if (b.coreCount !== a.coreCount) return b.coreCount - a.coreCount;
    const aAwake = a.coreCount + a.flexCount;
    const bAwake = b.coreCount + b.flexCount;
    if (bAwake !== aAwake) return bAwake - aAwake;
    if (b.score !== a.score) return b.score - a.score;
    const aDist = middayDistance(a);
    const bDist = middayDistance(b);
    if (Math.abs(aDist - bDist) > 0.01) return aDist - bDist;
    return a.utcMinutes - b.utcMinutes;
  });

  const picked: SlotEvaluation[] = [];
  const minGap = Math.max(60, Math.min(durationMin, 60));

  for (const candidate of candidates) {
    if (picked.length >= limit) break;
    const tooClose = picked.some((existing) => {
      const diff = Math.abs(existing.utcMinutes - candidate.utcMinutes);
      return Math.min(diff, MINUTES_PER_DAY - diff) < minGap;
    });
    if (!tooClose) picked.push(candidate);
  }

  return { ok: true, value: picked };
}

export function computeOverlapStats(
  dateStr: string,
  durationMin: number,
  zoneIds: readonly string[],
  homeZoneId: string,
  work: WorkHoursConfig = makeWorkHoursConfig(),
): Result<OverlapStats> {
  const baseDate = parseIsoDateToUtcMs(dateStr);
  if (!baseDate.ok) return baseDate;
  if (zoneIds.length < MIN_ZONES) return { ok: false, error: 'EMPTY_ZONES' };
  if (zoneIds.length > MAX_ZONES) return { ok: false, error: 'TOO_MANY_ZONES' };
  for (const zoneId of zoneIds) {
    if (!isValidTimeZone(zoneId)) return { ok: false, error: 'INVALID_ZONE' };
  }
  const workCheck = validateWorkHours(work);
  if (!workCheck.ok) return workCheck;

  let coreQuarters = 0;
  let awakeQuarters = 0;
  for (let m = 0; m < MINUTES_PER_DAY; m += 15) {
    const ms = baseDate.value + m * MS_PER_MINUTE;
    let allCore = true;
    let allAwake = true;
    for (const zoneId of zoneIds) {
      const local = getLocalParts(ms, zoneId);
      const band = classifyLocalMinute(local.hour * 60 + local.minute, work);
      if (band !== 'core') allCore = false;
      if (band === 'off') allAwake = false;
    }
    if (allCore) coreQuarters += 1;
    if (allAwake) awakeQuarters += 1;
  }

  const bestRes = findBestWindows(dateStr, durationMin, zoneIds, homeZoneId, work, 30, 1);
  if (!bestRes.ok) return bestRes;
  const best = bestRes.value[0];

  return {
    ok: true,
    value: {
      coreAllHours: Number((coreQuarters / 4).toFixed(2)),
      awakeAllHours: Number((awakeQuarters / 4).toFixed(2)),
      bestScore: best ? best.score : 0,
      bestCoreCount: best ? best.coreCount : 0,
    },
  };
}

export function buildDayGrid(
  dateStr: string,
  zoneIds: readonly string[],
  homeZoneId: string,
  selectedUtcMin: number,
  durationMin: number,
  work: WorkHoursConfig = makeWorkHoursConfig(),
): Result<GridZoneRow[]> {
  const baseDate = parseIsoDateToUtcMs(dateStr);
  if (!baseDate.ok) return baseDate;
  if (zoneIds.length < MIN_ZONES) return { ok: false, error: 'EMPTY_ZONES' };
  if (zoneIds.length > MAX_ZONES) return { ok: false, error: 'TOO_MANY_ZONES' };
  for (const zoneId of zoneIds) {
    if (!isValidTimeZone(zoneId)) return { ok: false, error: 'INVALID_ZONE' };
  }
  const workCheck = validateWorkHours(work);
  if (!workCheck.ok) return workCheck;

  const resolvedHome = zoneIds.includes(homeZoneId) ? homeZoneId : zoneIds[0]!;
  const refMs = baseDate.value + Math.floor(selectedUtcMin) * MS_PER_MINUTE;
  const homeRef = getLocalParts(refMs, resolvedHome);
  const selectedHour = Math.floor(selectedUtcMin / 60);
  const meetingEndMs = refMs + durationMin * MS_PER_MINUTE;

  const rows: GridZoneRow[] = [];

  for (const zoneId of zoneIds) {
    const entry = getCityEntry(zoneId);
    const refLocal = getLocalParts(refMs, zoneId);
    const cells: GridHourCell[] = [];

    for (let h = 0; h < 24; h++) {
      const cellMs = baseDate.value + h * MS_PER_HOUR;
      const cellEndMs = cellMs + MS_PER_HOUR;
      const local = getLocalParts(cellMs, zoneId);
      const band = classifyLocalMinute(local.hour * 60 + local.minute, work);
      const isInMeetingSpan = cellMs < meetingEndMs && cellEndMs > refMs;

      cells.push({
        utcHour: h,
        utcStartMs: cellMs,
        local,
        band,
        dayDiff: dayDiffFromDate(dateStr, local.dayKey),
        isMidnight: local.hour === 0,
        isSelectedHour: h === selectedHour,
        isInMeetingSpan,
      });
    }

    rows.push({
      zoneId,
      city: entry.city,
      country: entry.country,
      isHome: zoneId === resolvedHome,
      offsetMinutes: refLocal.offsetMinutes,
      offsetLabel: refLocal.offsetLabel,
      relativeHoursFromHome: (refLocal.offsetMinutes - homeRef.offsetMinutes) / 60,
      abbr: refLocal.abbr,
      isDst: refLocal.isDst,
      cells,
    });
  }

  return { ok: true, value: rows };
}

export function sanitizeTitle(title: string): string {
  return title.replace(/[\r\n\t]+/g, ' ').trim().slice(0, MAX_TITLE_LENGTH);
}

export function encodeShareQuery(state: ShareState): string {
  const params = new URLSearchParams();
  params.set('zones', state.zones.join(','));
  if (state.homeZone && state.homeZone !== state.zones[0]) {
    params.set('home', state.homeZone);
  }
  params.set('date', state.date);
  params.set('utcMin', String(Math.floor(state.utcMin)));
  params.set('dur', String(state.durationMin));
  if (state.coreStart !== DEFAULT_WORK_START) {
    params.set('ws', String(state.coreStart));
  }
  if (state.coreEnd !== DEFAULT_WORK_END) {
    params.set('we', String(state.coreEnd));
  }
  if (!state.use24Hour) {
    params.set('fmt', '12');
  }
  const cleanTitle = sanitizeTitle(state.title);
  if (cleanTitle) {
    params.set('title', cleanTitle);
  }
  return params.toString();
}

export function decodeShareQuery(search: string): ShareState {
  const raw = search.startsWith('?') ? search.slice(1) : search;
  const params = new URLSearchParams(raw);

  const zonesParam = params.get('zones');
  const parsedZones: string[] = [];
  if (zonesParam) {
    const seen = new Set<string>();
    for (const piece of zonesParam.split(',')) {
      const candidate = piece.trim();
      if (!candidate || seen.has(candidate) || !isValidTimeZone(candidate)) continue;
      seen.add(candidate);
      parsedZones.push(candidate);
      if (parsedZones.length >= MAX_ZONES) break;
    }
  }
  const zones = parsedZones.length > 0 ? parsedZones : [...DEFAULT_ZONE_IDS];

  const homeParam = params.get('home')?.trim() ?? '';
  const homeZone = zones.includes(homeParam) ? homeParam : zones[0]!;

  const dateParam = params.get('date')?.trim() ?? '';
  const date = isValidIsoDate(dateParam) ? dateParam : DEFAULT_DATE;

  const utcMinRaw = params.get('utcMin');
  const utcMinParsed = utcMinRaw !== null ? Number(utcMinRaw) : NaN;
  const utcMin =
    Number.isInteger(utcMinParsed) && utcMinParsed >= 0 && utcMinParsed < MINUTES_PER_DAY
      ? utcMinParsed
      : DEFAULT_UTC_MIN;

  const durRaw = params.get('dur');
  const durParsed = durRaw !== null ? Number(durRaw) : NaN;
  const durationMin = DURATION_OPTIONS.includes(durParsed) ? durParsed : DEFAULT_DURATION_MIN;

  const wsRaw = params.get('ws');
  const weRaw = params.get('we');
  const wsParsed = wsRaw !== null ? Number(wsRaw) : DEFAULT_WORK_START;
  const weParsed = weRaw !== null ? Number(weRaw) : DEFAULT_WORK_END;
  const validHours =
    Number.isInteger(wsParsed) &&
    Number.isInteger(weParsed) &&
    wsParsed >= 0 &&
    weParsed <= 24 &&
    wsParsed < weParsed;
  const coreStart = validHours ? wsParsed : DEFAULT_WORK_START;
  const coreEnd = validHours ? weParsed : DEFAULT_WORK_END;

  const use24Hour = params.get('fmt') !== '12';
  const title = sanitizeTitle(params.get('title') ?? '');

  return {
    zones,
    homeZone,
    date,
    utcMin,
    durationMin,
    coreStart,
    coreEnd,
    use24Hour,
    title,
  };
}

export function formatDayOffsetBadge(dayDiff: number): string {
  if (dayDiff === 0) return '';
  return dayDiff > 0 ? `+${dayDiff}d` : `${dayDiff}d`;
}

export function formatScheduleText(
  slot: SlotEvaluation,
  options: {
    title: string;
    dateStr: string;
    use24Hour: boolean;
    labels: {
      defaultTitle: string;
      utcLabel: string;
      durationSuffix: string;
      scoreLabel: string;
      dstTag: string;
    };
  },
): string {
  const cleanTitle = sanitizeTitle(options.title) || options.labels.defaultTitle;
  const utcStart = formatUtcMinutes(slot.utcMinutes, options.use24Hour);
  const utcEnd = formatUtcMinutes(slot.utcMinutes + slot.durationMin, options.use24Hour);
  const lines: string[] = [
    cleanTitle,
    `${options.dateStr} · ${utcStart} – ${utcEnd} ${options.labels.utcLabel} (${slot.durationMin} ${options.labels.durationSuffix})`,
    `${options.labels.scoreLabel}: ${slot.coreCount}/${slot.totalZones} (${slot.score}%)`,
    '',
  ];

  for (const z of slot.zones) {
    const startStr = formatClockTime(z.startLocal.hour, z.startLocal.minute, options.use24Hour);
    const endStr = formatClockTime(z.endLocal.hour, z.endLocal.minute, options.use24Hour);
    const dst = z.startLocal.isDst ? ` [${options.labels.dstTag}]` : '';
    lines.push(
      `- ${z.city}: ${z.startLocal.weekday} ${z.startLocal.dayKey} ${startStr} – ${endStr} (${z.startLocal.abbr}, ${z.startLocal.offsetLabel})${dst}`,
    );
  }

  return lines.join('\n');
}

function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll('\r\n', '\\n')
    .replaceAll('\n', '\\n')
    .replaceAll('\r', '\\n');
}

function formatIcsUtcStamp(utcMs: number): string {
  const d = new Date(utcMs);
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

function deterministicHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function generateIcsEvent(
  slot: SlotEvaluation,
  options: {
    title: string;
    use24Hour: boolean;
    defaultTitle: string;
    descriptionLines: string[];
  },
): string {
  const cleanTitle = sanitizeTitle(options.title) || options.defaultTitle;
  const dtStart = formatIcsUtcStamp(slot.utcStartMs);
  const dtEnd = formatIcsUtcStamp(slot.utcEndMs);
  const uidSeed = `${cleanTitle}|${dtStart}|${dtEnd}|${slot.zones.map((z) => z.zoneId).join(',')}`;
  const uid = `${dtStart}-${deterministicHash(uidSeed)}@runlumi.app`;
  const description = options.descriptionLines.join('\n');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Lumi Web Apps//World Clock Meeting Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStart}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(cleanTitle)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n') + '\r\n';
}

export function reorderZones(
  zones: readonly string[],
  fromIndex: number,
  toIndex: number,
): string[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= zones.length ||
    toIndex >= zones.length ||
    fromIndex === toIndex
  ) {
    return [...zones];
  }
  const next = [...zones];
  const [moved] = next.splice(fromIndex, 1);
  if (moved !== undefined) {
    next.splice(toIndex, 0, moved);
  }
  return next;
}
