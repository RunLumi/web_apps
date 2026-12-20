export type BeatMode = 'binaural' | 'isochronic' | 'dual';
export type BandId = 'delta' | 'theta' | 'alpha' | 'beta' | 'gamma';
export type IsochronicShape = 'sine' | 'smoothPulse';
export type TimerOptionMin = 0 | 10 | 15 | 20 | 30 | 45 | 60;
export type WavDurationSec = 10 | 20 | 30;

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export type BrainwaveBand = {
  id: BandId;
  minHz: number;
  maxHz: number;
  presetBeatHz: number;
  presetCarrierHz: number;
  presetPinkPct: number;
};

export type BinauralFrequencies = {
  carrierHz: number;
  beatHz: number;
  leftHz: number;
  rightHz: number;
  beatPeriodMs: number;
  band: BandId;
};

export type LoopPlan = {
  sampleRate: number;
  frameCount: number;
  targetDurationSec: number;
  exactDurationSec: number;
  beatCycles: number;
  leftCycles: number;
  rightCycles: number;
  carrierCycles: number;
  actualCarrierHz: number;
  actualLeftHz: number;
  actualRightHz: number;
  actualBeatHz: number;
};

export type SynthesizeOptions = {
  mode: BeatMode;
  carrierHz: number;
  beatHz: number;
  isochronicShape: IsochronicShape;
  isochronicDepthPct: number;
  tonePct: number;
  pinkNoisePct: number;
  volumePct: number;
  sampleRate: number;
  targetDurationSec: number;
  seed?: number;
};

export type SynthesizeResult = {
  left: Float32Array;
  right: Float32Array;
  rms: number;
  peak: number;
  loopPlan: LoopPlan;
};

export type BeatWavOptions = {
  mode: BeatMode;
  carrierHz: number;
  beatHz: number;
  isochronicShape: IsochronicShape;
  isochronicDepthPct: number;
  tonePct: number;
  pinkNoisePct: number;
  volumePct: number;
  durationSec: WavDurationSec;
  sampleRate?: number;
  seed?: number;
};

export type EncodedWav = {
  bytes: Uint8Array;
  frameCount: number;
  durationSec: number;
  byteLength: number;
};

export type WavBuildResult = EncodedWav & {
  sampleRate: number;
  rms: number;
  peak: number;
  loopPlan: LoopPlan;
};

export type WavePreviewParams = {
  mode: BeatMode;
  carrierHz: number;
  beatHz: number;
  isochronicShape: IsochronicShape;
  isochronicDepthPct: number;
  width: number;
  height: number;
  padLeft?: number;
  padRight?: number;
  padTop?: number;
  padBottom?: number;
  pointCount?: number;
};

export type WavePreviewPoint = {
  x: number;
  yLeft: number;
  yRight: number;
  yCombined: number;
  yEnvPos: number;
  yEnvNeg: number;
};

export type WavePreviewData = {
  points: WavePreviewPoint[];
  beatCyclesShown: number;
  windowDurationMs: number;
  trueCarrierRatio: number;
  displayCarrierRatio: number;
  isVisuallyScaled: boolean;
};

export const BRAINWAVE_BANDS: readonly BrainwaveBand[] = [
  {
    id: 'delta',
    minHz: 0.5,
    maxHz: 4,
    presetBeatHz: 2,
    presetCarrierHz: 140,
    presetPinkPct: 20,
  },
  {
    id: 'theta',
    minHz: 4,
    maxHz: 8,
    presetBeatHz: 6,
    presetCarrierHz: 180,
    presetPinkPct: 15,
  },
  {
    id: 'alpha',
    minHz: 8,
    maxHz: 13,
    presetBeatHz: 10,
    presetCarrierHz: 200,
    presetPinkPct: 12,
  },
  {
    id: 'beta',
    minHz: 13,
    maxHz: 30,
    presetBeatHz: 18,
    presetCarrierHz: 240,
    presetPinkPct: 10,
  },
  {
    id: 'gamma',
    minHz: 30,
    maxHz: 50,
    presetBeatHz: 40,
    presetCarrierHz: 320,
    presetPinkPct: 8,
  },
];

export const BEAT_MODES: readonly BeatMode[] = ['binaural', 'isochronic', 'dual'];
export const ISOCHRONIC_SHAPES: readonly IsochronicShape[] = ['smoothPulse', 'sine'];
export const TIMER_OPTIONS_MIN: readonly TimerOptionMin[] = [0, 10, 15, 20, 30, 45, 60];
export const WAV_DURATION_OPTIONS_SEC: readonly WavDurationSec[] = [10, 20, 30];

export const DEFAULT_MODE: BeatMode = 'binaural';
export const DEFAULT_BAND: BandId = 'alpha';
export const DEFAULT_CARRIER_HZ = 200;
export const DEFAULT_BEAT_HZ = 10;
export const DEFAULT_ISOCHRONIC_SHAPE: IsochronicShape = 'smoothPulse';
export const DEFAULT_ISOCHRONIC_DEPTH_PCT = 85;
export const DEFAULT_TONE_PCT = 65;
export const DEFAULT_PINK_NOISE_PCT = 12;
export const DEFAULT_VOLUME_PCT = 35;
export const DEFAULT_TIMER_MIN: TimerOptionMin = 0;
export const DEFAULT_WAV_DURATION_SEC: WavDurationSec = 10;
export const DEFAULT_SAMPLE_RATE = 44100;

export const MIN_CARRIER_HZ = 60;
export const MAX_CARRIER_HZ = 600;
export const MIN_BEAT_HZ = 0.5;
export const MAX_BEAT_HZ = 50;
export const MIN_AUDIBLE_LEFT_HZ = 20;

export const MIN_PCT = 0;
export const MAX_PCT = 100;
export const HIGH_VOLUME_WARNING_PCT = 75;

export const MIN_SAMPLE_RATE = 8000;
export const MAX_SAMPLE_RATE = 96000;
export const MIN_TARGET_DURATION_SEC = 0.5;
export const MAX_TARGET_DURATION_SEC = 120;

export const SOFT_LIMITER_CEILING = 0.89;
export const PINK_TARGET_RMS = 0.22;
export const WAV_HEADER_BYTES = 44;

const MAX_DISPLAY_CARRIER_CYCLES = 18;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampCarrierHz(value: number): number {
  return Math.round(clamp(value, MIN_CARRIER_HZ, MAX_CARRIER_HZ));
}

export function clampBeatHz(value: number): number {
  const clamped = clamp(value, MIN_BEAT_HZ, MAX_BEAT_HZ);
  return Math.round(clamped * 2) / 2;
}

export function clampPct(value: number): number {
  return Math.round(clamp(value, MIN_PCT, MAX_PCT));
}

export function getBandPreset(id: BandId): BrainwaveBand {
  const found = BRAINWAVE_BANDS.find((band) => band.id === id);
  return found ?? BRAINWAVE_BANDS[2];
}

export function classifyBrainwaveBand(beatHz: number): BandId {
  const safe = clamp(beatHz, MIN_BEAT_HZ, MAX_BEAT_HZ);
  if (safe < 4) return 'delta';
  if (safe < 8) return 'theta';
  if (safe < 13) return 'alpha';
  if (safe < 30) return 'beta';
  return 'gamma';
}

export function computeBinauralFrequencies(
  carrierHz: number,
  beatHz: number,
): Result<BinauralFrequencies> {
  if (!Number.isFinite(carrierHz) || carrierHz < MIN_CARRIER_HZ || carrierHz > MAX_CARRIER_HZ) {
    return { ok: false, error: 'invalid_carrier_hz' };
  }
  if (!Number.isFinite(beatHz) || beatHz < MIN_BEAT_HZ || beatHz > MAX_BEAT_HZ) {
    return { ok: false, error: 'invalid_beat_hz' };
  }
  const halfBeat = beatHz / 2;
  const leftHz = carrierHz - halfBeat;
  const rightHz = carrierHz + halfBeat;
  if (leftHz < MIN_AUDIBLE_LEFT_HZ) {
    return { ok: false, error: 'left_frequency_too_low' };
  }
  return {
    ok: true,
    data: {
      carrierHz,
      beatHz,
      leftHz,
      rightHz,
      beatPeriodMs: 1000 / beatHz,
      band: classifyBrainwaveBand(beatHz),
    },
  };
}

/**
 * Click-free isochronic amplitude modulation envelope strictly bounded in [0, 1].
 * - `sine`: smooth raised sinusoid starting cleanly at trough when phase = 0
 * - `smoothPulse`: cosine-tapered pulse gate with a soft 35% plateau for crisp rhythmic pulses
 */
export function computeIsochronicEnvelope(
  phaseRad: number,
  shape: IsochronicShape,
  depthPct: number,
): number {
  const depth = clampPct(depthPct) / 100;
  const twoPi = Math.PI * 2;
  let wrapped = phaseRad % twoPi;
  if (wrapped < 0) wrapped += twoPi;
  const t = wrapped / twoPi;

  let gate: number;
  if (shape === 'sine') {
    gate = 0.5 * (1 - Math.cos(wrapped));
  } else {
    const riseEnd = 0.15;
    const plateauEnd = 0.5;
    const fallEnd = 0.65;
    if (t < riseEnd) {
      gate = 0.5 - 0.5 * Math.cos(Math.PI * (t / riseEnd));
    } else if (t < plateauEnd) {
      gate = 1;
    } else if (t < fallEnd) {
      gate = 0.5 + 0.5 * Math.cos(Math.PI * ((t - plateauEnd) / (fallEnd - plateauEnd)));
    } else {
      gate = 0;
    }
  }

  return clamp((1 - depth) + depth * gate, 0, 1);
}

/** Generates one exact normalized [0, 1] cycle for Web Audio playbackRate modulation. */
export function buildIsochronicCycleBuffer(
  shape: IsochronicShape,
  length: number = 2048,
): Float32Array {
  const safeLen = Math.max(64, Math.floor(length));
  const out = new Float32Array(safeLen);
  for (let i = 0; i < safeLen; i++) {
    const phase = (2 * Math.PI * i) / safeLen;
    out[i] = computeIsochronicEnvelope(phase, shape, 100);
  }
  return out;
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

export function computeSafeSoftLimit(
  sample: number,
  ceiling: number = SOFT_LIMITER_CEILING,
): number {
  const safeCeiling = clamp(ceiling, 0.1, 0.999);
  if (!Number.isFinite(sample)) return 0;
  return safeCeiling * Math.tanh(sample / safeCeiling);
}

/**
 * Generates a DC-removed, RMS-normalized pink noise (-3 dB/oct) buffer using
 * Paul Kellet's 6-stage approximation with warmup so sample 0 is stationary.
 */
export function generatePinkNoiseChannel(
  frameCount: number,
  seed: number = 1337,
  targetRms: number = PINK_TARGET_RMS,
): Float32Array {
  const count = Math.max(0, Math.floor(frameCount));
  const out = new Float32Array(count);
  if (count === 0) return out;

  const rand = createMulberry32(seed);
  const safeRms = clamp(targetRms, 0.01, 0.6);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let w = 0; w < 256; w++) {
    const white = rand() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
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
    out[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
  }

  let mean = 0;
  for (let i = 0; i < count; i++) {
    mean += out[i];
  }
  mean /= count;
  for (let i = 0; i < count; i++) {
    out[i] -= mean;
  }

  const rms = computeRms(out);
  if (rms > 1e-8) {
    const scale = safeRms / rms;
    for (let i = 0; i < count; i++) {
      out[i] = computeSafeSoftLimit(out[i] * scale, SOFT_LIMITER_CEILING);
    }
    let postMean = 0;
    for (let i = 0; i < count; i++) {
      postMean += out[i];
    }
    postMean /= count;
    for (let i = 0; i < count; i++) {
      out[i] = clamp(out[i] - postMean, -SOFT_LIMITER_CEILING, SOFT_LIMITER_CEILING);
    }
  }

  return out;
}

/** Equal-power sine/cosine loop crossfade folding tail samples onto head samples. */
export function applyLoopCrossfade(extended: Float32Array, fadeFrames: number): Float32Array {
  const safeFade = Math.max(0, Math.floor(fadeFrames));
  const loopFrames = extended.length - safeFade;
  if (loopFrames <= 0) return new Float32Array(0);

  const out = new Float32Array(loopFrames);
  const activeFade = Math.min(safeFade, loopFrames);

  for (let i = 0; i < activeFade; i++) {
    const t = i / activeFade;
    const fadeIn = Math.sin(t * Math.PI * 0.5);
    const fadeOut = Math.cos(t * Math.PI * 0.5);
    out[i] = extended[i] * fadeIn + extended[loopFrames + i] * fadeOut;
  }
  for (let i = activeFade; i < loopFrames; i++) {
    out[i] = extended[i];
  }
  return out;
}

/**
 * Computes an exact integer-cycle stereo loop plan so Left carrier, Right carrier,
 * Isochronic carrier, and Beat modulation envelope all return to phase 0 at loop end.
 */
export function computeLoopPlan(
  carrierHz: number,
  beatHz: number,
  targetDurationSec: number,
  sampleRate: number,
): Result<LoopPlan> {
  const freqRes = computeBinauralFrequencies(carrierHz, beatHz);
  if (!freqRes.ok) return freqRes;

  if (!Number.isFinite(sampleRate) || sampleRate < MIN_SAMPLE_RATE || sampleRate > MAX_SAMPLE_RATE) {
    return { ok: false, error: 'invalid_sample_rate' };
  }
  if (
    !Number.isFinite(targetDurationSec) ||
    targetDurationSec < MIN_TARGET_DURATION_SEC ||
    targetDurationSec > MAX_TARGET_DURATION_SEC
  ) {
    return { ok: false, error: 'invalid_duration' };
  }

  const safeSampleRate = Math.round(sampleRate);
  const beatCycles = Math.max(1, Math.round(targetDurationSec * beatHz));
  const idealDurationSec = beatCycles / beatHz;
  const frameCount = Math.max(64, Math.round(idealDurationSec * safeSampleRate));
  const exactDurationSec = frameCount / safeSampleRate;

  const leftCycles = Math.max(1, Math.round(freqRes.data.leftHz * exactDurationSec));
  const rightCycles = leftCycles + beatCycles;
  const carrierCycles = Math.max(1, Math.round(carrierHz * exactDurationSec));

  return {
    ok: true,
    data: {
      sampleRate: safeSampleRate,
      frameCount,
      targetDurationSec,
      exactDurationSec,
      beatCycles,
      leftCycles,
      rightCycles,
      carrierCycles,
      actualCarrierHz: carrierCycles / exactDurationSec,
      actualLeftHz: leftCycles / exactDurationSec,
      actualRightHz: rightCycles / exactDurationSec,
      actualBeatHz: beatCycles / exactDurationSec,
    },
  };
}

export function synthesizeBeatStereo(options: SynthesizeOptions): Result<SynthesizeResult> {
  const planRes = computeLoopPlan(
    options.carrierHz,
    options.beatHz,
    options.targetDurationSec,
    options.sampleRate,
  );
  if (!planRes.ok) return planRes;

  const plan = planRes.data;
  const frameCount = plan.frameCount;
  const twoPi = Math.PI * 2;

  const toneGain = (clampPct(options.tonePct) / 100) * 0.45;
  const pinkGain = clampPct(options.pinkNoisePct) / 100;
  const masterGain = clampPct(options.volumePct) / 100;

  const needPink = pinkGain > 0;
  let pinkL: Float32Array | null = null;
  let pinkR: Float32Array | null = null;
  if (needPink) {
    const fadeFrames = Math.min(Math.floor(frameCount * 0.12), Math.floor(plan.sampleRate * 0.4));
    const seed = options.seed ?? 2026;
    const rawL = generatePinkNoiseChannel(frameCount + fadeFrames, seed, PINK_TARGET_RMS);
    const rawR = generatePinkNoiseChannel(frameCount + fadeFrames, seed + 7919, PINK_TARGET_RMS);
    pinkL = applyLoopCrossfade(rawL, fadeFrames);
    pinkR = applyLoopCrossfade(rawR, fadeFrames);
  }

  const left = new Float32Array(frameCount);
  const right = new Float32Array(frameCount);
  const dualScale = Math.SQRT1_2;

  for (let i = 0; i < frameCount; i++) {
    const tNorm = i / frameCount;
    let toneL = 0;
    let toneR = 0;

    if (options.mode === 'binaural' || options.mode === 'dual') {
      const bL = Math.sin(twoPi * plan.leftCycles * tNorm);
      const bR = Math.sin(twoPi * plan.rightCycles * tNorm);
      const scale = options.mode === 'dual' ? dualScale : 1;
      toneL += bL * scale;
      toneR += bR * scale;
    }

    if (options.mode === 'isochronic' || options.mode === 'dual') {
      const env = computeIsochronicEnvelope(
        twoPi * plan.beatCycles * tNorm,
        options.isochronicShape,
        options.isochronicDepthPct,
      );
      const iso = Math.sin(twoPi * plan.carrierCycles * tNorm) * env;
      const scale = options.mode === 'dual' ? dualScale : 1;
      toneL += iso * scale;
      toneR += iso * scale;
    }

    const noiseL = pinkL ? pinkL[i] * pinkGain : 0;
    const noiseR = pinkR ? pinkR[i] * pinkGain : 0;

    left[i] = computeSafeSoftLimit((toneL * toneGain + noiseL) * masterGain, SOFT_LIMITER_CEILING);
    right[i] = computeSafeSoftLimit((toneR * toneGain + noiseR) * masterGain, SOFT_LIMITER_CEILING);
  }

  const rms = (computeRms(left) + computeRms(right)) * 0.5;
  const peak = Math.max(computePeak(left), computePeak(right));
  return { ok: true, data: { left, right, rms, peak, loopPlan: plan } };
}

export function computeStereoWavByteLength(frameCount: number): number {
  const safeFrames = Math.max(0, Math.floor(frameCount));
  return WAV_HEADER_BYTES + safeFrames * 4;
}

export function encodeStereoWav16(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
): Result<EncodedWav> {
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
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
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

export function buildBeatWav(options: BeatWavOptions): Result<WavBuildResult> {
  const sampleRate = Math.round(options.sampleRate ?? DEFAULT_SAMPLE_RATE);
  if (!WAV_DURATION_OPTIONS_SEC.includes(options.durationSec)) {
    return { ok: false, error: 'invalid_duration' };
  }

  const synth = synthesizeBeatStereo({
    mode: options.mode,
    carrierHz: options.carrierHz,
    beatHz: options.beatHz,
    isochronicShape: options.isochronicShape,
    isochronicDepthPct: options.isochronicDepthPct,
    tonePct: options.tonePct,
    pinkNoisePct: options.pinkNoisePct,
    volumePct: options.volumePct,
    sampleRate,
    targetDurationSec: options.durationSec,
    seed: options.seed ?? 2026,
  });
  if (!synth.ok) return synth;

  const encoded = encodeStereoWav16(synth.data.left, synth.data.right, sampleRate);
  if (!encoded.ok) return encoded;

  return {
    ok: true,
    data: {
      bytes: encoded.data.bytes,
      frameCount: encoded.data.frameCount,
      durationSec: encoded.data.durationSec,
      byteLength: encoded.data.byteLength,
      sampleRate,
      rms: synth.data.rms,
      peak: synth.data.peak,
      loopPlan: synth.data.loopPlan,
    },
  };
}

export function formatBeatWavFilename(
  mode: BeatMode,
  band: BandId,
  beatHz: number,
  durationSec: number,
): string {
  const hzLabel = Number.isInteger(beatHz) ? `${beatHz}hz` : `${String(beatHz).replace('.', 'p')}hz`;
  return `lumi-${mode}-${band}-${hzLabel}-${Math.round(durationSec)}s-loop.wav`;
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

/**
 * Generates clean SVG preview curves showing Left wave, Right wave,
 * perceived beat interference, and upper/lower beat envelope across 2 beat cycles.
 */
export function buildWavePreviewData(params: WavePreviewParams): WavePreviewData {
  const padLeft = params.padLeft ?? 38;
  const padRight = params.padRight ?? 14;
  const padTop = params.padTop ?? 18;
  const padBottom = params.padBottom ?? 26;
  const pointCount = Math.max(120, Math.floor(params.pointCount ?? 360));

  const plotW = Math.max(1, params.width - padLeft - padRight);
  const plotH = Math.max(1, params.height - padTop - padBottom);
  const midY = padTop + plotH * 0.5;
  const ampY = plotH * 0.42;

  const beatHz = clamp(params.beatHz, MIN_BEAT_HZ, MAX_BEAT_HZ);
  const carrierHz = clamp(params.carrierHz, MIN_CARRIER_HZ, MAX_CARRIER_HZ);
  const beatCyclesShown = 2;
  const windowDurationMs = (beatCyclesShown * 1000) / beatHz;

  const trueCarrierRatio = carrierHz / beatHz;
  const isVisuallyScaled = trueCarrierRatio > MAX_DISPLAY_CARRIER_CYCLES;
  const displayCarrierRatio = isVisuallyScaled ? MAX_DISPLAY_CARRIER_CYCLES : trueCarrierRatio;

  const twoPi = Math.PI * 2;
  const points: WavePreviewPoint[] = [];

  for (let i = 0; i < pointCount; i++) {
    const u = i / (pointCount - 1);
    const beatPhase = twoPi * beatCyclesShown * u;
    const carrierPhase = twoPi * displayCarrierRatio * beatCyclesShown * u;

    const leftWave = Math.sin(carrierPhase - beatPhase * 0.5);
    const rightWave = Math.sin(carrierPhase + beatPhase * 0.5);
    const binauralSum = 0.5 * (leftWave + rightWave);
    const binauralEnv = Math.abs(Math.cos(beatPhase * 0.5));

    const isoEnv = computeIsochronicEnvelope(
      beatPhase,
      params.isochronicShape,
      params.isochronicDepthPct,
    );
    const isoWave = Math.sin(carrierPhase) * isoEnv;

    let combined: number;
    let envelope: number;
    if (params.mode === 'binaural') {
      combined = binauralSum;
      envelope = binauralEnv;
    } else if (params.mode === 'isochronic') {
      combined = isoWave;
      envelope = isoEnv;
    } else {
      combined = 0.5 * binauralSum + 0.5 * isoWave;
      envelope = 0.5 * binauralEnv + 0.5 * isoEnv;
    }

    const x = padLeft + u * plotW;
    points.push({
      x,
      yLeft: midY - leftWave * ampY * 0.85,
      yRight: midY - rightWave * ampY * 0.85,
      yCombined: midY - combined * ampY,
      yEnvPos: midY - envelope * ampY,
      yEnvNeg: midY + envelope * ampY,
    });
  }

  return {
    points,
    beatCyclesShown,
    windowDurationMs,
    trueCarrierRatio,
    displayCarrierRatio,
    isVisuallyScaled,
  };
}

export function pointsToSvgPath(points: ReadonlyArray<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    path += ` L ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)}`;
  }
  return path;
}
