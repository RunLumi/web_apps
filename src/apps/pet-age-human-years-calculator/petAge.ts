export type PetSpecies = 'dog' | 'cat';
export type DogSize = 'small' | 'medium' | 'large' | 'giant';
export type CatLifestyle = 'indoor' | 'outdoor';
export type InputMode = 'age' | 'birthdate';

export type LifeStageId =
  | 'puppy'
  | 'kitten'
  | 'young-adult'
  | 'adult'
  | 'mature-adult'
  | 'senior'
  | 'super-senior';

export type CalendarDateParts = {
  year: number;
  month: number; // 1–12
  day: number; // 1–31
};

export type StageSegment = {
  id: LifeStageId;
  startYears: number;
  endYears: number;
};

export type LifespanProfile = {
  typicalMinYears: number;
  typicalMaxYears: number;
  seniorThresholdYears: number;
  superSeniorThresholdYears: number;
  chartMaxYears: number;
  stages: StageSegment[];
};

export type ExactAgeBreakdown = {
  years: number;
  months: number;
  days: number;
  totalDays: number;
  totalYears: number;
  daysUntilNextBirthday: number;
  nextBirthdayYears: number;
};

export type PetPreset = {
  id: 'golden-retriever' | 'toy-poodle' | 'great-dane' | 'indoor-tabby';
  species: PetSpecies;
  dogSize: DogSize;
  catLifestyle: CatLifestyle;
  years: number;
  months: number;
};

export type PetAgeResult = {
  species: PetSpecies;
  dogSize: DogSize;
  catLifestyle: CatLifestyle;
  ageYears: number;
  vetHumanYears: number;
  dnaHumanYears: number | null;
  mythHumanYears: number;
  mythDeltaVsVet: number;
  dnaDeltaVsVet: number | null;
  stage: LifeStageId;
  nextStage: { id: LifeStageId; atYears: number; yearsAway: number } | null;
  profile: LifespanProfile;
  checkupCadence: 'puppy-kitten' | 'annual' | 'biannual' | 'senior-plus';
  nextHumanMilestone: { humanAge: number; petYearsNeeded: number; yearsAway: number } | null;
  lifeProgressFraction: number; // 0..1 relative to chartMaxYears
};

export type ConversionChartRow = {
  petAge: number;
  small?: number;
  medium?: number;
  large?: number;
  giant?: number;
  dna?: number | null;
  indoor?: number;
  outdoor?: number;
  myth: number;
  stage: LifeStageId;
};

export type CurvePoint = {
  x: number;
  y: number;
  petAge: number;
  humanAge: number;
};

export type AgingCurveChartData = {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  maxPetAge: number;
  maxHumanAge: number;
  xTicks: number[];
  yTicks: number[];
  series: {
    id: string;
    pathD: string;
    active: boolean;
    dashed?: boolean;
  }[];
  userMarker: {
    x: number;
    y: number;
    clamped: boolean;
  };
  dnaUserMarker: {
    x: number;
    y: number;
    clamped: boolean;
  } | null;
};

export const FALLBACK_REFERENCE_DATE: CalendarDateParts = {
  year: 2026,
  month: 1,
  day: 1,
};

export const MAX_PET_AGE_YEARS = 30;
export const CHART_MAX_PET_AGE = 18;
export const AVERAGE_DAYS_PER_YEAR = 365.2425;

/**
 * Below this age (~7.5 weeks / 0.144 yr), the UC San Diego formula
 * `16 * ln(age) + 31` crosses zero and produces non-physical negative ages.
 */
export const DNA_MIN_AGE_YEARS = Math.exp(-31 / 16);

/**
 * Veterinary size-adjusted dog age conversion tables (integer years 0..18).
 * Anchored to AVMA / AAHA consensus benchmarks: year 1 = 15, year 2 = 24,
 * then accelerating with adult body size bracket.
 */
export const DOG_VET_TABLES: Record<DogSize, readonly number[]> = {
  small: [0, 15, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80, 84, 88],
  medium: [0, 15, 24, 28, 32, 36, 42, 47, 51, 56, 60, 65, 69, 74, 78, 83, 87, 92, 96],
  large: [0, 15, 24, 28, 32, 36, 45, 50, 55, 61, 66, 72, 77, 82, 88, 93, 99, 104, 110],
  giant: [0, 15, 24, 29, 35, 42, 49, 56, 64, 71, 78, 86, 93, 101, 108, 115, 123, 130, 137],
};

/**
 * AAFP / AAHA feline age conversion reference tables (integer years 0..18).
 * Indoor follows the widely adopted 15 -> 24 -> +4/yr curve.
 * Outdoor reflects elevated environmental risk (+5/yr after maturity).
 */
export const CAT_VET_TABLES: Record<CatLifestyle, readonly number[]> = {
  indoor: [0, 15, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80, 84, 88],
  outdoor: [0, 15, 24, 29, 34, 39, 44, 49, 54, 59, 64, 69, 74, 79, 84, 89, 94, 99, 104],
};

export const DOG_SIZE_PROFILES: Record<DogSize, LifespanProfile> = {
  small: {
    typicalMinYears: 12,
    typicalMaxYears: 16,
    seniorThresholdYears: 10,
    superSeniorThresholdYears: 13,
    chartMaxYears: 18,
    stages: [
      { id: 'puppy', startYears: 0, endYears: 1 },
      { id: 'young-adult', startYears: 1, endYears: 3 },
      { id: 'adult', startYears: 3, endYears: 10 },
      { id: 'senior', startYears: 10, endYears: 13 },
      { id: 'super-senior', startYears: 13, endYears: 18 },
    ],
  },
  medium: {
    typicalMinYears: 10,
    typicalMaxYears: 14,
    seniorThresholdYears: 8,
    superSeniorThresholdYears: 11,
    chartMaxYears: 16,
    stages: [
      { id: 'puppy', startYears: 0, endYears: 1 },
      { id: 'young-adult', startYears: 1, endYears: 3 },
      { id: 'adult', startYears: 3, endYears: 8 },
      { id: 'senior', startYears: 8, endYears: 11 },
      { id: 'super-senior', startYears: 11, endYears: 16 },
    ],
  },
  large: {
    typicalMinYears: 8,
    typicalMaxYears: 12,
    seniorThresholdYears: 7,
    superSeniorThresholdYears: 10,
    chartMaxYears: 14,
    stages: [
      { id: 'puppy', startYears: 0, endYears: 1.5 },
      { id: 'young-adult', startYears: 1.5, endYears: 3 },
      { id: 'adult', startYears: 3, endYears: 7 },
      { id: 'senior', startYears: 7, endYears: 10 },
      { id: 'super-senior', startYears: 10, endYears: 14 },
    ],
  },
  giant: {
    typicalMinYears: 6,
    typicalMaxYears: 10,
    seniorThresholdYears: 5,
    superSeniorThresholdYears: 8,
    chartMaxYears: 12,
    stages: [
      { id: 'puppy', startYears: 0, endYears: 1.5 },
      { id: 'young-adult', startYears: 1.5, endYears: 3 },
      { id: 'adult', startYears: 3, endYears: 5 },
      { id: 'senior', startYears: 5, endYears: 8 },
      { id: 'super-senior', startYears: 8, endYears: 12 },
    ],
  },
};

export const CAT_PROFILES: Record<CatLifestyle, LifespanProfile> = {
  indoor: {
    typicalMinYears: 12,
    typicalMaxYears: 18,
    seniorThresholdYears: 11,
    superSeniorThresholdYears: 15,
    chartMaxYears: 20,
    stages: [
      { id: 'kitten', startYears: 0, endYears: 1 },
      { id: 'young-adult', startYears: 1, endYears: 7 },
      { id: 'mature-adult', startYears: 7, endYears: 11 },
      { id: 'senior', startYears: 11, endYears: 15 },
      { id: 'super-senior', startYears: 15, endYears: 20 },
    ],
  },
  outdoor: {
    typicalMinYears: 5,
    typicalMaxYears: 12,
    seniorThresholdYears: 8,
    superSeniorThresholdYears: 11,
    chartMaxYears: 15,
    stages: [
      { id: 'kitten', startYears: 0, endYears: 1 },
      { id: 'young-adult', startYears: 1, endYears: 5 },
      { id: 'mature-adult', startYears: 5, endYears: 8 },
      { id: 'senior', startYears: 8, endYears: 11 },
      { id: 'super-senior', startYears: 11, endYears: 15 },
    ],
  },
};

export const PET_PRESETS: readonly PetPreset[] = [
  {
    id: 'golden-retriever',
    species: 'dog',
    dogSize: 'large',
    catLifestyle: 'indoor',
    years: 5,
    months: 0,
  },
  {
    id: 'toy-poodle',
    species: 'dog',
    dogSize: 'small',
    catLifestyle: 'indoor',
    years: 10,
    months: 0,
  },
  {
    id: 'great-dane',
    species: 'dog',
    dogSize: 'giant',
    catLifestyle: 'indoor',
    years: 6,
    months: 0,
  },
  {
    id: 'indoor-tabby',
    species: 'cat',
    dogSize: 'medium',
    catLifestyle: 'indoor',
    years: 7,
    months: 0,
  },
];

export const DOG_SIZE_ORDER: readonly DogSize[] = ['small', 'medium', 'large', 'giant'];

export function interpolateTable(table: readonly number[], ageYears: number): number {
  if (!Number.isFinite(ageYears) || ageYears <= 0) return 0;
  const maxIdx = table.length - 1;
  if (ageYears <= maxIdx) {
    const low = Math.floor(ageYears);
    const high = Math.ceil(ageYears);
    if (low === high) return table[low];
    const frac = ageYears - low;
    return table[low] + (table[high] - table[low]) * frac;
  }
  const terminalSlope = table[maxIdx] - table[maxIdx - 1];
  return table[maxIdx] + (ageYears - maxIdx) * terminalSlope;
}

export function invertTable(table: readonly number[], targetHumanYears: number): number {
  if (!Number.isFinite(targetHumanYears) || targetHumanYears <= 0) return 0;
  const maxIdx = table.length - 1;
  for (let i = 1; i <= maxIdx; i++) {
    if (targetHumanYears <= table[i]) {
      const span = table[i] - table[i - 1];
      if (span <= 0) return i;
      return i - 1 + (targetHumanYears - table[i - 1]) / span;
    }
  }
  const terminalSlope = table[maxIdx] - table[maxIdx - 1];
  return maxIdx + (targetHumanYears - table[maxIdx]) / terminalSlope;
}

export function calculateDogVetAge(ageYears: number, size: DogSize): number {
  return interpolateTable(DOG_VET_TABLES[size], ageYears);
}

/**
 * UC San Diego 2020 DNA methylation epigenetic clock for dogs (Wang et al., Cell Systems 2020):
 * human_age = 16 * ln(dog_age) + 31
 * Returns null if dog_age is below DNA_MIN_AGE_YEARS (~0.144 yr / ~7.5 weeks).
 */
export function calculateDogDnaAge(ageYears: number): number | null {
  if (!Number.isFinite(ageYears) || ageYears <= DNA_MIN_AGE_YEARS) {
    return null;
  }
  const val = 16 * Math.log(ageYears) + 31;
  return val >= 0 ? val : null;
}

export function calculateCatVetAge(ageYears: number, lifestyle: CatLifestyle): number {
  return interpolateTable(CAT_VET_TABLES[lifestyle], ageYears);
}

export function calculateMythAge(ageYears: number): number {
  if (!Number.isFinite(ageYears) || ageYears <= 0) return 0;
  return ageYears * 7;
}

export function getLifespanProfile(
  species: PetSpecies,
  dogSize: DogSize,
  catLifestyle: CatLifestyle,
): LifespanProfile {
  return species === 'dog' ? DOG_SIZE_PROFILES[dogSize] : CAT_PROFILES[catLifestyle];
}

export function getLifeStage(profile: LifespanProfile, ageYears: number): LifeStageId {
  for (let i = 0; i < profile.stages.length - 1; i++) {
    const seg = profile.stages[i];
    if (ageYears < seg.endYears) return seg.id;
  }
  return profile.stages[profile.stages.length - 1].id;
}

export function getCheckupCadence(stage: LifeStageId): PetAgeResult['checkupCadence'] {
  if (stage === 'puppy' || stage === 'kitten') return 'puppy-kitten';
  if (stage === 'senior') return 'biannual';
  if (stage === 'super-senior') return 'senior-plus';
  return 'annual';
}

export function isValidAgeInputs(years: number, months: number): boolean {
  if (!Number.isFinite(years) || !Number.isFinite(months)) return false;
  if (years < 0 || years > MAX_PET_AGE_YEARS) return false;
  if (months < 0 || months > 11) return false;
  if (!Number.isInteger(years) || !Number.isInteger(months)) return false;
  const total = years + months / 12;
  return total >= 0 && total <= MAX_PET_AGE_YEARS;
}

export function isValidCalendarDate(parts: CalendarDateParts): boolean {
  if (
    !Number.isInteger(parts.year) ||
    !Number.isInteger(parts.month) ||
    !Number.isInteger(parts.day)
  ) {
    return false;
  }
  if (parts.year < 1980 || parts.year > 2100) return false;
  if (parts.month < 1 || parts.month > 12) return false;
  if (parts.day < 1 || parts.day > 31) return false;
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  return (
    dt.getUTCFullYear() === parts.year &&
    dt.getUTCMonth() === parts.month - 1 &&
    dt.getUTCDate() === parts.day
  );
}

export function parseDateInput(value: string): CalendarDateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const parts: CalendarDateParts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
  return isValidCalendarDate(parts) ? parts : null;
}

export function formatDateInputValue(parts: CalendarDateParts): string {
  const y = String(parts.year).padStart(4, '0');
  const m = String(parts.month).padStart(2, '0');
  const d = String(parts.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toUtcDayNumber(parts: CalendarDateParts): number {
  return Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / 86400000);
}

function daysInMonthUtc(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

function birthdayInYear(birth: CalendarDateParts, targetYear: number): CalendarDateParts {
  // Handle Feb 29 cleanly on non-leap years as Feb 28
  const maxDay = daysInMonthUtc(targetYear, birth.month);
  return {
    year: targetYear,
    month: birth.month,
    day: Math.min(birth.day, maxDay),
  };
}

export function calculateExactAgeFromBirthdate(
  birth: CalendarDateParts,
  reference: CalendarDateParts,
): ExactAgeBreakdown | null {
  if (!isValidCalendarDate(birth) || !isValidCalendarDate(reference)) return null;
  const birthDay = toUtcDayNumber(birth);
  const refDay = toUtcDayNumber(reference);
  const totalDays = refDay - birthDay;
  if (totalDays < 0) return null;

  const totalYears = totalDays / AVERAGE_DAYS_PER_YEAR;
  if (totalYears > MAX_PET_AGE_YEARS) return null;

  let years = reference.year - birth.year;
  let months = reference.month - birth.month;
  let days = reference.day - birth.day;

  if (days < 0) {
    months -= 1;
    const prevMonthYear = reference.month === 1 ? reference.year - 1 : reference.year;
    const prevMonth = reference.month === 1 ? 12 : reference.month - 1;
    days += daysInMonthUtc(prevMonthYear, prevMonth);
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  let nextBdayYear = reference.year;
  let nextBday = birthdayInYear(birth, nextBdayYear);
  let nextBdayDay = toUtcDayNumber(nextBday);
  if (nextBdayDay <= refDay) {
    nextBdayYear += 1;
    nextBday = birthdayInYear(birth, nextBdayYear);
    nextBdayDay = toUtcDayNumber(nextBday);
  }

  const daysUntilNextBirthday = nextBdayDay - refDay;
  const nextBirthdayYears = nextBdayYear - birth.year;

  return {
    years,
    months,
    days,
    totalDays,
    totalYears,
    daysUntilNextBirthday,
    nextBirthdayYears,
  };
}

const HUMAN_MILESTONES = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120] as const;

export function calculatePetAge(input: {
  species: PetSpecies;
  dogSize: DogSize;
  catLifestyle: CatLifestyle;
  ageYears: number;
}): PetAgeResult | null {
  const { species, dogSize, catLifestyle, ageYears } = input;
  if (!Number.isFinite(ageYears) || ageYears < 0 || ageYears > MAX_PET_AGE_YEARS) {
    return null;
  }

  const profile = getLifespanProfile(species, dogSize, catLifestyle);
  const table =
    species === 'dog' ? DOG_VET_TABLES[dogSize] : CAT_VET_TABLES[catLifestyle];

  const vetHumanYears = interpolateTable(table, ageYears);
  const dnaHumanYears = species === 'dog' ? calculateDogDnaAge(ageYears) : null;
  const mythHumanYears = calculateMythAge(ageYears);
  const stage = getLifeStage(profile, ageYears);
  const checkupCadence = getCheckupCadence(stage);

  let nextStage: PetAgeResult['nextStage'] = null;
  for (let i = 0; i < profile.stages.length; i++) {
    const seg = profile.stages[i];
    if (seg.startYears > ageYears) {
      nextStage = {
        id: seg.id,
        atYears: seg.startYears,
        yearsAway: seg.startYears - ageYears,
      };
      break;
    }
  }

  let nextHumanMilestone: PetAgeResult['nextHumanMilestone'] = null;
  for (const milestone of HUMAN_MILESTONES) {
    if (milestone > vetHumanYears + 0.05) {
      const petYearsNeeded = invertTable(table, milestone);
      nextHumanMilestone = {
        humanAge: milestone,
        petYearsNeeded,
        yearsAway: Math.max(0, petYearsNeeded - ageYears),
      };
      break;
    }
  }

  const lifeProgressFraction = Math.min(1, Math.max(0, ageYears / profile.chartMaxYears));

  return {
    species,
    dogSize,
    catLifestyle,
    ageYears,
    vetHumanYears,
    dnaHumanYears,
    mythHumanYears,
    mythDeltaVsVet: mythHumanYears - vetHumanYears,
    dnaDeltaVsVet: dnaHumanYears !== null ? dnaHumanYears - vetHumanYears : null,
    stage,
    nextStage,
    profile,
    checkupCadence,
    nextHumanMilestone,
    lifeProgressFraction,
  };
}

export function buildConversionChart(
  species: PetSpecies,
  catLifestyle: CatLifestyle = 'indoor',
): ConversionChartRow[] {
  const rows: ConversionChartRow[] = [];
  for (let age = 0; age <= CHART_MAX_PET_AGE; age++) {
    if (species === 'dog') {
      const profile = DOG_SIZE_PROFILES.medium;
      rows.push({
        petAge: age,
        small: DOG_VET_TABLES.small[age],
        medium: DOG_VET_TABLES.medium[age],
        large: DOG_VET_TABLES.large[age],
        giant: DOG_VET_TABLES.giant[age],
        dna: calculateDogDnaAge(age),
        myth: age * 7,
        stage: getLifeStage(profile, age),
      });
    } else {
      const profile = CAT_PROFILES[catLifestyle];
      rows.push({
        petAge: age,
        indoor: CAT_VET_TABLES.indoor[age],
        outdoor: CAT_VET_TABLES.outdoor[age],
        myth: age * 7,
        stage: getLifeStage(profile, age),
      });
    }
  }
  return rows;
}

function buildPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  return points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
}

export function buildAgingCurveChartData(input: {
  species: PetSpecies;
  dogSize: DogSize;
  catLifestyle: CatLifestyle;
  ageYears: number;
}): AgingCurveChartData {
  const width = 640;
  const height = 310;
  const padLeft = 46;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxPetAge = CHART_MAX_PET_AGE;
  const maxHumanAge = input.species === 'dog' ? 140 : 130;

  const xOf = (petAge: number) => padLeft + (petAge / maxPetAge) * plotW;
  const yOf = (humanAge: number) => padTop + plotH - (humanAge / maxHumanAge) * plotH;

  const xTicks = [0, 3, 6, 9, 12, 15, 18];
  const yTicks = input.species === 'dog' ? [0, 20, 40, 60, 80, 100, 120, 140] : [0, 20, 40, 60, 80, 100, 120];

  const series: AgingCurveChartData['series'] = [];

  if (input.species === 'dog') {
    for (const size of DOG_SIZE_ORDER) {
      const pts: { x: number; y: number }[] = [];
      for (let a = 0; a <= maxPetAge; a++) {
        pts.push({ x: xOf(a), y: yOf(DOG_VET_TABLES[size][a]) });
      }
      series.push({
        id: size,
        pathD: buildPath(pts),
        active: size === input.dogSize,
      });
    }

    // UCSD DNA methylation curve sampled finely for smoothness
    const dnaPts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 72; i++) {
      const a = 0.2 + ((maxPetAge - 0.2) * i) / 72;
      const val = calculateDogDnaAge(a);
      if (val !== null && val <= maxHumanAge) {
        dnaPts.push({ x: xOf(a), y: yOf(val) });
      }
    }
    series.push({
      id: 'dna',
      pathD: buildPath(dnaPts),
      active: false,
      dashed: true,
    });
  } else {
    for (const life of ['indoor', 'outdoor'] as const) {
      const pts: { x: number; y: number }[] = [];
      for (let a = 0; a <= maxPetAge; a++) {
        pts.push({ x: xOf(a), y: yOf(CAT_VET_TABLES[life][a]) });
      }
      series.push({
        id: life,
        pathD: buildPath(pts),
        active: life === input.catLifestyle,
      });
    }
  }

  // Classic x7 myth line
  const mythPts: { x: number; y: number }[] = [];
  for (let a = 0; a <= maxPetAge; a++) {
    const h = a * 7;
    if (h <= maxHumanAge) {
      mythPts.push({ x: xOf(a), y: yOf(h) });
    }
  }
  series.push({
    id: 'myth',
    pathD: buildPath(mythPts),
    active: false,
    dashed: true,
  });

  const clampedPetAge = Math.min(maxPetAge, Math.max(0, input.ageYears));
  const rawHuman =
    input.species === 'dog'
      ? calculateDogVetAge(clampedPetAge, input.dogSize)
      : calculateCatVetAge(clampedPetAge, input.catLifestyle);
  const clampedHuman = Math.min(maxHumanAge, Math.max(0, rawHuman));

  const userMarker = {
    x: xOf(clampedPetAge),
    y: yOf(clampedHuman),
    clamped: input.ageYears > maxPetAge || rawHuman > maxHumanAge,
  };

  let dnaUserMarker: AgingCurveChartData['dnaUserMarker'] = null;
  if (input.species === 'dog') {
    const dnaVal = calculateDogDnaAge(clampedPetAge);
    if (dnaVal !== null) {
      dnaUserMarker = {
        x: xOf(clampedPetAge),
        y: yOf(Math.min(maxHumanAge, Math.max(0, dnaVal))),
        clamped: input.ageYears > maxPetAge || dnaVal > maxHumanAge,
      };
    }
  }

  return {
    width,
    height,
    padLeft,
    padRight,
    padTop,
    padBottom,
    maxPetAge,
    maxHumanAge,
    xTicks,
    yTicks,
    series,
    userMarker,
    dnaUserMarker,
  };
}
