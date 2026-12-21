export type ProcessingMode = 'peak' | 'rms' | 'gain';

export type BitDepth = 16 | 24;

export type ProcessConfig = {
  mode: ProcessingMode;
  peakTargetDb: number;
  rmsTargetDb: number;
  manualGainDb: number;
  removeDc: boolean;
  limiterEnabled: boolean;
  limiterCeilingDb: number;
  fadeInSec: number;
  fadeOutSec: number;
  bitDepth: BitDepth;
  ditherEnabled: boolean;
};

export type AudioMetrics = {
  sampleRate: number;
  channels: number;
  frameCount: number;
  durationSec: number;
  peakLinear: number;
  peakDbfs: number;
  rmsLinear: number;
  rmsDbfs: number;
  crestFactorDb: number;
  dynamicRangeDb: number;
  dcOffset: number;
  clippedSamples: number;
};

export type WaveformBucket = {
  min: number;
  max: number;
  peak: number;
  clipped: boolean;
};

export type ValidationErrorCode =
  | 'invalid_peak_target'
  | 'invalid_rms_target'
  | 'invalid_manual_gain'
  | 'invalid_limiter_ceiling'
  | 'invalid_fade_in'
  | 'invalid_fade_out'
  | 'invalid_samples'
  | 'invalid_sample_rate';

export type ValidationResult =
  | { ok: true }
  | { ok: false; error: ValidationErrorCode };

export type ProcessedAudioResult = {
  channels: Float32Array[];
  sampleRate: number;
  appliedGainDb: number;
  appliedGainLinear: number;
  beforeMetrics: AudioMetrics;
  afterMetrics: AudioMetrics;
  beforeWaveform: WaveformBucket[];
  afterWaveform: WaveformBucket[];
  limiterEngagedSamples: number;
  fadeInFrames: number;
  fadeOutFrames: number;
  estimatedWavBytes: number;
};

export type WavHeaderInfo = {
  riffTag: string;
  chunkSize: number;
  waveTag: string;
  fmtTag: string;
  fmtSize: number;
  audioFormat: number;
  channels: number;
  sampleRate: number;
  byteRate: number;
  blockAlign: number;
  bitsPerSample: number;
  dataTag: string;
  dataSize: number;
  frameCount: number;
  durationSec: number;
};

export const MAX_FILE_BYTES = 120 * 1024 * 1024;
export const CLIP_THRESHOLD = 0.999;
export const MIN_DB_FLOOR = -96;
export const MIN_PEAK_TARGET_DB = -18;
export const MAX_PEAK_TARGET_DB = 0;
export const MIN_RMS_TARGET_DB = -36;
export const MAX_RMS_TARGET_DB = -6;
export const MIN_MANUAL_GAIN_DB = -24;
export const MAX_MANUAL_GAIN_DB = 24;
export const MIN_LIMITER_CEILING_DB = -12;
export const MAX_LIMITER_CEILING_DB = 0;
export const MIN_FADE_SEC = 0;
export const MAX_FADE_SEC = 5;
export const DEFAULT_WAVEFORM_BUCKETS = 180;
export const PEAK_PRESETS_DB: readonly number[] = [-0.3, -1, -3, -6];
export const RMS_PRESETS_DB: readonly number[] = [-14, -16, -18, -20];
export const DEMO_DURATION_SEC = 4;
export const DEMO_SAMPLE_RATE = 44100;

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
  const abs = Math.abs(linear);
  const floorLinear = dbToLinear(MIN_DB_FLOOR);
  if (!Number.isFinite(abs) || abs <= floorLinear) return MIN_DB_FLOOR;
  return 20 * Math.log10(abs);
}

export function createDefaultConfig(): ProcessConfig {
  return {
    mode: 'peak',
    peakTargetDb: -1,
    rmsTargetDb: -16,
    manualGainDb: 6,
    removeDc: true,
    limiterEnabled: true,
    limiterCeilingDb: -0.3,
    fadeInSec: 0,
    fadeOutSec: 0,
    bitDepth: 16,
    ditherEnabled: true,
  };
}

export function validateProcessConfig(config: ProcessConfig): ValidationResult {
  if (
    !Number.isFinite(config.peakTargetDb) ||
    config.peakTargetDb < MIN_PEAK_TARGET_DB ||
    config.peakTargetDb > MAX_PEAK_TARGET_DB
  ) {
    return { ok: false, error: 'invalid_peak_target' };
  }
  if (
    !Number.isFinite(config.rmsTargetDb) ||
    config.rmsTargetDb < MIN_RMS_TARGET_DB ||
    config.rmsTargetDb > MAX_RMS_TARGET_DB
  ) {
    return { ok: false, error: 'invalid_rms_target' };
  }
  if (
    !Number.isFinite(config.manualGainDb) ||
    config.manualGainDb < MIN_MANUAL_GAIN_DB ||
    config.manualGainDb > MAX_MANUAL_GAIN_DB
  ) {
    return { ok: false, error: 'invalid_manual_gain' };
  }
  if (
    !Number.isFinite(config.limiterCeilingDb) ||
    config.limiterCeilingDb < MIN_LIMITER_CEILING_DB ||
    config.limiterCeilingDb > MAX_LIMITER_CEILING_DB
  ) {
    return { ok: false, error: 'invalid_limiter_ceiling' };
  }
  if (
    !Number.isFinite(config.fadeInSec) ||
    config.fadeInSec < MIN_FADE_SEC ||
    config.fadeInSec > MAX_FADE_SEC
  ) {
    return { ok: false, error: 'invalid_fade_in' };
  }
  if (
    !Number.isFinite(config.fadeOutSec) ||
    config.fadeOutSec < MIN_FADE_SEC ||
    config.fadeOutSec > MAX_FADE_SEC
  ) {
    return { ok: false, error: 'invalid_fade_out' };
  }
  return { ok: true };
}

export function estimateWavBytes(
  frameCount: number,
  channels: number,
  bitDepth: BitDepth,
): number {
  const safeFrames = Math.max(0, Math.floor(frameCount));
  const safeChannels = Math.max(0, Math.floor(channels));
  const bytesPerSample = bitDepth === 24 ? 3 : 2;
  return 44 + safeFrames * safeChannels * bytesPerSample;
}

export function formatDurationSec(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const minsStr = String(mins).padStart(2, '0');
  const secsInt = Math.floor(rem);
  const tenths = Math.floor((rem - secsInt) * 10 + 1e-6);
  const adjSecs = tenths >= 10 ? secsInt + 1 : secsInt;
  const adjTenths = tenths >= 10 ? 0 : tenths;
  const secsStr = String(adjSecs % 60).padStart(2, '0');
  const finalMins = adjSecs >= 60 ? String(mins + 1).padStart(2, '0') : minsStr;
  return `${finalMins}:${secsStr}.${adjTenths}`;
}

function computePercentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = clamp(p, 0, 1) * (sorted.length - 1);
  const low = Math.floor(idx);
  const high = Math.ceil(idx);
  if (low === high) return sorted[low];
  const weight = idx - low;
  return sorted[low] * (1 - weight) + sorted[high] * weight;
}

export function computeChannelMeans(channels: readonly Float32Array[]): number[] {
  const means: number[] = [];
  for (let c = 0; c < channels.length; c++) {
    const ch = channels[c];
    if (ch.length === 0) {
      means.push(0);
      continue;
    }
    let sum = 0;
    for (let i = 0; i < ch.length; i++) {
      sum += ch[i];
    }
    means.push(sum / ch.length);
  }
  return means;
}

export function analyzeAudio(
  channels: readonly Float32Array[],
  sampleRate: number,
): AudioMetrics {
  const channelCount = channels.length;
  const safeRate = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : DEMO_SAMPLE_RATE;
  if (channelCount === 0) {
    return {
      sampleRate: safeRate,
      channels: 0,
      frameCount: 0,
      durationSec: 0,
      peakLinear: 0,
      peakDbfs: MIN_DB_FLOOR,
      rmsLinear: 0,
      rmsDbfs: MIN_DB_FLOOR,
      crestFactorDb: 0,
      dynamicRangeDb: 0,
      dcOffset: 0,
      clippedSamples: 0,
    };
  }

  let frameCount = channels[0].length;
  for (let c = 1; c < channelCount; c++) {
    if (channels[c].length < frameCount) frameCount = channels[c].length;
  }

  if (frameCount === 0) {
    return {
      sampleRate: safeRate,
      channels: channelCount,
      frameCount: 0,
      durationSec: 0,
      peakLinear: 0,
      peakDbfs: MIN_DB_FLOOR,
      rmsLinear: 0,
      rmsDbfs: MIN_DB_FLOOR,
      crestFactorDb: 0,
      dynamicRangeDb: 0,
      dcOffset: 0,
      clippedSamples: 0,
    };
  }

  let peakLinear = 0;
  let sumSquares = 0;
  let clippedSamples = 0;
  let worstDcOffset = 0;
  const totalSamples = frameCount * channelCount;

  for (let c = 0; c < channelCount; c++) {
    const ch = channels[c];
    let chSum = 0;
    for (let i = 0; i < frameCount; i++) {
      const sample = ch[i];
      chSum += sample;
      sumSquares += sample * sample;
      const abs = Math.abs(sample);
      if (abs > peakLinear) peakLinear = abs;
      if (abs >= CLIP_THRESHOLD) clippedSamples++;
    }
    const chMean = chSum / frameCount;
    // Report the largest-magnitude per-channel DC offset so opposing offsets do not cancel.
    if (Math.abs(chMean) > Math.abs(worstDcOffset)) {
      worstDcOffset = chMean;
    }
  }

  const rmsLinear = Math.sqrt(sumSquares / totalSamples);
  const peakDbfs = linearToDb(peakLinear);
  const rmsDbfs = linearToDb(rmsLinear);
  const crestFactorDb = peakLinear > dbToLinear(MIN_DB_FLOOR) ? Math.max(0, peakDbfs - rmsDbfs) : 0;

  // Estimate dynamic range from 50 ms short-term RMS windows (excluding near-silent windows).
  const windowFrames = Math.max(1, Math.round(safeRate * 0.05));
  const activeWindowDbs: number[] = [];
  for (let start = 0; start < frameCount; start += windowFrames) {
    const end = Math.min(frameCount, start + windowFrames);
    const len = end - start;
    if (len < Math.max(1, Math.floor(windowFrames * 0.25)) && start > 0) continue;
    let winSq = 0;
    for (let c = 0; c < channelCount; c++) {
      const ch = channels[c];
      for (let i = start; i < end; i++) {
        winSq += ch[i] * ch[i];
      }
    }
    const winRms = Math.sqrt(winSq / (len * channelCount));
    const winDb = linearToDb(winRms);
    if (winDb > -70) {
      activeWindowDbs.push(winDb);
    }
  }

  let dynamicRangeDb = 0;
  if (activeWindowDbs.length >= 4) {
    const sorted = [...activeWindowDbs].sort((a, b) => a - b);
    const p95 = computePercentile(sorted, 0.95);
    const p10 = computePercentile(sorted, 0.1);
    dynamicRangeDb = Math.max(0, p95 - p10);
  } else if (activeWindowDbs.length >= 2) {
    const sorted = [...activeWindowDbs].sort((a, b) => a - b);
    dynamicRangeDb = Math.max(0, sorted[sorted.length - 1] - sorted[0]);
  } else {
    dynamicRangeDb = crestFactorDb;
  }

  return {
    sampleRate: safeRate,
    channels: channelCount,
    frameCount,
    durationSec: frameCount / safeRate,
    peakLinear,
    peakDbfs,
    rmsLinear,
    rmsDbfs,
    crestFactorDb,
    dynamicRangeDb,
    dcOffset: worstDcOffset,
    clippedSamples,
  };
}

export function applySoftKneeLimiter(
  sample: number,
  ceilingLinear: number,
): { value: number; engaged: boolean } {
  const safeCeiling = Math.max(1e-6, ceilingLinear);
  const abs = Math.abs(sample);
  const kneeStart = safeCeiling * 0.75;
  if (abs <= kneeStart) {
    return { value: sample, engaged: false };
  }
  const sign = sample < 0 ? -1 : 1;
  const headroom = Math.max(1e-6, safeCeiling - kneeStart);
  const excess = (abs - kneeStart) / headroom;
  const limited = kneeStart + headroom * Math.tanh(excess);
  return {
    value: sign * Math.min(safeCeiling, limited),
    engaged: true,
  };
}

export function computeAppliedGainDb(metrics: AudioMetrics, config: ProcessConfig): number {
  const floorLinear = dbToLinear(MIN_DB_FLOOR);
  if (config.mode === 'peak') {
    if (metrics.peakLinear <= floorLinear) return 0;
    return clamp(config.peakTargetDb - metrics.peakDbfs, -48, 48);
  }
  if (config.mode === 'rms') {
    if (metrics.rmsLinear <= floorLinear) return 0;
    return clamp(config.rmsTargetDb - metrics.rmsDbfs, -48, 48);
  }
  return clamp(config.manualGainDb, MIN_MANUAL_GAIN_DB, MAX_MANUAL_GAIN_DB);
}

export function buildWaveformBuckets(
  channels: readonly Float32Array[],
  bucketCount = DEFAULT_WAVEFORM_BUCKETS,
): WaveformBucket[] {
  const safeBuckets = Math.max(1, Math.floor(bucketCount));
  if (channels.length === 0 || channels[0].length === 0) {
    return Array.from({ length: safeBuckets }, () => ({
      min: 0,
      max: 0,
      peak: 0,
      clipped: false,
    }));
  }

  let frameCount = channels[0].length;
  for (let c = 1; c < channels.length; c++) {
    if (channels[c].length < frameCount) frameCount = channels[c].length;
  }

  const buckets: WaveformBucket[] = [];
  for (let b = 0; b < safeBuckets; b++) {
    const start = Math.floor((b * frameCount) / safeBuckets);
    const end = Math.max(start + 1, Math.floor(((b + 1) * frameCount) / safeBuckets));
    let minVal = 0;
    let maxVal = 0;
    let peakVal = 0;
    let clipped = false;

    for (let i = start; i < end && i < frameCount; i++) {
      for (let c = 0; c < channels.length; c++) {
        const s = channels[c][i];
        if (s < minVal) minVal = s;
        if (s > maxVal) maxVal = s;
        const abs = Math.abs(s);
        if (abs > peakVal) peakVal = abs;
        if (abs >= CLIP_THRESHOLD) clipped = true;
      }
    }

    buckets.push({
      min: minVal,
      max: maxVal,
      peak: peakVal,
      clipped,
    });
  }
  return buckets;
}

export function processAudio(
  sourceChannels: readonly Float32Array[],
  sampleRate: number,
  config: ProcessConfig,
  waveformBuckets = DEFAULT_WAVEFORM_BUCKETS,
): ProcessedAudioResult {
  const validation = validateProcessConfig(config);
  if (!validation.ok) {
    throw new Error(`Invalid audio processing config: ${validation.error}`);
  }
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) {
    throw new Error('Invalid sample rate');
  }
  if (sourceChannels.length === 0 || sourceChannels[0].length === 0) {
    throw new Error('Audio buffer contains no samples');
  }

  let frameCount = sourceChannels[0].length;
  for (let c = 1; c < sourceChannels.length; c++) {
    if (sourceChannels[c].length < frameCount) frameCount = sourceChannels[c].length;
  }

  const beforeMetrics = analyzeAudio(sourceChannels, sampleRate);
  const beforeWaveform = buildWaveformBuckets(sourceChannels, waveformBuckets);

  const channelMeans = config.removeDc
    ? computeChannelMeans(sourceChannels)
    : sourceChannels.map(() => 0);

  // Measure DC-removed working buffer so DC bias does not steal headroom from peak/RMS targets.
  const workingChannels: Float32Array[] = [];
  for (let c = 0; c < sourceChannels.length; c++) {
    const src = sourceChannels[c];
    const dst = new Float32Array(frameCount);
    const mean = channelMeans[c];
    for (let i = 0; i < frameCount; i++) {
      dst[i] = src[i] - mean;
    }
    workingChannels.push(dst);
  }

  const analysisForGain = config.removeDc
    ? analyzeAudio(workingChannels, sampleRate)
    : beforeMetrics;

  const appliedGainDb = computeAppliedGainDb(analysisForGain, config);
  const appliedGainLinear = dbToLinear(appliedGainDb);
  const ceilingLinear = dbToLinear(config.limiterCeilingDb);

  const maxHalfFrames = Math.floor(frameCount / 2);
  const fadeInFrames = Math.min(maxHalfFrames, Math.max(0, Math.round(config.fadeInSec * sampleRate)));
  const fadeOutFrames = Math.min(maxHalfFrames, Math.max(0, Math.round(config.fadeOutSec * sampleRate)));

  let limiterEngagedSamples = 0;

  for (let c = 0; c < workingChannels.length; c++) {
    const ch = workingChannels[c];
    for (let i = 0; i < frameCount; i++) {
      let sample = ch[i] * appliedGainLinear;

      if (config.limiterEnabled) {
        const limited = applySoftKneeLimiter(sample, ceilingLinear);
        sample = limited.value;
        if (limited.engaged) limiterEngagedSamples++;
      }

      if (fadeInFrames > 0 && i < fadeInFrames) {
        const t = i / fadeInFrames;
        const fade = 0.5 * (1 - Math.cos(Math.PI * t));
        sample *= fade;
      }

      if (fadeOutFrames > 0 && i >= frameCount - fadeOutFrames) {
        const t = (frameCount - 1 - i) / fadeOutFrames;
        const fade = 0.5 * (1 - Math.cos(Math.PI * Math.max(0, t)));
        sample *= fade;
      }

      ch[i] = sample;
    }
  }

  const afterMetrics = analyzeAudio(workingChannels, sampleRate);
  const afterWaveform = buildWaveformBuckets(workingChannels, waveformBuckets);

  return {
    channels: workingChannels,
    sampleRate,
    appliedGainDb,
    appliedGainLinear,
    beforeMetrics,
    afterMetrics,
    beforeWaveform,
    afterWaveform,
    limiterEngagedSamples,
    fadeInFrames,
    fadeOutFrames,
    estimatedWavBytes: estimateWavBytes(frameCount, workingChannels.length, config.bitDepth),
  };
}

export function generateQuietDemoClip(
  sampleRate = DEMO_SAMPLE_RATE,
  durationSec = DEMO_DURATION_SEC,
): { channels: Float32Array[]; sampleRate: number } {
  const safeRate = Math.max(8000, Math.round(sampleRate));
  const safeDuration = clamp(durationSec, 1, 10);
  const frameCount = Math.round(safeRate * safeDuration);
  const left = new Float32Array(frameCount);
  const right = new Float32Array(frameCount);

  // Two-bar progression: Fmaj7 -> Cmaj9 with warm harmonic pad, soft bass, and gentle pulse.
  const chords: readonly (readonly number[])[] = [
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 392.0],
    [130.81, 196.0, 246.94, 293.66],
    [146.83, 220.0, 261.63, 329.63],
  ];

  // Subtle DC bias so users immediately see DC offset removal working in real metrics.
  const dcBias = 0.018;

  for (let i = 0; i < frameCount; i++) {
    const t = i / safeRate;
    const chordIdx = Math.min(chords.length - 1, Math.floor((t / safeDuration) * chords.length));
    const chord = chords[chordIdx];
    const barDur = safeDuration / chords.length;
    const barT = t % barDur;

    // Gentle swell per chord bar
    const env = Math.sin(Math.PI * clamp(barT / barDur, 0, 1));
    const padEnv = 0.25 + 0.75 * Math.pow(env, 0.55);

    // Rhythmic transient pulse every 0.5 s for realistic dynamic crest factor
    const pulseT = t % 0.5;
    const pulseEnv = Math.exp(-pulseT * 11);
    const pulsePan = Math.floor(t / 0.5) % 2 === 0 ? 0.65 : 0.35;

    let padL = 0;
    let padR = 0;
    for (let k = 0; k < chord.length; k++) {
      const f = chord[k];
      const detune = (k - 1.5) * 0.35;
      const wL = 2 * Math.PI * (f - detune) * t;
      const wR = 2 * Math.PI * (f + detune) * t;
      padL += (Math.sin(wL) + 0.25 * Math.sin(2 * wL)) * (0.28 / chord.length);
      padR += (Math.sin(wR) + 0.25 * Math.sin(2 * wR)) * (0.28 / chord.length);
    }

    const bass = Math.sin(2 * Math.PI * (chord[0] * 0.5) * t) * 0.075 * padEnv;
    const pulseTone = Math.sin(2 * Math.PI * (chord[2] * 2) * t) * 0.08 * pulseEnv;

    // Soft master fade at clip boundaries
    const headFade = Math.min(1, t / 0.04);
    const tailFade = Math.min(1, (safeDuration - t) / 0.08);
    const edge = headFade * tailFade;

    // Intentionally quiet (~ -15 dBFS peak) so normalization produces an obvious boost.
    left[i] = ((padL * padEnv + bass + pulseTone * pulsePan) * 0.88) * edge + dcBias;
    right[i] = ((padR * padEnv + bass + pulseTone * (1 - pulsePan)) * 0.88) * edge + dcBias * 0.8;
  }

  return { channels: [left, right], sampleRate: safeRate };
}

function createXorshift32(seed: number): () => number {
  let state = seed >>> 0;
  if (state === 0) state = 0x5a17f3c9;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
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
  ditherEnabled = false,
): Uint8Array {
  if (channels.length === 0) {
    throw new Error('Cannot encode WAV with zero channels');
  }
  const safeRate = Math.round(sampleRate);
  if (!Number.isFinite(safeRate) || safeRate <= 0) {
    throw new Error('Invalid sample rate for WAV encoding');
  }

  const channelCount = channels.length;
  let frameCount = channels[0].length;
  for (let c = 1; c < channelCount; c++) {
    if (channels[c].length < frameCount) frameCount = channels[c].length;
  }

  const bytesPerSample = bitDepth === 24 ? 3 : 2;
  const blockAlign = channelCount * bytesPerSample;
  const byteRate = safeRate * blockAlign;
  const dataSize = frameCount * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, channelCount, true);
  view.setUint32(24, safeRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const rand = createXorshift32(0x5a17f3c9);
  let offset = 44;

  if (bitDepth === 16) {
    const scale = 32767;
    for (let i = 0; i < frameCount; i++) {
      for (let c = 0; c < channelCount; c++) {
        const clamped = clamp(channels[c][i], -1, 1);
        const dither = ditherEnabled ? (rand() - rand()) : 0;
        const intVal = clamp(Math.round(clamped * scale + dither), -32768, 32767);
        view.setInt16(offset, intVal, true);
        offset += 2;
      }
    }
  } else {
    const scale = 8388607;
    for (let i = 0; i < frameCount; i++) {
      for (let c = 0; c < channelCount; c++) {
        const clamped = clamp(channels[c][i], -1, 1);
        const intVal = clamp(Math.round(clamped * scale), -8388608, 8388607);
        view.setUint8(offset, intVal & 0xff);
        view.setUint8(offset + 1, (intVal >> 8) & 0xff);
        view.setUint8(offset + 2, (intVal >> 16) & 0xff);
        offset += 3;
      }
    }
  }

  return new Uint8Array(buffer);
}

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(view.getUint8(offset + i));
  }
  return out;
}

export function parseWavHeader(bytes: Uint8Array): WavHeaderInfo {
  if (bytes.byteLength < 44) {
    throw new Error('WAV buffer too short to contain a 44-byte header');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const riffTag = readAscii(view, 0, 4);
  const chunkSize = view.getUint32(4, true);
  const waveTag = readAscii(view, 8, 4);
  const fmtTag = readAscii(view, 12, 4);
  const fmtSize = view.getUint32(16, true);
  const audioFormat = view.getUint16(20, true);
  const channels = view.getUint16(22, true);
  const sampleRate = view.getUint32(24, true);
  const byteRate = view.getUint32(28, true);
  const blockAlign = view.getUint16(32, true);
  const bitsPerSample = view.getUint16(34, true);
  const dataTag = readAscii(view, 36, 4);
  const dataSize = view.getUint32(40, true);

  if (riffTag !== 'RIFF' || waveTag !== 'WAVE' || fmtTag !== 'fmt ' || dataTag !== 'data') {
    throw new Error('Invalid RIFF/WAVE chunk markers');
  }
  if (blockAlign === 0 || sampleRate === 0) {
    throw new Error('Invalid WAV blockAlign or sampleRate');
  }
  const frameCount = Math.floor(dataSize / blockAlign);

  return {
    riffTag,
    chunkSize,
    waveTag,
    fmtTag,
    fmtSize,
    audioFormat,
    channels,
    sampleRate,
    byteRate,
    blockAlign,
    bitsPerSample,
    dataTag,
    dataSize,
    frameCount,
    durationSec: frameCount / sampleRate,
  };
}
