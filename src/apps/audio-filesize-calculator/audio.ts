import type { CsvLayout } from '../../lib/i18n/format';

export type EstimatorMode = 'size' | 'duration';

export type AudioFormat = 'wav' | 'flac' | 'alac' | 'mp3' | 'aac' | 'opus' | 'ogg';

export type StorageUnit = 'MB' | 'GB';

export type SampleRate = 8000 | 16000 | 22050 | 44100 | 48000 | 88200 | 96000 | 192000;
export type BitDepth = 8 | 16 | 24 | 32;
export type ChannelCount = 1 | 2 | 4 | 6 | 8;

export const DECIMAL_KB = 1_000;
export const DECIMAL_MB = 1_000_000;
export const DECIMAL_GB = 1_000_000_000;
export const BINARY_MIB = 1_048_576;
export const BINARY_GIB = 1_073_741_824;

export const MAX_DURATION_SECONDS = 36_000_000; // 10,000 hours
export const MAX_STORAGE_BYTES = 1_000_000 * DECIMAL_GB; // 1 PB
export const MAX_FILE_COUNT = 100_000;

export const SAMPLE_RATES: readonly SampleRate[] = [
  8000, 16000, 22050, 44100, 48000, 88200, 96000, 192000,
];

export const BIT_DEPTHS: readonly BitDepth[] = [8, 16, 24, 32];

export const CHANNEL_OPTIONS: readonly ChannelCount[] = [1, 2, 4, 6, 8];

export const AUDIO_FORMATS: readonly AudioFormat[] = [
  'wav',
  'flac',
  'alac',
  'mp3',
  'aac',
  'opus',
  'ogg',
];

export const FORMAT_BITRATES: Readonly<Record<'mp3' | 'aac' | 'opus' | 'ogg', readonly number[]>> = {
  mp3: [64, 96, 128, 160, 192, 256, 320],
  aac: [64, 96, 128, 160, 192, 256, 320],
  opus: [24, 32, 48, 64, 96, 128, 160, 192],
  ogg: [64, 96, 128, 160, 192, 256, 320],
};

export const LOSSLESS_RATIOS = {
  flac: { typical: 0.55, min: 0.4, max: 0.7 },
  alac: { typical: 0.58, min: 0.45, max: 0.72 },
} as const;

export const DOWNLOAD_SPEEDS_MBPS = [10, 50, 100] as const;

export type ValidationErrorCode =
  | 'invalidMode'
  | 'invalidFormat'
  | 'invalidDuration'
  | 'durationZero'
  | 'durationTooLong'
  | 'invalidStorage'
  | 'storageTooLarge'
  | 'invalidSampleRate'
  | 'invalidBitDepth'
  | 'invalidChannels'
  | 'invalidBitrate'
  | 'invalidFileCount';

export type AudioResult<T> = { ok: true; value: T } | { ok: false; error: ValidationErrorCode };

export type AudioSettings = {
  format: AudioFormat;
  sampleRate: SampleRate;
  bitDepth: BitDepth;
  channels: ChannelCount;
  bitrateKbps: number;
};

export type SizeModeInput = AudioSettings & {
  mode: 'size';
  hours: number;
  minutes: number;
  seconds: number;
  fileCount: number;
};

export type DurationModeInput = AudioSettings & {
  mode: 'duration';
  storageValue: number;
  storageUnit: StorageUnit;
  fileCount: number;
};

export type AudioInput = SizeModeInput | DurationModeInput;

export type SizeEstimate = {
  mode: 'size';
  format: AudioFormat;
  isLosslessEstimate: boolean;
  ratioTypical: number;
  ratioMin: number;
  ratioMax: number;
  durationSeconds: number;
  fileCount: number;
  bitsPerSecond: number;
  bitrateKbps: number;
  pcmBitsPerSecond: number | null;
  bytesPerSecond: number;
  perFileBytes: number;
  totalBytes: number;
  decimalMB: number;
  decimalGB: number;
  binaryMiB: number;
  binaryGiB: number;
  minTotalBytes: number | null;
  maxTotalBytes: number | null;
  minBitrateKbps: number | null;
  maxBitrateKbps: number | null;
  tracksPerGB: number;
  downloadSeconds: { speedMbps: number; seconds: number }[];
  comparison: ComparisonSizeRow[];
};

export type DurationEstimate = {
  mode: 'duration';
  format: AudioFormat;
  isLosslessEstimate: boolean;
  ratioTypical: number;
  ratioMin: number;
  ratioMax: number;
  storageBytes: number;
  perFileBudgetBytes: number;
  fileCount: number;
  bitsPerSecond: number;
  bitrateKbps: number;
  pcmBitsPerSecond: number | null;
  bytesPerSecond: number;
  maxTotalSeconds: number;
  maxPerFileSeconds: number;
  formattedTotalDuration: string;
  formattedPerFileDuration: string;
  minTotalSeconds: number | null;
  maxRangeTotalSeconds: number | null;
  formattedMinTotalDuration: string | null;
  formattedMaxTotalDuration: string | null;
  comparison: ComparisonDurationRow[];
};

export type AudioEstimate = SizeEstimate | DurationEstimate;

export type ComparisonPresetId =
  'wav-cd' | 'wav-48-24' | 'flac-cd' | 'mp3-320' | 'mp3-128' | 'aac-256' | 'opus-128' | 'opus-64';

export type ComparisonPreset = {
  id: ComparisonPresetId;
  format: AudioFormat;
  sampleRate?: SampleRate;
  bitDepth?: BitDepth;
  channels?: ChannelCount;
  bitrateKbps?: number;
  isEstimate: boolean;
};

export const COMPARISON_PRESETS: readonly ComparisonPreset[] = [
  { id: 'wav-cd', format: 'wav', sampleRate: 44100, bitDepth: 16, channels: 2, isEstimate: false },
  { id: 'wav-48-24', format: 'wav', sampleRate: 48000, bitDepth: 24, channels: 2, isEstimate: false },
  { id: 'flac-cd', format: 'flac', sampleRate: 44100, bitDepth: 16, channels: 2, isEstimate: true },
  { id: 'mp3-320', format: 'mp3', bitrateKbps: 320, isEstimate: false },
  { id: 'mp3-128', format: 'mp3', bitrateKbps: 128, isEstimate: false },
  { id: 'aac-256', format: 'aac', bitrateKbps: 256, isEstimate: false },
  { id: 'opus-128', format: 'opus', bitrateKbps: 128, isEstimate: false },
  { id: 'opus-64', format: 'opus', bitrateKbps: 64, isEstimate: false },
];

export type ComparisonSizeRow = {
  id: ComparisonPresetId;
  format: AudioFormat;
  isEstimate: boolean;
  bitrateKbps: number;
  bitsPerSecond: number;
  perFileBytes: number;
  totalBytes: number;
  decimalMB: number;
  decimalGB: number;
  binaryMiB: number;
  binaryGiB: number;
  minTotalBytes: number | null;
  maxTotalBytes: number | null;
  ratioVsCdWav: number;
};

export type ComparisonDurationRow = {
  id: ComparisonPresetId;
  format: AudioFormat;
  isEstimate: boolean;
  bitrateKbps: number;
  bitsPerSecond: number;
  maxTotalSeconds: number;
  maxPerFileSeconds: number;
  formattedTotalDuration: string;
  formattedPerFileDuration: string;
  minTotalSeconds: number | null;
  maxRangeTotalSeconds: number | null;
};

export const DEFAULT_AUDIO_STATE: {
  mode: EstimatorMode;
  hours: number;
  minutes: number;
  seconds: number;
  storageValue: number;
  storageUnit: StorageUnit;
  format: AudioFormat;
  sampleRate: SampleRate;
  bitDepth: BitDepth;
  channels: ChannelCount;
  bitrateKbps: number;
  fileCount: number;
} = {
  mode: 'size',
  hours: 0,
  minutes: 5,
  seconds: 0,
  storageValue: 1,
  storageUnit: 'GB',
  format: 'wav',
  sampleRate: 44100,
  bitDepth: 16,
  channels: 2,
  bitrateKbps: 128,
  fileCount: 1,
};

export function isPcmOrLossless(format: AudioFormat): format is 'wav' | 'flac' | 'alac' {
  return format === 'wav' || format === 'flac' || format === 'alac';
}

export function isLosslessCompressed(format: AudioFormat): format is 'flac' | 'alac' {
  return format === 'flac' || format === 'alac';
}

export function getAllowedBitrates(format: AudioFormat): readonly number[] {
  if (isPcmOrLossless(format)) return [];
  return FORMAT_BITRATES[format];
}

export function getDefaultBitrate(format: AudioFormat): number {
  switch (format) {
    case 'mp3':
      return 128;
    case 'aac':
      return 256;
    case 'opus':
      return 64;
    case 'ogg':
      return 160;
    default:
      return 128;
  }
}

/** Largest storage budget accepted in the given unit: the same 1 PB cap for MB and GB. */
export function getMaxStorageValue(unit: StorageUnit): number {
  return MAX_STORAGE_BYTES / (unit === 'GB' ? DECIMAL_GB : DECIMAL_MB);
}

export function formatDuration(totalSeconds: number): string {
  // Absorb binary floating-point error so that an exact 100 s (99.99999999999999) is not floored to 99.
  const safe =
    Number.isFinite(totalSeconds) && totalSeconds > 0
      ? Math.floor(totalSeconds * (1 + 4 * Number.EPSILON))
      : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const hh = hours >= 100 ? String(hours) : String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/** Size unit chosen after 2-decimal rounding, so 999,999,999 bytes reads 1.00 GB, not 1,000.00 MB. */
export function pickSizeUnit(
  bytes: number,
  base: 'decimal' | 'binary',
): { value: number; isGiga: boolean } {
  const mega = base === 'decimal' ? DECIMAL_MB : BINARY_MIB;
  const giga = base === 'decimal' ? DECIMAL_GB : BINARY_GIB;
  const isGiga = Math.round((bytes / mega) * 100) / 100 >= giga / mega;
  return { value: bytes / (isGiga ? giga : mega), isGiga };
}

/** Transfer-time unit chosen after 1-decimal rounding, so there is no "60.0 s" or "60.0 min". */
export function pickTransferUnit(seconds: number): 'sec' | 'min' | 'clock' {
  if (Math.round(seconds * 10) / 10 < 60) return 'sec';
  if (Math.round((seconds / 60) * 10) / 10 < 60) return 'min';
  return 'clock';
}

export function calculatePcmBitsPerSecond(
  sampleRate: SampleRate,
  bitDepth: BitDepth,
  channels: ChannelCount,
): number {
  return sampleRate * bitDepth * channels;
}

type RateInfo = {
  bitsPerSecond: number;
  pcmBitsPerSecond: number | null;
  isLosslessEstimate: boolean;
  ratioTypical: number;
  ratioMin: number;
  ratioMax: number;
};

function computeRateInfo(settings: AudioSettings): AudioResult<RateInfo> {
  if (!AUDIO_FORMATS.includes(settings.format)) {
    return { ok: false, error: 'invalidFormat' };
  }

  if (isPcmOrLossless(settings.format)) {
    if (!SAMPLE_RATES.includes(settings.sampleRate)) {
      return { ok: false, error: 'invalidSampleRate' };
    }
    if (!BIT_DEPTHS.includes(settings.bitDepth)) {
      return { ok: false, error: 'invalidBitDepth' };
    }
    if (!CHANNEL_OPTIONS.includes(settings.channels)) {
      return { ok: false, error: 'invalidChannels' };
    }
    const pcmBps = calculatePcmBitsPerSecond(settings.sampleRate, settings.bitDepth, settings.channels);
    if (isLosslessCompressed(settings.format)) {
      const ratio = LOSSLESS_RATIOS[settings.format];
      return {
        ok: true,
        value: {
          bitsPerSecond: pcmBps * ratio.typical,
          pcmBitsPerSecond: pcmBps,
          isLosslessEstimate: true,
          ratioTypical: ratio.typical,
          ratioMin: ratio.min,
          ratioMax: ratio.max,
        },
      };
    }
    return {
      ok: true,
      value: {
        bitsPerSecond: pcmBps,
        pcmBitsPerSecond: pcmBps,
        isLosslessEstimate: false,
        ratioTypical: 1,
        ratioMin: 1,
        ratioMax: 1,
      },
    };
  }

  const allowed = FORMAT_BITRATES[settings.format];
  if (!Number.isFinite(settings.bitrateKbps) || !allowed.includes(settings.bitrateKbps)) {
    return { ok: false, error: 'invalidBitrate' };
  }

  return {
    ok: true,
    value: {
      bitsPerSecond: settings.bitrateKbps * DECIMAL_KB,
      pcmBitsPerSecond: null,
      isLosslessEstimate: false,
      ratioTypical: 1,
      ratioMin: 1,
      ratioMax: 1,
    },
  };
}

function presetBitsPerSecond(preset: ComparisonPreset): {
  bitsPerSecond: number;
  pcmBitsPerSecond: number | null;
  minRatio: number;
  maxRatio: number;
  typicalRatio: number;
} {
  if (isPcmOrLossless(preset.format)) {
    const pcmBps = calculatePcmBitsPerSecond(
      preset.sampleRate ?? 44100,
      preset.bitDepth ?? 16,
      preset.channels ?? 2,
    );
    if (isLosslessCompressed(preset.format)) {
      const r = LOSSLESS_RATIOS[preset.format];
      return {
        bitsPerSecond: pcmBps * r.typical,
        pcmBitsPerSecond: pcmBps,
        minRatio: r.min,
        maxRatio: r.max,
        typicalRatio: r.typical,
      };
    }
    return {
      bitsPerSecond: pcmBps,
      pcmBitsPerSecond: pcmBps,
      minRatio: 1,
      maxRatio: 1,
      typicalRatio: 1,
    };
  }
  return {
    bitsPerSecond: (preset.bitrateKbps ?? 128) * DECIMAL_KB,
    pcmBitsPerSecond: null,
    minRatio: 1,
    maxRatio: 1,
    typicalRatio: 1,
  };
}

export function compareFormats(durationSeconds: number, fileCount = 1): ComparisonSizeRow[] {
  const cdBps = calculatePcmBitsPerSecond(44100, 16, 2);
  const cdTotalBytes = (cdBps / 8) * durationSeconds * fileCount;

  return COMPARISON_PRESETS.map((preset) => {
    const info = presetBitsPerSecond(preset);
    const perFileBytes = (info.bitsPerSecond / 8) * durationSeconds;
    const totalBytes = perFileBytes * fileCount;
    const minTotalBytes =
      preset.isEstimate && info.pcmBitsPerSecond !== null
        ? ((info.pcmBitsPerSecond * info.minRatio) / 8) * durationSeconds * fileCount
        : null;
    const maxTotalBytes =
      preset.isEstimate && info.pcmBitsPerSecond !== null
        ? ((info.pcmBitsPerSecond * info.maxRatio) / 8) * durationSeconds * fileCount
        : null;

    return {
      id: preset.id,
      format: preset.format,
      isEstimate: preset.isEstimate,
      bitrateKbps: info.bitsPerSecond / DECIMAL_KB,
      bitsPerSecond: info.bitsPerSecond,
      perFileBytes,
      totalBytes,
      decimalMB: totalBytes / DECIMAL_MB,
      decimalGB: totalBytes / DECIMAL_GB,
      binaryMiB: totalBytes / BINARY_MIB,
      binaryGiB: totalBytes / BINARY_GIB,
      minTotalBytes,
      maxTotalBytes,
      ratioVsCdWav: cdTotalBytes > 0 ? totalBytes / cdTotalBytes : 0,
    };
  });
}

export function compareFormatDurations(storageBytes: number, fileCount = 1): ComparisonDurationRow[] {
  return COMPARISON_PRESETS.map((preset) => {
    const info = presetBitsPerSecond(preset);
    const bytesPerSecond = info.bitsPerSecond / 8;
    const maxTotalSeconds = storageBytes / bytesPerSecond;
    const maxPerFileSeconds = maxTotalSeconds / fileCount;

    const minTotalSeconds =
      preset.isEstimate && info.pcmBitsPerSecond !== null
        ? storageBytes / ((info.pcmBitsPerSecond * info.maxRatio) / 8)
        : null;
    const maxRangeTotalSeconds =
      preset.isEstimate && info.pcmBitsPerSecond !== null
        ? storageBytes / ((info.pcmBitsPerSecond * info.minRatio) / 8)
        : null;

    return {
      id: preset.id,
      format: preset.format,
      isEstimate: preset.isEstimate,
      bitrateKbps: info.bitsPerSecond / DECIMAL_KB,
      bitsPerSecond: info.bitsPerSecond,
      maxTotalSeconds,
      maxPerFileSeconds,
      formattedTotalDuration: formatDuration(maxTotalSeconds),
      formattedPerFileDuration: formatDuration(maxPerFileSeconds),
      minTotalSeconds,
      maxRangeTotalSeconds,
    };
  });
}

function validateFileCount(fileCount: number): boolean {
  return Number.isInteger(fileCount) && fileCount >= 1 && fileCount <= MAX_FILE_COUNT;
}

export function estimateAudio(input: AudioInput): AudioResult<AudioEstimate> {
  if (input.mode !== 'size' && input.mode !== 'duration') {
    return { ok: false, error: 'invalidMode' };
  }

  if (!validateFileCount(input.fileCount)) {
    return { ok: false, error: 'invalidFileCount' };
  }

  const rateResult = computeRateInfo(input);
  if (!rateResult.ok) {
    return rateResult;
  }
  const rate = rateResult.value;
  const bytesPerSecond = rate.bitsPerSecond / 8;
  const bitrateKbps = rate.bitsPerSecond / DECIMAL_KB;

  if (input.mode === 'size') {
    const { hours, minutes, seconds } = input;
    if (
      !Number.isInteger(hours) ||
      !Number.isInteger(minutes) ||
      !Number.isInteger(seconds) ||
      hours < 0 ||
      minutes < 0 ||
      seconds < 0
    ) {
      return { ok: false, error: 'invalidDuration' };
    }
    const durationSeconds = hours * 3600 + minutes * 60 + seconds;
    if (durationSeconds <= 0) {
      return { ok: false, error: 'durationZero' };
    }
    if (durationSeconds > MAX_DURATION_SECONDS) {
      return { ok: false, error: 'durationTooLong' };
    }

    const perFileBytes = bytesPerSecond * durationSeconds;
    const totalBytes = perFileBytes * input.fileCount;
    const minTotalBytes =
      rate.isLosslessEstimate && rate.pcmBitsPerSecond !== null
        ? ((rate.pcmBitsPerSecond * rate.ratioMin) / 8) * durationSeconds * input.fileCount
        : null;
    const maxTotalBytes =
      rate.isLosslessEstimate && rate.pcmBitsPerSecond !== null
        ? ((rate.pcmBitsPerSecond * rate.ratioMax) / 8) * durationSeconds * input.fileCount
        : null;
    const minBitrateKbps =
      rate.isLosslessEstimate && rate.pcmBitsPerSecond !== null
        ? (rate.pcmBitsPerSecond * rate.ratioMin) / DECIMAL_KB
        : null;
    const maxBitrateKbps =
      rate.isLosslessEstimate && rate.pcmBitsPerSecond !== null
        ? (rate.pcmBitsPerSecond * rate.ratioMax) / DECIMAL_KB
        : null;

    const downloadSeconds = DOWNLOAD_SPEEDS_MBPS.map((speedMbps) => ({
      speedMbps,
      seconds: (totalBytes * 8) / (speedMbps * DECIMAL_MB),
    }));

    return {
      ok: true,
      value: {
        mode: 'size',
        format: input.format,
        isLosslessEstimate: rate.isLosslessEstimate,
        ratioTypical: rate.ratioTypical,
        ratioMin: rate.ratioMin,
        ratioMax: rate.ratioMax,
        durationSeconds,
        fileCount: input.fileCount,
        bitsPerSecond: rate.bitsPerSecond,
        bitrateKbps,
        pcmBitsPerSecond: rate.pcmBitsPerSecond,
        bytesPerSecond,
        perFileBytes,
        totalBytes,
        decimalMB: totalBytes / DECIMAL_MB,
        decimalGB: totalBytes / DECIMAL_GB,
        binaryMiB: totalBytes / BINARY_MIB,
        binaryGiB: totalBytes / BINARY_GIB,
        minTotalBytes,
        maxTotalBytes,
        minBitrateKbps,
        maxBitrateKbps,
        tracksPerGB: perFileBytes > 0 ? DECIMAL_GB / perFileBytes : 0,
        downloadSeconds,
        comparison: compareFormats(durationSeconds, input.fileCount),
      },
    };
  }

  // duration mode
  const { storageValue, storageUnit } = input;
  if (
    !Number.isFinite(storageValue) ||
    storageValue <= 0 ||
    (storageUnit !== 'MB' && storageUnit !== 'GB')
  ) {
    return { ok: false, error: 'invalidStorage' };
  }
  const unitFactor = storageUnit === 'GB' ? DECIMAL_GB : DECIMAL_MB;
  const storageBytes = storageValue * unitFactor;
  if (!Number.isFinite(storageBytes) || storageBytes > MAX_STORAGE_BYTES) {
    return { ok: false, error: 'storageTooLarge' };
  }

  const perFileBudgetBytes = storageBytes / input.fileCount;
  const maxTotalSeconds = storageBytes / bytesPerSecond;
  const maxPerFileSeconds = perFileBudgetBytes / bytesPerSecond;

  const minTotalSeconds =
    rate.isLosslessEstimate && rate.pcmBitsPerSecond !== null
      ? storageBytes / ((rate.pcmBitsPerSecond * rate.ratioMax) / 8)
      : null;
  const maxRangeTotalSeconds =
    rate.isLosslessEstimate && rate.pcmBitsPerSecond !== null
      ? storageBytes / ((rate.pcmBitsPerSecond * rate.ratioMin) / 8)
      : null;

  return {
    ok: true,
    value: {
      mode: 'duration',
      format: input.format,
      isLosslessEstimate: rate.isLosslessEstimate,
      ratioTypical: rate.ratioTypical,
      ratioMin: rate.ratioMin,
      ratioMax: rate.ratioMax,
      storageBytes,
      perFileBudgetBytes,
      fileCount: input.fileCount,
      bitsPerSecond: rate.bitsPerSecond,
      bitrateKbps,
      pcmBitsPerSecond: rate.pcmBitsPerSecond,
      bytesPerSecond,
      maxTotalSeconds,
      maxPerFileSeconds,
      formattedTotalDuration: formatDuration(maxTotalSeconds),
      formattedPerFileDuration: formatDuration(maxPerFileSeconds),
      minTotalSeconds,
      maxRangeTotalSeconds,
      formattedMinTotalDuration: minTotalSeconds !== null ? formatDuration(minTotalSeconds) : null,
      formattedMaxTotalDuration:
        maxRangeTotalSeconds !== null ? formatDuration(maxRangeTotalSeconds) : null,
      comparison: compareFormatDurations(storageBytes, input.fileCount),
    },
  };
}

export function csvEscape(value: string | number, delimiter: CsvLayout['delimiter'] = ','): string {
  const str = String(value);
  if (str.includes(delimiter) || /["\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export type CsvSizeHeaders = {
  format: string;
  bitrateKbps: string;
  decimalMB: string;
  decimalGB: string;
  binaryMiB: string;
  binaryGiB: string;
  vsCdWav: string;
};

export function buildSizeComparisonCsv(
  rows: readonly ComparisonSizeRow[],
  labels: Readonly<Record<ComparisonPresetId, string>>,
  headers: CsvSizeHeaders,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const fixed = (value: number, digits: number) => value.toFixed(digits).replace('.', layout.decimal);
  const headerLine = [
    headers.format,
    headers.bitrateKbps,
    headers.decimalMB,
    headers.decimalGB,
    headers.binaryMiB,
    headers.binaryGiB,
    headers.vsCdWav,
  ]
    .map((cell) => csvEscape(cell, layout.delimiter))
    .join(layout.delimiter);

  const lines = rows.map((row) =>
    [
      labels[row.id],
      fixed(row.bitrateKbps, 1),
      fixed(row.decimalMB, 2),
      fixed(row.decimalGB, 4),
      fixed(row.binaryMiB, 2),
      fixed(row.binaryGiB, 4),
      `${fixed(row.ratioVsCdWav * 100, 1)}%`,
    ]
      .map((cell) => csvEscape(cell, layout.delimiter))
      .join(layout.delimiter),
  );

  return [headerLine, ...lines].join('\r\n');
}

export type CsvDurationHeaders = {
  format: string;
  bitrateKbps: string;
  totalDuration: string;
  perFileDuration: string;
};

export function buildDurationComparisonCsv(
  rows: readonly ComparisonDurationRow[],
  labels: Readonly<Record<ComparisonPresetId, string>>,
  headers: CsvDurationHeaders,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const headerLine = [
    headers.format,
    headers.bitrateKbps,
    headers.totalDuration,
    headers.perFileDuration,
  ]
    .map((cell) => csvEscape(cell, layout.delimiter))
    .join(layout.delimiter);

  const lines = rows.map((row) =>
    [
      labels[row.id],
      row.bitrateKbps.toFixed(1).replace('.', layout.decimal),
      row.formattedTotalDuration,
      row.formattedPerFileDuration,
    ]
      .map((cell) => csvEscape(cell, layout.delimiter))
      .join(layout.delimiter),
  );

  return [headerLine, ...lines].join('\r\n');
}
