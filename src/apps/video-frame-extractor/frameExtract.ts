export type FpsOption = 24 | 25 | 30 | 60;
export type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp';
export type ScalePreset = '100' | '75' | '50' | 'custom';
export type BatchMode = 'interval' | 'count';

export const FPS_OPTIONS: readonly FpsOption[] = [24, 25, 30, 60];
export const EXPORT_FORMATS: readonly ExportFormat[] = ['image/png', 'image/jpeg', 'image/webp'];
export const SCALE_PRESETS: readonly ScalePreset[] = ['100', '75', '50', 'custom'];
export const BATCH_MODES: readonly BatchMode[] = ['interval', 'count'];

export const ACCEPTED_VIDEO_MIMES: readonly string[] = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
  'video/x-m4v',
];

export const ACCEPTED_VIDEO_EXTENSIONS: readonly string[] = [
  '.mp4',
  '.m4v',
  '.webm',
  '.mov',
  '.ogv',
  '.ogg',
];

export const BOUNDS = {
  maxFileSizeBytes: 500 * 1024 * 1024,
  minFps: 1,
  maxFps: 240,
  defaultFps: 30 as FpsOption,
  minIntervalSec: 0.1,
  maxIntervalSec: 3600,
  defaultIntervalSec: 2,
  minEvenFrames: 2,
  maxEvenFrames: 36,
  defaultEvenFrames: 6,
  minQualityPct: 50,
  maxQualityPct: 100,
  defaultQualityPct: 92,
  minCustomMaxWidth: 64,
  maxCustomMaxWidth: 7680,
  defaultCustomMaxWidth: 1280,
  maxBatchFrames: 36,
  maxGalleryFrames: 60,
  demoDurationSec: 10,
  demoWidth: 1280,
  demoHeight: 720,
} as const;

export type Dimensions = {
  width: number;
  height: number;
};

export type RangeValidation = {
  valid: boolean;
  errorKey?: 'errorInvalidDuration' | 'errorInvalidRange';
};

export type TimestampPlanResult = {
  timestamps: number[];
  truncated: boolean;
  errorKey?:
    | 'errorInvalidDuration'
    | 'errorInvalidRange'
    | 'errorIntervalBounds'
    | 'errorEvenCountBounds';
};

export type ContactSheetOptions = {
  columns?: number;
  thumbWidth?: number;
  padding?: number;
  gap?: number;
  headerHeight?: number;
  labelHeight?: number;
};

export type ContactSheetCell = {
  index: number;
  row: number;
  col: number;
  x: number;
  y: number;
  width: number;
  height: number;
  labelY: number;
  labelHeight: number;
};

export type ContactSheetLayout = {
  columns: number;
  rows: number;
  width: number;
  height: number;
  thumbWidth: number;
  thumbHeight: number;
  padding: number;
  gap: number;
  headerHeight: number;
  labelHeight: number;
  cells: ContactSheetCell[];
};

export type ZipEntry = {
  name: string;
  data: Uint8Array;
  modifiedAt?: Date;
};

export type DemoSceneState = {
  timeSec: number;
  durationSec: number;
  progress: number;
  phaseRad: number;
  hueStart: number;
  hueEnd: number;
  orbX: number;
  orbY: number;
  ringAngleRad: number;
  accentProgress: number;
  barHeights: number[];
  frameNumber: number;
  totalFrames: number;
};

function roundToMs(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function isAcceptedVideoFile(mime: string, fileName = ''): boolean {
  const normalizedMime = mime.trim().toLowerCase();
  if (normalizedMime && ACCEPTED_VIDEO_MIMES.includes(normalizedMime)) {
    return true;
  }
  if (normalizedMime.startsWith('video/')) {
    return true;
  }
  const lowerName = fileName.trim().toLowerCase();
  if (!lowerName) return false;
  return ACCEPTED_VIDEO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
}

export function clampTime(timeSec: number, durationSec: number): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  if (!Number.isFinite(timeSec)) return 0;
  return roundToMs(Math.min(Math.max(0, timeSec), durationSec));
}

export function stepTimestamp(
  currentSec: number,
  deltaSec: number,
  durationSec: number,
): number {
  if (!Number.isFinite(deltaSec)) return clampTime(currentSec, durationSec);
  return clampTime(currentSec + deltaSec, durationSec);
}

export function stepByFrames(
  currentSec: number,
  frames: number,
  fps: number,
  durationSec: number,
): number {
  const safeFps = Number.isFinite(fps) && fps >= BOUNDS.minFps && fps <= BOUNDS.maxFps
    ? fps
    : BOUNDS.defaultFps;
  if (!Number.isFinite(frames)) return clampTime(currentSec, durationSec);
  const deltaSec = frames / safeFps;
  return clampTime(currentSec + deltaSec, durationSec);
}

export function timeToFrameIndex(timeSec: number, fps: number): number {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : BOUNDS.defaultFps;
  if (!Number.isFinite(timeSec) || timeSec <= 0) return 0;
  return Math.round(timeSec * safeFps);
}

export function formatTimestamp(timeSec: number, includeMs = true): string {
  const safe = Number.isFinite(timeSec) && timeSec > 0 ? timeSec : 0;
  const totalMs = Math.round(safe * 1000);
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const seconds = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const mmm = String(ms).padStart(3, '0');

  const base = hours > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`;
  return includeMs ? `${base}.${mmm}` : base;
}

export function formatTimestampCompact(timeSec: number): string {
  return formatTimestamp(timeSec, true).replaceAll(':', '-').replaceAll('.', '-');
}

export function formatTimecode(timeSec: number, fps: number): string {
  const safe = Number.isFinite(timeSec) && timeSec > 0 ? timeSec : 0;
  const safeFps = Number.isFinite(fps) && fps >= 1 ? Math.round(fps) : BOUNDS.defaultFps;
  const totalFrames = Math.round(safe * safeFps);
  const frame = totalFrames % safeFps;
  const totalSeconds = Math.floor(totalFrames / safeFps);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const ff = String(frame).padStart(2, '0');

  return hours > 0 ? `${hh}:${mm}:${ss}:${ff}` : `${mm}:${ss}:${ff}`;
}

export function validateCustomMaxWidth(value: number): boolean {
  return (
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= BOUNDS.minCustomMaxWidth &&
    value <= BOUNDS.maxCustomMaxWidth
  );
}

export function computeScaledDimensions(
  srcWidth: number,
  srcHeight: number,
  preset: ScalePreset,
  customMaxWidth: number = BOUNDS.defaultCustomMaxWidth,
): Dimensions {
  const w = Number.isFinite(srcWidth) && srcWidth > 0 ? Math.round(srcWidth) : 1;
  const h = Number.isFinite(srcHeight) && srcHeight > 0 ? Math.round(srcHeight) : 1;

  if (preset === '100') {
    return { width: w, height: h };
  }

  if (preset === '75' || preset === '50') {
    const ratio = preset === '75' ? 0.75 : 0.5;
    return {
      width: Math.max(1, Math.round(w * ratio)),
      height: Math.max(1, Math.round(h * ratio)),
    };
  }

  const maxW = validateCustomMaxWidth(customMaxWidth)
    ? customMaxWidth
    : Math.min(Math.max(BOUNDS.minCustomMaxWidth, Math.round(customMaxWidth || w)), BOUNDS.maxCustomMaxWidth);

  if (w <= maxW) {
    return { width: w, height: h };
  }
  const scale = maxW / w;
  return {
    width: Math.max(1, Math.round(maxW)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

export function validateRange(
  startSec: number,
  endSec: number,
  durationSec: number,
): RangeValidation {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return { valid: false, errorKey: 'errorInvalidDuration' };
  }
  if (
    !Number.isFinite(startSec) ||
    !Number.isFinite(endSec) ||
    startSec < 0 ||
    endSec > durationSec + 0.001 ||
    endSec <= startSec
  ) {
    return { valid: false, errorKey: 'errorInvalidRange' };
  }
  return { valid: true };
}

export function planIntervalTimestamps(
  startSec: number,
  endSec: number,
  intervalSec: number,
  durationSec: number,
  maxFrames: number = BOUNDS.maxBatchFrames,
): TimestampPlanResult {
  const rangeCheck = validateRange(startSec, endSec, durationSec);
  if (!rangeCheck.valid) {
    return { timestamps: [], truncated: false, errorKey: rangeCheck.errorKey };
  }
  if (
    !Number.isFinite(intervalSec) ||
    intervalSec < BOUNDS.minIntervalSec ||
    intervalSec > BOUNDS.maxIntervalSec
  ) {
    return { timestamps: [], truncated: false, errorKey: 'errorIntervalBounds' };
  }

  const safeStart = clampTime(startSec, durationSec);
  const safeEnd = clampTime(endSec, durationSec);
  const cap = Math.max(1, Math.min(Math.floor(maxFrames), BOUNDS.maxGalleryFrames));

  const timestamps: number[] = [];
  let truncated = false;

  for (let i = 0; i < cap + 1; i++) {
    const candidate = roundToMs(safeStart + i * intervalSec);
    if (candidate > safeEnd + 0.0005) {
      break;
    }
    if (timestamps.length >= cap) {
      truncated = true;
      break;
    }
    timestamps.push(clampTime(candidate, durationSec));
  }

  return { timestamps, truncated };
}

export function planEvenSpacedTimestamps(
  startSec: number,
  endSec: number,
  count: number,
  durationSec: number,
): TimestampPlanResult {
  const rangeCheck = validateRange(startSec, endSec, durationSec);
  if (!rangeCheck.valid) {
    return { timestamps: [], truncated: false, errorKey: rangeCheck.errorKey };
  }
  if (
    !Number.isFinite(count) ||
    !Number.isInteger(count) ||
    count < BOUNDS.minEvenFrames ||
    count > BOUNDS.maxEvenFrames
  ) {
    return { timestamps: [], truncated: false, errorKey: 'errorEvenCountBounds' };
  }

  const safeStart = clampTime(startSec, durationSec);
  const safeEnd = clampTime(endSec, durationSec);
  const span = safeEnd - safeStart;
  const timestamps: number[] = [];

  for (let i = 0; i < count; i++) {
    const t = i === count - 1 ? safeEnd : safeStart + (span * i) / (count - 1);
    timestamps.push(clampTime(t, durationSec));
  }

  return { timestamps, truncated: false };
}

export function extensionForFormat(format: ExportFormat): 'png' | 'jpg' | 'webp' {
  if (format === 'image/jpeg') return 'jpg';
  if (format === 'image/webp') return 'webp';
  return 'png';
}

export function sanitizeFilenameStem(raw: string): string {
  const withoutExt = raw.trim().replace(/\.[a-z0-9]{1,6}$/i, '');
  const cleaned = withoutExt
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return (cleaned || 'video').slice(0, 48);
}

export function buildFrameFilename(
  stem: string,
  index: number,
  timeSec: number,
  format: ExportFormat,
): string {
  const safeStem = sanitizeFilenameStem(stem);
  const seq = String(Math.max(1, Math.floor(index))).padStart(3, '0');
  const stamp = formatTimestampCompact(timeSec);
  const ext = extensionForFormat(format);
  return `${safeStem}_frame-${seq}_${stamp}.${ext}`;
}

export function buildContactSheetFilename(
  stem: string,
  count: number,
  format: ExportFormat = 'image/png',
): string {
  const safeStem = sanitizeFilenameStem(stem);
  const safeCount = Math.max(0, Math.floor(count));
  const ext = extensionForFormat(format);
  return `${safeStem}_contact-sheet_${safeCount}f.${ext}`;
}

export function buildZipFilename(stem: string, count: number): string {
  const safeStem = sanitizeFilenameStem(stem);
  const safeCount = Math.max(0, Math.floor(count));
  return `${safeStem}_frames_${safeCount}f.zip`;
}

export function chooseContactSheetColumns(frameCount: number): number {
  if (frameCount <= 1) return 1;
  if (frameCount === 2) return 2;
  if (frameCount === 3) return 3;
  if (frameCount === 4) return 2;
  if (frameCount <= 6) return 3;
  if (frameCount <= 12) return 4;
  if (frameCount <= 20) return 5;
  return 6;
}

export function computeContactSheetLayout(
  frameCount: number,
  frameWidth: number,
  frameHeight: number,
  options: ContactSheetOptions = {},
): ContactSheetLayout {
  const padding = Math.max(0, Math.round(options.padding ?? 28));
  const gap = Math.max(0, Math.round(options.gap ?? 16));
  const headerHeight = Math.max(0, Math.round(options.headerHeight ?? 76));
  const labelHeight = Math.max(0, Math.round(options.labelHeight ?? 30));
  const thumbWidth = Math.max(120, Math.round(options.thumbWidth ?? 360));

  const safeW = Number.isFinite(frameWidth) && frameWidth > 0 ? frameWidth : 16;
  const safeH = Number.isFinite(frameHeight) && frameHeight > 0 ? frameHeight : 9;
  const thumbHeight = Math.max(68, Math.round((thumbWidth * safeH) / safeW));

  if (frameCount <= 0) {
    return {
      columns: 1,
      rows: 0,
      width: padding * 2 + thumbWidth,
      height: padding * 2 + headerHeight,
      thumbWidth,
      thumbHeight,
      padding,
      gap,
      headerHeight,
      labelHeight,
      cells: [],
    };
  }

  const columns = options.columns
    ? Math.max(1, Math.min(8, Math.floor(options.columns)))
    : chooseContactSheetColumns(frameCount);
  const rows = Math.ceil(frameCount / columns);

  const gridWidth = columns * thumbWidth + (columns - 1) * gap;
  const rowStride = thumbHeight + labelHeight;
  const gridHeight = rows * rowStride + (rows - 1) * gap;

  const width = padding * 2 + gridWidth;
  const height = padding * 2 + headerHeight + gridHeight;

  const cells: ContactSheetCell[] = [];
  for (let i = 0; i < frameCount; i++) {
    const row = Math.floor(i / columns);
    const col = i % columns;
    const x = padding + col * (thumbWidth + gap);
    const y = padding + headerHeight + row * (rowStride + gap);
    cells.push({
      index: i,
      row,
      col,
      x,
      y,
      width: thumbWidth,
      height: thumbHeight,
      labelY: y + thumbHeight,
      labelHeight,
    });
  }

  return {
    columns,
    rows,
    width,
    height,
    thumbWidth,
    thumbHeight,
    padding,
    gap,
    headerHeight,
    labelHeight,
    cells,
  };
}

// IEEE 802.3 CRC-32 lookup table
const CRC32_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function encodeDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime, dosDate };
}

function normalizeZipPath(name: string): string {
  const normalized = name.replaceAll('\\', '/').replace(/^\/+/, '').trim();
  return normalized || 'file.bin';
}

function deduplicateZipName(name: string, used: Set<string>): string {
  const clean = normalizeZipPath(name);
  if (!used.has(clean)) {
    used.add(clean);
    return clean;
  }
  const dot = clean.lastIndexOf('.');
  const stem = dot > 0 ? clean.slice(0, dot) : clean;
  const ext = dot > 0 ? clean.slice(dot) : '';
  let n = 2;
  while (used.has(`${stem}-${n}${ext}`)) {
    n += 1;
  }
  const unique = `${stem}-${n}${ext}`;
  used.add(unique);
  return unique;
}

export function buildStoredZip(entries: readonly ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const usedNames = new Set<string>();
  const defaultDate = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));

  const prepared: {
    nameBytes: Uint8Array;
    data: Uint8Array;
    crc: number;
    dosTime: number;
    dosDate: number;
    offset: number;
  }[] = [];

  let localTotalBytes = 0;
  let centralTotalBytes = 0;

  for (const entry of entries) {
    const safeName = deduplicateZipName(entry.name, usedNames);
    const nameBytes = encoder.encode(safeName);
    const data = entry.data;
    const crc = crc32(data);
    const { dosTime, dosDate } = encodeDosDateTime(entry.modifiedAt ?? defaultDate);
    prepared.push({
      nameBytes,
      data,
      crc,
      dosTime,
      dosDate,
      offset: localTotalBytes,
    });
    localTotalBytes += 30 + nameBytes.length + data.length;
    centralTotalBytes += 46 + nameBytes.length;
  }

  const endOfCentralBytes = 22;
  const totalBytes = localTotalBytes + centralTotalBytes + endOfCentralBytes;
  const out = new Uint8Array(totalBytes);
  const view = new DataView(out.buffer);

  let cursor = 0;

  // Local file headers + payloads (method 0: stored)
  for (const item of prepared) {
    view.setUint32(cursor, 0x04034b50, true); // Local file header signature
    view.setUint16(cursor + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(cursor + 6, 0x0800, true); // General purpose flag: UTF-8
    view.setUint16(cursor + 8, 0, true); // Compression method: 0 (store)
    view.setUint16(cursor + 10, item.dosTime, true);
    view.setUint16(cursor + 12, item.dosDate, true);
    view.setUint32(cursor + 14, item.crc, true);
    view.setUint32(cursor + 18, item.data.length, true); // Compressed size
    view.setUint32(cursor + 22, item.data.length, true); // Uncompressed size
    view.setUint16(cursor + 26, item.nameBytes.length, true);
    view.setUint16(cursor + 28, 0, true); // Extra field length
    cursor += 30;
    out.set(item.nameBytes, cursor);
    cursor += item.nameBytes.length;
    out.set(item.data, cursor);
    cursor += item.data.length;
  }

  const centralDirOffset = cursor;

  // Central directory headers
  for (const item of prepared) {
    view.setUint32(cursor, 0x02014b50, true); // Central directory signature
    view.setUint16(cursor + 4, 20, true); // Version made by
    view.setUint16(cursor + 6, 20, true); // Version needed to extract
    view.setUint16(cursor + 8, 0x0800, true); // General purpose flag: UTF-8
    view.setUint16(cursor + 10, 0, true); // Compression method: 0 (store)
    view.setUint16(cursor + 12, item.dosTime, true);
    view.setUint16(cursor + 14, item.dosDate, true);
    view.setUint32(cursor + 16, item.crc, true);
    view.setUint32(cursor + 20, item.data.length, true);
    view.setUint32(cursor + 24, item.data.length, true);
    view.setUint16(cursor + 28, item.nameBytes.length, true);
    view.setUint16(cursor + 30, 0, true); // Extra field length
    view.setUint16(cursor + 32, 0, true); // File comment length
    view.setUint16(cursor + 34, 0, true); // Disk number start
    view.setUint16(cursor + 36, 0, true); // Internal file attributes
    view.setUint32(cursor + 38, 0, true); // External file attributes
    view.setUint32(cursor + 42, item.offset, true); // Relative offset of local header
    cursor += 46;
    out.set(item.nameBytes, cursor);
    cursor += item.nameBytes.length;
  }

  // End of central directory record
  view.setUint32(cursor, 0x06054b50, true); // EOCD signature
  view.setUint16(cursor + 4, 0, true); // Disk number
  view.setUint16(cursor + 6, 0, true); // Disk where central dir starts
  view.setUint16(cursor + 8, prepared.length, true); // Entries on this disk
  view.setUint16(cursor + 10, prepared.length, true); // Total entries
  view.setUint32(cursor + 12, centralTotalBytes, true); // Size of central dir
  view.setUint32(cursor + 16, centralDirOffset, true); // Offset of central dir
  view.setUint16(cursor + 20, 0, true); // Comment length

  return out;
}

export function computeDemoSceneState(
  timeSec: number,
  durationSec: number = BOUNDS.demoDurationSec,
  fps: number = BOUNDS.defaultFps,
): DemoSceneState {
  const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : BOUNDS.demoDurationSec;
  const clamped = clampTime(timeSec, safeDur);
  const progress = clamped / safeDur;
  const phaseRad = progress * Math.PI * 2;
  const hueStart = (205 + progress * 120) % 360;
  const hueEnd = (260 + progress * 110) % 360;
  const orbX = 0.5 + 0.31 * Math.cos(phaseRad - Math.PI / 2);
  const orbY = 0.46 + 0.18 * Math.sin(phaseRad * 2);
  const ringAngleRad = phaseRad;
  const accentProgress = 0.5 + 0.5 * Math.sin(phaseRad * 3);

  const barHeights: number[] = [];
  for (let i = 0; i < 16; i++) {
    const wave =
      0.5 +
      0.34 * Math.sin(phaseRad * 2 + i * 0.52) +
      0.16 * Math.cos(phaseRad * 4 - i * 0.35);
    barHeights.push(Math.max(0.12, Math.min(1, wave)));
  }

  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : BOUNDS.defaultFps;
  return {
    timeSec: clamped,
    durationSec: safeDur,
    progress,
    phaseRad,
    hueStart,
    hueEnd,
    orbX,
    orbY,
    ringAngleRad,
    accentProgress,
    barHeights,
    frameNumber: Math.round(clamped * safeFps),
    totalFrames: Math.round(safeDur * safeFps),
  };
}
