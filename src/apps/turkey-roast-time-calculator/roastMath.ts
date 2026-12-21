export type CutId =
  | 'whole-turkey'
  | 'turkey-breast'
  | 'prime-rib'
  | 'pork-roast'
  | 'leg-of-lamb'
  | 'whole-chicken'
  | 'ham-bone-in';

export type StuffingMode = 'unstuffed' | 'stuffed';

export type BeefDoneness = 'rare' | 'medium-rare' | 'medium';

export type ThawMethod = 'fridge' | 'cold-water' | 'fresh';

export type UnitSystem = 'imperial' | 'metric';

export type UsdaCategory = 'poultry' | 'red-meat' | 'ham';

export type PresetId =
  | 'thanksgiving-turkey'
  | 'christmas-prime-rib'
  | 'sunday-roast-chicken'
  | 'easter-bone-in-ham';

export type ValidationErrorKey =
  | 'errWeightRange'
  | 'errPrepMinutes'
  | 'errServeDate'
  | 'errServeTime';

export type CutSpec = {
  id: CutId;
  minLb: number;
  maxLb: number;
  defaultLb: number;
  defaultPrepMinutes: number;
  ovenTempF: number;
  safeTempF: number;
  restMinStandard: number;
  restMinLarge: number;
  largeThresholdLb: number;
  safeHoldDaysMin: number;
  safeHoldDaysMax: number;
  supportsStuffing: boolean;
  supportsDoneness: boolean;
  usdaCategory: UsdaCategory;
};

export type RoastInput = {
  cut: CutId;
  weight: number;
  unitSystem: UnitSystem;
  stuffing: StuffingMode;
  doneness: BeefDoneness;
  thawMethod: ThawMethod;
  prepMinutes: number;
  serveDate: string;
  serveTime: string;
};

export type DateTimeParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  isoDate: string;
  time24: string;
  weekdayIndex: number; // 0 = Sunday .. 6 = Saturday
};

export type TimelineStepId =
  | 'thaw-start'
  | 'prep-preheat'
  | 'oven-in'
  | 'temp-check'
  | 'remove-rest'
  | 'serve';

export type TimelineStep = {
  id: TimelineStepId;
  timestampMs: number;
  parts: DateTimeParts;
  offsetFromServeMinutes: number; // <= 0
  dayOffsetFromServe: number; // <= 0
  targetTempF?: number;
  targetTempC?: number;
  pullTempF?: number;
  pullTempC?: number;
};

export type TimelineBarSegment = {
  id: 'thaw' | 'prep' | 'cook' | 'rest';
  minutes: number;
  startPct: number;
  widthPct: number;
};

export type RoastCalculation = {
  cutSpec: CutSpec;
  weightLb: number;
  weightKg: number;
  ovenTempF: number;
  ovenTempC: number;
  pullTempF: number;
  pullTempC: number;
  targetTempF: number;
  targetTempC: number;
  usdaSafeMinF: number;
  usdaSafeMinC: number;
  belowUsdaMinimum: boolean;
  carryoverRiseF: number;
  carryoverRiseC: number;
  cookLowMinutes: number;
  cookHighMinutes: number;
  cookMidMinutes: number;
  cookBracketLabel: string;
  thawMinMinutes: number;
  thawMaxMinutes: number;
  thawPlannedMinutes: number;
  coldWaterIntervals: number;
  coldWaterRefills: number;
  prepMinutes: number;
  restMinutes: number;
  probeLeadMinutes: number;
  totalKitchenMinutes: number; // prep + cook + rest
  totalPlanMinutes: number; // thaw + prep + cook + rest
  safeHoldDaysMin: number;
  safeHoldDaysMax: number;
  steps: TimelineStep[];
  fullTimelineSegments: TimelineBarSegment[];
  cookDaySegments: TimelineBarSegment[];
};

export type PrintableSummaryLabels = {
  heading: string;
  cutLine: string;
  cutName: string;
  weightLine: string;
  ovenLine: string;
  thawMethodLine: string;
  thawMethodName: string;
  thawDurationLine: string;
  waterChangeLine: string;
  cookRangeLine: string;
  targetTempLine: string;
  pullTempLine: string;
  restLine: string;
  fridgeHoldLine: string;
  scheduleHeading: string;
  stepLabels: Record<TimelineStepId, string>;
  disclaimer: string;
  unitLb: string;
  unitKg: string;
  unitHoursShort: string;
  unitMinutesShort: string;
  unitDaysShort: string;
  waterChangesSuffix: string;
  waterRefillsSuffix: string;
  dayLabel: (isoDate: string) => string;
  formatClock: (parts: DateTimeParts) => string;
};

export const LB_TO_KG = 0.45359237;
export const KG_TO_LB = 1 / LB_TO_KG;
export const PREP_BOUNDS = { min: 10, max: 120 } as const;

export const CUT_ORDER: readonly CutId[] = [
  'whole-turkey',
  'turkey-breast',
  'prime-rib',
  'pork-roast',
  'leg-of-lamb',
  'whole-chicken',
  'ham-bone-in',
] as const;

export const CUT_SPECS: Record<CutId, CutSpec> = {
  'whole-turkey': {
    id: 'whole-turkey',
    minLb: 8,
    maxLb: 30,
    defaultLb: 14,
    defaultPrepMinutes: 45,
    ovenTempF: 325,
    safeTempF: 165,
    restMinStandard: 20,
    restMinLarge: 30,
    largeThresholdLb: 14,
    safeHoldDaysMin: 1,
    safeHoldDaysMax: 2,
    supportsStuffing: true,
    supportsDoneness: false,
    usdaCategory: 'poultry',
  },
  'turkey-breast': {
    id: 'turkey-breast',
    minLb: 4,
    maxLb: 10,
    defaultLb: 6,
    defaultPrepMinutes: 30,
    ovenTempF: 325,
    safeTempF: 165,
    restMinStandard: 15,
    restMinLarge: 20,
    largeThresholdLb: 8,
    safeHoldDaysMin: 1,
    safeHoldDaysMax: 2,
    supportsStuffing: false,
    supportsDoneness: false,
    usdaCategory: 'poultry',
  },
  'prime-rib': {
    id: 'prime-rib',
    minLb: 3,
    maxLb: 20,
    defaultLb: 7,
    defaultPrepMinutes: 35,
    ovenTempF: 325,
    safeTempF: 145,
    restMinStandard: 20,
    restMinLarge: 25,
    largeThresholdLb: 10,
    safeHoldDaysMin: 3,
    safeHoldDaysMax: 5,
    supportsStuffing: false,
    supportsDoneness: true,
    usdaCategory: 'red-meat',
  },
  'pork-roast': {
    id: 'pork-roast',
    minLb: 2,
    maxLb: 12,
    defaultLb: 4,
    defaultPrepMinutes: 30,
    ovenTempF: 325,
    safeTempF: 145,
    restMinStandard: 15,
    restMinLarge: 20,
    largeThresholdLb: 8,
    safeHoldDaysMin: 3,
    safeHoldDaysMax: 5,
    supportsStuffing: false,
    supportsDoneness: false,
    usdaCategory: 'red-meat',
  },
  'leg-of-lamb': {
    id: 'leg-of-lamb',
    minLb: 3,
    maxLb: 10,
    defaultLb: 5,
    defaultPrepMinutes: 35,
    ovenTempF: 325,
    safeTempF: 145,
    restMinStandard: 15,
    restMinLarge: 20,
    largeThresholdLb: 7,
    safeHoldDaysMin: 3,
    safeHoldDaysMax: 5,
    supportsStuffing: false,
    supportsDoneness: false,
    usdaCategory: 'red-meat',
  },
  'whole-chicken': {
    id: 'whole-chicken',
    minLb: 2.5,
    maxLb: 8,
    defaultLb: 4.5,
    defaultPrepMinutes: 25,
    ovenTempF: 350,
    safeTempF: 165,
    restMinStandard: 15,
    restMinLarge: 15,
    largeThresholdLb: 8,
    safeHoldDaysMin: 1,
    safeHoldDaysMax: 2,
    supportsStuffing: false,
    supportsDoneness: false,
    usdaCategory: 'poultry',
  },
  'ham-bone-in': {
    id: 'ham-bone-in',
    minLb: 4,
    maxLb: 16,
    defaultLb: 9,
    defaultPrepMinutes: 25,
    ovenTempF: 325,
    safeTempF: 140,
    restMinStandard: 15,
    restMinLarge: 20,
    largeThresholdLb: 12,
    safeHoldDaysMin: 3,
    safeHoldDaysMax: 5,
    supportsStuffing: false,
    supportsDoneness: false,
    usdaCategory: 'ham',
  },
};

export const PRESET_ORDER: readonly PresetId[] = [
  'thanksgiving-turkey',
  'christmas-prime-rib',
  'sunday-roast-chicken',
  'easter-bone-in-ham',
] as const;

export const PRESETS: Record<PresetId, RoastInput> = {
  'thanksgiving-turkey': {
    cut: 'whole-turkey',
    weight: 14,
    unitSystem: 'imperial',
    stuffing: 'unstuffed',
    doneness: 'medium-rare',
    thawMethod: 'fridge',
    prepMinutes: 45,
    serveDate: '2026-11-26',
    serveTime: '18:00',
  },
  'christmas-prime-rib': {
    cut: 'prime-rib',
    weight: 7,
    unitSystem: 'imperial',
    stuffing: 'unstuffed',
    doneness: 'medium-rare',
    thawMethod: 'fridge',
    prepMinutes: 35,
    serveDate: '2026-12-25',
    serveTime: '18:30',
  },
  'sunday-roast-chicken': {
    cut: 'whole-chicken',
    weight: 4.5,
    unitSystem: 'imperial',
    stuffing: 'unstuffed',
    doneness: 'medium',
    thawMethod: 'fresh',
    prepMinutes: 25,
    serveDate: '2026-11-29',
    serveTime: '17:30',
  },
  'easter-bone-in-ham': {
    cut: 'ham-bone-in',
    weight: 9,
    unitSystem: 'imperial',
    stuffing: 'unstuffed',
    doneness: 'medium',
    thawMethod: 'fridge',
    prepMinutes: 25,
    serveDate: '2027-03-28',
    serveTime: '16:00',
  },
};

export const DEFAULT_INPUT: RoastInput = { ...PRESETS['thanksgiving-turkey'] };

export function lbToKg(lb: number): number {
  return lb * LB_TO_KG;
}

export function kgToLb(kg: number): number {
  return kg * KG_TO_LB;
}

export function fToC(tempF: number): number {
  return Math.round(((tempF - 32) * 5) / 9);
}

export function cToF(tempC: number): number {
  return Math.round((tempC * 9) / 5 + 32);
}

export function roundWeight(value: number): number {
  return Math.round(value * 10) / 10;
}

export function convertWeight(value: number, from: UnitSystem, to: UnitSystem): number {
  if (from === to) return roundWeight(value);
  return roundWeight(to === 'metric' ? lbToKg(value) : kgToLb(value));
}

export function weightBoundsForUnit(
  cut: CutId,
  unitSystem: UnitSystem,
): { min: number; max: number } {
  const spec = CUT_SPECS[cut];
  if (unitSystem === 'imperial') {
    return { min: spec.minLb, max: spec.maxLb };
  }
  return {
    min: Math.round(lbToKg(spec.minLb) * 10) / 10,
    max: Math.round(lbToKg(spec.maxLb) * 10) / 10,
  };
}

export function parseServeDate(isoDate: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function parseServeTime(time24: string): { hour: number; minute: number } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(time24.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function timestampToParts(timestampMs: number): DateTimeParts {
  const d = new Date(timestampMs);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  return {
    year,
    month,
    day,
    hour,
    minute,
    isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
    time24: `${pad2(hour)}:${pad2(minute)}`,
    weekdayIndex: d.getUTCDay(),
  };
}

function dayNumberUtc(parts: { year: number; month: number; day: number }): number {
  return Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000);
}

export function validateInput(input: RoastInput): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];
  const bounds = weightBoundsForUnit(input.cut, input.unitSystem);

  if (!Number.isFinite(input.weight) || input.weight < bounds.min || input.weight > bounds.max) {
    errors.push('errWeightRange');
  }
  if (
    !Number.isFinite(input.prepMinutes) ||
    input.prepMinutes < PREP_BOUNDS.min ||
    input.prepMinutes > PREP_BOUNDS.max
  ) {
    errors.push('errPrepMinutes');
  }
  if (!parseServeDate(input.serveDate)) {
    errors.push('errServeDate');
  }
  if (!parseServeTime(input.serveTime)) {
    errors.push('errServeTime');
  }
  return errors;
}

type UsdaBracket = {
  minLb: number;
  maxLb: number;
  lowMin: number;
  highMin: number;
  label: string;
};

const WHOLE_TURKEY_UNSTUFFED: readonly UsdaBracket[] = [
  { minLb: 8, maxLb: 12, lowMin: 165, highMin: 180, label: '8–12 lb' },
  { minLb: 12, maxLb: 14, lowMin: 180, highMin: 225, label: '12–14 lb' },
  { minLb: 14, maxLb: 18, lowMin: 225, highMin: 255, label: '14–18 lb' },
  { minLb: 18, maxLb: 20, lowMin: 255, highMin: 270, label: '18–20 lb' },
  { minLb: 20, maxLb: 24, lowMin: 270, highMin: 300, label: '20–24 lb' },
];

const WHOLE_TURKEY_STUFFED: readonly UsdaBracket[] = [
  { minLb: 8, maxLb: 12, lowMin: 180, highMin: 210, label: '8–12 lb' },
  { minLb: 12, maxLb: 14, lowMin: 210, highMin: 240, label: '12–14 lb' },
  { minLb: 14, maxLb: 18, lowMin: 240, highMin: 255, label: '14–18 lb' },
  { minLb: 18, maxLb: 20, lowMin: 255, highMin: 285, label: '18–20 lb' },
  { minLb: 20, maxLb: 24, lowMin: 285, highMin: 315, label: '20–24 lb' },
];

const TURKEY_BREAST_BRACKETS: readonly UsdaBracket[] = [
  { minLb: 4, maxLb: 6, lowMin: 90, highMin: 135, label: '4–6 lb' },
  { minLb: 6, maxLb: 8, lowMin: 135, highMin: 195, label: '6–8 lb' },
];

function computeCookingRange(
  cut: CutId,
  weightLb: number,
  stuffing: StuffingMode,
  doneness: BeefDoneness,
): { lowMin: number; highMin: number; bracketLabel: string } {
  if (cut === 'whole-turkey') {
    const table = stuffing === 'stuffed' ? WHOLE_TURKEY_STUFFED : WHOLE_TURKEY_UNSTUFFED;
    for (let i = 0; i < table.length; i += 1) {
      const row = table[i];
      const isLast = i === table.length - 1;
      if (weightLb >= row.minLb && (isLast ? weightLb <= row.maxLb : weightLb < row.maxLb)) {
        return { lowMin: row.lowMin, highMin: row.highMin, bracketLabel: row.label };
      }
    }
    const extraLb = Math.max(0, weightLb - 24);
    const rate = stuffing === 'stuffed' ? 17 : 15;
    const base = stuffing === 'stuffed' ? 315 : 300;
    const mid = base + extraLb * rate;
    return {
      lowMin: Math.round(mid - 15),
      highMin: Math.round(mid + 15),
      bracketLabel: '> 24 lb',
    };
  }

  if (cut === 'turkey-breast') {
    for (let i = 0; i < TURKEY_BREAST_BRACKETS.length; i += 1) {
      const row = TURKEY_BREAST_BRACKETS[i];
      const isLast = i === TURKEY_BREAST_BRACKETS.length - 1;
      if (weightLb >= row.minLb && (isLast ? weightLb <= row.maxLb : weightLb < row.maxLb)) {
        return { lowMin: row.lowMin, highMin: row.highMin, bracketLabel: row.label };
      }
    }
    const extraLb = Math.max(0, weightLb - 8);
    const mid = 195 + extraLb * 25;
    return {
      lowMin: Math.round(mid - 15),
      highMin: Math.round(mid + 15),
      bracketLabel: '> 8 lb',
    };
  }

  if (cut === 'prime-rib') {
    const rateMap: Record<BeefDoneness, [number, number]> = {
      rare: [13, 17],
      'medium-rare': [16, 20],
      medium: [20, 24],
    };
    const [lowRate, highRate] = rateMap[doneness];
    return {
      lowMin: Math.round(weightLb * lowRate),
      highMin: Math.round(weightLb * highRate),
      bracketLabel: `${lowRate}–${highRate} min/lb`,
    };
  }

  if (cut === 'pork-roast') {
    return {
      lowMin: Math.round(weightLb * 22),
      highMin: Math.round(weightLb * 28),
      bracketLabel: '22–28 min/lb',
    };
  }

  if (cut === 'leg-of-lamb') {
    return {
      lowMin: Math.round(weightLb * 20),
      highMin: Math.round(weightLb * 25),
      bracketLabel: '20–25 min/lb',
    };
  }

  if (cut === 'whole-chicken') {
    return {
      lowMin: Math.round(weightLb * 18),
      highMin: Math.round(weightLb * 22),
      bracketLabel: '18–22 min/lb',
    };
  }

  // ham-bone-in (fully cooked reheat)
  return {
    lowMin: Math.round(weightLb * 15),
    highMin: Math.round(weightLb * 18),
    bracketLabel: '15–18 min/lb',
  };
}

function computeTemperatures(
  cutSpec: CutSpec,
  doneness: BeefDoneness,
): {
  pullTempF: number;
  targetTempF: number;
  carryoverRiseF: number;
  belowUsdaMinimum: boolean;
} {
  if (cutSpec.id === 'prime-rib') {
    if (doneness === 'rare') {
      return { pullTempF: 120, targetTempF: 125, carryoverRiseF: 5, belowUsdaMinimum: true };
    }
    if (doneness === 'medium-rare') {
      return { pullTempF: 128, targetTempF: 135, carryoverRiseF: 7, belowUsdaMinimum: true };
    }
    return { pullTempF: 140, targetTempF: 145, carryoverRiseF: 5, belowUsdaMinimum: false };
  }

  if (cutSpec.id === 'pork-roast' || cutSpec.id === 'leg-of-lamb') {
    return {
      pullTempF: 140,
      targetTempF: cutSpec.safeTempF,
      carryoverRiseF: 5,
      belowUsdaMinimum: false,
    };
  }

  if (cutSpec.id === 'ham-bone-in') {
    return {
      pullTempF: 135,
      targetTempF: cutSpec.safeTempF,
      carryoverRiseF: 5,
      belowUsdaMinimum: false,
    };
  }

  // Poultry: pull right at 165°F (USDA safe minimum for whole birds/breasts & stuffing)
  return {
    pullTempF: cutSpec.safeTempF,
    targetTempF: cutSpec.safeTempF,
    carryoverRiseF: 0,
    belowUsdaMinimum: false,
  };
}

export function buildBarSegments(
  durations: readonly { id: 'thaw' | 'prep' | 'cook' | 'rest'; minutes: number }[],
): TimelineBarSegment[] {
  const positiveDurations: { id: 'thaw' | 'prep' | 'cook' | 'rest'; minutes: number }[] =
    durations.filter((d) => d.minutes > 0);
  const minuteValues: number[] = positiveDurations.map((d) => d.minutes);
  const total = minuteValues.reduce((sum, v) => sum + v, 0);
  if (total <= 0) return [];

  let cursor = 0;
  const out: TimelineBarSegment[] = [];
  for (let i = 0; i < positiveDurations.length; i += 1) {
    const item = positiveDurations[i];
    const widthPct = (item.minutes / total) * 100;
    out.push({
      id: item.id,
      minutes: item.minutes,
      startPct: cursor,
      widthPct,
    });
    cursor += widthPct;
  }
  return out;
}

export function calculateRoastSchedule(input: RoastInput): RoastCalculation | null {
  const errors = validateInput(input);
  if (errors.length > 0) return null;

  const dateParts = parseServeDate(input.serveDate);
  const timeParts = parseServeTime(input.serveTime);
  if (!dateParts || !timeParts) return null;

  const cutSpec = CUT_SPECS[input.cut];
  const weightLb = input.unitSystem === 'imperial' ? input.weight : kgToLb(input.weight);
  const weightKg = input.unitSystem === 'metric' ? input.weight : lbToKg(input.weight);

  const range = computeCookingRange(input.cut, weightLb, input.stuffing, input.doneness);
  const cookLowMinutes = range.lowMin;
  const cookHighMinutes = range.highMin;
  const cookMidMinutes = Math.round((cookLowMinutes + cookHighMinutes) / 2);

  const temps = computeTemperatures(cutSpec, input.doneness);

  const restMinutes =
    weightLb > cutSpec.largeThresholdLb ? cutSpec.restMinLarge : cutSpec.restMinStandard;

  const probeLeadMinutes =
    cookMidMinutes >= 120 ? 30 : cookMidMinutes >= 60 ? 20 : 15;

  const prepMinutes = Math.round(input.prepMinutes);

  // Thawing calculations (USDA FSIS)
  let thawMinMinutes = 0;
  let thawMaxMinutes = 0;
  let thawPlannedMinutes = 0;
  let coldWaterIntervals = 0;
  let coldWaterRefills = 0;

  if (input.thawMethod === 'fridge') {
    // 24 hours per 4–5 lb (use conservative 4 lb/24h = 6 h/lb for planned start)
    thawMinMinutes = Math.round((weightLb / 5) * 24 * 60);
    thawMaxMinutes = Math.round((weightLb / 4) * 24 * 60);
    thawPlannedMinutes = thawMaxMinutes;
  } else if (input.thawMethod === 'cold-water') {
    // ~30 min per lb, changing cold water every 30 min
    thawPlannedMinutes = Math.round(weightLb * 30);
    thawMinMinutes = thawPlannedMinutes;
    thawMaxMinutes = thawPlannedMinutes;
    coldWaterIntervals = Math.max(1, Math.ceil(thawPlannedMinutes / 30));
    coldWaterRefills = Math.max(0, coldWaterIntervals - 1);
  }

  const serveMs = Date.UTC(
    dateParts.year,
    dateParts.month - 1,
    dateParts.day,
    timeParts.hour,
    timeParts.minute,
  );
  const serveDayNum = dayNumberUtc(dateParts);
  const minuteMs = 60_000;

  const restStartMs = serveMs - restMinutes * minuteMs;
  const ovenInMs = restStartMs - cookMidMinutes * minuteMs;
  const tempCheckMs = restStartMs - probeLeadMinutes * minuteMs;
  const prepStartMs = ovenInMs - prepMinutes * minuteMs;
  const thawStartMs = prepStartMs - thawPlannedMinutes * minuteMs;

  const makeStep = (
    id: TimelineStepId,
    timestampMs: number,
    extra?: Pick<TimelineStep, 'targetTempF' | 'targetTempC' | 'pullTempF' | 'pullTempC'>,
  ): TimelineStep => {
    const parts = timestampToParts(timestampMs);
    return {
      id,
      timestampMs,
      parts,
      offsetFromServeMinutes: Math.round((timestampMs - serveMs) / minuteMs),
      dayOffsetFromServe: dayNumberUtc(parts) - serveDayNum,
      ...extra,
    };
  };

  const steps: TimelineStep[] = [];
  if (thawPlannedMinutes > 0) {
    steps.push(makeStep('thaw-start', thawStartMs));
  }
  steps.push(makeStep('prep-preheat', prepStartMs));
  steps.push(makeStep('oven-in', ovenInMs));
  steps.push(
    makeStep('temp-check', tempCheckMs, {
      targetTempF: temps.targetTempF,
      targetTempC: fToC(temps.targetTempF),
      pullTempF: temps.pullTempF,
      pullTempC: fToC(temps.pullTempF),
    }),
  );
  steps.push(
    makeStep('remove-rest', restStartMs, {
      pullTempF: temps.pullTempF,
      pullTempC: fToC(temps.pullTempF),
      targetTempF: temps.targetTempF,
      targetTempC: fToC(temps.targetTempF),
    }),
  );
  steps.push(
    makeStep('serve', serveMs, {
      targetTempF: temps.targetTempF,
      targetTempC: fToC(temps.targetTempF),
    }),
  );

  const totalKitchenMinutes = prepMinutes + cookMidMinutes + restMinutes;
  const totalPlanMinutes = thawPlannedMinutes + totalKitchenMinutes;

  const fullTimelineSegments = buildBarSegments([
    { id: 'thaw', minutes: thawPlannedMinutes },
    { id: 'prep', minutes: prepMinutes },
    { id: 'cook', minutes: cookMidMinutes },
    { id: 'rest', minutes: restMinutes },
  ]);

  const cookDaySegments = buildBarSegments([
    { id: 'prep', minutes: prepMinutes },
    { id: 'cook', minutes: cookMidMinutes },
    { id: 'rest', minutes: restMinutes },
  ]);

  return {
    cutSpec,
    weightLb,
    weightKg,
    ovenTempF: cutSpec.ovenTempF,
    ovenTempC: fToC(cutSpec.ovenTempF),
    pullTempF: temps.pullTempF,
    pullTempC: fToC(temps.pullTempF),
    targetTempF: temps.targetTempF,
    targetTempC: fToC(temps.targetTempF),
    usdaSafeMinF: cutSpec.safeTempF,
    usdaSafeMinC: fToC(cutSpec.safeTempF),
    belowUsdaMinimum: temps.belowUsdaMinimum,
    carryoverRiseF: temps.carryoverRiseF,
    carryoverRiseC: Math.round((temps.carryoverRiseF * 5) / 9),
    cookLowMinutes,
    cookHighMinutes,
    cookMidMinutes,
    cookBracketLabel: range.bracketLabel,
    thawMinMinutes,
    thawMaxMinutes,
    thawPlannedMinutes,
    coldWaterIntervals,
    coldWaterRefills,
    prepMinutes,
    restMinutes,
    probeLeadMinutes,
    totalKitchenMinutes,
    totalPlanMinutes,
    safeHoldDaysMin: cutSpec.safeHoldDaysMin,
    safeHoldDaysMax: cutSpec.safeHoldDaysMax,
    steps,
    fullTimelineSegments,
    cookDaySegments,
  };
}

export function formatDuration(
  totalMinutes: number,
  labels: { days: string; hours: string; minutes: string },
): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const days = Math.floor(safe / 1440);
  const remAfterDays = safe % 1440;
  const hours = Math.floor(remAfterDays / 60);
  const minutes = remAfterDays % 60;

  const chunks: string[] = [];
  if (days > 0) chunks.push(`${days}${labels.days}`);
  if (hours > 0) chunks.push(`${hours}${labels.hours}`);
  if (minutes > 0 || chunks.length === 0) chunks.push(`${minutes}${labels.minutes}`);
  return chunks.join(' ');
}

export function buildPrintableSummary(
  calc: RoastCalculation,
  input: RoastInput,
  labels: PrintableSummaryLabels,
): string {
  const durLabels = {
    days: labels.unitDaysShort,
    hours: labels.unitHoursShort,
    minutes: labels.unitMinutesShort,
  };
  const weightText =
    input.unitSystem === 'imperial'
      ? `${roundWeight(calc.weightLb)} ${labels.unitLb}`
      : `${roundWeight(calc.weightKg)} ${labels.unitKg}`;
  const ovenText =
    input.unitSystem === 'imperial'
      ? `${calc.ovenTempF}°F (${calc.ovenTempC}°C)`
      : `${calc.ovenTempC}°C (${calc.ovenTempF}°F)`;
  const targetTempText =
    input.unitSystem === 'imperial'
      ? `${calc.targetTempF}°F (${calc.targetTempC}°C)`
      : `${calc.targetTempC}°C (${calc.targetTempF}°F)`;
  const pullTempText =
    input.unitSystem === 'imperial'
      ? `${calc.pullTempF}°F (${calc.pullTempC}°C)`
      : `${calc.pullTempC}°C (${calc.pullTempF}°F)`;

  const lines: string[] = [
    labels.heading,
    '='.repeat(Math.max(12, Math.min(48, labels.heading.length))),
    `${labels.cutLine}: ${labels.cutName}`,
    `${labels.weightLine}: ${weightText}`,
    `${labels.ovenLine}: ${ovenText}`,
    `${labels.thawMethodLine}: ${labels.thawMethodName}`,
  ];

  if (calc.thawPlannedMinutes > 0) {
    lines.push(
      `${labels.thawDurationLine}: ${formatDuration(calc.thawPlannedMinutes, durLabels)}`,
    );
  }
  if (input.thawMethod === 'cold-water' && calc.coldWaterIntervals > 0) {
    lines.push(
      `${labels.waterChangeLine}: ${calc.coldWaterIntervals} ${labels.waterChangesSuffix} (${calc.coldWaterRefills} ${labels.waterRefillsSuffix})`,
    );
  }

  lines.push(
    `${labels.cookRangeLine}: ${formatDuration(calc.cookLowMinutes, durLabels)} – ${formatDuration(calc.cookHighMinutes, durLabels)} (${calc.cookBracketLabel})`,
    `${labels.pullTempLine}: ${pullTempText}`,
    `${labels.targetTempLine}: ${targetTempText}`,
    `${labels.restLine}: ${formatDuration(calc.restMinutes, durLabels)}`,
    `${labels.fridgeHoldLine}: ${calc.safeHoldDaysMin}–${calc.safeHoldDaysMax} ${labels.unitDaysShort}`,
    '',
    labels.scheduleHeading,
    '-'.repeat(Math.max(12, Math.min(40, labels.scheduleHeading.length))),
  );

  for (const step of calc.steps) {
    const label = labels.stepLabels[step.id];
    const dateStr = labels.dayLabel(step.parts.isoDate);
    const clockStr = labels.formatClock(step.parts);
    lines.push(`- ${dateStr} ${clockStr} — ${label}`);
  }

  lines.push('', labels.disclaimer);
  return lines.join('\n');
}
