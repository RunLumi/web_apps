export type FormatPresetId =
  | 'reels-9-16'
  | 'feed-4-5'
  | 'square-1-1'
  | 'youtube-16-9'
  | 'pinterest-2-3'
  | 'portrait-3-4';

export type BackdropMode = 'blur' | 'dominant' | 'gradient' | 'solid';

export type GradientStyle = 'vertical' | 'diagonal' | 'radial';

export type SolidMatPreset = 'white' | 'black' | 'custom';

export type SafeZoneMode = 'none' | 'reels' | 'tiktok' | 'shorts';

export type ExportFormat = 'jpeg' | 'webp' | 'png';

export type DemoSceneId = 'dusk-ridge' | 'coastal-pier' | 'neon-rain-street';

export type FormatPreset = {
  id: FormatPresetId;
  width: number;
  height: number;
  ratioLabel: string;
};

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type FrameSettings = {
  formatId: FormatPresetId;
  backdropMode: BackdropMode;
  blurPx: number;
  bgZoom: number;
  brightnessPct: number;
  saturationPct: number;
  tintEnabled: boolean;
  tintColor: string;
  tintOpacityPct: number;
  autoColors: boolean;
  gradientColorA: string;
  gradientColorB: string;
  gradientStyle: GradientStyle;
  solidMatPreset: SolidMatPreset;
  solidColor: string;
  fgScalePct: number;
  fgOffsetYPct: number;
  cornerRadiusPx: number;
  shadowPct: number;
  borderPx: number;
  borderColor: string;
  safeZoneMode: SafeZoneMode;
  exportFormat: ExportFormat;
  qualityPct: number;
  suffix: string;
};

export type FrameGeometry = {
  canvasWidth: number;
  canvasHeight: number;
  sourceWidth: number;
  sourceHeight: number;
  foreground: Rect;
  background: Rect;
  bgBaseScale: number;
  bgEffectiveScale: number;
  fgScaleFactor: number;
  marginTopPx: number;
  marginBottomPx: number;
  marginLeftPx: number;
  marginRightPx: number;
  rawOffsetYPx: number;
  appliedOffsetYPx: number;
  offsetClamped: boolean;
  bgWidthOverflowPx: number;
  bgHeightOverflowPx: number;
  bgCroppedAreaPct: number;
  clampedCornerRadiusPx: number;
  clampedBorderPx: number;
};

export type SafeZoneRects = {
  mode: Exclude<SafeZoneMode, 'none'>;
  top: Rect;
  bottom: Rect;
  rightIcons: Rect;
};

export type SafeZoneOverlap = {
  overlapsTop: boolean;
  overlapsBottom: boolean;
  overlapsRight: boolean;
  anyOverlap: boolean;
};

export type DominantPalette = {
  dominantHex: string;
  secondaryHex: string;
};

export type DemoMeta = {
  id: DemoSceneId;
  filename: string;
  width: number;
  height: number;
  ratioLabel: string;
  fallbackDominant: string;
  fallbackSecondary: string;
};

export const MAX_BATCH_FILES = 20;
export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
export const MAX_SUFFIX_LENGTH = 32;

export const ACCEPTED_PHOTO_EXTENSIONS: readonly string[] = ['.png', '.jpg', '.jpeg', '.webp'];
export const ACCEPTED_PHOTO_MIMES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];

export const BLUR_MIN = 0;
export const BLUR_MAX = 80;
export const DEFAULT_BLUR_PX = 36;

export const BG_ZOOM_MIN = 1.0;
export const BG_ZOOM_MAX = 1.5;
export const DEFAULT_BG_ZOOM = 1.12;

export const BRIGHTNESS_MIN = -60;
export const BRIGHTNESS_MAX = 30;
export const DEFAULT_BRIGHTNESS_PCT = -16;

export const SATURATION_MIN = 0;
export const SATURATION_MAX = 200;
export const DEFAULT_SATURATION_PCT = 120;

export const TINT_OPACITY_MIN = 0;
export const TINT_OPACITY_MAX = 60;
export const DEFAULT_TINT_OPACITY_PCT = 18;
export const DEFAULT_TINT_COLOR = '#0F172A';

export const DEFAULT_GRADIENT_A = '#1E3A5F';
export const DEFAULT_GRADIENT_B = '#0F172A';
export const DEFAULT_SOLID_COLOR = '#FFFFFF';

export const FG_SCALE_MIN = 60;
export const FG_SCALE_MAX = 100;
export const DEFAULT_FG_SCALE_PCT = 100;

export const FG_OFFSET_Y_MIN = -30;
export const FG_OFFSET_Y_MAX = 30;
export const DEFAULT_FG_OFFSET_Y_PCT = 0;

export const CORNER_RADIUS_MIN = 0;
export const CORNER_RADIUS_MAX = 64;
export const DEFAULT_CORNER_RADIUS_PX = 16;

export const SHADOW_MIN = 0;
export const SHADOW_MAX = 100;
export const DEFAULT_SHADOW_PCT = 44;

export const BORDER_MIN = 0;
export const BORDER_MAX = 24;
export const DEFAULT_BORDER_PX = 0;
export const DEFAULT_BORDER_COLOR = '#FFFFFF';

export const QUALITY_MIN = 50;
export const QUALITY_MAX = 100;
export const DEFAULT_QUALITY_PCT = 92;

export const DEFAULT_SUFFIX = '-vertical';

export const FORMAT_PRESETS: readonly FormatPreset[] = [
  { id: 'reels-9-16', width: 1080, height: 1920, ratioLabel: '9:16' },
  { id: 'feed-4-5', width: 1080, height: 1350, ratioLabel: '4:5' },
  { id: 'square-1-1', width: 1080, height: 1080, ratioLabel: '1:1' },
  { id: 'youtube-16-9', width: 1920, height: 1080, ratioLabel: '16:9' },
  { id: 'pinterest-2-3', width: 1000, height: 1500, ratioLabel: '2:3' },
  { id: 'portrait-3-4', width: 1080, height: 1440, ratioLabel: '3:4' },
];

export const BACKDROP_MODES: readonly BackdropMode[] = ['blur', 'dominant', 'gradient', 'solid'];

export const GRADIENT_STYLES: readonly GradientStyle[] = ['vertical', 'diagonal', 'radial'];

export const SAFE_ZONE_MODES: readonly SafeZoneMode[] = ['none', 'reels', 'tiktok', 'shorts'];

export const EXPORT_FORMATS: readonly ExportFormat[] = ['jpeg', 'webp', 'png'];

export const DEMO_SCENES: readonly DemoMeta[] = [
  {
    id: 'coastal-pier',
    filename: 'coastal-pier.jpg',
    width: 1440,
    height: 1080,
    ratioLabel: '4:3',
    fallbackDominant: '#2B5B78',
    fallbackSecondary: '#E38D6B',
  },
  {
    id: 'dusk-ridge',
    filename: 'dusk-ridge.jpg',
    width: 1600,
    height: 1066,
    ratioLabel: '3:2',
    fallbackDominant: '#312E5B',
    fallbackSecondary: '#EC8A4F',
  },
  {
    id: 'neon-rain-street',
    filename: 'neon-rain-street.jpg',
    width: 1920,
    height: 1080,
    ratioLabel: '16:9',
    fallbackDominant: '#171C3A',
    fallbackSecondary: '#D93B8E',
  },
];

export const DEFAULT_SETTINGS: FrameSettings = {
  formatId: 'reels-9-16',
  backdropMode: 'blur',
  blurPx: DEFAULT_BLUR_PX,
  bgZoom: DEFAULT_BG_ZOOM,
  brightnessPct: DEFAULT_BRIGHTNESS_PCT,
  saturationPct: DEFAULT_SATURATION_PCT,
  tintEnabled: false,
  tintColor: DEFAULT_TINT_COLOR,
  tintOpacityPct: DEFAULT_TINT_OPACITY_PCT,
  autoColors: true,
  gradientColorA: DEFAULT_GRADIENT_A,
  gradientColorB: DEFAULT_GRADIENT_B,
  gradientStyle: 'vertical',
  solidMatPreset: 'white',
  solidColor: DEFAULT_SOLID_COLOR,
  fgScalePct: DEFAULT_FG_SCALE_PCT,
  fgOffsetYPct: DEFAULT_FG_OFFSET_Y_PCT,
  cornerRadiusPx: DEFAULT_CORNER_RADIUS_PX,
  shadowPct: DEFAULT_SHADOW_PCT,
  borderPx: DEFAULT_BORDER_PX,
  borderColor: DEFAULT_BORDER_COLOR,
  safeZoneMode: 'none',
  exportFormat: 'jpeg',
  qualityPct: DEFAULT_QUALITY_PCT,
  suffix: DEFAULT_SUFFIX,
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function getFormatPreset(id: FormatPresetId): FormatPreset {
  return FORMAT_PRESETS.find((preset) => preset.id === id) ?? FORMAT_PRESETS[0]!;
}

export function isValidHexColor(raw: string): boolean {
  const trimmed = raw.trim();
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed);
}

export function normalizeHexColor(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  if (!isValidHexColor(trimmed)) return fallback.toUpperCase();
  if (trimmed.length === 4) {
    const r = trimmed[1]!;
    const g = trimmed[2]!;
    const b = trimmed[3]!;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHexColor(hex, '#000000');
  const num = parseInt(norm.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const cr = Math.round(clamp(r, 0, 255));
  const cg = Math.round(clamp(g, 0, 255));
  const cb = Math.round(clamp(b, 0, 255));
  return `#${((1 << 24) + (cr << 16) + (cg << 8) + cb).toString(16).slice(1).toUpperCase()}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const a = roundTo(clamp(alpha, 0, 1), 3);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function sanitizeSettings(partial: Partial<FrameSettings>): FrameSettings {
  const formatId = FORMAT_PRESETS.some((p) => p.id === partial.formatId)
    ? partial.formatId!
    : DEFAULT_SETTINGS.formatId;
  const backdropMode = BACKDROP_MODES.includes(partial.backdropMode ?? DEFAULT_SETTINGS.backdropMode)
    ? (partial.backdropMode ?? DEFAULT_SETTINGS.backdropMode)
    : DEFAULT_SETTINGS.backdropMode;
  const gradientStyle = GRADIENT_STYLES.includes(partial.gradientStyle ?? DEFAULT_SETTINGS.gradientStyle)
    ? (partial.gradientStyle ?? DEFAULT_SETTINGS.gradientStyle)
    : DEFAULT_SETTINGS.gradientStyle;
  const solidMatPreset: SolidMatPreset =
    partial.solidMatPreset === 'white' ||
    partial.solidMatPreset === 'black' ||
    partial.solidMatPreset === 'custom'
      ? partial.solidMatPreset
      : DEFAULT_SETTINGS.solidMatPreset;
  const safeZoneMode = SAFE_ZONE_MODES.includes(partial.safeZoneMode ?? DEFAULT_SETTINGS.safeZoneMode)
    ? (partial.safeZoneMode ?? DEFAULT_SETTINGS.safeZoneMode)
    : DEFAULT_SETTINGS.safeZoneMode;
  const exportFormat = EXPORT_FORMATS.includes(partial.exportFormat ?? DEFAULT_SETTINGS.exportFormat)
    ? (partial.exportFormat ?? DEFAULT_SETTINGS.exportFormat)
    : DEFAULT_SETTINGS.exportFormat;

  const rawSuffix = typeof partial.suffix === 'string' ? partial.suffix : DEFAULT_SUFFIX;
  const suffix = sanitizeSuffix(rawSuffix);

  return {
    formatId,
    backdropMode,
    blurPx: Math.round(clamp(partial.blurPx ?? DEFAULT_BLUR_PX, BLUR_MIN, BLUR_MAX)),
    bgZoom: roundTo(clamp(partial.bgZoom ?? DEFAULT_BG_ZOOM, BG_ZOOM_MIN, BG_ZOOM_MAX), 2),
    brightnessPct: Math.round(
      clamp(partial.brightnessPct ?? DEFAULT_BRIGHTNESS_PCT, BRIGHTNESS_MIN, BRIGHTNESS_MAX),
    ),
    saturationPct: Math.round(
      clamp(partial.saturationPct ?? DEFAULT_SATURATION_PCT, SATURATION_MIN, SATURATION_MAX),
    ),
    tintEnabled: Boolean(partial.tintEnabled ?? DEFAULT_SETTINGS.tintEnabled),
    tintColor: normalizeHexColor(partial.tintColor ?? DEFAULT_TINT_COLOR, DEFAULT_TINT_COLOR),
    tintOpacityPct: Math.round(
      clamp(partial.tintOpacityPct ?? DEFAULT_TINT_OPACITY_PCT, TINT_OPACITY_MIN, TINT_OPACITY_MAX),
    ),
    autoColors: Boolean(partial.autoColors ?? DEFAULT_SETTINGS.autoColors),
    gradientColorA: normalizeHexColor(
      partial.gradientColorA ?? DEFAULT_GRADIENT_A,
      DEFAULT_GRADIENT_A,
    ),
    gradientColorB: normalizeHexColor(
      partial.gradientColorB ?? DEFAULT_GRADIENT_B,
      DEFAULT_GRADIENT_B,
    ),
    gradientStyle,
    solidMatPreset,
    solidColor: normalizeHexColor(partial.solidColor ?? DEFAULT_SOLID_COLOR, DEFAULT_SOLID_COLOR),
    fgScalePct: Math.round(
      clamp(partial.fgScalePct ?? DEFAULT_FG_SCALE_PCT, FG_SCALE_MIN, FG_SCALE_MAX),
    ),
    fgOffsetYPct: Math.round(
      clamp(partial.fgOffsetYPct ?? DEFAULT_FG_OFFSET_Y_PCT, FG_OFFSET_Y_MIN, FG_OFFSET_Y_MAX),
    ),
    cornerRadiusPx: Math.round(
      clamp(partial.cornerRadiusPx ?? DEFAULT_CORNER_RADIUS_PX, CORNER_RADIUS_MIN, CORNER_RADIUS_MAX),
    ),
    shadowPct: Math.round(
      clamp(partial.shadowPct ?? DEFAULT_SHADOW_PCT, SHADOW_MIN, SHADOW_MAX),
    ),
    borderPx: Math.round(clamp(partial.borderPx ?? DEFAULT_BORDER_PX, BORDER_MIN, BORDER_MAX)),
    borderColor: normalizeHexColor(
      partial.borderColor ?? DEFAULT_BORDER_COLOR,
      DEFAULT_BORDER_COLOR,
    ),
    safeZoneMode,
    exportFormat,
    qualityPct: Math.round(
      clamp(partial.qualityPct ?? DEFAULT_QUALITY_PCT, QUALITY_MIN, QUALITY_MAX),
    ),
    suffix,
  };
}

export function resolveSolidBackdropHex(settings: FrameSettings, dominantHex: string): string {
  if (settings.backdropMode === 'dominant') {
    return normalizeHexColor(dominantHex, DEFAULT_GRADIENT_A);
  }
  if (settings.solidMatPreset === 'white') return '#FFFFFF';
  if (settings.solidMatPreset === 'black') return '#0B0D12';
  return normalizeHexColor(settings.solidColor, DEFAULT_SOLID_COLOR);
}

/**
 * Computes exact foreground (contain) and background (cover + zoom) rectangles
 * for framing any source photo inside any output format preset.
 */
export function computeFrameGeometry(
  sourceWidth: number,
  sourceHeight: number,
  settings: FrameSettings,
): FrameGeometry {
  if (!Number.isFinite(sourceWidth) || sourceWidth <= 0 || !Number.isFinite(sourceHeight) || sourceHeight <= 0) {
    throw new Error('Source image dimensions must be positive finite numbers.');
  }

  const preset = getFormatPreset(settings.formatId);
  const canvasWidth = preset.width;
  const canvasHeight = preset.height;

  const fgScalePct = clamp(settings.fgScalePct, FG_SCALE_MIN, FG_SCALE_MAX);
  const fgOffsetYPct = clamp(settings.fgOffsetYPct, FG_OFFSET_Y_MIN, FG_OFFSET_Y_MAX);
  const bgZoom = clamp(settings.bgZoom, BG_ZOOM_MIN, BG_ZOOM_MAX);

  // Foreground contain box scaled by fgScalePct
  const containScale = Math.min(canvasWidth / sourceWidth, canvasHeight / sourceHeight);
  const fgScaleFactor = containScale * (fgScalePct / 100);
  const fgWidth = Math.max(1, Math.round(sourceWidth * fgScaleFactor));
  const fgHeight = Math.max(1, Math.round(sourceHeight * fgScaleFactor));

  const fgX = Math.round((canvasWidth - fgWidth) / 2);
  const centeredY = (canvasHeight - fgHeight) / 2;
  const rawOffsetYPx = Math.round((fgOffsetYPct / 100) * canvasHeight);
  const maxY = Math.max(0, canvasHeight - fgHeight);
  const fgY = Math.round(clamp(centeredY + rawOffsetYPx, 0, maxY));
  const appliedOffsetYPx = Math.round(fgY - centeredY);
  const offsetClamped = fgY !== Math.round(centeredY + rawOffsetYPx);

  const marginTopPx = fgY;
  const marginBottomPx = Math.max(0, canvasHeight - (fgY + fgHeight));
  const marginLeftPx = fgX;
  const marginRightPx = Math.max(0, canvasWidth - (fgX + fgWidth));

  // Background cover box multiplied by bgZoom to eliminate blur edge halos
  const bgBaseScale = Math.max(canvasWidth / sourceWidth, canvasHeight / sourceHeight);
  const bgEffectiveScale = bgBaseScale * bgZoom;
  const bgWidth = Math.max(canvasWidth, Math.round(sourceWidth * bgEffectiveScale));
  const bgHeight = Math.max(canvasHeight, Math.round(sourceHeight * bgEffectiveScale));
  const bgX = Math.round((canvasWidth - bgWidth) / 2);
  const bgY = Math.round((canvasHeight - bgHeight) / 2);

  const bgWidthOverflowPx = Math.max(0, bgWidth - canvasWidth);
  const bgHeightOverflowPx = Math.max(0, bgHeight - canvasHeight);
  const bgArea = bgWidth * bgHeight;
  const canvasArea = canvasWidth * canvasHeight;
  const bgCroppedAreaPct =
    bgArea > 0 ? roundTo(clamp(((bgArea - canvasArea) / bgArea) * 100, 0, 99.9), 1) : 0;

  const maxAllowedRadius = Math.floor(Math.min(fgWidth, fgHeight) / 2);
  const clampedCornerRadiusPx = Math.round(
    clamp(settings.cornerRadiusPx, CORNER_RADIUS_MIN, Math.min(CORNER_RADIUS_MAX, maxAllowedRadius)),
  );
  const maxAllowedBorder = Math.floor(Math.min(fgWidth, fgHeight) / 6);
  const clampedBorderPx = Math.round(
    clamp(settings.borderPx, BORDER_MIN, Math.min(BORDER_MAX, maxAllowedBorder)),
  );

  return {
    canvasWidth,
    canvasHeight,
    sourceWidth: Math.round(sourceWidth),
    sourceHeight: Math.round(sourceHeight),
    foreground: { x: fgX, y: fgY, width: fgWidth, height: fgHeight },
    background: { x: bgX, y: bgY, width: bgWidth, height: bgHeight },
    bgBaseScale: roundTo(bgBaseScale, 4),
    bgEffectiveScale: roundTo(bgEffectiveScale, 4),
    fgScaleFactor: roundTo(fgScaleFactor, 4),
    marginTopPx,
    marginBottomPx,
    marginLeftPx,
    marginRightPx,
    rawOffsetYPx,
    appliedOffsetYPx,
    offsetClamped,
    bgWidthOverflowPx,
    bgHeightOverflowPx,
    bgCroppedAreaPct,
    clampedCornerRadiusPx,
    clampedBorderPx,
  };
}

/**
 * Builds CSS filter string for the blurred background layer.
 * Scales blur radius proportionally for preview canvases so preview matches export.
 */
export function buildBlurFilterCss(settings: FrameSettings, previewScale = 1): string {
  const scale = Number.isFinite(previewScale) && previewScale > 0 ? previewScale : 1;
  const blur = roundTo(clamp(settings.blurPx, BLUR_MIN, BLUR_MAX) * scale, 2);
  const brightness = roundTo(1 + clamp(settings.brightnessPct, BRIGHTNESS_MIN, BRIGHTNESS_MAX) / 100, 2);
  const saturation = Math.round(clamp(settings.saturationPct, SATURATION_MIN, SATURATION_MAX));
  return `blur(${blur}px) brightness(${brightness}) saturate(${saturation}%)`;
}

/**
 * Returns platform safe-zone overlay rectangles (header, caption bar, right icon rail).
 */
export function computeSafeZoneRects(
  canvasWidth: number,
  canvasHeight: number,
  mode: SafeZoneMode,
): SafeZoneRects | null {
  if (mode === 'none') return null;

  let topFrac = 0.11;
  let bottomFrac = 0.22;
  let rightWidthFrac = 0.13;
  let rightTopFrac = 0.38;
  let rightHeightFrac = 0.4;

  if (mode === 'tiktok') {
    topFrac = 0.1;
    bottomFrac = 0.24;
    rightWidthFrac = 0.15;
    rightTopFrac = 0.36;
    rightHeightFrac = 0.4;
  } else if (mode === 'shorts') {
    topFrac = 0.1;
    bottomFrac = 0.2;
    rightWidthFrac = 0.14;
    rightTopFrac = 0.42;
    rightHeightFrac = 0.38;
  }

  const rightWidth = Math.round(canvasWidth * rightWidthFrac);

  return {
    mode,
    top: {
      x: 0,
      y: 0,
      width: canvasWidth,
      height: Math.round(canvasHeight * topFrac),
    },
    bottom: {
      x: 0,
      y: canvasHeight - Math.round(canvasHeight * bottomFrac),
      width: canvasWidth,
      height: Math.round(canvasHeight * bottomFrac),
    },
    rightIcons: {
      x: canvasWidth - rightWidth,
      y: Math.round(canvasHeight * rightTopFrac),
      width: rightWidth,
      height: Math.round(canvasHeight * rightHeightFrac),
    },
  };
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function checkSafeZoneOverlap(
  foreground: Rect,
  canvasWidth: number,
  canvasHeight: number,
  mode: SafeZoneMode,
): SafeZoneOverlap {
  const zones = computeSafeZoneRects(canvasWidth, canvasHeight, mode);
  if (!zones) {
    return { overlapsTop: false, overlapsBottom: false, overlapsRight: false, anyOverlap: false };
  }
  const overlapsTop = rectsOverlap(foreground, zones.top);
  const overlapsBottom = rectsOverlap(foreground, zones.bottom);
  const overlapsRight = rectsOverlap(foreground, zones.rightIcons);
  return {
    overlapsTop,
    overlapsBottom,
    overlapsRight,
    anyOverlap: overlapsTop || overlapsBottom || overlapsRight,
  };
}

/**
 * Extracts a visually pleasing dominant & distinct secondary hex color pair
 * from raw RGBA pixel data (e.g. a downsampled canvas image).
 */
export function extractDominantColorsFromPixels(
  pixels: ArrayLike<number>,
): DominantPalette {
  const totalPixels = Math.floor(pixels.length / 4);
  if (totalPixels <= 0) {
    return { dominantHex: DEFAULT_GRADIENT_A, secondaryHex: DEFAULT_GRADIENT_B };
  }

  type Bucket = { weight: number; rSum: number; gSum: number; bSum: number };
  const buckets = new Map<number, Bucket>();

  // Step through up to ~4000 pixels evenly
  const step = Math.max(1, Math.floor(totalPixels / 4000));
  for (let i = 0; i < totalPixels; i += step) {
    const idx = i * 4;
    const r = pixels[idx] ?? 0;
    const g = pixels[idx + 1] ?? 0;
    const b = pixels[idx + 2] ?? 0;
    const a = pixels[idx + 3] ?? 255;
    if (a < 128) continue;

    // Quantize to 16 levels per channel (4096 possible buckets)
    const qr = r >> 4;
    const qg = g >> 4;
    const qb = b >> 4;
    const key = (qr << 8) | (qg << 4) | qb;

    // Mildly boost mid-tones & saturated hues so backdrops look rich rather than dull grey
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC === 0 ? 0 : (maxC - minC) / maxC;
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const midtoneBoost = 1 - Math.abs(luma - 0.45) * 0.6;
    const weight = 0.6 + sat * 1.1 + midtoneBoost * 0.4;

    const existing = buckets.get(key);
    if (existing) {
      existing.weight += weight;
      existing.rSum += r * weight;
      existing.gSum += g * weight;
      existing.bSum += b * weight;
    } else {
      buckets.set(key, {
        weight,
        rSum: r * weight,
        gSum: g * weight,
        bSum: b * weight,
      });
    }
  }

  if (buckets.size === 0) {
    return { dominantHex: DEFAULT_GRADIENT_A, secondaryHex: DEFAULT_GRADIENT_B };
  }

  const sorted = [...buckets.values()]
    .map((bucket) => ({
      weight: bucket.weight,
      r: bucket.rSum / bucket.weight,
      g: bucket.gSum / bucket.weight,
      b: bucket.bSum / bucket.weight,
    }))
    .sort((a, b) => b.weight - a.weight);

  const primary = sorted[0]!;
  const dominantHex = rgbToHex(primary.r, primary.g, primary.b);

  // Choose the highest-weighted bucket with meaningful color distance for a rich 2-tone gradient
  let secondary = sorted[1];
  let foundDistinct = false;
  for (let i = 1; i < sorted.length; i += 1) {
    const candidate = sorted[i]!;
    const dr = candidate.r - primary.r;
    const dg = candidate.g - primary.g;
    const db = candidate.b - primary.b;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist >= 65) {
      secondary = candidate;
      foundDistinct = true;
      break;
    }
  }

  if (!secondary || !foundDistinct) {
    // Derive a darker/richer complementary shade from the primary color
    const luma = 0.299 * primary.r + 0.587 * primary.g + 0.114 * primary.b;
    const factor = luma > 100 ? 0.52 : 1.45;
    return {
      dominantHex,
      secondaryHex: rgbToHex(primary.r * factor, primary.g * factor, primary.b * factor),
    };
  }

  return {
    dominantHex,
    secondaryHex: rgbToHex(secondary.r, secondary.g, secondary.b),
  };
}

export function sanitizeSuffix(raw: string): string {
  return raw
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, MAX_SUFFIX_LENGTH);
}

export function formatToExtension(format: ExportFormat): string {
  if (format === 'jpeg') return 'jpg';
  return format;
}

export function formatToMime(format: ExportFormat): string {
  if (format === 'jpeg') return 'image/jpeg';
  if (format === 'webp') return 'image/webp';
  return 'image/png';
}

export function buildOutputFilename(
  originalName: string,
  suffix: string,
  format: ExportFormat,
): string {
  const cleaned = originalName.trim().replace(/[\\/]/g, '') || 'photo';
  const lastDot = cleaned.lastIndexOf('.');
  const stemRaw = lastDot > 0 ? cleaned.slice(0, lastDot) : cleaned;
  const stem = stemRaw.replace(/[\\/:*?"<>|]+/g, '').trim() || 'photo';
  const safeSuffix = sanitizeSuffix(suffix);
  return `${stem}${safeSuffix}.${formatToExtension(format)}`;
}

export function dedupeFilenames(names: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const key = name.toLowerCase();
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    if (count === 0) return name;
    const dot = name.lastIndexOf('.');
    if (dot > 0) {
      return `${name.slice(0, dot)}-${count + 1}${name.slice(dot)}`;
    }
    return `${name}-${count + 1}`;
  });
}

export function validatePhotoFileMeta(file: {
  name: string;
  type: string;
  size: number;
}): 'ok' | 'empty' | 'tooLarge' | 'type' {
  if (!Number.isFinite(file.size) || file.size <= 0) return 'empty';
  if (file.size > MAX_PHOTO_BYTES) return 'tooLarge';

  const mime = file.type.toLowerCase().trim();
  const name = file.name.toLowerCase().trim();
  const hasValidMime = ACCEPTED_PHOTO_MIMES.includes(mime);
  const hasValidExt = ACCEPTED_PHOTO_EXTENSIONS.some((ext) => name.endsWith(ext));
  if (!hasValidMime && !hasValidExt) return 'type';
  return 'ok';
}

export function validateBatchAdmission(
  existingCount: number,
  incomingCount: number,
): { accepted: number; skipped: number } {
  const safeExisting = Math.max(0, Math.floor(existingCount));
  const safeIncoming = Math.max(0, Math.floor(incomingCount));
  const remaining = Math.max(0, MAX_BATCH_FILES - safeExisting);
  const accepted = Math.min(remaining, safeIncoming);
  return {
    accepted,
    skipped: safeIncoming - accepted,
  };
}

export function formatAspectRatioLabel(width: number, height: number): string {
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
    return '—';
  }
  const w = Math.round(width);
  const h = Math.round(height);
  const r = w / h;
  const known: [number, string][] = [
    [9 / 16, '9:16'],
    [2 / 3, '2:3'],
    [3 / 4, '3:4'],
    [4 / 5, '4:5'],
    [1, '1:1'],
    [5 / 4, '5:4'],
    [4 / 3, '4:3'],
    [3 / 2, '3:2'],
    [16 / 10, '16:10'],
    [16 / 9, '16:9'],
    [21 / 9, '21:9'],
  ];
  for (const [target, label] of known) {
    if (Math.abs(r - target) / target <= 0.025) {
      return label;
    }
  }
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(w, h);
  const rw = Math.round(w / d);
  const rh = Math.round(h / d);
  if (rw <= 32 && rh <= 32) return `${rw}:${rh}`;
  return `${roundTo(r, 2)}:1`;
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes >= 1_000_000) return `${roundTo(bytes / 1_000_000, 2).toFixed(2)} MB`;
  if (bytes >= 1_000) return `${roundTo(bytes / 1_000, 1).toFixed(1)} kB`;
  return `${Math.round(bytes)} B`;
}
