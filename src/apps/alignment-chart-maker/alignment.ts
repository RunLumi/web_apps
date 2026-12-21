export const SCHEMA_VERSION = 1 as const;

export const GRID_SIZES = [2, 3, 5] as const;
export type GridSize = (typeof GRID_SIZES)[number];

export const EXPORT_WIDTH_OPTIONS = [1200, 1800] as const;
export type ExportWidth = (typeof EXPORT_WIDTH_OPTIONS)[number];

export const EXPORT_SCALE_OPTIONS = [1, 2] as const;
export type ExportScale = (typeof EXPORT_SCALE_OPTIONS)[number];

export const IMAGE_FIT_OPTIONS = ['cover', 'contain'] as const;
export type ImageFit = (typeof IMAGE_FIT_OPTIONS)[number];

export const ALIGNMENT_THEMES = [
  'dark-parchment',
  'studio-dark',
  'light-editorial',
  'blueprint',
  'warm-cream',
  'high-contrast',
] as const;
export type AlignmentTheme = (typeof ALIGNMENT_THEMES)[number];

export const PRESET_IDS = [
  'dnd-dev',
  'quadrant-matrix',
  'sandwich-meme',
  'blank-3x3',
] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export const AXIS_PRESET_IDS = [
  'classic-dnd',
  'quadrant-impact',
  'sandwich-purist',
  'agree-disagree',
] as const;
export type AxisPresetId = (typeof AXIS_PRESET_IDS)[number];

export const BADGE_COLORS: readonly string[] = [
  '#10B981',
  '#3B82F6',
  '#F59E0B',
  '#6366F1',
  '#64748B',
  '#EC4899',
  '#8B5CF6',
  '#EA580C',
  '#EF4444',
  '#14B8A6',
  '#0EA5E9',
  '#A16207',
];

export const MAX_TITLE_LENGTH = 80;
export const MAX_SUBTITLE_LENGTH = 120;
export const MAX_HEADER_LENGTH = 36;
export const MAX_CELL_TITLE_LENGTH = 48;
export const MAX_CELL_CAPTION_LENGTH = 120;
export const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024;
export const IMAGE_RESIZE_MAX_PX = 512;
export const MAX_JSON_BYTES = 8 * 1024 * 1024;

export const ACCEPTED_IMAGE_MIMES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
];
export const ACCEPTED_IMAGE_EXTENSIONS: readonly string[] = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
];

export type AlignmentCell = {
  id: string;
  row: number;
  col: number;
  title: string;
  caption: string;
  color: string;
  imageDataUrl: string | null;
  imageFit: ImageFit;
};

export type AlignmentStyle = {
  theme: AlignmentTheme;
  showAxes: boolean;
  showCellLabels: boolean;
  showCaptions: boolean;
  showBorders: boolean;
  roundedCorners: boolean;
  exportWidth: ExportWidth;
  exportScale: ExportScale;
};

export type AlignmentChartState = {
  schemaVersion: typeof SCHEMA_VERSION;
  gridSize: GridSize;
  title: string;
  subtitle: string;
  colHeaders: string[];
  rowHeaders: string[];
  cells: AlignmentCell[];
  style: AlignmentStyle;
};

export type ThemePalette = {
  id: AlignmentTheme;
  boardBg: string;
  surfaceBg: string;
  cellBg: string;
  headerBg: string;
  border: string;
  accent: string;
  titleColor: string;
  subtitleColor: string;
  headerText: string;
  cellTitle: string;
  cellCaption: string;
  mutedText: string;
  isDark: boolean;
};

export type ChartStats = {
  totalCells: number;
  filledCells: number;
  imageCells: number;
  textOnlyCells: number;
  emptyCells: number;
  completionRatio: number;
};

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type ExportLayout = {
  width: number;
  height: number;
  scale: ExportScale;
  pixelWidth: number;
  pixelHeight: number;
  padding: number;
  gap: number;
  titleHeight: number;
  colHeaderHeight: number;
  rowHeaderWidth: number;
  cellWidth: number;
  cellHeight: number;
  mediaHeight: number;
  footerHeight: number;
  cornerRect: Rect | null;
  colHeaderRects: Rect[];
  rowHeaderRects: Rect[];
  cellRects: Array<{ id: string; row: number; col: number; rect: Rect }>;
};

export type ChartJsonErrorCode =
  | 'empty'
  | 'too-large'
  | 'invalid-json'
  | 'not-object'
  | 'bad-version'
  | 'bad-grid-size'
  | 'bad-headers'
  | 'bad-cells'
  | 'bad-image-url'
  | 'bad-style';

export type ParseChartJsonResult =
  | { ok: true; state: AlignmentChartState }
  | { ok: false; code: ChartJsonErrorCode };

export const THEME_PALETTES: Readonly<Record<AlignmentTheme, ThemePalette>> = {
  'dark-parchment': {
    id: 'dark-parchment',
    boardBg: '#171310',
    surfaceBg: '#1F1A15',
    cellBg: '#27211B',
    headerBg: '#2E261E',
    border: '#B9935A',
    accent: '#E0C078',
    titleColor: '#F7EFE1',
    subtitleColor: '#D6C7B2',
    headerText: '#F0D594',
    cellTitle: '#FAF4E8',
    cellCaption: '#CABBA5',
    mutedText: '#9C8C77',
    isDark: true,
  },
  'studio-dark': {
    id: 'studio-dark',
    boardBg: '#0B1120',
    surfaceBg: '#111827',
    cellBg: '#1E293B',
    headerBg: '#162033',
    border: '#334155',
    accent: '#38BDF8',
    titleColor: '#F8FAFC',
    subtitleColor: '#CBD5E1',
    headerText: '#E2E8F0',
    cellTitle: '#F8FAFC',
    cellCaption: '#94A3B8',
    mutedText: '#64748B',
    isDark: true,
  },
  'light-editorial': {
    id: 'light-editorial',
    boardBg: '#FFFFFF',
    surfaceBg: '#F8FAFC',
    cellBg: '#FFFFFF',
    headerBg: '#F1F5F9',
    border: '#CBD5E1',
    accent: '#0F172A',
    titleColor: '#0F172A',
    subtitleColor: '#475569',
    headerText: '#0F172A',
    cellTitle: '#0F172A',
    cellCaption: '#475569',
    mutedText: '#64748B',
    isDark: false,
  },
  blueprint: {
    id: 'blueprint',
    boardBg: '#0A1E38',
    surfaceBg: '#0E294D',
    cellBg: '#12335D',
    headerBg: '#0B2342',
    border: '#5BA4F5',
    accent: '#7DD3FC',
    titleColor: '#F0F9FF',
    subtitleColor: '#BAE6FD',
    headerText: '#E0F2FE',
    cellTitle: '#FFFFFF',
    cellCaption: '#93C5FD',
    mutedText: '#60A5FA',
    isDark: true,
  },
  'warm-cream': {
    id: 'warm-cream',
    boardBg: '#F8F2E6',
    surfaceBg: '#FFFDF8',
    cellBg: '#FFFFFF',
    headerBg: '#EFE5D2',
    border: '#CBB898',
    accent: '#7C4D25',
    titleColor: '#2B2118',
    subtitleColor: '#5C4B3B',
    headerText: '#3A2B1D',
    cellTitle: '#231A12',
    cellCaption: '#5E4E3E',
    mutedText: '#8A7865',
    isDark: false,
  },
  'high-contrast': {
    id: 'high-contrast',
    boardBg: '#000000',
    surfaceBg: '#000000',
    cellBg: '#0C0C0C',
    headerBg: '#141414',
    border: '#FFFFFF',
    accent: '#FFFFFF',
    titleColor: '#FFFFFF',
    subtitleColor: '#E5E5E5',
    headerText: '#FFFFFF',
    cellTitle: '#FFFFFF',
    cellCaption: '#D4D4D4',
    mutedText: '#A3A3A3',
    isDark: true,
  },
};

export function getThemePalette(theme: AlignmentTheme): ThemePalette {
  return THEME_PALETTES[theme];
}

export function makeCellId(row: number, col: number): string {
  return `r${row}c${col}`;
}

export function getCellIndex(gridSize: GridSize, row: number, col: number): number {
  return row * gridSize + col;
}

export function getCellAt(
  state: AlignmentChartState,
  row: number,
  col: number,
): AlignmentCell | undefined {
  if (row < 0 || row >= state.gridSize || col < 0 || col >= state.gridSize) {
    return undefined;
  }
  return state.cells[getCellIndex(state.gridSize, row, col)];
}

export function clampString(value: string, maxLength: number): string {
  return value.slice(0, maxLength);
}

export function isValidHexColor(value: string): boolean {
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

export function normalizeHexColor(value: string): string | null {
  const trimmed = value.trim();
  if (!isValidHexColor(trimmed)) return null;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

export function contrastTextColor(hexColor: string): '#0F172A' | '#FFFFFF' {
  const normalized = normalizeHexColor(hexColor) ?? '#1E293B';
  const r = Number.parseInt(normalized.slice(1, 3), 16) / 255;
  const g = Number.parseInt(normalized.slice(3, 5), 16) / 255;
  const b = Number.parseInt(normalized.slice(5, 7), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.42 ? '#0F172A' : '#FFFFFF';
}

export function getMonogram(title: string, fallback = '·'): string {
  const trimmed = title.trim();
  if (!trimmed) return fallback;
  const words = trimmed.split(/[\s\-_/]+/).filter((w) => w.length > 0);
  if (words.length >= 2) {
    const a = Array.from(words[0])[0] ?? '';
    const b = Array.from(words[1])[0] ?? '';
    return (a + b).toUpperCase();
  }
  return Array.from(words[0]).slice(0, 2).join('').toUpperCase();
}

export function isSafeImageDataUrl(value: string): boolean {
  if (!value.startsWith('data:image/')) return false;
  return /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

export function isAcceptedImageFile(fileName: string, mimeType: string): boolean {
  const lowerMime = mimeType.trim().toLowerCase();
  if (ACCEPTED_IMAGE_MIMES.includes(lowerMime)) return true;
  const lowerName = fileName.trim().toLowerCase();
  return ACCEPTED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
}

export function slugifyFilename(title: string, fallback = 'alignment-chart'): string {
  const normalized = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return normalized || fallback;
}

export function computeResizedDimensions(
  srcWidth: number,
  srcHeight: number,
  maxPx: number = IMAGE_RESIZE_MAX_PX,
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(srcWidth));
  const safeH = Math.max(1, Math.round(srcHeight));
  const safeMax = Math.max(1, Math.round(maxPx));
  if (safeW <= safeMax && safeH <= safeMax) {
    return { width: safeW, height: safeH };
  }
  const scale = safeMax / Math.max(safeW, safeH);
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

export function getAxisHeadersForPreset(
  presetId: AxisPresetId,
  gridSize: GridSize,
): { colHeaders: string[]; rowHeaders: string[] } {
  if (presetId === 'classic-dnd') {
    if (gridSize === 2) {
      return {
        colHeaders: ['Lawful', 'Chaotic'],
        rowHeaders: ['Good', 'Evil'],
      };
    }
    if (gridSize === 5) {
      return {
        colHeaders: ['Lawful', 'Social', 'Neutral', 'Rebel', 'Chaotic'],
        rowHeaders: ['Good', 'Moral', 'Neutral', 'Impure', 'Evil'],
      };
    }
    return {
      colHeaders: ['Lawful', 'Neutral', 'Chaotic'],
      rowHeaders: ['Good', 'Neutral', 'Evil'],
    };
  }

  if (presetId === 'quadrant-impact') {
    if (gridSize === 2) {
      return {
        colHeaders: ['Low Effort', 'High Effort'],
        rowHeaders: ['High Impact', 'Low Impact'],
      };
    }
    if (gridSize === 5) {
      return {
        colHeaders: ['Trivial', 'Low Effort', 'Moderate', 'Heavy', 'Massive'],
        rowHeaders: ['Critical', 'High Impact', 'Medium', 'Low Impact', 'Minimal'],
      };
    }
    return {
      colHeaders: ['Low Effort', 'Medium Effort', 'High Effort'],
      rowHeaders: ['High Impact', 'Medium Impact', 'Low Impact'],
    };
  }

  if (presetId === 'sandwich-purist') {
    if (gridSize === 2) {
      return {
        colHeaders: ['Structure Purist', 'Structure Rebel'],
        rowHeaders: ['Ingredient Purist', 'Ingredient Rebel'],
      };
    }
    if (gridSize === 5) {
      return {
        colHeaders: ['Strict Purist', 'Purist', 'Neutral', 'Rebel', 'Total Chaos'],
        rowHeaders: ['Strict Purist', 'Purist', 'Neutral', 'Rebel', 'Total Chaos'],
      };
    }
    return {
      colHeaders: ['Structure Purist', 'Structure Neutral', 'Structure Rebel'],
      rowHeaders: ['Ingredient Purist', 'Ingredient Neutral', 'Ingredient Rebel'],
    };
  }

  // agree-disagree
  if (gridSize === 2) {
    return {
      colHeaders: ['Realistic', 'Absurd'],
      rowHeaders: ['Essential', 'Cursed'],
    };
  }
  if (gridSize === 5) {
    return {
      colHeaders: ['Strongly Agree', 'Agree', 'Neutral', 'Disagree', 'Strongly Disagree'],
      rowHeaders: ['High Priority', 'Helpful', 'Neutral', 'Risky', 'Avoid'],
    };
  }
  return {
    colHeaders: ['Agree', 'Neutral', 'Disagree'],
    rowHeaders: ['Practical', 'Neutral', 'Unlikely'],
  };
}

export function getAlignmentLabel(
  state: AlignmentChartState,
  row: number,
  col: number,
): string {
  const colLabel = (state.colHeaders[col] ?? '').trim();
  const rowLabel = (state.rowHeaders[row] ?? '').trim();
  if (!colLabel && !rowLabel) {
    return `R${row + 1} · C${col + 1}`;
  }
  if (!colLabel) return rowLabel;
  if (!rowLabel) return colLabel;
  if (colLabel.toLowerCase() === 'neutral' && rowLabel.toLowerCase() === 'neutral') {
    return 'True Neutral';
  }
  return `${colLabel} ${rowLabel}`;
}

export function defaultStyle(): AlignmentStyle {
  return {
    theme: 'dark-parchment',
    showAxes: true,
    showCellLabels: true,
    showCaptions: true,
    showBorders: true,
    roundedCorners: true,
    exportWidth: 1200,
    exportScale: 2,
  };
}

function createEmptyCells(gridSize: GridSize): AlignmentCell[] {
  const cells: AlignmentCell[] = [];
  for (let row = 0; row < gridSize; row += 1) {
    for (let col = 0; col < gridSize; col += 1) {
      const idx = getCellIndex(gridSize, row, col);
      cells.push({
        id: makeCellId(row, col),
        row,
        col,
        title: '',
        caption: '',
        color: BADGE_COLORS[idx % BADGE_COLORS.length],
        imageDataUrl: null,
        imageFit: 'cover',
      });
    }
  }
  return cells;
}

export function createPresetChart(presetId: PresetId): AlignmentChartState {
  if (presetId === 'dnd-dev') {
    const entries: Array<{ title: string; caption: string; color: string }> = [
      { title: 'Strict TypeScript', caption: 'Zero any. Types act as documentation.', color: '#10B981' },
      { title: 'Auto-Formatter', caption: 'Ends style debates before they begin.', color: '#3B82F6' },
      { title: 'Clever One-Liner', caption: 'Unreadable, yet fixes production instantly.', color: '#F59E0B' },
      { title: 'Semantic Versioning', caption: 'Major bump for one typo. Rules are rules.', color: '#6366F1' },
      { title: 'Works on My Machine', caption: 'No strong feelings, just local vibes.', color: '#64748B' },
      { title: 'Friday Hotfix', caption: 'Ships before lunch, forgets the PR.', color: '#EC4899' },
      { title: '10-Stage Approval', caption: 'Blocked by committee since last quarter.', color: '#8B5CF6' },
      { title: 'Silent Empty Catch', caption: 'No error logged means no bug exists.', color: '#EA580C' },
      { title: 'YOLO Force-Push', caption: 'Rewrites main while everyone sleeps.', color: '#EF4444' },
    ];
    return {
      schemaVersion: SCHEMA_VERSION,
      gridSize: 3,
      title: 'Dev Workflow Alignment',
      subtitle: 'How teams ship code from spotless PRs to Friday night chaos',
      colHeaders: ['Lawful', 'Neutral', 'Chaotic'],
      rowHeaders: ['Good', 'Neutral', 'Evil'],
      cells: entries.map((entry, idx) => {
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        return {
          id: makeCellId(row, col),
          row,
          col,
          title: entry.title,
          caption: entry.caption,
          color: entry.color,
          imageDataUrl: null,
          imageFit: 'cover',
        };
      }),
      style: defaultStyle(),
    };
  }

  if (presetId === 'quadrant-matrix') {
    const entries: Array<{ title: string; caption: string; color: string }> = [
      { title: 'Quick Wins', caption: 'Ship this sprint. Highest return per hour.', color: '#10B981' },
      { title: 'Big Bets', caption: 'Scope carefully and split into milestones.', color: '#3B82F6' },
      { title: 'Fill-Ins', caption: 'Nice polish whenever bandwidth opens up.', color: '#F59E0B' },
      { title: 'Time Sinks', caption: 'Simplify, defer, or cut from the roadmap.', color: '#EF4444' },
    ];
    return {
      schemaVersion: SCHEMA_VERSION,
      gridSize: 2,
      title: 'Product Priority Matrix',
      subtitle: 'Impact vs. Effort framework for planning the next quarter',
      colHeaders: ['Low Effort', 'High Effort'],
      rowHeaders: ['High Impact', 'Low Impact'],
      cells: entries.map((entry, idx) => {
        const row = Math.floor(idx / 2);
        const col = idx % 2;
        return {
          id: makeCellId(row, col),
          row,
          col,
          title: entry.title,
          caption: entry.caption,
          color: entry.color,
          imageDataUrl: null,
          imageFit: 'cover',
        };
      }),
      style: {
        ...defaultStyle(),
        theme: 'light-editorial',
      },
    };
  }

  if (presetId === 'sandwich-meme') {
    const entries: Array<{ title: string; caption: string; color: string }> = [
      { title: 'Classic BLT', caption: 'Two toasted slices, textbook filling.', color: '#10B981' },
      { title: 'Club Wrap', caption: 'Rolled tight with classic deli layers.', color: '#3B82F6' },
      { title: 'Hot Dog', caption: 'Technically one split hinged bun.', color: '#F59E0B' },
      { title: 'Panini Melt', caption: 'Hot pressed bread, melty cheese.', color: '#6366F1' },
      { title: 'Burrito', caption: 'Sealed tortilla, hearty mixed filling.', color: '#64748B' },
      { title: 'Soft Taco', caption: 'Folded shell, bold fresh toppings.', color: '#EC4899' },
      { title: 'Ice Cream Bar', caption: 'Two crisp wafers holding dessert.', color: '#8B5CF6' },
      { title: 'Pop-Tart', caption: 'Sealed pastry pocket, sweet center.', color: '#EA580C' },
      { title: 'Lasagna Stack', caption: 'Pure structural anarchy in layers.', color: '#EF4444' },
    ];
    return {
      schemaVersion: SCHEMA_VERSION,
      gridSize: 3,
      title: 'Is It a Sandwich?',
      subtitle: 'The timeless debate across structure and ingredients',
      colHeaders: ['Structure Purist', 'Structure Neutral', 'Structure Rebel'],
      rowHeaders: ['Ingredient Purist', 'Ingredient Neutral', 'Ingredient Rebel'],
      cells: entries.map((entry, idx) => {
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        return {
          id: makeCellId(row, col),
          row,
          col,
          title: entry.title,
          caption: entry.caption,
          color: entry.color,
          imageDataUrl: null,
          imageFit: 'cover',
        };
      }),
      style: {
        ...defaultStyle(),
        theme: 'warm-cream',
      },
    };
  }

  // blank-3x3
  return {
    schemaVersion: SCHEMA_VERSION,
    gridSize: 3,
    title: 'Untitled Alignment Chart',
    subtitle: 'Click any cell to add a title, quote, accent color, or photo',
    colHeaders: ['Lawful', 'Neutral', 'Chaotic'],
    rowHeaders: ['Good', 'Neutral', 'Evil'],
    cells: createEmptyCells(3),
    style: defaultStyle(),
  };
}

export function changeGridSize(
  state: AlignmentChartState,
  newSize: GridSize,
): AlignmentChartState {
  if (state.gridSize === newSize) return state;
  const fallbackAxes = getAxisHeadersForPreset('classic-dnd', newSize);

  const colHeaders = Array.from({ length: newSize }, (_, i) =>
    i < state.colHeaders.length ? state.colHeaders[i] : fallbackAxes.colHeaders[i],
  );
  const rowHeaders = Array.from({ length: newSize }, (_, i) =>
    i < state.rowHeaders.length ? state.rowHeaders[i] : fallbackAxes.rowHeaders[i],
  );

  const existingByCoord = new Map<string, AlignmentCell>();
  for (const cell of state.cells) {
    existingByCoord.set(makeCellId(cell.row, cell.col), cell);
  }

  const cells: AlignmentCell[] = [];
  for (let row = 0; row < newSize; row += 1) {
    for (let col = 0; col < newSize; col += 1) {
      const id = makeCellId(row, col);
      const prev = existingByCoord.get(id);
      if (prev) {
        cells.push({ ...prev, id, row, col });
      } else {
        const idx = getCellIndex(newSize, row, col);
        cells.push({
          id,
          row,
          col,
          title: '',
          caption: '',
          color: BADGE_COLORS[idx % BADGE_COLORS.length],
          imageDataUrl: null,
          imageFit: 'cover',
        });
      }
    }
  }

  return {
    ...state,
    gridSize: newSize,
    colHeaders,
    rowHeaders,
    cells,
  };
}

export function applyAxisPreset(
  state: AlignmentChartState,
  presetId: AxisPresetId,
): AlignmentChartState {
  const { colHeaders, rowHeaders } = getAxisHeadersForPreset(presetId, state.gridSize);
  return {
    ...state,
    colHeaders: [...colHeaders],
    rowHeaders: [...rowHeaders],
  };
}

export function updateChartMeta(
  state: AlignmentChartState,
  patch: { title?: string; subtitle?: string },
): AlignmentChartState {
  return {
    ...state,
    title: patch.title !== undefined ? clampString(patch.title, MAX_TITLE_LENGTH) : state.title,
    subtitle:
      patch.subtitle !== undefined
        ? clampString(patch.subtitle, MAX_SUBTITLE_LENGTH)
        : state.subtitle,
  };
}

export function updateColHeader(
  state: AlignmentChartState,
  colIndex: number,
  value: string,
): AlignmentChartState {
  if (colIndex < 0 || colIndex >= state.gridSize) return state;
  const colHeaders = state.colHeaders.slice();
  colHeaders[colIndex] = clampString(value, MAX_HEADER_LENGTH);
  return { ...state, colHeaders };
}

export function updateRowHeader(
  state: AlignmentChartState,
  rowIndex: number,
  value: string,
): AlignmentChartState {
  if (rowIndex < 0 || rowIndex >= state.gridSize) return state;
  const rowHeaders = state.rowHeaders.slice();
  rowHeaders[rowIndex] = clampString(value, MAX_HEADER_LENGTH);
  return { ...state, rowHeaders };
}

export function updateCell(
  state: AlignmentChartState,
  cellId: string,
  patch: Partial<Pick<AlignmentCell, 'title' | 'caption' | 'color' | 'imageDataUrl' | 'imageFit'>>,
): AlignmentChartState {
  let changed = false;
  const cells = state.cells.map((cell) => {
    if (cell.id !== cellId) return cell;
    changed = true;
    const nextColor =
      patch.color !== undefined ? normalizeHexColor(patch.color) ?? cell.color : cell.color;
    const nextImage =
      patch.imageDataUrl !== undefined
        ? patch.imageDataUrl === null || isSafeImageDataUrl(patch.imageDataUrl)
          ? patch.imageDataUrl
          : cell.imageDataUrl
        : cell.imageDataUrl;
    const nextFit =
      patch.imageFit !== undefined && IMAGE_FIT_OPTIONS.includes(patch.imageFit)
        ? patch.imageFit
        : cell.imageFit;
    return {
      ...cell,
      title:
        patch.title !== undefined ? clampString(patch.title, MAX_CELL_TITLE_LENGTH) : cell.title,
      caption:
        patch.caption !== undefined
          ? clampString(patch.caption, MAX_CELL_CAPTION_LENGTH)
          : cell.caption,
      color: nextColor,
      imageDataUrl: nextImage,
      imageFit: nextFit,
    };
  });
  return changed ? { ...state, cells } : state;
}

export function clearCellImage(
  state: AlignmentChartState,
  cellId: string,
): AlignmentChartState {
  return updateCell(state, cellId, { imageDataUrl: null });
}

export function clearCell(
  state: AlignmentChartState,
  cellId: string,
): AlignmentChartState {
  return updateCell(state, cellId, {
    title: '',
    caption: '',
    imageDataUrl: null,
  });
}

export function swapCells(
  state: AlignmentChartState,
  cellIdA: string,
  cellIdB: string,
): AlignmentChartState {
  if (cellIdA === cellIdB) return state;
  const idxA = state.cells.findIndex((c) => c.id === cellIdA);
  const idxB = state.cells.findIndex((c) => c.id === cellIdB);
  if (idxA < 0 || idxB < 0) return state;

  const cellA = state.cells[idxA];
  const cellB = state.cells[idxB];
  const cells = state.cells.slice();
  cells[idxA] = {
    ...cellA,
    title: cellB.title,
    caption: cellB.caption,
    color: cellB.color,
    imageDataUrl: cellB.imageDataUrl,
    imageFit: cellB.imageFit,
  };
  cells[idxB] = {
    ...cellB,
    title: cellA.title,
    caption: cellA.caption,
    color: cellA.color,
    imageDataUrl: cellA.imageDataUrl,
    imageFit: cellA.imageFit,
  };
  return { ...state, cells };
}

export function shiftCell(
  state: AlignmentChartState,
  cellId: string,
  direction: 'up' | 'down' | 'left' | 'right',
): { state: AlignmentChartState; nextSelectedId: string } {
  const cell = state.cells.find((c) => c.id === cellId);
  if (!cell) return { state, nextSelectedId: cellId };

  let targetRow = cell.row;
  let targetCol = cell.col;
  if (direction === 'up') targetRow -= 1;
  if (direction === 'down') targetRow += 1;
  if (direction === 'left') targetCol -= 1;
  if (direction === 'right') targetCol += 1;

  const target = getCellAt(state, targetRow, targetCol);
  if (!target) return { state, nextSelectedId: cellId };

  return {
    state: swapCells(state, cell.id, target.id),
    nextSelectedId: target.id,
  };
}

export function updateStyle(
  state: AlignmentChartState,
  patch: Partial<AlignmentStyle>,
): AlignmentChartState {
  return {
    ...state,
    style: {
      ...state.style,
      ...patch,
    },
  };
}

export function computeChartStats(state: AlignmentChartState): ChartStats {
  const totalCells = state.cells.length;
  let imageCells = 0;
  let textOnlyCells = 0;
  let emptyCells = 0;

  for (const cell of state.cells) {
    const hasImage = cell.imageDataUrl !== null;
    const hasText = cell.title.trim().length > 0 || cell.caption.trim().length > 0;
    if (hasImage) imageCells += 1;
    else if (hasText) textOnlyCells += 1;
    else emptyCells += 1;
  }

  const filledCells = imageCells + textOnlyCells;
  const completionRatio = totalCells > 0 ? filledCells / totalCells : 0;

  return {
    totalCells,
    filledCells,
    imageCells,
    textOnlyCells,
    emptyCells,
    completionRatio,
  };
}

export function computeExportLayout(state: AlignmentChartState): ExportLayout {
  const { gridSize, title, subtitle, style } = state;
  const width = style.exportWidth;
  const scale = style.exportScale;
  const padding = gridSize === 5 ? 32 : 44;
  const gap = gridSize === 5 ? 10 : gridSize === 3 ? 16 : 20;

  const hasTitle = title.trim().length > 0;
  const hasSubtitle = subtitle.trim().length > 0;
  const titleHeight = hasTitle || hasSubtitle ? (hasSubtitle ? 96 : 64) : 0;

  const colHeaderHeight = style.showAxes ? (gridSize === 5 ? 46 : 56) : 0;
  const rowHeaderWidth = style.showAxes
    ? gridSize === 5
      ? Math.round(width * 0.1)
      : Math.round(width * 0.12)
    : 0;

  const gridLeft = padding + (style.showAxes ? rowHeaderWidth + gap : 0);
  const gridAvailableWidth = width - padding * 2 - (style.showAxes ? rowHeaderWidth + gap : 0);
  const cellWidth = Math.floor((gridAvailableWidth - gap * (gridSize - 1)) / gridSize);

  const mediaHeight =
    gridSize === 2
      ? Math.round(cellWidth * 0.56)
      : gridSize === 3
        ? Math.round(cellWidth * 0.58)
        : Math.round(cellWidth * 0.52);

  const labelBand = style.showCellLabels ? (gridSize === 5 ? 20 : 28) : 0;
  const titleBand = gridSize === 5 ? 30 : 38;
  const captionBand = style.showCaptions ? (gridSize === 5 ? 34 : 52) : 0;
  const innerPadding = gridSize === 5 ? 18 : 28;
  const cellHeight = labelBand + mediaHeight + titleBand + captionBand + innerPadding;

  const colHeaderY = padding + titleHeight;
  const gridTop = colHeaderY + (style.showAxes ? colHeaderHeight + gap : 0);
  const footerHeight = 28;
  const height = gridTop + gridSize * cellHeight + (gridSize - 1) * gap + footerHeight + padding;

  const cornerRect: Rect | null = style.showAxes
    ? { x: padding, y: colHeaderY, width: rowHeaderWidth, height: colHeaderHeight }
    : null;

  const colHeaderRects: Rect[] = style.showAxes
    ? Array.from({ length: gridSize }, (_, col) => ({
        x: gridLeft + col * (cellWidth + gap),
        y: colHeaderY,
        width: cellWidth,
        height: colHeaderHeight,
      }))
    : [];

  const rowHeaderRects: Rect[] = style.showAxes
    ? Array.from({ length: gridSize }, (_, row) => ({
        x: padding,
        y: gridTop + row * (cellHeight + gap),
        width: rowHeaderWidth,
        height: cellHeight,
      }))
    : [];

  const cellRects: Array<{ id: string; row: number; col: number; rect: Rect }> = [];
  for (let row = 0; row < gridSize; row += 1) {
    for (let col = 0; col < gridSize; col += 1) {
      cellRects.push({
        id: makeCellId(row, col),
        row,
        col,
        rect: {
          x: gridLeft + col * (cellWidth + gap),
          y: gridTop + row * (cellHeight + gap),
          width: cellWidth,
          height: cellHeight,
        },
      });
    }
  }

  return {
    width,
    height,
    scale,
    pixelWidth: width * scale,
    pixelHeight: height * scale,
    padding,
    gap,
    titleHeight,
    colHeaderHeight,
    rowHeaderWidth,
    cellWidth,
    cellHeight,
    mediaHeight,
    footerHeight,
    cornerRect,
    colHeaderRects,
    rowHeaderRects,
    cellRects,
  };
}

function escapeMarkdownCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

export function formatMarkdownTable(state: AlignmentChartState): string {
  const lines: string[] = [];
  const title = state.title.trim();
  const subtitle = state.subtitle.trim();
  if (title) lines.push(`## ${title}`);
  if (subtitle) lines.push(`*${subtitle}*`);
  if (lines.length > 0) lines.push('');

  const headerCols = [' ', ...state.colHeaders.map((h) => escapeMarkdownCell(h) || '—')];
  const dividerCols = headerCols.map(() => '---');
  lines.push(`| ${headerCols.join(' | ')} |`);
  lines.push(`| ${dividerCols.join(' | ')} |`);

  for (let row = 0; row < state.gridSize; row += 1) {
    const rowLabel = `**${escapeMarkdownCell(state.rowHeaders[row] ?? '') || '—'}**`;
    const rowCells: string[] = [rowLabel];
    for (let col = 0; col < state.gridSize; col += 1) {
      const cell = getCellAt(state, row, col);
      const t = escapeMarkdownCell(cell?.title ?? '');
      const c = escapeMarkdownCell(cell?.caption ?? '');
      if (t && c) rowCells.push(`**${t}** — ${c}`);
      else if (t) rowCells.push(`**${t}**`);
      else if (c) rowCells.push(c);
      else rowCells.push('—');
    }
    lines.push(`| ${rowCells.join(' | ')} |`);
  }

  return lines.join('\n');
}

export function formatPlainTextSummary(state: AlignmentChartState): string {
  const lines: string[] = [];
  if (state.title.trim()) lines.push(state.title.trim());
  if (state.subtitle.trim()) lines.push(state.subtitle.trim());
  if (lines.length > 0) lines.push('');

  for (let row = 0; row < state.gridSize; row += 1) {
    for (let col = 0; col < state.gridSize; col += 1) {
      const cell = getCellAt(state, row, col);
      const alignment = getAlignmentLabel(state, row, col);
      const t = cell?.title.trim() ?? '';
      const c = cell?.caption.trim() ?? '';
      const content = t && c ? `${t} — ${c}` : t || c || '—';
      lines.push(`[${alignment}] ${content}`);
    }
  }

  return lines.join('\n');
}

export function serializeChartJson(state: AlignmentChartState): string {
  return JSON.stringify(state, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseChartJson(raw: string): ParseChartJsonResult {
  if (!raw.trim()) return { ok: false, code: 'empty' };
  if (raw.length > MAX_JSON_BYTES) return { ok: false, code: 'too-large' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, code: 'invalid-json' };
  }

  if (!isRecord(parsed)) return { ok: false, code: 'not-object' };
  if (parsed.schemaVersion !== SCHEMA_VERSION) return { ok: false, code: 'bad-version' };

  const gridSize = parsed.gridSize;
  if (gridSize !== 2 && gridSize !== 3 && gridSize !== 5) {
    return { ok: false, code: 'bad-grid-size' };
  }

  if (
    !Array.isArray(parsed.colHeaders) ||
    !Array.isArray(parsed.rowHeaders) ||
    parsed.colHeaders.length !== gridSize ||
    parsed.rowHeaders.length !== gridSize ||
    !parsed.colHeaders.every((h) => typeof h === 'string') ||
    !parsed.rowHeaders.every((h) => typeof h === 'string')
  ) {
    return { ok: false, code: 'bad-headers' };
  }

  const expectedCount = gridSize * gridSize;
  if (!Array.isArray(parsed.cells) || parsed.cells.length !== expectedCount) {
    return { ok: false, code: 'bad-cells' };
  }

  const validatedCells: AlignmentCell[] = [];
  for (let idx = 0; idx < expectedCount; idx += 1) {
    const rawCell = parsed.cells[idx];
    if (!isRecord(rawCell)) return { ok: false, code: 'bad-cells' };
    const row = Math.floor(idx / gridSize);
    const col = idx % gridSize;
    if (
      typeof rawCell.title !== 'string' ||
      typeof rawCell.caption !== 'string' ||
      typeof rawCell.color !== 'string'
    ) {
      return { ok: false, code: 'bad-cells' };
    }
    const normalizedColor = normalizeHexColor(rawCell.color);
    if (!normalizedColor) return { ok: false, code: 'bad-cells' };

    let imageDataUrl: string | null = null;
    if (rawCell.imageDataUrl !== null && rawCell.imageDataUrl !== undefined) {
      if (typeof rawCell.imageDataUrl !== 'string' || !isSafeImageDataUrl(rawCell.imageDataUrl)) {
        return { ok: false, code: 'bad-image-url' };
      }
      imageDataUrl = rawCell.imageDataUrl;
    }

    const imageFit: ImageFit = rawCell.imageFit === 'contain' ? 'contain' : 'cover';

    validatedCells.push({
      id: makeCellId(row, col),
      row,
      col,
      title: clampString(rawCell.title, MAX_CELL_TITLE_LENGTH),
      caption: clampString(rawCell.caption, MAX_CELL_CAPTION_LENGTH),
      color: normalizedColor,
      imageDataUrl,
      imageFit,
    });
  }

  if (!isRecord(parsed.style)) return { ok: false, code: 'bad-style' };
  const s = parsed.style;
  if (
    typeof s.theme !== 'string' ||
    !(ALIGNMENT_THEMES as readonly string[]).includes(s.theme) ||
    typeof s.showAxes !== 'boolean' ||
    typeof s.showCellLabels !== 'boolean' ||
    typeof s.showCaptions !== 'boolean' ||
    typeof s.showBorders !== 'boolean' ||
    typeof s.roundedCorners !== 'boolean' ||
    (s.exportWidth !== 1200 && s.exportWidth !== 1800) ||
    (s.exportScale !== 1 && s.exportScale !== 2)
  ) {
    return { ok: false, code: 'bad-style' };
  }

  const title = typeof parsed.title === 'string' ? clampString(parsed.title, MAX_TITLE_LENGTH) : '';
  const subtitle =
    typeof parsed.subtitle === 'string' ? clampString(parsed.subtitle, MAX_SUBTITLE_LENGTH) : '';

  return {
    ok: true,
    state: {
      schemaVersion: SCHEMA_VERSION,
      gridSize,
      title,
      subtitle,
      colHeaders: (parsed.colHeaders as string[]).map((h) => clampString(h, MAX_HEADER_LENGTH)),
      rowHeaders: (parsed.rowHeaders as string[]).map((h) => clampString(h, MAX_HEADER_LENGTH)),
      cells: validatedCells,
      style: {
        theme: s.theme as AlignmentTheme,
        showAxes: s.showAxes,
        showCellLabels: s.showCellLabels,
        showCaptions: s.showCaptions,
        showBorders: s.showBorders,
        roundedCorners: s.roundedCorners,
        exportWidth: s.exportWidth,
        exportScale: s.exportScale,
      },
    },
  };
}
