export const BANNER_WIDTH = 2560;
export const BANNER_HEIGHT = 1440;
export const BANNER_ASPECT_RATIO = BANNER_WIDTH / BANNER_HEIGHT;

export const BANNER_MIN_WIDTH = 2048;
export const BANNER_MIN_HEIGHT = 1152;

export const BANNER_SAFE_BAND_HEIGHT = 423;
export const BANNER_SAFE_BAND_Y = (BANNER_HEIGHT - BANNER_SAFE_BAND_HEIGHT) / 2;

export const BANNER_TABLET_WIDTH = 1855;
export const BANNER_TABLET_X = (BANNER_WIDTH - BANNER_TABLET_WIDTH) / 2;

export const BANNER_MOBILE_WIDTH = 1546;
export const BANNER_MOBILE_X = (BANNER_WIDTH - BANNER_MOBILE_WIDTH) / 2;

export const BANNER_MAX_BYTES_DECIMAL = 6_000_000;
export const BANNER_MAX_BYTES_BINARY = 6 * 1024 * 1024;
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export const PREVIEW_CANVAS_WIDTH = 1280;
export const PREVIEW_CANVAS_HEIGHT = 720;

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 2.5;
export const MIN_PAN = -100;
export const MAX_PAN = 100;
export const MIN_TEXT_SCALE = 70;
export const MAX_TEXT_SCALE = 130;
export const MIN_JPEG_QUALITY = 0.5;
export const MAX_JPEG_QUALITY = 1;
export const DEFAULT_JPEG_QUALITY = 0.9;

export const MAX_OVERLAY_TITLE_LENGTH = 48;
export const MAX_OVERLAY_TAGLINE_LENGTH = 72;

export const ACCEPTED_IMAGE_MIMES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
];

export const ACCEPTED_IMAGE_EXTENSIONS: readonly string[] = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
];

export const BG_COLOR_SWATCHES: readonly string[] = [
  '#0B1220',
  '#0F172A',
  '#111827',
  '#1E1B4B',
  '#0C4A6E',
  '#14532D',
  '#FFFFFF',
];

export const TEXT_COLOR_SWATCHES: readonly string[] = [
  '#FFFFFF',
  '#F8FAFC',
  '#FDE68A',
  '#67E8F9',
  '#86EFAC',
  '#0F172A',
];

export type ZoneKey = 'tv' | 'desktop' | 'tablet' | 'mobile';
export type FitMode = 'cover' | 'contain';
export type ExportFormat = 'png' | 'jpeg';
export type TextAlignMode = 'left' | 'center' | 'right';
export type ComplianceStatus = 'pass' | 'warn' | 'fail';

export type Rect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type ZoneSpec = {
  key: ZoneKey;
  rect: Rect;
  color: string;
  fillAlpha: number;
  aspectRatio: number;
  areaPx: number;
  areaFraction: number;
  widthFraction: number;
  heightFraction: number;
  sideCropPx: number;
  topBottomCropPx: number;
};

export type GuideToggles = {
  tv: boolean;
  desktop: boolean;
  tablet: boolean;
  mobile: boolean;
  crosshair: boolean;
  dimOutside: boolean;
};

export type BannerFraming = {
  fitMode: FitMode;
  zoom: number;
  panX: number;
  panY: number;
  bgColor: string;
};

export type BannerTextOverlay = {
  enabled: boolean;
  title: string;
  tagline: string;
  color: string;
  scalePct: number;
  align: TextAlignMode;
  backdrop: boolean;
};

export type DrawRect = {
  dx: number;
  dy: number;
  dw: number;
  dh: number;
  overflowX: number;
  overflowY: number;
};

export type FileValidationError = 'empty' | 'tooLarge' | 'unsupported';

export type FileValidationResult =
  | { ok: true }
  | { ok: false; error: FileValidationError };

export type FileSizeCompliance = {
  status: ComplianceStatus;
  decimalFraction: number;
  binaryFraction: number;
  deltaFromDecimal: number;
  deltaFromBinary: number;
};

export type ResolutionCompliance = {
  status: ComplianceStatus;
  aspectRatio: number;
  aspectDrift: number;
  meetsIdeal: boolean;
  meetsMinimum: boolean;
  aspectOk: boolean;
};

export type BannerAuditResult = {
  resolution: ResolutionCompliance;
  fileSize: FileSizeCompliance;
  overall: ComplianceStatus;
};

export const DEFAULT_GUIDES: GuideToggles = {
  tv: true,
  desktop: true,
  tablet: true,
  mobile: true,
  crosshair: true,
  dimOutside: true,
};

export const DEFAULT_FRAMING: BannerFraming = {
  fitMode: 'cover',
  zoom: 1,
  panX: 0,
  panY: 0,
  bgColor: '#0B1220',
};

export const ZONE_ORDER: readonly ZoneKey[] = ['tv', 'desktop', 'tablet', 'mobile'];

function buildZoneSpec(key: ZoneKey, rect: Rect, color: string, fillAlpha: number): ZoneSpec {
  const totalArea = BANNER_WIDTH * BANNER_HEIGHT;
  const areaPx = rect.w * rect.h;
  return {
    key,
    rect,
    color,
    fillAlpha,
    aspectRatio: rect.w / rect.h,
    areaPx,
    areaFraction: areaPx / totalArea,
    widthFraction: rect.w / BANNER_WIDTH,
    heightFraction: rect.h / BANNER_HEIGHT,
    sideCropPx: (BANNER_WIDTH - rect.w) / 2,
    topBottomCropPx: (BANNER_HEIGHT - rect.h) / 2,
  };
}

export const BANNER_ZONES: Readonly<Record<ZoneKey, ZoneSpec>> = {
  tv: buildZoneSpec(
    'tv',
    { x: 0, y: 0, w: BANNER_WIDTH, h: BANNER_HEIGHT },
    '#60A5FA',
    0.04,
  ),
  desktop: buildZoneSpec(
    'desktop',
    { x: 0, y: BANNER_SAFE_BAND_Y, w: BANNER_WIDTH, h: BANNER_SAFE_BAND_HEIGHT },
    '#22D3EE',
    0.08,
  ),
  tablet: buildZoneSpec(
    'tablet',
    {
      x: BANNER_TABLET_X,
      y: BANNER_SAFE_BAND_Y,
      w: BANNER_TABLET_WIDTH,
      h: BANNER_SAFE_BAND_HEIGHT,
    },
    '#FBBF24',
    0.1,
  ),
  mobile: buildZoneSpec(
    'mobile',
    {
      x: BANNER_MOBILE_X,
      y: BANNER_SAFE_BAND_Y,
      w: BANNER_MOBILE_WIDTH,
      h: BANNER_SAFE_BAND_HEIGHT,
    },
    '#34D399',
    0.12,
  ),
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function sanitizeHexColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

export function validateBannerFile(file: {
  name: string;
  type: string;
  size: number;
}): FileValidationResult {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, error: 'empty' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'tooLarge' };
  }
  const lowerType = file.type.toLowerCase();
  const lowerName = file.name.toLowerCase();
  const mimeOk = ACCEPTED_IMAGE_MIMES.includes(lowerType);
  const extOk = ACCEPTED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!mimeOk && !(lowerType === '' && extOk)) {
    return { ok: false, error: 'unsupported' };
  }
  return { ok: true };
}

export function computeZoneCropRect(zone: ZoneKey): Rect {
  const spec = BANNER_ZONES[zone];
  return {
    x: spec.rect.x,
    y: spec.rect.y,
    w: spec.rect.w,
    h: spec.rect.h,
  };
}

export function computeFramedDrawRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  framing: Pick<BannerFraming, 'fitMode' | 'zoom' | 'panX' | 'panY'>,
): DrawRect {
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
    return { dx: 0, dy: 0, dw: 0, dh: 0, overflowX: 0, overflowY: 0 };
  }
  const zoom = clamp(framing.zoom, MIN_ZOOM, MAX_ZOOM);
  const panX = clamp(framing.panX, MIN_PAN, MAX_PAN) / 100;
  const panY = clamp(framing.panY, MIN_PAN, MAX_PAN) / 100;

  const baseScale =
    framing.fitMode === 'cover'
      ? Math.max(dstW / srcW, dstH / srcH)
      : Math.min(dstW / srcW, dstH / srcH);
  const scale = baseScale * zoom;

  const dw = srcW * scale;
  const dh = srcH * scale;
  const overflowX = dw - dstW;
  const overflowY = dh - dstH;

  // Center at pan=0. When zoomed or cropped (overflow > 0), pan slides across the available overflow.
  // When letterboxed (overflow < 0), pan shifts the artwork within the spare background margin.
  const dx = (dstW - dw) / 2 - panX * (Math.abs(overflowX) / 2);
  const dy = (dstH - dh) / 2 - panY * (Math.abs(overflowY) / 2);

  return { dx, dy, dw, dh, overflowX, overflowY };
}

export function evaluateFileSizeCompliance(sizeBytes: number): FileSizeCompliance {
  const safeBytes = Number.isFinite(sizeBytes) && sizeBytes > 0 ? sizeBytes : 0;
  const decimalFraction = safeBytes / BANNER_MAX_BYTES_DECIMAL;
  const binaryFraction = safeBytes / BANNER_MAX_BYTES_BINARY;
  const deltaFromDecimal = safeBytes - BANNER_MAX_BYTES_DECIMAL;
  const deltaFromBinary = safeBytes - BANNER_MAX_BYTES_BINARY;

  let status: ComplianceStatus = 'pass';
  if (safeBytes > BANNER_MAX_BYTES_BINARY) {
    status = 'fail';
  } else if (safeBytes > BANNER_MAX_BYTES_DECIMAL) {
    status = 'warn';
  }

  return {
    status,
    decimalFraction,
    binaryFraction,
    deltaFromDecimal,
    deltaFromBinary,
  };
}

export function evaluateResolutionCompliance(
  width: number,
  height: number,
): ResolutionCompliance {
  const w = Number.isFinite(width) && width > 0 ? width : 0;
  const h = Number.isFinite(height) && height > 0 ? height : 0;
  const aspectRatio = h > 0 ? w / h : 0;
  const aspectDrift = Math.abs(aspectRatio - BANNER_ASPECT_RATIO);
  const meetsIdeal = w >= BANNER_WIDTH && h >= BANNER_HEIGHT;
  const meetsMinimum = w >= BANNER_MIN_WIDTH && h >= BANNER_MIN_HEIGHT;
  const aspectOk = aspectDrift <= 0.03;

  let status: ComplianceStatus = 'pass';
  if (!meetsMinimum) {
    status = 'fail';
  } else if (!meetsIdeal || !aspectOk) {
    status = 'warn';
  }

  return {
    status,
    aspectRatio,
    aspectDrift,
    meetsIdeal,
    meetsMinimum,
    aspectOk,
  };
}

export function auditBannerSpecs(
  width: number,
  height: number,
  sizeBytes: number,
): BannerAuditResult {
  const resolution = evaluateResolutionCompliance(width, height);
  const fileSize = evaluateFileSizeCompliance(sizeBytes);
  const statuses: ComplianceStatus[] = [resolution.status, fileSize.status];
  let overall: ComplianceStatus = 'pass';
  if (statuses.includes('fail')) {
    overall = 'fail';
  } else if (statuses.includes('warn')) {
    overall = 'warn';
  }
  return { resolution, fileSize, overall };
}

export function buildExportFilename(baseName: string, format: ExportFormat): string {
  const stripped = baseName
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const stem = stripped || 'youtube-banner';
  const ext = format === 'jpeg' ? 'jpg' : 'png';
  return `${stem}-${BANNER_WIDTH}x${BANNER_HEIGHT}.${ext}`;
}

export function computeCrosshairGeometry(canvasW: number, canvasH: number): {
  centerX: number;
  centerY: number;
  mobileLeftX: number;
  mobileRightX: number;
  safeTopY: number;
  safeBottomY: number;
} {
  const scaleX = canvasW / BANNER_WIDTH;
  const scaleY = canvasH / BANNER_HEIGHT;
  const mobile = BANNER_ZONES.mobile.rect;
  return {
    centerX: canvasW / 2,
    centerY: canvasH / 2,
    mobileLeftX: mobile.x * scaleX,
    mobileRightX: (mobile.x + mobile.w) * scaleX,
    safeTopY: mobile.y * scaleY,
    safeBottomY: (mobile.y + mobile.h) * scaleY,
  };
}

export function computeTextBoxLayout(
  overlay: Pick<BannerTextOverlay, 'align' | 'scalePct'>,
  canvasW: number,
  canvasH: number,
): {
  safeRect: Rect;
  anchorX: number;
  centerY: number;
  titleFontPx: number;
  taglineFontPx: number;
  maxTextWidth: number;
  gapPx: number;
  padX: number;
  padY: number;
  textAlign: TextAlignMode;
} {
  const scaleX = canvasW / BANNER_WIDTH;
  const scaleY = canvasH / BANNER_HEIGHT;
  const safe = BANNER_ZONES.mobile.rect;
  const safeRect: Rect = {
    x: safe.x * scaleX,
    y: safe.y * scaleY,
    w: safe.w * scaleX,
    h: safe.h * scaleY,
  };

  const scaleFactor = clamp(overlay.scalePct, MIN_TEXT_SCALE, MAX_TEXT_SCALE) / 100;
  const padX = safeRect.w * 0.06;
  const padY = safeRect.h * 0.14;
  const maxTextWidth = safeRect.w - padX * 2;
  const titleFontPx = Math.round(safeRect.h * 0.29 * scaleFactor);
  const taglineFontPx = Math.round(safeRect.h * 0.115 * scaleFactor);
  const gapPx = Math.round(safeRect.h * 0.075 * scaleFactor);

  let anchorX = safeRect.x + safeRect.w / 2;
  if (overlay.align === 'left') {
    anchorX = safeRect.x + padX;
  } else if (overlay.align === 'right') {
    anchorX = safeRect.x + safeRect.w - padX;
  }

  return {
    safeRect,
    anchorX,
    centerY: safeRect.y + safeRect.h / 2,
    titleFontPx,
    taglineFontPx,
    maxTextWidth,
    gapPx,
    padX,
    padY,
    textAlign: overlay.align,
  };
}
