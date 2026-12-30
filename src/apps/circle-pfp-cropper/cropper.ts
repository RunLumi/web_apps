export const OUTPUT_SIZES = [256, 512, 1024, 2048] as const;
export type OutputSize = (typeof OUTPUT_SIZES)[number];

export const PREVIEW_THUMB_SIZES = [128, 64, 32] as const;

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 5;
export const MIN_ROTATION = -180;
export const MAX_ROTATION = 180;
export const MIN_BORDER_WIDTH = 0;
export const MAX_BORDER_WIDTH = 40;
export const MIN_RING_GAP = 0;
export const MAX_RING_GAP = 24;
export const MIN_WEBP_QUALITY = 0.5;
export const MAX_WEBP_QUALITY = 1;
export const REFERENCE_SIZE = 512;

export const MAX_FILE_BYTES = 20_000_000;
export const MAX_IMAGE_PIXELS = 24_000_000;
export const ACCEPTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type ExportFormat = 'png' | 'webp';
export type BorderStyle = 'solid' | 'gradient' | 'ring';
export type BackgroundMode = 'transparent' | 'solid';
export type RingInnerMode = 'transparent' | 'solid';

export type Point = {
  x: number;
  y: number;
};

export type Dimensions = {
  width: number;
  height: number;
};

export type Result<T, E extends string = string> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export type ImageValidationError =
  | 'invalid_type'
  | 'file_too_large'
  | 'invalid_dimensions'
  | 'too_many_pixels';

export type ExportConfigError = 'invalid_size' | 'invalid_format';

export type CropTransform = {
  zoom: number;
  rotationDeg: number;
  flipX: boolean;
  flipY: boolean;
  /** Horizontal offset normalized by the crop circle diameter (0 = centered). */
  panX: number;
  /** Vertical offset normalized by the crop circle diameter (0 = centered). */
  panY: number;
};

export type BorderConfig = {
  style: BorderStyle;
  /** Border thickness in px at the 512px reference output size (0..40). */
  width: number;
  color1: string;
  color2: string;
  angleDeg: number;
  /** Ring gap thickness in px at the 512px reference output size (0..24). */
  ringGap: number;
  ringInnerMode: RingInnerMode;
  ringInnerColor: string;
};

export type BorderRadii = {
  outputSize: number;
  scaleFactor: number;
  outerRadius: number;
  borderWidth: number;
  borderStrokeRadius: number;
  borderInnerRadius: number;
  ringGap: number;
  imageClipRadius: number;
  imageDiameter: number;
};

export type GradientLine = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
};

export type DrawTransformInput = {
  srcWidth: number;
  srcHeight: number;
  canvasSize: number;
  clipDiameter: number;
  transform: CropTransform;
};

export type DrawTransform = {
  centerX: number;
  centerY: number;
  offsetX: number;
  offsetY: number;
  panX: number;
  panY: number;
  scale: number;
  drawWidth: number;
  drawHeight: number;
  rotationRad: number;
  scaleX: 1 | -1;
  scaleY: 1 | -1;
};

export const DEFAULT_TRANSFORM: CropTransform = {
  zoom: 1,
  rotationDeg: 0,
  flipX: false,
  flipY: false,
  panX: 0,
  panY: 0,
};

export const DEFAULT_BORDER: BorderConfig = {
  style: 'gradient',
  width: 12,
  color1: '#6366f1',
  color2: '#ec4899',
  angleDeg: 135,
  ringGap: 8,
  ringInnerMode: 'transparent',
  ringInnerColor: '#0f172a',
};

const ACCEPTED_TYPE_SET: ReadonlySet<string> = new Set(ACCEPTED_MIME_TYPES);
const OUTPUT_SIZE_SET: ReadonlySet<number> = new Set(OUTPUT_SIZES);
const HEX_3_RE = /^#([0-9a-f]{3})$/i;
const HEX_6_RE = /^#([0-9a-f]{6})$/i;
const UNSAFE_FILENAME_RE = /[^\p{L}\p{M}\p{N}_-]+/gu;

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function clampZoom(zoom: number): number {
  return clamp(zoom, MIN_ZOOM, MAX_ZOOM, MIN_ZOOM);
}

export function clampRotation(deg: number): number {
  return clamp(deg, MIN_ROTATION, MAX_ROTATION, 0);
}

export function clampBorderWidth(width: number): number {
  return clamp(Math.round(width), MIN_BORDER_WIDTH, MAX_BORDER_WIDTH, 0);
}

export function clampRingGap(gap: number): number {
  return clamp(Math.round(gap), MIN_RING_GAP, MAX_RING_GAP, 0);
}

export function clampAngle(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const normalized = deg % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}

export function clampWebpQuality(quality: number): number {
  return clamp(quality, MIN_WEBP_QUALITY, MAX_WEBP_QUALITY, 0.92);
}

export function normalizeHexColor(input: string, fallback = '#000000'): string {
  const trimmed = input.trim();
  const sixMatch = HEX_6_RE.exec(trimmed);
  if (sixMatch) return `#${sixMatch[1].toLowerCase()}`;
  const threeMatch = HEX_3_RE.exec(trimmed);
  if (threeMatch) {
    const [r, g, b] = threeMatch[1].toLowerCase().split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  const safeFallback = HEX_6_RE.exec(fallback.trim());
  return safeFallback ? `#${safeFallback[1].toLowerCase()}` : '#000000';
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
): Result<Dimensions, ImageValidationError> {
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

export function validateExportConfig(
  size: number,
  format: string,
  quality: number,
): Result<{ size: OutputSize; format: ExportFormat; quality: number }, ExportConfigError> {
  if (!OUTPUT_SIZE_SET.has(size)) {
    return { ok: false, error: 'invalid_size' };
  }
  if (format !== 'png' && format !== 'webp') {
    return { ok: false, error: 'invalid_format' };
  }
  return {
    ok: true,
    value: {
      size: size as OutputSize,
      format,
      quality: clampWebpQuality(quality),
    },
  };
}

export function getCanvasMimeType(format: ExportFormat): 'image/png' | 'image/webp' {
  return format === 'webp' ? 'image/webp' : 'image/png';
}

/**
 * Reports what the browser really encoded. `canvas.toBlob` returns a PNG when it
 * cannot write the requested type, so the file name must follow the blob.
 */
export function resolveEncodedFormat(blobType: string): ExportFormat {
  return blobType === 'image/webp' ? 'webp' : 'png';
}

/**
 * Computes the uniform scale required so an image fully covers a square/circle
 * of diameter `targetDiameter` at zoom 1.
 */
export function computeCoverScale(
  srcWidth: number,
  srcHeight: number,
  targetDiameter: number,
): number {
  if (
    !Number.isFinite(srcWidth) ||
    !Number.isFinite(srcHeight) ||
    !Number.isFinite(targetDiameter) ||
    srcWidth <= 0 ||
    srcHeight <= 0 ||
    targetDiameter <= 0
  ) {
    return 1;
  }
  return targetDiameter / Math.min(srcWidth, srcHeight);
}

/**
 * Computes drawn image dimensions after cover-scaling and zoom clamping.
 */
export function computeScaledImageSize(
  srcWidth: number,
  srcHeight: number,
  targetDiameter: number,
  zoom: number,
): Dimensions {
  const safeZoom = clampZoom(zoom);
  const scale = computeCoverScale(srcWidth, srcHeight, targetDiameter) * safeZoom;
  return {
    width: Math.max(0, srcWidth) * scale,
    height: Math.max(0, srcHeight) * scale,
  };
}

/**
 * Returns the maximum horizontal and vertical center offset (in pixels along
 * the image's local unrotated axes) before any edge crosses inside the crop circle.
 */
export function computeMaxPanOffset(
  srcWidth: number,
  srcHeight: number,
  targetDiameter: number,
  zoom: number,
): Point {
  if (
    !Number.isFinite(srcWidth) ||
    !Number.isFinite(srcHeight) ||
    !Number.isFinite(targetDiameter) ||
    srcWidth <= 0 ||
    srcHeight <= 0 ||
    targetDiameter <= 0
  ) {
    return { x: 0, y: 0 };
  }
  const scaled = computeScaledImageSize(srcWidth, srcHeight, targetDiameter, zoom);
  return {
    x: Math.max(0, (scaled.width - targetDiameter) / 2),
    y: Math.max(0, (scaled.height - targetDiameter) / 2),
  };
}

/**
 * Clamps a screen-space pixel pan offset so the crop circle always stays fully
 * covered by the rotated image rectangle.
 */
export function clampPanOffsetPx(
  offsetX: number,
  offsetY: number,
  srcWidth: number,
  srcHeight: number,
  targetDiameter: number,
  zoom: number,
  rotationDeg = 0,
): Point {
  const maxLocal = computeMaxPanOffset(srcWidth, srcHeight, targetDiameter, zoom);
  const safeX = Number.isFinite(offsetX) ? offsetX : 0;
  const safeY = Number.isFinite(offsetY) ? offsetY : 0;

  if (maxLocal.x === 0 && maxLocal.y === 0) {
    return { x: 0, y: 0 };
  }

  const rad = (clampRotation(rotationDeg) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Transform screen offset into the image's local rotated frame.
  const localX = safeX * cos + safeY * sin;
  const localY = -safeX * sin + safeY * cos;

  const clampedLocalX = Math.min(maxLocal.x, Math.max(-maxLocal.x, localX));
  const clampedLocalY = Math.min(maxLocal.y, Math.max(-maxLocal.y, localY));

  // Transform clamped offset back into screen coordinates.
  return {
    x: clampedLocalX * cos - clampedLocalY * sin,
    y: clampedLocalX * sin + clampedLocalY * cos,
  };
}

/**
 * Clamps normalized pan coordinates (fractions of `targetDiameter`) so the
 * crop circle always remains completely filled at the given zoom and rotation.
 */
export function clampPanNormalized(
  panX: number,
  panY: number,
  srcWidth: number,
  srcHeight: number,
  targetDiameter: number,
  zoom: number,
  rotationDeg = 0,
): Point {
  if (!Number.isFinite(targetDiameter) || targetDiameter <= 0) {
    return { x: 0, y: 0 };
  }
  const safePanX = Number.isFinite(panX) ? panX : 0;
  const safePanY = Number.isFinite(panY) ? panY : 0;
  const clampedPx = clampPanOffsetPx(
    safePanX * targetDiameter,
    safePanY * targetDiameter,
    srcWidth,
    srcHeight,
    targetDiameter,
    zoom,
    rotationDeg,
  );
  return {
    x: clampedPx.x / targetDiameter,
    y: clampedPx.y / targetDiameter,
  };
}

/**
 * Computes inner/outer radii and scaled stroke dimensions for a given output size.
 * Border width and ring gap are specified in reference px at 512×512 and scaled
 * proportionally so the visual framing stays identical across all export sizes.
 */
export function computeBorderRadii(
  outputSize: number,
  borderWidthAt512: number,
  ringGapAt512: number,
  style: BorderStyle,
): BorderRadii {
  const safeSize = Number.isFinite(outputSize) && outputSize > 0 ? outputSize : REFERENCE_SIZE;
  const scaleFactor = safeSize / REFERENCE_SIZE;
  const outerRadius = safeSize / 2;

  const rawBorderWidth = clampBorderWidth(borderWidthAt512) * scaleFactor;
  const maxBorderWidth = outerRadius * 0.45;
  const borderWidth = Math.min(rawBorderWidth, maxBorderWidth);

  const rawGap = style === 'ring' ? clampRingGap(ringGapAt512) * scaleFactor : 0;
  const maxGap = Math.max(0, outerRadius - borderWidth - 1);
  const ringGap = Math.min(rawGap, maxGap);

  const borderStrokeRadius = outerRadius - borderWidth / 2;
  const borderInnerRadius = outerRadius - borderWidth;
  const imageClipRadius = Math.max(1, borderInnerRadius - ringGap);

  return {
    outputSize: safeSize,
    scaleFactor,
    outerRadius,
    borderWidth,
    borderStrokeRadius,
    borderInnerRadius,
    ringGap,
    imageClipRadius,
    imageDiameter: imageClipRadius * 2,
  };
}

/**
 * Computes start and end coordinates for a CSS-style linear gradient across
 * the circular avatar bounding box (`0°` = bottom→top, `90°` = left→right).
 */
export function computeGradientLine(size: number, angleDeg: number): GradientLine {
  const safeSize = Number.isFinite(size) && size > 0 ? size : REFERENCE_SIZE;
  const half = safeSize / 2;
  const rad = (clampAngle(angleDeg) * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  return {
    x0: half - dx * half,
    y0: half - dy * half,
    x1: half + dx * half,
    y1: half + dy * half,
  };
}

/**
 * Computes the complete canvas drawing transform for placing the cropped image
 * centered inside the circular clip area with clamped panning.
 */
export function computeDrawTransform(input: DrawTransformInput): DrawTransform {
  const { srcWidth, srcHeight, canvasSize, clipDiameter, transform } = input;
  const safeCanvas = Number.isFinite(canvasSize) && canvasSize > 0 ? canvasSize : REFERENCE_SIZE;
  const safeDiameter = Number.isFinite(clipDiameter) && clipDiameter > 0 ? clipDiameter : safeCanvas;
  const zoom = clampZoom(transform.zoom);
  const rotationDeg = clampRotation(transform.rotationDeg);
  const clampedPan = clampPanNormalized(
    transform.panX,
    transform.panY,
    srcWidth,
    srcHeight,
    safeDiameter,
    zoom,
    rotationDeg,
  );
  const scale = computeCoverScale(srcWidth, srcHeight, safeDiameter) * zoom;
  const drawWidth = Math.max(0, srcWidth) * scale;
  const drawHeight = Math.max(0, srcHeight) * scale;
  const center = safeCanvas / 2;

  return {
    centerX: center,
    centerY: center,
    offsetX: clampedPan.x * safeDiameter,
    offsetY: clampedPan.y * safeDiameter,
    panX: clampedPan.x,
    panY: clampedPan.y,
    scale,
    drawWidth,
    drawHeight,
    rotationRad: (rotationDeg * Math.PI) / 180,
    scaleX: transform.flipX ? -1 : 1,
    scaleY: transform.flipY ? -1 : 1,
  };
}

export function formatResolution(size: number): string {
  const safe = Number.isFinite(size) && size > 0 ? Math.round(size) : 0;
  return `${safe} × ${safe} px`;
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  // From 1023.95 KB up, one decimal would round to "1024.0 KB".
  if (kb < 1023.95) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

/**
 * Each call starts a new load and returns a check that stays true until the
 * next one starts, so a slow decode cannot replace a newer choice.
 */
export function createLatestGuard(): () => () => boolean {
  let latest = 0;
  return () => {
    const mine = ++latest;
    return () => mine === latest;
  };
}

export function buildExportFilename(
  sourceName: string,
  size: OutputSize,
  format: ExportFormat,
): string {
  const withoutExt = sourceName.trim().replace(/\.[^.]+$/, '');
  const slug = withoutExt
    .replace(UNSAFE_FILENAME_RE, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  const base = slug || 'avatar';
  return `${base}-pfp-${size}.${format}`;
}
