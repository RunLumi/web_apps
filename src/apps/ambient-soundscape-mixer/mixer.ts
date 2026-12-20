export type ChannelId =
  | 'rain'
  | 'wind'
  | 'ocean'
  | 'cafe'
  | 'fireplace'
  | 'pink'
  | 'brown'
  | 'drone';

export type SceneId =
  | 'rainy-study'
  | 'reading-cafe'
  | 'midnight-ocean'
  | 'cabin-fireplace'
  | 'brown-focus'
  | 'silence';

export type SleepTimerPreset = 0 | 15 | 25 | 45 | 60 | 90;

export type NoiseKind =
  | 'pink'
  | 'brown'
  | 'rain-texture'
  | 'cafe-texture'
  | 'fire-texture';

export type ChannelFilterType = 'bandpass' | 'lowpass' | 'highpass' | 'lowshelf' | 'peaking';

export type ChannelSpec = {
  readonly id: ChannelId;
  readonly noiseKind: NoiseKind | 'drone';
  readonly filterType: ChannelFilterType;
  readonly filterFreqHz: number;
  readonly filterQ: number;
  readonly gainTrim: number;
  readonly lfoRateHz: number;
  readonly lfoDepthHz: number;
  readonly lfoGainDepth: number;
  readonly slopeDbPerOct: number;
  readonly spectrumCenter: number;
  readonly spectrumWidth: number;
  readonly seed: number;
  readonly droneFreqsHz?: readonly number[];
};

export type ChannelState = {
  volume: number;
  muted: boolean;
};

export type MixState = {
  channels: Record<ChannelId, ChannelState>;
  masterVolume: number;
  warmth: number;
  sleepMinutes: SleepTimerPreset;
};

export type ScenePreset = {
  readonly id: SceneId;
  readonly volumes: Readonly<Record<ChannelId, number>>;
  readonly warmth: number;
};

export type MixParseError = 'empty' | 'invalid_format' | 'invalid_version' | 'invalid_json';

export type MixParseResult =
  | { ok: true; state: MixState }
  | { ok: false; error: MixParseError };

export type MixSummary = {
  activeLayers: number;
  effectiveMasterPct: number;
  peakLayerVolume: number;
  activeSceneId: SceneId | null;
  totalEnergy: number;
};

export const CHANNEL_IDS: readonly ChannelId[] = [
  'rain',
  'wind',
  'ocean',
  'cafe',
  'fireplace',
  'pink',
  'brown',
  'drone',
];

export const SCENE_IDS: readonly SceneId[] = [
  'rainy-study',
  'reading-cafe',
  'midnight-ocean',
  'cabin-fireplace',
  'brown-focus',
  'silence',
];

export const SLEEP_TIMER_PRESETS: readonly SleepTimerPreset[] = [0, 15, 25, 45, 60, 90];

export const MIN_VOLUME = 0;
export const MAX_VOLUME = 100;
export const DEFAULT_MASTER_VOLUME = 70;
export const DEFAULT_WARMTH = 35;
export const DEFAULT_SCENE_ID: SceneId = 'rainy-study';
export const FADE_OUT_WINDOW_SEC = 10;
export const MIN_WARMTH_CUTOFF_HZ = 420;
export const MAX_WARMTH_CUTOFF_HZ = 18000;
export const MIX_CODE_PREFIX = 'LUMI-MIX1:';
export const MIX_CODE_VERSION = 1;

export const CHANNELS: readonly ChannelSpec[] = [
  {
    id: 'rain',
    noiseKind: 'rain-texture',
    filterType: 'bandpass',
    filterFreqHz: 1150,
    filterQ: 0.55,
    gainTrim: 0.85,
    lfoRateHz: 0.08,
    lfoDepthHz: 180,
    lfoGainDepth: 0.08,
    slopeDbPerOct: -3,
    spectrumCenter: 0.58,
    spectrumWidth: 0.24,
    seed: 1011,
  },
  {
    id: 'wind',
    noiseKind: 'pink',
    filterType: 'lowpass',
    filterFreqHz: 520,
    filterQ: 3.4,
    gainTrim: 0.72,
    lfoRateHz: 0.11,
    lfoDepthHz: 260,
    lfoGainDepth: 0.22,
    slopeDbPerOct: -4.5,
    spectrumCenter: 0.36,
    spectrumWidth: 0.18,
    seed: 2027,
  },
  {
    id: 'ocean',
    noiseKind: 'brown',
    filterType: 'lowpass',
    filterFreqHz: 680,
    filterQ: 0.9,
    gainTrim: 0.95,
    lfoRateHz: 0.125,
    lfoDepthHz: 320,
    lfoGainDepth: 0.42,
    slopeDbPerOct: -6,
    spectrumCenter: 0.24,
    spectrumWidth: 0.2,
    seed: 3037,
  },
  {
    id: 'cafe',
    noiseKind: 'cafe-texture',
    filterType: 'bandpass',
    filterFreqHz: 640,
    filterQ: 0.65,
    gainTrim: 0.78,
    lfoRateHz: 0.06,
    lfoDepthHz: 90,
    lfoGainDepth: 0.1,
    slopeDbPerOct: -3.5,
    spectrumCenter: 0.44,
    spectrumWidth: 0.2,
    seed: 4049,
  },
  {
    id: 'fireplace',
    noiseKind: 'fire-texture',
    filterType: 'lowpass',
    filterFreqHz: 1950,
    filterQ: 0.75,
    gainTrim: 0.82,
    lfoRateHz: 0.22,
    lfoDepthHz: 240,
    lfoGainDepth: 0.14,
    slopeDbPerOct: -5,
    spectrumCenter: 0.3,
    spectrumWidth: 0.28,
    seed: 5059,
  },
  {
    id: 'pink',
    noiseKind: 'pink',
    filterType: 'lowpass',
    filterFreqHz: 9000,
    filterQ: 0.5,
    gainTrim: 0.5,
    lfoRateHz: 0,
    lfoDepthHz: 0,
    lfoGainDepth: 0,
    slopeDbPerOct: -3,
    spectrumCenter: 0.66,
    spectrumWidth: 0.34,
    seed: 6067,
  },
  {
    id: 'brown',
    noiseKind: 'brown',
    filterType: 'lowpass',
    filterFreqHz: 1200,
    filterQ: 0.55,
    gainTrim: 0.88,
    lfoRateHz: 0,
    lfoDepthHz: 0,
    lfoGainDepth: 0,
    slopeDbPerOct: -6,
    spectrumCenter: 0.16,
    spectrumWidth: 0.2,
    seed: 7079,
  },
  {
    id: 'drone',
    noiseKind: 'drone',
    filterType: 'lowpass',
    filterFreqHz: 480,
    filterQ: 1.4,
    gainTrim: 0.22,
    lfoRateHz: 0.045,
    lfoDepthHz: 140,
    lfoGainDepth: 0.12,
    slopeDbPerOct: -9,
    spectrumCenter: 0.28,
    spectrumWidth: 0.12,
    seed: 8087,
    droneFreqsHz: [110, 164.81, 220],
  },
];

export const SCENES: readonly ScenePreset[] = [
  {
    id: 'rainy-study',
    volumes: {
      rain: 68,
      wind: 28,
      ocean: 0,
      cafe: 0,
      fireplace: 32,
      pink: 0,
      brown: 22,
      drone: 18,
    },
    warmth: 35,
  },
  {
    id: 'reading-cafe',
    volumes: {
      rain: 24,
      wind: 0,
      ocean: 0,
      cafe: 66,
      fireplace: 18,
      pink: 15,
      brown: 0,
      drone: 0,
    },
    warmth: 28,
  },
  {
    id: 'midnight-ocean',
    volumes: {
      rain: 18,
      wind: 32,
      ocean: 74,
      cafe: 0,
      fireplace: 0,
      pink: 0,
      brown: 30,
      drone: 26,
    },
    warmth: 52,
  },
  {
    id: 'cabin-fireplace',
    volumes: {
      rain: 34,
      wind: 38,
      ocean: 0,
      cafe: 0,
      fireplace: 72,
      pink: 0,
      brown: 20,
      drone: 16,
    },
    warmth: 48,
  },
  {
    id: 'brown-focus',
    volumes: {
      rain: 0,
      wind: 0,
      ocean: 0,
      cafe: 0,
      fireplace: 0,
      pink: 28,
      brown: 78,
      drone: 14,
    },
    warmth: 55,
  },
  {
    id: 'silence',
    volumes: {
      rain: 0,
      wind: 0,
      ocean: 0,
      cafe: 0,
      fireplace: 0,
      pink: 0,
      brown: 0,
      drone: 0,
    },
    warmth: DEFAULT_WARMTH,
  },
];

export function getChannelSpec(id: ChannelId): ChannelSpec {
  const found = CHANNELS.find((ch) => ch.id === id);
  if (found) return found;
  return CHANNELS[0];
}

export function getScenePreset(id: SceneId): ScenePreset {
  const found = SCENES.find((sc) => sc.id === id);
  if (found) return found;
  return SCENES[0];
}

export function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function clampVolume(value: number): number {
  return clampInt(value, MIN_VOLUME, MAX_VOLUME);
}

export function isSleepTimerPreset(value: number): value is SleepTimerPreset {
  return (
    value === 0 ||
    value === 15 ||
    value === 25 ||
    value === 45 ||
    value === 60 ||
    value === 90
  );
}

export function warmthToCutoffHz(warmth: number): number {
  const clamped = clampVolume(warmth) / 100;
  const ratio = MIN_WARMTH_CUTOFF_HZ / MAX_WARMTH_CUTOFF_HZ;
  return Math.round(MAX_WARMTH_CUTOFF_HZ * Math.pow(ratio, clamped));
}

export function createSceneMixState(
  sceneId: SceneId,
  masterVolume: number = DEFAULT_MASTER_VOLUME,
  sleepMinutes: SleepTimerPreset = 0,
): MixState {
  const preset = getScenePreset(sceneId);
  const channels = {} as Record<ChannelId, ChannelState>;
  for (const id of CHANNEL_IDS) {
    channels[id] = {
      volume: clampVolume(preset.volumes[id]),
      muted: false,
    };
  }
  return {
    channels,
    masterVolume: clampVolume(masterVolume),
    warmth: clampVolume(preset.warmth),
    sleepMinutes: isSleepTimerPreset(sleepMinutes) ? sleepMinutes : 0,
  };
}

export function createDefaultMixState(): MixState {
  return createSceneMixState(DEFAULT_SCENE_ID, DEFAULT_MASTER_VOLUME, 0);
}

export function detectActiveScene(state: MixState): SceneId | null {
  for (const scene of SCENES) {
    if (clampVolume(state.warmth) !== scene.warmth) continue;
    let matches = true;
    for (const id of CHANNEL_IDS) {
      const ch = state.channels[id];
      const effectiveVol = ch.muted ? 0 : clampVolume(ch.volume);
      if (effectiveVol !== scene.volumes[id]) {
        matches = false;
        break;
      }
    }
    if (matches) return scene.id;
  }
  return null;
}

export function computeEffectiveChannelGain(
  spec: ChannelSpec,
  channel: ChannelState,
  masterVolume: number,
  fadeFactor: number = 1,
): number {
  if (channel.muted) return 0;
  const chNorm = clampVolume(channel.volume) / 100;
  const masterNorm = clampVolume(masterVolume) / 100;
  const safeFade = Number.isFinite(fadeFactor) ? Math.min(1, Math.max(0, fadeFactor)) : 1;
  if (chNorm <= 0 || masterNorm <= 0 || safeFade <= 0) return 0;
  return Math.pow(chNorm, 1.5) * spec.gainTrim * Math.pow(masterNorm, 1.25) * safeFade;
}

export function computeMixSummary(state: MixState): MixSummary {
  let activeLayers = 0;
  let peakLayerVolume = 0;
  let sumSq = 0;
  const masterNorm = clampVolume(state.masterVolume) / 100;

  for (const id of CHANNEL_IDS) {
    const ch = state.channels[id];
    const vol = clampVolume(ch.volume);
    if (!ch.muted && vol > 0) {
      activeLayers += 1;
      if (vol > peakLayerVolume) peakLayerVolume = vol;
      const spec = getChannelSpec(id);
      const weighted = (vol / 100) * spec.gainTrim;
      sumSq += weighted * weighted;
    }
  }

  const totalEnergy =
    activeLayers === 0 ? 0 : Math.min(1, Math.sqrt(sumSq / CHANNEL_IDS.length) * 1.9 * masterNorm);

  return {
    activeLayers,
    effectiveMasterPct: activeLayers === 0 ? 0 : clampVolume(state.masterVolume),
    peakLayerVolume,
    activeSceneId: detectActiveScene(state),
    totalEnergy,
  };
}

export function computeSleepFadeFactor(
  remainingSec: number | null,
  fadeWindowSec: number = FADE_OUT_WINDOW_SEC,
): number {
  if (remainingSec === null || !Number.isFinite(remainingSec)) return 1;
  if (remainingSec <= 0) return 0;
  if (fadeWindowSec <= 0 || remainingSec >= fadeWindowSec) return 1;
  const x = remainingSec / fadeWindowSec;
  return (Math.exp(3 * x) - 1) / (Math.exp(3) - 1);
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number): string => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function serializeMixCode(state: MixState): string {
  const volumes: number[] = [];
  let muteMask = 0;
  for (let i = 0; i < CHANNEL_IDS.length; i += 1) {
    const id = CHANNEL_IDS[i];
    const ch = state.channels[id];
    volumes.push(clampVolume(ch.volume));
    if (ch.muted) {
      muteMask |= 1 << i;
    }
  }
  const payload = {
    v: MIX_CODE_VERSION,
    c: volumes,
    m: muteMask,
    g: clampVolume(state.masterVolume),
    w: clampVolume(state.warmth),
    t: isSleepTimerPreset(state.sleepMinutes) ? state.sleepMinutes : 0,
  };
  return `${MIX_CODE_PREFIX}${JSON.stringify(payload)}`;
}

export function parseMixCode(raw: string): MixParseResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'empty' };

  let jsonPart = trimmed;
  if (trimmed.startsWith('LUMI-MIX')) {
    if (!trimmed.startsWith(MIX_CODE_PREFIX)) {
      return { ok: false, error: 'invalid_version' };
    }
    jsonPart = trimmed.slice(MIX_CODE_PREFIX.length).trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonPart);
  } catch {
    return { ok: false, error: 'invalid_json' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'invalid_format' };
  }

  const record = parsed as Record<string, unknown>;
  if (record.v !== MIX_CODE_VERSION) {
    return { ok: false, error: 'invalid_version' };
  }

  if (!Array.isArray(record.c) || record.c.length !== CHANNEL_IDS.length) {
    return { ok: false, error: 'invalid_format' };
  }

  const muteMaskRaw = record.m === undefined ? 0 : record.m;
  if (
    typeof muteMaskRaw !== 'number' ||
    !Number.isInteger(muteMaskRaw) ||
    muteMaskRaw < 0 ||
    muteMaskRaw > 255
  ) {
    return { ok: false, error: 'invalid_format' };
  }

  const masterRaw = record.g === undefined ? DEFAULT_MASTER_VOLUME : record.g;
  const warmthRaw = record.w === undefined ? DEFAULT_WARMTH : record.w;
  const timerRaw = record.t === undefined ? 0 : record.t;

  if (typeof masterRaw !== 'number' || !Number.isFinite(masterRaw)) {
    return { ok: false, error: 'invalid_format' };
  }
  if (typeof warmthRaw !== 'number' || !Number.isFinite(warmthRaw)) {
    return { ok: false, error: 'invalid_format' };
  }
  if (typeof timerRaw !== 'number' || !isSleepTimerPreset(timerRaw)) {
    return { ok: false, error: 'invalid_format' };
  }

  const channels = {} as Record<ChannelId, ChannelState>;
  for (let i = 0; i < CHANNEL_IDS.length; i += 1) {
    const vol = record.c[i];
    if (typeof vol !== 'number' || !Number.isFinite(vol)) {
      return { ok: false, error: 'invalid_format' };
    }
    const id = CHANNEL_IDS[i];
    channels[id] = {
      volume: clampVolume(vol),
      muted: (muteMaskRaw & (1 << i)) !== 0,
    };
  }

  return {
    ok: true,
    state: {
      channels,
      masterVolume: clampVolume(masterRaw),
      warmth: clampVolume(warmthRaw),
      sleepMinutes: timerRaw,
    },
  };
}

/**
 * Deterministic Mulberry32 PRNG for reproducible procedural DSP noise buffers.
 */
export function createSeededRandom(seed: number = 1337): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeAndRemoveDc(buffer: Float32Array, peakTarget: number = 0.92): Float32Array {
  const n = buffer.length;
  if (n === 0) return buffer;
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    sum += buffer[i];
  }
  const mean = sum / n;
  let peak = 0;
  for (let i = 0; i < n; i += 1) {
    const centered = buffer[i] - mean;
    buffer[i] = centered;
    const abs = Math.abs(centered);
    if (abs > peak) peak = abs;
  }
  if (peak > 1e-8) {
    const scale = peakTarget / peak;
    for (let i = 0; i < n; i += 1) {
      buffer[i] *= scale;
    }
  }
  return buffer;
}

function applySeamlessLoopCrossfade(buffer: Float32Array): Float32Array {
  const n = buffer.length;
  const fadeLen = Math.min(Math.floor(n * 0.04), 4096);
  if (fadeLen < 8) return buffer;
  for (let i = 0; i < fadeLen; i += 1) {
    const t = i / fadeLen;
    const fadeIn = Math.sin(t * Math.PI * 0.5);
    const fadeOut = Math.cos(t * Math.PI * 0.5);
    const head = buffer[i];
    const tail = buffer[n - fadeLen + i];
    buffer[i] = head * fadeIn + tail * fadeOut;
    buffer[n - fadeLen + i] = tail * fadeIn + head * fadeOut;
  }
  return buffer;
}

/**
 * Generates exact Voss-McCartney pink noise (-3 dB/octave spectrum).
 */
export function generatePinkNoise(length: number, seed: number = 1011): Float32Array {
  const count = Math.max(0, Math.floor(length));
  const out = new Float32Array(count);
  if (count === 0) return out;

  const rng = createSeededRandom(seed);
  const rows = 16;
  const rowValues = new Float64Array(rows);
  let runningSum = 0;
  for (let r = 0; r < rows; r += 1) {
    const val = rng() * 2 - 1;
    rowValues[r] = val;
    runningSum += val;
  }

  for (let i = 0; i < count; i += 1) {
    let idx = i + 1;
    let row = 0;
    while ((idx & 1) === 0 && row < rows - 1) {
      idx >>= 1;
      row += 1;
    }
    runningSum -= rowValues[row];
    const nextVal = rng() * 2 - 1;
    rowValues[row] = nextVal;
    runningSum += nextVal;
    const white = rng() * 2 - 1;
    out[i] = (runningSum + white) / (rows + 1);
  }

  return normalizeAndRemoveDc(out, 0.9);
}

/**
 * Generates smooth leaky Brownian noise (-6 dB/octave spectrum).
 */
export function generateBrownNoise(length: number, seed: number = 7079): Float32Array {
  const count = Math.max(0, Math.floor(length));
  const out = new Float32Array(count);
  if (count === 0) return out;

  const rng = createSeededRandom(seed);
  let last = 0;
  for (let i = 0; i < count; i += 1) {
    const white = rng() * 2 - 1;
    last = (last + 0.025 * white) / 1.025;
    out[i] = last;
  }

  return normalizeAndRemoveDc(out, 0.9);
}

/**
 * Generates steady rain bed: pink noise base + gentle randomized droplet impulses.
 */
export function generateRainTexture(length: number, seed: number = 1011): Float32Array {
  const count = Math.max(0, Math.floor(length));
  if (count === 0) return new Float32Array(0);
  const bed = generatePinkNoise(count, seed);
  const rng = createSeededRandom(seed + 17);

  let env = 0;
  for (let i = 0; i < count; i += 1) {
    if (rng() < 0.0028) {
      env += 0.35 + rng() * 0.65;
    }
    env *= 0.985;
    const dropNoise = (rng() * 2 - 1) * env * 0.55;
    bed[i] = bed[i] * 0.8 + dropNoise;
  }

  return normalizeAndRemoveDc(bed, 0.9);
}

/**
 * Generates cozy cafe murmur: layered modulated pink noise + occasional soft ceramic room ticks.
 */
export function generateCafeTexture(length: number, seed: number = 4049): Float32Array {
  const count = Math.max(0, Math.floor(length));
  if (count === 0) return new Float32Array(0);
  const bedA = generatePinkNoise(count, seed);
  const bedB = generatePinkNoise(count, seed + 53);
  const rng = createSeededRandom(seed + 97);

  let clinkEnv = 0;
  let clinkPhase = 0;
  let clinkFreq = 0.25;
  for (let i = 0; i < count; i += 1) {
    const modA = 0.68 + 0.32 * Math.sin((i / 4800) * Math.PI * 2 + 0.4);
    const modB = 0.7 + 0.3 * Math.sin((i / 7300) * Math.PI * 2 + 2.1);
    if (rng() < 0.000045) {
      clinkEnv = 0.14 + rng() * 0.12;
      clinkPhase = 0;
      clinkFreq = 0.22 + rng() * 0.16;
    }
    const clink = clinkEnv > 0.0005 ? Math.sin(clinkPhase) * clinkEnv : 0;
    clinkPhase += clinkFreq;
    clinkEnv *= 0.996;
    bedA[i] = bedA[i] * 0.56 * modA + bedB[i] * 0.42 * modB + clink;
  }

  return normalizeAndRemoveDc(bedA, 0.88);
}

/**
 * Generates warm fireplace audio: deep brown hearth rumble + sparse crisp micro-crackle pops.
 */
export function generateFireTexture(length: number, seed: number = 5059): Float32Array {
  const count = Math.max(0, Math.floor(length));
  if (count === 0) return new Float32Array(0);
  const hearth = generateBrownNoise(count, seed);
  const rng = createSeededRandom(seed + 31);

  let crackle = 0;
  for (let i = 0; i < count; i += 1) {
    const r = rng();
    if (r < 0.00055) {
      crackle += (rng() < 0.5 ? -1 : 1) * (0.45 + rng() * 0.55);
    } else if (r < 0.0022) {
      crackle += (rng() * 2 - 1) * 0.2;
    }
    crackle *= 0.92;
    hearth[i] = hearth[i] * 0.82 + crackle * 0.48;
  }

  return normalizeAndRemoveDc(hearth, 0.92);
}

export function generateChannelBuffer(
  kind: NoiseKind,
  length: number,
  seed: number = 1011,
): Float32Array {
  let raw: Float32Array;
  if (kind === 'pink') {
    raw = generatePinkNoise(length, seed);
  } else if (kind === 'brown') {
    raw = generateBrownNoise(length, seed);
  } else if (kind === 'rain-texture') {
    raw = generateRainTexture(length, seed);
  } else if (kind === 'cafe-texture') {
    raw = generateCafeTexture(length, seed);
  } else {
    raw = generateFireTexture(length, seed);
  }
  return applySeamlessLoopCrossfade(raw);
}

export function computeEnergyRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i];
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / samples.length);
}

export function computePeakAmplitude(samples: Float32Array): number {
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
  }
  return peak;
}

/**
 * Computes normalized spectral preview bars (0..1) for the pure-TS offline visualizer.
 */
export function buildSpectrumPreviewBars(state: MixState, barCount: number = 24): number[] {
  const count = Math.max(4, Math.floor(barCount));
  const bars: number[] = [];
  const warmthNorm = clampVolume(state.warmth) / 100;
  const masterNorm = clampVolume(state.masterVolume) / 100;

  for (let i = 0; i < count; i += 1) {
    const pos = i / (count - 1);
    let energy = 0;
    for (const spec of CHANNELS) {
      const ch = state.channels[spec.id];
      if (ch.muted || ch.volume <= 0) continue;
      const dist = (pos - spec.spectrumCenter) / spec.spectrumWidth;
      const bell = Math.exp(-0.5 * dist * dist);
      energy += (clampVolume(ch.volume) / 100) * spec.gainTrim * bell;
    }
    // High-frequency tilt attenuation based on warmth low-pass setting
    const tiltAttenuation = 1 - warmthNorm * Math.pow(pos, 1.35) * 0.72;
    const normalized = Math.min(1, Math.max(0, energy * tiltAttenuation * masterNorm * 0.92));
    bars.push(normalized);
  }

  return bars;
}

export function estimateChannelLevel(
  spec: ChannelSpec,
  channel: ChannelState,
  masterVolume: number,
  warmth: number,
  elapsedSec: number,
  isPlaying: boolean,
): number {
  if (!isPlaying || channel.muted || channel.volume <= 0 || masterVolume <= 0) {
    return 0;
  }
  const base = (clampVolume(channel.volume) / 100) * (clampVolume(masterVolume) / 100);
  const warmthTilt = 1 - (clampVolume(warmth) / 100) * spec.spectrumCenter * 0.25;
  const rate = spec.lfoRateHz > 0 ? spec.lfoRateHz : 0.35;
  const depth = spec.lfoGainDepth > 0 ? Math.min(0.45, spec.lfoGainDepth) : 0.08;
  const wave = 1 + Math.sin(elapsedSec * Math.PI * 2 * rate + spec.seed * 0.01) * depth;
  return Math.min(1, Math.max(0, base * warmthTilt * wave));
}
