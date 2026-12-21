export type PlatformGroup = 'ios' | 'play-store' | 'android-mipmap' | 'android-adaptive';
export type FitMode = 'contain' | 'cover';
export type WallpaperTheme = 'light' | 'dark';

export type StoreIconRoleKey =
  | 'roleIos1024'
  | 'roleIos180'
  | 'roleIos167'
  | 'roleIos152'
  | 'roleIos120'
  | 'roleIos87'
  | 'roleIos80'
  | 'roleIos76'
  | 'roleIos60'
  | 'roleIos58'
  | 'roleIos40'
  | 'rolePlay512'
  | 'roleAndroidMdpi'
  | 'roleAndroidHdpi'
  | 'roleAndroidXhdpi'
  | 'roleAndroidXxhdpi'
  | 'roleAndroidXxxhdpi'
  | 'roleAndroidAdaptive';

export type StoreIconSpec = {
  id: string;
  platform: PlatformGroup;
  size: number;
  filename: string;
  zipPath: string;
  roleKey: StoreIconRoleKey;
  noAlphaRequired: boolean;
  adaptiveForeground: boolean;
  densityLabel?: string;
};

export const IOS_ICON_SPECS: ReadonlyArray<StoreIconSpec> = [
  {
    id: 'ios-1024',
    platform: 'ios',
    size: 1024,
    filename: 'icon-1024.png',
    zipPath: 'ios/icon-1024.png',
    roleKey: 'roleIos1024',
    noAlphaRequired: true,
    adaptiveForeground: false,
  },
  {
    id: 'ios-180',
    platform: 'ios',
    size: 180,
    filename: 'icon-180.png',
    zipPath: 'ios/icon-180.png',
    roleKey: 'roleIos180',
    noAlphaRequired: true,
    adaptiveForeground: false,
  },
  {
    id: 'ios-167',
    platform: 'ios',
    size: 167,
    filename: 'icon-167.png',
    zipPath: 'ios/icon-167.png',
    roleKey: 'roleIos167',
    noAlphaRequired: true,
    adaptiveForeground: false,
  },
  {
    id: 'ios-152',
    platform: 'ios',
    size: 152,
    filename: 'icon-152.png',
    zipPath: 'ios/icon-152.png',
    roleKey: 'roleIos152',
    noAlphaRequired: true,
    adaptiveForeground: false,
  },
  {
    id: 'ios-120',
    platform: 'ios',
    size: 120,
    filename: 'icon-120.png',
    zipPath: 'ios/icon-120.png',
    roleKey: 'roleIos120',
    noAlphaRequired: true,
    adaptiveForeground: false,
  },
  {
    id: 'ios-87',
    platform: 'ios',
    size: 87,
    filename: 'icon-87.png',
    zipPath: 'ios/icon-87.png',
    roleKey: 'roleIos87',
    noAlphaRequired: true,
    adaptiveForeground: false,
  },
  {
    id: 'ios-80',
    platform: 'ios',
    size: 80,
    filename: 'icon-80.png',
    zipPath: 'ios/icon-80.png',
    roleKey: 'roleIos80',
    noAlphaRequired: true,
    adaptiveForeground: false,
  },
  {
    id: 'ios-76',
    platform: 'ios',
    size: 76,
    filename: 'icon-76.png',
    zipPath: 'ios/icon-76.png',
    roleKey: 'roleIos76',
    noAlphaRequired: true,
    adaptiveForeground: false,
  },
  {
    id: 'ios-60',
    platform: 'ios',
    size: 60,
    filename: 'icon-60.png',
    zipPath: 'ios/icon-60.png',
    roleKey: 'roleIos60',
    noAlphaRequired: true,
    adaptiveForeground: false,
  },
  {
    id: 'ios-58',
    platform: 'ios',
    size: 58,
    filename: 'icon-58.png',
    zipPath: 'ios/icon-58.png',
    roleKey: 'roleIos58',
    noAlphaRequired: true,
    adaptiveForeground: false,
  },
  {
    id: 'ios-40',
    platform: 'ios',
    size: 40,
    filename: 'icon-40.png',
    zipPath: 'ios/icon-40.png',
    roleKey: 'roleIos40',
    noAlphaRequired: true,
    adaptiveForeground: false,
  },
];

export const PLAY_STORE_SPEC: StoreIconSpec = {
  id: 'play-512',
  platform: 'play-store',
  size: 512,
  filename: 'play-store-512.png',
  zipPath: 'play-store-512.png',
  roleKey: 'rolePlay512',
  noAlphaRequired: false,
  adaptiveForeground: false,
};

export const ANDROID_MIPMAP_SPECS: ReadonlyArray<StoreIconSpec> = [
  {
    id: 'android-mdpi',
    platform: 'android-mipmap',
    size: 48,
    filename: 'ic_launcher.png',
    zipPath: 'android/mipmap-mdpi/ic_launcher.png',
    roleKey: 'roleAndroidMdpi',
    noAlphaRequired: false,
    adaptiveForeground: false,
    densityLabel: 'mdpi',
  },
  {
    id: 'android-hdpi',
    platform: 'android-mipmap',
    size: 72,
    filename: 'ic_launcher.png',
    zipPath: 'android/mipmap-hdpi/ic_launcher.png',
    roleKey: 'roleAndroidHdpi',
    noAlphaRequired: false,
    adaptiveForeground: false,
    densityLabel: 'hdpi',
  },
  {
    id: 'android-xhdpi',
    platform: 'android-mipmap',
    size: 96,
    filename: 'ic_launcher.png',
    zipPath: 'android/mipmap-xhdpi/ic_launcher.png',
    roleKey: 'roleAndroidXhdpi',
    noAlphaRequired: false,
    adaptiveForeground: false,
    densityLabel: 'xhdpi',
  },
  {
    id: 'android-xxhdpi',
    platform: 'android-mipmap',
    size: 144,
    filename: 'ic_launcher.png',
    zipPath: 'android/mipmap-xxhdpi/ic_launcher.png',
    roleKey: 'roleAndroidXxhdpi',
    noAlphaRequired: false,
    adaptiveForeground: false,
    densityLabel: 'xxhdpi',
  },
  {
    id: 'android-xxxhdpi',
    platform: 'android-mipmap',
    size: 192,
    filename: 'ic_launcher.png',
    zipPath: 'android/mipmap-xxxhdpi/ic_launcher.png',
    roleKey: 'roleAndroidXxxhdpi',
    noAlphaRequired: false,
    adaptiveForeground: false,
    densityLabel: 'xxxhdpi',
  },
];

export const ANDROID_ADAPTIVE_SPEC: StoreIconSpec = {
  id: 'android-adaptive-432',
  platform: 'android-adaptive',
  size: 432,
  filename: 'ic_launcher_foreground.png',
  zipPath: 'android/mipmap-xxxhdpi/ic_launcher_foreground.png',
  roleKey: 'roleAndroidAdaptive',
  noAlphaRequired: false,
  adaptiveForeground: true,
  densityLabel: 'xxxhdpi adaptive',
};

export const ALL_STORE_ICON_SPECS: ReadonlyArray<StoreIconSpec> = [
  ...IOS_ICON_SPECS,
  PLAY_STORE_SPEC,
  ...ANDROID_MIPMAP_SPECS,
  ANDROID_ADAPTIVE_SPEC,
];

/**
 * Android adaptive icon foreground safe-zone specification:
 * - Canvas: 108dp x 108dp -> 432 x 432 px at xxxhdpi (4x)
 * - 66% safe-zone keyline: 285.12 px inner span, 73.44 px inset per side (17% padding)
 */
export const ADAPTIVE_SAFE_ZONE = {
  canvasSize: 432,
  safeRatio: 0.66,
  paddingPct: 17,
  innerSizePx: 432 * 0.66,
  insetPx: (432 - 432 * 0.66) / 2,
  squareAreaRatio: 0.66 * 0.66,
  circleAreaRatio: Math.PI * 0.33 * 0.33,
} as const;

export const IOS_SQUIRCLE_RADIUS_PCT = 22.37;
export const PLAY_STORE_RADIUS_PCT = 20;

export const BOUNDS = {
  paddingMin: 0,
  paddingMax: 25,
  maxFileBytes: 20 * 1024 * 1024,
  maxAppNameLength: 30,
} as const;

export type StoreIconSettings = {
  fitMode: FitMode;
  paddingPct: number;
  backgroundColor: string;
  flattenIosAlpha: boolean;
  showSafeZone: boolean;
  includeIos: boolean;
  includePlayStore: boolean;
  includeAndroidMipmap: boolean;
  includeAndroidAdaptive: boolean;
  adaptiveSafePadding: boolean;
  appName: string;
};

export const DEFAULT_STORE_SETTINGS: StoreIconSettings = {
  fitMode: 'contain',
  paddingPct: 0,
  backgroundColor: '#FFFFFF',
  flattenIosAlpha: true,
  showSafeZone: true,
  includeIos: true,
  includePlayStore: true,
  includeAndroidMipmap: true,
  includeAndroidAdaptive: true,
  adaptiveSafePadding: true,
  appName: 'My App',
};

export type StoreErrorCode =
  | 'padding-range'
  | 'bg-hex'
  | 'app-name-length'
  | 'no-platform-selected';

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

export type AdaptiveZoneMetrics = {
  canvasSize: number;
  innerSize: number;
  insetPx: number;
  safeRatio: number;
  squareAreaRatio: number;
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
  if (
    mime === 'image/jpeg' ||
    mime === 'image/jpg' ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg')
  ) {
    return 'JPEG';
  }
  return 'PNG';
}

export function normalizeHexColor(raw: string): string | null {
  const trimmed = raw.trim();
  const shortMatch = /^#?([0-9a-fA-F]{3})$/.exec(trimmed);
  if (shortMatch) {
    const parts = shortMatch[1].toUpperCase().split('');
    return `#${parts[0]}${parts[0]}${parts[1]}${parts[1]}${parts[2]}${parts[2]}`;
  }
  const fullMatch = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (fullMatch) {
    return `#${fullMatch[1].toUpperCase()}`;
  }
  return null;
}

export function validateStoreSettings(settings: StoreIconSettings): StoreErrorCode[] {
  const errors: StoreErrorCode[] = [];

  if (
    !Number.isFinite(settings.paddingPct) ||
    settings.paddingPct < BOUNDS.paddingMin ||
    settings.paddingPct > BOUNDS.paddingMax
  ) {
    errors.push('padding-range');
  }

  if (!normalizeHexColor(settings.backgroundColor)) {
    errors.push('bg-hex');
  }

  if (settings.appName.trim().length > BOUNDS.maxAppNameLength) {
    errors.push('app-name-length');
  }

  if (
    !settings.includeIos &&
    !settings.includePlayStore &&
    !settings.includeAndroidMipmap &&
    !settings.includeAndroidAdaptive
  ) {
    errors.push('no-platform-selected');
  }

  return errors;
}

export function hasTransparentPixels(rgbaData: Uint8ClampedArray): boolean {
  for (let i = 3; i < rgbaData.length; i += 4) {
    if (rgbaData[i] < 250) return true;
  }
  return false;
}

export function computeAdaptiveSafeZone(size: number): AdaptiveZoneMetrics {
  const safeSize = Math.max(0, size);
  const innerSize = safeSize * ADAPTIVE_SAFE_ZONE.safeRatio;
  const insetPx = (safeSize - innerSize) / 2;
  return {
    canvasSize: safeSize,
    innerSize,
    insetPx,
    safeRatio: ADAPTIVE_SAFE_ZONE.safeRatio,
    squareAreaRatio: ADAPTIVE_SAFE_ZONE.squareAreaRatio,
  };
}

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

export function getEffectivePaddingPct(
  spec: StoreIconSpec,
  settings: StoreIconSettings,
): number {
  if (spec.adaptiveForeground && settings.adaptiveSafePadding) {
    return Math.max(settings.paddingPct, ADAPTIVE_SAFE_ZONE.paddingPct);
  }
  return settings.paddingPct;
}

export function getActiveExportSpecs(settings: StoreIconSettings): StoreIconSpec[] {
  const active: StoreIconSpec[] = [];
  if (settings.includeIos) {
    active.push(...IOS_ICON_SPECS);
  }
  if (settings.includePlayStore) {
    active.push(PLAY_STORE_SPEC);
  }
  if (settings.includeAndroidMipmap) {
    active.push(...ANDROID_MIPMAP_SPECS);
  }
  if (settings.includeAndroidAdaptive) {
    active.push(ANDROID_ADAPTIVE_SPEC);
  }
  return active;
}

export function countZipFiles(settings: StoreIconSettings): number {
  const pngCount = getActiveExportSpecs(settings).length;
  return pngCount + (settings.includeIos ? 1 : 0);
}

type XcodeIconImageEntry = {
  filename: string;
  idiom: 'iphone' | 'ipad' | 'ios-marketing';
  scale: '1x' | '2x' | '3x';
  size: string;
};

const XCODE_IMAGE_SLOTS: ReadonlyArray<XcodeIconImageEntry> = [
  { filename: 'icon-40.png', idiom: 'iphone', scale: '2x', size: '20x20' },
  { filename: 'icon-60.png', idiom: 'iphone', scale: '3x', size: '20x20' },
  { filename: 'icon-58.png', idiom: 'iphone', scale: '2x', size: '29x29' },
  { filename: 'icon-87.png', idiom: 'iphone', scale: '3x', size: '29x29' },
  { filename: 'icon-80.png', idiom: 'iphone', scale: '2x', size: '40x40' },
  { filename: 'icon-120.png', idiom: 'iphone', scale: '3x', size: '40x40' },
  { filename: 'icon-120.png', idiom: 'iphone', scale: '2x', size: '60x60' },
  { filename: 'icon-180.png', idiom: 'iphone', scale: '3x', size: '60x60' },
  { filename: 'icon-40.png', idiom: 'ipad', scale: '2x', size: '20x20' },
  { filename: 'icon-58.png', idiom: 'ipad', scale: '2x', size: '29x29' },
  { filename: 'icon-80.png', idiom: 'ipad', scale: '2x', size: '40x40' },
  { filename: 'icon-76.png', idiom: 'ipad', scale: '1x', size: '76x76' },
  { filename: 'icon-152.png', idiom: 'ipad', scale: '2x', size: '76x76' },
  { filename: 'icon-167.png', idiom: 'ipad', scale: '2x', size: '83.5x83.5' },
  { filename: 'icon-1024.png', idiom: 'ios-marketing', scale: '1x', size: '1024x1024' },
];

/**
 * Generates an Xcode AppIcon.appiconset Contents.json referencing all 11 iOS PNG files.
 */
export function buildXcodeContentsJson(): string {
  const catalog = {
    images: XCODE_IMAGE_SLOTS,
    info: {
      author: 'xcode',
      version: 1,
    },
  };
  return JSON.stringify(catalog, null, 2);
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
  let total = 22;
  for (const entry of entries) {
    const nameLen = UTF8_ENCODER.encode(entry.name).length;
    total += 30 + nameLen + entry.byteLength;
    total += 46 + nameLen;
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

    view.setUint32(offset, 0x04034b50, true);
    view.setUint16(offset + 4, 20, true);
    view.setUint16(offset + 6, 0x0800, true);
    view.setUint16(offset + 8, 0, true);
    view.setUint16(offset + 10, dosTime, true);
    view.setUint16(offset + 12, dosDate, true);
    view.setUint32(offset + 14, item.checksum, true);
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

  const centralStart = offset;

  for (let i = 0; i < encoded.length; i += 1) {
    const item = encoded[i];
    const localOffset = localOffsets[i];

    view.setUint32(offset, 0x02014b50, true);
    view.setUint16(offset + 4, 20, true);
    view.setUint16(offset + 6, 20, true);
    view.setUint16(offset + 8, 0x0800, true);
    view.setUint16(offset + 10, 0, true);
    view.setUint16(offset + 12, dosTime, true);
    view.setUint16(offset + 14, dosDate, true);
    view.setUint32(offset + 16, item.checksum, true);
    view.setUint32(offset + 20, item.data.length, true);
    view.setUint32(offset + 24, item.data.length, true);
    view.setUint16(offset + 28, item.nameBytes.length, true);
    view.setUint16(offset + 30, 0, true);
    view.setUint16(offset + 32, 0, true);
    view.setUint16(offset + 34, 0, true);
    view.setUint16(offset + 36, 0, true);
    view.setUint32(offset + 38, 0, true);
    view.setUint32(offset + 42, localOffset, true);
    offset += 46;

    out.set(item.nameBytes, offset);
    offset += item.nameBytes.length;
  }

  view.setUint32(offset, 0x06054b50, true);
  view.setUint16(offset + 4, 0, true);
  view.setUint16(offset + 6, 0, true);
  view.setUint16(offset + 8, encoded.length, true);
  view.setUint16(offset + 10, encoded.length, true);
  view.setUint32(offset + 12, centralTotal, true);
  view.setUint32(offset + 16, centralStart, true);
  view.setUint16(offset + 20, 0, true);

  return out;
}
