export type WatermarkMode = 'text' | 'logo';

export type PlacementMode = 'anchor' | 'tile';

export type AnchorPoint =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export type FontFamilyId = 'sans' | 'serif' | 'mono';

export type TextBackdropStyle = 'none' | 'shadow' | 'pill';

export type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp';

export type PresetId =
  | 'subtle-corner'
  | 'bold-diagonal-tile'
  | 'frosted-pill'
  | 'center-draft';

export interface WatermarkSettings {
  mode: WatermarkMode;
  placement: PlacementMode;
  text: string;
  fontFamily: FontFamilyId;
  bold: boolean;
  italic: boolean;
  textSizePct: number;
  logoScalePct: number;
  colorHex: string;
  opacityPct: number;
  backdropStyle: TextBackdropStyle;
  badgeHex: string;
  badgeOpacityPct: number;
  anchor: AnchorPoint;
  marginPct: number;
  rotationDeg: number;
  tileAngleDeg: number;
  tileGapXPct: number;
  tileGapYPct: number;
  tileStagger: boolean;
}

export interface AnchorPositionResult {
  centerX: number;
  centerY: number;
  marginPx: number;
  bboxWidth: number;
  bboxHeight: number;
  rotationRad: number;
  clamped: boolean;
}

export interface TilePoint {
  x: number;
  y: number;
  row: number;
  col: number;
}

export interface TileGridResult {
  points: TilePoint[];
  stepX: number;
  stepY: number;
  angleRad: number;
  count: number;
  capped: boolean;
}

export interface LogoDimensions {
  width: number;
  height: number;
  scaleRatio: number;
}

export interface PillMetrics {
  padX: number;
  padY: number;
  width: number;
  height: number;
  radius: number;
}

export interface FileValidationResult {
  ok: boolean;
  error?: 'empty' | 'too_large' | 'unsupported_type';
}

export interface BatchAdmissionResult {
  acceptedCount: number;
  rejectedCount: number;
  limitReached: boolean;
}

export interface WatermarkPreset {
  id: PresetId;
  settings: Partial<WatermarkSettings>;
}

export const ANCHOR_POINTS: readonly AnchorPoint[] = [
  'top-left',
  'top-center',
  'top-right',
  'middle-left',
  'center',
  'middle-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
];

export const FONT_FAMILIES: readonly FontFamilyId[] = ['sans', 'serif', 'mono'];

export const TEXT_BACKDROP_STYLES: readonly TextBackdropStyle[] = ['none', 'shadow', 'pill'];

export const EXPORT_FORMATS: readonly ExportFormat[] = [
  'image/jpeg',
  'image/webp',
  'image/png',
];

export const MAX_BATCH_FILES = 30;
export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
export const MAX_LOGO_BYTES = 10 * 1024 * 1024;
export const MAX_TEXT_LENGTH = 120;
export const MAX_SUFFIX_LENGTH = 32;
export const MAX_TILES = 450;

export const ACCEPTED_PHOTO_MIMES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
];

export const ACCEPTED_PHOTO_EXTENSIONS: readonly string[] = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
];

export const ACCEPTED_LOGO_MIMES: readonly string[] = [
  'image/png',
  'image/svg+xml',
  'image/webp',
];

export const ACCEPTED_LOGO_EXTENSIONS: readonly string[] = [
  '.png',
  '.svg',
  '.webp',
];

export const DEMO_WIDTH = 1600;
export const DEMO_HEIGHT = 1066;
export const DEMO_FILENAME = 'editorial-arch-demo.jpg';

export const DEFAULT_WATERMARK_TEXT = '© 2026 RunLumi Studio';
export const DEFAULT_COLOR_HEX = '#FFFFFF';
export const DEFAULT_BADGE_HEX = '#0F172A';
export const DEFAULT_BADGE_OPACITY_PCT = 58;
export const DEFAULT_SUFFIX = '-wm';

export const MIN_OPACITY_PCT = 5;
export const MAX_OPACITY_PCT = 100;
export const DEFAULT_OPACITY_PCT = 80;

export const MIN_TEXT_SIZE_PCT = 1;
export const MAX_TEXT_SIZE_PCT = 18;
export const DEFAULT_TEXT_SIZE_PCT = 3.5;

export const MIN_LOGO_SCALE_PCT = 4;
export const MAX_LOGO_SCALE_PCT = 60;
export const DEFAULT_LOGO_SCALE_PCT = 18;

export const MIN_MARGIN_PCT = 0;
export const MAX_MARGIN_PCT = 25;
export const DEFAULT_MARGIN_PCT = 4;

export const MIN_ROTATION_DEG = -45;
export const MAX_ROTATION_DEG = 45;
export const DEFAULT_ROTATION_DEG = 0;

export const MIN_TILE_ANGLE_DEG = -60;
export const MAX_TILE_ANGLE_DEG = 60;
export const DEFAULT_TILE_ANGLE_DEG = -30;

export const MIN_TILE_GAP_X_PCT = 10;
export const MAX_TILE_GAP_X_PCT = 80;
export const DEFAULT_TILE_GAP_X_PCT = 26;

export const MIN_TILE_GAP_Y_PCT = 8;
export const MAX_TILE_GAP_Y_PCT = 60;
export const DEFAULT_TILE_GAP_Y_PCT = 18;

export const MIN_QUALITY_PCT = 40;
export const MAX_QUALITY_PCT = 100;
export const DEFAULT_QUALITY_PCT = 90;

export const DEFAULT_SETTINGS: WatermarkSettings = {
  mode: 'text',
  placement: 'anchor',
  text: DEFAULT_WATERMARK_TEXT,
  fontFamily: 'sans',
  bold: true,
  italic: false,
  textSizePct: DEFAULT_TEXT_SIZE_PCT,
  logoScalePct: DEFAULT_LOGO_SCALE_PCT,
  colorHex: DEFAULT_COLOR_HEX,
  opacityPct: DEFAULT_OPACITY_PCT,
  backdropStyle: 'shadow',
  badgeHex: DEFAULT_BADGE_HEX,
  badgeOpacityPct: DEFAULT_BADGE_OPACITY_PCT,
  anchor: 'bottom-right',
  marginPct: DEFAULT_MARGIN_PCT,
  rotationDeg: DEFAULT_ROTATION_DEG,
  tileAngleDeg: DEFAULT_TILE_ANGLE_DEG,
  tileGapXPct: DEFAULT_TILE_GAP_X_PCT,
  tileGapYPct: DEFAULT_TILE_GAP_Y_PCT,
  tileStagger: true,
};

export const WATERMARK_PRESETS: readonly WatermarkPreset[] = [
  {
    id: 'subtle-corner',
    settings: {
      mode: 'text',
      placement: 'anchor',
      anchor: 'bottom-right',
      fontFamily: 'sans',
      bold: true,
      italic: false,
      textSizePct: 3,
      colorHex: '#FFFFFF',
      opacityPct: 62,
      backdropStyle: 'shadow',
      marginPct: 4,
      rotationDeg: 0,
    },
  },
  {
    id: 'bold-diagonal-tile',
    settings: {
      mode: 'text',
      placement: 'tile',
      fontFamily: 'sans',
      bold: true,
      italic: false,
      textSizePct: 4.5,
      colorHex: '#FFFFFF',
      opacityPct: 28,
      backdropStyle: 'none',
      tileAngleDeg: -30,
      tileGapXPct: 24,
      tileGapYPct: 18,
      tileStagger: true,
    },
  },
  {
    id: 'frosted-pill',
    settings: {
      mode: 'text',
      placement: 'anchor',
      anchor: 'bottom-left',
      fontFamily: 'sans',
      bold: true,
      italic: false,
      textSizePct: 2.8,
      colorHex: '#FFFFFF',
      opacityPct: 95,
      backdropStyle: 'pill',
      badgeHex: '#0F172A',
      badgeOpacityPct: 62,
      marginPct: 4,
      rotationDeg: 0,
    },
  },
  {
    id: 'center-draft',
    settings: {
      mode: 'text',
      placement: 'anchor',
      anchor: 'center',
      fontFamily: 'mono',
      bold: true,
      italic: false,
      textSizePct: 9.5,
      colorHex: '#F8FAFC',
      opacityPct: 42,
      backdropStyle: 'shadow',
      marginPct: 0,
      rotationDeg: -22,
    },
  },
];

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function isValidHexColor(input: string): boolean {
  const trimmed = input.trim();
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed);
}

export function normalizeHexColor(input: string, fallback: string = DEFAULT_COLOR_HEX): string {
  const trimmed = input.trim();
  if (!isValidHexColor(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

export function hexToRgba(hex: string, alpha: number): string {
  const normalized = normalizeHexColor(hex, DEFAULT_BADGE_HEX);
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  const a = clamp(alpha, 0, 1);
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

export function computeProportionalFontSize(imageWidth: number, textSizePct: number): number {
  const safeWidth = Math.max(1, imageWidth);
  const pct = clamp(textSizePct, MIN_TEXT_SIZE_PCT, MAX_TEXT_SIZE_PCT);
  const scaled = (safeWidth * pct) / 100;
  return Math.max(8, Number(scaled.toFixed(2)));
}

export function computeLogoDimensions(
  imageWidth: number,
  imageHeight: number,
  logoNaturalWidth: number,
  logoNaturalHeight: number,
  logoScalePct: number,
): LogoDimensions {
  const safeImgW = Math.max(1, imageWidth);
  const safeImgH = Math.max(1, imageHeight);
  const safeLogoW = Math.max(1, logoNaturalWidth);
  const safeLogoH = Math.max(1, logoNaturalHeight);
  const pct = clamp(logoScalePct, MIN_LOGO_SCALE_PCT, MAX_LOGO_SCALE_PCT);

  let width = (safeImgW * pct) / 100;
  let height = width * (safeLogoH / safeLogoW);

  const maxAllowedHeight = safeImgH * 0.85;
  if (height > maxAllowedHeight) {
    const shrink = maxAllowedHeight / height;
    height = maxAllowedHeight;
    width *= shrink;
  }

  return {
    width: Math.max(8, Number(width.toFixed(2))),
    height: Math.max(8, Number(height.toFixed(2))),
    scaleRatio: Number((width / safeImgW).toFixed(4)),
  };
}

export function computePillMetrics(textWidth: number, fontSizePx: number): PillMetrics {
  const safeW = Math.max(0, textWidth);
  const safeFs = Math.max(8, fontSizePx);
  const padX = Number((safeFs * 0.72).toFixed(2));
  const padY = Number((safeFs * 0.36).toFixed(2));
  const width = Number((safeW + padX * 2).toFixed(2));
  const height = Number((safeFs * 1.24 + padY * 2).toFixed(2));
  const radius = Number((height / 2).toFixed(2));
  return { padX, padY, width, height, radius };
}

export function buildCanvasFontCss(
  fontFamily: FontFamilyId,
  fontSizePx: number,
  bold: boolean,
  italic: boolean,
): string {
  const stylePart = italic ? 'italic ' : '';
  const weightPart = bold ? '700 ' : '500 ';
  const size = Math.max(8, Number(fontSizePx.toFixed(2)));
  let stack = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  if (fontFamily === 'serif') {
    stack = 'Georgia, "Times New Roman", serif';
  } else if (fontFamily === 'mono') {
    stack = 'ui-monospace, "Cascadia Code", "Courier New", monospace';
  }
  return `${stylePart}${weightPart}${size}px ${stack}`;
}

export function computeSafeMarginPx(
  imageWidth: number,
  imageHeight: number,
  marginPct: number,
): number {
  const safeW = Math.max(1, imageWidth);
  const safeH = Math.max(1, imageHeight);
  const pct = clamp(marginPct, MIN_MARGIN_PCT, MAX_MARGIN_PCT);
  return Math.round((Math.min(safeW, safeH) * pct) / 100);
}

export function computeAnchorPosition(
  imageWidth: number,
  imageHeight: number,
  stampWidth: number,
  stampHeight: number,
  anchor: AnchorPoint,
  marginPct: number,
  rotationDeg: number = 0,
): AnchorPositionResult {
  const safeW = Math.max(1, imageWidth);
  const safeH = Math.max(1, imageHeight);
  const safeStampW = Math.max(1, stampWidth);
  const safeStampH = Math.max(1, stampHeight);
  const deg = clamp(rotationDeg, MIN_ROTATION_DEG, MAX_ROTATION_DEG);
  const rotationRad = (deg * Math.PI) / 180;

  const absCos = Math.abs(Math.cos(rotationRad));
  const absSin = Math.abs(Math.sin(rotationRad));
  const bboxWidth = Number((safeStampW * absCos + safeStampH * absSin).toFixed(2));
  const bboxHeight = Number((safeStampW * absSin + safeStampH * absCos).toFixed(2));

  const marginPx = computeSafeMarginPx(safeW, safeH, marginPct);

  let cx = safeW / 2;
  let cy = safeH / 2;

  if (anchor.endsWith('left')) {
    cx = marginPx + bboxWidth / 2;
  } else if (anchor.endsWith('right')) {
    cx = safeW - marginPx - bboxWidth / 2;
  }

  if (anchor.startsWith('top')) {
    cy = marginPx + bboxHeight / 2;
  } else if (anchor.startsWith('bottom')) {
    cy = safeH - marginPx - bboxHeight / 2;
  }

  let clamped = false;
  if (bboxWidth >= safeW) {
    if (cx !== safeW / 2) clamped = true;
    cx = safeW / 2;
  } else {
    const minX = bboxWidth / 2;
    const maxX = safeW - bboxWidth / 2;
    if (cx < minX) {
      cx = minX;
      clamped = true;
    } else if (cx > maxX) {
      cx = maxX;
      clamped = true;
    }
  }

  if (bboxHeight >= safeH) {
    if (cy !== safeH / 2) clamped = true;
    cy = safeH / 2;
  } else {
    const minY = bboxHeight / 2;
    const maxY = safeH - bboxHeight / 2;
    if (cy < minY) {
      cy = minY;
      clamped = true;
    } else if (cy > maxY) {
      cy = maxY;
      clamped = true;
    }
  }

  return {
    centerX: Number(cx.toFixed(2)),
    centerY: Number(cy.toFixed(2)),
    marginPx,
    bboxWidth,
    bboxHeight,
    rotationRad: Number(rotationRad.toFixed(6)),
    clamped,
  };
}

export function computeTileGrid(
  imageWidth: number,
  imageHeight: number,
  stampWidth: number,
  stampHeight: number,
  angleDeg: number,
  gapXPct: number,
  gapYPct: number,
  stagger: boolean,
): TileGridResult {
  const safeW = Math.max(1, imageWidth);
  const safeH = Math.max(1, imageHeight);
  const safeStampW = Math.max(12, stampWidth);
  const safeStampH = Math.max(8, stampHeight);

  const deg = clamp(angleDeg, MIN_TILE_ANGLE_DEG, MAX_TILE_ANGLE_DEG);
  const angleRad = (deg * Math.PI) / 180;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  const gX = clamp(gapXPct, MIN_TILE_GAP_X_PCT, MAX_TILE_GAP_X_PCT);
  const gY = clamp(gapYPct, MIN_TILE_GAP_Y_PCT, MAX_TILE_GAP_Y_PCT);

  const stepX = Number((safeStampW + (safeW * gX) / 100).toFixed(2));
  const stepY = Number((safeStampH + (safeH * gY) / 100).toFixed(2));

  const diag = Math.hypot(safeW, safeH);
  const halfSpan = diag * 0.62;
  const maxCols = Math.ceil(halfSpan / stepX) + 1;
  const maxRows = Math.ceil(halfSpan / stepY) + 1;
  const boundRadius = Math.hypot(safeStampW, safeStampH) / 2;

  const imgCx = safeW / 2;
  const imgCy = safeH / 2;
  const points: TilePoint[] = [];
  let capped = false;

  for (let row = -maxRows; row <= maxRows; row++) {
    const rowOffsetX = stagger && Math.abs(row) % 2 === 1 ? stepX / 2 : 0;
    const ly = row * stepY;

    for (let col = -maxCols; col <= maxCols; col++) {
      const lx = col * stepX + rowOffsetX;
      const x = imgCx + lx * cosA - ly * sinA;
      const y = imgCy + lx * sinA + ly * cosA;

      if (
        x + boundRadius < 0 ||
        x - boundRadius > safeW ||
        y + boundRadius < 0 ||
        y - boundRadius > safeH
      ) {
        continue;
      }

      if (points.length >= MAX_TILES) {
        capped = true;
        break;
      }

      points.push({
        x: Number(x.toFixed(2)),
        y: Number(y.toFixed(2)),
        row,
        col,
      });
    }

    if (capped) break;
  }

  return {
    points,
    stepX,
    stepY,
    angleRad: Number(angleRad.toFixed(6)),
    count: points.length,
    capped,
  };
}

export function getExtensionForFormat(format: ExportFormat): string {
  if (format === 'image/png') return '.png';
  if (format === 'image/webp') return '.webp';
  return '.jpg';
}

export function sanitizeFilenameSuffix(suffix: string): string {
  const cleaned = suffix
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, MAX_SUFFIX_LENGTH);
  return cleaned;
}

export function buildOutputFilename(
  originalName: string,
  suffix: string,
  format: ExportFormat,
): string {
  const cleanOriginal = originalName.trim() || 'photo';
  const lastDot = cleanOriginal.lastIndexOf('.');
  const rawBase = lastDot > 0 ? cleanOriginal.slice(0, lastDot) : cleanOriginal;
  const safeBase =
    rawBase
      .replace(/[\\/:*?"<>|]+/g, '')
      .replace(/\s+/g, '-')
      .trim() || 'photo';
  const safeSuffix = sanitizeFilenameSuffix(suffix);
  const ext = getExtensionForFormat(format);
  return `${safeBase}${safeSuffix}${ext}`;
}

export function dedupeFilenames(names: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const key = name.toLowerCase();
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    if (count === 0) return name;

    const lastDot = name.lastIndexOf('.');
    if (lastDot > 0) {
      return `${name.slice(0, lastDot)}-${count + 1}${name.slice(lastDot)}`;
    }
    return `${name}-${count + 1}`;
  });
}

function hasAcceptedExtension(name: string, allowed: readonly string[]): boolean {
  const lower = name.trim().toLowerCase();
  return allowed.some((ext) => lower.endsWith(ext));
}

export function validatePhotoFileMeta(
  name: string,
  mimeType: string,
  sizeBytes: number,
): FileValidationResult {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: 'empty' };
  }
  if (sizeBytes > MAX_PHOTO_BYTES) {
    return { ok: false, error: 'too_large' };
  }
  const normalizedMime = mimeType.trim().toLowerCase();
  const mimeOk = normalizedMime !== '' && ACCEPTED_PHOTO_MIMES.includes(normalizedMime);
  const extOk = hasAcceptedExtension(name, ACCEPTED_PHOTO_EXTENSIONS);
  if (!mimeOk && !extOk) {
    return { ok: false, error: 'unsupported_type' };
  }
  return { ok: true };
}

export function validateLogoFileMeta(
  name: string,
  mimeType: string,
  sizeBytes: number,
): FileValidationResult {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: 'empty' };
  }
  if (sizeBytes > MAX_LOGO_BYTES) {
    return { ok: false, error: 'too_large' };
  }
  const normalizedMime = mimeType.trim().toLowerCase();
  const mimeOk = normalizedMime !== '' && ACCEPTED_LOGO_MIMES.includes(normalizedMime);
  const extOk = hasAcceptedExtension(name, ACCEPTED_LOGO_EXTENSIONS);
  if (!mimeOk && !extOk) {
    return { ok: false, error: 'unsupported_type' };
  }
  return { ok: true };
}

export function validateBatchAdmission(
  currentCount: number,
  incomingCount: number,
  maxFiles: number = MAX_BATCH_FILES,
): BatchAdmissionResult {
  const safeCurrent = Math.max(0, Math.floor(currentCount));
  const safeIncoming = Math.max(0, Math.floor(incomingCount));
  const available = Math.max(0, maxFiles - safeCurrent);
  const acceptedCount = Math.min(safeIncoming, available);
  const rejectedCount = safeIncoming - acceptedCount;
  return {
    acceptedCount,
    rejectedCount,
    limitReached: rejectedCount > 0 || safeCurrent + acceptedCount >= maxFiles,
  };
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
