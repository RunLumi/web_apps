export type NoiseColor = 'white' | 'pink' | 'brown' | 'blue' | 'violet';
export type NoiseMode = 'single' | 'mix';
export type TimerOptionMin = 0 | 15 | 30 | 45 | 60 | 90;
export type WavDurationSec = 5 | 10 | 30;
export type PresetId = 'deepFocusBrown' | 'rainLikePink' | 'crispMaskingWhite' | 'warmCabinMix';

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export type MixWeights = {
  white: number;
  pink: number;
  brown: number;
};

export type SoundscapePreset = {
  id: PresetId;
  mode: NoiseMode;
  color: NoiseColor;
  mix: MixWeights;
  lowPassHz: number;
  highPassHz: number;
  stereoWidthPct: number;
  driftPct: number;
};

export type StereoMixConfig = {
  mode: NoiseMode;
  color: NoiseColor;
  mix: MixWeights;
  sampleRate: number;
  frameCount: number;
  volumePct: number;
  highPassHz: number;
  lowPassHz: number;
  stereoWidthPct: number;
  driftPct: number;
  seed?: number;
  crossfadeFrames?: number;
  driftCycles?: number;
};

export type NoiseWavOptions = {
  mode: NoiseMode;
  color: NoiseColor;
  mix: MixWeights;
  sampleRate?: number;
  durationSec: WavDurationSec;
  volumePct: number;
  highPassHz: number;
  lowPassHz: number;
  stereoWidthPct: number;
  driftPct: number;
  seed?: number;
};

export type WavBuildResult = {
  bytes: Uint8Array;
  frameCount: number;
  durationSec: number;
  byteLength: number;
  sampleRate: number;
  rms: number;
  peak: number;
};

export type NoiseColorInfo = {
  color: NoiseColor;
  slopeDbPerOct: number;
  dbAt250Hz: number;
  dbAt1kHz: number;
  dbAt4kHz: number;
};

export type SpectrumCurveParams = {
  mode: NoiseMode;
  color: NoiseColor;
  mix: MixWeights;
  highPassHz: number;
  lowPassHz: number;
  width: number;
  height: number;
  padLeft?: number;
  padRight?: number;
  padTop?: number;
  padBottom?: number;
  minHz?: number;
  maxHz?: number;
  minDb?: number;
  maxDb?: number;
  pointCount?: number;
  refHz?: number;
};

export type SpectrumPoint = {
  hz: number;
  x: number;
  yRaw: number;
  yFiltered: number;
  rawDb: number;
  filteredDb: number;
};

export const NOISE_COLORS: readonly NoiseColor[] = ['white', 'pink', 'brown', 'blue', 'violet'];

export const NOISE_SLOPE_DB_PER_OCT: Record<NoiseColor, number> = {
  white: 0,
  pink: -3,
  brown: -6,
  blue: 3,
  violet: 6,
};

export const DEFAULT_SAMPLE_RATE = 44100;
export const MIN_SAMPLE_RATE = 8000;
export const MAX_SAMPLE_RATE = 96000;

export const MIN_LOW_PASS_HZ = 120;
export const MAX_LOW_PASS_HZ = 18000;
export const DEFAULT_LOW_PASS_HZ = 12000;

export const MIN_HIGH_PASS_HZ = 20;
export const MAX_HIGH_PASS_HZ = 2000;
export const DEFAULT_HIGH_PASS_HZ = 20;
export const MIN_FILTER_GAP_HZ = 80;

export const MIN_VOLUME_PCT = 0;
export const MAX_VOLUME_PCT = 100;
export const DEFAULT_VOLUME_PCT = 35;
export const HIGH_VOLUME_WARNING_PCT = 75;

export const MIN_LEVEL_PCT = 0;
export const MAX_LEVEL_PCT = 100;

export const MIN_STEREO_WIDTH_PCT = 0;
export const MAX_STEREO_WIDTH_PCT = 100;
export const DEFAULT_STEREO_WIDTH_PCT = 45;

export const MIN_DRIFT_PCT = 0;
export const MAX_DRIFT_PCT = 100;
export const DEFAULT_DRIFT_PCT = 20;

export const DEFAULT_TARGET_RMS = 0.22;
export const SOFT_LIMITER_CEILING = 0.89;
export const WAV_HEADER_BYTES = 44;
export const SPECTRUM_REF_HZ = 1000;
export const SPECTRUM_MIN_HZ = 20;
export const SPECTRUM_MAX_HZ = 20000;
export const BUTTERWORTH_Q = Math.SQRT1_2;

export const TIMER_OPTIONS_MIN: readonly TimerOptionMin[] = [0, 15, 30, 45, 60, 90];
export const WAV_DURATION_OPTIONS_SEC: readonly WavDurationSec[] = [5, 10, 30];
export const DEFAULT_WAV_DURATION_SEC: WavDurationSec = 10;

export const DEFAULT_MIX_WEIGHTS: MixWeights = {
  white: 15,
  pink: 55,
  brown: 75,
};

export const SOUNDSCAPE_PRESETS: readonly SoundscapePreset[] = [
  {
    id: 'deepFocusBrown',
    mode: 'single',
    color: 'brown',
    mix: { white: 0, pink: 15, brown: 90 },
    lowPassHz: 1800,
    highPassHz: 25,
    stereoWidthPct: 35,
    driftPct: 15,
  },
  {
    id: 'rainLikePink',
    mode: 'mix',
    color: 'pink',
    mix: { white: 10, pink: 85, brown: 25 },
    lowPassHz: 7500,
    highPassHz: 60,
    stereoWidthPct: 65,
    driftPct: 30,
  },
  {
    id: 'crispMaskingWhite',
    mode: 'mix',
    color: 'white',
    mix: { white: 80, pink: 25, brown: 0 },
    lowPassHz: 14000,
    highPassHz: 120,
    stereoWidthPct: 50,
    driftPct: 0,
  },
  {
    id: 'warmCabinMix',
    mode: 'mix',
    color: 'brown',
    mix: { white: 5, pink: 45, brown: 75 },
    lowPassHz: 3200,
    highPassHz: 35,
    stereoWidthPct: 55,
    driftPct: 25,
  },
];

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampVolumePct(value: number): number {
  return Math.round(clamp(value, MIN_VOLUME_PCT, MAX_VOLUME_PCT));
}

export function clampLevelPct(value: number): number {
  return Math.round(clamp(value, MIN_LEVEL_PCT, MAX_LEVEL_PCT));
}

export function clampLowPassHz(value: number): number {
  return Math.round(clamp(value, MIN_LOW_PASS_HZ, MAX_LOW_PASS_HZ));
}

export function clampHighPassHz(value: number): number {
  return Math.round(clamp(value, MIN_HIGH_PASS_HZ, MAX_HIGH_PASS_HZ));
}

export function clampStereoWidthPct(value: number): number {
  return Math.round(clamp(value, MIN_STEREO_WIDTH_PCT, MAX_STEREO_WIDTH_PCT));
}

export function clampDriftPct(value: number): number {
  return Math.round(clamp(value, MIN_DRIFT_PCT, MAX_DRIFT_PCT));
}

export function clampFilterPair(
  highPassHz: number,
  lowPassHz: number,
): { highPassHz: number; lowPassHz: number } {
  const hp = clampHighPassHz(highPassHz);
  const lp = clampLowPassHz(lowPassHz);
  if (hp <= lp - MIN_FILTER_GAP_HZ) {
    return { highPassHz: hp, lowPassHz: lp };
  }
  const adjustedLp = clampLowPassHz(Math.max(lp, hp + MIN_FILTER_GAP_HZ));
  const adjustedHp = clampHighPassHz(Math.min(hp, adjustedLp - MIN_FILTER_GAP_HZ));
  return { highPassHz: adjustedHp, lowPassHz: adjustedLp };
}

/** Deterministic Mulberry32 PRNG returning values in [0, 1). */
export function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function computeRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / samples.length);
}

export function computePeak(samples: Float32Array): number {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
  }
  return peak;
}

/** Smooth hyperbolic-tangent soft limiter preserving linearity near 0 and capping below ±ceiling. */
export function safeSoftLimit(sample: number, ceiling: number = SOFT_LIMITER_CEILING): number {
  const safeCeiling = clamp(ceiling, 0.1, 0.999);
  if (!Number.isFinite(sample)) return 0;
  return safeCeiling * Math.tanh(sample / safeCeiling);
}

/**
 * Generates a DC-removed, RMS-normalized colored noise buffer.
 * - white: 0 dB/oct uniform noise
 * - pink: -3 dB/oct via Paul Kellet's 6-stage approximation
 * - brown: -6 dB/oct via leaky Brownian integration
 * - blue: +3 dB/oct via first-order difference of pink noise
 * - violet: +6 dB/oct via first-order difference of white noise
 */
export function generateNoiseChannel(
  color: NoiseColor,
  frameCount: number,
  seed: number = 1337,
  targetRms: number = DEFAULT_TARGET_RMS,
): Float32Array {
  const count = Math.max(0, Math.floor(frameCount));
  const out = new Float32Array(count);
  if (count === 0) return out;

  const rand = createMulberry32(seed);
  const safeRms = clamp(targetRms, 0.01, 0.6);

  if (color === 'white') {
    for (let i = 0; i < count; i++) {
      out[i] = rand() * 2 - 1;
    }
  } else if (color === 'pink' || color === 'blue') {
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    let prevPink = 0;

    // Warm up the pink filter state so sample 0 is already stationary
    for (let w = 0; w < 256; w++) {
      const white = rand() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      prevPink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
    }

    for (let i = 0; i < count; i++) {
      const white = rand() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
      out[i] = color === 'pink' ? pink : pink - prevPink;
      prevPink = pink;
    }
  } else if (color === 'brown') {
    let last = 0;
    for (let w = 0; w < 512; w++) {
      const white = rand() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
    }
    for (let i = 0; i < count; i++) {
      const white = rand() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      out[i] = last;
    }
  } else {
    // violet (+6 dB/oct): first-order differentiator of white noise
    let prev = rand() * 2 - 1;
    for (let i = 0; i < count; i++) {
      const white = rand() * 2 - 1;
      out[i] = white - prev;
      prev = white;
    }
  }

  // Remove DC offset
  let mean = 0;
  for (let i = 0; i < count; i++) {
    mean += out[i];
  }
  mean /= count;
  for (let i = 0; i < count; i++) {
    out[i] -= mean;
  }

  // RMS normalization with soft safety ceiling
  const rms = computeRms(out);
  if (rms > 1e-8) {
    const scale = safeRms / rms;
    for (let i = 0; i < count; i++) {
      out[i] = safeSoftLimit(out[i] * scale, SOFT_LIMITER_CEILING);
    }
  }

  return out;
}

/** RBJ Audio EQ Cookbook 2nd-order low-pass biquad filter. */
export function applyBiquadLowPass(
  samples: Float32Array,
  cutoffHz: number,
  sampleRate: number,
  q: number = BUTTERWORTH_Q,
): Float32Array {
  const out = new Float32Array(samples.length);
  if (samples.length === 0) return out;
  const nyquist = sampleRate * 0.49;
  const fc = clamp(cutoffHz, 20, nyquist);
  const safeQ = clamp(q, 0.1, 10);
  const w0 = (2 * Math.PI * fc) / sampleRate;
  const cosW0 = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * safeQ);
  const a0 = 1 + alpha;

  const b0 = (1 - cosW0) / 2 / a0;
  const b1 = (1 - cosW0) / a0;
  const b2 = (1 - cosW0) / 2 / a0;
  const a1 = (-2 * cosW0) / a0;
  const a2 = (1 - alpha) / a0;

  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    const x0 = samples[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

/** RBJ Audio EQ Cookbook 2nd-order high-pass biquad filter. */
export function applyBiquadHighPass(
  samples: Float32Array,
  cutoffHz: number,
  sampleRate: number,
  q: number = BUTTERWORTH_Q,
): Float32Array {
  const out = new Float32Array(samples.length);
  if (samples.length === 0) return out;
  const nyquist = sampleRate * 0.49;
  const fc = clamp(cutoffHz, 10, nyquist);
  const safeQ = clamp(q, 0.1, 10);
  const w0 = (2 * Math.PI * fc) / sampleRate;
  const cosW0 = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * safeQ);
  const a0 = 1 + alpha;

  const b0 = (1 + cosW0) / 2 / a0;
  const b1 = -(1 + cosW0) / a0;
  const b2 = (1 + cosW0) / 2 / a0;
  const a1 = (-2 * cosW0) / a0;
  const a2 = (1 - alpha) / a0;

  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    const x0 = samples[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

/**
 * Equal-power seamless loop crossfade.
 * Takes `extended` of length `loopFrames + fadeFrames` and folds the extra tail
 * onto the head so sample `loopFrames - 1` connects continuously into sample `0`.
 */
export function applySeamlessLoopCrossfade(
  extended: Float32Array,
  fadeFrames: number,
): Float32Array {
  const safeFade = Math.max(0, Math.floor(fadeFrames));
  const loopFrames = extended.length - safeFade;
  if (loopFrames <= 0) {
    return new Float32Array(0);
  }
  const out = new Float32Array(loopFrames);
  const activeFade = Math.min(safeFade, loopFrames);

  for (let i = 0; i < activeFade; i++) {
    const t = activeFade > 0 ? i / activeFade : 1;
    const fadeIn = Math.sin(t * Math.PI * 0.5);
    const fadeOut = Math.cos(t * Math.PI * 0.5);
    out[i] = extended[i] * fadeIn + extended[loopFrames + i] * fadeOut;
  }
  for (let i = activeFade; i < loopFrames; i++) {
    out[i] = extended[i];
  }
  return out;
}

function buildMonoLayer(
  mode: NoiseMode,
  color: NoiseColor,
  mix: MixWeights,
  totalFrames: number,
  seed: number,
): Float32Array {
  if (mode === 'single') {
    return generateNoiseChannel(color, totalFrames, seed, DEFAULT_TARGET_RMS);
  }

  const wLevel = clampLevelPct(mix.white) / 100;
  const pLevel = clampLevelPct(mix.pink) / 100;
  const bLevel = clampLevelPct(mix.brown) / 100;
  const norm = Math.sqrt(wLevel * wLevel + pLevel * pLevel + bLevel * bLevel);

  const out = new Float32Array(totalFrames);
  if (norm < 1e-6) {
    return out;
  }

  const wBuf = wLevel > 0 ? generateNoiseChannel('white', totalFrames, seed + 101, DEFAULT_TARGET_RMS) : null;
  const pBuf = pLevel > 0 ? generateNoiseChannel('pink', totalFrames, seed + 202, DEFAULT_TARGET_RMS) : null;
  const bBuf = bLevel > 0 ? generateNoiseChannel('brown', totalFrames, seed + 303, DEFAULT_TARGET_RMS) : null;

  const invNorm = 1 / norm;
  for (let i = 0; i < totalFrames; i++) {
    let sum = 0;
    if (wBuf) sum += wBuf[i] * wLevel;
    if (pBuf) sum += pBuf[i] * pLevel;
    if (bBuf) sum += bBuf[i] * bLevel;
    out[i] = sum * invNorm;
  }
  return out;
}

export function mixNoiseStereo(
  config: StereoMixConfig,
): Result<{ left: Float32Array; right: Float32Array; rms: number; peak: number }> {
  const { sampleRate, frameCount } = config;
  if (!Number.isFinite(sampleRate) || sampleRate < MIN_SAMPLE_RATE || sampleRate > MAX_SAMPLE_RATE) {
    return { ok: false, error: 'invalid_sample_rate' };
  }
  if (!Number.isFinite(frameCount) || frameCount < 16) {
    return { ok: false, error: 'invalid_frame_count' };
  }

  const targetFrames = Math.floor(frameCount);
  const defaultFade = Math.min(Math.floor(targetFrames * 0.15), Math.floor(sampleRate * 0.5));
  const fadeFrames =
    config.crossfadeFrames !== undefined
      ? Math.max(0, Math.min(Math.floor(config.crossfadeFrames), Math.floor(targetFrames * 0.45)))
      : defaultFade;
  const filterWarmup = Math.min(2048, Math.floor(sampleRate * 0.05));
  const totalGenFrames = targetFrames + fadeFrames + filterWarmup;
  const seed = config.seed ?? 4201;

  const rawL = buildMonoLayer(config.mode, config.color, config.mix, totalGenFrames, seed);
  const rawR = buildMonoLayer(config.mode, config.color, config.mix, totalGenFrames, seed + 7919);

  const width = clampStereoWidthPct(config.stereoWidthPct) / 100;
  // Blend mid/side: width=0 -> mono, width=1 -> fully decorrelated stereo with equal RMS power
  const sideGain = width;
  const midGain = Math.sqrt(Math.max(0, 2 - sideGain * sideGain)) * Math.SQRT1_2;
  const sideScale = sideGain * Math.SQRT1_2;

  const widenedL = new Float32Array(totalGenFrames);
  const widenedR = new Float32Array(totalGenFrames);
  for (let i = 0; i < totalGenFrames; i++) {
    const mid = (rawL[i] + rawR[i]) * Math.SQRT1_2;
    const side = (rawL[i] - rawR[i]) * Math.SQRT1_2;
    widenedL[i] = mid * midGain + side * sideScale;
    widenedR[i] = mid * midGain - side * sideScale;
  }

  const filters = clampFilterPair(config.highPassHz, config.lowPassHz);
  let filteredL: Float32Array = widenedL;
  let filteredR: Float32Array = widenedR;

  if (filters.highPassHz > MIN_HIGH_PASS_HZ) {
    filteredL = applyBiquadHighPass(filteredL, filters.highPassHz, sampleRate);
    filteredR = applyBiquadHighPass(filteredR, filters.highPassHz, sampleRate);
  }
  if (filters.lowPassHz < MAX_LOW_PASS_HZ) {
    filteredL = applyBiquadLowPass(filteredL, filters.lowPassHz, sampleRate);
    filteredR = applyBiquadLowPass(filteredR, filters.lowPassHz, sampleRate);
  }

  const slicedL = filteredL.subarray(filterWarmup, filterWarmup + targetFrames + fadeFrames);
  const slicedR = filteredR.subarray(filterWarmup, filterWarmup + targetFrames + fadeFrames);

  const loopedL = applySeamlessLoopCrossfade(slicedL, fadeFrames);
  const loopedR = applySeamlessLoopCrossfade(slicedR, fadeFrames);

  const vol = clampVolumePct(config.volumePct) / 100;
  const driftDepth = (clampDriftPct(config.driftPct) / 100) * 0.42;
  const driftCycles = Math.max(1, Math.round(config.driftCycles ?? 1));

  // Normalize stereo level lightly before master volume so filtered signals remain pleasant
  const preRms = (computeRms(loopedL) + computeRms(loopedR)) * 0.5;
  const makeup =
    preRms > 1e-6 ? Math.min(2.2, DEFAULT_TARGET_RMS / preRms) : 1;

  const finalL = new Float32Array(targetFrames);
  const finalR = new Float32Array(targetFrames);

  for (let i = 0; i < targetFrames; i++) {
    let panL = 1;
    let panR = 1;
    if (driftDepth > 0) {
      // Integer cycle count ensures pan value matches exactly at loop wrap boundary
      const phase = (2 * Math.PI * driftCycles * i) / targetFrames;
      const pan = Math.sin(phase) * driftDepth; // [-driftDepth, +driftDepth]
      const angle = ((pan + 1) * Math.PI) * 0.25;
      panL = Math.cos(angle) * Math.SQRT2;
      panR = Math.sin(angle) * Math.SQRT2;
    }
    finalL[i] = safeSoftLimit(loopedL[i] * makeup * vol * panL, SOFT_LIMITER_CEILING);
    finalR[i] = safeSoftLimit(loopedR[i] * makeup * vol * panR, SOFT_LIMITER_CEILING);
  }

  const rms = (computeRms(finalL) + computeRms(finalR)) * 0.5;
  const peak = Math.max(computePeak(finalL), computePeak(finalR));
  return { ok: true, data: { left: finalL, right: finalR, rms, peak } };
}

export function computeStereoWavByteLength(frameCount: number): number {
  const safeFrames = Math.max(0, Math.floor(frameCount));
  return WAV_HEADER_BYTES + safeFrames * 4;
}

export function encodeStereoWav16(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
): Result<{ bytes: Uint8Array; frameCount: number; durationSec: number; byteLength: number }> {
  if (left.length !== right.length || left.length === 0) {
    return { ok: false, error: 'mismatched_or_empty_buffers' };
  }
  if (!Number.isFinite(sampleRate) || sampleRate < MIN_SAMPLE_RATE || sampleRate > MAX_SAMPLE_RATE) {
    return { ok: false, error: 'invalid_sample_rate' };
  }

  const frameCount = left.length;
  const safeSampleRate = Math.round(sampleRate);
  const channels = 2;
  const bitsPerSample = 16;
  const blockAlign = channels * (bitsPerSample / 8);
  const byteRate = safeSampleRate * blockAlign;
  const dataBytes = frameCount * blockAlign;
  const byteLength = WAV_HEADER_BYTES + dataBytes;

  const bytes = new Uint8Array(byteLength);
  const view = new DataView(bytes.buffer);

  const writeAscii = (offset: number, text: string): void => {
    for (let i = 0; i < text.length; i++) {
      bytes[offset + i] = text.charCodeAt(i);
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Audio format = PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, safeSampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = WAV_HEADER_BYTES;
  for (let i = 0; i < frameCount; i++) {
    const l = clamp(left[i], -1, 1);
    const r = clamp(right[i], -1, 1);
    view.setInt16(offset, l < 0 ? Math.round(l * 32768) : Math.round(l * 32767), true);
    view.setInt16(offset + 2, r < 0 ? Math.round(r * 32768) : Math.round(r * 32767), true);
    offset += 4;
  }

  return {
    ok: true,
    data: {
      bytes,
      frameCount,
      durationSec: frameCount / safeSampleRate,
      byteLength,
    },
  };
}

export function buildNoiseWav(options: NoiseWavOptions): Result<WavBuildResult> {
  const sampleRate = Math.round(options.sampleRate ?? DEFAULT_SAMPLE_RATE);
  if (!WAV_DURATION_OPTIONS_SEC.includes(options.durationSec)) {
    return { ok: false, error: 'invalid_duration' };
  }
  const frameCount = sampleRate * options.durationSec;

  const mixed = mixNoiseStereo({
    mode: options.mode,
    color: options.color,
    mix: options.mix,
    sampleRate,
    frameCount,
    volumePct: options.volumePct,
    highPassHz: options.highPassHz,
    lowPassHz: options.lowPassHz,
    stereoWidthPct: options.stereoWidthPct,
    driftPct: options.driftPct,
    seed: options.seed ?? 2026,
  });
  if (!mixed.ok) return mixed;

  const encoded = encodeStereoWav16(mixed.data.left, mixed.data.right, sampleRate);
  if (!encoded.ok) return encoded;

  return {
    ok: true,
    data: {
      bytes: encoded.data.bytes,
      frameCount: encoded.data.frameCount,
      durationSec: encoded.data.durationSec,
      byteLength: encoded.data.byteLength,
      sampleRate,
      rms: mixed.data.rms,
      peak: mixed.data.peak,
    },
  };
}

export function formatNoiseWavFilename(
  mode: NoiseMode,
  color: NoiseColor,
  durationSec: number,
): string {
  const tag = mode === 'mix' ? 'custom-mix' : color;
  return `lumi-noise-${tag}-${Math.round(durationSec)}s-loop.wav`;
}

/** Theoretical dB relative to refHz (default 1000 Hz) for a pure colored noise curve. */
export function computeTheoreticalSlopeDb(
  color: NoiseColor,
  freqHz: number,
  refHz: number = SPECTRUM_REF_HZ,
): number {
  const f = Math.max(1, freqHz);
  const r = Math.max(1, refHz);
  const val = NOISE_SLOPE_DB_PER_OCT[color] * Math.log2(f / r);
  return val === 0 ? 0 : val;
}

/** Combined theoretical PSD curve (dB relative to refHz) for a White + Pink + Brown mix. */
export function computeMixSpectrumDb(
  mix: MixWeights,
  freqHz: number,
  refHz: number = SPECTRUM_REF_HZ,
): number {
  const w = clampLevelPct(mix.white) / 100;
  const p = clampLevelPct(mix.pink) / 100;
  const b = clampLevelPct(mix.brown) / 100;
  const refPower = w * w + p * p + b * b;
  if (refPower <= 1e-8) return -36;

  const powerAtF =
    w * w * Math.pow(10, computeTheoreticalSlopeDb('white', freqHz, refHz) / 10) +
    p * p * Math.pow(10, computeTheoreticalSlopeDb('pink', freqHz, refHz) / 10) +
    b * b * Math.pow(10, computeTheoreticalSlopeDb('brown', freqHz, refHz) / 10);

  return 10 * Math.log10(Math.max(1e-10, powerAtF / refPower));
}

/** Magnitude response in dB of cascaded 2nd-order Butterworth high-pass & low-pass filters. */
export function computeFilterMagnitudeDb(
  freqHz: number,
  highPassHz: number,
  lowPassHz: number,
  q: number = BUTTERWORTH_Q,
): number {
  const f = Math.max(1, freqHz);
  const filters = clampFilterPair(highPassHz, lowPassHz);
  const safeQ = clamp(q, 0.25, 4);
  let totalDb = 0;

  if (filters.highPassHz > MIN_HIGH_PASS_HZ) {
    const r = f / filters.highPassHz;
    const r2 = r * r;
    const mag = r2 / Math.sqrt((1 - r2) * (1 - r2) + (r / safeQ) * (r / safeQ));
    totalDb += 20 * Math.log10(Math.max(1e-8, mag));
  }
  if (filters.lowPassHz < MAX_LOW_PASS_HZ) {
    const r = f / filters.lowPassHz;
    const r2 = r * r;
    const mag = 1 / Math.sqrt((1 - r2) * (1 - r2) + (r / safeQ) * (r / safeQ));
    totalDb += 20 * Math.log10(Math.max(1e-8, mag));
  }
  return totalDb;
}

export function buildNoiseColorTable(): NoiseColorInfo[] {
  return NOISE_COLORS.map((color) => ({
    color,
    slopeDbPerOct: NOISE_SLOPE_DB_PER_OCT[color],
    dbAt250Hz: computeTheoreticalSlopeDb(color, 250, SPECTRUM_REF_HZ),
    dbAt1kHz: computeTheoreticalSlopeDb(color, 1000, SPECTRUM_REF_HZ),
    dbAt4kHz: computeTheoreticalSlopeDb(color, 4000, SPECTRUM_REF_HZ),
  }));
}

export function freqToLogX(
  freqHz: number,
  left: number,
  plotWidth: number,
  minHz: number = SPECTRUM_MIN_HZ,
  maxHz: number = SPECTRUM_MAX_HZ,
): number {
  const safeF = clamp(freqHz, minHz, maxHz);
  const ratio = Math.log10(safeF / minHz) / Math.log10(maxHz / minHz);
  return left + ratio * plotWidth;
}

export function buildSpectrumChartPoints(params: SpectrumCurveParams): SpectrumPoint[] {
  const padLeft = params.padLeft ?? 44;
  const padRight = params.padRight ?? 16;
  const padTop = params.padTop ?? 16;
  const padBottom = params.padBottom ?? 28;
  const minHz = params.minHz ?? SPECTRUM_MIN_HZ;
  const maxHz = params.maxHz ?? SPECTRUM_MAX_HZ;
  const minDb = params.minDb ?? -30;
  const maxDb = params.maxDb ?? 30;
  const pointCount = Math.max(16, Math.floor(params.pointCount ?? 96));
  const refHz = params.refHz ?? SPECTRUM_REF_HZ;

  const plotW = Math.max(1, params.width - padLeft - padRight);
  const plotH = Math.max(1, params.height - padTop - padBottom);
  const logSpan = Math.log10(maxHz / minHz);
  const dbSpan = maxDb - minDb;

  const mapDbToY = (db: number): number => {
    const clamped = clamp(db, minDb, maxDb);
    return padTop + ((maxDb - clamped) / dbSpan) * plotH;
  };

  const points: SpectrumPoint[] = [];
  for (let i = 0; i < pointCount; i++) {
    const t = i / (pointCount - 1);
    const hz = minHz * Math.pow(10, t * logSpan);
    const rawDb =
      params.mode === 'mix'
        ? computeMixSpectrumDb(params.mix, hz, refHz)
        : computeTheoreticalSlopeDb(params.color, hz, refHz);
    const filterDb = computeFilterMagnitudeDb(hz, params.highPassHz, params.lowPassHz);
    const filteredDb = rawDb + filterDb;

    points.push({
      hz,
      x: padLeft + t * plotW,
      yRaw: mapDbToY(rawDb),
      yFiltered: mapDbToY(filteredDb),
      rawDb,
      filteredDb,
    });
  }
  return points;
}

export function pointsToSvgPath(points: ReadonlyArray<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    path += ` L ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)}`;
  }
  return path;
}

/** Smooth raised-cosine fade-out multiplier during the final fade window of a sleep timer. */
export function computeFadeOutGain(remainingSec: number, fadeWindowSec: number): number {
  if (remainingSec <= 0) return 0;
  if (fadeWindowSec <= 0 || remainingSec >= fadeWindowSec) return 1;
  const ratio = clamp(remainingSec / fadeWindowSec, 0, 1);
  return 0.5 - 0.5 * Math.cos(Math.PI * ratio);
}

export function formatTimerClock(remainingSec: number): string {
  const safe = Math.max(0, Math.ceil(remainingSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function computeEffectiveMixWeights(
  mode: NoiseMode,
  color: NoiseColor,
  mix: MixWeights,
): { white: number; pink: number; brown: number; hasSignal: boolean } {
  if (mode === 'single') {
    return { white: 0, pink: 0, brown: 0, hasSignal: true };
  }
  const w = clampLevelPct(mix.white);
  const p = clampLevelPct(mix.pink);
  const b = clampLevelPct(mix.brown);
  return { white: w, pink: p, brown: b, hasSignal: w + p + b > 0 };
}

export function computeEffectiveSlopeLabelValue(mode: NoiseMode, color: NoiseColor, mix: MixWeights): number {
  if (mode === 'single') {
    return NOISE_SLOPE_DB_PER_OCT[color];
  }
  const dbLow = computeMixSpectrumDb(mix, 500, SPECTRUM_REF_HZ);
  const dbHigh = computeMixSpectrumDb(mix, 2000, SPECTRUM_REF_HZ);
  return (dbHigh - dbLow) / 2;
}
