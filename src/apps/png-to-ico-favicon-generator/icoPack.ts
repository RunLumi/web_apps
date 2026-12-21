export const ICO_SIZES = [16, 32, 48, 64, 128, 256] as const;
export type IcoSize = (typeof ICO_SIZES)[number];

export const DEFAULT_ICO_SIZES: readonly IcoSize[] = [16, 32, 48];

export const PACK_PNG_SIZES = [16, 32, 48, 180, 192, 512] as const;
export type PackPngSize = (typeof PACK_PNG_SIZES)[number];

export const PREVIEW_SIZES = [16, 32, 48, 64, 180] as const;
export type PreviewSize = (typeof PREVIEW_SIZES)[number];

export type FitMode = 'contain' | 'cover';
export type BackgroundMode = 'transparent' | 'solid';
export type BackdropMode = 'checker' | 'light' | 'dark';

export const BOUNDS = {
  minPaddingPct: 0,
  maxPaddingPct: 25,
  minRadiusPct: 0,
  maxRadiusPct: 50,
  maxFileBytes: 20 * 1024 * 1024,
  maxAppNameLength: 60,
  maxShortNameLength: 24,
  maxBasePathLength: 80,
} as const;

export const SUPPORTED_INPUT_EXTENSIONS = ['.png', '.svg', '.webp', '.jpg', '.jpeg'] as const;
export const SUPPORTED_INPUT_MIMES = [
  'image/png',
  'image/svg+xml',
  'image/webp',
  'image/jpeg',
] as const;

export const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export const PACK_FILENAMES: Record<PackPngSize, string> = {
  16: 'favicon-16x16.png',
  32: 'favicon-32x32.png',
  48: 'favicon-48x48.png',
  180: 'apple-touch-icon.png',
  192: 'android-chrome-192x192.png',
  512: 'android-chrome-512x512.png',
};

export type IcoImageEntry = {
  size: number;
  pngBytes: Uint8Array;
};

export type ParsedIcoEntry = {
  width: number;
  height: number;
  colorCount: number;
  reserved: number;
  planes: number;
  bitCount: number;
  byteLength: number;
  offset: number;
  isPng: boolean;
  data: Uint8Array;
};

export type ParsedIco = {
  reserved: number;
  type: number;
  count: number;
  entries: ParsedIcoEntry[];
};

export type ZipEntry = {
  name: string;
  data: Uint8Array;
  timestamp?: Date;
};

export type DrawRect = {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
};

export type WebManifestConfig = {
  name: string;
  shortName: string;
  themeColor: string;
  backgroundColor: string;
  basePath?: string;
};

export type HeadSnippetOptions = {
  icoSizes: readonly number[];
  themeColor: string;
  basePath?: string;
  include48Png?: boolean;
};

export type PackSettings = {
  icoSizes: readonly IcoSize[];
  fitMode: FitMode;
  paddingPct: number;
  radiusPct: number;
  backgroundMode: BackgroundMode;
  backgroundColor: string;
  appleSolidBg: boolean;
  appleBackgroundColor: string;
  appName: string;
  shortName: string;
  themeColor: string;
  manifestBgColor: string;
  basePath: string;
};

export type PackErrorCode =
  | 'no-ico-sizes'
  | 'padding-range'
  | 'radius-range'
  | 'bg-hex'
  | 'apple-bg-hex'
  | 'theme-hex'
  | 'manifest-bg-hex'
  | 'app-name-length'
  | 'short-name-length'
  | 'base-path-length';

export const DEFAULT_PACK_SETTINGS: PackSettings = {
  icoSizes: DEFAULT_ICO_SIZES,
  fitMode: 'contain',
  paddingPct: 8,
  radiusPct: 18,
  backgroundMode: 'transparent',
  backgroundColor: '#FFFFFF',
  appleSolidBg: true,
  appleBackgroundColor: '#FFFFFF',
  appName: 'Lumi Web App',
  shortName: 'Lumi',
  themeColor: '#2563EB',
  manifestBgColor: '#FFFFFF',
  basePath: '/',
};

const HEX_3_RE = /^#?([0-9a-fA-F]{3})$/;
const HEX_6_RE = /^#?([0-9a-fA-F]{6})$/;

export function normalizeHexColor(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const m6 = HEX_6_RE.exec(trimmed);
  if (m6) {
    return `#${m6[1].toUpperCase()}`;
  }
  const m3 = HEX_3_RE.exec(trimmed);
  if (m3) {
    const [r, g, b] = m3[1].toUpperCase();
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

export function isSupportedImageInput(mime: string, filename: string): boolean {
  const normalizedMime = mime.trim().toLowerCase();
  if (normalizedMime && (SUPPORTED_INPUT_MIMES as readonly string[]).includes(normalizedMime)) {
    return true;
  }
  const lower = filename.trim().toLowerCase();
  return SUPPORTED_INPUT_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function detectImageFormatLabel(mime: string, filename: string): string {
  const normalizedMime = mime.trim().toLowerCase();
  if (normalizedMime === 'image/png') return 'PNG';
  if (normalizedMime === 'image/svg+xml') return 'SVG';
  if (normalizedMime === 'image/webp') return 'WebP';
  if (normalizedMime === 'image/jpeg') return 'JPEG';

  const lower = filename.trim().toLowerCase();
  if (lower.endsWith('.png')) return 'PNG';
  if (lower.endsWith('.svg')) return 'SVG';
  if (lower.endsWith('.webp')) return 'WebP';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'JPEG';
  return 'IMG';
}

export function normalizeBasePath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '/') return '/';
  const collapsed = trimmed.replace(/\\/g, '/').replace(/\/+/g, '/');
  const withLeading = collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

export function hasPngSignature(bytes: Uint8Array): boolean {
  if (bytes.length < PNG_SIGNATURE.length) return false;
  for (let i = 0; i < PNG_SIGNATURE.length; i += 1) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

export function validatePackSettings(settings: PackSettings): PackErrorCode[] {
  const errors: PackErrorCode[] = [];
  if (settings.icoSizes.length === 0) {
    errors.push('no-ico-sizes');
  }
  if (
    !Number.isFinite(settings.paddingPct) ||
    settings.paddingPct < BOUNDS.minPaddingPct ||
    settings.paddingPct > BOUNDS.maxPaddingPct
  ) {
    errors.push('padding-range');
  }
  if (
    !Number.isFinite(settings.radiusPct) ||
    settings.radiusPct < BOUNDS.minRadiusPct ||
    settings.radiusPct > BOUNDS.maxRadiusPct
  ) {
    errors.push('radius-range');
  }
  if (settings.backgroundMode === 'solid' && !normalizeHexColor(settings.backgroundColor)) {
    errors.push('bg-hex');
  }
  if (
    settings.backgroundMode === 'transparent' &&
    settings.appleSolidBg &&
    !normalizeHexColor(settings.appleBackgroundColor)
  ) {
    errors.push('apple-bg-hex');
  }
  if (!normalizeHexColor(settings.themeColor)) {
    errors.push('theme-hex');
  }
  if (!normalizeHexColor(settings.manifestBgColor)) {
    errors.push('manifest-bg-hex');
  }
  if (settings.appName.length > BOUNDS.maxAppNameLength) {
    errors.push('app-name-length');
  }
  if (settings.shortName.length > BOUNDS.maxShortNameLength) {
    errors.push('short-name-length');
  }
  if (settings.basePath.length > BOUNDS.maxBasePathLength) {
    errors.push('base-path-length');
  }
  return errors;
}

/**
 * Computes source crop rectangle and destination draw rectangle for Contain vs Cover
 * with symmetric percentage padding (0%–25% per side).
 */
export function computeDrawRect(
  srcWidth: number,
  srcHeight: number,
  targetSize: number,
  fitMode: FitMode,
  paddingPct: number,
): DrawRect {
  if (!Number.isFinite(srcWidth) || srcWidth <= 0) {
    throw new RangeError('Source width must be a positive number.');
  }
  if (!Number.isFinite(srcHeight) || srcHeight <= 0) {
    throw new RangeError('Source height must be a positive number.');
  }
  if (!Number.isFinite(targetSize) || targetSize <= 0) {
    throw new RangeError('Target size must be a positive number.');
  }

  const clampedPadding = Math.min(
    BOUNDS.maxPaddingPct,
    Math.max(BOUNDS.minPaddingPct, Number.isFinite(paddingPct) ? paddingPct : 0),
  );
  const inner = targetSize * (1 - (2 * clampedPadding) / 100);
  const origin = (targetSize - inner) / 2;

  if (fitMode === 'cover') {
    const square = Math.min(srcWidth, srcHeight);
    return {
      sx: (srcWidth - square) / 2,
      sy: (srcHeight - square) / 2,
      sw: square,
      sh: square,
      dx: origin,
      dy: origin,
      dw: inner,
      dh: inner,
    };
  }

  // contain
  const scale = Math.min(inner / srcWidth, inner / srcHeight);
  const dw = srcWidth * scale;
  const dh = srcHeight * scale;
  return {
    sx: 0,
    sy: 0,
    sw: srcWidth,
    sh: srcHeight,
    dx: (targetSize - dw) / 2,
    dy: (targetSize - dh) / 2,
    dw,
    dh,
  };
}

/**
 * Maps corner radius percentage (0–50%) to pixel radius for a square icon of `size`.
 * 0% -> sharp square, 50% -> full circle.
 */
export function computeCornerRadiusPx(size: number, radiusPct: number): number {
  if (!Number.isFinite(size) || size <= 0) return 0;
  const clamped = Math.min(
    BOUNDS.maxRadiusPct,
    Math.max(BOUNDS.minRadiusPct, Number.isFinite(radiusPct) ? radiusPct : 0),
  );
  return (size / 2) * (clamped / 50);
}

/**
 * Encodes one or more PNG images into a valid multi-resolution Windows/browser ICO file.
 * Header: 6-byte ICONDIR + 16-byte ICONDIRENTRY per image + concatenated PNG payloads.
 * Per Microsoft ICO specification, 256px width/height is stored as byte value 0.
 */
export function encodeIco(entries: readonly IcoImageEntry[]): Uint8Array {
  if (entries.length === 0) {
    throw new Error('At least one image entry is required to build an ICO file.');
  }
  if (entries.length > 255) {
    throw new Error('ICO format supports at most 255 entries in this encoder.');
  }

  const seenSizes = new Set<number>();
  for (const entry of entries) {
    if (!Number.isInteger(entry.size) || entry.size < 1 || entry.size > 256) {
      throw new RangeError(`ICO icon size must be an integer between 1 and 256 (got ${entry.size}).`);
    }
    if (seenSizes.has(entry.size)) {
      throw new Error(`Duplicate ICO size: ${entry.size}.`);
    }
    if (!hasPngSignature(entry.pngBytes)) {
      throw new Error(`Entry ${entry.size}x${entry.size} is not a valid PNG payload.`);
    }
    seenSizes.add(entry.size);
  }

  const sorted = [...entries].sort((a, b) => a.size - b.size);
  const headerSize = 6 + sorted.length * 16;
  let payloadTotal = 0;
  for (const entry of sorted) {
    payloadTotal += entry.pngBytes.length;
  }

  const out = new Uint8Array(headerSize + payloadTotal);
  const view = new DataView(out.buffer);

  // ICONDIR (6 bytes)
  view.setUint16(0, 0, true); // Reserved: must be 0
  view.setUint16(2, 1, true); // Type: 1 = Icon (.ICO)
  view.setUint16(4, sorted.length, true); // Number of images

  let offset = headerSize;
  for (let i = 0; i < sorted.length; i += 1) {
    const entry = sorted[i];
    const dirOffset = 6 + i * 16;
    const dimByte = entry.size === 256 ? 0 : entry.size;

    out[dirOffset] = dimByte; // Width (0 means 256)
    out[dirOffset + 1] = dimByte; // Height (0 means 256)
    out[dirOffset + 2] = 0; // Color palette count (0 for PNG / >= 8bpp)
    out[dirOffset + 3] = 0; // Reserved: must be 0
    view.setUint16(dirOffset + 4, 1, true); // Color planes
    view.setUint16(dirOffset + 6, 32, true); // Bits per pixel (32-bit RGBA PNG)
    view.setUint32(dirOffset + 8, entry.pngBytes.length, true); // Payload byte size
    view.setUint32(dirOffset + 12, offset, true); // Offset from start of file

    out.set(entry.pngBytes, offset);
    offset += entry.pngBytes.length;
  }

  return out;
}

/**
 * Parses and validates an ICO byte buffer, returning header fields and entries.
 */
export function parseIco(bytes: Uint8Array): ParsedIco {
  if (bytes.length < 6) {
    throw new Error('ICO buffer is too short for ICONDIR header.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const reserved = view.getUint16(0, true);
  const type = view.getUint16(2, true);
  const count = view.getUint16(4, true);

  if (reserved !== 0 || type !== 1) {
    throw new Error('Invalid ICO header (expected reserved=0 and type=1).');
  }
  if (count === 0) {
    throw new Error('ICO file contains zero entries.');
  }
  const minHeader = 6 + count * 16;
  if (bytes.length < minHeader) {
    throw new Error('ICO buffer is truncated inside ICONDIRENTRY table.');
  }

  const entries: ParsedIcoEntry[] = [];
  for (let i = 0; i < count; i += 1) {
    const dirOffset = 6 + i * 16;
    const rawW = bytes[dirOffset];
    const rawH = bytes[dirOffset + 1];
    const colorCount = bytes[dirOffset + 2];
    const entryReserved = bytes[dirOffset + 3];
    const planes = view.getUint16(dirOffset + 4, true);
    const bitCount = view.getUint16(dirOffset + 6, true);
    const byteLength = view.getUint32(dirOffset + 8, true);
    const offset = view.getUint32(dirOffset + 12, true);

    if (offset + byteLength > bytes.length) {
      throw new Error(`ICO entry ${i} extends beyond buffer length.`);
    }
    const data = bytes.slice(offset, offset + byteLength);
    entries.push({
      width: rawW === 0 ? 256 : rawW,
      height: rawH === 0 ? 256 : rawH,
      colorCount,
      reserved: entryReserved,
      planes,
      bitCount,
      byteLength,
      offset,
      isPng: hasPngSignature(data),
      data,
    });
  }

  return { reserved, type, count, entries };
}

/**
 * Computes exact byte size of an encoded ICO given its payload byte lengths.
 */
export function computeIcoByteSize(payloadLengths: readonly number[]): number {
  let total = 6 + payloadLengths.length * 16;
  for (const len of payloadLengths) {
    total += len;
  }
  return total;
}

// IEEE 802.3 CRC-32 lookup table (polynomial 0xEDB88320, reflected)
let crcTable: Uint32Array | null = null;

function getCrcTable(): Uint32Array {
  if (crcTable) return crcTable;
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  crcTable = table;
  return table;
}

export function crc32(bytes: Uint8Array): number {
  const table = getCrcTable();
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function encodeDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.min(2107, Math.max(1980, date.getUTCFullYear()));
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = Math.floor(date.getUTCSeconds() / 2);

  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime, dosDate };
}

const DEFAULT_ZIP_TIMESTAMP = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));

/**
 * Pure-TS method-0 (STORE) ZIP archive builder with IEEE 802.3 CRC-32 and UTF-8 filenames.
 */
export function buildStoredZip(entries: readonly ZipEntry[]): Uint8Array {
  if (entries.length === 0) {
    throw new Error('Cannot create an empty ZIP archive.');
  }

  const encoder = new TextEncoder();
  const seenNames = new Set<string>();

  const prepared = entries.map((entry) => {
    const cleanName = entry.name.replace(/^\/+/, '').replace(/\\/g, '/');
    if (!cleanName) {
      throw new Error('ZIP entry name must not be empty.');
    }
    if (seenNames.has(cleanName)) {
      throw new Error(`Duplicate ZIP entry name: ${cleanName}`);
    }
    seenNames.add(cleanName);

    const nameBytes = encoder.encode(cleanName);
    const checksum = crc32(entry.data);
    const { dosTime, dosDate } = encodeDosDateTime(entry.timestamp ?? DEFAULT_ZIP_TIMESTAMP);
    return {
      nameBytes,
      data: entry.data,
      crc: checksum,
      dosTime,
      dosDate,
    };
  });

  let localSize = 0;
  let centralSize = 0;
  for (const item of prepared) {
    localSize += 30 + item.nameBytes.length + item.data.length;
    centralSize += 46 + item.nameBytes.length;
  }
  const eocdSize = 22;
  const out = new Uint8Array(localSize + centralSize + eocdSize);
  const view = new DataView(out.buffer);

  const localOffsets: number[] = [];
  let cursor = 0;

  // Local file headers + payloads
  for (const item of prepared) {
    localOffsets.push(cursor);
    view.setUint32(cursor, 0x04034b50, true); // Local file header signature
    view.setUint16(cursor + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(cursor + 6, 0x0800, true); // UTF-8 filename flag
    view.setUint16(cursor + 8, 0, true); // Compression method: 0 = STORE
    view.setUint16(cursor + 10, item.dosTime, true);
    view.setUint16(cursor + 12, item.dosDate, true);
    view.setUint32(cursor + 14, item.crc, true);
    view.setUint32(cursor + 18, item.data.length, true); // Compressed size
    view.setUint32(cursor + 22, item.data.length, true); // Uncompressed size
    view.setUint16(cursor + 26, item.nameBytes.length, true);
    view.setUint16(cursor + 28, 0, true); // Extra field length
    out.set(item.nameBytes, cursor + 30);
    cursor += 30 + item.nameBytes.length;
    out.set(item.data, cursor);
    cursor += item.data.length;
  }

  const centralStart = cursor;

  // Central directory headers
  for (let i = 0; i < prepared.length; i += 1) {
    const item = prepared[i];
    view.setUint32(cursor, 0x02014b50, true); // Central directory signature
    view.setUint16(cursor + 4, 20, true); // Version made by
    view.setUint16(cursor + 6, 20, true); // Version needed to extract
    view.setUint16(cursor + 8, 0x0800, true); // UTF-8 filename flag
    view.setUint16(cursor + 10, 0, true); // Compression method: 0 = STORE
    view.setUint16(cursor + 12, item.dosTime, true);
    view.setUint16(cursor + 14, item.dosDate, true);
    view.setUint32(cursor + 16, item.crc, true);
    view.setUint32(cursor + 20, item.data.length, true);
    view.setUint32(cursor + 24, item.data.length, true);
    view.setUint16(cursor + 28, item.nameBytes.length, true);
    view.setUint16(cursor + 30, 0, true); // Extra length
    view.setUint16(cursor + 32, 0, true); // File comment length
    view.setUint16(cursor + 34, 0, true); // Disk number start
    view.setUint16(cursor + 36, 0, true); // Internal attributes
    view.setUint32(cursor + 38, 0, true); // External attributes
    view.setUint32(cursor + 42, localOffsets[i], true); // Relative offset of local header
    out.set(item.nameBytes, cursor + 46);
    cursor += 46 + item.nameBytes.length;
  }

  // End of Central Directory Record (EOCD)
  view.setUint32(cursor, 0x06054b50, true); // EOCD signature
  view.setUint16(cursor + 4, 0, true); // Disk number
  view.setUint16(cursor + 6, 0, true); // Disk with CD
  view.setUint16(cursor + 8, prepared.length, true); // Entries on this disk
  view.setUint16(cursor + 10, prepared.length, true); // Total entries
  view.setUint32(cursor + 12, centralSize, true); // Size of central directory
  view.setUint32(cursor + 16, centralStart, true); // Offset of central directory
  view.setUint16(cursor + 20, 0, true); // Comment length

  return out;
}

/**
 * Estimates the exact byte size of a method-0 stored ZIP archive given entry names & data sizes.
 */
export function estimateStoredZipSize(entries: readonly { name: string; byteLength: number }[]): number {
  const encoder = new TextEncoder();
  let total = 22;
  for (const entry of entries) {
    const cleanName = entry.name.replace(/^\/+/, '').replace(/\\/g, '/');
    const nameLen = encoder.encode(cleanName).length;
    total += 30 + nameLen + entry.byteLength + 46 + nameLen;
  }
  return total;
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildWebManifest(config: WebManifestConfig): string {
  const base = normalizeBasePath(config.basePath ?? '/');
  const themeColor = normalizeHexColor(config.themeColor) ?? '#2563EB';
  const backgroundColor = normalizeHexColor(config.backgroundColor) ?? '#FFFFFF';
  const name = config.name.trim() || 'Web App';
  const shortName = config.shortName.trim() || name.slice(0, 12);

  const manifest = {
    name,
    short_name: shortName,
    icons: [
      {
        src: `${base}${PACK_FILENAMES[192]}`,
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: `${base}${PACK_FILENAMES[512]}`,
        sizes: '512x512',
        type: 'image/png',
      },
    ],
    theme_color: themeColor,
    background_color: backgroundColor,
    display: 'standalone',
    start_url: '/',
  };

  return JSON.stringify(manifest, null, 2);
}

export function buildHeadSnippet(options: HeadSnippetOptions): string {
  const base = normalizeBasePath(options.basePath ?? '/');
  const themeColor = normalizeHexColor(options.themeColor) ?? '#2563EB';
  const sortedSizes = [...new Set(options.icoSizes)]
    .filter((s) => Number.isInteger(s) && s > 0 && s <= 256)
    .sort((a, b) => a - b);
  const icoSizesAttr = sortedSizes.length > 0
    ? sortedSizes.map((s) => `${s}x${s}`).join(' ')
    : 'any';

  const lines = [
    `<link rel="icon" href="${escapeHtmlAttr(`${base}favicon.ico`)}" sizes="${escapeHtmlAttr(icoSizesAttr)}">`,
    `<link rel="icon" type="image/png" sizes="32x32" href="${escapeHtmlAttr(`${base}${PACK_FILENAMES[32]}`)}">`,
    `<link rel="icon" type="image/png" sizes="16x16" href="${escapeHtmlAttr(`${base}${PACK_FILENAMES[16]}`)}">`,
  ];

  if (options.include48Png !== false) {
    lines.push(
      `<link rel="icon" type="image/png" sizes="48x48" href="${escapeHtmlAttr(`${base}${PACK_FILENAMES[48]}`)}">`,
    );
  }

  lines.push(
    `<link rel="apple-touch-icon" sizes="180x180" href="${escapeHtmlAttr(`${base}${PACK_FILENAMES[180]}`)}">`,
    `<link rel="manifest" href="${escapeHtmlAttr(`${base}site.webmanifest`)}">`,
    `<meta name="theme-color" content="${escapeHtmlAttr(themeColor)}">`,
  );

  return lines.join('\n');
}
