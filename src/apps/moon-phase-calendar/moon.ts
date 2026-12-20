export const MIN_YEAR = 1900;
export const MAX_YEAR = 2100;
export const SYNODIC_MONTH = 29.530588861;
export const J2000 = 2451545.0;
export const KM_TO_MILES = 0.621371192;
export const DEFAULT_DATE = '2026-06-29';

export type Hemisphere = 'northern' | 'southern';

export type PhaseKey =
  | 'new'
  | 'waxing-crescent'
  | 'first-quarter'
  | 'waxing-gibbous'
  | 'full'
  | 'waning-gibbous'
  | 'last-quarter'
  | 'waning-crescent';

export type MajorPhaseKey = 'new' | 'first-quarter' | 'full' | 'last-quarter';

export type DarknessRating = 'ideal' | 'moderate' | 'bright';

export type FullMoonNameKey =
  | 'wolf'
  | 'snow'
  | 'worm'
  | 'pink'
  | 'flower'
  | 'strawberry'
  | 'buck'
  | 'sturgeon'
  | 'harvest'
  | 'hunters'
  | 'beaver'
  | 'cold';

export type LitSide = 'none' | 'full' | 'right' | 'left';

export type MoonErrorCode =
  | 'invalid_date'
  | 'date_out_of_range'
  | 'invalid_month'
  | 'invalid_year';

export type MoonResult<T> = { ok: true; value: T } | { ok: false; error: MoonErrorCode };

export type ParsedDate = {
  year: number;
  month: number;
  day: number;
};

export type UtcDateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  isoDate: string;
  utcTime: string;
  isoTimestamp: string;
};

export type MoonSnapshot = {
  isoDate: string;
  year: number;
  month: number;
  day: number;
  julianDay: number;
  /** Phase elongation angle in [0, 360): 0 = New, 90 = First Quarter, 180 = Full, 270 = Last Quarter */
  phaseAngle: number;
  /** Illuminated fraction in [0, 1] */
  illumination: number;
  /** Age since last New Moon in days [0, 29.530588861) */
  ageDays: number;
  /** Cycle fraction in [0, 1) */
  phaseFraction: number;
  waxing: boolean;
  phaseKey: PhaseKey;
  hemisphere: Hemisphere;
  mirrored: boolean;
  litSide: LitSide;
  distanceKm: number;
  distanceMi: number;
  darknessRating: DarknessRating;
  fullMoonNameKey: FullMoonNameKey;
};

export type MajorPhaseEvent = {
  phase: MajorPhaseKey;
  julianDay: number;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  isoDate: string;
  utcTime: string;
  isoTimestamp: string;
  daysFromSelected: number;
};

export type CalendarDay = {
  day: number;
  isoDate: string;
  weekday: number;
  snapshot: MoonSnapshot;
  majorPhaseOnDay: MajorPhaseKey | null;
  majorPhaseTimeUtc: string | null;
};

export type LunarCalendarMonth = {
  year: number;
  month: number;
  daysInMonth: number;
  firstWeekday: number;
  hemisphere: Hemisphere;
  fullMoonNameKey: FullMoonNameKey;
  days: CalendarDay[];
};

const FULL_MOON_NAMES: readonly FullMoonNameKey[] = [
  'wolf',
  'snow',
  'worm',
  'pink',
  'flower',
  'strawberry',
  'buck',
  'sturgeon',
  'harvest',
  'hunters',
  'beaver',
  'cold',
];

const MAJOR_PHASE_OFFSETS: readonly { key: MajorPhaseKey; offset: number }[] = [
  { key: 'new', offset: 0 },
  { key: 'first-quarter', offset: 0.25 },
  { key: 'full', offset: 0.5 },
  { key: 'last-quarter', offset: 0.75 },
];

const DEG_TO_RAD = Math.PI / 180;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function sinDeg(deg: number): number {
  return Math.sin(deg * DEG_TO_RAD);
}

function cosDeg(deg: number): number {
  return Math.cos(deg * DEG_TO_RAD);
}

function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month: number): number {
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

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

export function parseIsoDate(raw: string): MoonResult<ParsedDate> {
  const trimmed = raw.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) {
    return { ok: false, error: 'invalid_date' };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) {
    return { ok: false, error: 'date_out_of_range' };
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return { ok: false, error: 'invalid_date' };
  }
  const maxDay = getDaysInMonth(year, month);
  if (!Number.isInteger(day) || day < 1 || day > maxDay) {
    return { ok: false, error: 'invalid_date' };
  }
  return { ok: true, value: { year, month, day } };
}

/**
 * Converts a Gregorian calendar date and UTC hour to Julian Day (Meeus Ch. 7).
 */
export function dateToJulianDay(year: number, month: number, day: number, hourUtc = 12): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  const dayFraction = day + hourUtc / 24;
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    dayFraction +
    b -
    1524.5
  );
}

/**
 * Converts a Julian Day back to UTC calendar date/time (Meeus Ch. 7).
 */
export function julianDayToUtcDate(jd: number): UtcDateParts {
  // Round to nearest minute first to avoid 23:60 artifacts
  const roundedJd = Math.round((jd - 0.5) * 1440) / 1440 + 0.5;
  const shifted = roundedJd + 0.5;
  const z = Math.floor(shifted);
  const f = shifted - z;

  let a = z;
  if (z >= 2299161) {
    const alpha = Math.floor((z - 1867216.25) / 36524.25);
    a = z + 1 + alpha - Math.floor(alpha / 4);
  }
  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);

  const day = b - d - Math.floor(30.6001 * e);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;

  const totalMinutes = Math.round(f * 1440);
  const hour = Math.floor(totalMinutes / 60) % 24;
  const minute = totalMinutes % 60;

  const isoDate = formatIsoDate(year, month, day);
  const utcTime = `${pad2(hour)}:${pad2(minute)}`;
  return {
    year,
    month,
    day,
    hour,
    minute,
    isoDate,
    utcTime,
    isoTimestamp: `${isoDate}T${utcTime}:00Z`,
  };
}

export function getFullMoonNameKey(month: number): FullMoonNameKey {
  const idx = Math.max(1, Math.min(12, Math.floor(month))) - 1;
  return FULL_MOON_NAMES[idx];
}

export function classifyPhase(phaseAngle: number): PhaseKey {
  const a = normalizeDeg(phaseAngle);
  if (a < 11.25 || a >= 348.75) return 'new';
  if (a < 78.75) return 'waxing-crescent';
  if (a < 101.25) return 'first-quarter';
  if (a < 168.75) return 'waxing-gibbous';
  if (a < 191.25) return 'full';
  if (a < 258.75) return 'waning-gibbous';
  if (a < 281.25) return 'last-quarter';
  return 'waning-crescent';
}

export function classifyDarkness(illumination: number): DarknessRating {
  if (illumination < 0.2) return 'ideal';
  if (illumination <= 0.65) return 'moderate';
  return 'bright';
}

export function getLitSide(phaseAngle: number, hemisphere: Hemisphere): LitSide {
  const a = normalizeDeg(phaseAngle);
  const illum = (1 - cosDeg(a)) / 2;
  if (illum <= 0.002) return 'none';
  if (illum >= 0.998) return 'full';
  const waxing = a < 180;
  const rightInNorth = waxing;
  if (hemisphere === 'northern') {
    return rightInNorth ? 'right' : 'left';
  }
  return rightInNorth ? 'left' : 'right';
}

/**
 * Computes accurate Moon phase angle, illumination, age, and distance for a given Julian Day
 * using Jean Meeus (Astronomical Algorithms, Ch. 47 & 48).
 */
export function computeMoonStateFromJd(
  jd: number,
  hemisphere: Hemisphere = 'northern',
): MoonSnapshot {
  const t = (jd - J2000) / 36525.0;
  const t2 = t * t;
  const t3 = t2 * t;
  const t4 = t3 * t;

  // Mean elongation of the Moon from the Sun (deg)
  const dMean = normalizeDeg(
    297.8501921 +
      445267.1114034 * t -
      0.0018819 * t2 +
      t3 / 545868.0 -
      t4 / 113065000.0,
  );
  // Sun's mean anomaly (deg)
  const mSun = normalizeDeg(
    357.5291092 + 35999.0502909 * t - 0.0001536 * t2 + t3 / 24490000.0,
  );
  // Moon's mean anomaly (deg)
  const mMoon = normalizeDeg(
    134.9633964 +
      477198.8675055 * t +
      0.0087414 * t2 +
      t3 / 69699.0 -
      t4 / 14712000.0,
  );

  // True elongation angle from New Moon (0° = New, 90° = 1Q, 180° = Full, 270° = 3Q)
  // Derived from Meeus Ch. 48 eq. 48.4: phaseAngle = 180 - i
  const phaseAngle = normalizeDeg(
    dMean +
      6.289 * sinDeg(mMoon) -
      2.1 * sinDeg(mSun) +
      1.274 * sinDeg(2 * dMean - mMoon) +
      0.658 * sinDeg(2 * dMean) +
      0.214 * sinDeg(2 * mMoon) +
      0.11 * sinDeg(dMean),
  );

  const rawIllum = (1 - cosDeg(phaseAngle)) / 2;
  const illumination = Math.max(0, Math.min(1, rawIllum));
  const phaseFraction = phaseAngle / 360;
  const ageDays = phaseFraction * SYNODIC_MONTH;
  const waxing = phaseAngle < 180;

  // Geocentric Earth–Moon distance (km), Meeus Ch. 47 main cosine terms
  const distanceKm =
    385000.56 -
    20905.355 * cosDeg(mMoon) -
    3699.111 * cosDeg(2 * dMean - mMoon) -
    2955.968 * cosDeg(2 * dMean) -
    569.925 * cosDeg(2 * mMoon) +
    246.158 * cosDeg(2 * dMean - 2 * mMoon) -
    204.586 * cosDeg(2 * dMean + mMoon) -
    170.733 * cosDeg(2 * dMean - mSun) -
    152.138 * cosDeg(mMoon + mSun) -
    129.62 * cosDeg(mSun) +
    108.743 * cosDeg(mMoon - mSun);

  const utc = julianDayToUtcDate(jd);

  return {
    isoDate: utc.isoDate,
    year: utc.year,
    month: utc.month,
    day: utc.day,
    julianDay: jd,
    phaseAngle,
    illumination,
    ageDays,
    phaseFraction,
    waxing,
    phaseKey: classifyPhase(phaseAngle),
    hemisphere,
    mirrored: hemisphere === 'southern',
    litSide: getLitSide(phaseAngle, hemisphere),
    distanceKm,
    distanceMi: distanceKm * KM_TO_MILES,
    darknessRating: classifyDarkness(illumination),
    fullMoonNameKey: getFullMoonNameKey(utc.month),
  };
}

export function getMoonSnapshotForDate(
  isoDate: string,
  hemisphere: Hemisphere = 'northern',
  hourUtc = 12,
): MoonResult<MoonSnapshot> {
  const parsed = parseIsoDate(isoDate);
  if (!parsed.ok) return parsed;
  const { year, month, day } = parsed.value;
  const jd = dateToJulianDay(year, month, day, hourUtc);
  return { ok: true, value: computeMoonStateFromJd(jd, hemisphere) };
}

/**
 * Computes exact Julian Day (TT/UTC approximation, accurate to ~5 minutes) for a lunar phase k.
 * k = integer -> New Moon, k + 0.25 -> First Quarter, k + 0.5 -> Full Moon, k + 0.75 -> Last Quarter.
 * Based on Jean Meeus, Astronomical Algorithms, Ch. 49.
 */
export function truePhaseJulianDay(k: number, phaseType: MajorPhaseKey): number {
  const t = k / 1236.85;
  const t2 = t * t;
  const t3 = t2 * t;
  const t4 = t3 * t;

  let jde =
    2451550.09766 +
    29.530588861 * k +
    0.00015437 * t2 -
    0.00000015 * t3 +
    0.00000000073 * t4;

  // Eccentricity factor for solar anomaly terms
  const e = 1 - 0.002516 * t - 0.0000074 * t2;

  const m = normalizeDeg(
    2.5534 + 29.1053567 * k - 0.0000014 * t2 - 0.00000011 * t3,
  );
  const mp = normalizeDeg(
    201.5643 +
      385.81693528 * k +
      0.0107582 * t2 +
      0.00001238 * t3 -
      0.000000058 * t4,
  );
  const f = normalizeDeg(
    160.7108 +
      390.67050284 * k -
      0.0016118 * t2 -
      0.00000227 * t3 +
      0.000000011 * t4,
  );
  const omega = normalizeDeg(
    124.7746 - 1.56375588 * k + 0.0020672 * t2 + 0.00000215 * t3,
  );

  let correction = 0;

  if (phaseType === 'new') {
    correction =
      -0.4072 * sinDeg(mp) +
      0.17241 * e * sinDeg(m) +
      0.01608 * sinDeg(2 * mp) +
      0.01039 * sinDeg(2 * f) +
      0.00739 * e * sinDeg(mp - m) -
      0.00514 * e * sinDeg(mp + m) +
      0.00208 * e * e * sinDeg(2 * m) -
      0.00111 * sinDeg(mp - 2 * f) -
      0.00057 * sinDeg(mp + 2 * f) +
      0.00056 * e * sinDeg(2 * mp + m) -
      0.00042 * sinDeg(3 * mp) +
      0.00042 * e * sinDeg(m + 2 * f) +
      0.00038 * e * sinDeg(m - 2 * f) -
      0.00024 * e * sinDeg(2 * mp - m) -
      0.00017 * sinDeg(omega);
  } else if (phaseType === 'full') {
    correction =
      -0.40614 * sinDeg(mp) +
      0.17302 * e * sinDeg(m) +
      0.01614 * sinDeg(2 * mp) +
      0.01043 * sinDeg(2 * f) +
      0.00734 * e * sinDeg(mp - m) -
      0.00515 * e * sinDeg(mp + m) +
      0.00209 * e * e * sinDeg(2 * m) -
      0.00111 * sinDeg(mp - 2 * f) -
      0.00057 * sinDeg(mp + 2 * f) +
      0.00056 * e * sinDeg(2 * mp + m) -
      0.00042 * sinDeg(3 * mp) +
      0.00042 * e * sinDeg(m + 2 * f) +
      0.00038 * e * sinDeg(m - 2 * f) -
      0.00024 * e * sinDeg(2 * mp - m) -
      0.00017 * sinDeg(omega);
  } else {
    // First Quarter and Last Quarter share the main periodic series
    correction =
      -0.62801 * sinDeg(mp) +
      0.17172 * e * sinDeg(m) -
      0.01183 * e * sinDeg(mp + m) +
      0.00862 * sinDeg(2 * mp) +
      0.00804 * sinDeg(2 * f) +
      0.00454 * e * sinDeg(mp - m) +
      0.00204 * e * e * sinDeg(2 * m) -
      0.0018 * sinDeg(mp - 2 * f) -
      0.0007 * sinDeg(mp + 2 * f) -
      0.0004 * sinDeg(3 * mp) -
      0.00034 * e * sinDeg(2 * mp - m) +
      0.00032 * e * sinDeg(m + 2 * f) +
      0.00032 * e * sinDeg(m - 2 * f) -
      0.00028 * e * e * sinDeg(mp + 2 * m) +
      0.00027 * e * sinDeg(2 * mp + m) -
      0.00017 * sinDeg(omega);

    const w =
      0.00306 -
      0.00038 * e * cosDeg(m) +
      0.00026 * cosDeg(mp) -
      0.00002 * cosDeg(mp - m) +
      0.00002 * cosDeg(mp + m) +
      0.00002 * cosDeg(2 * f);

    correction += phaseType === 'first-quarter' ? w : -w;
  }

  // Approximate TT - UT (deltaT ≈ 69 s around 2020s; negligible for calendar dates)
  const deltaTMinutes = 1.15;
  jde += correction - deltaTMinutes / 1440;

  return jde;
}

/**
 * Finds the next 4 upcoming major phases (New, First Quarter, Full, Last Quarter)
 * at or after the given Julian Day, sorted chronologically.
 */
export function findUpcomingMajorPhases(jdStart: number): MajorPhaseEvent[] {
  const approxK = Math.floor((jdStart - 2451550.09766) / SYNODIC_MONTH);
  const events: MajorPhaseEvent[] = [];

  for (const spec of MAJOR_PHASE_OFFSETS) {
    let bestJd = Infinity;
    for (let base = approxK - 1; base <= approxK + 3; base++) {
      const candidateJd = truePhaseJulianDay(base + spec.offset, spec.key);
      if (candidateJd >= jdStart - 0.0001 && candidateJd < bestJd) {
        bestJd = candidateJd;
      }
    }
    const utc = julianDayToUtcDate(bestJd);
    events.push({
      phase: spec.key,
      julianDay: bestJd,
      year: utc.year,
      month: utc.month,
      day: utc.day,
      hour: utc.hour,
      minute: utc.minute,
      isoDate: utc.isoDate,
      utcTime: utc.utcTime,
      isoTimestamp: utc.isoTimestamp,
      daysFromSelected: bestJd - jdStart,
    });
  }

  events.sort((a, b) => a.julianDay - b.julianDay);
  return events;
}

/**
 * Finds all major lunar phase events falling within a given Julian Day range [jdMin, jdMax].
 */
export function findMajorPhasesInRange(jdMin: number, jdMax: number): MajorPhaseEvent[] {
  const kStart = Math.floor((jdMin - 2451550.09766) / SYNODIC_MONTH) - 1;
  const kEnd = Math.ceil((jdMax - 2451550.09766) / SYNODIC_MONTH) + 1;
  const events: MajorPhaseEvent[] = [];

  for (let k = kStart; k <= kEnd; k++) {
    for (const spec of MAJOR_PHASE_OFFSETS) {
      const jd = truePhaseJulianDay(k + spec.offset, spec.key);
      if (jd >= jdMin && jd <= jdMax) {
        const utc = julianDayToUtcDate(jd);
        events.push({
          phase: spec.key,
          julianDay: jd,
          year: utc.year,
          month: utc.month,
          day: utc.day,
          hour: utc.hour,
          minute: utc.minute,
          isoDate: utc.isoDate,
          utcTime: utc.utcTime,
          isoTimestamp: utc.isoTimestamp,
          daysFromSelected: jd - jdMin,
        });
      }
    }
  }

  events.sort((a, b) => a.julianDay - b.julianDay);
  return events;
}

/**
 * Builds a complete lunar calendar grid for a specific year/month (1..12) and hemisphere.
 */
export function buildLunarCalendar(
  year: number,
  month: number,
  hemisphere: Hemisphere = 'northern',
): MoonResult<LunarCalendarMonth> {
  if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) {
    return { ok: false, error: 'invalid_year' };
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return { ok: false, error: 'invalid_month' };
  }

  const daysInMonth = getDaysInMonth(year, month);
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();

  const monthStartJd = dateToJulianDay(year, month, 1, 0);
  const monthEndJd = dateToJulianDay(year, month, daysInMonth, 24);
  const majorEvents = findMajorPhasesInRange(monthStartJd, monthEndJd);

  const eventByDate = new Map<string, MajorPhaseEvent>();
  for (const ev of majorEvents) {
    if (!eventByDate.has(ev.isoDate)) {
      eventByDate.set(ev.isoDate, ev);
    }
  }

  const days: CalendarDay[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const jd = dateToJulianDay(year, month, day, 12);
    const snapshot = computeMoonStateFromJd(jd, hemisphere);
    const isoDate = formatIsoDate(year, month, day);
    const ev = eventByDate.get(isoDate);
    days.push({
      day,
      isoDate,
      weekday: (firstWeekday + day - 1) % 7,
      snapshot,
      majorPhaseOnDay: ev ? ev.phase : null,
      majorPhaseTimeUtc: ev ? ev.utcTime : null,
    });
  }

  return {
    ok: true,
    value: {
      year,
      month,
      daysInMonth,
      firstWeekday,
      hemisphere,
      fullMoonNameKey: getFullMoonNameKey(month),
      days,
    },
  };
}

/**
 * Generates an SVG path `d` attribute for the illuminated portion of a Moon disc
 * centered at (0, 0) with radius `r`, using exact elliptical terminator projection.
 */
export function getMoonLitPath(
  phaseAngle: number,
  radius: number,
  hemisphere: Hemisphere = 'northern',
): string {
  const a = normalizeDeg(phaseAngle);
  const r = Math.max(0.1, radius);
  const cosA = cosDeg(a);
  const illum = (1 - cosA) / 2;

  if (illum <= 0.002) {
    return '';
  }

  const rStr = r.toFixed(3);
  if (illum >= 0.998) {
    return `M 0,${(-r).toFixed(3)} A ${rStr},${rStr} 0 1,1 0,${rStr} A ${rStr},${rStr} 0 1,1 0,${(-r).toFixed(3)} Z`;
  }

  const waxing = a < 180;
  const litOnRight = hemisphere === 'northern' ? waxing : !waxing;
  const isGibbous = cosA < 0;

  const rx = Math.abs(cosA) * r;
  const outerSweep = litOnRight ? 1 : 0;
  const terminatorSweep = litOnRight === isGibbous ? 1 : 0;

  const rxStr = rx.toFixed(3);
  return `M 0,${(-r).toFixed(3)} A ${rStr},${rStr} 0 0,${outerSweep} 0,${rStr} A ${rxStr},${rStr} 0 0,${terminatorSweep} 0,${(-r).toFixed(3)} Z`;
}
