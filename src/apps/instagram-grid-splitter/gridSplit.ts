export type GridPresetId = '3x3' | '3x2' | '3x1' | '3x4';
export type AspectPresetId = '1:1' | '4:5' | '3:4';
export type FitMode = 'cover' | 'contain';
export type ExportFormat = 'image/jpeg' | 'image/png' | 'image/webp';

export type GridPreset = {
  id: GridPresetId;
  cols: number;
  rows: number;
  totalTiles: number;
};

export type AspectPreset = {
  id: AspectPresetId;
  tileWidth: number;
  tileHeight: number;
  ratioW: number;
  ratioH: number;
  fileTag: string;
};

export type GridSpec = {
  gridId: GridPresetId;
  aspectId: AspectPresetId;
  cols: number;
  rows: number;
  totalTiles: number;
  tileWidth: number;
  tileHeight: number;
  canvasWidth: number;
  canvasHeight: number;
  megapixels: number;
  aspectRatioLabel: string;
};

export type GridTileSpec = {
  id: string;
  row: number;
  col: number;
  visualIndex: number;
  uploadOrder: number;
  x: number;
  y: number;
  width: number;
  height: number;
  filename: string;
  isFirst: boolean;
  isLast: boolean;
};

export type ImagePlacement = {
  drawX: number;
  drawY: number;
  drawWidth: number;
  drawHeight: number;
  scale: number;
  overflowX: number;
  overflowY: number;
  isCropped: boolean;
};

export type SplitterOptions = {
  gridId: GridPresetId;
  aspectId: AspectPresetId;
  fitMode: FitMode;
  panX: number;
  panY: number;
  zoom: number;
  backgroundColor: string;
  showGridGap: boolean;
  showUploadOrder: boolean;
  format: ExportFormat;
  qualityPct: number;
};

export type ZipEntry = {
  name: string;
  data: Uint8Array;
};

export const GRID_PRESETS: Record<GridPresetId, GridPreset> = {
  '3x3': { id: '3x3', cols: 3, rows: 3, totalTiles: 9 },
  '3x2': { id: '3x2', cols: 3, rows: 2, totalTiles: 6 },
  '3x1': { id: '3x1', cols: 3, rows: 1, totalTiles: 3 },
  '3x4': { id: '3x4', cols: 3, rows: 4, totalTiles: 12 },
};

export const GRID_PRESET_ORDER: readonly GridPresetId[] = ['3x3', '3x2', '3x1', '3x4'];

export const ASPECT_PRESETS: Record<AspectPresetId, AspectPreset> = {
  '1:1': { id: '1:1', tileWidth: 1080, tileHeight: 1080, ratioW: 1, ratioH: 1, fileTag: '1x1' },
  '4:5': { id: '4:5', tileWidth: 1080, tileHeight: 1350, ratioW: 4, ratioH: 5, fileTag: '4x5' },
  '3:4': { id: '3:4', tileWidth: 1080, tileHeight: 1440, ratioW: 3, ratioH: 4, fileTag: '3x4' },
};

export const ASPECT_PRESET_ORDER: readonly AspectPresetId[] = ['1:1', '4:5', '3:4'];

export const FIT_MODE_ORDER: readonly FitMode[] = ['cover', 'contain'];

export const EXPORT_FORMAT_ORDER: readonly ExportFormat[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

export const FORMAT_EXTENSIONS: Record<ExportFormat, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const BACKGROUND_SWATCHES: readonly string[] = [
  '#0f172a',
  '#ffffff',
  '#000000',
  '#1e293b',
  '#f1f5f9',
  '#312e81',
];

export const BOUNDS = {
  panMin: -50,
  panMax: 50,
  zoomMin: 1,
  zoomMax: 2.5,
  zoomStep: 0.05,
  qualityMin: 40,
  qualityMax: 100,
  qualityStep: 2,
  maxFileSizeBytes: 50 * 1024 * 1024,
  defaultBackgroundColor: '#0f172a',
  sampleWidth: 2400,
  sampleHeight: 2400,
  previewGapPx: 4,
} as const;

export const DEFAULT_OPTIONS: SplitterOptions = {
  gridId: '3x3',
  aspectId: '4:5',
  fitMode: 'cover',
  panX: 0,
  panY: 0,
  zoom: 1,
  backgroundColor: '#0f172a',
  showGridGap: true,
  showUploadOrder: true,
  format: 'image/jpeg',
  qualityPct: 92,
};

const ACCEPTED_MIMES: ReadonlySet<string> = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isAcceptedImageMime(mime: string): boolean {
  return ACCEPTED_MIMES.has(mime.trim().toLowerCase());
}

export function isValidHexColor(hex: string): boolean {
  return HEX_COLOR_RE.test(hex.trim());
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function computeGridSpec(gridId: GridPresetId, aspectId: AspectPresetId): GridSpec {
  const grid = GRID_PRESETS[gridId];
  const aspect = ASPECT_PRESETS[aspectId];
  const canvasWidth = grid.cols * aspect.tileWidth;
  const canvasHeight = grid.rows * aspect.tileHeight;
  const divisor = gcd(canvasWidth, canvasHeight);
  const ratioW = canvasWidth / divisor;
  const ratioH = canvasHeight / divisor;
  return {
    gridId,
    aspectId,
    cols: grid.cols,
    rows: grid.rows,
    totalTiles: grid.totalTiles,
    tileWidth: aspect.tileWidth,
    tileHeight: aspect.tileHeight,
    canvasWidth,
    canvasHeight,
    megapixels: (canvasWidth * canvasHeight) / 1_000_000,
    aspectRatioLabel: `${ratioW}:${ratioH}`,
  };
}

/**
 * Instagram renders the newest post at top-left and the oldest at bottom-right.
 * Upload #1 is therefore the bottom-right tile (row = rows-1, col = cols-1),
 * moving right-to-left and bottom-to-top until Upload #N at top-left.
 */
export function computeUploadOrder(row: number, col: number, rows: number, cols: number): number {
  if (
    !Number.isInteger(row) ||
    !Number.isInteger(col) ||
    !Number.isInteger(rows) ||
    !Number.isInteger(cols) ||
    rows <= 0 ||
    cols <= 0 ||
    row < 0 ||
    row >= rows ||
    col < 0 ||
    col >= cols
  ) {
    throw new RangeError('Grid coordinates out of bounds');
  }
  const total = rows * cols;
  const visualIndex = row * cols + col;
  return total - visualIndex;
}

export function buildTileFilename(
  uploadOrder: number,
  totalTiles: number,
  row: number,
  col: number,
  format: ExportFormat,
): string {
  const padLength = Math.max(2, String(Math.max(1, totalTiles)).length);
  const padded = String(uploadOrder).padStart(padLength, '0');
  const tag = uploadOrder === 1 ? 'post-first' : uploadOrder === totalTiles ? 'post-last' : 'post';
  const ext = FORMAT_EXTENSIONS[format];
  return `${padded}-${tag}-row${row + 1}-col${col + 1}.${ext}`;
}

export function buildZipFilename(
  gridId: GridPresetId,
  aspectId: AspectPresetId,
  format: ExportFormat,
): string {
  const aspectTag = ASPECT_PRESETS[aspectId].fileTag;
  const ext = FORMAT_EXTENSIONS[format];
  return `instagram-grid-${gridId}-${aspectTag}-${ext}.zip`;
}

export function computeGridTiles(
  gridId: GridPresetId,
  aspectId: AspectPresetId,
  format: ExportFormat,
): GridTileSpec[] {
  const spec = computeGridSpec(gridId, aspectId);
  const tiles: GridTileSpec[] = [];
  for (let row = 0; row < spec.rows; row += 1) {
    for (let col = 0; col < spec.cols; col += 1) {
      const visualIndex = row * spec.cols + col;
      const uploadOrder = computeUploadOrder(row, col, spec.rows, spec.cols);
      tiles.push({
        id: `tile-r${row + 1}-c${col + 1}`,
        row,
        col,
        visualIndex,
        uploadOrder,
        x: col * spec.tileWidth,
        y: row * spec.tileHeight,
        width: spec.tileWidth,
        height: spec.tileHeight,
        filename: buildTileFilename(uploadOrder, spec.totalTiles, row, col, format),
        isFirst: uploadOrder === 1,
        isLast: uploadOrder === spec.totalTiles,
      });
    }
  }
  return tiles;
}

export function sortTilesByUploadOrder(tiles: readonly GridTileSpec[]): GridTileSpec[] {
  return [...tiles].sort((a, b) => a.uploadOrder - b.uploadOrder);
}

/**
 * Computes source image placement inside the full mosaic canvas.
 * Unified formula guarantees panX/panY in [-50, 50] sweep cleanly from edge to edge
 * for both overflowing (cover / zoomed contain) and letterboxed (contain) states.
 */
export function computeImagePlacement(
  srcWidth: number,
  srcHeight: number,
  destWidth: number,
  destHeight: number,
  fitMode: FitMode,
  panX: number,
  panY: number,
  zoom: number,
): ImagePlacement {
  if (
    !Number.isFinite(srcWidth) ||
    !Number.isFinite(srcHeight) ||
    !Number.isFinite(destWidth) ||
    !Number.isFinite(destHeight) ||
    srcWidth <= 0 ||
    srcHeight <= 0 ||
    destWidth <= 0 ||
    destHeight <= 0
  ) {
    throw new RangeError('Dimensions must be positive finite numbers');
  }

  const clampedPanX = clamp(panX, BOUNDS.panMin, BOUNDS.panMax);
  const clampedPanY = clamp(panY, BOUNDS.panMin, BOUNDS.panMax);
  const clampedZoom = clamp(zoom, BOUNDS.zoomMin, BOUNDS.zoomMax);

  const scaleX = destWidth / srcWidth;
  const scaleY = destHeight / srcHeight;
  const baseScale = fitMode === 'cover' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
  const scale = baseScale * clampedZoom;

  const drawWidth = srcWidth * scale;
  const drawHeight = srcHeight * scale;

  const rawDrawX = (destWidth - drawWidth) * ((clampedPanX + 50) / 100);
  const rawDrawY = (destHeight - drawHeight) * ((clampedPanY + 50) / 100);
  const drawX = Math.abs(rawDrawX) < 1e-9 ? 0 : rawDrawX;
  const drawY = Math.abs(rawDrawY) < 1e-9 ? 0 : rawDrawY;

  const overflowX = Math.max(0, drawWidth - destWidth);
  const overflowY = Math.max(0, drawHeight - destHeight);

  return {
    drawX,
    drawY,
    drawWidth,
    drawHeight,
    scale,
    overflowX,
    overflowY,
    isCropped: overflowX > 0.5 || overflowY > 0.5,
  };
}

export function validateSplitterOptions(options: SplitterOptions): string[] {
  const errors: string[] = [];
  if (!Number.isFinite(options.panX) || options.panX < BOUNDS.panMin || options.panX > BOUNDS.panMax) {
    errors.push('errorPanRange');
  }
  if (!Number.isFinite(options.panY) || options.panY < BOUNDS.panMin || options.panY > BOUNDS.panMax) {
    errors.push('errorPanRange');
  }
  if (
    !Number.isFinite(options.zoom) ||
    options.zoom < BOUNDS.zoomMin ||
    options.zoom > BOUNDS.zoomMax
  ) {
    errors.push('errorZoomRange');
  }
  if (
    !Number.isFinite(options.qualityPct) ||
    options.qualityPct < BOUNDS.qualityMin ||
    options.qualityPct > BOUNDS.qualityMax
  ) {
    errors.push('errorQualityRange');
  }
  if (!isValidHexColor(options.backgroundColor)) {
    errors.push('errorBackgroundColor');
  }
  return errors;
}

// --- Pure-TS IEEE 802.3 CRC-32 & Method-0 Stored ZIP Bundler ---

const CRC32_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    const byte = data[i];
    crc = CRC32_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint16LE(view: DataView, offset: number, value: number): void {
  view.setUint16(offset, value & 0xffff, true);
}

function writeUint32LE(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value >>> 0, true);
}

function toDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getUTCFullYear()));
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = Math.floor(date.getUTCSeconds() / 2);
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  return { dosTime, dosDate };
}

/**
 * Builds a valid method-0 (STORE, uncompressed) ZIP archive with UTF-8 filename flags.
 * Zero external dependencies — runs identically in browsers and Node 24.
 */
export function buildStoredZip(
  entries: readonly ZipEntry[],
  timestamp: Date = new Date(Date.UTC(2026, 0, 1, 0, 0, 0)),
): Uint8Array {
  const encoder = new TextEncoder();
  const { dosTime, dosDate } = toDosDateTime(timestamp);

  type PreparedEntry = {
    nameBytes: Uint8Array;
    data: Uint8Array;
    crc: number;
    localHeaderOffset: number;
  };

  const prepared: PreparedEntry[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);
    prepared.push({
      nameBytes,
      data,
      crc,
      localHeaderOffset: localOffset,
    });
    localOffset += 30 + nameBytes.length + data.length;
  }

  const centralDirStart = localOffset;
  let centralDirSize = 0;
  for (const item of prepared) {
    centralDirSize += 46 + item.nameBytes.length;
  }

  const totalSize = centralDirStart + centralDirSize + 22;
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);

  // 1. Local file headers + stored payloads
  let cursor = 0;
  for (const item of prepared) {
    writeUint32LE(view, cursor, 0x04034b50); // Local file header signature
    writeUint16LE(view, cursor + 4, 20); // Version needed to extract (2.0)
    writeUint16LE(view, cursor + 6, 0x0800); // General purpose bit flag (UTF-8)
    writeUint16LE(view, cursor + 8, 0); // Compression method: 0 (STORE)
    writeUint16LE(view, cursor + 10, dosTime);
    writeUint16LE(view, cursor + 12, dosDate);
    writeUint32LE(view, cursor + 14, item.crc);
    writeUint32LE(view, cursor + 18, item.data.length); // Compressed size
    writeUint32LE(view, cursor + 22, item.data.length); // Uncompressed size
    writeUint16LE(view, cursor + 26, item.nameBytes.length);
    writeUint16LE(view, cursor + 28, 0); // Extra field length
    out.set(item.nameBytes, cursor + 30);
    out.set(item.data, cursor + 30 + item.nameBytes.length);
    cursor += 30 + item.nameBytes.length + item.data.length;
  }

  // 2. Central directory file headers
  for (const item of prepared) {
    writeUint32LE(view, cursor, 0x02014b50); // Central directory signature
    writeUint16LE(view, cursor + 4, 20); // Version made by
    writeUint16LE(view, cursor + 6, 20); // Version needed to extract
    writeUint16LE(view, cursor + 8, 0x0800); // UTF-8 flag
    writeUint16LE(view, cursor + 10, 0); // Compression method: STORE
    writeUint16LE(view, cursor + 12, dosTime);
    writeUint16LE(view, cursor + 14, dosDate);
    writeUint32LE(view, cursor + 16, item.crc);
    writeUint32LE(view, cursor + 20, item.data.length);
    writeUint32LE(view, cursor + 24, item.data.length);
    writeUint16LE(view, cursor + 28, item.nameBytes.length);
    writeUint16LE(view, cursor + 30, 0); // Extra field length
    writeUint16LE(view, cursor + 32, 0); // File comment length
    writeUint16LE(view, cursor + 34, 0); // Disk number start
    writeUint16LE(view, cursor + 36, 0); // Internal file attributes
    writeUint32LE(view, cursor + 38, 0); // External file attributes
    writeUint32LE(view, cursor + 42, item.localHeaderOffset);
    out.set(item.nameBytes, cursor + 46);
    cursor += 46 + item.nameBytes.length;
  }

  // 3. End of central directory record (EOCD)
  writeUint32LE(view, cursor, 0x06054b50); // EOCD signature
  writeUint16LE(view, cursor + 4, 0); // Number of this disk
  writeUint16LE(view, cursor + 6, 0); // Disk with start of central directory
  writeUint16LE(view, cursor + 8, prepared.length); // Entries on this disk
  writeUint16LE(view, cursor + 10, prepared.length); // Total entries
  writeUint32LE(view, cursor + 12, centralDirSize);
  writeUint32LE(view, cursor + 16, centralDirStart);
  writeUint16LE(view, cursor + 20, 0); // Comment length

  return out;
}
