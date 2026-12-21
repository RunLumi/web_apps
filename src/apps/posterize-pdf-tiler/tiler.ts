export type PaperSizeId = 'letter' | 'a4' | 'tabloid' | 'a3';
export type OrientationId = 'auto' | 'portrait' | 'landscape';
export type ResolvedOrientation = 'portrait' | 'landscape';
export type SizingMode = 'grid' | 'scale' | 'width';
export type DisplayUnit = 'in' | 'cm';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PaperPreset {
  id: PaperSizeId;
  widthPt: number;
  heightPt: number;
}

export interface SourcePageInfo {
  filename: string;
  pageCount: number;
  selectedPage: number; // 1-based
  widthPt: number;
  heightPt: number;
  isDemo: boolean;
}

export interface TilerConfig {
  sizingMode: SizingMode;
  cols: number;
  rows: number;
  scalePct: number;
  targetWidthIn: number;
  paperSize: PaperSizeId;
  orientation: OrientationId;
  marginIn: number;
  overlapIn: number;
  showCutMarks: boolean;
  showLabels: boolean;
  includeCoverMap: boolean;
  skipBlankTiles: boolean;
  displayUnit: DisplayUnit;
}

export interface CropMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface TileSpec {
  index: number; // 0-based row-major index
  printPageNumber: number | null; // 1-based PDF page number (accounts for cover map & skipped blanks)
  row: number; // 0-based
  col: number; // 0-based
  label: string; // e.g. "R1-C1"
  spanRect: Rect; // printable area covered in assembled top-down pt
  artworkIntersect: Rect | null; // portion of artwork inside this tile's printable box (assembled top-down pt)
  destRectOnSheet: Rect | null; // clipped artwork draw box on sheet (top-down pt)
  fullArtworkOnSheet: Rect; // where the full scaled artwork sits relative to this sheet (top-down pt)
  hasOverlapLeft: boolean;
  hasOverlapRight: boolean;
  hasOverlapTop: boolean;
  hasOverlapBottom: boolean;
  overlapCoveragePct: number; // 0..1 fraction of printable box filled by artwork
  isBlank: boolean;
  skipped: boolean;
  trimLeftOffsetPt: number; // inner seam offset from sheet left when hasOverlapLeft
  trimTopOffsetPt: number; // inner seam offset from sheet top when hasOverlapTop
}

export type ValidationIssueCode =
  | 'grid_range'
  | 'scale_range'
  | 'target_width_range'
  | 'margin_range'
  | 'overlap_range'
  | 'overlap_too_large'
  | 'source_page_range'
  | 'invalid_source_size';

export interface ValidationIssue {
  code: ValidationIssueCode;
  field: string;
}

export type TileWarningCode =
  | 'many_sheets'
  | 'blank_tiles_skipped'
  | 'zero_overlap'
  | 'tiny_margin_cut_marks';

export interface TileWarning {
  code: TileWarningCode;
  count: number;
}

export interface TilePlan {
  sourceWidthPt: number;
  sourceHeightPt: number;
  paperSize: PaperSizeId;
  requestedOrientation: OrientationId;
  resolvedOrientation: ResolvedOrientation;
  sheetWidthPt: number;
  sheetHeightPt: number;
  marginPt: number;
  overlapPt: number;
  printableWidthPt: number;
  printableHeightPt: number;
  stepWidthPt: number;
  stepHeightPt: number;
  cols: number;
  rows: number;
  gridSpanWidthPt: number;
  gridSpanHeightPt: number;
  scaleFactor: number; // e.g., 1.296875
  scalePct: number; // e.g., 129.6875
  artworkRect: Rect; // centered inside gridSpan (assembled top-down pt)
  tiles: TileSpec[];
  totalGridTiles: number;
  activeTileCount: number;
  skippedTileCount: number;
  totalPdfPages: number; // activeTileCount + (includeCoverMap ? 1 : 0)
  paperFillRatio: number; // artworkArea / (activeTileCount * printableArea)
  cropMarks: CropMark[];
  warnings: TileWarning[];
}

export const PT_PER_INCH = 72;
export const PT_PER_MM = 72 / 25.4;
export const PT_PER_CM = 72 / 2.54;

export const PAPER_SIZE_IDS: readonly PaperSizeId[] = ['letter', 'a4', 'tabloid', 'a3'];
export const ORIENTATION_IDS: readonly OrientationId[] = ['auto', 'portrait', 'landscape'];
export const SIZING_MODE_IDS: readonly SizingMode[] = ['grid', 'scale', 'width'];
export const UNIT_IDS: readonly DisplayUnit[] = ['in', 'cm'];

export const PAPER_PRESETS: Record<PaperSizeId, PaperPreset> = {
  letter: { id: 'letter', widthPt: 612, heightPt: 792 }, // 8.5 × 11 in
  a4: { id: 'a4', widthPt: 595.28, heightPt: 841.89 }, // 210 × 297 mm
  tabloid: { id: 'tabloid', widthPt: 792, heightPt: 1224 }, // 11 × 17 in
  a3: { id: 'a3', widthPt: 841.89, heightPt: 1190.55 }, // 297 × 420 mm
};

export const MIN_GRID = 1;
export const MAX_GRID = 6;
export const MIN_SCALE_PCT = 100;
export const MAX_SCALE_PCT = 500;
export const MIN_TARGET_WIDTH_IN = 6;
export const MAX_TARGET_WIDTH_IN = 120;
export const MIN_MARGIN_IN = 0;
export const MAX_MARGIN_IN = 0.75;
export const MIN_OVERLAP_IN = 0;
export const MAX_OVERLAP_IN = 0.75;
export const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MB

export const DEMO_POSTER_FILENAME = 'architectural-blueprint-poster.pdf';
export const DEMO_POSTER_WIDTH_PT = 12 * PT_PER_INCH; // 864 pt (12 in)
export const DEMO_POSTER_HEIGHT_PT = 16 * PT_PER_INCH; // 1152 pt (16 in)

export function inToPt(inches: number): number {
  return inches * PT_PER_INCH;
}

export function ptToIn(pt: number): number {
  return pt / PT_PER_INCH;
}

export function ptToCm(pt: number): number {
  return pt / PT_PER_CM;
}

export function ptToMm(pt: number): number {
  return pt / PT_PER_MM;
}

export function cmToIn(cm: number): number {
  return cm / 2.54;
}

export function inToCm(inches: number): number {
  return inches * 2.54;
}

export function inToMm(inches: number): number {
  return inches * 25.4;
}

export function createDefaultConfig(): TilerConfig {
  return {
    sizingMode: 'grid',
    cols: 2,
    rows: 2,
    scalePct: 200,
    targetWidthIn: 23,
    paperSize: 'letter',
    orientation: 'auto',
    marginIn: 0.25,
    overlapIn: 0.25,
    showCutMarks: true,
    showLabels: true,
    includeCoverMap: true,
    skipBlankTiles: true,
    displayUnit: 'in',
  };
}

export function createDemoSourceInfo(): SourcePageInfo {
  return {
    filename: DEMO_POSTER_FILENAME,
    pageCount: 1,
    selectedPage: 1,
    widthPt: DEMO_POSTER_WIDTH_PT,
    heightPt: DEMO_POSTER_HEIGHT_PT,
    isDemo: true,
  };
}

export function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  );
}

export function sanitizeWinAnsi(text: string): string {
  return text
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u00D7/g, 'x')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
    .trim();
}

export function sanitizeOutputBasename(raw: string, fallback: string): string {
  const withoutExt = raw.replace(/\.pdf$/i, '');
  const cleaned = withoutExt
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

export function getSheetDimensionsPt(
  paperSize: PaperSizeId,
  orientation: ResolvedOrientation,
): { widthPt: number; heightPt: number } {
  const preset = PAPER_PRESETS[paperSize];
  const shortSide = Math.min(preset.widthPt, preset.heightPt);
  const longSide = Math.max(preset.widthPt, preset.heightPt);
  return orientation === 'landscape'
    ? { widthPt: longSide, heightPt: shortSide }
    : { widthPt: shortSide, heightPt: longSide };
}

export function intersectRect(a: Rect, b: Rect): Rect | null {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  const w = x2 - x1;
  const h = y2 - y1;
  if (w <= 0.001 || h <= 0.001) return null;
  return { x: x1, y: y1, w, h };
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function validateConfig(config: TilerConfig, source: SourcePageInfo): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!Number.isFinite(source.widthPt) || !Number.isFinite(source.heightPt) || source.widthPt <= 0 || source.heightPt <= 0) {
    issues.push({ code: 'invalid_source_size', field: 'source' });
  }

  if (
    !Number.isInteger(source.selectedPage) ||
    source.selectedPage < 1 ||
    source.selectedPage > Math.max(1, source.pageCount)
  ) {
    issues.push({ code: 'source_page_range', field: 'selectedPage' });
  }

  if (config.sizingMode === 'grid') {
    if (
      !Number.isInteger(config.cols) ||
      config.cols < MIN_GRID ||
      config.cols > MAX_GRID ||
      !Number.isInteger(config.rows) ||
      config.rows < MIN_GRID ||
      config.rows > MAX_GRID
    ) {
      issues.push({ code: 'grid_range', field: 'grid' });
    }
  } else if (config.sizingMode === 'scale') {
    if (!Number.isFinite(config.scalePct) || config.scalePct < MIN_SCALE_PCT || config.scalePct > MAX_SCALE_PCT) {
      issues.push({ code: 'scale_range', field: 'scalePct' });
    }
  } else {
    if (
      !Number.isFinite(config.targetWidthIn) ||
      config.targetWidthIn < MIN_TARGET_WIDTH_IN ||
      config.targetWidthIn > MAX_TARGET_WIDTH_IN
    ) {
      issues.push({ code: 'target_width_range', field: 'targetWidthIn' });
    }
  }

  if (!Number.isFinite(config.marginIn) || config.marginIn < MIN_MARGIN_IN || config.marginIn > MAX_MARGIN_IN) {
    issues.push({ code: 'margin_range', field: 'marginIn' });
  }

  if (!Number.isFinite(config.overlapIn) || config.overlapIn < MIN_OVERLAP_IN || config.overlapIn > MAX_OVERLAP_IN) {
    issues.push({ code: 'overlap_range', field: 'overlapIn' });
  }

  const preset = PAPER_PRESETS[config.paperSize];
  const minPrintablePt = Math.min(preset.widthPt, preset.heightPt) - 2 * inToPt(clampNumber(config.marginIn, MIN_MARGIN_IN, MAX_MARGIN_IN));
  if (Number.isFinite(config.overlapIn) && inToPt(config.overlapIn) >= minPrintablePt * 0.5) {
    issues.push({ code: 'overlap_too_large', field: 'overlapIn' });
  }

  return issues;
}

/**
 * Generates corner L-shaped scissor crop marks around the printable box on each sheet.
 * Coordinates are in top-down sheet space (origin at top-left of the paper sheet).
 */
export function computeCropMarks(sheetW: number, sheetH: number, marginPt: number): CropMark[] {
  const left = marginPt;
  const top = marginPt;
  const right = sheetW - marginPt;
  const bottom = sheetH - marginPt;

  if (marginPt >= 8) {
    // Classic print-shop crop marks extending outward into the printer margin with a 2 pt gap
    const gap = Math.min(3, marginPt * 0.2);
    const arm = Math.min(14, Math.max(4, marginPt - gap - 1));
    return [
      // Top-left
      { x1: left - gap - arm, y1: top, x2: left - gap, y2: top },
      { x1: left, y1: top - gap - arm, x2: left, y2: top - gap },
      // Top-right
      { x1: right + gap, y1: top, x2: right + gap + arm, y2: top },
      { x1: right, y1: top - gap - arm, x2: right, y2: top - gap },
      // Bottom-left
      { x1: left - gap - arm, y1: bottom, x2: left - gap, y2: bottom },
      { x1: left, y1: bottom + gap, x2: left, y2: bottom + gap + arm },
      // Bottom-right
      { x1: right + gap, y1: bottom, x2: right + gap + arm, y2: bottom },
      { x1: right, y1: bottom + gap, x2: right, y2: bottom + gap + arm },
    ];
  }

  // Borderless / tiny-margin fallback: subtle inward registration ticks at the 4 corners
  const arm = 10;
  return [
    { x1: left, y1: top, x2: left + arm, y2: top },
    { x1: left, y1: top, x2: left, y2: top + arm },
    { x1: right - arm, y1: top, x2: right, y2: top },
    { x1: right, y1: top, x2: right, y2: top + arm },
    { x1: left, y1: bottom, x2: left + arm, y2: bottom },
    { x1: left, y1: bottom - arm, x2: left, y2: bottom },
    { x1: right - arm, y1: bottom, x2: right, y2: bottom },
    { x1: right, y1: bottom - arm, x2: right, y2: bottom },
  ];
}

function solveGridCount(targetPt: number, printablePt: number, overlapPt: number): number {
  const stepPt = printablePt - overlapPt;
  if (stepPt <= 0.1) return MAX_GRID;
  if (targetPt <= printablePt + 0.01) return 1;
  // Total span for n tiles is n * printable - (n - 1) * overlap = n * step + overlap
  return Math.max(1, Math.ceil((targetPt - overlapPt - 0.01) / stepPt));
}

function evaluateOrientationPlan(
  sourceWidthPt: number,
  sourceHeightPt: number,
  config: TilerConfig,
  orientation: ResolvedOrientation,
): TilePlan {
  const safeSrcW = Math.max(1, Number.isFinite(sourceWidthPt) ? sourceWidthPt : DEMO_POSTER_WIDTH_PT);
  const safeSrcH = Math.max(1, Number.isFinite(sourceHeightPt) ? sourceHeightPt : DEMO_POSTER_HEIGHT_PT);

  const { widthPt: sheetWidthPt, heightPt: sheetHeightPt } = getSheetDimensionsPt(
    config.paperSize,
    orientation,
  );

  const marginPt = inToPt(clampNumber(config.marginIn, MIN_MARGIN_IN, MAX_MARGIN_IN));
  const rawOverlapPt = inToPt(clampNumber(config.overlapIn, MIN_OVERLAP_IN, MAX_OVERLAP_IN));
  const printableWidthPt = Math.max(1, sheetWidthPt - 2 * marginPt);
  const printableHeightPt = Math.max(1, sheetHeightPt - 2 * marginPt);
  const overlapPt = Math.min(rawOverlapPt, Math.min(printableWidthPt, printableHeightPt) * 0.45);
  const stepWidthPt = Math.max(1, printableWidthPt - overlapPt);
  const stepHeightPt = Math.max(1, printableHeightPt - overlapPt);

  let cols: number;
  let rows: number;
  let scaleFactor: number;

  if (config.sizingMode === 'grid') {
    cols = Math.round(clampNumber(config.cols, MIN_GRID, MAX_GRID));
    rows = Math.round(clampNumber(config.rows, MIN_GRID, MAX_GRID));
    const spanW = cols * printableWidthPt - (cols - 1) * overlapPt;
    const spanH = rows * printableHeightPt - (rows - 1) * overlapPt;
    scaleFactor = Math.min(spanW / safeSrcW, spanH / safeSrcH);
  } else if (config.sizingMode === 'scale') {
    const pct = clampNumber(config.scalePct, MIN_SCALE_PCT, MAX_SCALE_PCT);
    scaleFactor = pct / 100;
    const artW = safeSrcW * scaleFactor;
    const artH = safeSrcH * scaleFactor;
    cols = solveGridCount(artW, printableWidthPt, overlapPt);
    rows = solveGridCount(artH, printableHeightPt, overlapPt);
  } else {
    const targetW = inToPt(clampNumber(config.targetWidthIn, MIN_TARGET_WIDTH_IN, MAX_TARGET_WIDTH_IN));
    scaleFactor = targetW / safeSrcW;
    const artH = safeSrcH * scaleFactor;
    cols = solveGridCount(targetW, printableWidthPt, overlapPt);
    rows = solveGridCount(artH, printableHeightPt, overlapPt);
  }

  const gridSpanWidthPt = cols * printableWidthPt - (cols - 1) * overlapPt;
  const gridSpanHeightPt = rows * printableHeightPt - (rows - 1) * overlapPt;
  const artworkWidthPt = safeSrcW * scaleFactor;
  const artworkHeightPt = safeSrcH * scaleFactor;
  const artworkRect: Rect = {
    x: (gridSpanWidthPt - artworkWidthPt) / 2,
    y: (gridSpanHeightPt - artworkHeightPt) / 2,
    w: artworkWidthPt,
    h: artworkHeightPt,
  };

  const tiles: TileSpec[] = [];
  let activeTileCount = 0;
  let skippedTileCount = 0;
  const nextPageStart = config.includeCoverMap ? 2 : 1;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const spanX = col * stepWidthPt;
      const spanY = row * stepHeightPt;
      const spanRect: Rect = {
        x: spanX,
        y: spanY,
        w: printableWidthPt,
        h: printableHeightPt,
      };
      const intersect = intersectRect(spanRect, artworkRect);
      const isBlank = intersect === null || intersect.w <= 0.1 || intersect.h <= 0.1;
      const skipped = config.skipBlankTiles && isBlank;

      const destRectOnSheet: Rect | null = intersect
        ? {
            x: marginPt + (intersect.x - spanX),
            y: marginPt + (intersect.y - spanY),
            w: intersect.w,
            h: intersect.h,
          }
        : null;

      const fullArtworkOnSheet: Rect = {
        x: marginPt + (artworkRect.x - spanX),
        y: marginPt + (artworkRect.y - spanY),
        w: artworkRect.w,
        h: artworkRect.h,
      };

      const coverage = intersect
        ? (intersect.w * intersect.h) / (printableWidthPt * printableHeightPt)
        : 0;

      const hasOverlapLeft = col > 0 && overlapPt > 0;
      const hasOverlapRight = col < cols - 1 && overlapPt > 0;
      const hasOverlapTop = row > 0 && overlapPt > 0;
      const hasOverlapBottom = row < rows - 1 && overlapPt > 0;

      const printPageNumber = skipped ? null : nextPageStart + activeTileCount;
      if (skipped) {
        skippedTileCount += 1;
      } else {
        activeTileCount += 1;
      }

      tiles.push({
        index: row * cols + col,
        printPageNumber,
        row,
        col,
        label: `R${row + 1}-C${col + 1}`,
        spanRect,
        artworkIntersect: intersect,
        destRectOnSheet,
        fullArtworkOnSheet,
        hasOverlapLeft,
        hasOverlapRight,
        hasOverlapTop,
        hasOverlapBottom,
        overlapCoveragePct: coverage,
        isBlank,
        skipped,
        trimLeftOffsetPt: hasOverlapLeft ? marginPt + overlapPt : marginPt,
        trimTopOffsetPt: hasOverlapTop ? marginPt + overlapPt : marginPt,
      });
    }
  }

  const totalGridTiles = cols * rows;
  const totalPdfPages = activeTileCount + (config.includeCoverMap ? 1 : 0);
  const paperFillRatio =
    activeTileCount > 0
      ? Math.min(1, (artworkWidthPt * artworkHeightPt) / (activeTileCount * printableWidthPt * printableHeightPt))
      : 0;

  const warnings: TileWarning[] = [];
  if (activeTileCount > 20) {
    warnings.push({ code: 'many_sheets', count: activeTileCount });
  }
  if (skippedTileCount > 0) {
    warnings.push({ code: 'blank_tiles_skipped', count: skippedTileCount });
  }
  if (overlapPt === 0 && totalGridTiles > 1) {
    warnings.push({ code: 'zero_overlap', count: totalGridTiles });
  }
  if (config.showCutMarks && marginPt < 8) {
    warnings.push({ code: 'tiny_margin_cut_marks', count: 1 });
  }

  return {
    sourceWidthPt: safeSrcW,
    sourceHeightPt: safeSrcH,
    paperSize: config.paperSize,
    requestedOrientation: config.orientation,
    resolvedOrientation: orientation,
    sheetWidthPt,
    sheetHeightPt,
    marginPt,
    overlapPt,
    printableWidthPt,
    printableHeightPt,
    stepWidthPt,
    stepHeightPt,
    cols,
    rows,
    gridSpanWidthPt,
    gridSpanHeightPt,
    scaleFactor,
    scalePct: scaleFactor * 100,
    artworkRect,
    tiles,
    totalGridTiles,
    activeTileCount,
    skippedTileCount,
    totalPdfPages,
    paperFillRatio,
    cropMarks: computeCropMarks(sheetWidthPt, sheetHeightPt, marginPt),
    warnings,
  };
}

export function computeTilePlan(source: SourcePageInfo, config: TilerConfig): TilePlan {
  if (config.orientation === 'portrait' || config.orientation === 'landscape') {
    return evaluateOrientationPlan(source.widthPt, source.heightPt, config, config.orientation);
  }

  const portrait = evaluateOrientationPlan(source.widthPt, source.heightPt, config, 'portrait');
  const landscape = evaluateOrientationPlan(source.widthPt, source.heightPt, config, 'landscape');

  if (config.sizingMode === 'grid') {
    // In fixed grid mode, choose whichever orientation maximizes artwork scale (least wasted paper).
    return landscape.scaleFactor > portrait.scaleFactor + 0.0005 ? landscape : portrait;
  }

  // In scale or target-width mode, minimize total grid sheets, then active sheets, then total grid area.
  if (landscape.totalGridTiles !== portrait.totalGridTiles) {
    return landscape.totalGridTiles < portrait.totalGridTiles ? landscape : portrait;
  }
  if (landscape.activeTileCount !== portrait.activeTileCount) {
    return landscape.activeTileCount < portrait.activeTileCount ? landscape : portrait;
  }
  const landscapeArea = landscape.gridSpanWidthPt * landscape.gridSpanHeightPt;
  const portraitArea = portrait.gridSpanWidthPt * portrait.gridSpanHeightPt;
  return landscapeArea < portraitArea - 1 ? landscape : portrait;
}
