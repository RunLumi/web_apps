export type LayoutMode = 'vertical' | 'horizontal' | 'grid';

export type SizingStrategy =
  | 'match-width'
  | 'match-height'
  | 'fit-largest'
  | 'fit-smallest'
  | 'original';

export type CrossAlign = 'start' | 'center' | 'end';

export type BackgroundPreset = 'transparent' | 'white' | 'dark' | 'custom';

export type CaptionPosition = 'none' | 'below' | 'overlay';

export type ExportFormat = 'image/png' | 'image/jpeg' | 'image/webp';

export type RotationDegrees = 0 | 90 | 180 | 270;

export type StitchItem = {
  id: string;
  name: string;
  width: number;
  height: number;
  rotation: RotationDegrees;
};

export type StitchOptions = {
  mode: LayoutMode;
  columns: number;
  sizing: SizingStrategy;
  align: CrossAlign;
  gap: number;
  padding: number;
  radius: number;
  dividerEnabled: boolean;
  dividerColor: string;
  dividerWidth: number;
  backgroundPreset: BackgroundPreset;
  backgroundColor: string;
  captionPosition: CaptionPosition;
  captionShowIndex: boolean;
  captionShowFilename: boolean;
  captionFontSize: number;
  maxDimension: number;
};

export type TileLayout = {
  id: string;
  index: number;
  name: string;
  rotation: RotationDegrees;
  /** Unscaled rotated natural width */
  sourceWidth: number;
  /** Unscaled rotated natural height */
  sourceHeight: number;
  /** Final placed image x in output canvas pixels */
  x: number;
  /** Final placed image y in output canvas pixels */
  y: number;
  /** Final placed image width in output canvas pixels */
  width: number;
  /** Final placed image height in output canvas pixels */
  height: number;
  /** Final height reserved below the image for caption text */
  captionHeight: number;
  /** Final corner radius scaled to output canvas */
  radius: number;
  /** Row index (0-based) */
  row: number;
  /** Column index (0-based) */
  col: number;
};

export type DividerLine = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
};

export type StitchLayout = {
  width: number;
  height: number;
  rawWidth: number;
  rawHeight: number;
  scaleFactor: number;
  wasCapped: boolean;
  megapixels: number;
  aspectRatio: number;
  aspectRatioLabel: string;
  rows: number;
  cols: number;
  padding: number;
  gap: number;
  captionFontSize: number;
  tiles: TileLayout[];
  dividers: DividerLine[];
};

export type SampleSlideSpec = {
  id: string;
  name: string;
  width: number;
  height: number;
  bgStart: string;
  bgEnd: string;
  accent: string;
  badge: string;
  ratioLabel: string;
};

export const BOUNDS = {
  minColumns: 2,
  maxColumns: 6,
  minGap: 0,
  maxGap: 120,
  minPadding: 0,
  maxPadding: 120,
  minRadius: 0,
  maxRadius: 64,
  minDividerWidth: 1,
  maxDividerWidth: 12,
  minCaptionFontSize: 10,
  maxCaptionFontSize: 48,
  minMaxDimension: 256,
  maxMaxDimension: 16384,
  maxFileCount: 60,
  maxFileSizeBytes: 50 * 1024 * 1024,
} as const;

export const MAX_DIMENSION_PRESETS = [2048, 4096, 8192, 12000] as const;

export const ACCEPTED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
] as const;

export const DEFAULT_OPTIONS: StitchOptions = {
  mode: 'vertical',
  columns: 2,
  sizing: 'match-width',
  align: 'center',
  gap: 16,
  padding: 24,
  radius: 12,
  dividerEnabled: false,
  dividerColor: '#cbd5e1',
  dividerWidth: 2,
  backgroundPreset: 'white',
  backgroundColor: '#f8fafc',
  captionPosition: 'none',
  captionShowIndex: true,
  captionShowFilename: true,
  captionFontSize: 18,
  maxDimension: 4096,
};

export const SAMPLE_SLIDES: readonly SampleSlideSpec[] = [
  {
    id: 'sample-1',
    name: 'aurora-ridge.png',
    width: 800,
    height: 600,
    bgStart: '#1d4ed8',
    bgEnd: '#0f766e',
    accent: '#99f6e4',
    badge: '01',
    ratioLabel: '4:3',
  },
  {
    id: 'sample-2',
    name: 'cedar-tower.png',
    width: 600,
    height: 800,
    bgStart: '#4338ca',
    bgEnd: '#be123c',
    accent: '#fecdd3',
    badge: '02',
    ratioLabel: '3:4',
  },
  {
    id: 'sample-3',
    name: 'harbor-panoramic.png',
    width: 900,
    height: 540,
    bgStart: '#0f172a',
    bgEnd: '#334155',
    accent: '#fde68a',
    badge: '03',
    ratioLabel: '5:3',
  },
];

export const LAYOUT_MODE_ORDER: readonly LayoutMode[] = ['vertical', 'horizontal', 'grid'];

export const SIZING_STRATEGY_ORDER: readonly SizingStrategy[] = [
  'match-width',
  'match-height',
  'fit-largest',
  'fit-smallest',
  'original',
];

export const ALIGN_ORDER: readonly CrossAlign[] = ['start', 'center', 'end'];

export const BACKGROUND_PRESET_ORDER: readonly BackgroundPreset[] = [
  'transparent',
  'white',
  'dark',
  'custom',
];

export const CAPTION_POSITION_ORDER: readonly CaptionPosition[] = ['none', 'below', 'overlay'];

export const EXPORT_FORMAT_ORDER: readonly ExportFormat[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
];

export function sampleSlidesToItems(): StitchItem[] {
  return SAMPLE_SLIDES.map((slide) => ({
    id: slide.id,
    name: slide.name,
    width: slide.width,
    height: slide.height,
    rotation: 0,
  }));
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function rotateDimensions(
  width: number,
  height: number,
  rotation: RotationDegrees,
): { width: number; height: number } {
  if (rotation === 90 || rotation === 270) {
    return { width: height, height: width };
  }
  return { width, height };
}

export function nextRotation(rotation: RotationDegrees): RotationDegrees {
  const next = (rotation + 90) % 360;
  if (next === 90 || next === 180 || next === 270) return next;
  return 0;
}

export function moveItem<T>(items: readonly T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return [...items];
  }
  const copy = [...items];
  const temp = copy[index];
  copy[index] = copy[target];
  copy[target] = temp;
  return copy;
}

export function reverseItems<T>(items: readonly T[]): T[] {
  return [...items].reverse();
}

export function removeItemById<T extends { id: string }>(items: readonly T[], id: string): T[] {
  return items.filter((item) => item.id !== id);
}

export function isValidHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function isAcceptedImageMime(mimeType: string): boolean {
  return (ACCEPTED_MIME_TYPES as readonly string[]).includes(mimeType.toLowerCase());
}

export function resolveBackgroundColor(
  preset: BackgroundPreset,
  customHex: string,
  format: ExportFormat,
): string | null {
  if (preset === 'transparent') {
    return format === 'image/jpeg' ? '#ffffff' : null;
  }
  if (preset === 'white') return '#ffffff';
  if (preset === 'dark') return '#0f172a';
  return isValidHexColor(customHex) ? customHex.trim().toLowerCase() : '#ffffff';
}

export function stripFileExtension(filename: string): string {
  const trimmed = filename.trim();
  const dot = trimmed.lastIndexOf('.');
  if (dot <= 0) return trimmed;
  return trimmed.slice(0, dot);
}

export function buildCaptionLabel(
  name: string,
  index: number,
  showIndex: boolean,
  showFilename: boolean,
): string {
  const parts: string[] = [];
  if (showIndex) {
    parts.push(`#${index + 1}`);
  }
  if (showFilename) {
    const clean = stripFileExtension(name);
    if (clean) parts.push(clean);
  }
  return parts.join(' · ');
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function computeAspectRatioLabel(width: number, height: number): string {
  if (width <= 0 || height <= 0) return '—';
  const divisor = gcd(width, height);
  const rw = Math.round(width / divisor);
  const rh = Math.round(height / divisor);
  if (rw <= 32 && rh <= 32) {
    return `${rw}:${rh}`;
  }
  if (width >= height) {
    const ratio = (width / height).toFixed(2).replace(/\.00$/, '');
    return `${ratio}:1`;
  }
  const ratio = (height / width).toFixed(2).replace(/\.00$/, '');
  return `1:${ratio}`;
}

export function formatMegapixels(width: number, height: number): number {
  if (width <= 0 || height <= 0) return 0;
  return Math.round(((width * height) / 1_000_000) * 100) / 100;
}

export function validateStitchOptions(options: StitchOptions): string[] {
  const errors: string[] = [];

  if (
    !Number.isInteger(options.columns) ||
    options.columns < BOUNDS.minColumns ||
    options.columns > BOUNDS.maxColumns
  ) {
    errors.push('errorColumnsRange');
  }
  if (!Number.isFinite(options.gap) || options.gap < BOUNDS.minGap || options.gap > BOUNDS.maxGap) {
    errors.push('errorGapRange');
  }
  if (
    !Number.isFinite(options.padding) ||
    options.padding < BOUNDS.minPadding ||
    options.padding > BOUNDS.maxPadding
  ) {
    errors.push('errorPaddingRange');
  }
  if (
    !Number.isFinite(options.radius) ||
    options.radius < BOUNDS.minRadius ||
    options.radius > BOUNDS.maxRadius
  ) {
    errors.push('errorRadiusRange');
  }
  if (
    !Number.isFinite(options.dividerWidth) ||
    options.dividerWidth < BOUNDS.minDividerWidth ||
    options.dividerWidth > BOUNDS.maxDividerWidth
  ) {
    errors.push('errorDividerWidthRange');
  }
  if (options.dividerEnabled && !isValidHexColor(options.dividerColor)) {
    errors.push('errorDividerColor');
  }
  if (options.backgroundPreset === 'custom' && !isValidHexColor(options.backgroundColor)) {
    errors.push('errorBackgroundColor');
  }
  if (
    !Number.isFinite(options.captionFontSize) ||
    options.captionFontSize < BOUNDS.minCaptionFontSize ||
    options.captionFontSize > BOUNDS.maxCaptionFontSize
  ) {
    errors.push('errorCaptionSizeRange');
  }
  if (
    !Number.isFinite(options.maxDimension) ||
    options.maxDimension < BOUNDS.minMaxDimension ||
    options.maxDimension > BOUNDS.maxMaxDimension
  ) {
    errors.push('errorMaxDimensionRange');
  }

  return errors;
}

function alignOffset(available: number, size: number, align: CrossAlign): number {
  const slack = Math.max(0, available - size);
  if (align === 'center') return slack / 2;
  if (align === 'end') return slack;
  return 0;
}

function computeScaledTileSize(
  width: number,
  height: number,
  sizing: SizingStrategy,
  maxW: number,
  maxH: number,
  minW: number,
  minH: number,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 1, height: 1 };

  switch (sizing) {
    case 'match-width': {
      const scale = maxW / width;
      return { width: maxW, height: Math.max(1, Math.round(height * scale)) };
    }
    case 'match-height': {
      const scale = maxH / height;
      return { width: Math.max(1, Math.round(width * scale)), height: maxH };
    }
    case 'fit-largest': {
      const scale = Math.min(maxW / width, maxH / height);
      return {
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale)),
      };
    }
    case 'fit-smallest': {
      const scale = Math.min(minW / width, minH / height);
      return {
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale)),
      };
    }
    case 'original':
    default:
      return { width: Math.round(width), height: Math.round(height) };
  }
}

export function computeStitchLayout(
  items: readonly StitchItem[],
  options: StitchOptions,
): StitchLayout {
  if (items.length === 0) {
    return {
      width: 0,
      height: 0,
      rawWidth: 0,
      rawHeight: 0,
      scaleFactor: 1,
      wasCapped: false,
      megapixels: 0,
      aspectRatio: 0,
      aspectRatioLabel: '—',
      rows: 0,
      cols: 0,
      padding: 0,
      gap: 0,
      captionFontSize: clamp(options.captionFontSize, BOUNDS.minCaptionFontSize, BOUNDS.maxCaptionFontSize),
      tiles: [],
      dividers: [],
    };
  }

  const gap = clamp(Math.round(options.gap), BOUNDS.minGap, BOUNDS.maxGap);
  const padding = clamp(Math.round(options.padding), BOUNDS.minPadding, BOUNDS.maxPadding);
  const radius = clamp(Math.round(options.radius), BOUNDS.minRadius, BOUNDS.maxRadius);
  const dividerWidth = clamp(
    Math.round(options.dividerWidth),
    BOUNDS.minDividerWidth,
    BOUNDS.maxDividerWidth,
  );
  const captionFontSize = clamp(
    Math.round(options.captionFontSize),
    BOUNDS.minCaptionFontSize,
    BOUNDS.maxCaptionFontSize,
  );
  const maxDimension = clamp(
    Math.round(options.maxDimension),
    BOUNDS.minMaxDimension,
    BOUNDS.maxMaxDimension,
  );

  const captionActive =
    options.captionPosition === 'below' && (options.captionShowIndex || options.captionShowFilename);
  const rawCaptionHeight = captionActive ? Math.round(captionFontSize * 1.9) : 0;

  const rotatedItems = items.map((item) => {
    const dims = rotateDimensions(
      Math.max(1, Math.round(item.width)),
      Math.max(1, Math.round(item.height)),
      item.rotation,
    );
    return {
      item,
      sourceWidth: dims.width,
      sourceHeight: dims.height,
    };
  });

  const maxW = Math.max(...rotatedItems.map((r) => r.sourceWidth));
  const maxH = Math.max(...rotatedItems.map((r) => r.sourceHeight));
  const minW = Math.min(...rotatedItems.map((r) => r.sourceWidth));
  const minH = Math.min(...rotatedItems.map((r) => r.sourceHeight));

  const scaledSizes = rotatedItems.map((r) =>
    computeScaledTileSize(r.sourceWidth, r.sourceHeight, options.sizing, maxW, maxH, minW, minH),
  );

  let cols = 1;
  let rows = items.length;
  if (options.mode === 'horizontal') {
    cols = items.length;
    rows = 1;
  } else if (options.mode === 'grid') {
    cols = Math.min(
      items.length,
      clamp(Math.round(options.columns), BOUNDS.minColumns, BOUNDS.maxColumns),
    );
    rows = Math.ceil(items.length / cols);
  }

  const colWidths = new Array<number>(cols).fill(0);
  const rowHeights = new Array<number>(rows).fill(0);

  for (let i = 0; i < scaledSizes.length; i++) {
    const r = options.mode === 'vertical' ? i : options.mode === 'horizontal' ? 0 : Math.floor(i / cols);
    const c = options.mode === 'vertical' ? 0 : options.mode === 'horizontal' ? i : i % cols;
    colWidths[c] = Math.max(colWidths[c], scaledSizes[i].width);
    rowHeights[r] = Math.max(rowHeights[r], scaledSizes[i].height + rawCaptionHeight);
  }

  const colStarts = new Array<number>(cols).fill(padding);
  for (let c = 1; c < cols; c++) {
    colStarts[c] = colStarts[c - 1] + colWidths[c - 1] + gap;
  }

  const rowStarts = new Array<number>(rows).fill(padding);
  for (let r = 1; r < rows; r++) {
    rowStarts[r] = rowStarts[r - 1] + rowHeights[r - 1] + gap;
  }

  const contentWidth = colWidths.reduce((sum, w) => sum + w, 0) + gap * (cols - 1);
  const contentHeight = rowHeights.reduce((sum, h) => sum + h, 0) + gap * (rows - 1);
  const rawWidth = Math.max(1, contentWidth + padding * 2);
  const rawHeight = Math.max(1, contentHeight + padding * 2);

  const rawMax = Math.max(rawWidth, rawHeight);
  const scaleFactor = rawMax > maxDimension ? maxDimension / rawMax : 1;
  const wasCapped = scaleFactor < 1;

  const finalWidth = Math.max(1, Math.round(rawWidth * scaleFactor));
  const finalHeight = Math.max(1, Math.round(rawHeight * scaleFactor));

  const tiles: TileLayout[] = scaledSizes.map((size, i) => {
    const r = options.mode === 'vertical' ? i : options.mode === 'horizontal' ? 0 : Math.floor(i / cols);
    const c = options.mode === 'vertical' ? 0 : options.mode === 'horizontal' ? i : i % cols;

    const cellW = colWidths[c];
    const cellH = rowHeights[r];
    const blockH = size.height + rawCaptionHeight;

    let offsetX = 0;
    let offsetY = 0;

    if (options.mode === 'vertical') {
      offsetX = alignOffset(cellW, size.width, options.align);
      offsetY = 0;
    } else if (options.mode === 'horizontal') {
      offsetX = 0;
      offsetY = alignOffset(cellH, blockH, options.align);
    } else {
      offsetX = alignOffset(cellW, size.width, options.align);
      offsetY = alignOffset(cellH, blockH, options.align);
    }

    const rawX = colStarts[c] + offsetX;
    const rawY = rowStarts[r] + offsetY;
    const maxTileRadius = Math.min(size.width, size.height) / 2;
    const effectiveRadius = Math.min(radius, maxTileRadius);

    return {
      id: rotatedItems[i].item.id,
      index: i,
      name: rotatedItems[i].item.name,
      rotation: rotatedItems[i].item.rotation,
      sourceWidth: rotatedItems[i].sourceWidth,
      sourceHeight: rotatedItems[i].sourceHeight,
      x: rawX * scaleFactor,
      y: rawY * scaleFactor,
      width: size.width * scaleFactor,
      height: size.height * scaleFactor,
      captionHeight: rawCaptionHeight * scaleFactor,
      radius: effectiveRadius * scaleFactor,
      row: r,
      col: c,
    };
  });

  const dividers: DividerLine[] = [];
  if (options.dividerEnabled) {
    const scaledLineWidth = Math.max(1, dividerWidth * scaleFactor);
    for (let r = 1; r < rows; r++) {
      const y = (rowStarts[r] - gap / 2) * scaleFactor;
      dividers.push({
        x1: padding * scaleFactor,
        y1: y,
        x2: (rawWidth - padding) * scaleFactor,
        y2: y,
        width: scaledLineWidth,
      });
    }
    for (let c = 1; c < cols; c++) {
      const x = (colStarts[c] - gap / 2) * scaleFactor;
      dividers.push({
        x1: x,
        y1: padding * scaleFactor,
        x2: x,
        y2: (rawHeight - padding) * scaleFactor,
        width: scaledLineWidth,
      });
    }
  }

  return {
    width: finalWidth,
    height: finalHeight,
    rawWidth,
    rawHeight,
    scaleFactor,
    wasCapped,
    megapixels: formatMegapixels(finalWidth, finalHeight),
    aspectRatio: finalWidth / finalHeight,
    aspectRatioLabel: computeAspectRatioLabel(finalWidth, finalHeight),
    rows,
    cols,
    padding: padding * scaleFactor,
    gap: gap * scaleFactor,
    captionFontSize: Math.max(8, Math.round(captionFontSize * scaleFactor)),
    tiles,
    dividers,
  };
}

export function estimateMimeExtension(format: ExportFormat): string {
  switch (format) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/webp':
      return 'webp';
    case 'image/png':
    default:
      return 'png';
  }
}

export function buildOutputFilename(
  mode: LayoutMode,
  count: number,
  format: ExportFormat,
  width: number,
  height: number,
): string {
  const ext = estimateMimeExtension(format);
  const safeCount = Math.max(0, Math.round(count));
  const safeW = Math.max(0, Math.round(width));
  const safeH = Math.max(0, Math.round(height));
  return `stitched-${mode}-${safeCount}x-${safeW}x${safeH}.${ext}`;
}
