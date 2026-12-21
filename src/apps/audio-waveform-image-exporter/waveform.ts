export type WaveformStyle = 'bars' | 'mirror' | 'line' | 'radial' | 'layered';
export type AspectPresetId = '16:9' | 'og' | '1:1' | '9:16' | 'banner';
export type PaletteId =
  | 'studio-dark'
  | 'editorial-paper'
  | 'ocean-mist'
  | 'sunset-tape'
  | 'emerald-console'
  | 'obsidian-gold'
  | 'slate-mono'
  | 'indigo-neon';
export type DemoTrackId = 'podcast-intro' | 'ambient-swell' | 'beat-drop';

export type WaveformBucket = {
  peak: number;
  rms: number;
  signedMin: number;
  signedMax: number;
};

export type AudioStats = {
  durationSec: number;
  sampleRate: number;
  channels: number;
  peakLinear: number;
  rmsLinear: number;
  peakDbfs: number;
  rmsDbfs: number;
  crestFactorDb: number;
  sampleCount: number;
};

export type AspectPreset = {
  id: AspectPresetId;
  width: number;
  height: number;
  paddingX: number;
  paddingY: number;
};

export type PalettePreset = {
  id: PaletteId;
  bgStart: string;
  bgEnd: string;
  playedStart: string;
  playedEnd: string;
  unplayed: string;
  rmsOverlay: string;
  accent: string;
  text: string;
  mutedText: string;
  ruler: string;
  border: string;
};

export type DemoTrackMeta = {
  id: DemoTrackId;
  durationSec: number;
  sampleRate: number;
  channels: number;
  resolution: number;
};

export type WaveformConfig = {
  style: WaveformStyle;
  aspectId: AspectPresetId;
  paletteId: PaletteId;
  transparentBg: boolean;
  barWidth: number;
  barGap: number;
  cornerRadius: number;
  amplitudeScale: number;
  playheadPct: number;
  normalize: boolean;
  showOverlayText: boolean;
  showRuler: boolean;
  title: string;
  subtitle: string;
  gradientEnabled: boolean;
  showPlayheadLine: boolean;
};

export type ValidationErrorCode =
  | 'invalid_bar_width'
  | 'invalid_bar_gap'
  | 'invalid_corner_radius'
  | 'invalid_amplitude_scale'
  | 'invalid_playhead'
  | 'invalid_samples';

export type ValidationResult =
  | { ok: true }
  | { ok: false; code: ValidationErrorCode };

export type DecodedWaveformData = {
  sourceBuckets: WaveformBucket[];
  stats: AudioStats;
};

export type Point = {
  x: number;
  y: number;
};

export type PlotArea = {
  x: number;
  y: number;
  width: number;
  height: number;
  centerY: number;
};

export type BarRect = {
  x: number;
  y: number;
  width: number;
  height: number;
  rmsY: number;
  rmsHeight: number;
  rx: number;
  isPlayed: boolean;
  peak: number;
  rms: number;
  centerX: number;
};

export type RadialSegment = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  rmsX2: number;
  rmsY2: number;
  isPlayed: boolean;
  angleRad: number;
  peak: number;
  rms: number;
};

export type EnvelopeGeometry = {
  upperPoints: Point[];
  lowerPoints: Point[];
  rmsUpperPoints: Point[];
  rmsLowerPoints: Point[];
  linePoints: Point[];
  upperPath: string;
  lowerPath: string;
  areaPath: string;
  rmsAreaPath: string;
  linePath: string;
};

export type RulerTick = {
  x: number;
  label: string;
  sec: number;
  isMajor: boolean;
};

export const MIN_BAR_WIDTH = 1;
export const MAX_BAR_WIDTH = 24;
export const MIN_BAR_GAP = 0;
export const MAX_BAR_GAP = 20;
export const MIN_CORNER_RADIUS = 0;
export const MAX_CORNER_RADIUS = 12;
export const MIN_AMPLITUDE_SCALE = 0.25;
export const MAX_AMPLITUDE_SCALE = 2.0;
export const MIN_PLAYHEAD_PCT = 0;
export const MAX_PLAYHEAD_PCT = 100;
export const MIN_BUCKETS = 16;
export const MAX_BUCKETS = 512;
export const MAX_FILE_BYTES = 120 * 1024 * 1024;
export const SOURCE_BUCKET_COUNT = 512;
export const FLOOR_DBFS = -96;

export const WAVEFORM_STYLES: readonly WaveformStyle[] = [
  'bars',
  'mirror',
  'line',
  'radial',
  'layered',
];

export const ASPECT_PRESETS: readonly AspectPreset[] = [
  { id: '16:9', width: 1280, height: 720, paddingX: 72, paddingY: 64 },
  { id: 'og', width: 1200, height: 630, paddingX: 68, paddingY: 56 },
  { id: '1:1', width: 1080, height: 1080, paddingX: 76, paddingY: 84 },
  { id: '9:16', width: 1080, height: 1920, paddingX: 68, paddingY: 128 },
  { id: 'banner', width: 1500, height: 500, paddingX: 64, paddingY: 44 },
];

export const PALETTE_PRESETS: readonly PalettePreset[] = [
  {
    id: 'studio-dark',
    bgStart: '#0f1219',
    bgEnd: '#191f2c',
    playedStart: '#f97316',
    playedEnd: '#fbbf24',
    unplayed: '#3a4256',
    rmsOverlay: 'rgba(254, 243, 199, 0.42)',
    accent: '#fb923c',
    text: '#f8fafc',
    mutedText: '#94a3b8',
    ruler: '#475569',
    border: 'rgba(148, 163, 184, 0.18)',
  },
  {
    id: 'editorial-paper',
    bgStart: '#f7f3eb',
    bgEnd: '#ece5d6',
    playedStart: '#1e293b',
    playedEnd: '#c2410c',
    unplayed: '#cbc2b2',
    rmsOverlay: 'rgba(251, 191, 36, 0.5)',
    accent: '#c2410c',
    text: '#1c1917',
    mutedText: '#57534e',
    ruler: '#a8a29e',
    border: 'rgba(28, 25, 23, 0.12)',
  },
  {
    id: 'ocean-mist',
    bgStart: '#081e2c',
    bgEnd: '#113448',
    playedStart: '#2dd4bf',
    playedEnd: '#38bdf8',
    unplayed: '#295166',
    rmsOverlay: 'rgba(207, 250, 254, 0.4)',
    accent: '#5eead4',
    text: '#ecfeff',
    mutedText: '#94bacb',
    ruler: '#3e6f87',
    border: 'rgba(94, 234, 212, 0.2)',
  },
  {
    id: 'sunset-tape',
    bgStart: '#1c1021',
    bgEnd: '#311829',
    playedStart: '#fb7185',
    playedEnd: '#fb923c',
    unplayed: '#5e3d56',
    rmsOverlay: 'rgba(254, 215, 170, 0.42)',
    accent: '#fda4af',
    text: '#fff1f2',
    mutedText: '#d6a6b4',
    ruler: '#7b506f',
    border: 'rgba(251, 113, 133, 0.22)',
  },
  {
    id: 'emerald-console',
    bgStart: '#091b15',
    bgEnd: '#112e24',
    playedStart: '#10b981',
    playedEnd: '#a3e635',
    unplayed: '#274f40',
    rmsOverlay: 'rgba(217, 249, 157, 0.38)',
    accent: '#34d399',
    text: '#ecfdf5',
    mutedText: '#8ab8a4',
    ruler: '#3c6e59',
    border: 'rgba(52, 211, 153, 0.2)',
  },
  {
    id: 'obsidian-gold',
    bgStart: '#0b0b0e',
    bgEnd: '#18171c',
    playedStart: '#d97706',
    playedEnd: '#fde68a',
    unplayed: '#3a3842',
    rmsOverlay: 'rgba(254, 249, 195, 0.38)',
    accent: '#fbbf24',
    text: '#fefce8',
    mutedText: '#a8a29e',
    ruler: '#57534e',
    border: 'rgba(251, 191, 36, 0.2)',
  },
  {
    id: 'slate-mono',
    bgStart: '#f8fafc',
    bgEnd: '#e2e8f0',
    playedStart: '#0f172a',
    playedEnd: '#334155',
    unplayed: '#cbd5e1',
    rmsOverlay: 'rgba(148, 163, 184, 0.52)',
    accent: '#0f172a',
    text: '#0f172a',
    mutedText: '#475569',
    ruler: '#94a3b8',
    border: 'rgba(15, 23, 42, 0.12)',
  },
  {
    id: 'indigo-neon',
    bgStart: '#0e0f26',
    bgEnd: '#1e1b4b',
    playedStart: '#818cf8',
    playedEnd: '#38bdf8',
    unplayed: '#3b3a6d',
    rmsOverlay: 'rgba(224, 231, 255, 0.42)',
    accent: '#a5b4fc',
    text: '#eef2ff',
    mutedText: '#a5b4fc',
    ruler: '#4f4d8a',
    border: 'rgba(129, 140, 248, 0.24)',
  },
];

export const DEMO_TRACKS: readonly DemoTrackMeta[] = [
  { id: 'podcast-intro', durationSec: 134, sampleRate: 48000, channels: 2, resolution: 4096 },
  { id: 'ambient-swell', durationSec: 220, sampleRate: 48000, channels: 2, resolution: 4096 },
  { id: 'beat-drop', durationSec: 90, sampleRate: 44100, channels: 2, resolution: 4096 },
];

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function getAspectPreset(id: AspectPresetId): AspectPreset {
  return ASPECT_PRESETS.find((item) => item.id === id) ?? ASPECT_PRESETS[0];
}

export function getPalettePreset(id: PaletteId): PalettePreset {
  return PALETTE_PRESETS.find((item) => item.id === id) ?? PALETTE_PRESETS[0];
}

export function getDemoTrackMeta(id: DemoTrackId): DemoTrackMeta {
  return DEMO_TRACKS.find((item) => item.id === id) ?? DEMO_TRACKS[0];
}

export function createDefaultConfig(title: string, subtitle: string): WaveformConfig {
  return {
    style: 'bars',
    aspectId: '16:9',
    paletteId: 'studio-dark',
    transparentBg: false,
    barWidth: 6,
    barGap: 4,
    cornerRadius: 3,
    amplitudeScale: 1.0,
    playheadPct: 42,
    normalize: true,
    showOverlayText: true,
    showRuler: true,
    title,
    subtitle,
    gradientEnabled: true,
    showPlayheadLine: true,
  };
}

export function validateWaveformConfig(config: WaveformConfig): ValidationResult {
  if (
    !Number.isFinite(config.barWidth) ||
    config.barWidth < MIN_BAR_WIDTH ||
    config.barWidth > MAX_BAR_WIDTH
  ) {
    return { ok: false, code: 'invalid_bar_width' };
  }
  if (
    !Number.isFinite(config.barGap) ||
    config.barGap < MIN_BAR_GAP ||
    config.barGap > MAX_BAR_GAP
  ) {
    return { ok: false, code: 'invalid_bar_gap' };
  }
  if (
    !Number.isFinite(config.cornerRadius) ||
    config.cornerRadius < MIN_CORNER_RADIUS ||
    config.cornerRadius > MAX_CORNER_RADIUS
  ) {
    return { ok: false, code: 'invalid_corner_radius' };
  }
  if (
    !Number.isFinite(config.amplitudeScale) ||
    config.amplitudeScale < MIN_AMPLITUDE_SCALE ||
    config.amplitudeScale > MAX_AMPLITUDE_SCALE
  ) {
    return { ok: false, code: 'invalid_amplitude_scale' };
  }
  if (
    !Number.isFinite(config.playheadPct) ||
    config.playheadPct < MIN_PLAYHEAD_PCT ||
    config.playheadPct > MAX_PLAYHEAD_PCT
  ) {
    return { ok: false, code: 'invalid_playhead' };
  }
  return { ok: true };
}

export function linearToDbfs(value: number, floorDb = FLOOR_DBFS): number {
  if (!Number.isFinite(value) || value <= 0) return floorDb;
  const db = 20 * Math.log10(value);
  return Math.max(floorDb, Math.min(0, db));
}

export function mixChannelsToMono(channels: readonly Float32Array[]): Float32Array {
  if (channels.length === 0) return new Float32Array(0);
  if (channels.length === 1) return channels[0];
  const length = channels.reduce((max, ch) => Math.max(max, ch.length), 0);
  const out = new Float32Array(length);
  const inv = 1 / channels.length;
  for (let c = 0; c < channels.length; c++) {
    const ch = channels[c];
    for (let i = 0; i < ch.length; i++) {
      out[i] += ch[i] * inv;
    }
  }
  return out;
}

export function computeAudioStats(
  samples: Float32Array,
  sampleRate: number,
  channels: number,
): AudioStats {
  const safeRate = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 44100;
  const safeChannels = Number.isFinite(channels) && channels >= 1 ? Math.round(channels) : 1;
  const sampleCount = samples.length;
  if (sampleCount === 0) {
    return {
      durationSec: 0,
      sampleRate: safeRate,
      channels: safeChannels,
      peakLinear: 0,
      rmsLinear: 0,
      peakDbfs: FLOOR_DBFS,
      rmsDbfs: FLOOR_DBFS,
      crestFactorDb: 0,
      sampleCount: 0,
    };
  }

  let peak = 0;
  let sumSq = 0;
  for (let i = 0; i < sampleCount; i++) {
    const s = samples[i];
    const abs = s < 0 ? -s : s;
    if (abs > peak) peak = abs;
    sumSq += s * s;
  }

  const rms = Math.sqrt(sumSq / sampleCount);
  const peakDbfs = linearToDbfs(peak);
  const rmsDbfs = linearToDbfs(rms);
  const crestFactorDb = Math.max(0, peakDbfs - rmsDbfs);

  return {
    durationSec: sampleCount / safeRate,
    sampleRate: safeRate,
    channels: safeChannels,
    peakLinear: peak,
    rmsLinear: rms,
    peakDbfs,
    rmsDbfs,
    crestFactorDb,
    sampleCount,
  };
}

export function normalizeBuckets(buckets: readonly WaveformBucket[]): WaveformBucket[] {
  let maxPeak = 0;
  for (let i = 0; i < buckets.length; i++) {
    if (buckets[i].peak > maxPeak) maxPeak = buckets[i].peak;
  }
  if (maxPeak <= 1e-6) {
    return buckets.map((b) => ({ ...b }));
  }
  const gain = 1 / maxPeak;
  return buckets.map((b) => ({
    peak: clamp(b.peak * gain, 0, 1),
    rms: clamp(b.rms * gain, 0, 1),
    signedMin: clamp(b.signedMin * gain, -1, 1),
    signedMax: clamp(b.signedMax * gain, -1, 1),
  }));
}

export function aggregateBuckets(
  samples: Float32Array,
  bucketCount: number,
  normalize = false,
): WaveformBucket[] {
  const count = Math.round(clamp(bucketCount, 1, MAX_BUCKETS));
  if (samples.length === 0) {
    return Array.from({ length: count }, () => ({
      peak: 0,
      rms: 0,
      signedMin: 0,
      signedMax: 0,
    }));
  }

  const raw: WaveformBucket[] = new Array(count);
  const step = samples.length / count;

  for (let b = 0; b < count; b++) {
    const start = Math.floor(b * step);
    const end = Math.max(start + 1, Math.min(samples.length, Math.floor((b + 1) * step)));
    let peak = 0;
    let sumSq = 0;
    let signedMin = 0;
    let signedMax = 0;
    let seen = 0;

    for (let i = start; i < end; i++) {
      const s = samples[i];
      const abs = s < 0 ? -s : s;
      if (abs > peak) peak = abs;
      if (seen === 0 || s < signedMin) signedMin = s;
      if (seen === 0 || s > signedMax) signedMax = s;
      sumSq += s * s;
      seen += 1;
    }

    const rms = seen > 0 ? Math.sqrt(sumSq / seen) : 0;
    raw[b] = {
      peak: clamp(peak, 0, 1),
      rms: clamp(rms, 0, 1),
      signedMin: clamp(signedMin, -1, 1),
      signedMax: clamp(signedMax, -1, 1),
    };
  }

  return normalize ? normalizeBuckets(raw) : raw;
}

export function resampleBuckets(
  source: readonly WaveformBucket[],
  targetCount: number,
  normalize = false,
): WaveformBucket[] {
  const count = Math.round(clamp(targetCount, MIN_BUCKETS, MAX_BUCKETS));
  if (source.length === 0) {
    return Array.from({ length: count }, () => ({
      peak: 0,
      rms: 0,
      signedMin: 0,
      signedMax: 0,
    }));
  }

  const result: WaveformBucket[] = new Array(count);
  const step = source.length / count;

  for (let i = 0; i < count; i++) {
    const startFloat = i * step;
    const endFloat = (i + 1) * step;
    const startIdx = Math.floor(startFloat);
    const endIdx = Math.max(startIdx + 1, Math.min(source.length, Math.ceil(endFloat)));

    let peak = 0;
    let rmsSqSum = 0;
    let signedMin = 0;
    let signedMax = 0;
    let total = 0;

    for (let j = startIdx; j < endIdx; j++) {
      const b = source[j];
      if (b.peak > peak) peak = b.peak;
      if (total === 0 || b.signedMin < signedMin) signedMin = b.signedMin;
      if (total === 0 || b.signedMax > signedMax) signedMax = b.signedMax;
      rmsSqSum += b.rms * b.rms;
      total += 1;
    }

    result[i] = {
      peak,
      rms: total > 0 ? Math.sqrt(rmsSqSum / total) : 0,
      signedMin,
      signedMax,
    };
  }

  return normalize ? normalizeBuckets(result) : result;
}

function hashNoise(index: number, seed: number): number {
  let x = (index * 374761393 + seed * 668265263) | 0;
  x = ((x ^ (x >> 13)) * 1274126177) | 0;
  return ((x ^ (x >> 16)) >>> 0) / 4294967295;
}

export function buildDemoWaveform(trackId: DemoTrackId): DecodedWaveformData {
  const meta = getDemoTrackMeta(trackId);
  const n = meta.resolution;
  const samples = new Float32Array(n);

  if (trackId === 'podcast-intro') {
    for (let i = 0; i < n; i++) {
      const t = i / n;
      // Warm music bed fades in, dips cleanly beneath speech, swells back for outro
      const introBed =
        t < 0.14 ? Math.sin((t / 0.14) * Math.PI * 0.5) * 0.42 : 0.11 + 0.04 * Math.sin(t * 28);
      const outroBed = t > 0.86 ? ((t - 0.86) / 0.14) * 0.36 * (1 - (t - 0.86) / 0.16) : 0;
      // Speech sentence phrasing with crisp breath gaps
      const phraseWave = Math.sin(t * Math.PI * 11) * 0.5 + 0.5;
      const pauseGate =
        (t > 0.13 && t < 0.165) ||
        (t > 0.34 && t < 0.37) ||
        (t > 0.56 && t < 0.595) ||
        (t > 0.74 && t < 0.77) ||
        t < 0.07 ||
        t > 0.91
          ? 0.08
          : 1;
      const syllable =
        Math.pow(Math.abs(Math.sin(t * 145 + Math.sin(t * 29) * 1.4)), 0.72) *
        (0.55 + 0.45 * phraseWave);
      const transient = 0.65 + 0.35 * hashNoise(i, 101);
      const amp = clamp((introBed + outroBed + syllable * 0.74 * pauseGate) * transient * 0.82, 0, 0.92);
      const sign = i % 2 === 0 ? 1 : -1;
      samples[i] = amp * sign;
    }
  } else if (trackId === 'ambient-swell') {
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const macro = Math.sin(t * Math.PI);
      const swell1 = Math.pow(Math.sin(t * Math.PI * 3.0) * 0.5 + 0.5, 1.5);
      const swell2 = Math.pow(Math.sin(t * Math.PI * 7.0 + 0.8) * 0.5 + 0.5, 2.0) * 0.6;
      const shimmer = 0.82 + 0.18 * Math.sin(t * 190 + hashNoise(i, 202) * 0.8);
      const tailFade = t > 0.88 ? Math.pow(1 - (t - 0.88) / 0.12, 1.4) : 1;
      const amp = clamp((0.06 + (swell1 * 0.68 + swell2 * 0.34) * macro) * shimmer * tailFade * 0.78, 0, 0.82);
      const sign = Math.sin(i * 1.73) >= 0 ? 1 : -1;
      samples[i] = amp * sign;
    }
  } else {
    // beat-drop: tight intro, rising build, crisp drop silence, punchy high-energy drop, clean outro
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const beatPhase = (t * 64) % 1;
      const kick = Math.exp(-beatPhase * 7.5);
      const offHat = Math.exp(-(((t * 64 + 0.5) % 1) * 14)) * 0.32;
      let env = 0.3;
      if (t < 0.22) {
        env = 0.22 + (t / 0.22) * 0.28 * (0.6 + kick * 0.4);
      } else if (t < 0.42) {
        const build = (t - 0.22) / 0.2;
        env = 0.34 + build * 0.52 * (0.55 + Math.pow((t * 128) % 1, 0.5) * 0.45);
      } else if (t < 0.455) {
        env = 0.04;
      } else if (t < 0.82) {
        env = 0.72 + kick * 0.28 + offHat * 0.4;
      } else {
        const out = 1 - (t - 0.82) / 0.18;
        env = Math.max(0.03, out * (0.58 + kick * 0.35));
      }
      const grit = 0.78 + 0.22 * hashNoise(i, 303);
      const amp = clamp(env * grit * 0.94, 0, 0.98);
      const sign = i % 2 === 0 ? 1 : -1;
      samples[i] = amp * sign;
    }
  }

  // Convert envelope samples directly to high-res source buckets with realistic RMS factor
  const baseBuckets = aggregateBuckets(samples, SOURCE_BUCKET_COUNT, false);
  const shapedBuckets: WaveformBucket[] = baseBuckets.map((b, idx) => {
    const rmsScale =
      trackId === 'podcast-intro'
        ? 0.48 + 0.12 * hashNoise(idx, 11)
        : trackId === 'ambient-swell'
          ? 0.64 + 0.1 * hashNoise(idx, 22)
          : 0.55 + 0.15 * hashNoise(idx, 33);
    const rms = clamp(b.peak * rmsScale, 0, b.peak);
    return {
      peak: b.peak,
      rms,
      signedMin: -b.peak,
      signedMax: b.peak,
    };
  });

  // Compute realistic mastering stats matching the shaped waveform energy
  let peakLinear = 0;
  let sumSq = 0;
  for (let i = 0; i < shapedBuckets.length; i++) {
    const b = shapedBuckets[i];
    if (b.peak > peakLinear) peakLinear = b.peak;
    sumSq += b.rms * b.rms;
  }
  const rmsLinear = Math.sqrt(sumSq / shapedBuckets.length);
  const peakDbfs = linearToDbfs(peakLinear);
  const rmsDbfs = linearToDbfs(rmsLinear);
  const crestFactorDb = Math.max(0, peakDbfs - rmsDbfs);

  return {
    sourceBuckets: shapedBuckets,
    stats: {
      durationSec: meta.durationSec,
      sampleRate: meta.sampleRate,
      channels: meta.channels,
      peakLinear,
      rmsLinear,
      peakDbfs,
      rmsDbfs,
      crestFactorDb,
      sampleCount: Math.round(meta.durationSec * meta.sampleRate),
    },
  };
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function computePlotArea(aspect: AspectPreset, config: WaveformConfig): PlotArea {
  const headerReserve = config.showOverlayText
    ? Math.max(76, Math.round(aspect.height * (aspect.id === 'banner' ? 0.2 : 0.14)))
    : 0;
  const rulerReserve = config.showRuler
    ? Math.max(40, Math.round(aspect.height * (aspect.id === 'banner' ? 0.1 : 0.065)))
    : 0;

  const x = aspect.paddingX;
  const y = aspect.paddingY + headerReserve;
  const width = Math.max(120, aspect.width - aspect.paddingX * 2);
  const height = Math.max(80, aspect.height - aspect.paddingY * 2 - headerReserve - rulerReserve);

  return {
    x,
    y,
    width,
    height,
    centerY: y + height / 2,
  };
}

export function computeBucketCount(
  plotWidth: number,
  barWidth: number,
  barGap: number,
  style: WaveformStyle,
): number {
  if (style === 'radial') {
    const pitch = Math.max(2, barWidth + barGap);
    const est = Math.round(720 / pitch);
    return Math.round(clamp(est, 48, 180));
  }
  if (style === 'mirror' || style === 'line') {
    return 180;
  }
  const pitch = Math.max(1, barWidth + barGap);
  const raw = Math.floor((plotWidth + barGap) / pitch);
  return Math.round(clamp(raw, MIN_BUCKETS, MAX_BUCKETS));
}

export function computeBarRects(
  buckets: readonly WaveformBucket[],
  plot: PlotArea,
  config: WaveformConfig,
): BarRect[] {
  const count = buckets.length;
  if (count === 0) return [];
  const totalPitch = plot.width / count;
  const ratio = config.barWidth / Math.max(1, config.barWidth + config.barGap);
  const effectiveW = Math.max(1, Math.min(config.barWidth, totalPitch * Math.max(0.25, ratio)));
  const effectiveGap = count > 1 ? (plot.width - count * effectiveW) / (count - 1) : 0;
  const maxHalfH = plot.height / 2;
  const splitX = plot.x + (clamp(config.playheadPct, 0, 100) / 100) * plot.width;
  const minBarH = Math.max(3, effectiveW * 0.85);

  return buckets.map((bucket, i) => {
    const x = plot.x + i * (effectiveW + effectiveGap);
    const centerX = x + effectiveW / 2;
    const scaledPeak = clamp(bucket.peak * config.amplitudeScale, 0, 1);
    const scaledRms = clamp(bucket.rms * config.amplitudeScale, 0, scaledPeak);
    const barH = Math.max(minBarH, scaledPeak * plot.height);
    const rmsH = Math.max(minBarH * 0.6, Math.min(barH, scaledRms * plot.height));
    const y = clamp(plot.centerY - barH / 2, plot.centerY - maxHalfH, plot.centerY);
    const rmsY = plot.centerY - rmsH / 2;
    const rx = clamp(config.cornerRadius, 0, Math.min(effectiveW / 2, barH / 2));

    return {
      x,
      y,
      width: effectiveW,
      height: barH,
      rmsY,
      rmsHeight: rmsH,
      rx,
      isPlayed: centerX <= splitX,
      peak: scaledPeak,
      rms: scaledRms,
      centerX,
    };
  });
}

function pointsToSvgPolyline(points: readonly Point[]): string {
  if (points.length === 0) return '';
  return points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(' ');
}

function pointsToClosedArea(upper: readonly Point[], lower: readonly Point[]): string {
  if (upper.length === 0 || lower.length === 0) return '';
  const top = upper
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(' ');
  const bottom = [...lower]
    .reverse()
    .map((p) => `L ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(' ');
  return `${top} ${bottom} Z`;
}

export function computeEnvelopeGeometry(
  buckets: readonly WaveformBucket[],
  plot: PlotArea,
  config: WaveformConfig,
): EnvelopeGeometry {
  const count = buckets.length;
  if (count === 0) {
    return {
      upperPoints: [],
      lowerPoints: [],
      rmsUpperPoints: [],
      rmsLowerPoints: [],
      linePoints: [],
      upperPath: '',
      lowerPath: '',
      areaPath: '',
      rmsAreaPath: '',
      linePath: '',
    };
  }

  const maxHalfH = plot.height / 2;
  const upperPoints: Point[] = [];
  const lowerPoints: Point[] = [];
  const rmsUpperPoints: Point[] = [];
  const rmsLowerPoints: Point[] = [];
  const linePoints: Point[] = [];

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const x = plot.x + t * plot.width;
    const peak = clamp(buckets[i].peak * config.amplitudeScale, 0, 1);
    const rms = clamp(buckets[i].rms * config.amplitudeScale, 0, peak);
    const halfPeak = Math.max(1.5, peak * maxHalfH);
    const halfRms = Math.max(1, rms * maxHalfH);

    upperPoints.push({ x, y: plot.centerY - halfPeak });
    lowerPoints.push({ x, y: plot.centerY + halfPeak });
    rmsUpperPoints.push({ x, y: plot.centerY - halfRms });
    rmsLowerPoints.push({ x, y: plot.centerY + halfRms });

    const sign = i % 2 === 0 ? -1 : 1;
    linePoints.push({ x, y: plot.centerY + sign * peak * maxHalfH * 0.92 });
  }

  return {
    upperPoints,
    lowerPoints,
    rmsUpperPoints,
    rmsLowerPoints,
    linePoints,
    upperPath: pointsToSvgPolyline(upperPoints),
    lowerPath: pointsToSvgPolyline(lowerPoints),
    areaPath: pointsToClosedArea(upperPoints, lowerPoints),
    rmsAreaPath: pointsToClosedArea(rmsUpperPoints, rmsLowerPoints),
    linePath: pointsToSvgPolyline(linePoints),
  };
}

export function computeRadialSegments(
  buckets: readonly WaveformBucket[],
  plot: PlotArea,
  config: WaveformConfig,
): RadialSegment[] {
  const count = buckets.length;
  if (count === 0) return [];
  const cx = plot.x + plot.width / 2;
  const cy = plot.y + plot.height / 2;
  const outerMaxR = Math.min(plot.width, plot.height) * 0.48;
  const innerR = outerMaxR * 0.42;
  const maxSpokeLen = outerMaxR - innerR;
  const playedRatio = clamp(config.playheadPct, 0, 100) / 100;

  return buckets.map((bucket, i) => {
    const progress = i / count;
    const angleRad = progress * Math.PI * 2 - Math.PI / 2;
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const peak = clamp(bucket.peak * config.amplitudeScale, 0, 1);
    const rms = clamp(bucket.rms * config.amplitudeScale, 0, peak);
    const peakLen = Math.max(4, peak * maxSpokeLen);
    const rmsLen = Math.max(3, rms * maxSpokeLen);

    return {
      x1: cx + cos * innerR,
      y1: cy + sin * innerR,
      x2: cx + cos * (innerR + peakLen),
      y2: cy + sin * (innerR + peakLen),
      rmsX2: cx + cos * (innerR + rmsLen),
      rmsY2: cy + sin * (innerR + rmsLen),
      isPlayed: progress <= playedRatio,
      angleRad,
      peak,
      rms,
    };
  });
}

export function computeRulerTicks(
  durationSec: number,
  plot: PlotArea,
  targetTicks = 6,
): RulerTick[] {
  const safeDur = Math.max(0, Number.isFinite(durationSec) ? durationSec : 0);
  const count = Math.max(2, Math.round(targetTicks));
  const ticks: RulerTick[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    ticks.push({
      x: plot.x + t * plot.width,
      sec: t * safeDur,
      label: formatTimecode(t * safeDur),
      isMajor: i === 0 || i === count || i % 2 === 0,
    });
  }
  return ticks;
}

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function buildWaveformSvg(
  buckets: readonly WaveformBucket[],
  stats: AudioStats,
  config: WaveformConfig,
): string {
  const aspect = getAspectPreset(config.aspectId);
  const palette = getPalettePreset(config.paletteId);
  const plot = computePlotArea(aspect, config);
  const W = aspect.width;
  const H = aspect.height;
  const splitX = plot.x + (clamp(config.playheadPct, 0, 100) / 100) * plot.width;
  const fontFamily = "system-ui, -apple-system, 'Segoe UI', sans-serif";

  const playedFill = config.gradientEnabled ? 'url(#wf-played)' : palette.playedStart;
  const lines: string[] = [];

  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`,
  );
  lines.push('  <defs>');
  if (!config.transparentBg) {
    lines.push(
      `    <linearGradient id="wf-bg" x1="0%" y1="0%" x2="100%" y2="100%">`,
      `      <stop offset="0%" stop-color="${palette.bgStart}" />`,
      `      <stop offset="100%" stop-color="${palette.bgEnd}" />`,
      '    </linearGradient>',
    );
  }
  lines.push(
    `    <linearGradient id="wf-played" gradientUnits="userSpaceOnUse" x1="${plot.x.toFixed(1)}" y1="${plot.centerY.toFixed(1)}" x2="${(plot.x + plot.width).toFixed(1)}" y2="${plot.centerY.toFixed(1)}">`,
    `      <stop offset="0%" stop-color="${palette.playedStart}" />`,
    `      <stop offset="100%" stop-color="${palette.playedEnd}" />`,
    '    </linearGradient>',
    '    <clipPath id="wf-clip-played">',
    `      <rect x="${plot.x.toFixed(1)}" y="0" width="${Math.max(0, splitX - plot.x).toFixed(1)}" height="${H}" />`,
    '    </clipPath>',
    '    <clipPath id="wf-clip-unplayed">',
    `      <rect x="${splitX.toFixed(1)}" y="0" width="${Math.max(0, plot.x + plot.width - splitX).toFixed(1)}" height="${H}" />`,
    '    </clipPath>',
    '  </defs>',
  );

  if (!config.transparentBg) {
    lines.push(`  <rect x="0" y="0" width="${W}" height="${H}" fill="url(#wf-bg)" />`);
    lines.push(
      `  <rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="20" fill="none" stroke="${palette.border}" stroke-width="1.5" />`,
    );
  }

  // Header overlay text
  if (config.showOverlayText) {
    const titleSize = Math.round(clamp(Math.min(W, H) * 0.052, 24, 52));
    const subSize = Math.round(titleSize * 0.5);
    const textY = aspect.paddingY + titleSize * 0.85;
    if (config.title.trim()) {
      lines.push(
        `  <text x="${plot.x.toFixed(1)}" y="${textY.toFixed(1)}" fill="${palette.text}" font-family="${fontFamily}" font-size="${titleSize}" font-weight="700" letter-spacing="-0.02em">${escapeXml(config.title.trim())}</text>`,
      );
    }
    if (config.subtitle.trim()) {
      lines.push(
        `  <text x="${plot.x.toFixed(1)}" y="${(textY + subSize * 1.45).toFixed(1)}" fill="${palette.mutedText}" font-family="${fontFamily}" font-size="${subSize}" font-weight="500">${escapeXml(config.subtitle.trim())}</text>`,
      );
    }
    const durLabel = formatTimecode(stats.durationSec);
    lines.push(
      `  <text x="${(plot.x + plot.width).toFixed(1)}" y="${textY.toFixed(1)}" fill="${palette.accent}" font-family="${fontFamily}" font-size="${Math.round(titleSize * 0.55)}" font-weight="600" text-anchor="end" style="font-variant-numeric: tabular-nums">${escapeXml(durLabel)}</text>`,
    );
  }

  // Waveform geometry by style
  if (config.style === 'bars' || config.style === 'layered') {
    const rects = computeBarRects(buckets, plot, config);
    // Subtle center baseline
    lines.push(
      `  <line x1="${plot.x.toFixed(1)}" y1="${plot.centerY.toFixed(1)}" x2="${(plot.x + plot.width).toFixed(1)}" y2="${plot.centerY.toFixed(1)}" stroke="${palette.border}" stroke-width="1" />`,
    );
    for (const r of rects) {
      const fill = r.isPlayed ? playedFill : palette.unplayed;
      lines.push(
        `  <rect x="${r.x.toFixed(2)}" y="${r.y.toFixed(2)}" width="${r.width.toFixed(2)}" height="${r.height.toFixed(2)}" rx="${r.rx.toFixed(2)}" fill="${fill}" />`,
      );
      if (config.style === 'layered') {
        lines.push(
          `  <rect x="${r.x.toFixed(2)}" y="${r.rmsY.toFixed(2)}" width="${r.width.toFixed(2)}" height="${r.rmsHeight.toFixed(2)}" rx="${Math.min(r.rx, r.rmsHeight / 2).toFixed(2)}" fill="${palette.rmsOverlay}" />`,
        );
      }
    }
  } else if (config.style === 'mirror') {
    const env = computeEnvelopeGeometry(buckets, plot, config);
    lines.push(
      `  <path d="${env.areaPath}" fill="${palette.unplayed}" opacity="0.65" clip-path="url(#wf-clip-unplayed)" />`,
      `  <path d="${env.areaPath}" fill="${playedFill}" clip-path="url(#wf-clip-played)" />`,
      `  <path d="${env.rmsAreaPath}" fill="${palette.rmsOverlay}" clip-path="url(#wf-clip-played)" />`,
      `  <line x1="${plot.x.toFixed(1)}" y1="${plot.centerY.toFixed(1)}" x2="${(plot.x + plot.width).toFixed(1)}" y2="${plot.centerY.toFixed(1)}" stroke="${palette.border}" stroke-width="1.2" />`,
    );
  } else if (config.style === 'line') {
    const env = computeEnvelopeGeometry(buckets, plot, config);
    const strokeW = clamp(config.barWidth * 0.45, 1.5, 6);
    lines.push(
      `  <line x1="${plot.x.toFixed(1)}" y1="${plot.centerY.toFixed(1)}" x2="${(plot.x + plot.width).toFixed(1)}" y2="${plot.centerY.toFixed(1)}" stroke="${palette.border}" stroke-width="1" />`,
      `  <path d="${env.linePath}" fill="none" stroke="${palette.unplayed}" stroke-width="${strokeW.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" clip-path="url(#wf-clip-unplayed)" />`,
      `  <path d="${env.linePath}" fill="none" stroke="${playedFill}" stroke-width="${strokeW.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" clip-path="url(#wf-clip-played)" />`,
    );
  } else {
    // radial
    const segments = computeRadialSegments(buckets, plot, config);
    const cx = plot.x + plot.width / 2;
    const cy = plot.y + plot.height / 2;
    const innerR = Math.min(plot.width, plot.height) * 0.48 * 0.42;
    const strokeW = clamp(config.barWidth * 0.85, 2, 10);
    lines.push(
      `  <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(innerR * 0.92).toFixed(1)}" fill="none" stroke="${palette.border}" stroke-width="1.5" />`,
    );
    for (const s of segments) {
      const stroke = s.isPlayed ? playedFill : palette.unplayed;
      lines.push(
        `  <line x1="${s.x1.toFixed(2)}" y1="${s.y1.toFixed(2)}" x2="${s.x2.toFixed(2)}" y2="${s.y2.toFixed(2)}" stroke="${stroke}" stroke-width="${strokeW.toFixed(2)}" stroke-linecap="round" />`,
      );
    }
    const elapsedLabel = formatTimecode(stats.durationSec * (clamp(config.playheadPct, 0, 100) / 100));
    const centerSize = Math.round(clamp(innerR * 0.38, 18, 42));
    lines.push(
      `  <text x="${cx.toFixed(1)}" y="${(cy + centerSize * 0.32).toFixed(1)}" fill="${palette.text}" font-family="${fontFamily}" font-size="${centerSize}" font-weight="700" text-anchor="middle" style="font-variant-numeric: tabular-nums">${escapeXml(elapsedLabel)}</text>`,
    );
  }

  // Optional playhead line for linear styles
  if (config.showPlayheadLine && config.style !== 'radial') {
    const markerTop = plot.y - 10;
    const markerBottom = plot.y + plot.height + 10;
    lines.push(
      `  <line x1="${splitX.toFixed(2)}" y1="${markerTop.toFixed(1)}" x2="${splitX.toFixed(2)}" y2="${markerBottom.toFixed(1)}" stroke="${palette.accent}" stroke-width="2.5" stroke-linecap="round" />`,
      `  <circle cx="${splitX.toFixed(2)}" cy="${markerTop.toFixed(1)}" r="5" fill="${palette.accent}" />`,
    );
  }

  // Optional duration ruler
  if (config.showRuler && config.style !== 'radial') {
    const ticks = computeRulerTicks(stats.durationSec, plot, aspect.id === '9:16' ? 4 : 6);
    const rulerY = plot.y + plot.height + 18;
    const labelSize = Math.round(clamp(Math.min(W, H) * 0.02, 12, 18));
    lines.push(
      `  <line x1="${plot.x.toFixed(1)}" y1="${rulerY.toFixed(1)}" x2="${(plot.x + plot.width).toFixed(1)}" y2="${rulerY.toFixed(1)}" stroke="${palette.ruler}" stroke-width="1" opacity="0.65" />`,
    );
    for (let i = 0; i < ticks.length; i++) {
      const tick = ticks[i];
      const anchor = i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle';
      lines.push(
        `  <line x1="${tick.x.toFixed(1)}" y1="${(rulerY - 4).toFixed(1)}" x2="${tick.x.toFixed(1)}" y2="${(rulerY + 5).toFixed(1)}" stroke="${palette.ruler}" stroke-width="${tick.isMajor ? '1.5' : '1'}" />`,
        `  <text x="${tick.x.toFixed(1)}" y="${(rulerY + labelSize + 8).toFixed(1)}" fill="${palette.mutedText}" font-family="${fontFamily}" font-size="${labelSize}" text-anchor="${anchor}" style="font-variant-numeric: tabular-nums">${escapeXml(tick.label)}</text>`,
      );
    }
  }

  lines.push('</svg>');
  return lines.join('\n');
}
