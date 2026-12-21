export type PaperSizeId = 'a4' | 'a5' | 'letter' | 'legal' | 'tabloid';
export type Orientation = 'portrait' | 'landscape';
export type SpacingUnit = 'mm' | 'in';
export type TemplateId =
  | 'graph'
  | 'dot-grid'
  | 'isometric'
  | 'hexagonal'
  | 'lined'
  | 'desktop-wireframe'
  | 'mobile-wireframe'
  | 'blueprint';
export type HexOrientation = 'flat' | 'pointy';
export type MobileLayout = '2x3' | '3x2';
export type MajorInterval = 0 | 4 | 5 | 8 | 10;
export type ThemePresetId = 'gray' | 'green' | 'blueprint' | 'cream' | 'black';

export const PT_PER_MM = 72 / 25.4;
export const PT_PER_IN = 72;
export const MM_PER_IN = 25.4;

export const MIN_SPACING_MM = 2.0;
export const MAX_SPACING_MM = 25.4;
export const MIN_LINE_WEIGHT_PT = 0.25;
export const MAX_LINE_WEIGHT_PT = 1.5;
export const MIN_DOT_RADIUS_PT = 0.35;
export const MAX_DOT_RADIUS_PT = 2.0;
export const MIN_MARGIN_MM = 5;
export const MAX_MARGIN_MM = 30;
export const MIN_PAGES = 1;
export const MAX_PAGES = 20;
export const MAX_HEADER_LENGTH = 80;
export const LINED_MARGIN_OFFSET_MM = 22;

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface PaperSpec {
  id: PaperSizeId;
  widthPt: number;
  heightPt: number;
  widthMm: number;
  heightMm: number;
}

export const PAPER_SIZES: Readonly<Record<PaperSizeId, PaperSpec>> = {
  a4: {
    id: 'a4',
    widthPt: 595.28,
    heightPt: 841.89,
    widthMm: 210,
    heightMm: 297,
  },
  a5: {
    id: 'a5',
    widthPt: 419.53,
    heightPt: 595.28,
    widthMm: 148,
    heightMm: 210,
  },
  letter: {
    id: 'letter',
    widthPt: 612,
    heightPt: 792,
    widthMm: 215.9,
    heightMm: 279.4,
  },
  legal: {
    id: 'legal',
    widthPt: 612,
    heightPt: 1008,
    widthMm: 215.9,
    heightMm: 355.6,
  },
  tabloid: {
    id: 'tabloid',
    widthPt: 792,
    heightPt: 1224,
    widthMm: 279.4,
    heightMm: 431.8,
  },
};

export interface ThemePreset {
  id: ThemePresetId;
  paperHex: string;
  paperRgb: RgbColor;
  minorHex: string;
  minorRgb: RgbColor;
  majorHex: string;
  majorRgb: RgbColor;
  accentHex: string;
  accentRgb: RgbColor;
  textHex: string;
  textRgb: RgbColor;
  isDark: boolean;
}

export const THEME_PRESETS: Readonly<Record<ThemePresetId, ThemePreset>> = {
  gray: {
    id: 'gray',
    paperHex: '#ffffff',
    paperRgb: { r: 1, g: 1, b: 1 },
    minorHex: '#b4bcc6',
    minorRgb: { r: 0.706, g: 0.737, b: 0.776 },
    majorHex: '#64748b',
    majorRgb: { r: 0.392, g: 0.455, b: 0.545 },
    accentHex: '#cf6666',
    accentRgb: { r: 0.812, g: 0.4, b: 0.4 },
    textHex: '#1e293b',
    textRgb: { r: 0.118, g: 0.161, b: 0.231 },
    isDark: false,
  },
  green: {
    id: 'green',
    paperHex: '#f1f8f1',
    paperRgb: { r: 0.945, g: 0.973, b: 0.945 },
    minorHex: '#92be9b',
    minorRgb: { r: 0.573, g: 0.745, b: 0.608 },
    majorHex: '#3f7c4f',
    majorRgb: { r: 0.247, g: 0.486, b: 0.31 },
    accentHex: '#2f6840',
    accentRgb: { r: 0.184, g: 0.408, b: 0.251 },
    textHex: '#1c3b25',
    textRgb: { r: 0.11, g: 0.231, b: 0.145 },
    isDark: false,
  },
  blueprint: {
    id: 'blueprint',
    paperHex: '#103b66',
    paperRgb: { r: 0.063, g: 0.231, b: 0.4 },
    minorHex: '#5f94c4',
    minorRgb: { r: 0.373, g: 0.58, b: 0.769 },
    majorHex: '#e6f2ff',
    majorRgb: { r: 0.902, g: 0.949, b: 1 },
    accentHex: '#ffffff',
    accentRgb: { r: 1, g: 1, b: 1 },
    textHex: '#f0f7ff',
    textRgb: { r: 0.941, g: 0.969, b: 1 },
    isDark: true,
  },
  cream: {
    id: 'cream',
    paperHex: '#fbf5e8',
    paperRgb: { r: 0.984, g: 0.961, b: 0.91 },
    minorHex: '#cfc1a9',
    minorRgb: { r: 0.812, g: 0.757, b: 0.663 },
    majorHex: '#847154',
    majorRgb: { r: 0.518, g: 0.443, b: 0.329 },
    accentHex: '#c06c58',
    accentRgb: { r: 0.753, g: 0.424, b: 0.345 },
    textHex: '#33291d',
    textRgb: { r: 0.2, g: 0.161, b: 0.114 },
    isDark: false,
  },
  black: {
    id: 'black',
    paperHex: '#ffffff',
    paperRgb: { r: 1, g: 1, b: 1 },
    minorHex: '#525252',
    minorRgb: { r: 0.322, g: 0.322, b: 0.322 },
    majorHex: '#000000',
    majorRgb: { r: 0, g: 0, b: 0 },
    accentHex: '#b91c1c',
    accentRgb: { r: 0.725, g: 0.11, b: 0.11 },
    textHex: '#000000',
    textRgb: { r: 0, g: 0, b: 0 },
    isDark: false,
  },
};

export const TEMPLATE_IDS: readonly TemplateId[] = [
  'graph',
  'dot-grid',
  'isometric',
  'hexagonal',
  'lined',
  'desktop-wireframe',
  'mobile-wireframe',
  'blueprint',
];

export const PAPER_IDS: readonly PaperSizeId[] = ['a4', 'a5', 'letter', 'legal', 'tabloid'];
export const MAJOR_INTERVAL_OPTIONS: readonly MajorInterval[] = [0, 4, 5, 8, 10];
export const THEME_IDS: readonly ThemePresetId[] = ['gray', 'green', 'blueprint', 'cream', 'black'];

export interface PaperConfig {
  template: TemplateId;
  paper: PaperSizeId;
  orientation: Orientation;
  spacingUnit: SpacingUnit;
  spacingMm: number;
  lineWeightPt: number;
  dotRadiusPt: number;
  marginMm: number;
  majorEvery: MajorInterval;
  hexOrientation: HexOrientation;
  showMarginLine: boolean;
  mobileLayout: MobileLayout;
  theme: ThemePresetId;
  showHeader: boolean;
  headerTitle: string;
  pageCount: number;
  showPageNumbers: boolean;
}

export const DEFAULT_PAPER_CONFIG: PaperConfig = {
  template: 'graph',
  paper: 'a4',
  orientation: 'portrait',
  spacingUnit: 'mm',
  spacingMm: 5,
  lineWeightPt: 0.45,
  dotRadiusPt: 0.85,
  marginMm: 12,
  majorEvery: 5,
  hexOrientation: 'flat',
  showMarginLine: true,
  mobileLayout: '2x3',
  theme: 'gray',
  showHeader: false,
  headerTitle: '',
  pageCount: 1,
  showPageNumbers: false,
};

export type SegmentRole = 'minor' | 'major' | 'accent' | 'border';

export interface LineSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  role: SegmentRole;
}

export interface DotPoint {
  x: number;
  y: number;
  r: number;
}

export interface RoundedRectShape {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  role: SegmentRole;
  fillSubtle?: boolean;
}

export interface HeaderLayout {
  leftX: number;
  rightX: number;
  baselineY: number;
  dividerY: number;
  dateLineStartX: number;
  dateLineEndX: number;
}

export interface BlueprintTitleBlock {
  x: number;
  y: number;
  width: number;
  height: number;
  splitX: number;
  rowY: number;
}

export interface PageBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export interface PageGeometry {
  pageNumber: number;
  pageWidth: number;
  pageHeight: number;
  marginPt: number;
  spacingPt: number;
  bounds: PageBounds;
  gridBounds: PageBounds;
  header: HeaderLayout | null;
  footerY: number | null;
  lines: LineSegment[];
  dots: DotPoint[];
  rects: RoundedRectShape[];
  titleBlock: BlueprintTitleBlock | null;
  elementCount: number;
  gridCols: number;
  gridRows: number;
}

export interface ValidatedPaperConfig {
  spacingMm: number;
  lineWeightPt: number;
  dotRadiusPt: number;
  marginMm: number;
  pageCount: number;
  majorEvery: MajorInterval;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function mmToPt(mm: number): number {
  return mm * PT_PER_MM;
}

export function ptToMm(pt: number): number {
  return pt / PT_PER_MM;
}

export function mmToIn(mm: number): number {
  return mm / MM_PER_IN;
}

export function inToMm(inches: number): number {
  return inches * MM_PER_IN;
}

export function getPaperDimensions(
  paper: PaperSizeId,
  orientation: Orientation,
): { widthPt: number; heightPt: number; widthMm: number; heightMm: number } {
  const spec = PAPER_SIZES[paper];
  if (orientation === 'landscape') {
    return {
      widthPt: spec.heightPt,
      heightPt: spec.widthPt,
      widthMm: spec.heightMm,
      heightMm: spec.widthMm,
    };
  }
  return {
    widthPt: spec.widthPt,
    heightPt: spec.heightPt,
    widthMm: spec.widthMm,
    heightMm: spec.heightMm,
  };
}

export function validatePaperConfig(config: PaperConfig): ValidatedPaperConfig {
  const majorValid = MAJOR_INTERVAL_OPTIONS.includes(config.majorEvery)
    ? config.majorEvery
    : 5;
  return {
    spacingMm: round2(clamp(config.spacingMm, MIN_SPACING_MM, MAX_SPACING_MM)),
    lineWeightPt: round2(clamp(config.lineWeightPt, MIN_LINE_WEIGHT_PT, MAX_LINE_WEIGHT_PT)),
    dotRadiusPt: round2(clamp(config.dotRadiusPt, MIN_DOT_RADIUS_PT, MAX_DOT_RADIUS_PT)),
    marginMm: round2(clamp(config.marginMm, MIN_MARGIN_MM, MAX_MARGIN_MM)),
    pageCount: Math.round(clamp(config.pageCount, MIN_PAGES, MAX_PAGES)),
    majorEvery: majorValid,
  };
}

/**
 * Liang-Barsky parametric segment clipping against an axis-aligned rectangle.
 * Guarantees returned endpoints sit strictly inside [bounds.left, bounds.right] x [bounds.top, bounds.bottom].
 */
export function clipSegmentToBounds(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  bounds: PageBounds,
): { x1: number; y1: number; x2: number; y2: number } | null {
  const dx = x2 - x1;
  const dy = y2 - y1;

  let t0 = 0;
  let t1 = 1;

  const checks: [number, number][] = [
    [-dx, x1 - bounds.left],
    [dx, bounds.right - x1],
    [-dy, y1 - bounds.top],
    [dy, bounds.bottom - y1],
  ];

  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }

  if (t1 <= t0) return null;

  const cx1 = x1 + t0 * dx;
  const cy1 = y1 + t0 * dy;
  const cx2 = x1 + t1 * dx;
  const cy2 = y1 + t1 * dy;

  if (Math.hypot(cx2 - cx1, cy2 - cy1) < 0.05) return null;

  return {
    x1: round2(clamp(cx1, bounds.left, bounds.right)),
    y1: round2(clamp(cy1, bounds.top, bounds.bottom)),
    x2: round2(clamp(cx2, bounds.left, bounds.right)),
    y2: round2(clamp(cy2, bounds.top, bounds.bottom)),
  };
}

function makeBorderSegments(bounds: PageBounds, role: SegmentRole = 'border'): LineSegment[] {
  return [
    { x1: bounds.left, y1: bounds.top, x2: bounds.right, y2: bounds.top, role },
    { x1: bounds.right, y1: bounds.top, x2: bounds.right, y2: bounds.bottom, role },
    { x1: bounds.right, y1: bounds.bottom, x2: bounds.left, y2: bounds.bottom, role },
    { x1: bounds.left, y1: bounds.bottom, x2: bounds.left, y2: bounds.top, role },
  ];
}

function buildSquareGraph(
  bounds: PageBounds,
  spacingPt: number,
  majorEvery: MajorInterval,
): { lines: LineSegment[]; cols: number; rows: number } {
  const lines: LineSegment[] = [];
  const cols = Math.max(1, Math.floor(bounds.width / spacingPt));
  const rows = Math.max(1, Math.floor(bounds.height / spacingPt));

  const eps = 0.05;
  for (let i = 0; i <= cols; i += 1) {
    const x = round2(bounds.left + i * spacingPt);
    if (x > bounds.right + eps) break;
    const isMajor = majorEvery > 0 && i % majorEvery === 0;
    lines.push({
      x1: x,
      y1: bounds.top,
      x2: x,
      y2: bounds.bottom,
      role: isMajor ? 'major' : 'minor',
    });
  }

  // Right closing border aligned to bounds.right if spacing doesn't divide evenly
  const lastX = round2(bounds.left + cols * spacingPt);
  if (bounds.right - lastX > eps) {
    lines.push({
      x1: bounds.right,
      y1: bounds.top,
      x2: bounds.right,
      y2: bounds.bottom,
      role: 'border',
    });
  }

  for (let j = 0; j <= rows; j += 1) {
    const y = round2(bounds.top + j * spacingPt);
    if (y > bounds.bottom + eps) break;
    const isMajor = majorEvery > 0 && j % majorEvery === 0;
    lines.push({
      x1: bounds.left,
      y1: y,
      x2: bounds.right,
      y2: y,
      role: isMajor ? 'major' : 'minor',
    });
  }

  const lastY = round2(bounds.top + rows * spacingPt);
  if (bounds.bottom - lastY > eps) {
    lines.push({
      x1: bounds.left,
      y1: bounds.bottom,
      x2: bounds.right,
      y2: bounds.bottom,
      role: 'border',
    });
  }

  return { lines, cols, rows };
}

function buildDotGrid(
  bounds: PageBounds,
  spacingPt: number,
  radiusPt: number,
): { dots: DotPoint[]; cols: number; rows: number } {
  const dots: DotPoint[] = [];
  const rawCols = Math.floor(bounds.width / spacingPt);
  const rawRows = Math.floor(bounds.height / spacingPt);

  // Center the dot matrix cleanly inside the printable frame.
  const usedW = rawCols * spacingPt;
  const usedH = rawRows * spacingPt;
  const startX = bounds.left + (bounds.width - usedW) / 2;
  const startY = bounds.top + (bounds.height - usedH) / 2;

  for (let r = 0; r <= rawRows; r += 1) {
    const y = round2(startY + r * spacingPt);
    if (y < bounds.top - 0.01 || y > bounds.bottom + 0.01) continue;
    for (let c = 0; c <= rawCols; c += 1) {
      const x = round2(startX + c * spacingPt);
      if (x < bounds.left - 0.01 || x > bounds.right + 0.01) continue;
      dots.push({ x, y, r: radiusPt });
    }
  }

  return { dots, cols: rawCols, rows: rawRows };
}

function buildIsometricGrid(
  bounds: PageBounds,
  sidePt: number,
  majorEvery: MajorInterval,
): { lines: LineSegment[]; cols: number; rows: number } {
  const lines: LineSegment[] = [];
  const sqrt3 = Math.sqrt(3);
  const colStep = sidePt * (sqrt3 / 2);
  const slope = 1 / sqrt3; // tan(30 deg)
  const diagDrop = bounds.width * slope;

  const cols = Math.max(1, Math.floor(bounds.width / colStep));
  const rows = Math.max(1, Math.floor(bounds.height / sidePt));

  // 1. Vertical lines (x = left + k * s * sqrt(3)/2)
  for (let k = 0; k <= cols; k += 1) {
    const x = round2(bounds.left + k * colStep);
    if (x > bounds.right + 0.01) break;
    const isMajor = majorEvery > 0 && k % majorEvery === 0;
    lines.push({
      x1: x,
      y1: bounds.top,
      x2: x,
      y2: bounds.bottom,
      role: isMajor ? 'major' : 'minor',
    });
  }

  // 2. Diagonals at +30 deg: y(x) = yIntercept + (x - left) * (1/sqrt(3))
  const minPosIdx = Math.floor(-diagDrop / sidePt) - 1;
  const maxPosIdx = Math.ceil(bounds.height / sidePt) + 1;
  for (let m = minPosIdx; m <= maxPosIdx; m += 1) {
    const y0 = bounds.top + m * sidePt;
    const clipped = clipSegmentToBounds(
      bounds.left,
      y0,
      bounds.right,
      y0 + diagDrop,
      bounds,
    );
    if (clipped) {
      const isMajor = majorEvery > 0 && ((m % majorEvery) + majorEvery) % majorEvery === 0;
      lines.push({
        ...clipped,
        role: isMajor ? 'major' : 'minor',
      });
    }
  }

  // 3. Diagonals at -30 deg: y(x) = yIntercept - (x - left) * (1/sqrt(3))
  const minNegIdx = -1;
  const maxNegIdx = Math.ceil((bounds.height + diagDrop) / sidePt) + 1;
  for (let m = minNegIdx; m <= maxNegIdx; m += 1) {
    const y0 = bounds.top + m * sidePt;
    const clipped = clipSegmentToBounds(
      bounds.left,
      y0,
      bounds.right,
      y0 - diagDrop,
      bounds,
    );
    if (clipped) {
      const isMajor = majorEvery > 0 && ((m % majorEvery) + majorEvery) % majorEvery === 0;
      lines.push({
        ...clipped,
        role: isMajor ? 'major' : 'minor',
      });
    }
  }

  lines.push(...makeBorderSegments(bounds, 'border'));
  return { lines, cols, rows };
}

function segmentDedupKey(x1: number, y1: number, x2: number, y2: number): string {
  const ax = Math.round(x1 * 10);
  const ay = Math.round(y1 * 10);
  const bx = Math.round(x2 * 10);
  const by = Math.round(y2 * 10);
  if (ax < bx || (ax === bx && ay <= by)) {
    return `${ax},${ay}:${bx},${by}`;
  }
  return `${bx},${by}:${ax},${ay}`;
}

function buildHexGrid(
  bounds: PageBounds,
  sidePt: number,
  orientation: HexOrientation,
): { lines: LineSegment[]; cols: number; rows: number } {
  const lines: LineSegment[] = [];
  const seen = new Set<string>();
  const sqrt3 = Math.sqrt(3);
  const radius = Math.max(4, sidePt);

  const angleOffset = orientation === 'flat' ? 0 : Math.PI / 6;
  const dx = orientation === 'flat' ? 1.5 * radius : sqrt3 * radius;
  const dy = orientation === 'flat' ? sqrt3 * radius : 1.5 * radius;

  const colCount = Math.ceil(bounds.width / dx) + 2;
  const rowCount = Math.ceil(bounds.height / dy) + 2;

  const corners: [number, number][] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = angleOffset + (i * Math.PI) / 3;
    corners.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }

  for (let col = -1; col <= colCount; col += 1) {
    for (let row = -1; row <= rowCount; row += 1) {
      let cx: number;
      let cy: number;
      if (orientation === 'flat') {
        cx = bounds.left + col * dx;
        cy = bounds.top + row * dy + (col % 2 !== 0 ? dy / 2 : 0);
      } else {
        cx = bounds.left + col * dx + (row % 2 !== 0 ? dx / 2 : 0);
        cy = bounds.top + row * dy;
      }

      // Quick bounding box rejection
      if (
        cx + radius < bounds.left ||
        cx - radius > bounds.right ||
        cy + radius < bounds.top ||
        cy - radius > bounds.bottom
      ) {
        continue;
      }

      for (let i = 0; i < 6; i += 1) {
        const [ox1, oy1] = corners[i];
        const [ox2, oy2] = corners[(i + 1) % 6];
        const clipped = clipSegmentToBounds(
          cx + ox1,
          cy + oy1,
          cx + ox2,
          cy + oy2,
          bounds,
        );
        if (!clipped) continue;
        const key = segmentDedupKey(clipped.x1, clipped.y1, clipped.x2, clipped.y2);
        if (seen.has(key)) continue;
        seen.add(key);
        lines.push({ ...clipped, role: 'minor' });
      }
    }
  }

  lines.push(...makeBorderSegments(bounds, 'border'));
  return {
    lines,
    cols: Math.max(1, Math.floor(bounds.width / dx)),
    rows: Math.max(1, Math.floor(bounds.height / dy)),
  };
}

function buildLinedPaper(
  bounds: PageBounds,
  spacingPt: number,
  showMarginLine: boolean,
): { lines: LineSegment[]; rows: number } {
  const lines: LineSegment[] = [];
  const rows = Math.max(1, Math.floor(bounds.height / spacingPt));

  for (let r = 1; r <= rows; r += 1) {
    const y = round2(bounds.top + r * spacingPt);
    if (y > bounds.bottom + 0.01) break;
    lines.push({
      x1: bounds.left,
      y1: y,
      x2: bounds.right,
      y2: y,
      role: 'minor',
    });
  }

  if (showMarginLine) {
    const marginX = round2(bounds.left + Math.min(mmToPt(LINED_MARGIN_OFFSET_MM), bounds.width * 0.25));
    if (marginX > bounds.left + 8 && marginX < bounds.right - 8) {
      lines.push({
        x1: marginX,
        y1: bounds.top,
        x2: marginX,
        y2: bounds.bottom,
        role: 'accent',
      });
    }
  }

  return { lines, rows };
}

function buildDesktopWireframe(
  bounds: PageBounds,
  spacingPt: number,
  orientation: Orientation,
): { lines: LineSegment[]; rects: RoundedRectShape[]; cols: number; rows: number } {
  const lines: LineSegment[] = [];
  const rects: RoundedRectShape[] = [];

  const frameCount = orientation === 'landscape' ? 1 : 2;
  const captionSpace = 22;
  const interFrameGap = 18;
  const availableH = bounds.height - (frameCount - 1) * interFrameGap;
  const maxFrameH = Math.max(80, availableH / frameCount - captionSpace);

  // Target 16:10 or fill cleanly within bounds
  const targetRatioH = bounds.width * 0.625;
  const frameH = round2(Math.min(maxFrameH, targetRatioH));
  const totalBlockH = frameCount * (frameH + captionSpace) + (frameCount - 1) * interFrameGap;
  const startY = bounds.top + Math.max(0, (bounds.height - totalBlockH) / 2);

  const columns = 12;
  const chromeH = 15;
  const padX = round2(Math.max(10, bounds.width * 0.03));
  const innerW = bounds.width - padX * 2;
  const gutter = round2(Math.max(4, innerW * 0.015));
  const colW = (innerW - gutter * (columns - 1)) / columns;

  for (let f = 0; f < frameCount; f += 1) {
    const fy = round2(startY + f * (frameH + captionSpace + interFrameGap));
    const fx = bounds.left;

    // Outer browser window frame
    rects.push({
      x: fx,
      y: fy,
      width: round2(bounds.width),
      height: frameH,
      radius: 4,
      role: 'border',
    });

    // Browser chrome divider
    const chromeBottom = round2(fy + chromeH);
    lines.push({
      x1: fx,
      y1: chromeBottom,
      x2: round2(fx + bounds.width),
      y2: chromeBottom,
      role: 'major',
    });

    // Address bar pill in browser chrome
    const urlX = round2(fx + 32);
    const urlW = round2(Math.max(40, bounds.width * 0.56));
    rects.push({
      x: urlX,
      y: round2(fy + 3.5),
      width: urlW,
      height: 8,
      radius: 3,
      role: 'minor',
    });

    // 12-column grid guides inside viewport
    const bodyTop = chromeBottom;
    const bodyBottom = round2(fy + frameH);
    for (let c = 0; c < columns; c += 1) {
      const colLeft = round2(fx + padX + c * (colW + gutter));
      rects.push({
        x: colLeft,
        y: bodyTop,
        width: round2(colW),
        height: round2(bodyBottom - bodyTop),
        radius: 0,
        role: 'minor',
        fillSubtle: true,
      });
    }

    // Horizontal baseline guides across viewport respecting spacingPt (clamped for clarity)
    const rowStep = clamp(spacingPt * 2, 14, 42);
    for (let y = bodyTop + rowStep; y < bodyBottom - 4; y += rowStep) {
      lines.push({
        x1: fx,
        y1: round2(y),
        x2: round2(fx + bounds.width),
        y2: round2(y),
        role: 'minor',
      });
    }

    // Annotation caption lines beneath frame
    const capY1 = round2(bodyBottom + 10);
    const capY2 = round2(bodyBottom + 19);
    if (capY1 <= bounds.bottom) {
      lines.push({ x1: fx, y1: capY1, x2: round2(fx + bounds.width), y2: capY1, role: 'minor' });
    }
    if (capY2 <= bounds.bottom) {
      lines.push({ x1: fx, y1: capY2, x2: round2(fx + bounds.width * 0.65), y2: capY2, role: 'minor' });
    }
  }

  return { lines, rects, cols: columns, rows: frameCount };
}

function buildMobileWireframe(
  bounds: PageBounds,
  layout: MobileLayout,
  orientation: Orientation,
): { lines: LineSegment[]; rects: RoundedRectShape[]; cols: number; rows: number } {
  const lines: LineSegment[] = [];
  const rects: RoundedRectShape[] = [];

  // Prefer user's chosen grid (2x3 or 3x2); adapt nicely for landscape if needed
  const cols = layout === '3x2' ? 3 : 2;
  const rows = layout === '3x2' ? 2 : 3;

  const colGap = orientation === 'landscape' ? 20 : 18;
  const rowGap = 16;
  const captionHeight = 20;

  const cellW = (bounds.width - colGap * (cols - 1)) / cols;
  const cellH = (bounds.height - rowGap * (rows - 1)) / rows;
  const maxPhoneH = Math.max(40, cellH - captionHeight);

  // Authentic modern phone aspect ratio: width / height ~= 0.48
  const phoneAspect = 0.48;
  let phoneH = maxPhoneH;
  let phoneW = phoneH * phoneAspect;
  if (phoneW > cellW) {
    phoneW = cellW;
    phoneH = phoneW / phoneAspect;
  }

  phoneW = round2(phoneW);
  phoneH = round2(phoneH);

  const gridTotalW = cols * phoneW + (cols - 1) * colGap;
  const gridTotalH = rows * (phoneH + captionHeight) + (rows - 1) * rowGap;
  const startX = bounds.left + Math.max(0, (bounds.width - gridTotalW) / 2);
  const startY = bounds.top + Math.max(0, (bounds.height - gridTotalH) / 2);

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const px = round2(startX + c * (phoneW + colGap));
      const py = round2(startY + r * (phoneH + captionHeight + rowGap));
      const outerRadius = round2(Math.min(12, phoneW * 0.14));

      // Outer phone chassis
      rects.push({
        x: px,
        y: py,
        width: phoneW,
        height: phoneH,
        radius: outerRadius,
        role: 'border',
      });

      // Inner screen area
      const bezel = round2(Math.max(3, phoneW * 0.04));
      const screenX = round2(px + bezel);
      const screenY = round2(py + bezel);
      const screenW = round2(phoneW - bezel * 2);
      const screenH = round2(phoneH - bezel * 2);

      rects.push({
        x: screenX,
        y: screenY,
        width: screenW,
        height: screenH,
        radius: round2(Math.max(3, outerRadius - bezel)),
        role: 'minor',
      });

      // Speaker notch / Dynamic Island pill
      const notchW = round2(phoneW * 0.28);
      const notchH = round2(Math.max(3, phoneH * 0.018));
      rects.push({
        x: round2(px + (phoneW - notchW) / 2),
        y: round2(screenY + 3.5),
        width: notchW,
        height: notchH,
        radius: round2(notchH / 2),
        role: 'major',
      });

      // Subtle wireframe horizontal header & bottom nav ticks inside phone screen
      const topNavY = round2(screenY + Math.max(16, screenH * 0.11));
      const bottomNavY = round2(screenY + screenH - Math.max(14, screenH * 0.08));
      lines.push({ x1: screenX, y1: topNavY, x2: round2(screenX + screenW), y2: topNavY, role: 'minor' });
      lines.push({ x1: screenX, y1: bottomNavY, x2: round2(screenX + screenW), y2: bottomNavY, role: 'minor' });

      // Home indicator bar
      const homeW = round2(screenW * 0.34);
      const homeY = round2(screenY + screenH - 4);
      lines.push({
        x1: round2(px + (phoneW - homeW) / 2),
        y1: homeY,
        x2: round2(px + (phoneW + homeW) / 2),
        y2: homeY,
        role: 'major',
      });

      // Two annotation/caption lines below phone frame
      const cap1 = round2(py + phoneH + 8);
      const cap2 = round2(py + phoneH + 16);
      if (cap1 <= bounds.bottom) {
        lines.push({ x1: px, y1: cap1, x2: round2(px + phoneW), y2: cap1, role: 'minor' });
      }
      if (cap2 <= bounds.bottom) {
        lines.push({ x1: px, y1: cap2, x2: round2(px + phoneW * 0.72), y2: cap2, role: 'minor' });
      }
    }
  }

  return { lines, rects, cols, rows };
}

function buildBlueprintCrossGrid(
  bounds: PageBounds,
  spacingPt: number,
  majorEvery: MajorInterval,
): { lines: LineSegment[]; titleBlock: BlueprintTitleBlock; cols: number; rows: number } {
  const lines: LineSegment[] = [];
  const effectiveMajor = majorEvery > 0 ? majorEvery : 5;
  const cols = Math.max(1, Math.floor(bounds.width / spacingPt));
  const rows = Math.max(1, Math.floor(bounds.height / spacingPt));

  // Fine minor grid lines
  for (let c = 1; c < cols; c += 1) {
    const x = round2(bounds.left + c * spacingPt);
    if (x >= bounds.right - 0.1) break;
    const isMajor = c % effectiveMajor === 0;
    lines.push({
      x1: x,
      y1: bounds.top,
      x2: x,
      y2: bounds.bottom,
      role: isMajor ? 'major' : 'minor',
    });
  }

  for (let r = 1; r < rows; r += 1) {
    const y = round2(bounds.top + r * spacingPt);
    if (y >= bounds.bottom - 0.1) break;
    const isMajor = r % effectiveMajor === 0;
    lines.push({
      x1: bounds.left,
      y1: y,
      x2: bounds.right,
      y2: y,
      role: isMajor ? 'major' : 'minor',
    });
  }

  // Crisp crosshair ticks at major intersections
  const arm = round2(Math.min(3.5, spacingPt * 0.3));
  for (let c = effectiveMajor; c < cols; c += effectiveMajor) {
    const x = round2(bounds.left + c * spacingPt);
    for (let r = effectiveMajor; r < rows; r += effectiveMajor) {
      const y = round2(bounds.top + r * spacingPt);
      lines.push({ x1: round2(x - arm), y1: y, x2: round2(x + arm), y2: y, role: 'accent' });
      lines.push({ x1: x, y1: round2(y - arm), x2: x, y2: round2(y + arm), role: 'accent' });
    }
  }

  // Classic double drafting border
  lines.push(...makeBorderSegments(bounds, 'accent'));
  const inset = 3.5;
  if (bounds.width > 40 && bounds.height > 40) {
    lines.push(
      ...makeBorderSegments(
        {
          left: round2(bounds.left + inset),
          right: round2(bounds.right - inset),
          top: round2(bounds.top + inset),
          bottom: round2(bounds.bottom - inset),
          width: round2(bounds.width - inset * 2),
          height: round2(bounds.height - inset * 2),
        },
        'major',
      ),
    );
  }

  // Architectural title block tucked inside bottom-right corner
  const blockW = round2(Math.min(185, bounds.width * 0.44));
  const blockH = 42;
  const blockX = round2(bounds.right - inset - blockW);
  const blockY = round2(bounds.bottom - inset - blockH);
  const titleBlock: BlueprintTitleBlock = {
    x: blockX,
    y: blockY,
    width: blockW,
    height: blockH,
    splitX: round2(blockX + blockW * 0.62),
    rowY: round2(blockY + blockH * 0.5),
  };

  return { lines, titleBlock, cols, rows };
}

export function buildPageGeometry(config: PaperConfig, pageNumber = 1): PageGeometry {
  const safe = validatePaperConfig(config);
  const paper = getPaperDimensions(config.paper, config.orientation);
  const marginPt = round2(mmToPt(safe.marginMm));
  const spacingPt = round2(mmToPt(safe.spacingMm));

  const bounds: PageBounds = {
    left: marginPt,
    right: round2(paper.widthPt - marginPt),
    top: marginPt,
    bottom: round2(paper.heightPt - marginPt),
    width: round2(Math.max(40, paper.widthPt - marginPt * 2)),
    height: round2(Math.max(40, paper.heightPt - marginPt * 2)),
  };

  const hasFooter = config.showPageNumbers && safe.pageCount > 1;
  const footerReserve = hasFooter ? 14 : 0;
  const footerY = hasFooter ? round2(paper.heightPt - Math.max(8, marginPt * 0.5)) : null;

  let header: HeaderLayout | null = null;
  let gridTop = bounds.top;

  if (config.showHeader) {
    const headerHeight = 24;
    const dateSpan = Math.min(115, bounds.width * 0.28);
    header = {
      leftX: bounds.left,
      rightX: bounds.right,
      baselineY: round2(bounds.top + 12),
      dividerY: round2(bounds.top + headerHeight - 4),
      dateLineStartX: round2(bounds.right - dateSpan),
      dateLineEndX: bounds.right,
    };
    gridTop = round2(bounds.top + headerHeight + 4);
  }

  const gridBottom = round2(Math.max(gridTop + 40, bounds.bottom - footerReserve));
  const gridBounds: PageBounds = {
    left: bounds.left,
    right: bounds.right,
    top: gridTop,
    bottom: gridBottom,
    width: bounds.width,
    height: round2(gridBottom - gridTop),
  };

  let lines: LineSegment[] = [];
  let dots: DotPoint[] = [];
  let rects: RoundedRectShape[] = [];
  let titleBlock: BlueprintTitleBlock | null = null;
  let gridCols = 0;
  let gridRows = 0;

  switch (config.template) {
    case 'graph': {
      const res = buildSquareGraph(gridBounds, spacingPt, safe.majorEvery);
      lines = res.lines;
      gridCols = res.cols;
      gridRows = res.rows;
      break;
    }
    case 'dot-grid': {
      const res = buildDotGrid(gridBounds, spacingPt, safe.dotRadiusPt);
      dots = res.dots;
      gridCols = res.cols;
      gridRows = res.rows;
      break;
    }
    case 'isometric': {
      const res = buildIsometricGrid(gridBounds, spacingPt, safe.majorEvery);
      lines = res.lines;
      gridCols = res.cols;
      gridRows = res.rows;
      break;
    }
    case 'hexagonal': {
      const res = buildHexGrid(gridBounds, spacingPt, config.hexOrientation);
      lines = res.lines;
      gridCols = res.cols;
      gridRows = res.rows;
      break;
    }
    case 'lined': {
      const res = buildLinedPaper(gridBounds, spacingPt, config.showMarginLine);
      lines = res.lines;
      gridCols = 1;
      gridRows = res.rows;
      break;
    }
    case 'desktop-wireframe': {
      const res = buildDesktopWireframe(gridBounds, spacingPt, config.orientation);
      lines = res.lines;
      rects = res.rects;
      gridCols = res.cols;
      gridRows = res.rows;
      break;
    }
    case 'mobile-wireframe': {
      const res = buildMobileWireframe(gridBounds, config.mobileLayout, config.orientation);
      lines = res.lines;
      rects = res.rects;
      gridCols = res.cols;
      gridRows = res.rows;
      break;
    }
    case 'blueprint': {
      const res = buildBlueprintCrossGrid(gridBounds, spacingPt, safe.majorEvery);
      lines = res.lines;
      titleBlock = res.titleBlock;
      gridCols = res.cols;
      gridRows = res.rows;
      break;
    }
  }

  return {
    pageNumber,
    pageWidth: paper.widthPt,
    pageHeight: paper.heightPt,
    marginPt,
    spacingPt,
    bounds,
    gridBounds,
    header,
    footerY,
    lines,
    dots,
    rects,
    titleBlock,
    elementCount: lines.length + dots.length + rects.length,
    gridCols,
    gridRows,
  };
}

/**
 * Generates a pure SVG rounded rectangle path (y-down coordinates) for consistent
 * rendering across both preview SVG and pdf-lib drawSvgPath.
 */
export function buildRoundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): string {
  const cr = round2(Math.min(r, w / 2, h / 2));
  if (cr <= 0.1) {
    return `M ${round2(x)} ${round2(y)} L ${round2(x + w)} ${round2(y)} L ${round2(x + w)} ${round2(y + h)} L ${round2(x)} ${round2(y + h)} Z`;
  }
  const x2 = round2(x + w);
  const y2 = round2(y + h);
  return [
    `M ${round2(x + cr)} ${round2(y)}`,
    `L ${round2(x2 - cr)} ${round2(y)}`,
    `Q ${x2} ${round2(y)} ${x2} ${round2(y + cr)}`,
    `L ${x2} ${round2(y2 - cr)}`,
    `Q ${x2} ${y2} ${round2(x2 - cr)} ${y2}`,
    `L ${round2(x + cr)} ${y2}`,
    `Q ${round2(x)} ${y2} ${round2(x)} ${round2(y2 - cr)}`,
    `L ${round2(x)} ${round2(y + cr)}`,
    `Q ${round2(x)} ${round2(y)} ${round2(x + cr)} ${round2(y)}`,
    'Z',
  ].join(' ');
}

export function sanitizeWinAnsi(input: string): string {
  if (!input) return '';

  const mapped = input
    .replace(/\u0111/g, 'd')
    .replace(/\u0110/g, 'D')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00B7/g, '.')
    .normalize('NFD')
    .replace(/\p{M}/gu, '');

  let out = '';
  for (let i = 0; i < mapped.length; i += 1) {
    const code = mapped.charCodeAt(i);
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) {
      out += mapped[i];
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function sanitizeOutputFilename(
  rawTitle: string,
  template: TemplateId,
  paper: PaperSizeId,
): string {
  const base = sanitizeWinAnsi(rawTitle || `${template}-${paper}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || template}-paper.pdf`;
}
