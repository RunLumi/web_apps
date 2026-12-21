export type TimbreId = 'woodblock' | 'kick' | 'snare' | 'rimshot' | 'marimba' | 'hihat';
export type VoiceMode = 'regular' | 'euclidean';
export type PresetId =
  | '3-2'
  | '4-3'
  | '5-4'
  | '7-4'
  | '5-3-2'
  | 'tresillo-cinquillo';

export type VoiceConfig = {
  id: string;
  label: string;
  mode: VoiceMode;
  beats: number;
  euclideanSteps: number;
  rotation: number;
  timbre: TimbreId;
  noteMidi: number;
  volume: number;
  muted: boolean;
  solo: boolean;
  color: string;
};

export type PulseEvent = {
  voiceId: string;
  voiceIndex: number;
  stepIndex: number;
  subdivisions: number;
  normalizedPhase: number;
  timeSec: number;
  isAccent: boolean;
  timbre: TimbreId;
  noteMidi: number;
  volume: number;
  color: string;
};

export type CoincidencePoint = {
  step: number;
  normalizedPhase: number;
  voiceIds: string[];
  voiceIndices: number[];
  isDownbeat: boolean;
};

export type CycleAnalysis = {
  exactLcm: number;
  displaySteps: number;
  gridTruncated: boolean;
  cycleDurationSec: number;
  referenceBeats: number;
  ratioLabel: string;
  voicePatterns: Record<string, number[]>;
  voiceSubdivisions: Record<string, number>;
  voiceHitIndices: Record<string, number[]>;
  voiceEffectiveBpm: Record<string, number>;
  voiceSpacingMs: Record<string, number>;
  audibleVoiceIds: string[];
  events: PulseEvent[];
  coincidences: CoincidencePoint[];
  unisonCount: number;
  mnemonicKey: string | null;
};

export type PresetDefinition = {
  id: PresetId;
  label: string;
  ratioTag: string;
  bpm: number;
  swingPct: number;
  nameKey: string;
  descKey: string;
  voices: VoiceConfig[];
};

export type Point2D = {
  x: number;
  y: number;
};

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: 'invalid_bpm' | 'invalid_swing' | 'invalid_voice_count' | 'invalid_beats' | 'invalid_steps' | 'invalid_volume' | 'invalid_midi' };

export const MIN_BPM = 30;
export const MAX_BPM = 240;
export const DEFAULT_BPM = 112;
export const MIN_SWING_PCT = 0;
export const MAX_SWING_PCT = 66;
export const DEFAULT_SWING_PCT = 0;
export const MIN_VOICES = 2;
export const MAX_VOICES = 4;
export const MIN_BEATS = 2;
export const MAX_BEATS = 16;
export const MIN_EUCLIDEAN_HITS = 1;
export const MAX_EUCLIDEAN_STEPS = 16;
export const MIN_MIDI = 36;
export const MAX_MIDI = 88;
export const MIN_VOLUME_PCT = 0;
export const MAX_VOLUME_PCT = 100;
export const DEFAULT_MASTER_VOLUME_PCT = 70;
export const MAX_GRID_STEPS = 120;

export const TIMBRE_IDS: readonly TimbreId[] = [
  'woodblock',
  'kick',
  'snare',
  'rimshot',
  'marimba',
  'hihat',
] as const;

export const VOICE_PALETTE: readonly string[] = [
  '#0f766e',
  '#ea580c',
  '#4f46e5',
  '#be123c',
] as const;

export const DEFAULT_VOICE_NOTES: readonly number[] = [72, 60, 67, 79] as const;

const NOTE_NAMES: readonly string[] = [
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
] as const;

export const MNEMONIC_KEY_BY_RATIO: Readonly<Record<string, string>> = {
  '3:2': 'mnemonic32',
  '4:3': 'mnemonic43',
  '5:4': 'mnemonic54',
  '5:3': 'mnemonic53',
  '5:2': 'mnemonic52',
  '7:4': 'mnemonic74',
  '5:3:2': 'mnemonic532',
  'E(3,8):E(5,8)': 'mnemonicTresilloCinquillo',
};

export const NOTE_OPTIONS_MIDI: readonly number[] = [
  36, 40, 43, 45, 48, 50, 52, 55, 57, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 79, 81, 84,
] as const;

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampInt(value: number, min: number, max: number): number {
  return Math.round(clampNumber(value, min, max));
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0 ? 1 : x;
}

export function lcm(a: number, b: number): number {
  const x = Math.abs(Math.trunc(a));
  const y = Math.abs(Math.trunc(b));
  if (x === 0 || y === 0) return 0;
  return (x / gcd(x, y)) * y;
}

export function lcmAll(values: readonly number[]): number {
  if (values.length === 0) return 1;
  return values.reduce((acc, v) => lcm(acc, Math.max(1, Math.trunc(v))), 1);
}

/**
 * Generates a Euclidean rhythm pattern E(pulses, steps) using Bjorklund's algorithm.
 * Returns an array of length `steps` containing 1 for onsets and 0 for rests.
 * Examples:
 * - E(3, 8) -> [1, 0, 0, 1, 0, 0, 1, 0] (Cuban Tresillo)
 * - E(5, 8) -> [1, 0, 1, 1, 0, 1, 1, 0] (Cinquillo)
 */
export function generateEuclideanPattern(
  pulses: number,
  steps: number,
  rotation = 0,
): number[] {
  const n = Math.max(1, Math.trunc(steps));
  const k = clampInt(pulses, 0, n);
  if (k === 0) return Array.from({ length: n }, () => 0);
  if (k === n) return Array.from({ length: n }, () => 1);

  const pattern: number[][] = [];
  for (let i = 0; i < k; i++) pattern.push([1]);
  const remainder: number[][] = [];
  for (let i = 0; i < n - k; i++) remainder.push([0]);

  while (remainder.length > 1) {
    const pairCount = Math.min(pattern.length, remainder.length);
    for (let i = 0; i < pairCount; i++) {
      pattern[i] = pattern[i].concat(remainder.pop()!);
    }
    if (pattern.length > pairCount) {
      const leftover = pattern.splice(pairCount);
      for (const item of leftover) {
        remainder.push(item);
      }
    }
  }

  const flat = pattern.concat(remainder).flat();
  return rotatePattern(flat, rotation);
}

export function rotatePattern(pattern: readonly number[], rotation: number): number[] {
  const n = pattern.length;
  if (n === 0) return [];
  const shift = ((Math.trunc(rotation) % n) + n) % n;
  if (shift === 0) return [...pattern];
  // Positive rotation shifts pattern right by `shift` steps so onset moves forward in time.
  const out: number[] = Array.from({ length: n }, () => 0);
  for (let i = 0; i < n; i++) {
    out[(i + shift) % n] = pattern[i];
  }
  return out;
}

export function getVoiceSubdivisions(voice: VoiceConfig): number {
  if (voice.mode === 'euclidean') {
    return clampInt(voice.euclideanSteps, MIN_BEATS, MAX_EUCLIDEAN_STEPS);
  }
  return clampInt(voice.beats, MIN_BEATS, MAX_BEATS);
}

export function getVoicePattern(voice: VoiceConfig): number[] {
  const n = getVoiceSubdivisions(voice);
  if (voice.mode === 'euclidean') {
    const k = clampInt(voice.beats, MIN_EUCLIDEAN_HITS, n);
    return generateEuclideanPattern(k, n, voice.rotation);
  }
  const base = Array.from({ length: n }, () => 1);
  return rotatePattern(base, 0);
}

export function getPatternHitIndices(pattern: readonly number[]): number[] {
  const hits: number[] = [];
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] > 0) hits.push(i);
  }
  return hits;
}

export function computeReferenceBeats(voices: readonly VoiceConfig[]): number {
  if (voices.length === 0) return 4;
  const first = voices[0];
  if (first.mode === 'euclidean') {
    return Math.max(2, Math.round(getVoiceSubdivisions(first) / 2));
  }
  return clampInt(first.beats, MIN_BEATS, MAX_BEATS);
}

export function computeCycleDurationSec(bpm: number, referenceBeats: number): number {
  const safeBpm = clampNumber(bpm, MIN_BPM, MAX_BPM);
  const safeRef = Math.max(1, referenceBeats);
  return (60 / safeBpm) * safeRef;
}

/**
 * Applies musical swing to a step index within a grid of `subdivisions` steps.
 * 0% = straight (1:1), 50% = triplet swing (2:1), 66% = hard shuffle (~2.6:1).
 * Only odd steps inside even-length subdivisions are delayed so downbeats and
 * bar boundaries stay locked cleanly without reordering pulses.
 */
export function applySwingToPhase(
  stepIndex: number,
  subdivisions: number,
  swingPct: number,
): number {
  const safeN = Math.max(1, subdivisions);
  const safeSwing = clampNumber(swingPct, MIN_SWING_PCT, MAX_SWING_PCT) / 100;
  const basePhase = stepIndex / safeN;
  if (safeSwing <= 0 || safeN < 2 || safeN % 2 !== 0) {
    return basePhase;
  }
  if (stepIndex % 2 === 1) {
    const offsetInStep = safeSwing * (2 / 3);
    return (stepIndex + offsetInStep) / safeN;
  }
  return basePhase;
}

export function getAudibleVoiceIds(voices: readonly VoiceConfig[]): string[] {
  const hasSolo = voices.some((v) => v.solo);
  return voices
    .filter((v) => (hasSolo ? v.solo : !v.muted))
    .map((v) => v.id);
}

export function formatVoiceToken(voice: VoiceConfig): string {
  const n = getVoiceSubdivisions(voice);
  if (voice.mode === 'euclidean') {
    const k = clampInt(voice.beats, MIN_EUCLIDEAN_HITS, n);
    return voice.rotation !== 0
      ? `E(${k},${n})@${((Math.trunc(voice.rotation) % n) + n) % n}`
      : `E(${k},${n})`;
  }
  return String(n);
}

export function formatRatioLabel(voices: readonly VoiceConfig[]): string {
  return voices.map(formatVoiceToken).join(':');
}

export function resolveMnemonicKey(voices: readonly VoiceConfig[]): string | null {
  if (voices.length === 0) return null;
  const raw = formatRatioLabel(voices);
  if (MNEMONIC_KEY_BY_RATIO[raw]) return MNEMONIC_KEY_BY_RATIO[raw];

  const hasEuclidean = voices.some((v) => v.mode === 'euclidean');
  if (hasEuclidean) {
    const sortedEuc = [...voices].map((v) => {
      const n = getVoiceSubdivisions(v);
      const k = clampInt(v.beats, MIN_EUCLIDEAN_HITS, n);
      return `E(${k},${n})`;
    }).sort().join(':');
    if (MNEMONIC_KEY_BY_RATIO[sortedEuc]) return MNEMONIC_KEY_BY_RATIO[sortedEuc];
    return null;
  }

  const descSorted = [...voices]
    .map((v) => getVoiceSubdivisions(v))
    .sort((a, b) => b - a)
    .join(':');
  return MNEMONIC_KEY_BY_RATIO[descSorted] ?? null;
}

export function analyzePolyrhythm(
  voices: readonly VoiceConfig[],
  bpm: number,
  swingPct: number,
): CycleAnalysis {
  const safeBpm = clampNumber(bpm, MIN_BPM, MAX_BPM);
  const safeSwing = clampNumber(swingPct, MIN_SWING_PCT, MAX_SWING_PCT);
  const subdivisionsList = voices.map(getVoiceSubdivisions);
  const exactLcm = lcmAll(subdivisionsList);
  const gridTruncated = exactLcm > MAX_GRID_STEPS;
  const displaySteps = gridTruncated ? MAX_GRID_STEPS : exactLcm;

  const referenceBeats = computeReferenceBeats(voices);
  const cycleDurationSec = computeCycleDurationSec(safeBpm, referenceBeats);
  const audibleSet = new Set(getAudibleVoiceIds(voices));

  const voicePatterns: Record<string, number[]> = {};
  const voiceSubdivisions: Record<string, number> = {};
  const voiceHitIndices: Record<string, number[]> = {};
  const voiceEffectiveBpm: Record<string, number> = {};
  const voiceSpacingMs: Record<string, number> = {};
  const events: PulseEvent[] = [];

  voices.forEach((voice, voiceIndex) => {
    const n = subdivisionsList[voiceIndex];
    const pattern = getVoicePattern(voice);
    const hits = getPatternHitIndices(pattern);
    voicePatterns[voice.id] = pattern;
    voiceSubdivisions[voice.id] = n;
    voiceHitIndices[voice.id] = hits;
    voiceEffectiveBpm[voice.id] = (n * 60) / cycleDurationSec;
    voiceSpacingMs[voice.id] = (cycleDurationSec / n) * 1000;

    for (const stepIndex of hits) {
      const normalizedPhase = applySwingToPhase(stepIndex, n, safeSwing);
      events.push({
        voiceId: voice.id,
        voiceIndex,
        stepIndex,
        subdivisions: n,
        normalizedPhase,
        timeSec: normalizedPhase * cycleDurationSec,
        isAccent: stepIndex === 0,
        timbre: voice.timbre,
        noteMidi: clampInt(voice.noteMidi, MIN_MIDI, MAX_MIDI),
        volume: clampNumber(voice.volume, MIN_VOLUME_PCT, MAX_VOLUME_PCT) / 100,
        color: voice.color,
      });
    }
  });

  events.sort((a, b) => a.normalizedPhase - b.normalizedPhase || a.voiceIndex - b.voiceIndex);

  const coincidences: CoincidencePoint[] = [];
  if (!gridTruncated && exactLcm > 0) {
    for (let step = 0; step < exactLcm; step++) {
      const matchingIds: string[] = [];
      const matchingIndices: number[] = [];
      voices.forEach((voice, voiceIndex) => {
        if (!audibleSet.has(voice.id)) return;
        const n = subdivisionsList[voiceIndex];
        const stride = exactLcm / n;
        if (step % stride === 0) {
          const localIndex = Math.floor(step / stride);
          if (voicePatterns[voice.id][localIndex] > 0) {
            matchingIds.push(voice.id);
            matchingIndices.push(voiceIndex);
          }
        }
      });
      if (matchingIds.length >= 2) {
        coincidences.push({
          step,
          normalizedPhase: step / exactLcm,
          voiceIds: matchingIds,
          voiceIndices: matchingIndices,
          isDownbeat: step === 0,
        });
      }
    }
  } else {
    // Even if LCM exceeds grid display limit, detect Beat 1 downbeat cleanly.
    const downbeatIds: string[] = [];
    const downbeatIndices: number[] = [];
    voices.forEach((voice, voiceIndex) => {
      if (!audibleSet.has(voice.id)) return;
      if (voicePatterns[voice.id][0] > 0) {
        downbeatIds.push(voice.id);
        downbeatIndices.push(voiceIndex);
      }
    });
    if (downbeatIds.length >= 2) {
      coincidences.push({
        step: 0,
        normalizedPhase: 0,
        voiceIds: downbeatIds,
        voiceIndices: downbeatIndices,
        isDownbeat: true,
      });
    }
  }

  return {
    exactLcm,
    displaySteps,
    gridTruncated,
    cycleDurationSec,
    referenceBeats,
    ratioLabel: formatRatioLabel(voices),
    voicePatterns,
    voiceSubdivisions,
    voiceHitIndices,
    voiceEffectiveBpm,
    voiceSpacingMs,
    audibleVoiceIds: [...audibleSet],
    events,
    coincidences,
    unisonCount: coincidences.length,
    mnemonicKey: resolveMnemonicKey(voices),
  };
}

export function validateConfig(
  voices: readonly VoiceConfig[],
  bpm: number,
  swingPct: number,
): ValidationResult<true> {
  if (!Number.isFinite(bpm) || bpm < MIN_BPM || bpm > MAX_BPM) {
    return { ok: false, code: 'invalid_bpm' };
  }
  if (!Number.isFinite(swingPct) || swingPct < MIN_SWING_PCT || swingPct > MAX_SWING_PCT) {
    return { ok: false, code: 'invalid_swing' };
  }
  if (voices.length < MIN_VOICES || voices.length > MAX_VOICES) {
    return { ok: false, code: 'invalid_voice_count' };
  }
  for (const voice of voices) {
    if (voice.mode === 'euclidean') {
      if (
        !Number.isFinite(voice.euclideanSteps) ||
        voice.euclideanSteps < MIN_BEATS ||
        voice.euclideanSteps > MAX_EUCLIDEAN_STEPS
      ) {
        return { ok: false, code: 'invalid_steps' };
      }
      if (
        !Number.isFinite(voice.beats) ||
        voice.beats < MIN_EUCLIDEAN_HITS ||
        voice.beats > voice.euclideanSteps
      ) {
        return { ok: false, code: 'invalid_beats' };
      }
    } else {
      if (!Number.isFinite(voice.beats) || voice.beats < MIN_BEATS || voice.beats > MAX_BEATS) {
        return { ok: false, code: 'invalid_beats' };
      }
    }
    if (!Number.isFinite(voice.volume) || voice.volume < MIN_VOLUME_PCT || voice.volume > MAX_VOLUME_PCT) {
      return { ok: false, code: 'invalid_volume' };
    }
    if (!Number.isFinite(voice.noteMidi) || voice.noteMidi < MIN_MIDI || voice.noteMidi > MAX_MIDI) {
      return { ok: false, code: 'invalid_midi' };
    }
  }
  return { ok: true, value: true };
}

export function midiToFreq(midi: number): number {
  const safe = clampNumber(midi, 0, 127);
  return 440 * Math.pow(2, (safe - 69) / 12);
}

export function midiToNoteName(midi: number): string {
  const safe = clampInt(midi, 0, 127);
  const name = NOTE_NAMES[safe % 12];
  const octave = Math.floor(safe / 12) - 1;
  return `${name}${octave}`;
}

export function computeTapTempoBpm(timestampsMs: readonly number[]): number | null {
  if (timestampsMs.length < 2) return null;
  const intervals: number[] = [];
  for (let i = 1; i < timestampsMs.length; i++) {
    const dt = timestampsMs[i] - timestampsMs[i - 1];
    if (dt >= 200 && dt <= 2500) {
      intervals.push(dt);
    }
  }
  if (intervals.length === 0) return null;
  const avgMs = intervals.reduce((sum, v) => sum + v, 0) / intervals.length;
  return clampInt(60000 / avgMs, MIN_BPM, MAX_BPM);
}

export function circlePoint(
  cx: number,
  cy: number,
  radius: number,
  phase: number,
  startAngleRad = -Math.PI / 2,
): Point2D {
  const angle = startAngleRad + phase * Math.PI * 2;
  return {
    x: cx + Math.cos(angle) * radius,
    y: cy + Math.sin(angle) * radius,
  };
}

export function polygonVertices(
  cx: number,
  cy: number,
  radius: number,
  count: number,
  startAngleRad = -Math.PI / 2,
): Point2D[] {
  const n = Math.max(1, Math.trunc(count));
  return Array.from({ length: n }, (_, i) => circlePoint(cx, cy, radius, i / n, startAngleRad));
}

export function pointsToPolygonAttr(points: readonly Point2D[]): string {
  return points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
}

export function ringRadii(outerRadius: number, innerRadius: number, voiceCount: number): number[] {
  const count = Math.max(1, Math.trunc(voiceCount));
  if (count === 1) return [outerRadius];
  const step = (outerRadius - innerRadius) / (count - 1);
  return Array.from({ length: count }, (_, i) => outerRadius - i * step);
}

export function createVoice(index: number, overrides?: Partial<VoiceConfig>): VoiceConfig {
  const slot = Math.abs(Math.trunc(index));
  return {
    id: overrides?.id ?? `v-${slot + 1}-${Date.now().toString(36).slice(-3)}`,
    label: overrides?.label ?? `V${slot + 1}`,
    mode: overrides?.mode ?? 'regular',
    beats: overrides?.beats ?? (slot === 0 ? 3 : slot === 1 ? 2 : slot === 2 ? 5 : 4),
    euclideanSteps: overrides?.euclideanSteps ?? 8,
    rotation: overrides?.rotation ?? 0,
    timbre: overrides?.timbre ?? (['woodblock', 'kick', 'marimba', 'hihat'][slot % 4] as TimbreId),
    noteMidi: overrides?.noteMidi ?? DEFAULT_VOICE_NOTES[slot % DEFAULT_VOICE_NOTES.length],
    volume: overrides?.volume ?? 85,
    muted: overrides?.muted ?? false,
    solo: overrides?.solo ?? false,
    color: overrides?.color ?? VOICE_PALETTE[slot % VOICE_PALETTE.length],
  };
}

export const PRESETS: readonly PresetDefinition[] = [
  {
    id: '3-2',
    label: '3:2',
    ratioTag: '3:2',
    bpm: 112,
    swingPct: 0,
    nameKey: 'preset32Name',
    descKey: 'preset32Desc',
    voices: [
      {
        id: 'p32-a',
        label: 'V1',
        mode: 'regular',
        beats: 3,
        euclideanSteps: 8,
        rotation: 0,
        timbre: 'woodblock',
        noteMidi: 74,
        volume: 88,
        muted: false,
        solo: false,
        color: VOICE_PALETTE[0],
      },
      {
        id: 'p32-b',
        label: 'V2',
        mode: 'regular',
        beats: 2,
        euclideanSteps: 8,
        rotation: 0,
        timbre: 'kick',
        noteMidi: 48,
        volume: 90,
        muted: false,
        solo: false,
        color: VOICE_PALETTE[1],
      },
    ],
  },
  {
    id: '4-3',
    label: '4:3',
    ratioTag: '4:3',
    bpm: 120,
    swingPct: 0,
    nameKey: 'preset43Name',
    descKey: 'preset43Desc',
    voices: [
      {
        id: 'p43-a',
        label: 'V1',
        mode: 'regular',
        beats: 4,
        euclideanSteps: 8,
        rotation: 0,
        timbre: 'woodblock',
        noteMidi: 76,
        volume: 85,
        muted: false,
        solo: false,
        color: VOICE_PALETTE[0],
      },
      {
        id: 'p43-b',
        label: 'V2',
        mode: 'regular',
        beats: 3,
        euclideanSteps: 8,
        rotation: 0,
        timbre: 'marimba',
        noteMidi: 60,
        volume: 88,
        muted: false,
        solo: false,
        color: VOICE_PALETTE[1],
      },
    ],
  },
  {
    id: '5-4',
    label: '5:4',
    ratioTag: '5:4',
    bpm: 108,
    swingPct: 0,
    nameKey: 'preset54Name',
    descKey: 'preset54Desc',
    voices: [
      {
        id: 'p54-a',
        label: 'V1',
        mode: 'regular',
        beats: 5,
        euclideanSteps: 8,
        rotation: 0,
        timbre: 'marimba',
        noteMidi: 72,
        volume: 84,
        muted: false,
        solo: false,
        color: VOICE_PALETTE[0],
      },
      {
        id: 'p54-b',
        label: 'V2',
        mode: 'regular',
        beats: 4,
        euclideanSteps: 8,
        rotation: 0,
        timbre: 'kick',
        noteMidi: 45,
        volume: 92,
        muted: false,
        solo: false,
        color: VOICE_PALETTE[1],
      },
    ],
  },
  {
    id: '7-4',
    label: '7:4',
    ratioTag: '7:4',
    bpm: 96,
    swingPct: 0,
    nameKey: 'preset74Name',
    descKey: 'preset74Desc',
    voices: [
      {
        id: 'p74-a',
        label: 'V1',
        mode: 'regular',
        beats: 7,
        euclideanSteps: 8,
        rotation: 0,
        timbre: 'rimshot',
        noteMidi: 79,
        volume: 82,
        muted: false,
        solo: false,
        color: VOICE_PALETTE[0],
      },
      {
        id: 'p74-b',
        label: 'V2',
        mode: 'regular',
        beats: 4,
        euclideanSteps: 8,
        rotation: 0,
        timbre: 'kick',
        noteMidi: 43,
        volume: 92,
        muted: false,
        solo: false,
        color: VOICE_PALETTE[1],
      },
    ],
  },
  {
    id: '5-3-2',
    label: '5:3:2',
    ratioTag: '5:3:2',
    bpm: 100,
    swingPct: 0,
    nameKey: 'preset532Name',
    descKey: 'preset532Desc',
    voices: [
      {
        id: 'p532-a',
        label: 'V1',
        mode: 'regular',
        beats: 5,
        euclideanSteps: 8,
        rotation: 0,
        timbre: 'woodblock',
        noteMidi: 79,
        volume: 80,
        muted: false,
        solo: false,
        color: VOICE_PALETTE[0],
      },
      {
        id: 'p532-b',
        label: 'V2',
        mode: 'regular',
        beats: 3,
        euclideanSteps: 8,
        rotation: 0,
        timbre: 'marimba',
        noteMidi: 64,
        volume: 85,
        muted: false,
        solo: false,
        color: VOICE_PALETTE[1],
      },
      {
        id: 'p532-c',
        label: 'V3',
        mode: 'regular',
        beats: 2,
        euclideanSteps: 8,
        rotation: 0,
        timbre: 'kick',
        noteMidi: 48,
        volume: 92,
        muted: false,
        solo: false,
        color: VOICE_PALETTE[2],
      },
    ],
  },
  {
    id: 'tresillo-cinquillo',
    label: 'E(3,8) + E(5,8)',
    ratioTag: 'E(3,8):E(5,8)',
    bpm: 118,
    swingPct: 0,
    nameKey: 'presetEucName',
    descKey: 'presetEucDesc',
    voices: [
      {
        id: 'peuc-a',
        label: 'V1',
        mode: 'euclidean',
        beats: 3,
        euclideanSteps: 8,
        rotation: 0,
        timbre: 'woodblock',
        noteMidi: 72,
        volume: 88,
        muted: false,
        solo: false,
        color: VOICE_PALETTE[0],
      },
      {
        id: 'peuc-b',
        label: 'V2',
        mode: 'euclidean',
        beats: 5,
        euclideanSteps: 8,
        rotation: 0,
        timbre: 'rimshot',
        noteMidi: 62,
        volume: 82,
        muted: false,
        solo: false,
        color: VOICE_PALETTE[1],
      },
    ],
  },
] as const;

export function clonePresetVoices(preset: PresetDefinition): VoiceConfig[] {
  return preset.voices.map((v) => ({ ...v }));
}

export function buildPresetExportJson(
  voices: readonly VoiceConfig[],
  bpm: number,
  swingPct: number,
  countIn: boolean,
  analysis: CycleAnalysis,
): string {
  const payload = {
    format: 'runlumi-polyrhythm-v1',
    ratio: analysis.ratioLabel,
    bpm: Math.round(bpm),
    swingPct: Math.round(swingPct),
    countIn,
    exactLcmSteps: analysis.exactLcm,
    cycleDurationMs: Number((analysis.cycleDurationSec * 1000).toFixed(1)),
    coincidentSteps: analysis.coincidences.map((c) => c.step + 1),
    voices: voices.map((v) => ({
      id: v.id,
      label: v.label,
      mode: v.mode,
      beats: v.beats,
      euclideanSteps: v.euclideanSteps,
      rotation: v.rotation,
      pattern: analysis.voicePatterns[v.id] ?? [],
      timbre: v.timbre,
      note: midiToNoteName(v.noteMidi),
      noteMidi: v.noteMidi,
      volumePct: v.volume,
      muted: v.muted,
      solo: v.solo,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function buildGrooveSummaryText(
  prefix: string,
  voices: readonly VoiceConfig[],
  bpm: number,
  swingPct: number,
  analysis: CycleAnalysis,
): string {
  const voiceLine = voices
    .map((v) => {
      const pat = (analysis.voicePatterns[v.id] ?? []).map((x) => (x ? 'x' : '.')).join('');
      return `${v.label} ${formatVoiceToken(v)} [${v.timbre} ${midiToNoteName(v.noteMidi)}] ${pat}`;
    })
    .join(' | ');
  return `${prefix} ${analysis.ratioLabel} · ${Math.round(bpm)} BPM · Swing ${Math.round(swingPct)}% · LCM ${analysis.exactLcm} · ${(analysis.cycleDurationSec * 1000).toFixed(0)} ms · ${voiceLine}`;
}
