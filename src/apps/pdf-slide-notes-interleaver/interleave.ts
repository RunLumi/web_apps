export const MM_TO_PT = 72 / 25.4;

export const DEFAULT_SLIDE_WIDTH_PT = 960;
export const DEFAULT_SLIDE_HEIGHT_PT = 540;
export const DEFAULT_DEMO_SLIDE_COUNT = 4;

export const MIN_EVERY_N = 1;
export const MAX_EVERY_N = 10;
export const MIN_COPIES = 1;
export const MAX_COPIES = 3;
export const MIN_SKIP_SLIDES = 0;
export const MAX_SKIP_SLIDES = 200;
export const MIN_SPACING_MM = 5;
export const MAX_SPACING_MM = 10;
export const MIN_MARGIN_MM = 8;
export const MAX_MARGIN_MM = 20;
export const MIN_SLIDE_RATIO_PCT = 35;
export const MAX_SLIDE_RATIO_PCT = 60;
export const MAX_INPUT_SLIDES = 500;
export const MAX_OUTPUT_PAGES = 1000;
export const MAX_PDF_BYTES = 50 * 1024 * 1024;

export const HEADER_HEIGHT_PT = 28;
export const HEADER_GAP_PT = 8;
export const FOOTER_RESERVE_PT = 16;
export const CORNELL_CUE_RATIO = 0.28;
export const CORNELL_SUMMARY_RATIO = 0.22;
export const CORNELL_LABEL_BAR_PT = 15;
export const CHECKBOX_SIZE_FACTOR = 0.56;
export const CHECKBOX_GAP_PT = 7;

export const WORKFLOW_IDS = ['interleave', 'handout-2up'] as const;
export type WorkflowId = (typeof WORKFLOW_IDS)[number];

export const PLACEMENT_IDS = ['after', 'before'] as const;
export type PlacementId = (typeof PLACEMENT_IDS)[number];

export const PAGE_SIZE_MODE_IDS = [
  'match',
  'letter-portrait',
  'letter-landscape',
  'a4-portrait',
  'a4-landscape',
] as const;
export type PageSizeModeId = (typeof PAGE_SIZE_MODE_IDS)[number];

export const NOTE_STYLE_IDS = [
  'lined',
  'dot',
  'grid',
  'cornell',
  'blank',
  'checklist',
] as const;
export type NoteStyleId = (typeof NOTE_STYLE_IDS)[number];

export const INK_THEME_IDS = [
  'light-gray',
  'slate-blue',
  'warm-sepia',
  'dark-print',
] as const;
export type InkThemeId = (typeof INK_THEME_IDS)[number];

export const SPLIT_ORIENTATION_IDS = ['stacked', 'side-by-side'] as const;
export type SplitOrientationId = (typeof SPLIT_ORIENTATION_IDS)[number];

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface InkThemeSpec {
  id: InkThemeId;
  primaryHex: string;
  subtleHex: string;
  ruleHex: string;
  tintHex: string;
  textHex: string;
  primaryRgb: RgbColor;
  subtleRgb: RgbColor;
  ruleRgb: RgbColor;
  tintRgb: RgbColor;
  textRgb: RgbColor;
}

export const INK_THEMES: Record<InkThemeId, InkThemeSpec> = {
  'light-gray': {
    id: 'light-gray',
    primaryHex: '#64748b',
    subtleHex: '#94a3b8',
    ruleHex: '#cbd5e1',
    tintHex: '#f1f5f9',
    textHex: '#334155',
    primaryRgb: { r: 0.392, g: 0.455, b: 0.545 },
    subtleRgb: { r: 0.58, g: 0.639, b: 0.722 },
    ruleRgb: { r: 0.796, g: 0.835, b: 0.882 },
    tintRgb: { r: 0.945, g: 0.961, b: 0.976 },
    textRgb: { r: 0.2, g: 0.255, b: 0.333 },
  },
  'slate-blue': {
    id: 'slate-blue',
    primaryHex: '#2563eb',
    subtleHex: '#64748b',
    ruleHex: '#bfdbfe',
    tintHex: '#eff6ff',
    textHex: '#1e3a8a',
    primaryRgb: { r: 0.145, g: 0.388, b: 0.922 },
    subtleRgb: { r: 0.392, g: 0.455, b: 0.545 },
    ruleRgb: { r: 0.749, g: 0.859, b: 0.996 },
    tintRgb: { r: 0.937, g: 0.965, b: 1 },
    textRgb: { r: 0.118, g: 0.227, b: 0.541 },
  },
  'warm-sepia': {
    id: 'warm-sepia',
    primaryHex: '#78350f',
    subtleHex: '#a16207',
    ruleHex: '#d6c7b2',
    tintHex: '#faf5eb',
    textHex: '#451a03',
    primaryRgb: { r: 0.471, g: 0.208, b: 0.059 },
    subtleRgb: { r: 0.631, g: 0.384, b: 0.027 },
    ruleRgb: { r: 0.839, g: 0.78, b: 0.698 },
    tintRgb: { r: 0.98, g: 0.961, b: 0.922 },
    textRgb: { r: 0.271, g: 0.102, b: 0.012 },
  },
  'dark-print': {
    id: 'dark-print',
    primaryHex: '#111827',
    subtleHex: '#374151',
    ruleHex: '#9ca3af',
    tintHex: '#e5e7eb',
    textHex: '#030712',
    primaryRgb: { r: 0.067, g: 0.094, b: 0.153 },
    subtleRgb: { r: 0.216, g: 0.255, b: 0.318 },
    ruleRgb: { r: 0.612, g: 0.639, b: 0.686 },
    tintRgb: { r: 0.898, g: 0.906, b: 0.922 },
    textRgb: { r: 0.012, g: 0.027, b: 0.071 },
  },
};

export interface PageSizePt {
  width: number;
  height: number;
}

export const FIXED_PAGE_SIZES_PT: Record<Exclude<PageSizeModeId, 'match'>, PageSizePt> = {
  'letter-portrait': { width: 612, height: 792 },
  'letter-landscape': { width: 792, height: 612 },
  'a4-portrait': { width: 595.28, height: 841.89 },
  'a4-landscape': { width: 841.89, height: 595.28 },
};

export interface InterleaveConfig {
  workflow: WorkflowId;
  everyN: number;
  placement: PlacementId;
  copiesPerInsert: number;
  skipFirst: number;
  skipLast: number;
  pageSizeMode: PageSizeModeId;
  noteStyle: NoteStyleId;
  spacingMm: number;
  marginMm: number;
  inkTheme: InkThemeId;
  showHeader: boolean;
  showFooter: boolean;
  splitOrientation: SplitOrientationId;
  slideRatioPct: number;
}

export const DEFAULT_INTERLEAVE_CONFIG: InterleaveConfig = {
  workflow: 'interleave',
  everyN: 1,
  placement: 'after',
  copiesPerInsert: 1,
  skipFirst: 0,
  skipLast: 0,
  pageSizeMode: 'match',
  noteStyle: 'lined',
  spacingMm: 7,
  marginMm: 12,
  inkTheme: 'light-gray',
  showHeader: true,
  showFooter: true,
  splitOrientation: 'stacked',
  slideRatioPct: 48,
};

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlanItem {
  outputPageNumber: number;
  kind: 'slide' | 'note' | 'handout';
  /** 1-based original slide number for 'slide' and 'handout' items */
  slideNumber?: number;
  /** 1-based original slide range associated with a 'note' page */
  relatedSlideStart?: number;
  relatedSlideEnd?: number;
  /** 1-based note copy index when copiesPerInsert > 1 */
  noteCopyIndex?: number;
  noteCopiesTotal?: number;
  /** Short compact label for sequence diagram chips (e.g. S1, N1, H2) */
  chipLabel: string;
  widthPt: number;
  heightPt: number;
}

export interface InterleavePlan {
  items: PlanItem[];
  originalPages: number;
  insertedNotePages: number;
  handoutPages: number;
  finalPages: number;
  eligibleSlides: number;
  skippedSlides: number;
  sheetsSingleSided: number;
  sheetsDoubleSided: number;
  paperSavedSheets: number;
  paperSavedRatio: number;
  exceedsMaxOutput: boolean;
}

export interface RulingMarks {
  horizontalYs: number[];
  verticalXs: number[];
  dotXs: number[];
  dotYs: number[];
  checkboxes: { x: number; y: number; size: number; lineStartX: number; lineEndX: number; lineY: number }[];
  rowCount: number;
}

export interface CornellZones {
  body: Rect;
  cueBox: Rect;
  notesBox: Rect;
  summaryBox: Rect;
  cueLabelBar: Rect;
  notesLabelBar: Rect;
  summaryLabelBar: Rect;
  cueInner: Rect;
  notesInner: Rect;
  summaryInner: Rect;
  cueRuling: RulingMarks;
  notesRuling: RulingMarks;
  summaryRuling: RulingMarks;
}

export interface NoteAreaGeometry {
  outerBox: Rect;
  style: NoteStyleId;
  spacingPt: number;
  ruling: RulingMarks;
  cornell: CornellZones | null;
  lineCount: number;
}

export interface NotePageLayout {
  pageWidth: number;
  pageHeight: number;
  marginPt: number;
  headerBox: Rect | null;
  dateLineXStart: number;
  dateLineXEnd: number;
  footerY: number | null;
  noteArea: NoteAreaGeometry;
}

export interface HandoutPageLayout {
  pageWidth: number;
  pageHeight: number;
  marginPt: number;
  headerBox: Rect | null;
  dateLineXStart: number;
  dateLineXEnd: number;
  footerY: number | null;
  slideSlot: Rect;
  embeddedSlideRect: Rect;
  noteArea: NoteAreaGeometry;
}

export type PreviewToken =
  | { kind: 'item'; item: PlanItem }
  | { kind: 'ellipsis'; hiddenCount: number };

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function mmToPt(mm: number): number {
  return mm * MM_TO_PT;
}

export function ptToMm(pt: number): number {
  return pt / MM_TO_PT;
}

function pickEnum<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === 'string' && (allowed as readonly string[]).includes(val)
    ? (val as T)
    : fallback;
}

export function validateInterleaveConfig(input: Partial<InterleaveConfig>): InterleaveConfig {
  return {
    workflow: pickEnum(input.workflow, WORKFLOW_IDS, DEFAULT_INTERLEAVE_CONFIG.workflow),
    everyN: Math.round(
      clamp(Number(input.everyN ?? DEFAULT_INTERLEAVE_CONFIG.everyN), MIN_EVERY_N, MAX_EVERY_N),
    ),
    placement: pickEnum(input.placement, PLACEMENT_IDS, DEFAULT_INTERLEAVE_CONFIG.placement),
    copiesPerInsert: Math.round(
      clamp(
        Number(input.copiesPerInsert ?? DEFAULT_INTERLEAVE_CONFIG.copiesPerInsert),
        MIN_COPIES,
        MAX_COPIES,
      ),
    ),
    skipFirst: Math.round(
      clamp(
        Number(input.skipFirst ?? DEFAULT_INTERLEAVE_CONFIG.skipFirst),
        MIN_SKIP_SLIDES,
        MAX_SKIP_SLIDES,
      ),
    ),
    skipLast: Math.round(
      clamp(
        Number(input.skipLast ?? DEFAULT_INTERLEAVE_CONFIG.skipLast),
        MIN_SKIP_SLIDES,
        MAX_SKIP_SLIDES,
      ),
    ),
    pageSizeMode: pickEnum(
      input.pageSizeMode,
      PAGE_SIZE_MODE_IDS,
      DEFAULT_INTERLEAVE_CONFIG.pageSizeMode,
    ),
    noteStyle: pickEnum(input.noteStyle, NOTE_STYLE_IDS, DEFAULT_INTERLEAVE_CONFIG.noteStyle),
    spacingMm: round2(
      clamp(
        Number(input.spacingMm ?? DEFAULT_INTERLEAVE_CONFIG.spacingMm),
        MIN_SPACING_MM,
        MAX_SPACING_MM,
      ),
    ),
    marginMm: round2(
      clamp(
        Number(input.marginMm ?? DEFAULT_INTERLEAVE_CONFIG.marginMm),
        MIN_MARGIN_MM,
        MAX_MARGIN_MM,
      ),
    ),
    inkTheme: pickEnum(input.inkTheme, INK_THEME_IDS, DEFAULT_INTERLEAVE_CONFIG.inkTheme),
    showHeader: Boolean(input.showHeader ?? DEFAULT_INTERLEAVE_CONFIG.showHeader),
    showFooter: Boolean(input.showFooter ?? DEFAULT_INTERLEAVE_CONFIG.showFooter),
    splitOrientation: pickEnum(
      input.splitOrientation,
      SPLIT_ORIENTATION_IDS,
      DEFAULT_INTERLEAVE_CONFIG.splitOrientation,
    ),
    slideRatioPct: Math.round(
      clamp(
        Number(input.slideRatioPct ?? DEFAULT_INTERLEAVE_CONFIG.slideRatioPct),
        MIN_SLIDE_RATIO_PCT,
        MAX_SLIDE_RATIO_PCT,
      ),
    ),
  };
}

export function resolvePageDimensions(
  pageSizeMode: PageSizeModeId,
  slideSize: PageSizePt,
  workflow: WorkflowId,
  splitOrientation: SplitOrientationId,
): PageSizePt {
  if (pageSizeMode !== 'match') {
    const fixed = FIXED_PAGE_SIZES_PT[pageSizeMode];
    return { width: fixed.width, height: fixed.height };
  }
  const safeW = slideSize.width > 10 && Number.isFinite(slideSize.width)
    ? slideSize.width
    : DEFAULT_SLIDE_WIDTH_PT;
  const safeH = slideSize.height > 10 && Number.isFinite(slideSize.height)
    ? slideSize.height
    : DEFAULT_SLIDE_HEIGHT_PT;

  if (workflow === 'handout-2up') {
    // When matching in 2-up mode, choose natural Letter proportion aligned to split direction
    if (splitOrientation === 'stacked') {
      return { width: FIXED_PAGE_SIZES_PT['letter-portrait'].width, height: FIXED_PAGE_SIZES_PT['letter-portrait'].height };
    }
    return { width: FIXED_PAGE_SIZES_PT['letter-landscape'].width, height: FIXED_PAGE_SIZES_PT['letter-landscape'].height };
  }
  return { width: round2(safeW), height: round2(safeH) };
}

export function fitRectContain(
  contentWidth: number,
  contentHeight: number,
  container: Rect,
  padding = 0,
): Rect {
  const safeW = Math.max(1, contentWidth);
  const safeH = Math.max(1, contentHeight);
  const availW = Math.max(1, container.width - padding * 2);
  const availH = Math.max(1, container.height - padding * 2);
  const scale = Math.min(availW / safeW, availH / safeH);
  const width = round2(safeW * scale);
  const height = round2(safeH * scale);
  return {
    x: round2(container.x + (container.width - width) / 2),
    y: round2(container.y + (container.height - height) / 2),
    width,
    height,
  };
}

export function computeInterleavePlan(
  slideCount: number,
  rawConfig: Partial<InterleaveConfig>,
  perPageSizes?: PageSizePt[],
): InterleavePlan {
  const safeSlideCount = Number.isFinite(slideCount) ? Math.floor(slideCount) : 0;
  if (safeSlideCount < 0) {
    throw new Error('SLIDE_COUNT_NEGATIVE');
  }
  if (safeSlideCount > MAX_INPUT_SLIDES) {
    throw new Error('SLIDE_COUNT_EXCEEDS_MAX');
  }

  const config = validateInterleaveConfig(rawConfig);
  const getSlideSize = (zeroIdx: number): PageSizePt => {
    const custom = perPageSizes?.[zeroIdx];
    if (custom && custom.width > 10 && custom.height > 10) {
      return { width: custom.width, height: custom.height };
    }
    return { width: DEFAULT_SLIDE_WIDTH_PT, height: DEFAULT_SLIDE_HEIGHT_PT };
  };

  if (safeSlideCount === 0) {
    return {
      items: [],
      originalPages: 0,
      insertedNotePages: 0,
      handoutPages: 0,
      finalPages: 0,
      eligibleSlides: 0,
      skippedSlides: 0,
      sheetsSingleSided: 0,
      sheetsDoubleSided: 0,
      paperSavedSheets: 0,
      paperSavedRatio: 0,
      exceedsMaxOutput: false,
    };
  }

  const firstEligible = config.skipFirst + 1;
  const lastEligible = safeSlideCount - config.skipLast;
  const hasEligible = firstEligible <= lastEligible;
  const eligibleSlides = hasEligible ? lastEligible - firstEligible + 1 : 0;
  const skippedSlides = safeSlideCount - eligibleSlides;

  const items: PlanItem[] = [];
  let noteCounter = 0;
  let handoutPages = 0;

  for (let slideNum = 1; slideNum <= safeSlideCount; slideNum += 1) {
    const slideSize = getSlideSize(slideNum - 1);
    const isEligible = hasEligible && slideNum >= firstEligible && slideNum <= lastEligible;
    const eligibleIdx = isEligible ? slideNum - firstEligible + 1 : 0;

    if (config.workflow === 'handout-2up') {
      if (isEligible) {
        const target = resolvePageDimensions(
          config.pageSizeMode,
          slideSize,
          config.workflow,
          config.splitOrientation,
        );
        handoutPages += 1;
        items.push({
          outputPageNumber: items.length + 1,
          kind: 'handout',
          slideNumber: slideNum,
          chipLabel: `H${slideNum}`,
          widthPt: target.width,
          heightPt: target.height,
        });
      } else {
        const target = resolvePageDimensions(
          config.pageSizeMode,
          slideSize,
          'interleave',
          config.splitOrientation,
        );
        items.push({
          outputPageNumber: items.length + 1,
          kind: 'slide',
          slideNumber: slideNum,
          chipLabel: `S${slideNum}`,
          widthPt: target.width,
          heightPt: target.height,
        });
      }
      continue;
    }

    // Interleave mode
    const slideTarget = resolvePageDimensions(
      config.pageSizeMode,
      slideSize,
      config.workflow,
      config.splitOrientation,
    );

    if (isEligible && config.placement === 'before' && (eligibleIdx - 1) % config.everyN === 0) {
      const groupEnd = Math.min(lastEligible, slideNum + config.everyN - 1);
      for (let c = 1; c <= config.copiesPerInsert; c += 1) {
        noteCounter += 1;
        items.push({
          outputPageNumber: items.length + 1,
          kind: 'note',
          relatedSlideStart: slideNum,
          relatedSlideEnd: groupEnd,
          noteCopyIndex: c,
          noteCopiesTotal: config.copiesPerInsert,
          chipLabel: `N${noteCounter}`,
          widthPt: slideTarget.width,
          heightPt: slideTarget.height,
        });
      }
    }

    items.push({
      outputPageNumber: items.length + 1,
      kind: 'slide',
      slideNumber: slideNum,
      chipLabel: `S${slideNum}`,
      widthPt: slideTarget.width,
      heightPt: slideTarget.height,
    });

    if (isEligible && config.placement === 'after' && eligibleIdx % config.everyN === 0) {
      const groupStart = Math.max(firstEligible, slideNum - config.everyN + 1);
      for (let c = 1; c <= config.copiesPerInsert; c += 1) {
        noteCounter += 1;
        items.push({
          outputPageNumber: items.length + 1,
          kind: 'note',
          relatedSlideStart: groupStart,
          relatedSlideEnd: slideNum,
          noteCopyIndex: c,
          noteCopiesTotal: config.copiesPerInsert,
          chipLabel: `N${noteCounter}`,
          widthPt: slideTarget.width,
          heightPt: slideTarget.height,
        });
      }
    }
  }

  const finalPages = items.length;
  const sheetsSingleSided = finalPages;
  const sheetsDoubleSided = Math.ceil(finalPages / 2);
  const paperSavedSheets = sheetsSingleSided - sheetsDoubleSided;
  const paperSavedRatio = sheetsSingleSided > 0 ? paperSavedSheets / sheetsSingleSided : 0;

  return {
    items,
    originalPages: safeSlideCount,
    insertedNotePages: noteCounter,
    handoutPages,
    finalPages,
    eligibleSlides,
    skippedSlides,
    sheetsSingleSided,
    sheetsDoubleSided,
    paperSavedSheets,
    paperSavedRatio,
    exceedsMaxOutput: finalPages > MAX_OUTPUT_PAGES,
  };
}

export function buildRulingMarks(
  box: Rect,
  style: Exclude<NoteStyleId, 'cornell'>,
  spacingPt: number,
): RulingMarks {
  const safeStep = Math.max(8, spacingPt);
  if (style === 'blank' || box.width <= 4 || box.height <= 4) {
    return {
      horizontalYs: [],
      verticalXs: [],
      dotXs: [],
      dotYs: [],
      checkboxes: [],
      rowCount: 0,
    };
  }

  if (style === 'lined') {
    const horizontalYs: number[] = [];
    const count = Math.floor(box.height / safeStep);
    for (let i = 1; i <= count; i += 1) {
      horizontalYs.push(round2(box.y + i * safeStep));
    }
    return {
      horizontalYs,
      verticalXs: [],
      dotXs: [],
      dotYs: [],
      checkboxes: [],
      rowCount: horizontalYs.length,
    };
  }

  if (style === 'grid') {
    const horizontalYs: number[] = [];
    const verticalXs: number[] = [];
    const rows = Math.floor(box.height / safeStep);
    const cols = Math.floor(box.width / safeStep);
    for (let r = 0; r <= rows; r += 1) {
      horizontalYs.push(round2(box.y + r * safeStep));
    }
    for (let c = 0; c <= cols; c += 1) {
      verticalXs.push(round2(box.x + c * safeStep));
    }
    return {
      horizontalYs,
      verticalXs,
      dotXs: [],
      dotYs: [],
      checkboxes: [],
      rowCount: rows,
    };
  }

  if (style === 'dot') {
    const dotXs: number[] = [];
    const dotYs: number[] = [];
    const padX = Math.max(4, (box.width - Math.floor(box.width / safeStep) * safeStep) / 2);
    const padY = Math.max(4, (box.height - Math.floor(box.height / safeStep) * safeStep) / 2);
    for (let x = box.x + padX; x <= box.x + box.width - padX + 0.01; x += safeStep) {
      dotXs.push(round2(x));
    }
    for (let y = box.y + padY; y <= box.y + box.height - padY + 0.01; y += safeStep) {
      dotYs.push(round2(y));
    }
    return {
      horizontalYs: [],
      verticalXs: [],
      dotXs,
      dotYs,
      checkboxes: [],
      rowCount: Math.max(0, dotYs.length - 1),
    };
  }

  // Checklist style: hollow square checkbox + ruled horizontal line
  const checkboxes: RulingMarks['checkboxes'] = [];
  const rowStep = Math.max(safeStep, 16);
  const count = Math.floor(box.height / rowStep);
  const cbSize = round2(clamp(rowStep * CHECKBOX_SIZE_FACTOR, 8, 12));
  for (let i = 1; i <= count; i += 1) {
    const lineY = round2(box.y + i * rowStep);
    const cbX = round2(box.x + 2);
    const cbY = round2(lineY - cbSize - 1.5);
    const lineStartX = round2(cbX + cbSize + CHECKBOX_GAP_PT);
    const lineEndX = round2(box.x + box.width);
    if (lineEndX > lineStartX + 10) {
      checkboxes.push({
        x: cbX,
        y: cbY,
        size: cbSize,
        lineStartX,
        lineEndX,
        lineY,
      });
    }
  }
  return {
    horizontalYs: [],
    verticalXs: [],
    dotXs: [],
    dotYs: [],
    checkboxes,
    rowCount: checkboxes.length,
  };
}

export function buildCornellZones(outerBox: Rect, spacingPt: number): CornellZones {
  const cueWidth = round2(outerBox.width * CORNELL_CUE_RATIO);
  const summaryHeight = round2(Math.max(48, outerBox.height * CORNELL_SUMMARY_RATIO));
  const mainHeight = round2(Math.max(40, outerBox.height - summaryHeight));

  const cueBox: Rect = {
    x: outerBox.x,
    y: outerBox.y,
    width: cueWidth,
    height: mainHeight,
  };
  const notesBox: Rect = {
    x: round2(outerBox.x + cueWidth),
    y: outerBox.y,
    width: round2(outerBox.width - cueWidth),
    height: mainHeight,
  };
  const summaryBox: Rect = {
    x: outerBox.x,
    y: round2(outerBox.y + mainHeight),
    width: outerBox.width,
    height: summaryHeight,
  };

  const barH = Math.min(CORNELL_LABEL_BAR_PT, Math.max(10, mainHeight * 0.2));
  const cueLabelBar: Rect = { x: cueBox.x, y: cueBox.y, width: cueBox.width, height: barH };
  const notesLabelBar: Rect = { x: notesBox.x, y: notesBox.y, width: notesBox.width, height: barH };
  const summaryLabelBar: Rect = {
    x: summaryBox.x,
    y: summaryBox.y,
    width: summaryBox.width,
    height: Math.min(barH, summaryBox.height * 0.35),
  };

  const cueInner: Rect = {
    x: round2(cueBox.x + 6),
    y: round2(cueBox.y + cueLabelBar.height + 2),
    width: Math.max(8, round2(cueBox.width - 12)),
    height: Math.max(8, round2(cueBox.height - cueLabelBar.height - 6)),
  };
  const notesInner: Rect = {
    x: round2(notesBox.x + 6),
    y: round2(notesBox.y + notesLabelBar.height + 2),
    width: Math.max(8, round2(notesBox.width - 12)),
    height: Math.max(8, round2(notesBox.height - notesLabelBar.height - 6)),
  };
  const summaryInner: Rect = {
    x: round2(summaryBox.x + 6),
    y: round2(summaryBox.y + summaryLabelBar.height + 2),
    width: Math.max(8, round2(summaryBox.width - 12)),
    height: Math.max(8, round2(summaryBox.height - summaryLabelBar.height - 6)),
  };

  return {
    body: outerBox,
    cueBox,
    notesBox,
    summaryBox,
    cueLabelBar,
    notesLabelBar,
    summaryLabelBar,
    cueInner,
    notesInner,
    summaryInner,
    cueRuling: buildRulingMarks(cueInner, 'lined', spacingPt),
    notesRuling: buildRulingMarks(notesInner, 'lined', spacingPt),
    summaryRuling: buildRulingMarks(summaryInner, 'lined', spacingPt),
  };
}

export function buildNoteAreaGeometry(
  outerBox: Rect,
  style: NoteStyleId,
  spacingMm: number,
): NoteAreaGeometry {
  const spacingPt = mmToPt(clamp(spacingMm, MIN_SPACING_MM, MAX_SPACING_MM));
  if (style === 'cornell') {
    const cornell = buildCornellZones(outerBox, spacingPt);
    return {
      outerBox,
      style,
      spacingPt: round2(spacingPt),
      ruling: cornell.notesRuling,
      cornell,
      lineCount: cornell.notesRuling.rowCount + cornell.summaryRuling.rowCount,
    };
  }
  const ruling = buildRulingMarks(outerBox, style, spacingPt);
  return {
    outerBox,
    style,
    spacingPt: round2(spacingPt),
    ruling,
    cornell: null,
    lineCount: ruling.rowCount,
  };
}

export function buildNotePageLayout(
  pageWidth: number,
  pageHeight: number,
  rawConfig: Partial<InterleaveConfig>,
): NotePageLayout {
  const config = validateInterleaveConfig(rawConfig);
  const marginPt = mmToPt(config.marginMm);
  const maxMargin = Math.min(pageWidth, pageHeight) * 0.25;
  const safeMargin = round2(Math.min(marginPt, maxMargin));
  const innerWidth = Math.max(40, round2(pageWidth - safeMargin * 2));
  const footerReserve = config.showFooter ? FOOTER_RESERVE_PT : 0;
  const innerHeight = Math.max(40, round2(pageHeight - safeMargin * 2 - footerReserve));

  let headerBox: Rect | null = null;
  let noteTopY = safeMargin;
  let dateLineXStart = 0;
  let dateLineXEnd = 0;

  if (config.showHeader && innerHeight > 90) {
    headerBox = {
      x: safeMargin,
      y: safeMargin,
      width: innerWidth,
      height: HEADER_HEIGHT_PT,
    };
    const dateSpan = Math.min(180, Math.max(90, innerWidth * 0.28));
    dateLineXEnd = round2(headerBox.x + headerBox.width);
    dateLineXStart = round2(dateLineXEnd - dateSpan);
    noteTopY = round2(safeMargin + HEADER_HEIGHT_PT + HEADER_GAP_PT);
  }

  const noteHeight = Math.max(30, round2(safeMargin + innerHeight - noteTopY));
  const outerBox: Rect = {
    x: safeMargin,
    y: noteTopY,
    width: innerWidth,
    height: noteHeight,
  };

  return {
    pageWidth: round2(pageWidth),
    pageHeight: round2(pageHeight),
    marginPt: safeMargin,
    headerBox,
    dateLineXStart,
    dateLineXEnd,
    footerY: config.showFooter ? round2(pageHeight - safeMargin * 0.55) : null,
    noteArea: buildNoteAreaGeometry(outerBox, config.noteStyle, config.spacingMm),
  };
}

export function buildHandoutPageLayout(
  pageWidth: number,
  pageHeight: number,
  slideWidth: number,
  slideHeight: number,
  rawConfig: Partial<InterleaveConfig>,
): HandoutPageLayout {
  const config = validateInterleaveConfig(rawConfig);
  const marginPt = mmToPt(config.marginMm);
  const maxMargin = Math.min(pageWidth, pageHeight) * 0.2;
  const safeMargin = round2(Math.min(marginPt, maxMargin));
  const innerWidth = Math.max(60, round2(pageWidth - safeMargin * 2));
  const footerReserve = config.showFooter ? FOOTER_RESERVE_PT : 0;
  const innerHeight = Math.max(60, round2(pageHeight - safeMargin * 2 - footerReserve));

  let headerBox: Rect | null = null;
  let bodyTopY = safeMargin;
  let dateLineXStart = 0;
  let dateLineXEnd = 0;

  if (config.showHeader && innerHeight > 120) {
    headerBox = {
      x: safeMargin,
      y: safeMargin,
      width: innerWidth,
      height: HEADER_HEIGHT_PT,
    };
    const dateSpan = Math.min(170, Math.max(85, innerWidth * 0.28));
    dateLineXEnd = round2(headerBox.x + headerBox.width);
    dateLineXStart = round2(dateLineXEnd - dateSpan);
    bodyTopY = round2(safeMargin + HEADER_HEIGHT_PT + HEADER_GAP_PT);
  }

  const bodyHeight = Math.max(60, round2(safeMargin + innerHeight - bodyTopY));
  const gap = 14;
  const ratio = config.slideRatioPct / 100;

  let slideSlot: Rect;
  let notesSlot: Rect;

  if (config.splitOrientation === 'stacked') {
    const slideH = round2(Math.max(40, (bodyHeight - gap) * ratio));
    const notesH = round2(Math.max(40, bodyHeight - gap - slideH));
    slideSlot = { x: safeMargin, y: bodyTopY, width: innerWidth, height: slideH };
    notesSlot = { x: safeMargin, y: round2(bodyTopY + slideH + gap), width: innerWidth, height: notesH };
  } else {
    const slideW = round2(Math.max(40, (innerWidth - gap) * ratio));
    const notesW = round2(Math.max(40, innerWidth - gap - slideW));
    slideSlot = { x: safeMargin, y: bodyTopY, width: slideW, height: bodyHeight };
    notesSlot = { x: round2(safeMargin + slideW + gap), y: bodyTopY, width: notesW, height: bodyHeight };
  }

  const embeddedSlideRect = fitRectContain(slideWidth, slideHeight, slideSlot, 4);

  return {
    pageWidth: round2(pageWidth),
    pageHeight: round2(pageHeight),
    marginPt: safeMargin,
    headerBox,
    dateLineXStart,
    dateLineXEnd,
    footerY: config.showFooter ? round2(pageHeight - safeMargin * 0.55) : null,
    slideSlot,
    embeddedSlideRect,
    noteArea: buildNoteAreaGeometry(notesSlot, config.noteStyle, config.spacingMm),
  };
}

export function buildPreviewTokens(plan: InterleavePlan, maxVisible = 10): PreviewToken[] {
  const safeMax = Math.max(4, Math.floor(maxVisible));
  if (plan.items.length <= safeMax) {
    return plan.items.map((item) => ({ kind: 'item', item }));
  }
  const tailCount = 2;
  const headCount = safeMax - tailCount - 1;
  const head = plan.items.slice(0, headCount).map((item): PreviewToken => ({ kind: 'item', item }));
  const tail = plan.items.slice(-tailCount).map((item): PreviewToken => ({ kind: 'item', item }));
  const hiddenCount = plan.items.length - headCount - tailCount;
  return [...head, { kind: 'ellipsis', hiddenCount }, ...tail];
}

export function sanitizeWinAnsi(input: string): string {
  const map: Record<string, string> = {
    '\u0111': 'd',
    '\u0110': 'D',
    '\u2013': '-',
    '\u2014': '-',
    '\u2018': "'",
    '\u2019': "'",
    '\u201c': '"',
    '\u201d': '"',
    '\u2026': '...',
    '\u2022': '-',
    '\u2192': '->',
    '\u00d7': 'x',
    '\u00a0': ' ',
  };
  let out = '';
  for (const ch of input) {
    if (Object.prototype.hasOwnProperty.call(map, ch)) {
      out += map[ch];
      continue;
    }
    const decomposed = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    for (const d of decomposed) {
      const code = d.charCodeAt(0);
      if (code >= 0x20 && code <= 0x7e) {
        out += d;
      }
    }
  }
  return out;
}

export function buildOutputFilename(
  sourceName: string,
  workflow: WorkflowId,
  noteStyle: NoteStyleId,
): string {
  const base = sourceName
    .replace(/\.pdf$/i, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const safeBase = base || 'slides';
  const suffix = workflow === 'handout-2up' ? 'handout' : 'notes';
  return `${safeBase}-${suffix}-${noteStyle}.pdf`;
}
