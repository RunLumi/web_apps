export type IntervalCode =
  | 'P1'
  | 'm2'
  | 'M2'
  | 'm3'
  | 'M3'
  | 'P4'
  | 'TT'
  | 'P5'
  | 'm6'
  | 'M6'
  | 'm7'
  | 'M7'
  | 'P8';

export type IntervalDef = {
  code: IntervalCode;
  semitones: number;
  ratioLabel: string;
  isBlackKeyFromC: boolean;
};

export type DifficultyPreset = 'beginner' | 'intermediate' | 'all' | 'custom';

export type PlaybackMode = 'ascending' | 'descending' | 'harmonic' | 'random';

export type ResolvedDirection = 'ascending' | 'descending' | 'harmonic';

export type SynthWaveform = 'sine' | 'triangle' | 'rhodes';

export type IntervalError =
  | 'invalid_interval'
  | 'too_few_intervals'
  | 'invalid_midi_range'
  | 'invalid_playback_mode'
  | 'invalid_direction'
  | 'invalid_waveform'
  | 'invalid_duration';

export type Result<T, E = IntervalError> =
  | { ok: true; data: T }
  | { ok: false; error: E };

export type NoteData = {
  midi: number;
  name: string;
  pitchClass: string;
  octave: number;
  hz: number;
};

export type IntervalNotes = {
  code: IntervalCode;
  semitones: number;
  direction: ResolvedDirection;
  low: NoteData;
  high: NoteData;
  first: NoteData;
  second: NoteData;
  ratio: number;
};

export type QuizQuestion = IntervalNotes & {
  id: number;
};

export type IntervalStatBucket = {
  attempts: number;
  correct: number;
};

export type SessionStats = {
  total: number;
  correct: number;
  currentStreak: number;
  bestStreak: number;
  byInterval: Record<IntervalCode, IntervalStatBucket>;
};

export type QuestionOptions = {
  activeIntervals: readonly IntervalCode[];
  minRootMidi: number;
  maxRootMidi: number;
  playbackMode: PlaybackMode;
  previousCode?: IntervalCode;
  questionId?: number;
};

export const A4_MIDI = 69;
export const A4_HZ = 440;
export const MIN_ROOT_MIDI = 48; // C3
export const MAX_ROOT_MIDI = 72; // C5
export const DEFAULT_MIN_ROOT_MIDI = 55; // G3
export const DEFAULT_MAX_ROOT_MIDI = 67; // G4
export const DEFAULT_SANDBOX_ROOT_MIDI = 60; // C4

export const MIN_NOTE_DURATION_SEC = 0.25;
export const MAX_NOTE_DURATION_SEC = 1.5;
export const DEFAULT_NOTE_DURATION_SEC = 0.65;
export const DEFAULT_VOLUME_PCT = 30;
export const MIN_VOLUME_PCT = 0;
export const MAX_VOLUME_PCT = 100;

export const NOTE_NAMES: readonly string[] = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

export const INTERVALS: readonly IntervalDef[] = [
  { code: 'P1', semitones: 0, ratioLabel: '1:1', isBlackKeyFromC: false },
  { code: 'm2', semitones: 1, ratioLabel: '16:15', isBlackKeyFromC: true },
  { code: 'M2', semitones: 2, ratioLabel: '9:8', isBlackKeyFromC: false },
  { code: 'm3', semitones: 3, ratioLabel: '6:5', isBlackKeyFromC: true },
  { code: 'M3', semitones: 4, ratioLabel: '5:4', isBlackKeyFromC: false },
  { code: 'P4', semitones: 5, ratioLabel: '4:3', isBlackKeyFromC: false },
  { code: 'TT', semitones: 6, ratioLabel: '45:32', isBlackKeyFromC: true },
  { code: 'P5', semitones: 7, ratioLabel: '3:2', isBlackKeyFromC: false },
  { code: 'm6', semitones: 8, ratioLabel: '8:5', isBlackKeyFromC: true },
  { code: 'M6', semitones: 9, ratioLabel: '5:3', isBlackKeyFromC: false },
  { code: 'm7', semitones: 10, ratioLabel: '16:9', isBlackKeyFromC: true },
  { code: 'M7', semitones: 11, ratioLabel: '15:8', isBlackKeyFromC: false },
  { code: 'P8', semitones: 12, ratioLabel: '2:1', isBlackKeyFromC: false },
];

export const INTERVAL_CODES: readonly IntervalCode[] = INTERVALS.map((i) => i.code);

export const PRESET_INTERVALS: Record<Exclude<DifficultyPreset, 'custom'>, readonly IntervalCode[]> = {
  beginner: ['m3', 'M3', 'P4', 'P5', 'P8'],
  intermediate: ['P1', 'm2', 'M2', 'm3', 'M3', 'P4', 'P5', 'm6', 'M6', 'P8'],
  all: [...INTERVAL_CODES],
};

export const PLAYBACK_MODES: readonly PlaybackMode[] = [
  'ascending',
  'descending',
  'harmonic',
  'random',
];

export const RESOLVED_DIRECTIONS: readonly ResolvedDirection[] = [
  'ascending',
  'descending',
  'harmonic',
];

export const SYNTH_WAVEFORMS: readonly SynthWaveform[] = ['sine', 'triangle', 'rhodes'];

const INTERVAL_MAP: ReadonlyMap<IntervalCode, IntervalDef> = new Map(
  INTERVALS.map((def) => [def.code, def]),
);

export function isIntervalCode(value: string): value is IntervalCode {
  return INTERVAL_MAP.has(value as IntervalCode);
}

export function isPlaybackMode(value: string): value is PlaybackMode {
  return (PLAYBACK_MODES as readonly string[]).includes(value);
}

export function isResolvedDirection(value: string): value is ResolvedDirection {
  return (RESOLVED_DIRECTIONS as readonly string[]).includes(value);
}

export function isSynthWaveform(value: string): value is SynthWaveform {
  return (SYNTH_WAVEFORMS as readonly string[]).includes(value);
}

export function getIntervalDef(code: IntervalCode): IntervalDef {
  const def = INTERVAL_MAP.get(code);
  if (!def) {
    return INTERVALS[0];
  }
  return def;
}

/** Accessible button name. The code alone is not enough: "m3" and "M3" sound the same when read aloud. */
export function getIntervalButtonLabel(code: IntervalCode, ui: Record<string, string>): string {
  const name = ui[`name_${code}`];
  return name ? `${code} ${name}` : code;
}

export function getPresetIntervals(preset: Exclude<DifficultyPreset, 'custom'>): IntervalCode[] {
  return [...PRESET_INTERVALS[preset]];
}

export function detectPreset(active: readonly IntervalCode[]): DifficultyPreset {
  const activeSet = new Set(active);
  const presets: Exclude<DifficultyPreset, 'custom'>[] = ['beginner', 'intermediate', 'all'];
  for (const preset of presets) {
    const expected = PRESET_INTERVALS[preset];
    if (activeSet.size === expected.length && expected.every((c) => activeSet.has(c))) {
      return preset;
    }
  }
  return 'custom';
}

export function sortIntervals(codes: readonly IntervalCode[]): IntervalCode[] {
  const unique = new Set<IntervalCode>();
  for (const code of codes) {
    if (isIntervalCode(code)) unique.add(code);
  }
  return INTERVAL_CODES.filter((code) => unique.has(code));
}

export function toggleIntervalInList(
  current: readonly IntervalCode[],
  code: IntervalCode,
  minCount = 2,
): IntervalCode[] {
  if (!isIntervalCode(code)) return sortIntervals(current);
  const set = new Set(current);
  if (set.has(code)) {
    if (set.size <= minCount) {
      return sortIntervals(current);
    }
    set.delete(code);
  } else {
    set.add(code);
  }
  return sortIntervals([...set]);
}

export function midiToHz(midi: number): number {
  if (!Number.isFinite(midi)) return A4_HZ;
  return A4_HZ * Math.pow(2, (midi - A4_MIDI) / 12);
}

export function midiToNoteData(midi: number): NoteData {
  const rounded = Math.round(midi);
  const pitchIndex = ((rounded % 12) + 12) % 12;
  const pitchClass = NOTE_NAMES[pitchIndex] ?? 'C';
  const octave = Math.floor(rounded / 12) - 1;
  return {
    midi: rounded,
    name: `${pitchClass}${octave}`,
    pitchClass,
    octave,
    hz: midiToHz(rounded),
  };
}

export function getRootNoteOptions(): NoteData[] {
  const notes: NoteData[] = [];
  for (let midi = MIN_ROOT_MIDI; midi <= MAX_ROOT_MIDI; midi++) {
    notes.push(midiToNoteData(midi));
  }
  return notes;
}

export function isBlackKeyMidi(midi: number): boolean {
  const pitchIndex = ((Math.round(midi) % 12) + 12) % 12;
  return pitchIndex === 1 || pitchIndex === 3 || pitchIndex === 6 || pitchIndex === 8 || pitchIndex === 10;
}

export function validateNoteDuration(durationSec: number): Result<number> {
  if (
    !Number.isFinite(durationSec) ||
    durationSec < MIN_NOTE_DURATION_SEC ||
    durationSec > MAX_NOTE_DURATION_SEC
  ) {
    return { ok: false, error: 'invalid_duration' };
  }
  return { ok: true, data: durationSec };
}

export function validateRootRange(minMidi: number, maxMidi: number): Result<{ minMidi: number; maxMidi: number }> {
  if (
    !Number.isInteger(minMidi) ||
    !Number.isInteger(maxMidi) ||
    minMidi < MIN_ROOT_MIDI ||
    maxMidi > MAX_ROOT_MIDI ||
    minMidi > maxMidi
  ) {
    return { ok: false, error: 'invalid_midi_range' };
  }
  return { ok: true, data: { minMidi, maxMidi } };
}

export function buildIntervalNotes(
  rootMidi: number,
  code: IntervalCode,
  direction: ResolvedDirection,
): Result<IntervalNotes> {
  if (!isIntervalCode(code)) {
    return { ok: false, error: 'invalid_interval' };
  }
  if (!isResolvedDirection(direction)) {
    return { ok: false, error: 'invalid_direction' };
  }
  if (!Number.isInteger(rootMidi) || rootMidi < 0 || rootMidi > 115) {
    return { ok: false, error: 'invalid_midi_range' };
  }

  const def = getIntervalDef(code);
  const low = midiToNoteData(rootMidi);
  const high = midiToNoteData(rootMidi + def.semitones);
  const first = direction === 'descending' ? high : low;
  const second = direction === 'descending' ? low : high;
  const ratio = Math.pow(2, def.semitones / 12);

  return {
    ok: true,
    data: {
      code,
      semitones: def.semitones,
      direction,
      low,
      high,
      first,
      second,
      ratio,
    },
  };
}

/**
 * Deterministic 32-bit PRNG (Mulberry32) returning values in [0, 1).
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickRandomIndex(length: number, rng: () => number): number {
  if (length <= 1) return 0;
  const sample = rng();
  const clamped = Number.isFinite(sample) ? Math.max(0, Math.min(0.999999999, sample)) : 0;
  return Math.floor(clamped * length);
}

export function resolvePlaybackDirection(
  mode: PlaybackMode,
  rng: () => number = Math.random,
): Result<ResolvedDirection> {
  if (!isPlaybackMode(mode)) {
    return { ok: false, error: 'invalid_playback_mode' };
  }
  if (mode === 'random') {
    const idx = pickRandomIndex(RESOLVED_DIRECTIONS.length, rng);
    return { ok: true, data: RESOLVED_DIRECTIONS[idx] ?? 'ascending' };
  }
  return { ok: true, data: mode };
}

export function generateQuestion(
  options: QuestionOptions,
  rng: () => number = Math.random,
): Result<QuizQuestion> {
  const uniqueIntervals = sortIntervals(options.activeIntervals);
  if (uniqueIntervals.length < 2) {
    return { ok: false, error: 'too_few_intervals' };
  }
  if (uniqueIntervals.length !== new Set(options.activeIntervals).size) {
    return { ok: false, error: 'invalid_interval' };
  }

  const rangeRes = validateRootRange(options.minRootMidi, options.maxRootMidi);
  if (!rangeRes.ok) {
    return rangeRes;
  }

  const dirRes = resolvePlaybackDirection(options.playbackMode, rng);
  if (!dirRes.ok) {
    return dirRes;
  }

  const candidates =
    options.previousCode && uniqueIntervals.length > 1
      ? uniqueIntervals.filter((c) => c !== options.previousCode)
      : uniqueIntervals;
  const pool = candidates.length > 0 ? candidates : uniqueIntervals;

  const chosenCode = pool[pickRandomIndex(pool.length, rng)] ?? uniqueIntervals[0];
  const span = rangeRes.data.maxMidi - rangeRes.data.minMidi + 1;
  const rootMidi = rangeRes.data.minMidi + pickRandomIndex(span, rng);

  const notesRes = buildIntervalNotes(rootMidi, chosenCode, dirRes.data);
  if (!notesRes.ok) {
    return notesRes;
  }

  return {
    ok: true,
    data: {
      ...notesRes.data,
      id: options.questionId ?? 1,
    },
  };
}

export function createEmptyStats(): SessionStats {
  const byInterval = {} as Record<IntervalCode, IntervalStatBucket>;
  for (const code of INTERVAL_CODES) {
    byInterval[code] = { attempts: 0, correct: 0 };
  }
  return {
    total: 0,
    correct: 0,
    currentStreak: 0,
    bestStreak: 0,
    byInterval,
  };
}

export function recordAnswer(
  stats: SessionStats,
  actual: IntervalCode,
  guess: IntervalCode,
): SessionStats {
  const isCorrect = actual === guess;
  const nextCurrentStreak = isCorrect ? stats.currentStreak + 1 : 0;
  const nextBestStreak = Math.max(stats.bestStreak, nextCurrentStreak);
  const nextByInterval = {} as Record<IntervalCode, IntervalStatBucket>;

  for (const code of INTERVAL_CODES) {
    const prev = stats.byInterval[code] ?? { attempts: 0, correct: 0 };
    if (code === actual) {
      nextByInterval[code] = {
        attempts: prev.attempts + 1,
        correct: prev.correct + (isCorrect ? 1 : 0),
      };
    } else {
      nextByInterval[code] = { attempts: prev.attempts, correct: prev.correct };
    }
  }

  return {
    total: stats.total + 1,
    correct: stats.correct + (isCorrect ? 1 : 0),
    currentStreak: nextCurrentStreak,
    bestStreak: nextBestStreak,
    byInterval: nextByInterval,
  };
}

export function getAccuracyPct(correct: number, total: number): number {
  if (!Number.isFinite(correct) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const bounded = Math.max(0, Math.min(total, correct));
  const pct = Math.round((bounded / total) * 100);
  // Rounding must not show a perfect or an empty score when the session had both hits and misses.
  if (bounded > 0 && bounded < total) return Math.min(99, Math.max(1, pct));
  return pct;
}

export function computeMelodicGapSec(durationSec: number): number {
  const safe = Number.isFinite(durationSec) ? Math.max(MIN_NOTE_DURATION_SEC, durationSec) : DEFAULT_NOTE_DURATION_SEC;
  return Math.round(Math.min(0.18, Math.max(0.06, safe * 0.2)) * 1000) / 1000;
}

export function getWaveformGainScale(waveform: SynthWaveform): number {
  switch (waveform) {
    case 'sine':
      return 1.0;
    case 'triangle':
      return 0.85;
    case 'rhodes':
      return 0.72;
  }
}
