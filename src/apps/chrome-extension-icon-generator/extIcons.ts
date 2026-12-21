export const REQUIRED_EXT_SIZES = [16, 32, 48, 128] as const;
export const OPTIONAL_EXT_SIZES = [256, 512] as const;
export const ALL_EXT_SIZES = [16, 32, 48, 128, 256, 512] as const;
export const DISABLED_VARIANT_SIZES = [16, 32] as const;

export type RequiredExtSize = (typeof REQUIRED_EXT_SIZES)[number];
export type OptionalExtSize = (typeof OPTIONAL_EXT_SIZES)[number];
export type ExtIconSize = (typeof ALL_EXT_SIZES)[number];
export type DisabledVariantSize = (typeof DISABLED_VARIANT_SIZES)[number];

export type FitMode = 'contain' | 'cover';
export type BackgroundMode = 'transparent' | 'solid';
export type ToolbarTheme = 'light' | 'dark';

export type ExtIconRoleKey =
  | 'role16'
  | 'role32'
  | 'role48'
  | 'role128'
  | 'role256'
  | 'role512'
  | 'role16Disabled'
  | 'role32Disabled';

export type ExtIconSpec = {
  size: ExtIconSize;
  required: boolean;
  manifestIncluded: boolean;
  roleKey: ExtIconRoleKey;
};

export const EXT_ICON_SPECS: ReadonlyArray<ExtIconSpec> = [
  { size: 16, required: true, manifestIncluded: true, roleKey: 'role16' },
  { size: 32, required: true, manifestIncluded: true, roleKey: 'role32' },
  { size: 48, required: true, manifestIncluded: true, roleKey: 'role48' },
  { size: 128, required: true, manifestIncluded: true, roleKey: 'role128' },
  { size: 256, required: false, manifestIncluded: false, roleKey: 'role256' },
  { size: 512, required: false, manifestIncluded: false, roleKey: 'role512' },
];

/**
 * Google Chrome Web Store 128x128 store icon guideline:
 * - Total canvas: 128x128 px
 * - Inner artwork: 96x96 px (75% linear, 56.25% area)
 * - Outer transparent margin: 16 px on each side (12.5%)
 */
export const STORE_SAFE_ZONE = {
  canvasSize: 128,
  innerSize: 96,
  insetPx: 16,
  paddingPct: 12.5,
  linearRatio: 96 / 128,
  areaRatio: (96 * 96) / (128 * 128),
} as const;

export const BOUNDS = {
  paddingMin: 0,
  paddingMax: 25,
  radiusMin: 0,
  radiusMax: 50,
  disabledOpacityMin: 20,
  disabledOpacityMax: 100,
  maxFileBytes: 20 * 1024 * 1024,
  maxExtensionNameLength: 45,
  maxIconDirLength: 64,
} as const;

export type ExtIconSettings = {
  fitMode: FitMode;
  paddingPct: number;
  radiusPct: number;
  backgroundMode: BackgroundMode;
  backgroundColor: string;
  showSafeZone: boolean;
  include256: boolean;
  include512: boolean;
  includeDisabled: boolean;
  disabledOpacityPct: number;
  iconDir: string;
  extensionName: string;
};

export const DEFAULT_EXT_SETTINGS: ExtIconSettings = {
  fitMode: 'contain',
  paddingPct: 12.5,
  radiusPct: 18,
  backgroundMode: 'transparent',
  backgroundColor: '#FFFFFF',
  showSafeZone: true,
  include256: false,
  include512: false,
  includeDisabled: true,
  disabledOpacityPct: 65,
  iconDir: 'icons',
  extensionName: 'My Extension',
};

export type ExtErrorCode =
  | 'padding-range'
  | 'radius-range'
  | 'bg-hex'
  | 'disabled-opacity-range'
  | 'extension-name-length'
  | 'icon-dir-invalid';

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

export type SafeZoneMetrics = {
  canvasSize: number;
  innerSize: number;
  insetPx: number;
  linearRatio: number;
  areaRatio: number;
};

export type ExportIconEntry = {
  size: ExtIconSize;
  filename: string;
  disabled: boolean;
  required: boolean;
  manifestIncluded: boolean;
  roleKey: ExtIconRoleKey;
};

export type ZipEntry = {
  name: string;
  data: Uint8Array;
};

const SUPPORTED_MIME_SET: ReadonlySet<string> = new Set([
  'image/png',
  'image/svg+xml',
  'image/webp',
  'image/jpeg',
  'image/jpg',
]);

const SUPPORTED_EXTENSIONS: ReadonlyArray<string> = ['.png', '.svg', '.webp', '.jpg', '.jpeg'];

const SAFE_DIR_PATTERN = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/;

export function isSupportedImageInput(mimeType: string, fileName: string): boolean {
  const mime = mimeType.trim().toLowerCase();
  if (mime && SUPPORTED_MIME_SET.has(mime)) return true;
  const lower = fileName.trim().toLowerCase();
  return SUPPORTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function detectImageFormatLabel(mimeType: string, fileName: string): string {
  const mime = mimeType.trim().toLowerCase();
  const lower = fileName.trim().toLowerCase();
  if (mime === 'image/svg+xml' || lower.endsWith('.svg')) return 'SVG';
  if (mime === 'image/webp' || lower.endsWith('.webp')) return 'WebP';
  if (mime === 'image/jpeg' || mime === 'image/jpg' || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    return 'JPEG';
  }
  return 'PNG';
}

export function normalizeHexColor(raw: string): string | null {
  const trimmed = raw.trim();
  const shortMatch = /^#?([0-9a-fA-F]{3})$/.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].toUpperCase().split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  const fullMatch = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (fullMatch) {
    return `#${fullMatch[1].toUpperCase()}`;
  }
  return null;
}

export function normalizeIconDir(raw: string): string {
  return raw
    .trim()
    .replaceAll('\\', '/')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/{2,}/g, '/');
}

export function isValidIconDir(raw: string): boolean {
  const normalized = normalizeIconDir(raw);
  if (!normalized) return true;
  if (normalized.length > BOUNDS.maxIconDirLength) return false;
  if (normalized.split('/').some((part) => part === '.' || part === '..' || !part)) return false;
  return SAFE_DIR_PATTERN.test(normalized);
}

export function validateExtSettings(settings: ExtIconSettings): ExtErrorCode[] {
  const errors: ExtErrorCode[] = [];

  if (
    !Number.isFinite(settings.paddingPct) ||
    settings.paddingPct < BOUNDS.paddingMin ||
    settings.paddingPct > BOUNDS.paddingMax
  ) {
    errors.push('padding-range');
  }

  if (
    !Number.isFinite(settings.radiusPct) ||
    settings.radiusPct < BOUNDS.radiusMin ||
    settings.radiusPct > BOUNDS.radiusMax
  ) {
    errors.push('radius-range');
  }

  if (settings.backgroundMode === 'solid' && !normalizeHexColor(settings.backgroundColor)) {
    errors.push('bg-hex');
  }

  if (
    settings.includeDisabled &&
    (!Number.isFinite(settings.disabledOpacityPct) ||
      settings.disabledOpacityPct < BOUNDS.disabledOpacityMin ||
      settings.disabledOpacityPct > BOUNDS.disabledOpacityMax)
  ) {
    errors.push('disabled-opacity-range');
  }

  if (settings.extensionName.trim().length > BOUNDS.maxExtensionNameLength) {
    errors.push('extension-name-length');
  }

  if (!isValidIconDir(settings.iconDir)) {
    errors.push('icon-dir-invalid');
  }

  return errors;
}

export function computeCornerRadiusPx(size: number, radiusPct: number): number {
  const safeSize = Math.max(0, size);
  const clamped = Math.min(BOUNDS.radiusMax, Math.max(BOUNDS.radiusMin, radiusPct));
  return (safeSize * clamped) / 100;
}

export function computeStoreSafeZone(size: number): SafeZoneMetrics {
  const safeSize = Math.max(0, size);
  const insetPx = safeSize * (STORE_SAFE_ZONE.insetPx / STORE_SAFE_ZONE.canvasSize);
  const innerSize = safeSize - insetPx * 2;
  return {
    canvasSize: safeSize,
    innerSize,
    insetPx,
    linearRatio: STORE_SAFE_ZONE.linearRatio,
    areaRatio: STORE_SAFE_ZONE.areaRatio,
  };
}

/**
 * Computes source and destination draw rectangles for Canvas drawImage
 * under either `contain` or `cover` framing with symmetric percentage padding.
 */
export function computeDrawRect(
  srcW: number,
  srcH: number,
  targetSize: number,
  fitMode: FitMode,
  paddingPct: number,
): DrawRect {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const safeTarget = Math.max(1, targetSize);
  const padPct = Math.min(BOUNDS.paddingMax, Math.max(BOUNDS.paddingMin, paddingPct));

  const inset = (safeTarget * padPct) / 100;
  const innerSize = Math.max(1, safeTarget - inset * 2);

  if (fitMode === 'cover') {
    const srcRatio = safeSrcW / safeSrcH;
    let sw = safeSrcW;
    let sh = safeSrcH;
    let sx = 0;
    let sy = 0;

    if (srcRatio > 1) {
      sw = safeSrcH;
      sx = (safeSrcW - sw) / 2;
    } else if (srcRatio < 1) {
      sh = safeSrcW;
      sy = (safeSrcH - sh) / 2;
    }

    return { sx, sy, sw, sh, dx: inset, dy: inset, dw: innerSize, dh: innerSize };
  }

  const scale = Math.min(innerSize / safeSrcW, innerSize / safeSrcH);
  const dw = safeSrcW * scale;
  const dh = safeSrcH * scale;
  const dx = inset + (innerSize - dw) / 2;
  const dy = inset + (innerSize - dh) / 2;

  return { sx: 0, sy: 0, sw: safeSrcW, sh: safeSrcH, dx, dy, dw, dh };
}

/**
 * Converts a single RGBA pixel into a muted Rec. 709 grayscale pixel
 * for inactive/disabled browser toolbar icons.
 */
export function computeDisabledRgba(
  r: number,
  g: number,
  b: number,
  a: number,
  opacityPct: number,
): [number, number, number, number] {
  const clampedOpacity = Math.min(
    BOUNDS.disabledOpacityMax,
    Math.max(BOUNDS.disabledOpacityMin, opacityPct),
  );
  const luma = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const gray = Math.min(255, Math.max(0, luma));
  const scaledAlpha = Math.min(255, Math.max(0, Math.round((a * clampedOpacity) / 100)));
  return [gray, gray, gray, scaledAlpha];
}

export function iconFilename(size: ExtIconSize, disabled = false): string {
  return disabled ? `icon-${size}-disabled.png` : `icon-${size}.png`;
}

export function iconZipPath(iconDir: string, filename: string): string {
  const normalized = normalizeIconDir(iconDir);
  return normalized ? `${normalized}/${filename}` : filename;
}

export function getActiveExportEntries(settings: ExtIconSettings): ExportIconEntry[] {
  const list: ExportIconEntry[] = [];

  for (const spec of EXT_ICON_SPECS) {
    if (spec.size === 256 && !settings.include256) continue;
    if (spec.size === 512 && !settings.include512) continue;
    list.push({
      size: spec.size,
      filename: iconFilename(spec.size, false),
      disabled: false,
      required: spec.required,
      manifestIncluded: spec.manifestIncluded,
      roleKey: spec.roleKey,
    });
  }

  if (settings.includeDisabled) {
    list.push({
      size: 16,
      filename: iconFilename(16, true),
      disabled: true,
      required: false,
      manifestIncluded: false,
      roleKey: 'role16Disabled',
    });
    list.push({
      size: 32,
      filename: iconFilename(32, true),
      disabled: true,
      required: false,
      manifestIncluded: false,
      roleKey: 'role32Disabled',
    });
  }

  return list;
}

export function buildManifestV3Snippet(settings: ExtIconSettings): string {
  const cleanName = settings.extensionName.trim() || DEFAULT_EXT_SETTINGS.extensionName;
  const iconMap: Record<string, string> = {};
  for (const size of REQUIRED_EXT_SIZES) {
    iconMap[String(size)] = iconZipPath(settings.iconDir, iconFilename(size, false));
  }

  const manifest = {
    manifest_version: 3,
    name: cleanName,
    version: '1.0.0',
    icons: iconMap,
    action: {
      default_icon: iconMap,
      default_title: cleanName,
    },
  };

  return JSON.stringify(manifest, null, 2);
}

export function buildActionStateSnippet(settings: ExtIconSettings): string {
  const active16 = iconZipPath(settings.iconDir, iconFilename(16, false));
  const active32 = iconZipPath(settings.iconDir, iconFilename(32, false));
  const disabled16 = iconZipPath(settings.iconDir, iconFilename(16, true));
  const disabled32 = iconZipPath(settings.iconDir, iconFilename(32, true));

  return [
    'async function setExtensionIconState(tabId, enabled) {',
    '  const path = enabled',
    `    ? { 16: '${active16}', 32: '${active32}' }`,
    `    : { 16: '${disabled16}', 32: '${disabled32}' };`,
    '  await chrome.action.setIcon({ tabId, path });',
    '}',
  ].join('\n');
}

const CRC32_TABLE = (() => {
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

/**
 * Standard IEEE 802.3 CRC-32 checksum used by ZIP archives.
 * Verified vector: crc32(encoder.encode('123456789')) === 0xCBF43926
 */
export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function encodeDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getUTCFullYear()));
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = Math.floor(date.getUTCSeconds() / 2);

  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime, dosDate };
}

const UTF8_ENCODER = new TextEncoder();

export function estimateStoredZipSize(
  entries: ReadonlyArray<{ name: string; byteLength: number }>,
): number {
  let total = 22; // End of Central Directory record
  for (const entry of entries) {
    const nameLen = UTF8_ENCODER.encode(entry.name).length;
    total += 30 + nameLen + entry.byteLength; // Local file header + data
    total += 46 + nameLen; // Central directory header
  }
  return total;
}

/**
 * Builds an uncompressed (method 0 / STORE) ZIP archive in pure TypeScript.
 * PNG files are already deflate-compressed, so STORE yields fast, lossless packaging.
 */
export function buildStoredZip(
  entries: readonly ZipEntry[],
  modifiedDate: Date = new Date('2026-01-01T00:00:00.000Z'),
): Uint8Array {
  const { dosTime, dosDate } = encodeDosDateTime(modifiedDate);

  const encoded = entries.map((entry) => {
    const nameBytes = UTF8_ENCODER.encode(entry.name);
    const checksum = crc32(entry.data);
    return {
      nameBytes,
      data: entry.data,
      checksum,
    };
  });

  const headerSizes: number[] = encoded.map(
    (item) => 30 + item.nameBytes.length + item.data.length,
  );
  const centralSizes: number[] = encoded.map((item) => 46 + item.nameBytes.length);

  const localTotal = headerSizes.reduce((acc, n) => acc + n, 0);
  const centralTotal = centralSizes.reduce((acc, n) => acc + n, 0);
  const totalBytes = localTotal + centralTotal + 22;

  const out = new Uint8Array(totalBytes);
  const view = new DataView(out.buffer);

  let offset = 0;
  const localOffsets: number[] = [];

  for (const item of encoded) {
    localOffsets.push(offset);

    // Local file header signature
    view.setUint32(offset, 0x04034b50, true);
    view.setUint16(offset + 4, 20, true); // version needed: 2.0
    view.setUint16(offset + 6, 0x0800, true); // UTF-8 filename flag
    view.setUint16(offset + 8, 0, true); // method 0: STORE
    view.setUint16(offset + 10, dosTime, true);
    view.setUint16(offset + 12, dosDate, true);
    view.setUint32(offset + 14, item.checksum, true);
    view.setUint32(offset + 18, item.data.length, true);
    view.setUint32(offset + 22, item.data.length, true);
    view.setUint16(offset + 26, item.nameBytes.length, true);
    view.setUint16(offset + 28, 0, true); // extra field length
    offset += 30;

    out.set(item.nameBytes, offset);
    offset += item.nameBytes.length;

    out.set(item.data, offset);
    offset += item.data.length;
  }

  const centralStart = offset;

  for (let i = 0; i < encoded.length; i += 1) {
    const item = encoded[i];
    const localOffset = localOffsets[i];

    // Central directory file header signature
    view.setUint32(offset, 0x02014b50, true);
    view.setUint16(offset + 4, 20, true); // version made by
    view.setUint16(offset + 6, 20, true); // version needed
    view.setUint16(offset + 8, 0x0800, true); // UTF-8 filename flag
    view.setUint16(offset + 10, 0, true); // method 0: STORE
    view.setUint16(offset + 12, dosTime, true);
    view.setUint16(offset + 14, dosDate, true);
    view.setUint32(offset + 16, item.checksum, true);
    view.setUint32(offset + 20, item.data.length, true);
    view.setUint32(offset + 24, item.data.length, true);
    view.setUint16(offset + 28, item.nameBytes.length, true);
    view.setUint16(offset + 30, 0, true); // extra length
    view.setUint16(offset + 32, 0, true); // comment length
    view.setUint16(offset + 34, 0, true); // disk number start
    view.setUint16(offset + 36, 0, true); // internal attrs
    view.setUint32(offset + 38, 0, true); // external attrs
    view.setUint32(offset + 42, localOffset, true);
    offset += 46;

    out.set(item.nameBytes, offset);
    offset += item.nameBytes.length;
  }

  // End of Central Directory record
  view.setUint32(offset, 0x06054b50, true);
  view.setUint16(offset + 4, 0, true); // disk number
  view.setUint16(offset + 6, 0, true); // central dir disk
  view.setUint16(offset + 8, encoded.length, true);
  view.setUint16(offset + 10, encoded.length, true);
  view.setUint32(offset + 12, centralTotal, true);
  view.setUint32(offset + 16, centralStart, true);
  view.setUint16(offset + 20, 0, true); // comment length

  return out;
}
