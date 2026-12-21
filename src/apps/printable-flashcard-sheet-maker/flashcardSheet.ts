export type PaperSizeId = 'letter' | 'a4';
export type OrientationId = 'portrait' | 'landscape';
export type GridId = '2x4' | '2x5' | '3x3' | '2x2';
export type FlipEdgeId = 'long' | 'short';
export type FlipAxis = 'columns' | 'rows';
export type CardThemeId = 'classic' | 'swiss' | 'indigo' | 'cream' | 'inksaver';
export type SheetSide = 'front' | 'back';
export type PreviewMode = 'both' | 'front' | 'back';
export type ExportDpi = 150 | 300;
export type StarterDeckId = 'spanish' | 'http' | 'periodic';

export type Flashcard = {
  id: string;
  front: string;
  back: string;
};

export type PaperSpec = {
  id: PaperSizeId;
  widthMm: number;
  heightMm: number;
  widthIn: number;
  heightIn: number;
  labelKey: string;
};

export type GridSpec = {
  id: GridId;
  cols: number;
  rows: number;
  cardsPerSheet: number;
  labelKey: string;
};

export type CardTheme = {
  id: CardThemeId;
  labelKey: string;
  frontBg: string;
  backBg: string;
  ink: string;
  mutedInk: string;
  accent: string;
  accentText: string;
  border: string;
  guide: string;
  emptyBorder: string;
  emptyFill: string;
  headerBg: string;
  headerInk: string;
  tagBg: string;
  tagInk: string;
  accentBarMm: number;
  borderWidthMm: number;
};

export type SheetOptions = {
  paperSize: PaperSizeId;
  orientation: OrientationId;
  grid: GridId;
  flipEdge: FlipEdgeId;
  theme: CardThemeId;
  cutGuides: boolean;
  foldMarks: boolean;
  showIndex: boolean;
  showSideTag: boolean;
  showHeader: boolean;
  cornerRadiusMm: number;
  marginMm: number;
  gapMm: number;
  fontScale: number;
};

export type SheetLabels = {
  deckTitle: string;
  frontLabel: string;
  backLabel: string;
  frontShort: string;
  backShort: string;
  pageLabel: string;
  flipHint: string;
  sheetAriaFront: string;
  sheetAriaBack: string;
};

export type SheetLine = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  orientation: 'h' | 'v';
};

export type FoldMark = {
  x: number;
  y: number;
  dx: number;
  dy: number;
};

export type SheetLayout = {
  widthMm: number;
  heightMm: number;
  cols: number;
  rows: number;
  cardsPerSheet: number;
  marginMm: number;
  gapMm: number;
  headerHeightMm: number;
  footerHeightMm: number;
  originXMm: number;
  originYMm: number;
  gridWidthMm: number;
  gridHeightMm: number;
  cardWidthMm: number;
  cardHeightMm: number;
  cornerRadiusMm: number;
  flipAxis: FlipAxis;
  cutLines: SheetLine[];
  foldMarks: FoldMark[];
};

export type SheetSlot = {
  indexInPage: number;
  globalIndex: number | null;
  row: number;
  col: number;
  sourceRow: number;
  sourceCol: number;
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
  card: Flashcard | null;
};

export type ParseWarning = {
  lineNumber: number;
  reason: 'missingDelimiter' | 'emptyFront' | 'emptyBack' | 'truncatedDeck' | 'truncatedText';
  raw: string;
};

export type ParseResult = {
  cards: Flashcard[];
  warnings: ParseWarning[];
  detectedFormat: 'pipe' | 'tab' | 'csv' | 'mixed' | 'empty';
};

export type WrappedText = {
  lines: string[];
  fontSizeMm: number;
  lineHeightMm: number;
};

export const BOUNDS = {
  maxCards: 120,
  maxTextLength: 240,
  maxBulkChars: 40_000,
  minMarginMm: 6,
  maxMarginMm: 20,
  minGapMm: 0,
  maxGapMm: 8,
  minCornerRadiusMm: 0,
  maxCornerRadiusMm: 8,
  minFontScale: 0.75,
  maxFontScale: 1.35,
} as const;

export const PAPER_SIZES: Record<PaperSizeId, PaperSpec> = {
  letter: {
    id: 'letter',
    widthMm: 215.9,
    heightMm: 279.4,
    widthIn: 8.5,
    heightIn: 11,
    labelKey: 'paperLetter',
  },
  a4: {
    id: 'a4',
    widthMm: 210,
    heightMm: 297,
    widthIn: 8.27,
    heightIn: 11.69,
    labelKey: 'paperA4',
  },
};

export const PAPER_ORDER: readonly PaperSizeId[] = ['letter', 'a4'];

export const GRIDS: Record<GridId, GridSpec> = {
  '2x4': { id: '2x4', cols: 2, rows: 4, cardsPerSheet: 8, labelKey: 'grid2x4' },
  '2x5': { id: '2x5', cols: 2, rows: 5, cardsPerSheet: 10, labelKey: 'grid2x5' },
  '3x3': { id: '3x3', cols: 3, rows: 3, cardsPerSheet: 9, labelKey: 'grid3x3' },
  '2x2': { id: '2x2', cols: 2, rows: 2, cardsPerSheet: 4, labelKey: 'grid2x2' },
};

export const GRID_ORDER: readonly GridId[] = ['2x4', '2x5', '3x3', '2x2'];

export const THEMES: Record<CardThemeId, CardTheme> = {
  classic: {
    id: 'classic',
    labelKey: 'themeClassic',
    frontBg: '#ffffff',
    backBg: '#f8fafc',
    ink: '#18181b',
    mutedInk: '#64748b',
    accent: '#334155',
    accentText: '#f8fafc',
    border: '#cbd5e1',
    guide: '#94a3b8',
    emptyBorder: '#e2e8f0',
    emptyFill: '#f8fafc',
    headerBg: '#f1f5f9',
    headerInk: '#334155',
    tagBg: '#e2e8f0',
    tagInk: '#334155',
    accentBarMm: 1.6,
    borderWidthMm: 0.35,
  },
  swiss: {
    id: 'swiss',
    labelKey: 'themeSwiss',
    frontBg: '#ffffff',
    backBg: '#fafafa',
    ink: '#0a0a0a',
    mutedInk: '#52525b',
    accent: '#dc2626',
    accentText: '#ffffff',
    border: '#d4d4d8',
    guide: '#71717a',
    emptyBorder: '#e4e4e7',
    emptyFill: '#fafafa',
    headerBg: '#0a0a0a',
    headerInk: '#fafafa',
    tagBg: '#fee2e2',
    tagInk: '#991b1b',
    accentBarMm: 2.0,
    borderWidthMm: 0.35,
  },
  indigo: {
    id: 'indigo',
    labelKey: 'themeIndigo',
    frontBg: '#ffffff',
    backBg: '#eef2ff',
    ink: '#1e1b4b',
    mutedInk: '#4338ca',
    accent: '#4f46e5',
    accentText: '#ffffff',
    border: '#c7d2fe',
    guide: '#818cf8',
    emptyBorder: '#e0e7ff',
    emptyFill: '#f5f7ff',
    headerBg: '#eef2ff',
    headerInk: '#312e81',
    tagBg: '#e0e7ff',
    tagInk: '#3730a3',
    accentBarMm: 1.8,
    borderWidthMm: 0.35,
  },
  cream: {
    id: 'cream',
    labelKey: 'themeCream',
    frontBg: '#fffdf7',
    backBg: '#fdf6e3',
    ink: '#292524',
    mutedInk: '#78716c',
    accent: '#b45309',
    accentText: '#fffbeb',
    border: '#dfd3bc',
    guide: '#a8987b',
    emptyBorder: '#ede4d2',
    emptyFill: '#fbf7ee',
    headerBg: '#f6eedc',
    headerInk: '#57534e',
    tagBg: '#f3e8cf',
    tagInk: '#92400e',
    accentBarMm: 1.6,
    borderWidthMm: 0.35,
  },
  inksaver: {
    id: 'inksaver',
    labelKey: 'themeInkSaver',
    frontBg: '#ffffff',
    backBg: '#ffffff',
    ink: '#000000',
    mutedInk: '#3f3f46',
    accent: '#000000',
    accentText: '#ffffff',
    border: '#000000',
    guide: '#52525b',
    emptyBorder: '#a1a1aa',
    emptyFill: '#ffffff',
    headerBg: '#ffffff',
    headerInk: '#000000',
    tagBg: '#ffffff',
    tagInk: '#000000',
    accentBarMm: 0.7,
    borderWidthMm: 0.3,
  },
};

export const THEME_ORDER: readonly CardThemeId[] = [
  'classic',
  'swiss',
  'indigo',
  'cream',
  'inksaver',
];

export const DEFAULT_OPTIONS: SheetOptions = {
  paperSize: 'letter',
  orientation: 'portrait',
  grid: '2x4',
  flipEdge: 'long',
  theme: 'indigo',
  cutGuides: true,
  foldMarks: true,
  showIndex: true,
  showSideTag: true,
  showHeader: true,
  cornerRadiusMm: 2.5,
  marginMm: 10,
  gapMm: 2,
  fontScale: 1,
};

export const STARTER_DECK_ORDER: readonly StarterDeckId[] = ['spanish', 'http', 'periodic'];

export const DEFAULT_STARTER_TEXTS: Record<StarterDeckId, string> = {
  spanish: [
    'Hola | Hello (informal greeting)',
    '¿Dónde está el baño? | Where is the bathroom?',
    'La cuenta, por favor | The check, please',
    '¿Cuánto cuesta? | How much does it cost?',
    'Una mesa para dos | A table for two',
    'Necesito ayuda | I need help',
    '¿Habla inglés? | Do you speak English?',
    'Está delicioso | It is delicious',
    'A la derecha / izquierda | To the right / left',
    '¡Muchas gracias! | Thank you very much!',
  ].join('\n'),
  http: [
    '200 OK | Request succeeded normally',
    '201 Created | New resource created on server',
    '301 Moved Permanently | Permanent redirect to new URL',
    '304 Not Modified | Cached response is still fresh',
    '400 Bad Request | Malformed syntax or invalid input',
    '401 Unauthorized | Authentication credentials required',
    '404 Not Found | Resource does not exist at URL',
    '500 Internal Server Error | Unhandled server-side failure',
  ].join('\n'),
  periodic: [
    'H — Hydrogen (1) | Lightest element; fuels stars & water',
    'He — Helium (2) | Inert noble gas; lighter than air',
    'C — Carbon (6) | Basis of all known organic chemistry',
    'N — Nitrogen (7) | 78% of Earth’s atmosphere',
    'O — Oxygen (8) | Essential for respiration & combustion',
    'Na — Sodium (11) | Soft reactive metal; part of table salt',
    'Fe — Iron (26) | Magnetic transition metal; core of steel',
    'Cu — Copper (29) | Warm ductile conductor used in wiring',
    'Au — Gold (79) | Dense noble metal resistant to tarnish',
  ].join('\n'),
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function round2(value: number): number {
  const sign = value < 0 ? -1 : 1;
  return (sign * Math.round(Math.abs(value) * 100 + 1e-9)) / 100;
}

export function mmToPx(mm: number, dpi: number): number {
  return Math.round((mm / 25.4) * dpi);
}

export function normalizeOptions(options: SheetOptions): SheetOptions {
  return {
    ...options,
    cornerRadiusMm: round2(clamp(options.cornerRadiusMm, BOUNDS.minCornerRadiusMm, BOUNDS.maxCornerRadiusMm)),
    marginMm: round2(clamp(options.marginMm, BOUNDS.minMarginMm, BOUNDS.maxMarginMm)),
    gapMm: round2(clamp(options.gapMm, BOUNDS.minGapMm, BOUNDS.maxGapMm)),
    fontScale: round2(clamp(options.fontScale, BOUNDS.minFontScale, BOUNDS.maxFontScale)),
  };
}

/**
 * Returns which grid axis must be mirrored on the back sheet so each answer
 * lands directly behind its matching front card when printed duplex:
 * - Portrait + long edge (vertical spine) -> mirror columns horizontally
 * - Portrait + short edge (top edge flip) -> mirror rows vertically
 * - Landscape + long edge (top edge flip) -> mirror rows vertically
 * - Landscape + short edge (vertical spine) -> mirror columns horizontally
 */
export function getFlipAxis(orientation: OrientationId, flipEdge: FlipEdgeId): FlipAxis {
  if (orientation === 'portrait') {
    return flipEdge === 'long' ? 'columns' : 'rows';
  }
  return flipEdge === 'long' ? 'rows' : 'columns';
}

export function mapBackCell(
  row: number,
  col: number,
  rows: number,
  cols: number,
  orientation: OrientationId,
  flipEdge: FlipEdgeId,
): { row: number; col: number } {
  const axis = getFlipAxis(orientation, flipEdge);
  if (axis === 'columns') {
    return { row, col: cols - 1 - col };
  }
  return { row: rows - 1 - row, col };
}

export function getPaperDimensionsMm(
  paperSize: PaperSizeId,
  orientation: OrientationId,
): { widthMm: number; heightMm: number } {
  const spec = PAPER_SIZES[paperSize];
  if (orientation === 'landscape') {
    return { widthMm: spec.heightMm, heightMm: spec.widthMm };
  }
  return { widthMm: spec.widthMm, heightMm: spec.heightMm };
}

export function getSheetCount(cardCount: number, grid: GridId): number {
  const perSheet = GRIDS[grid].cardsPerSheet;
  if (cardCount <= 0) return 1;
  return Math.ceil(cardCount / perSheet);
}

export function computeSheetLayout(options: SheetOptions): SheetLayout {
  const norm = normalizeOptions(options);
  const { widthMm, heightMm } = getPaperDimensionsMm(norm.paperSize, norm.orientation);
  const spec = GRIDS[norm.grid];
  const { cols, rows, cardsPerSheet } = spec;
  const flipAxis = getFlipAxis(norm.orientation, norm.flipEdge);

  const headerHeightMm = norm.showHeader ? 9.5 : 0;
  const footerHeightMm = 5;

  const usableW = Math.max(20, widthMm - norm.marginMm * 2);
  const usableH = Math.max(20, heightMm - norm.marginMm * 2 - headerHeightMm - footerHeightMm);

  const totalGapW = norm.gapMm * (cols - 1);
  const totalGapH = norm.gapMm * (rows - 1);

  const cardWidthMm = round2((usableW - totalGapW) / cols);
  const cardHeightMm = round2((usableH - totalGapH) / rows);

  const gridWidthMm = round2(cardWidthMm * cols + totalGapW);
  const gridHeightMm = round2(cardHeightMm * rows + totalGapH);

  const originXMm = round2((widthMm - gridWidthMm) / 2);
  const originYMm = round2(norm.marginMm + headerHeightMm + (usableH - gridHeightMm) / 2);

  const maxRadius = Math.min(cardWidthMm, cardHeightMm) * 0.25;
  const cornerRadiusMm = round2(Math.min(norm.cornerRadiusMm, maxRadius));

  const cutLines: SheetLine[] = [];
  const halfGap = norm.gapMm / 2;
  const cutExtend = Math.min(4.5, Math.max(2, norm.marginMm * 0.45));

  if (norm.cutGuides) {
    // Outer trim guides + interior gutter lines
    for (let c = 0; c <= cols; c++) {
      let x = originXMm;
      if (c === 0) {
        x = originXMm - halfGap;
      } else if (c === cols) {
        x = originXMm + gridWidthMm + halfGap;
      } else {
        x = originXMm + c * cardWidthMm + (c - 1) * norm.gapMm + halfGap;
      }
      cutLines.push({
        x1: round2(x),
        y1: round2(originYMm - halfGap - cutExtend),
        x2: round2(x),
        y2: round2(originYMm + gridHeightMm + halfGap + cutExtend),
        orientation: 'v',
      });
    }
    for (let r = 0; r <= rows; r++) {
      let y = originYMm;
      if (r === 0) {
        y = originYMm - halfGap;
      } else if (r === rows) {
        y = originYMm + gridHeightMm + halfGap;
      } else {
        y = originYMm + r * cardHeightMm + (r - 1) * norm.gapMm + halfGap;
      }
      cutLines.push({
        x1: round2(originXMm - halfGap - cutExtend),
        y1: round2(y),
        x2: round2(originXMm + gridWidthMm + halfGap + cutExtend),
        y2: round2(y),
        orientation: 'h',
      });
    }
  }

  const foldMarks: FoldMark[] = [];
  if (norm.foldMarks) {
    const tick = 2.6;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = round2(originXMm + c * (cardWidthMm + norm.gapMm));
        const cy = round2(originYMm + r * (cardHeightMm + norm.gapMm));
        const cx2 = round2(cx + cardWidthMm);
        const cy2 = round2(cy + cardHeightMm);
        foldMarks.push(
          { x: cx, y: cy, dx: tick, dy: tick },
          { x: cx2, y: cy, dx: -tick, dy: tick },
          { x: cx, y: cy2, dx: tick, dy: -tick },
          { x: cx2, y: cy2, dx: -tick, dy: -tick },
        );
      }
    }
  }

  return {
    widthMm: round2(widthMm),
    heightMm: round2(heightMm),
    cols,
    rows,
    cardsPerSheet,
    marginMm: norm.marginMm,
    gapMm: norm.gapMm,
    headerHeightMm,
    footerHeightMm,
    originXMm,
    originYMm,
    gridWidthMm,
    gridHeightMm,
    cardWidthMm,
    cardHeightMm,
    cornerRadiusMm,
    flipAxis,
    cutLines,
    foldMarks,
  };
}

export function buildSheetSlots(
  cards: readonly Flashcard[],
  pageIndex: number,
  options: SheetOptions,
  side: SheetSide,
): SheetSlot[] {
  const layout = computeSheetLayout(options);
  const { cols, rows, cardsPerSheet, originXMm, originYMm, cardWidthMm, cardHeightMm, gapMm } = layout;
  const safePage = Math.max(0, Math.min(pageIndex, getSheetCount(cards.length, options.grid) - 1));
  const startIndex = safePage * cardsPerSheet;

  const slots: SheetSlot[] = [];

  for (let i = 0; i < cardsPerSheet; i++) {
    const sourceRow = Math.floor(i / cols);
    const sourceCol = i % cols;
    const mapped =
      side === 'back'
        ? mapBackCell(sourceRow, sourceCol, rows, cols, options.orientation, options.flipEdge)
        : { row: sourceRow, col: sourceCol };

    const cardIdx = startIndex + i;
    const card = cardIdx < cards.length ? cards[cardIdx] : null;
    const xMm = round2(originXMm + mapped.col * (cardWidthMm + gapMm));
    const yMm = round2(originYMm + mapped.row * (cardHeightMm + gapMm));

    slots.push({
      indexInPage: i,
      globalIndex: card ? cardIdx + 1 : null,
      row: mapped.row,
      col: mapped.col,
      sourceRow,
      sourceCol,
      xMm,
      yMm,
      wMm: cardWidthMm,
      hMm: cardHeightMm,
      card,
    });
  }

  return slots.sort((a, b) => a.row - b.row || a.col - b.col);
}

/**
 * Parses a single RFC-4180 CSV line into fields (handles quoted commas & doubled quotes).
 */
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

function splitCardLine(raw: string): {
  front: string;
  back: string;
  format: 'pipe' | 'tab' | 'csv' | null;
} {
  const pipeIdx = raw.indexOf('|');
  if (pipeIdx !== -1) {
    return {
      front: raw.slice(0, pipeIdx).trim(),
      back: raw.slice(pipeIdx + 1).trim(),
      format: 'pipe',
    };
  }
  const tabIdx = raw.indexOf('\t');
  if (tabIdx !== -1) {
    return {
      front: raw.slice(0, tabIdx).trim(),
      back: raw.slice(tabIdx + 1).trim(),
      format: 'tab',
    };
  }
  if (raw.includes(',')) {
    const cols = parseCsvLine(raw);
    if (cols.length >= 2) {
      return {
        front: cols[0].trim(),
        back: cols.slice(1).join(', ').trim(),
        format: 'csv',
      };
    }
  }
  return { front: raw.trim(), back: '', format: null };
}

export function parseBulkCards(input: string): ParseResult {
  const clipped = input.slice(0, BOUNDS.maxBulkChars);
  const lines = clipped.split(/\r?\n/);
  const cards: Flashcard[] = [];
  const warnings: ParseWarning[] = [];
  const seenFormats = new Set<'pipe' | 'tab' | 'csv'>();

  let cardSeq = 1;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;

    if (cards.length >= BOUNDS.maxCards) {
      warnings.push({
        lineNumber: i + 1,
        reason: 'truncatedDeck',
        raw: raw.slice(0, 48),
      });
      break;
    }

    const parsed = splitCardLine(lines[i]);
    if (!parsed.format) {
      warnings.push({
        lineNumber: i + 1,
        reason: 'missingDelimiter',
        raw: raw.slice(0, 48),
      });
      continue;
    }

    seenFormats.add(parsed.format);

    if (!parsed.front) {
      warnings.push({
        lineNumber: i + 1,
        reason: 'emptyFront',
        raw: raw.slice(0, 48),
      });
      continue;
    }

    if (!parsed.back) {
      warnings.push({
        lineNumber: i + 1,
        reason: 'emptyBack',
        raw: raw.slice(0, 48),
      });
      continue;
    }

    const frontClipped = parsed.front.length > BOUNDS.maxTextLength;
    const backClipped = parsed.back.length > BOUNDS.maxTextLength;
    if (frontClipped || backClipped) {
      warnings.push({
        lineNumber: i + 1,
        reason: 'truncatedText',
        raw: raw.slice(0, 48),
      });
    }

    cards.push({
      id: `card-${cardSeq++}`,
      front: parsed.front.slice(0, BOUNDS.maxTextLength),
      back: parsed.back.slice(0, BOUNDS.maxTextLength),
    });
  }

  let detectedFormat: ParseResult['detectedFormat'] = 'empty';
  if (seenFormats.size === 1) {
    detectedFormat = Array.from(seenFormats)[0];
  } else if (seenFormats.size > 1) {
    detectedFormat = 'mixed';
  }

  return { cards, warnings, detectedFormat };
}

export function serializeCardsTxt(cards: readonly Flashcard[]): string {
  return cards.map((card) => `${card.front.replace(/\r?\n/g, ' ')} | ${card.back.replace(/\r?\n/g, ' ')}`).join('\n');
}

function escapeCsvCell(value: string): string {
  const cleaned = value.replace(/\r?\n/g, ' ');
  if (/[",\r\n]/.test(cleaned)) {
    return `"${cleaned.replace(/"/g, '""')}"`;
  }
  return cleaned;
}

export function serializeCardsCsv(cards: readonly Flashcard[], headerFront = 'Front', headerBack = 'Back'): string {
  const rows: string[] = [`${escapeCsvCell(headerFront)},${escapeCsvCell(headerBack)}`];
  for (const card of cards) {
    rows.push(`${escapeCsvCell(card.front)},${escapeCsvCell(card.back)}`);
  }
  return rows.join('\n');
}

function estimateCharWidthEm(ch: string): number {
  if (ch === ' ') return 0.28;
  if (/[ilIjtfr.,:;!'|()[\]]/.test(ch)) return 0.34;
  if (/[mwMWQO@#%]/.test(ch)) return 0.82;
  if (/[A-Z]/.test(ch)) return 0.64;
  if (/[^\u0000-\u00ff]/.test(ch)) {
    // Wider estimate for CJK or accented symbols
    return /[\u2e80-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(ch) ? 0.96 : 0.56;
  }
  return 0.52;
}

function estimateTextWidthMm(text: string, fontSizeMm: number): number {
  let sum = 0;
  for (const ch of text) {
    sum += estimateCharWidthEm(ch);
  }
  return sum * fontSizeMm;
}

function wrapSingleFontSize(text: string, maxWidthMm: number, fontSizeMm: number): string[] {
  const normalized = text.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normalized) return [''];

  const words = normalized.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (estimateTextWidthMm(candidate, fontSizeMm) <= maxWidthMm) {
      current = candidate;
      continue;
    }

    if (current) {
      lines.push(current);
      current = '';
    }

    if (estimateTextWidthMm(word, fontSizeMm) <= maxWidthMm) {
      current = word;
    } else {
      // Break an extra-long single token cleanly
      let chunk = '';
      for (const ch of word) {
        if (chunk && estimateTextWidthMm(chunk + ch, fontSizeMm) > maxWidthMm) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      current = chunk;
    }
  }

  if (current) lines.push(current);
  return lines;
}

/**
 * Computes balanced word-wrapped lines and auto-scaled font size in millimeters
 * so text fits comfortably inside each card on both front and back faces.
 */
export function fitCardText(
  text: string,
  boxWidthMm: number,
  boxHeightMm: number,
  side: SheetSide,
  fontScale: number,
): WrappedText {
  const scale = clamp(fontScale, BOUNDS.minFontScale, BOUNDS.maxFontScale);
  const baseMax = side === 'front' ? Math.min(8.2, boxHeightMm * 0.16) : Math.min(5.6, boxHeightMm * 0.115);
  const startSize = Math.max(2.6, baseMax * scale);
  const minSize = 2.15;
  const lineRatio = side === 'front' ? 1.24 : 1.32;

  let fontSizeMm = startSize;
  let lines = wrapSingleFontSize(text, boxWidthMm, fontSizeMm);

  while (fontSizeMm > minSize) {
    const totalH = lines.length * fontSizeMm * lineRatio;
    if (totalH <= boxHeightMm) {
      break;
    }
    fontSizeMm = Math.max(minSize, fontSizeMm - 0.3);
    lines = wrapSingleFontSize(text, boxWidthMm, fontSizeMm);
  }

  const lineHeightMm = round2(fontSizeMm * lineRatio);
  const maxLines = Math.max(1, Math.floor(boxHeightMm / lineHeightMm));
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    const last = kept[kept.length - 1];
    kept[kept.length - 1] = last.length > 3 ? `${last.slice(0, last.length - 1).trimEnd()}…` : last;
    lines = kept;
  }

  return {
    lines,
    fontSizeMm: round2(fontSizeMm),
    lineHeightMm,
  };
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function formatPaperSummary(paperSize: PaperSizeId, orientation: OrientationId): string {
  const dim = getPaperDimensionsMm(paperSize, orientation);
  return `${round2(dim.widthMm)}×${round2(dim.heightMm)} mm`;
}

export function buildSheetSvg(
  cards: readonly Flashcard[],
  pageIndex: number,
  options: SheetOptions,
  side: SheetSide,
  labels: SheetLabels,
): string {
  const norm = normalizeOptions(options);
  const layout = computeSheetLayout(norm);
  const theme = THEMES[norm.theme];
  const slots = buildSheetSlots(cards, pageIndex, norm, side);
  const totalPages = getSheetCount(cards.length, norm.grid);
  const clampedPage = Math.max(0, Math.min(pageIndex, totalPages - 1));
  const totalCards = cards.length;
  const sideLabel = side === 'front' ? labels.frontLabel : labels.backLabel;
  const sideShort = side === 'front' ? labels.frontShort : labels.backShort;
  const ariaLabel = side === 'front' ? labels.sheetAriaFront : labels.sheetAriaBack;

  const fontStack =
    "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.widthMm} ${layout.heightMm}" width="${layout.widthMm}mm" height="${layout.heightMm}mm" role="img" aria-label="${escapeXml(ariaLabel)}" style="background:#ffffff;font-family:${fontStack};direction:ltr;font-variant-numeric:tabular-nums;">`,
  );

  // Clean paper background
  parts.push(
    `<rect x="0" y="0" width="${layout.widthMm}" height="${layout.heightMm}" fill="#ffffff" />`,
  );

  // Optional subtle header strip inside top margin area
  if (norm.showHeader) {
    const hx = layout.originXMm;
    const hy = norm.marginMm;
    const hw = layout.gridWidthMm;
    const hh = 7;
    const pageText = `${labels.pageLabel} ${clampedPage + 1} / ${totalPages}`;
    parts.push(
      `<rect x="${hx}" y="${hy}" width="${hw}" height="${hh}" rx="1.4" ry="1.4" fill="${theme.headerBg}" stroke="${theme.border}" stroke-width="0.2" />`,
    );
    parts.push(
      `<text x="${round2(hx + 2.6)}" y="${round2(hy + 4.55)}" fill="${theme.headerInk}" font-size="2.9" font-weight="700">${escapeXml(labels.deckTitle)}</text>`,
    );
    parts.push(
      `<text x="${round2(hx + hw / 2)}" y="${round2(hy + 4.55)}" fill="${theme.headerInk}" font-size="2.6" font-weight="600" text-anchor="middle">${escapeXml(sideLabel)} · ${escapeXml(pageText)}</text>`,
    );
    parts.push(
      `<text x="${round2(hx + hw - 2.6)}" y="${round2(hy + 4.55)}" fill="${theme.headerInk}" font-size="2.35" font-weight="500" text-anchor="end">${escapeXml(labels.flipHint)}</text>`,
    );
  }

  // Optional dashed scissor cut guides across gutters
  if (norm.cutGuides) {
    for (const line of layout.cutLines) {
      parts.push(
        `<line x1="${line.x1}" y1="${line.y1}" x2="${line.x2}" y2="${line.y2}" stroke="${theme.guide}" stroke-width="0.24" stroke-dasharray="1.8 1.4" />`,
      );
    }
  }

  // Render every slot
  for (const slot of slots) {
    const r = layout.cornerRadiusMm;
    if (!slot.card) {
      parts.push(
        `<rect x="${slot.xMm}" y="${slot.yMm}" width="${slot.wMm}" height="${slot.hMm}" rx="${r}" ry="${r}" fill="${theme.emptyFill}" stroke="${theme.emptyBorder}" stroke-width="0.22" stroke-dasharray="1.4 1.4" />`,
      );
      continue;
    }

    const bg = side === 'front' ? theme.frontBg : theme.backBg;
    parts.push(
      `<rect x="${slot.xMm}" y="${slot.yMm}" width="${slot.wMm}" height="${slot.hMm}" rx="${r}" ry="${r}" fill="${bg}" stroke="${theme.border}" stroke-width="${theme.borderWidthMm}" />`,
    );

    // Crisp top accent bar
    if (theme.accentBarMm > 0) {
      const barY = round2(slot.yMm + 0.05);
      const barInset = Math.min(r * 0.55, 1.5);
      parts.push(
        `<rect x="${round2(slot.xMm + barInset)}" y="${barY}" width="${round2(slot.wMm - barInset * 2)}" height="${theme.accentBarMm}" rx="${round2(Math.min(0.8, theme.accentBarMm / 2))}" fill="${theme.accent}" opacity="${side === 'front' ? '1' : '0.68'}" />`,
      );
    }

    const padX = Math.max(3.6, slot.wMm * 0.08);
    const padTop = theme.accentBarMm + (norm.showSideTag ? 6.4 : 4.2);
    const padBottom = norm.showIndex ? 6.4 : 4.2;

    if (norm.showSideTag) {
      const tagW = Math.max(8, sideShort.length * 1.9 + 3.8);
      const tagH = 3.8;
      const tagX = round2(slot.xMm + padX * 0.65);
      const tagY = round2(slot.yMm + theme.accentBarMm + 2.0);
      parts.push(
        `<rect x="${tagX}" y="${tagY}" width="${round2(tagW)}" height="${tagH}" rx="0.9" fill="${theme.tagBg}" ${norm.theme === 'inksaver' ? `stroke="${theme.border}" stroke-width="0.2"` : ''} />`,
      );
      parts.push(
        `<text x="${round2(tagX + tagW / 2)}" y="${round2(tagY + 2.65)}" fill="${theme.tagInk}" font-size="2.0" font-weight="700" text-anchor="middle" letter-spacing="0.2">${escapeXml(sideShort)}</text>`,
      );
    }

    const text = side === 'front' ? slot.card.front : slot.card.back;
    const textBoxW = Math.max(12, slot.wMm - padX * 2);
    const textBoxH = Math.max(8, slot.hMm - padTop - padBottom);
    const wrapped = fitCardText(text, textBoxW, textBoxH, side, norm.fontScale);
    const totalTextH = wrapped.lines.length * wrapped.lineHeightMm;
    const centerX = round2(slot.xMm + slot.wMm / 2);
    const startY = round2(
      slot.yMm + padTop + (textBoxH - totalTextH) / 2 + wrapped.fontSizeMm * 0.85,
    );
    const fontWeight = side === 'front' ? 700 : 500;
    const fillColor = side === 'front' ? theme.ink : theme.ink;

    for (let li = 0; li < wrapped.lines.length; li++) {
      const ly = round2(startY + li * wrapped.lineHeightMm);
      parts.push(
        `<text x="${centerX}" y="${ly}" fill="${fillColor}" font-size="${wrapped.fontSizeMm}" font-weight="${fontWeight}" text-anchor="middle">${escapeXml(wrapped.lines[li])}</text>`,
      );
    }

    if (norm.showIndex && slot.globalIndex !== null) {
      const idxText = `#${slot.globalIndex} / ${totalCards}`;
      parts.push(
        `<text x="${round2(slot.xMm + slot.wMm - padX * 0.65)}" y="${round2(slot.yMm + slot.hMm - 2.3)}" fill="${theme.mutedInk}" font-size="2.1" font-weight="600" text-anchor="end">${escapeXml(idxText)}</text>`,
      );
    }
  }

  // Optional corner fold / crop registration marks
  if (norm.foldMarks) {
    for (const mark of layout.foldMarks) {
      parts.push(
        `<path d="M ${round2(mark.x + mark.dx)} ${mark.y} L ${mark.x} ${mark.y} L ${mark.x} ${round2(mark.y + mark.dy)}" fill="none" stroke="${theme.mutedInk}" stroke-width="0.22" stroke-linecap="square" opacity="0.65" />`,
      );
    }
  }

  // Bottom tiny technical footer
  const paperSummary = formatPaperSummary(norm.paperSize, norm.orientation);
  const footY = round2(layout.heightMm - Math.max(2.6, norm.marginMm * 0.42));
  parts.push(
    `<text x="${layout.originXMm}" y="${footY}" fill="${theme.mutedInk}" font-size="2.1">${escapeXml(paperSummary)} · ${layout.cols}×${layout.rows}</text>`,
  );
  parts.push(
    `<text x="${round2(layout.originXMm + layout.gridWidthMm)}" y="${footY}" fill="${theme.mutedInk}" font-size="2.1" text-anchor="end">${escapeXml(sideLabel)} · ${clampedPage + 1}/${totalPages}</text>`,
  );

  parts.push('</svg>');
  return parts.join('\n');
}
