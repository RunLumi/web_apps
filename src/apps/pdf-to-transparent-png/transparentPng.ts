export const MAX_PDF_BYTES = 80 * 1024 * 1024;
export const MAX_RENDER_SIDE_PX = 4200;

export const DPI_OPTIONS = [100, 150, 200, 300, 400] as const;
export type DpiOption = (typeof DPI_OPTIONS)[number];
export const DEFAULT_DPI: DpiOption = 200;

export const MIN_TOLERANCE = 0;
export const MAX_TOLERANCE = 120;
export const DEFAULT_TOLERANCE = 28;

export const MIN_FEATHER = 0;
export const MAX_FEATHER = 60;
export const DEFAULT_FEATHER = 18;

export const MIN_TRIM_PADDING = 0;
export const MAX_TRIM_PADDING = 120;
export const DEFAULT_TRIM_PADDING = 16;

export const DEFAULT_ALPHA_THRESHOLD = 8;
export const DEFAULT_KEY_COLOR = '#ffffff';
export const DEFAULT_RECOLOR = '#0f172a';

export const EXTRACT_MODES = ['native', 'knockout'] as const;
export type ExtractMode = (typeof EXTRACT_MODES)[number];

export const BACKDROP_PRESETS = [
  'checker-light',
  'checker-dark',
  'solid-black',
  'solid-white',
  'vivid-teal',
] as const;
export type BackdropPreset = (typeof BACKDROP_PRESETS)[number];

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface PixelBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExtractOptions {
  mode: ExtractMode;
  keyColor: string;
  tolerance: number;
  feather: number;
  decontaminate: boolean;
  recolorEnabled: boolean;
  recolorColor: string;
  autoTrim: boolean;
  trimPaddingPx: number;
  alphaThreshold?: number;
}

export const DEFAULT_EXTRACT_OPTIONS: ExtractOptions = {
  mode: 'native',
  keyColor: DEFAULT_KEY_COLOR,
  tolerance: DEFAULT_TOLERANCE,
  feather: DEFAULT_FEATHER,
  decontaminate: true,
  recolorEnabled: false,
  recolorColor: DEFAULT_RECOLOR,
  autoTrim: true,
  trimPaddingPx: DEFAULT_TRIM_PADDING,
  alphaThreshold: DEFAULT_ALPHA_THRESHOLD,
};

export const RECOLOR_SWATCHES: readonly string[] = [
  '#0f172a',
  '#ffffff',
  '#1d4ed8',
  '#b91c1c',
  '#0f766e',
];

export interface ExtractStats {
  pixelCount: number;
  transparentPixelCount: number;
  semiTransparentPixelCount: number;
  opaquePixelCount: number;
  transparentShare: number;
  semiTransparentShare: number;
  opaqueShare: number;
  isEmpty: boolean;
}

export interface ExtractPixelsResult {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  stats: ExtractStats;
}

export interface ProcessedPageResult {
  pixels: Uint8ClampedArray;
  sourceWidth: number;
  sourceHeight: number;
  outputWidth: number;
  outputHeight: number;
  rawBounds: PixelBounds | null;
  trimmedBounds: PixelBounds;
  wasTrimmed: boolean;
  areaReductionShare: number;
  stats: ExtractStats;
}

export type PageRangeError = 'empty' | 'syntax' | 'out-of-range';

export interface ParsePageRangeResult {
  pages: number[];
  error: PageRangeError | null;
}

export interface EffectiveResolution {
  widthPx: number;
  heightPx: number;
  scale: number;
  effectiveDpi: number;
  capped: boolean;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
  mtime?: Date;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function normalizeHexColor(input: string, fallback = DEFAULT_KEY_COLOR): string {
  const cleaned = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('')
      .toLowerCase();
    return `#${expanded}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  return fallback;
}

export function hexToRgb(hex: string): RgbColor {
  const normalized = normalizeHexColor(hex, DEFAULT_KEY_COLOR);
  const value = Number.parseInt(normalized.slice(1), 16);
  return {
    r: (value >> 16) & 0xff,
    g: (value >> 8) & 0xff,
    b: value & 0xff,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (v: number): string =>
    Math.round(clamp(v, 0, 255))
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

export function colorDistanceRgb(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function assertValidRgbaBuffer(source: Uint8ClampedArray, width: number, height: number): void {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError('Image dimensions must be positive integers.');
  }
  const expected = width * height * 4;
  if (source.length !== expected) {
    throw new RangeError(
      `RGBA buffer length mismatch: expected ${expected} bytes for ${width}x${height}, received ${source.length}.`,
    );
  }
}

/**
 * Smoothstep interpolation on [0, 1] for cleaner anti-aliased edge feathering.
 */
function smoothstep01(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Non-mutating RGBA alpha extraction engine supporting both natively transparent PDF renders
 * and solid-background / scanned-paper chroma knock-out with edge color decontamination.
 */
export function extractTransparentPixels(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  options: ExtractOptions,
): ExtractPixelsResult {
  assertValidRgbaBuffer(source, width, height);

  const out = new Uint8ClampedArray(source.length);
  const pixelCount = width * height;
  const keyRgb = hexToRgb(normalizeHexColor(options.keyColor, DEFAULT_KEY_COLOR));
  const recolorRgb = hexToRgb(normalizeHexColor(options.recolorColor, DEFAULT_RECOLOR));
  const tolerance = clamp(options.tolerance, MIN_TOLERANCE, MAX_TOLERANCE);
  const feather = clamp(options.feather, MIN_FEATHER, MAX_FEATHER);
  const alphaThreshold = clamp(
    options.alphaThreshold ?? DEFAULT_ALPHA_THRESHOLD,
    1,
    255,
  );

  let transparentPixelCount = 0;
  let semiTransparentPixelCount = 0;
  let opaquePixelCount = 0;

  for (let i = 0; i < source.length; i += 4) {
    const srcR = source[i];
    const srcG = source[i + 1];
    const srcB = source[i + 2];
    const srcA = source[i + 3];

    let outR = srcR;
    let outG = srcG;
    let outB = srcB;
    let outA = srcA;

    if (options.mode === 'knockout' && srcA > 0) {
      const dist = colorDistanceRgb(srcR, srcG, srcB, keyRgb.r, keyRgb.g, keyRgb.b);
      let alphaFactor = 1;

      if (dist <= tolerance) {
        alphaFactor = 0;
      } else if (feather > 0 && dist < tolerance + feather) {
        alphaFactor = smoothstep01((dist - tolerance) / feather);
      }

      if (alphaFactor <= 0) {
        outR = 0;
        outG = 0;
        outB = 0;
        outA = 0;
      } else {
        if (options.decontaminate && alphaFactor < 1) {
          // Un-premultiply foreground color from the removed solid paper background:
          // C_obs = a * C_fg + (1 - a) * C_bg  =>  C_fg = (C_obs - (1 - a) * C_bg) / a
          const safeAlpha = Math.max(alphaFactor, 0.08);
          const inv = 1 - alphaFactor;
          outR = Math.round(clamp((srcR - inv * keyRgb.r) / safeAlpha, 0, 255));
          outG = Math.round(clamp((srcG - inv * keyRgb.g) / safeAlpha, 0, 255));
          outB = Math.round(clamp((srcB - inv * keyRgb.b) / safeAlpha, 0, 255));
        }
        outA = Math.round(clamp((srcA / 255) * alphaFactor * 255, 0, 255));
      }
    } else if (srcA === 0) {
      outR = 0;
      outG = 0;
      outB = 0;
      outA = 0;
    }

    if (options.recolorEnabled && outA > 0) {
      outR = recolorRgb.r;
      outG = recolorRgb.g;
      outB = recolorRgb.b;
    }

    out[i] = outR;
    out[i + 1] = outG;
    out[i + 2] = outB;
    out[i + 3] = outA;

    if (outA < alphaThreshold) {
      transparentPixelCount += 1;
    } else if (outA < 250) {
      semiTransparentPixelCount += 1;
    } else {
      opaquePixelCount += 1;
    }
  }

  return {
    pixels: out,
    width,
    height,
    stats: {
      pixelCount,
      transparentPixelCount,
      semiTransparentPixelCount,
      opaquePixelCount,
      transparentShare: transparentPixelCount / pixelCount,
      semiTransparentShare: semiTransparentPixelCount / pixelCount,
      opaqueShare: opaquePixelCount / pixelCount,
      isEmpty: transparentPixelCount === pixelCount,
    },
  };
}

/**
 * Returns the tightest bounding box covering all pixels with alpha >= alphaThreshold,
 * or null if every pixel in the buffer is transparent.
 */
export function findOpaqueBounds(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = DEFAULT_ALPHA_THRESHOLD,
): PixelBounds | null {
  assertValidRgbaBuffer(pixels, width, height);
  const threshold = clamp(alphaThreshold, 1, 255);

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x++) {
      const a = pixels[rowOffset + x * 4 + 3];
      if (a >= threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null;
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

export function expandBoundsWithPadding(
  bounds: PixelBounds,
  paddingPx: number,
  maxWidth: number,
  maxHeight: number,
): PixelBounds {
  const pad = Math.max(0, Math.round(clamp(paddingPx, MIN_TRIM_PADDING, MAX_TRIM_PADDING)));
  const x = Math.max(0, bounds.x - pad);
  const y = Math.max(0, bounds.y - pad);
  const right = Math.min(maxWidth, bounds.x + bounds.width + pad);
  const bottom = Math.min(maxHeight, bounds.y + bounds.height + pad);
  return {
    x,
    y,
    width: Math.max(1, right - x),
    height: Math.max(1, bottom - y),
  };
}

export function cropRgbaBuffer(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  bounds: PixelBounds,
): Uint8ClampedArray {
  assertValidRgbaBuffer(pixels, width, height);
  const x = Math.max(0, Math.min(width - 1, Math.floor(bounds.x)));
  const y = Math.max(0, Math.min(height - 1, Math.floor(bounds.y)));
  const cropW = Math.max(1, Math.min(width - x, Math.floor(bounds.width)));
  const cropH = Math.max(1, Math.min(height - y, Math.floor(bounds.height)));

  const out = new Uint8ClampedArray(cropW * cropH * 4);
  const rowByteLength = cropW * 4;

  for (let row = 0; row < cropH; row++) {
    const srcStart = ((y + row) * width + x) * 4;
    const dstStart = row * rowByteLength;
    out.set(pixels.subarray(srcStart, srcStart + rowByteLength), dstStart);
  }

  return out;
}

/**
 * Full transparent-extraction + optional auto-trim pipeline returning metrics and final pixels.
 */
export function processPagePixels(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  options: ExtractOptions,
): ProcessedPageResult {
  const extracted = extractTransparentPixels(source, width, height, options);
  const threshold = clamp(options.alphaThreshold ?? DEFAULT_ALPHA_THRESHOLD, 1, 255);
  const rawBounds = findOpaqueBounds(extracted.pixels, width, height, threshold);

  if (options.autoTrim && rawBounds) {
    const trimmedBounds = expandBoundsWithPadding(
      rawBounds,
      options.trimPaddingPx,
      width,
      height,
    );
    const fullFrame =
      trimmedBounds.x === 0 &&
      trimmedBounds.y === 0 &&
      trimmedBounds.width === width &&
      trimmedBounds.height === height;
    const outputPixels = fullFrame
      ? extracted.pixels
      : cropRgbaBuffer(extracted.pixels, width, height, trimmedBounds);
    const originalArea = width * height;
    const trimmedArea = trimmedBounds.width * trimmedBounds.height;
    return {
      pixels: outputPixels,
      sourceWidth: width,
      sourceHeight: height,
      outputWidth: trimmedBounds.width,
      outputHeight: trimmedBounds.height,
      rawBounds,
      trimmedBounds,
      wasTrimmed: !fullFrame,
      areaReductionShare: fullFrame ? 0 : Math.max(0, 1 - trimmedArea / originalArea),
      stats: extracted.stats,
    };
  }

  return {
    pixels: extracted.pixels,
    sourceWidth: width,
    sourceHeight: height,
    outputWidth: width,
    outputHeight: height,
    rawBounds,
    trimmedBounds: { x: 0, y: 0, width, height },
    wasTrimmed: false,
    areaReductionShare: 0,
    stats: extracted.stats,
  };
}

export function computeRenderScale(
  dpi: DpiOption,
  widthPt: number,
  heightPt: number,
  maxSidePx = MAX_RENDER_SIDE_PX,
): number {
  const safeW = Math.max(1, widthPt);
  const safeH = Math.max(1, heightPt);
  const desiredScale = dpi / 72;
  const maxScale = maxSidePx / Math.max(safeW, safeH);
  return Math.max(0.1, Math.min(desiredScale, maxScale));
}

export function estimateEffectiveResolution(
  dpi: DpiOption,
  widthPt: number,
  heightPt: number,
  maxSidePx = MAX_RENDER_SIDE_PX,
): EffectiveResolution {
  const safeW = Math.max(1, widthPt);
  const safeH = Math.max(1, heightPt);
  const desiredScale = dpi / 72;
  const scale = computeRenderScale(dpi, safeW, safeH, maxSidePx);
  return {
    widthPx: Math.max(1, Math.round(safeW * scale)),
    heightPx: Math.max(1, Math.round(safeH * scale)),
    scale,
    effectiveDpi: Math.round(scale * 72),
    capped: scale < desiredScale - 1e-6,
  };
}

export function parsePageRange(input: string, totalPages: number): ParsePageRangeResult {
  const safeTotal = Math.max(0, Math.floor(totalPages));
  if (safeTotal < 1) {
    return { pages: [], error: 'out-of-range' };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return {
      pages: Array.from({ length: safeTotal }, (_, i) => i + 1),
      error: null,
    };
  }

  const selected = new Set<number>();
  const parts = trimmed.split(',');

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) return { pages: [], error: 'syntax' };

    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    if (rangeMatch) {
      const start = Number.parseInt(rangeMatch[1], 10);
      const end = Number.parseInt(rangeMatch[2], 10);
      if (start < 1 || end < 1 || start > safeTotal || end > safeTotal || start > end) {
        return { pages: [], error: 'out-of-range' };
      }
      for (let p = start; p <= end; p++) {
        selected.add(p);
      }
      continue;
    }

    if (/^\d+$/.test(part)) {
      const page = Number.parseInt(part, 10);
      if (page < 1 || page > safeTotal) {
        return { pages: [], error: 'out-of-range' };
      }
      selected.add(page);
      continue;
    }

    return { pages: [], error: 'syntax' };
  }

  if (selected.size === 0) {
    return { pages: [], error: 'empty' };
  }

  return {
    pages: Array.from(selected).sort((a, b) => a - b),
    error: null,
  };
}

export function sanitizeBaseName(filename: string): string {
  const withoutExt = filename.replace(/\.pdf$/i, '').trim();
  const cleaned = withoutExt
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'document';
}

export function sanitizePngFilename(
  sourceFilename: string,
  pageNumber: number,
  totalPages: number,
  trimmed: boolean,
): string {
  const base = sanitizeBaseName(sourceFilename);
  const padWidth = Math.max(2, String(Math.max(1, totalPages)).length);
  const pageTag = String(Math.max(1, Math.floor(pageNumber))).padStart(padWidth, '0');
  const suffix = trimmed ? 'transparent-trimmed' : 'transparent';
  return `${base}-p${pageTag}-${suffix}.png`;
}

export function sanitizeZipFilename(sourceFilename: string): string {
  return `${sanitizeBaseName(sourceFilename)}-transparent-pngs.zip`;
}

const CRC32_TABLE = (() => {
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

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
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
  return {
    dosTime: ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f),
    dosDate: (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f),
  };
}

/**
 * Builds an uncompressed (STORE) ZIP archive in pure TypeScript with UTF-8 filenames and CRC-32.
 * PNG files are already deflate-compressed, so STORE avoids wasted CPU and produces minimal archives.
 */
export function buildStoredZip(entries: readonly ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = new Uint8Array(entry.data);
    const checksum = crc32(data);
    const { dosTime, dosDate } = encodeDosDateTime(entry.mtime ?? new Date(Date.UTC(2026, 0, 1)));

    // Local file header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const ldv = new DataView(localHeader.buffer);
    ldv.setUint32(0, 0x04034b50, true);
    ldv.setUint16(4, 20, true); // version needed
    ldv.setUint16(6, 0x0800, true); // UTF-8 flag
    ldv.setUint16(8, 0, true); // STORE compression
    ldv.setUint16(10, dosTime, true);
    ldv.setUint16(12, dosDate, true);
    ldv.setUint32(14, checksum, true);
    ldv.setUint32(18, data.length, true);
    ldv.setUint32(22, data.length, true);
    ldv.setUint16(26, nameBytes.length, true);
    ldv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, data);

    // Central directory header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cdv = new DataView(centralHeader.buffer);
    cdv.setUint32(0, 0x02014b50, true);
    cdv.setUint16(4, 20, true); // version made by
    cdv.setUint16(6, 20, true); // version needed
    cdv.setUint16(8, 0x0800, true); // UTF-8 flag
    cdv.setUint16(10, 0, true); // STORE compression
    cdv.setUint16(12, dosTime, true);
    cdv.setUint16(14, dosDate, true);
    cdv.setUint32(16, checksum, true);
    cdv.setUint32(20, data.length, true);
    cdv.setUint32(24, data.length, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint16(30, 0, true);
    cdv.setUint16(32, 0, true);
    cdv.setUint16(34, 0, true);
    cdv.setUint16(36, 0, true);
    cdv.setUint32(38, 0, true);
    cdv.setUint32(42, localOffset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    localOffset += localHeader.length + data.length;
  }

  const centralSizes: number[] = centralParts.map((part) => part.length);
  const centralSize = centralSizes.reduce((acc, len) => acc + len, 0);

  const eocd = new Uint8Array(22);
  const edv = new DataView(eocd.buffer);
  edv.setUint32(0, 0x06054b50, true);
  edv.setUint16(4, 0, true);
  edv.setUint16(6, 0, true);
  edv.setUint16(8, entries.length, true);
  edv.setUint16(10, entries.length, true);
  edv.setUint32(12, centralSize, true);
  edv.setUint32(16, localOffset, true);
  edv.setUint16(20, 0, true);

  const totalSize = localOffset + centralSize + eocd.length;
  const archive = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of localParts) {
    archive.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    archive.set(part, cursor);
    cursor += part.length;
  }
  archive.set(eocd, cursor);

  return archive;
}
