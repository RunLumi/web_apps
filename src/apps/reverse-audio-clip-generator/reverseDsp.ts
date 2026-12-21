export const DEMO_SAMPLE_RATE = 44100;
export const DEMO_DURATION_SEC = 3.5;
export const MAX_FILE_BYTES = 120 * 1024 * 1024;
export const MIN_TRIMMED_DURATION_SEC = 0.05;
export const MIN_SPEED = 0.5;
export const MAX_SPEED = 2.0;
export const MAX_MICRO_FADE_MS = 500;
export const PEAK_NORMALIZE_TARGET_DB = -1.0;
export const DEFAULT_WAVEFORM_BUCKETS = 220;

export const TRANSFORM_MODES = ['reverse', 'pingPong', 'reversePong'] as const;
export type TransformMode = (typeof TRANSFORM_MODES)[number];

export const SPEED_PRESETS = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0] as const;
export type SpeedPreset = (typeof SPEED_PRESETS)[number];

export const BIT_DEPTHS = [16, 24] as const;
export type BitDepth = (typeof BIT_DEPTHS)[number];

export type ReverseConfig = {
  mode: TransformMode;
  trimStartSec: number;
  trimEndSec: number;
  speed: number;
  microFadeMs: number;
  swapChannels: boolean;
  normalizePeak: boolean;
  normalizeTargetDb: number;
  bitDepth: BitDepth;
  applyDither: boolean;
};

export type ValidationErrorCode =
  | 'invalid_trim_range'
  | 'trim_too_short'
  | 'invalid_mode'
  | 'invalid_speed'
  | 'invalid_micro_fade'
  | 'invalid_normalize_target'
  | 'invalid_bit_depth';

export type ValidationResult =
  | { ok: true; errors: [] }
  | { ok: false; errors: ValidationErrorCode[] };

export type WaveformBucket = {
  min: number;
  max: number;
  rms: number;
};

export type AudioMetrics = {
  frameCount: number;
  durationSec: number;
  peakLinear: number;
  peakDb: number;
  rmsLinear: number;
  rmsDb: number;
  crestDb: number;
  clippedSamples: number;
};

export type WavHeaderInfo = {
  valid: boolean;
  byteLength: number;
  channels: number;
  sampleRate: number;
  bitDepth: number;
  dataBytes: number;
  frameCount: number;
  durationSec: number;
};

export type DemoTrack = {
  channels: Float32Array[];
  sampleRate: number;
  durationSec: number;
};

export type ReverseProcessResult = {
  sampleRate: number;
  channelCount: number;
  trimStartFrame: number;
  trimEndFrame: number;
  sourceTrimmedChannels: Float32Array[];
  outputChannels: Float32Array[];
  fullSourceWaveform: WaveformBucket[];
  originalWaveform: WaveformBucket[];
  outputWaveform: WaveformBucket[];
  beforeMetrics: AudioMetrics;
  afterMetrics: AudioMetrics;
  appliedGainDb: number;
  appliedFadeFrames: number;
  resampledFrameCount: number;
  sourcePeakPositionRatio: number;
  outputPeakPositionRatio: number;
  isStereoSwapped: boolean;
};

const FLOOR_DB = -120;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function linearToDb(linear: number): number {
  if (!Number.isFinite(linear) || linear <= 0) return FLOOR_DB;
  const db = 20 * Math.log10(linear);
  return db < FLOOR_DB ? FLOOR_DB : db;
}

export function dbToLinear(db: number): number {
  if (!Number.isFinite(db)) return 0;
  return Math.pow(10, db / 20);
}

export function formatDurationSec(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  if (safe >= 60) {
    const mins = Math.floor(safe / 60);
    const rem = safe - mins * 60;
    const remStr = rem.toFixed(2).padStart(5, '0');
    return `${mins}:${remStr}`;
  }
  return `${safe.toFixed(2)} s`;
}

export function createDefaultConfig(durationSec: number): ReverseConfig {
  const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : DEMO_DURATION_SEC;
  const roundedEnd = Math.max(MIN_TRIMMED_DURATION_SEC, Math.round(safeDur * 100) / 100);
  return {
    mode: 'reverse',
    trimStartSec: 0,
    trimEndSec: Math.min(safeDur, roundedEnd === 0 ? safeDur : Math.max(roundedEnd, safeDur)),
    speed: 1.0,
    microFadeMs: 12,
    swapChannels: false,
    normalizePeak: false,
    normalizeTargetDb: PEAK_NORMALIZE_TARGET_DB,
    bitDepth: 16,
    applyDither: true,
  };
}

export function isValidTransformMode(mode: string): mode is TransformMode {
  return mode === 'reverse' || mode === 'pingPong' || mode === 'reversePong';
}

export function validateReverseConfig(
  config: ReverseConfig,
  sourceDurationSec: number,
): ValidationResult {
  const errors: ValidationErrorCode[] = [];
  const dur = Number.isFinite(sourceDurationSec) ? sourceDurationSec : 0;

  if (
    !Number.isFinite(config.trimStartSec) ||
    !Number.isFinite(config.trimEndSec) ||
    config.trimStartSec < 0 ||
    config.trimEndSec > dur + 1e-6 ||
    config.trimStartSec >= config.trimEndSec
  ) {
    errors.push('invalid_trim_range');
  } else if (config.trimEndSec - config.trimStartSec < MIN_TRIMMED_DURATION_SEC - 1e-6) {
    errors.push('trim_too_short');
  }

  if (!isValidTransformMode(config.mode)) {
    errors.push('invalid_mode');
  }

  if (!Number.isFinite(config.speed) || config.speed < MIN_SPEED - 1e-6 || config.speed > MAX_SPEED + 1e-6) {
    errors.push('invalid_speed');
  }

  if (
    !Number.isFinite(config.microFadeMs) ||
    config.microFadeMs < 0 ||
    config.microFadeMs > MAX_MICRO_FADE_MS + 1e-6
  ) {
    errors.push('invalid_micro_fade');
  }

  if (
    !Number.isFinite(config.normalizeTargetDb) ||
    config.normalizeTargetDb < -18 ||
    config.normalizeTargetDb > 0
  ) {
    errors.push('invalid_normalize_target');
  }

  if (config.bitDepth !== 16 && config.bitDepth !== 24) {
    errors.push('invalid_bit_depth');
  }

  if (errors.length === 0) {
    return { ok: true, errors: [] };
  }
  return { ok: false, errors };
}

type ChimeNote = {
  freq: number;
  onsetSec: number;
  velocity: number;
  decaySec: number;
  pan: number; // -1 = left, +1 = right
};

const DEMO_CHIME_NOTES: readonly ChimeNote[] = [
  { freq: 261.63, onsetSec: 0.05, velocity: 0.92, decaySec: 1.9, pan: -0.75 }, // C4
  { freq: 329.63, onsetSec: 0.44, velocity: 0.84, decaySec: 1.65, pan: -0.45 }, // E4
  { freq: 392.0, onsetSec: 0.85, velocity: 0.88, decaySec: 1.5, pan: -0.1 }, // G4
  { freq: 493.88, onsetSec: 1.28, velocity: 0.82, decaySec: 1.35, pan: 0.25 }, // B4
  { freq: 587.33, onsetSec: 1.72, velocity: 0.9, decaySec: 1.2, pan: 0.55 }, // D5
  { freq: 783.99, onsetSec: 2.18, velocity: 0.78, decaySec: 1.05, pan: 0.8 }, // G5
  { freq: 1046.5, onsetSec: 2.62, velocity: 0.68, decaySec: 0.82, pan: 0.45 }, // C6 sparkle
];

/**
 * Generates an asymmetric stereo piano-like chime arpeggio with crisp
 * percussive attacks and long harmonic tails so Forward vs Reversed sounds
 * dramatic and immediately unmistakable.
 */
export function generateDemoChimeArpeggio(
  sampleRate = DEMO_SAMPLE_RATE,
  durationSec = DEMO_DURATION_SEC,
): DemoTrack {
  const safeRate = Math.max(8000, Math.round(sampleRate));
  const safeDur = Math.max(0.5, durationSec);
  const frameCount = Math.round(safeRate * safeDur);
  const left = new Float32Array(frameCount);
  const right = new Float32Array(frameCount);

  for (let n = 0; n < DEMO_CHIME_NOTES.length; n++) {
    const note = DEMO_CHIME_NOTES[n];
    const startFrame = Math.floor(note.onsetSec * safeRate);
    if (startFrame >= frameCount) continue;

    // Equal-power stereo panning
    const panAngle = ((note.pan + 1) * Math.PI) / 4;
    const gainL = Math.cos(panAngle) * note.velocity;
    const gainR = Math.sin(panAngle) * note.velocity;

    const twoPiF = 2 * Math.PI * note.freq;
    const attackSec = 0.0045;

    for (let i = startFrame; i < frameCount; i++) {
      const t = (i - startFrame) / safeRate;
      const attackEnv = t < attackSec ? 0.5 - 0.5 * Math.cos((Math.PI * t) / attackSec) : 1.0;

      // Rich asymmetric piano-chime partials: upper harmonics decay faster than fundamental
      const env1 = Math.exp(-t / (note.decaySec * 0.68));
      const env2 = Math.exp(-t / (note.decaySec * 0.42));
      const env3 = Math.exp(-t / (note.decaySec * 0.25));
      const env4 = Math.exp(-t / (note.decaySec * 0.14));
      const hammer = t < 0.022 ? Math.exp(-t / 0.0055) * Math.sin(twoPiF * 5.04 * t) * 0.18 : 0;

      const sample =
        attackEnv *
        (Math.sin(twoPiF * t) * env1 * 0.62 +
          Math.sin(twoPiF * 2.0015 * t) * env2 * 0.26 +
          Math.sin(twoPiF * 3.004 * t) * env3 * 0.13 +
          Math.sin(twoPiF * 4.01 * t) * env4 * 0.06 +
          hammer);

      left[i] += sample * gainL;
      right[i] += sample * gainR;
    }
  }

  // Gentle tail taper on final 40 ms so the demo itself ends cleanly without DC jump
  const tailFrames = Math.min(Math.floor(frameCount / 4), Math.round(safeRate * 0.04));
  for (let i = 0; i < tailFrames; i++) {
    const g = 0.5 + 0.5 * Math.cos((Math.PI * i) / Math.max(1, tailFrames - 1));
    const idx = frameCount - tailFrames + i;
    left[idx] *= g;
    right[idx] *= g;
  }

  // Scale cleanly to -2.5 dBFS peak for headroom and vivid waveform display
  let maxAbs = 0;
  for (let i = 0; i < frameCount; i++) {
    const aL = Math.abs(left[i]);
    const aR = Math.abs(right[i]);
    if (aL > maxAbs) maxAbs = aL;
    if (aR > maxAbs) maxAbs = aR;
  }
  const targetPeak = dbToLinear(-2.5);
  const scale = maxAbs > 1e-8 ? targetPeak / maxAbs : 1;
  for (let i = 0; i < frameCount; i++) {
    left[i] *= scale;
    right[i] *= scale;
  }

  return {
    channels: [left, right],
    sampleRate: safeRate,
    durationSec: frameCount / safeRate,
  };
}

export function sliceChannels(
  channels: readonly Float32Array[],
  startFrame: number,
  endFrame: number,
): Float32Array[] {
  if (channels.length === 0) return [];
  const total = channels[0].length;
  const s = clamp(Math.floor(startFrame), 0, Math.max(0, total - 1));
  const e = clamp(Math.floor(endFrame), s + 1, total);
  return channels.map((ch) => new Float32Array(ch.subarray(s, e)));
}

export function reverseChannel(input: Float32Array): Float32Array {
  const len = input.length;
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = input[len - 1 - i];
  }
  return out;
}

export function applyTransformMode(
  channels: readonly Float32Array[],
  mode: TransformMode,
): Float32Array[] {
  return channels.map((ch) => {
    const len = ch.length;
    if (mode === 'reverse') {
      return reverseChannel(ch);
    }
    const out = new Float32Array(len * 2);
    if (mode === 'pingPong') {
      // Forward → Reverse seamless mirror swell
      out.set(ch, 0);
      for (let i = 0; i < len; i++) {
        out[len + i] = ch[len - 1 - i];
      }
      return out;
    }
    // Reverse → Forward cinematic riser into hit
    for (let i = 0; i < len; i++) {
      out[i] = ch[len - 1 - i];
    }
    out.set(ch, len);
    return out;
  });
}

export function resampleChannelLinear(input: Float32Array, speed: number): Float32Array {
  const safeSpeed = clamp(speed, MIN_SPEED, MAX_SPEED);
  const inLen = input.length;
  if (inLen === 0) return new Float32Array(0);
  if (Math.abs(safeSpeed - 1.0) < 1e-6) {
    return new Float32Array(input);
  }
  const outLen = Math.max(1, Math.round(inLen / safeSpeed));
  const out = new Float32Array(outLen);
  const lastIdx = inLen - 1;
  for (let i = 0; i < outLen; i++) {
    const pos = i * safeSpeed;
    const idx0 = Math.min(lastIdx, Math.floor(pos));
    const idx1 = Math.min(lastIdx, idx0 + 1);
    const frac = pos - idx0;
    out[i] = input[idx0] + (input[idx1] - input[idx0]) * frac;
  }
  return out;
}

export function swapStereoChannels(channels: readonly Float32Array[]): Float32Array[] {
  if (channels.length < 2) {
    return channels.map((ch) => new Float32Array(ch));
  }
  const out = channels.map((ch) => new Float32Array(ch));
  const first = out[0];
  out[0] = out[1];
  out[1] = first;
  return out;
}

/**
 * Applies symmetric raised-cosine micro-fade in/out in place to prevent clicks
 * at cut boundaries. Strictly anchors both endpoints at 0.0 when fadeFrames >= 1.
 */
export function applyRaisedCosineMicroFade(
  channels: Float32Array[],
  sampleRate: number,
  microFadeMs: number,
): number {
  if (channels.length === 0 || microFadeMs <= 0) return 0;
  const frameCount = channels[0].length;
  if (frameCount === 0) return 0;

  const requested = Math.round((clamp(microFadeMs, 0, MAX_MICRO_FADE_MS) / 1000) * sampleRate);
  const fadeFrames = Math.min(Math.floor(frameCount / 2), requested);
  if (fadeFrames <= 0) return 0;

  const denom = fadeFrames > 1 ? fadeFrames - 1 : 1;
  for (let i = 0; i < fadeFrames; i++) {
    const gain = fadeFrames === 1 ? 0 : 0.5 - 0.5 * Math.cos((Math.PI * i) / denom);
    const tailIdx = frameCount - 1 - i;
    for (let c = 0; c < channels.length; c++) {
      channels[c][i] *= gain;
      channels[c][tailIdx] *= gain;
    }
  }
  return fadeFrames;
}

export function computeAudioMetrics(
  channels: readonly Float32Array[],
  sampleRate: number,
): AudioMetrics {
  const frameCount = channels.length > 0 ? channels[0].length : 0;
  const durationSec = sampleRate > 0 ? frameCount / sampleRate : 0;
  if (frameCount === 0 || channels.length === 0) {
    return {
      frameCount: 0,
      durationSec: 0,
      peakLinear: 0,
      peakDb: FLOOR_DB,
      rmsLinear: 0,
      rmsDb: FLOOR_DB,
      crestDb: 0,
      clippedSamples: 0,
    };
  }

  let peakLinear = 0;
  let sumSq = 0;
  let clippedSamples = 0;
  const totalSamples = frameCount * channels.length;

  for (let c = 0; c < channels.length; c++) {
    const ch = channels[c];
    for (let i = 0; i < frameCount; i++) {
      const s = ch[i];
      const absS = Math.abs(s);
      if (absS > peakLinear) peakLinear = absS;
      if (absS >= 0.999969) clippedSamples += 1;
      sumSq += s * s;
    }
  }

  const rmsLinear = Math.sqrt(sumSq / totalSamples);
  const peakDb = linearToDb(peakLinear);
  const rmsDb = linearToDb(rmsLinear);
  const crestDb = peakLinear > 0 && rmsLinear > 0 ? Math.max(0, peakDb - rmsDb) : 0;

  return {
    frameCount,
    durationSec,
    peakLinear,
    peakDb,
    rmsLinear,
    rmsDb,
    crestDb,
    clippedSamples,
  };
}

export function computeWaveformBuckets(
  channels: readonly Float32Array[],
  bucketCount = DEFAULT_WAVEFORM_BUCKETS,
): WaveformBucket[] {
  const count = Math.max(16, Math.min(1024, Math.round(bucketCount)));
  const frameCount = channels.length > 0 ? channels[0].length : 0;
  if (frameCount === 0 || channels.length === 0) {
    return Array.from({ length: count }, () => ({ min: 0, max: 0, rms: 0 }));
  }

  const buckets: WaveformBucket[] = [];
  const chCount = channels.length;

  for (let b = 0; b < count; b++) {
    const start = Math.floor((b * frameCount) / count);
    const end = Math.max(start + 1, Math.floor(((b + 1) * frameCount) / count));
    let minVal = 1;
    let maxVal = -1;
    let sumSq = 0;
    let n = 0;

    for (let i = start; i < end && i < frameCount; i++) {
      let mixed = 0;
      let sampleMin = channels[0][i];
      let sampleMax = channels[0][i];
      for (let c = 0; c < chCount; c++) {
        const v = channels[c][i];
        mixed += v;
        if (v < sampleMin) sampleMin = v;
        if (v > sampleMax) sampleMax = v;
      }
      mixed /= chCount;
      if (sampleMin < minVal) minVal = sampleMin;
      if (sampleMax > maxVal) maxVal = sampleMax;
      sumSq += mixed * mixed;
      n += 1;
    }

    buckets.push({
      min: clamp(minVal, -1, 1),
      max: clamp(maxVal, -1, 1),
      rms: n > 0 ? Math.sqrt(sumSq / n) : 0,
    });
  }

  return buckets;
}

export function findPeakPositionRatio(channels: readonly Float32Array[]): number {
  if (channels.length === 0 || channels[0].length <= 1) return 0;
  const frameCount = channels[0].length;
  let bestIdx = 0;
  let bestAbs = 0;

  for (let i = 0; i < frameCount; i++) {
    for (let c = 0; c < channels.length; c++) {
      const a = Math.abs(channels[c][i]);
      if (a > bestAbs) {
        bestAbs = a;
        bestIdx = i;
      }
    }
  }
  return bestIdx / (frameCount - 1);
}

export function processReverseAudio(
  channels: readonly Float32Array[],
  sampleRate: number,
  config: ReverseConfig,
  bucketCount = DEFAULT_WAVEFORM_BUCKETS,
): ReverseProcessResult {
  if (channels.length === 0 || channels[0].length === 0) {
    throw new Error('empty_audio_input');
  }
  const totalFrames = channels[0].length;
  const sourceDurationSec = totalFrames / sampleRate;
  const validation = validateReverseConfig(config, sourceDurationSec);
  if (!validation.ok) {
    throw new Error(`invalid_config:${validation.errors.join(',')}`);
  }

  const trimStartFrame = clamp(Math.round(config.trimStartSec * sampleRate), 0, totalFrames - 1);
  const trimEndFrame = clamp(Math.round(config.trimEndSec * sampleRate), trimStartFrame + 1, totalFrames);

  const sourceTrimmedChannels = sliceChannels(channels, trimStartFrame, trimEndFrame);
  const beforeMetrics = computeAudioMetrics(sourceTrimmedChannels, sampleRate);
  const fullSourceWaveform = computeWaveformBuckets(channels, bucketCount);
  const originalWaveform = computeWaveformBuckets(sourceTrimmedChannels, bucketCount);
  const sourcePeakPositionRatio = findPeakPositionRatio(sourceTrimmedChannels);

  // 1. Transform mode (Reverse / Ping-Pong / Reverse-Pong)
  const transformed = applyTransformMode(sourceTrimmedChannels, config.mode);

  // 2. Speed / pitch linear resampling
  const resampled = transformed.map((ch) => resampleChannelLinear(ch, config.speed));
  const resampledFrameCount = resampled.length > 0 ? resampled[0].length : 0;

  // 3. Optional stereo L <-> R swap
  const isStereoSwapped = config.swapChannels && resampled.length >= 2;
  const outputChannels = isStereoSwapped ? swapStereoChannels(resampled) : resampled;

  // 4. De-click raised-cosine micro-fade
  const appliedFadeFrames = applyRaisedCosineMicroFade(
    outputChannels,
    sampleRate,
    config.microFadeMs,
  );

  // 5. Optional peak normalize
  let appliedGainDb = 0;
  if (config.normalizePeak) {
    const preNormMetrics = computeAudioMetrics(outputChannels, sampleRate);
    if (preNormMetrics.peakLinear > 1e-8) {
      const targetLinear = dbToLinear(clamp(config.normalizeTargetDb, -18, 0));
      const gain = targetLinear / preNormMetrics.peakLinear;
      appliedGainDb = linearToDb(gain);
      for (let c = 0; c < outputChannels.length; c++) {
        const ch = outputChannels[c];
        for (let i = 0; i < ch.length; i++) {
          ch[i] *= gain;
        }
      }
    }
  }

  const afterMetrics = computeAudioMetrics(outputChannels, sampleRate);
  const outputWaveform = computeWaveformBuckets(outputChannels, bucketCount);
  const outputPeakPositionRatio = findPeakPositionRatio(outputChannels);

  return {
    sampleRate,
    channelCount: channels.length,
    trimStartFrame,
    trimEndFrame,
    sourceTrimmedChannels,
    outputChannels,
    fullSourceWaveform,
    originalWaveform,
    outputWaveform,
    beforeMetrics,
    afterMetrics,
    appliedGainDb,
    appliedFadeFrames,
    resampledFrameCount,
    sourcePeakPositionRatio,
    outputPeakPositionRatio,
    isStereoSwapped,
  };
}

/** Deterministic PRNG for reproducible 16-bit TPDF dither */
function createDitherPrng(seed = 0x5f3759df): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function encodeWavPcm(
  channels: readonly Float32Array[],
  sampleRate: number,
  bitDepth: BitDepth = 16,
  applyDither = true,
): Uint8Array {
  const numChannels = channels.length;
  if (numChannels === 0) {
    throw new Error('empty_channels');
  }
  const frameCount = channels[0].length;
  const safeRate = Math.max(1, Math.round(sampleRate));
  const bytesPerSample = bitDepth === 24 ? 3 : 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = safeRate * blockAlign;
  const dataBytes = frameCount * blockAlign;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, safeRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  if (bitDepth === 16) {
    const rand = createDitherPrng();
    for (let i = 0; i < frameCount; i++) {
      for (let c = 0; c < numChannels; c++) {
        const clamped = clamp(channels[c][i], -1, 1);
        let scaled = clamped * 32767;
        if (applyDither) {
          // 1 LSB triangular PDF dither
          scaled += rand() - rand();
        }
        const intVal = Math.round(clamp(scaled, -32768, 32767));
        view.setInt16(offset, intVal, true);
        offset += 2;
      }
    }
  } else {
    for (let i = 0; i < frameCount; i++) {
      for (let c = 0; c < numChannels; c++) {
        const clamped = clamp(channels[c][i], -1, 1);
        const intVal = Math.round(clamp(clamped * 8388607, -8388608, 8388607));
        view.setUint8(offset, intVal & 0xff);
        view.setUint8(offset + 1, (intVal >> 8) & 0xff);
        view.setUint8(offset + 2, (intVal >> 16) & 0xff);
        offset += 3;
      }
    }
  }

  return new Uint8Array(buffer);
}

export function parseWavHeader(bytes: Uint8Array): WavHeaderInfo {
  const invalid: WavHeaderInfo = {
    valid: false,
    byteLength: bytes.byteLength,
    channels: 0,
    sampleRate: 0,
    bitDepth: 0,
    dataBytes: 0,
    frameCount: 0,
    durationSec: 0,
  };
  if (bytes.byteLength < 44) return invalid;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const riff = String.fromCharCode(
    view.getUint8(0),
    view.getUint8(1),
    view.getUint8(2),
    view.getUint8(3),
  );
  const wave = String.fromCharCode(
    view.getUint8(8),
    view.getUint8(9),
    view.getUint8(10),
    view.getUint8(11),
  );
  const fmt = String.fromCharCode(
    view.getUint8(12),
    view.getUint8(13),
    view.getUint8(14),
    view.getUint8(15),
  );
  const data = String.fromCharCode(
    view.getUint8(36),
    view.getUint8(37),
    view.getUint8(38),
    view.getUint8(39),
  );
  if (riff !== 'RIFF' || wave !== 'WAVE' || fmt !== 'fmt ' || data !== 'data') {
    return invalid;
  }

  const audioFormat = view.getUint16(20, true);
  const channels = view.getUint16(22, true);
  const sampleRate = view.getUint32(24, true);
  const bitDepth = view.getUint16(34, true);
  const dataBytes = view.getUint32(40, true);
  if (audioFormat !== 1 || channels === 0 || sampleRate === 0 || (bitDepth !== 16 && bitDepth !== 24)) {
    return invalid;
  }

  const bytesPerSample = bitDepth / 8;
  const frameCount = Math.floor(dataBytes / (channels * bytesPerSample));
  const durationSec = frameCount / sampleRate;

  return {
    valid: bytes.byteLength === 44 + dataBytes,
    byteLength: bytes.byteLength,
    channels,
    sampleRate,
    bitDepth,
    dataBytes,
    frameCount,
    durationSec,
  };
}
