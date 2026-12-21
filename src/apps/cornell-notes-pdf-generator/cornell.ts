export type PaperSizeId = 'a4' | 'letter' | 'a5';
export type RulingStyleId = 'lined' | 'dot' | 'grid' | 'blank';
export type InkThemeId = 'charcoal' | 'blueprint' | 'sepia' | 'grayscale';
export type CornellMode = 'template' | 'editor';

export const PT_PER_MM = 72 / 25.4;

export const MIN_CUE_WIDTH_PCT = 20;
export const MAX_CUE_WIDTH_PCT = 40;
export const MIN_SUMMARY_HEIGHT_PCT = 15;
export const MAX_SUMMARY_HEIGHT_PCT = 30;
export const MIN_LINE_SPACING_MM = 5;
export const MAX_LINE_SPACING_MM = 10;
export const MIN_MARGIN_MM = 8;
export const MAX_MARGIN_MM = 25;
export const MIN_PAGES = 1;
export const MAX_PAGES = 20;

export const MAX_COURSE_LENGTH = 80;
export const MAX_TOPIC_LENGTH = 100;
export const MAX_DATE_LENGTH = 30;
export const MAX_CUE_TEXT_LENGTH = 4000;
export const MAX_NOTES_TEXT_LENGTH = 12000;
export const MAX_SUMMARY_TEXT_LENGTH = 2000;

export const LABEL_BAR_HEIGHT_PT = 16;
export const TEXT_PAD_X_PT = 8;
export const TEXT_PAD_TOP_PT = 4;
export const FOOTER_RESERVE_PT = 14;
export const HEADER_GAP_PT = 6;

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
  a5: {
    id: 'a5',
    widthPt: 419.53,
    heightPt: 595.28,
    widthMm: 148,
    heightMm: 210,
  },
};

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface InkThemeSpec {
  id: InkThemeId;
  primaryHex: string;
  primaryRgb: RgbColor;
  subtleHex: string;
  subtleRgb: RgbColor;
  ruleHex: string;
  ruleRgb: RgbColor;
  tintHex: string;
  tintRgb: RgbColor;
  textHex: string;
  textRgb: RgbColor;
}

export const INK_THEMES: Readonly<Record<InkThemeId, InkThemeSpec>> = {
  charcoal: {
    id: 'charcoal',
    primaryHex: '#2c3138',
    primaryRgb: { r: 0.173, g: 0.192, b: 0.22 },
    subtleHex: '#5b6472',
    subtleRgb: { r: 0.357, g: 0.392, b: 0.447 },
    ruleHex: '#b4bcc8',
    ruleRgb: { r: 0.706, g: 0.737, b: 0.784 },
    tintHex: '#f1f4f8',
    tintRgb: { r: 0.945, g: 0.957, b: 0.973 },
    textHex: '#18181b',
    textRgb: { r: 0.094, g: 0.094, b: 0.106 },
  },
  blueprint: {
    id: 'blueprint',
    primaryHex: '#2b547e',
    primaryRgb: { r: 0.169, g: 0.329, b: 0.494 },
    subtleHex: '#4b6f93',
    subtleRgb: { r: 0.294, g: 0.435, b: 0.576 },
    ruleHex: '#a5bdd6',
    ruleRgb: { r: 0.647, g: 0.741, b: 0.839 },
    tintHex: '#eff5fb',
    tintRgb: { r: 0.937, g: 0.961, b: 0.984 },
    textHex: '#172f49',
    textRgb: { r: 0.09, g: 0.184, b: 0.286 },
  },
  sepia: {
    id: 'sepia',
    primaryHex: '#5c4332',
    primaryRgb: { r: 0.361, g: 0.263, b: 0.196 },
    subtleHex: '#7d614e',
    subtleRgb: { r: 0.49, g: 0.38, b: 0.306 },
    ruleHex: '#cbb8a7',
    ruleRgb: { r: 0.796, g: 0.722, b: 0.655 },
    tintHex: '#f8f3ec',
    tintRgb: { r: 0.973, g: 0.953, b: 0.925 },
    textHex: '#3a291d',
    textRgb: { r: 0.227, g: 0.161, b: 0.114 },
  },
  grayscale: {
    id: 'grayscale',
    primaryHex: '#3f3f46',
    primaryRgb: { r: 0.247, g: 0.247, b: 0.275 },
    subtleHex: '#6b6b73',
    subtleRgb: { r: 0.42, g: 0.42, b: 0.451 },
    ruleHex: '#c8c8cc',
    ruleRgb: { r: 0.784, g: 0.784, b: 0.8 },
    tintHex: '#f4f4f5',
    tintRgb: { r: 0.957, g: 0.957, b: 0.961 },
    textHex: '#18181b',
    textRgb: { r: 0.094, g: 0.094, b: 0.106 },
  },
};

export const PAPER_SIZE_IDS: readonly PaperSizeId[] = ['a4', 'letter', 'a5'];
export const RULING_STYLE_IDS: readonly RulingStyleId[] = ['lined', 'dot', 'grid', 'blank'];
export const INK_THEME_IDS: readonly InkThemeId[] = ['charcoal', 'blueprint', 'sepia', 'grayscale'];

export interface CornellConfig {
  mode: CornellMode;
  paper: PaperSizeId;
  ruling: RulingStyleId;
  cueWidthPct: number;
  summaryHeightPct: number;
  lineSpacingMm: number;
  inkTheme: InkThemeId;
  marginTopMm: number;
  marginBottomMm: number;
  marginSideMm: number;
  showHeader: boolean;
  showSectionLabels: boolean;
  showPageNumbers: boolean;
  pageCount: number;
  course: string;
  topic: string;
  date: string;
  cueText: string;
  notesText: string;
  summaryText: string;
}

export const DEFAULT_CORNELL_CONFIG: CornellConfig = {
  mode: 'template',
  paper: 'a4',
  ruling: 'lined',
  cueWidthPct: 30,
  summaryHeightPct: 20,
  lineSpacingMm: 7,
  inkTheme: 'charcoal',
  marginTopMm: 14,
  marginBottomMm: 14,
  marginSideMm: 14,
  showHeader: true,
  showSectionLabels: true,
  showPageNumbers: true,
  pageCount: 1,
  course: '',
  topic: '',
  date: '',
  cueText: '',
  notesText: '',
  summaryText: '',
};

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HeaderGeometry {
  box: Rect;
  rowSplitY: number;
  dateSplitX: number;
  courseBox: Rect;
  dateBox: Rect;
  topicBox: Rect;
}

export interface ZoneGeometry {
  box: Rect;
  labelBar: Rect | null;
  inner: Rect;
}

export interface RulingMarks {
  horizontalYs: number[];
  verticalXs: number[];
  dotXs: number[];
  dotYs: number[];
  rowCount: number;
  colCount: number;
}

export interface CornellLayout {
  paper: PaperSpec;
  pageWidth: number;
  pageHeight: number;
  marginTopPt: number;
  marginBottomPt: number;
  marginSidePt: number;
  contentLeft: number;
  contentRight: number;
  contentWidth: number;
  contentTop: number;
  contentBottom: number;
  contentHeight: number;
  header: HeaderGeometry | null;
  body: Rect;
  mainHeight: number;
  summaryHeight: number;
  cueWidth: number;
  notesWidth: number;
  cue: ZoneGeometry;
  notes: ZoneGeometry;
  summary: ZoneGeometry;
  lineSpacingPt: number;
  textFontSizePt: number;
  footerY: number | null;
  cueRuling: RulingMarks;
  notesRuling: RulingMarks;
  summaryRuling: RulingMarks;
}

export interface SafeCornellParams {
  cueWidthPct: number;
  summaryHeightPct: number;
  lineSpacingMm: number;
  marginTopMm: number;
  marginBottomMm: number;
  marginSideMm: number;
  pageCount: number;
}

export interface PaginatedPageContent {
  pageNumber: number;
  cueLines: string[];
  notesLines: string[];
  summaryLines: string[];
}

export interface PaginationResult {
  pages: PaginatedPageContent[];
  pageCount: number;
  cueLinesPerPage: number;
  notesLinesPerPage: number;
  summaryLinesCapacity: number;
  truncated: boolean;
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

export function validateCornellConfig(config: CornellConfig): SafeCornellParams {
  return {
    cueWidthPct: Math.round(clamp(config.cueWidthPct, MIN_CUE_WIDTH_PCT, MAX_CUE_WIDTH_PCT)),
    summaryHeightPct: Math.round(
      clamp(config.summaryHeightPct, MIN_SUMMARY_HEIGHT_PCT, MAX_SUMMARY_HEIGHT_PCT),
    ),
    lineSpacingMm: round2(clamp(config.lineSpacingMm, MIN_LINE_SPACING_MM, MAX_LINE_SPACING_MM)),
    marginTopMm: round2(clamp(config.marginTopMm, MIN_MARGIN_MM, MAX_MARGIN_MM)),
    marginBottomMm: round2(clamp(config.marginBottomMm, MIN_MARGIN_MM, MAX_MARGIN_MM)),
    marginSideMm: round2(clamp(config.marginSideMm, MIN_MARGIN_MM, MAX_MARGIN_MM)),
    pageCount: Math.round(clamp(config.pageCount, MIN_PAGES, MAX_PAGES)),
  };
}

function makeZone(box: Rect, showLabel: boolean): ZoneGeometry {
  const labelHeight = showLabel ? Math.min(LABEL_BAR_HEIGHT_PT, box.height * 0.4) : 0;
  const labelBar: Rect | null = showLabel
    ? { x: box.x, y: box.y, width: box.width, height: round2(labelHeight) }
    : null;
  const inner: Rect = {
    x: box.x,
    y: round2(box.y + labelHeight),
    width: box.width,
    height: round2(Math.max(0, box.height - labelHeight)),
  };
  return { box, labelBar, inner };
}

export function computeRulingMarks(
  inner: Rect,
  ruling: RulingStyleId,
  lineSpacingPt: number,
): RulingMarks {
  if (ruling === 'blank' || inner.width <= 0 || inner.height <= 0 || lineSpacingPt <= 0) {
    return { horizontalYs: [], verticalXs: [], dotXs: [], dotYs: [], rowCount: 0, colCount: 0 };
  }

  const horizontalYs: number[] = [];
  const verticalXs: number[] = [];
  const dotXs: number[] = [];
  const dotYs: number[] = [];

  if (ruling === 'lined') {
    const startY = inner.y + lineSpacingPt;
    const endY = inner.y + inner.height - 2;
    for (let y = startY; y <= endY + 0.01; y += lineSpacingPt) {
      horizontalYs.push(round2(y));
    }
    return {
      horizontalYs,
      verticalXs,
      dotXs,
      dotYs,
      rowCount: horizontalYs.length,
      colCount: 0,
    };
  }

  if (ruling === 'grid') {
    const startY = inner.y + lineSpacingPt;
    const endY = inner.y + inner.height - 0.5;
    for (let y = startY; y <= endY + 0.01; y += lineSpacingPt) {
      horizontalYs.push(round2(y));
    }
    const startX = inner.x + lineSpacingPt;
    const endX = inner.x + inner.width - 0.5;
    for (let x = startX; x <= endX + 0.01; x += lineSpacingPt) {
      verticalXs.push(round2(x));
    }
    return {
      horizontalYs,
      verticalXs,
      dotXs,
      dotYs,
      rowCount: horizontalYs.length,
      colCount: verticalXs.length,
    };
  }

  // Dot grid: centered evenly inside the inner rect using lineSpacingPt pitch.
  const usableW = Math.max(0, inner.width - 12);
  const usableH = Math.max(0, inner.height - 12);
  const cols = Math.floor(usableW / lineSpacingPt);
  const rows = Math.floor(usableH / lineSpacingPt);
  if (cols >= 1 && rows >= 1) {
    const gridW = (cols - 1) * lineSpacingPt;
    const gridH = (rows - 1) * lineSpacingPt;
    const offsetX = inner.x + (inner.width - gridW) / 2;
    const offsetY = inner.y + (inner.height - gridH) / 2;
    for (let c = 0; c < cols; c += 1) {
      dotXs.push(round2(offsetX + c * lineSpacingPt));
    }
    for (let r = 0; r < rows; r += 1) {
      dotYs.push(round2(offsetY + r * lineSpacingPt));
    }
  }
  return {
    horizontalYs,
    verticalXs,
    dotXs,
    dotYs,
    rowCount: dotYs.length,
    colCount: dotXs.length,
  };
}

export function buildCornellLayout(config: CornellConfig): CornellLayout {
  const safe = validateCornellConfig(config);
  const paper = PAPER_SIZES[config.paper];
  const marginTopPt = round2(mmToPt(safe.marginTopMm));
  const marginBottomPt = round2(mmToPt(safe.marginBottomMm));
  const marginSidePt = round2(mmToPt(safe.marginSideMm));

  const contentLeft = marginSidePt;
  const contentRight = round2(paper.widthPt - marginSidePt);
  const contentWidth = round2(Math.max(120, contentRight - contentLeft));

  const contentTop = marginTopPt;
  const footerReserve = config.showPageNumbers ? FOOTER_RESERVE_PT : 0;
  const contentBottom = round2(paper.heightPt - marginBottomPt - footerReserve);
  const contentHeight = round2(Math.max(160, contentBottom - contentTop));
  const footerY = config.showPageNumbers ? round2(paper.heightPt - marginBottomPt - 2) : null;

  let header: HeaderGeometry | null = null;
  let bodyTop = contentTop;

  if (config.showHeader) {
    const headerHeight = config.paper === 'a5' ? 46 : 54;
    const rowSplitY = round2(contentTop + headerHeight / 2);
    const dateWidth = round2(Math.min(148, contentWidth * 0.3));
    const dateSplitX = round2(contentRight - dateWidth);

    header = {
      box: { x: contentLeft, y: contentTop, width: contentWidth, height: headerHeight },
      rowSplitY,
      dateSplitX,
      courseBox: {
        x: contentLeft,
        y: contentTop,
        width: round2(dateSplitX - contentLeft),
        height: round2(headerHeight / 2),
      },
      dateBox: {
        x: dateSplitX,
        y: contentTop,
        width: dateWidth,
        height: round2(headerHeight / 2),
      },
      topicBox: {
        x: contentLeft,
        y: rowSplitY,
        width: contentWidth,
        height: round2(headerHeight / 2),
      },
    };
    bodyTop = round2(contentTop + headerHeight + HEADER_GAP_PT);
  }

  const bodyHeight = round2(Math.max(100, contentBottom - bodyTop));
  const body: Rect = {
    x: contentLeft,
    y: bodyTop,
    width: contentWidth,
    height: bodyHeight,
  };

  // Enforce exact sums: cueWidth + notesWidth === contentWidth; mainHeight + summaryHeight === bodyHeight
  const summaryHeight = round2(bodyHeight * (safe.summaryHeightPct / 100));
  const mainHeight = round2(bodyHeight - summaryHeight);
  const cueWidth = round2(contentWidth * (safe.cueWidthPct / 100));
  const notesWidth = round2(contentWidth - cueWidth);

  const cue = makeZone(
    { x: contentLeft, y: bodyTop, width: cueWidth, height: mainHeight },
    config.showSectionLabels,
  );
  const notes = makeZone(
    { x: round2(contentLeft + cueWidth), y: bodyTop, width: notesWidth, height: mainHeight },
    config.showSectionLabels,
  );
  const summary = makeZone(
    { x: contentLeft, y: round2(bodyTop + mainHeight), width: contentWidth, height: summaryHeight },
    config.showSectionLabels,
  );

  const lineSpacingPt = round2(mmToPt(safe.lineSpacingMm));
  const textFontSizePt = round2(clamp(lineSpacingPt * 0.48, 8, 11));

  const cueRuling = computeRulingMarks(cue.inner, config.ruling, lineSpacingPt);
  const notesRuling = computeRulingMarks(notes.inner, config.ruling, lineSpacingPt);
  const summaryRuling = computeRulingMarks(summary.inner, config.ruling, lineSpacingPt);

  return {
    paper,
    pageWidth: paper.widthPt,
    pageHeight: paper.heightPt,
    marginTopPt,
    marginBottomPt,
    marginSidePt,
    contentLeft,
    contentRight,
    contentWidth,
    contentTop,
    contentBottom,
    contentHeight,
    header,
    body,
    mainHeight,
    summaryHeight,
    cueWidth,
    notesWidth,
    cue,
    notes,
    summary,
    lineSpacingPt,
    textFontSizePt,
    footerY,
    cueRuling,
    notesRuling,
    summaryRuling,
  };
}

function transliterateForWinAnsi(input: string): string {
  return input
    .replace(/\u0111/g, 'd')
    .replace(/\u0110/g, 'D')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u2022\u2023\u25E6\u2043\u2219]/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u21D2/g, '=>')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00F7/g, '/')
    .replace(/\u00B7/g, '.')
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

export function sanitizeWinAnsi(input: string): string {
  if (!input) return '';
  const mapped = transliterateForWinAnsi(input);
  let out = '';
  for (let i = 0; i < mapped.length; i += 1) {
    const code = mapped.charCodeAt(i);
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) {
      out += mapped[i];
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function sanitizeWinAnsiMultiline(input: string): string {
  if (!input) return '';
  const normalized = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n').map((line) => {
    const mapped = transliterateForWinAnsi(line);
    let out = '';
    for (let i = 0; i < mapped.length; i += 1) {
      const code = mapped.charCodeAt(i);
      if (code === 0x09) {
        out += '  ';
      } else if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) {
        out += mapped[i];
      }
    }
    return out.replace(/ {2,}/g, ' ').trimEnd();
  });
  return lines.join('\n');
}

export function estimateTextWidthPt(text: string, fontSizePt: number): number {
  let units = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === ' ') units += 0.28;
    else if ('ilIjtfr.,:;!\'|()[]'.includes(ch)) units += 0.28;
    else if ('mMwW@%'.includes(ch)) units += 0.85;
    else if (ch >= 'A' && ch <= 'Z') units += 0.67;
    else if (ch >= '0' && ch <= '9') units += 0.56;
    else units += 0.54;
  }
  return units * fontSizePt;
}

export function wrapTextToLines(
  rawText: string,
  maxWidthPt: number,
  fontSizePt: number,
  measure?: (text: string) => number,
): string[] {
  const safeText = sanitizeWinAnsiMultiline(rawText);
  if (!safeText.trim()) return [];
  const measureFn = measure ?? ((s: string) => estimateTextWidthPt(s, fontSizePt));
  const widthLimit = Math.max(20, maxWidthPt);
  const paragraphs = safeText.split('\n');
  const result: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      result.push('');
      continue;
    }

    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureFn(candidate) <= widthLimit) {
        current = candidate;
        continue;
      }

      if (current) {
        result.push(current);
        current = '';
      }

      if (measureFn(word) <= widthLimit) {
        current = word;
      } else {
        // Hard-break single long token cleanly across lines.
        let chunk = '';
        for (let i = 0; i < word.length; i += 1) {
          const next = chunk + word[i];
          if (chunk && measureFn(next) > widthLimit) {
            result.push(chunk);
            chunk = word[i];
          } else {
            chunk = next;
          }
        }
        current = chunk;
      }
    }

    if (current) {
      result.push(current);
    }
  }

  // Trim trailing completely empty lines
  while (result.length > 0 && result[result.length - 1] === '') {
    result.pop();
  }
  return result;
}

export function computeZoneLineCapacity(inner: Rect, lineSpacingPt: number): number {
  if (inner.height <= 0 || lineSpacingPt <= 0) return 1;
  const usableHeight = Math.max(lineSpacingPt, inner.height - TEXT_PAD_TOP_PT);
  return Math.max(1, Math.floor(usableHeight / lineSpacingPt));
}

export function computeLineBaselineYs(inner: Rect, lineSpacingPt: number, count: number): number[] {
  const ys: number[] = [];
  for (let i = 0; i < count; i += 1) {
    ys.push(round2(inner.y + (i + 1) * lineSpacingPt - 2.5));
  }
  return ys;
}

export function paginateEditorNotes(
  config: CornellConfig,
  layout: CornellLayout,
  measure?: (text: string) => number,
  measureCue?: (text: string) => number,
): PaginationResult {
  const cueWidth = Math.max(24, layout.cue.inner.width - TEXT_PAD_X_PT * 2);
  const notesWidth = Math.max(24, layout.notes.inner.width - TEXT_PAD_X_PT * 2);
  const summaryWidth = Math.max(24, layout.summary.inner.width - TEXT_PAD_X_PT * 2);

  const cueLinesAll = wrapTextToLines(
    config.cueText,
    cueWidth,
    layout.textFontSizePt,
    measureCue ?? measure,
  );
  const notesLinesAll = wrapTextToLines(config.notesText, notesWidth, layout.textFontSizePt, measure);
  const summaryLinesAll = wrapTextToLines(
    config.summaryText,
    summaryWidth,
    layout.textFontSizePt,
    measure,
  );

  const cueCap = computeZoneLineCapacity(layout.cue.inner, layout.lineSpacingPt);
  const notesCap = computeZoneLineCapacity(layout.notes.inner, layout.lineSpacingPt);
  const summaryCap = computeZoneLineCapacity(layout.summary.inner, layout.lineSpacingPt);

  const cuePages = Math.max(1, Math.ceil(cueLinesAll.length / cueCap));
  const notesPages = Math.max(1, Math.ceil(notesLinesAll.length / notesCap));
  const rawPageCount = Math.max(1, cuePages, notesPages);
  const pageCount = Math.min(MAX_PAGES, rawPageCount);
  const truncated = rawPageCount > MAX_PAGES || summaryLinesAll.length > summaryCap;

  const pages: PaginatedPageContent[] = [];
  for (let p = 0; p < pageCount; p += 1) {
    const isLastPage = p === pageCount - 1;
    pages.push({
      pageNumber: p + 1,
      cueLines: cueLinesAll.slice(p * cueCap, (p + 1) * cueCap),
      notesLines: notesLinesAll.slice(p * notesCap, (p + 1) * notesCap),
      summaryLines: isLastPage ? summaryLinesAll.slice(0, summaryCap) : [],
    });
  }

  return {
    pages,
    pageCount,
    cueLinesPerPage: cueCap,
    notesLinesPerPage: notesCap,
    summaryLinesCapacity: summaryCap,
    truncated,
  };
}

export function sanitizeOutputFilename(
  rawTopic: string,
  paper: PaperSizeId,
  mode: CornellMode,
): string {
  const fallback = mode === 'editor' ? 'cornell-study-notes' : `cornell-${paper}-template`;
  const base = sanitizeWinAnsi(rawTopic || fallback)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${base || fallback}.pdf`;
}

export function getTotalRulingCount(layout: CornellLayout): number {
  return layout.cueRuling.rowCount + layout.summaryRuling.rowCount;
}
