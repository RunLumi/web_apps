export const DEMO_SAMPLE_RATE = 44100;
export const DEMO_DURATION_SEC = 5.0;
export const DEFAULT_WAVEFORM_BUCKETS = 220;
export const MIN_TRIM_DURATION_SEC = 0.1;
export const MIN_SILENCE_THRESHOLD_DB = -50;
export const MAX_SILENCE_THRESHOLD_DB = -20;
export const DEFAULT_SILENCE_THRESHOLD_DB = -34;
export const SILENCE_PADDING_MS = 60;
export const SILENCE_WINDOW_MS = 20;
export const MAX_FADE_MS = 500;
export const DEFAULT_FADE_IN_MS = 20;
export const DEFAULT_FADE_OUT_MS = 35;
export const HPF_CUTOFF_HZ = 80;
export const NORMALIZE_TARGET_DB = -1.0;
export const MAX_TAKES = 20;
export const MAX_TAKE_NAME_LENGTH = 60;
export const MAX_RECORDING_SECONDS = 300;
export const VU_FLOOR_DB = -60;

export const CHANNEL_MODES = ['mono', 'stereo'] as const;
export type ChannelMode = (typeof CHANNEL_MODES)[number];
export type RecordingState = 'idle' | 'recording' | 'paused';

export type WaveformBucket = {
  min: number;
  max: number;
};

export type MemoCleanupConfig = {
  trimStartSec: number;
  trimEndSec: number;
  silenceThresholdDb: number;
  fadeInMs: number;
  fadeOutMs: number;
  highPassEnabled: boolean;
  normalizeEnabled: boolean;
  channelMode: ChannelMode;
};

export type ValidationErrorCode =
  | 'invalid_range'
  | 'selection_too_short'
  | 'invalid_threshold'
  | 'invalid_fade_in'
  | 'invalid_fade_out'
  | 'invalid_channel_mode';

export type ValidationResult =
  | { ok: true }
  | { ok: false; error: ValidationErrorCode };

export type AudioMetrics = {
  durationSec: number;
  frameCount: number;
  peakLinear: number;
  peakDbfs: number;
  rmsLinear: number;
  rmsDbfs: number;
  clippedSamples: number;
};

export type AutoTrimResult = {
  trimStartSec: number;
  trimEndSec: number;
  startFrame: number;
  endFrame: number;
  foundSpeech: boolean;
  trimmedLeadingSec: number;
  trimmedTrailingSec: number;
};

export type VuMeterReading = {
  rmsLinear: number;
  rmsDbfs: number;
  peakLinear: number;
  peakDbfs: number;
  levelFraction: number;
  peakFraction: number;
  clipping: boolean;
};

export type ProcessedMemo = {
  sampleRate: number;
  channelMode: ChannelMode;
  sourceFrameCount: number;
  sourceDurationSec: number;
  startFrame: number;
  endFrame: number;
  fadeInFrames: number;
  fadeOutFrames: number;
  appliedGainDb: number;
  removedDurationSec: number;
  outputChannels: Float32Array[];
  beforeMetrics: AudioMetrics;
  afterMetrics: AudioMetrics;
  sourceWaveform: WaveformBucket[];
  outputWaveform: WaveformBucket[];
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

export function isChannelMode(value: string): value is ChannelMode {
  return value === 'mono' || value === 'stereo';
}

export function formatTimestampMs(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const totalMs = Math.round(safe * 1000);
  const mins = Math.floor(totalMs / 60000);
  const remMs = totalMs - mins * 60000;
  const secs = Math.floor(remMs / 1000);
  const ms = remMs - secs * 1000;
  const minStr = mins < 10 ? `0${mins}` : String(mins);
  const secStr = secs < 10 ? `0${secs}` : String(secs);
  const msStr = ms < 10 ? `00${ms}` : ms < 100 ? `0${ms}` : String(ms);
  return `${minStr}:${secStr}.${msStr}`;
}

export function formatTimer(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const totalTenths = Math.floor(safe * 10);
  const mins = Math.floor(totalTenths / 600);
  const secs = Math.floor((totalTenths % 600) / 10);
  const tenths = totalTenths % 10;
  const minStr = mins < 10 ? `0${mins}` : String(mins);
  const secStr = secs < 10 ? `0${secs}` : String(secs);
  return `${minStr}:${secStr}.${tenths}`;
}

export function createDefaultCleanupConfig(
  durationSec = DEMO_DURATION_SEC,
): MemoCleanupConfig {
  const dur =
    Number.isFinite(durationSec) && durationSec > 0 ? durationSec : DEMO_DURATION_SEC;
  return {
    trimStartSec: 0,
    trimEndSec: dur,
    silenceThresholdDb: DEFAULT_SILENCE_THRESHOLD_DB,
    fadeInMs: DEFAULT_FADE_IN_MS,
    fadeOutMs: DEFAULT_FADE_OUT_MS,
    highPassEnabled: false,
    normalizeEnabled: false,
    channelMode: 'mono',
  };
}

export function validateMemoConfig(
  config: MemoCleanupConfig,
  sourceDurationSec: number,
): ValidationResult {
  if (!isChannelMode(config.channelMode)) {
    return { ok: false, error: 'invalid_channel_mode' };
  }

  if (!Number.isFinite(sourceDurationSec) || sourceDurationSec <= 0) {
    return { ok: false, error: 'invalid_range' };
  }

  if (
    !Number.isFinite(config.trimStartSec) ||
    !Number.isFinite(config.trimEndSec) ||
    config.trimStartSec < -1e-6 ||
    config.trimEndSec > sourceDurationSec + 1e-3 ||
    config.trimEndSec <= config.trimStartSec
  ) {
    return { ok: false, error: 'invalid_range' };
  }

  const selectionDur = config.trimEndSec - config.trimStartSec;
  if (selectionDur < Math.min(MIN_TRIM_DURATION_SEC, sourceDurationSec) - 1e-6) {
    return { ok: false, error: 'selection_too_short' };
  }

  if (
    !Number.isFinite(config.silenceThresholdDb) ||
    config.silenceThresholdDb < MIN_SILENCE_THRESHOLD_DB - 1e-6 ||
    config.silenceThresholdDb > MAX_SILENCE_THRESHOLD_DB + 1e-6
  ) {
    return { ok: false, error: 'invalid_threshold' };
  }

  if (
    !Number.isFinite(config.fadeInMs) ||
    config.fadeInMs < -1e-6 ||
    config.fadeInMs > MAX_FADE_MS + 1e-6
  ) {
    return { ok: false, error: 'invalid_fade_in' };
  }

  if (
    !Number.isFinite(config.fadeOutMs) ||
    config.fadeOutMs < -1e-6 ||
    config.fadeOutMs > MAX_FADE_MS + 1e-6
  ) {
    return { ok: false, error: 'invalid_fade_out' };
  }

  return { ok: true };
}

/**
 * Concatenates recorded Float32Array PCM chunks into one contiguous buffer.
 */
export function concatenateChunks(chunks: readonly Float32Array[]): Float32Array {
  let totalLength = 0;
  for (let i = 0; i < chunks.length; i++) {
    totalLength += chunks[i].length;
  }
  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    if (chunk.length > 0) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
  }
  return merged;
}

/**
 * Computes RMS & Peak dBFS levels plus normalized [0..1] meter positions.
 */
export function computeVuMeter(
  samples: Float32Array,
  floorDb = VU_FLOOR_DB,
): VuMeterReading {
  if (samples.length === 0) {
    return {
      rmsLinear: 0,
      rmsDbfs: -120,
      peakLinear: 0,
      peakDbfs: -120,
      levelFraction: 0,
      peakFraction: 0,
      clipping: false,
    };
  }

  let sumSq = 0;
  let peakLinear = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const absS = Math.abs(s);
    if (absS > peakLinear) peakLinear = absS;
    sumSq += s * s;
  }

  const rmsLinear = Math.sqrt(sumSq / samples.length);
  const rmsDbfs = linearToDb(rmsLinear);
  const peakDbfs = linearToDb(peakLinear);
  const span = Math.max(1, -floorDb);
  const levelFraction = clamp((rmsDbfs - floorDb) / span, 0, 1);
  const peakFraction = clamp((peakDbfs - floorDb) / span, 0, 1);

  return {
    rmsLinear,
    rmsDbfs,
    peakLinear,
    peakDbfs,
    levelFraction,
    peakFraction,
    clipping: peakLinear >= 0.995,
  };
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
  const peakDbfs = linearToDb(peakLinear);
  const rmsDbfs = linearToDb(rmsLinear);

  return {
    durationSec: frameCount / sampleRate,
    frameCount,
    peakLinear,
    peakDbfs,
    rmsLinear,
    rmsDbfs,
    clippedSamples,
  };
}

/**
 * Generates a deterministic 5.0-second realistic voice-cadence mono demo memo
 * featuring quiet room-tone lead-in, two speech-like modulated formant phrases
 * separated by a natural breath pause, low-frequency rumble below 80 Hz so the
 * HPF makes a measurable cleanup difference, and a quiet room-tone tail.
 */
export function generateDemoVoiceMemo(
  sampleRate = DEMO_SAMPLE_RATE,
  durationSec = DEMO_DURATION_SEC,
): Float32Array {
  const sr = Math.max(8000, Math.floor(sampleRate));
  const frameCount = Math.max(1, Math.round(sr * durationSec));
  const out = new Float32Array(frameCount);

  // Deterministic syllable envelope segments: [startSec, endSec, peakScale, basePitchHz]
  const syllables: readonly [number, number, number, number][] = [
    [0.68, 1.02, 0.82, 152],
    [1.08, 1.48, 0.96, 174],
    [1.54, 1.94, 0.72, 146],
    // breath pause: 1.94 - 2.38 s
    [2.38, 2.74, 0.86, 162],
    [2.80, 3.22, 1.0, 188],
    [3.28, 3.64, 0.84, 168],
    [3.70, 4.10, 0.68, 138],
  ];

  // Deterministic xorshift32 PRNG for subtle room tone & consonant breath texture
  let rngState = 0x51a7c93d;
  const nextRand = (): number => {
    rngState ^= rngState << 13;
    rngState ^= rngState >>> 17;
    rngState ^= rngState << 5;
    return ((rngState >>> 0) / 4294967296) * 2 - 1;
  };

  let phase = 0;
  let rawPeak = 0;

  for (let i = 0; i < frameCount; i++) {
    const t = i / sr;

    // Subtle low-frequency AC/desk rumble (~42 Hz + 56 Hz) + faint room hiss (~-52 dBFS)
    const rumble =
      0.0022 * Math.sin(2 * Math.PI * 42 * t) +
      0.0014 * Math.sin(2 * Math.PI * 56 * t + 0.7);
    const roomTone = nextRand() * 0.0024 + rumble;

    let voice = 0;
    for (let s = 0; s < syllables.length; s++) {
      const segStart = syllables[s][0];
      const segEnd = syllables[s][1];
      if (t >= segStart && t <= segEnd) {
        const segDur = segEnd - segStart;
        const u = (t - segStart) / segDur;
        // Smooth asymmetric syllable amplitude contour (faster attack, gentle decay)
        const attack = Math.min(1, u / 0.14);
        const release = Math.min(1, (1 - u) / 0.24);
        const wobble = 0.84 + 0.16 * Math.sin(2 * Math.PI * 5.2 * (t - segStart));
        const env = attack * release * wobble * syllables[s][2];

        // Intonation glide inside each syllable
        const basePitch = syllables[s][3];
        const f0 = basePitch * (1 + 0.06 * Math.sin(Math.PI * u));
        phase += (2 * Math.PI * f0) / sr;

        // Glottal-like harmonic stack weighted toward voice formants (~500 Hz & ~1.2 kHz)
        const vocal =
          0.42 * Math.sin(phase) +
          0.34 * Math.sin(2 * phase + 0.2) +
          0.28 * Math.sin(3 * phase + 0.5) +
          0.22 * Math.sin(4 * phase + 0.8) +
          0.14 * Math.sin(6 * phase + 1.1) +
          0.08 * Math.sin(8 * phase + 0.3);

        // Soft consonant air burst at the start of each syllable
        const consonant = u < 0.1 ? nextRand() * 0.12 * (1 - u / 0.1) : 0;

        voice += env * (vocal * 0.65 + consonant);
        break;
      }
    }

    const sample = roomTone + voice;
    out[i] = sample;
    const absS = Math.abs(sample);
    if (absS > rawPeak) rawPeak = absS;
  }

  // Normalize raw demo peak cleanly to -6.0 dBFS so peak normalization to -1.0 dBFS adds +5.0 dB
  const targetPeak = dbToLinear(-6.0);
  const scale = rawPeak > 0 ? targetPeak / rawPeak : 1;
  for (let i = 0; i < frameCount; i++) {
    out[i] *= scale;
  }

  return out;
}

/**
 * Detects leading and trailing silence using windowed RMS energy in dBFS.
 */
export function detectSpeechBounds(
  samples: Float32Array,
  sampleRate: number,
  thresholdDb: number,
  paddingMs = SILENCE_PADDING_MS,
  windowMs = SILENCE_WINDOW_MS,
): AutoTrimResult {
  const frameCount = samples.length;
  if (frameCount === 0 || sampleRate <= 0) {
    return {
      trimStartSec: 0,
      trimEndSec: 0,
      startFrame: 0,
      endFrame: 0,
      foundSpeech: false,
      trimmedLeadingSec: 0,
      trimmedTrailingSec: 0,
    };
  }

  const totalDurSec = frameCount / sampleRate;
  const clampedDb = clamp(
    thresholdDb,
    MIN_SILENCE_THRESHOLD_DB,
    MAX_SILENCE_THRESHOLD_DB,
  );
  const thresholdLinear = dbToLinear(clampedDb);
  const winFrames = Math.max(1, Math.round((windowMs / 1000) * sampleRate));
  const padFrames = Math.max(0, Math.round((paddingMs / 1000) * sampleRate));
  const minFrames = Math.min(
    frameCount,
    Math.max(1, Math.round(MIN_TRIM_DURATION_SEC * sampleRate)),
  );

  let firstActive = -1;
  let lastActive = -1;

  for (let start = 0; start < frameCount; start += winFrames) {
    const end = Math.min(frameCount, start + winFrames);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      const s = samples[i];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    if (rms >= thresholdLinear) {
      if (firstActive === -1) firstActive = start;
      lastActive = end;
    }
  }

  if (firstActive === -1 || lastActive === -1) {
    return {
      trimStartSec: 0,
      trimEndSec: totalDurSec,
      startFrame: 0,
      endFrame: frameCount,
      foundSpeech: false,
      trimmedLeadingSec: 0,
      trimmedTrailingSec: 0,
    };
  }

  let startFrame = Math.max(0, firstActive - padFrames);
  let endFrame = Math.min(frameCount, lastActive + padFrames);

  if (endFrame - startFrame < minFrames) {
    const needed = minFrames - (endFrame - startFrame);
    const padLeft = Math.floor(needed / 2);
    startFrame = Math.max(0, startFrame - padLeft);
    endFrame = Math.min(frameCount, startFrame + minFrames);
    startFrame = Math.max(0, endFrame - minFrames);
  }

  const trimStartSec = startFrame / sampleRate;
  const trimEndSec = endFrame / sampleRate;

  return {
    trimStartSec,
    trimEndSec,
    startFrame,
    endFrame,
    foundSpeech: true,
    trimmedLeadingSec: Math.max(0, trimStartSec),
    trimmedTrailingSec: Math.max(0, totalDurSec - trimEndSec),
  };
}

/**
 * Applies a 1-pole RC high-pass filter (default 80 Hz) to cut low-end desk rumble,
 * air-conditioner hum, and DC offset while leaving speech fundamentals intact.
 */
export function applyOnePoleHighPass(
  samples: Float32Array,
  sampleRate: number,
  cutoffHz = HPF_CUTOFF_HZ,
): Float32Array {
  const out = new Float32Array(samples.length);
  if (samples.length === 0 || sampleRate <= 0 || cutoffHz <= 0) {
    out.set(samples);
    return out;
  }

  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / sampleRate;
  const alpha = rc / (rc + dt);

  let prevIn = samples[0];
  let prevOut = 0;
  out[0] = 0;

  for (let i = 1; i < samples.length; i++) {
    const x = samples[i];
    const y = alpha * (prevOut + x - prevIn);
    out[i] = y;
    prevIn = x;
    prevOut = y;
  }

  return out;
}

/**
 * Applies click-free quarter-sine micro fade-in and fade-out envelopes.
 */
export function applyMicroFades(
  samples: Float32Array,
  sampleRate: number,
  fadeInMs: number,
  fadeOutMs: number,
): { output: Float32Array; fadeInFrames: number; fadeOutFrames: number } {
  const out = samples.slice();
  const frameCount = out.length;
  if (frameCount === 0 || sampleRate <= 0) {
    return { output: out, fadeInFrames: 0, fadeOutFrames: 0 };
  }

  const maxHalf = Math.floor(frameCount / 2);
  const fadeInFrames = clamp(
    Math.round((fadeInMs / 1000) * sampleRate),
    0,
    maxHalf,
  );
  const fadeOutFrames = clamp(
    Math.round((fadeOutMs / 1000) * sampleRate),
    0,
    maxHalf,
  );

  for (let i = 0; i < fadeInFrames; i++) {
    const u = fadeInFrames > 1 ? i / (fadeInFrames - 1) : 0;
    const g = i === 0 ? 0 : Math.sin((Math.PI * u) / 2);
    out[i] *= g;
  }

  for (let i = 0; i < fadeOutFrames; i++) {
    const idx = frameCount - 1 - i;
    const u = fadeOutFrames > 1 ? i / (fadeOutFrames - 1) : 0;
    const g = i === 0 ? 0 : Math.sin((Math.PI * u) / 2);
    out[idx] *= g;
  }

  return { output: out, fadeInFrames, fadeOutFrames };
}

/**
 * Peak-normalizes a buffer to targetDb (default -1.0 dBFS) without clipping.
 */
export function normalizeToPeakDb(
  samples: Float32Array,
  targetDb = NORMALIZE_TARGET_DB,
): { output: Float32Array; appliedGainDb: number } {
  const out = samples.slice();
  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  if (peak <= 1e-12) {
    return { output: out, appliedGainDb: 0 };
  }
  const targetLinear = dbToLinear(targetDb);
  const scale = targetLinear / peak;
  const appliedGainDb = linearToDb(scale);
  for (let i = 0; i < out.length; i++) {
    out[i] *= scale;
  }
  return { output: out, appliedGainDb };
}

export function buildOutputChannels(
  mono: Float32Array,
  channelMode: ChannelMode,
): Float32Array[] {
  if (channelMode === 'stereo') {
    return [mono.slice(), mono.slice()];
  }
  return [mono];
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

/**
 * Full non-destructive memo processing chain:
 * Trim [start, end] -> optional 80 Hz 1-pole HPF -> micro fade-in/out ->
 * optional peak normalize (-1.0 dBFS) -> mono or dual-mono stereo output.
 */
export function processMemoAudio(
  sourceMono: Float32Array,
  sampleRate: number,
  config: MemoCleanupConfig,
  buckets = DEFAULT_WAVEFORM_BUCKETS,
): ProcessedMemo {
  if (sourceMono.length === 0 || sampleRate <= 0) {
    throw new Error('Empty audio buffer');
  }

  const sourceFrameCount = sourceMono.length;
  const sourceDurationSec = sourceFrameCount / sampleRate;
  const startFrame = clamp(
    Math.round(config.trimStartSec * sampleRate),
    0,
    sourceFrameCount - 1,
  );
  const endFrame = clamp(
    Math.round(config.trimEndSec * sampleRate),
    startFrame + 1,
    sourceFrameCount,
  );

  let working: Float32Array = sourceMono.slice(startFrame, endFrame);

  if (config.highPassEnabled) {
    working = applyOnePoleHighPass(working, sampleRate, HPF_CUTOFF_HZ);
  }

  const faded = applyMicroFades(
    working,
    sampleRate,
    config.fadeInMs,
    config.fadeOutMs,
  );
  working = faded.output;

  let appliedGainDb = 0;
  if (config.normalizeEnabled) {
    const norm = normalizeToPeakDb(working, NORMALIZE_TARGET_DB);
    working = norm.output;
    appliedGainDb = norm.appliedGainDb;
  }

  const outputChannels = buildOutputChannels(working, config.channelMode);
  const beforeMetrics = computeAudioMetrics([sourceMono], sampleRate);
  const afterMetrics = computeAudioMetrics(outputChannels, sampleRate);
  const sourceWaveform = downsampleWaveform([sourceMono], buckets);
  const outputWaveform = downsampleWaveform(outputChannels, buckets);
  const removedDurationSec = Math.max(
    0,
    (sourceFrameCount - (endFrame - startFrame)) / sampleRate,
  );

  return {
    sampleRate,
    channelMode: config.channelMode,
    sourceFrameCount,
    sourceDurationSec,
    startFrame,
    endFrame,
    fadeInFrames: faded.fadeInFrames,
    fadeOutFrames: faded.fadeOutFrames,
    appliedGainDb,
    removedDurationSec,
    outputChannels,
    beforeMetrics,
    afterMetrics,
    sourceWaveform,
    outputWaveform,
  };
}

/**
 * Encodes mono or stereo Float32Array audio as lossless 16-bit little-endian RIFF/WAVE PCM.
 */
export function encodeWavPcm16(
  channels: readonly Float32Array[],
  sampleRate: number,
): Uint8Array {
  const numChannels = channels.length;
  if (numChannels === 0) throw new Error('No audio channels to encode');
  const frameCount = channels[0].length;
  const bytesPerSample = 2;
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
  view.setUint16(34, 16, true);

  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < frameCount; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = clamp(channels[c][i], -1, 1);
      const intVal = clamp(Math.round(s * 32767), -32768, 32767);
      view.setInt16(offset, intVal, true);
      offset += 2;
    }
  }

  return new Uint8Array(buffer);
}

/**
 * Parses and verifies a standard 16-bit PCM RIFF/WAVE header.
 */
export function parseWavHeader(bytes: Uint8Array): WavHeaderInfo {
  if (bytes.byteLength < 44) {
    throw new Error('WAV buffer too short');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const readAscii = (offset: number, len: number) => {
    let s = '';
    for (let i = 0; i < len; i++) {
      s += String.fromCharCode(view.getUint8(offset + i));
    }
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
  if (bitsPerSample !== 16) {
    throw new Error('Unsupported PCM bit depth (expected 16-bit)');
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
