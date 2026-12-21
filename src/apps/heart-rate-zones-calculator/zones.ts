export type MaxHrFormula = 'tanaka' | 'fox' | 'gellish' | 'gulati' | 'nes' | 'custom';
export type ZoneMethod = 'karvonen' | 'maxHr' | 'lthr';
export type LthrSport = 'running' | 'cycling';
export type MafModifier = -10 | -5 | 0 | 5;
export type ZoneNumber = 1 | 2 | 3 | 4 | 5;

export interface HeartRateInput {
  age: number;
  restingHr: number;
  formula: MaxHrFormula;
  customMaxHr: number;
  lthr: number;
  lthrSport: LthrSport;
  mafModifier: MafModifier;
}

export type ValidationError =
  | 'invalidNumber'
  | 'ageRange'
  | 'restingHrRange'
  | 'customMaxHrRange'
  | 'restingHrExceedsMax'
  | 'lthrRange'
  | 'lthrBelowResting';

export interface MaxHrEstimate {
  formula: Exclude<MaxHrFormula, 'custom'>;
  exactBpm: number;
  roundedBpm: number;
  isSelected: boolean;
}

export interface ZoneBand {
  zone: ZoneNumber;
  minBpm: number;
  maxBpm: number;
  minPct: number;
  maxPct: number;
  isOpenLow?: boolean;
  isOpenHigh?: boolean;
}

export interface ZoneComparisonRow {
  zone: ZoneNumber;
  karvonen: ZoneBand;
  maxHr: ZoneBand;
  lthr: ZoneBand;
  zMidDiffBpm: number;
}

export interface MafResult {
  baseBpm: number;
  modifier: MafModifier;
  maxBpm: number;
  minBpm: number;
}

export interface CurvePoint {
  age: number;
  tanaka: number;
  fox: number;
  gulati: number;
  nes: number;
}

export interface HeartRateResult {
  age: number;
  restingHr: number;
  formula: MaxHrFormula;
  maxHr: number;
  exactMaxHr: number;
  hrr: number;
  lthr: number;
  lthrSport: LthrSport;
  lthrSuggested: number;
  lthrExceedsMaxHr: boolean;
  estimates: MaxHrEstimate[];
  karvonen: ZoneBand[];
  maxHrZones: ZoneBand[];
  lthrZones: ZoneBand[];
  comparison: ZoneComparisonRow[];
  maf: MafResult;
  curve: CurvePoint[];
}

export type CalcOutput =
  | { ok: true; data: HeartRateResult }
  | { ok: false; error: ValidationError };

export const LIMITS = {
  minAge: 12,
  maxAge: 100,
  minRestingHr: 30,
  maxRestingHr: 120,
  minCustomMaxHr: 100,
  maxCustomMaxHr: 240,
  minReserve: 20,
  minLthr: 80,
  maxLthr: 220,
} as const;

export const DEFAULT_INPUT: HeartRateInput = {
  age: 30,
  restingHr: 55,
  formula: 'tanaka',
  customMaxHr: 187,
  lthr: 165,
  lthrSport: 'running',
  mafModifier: 0,
};

export const ESTIMATOR_LIST: readonly Exclude<MaxHrFormula, 'custom'>[] = [
  'tanaka',
  'fox',
  'gellish',
  'gulati',
  'nes',
] as const;

export const MAF_MODIFIERS: readonly MafModifier[] = [-10, -5, 0, 5] as const;

export const ZONE_COLORS: Record<ZoneNumber, string> = {
  1: '#64748b',
  2: '#2563eb',
  3: '#059669',
  4: '#d97706',
  5: '#dc2626',
};

export function estimateMaxHrExact(
  formula: Exclude<MaxHrFormula, 'custom'>,
  age: number,
): number {
  switch (formula) {
    case 'tanaka':
      return 208 - 0.7 * age;
    case 'fox':
      return 220 - age;
    case 'gellish':
      return 207 - 0.7 * age;
    case 'gulati':
      return 206 - 0.88 * age;
    case 'nes':
      return 211 - 0.64 * age;
  }
}

export function estimateSuggestedLthr(maxHr: number): number {
  return Math.round(maxHr * 0.88);
}

export function computeKarvonenZones(maxHr: number, restingHr: number): ZoneBand[] {
  const hrr = maxHr - restingHr;
  const pcts: readonly [ZoneNumber, number, number][] = [
    [1, 0.5, 0.6],
    [2, 0.6, 0.7],
    [3, 0.7, 0.8],
    [4, 0.8, 0.9],
    [5, 0.9, 1.0],
  ];
  return pcts.map(([zone, minF, maxF]) => ({
    zone,
    minBpm: Math.round(restingHr + minF * hrr),
    maxBpm: Math.round(restingHr + maxF * hrr),
    minPct: Math.round(minF * 100),
    maxPct: Math.round(maxF * 100),
  }));
}

export function computePercentMaxHrZones(maxHr: number): ZoneBand[] {
  const pcts: readonly [ZoneNumber, number, number][] = [
    [1, 0.5, 0.6],
    [2, 0.6, 0.7],
    [3, 0.7, 0.8],
    [4, 0.8, 0.9],
    [5, 0.9, 1.0],
  ];
  return pcts.map(([zone, minF, maxF]) => ({
    zone,
    minBpm: Math.round(minF * maxHr),
    maxBpm: Math.round(maxF * maxHr),
    minPct: Math.round(minF * 100),
    maxPct: Math.round(maxF * 100),
  }));
}

/**
 * Joe Friel 5-zone model anchored on 30-minute time-trial Lactate Threshold HR (LTHR).
 * Contiguous integer BPM boundaries ensure every beat maps cleanly to one zone.
 */
export function computeLthrZones(
  lthr: number,
  restingHr: number,
  maxHr: number,
  sport: LthrSport,
): ZoneBand[] {
  const topBpm = Math.max(maxHr, Math.round(lthr * 1.06));
  const z2LowPct = sport === 'running' ? 85 : 81;
  const z3HighPct = sport === 'running' ? 94 : 93;
  const z4LowPct = sport === 'running' ? 95 : 94;

  const z2Min = Math.round((lthr * z2LowPct) / 100);
  const z2Max = Math.round((lthr * 89) / 100);
  const z3Max = Math.round((lthr * z3HighPct) / 100);
  const z1Max = Math.max(restingHr, z2Min - 1);
  const z3Min = z2Max + 1;
  const z4Min = z3Max + 1;
  const z4Max = Math.max(z4Min, lthr - 1);

  return [
    {
      zone: 1,
      minBpm: restingHr,
      maxBpm: z1Max,
      minPct: 0,
      maxPct: z2LowPct,
      isOpenLow: true,
    },
    {
      zone: 2,
      minBpm: z2Min,
      maxBpm: z2Max,
      minPct: z2LowPct,
      maxPct: 89,
    },
    {
      zone: 3,
      minBpm: z3Min,
      maxBpm: z3Max,
      minPct: 90,
      maxPct: z3HighPct,
    },
    {
      zone: 4,
      minBpm: z4Min,
      maxBpm: z4Max,
      minPct: z4LowPct,
      maxPct: 99,
    },
    {
      zone: 5,
      minBpm: lthr,
      maxBpm: topBpm,
      minPct: 100,
      maxPct: Math.round((topBpm / lthr) * 100),
      isOpenHigh: true,
    },
  ];
}

export function computeMaf(age: number, modifier: MafModifier): MafResult {
  const baseBpm = Math.round(180 - age);
  const maxBpm = Math.max(60, baseBpm + modifier);
  return {
    baseBpm,
    modifier,
    maxBpm,
    minBpm: Math.max(40, maxBpm - 10),
  };
}

export function buildAgeCurve(): CurvePoint[] {
  const points: CurvePoint[] = [];
  for (let age = 20; age <= 80; age += 5) {
    points.push({
      age,
      tanaka: Math.round(estimateMaxHrExact('tanaka', age) * 10) / 10,
      fox: Math.round(estimateMaxHrExact('fox', age) * 10) / 10,
      gulati: Math.round(estimateMaxHrExact('gulati', age) * 10) / 10,
      nes: Math.round(estimateMaxHrExact('nes', age) * 10) / 10,
    });
  }
  return points;
}

export function calculateHeartRateZones(input: HeartRateInput): CalcOutput {
  const { age, restingHr, formula, customMaxHr, lthr, lthrSport, mafModifier } = input;

  if (
    !Number.isFinite(age) ||
    !Number.isFinite(restingHr) ||
    !Number.isFinite(lthr) ||
    (formula === 'custom' && !Number.isFinite(customMaxHr))
  ) {
    return { ok: false, error: 'invalidNumber' };
  }

  if (age < LIMITS.minAge || age > LIMITS.maxAge || !Number.isInteger(age)) {
    return { ok: false, error: 'ageRange' };
  }

  if (restingHr < LIMITS.minRestingHr || restingHr > LIMITS.maxRestingHr) {
    return { ok: false, error: 'restingHrRange' };
  }

  if (
    formula === 'custom' &&
    (customMaxHr < LIMITS.minCustomMaxHr || customMaxHr > LIMITS.maxCustomMaxHr)
  ) {
    return { ok: false, error: 'customMaxHrRange' };
  }

  const exactMaxHr =
    formula === 'custom' ? customMaxHr : estimateMaxHrExact(formula, age);
  const maxHr = Math.round(exactMaxHr);

  if (restingHr + LIMITS.minReserve > maxHr) {
    return { ok: false, error: 'restingHrExceedsMax' };
  }

  if (lthr < LIMITS.minLthr || lthr > LIMITS.maxLthr) {
    return { ok: false, error: 'lthrRange' };
  }

  const roundedRhr = Math.round(restingHr);
  const roundedLthr = Math.round(lthr);

  if (roundedLthr <= roundedRhr) {
    return { ok: false, error: 'lthrBelowResting' };
  }

  const estimates: MaxHrEstimate[] = ESTIMATOR_LIST.map((f) => {
    const exact = estimateMaxHrExact(f, age);
    return {
      formula: f,
      exactBpm: Math.round(exact * 10) / 10,
      roundedBpm: Math.round(exact),
      isSelected: formula === f,
    };
  });

  const karvonen = computeKarvonenZones(maxHr, roundedRhr);
  const maxHrZones = computePercentMaxHrZones(maxHr);
  const lthrZones = computeLthrZones(roundedLthr, roundedRhr, maxHr, lthrSport);

  const comparison: ZoneComparisonRow[] = ([1, 2, 3, 4, 5] as const).map((z, idx) => {
    const k = karvonen[idx];
    const m = maxHrZones[idx];
    const l = lthrZones[idx];
    const kMid = (k.minBpm + k.maxBpm) / 2;
    const mMid = (m.minBpm + m.maxBpm) / 2;
    return {
      zone: z,
      karvonen: k,
      maxHr: m,
      lthr: l,
      zMidDiffBpm: Math.round(kMid - mMid),
    };
  });

  return {
    ok: true,
    data: {
      age,
      restingHr: roundedRhr,
      formula,
      maxHr,
      exactMaxHr: Math.round(exactMaxHr * 10) / 10,
      hrr: maxHr - roundedRhr,
      lthr: roundedLthr,
      lthrSport,
      lthrSuggested: estimateSuggestedLthr(maxHr),
      lthrExceedsMaxHr: roundedLthr > maxHr,
      estimates,
      karvonen,
      maxHrZones,
      lthrZones,
      comparison,
      maf: computeMaf(age, mafModifier),
      curve: buildAgeCurve(),
    },
  };
}

export function getZonesForMethod(data: HeartRateResult, method: ZoneMethod): ZoneBand[] {
  switch (method) {
    case 'karvonen':
      return data.karvonen;
    case 'maxHr':
      return data.maxHrZones;
    case 'lthr':
      return data.lthrZones;
  }
}

export function formatZonePct(band: ZoneBand): string {
  if (band.isOpenLow) return `<${band.maxPct}%`;
  if (band.isOpenHigh) return `≥${band.minPct}%`;
  return `${band.minPct}–${band.maxPct}%`;
}

export function formatZoneBpm(band: ZoneBand, bpmUnit: string): string {
  if (band.isOpenLow) return `≤${band.maxBpm} ${bpmUnit}`;
  if (band.isOpenHigh) return `${band.minBpm}+ ${bpmUnit}`;
  return `${band.minBpm}–${band.maxBpm} ${bpmUnit}`;
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export interface CsvLabels {
  zone: string;
  zoneName: string;
  karvonenBpm: string;
  karvonenPct: string;
  maxHrBpm: string;
  maxHrPct: string;
  lthrBpm: string;
  lthrPct: string;
  rpe: string;
  fuel: string;
  workout: string;
  bpmUnit: string;
  zoneNames: Record<ZoneNumber, string>;
  zoneRpe: Record<ZoneNumber, string>;
  zoneFuel: Record<ZoneNumber, string>;
  zoneWorkouts: Record<ZoneNumber, string>;
}

export function buildZonesCsv(data: HeartRateResult, labels: CsvLabels): string {
  const header = [
    labels.zone,
    labels.zoneName,
    labels.karvonenBpm,
    labels.karvonenPct,
    labels.maxHrBpm,
    labels.maxHrPct,
    labels.lthrBpm,
    labels.lthrPct,
    labels.rpe,
    labels.fuel,
    labels.workout,
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = data.comparison.map((row) =>
    [
      `Z${row.zone}`,
      labels.zoneNames[row.zone],
      formatZoneBpm(row.karvonen, labels.bpmUnit),
      formatZonePct(row.karvonen),
      formatZoneBpm(row.maxHr, labels.bpmUnit),
      formatZonePct(row.maxHr),
      formatZoneBpm(row.lthr, labels.bpmUnit),
      formatZonePct(row.lthr),
      labels.zoneRpe[row.zone],
      labels.zoneFuel[row.zone],
      labels.zoneWorkouts[row.zone],
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header, ...rows].join('\n');
}

export interface TrainingCardLabels {
  title: string;
  ageLabel: string;
  maxHrLabel: string;
  rhrLabel: string;
  hrrLabel: string;
  lthrLabel: string;
  mafLabel: string;
  methodName: string;
  bpmUnit: string;
  zoneNames: Record<ZoneNumber, string>;
}

export function buildTrainingCardText(
  data: HeartRateResult,
  method: ZoneMethod,
  labels: TrainingCardLabels,
): string {
  const bands = getZonesForMethod(data, method);
  const lines = [
    labels.title,
    `${labels.ageLabel}: ${data.age} | ${labels.maxHrLabel}: ${data.maxHr} ${labels.bpmUnit} | ${labels.rhrLabel}: ${data.restingHr} ${labels.bpmUnit} | ${labels.hrrLabel}: ${data.hrr} ${labels.bpmUnit}`,
    `${labels.lthrLabel}: ${data.lthr} ${labels.bpmUnit} | ${labels.mafLabel}: ${data.maf.minBpm}–${data.maf.maxBpm} ${labels.bpmUnit}`,
    `${labels.methodName}:`,
    ...bands.map(
      (b) =>
        `Z${b.zone} ${labels.zoneNames[b.zone]} (${formatZonePct(b)}): ${formatZoneBpm(b, labels.bpmUnit)}`,
    ),
  ];
  return lines.join('\n');
}
