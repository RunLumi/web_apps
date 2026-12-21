export const DEFAULT_SAMPLE_RATE = 44100;
export const ALLOWED_SAMPLE_RATES = [44100, 48000] as const;
export const ALLOWED_CHANNEL_MODES = ['stereo', 'mono'] as const;
export const ALLOWED_TRANSITION_MODES = ['gap', 'crossfade'] as const;
export const ALLOWED_BIT_DEPTHS = [16, 24] as const;

export const MAX_FILE_BYTES = 120 * 1024 * 1024;
export const MAX_TRACKS = 32;
export const MIN_GAIN_DB = -12;
export const MAX_GAIN_DB = 12;
export const MIN_GAP_SEC = 0;
export const MAX_GAP_SEC = 5;
export const MIN_CROSSFADE_SEC = 0;
export const MAX_CROSSFADE_SEC = 3;
export const PEAK_NORMALIZE_TARGET_DB = -1.0;
export const DEFAULT_EDGE_FADE_SEC = 0.08;
export const DEFAULT_MASTER_WAVEFORM_BUCKETS = 280;
export const DEFAULT_TRACK_WAVEFORM_BUCKETS = 64;

export const DEMO_STEM_SPECS = [
  { id: 'demo-intro-chime', key: 'introChime', durationSec: 1.8 },
  { id: 'demo-warm-pad', key: 'warmPad', durationSec: 2.4 },
  { id: 'demo-outro-chord', key: 'outroChord', durationSec: 1.8 },
] as const;

export type SampleRateOption = (typeof ALLOWED_SAMPLE_RATES)[number];
export type ChannelMode = (typeof ALLOWED_CHANNEL_MODES)[number];
export type TransitionMode = (typeof ALLOWED_TRANSITION_MODES)[number];
export type BitDepth = (typeof ALLOWED_BIT_DEPTHS)[number];

export type AudioTrackInput = {
  id: string;
  name: string;
  kind: 'demo' | 'file';
  channels: Float32Array[];
  sampleRate: number;
  gainDb: number;
  muted: boolean;
  fadeEdges: boolean;
  colorIndex: number;
};

export type MergeConfig = {
  transitionMode: TransitionMode;
  gapSec: number;
  crossfadeSec: number;
  outputSampleRate: SampleRateOption;
  channelMode: ChannelMode;
  normalizeEnabled: boolean;
  normalizeTargetDb: number;
  bitDepth: BitDepth;
  ditherEnabled: boolean;
};

export type ValidationErrorCode =
  | 'no_tracks'
  | 'all_muted'
  | 'too_many_tracks'
  | 'invalid_transition_mode'
  | 'invalid_gap'
  | 'invalid_crossfade'
  | 'invalid_sample_rate'
  | 'invalid_channel_mode'
  | 'invalid_bit_depth'
  | 'invalid_track_gain'
  | 'invalid_track_buffer';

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

export type TrackPlacement = {
  trackId: string;
  name: string;
  colorIndex: number;
  orderIndex: number;
  startFrame: number;
  endFrame: number;
  frameCount: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  gainDb: number;
  fadeEdges: boolean;
  sourceSampleRate: number;
  sourceChannels: number;
  resampled: boolean;
  waveform: WaveformBucket[];
};

export type GapZone = {
  fromTrackId: string;
  toTrackId: string;
  startFrame: number;
  endFrame: number;
  startSec: number;
  endSec: number;
  durationSec: number;
};

export type OverlapZone = {
  fromTrackId: string;
  toTrackId: string;
  startFrame: number;
  endFrame: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  clamped: boolean;
};

export type MergedAudioResult = {
  sampleRate: SampleRateOption;
  channelCount: 1 | 2;
  totalFrames: number;
  totalDurationSec: number;
  mergedChannels: Float32Array[];
  placements: TrackPlacement[];
  gaps: GapZone[];
  overlaps: OverlapZone[];
  beforeMetrics: AudioMetrics;
  afterMetrics: AudioMetrics;
  appliedGainDb: number;
  masterWaveform: WaveformBucket[];
  activeTrackCount: number;
  mutedTrackCount: number;
  resampledTrackCount: number;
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

export function formatDurationSec(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe - mins * 60;
  const secStr = secs < 10 ? `0${secs.toFixed(2)}` : secs.toFixed(2);
  return `${mins}:${secStr}`;
}

export function createDefaultMergeConfig(): MergeConfig {
  return {
    transitionMode: 'crossfade',
    gapSec: 0.5,
    crossfadeSec: 0.6,
    outputSampleRate: 44100,
    channelMode: 'stereo',
    normalizeEnabled: false,
    normalizeTargetDb: PEAK_NORMALIZE_TARGET_DB,
    bitDepth: 16,
    ditherEnabled: true,
  };
}

export function isSampleRateOption(value: number): value is SampleRateOption {
  return value === 44100 || value === 48000;
}

export function isChannelMode(value: string): value is ChannelMode {
  return value === 'stereo' || value === 'mono';
}

export function isTransitionMode(value: string): value is TransitionMode {
  return value === 'gap' || value === 'crossfade';
}

export function isBitDepth(value: number): value is BitDepth {
  return value === 16 || value === 24;
}

export function validateMergeConfig(
  tracks: readonly AudioTrackInput[],
  config: MergeConfig,
): ValidationResult {
  if (tracks.length === 0) {
    return { ok: false, error: 'no_tracks' };
  }
  if (tracks.length > MAX_TRACKS) {
    return { ok: false, error: 'too_many_tracks' };
  }
  if (!isTransitionMode(config.transitionMode)) {
    return { ok: false, error: 'invalid_transition_mode' };
  }
  if (!Number.isFinite(config.gapSec) || config.gapSec < MIN_GAP_SEC - 1e-6 || config.gapSec > MAX_GAP_SEC + 1e-6) {
    return { ok: false, error: 'invalid_gap' };
  }
  if (
    !Number.isFinite(config.crossfadeSec) ||
    config.crossfadeSec < MIN_CROSSFADE_SEC - 1e-6 ||
    config.crossfadeSec > MAX_CROSSFADE_SEC + 1e-6
  ) {
    return { ok: false, error: 'invalid_crossfade' };
  }
  if (!isSampleRateOption(config.outputSampleRate)) {
    return { ok: false, error: 'invalid_sample_rate' };
  }
  if (!isChannelMode(config.channelMode)) {
    return { ok: false, error: 'invalid_channel_mode' };
  }
  if (!isBitDepth(config.bitDepth)) {
    return { ok: false, error: 'invalid_bit_depth' };
  }

  for (const track of tracks) {
    if (track.channels.length === 0 || track.channels[0].length === 0 || !Number.isFinite(track.sampleRate) || track.sampleRate <= 0) {
      return { ok: false, error: 'invalid_track_buffer' };
    }
    if (!Number.isFinite(track.gainDb) || track.gainDb < MIN_GAIN_DB - 1e-6 || track.gainDb > MAX_GAIN_DB + 1e-6) {
      return { ok: false, error: 'invalid_track_gain' };
    }
  }

  const activeTracks: AudioTrackInput[] = [...tracks].filter((t) => !t.muted);
  if (activeTracks.length === 0) {
    return { ok: false, error: 'all_muted' };
  }

  return { ok: true };
}

/**
 * Pure immutable track reordering helper.
 */
export function moveTrack(
  tracks: readonly AudioTrackInput[],
  index: number,
  direction: 'up' | 'down',
): AudioTrackInput[] {
  const target = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || index >= tracks.length || target < 0 || target >= tracks.length) {
    return [...tracks];
  }
  const next = [...tracks];
  const temp = next[index];
  next[index] = next[target];
  next[target] = temp;
  return next;
}

/**
 * Pure immutable reverse helper.
 */
export function reverseTrackList(tracks: readonly AudioTrackInput[]): AudioTrackInput[] {
  return [...tracks].reverse();
}

/**
 * Linear interpolation resampler converting a single mono channel from srcRate to dstRate.
 */
export function resampleChannelLinear(
  source: Float32Array,
  srcRate: number,
  dstRate: number,
): Float32Array {
  const srcLen = source.length;
  if (srcLen === 0 || srcRate <= 0 || dstRate <= 0) {
    return new Float32Array(0);
  }
  if (srcRate === dstRate) {
    return new Float32Array(source);
  }

  const ratio = srcRate / dstRate;
  const dstLen = Math.max(1, Math.round((srcLen * dstRate) / srcRate));
  const out = new Float32Array(dstLen);
  const lastIdx = srcLen - 1;

  for (let i = 0; i < dstLen; i++) {
    const srcPos = i * ratio;
    const idx0 = Math.min(lastIdx, Math.floor(srcPos));
    const idx1 = Math.min(lastIdx, idx0 + 1);
    const frac = srcPos - idx0;
    out[i] = source[idx0] + (source[idx1] - source[idx0]) * frac;
  }

  return out;
}

/**
 * Unifies arbitrary channel layouts (1, 2, or multi-channel) into mono (1) or stereo (2).
 */
export function unifyChannels(
  channels: readonly Float32Array[],
  targetMode: ChannelMode,
): Float32Array[] {
  if (channels.length === 0) {
    return targetMode === 'mono' ? [new Float32Array(0)] : [new Float32Array(0), new Float32Array(0)];
  }
  const frameCount = channels[0].length;
  const srcCount = channels.length;

  if (targetMode === 'mono') {
    const mono = new Float32Array(frameCount);
    const inv = 1 / srcCount;
    for (let i = 0; i < frameCount; i++) {
      let sum = 0;
      for (let c = 0; c < srcCount; c++) {
        sum += channels[c][i] ?? 0;
      }
      mono[i] = sum * inv;
    }
    return [mono];
  }

  // targetMode === 'stereo'
  if (srcCount === 1) {
    return [new Float32Array(channels[0]), new Float32Array(channels[0])];
  }
  if (srcCount === 2) {
    return [new Float32Array(channels[0]), new Float32Array(channels[1])];
  }

  // Multi-channel fold-down to stereo: even indices lean L, odd lean R
  const left = new Float32Array(frameCount);
  const right = new Float32Array(frameCount);
  let wL = 0;
  let wR = 0;
  for (let c = 0; c < srcCount; c++) {
    if (c === 0) wL += 1;
    else if (c === 1) wR += 1;
    else if (c % 2 === 0) {
      wL += 0.7;
      wR += 0.3;
    } else {
      wL += 0.3;
      wR += 0.7;
    }
  }
  const normL = wL > 0 ? 1 / wL : 1;
  const normR = wR > 0 ? 1 / wR : 1;

  for (let i = 0; i < frameCount; i++) {
    let sumL = 0;
    let sumR = 0;
    for (let c = 0; c < srcCount; c++) {
      const s = channels[c][i] ?? 0;
      if (c === 0) sumL += s;
      else if (c === 1) sumR += s;
      else if (c % 2 === 0) {
        sumL += s * 0.7;
        sumR += s * 0.3;
      } else {
        sumL += s * 0.3;
        sumR += s * 0.7;
      }
    }
    left[i] = sumL * normL;
    right[i] = sumR * normR;
  }
  return [left, right];
}

/**
 * Evaluates equal-power crossfade gains for progress u in [0, 1].
 * outgoing^2 + incoming^2 === 1.0 everywhere.
 */
export function equalPowerCrossfadeGains(u: number): { outGain: number; inGain: number } {
  const t = clamp(u, 0, 1);
  const angle = (Math.PI * t) / 2;
  return {
    outGain: Math.cos(angle),
    inGain: Math.sin(angle),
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
  buckets = DEFAULT_MASTER_WAVEFORM_BUCKETS,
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
 * Generates 3 musically distinct stereo demo stems (~6.0 seconds combined at 44.1 kHz):
 * 1. Intro Chime (1.8s) — sparkling Cmaj7 harmonic bell arpeggio
 * 2. Warm Pad   (2.4s) — lush detuned analog pad moving Fmaj7 -> G6
 * 3. Outro Chord (1.8s) — resonant resolving Cmaj9 chord with gentle decay
 * Peak scaled cleanly to -3.5 dBFS so Peak Normalize (-1.0 dBFS) delivers a crisp +2.50 dB lift.
 */
export function generateDemoStems(
  names: { introChime: string; warmPad: string; outroChord: string } = {
    introChime: 'Intro Chime',
    warmPad: 'Warm Pad',
    outroChord: 'Outro Chord',
  },
  sampleRate: SampleRateOption = DEFAULT_SAMPLE_RATE,
): AudioTrackInput[] {
  const sr = sampleRate;
  const targetPeak = dbToLinear(-3.5);

  const normalizePair = (left: Float32Array, right: Float32Array): [Float32Array, Float32Array] => {
    let peak = 0;
    for (let i = 0; i < left.length; i++) {
      const aL = Math.abs(left[i]);
      const aR = Math.abs(right[i]);
      if (aL > peak) peak = aL;
      if (aR > peak) peak = aR;
    }
    const scale = peak > 1e-12 ? targetPeak / peak : 1;
    for (let i = 0; i < left.length; i++) {
      left[i] *= scale;
      right[i] *= scale;
    }
    return [left, right];
  };

  // 1. Intro Chime (1.8 s): C5, E5, G5, B5 bell arpeggio
  const chimeFrames = Math.round(DEMO_STEM_SPECS[0].durationSec * sr);
  const chimeL = new Float32Array(chimeFrames);
  const chimeR = new Float32Array(chimeFrames);
  const chimeNotes: readonly { freq: number; onset: number; pan: number }[] = [
    { freq: 523.25, onset: 0.0, pan: 0.3 },
    { freq: 659.25, onset: 0.28, pan: 0.65 },
    { freq: 783.99, onset: 0.56, pan: 0.4 },
    { freq: 987.77, onset: 0.84, pan: 0.72 },
  ];
  for (let i = 0; i < chimeFrames; i++) {
    const t = i / sr;
    let sL = 0;
    let sR = 0;
    for (let n = 0; n < chimeNotes.length; n++) {
      const note = chimeNotes[n];
      const dt = t - note.onset;
      if (dt < 0) continue;
      const attack = 1 - Math.exp(-dt * 120);
      const decay = Math.exp(-dt * 3.1);
      const mod = 0.25 * Math.sin(2 * Math.PI * note.freq * 2.0 * dt) * Math.exp(-dt * 6.5);
      const bell = (Math.sin(2 * Math.PI * note.freq * dt + mod) + 0.28 * Math.sin(2 * Math.PI * note.freq * 3.0 * dt) * Math.exp(-dt * 5.0)) * attack * decay;
      sL += bell * (1 - note.pan * 0.55);
      sR += bell * (0.45 + note.pan * 0.55);
    }
    chimeL[i] = sL;
    chimeR[i] = sR;
  }

  // 2. Warm Pad (2.4 s): Fmaj7 transitioning smoothly into G6
  const padFrames = Math.round(DEMO_STEM_SPECS[1].durationSec * sr);
  const padL = new Float32Array(padFrames);
  const padR = new Float32Array(padFrames);
  const chordA: readonly number[] = [174.61, 220.0, 261.63, 329.63];
  const chordB: readonly number[] = [196.0, 246.94, 293.66, 329.63];
  for (let i = 0; i < padFrames; i++) {
    const t = i / sr;
    const u = t / DEMO_STEM_SPECS[1].durationSec;
    const blend = clamp((u - 0.35) / 0.3, 0, 1);
    const smoothBlend = 0.5 - 0.5 * Math.cos(Math.PI * blend);
    const swell = 0.78 + 0.22 * Math.sin(2 * Math.PI * 0.75 * t);
    const env = Math.sin(Math.PI * clamp(u, 0, 1)) * 0.2 + 0.8;

    let sumL = 0;
    let sumR = 0;
    for (let v = 0; v < chordA.length; v++) {
      const f = chordA[v] * (1 - smoothBlend) + chordB[v] * smoothBlend;
      const detune = (v - 1.5) * 0.55;
      const oscL = Math.sin(2 * Math.PI * (f - detune) * t + v * 0.4) + 0.22 * Math.sin(2 * Math.PI * 2 * (f - detune) * t);
      const oscR = Math.sin(2 * Math.PI * (f + detune) * t + v * 0.9) + 0.22 * Math.sin(2 * Math.PI * 2 * (f + detune) * t);
      sumL += oscL * 0.25;
      sumR += oscR * 0.25;
    }
    const bass = 0.25 * Math.sin(2 * Math.PI * (87.31 * (1 - smoothBlend) + 98.0 * smoothBlend) * t);
    padL[i] = (sumL + bass) * swell * env;
    padR[i] = (sumR + bass) * swell * env;
  }

  // 3. Outro Chord (1.8 s): Cmaj9 resonant resolution with warm tail
  const outroFrames = Math.round(DEMO_STEM_SPECS[2].durationSec * sr);
  const outroL = new Float32Array(outroFrames);
  const outroR = new Float32Array(outroFrames);
  const outroFreqs: readonly number[] = [130.81, 196.0, 246.94, 293.66, 329.63, 523.25];
  const outroWeights: readonly number[] = [0.34, 0.24, 0.18, 0.16, 0.2, 0.12];
  for (let i = 0; i < outroFrames; i++) {
    const t = i / sr;
    const u = t / DEMO_STEM_SPECS[2].durationSec;
    const attack = 1 - Math.exp(-t * 35);
    const decay = Math.exp(-u * 1.45) * (1 - Math.pow(clamp(u, 0, 1), 6));
    let sumL = 0;
    let sumR = 0;
    for (let v = 0; v < outroFreqs.length; v++) {
      const f = outroFreqs[v];
      const w = outroWeights[v];
      const detune = (v - 2.5) * 0.35;
      const pan = 0.25 + (v / (outroFreqs.length - 1)) * 0.5;
      const sigL = Math.sin(2 * Math.PI * (f - detune) * t + v * 0.25);
      const sigR = Math.sin(2 * Math.PI * (f + detune) * t + v * 0.6);
      sumL += sigL * w * (1 - pan * 0.45);
      sumR += sigR * w * (0.55 + pan * 0.45);
    }
    outroL[i] = sumL * attack * decay;
    outroR[i] = sumR * attack * decay;
  }

  return [
    {
      id: DEMO_STEM_SPECS[0].id,
      name: names.introChime,
      kind: 'demo',
      channels: normalizePair(chimeL, chimeR),
      sampleRate: sr,
      gainDb: 0,
      muted: false,
      fadeEdges: false,
      colorIndex: 0,
    },
    {
      id: DEMO_STEM_SPECS[1].id,
      name: names.warmPad,
      kind: 'demo',
      channels: normalizePair(padL, padR),
      sampleRate: sr,
      gainDb: 0,
      muted: false,
      fadeEdges: true,
      colorIndex: 1,
    },
    {
      id: DEMO_STEM_SPECS[2].id,
      name: names.outroChord,
      kind: 'demo',
      channels: normalizePair(outroL, outroR),
      sampleRate: sr,
      gainDb: 0,
      muted: false,
      fadeEdges: true,
      colorIndex: 2,
    },
  ];
}

/**
 * Full local multi-track concatenation & crossfade DSP engine.
 */
export function mergeAudioTracks(
  tracks: readonly AudioTrackInput[],
  config: MergeConfig,
  masterBuckets = DEFAULT_MASTER_WAVEFORM_BUCKETS,
  trackBuckets = DEFAULT_TRACK_WAVEFORM_BUCKETS,
): MergedAudioResult {
  const validation = validateMergeConfig(tracks, config);
  if (!validation.ok) {
    throw new Error(`Invalid merge configuration: ${validation.error}`);
  }

  const outRate = config.outputSampleRate;
  const outChannelsCount: 1 | 2 = config.channelMode === 'mono' ? 1 : 2;
  const activeTracks: AudioTrackInput[] = [...tracks].filter((t) => !t.muted);
  const mutedTrackCount = tracks.length - activeTracks.length;

  type PreparedTrack = {
    input: AudioTrackInput;
    channels: Float32Array[];
    frameCount: number;
    resampled: boolean;
  };

  const prepared: PreparedTrack[] = [];
  let resampledTrackCount = 0;

  for (const track of activeTracks) {
    const unified = unifyChannels(track.channels, config.channelMode);
    const resampled = track.sampleRate !== outRate;
    if (resampled) resampledTrackCount++;

    const processedCh: Float32Array[] = [];
    const gainLin = dbToLinear(track.gainDb);

    for (let c = 0; c < unified.length; c++) {
      const ch = resampled
        ? resampleChannelLinear(unified[c], track.sampleRate, outRate)
        : unified[c];
      const len = ch.length;
      const fadeFrames = track.fadeEdges
        ? Math.min(Math.floor(len / 2), Math.round(DEFAULT_EDGE_FADE_SEC * outRate))
        : 0;
      const out = new Float32Array(len);

      for (let i = 0; i < len; i++) {
        let env = 1;
        if (fadeFrames > 0) {
          if (i < fadeFrames) {
            env *= Math.sin(((Math.PI / 2) * i) / fadeFrames);
          }
          const fromEnd = len - 1 - i;
          if (fromEnd < fadeFrames) {
            env *= Math.sin(((Math.PI / 2) * fromEnd) / fadeFrames);
          }
        }
        out[i] = ch[i] * gainLin * env;
      }
      processedCh.push(out);
    }

    prepared.push({
      input: track,
      channels: processedCh,
      frameCount: processedCh[0].length,
      resampled,
    });
  }

  // Compute exact timeline placements, gaps, and crossfade overlaps
  const requestedGapFrames =
    config.transitionMode === 'gap' ? Math.max(0, Math.round(config.gapSec * outRate)) : 0;
  const requestedFadeFrames =
    config.transitionMode === 'crossfade'
      ? Math.max(0, Math.round(config.crossfadeSec * outRate))
      : 0;

  const placements: TrackPlacement[] = [];
  const gaps: GapZone[] = [];
  const overlaps: OverlapZone[] = [];

  let cursorFrame = 0;
  for (let i = 0; i < prepared.length; i++) {
    const item = prepared[i];
    let startFrame = cursorFrame;

    if (i > 0) {
      const prev = prepared[i - 1];
      if (config.transitionMode === 'gap') {
        if (requestedGapFrames > 0) {
          const gapStart = cursorFrame;
          const gapEnd = cursorFrame + requestedGapFrames;
          gaps.push({
            fromTrackId: prev.input.id,
            toTrackId: item.input.id,
            startFrame: gapStart,
            endFrame: gapEnd,
            startSec: gapStart / outRate,
            endSec: gapEnd / outRate,
            durationSec: requestedGapFrames / outRate,
          });
          startFrame = gapEnd;
        }
      } else {
        // Equal-power crossfade overlap clamped to shortest adjacent clip
        const maxPossibleOverlap = Math.min(prev.frameCount, item.frameCount);
        const effectiveFadeFrames = Math.min(requestedFadeFrames, maxPossibleOverlap);
        if (effectiveFadeFrames > 0) {
          const overlapStart = cursorFrame - effectiveFadeFrames;
          const overlapEnd = cursorFrame;
          overlaps.push({
            fromTrackId: prev.input.id,
            toTrackId: item.input.id,
            startFrame: overlapStart,
            endFrame: overlapEnd,
            startSec: overlapStart / outRate,
            endSec: overlapEnd / outRate,
            durationSec: effectiveFadeFrames / outRate,
            clamped: effectiveFadeFrames < requestedFadeFrames,
          });
          startFrame = overlapStart;
        }
      }
    }

    const endFrame = startFrame + item.frameCount;
    placements.push({
      trackId: item.input.id,
      name: item.input.name,
      colorIndex: item.input.colorIndex,
      orderIndex: i,
      startFrame,
      endFrame,
      frameCount: item.frameCount,
      startSec: startFrame / outRate,
      endSec: endFrame / outRate,
      durationSec: item.frameCount / outRate,
      gainDb: item.input.gainDb,
      fadeEdges: item.input.fadeEdges,
      sourceSampleRate: item.input.sampleRate,
      sourceChannels: item.input.channels.length,
      resampled: item.resampled,
      waveform: downsampleWaveform(item.channels, trackBuckets),
    });

    cursorFrame = endFrame;
  }

  const totalFrames = cursorFrame;
  const mergedChannels: Float32Array[] = [];
  for (let c = 0; c < outChannelsCount; c++) {
    mergedChannels.push(new Float32Array(totalFrames));
  }

  // Mix each prepared track into the master timeline with equal-power overlap envelopes
  for (let i = 0; i < prepared.length; i++) {
    const item = prepared[i];
    const place = placements[i];
    const fadeInOverlap = i > 0 ? overlaps.find((o) => o.toTrackId === item.input.id && o.fromTrackId === prepared[i - 1].input.id) : undefined;
    const fadeOutOverlap =
      i < prepared.length - 1
        ? overlaps.find((o) => o.fromTrackId === item.input.id && o.toTrackId === prepared[i + 1].input.id)
        : undefined;

    const inLen = fadeInOverlap ? fadeInOverlap.endFrame - fadeInOverlap.startFrame : 0;
    const outLen = fadeOutOverlap ? fadeOutOverlap.endFrame - fadeOutOverlap.startFrame : 0;
    const outStartLocal = fadeOutOverlap ? fadeOutOverlap.startFrame - place.startFrame : item.frameCount;

    for (let c = 0; c < outChannelsCount; c++) {
      const src = item.channels[c];
      const dst = mergedChannels[c];

      for (let localIdx = 0; localIdx < item.frameCount; localIdx++) {
        let gain = 1;
        if (inLen > 0 && localIdx < inLen) {
          const u = inLen > 1 ? localIdx / (inLen - 1) : 1;
          gain *= equalPowerCrossfadeGains(u).inGain;
        }
        if (outLen > 0 && localIdx >= outStartLocal) {
          const u = outLen > 1 ? (localIdx - outStartLocal) / (outLen - 1) : 1;
          gain *= equalPowerCrossfadeGains(u).outGain;
        }
        dst[place.startFrame + localIdx] += src[localIdx] * gain;
      }
    }
  }

  const beforeMetrics = computeAudioMetrics(mergedChannels, outRate);
  let appliedGainDb = 0;

  if (config.normalizeEnabled && beforeMetrics.peakLinear > 1e-12) {
    const targetLinear = dbToLinear(config.normalizeTargetDb);
    const scale = targetLinear / beforeMetrics.peakLinear;
    appliedGainDb = linearToDb(scale);
    for (let c = 0; c < outChannelsCount; c++) {
      const arr = mergedChannels[c];
      for (let i = 0; i < totalFrames; i++) {
        arr[i] *= scale;
      }
    }
  }

  const afterMetrics = config.normalizeEnabled
    ? computeAudioMetrics(mergedChannels, outRate)
    : beforeMetrics;

  return {
    sampleRate: outRate,
    channelCount: outChannelsCount,
    totalFrames,
    totalDurationSec: totalFrames / outRate,
    mergedChannels,
    placements,
    gaps,
    overlaps,
    beforeMetrics,
    afterMetrics,
    appliedGainDb,
    masterWaveform: downsampleWaveform(mergedChannels, masterBuckets),
    activeTrackCount: activeTracks.length,
    mutedTrackCount,
    resampledTrackCount,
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
