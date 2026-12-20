export type SpeedUnit = 'mph' | 'kmh';
export type WeightUnit = 'kg' | 'lb';
export type GaitPreference = 'auto' | 'walk' | 'run';
export type EffectiveGait = 'walk' | 'run';
export type Direction = 'treadmillToOutdoor' | 'outdoorToTreadmill';

export type WorkoutPresetId = 'recovery' | 'tempo' | 'hillThreshold' | 'walk12330';

export type WorkoutPreset = {
  id: WorkoutPresetId;
  speedMph: number;
  inclinePct: number;
  gait: GaitPreference;
};

export type RaceDistance = {
  id: '5k' | '10k' | 'half' | 'marathon';
  km: number;
};

export type TreadmillConversionInput = {
  speed: number;
  speedUnit: SpeedUnit;
  inclinePct: number;
  gait: GaitPreference;
  airResistance: boolean;
  weight?: number | null;
  weightUnit: WeightUnit;
};

export type EquivalentPace = {
  speedMpm: number;
  speedMph: number;
  speedKmh: number;
  paceSecPerMi: number;
  paceSecPerKm: number;
  paceMi: string;
  paceKm: string;
};

export type RaceProjection = {
  id: RaceDistance['id'];
  km: number;
  seconds: number;
  time: string;
};

export type MatrixRow = {
  inclinePct: number;
  speedMph: number;
  speedKmh: number;
  paceMi: string;
  paceKm: string;
  paceSecPerMi: number;
  paceSecPerKm: number;
  vo2: number;
  mets: number;
  kcalPerHour: number | null;
};

export type TreadmillResult = {
  inputSpeedMph: number;
  inputSpeedKmh: number;
  inputSpeedMpm: number;
  inputPaceMi: string;
  inputPaceKm: string;
  inclinePct: number;
  effectiveGait: EffectiveGait;
  airResistance: boolean;
  vo2: number;
  mets: number;
  kcalPerHour: number | null;
  kcalPer30Min: number | null;
  weightKg: number | null;
  outdoor: EquivalentPace;
  /** Provided when walking at steep incline produces a VO2 typically achieved by jogging on flat ground. */
  outdoorJogEquivalent: EquivalentPace | null;
  races: RaceProjection[];
  curve: MatrixRow[];
};

export type OutdoorToTreadmillInput = {
  paceSec: number;
  speedUnit: SpeedUnit;
  gait: GaitPreference;
  airResistance: boolean;
  weight?: number | null;
  weightUnit: WeightUnit;
};

export type OutdoorToTreadmillResult = {
  outdoor: EquivalentPace;
  effectiveGait: EffectiveGait;
  airResistance: boolean;
  vo2: number;
  mets: number;
  kcalPerHour: number | null;
  kcalPer30Min: number | null;
  weightKg: number | null;
  matrix: MatrixRow[];
  races: RaceProjection[];
};

export type ValidationError =
  | 'speedRange'
  | 'inclineRange'
  | 'weightRange'
  | 'paceFormat'
  | 'paceRange';

export type CalcOutput<T> =
  | { ok: true; value: T }
  | { ok: false; error: ValidationError };

export const MPH_TO_KMH = 1.609344;
export const KM_PER_MILE = 1.609344;
export const KMH_TO_MPM = 1000 / 60;
export const MPH_TO_MPM = (MPH_TO_KMH * 1000) / 60;
export const KG_PER_LB = 0.45359237;
export const RESTING_VO2 = 3.5;
export const JONES_DOUST_GRADE = 0.01;
/** Walk-to-run transition threshold (~2.0 m/s, ~4.47 mph). */
export const WALK_RUN_THRESHOLD_MPH = 4.5;

export const MIN_SPEED_MPH = 0.5;
export const MAX_SPEED_MPH = 15.0;
export const MIN_SPEED_KMH = 0.8;
export const MAX_SPEED_KMH = 25.0;
export const MIN_INCLINE_PCT = 0;
export const MAX_INCLINE_PCT = 20;
export const MIN_WEIGHT_KG = 30;
export const MAX_WEIGHT_KG = 250;
export const MIN_WEIGHT_LB = 66;
export const MAX_WEIGHT_LB = 550;

export const MATRIX_INCLINES: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 8, 10, 12];

export const RACE_DISTANCES: readonly RaceDistance[] = [
  { id: '5k', km: 5 },
  { id: '10k', km: 10 },
  { id: 'half', km: 21.0975 },
  { id: 'marathon', km: 42.195 },
];

export const WORKOUT_PRESETS: readonly WorkoutPreset[] = [
  { id: 'recovery', speedMph: 5.5, inclinePct: 1, gait: 'auto' },
  { id: 'tempo', speedMph: 7.5, inclinePct: 1, gait: 'auto' },
  { id: 'hillThreshold', speedMph: 6.5, inclinePct: 5, gait: 'auto' },
  { id: 'walk12330', speedMph: 3.0, inclinePct: 12, gait: 'walk' },
];

export function mphToKmh(mph: number): number {
  return mph * MPH_TO_KMH;
}

export function kmhToMph(kmh: number): number {
  return kmh / MPH_TO_KMH;
}

export function speedToMpm(speed: number, unit: SpeedUnit): number {
  return unit === 'mph' ? speed * MPH_TO_MPM : speed * KMH_TO_MPM;
}

export function mpmToMph(mpm: number): number {
  return mpm / MPH_TO_MPM;
}

export function mpmToKmh(mpm: number): number {
  return mpm / KMH_TO_MPM;
}

export function weightToKg(weight: number, unit: WeightUnit): number {
  return unit === 'lb' ? weight * KG_PER_LB : weight;
}

export function resolveGait(gait: GaitPreference, speedMph: number): EffectiveGait {
  if (gait === 'walk' || gait === 'run') return gait;
  return speedMph < WALK_RUN_THRESHOLD_MPH ? 'walk' : 'run';
}

/**
 * ACSM metabolic equation for VO2 (mL·kg⁻¹·min⁻¹).
 * - Running: VO2 = 0.2·v + 0.9·v·g + 3.5
 * - Walking: VO2 = 0.1·v + 1.8·v·g + 3.5
 * where v is speed in m/min and g is fractional grade (inclinePct / 100).
 */
export function computeVo2(speedMpm: number, inclinePct: number, gait: EffectiveGait): number {
  const g = inclinePct / 100;
  if (gait === 'walk') {
    return 0.1 * speedMpm + 1.8 * speedMpm * g + RESTING_VO2;
  }
  return 0.2 * speedMpm + 0.9 * speedMpm * g + RESTING_VO2;
}

/**
 * Solves the ACSM metabolic equation for speed (m/min) given target VO2 and grade (%).
 */
export function solveSpeedFromVo2(vo2: number, inclinePct: number, gait: EffectiveGait): number {
  const g = inclinePct / 100;
  const netVo2 = Math.max(0, vo2 - RESTING_VO2);
  const coeff = gait === 'walk' ? 0.1 + 1.8 * g : 0.2 + 0.9 * g;
  return netVo2 / coeff;
}

export function vo2ToMets(vo2: number): number {
  return vo2 / RESTING_VO2;
}

/**
 * Converts VO2 (mL·kg⁻¹·min⁻¹) and body mass (kg) to kcal/hr.
 * Using standard 5 kcal per liter of O2 consumed: (VO2 * kg / 1000) * 5 * 60 = VO2 * kg * 0.3.
 */
export function vo2ToKcalPerHour(vo2: number, weightKg: number): number {
  return vo2 * weightKg * 0.3;
}

export function formatPace(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '—';
  const rounded = Math.round(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${ss}`;
  }
  return `${minutes}:${ss}`;
}

export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '—';
  const rounded = Math.round(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function parsePaceString(input: string): number | null {
  const trimmed = input.trim();
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(trimmed);
  if (!match) return null;
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  const total = minutes * 60 + seconds;
  if (total <= 0) return null;
  return total;
}

export function buildEquivalentPace(speedMpm: number): EquivalentPace {
  const speedMph = mpmToMph(speedMpm);
  const speedKmh = mpmToKmh(speedMpm);
  const paceSecPerMi = speedMph > 0 ? 3600 / speedMph : Infinity;
  const paceSecPerKm = speedKmh > 0 ? 3600 / speedKmh : Infinity;
  return {
    speedMpm,
    speedMph,
    speedKmh,
    paceSecPerMi,
    paceSecPerKm,
    paceMi: formatPace(paceSecPerMi),
    paceKm: formatPace(paceSecPerKm),
  };
}

export function projectRaceTimes(speedKmh: number): RaceProjection[] {
  return RACE_DISTANCES.map((race) => {
    const seconds = (race.km / speedKmh) * 3600;
    return {
      id: race.id,
      km: race.km,
      seconds,
      time: formatDuration(seconds),
    };
  });
}

function validateWeight(
  weight: number | null | undefined,
  unit: WeightUnit,
): { ok: true; weightKg: number | null } | { ok: false; error: ValidationError } {
  if (weight === null || weight === undefined) {
    return { ok: true, weightKg: null };
  }
  if (!Number.isFinite(weight)) {
    return { ok: false, error: 'weightRange' };
  }
  const min = unit === 'kg' ? MIN_WEIGHT_KG : MIN_WEIGHT_LB;
  const max = unit === 'kg' ? MAX_WEIGHT_KG : MAX_WEIGHT_LB;
  if (weight < min || weight > max) {
    return { ok: false, error: 'weightRange' };
  }
  return { ok: true, weightKg: weightToKg(weight, unit) };
}

export function convertTreadmillToOutdoor(
  input: TreadmillConversionInput,
): CalcOutput<TreadmillResult> {
  const { speed, speedUnit, inclinePct, gait, airResistance, weight, weightUnit } = input;
  const minSpeed = speedUnit === 'mph' ? MIN_SPEED_MPH : MIN_SPEED_KMH;
  const maxSpeed = speedUnit === 'mph' ? MAX_SPEED_MPH : MAX_SPEED_KMH;

  if (!Number.isFinite(speed) || speed < minSpeed || speed > maxSpeed) {
    return { ok: false, error: 'speedRange' };
  }
  if (!Number.isFinite(inclinePct) || inclinePct < MIN_INCLINE_PCT || inclinePct > MAX_INCLINE_PCT) {
    return { ok: false, error: 'inclineRange' };
  }
  const weightCheck = validateWeight(weight, weightUnit);
  if (!weightCheck.ok) {
    return weightCheck;
  }

  const inputSpeedMpm = speedToMpm(speed, speedUnit);
  const inputSpeedMph = mpmToMph(inputSpeedMpm);
  const inputSpeedKmh = mpmToKmh(inputSpeedMpm);
  const effectiveGait = resolveGait(gait, inputSpeedMph);
  const referenceGradePct = airResistance ? JONES_DOUST_GRADE * 100 : 0;

  const vo2 = computeVo2(inputSpeedMpm, inclinePct, effectiveGait);
  const mets = vo2ToMets(vo2);
  const weightKg = weightCheck.weightKg;
  const kcalPerHour = weightKg !== null ? vo2ToKcalPerHour(vo2, weightKg) : null;
  const kcalPer30Min = kcalPerHour !== null ? kcalPerHour * 0.5 : null;

  const outdoorSpeedMpm = solveSpeedFromVo2(vo2, referenceGradePct, effectiveGait);
  const outdoor = buildEquivalentPace(outdoorSpeedMpm);

  // If steep incline walking reaches a VO2 typically sustained by jogging on flat ground,
  // provide the flat running equivalent speed/pace alongside the exact walking algebra.
  let outdoorJogEquivalent: EquivalentPace | null = null;
  if (effectiveGait === 'walk' && outdoor.speedMph >= WALK_RUN_THRESHOLD_MPH) {
    const jogSpeedMpm = solveSpeedFromVo2(vo2, referenceGradePct, 'run');
    outdoorJogEquivalent = buildEquivalentPace(jogSpeedMpm);
  }

  const raceSpeedKmh = outdoorJogEquivalent ? outdoorJogEquivalent.speedKmh : outdoor.speedKmh;
  const races = projectRaceTimes(raceSpeedKmh);

  const curve: MatrixRow[] = MATRIX_INCLINES.map((gradePct) => {
    const gradeVo2 = computeVo2(inputSpeedMpm, gradePct, effectiveGait);
    const eqSpeedMpm = solveSpeedFromVo2(gradeVo2, referenceGradePct, effectiveGait);
    const eqPace = buildEquivalentPace(eqSpeedMpm);
    return {
      inclinePct: gradePct,
      speedMph: eqPace.speedMph,
      speedKmh: eqPace.speedKmh,
      paceMi: eqPace.paceMi,
      paceKm: eqPace.paceKm,
      paceSecPerMi: eqPace.paceSecPerMi,
      paceSecPerKm: eqPace.paceSecPerKm,
      vo2: gradeVo2,
      mets: vo2ToMets(gradeVo2),
      kcalPerHour: weightKg !== null ? vo2ToKcalPerHour(gradeVo2, weightKg) : null,
    };
  });

  const inputPace = buildEquivalentPace(inputSpeedMpm);

  return {
    ok: true,
    value: {
      inputSpeedMph,
      inputSpeedKmh,
      inputSpeedMpm,
      inputPaceMi: inputPace.paceMi,
      inputPaceKm: inputPace.paceKm,
      inclinePct,
      effectiveGait,
      airResistance,
      vo2,
      mets,
      kcalPerHour,
      kcalPer30Min,
      weightKg,
      outdoor,
      outdoorJogEquivalent,
      races,
      curve,
    },
  };
}

export function convertOutdoorToTreadmill(
  input: OutdoorToTreadmillInput,
): CalcOutput<OutdoorToTreadmillResult> {
  const { paceSec, speedUnit, gait, airResistance, weight, weightUnit } = input;
  if (!Number.isFinite(paceSec) || paceSec <= 0) {
    return { ok: false, error: 'paceFormat' };
  }

  const speed = 3600 / paceSec;
  const minSpeed = speedUnit === 'mph' ? MIN_SPEED_MPH : MIN_SPEED_KMH;
  const maxSpeed = speedUnit === 'mph' ? MAX_SPEED_MPH : MAX_SPEED_KMH;
  if (speed < minSpeed || speed > maxSpeed) {
    return { ok: false, error: 'paceRange' };
  }

  const weightCheck = validateWeight(weight, weightUnit);
  if (!weightCheck.ok) {
    return weightCheck;
  }

  const outdoorSpeedMpm = speedToMpm(speed, speedUnit);
  const outdoorSpeedMph = mpmToMph(outdoorSpeedMpm);
  const effectiveGait = resolveGait(gait, outdoorSpeedMph);
  const referenceGradePct = airResistance ? JONES_DOUST_GRADE * 100 : 0;

  const vo2 = computeVo2(outdoorSpeedMpm, referenceGradePct, effectiveGait);
  const mets = vo2ToMets(vo2);
  const weightKg = weightCheck.weightKg;
  const kcalPerHour = weightKg !== null ? vo2ToKcalPerHour(vo2, weightKg) : null;
  const kcalPer30Min = kcalPerHour !== null ? kcalPerHour * 0.5 : null;

  const outdoor = buildEquivalentPace(outdoorSpeedMpm);
  const races = projectRaceTimes(outdoor.speedKmh);

  const matrix: MatrixRow[] = MATRIX_INCLINES.map((gradePct) => {
    const tmSpeedMpm = solveSpeedFromVo2(vo2, gradePct, effectiveGait);
    const tmPace = buildEquivalentPace(tmSpeedMpm);
    return {
      inclinePct: gradePct,
      speedMph: tmPace.speedMph,
      speedKmh: tmPace.speedKmh,
      paceMi: tmPace.paceMi,
      paceKm: tmPace.paceKm,
      paceSecPerMi: tmPace.paceSecPerMi,
      paceSecPerKm: tmPace.paceSecPerKm,
      vo2,
      mets,
      kcalPerHour,
    };
  });

  return {
    ok: true,
    value: {
      outdoor,
      effectiveGait,
      airResistance,
      vo2,
      mets,
      kcalPerHour,
      kcalPer30Min,
      weightKg,
      matrix,
      races,
    },
  };
}
