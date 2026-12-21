export type AspectRatioId = '1:1' | '4:5' | '16:9' | '9:16' | '3:2' | '1200x630';

export type LayoutId =
  | 'two-side-by-side'
  | 'two-top-bottom'
  | 'two-offset'
  | 'three-hero-left'
  | 'three-hero-top'
  | 'three-columns'
  | 'four-grid-2x2'
  | 'four-bento'
  | 'four-hero-left-3'
  | 'four-strips'
  | 'five-center-hero'
  | 'five-magazine'
  | 'six-grid-3x2'
  | 'six-grid-2x3';

export type ExportLongEdge = 1200 | 2000 | 3000;

export type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp';

export type CaptionFontId = 'serif' | 'sans' | 'mono';

export type RotationDeg = 0 | 90 | 180 | 270;

export type BackgroundPresetId =
  | 'gallery-white'
  | 'warm-linen'
  | 'obsidian'
  | 'slate-mist'
  | 'sand-sunset'
  | 'nordic-dusk'
  | 'sage-studio'
  | 'rose-paper'
  | 'custom';

export type NormalizedRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type PixelRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type CollageLayout = {
  id: LayoutId;
  photoCount: 2 | 3 | 4 | 5 | 6;
  cells: NormalizedRect[];
};

export type AspectPreset = {
  id: AspectRatioId;
  widthUnits: number;
  heightUnits: number;
  ratio: number;
  isSocialOg?: boolean;
};

export type BackgroundPreset = {
  id: Exclude<BackgroundPresetId, 'custom'>;
  kind: 'solid' | 'gradient';
  startHex: string;
  endHex: string;
  angleDeg: number;
  isDark: boolean;
};

export type CellTransform = {
  zoom: number;
  panX: number;
  panY: number;
  rotationDeg: RotationDeg;
  flipH: boolean;
};

export type CollageStyleSettings = {
  aspectId: AspectRatioId;
  layoutId: LayoutId;
  paddingPx: number;
  gapPx: number;
  radiusPx: number;
  backgroundPreset: BackgroundPresetId;
  customBgHex: string;
  showCellBorder: boolean;
  showCaptionBar: boolean;
  captionTitle: string;
  captionDate: string;
  captionFont: CaptionFontId;
};

export type ScaledStyleMetrics = {
  scale: number;
  paddingPx: number;
  gapPx: number;
  radiusPx: number;
  captionBarHeightPx: number;
  borderWidthPx: number;
};

export type CellDrawPlan = {
  effWidth: number;
  effHeight: number;
  baseScale: number;
  finalScale: number;
  drawWidth: number;
  drawHeight: number;
  rawDrawWidth: number;
  rawDrawHeight: number;
  maxOffsetX: number;
  maxOffsetY: number;
  offsetX: number;
  offsetY: number;
  centerX: number;
  centerY: number;
};

export type LayoutMetricsSummary = {
  cellCount: number;
  contentWidth: number;
  contentHeight: number;
  totalCellArea: number;
  coverageRatio: number;
  minCellWidth: number;
  minCellHeight: number;
  maxCellWidth: number;
  maxCellHeight: number;
};

export const REFERENCE_LONG_EDGE = 1200;
export const MAX_PHOTOS = 6;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;
export const MIN_PAN = -100;
export const MAX_PAN = 100;
export const MIN_PADDING_PX = 0;
export const MAX_PADDING_PX = 80;
export const MIN_GAP_PX = 0;
export const MAX_GAP_PX = 60;
export const MIN_RADIUS_PX = 0;
export const MAX_RADIUS_PX = 64;
export const MIN_QUALITY_PCT = 50;
export const MAX_QUALITY_PCT = 100;
export const DEFAULT_QUALITY_PCT = 92;
export const MAX_CAPTION_LENGTH = 80;
export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
export const CAPTION_BAR_BASE_HEIGHT_PX = 76;

export const ACCEPTED_PHOTO_MIMES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];
export const ACCEPTED_PHOTO_EXTENSIONS: readonly string[] = ['.png', '.jpg', '.jpeg', '.webp'];
export const EXPORT_LONG_EDGES: readonly ExportLongEdge[] = [1200, 2000, 3000];
export const EXPORT_FORMATS: readonly ExportFormat[] = ['image/png', 'image/jpeg', 'image/webp'];
export const CAPTION_FONTS: readonly CaptionFontId[] = ['serif', 'sans', 'mono'];
export const DEFAULT_CUSTOM_BG_HEX = '#F4EFE6';

export const ASPECT_PRESETS: readonly AspectPreset[] = [
  { id: '1:1', widthUnits: 1, heightUnits: 1, ratio: 1 },
  { id: '4:5', widthUnits: 4, heightUnits: 5, ratio: 4 / 5 },
  { id: '16:9', widthUnits: 16, heightUnits: 9, ratio: 16 / 9 },
  { id: '9:16', widthUnits: 9, heightUnits: 16, ratio: 9 / 16 },
  { id: '3:2', widthUnits: 3, heightUnits: 2, ratio: 3 / 2 },
  { id: '1200x630', widthUnits: 1200, heightUnits: 630, ratio: 1200 / 630, isSocialOg: true },
];

export const BACKGROUND_PRESETS: readonly BackgroundPreset[] = [
  { id: 'gallery-white', kind: 'solid', startHex: '#FFFFFF', endHex: '#FFFFFF', angleDeg: 135, isDark: false },
  { id: 'warm-linen', kind: 'solid', startHex: '#F4EFE6', endHex: '#F4EFE6', angleDeg: 135, isDark: false },
  { id: 'obsidian', kind: 'solid', startHex: '#12151C', endHex: '#12151C', angleDeg: 135, isDark: true },
  { id: 'slate-mist', kind: 'gradient', startHex: '#EBF0F5', endHex: '#C7D3DF', angleDeg: 135, isDark: false },
  { id: 'sand-sunset', kind: 'gradient', startHex: '#F7E7D5', endHex: '#E2B89F', angleDeg: 135, isDark: false },
  { id: 'nordic-dusk', kind: 'gradient', startHex: '#202938', endHex: '#465872', angleDeg: 135, isDark: true },
  { id: 'sage-studio', kind: 'gradient', startHex: '#DCE5DD', endHex: '#A7BCAE', angleDeg: 135, isDark: false },
  { id: 'rose-paper', kind: 'gradient', startHex: '#F4E7E9', endHex: '#DEC0C7', angleDeg: 135, isDark: false },
];

export const COLLAGE_LAYOUTS: readonly CollageLayout[] = [
  // 2 photos
  {
    id: 'two-side-by-side',
    photoCount: 2,
    cells: [
      { x: 0, y: 0, w: 0.5, h: 1 },
      { x: 0.5, y: 0, w: 0.5, h: 1 },
    ],
  },
  {
    id: 'two-top-bottom',
    photoCount: 2,
    cells: [
      { x: 0, y: 0, w: 1, h: 0.5 },
      { x: 0, y: 0.5, w: 1, h: 0.5 },
    ],
  },
  {
    id: 'two-offset',
    photoCount: 2,
    cells: [
      { x: 0, y: 0, w: 0.54, h: 0.86 },
      { x: 0.54, y: 0.14, w: 0.46, h: 0.86 },
    ],
  },
  // 3 photos
  {
    id: 'three-hero-left',
    photoCount: 3,
    cells: [
      { x: 0, y: 0, w: 0.6, h: 1 },
      { x: 0.6, y: 0, w: 0.4, h: 0.5 },
      { x: 0.6, y: 0.5, w: 0.4, h: 0.5 },
    ],
  },
  {
    id: 'three-hero-top',
    photoCount: 3,
    cells: [
      { x: 0, y: 0, w: 1, h: 0.6 },
      { x: 0, y: 0.6, w: 0.5, h: 0.4 },
      { x: 0.5, y: 0.6, w: 0.5, h: 0.4 },
    ],
  },
  {
    id: 'three-columns',
    photoCount: 3,
    cells: [
      { x: 0, y: 0, w: 1 / 3, h: 1 },
      { x: 1 / 3, y: 0, w: 1 / 3, h: 1 },
      { x: 2 / 3, y: 0, w: 1 / 3, h: 1 },
    ],
  },
  // 4 photos
  {
    id: 'four-grid-2x2',
    photoCount: 4,
    cells: [
      { x: 0, y: 0, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0, w: 0.5, h: 0.5 },
      { x: 0, y: 0.5, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
    ],
  },
  {
    id: 'four-bento',
    photoCount: 4,
    cells: [
      { x: 0, y: 0, w: 0.58, h: 0.58 },
      { x: 0.58, y: 0, w: 0.42, h: 0.36 },
      { x: 0.58, y: 0.36, w: 0.42, h: 0.64 },
      { x: 0, y: 0.58, w: 0.58, h: 0.42 },
    ],
  },
  {
    id: 'four-hero-left-3',
    photoCount: 4,
    cells: [
      { x: 0, y: 0, w: 0.56, h: 1 },
      { x: 0.56, y: 0, w: 0.44, h: 1 / 3 },
      { x: 0.56, y: 1 / 3, w: 0.44, h: 1 / 3 },
      { x: 0.56, y: 2 / 3, w: 0.44, h: 1 / 3 },
    ],
  },
  {
    id: 'four-strips',
    photoCount: 4,
    cells: [
      { x: 0, y: 0, w: 0.25, h: 1 },
      { x: 0.25, y: 0, w: 0.25, h: 1 },
      { x: 0.5, y: 0, w: 0.25, h: 1 },
      { x: 0.75, y: 0, w: 0.25, h: 1 },
    ],
  },
  // 5 photos
  {
    id: 'five-center-hero',
    photoCount: 5,
    cells: [
      { x: 0, y: 0, w: 0.25, h: 0.5 },
      { x: 0, y: 0.5, w: 0.25, h: 0.5 },
      { x: 0.25, y: 0, w: 0.5, h: 1 },
      { x: 0.75, y: 0, w: 0.25, h: 0.5 },
      { x: 0.75, y: 0.5, w: 0.25, h: 0.5 },
    ],
  },
  {
    id: 'five-magazine',
    photoCount: 5,
    cells: [
      { x: 0, y: 0, w: 0.62, h: 0.54 },
      { x: 0.62, y: 0, w: 0.38, h: 0.54 },
      { x: 0, y: 0.54, w: 0.3, h: 0.46 },
      { x: 0.3, y: 0.54, w: 0.32, h: 0.46 },
      { x: 0.62, y: 0.54, w: 0.38, h: 0.46 },
    ],
  },
  // 6 photos
  {
    id: 'six-grid-3x2',
    photoCount: 6,
    cells: [
      { x: 0, y: 0, w: 1 / 3, h: 0.5 },
      { x: 1 / 3, y: 0, w: 1 / 3, h: 0.5 },
      { x: 2 / 3, y: 0, w: 1 / 3, h: 0.5 },
      { x: 0, y: 0.5, w: 1 / 3, h: 0.5 },
      { x: 1 / 3, y: 0.5, w: 1 / 3, h: 0.5 },
      { x: 2 / 3, y: 0.5, w: 1 / 3, h: 0.5 },
    ],
  },
  {
    id: 'six-grid-2x3',
    photoCount: 6,
    cells: [
      { x: 0, y: 0, w: 0.5, h: 1 / 3 },
      { x: 0.5, y: 0, w: 0.5, h: 1 / 3 },
      { x: 0, y: 1 / 3, w: 0.5, h: 1 / 3 },
      { x: 0.5, y: 1 / 3, w: 0.5, h: 1 / 3 },
      { x: 0, y: 2 / 3, w: 0.5, h: 1 / 3 },
      { x: 0.5, y: 2 / 3, w: 0.5, h: 1 / 3 },
    ],
  },
];

export const DEFAULT_CELL_TRANSFORM: CellTransform = {
  zoom: 1,
  panX: 0,
  panY: 0,
  rotationDeg: 0,
  flipH: false,
};

export const DEFAULT_STYLE_SETTINGS: Omit<CollageStyleSettings, 'captionTitle' | 'captionDate'> = {
  aspectId: '1:1',
  layoutId: 'four-bento',
  paddingPx: 24,
  gapPx: 12,
  radiusPx: 12,
  backgroundPreset: 'warm-linen',
  customBgHex: DEFAULT_CUSTOM_BG_HEX,
  showCellBorder: true,
  showCaptionBar: false,
  captionFont: 'serif',
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function clampZoom(value: number): number {
  return Math.round(clamp(value, MIN_ZOOM, MAX_ZOOM) * 100) / 100;
}

export function clampPan(value: number): number {
  return Math.round(clamp(value, MIN_PAN, MAX_PAN));
}

export function rotateNext(deg: RotationDeg): RotationDeg {
  if (deg === 0) return 90;
  if (deg === 90) return 180;
  if (deg === 180) return 270;
  return 0;
}

export function getAspectPreset(id: AspectRatioId): AspectPreset {
  return ASPECT_PRESETS.find((p) => p.id === id) ?? ASPECT_PRESETS[0];
}

export function getCollageLayout(id: LayoutId): CollageLayout {
  return COLLAGE_LAYOUTS.find((l) => l.id === id) ?? COLLAGE_LAYOUTS[0];
}

export function getBackgroundPreset(id: BackgroundPresetId): BackgroundPreset {
  if (id === 'custom') return BACKGROUND_PRESETS[1];
  return BACKGROUND_PRESETS.find((p) => p.id === id) ?? BACKGROUND_PRESETS[0];
}

export function isValidHexColor(raw: string): boolean {
  const trimmed = raw.trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed);
}

export function normalizeHexColor(raw: string, fallback = DEFAULT_CUSTOM_BG_HEX): string {
  const trimmed = raw.trim();
  if (!isValidHexColor(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

export function isDarkHexColor(hex: string): boolean {
  const normalized = normalizeHexColor(hex, '#FFFFFF');
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5;
}

export function computeExportDimensions(
  aspectId: AspectRatioId,
  longEdge: ExportLongEdge,
): { width: number; height: number } {
  const preset = getAspectPreset(aspectId);
  const safeEdge = Math.max(200, Math.round(longEdge));
  if (preset.ratio >= 1) {
    return {
      width: safeEdge,
      height: Math.max(1, Math.round(safeEdge / preset.ratio)),
    };
  }
  return {
    width: Math.max(1, Math.round(safeEdge * preset.ratio)),
    height: safeEdge,
  };
}

export function computeScaledMetrics(
  canvasWidth: number,
  canvasHeight: number,
  paddingPx: number,
  gapPx: number,
  radiusPx: number,
  showCaptionBar: boolean,
): ScaledStyleMetrics {
  const longEdge = Math.max(1, Math.max(canvasWidth, canvasHeight));
  const scale = longEdge / REFERENCE_LONG_EDGE;
  const clampedPadding = clamp(paddingPx, MIN_PADDING_PX, MAX_PADDING_PX);
  const clampedGap = clamp(gapPx, MIN_GAP_PX, MAX_GAP_PX);
  const clampedRadius = clamp(radiusPx, MIN_RADIUS_PX, MAX_RADIUS_PX);
  return {
    scale,
    paddingPx: Math.round(clampedPadding * scale),
    gapPx: Math.round(clampedGap * scale),
    radiusPx: Math.round(clampedRadius * scale),
    captionBarHeightPx: showCaptionBar ? Math.round(CAPTION_BAR_BASE_HEIGHT_PX * scale) : 0,
    borderWidthPx: Math.max(1, Math.round(1.5 * scale)),
  };
}

function spansOverlap(a0: number, a1: number, b0: number, b1: number, eps = 1e-4): boolean {
  return Math.min(a1, b1) - Math.max(a0, b0) > eps;
}

function hasNeighborOnEdge(
  cells: readonly NormalizedRect[],
  index: number,
  edge: 'left' | 'right' | 'top' | 'bottom',
  eps = 1e-4,
): boolean {
  const c = cells[index];
  for (let i = 0; i < cells.length; i++) {
    if (i === index) continue;
    const o = cells[i];
    if (edge === 'left' && Math.abs(o.x + o.w - c.x) < eps) {
      if (spansOverlap(c.y, c.y + c.h, o.y, o.y + o.h, eps)) return true;
    }
    if (edge === 'right' && Math.abs(o.x - (c.x + c.w)) < eps) {
      if (spansOverlap(c.y, c.y + c.h, o.y, o.y + o.h, eps)) return true;
    }
    if (edge === 'top' && Math.abs(o.y + o.h - c.y) < eps) {
      if (spansOverlap(c.x, c.x + c.w, o.x, o.x + o.w, eps)) return true;
    }
    if (edge === 'bottom' && Math.abs(o.y - (c.y + c.h)) < eps) {
      if (spansOverlap(c.x, c.x + c.w, o.x, o.x + o.w, eps)) return true;
    }
  }
  return false;
}

export function computeCellPixelRects(
  canvasWidth: number,
  canvasHeight: number,
  paddingPx: number,
  gapPx: number,
  captionBarHeightPx: number,
  layout: CollageLayout,
): PixelRect[] {
  const safeW = Math.max(1, canvasWidth);
  const safeH = Math.max(1, canvasHeight);
  const safePad = Math.max(0, paddingPx);
  const safeGap = Math.max(0, gapPx);
  const safeCaption = Math.max(0, captionBarHeightPx);

  const contentX = safePad;
  const contentY = safePad;
  const contentW = Math.max(1, safeW - safePad * 2);
  const contentH = Math.max(1, safeH - safePad * 2 - safeCaption);
  const halfGap = safeGap / 2;

  return layout.cells.map((cell, idx) => {
    const insetLeft = hasNeighborOnEdge(layout.cells, idx, 'left') ? halfGap : 0;
    const insetRight = hasNeighborOnEdge(layout.cells, idx, 'right') ? halfGap : 0;
    const insetTop = hasNeighborOnEdge(layout.cells, idx, 'top') ? halfGap : 0;
    const insetBottom = hasNeighborOnEdge(layout.cells, idx, 'bottom') ? halfGap : 0;

    const rawX = contentX + cell.x * contentW + insetLeft;
    const rawY = contentY + cell.y * contentH + insetTop;
    const rawW = cell.w * contentW - insetLeft - insetRight;
    const rawH = cell.h * contentH - insetTop - insetBottom;

    return {
      x: rawX,
      y: rawY,
      w: Math.max(1, rawW),
      h: Math.max(1, rawH),
    };
  });
}

export function computeCellImageDrawRect(
  cell: PixelRect,
  imgWidth: number,
  imgHeight: number,
  transform: CellTransform,
): CellDrawPlan {
  const safeImgW = Math.max(1, imgWidth);
  const safeImgH = Math.max(1, imgHeight);
  const safeCellW = Math.max(1, cell.w);
  const safeCellH = Math.max(1, cell.h);
  const rotated = transform.rotationDeg === 90 || transform.rotationDeg === 270;

  const effWidth = rotated ? safeImgH : safeImgW;
  const effHeight = rotated ? safeImgW : safeImgH;

  const zoom = clampZoom(transform.zoom);
  const panX = clampPan(transform.panX);
  const panY = clampPan(transform.panY);

  const baseScale = Math.max(safeCellW / effWidth, safeCellH / effHeight);
  const finalScale = baseScale * zoom;

  const drawWidth = effWidth * finalScale;
  const drawHeight = effHeight * finalScale;
  const rawDrawWidth = safeImgW * finalScale;
  const rawDrawHeight = safeImgH * finalScale;

  const maxOffsetX = Math.max(0, (drawWidth - safeCellW) / 2);
  const maxOffsetY = Math.max(0, (drawHeight - safeCellH) / 2);
  const offsetX = (panX / 100) * maxOffsetX;
  const offsetY = (panY / 100) * maxOffsetY;

  return {
    effWidth,
    effHeight,
    baseScale,
    finalScale,
    drawWidth,
    drawHeight,
    rawDrawWidth,
    rawDrawHeight,
    maxOffsetX,
    maxOffsetY,
    offsetX,
    offsetY,
    centerX: cell.x + safeCellW / 2 + offsetX,
    centerY: cell.y + safeCellH / 2 + offsetY,
  };
}

export function computeLayoutMetricsSummary(
  rects: readonly PixelRect[],
  canvasWidth: number,
  canvasHeight: number,
  paddingPx: number,
  captionBarHeightPx: number,
): LayoutMetricsSummary {
  const contentWidth = Math.max(1, canvasWidth - paddingPx * 2);
  const contentHeight = Math.max(1, canvasHeight - paddingPx * 2 - captionBarHeightPx);
  const contentArea = contentWidth * contentHeight;

  if (rects.length === 0) {
    return {
      cellCount: 0,
      contentWidth,
      contentHeight,
      totalCellArea: 0,
      coverageRatio: 0,
      minCellWidth: 0,
      minCellHeight: 0,
      maxCellWidth: 0,
      maxCellHeight: 0,
    };
  }

  let totalCellArea = 0;
  let minCellWidth = Infinity;
  let minCellHeight = Infinity;
  let maxCellWidth = 0;
  let maxCellHeight = 0;

  for (const r of rects) {
    totalCellArea += r.w * r.h;
    if (r.w < minCellWidth) minCellWidth = r.w;
    if (r.h < minCellHeight) minCellHeight = r.h;
    if (r.w > maxCellWidth) maxCellWidth = r.w;
    if (r.h > maxCellHeight) maxCellHeight = r.h;
  }

  return {
    cellCount: rects.length,
    contentWidth,
    contentHeight,
    totalCellArea,
    coverageRatio: Math.min(1, totalCellArea / contentArea),
    minCellWidth,
    minCellHeight,
    maxCellWidth,
    maxCellHeight,
  };
}

export function findCellAtPoint(
  rects: readonly PixelRect[],
  x: number,
  y: number,
): number {
  for (let i = rects.length - 1; i >= 0; i--) {
    const r = rects[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      return i;
    }
  }
  return -1;
}

export function swapArrayItems<T>(items: readonly T[], indexA: number, indexB: number): T[] {
  if (
    indexA === indexB ||
    indexA < 0 ||
    indexB < 0 ||
    indexA >= items.length ||
    indexB >= items.length
  ) {
    return items.slice();
  }
  const next = items.slice();
  const temp = next[indexA];
  next[indexA] = next[indexB];
  next[indexB] = temp;
  return next;
}

export function shuffleIndices(count: number, seed: number): number[] {
  const n = Math.max(0, Math.floor(count));
  const out = Array.from({ length: n }, (_, i) => i);
  if (n <= 1) return out;
  let state = (Math.abs(Math.floor(seed)) || 1) % 2147483647;
  const nextRand = (): number => {
    state = (state * 48271) % 2147483647;
    return (state - 1) / 2147483646;
  };
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  // Guarantee a visibly different permutation when n >= 2
  const unchanged = out.every((val, idx) => val === idx);
  if (unchanged) {
    const first = out[0];
    out[0] = out[1];
    out[1] = first;
  }
  return out;
}

export function buildCaptionFontCss(font: CaptionFontId, sizePx: number, bold = false): string {
  const weight = bold ? '600 ' : '400 ';
  const size = `${Math.max(10, Math.round(sizePx))}px`;
  if (font === 'serif') {
    return `${weight}${size} Georgia, "Times New Roman", serif`;
  }
  if (font === 'mono') {
    return `${weight}${size} ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  }
  return `${weight}${size} system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
}

export function getFormatExtension(format: ExportFormat): string {
  if (format === 'image/png') return 'png';
  if (format === 'image/webp') return 'webp';
  return 'jpg';
}

export function buildCollageFilename(
  layoutId: LayoutId,
  aspectId: AspectRatioId,
  longEdge: ExportLongEdge,
  format: ExportFormat,
): string {
  const cleanAspect = aspectId.replace(':', 'x');
  const ext = getFormatExtension(format);
  return `collage-${layoutId}-${cleanAspect}-${longEdge}px.${ext}`;
}

export function validateImageFileMeta(
  name: string,
  mime: string,
  sizeBytes: number,
): { ok: true } | { ok: false; error: 'empty' | 'too_large' | 'type' } {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: 'empty' };
  }
  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    return { ok: false, error: 'too_large' };
  }
  const lowerMime = mime.toLowerCase().trim();
  if (lowerMime && ACCEPTED_PHOTO_MIMES.includes(lowerMime)) {
    return { ok: true };
  }
  const lowerName = name.toLowerCase().trim();
  if (ACCEPTED_PHOTO_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return { ok: true };
  }
  return { ok: false, error: 'type' };
}

export function formatPanDeltaFromDrag(
  deltaPxX: number,
  deltaPxY: number,
  maxOffsetX: number,
  maxOffsetY: number,
  startPanX: number,
  startPanY: number,
): { panX: number; panY: number } {
  const nextPanX = maxOffsetX > 0.5 ? clampPan(startPanX + (deltaPxX / maxOffsetX) * 100) : startPanX;
  const nextPanY = maxOffsetY > 0.5 ? clampPan(startPanY + (deltaPxY / maxOffsetY) * 100) : startPanY;
  return { panX: nextPanX, panY: nextPanY };
}

export function createInitialTransforms(count = MAX_PHOTOS): CellTransform[] {
  return Array.from({ length: count }, () => ({ ...DEFAULT_CELL_TRANSFORM }));
}

export function getLayoutsByCount(photoCount: 2 | 3 | 4 | 5 | 6): CollageLayout[] {
  return COLLAGE_LAYOUTS.filter((layout) => layout.photoCount === photoCount);
}
