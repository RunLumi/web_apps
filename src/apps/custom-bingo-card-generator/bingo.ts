export type BingoMode = 'custom' | 'numbers75' | 'numbers90';
export type GridSize = 3 | 4 | 5;
export type PaperSize = 'letter' | 'a4';
export type CardsPerPage = 1 | 2 | 4;
export type ThemeId =
  | 'classic-ink'
  | 'sage-botanical'
  | 'ocean-blue'
  | 'terracotta'
  | 'playful-pastel'
  | 'high-contrast-bw';
export type PresetId = 'remote-work' | 'road-trip' | 'classic-75' | 'kids-nature' | 'blank';

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface BingoTheme {
  id: ThemeId;
  bgHex: string;
  headerBgHex: string;
  headerTextHex: string;
  accentHex: string;
  tintHex: string;
  borderHex: string;
  gridHex: string;
  textHex: string;
  mutedHex: string;
  freeBgHex: string;
  freeTextHex: string;
  dabHex: string;
  dabTextHex: string;
  winBgHex: string;
  winBorderHex: string;
  bgRgb: Rgb;
  headerBgRgb: Rgb;
  headerTextRgb: Rgb;
  accentRgb: Rgb;
  tintRgb: Rgb;
  borderRgb: Rgb;
  gridRgb: Rgb;
  textRgb: Rgb;
  mutedRgb: Rgb;
  freeBgRgb: Rgb;
  freeTextRgb: Rgb;
  isTonerSaver?: boolean;
}

export interface BingoCell {
  index: number;
  row: number;
  col: number;
  text: string;
  isFree: boolean;
  columnLetter: string;
  numericValue?: number;
}

export interface BingoCard {
  cardNumber: number;
  title: string;
  columns: string[];
  size: GridSize;
  cells: BingoCell[];
  signature: string;
}

export interface WinningLine {
  kind: 'row' | 'col' | 'diag';
  index: number;
  cellIndices: number[];
}

export interface BingoConfig {
  mode: BingoMode;
  title: string;
  columnLetters: string;
  gridSize: GridSize;
  cardCount: number;
  useFreeCenter: boolean;
  freeLabel: string;
  seed: string;
  itemsText: string;
  theme: ThemeId;
  paperSize: PaperSize;
  cardsPerPage: CardsPerPage;
  includeCallerSheet: boolean;
  showCardNumber: boolean;
  showSeedFooter: boolean;
}

export type ValidationErrorCode =
  | 'invalid-card-count'
  | 'too-few-items'
  | 'too-many-items'
  | 'cannot-generate-unique';

export interface BingoValidationError {
  code: ValidationErrorCode;
  needed?: number;
  have?: number;
  max?: number;
}

export interface DeckStats {
  cardCount: number;
  uniqueCards: number;
  totalSquares: number;
  playableSquares: number;
  poolSize: number;
  pagesNeeded: number;
  callerPagesEstimate: number;
  totalPagesEstimate: number;
  cardsPerPage: CardsPerPage;
}

export interface GeneratedDeck {
  ok: true;
  cards: BingoCard[];
  callerPool: string[];
  callerColumns: { letter: string; items: string[] }[];
  stats: DeckStats;
  seedNormalized: string;
  seedHash: number;
}

export interface FailedDeck {
  ok: false;
  error: BingoValidationError;
  poolSize: number;
  requiredSquares: number;
}

export type DeckResult = GeneratedDeck | FailedDeck;

export interface PresetTemplate {
  id: PresetId;
  mode: BingoMode;
  gridSize: GridSize;
  useFreeCenter: boolean;
  seed: string;
  theme: ThemeId;
  defaultColumns: string;
}

export const MIN_CARDS = 1;
export const MAX_CARDS = 50;
export const MAX_CUSTOM_ITEMS = 200;
export const MAX_ITEM_LENGTH = 90;
export const DEFAULT_FREE_LABEL = 'FREE';

export const PAPER_DIMENSIONS_PT: Record<PaperSize, { width: number; height: number }> = {
  letter: { width: 612, height: 792 },
  a4: { width: 595.28, height: 841.89 },
};

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return {
    r: ((n >> 16) & 255) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
  };
}

function makeTheme(
  spec: Omit<
    BingoTheme,
    | 'bgRgb'
    | 'headerBgRgb'
    | 'headerTextRgb'
    | 'accentRgb'
    | 'tintRgb'
    | 'borderRgb'
    | 'gridRgb'
    | 'textRgb'
    | 'mutedRgb'
    | 'freeBgRgb'
    | 'freeTextRgb'
  >,
): BingoTheme {
  return {
    ...spec,
    bgRgb: hexToRgb(spec.bgHex),
    headerBgRgb: hexToRgb(spec.headerBgHex),
    headerTextRgb: hexToRgb(spec.headerTextHex),
    accentRgb: hexToRgb(spec.accentHex),
    tintRgb: hexToRgb(spec.tintHex),
    borderRgb: hexToRgb(spec.borderHex),
    gridRgb: hexToRgb(spec.gridHex),
    textRgb: hexToRgb(spec.textHex),
    mutedRgb: hexToRgb(spec.mutedHex),
    freeBgRgb: hexToRgb(spec.freeBgHex),
    freeTextRgb: hexToRgb(spec.freeTextHex),
  };
}

export const BINGO_THEMES: Record<ThemeId, BingoTheme> = {
  'classic-ink': makeTheme({
    id: 'classic-ink',
    bgHex: '#ffffff',
    headerBgHex: '#18181b',
    headerTextHex: '#ffffff',
    accentHex: '#b45309',
    tintHex: '#f4f4f5',
    borderHex: '#18181b',
    gridHex: '#a1a1aa',
    textHex: '#18181b',
    mutedHex: '#52525b',
    freeBgHex: '#fef3c7',
    freeTextHex: '#78350f',
    dabHex: '#b45309',
    dabTextHex: '#ffffff',
    winBgHex: '#fde68a',
    winBorderHex: '#92400e',
  }),
  'sage-botanical': makeTheme({
    id: 'sage-botanical',
    bgHex: '#fcfdfb',
    headerBgHex: '#2c4a3e',
    headerTextHex: '#f4f8f5',
    accentHex: '#4d7c66',
    tintHex: '#eef4f0',
    borderHex: '#2c4a3e',
    gridHex: '#9eb8a8',
    textHex: '#1f332b',
    mutedHex: '#526b5e',
    freeBgHex: '#dce9e0',
    freeTextHex: '#1f332b',
    dabHex: '#3c6e57',
    dabTextHex: '#ffffff',
    winBgHex: '#c6e2d0',
    winBorderHex: '#204133',
  }),
  'ocean-blue': makeTheme({
    id: 'ocean-blue',
    bgHex: '#fafcff',
    headerBgHex: '#1e3a5f',
    headerTextHex: '#f0f6fc',
    accentHex: '#2563eb',
    tintHex: '#eff5fb',
    borderHex: '#1e3a5f',
    gridHex: '#9eb9d6',
    textHex: '#142942',
    mutedHex: '#4b6584',
    freeBgHex: '#dbeafe',
    freeTextHex: '#1e3a8a',
    dabHex: '#1d4ed8',
    dabTextHex: '#ffffff',
    winBgHex: '#bfdbfe',
    winBorderHex: '#1e3a8a',
  }),
  terracotta: makeTheme({
    id: 'terracotta',
    bgHex: '#fffcfa',
    headerBgHex: '#7c2d12',
    headerTextHex: '#fff7ed',
    accentHex: '#c2410c',
    tintHex: '#fbf2ed',
    borderHex: '#7c2d12',
    gridHex: '#d6a992',
    textHex: '#431407',
    mutedHex: '#7c4d3a',
    freeBgHex: '#ffedd5',
    freeTextHex: '#9a3412',
    dabHex: '#c2410c',
    dabTextHex: '#ffffff',
    winBgHex: '#fed7aa',
    winBorderHex: '#7c2d12',
  }),
  'playful-pastel': makeTheme({
    id: 'playful-pastel',
    bgHex: '#fffdfe',
    headerBgHex: '#5b3a70',
    headerTextHex: '#fdf7ff',
    accentHex: '#c04e79',
    tintHex: '#f6f0fa',
    borderHex: '#6b4782',
    gridHex: '#cbb4db',
    textHex: '#3b234a',
    mutedHex: '#6e5280',
    freeBgHex: '#fce7f3',
    freeTextHex: '#9d174d',
    dabHex: '#be185d',
    dabTextHex: '#ffffff',
    winBgHex: '#fbcfe8',
    winBorderHex: '#831843',
  }),
  'high-contrast-bw': makeTheme({
    id: 'high-contrast-bw',
    bgHex: '#ffffff',
    headerBgHex: '#ffffff',
    headerTextHex: '#000000',
    accentHex: '#000000',
    tintHex: '#ffffff',
    borderHex: '#000000',
    gridHex: '#000000',
    textHex: '#000000',
    mutedHex: '#262626',
    freeBgHex: '#e5e5e5',
    freeTextHex: '#000000',
    dabHex: '#000000',
    dabTextHex: '#ffffff',
    winBgHex: '#d4d4d4',
    winBorderHex: '#000000',
    isTonerSaver: true,
  }),
};

export const THEME_ORDER: ThemeId[] = [
  'classic-ink',
  'sage-botanical',
  'ocean-blue',
  'terracotta',
  'playful-pastel',
  'high-contrast-bw',
];

export const PRESET_TEMPLATES: Record<PresetId, PresetTemplate> = {
  'remote-work': {
    id: 'remote-work',
    mode: 'custom',
    gridSize: 5,
    useFreeCenter: true,
    seed: 'remote-2026',
    theme: 'ocean-blue',
    defaultColumns: 'BINGO',
  },
  'road-trip': {
    id: 'road-trip',
    mode: 'custom',
    gridSize: 5,
    useFreeCenter: true,
    seed: 'roadtrip-2026',
    theme: 'terracotta',
    defaultColumns: 'DRIVE',
  },
  'classic-75': {
    id: 'classic-75',
    mode: 'numbers75',
    gridSize: 5,
    useFreeCenter: true,
    seed: 'classic-75',
    theme: 'classic-ink',
    defaultColumns: 'BINGO',
  },
  'kids-nature': {
    id: 'kids-nature',
    mode: 'custom',
    gridSize: 3,
    useFreeCenter: true,
    seed: 'nature-3x3',
    theme: 'sage-botanical',
    defaultColumns: 'FUN',
  },
  blank: {
    id: 'blank',
    mode: 'custom',
    gridSize: 5,
    useFreeCenter: true,
    seed: 'custom-01',
    theme: 'high-contrast-bw',
    defaultColumns: 'BINGO',
  },
};

export const PRESET_ORDER: PresetId[] = [
  'remote-work',
  'road-trip',
  'classic-75',
  'kids-nature',
  'blank',
];

/**
 * Deterministic 32-bit FNV-1a hash so any string seed produces the same uint32 across runtimes.
 */
export function hashSeed(seed: string): number {
  const normalized = seed.trim() || 'bingo-default';
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Mulberry32 seeded PRNG returning values in [0, 1).
 */
export function createRng(seed: string | number): () => number {
  let state = (typeof seed === 'number' ? seed : hashSeed(seed)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Non-mutating Fisher-Yates shuffle driven by a deterministic PRNG.
 */
export function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function canHaveFreeCenter(size: GridSize): boolean {
  return size === 3 || size === 5;
}

export function centerCellIndex(size: GridSize): number {
  const mid = Math.floor(size / 2);
  return mid * size + mid;
}

export function requiredSquareCount(size: GridSize, useFreeCenter: boolean): number {
  const total = size * size;
  return useFreeCenter && canHaveFreeCenter(size) ? total - 1 : total;
}

/**
 * Parses a custom column header string into an exact array of `size` column headers.
 * Supports either single characters (`BINGO`) or separator-delimited labels (`B,I,N,G,O` / `M-E-E-T-S`).
 */
export function parseColumnHeaders(raw: string, size: GridSize): string[] {
  const fallback = size === 3 ? ['F', 'U', 'N'] : size === 4 ? ['P', 'L', 'A', 'Y'] : ['B', 'I', 'N', 'G', 'O'];
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  let tokens: string[];
  if (/[\s,|/-]/.test(trimmed)) {
    tokens = trimmed
      .split(/[\s,|/-]+/)
      .map((part) => part.trim())
      .filter(Boolean);
  } else {
    tokens = Array.from(trimmed);
  }

  const out: string[] = [];
  for (let i = 0; i < size; i += 1) {
    const token = tokens[i];
    out.push((token && token.slice(0, 6)) || fallback[i]);
  }
  return out;
}

/**
 * Parses newline-delimited custom Bingo prompts, trims whitespace, truncates excessively long entries,
 * and deduplicates case-insensitively while preserving the first occurrence's casing.
 */
export function parseCustomItems(text: string): string[] {
  const seen = new Set<string>();
  const items: string[] = [];
  const lines = text.split(/\r?\n/);

  for (const rawLine of lines) {
    const cleaned = rawLine.replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;
    const clipped = cleaned.length > MAX_ITEM_LENGTH ? cleaned.slice(0, MAX_ITEM_LENGTH).trim() : cleaned;
    const key = clipped.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(clipped);
  }

  return items;
}

/**
 * Returns exact numeric ranges for classic 1–75 or 1–90 Bingo.
 * For 5×5 classic 1–75: exact B(1–15), I(16–30), N(31–45), G(46–60), O(61–75).
 */
export function getNumberColumnRanges(
  mode: 'numbers75' | 'numbers90',
  size: GridSize,
): Array<{ min: number; max: number }> {
  if (mode === 'numbers75' && size === 5) {
    return [
      { min: 1, max: 15 },
      { min: 16, max: 30 },
      { min: 31, max: 45 },
      { min: 46, max: 60 },
      { min: 61, max: 75 },
    ];
  }

  const totalMax = mode === 'numbers75' ? 75 : 90;
  const ranges: Array<{ min: number; max: number }> = [];
  const baseCount = Math.floor(totalMax / size);
  const remainder = totalMax % size;
  let cursor = 1;

  for (let c = 0; c < size; c += 1) {
    const count = baseCount + (c < remainder ? 1 : 0);
    ranges.push({ min: cursor, max: cursor + count - 1 });
    cursor += count;
  }
  return ranges;
}

function buildRangeArray(min: number, max: number): number[] {
  const arr: number[] = [];
  for (let n = min; n <= max; n += 1) arr.push(n);
  return arr;
}

export function buildCallerColumns(
  mode: BingoMode,
  size: GridSize,
  columnLetters: string[],
  customItems: string[],
): { pool: string[]; columns: { letter: string; items: string[] }[] } {
  if (mode === 'numbers75') {
    const ranges = getNumberColumnRanges('numbers75', size);
    const columns = ranges.map((range, colIdx) => {
      const letter = columnLetters[colIdx] ?? String(colIdx + 1);
      const items = buildRangeArray(range.min, range.max).map((n) => `${letter}-${n}`);
      return { letter, items };
    });
    return {
      pool: columns.flatMap((c) => c.items),
      columns,
    };
  }

  if (mode === 'numbers90') {
    const columns: { letter: string; items: string[] }[] = [];
    for (let decade = 0; decade < 9; decade += 1) {
      const min = decade * 10 + 1;
      const max = min + 9;
      columns.push({
        letter: `${min}–${max}`,
        items: buildRangeArray(min, max).map((n) => String(n)),
      });
    }
    return {
      pool: columns.flatMap((c) => c.items),
      columns,
    };
  }

  const chunkSize = Math.max(1, Math.ceil(customItems.length / 3));
  const columns: { letter: string; items: string[] }[] = [];
  for (let i = 0; i < customItems.length; i += chunkSize) {
    columns.push({
      letter: `${i + 1}–${Math.min(i + chunkSize, customItems.length)}`,
      items: customItems.slice(i, i + chunkSize),
    });
  }
  return { pool: customItems.slice(), columns };
}

function makeCardSignature(cells: BingoCell[]): string {
  return cells.map((cell) => (cell.isFree ? '__FREE__' : cell.text.toLowerCase())).join('|');
}

function buildCustomCard(
  cardNumber: number,
  title: string,
  columns: string[],
  size: GridSize,
  useFreeCenter: boolean,
  freeLabel: string,
  pool: string[],
  rng: () => number,
): BingoCard {
  const effectiveFree = useFreeCenter && canHaveFreeCenter(size);
  const centerIdx = centerCellIndex(size);
  const picked = shuffleWithRng(pool, rng);
  let cursor = 0;
  const cells: BingoCell[] = [];

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const index = row * size + col;
      const isFree = effectiveFree && index === centerIdx;
      const text = isFree ? freeLabel : picked[cursor++];
      cells.push({
        index,
        row,
        col,
        text,
        isFree,
        columnLetter: columns[col] ?? '',
      });
    }
  }

  return {
    cardNumber,
    title,
    columns,
    size,
    cells,
    signature: makeCardSignature(cells),
  };
}

function buildNumberCard(
  cardNumber: number,
  title: string,
  columns: string[],
  size: GridSize,
  mode: 'numbers75' | 'numbers90',
  useFreeCenter: boolean,
  freeLabel: string,
  rng: () => number,
): BingoCard {
  const effectiveFree = useFreeCenter && canHaveFreeCenter(size);
  const centerRow = Math.floor(size / 2);
  const centerCol = Math.floor(size / 2);
  const ranges = getNumberColumnRanges(mode, size);

  const columnValues: number[][] = ranges.map((range, col) => {
    const neededInCol = effectiveFree && col === centerCol ? size - 1 : size;
    const pool = buildRangeArray(range.min, range.max);
    return shuffleWithRng(pool, rng).slice(0, neededInCol);
  });

  const colCursors = new Array<number>(size).fill(0);
  const cells: BingoCell[] = [];

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const index = row * size + col;
      const isFree = effectiveFree && row === centerRow && col === centerCol;
      if (isFree) {
        cells.push({
          index,
          row,
          col,
          text: freeLabel,
          isFree: true,
          columnLetter: columns[col] ?? '',
        });
      } else {
        const val = columnValues[col][colCursors[col]++];
        cells.push({
          index,
          row,
          col,
          text: String(val),
          isFree: false,
          columnLetter: columns[col] ?? '',
          numericValue: val,
        });
      }
    }
  }

  return {
    cardNumber,
    title,
    columns,
    size,
    cells,
    signature: makeCardSignature(cells),
  };
}

export function estimateCallerPages(mode: BingoMode, poolSize: number): number {
  if (mode === 'numbers75' || mode === 'numbers90') return 1;
  return Math.max(1, Math.ceil(poolSize / 48));
}

export function generateBingoDeck(config: BingoConfig): DeckResult {
  const size = config.gridSize;
  const effectiveFree = config.useFreeCenter && canHaveFreeCenter(size);
  const freeLabel = config.freeLabel.trim() || DEFAULT_FREE_LABEL;
  const needed = requiredSquareCount(size, effectiveFree);
  const customItems = config.mode === 'custom' ? parseCustomItems(config.itemsText) : [];
  const poolSize =
    config.mode === 'numbers75' ? 75 : config.mode === 'numbers90' ? 90 : customItems.length;

  if (
    !Number.isInteger(config.cardCount) ||
    config.cardCount < MIN_CARDS ||
    config.cardCount > MAX_CARDS
  ) {
    return {
      ok: false,
      error: { code: 'invalid-card-count', needed: MIN_CARDS, max: MAX_CARDS },
      poolSize,
      requiredSquares: needed,
    };
  }

  if (config.mode === 'custom') {
    if (customItems.length < needed) {
      return {
        ok: false,
        error: { code: 'too-few-items', needed, have: customItems.length },
        poolSize,
        requiredSquares: needed,
      };
    }
    if (customItems.length > MAX_CUSTOM_ITEMS) {
      return {
        ok: false,
        error: { code: 'too-many-items', max: MAX_CUSTOM_ITEMS, have: customItems.length },
        poolSize,
        requiredSquares: needed,
      };
    }
  }

  const columns = parseColumnHeaders(config.columnLetters, size);
  const title = config.title.trim() || columns.join('');
  const seedNormalized = config.seed.trim() || 'bingo-default';
  const seedHash = hashSeed(seedNormalized);
  const rng = createRng(seedHash);

  const cards: BingoCard[] = [];
  const seen = new Set<string>();
  const maxAttempts = Math.max(500, config.cardCount * 40);
  let attempts = 0;

  while (cards.length < config.cardCount && attempts < maxAttempts) {
    attempts += 1;
    const cardNumber = cards.length + 1;
    const candidate =
      config.mode === 'custom'
        ? buildCustomCard(cardNumber, title, columns, size, effectiveFree, freeLabel, customItems, rng)
        : buildNumberCard(cardNumber, title, columns, size, config.mode, effectiveFree, freeLabel, rng);

    if (seen.has(candidate.signature)) continue;
    seen.add(candidate.signature);
    cards.push(candidate);
  }

  if (cards.length < config.cardCount) {
    return {
      ok: false,
      error: { code: 'cannot-generate-unique', needed: config.cardCount, have: cards.length },
      poolSize,
      requiredSquares: needed,
    };
  }

  const caller = buildCallerColumns(config.mode, size, columns, customItems);
  const cardPages = Math.ceil(cards.length / config.cardsPerPage);
  const callerPages = config.includeCallerSheet ? estimateCallerPages(config.mode, caller.pool.length) : 0;

  return {
    ok: true,
    cards,
    callerPool: caller.pool,
    callerColumns: caller.columns,
    seedNormalized,
    seedHash,
    stats: {
      cardCount: cards.length,
      uniqueCards: seen.size,
      totalSquares: size * size,
      playableSquares: needed,
      poolSize: caller.pool.length,
      pagesNeeded: cardPages,
      callerPagesEstimate: callerPages,
      totalPagesEstimate: cardPages + callerPages,
      cardsPerPage: config.cardsPerPage,
    },
  };
}

/**
 * Checks all rows, columns, and both main diagonals for completed Bingo lines.
 */
export function detectWinningLines(
  size: GridSize,
  markedIndices: ReadonlySet<number>,
): WinningLine[] {
  const lines: WinningLine[] = [];

  for (let row = 0; row < size; row += 1) {
    const indices: number[] = [];
    for (let col = 0; col < size; col += 1) indices.push(row * size + col);
    if (indices.every((i) => markedIndices.has(i))) {
      lines.push({ kind: 'row', index: row, cellIndices: indices });
    }
  }

  for (let col = 0; col < size; col += 1) {
    const indices: number[] = [];
    for (let row = 0; row < size; row += 1) indices.push(row * size + col);
    if (indices.every((i) => markedIndices.has(i))) {
      lines.push({ kind: 'col', index: col, cellIndices: indices });
    }
  }

  const mainDiag: number[] = [];
  const antiDiag: number[] = [];
  for (let i = 0; i < size; i += 1) {
    mainDiag.push(i * size + i);
    antiDiag.push(i * size + (size - 1 - i));
  }
  if (mainDiag.every((i) => markedIndices.has(i))) {
    lines.push({ kind: 'diag', index: 0, cellIndices: mainDiag });
  }
  if (antiDiag.every((i) => markedIndices.has(i))) {
    lines.push({ kind: 'diag', index: 1, cellIndices: antiDiag });
  }

  return lines;
}

export function getWinningCellSet(lines: readonly WinningLine[]): Set<number> {
  const set = new Set<number>();
  for (const line of lines) {
    for (const idx of line.cellIndices) set.add(idx);
  }
  return set;
}

export function isBlackout(size: GridSize, markedIndices: ReadonlySet<number>): boolean {
  const total = size * size;
  for (let i = 0; i < total; i += 1) {
    if (!markedIndices.has(i)) return false;
  }
  return true;
}

/**
 * Formats a single Bingo card as crisp copyable plain text.
 */
export function formatCardAsText(card: BingoCard, cardLabel: string): string {
  const header = `${card.title} (${cardLabel} #${card.cardNumber})`;
  const cols = card.columns.join(' | ');
  const rows: string[] = [];
  for (let r = 0; r < card.size; r += 1) {
    const rowCells = card.cells.slice(r * card.size, (r + 1) * card.size).map((c) => c.text);
    rows.push(rowCells.join(' | '));
  }
  return [header, cols, ...rows].join('\n');
}

/**
 * Draws the next unique item from remaining caller pool using an explicit PRNG or Math.random fallback.
 */
export function drawNextCallerItem(
  remaining: readonly string[],
  rng: () => number = Math.random,
): { item: string | null; remaining: string[] } {
  if (remaining.length === 0) return { item: null, remaining: [] };
  const idx = Math.floor(rng() * remaining.length);
  const item = remaining[idx];
  const next = remaining.slice(0, idx).concat(remaining.slice(idx + 1));
  return { item, remaining: next };
}

/**
 * Sanitizes Unicode strings (including Vietnamese diacritics, dashes, quotes, stars)
 * into clean WinAnsi-compatible ASCII for pdf-lib StandardFonts (Helvetica / HelveticaBold).
 */
export function sanitizeWinAnsi(input: string): string {
  return input
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[★☆✦✧]/g, '*')
    .replace(/[“”„‟]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[–—―]/g, '-')
    .replace(/…/g, '...')
    .replace(/[•·]/g, '-')
    .replace(/×/g, 'x')
    .replace(/→/g, '->')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}
