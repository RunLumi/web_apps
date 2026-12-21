export const DEMO_SAMPLE_RATE = 44100;
export const DEMO_DURATION_SEC = 4.0;
export const MAX_FILE_BYTES = 120 * 1024 * 1024;
export const DEFAULT_WAVEFORM_BUCKETS = 220;

export const MIN_SPEED = 0.5;
export const MAX_SPEED = 2.0;
export const MIN_TEMPO = 0.5;
export const MAX_TEMPO = 2.0;
export const MIN_SEMITONES = -12;
export const MAX_SEMITONES = 12;
export const MIN_GRAIN_MS = 25;
export const MAX_GRAIN_MS = 80;
export const DEFAULT_GRAIN_MS = 45;

export const PROCESSING_MODES = ['linked', 'independent'] as const;
export type ProcessingMode = (typeof PROCESSING_MODES)[number];
export type BitDepth = 16 | 24;

export const PRESET_IDS = [
  'halfTime',
  'nightcore',
  'podcastCrisp',
  'downWholeStep',
  'chipmunk',
  'deepVoice',
  'reset',
] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export type SpeedPitchConfig = {
  mode: ProcessingMode;
  speed: number;
  tempo: number;
  semitones: number;
  grainMs: number;
  bitDepth: BitDepth;
  ditherEnabled: boolean;
};

export type MusicalPreset = {
  id: PresetId;
  mode: ProcessingMode;
  speed: number;
  tempo: number;
  semitones: number;
  grainMs: number;
};

export const MUSICAL_PRESETS: readonly MusicalPreset[] = [
  { id: 'halfTime', mode: 'linked', speed: 0.5, tempo: 0.5, semitones: -12, grainMs: 60 },
  { id: 'nightcore', mode: 'independent', speed: 1.25, tempo: 1.25, semitones: 4, grainMs: 42 },
  { id: 'podcastCrisp', mode: 'independent', speed: 1.25, tempo: 1.25, semitones: 0, grainMs: 30 },
  { id: 'downWholeStep', mode: 'independent', speed: 1.0, tempo: 1.0, semitones: -2, grainMs: 50 },
  { id: 'chipmunk', mode: 'independent', speed: 1.0, tempo: 1.0, semitones: 7, grainMs: 34 },
  { id: 'deepVoice', mode: 'independent', speed: 1.0, tempo: 1.0, semitones: -5, grainMs: 36 },
  { id: 'reset', mode: 'linked', speed: 1.0, tempo: 1.0, semitones: 0, grainMs: DEFAULT_GRAIN_MS },
];

export type ValidationErrorCode =
  | 'invalid_mode'
  | 'invalid_speed'
  | 'invalid_tempo'
  | 'invalid_semitones'
  | 'invalid_grain_ms'
  | 'invalid_bit_depth';

export type ValidationResult =
  | { ok: true }
  | { ok: false; error: ValidationErrorCode };

export type WaveformBucket = {
  min: number;
  max: number;
};

export type DerivedShiftParams = {
  effectiveTempo: number;
  speedPercent: number;
  pitchRatio: number;
  semitones: number;
  cents: number;
  outputDurationSec: number;
  stretchFactor: number;
};

export type AudioMetrics = {
  durationSec: number;
  frameCount: number;
  peakLinear: number;
  peakDbfs: number;
  rmsLinear: number;
  rmsDbfs: number;
  clippedSamples: number;
};

export type ProcessedSpeedPitchAudio = {
  sampleRate: number;
  sourceFrameCount: number;
  outputFrameCount: number;
  derived: DerivedShiftParams;
  appliedSafetyGainDb: number;
  processedChannels: Float32Array[];
  beforeMetrics: AudioMetrics;
  afterMetrics: AudioMetrics;
  sourceWaveform: WaveformBucket[];
  processedWaveform: WaveformBucket[];
};

export type WavHeaderInfo = {
  audioFormat: number;
  numChannels: number;
  sampleRate: number;
  byteRate: number;
  blockAlign: number;
  bitsPerSample: number;
  dataBytes: number;
  totalBytes: number;
};

export type SemitoneReferencePoint = {
  semitone: number;
  ratio: number;
  cents: number;
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function dbToLinear(db: number): number {
  if (!Number.isFinite(db)) return 0;
  return Math.pow(10, db / 20);
}

export function linearToDb(linear: number): number {
  const absVal = Math.abs(linear);
  if (!Number.isFinite(absVal) || absVal <= 1e-12) return -120;
  return 20 * Math.log10(absVal);
}

export function semitoneToRatio(semitones: number): number {
  if (!Number.isFinite(semitones)) return 1;
  return Math.pow(2, semitones / 12);
}

export function ratioToSemitones(ratio: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return 0;
  return 12 * Math.log2(ratio);
}

export function semitoneToCents(semitones: number): number {
  if (!Number.isFinite(semitones)) return 0;
  return semitones * 100;
}

export function isProcessingMode(value: string): value is ProcessingMode {
  return (PROCESSING_MODES as readonly string[]).includes(value);
}

export function formatDurationSec(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe - mins * 60;
  const secStr = secs < 10 ? `0${secs.toFixed(2)}` : secs.toFixed(2);
  return `${mins}:${secStr}`;
}

export function createDefaultConfig(): SpeedPitchConfig {
  return {
    mode: 'linked',
    speed: 1.0,
    tempo: 1.0,
    semitones: 0,
    grainMs: DEFAULT_GRAIN_MS,
    bitDepth: 16,
    ditherEnabled: true,
  };
}

export function applyPreset(current: SpeedPitchConfig, presetId: PresetId): SpeedPitchConfig {
  const preset = MUSICAL_PRESETS.find((item) => item.id === presetId);
  if (!preset) return current;
  return {
    ...current,
    mode: preset.mode,
    speed: preset.speed,
    tempo: preset.tempo,
    semitones: preset.semitones,
    grainMs: preset.grainMs,
  };
}

export function buildSemitoneReferenceStrip(): SemitoneReferencePoint[] {
  const points: SemitoneReferencePoint[] = [];
  for (let st = MIN_SEMITONES; st <= MAX_SEMITONES; st++) {
    points.push({
      semitone: st,
      ratio: semitoneToRatio(st),
      cents: semitoneToCents(st),
    });
  }
  return points;
}

export function validateConfig(config: SpeedPitchConfig): ValidationResult {
  if (!isProcessingMode(config.mode)) {
    return { ok: false, error: 'invalid_mode' };
  }
  if (!Number.isFinite(config.speed) || config.speed < MIN_SPEED - 1e-6 || config.speed > MAX_SPEED + 1e-6) {
    return { ok: false, error: 'invalid_speed' };
  }
  if (!Number.isFinite(config.tempo) || config.tempo < MIN_TEMPO - 1e-6 || config.tempo > MAX_TEMPO + 1e-6) {
    return { ok: false, error: 'invalid_tempo' };
  }
  if (
    !Number.isFinite(config.semitones) ||
    config.semitones < MIN_SEMITONES - 1e-6 ||
    config.semitones > MAX_SEMITONES + 1e-6
  ) {
    return { ok: false, error: 'invalid_semitones' };
  }
  if (
    !Number.isFinite(config.grainMs) ||
    config.grainMs < MIN_GRAIN_MS - 1e-6 ||
    config.grainMs > MAX_GRAIN_MS + 1e-6
  ) {
    return { ok: false, error: 'invalid_grain_ms' };
  }
  if (config.bitDepth !== 16 && config.bitDepth !== 24) {
    return { ok: false, error: 'invalid_bit_depth' };
  }
  return { ok: true };
}

export function deriveShiftParams(
  config: SpeedPitchConfig,
  sourceDurationSec: number,
): DerivedShiftParams {
  const safeDur = Number.isFinite(sourceDurationSec) && sourceDurationSec > 0 ? sourceDurationSec : 0;
  if (config.mode === 'linked') {
    const speed = clamp(config.speed, MIN_SPEED, MAX_SPEED);
    const semis = ratioToSemitones(speed);
    return {
      effectiveTempo: speed,
      speedPercent: speed * 100,
      pitchRatio: speed,
      semitones: semis,
      cents: semitoneToCents(semis),
      outputDurationSec: safeDur / speed,
      stretchFactor: 1.0,
    };
  }

  const tempo = clamp(config.tempo, MIN_TEMPO, MAX_TEMPO);
  const semis = clamp(config.semitones, MIN_SEMITONES, MAX_SEMITONES);
  const pitchRatio = semitoneToRatio(semis);
  return {
    effectiveTempo: tempo,
    speedPercent: tempo * 100,
    pitchRatio,
    semitones: semis,
    cents: semitoneToCents(semis),
    outputDurationSec: safeDur / tempo,
    stretchFactor: pitchRatio / tempo,
  };
}

/**
 * Generates a deterministic 4-second stereo melodic chord & arpeggio demo track
 * (Cmaj7 -> Am7 -> Fmaj7 -> G6) peak-scaled to -3.0 dBFS so speed & pitch shifts
 * are immediately musical, transparent, and easy to audition.
 */
export function generateDemoArpeggioTrack(
  sampleRate = DEMO_SAMPLE_RATE,
  durationSec = DEMO_DURATION_SEC,
): { channels: Float32Array[]; sampleRate: number } {
  const sr = Math.max(8000, Math.floor(sampleRate));
  const frameCount = Math.max(1, Math.round(sr * durationSec));
  const left = new Float32Array(frameCount);
  const right = new Float32Array(frameCount);

  // Four 1-second bars: Cmaj7, Am7, Fmaj7, G6
  const chords: readonly (readonly number[])[] = [
    [261.63, 329.63, 392.0, 493.88],
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 329.63],
  ];
  const bassNotes: readonly number[] = [130.81, 110.0, 87.31, 98.0];
  const barLen = durationSec / chords.length;
  const noteLen = barLen / 4;

  let rawPeak = 0;

  for (let i = 0; i < frameCount; i++) {
    const t = i / sr;
    const barIdx = Math.min(chords.length - 1, Math.floor(t / barLen));
    const barTime = t - barIdx * barLen;
    const chord = chords[barIdx];
    const bassFreq = bassNotes[barIdx];

    // Smooth bar pad envelope
    const padAttack = Math.min(1, barTime / 0.04);
    const padRelease = Math.min(1, (barLen - barTime) / 0.08);
    const padEnv = padAttack * padRelease * 0.28;

    let padL = 0;
    let padR = 0;
    for (let v = 0; v < chord.length; v++) {
      const f = chord[v];
      const detune = (v - 1.5) * 0.35;
      padL += Math.sin(2 * Math.PI * (f - detune) * t) * 0.25;
      padR += Math.sin(2 * Math.PI * (f + detune) * t) * 0.25;
    }

    // Plucked arpeggio voice (4 notes per bar, 250 ms each)
    const noteIdx = Math.min(3, Math.floor(barTime / noteLen));
    const noteTime = barTime - noteIdx * noteLen;
    const arpFreq = chord[noteIdx] * 2;
    const arpEnv = Math.exp(-noteTime * 7.5) * Math.min(1, noteTime / 0.005);
    const arpTone =
      Math.sin(2 * Math.PI * arpFreq * t) * 0.72 +
      Math.sin(4 * Math.PI * arpFreq * t) * 0.22 +
      Math.sin(6 * Math.PI * arpFreq * t) * 0.06;
    const arpPan = 0.5 + (noteIdx % 2 === 0 ? -0.3 : 0.3);

    // Warm sub bass root
    const bassEnv = Math.min(1, barTime / 0.02) * Math.exp(-barTime * 1.4);
    const bass = (Math.sin(2 * Math.PI * bassFreq * t) * 0.8 + Math.sin(4 * Math.PI * bassFreq * t) * 0.2) * 0.34 * bassEnv;

    const sampleL = padL * padEnv + arpTone * arpEnv * 0.42 * (1 - arpPan * 0.45) + bass;
    const sampleR = padR * padEnv + arpTone * arpEnv * 0.42 * (0.55 + arpPan * 0.45) + bass;

    left[i] = sampleL;
    right[i] = sampleR;

    const absL = Math.abs(sampleL);
    const absR = Math.abs(sampleR);
    if (absL > rawPeak) rawPeak = absL;
    if (absR > rawPeak) rawPeak = absR;
  }

  // Gentle 8 ms fade at outer clip edges to prevent click during loops
  const edgeFrames = Math.min(Math.floor(frameCount / 8), Math.round(0.008 * sr));
  for (let i = 0; i < edgeFrames; i++) {
    const g = i / Math.max(1, edgeFrames);
    left[i] *= g;
    right[i] *= g;
    left[frameCount - 1 - i] *= g;
    right[frameCount - 1 - i] *= g;
  }

  const targetPeak = dbToLinear(-3.0);
  const scale = rawPeak > 0 ? targetPeak / rawPeak : 1;
  for (let i = 0; i < frameCount; i++) {
    left[i] *= scale;
    right[i] *= scale;
  }

  return { channels: [left, right], sampleRate: sr };
}

/**
 * 4-point Catmull-Rom cubic interpolation for artifact-clean varispeed resampling.
 */
function cubicSample(data: Float32Array, pos: number): number {
  const len = data.length;
  if (len === 0) return 0;
  const idx = Math.floor(pos);
  const t = pos - idx;

  const i0 = clamp(idx - 1, 0, len - 1);
  const i1 = clamp(idx, 0, len - 1);
  const i2 = clamp(idx + 1, 0, len - 1);
  const i3 = clamp(idx + 2, 0, len - 1);

  const y0 = data[i0];
  const y1 = data[i1];
  const y2 = data[i2];
  const y3 = data[i3];

  const a0 = -0.5 * y0 + 1.5 * y1 - 1.5 * y2 + 0.5 * y3;
  const a1 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
  const a2 = -0.5 * y0 + 0.5 * y2;
  const a3 = y1;

  return ((a0 * t + a1) * t + a2) * t + a3;
}

/**
 * Resamples multi-channel audio using Catmull-Rom cubic interpolation.
 * step > 1 speeds up & pitches up (shorter output); step < 1 slows down & pitches down.
 */
export function resampleCubic(
  channels: readonly Float32Array[],
  step: number,
  targetFrames?: number,
): Float32Array[] {
  const numChannels = channels.length;
  if (numChannels === 0) return [];
  const srcLen = channels[0].length;
  if (srcLen === 0) return channels.map(() => new Float32Array(0));

  const safeStep = Math.max(0.1, step);
  const outLen = targetFrames !== undefined
    ? Math.max(1, Math.floor(targetFrames))
    : Math.max(1, Math.round(srcLen / safeStep));

  if (Math.abs(safeStep - 1.0) < 1e-6 && outLen === srcLen) {
    return channels.map((ch) => new Float32Array(ch));
  }

  const out: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    const src = channels[c];
    const dst = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      dst[i] = cubicSample(src, i * safeStep);
    }
    out.push(dst);
  }
  return out;
}

/**
 * Pure-TS multi-channel WSOLA (Waveform Similarity Overlap-Add) time-stretcher
 * with periodic Hann window (strict COLA at 50% overlap) and phase-coherent stereo alignment.
 * Preserves pitch while changing duration by stretchFactor (outputLen = inputLen * stretchFactor).
 */
export function wsolaTimeStretch(
  channels: readonly Float32Array[],
  sampleRate: number,
  stretchFactor: number,
  grainMs = DEFAULT_GRAIN_MS,
  exactOutputFrames?: number,
): Float32Array[] {
  const numChannels = channels.length;
  if (numChannels === 0) return [];
  const srcLen = channels[0].length;
  if (srcLen === 0) return channels.map(() => new Float32Array(0));

  const targetLen = exactOutputFrames !== undefined
    ? Math.max(1, Math.floor(exactOutputFrames))
    : Math.max(1, Math.round(srcLen * stretchFactor));

  if (Math.abs(stretchFactor - 1.0) < 1e-4 && targetLen === srcLen) {
    return channels.map((ch) => new Float32Array(ch));
  }

  const safeGrainMs = clamp(grainMs, MIN_GRAIN_MS, MAX_GRAIN_MS);
  const rawWin = Math.round((safeGrainMs / 1000) * sampleRate);
  // Ensure even window size, and never larger than input buffer
  const maxUsableWin = Math.max(32, (Math.floor(srcLen / 2) * 2));
  const winSize = Math.min(maxUsableWin, Math.max(64, Math.floor(rawWin / 2) * 2));
  const hopOut = winSize >> 1; // 50% overlap (COLA with periodic Hann)

  if (srcLen <= winSize + 4) {
    return resampleCubic(channels, srcLen / targetLen, targetLen);
  }

  // Periodic Hann window satisfies w[n] + w[n + N/2] = 1.0
  const hann = new Float32Array(winSize);
  for (let n = 0; n < winSize; n++) {
    hann[n] = 0.5 * (1.0 - Math.cos((2.0 * Math.PI * n) / winSize));
  }

  // Mono reference mix for stereo-coherent cross-correlation
  const mono = new Float32Array(srcLen);
  const invCh = 1 / numChannels;
  for (let c = 0; c < numChannels; c++) {
    const src = channels[c];
    for (let i = 0; i < srcLen; i++) {
      mono[i] += src[i] * invCh;
    }
  }

  const out: Float32Array[] = channels.map(() => new Float32Array(targetLen));
  const normSum = new Float32Array(targetLen);

  const searchRadius = Math.min(hopOut >> 1, Math.round(0.012 * sampleRate));
  const corrStep = winSize >= 1024 ? 4 : 2;
  const maxStart = srcLen - winSize;
  const analysisHop = hopOut / Math.max(0.25, stretchFactor);

  // Seed first grain at index 0
  let prevAnalysisPos = 0;
  for (let c = 0; c < numChannels; c++) {
    const src = channels[c];
    const dst = out[c];
    const limit = Math.min(winSize, targetLen);
    for (let n = 0; n < limit; n++) {
      dst[n] += src[n] * hann[n];
    }
  }
  for (let n = 0; n < Math.min(winSize, targetLen); n++) {
    normSum[n] += hann[n];
  }

  let frameIdx = 1;
  while (true) {
    const outPos = frameIdx * hopOut;
    if (outPos >= targetLen) break;

    const nominalPos = Math.round(frameIdx * analysisHop);
    const refPos = clamp(prevAnalysisPos + hopOut, 0, Math.max(0, srcLen - hopOut));

    const searchMin = clamp(nominalPos - searchRadius, 0, maxStart);
    const searchMax = clamp(nominalPos + searchRadius, 0, maxStart);

    // Coarse-to-fine normalized cross-correlation against natural continuation
    let bestPos = clamp(nominalPos, 0, maxStart);
    let bestScore = -Infinity;

    for (let cand = searchMin; cand <= searchMax; cand += corrStep) {
      let num = 0;
      let denA = 0;
      let denB = 0;
      for (let k = 0; k < hopOut; k += corrStep) {
        const a = mono[refPos + k];
        const b = mono[cand + k];
        num += a * b;
        denA += a * a;
        denB += b * b;
      }
      const denom = Math.sqrt(denA * denB) + 1e-9;
      const score = num / denom;
      if (score > bestScore) {
        bestScore = score;
        bestPos = cand;
      }
    }

    // Fine refinement pass around coarse optimum
    const fineMin = clamp(bestPos - corrStep, searchMin, searchMax);
    const fineMax = clamp(bestPos + corrStep, searchMin, searchMax);
    for (let cand = fineMin; cand <= fineMax; cand++) {
      let num = 0;
      let denA = 0;
      let denB = 0;
      for (let k = 0; k < hopOut; k += 2) {
        const a = mono[refPos + k];
        const b = mono[cand + k];
        num += a * b;
        denA += a * a;
        denB += b * b;
      }
      const denom = Math.sqrt(denA * denB) + 1e-9;
      const score = num / denom;
      if (score > bestScore) {
        bestScore = score;
        bestPos = cand;
      }
    }

    const writeLen = Math.min(winSize, targetLen - outPos);
    for (let c = 0; c < numChannels; c++) {
      const src = channels[c];
      const dst = out[c];
      for (let n = 0; n < writeLen; n++) {
        dst[outPos + n] += src[bestPos + n] * hann[n];
      }
    }
    for (let n = 0; n < writeLen; n++) {
      normSum[outPos + n] += hann[n];
    }

    prevAnalysisPos = bestPos;
    frameIdx++;
  }

  // Normalize by overlap window sum so edges & steady-state hold exact unity gain
  for (let i = 0; i < targetLen; i++) {
    const w = normSum[i];
    if (w > 1e-3) {
      const invW = 1 / w;
      for (let c = 0; c < numChannels; c++) {
        out[c][i] *= invW;
      }
    }
  }

  return out;
}

export function computeAudioMetrics(
  channels: readonly Float32Array[],
  sampleRate: number,
): AudioMetrics {
  const numChannels = channels.length;
  const frameCount = numChannels > 0 ? channels[0].length : 0;
  const totalSamples = numChannels * frameCount;

  if (totalSamples === 0 || sampleRate <= 0) {
    return {
      durationSec: 0,
      frameCount: 0,
      peakLinear: 0,
      peakDbfs: -120,
      rmsLinear: 0,
      rmsDbfs: -120,
      clippedSamples: 0,
    };
  }

  let peakLinear = 0;
  let sumSq = 0;
  let clippedSamples = 0;

  for (let c = 0; c < numChannels; c++) {
    const data = channels[c];
    for (let i = 0; i < frameCount; i++) {
      const s = data[i];
      const absS = Math.abs(s);
      if (absS > peakLinear) peakLinear = absS;
      if (absS >= 1.0 - 1e-7) clippedSamples++;
      sumSq += s * s;
    }
  }

  const rmsLinear = Math.sqrt(sumSq / totalSamples);
  return {
    durationSec: frameCount / sampleRate,
    frameCount,
    peakLinear,
    peakDbfs: linearToDb(peakLinear),
    rmsLinear,
    rmsDbfs: linearToDb(rmsLinear),
    clippedSamples,
  };
}

export function downsampleWaveform(
  channels: readonly Float32Array[],
  buckets = DEFAULT_WAVEFORM_BUCKETS,
): WaveformBucket[] {
  const numChannels = channels.length;
  const frameCount = numChannels > 0 ? channels[0].length : 0;
  const count = Math.max(1, Math.floor(buckets));
  const out: WaveformBucket[] = [];

  if (frameCount === 0) {
    for (let b = 0; b < count; b++) out.push({ min: 0, max: 0 });
    return out;
  }

  for (let b = 0; b < count; b++) {
    const start = Math.floor((b * frameCount) / count);
    const end = Math.max(start + 1, Math.floor(((b + 1) * frameCount) / count));
    let minVal = 0;
    let maxVal = 0;
    for (let i = start; i < end && i < frameCount; i++) {
      let frameMin = 0;
      let frameMax = 0;
      for (let c = 0; c < numChannels; c++) {
        const s = channels[c][i];
        if (s < frameMin) frameMin = s;
        if (s > frameMax) frameMax = s;
      }
      if (frameMin < minVal) minVal = frameMin;
      if (frameMax > maxVal) maxVal = frameMax;
    }
    out.push({ min: minVal, max: maxVal });
  }

  return out;
}

export function processSpeedPitchAudio(
  channels: readonly Float32Array[],
  sampleRate: number,
  config: SpeedPitchConfig,
  buckets = DEFAULT_WAVEFORM_BUCKETS,
): ProcessedSpeedPitchAudio {
  if (channels.length === 0 || channels[0].length === 0) {
    throw new Error('Empty audio buffer');
  }
  const sr = Math.max(1, Math.round(sampleRate));
  const sourceFrameCount = channels[0].length;
  const sourceDurationSec = sourceFrameCount / sr;
  const derived = deriveShiftParams(config, sourceDurationSec);
  const targetFrames = Math.max(1, Math.round(sourceFrameCount / derived.effectiveTempo));

  let processedChannels: Float32Array[];

  if (config.mode === 'linked') {
    // Classic varispeed tape mode: single pure cubic resample (zero grain artifacts)
    processedChannels = resampleCubic(channels, derived.pitchRatio, targetFrames);
  } else {
    const isIdentityTempo = Math.abs(derived.effectiveTempo - 1.0) < 1e-5;
    const isIdentityPitch = Math.abs(derived.pitchRatio - 1.0) < 1e-5;

    if (isIdentityTempo && isIdentityPitch) {
      processedChannels = channels.map((ch) => new Float32Array(ch));
    } else if (Math.abs(derived.stretchFactor - 1.0) < 1e-4) {
      // Exact match between tempo & pitch ratio: bypass WSOLA for pure varispeed quality
      processedChannels = resampleCubic(channels, derived.pitchRatio, targetFrames);
    } else if (derived.pitchRatio > 1.0) {
      // Pitch up: resample first (shorter buffer = faster WSOLA), then time-stretch
      const pitched = resampleCubic(channels, derived.pitchRatio);
      processedChannels = wsolaTimeStretch(
        pitched,
        sr,
        derived.stretchFactor,
        config.grainMs,
        targetFrames,
      );
    } else {
      // Pitch down or pure tempo change: time-stretch first, then resample
      const stretched = wsolaTimeStretch(
        channels,
        sr,
        derived.stretchFactor,
        config.grainMs,
      );
      processedChannels = resampleCubic(stretched, derived.pitchRatio, targetFrames);
    }
  }

  // Safety headroom limiter: gently pull back peak only if interpolation overshoot exceeds 0.999
  let postPeak = 0;
  for (let c = 0; c < processedChannels.length; c++) {
    const arr = processedChannels[c];
    for (let i = 0; i < arr.length; i++) {
      const a = Math.abs(arr[i]);
      if (a > postPeak) postPeak = a;
    }
  }

  let appliedSafetyGainDb = 0;
  if (postPeak > 0.999) {
    const scale = 0.999 / postPeak;
    appliedSafetyGainDb = linearToDb(scale);
    for (let c = 0; c < processedChannels.length; c++) {
      const arr = processedChannels[c];
      for (let i = 0; i < arr.length; i++) {
        arr[i] *= scale;
      }
    }
  }

  const beforeMetrics = computeAudioMetrics(channels, sr);
  const afterMetrics = computeAudioMetrics(processedChannels, sr);
  const sourceWaveform = downsampleWaveform(channels, buckets);
  const processedWaveform = downsampleWaveform(processedChannels, buckets);

  return {
    sampleRate: sr,
    sourceFrameCount,
    outputFrameCount: processedChannels[0].length,
    derived,
    appliedSafetyGainDb,
    processedChannels,
    beforeMetrics,
    afterMetrics,
    sourceWaveform,
    processedWaveform,
  };
}

/**
 * Deterministic xorshift32 PRNG in [0, 1) for reproducible TPDF dithering.
 */
function createSeededRng(seed: number): () => number {
  let state = (seed | 0) || 0x12345678;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

/**
 * Encodes multi-channel Float32Array audio into a standard little-endian RIFF/WAVE PCM buffer.
 * Supports lossless 16-bit PCM (with optional TPDF dither) and 24-bit PCM.
 */
export function encodeWavPcm(
  channels: readonly Float32Array[],
  sampleRate: number,
  bitDepth: BitDepth = 16,
  dither16Bit = true,
): Uint8Array {
  const numChannels = channels.length;
  if (numChannels === 0) throw new Error('No audio channels to encode');
  const frameCount = channels[0].length;
  const bytesPerSample = bitDepth === 24 ? 3 : 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataBytes = frameCount * blockAlign;
  const totalBytes = 44 + dataBytes;

  const buffer = new ArrayBuffer(totalBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');

  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);

  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  const rng = createSeededRng(0x9e3779b9);
  let offset = 44;

  if (bitDepth === 16) {
    const scale = 32767;
    for (let i = 0; i < frameCount; i++) {
      for (let c = 0; c < numChannels; c++) {
        const s = clamp(channels[c][i], -1, 1);
        const scaled = s * scale;
        const dither = dither16Bit ? rng() - rng() : 0;
        const intVal = clamp(Math.round(scaled + dither), -32768, 32767);
        view.setInt16(offset, intVal, true);
        offset += 2;
      }
    }
  } else {
    const scale = 8388607;
    for (let i = 0; i < frameCount; i++) {
      for (let c = 0; c < numChannels; c++) {
        const s = clamp(channels[c][i], -1, 1);
        const intVal = clamp(Math.round(s * scale), -8388608, 8388607);
        view.setUint8(offset, intVal & 0xff);
        view.setUint8(offset + 1, (intVal >> 8) & 0xff);
        view.setUint8(offset + 2, (intVal >> 16) & 0xff);
        offset += 3;
      }
    }
  }

  return new Uint8Array(buffer);
}

/**
 * Parses and verifies a standard RIFF/WAVE PCM header.
 */
export function parseWavHeader(bytes: Uint8Array): WavHeaderInfo {
  if (bytes.byteLength < 44) {
    throw new Error('WAV buffer too short');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const readAscii = (offset: number, len: number) => {
    let s = '';
    for (let i = 0; i < len; i++) s += String.fromCharCode(view.getUint8(offset + i));
    return s;
  };

  if (readAscii(0, 4) !== 'RIFF' || readAscii(8, 4) !== 'WAVE') {
    throw new Error('Invalid RIFF/WAVE header');
  }
  if (readAscii(12, 4) !== 'fmt ' || readAscii(36, 4) !== 'data') {
    throw new Error('Missing fmt or data chunk');
  }

  const audioFormat = view.getUint16(20, true);
  const numChannels = view.getUint16(22, true);
  const sampleRate = view.getUint32(24, true);
  const byteRate = view.getUint32(28, true);
  const blockAlign = view.getUint16(32, true);
  const bitsPerSample = view.getUint16(34, true);
  const dataBytes = view.getUint32(40, true);
  const riffSize = view.getUint32(4, true);

  if (audioFormat !== 1) {
    throw new Error('Unsupported WAV format (expected PCM = 1)');
  }
  if (bitsPerSample !== 16 && bitsPerSample !== 24) {
    throw new Error('Unsupported PCM bit depth');
  }
  if (riffSize + 8 !== bytes.byteLength || dataBytes + 44 !== bytes.byteLength) {
    throw new Error('WAV chunk size mismatch');
  }

  return {
    audioFormat,
    numChannels,
    sampleRate,
    byteRate,
    blockAlign,
    bitsPerSample,
    dataBytes,
    totalBytes: bytes.byteLength,
  };
}
