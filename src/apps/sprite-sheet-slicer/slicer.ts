export type SliceMode = 'grid' | 'size';
export type PlaybackMode = 'loop' | 'pingpong';
export type PreviewBg = 'checker' | 'light' | 'dark';
export type PreviewScale = 2 | 4 | 6;

export type SlicerSettings = {
  mode: SliceMode;
  cols: number;
  rows: number;
  frameWidth: number;
  frameHeight: number;
  marginX: number;
  marginY: number;
  spacingX: number;
  spacingY: number;
  skipEmpty: boolean;
  trimTransparent: boolean;
  alphaThreshold: number;
  prefix: string;
  pattern: string;
  startIndex: 0 | 1;
  includeAtlasJson: boolean;
};

export type FrameRect = {
  id: string;
  index: number;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type TrimBounds = {
  x: number;
  y: number;
  w: number;
  h: number;
  empty: boolean;
  trimmed: boolean;
  spriteSourceX: number;
  spriteSourceY: number;
  sourceW: number;
  sourceH: number;
};

export type SliceGridError =
  | 'invalid_dimensions'
  | 'invalid_grid'
  | 'margin_overflow'
  | 'frame_too_large'
  | 'zero_frames';

export type SliceGridResult = {
  frames: FrameRect[];
  cols: number;
  rows: number;
  cellWidth: number;
  cellHeight: number;
  remainderX: number;
  remainderY: number;
  truncated: boolean;
  error: SliceGridError | null;
};

export type FileMetaValidation =
  | { ok: true }
  | { ok: false; error: 'empty' | 'too_large' | 'type' };

export type AtlasFrameInput = {
  filename: string;
  rect: FrameRect;
  trim: TrimBounds;
};

export type AtlasFrameEntry = {
  filename: string;
  row: number;
  col: number;
  frame: { x: number; y: number; w: number; h: number };
  rotated: boolean;
  trimmed: boolean;
  spriteSourceSize: { x: number; y: number; w: number; h: number };
  sourceSize: { w: number; h: number };
};

export type AtlasManifest = {
  frames: Record<string, AtlasFrameEntry>;
  meta: {
    app: string;
    version: string;
    image: string;
    size: { w: number; h: number };
    scale: string;
    sliceMode: SliceMode;
    cols: number;
    rows: number;
    frameCount: number;
    trimmed: boolean;
    margin: { x: number; y: number };
    spacing: { x: number; y: number };
  };
};

export type ZipEntry = {
  name: string;
  data: Uint8Array;
  mtime?: Date;
};

export const DEMO_SHEET_NAME = 'lumi-bot-walk.png';
export const DEMO_SHEET_WIDTH = 128;
export const DEMO_SHEET_HEIGHT = 64;
export const DEMO_COLS = 4;
export const DEMO_ROWS = 2;
export const DEMO_FRAME_WIDTH = 32;
export const DEMO_FRAME_HEIGHT = 32;

export const ACCEPTED_SHEET_MIMES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const ACCEPTED_SHEET_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'] as const;

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_DIMENSION_PX = 8192;
export const MAX_GRID_COUNT = 64;
export const MAX_CELLS = 512;
export const MAX_MARGIN_PX = 512;
export const MAX_SPACING_PX = 512;
export const MIN_FPS = 1;
export const MAX_FPS = 30;
export const DEFAULT_FPS = 10;
export const MAX_ALPHA_THRESHOLD = 32;
export const MAX_PREFIX_LENGTH = 48;
export const MAX_PATTERN_LENGTH = 64;

export const DEFAULT_PREFIX = 'lumi_bot';
export const DEFAULT_PATTERN = '{prefix}_{index:02d}';
export const PATTERN_PRESETS = [
  '{prefix}_{index:02d}',
  '{prefix}_r{row}_c{col}',
  '{prefix}-{index:03d}',
] as const;

export const PREVIEW_SCALES: readonly PreviewScale[] = [2, 4, 6];

export const DEFAULT_SETTINGS: SlicerSettings = {
  mode: 'grid',
  cols: DEMO_COLS,
  rows: DEMO_ROWS,
  frameWidth: DEMO_FRAME_WIDTH,
  frameHeight: DEMO_FRAME_HEIGHT,
  marginX: 0,
  marginY: 0,
  spacingX: 0,
  spacingY: 0,
  skipEmpty: true,
  trimTransparent: false,
  alphaThreshold: 0,
  prefix: DEFAULT_PREFIX,
  pattern: DEFAULT_PATTERN,
  startIndex: 0,
  includeAtlasJson: true,
};

export function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

export function validateSheetFileMeta(
  name: string,
  mime: string,
  sizeBytes: number,
): FileMetaValidation {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: 'empty' };
  }
  if (sizeBytes > MAX_FILE_BYTES) {
    return { ok: false, error: 'too_large' };
  }
  const lowerMime = (mime || '').toLowerCase();
  const lowerName = (name || '').toLowerCase();
  const mimeOk = ACCEPTED_SHEET_MIMES.some((m) => lowerMime === m);
  const extOk = ACCEPTED_SHEET_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!mimeOk && !extOk) {
    return { ok: false, error: 'type' };
  }
  return { ok: true };
}

export function sanitizePrefix(raw: string): string {
  const cleaned = raw
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, MAX_PREFIX_LENGTH);
  return cleaned || 'frame';
}

export function deriveBasePrefixFromFilename(filename: string): string {
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  return sanitizePrefix(withoutExt);
}

export function computeSliceGrid(
  sheetWidth: number,
  sheetHeight: number,
  settings: Pick<
    SlicerSettings,
    'mode' | 'cols' | 'rows' | 'frameWidth' | 'frameHeight' | 'marginX' | 'marginY' | 'spacingX' | 'spacingY'
  >,
): SliceGridResult {
  if (
    !Number.isFinite(sheetWidth) ||
    !Number.isFinite(sheetHeight) ||
    sheetWidth < 1 ||
    sheetHeight < 1 ||
    sheetWidth > MAX_DIMENSION_PX ||
    sheetHeight > MAX_DIMENSION_PX
  ) {
    return {
      frames: [],
      cols: 0,
      rows: 0,
      cellWidth: 0,
      cellHeight: 0,
      remainderX: 0,
      remainderY: 0,
      truncated: false,
      error: 'invalid_dimensions',
    };
  }

  const w = Math.floor(sheetWidth);
  const h = Math.floor(sheetHeight);
  const marginX = clampInt(settings.marginX, 0, MAX_MARGIN_PX, 0);
  const marginY = clampInt(settings.marginY, 0, MAX_MARGIN_PX, 0);
  const spacingX = clampInt(settings.spacingX, 0, MAX_SPACING_PX, 0);
  const spacingY = clampInt(settings.spacingY, 0, MAX_SPACING_PX, 0);

  let cols = 0;
  let rows = 0;
  let cellWidth = 0;
  let cellHeight = 0;
  let remainderX = 0;
  let remainderY = 0;

  if (settings.mode === 'grid') {
    const reqCols = Math.floor(settings.cols);
    const reqRows = Math.floor(settings.rows);
    if (
      !Number.isFinite(settings.cols) ||
      !Number.isFinite(settings.rows) ||
      reqCols < 1 ||
      reqRows < 1 ||
      reqCols > MAX_GRID_COUNT ||
      reqRows > MAX_GRID_COUNT
    ) {
      return {
        frames: [],
        cols: 0,
        rows: 0,
        cellWidth: 0,
        cellHeight: 0,
        remainderX: 0,
        remainderY: 0,
        truncated: false,
        error: 'invalid_grid',
      };
    }

    const availW = w - 2 * marginX - (reqCols - 1) * spacingX;
    const availH = h - 2 * marginY - (reqRows - 1) * spacingY;
    if (availW < reqCols || availH < reqRows) {
      return {
        frames: [],
        cols: 0,
        rows: 0,
        cellWidth: 0,
        cellHeight: 0,
        remainderX: 0,
        remainderY: 0,
        truncated: false,
        error: 'margin_overflow',
      };
    }

    cols = reqCols;
    rows = reqRows;
    cellWidth = Math.floor(availW / cols);
    cellHeight = Math.floor(availH / rows);
    remainderX = availW - cellWidth * cols;
    remainderY = availH - cellHeight * rows;
  } else {
    const reqW = Math.floor(settings.frameWidth);
    const reqH = Math.floor(settings.frameHeight);
    if (
      !Number.isFinite(settings.frameWidth) ||
      !Number.isFinite(settings.frameHeight) ||
      reqW < 1 ||
      reqH < 1 ||
      reqW > MAX_DIMENSION_PX ||
      reqH > MAX_DIMENSION_PX
    ) {
      return {
        frames: [],
        cols: 0,
        rows: 0,
        cellWidth: 0,
        cellHeight: 0,
        remainderX: 0,
        remainderY: 0,
        truncated: false,
        error: 'invalid_grid',
      };
    }

    const availW = w - 2 * marginX;
    const availH = h - 2 * marginY;
    if (availW < 1 || availH < 1) {
      return {
        frames: [],
        cols: 0,
        rows: 0,
        cellWidth: 0,
        cellHeight: 0,
        remainderX: 0,
        remainderY: 0,
        truncated: false,
        error: 'margin_overflow',
      };
    }
    if (availW < reqW || availH < reqH) {
      return {
        frames: [],
        cols: 0,
        rows: 0,
        cellWidth: reqW,
        cellHeight: reqH,
        remainderX: 0,
        remainderY: 0,
        truncated: false,
        error: 'frame_too_large',
      };
    }

    cellWidth = reqW;
    cellHeight = reqH;
    cols = Math.floor((availW + spacingX) / (cellWidth + spacingX));
    rows = Math.floor((availH + spacingY) / (cellHeight + spacingY));
    const usedW = cols * cellWidth + (cols - 1) * spacingX;
    const usedH = rows * cellHeight + (rows - 1) * spacingY;
    remainderX = Math.max(0, availW - usedW);
    remainderY = Math.max(0, availH - usedH);
  }

  if (cols < 1 || rows < 1 || cellWidth < 1 || cellHeight < 1) {
    return {
      frames: [],
      cols: 0,
      rows: 0,
      cellWidth: 0,
      cellHeight: 0,
      remainderX: 0,
      remainderY: 0,
      truncated: false,
      error: 'zero_frames',
    };
  }

  const totalPossible = cols * rows;
  const truncated = totalPossible > MAX_CELLS;
  const frames: FrameRect[] = [];
  let index = 0;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (index >= MAX_CELLS) break;
      const x = marginX + col * (cellWidth + spacingX);
      const y = marginY + row * (cellHeight + spacingY);
      if (x + cellWidth > w || y + cellHeight > h) continue;
      frames.push({
        id: `r${row}_c${col}`,
        index,
        row,
        col,
        x,
        y,
        w: cellWidth,
        h: cellHeight,
      });
      index++;
    }
    if (index >= MAX_CELLS) break;
  }

  if (frames.length === 0) {
    return {
      frames: [],
      cols: 0,
      rows: 0,
      cellWidth: 0,
      cellHeight: 0,
      remainderX: 0,
      remainderY: 0,
      truncated: false,
      error: 'zero_frames',
    };
  }

  return {
    frames,
    cols,
    rows,
    cellWidth,
    cellHeight,
    remainderX,
    remainderY,
    truncated,
    error: null,
  };
}

export function analyzeFramePixels(
  rgba: Uint8ClampedArray | Uint8Array,
  strideWidth: number,
  rect: { x: number; y: number; w: number; h: number },
  alphaThreshold = 0,
): TrimBounds {
  const threshold = clampInt(alphaThreshold, 0, 254, 0);
  const startX = Math.max(0, Math.floor(rect.x));
  const startY = Math.max(0, Math.floor(rect.y));
  const rectW = Math.max(0, Math.floor(rect.w));
  const rectH = Math.max(0, Math.floor(rect.h));
  const stride = Math.max(1, Math.floor(strideWidth));
  const totalHeight = Math.floor(rgba.length / (stride * 4));
  const endX = Math.min(stride, startX + rectW);
  const endY = Math.min(totalHeight, startY + rectH);

  let minX = endX;
  let minY = endY;
  let maxX = -1;
  let maxY = -1;

  for (let y = startY; y < endY; y++) {
    const rowOffset = y * stride * 4;
    for (let x = startX; x < endX; x++) {
      const alpha = rgba[rowOffset + x * 4 + 3];
      if (alpha > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return {
      x: startX,
      y: startY,
      w: 0,
      h: 0,
      empty: true,
      trimmed: false,
      spriteSourceX: 0,
      spriteSourceY: 0,
      sourceW: rectW,
      sourceH: rectH,
    };
  }

  const trimW = maxX - minX + 1;
  const trimH = maxY - minY + 1;
  const spriteSourceX = minX - startX;
  const spriteSourceY = minY - startY;
  const trimmed =
    spriteSourceX > 0 || spriteSourceY > 0 || trimW < rectW || trimH < rectH;

  return {
    x: minX,
    y: minY,
    w: trimW,
    h: trimH,
    empty: false,
    trimmed,
    spriteSourceX,
    spriteSourceY,
    sourceW: rectW,
    sourceH: rectH,
  };
}

function padNumber(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

export function formatFrameName(
  pattern: string,
  prefix: string,
  row: number,
  col: number,
  exportIndex: number,
  startIndex: 0 | 1,
  ext = 'png',
): string {
  const safePrefix = sanitizePrefix(prefix);
  const rawPattern = (pattern || DEFAULT_PATTERN).trim().slice(0, MAX_PATTERN_LENGTH) || DEFAULT_PATTERN;
  const idxVal = exportIndex + startIndex;
  const rowVal = row + startIndex;
  const colVal = col + startIndex;

  let rendered = rawPattern.replace(
    /\{(prefix|index|row|col|r|c)(?::0(\d)d)?\}/g,
    (_, token: string, padStr?: string) => {
      const pad = padStr ? clampInt(Number(padStr), 1, 6, 1) : 0;
      if (token === 'prefix') return safePrefix;
      if (token === 'index') return pad > 0 ? padNumber(idxVal, pad) : String(idxVal);
      if (token === 'row' || token === 'r') return pad > 0 ? padNumber(rowVal, pad) : String(rowVal);
      if (token === 'col' || token === 'c') return pad > 0 ? padNumber(colVal, pad) : String(colVal);
      return '';
    },
  );

  rendered = rendered
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '');

  if (!rendered) {
    rendered = `${safePrefix}_${padNumber(idxVal, 2)}`;
  }

  const cleanExt = ext.replace(/^\.+/, '').toLowerCase() || 'png';
  const suffix = `.${cleanExt}`;
  return rendered.toLowerCase().endsWith(suffix) ? rendered : `${rendered}${suffix}`;
}

export function dedupeFrameNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const key = name.toLowerCase();
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    if (count === 0) return name;
    const dot = name.lastIndexOf('.');
    if (dot <= 0) return `${name}_${count + 1}`;
    return `${name.slice(0, dot)}_${count + 1}${name.slice(dot)}`;
  });
}

export function buildPlaybackSequence(frameCount: number, mode: PlaybackMode): number[] {
  if (frameCount <= 0) return [];
  if (frameCount === 1) return [0];
  const forward = Array.from({ length: frameCount }, (_, i) => i);
  if (mode === 'loop' || frameCount === 2) return forward;
  const backward = Array.from({ length: frameCount - 2 }, (_, i) => frameCount - 2 - i);
  return [...forward, ...backward];
}

export function getPlaybackFrameIndex(
  step: number,
  frameCount: number,
  mode: PlaybackMode,
): number {
  const seq = buildPlaybackSequence(frameCount, mode);
  if (seq.length === 0) return -1;
  const normalized = ((Math.floor(step) % seq.length) + seq.length) % seq.length;
  return seq[normalized];
}

export function buildAtlasManifest(
  sheetName: string,
  sheetWidth: number,
  sheetHeight: number,
  settings: Pick<SlicerSettings, 'mode' | 'trimTransparent' | 'marginX' | 'marginY' | 'spacingX' | 'spacingY'>,
  cols: number,
  rows: number,
  entries: AtlasFrameInput[],
): AtlasManifest {
  const frames: Record<string, AtlasFrameEntry> = {};

  for (const entry of entries) {
    const useTrim = settings.trimTransparent && !entry.trim.empty;
    frames[entry.filename] = {
      filename: entry.filename,
      row: entry.rect.row,
      col: entry.rect.col,
      frame: {
        x: entry.rect.x,
        y: entry.rect.y,
        w: entry.rect.w,
        h: entry.rect.h,
      },
      rotated: false,
      trimmed: useTrim ? entry.trim.trimmed : false,
      spriteSourceSize: useTrim
        ? {
            x: entry.trim.spriteSourceX,
            y: entry.trim.spriteSourceY,
            w: entry.trim.w,
            h: entry.trim.h,
          }
        : {
            x: 0,
            y: 0,
            w: entry.rect.w,
            h: entry.rect.h,
          },
      sourceSize: {
        w: entry.rect.w,
        h: entry.rect.h,
      },
    };
  }

  return {
    frames,
    meta: {
      app: 'RunLumi Sprite Sheet Slicer',
      version: '1.0',
      image: sheetName || 'spritesheet.png',
      size: { w: Math.floor(sheetWidth), h: Math.floor(sheetHeight) },
      scale: '1',
      sliceMode: settings.mode,
      cols,
      rows,
      frameCount: entries.length,
      trimmed: settings.trimTransparent,
      margin: { x: settings.marginX, y: settings.marginY },
      spacing: { x: settings.spacingX, y: settings.spacingY },
    },
  };
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

// IEEE 802.3 CRC-32 lookup table (polynomial 0xEDB88320)
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let bit = 0; bit < 8; bit++) {
    c = (c & 1) !== 0 ? (0xedb88320 ^ (c >>> 1)) >>> 0 : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const UTF8_ENCODER = new TextEncoder();

function encodeDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);
  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

/**
 * Pure-TypeScript UTF-8 STORE (method 0) ZIP writer.
 * Zero external dependencies; safe in Node 24 and all modern browsers.
 */
export function createZipStore(entries: ZipEntry[]): Uint8Array {
  type PreparedEntry = {
    nameBytes: Uint8Array;
    data: Uint8Array;
    crc: number;
    dosTime: number;
    dosDate: number;
    localHeaderOffset: number;
  };

  const defaultDate = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
  const prepared: PreparedEntry[] = [];
  let localSectionSize = 0;
  let centralDirSize = 0;

  for (const entry of entries) {
    const cleanName = entry.name.replace(/^\/+/, '');
    const nameBytes = UTF8_ENCODER.encode(cleanName);
    const data = entry.data;
    const { dosTime, dosDate } = encodeDosDateTime(entry.mtime ?? defaultDate);
    prepared.push({
      nameBytes,
      data,
      crc: crc32(data),
      dosTime,
      dosDate,
      localHeaderOffset: localSectionSize,
    });
    localSectionSize += 30 + nameBytes.length + data.length;
    centralDirSize += 46 + nameBytes.length;
  }

  const totalSize = localSectionSize + centralDirSize + 22;
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);
  let offset = 0;

  // Local file headers + raw STORE payloads
  for (const item of prepared) {
    view.setUint32(offset, 0x04034b50, true); // Local file header signature
    view.setUint16(offset + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(offset + 6, 0x0800, true); // General purpose bit flag (UTF-8)
    view.setUint16(offset + 8, 0, true); // Compression method: STORE (0)
    view.setUint16(offset + 10, item.dosTime, true);
    view.setUint16(offset + 12, item.dosDate, true);
    view.setUint32(offset + 14, item.crc, true);
    view.setUint32(offset + 18, item.data.length, true); // Compressed size
    view.setUint32(offset + 22, item.data.length, true); // Uncompressed size
    view.setUint16(offset + 26, item.nameBytes.length, true);
    view.setUint16(offset + 28, 0, true); // Extra field length
    offset += 30;
    out.set(item.nameBytes, offset);
    offset += item.nameBytes.length;
    out.set(item.data, offset);
    offset += item.data.length;
  }

  const centralDirOffset = offset;

  // Central directory headers
  for (const item of prepared) {
    view.setUint32(offset, 0x02014b50, true); // Central directory signature
    view.setUint16(offset + 4, 20, true); // Version made by
    view.setUint16(offset + 6, 20, true); // Version needed to extract
    view.setUint16(offset + 8, 0x0800, true); // UTF-8 filename flag
    view.setUint16(offset + 10, 0, true); // STORE method
    view.setUint16(offset + 12, item.dosTime, true);
    view.setUint16(offset + 14, item.dosDate, true);
    view.setUint32(offset + 16, item.crc, true);
    view.setUint32(offset + 20, item.data.length, true);
    view.setUint32(offset + 24, item.data.length, true);
    view.setUint16(offset + 28, item.nameBytes.length, true);
    view.setUint16(offset + 30, 0, true); // Extra length
    view.setUint16(offset + 32, 0, true); // Comment length
    view.setUint16(offset + 34, 0, true); // Disk number start
    view.setUint16(offset + 36, 0, true); // Internal file attributes
    view.setUint32(offset + 38, 0, true); // External file attributes
    view.setUint32(offset + 42, item.localHeaderOffset, true);
    offset += 46;
    out.set(item.nameBytes, offset);
    offset += item.nameBytes.length;
  }

  // End of central directory record (EOCD)
  view.setUint32(offset, 0x06054b50, true);
  view.setUint16(offset + 4, 0, true); // Disk number
  view.setUint16(offset + 6, 0, true); // CD start disk
  view.setUint16(offset + 8, prepared.length, true); // Entries on disk
  view.setUint16(offset + 10, prepared.length, true); // Total entries
  view.setUint32(offset + 12, centralDirSize, true);
  view.setUint32(offset + 16, centralDirOffset, true);
  view.setUint16(offset + 20, 0, true); // Comment length

  return out;
}

type RgbaColor = [number, number, number, number];

const BOT_PALETTE: Record<string, RgbaColor> = {
  '.': [0, 0, 0, 0],
  'O': [24, 32, 48, 255], // crisp dark ink outline
  'T': [45, 212, 191, 255], // vivid teal shell
  't': [13, 148, 136, 255], // shaded teal
  'H': [153, 246, 228, 255], // specular highlight
  'V': [15, 23, 42, 255], // visor screen dark navy
  'E': [251, 191, 36, 255], // amber glowing eye
  'e': [254, 240, 138, 255], // bright eye spark
  'A': [251, 113, 133, 255], // coral antenna bobble
  'a': [255, 205, 214, 255], // antenna shine
  'G': [148, 163, 184, 255], // metallic trim / foot
  'g': [71, 85, 105, 255], // dark steel
  'B': [244, 114, 182, 255], // subtle cheek blush
  'S': [15, 23, 42, 70], // soft pixel ground shadow
};

type BotPose = {
  dy: number;
  wide: number; // +1 squash, -1 stretch
  leftFootDx: number;
  leftFootDy: number;
  rightFootDx: number;
  rightFootDy: number;
  leftArmDy: number;
  rightArmDy: number;
  antennaDx: number;
  antennaDy: number;
  eyes: 'normal' | 'blink' | 'happy' | 'wide';
  blush: boolean;
  shadowHalfW: number;
  spark: boolean;
};

const DEMO_POSES: readonly BotPose[] = [
  // 0: Idle / plant
  { dy: 0, wide: 0, leftFootDx: 0, leftFootDy: 0, rightFootDx: 0, rightFootDy: 0, leftArmDy: 0, rightArmDy: 0, antennaDx: 0, antennaDy: 0, eyes: 'normal', blush: false, shadowHalfW: 7, spark: false },
  // 1: Squash anticipation
  { dy: 2, wide: 1, leftFootDx: -1, leftFootDy: 0, rightFootDx: 1, rightFootDy: 0, leftArmDy: 1, rightArmDy: 1, antennaDx: 1, antennaDy: 1, eyes: 'blink', blush: true, shadowHalfW: 8, spark: false },
  // 2: Push-off stride left
  { dy: -2, wide: -1, leftFootDx: -2, leftFootDy: 1, rightFootDx: 1, rightFootDy: -1, leftArmDy: -1, rightArmDy: 1, antennaDx: -1, antennaDy: 1, eyes: 'normal', blush: false, shadowHalfW: 6, spark: false },
  // 3: Mid-air peak bounce
  { dy: -4, wide: -1, leftFootDx: -1, leftFootDy: -1, rightFootDx: 1, rightFootDy: -1, leftArmDy: -2, rightArmDy: -2, antennaDx: 0, antennaDy: 2, eyes: 'happy', blush: true, shadowHalfW: 5, spark: true },
  // 4: Descend stride right
  { dy: -2, wide: 0, leftFootDx: 1, leftFootDy: -1, rightFootDx: -1, rightFootDy: 1, leftArmDy: 1, rightArmDy: -1, antennaDx: 1, antennaDy: 1, eyes: 'wide', blush: false, shadowHalfW: 6, spark: false },
  // 5: Impact squash
  { dy: 2, wide: 1, leftFootDx: -1, leftFootDy: 0, rightFootDx: 1, rightFootDy: 0, leftArmDy: 2, rightArmDy: 2, antennaDx: -1, antennaDy: 2, eyes: 'happy', blush: true, shadowHalfW: 8, spark: true },
  // 6: Recovery hop
  { dy: -1, wide: 0, leftFootDx: -1, leftFootDy: -1, rightFootDx: 0, rightFootDy: 0, leftArmDy: -1, rightArmDy: 0, antennaDx: 1, antennaDy: -1, eyes: 'normal', blush: false, shadowHalfW: 7, spark: false },
  // 7: Settle bob
  { dy: 0, wide: 0, leftFootDx: 0, leftFootDy: 0, rightFootDx: 0, rightFootDy: 0, leftArmDy: 0, rightArmDy: -1, antennaDx: -1, antennaDy: 0, eyes: 'blink', blush: false, shadowHalfW: 7, spark: false },
];

function setPixel(
  buf: Uint8ClampedArray,
  sheetW: number,
  x: number,
  y: number,
  key: keyof typeof BOT_PALETTE,
): void {
  if (x < 0 || y < 0 || x >= sheetW) return;
  const maxH = Math.floor(buf.length / (sheetW * 4));
  if (y >= maxH) return;
  const color = BOT_PALETTE[key];
  const i = (y * sheetW + x) * 4;
  buf[i] = color[0];
  buf[i + 1] = color[1];
  buf[i + 2] = color[2];
  buf[i + 3] = color[3];
}

function drawRect(
  buf: Uint8ClampedArray,
  sheetW: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
  key: keyof typeof BOT_PALETTE,
): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      setPixel(buf, sheetW, x, y, key);
    }
  }
}

/**
 * Generates a crisp 128x64 (4x2 of 32x32) procedural pixel-art sprite sheet
 * of Lumi Bot bouncing through an 8-frame walk cycle with clean transparent padding.
 */
export function generateDemoRobotSheetRgba(): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(DEMO_SHEET_WIDTH * DEMO_SHEET_HEIGHT * 4);

  DEMO_POSES.forEach((pose, frameIdx) => {
    const col = frameIdx % DEMO_COLS;
    const row = Math.floor(frameIdx / DEMO_COLS);
    const ox = col * DEMO_FRAME_WIDTH;
    const oy = row * DEMO_FRAME_HEIGHT;

    const cx = ox + 16;
    const groundY = oy + 28;

    // Ground shadow stays anchored while the bot bounces
    for (let x = cx - pose.shadowHalfW; x <= cx + pose.shadowHalfW; x++) {
      setPixel(buf, DEMO_SHEET_WIDTH, x, groundY, 'S');
      if (Math.abs(x - cx) <= pose.shadowHalfW - 2) {
        setPixel(buf, DEMO_SHEET_WIDTH, x, groundY + 1, 'S');
      }
    }

    // Body dimensions driven by squash/stretch
    const bodyW = 14 + pose.wide * 2;
    const bodyH = 12 - pose.wide * 2;
    const bodyLeft = Math.floor(cx - bodyW / 2);
    const bodyTop = groundY - 3 - bodyH + pose.dy;

    // Feet (drawn behind lower outline slightly)
    const lfX = bodyLeft + 2 + pose.leftFootDx;
    const lfY = groundY - 2 + Math.min(0, Math.floor(pose.dy / 2)) + pose.leftFootDy;
    const rfX = bodyLeft + bodyW - 5 + pose.rightFootDx;
    const rfY = groundY - 2 + Math.min(0, Math.floor(pose.dy / 2)) + pose.rightFootDy;

    drawRect(buf, DEMO_SHEET_WIDTH, lfX, lfY, 4, 3, 'O');
    drawRect(buf, DEMO_SHEET_WIDTH, lfX + 1, lfY + 1, 2, 1, 'G');
    drawRect(buf, DEMO_SHEET_WIDTH, rfX, rfY, 4, 3, 'O');
    drawRect(buf, DEMO_SHEET_WIDTH, rfX + 1, rfY + 1, 2, 1, 'G');

    // Side little arms / nubs
    const lArmY = bodyTop + Math.floor(bodyH * 0.5) + pose.leftArmDy;
    const rArmY = bodyTop + Math.floor(bodyH * 0.5) + pose.rightArmDy;
    drawRect(buf, DEMO_SHEET_WIDTH, bodyLeft - 2, lArmY, 3, 4, 'O');
    setPixel(buf, DEMO_SHEET_WIDTH, bodyLeft - 1, lArmY + 1, 'T');
    setPixel(buf, DEMO_SHEET_WIDTH, bodyLeft - 1, lArmY + 2, 't');

    drawRect(buf, DEMO_SHEET_WIDTH, bodyLeft + bodyW - 1, rArmY, 3, 4, 'O');
    setPixel(buf, DEMO_SHEET_WIDTH, bodyLeft + bodyW, rArmY + 1, 'T');
    setPixel(buf, DEMO_SHEET_WIDTH, bodyLeft + bodyW, rArmY + 2, 't');

    // Rounded pixel-art robot head/body outline
    drawRect(buf, DEMO_SHEET_WIDTH, bodyLeft + 1, bodyTop, bodyW - 2, bodyH, 'O');
    drawRect(buf, DEMO_SHEET_WIDTH, bodyLeft, bodyTop + 1, bodyW, bodyH - 2, 'O');

    // Teal body fill + bottom shade + crisp top specular
    drawRect(buf, DEMO_SHEET_WIDTH, bodyLeft + 1, bodyTop + 1, bodyW - 2, bodyH - 2, 'T');
    drawRect(buf, DEMO_SHEET_WIDTH, bodyLeft + 1, bodyTop + bodyH - 3, bodyW - 2, 2, 't');
    drawRect(buf, DEMO_SHEET_WIDTH, bodyLeft + 2, bodyTop + 1, bodyW - 5, 1, 'H');
    setPixel(buf, DEMO_SHEET_WIDTH, bodyLeft + 2, bodyTop + 2, 'H');

    // Dark visor screen inside body
    const visorW = bodyW - 4;
    const visorH = Math.max(4, bodyH - 6);
    const visorX = bodyLeft + 2;
    const visorY = bodyTop + 3;
    drawRect(buf, DEMO_SHEET_WIDTH, visorX, visorY, visorW, visorH, 'V');

    // Expressive amber eyes
    const leftEyeX = visorX + 2;
    const rightEyeX = visorX + visorW - 4;
    const eyeY = visorY + Math.floor((visorH - 2) / 2);

    if (pose.eyes === 'blink') {
      drawRect(buf, DEMO_SHEET_WIDTH, leftEyeX, eyeY + 1, 2, 1, 'E');
      drawRect(buf, DEMO_SHEET_WIDTH, rightEyeX, eyeY + 1, 2, 1, 'E');
    } else if (pose.eyes === 'happy') {
      setPixel(buf, DEMO_SHEET_WIDTH, leftEyeX, eyeY + 1, 'E');
      setPixel(buf, DEMO_SHEET_WIDTH, leftEyeX + 1, eyeY, 'e');
      setPixel(buf, DEMO_SHEET_WIDTH, rightEyeX, eyeY, 'e');
      setPixel(buf, DEMO_SHEET_WIDTH, rightEyeX + 1, eyeY + 1, 'E');
    } else if (pose.eyes === 'wide') {
      drawRect(buf, DEMO_SHEET_WIDTH, leftEyeX, eyeY - 1, 2, 3, 'E');
      setPixel(buf, DEMO_SHEET_WIDTH, leftEyeX, eyeY - 1, 'e');
      drawRect(buf, DEMO_SHEET_WIDTH, rightEyeX, eyeY - 1, 2, 3, 'E');
      setPixel(buf, DEMO_SHEET_WIDTH, rightEyeX, eyeY - 1, 'e');
    } else {
      drawRect(buf, DEMO_SHEET_WIDTH, leftEyeX, eyeY, 2, 2, 'E');
      setPixel(buf, DEMO_SHEET_WIDTH, leftEyeX, eyeY, 'e');
      drawRect(buf, DEMO_SHEET_WIDTH, rightEyeX, eyeY, 2, 2, 'E');
      setPixel(buf, DEMO_SHEET_WIDTH, rightEyeX, eyeY, 'e');
    }

    // Optional cute blush pixels
    if (pose.blush && visorH >= 4) {
      setPixel(buf, DEMO_SHEET_WIDTH, visorX + 1, visorY + visorH - 1, 'B');
      setPixel(buf, DEMO_SHEET_WIDTH, visorX + visorW - 2, visorY + visorH - 1, 'B');
    }

    // Antenna stem & coral bobble
    const stemX = cx;
    const stemBottom = bodyTop - 1;
    setPixel(buf, DEMO_SHEET_WIDTH, stemX, stemBottom, 'O');
    setPixel(buf, DEMO_SHEET_WIDTH, stemX, stemBottom - 1, 'g');
    const tipX = stemX + pose.antennaDx;
    const tipY = stemBottom - 3 + pose.antennaDy;
    drawRect(buf, DEMO_SHEET_WIDTH, tipX - 1, tipY - 1, 3, 3, 'O');
    setPixel(buf, DEMO_SHEET_WIDTH, tipX, tipY, 'A');
    setPixel(buf, DEMO_SHEET_WIDTH, tipX - 1, tipY, 'a');

    // Tiny joyful pixel spark on peak / impact frames
    if (pose.spark) {
      setPixel(buf, DEMO_SHEET_WIDTH, tipX + 3, tipY - 1, 'e');
      setPixel(buf, DEMO_SHEET_WIDTH, tipX - 3, tipY + 1, 'e');
    }
  });

  return buf;
}
