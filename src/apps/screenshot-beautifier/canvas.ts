export const GRADIENT_IDS = [
  'sunset-peach',
  'midnight-indigo',
  'ocean-breeze',
  'emerald-mist',
  'graphite-minimal',
  'cotton-candy',
  'warm-sand',
  'transparent',
] as const;
export type GradientPresetId = (typeof GRADIENT_IDS)[number];
export type BackdropMode = GradientPresetId | 'custom';

export const CHROME_STYLES = ['none', 'macos', 'browser', 'glass'] as const;
export type ChromeStyle = (typeof CHROME_STYLES)[number];

export const CHROME_THEMES = ['dark', 'light'] as const;
export type ChromeTheme = (typeof CHROME_THEMES)[number];

export const ASPECT_IDS = ['auto', '16:9', '4:3', '1:1', 'og', '9:16'] as const;
export type AspectPresetId = (typeof ASPECT_IDS)[number];

export const EXPORT_SCALES = [1, 2] as const;
export type ExportScale = (typeof EXPORT_SCALES)[number];

export const EXPORT_FORMATS = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const ACCEPTED_IMAGE_MIMES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
];

export const ACCEPTED_EXTENSIONS: readonly string[] = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.avif',
];

export type GradientStop = {
  offset: number;
  color: string;
};

export type GradientPreset = {
  id: GradientPresetId;
  angleDeg: number;
  stops: readonly GradientStop[];
  isTransparent: boolean;
  previewCss: string;
};

export const GRADIENT_PRESETS: readonly GradientPreset[] = [
  {
    id: 'sunset-peach',
    angleDeg: 135,
    stops: [
      { offset: 0, color: '#FF9A8B' },
      { offset: 0.52, color: '#FF6A88' },
      { offset: 1, color: '#FF99AC' },
    ],
    isTransparent: false,
    previewCss: 'linear-gradient(135deg, #FF9A8B 0%, #FF6A88 52%, #FF99AC 100%)',
  },
  {
    id: 'midnight-indigo',
    angleDeg: 135,
    stops: [
      { offset: 0, color: '#1E1B4B' },
      { offset: 0.52, color: '#3730A3' },
      { offset: 1, color: '#6366F1' },
    ],
    isTransparent: false,
    previewCss: 'linear-gradient(135deg, #1E1B4B 0%, #3730A3 52%, #6366F1 100%)',
  },
  {
    id: 'ocean-breeze',
    angleDeg: 135,
    stops: [
      { offset: 0, color: '#0EA5E9' },
      { offset: 0.55, color: '#2563EB' },
      { offset: 1, color: '#1E3A8A' },
    ],
    isTransparent: false,
    previewCss: 'linear-gradient(135deg, #0EA5E9 0%, #2563EB 55%, #1E3A8A 100%)',
  },
  {
    id: 'emerald-mist',
    angleDeg: 135,
    stops: [
      { offset: 0, color: '#047857' },
      { offset: 0.5, color: '#10B981' },
      { offset: 1, color: '#6EE7B7' },
    ],
    isTransparent: false,
    previewCss: 'linear-gradient(135deg, #047857 0%, #10B981 50%, #6EE7B7 100%)',
  },
  {
    id: 'graphite-minimal',
    angleDeg: 145,
    stops: [
      { offset: 0, color: '#18181B' },
      { offset: 0.55, color: '#27272A' },
      { offset: 1, color: '#3F3F46' },
    ],
    isTransparent: false,
    previewCss: 'linear-gradient(145deg, #18181B 0%, #27272A 55%, #3F3F46 100%)',
  },
  {
    id: 'cotton-candy',
    angleDeg: 125,
    stops: [
      { offset: 0, color: '#FBC2EB' },
      { offset: 1, color: '#A6C1EE' },
    ],
    isTransparent: false,
    previewCss: 'linear-gradient(125deg, #FBC2EB 0%, #A6C1EE 100%)',
  },
  {
    id: 'warm-sand',
    angleDeg: 135,
    stops: [
      { offset: 0, color: '#F5EBE0' },
      { offset: 0.5, color: '#E3D5CA' },
      { offset: 1, color: '#D5BDAF' },
    ],
    isTransparent: false,
    previewCss: 'linear-gradient(135deg, #F5EBE0 0%, #E3D5CA 50%, #D5BDAF 100%)',
  },
  {
    id: 'transparent',
    angleDeg: 135,
    stops: [],
    isTransparent: true,
    previewCss:
      'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
  },
];

export type AspectPresetSpec = {
  id: AspectPresetId;
  width: number | null;
  height: number | null;
  label: string;
};

export const ASPECT_PRESETS: readonly AspectPresetSpec[] = [
  { id: 'auto', width: null, height: null, label: 'Auto' },
  { id: '16:9', width: 1600, height: 900, label: '16:9' },
  { id: '4:3', width: 1440, height: 1080, label: '4:3' },
  { id: '1:1', width: 1080, height: 1080, label: '1:1' },
  { id: 'og', width: 1200, height: 630, label: '1200×630' },
  { id: '9:16', width: 1080, height: 1920, label: '9:16' },
];

export type ChromeSpec = {
  headerHeight: number;
  bezelWidth: number;
};

export const CHROME_SPECS: Record<ChromeStyle, ChromeSpec> = {
  none: { headerHeight: 0, bezelWidth: 0 },
  macos: { headerHeight: 40, bezelWidth: 0 },
  browser: { headerHeight: 48, bezelWidth: 0 },
  glass: { headerHeight: 0, bezelWidth: 14 },
};

export const DEFAULT_CUSTOM_START = '#667EEA';
export const DEFAULT_CUSTOM_END = '#764BA2';
export const DEFAULT_CUSTOM_ANGLE = 135;

export const MIN_PADDING = 0;
export const MAX_PADDING = 160;
export const DEFAULT_PADDING = 64;

export const MIN_WINDOW_RADIUS = 0;
export const MAX_WINDOW_RADIUS = 36;
export const DEFAULT_WINDOW_RADIUS = 14;

export const MIN_OUTER_RADIUS = 0;
export const MAX_OUTER_RADIUS = 48;
export const DEFAULT_OUTER_RADIUS = 0;

export const MIN_SHADOW_SOFTNESS = 0;
export const MAX_SHADOW_SOFTNESS = 100;
export const DEFAULT_SHADOW_SOFTNESS = 55;

export const MIN_SHADOW_ELEVATION = 0;
export const MAX_SHADOW_ELEVATION = 100;
export const DEFAULT_SHADOW_ELEVATION = 45;

export const MIN_NOISE = 0;
export const MAX_NOISE = 100;
export const DEFAULT_NOISE = 0;

export const MIN_QUALITY_PCT = 60;
export const MAX_QUALITY_PCT = 100;
export const DEFAULT_QUALITY_PCT = 92;

export const MAX_BASE_AUTO_EDGE = 2000;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_TITLE_LENGTH = 80;
export const MAX_WATERMARK_LENGTH = 40;

export const SAMPLE_IMAGE_NAME = 'code-window-sample.png';
export const SAMPLE_WIDTH = 1200;
export const SAMPLE_HEIGHT = 760;

export type Rect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type ShadowMetrics = {
  blur: number;
  offsetY: number;
  ambientAlpha: number;
  contactBlur: number;
  contactOffsetY: number;
  contactAlpha: number;
};

export type BeautifierLayoutInput = {
  sourceWidth: number;
  sourceHeight: number;
  aspectId: AspectPresetId;
  chromeStyle: ChromeStyle;
  padding: number;
  windowRadius: number;
  outerRadius: number;
  shadowSoftness: number;
  shadowElevation: number;
  scale: ExportScale;
};

export type BeautifierLayout = {
  aspectId: AspectPresetId;
  aspectLabel: string;
  chromeStyle: ChromeStyle;
  scale: ExportScale;
  baseWidth: number;
  baseHeight: number;
  outputWidth: number;
  outputHeight: number;
  padding: number;
  headerHeight: number;
  glassBezel: number;
  windowRadius: number;
  outerRadius: number;
  imageRect: Rect;
  headerRect: Rect;
  frameRect: Rect;
  glassRect: Rect;
  shadow: ShadowMetrics;
  watermark: {
    x: number;
    y: number;
    fontSize: number;
  };
};

export type FileMetaValidation =
  | { ok: true; value: { mime: string; ext: string } }
  | { ok: false; error: 'empty' | 'too_large' | 'unsupported_type' };

export type GradientEndpoints = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function isValidHexColor(input: string): boolean {
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(input.trim());
}

export function normalizeHexColor(input: string, fallback: string = DEFAULT_CUSTOM_START): string {
  const trimmed = input.trim();
  if (!trimmed) return fallback.toUpperCase();
  const withHash = trimmed.startsWith('#') ? trimmed : '#' + trimmed;
  if (/^#[0-9a-fA-F]{6}$/.test(withHash)) {
    return withHash.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(withHash)) {
    const r = withHash[1];
    const g = withHash[2];
    const b = withHash[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback.toUpperCase();
}

export function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHexColor(hex, DEFAULT_CUSTOM_START).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function srgbToLinear(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = parseHexRgb(hex);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

export function getGradientPresetById(id: GradientPresetId): GradientPreset {
  const found = GRADIENT_PRESETS.find((preset) => preset.id === id);
  return found ?? GRADIENT_PRESETS[0];
}

export function getAspectPresetById(id: AspectPresetId): AspectPresetSpec {
  const found = ASPECT_PRESETS.find((preset) => preset.id === id);
  return found ?? ASPECT_PRESETS[0];
}

export function getGradientEndpoints(
  width: number,
  height: number,
  angleDeg: number,
): GradientEndpoints {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const normalized = ((angleDeg % 360) + 360) % 360;
  // CSS angle convention: 0deg points upward (bottom -> top), 90deg left -> right
  const rad = ((normalized - 90) * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const halfDiag = Math.abs(safeW * dx) / 2 + Math.abs(safeH * dy) / 2;
  const cx = safeW / 2;
  const cy = safeH / 2;
  return {
    x0: cx - dx * halfDiag,
    y0: cy - dy * halfDiag,
    x1: cx + dx * halfDiag,
    y1: cy + dy * halfDiag,
  };
}

export function getAutoWatermarkColor(
  backdropMode: BackdropMode,
  customStartHex: string,
  customEndHex: string,
): string {
  if (backdropMode === 'transparent') {
    return 'rgba(24, 24, 27, 0.72)';
  }
  const stops: string[] =
    backdropMode === 'custom'
      ? [
          normalizeHexColor(customStartHex, DEFAULT_CUSTOM_START),
          normalizeHexColor(customEndHex, DEFAULT_CUSTOM_END),
        ]
      : getGradientPresetById(backdropMode).stops.map((s) => s.color);

  if (stops.length === 0) return 'rgba(24, 24, 27, 0.72)';
  const avgLum =
    stops.reduce((sum, hex) => sum + getRelativeLuminance(hex), 0) / stops.length;
  return avgLum > 0.48 ? 'rgba(24, 24, 27, 0.62)' : 'rgba(255, 255, 255, 0.78)';
}

export function computeShadowMetrics(
  softnessPct: number,
  elevationPct: number,
): ShadowMetrics {
  const softness = clamp(softnessPct, MIN_SHADOW_SOFTNESS, MAX_SHADOW_SOFTNESS) / 100;
  const elevation = clamp(elevationPct, MIN_SHADOW_ELEVATION, MAX_SHADOW_ELEVATION) / 100;

  if (softness === 0 && elevation === 0) {
    return {
      blur: 0,
      offsetY: 0,
      ambientAlpha: 0,
      contactBlur: 0,
      contactOffsetY: 0,
      contactAlpha: 0,
    };
  }

  const blur = Math.round(softness * 76 + elevation * 28);
  const offsetY = Math.round(elevation * 44);
  const ambientAlpha = Number((0.16 + softness * 0.16 + elevation * 0.12).toFixed(3));
  const contactBlur = Math.max(2, Math.round(blur * 0.24));
  const contactOffsetY = Math.max(1, Math.round(offsetY * 0.25));
  const contactAlpha = Number((0.08 + elevation * 0.12).toFixed(3));

  return {
    blur,
    offsetY,
    ambientAlpha,
    contactBlur,
    contactOffsetY,
    contactAlpha,
  };
}

export function computeBeautifierLayout(input: BeautifierLayoutInput): BeautifierLayout {
  const srcW =
    Number.isFinite(input.sourceWidth) && input.sourceWidth > 0 ? input.sourceWidth : SAMPLE_WIDTH;
  const srcH =
    Number.isFinite(input.sourceHeight) && input.sourceHeight > 0
      ? input.sourceHeight
      : SAMPLE_HEIGHT;

  const scale: ExportScale = input.scale === 2 ? 2 : 1;
  const rawPad = Math.round(clamp(input.padding, MIN_PADDING, MAX_PADDING));
  const rawWinRadius = Math.round(
    clamp(input.windowRadius, MIN_WINDOW_RADIUS, MAX_WINDOW_RADIUS),
  );
  const rawOuterRadius = Math.round(
    clamp(input.outerRadius, MIN_OUTER_RADIUS, MAX_OUTER_RADIUS),
  );

  const spec = CHROME_SPECS[input.chromeStyle];
  const headerHeight = spec.headerHeight;
  const glassBezel = spec.bezelWidth;
  const aspectSpec = getAspectPresetById(input.aspectId);
  const shadow = computeShadowMetrics(input.shadowSoftness, input.shadowElevation);

  let baseWidth = 0;
  let baseHeight = 0;
  let effectivePad = rawPad;
  let imageW = 0;
  let imageH = 0;
  let frameX = 0;
  let frameY = 0;

  if (aspectSpec.width === null || aspectSpec.height === null) {
    // Auto fit: preserve natural pixels up to MAX_BASE_AUTO_EDGE
    const longEdge = Math.max(srcW, srcH);
    const fitDown = longEdge > MAX_BASE_AUTO_EDGE ? MAX_BASE_AUTO_EDGE / longEdge : 1;
    imageW = Math.max(1, Math.round(srcW * fitDown));
    imageH = Math.max(1, Math.round(srcH * fitDown));
    baseWidth = imageW + glassBezel * 2 + effectivePad * 2;
    baseHeight = imageH + headerHeight + glassBezel * 2 + effectivePad * 2;
    frameX = effectivePad + glassBezel;
    frameY = effectivePad + glassBezel;
  } else {
    baseWidth = aspectSpec.width;
    baseHeight = aspectSpec.height;
    // Clamp padding so at least 200px or 40% of canvas stays usable for screenshot
    const maxSafePadX = Math.max(0, Math.floor((baseWidth - glassBezel * 2 - 120) / 2));
    const maxSafePadY = Math.max(
      0,
      Math.floor((baseHeight - glassBezel * 2 - headerHeight - 80) / 2),
    );
    effectivePad = Math.min(rawPad, maxSafePadX, maxSafePadY);

    const availW = Math.max(1, baseWidth - effectivePad * 2 - glassBezel * 2);
    const availH = Math.max(1, baseHeight - effectivePad * 2 - glassBezel * 2 - headerHeight);
    const fit = Math.min(availW / srcW, availH / srcH);
    imageW = Math.max(1, Math.round(srcW * fit));
    imageH = Math.max(1, Math.round(srcH * fit));

    const totalFrameW = imageW + glassBezel * 2;
    const totalFrameH = imageH + headerHeight + glassBezel * 2;
    frameX = Math.round((baseWidth - totalFrameW) / 2) + glassBezel;
    frameY = Math.round((baseHeight - totalFrameH) / 2) + glassBezel;
  }

  const frameRect: Rect = {
    x: frameX,
    y: frameY,
    w: imageW,
    h: imageH + headerHeight,
  };

  const headerRect: Rect = {
    x: frameX,
    y: frameY,
    w: imageW,
    h: headerHeight,
  };

  const imageRect: Rect = {
    x: frameX,
    y: frameY + headerHeight,
    w: imageW,
    h: imageH,
  };

  const glassRect: Rect = {
    x: frameX - glassBezel,
    y: frameY - glassBezel,
    w: imageW + glassBezel * 2,
    h: imageH + headerHeight + glassBezel * 2,
  };

  const clampedWinRadius = Math.min(
    rawWinRadius,
    Math.floor(Math.min(imageW, imageH + headerHeight) / 2),
  );
  const clampedOuterRadius = Math.min(
    rawOuterRadius,
    Math.floor(Math.min(baseWidth, baseHeight) / 2),
  );

  const fontSize = Math.round(clamp(Math.min(baseWidth, baseHeight) * 0.022, 13, 24));
  const wmMarginX = Math.max(18, Math.round(baseWidth * 0.024));
  const wmMarginY = Math.max(14, Math.round(baseHeight * 0.024));

  return {
    aspectId: aspectSpec.id,
    aspectLabel: aspectSpec.label,
    chromeStyle: input.chromeStyle,
    scale,
    baseWidth,
    baseHeight,
    outputWidth: Math.round(baseWidth * scale),
    outputHeight: Math.round(baseHeight * scale),
    padding: effectivePad,
    headerHeight,
    glassBezel,
    windowRadius: clampedWinRadius,
    outerRadius: clampedOuterRadius,
    imageRect,
    headerRect,
    frameRect,
    glassRect,
    shadow,
    watermark: {
      x: baseWidth - wmMarginX,
      y: baseHeight - wmMarginY,
      fontSize,
    },
  };
}

export function extensionForMime(format: ExportFormat): string {
  if (format === 'image/jpeg') return 'jpg';
  if (format === 'image/webp') return 'webp';
  return 'png';
}

export function isLosslessExport(format: ExportFormat): boolean {
  return format === 'image/png';
}

export function sanitizeFilenameStem(name: string, fallback: string = 'screenshot'): string {
  const withoutExt = name.replace(/\.[^.]+$/, '');
  const cleaned = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

export function buildExportFilename(
  sourceName: string,
  aspectId: AspectPresetId,
  scale: ExportScale,
  format: ExportFormat,
): string {
  const stem = sanitizeFilenameStem(sourceName);
  const aspectSlug = aspectId.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  const ext = extensionForMime(format);
  return `${stem}-${aspectSlug}-${scale}x.${ext}`;
}

export function validateImageFileMeta(
  name: string,
  mime: string,
  size: number,
): FileMetaValidation {
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, error: 'empty' };
  }
  if (size > MAX_FILE_BYTES) {
    return { ok: false, error: 'too_large' };
  }

  const normalizedMime = mime.trim().toLowerCase();
  const extMatch = /\.([a-z0-9]+)$/i.exec(name.trim());
  const ext = extMatch ? '.' + extMatch[1].toLowerCase() : '';

  if (ACCEPTED_IMAGE_MIMES.includes(normalizedMime)) {
    const inferredExt =
      ext && ACCEPTED_EXTENSIONS.includes(ext)
        ? ext
        : normalizedMime === 'image/jpeg'
          ? '.jpg'
          : normalizedMime === 'image/webp'
            ? '.webp'
            : normalizedMime === 'image/gif'
              ? '.gif'
              : normalizedMime === 'image/avif'
                ? '.avif'
                : '.png';
    return { ok: true, value: { mime: normalizedMime, ext: inferredExt } };
  }

  if (ext && ACCEPTED_EXTENSIONS.includes(ext)) {
    const mappedMime =
      ext === '.jpg' || ext === '.jpeg'
        ? 'image/jpeg'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.gif'
            ? 'image/gif'
            : ext === '.avif'
              ? 'image/avif'
              : 'image/png';
    return { ok: true, value: { mime: mappedMime, ext } };
  }

  return { ok: false, error: 'unsupported_type' };
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
