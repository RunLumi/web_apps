export const PT_PER_INCH = 72;
export const PT_PER_MM = 72 / 25.4;

export const DEMO_ZINE_FILENAME = 'lumi-field-guide-8p.pdf';
export const DEMO_ZINE_PAGE_COUNT = 8;
export const DEMO_PAGE_WIDTH_PT = 396; // 5.5 in (half-letter)
export const DEMO_PAGE_HEIGHT_PT = 612; // 8.5 in (half-letter)

export const MAX_PDF_BYTES = 50 * 1024 * 1024;
export const MIN_MARGIN_MM = 0;
export const MAX_MARGIN_MM = 25;
export const MIN_GUTTER_MM = 0;
export const MAX_GUTTER_MM = 25;
export const MIN_CREEP_MM = 0;
export const MAX_CREEP_MM = 2;
export const MIN_PAGE_COUNT = 1;
export const MAX_PAGE_COUNT = 1000;

export const PAPER_SIZE_IDS = ['letter', 'a4', 'tabloid', 'a3'] as const;
export type PaperSizeId = (typeof PAPER_SIZE_IDS)[number];

export const IMPOSITION_MODE_IDS = ['booklet', 'nup'] as const;
export type ImpositionMode = (typeof IMPOSITION_MODE_IDS)[number];

export const BINDING_DIR_IDS = ['ltr', 'rtl'] as const;
export type BindingDirection = (typeof BINDING_DIR_IDS)[number];

export const PAD_POSITION_IDS = ['back', 'before-back-cover'] as const;
export type PadPosition = (typeof PAD_POSITION_IDS)[number];

export const SIGNATURE_SIZE_OPTIONS = [0, 8, 12, 16, 20, 24, 32] as const;
export type SignatureSizeOption = (typeof SIGNATURE_SIZE_OPTIONS)[number];

export const NUP_OPTIONS = [2, 4, 6, 8, 9] as const;
export type NupCount = (typeof NUP_OPTIONS)[number];

export const FLOW_ORDER_IDS = ['row-major', 'col-major'] as const;
export type FlowOrder = (typeof FLOW_ORDER_IDS)[number];

export type DuplexFlipEdge = 'short' | 'long';
export type SheetOrientation = 'landscape' | 'portrait';

export interface PaperDimension {
  readonly id: PaperSizeId;
  readonly widthPt: number;
  readonly heightPt: number;
  readonly widthMm: number;
  readonly heightMm: number;
}

export const PAPER_DIMENSIONS: Record<PaperSizeId, PaperDimension> = {
  letter: {
    id: 'letter',
    widthPt: 612,
    heightPt: 792,
    widthMm: 215.9,
    heightMm: 279.4,
  },
  a4: {
    id: 'a4',
    widthPt: 595.28,
    heightPt: 841.89,
    widthMm: 210,
    heightMm: 297,
  },
  tabloid: {
    id: 'tabloid',
    widthPt: 792,
    heightPt: 1224,
    widthMm: 279.4,
    heightMm: 431.8,
  },
  a3: {
    id: 'a3',
    widthPt: 841.89,
    heightPt: 1190.55,
    widthMm: 297,
    heightMm: 420,
  },
};

export interface SourceDocumentInfo {
  filename: string;
  pageCount: number;
  widthPt: number;
  heightPt: number;
  isDemo: boolean;
}

export interface ImpositionConfig {
  mode: ImpositionMode;
  paperSize: PaperSizeId;
  bindingDirection: BindingDirection;
  padPosition: PadPosition;
  signatureSize: SignatureSizeOption;
  creepPerSheetMm: number;
  nupCount: NupCount;
  flowOrder: FlowOrder;
  marginMm: number;
  gutterMm: number;
  showFoldLine: boolean;
  showCropMarks: boolean;
  showCellBorders: boolean;
}

export interface PlacedSlot {
  /** 1-based source PDF page number, or null for an automatic blank page */
  pageNumber: number | null;
  row: number;
  col: number;
  /** Top-down cell bounding box on the output sheet (in pt) */
  cellX: number;
  cellY: number;
  cellW: number;
  cellH: number;
  /** Horizontal creep shift applied inside the cell (pt). + shifts right, - shifts left. */
  creepShiftPt: number;
}

export interface SheetSidePlan {
  /** 1-based PDF page index in the exported file */
  outputPageIndex: number;
  /** 1-based physical sheet number */
  sheetNumber: number;
  /** 1-based signature index (booklet mode; 1 in N-up mode) */
  signatureNumber: number;
  /** 0-based nesting index within the signature (0 = outermost sheet) */
  sheetInSignature: number;
  side: 'front' | 'back';
  creepMm: number;
  slots: PlacedSlot[];
}

export interface PhysicalSheetPair {
  sheetNumber: number;
  signatureNumber: number;
  sheetInSignature: number;
  creepMm: number;
  front: SheetSidePlan;
  back: SheetSidePlan | null;
}

export interface ImpositionPlan {
  mode: ImpositionMode;
  paperSize: PaperSizeId;
  sheetOrientation: SheetOrientation;
  duplexFlipEdge: DuplexFlipEdge;
  sheetWidthPt: number;
  sheetHeightPt: number;
  marginPt: number;
  gutterPt: number;
  cols: number;
  rows: number;
  sourcePageCount: number;
  paddedPageCount: number;
  blankPagesAdded: number;
  signatureCount: number;
  sheetsPerSignature: number[];
  physicalSheetCount: number;
  outputPdfPageCount: number;
  totalCreepMm: number;
  maxScalePct: number;
  cellWidthPt: number;
  cellHeightPt: number;
  sides: SheetSidePlan[];
  sheetPairs: PhysicalSheetPair[];
}

export type ValidationIssueCode =
  | 'page_count_range'
  | 'margin_range'
  | 'gutter_range'
  | 'creep_range'
  | 'margins_exceed_sheet'
  | 'invalid_source_size';

export interface ValidationIssue {
  code: ValidationIssueCode;
}

export function mmToPt(mm: number): number {
  return mm * PT_PER_MM;
}

export function ptToMm(pt: number): number {
  return pt / PT_PER_MM;
}

export function ptToIn(pt: number): number {
  return pt / PT_PER_INCH;
}

export function createDefaultConfig(): ImpositionConfig {
  return {
    mode: 'booklet',
    paperSize: 'letter',
    bindingDirection: 'ltr',
    padPosition: 'back',
    signatureSize: 0,
    creepPerSheetMm: 0,
    nupCount: 4,
    flowOrder: 'row-major',
    marginMm: 6,
    gutterMm: 4,
    showFoldLine: true,
    showCropMarks: false,
    showCellBorders: true,
  };
}

export function createDemoSourceInfo(): SourceDocumentInfo {
  return {
    filename: DEMO_ZINE_FILENAME,
    pageCount: DEMO_ZINE_PAGE_COUNT,
    widthPt: DEMO_PAGE_WIDTH_PT,
    heightPt: DEMO_PAGE_HEIGHT_PT,
    isDemo: true,
  };
}

export function getNupGrid(nup: NupCount): {
  cols: number;
  rows: number;
  orientation: SheetOrientation;
} {
  switch (nup) {
    case 2:
      return { cols: 2, rows: 1, orientation: 'landscape' };
    case 4:
      return { cols: 2, rows: 2, orientation: 'portrait' };
    case 6:
      return { cols: 3, rows: 2, orientation: 'landscape' };
    case 8:
      return { cols: 4, rows: 2, orientation: 'landscape' };
    case 9:
      return { cols: 3, rows: 3, orientation: 'portrait' };
  }
}

export function getSheetDimensionsPt(
  paperSize: PaperSizeId,
  orientation: SheetOrientation,
): { widthPt: number; heightPt: number } {
  const dim = PAPER_DIMENSIONS[paperSize];
  const shortSide = Math.min(dim.widthPt, dim.heightPt);
  const longSide = Math.max(dim.widthPt, dim.heightPt);
  return orientation === 'landscape'
    ? { widthPt: longSide, heightPt: shortSide }
    : { widthPt: shortSide, heightPt: longSide };
}

export function getDuplexFlipEdge(orientation: SheetOrientation): DuplexFlipEdge {
  // Landscape 2-up/booklet folds along the vertical (short) axis; portrait flips along the long axis.
  return orientation === 'landscape' ? 'short' : 'long';
}

export function buildLogicalPages(
  sourcePageCount: number,
  padPosition: PadPosition,
  signatureSize: SignatureSizeOption,
): {
  signatures: Array<Array<number | null>>;
  paddedPageCount: number;
  blankPagesAdded: number;
} {
  const safeCount = Math.max(0, Math.floor(sourcePageCount));
  if (safeCount === 0) {
    return { signatures: [], paddedPageCount: 0, blankPagesAdded: 0 };
  }

  const rawPages: Array<number | null> = Array.from({ length: safeCount }, (_, i) => i + 1);
  const totalBlanksNeeded = (4 - (safeCount % 4)) % 4;
  const paddedPages: Array<number | null> = [...rawPages];

  if (totalBlanksNeeded > 0) {
    const blanks: Array<null> = Array.from({ length: totalBlanksNeeded }, () => null);
    if (padPosition === 'before-back-cover' && safeCount >= 2) {
      const backCover = paddedPages.pop()!;
      paddedPages.push(...blanks, backCover);
    } else {
      paddedPages.push(...blanks);
    }
  }

  const paddedPageCount = paddedPages.length;
  const blankPagesAdded = totalBlanksNeeded;

  if (signatureSize === 0 || paddedPageCount <= signatureSize) {
    return {
      signatures: [paddedPages],
      paddedPageCount,
      blankPagesAdded,
    };
  }

  const signatures: Array<Array<number | null>> = [];
  for (let i = 0; i < paddedPageCount; i += signatureSize) {
    const chunk = paddedPages.slice(i, i + signatureSize);
    const chunkRemainder = (4 - (chunk.length % 4)) % 4;
    if (chunkRemainder > 0) {
      chunk.push(...Array.from({ length: chunkRemainder }, () => null));
    }
    signatures.push(chunk);
  }

  const finalPaddedCount = signatures.reduce((acc, sig) => acc + sig.length, 0);
  return {
    signatures,
    paddedPageCount: finalPaddedCount,
    blankPagesAdded: finalPaddedCount - safeCount,
  };
}

function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function computeImpositionPlan(
  source: SourceDocumentInfo,
  config: ImpositionConfig,
): ImpositionPlan {
  const grid =
    config.mode === 'booklet'
      ? { cols: 2, rows: 1, orientation: 'landscape' as SheetOrientation }
      : getNupGrid(config.nupCount);

  const { widthPt: sheetWidthPt, heightPt: sheetHeightPt } = getSheetDimensionsPt(
    config.paperSize,
    grid.orientation,
  );
  const duplexFlipEdge = getDuplexFlipEdge(grid.orientation);

  const marginPt = Math.max(0, mmToPt(config.marginMm));
  const gutterPt = Math.max(0, mmToPt(config.gutterMm));

  const usableW = Math.max(10, sheetWidthPt - marginPt * 2 - gutterPt * (grid.cols - 1));
  const usableH = Math.max(10, sheetHeightPt - marginPt * 2 - gutterPt * (grid.rows - 1));
  const cellWidthPt = usableW / grid.cols;
  const cellHeightPt = usableH / grid.rows;

  const srcW = Math.max(1, source.widthPt);
  const srcH = Math.max(1, source.heightPt);
  const fitScale = Math.min(cellWidthPt / srcW, cellHeightPt / srcH);
  const maxScalePct = roundTo(fitScale * 100, 1);

  const sides: SheetSidePlan[] = [];
  const sheetPairs: PhysicalSheetPair[] = [];

  if (config.mode === 'booklet') {
    const { signatures, paddedPageCount, blankPagesAdded } = buildLogicalPages(
      source.pageCount,
      config.padPosition,
      config.signatureSize,
    );

    let outputPageIndex = 1;
    let sheetNumber = 1;
    let maxCreepMm = 0;
    const sheetsPerSignature: number[] = [];

    signatures.forEach((sigSlots, sigIdx) => {
      const sigSize = sigSlots.length;
      const sheetCount = sigSize / 4;
      sheetsPerSignature.push(sheetCount);

      for (let s = 0; s < sheetCount; s += 1) {
        const creepMm = roundTo(s * Math.max(0, config.creepPerSheetMm), 2);
        if (creepMm > maxCreepMm) maxCreepMm = creepMm;
        const creepPt = mmToPt(creepMm);
        const rightCreepPt = creepPt === 0 ? 0 : -creepPt;

        const outerLow = sigSlots[2 * s];
        const innerLow = sigSlots[2 * s + 1];
        const innerHigh = sigSlots[sigSize - 2 - 2 * s];
        const outerHigh = sigSlots[sigSize - 1 - 2 * s];

        const frontLeft = config.bindingDirection === 'rtl' ? outerLow : outerHigh;
        const frontRight = config.bindingDirection === 'rtl' ? outerHigh : outerLow;
        const backLeft = config.bindingDirection === 'rtl' ? innerHigh : innerLow;
        const backRight = config.bindingDirection === 'rtl' ? innerLow : innerHigh;

        const frontSide: SheetSidePlan = {
          outputPageIndex: outputPageIndex++,
          sheetNumber,
          signatureNumber: sigIdx + 1,
          sheetInSignature: s,
          side: 'front',
          creepMm,
          slots: [
            {
              pageNumber: frontLeft,
              row: 0,
              col: 0,
              cellX: marginPt,
              cellY: marginPt,
              cellW: cellWidthPt,
              cellH: cellHeightPt,
              creepShiftPt: creepPt, // left side shifts right toward spine
            },
            {
              pageNumber: frontRight,
              row: 0,
              col: 1,
              cellX: marginPt + cellWidthPt + gutterPt,
              cellY: marginPt,
              cellW: cellWidthPt,
              cellH: cellHeightPt,
              creepShiftPt: rightCreepPt, // right side shifts left toward spine
            },
          ],
        };

        const backSide: SheetSidePlan = {
          outputPageIndex: outputPageIndex++,
          sheetNumber,
          signatureNumber: sigIdx + 1,
          sheetInSignature: s,
          side: 'back',
          creepMm,
          slots: [
            {
              pageNumber: backLeft,
              row: 0,
              col: 0,
              cellX: marginPt,
              cellY: marginPt,
              cellW: cellWidthPt,
              cellH: cellHeightPt,
              creepShiftPt: creepPt,
            },
            {
              pageNumber: backRight,
              row: 0,
              col: 1,
              cellX: marginPt + cellWidthPt + gutterPt,
              cellY: marginPt,
              cellW: cellWidthPt,
              cellH: cellHeightPt,
              creepShiftPt: rightCreepPt,
            },
          ],
        };

        sides.push(frontSide, backSide);
        sheetPairs.push({
          sheetNumber,
          signatureNumber: sigIdx + 1,
          sheetInSignature: s,
          creepMm,
          front: frontSide,
          back: backSide,
        });
        sheetNumber += 1;
      }
    });

    return {
      mode: 'booklet',
      paperSize: config.paperSize,
      sheetOrientation: grid.orientation,
      duplexFlipEdge,
      sheetWidthPt,
      sheetHeightPt,
      marginPt,
      gutterPt,
      cols: grid.cols,
      rows: grid.rows,
      sourcePageCount: source.pageCount,
      paddedPageCount,
      blankPagesAdded,
      signatureCount: signatures.length,
      sheetsPerSignature,
      physicalSheetCount: sheetPairs.length,
      outputPdfPageCount: sides.length,
      totalCreepMm: roundTo(maxCreepMm, 2),
      maxScalePct,
      cellWidthPt,
      cellHeightPt,
      sides,
      sheetPairs,
    };
  }

  // N-Up Handout Grid Mode
  const perSide = grid.cols * grid.rows;
  const totalSides = Math.max(1, Math.ceil(source.pageCount / perSide));

  for (let sideIdx = 0; sideIdx < totalSides; sideIdx += 1) {
    const startPage = sideIdx * perSide + 1;
    const sheetNumber = Math.floor(sideIdx / 2) + 1;
    const side: 'front' | 'back' = sideIdx % 2 === 0 ? 'front' : 'back';
    const slots: PlacedSlot[] = [];

    for (let slotIdx = 0; slotIdx < perSide; slotIdx += 1) {
      const candidatePage = startPage + slotIdx;
      const pageNumber = candidatePage <= source.pageCount ? candidatePage : null;

      let row: number;
      let rawCol: number;
      if (config.flowOrder === 'col-major') {
        rawCol = Math.floor(slotIdx / grid.rows);
        row = slotIdx % grid.rows;
      } else {
        row = Math.floor(slotIdx / grid.cols);
        rawCol = slotIdx % grid.cols;
      }
      const col = config.bindingDirection === 'rtl' ? grid.cols - 1 - rawCol : rawCol;

      slots.push({
        pageNumber,
        row,
        col,
        cellX: marginPt + col * (cellWidthPt + gutterPt),
        cellY: marginPt + row * (cellHeightPt + gutterPt),
        cellW: cellWidthPt,
        cellH: cellHeightPt,
        creepShiftPt: 0,
      });
    }

    const sidePlan: SheetSidePlan = {
      outputPageIndex: sideIdx + 1,
      sheetNumber,
      signatureNumber: 1,
      sheetInSignature: 0,
      side,
      creepMm: 0,
      slots,
    };
    sides.push(sidePlan);

    if (side === 'front') {
      sheetPairs.push({
        sheetNumber,
        signatureNumber: 1,
        sheetInSignature: 0,
        creepMm: 0,
        front: sidePlan,
        back: null,
      });
    } else {
      const pair = sheetPairs[sheetPairs.length - 1];
      if (pair) pair.back = sidePlan;
    }
  }

  return {
    mode: 'nup',
    paperSize: config.paperSize,
    sheetOrientation: grid.orientation,
    duplexFlipEdge,
    sheetWidthPt,
    sheetHeightPt,
    marginPt,
    gutterPt,
    cols: grid.cols,
    rows: grid.rows,
    sourcePageCount: source.pageCount,
    paddedPageCount: source.pageCount,
    blankPagesAdded: 0,
    signatureCount: 1,
    sheetsPerSignature: [sheetPairs.length],
    physicalSheetCount: sheetPairs.length,
    outputPdfPageCount: sides.length,
    totalCreepMm: 0,
    maxScalePct,
    cellWidthPt,
    cellHeightPt,
    sides,
    sheetPairs,
  };
}

export function validateConfig(
  config: ImpositionConfig,
  source: SourceDocumentInfo,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (
    !Number.isFinite(source.widthPt) ||
    !Number.isFinite(source.heightPt) ||
    source.widthPt <= 0 ||
    source.heightPt <= 0
  ) {
    issues.push({ code: 'invalid_source_size' });
  }

  if (
    !Number.isInteger(source.pageCount) ||
    source.pageCount < MIN_PAGE_COUNT ||
    source.pageCount > MAX_PAGE_COUNT
  ) {
    issues.push({ code: 'page_count_range' });
  }

  if (
    !Number.isFinite(config.marginMm) ||
    config.marginMm < MIN_MARGIN_MM ||
    config.marginMm > MAX_MARGIN_MM
  ) {
    issues.push({ code: 'margin_range' });
  }

  if (
    !Number.isFinite(config.gutterMm) ||
    config.gutterMm < MIN_GUTTER_MM ||
    config.gutterMm > MAX_GUTTER_MM
  ) {
    issues.push({ code: 'gutter_range' });
  }

  if (
    config.mode === 'booklet' &&
    (!Number.isFinite(config.creepPerSheetMm) ||
      config.creepPerSheetMm < MIN_CREEP_MM ||
      config.creepPerSheetMm > MAX_CREEP_MM)
  ) {
    issues.push({ code: 'creep_range' });
  }

  const grid =
    config.mode === 'booklet'
      ? { cols: 2, rows: 1, orientation: 'landscape' as SheetOrientation }
      : getNupGrid(config.nupCount);
  const { widthPt, heightPt } = getSheetDimensionsPt(config.paperSize, grid.orientation);
  const minUsable = 72; // at least 1 in usable cell width and height
  const marginPt = mmToPt(Math.max(0, config.marginMm));
  const gutterPt = mmToPt(Math.max(0, config.gutterMm));

  const cellW = (widthPt - marginPt * 2 - gutterPt * (grid.cols - 1)) / grid.cols;
  const cellH = (heightPt - marginPt * 2 - gutterPt * (grid.rows - 1)) / grid.rows;

  if (cellW < minUsable || cellH < minUsable) {
    issues.push({ code: 'margins_exceed_sheet' });
  }

  return issues;
}

export function formatSpreadLabel(left: number | null, right: number | null, blankLabel = '—'): string {
  const l = left === null ? blankLabel : String(left);
  const r = right === null ? blankLabel : String(right);
  return `[${l} | ${r}]`;
}

export function formatTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  let result = template;
  for (const [key, value] of Object.entries(values)) {
    result = result.replaceAll(`{${key}}`, String(value));
  }
  return result;
}

export function sanitizeOutputBasename(filename: string): string {
  const withoutExt = filename.replace(/\.pdf$/i, '');
  const cleaned = withoutExt
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'booklet';
}

export function sanitizeWinAnsi(input: string): string {
  return input
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}
