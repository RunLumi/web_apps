export const MM_PER_INCH = 25.4;
export const PX_PER_INCH = 96;
export const MM_TO_PX = PX_PER_INCH / MM_PER_INCH;

export const MARGIN_MIN_MM = 0;
export const MARGIN_MAX_MM = 150;
export const MARGIN_MIN_IN = 0;
export const MARGIN_MAX_IN = 6;

export const ORPHANS_MIN = 1;
export const ORPHANS_MAX = 6;
export const WIDOWS_MIN = 1;
export const WIDOWS_MAX = 6;

export const REFERENCE_CONTENT_WIDTH_MM = 170;

export type PaperId = 'a4' | 'a5' | 'letter' | 'legal' | 'tabloid';
export type Orientation = 'portrait' | 'landscape';
export type MarginUnit = 'mm' | 'in';
export type DocumentPresetId = 'invoice' | 'report' | 'article' | 'resume';

export type MarginBox = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export type PaperSpec = {
  id: PaperId;
  widthMm: number;
  heightMm: number;
  widthIn: number;
  heightIn: number;
  cssPortraitSize: string;
  cssLandscapeSize: string;
};

export type PrintCssConfig = {
  paperId: PaperId;
  orientation: Orientation;
  unit: MarginUnit;
  margins: MarginBox;
  orphans: number;
  widows: number;
  breakInsideAvoid: boolean;
  breakAfterAvoid: boolean;
  printColorAdjustExact: boolean;
  showLinkUrls: boolean;
  hideChrome: boolean;
  pageMarginBoxes: boolean;
  headerTitle: string;
  presetId: DocumentPresetId;
};

export type PrintCssErrorCode =
  | 'INVALID_NUMBER'
  | 'MARGIN_OUT_OF_RANGE'
  | 'ORPHANS_OUT_OF_RANGE'
  | 'WIDOWS_OUT_OF_RANGE'
  | 'ZERO_CONTENT_WIDTH'
  | 'ZERO_CONTENT_HEIGHT';

export type GeometryWarningCode =
  | 'tight-margins'
  | 'narrow-content-width'
  | 'shallow-content-height';

export type Result<T> = { ok: true; value: T } | { ok: false; error: PrintCssErrorCode };

export type PageGeometry = {
  paperId: PaperId;
  orientation: Orientation;
  sheetWidthMm: number;
  sheetHeightMm: number;
  sheetWidthIn: number;
  sheetHeightIn: number;
  sheetWidthPx: number;
  sheetHeightPx: number;
  marginsMm: MarginBox;
  marginsIn: MarginBox;
  marginsPx: MarginBox;
  contentWidthMm: number;
  contentHeightMm: number;
  contentWidthIn: number;
  contentHeightIn: number;
  contentWidthPx: number;
  contentHeightPx: number;
  printableAreaRatio: number;
  warnings: GeometryWarningCode[];
};

export type BlockKind =
  | 'heading'
  | 'paragraph'
  | 'card'
  | 'table'
  | 'chrome'
  | 'callout'
  | 'list'
  | 'signature';

export type DocumentBlock = {
  id: string;
  kind: BlockKind;
  titleKey: string;
  metaKey?: string;
  heightMm: number;
  lines: number;
  breakable: boolean;
  isHeading: boolean;
  isChrome: boolean;
  hasAccentBg?: boolean;
  linkUrl?: string;
  forceBreakBefore?: boolean;
};

export type BreakReason =
  | 'natural'
  | 'avoid-split'
  | 'keep-with-next'
  | 'orphan-widow-push'
  | 'split-continuation'
  | 'manual-break';

export type PlacedBlock = {
  instanceId: string;
  sourceId: string;
  kind: BlockKind;
  titleKey: string;
  metaKey?: string;
  heightMm: number;
  linesShown: number;
  totalLines: number;
  isSplitHead: boolean;
  isSplitTail: boolean;
  isOverflow: boolean;
  isChrome: boolean;
  hasAccentBg: boolean;
  linkUrl?: string;
  breakReason: BreakReason;
};

export type SimulatedPage = {
  pageNumber: number;
  usedHeightMm: number;
  remainingHeightMm: number;
  overflowMm: number;
  blocks: PlacedBlock[];
};

export type PaginationResult = {
  pages: SimulatedPage[];
  pageCount: number;
  overflowCount: number;
  avoidedSplitsCount: number;
  pushedHeadingsCount: number;
  orphanWidowPushesCount: number;
  hiddenChromeCount: number;
  totalContentHeightMm: number;
};

export const PAPER_SPECS: Readonly<Record<PaperId, PaperSpec>> = {
  a4: {
    id: 'a4',
    widthMm: 210,
    heightMm: 297,
    widthIn: roundTo(210 / MM_PER_INCH, 4),
    heightIn: roundTo(297 / MM_PER_INCH, 4),
    cssPortraitSize: 'A4 portrait',
    cssLandscapeSize: 'A4 landscape',
  },
  a5: {
    id: 'a5',
    widthMm: 148,
    heightMm: 210,
    widthIn: roundTo(148 / MM_PER_INCH, 4),
    heightIn: roundTo(210 / MM_PER_INCH, 4),
    cssPortraitSize: 'A5 portrait',
    cssLandscapeSize: 'A5 landscape',
  },
  letter: {
    id: 'letter',
    widthMm: 215.9,
    heightMm: 279.4,
    widthIn: 8.5,
    heightIn: 11,
    cssPortraitSize: 'letter portrait',
    cssLandscapeSize: 'letter landscape',
  },
  legal: {
    id: 'legal',
    widthMm: 215.9,
    heightMm: 355.6,
    widthIn: 8.5,
    heightIn: 14,
    cssPortraitSize: 'legal portrait',
    cssLandscapeSize: 'legal landscape',
  },
  tabloid: {
    id: 'tabloid',
    widthMm: 279.4,
    heightMm: 431.8,
    widthIn: 11,
    heightIn: 17,
    cssPortraitSize: '11in 17in',
    cssLandscapeSize: '17in 11in',
  },
};

export const PAPER_ORDER: readonly PaperId[] = ['a4', 'a5', 'letter', 'legal', 'tabloid'];

export const DOCUMENT_PRESETS: readonly DocumentPresetId[] = [
  'invoice',
  'report',
  'article',
  'resume',
];

export const DEFAULT_CONFIG: PrintCssConfig = {
  paperId: 'a4',
  orientation: 'portrait',
  unit: 'mm',
  margins: { top: 20, right: 15, bottom: 20, left: 15 },
  orphans: 3,
  widows: 3,
  breakInsideAvoid: true,
  breakAfterAvoid: true,
  printColorAdjustExact: true,
  showLinkUrls: false,
  hideChrome: true,
  pageMarginBoxes: true,
  headerTitle: 'Quarterly Summary',
  presetId: 'report',
};

const BLOCK_GAP_MM = 5;

const PRESET_BLOCKS: Readonly<Record<DocumentPresetId, readonly DocumentBlock[]>> = {
  invoice: [
    {
      id: 'inv-chrome-nav',
      kind: 'chrome',
      titleKey: 'blkChromeNav',
      heightMm: 18,
      lines: 1,
      breakable: false,
      isHeading: false,
      isChrome: true,
    },
    {
      id: 'inv-banner',
      kind: 'card',
      titleKey: 'blkInvHeader',
      metaKey: 'blkInvHeaderMeta',
      heightMm: 32,
      lines: 2,
      breakable: false,
      isHeading: false,
      isChrome: false,
      hasAccentBg: true,
    },
    {
      id: 'inv-parties',
      kind: 'card',
      titleKey: 'blkInvParties',
      metaKey: 'blkInvPartiesMeta',
      heightMm: 38,
      lines: 4,
      breakable: false,
      isHeading: false,
      isChrome: false,
    },
    {
      id: 'inv-h-items',
      kind: 'heading',
      titleKey: 'blkInvItemsTitle',
      heightMm: 12,
      lines: 1,
      breakable: false,
      isHeading: true,
      isChrome: false,
    },
    {
      id: 'inv-table',
      kind: 'table',
      titleKey: 'blkInvTable',
      metaKey: 'blkInvTableMeta',
      heightMm: 108,
      lines: 8,
      breakable: true,
      isHeading: false,
      isChrome: false,
      hasAccentBg: true,
    },
    {
      id: 'inv-totals',
      kind: 'callout',
      titleKey: 'blkInvTotals',
      metaKey: 'blkInvTotalsMeta',
      heightMm: 36,
      lines: 3,
      breakable: false,
      isHeading: false,
      isChrome: false,
      hasAccentBg: true,
    },
    {
      id: 'inv-terms',
      kind: 'paragraph',
      titleKey: 'blkInvTerms',
      heightMm: 32,
      lines: 5,
      breakable: true,
      isHeading: false,
      isChrome: false,
      linkUrl: 'https://example.com/billing-terms',
    },
    {
      id: 'inv-sign',
      kind: 'signature',
      titleKey: 'blkInvSignature',
      heightMm: 28,
      lines: 2,
      breakable: false,
      isHeading: false,
      isChrome: false,
    },
    {
      id: 'inv-chrome-foot',
      kind: 'chrome',
      titleKey: 'blkChromeBanner',
      heightMm: 20,
      lines: 1,
      breakable: false,
      isHeading: false,
      isChrome: true,
    },
  ],
  report: [
    {
      id: 'rep-chrome-nav',
      kind: 'chrome',
      titleKey: 'blkChromeNav',
      heightMm: 20,
      lines: 1,
      breakable: false,
      isHeading: false,
      isChrome: true,
    },
    {
      id: 'rep-hero',
      kind: 'card',
      titleKey: 'blkRepCover',
      metaKey: 'blkRepCoverMeta',
      heightMm: 42,
      lines: 2,
      breakable: false,
      isHeading: false,
      isChrome: false,
      hasAccentBg: true,
    },
    {
      id: 'rep-h1',
      kind: 'heading',
      titleKey: 'blkRepSec1',
      heightMm: 12,
      lines: 1,
      breakable: false,
      isHeading: true,
      isChrome: false,
    },
    {
      id: 'rep-p1',
      kind: 'paragraph',
      titleKey: 'blkRepIntro',
      heightMm: 46,
      lines: 7,
      breakable: true,
      isHeading: false,
      isChrome: false,
      linkUrl: 'https://example.com/q4-metrics',
    },
    {
      id: 'rep-kpi',
      kind: 'card',
      titleKey: 'blkRepKpi',
      metaKey: 'blkRepKpiMeta',
      heightMm: 48,
      lines: 3,
      breakable: false,
      isHeading: false,
      isChrome: false,
      hasAccentBg: true,
    },
    {
      id: 'rep-h2',
      kind: 'heading',
      titleKey: 'blkRepSec2',
      heightMm: 12,
      lines: 1,
      breakable: false,
      isHeading: true,
      isChrome: false,
    },
    {
      id: 'rep-p2',
      kind: 'paragraph',
      titleKey: 'blkRepAnalysis',
      heightMm: 52,
      lines: 8,
      breakable: true,
      isHeading: false,
      isChrome: false,
    },
    {
      id: 'rep-table',
      kind: 'table',
      titleKey: 'blkRepTable',
      metaKey: 'blkRepTableMeta',
      heightMm: 92,
      lines: 7,
      breakable: true,
      isHeading: false,
      isChrome: false,
      hasAccentBg: true,
    },
    {
      id: 'rep-h3',
      kind: 'heading',
      titleKey: 'blkRepSec3',
      heightMm: 12,
      lines: 1,
      breakable: false,
      isHeading: true,
      isChrome: false,
    },
    {
      id: 'rep-callout',
      kind: 'callout',
      titleKey: 'blkRepCallout',
      metaKey: 'blkRepCalloutMeta',
      heightMm: 42,
      lines: 4,
      breakable: false,
      isHeading: false,
      isChrome: false,
      hasAccentBg: true,
    },
    {
      id: 'rep-list',
      kind: 'list',
      titleKey: 'blkRepActions',
      heightMm: 44,
      lines: 6,
      breakable: true,
      isHeading: false,
      isChrome: false,
      linkUrl: 'https://example.com/roadmap',
    },
    {
      id: 'rep-chrome-share',
      kind: 'chrome',
      titleKey: 'blkChromeShare',
      heightMm: 18,
      lines: 1,
      breakable: false,
      isHeading: false,
      isChrome: true,
    },
    {
      id: 'rep-sign',
      kind: 'signature',
      titleKey: 'blkRepSignoff',
      heightMm: 26,
      lines: 2,
      breakable: false,
      isHeading: false,
      isChrome: false,
    },
  ],
  article: [
    {
      id: 'art-chrome-top',
      kind: 'chrome',
      titleKey: 'blkChromeNav',
      heightMm: 22,
      lines: 1,
      breakable: false,
      isHeading: false,
      isChrome: true,
    },
    {
      id: 'art-chrome-ad',
      kind: 'chrome',
      titleKey: 'blkChromeBanner',
      heightMm: 24,
      lines: 1,
      breakable: false,
      isHeading: false,
      isChrome: true,
    },
    {
      id: 'art-title',
      kind: 'heading',
      titleKey: 'blkArtTitle',
      heightMm: 16,
      lines: 1,
      breakable: false,
      isHeading: true,
      isChrome: false,
    },
    {
      id: 'art-p1',
      kind: 'paragraph',
      titleKey: 'blkArtLead',
      heightMm: 52,
      lines: 8,
      breakable: true,
      isHeading: false,
      isChrome: false,
      linkUrl: 'https://example.com/css-paged-media',
    },
    {
      id: 'art-p2',
      kind: 'paragraph',
      titleKey: 'blkArtBody1',
      heightMm: 62,
      lines: 10,
      breakable: true,
      isHeading: false,
      isChrome: false,
    },
    {
      id: 'art-quote',
      kind: 'callout',
      titleKey: 'blkArtQuote',
      heightMm: 34,
      lines: 3,
      breakable: false,
      isHeading: false,
      isChrome: false,
      hasAccentBg: true,
    },
    {
      id: 'art-h2',
      kind: 'heading',
      titleKey: 'blkArtSec2',
      heightMm: 12,
      lines: 1,
      breakable: false,
      isHeading: true,
      isChrome: false,
    },
    {
      id: 'art-p3',
      kind: 'paragraph',
      titleKey: 'blkArtBody2',
      heightMm: 58,
      lines: 9,
      breakable: true,
      isHeading: false,
      isChrome: false,
      linkUrl: 'https://example.com/w3c-print-spec',
    },
    {
      id: 'art-card',
      kind: 'card',
      titleKey: 'blkArtFigure',
      metaKey: 'blkArtFigureMeta',
      heightMm: 64,
      lines: 4,
      breakable: false,
      isHeading: false,
      isChrome: false,
      hasAccentBg: true,
    },
    {
      id: 'art-p4',
      kind: 'paragraph',
      titleKey: 'blkArtBody3',
      heightMm: 56,
      lines: 9,
      breakable: true,
      isHeading: false,
      isChrome: false,
    },
    {
      id: 'art-h3',
      kind: 'heading',
      titleKey: 'blkArtSec3',
      heightMm: 12,
      lines: 1,
      breakable: false,
      isHeading: true,
      isChrome: false,
    },
    {
      id: 'art-p5',
      kind: 'paragraph',
      titleKey: 'blkArtConclusion',
      heightMm: 48,
      lines: 7,
      breakable: true,
      isHeading: false,
      isChrome: false,
    },
    {
      id: 'art-chrome-share',
      kind: 'chrome',
      titleKey: 'blkChromeShare',
      heightMm: 20,
      lines: 1,
      breakable: false,
      isHeading: false,
      isChrome: true,
    },
  ],
  resume: [
    {
      id: 'res-chrome-btn',
      kind: 'chrome',
      titleKey: 'blkChromeNav',
      heightMm: 16,
      lines: 1,
      breakable: false,
      isHeading: false,
      isChrome: true,
    },
    {
      id: 'res-header',
      kind: 'card',
      titleKey: 'blkResHeader',
      metaKey: 'blkResHeaderMeta',
      heightMm: 34,
      lines: 2,
      breakable: false,
      isHeading: false,
      isChrome: false,
      hasAccentBg: true,
      linkUrl: 'https://example.com/portfolio',
    },
    {
      id: 'res-h-summary',
      kind: 'heading',
      titleKey: 'blkResSecSummary',
      heightMm: 11,
      lines: 1,
      breakable: false,
      isHeading: true,
      isChrome: false,
    },
    {
      id: 'res-summary',
      kind: 'paragraph',
      titleKey: 'blkResSummary',
      heightMm: 28,
      lines: 4,
      breakable: true,
      isHeading: false,
      isChrome: false,
    },
    {
      id: 'res-h-exp',
      kind: 'heading',
      titleKey: 'blkResSecExp',
      heightMm: 11,
      lines: 1,
      breakable: false,
      isHeading: true,
      isChrome: false,
    },
    {
      id: 'res-role1',
      kind: 'card',
      titleKey: 'blkResRole1',
      metaKey: 'blkResRole1Meta',
      heightMm: 52,
      lines: 5,
      breakable: false,
      isHeading: false,
      isChrome: false,
    },
    {
      id: 'res-role2',
      kind: 'card',
      titleKey: 'blkResRole2',
      metaKey: 'blkResRole2Meta',
      heightMm: 48,
      lines: 4,
      breakable: false,
      isHeading: false,
      isChrome: false,
    },
    {
      id: 'res-h-edu',
      kind: 'heading',
      titleKey: 'blkResSecEdu',
      heightMm: 11,
      lines: 1,
      breakable: false,
      isHeading: true,
      isChrome: false,
    },
    {
      id: 'res-edu',
      kind: 'card',
      titleKey: 'blkResEdu',
      metaKey: 'blkResEduMeta',
      heightMm: 30,
      lines: 2,
      breakable: false,
      isHeading: false,
      isChrome: false,
    },
    {
      id: 'res-skills',
      kind: 'callout',
      titleKey: 'blkResSkills',
      heightMm: 28,
      lines: 3,
      breakable: false,
      isHeading: false,
      isChrome: false,
      hasAccentBg: true,
    },
  ],
};

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function mmToIn(mm: number): number {
  return mm / MM_PER_INCH;
}

export function inToMm(inches: number): number {
  return inches * MM_PER_INCH;
}

export function mmToPx(mm: number): number {
  return mm * MM_TO_PX;
}

export function convertMarginsUnit(margins: MarginBox, from: MarginUnit, to: MarginUnit): MarginBox {
  if (from === to) return { ...margins };
  const factor = from === 'mm' ? 1 / MM_PER_INCH : MM_PER_INCH;
  const decimals = to === 'in' ? 2 : 2;
  return {
    top: roundTo(margins.top * factor, decimals),
    right: roundTo(margins.right * factor, decimals),
    bottom: roundTo(margins.bottom * factor, decimals),
    left: roundTo(margins.left * factor, decimals),
  };
}

export function getPresetBlocks(presetId: DocumentPresetId): readonly DocumentBlock[] {
  return PRESET_BLOCKS[presetId];
}

export function validatePrintConfig(config: PrintCssConfig): PrintCssErrorCode | null {
  const marginValues: number[] = [
    config.margins.top,
    config.margins.right,
    config.margins.bottom,
    config.margins.left,
  ];
  for (const val of marginValues) {
    if (!Number.isFinite(val)) return 'INVALID_NUMBER';
  }
  if (!Number.isFinite(config.orphans) || !Number.isFinite(config.widows)) {
    return 'INVALID_NUMBER';
  }

  const minMargin = config.unit === 'mm' ? MARGIN_MIN_MM : MARGIN_MIN_IN;
  const maxMargin = config.unit === 'mm' ? MARGIN_MAX_MM : MARGIN_MAX_IN;
  for (const val of marginValues) {
    if (val < minMargin || val > maxMargin) return 'MARGIN_OUT_OF_RANGE';
  }

  if (
    !Number.isInteger(config.orphans) ||
    config.orphans < ORPHANS_MIN ||
    config.orphans > ORPHANS_MAX
  ) {
    return 'ORPHANS_OUT_OF_RANGE';
  }
  if (
    !Number.isInteger(config.widows) ||
    config.widows < WIDOWS_MIN ||
    config.widows > WIDOWS_MAX
  ) {
    return 'WIDOWS_OUT_OF_RANGE';
  }

  return null;
}

export function computePageGeometry(config: PrintCssConfig): Result<PageGeometry> {
  const validationError = validatePrintConfig(config);
  if (validationError !== null) {
    return { ok: false, error: validationError };
  }

  const spec = PAPER_SPECS[config.paperId];
  const isLandscape = config.orientation === 'landscape';

  const sheetWidthMm = isLandscape ? spec.heightMm : spec.widthMm;
  const sheetHeightMm = isLandscape ? spec.widthMm : spec.heightMm;
  const sheetWidthIn = isLandscape ? spec.heightIn : spec.widthIn;
  const sheetHeightIn = isLandscape ? spec.widthIn : spec.heightIn;

  const toMm = (v: number): number => (config.unit === 'mm' ? v : inToMm(v));
  const marginsMm: MarginBox = {
    top: roundTo(toMm(config.margins.top), 2),
    right: roundTo(toMm(config.margins.right), 2),
    bottom: roundTo(toMm(config.margins.bottom), 2),
    left: roundTo(toMm(config.margins.left), 2),
  };

  const contentWidthMm = roundTo(sheetWidthMm - marginsMm.left - marginsMm.right, 2);
  const contentHeightMm = roundTo(sheetHeightMm - marginsMm.top - marginsMm.bottom, 2);

  if (contentWidthMm <= 0) {
    return { ok: false, error: 'ZERO_CONTENT_WIDTH' };
  }
  if (contentHeightMm <= 0) {
    return { ok: false, error: 'ZERO_CONTENT_HEIGHT' };
  }

  const marginsIn: MarginBox = {
    top: roundTo(mmToIn(marginsMm.top), 3),
    right: roundTo(mmToIn(marginsMm.right), 3),
    bottom: roundTo(mmToIn(marginsMm.bottom), 3),
    left: roundTo(mmToIn(marginsMm.left), 3),
  };
  const marginsPx: MarginBox = {
    top: Math.round(mmToPx(marginsMm.top)),
    right: Math.round(mmToPx(marginsMm.right)),
    bottom: Math.round(mmToPx(marginsMm.bottom)),
    left: Math.round(mmToPx(marginsMm.left)),
  };

  const warnings: GeometryWarningCode[] = [];
  if (
    marginsMm.top < 5 ||
    marginsMm.right < 5 ||
    marginsMm.bottom < 5 ||
    marginsMm.left < 5
  ) {
    warnings.push('tight-margins');
  }
  if (contentWidthMm < 80) {
    warnings.push('narrow-content-width');
  }
  if (contentHeightMm < 80) {
    warnings.push('shallow-content-height');
  }

  const printableAreaRatio = (contentWidthMm * contentHeightMm) / (sheetWidthMm * sheetHeightMm);

  return {
    ok: true,
    value: {
      paperId: config.paperId,
      orientation: config.orientation,
      sheetWidthMm: roundTo(sheetWidthMm, 2),
      sheetHeightMm: roundTo(sheetHeightMm, 2),
      sheetWidthIn: roundTo(sheetWidthIn, 3),
      sheetHeightIn: roundTo(sheetHeightIn, 3),
      sheetWidthPx: Math.round(mmToPx(sheetWidthMm)),
      sheetHeightPx: Math.round(mmToPx(sheetHeightMm)),
      marginsMm,
      marginsIn,
      marginsPx,
      contentWidthMm,
      contentHeightMm,
      contentWidthIn: roundTo(mmToIn(contentWidthMm), 3),
      contentHeightIn: roundTo(mmToIn(contentHeightMm), 3),
      contentWidthPx: Math.round(mmToPx(contentWidthMm)),
      contentHeightPx: Math.round(mmToPx(contentHeightMm)),
      printableAreaRatio: roundTo(printableAreaRatio, 4),
      warnings,
    },
  };
}

function effectiveBlockHeightMm(block: DocumentBlock, contentWidthMm: number): number {
  if (block.kind === 'chrome' || block.kind === 'heading' || block.kind === 'signature') {
    return block.heightMm;
  }
  const widthScale = clamp(REFERENCE_CONTENT_WIDTH_MM / contentWidthMm, 0.75, 2.5);
  return roundTo(block.heightMm * widthScale, 1);
}

function createEmptyPage(pageNumber: number, contentHeightMm: number): SimulatedPage {
  return {
    pageNumber,
    usedHeightMm: 0,
    remainingHeightMm: contentHeightMm,
    overflowMm: 0,
    blocks: [],
  };
}

export function simulatePagination(config: PrintCssConfig): Result<PaginationResult> {
  const geomRes = computePageGeometry(config);
  if (!geomRes.ok) {
    return geomRes;
  }
  const geom = geomRes.value;
  const maxPageHeight = geom.contentHeightMm;
  const sourceBlocks = getPresetBlocks(config.presetId);

  const visibleBlocks: DocumentBlock[] = [];
  let hiddenChromeCount = 0;
  for (const blk of sourceBlocks) {
    if (blk.isChrome && config.hideChrome) {
      hiddenChromeCount += 1;
      continue;
    }
    visibleBlocks.push(blk);
  }

  const pages: SimulatedPage[] = [createEmptyPage(1, maxPageHeight)];
  let overflowCount = 0;
  let avoidedSplitsCount = 0;
  let pushedHeadingsCount = 0;
  let orphanWidowPushesCount = 0;
  let totalContentHeightMm = 0;

  const currentPage = (): SimulatedPage => pages[pages.length - 1];

  const startNewPage = (): SimulatedPage => {
    const next = createEmptyPage(pages.length + 1, maxPageHeight);
    pages.push(next);
    return next;
  };

  const pushBlockToPage = (
    page: SimulatedPage,
    placed: PlacedBlock,
    gapMm: number,
  ): void => {
    const effectiveGap = page.blocks.length > 0 ? gapMm : 0;
    page.blocks.push(placed);
    page.usedHeightMm = roundTo(page.usedHeightMm + effectiveGap + placed.heightMm, 2);
    const diff = roundTo(maxPageHeight - page.usedHeightMm, 2);
    if (diff < 0) {
      page.remainingHeightMm = 0;
      page.overflowMm = roundTo(Math.abs(diff), 2);
    } else {
      page.remainingHeightMm = diff;
      page.overflowMm = 0;
    }
  };

  for (let i = 0; i < visibleBlocks.length; i++) {
    const blk = visibleBlocks[i];
    const effHeight = effectiveBlockHeightMm(blk, geom.contentWidthMm);
    totalContentHeightMm = roundTo(totalContentHeightMm + effHeight, 1);

    let page = currentPage();
    let breakReason: BreakReason = 'natural';

    if (blk.forceBreakBefore && page.blocks.length > 0) {
      page = startNewPage();
      breakReason = 'manual-break';
    }

    const gap = page.blocks.length > 0 ? BLOCK_GAP_MM : 0;
    const available = roundTo(maxPageHeight - page.usedHeightMm - gap, 2);

    // break-after: avoid for headings
    if (blk.isHeading && config.breakAfterAvoid && i + 1 < visibleBlocks.length) {
      const nextBlk = visibleBlocks[i + 1];
      const nextHeight = effectiveBlockHeightMm(nextBlk, geom.contentWidthMm);
      const nextLineHeight = nextBlk.lines > 0 ? nextHeight / nextBlk.lines : nextHeight;
      const keepWithNextHeight = nextBlk.breakable
        ? Math.min(nextHeight, Math.max(1, config.orphans) * nextLineHeight)
        : nextHeight;
      const needed = effHeight + BLOCK_GAP_MM + keepWithNextHeight;
      if (page.blocks.length > 0 && needed > available && needed <= maxPageHeight) {
        page = startNewPage();
        breakReason = 'keep-with-next';
        pushedHeadingsCount += 1;
      }
    }

    const currentGap = page.blocks.length > 0 ? BLOCK_GAP_MM : 0;
    const currentAvail = roundTo(maxPageHeight - page.usedHeightMm - currentGap, 2);

    // Fits entirely on current page
    if (effHeight <= currentAvail + 0.01) {
      pushBlockToPage(
        page,
        {
          instanceId: `${blk.id}-p${page.pageNumber}`,
          sourceId: blk.id,
          kind: blk.kind,
          titleKey: blk.titleKey,
          metaKey: blk.metaKey,
          heightMm: effHeight,
          linesShown: blk.lines,
          totalLines: blk.lines,
          isSplitHead: false,
          isSplitTail: false,
          isOverflow: false,
          isChrome: blk.isChrome,
          hasAccentBg: Boolean(blk.hasAccentBg),
          linkUrl: blk.linkUrl,
          breakReason,
        },
        currentGap,
      );
      continue;
    }

    // Doesn't fit on current page: determine avoid-split vs split
    const mustAvoidSplit =
      !blk.breakable || (config.breakInsideAvoid && (blk.kind === 'card' || blk.kind === 'table' || blk.kind === 'callout' || blk.kind === 'signature'));

    if (mustAvoidSplit) {
      if (page.blocks.length > 0 && effHeight <= maxPageHeight + 0.01) {
        page = startNewPage();
        avoidedSplitsCount += 1;
        pushBlockToPage(
          page,
          {
            instanceId: `${blk.id}-p${page.pageNumber}`,
            sourceId: blk.id,
            kind: blk.kind,
            titleKey: blk.titleKey,
            metaKey: blk.metaKey,
            heightMm: effHeight,
            linesShown: blk.lines,
            totalLines: blk.lines,
            isSplitHead: false,
            isSplitTail: false,
            isOverflow: false,
            isChrome: blk.isChrome,
            hasAccentBg: Boolean(blk.hasAccentBg),
            linkUrl: blk.linkUrl,
            breakReason: 'avoid-split',
          },
          0,
        );
      } else {
        // Block is taller than an entire printable page — place on fresh page if current is non-empty and flag overflow
        if (page.blocks.length > 0) {
          page = startNewPage();
        }
        overflowCount += 1;
        pushBlockToPage(
          page,
          {
            instanceId: `${blk.id}-p${page.pageNumber}-ov`,
            sourceId: blk.id,
            kind: blk.kind,
            titleKey: blk.titleKey,
            metaKey: blk.metaKey,
            heightMm: effHeight,
            linesShown: blk.lines,
            totalLines: blk.lines,
            isSplitHead: false,
            isSplitTail: false,
            isOverflow: true,
            isChrome: blk.isChrome,
            hasAccentBg: Boolean(blk.hasAccentBg),
            linkUrl: blk.linkUrl,
            breakReason: 'avoid-split',
          },
          0,
        );
      }
      continue;
    }

    // Breakable block (paragraph, list, or table when break-inside: auto)
    const lineHeight = effHeight / Math.max(1, blk.lines);
    let remainingLines = blk.lines;
    let partIndex = 0;

    while (remainingLines > 0) {
      page = currentPage();
      const gapHere = page.blocks.length > 0 ? BLOCK_GAP_MM : 0;
      const availHere = roundTo(maxPageHeight - page.usedHeightMm - gapHere, 2);
      const fitLines = Math.floor(availHere / lineHeight);

      const respectOrphansWidows = blk.kind === 'paragraph' || blk.kind === 'list';

      if (remainingLines <= fitLines) {
        const pieceHeight = roundTo(remainingLines * lineHeight, 1);
        pushBlockToPage(
          page,
          {
            instanceId: `${blk.id}-part${partIndex}-p${page.pageNumber}`,
            sourceId: blk.id,
            kind: blk.kind,
            titleKey: blk.titleKey,
            metaKey: blk.metaKey,
            heightMm: pieceHeight,
            linesShown: remainingLines,
            totalLines: blk.lines,
            isSplitHead: false,
            isSplitTail: partIndex > 0,
            isOverflow: false,
            isChrome: blk.isChrome,
            hasAccentBg: Boolean(blk.hasAccentBg),
            linkUrl: blk.linkUrl,
            breakReason: partIndex > 0 ? 'split-continuation' : breakReason,
          },
          gapHere,
        );
        remainingLines = 0;
      } else if (
        page.blocks.length > 0 &&
        (fitLines < 1 ||
          (respectOrphansWidows &&
            (fitLines < config.orphans || remainingLines - fitLines < config.widows)))
      ) {
        if (respectOrphansWidows && fitLines >= 1) {
          orphanWidowPushesCount += 1;
        }
        startNewPage();
        breakReason = respectOrphansWidows ? 'orphan-widow-push' : 'avoid-split';
      } else if (fitLines < 1) {
        // Fresh empty page still cannot fit even 1 line -> overflow
        const pieceHeight = roundTo(lineHeight, 1);
        overflowCount += 1;
        pushBlockToPage(
          page,
          {
            instanceId: `${blk.id}-ov${partIndex}-p${page.pageNumber}`,
            sourceId: blk.id,
            kind: blk.kind,
            titleKey: blk.titleKey,
            metaKey: blk.metaKey,
            heightMm: pieceHeight,
            linesShown: 1,
            totalLines: blk.lines,
            isSplitHead: remainingLines > 1,
            isSplitTail: partIndex > 0,
            isOverflow: true,
            isChrome: blk.isChrome,
            hasAccentBg: Boolean(blk.hasAccentBg),
            linkUrl: blk.linkUrl,
            breakReason: 'split-continuation',
          },
          0,
        );
        remainingLines -= 1;
        partIndex += 1;
        if (remainingLines > 0) startNewPage();
      } else {
        // Valid split: ensure widows if possible by pulling lines back
        let takeLines = fitLines;
        if (respectOrphansWidows && remainingLines - takeLines < config.widows) {
          takeLines = remainingLines - config.widows;
        }
        if (takeLines < 1 || (respectOrphansWidows && takeLines < config.orphans)) {
          if (page.blocks.length > 0) {
            orphanWidowPushesCount += 1;
            startNewPage();
            breakReason = 'orphan-widow-push';
            continue;
          }
          takeLines = Math.max(1, fitLines);
        }
        const pieceHeight = roundTo(takeLines * lineHeight, 1);
        pushBlockToPage(
          page,
          {
            instanceId: `${blk.id}-part${partIndex}-p${page.pageNumber}`,
            sourceId: blk.id,
            kind: blk.kind,
            titleKey: blk.titleKey,
            metaKey: blk.metaKey,
            heightMm: pieceHeight,
            linesShown: takeLines,
            totalLines: blk.lines,
            isSplitHead: true,
            isSplitTail: partIndex > 0,
            isOverflow: false,
            isChrome: blk.isChrome,
            hasAccentBg: Boolean(blk.hasAccentBg),
            linkUrl: blk.linkUrl,
            breakReason: partIndex > 0 ? 'split-continuation' : breakReason,
          },
          gapHere,
        );
        remainingLines -= takeLines;
        partIndex += 1;
        if (remainingLines > 0) startNewPage();
      }
    }
  }

  return {
    ok: true,
    value: {
      pages,
      pageCount: pages.length,
      overflowCount,
      avoidedSplitsCount,
      pushedHeadingsCount,
      orphanWidowPushesCount,
      hiddenChromeCount,
      totalContentHeightMm,
    },
  };
}

function escapeCssString(raw: string): string {
  return raw
    .replaceAll('\\', '\\\\')
    .replaceAll('"', '\\"')
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

function formatMarginValue(val: number, unit: MarginUnit): string {
  const cleaned = roundTo(val, unit === 'in' ? 2 : 1);
  return cleaned === 0 ? '0' : `${cleaned}${unit}`;
}

export function generatePrintCss(config: PrintCssConfig): Result<string> {
  const validationError = validatePrintConfig(config);
  if (validationError !== null) {
    return { ok: false, error: validationError };
  }
  const geomRes = computePageGeometry(config);
  if (!geomRes.ok) {
    return geomRes;
  }

  const spec = PAPER_SPECS[config.paperId];
  const sizeDecl =
    config.orientation === 'landscape' ? spec.cssLandscapeSize : spec.cssPortraitSize;

  const mt = formatMarginValue(config.margins.top, config.unit);
  const mr = formatMarginValue(config.margins.right, config.unit);
  const mb = formatMarginValue(config.margins.bottom, config.unit);
  const ml = formatMarginValue(config.margins.left, config.unit);

  const lines: string[] = [];
  lines.push('@page {');
  lines.push(`  size: ${sizeDecl};`);
  lines.push(`  margin: ${mt} ${mr} ${mb} ${ml};`);

  if (config.pageMarginBoxes) {
    const safeTitle = escapeCssString(config.headerTitle || 'Document');
    lines.push('');
    lines.push('  @top-left {');
    lines.push(`    content: "${safeTitle}";`);
    lines.push('    font-size: 9pt;');
    lines.push('    color: #555;');
    lines.push('  }');
    lines.push('');
    lines.push('  @bottom-right {');
    lines.push('    content: "Page " counter(page) " / " counter(pages);');
    lines.push('    font-size: 9pt;');
    lines.push('    color: #555;');
    lines.push('  }');
  }

  lines.push('}');
  lines.push('');
  lines.push('@media print {');

  if (config.printColorAdjustExact) {
    lines.push('  *, *::before, *::after {');
    lines.push('    -webkit-print-color-adjust: exact;');
    lines.push('    print-color-adjust: exact;');
    lines.push('  }');
    lines.push('');
  }

  lines.push('  html, body {');
  lines.push('    background: #fff;');
  lines.push('    color: #000;');
  lines.push('  }');
  lines.push('');

  if (config.hideChrome) {
    lines.push('  .no-print, nav, .site-header, .site-footer {');
    lines.push('    display: none !important;');
    lines.push('  }');
    lines.push('');
  }

  lines.push('  p, li {');
  lines.push(`    orphans: ${config.orphans};`);
  lines.push(`    widows: ${config.widows};`);
  lines.push('  }');
  lines.push('');

  if (config.breakAfterAvoid) {
    lines.push('  h1, h2, h3, h4 {');
    lines.push('    break-after: avoid;');
    lines.push('    page-break-after: avoid;');
    lines.push('  }');
    lines.push('');
  }

  if (config.breakInsideAvoid) {
    lines.push('  figure, table, blockquote, .card, .print-keep {');
    lines.push('    break-inside: avoid;');
    lines.push('    page-break-inside: avoid;');
    lines.push('  }');
    lines.push('');
  }

  lines.push('  thead {');
  lines.push('    display: table-header-group;');
  lines.push('  }');
  lines.push('');

  if (config.showLinkUrls) {
    lines.push('  a[href^="http"]::after {');
    lines.push('    content: " (" attr(href) ")";');
    lines.push('    font-size: 0.85em;');
    lines.push('    word-break: break-all;');
    lines.push('  }');
    lines.push('');
  }

  lines.push('  .page-break-before {');
  lines.push('    break-before: page;');
  lines.push('    page-break-before: always;');
  lines.push('  }');
  lines.push('}');

  return { ok: true, value: lines.join('\n') };
}
