export type PaperSizeId = 'a4' | 'letter' | 'legal' | 'tabloid';
export type Orientation = 'portrait' | 'landscape';
export type SheetTemplateId =
  | 'treble'
  | 'bass'
  | 'grand'
  | 'guitar-tab'
  | 'notation-tab'
  | 'bass-tab'
  | 'drum'
  | 'chord-grid';
export type BarlineCount = 0 | 2 | 4 | 8;
export type ChordStripCount = 0 | 4 | 6 | 8;
export type StavesMode = 'auto' | 'manual';
export type InkPresetId = 'black' | 'standard' | 'draft' | 'blueprint';

export const PT_PER_MM = 72 / 25.4;

export const MIN_LINE_GAP_MM = 1.4;
export const MAX_LINE_GAP_MM = 4.0;
export const MIN_SYSTEM_GAP_MM = 4.0;
export const MAX_SYSTEM_GAP_MM = 24.0;
export const MIN_MARGIN_MM = 8;
export const MAX_MARGIN_MM = 30;
export const MIN_STAVES_PER_PAGE = 4;
export const MAX_STAVES_PER_PAGE = 14;
export const MIN_PAGES = 1;
export const MAX_PAGES = 20;
export const MIN_LINE_WEIGHT_PT = 0.35;
export const MAX_LINE_WEIGHT_PT = 1.2;
export const MAX_TITLE_LENGTH = 100;
export const MAX_COMPOSER_LENGTH = 80;
export const MAX_META_LENGTH = 24;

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

export interface InkStyle {
  id: InkPresetId;
  hex: string;
  rgb: { r: number; g: number; b: number };
  defaultWeightPt: number;
}

export const INK_PRESETS: Readonly<Record<InkPresetId, InkStyle>> = {
  black: {
    id: 'black',
    hex: '#000000',
    rgb: { r: 0, g: 0, b: 0 },
    defaultWeightPt: 0.65,
  },
  standard: {
    id: 'standard',
    hex: '#262626',
    rgb: { r: 0.149, g: 0.149, b: 0.149 },
    defaultWeightPt: 0.55,
  },
  draft: {
    id: 'draft',
    hex: '#8a8a8a',
    rgb: { r: 0.541, g: 0.541, b: 0.541 },
    defaultWeightPt: 0.45,
  },
  blueprint: {
    id: 'blueprint',
    hex: '#3b5978',
    rgb: { r: 0.231, g: 0.349, b: 0.471 },
    defaultWeightPt: 0.55,
  },
};

export const SHEET_TEMPLATE_IDS: readonly SheetTemplateId[] = [
  'treble',
  'bass',
  'grand',
  'guitar-tab',
  'notation-tab',
  'bass-tab',
  'drum',
  'chord-grid',
];

export const BARLINE_OPTIONS: readonly BarlineCount[] = [0, 2, 4, 8];
export const CHORD_STRIP_OPTIONS: readonly ChordStripCount[] = [0, 4, 6, 8];

export interface SheetConfig {
  template: SheetTemplateId;
  paper: PaperSizeId;
  orientation: Orientation;
  stavesMode: StavesMode;
  manualStavesPerPage: number;
  lineGapMm: number;
  systemGapMm: number;
  barlinesPerStaff: BarlineCount;
  inkPreset: InkPresetId;
  lineWeightPt: number;
  marginTopMm: number;
  marginBottomMm: number;
  marginSideMm: number;
  showHeader: boolean;
  title: string;
  composer: string;
  tempo: string;
  keySignature: string;
  timeSignature: string;
  showClef: boolean;
  chordBoxCount: ChordStripCount;
  chordRowAllPages: boolean;
  pageCount: number;
  showPageNumbers: boolean;
}

export const DEFAULT_SHEET_CONFIG: SheetConfig = {
  template: 'guitar-tab',
  paper: 'a4',
  orientation: 'portrait',
  stavesMode: 'auto',
  manualStavesPerPage: 8,
  lineGapMm: 2.4,
  systemGapMm: 10,
  barlinesPerStaff: 4,
  inkPreset: 'standard',
  lineWeightPt: 0.55,
  marginTopMm: 16,
  marginBottomMm: 16,
  marginSideMm: 14,
  showHeader: true,
  title: '',
  composer: '',
  tempo: '',
  keySignature: '',
  timeSignature: '',
  showClef: true,
  chordBoxCount: 6,
  chordRowAllPages: false,
  pageCount: 1,
  showPageNumbers: true,
};

export interface StaffBand {
  kind: 'treble' | 'bass' | 'tab6' | 'tab4' | 'drum';
  topY: number;
  bottomY: number;
  lineGapPt: number;
  lineYs: number[];
}

export interface ChordBoxRect {
  x: number;
  y: number;
  width: number;
  height: number;
  labelLineY: number;
  nutY: number;
  stringCount: number;
  fretCount: number;
  stringSpacing: number;
  fretSpacing: number;
}

export interface SystemLayout {
  index: number;
  topY: number;
  bottomY: number;
  xStart: number;
  xEnd: number;
  hasBrace: boolean;
  hasLeftBar: boolean;
  hasRightBar: boolean;
  bands: StaffBand[];
  chordBoxes: ChordBoxRect[];
  barlineXs: number[];
  clefAreaWidth: number;
}

export interface HeaderLayout {
  topY: number;
  bottomY: number;
  titleY: number;
  metaY: number;
  dividerY: number;
  centerX: number;
  leftX: number;
  rightX: number;
}

export interface PageLayout {
  pageNumber: number;
  pageWidth: number;
  pageHeight: number;
  marginTopPt: number;
  marginBottomPt: number;
  marginSidePt: number;
  contentLeft: number;
  contentRight: number;
  contentWidth: number;
  printableTop: number;
  printableBottom: number;
  printableHeight: number;
  header: HeaderLayout | null;
  chordStrip: ChordBoxRect[];
  systems: SystemLayout[];
  systemHeightPt: number;
  systemGapPt: number;
  effectiveLineGapPt: number;
  requestedSystems: number;
  autoFitSystems: number;
  isCramped: boolean;
  overflowPt: number;
  footerY: number | null;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function mmToPt(mm: number): number {
  return mm * PT_PER_MM;
}

export function ptToMm(pt: number): number {
  return pt / PT_PER_MM;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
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

export function computeChordRowGeometry(
  leftX: number,
  width: number,
  topY: number,
  count: number,
  maxBoxWidth = 58,
  stringCount = 6,
  fretCount = 5,
): { boxes: ChordBoxRect[]; totalHeight: number } {
  if (count <= 0) return { boxes: [], totalHeight: 0 };

  const minGap = 10;
  const maxWidthBySpan = (width - minGap * (count - 1)) / count;
  const boxWidth = clamp(Math.min(maxBoxWidth, maxWidthBySpan), 28, 72);
  const gap = count > 1 ? Math.max(minGap, (width - boxWidth * count) / (count - 1)) : 0;
  const actualRowWidth = boxWidth * count + gap * (count - 1);
  const startX = leftX + Math.max(0, (width - actualRowWidth) / 2);

  const stringSpacing = boxWidth / (stringCount - 1);
  const fretSpacing = clamp(stringSpacing * 1.15, 7.5, 14);
  const boxHeight = fretSpacing * fretCount;
  const labelOffset = 14;
  const nutY = topY + labelOffset;
  const totalHeight = labelOffset + boxHeight + 4;

  const boxes: ChordBoxRect[] = [];
  for (let i = 0; i < count; i += 1) {
    boxes.push({
      x: round2(startX + i * (boxWidth + gap)),
      y: round2(nutY),
      width: round2(boxWidth),
      height: round2(boxHeight),
      labelLineY: round2(topY + 3),
      nutY: round2(nutY),
      stringCount,
      fretCount,
      stringSpacing: round2(stringSpacing),
      fretSpacing: round2(fretSpacing),
    });
  }

  return { boxes, totalHeight: round2(totalHeight) };
}

export function computeBarlinePositions(
  xStart: number,
  xEnd: number,
  clefAreaWidth: number,
  measures: BarlineCount,
): number[] {
  if (measures <= 0) return [];
  const start = xStart + clefAreaWidth;
  const usable = xEnd - start;
  if (usable <= 20) return [];

  // Internal barlines divide the writing span into `measures` equal bars.
  const xs: number[] = [];
  for (let i = 1; i < measures; i += 1) {
    xs.push(round2(start + (usable * i) / measures));
  }
  return xs;
}

export function getTemplateBandSpecs(
  template: SheetTemplateId,
  lineGapPt: number,
): {
  bands: { kind: StaffBand['kind']; lines: number; gapMultiplier: number }[];
  interBandGapPt: number;
  hasBrace: boolean;
  hasLeftBar: boolean;
  hasRightBar: boolean;
} {
  switch (template) {
    case 'treble':
      return {
        bands: [{ kind: 'treble', lines: 5, gapMultiplier: 1 }],
        interBandGapPt: 0,
        hasBrace: false,
        hasLeftBar: true,
        hasRightBar: true,
      };
    case 'bass':
      return {
        bands: [{ kind: 'bass', lines: 5, gapMultiplier: 1 }],
        interBandGapPt: 0,
        hasBrace: false,
        hasLeftBar: true,
        hasRightBar: true,
      };
    case 'grand':
      return {
        bands: [
          { kind: 'treble', lines: 5, gapMultiplier: 1 },
          { kind: 'bass', lines: 5, gapMultiplier: 1 },
        ],
        interBandGapPt: Math.max(18, lineGapPt * 4.5),
        hasBrace: true,
        hasLeftBar: true,
        hasRightBar: true,
      };
    case 'guitar-tab':
      return {
        bands: [{ kind: 'tab6', lines: 6, gapMultiplier: 1.15 }],
        interBandGapPt: 0,
        hasBrace: false,
        hasLeftBar: true,
        hasRightBar: true,
      };
    case 'notation-tab':
      return {
        bands: [
          { kind: 'treble', lines: 5, gapMultiplier: 1 },
          { kind: 'tab6', lines: 6, gapMultiplier: 1.1 },
        ],
        interBandGapPt: Math.max(16, lineGapPt * 3.8),
        hasBrace: false,
        hasLeftBar: true,
        hasRightBar: true,
      };
    case 'bass-tab':
      return {
        bands: [{ kind: 'tab4', lines: 4, gapMultiplier: 1.25 }],
        interBandGapPt: 0,
        hasBrace: false,
        hasLeftBar: true,
        hasRightBar: true,
      };
    case 'drum':
      return {
        bands: [{ kind: 'drum', lines: 5, gapMultiplier: 1 }],
        interBandGapPt: 0,
        hasBrace: false,
        hasLeftBar: true,
        hasRightBar: true,
      };
    case 'chord-grid':
      return {
        bands: [],
        interBandGapPt: 0,
        hasBrace: false,
        hasLeftBar: false,
        hasRightBar: false,
      };
  }
}

export function computeSystemHeightPt(
  template: SheetTemplateId,
  lineGapPt: number,
  contentWidth: number,
): number {
  if (template === 'chord-grid') {
    const cols = computeChordGridColumns(contentWidth);
    return computeChordRowGeometry(0, contentWidth, 0, cols, 62, 6, 5).totalHeight;
  }
  const spec = getTemplateBandSpecs(template, lineGapPt);
  let total = 0;
  for (let i = 0; i < spec.bands.length; i += 1) {
    const b = spec.bands[i];
    total += (b.lines - 1) * lineGapPt * b.gapMultiplier;
    if (i < spec.bands.length - 1) {
      total += spec.interBandGapPt;
    }
  }
  return round2(total);
}

export function computeChordGridColumns(contentWidth: number): number {
  if (contentWidth >= 900) return 10;
  if (contentWidth >= 760) return 9;
  if (contentWidth >= 660) return 8;
  if (contentWidth >= 560) return 7;
  if (contentWidth >= 460) return 6;
  return 5;
}

export function getClefAreaWidth(template: SheetTemplateId, showClef: boolean, lineGapPt: number): number {
  if (!showClef || template === 'chord-grid') return 0;
  if (template === 'guitar-tab' || template === 'bass-tab') {
    return round2(Math.max(22, lineGapPt * 3.8));
  }
  if (template === 'drum') {
    return round2(Math.max(22, lineGapPt * 3.6));
  }
  if (template === 'grand' || template === 'notation-tab') {
    return round2(Math.max(30, lineGapPt * 4.8));
  }
  return round2(Math.max(28, lineGapPt * 4.4));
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
    .replace(/\u2669/g, 'Q')
    .replace(/\u266A/g, '8th')
    .replace(/\u266B/g, '8th')
    .replace(/\u266D/g, 'b')
    .replace(/\u266F/g, '#')
    .replace(/\u266E/g, '')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00B7/g, '.')
    .normalize('NFD')
    .replace(/\p{M}/gu, '');

  let out = '';
  for (let i = 0; i < mapped.length; i += 1) {
    const code = mapped.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7e) {
      out += mapped[i];
    } else if (code >= 0xa0 && code <= 0xff) {
      out += mapped[i];
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function sanitizeOutputFilename(rawTitle: string, template: SheetTemplateId): string {
  const base = sanitizeWinAnsi(rawTitle || template)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || template}-sheet.pdf`;
}

export function validateSheetConfig(config: SheetConfig): {
  lineGapMm: number;
  systemGapMm: number;
  marginTopMm: number;
  marginBottomMm: number;
  marginSideMm: number;
  manualStavesPerPage: number;
  pageCount: number;
  lineWeightPt: number;
} {
  return {
    lineGapMm: round2(clamp(config.lineGapMm, MIN_LINE_GAP_MM, MAX_LINE_GAP_MM)),
    systemGapMm: round2(clamp(config.systemGapMm, MIN_SYSTEM_GAP_MM, MAX_SYSTEM_GAP_MM)),
    marginTopMm: round2(clamp(config.marginTopMm, MIN_MARGIN_MM, MAX_MARGIN_MM)),
    marginBottomMm: round2(clamp(config.marginBottomMm, MIN_MARGIN_MM, MAX_MARGIN_MM)),
    marginSideMm: round2(clamp(config.marginSideMm, MIN_MARGIN_MM, MAX_MARGIN_MM)),
    manualStavesPerPage: Math.round(
      clamp(config.manualStavesPerPage, MIN_STAVES_PER_PAGE, MAX_STAVES_PER_PAGE),
    ),
    pageCount: Math.round(clamp(config.pageCount, MIN_PAGES, MAX_PAGES)),
    lineWeightPt: round2(clamp(config.lineWeightPt, MIN_LINE_WEIGHT_PT, MAX_LINE_WEIGHT_PT)),
  };
}

export function buildPageLayout(config: SheetConfig, pageNumber = 1): PageLayout {
  const safe = validateSheetConfig(config);
  const paper = getPaperDimensions(config.paper, config.orientation);
  const marginTopPt = round2(mmToPt(safe.marginTopMm));
  const marginBottomPt = round2(mmToPt(safe.marginBottomMm));
  const marginSidePt = round2(mmToPt(safe.marginSideMm));

  const contentLeft = marginSidePt;
  const contentRight = round2(paper.widthPt - marginSidePt);
  const contentWidth = round2(Math.max(80, contentRight - contentLeft));

  const printableTop = marginTopPt;
  const printableBottom = round2(paper.heightPt - marginBottomPt);

  const hasFooter = config.showPageNumbers && safe.pageCount > 1;
  const footerReserve = hasFooter ? 16 : 0;
  const footerY = hasFooter ? round2(paper.heightPt - marginBottomPt + 10) : null;

  let cursorY = printableTop;

  // Header on page 1 (or compact running title if multi-page; here full header on page 1 keeps sheets authentic).
  let header: HeaderLayout | null = null;
  if (config.showHeader && pageNumber === 1) {
    const hasMetaRow = Boolean(
      config.composer.trim() ||
        config.tempo.trim() ||
        config.keySignature.trim() ||
        config.timeSignature.trim(),
    );
    const headerHeight = hasMetaRow ? 48 : 34;
    header = {
      topY: round2(cursorY),
      bottomY: round2(cursorY + headerHeight),
      titleY: round2(cursorY + 16),
      metaY: round2(cursorY + 34),
      dividerY: round2(cursorY + headerHeight - 4),
      centerX: round2(paper.widthPt / 2),
      leftX: contentLeft,
      rightX: contentRight,
    };
    cursorY += headerHeight + 12;
  }

  // Optional blank chord box strip at top (only for non-chord-grid templates)
  let chordStrip: ChordBoxRect[] = [];
  const showChordStrip =
    config.template !== 'chord-grid' &&
    config.chordBoxCount > 0 &&
    (config.chordRowAllPages || pageNumber === 1);
  if (showChordStrip) {
    const strip = computeChordRowGeometry(
      contentLeft,
      contentWidth,
      cursorY,
      config.chordBoxCount,
      54,
      6,
      5,
    );
    chordStrip = strip.boxes;
    cursorY += strip.totalHeight + 14;
  }

  const stavesTopY = round2(cursorY);
  const stavesBottomY = round2(Math.max(stavesTopY + 30, printableBottom - footerReserve));
  const printableHeight = round2(stavesBottomY - stavesTopY);

  const lineGapPt = round2(mmToPt(safe.lineGapMm));
  const requestedSystemGapPt = round2(mmToPt(safe.systemGapMm));
  const systemHeightPt = computeSystemHeightPt(config.template, lineGapPt, contentWidth);

  const autoFitSystems = Math.max(
    1,
    Math.floor((printableHeight + requestedSystemGapPt) / (systemHeightPt + requestedSystemGapPt)),
  );

  const requestedSystems =
    config.stavesMode === 'auto' ? autoFitSystems : safe.manualStavesPerPage;

  let systemGapPt = requestedSystemGapPt;
  let isCramped = false;
  let overflowPt = 0;

  if (requestedSystems > 1) {
    const requiredWithRequestedGap =
      requestedSystems * systemHeightPt + (requestedSystems - 1) * requestedSystemGapPt;
    if (config.stavesMode === 'auto') {
      // Distribute leftover vertical space gracefully when auto-fitting.
      const spare = Math.max(0, printableHeight - requiredWithRequestedGap);
      systemGapPt = round2(requestedSystemGapPt + spare / (requestedSystems - 1));
    } else if (requiredWithRequestedGap > printableHeight) {
      isCramped = true;
      const availableForGaps = printableHeight - requestedSystems * systemHeightPt;
      if (availableForGaps >= (requestedSystems - 1) * 4) {
        systemGapPt = round2(availableForGaps / (requestedSystems - 1));
      } else {
        systemGapPt = 4;
        const minTotal = requestedSystems * systemHeightPt + (requestedSystems - 1) * 4;
        overflowPt = round2(minTotal - printableHeight);
      }
    } else {
      systemGapPt = requestedSystemGapPt;
    }
  } else if (systemHeightPt > printableHeight) {
    isCramped = true;
    overflowPt = round2(systemHeightPt - printableHeight);
  }

  const braceOffset = config.template === 'grand' ? 12 : 0;
  const xStart = round2(contentLeft + braceOffset);
  const xEnd = contentRight;
  const clefAreaWidth = getClefAreaWidth(config.template, config.showClef, lineGapPt);
  const barlineXs =
    config.template === 'chord-grid'
      ? []
      : computeBarlinePositions(xStart, xEnd, clefAreaWidth, config.barlinesPerStaff);

  const bandSpecs = getTemplateBandSpecs(config.template, lineGapPt);
  const systems: SystemLayout[] = [];
  const gridCols = config.template === 'chord-grid' ? computeChordGridColumns(contentWidth) : 0;

  for (let i = 0; i < requestedSystems; i += 1) {
    const sysTop = round2(stavesTopY + i * (systemHeightPt + systemGapPt));
    const sysBottom = round2(sysTop + systemHeightPt);

    if (config.template === 'chord-grid') {
      const row = computeChordRowGeometry(contentLeft, contentWidth, sysTop, gridCols, 62, 6, 5);
      systems.push({
        index: i,
        topY: sysTop,
        bottomY: sysBottom,
        xStart: contentLeft,
        xEnd: contentRight,
        hasBrace: false,
        hasLeftBar: false,
        hasRightBar: false,
        bands: [],
        chordBoxes: row.boxes,
        barlineXs: [],
        clefAreaWidth: 0,
      });
      continue;
    }

    const bands: StaffBand[] = [];
    let bandY = sysTop;
    for (let b = 0; b < bandSpecs.bands.length; b += 1) {
      const spec = bandSpecs.bands[b];
      const gap = round2(lineGapPt * spec.gapMultiplier);
      const lineYs: number[] = [];
      for (let l = 0; l < spec.lines; l += 1) {
        lineYs.push(round2(bandY + l * gap));
      }
      const bandBottom = lineYs[lineYs.length - 1] ?? bandY;
      bands.push({
        kind: spec.kind,
        topY: round2(bandY),
        bottomY: round2(bandBottom),
        lineGapPt: gap,
        lineYs,
      });
      bandY = bandBottom + bandSpecs.interBandGapPt;
    }

    systems.push({
      index: i,
      topY: sysTop,
      bottomY: sysBottom,
      xStart,
      xEnd,
      hasBrace: bandSpecs.hasBrace,
      hasLeftBar: bandSpecs.hasLeftBar,
      hasRightBar: bandSpecs.hasRightBar,
      bands,
      chordBoxes: [],
      barlineXs,
      clefAreaWidth,
    });
  }

  return {
    pageNumber,
    pageWidth: paper.widthPt,
    pageHeight: paper.heightPt,
    marginTopPt,
    marginBottomPt,
    marginSidePt,
    contentLeft,
    contentRight,
    contentWidth,
    printableTop: stavesTopY,
    printableBottom: stavesBottomY,
    printableHeight,
    header,
    chordStrip,
    systems,
    systemHeightPt,
    systemGapPt,
    effectiveLineGapPt: lineGapPt,
    requestedSystems,
    autoFitSystems,
    isCramped,
    overflowPt,
    footerY,
  };
}

/**
 * Pure SVG path builder for the Grand Staff curly brace (y-down coords).
 * Fits cleanly between topY and bottomY to the left of barX.
 */
export function buildBraceSvgPath(barX: number, topY: number, bottomY: number): string {
  const midY = (topY + bottomY) / 2;
  const h = bottomY - topY;
  const w = clamp(h * 0.11, 8, 12);
  const tipX = barX - w - 1;
  const rightX = barX - 2.5;
  const ctrlX = barX - w * 0.72;

  return [
    `M ${round2(rightX)} ${round2(topY)}`,
    `C ${round2(ctrlX)} ${round2(topY + h * 0.04)}, ${round2(rightX - 1)} ${round2(midY - h * 0.12)}, ${round2(tipX)} ${round2(midY)}`,
    `C ${round2(rightX - 1)} ${round2(midY + h * 0.12)}, ${round2(ctrlX)} ${round2(bottomY - h * 0.04)}, ${round2(rightX)} ${round2(bottomY)}`,
  ].join(' ');
}

/**
 * Normalized treble clef stroke path (units: lineGap = 1, top staff line y = 0, bottom line y = 4).
 */
export const TREBLE_CLEF_PATH =
  'M 1.55 4.95 C 1.25 5.15, 0.85 4.95, 0.9 4.55 C 0.95 4.2, 1.38 4.18, 1.48 4.48 ' +
  'C 1.55 4.72, 1.3 4.9, 1.15 4.82 ' +
  'M 1.55 4.95 L 1.72 -0.65 C 1.75 -1.15, 2.28 -1.1, 2.28 -0.45 ' +
  'C 2.28 0.35, 1.05 1.15, 0.82 2.15 ' +
  'C 0.62 3.02, 1.25 3.92, 2.08 3.9 ' +
  'C 2.78 3.88, 3.05 3.25, 2.86 2.68 ' +
  'C 2.68 2.15, 2.02 2.02, 1.62 2.38 ' +
  'C 1.32 2.65, 1.32 3.15, 1.62 3.38';

/**
 * Normalized bass clef curve path (units: lineGap = 1, top staff line y = 0, F line y = 1).
 */
export const BASS_CLEF_PATH =
  'M 0.92 1.05 C 0.88 0.35, 1.48 -0.04, 2.08 0.08 ' +
  'C 2.68 0.2, 2.95 0.95, 2.68 1.82 ' +
  'C 2.38 2.75, 1.58 3.42, 0.72 3.78';
