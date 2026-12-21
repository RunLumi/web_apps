export const DEMO_SAMPLE_RATE = 44100;
export const DEMO_DURATION_SEC = 6.0;
export const MAX_FILE_BYTES = 120 * 1024 * 1024;
export const DEFAULT_WAVEFORM_BUCKETS = 260;
export const MIN_SELECTION_SEC = 0.05;
export const MAX_CROSSFADE_MS = 150;
export const MAX_MICRO_FADE_MS = 2000;
export const ZERO_CROSSING_SEARCH_MS = 25;
export const PEAK_NORMALIZE_TARGET_DB = -1.0;
export const MIN_NORMALIZE_TARGET_DB = -18.0;
export const MAX_NORMALIZE_TARGET_DB = 0.0;

export const TRIM_MODE_IDS = ['keep', 'cut'] as const;
export type TrimMode = (typeof TRIM_MODE_IDS)[number];
export type BitDepth = 16 | 24;

export type TrimConfig = {
  mode: TrimMode;
  startSec: number;
  endSec: number;
  crossfadeMs: number;
  fadeInMs: number;
  fadeOutMs: number;
  normalizeEnabled: boolean;
  normalizeTargetDb: number;
  bitDepth: BitDepth;
  ditherEnabled: boolean;
};

export type ValidationErrorCode =
  | 'invalid_range'
  | 'selection_too_short'
  | 'cut_removes_all'
  | 'invalid_mode'
  | 'invalid_crossfade'
  | 'invalid_fade_in'
  | 'invalid_fade_out'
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

export type ZeroCrossingSnapResult = {
  startSec: number;
  endSec: number;
  startFrame: number;
  endFrame: number;
  startDeltaMs: number;
  endDeltaMs: number;
};

export type ProcessedTrimAudio = {
  sampleRate: number;
  mode: TrimMode;
  sourceFrameCount: number;
  sourceDurationSec: number;
  startFrame: number;
  endFrame: number;
  spliceFrame: number | null;
  crossfadeFrames: number;
  fadeInFrames: number;
  fadeOutFrames: number;
  appliedGainDb: number;
  removedDurationSec: number;
  selectionChannels: Float32Array[];
  processedChannels: Float32Array[];
  beforeMetrics: AudioMetrics;
  afterMetrics: AudioMetrics;
  sourceWaveform: WaveformBucket[];
  resultWaveform: WaveformBucket[];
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

export function isTrimMode(value: string): value is TrimMode {
  return value === 'keep' || value === 'cut';
}

/**
 * Formats seconds as mm:ss.mmm with fixed millisecond precision.
 */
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

/**
 * Parses mm:ss.mmm, m:ss, ss.mmm, or plain seconds into a non-negative number of seconds.
 * Returns null if the string is malformed or negative.
 */
export function parseTimestampMs(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.includes(':')) {
    const parts = trimmed.split(':');
    if (parts.length !== 2) return null;
    const minStr = parts[0].trim();
    const secStr = parts[1].trim();
    if (!/^\d+$/.test(minStr) || !/^\d+(\.\d+)?$/.test(secStr)) return null;
    const mins = Number(minStr);
    const secs = Number(secStr);
    if (!Number.isFinite(mins) || !Number.isFinite(secs) || secs >= 60) return null;
    return mins * 60 + secs;
  }

  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const val = Number(trimmed);
  if (!Number.isFinite(val) || val < 0) return null;
  return val;
}

export function createDefaultConfig(sourceDurationSec = DEMO_DURATION_SEC): TrimConfig {
  const dur =
    Number.isFinite(sourceDurationSec) && sourceDurationSec > 0
      ? sourceDurationSec
      : DEMO_DURATION_SEC;
  const startSec = Math.round(dur * 0.2 * 1000) / 1000;
  const endSec = Math.round(dur * 0.8 * 1000) / 1000;
  return {
    mode: 'keep',
    startSec,
    endSec: Math.max(Math.min(dur, startSec + MIN_SELECTION_SEC), endSec),
    crossfadeMs: 25,
    fadeInMs: 15,
    fadeOutMs: 25,
    normalizeEnabled: false,
    normalizeTargetDb: PEAK_NORMALIZE_TARGET_DB,
    bitDepth: 16,
    ditherEnabled: true,
  };
}

export function validateTrimConfig(
  config: TrimConfig,
  sourceDurationSec: number,
): ValidationResult {
  if (!isTrimMode(config.mode)) {
    return { ok: false, error: 'invalid_mode' };
  }

  if (!Number.isFinite(sourceDurationSec) || sourceDurationSec <= 0) {
    return { ok: false, error: 'invalid_range' };
  }

  if (
    !Number.isFinite(config.startSec) ||
    !Number.isFinite(config.endSec) ||
    config.startSec < -1e-6 ||
    config.endSec > sourceDurationSec + 1e-3 ||
    config.endSec <= config.startSec
  ) {
    return { ok: false, error: 'invalid_range' };
  }

  const selectionDur = config.endSec - config.startSec;
  if (selectionDur < MIN_SELECTION_SEC - 1e-6) {
    return { ok: false, error: 'selection_too_short' };
  }

  if (config.mode === 'cut') {
    const remainingDur = sourceDurationSec - selectionDur;
    if (remainingDur < MIN_SELECTION_SEC - 1e-6) {
      return { ok: false, error: 'cut_removes_all' };
    }
  }

  if (
    !Number.isFinite(config.crossfadeMs) ||
    config.crossfadeMs < -1e-6 ||
    config.crossfadeMs > MAX_CROSSFADE_MS + 1e-6
  ) {
    return { ok: false, error: 'invalid_crossfade' };
  }

  if (
    !Number.isFinite(config.fadeInMs) ||
    config.fadeInMs < -1e-6 ||
    config.fadeInMs > MAX_MICRO_FADE_MS + 1e-6
  ) {
    return { ok: false, error: 'invalid_fade_in' };
  }

  if (
    !Number.isFinite(config.fadeOutMs) ||
    config.fadeOutMs < -1e-6 ||
    config.fadeOutMs > MAX_MICRO_FADE_MS + 1e-6
  ) {
    return { ok: false, error: 'invalid_fade_out' };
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
 * Generates a deterministic 6.0-second stereo melodic demo clip (4-bar progression:
 * Cmaj7 -> Am7 -> Fmaj7 -> G7) with clear phrase boundaries and warm transients
 * so trimming, cutting out, and crossfade splicing are immediately audible.
 */
export function generateDemoMelodyTrack(
  sampleRate = DEMO_SAMPLE_RATE,
  durationSec = DEMO_DURATION_SEC,
): { channels: Float32Array[]; sampleRate: number } {
  const sr = Math.max(8000, Math.floor(sampleRate));
  const frameCount = Math.max(1, Math.round(sr * durationSec));
  const left = new Float32Array(frameCount);
  const right = new Float32Array(frameCount);

  // 4 chords x 1.5 s each (total 6.0 s)
  const chords: readonly (readonly number[])[] = [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 349.23], // G7
  ];
  const bassNotes: readonly number[] = [130.81, 110.0, 87.31, 98.0];
  const arpStepSec = 0.375; // 4 eighth-note bell plucks per 1.5s chord
  const chordDurSec = durationSec / chords.length;

  let rawPeak = 0;

  for (let i = 0; i < frameCount; i++) {
    const t = i / sr;
    const chordIdx = Math.min(chords.length - 1, Math.floor(t / chordDurSec));
    const localT = t - chordIdx * chordDurSec;
    const chord = chords[chordIdx];
    const bassFreq = bassNotes[chordIdx];

    // Gentle rhythmic pad envelope inside each chord
    const padAttack = Math.min(1, localT / 0.04);
    const padBody = 0.72 + 0.28 * Math.cos(2 * Math.PI * (localT / chordDurSec) * 0.5);
    const padEnv = padAttack * padBody;

    let padL = 0;
    let padR = 0;
    for (let v = 0; v < chord.length; v++) {
      const f = chord[v];
      const detune = (v - 1.5) * 0.35;
      const w = v === 0 ? 0.28 : 0.19;
      padL += Math.sin(2 * Math.PI * (f - detune) * t + v * 0.4) * w;
      padR += Math.sin(2 * Math.PI * (f + detune) * t + v * 0.9) * w;
    }

    // Plucked melodic arpeggio bell note
    const stepIdx = Math.floor(localT / arpStepSec);
    const noteLocalT = localT - stepIdx * arpStepSec;
    const arpFreq = chord[stepIdx % chord.length] * 2;
    const bellEnv = Math.exp(-noteLocalT * 8.5) * Math.min(1, noteLocalT / 0.004);
    const pan = stepIdx % 2 === 0 ? 0.32 : 0.68;
    const bell =
      (Math.sin(2 * Math.PI * arpFreq * t) + 0.25 * Math.sin(2 * Math.PI * arpFreq * 2 * t)) *
      0.34 *
      bellEnv;

    // Warm bass pedal with subtle pluck
    const bassEnv = 0.68 + 0.32 * Math.exp(-localT * 5.0);
    const bass =
      (0.3 * Math.sin(2 * Math.PI * bassFreq * t) +
        0.08 * Math.sin(2 * Math.PI * bassFreq * 2 * t)) *
      bassEnv;

    const sampleL = padL * padEnv + bell * (1 - pan) + bass;
    const sampleR = padR * padEnv + bell * pan + bass;

    left[i] = sampleL;
    right[i] = sampleR;

    const absL = Math.abs(sampleL);
    const absR = Math.abs(sampleR);
    if (absL > rawPeak) rawPeak = absL;
    if (absR > rawPeak) rawPeak = absR;
  }

  // Scale cleanly to -3.0 dBFS peak so normalize (-1.0 dBFS) adds exactly +2.0 dB
  const targetPeak = dbToLinear(-3.0);
  const scale = rawPeak > 0 ? targetPeak / rawPeak : 1;
  for (let i = 0; i < frameCount; i++) {
    left[i] *= scale;
    right[i] *= scale;
  }

  return { channels: [left, right], sampleRate: sr };
}

function monoSampleAt(channels: readonly Float32Array[], frameIdx: number): number {
  let sum = 0;
  for (let c = 0; c < channels.length; c++) {
    sum += channels[c][frameIdx];
  }
  return channels.length > 0 ? sum / channels.length : 0;
}

/**
 * Finds the nearest sample zero-crossing frame within +/- searchRadiusFrames of targetFrame
 * on the mono-summed signal to minimize audible edit clicks.
 */
export function findNearestZeroCrossingFrame(
  channels: readonly Float32Array[],
  targetFrame: number,
  searchRadiusFrames: number,
): number {
  if (channels.length === 0 || channels[0].length === 0) return 0;
  const frameCount = channels[0].length;
  const clampedTarget = clamp(Math.round(targetFrame), 0, frameCount - 1);
  const radius = Math.max(0, Math.floor(searchRadiusFrames));
  if (radius === 0 || frameCount < 2) return clampedTarget;

  const lo = Math.max(0, clampedTarget - radius);
  const hi = Math.min(frameCount - 1, clampedTarget + radius);

  let bestCrossing = -1;
  let bestCrossingDist = Infinity;
  let bestCrossingAmp = Infinity;

  let bestFallback = clampedTarget;
  let bestFallbackAmp = Math.abs(monoSampleAt(channels, clampedTarget));

  let prev = monoSampleAt(channels, lo);
  if (Math.abs(prev) < bestFallbackAmp) {
    bestFallbackAmp = Math.abs(prev);
    bestFallback = lo;
  }

  for (let i = lo; i < hi; i++) {
    const curr = monoSampleAt(channels, i + 1);
    const absCurr = Math.abs(curr);
    if (absCurr < bestFallbackAmp) {
      bestFallbackAmp = absCurr;
      bestFallback = i + 1;
    }

    const crossesZero =
      (prev <= 0 && curr >= 0) || (prev >= 0 && curr <= 0);
    if (crossesZero) {
      const candidate = Math.abs(prev) <= absCurr ? i : i + 1;
      const candidateAmp = Math.min(Math.abs(prev), absCurr);
      const dist = Math.abs(candidate - clampedTarget);
      if (
        dist < bestCrossingDist ||
        (dist === bestCrossingDist && candidateAmp < bestCrossingAmp)
      ) {
        bestCrossing = candidate;
        bestCrossingDist = dist;
        bestCrossingAmp = candidateAmp;
      }
    }
    prev = curr;
  }

  return bestCrossing !== -1 ? bestCrossing : bestFallback;
}

/**
 * Snaps both selection start and end points to nearest zero crossings while
 * preserving the minimum selection length.
 */
export function snapRangeToZeroCrossings(
  channels: readonly Float32Array[],
  sampleRate: number,
  startSec: number,
  endSec: number,
  searchWindowMs = ZERO_CROSSING_SEARCH_MS,
): ZeroCrossingSnapResult {
  if (channels.length === 0 || channels[0].length === 0 || sampleRate <= 0) {
    return {
      startSec: 0,
      endSec: 0,
      startFrame: 0,
      endFrame: 0,
      startDeltaMs: 0,
      endDeltaMs: 0,
    };
  }
  const frameCount = channels[0].length;
  const radiusFrames = Math.max(1, Math.round((searchWindowMs / 1000) * sampleRate));
  const minFrames = Math.max(1, Math.min(frameCount, Math.round(MIN_SELECTION_SEC * sampleRate)));

  const rawStart = clamp(Math.round(startSec * sampleRate), 0, frameCount - 1);
  const rawEnd = clamp(Math.round(endSec * sampleRate), rawStart + 1, frameCount);

  let startFrame = findNearestZeroCrossingFrame(channels, rawStart, radiusFrames);
  let endFrame = findNearestZeroCrossingFrame(
    channels,
    Math.min(rawEnd, frameCount - 1),
    radiusFrames,
  );

  // If the original end was literally EOF, allow keeping EOF cleanly
  if (rawEnd >= frameCount) {
    endFrame = frameCount;
  }

  if (endFrame - startFrame < minFrames) {
    if (startFrame + minFrames <= frameCount) {
      endFrame = startFrame + minFrames;
    } else {
      startFrame = Math.max(0, endFrame - minFrames);
    }
  }

  const snappedStartSec = startFrame / sampleRate;
  const snappedEndSec = endFrame / sampleRate;

  return {
    startSec: snappedStartSec,
    endSec: snappedEndSec,
    startFrame,
    endFrame,
    startDeltaMs: (snappedStartSec - startSec) * 1000,
    endDeltaMs: (snappedEndSec - endSec) * 1000,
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
 * Processes either Keep Selection ([start, end]) or Cut Out / Remove Selection
 * ([0, start] + [end, duration] with equal-power crossfade smoothing at the join),
 * then applies micro fade-in/out and optional peak normalization.
 */
export function processTrimAudio(
  channels: readonly Float32Array[],
  sampleRate: number,
  config: TrimConfig,
  buckets = DEFAULT_WAVEFORM_BUCKETS,
): ProcessedTrimAudio {
  if (channels.length === 0 || channels[0].length === 0) {
    throw new Error('Empty audio buffer');
  }
  const numChannels = channels.length;
  const sourceFrameCount = channels[0].length;
  const sourceDurationSec = sourceFrameCount / sampleRate;

  const startFrame = clamp(Math.round(config.startSec * sampleRate), 0, sourceFrameCount - 1);
  const endFrame = clamp(
    Math.round(config.endSec * sampleRate),
    startFrame + 1,
    sourceFrameCount,
  );
  const selFrames = endFrame - startFrame;

  const selectionChannels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    selectionChannels.push(channels[c].slice(startFrame, endFrame));
  }

  let processedChannels: Float32Array[] = [];
  let spliceFrame: number | null = null;
  let crossfadeFrames = 0;

  if (config.mode === 'keep') {
    for (let c = 0; c < numChannels; c++) {
      processedChannels.push(channels[c].slice(startFrame, endFrame));
    }
  } else {
    const headLen = startFrame;
    const tailLen = sourceFrameCount - endFrame;
    const requestedXf = Math.max(0, Math.round((config.crossfadeMs / 1000) * sampleRate));
    if (headLen > 0 && tailLen > 0) {
      crossfadeFrames = Math.min(requestedXf, headLen, tailLen);
    } else {
      crossfadeFrames = 0;
    }

    const outLen = Math.max(1, headLen + tailLen - crossfadeFrames);
    if (headLen > 0 && tailLen > 0) {
      spliceFrame = headLen - Math.floor(crossfadeFrames / 2);
    }

    for (let c = 0; c < numChannels; c++) {
      const src = channels[c];
      const out = new Float32Array(outLen);

      if (headLen > 0 && tailLen === 0) {
        out.set(src.subarray(0, headLen), 0);
      } else if (headLen === 0 && tailLen > 0) {
        out.set(src.subarray(endFrame, sourceFrameCount), 0);
      } else if (headLen > 0 && tailLen > 0) {
        const preLen = headLen - crossfadeFrames;
        if (preLen > 0) {
          out.set(src.subarray(0, preLen), 0);
        }

        if (crossfadeFrames > 0) {
          for (let k = 0; k < crossfadeFrames; k++) {
            const u = crossfadeFrames > 1 ? k / (crossfadeFrames - 1) : 0.5;
            const gHead = Math.cos((Math.PI * u) / 2);
            const gTail = Math.sin((Math.PI * u) / 2);
            out[preLen + k] = src[preLen + k] * gHead + src[endFrame + k] * gTail;
          }
        }

        const postTailLen = tailLen - crossfadeFrames;
        if (postTailLen > 0) {
          out.set(src.subarray(endFrame + crossfadeFrames, sourceFrameCount), headLen);
        }
      }

      processedChannels.push(out);
    }
  }

  const outFrameCount = processedChannels[0].length;
  const maxMicroFrames = Math.floor(outFrameCount / 2);
  const fadeInFrames = clamp(
    Math.round((config.fadeInMs / 1000) * sampleRate),
    0,
    maxMicroFrames,
  );
  const fadeOutFrames = clamp(
    Math.round((config.fadeOutMs / 1000) * sampleRate),
    0,
    maxMicroFrames,
  );

  // Apply equal-power (quarter-sine) micro fade-in and fade-out to eliminate edge clicks
  if (fadeInFrames > 0 || fadeOutFrames > 0) {
    for (let c = 0; c < numChannels; c++) {
      const arr = processedChannels[c];
      for (let i = 0; i < fadeInFrames; i++) {
        const u = fadeInFrames > 1 ? i / (fadeInFrames - 1) : 0;
        const g = i === 0 ? 0 : Math.sin((Math.PI * u) / 2);
        arr[i] *= g;
      }
      for (let i = 0; i < fadeOutFrames; i++) {
        const idx = outFrameCount - 1 - i;
        const u = fadeOutFrames > 1 ? i / (fadeOutFrames - 1) : 0;
        const g = i === 0 ? 0 : Math.sin((Math.PI * u) / 2);
        arr[idx] *= g;
      }
    }
  }

  let appliedGainDb = 0;
  if (config.normalizeEnabled) {
    let peak = 0;
    for (let c = 0; c < numChannels; c++) {
      const arr = processedChannels[c];
      for (let i = 0; i < outFrameCount; i++) {
        const a = Math.abs(arr[i]);
        if (a > peak) peak = a;
      }
    }
    if (peak > 1e-12) {
      const targetLinear = dbToLinear(config.normalizeTargetDb);
      const scale = targetLinear / peak;
      appliedGainDb = linearToDb(scale);
      for (let c = 0; c < numChannels; c++) {
        const arr = processedChannels[c];
        for (let i = 0; i < outFrameCount; i++) {
          arr[i] *= scale;
        }
      }
    }
  }

  const beforeMetrics = computeAudioMetrics(channels, sampleRate);
  const afterMetrics = computeAudioMetrics(processedChannels, sampleRate);
  const sourceWaveform = downsampleWaveform(channels, buckets);
  const resultWaveform = downsampleWaveform(processedChannels, buckets);
  const removedDurationSec =
    config.mode === 'keep'
      ? Math.max(0, (sourceFrameCount - selFrames) / sampleRate)
      : Math.max(0, (sourceFrameCount - outFrameCount) / sampleRate);

  return {
    sampleRate,
    mode: config.mode,
    sourceFrameCount,
    sourceDurationSec,
    startFrame,
    endFrame,
    spliceFrame,
    crossfadeFrames,
    fadeInFrames,
    fadeOutFrames,
    appliedGainDb,
    removedDurationSec,
    selectionChannels,
    processedChannels,
    beforeMetrics,
    afterMetrics,
    sourceWaveform,
    resultWaveform,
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
