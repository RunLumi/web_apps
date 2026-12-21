export type ModelMode = 'onset' | 'bolus';

export type SleepZone = 'deep-sleep' | 'caution' | 'alert';

export type MetabolizerProfileId =
  | 'fast'
  | 'mild'
  | 'average'
  | 'slow'
  | 'oc'
  | 'pregnancy'
  | 'custom';

export type BeverageId =
  | 'espresso-single'
  | 'espresso-double'
  | 'drip-coffee'
  | 'cold-brew'
  | 'vietnamese-phin'
  | 'matcha-latte'
  | 'green-tea'
  | 'black-tea'
  | 'cola'
  | 'energy-drink'
  | 'pre-workout'
  | 'dark-chocolate';

export type MetabolizerProfile = {
  id: Exclude<MetabolizerProfileId, 'custom'>;
  halfLifeHours: number;
};

export type BeveragePreset = {
  id: BeverageId;
  mg: number;
  servingMl?: number;
  servingGrams?: number;
  servingScoops?: number;
  category: 'coffee' | 'tea' | 'cold' | 'other';
};

export type CaffeineEntry = {
  id: string;
  beverageId: BeverageId | 'custom';
  customLabel?: string;
  mg: number;
  /** Minutes from Day 1 00:00 (0..1439). */
  timeMinutes: number;
};

export type PlannerSettings = {
  halfLifeHours: number;
  modelMode: ModelMode;
  onsetMinutes: number;
  /** Bedtime clock time in minutes from 00:00 (0..1439). Values < 720 are treated as after midnight (Day 2). */
  bedtimeMinutes: number;
  sleepThresholdMg: number;
  dailyLimitMg: number;
};

export type ValidationErrorCode =
  | 'invalidHalfLife'
  | 'invalidOnset'
  | 'invalidBedtime'
  | 'invalidThreshold'
  | 'invalidDailyLimit'
  | 'invalidDose'
  | 'invalidTime'
  | 'tooManyEntries';

export type CurvePoint = {
  minute: number;
  elapsedHours: number;
  day: 1 | 2 | 3;
  mg: number;
  zone: SleepZone;
};

export type ClearanceMilestone = {
  thresholdMg: number;
  /** Minute from Day 1 00:00 when caffeine drops to or below thresholdMg after last peak. Null if still above within 72h. */
  minute: number | null;
  /** True if already below threshold across the entire timeline. */
  neverExceeded: boolean;
};

export type PeakInfo = {
  mg: number;
  minute: number;
};

export type SimulationResult = {
  curve: CurvePoint[];
  totalDailyMg: number;
  budgetFraction: number;
  overDailyBudget: boolean;
  effectiveBedtimeMinute: number;
  morningAfterMinute: number;
  bedtimeMg: number;
  bedtimeZone: SleepZone;
  morningAfterMg: number;
  morningAfterZone: SleepZone;
  meetsThresholdAtBedtime: boolean;
  peak: PeakInfo;
  clearanceBelow50: ClearanceMilestone;
  clearanceBelow25: ClearanceMilestone;
  clearanceBelowThreshold: ClearanceMilestone;
  sortedEntries: CaffeineEntry[];
  entryContributionsAtBedtime: Array<{
    entryId: string;
    remainingMg: number;
    shareOfBedtime: number;
  }>;
};

export type CutoffStatus = 'ok' | 'anytime' | 'previous-day' | 'already-over';

export type CutoffEstimate = {
  status: CutoffStatus;
  /** Latest Day-relative minute (may be negative for previous day). Null when 'anytime' or 'already-over'. */
  latestMinute: number | null;
  /** Total hours required from ingestion to fall from doseMg to targetMg. */
  clearanceHours: number;
};

export type CutoffRow = {
  beverageId: BeverageId | 'custom';
  mg: number;
  standalone: CutoffEstimate;
  adjusted: CutoffEstimate;
};

export type FormattedClockOffset = {
  hhmm: string;
  dayOffset: number;
};

export type SummaryLabels = {
  title: string;
  halfLifeLabel: string;
  modelLabel: string;
  bedtimeLabel: string;
  thresholdLabel: string;
  dailyLimitLabel: string;
  totalIntakeLabel: string;
  peakLabel: string;
  atBedtimeLabel: string;
  nextMorningLabel: string;
  scheduleHeading: string;
  emptySchedule: string;
  cutoffHeading: string;
  cutoffAnytime: string;
  cutoffAlreadyOver: string;
  previousDaySuffix: string;
  nextDaySuffix: string;
  mgUnit: string;
  hourUnit: string;
  disclaimer: string;
  entryName: (entry: CaffeineEntry) => string;
  zoneName: (zone: SleepZone) => string;
  cutoffName: (row: CutoffRow) => string;
};

export const HORIZON_MINUTES = 48 * 60; // 2880 min = 48 hours
export const CLEARANCE_SEARCH_LIMIT_MINUTES = 72 * 60; // 72 hours for slow metabolizers
export const ZONE_DEEP_SLEEP_MG = 25;
export const ZONE_CAUTION_MG = 50;
export const MORNING_AFTER_OFFSET_MINUTES = 8 * 60; // 8 hours after bedtime

export const BOUNDS = {
  halfLifeMin: 2.0,
  halfLifeMax: 14.0,
  halfLifeStep: 0.5,
  onsetMin: 0,
  onsetMax: 120,
  defaultOnset: 45,
  mgMin: 1,
  mgMax: 1000,
  thresholdMin: 5,
  thresholdMax: 200,
  dailyLimitMin: 50,
  dailyLimitMax: 1000,
  timeMin: 0,
  timeMax: 1439,
  maxEntries: 30,
} as const;

export const METABOLIZER_PROFILES: readonly MetabolizerProfile[] = [
  { id: 'fast', halfLifeHours: 3.0 },
  { id: 'mild', halfLifeHours: 4.0 },
  { id: 'average', halfLifeHours: 5.0 },
  { id: 'slow', halfLifeHours: 7.0 },
  { id: 'oc', halfLifeHours: 9.0 },
  { id: 'pregnancy', halfLifeHours: 10.5 },
] as const;

export const BEVERAGES: readonly BeveragePreset[] = [
  { id: 'espresso-single', mg: 63, servingMl: 30, category: 'coffee' },
  { id: 'espresso-double', mg: 126, servingMl: 60, category: 'coffee' },
  { id: 'drip-coffee', mg: 95, servingMl: 240, category: 'coffee' },
  { id: 'cold-brew', mg: 200, servingMl: 350, category: 'coffee' },
  { id: 'vietnamese-phin', mg: 140, servingMl: 120, category: 'coffee' },
  { id: 'matcha-latte', mg: 70, servingMl: 240, category: 'tea' },
  { id: 'green-tea', mg: 30, servingMl: 240, category: 'tea' },
  { id: 'black-tea', mg: 47, servingMl: 240, category: 'tea' },
  { id: 'cola', mg: 34, servingMl: 355, category: 'cold' },
  { id: 'energy-drink', mg: 80, servingMl: 250, category: 'cold' },
  { id: 'pre-workout', mg: 200, servingScoops: 1, category: 'other' },
  { id: 'dark-chocolate', mg: 40, servingGrams: 50, category: 'other' },
] as const;

export const DEFAULT_SETTINGS: PlannerSettings = {
  halfLifeHours: 5.0,
  modelMode: 'onset',
  onsetMinutes: BOUNDS.defaultOnset,
  bedtimeMinutes: 23 * 60, // 23:00
  sleepThresholdMg: 50,
  dailyLimitMg: 400,
};

export const DEFAULT_ENTRIES: readonly CaffeineEntry[] = [
  {
    id: 'sample-1',
    beverageId: 'drip-coffee',
    mg: 95,
    timeMinutes: 8 * 60, // 08:00
  },
  {
    id: 'sample-2',
    beverageId: 'green-tea',
    mg: 30,
    timeMinutes: 14 * 60 + 30, // 14:30
  },
] as const;

export function getBeverageById(id: BeverageId): BeveragePreset | undefined {
  return BEVERAGES.find((b) => b.id === id);
}

export function matchMetabolizerProfile(halfLifeHours: number): MetabolizerProfileId {
  const matched = METABOLIZER_PROFILES.find(
    (p) => Math.abs(p.halfLifeHours - halfLifeHours) < 0.001,
  );
  return matched ? matched.id : 'custom';
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const trimmed = hhmm.trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function formatDayOffsetClock(totalMinutes: number): FormattedClockOffset {
  const rounded = Math.round(totalMinutes);
  const dayOffset = Math.floor(rounded / 1440);
  const mod = ((rounded % 1440) + 1440) % 1440;
  const hours = Math.floor(mod / 60);
  const minutes = mod % 60;
  return {
    hhmm: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
    dayOffset,
  };
}

export function formatClockTime(totalMinutes: number): string {
  return formatDayOffsetClock(totalMinutes).hhmm;
}

/**
 * Bedtimes before 12:00 (00:00..11:59) are interpreted as late-night bedtimes
 * occurring after midnight at the end of Day 1 (i.e., Day 2 00:00..11:59).
 */
export function getEffectiveBedtimeMinute(bedtimeMinutes: number): number {
  return bedtimeMinutes < 12 * 60 ? bedtimeMinutes + 1440 : bedtimeMinutes;
}

export function getZone(mg: number): SleepZone {
  if (mg < ZONE_DEEP_SLEEP_MG) return 'deep-sleep';
  if (mg <= ZONE_CAUTION_MG) return 'caution';
  return 'alert';
}

/**
 * Single-dose pharmacokinetic model:
 * - 'bolus': instant absorption at t_0, then exponential elimination
 *   C(t) = dose * exp(-ln(2) * (t - t_0) / halfLife)
 * - 'onset': smooth raised-cosine absorption over onsetMinutes to peak,
 *   then exponential elimination from peak with the specified half-life.
 */
export function doseContributionAt(
  doseMg: number,
  doseMinute: number,
  queryMinute: number,
  halfLifeHours: number,
  modelMode: ModelMode,
  onsetMinutes: number = BOUNDS.defaultOnset,
): number {
  if (doseMg <= 0 || !Number.isFinite(doseMg) || !Number.isFinite(halfLifeHours) || halfLifeHours <= 0) {
    return 0;
  }
  const dt = queryMinute - doseMinute;
  if (dt < 0) return 0;

  const halfLifeMinutes = halfLifeHours * 60;
  const effectiveOnset =
    modelMode === 'onset' ? Math.max(0, Math.min(BOUNDS.onsetMax, onsetMinutes)) : 0;

  if (effectiveOnset > 0 && dt < effectiveOnset) {
    return doseMg * (0.5 - 0.5 * Math.cos((Math.PI * dt) / effectiveOnset));
  }

  const elapsedDecay = dt - effectiveOnset;
  return doseMg * Math.exp(-Math.LN2 * (elapsedDecay / halfLifeMinutes));
}

export function totalCaffeineAt(
  entries: readonly CaffeineEntry[],
  queryMinute: number,
  halfLifeHours: number,
  modelMode: ModelMode,
  onsetMinutes: number = BOUNDS.defaultOnset,
): number {
  let sum = 0;
  for (const entry of entries) {
    sum += doseContributionAt(
      entry.mg,
      entry.timeMinutes,
      queryMinute,
      halfLifeHours,
      modelMode,
      onsetMinutes,
    );
  }
  return sum;
}

export function validateSettings(settings: PlannerSettings): ValidationErrorCode[] {
  const errors: ValidationErrorCode[] = [];
  if (
    !Number.isFinite(settings.halfLifeHours) ||
    settings.halfLifeHours < BOUNDS.halfLifeMin ||
    settings.halfLifeHours > BOUNDS.halfLifeMax
  ) {
    errors.push('invalidHalfLife');
  }
  if (
    !Number.isFinite(settings.onsetMinutes) ||
    settings.onsetMinutes < BOUNDS.onsetMin ||
    settings.onsetMinutes > BOUNDS.onsetMax
  ) {
    errors.push('invalidOnset');
  }
  if (
    !Number.isFinite(settings.bedtimeMinutes) ||
    settings.bedtimeMinutes < BOUNDS.timeMin ||
    settings.bedtimeMinutes > BOUNDS.timeMax
  ) {
    errors.push('invalidBedtime');
  }
  if (
    !Number.isFinite(settings.sleepThresholdMg) ||
    settings.sleepThresholdMg < BOUNDS.thresholdMin ||
    settings.sleepThresholdMg > BOUNDS.thresholdMax
  ) {
    errors.push('invalidThreshold');
  }
  if (
    !Number.isFinite(settings.dailyLimitMg) ||
    settings.dailyLimitMg < BOUNDS.dailyLimitMin ||
    settings.dailyLimitMg > BOUNDS.dailyLimitMax
  ) {
    errors.push('invalidDailyLimit');
  }
  return errors;
}

export function validateEntry(
  entry: { mg: number; timeMinutes: number },
  existingCount: number,
): ValidationErrorCode[] {
  const errors: ValidationErrorCode[] = [];
  if (existingCount >= BOUNDS.maxEntries) {
    errors.push('tooManyEntries');
  }
  if (!Number.isFinite(entry.mg) || entry.mg < BOUNDS.mgMin || entry.mg > BOUNDS.mgMax) {
    errors.push('invalidDose');
  }
  if (
    !Number.isFinite(entry.timeMinutes) ||
    entry.timeMinutes < BOUNDS.timeMin ||
    entry.timeMinutes > BOUNDS.timeMax
  ) {
    errors.push('invalidTime');
  }
  return errors;
}

function findClearanceMilestone(
  entries: readonly CaffeineEntry[],
  thresholdMg: number,
  halfLifeHours: number,
  modelMode: ModelMode,
  onsetMinutes: number,
): ClearanceMilestone {
  if (entries.length === 0) {
    return { thresholdMg, minute: null, neverExceeded: true };
  }

  const effectiveOnset = modelMode === 'onset' ? Math.max(0, onsetMinutes) : 0;
  let lastPeakCandidate = 0;
  let maxObserved = 0;
  for (const entry of entries) {
    const peakMin = entry.timeMinutes + effectiveOnset;
    if (peakMin > lastPeakCandidate) lastPeakCandidate = peakMin;
    const valAtPeak = totalCaffeineAt(entries, peakMin, halfLifeHours, modelMode, onsetMinutes);
    if (valAtPeak > maxObserved) maxObserved = valAtPeak;
  }

  if (maxObserved <= thresholdMg) {
    return { thresholdMg, minute: null, neverExceeded: true };
  }

  const startMinute = Math.ceil(lastPeakCandidate);
  if (
    totalCaffeineAt(entries, startMinute, halfLifeHours, modelMode, onsetMinutes) <= thresholdMg
  ) {
    return { thresholdMg, minute: startMinute, neverExceeded: false };
  }

  // Binary search on strictly decreasing post-last-peak tail up to 72h.
  let lo = startMinute;
  let hi = CLEARANCE_SEARCH_LIMIT_MINUTES;
  if (totalCaffeineAt(entries, hi, halfLifeHours, modelMode, onsetMinutes) > thresholdMg) {
    return { thresholdMg, minute: null, neverExceeded: false };
  }

  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    const val = totalCaffeineAt(entries, mid, halfLifeHours, modelMode, onsetMinutes);
    if (val <= thresholdMg) {
      hi = mid;
    } else {
      lo = mid;
    }
  }

  return { thresholdMg, minute: hi, neverExceeded: false };
}

export function simulateCaffeineCurve(
  entries: readonly CaffeineEntry[],
  settings: PlannerSettings,
  stepMinutes = 15,
): SimulationResult {
  const safeStep = Math.max(5, Math.min(60, Math.round(stepMinutes)));
  const sortedEntries = [...entries].sort((a, b) => a.timeMinutes - b.timeMinutes);
  const { halfLifeHours, modelMode, onsetMinutes, bedtimeMinutes, sleepThresholdMg, dailyLimitMg } =
    settings;

  const curve: CurvePoint[] = [];
  for (let m = 0; m <= HORIZON_MINUTES; m += safeStep) {
    const mg = totalCaffeineAt(sortedEntries, m, halfLifeHours, modelMode, onsetMinutes);
    const dayNum = Math.min(3, Math.floor(m / 1440) + 1) as 1 | 2 | 3;
    curve.push({
      minute: m,
      elapsedHours: m / 60,
      day: dayNum,
      mg,
      zone: getZone(mg),
    });
  }

  // Find true peak by checking every curve point plus every entry's dose peak minute.
  const effectiveOnset = modelMode === 'onset' ? Math.max(0, onsetMinutes) : 0;
  let peak: PeakInfo = { mg: 0, minute: 0 };
  for (const pt of curve) {
    if (pt.mg > peak.mg) {
      peak = { mg: pt.mg, minute: pt.minute };
    }
  }
  for (const entry of sortedEntries) {
    const candidateMin = entry.timeMinutes + effectiveOnset;
    const candidateMg = totalCaffeineAt(
      sortedEntries,
      candidateMin,
      halfLifeHours,
      modelMode,
      onsetMinutes,
    );
    if (candidateMg > peak.mg) {
      peak = { mg: candidateMg, minute: candidateMin };
    }
  }

  const totalDailyMg = sortedEntries.reduce((sum, entry) => sum + entry.mg, 0);
  const budgetFraction = dailyLimitMg > 0 ? totalDailyMg / dailyLimitMg : 0;
  const effectiveBedtimeMinute = getEffectiveBedtimeMinute(bedtimeMinutes);
  const morningAfterMinute = effectiveBedtimeMinute + MORNING_AFTER_OFFSET_MINUTES;

  const bedtimeMg = totalCaffeineAt(
    sortedEntries,
    effectiveBedtimeMinute,
    halfLifeHours,
    modelMode,
    onsetMinutes,
  );
  const morningAfterMg = totalCaffeineAt(
    sortedEntries,
    morningAfterMinute,
    halfLifeHours,
    modelMode,
    onsetMinutes,
  );

  const entryContributionsAtBedtime = sortedEntries.map((entry) => {
    const remainingMg = doseContributionAt(
      entry.mg,
      entry.timeMinutes,
      effectiveBedtimeMinute,
      halfLifeHours,
      modelMode,
      onsetMinutes,
    );
    return {
      entryId: entry.id,
      remainingMg,
      shareOfBedtime: bedtimeMg > 0 ? remainingMg / bedtimeMg : 0,
    };
  });

  return {
    curve,
    totalDailyMg,
    budgetFraction,
    overDailyBudget: totalDailyMg > dailyLimitMg,
    effectiveBedtimeMinute,
    morningAfterMinute,
    bedtimeMg,
    bedtimeZone: getZone(bedtimeMg),
    morningAfterMg,
    morningAfterZone: getZone(morningAfterMg),
    meetsThresholdAtBedtime: bedtimeMg <= sleepThresholdMg,
    peak,
    clearanceBelow50: findClearanceMilestone(
      sortedEntries,
      ZONE_CAUTION_MG,
      halfLifeHours,
      modelMode,
      onsetMinutes,
    ),
    clearanceBelow25: findClearanceMilestone(
      sortedEntries,
      ZONE_DEEP_SLEEP_MG,
      halfLifeHours,
      modelMode,
      onsetMinutes,
    ),
    clearanceBelowThreshold: findClearanceMilestone(
      sortedEntries,
      sleepThresholdMg,
      halfLifeHours,
      modelMode,
      onsetMinutes,
    ),
    sortedEntries,
    entryContributionsAtBedtime,
  };
}

function computeSingleCutoff(
  doseMg: number,
  effectiveBedtimeMinute: number,
  targetMg: number,
  halfLifeHours: number,
  modelMode: ModelMode,
  onsetMinutes: number,
): CutoffEstimate {
  if (targetMg <= 0) {
    return { status: 'already-over', latestMinute: null, clearanceHours: 0 };
  }
  if (doseMg <= targetMg) {
    return { status: 'anytime', latestMinute: null, clearanceHours: 0 };
  }
  const effectiveOnset = modelMode === 'onset' ? Math.max(0, onsetMinutes) : 0;
  const decayMinutes = halfLifeHours * 60 * Math.log2(doseMg / targetMg);
  const totalMinutesNeeded = decayMinutes + effectiveOnset;
  const latestMinute = Math.floor(effectiveBedtimeMinute - totalMinutesNeeded);
  const clearanceHours = totalMinutesNeeded / 60;

  if (latestMinute < 0) {
    return { status: 'previous-day', latestMinute, clearanceHours };
  }
  return { status: 'ok', latestMinute, clearanceHours };
}

/**
 * Reverse cutoff solver: computes both the standalone latest clock time
 * for a single beverage AND the residual-adjusted latest time accounting
 * for caffeine already remaining at bedtime from the user's current schedule.
 */
export function solveCutoff(
  doseMg: number,
  settings: PlannerSettings,
  existingBedtimeMg = 0,
): { standalone: CutoffEstimate; adjusted: CutoffEstimate } {
  const effectiveBedtimeMinute = getEffectiveBedtimeMinute(settings.bedtimeMinutes);
  const standalone = computeSingleCutoff(
    doseMg,
    effectiveBedtimeMinute,
    settings.sleepThresholdMg,
    settings.halfLifeHours,
    settings.modelMode,
    settings.onsetMinutes,
  );

  const remainingBudget = settings.sleepThresholdMg - Math.max(0, existingBedtimeMg);
  const adjusted =
    remainingBudget <= 0
      ? { status: 'already-over' as const, latestMinute: null, clearanceHours: standalone.clearanceHours }
      : computeSingleCutoff(
          doseMg,
          effectiveBedtimeMinute,
          remainingBudget,
          settings.halfLifeHours,
          settings.modelMode,
          settings.onsetMinutes,
        );

  return { standalone, adjusted };
}

export function buildCutoffTable(
  settings: PlannerSettings,
  existingBedtimeMg: number,
  beverageIds?: readonly BeverageId[],
): CutoffRow[] {
  const ids = beverageIds ?? BEVERAGES.map((b) => b.id);
  const rows: CutoffRow[] = [];
  for (const id of ids) {
    const preset = getBeverageById(id);
    if (!preset) continue;
    const { standalone, adjusted } = solveCutoff(preset.mg, settings, existingBedtimeMg);
    rows.push({
      beverageId: preset.id,
      mg: preset.mg,
      standalone,
      adjusted,
    });
  }
  return rows;
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function buildCurveCsv(
  curve: readonly CurvePoint[],
  headers?: {
    time?: string;
    elapsedHours?: string;
    day?: string;
    caffeineMg?: string;
    zone?: string;
  },
): string {
  const headerRow = [
    headers?.time ?? 'time',
    headers?.elapsedHours ?? 'elapsed_hours',
    headers?.day ?? 'day',
    headers?.caffeineMg ?? 'caffeine_mg',
    headers?.zone ?? 'zone',
  ]
    .map(escapeCsvCell)
    .join(',');

  const lines: string[] = [headerRow];
  for (const pt of curve) {
    lines.push(
      [
        formatClockTime(pt.minute),
        pt.elapsedHours.toFixed(2),
        String(pt.day),
        pt.mg.toFixed(1),
        pt.zone,
      ].join(','),
    );
  }
  return lines.join('\n');
}

function formatOffsetText(
  minute: number,
  labels: Pick<SummaryLabels, 'previousDaySuffix' | 'nextDaySuffix'>,
): string {
  const { hhmm, dayOffset } = formatDayOffsetClock(minute);
  if (dayOffset < 0) return `${hhmm} (${labels.previousDaySuffix})`;
  if (dayOffset > 0) return `${hhmm} (${labels.nextDaySuffix})`;
  return hhmm;
}

export function buildScheduleSummaryText(
  settings: PlannerSettings,
  result: SimulationResult,
  cutoffRows: readonly CutoffRow[],
  labels: SummaryLabels,
): string {
  const lines: string[] = [];
  lines.push(labels.title);
  lines.push('—'.repeat(28));
  lines.push(`${labels.halfLifeLabel}: ${settings.halfLifeHours.toFixed(1)} ${labels.hourUnit}`);
  lines.push(`${labels.modelLabel}`);
  lines.push(
    `${labels.bedtimeLabel}: ${formatClockTime(settings.bedtimeMinutes)} | ${labels.thresholdLabel}: ${settings.sleepThresholdMg} ${labels.mgUnit}`,
  );
  lines.push(
    `${labels.totalIntakeLabel}: ${Math.round(result.totalDailyMg)} / ${settings.dailyLimitMg} ${labels.mgUnit} (${Math.round(result.budgetFraction * 100)}%)`,
  );
  lines.push(
    `${labels.peakLabel}: ${Math.round(result.peak.mg)} ${labels.mgUnit} @ ${formatOffsetText(result.peak.minute, labels)}`,
  );
  lines.push(
    `${labels.atBedtimeLabel}: ${result.bedtimeMg.toFixed(1)} ${labels.mgUnit} (${labels.zoneName(result.bedtimeZone)})`,
  );
  lines.push(
    `${labels.nextMorningLabel}: ${result.morningAfterMg.toFixed(1)} ${labels.mgUnit}`,
  );
  lines.push('');
  lines.push(labels.scheduleHeading);
  if (result.sortedEntries.length === 0) {
    lines.push(`- ${labels.emptySchedule}`);
  } else {
    for (const entry of result.sortedEntries) {
      const contrib = result.entryContributionsAtBedtime.find((c) => c.entryId === entry.id);
      const rem = contrib ? contrib.remainingMg.toFixed(1) : '0.0';
      lines.push(
        `- ${formatClockTime(entry.timeMinutes)} | ${labels.entryName(entry)} (${entry.mg} ${labels.mgUnit}) -> ${rem} ${labels.mgUnit}`,
      );
    }
  }
  lines.push('');
  lines.push(labels.cutoffHeading);
  for (const row of cutoffRows) {
    let timeText: string;
    if (row.standalone.status === 'anytime') {
      timeText = labels.cutoffAnytime;
    } else if (row.standalone.status === 'already-over' || row.standalone.latestMinute === null) {
      timeText = labels.cutoffAlreadyOver;
    } else {
      timeText = formatOffsetText(row.standalone.latestMinute, labels);
    }
    lines.push(`- ${labels.cutoffName(row)} (${row.mg} ${labels.mgUnit}): ${timeText}`);
  }
  lines.push('');
  lines.push(labels.disclaimer);
  return lines.join('\n');
}
