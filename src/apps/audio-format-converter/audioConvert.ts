export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const DEMO_SAMPLE_RATE = 44100;
export const DEMO_DURATION_SEC = 3;
export const DEFAULT_WAVEFORM_PEAKS = 120;
export const DEFAULT_NORMALIZE_PEAK_DB = -1;
export const MIN_NORMALIZE_PEAK_DB = -12;
export const MAX_NORMALIZE_PEAK_DB = 0;
export const MIN_FADE_SEC = 0;
export const MAX_FADE_SEC = 10;

export const SAMPLE_RATES = [48000, 44100, 22050, 16000] as const;
export type SampleRateOption = (typeof SAMPLE_RATES)[number];

export const TARGET_FORMATS = ['wav16', 'wav24', 'mp3', 'ogg', 'm4a', 'webm'] as const;
export type TargetFormat = (typeof TARGET_FORMATS)[number];

export const LOSSY_BITRATES = [64, 96, 128, 160, 192, 256, 320] as const;
export type LossyBitrate = (typeof LOSSY_BITRATES)[number];

export type ChannelMode = 'keep' | 'mono';
export type BitrateMode = 'cbr' | 'vbr';

export type CompatPlatform = 'ios' | 'android' | 'web' | 'discord' | 'podcast';
export type CompatSupport = 'yes' | 'partial' | 'no';

export type WavHeaderInfo = {
  formatCode: number;
  channels: number;
  sampleRate: number;
  byteRate: number;
  blockAlign: number;
  bitsPerSample: number;
  dataOffset: number;
  dataSize: number;
  frameCount: number;
  durationSec: number;
  bitrateKbps: number;
};

export type AudioMetrics = {
  durationSec: number;
  frameCount: number;
  channels: number;
  sampleRate: number;
  peakLinear: number;
  peakDbfs: number;
  rmsLinear: number;
  rmsDbfs: number;
  clippedSamples: number;
  crestFactorDb: number;
};

export type FormatSpec = {
  id: TargetFormat;
  extension: string;
  lossless: boolean;
  bitDepth?: 16 | 24;
  defaultBitrateKbps: number;
  minBitrateKbps: number;
  maxBitrateKbps: number;
  overheadBytes: number;
  mimeCandidates: readonly string[];
  codecLabel: string;
  compat: Record<CompatPlatform, CompatSupport>;
};

export type FormatEstimate = {
  id: TargetFormat;
  extension: string;
  lossless: boolean;
  bitrateKbps: number;
  estimatedBytes: number;
  compressionRatio: number;
  savingsFraction: number;
  compat: Record<CompatPlatform, CompatSupport>;
};

export type ConversionOptions = {
  targetFormat: TargetFormat;
  bitrateKbps: number;
  bitrateMode: BitrateMode;
  sampleRate: SampleRateOption;
  channelMode: ChannelMode;
  normalizeEnabled: boolean;
  normalizePeakDb: number;
  fadeInSec: number;
  fadeOutSec: number;
};

export type ValidationErrorCode =
  | 'invalid_sample_rate'
  | 'invalid_bitrate'
  | 'invalid_normalize_db'
  | 'invalid_fade_in'
  | 'invalid_fade_out'
  | 'invalid_format';

export type ValidationResult =
  | { ok: true }
  | { ok: false; error: ValidationErrorCode };

export type ProcessedAudioResult = {
  channels: Float32Array[];
  sampleRate: number;
  beforeMetrics: AudioMetrics;
  afterMetrics: AudioMetrics;
  appliedGainDb: number;
  waveformPeaks: number[];
  wav16Bytes: number;
  wav24Bytes: number;
};

export const FORMAT_SPECS: Record<TargetFormat, FormatSpec> = {
  wav16: {
    id: 'wav16',
    extension: 'wav',
    lossless: true,
    bitDepth: 16,
    defaultBitrateKbps: 1411,
    minBitrateKbps: 256,
    maxBitrateKbps: 4608,
    overheadBytes: 44,
    mimeCandidates: ['audio/wav'],
    codecLabel: 'PCM 16-bit',
    compat: { ios: 'yes', android: 'yes', web: 'yes', discord: 'yes', podcast: 'partial' },
  },
  wav24: {
    id: 'wav24',
    extension: 'wav',
    lossless: true,
    bitDepth: 24,
    defaultBitrateKbps: 2117,
    minBitrateKbps: 384,
    maxBitrateKbps: 6912,
    overheadBytes: 44,
    mimeCandidates: ['audio/wav'],
    codecLabel: 'PCM 24-bit',
    compat: { ios: 'yes', android: 'yes', web: 'partial', discord: 'yes', podcast: 'no' },
  },
  mp3: {
    id: 'mp3',
    extension: 'mp3',
    lossless: false,
    defaultBitrateKbps: 192,
    minBitrateKbps: 64,
    maxBitrateKbps: 320,
    overheadBytes: 1024,
    mimeCandidates: ['audio/mpeg'],
    codecLabel: 'MP3 (LAME)',
    compat: { ios: 'yes', android: 'yes', web: 'yes', discord: 'yes', podcast: 'yes' },
  },
  ogg: {
    id: 'ogg',
    extension: 'ogg',
    lossless: false,
    defaultBitrateKbps: 128,
    minBitrateKbps: 64,
    maxBitrateKbps: 256,
    overheadBytes: 2048,
    mimeCandidates: ['audio/ogg;codecs=opus', 'audio/ogg;codecs=vorbis', 'audio/ogg'],
    codecLabel: 'OGG Opus / Vorbis',
    compat: { ios: 'partial', android: 'yes', web: 'yes', discord: 'yes', podcast: 'no' },
  },
  m4a: {
    id: 'm4a',
    extension: 'm4a',
    lossless: false,
    defaultBitrateKbps: 192,
    minBitrateKbps: 96,
    maxBitrateKbps: 320,
    overheadBytes: 2048,
    mimeCandidates: ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/aac'],
    codecLabel: 'M4A (AAC-LC)',
    compat: { ios: 'yes', android: 'yes', web: 'yes', discord: 'partial', podcast: 'yes' },
  },
  webm: {
    id: 'webm',
    extension: 'webm',
    lossless: false,
    defaultBitrateKbps: 128,
    minBitrateKbps: 64,
    maxBitrateKbps: 256,
    overheadBytes: 1536,
    mimeCandidates: ['audio/webm;codecs=opus', 'audio/webm'],
    codecLabel: 'WebM (Opus)',
    compat: { ios: 'partial', android: 'yes', web: 'yes', discord: 'yes', podcast: 'no' },
  },
};

export function createDefaultOptions(): ConversionOptions {
  return {
    targetFormat: 'wav16',
    bitrateKbps: 192,
    bitrateMode: 'cbr',
    sampleRate: 44100,
    channelMode: 'keep',
    normalizeEnabled: false,
    normalizePeakDb: DEFAULT_NORMALIZE_PEAK_DB,
    fadeInSec: 0,
    fadeOutSec: 0,
  };
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function linearToDb(linear: number): number {
  if (!Number.isFinite(linear) || linear <= 1e-6) return -120;
  return 20 * Math.log10(linear);
}

export function dbToLinear(db: number): number {
  if (!Number.isFinite(db)) return 1;
  return Math.pow(10, db / 20);
}

export function formatDuration(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${mins}:${String(whole).padStart(2, '0')}.${tenths}`;
}

export function slugifyFileName(name: string): string {
  const stem = name.replace(/\.[^.]+$/, '');
  const cleaned = stem
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'converted-audio';
}

export function validateOptions(opts: ConversionOptions): ValidationResult {
  if (!TARGET_FORMATS.includes(opts.targetFormat)) {
    return { ok: false, error: 'invalid_format' };
  }
  if (!SAMPLE_RATES.includes(opts.sampleRate)) {
    return { ok: false, error: 'invalid_sample_rate' };
  }
  if (!Number.isFinite(opts.bitrateKbps) || opts.bitrateKbps < 64 || opts.bitrateKbps > 320) {
    return { ok: false, error: 'invalid_bitrate' };
  }
  if (
    !Number.isFinite(opts.normalizePeakDb) ||
    opts.normalizePeakDb < MIN_NORMALIZE_PEAK_DB ||
    opts.normalizePeakDb > MAX_NORMALIZE_PEAK_DB
  ) {
    return { ok: false, error: 'invalid_normalize_db' };
  }
  if (!Number.isFinite(opts.fadeInSec) || opts.fadeInSec < MIN_FADE_SEC || opts.fadeInSec > MAX_FADE_SEC) {
    return { ok: false, error: 'invalid_fade_in' };
  }
  if (!Number.isFinite(opts.fadeOutSec) || opts.fadeOutSec < MIN_FADE_SEC || opts.fadeOutSec > MAX_FADE_SEC) {
    return { ok: false, error: 'invalid_fade_out' };
  }
  return { ok: true };
}

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(view.getUint8(offset + i));
  }
  return out;
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export function parseWavHeader(bytes: Uint8Array): WavHeaderInfo {
  if (bytes.byteLength < 44) {
    throw new Error('WAV buffer is too short (minimum 44 bytes).');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (readAscii(view, 0, 4) !== 'RIFF' || readAscii(view, 8, 4) !== 'WAVE') {
    throw new Error('Invalid RIFF/WAVE signature.');
  }

  let offset = 12;
  let fmtFound = false;
  let dataFound = false;
  let formatCode = 0;
  let channels = 0;
  let sampleRate = 0;
  let byteRate = 0;
  let blockAlign = 0;
  let bitsPerSample = 0;
  let dataOffset = 0;
  let dataSize = 0;

  while (offset + 8 <= bytes.byteLength) {
    const chunkId = readAscii(view, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const chunkDataOffset = offset + 8;

    if (chunkId === 'fmt ') {
      if (chunkSize < 16 || chunkDataOffset + 16 > bytes.byteLength) {
        throw new Error('Invalid WAV fmt chunk.');
      }
      formatCode = view.getUint16(chunkDataOffset, true);
      channels = view.getUint16(chunkDataOffset + 2, true);
      sampleRate = view.getUint32(chunkDataOffset + 4, true);
      byteRate = view.getUint32(chunkDataOffset + 8, true);
      blockAlign = view.getUint16(chunkDataOffset + 12, true);
      bitsPerSample = view.getUint16(chunkDataOffset + 14, true);
      fmtFound = true;
    } else if (chunkId === 'data') {
      dataOffset = chunkDataOffset;
      const available = Math.max(0, bytes.byteLength - chunkDataOffset);
      dataSize = Math.min(chunkSize, available);
      dataFound = true;
      break;
    }

    // RIFF chunks are padded to even byte boundaries
    const paddedSize = chunkSize + (chunkSize % 2);
    offset = chunkDataOffset + paddedSize;
  }

  if (!fmtFound || !dataFound) {
    throw new Error('Missing fmt or data chunk in WAV file.');
  }
  if (channels <= 0 || sampleRate <= 0 || bitsPerSample <= 0 || blockAlign <= 0) {
    throw new Error('Invalid WAV stream parameters.');
  }

  const frameCount = Math.floor(dataSize / blockAlign);
  const durationSec = frameCount / sampleRate;
  const bitrateKbps = (sampleRate * channels * bitsPerSample) / 1000;

  return {
    formatCode,
    channels,
    sampleRate,
    byteRate,
    blockAlign,
    bitsPerSample,
    dataOffset,
    dataSize,
    frameCount,
    durationSec,
    bitrateKbps,
  };
}

export function analyzeChannels(channels: readonly Float32Array[], sampleRate: number): AudioMetrics {
  const numChannels = channels.length;
  const frameCount = numChannels > 0 ? channels[0].length : 0;
  const safeRate = sampleRate > 0 ? sampleRate : DEMO_SAMPLE_RATE;

  if (numChannels === 0 || frameCount === 0) {
    return {
      durationSec: 0,
      frameCount: 0,
      channels: numChannels,
      sampleRate: safeRate,
      peakLinear: 0,
      peakDbfs: -120,
      rmsLinear: 0,
      rmsDbfs: -120,
      clippedSamples: 0,
      crestFactorDb: 0,
    };
  }

  let peakLinear = 0;
  let sumSq = 0;
  let totalSamples = 0;
  let clippedSamples = 0;

  for (let c = 0; c < numChannels; c++) {
    const ch = channels[c];
    const len = ch.length;
    totalSamples += len;
    for (let i = 0; i < len; i++) {
      const sample = ch[i];
      const abs = Math.abs(sample);
      if (abs > peakLinear) peakLinear = abs;
      if (abs >= 0.9999) clippedSamples++;
      sumSq += sample * sample;
    }
  }

  const rmsLinear = totalSamples > 0 ? Math.sqrt(sumSq / totalSamples) : 0;
  const peakDbfs = linearToDb(peakLinear);
  const rmsDbfs = linearToDb(rmsLinear);
  const crestFactorDb = peakLinear > 1e-6 && rmsLinear > 1e-6 ? peakDbfs - rmsDbfs : 0;

  return {
    durationSec: frameCount / safeRate,
    frameCount,
    channels: numChannels,
    sampleRate: safeRate,
    peakLinear,
    peakDbfs,
    rmsLinear,
    rmsDbfs,
    clippedSamples,
    crestFactorDb,
  };
}

export function downmixToMono(channels: readonly Float32Array[]): Float32Array[] {
  if (channels.length === 0) return [];
  if (channels.length === 1) return [new Float32Array(channels[0])];

  const frameCount = channels[0].length;
  const mono = new Float32Array(frameCount);
  const invCount = 1 / channels.length;

  for (let i = 0; i < frameCount; i++) {
    let sum = 0;
    for (let c = 0; c < channels.length; c++) {
      sum += channels[c][i] ?? 0;
    }
    mono[i] = sum * invCount;
  }

  return [mono];
}

export function resampleLinear(
  channels: readonly Float32Array[],
  srcRate: number,
  dstRate: number,
): Float32Array[] {
  if (srcRate <= 0 || dstRate <= 0) {
    throw new Error('Sample rates must be positive.');
  }
  if (channels.length === 0) return [];
  if (srcRate === dstRate) {
    return channels.map((ch) => new Float32Array(ch));
  }

  const srcLen = channels[0].length;
  if (srcLen === 0) return channels.map(() => new Float32Array(0));

  const ratio = srcRate / dstRate;
  const dstLen = Math.max(1, Math.round(srcLen / ratio));

  return channels.map((src) => {
    const dst = new Float32Array(dstLen);
    const maxIdx = src.length - 1;
    for (let i = 0; i < dstLen; i++) {
      const pos = i * ratio;
      const idx0 = Math.floor(pos);
      const idx1 = Math.min(maxIdx, idx0 + 1);
      const frac = pos - idx0;
      const s0 = src[Math.min(maxIdx, idx0)];
      const s1 = src[idx1];
      dst[i] = s0 + (s1 - s0) * frac;
    }
    return dst;
  });
}

export function applyFades(
  channels: readonly Float32Array[],
  sampleRate: number,
  fadeInSec: number,
  fadeOutSec: number,
): Float32Array[] {
  if (channels.length === 0) return [];
  const safeIn = clamp(fadeInSec, 0, MAX_FADE_SEC);
  const safeOut = clamp(fadeOutSec, 0, MAX_FADE_SEC);
  const frameCount = channels[0].length;
  if (frameCount === 0 || (safeIn === 0 && safeOut === 0)) {
    return channels.map((ch) => new Float32Array(ch));
  }

  const fadeInSamples = Math.min(frameCount, Math.round(safeIn * sampleRate));
  const fadeOutSamples = Math.min(frameCount, Math.round(safeOut * sampleRate));

  return channels.map((src) => {
    const dst = new Float32Array(src);
    if (fadeInSamples > 0) {
      for (let i = 0; i < fadeInSamples; i++) {
        dst[i] *= i / fadeInSamples;
      }
    }
    if (fadeOutSamples > 0) {
      const start = frameCount - fadeOutSamples;
      for (let i = 0; i < fadeOutSamples; i++) {
        const gain = (fadeOutSamples - 1 - i) / fadeOutSamples;
        dst[start + i] *= Math.max(0, gain);
      }
    }
    return dst;
  });
}

export function normalizePeakDb(
  channels: readonly Float32Array[],
  targetDb: number,
): {
  channels: Float32Array[];
  appliedGainDb: number;
  peakBeforeDb: number;
  peakAfterDb: number;
} {
  if (channels.length === 0 || channels[0].length === 0) {
    return {
      channels: channels.map((ch) => new Float32Array(ch)),
      appliedGainDb: 0,
      peakBeforeDb: -120,
      peakAfterDb: -120,
    };
  }

  let peak = 0;
  for (let c = 0; c < channels.length; c++) {
    const ch = channels[c];
    for (let i = 0; i < ch.length; i++) {
      const abs = Math.abs(ch[i]);
      if (abs > peak) peak = abs;
    }
  }

  const peakBeforeDb = linearToDb(peak);
  if (peak <= 1e-6) {
    return {
      channels: channels.map((ch) => new Float32Array(ch)),
      appliedGainDb: 0,
      peakBeforeDb: -120,
      peakAfterDb: -120,
    };
  }

  const safeTargetDb = clamp(targetDb, -60, 0);
  const targetLinear = dbToLinear(safeTargetDb);
  const gain = targetLinear / peak;
  const appliedGainDb = linearToDb(gain);

  const out = channels.map((src) => {
    const dst = new Float32Array(src.length);
    for (let i = 0; i < src.length; i++) {
      dst[i] = clamp(src[i] * gain, -1, 1);
    }
    return dst;
  });

  return {
    channels: out,
    appliedGainDb,
    peakBeforeDb,
    peakAfterDb: safeTargetDb,
  };
}

function writeWavHeader(
  view: DataView,
  channels: number,
  sampleRate: number,
  bitsPerSample: 16 | 24,
  dataSize: number,
): void {
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = channels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // audio format = PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);
}

export function encodeWavPcm16(
  channels: readonly Float32Array[],
  sampleRate: number,
): Uint8Array<ArrayBuffer> {
  if (channels.length === 0) {
    throw new Error('At least one audio channel is required.');
  }
  const numChannels = channels.length;
  const frameCount = channels[0].length;
  const dataSize = frameCount * numChannels * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeWavHeader(view, numChannels, Math.round(sampleRate), 16, dataSize);

  let offset = 44;
  for (let i = 0; i < frameCount; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = clamp(channels[c][i] ?? 0, -1, 1);
      const int16 = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
      view.setInt16(offset, clamp(int16, -32768, 32767), true);
      offset += 2;
    }
  }

  return new Uint8Array(buffer);
}

export function encodeWavPcm24(
  channels: readonly Float32Array[],
  sampleRate: number,
): Uint8Array<ArrayBuffer> {
  if (channels.length === 0) {
    throw new Error('At least one audio channel is required.');
  }
  const numChannels = channels.length;
  const frameCount = channels[0].length;
  const dataSize = frameCount * numChannels * 3;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeWavHeader(view, numChannels, Math.round(sampleRate), 24, dataSize);

  let offset = 44;
  for (let i = 0; i < frameCount; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = clamp(channels[c][i] ?? 0, -1, 1);
      const int24 = s < 0 ? Math.round(s * 0x800000) : Math.round(s * 0x7fffff);
      const clamped = clamp(int24, -8388608, 8388607);
      const u = clamped < 0 ? clamped + 0x1000000 : clamped;
      view.setUint8(offset, u & 0xff);
      view.setUint8(offset + 1, (u >> 8) & 0xff);
      view.setUint8(offset + 2, (u >> 16) & 0xff);
      offset += 3;
    }
  }

  return new Uint8Array(buffer);
}

export function buildWaveformPeaks(
  channels: readonly Float32Array[],
  bucketCount = DEFAULT_WAVEFORM_PEAKS,
): number[] {
  const safeBuckets = Math.max(1, Math.min(512, Math.round(bucketCount)));
  if (channels.length === 0 || channels[0].length === 0) {
    return Array.from({ length: safeBuckets }, () => 0);
  }

  const frameCount = channels[0].length;
  const peaks: number[] = [];
  let maxPeak = 0;

  for (let b = 0; b < safeBuckets; b++) {
    const start = Math.floor((b * frameCount) / safeBuckets);
    const end = Math.max(start + 1, Math.floor(((b + 1) * frameCount) / safeBuckets));
    let bucketMax = 0;

    for (let c = 0; c < channels.length; c++) {
      const ch = channels[c];
      for (let i = start; i < end && i < ch.length; i++) {
        const abs = Math.abs(ch[i]);
        if (abs > bucketMax) bucketMax = abs;
      }
    }

    peaks.push(bucketMax);
    if (bucketMax > maxPeak) maxPeak = bucketMax;
  }

  if (maxPeak <= 1e-6) return peaks.map(() => 0);
  return peaks.map((p) => clamp(p / maxPeak, 0, 1));
}

export function processAudioPipeline(
  sourceChannels: readonly Float32Array[],
  sourceSampleRate: number,
  options: ConversionOptions,
  waveformBuckets = DEFAULT_WAVEFORM_PEAKS,
): ProcessedAudioResult {
  const beforeMetrics = analyzeChannels(sourceChannels, sourceSampleRate);

  let working =
    options.channelMode === 'mono'
      ? downmixToMono(sourceChannels)
      : sourceChannels.map((ch) => new Float32Array(ch));

  working = resampleLinear(working, sourceSampleRate, options.sampleRate);

  let appliedGainDb = 0;
  if (options.normalizeEnabled) {
    const norm = normalizePeakDb(working, options.normalizePeakDb);
    working = norm.channels;
    appliedGainDb = norm.appliedGainDb;
  }

  if (options.fadeInSec > 0 || options.fadeOutSec > 0) {
    working = applyFades(working, options.sampleRate, options.fadeInSec, options.fadeOutSec);
  }

  const afterMetrics = analyzeChannels(working, options.sampleRate);
  const waveformPeaks = buildWaveformPeaks(working, waveformBuckets);
  const wav16Bytes = 44 + afterMetrics.frameCount * afterMetrics.channels * 2;
  const wav24Bytes = 44 + afterMetrics.frameCount * afterMetrics.channels * 3;

  return {
    channels: working,
    sampleRate: options.sampleRate,
    beforeMetrics,
    afterMetrics,
    appliedGainDb,
    waveformPeaks,
    wav16Bytes,
    wav24Bytes,
  };
}

export function generateSampleChordWav(
  sampleRate = DEMO_SAMPLE_RATE,
  durationSec = DEMO_DURATION_SEC,
): { wavBytes: Uint8Array<ArrayBuffer>; channels: Float32Array[]; sampleRate: number } {
  const safeRate = Math.max(8000, Math.round(sampleRate));
  const safeDur = clamp(durationSec, 0.5, 10);
  const frameCount = Math.round(safeRate * safeDur);
  const left = new Float32Array(frameCount);
  const right = new Float32Array(frameCount);

  // Warm Fmaj9 studio synth chord (F3, A3, C4, E4, G4) with gentle stereo spread
  const freqs = [174.61, 220.0, 261.63, 329.63, 392.0];
  const pans = [0.45, 0.25, 0.5, 0.78, 0.65];

  for (let i = 0; i < frameCount; i++) {
    const t = i / safeRate;
    const attack = Math.min(1, t / 0.14);
    const release = Math.min(1, Math.max(0, (safeDur - t) / 0.45));
    const shimmer = 0.85 + 0.15 * Math.sin(2 * Math.PI * 2.0 * t);
    const env = attack * release * shimmer;

    let sampleL = 0;
    let sampleR = 0;

    for (let v = 0; v < freqs.length; v++) {
      const f = freqs[v];
      const detune = (v - 2) * 0.35;
      const fundamental = Math.sin(2 * Math.PI * (f + detune) * t);
      const harmonic = 0.22 * Math.sin(2 * Math.PI * (f * 2) * t + v * 0.4);
      const sub = v === 0 ? 0.25 * Math.sin(2 * Math.PI * (f * 0.5) * t) : 0;
      const voice = (fundamental + harmonic + sub) * (0.28 / freqs.length) * 1.9;

      const angle = pans[v] * (Math.PI / 2);
      sampleL += voice * Math.cos(angle);
      sampleR += voice * Math.sin(angle);
    }

    // Soft rhythmic pulse so waveform peaks look dynamic & informative
    const pulse = 0.78 + 0.22 * Math.pow(Math.max(0, Math.sin(Math.PI * 2.0 * t)), 2);
    left[i] = clamp(sampleL * env * pulse * 0.9, -0.98, 0.98);
    right[i] = clamp(sampleR * env * pulse * 0.9, -0.98, 0.98);
  }

  const channels = [left, right];
  const wavBytes = encodeWavPcm16(channels, safeRate);
  return { wavBytes, channels, sampleRate: safeRate };
}

export function estimateFormatSizes(input: {
  durationSec: number;
  sampleRate: number;
  channels: number;
  selectedBitrateKbps: number;
}): FormatEstimate[] {
  const duration = Math.max(0, Number.isFinite(input.durationSec) ? input.durationSec : 0);
  const sampleRate = Math.max(1, Math.round(input.sampleRate));
  const channels = Math.max(1, Math.round(input.channels));
  const frameCount = Math.round(duration * sampleRate);
  const wav16Bytes = 44 + frameCount * channels * 2;
  const wav24Bytes = 44 + frameCount * channels * 3;

  return TARGET_FORMATS.map((id) => {
    const spec = FORMAT_SPECS[id];
    let bitrateKbps: number;
    let estimatedBytes: number;

    if (id === 'wav16') {
      bitrateKbps = (sampleRate * channels * 16) / 1000;
      estimatedBytes = wav16Bytes;
    } else if (id === 'wav24') {
      bitrateKbps = (sampleRate * channels * 24) / 1000;
      estimatedBytes = wav24Bytes;
    } else {
      bitrateKbps = clamp(Math.round(input.selectedBitrateKbps), spec.minBitrateKbps, spec.maxBitrateKbps);
      const audioBytes = Math.round((duration * bitrateKbps * 1000) / 8);
      estimatedBytes = spec.overheadBytes + audioBytes;
    }

    const safeBytes = Math.max(1, estimatedBytes);
    const compressionRatio = wav16Bytes / safeBytes;
    const savingsFraction = (wav16Bytes - estimatedBytes) / Math.max(1, wav16Bytes);

    return {
      id,
      extension: spec.extension,
      lossless: spec.lossless,
      bitrateKbps,
      estimatedBytes,
      compressionRatio,
      savingsFraction,
      compat: spec.compat,
    };
  });
}

function quoteArg(value: string): string {
  const safe = value.replaceAll('"', '\\"');
  return `"${safe}"`;
}

function mp3VbrQuality(bitrateKbps: number): number {
  if (bitrateKbps >= 245) return 0;
  if (bitrateKbps >= 220) return 1;
  if (bitrateKbps >= 190) return 2;
  if (bitrateKbps >= 165) return 3;
  if (bitrateKbps >= 140) return 4;
  if (bitrateKbps >= 115) return 5;
  if (bitrateKbps >= 90) return 6;
  return 7;
}

export function buildFfmpegCommand(opts: {
  inputFileName: string;
  outputBaseName: string;
  format: TargetFormat;
  bitrateKbps: number;
  bitrateMode: BitrateMode;
  sampleRate: SampleRateOption;
  channelMode: ChannelMode;
  normalizeEnabled: boolean;
  normalizePeakDb: number;
  fadeInSec: number;
  fadeOutSec: number;
  durationSec: number;
}): string {
  const spec = FORMAT_SPECS[opts.format];
  const base = slugifyFileName(opts.outputBaseName || opts.inputFileName);
  const inputFile = opts.inputFileName.trim() || 'input.wav';
  const outputFile = `${base}.${spec.extension}`;
  const clampedBr = clamp(Math.round(opts.bitrateKbps), spec.minBitrateKbps, spec.maxBitrateKbps);

  const parts: string[] = ['ffmpeg', '-i', quoteArg(inputFile)];

  const filters: string[] = [];
  if (opts.fadeInSec > 0) {
    filters.push(`afade=t=in:st=0:d=${opts.fadeInSec.toFixed(2)}`);
  }
  if (opts.fadeOutSec > 0 && opts.durationSec > opts.fadeOutSec) {
    const fadeStart = Math.max(0, opts.durationSec - opts.fadeOutSec);
    filters.push(`afade=t=out:st=${fadeStart.toFixed(2)}:d=${opts.fadeOutSec.toFixed(2)}`);
  }
  if (opts.normalizeEnabled) {
    const tp = clamp(opts.normalizePeakDb, -12, 0).toFixed(1);
    filters.push(`loudnorm=I=-16:TP=${tp}:LRA=11`);
  }

  if (filters.length > 0) {
    parts.push('-af', quoteArg(filters.join(',')));
  }

  parts.push('-ar', String(opts.sampleRate));
  if (opts.channelMode === 'mono') {
    parts.push('-ac', '1');
  }

  if (opts.format === 'wav16') {
    parts.push('-c:a', 'pcm_s16le');
  } else if (opts.format === 'wav24') {
    parts.push('-c:a', 'pcm_s24le');
  } else if (opts.format === 'mp3') {
    parts.push('-c:a', 'libmp3lame');
    if (opts.bitrateMode === 'vbr') {
      parts.push('-q:a', String(mp3VbrQuality(clampedBr)));
    } else {
      parts.push('-b:a', `${clampedBr}k`);
    }
  } else if (opts.format === 'ogg') {
    parts.push('-c:a', 'libopus', '-b:a', `${clampedBr}k`);
    if (opts.bitrateMode === 'cbr') {
      parts.push('-vbr', 'off');
    } else {
      parts.push('-vbr', 'on');
    }
  } else if (opts.format === 'm4a') {
    parts.push('-c:a', 'aac', '-b:a', `${clampedBr}k`, '-movflags', '+faststart');
  } else if (opts.format === 'webm') {
    parts.push('-c:a', 'libopus', '-b:a', `${clampedBr}k`, '-vbr', opts.bitrateMode === 'vbr' ? 'on' : 'off');
  }

  parts.push(quoteArg(outputFile));
  return parts.join(' ');
}
