export const FRAME_STYLES = ['polaroid', 'square-instant', 'instax-mini', 'gallery-mat'] as const;
export type FrameStyle = (typeof FRAME_STYLES)[number];

export const CAPTION_FONTS = ['sans', 'serif', 'mono', 'handwriting'] as const;
export type CaptionFont = (typeof CAPTION_FONTS)[number];

export const CAPTION_ALIGNS = ['left', 'center', 'right'] as const;
export type CaptionAlign = (typeof CAPTION_ALIGNS)[number];

export const FIT_MODES = ['cover', 'contain'] as const;
export type FitMode = (typeof FIT_MODES)[number];

export const EXPORT_FORMATS = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const LONG_EDGE_PRESETS = [1200, 1600, 2000, 2400] as const;
export type LongEdgePreset = (typeof LONG_EDGE_PRESETS)[number];

export const ACCEPTED_IMAGE_MIMES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
];

export const ACCEPTED_EXTENSIONS: readonly string[] = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.avif',
];

export const PAPER_PRESETS: readonly { id: 'white' | 'cream' | 'ivory' | 'obsidian'; hex: string }[] = [
  { id: 'white', hex: '#FFFFFF' },
  { id: 'cream', hex: '#F7F3E8' },
  { id: 'ivory', hex: '#EFE9DC' },
  { id: 'obsidian', hex: '#18181B' },
];

export const BACKDROP_PRESETS: readonly { id: 'warm' | 'mist' | 'sand' | 'charcoal' | 'slate'; hex: string }[] = [
  { id: 'warm', hex: '#E8E3DA' },
  { id: 'mist', hex: '#DDE3EA' },
  { id: 'sand', hex: '#EDE6D8' },
  { id: 'charcoal', hex: '#1F2023' },
  { id: 'slate', hex: '#2B3530' },
];

export const DEFAULT_PAPER_HEX = '#FFFFFF';
export const DEFAULT_BACKDROP_HEX = '#E8E3DA';
export const DEFAULT_LONG_EDGE: LongEdgePreset = 1600;
export const DEFAULT_BORDER_SCALE = 1.0;
export const MIN_BORDER_SCALE = 0.5;
export const MAX_BORDER_SCALE = 2.0;

export const MIN_TILT_DEG = -8;
export const MAX_TILT_DEG = 8;
export const DEFAULT_TILT_DEG = 0;

export const MIN_ZOOM = 1.0;
export const MAX_ZOOM = 2.5;
export const DEFAULT_ZOOM = 1.0;

export const MIN_PAN = -100;
export const MAX_PAN = 100;

export const MIN_BACKDROP_PAD_PCT = 4;
export const MAX_BACKDROP_PAD_PCT = 24;
export const DEFAULT_BACKDROP_PAD_PCT = 10;

export const MIN_QUALITY_PCT = 60;
export const MAX_QUALITY_PCT = 100;
export const DEFAULT_QUALITY_PCT = 92;

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_CAPTION_LENGTH = 120;
export const MAX_DATE_STAMP_LENGTH = 24;

export const SAMPLE_IMAGE_NAME = 'coastal-sunset-sample.png';
export const SAMPLE_WIDTH = 1500;
export const SAMPLE_HEIGHT = 1000;

export type Rect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type CardLayoutOptions = {
  style: FrameStyle;
  sourceWidth: number;
  sourceHeight: number;
  longEdgePx: number;
  borderScale: number;
  doubleMat: boolean;
  hasCaption: boolean;
};

export type CardLayout = {
  style: FrameStyle;
  width: number;
  height: number;
  window: Rect;
  topPad: number;
  sidePad: number;
  bottomPad: number;
  cornerRadius: number;
  innerMatInset: number;
  bevelWidth: number;
  isDoubleMat: boolean;
  aspectRatioLabel: string;
};

export type BackdropOptions = {
  enabled: boolean;
  transparent: boolean;
  dropShadow: boolean;
  tiltDeg: number;
  padPct: number;
};

export type CanvasComposition = {
  width: number;
  height: number;
  cardCenterX: number;
  cardCenterY: number;
  cardWidth: number;
  cardHeight: number;
  rotationDeg: number;
  rotationRad: number;
  rotatedBoxWidth: number;
  rotatedBoxHeight: number;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  shadowAlpha: number;
  hasBackdrop: boolean;
  isTransparent: boolean;
};

export type PhotoDrawPlan = {
  fitMode: FitMode;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
  zoom: number;
  canPanX: boolean;
  canPanY: boolean;
};

export type CaptionMetrics = {
  x: number;
  y: number;
  maxWidth: number;
  fontSize: number;
  fontCss: string;
  paddingX: number;
};

export type DateStampMetrics = {
  x: number;
  y: number;
  fontSize: number;
  shadowBlur: number;
};

export type FileMetaValidation =
  | { ok: true; value: { mime: string; ext: string } }
  | { ok: false; error: 'empty' | 'too_large' | 'unsupported_type' };

type FrameSpec = {
  outerW: number;
  outerH: number;
  side: number;
  top: number;
  bottom: number;
  cornerRadiusRatio: number;
  ratioLabel: string;
};

const FRAME_SPECS: Record<'polaroid' | 'square-instant' | 'instax-mini', FrameSpec> = {
  // Authentic Polaroid 600 / SX-70 physical card: 88 x 107 mm, 79 x 79 mm square image
  polaroid: {
    outerW: 88,
    outerH: 107,
    side: 4.5,
    top: 4.5,
    bottom: 23.5,
    cornerRadiusRatio: 0.008,
    ratioLabel: '88:107',
  },
  // Square Instant card: 100 x 100 mm outer card with 78 x 78 mm square image window
  'square-instant': {
    outerW: 100,
    outerH: 100,
    side: 11,
    top: 7,
    bottom: 15,
    cornerRadiusRatio: 0.012,
    ratioLabel: '1:1',
  },
  // Authentic Fujifilm Instax Mini physical card: 54 x 86 mm, 46 x 62 mm portrait window
  'instax-mini': {
    outerW: 54,
    outerH: 86,
    side: 4,
    top: 5,
    bottom: 19,
    cornerRadiusRatio: 0.022,
    ratioLabel: '54:86',
  },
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

export function normalizeHexColor(input: string, fallback: string = DEFAULT_PAPER_HEX): string {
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
  const clean = normalizeHexColor(hex, DEFAULT_PAPER_HEX).slice(1);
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

export function getContrastInkColor(paperHex: string): string {
  return getRelativeLuminance(paperHex) < 0.35 ? '#F2EFE9' : '#262629';
}

export function getSubtleLineColor(paperHex: string): string {
  return getRelativeLuminance(paperHex) < 0.35
    ? 'rgba(255, 255, 255, 0.16)'
    : 'rgba(24, 24, 27, 0.14)';
}

export function getCardEdgeStrokeColor(paperHex: string): string {
  return getRelativeLuminance(paperHex) < 0.35
    ? 'rgba(255, 255, 255, 0.10)'
    : 'rgba(24, 24, 27, 0.09)';
}

export function getDoubleMatInnerColor(paperHex: string): string {
  return getRelativeLuminance(paperHex) < 0.35 ? '#26262A' : '#E7E2D8';
}

export function formatFilmDateStamp(date: Date): string {
  const yy = String(date.getFullYear() % 100).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `'${yy} ${mm} ${dd}`;
}

export function computeCardLayout(options: CardLayoutOptions): CardLayout {
  const longEdge = Math.round(clamp(options.longEdgePx, 400, 4096));
  const scale = clamp(options.borderScale, MIN_BORDER_SCALE, MAX_BORDER_SCALE);
  const srcW = options.sourceWidth > 0 && Number.isFinite(options.sourceWidth) ? options.sourceWidth : 1500;
  const srcH = options.sourceHeight > 0 && Number.isFinite(options.sourceHeight) ? options.sourceHeight : 1000;

  if (options.style === 'gallery-mat') {
    const rawAspect = srcW / srcH;
    const aspect = clamp(rawAspect, 0.5, 2.2);
    const baseRatio = 0.12 * scale;
    const extraBottomRatio = options.hasCaption ? 0.05 : 0;

    // Solve outer dimensions so the long edge equals longEdge
    const normWinW = aspect >= 1 ? 1 : aspect;
    const normWinH = aspect >= 1 ? 1 / aspect : 1;
    const normPad = baseRatio;
    const normExtraBottom = extraBottomRatio;

    const normOuterW = normWinW + 2 * normPad;
    const normOuterH = normWinH + 2 * normPad + normExtraBottom;
    const pxPerUnit = longEdge / Math.max(normOuterW, normOuterH);

    const width = Math.max(1, Math.round(normOuterW * pxPerUnit));
    const height = Math.max(1, Math.round(normOuterH * pxPerUnit));
    const sidePad = Math.max(8, Math.round(normPad * pxPerUnit));
    const topPad = Math.max(8, Math.round(normPad * pxPerUnit));
    const bottomPad = Math.max(8, Math.round((normPad + normExtraBottom) * pxPerUnit));

    const winW = Math.max(16, width - sidePad * 2);
    const winH = Math.max(16, height - topPad - bottomPad);
    const bevelWidth = Math.max(1, Math.round(longEdge * 0.0014));
    const innerMatInset = options.doubleMat ? Math.max(6, Math.round(Math.min(sidePad, topPad) * 0.14)) : 0;

    return {
      style: 'gallery-mat',
      width,
      height,
      window: { x: sidePad, y: topPad, w: winW, h: winH },
      topPad,
      sidePad,
      bottomPad,
      cornerRadius: 0,
      innerMatInset,
      bevelWidth,
      isDoubleMat: options.doubleMat,
      aspectRatioLabel: `${Math.round(aspect * 100) / 100}:1`,
    };
  }

  const spec = FRAME_SPECS[options.style];
  const baseWinW = spec.outerW - spec.side * 2;
  const baseWinH = spec.outerH - spec.top - spec.bottom;

  const scaledSide = spec.side * scale;
  const scaledTop = spec.top * scale;
  const scaledBottom = spec.bottom * scale;

  const outerW = baseWinW + scaledSide * 2;
  const outerH = baseWinH + scaledTop + scaledBottom;

  const pxPerUnit = longEdge / Math.max(outerW, outerH);
  const width = Math.max(1, Math.round(outerW * pxPerUnit));
  const height = Math.max(1, Math.round(outerH * pxPerUnit));
  const sidePad = Math.max(4, Math.round(scaledSide * pxPerUnit));
  const topPad = Math.max(4, Math.round(scaledTop * pxPerUnit));
  const bottomPad = Math.max(8, Math.round(scaledBottom * pxPerUnit));

  const winW = Math.max(16, width - sidePad * 2);
  const winH = Math.max(16, height - topPad - bottomPad);
  const cornerRadius = Math.round(longEdge * spec.cornerRadiusRatio);
  const bevelWidth = Math.max(1, Math.round(longEdge * 0.0012));

  return {
    style: options.style,
    width,
    height,
    window: { x: sidePad, y: topPad, w: winW, h: winH },
    topPad,
    sidePad,
    bottomPad,
    cornerRadius,
    innerMatInset: 0,
    bevelWidth,
    isDoubleMat: false,
    aspectRatioLabel: spec.ratioLabel,
  };
}

export function computeRotatedBoundingBox(
  width: number,
  height: number,
  angleDeg: number,
): { width: number; height: number } {
  const rad = (clamp(angleDeg, -90, 90) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    width: Math.ceil(width * cos + height * sin),
    height: Math.ceil(width * sin + height * cos),
  };
}

export function computeOutputCanvas(
  card: CardLayout,
  options: BackdropOptions,
): CanvasComposition {
  if (!options.enabled) {
    return {
      width: card.width,
      height: card.height,
      cardCenterX: card.width / 2,
      cardCenterY: card.height / 2,
      cardWidth: card.width,
      cardHeight: card.height,
      rotationDeg: 0,
      rotationRad: 0,
      rotatedBoxWidth: card.width,
      rotatedBoxHeight: card.height,
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      shadowAlpha: 0,
      hasBackdrop: false,
      isTransparent: false,
    };
  }

  const tiltDeg = clamp(options.tiltDeg, MIN_TILT_DEG, MAX_TILT_DEG);
  const padPct = clamp(options.padPct, MIN_BACKDROP_PAD_PCT, MAX_BACKDROP_PAD_PCT);
  const longEdge = Math.max(card.width, card.height);
  const padPx = Math.round(longEdge * (padPct / 100));

  const rotated = computeRotatedBoundingBox(card.width, card.height, tiltDeg);
  const shadowBlur = options.dropShadow ? Math.round(longEdge * 0.036) : 0;
  const shadowOffsetY = options.dropShadow ? Math.round(longEdge * 0.016) : 0;
  const shadowOffsetX = 0;

  const extraShadowX = options.dropShadow ? Math.round(shadowBlur * 0.35) : 0;
  const extraShadowBottom = options.dropShadow ? Math.round(shadowBlur * 0.55 + shadowOffsetY * 0.5) : 0;

  const width = rotated.width + (padPx + extraShadowX) * 2;
  const height = rotated.height + padPx * 2 + extraShadowBottom;
  const cardCenterX = width / 2;
  const cardCenterY = padPx + rotated.height / 2;

  return {
    width,
    height,
    cardCenterX,
    cardCenterY,
    cardWidth: card.width,
    cardHeight: card.height,
    rotationDeg: tiltDeg,
    rotationRad: (tiltDeg * Math.PI) / 180,
    rotatedBoxWidth: rotated.width,
    rotatedBoxHeight: rotated.height,
    shadowBlur,
    shadowOffsetX,
    shadowOffsetY,
    shadowAlpha: options.dropShadow ? 0.24 : 0,
    hasBackdrop: true,
    isTransparent: options.transparent,
  };
}

export function computePhotoDrawPlan(
  sourceWidth: number,
  sourceHeight: number,
  windowRect: Rect,
  fitMode: FitMode,
  zoomInput: number,
  panXPct: number,
  panYPct: number,
): PhotoDrawPlan {
  const srcW = sourceWidth > 0 && Number.isFinite(sourceWidth) ? sourceWidth : 1;
  const srcH = sourceHeight > 0 && Number.isFinite(sourceHeight) ? sourceHeight : 1;
  const winW = windowRect.w > 0 ? windowRect.w : 1;
  const winH = windowRect.h > 0 ? windowRect.h : 1;

  const panX = clamp(panXPct, MIN_PAN, MAX_PAN) / 100;
  const panY = clamp(panYPct, MIN_PAN, MAX_PAN) / 100;

  if (fitMode === 'contain') {
    const srcAspect = srcW / srcH;
    const winAspect = winW / winH;
    let dw = winW;
    let dh = winH;
    if (srcAspect > winAspect) {
      dw = winW;
      dh = winW / srcAspect;
    } else {
      dh = winH;
      dw = winH * srcAspect;
    }
    return {
      fitMode: 'contain',
      sx: 0,
      sy: 0,
      sw: srcW,
      sh: srcH,
      dx: windowRect.x + (winW - dw) / 2,
      dy: windowRect.y + (winH - dh) / 2,
      dw,
      dh,
      zoom: 1,
      canPanX: false,
      canPanY: false,
    };
  }

  const zoom = clamp(zoomInput, MIN_ZOOM, MAX_ZOOM);
  const srcAspect = srcW / srcH;
  const winAspect = winW / winH;

  let baseSw = srcW;
  let baseSh = srcH;
  if (srcAspect > winAspect) {
    // Source is wider than window -> crop left/right
    baseSh = srcH;
    baseSw = srcH * winAspect;
  } else {
    // Source is taller than window -> crop top/bottom
    baseSw = srcW;
    baseSh = srcW / winAspect;
  }

  const sw = baseSw / zoom;
  const sh = baseSh / zoom;
  const slackX = Math.max(0, srcW - sw);
  const slackY = Math.max(0, srcH - sh);

  const sx = clamp((slackX / 2) * (1 + panX), 0, slackX);
  const sy = clamp((slackY / 2) * (1 + panY), 0, slackY);

  return {
    fitMode: 'cover',
    sx,
    sy,
    sw,
    sh,
    dx: windowRect.x,
    dy: windowRect.y,
    dw: winW,
    dh: winH,
    zoom,
    canPanX: slackX > 0.5,
    canPanY: slackY > 0.5,
  };
}

export function computeCaptionMetrics(
  card: CardLayout,
  font: CaptionFont,
  align: CaptionAlign,
): CaptionMetrics {
  const paddingX = Math.max(card.sidePad, Math.round(card.width * 0.055));
  const maxWidth = Math.max(60, card.width - paddingX * 2);
  const baseScale = card.style === 'gallery-mat' ? 0.24 : 0.20;
  const fontSize = Math.round(clamp(card.bottomPad * baseScale, 14, Math.max(22, card.width * 0.048)));

  let x = card.width / 2;
  if (align === 'left') x = paddingX;
  else if (align === 'right') x = card.width - paddingX;

  const y = card.window.y + card.window.h + card.bottomPad * 0.52;

  let fontCss = `500 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  if (font === 'serif') {
    fontCss = `400 ${fontSize}px Georgia, "Times New Roman", serif`;
  } else if (font === 'mono') {
    fontCss = `500 ${Math.round(fontSize * 0.9)}px "Courier New", ui-monospace, monospace`;
  } else if (font === 'handwriting') {
    fontCss = `italic 500 ${Math.round(fontSize * 1.12)}px Georgia, "Palatino Linotype", cursive, serif`;
  }

  return {
    x,
    y,
    maxWidth,
    fontSize,
    fontCss,
    paddingX,
  };
}

export function computeDateStampMetrics(windowRect: Rect): DateStampMetrics {
  const minDim = Math.min(windowRect.w, windowRect.h);
  const fontSize = Math.round(clamp(minDim * 0.042, 12, 54));
  const insetX = Math.round(minDim * 0.048);
  const insetY = Math.round(minDim * 0.042);
  return {
    x: windowRect.x + windowRect.w - insetX,
    y: windowRect.y + windowRect.h - insetY,
    fontSize,
    shadowBlur: Math.max(2, Math.round(fontSize * 0.28)),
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

export function sanitizeFilenameStem(name: string, fallback: string = 'framed-photo'): string {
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
  style: FrameStyle,
  format: ExportFormat,
): string {
  const stem = sanitizeFilenameStem(sourceName);
  const ext = extensionForMime(format);
  return `${stem}-${style}.${ext}`;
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
