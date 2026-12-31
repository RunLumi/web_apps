export const MIN_COLUMNS = 1;
export const MAX_COLUMNS = 12;
export const MIN_ROWS = 1;
export const MAX_ROWS = 8;
export const MIN_GAP_PX = 0;
export const MAX_GAP_PX = 128;
export const MIN_HEIGHT_PX = 0;
export const MAX_HEIGHT_PX = 1600;
export const MAX_TILES = 36;
export const MAX_TEMPLATE_LENGTH = 200;
export const MAX_LABEL_LENGTH = 40;
export const MOBILE_BREAKPOINT_PX = 768;

export type TemplateMode = 'fr' | 'minmax' | 'custom';
export type OutputFormat = 'css' | 'html' | 'tailwind' | 'areas';
export type PresetId =
  | 'bento'
  | 'hero-sidebar'
  | 'holy-grail'
  | 'feature-3col'
  | 'dashboard'
  | 'asymmetric';

export type GridTile = {
  id: string;
  label: string;
  colStart: number;
  rowStart: number;
  colSpan: number;
  rowSpan: number;
  accent: number;
};

export type GridConfig = {
  columns: number;
  rows: number;
  templateMode: TemplateMode;
  customColTemplate: string;
  colGap: number;
  rowGap: number;
  minHeight: number;
  mobileStack: boolean;
  tiles: GridTile[];
};

export type GridErrorCode =
  | 'invalid_columns'
  | 'invalid_rows'
  | 'invalid_gap'
  | 'invalid_height'
  | 'invalid_template'
  | 'invalid_number'
  | 'too_many_tiles';

export type Result<T> = { ok: true; value: T } | { ok: false; error: GridErrorCode };

export type OverlapCell = {
  row: number;
  col: number;
  tileIds: string[];
};

export type OverlapInfo = {
  overlappingTileIds: string[];
  overlappingCells: OverlapCell[];
  overlapCellCount: number;
  pairs: [string, string][];
};

export type GridStats = {
  columns: number;
  rows: number;
  totalCells: number;
  tileCount: number;
  coveredCells: number;
  emptyCells: number;
  coverageRatio: number;
  overlapCellCount: number;
  overlapPairCount: number;
  hasOverlaps: boolean;
};

export type GridAnalysis = {
  config: GridConfig;
  overlaps: OverlapInfo;
  stats: GridStats;
  areaNamesById: Record<string, string>;
  areaMatrix: string[][];
  areasValid: boolean;
  cssTemplateColumns: string;
  cssOutput: string;
  htmlOutput: string;
  tailwindOutput: string;
  areasOutput: string;
};

export type GridPreset = {
  id: PresetId;
  config: GridConfig;
};

export const TILE_ACCENT_COUNT = 8;

const TAILWIND_GAP_SCALE: Readonly<Record<number, string>> = {
  0: '0',
  2: '0.5',
  4: '1',
  6: '1.5',
  8: '2',
  10: '2.5',
  12: '3',
  14: '3.5',
  16: '4',
  20: '5',
  24: '6',
  28: '7',
  32: '8',
  36: '9',
  40: '10',
  44: '11',
  48: '12',
  56: '14',
  64: '16',
  80: '20',
  96: '24',
  112: '28',
  128: '32',
};

// Words that grid-area or grid-row would read as keywords instead of area names.
const CSS_RESERVED_AREA_NAMES: ReadonlySet<string> = new Set([
  'auto',
  'span',
  'inherit',
  'initial',
  'unset',
  'revert',
  'revert-layer',
  'default',
]);
const SAFE_TEMPLATE_PATTERN = /^[a-zA-Z0-9\s().%,/\-+*]+$/;
const COMBINING_MARKS_PATTERN = /\p{M}/gu;
const NON_ALNUM_PATTERN = /[^a-z0-9]+/g;

export const GRID_PRESETS: readonly GridPreset[] = [
  {
    id: 'bento',
    config: {
      columns: 4,
      rows: 3,
      templateMode: 'minmax',
      customColTemplate: 'repeat(4, minmax(0, 1fr))',
      colGap: 16,
      rowGap: 16,
      minHeight: 420,
      mobileStack: true,
      tiles: [
        { id: 'tile-1', label: 'Hero', colStart: 1, rowStart: 1, colSpan: 2, rowSpan: 2, accent: 0 },
        { id: 'tile-2', label: 'Stats', colStart: 3, rowStart: 1, colSpan: 2, rowSpan: 1, accent: 1 },
        { id: 'tile-3', label: 'Activity', colStart: 3, rowStart: 2, colSpan: 1, rowSpan: 2, accent: 2 },
        { id: 'tile-4', label: 'Profile', colStart: 4, rowStart: 2, colSpan: 1, rowSpan: 1, accent: 3 },
        { id: 'tile-5', label: 'Footer', colStart: 1, rowStart: 3, colSpan: 2, rowSpan: 1, accent: 4 },
        { id: 'tile-6', label: 'Quick', colStart: 4, rowStart: 3, colSpan: 1, rowSpan: 1, accent: 5 },
      ],
    },
  },
  {
    id: 'hero-sidebar',
    config: {
      columns: 12,
      rows: 3,
      templateMode: 'minmax',
      customColTemplate: 'repeat(12, minmax(0, 1fr))',
      colGap: 16,
      rowGap: 16,
      minHeight: 420,
      mobileStack: true,
      tiles: [
        { id: 'tile-1', label: 'Header', colStart: 1, rowStart: 1, colSpan: 12, rowSpan: 1, accent: 0 },
        { id: 'tile-2', label: 'Hero', colStart: 1, rowStart: 2, colSpan: 8, rowSpan: 2, accent: 1 },
        { id: 'tile-3', label: 'Sidebar', colStart: 9, rowStart: 2, colSpan: 4, rowSpan: 2, accent: 2 },
      ],
    },
  },
  {
    id: 'holy-grail',
    config: {
      columns: 4,
      rows: 3,
      templateMode: 'custom',
      customColTemplate: '220px repeat(2, minmax(0, 1fr)) 220px',
      colGap: 16,
      rowGap: 16,
      minHeight: 420,
      mobileStack: true,
      tiles: [
        { id: 'tile-1', label: 'Header', colStart: 1, rowStart: 1, colSpan: 4, rowSpan: 1, accent: 0 },
        { id: 'tile-2', label: 'Nav', colStart: 1, rowStart: 2, colSpan: 1, rowSpan: 1, accent: 2 },
        { id: 'tile-3', label: 'Main', colStart: 2, rowStart: 2, colSpan: 2, rowSpan: 1, accent: 1 },
        { id: 'tile-4', label: 'Aside', colStart: 4, rowStart: 2, colSpan: 1, rowSpan: 1, accent: 3 },
        { id: 'tile-5', label: 'Footer', colStart: 1, rowStart: 3, colSpan: 4, rowSpan: 1, accent: 4 },
      ],
    },
  },
  {
    id: 'feature-3col',
    config: {
      columns: 3,
      rows: 2,
      templateMode: 'minmax',
      customColTemplate: 'repeat(3, minmax(0, 1fr))',
      colGap: 20,
      rowGap: 20,
      minHeight: 320,
      mobileStack: true,
      tiles: [
        { id: 'tile-1', label: 'Feature 1', colStart: 1, rowStart: 1, colSpan: 1, rowSpan: 1, accent: 0 },
        { id: 'tile-2', label: 'Feature 2', colStart: 2, rowStart: 1, colSpan: 1, rowSpan: 1, accent: 1 },
        { id: 'tile-3', label: 'Feature 3', colStart: 3, rowStart: 1, colSpan: 1, rowSpan: 1, accent: 2 },
        { id: 'tile-4', label: 'Feature 4', colStart: 1, rowStart: 2, colSpan: 1, rowSpan: 1, accent: 3 },
        { id: 'tile-5', label: 'Feature 5', colStart: 2, rowStart: 2, colSpan: 1, rowSpan: 1, accent: 4 },
        { id: 'tile-6', label: 'Feature 6', colStart: 3, rowStart: 2, colSpan: 1, rowSpan: 1, accent: 5 },
      ],
    },
  },
  {
    id: 'dashboard',
    config: {
      columns: 4,
      rows: 3,
      templateMode: 'custom',
      customColTemplate: '240px repeat(3, minmax(0, 1fr))',
      colGap: 16,
      rowGap: 16,
      minHeight: 460,
      mobileStack: true,
      tiles: [
        { id: 'tile-1', label: 'Sidebar', colStart: 1, rowStart: 1, colSpan: 1, rowSpan: 3, accent: 0 },
        { id: 'tile-2', label: 'KPI 1', colStart: 2, rowStart: 1, colSpan: 1, rowSpan: 1, accent: 1 },
        { id: 'tile-3', label: 'KPI 2', colStart: 3, rowStart: 1, colSpan: 1, rowSpan: 1, accent: 2 },
        { id: 'tile-4', label: 'KPI 3', colStart: 4, rowStart: 1, colSpan: 1, rowSpan: 1, accent: 3 },
        { id: 'tile-5', label: 'Main Chart', colStart: 2, rowStart: 2, colSpan: 2, rowSpan: 2, accent: 4 },
        { id: 'tile-6', label: 'Feed', colStart: 4, rowStart: 2, colSpan: 1, rowSpan: 2, accent: 5 },
      ],
    },
  },
  {
    id: 'asymmetric',
    config: {
      columns: 4,
      rows: 4,
      templateMode: 'minmax',
      customColTemplate: 'repeat(4, minmax(0, 1fr))',
      colGap: 16,
      rowGap: 16,
      minHeight: 500,
      mobileStack: true,
      tiles: [
        { id: 'tile-1', label: 'Tall Left', colStart: 1, rowStart: 1, colSpan: 1, rowSpan: 3, accent: 0 },
        { id: 'tile-2', label: 'Wide Top', colStart: 2, rowStart: 1, colSpan: 2, rowSpan: 1, accent: 1 },
        { id: 'tile-3', label: 'Square', colStart: 4, rowStart: 1, colSpan: 1, rowSpan: 2, accent: 2 },
        { id: 'tile-4', label: 'Feature', colStart: 2, rowStart: 2, colSpan: 2, rowSpan: 2, accent: 3 },
        { id: 'tile-5', label: 'Note', colStart: 4, rowStart: 3, colSpan: 1, rowSpan: 1, accent: 4 },
        { id: 'tile-6', label: 'Strip', colStart: 1, rowStart: 4, colSpan: 2, rowSpan: 1, accent: 5 },
        { id: 'tile-7', label: 'Banner', colStart: 3, rowStart: 4, colSpan: 2, rowSpan: 1, accent: 6 },
      ],
    },
  },
];

export function cloneGridConfig(config: GridConfig): GridConfig {
  return {
    columns: config.columns,
    rows: config.rows,
    templateMode: config.templateMode,
    customColTemplate: config.customColTemplate,
    colGap: config.colGap,
    rowGap: config.rowGap,
    minHeight: config.minHeight,
    mobileStack: config.mobileStack,
    tiles: config.tiles.map((tile) => ({ ...tile })),
  };
}

export function getPresetConfig(id: PresetId): GridConfig {
  const found = GRID_PRESETS.find((preset) => preset.id === id) ?? GRID_PRESETS[0];
  return cloneGridConfig(found.config);
}

export function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

export function parseBoundedInt(
  raw: string,
  min: number,
  max: number,
  errorCode: GridErrorCode,
): Result<number> {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'invalid_number' };
  }
  // Number() alone would also read '0x4', '1e1' and '4.0' as integers.
  const num = /^-?\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
  if (!Number.isInteger(num)) {
    return { ok: false, error: 'invalid_number' };
  }
  if (num < min || num > max) {
    return { ok: false, error: errorCode };
  }
  return { ok: true, value: num };
}

export function validateCustomTemplate(raw: string): Result<string> {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed || trimmed.length > MAX_TEMPLATE_LENGTH) {
    return { ok: false, error: 'invalid_template' };
  }
  if (!SAFE_TEMPLATE_PATTERN.test(trimmed)) {
    return { ok: false, error: 'invalid_template' };
  }
  return { ok: true, value: trimmed };
}

export function clampTile(tile: GridTile, columns: number, rows: number): GridTile {
  const safeCols = clampInt(columns, MIN_COLUMNS, MAX_COLUMNS);
  const safeRows = clampInt(rows, MIN_ROWS, MAX_ROWS);
  const colStart = clampInt(tile.colStart, 1, safeCols);
  const rowStart = clampInt(tile.rowStart, 1, safeRows);
  const colSpan = clampInt(tile.colSpan, 1, safeCols - colStart + 1);
  const rowSpan = clampInt(tile.rowSpan, 1, safeRows - rowStart + 1);
  return {
    ...tile,
    label: tile.label.slice(0, MAX_LABEL_LENGTH),
    colStart,
    rowStart,
    colSpan,
    rowSpan,
    accent: Math.abs(Math.trunc(tile.accent)) % TILE_ACCENT_COUNT,
  };
}

export function resizeGrid(config: GridConfig, nextColumns: number, nextRows: number): GridConfig {
  const columns = clampInt(nextColumns, MIN_COLUMNS, MAX_COLUMNS);
  const rows = clampInt(nextRows, MIN_ROWS, MAX_ROWS);
  // A preset's sidebar tracks only fit its own column count.
  const dropPresetTracks =
    columns !== config.columns &&
    config.templateMode === 'custom' &&
    GRID_PRESETS.some(
      (preset) =>
        preset.config.templateMode === 'custom' &&
        preset.config.customColTemplate === config.customColTemplate,
    );
  return {
    ...config,
    ...(dropPresetTracks && {
      templateMode: 'minmax' as const,
      customColTemplate: `repeat(${columns}, minmax(0, 1fr))`,
    }),
    columns,
    rows,
    tiles: config.tiles.map((tile) => clampTile(tile, columns, rows)),
  };
}

export function resolveTemplateColumns(
  columns: number,
  mode: TemplateMode,
  customColTemplate: string,
): string {
  const safeCols = clampInt(columns, MIN_COLUMNS, MAX_COLUMNS);
  if (mode === 'fr') {
    return `repeat(${safeCols}, 1fr)`;
  }
  if (mode === 'custom') {
    const validated = validateCustomTemplate(customColTemplate);
    if (validated.ok) return validated.value;
  }
  return `repeat(${safeCols}, minmax(0, 1fr))`;
}

export function sanitizeIdentifier(label: string, fallbackIndex: number, used: Set<string>): string {
  const baseRaw = label
    .toLowerCase()
    .normalize('NFD')
    .replace(COMBINING_MARKS_PATTERN, '')
    .replace(/đ/g, 'd')
    .replace(NON_ALNUM_PATTERN, '-')
    .replace(/^-+|-+$/g, '');

  const prefixed = !baseRaw
    ? `item-${fallbackIndex}`
    : /^[0-9]/.test(baseRaw) || CSS_RESERVED_AREA_NAMES.has(baseRaw)
      ? `area-${baseRaw}`
      : baseRaw;

  let candidate = prefixed;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${prefixed}-${suffix}`;
    suffix += 1;
  }
  used.add(candidate);
  return candidate;
}

export function buildAreaNameMap(tiles: readonly GridTile[]): Record<string, string> {
  const used = new Set<string>();
  const map: Record<string, string> = {};
  tiles.forEach((tile, idx) => {
    map[tile.id] = sanitizeIdentifier(tile.label, idx + 1, used);
  });
  return map;
}

export function nextTileId(tiles: readonly GridTile[]): string {
  let maxNum = 0;
  for (const tile of tiles) {
    const match = /^tile-(\d+)$/.exec(tile.id);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `tile-${maxNum + 1}`;
}

export function findFirstOpenSlot(
  tiles: readonly GridTile[],
  columns: number,
  rows: number,
): { rowStart: number; colStart: number } | null {
  const safeCols = clampInt(columns, MIN_COLUMNS, MAX_COLUMNS);
  const safeRows = clampInt(rows, MIN_ROWS, MAX_ROWS);
  const occupied: boolean[][] = Array.from({ length: safeRows }, () =>
    Array.from({ length: safeCols }, () => false),
  );

  for (const rawTile of tiles) {
    const tile = clampTile(rawTile, safeCols, safeRows);
    for (let r = tile.rowStart; r < tile.rowStart + tile.rowSpan; r += 1) {
      for (let c = tile.colStart; c < tile.colStart + tile.colSpan; c += 1) {
        occupied[r - 1][c - 1] = true;
      }
    }
  }

  for (let r = 0; r < safeRows; r += 1) {
    for (let c = 0; c < safeCols; c += 1) {
      if (!occupied[r][c]) {
        return { rowStart: r + 1, colStart: c + 1 };
      }
    }
  }
  return null;
}

export function addTile(
  config: GridConfig,
  label: string,
  preferredSlot?: { rowStart: number; colStart: number },
): Result<{ config: GridConfig; addedTile: GridTile }> {
  if (config.tiles.length >= MAX_TILES) {
    return { ok: false, error: 'too_many_tiles' };
  }
  const slot = preferredSlot ?? findFirstOpenSlot(config.tiles, config.columns, config.rows) ?? {
    rowStart: 1,
    colStart: 1,
  };
  const id = nextTileId(config.tiles);
  const trimmedLabel = label.trim().slice(0, MAX_LABEL_LENGTH);
  const fallbackLabel = `Tile ${config.tiles.length + 1}`;
  const addedTile = clampTile(
    {
      id,
      label: trimmedLabel || fallbackLabel,
      colStart: slot.colStart,
      rowStart: slot.rowStart,
      colSpan: 1,
      rowSpan: 1,
      accent: config.tiles.length % TILE_ACCENT_COUNT,
    },
    config.columns,
    config.rows,
  );
  return {
    ok: true,
    value: {
      config: {
        ...config,
        tiles: [...config.tiles, addedTile],
      },
      addedTile,
    },
  };
}

export function removeTile(config: GridConfig, tileId: string): GridConfig {
  return {
    ...config,
    tiles: config.tiles.filter((tile) => tile.id !== tileId),
  };
}

export function updateTile(
  config: GridConfig,
  tileId: string,
  patch: Partial<Pick<GridTile, 'label' | 'colStart' | 'rowStart' | 'colSpan' | 'rowSpan'>>,
): GridConfig {
  return {
    ...config,
    tiles: config.tiles.map((tile) => {
      if (tile.id !== tileId) return tile;
      return clampTile({ ...tile, ...patch }, config.columns, config.rows);
    }),
  };
}

export function detectOverlaps(
  tiles: readonly GridTile[],
  columns: number,
  rows: number,
): OverlapInfo {
  const safeCols = clampInt(columns, MIN_COLUMNS, MAX_COLUMNS);
  const safeRows = clampInt(rows, MIN_ROWS, MAX_ROWS);
  const cellOwners: string[][][] = Array.from({ length: safeRows }, () =>
    Array.from({ length: safeCols }, () => [] as string[]),
  );

  for (const rawTile of tiles) {
    const tile = clampTile(rawTile, safeCols, safeRows);
    for (let r = tile.rowStart; r < tile.rowStart + tile.rowSpan; r += 1) {
      for (let c = tile.colStart; c < tile.colStart + tile.colSpan; c += 1) {
        cellOwners[r - 1][c - 1].push(tile.id);
      }
    }
  }

  const overlappingCells: OverlapCell[] = [];
  const overlappingTileSet = new Set<string>();
  const pairSet = new Set<string>();
  const pairs: [string, string][] = [];

  for (let r = 0; r < safeRows; r += 1) {
    for (let c = 0; c < safeCols; c += 1) {
      const owners = cellOwners[r][c];
      if (owners.length > 1) {
        overlappingCells.push({ row: r + 1, col: c + 1, tileIds: [...owners] });
        for (const id of owners) {
          overlappingTileSet.add(id);
        }
        for (let i = 0; i < owners.length; i += 1) {
          for (let j = i + 1; j < owners.length; j += 1) {
            const [a, b] = owners[i] < owners[j] ? [owners[i], owners[j]] : [owners[j], owners[i]];
            const key = `${a}::${b}`;
            if (!pairSet.has(key)) {
              pairSet.add(key);
              pairs.push([a, b]);
            }
          }
        }
      }
    }
  }

  return {
    overlappingTileIds: Array.from(overlappingTileSet),
    overlappingCells,
    overlapCellCount: overlappingCells.length,
    pairs,
  };
}

export function buildGapDeclarations(colGap: number, rowGap: number): string[] {
  const safeCol = clampInt(colGap, MIN_GAP_PX, MAX_GAP_PX);
  const safeRow = clampInt(rowGap, MIN_GAP_PX, MAX_GAP_PX);
  if (safeCol === safeRow) {
    return [`  gap: ${safeCol}px;`];
  }
  return [`  column-gap: ${safeCol}px;`, `  row-gap: ${safeRow}px;`];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function tailwindGapClass(prefix: 'gap' | 'gap-x' | 'gap-y', px: number): string {
  const safe = clampInt(px, MIN_GAP_PX, MAX_GAP_PX);
  const mapped = TAILWIND_GAP_SCALE[safe];
  return mapped !== undefined ? `${prefix}-${mapped}` : `${prefix}-[${safe}px]`;
}

export function generateCssCode(
  config: GridConfig,
  cssTemplateColumns: string,
  areaNamesById: Record<string, string>,
): string {
  const safeRows = clampInt(config.rows, MIN_ROWS, MAX_ROWS);
  const safeCols = clampInt(config.columns, MIN_COLUMNS, MAX_COLUMNS);
  const safeMinH = clampInt(config.minHeight, MIN_HEIGHT_PX, MAX_HEIGHT_PX);

  const lines: string[] = [
    '.grid-layout {',
    '  display: grid;',
    `  grid-template-columns: ${cssTemplateColumns};`,
    `  grid-template-rows: repeat(${safeRows}, minmax(0, 1fr));`,
    ...buildGapDeclarations(config.colGap, config.rowGap),
  ];
  if (safeMinH > 0) {
    lines.push(`  min-height: ${safeMinH}px;`);
  }
  lines.push('}');

  for (const rawTile of config.tiles) {
    const tile = clampTile(rawTile, safeCols, safeRows);
    const name = areaNamesById[tile.id] ?? tile.id;
    lines.push('');
    lines.push(`.grid-item--${name} {`);
    lines.push(`  grid-column: ${tile.colStart} / span ${tile.colSpan};`);
    lines.push(`  grid-row: ${tile.rowStart} / span ${tile.rowSpan};`);
    lines.push('}');
  }

  if (config.mobileStack) {
    lines.push('');
    lines.push(`@media (max-width: ${MOBILE_BREAKPOINT_PX}px) {`);
    lines.push('  .grid-layout {');
    lines.push('    grid-template-columns: 1fr;');
    lines.push('    grid-template-rows: auto;');
    lines.push('  }');
    lines.push('');
    lines.push('  .grid-layout > * {');
    lines.push('    grid-column: auto;');
    lines.push('    grid-row: auto;');
    lines.push('  }');
    lines.push('}');
  }

  return lines.join('\n');
}

export function generateAreasCssCode(
  config: GridConfig,
  cssTemplateColumns: string,
  areaNamesById: Record<string, string>,
  areaMatrix: string[][],
  areasValid: boolean,
): string {
  const safeRows = clampInt(config.rows, MIN_ROWS, MAX_ROWS);
  const safeCols = clampInt(config.columns, MIN_COLUMNS, MAX_COLUMNS);
  const safeMinH = clampInt(config.minHeight, MIN_HEIGHT_PX, MAX_HEIGHT_PX);

  const lines: string[] = [];
  if (!areasValid) {
    lines.push('/* Warning: resolve overlapping tiles for valid grid-template-areas */');
  }
  lines.push('.grid-layout {');
  lines.push('  display: grid;');
  lines.push(`  grid-template-columns: ${cssTemplateColumns};`);
  lines.push(`  grid-template-rows: repeat(${safeRows}, minmax(0, 1fr));`);
  lines.push(...buildGapDeclarations(config.colGap, config.rowGap));
  if (safeMinH > 0) {
    lines.push(`  min-height: ${safeMinH}px;`);
  }
  lines.push('  grid-template-areas:');
  areaMatrix.forEach((row, idx) => {
    const terminator = idx === areaMatrix.length - 1 ? ';' : '';
    lines.push(`    "${row.join(' ')}"${terminator}`);
  });
  lines.push('}');

  for (const rawTile of config.tiles) {
    const tile = clampTile(rawTile, safeCols, safeRows);
    const name = areaNamesById[tile.id] ?? tile.id;
    lines.push('');
    lines.push(`.grid-item--${name} {`);
    lines.push(`  grid-area: ${name};`);
    lines.push('}');
  }

  if (config.mobileStack) {
    lines.push('');
    lines.push(`@media (max-width: ${MOBILE_BREAKPOINT_PX}px) {`);
    lines.push('  .grid-layout {');
    lines.push('    grid-template-columns: 1fr;');
    lines.push('    grid-template-rows: auto;');
    lines.push('    grid-template-areas:');
    if (config.tiles.length === 0) {
      lines.push('      ".";');
    } else {
      config.tiles.forEach((rawTile, idx) => {
        const name = areaNamesById[rawTile.id] ?? rawTile.id;
        const terminator = idx === config.tiles.length - 1 ? ';' : '';
        lines.push(`      "${name}"${terminator}`);
      });
    }
    lines.push('  }');
    lines.push('}');
  }

  return lines.join('\n');
}

export function generateHtmlCode(
  config: GridConfig,
  areaNamesById: Record<string, string>,
): string {
  const safeCols = clampInt(config.columns, MIN_COLUMNS, MAX_COLUMNS);
  const safeRows = clampInt(config.rows, MIN_ROWS, MAX_ROWS);
  const lines: string[] = ['<div class="grid-layout">'];
  for (const rawTile of config.tiles) {
    const tile = clampTile(rawTile, safeCols, safeRows);
    const name = areaNamesById[tile.id] ?? tile.id;
    lines.push(
      `  <div class="grid-item grid-item--${name}">${escapeHtml(tile.label || name)}</div>`,
    );
  }
  lines.push('</div>');
  return lines.join('\n');
}

// Tailwind's grid-cols-N expands to repeat(N, minmax(0, 1fr)). Any other track list (1fr or
// custom) needs an arbitrary value, so the export keeps the columns the CSS tab shows.
function tailwindColumnClass(template: string, safeCols: number): string {
  if (template === `repeat(${safeCols}, minmax(0, 1fr))`) {
    return `grid-cols-${safeCols}`;
  }
  return `grid-cols-[${template.replace(/\s*,\s*/g, ',').replace(/\s+/g, '_')}]`;
}

export function generateTailwindCode(config: GridConfig): string {
  const safeCols = clampInt(config.columns, MIN_COLUMNS, MAX_COLUMNS);
  const safeRows = clampInt(config.rows, MIN_ROWS, MAX_ROWS);
  const safeColGap = clampInt(config.colGap, MIN_GAP_PX, MAX_GAP_PX);
  const safeRowGap = clampInt(config.rowGap, MIN_GAP_PX, MAX_GAP_PX);
  const safeMinH = clampInt(config.minHeight, MIN_HEIGHT_PX, MAX_HEIGHT_PX);
  const columnClass = tailwindColumnClass(
    resolveTemplateColumns(safeCols, config.templateMode, config.customColTemplate),
    safeCols,
  );

  const containerClasses: string[] = ['grid'];
  if (config.mobileStack) {
    containerClasses.push('grid-cols-1', `min-[769px]:${columnClass}`);
  } else {
    containerClasses.push(columnClass);
  }
  if (config.mobileStack) {
    containerClasses.push(`min-[769px]:grid-rows-${safeRows}`);
  } else {
    containerClasses.push(`grid-rows-${safeRows}`);
  }
  if (safeColGap === safeRowGap) {
    containerClasses.push(tailwindGapClass('gap', safeColGap));
  } else {
    containerClasses.push(
      tailwindGapClass('gap-x', safeColGap),
      tailwindGapClass('gap-y', safeRowGap),
    );
  }
  if (safeMinH > 0) {
    containerClasses.push(`min-h-[${safeMinH}px]`);
  }

  const lines: string[] = [`<div class="${containerClasses.join(' ')}">`];
  const prefix = config.mobileStack ? 'min-[769px]:' : '';

  for (const rawTile of config.tiles) {
    const tile = clampTile(rawTile, safeCols, safeRows);
    const itemClasses: string[] = [
      `${prefix}col-start-${tile.colStart}`,
      `${prefix}col-span-${tile.colSpan}`,
      `${prefix}row-start-${tile.rowStart}`,
      `${prefix}row-span-${tile.rowSpan}`,
    ];
    lines.push(`  <div class="${itemClasses.join(' ')}">${escapeHtml(tile.label || tile.id)}</div>`);
  }

  lines.push('</div>');
  return lines.join('\n');
}

export function buildFullHtmlDocument(
  title: string,
  cssCode: string,
  htmlCode: string,
  lang = 'en',
): string {
  const safeTitle = escapeHtml(title.trim() || 'CSS Grid Layout');
  return [
    '<!doctype html>',
    `<html lang="${escapeHtml(lang)}">`,
    '<head>',
    '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1" />',
    `  <title>${safeTitle}</title>`,
    '  <style>',
    '    * { box-sizing: border-box; }',
    '    body { margin: 0; padding: 24px; font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; }',
    '    .grid-item { padding: 16px; border-radius: 12px; background: #e2e8f0; font-weight: 600; display: flex; align-items: center; justify-content: center; }',
    cssCode
      .split('\n')
      .map((line) => (line ? `    ${line}` : ''))
      .join('\n'),
    '  </style>',
    '</head>',
    '<body>',
    htmlCode
      .split('\n')
      .map((line) => `  ${line}`)
      .join('\n'),
    '</body>',
    '</html>',
  ].join('\n');
}

export function analyzeGrid(config: GridConfig): GridAnalysis {
  const safeCols = clampInt(config.columns, MIN_COLUMNS, MAX_COLUMNS);
  const safeRows = clampInt(config.rows, MIN_ROWS, MAX_ROWS);
  const normalizedConfig: GridConfig = {
    ...config,
    columns: safeCols,
    rows: safeRows,
    colGap: clampInt(config.colGap, MIN_GAP_PX, MAX_GAP_PX),
    rowGap: clampInt(config.rowGap, MIN_GAP_PX, MAX_GAP_PX),
    minHeight: clampInt(config.minHeight, MIN_HEIGHT_PX, MAX_HEIGHT_PX),
    tiles: config.tiles.map((tile) => clampTile(tile, safeCols, safeRows)),
  };

  const areaNamesById = buildAreaNameMap(normalizedConfig.tiles);
  const overlaps = detectOverlaps(normalizedConfig.tiles, safeCols, safeRows);

  const areaMatrix: string[][] = Array.from({ length: safeRows }, () =>
    Array.from({ length: safeCols }, () => '.'),
  );
  const filledMatrix: boolean[][] = Array.from({ length: safeRows }, () =>
    Array.from({ length: safeCols }, () => false),
  );

  for (const tile of normalizedConfig.tiles) {
    const areaName = areaNamesById[tile.id] ?? tile.id;
    for (let r = tile.rowStart; r < tile.rowStart + tile.rowSpan; r += 1) {
      for (let c = tile.colStart; c < tile.colStart + tile.colSpan; c += 1) {
        filledMatrix[r - 1][c - 1] = true;
        if (areaMatrix[r - 1][c - 1] === '.') {
          areaMatrix[r - 1][c - 1] = areaName;
        }
      }
    }
  }

  let coveredCells = 0;
  for (let r = 0; r < safeRows; r += 1) {
    for (let c = 0; c < safeCols; c += 1) {
      if (filledMatrix[r][c]) {
        coveredCells += 1;
      }
    }
  }

  const totalCells = safeCols * safeRows;
  const emptyCells = Math.max(0, totalCells - coveredCells);
  const coverageRatio = totalCells > 0 ? coveredCells / totalCells : 0;
  const areasValid = !overlaps.overlappingCells.length;

  const cssTemplateColumns = resolveTemplateColumns(
    safeCols,
    normalizedConfig.templateMode,
    normalizedConfig.customColTemplate,
  );

  const stats: GridStats = {
    columns: safeCols,
    rows: safeRows,
    totalCells,
    tileCount: normalizedConfig.tiles.length,
    coveredCells,
    emptyCells,
    coverageRatio,
    overlapCellCount: overlaps.overlapCellCount,
    overlapPairCount: overlaps.pairs.length,
    hasOverlaps: overlaps.overlapCellCount > 0,
  };

  return {
    config: normalizedConfig,
    overlaps,
    stats,
    areaNamesById,
    areaMatrix,
    areasValid,
    cssTemplateColumns,
    cssOutput: generateCssCode(normalizedConfig, cssTemplateColumns, areaNamesById),
    htmlOutput: generateHtmlCode(normalizedConfig, areaNamesById),
    tailwindOutput: generateTailwindCode(normalizedConfig),
    areasOutput: generateAreasCssCode(
      normalizedConfig,
      cssTemplateColumns,
      areaNamesById,
      areaMatrix,
      areasValid,
    ),
  };
}
