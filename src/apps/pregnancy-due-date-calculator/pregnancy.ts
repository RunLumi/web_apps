export type CalculationMethod = 'lmp' | 'conception' | 'ivf' | 'ultrasound';

export type IvfTransferDay = 3 | 5 | 6;

export type TrimesterNumber = 1 | 2 | 3;

export type TermWindowId =
  | 'pre-pregnancy'
  | 'early-gestation'
  | 'pre-viable'
  | 'early-preterm'
  | 'late-preterm'
  | 'early-term'
  | 'full-term'
  | 'late-term'
  | 'post-term';

export type MilestoneId =
  | 'conception'
  | 'implantation'
  | 'homeTest'
  | 'heartbeat'
  | 'nipt'
  | 'ntScan'
  | 'trimester2'
  | 'anatomyScan'
  | 'viability'
  | 'glucoseScreen'
  | 'tdap'
  | 'trimester3'
  | 'earlyTerm'
  | 'fullTerm'
  | 'edd';

export type MilestoneStatus = 'past' | 'current' | 'upcoming';

export type ZodiacId =
  | 'capricorn'
  | 'aquarius'
  | 'pisces'
  | 'aries'
  | 'taurus'
  | 'gemini'
  | 'cancer'
  | 'leo'
  | 'virgo'
  | 'libra'
  | 'scorpio'
  | 'sagittarius';

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export type ProduceSizeId =
  | 'poppy'
  | 'sesame'
  | 'lentil'
  | 'blueberry'
  | 'raspberry'
  | 'grape'
  | 'kumquat'
  | 'fig'
  | 'lime'
  | 'peach'
  | 'lemon'
  | 'apple'
  | 'avocado'
  | 'pear'
  | 'bellPepper'
  | 'mango'
  | 'banana'
  | 'carrot'
  | 'papaya'
  | 'grapefruit'
  | 'corn'
  | 'rutabaga'
  | 'zucchini'
  | 'eggplant'
  | 'butternut'
  | 'cabbage'
  | 'coconut'
  | 'jicama'
  | 'cantaloupe'
  | 'pineapple'
  | 'honeydew'
  | 'romaine'
  | 'leek'
  | 'watermelon';

export type MeasurementKind = 'crl' | 'crown-heel';

export type FetalGrowthPoint = {
  week: number;
  lengthCm: number;
  lengthIn: number;
  weightGrams: number;
  measurementKind: MeasurementKind;
  sizeId: ProduceSizeId;
};

export type MilestoneEntry = {
  id: MilestoneId;
  startDay: number;
  endDay: number | null;
  startDate: string;
  endDate: string | null;
  status: MilestoneStatus;
  weekLabel: string;
  daysFromRef: number;
};

export type PregnancyInput = {
  method: CalculationMethod;
  anchorDate: string; // ISO YYYY-MM-DD
  referenceDate: string; // ISO YYYY-MM-DD
  cycleLengthDays?: number;
  ivfTransferDay?: IvfTransferDay;
};

export type PregnancyResult = {
  method: CalculationMethod;
  effectiveLmpDate: string;
  conceptionDate: string;
  dueDate: string;
  earlyTermDate: string;
  fullTermDate: string;
  lateTermDate: string;
  postTermDate: string;
  cycleAdjustmentDays: number;
  gestationalDays: number;
  weeks: number;
  days: number;
  daysRemaining: number;
  progressFraction: number;
  trimester: TrimesterNumber;
  termWindow: TermWindowId;
  isPrePregnancy: boolean;
  isPostDue: boolean;
  zodiac: ZodiacId;
  season: SeasonId;
  growth: FetalGrowthPoint;
  milestones: MilestoneEntry[];
};

export type MilestoneCalendarText = Record<
  MilestoneId,
  { summary: string; description: string }
>;

export type IcsExportOptions = {
  milestones: MilestoneEntry[];
  calendarName: string;
  texts: MilestoneCalendarText;
  dtStampUtc: string;
  uidPrefix?: string;
};

export const MS_PER_DAY = 86_400_000;
export const STANDARD_GESTATION_DAYS = 280;
export const CONCEPTION_TO_DUE_DAYS = 266;
export const STANDARD_CYCLE_DAYS = 28;
export const MIN_CYCLE_DAYS = 21;
export const MAX_CYCLE_DAYS = 40;
export const DEFAULT_REFERENCE_DATE = '2026-04-15';
export const DEFAULT_LMP_DATE = '2025-12-22';
export const DEFAULT_CYCLE_DAYS = 30;
export const DEFAULT_IVF_TRANSFER_DAY: IvfTransferDay = 5;
export const MAX_TIMELINE_DAYS = 294; // 42w0d
export const MIN_YEAR = 1900;
export const MAX_YEAR = 2150;

export const IVF_TRANSFER_DAYS: readonly IvfTransferDay[] = [3, 5, 6];

type MilestoneDefinition = {
  id: MilestoneId;
  startDay: number;
  endDay: number | null;
  weekLabel: string;
};

const MILESTONE_DEFINITIONS: readonly MilestoneDefinition[] = [
  { id: 'conception', startDay: 14, endDay: null, weekLabel: '2w' },
  { id: 'implantation', startDay: 20, endDay: 26, weekLabel: '3w–3w5d' },
  { id: 'homeTest', startDay: 28, endDay: null, weekLabel: '4w' },
  { id: 'heartbeat', startDay: 42, endDay: 49, weekLabel: '6w–7w' },
  { id: 'nipt', startDay: 70, endDay: null, weekLabel: '10w+' },
  { id: 'ntScan', startDay: 77, endDay: 98, weekLabel: '11w–14w' },
  { id: 'trimester2', startDay: 91, endDay: null, weekLabel: '13w' },
  { id: 'anatomyScan', startDay: 126, endDay: 154, weekLabel: '18w–22w' },
  { id: 'viability', startDay: 168, endDay: null, weekLabel: '24w' },
  { id: 'glucoseScreen', startDay: 168, endDay: 196, weekLabel: '24w–28w' },
  { id: 'tdap', startDay: 189, endDay: 252, weekLabel: '27w–36w' },
  { id: 'trimester3', startDay: 196, endDay: null, weekLabel: '28w' },
  { id: 'earlyTerm', startDay: 259, endDay: null, weekLabel: '37w' },
  { id: 'fullTerm', startDay: 273, endDay: null, weekLabel: '39w' },
  { id: 'edd', startDay: 280, endDay: null, weekLabel: '40w' },
];

type RawGrowthRow = {
  week: number;
  lengthCm: number;
  weightGrams: number;
  measurementKind: MeasurementKind;
  sizeId: ProduceSizeId;
};

// Approximate clinical median values: CRL (weeks 4–13) and crown-heel length (weeks 14–40),
// paired with smooth Hadlock/INTERGROWTH-inspired estimated fetal weight (grams).
const RAW_GROWTH_TABLE: readonly RawGrowthRow[] = [
  { week: 4, lengthCm: 0.1, weightGrams: 0, measurementKind: 'crl', sizeId: 'poppy' },
  { week: 5, lengthCm: 0.2, weightGrams: 0, measurementKind: 'crl', sizeId: 'sesame' },
  { week: 6, lengthCm: 0.5, weightGrams: 0, measurementKind: 'crl', sizeId: 'lentil' },
  { week: 7, lengthCm: 1.0, weightGrams: 0, measurementKind: 'crl', sizeId: 'blueberry' },
  { week: 8, lengthCm: 1.6, weightGrams: 1, measurementKind: 'crl', sizeId: 'raspberry' },
  { week: 9, lengthCm: 2.3, weightGrams: 2, measurementKind: 'crl', sizeId: 'grape' },
  { week: 10, lengthCm: 3.1, weightGrams: 4, measurementKind: 'crl', sizeId: 'kumquat' },
  { week: 11, lengthCm: 4.1, weightGrams: 7, measurementKind: 'crl', sizeId: 'fig' },
  { week: 12, lengthCm: 5.4, weightGrams: 14, measurementKind: 'crl', sizeId: 'lime' },
  { week: 13, lengthCm: 7.4, weightGrams: 23, measurementKind: 'crl', sizeId: 'peach' },
  { week: 14, lengthCm: 14.7, weightGrams: 43, measurementKind: 'crown-heel', sizeId: 'lemon' },
  { week: 15, lengthCm: 16.7, weightGrams: 70, measurementKind: 'crown-heel', sizeId: 'apple' },
  { week: 16, lengthCm: 18.6, weightGrams: 100, measurementKind: 'crown-heel', sizeId: 'avocado' },
  { week: 17, lengthCm: 20.4, weightGrams: 140, measurementKind: 'crown-heel', sizeId: 'pear' },
  { week: 18, lengthCm: 22.2, weightGrams: 190, measurementKind: 'crown-heel', sizeId: 'bellPepper' },
  { week: 19, lengthCm: 24.0, weightGrams: 240, measurementKind: 'crown-heel', sizeId: 'mango' },
  { week: 20, lengthCm: 25.6, weightGrams: 300, measurementKind: 'crown-heel', sizeId: 'banana' },
  { week: 21, lengthCm: 26.7, weightGrams: 360, measurementKind: 'crown-heel', sizeId: 'carrot' },
  { week: 22, lengthCm: 27.8, weightGrams: 430, measurementKind: 'crown-heel', sizeId: 'papaya' },
  { week: 23, lengthCm: 28.9, weightGrams: 501, measurementKind: 'crown-heel', sizeId: 'grapefruit' },
  { week: 24, lengthCm: 30.0, weightGrams: 600, measurementKind: 'crown-heel', sizeId: 'corn' },
  { week: 25, lengthCm: 31.3, weightGrams: 660, measurementKind: 'crown-heel', sizeId: 'rutabaga' },
  { week: 26, lengthCm: 32.5, weightGrams: 760, measurementKind: 'crown-heel', sizeId: 'zucchini' },
  { week: 27, lengthCm: 33.8, weightGrams: 875, measurementKind: 'crown-heel', sizeId: 'zucchini' },
  { week: 28, lengthCm: 35.0, weightGrams: 1005, measurementKind: 'crown-heel', sizeId: 'eggplant' },
  { week: 29, lengthCm: 36.3, weightGrams: 1153, measurementKind: 'crown-heel', sizeId: 'butternut' },
  { week: 30, lengthCm: 37.5, weightGrams: 1319, measurementKind: 'crown-heel', sizeId: 'cabbage' },
  { week: 31, lengthCm: 38.8, weightGrams: 1502, measurementKind: 'crown-heel', sizeId: 'coconut' },
  { week: 32, lengthCm: 40.0, weightGrams: 1702, measurementKind: 'crown-heel', sizeId: 'jicama' },
  { week: 33, lengthCm: 41.3, weightGrams: 1918, measurementKind: 'crown-heel', sizeId: 'cantaloupe' },
  { week: 34, lengthCm: 42.5, weightGrams: 2146, measurementKind: 'crown-heel', sizeId: 'cantaloupe' },
  { week: 35, lengthCm: 43.8, weightGrams: 2383, measurementKind: 'crown-heel', sizeId: 'pineapple' },
  { week: 36, lengthCm: 45.0, weightGrams: 2622, measurementKind: 'crown-heel', sizeId: 'honeydew' },
  { week: 37, lengthCm: 46.3, weightGrams: 2859, measurementKind: 'crown-heel', sizeId: 'romaine' },
  { week: 38, lengthCm: 47.5, weightGrams: 3083, measurementKind: 'crown-heel', sizeId: 'leek' },
  { week: 39, lengthCm: 49.0, weightGrams: 3288, measurementKind: 'crown-heel', sizeId: 'watermelon' },
  { week: 40, lengthCm: 50.8, weightGrams: 3462, measurementKind: 'crown-heel', sizeId: 'watermelon' },
];

export const FETAL_GROWTH_DATA: readonly FetalGrowthPoint[] = RAW_GROWTH_TABLE.map((row) => ({
  week: row.week,
  lengthCm: row.lengthCm,
  lengthIn: Math.round((row.lengthCm / 2.54) * 100) / 100,
  weightGrams: row.weightGrams,
  measurementKind: row.measurementKind,
  sizeId: row.sizeId,
}));

export function parseIsoDateUtc(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_YEAR || year > MAX_YEAR) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

export function formatIsoDateUtc(ms: number): string {
  const d = new Date(ms);
  const y = String(d.getUTCFullYear()).padStart(4, '0');
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addUtcDays(iso: string, days: number): string {
  const ms = parseIsoDateUtc(iso);
  if (ms === null) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  return formatIsoDateUtc(ms + days * MS_PER_DAY);
}

export function diffUtcDays(startIso: string, endIso: string): number {
  const startMs = parseIsoDateUtc(startIso);
  const endMs = parseIsoDateUtc(endIso);
  if (startMs === null || endMs === null) {
    throw new Error(`Invalid ISO date range: ${startIso} -> ${endIso}`);
  }
  return Math.round((endMs - startMs) / MS_PER_DAY);
}

export function formatUtcStamp(date: Date): string {
  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

export function getLocalIsoDate(date: Date): string {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidCycleLength(days: number): boolean {
  return Number.isInteger(days) && days >= MIN_CYCLE_DAYS && days <= MAX_CYCLE_DAYS;
}

export function isValidIvfTransferDay(day: number): day is IvfTransferDay {
  return day === 3 || day === 5 || day === 6;
}

export function getTrimester(gestationalDays: number): TrimesterNumber {
  if (gestationalDays < 91) return 1;
  if (gestationalDays < 196) return 2;
  return 3;
}

export function getTermWindow(gestationalDays: number): TermWindowId {
  if (gestationalDays < 0) return 'pre-pregnancy';
  if (gestationalDays < 140) return 'early-gestation';
  if (gestationalDays < 168) return 'pre-viable';
  if (gestationalDays < 238) return 'early-preterm';
  if (gestationalDays < 259) return 'late-preterm';
  if (gestationalDays < 273) return 'early-term';
  if (gestationalDays < 287) return 'full-term';
  if (gestationalDays < 294) return 'late-term';
  return 'post-term';
}

export function getZodiacForDate(iso: string): ZodiacId {
  const ms = parseIsoDateUtc(iso);
  if (ms === null) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  const d = new Date(ms);
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return 'aquarius';
  if ((month === 2 && day >= 19) || (month === 3 && day <= 20)) return 'pisces';
  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return 'aries';
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return 'taurus';
  if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) return 'gemini';
  if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) return 'cancer';
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return 'leo';
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return 'virgo';
  if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) return 'libra';
  if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) return 'scorpio';
  if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) return 'sagittarius';
  return 'capricorn';
}

export function getSeasonForDate(iso: string): SeasonId {
  const ms = parseIsoDateUtc(iso);
  if (ms === null) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  const month = new Date(ms).getUTCMonth() + 1;
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

export function getFetalGrowthForWeek(week: number): FetalGrowthPoint {
  const clamped = Math.max(4, Math.min(40, Math.floor(week)));
  return FETAL_GROWTH_DATA.find((row) => row.week === clamped) ?? FETAL_GROWTH_DATA[0];
}

export function calculatePregnancy(input: PregnancyInput): PregnancyResult | null {
  const anchorMs = parseIsoDateUtc(input.anchorDate);
  const refMs = parseIsoDateUtc(input.referenceDate);
  if (anchorMs === null || refMs === null) return null;

  let cycleAdjustmentDays = 0;
  let dueDateMs: number;
  let conceptionMs: number;

  if (input.method === 'lmp') {
    const cycleLength = input.cycleLengthDays ?? STANDARD_CYCLE_DAYS;
    if (!isValidCycleLength(cycleLength)) return null;
    cycleAdjustmentDays = cycleLength - STANDARD_CYCLE_DAYS;
    dueDateMs = anchorMs + (STANDARD_GESTATION_DAYS + cycleAdjustmentDays) * MS_PER_DAY;
    conceptionMs = dueDateMs - CONCEPTION_TO_DUE_DAYS * MS_PER_DAY;
  } else if (input.method === 'conception') {
    conceptionMs = anchorMs;
    dueDateMs = anchorMs + CONCEPTION_TO_DUE_DAYS * MS_PER_DAY;
  } else if (input.method === 'ivf') {
    const transferDay = input.ivfTransferDay ?? DEFAULT_IVF_TRANSFER_DAY;
    if (!isValidIvfTransferDay(transferDay)) return null;
    conceptionMs = anchorMs - transferDay * MS_PER_DAY;
    dueDateMs = anchorMs + (CONCEPTION_TO_DUE_DAYS - transferDay) * MS_PER_DAY;
  } else {
    dueDateMs = anchorMs;
    conceptionMs = dueDateMs - CONCEPTION_TO_DUE_DAYS * MS_PER_DAY;
  }

  const effectiveLmpMs = dueDateMs - STANDARD_GESTATION_DAYS * MS_PER_DAY;
  const effectiveLmpDate = formatIsoDateUtc(effectiveLmpMs);
  const conceptionDate = formatIsoDateUtc(conceptionMs);
  const dueDate = formatIsoDateUtc(dueDateMs);

  const gestationalDays = Math.round((refMs - effectiveLmpMs) / MS_PER_DAY);
  const daysRemaining = Math.round((dueDateMs - refMs) / MS_PER_DAY);
  const isPrePregnancy = gestationalDays < 0;
  const isPostDue = gestationalDays > STANDARD_GESTATION_DAYS;
  const weeks = isPrePregnancy ? 0 : Math.floor(gestationalDays / 7);
  const days = isPrePregnancy ? 0 : gestationalDays % 7;
  const progressFraction = Math.max(0, Math.min(1, gestationalDays / STANDARD_GESTATION_DAYS));

  const milestones: MilestoneEntry[] = MILESTONE_DEFINITIONS.map((def) => {
    const startMs = effectiveLmpMs + def.startDay * MS_PER_DAY;
    const endMs = def.endDay !== null ? effectiveLmpMs + def.endDay * MS_PER_DAY : null;
    const rangeEndDay = def.endDay ?? def.startDay;
    let status: MilestoneStatus;
    if (gestationalDays < def.startDay) {
      status = 'upcoming';
    } else if (gestationalDays > rangeEndDay) {
      status = 'past';
    } else {
      status = 'current';
    }
    return {
      id: def.id,
      startDay: def.startDay,
      endDay: def.endDay,
      startDate: formatIsoDateUtc(startMs),
      endDate: endMs !== null ? formatIsoDateUtc(endMs) : null,
      status,
      weekLabel: def.weekLabel,
      daysFromRef: Math.round((startMs - refMs) / MS_PER_DAY),
    };
  });

  return {
    method: input.method,
    effectiveLmpDate,
    conceptionDate,
    dueDate,
    earlyTermDate: formatIsoDateUtc(effectiveLmpMs + 259 * MS_PER_DAY),
    fullTermDate: formatIsoDateUtc(effectiveLmpMs + 273 * MS_PER_DAY),
    lateTermDate: formatIsoDateUtc(effectiveLmpMs + 287 * MS_PER_DAY),
    postTermDate: formatIsoDateUtc(effectiveLmpMs + 294 * MS_PER_DAY),
    cycleAdjustmentDays,
    gestationalDays,
    weeks,
    days,
    daysRemaining,
    progressFraction,
    trimester: getTrimester(gestationalDays),
    termWindow: getTermWindow(gestationalDays),
    isPrePregnancy,
    isPostDue,
    zodiac: getZodiacForDate(dueDate),
    season: getSeasonForDate(dueDate),
    growth: getFetalGrowthForWeek(weeks),
    milestones,
  };
}

function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replace(/\r?\n/g, '\\n');
}

function compactIsoDate(iso: string): string {
  return iso.replaceAll('-', '');
}

export function generateMilestonesIcs(options: IcsExportOptions): string {
  const uidPrefix = options.uidPrefix ?? 'pregnancy-milestone';
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RunLumi//PregnancyDueDateCalculator//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(options.calendarName)}`,
  ];

  for (const milestone of options.milestones) {
    const text = options.texts[milestone.id];
    const startCompact = compactIsoDate(milestone.startDate);
    // RFC 5545 all-day DTEND is exclusive: add 1 day to endDate (or startDate for single-day milestones).
    const exclusiveEndIso = addUtcDays(milestone.endDate ?? milestone.startDate, 1);
    const endCompact = compactIsoDate(exclusiveEndIso);

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uidPrefix}-${milestone.id}-${startCompact}@runlumi.app`,
      `DTSTAMP:${options.dtStampUtc}`,
      `DTSTART;VALUE=DATE:${startCompact}`,
      `DTEND;VALUE=DATE:${endCompact}`,
      `SUMMARY:${escapeIcsText(text.summary)}`,
      `DESCRIPTION:${escapeIcsText(text.description)}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function buildTimelineChart(gestationalDays: number) {
  const width = 640;
  const height = 152;
  const padLeft = 22;
  const padRight = 22;
  const barY = 62;
  const barHeight = 26;
  const plotWidth = width - padLeft - padRight;

  const dayToX = (day: number) => {
    const clamped = Math.max(0, Math.min(MAX_TIMELINE_DAYS, day));
    return padLeft + (clamped / MAX_TIMELINE_DAYS) * plotWidth;
  };

  const markerX = dayToX(gestationalDays);
  const progressWidth = Math.max(0, markerX - padLeft);

  const segments = [
    { id: 't1', start: 0, end: 91, x: dayToX(0), width: dayToX(91) - dayToX(0) },
    { id: 't2', start: 91, end: 196, x: dayToX(91), width: dayToX(196) - dayToX(91) },
    { id: 't3', start: 196, end: 280, x: dayToX(196), width: dayToX(280) - dayToX(196) },
    { id: 'late', start: 280, end: 294, x: dayToX(280), width: dayToX(294) - dayToX(280) },
  ] as const;

  const ticks = [0, 13, 24, 28, 37, 39, 40, 42].map((week) => ({
    week,
    x: dayToX(week * 7),
  }));

  return {
    width,
    height,
    padLeft,
    padRight,
    barY,
    barHeight,
    plotWidth,
    markerX,
    progressWidth,
    earlyTermX: dayToX(259),
    earlyTermWidth: dayToX(273) - dayToX(259),
    fullTermX: dayToX(273),
    fullTermWidth: dayToX(287) - dayToX(273),
    dueDateX: dayToX(280),
    segments,
    ticks,
  };
}

export function buildGrowthChart(currentWeek: number) {
  const width = 640;
  const height = 228;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 32;
  const padBottom = 40;
  const minWeek = 4;
  const maxWeek = 40;
  const maxCm = 55;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const weekToX = (w: number) =>
    padLeft + ((Math.max(minWeek, Math.min(maxWeek, w)) - minWeek) / (maxWeek - minWeek)) * plotWidth;
  const cmToY = (cm: number) =>
    padTop + (1 - Math.max(0, Math.min(maxCm, cm)) / maxCm) * plotHeight;

  const pts = FETAL_GROWTH_DATA.map((row) => ({
    ...row,
    x: weekToX(row.week),
    y: cmToY(row.lengthCm),
  }));

  const pathD = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const baseLineY = padTop + plotHeight;
  const areaD = `${pathD} L ${pts[pts.length - 1].x.toFixed(1)} ${baseLineY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseLineY.toFixed(1)} Z`;

  const clampedWeek = Math.max(minWeek, Math.min(maxWeek, Math.floor(currentWeek)));
  const activePoint = pts.find((p) => p.week === clampedWeek) ?? pts[0];

  const yTicks = [0, 10, 20, 30, 40, 50].map((cm) => ({ cm, y: cmToY(cm) }));
  const xTicks = [4, 8, 12, 14, 20, 24, 28, 32, 36, 40].map((week) => ({ week, x: weekToX(week) }));
  const crlDividerX = weekToX(13.5);

  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    baseLineY,
    pathD,
    areaD,
    activePoint,
    yTicks,
    xTicks,
    crlDividerX,
    points: pts,
  };
}
