export type DpiPreset = 72 | 150 | 200 | 300 | 400;
export type RotationDegrees = 0 | 90 | 180 | 270;
export type MattePresetId = 'white' | 'cream' | 'slate' | 'custom';

export type DpiPresetSpec = {
  readonly dpi: DpiPreset;
  readonly id: 'web' | 'screen' | 'standard' | 'print' | 'archive';
  readonly complexityFactor: number;
};

export type MattePresetSpec = {
  readonly id: Exclude<MattePresetId, 'custom'>;
  readonly hex: string;
};

export type RenderDimensions = {
  widthPx: number;
  heightPx: number;
  rawWidthPx: number;
  rawHeightPx: number;
  scale: number;
  effectiveDpi: number;
  capped: boolean;
  megapixels: number;
  rotated: boolean;
};

export type DimensionOptions = {
  rotation?: RotationDegrees;
  maxEdgePx?: number;
  maxPixels?: number;
};

export type ParsedPageRange = {
  pages: number[];
  error: '' | 'invalid' | 'outOfRange' | 'empty';
};

export type FilenameVars = {
  name: string;
  page: number;
  totalPages: number;
  dpi: number;
  quality: number;
  width?: number;
  height?: number;
};

export type PageRenderMetric = {
  pageNumber: number;
  widthPx: number;
  heightPx: number;
  bytes: number;
  capped: boolean;
};

export type BatchMetrics = {
  totalPages: number;
  totalBytes: number;
  totalMegapixels: number;
  avgBytesPerPage: number;
  cappedCount: number;
  maxWidthPx: number;
  maxHeightPx: number;
};

export type ZipEntry = {
  name: string;
  data: Uint8Array;
};

export const MAX_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_PAGES_PROCESS = 100;
export const MAX_EDGE_PX = 4096;
export const MAX_PIXELS = 16_000_000;

export const MIN_JPEG_QUALITY = 40;
export const MAX_JPEG_QUALITY = 100;
export const DEFAULT_JPEG_QUALITY = 90;
export const DEFAULT_DPI: DpiPreset = 300;
export const DEFAULT_ROTATION: RotationDegrees = 0;
export const DEFAULT_MATTE_HEX = '#ffffff';
export const DEFAULT_FILENAME_TEMPLATE = '{name}-p{page}-{dpi}dpi.jpg';
export const DEFAULT_SAMPLE_FILENAME = 'lumi-sample-4page-report.pdf';

/** US Letter dimensions in PDF points (8.5 × 11 in at 72 pt/in). */
export const DEFAULT_PAGE_WIDTH_PT = 612;
export const DEFAULT_PAGE_HEIGHT_PT = 792;

export const DPI_PRESETS: readonly DpiPresetSpec[] = [
  { dpi: 72, id: 'web', complexityFactor: 1.0 },
  { dpi: 150, id: 'screen', complexityFactor: 0.9 },
  { dpi: 200, id: 'standard', complexityFactor: 0.85 },
  { dpi: 300, id: 'print', complexityFactor: 0.78 },
  { dpi: 400, id: 'archive', complexityFactor: 0.72 },
] as const;

export const ROTATION_OPTIONS: readonly RotationDegrees[] = [0, 90, 180, 270] as const;

export const MATTE_PRESETS: readonly MattePresetSpec[] = [
  { id: 'white', hex: '#ffffff' },
  { id: 'cream', hex: '#f8f4e8' },
  { id: 'slate', hex: '#0f172a' },
] as const;

export const FILENAME_TOKENS: readonly string[] = [
  '{name}',
  '{page}',
  '{dpi}',
  '{quality}',
  '{width}x{height}',
] as const;

export function clampQuality(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_JPEG_QUALITY;
  return Math.min(MAX_JPEG_QUALITY, Math.max(MIN_JPEG_QUALITY, Math.round(value)));
}

export function normalizeHexColor(raw: string, fallback = DEFAULT_MATTE_HEX): string {
  const trimmed = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;
  const shortMatch = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(trimmed);
  if (shortMatch) {
    return `#${shortMatch[1]}${shortMatch[1]}${shortMatch[2]}${shortMatch[2]}${shortMatch[3]}${shortMatch[3]}`;
  }
  return fallback;
}

export function isLightHexColor(hex: string): boolean {
  const norm = normalizeHexColor(hex);
  const r = parseInt(norm.slice(1, 3), 16);
  const g = parseInt(norm.slice(3, 5), 16);
  const b = parseInt(norm.slice(5, 7), 16);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance >= 145;
}

export function matchMattePreset(hex: string): MattePresetId {
  const norm = normalizeHexColor(hex);
  for (const preset of MATTE_PRESETS) {
    if (preset.hex === norm) return preset.id;
  }
  return 'custom';
}

export function getEffectivePageSizePt(
  widthPt: number,
  heightPt: number,
  rotation: RotationDegrees = 0,
): { widthPt: number; heightPt: number; rotated: boolean } {
  const safeW = Number.isFinite(widthPt) && widthPt > 0 ? widthPt : DEFAULT_PAGE_WIDTH_PT;
  const safeH = Number.isFinite(heightPt) && heightPt > 0 ? heightPt : DEFAULT_PAGE_HEIGHT_PT;
  const rotated = rotation === 90 || rotation === 270;
  return rotated
    ? { widthPt: safeH, heightPt: safeW, rotated: true }
    : { widthPt: safeW, heightPt: safeH, rotated: false };
}

/**
 * Computes safe raster pixel dimensions from PDF point size and target DPI,
 * clamping ultra-large architectural/poster pages to keep browser canvas memory safe.
 */
export function computeRenderDimensions(
  widthPt: number,
  heightPt: number,
  dpi: number,
  options: DimensionOptions = {},
): RenderDimensions {
  const safeDpi = Number.isFinite(dpi) && dpi > 0 ? dpi : DEFAULT_DPI;
  const maxEdgePx =
    options.maxEdgePx && Number.isFinite(options.maxEdgePx) && options.maxEdgePx >= 1
      ? Math.floor(options.maxEdgePx)
      : MAX_EDGE_PX;
  const maxPixels =
    options.maxPixels && Number.isFinite(options.maxPixels) && options.maxPixels >= 1
      ? Math.floor(options.maxPixels)
      : MAX_PIXELS;

  const { widthPt: effW, heightPt: effH, rotated } = getEffectivePageSizePt(
    widthPt,
    heightPt,
    options.rotation ?? 0,
  );

  const rawScale = safeDpi / 72;
  const rawWidthPx = Math.max(1, Math.round(effW * rawScale));
  const rawHeightPx = Math.max(1, Math.round(effH * rawScale));

  const maxRawEdge = Math.max(rawWidthPx, rawHeightPx);
  const rawPixels = rawWidthPx * rawHeightPx;

  const edgeFactor = maxRawEdge > maxEdgePx ? maxEdgePx / maxRawEdge : 1;
  const areaFactor = rawPixels > maxPixels ? Math.sqrt(maxPixels / rawPixels) : 1;
  const capFactor = Math.min(1, edgeFactor, areaFactor);

  if (capFactor < 1) {
    const scale = rawScale * capFactor;
    const widthPx = Math.min(maxEdgePx, Math.max(1, Math.floor(effW * scale + 1e-6)));
    const heightPx = Math.min(maxEdgePx, Math.max(1, Math.floor(effH * scale + 1e-6)));
    const clampedH =
      widthPx * heightPx > maxPixels ? Math.max(1, Math.floor(maxPixels / widthPx)) : heightPx;
    const finalScale = Math.min(widthPx / effW, clampedH / effH);
    const effectiveDpi = Math.round(finalScale * 72 * 10 + 1e-9) / 10;
    const megapixels = Math.round(((widthPx * clampedH) / 1_000_000) * 100 + 1e-9) / 100;
    return {
      widthPx,
      heightPx: clampedH,
      rawWidthPx,
      rawHeightPx,
      scale: finalScale,
      effectiveDpi,
      capped: true,
      megapixels,
      rotated,
    };
  }

  const megapixels = Math.round(((rawWidthPx * rawHeightPx) / 1_000_000) * 100 + 1e-9) / 100;
  return {
    widthPx: rawWidthPx,
    heightPx: rawHeightPx,
    rawWidthPx,
    rawHeightPx,
    scale: rawScale,
    effectiveDpi: Math.round(safeDpi * 10) / 10,
    capped: false,
    megapixels,
    rotated,
  };
}

/**
 * Estimates encoded JPEG byte size for a typical document page (text, tables, vector graphics)
 * given rendered pixel dimensions and JPEG quality percent (40–100).
 */
export function estimateJpgBytes(
  widthPx: number,
  heightPx: number,
  qualityPercent: number,
  complexity = 0.78,
): number {
  const safeW = Number.isFinite(widthPx) && widthPx > 0 ? Math.floor(widthPx) : 0;
  const safeH = Number.isFinite(heightPx) && heightPx > 0 ? Math.floor(heightPx) : 0;
  if (safeW === 0 || safeH === 0) return 0;

  const q = clampQuality(qualityPercent);
  const safeComplexity = Number.isFinite(complexity) ? Math.min(2, Math.max(0.2, complexity)) : 0.78;
  const normalizedQ = (q - 35) / 65;
  const bitsPerPixel = (0.08 + 1.45 * Math.pow(normalizedQ, 2.15)) * safeComplexity;
  const estimated = Math.round((safeW * safeH * bitsPerPixel) / 8);
  return Math.max(128, estimated);
}

/**
 * Parses a human-friendly page range string such as "1-3, 5" into sorted, unique 1-based page numbers.
 * Empty input selects all pages from 1 through totalPages.
 */
export function parsePageRange(input: string, totalPages: number): ParsedPageRange {
  if (!Number.isInteger(totalPages) || totalPages <= 0) {
    return { pages: [], error: 'empty' };
  }
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      pages: Array.from({ length: totalPages }, (_, i) => i + 1),
      error: '',
    };
  }

  const parts = trimmed.split(',');
  const result = new Set<number>();

  for (const rawPart of parts) {
    const token = rawPart.trim();
    if (!token) {
      return { pages: [], error: 'invalid' };
    }
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end < 1 || start > end) {
        return { pages: [], error: start > end ? 'invalid' : 'outOfRange' };
      }
      if (end > totalPages) {
        return { pages: [], error: 'outOfRange' };
      }
      for (let p = start; p <= end; p += 1) {
        result.add(p);
      }
      continue;
    }

    if (/^\d+$/.test(token)) {
      const page = Number(token);
      if (page < 1 || page > totalPages) {
        return { pages: [], error: 'outOfRange' };
      }
      result.add(page);
      continue;
    }

    return { pages: [], error: 'invalid' };
  }

  const sorted = [...result].sort((a, b) => a - b);
  return sorted.length > 0 ? { pages: sorted, error: '' } : { pages: [], error: 'empty' };
}

function stripUnsafePathChars(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code < 32 || code === 127) continue;
    const ch = raw[i];
    if ('<>:"/\\|?*'.includes(ch)) {
      out += '-';
    } else {
      out += ch;
    }
  }
  return out;
}

export function sanitizeBaseName(rawFilename: string): string {
  const withoutDirs = (rawFilename.trim().split(/[\\/]/).pop() ?? '').trim();
  const collapsed = withoutDirs.replace(/\.\.+/g, '.');
  const withoutExt = collapsed.replace(/\.pdf$/i, '');
  const cleaned = stripUnsafePathChars(withoutExt)
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.\-_]+|[.\-_]+$/g, '')
    .slice(0, 64);
  return cleaned || 'document';
}

export function formatJpgFilename(template: string, vars: FilenameVars): string {
  const baseName = sanitizeBaseName(vars.name);
  const padWidth = Math.max(2, String(Math.max(1, vars.totalPages)).length);
  const paddedPage = String(Math.max(1, Math.floor(vars.page))).padStart(padWidth, '0');
  const totalStr = String(Math.max(1, Math.floor(vars.totalPages)));
  const dpiStr = String(Math.round(vars.dpi));
  const qualityStr = String(clampQuality(vars.quality));
  const widthStr = vars.width ? String(Math.round(vars.width)) : '';
  const heightStr = vars.height ? String(Math.round(vars.height)) : '';

  const rawTemplate = template.trim() || DEFAULT_FILENAME_TEMPLATE;
  const replacements: Record<string, string> = {
    name: baseName,
    page: paddedPage,
    total: totalStr,
    dpi: dpiStr,
    quality: qualityStr,
    width: widthStr,
    height: heightStr,
  };

  const expanded = rawTemplate.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(replacements, key) ? replacements[key] : match,
  );

  let safe = stripUnsafePathChars(expanded)
    .replace(/\.\.+/g, '.')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.\-_]+|[.\-_]+$/g, '');

  if (!safe) {
    safe = `${baseName}-p${paddedPage}-${dpiStr}dpi`;
  }

  // Normalize extension to .jpg or preserve explicit .jpeg
  if (/\.(jpe?g)$/i.test(safe)) {
    const extMatch = /\.(jpe?g)$/i.exec(safe);
    const stem = safe.slice(0, -extMatch![0].length).replace(/[.\-_]+$/g, '') || baseName;
    const ext = extMatch![1].toLowerCase() === 'jpeg' ? '.jpeg' : '.jpg';
    return `${stem.slice(0, 120)}${ext}`;
  }

  const withoutOtherExt = safe.replace(/\.(png|webp|pdf|gif|bmp)$/i, '');
  const cleanStem = withoutOtherExt.replace(/[.\-_]+$/g, '') || `${baseName}-p${paddedPage}`;
  return `${cleanStem.slice(0, 120)}.jpg`;
}

export function dedupeFilenames(names: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const lower = name.toLowerCase();
    const count = seen.get(lower) ?? 0;
    if (count === 0) {
      seen.set(lower, 1);
      return name;
    }
    const extMatch = /\.(jpe?g)$/i.exec(name);
    const ext = extMatch ? extMatch[0] : '';
    const stem = extMatch ? name.slice(0, -ext.length) : name;
    let nextIdx = count + 1;
    let candidate = `${stem}-${nextIdx}${ext}`;
    while (seen.has(candidate.toLowerCase())) {
      nextIdx += 1;
      candidate = `${stem}-${nextIdx}${ext}`;
    }
    seen.set(lower, nextIdx);
    seen.set(candidate.toLowerCase(), 1);
    return candidate;
  });
}

export function formatZipFilename(rawFilename: string, dpi: number): string {
  const baseName = sanitizeBaseName(rawFilename);
  return `${baseName}-${Math.round(dpi)}dpi-jpg.zip`;
}

export function aggregateBatchMetrics(items: readonly PageRenderMetric[]): BatchMetrics {
  if (items.length === 0) {
    return {
      totalPages: 0,
      totalBytes: 0,
      totalMegapixels: 0,
      avgBytesPerPage: 0,
      cappedCount: 0,
      maxWidthPx: 0,
      maxHeightPx: 0,
    };
  }

  const byteList: number[] = items.map((item) => Math.max(0, item.bytes));
  const pxList: number[] = items.map((item) => Math.max(0, item.widthPx) * Math.max(0, item.heightPx));
  const widths: number[] = items.map((item) => Math.max(0, item.widthPx));
  const heights: number[] = items.map((item) => Math.max(0, item.heightPx));

  const totalBytes = byteList.reduce((acc, v) => acc + v, 0);
  const totalPixels = pxList.reduce((acc, v) => acc + v, 0);
  const cappedCount = items.filter((item) => item.capped).length;

  return {
    totalPages: items.length,
    totalBytes,
    totalMegapixels: Math.round((totalPixels / 1_000_000) * 100) / 100,
    avgBytesPerPage: Math.round(totalBytes / items.length),
    cappedCount,
    maxWidthPx: Math.max(...widths),
    maxHeightPx: Math.max(...heights),
  };
}

// Precomputed IEEE 802.3 CRC-32 lookup table.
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

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.min(2107, Math.max(1980, date.getFullYear()));
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime, dosDate };
}

/**
 * Pure-TS zero-dependency ZIP archive builder using method 0 (STORE).
 * Ideal for JPEG batches since JPEG payloads are already entropy-compressed.
 */
export function buildStoredZip(
  entries: readonly ZipEntry[],
  modifiedDate: Date = new Date(),
): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const { dosTime, dosDate } = toDosDateTime(modifiedDate);
  const safeNames = dedupeFilenames(
    entries.map((entry) => entry.name.replace(/^[/\\]+/, '').replace(/\.\.[/\\]/g, '') || 'page.jpg'),
  );

  type PreparedEntry = {
    nameBytes: Uint8Array;
    data: Uint8Array;
    crc: number;
    offset: number;
  };

  const prepared: PreparedEntry[] = [];
  let localOffset = 0;
  let centralSize = 0;

  for (let i = 0; i < entries.length; i += 1) {
    const nameBytes = encoder.encode(safeNames[i]);
    const data = entries[i].data;
    const crc = crc32(data);
    prepared.push({ nameBytes, data, crc, offset: localOffset });
    localOffset += 30 + nameBytes.length + data.length;
    centralSize += 46 + nameBytes.length;
  }

  const totalSize = localOffset + centralSize + 22;
  const buffer = new ArrayBuffer(totalSize);
  const out = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Write Local File Headers + raw stored payloads
  let pos = 0;
  for (const item of prepared) {
    view.setUint32(pos, 0x04034b50, true); // Local file header signature
    view.setUint16(pos + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(pos + 6, 0x0800, true); // General purpose bit flag (UTF-8)
    view.setUint16(pos + 8, 0, true); // Compression method (0 = STORE)
    view.setUint16(pos + 10, dosTime, true);
    view.setUint16(pos + 12, dosDate, true);
    view.setUint32(pos + 14, item.crc, true);
    view.setUint32(pos + 18, item.data.length, true); // Compressed size
    view.setUint32(pos + 22, item.data.length, true); // Uncompressed size
    view.setUint16(pos + 26, item.nameBytes.length, true);
    view.setUint16(pos + 28, 0, true); // Extra field length
    pos += 30;
    out.set(item.nameBytes, pos);
    pos += item.nameBytes.length;
    out.set(item.data, pos);
    pos += item.data.length;
  }

  // Write Central Directory Headers
  const centralOffset = pos;
  for (const item of prepared) {
    view.setUint32(pos, 0x02014b50, true); // Central directory header signature
    view.setUint16(pos + 4, 20, true); // Version made by
    view.setUint16(pos + 6, 20, true); // Version needed
    view.setUint16(pos + 8, 0x0800, true); // UTF-8 flag
    view.setUint16(pos + 10, 0, true); // Compression method (0 = STORE)
    view.setUint16(pos + 12, dosTime, true);
    view.setUint16(pos + 14, dosDate, true);
    view.setUint32(pos + 16, item.crc, true);
    view.setUint32(pos + 20, item.data.length, true);
    view.setUint32(pos + 24, item.data.length, true);
    view.setUint16(pos + 28, item.nameBytes.length, true);
    view.setUint16(pos + 30, 0, true); // Extra field length
    view.setUint16(pos + 32, 0, true); // Comment length
    view.setUint16(pos + 34, 0, true); // Disk number start
    view.setUint16(pos + 36, 0, true); // Internal file attributes
    view.setUint32(pos + 38, 0, true); // External file attributes
    view.setUint32(pos + 42, item.offset, true); // Relative offset of local header
    pos += 46;
    out.set(item.nameBytes, pos);
    pos += item.nameBytes.length;
  }

  // Write End of Central Directory Record (EOCD)
  view.setUint32(pos, 0x06054b50, true);
  view.setUint16(pos + 4, 0, true); // Number of this disk
  view.setUint16(pos + 6, 0, true); // Disk where central directory starts
  view.setUint16(pos + 8, prepared.length, true); // Total entries on this disk
  view.setUint16(pos + 10, prepared.length, true); // Total entries
  view.setUint32(pos + 12, centralSize, true); // Size of central directory
  view.setUint32(pos + 16, centralOffset, true); // Offset of central directory
  view.setUint16(pos + 20, 0, true); // ZIP file comment length

  return out;
}
