export type DiscordPresetId =
  | 'sticker'
  | 'emoji'
  | 'server-icon'
  | 'server-banner'
  | 'invite-splash'
  | 'avatar';

export type AvatarSize = 256 | 512;

export type FitMode = 'contain' | 'cover' | 'stretch';

export type BackgroundMode = 'transparent' | 'solid';

export type ExportFormat = 'image/png' | 'image/webp' | 'image/jpeg';

export type DiscordPresetSpec = {
  id: DiscordPresetId;
  width: number;
  height: number;
  aspectLabel: string;
  maxBytes: number;
  maxSizeLabel: string;
  recommendedFormat: ExportFormat;
  acceptedFormats: readonly ExportFormat[];
  supportsOutline: boolean;
  supportsAvatarToggle: boolean;
};

export type AssetOptions = {
  presetId: DiscordPresetId;
  avatarSize: AvatarSize;
  fit: FitMode;
  paddingPct: number;
  panXPct: number;
  panYPct: number;
  zoom: number;
  cornerRadiusPct: number;
  backgroundMode: BackgroundMode;
  backgroundColor: string;
  stickerBorderPx: number;
  stickerBorderColor: string;
  format: ExportFormat;
  qualityPct: number;
};

export type DrawRectResult = {
  targetW: number;
  targetH: number;
  padPx: number;
  borderReservePx: number;
  clipX: number;
  clipY: number;
  clipW: number;
  clipH: number;
  clipRadius: number;
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
};

export type ComplianceStatus = 'pass' | 'warn' | 'over';

export type ComplianceResult = {
  status: ComplianceStatus;
  sizeOk: boolean;
  formatRecommended: boolean;
  dimensionsMatch: boolean;
  maxBytes: number;
  outputBytes: number;
  usageFraction: number;
  overBytes: number;
};

export type ValidationErrorKey =
  | 'errorPaddingRange'
  | 'errorPanRange'
  | 'errorZoomRange'
  | 'errorRadiusRange'
  | 'errorBorderRange'
  | 'errorQualityRange'
  | 'errorBackgroundColor'
  | 'errorBorderColor';

export const BOUNDS = {
  minPaddingPct: 0,
  maxPaddingPct: 25,
  minPanPct: -50,
  maxPanPct: 50,
  minZoom: 1,
  maxZoom: 3,
  minRadiusPct: 0,
  maxRadiusPct: 50,
  minBorderPx: 0,
  maxBorderPx: 12,
  minQualityPct: 10,
  maxQualityPct: 100,
  maxUploadBytes: 50 * 1024 * 1024,
} as const;

export const PRESET_ORDER: readonly DiscordPresetId[] = [
  'sticker',
  'emoji',
  'server-icon',
  'server-banner',
  'invite-splash',
  'avatar',
];

export const FIT_ORDER: readonly FitMode[] = ['contain', 'cover', 'stretch'];

export const FORMAT_ORDER: readonly ExportFormat[] = ['image/png', 'image/webp', 'image/jpeg'];

export const AVATAR_SIZES: readonly AvatarSize[] = [256, 512];

export const ACCEPTED_INPUT_MIMES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'image/gif',
];

export const ACCEPTED_INPUT_EXTS: readonly string[] = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.svg',
  '.gif',
];

export const DISCORD_PRESETS: Readonly<Record<DiscordPresetId, DiscordPresetSpec>> = {
  sticker: {
    id: 'sticker',
    width: 320,
    height: 320,
    aspectLabel: '1:1',
    maxBytes: 512 * 1024,
    maxSizeLabel: '512 KB',
    recommendedFormat: 'image/png',
    acceptedFormats: ['image/png'],
    supportsOutline: true,
    supportsAvatarToggle: false,
  },
  emoji: {
    id: 'emoji',
    width: 128,
    height: 128,
    aspectLabel: '1:1',
    maxBytes: 256 * 1024,
    maxSizeLabel: '256 KB',
    recommendedFormat: 'image/png',
    acceptedFormats: ['image/png', 'image/jpeg', 'image/webp'],
    supportsOutline: false,
    supportsAvatarToggle: false,
  },
  'server-icon': {
    id: 'server-icon',
    width: 512,
    height: 512,
    aspectLabel: '1:1',
    maxBytes: 10 * 1024 * 1024,
    maxSizeLabel: '10 MB',
    recommendedFormat: 'image/png',
    acceptedFormats: ['image/png', 'image/jpeg'],
    supportsOutline: false,
    supportsAvatarToggle: false,
  },
  'server-banner': {
    id: 'server-banner',
    width: 960,
    height: 540,
    aspectLabel: '16:9',
    maxBytes: 10 * 1024 * 1024,
    maxSizeLabel: '10 MB',
    recommendedFormat: 'image/jpeg',
    acceptedFormats: ['image/png', 'image/jpeg', 'image/webp'],
    supportsOutline: false,
    supportsAvatarToggle: false,
  },
  'invite-splash': {
    id: 'invite-splash',
    width: 1920,
    height: 1080,
    aspectLabel: '16:9',
    maxBytes: 10 * 1024 * 1024,
    maxSizeLabel: '10 MB',
    recommendedFormat: 'image/jpeg',
    acceptedFormats: ['image/png', 'image/jpeg', 'image/webp'],
    supportsOutline: false,
    supportsAvatarToggle: false,
  },
  avatar: {
    id: 'avatar',
    width: 256,
    height: 256,
    aspectLabel: '1:1',
    maxBytes: 10 * 1024 * 1024,
    maxSizeLabel: '10 MB',
    recommendedFormat: 'image/png',
    acceptedFormats: ['image/png', 'image/jpeg', 'image/webp'],
    supportsOutline: false,
    supportsAvatarToggle: true,
  },
};

export const DEFAULT_OPTIONS: AssetOptions = {
  presetId: 'sticker',
  avatarSize: 256,
  fit: 'contain',
  paddingPct: 6,
  panXPct: 0,
  panYPct: 0,
  zoom: 1,
  cornerRadiusPct: 0,
  backgroundMode: 'transparent',
  backgroundColor: '#5865f2',
  stickerBorderPx: 8,
  stickerBorderColor: '#ffffff',
  format: 'image/png',
  qualityPct: 92,
};

export const SAMPLE_SOURCE_SIZE = 512;
export const SAMPLE_BASE_NAME = 'lumi-mascot';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_RE.test(value.trim());
}

export function isAcceptedInputFile(mime: string, filename: string): boolean {
  const normalizedMime = mime.trim().toLowerCase();
  if (normalizedMime && ACCEPTED_INPUT_MIMES.includes(normalizedMime)) {
    return true;
  }
  const lowerName = filename.trim().toLowerCase();
  return ACCEPTED_INPUT_EXTS.some((ext) => lowerName.endsWith(ext));
}

export function resolvePresetDimensions(
  presetId: DiscordPresetId,
  avatarSize: AvatarSize = 256,
): { width: number; height: number } {
  const spec = DISCORD_PRESETS[presetId];
  if (presetId === 'avatar') {
    const dim = avatarSize === 512 ? 512 : 256;
    return { width: dim, height: dim };
  }
  return { width: spec.width, height: spec.height };
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function validateAssetOptions(options: AssetOptions): ValidationErrorKey[] {
  const errors: ValidationErrorKey[] = [];
  if (
    !Number.isFinite(options.paddingPct) ||
    options.paddingPct < BOUNDS.minPaddingPct ||
    options.paddingPct > BOUNDS.maxPaddingPct
  ) {
    errors.push('errorPaddingRange');
  }
  if (
    !Number.isFinite(options.panXPct) ||
    options.panXPct < BOUNDS.minPanPct ||
    options.panXPct > BOUNDS.maxPanPct ||
    !Number.isFinite(options.panYPct) ||
    options.panYPct < BOUNDS.minPanPct ||
    options.panYPct > BOUNDS.maxPanPct
  ) {
    errors.push('errorPanRange');
  }
  if (
    !Number.isFinite(options.zoom) ||
    options.zoom < BOUNDS.minZoom ||
    options.zoom > BOUNDS.maxZoom
  ) {
    errors.push('errorZoomRange');
  }
  if (
    !Number.isFinite(options.cornerRadiusPct) ||
    options.cornerRadiusPct < BOUNDS.minRadiusPct ||
    options.cornerRadiusPct > BOUNDS.maxRadiusPct
  ) {
    errors.push('errorRadiusRange');
  }
  if (
    !Number.isFinite(options.stickerBorderPx) ||
    options.stickerBorderPx < BOUNDS.minBorderPx ||
    options.stickerBorderPx > BOUNDS.maxBorderPx
  ) {
    errors.push('errorBorderRange');
  }
  if (
    !Number.isFinite(options.qualityPct) ||
    options.qualityPct < BOUNDS.minQualityPct ||
    options.qualityPct > BOUNDS.maxQualityPct
  ) {
    errors.push('errorQualityRange');
  }
  if (options.backgroundMode === 'solid' && !isValidHexColor(options.backgroundColor)) {
    errors.push('errorBackgroundColor');
  }
  if (options.stickerBorderPx > 0 && !isValidHexColor(options.stickerBorderColor)) {
    errors.push('errorBorderColor');
  }
  return errors;
}

export function resolveEffectiveBackground(
  mode: BackgroundMode,
  color: string,
  format: ExportFormat,
): string | null {
  if (mode === 'solid') {
    return isValidHexColor(color) ? color.trim() : '#5865f2';
  }
  if (format === 'image/jpeg') {
    return '#ffffff';
  }
  return null;
}

export function computeDrawRect(params: {
  sourceW: number;
  sourceH: number;
  targetW: number;
  targetH: number;
  fit: FitMode;
  paddingPct: number;
  panXPct: number;
  panYPct: number;
  zoom: number;
  cornerRadiusPct: number;
  borderReservePx?: number;
}): DrawRectResult {
  const targetW = Math.max(1, Math.round(params.targetW));
  const targetH = Math.max(1, Math.round(params.targetH));
  const sourceW = Math.max(1, params.sourceW);
  const sourceH = Math.max(1, params.sourceH);
  const minTarget = Math.min(targetW, targetH);

  const paddingPct = clampNumber(params.paddingPct, BOUNDS.minPaddingPct, BOUNDS.maxPaddingPct);
  const panXPct = clampNumber(params.panXPct, BOUNDS.minPanPct, BOUNDS.maxPanPct);
  const panYPct = clampNumber(params.panYPct, BOUNDS.minPanPct, BOUNDS.maxPanPct);
  const zoom = clampNumber(params.zoom, BOUNDS.minZoom, BOUNDS.maxZoom);
  const cornerRadiusPct = clampNumber(
    params.cornerRadiusPct,
    BOUNDS.minRadiusPct,
    BOUNDS.maxRadiusPct,
  );

  const padPx = Math.round((minTarget * paddingPct) / 100);
  const requestedBorder = clampNumber(
    params.borderReservePx ?? 0,
    BOUNDS.minBorderPx,
    BOUNDS.maxBorderPx,
  );
  const maxSafeBorder = Math.max(0, Math.floor((minTarget - padPx * 2) * 0.25));
  const borderReservePx = Math.min(requestedBorder, maxSafeBorder);

  const inset = padPx + borderReservePx;
  const clipX = inset;
  const clipY = inset;
  const clipW = Math.max(1, targetW - inset * 2);
  const clipH = Math.max(1, targetH - inset * 2);
  const clipRadius = (Math.min(clipW, clipH) * cornerRadiusPct) / 100;

  let baseW = clipW;
  let baseH = clipH;

  if (params.fit === 'contain') {
    const scale = Math.min(clipW / sourceW, clipH / sourceH);
    baseW = sourceW * scale;
    baseH = sourceH * scale;
  } else if (params.fit === 'cover') {
    const scale = Math.max(clipW / sourceW, clipH / sourceH);
    baseW = sourceW * scale;
    baseH = sourceH * scale;
  } else {
    baseW = clipW;
    baseH = clipH;
  }

  const drawW = baseW * zoom;
  const drawH = baseH * zoom;

  const centerX = clipX + (clipW - drawW) / 2;
  const centerY = clipY + (clipH - drawH) / 2;

  const overflowX = drawW - clipW;
  const overflowY = drawH - clipH;
  const shiftX = (panXPct / 100) * (Math.abs(overflowX) > 1 ? Math.abs(overflowX) : clipW * 0.6);
  const shiftY = (panYPct / 100) * (Math.abs(overflowY) > 1 ? Math.abs(overflowY) : clipH * 0.6);

  return {
    targetW,
    targetH,
    padPx,
    borderReservePx,
    clipX,
    clipY,
    clipW,
    clipH,
    clipRadius,
    drawX: centerX + shiftX,
    drawY: centerY + shiftY,
    drawW,
    drawH,
  };
}

export function checkDiscordCompliance(params: {
  presetId: DiscordPresetId;
  avatarSize: AvatarSize;
  format: ExportFormat;
  outputBytes: number;
  outputWidth: number;
  outputHeight: number;
}): ComplianceResult {
  const spec = DISCORD_PRESETS[params.presetId];
  const expected = resolvePresetDimensions(params.presetId, params.avatarSize);
  const safeBytes = Math.max(0, Math.round(params.outputBytes));
  const sizeOk = safeBytes <= spec.maxBytes;
  const formatRecommended = spec.acceptedFormats.includes(params.format);
  const dimensionsMatch =
    Math.round(params.outputWidth) === expected.width &&
    Math.round(params.outputHeight) === expected.height;
  const usageFraction = spec.maxBytes > 0 ? safeBytes / spec.maxBytes : 0;
  const overBytes = Math.max(0, safeBytes - spec.maxBytes);

  let status: ComplianceStatus = 'pass';
  if (!sizeOk) {
    status = 'over';
  } else if (!formatRecommended || !dimensionsMatch) {
    status = 'warn';
  }

  return {
    status,
    sizeOk,
    formatRecommended,
    dimensionsMatch,
    maxBytes: spec.maxBytes,
    outputBytes: safeBytes,
    usageFraction,
    overBytes,
  };
}

export function formatExtensionForMime(format: ExportFormat): string {
  if (format === 'image/jpeg') return 'jpg';
  if (format === 'image/webp') return 'webp';
  return 'png';
}

export function buildDiscordFilename(
  originalName: string,
  presetId: DiscordPresetId,
  width: number,
  height: number,
  format: ExportFormat,
): string {
  const withoutExt = originalName.trim().replace(/\.[^/.]+$/, '');
  const sanitized = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const base = sanitized || 'discord-asset';
  const ext = formatExtensionForMime(format);
  return `${base}-${presetId}-${Math.round(width)}x${Math.round(height)}.${ext}`;
}

export function quantizeChannel(value: number, levels: number): number {
  const safeLevels = Math.max(2, Math.min(256, Math.round(levels)));
  if (safeLevels >= 256) return value;
  const step = 255 / (safeLevels - 1);
  return Math.round(Math.round(value / step) * step);
}

export async function findOptimalQuality(
  measureBytes: (qualityPct: number) => Promise<number>,
  maxBytes: number,
  startQualityPct = 92,
  minQualityPct = BOUNDS.minQualityPct,
): Promise<{ qualityPct: number; bytes: number; withinLimit: boolean }> {
  const hiStart = Math.round(clampNumber(startQualityPct, minQualityPct, 100));
  const loFloor = Math.round(clampNumber(minQualityPct, 1, hiStart));

  const startBytes = await measureBytes(hiStart);
  if (startBytes <= maxBytes) {
    return { qualityPct: hiStart, bytes: startBytes, withinLimit: true };
  }

  let lo = loFloor;
  let hi = hiStart;
  let bestQuality = loFloor;
  let bestBytes = await measureBytes(loFloor);

  if (bestBytes > maxBytes) {
    return { qualityPct: loFloor, bytes: bestBytes, withinLimit: false };
  }

  for (let i = 0; i < 7 && hi - lo > 1; i += 1) {
    const mid = Math.floor((lo + hi) / 2);
    const bytes = await measureBytes(mid);
    if (bytes <= maxBytes) {
      bestQuality = mid;
      bestBytes = bytes;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return { qualityPct: bestQuality, bytes: bestBytes, withinLimit: bestBytes <= maxBytes };
}

export function formatKiB(bytes: number, decimals = 1): string {
  const safe = Math.max(0, bytes);
  if (safe >= 1024 * 1024) {
    return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
  }
  const kib = safe / 1024;
  return `${kib.toFixed(kib >= 100 ? 0 : decimals)} KB`;
}
