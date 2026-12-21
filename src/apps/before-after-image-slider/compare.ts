export type CompareMode = 'vertical' | 'horizontal' | 'diagonal' | 'side-by-side' | 'diff';
export type FitMode = 'contain' | 'cover' | 'stretch';
export type HandleStyle = 'arrows' | 'bar' | 'circle' | 'none';
export type LabelPosition = 'top' | 'bottom' | 'center' | 'hidden';
export type ExportFormat = 'png' | 'webp' | 'jpeg';
export type DiffPalette = 'heat' | 'mono' | 'cyan-magenta';
export type FileValidationCode = 'empty' | 'tooLarge' | 'unsupportedType';

export type CompareSettings = {
  mode: CompareMode;
  positionPct: number;
  angleDeg: number;
  fitMode: FitMode;
  dividerWidth: number;
  dividerColor: string;
  handleStyle: HandleStyle;
  beforeLabel: string;
  afterLabel: string;
  labelPosition: LabelPosition;
  labelFontPx: number;
  labelOpacityPct: number;
  labelBgColor: string;
  vignettePct: number;
  frameWidth: number;
  sheetGap: number;
  sheetTitle: string;
  diffPalette: DiffPalette;
  diffThreshold: number;
  diffGain: number;
  exportFormat: ExportFormat;
  exportQualityPct: number;
};

export type ImageDimensions = {
  width: number;
  height: number;
};

export type FitRect = {
  srcX: number;
  srcY: number;
  srcW: number;
  srcH: number;
  dstX: number;
  dstY: number;
  dstW: number;
  dstH: number;
};

export type AspectRatioInfo = {
  ratioA: number;
  ratioB: number;
  relativeDiff: number;
  mismatch: boolean;
  commonWidth: number;
  commonHeight: number;
};

export type ClipPolygonPoint = {
  x: number;
  y: number;
};

export type DiagonalLine = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx: number;
  cy: number;
  nx: number;
  ny: number;
};

export type PixelDiffStats = {
  pixelCount: number;
  changedPixels: number;
  changedFraction: number;
  meanLuminanceDelta: number;
  meanLuminanceDeltaPct: number;
  meanSignedLuminanceShift: number;
  maxLuminanceDelta: number;
  rmse: number;
  psnrDb: number | null;
};

export type ComparisonSheetLayout = {
  totalWidth: number;
  totalHeight: number;
  frameWidth: number;
  headerHeight: number;
  gap: number;
  leftX: number;
  leftY: number;
  rightX: number;
  rightY: number;
  panelW: number;
  panelH: number;
};

export type EmbedHtmlOptions = {
  title: string;
  beforeLabel: string;
  afterLabel: string;
  beforeDataUrl: string;
  afterDataUrl: string;
  initialPositionPct: number;
  dividerColor: string;
  dividerWidth: number;
  aspectRatio: number;
  labelBgColor: string;
  labelOpacityPct: number;
  labelFontPx: number;
  labelPosition: LabelPosition;
};

export const DEMO_WIDTH = 1280;
export const DEMO_HEIGHT = 800;
export const DEMO_BEFORE_NAME = 'courtyard-raw.png';
export const DEMO_AFTER_NAME = 'courtyard-graded.png';

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_STAGE_DIM = 2048;
export const MAX_EMBED_DIM = 1280;
export const DIFF_SAMPLE_MAX_DIM = 240;
export const ASPECT_WARN_THRESHOLD = 0.03;
export const DEFAULT_SHEET_HEADER_HEIGHT = 64;

export const MIN_POSITION = 0;
export const MAX_POSITION = 100;
export const MIN_ANGLE_DEG = -45;
export const MAX_ANGLE_DEG = 45;
export const MIN_DIVIDER_WIDTH = 0;
export const MAX_DIVIDER_WIDTH = 10;
export const MIN_LABEL_FONT_PX = 10;
export const MAX_LABEL_FONT_PX = 36;
export const MIN_LABEL_OPACITY = 0;
export const MAX_LABEL_OPACITY = 100;
export const MAX_LABEL_LENGTH = 32;
export const MIN_VIGNETTE = 0;
export const MAX_VIGNETTE = 60;
export const MIN_FRAME_WIDTH = 0;
export const MAX_FRAME_WIDTH = 24;
export const MIN_SHEET_GAP = 0;
export const MAX_SHEET_GAP = 64;
export const MAX_SHEET_TITLE_LENGTH = 80;
export const MIN_DIFF_THRESHOLD = 0;
export const MAX_DIFF_THRESHOLD = 80;
export const DEFAULT_DIFF_THRESHOLD = 8;
export const MIN_DIFF_GAIN = 1;
export const MAX_DIFF_GAIN = 8;
export const MIN_QUALITY = 50;
export const MAX_QUALITY = 100;

export const DEFAULT_DIVIDER_COLOR = '#FFFFFF';
export const DEFAULT_LABEL_BG_COLOR = '#0F172A';
export const DEFAULT_SHEET_BG_COLOR = '#0B1220';

export const COMPARE_MODES: readonly CompareMode[] = [
  'vertical',
  'horizontal',
  'diagonal',
  'side-by-side',
  'diff',
];

export const FIT_MODES: readonly FitMode[] = ['contain', 'cover', 'stretch'];
export const HANDLE_STYLES: readonly HandleStyle[] = ['arrows', 'bar', 'circle', 'none'];
export const LABEL_POSITIONS: readonly LabelPosition[] = ['top', 'bottom', 'center', 'hidden'];
export const EXPORT_FORMATS: readonly ExportFormat[] = ['png', 'webp', 'jpeg'];
export const DIFF_PALETTES: readonly DiffPalette[] = ['heat', 'cyan-magenta', 'mono'];

export const ACCEPTED_IMAGE_MIMES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
];

export const ACCEPTED_IMAGE_EXTENSIONS: readonly string[] = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.svg',
];

export const DEFAULT_SETTINGS: CompareSettings = {
  mode: 'vertical',
  positionPct: 50,
  angleDeg: 18,
  fitMode: 'cover',
  dividerWidth: 3,
  dividerColor: DEFAULT_DIVIDER_COLOR,
  handleStyle: 'arrows',
  beforeLabel: '',
  afterLabel: '',
  labelPosition: 'top',
  labelFontPx: 14,
  labelOpacityPct: 78,
  labelBgColor: DEFAULT_LABEL_BG_COLOR,
  vignettePct: 12,
  frameWidth: 0,
  sheetGap: 24,
  sheetTitle: '',
  diffPalette: 'heat',
  diffThreshold: DEFAULT_DIFF_THRESHOLD,
  diffGain: 3,
  exportFormat: 'png',
  exportQualityPct: 92,
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function isValidHexColor(value: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

export function normalizeHexColor(value: string, fallback = DEFAULT_DIVIDER_COLOR): string {
  const trimmed = value.trim();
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
  const normalized = normalizeHexColor(hex, '#000000');
  const r = Number.parseInt(normalized.slice(1, 3), 16);
  const g = Number.parseInt(normalized.slice(3, 5), 16);
  const b = Number.parseInt(normalized.slice(5, 7), 16);
  const a = clamp(alpha, 0, 1);
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
}

export function validateImageFileMeta(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true } | { ok: false; code: FileValidationCode } {
  if (file.size <= 0) {
    return { ok: false, code: 'empty' };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, code: 'tooLarge' };
  }
  const mime = file.type.toLowerCase().trim();
  const lowerName = file.name.toLowerCase().trim();
  const mimeOk = ACCEPTED_IMAGE_MIMES.includes(mime);
  const extOk = ACCEPTED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!mimeOk && !extOk) {
    return { ok: false, code: 'unsupportedType' };
  }
  return { ok: true };
}

export function computeFitRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  mode: FitMode,
): FitRect {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const safeDstW = Math.max(1, dstW);
  const safeDstH = Math.max(1, dstH);

  if (mode === 'stretch') {
    return {
      srcX: 0,
      srcY: 0,
      srcW: safeSrcW,
      srcH: safeSrcH,
      dstX: 0,
      dstY: 0,
      dstW: safeDstW,
      dstH: safeDstH,
    };
  }

  const srcAspect = safeSrcW / safeSrcH;
  const dstAspect = safeDstW / safeDstH;

  if (mode === 'contain') {
    if (srcAspect > dstAspect) {
      const w = safeDstW;
      const h = w / srcAspect;
      return {
        srcX: 0,
        srcY: 0,
        srcW: safeSrcW,
        srcH: safeSrcH,
        dstX: 0,
        dstY: (safeDstH - h) / 2,
        dstW: w,
        dstH: h,
      };
    }
    const h = safeDstH;
    const w = h * srcAspect;
    return {
      srcX: 0,
      srcY: 0,
      srcW: safeSrcW,
      srcH: safeSrcH,
      dstX: (safeDstW - w) / 2,
      dstY: 0,
      dstW: w,
      dstH: h,
    };
  }

  // cover: crop source centered to fill destination completely
  if (srcAspect > dstAspect) {
    const cropW = safeSrcH * dstAspect;
    return {
      srcX: (safeSrcW - cropW) / 2,
      srcY: 0,
      srcW: cropW,
      srcH: safeSrcH,
      dstX: 0,
      dstY: 0,
      dstW: safeDstW,
      dstH: safeDstH,
    };
  }
  const cropH = safeSrcW / dstAspect;
  return {
    srcX: 0,
    srcY: (safeSrcH - cropH) / 2,
    srcW: safeSrcW,
    srcH: cropH,
    dstX: 0,
    dstY: 0,
    dstW: safeDstW,
    dstH: safeDstH,
  };
}

export function computeStageDimensions(
  a: ImageDimensions,
  b: ImageDimensions,
  maxDim = MAX_STAGE_DIM,
): ImageDimensions {
  const safeMax = Math.max(64, maxDim);
  const baseW = Math.max(1, a.width);
  const baseH = Math.max(1, a.height);
  const maxInputW = Math.max(baseW, Math.max(1, b.width));
  const targetScale = Math.min(safeMax / Math.max(baseW, baseH), maxInputW / baseW);
  const width = Math.max(1, Math.round(baseW * Math.min(targetScale, safeMax / baseW)));
  const height = Math.max(1, Math.round(baseH * (width / baseW)));
  return { width, height };
}

export function computeAspectRatioInfo(a: ImageDimensions, b: ImageDimensions): AspectRatioInfo {
  const ratioA = Math.max(1, a.width) / Math.max(1, a.height);
  const ratioB = Math.max(1, b.width) / Math.max(1, b.height);
  const relativeDiff = Math.abs(ratioA - ratioB) / Math.max(ratioA, ratioB);
  const stage = computeStageDimensions(a, b);
  return {
    ratioA,
    ratioB,
    relativeDiff,
    mismatch: relativeDiff > ASPECT_WARN_THRESHOLD,
    commonWidth: stage.width,
    commonHeight: stage.height,
  };
}

/**
 * Computes a tilted divider line spanning across [0, width] x [0, height].
 * angleDeg = 0 is vertical (top-to-bottom).
 * Positive angleDeg tilts clockwise: top edge shifts right, bottom edge shifts left.
 */
export function computeDiagonalLineEndpoints(
  width: number,
  height: number,
  positionPct: number,
  angleDeg: number,
): DiagonalLine {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const pos = clamp(positionPct, MIN_POSITION, MAX_POSITION) / 100;
  const rad = (clamp(angleDeg, MIN_ANGLE_DEG, MAX_ANGLE_DEG) * Math.PI) / 180;

  // Normal pointing toward the "After" side (right when angle = 0)
  const nx = Math.cos(rad);
  const ny = Math.sin(rad);

  // Tangent along the divider line (up -> down direction shifted by angle)
  const tx = -ny;
  const ty = nx;

  // Center anchor sweeps along horizontal centerline (or corner projection for full sweep)
  const cx = pos * w;
  const cy = h * 0.5;

  // Extend far beyond rectangle bounds for reliable line endpoints
  const diag = Math.hypot(w, h);
  const x1 = cx - tx * diag;
  const y1 = cy - ty * diag;
  const x2 = cx + tx * diag;
  const y2 = cy + ty * diag;

  return { x1, y1, x2, y2, cx, cy, nx, ny };
}

/**
 * Sutherland-Hodgman half-plane clip returning the "Before" side polygon
 * inside [0, width] x [0, height]. Guarantees exact coverage at 0%, 100%, and +/-45 deg.
 */
export function computeDiagonalBeforePolygon(
  width: number,
  height: number,
  positionPct: number,
  angleDeg: number,
): ClipPolygonPoint[] {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const pos = clamp(positionPct, MIN_POSITION, MAX_POSITION) / 100;
  if (pos <= 0) return [];
  if (pos >= 1) {
    return [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h },
      { x: 0, y: h },
    ];
  }

  const rad = (clamp(angleDeg, MIN_ANGLE_DEG, MAX_ANGLE_DEG) * Math.PI) / 180;
  const nx = Math.cos(rad);
  const ny = Math.sin(rad);

  // Project all 4 corners onto the normal to sweep smoothly from 0% (no Before) to 100% (all Before)
  const corners: ClipPolygonPoint[] = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  let minProj = Infinity;
  let maxProj = -Infinity;
  for (const c of corners) {
    const p = c.x * nx + c.y * ny;
    if (p < minProj) minProj = p;
    if (p > maxProj) maxProj = p;
  }
  const threshold = minProj + pos * (maxProj - minProj);

  // Keep points where dot(p, n) <= threshold
  const out: ClipPolygonPoint[] = [];
  for (let i = 0; i < corners.length; i++) {
    const curr = corners[i];
    const next = corners[(i + 1) % corners.length];
    const dCurr = curr.x * nx + curr.y * ny - threshold;
    const dNext = next.x * nx + next.y * ny - threshold;
    const inCurr = dCurr <= 1e-9;
    const inNext = dNext <= 1e-9;

    if (inCurr) out.push(curr);
    if (inCurr !== inNext) {
      const denom = dCurr - dNext;
      const t = Math.abs(denom) > 1e-12 ? dCurr / denom : 0;
      out.push({
        x: curr.x + t * (next.x - curr.x),
        y: curr.y + t * (next.y - curr.y),
      });
    }
  }
  return out;
}

/**
 * Returns the exact clipped diagonal segment endpoints across [0, width] x [0, height]
 * synchronized with computeDiagonalBeforePolygon.
 */
export function computeDiagonalClipSegment(
  width: number,
  height: number,
  positionPct: number,
  angleDeg: number,
): { x1: number; y1: number; x2: number; y2: number; cx: number; cy: number } | null {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const pos = clamp(positionPct, MIN_POSITION, MAX_POSITION) / 100;
  if (pos <= 0 || pos >= 1) return null;

  const rad = (clamp(angleDeg, MIN_ANGLE_DEG, MAX_ANGLE_DEG) * Math.PI) / 180;
  const nx = Math.cos(rad);
  const ny = Math.sin(rad);

  const corners: ClipPolygonPoint[] = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  let minProj = Infinity;
  let maxProj = -Infinity;
  for (const c of corners) {
    const p = c.x * nx + c.y * ny;
    if (p < minProj) minProj = p;
    if (p > maxProj) maxProj = p;
  }
  const threshold = minProj + pos * (maxProj - minProj);

  const hits: ClipPolygonPoint[] = [];
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % corners.length];
    const da = a.x * nx + a.y * ny - threshold;
    const db = b.x * nx + b.y * ny - threshold;
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db);
      hits.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
    } else if (Math.abs(da) <= 1e-6) {
      hits.push(a);
    }
  }

  // Deduplicate near-identical corner hits
  const unique: ClipPolygonPoint[] = [];
  for (const pt of hits) {
    if (!unique.some((u) => Math.hypot(u.x - pt.x, u.y - pt.y) < 0.5)) {
      unique.push(pt);
    }
  }
  if (unique.length < 2) return null;

  const [p1, p2] = unique;
  return {
    x1: p1.x,
    y1: p1.y,
    x2: p2.x,
    y2: p2.y,
    cx: (p1.x + p2.x) / 2,
    cy: (p1.y + p2.y) / 2,
  };
}

export function computeHandlePoint(
  width: number,
  height: number,
  mode: CompareMode,
  positionPct: number,
  angleDeg: number,
): ClipPolygonPoint {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const pos = clamp(positionPct, MIN_POSITION, MAX_POSITION) / 100;

  if (mode === 'horizontal') {
    return { x: w * 0.5, y: pos * h };
  }
  if (mode === 'diagonal') {
    const seg = computeDiagonalClipSegment(w, h, positionPct, angleDeg);
    if (seg) return { x: seg.cx, y: seg.cy };
    return pos <= 0 ? { x: 0, y: 0 } : { x: w, y: h };
  }
  return { x: pos * w, y: h * 0.5 };
}

export function computePositionFromPointer(
  x: number,
  y: number,
  width: number,
  height: number,
  mode: CompareMode,
  angleDeg: number,
): number {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const px = clamp(x, 0, w);
  const py = clamp(y, 0, h);

  let frac = 0.5;
  if (mode === 'horizontal') {
    frac = py / h;
  } else if (mode === 'diagonal') {
    const rad = (clamp(angleDeg, MIN_ANGLE_DEG, MAX_ANGLE_DEG) * Math.PI) / 180;
    const nx = Math.cos(rad);
    const ny = Math.sin(rad);
    const corners: ClipPolygonPoint[] = [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h },
      { x: 0, y: h },
    ];
    let minProj = Infinity;
    let maxProj = -Infinity;
    for (const c of corners) {
      const p = c.x * nx + c.y * ny;
      if (p < minProj) minProj = p;
      if (p > maxProj) maxProj = p;
    }
    const proj = px * nx + py * ny;
    frac = maxProj > minProj ? (proj - minProj) / (maxProj - minProj) : 0.5;
  } else {
    frac = px / w;
  }

  return Math.round(clamp(frac * 100, MIN_POSITION, MAX_POSITION) * 10) / 10;
}

export function stepPositionFromKey(
  currentPct: number,
  key: string,
  shiftKey: boolean,
  isRtl = false,
): number | null {
  const step = shiftKey ? 10 : 1;
  const dir = isRtl ? -1 : 1;
  if (key === 'Home') return MIN_POSITION;
  if (key === 'End') return MAX_POSITION;
  if (key === 'ArrowLeft') {
    return Math.round(clamp(currentPct - step * dir, MIN_POSITION, MAX_POSITION) * 10) / 10;
  }
  if (key === 'ArrowRight') {
    return Math.round(clamp(currentPct + step * dir, MIN_POSITION, MAX_POSITION) * 10) / 10;
  }
  if (key === 'ArrowUp') {
    return Math.round(clamp(currentPct - step, MIN_POSITION, MAX_POSITION) * 10) / 10;
  }
  if (key === 'ArrowDown') {
    return Math.round(clamp(currentPct + step, MIN_POSITION, MAX_POSITION) * 10) / 10;
  }
  return null;
}

/**
 * Computes Rec.709 luminance delta, changed-pixel percentage, RMSE, and PSNR
 * on two equal-size RGBA pixel buffers.
 */
export function computePixelDiffStats(
  beforeRgba: Uint8ClampedArray,
  afterRgba: Uint8ClampedArray,
  width: number,
  height: number,
  threshold = DEFAULT_DIFF_THRESHOLD,
): PixelDiffStats {
  const pixelCount = Math.max(0, Math.floor(width) * Math.floor(height));
  const safeLen = Math.min(pixelCount * 4, beforeRgba.length, afterRgba.length);
  const actualPixels = Math.floor(safeLen / 4);
  if (actualPixels <= 0) {
    return {
      pixelCount: 0,
      changedPixels: 0,
      changedFraction: 0,
      meanLuminanceDelta: 0,
      meanLuminanceDeltaPct: 0,
      meanSignedLuminanceShift: 0,
      maxLuminanceDelta: 0,
      rmse: 0,
      psnrDb: null,
    };
  }

  const safeThreshold = clamp(threshold, MIN_DIFF_THRESHOLD, MAX_DIFF_THRESHOLD);
  let changedPixels = 0;
  let sumAbsLuma = 0;
  let sumSignedLuma = 0;
  let maxLumaDelta = 0;
  let sumSqRgb = 0;

  for (let i = 0; i < actualPixels * 4; i += 4) {
    const br = beforeRgba[i];
    const bg = beforeRgba[i + 1];
    const bb = beforeRgba[i + 2];

    const ar = afterRgba[i];
    const ag = afterRgba[i + 1];
    const ab = afterRgba[i + 2];

    const lumB = 0.2126 * br + 0.7152 * bg + 0.0722 * bb;
    const lumA = 0.2126 * ar + 0.7152 * ag + 0.0722 * ab;
    const signed = lumA - lumB;
    const absDelta = Math.abs(signed);

    sumAbsLuma += absDelta;
    sumSignedLuma += signed;
    if (absDelta > maxLumaDelta) maxLumaDelta = absDelta;
    if (absDelta >= safeThreshold) changedPixels++;

    const dr = ar - br;
    const dg = ag - bg;
    const db = ab - bb;
    sumSqRgb += dr * dr + dg * dg + db * db;
  }

  const meanLuminanceDelta = sumAbsLuma / actualPixels;
  const meanSignedLuminanceShift = sumSignedLuma / actualPixels;
  const mse = sumSqRgb / (actualPixels * 3);
  const rmse = Math.sqrt(mse);
  const psnrDb = mse > 0 ? 20 * Math.log10(255 / rmse) : null;

  return {
    pixelCount: actualPixels,
    changedPixels,
    changedFraction: changedPixels / actualPixels,
    meanLuminanceDelta,
    meanLuminanceDeltaPct: meanLuminanceDelta / 255,
    meanSignedLuminanceShift,
    maxLuminanceDelta: maxLumaDelta,
    rmse,
    psnrDb,
  };
}

function heatRampColor(t: number): [number, number, number] {
  const x = clamp(t, 0, 1);
  if (x < 0.25) {
    const u = x / 0.25;
    return [
      Math.round(11 + u * (68 - 11)),
      Math.round(18 + u * (24 - 18)),
      Math.round(32 + u * (112 - 32)),
    ];
  }
  if (x < 0.55) {
    const u = (x - 0.25) / 0.3;
    return [
      Math.round(68 + u * (217 - 68)),
      Math.round(24 + u * (64 - 24)),
      Math.round(112 + u * (65 - 112)),
    ];
  }
  if (x < 0.82) {
    const u = (x - 0.55) / 0.27;
    return [
      Math.round(217 + u * (250 - 217)),
      Math.round(64 + u * (176 - 64)),
      Math.round(65 + u * (25 - 65)),
    ];
  }
  const u = (x - 0.82) / 0.18;
  return [
    Math.round(250 + u * (255 - 250)),
    Math.round(176 + u * (252 - 176)),
    Math.round(25 + u * (214 - 25)),
  ];
}

/**
 * Generates an RGBA difference visualization buffer highlighting pixel luminance deltas.
 */
export function buildDiffHeatmapRgba(
  beforeRgba: Uint8ClampedArray,
  afterRgba: Uint8ClampedArray,
  width: number,
  height: number,
  palette: DiffPalette,
  threshold = DEFAULT_DIFF_THRESHOLD,
  gain = 3,
): Uint8ClampedArray {
  const pixelCount = Math.max(0, Math.floor(width) * Math.floor(height));
  const out = new Uint8ClampedArray(pixelCount * 4);
  const safeLen = Math.min(pixelCount * 4, beforeRgba.length, afterRgba.length);
  const safeThreshold = clamp(threshold, MIN_DIFF_THRESHOLD, MAX_DIFF_THRESHOLD);
  const safeGain = clamp(gain, MIN_DIFF_GAIN, MAX_DIFF_GAIN);

  for (let i = 0; i < safeLen; i += 4) {
    const br = beforeRgba[i];
    const bg = beforeRgba[i + 1];
    const bb = beforeRgba[i + 2];

    const ar = afterRgba[i];
    const ag = afterRgba[i + 1];
    const ab = afterRgba[i + 2];

    const lumB = 0.2126 * br + 0.7152 * bg + 0.0722 * bb;
    const lumA = 0.2126 * ar + 0.7152 * ag + 0.0722 * ab;
    const signed = lumA - lumB;
    const absDelta = Math.abs(signed);

    if (absDelta < safeThreshold) {
      // Muted monochrome context of the Before image so unchanged regions stay legible
      const base = Math.round(lumB * 0.28);
      out[i] = base;
      out[i + 1] = base;
      out[i + 2] = Math.round(base * 1.12);
      out[i + 3] = 255;
      continue;
    }

    const intensity = clamp((absDelta * safeGain) / 255, 0, 1);

    if (palette === 'mono') {
      const v = Math.round(clamp(40 + intensity * 215, 0, 255));
      out[i] = v;
      out[i + 1] = v;
      out[i + 2] = v;
      out[i + 3] = 255;
    } else if (palette === 'cyan-magenta') {
      // Brighter in After -> Cyan; Darker in After -> Magenta
      if (signed >= 0) {
        out[i] = Math.round(18 + intensity * 20);
        out[i + 1] = Math.round(70 + intensity * 185);
        out[i + 2] = Math.round(90 + intensity * 165);
      } else {
        out[i] = Math.round(95 + intensity * 160);
        out[i + 1] = Math.round(24 + intensity * 46);
        out[i + 2] = Math.round(90 + intensity * 130);
      }
      out[i + 3] = 255;
    } else {
      const [r, g, b] = heatRampColor(intensity);
      out[i] = r;
      out[i + 1] = g;
      out[i + 2] = b;
      out[i + 3] = 255;
    }
  }

  return out;
}

export function computeSheetLayout(
  panelW: number,
  panelH: number,
  gap: number,
  hasTitle: boolean,
  frameWidth: number,
  headerHeight = DEFAULT_SHEET_HEADER_HEIGHT,
): ComparisonSheetLayout {
  const safeW = Math.max(1, Math.round(panelW));
  const safeH = Math.max(1, Math.round(panelH));
  const safeGap = Math.round(clamp(gap, MIN_SHEET_GAP, MAX_SHEET_GAP));
  const safeFrame = Math.round(clamp(frameWidth, MIN_FRAME_WIDTH, MAX_FRAME_WIDTH));
  const effectiveHeader = hasTitle ? Math.max(0, Math.round(headerHeight)) : 0;

  return {
    totalWidth: safeFrame + safeW + safeGap + safeW + safeFrame,
    totalHeight: safeFrame + effectiveHeader + safeH + safeFrame,
    frameWidth: safeFrame,
    headerHeight: effectiveHeader,
    gap: safeGap,
    leftX: safeFrame,
    leftY: safeFrame + effectiveHeader,
    rightX: safeFrame + safeW + safeGap,
    rightY: safeFrame + effectiveHeader,
    panelW: safeW,
    panelH: safeH,
  };
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function sanitizeFilenameStem(name: string): string {
  const base = name.replace(/\.[^.]+$/, '');
  const clean = base
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean || 'comparison';
}

export function buildExportFilename(
  sourceName: string,
  kind: 'split' | 'sheet' | 'diff',
  format: ExportFormat,
): string {
  const stem = sanitizeFilenameStem(sourceName);
  const ext = format === 'jpeg' ? 'jpg' : format;
  return `${stem}-${kind}.${ext}`;
}

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function isSafeImageDataUrl(url: string): boolean {
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url.trim());
}

export function buildEmbedHtml(options: EmbedHtmlOptions): string {
  const pos = Math.round(clamp(options.initialPositionPct, MIN_POSITION, MAX_POSITION));
  const dividerWidth = clamp(options.dividerWidth, MIN_DIVIDER_WIDTH, MAX_DIVIDER_WIDTH);
  const dividerColor = normalizeHexColor(options.dividerColor, DEFAULT_DIVIDER_COLOR);
  const labelBg = hexToRgba(options.labelBgColor, clamp(options.labelOpacityPct, 0, 100) / 100);
  const fontSize = Math.round(clamp(options.labelFontPx, MIN_LABEL_FONT_PX, MAX_LABEL_FONT_PX));
  const ratio = Math.max(0.2, Math.min(5, options.aspectRatio || 1.6));

  const title = escapeHtml(options.title.trim() || 'Before / After');
  const beforeLabel = escapeHtml(options.beforeLabel.trim());
  const afterLabel = escapeHtml(options.afterLabel.trim());
  const beforeSrc = isSafeImageDataUrl(options.beforeDataUrl) ? options.beforeDataUrl.trim() : '';
  const afterSrc = isSafeImageDataUrl(options.afterDataUrl) ? options.afterDataUrl.trim() : '';

  const labelPosStyle =
    options.labelPosition === 'bottom'
      ? 'bottom:14px;'
      : options.labelPosition === 'center'
        ? 'top:50%;transform:translateY(-50%);'
        : 'top:14px;';

  const showLabels = options.labelPosition !== 'hidden' && (beforeLabel || afterLabel);
  const labelsMarkup = showLabels
    ? `${beforeLabel ? `<span class="ba-lbl ba-l">${beforeLabel}</span>` : ''}${afterLabel ? `<span class="ba-lbl ba-r">${afterLabel}</span>` : ''}`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${title}</title>
<style>
*{box-sizing:border-box}
body{margin:0;padding:24px;background:#0b1220;color:#e2e8f0;font:15px/1.5 system-ui,-apple-system,sans-serif;display:grid;place-items:center;min-height:100vh}
.ba-wrap{width:min(100%,1120px)}
.ba-stage{position:relative;width:100%;aspect-ratio:${ratio.toFixed(4)};overflow:hidden;border-radius:12px;background:#111827;touch-action:none;user-select:none;box-shadow:0 20px 50px rgba(0,0,0,.45)}
.ba-stage img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;display:block}
.ba-after{clip-path:inset(0 0 0 var(--p,${pos}%))}
.ba-line{position:absolute;top:0;bottom:0;left:var(--p,${pos}%);width:${dividerWidth}px;transform:translateX(-50%);background:${dividerColor};pointer-events:none;box-shadow:0 0 0 1px rgba(0,0,0,.22)}
.ba-handle{position:absolute;top:50%;left:var(--p,${pos}%);width:42px;height:42px;border-radius:999px;transform:translate(-50%,-50%);background:${dividerColor};color:#0f172a;border:0;display:grid;place-items:center;cursor:ew-resize;font:700 16px/1 sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.38)}
.ba-handle:focus-visible{outline:3px solid #38bdf8;outline-offset:3px}
.ba-lbl{position:absolute;${labelPosStyle}padding:5px 11px;border-radius:999px;background:${labelBg};color:#fff;font:600 ${fontSize}px/1.2 system-ui,sans-serif;pointer-events:none;letter-spacing:.01em}
.ba-l{left:14px}
.ba-r{right:14px}
</style>
</head>
<body>
<div class="ba-wrap">
  <div class="ba-stage" id="ba" style="--p:${pos}%">
    <img src="${beforeSrc}" alt="${beforeLabel || 'Before'}" />
    <img class="ba-after" src="${afterSrc}" alt="${afterLabel || 'After'}" />
    ${labelsMarkup}
    <div class="ba-line" aria-hidden="true"></div>
    <button type="button" class="ba-handle" id="ba-h" role="slider" aria-label="${title}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pos}">&harr;</button>
  </div>
</div>
<script>
(()=>{
  const s=document.getElementById('ba');
  const h=document.getElementById('ba-h');
  let pct=${pos},drag=false;
  const set=(v)=>{pct=Math.max(0,Math.min(100,Math.round(v*10)/10));s.style.setProperty('--p',pct+'%');h.setAttribute('aria-valuenow',String(Math.round(pct)));};
  const fromEvent=(e)=>{const r=s.getBoundingClientRect();if(r.width>0)set(((e.clientX-r.left)/r.width)*100);};
  s.addEventListener('pointerdown',(e)=>{drag=true;s.setPointerCapture(e.pointerId);fromEvent(e);});
  s.addEventListener('pointermove',(e)=>{if(drag)fromEvent(e);});
  s.addEventListener('pointerup',(e)=>{drag=false;if(s.hasPointerCapture(e.pointerId))s.releasePointerCapture(e.pointerId);});
  h.addEventListener('keydown',(e)=>{const d=e.shiftKey?10:1;if(e.key==='ArrowLeft'){e.preventDefault();set(pct-d);}else if(e.key==='ArrowRight'){e.preventDefault();set(pct+d);}else if(e.key==='Home'){e.preventDefault();set(0);}else if(e.key==='End'){e.preventDefault();set(100);}});
})();
</script>
</body>
</html>`;
}
