export const MIN_SLIDES = 2;
export const MAX_SLIDES = 10;
export const DEFAULT_SLIDES = 3;

export const MIN_OVERLAP_PX = 0;
export const MAX_OVERLAP_PX = 200;

export const MIN_QUALITY = 0.5;
export const MAX_QUALITY = 1;
export const DEFAULT_QUALITY = 0.92;

export const MAX_FILE_BYTES = 25_000_000;
export const MAX_IMAGE_PIXELS = 40_000_000;
export const ACCEPTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type ExportFormat = 'png' | 'jpeg' | 'webp';
export type FitMode = 'cover' | 'contain';
export type PresetId =
  | 'portrait-4-5'
  | 'square-1-1'
  | 'tall-3-4'
  | 'landscape-191-1'
  | 'story-9-16';
export type AdjustAxis = 'horizontal' | 'vertical' | 'none';

export type AspectPreset = {
  id: PresetId;
  width: number;
  height: number;
  ratioLabel: string;
};

export const ASPECT_PRESETS: readonly AspectPreset[] = [
  { id: 'portrait-4-5', width: 1080, height: 1350, ratioLabel: '4:5' },
  { id: 'square-1-1', width: 1080, height: 1080, ratioLabel: '1:1' },
  { id: 'tall-3-4', width: 1080, height: 1440, ratioLabel: '3:4' },
  { id: 'landscape-191-1', width: 1080, height: 566, ratioLabel: '1.91:1' },
  { id: 'story-9-16', width: 1080, height: 1920, ratioLabel: '9:16' },
];

export type Result<T, E extends string = string> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export type ImageValidationError =
  | 'invalid_type'
  | 'file_too_large'
  | 'invalid_dimensions'
  | 'too_many_pixels';

export type SplitPlanError =
  | 'invalid_dimensions'
  | 'invalid_slide_count'
  | 'invalid_preset'
  | 'invalid_overlap';

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type SlideSlice = {
  index: number;
  number: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
  outputWidth: number;
  outputHeight: number;
  stripStartX: number;
  stripEndX: number;
  overlapLeft: number;
  overlapRight: number;
  aspectDistortion: number;
  filename: string;
};

export type SplitPlanInput = {
  srcWidth: number;
  srcHeight: number;
  presetId: PresetId;
  slideCount: number;
  fitMode: FitMode;
  /** Anchor fraction along the cropped or padded axis (0 = start, 0.5 = center, 1 = end). */
  anchor: number;
  /** Optional seam overlap in output pixels between consecutive slides (0..200). */
  overlapPx: number;
  format: ExportFormat;
};

export type SplitPlan = {
  preset: AspectPreset;
  srcWidth: number;
  srcHeight: number;
  slideCount: number;
  fitMode: FitMode;
  anchor: number;
  overlapPx: number;
  stridePx: number;
  stripWidth: number;
  stripHeight: number;
  srcAspect: number;
  stripAspect: number;
  adjustAxis: AdjustAxis;
  /** Region sampled from the source image. */
  cropRect: Rect;
  /** Region occupied by the image inside the virtual strip. */
  stripDrawRect: Rect;
  /** Fraction of source image retained in cover mode, or fraction of strip filled in contain mode. */
  coverageRatio: number;
  maxAspectDistortion: number;
  slides: SlideSlice[];
  stitchedFilename: string;
};

const ACCEPTED_TYPE_SET: ReadonlySet<string> = new Set(ACCEPTED_MIME_TYPES);
const HEX_3_RE = /^#([0-9a-f]{3})$/i;
const HEX_6_RE = /^#([0-9a-f]{6})$/i;

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function getPresetById(id: string): AspectPreset | undefined {
  return ASPECT_PRESETS.find((preset) => preset.id === id);
}

export function clampSlideCount(count: number): number {
  if (!Number.isFinite(count)) return DEFAULT_SLIDES;
  return Math.min(MAX_SLIDES, Math.max(MIN_SLIDES, Math.round(count)));
}

export function clampAnchor(anchor: number): number {
  return clamp(anchor, 0, 1, 0.5);
}

export function clampOverlap(overlapPx: number, slideWidth: number): number {
  const safeMax = Math.max(0, Math.min(MAX_OVERLAP_PX, Math.floor(slideWidth / 2) - 1));
  if (!Number.isFinite(overlapPx)) return 0;
  return Math.min(safeMax, Math.max(MIN_OVERLAP_PX, Math.round(overlapPx)));
}

export function clampQuality(quality: number): number {
  return clamp(quality, MIN_QUALITY, MAX_QUALITY, DEFAULT_QUALITY);
}

export function normalizeHexColor(input: string, fallback = '#0f172a'): string {
  const trimmed = input.trim();
  const sixMatch = HEX_6_RE.exec(trimmed);
  if (sixMatch) return `#${sixMatch[1].toLowerCase()}`;
  const threeMatch = HEX_3_RE.exec(trimmed);
  if (threeMatch) {
    const [r, g, b] = threeMatch[1].toLowerCase().split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  const safeFallback = HEX_6_RE.exec(fallback.trim());
  return safeFallback ? `#${safeFallback[1].toLowerCase()}` : '#0f172a';
}

export function getCanvasMimeType(
  format: ExportFormat,
): 'image/png' | 'image/jpeg' | 'image/webp' {
  if (format === 'jpeg') return 'image/jpeg';
  if (format === 'webp') return 'image/webp';
  return 'image/png';
}

export function getFileExtension(format: ExportFormat): 'png' | 'jpg' | 'webp' {
  if (format === 'jpeg') return 'jpg';
  if (format === 'webp') return 'webp';
  return 'png';
}

export function buildSlideFilename(
  slideNumber: number,
  format: ExportFormat,
): string {
  const padded = String(Math.max(1, Math.round(slideNumber))).padStart(2, '0');
  return `slide-${padded}.${getFileExtension(format)}`;
}

export function buildStitchedFilename(
  slideCount: number,
  slideWidth: number,
  slideHeight: number,
  format: ExportFormat,
): string {
  const count = clampSlideCount(slideCount);
  const w = Math.max(1, Math.round(slideWidth));
  const h = Math.max(1, Math.round(slideHeight));
  return `carousel-strip-${count}x-${w}x${h}.${getFileExtension(format)}`;
}

export function validateImageFileMeta(
  mimeType: string,
  byteSize: number,
): Result<true, ImageValidationError> {
  if (!ACCEPTED_TYPE_SET.has(mimeType)) {
    return { ok: false, error: 'invalid_type' };
  }
  if (!Number.isFinite(byteSize) || byteSize <= 0 || byteSize > MAX_FILE_BYTES) {
    return { ok: false, error: 'file_too_large' };
  }
  return { ok: true, value: true };
}

export function validateImageDimensions(
  width: number,
  height: number,
): Result<{ width: number; height: number }, ImageValidationError> {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { ok: false, error: 'invalid_dimensions' };
  }
  const w = Math.floor(width);
  const h = Math.floor(height);
  if (w <= 0 || h <= 0) {
    return { ok: false, error: 'invalid_dimensions' };
  }
  if (w * h > MAX_IMAGE_PIXELS) {
    return { ok: false, error: 'too_many_pixels' };
  }
  return { ok: true, value: { width: w, height: h } };
}

/**
 * Computes the total virtual strip width for `slideCount` slides of width
 * `slideWidth` with `overlapPx` shared between adjacent slides.
 */
export function computeStripWidth(
  slideWidth: number,
  slideCount: number,
  overlapPx: number,
): number {
  const stride = slideWidth - overlapPx;
  return slideWidth + (slideCount - 1) * stride;
}

/**
 * Chooses the slide count (2..10) whose combined strip aspect ratio matches
 * the source image's aspect ratio as closely as possible in log-ratio space.
 */
export function autoCalculateSlideCount(
  srcWidth: number,
  srcHeight: number,
  presetId: PresetId,
  overlapPx = 0,
): number {
  const preset = getPresetById(presetId) ?? ASPECT_PRESETS[0];
  if (!Number.isFinite(srcWidth) || !Number.isFinite(srcHeight) || srcWidth <= 0 || srcHeight <= 0) {
    return DEFAULT_SLIDES;
  }
  const safeOverlap = clampOverlap(overlapPx, preset.width);
  const srcAspect = srcWidth / srcHeight;

  let bestCount = MIN_SLIDES;
  let bestDiff = Number.POSITIVE_INFINITY;

  for (let count = MIN_SLIDES; count <= MAX_SLIDES; count += 1) {
    const stripW = computeStripWidth(preset.width, count, safeOverlap);
    const stripAspect = stripW / preset.height;
    const diff = Math.abs(Math.log(srcAspect / stripAspect));
    if (diff < bestDiff) {
      bestDiff = diff;
      bestCount = count;
    }
  }
  return bestCount;
}

/**
 * Computes the exact strip dimensions, crop/placement rectangles, per-slide
 * source-to-destination draw coordinates, aspect distortion check, and output
 * filenames for a seamless carousel split.
 */
export function computeSplitPlan(input: SplitPlanInput): Result<SplitPlan, SplitPlanError> {
  const { srcWidth, srcHeight, presetId, slideCount, fitMode, anchor, overlapPx, format } = input;

  if (!Number.isFinite(srcWidth) || !Number.isFinite(srcHeight) || srcWidth <= 0 || srcHeight <= 0) {
    return { ok: false, error: 'invalid_dimensions' };
  }
  if (!Number.isInteger(slideCount) || slideCount < MIN_SLIDES || slideCount > MAX_SLIDES) {
    return { ok: false, error: 'invalid_slide_count' };
  }

  const preset = getPresetById(presetId);
  if (!preset) {
    return { ok: false, error: 'invalid_preset' };
  }

  const maxAllowedOverlap = Math.max(0, Math.min(MAX_OVERLAP_PX, Math.floor(preset.width / 2) - 1));
  if (!Number.isFinite(overlapPx) || overlapPx < MIN_OVERLAP_PX || overlapPx > maxAllowedOverlap) {
    return { ok: false, error: 'invalid_overlap' };
  }

  const safeOverlap = Math.round(overlapPx);
  const safeAnchor = clampAnchor(anchor);
  const stridePx = preset.width - safeOverlap;
  const stripWidth = computeStripWidth(preset.width, slideCount, safeOverlap);
  const stripHeight = preset.height;

  const srcAspect = srcWidth / srcHeight;
  const stripAspect = stripWidth / stripHeight;
  const epsilon = 1e-6;

  let cropRect: Rect;
  let stripDrawRect: Rect;
  let adjustAxis: AdjustAxis;
  let coverageRatio: number;

  if (fitMode === 'cover') {
    stripDrawRect = { x: 0, y: 0, width: stripWidth, height: stripHeight };
    if (Math.abs(srcAspect - stripAspect) <= epsilon) {
      cropRect = { x: 0, y: 0, width: srcWidth, height: srcHeight };
      adjustAxis = 'none';
    } else if (srcAspect > stripAspect) {
      const cropW = srcHeight * stripAspect;
      cropRect = {
        x: (srcWidth - cropW) * safeAnchor,
        y: 0,
        width: cropW,
        height: srcHeight,
      };
      adjustAxis = 'horizontal';
    } else {
      const cropH = srcWidth / stripAspect;
      cropRect = {
        x: 0,
        y: (srcHeight - cropH) * safeAnchor,
        width: srcWidth,
        height: cropH,
      };
      adjustAxis = 'vertical';
    }
    coverageRatio = (cropRect.width * cropRect.height) / (srcWidth * srcHeight);
  } else {
    cropRect = { x: 0, y: 0, width: srcWidth, height: srcHeight };
    if (Math.abs(srcAspect - stripAspect) <= epsilon) {
      stripDrawRect = { x: 0, y: 0, width: stripWidth, height: stripHeight };
      adjustAxis = 'none';
    } else if (srcAspect > stripAspect) {
      const drawH = stripWidth / srcAspect;
      stripDrawRect = {
        x: 0,
        y: (stripHeight - drawH) * safeAnchor,
        width: stripWidth,
        height: drawH,
      };
      adjustAxis = 'vertical';
    } else {
      const drawW = stripHeight * srcAspect;
      stripDrawRect = {
        x: (stripWidth - drawW) * safeAnchor,
        y: 0,
        width: drawW,
        height: stripHeight,
      };
      adjustAxis = 'horizontal';
    }
    coverageRatio = (stripDrawRect.width * stripDrawRect.height) / (stripWidth * stripHeight);
  }

  const slides: SlideSlice[] = [];
  let maxAspectDistortion = 0;

  for (let i = 0; i < slideCount; i += 1) {
    const stripStartX = i * stridePx;
    const stripEndX = stripStartX + preset.width;
    const overlapLeft = i > 0 ? safeOverlap : 0;
    const overlapRight = i < slideCount - 1 ? safeOverlap : 0;

    let sx = 0;
    let sy = 0;
    let sw = 0;
    let sh = 0;
    let dx = 0;
    let dy = 0;
    let dw = 0;
    let dh = 0;
    let aspectDistortion = 0;

    if (fitMode === 'cover') {
      const srcPerStripX = cropRect.width / stripWidth;
      sx = cropRect.x + stripStartX * srcPerStripX;
      sy = cropRect.y;
      sw = preset.width * srcPerStripX;
      sh = cropRect.height;
      dx = 0;
      dy = 0;
      dw = preset.width;
      dh = preset.height;
    } else {
      const ix0 = Math.max(stripStartX, stripDrawRect.x);
      const ix1 = Math.min(stripEndX, stripDrawRect.x + stripDrawRect.width);
      if (ix1 > ix0) {
        const srcPerStrip = srcWidth / stripDrawRect.width;
        dx = ix0 - stripStartX;
        dy = stripDrawRect.y;
        dw = ix1 - ix0;
        dh = stripDrawRect.height;
        sx = (ix0 - stripDrawRect.x) * srcPerStrip;
        sy = 0;
        sw = dw * srcPerStrip;
        sh = srcHeight;
      }
    }

    if (sw > 0 && sh > 0 && dw > 0 && dh > 0) {
      aspectDistortion = Math.abs((sw / sh) / (dw / dh) - 1);
      if (aspectDistortion > maxAspectDistortion) {
        maxAspectDistortion = aspectDistortion;
      }
    }

    slides.push({
      index: i,
      number: i + 1,
      sx,
      sy,
      sw,
      sh,
      dx,
      dy,
      dw,
      dh,
      outputWidth: preset.width,
      outputHeight: preset.height,
      stripStartX,
      stripEndX,
      overlapLeft,
      overlapRight,
      aspectDistortion,
      filename: buildSlideFilename(i + 1, format),
    });
  }

  return {
    ok: true,
    value: {
      preset,
      srcWidth,
      srcHeight,
      slideCount,
      fitMode,
      anchor: safeAnchor,
      overlapPx: safeOverlap,
      stridePx,
      stripWidth,
      stripHeight,
      srcAspect,
      stripAspect,
      adjustAxis,
      cropRect,
      stripDrawRect,
      coverageRatio,
      maxAspectDistortion,
      slides,
      stitchedFilename: buildStitchedFilename(slideCount, preset.width, preset.height, format),
    },
  };
}

export function formatDimensions(width: number, height: number): string {
  const w = Number.isFinite(width) && width > 0 ? Math.round(width) : 0;
  const h = Number.isFinite(height) && height > 0 ? Math.round(height) : 0;
  return `${w} × ${h} px`;
}

function formatFixed(value: number, digits: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
  }).format(value);
}

export function formatPercent(ratio: number, locale = 'en'): string {
  return formatFixed(Number.isFinite(ratio) ? ratio * 100 : 0, 1, locale);
}

export function formatByteSize(bytes: number, locale = 'en'): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (Math.round(bytes) < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  // Pick the unit from the printed value, so 1023.96 KB shows as 1.00 MB, not 1024.0 KB.
  if (Math.round(kb * 10) < 1024 * 10) return `${formatFixed(kb, 1, locale)} KB`;
  const mb = kb / 1024;
  return `${formatFixed(mb, 2, locale)} MB`;
}
