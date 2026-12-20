export const MM_TO_PT = 72 / 25.4;

export const MIN_SPACING_MM = 2;
export const MAX_SPACING_MM = 25;
export const MIN_MARGIN_MM = 0;
export const MAX_MARGIN_MM = 40;
export const MIN_THICKNESS_PT = 0.2;
export const MAX_THICKNESS_PT = 3;
export const MIN_OPACITY = 0.1;
export const MAX_OPACITY = 1.0;
export const MIN_PAGE_COUNT = 1;
export const MAX_PAGE_COUNT = 20;
export const MAJOR_LINE_INTERVAL = 5;
export const MARGIN_LINE_OFFSET_MM = 25;
export const MARGIN_LINE_COLOR_HEX = '#dc2626';

export type GridPattern = 'dot' | 'graph' | 'lined' | 'isometric' | 'hex';
export type PaperSizeId = 'A4' | 'Letter' | 'A5' | 'Legal';
export type PageOrientation = 'portrait' | 'landscape';

export const GRID_PATTERNS: readonly GridPattern[] = ['dot', 'graph', 'lined', 'isometric', 'hex'];
export const PAPER_SIZE_IDS: readonly PaperSizeId[] = ['A4', 'Letter', 'A5', 'Legal'];
export const PAGE_ORIENTATIONS: readonly PageOrientation[] = ['portrait', 'landscape'];

export interface PaperSizeSpec {
  id: PaperSizeId;
  widthMm: number;
  heightMm: number;
  widthPt: number;
  heightPt: number;
}

export const PAPER_SIZES: Record<PaperSizeId, PaperSizeSpec> = {
  A4: {
    id: 'A4',
    widthMm: 210,
    heightMm: 297,
    widthPt: 210 * MM_TO_PT,
    heightPt: 297 * MM_TO_PT,
  },
  Letter: {
    id: 'Letter',
    widthMm: 215.9,
    heightMm: 279.4,
    widthPt: 8.5 * 72,
    heightPt: 11 * 72,
  },
  A5: {
    id: 'A5',
    widthMm: 148,
    heightMm: 210,
    widthPt: 148 * MM_TO_PT,
    heightPt: 210 * MM_TO_PT,
  },
  Legal: {
    id: 'Legal',
    widthMm: 215.9,
    heightMm: 355.6,
    widthPt: 8.5 * 72,
    heightPt: 14 * 72,
  },
};

export interface ColorPreset {
  id: 'coolGray' | 'blueprintBlue' | 'softSlate' | 'warmSepia';
  hex: string;
}

export const COLOR_PRESETS: readonly ColorPreset[] = [
  { id: 'coolGray', hex: '#94a3b8' },
  { id: 'blueprintBlue', hex: '#3b82f6' },
  { id: 'softSlate', hex: '#cbd5e1' },
  { id: 'warmSepia', hex: '#a8a29e' },
];

export interface GridConfig {
  pattern: GridPattern;
  paperSize: PaperSizeId;
  orientation: PageOrientation;
  spacingMm: number;
  marginMm: number;
  thicknessPt: number;
  opacity: number;
  colorHex: string;
  pageCount: number;
  majorLines: boolean;
  marginLine: boolean;
}

export const DEFAULT_GRID_CONFIG: GridConfig = {
  pattern: 'dot',
  paperSize: 'A4',
  orientation: 'portrait',
  spacingMm: 5,
  marginMm: 10,
  thicknessPt: 0.6,
  opacity: 0.75,
  colorHex: '#94a3b8',
  pageCount: 1,
  majorLines: true,
  marginLine: true,
};

export type GridErrorCode =
  | 'invalidPattern'
  | 'invalidPaperSize'
  | 'invalidOrientation'
  | 'invalidSpacing'
  | 'invalidMargin'
  | 'marginTooLarge'
  | 'invalidThickness'
  | 'invalidOpacity'
  | 'invalidColor'
  | 'invalidPageCount';

export interface GridError {
  code: GridErrorCode;
  min?: number;
  max?: number;
}

export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface GridLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thicknessPt: number;
  opacity: number;
  colorHex: string;
  isMajor: boolean;
  isMarginLine?: boolean;
}

export interface GridDot {
  x: number;
  y: number;
  radiusPt: number;
  opacity: number;
  colorHex: string;
}

export interface GridBounds {
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
  widthPt: number;
  heightPt: number;
}

export interface GridStats {
  dotCount: number;
  lineCount: number;
  majorLineCount: number;
  columnCount: number;
  rowCount: number;
  elementCount: number;
}

export interface GridGeometry {
  config: GridConfig;
  pageWidthMm: number;
  pageHeightMm: number;
  pageWidthPt: number;
  pageHeightPt: number;
  bounds: GridBounds;
  lines: GridLine[];
  dots: GridDot[];
  stats: GridStats;
  filename: string;
}

const EPS = 1e-6;
const HEX_COLOR_RE = /^#([0-9a-f]{6})$/i;

export function mmToPt(mm: number): number {
  return mm * MM_TO_PT;
}

export function normalizeHexColor(value: string): string | null {
  const trimmed = value.trim();
  const match = HEX_COLOR_RE.exec(trimmed);
  if (!match) return null;
  return `#${match[1].toLowerCase()}`;
}

export function parseHexColor(value: string): RgbColor | null {
  const normalized = normalizeHexColor(value);
  if (!normalized) return null;
  const r = parseInt(normalized.slice(1, 3), 16) / 255;
  const g = parseInt(normalized.slice(3, 5), 16) / 255;
  const b = parseInt(normalized.slice(5, 7), 16) / 255;
  return { r, g, b };
}

export function getPageDimensions(
  paperSize: PaperSizeId,
  orientation: PageOrientation,
): { widthMm: number; heightMm: number; widthPt: number; heightPt: number } {
  const spec = PAPER_SIZES[paperSize];
  if (orientation === 'landscape') {
    return {
      widthMm: spec.heightMm,
      heightMm: spec.widthMm,
      widthPt: spec.heightPt,
      heightPt: spec.widthPt,
    };
  }
  return {
    widthMm: spec.widthMm,
    heightMm: spec.heightMm,
    widthPt: spec.widthPt,
    heightPt: spec.heightPt,
  };
}

function patternFilenameSlug(pattern: GridPattern): string {
  switch (pattern) {
    case 'dot':
      return 'dot-grid';
    case 'graph':
      return 'graph-paper';
    case 'lined':
      return 'lined-paper';
    case 'isometric':
      return 'isometric-grid';
    case 'hex':
      return 'hex-grid';
  }
}

export function buildGridFilename(
  config: Pick<GridConfig, 'pattern' | 'paperSize' | 'orientation' | 'spacingMm'>,
): string {
  const patternPart = patternFilenameSlug(config.pattern);
  const paperPart = config.paperSize.toLowerCase();
  const spacingRaw = Number.isInteger(config.spacingMm)
    ? String(config.spacingMm)
    : config.spacingMm.toFixed(1).replace(/\.0$/, '').replace('.', '-');
  const orientationPart = config.orientation === 'landscape' ? '-landscape' : '';
  return `${patternPart}-${paperPart}-${spacingRaw}mm${orientationPart}.pdf`;
}

export function validateGridConfig(input: GridConfig): Result<GridConfig, GridError> {
  if (!GRID_PATTERNS.includes(input.pattern)) {
    return { ok: false, error: { code: 'invalidPattern' } };
  }
  if (!PAPER_SIZE_IDS.includes(input.paperSize)) {
    return { ok: false, error: { code: 'invalidPaperSize' } };
  }
  if (!PAGE_ORIENTATIONS.includes(input.orientation)) {
    return { ok: false, error: { code: 'invalidOrientation' } };
  }
  if (
    !Number.isFinite(input.spacingMm) ||
    input.spacingMm < MIN_SPACING_MM ||
    input.spacingMm > MAX_SPACING_MM
  ) {
    return {
      ok: false,
      error: { code: 'invalidSpacing', min: MIN_SPACING_MM, max: MAX_SPACING_MM },
    };
  }
  if (
    !Number.isFinite(input.marginMm) ||
    input.marginMm < MIN_MARGIN_MM ||
    input.marginMm > MAX_MARGIN_MM
  ) {
    return {
      ok: false,
      error: { code: 'invalidMargin', min: MIN_MARGIN_MM, max: MAX_MARGIN_MM },
    };
  }

  const dims = getPageDimensions(input.paperSize, input.orientation);
  const maxAllowedMargin = Math.floor((Math.min(dims.widthMm, dims.heightMm) - input.spacingMm) / 2);
  if (input.marginMm * 2 >= Math.min(dims.widthMm, dims.heightMm) - input.spacingMm) {
    return {
      ok: false,
      error: { code: 'marginTooLarge', max: Math.max(0, maxAllowedMargin) },
    };
  }

  if (
    !Number.isFinite(input.thicknessPt) ||
    input.thicknessPt < MIN_THICKNESS_PT ||
    input.thicknessPt > MAX_THICKNESS_PT
  ) {
    return {
      ok: false,
      error: { code: 'invalidThickness', min: MIN_THICKNESS_PT, max: MAX_THICKNESS_PT },
    };
  }
  if (
    !Number.isFinite(input.opacity) ||
    input.opacity < MIN_OPACITY ||
    input.opacity > MAX_OPACITY
  ) {
    return {
      ok: false,
      error: { code: 'invalidOpacity', min: MIN_OPACITY, max: MAX_OPACITY },
    };
  }

  const normalizedColor = normalizeHexColor(input.colorHex);
  if (!normalizedColor) {
    return { ok: false, error: { code: 'invalidColor' } };
  }

  if (
    !Number.isInteger(input.pageCount) ||
    input.pageCount < MIN_PAGE_COUNT ||
    input.pageCount > MAX_PAGE_COUNT
  ) {
    return {
      ok: false,
      error: { code: 'invalidPageCount', min: MIN_PAGE_COUNT, max: MAX_PAGE_COUNT },
    };
  }

  return {
    ok: true,
    value: {
      pattern: input.pattern,
      paperSize: input.paperSize,
      orientation: input.orientation,
      spacingMm: input.spacingMm,
      marginMm: input.marginMm,
      thicknessPt: input.thicknessPt,
      opacity: input.opacity,
      colorHex: normalizedColor,
      pageCount: input.pageCount,
      majorLines: Boolean(input.majorLines),
      marginLine: Boolean(input.marginLine),
    },
  };
}

/**
 * Liang-Barsky line segment clipping against an axis-aligned rectangle.
 */
function clipSegment(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  bounds: GridBounds,
): [number, number, number, number] | null {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;

  const p = [-dx, dx, -dy, dy];
  const q = [x1 - bounds.xMin, bounds.xMax - x1, y1 - bounds.yMin, bounds.yMax - y1];

  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-12) {
      if (q[i] < 0) return null;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return null;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return null;
        if (t < t1) t1 = t;
      }
    }
  }

  const cx1 = x1 + t0 * dx;
  const cy1 = y1 + t0 * dy;
  const cx2 = x1 + t1 * dx;
  const cy2 = y1 + t1 * dy;
  if (Math.hypot(cx2 - cx1, cy2 - cy1) < 0.25) return null;

  return [
    Math.min(bounds.xMax, Math.max(bounds.xMin, cx1)),
    Math.min(bounds.yMax, Math.max(bounds.yMin, cy1)),
    Math.min(bounds.xMax, Math.max(bounds.xMin, cx2)),
    Math.min(bounds.yMax, Math.max(bounds.yMin, cy2)),
  ];
}

function segmentKey(x1: number, y1: number, x2: number, y2: number): string {
  const ax = Math.round(x1 * 100);
  const ay = Math.round(y1 * 100);
  const bx = Math.round(x2 * 100);
  const by = Math.round(y2 * 100);
  if (ax < bx || (ax === bx && ay <= by)) {
    return `${ax},${ay},${bx},${by}`;
  }
  return `${bx},${by},${ax},${ay}`;
}

function buildDotGrid(
  bounds: GridBounds,
  spacingPt: number,
  config: GridConfig,
): { dots: GridDot[]; columnCount: number; rowCount: number } {
  const colIntervals = Math.floor((bounds.widthPt + EPS) / spacingPt);
  const rowIntervals = Math.floor((bounds.heightPt + EPS) / spacingPt);
  const columnCount = colIntervals + 1;
  const rowCount = rowIntervals + 1;

  const usedW = colIntervals * spacingPt;
  const usedH = rowIntervals * spacingPt;
  const startX = bounds.xMin + Math.max(0, (bounds.widthPt - usedW) / 2);
  const startY = bounds.yMin + Math.max(0, (bounds.heightPt - usedH) / 2);

  const dots: GridDot[] = [];
  for (let row = 0; row < rowCount; row++) {
    const y = Math.min(bounds.yMax, Math.max(bounds.yMin, startY + row * spacingPt));
    for (let col = 0; col < columnCount; col++) {
      const x = Math.min(bounds.xMax, Math.max(bounds.xMin, startX + col * spacingPt));
      dots.push({
        x,
        y,
        radiusPt: config.thicknessPt,
        opacity: config.opacity,
        colorHex: config.colorHex,
      });
    }
  }
  return { dots, columnCount, rowCount };
}

function buildGraphGrid(
  bounds: GridBounds,
  spacingPt: number,
  config: GridConfig,
): { lines: GridLine[]; columnCount: number; rowCount: number } {
  const colIntervals = Math.floor((bounds.widthPt + EPS) / spacingPt);
  const rowIntervals = Math.floor((bounds.heightPt + EPS) / spacingPt);
  const columnCount = colIntervals + 1;
  const rowCount = rowIntervals + 1;

  const usedW = colIntervals * spacingPt;
  const usedH = rowIntervals * spacingPt;
  const startX = bounds.xMin + Math.max(0, (bounds.widthPt - usedW) / 2);
  const endX = Math.min(bounds.xMax, startX + usedW);
  const startY = bounds.yMin + Math.max(0, (bounds.heightPt - usedH) / 2);
  const endY = Math.min(bounds.yMax, startY + usedH);

  const majorThickness = Math.min(MAX_THICKNESS_PT * 1.5, config.thicknessPt * 1.8);
  const majorOpacity = Math.min(1, config.opacity + 0.2);

  const lines: GridLine[] = [];
  for (let col = 0; col < columnCount; col++) {
    const x = Math.min(bounds.xMax, Math.max(bounds.xMin, startX + col * spacingPt));
    const isMajor = config.majorLines && col % MAJOR_LINE_INTERVAL === 0;
    lines.push({
      x1: x,
      y1: startY,
      x2: x,
      y2: endY,
      thicknessPt: isMajor ? majorThickness : config.thicknessPt,
      opacity: isMajor ? majorOpacity : config.opacity,
      colorHex: config.colorHex,
      isMajor,
    });
  }

  for (let row = 0; row < rowCount; row++) {
    const y = Math.min(bounds.yMax, Math.max(bounds.yMin, startY + row * spacingPt));
    const isMajor = config.majorLines && row % MAJOR_LINE_INTERVAL === 0;
    lines.push({
      x1: startX,
      y1: y,
      x2: endX,
      y2: y,
      thicknessPt: isMajor ? majorThickness : config.thicknessPt,
      opacity: isMajor ? majorOpacity : config.opacity,
      colorHex: config.colorHex,
      isMajor,
    });
  }

  return { lines, columnCount, rowCount };
}

function buildLinedGrid(
  bounds: GridBounds,
  spacingPt: number,
  config: GridConfig,
): { lines: GridLine[]; rowCount: number } {
  const rowIntervals = Math.floor((bounds.heightPt + EPS) / spacingPt);
  const rowCount = rowIntervals + 1;
  const lines: GridLine[] = [];

  for (let row = 0; row < rowCount; row++) {
    const y = Math.max(bounds.yMin, bounds.yMax - row * spacingPt);
    lines.push({
      x1: bounds.xMin,
      y1: y,
      x2: bounds.xMax,
      y2: y,
      thicknessPt: config.thicknessPt,
      opacity: config.opacity,
      colorHex: config.colorHex,
      isMajor: false,
    });
  }

  if (config.marginLine) {
    const offsetPt = Math.min(mmToPt(MARGIN_LINE_OFFSET_MM), bounds.widthPt * 0.25);
    const marginX = bounds.xMin + offsetPt;
    if (marginX > bounds.xMin + EPS && marginX < bounds.xMax - EPS) {
      lines.push({
        x1: marginX,
        y1: bounds.yMin,
        x2: marginX,
        y2: bounds.yMax,
        thicknessPt: Math.min(MAX_THICKNESS_PT * 1.5, config.thicknessPt * 1.4),
        opacity: Math.min(1, Math.max(0.25, config.opacity * 0.8)),
        colorHex: MARGIN_LINE_COLOR_HEX,
        isMajor: true,
        isMarginLine: true,
      });
    }
  }

  return { lines, rowCount };
}

function buildIsometricGrid(
  bounds: GridBounds,
  spacingPt: number,
  config: GridConfig,
): GridLine[] {
  const lines: GridLine[] = [];
  const dx = spacingPt * Math.cos(Math.PI / 6); // s * sqrt(3) / 2
  const slope = 1 / Math.sqrt(3); // tan(30 deg)
  const cx = (bounds.xMin + bounds.xMax) / 2;
  const cy = (bounds.yMin + bounds.yMax) / 2;

  const pushClipped = (x1: number, y1: number, x2: number, y2: number, isMajor: boolean) => {
    const clipped = clipSegment(x1, y1, x2, y2, bounds);
    if (!clipped) return;
    lines.push({
      x1: clipped[0],
      y1: clipped[1],
      x2: clipped[2],
      y2: clipped[3],
      thicknessPt: config.thicknessPt,
      opacity: config.opacity,
      colorHex: config.colorHex,
      isMajor,
    });
  };

  // Vertical lines (90 deg) centered around cx
  const maxK = Math.ceil((bounds.widthPt / 2 + EPS) / dx);
  for (let k = -maxK; k <= maxK; k++) {
    const x = cx + k * dx;
    if (x < bounds.xMin - EPS || x > bounds.xMax + EPS) continue;
    const clampedX = Math.min(bounds.xMax, Math.max(bounds.xMin, x));
    lines.push({
      x1: clampedX,
      y1: bounds.yMin,
      x2: clampedX,
      y2: bounds.yMax,
      thicknessPt: config.thicknessPt,
      opacity: config.opacity,
      colorHex: config.colorHex,
      isMajor: false,
    });
  }

  // Diagonal lines (+30 deg and -30 deg) passing through (cx, cy + n * s)
  const halfSpanX = bounds.widthPt / 2 + spacingPt;
  const halfSpanY = bounds.heightPt / 2 + halfSpanX * slope;
  const maxN = Math.ceil(halfSpanY / spacingPt) + 1;

  for (let n = -maxN; n <= maxN; n++) {
    const y0 = cy + n * spacingPt;
    pushClipped(
      cx - halfSpanX,
      y0 - halfSpanX * slope,
      cx + halfSpanX,
      y0 + halfSpanX * slope,
      false,
    );
    pushClipped(
      cx - halfSpanX,
      y0 + halfSpanX * slope,
      cx + halfSpanX,
      y0 - halfSpanX * slope,
      false,
    );
  }

  return lines;
}

function buildHexGrid(
  bounds: GridBounds,
  radiusPt: number,
  config: GridConfig,
): GridLine[] {
  const horizStep = Math.sqrt(3) * radiusPt;
  const vertStep = 1.5 * radiusPt;
  const cx = (bounds.xMin + bounds.xMax) / 2;
  const cy = (bounds.yMin + bounds.yMax) / 2;

  const halfRows = Math.ceil((bounds.heightPt / 2 + radiusPt) / vertStep) + 1;
  const halfCols = Math.ceil((bounds.widthPt / 2 + horizStep) / horizStep) + 1;

  const angles = [0, 1, 2, 3, 4, 5].map((i) => Math.PI / 6 + (i * Math.PI) / 3);
  const cosA = angles.map((a) => Math.cos(a) * radiusPt);
  const sinA = angles.map((a) => Math.sin(a) * radiusPt);

  const seen = new Set<string>();
  const lines: GridLine[] = [];

  for (let row = -halfRows; row <= halfRows; row++) {
    const rowOffset = Math.abs(row) % 2 === 1 ? horizStep / 2 : 0;
    const hexY = cy + row * vertStep;

    for (let col = -halfCols; col <= halfCols; col++) {
      const hexX = cx + col * horizStep + rowOffset;

      for (let edge = 0; edge < 6; edge++) {
        const next = (edge + 1) % 6;
        const x1 = hexX + cosA[edge];
        const y1 = hexY + sinA[edge];
        const x2 = hexX + cosA[next];
        const y2 = hexY + sinA[next];

        const clipped = clipSegment(x1, y1, x2, y2, bounds);
        if (!clipped) continue;

        const key = segmentKey(clipped[0], clipped[1], clipped[2], clipped[3]);
        if (seen.has(key)) continue;
        seen.add(key);

        lines.push({
          x1: clipped[0],
          y1: clipped[1],
          x2: clipped[2],
          y2: clipped[3],
          thicknessPt: config.thicknessPt,
          opacity: config.opacity,
          colorHex: config.colorHex,
          isMajor: false,
        });
      }
    }
  }

  return lines;
}

export function buildGridGeometry(input: GridConfig): Result<GridGeometry, GridError> {
  const validated = validateGridConfig(input);
  if (!validated.ok) return validated;

  const config = validated.value;
  const dims = getPageDimensions(config.paperSize, config.orientation);
  const marginPt = mmToPt(config.marginMm);
  const spacingPt = mmToPt(config.spacingMm);

  const bounds: GridBounds = {
    xMin: marginPt,
    yMin: marginPt,
    xMax: dims.widthPt - marginPt,
    yMax: dims.heightPt - marginPt,
    widthPt: dims.widthPt - 2 * marginPt,
    heightPt: dims.heightPt - 2 * marginPt,
  };

  let lines: GridLine[] = [];
  let dots: GridDot[] = [];
  let columnCount = 0;
  let rowCount = 0;

  switch (config.pattern) {
    case 'dot': {
      const res = buildDotGrid(bounds, spacingPt, config);
      dots = res.dots;
      columnCount = res.columnCount;
      rowCount = res.rowCount;
      break;
    }
    case 'graph': {
      const res = buildGraphGrid(bounds, spacingPt, config);
      lines = res.lines;
      columnCount = res.columnCount;
      rowCount = res.rowCount;
      break;
    }
    case 'lined': {
      const res = buildLinedGrid(bounds, spacingPt, config);
      lines = res.lines;
      rowCount = res.rowCount;
      break;
    }
    case 'isometric': {
      lines = buildIsometricGrid(bounds, spacingPt, config);
      break;
    }
    case 'hex': {
      lines = buildHexGrid(bounds, spacingPt, config);
      break;
    }
  }

  const majorLineCount = lines.reduce((acc, line) => acc + (line.isMajor ? 1 : 0), 0);

  return {
    ok: true,
    value: {
      config,
      pageWidthMm: dims.widthMm,
      pageHeightMm: dims.heightMm,
      pageWidthPt: dims.widthPt,
      pageHeightPt: dims.heightPt,
      bounds,
      lines,
      dots,
      stats: {
        dotCount: dots.length,
        lineCount: lines.length,
        majorLineCount,
        columnCount,
        rowCount,
        elementCount: dots.length + lines.length,
      },
      filename: buildGridFilename(config),
    },
  };
}
