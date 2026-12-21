export type PhaseType = 'prep' | 'work' | 'rest' | 'cycleRest' | 'cooldown';

export type WorkoutPresetId =
  | 'tabata'
  | 'hiit3030'
  | 'circuit4020'
  | 'emom10'
  | 'norwegian4x4'
  | 'boxing5'
  | 'custom';

export type SoundProfile = 'beep' | 'chime' | 'mute';

export type WorkoutConfig = {
  prepSec: number;
  workSec: number;
  restSec: number;
  rounds: number;
  cycles: number;
  cycleRestSec: number;
  cooldownSec: number;
  exercises: string[];
  includeTrailingRest?: boolean;
};

export type WorkoutPreset = {
  id: Exclude<WorkoutPresetId, 'custom'>;
  labelKey:
    | 'presetTabata'
    | 'presetHiit3030'
    | 'presetCircuit4020'
    | 'presetEmom10'
    | 'presetNorwegian4x4'
    | 'presetBoxing5';
  descKey:
    | 'presetTabataDesc'
    | 'presetHiit3030Desc'
    | 'presetCircuit4020Desc'
    | 'presetEmom10Desc'
    | 'presetNorwegian4x4Desc'
    | 'presetBoxing5Desc';
  config: WorkoutConfig;
};

export type CompiledSegment = {
  index: number;
  type: PhaseType;
  durationSec: number;
  durationMs: number;
  startMs: number;
  endMs: number;
  round: number;
  totalRounds: number;
  cycle: number;
  totalCycles: number;
  exerciseName: string | null;
  nextWorkExerciseName: string | null;
  nextPhaseType: PhaseType | 'done';
};

export type WorkoutStats = {
  totalDurationSec: number;
  totalDurationMs: number;
  totalPrepSec: number;
  totalWorkSec: number;
  totalRestSec: number;
  totalCycleRestSec: number;
  totalCooldownSec: number;
  totalWorkIntervals: number;
  workFraction: number;
  restFraction: number;
  workRestRatio: number | null;
  workRestRatioLabel: string;
  estimatedKcalMin: number;
  estimatedKcalMax: number;
};

export type CompiledWorkout = {
  config: WorkoutConfig;
  segments: CompiledSegment[];
  stats: WorkoutStats;
  totalDurationMs: number;
};

export type ResolvedPhaseState = {
  status: 'ready' | 'active' | 'done';
  segmentIndex: number;
  currentSegment: CompiledSegment | null;
  nextSegment: CompiledSegment | null;
  elapsedMs: number;
  remainingTotalMs: number;
  phaseElapsedMs: number;
  phaseRemainingMs: number;
  phaseProgress: number;
  totalProgress: number;
  countdownSecond: 1 | 2 | 3 | null;
};

export type ValidationErrorKey =
  | 'errorPrepSec'
  | 'errorWorkSec'
  | 'errorRestSec'
  | 'errorRounds'
  | 'errorCycles'
  | 'errorCycleRestSec'
  | 'errorCooldownSec'
  | 'errorTotalDuration';

export type ValidationResult =
  | { valid: true; normalized: WorkoutConfig }
  | { valid: false; error: ValidationErrorKey };

export type SummaryLabels = {
  title: string;
  total: string;
  work: string;
  rest: string;
  ratio: string;
  rounds: string;
  cycles: string;
  prep: string;
  cooldown: string;
  estKcal: string;
  exercises: string;
  kcalUnit: string;
};

export type ExportedWorkoutPayload = {
  schema: 'runlumi-hiit-workout-v1';
  name: string;
  config: WorkoutConfig;
  totalDurationSec: number;
  workRestRatio: string;
};

export const MIN_PREP_SEC = 0;
export const MAX_PREP_SEC = 300;
export const MIN_WORK_SEC = 1;
export const MAX_WORK_SEC = 3600;
export const MIN_REST_SEC = 0;
export const MAX_REST_SEC = 1800;
export const MIN_ROUNDS = 1;
export const MAX_ROUNDS = 50;
export const MIN_CYCLES = 1;
export const MAX_CYCLES = 10;
export const MIN_CYCLE_REST_SEC = 0;
export const MAX_CYCLE_REST_SEC = 1800;
export const MIN_COOLDOWN_SEC = 0;
export const MAX_COOLDOWN_SEC = 1800;
export const MAX_EXERCISES = 50;
export const MAX_EXERCISE_NAME_LENGTH = 60;
export const MAX_TOTAL_DURATION_SEC = 4 * 3600;
export const JSON_SCHEMA_ID = 'runlumi-hiit-workout-v1';

export const WORKOUT_PRESETS: readonly WorkoutPreset[] = [
  {
    id: 'tabata',
    labelKey: 'presetTabata',
    descKey: 'presetTabataDesc',
    config: {
      prepSec: 0,
      workSec: 20,
      restSec: 10,
      rounds: 8,
      cycles: 1,
      cycleRestSec: 0,
      cooldownSec: 0,
      exercises: [],
      includeTrailingRest: true,
    },
  },
  {
    id: 'hiit3030',
    labelKey: 'presetHiit3030',
    descKey: 'presetHiit3030Desc',
    config: {
      prepSec: 0,
      workSec: 30,
      restSec: 30,
      rounds: 10,
      cycles: 1,
      cycleRestSec: 0,
      cooldownSec: 0,
      exercises: [],
      includeTrailingRest: true,
    },
  },
  {
    id: 'circuit4020',
    labelKey: 'presetCircuit4020',
    descKey: 'presetCircuit4020Desc',
    config: {
      prepSec: 0,
      workSec: 40,
      restSec: 20,
      rounds: 8,
      cycles: 1,
      cycleRestSec: 0,
      cooldownSec: 0,
      exercises: [],
      includeTrailingRest: true,
    },
  },
  {
    id: 'emom10',
    labelKey: 'presetEmom10',
    descKey: 'presetEmom10Desc',
    config: {
      prepSec: 0,
      workSec: 60,
      restSec: 0,
      rounds: 10,
      cycles: 1,
      cycleRestSec: 0,
      cooldownSec: 0,
      exercises: [],
      includeTrailingRest: true,
    },
  },
  {
    id: 'norwegian4x4',
    labelKey: 'presetNorwegian4x4',
    descKey: 'presetNorwegian4x4Desc',
    config: {
      prepSec: 0,
      workSec: 240,
      restSec: 180,
      rounds: 4,
      cycles: 1,
      cycleRestSec: 0,
      cooldownSec: 0,
      exercises: [],
      includeTrailingRest: true,
    },
  },
  {
    id: 'boxing5',
    labelKey: 'presetBoxing5',
    descKey: 'presetBoxing5Desc',
    config: {
      prepSec: 0,
      workSec: 180,
      restSec: 60,
      rounds: 5,
      cycles: 1,
      cycleRestSec: 0,
      cooldownSec: 0,
      exercises: [],
      includeTrailingRest: true,
    },
  },
];

function isFiniteIntInRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && Number.isInteger(value) && value >= min && value <= max;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function sanitizeExercises(exercises: readonly string[]): string[] {
  const result: string[] = [];
  for (const item of exercises) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, MAX_EXERCISE_NAME_LENGTH);
    if (!trimmed) continue;
    result.push(trimmed);
    if (result.length >= MAX_EXERCISES) break;
  }
  return result;
}

export function parseExerciseList(raw: string): string[] {
  if (!raw.trim()) return [];
  return sanitizeExercises(raw.split(/[\r\n,]+/));
}

export function resolveExerciseName(
  exercises: readonly string[],
  round: number,
  cycle = 1,
  roundsPerCycle = 1,
): string | null {
  if (exercises.length === 0 || round <= 0) return null;
  const globalIndex = Math.max(0, (Math.max(1, cycle) - 1) * Math.max(1, roundsPerCycle) + (round - 1));
  // Cycle cleanly by round index when single cycle, or across global rounds when multi-cycle.
  const index = globalIndex % exercises.length;
  return exercises[index] ?? null;
}

export function validateWorkoutConfig(config: WorkoutConfig): ValidationResult {
  if (!isFiniteIntInRange(config.prepSec, MIN_PREP_SEC, MAX_PREP_SEC)) {
    return { valid: false, error: 'errorPrepSec' };
  }
  if (!isFiniteIntInRange(config.workSec, MIN_WORK_SEC, MAX_WORK_SEC)) {
    return { valid: false, error: 'errorWorkSec' };
  }
  if (!isFiniteIntInRange(config.restSec, MIN_REST_SEC, MAX_REST_SEC)) {
    return { valid: false, error: 'errorRestSec' };
  }
  if (!isFiniteIntInRange(config.rounds, MIN_ROUNDS, MAX_ROUNDS)) {
    return { valid: false, error: 'errorRounds' };
  }
  if (!isFiniteIntInRange(config.cycles, MIN_CYCLES, MAX_CYCLES)) {
    return { valid: false, error: 'errorCycles' };
  }
  if (!isFiniteIntInRange(config.cycleRestSec, MIN_CYCLE_REST_SEC, MAX_CYCLE_REST_SEC)) {
    return { valid: false, error: 'errorCycleRestSec' };
  }
  if (!isFiniteIntInRange(config.cooldownSec, MIN_COOLDOWN_SEC, MAX_COOLDOWN_SEC)) {
    return { valid: false, error: 'errorCooldownSec' };
  }

  const normalized: WorkoutConfig = {
    prepSec: config.prepSec,
    workSec: config.workSec,
    restSec: config.restSec,
    rounds: config.rounds,
    cycles: config.cycles,
    cycleRestSec: config.cycleRestSec,
    cooldownSec: config.cooldownSec,
    exercises: sanitizeExercises(config.exercises),
    includeTrailingRest: config.includeTrailingRest ?? true,
  };

  const estimatedTotal = computeTotalDurationSec(normalized);
  if (estimatedTotal <= 0 || estimatedTotal > MAX_TOTAL_DURATION_SEC) {
    return { valid: false, error: 'errorTotalDuration' };
  }

  return { valid: true, normalized };
}

export function computeTotalDurationSec(config: WorkoutConfig): number {
  const includeTrailingRest = config.includeTrailingRest ?? true;
  let total = config.prepSec + config.cooldownSec;

  for (let c = 1; c <= config.cycles; c += 1) {
    for (let r = 1; r <= config.rounds; r += 1) {
      total += config.workSec;
      const isLastRound = r === config.rounds;
      const hasCycleRestNext = isLastRound && c < config.cycles && config.cycleRestSec > 0;
      if (config.restSec > 0 && !hasCycleRestNext) {
        if (!isLastRound || includeTrailingRest) {
          total += config.restSec;
        }
      }
    }
    if (c < config.cycles && config.cycleRestSec > 0) {
      total += config.cycleRestSec;
    }
  }

  return total;
}

export function formatWorkRestRatio(
  totalWorkSec: number,
  totalRestSec: number,
): { ratio: number | null; label: string } {
  if (totalWorkSec <= 0) {
    return { ratio: 0, label: '0 : 1' };
  }
  if (totalRestSec <= 0) {
    return { ratio: null, label: '1 : 0' };
  }

  const divisor = gcd(totalWorkSec, totalRestSec);
  const w = Math.round(totalWorkSec / divisor);
  const r = Math.round(totalRestSec / divisor);

  if (w <= 12 && r <= 12) {
    return { ratio: totalWorkSec / totalRestSec, label: `${w} : ${r}` };
  }

  const ratio = totalWorkSec / totalRestSec;
  if (ratio >= 1) {
    const rounded = Math.round(ratio * 10) / 10;
    const display = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    return { ratio, label: `${display} : 1` };
  }

  const inv = Math.round((totalRestSec / totalWorkSec) * 10) / 10;
  const display = Number.isInteger(inv) ? String(inv) : inv.toFixed(1);
  return { ratio, label: `1 : ${display}` };
}

export function estimateCaloriesRange(
  totalWorkSec: number,
  totalRestSec: number,
  totalPrepSec: number,
  totalCooldownSec: number,
): { min: number; max: number } {
  // Reference estimate for a ~70 kg adult:
  // HIIT work: 10–14 kcal/min; active rest: 3.5–5 kcal/min; prep/cooldown: 2–3 kcal/min
  const workMin = totalWorkSec / 60;
  const restMin = totalRestSec / 60;
  const lowMin = (totalPrepSec + totalCooldownSec) / 60;

  const rawMin = workMin * 10 + restMin * 3.5 + lowMin * 2;
  const rawMax = workMin * 14 + restMin * 5 + lowMin * 3;

  return {
    min: Math.max(0, Math.round(rawMin)),
    max: Math.max(Math.round(rawMin), Math.round(rawMax)),
  };
}

export function compileWorkout(config: WorkoutConfig): CompiledWorkout {
  const includeTrailingRest = config.includeTrailingRest ?? true;
  const exercises = sanitizeExercises(config.exercises);
  const normalized: WorkoutConfig = {
    prepSec: Math.max(0, Math.floor(config.prepSec)),
    workSec: Math.max(1, Math.floor(config.workSec)),
    restSec: Math.max(0, Math.floor(config.restSec)),
    rounds: Math.max(1, Math.floor(config.rounds)),
    cycles: Math.max(1, Math.floor(config.cycles)),
    cycleRestSec: Math.max(0, Math.floor(config.cycleRestSec)),
    cooldownSec: Math.max(0, Math.floor(config.cooldownSec)),
    exercises,
    includeTrailingRest,
  };

  type DraftSegment = {
    type: PhaseType;
    durationSec: number;
    round: number;
    cycle: number;
    exerciseName: string | null;
  };

  const drafts: DraftSegment[] = [];

  if (normalized.prepSec > 0) {
    drafts.push({
      type: 'prep',
      durationSec: normalized.prepSec,
      round: 0,
      cycle: 0,
      exerciseName: null,
    });
  }

  for (let c = 1; c <= normalized.cycles; c += 1) {
    for (let r = 1; r <= normalized.rounds; r += 1) {
      const exerciseName = resolveExerciseName(exercises, r, c, normalized.rounds);
      drafts.push({
        type: 'work',
        durationSec: normalized.workSec,
        round: r,
        cycle: c,
        exerciseName,
      });

      const isLastRound = r === normalized.rounds;
      const hasCycleRestNext = isLastRound && c < normalized.cycles && normalized.cycleRestSec > 0;
      if (normalized.restSec > 0 && !hasCycleRestNext) {
        if (!isLastRound || includeTrailingRest) {
          drafts.push({
            type: 'rest',
            durationSec: normalized.restSec,
            round: r,
            cycle: c,
            exerciseName,
          });
        }
      }
    }

    if (c < normalized.cycles && normalized.cycleRestSec > 0) {
      drafts.push({
        type: 'cycleRest',
        durationSec: normalized.cycleRestSec,
        round: normalized.rounds,
        cycle: c,
        exerciseName: null,
      });
    }
  }

  if (normalized.cooldownSec > 0) {
    drafts.push({
      type: 'cooldown',
      durationSec: normalized.cooldownSec,
      round: 0,
      cycle: 0,
      exerciseName: null,
    });
  }

  // Precompute next upcoming work exercise for each index in reverse.
  const nextWorkExercises: (string | null)[] = new Array(drafts.length).fill(null);
  let upcomingWorkExercise: string | null = null;
  for (let i = drafts.length - 1; i >= 0; i -= 1) {
    nextWorkExercises[i] = upcomingWorkExercise;
    if (drafts[i].type === 'work') {
      upcomingWorkExercise = drafts[i].exerciseName;
    }
  }

  let cursorMs = 0;
  let totalPrepSec = 0;
  let totalWorkSec = 0;
  let totalRestSec = 0;
  let totalCycleRestSec = 0;
  let totalCooldownSec = 0;
  let totalWorkIntervals = 0;

  const segments: CompiledSegment[] = drafts.map((draft, index) => {
    const durationMs = draft.durationSec * 1000;
    const startMs = cursorMs;
    const endMs = startMs + durationMs;
    cursorMs = endMs;

    if (draft.type === 'prep') totalPrepSec += draft.durationSec;
    else if (draft.type === 'work') {
      totalWorkSec += draft.durationSec;
      totalWorkIntervals += 1;
    } else if (draft.type === 'rest') totalRestSec += draft.durationSec;
    else if (draft.type === 'cycleRest') totalCycleRestSec += draft.durationSec;
    else if (draft.type === 'cooldown') totalCooldownSec += draft.durationSec;

    const nextDraft = drafts[index + 1];
    return {
      index,
      type: draft.type,
      durationSec: draft.durationSec,
      durationMs,
      startMs,
      endMs,
      round: draft.round,
      totalRounds: normalized.rounds,
      cycle: draft.cycle,
      totalCycles: normalized.cycles,
      exerciseName: draft.exerciseName,
      nextWorkExerciseName: nextWorkExercises[index],
      nextPhaseType: nextDraft ? nextDraft.type : 'done',
    };
  });

  const totalDurationSec = Math.round(cursorMs / 1000);
  const combinedRestSec = totalRestSec + totalCycleRestSec;
  const { ratio: workRestRatio, label: workRestRatioLabel } = formatWorkRestRatio(
    totalWorkSec,
    combinedRestSec,
  );
  const kcal = estimateCaloriesRange(
    totalWorkSec,
    combinedRestSec,
    totalPrepSec,
    totalCooldownSec,
  );

  const stats: WorkoutStats = {
    totalDurationSec,
    totalDurationMs: cursorMs,
    totalPrepSec,
    totalWorkSec,
    totalRestSec: combinedRestSec,
    totalCycleRestSec,
    totalCooldownSec,
    totalWorkIntervals,
    workFraction: totalDurationSec > 0 ? totalWorkSec / totalDurationSec : 0,
    restFraction: totalDurationSec > 0 ? combinedRestSec / totalDurationSec : 0,
    workRestRatio,
    workRestRatioLabel,
    estimatedKcalMin: kcal.min,
    estimatedKcalMax: kcal.max,
  };

  return {
    config: normalized,
    segments,
    stats,
    totalDurationMs: cursorMs,
  };
}

export function resolvePhaseAt(
  workout: CompiledWorkout,
  elapsedMs: number,
  isStarted = true,
): ResolvedPhaseState {
  const totalMs = workout.totalDurationMs;
  if (workout.segments.length === 0 || totalMs <= 0) {
    return {
      status: 'done',
      segmentIndex: 0,
      currentSegment: null,
      nextSegment: null,
      elapsedMs: 0,
      remainingTotalMs: 0,
      phaseElapsedMs: 0,
      phaseRemainingMs: 0,
      phaseProgress: 1,
      totalProgress: 1,
      countdownSecond: null,
    };
  }

  const clamped = Math.max(0, Math.min(elapsedMs, totalMs));

  if (clamped >= totalMs) {
    return {
      status: 'done',
      segmentIndex: workout.segments.length,
      currentSegment: null,
      nextSegment: null,
      elapsedMs: totalMs,
      remainingTotalMs: 0,
      phaseElapsedMs: 0,
      phaseRemainingMs: 0,
      phaseProgress: 1,
      totalProgress: 1,
      countdownSecond: null,
    };
  }

  // Binary search for segment where startMs <= clamped < endMs.
  let lo = 0;
  let hi = workout.segments.length - 1;
  let foundIndex = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const seg = workout.segments[mid];
    if (clamped < seg.startMs) {
      hi = mid - 1;
    } else if (clamped >= seg.endMs) {
      lo = mid + 1;
    } else {
      foundIndex = mid;
      break;
    }
  }

  const currentSegment = workout.segments[foundIndex];
  const nextSegment = workout.segments[foundIndex + 1] ?? null;
  const phaseElapsedMs = clamped - currentSegment.startMs;
  const phaseRemainingMs = Math.max(0, currentSegment.endMs - clamped);
  const phaseProgress =
    currentSegment.durationMs > 0 ? Math.min(1, Math.max(0, phaseElapsedMs / currentSegment.durationMs)) : 1;
  const totalProgress = Math.min(1, Math.max(0, clamped / totalMs));

  let countdownSecond: 1 | 2 | 3 | null = null;
  if (isStarted && phaseRemainingMs > 0 && phaseRemainingMs <= 3000) {
    const sec = Math.ceil(phaseRemainingMs / 1000);
    if (sec === 1 || sec === 2 || sec === 3) {
      countdownSecond = sec;
    }
  }

  return {
    status: !isStarted && clamped === 0 ? 'ready' : 'active',
    segmentIndex: foundIndex,
    currentSegment,
    nextSegment,
    elapsedMs: clamped,
    remainingTotalMs: Math.max(0, totalMs - clamped),
    phaseElapsedMs,
    phaseRemainingMs,
    phaseProgress,
    totalProgress,
    countdownSecond,
  };
}

export function getNextPhaseStartMs(workout: CompiledWorkout, currentSegmentIndex: number): number {
  const nextIndex = currentSegmentIndex + 1;
  if (nextIndex >= workout.segments.length) return workout.totalDurationMs;
  return workout.segments[Math.max(0, nextIndex)].startMs;
}

export function getPrevPhaseStartMs(workout: CompiledWorkout, elapsedMs: number): number {
  const state = resolvePhaseAt(workout, elapsedMs, true);
  if (state.status === 'done') {
    const last = workout.segments[workout.segments.length - 1];
    return last ? last.startMs : 0;
  }
  // If more than 1.5s into the current phase, restart current phase; otherwise go to previous phase.
  if (state.phaseElapsedMs > 1500) {
    return state.currentSegment?.startMs ?? 0;
  }
  const prevIndex = Math.max(0, state.segmentIndex - 1);
  return workout.segments[prevIndex]?.startMs ?? 0;
}

export function formatDurationSec(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function formatCompactDuration(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;
}

export function formatRemainingMs(ms: number): string {
  if (ms <= 0) return '00:00';
  return formatDurationSec(Math.ceil(ms / 1000));
}

export function findMatchingPresetId(config: WorkoutConfig): WorkoutPresetId {
  for (const preset of WORKOUT_PRESETS) {
    const p = preset.config;
    if (
      p.prepSec === config.prepSec &&
      p.workSec === config.workSec &&
      p.restSec === config.restSec &&
      p.rounds === config.rounds &&
      p.cycles === config.cycles &&
      p.cycleRestSec === config.cycleRestSec &&
      p.cooldownSec === config.cooldownSec &&
      (p.includeTrailingRest ?? true) === (config.includeTrailingRest ?? true)
    ) {
      return preset.id;
    }
  }
  return 'custom';
}

export function exportWorkoutJson(name: string, workout: CompiledWorkout): string {
  const payload: ExportedWorkoutPayload = {
    schema: JSON_SCHEMA_ID,
    name: name.trim().slice(0, 80) || 'HIIT Workout',
    config: workout.config,
    totalDurationSec: workout.stats.totalDurationSec,
    workRestRatio: workout.stats.workRestRatioLabel,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseWorkoutJson(
  raw: string,
): { ok: true; name: string; config: WorkoutConfig } | { ok: false; error: 'invalidJson' | ValidationErrorKey } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalidJson' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'invalidJson' };
  }

  const obj = parsed as Record<string, unknown>;
  const rawConfig =
    typeof obj.config === 'object' && obj.config !== null && !Array.isArray(obj.config)
      ? (obj.config as Record<string, unknown>)
      : obj;

  const candidate: WorkoutConfig = {
    prepSec: typeof rawConfig.prepSec === 'number' ? rawConfig.prepSec : Number.NaN,
    workSec: typeof rawConfig.workSec === 'number' ? rawConfig.workSec : Number.NaN,
    restSec: typeof rawConfig.restSec === 'number' ? rawConfig.restSec : Number.NaN,
    rounds: typeof rawConfig.rounds === 'number' ? rawConfig.rounds : Number.NaN,
    cycles: typeof rawConfig.cycles === 'number' ? rawConfig.cycles : 1,
    cycleRestSec: typeof rawConfig.cycleRestSec === 'number' ? rawConfig.cycleRestSec : 0,
    cooldownSec: typeof rawConfig.cooldownSec === 'number' ? rawConfig.cooldownSec : 0,
    exercises: Array.isArray(rawConfig.exercises)
      ? rawConfig.exercises.filter((x): x is string => typeof x === 'string')
      : [],
    includeTrailingRest:
      typeof rawConfig.includeTrailingRest === 'boolean' ? rawConfig.includeTrailingRest : true,
  };

  const validated = validateWorkoutConfig(candidate);
  if (!validated.valid) {
    return { ok: false, error: validated.error };
  }

  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 80) : 'HIIT Workout';
  return { ok: true, name, config: validated.normalized };
}

export function formatWorkoutSummary(
  name: string,
  workout: CompiledWorkout,
  labels: SummaryLabels,
): string {
  const { config, stats } = workout;
  const lines: string[] = [
    `${labels.title}: ${name}`,
    `${labels.total}: ${formatCompactDuration(stats.totalDurationSec)}`,
    `${labels.work}: ${formatCompactDuration(stats.totalWorkSec)} (${config.workSec}s × ${stats.totalWorkIntervals})`,
    `${labels.rest}: ${formatCompactDuration(stats.totalRestSec)}`,
    `${labels.ratio}: ${stats.workRestRatioLabel}`,
    `${labels.rounds}: ${config.rounds} · ${labels.cycles}: ${config.cycles}`,
    `${labels.estKcal}: ${stats.estimatedKcalMin}–${stats.estimatedKcalMax} ${labels.kcalUnit}`,
  ];
  if (config.prepSec > 0) {
    lines.push(`${labels.prep}: ${formatCompactDuration(config.prepSec)}`);
  }
  if (config.cooldownSec > 0) {
    lines.push(`${labels.cooldown}: ${formatCompactDuration(config.cooldownSec)}`);
  }
  if (config.exercises.length > 0) {
    lines.push(`${labels.exercises}: ${config.exercises.join(', ')}`);
  }
  return lines.join('\n');
}
