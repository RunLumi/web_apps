export const FLEX_DIRECTIONS = ['row', 'row-reverse', 'column', 'column-reverse'] as const;
export const FLEX_WRAPS = ['nowrap', 'wrap', 'wrap-reverse'] as const;
export const JUSTIFY_CONTENTS = [
  'flex-start',
  'center',
  'flex-end',
  'space-between',
  'space-around',
  'space-evenly',
] as const;
export const ALIGN_ITEMS = ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'] as const;
export const ALIGN_CONTENTS = [
  'stretch',
  'flex-start',
  'center',
  'flex-end',
  'space-between',
  'space-around',
] as const;
export const ALIGN_SELFS = [
  'auto',
  'flex-start',
  'center',
  'flex-end',
  'stretch',
  'baseline',
] as const;
export const BASIS_MODES = ['auto', 'px', 'percent'] as const;

export type FlexDirection = (typeof FLEX_DIRECTIONS)[number];
export type FlexWrap = (typeof FLEX_WRAPS)[number];
export type JustifyContent = (typeof JUSTIFY_CONTENTS)[number];
export type AlignItems = (typeof ALIGN_ITEMS)[number];
export type AlignContent = (typeof ALIGN_CONTENTS)[number];
export type AlignSelf = (typeof ALIGN_SELFS)[number];
export type BasisMode = (typeof BASIS_MODES)[number];

export type FlexContainer = {
  direction: FlexDirection;
  wrap: FlexWrap;
  justifyContent: JustifyContent;
  alignItems: AlignItems;
  alignContent: AlignContent;
  rowGap: number;
  columnGap: number;
  height: number;
  padding: number;
};

export type FlexItem = {
  id: number;
  label: string;
  order: number;
  flexGrow: number;
  flexShrink: number;
  flexBasis: string;
  alignSelf: AlignSelf;
  minWidth: number;
};

export type FlexPresetId =
  | 'centered-modal'
  | 'navbar'
  | 'responsive-card-row'
  | 'equal-width-columns'
  | 'split-hero'
  | 'sticky-footer-column'
  | 'tag-cloud-wrap';

export type FlexPreset = {
  id: FlexPresetId;
  container: FlexContainer;
  items: FlexItem[];
};

export type AxisInfo = {
  mainAxis: 'horizontal' | 'vertical';
  crossAxis: 'horizontal' | 'vertical';
  mainStart: 'left' | 'right' | 'top' | 'bottom';
  crossStart: 'left' | 'right' | 'top' | 'bottom';
  isMainReversed: boolean;
  isCrossReversed: boolean;
};

export type ParsedBasis =
  | { mode: 'auto'; value: number }
  | { mode: 'px'; value: number }
  | { mode: 'percent'; value: number };

export type FlexErrorCode =
  | 'INVALID_CONTAINER_PROPERTY'
  | 'GAP_OUT_OF_RANGE'
  | 'HEIGHT_OUT_OF_RANGE'
  | 'PADDING_OUT_OF_RANGE'
  | 'ITEM_COUNT_OUT_OF_RANGE'
  | 'INVALID_ITEM_PROPERTY'
  | 'ORDER_OUT_OF_RANGE'
  | 'GROW_OUT_OF_RANGE'
  | 'SHRINK_OUT_OF_RANGE'
  | 'INVALID_FLEX_BASIS'
  | 'MIN_WIDTH_OUT_OF_RANGE';

export type Result<T> = { ok: true; value: T } | { ok: false; error: FlexErrorCode };

export const MIN_ITEMS = 1;
export const MAX_ITEMS = 12;
export const GAP_MIN = 0;
export const GAP_MAX = 80;
export const HEIGHT_MIN = 120;
export const HEIGHT_MAX = 600;
export const PADDING_MIN = 0;
export const PADDING_MAX = 64;
export const ORDER_MIN = -10;
export const ORDER_MAX = 10;
export const GROW_MIN = 0;
export const GROW_MAX = 10;
export const SHRINK_MIN = 0;
export const SHRINK_MAX = 10;
export const MIN_WIDTH_MIN = 0;
export const MIN_WIDTH_MAX = 400;
export const BASIS_PX_MIN = 0;
export const BASIS_PX_MAX = 600;
export const BASIS_PERCENT_MIN = 0;
export const BASIS_PERCENT_MAX = 100;
export const MAX_LABEL_LENGTH = 24;

export const DEFAULT_CONTAINER: FlexContainer = {
  direction: 'row',
  wrap: 'nowrap',
  justifyContent: 'flex-start',
  alignItems: 'stretch',
  alignContent: 'stretch',
  rowGap: 16,
  columnGap: 16,
  height: 240,
  padding: 16,
};

export function createDefaultItem(id: number, overrides: Partial<FlexItem> = {}): FlexItem {
  return {
    id,
    label: `Item ${id}`,
    order: 0,
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: 'auto',
    alignSelf: 'auto',
    minWidth: 0,
    ...overrides,
  };
}

export const PRESETS: readonly FlexPreset[] = [
  {
    id: 'equal-width-columns',
    container: {
      direction: 'row',
      wrap: 'nowrap',
      justifyContent: 'flex-start',
      alignItems: 'stretch',
      alignContent: 'stretch',
      rowGap: 16,
      columnGap: 16,
      height: 240,
      padding: 16,
    },
    items: [
      createDefaultItem(1, { label: 'Col 1', flexGrow: 1, flexBasis: '0px' }),
      createDefaultItem(2, { label: 'Col 2', flexGrow: 1, flexBasis: '0px' }),
      createDefaultItem(3, { label: 'Col 3', flexGrow: 1, flexBasis: '0px' }),
    ],
  },
  {
    id: 'centered-modal',
    container: {
      direction: 'row',
      wrap: 'nowrap',
      justifyContent: 'center',
      alignItems: 'center',
      alignContent: 'stretch',
      rowGap: 16,
      columnGap: 16,
      height: 280,
      padding: 24,
    },
    items: [createDefaultItem(1, { label: 'Modal', minWidth: 200 })],
  },
  {
    id: 'navbar',
    container: {
      direction: 'row',
      wrap: 'nowrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      alignContent: 'stretch',
      rowGap: 12,
      columnGap: 16,
      height: 140,
      padding: 16,
    },
    items: [
      createDefaultItem(1, { label: 'Brand', flexShrink: 0 }),
      createDefaultItem(2, { label: 'Links', flexGrow: 1 }),
      createDefaultItem(3, { label: 'CTA', flexShrink: 0 }),
    ],
  },
  {
    id: 'responsive-card-row',
    container: {
      direction: 'row',
      wrap: 'wrap',
      justifyContent: 'flex-start',
      alignItems: 'stretch',
      alignContent: 'flex-start',
      rowGap: 16,
      columnGap: 16,
      height: 280,
      padding: 16,
    },
    items: [
      createDefaultItem(1, { label: 'Card 1', flexGrow: 1, flexBasis: '160px', minWidth: 120 }),
      createDefaultItem(2, { label: 'Card 2', flexGrow: 1, flexBasis: '160px', minWidth: 120 }),
      createDefaultItem(3, { label: 'Card 3', flexGrow: 1, flexBasis: '160px', minWidth: 120 }),
      createDefaultItem(4, { label: 'Card 4', flexGrow: 1, flexBasis: '160px', minWidth: 120 }),
    ],
  },
  {
    id: 'split-hero',
    container: {
      direction: 'row',
      wrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      alignContent: 'center',
      rowGap: 24,
      columnGap: 24,
      height: 300,
      padding: 24,
    },
    items: [
      createDefaultItem(1, { label: 'Content', flexGrow: 1, flexBasis: '200px', minWidth: 180 }),
      createDefaultItem(2, { label: 'Media', flexGrow: 1, flexBasis: '200px', minWidth: 180 }),
    ],
  },
  {
    id: 'sticky-footer-column',
    container: {
      direction: 'column',
      wrap: 'nowrap',
      justifyContent: 'flex-start',
      alignItems: 'stretch',
      alignContent: 'stretch',
      rowGap: 12,
      columnGap: 12,
      height: 360,
      padding: 16,
    },
    items: [
      createDefaultItem(1, { label: 'Header', flexShrink: 0 }),
      createDefaultItem(2, { label: 'Main', flexGrow: 1 }),
      createDefaultItem(3, { label: 'Footer', flexShrink: 0 }),
    ],
  },
  {
    id: 'tag-cloud-wrap',
    container: {
      direction: 'row',
      wrap: 'wrap',
      justifyContent: 'flex-start',
      alignItems: 'center',
      alignContent: 'flex-start',
      rowGap: 8,
      columnGap: 8,
      height: 220,
      padding: 16,
    },
    items: [
      createDefaultItem(1, { label: 'Design' }),
      createDefaultItem(2, { label: 'Layout' }),
      createDefaultItem(3, { label: 'CSS' }),
      createDefaultItem(4, { label: 'Flexbox' }),
      createDefaultItem(5, { label: 'Responsive' }),
      createDefaultItem(6, { label: 'UI' }),
    ],
  },
];

const BASIS_PX_PATTERN = /^(\d+(?:\.\d+)?)px$/;
const BASIS_PERCENT_PATTERN = /^(\d+(?:\.\d+)?)%$/;

export function parseFlexBasis(basis: string): Result<ParsedBasis> {
  const trimmed = basis.trim();
  if (trimmed === 'auto') {
    return { ok: true, value: { mode: 'auto', value: 0 } };
  }
  const pxMatch = BASIS_PX_PATTERN.exec(trimmed);
  if (pxMatch) {
    const value = Number(pxMatch[1]);
    if (!Number.isFinite(value) || value < BASIS_PX_MIN || value > BASIS_PX_MAX) {
      return { ok: false, error: 'INVALID_FLEX_BASIS' };
    }
    return { ok: true, value: { mode: 'px', value } };
  }
  const pctMatch = BASIS_PERCENT_PATTERN.exec(trimmed);
  if (pctMatch) {
    const value = Number(pctMatch[1]);
    if (!Number.isFinite(value) || value < BASIS_PERCENT_MIN || value > BASIS_PERCENT_MAX) {
      return { ok: false, error: 'INVALID_FLEX_BASIS' };
    }
    return { ok: true, value: { mode: 'percent', value } };
  }
  return { ok: false, error: 'INVALID_FLEX_BASIS' };
}

export function formatFlexBasis(mode: BasisMode, value: number): string {
  if (mode === 'auto') return 'auto';
  // NaN falls back to 0 so the result is always a valid basis.
  const n = Number.isNaN(value) ? 0 : value;
  const clamped =
    mode === 'px'
      ? Math.min(BASIS_PX_MAX, Math.max(BASIS_PX_MIN, Math.round(n)))
      : Math.min(BASIS_PERCENT_MAX, Math.max(BASIS_PERCENT_MIN, Math.round(n)));
  return mode === 'px' ? `${clamped}px` : `${clamped}%`;
}

export function getAxisInfo(direction: FlexDirection, wrap: FlexWrap): AxisInfo {
  const isCrossReversed = wrap === 'wrap-reverse';
  if (direction === 'row') {
    return {
      mainAxis: 'horizontal',
      crossAxis: 'vertical',
      mainStart: 'left',
      crossStart: isCrossReversed ? 'bottom' : 'top',
      isMainReversed: false,
      isCrossReversed,
    };
  }
  if (direction === 'row-reverse') {
    return {
      mainAxis: 'horizontal',
      crossAxis: 'vertical',
      mainStart: 'right',
      crossStart: isCrossReversed ? 'bottom' : 'top',
      isMainReversed: true,
      isCrossReversed,
    };
  }
  if (direction === 'column') {
    return {
      mainAxis: 'vertical',
      crossAxis: 'horizontal',
      mainStart: 'top',
      crossStart: isCrossReversed ? 'right' : 'left',
      isMainReversed: false,
      isCrossReversed,
    };
  }
  return {
    mainAxis: 'vertical',
    crossAxis: 'horizontal',
    mainStart: 'bottom',
    crossStart: isCrossReversed ? 'right' : 'left',
    isMainReversed: true,
    isCrossReversed,
  };
}

export function validateContainer(container: FlexContainer): Result<FlexContainer> {
  if (
    !FLEX_DIRECTIONS.includes(container.direction) ||
    !FLEX_WRAPS.includes(container.wrap) ||
    !JUSTIFY_CONTENTS.includes(container.justifyContent) ||
    !ALIGN_ITEMS.includes(container.alignItems) ||
    !ALIGN_CONTENTS.includes(container.alignContent)
  ) {
    return { ok: false, error: 'INVALID_CONTAINER_PROPERTY' };
  }
  if (
    !Number.isFinite(container.rowGap) ||
    !Number.isFinite(container.columnGap) ||
    container.rowGap < GAP_MIN ||
    container.rowGap > GAP_MAX ||
    container.columnGap < GAP_MIN ||
    container.columnGap > GAP_MAX
  ) {
    return { ok: false, error: 'GAP_OUT_OF_RANGE' };
  }
  if (
    !Number.isFinite(container.height) ||
    container.height < HEIGHT_MIN ||
    container.height > HEIGHT_MAX
  ) {
    return { ok: false, error: 'HEIGHT_OUT_OF_RANGE' };
  }
  if (
    !Number.isFinite(container.padding) ||
    container.padding < PADDING_MIN ||
    container.padding > PADDING_MAX
  ) {
    return { ok: false, error: 'PADDING_OUT_OF_RANGE' };
  }
  return { ok: true, value: container };
}

export function validateItem(item: FlexItem): Result<FlexItem> {
  if (!ALIGN_SELFS.includes(item.alignSelf)) {
    return { ok: false, error: 'INVALID_ITEM_PROPERTY' };
  }
  // CSS order takes an integer, so a fractional value is rejected.
  if (!Number.isInteger(item.order) || item.order < ORDER_MIN || item.order > ORDER_MAX) {
    return { ok: false, error: 'ORDER_OUT_OF_RANGE' };
  }
  if (!Number.isFinite(item.flexGrow) || item.flexGrow < GROW_MIN || item.flexGrow > GROW_MAX) {
    return { ok: false, error: 'GROW_OUT_OF_RANGE' };
  }
  if (
    !Number.isFinite(item.flexShrink) ||
    item.flexShrink < SHRINK_MIN ||
    item.flexShrink > SHRINK_MAX
  ) {
    return { ok: false, error: 'SHRINK_OUT_OF_RANGE' };
  }
  const basisRes = parseFlexBasis(item.flexBasis);
  if (!basisRes.ok) {
    return { ok: false, error: basisRes.error };
  }
  if (
    !Number.isFinite(item.minWidth) ||
    item.minWidth < MIN_WIDTH_MIN ||
    item.minWidth > MIN_WIDTH_MAX
  ) {
    return { ok: false, error: 'MIN_WIDTH_OUT_OF_RANGE' };
  }
  return { ok: true, value: item };
}

export function validateItems(items: readonly FlexItem[]): Result<readonly FlexItem[]> {
  if (items.length < MIN_ITEMS || items.length > MAX_ITEMS) {
    return { ok: false, error: 'ITEM_COUNT_OUT_OF_RANGE' };
  }
  for (const item of items) {
    const res = validateItem(item);
    if (!res.ok) return { ok: false, error: res.error };
  }
  return { ok: true, value: items };
}

export function clonePreset(preset: FlexPreset): { container: FlexContainer; items: FlexItem[] } {
  return {
    container: { ...preset.container },
    items: preset.items.map((item) => ({ ...item })),
  };
}

export function matchPreset(container: FlexContainer, items: readonly FlexItem[]): FlexPresetId | null {
  for (const preset of PRESETS) {
    const c = preset.container;
    if (
      c.direction !== container.direction ||
      c.wrap !== container.wrap ||
      c.justifyContent !== container.justifyContent ||
      c.alignItems !== container.alignItems ||
      c.alignContent !== container.alignContent ||
      c.rowGap !== container.rowGap ||
      c.columnGap !== container.columnGap ||
      c.height !== container.height ||
      c.padding !== container.padding ||
      preset.items.length !== items.length
    ) {
      continue;
    }
    const allMatch = preset.items.every((pi, idx) => {
      const it = items[idx];
      return (
        pi.order === it.order &&
        pi.flexGrow === it.flexGrow &&
        pi.flexShrink === it.flexShrink &&
        pi.flexBasis.trim() === it.flexBasis.trim() &&
        pi.alignSelf === it.alignSelf &&
        pi.minWidth === it.minWidth
      );
    });
    if (allMatch) return preset.id;
  }
  return null;
}

export function itemHasOverrides(item: FlexItem): boolean {
  return (
    item.order !== 0 ||
    item.flexGrow !== 0 ||
    item.flexShrink !== 1 ||
    item.flexBasis.trim() !== 'auto' ||
    item.alignSelf !== 'auto' ||
    item.minWidth > 0
  );
}

export function formatFlexShorthand(item: FlexItem): string {
  return `${item.flexGrow} ${item.flexShrink} ${item.flexBasis.trim()}`;
}

export function generateCss(
  container: FlexContainer,
  items: readonly FlexItem[],
  verbose = false,
): Result<string> {
  const cRes = validateContainer(container);
  if (!cRes.ok) return { ok: false, error: cRes.error };
  const iRes = validateItems(items);
  if (!iRes.ok) return { ok: false, error: iRes.error };

  const containerLines: string[] = ['  display: flex;'];

  if (verbose || container.direction !== 'row') {
    containerLines.push(`  flex-direction: ${container.direction};`);
  }
  if (verbose || container.wrap !== 'nowrap') {
    containerLines.push(`  flex-wrap: ${container.wrap};`);
  }
  if (verbose || container.justifyContent !== 'flex-start') {
    containerLines.push(`  justify-content: ${container.justifyContent};`);
  }
  if (verbose || container.alignItems !== 'stretch') {
    containerLines.push(`  align-items: ${container.alignItems};`);
  }
  if (verbose || (container.wrap !== 'nowrap' && container.alignContent !== 'stretch')) {
    containerLines.push(`  align-content: ${container.alignContent};`);
  }

  if (verbose) {
    containerLines.push(`  row-gap: ${container.rowGap}px;`);
    containerLines.push(`  column-gap: ${container.columnGap}px;`);
  } else if (container.rowGap > 0 && container.columnGap > 0) {
    if (container.rowGap === container.columnGap) {
      containerLines.push(`  gap: ${container.rowGap}px;`);
    } else {
      containerLines.push(`  gap: ${container.rowGap}px ${container.columnGap}px;`);
    }
  } else if (container.rowGap > 0) {
    containerLines.push(`  row-gap: ${container.rowGap}px;`);
  } else if (container.columnGap > 0) {
    containerLines.push(`  column-gap: ${container.columnGap}px;`);
  }

  containerLines.push(`  min-height: ${container.height}px;`);
  if (verbose || container.padding > 0) {
    containerLines.push(`  padding: ${container.padding}px;`);
  }
  // The preview stage sizes every box as border-box, so the export must too.
  containerLines.push('  box-sizing: border-box;');

  const blocks: string[] = [
    `.flex-container {\n${containerLines.join('\n')}\n}`,
    '.flex-item {\n  box-sizing: border-box;\n}',
  ];

  items.forEach((item, index) => {
    const nth = index + 1;
    const itemLines: string[] = [];

    if (verbose) {
      itemLines.push(`  order: ${item.order};`);
      itemLines.push(`  flex-grow: ${item.flexGrow};`);
      itemLines.push(`  flex-shrink: ${item.flexShrink};`);
      itemLines.push(`  flex-basis: ${item.flexBasis.trim()};`);
      itemLines.push(`  align-self: ${item.alignSelf};`);
      // 0 means unset, and the CSS default (and the preview) is auto, not 0px.
      itemLines.push(`  min-width: ${item.minWidth > 0 ? `${item.minWidth}px` : 'auto'};`);
    } else {
      if (item.order !== 0) {
        itemLines.push(`  order: ${item.order};`);
      }
      if (item.flexGrow !== 0 || item.flexShrink !== 1 || item.flexBasis.trim() !== 'auto') {
        itemLines.push(`  flex: ${formatFlexShorthand(item)};`);
      }
      if (item.alignSelf !== 'auto') {
        itemLines.push(`  align-self: ${item.alignSelf};`);
      }
      if (item.minWidth > 0) {
        itemLines.push(`  min-width: ${item.minWidth}px;`);
      }
    }

    if (itemLines.length > 0) {
      blocks.push(`.flex-item:nth-child(${nth}) {\n${itemLines.join('\n')}\n}`);
    }
  });

  return { ok: true, value: blocks.join('\n\n') };
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function generateHtml(items: readonly FlexItem[], fallbackLabel = 'Item'): Result<string> {
  const iRes = validateItems(items);
  if (!iRes.ok) return { ok: false, error: iRes.error };

  const lines = items.map((item, idx) => {
    const raw = item.label.trim() || `${fallbackLabel} ${idx + 1}`;
    return `  <div class="flex-item">${escapeHtml(raw)}</div>`;
  });

  return {
    ok: true,
    value: `<div class="flex-container">\n${lines.join('\n')}\n</div>`,
  };
}

/**
 * The downloaded .html file: a whole page around the generateHtml fragment. Without the charset
 * a browser can misread non-ASCII labels, and without the link the CSS file is never applied.
 */
export function toHtmlDocument(fragment: string, cssFile: string): string {
  if (!fragment) return '';
  return [
    '<!doctype html>',
    '<html>',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>Flexbox layout</title>',
    `<link rel="stylesheet" href="${escapeHtml(cssFile)}">`,
    '</head>',
    '<body>',
    fragment,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

const TAILWIND_SPACING_SCALE: Readonly<Record<number, string>> = {
  0: '0',
  1: 'px',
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
};

function twSpaceToken(px: number): string {
  return TAILWIND_SPACING_SCALE[px] ?? `[${px}px]`;
}

const TW_DIRECTION: Readonly<Record<FlexDirection, string>> = {
  row: 'flex-row',
  'row-reverse': 'flex-row-reverse',
  column: 'flex-col',
  'column-reverse': 'flex-col-reverse',
};

const TW_WRAP: Readonly<Record<FlexWrap, string>> = {
  nowrap: 'flex-nowrap',
  wrap: 'flex-wrap',
  'wrap-reverse': 'flex-wrap-reverse',
};

const TW_JUSTIFY: Readonly<Record<JustifyContent, string>> = {
  'flex-start': 'justify-start',
  center: 'justify-center',
  'flex-end': 'justify-end',
  'space-between': 'justify-between',
  'space-around': 'justify-around',
  'space-evenly': 'justify-evenly',
};

const TW_ALIGN_ITEMS: Readonly<Record<AlignItems, string>> = {
  stretch: 'items-stretch',
  'flex-start': 'items-start',
  center: 'items-center',
  'flex-end': 'items-end',
  baseline: 'items-baseline',
};

const TW_ALIGN_CONTENT: Readonly<Record<AlignContent, string>> = {
  stretch: 'content-stretch',
  'flex-start': 'content-start',
  center: 'content-center',
  'flex-end': 'content-end',
  'space-between': 'content-between',
  'space-around': 'content-around',
};

const TW_ALIGN_SELF: Readonly<Record<AlignSelf, string>> = {
  auto: 'self-auto',
  'flex-start': 'self-start',
  center: 'self-center',
  'flex-end': 'self-end',
  stretch: 'self-stretch',
  baseline: 'self-baseline',
};

export function generateTailwind(
  container: FlexContainer,
  items: readonly FlexItem[],
  verbose = false,
  fallbackLabel = 'Item',
): Result<string> {
  const cRes = validateContainer(container);
  if (!cRes.ok) return { ok: false, error: cRes.error };
  const iRes = validateItems(items);
  if (!iRes.ok) return { ok: false, error: iRes.error };

  const containerClasses: string[] = ['flex'];

  if (verbose || container.direction !== 'row') {
    containerClasses.push(TW_DIRECTION[container.direction]);
  }
  if (verbose || container.wrap !== 'nowrap') {
    containerClasses.push(TW_WRAP[container.wrap]);
  }
  if (verbose || container.justifyContent !== 'flex-start') {
    containerClasses.push(TW_JUSTIFY[container.justifyContent]);
  }
  if (verbose || container.alignItems !== 'stretch') {
    containerClasses.push(TW_ALIGN_ITEMS[container.alignItems]);
  }
  if (verbose || (container.wrap !== 'nowrap' && container.alignContent !== 'stretch')) {
    containerClasses.push(TW_ALIGN_CONTENT[container.alignContent]);
  }

  if (container.rowGap === container.columnGap) {
    if (verbose || container.rowGap > 0) {
      containerClasses.push(`gap-${twSpaceToken(container.rowGap)}`);
    }
  } else {
    if (verbose || container.rowGap > 0) {
      containerClasses.push(`gap-y-${twSpaceToken(container.rowGap)}`);
    }
    if (verbose || container.columnGap > 0) {
      containerClasses.push(`gap-x-${twSpaceToken(container.columnGap)}`);
    }
  }

  containerClasses.push(`min-h-[${container.height}px]`);
  if (verbose || container.padding > 0) {
    containerClasses.push(`p-${twSpaceToken(container.padding)}`);
  }
  containerClasses.push('box-border');

  const itemLines = items.map((item, idx) => {
    const classes: string[] = [];
    if (verbose || item.order !== 0) {
      classes.push(item.order < 0 ? `order-[${item.order}]` : `order-${item.order}`);
    }
    if (verbose || item.flexGrow !== 0) {
      if (item.flexGrow === 0) classes.push('grow-0');
      else if (item.flexGrow === 1) classes.push('grow');
      else classes.push(`grow-[${item.flexGrow}]`);
    }
    if (verbose || item.flexShrink !== 1) {
      if (item.flexShrink === 0) classes.push('shrink-0');
      else if (item.flexShrink === 1) classes.push('shrink');
      else classes.push(`shrink-[${item.flexShrink}]`);
    }
    const basis = item.flexBasis.trim();
    if (verbose || basis !== 'auto') {
      classes.push(basis === 'auto' ? 'basis-auto' : `basis-[${basis}]`);
    }
    if (verbose || item.alignSelf !== 'auto') {
      classes.push(TW_ALIGN_SELF[item.alignSelf]);
    }
    if (verbose || item.minWidth > 0) {
      classes.push(item.minWidth > 0 ? `min-w-[${item.minWidth}px]` : 'min-w-[auto]');
    }
    classes.push('box-border');

    const raw = item.label.trim() || `${fallbackLabel} ${idx + 1}`;
    return `  <div class="${classes.join(' ')}">${escapeHtml(raw)}</div>`;
  });

  return {
    ok: true,
    value: `<div class="${containerClasses.join(' ')}">\n${itemLines.join('\n')}\n</div>`,
  };
}

export function nextItemId(items: readonly FlexItem[]): number {
  let maxId = 0;
  for (const item of items) {
    if (item.id > maxId) maxId = item.id;
  }
  return maxId + 1;
}

export function computeEqualColumnWidth(
  containerWidthPx: number,
  paddingPx: number,
  columnGapPx: number,
  itemCount: number,
): number {
  if (itemCount <= 0 || !Number.isFinite(containerWidthPx)) return 0;
  const inner = Math.max(0, containerWidthPx - paddingPx * 2);
  const totalGaps = Math.max(0, (itemCount - 1) * columnGapPx);
  return Math.max(0, (inner - totalGaps) / itemCount);
}
