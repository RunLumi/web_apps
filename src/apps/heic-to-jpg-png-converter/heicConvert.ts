export type OutputFormat = 'png' | 'jpeg' | 'webp';

export type ResizeMode = 'original' | 'max-width' | 'max-height' | 'bounding-box' | 'scale';

export type MattePresetId = 'white' | 'black' | 'light-gray' | 'custom';

export type QueueItemStatus = 'ready' | 'converting' | 'done' | 'error';

export type FilenameOptions = {
  prefix: string;
  suffix: string;
  lowercase: boolean;
};

export type ResizeOptions = {
  mode: ResizeMode;
  maxWidth: number;
  maxHeight: number;
  scalePct: number;
};

export type ConversionSettings = {
  format: OutputFormat;
  quality: number;
  matteColor: string;
  resize: ResizeOptions;
  filename: FilenameOptions;
};

export type SettingsErrorCode =
  | 'quality-range'
  | 'matte-hex'
  | 'max-width-range'
  | 'max-height-range'
  | 'scale-range'
  | 'prefix-length'
  | 'suffix-length';

export type Dimensions = {
  width: number;
  height: number;
  scaled: boolean;
};

export type SizeDelta = {
  deltaBytes: number;
  deltaPct: number;
  savingsFraction: number;
  direction: 'saved' | 'expanded' | 'same';
};

export type BatchItemStatsInput = {
  id: string;
  name: string;
  inputBytes: number;
  outputBytes?: number;
  status: QueueItemStatus;
};

export type LargestSavingSummary = {
  id: string;
  name: string;
  savedBytes: number;
  savedFraction: number;
  savedPct: number;
};

export type BatchSummary = {
  totalFiles: number;
  readyCount: number;
  convertingCount: number;
  doneCount: number;
  errorCount: number;
  totalInputBytes: number;
  convertedInputBytes: number;
  totalOutputBytes: number;
  netDeltaBytes: number;
  netDeltaFraction: number;
  netDeltaPct: number;
  largestSaving: LargestSavingSummary | null;
};

export type ZipEntryInput = {
  name: string;
  data: Uint8Array;
  modifiedAt?: Date;
};

export type HeicHeaderInfo = {
  isHeic: boolean;
  isSequence: boolean;
  majorBrand: string;
  compatibleBrands: string[];
  matchedBrands: string[];
  width: number | null;
  height: number | null;
};

export const BOUNDS = {
  minQuality: 10,
  maxQuality: 100,
  minDimension: 16,
  maxDimension: 16384,
  minScalePct: 25,
  maxScalePct: 100,
  maxPrefixSuffixLen: 64,
  maxQueueFiles: 100,
  maxFileBytes: 50 * 1024 * 1024,
  maxIspeDim: 65535,
} as const;

export const HEIC_PRIMARY_BRANDS: readonly string[] = [
  'heic',
  'heix',
  'hevc',
  'hevx',
  'heim',
  'heis',
  'hevm',
  'hevs',
];

export const HEIF_STRUCTURAL_BRANDS: readonly string[] = ['mif1', 'msf1'];

export const HEIC_BRANDS: readonly string[] = [
  ...HEIC_PRIMARY_BRANDS,
  ...HEIF_STRUCTURAL_BRANDS,
];

export const HEIF_SEQUENCE_BRANDS: readonly string[] = [
  'hevc',
  'hevx',
  'hevm',
  'hevs',
  'msf1',
];

export const FORMAT_ORDER: readonly OutputFormat[] = ['jpeg', 'png', 'webp'];

export const RESIZE_MODE_ORDER: readonly ResizeMode[] = [
  'original',
  'max-width',
  'max-height',
  'bounding-box',
  'scale',
];

export const MATTE_PRESET_ORDER: readonly MattePresetId[] = [
  'white',
  'black',
  'light-gray',
  'custom',
];

export const MATTE_PRESETS: Record<Exclude<MattePresetId, 'custom'>, string> = {
  white: '#FFFFFF',
  black: '#000000',
  'light-gray': '#E5E7EB',
};

export const FORMAT_MIME: Record<OutputFormat, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

export const FORMAT_EXT: Record<OutputFormat, string> = {
  png: 'png',
  jpeg: 'jpg',
  webp: 'webp',
};

export const SUPPORTED_EXTENSIONS: readonly string[] = [
  'heic',
  'heif',
  'hif',
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'bmp',
];

export const SUPPORTED_MIMES: readonly string[] = [
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/x-ms-bmp',
];

export const DEFAULT_SETTINGS: ConversionSettings = {
  format: 'jpeg',
  quality: 90,
  matteColor: MATTE_PRESETS.white,
  resize: {
    mode: 'original',
    maxWidth: 1600,
    maxHeight: 1600,
    scalePct: 100,
  },
  filename: {
    prefix: '',
    suffix: '-converted',
    lowercase: false,
  },
};

function readFourCC(bytes: Uint8Array, offset: number): string {
  if (offset < 0 || offset + 4 > bytes.length) return '';
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3],
  );
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  if (offset < 0 || offset + 4 > bytes.length) return 0;
  return (
    ((bytes[offset] << 24) >>> 0) +
    ((bytes[offset + 1] << 16) >>> 0) +
    ((bytes[offset + 2] << 8) >>> 0) +
    bytes[offset + 3]
  );
}

function readBoxHeader(
  bytes: Uint8Array,
  offset: number,
  end: number,
): { type: string; headerSize: number; boxEnd: number } | null {
  if (offset < 0 || offset + 8 > end || end > bytes.length) return null;
  const size32 = readUint32BE(bytes, offset);
  const type = readFourCC(bytes, offset + 4);
  if (!type) return null;

  if (size32 === 1) {
    if (offset + 16 > end) return null;
    const high = readUint32BE(bytes, offset + 8);
    const low = readUint32BE(bytes, offset + 12);
    const size64 = high * 0x100000000 + low;
    if (!Number.isSafeInteger(size64) || size64 < 16) return null;
    const boxEnd = Math.min(end, offset + size64);
    return { type, headerSize: 16, boxEnd };
  }

  if (size32 === 0) {
    return { type, headerSize: 8, boxEnd: end };
  }

  if (size32 < 8) return null;
  const boxEnd = offset + size32;
  if (boxEnd > end) return null;
  return { type, headerSize: 8, boxEnd };
}

function collectIspeDimensions(
  bytes: Uint8Array,
  start: number,
  end: number,
  best: { width: number; height: number; area: number },
): void {
  let offset = start;
  while (offset + 8 <= end) {
    const header = readBoxHeader(bytes, offset, end);
    if (!header) break;
    const payloadStart = offset + header.headerSize;

    if (header.type === 'meta') {
      // ISOBMFF 'meta' is a FullBox with 4 bytes of version/flags before children
      if (payloadStart + 4 <= header.boxEnd) {
        collectIspeDimensions(bytes, payloadStart + 4, header.boxEnd, best);
      }
    } else if (header.type === 'iprp' || header.type === 'ipco') {
      collectIspeDimensions(bytes, payloadStart, header.boxEnd, best);
    } else if (header.type === 'ispe') {
      // 'ispe' FullBox payload: 4 bytes version/flags + uint32 width + uint32 height
      if (payloadStart + 12 <= header.boxEnd) {
        const w = readUint32BE(bytes, payloadStart + 4);
        const h = readUint32BE(bytes, payloadStart + 8);
        if (w > 0 && h > 0 && w <= BOUNDS.maxIspeDim && h <= BOUNDS.maxIspeDim) {
          const area = w * h;
          if (area > best.area) {
            best.width = w;
            best.height = h;
            best.area = area;
          }
        }
      }
    }

    if (header.boxEnd <= offset) break;
    offset = header.boxEnd;
  }
}

/**
 * Checks whether a 4-character ISOBMFF brand belongs to HEIC/HEIF containers.
 */
export function isHeicBrand(brand: string): boolean {
  return HEIC_BRANDS.includes(brand);
}

/**
 * Extracts the largest valid Image Spatial Extents ('ispe') dimensions from an
 * ISOBMFF container (such as HEIC/HEIF) without decoding pixel data.
 */
export function parseIspeBoxDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 20) return null;
  const best = { width: 0, height: 0, area: 0 };
  collectIspeDimensions(bytes, 0, bytes.length, best);
  if (best.area === 0) return null;
  return { width: best.width, height: best.height };
}

/**
 * Inspects leading bytes of an image buffer to detect HEIC/HEIF ISOBMFF ftyp
 * brands (heic, heix, hevc, hevx, heim, heis, hevm, hevs, mif1, msf1) and
 * optional 'ispe' spatial dimensions. Safe on truncated or non-HEIC input.
 */
export function sniffHeicHeader(bytes: Uint8Array): HeicHeaderInfo {
  const empty: HeicHeaderInfo = {
    isHeic: false,
    isSequence: false,
    majorBrand: '',
    compatibleBrands: [],
    matchedBrands: [],
    width: null,
    height: null,
  };

  if (bytes.length < 16) return empty;

  const ftyp = readBoxHeader(bytes, 0, bytes.length);
  if (!ftyp || ftyp.type !== 'ftyp') return empty;

  const payloadStart = ftyp.headerSize;
  if (payloadStart + 8 > ftyp.boxEnd) return empty;

  const majorBrand = readFourCC(bytes, payloadStart);
  const compatibleBrands: string[] = [];
  for (let pos = payloadStart + 8; pos + 4 <= ftyp.boxEnd; pos += 4) {
    const brand = readFourCC(bytes, pos);
    if (brand) compatibleBrands.push(brand);
  }

  const allBrands: string[] = [majorBrand, ...compatibleBrands];
  const uniqueBrands: string[] = Array.from(new Set(allBrands));
  const hasPrimaryHeic = uniqueBrands.some((brand) => HEIC_PRIMARY_BRANDS.includes(brand));
  const hasStructuralHeif = uniqueBrands.some((brand) => HEIF_STRUCTURAL_BRANDS.includes(brand));
  const hasAvifOnly =
    !hasPrimaryHeic && uniqueBrands.some((brand) => brand === 'avif' || brand === 'avis');

  const matchedBrands: string[] = uniqueBrands.filter((brand) => HEIC_BRANDS.includes(brand));
  const isHeic = hasPrimaryHeic || (hasStructuralHeif && !hasAvifOnly);

  if (!isHeic) {
    return {
      isHeic: false,
      isSequence: false,
      majorBrand,
      compatibleBrands,
      matchedBrands: [],
      width: null,
      height: null,
    };
  }

  const isSequence = matchedBrands.some((brand) => HEIF_SEQUENCE_BRANDS.includes(brand));
  const dims = parseIspeBoxDimensions(bytes);

  return {
    isHeic: true,
    isSequence,
    majorBrand,
    compatibleBrands,
    matchedBrands,
    width: dims ? dims.width : null,
    height: dims ? dims.height : null,
  };
}

export function isValidHexColor(hex: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(hex.trim());
}

export function normalizeHexColor(raw: string): string | null {
  const trimmed = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    const expanded = trimmed
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return '#' + expanded.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return '#' + trimmed.toUpperCase();
  }
  return null;
}

export function getMattePresetId(hex: string): MattePresetId {
  const normalized = normalizeHexColor(hex);
  if (normalized === MATTE_PRESETS.white) return 'white';
  if (normalized === MATTE_PRESETS.black) return 'black';
  if (normalized === MATTE_PRESETS['light-gray']) return 'light-gray';
  return 'custom';
}

export function validateSettings(settings: ConversionSettings): SettingsErrorCode[] {
  const errors: SettingsErrorCode[] = [];

  if (
    !Number.isFinite(settings.quality) ||
    settings.quality < BOUNDS.minQuality ||
    settings.quality > BOUNDS.maxQuality
  ) {
    errors.push('quality-range');
  }

  if (settings.format === 'jpeg' && !isValidHexColor(settings.matteColor)) {
    errors.push('matte-hex');
  }

  const { mode, maxWidth, maxHeight, scalePct } = settings.resize;
  if (mode === 'max-width' || mode === 'bounding-box') {
    if (
      !Number.isFinite(maxWidth) ||
      !Number.isInteger(maxWidth) ||
      maxWidth < BOUNDS.minDimension ||
      maxWidth > BOUNDS.maxDimension
    ) {
      errors.push('max-width-range');
    }
  }
  if (mode === 'max-height' || mode === 'bounding-box') {
    if (
      !Number.isFinite(maxHeight) ||
      !Number.isInteger(maxHeight) ||
      maxHeight < BOUNDS.minDimension ||
      maxHeight > BOUNDS.maxDimension
    ) {
      errors.push('max-height-range');
    }
  }
  if (mode === 'scale') {
    if (
      !Number.isFinite(scalePct) ||
      scalePct < BOUNDS.minScalePct ||
      scalePct > BOUNDS.maxScalePct
    ) {
      errors.push('scale-range');
    }
  }

  if (settings.filename.prefix.length > BOUNDS.maxPrefixSuffixLen) {
    errors.push('prefix-length');
  }
  if (settings.filename.suffix.length > BOUNDS.maxPrefixSuffixLen) {
    errors.push('suffix-length');
  }

  return errors;
}

export function getExtension(filename: string): string {
  const base = filename.split(/[\\/]/).pop() ?? filename;
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return '';
  return base.slice(dot + 1).toLowerCase();
}

export function stripExtension(filename: string): string {
  const base = filename.split(/[\\/]/).pop() ?? filename;
  const dot = base.lastIndexOf('.');
  if (dot <= 0) return base;
  return base.slice(0, dot);
}

export function isSupportedInputMimeOrName(mime: string, name: string): boolean {
  const cleanMime = mime.trim().toLowerCase();
  if (SUPPORTED_MIMES.includes(cleanMime)) return true;
  const ext = getExtension(name);
  return SUPPORTED_EXTENSIONS.includes(ext);
}

export function isHeicLikeFile(mime: string, name: string, header?: HeicHeaderInfo): boolean {
  if (header?.isHeic) return true;
  const cleanMime = mime.trim().toLowerCase();
  if (
    cleanMime === 'image/heic' ||
    cleanMime === 'image/heif' ||
    cleanMime === 'image/heic-sequence' ||
    cleanMime === 'image/heif-sequence'
  ) {
    return true;
  }
  const ext = getExtension(name);
  return ext === 'heic' || ext === 'heif' || ext === 'hif';
}

export function detectInputFormatLabel(
  mime: string,
  name: string,
  header?: HeicHeaderInfo,
): string {
  if (header?.isHeic) {
    if (header.isSequence) return 'HEICS';
    const hasHeicPrimary = header.matchedBrands.some((brand) =>
      HEIC_PRIMARY_BRANDS.includes(brand),
    );
    return hasHeicPrimary ? 'HEIC' : 'HEIF';
  }

  const cleanMime = mime.trim().toLowerCase();
  if (cleanMime === 'image/heic-sequence' || cleanMime === 'image/heif-sequence') return 'HEICS';
  if (cleanMime === 'image/heic') return 'HEIC';
  if (cleanMime === 'image/heif') return 'HEIF';
  if (cleanMime === 'image/webp') return 'WEBP';
  if (cleanMime === 'image/png') return 'PNG';
  if (cleanMime === 'image/jpeg') return 'JPG';
  if (cleanMime === 'image/gif') return 'GIF';
  if (cleanMime === 'image/bmp' || cleanMime === 'image/x-ms-bmp') return 'BMP';

  const ext = getExtension(name);
  if (ext === 'heic') return 'HEIC';
  if (ext === 'heif' || ext === 'hif') return 'HEIF';
  if (ext === 'webp') return 'WEBP';
  if (ext === 'png') return 'PNG';
  if (ext === 'jpg' || ext === 'jpeg') return 'JPG';
  if (ext === 'gif') return 'GIF';
  if (ext === 'bmp') return 'BMP';
  return 'IMG';
}

export function sanitizeFilenameFragment(raw: string): string {
  return raw
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/-+/g, '-')
    .trim();
}

export function buildOutputFilename(
  originalName: string,
  format: OutputFormat,
  options: FilenameOptions,
): string {
  const rawStem = stripExtension(originalName);
  const safeStem = sanitizeFilenameFragment(rawStem).replace(/^[.\s-]+|[.\s-]+$/g, '') || 'image';
  const safePrefix = sanitizeFilenameFragment(options.prefix);
  const safeSuffix = sanitizeFilenameFragment(options.suffix);

  let stem = `${safePrefix}${safeStem}${safeSuffix}`.replace(/^[.\s]+|[.\s]+$/g, '');
  if (!stem) stem = 'image';
  if (options.lowercase) {
    stem = stem.toLowerCase();
  }

  return `${stem}.${FORMAT_EXT[format]}`;
}

export function deduplicateFilenames(names: readonly string[]): string[] {
  const usedCounts = new Map<string, number>();
  const reserved = new Set<string>();
  const result: string[] = [];

  for (const raw of names) {
    const clean = raw.trim() || 'image';
    const key = clean.toLowerCase();

    if (!reserved.has(key)) {
      reserved.add(key);
      usedCounts.set(key, 1);
      result.push(clean);
      continue;
    }

    const dot = clean.lastIndexOf('.');
    const hasExt = dot > 0 && dot < clean.length - 1;
    const stem = hasExt ? clean.slice(0, dot) : clean;
    const ext = hasExt ? clean.slice(dot) : '';

    let counter = (usedCounts.get(key) ?? 1) + 1;
    let candidate = `${stem}-${counter}${ext}`;
    while (reserved.has(candidate.toLowerCase())) {
      counter += 1;
      candidate = `${stem}-${counter}${ext}`;
    }

    usedCounts.set(key, counter);
    reserved.add(candidate.toLowerCase());
    result.push(candidate);
  }

  return result;
}

export function computeTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  options: ResizeOptions,
): Dimensions {
  if (!Number.isFinite(srcWidth) || !Number.isFinite(srcHeight) || srcWidth <= 0 || srcHeight <= 0) {
    throw new Error('Source image dimensions must be positive finite numbers.');
  }

  const w = Math.max(1, Math.round(srcWidth));
  const h = Math.max(1, Math.round(srcHeight));

  if (options.mode === 'original') {
    return { width: w, height: h, scaled: false };
  }

  if (options.mode === 'scale') {
    const pct = Math.min(BOUNDS.maxScalePct, Math.max(BOUNDS.minScalePct, options.scalePct));
    const factor = pct / 100;
    const targetW = Math.max(1, Math.round(w * factor));
    const targetH = Math.max(1, Math.round(h * factor));
    return {
      width: targetW,
      height: targetH,
      scaled: targetW !== w || targetH !== h,
    };
  }

  let scale = 1;
  if (options.mode === 'max-width') {
    if (options.maxWidth > 0 && w > options.maxWidth) {
      scale = options.maxWidth / w;
    }
  } else if (options.mode === 'max-height') {
    if (options.maxHeight > 0 && h > options.maxHeight) {
      scale = options.maxHeight / h;
    }
  } else if (options.mode === 'bounding-box') {
    const widthScale = options.maxWidth > 0 ? options.maxWidth / w : 1;
    const heightScale = options.maxHeight > 0 ? options.maxHeight / h : 1;
    scale = Math.min(1, widthScale, heightScale);
  }

  if (scale >= 1) {
    return { width: w, height: h, scaled: false };
  }

  const targetW = Math.max(1, Math.round(w * scale));
  const targetH = Math.max(1, Math.round(h * scale));
  return {
    width: targetW,
    height: targetH,
    scaled: targetW !== w || targetH !== h,
  };
}

export function computeSizeDelta(inputBytes: number, outputBytes: number): SizeDelta {
  const safeIn = Math.max(0, inputBytes);
  const safeOut = Math.max(0, outputBytes);
  const deltaBytes = safeOut - safeIn;

  if (safeIn === 0 || deltaBytes === 0) {
    return {
      deltaBytes,
      deltaPct: 0,
      savingsFraction: 0,
      direction: 'same',
    };
  }

  const deltaPct = (deltaBytes / safeIn) * 100;
  const savingsFraction = (safeIn - safeOut) / safeIn;
  return {
    deltaBytes,
    deltaPct,
    savingsFraction,
    direction: deltaBytes < 0 ? 'saved' : 'expanded',
  };
}

export function computeBatchSummary(items: readonly BatchItemStatsInput[]): BatchSummary {
  let readyCount = 0;
  let convertingCount = 0;
  let doneCount = 0;
  let errorCount = 0;
  let totalInputBytes = 0;
  let convertedInputBytes = 0;
  let totalOutputBytes = 0;
  let largestSaving: LargestSavingSummary | null = null;

  for (const item of items) {
    const inBytes = Math.max(0, item.inputBytes);
    totalInputBytes += inBytes;

    if (item.status === 'ready') {
      readyCount += 1;
    } else if (item.status === 'converting') {
      convertingCount += 1;
    } else if (item.status === 'error') {
      errorCount += 1;
    } else if (item.status === 'done' && typeof item.outputBytes === 'number') {
      doneCount += 1;
      const outBytes = Math.max(0, item.outputBytes);
      convertedInputBytes += inBytes;
      totalOutputBytes += outBytes;

      const savedBytes = inBytes - outBytes;
      if (savedBytes > 0 && inBytes > 0) {
        const savedFraction = savedBytes / inBytes;
        const savedPct = savedFraction * 100;
        if (
          !largestSaving ||
          savedBytes > largestSaving.savedBytes ||
          (savedBytes === largestSaving.savedBytes && savedPct > largestSaving.savedPct)
        ) {
          largestSaving = {
            id: item.id,
            name: item.name,
            savedBytes,
            savedFraction,
            savedPct,
          };
        }
      }
    }
  }

  const netDeltaBytes = totalOutputBytes - convertedInputBytes;
  const netDeltaFraction = convertedInputBytes > 0 ? netDeltaBytes / convertedInputBytes : 0;
  const netDeltaPct = netDeltaFraction * 100;

  return {
    totalFiles: items.length,
    readyCount,
    convertingCount,
    doneCount,
    errorCount,
    totalInputBytes,
    convertedInputBytes,
    totalOutputBytes,
    netDeltaBytes,
    netDeltaFraction,
    netDeltaPct,
    largestSaving,
  };
}

export function buildZipFilename(format: OutputFormat, count: number): string {
  const safeCount = Math.max(1, Math.floor(count));
  return `heic-batch-${safeCount}-${FORMAT_EXT[format]}.zip`;
}

// IEEE 802.3 CRC-32 lookup table (polynomial 0xEDB88320)
let crc32Table: Uint32Array | null = null;

function getCrc32Table(): Uint32Array {
  if (crc32Table) return crc32Table;
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  crc32Table = table;
  return table;
}

export function crc32(data: Uint8Array): number {
  const table = getCrc32Table();
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc = table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function dateToDosDateTime(date: Date = new Date('2026-01-01T00:00:00Z')): {
  dosTime: number;
  dosDate: number;
} {
  const year = Math.min(2107, Math.max(1980, date.getUTCFullYear()));
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = Math.floor(date.getUTCSeconds() / 2);

  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);

  return { dosTime: dosTime & 0xffff, dosDate: dosDate & 0xffff };
}

function sanitizeZipEntryName(rawName: string): string {
  const parts: string[] = rawName
    .replaceAll('\\', '/')
    .split('/')
    .map((part) => sanitizeFilenameFragment(part))
    .filter((part) => part.length > 0 && part !== '.' && part !== '..');
  return parts.length > 0 ? parts.join('/') : 'file';
}

/**
 * Builds a standards-compliant stored (method 0) PKWARE ZIP archive in pure TypeScript.
 * Sets general-purpose UTF-8 bit flag (0x0800) and automatically deduplicates colliding names.
 */
export function buildStoredZip(entries: readonly ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const sanitizedNames: string[] = entries.map((entry) => sanitizeZipEntryName(entry.name));
  const uniqueNames: string[] = deduplicateFilenames(sanitizedNames);

  type PreparedEntry = {
    nameBytes: Uint8Array;
    data: Uint8Array;
    crc: number;
    dosTime: number;
    dosDate: number;
    localHeaderOffset: number;
  };

  const prepared: PreparedEntry[] = [];
  let localSectionSize = 0;
  let centralSectionSize = 0;

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const nameBytes = encoder.encode(uniqueNames[i]);
    const data = entry.data;
    const { dosTime, dosDate } = dateToDosDateTime(entry.modifiedAt);

    prepared.push({
      nameBytes,
      data,
      crc: crc32(data),
      dosTime,
      dosDate,
      localHeaderOffset: localSectionSize,
    });

    localSectionSize += 30 + nameBytes.length + data.length;
    centralSectionSize += 46 + nameBytes.length;
  }

  const totalSize = localSectionSize + centralSectionSize + 22;
  const buffer = new ArrayBuffer(totalSize);
  const out = new Uint8Array(buffer);
  const view = new DataView(buffer);

  const UTF8_FLAG = 0x0800;
  const VERSION_NEEDED = 20;
  const VERSION_MADE_BY = 20;

  let offset = 0;

  for (const item of prepared) {
    view.setUint32(offset, 0x04034b50, true);
    view.setUint16(offset + 4, VERSION_NEEDED, true);
    view.setUint16(offset + 6, UTF8_FLAG, true);
    view.setUint16(offset + 8, 0, true);
    view.setUint16(offset + 10, item.dosTime, true);
    view.setUint16(offset + 12, item.dosDate, true);
    view.setUint32(offset + 14, item.crc, true);
    view.setUint32(offset + 18, item.data.length, true);
    view.setUint32(offset + 22, item.data.length, true);
    view.setUint16(offset + 26, item.nameBytes.length, true);
    view.setUint16(offset + 28, 0, true);
    offset += 30;

    out.set(item.nameBytes, offset);
    offset += item.nameBytes.length;

    out.set(item.data, offset);
    offset += item.data.length;
  }

  const centralDirOffset = offset;

  for (const item of prepared) {
    view.setUint32(offset, 0x02014b50, true);
    view.setUint16(offset + 4, VERSION_MADE_BY, true);
    view.setUint16(offset + 6, VERSION_NEEDED, true);
    view.setUint16(offset + 8, UTF8_FLAG, true);
    view.setUint16(offset + 10, 0, true);
    view.setUint16(offset + 12, item.dosTime, true);
    view.setUint16(offset + 14, item.dosDate, true);
    view.setUint32(offset + 16, item.crc, true);
    view.setUint32(offset + 20, item.data.length, true);
    view.setUint32(offset + 24, item.data.length, true);
    view.setUint16(offset + 28, item.nameBytes.length, true);
    view.setUint16(offset + 30, 0, true);
    view.setUint16(offset + 32, 0, true);
    view.setUint16(offset + 34, 0, true);
    view.setUint16(offset + 36, 0, true);
    view.setUint32(offset + 38, 0, true);
    view.setUint32(offset + 42, item.localHeaderOffset, true);
    offset += 46;

    out.set(item.nameBytes, offset);
    offset += item.nameBytes.length;
  }

  view.setUint32(offset, 0x06054b50, true);
  view.setUint16(offset + 4, 0, true);
  view.setUint16(offset + 6, 0, true);
  view.setUint16(offset + 8, prepared.length, true);
  view.setUint16(offset + 10, prepared.length, true);
  view.setUint32(offset + 12, centralSectionSize, true);
  view.setUint32(offset + 16, centralDirOffset, true);
  view.setUint16(offset + 20, 0, true);

  return out;
}
