export type SleepMode = 'wake-at' | 'bed-at' | 'sleep-now';
export type ClockFormat = '12h' | '24h';
export type AgeGroupId = 'child' | 'teen' | 'adult' | 'older-adult';
export type SleepQuality = 'optimal' | 'adequate' | 'short';
export type CaffeineTargetFraction = 0.25 | 0.125;
export type WindDownStepId =
  | 'caffeine'
  | 'meal'
  | 'brightLight'
  | 'screens'
  | 'coolRoom'
  | 'lightsOut';

export const MINUTES_PER_DAY = 1440;
export const DEFAULT_FALLBACK_TIME = '23:00';
export const DEFAULT_CYCLE_MINUTES = 90;
export const MIN_CYCLE_MINUTES = 80;
export const MAX_CYCLE_MINUTES = 110;
export const DEFAULT_ONSET_MINUTES = 15;
export const MIN_ONSET_MINUTES = 5;
export const MAX_ONSET_MINUTES = 45;
export const DEFAULT_CAFFEINE_HALF_LIFE_HOURS = 5;
export const MIN_CAFFEINE_HALF_LIFE_HOURS = 4;
export const MAX_CAFFEINE_HALF_LIFE_HOURS = 8;
export const DEFAULT_CAFFEINE_TARGET_FRACTION: CaffeineTargetFraction = 0.25;
export const DEFAULT_REMINDER_LEAD_MINUTES = 30;
export const CYCLE_COUNTS: readonly number[] = [6, 5, 4, 3];

export interface AgeGuideline {
  id: AgeGroupId;
  ageRange: string;
  minHours: number;
  maxHours: number;
  recommendedMinCycles: number;
  recommendedMaxCycles: number;
}

/**
 * Sleep duration bands adapted from National Sleep Foundation / CDC guidance.
 */
export const AGE_GUIDELINES: readonly AgeGuideline[] = [
  {
    id: 'child',
    ageRange: '6–12',
    minHours: 9,
    maxHours: 12,
    recommendedMinCycles: 6,
    recommendedMaxCycles: 8,
  },
  {
    id: 'teen',
    ageRange: '13–17',
    minHours: 8,
    maxHours: 10,
    recommendedMinCycles: 5,
    recommendedMaxCycles: 7,
  },
  {
    id: 'adult',
    ageRange: '18–64',
    minHours: 7,
    maxHours: 9,
    recommendedMinCycles: 5,
    recommendedMaxCycles: 6,
  },
  {
    id: 'older-adult',
    ageRange: '65+',
    minHours: 7,
    maxHours: 8,
    recommendedMinCycles: 5,
    recommendedMaxCycles: 5,
  },
];

export interface SleepOption {
  cycles: number;
  sleepMinutes: number;
  totalInBedMinutes: number;
  targetMinutesOfDay: number;
  dayOffset: number;
  quality: SleepQuality;
  recommended: boolean;
}

export interface SleepScheduleInput {
  mode: SleepMode;
  anchorMinutesOfDay: number;
  cycleMinutes: number;
  onsetMinutes: number;
  ageGroup: AgeGroupId;
}

export interface CaffeineCutoffInput {
  bedtimeMinutesOfDay: number;
  bedtimeDayOffset?: number;
  halfLifeHours: number;
  targetRemainingFraction?: CaffeineTargetFraction;
}

export interface CaffeineCutoffResult {
  cutoffMinutesOfDay: number;
  dayOffset: number;
  hoursBeforeBed: number;
  minutesBeforeBed: number;
  halfLifeHours: number;
  targetRemainingFraction: number;
}

export interface WindDownItem {
  id: WindDownStepId;
  offsetMinutesBeforeBed: number;
  minutesOfDay: number;
  dayOffset: number;
}

export interface CalendarDateParts {
  year: number;
  month: number;
  day: number;
}

export interface BedtimeIcsInput {
  title: string;
  description: string;
  bedtimeDate: CalendarDateParts;
  bedtimeMinutesOfDay: number;
  wakeMinutesOfDay: number;
  reminderLeadMinutes?: number;
  repeatDaily?: boolean;
  uid?: string;
  dtStampUtc?: string;
}

export interface WaveZone {
  x: number;
  width: number;
}

export interface WaveCycleMarker {
  cycle: number;
  x: number;
  minute: number;
}

export interface SleepWaveGeometry {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  onsetEndX: number;
  pathD: string;
  areaD: string;
  cycleMarkers: WaveCycleMarker[];
  deepZones: WaveZone[];
  remZones: WaveZone[];
  stageY: {
    awake: number;
    rem: number;
    light: number;
    deep: number;
  };
}

const TIME_INPUT_RE = /^(\d{1,2}):(\d{2})$/;

export function getAgeGuideline(id: AgeGroupId): AgeGuideline {
  return AGE_GUIDELINES.find((g) => g.id === id) ?? AGE_GUIDELINES[2];
}

export function isValidCycleMinutes(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_CYCLE_MINUTES && value <= MAX_CYCLE_MINUTES;
}

export function isValidOnsetMinutes(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_ONSET_MINUTES && value <= MAX_ONSET_MINUTES;
}

export function isValidHalfLife(value: number): boolean {
  return (
    Number.isFinite(value) &&
    value >= MIN_CAFFEINE_HALF_LIFE_HOURS &&
    value <= MAX_CAFFEINE_HALF_LIFE_HOURS
  );
}

export function parseTimeInput(raw: string): number | null {
  const trimmed = raw.trim();
  const match = TIME_INPUT_RE.exec(trimmed);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function wrapMinutes(totalMinutes: number): { minutesOfDay: number; dayOffset: number } {
  const rounded = Math.round(totalMinutes);
  const dayOffset = Math.floor(rounded / MINUTES_PER_DAY);
  const minutesOfDay = ((rounded % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return { minutesOfDay, dayOffset };
}

export function formatTime(minutesOfDay: number, format: ClockFormat): string {
  const { minutesOfDay: norm } = wrapMinutes(minutesOfDay);
  const hours24 = Math.floor(norm / 60);
  const mins = norm % 60;
  const mm = String(mins).padStart(2, '0');
  if (format === '24h') {
    return `${String(hours24).padStart(2, '0')}:${mm}`;
  }
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${mm} ${period}`;
}

export function formatTimeInputValue(minutesOfDay: number): string {
  return formatTime(minutesOfDay, '24h');
}

export function formatDuration(totalMinutes: number, hSuffix: string, mSuffix: string): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}${mSuffix}`;
  if (mins === 0) return `${hours}${hSuffix}`;
  return `${hours}${hSuffix} ${mins}${mSuffix}`;
}

export function classifySleepQuality(sleepMinutes: number, ageGroup: AgeGroupId): SleepQuality {
  const guideline = getAgeGuideline(ageGroup);
  const sleepHours = sleepMinutes / 60;
  if (sleepHours >= guideline.minHours && sleepHours <= guideline.maxHours) {
    return 'optimal';
  }
  if (sleepHours >= guideline.minHours - 1.5 && sleepHours <= guideline.maxHours + 1.5) {
    return 'adequate';
  }
  return 'short';
}

export function calculateSleepOptions(input: SleepScheduleInput): SleepOption[] | null {
  const { mode, anchorMinutesOfDay, cycleMinutes, onsetMinutes, ageGroup } = input;
  if (
    !Number.isFinite(anchorMinutesOfDay) ||
    anchorMinutesOfDay < 0 ||
    anchorMinutesOfDay >= MINUTES_PER_DAY
  ) {
    return null;
  }
  if (!isValidCycleMinutes(cycleMinutes) || !isValidOnsetMinutes(onsetMinutes)) {
    return null;
  }

  return CYCLE_COUNTS.map((cycles) => {
    const sleepMinutes = Math.round(cycles * cycleMinutes);
    const totalInBedMinutes = sleepMinutes + Math.round(onsetMinutes);
    const rawTarget =
      mode === 'wake-at'
        ? anchorMinutesOfDay - totalInBedMinutes
        : anchorMinutesOfDay + totalInBedMinutes;
    const { minutesOfDay, dayOffset } = wrapMinutes(rawTarget);
    const quality = classifySleepQuality(sleepMinutes, ageGroup);
    return {
      cycles,
      sleepMinutes,
      totalInBedMinutes,
      targetMinutesOfDay: minutesOfDay,
      dayOffset,
      quality,
      recommended: quality === 'optimal',
    };
  });
}

export function pickDefaultCycles(options: readonly SleepOption[]): number {
  const five = options.find((opt) => opt.cycles === 5 && opt.recommended);
  if (five) return five.cycles;
  const firstRecommended = options.find((opt) => opt.recommended);
  if (firstRecommended) return firstRecommended.cycles;
  const fallbackFive = options.find((opt) => opt.cycles === 5);
  return fallbackFive ? fallbackFive.cycles : options[0].cycles;
}

export function calculateCaffeineCutoff(input: CaffeineCutoffInput): CaffeineCutoffResult | null {
  const {
    bedtimeMinutesOfDay,
    bedtimeDayOffset = 0,
    halfLifeHours,
    targetRemainingFraction = DEFAULT_CAFFEINE_TARGET_FRACTION,
  } = input;

  if (
    !Number.isFinite(bedtimeMinutesOfDay) ||
    bedtimeMinutesOfDay < 0 ||
    bedtimeMinutesOfDay >= MINUTES_PER_DAY
  ) {
    return null;
  }
  if (!isValidHalfLife(halfLifeHours)) {
    return null;
  }
  if (!Number.isFinite(targetRemainingFraction) || targetRemainingFraction <= 0 || targetRemainingFraction >= 1) {
    return null;
  }

  const hoursBeforeBed = halfLifeHours * Math.log2(1 / targetRemainingFraction);
  const minutesBeforeBed = Math.round(hoursBeforeBed * 60);
  const absoluteBedtime = bedtimeDayOffset * MINUTES_PER_DAY + bedtimeMinutesOfDay;
  const { minutesOfDay, dayOffset } = wrapMinutes(absoluteBedtime - minutesBeforeBed);

  return {
    cutoffMinutesOfDay: minutesOfDay,
    dayOffset,
    hoursBeforeBed,
    minutesBeforeBed,
    halfLifeHours,
    targetRemainingFraction,
  };
}

export function buildWindDownSchedule(
  bedtimeMinutesOfDay: number,
  bedtimeDayOffset: number,
  caffeineMinutesBeforeBed: number,
): WindDownItem[] {
  const absoluteBedtime = bedtimeDayOffset * MINUTES_PER_DAY + bedtimeMinutesOfDay;
  const offsets: Array<{ id: WindDownStepId; offset: number }> = [
    { id: 'caffeine', offset: Math.max(0, Math.round(caffeineMinutesBeforeBed)) },
    { id: 'meal', offset: 180 },
    { id: 'brightLight', offset: 120 },
    { id: 'screens', offset: 60 },
    { id: 'coolRoom', offset: 30 },
    { id: 'lightsOut', offset: 0 },
  ];

  const sorted = [...offsets].sort((a, b) => b.offset - a.offset);
  return sorted.map(({ id, offset }) => {
    const { minutesOfDay, dayOffset } = wrapMinutes(absoluteBedtime - offset);
    return {
      id,
      offsetMinutesBeforeBed: offset,
      minutesOfDay,
      dayOffset,
    };
  });
}

export function buildCycleWave(
  cycles: number,
  cycleMinutes: number,
  onsetMinutes: number,
): SleepWaveGeometry {
  const width = 640;
  const height = 196;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 24;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const safeCycles = Math.max(1, Math.min(8, Math.round(cycles)));
  const totalMinutes = onsetMinutes + safeCycles * cycleMinutes;
  const xForMin = (m: number): number => padLeft + (m / totalMinutes) * plotW;

  const stageY = {
    awake: padTop + plotH * 0.08,
    rem: padTop + plotH * 0.3,
    light: padTop + plotH * 0.56,
    deep: padTop + plotH * 0.9,
  };

  const points: Array<{ x: number; y: number }> = [];
  const push = (m: number, y: number) => {
    points.push({ x: Number(xForMin(m).toFixed(1)), y: Number(y.toFixed(1)) });
  };

  // Initial awake / sleep onset ramp down to light sleep
  push(0, stageY.awake);
  push(onsetMinutes * 0.55, stageY.awake + (stageY.light - stageY.awake) * 0.28);
  push(onsetMinutes, stageY.light);

  const cycleMarkers: WaveCycleMarker[] = [];
  const deepZones: WaveZone[] = [];
  const remZones: WaveZone[] = [];

  for (let c = 1; c <= safeCycles; c += 1) {
    const start = onsetMinutes + (c - 1) * cycleMinutes;
    // Earlier cycles carry deeper N3 slow-wave sleep; later cycles shift toward lighter & longer REM
    const deepWeight = Math.max(0, 1 - (c - 1) * 0.22);
    const remShare = Math.min(0.32, 0.14 + (c - 1) * 0.04);
    const deepStart = start + cycleMinutes * 0.18;
    const deepEnd = start + cycleMinutes * (0.18 + 0.32 * deepWeight);
    const remStart = start + cycleMinutes * (1 - remShare - 0.06);
    const remEnd = start + cycleMinutes * 0.96;
    const cycleEnd = start + cycleMinutes;

    if (deepWeight > 0.2) {
      const deepY = stageY.light + (stageY.deep - stageY.light) * Math.min(1, 0.45 + deepWeight * 0.55);
      push(deepStart, stageY.light + 6);
      push(deepStart + (deepEnd - deepStart) * 0.25, deepY);
      push(deepEnd - (deepEnd - deepStart) * 0.2, deepY);
      push(deepEnd, stageY.light + 4);
      deepZones.push({
        x: Number(xForMin(deepStart).toFixed(1)),
        width: Number(Math.max(4, xForMin(deepEnd) - xForMin(deepStart)).toFixed(1)),
      });
    } else {
      push(start + cycleMinutes * 0.34, stageY.light + 10);
      push(start + cycleMinutes * 0.52, stageY.light);
    }

    // Ascend from light sleep into REM window
    push(remStart - cycleMinutes * 0.04, stageY.light - 6);
    push(remStart, stageY.rem);
    push(remEnd, stageY.rem + 2);
    remZones.push({
      x: Number(xForMin(remStart).toFixed(1)),
      width: Number(Math.max(4, xForMin(remEnd) - xForMin(remStart)).toFixed(1)),
    });

    // Brief micro-arousal / optimal wake window at end of cycle
    if (c < safeCycles) {
      push(cycleEnd, stageY.awake + 10);
    } else {
      push(cycleEnd, stageY.awake);
    }

    cycleMarkers.push({
      cycle: c,
      x: Number(xForMin(cycleEnd).toFixed(1)),
      minute: Math.round(cycleEnd),
    });
  }

  let pathD = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = Number(((prev.x + curr.x) / 2).toFixed(1));
    pathD += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`;
  }

  const baseLineY = Number((height - padBottom).toFixed(1));
  const areaD = `${pathD} L ${points[points.length - 1].x} ${baseLineY} L ${points[0].x} ${baseLineY} Z`;

  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    onsetEndX: Number(xForMin(onsetMinutes).toFixed(1)),
    pathD,
    areaD,
    cycleMarkers,
    deepZones,
    remZones,
    stageY,
  };
}

export function addCalendarDays(date: CalendarDateParts, deltaDays: number): CalendarDateParts {
  const utc = new Date(Date.UTC(date.year, date.month - 1, date.day + deltaDays));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

export function formatIcsDateTime(date: CalendarDateParts, minutesOfDay: number): string {
  const { minutesOfDay: norm, dayOffset } = wrapMinutes(minutesOfDay);
  const shifted = dayOffset === 0 ? date : addCalendarDays(date, dayOffset);
  const yyyy = String(shifted.year).padStart(4, '0');
  const mm = String(shifted.month).padStart(2, '0');
  const dd = String(shifted.day).padStart(2, '0');
  const hh = String(Math.floor(norm / 60)).padStart(2, '0');
  const min = String(norm % 60).padStart(2, '0');
  return `${yyyy}${mm}${dd}T${hh}${min}00`;
}

export function formatUtcStamp(date: Date): string {
  const yyyy = String(date.getUTCFullYear()).padStart(4, '0');
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const min = String(date.getUTCMinutes()).padStart(2, '0');
  const sec = String(date.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}${mm}${dd}T${hh}${min}${sec}Z`;
}

export function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('\r\n', '\\n')
    .replaceAll('\n', '\\n')
    .replaceAll('\r', '\\n')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,');
}

function foldIcsLine(line: string): string {
  const maxChars = 72;
  if (line.length <= maxChars) return line;
  const parts: string[] = [];
  let remaining = line;
  parts.push(remaining.slice(0, maxChars));
  remaining = remaining.slice(maxChars);
  while (remaining.length > 0) {
    parts.push(' ' + remaining.slice(0, maxChars - 1));
    remaining = remaining.slice(maxChars - 1);
  }
  return parts.join('\r\n');
}

export function generateBedtimeIcs(input: BedtimeIcsInput): string {
  const {
    title,
    description,
    bedtimeDate,
    bedtimeMinutesOfDay,
    wakeMinutesOfDay,
    reminderLeadMinutes = DEFAULT_REMINDER_LEAD_MINUTES,
    repeatDaily = true,
    uid = 'sleep-cycle-reminder@runlumi.app',
    dtStampUtc = '20260101T000000Z',
  } = input;

  const { minutesOfDay: startNorm } = wrapMinutes(bedtimeMinutesOfDay);
  const { minutesOfDay: endNorm } = wrapMinutes(wakeMinutesOfDay);
  const durationMinutes =
    endNorm > startNorm ? endNorm - startNorm : MINUTES_PER_DAY - startNorm + endNorm;

  const dtStart = formatIcsDateTime(bedtimeDate, startNorm);
  const dtEnd = formatIcsDateTime(bedtimeDate, startNorm + durationMinutes);
  const lead = Math.max(0, Math.min(180, Math.round(reminderLeadMinutes)));

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RunLumi//Sleep Cycle Calculator//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(uid)}`,
    `DTSTAMP:${dtStampUtc}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
  ];

  if (repeatDaily) {
    lines.push('RRULE:FREQ=DAILY');
  }

  lines.push(
    'BEGIN:VALARM',
    `TRIGGER:-PT${lead}M`,
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  );

  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}
