export const DEMO_SAMPLE_RATE = 44100;
export const DEMO_DURATION_SEC = 5.0;
export const MAX_FILE_BYTES = 120 * 1024 * 1024;
export const DEFAULT_WAVEFORM_BUCKETS = 240;
export const MIN_TRIMMED_DURATION_SEC = 0.05;
export const PEAK_NORMALIZE_TARGET_DB = -1.0;
export const MIN_NORMALIZE_TARGET_DB = -18.0;
export const MAX_NORMALIZE_TARGET_DB = 0.0;

export const FADE_CURVE_IDS = [
  'linear',
  'exponential',
  'logarithmic',
  'scurve',
  'equalPower',
] as const;

export type FadeCurveId = (typeof FADE_CURVE_IDS)[number];
export type BitDepth = 16 | 24;

export type FadeConfig = {
  trimStartSec: number;
  trimEndSec: number;
  fadeInSec: number;
  fadeOutSec: number;
  fadeInCurve: FadeCurveId;
  fadeOutCurve: FadeCurveId;
  normalizeEnabled: boolean;
  normalizeTargetDb: number;
  bitDepth: BitDepth;
  ditherEnabled: boolean;
};

export type ValidationErrorCode =
  | 'invalid_trim_range'
  | 'trim_too_short'
  | 'invalid_fade_in'
  | 'invalid_fade_out'
  | 'invalid_curve'
  | 'invalid_normalize_target'
  | 'invalid_bit_depth';

export type ValidationResult =
  | { ok: true }
  | { ok: false; error: ValidationErrorCode };

export type WaveformBucket = {
  min: number;
  max: number;
};

export type AudioMetrics = {
  durationSec: number;
  frameCount: number;
  peakLinear: number;
  peakDbfs: number;
  rmsLinear: number;
  rmsDbfs: number;
  crestDb: number;
  clippedSamples: number;
};

export type ProcessedFadeAudio = {
  sampleRate: number;
  sourceFrameCount: number;
  sourceDurationSec: number;
  trimStartFrame: number;
  trimEndFrame: number;
  fadeInFrames: number;
  fadeOutFrames: number;
  appliedGainDb: number;
  originalTrimmedChannels: Float32Array[];
  processedChannels: Float32Array[];
  beforeMetrics: AudioMetrics;
  afterMetrics: AudioMetrics;
  sourceWaveform: WaveformBucket[];
  fadedWaveform: WaveformBucket[];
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

export function isFadeCurveId(value: string): value is FadeCurveId {
  return (FADE_CURVE_IDS as readonly string[]).includes(value);
}

export function formatDurationSec(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe - mins * 60;
  const secStr = secs < 10 ? `0${secs.toFixed(2)}` : secs.toFixed(2);
  return `${mins}:${secStr}`;
}

export function createDefaultConfig(sourceDurationSec = DEMO_DURATION_SEC): FadeConfig {
  const dur = Number.isFinite(sourceDurationSec) && sourceDurationSec > 0
    ? sourceDurationSec
    : DEMO_DURATION_SEC;
  const defaultIn = Math.min(1.0, Math.round((dur * 0.2) * 100) / 100);
  const defaultOut = Math.min(1.5, Math.round((dur * 0.3) * 100) / 100);
  return {
    trimStartSec: 0,
    trimEndSec: Math.round(dur * 100) / 100,
    fadeInSec: defaultIn,
    fadeOutSec: defaultOut,
    fadeInCurve: 'equalPower',
    fadeOutCurve: 'scurve',
    normalizeEnabled: false,
    normalizeTargetDb: PEAK_NORMALIZE_TARGET_DB,
    bitDepth: 16,
    ditherEnabled: true,
  };
}

/**
 * Evaluates one of the 5 authentic fade gain curves for normalized progress u in [0, 1].
 * u = 0 represents silence; u = 1 represents unity gain (1.0).
 */
export function evaluateFadeGain(u: number, curve: FadeCurveId): number {
  const t = clamp(u, 0, 1);
  if (curve === 'linear') {
    return t;
  }
  if (curve === 'exponential') {
    return t * t;
  }
  if (curve === 'logarithmic') {
    return Math.sqrt(t);
  }
  if (curve === 'scurve') {
    return 0.5 - 0.5 * Math.cos(Math.PI * t);
  }
  // equalPower (quarter-sine)
  return Math.sin((Math.PI * t) / 2);
}

/**
 * Computes combined fade-in & fade-out gain multiplier for a given frame index
 * inside a clip of length totalFrames.
 * Sample 0 evaluates to 0.0 when fadeInFrames > 0.
 * Sample totalFrames - 1 evaluates to 0.0 when fadeOutFrames > 0.
 */
export function fadeEnvelopeAtFrame(
  frameIdx: number,
  totalFrames: number,
  fadeInFrames: number,
  fadeOutFrames: number,
  fadeInCurve: FadeCurveId,
  fadeOutCurve: FadeCurveId,
): number {
  if (totalFrames <= 0) return 0;
  let gain = 1;

  if (fadeInFrames > 0 && frameIdx < fadeInFrames) {
    const uIn = clamp(frameIdx / fadeInFrames, 0, 1);
    gain *= evaluateFadeGain(uIn, fadeInCurve);
  }

  const framesFromEnd = totalFrames - 1 - frameIdx;
  if (fadeOutFrames > 0 && framesFromEnd < fadeOutFrames) {
    const uOut = clamp(framesFromEnd / fadeOutFrames, 0, 1);
    gain *= evaluateFadeGain(uOut, fadeOutCurve);
  }

  return gain;
}

/**
 * Generates normalized curve coordinate samples for comparison thumbnails.
 */
export function sampleCurvePoints(
  curve: FadeCurveId,
  steps = 40,
): { u: number; gain: number }[] {
  const count = Math.max(2, Math.floor(steps));
  const points: { u: number; gain: number }[] = [];
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    points.push({ u, gain: evaluateFadeGain(u, curve) });
  }
  return points;
}

export function validateFadeConfig(
  config: FadeConfig,
  sourceDurationSec: number,
): ValidationResult {
  if (!Number.isFinite(sourceDurationSec) || sourceDurationSec <= 0) {
    return { ok: false, error: 'invalid_trim_range' };
  }

  if (
    !Number.isFinite(config.trimStartSec) ||
    !Number.isFinite(config.trimEndSec) ||
    config.trimStartSec < -1e-6 ||
    config.trimEndSec > sourceDurationSec + 1e-3 ||
    config.trimEndSec <= config.trimStartSec
  ) {
    return { ok: false, error: 'invalid_trim_range' };
  }

  const trimmedDuration = config.trimEndSec - config.trimStartSec;
  if (trimmedDuration < MIN_TRIMMED_DURATION_SEC - 1e-6) {
    return { ok: false, error: 'trim_too_short' };
  }

  const maxFade = trimmedDuration / 2;
  if (!Number.isFinite(config.fadeInSec) || config.fadeInSec < -1e-6 || config.fadeInSec > maxFade + 1e-3) {
    return { ok: false, error: 'invalid_fade_in' };
  }
  if (!Number.isFinite(config.fadeOutSec) || config.fadeOutSec < -1e-6 || config.fadeOutSec > maxFade + 1e-3) {
    return { ok: false, error: 'invalid_fade_out' };
  }

  if (!isFadeCurveId(config.fadeInCurve) || !isFadeCurveId(config.fadeOutCurve)) {
    return { ok: false, error: 'invalid_curve' };
  }

  if (
    !Number.isFinite(config.normalizeTargetDb) ||
    config.normalizeTargetDb < MIN_NORMALIZE_TARGET_DB - 1e-6 ||
    config.normalizeTargetDb > MAX_NORMALIZE_TARGET_DB + 1e-6
  ) {
    return { ok: false, error: 'invalid_normalize_target' };
  }

  if (config.bitDepth !== 16 && config.bitDepth !== 24) {
    return { ok: false, error: 'invalid_bit_depth' };
  }

  return { ok: true };
}

/**
 * Generates a deterministic 5-second stereo synth track with rich harmonic movement
 * and intentional abrupt edges so fade-in and fade-out effects are immediately visible and audible.
 */
export function generateDemoSynthTrack(
  sampleRate = DEMO_SAMPLE_RATE,
  durationSec = DEMO_DURATION_SEC,
): { channels: Float32Array[]; sampleRate: number } {
  const sr = Math.max(8000, Math.floor(sampleRate));
  const frameCount = Math.max(1, Math.round(sr * durationSec));
  const left = new Float32Array(frameCount);
  const right = new Float32Array(frameCount);

  // Lush A-minor 9th chord voicing (Hz)
  const freqs: readonly number[] = [220.0, 261.63, 329.63, 392.0, 493.88];
  const weights: readonly number[] = [0.34, 0.24, 0.21, 0.14, 0.09];

  let rawPeak = 0;

  for (let i = 0; i < frameCount; i++) {
    const t = i / sr;
    const pulse = 0.8 + 0.2 * Math.sin(2 * Math.PI * 1.4 * t);
    const shimmer = 0.09 * Math.sin(2 * Math.PI * (659.25 + 4.0 * Math.sin(2 * Math.PI * 0.6 * t)) * t);
    const pan = 0.5 + 0.28 * Math.sin(2 * Math.PI * 0.4 * t);

    let sumL = 0;
    let sumR = 0;
    for (let v = 0; v < freqs.length; v++) {
      const f = freqs[v];
      const w = weights[v];
      const detune = (v - 2) * 0.45;
      const oscL = Math.sin(2 * Math.PI * (f - detune) * t + v * 0.37);
      const oscR = Math.sin(2 * Math.PI * (f + detune) * t + v * 0.81);
      sumL += oscL * w;
      sumR += oscR * w;
    }

    // Subtle harmonic bass pedal for fullness
    const bass = 0.28 * Math.sin(2 * Math.PI * 110.0 * t);

    const sampleL = (sumL * (0.72 + 0.28 * (1 - pan)) + shimmer * (1 - pan) + bass) * pulse;
    const sampleR = (sumR * (0.72 + 0.28 * pan) + shimmer * pan + bass) * pulse;

    left[i] = sampleL;
    right[i] = sampleR;

    const absL = Math.abs(sampleL);
    const absR = Math.abs(sampleR);
    if (absL > rawPeak) rawPeak = absL;
    if (absR > rawPeak) rawPeak = absR;
  }

  // Scale cleanly to -3.5 dBFS peak so normalize toggle produces a crisp +2.5 dB lift
  const targetPeak = dbToLinear(-3.5);
  const scale = rawPeak > 0 ? targetPeak / rawPeak : 1;
  for (let i = 0; i < frameCount; i++) {
    left[i] *= scale;
    right[i] *= scale;
  }

  return { channels: [left, right], sampleRate: sr };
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
      crestDb: 0,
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
  const crestDb = peakLinear > 1e-12 && rmsLinear > 1e-12 ? peakDbfs - rmsDbfs : 0;

  return {
    durationSec: frameCount / sampleRate,
    frameCount,
    peakLinear,
    peakDbfs,
    rmsLinear,
    rmsDbfs,
    crestDb,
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
      // Combine channels by taking max-magnitude polarity sample at frame i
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

export function processFadeAudio(
  channels: readonly Float32Array[],
  sampleRate: number,
  config: FadeConfig,
  buckets = DEFAULT_WAVEFORM_BUCKETS,
): ProcessedFadeAudio {
  if (channels.length === 0 || channels[0].length === 0) {
    throw new Error('Empty audio buffer');
  }
  const numChannels = channels.length;
  const sourceFrameCount = channels[0].length;
  const sourceDurationSec = sourceFrameCount / sampleRate;

  const trimStartFrame = clamp(Math.round(config.trimStartSec * sampleRate), 0, sourceFrameCount - 1);
  const trimEndFrame = clamp(
    Math.round(config.trimEndSec * sampleRate),
    trimStartFrame + 1,
    sourceFrameCount,
  );
  const trimmedFrames = trimEndFrame - trimStartFrame;

  const maxFadeFrames = Math.floor(trimmedFrames / 2);
  const fadeInFrames = clamp(Math.round(config.fadeInSec * sampleRate), 0, maxFadeFrames);
  const fadeOutFrames = clamp(Math.round(config.fadeOutSec * sampleRate), 0, maxFadeFrames);

  const originalTrimmedChannels: Float32Array[] = [];
  const processedChannels: Float32Array[] = [];

  for (let c = 0; c < numChannels; c++) {
    const src = channels[c];
    const trimmed = new Float32Array(trimmedFrames);
    const faded = new Float32Array(trimmedFrames);

    for (let i = 0; i < trimmedFrames; i++) {
      const sample = src[trimStartFrame + i];
      trimmed[i] = sample;
      const env = fadeEnvelopeAtFrame(
        i,
        trimmedFrames,
        fadeInFrames,
        fadeOutFrames,
        config.fadeInCurve,
        config.fadeOutCurve,
      );
      faded[i] = env === 0 ? 0 : sample * env;
    }

    originalTrimmedChannels.push(trimmed);
    processedChannels.push(faded);
  }

  let appliedGainDb = 0;
  if (config.normalizeEnabled) {
    let postFadePeak = 0;
    for (let c = 0; c < numChannels; c++) {
      const arr = processedChannels[c];
      for (let i = 0; i < trimmedFrames; i++) {
        const a = Math.abs(arr[i]);
        if (a > postFadePeak) postFadePeak = a;
      }
    }
    if (postFadePeak > 1e-12) {
      const targetLinear = dbToLinear(config.normalizeTargetDb);
      const scale = targetLinear / postFadePeak;
      appliedGainDb = linearToDb(scale);
      for (let c = 0; c < numChannels; c++) {
        const arr = processedChannels[c];
        for (let i = 0; i < trimmedFrames; i++) {
          arr[i] *= scale;
        }
      }
    }
  }

  const beforeMetrics = computeAudioMetrics(originalTrimmedChannels, sampleRate);
  const afterMetrics = computeAudioMetrics(processedChannels, sampleRate);

  const sourceWaveform = downsampleWaveform(channels, buckets);

  // Align processed waveform onto full source timeline for crisp overlay visualization
  const timelineChannels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    const full = new Float32Array(sourceFrameCount);
    full.set(processedChannels[c], trimStartFrame);
    timelineChannels.push(full);
  }
  const fadedWaveform = downsampleWaveform(timelineChannels, buckets);

  return {
    sampleRate,
    sourceFrameCount,
    sourceDurationSec,
    trimStartFrame,
    trimEndFrame,
    fadeInFrames,
    fadeOutFrames,
    appliedGainDb,
    originalTrimmedChannels,
    processedChannels,
    beforeMetrics,
    afterMetrics,
    sourceWaveform,
    fadedWaveform,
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

  // RIFF header
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');

  // fmt sub-chunk (PCM format = 1)
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);

  // data sub-chunk
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  const rng = createSeededRng(0x6d2b79f5);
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
