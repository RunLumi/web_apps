export type SunErrorCode =
  | 'invalid_date'
  | 'date_out_of_range'
  | 'invalid_latitude'
  | 'invalid_longitude'
  | 'invalid_utc_offset';

export type DayStatus = 'normal' | 'polar_day' | 'polar_night';

export type CityPresetId =
  | 'new-york'
  | 'london'
  | 'tokyo'
  | 'ho-chi-minh-city'
  | 'sydney'
  | 'paris'
  | 'san-francisco';

export type CityPreset = {
  id: CityPresetId;
  latitude: number;
  longitude: number;
  /** Standard time, used when the date is not usable. */
  utcOffset: number;
  timeZone: string;
};

export type SunInput = {
  date: string;
  latitude: number;
  longitude: number;
  utcOffsetHours: number;
};

export type FormattedEventTime = {
  minutes: number;
  time: string;
  dayShift: -1 | 0 | 1;
};

export type EventRange = {
  start: FormattedEventTime | null;
  end: FormattedEventTime | null;
};

export type HourlyPoint = {
  hour: number;
  time: string;
  altitude: number;
  azimuth: number;
};

export type SunPosition = {
  altitude: number;
  azimuth: number;
  declination: number;
  equationOfTime: number;
};

export type SunDayResult = {
  status: DayStatus;
  date: string;
  latitude: number;
  longitude: number;
  utcOffsetHours: number;
  declinationNoon: number;
  equationOfTimeNoon: number;
  solarNoon: FormattedEventTime;
  solarNoonAltitude: number;
  solarNoonAzimuth: number;
  sunrise: FormattedEventTime | null;
  sunset: FormattedEventTime | null;
  dayLengthMinutes: number;
  dayLengthFormatted: string;
  astronomicalDawn: FormattedEventTime | null;
  astronomicalDusk: FormattedEventTime | null;
  nauticalDawn: FormattedEventTime | null;
  nauticalDusk: FormattedEventTime | null;
  civilDawn: FormattedEventTime | null;
  civilDusk: FormattedEventTime | null;
  morningBlueHour: EventRange;
  morningGoldenHour: EventRange;
  eveningGoldenHour: EventRange;
  eveningBlueHour: EventRange;
  hourly: HourlyPoint[];
};

export type SunCalcResult =
  | { ok: true; value: SunDayResult }
  | { ok: false; error: SunErrorCode };

export const MIN_YEAR = 1900;
export const MAX_YEAR = 2100;
export const MIN_DATE = `${MIN_YEAR}-01-01`;
export const MAX_DATE = `${MAX_YEAR}-12-31`;
export const MIN_LATITUDE = -90;
export const MAX_LATITUDE = 90;
export const MIN_LONGITUDE = -180;
export const MAX_LONGITUDE = 180;
export const MIN_UTC_OFFSET = -12;
export const MAX_UTC_OFFSET = 14;

export const ALT_ASTRONOMICAL = -18;
export const ALT_NAUTICAL = -12;
export const ALT_CIVIL = -6;
export const ALT_BLUE_GOLDEN_SPLIT = -4;
export const ALT_SUNRISE_SUNSET = -0.833;
export const ALT_GOLDEN_TOP = 6;

export const DEFAULT_DATE = '2026-06-21';
export const DEFAULT_LATITUDE = 40.7128;
export const DEFAULT_LONGITUDE = -74.006;
export const DEFAULT_UTC_OFFSET = -4;

export const CITY_PRESETS: readonly CityPreset[] = [
  { id: 'new-york', latitude: 40.7128, longitude: -74.006, utcOffset: -5, timeZone: 'America/New_York' },
  { id: 'london', latitude: 51.5074, longitude: -0.1278, utcOffset: 0, timeZone: 'Europe/London' },
  { id: 'tokyo', latitude: 35.6762, longitude: 139.6503, utcOffset: 9, timeZone: 'Asia/Tokyo' },
  { id: 'ho-chi-minh-city', latitude: 10.8231, longitude: 106.6297, utcOffset: 7, timeZone: 'Asia/Ho_Chi_Minh' },
  { id: 'sydney', latitude: -33.8688, longitude: 151.2093, utcOffset: 10, timeZone: 'Australia/Sydney' },
  { id: 'paris', latitude: 48.8566, longitude: 2.3522, utcOffset: 1, timeZone: 'Europe/Paris' },
  { id: 'san-francisco', latitude: 37.7749, longitude: -122.4194, utcOffset: -8, timeZone: 'America/Los_Angeles' },
];

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

function normalizeDegrees(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

function normalizeHourAngle(haDeg: number): number {
  let ha = ((haDeg + 180) % 360 + 360) % 360 - 180;
  if (ha === -180 && haDeg > 0) ha = 180;
  return ha;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function parseIsoDate(
  raw: string,
): { ok: true; year: number; month: number; day: number } | { ok: false; error: SunErrorCode } {
  const trimmed = raw.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return { ok: false, error: 'invalid_date' };

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return { ok: false, error: 'invalid_date' };
  }
  if (year < MIN_YEAR || year > MAX_YEAR) {
    return { ok: false, error: 'date_out_of_range' };
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return { ok: false, error: 'invalid_date' };
  }

  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return { ok: false, error: 'invalid_date' };
  }

  return { ok: true, year, month, day };
}

/** UTC offset in hours that a preset city observes on a calendar date. */
export function presetUtcOffset(preset: CityPreset, date: string): number {
  const parsed = parseIsoDate(date);
  if (!parsed.ok) return preset.utcOffset;
  // 12:00 UTC is after that day's clock change in every preset city.
  const noonUtc = Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: preset.timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(noonUtc);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  const local = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  // Old dates use local mean time with seconds; keep whole minutes.
  const minutes = Math.round((local - noonUtc) / 60_000);
  return Math.round((minutes / 60) * 10_000) / 10_000;
}

/**
 * Julian Day number for a UTC calendar date and fractional UTC hours.
 * Standard Meeus Astronomical Algorithms formula.
 */
function toJulianDay(year: number, month: number, day: number, utcHours: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    utcHours / 24 +
    b -
    1524.5
  );
}

/**
 * Solar declination (deg) and equation of time (minutes) at a Julian Day
 * using the NOAA / Meeus equations.
 */
function solarEphemeris(jd: number): { declination: number; equationOfTime: number } {
  const t = (jd - 2451545.0) / 36525.0;

  const meanLong = normalizeDegrees(280.46646 + t * (36000.76983 + t * 0.0003032));
  const meanAnom = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const eccent = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);

  const mRad = degToRad(meanAnom);
  const sunEqCenter =
    Math.sin(mRad) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * mRad) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * mRad) * 0.000289;

  const trueLong = meanLong + sunEqCenter;
  const omega = 125.04 - 1934.136 * t;
  const apparentLong = trueLong - 0.00569 - 0.00478 * Math.sin(degToRad(omega));

  const meanObliq =
    23 +
    (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const obliqCorr = meanObliq + 0.00256 * Math.cos(degToRad(omega));

  const declination = radToDeg(
    Math.asin(
      clamp(Math.sin(degToRad(obliqCorr)) * Math.sin(degToRad(apparentLong)), -1, 1),
    ),
  );

  const y = Math.tan(degToRad(obliqCorr) / 2) ** 2;
  const l0Rad = degToRad(meanLong);
  const equationOfTime =
    4 *
    radToDeg(
      y * Math.sin(2 * l0Rad) -
        2 * eccent * Math.sin(mRad) +
        4 * eccent * y * Math.sin(mRad) * Math.cos(2 * l0Rad) -
        0.5 * y * y * Math.sin(4 * l0Rad) -
        1.25 * eccent * eccent * Math.sin(2 * mRad),
    );

  return { declination, equationOfTime };
}

export function computeSunPositionAtMinutes(
  year: number,
  month: number,
  day: number,
  localMinutes: number,
  latitude: number,
  longitude: number,
  utcOffsetHours: number,
): SunPosition {
  const utcHours = localMinutes / 60 - utcOffsetHours;
  const jd = toJulianDay(year, month, day, utcHours);
  const { declination, equationOfTime } = solarEphemeris(jd);

  const trueSolarTime = localMinutes + equationOfTime + 4 * longitude - 60 * utcOffsetHours;
  const hourAngle = normalizeHourAngle(trueSolarTime / 4 - 180);

  const latRad = degToRad(latitude);
  const declRad = degToRad(declination);
  const haRad = degToRad(hourAngle);

  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const sinDecl = Math.sin(declRad);
  const cosDecl = Math.cos(declRad);
  const cosHa = Math.cos(haRad);
  const sinHa = Math.sin(haRad);

  const sinAlt = clamp(sinLat * sinDecl + cosLat * cosDecl * cosHa, -1, 1);
  const altitude = radToDeg(Math.asin(sinAlt));

  const azimuthRad = Math.atan2(-sinHa * cosDecl, sinDecl * cosLat - cosDecl * sinLat * cosHa);
  const azimuth = normalizeDegrees(radToDeg(azimuthRad));

  return { altitude, azimuth, declination, equationOfTime };
}

export function formatMinutesToClock(rawMinutes: number): FormattedEventTime {
  const rounded = Math.round(rawMinutes);
  let dayShift: -1 | 0 | 1 = 0;
  let wrapped = rounded;
  if (wrapped < 0) {
    dayShift = -1;
    wrapped = ((wrapped % 1440) + 1440) % 1440;
  } else if (wrapped >= 1440) {
    dayShift = 1;
    wrapped = wrapped % 1440;
  }
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return { minutes: rounded, time: `${hh}:${mm}`, dayShift };
}

export function formatDuration(totalMinutes: number): string {
  const clamped = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
}

export function formatUtcOffset(offset: number): string {
  // Round to whole minutes before splitting, so 5.999 prints as +6 and not +5:60.
  const total = Math.round(Math.abs(offset) * 60);
  const sign = offset >= 0 || total === 0 ? '+' : '-';
  const whole = Math.floor(total / 60);
  const mins = total % 60;
  if (mins === 0) return `UTC${sign}${whole}`;
  return `UTC${sign}${whole}:${String(mins).padStart(2, '0')}`;
}

export function formatEvent(event: FormattedEventTime | null, ui: Record<string, string>): string {
  if (!event) return ui.notApplicable;
  if (event.dayShift === -1) return `${event.time} ${ui.prevDaySuffix}`;
  if (event.dayShift === 1) return `${event.time} ${ui.nextDaySuffix}`;
  return event.time;
}

/** A window with only one edge shows that time with an arrow: "→ end" or "start →". */
export function formatRange(range: EventRange, ui: Record<string, string>): string {
  if (!range.start && !range.end) return ui.notApplicable;
  if (!range.start) return `→ ${formatEvent(range.end, ui)}`;
  if (!range.end) return `${formatEvent(range.start, ui)} →`;
  return `${formatEvent(range.start, ui)} – ${formatEvent(range.end, ui)}`;
}

/** Rounds a compass bearing and keeps it in [0, 360), so due north never reads as 360°. */
export function roundAzimuth(azimuth: number, digits: number): number {
  const factor = 10 ** digits;
  return (Math.round(azimuth * factor) % (360 * factor)) / factor;
}

/** Locale decimal mark for on-screen numbers; Latin digits, no grouping. */
export function formatDecimal(value: number, localeTag: string, fixed?: number): string {
  return new Intl.NumberFormat(`${localeTag}-u-nu-latn`, {
    useGrouping: false,
    // 'negative' keeps a rounded -0 from printing as "-0".
    signDisplay: 'negative',
    minimumFractionDigits: fixed ?? 0,
    maximumFractionDigits: fixed ?? 3,
  }).format(value);
}

type ThresholdOutcome =
  | { kind: 'cross'; minutes: number }
  | { kind: 'always_above' }
  | { kind: 'always_below' };

function findThresholdCrossing(
  year: number,
  month: number,
  day: number,
  latitude: number,
  longitude: number,
  utcOffsetHours: number,
  targetAltitude: number,
  direction: 'rising' | 'setting',
  noonMinutes: number,
): ThresholdOutcome {
  const latRad = degToRad(latitude);
  const targetSin = Math.sin(degToRad(targetAltitude));

  let estimate = noonMinutes;
  // Two-pass refinement accounts for declination and EoT drift across the day.
  for (let pass = 0; pass < 3; pass += 1) {
    const jd = toJulianDay(year, month, day, estimate / 60 - utcOffsetHours);
    const { declination, equationOfTime } = solarEphemeris(jd);
    const declRad = degToRad(declination);
    const denom = Math.cos(latRad) * Math.cos(declRad);
    const numer = targetSin - Math.sin(latRad) * Math.sin(declRad);

    if (Math.abs(denom) < 1e-12) {
      return Math.sin(latRad) * Math.sin(declRad) >= targetSin
        ? { kind: 'always_above' }
        : { kind: 'always_below' };
    }

    const cosHa = numer / denom;
    if (cosHa > 1) return { kind: 'always_below' };
    if (cosHa < -1) return { kind: 'always_above' };

    const haDeg = radToDeg(Math.acos(clamp(cosHa, -1, 1)));
    estimate =
      direction === 'rising'
        ? 720 - 4 * (longitude + haDeg) - equationOfTime + utcOffsetHours * 60
        : 720 - 4 * (longitude - haDeg) - equationOfTime + utcOffsetHours * 60;
  }

  return { kind: 'cross', minutes: estimate };
}

function crossingToEvent(outcome: ThresholdOutcome): FormattedEventTime | null {
  return outcome.kind === 'cross' ? formatMinutesToClock(outcome.minutes) : null;
}

export function calculateSunDay(input: SunInput): SunCalcResult {
  const parsedDate = parseIsoDate(input.date);
  if (!parsedDate.ok) return { ok: false, error: parsedDate.error };

  const { latitude, utcOffsetHours } = input;
  let { longitude } = input;
  if (!Number.isFinite(latitude) || latitude < MIN_LATITUDE || latitude > MAX_LATITUDE) {
    return { ok: false, error: 'invalid_latitude' };
  }
  if (!Number.isFinite(longitude) || longitude < MIN_LONGITUDE || longitude > MAX_LONGITUDE) {
    return { ok: false, error: 'invalid_longitude' };
  }
  if (
    !Number.isFinite(utcOffsetHours) ||
    utcOffsetHours < MIN_UTC_OFFSET ||
    utcOffsetHours > MAX_UTC_OFFSET
  ) {
    return { ok: false, error: 'invalid_utc_offset' };
  }

  const { year, month, day } = parsedDate;
  const dateStr = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  // Offsets near the date line can put solar noon a whole day away from the chosen
  // local date (UTC+14 at 157° W). Shift by 360° so events belong to that date.
  longitude += 360 * Math.floor((720 - 4 * longitude + utcOffsetHours * 60) / 1440);

  // Initial solar noon estimate, then refine using ephemeris at solar noon.
  const noonSeed = 720 - 4 * longitude + utcOffsetHours * 60;
  const jdSeed = toJulianDay(year, month, day, noonSeed / 60 - utcOffsetHours);
  const ephSeed = solarEphemeris(jdSeed);
  const noonFirst = 720 - 4 * longitude - ephSeed.equationOfTime + utcOffsetHours * 60;
  const jdNoon = toJulianDay(year, month, day, noonFirst / 60 - utcOffsetHours);
  const ephNoon = solarEphemeris(jdNoon);
  const noonMinutes = 720 - 4 * longitude - ephNoon.equationOfTime + utcOffsetHours * 60;
  const noonPos = computeSunPositionAtMinutes(
    year,
    month,
    day,
    noonMinutes,
    latitude,
    longitude,
    utcOffsetHours,
  );

  const sunriseOut = findThresholdCrossing(
    year,
    month,
    day,
    latitude,
    longitude,
    utcOffsetHours,
    ALT_SUNRISE_SUNSET,
    'rising',
    noonMinutes,
  );
  const sunsetOut = findThresholdCrossing(
    year,
    month,
    day,
    latitude,
    longitude,
    utcOffsetHours,
    ALT_SUNRISE_SUNSET,
    'setting',
    noonMinutes,
  );

  // Around the start and end of a polar season only one of the two events happens,
  // so each half of the day is measured on its own.
  const halfDayMinutes = (outcome: ThresholdOutcome, sign: 1 | -1) =>
    outcome.kind === 'cross'
      ? sign * (outcome.minutes - noonMinutes)
      : outcome.kind === 'always_above'
        ? 720
        : 0;
  let status: DayStatus = 'normal';
  if (sunriseOut.kind === 'always_above' && sunsetOut.kind === 'always_above') {
    status = 'polar_day';
  } else if (sunriseOut.kind === 'always_below' && sunsetOut.kind === 'always_below') {
    status = 'polar_night';
  }
  const dayLengthMinutes = clamp(
    halfDayMinutes(sunriseOut, -1) + halfDayMinutes(sunsetOut, 1),
    0,
    1440,
  );

  const astroDawn = crossingToEvent(
    findThresholdCrossing(year, month, day, latitude, longitude, utcOffsetHours, ALT_ASTRONOMICAL, 'rising', noonMinutes),
  );
  const astroDusk = crossingToEvent(
    findThresholdCrossing(year, month, day, latitude, longitude, utcOffsetHours, ALT_ASTRONOMICAL, 'setting', noonMinutes),
  );
  const nautDawn = crossingToEvent(
    findThresholdCrossing(year, month, day, latitude, longitude, utcOffsetHours, ALT_NAUTICAL, 'rising', noonMinutes),
  );
  const nautDusk = crossingToEvent(
    findThresholdCrossing(year, month, day, latitude, longitude, utcOffsetHours, ALT_NAUTICAL, 'setting', noonMinutes),
  );
  const civilDawn = crossingToEvent(
    findThresholdCrossing(year, month, day, latitude, longitude, utcOffsetHours, ALT_CIVIL, 'rising', noonMinutes),
  );
  const civilDusk = crossingToEvent(
    findThresholdCrossing(year, month, day, latitude, longitude, utcOffsetHours, ALT_CIVIL, 'setting', noonMinutes),
  );
  const mBlueGolden = crossingToEvent(
    findThresholdCrossing(year, month, day, latitude, longitude, utcOffsetHours, ALT_BLUE_GOLDEN_SPLIT, 'rising', noonMinutes),
  );
  const eBlueGolden = crossingToEvent(
    findThresholdCrossing(year, month, day, latitude, longitude, utcOffsetHours, ALT_BLUE_GOLDEN_SPLIT, 'setting', noonMinutes),
  );
  const mGoldenTop = crossingToEvent(
    findThresholdCrossing(year, month, day, latitude, longitude, utcOffsetHours, ALT_GOLDEN_TOP, 'rising', noonMinutes),
  );
  const eGoldenTop = crossingToEvent(
    findThresholdCrossing(year, month, day, latitude, longitude, utcOffsetHours, ALT_GOLDEN_TOP, 'setting', noonMinutes),
  );

  // When the sun peaks inside a band it never crosses the upper edge, so the
  // morning window runs up to solar noon and the evening window starts there.
  const solarNoon = formatMinutesToClock(noonMinutes);
  const morningGoldenEnd = mGoldenTop ?? (mBlueGolden ? solarNoon : null);
  const eveningGoldenStart = eGoldenTop ?? (eBlueGolden ? solarNoon : null);
  const morningBlueEnd = mBlueGolden ?? (civilDawn ? solarNoon : null);
  const eveningBlueStart = eBlueGolden ?? (civilDusk ? solarNoon : null);

  const hourly: HourlyPoint[] = [];
  for (let hour = 0; hour <= 23; hour += 1) {
    const pos = computeSunPositionAtMinutes(
      year,
      month,
      day,
      hour * 60,
      latitude,
      longitude,
      utcOffsetHours,
    );
    hourly.push({
      hour,
      time: `${String(hour).padStart(2, '0')}:00`,
      altitude: Math.round(pos.altitude * 100) / 100,
      azimuth: roundAzimuth(pos.azimuth, 2),
    });
  }

  return {
    ok: true,
    value: {
      status,
      date: dateStr,
      latitude,
      longitude: input.longitude,
      utcOffsetHours,
      declinationNoon: Math.round(ephNoon.declination * 100) / 100,
      equationOfTimeNoon: Math.round(ephNoon.equationOfTime * 100) / 100,
      solarNoon,
      solarNoonAltitude: Math.round(noonPos.altitude * 100) / 100,
      solarNoonAzimuth: roundAzimuth(noonPos.azimuth, 2),
      sunrise: crossingToEvent(sunriseOut),
      sunset: crossingToEvent(sunsetOut),
      dayLengthMinutes: Math.round(dayLengthMinutes),
      dayLengthFormatted: formatDuration(dayLengthMinutes),
      astronomicalDawn: astroDawn,
      astronomicalDusk: astroDusk,
      nauticalDawn: nautDawn,
      nauticalDusk: nautDusk,
      civilDawn,
      civilDusk,
      morningBlueHour: { start: civilDawn, end: morningBlueEnd },
      morningGoldenHour: { start: mBlueGolden, end: morningGoldenEnd },
      eveningGoldenHour: { start: eveningGoldenStart, end: eBlueGolden },
      eveningBlueHour: { start: eveningBlueStart, end: civilDusk },
      hourly,
    },
  };
}
