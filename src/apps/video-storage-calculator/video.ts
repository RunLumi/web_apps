import { formatNumber, type CsvLayout } from '../../lib/i18n/format.ts';
import type { LocaleId } from '../../lib/i18n/locales.ts';

export type VideoMode = 'size' | 'bitrate' | 'duration';

export type SizeUnit = 'MB' | 'GB' | 'TB' | 'MiB' | 'GiB' | 'TiB';
export type TargetSizeUnit = 'MB' | 'GB' | 'MiB' | 'GiB';
export type CardSizeUnit = 'GB' | 'TB' | 'GiB' | 'TiB';

export const DECIMAL_KB = 1_000;
export const DECIMAL_MB = 1_000_000;
export const DECIMAL_GB = 1_000_000_000;
export const DECIMAL_TB = 1_000_000_000_000;

export const BINARY_MIB = 1_048_576;
export const BINARY_GIB = 1_073_741_824;
export const BINARY_TIB = 1_099_511_627_776;

export const MAX_DURATION_SECONDS = 36_000_000; // 10,000 hours
export const MIN_VIDEO_BITRATE_MBPS = 0.01;
export const MAX_VIDEO_BITRATE_MBPS = 100_000; // 100 Gbps
export const MAX_AUDIO_BITRATE_KBPS = 20_000; // 20 Mbps
export const MAX_CLIP_COUNT = 100_000;
export const MAX_STORAGE_BYTES = 1_000_000 * DECIMAL_GB; // 1 PB
export const MIN_USABLE_PERCENT = 50;
export const MAX_USABLE_PERCENT = 100;
export const TYPICAL_USABLE_RATIO = 0.93;

export const UPLOAD_SPEEDS_MBPS = [10, 50, 100, 1000] as const;

export const AUDIO_BITRATE_PRESETS_KBPS = [64, 96, 128, 192, 256, 320, 1536] as const;

export const TARGET_SIZE_UNITS: readonly TargetSizeUnit[] = ['MB', 'GB', 'MiB', 'GiB'];
export const CARD_SIZE_UNITS: readonly CardSizeUnit[] = ['GB', 'TB', 'GiB', 'TiB'];

export type CardPreset = {
  id: string;
  value: number;
  unit: CardSizeUnit;
};

export const CARD_PRESETS: readonly CardPreset[] = [
  { id: '64gb', value: 64, unit: 'GB' },
  { id: '128gb', value: 128, unit: 'GB' },
  { id: '256gb', value: 256, unit: 'GB' },
  { id: '512gb', value: 512, unit: 'GB' },
  { id: '1tb', value: 1, unit: 'TB' },
];

export type VideoPresetId =
  | 'yt-1080p30'
  | 'stream-1080p60'
  | 'yt-4k30'
  | 'cam-4k60'
  | 'prores-1080p30'
  | 'prores-4k30-hq'
  | 'raw-4k30';

export type VideoPreset = {
  id: VideoPresetId;
  videoBitrateMbps: number;
};

/**
 * Typical approximate video bitrates for common delivery, camera, and editing workflows.
 * Actual rates vary by camera model, motion complexity, VBR settings, and codec profile.
 */
export const VIDEO_PRESETS: readonly VideoPreset[] = [
  { id: 'yt-1080p30', videoBitrateMbps: 8 },
  { id: 'stream-1080p60', videoBitrateMbps: 12 },
  { id: 'yt-4k30', videoBitrateMbps: 40 },
  { id: 'cam-4k60', videoBitrateMbps: 100 },
  { id: 'prores-1080p30', videoBitrateMbps: 147 },
  { id: 'prores-4k30-hq', videoBitrateMbps: 880 },
  { id: 'raw-4k30', videoBitrateMbps: 1600 },
];

export type ValidationErrorCode =
  | 'invalidMode'
  | 'invalidDuration'
  | 'durationZero'
  | 'durationTooLong'
  | 'invalidVideoBitrate'
  | 'invalidAudioBitrate'
  | 'invalidClipCount'
  | 'invalidTargetSize'
  | 'targetSizeTooLarge'
  | 'audioExceedsBudget'
  | 'videoBitrateTooLow'
  | 'invalidStorage'
  | 'storageTooLarge'
  | 'invalidUsablePercent';

export type VideoResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: ValidationErrorCode };

export type SizeModeInput = {
  mode: 'size';
  hours: number;
  minutes: number;
  seconds: number;
  videoBitrateMbps: number;
  audioBitrateKbps: number;
  clipCount: number;
};

export type BitrateModeInput = {
  mode: 'bitrate';
  targetSizeValue: number;
  targetSizeUnit: TargetSizeUnit;
  hours: number;
  minutes: number;
  seconds: number;
  audioBitrateKbps: number;
  clipCount: number;
};

export type DurationModeInput = {
  mode: 'duration';
  storageValue: number;
  storageUnit: CardSizeUnit;
  usablePercent: number;
  videoBitrateMbps: number;
  audioBitrateKbps: number;
};

export type VideoInput = SizeModeInput | BitrateModeInput | DurationModeInput;

export type UploadEstimate = {
  speedMbps: number;
  seconds: number;
};

export type ComparisonPresetRow = {
  id: VideoPresetId;
  videoBitrateMbps: number;
  totalBitrateMbps: number;
  bytesPerSecond: number;
  mbPerMinute: number;
  gbPerHour: number;
  totalBytes: number;
  decimalGB: number;
  decimalTB: number;
  binaryGiB: number;
  binaryTiB: number;
  maxDurationSeconds: number;
  formattedMaxDuration: string;
};

export type SizeModeEstimate = {
  mode: 'size';
  durationSeconds: number;
  clipCount: number;
  videoBitrateMbps: number;
  audioBitrateKbps: number;
  totalBitrateMbps: number;
  totalBitrateKbps: number;
  totalBitsPerSecond: number;
  videoSharePercent: number;
  audioSharePercent: number;
  bytesPerSecond: number;
  mbPerMinute: number;
  gbPerHour: number;
  perClipBytes: number;
  totalBytes: number;
  decimalMB: number;
  decimalGB: number;
  decimalTB: number;
  binaryMiB: number;
  binaryGiB: number;
  binaryTiB: number;
  uploadEstimates: UploadEstimate[];
  comparison: ComparisonPresetRow[];
};

export type BitrateModeEstimate = {
  mode: 'bitrate';
  durationSeconds: number;
  clipCount: number;
  targetTotalBytes: number;
  perClipBudgetBytes: number;
  audioBitrateKbps: number;
  totalBitrateMbps: number;
  totalBitrateKbps: number;
  videoBitrateMbps: number;
  videoBitrateKbps: number;
  videoSharePercent: number;
  audioSharePercent: number;
  bytesPerSecond: number;
  mbPerMinute: number;
  gbPerHour: number;
  comparison: ComparisonPresetRow[];
};

export type DurationModeEstimate = {
  mode: 'duration';
  rawStorageBytes: number;
  usableStorageBytes: number;
  usablePercent: number;
  videoBitrateMbps: number;
  audioBitrateKbps: number;
  totalBitrateMbps: number;
  totalBitrateKbps: number;
  videoSharePercent: number;
  audioSharePercent: number;
  bytesPerSecond: number;
  mbPerMinute: number;
  gbPerHour: number;
  maxSeconds: number;
  formattedMaxDuration: string;
  typicalUsableBytes: number;
  typicalUsableSeconds: number;
  formattedTypicalUsableDuration: string;
  comparison: ComparisonPresetRow[];
};

export type VideoEstimate = SizeModeEstimate | BitrateModeEstimate | DurationModeEstimate;

export const DEFAULT_VIDEO_STATE = {
  mode: 'size' as VideoMode,
  hours: 1,
  minutes: 0,
  seconds: 0,
  videoBitrateMbps: 40,
  audioBitrateKbps: 192,
  clipCount: 1,
  targetSizeValue: 25,
  targetSizeUnit: 'MB' as TargetSizeUnit,
  storageValue: 128,
  storageUnit: 'GB' as CardSizeUnit,
  usablePercent: 100,
};

export function sizeUnitToBytesFactor(unit: SizeUnit): number | null {
  switch (unit) {
    case 'MB':
      return DECIMAL_MB;
    case 'GB':
      return DECIMAL_GB;
    case 'TB':
      return DECIMAL_TB;
    case 'MiB':
      return BINARY_MIB;
    case 'GiB':
      return BINARY_GIB;
    case 'TiB':
      return BINARY_TIB;
    default:
      return null;
  }
}

export function formatDuration(totalSeconds: number): string {
  // Snap float error first: 8399.999999999998 is 02:20:00, not 02:19:59.
  const snapped = Math.round(totalSeconds * 1e6) / 1e6;
  const safe = Number.isFinite(snapped) && snapped > 0 ? Math.floor(snapped) : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const hh = hours >= 100 ? String(hours) : String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/**
 * Unit and value for an upload time shown with one decimal. The limits sit where rounding would
 * otherwise print "60.0 s" or "60.0 min".
 */
export function transferTime(seconds: number): { unit: 's' | 'min' | 'clock'; value: number } {
  if (seconds < 59.95) return { unit: 's', value: seconds };
  if (seconds < 59.95 * 60) return { unit: 'min', value: seconds / 60 };
  return { unit: 'clock', value: seconds };
}

/** The typed card capacity, written with the page locale's decimal separator. */
export function formatCapacity(lang: LocaleId, value: number): string {
  return formatNumber(lang, value, { maximumFractionDigits: 20 });
}

function validateDuration(hours: number, minutes: number, seconds: number): VideoResult<number> {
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
  const totalSeconds = hours * 3600 + minutes * 60 + seconds;
  if (totalSeconds <= 0) {
    return { ok: false, error: 'durationZero' };
  }
  if (totalSeconds > MAX_DURATION_SECONDS) {
    return { ok: false, error: 'durationTooLong' };
  }
  return { ok: true, value: totalSeconds };
}

function validateVideoBitrate(videoBitrateMbps: number): VideoResult<number> {
  if (
    !Number.isFinite(videoBitrateMbps) ||
    videoBitrateMbps < MIN_VIDEO_BITRATE_MBPS ||
    videoBitrateMbps > MAX_VIDEO_BITRATE_MBPS
  ) {
    return { ok: false, error: 'invalidVideoBitrate' };
  }
  return { ok: true, value: videoBitrateMbps };
}

function validateAudioBitrate(audioBitrateKbps: number): VideoResult<number> {
  if (
    !Number.isFinite(audioBitrateKbps) ||
    audioBitrateKbps < 0 ||
    audioBitrateKbps > MAX_AUDIO_BITRATE_KBPS
  ) {
    return { ok: false, error: 'invalidAudioBitrate' };
  }
  return { ok: true, value: audioBitrateKbps };
}

function validateClipCount(clipCount: number): VideoResult<number> {
  if (!Number.isInteger(clipCount) || clipCount < 1 || clipCount > MAX_CLIP_COUNT) {
    return { ok: false, error: 'invalidClipCount' };
  }
  return { ok: true, value: clipCount };
}

export function buildComparisonRows(
  durationSeconds: number,
  clipCount: number,
  storageBytes: number,
  audioBitrateKbps: number,
): ComparisonPresetRow[] {
  const safeDuration = durationSeconds > 0 ? durationSeconds : 3600;
  const safeClips = clipCount >= 1 ? clipCount : 1;
  const safeStorage = storageBytes > 0 ? storageBytes : 128 * DECIMAL_GB;
  const safeAudioBps = audioBitrateKbps >= 0 ? audioBitrateKbps * DECIMAL_KB : 0;

  return VIDEO_PRESETS.map((preset) => {
    const totalBps = preset.videoBitrateMbps * DECIMAL_MB + safeAudioBps;
    const totalBitrateMbps = totalBps / DECIMAL_MB;
    const bytesPerSecond = totalBps / 8;
    const mbPerMinute = (bytesPerSecond * 60) / DECIMAL_MB;
    const gbPerHour = (bytesPerSecond * 3600) / DECIMAL_GB;
    const totalBytes = bytesPerSecond * safeDuration * safeClips;
    const maxDurationSeconds = bytesPerSecond > 0 ? safeStorage / bytesPerSecond : 0;

    return {
      id: preset.id,
      videoBitrateMbps: preset.videoBitrateMbps,
      totalBitrateMbps,
      bytesPerSecond,
      mbPerMinute,
      gbPerHour,
      totalBytes,
      decimalGB: totalBytes / DECIMAL_GB,
      decimalTB: totalBytes / DECIMAL_TB,
      binaryGiB: totalBytes / BINARY_GIB,
      binaryTiB: totalBytes / BINARY_TIB,
      maxDurationSeconds,
      formattedMaxDuration: formatDuration(maxDurationSeconds),
    };
  });
}

export function calculateVideo(input: VideoInput): VideoResult<VideoEstimate> {
  if (input.mode !== 'size' && input.mode !== 'bitrate' && input.mode !== 'duration') {
    return { ok: false, error: 'invalidMode' };
  }

  const audioCheck = validateAudioBitrate(input.audioBitrateKbps);
  if (!audioCheck.ok) return audioCheck;
  const audioBitrateKbps = audioCheck.value;
  const audioBps = audioBitrateKbps * DECIMAL_KB;

  if (input.mode === 'size') {
    const durationCheck = validateDuration(input.hours, input.minutes, input.seconds);
    if (!durationCheck.ok) return durationCheck;
    const videoCheck = validateVideoBitrate(input.videoBitrateMbps);
    if (!videoCheck.ok) return videoCheck;
    const clipCheck = validateClipCount(input.clipCount);
    if (!clipCheck.ok) return clipCheck;

    const durationSeconds = durationCheck.value;
    const videoBitrateMbps = videoCheck.value;
    const clipCount = clipCheck.value;

    const videoBps = videoBitrateMbps * DECIMAL_MB;
    const totalBitsPerSecond = videoBps + audioBps;
    const totalBitrateMbps = totalBitsPerSecond / DECIMAL_MB;
    const totalBitrateKbps = totalBitsPerSecond / DECIMAL_KB;
    const bytesPerSecond = totalBitsPerSecond / 8;
    const mbPerMinute = (bytesPerSecond * 60) / DECIMAL_MB;
    const gbPerHour = (bytesPerSecond * 3600) / DECIMAL_GB;
    const perClipBytes = bytesPerSecond * durationSeconds;
    const totalBytes = perClipBytes * clipCount;

    const videoSharePercent = (videoBps / totalBitsPerSecond) * 100;
    const audioSharePercent = (audioBps / totalBitsPerSecond) * 100;

    const uploadEstimates: UploadEstimate[] = UPLOAD_SPEEDS_MBPS.map((speedMbps) => ({
      speedMbps,
      seconds: (totalBytes * 8) / (speedMbps * DECIMAL_MB),
    }));

    return {
      ok: true,
      value: {
        mode: 'size',
        durationSeconds,
        clipCount,
        videoBitrateMbps,
        audioBitrateKbps,
        totalBitrateMbps,
        totalBitrateKbps,
        totalBitsPerSecond,
        videoSharePercent,
        audioSharePercent,
        bytesPerSecond,
        mbPerMinute,
        gbPerHour,
        perClipBytes,
        totalBytes,
        decimalMB: totalBytes / DECIMAL_MB,
        decimalGB: totalBytes / DECIMAL_GB,
        decimalTB: totalBytes / DECIMAL_TB,
        binaryMiB: totalBytes / BINARY_MIB,
        binaryGiB: totalBytes / BINARY_GIB,
        binaryTiB: totalBytes / BINARY_TIB,
        uploadEstimates,
        comparison: buildComparisonRows(durationSeconds, clipCount, 128 * DECIMAL_GB, audioBitrateKbps),
      },
    };
  }

  if (input.mode === 'bitrate') {
    const durationCheck = validateDuration(input.hours, input.minutes, input.seconds);
    if (!durationCheck.ok) return durationCheck;
    const clipCheck = validateClipCount(input.clipCount);
    if (!clipCheck.ok) return clipCheck;

    if (
      !Number.isFinite(input.targetSizeValue) ||
      input.targetSizeValue <= 0 ||
      !TARGET_SIZE_UNITS.includes(input.targetSizeUnit)
    ) {
      return { ok: false, error: 'invalidTargetSize' };
    }
    const factor = sizeUnitToBytesFactor(input.targetSizeUnit);
    if (factor === null) {
      return { ok: false, error: 'invalidTargetSize' };
    }
    const targetTotalBytes = input.targetSizeValue * factor;
    if (!Number.isFinite(targetTotalBytes) || targetTotalBytes > MAX_STORAGE_BYTES) {
      return { ok: false, error: 'targetSizeTooLarge' };
    }

    const durationSeconds = durationCheck.value;
    const clipCount = clipCheck.value;
    const perClipBudgetBytes = targetTotalBytes / clipCount;
    const totalBitsPerSecond = (perClipBudgetBytes * 8) / durationSeconds;

    if (audioBps >= totalBitsPerSecond) {
      return { ok: false, error: 'audioExceedsBudget' };
    }

    const videoBps = totalBitsPerSecond - audioBps;
    if (videoBps < MIN_VIDEO_BITRATE_MBPS * DECIMAL_MB) {
      return { ok: false, error: 'videoBitrateTooLow' };
    }
    const totalBitrateMbps = totalBitsPerSecond / DECIMAL_MB;
    const totalBitrateKbps = totalBitsPerSecond / DECIMAL_KB;
    const videoBitrateMbps = videoBps / DECIMAL_MB;
    const videoBitrateKbps = videoBps / DECIMAL_KB;
    const bytesPerSecond = totalBitsPerSecond / 8;
    const mbPerMinute = (bytesPerSecond * 60) / DECIMAL_MB;
    const gbPerHour = (bytesPerSecond * 3600) / DECIMAL_GB;

    const videoSharePercent = (videoBps / totalBitsPerSecond) * 100;
    const audioSharePercent = (audioBps / totalBitsPerSecond) * 100;

    return {
      ok: true,
      value: {
        mode: 'bitrate',
        durationSeconds,
        clipCount,
        targetTotalBytes,
        perClipBudgetBytes,
        audioBitrateKbps,
        totalBitrateMbps,
        totalBitrateKbps,
        videoBitrateMbps,
        videoBitrateKbps,
        videoSharePercent,
        audioSharePercent,
        bytesPerSecond,
        mbPerMinute,
        gbPerHour,
        comparison: buildComparisonRows(durationSeconds, clipCount, targetTotalBytes, audioBitrateKbps),
      },
    };
  }

  // duration mode
  const videoCheck = validateVideoBitrate(input.videoBitrateMbps);
  if (!videoCheck.ok) return videoCheck;

  if (
    !Number.isFinite(input.storageValue) ||
    input.storageValue <= 0 ||
    !CARD_SIZE_UNITS.includes(input.storageUnit)
  ) {
    return { ok: false, error: 'invalidStorage' };
  }
  const factor = sizeUnitToBytesFactor(input.storageUnit);
  if (factor === null) {
    return { ok: false, error: 'invalidStorage' };
  }
  const rawStorageBytes = input.storageValue * factor;
  if (!Number.isFinite(rawStorageBytes) || rawStorageBytes > MAX_STORAGE_BYTES) {
    return { ok: false, error: 'storageTooLarge' };
  }

  if (
    !Number.isFinite(input.usablePercent) ||
    input.usablePercent < MIN_USABLE_PERCENT ||
    input.usablePercent > MAX_USABLE_PERCENT
  ) {
    return { ok: false, error: 'invalidUsablePercent' };
  }

  const videoBitrateMbps = videoCheck.value;
  const usableStorageBytes = rawStorageBytes * (input.usablePercent / 100);
  const videoBps = videoBitrateMbps * DECIMAL_MB;
  const totalBitsPerSecond = videoBps + audioBps;
  const totalBitrateMbps = totalBitsPerSecond / DECIMAL_MB;
  const totalBitrateKbps = totalBitsPerSecond / DECIMAL_KB;
  const bytesPerSecond = totalBitsPerSecond / 8;
  const mbPerMinute = (bytesPerSecond * 60) / DECIMAL_MB;
  const gbPerHour = (bytesPerSecond * 3600) / DECIMAL_GB;
  const maxSeconds = usableStorageBytes / bytesPerSecond;

  const typicalUsableBytes = rawStorageBytes * TYPICAL_USABLE_RATIO;
  const typicalUsableSeconds = typicalUsableBytes / bytesPerSecond;

  const videoSharePercent = (videoBps / totalBitsPerSecond) * 100;
  const audioSharePercent = (audioBps / totalBitsPerSecond) * 100;

  return {
    ok: true,
    value: {
      mode: 'duration',
      rawStorageBytes,
      usableStorageBytes,
      usablePercent: input.usablePercent,
      videoBitrateMbps,
      audioBitrateKbps,
      totalBitrateMbps,
      totalBitrateKbps,
      videoSharePercent,
      audioSharePercent,
      bytesPerSecond,
      mbPerMinute,
      gbPerHour,
      maxSeconds,
      formattedMaxDuration: formatDuration(maxSeconds),
      typicalUsableBytes,
      typicalUsableSeconds,
      formattedTypicalUsableDuration: formatDuration(typicalUsableSeconds),
      comparison: buildComparisonRows(3600, 1, usableStorageBytes, audioBitrateKbps),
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

export type ComparisonCsvHeaders = {
  preset: string;
  videoMbps: string;
  totalMbps: string;
  mbPerMin: string;
  gbPerHour: string;
  decimalGB: string;
  binaryGiB: string;
  maxDuration: string;
};

export function buildComparisonCsv(
  rows: readonly ComparisonPresetRow[],
  presetLabels: Readonly<Record<VideoPresetId, string>>,
  headers: ComparisonCsvHeaders,
  layout: CsvLayout = { delimiter: ',', decimal: '.' },
): string {
  const escape = (value: string) => csvEscape(value, layout.delimiter);
  const fixed = (value: number, digits: number) => value.toFixed(digits).replace('.', layout.decimal);
  const headerLine = [
    headers.preset,
    headers.videoMbps,
    headers.totalMbps,
    headers.mbPerMin,
    headers.gbPerHour,
    headers.decimalGB,
    headers.binaryGiB,
    headers.maxDuration,
  ]
    .map(escape)
    .join(layout.delimiter);

  const lines = rows.map((row) =>
    [
      presetLabels[row.id],
      fixed(row.videoBitrateMbps, 1),
      fixed(row.totalBitrateMbps, 3),
      fixed(row.mbPerMinute, 2),
      fixed(row.gbPerHour, 3),
      fixed(row.decimalGB, 3),
      fixed(row.binaryGiB, 3),
      row.formattedMaxDuration,
    ]
      .map(escape)
      .join(layout.delimiter),
  );

  return [headerLine, ...lines].join('\r\n');
}
