export const MAX_IMAGES = 50;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MIN_CUSTOM_MARGIN_PT = 0;
export const MAX_CUSTOM_MARGIN_PT = 144;
export const MIN_JPEG_QUALITY = 50;
export const MAX_JPEG_QUALITY = 95;
export const CAPTION_HEIGHT_PT = 16;
export const FOOTER_HEIGHT_PT = 18;
export const GRID_GUTTER_PT = 12;
export const BASE_PDF_OVERHEAD_BYTES = 1200;
export const PAGE_PDF_OVERHEAD_BYTES = 450;
export const FONT_PDF_OVERHEAD_BYTES = 2200;

export const SUPPORTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export const PAGE_SIZE_IDS = [
  'fit',
  'letter',
  'a4',
  'a5',
  'legal',
  'slide16x9',
  'square8',
] as const;

export const ORIENTATION_IDS = ['auto', 'portrait', 'landscape'] as const;
export const SCALE_MODE_IDS = ['contain', 'cover', 'original'] as const;
export const MARGIN_PRESET_IDS = ['none', 'narrow', 'standard', 'wide', 'custom'] as const;
export const BACKGROUND_IDS = ['white', 'dark'] as const;
export const GRID_MODES = [1, 2, 4] as const;
export const COMPRESSION_MODES = ['original', 'jpeg'] as const;
export const DPI_OPTIONS = [150, 200, 300] as const;
export const ROTATION_ANGLES = [0, 90, 180, 270] as const;

export type SupportedMimeType = (typeof SUPPORTED_MIME_TYPES)[number];
export type PageSizeId = (typeof PAGE_SIZE_IDS)[number];
export type OrientationId = (typeof ORIENTATION_IDS)[number];
export type ScaleModeId = (typeof SCALE_MODE_IDS)[number];
export type MarginPresetId = (typeof MARGIN_PRESET_IDS)[number];
export type BackgroundId = (typeof BACKGROUND_IDS)[number];
export type GridMode = (typeof GRID_MODES)[number];
export type CompressionMode = (typeof COMPRESSION_MODES)[number];
export type DpiOption = (typeof DPI_OPTIONS)[number];
export type RotationAngle = (typeof ROTATION_ANGLES)[number];

export interface FixedPageSpec {
  id: Exclude<PageSizeId, 'fit'>;
  widthPt: number;
  heightPt: number;
}

export const PAGE_PRESETS: Record<Exclude<PageSizeId, 'fit'>, FixedPageSpec> = {
  letter: { id: 'letter', widthPt: 612, heightPt: 792 },
  a4: { id: 'a4', widthPt: 595.28, heightPt: 841.89 },
  a5: { id: 'a5', widthPt: 419.53, heightPt: 595.28 },
  legal: { id: 'legal', widthPt: 612, heightPt: 1008 },
  slide16x9: { id: 'slide16x9', widthPt: 960, heightPt: 540 },
  square8: { id: 'square8', widthPt: 576, heightPt: 576 },
};

export const MARGIN_PRESETS_PT: Record<Exclude<MarginPresetId, 'custom'>, number> = {
  none: 0,
  narrow: 18,
  standard: 36,
  wide: 72,
};

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ImageItemMeta {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  widthPx: number;
  heightPx: number;
  rotation: RotationAngle;
  isDemo?: boolean;
}

export interface PdfLayoutConfig {
  pageSize: PageSizeId;
  orientation: OrientationId;
  scaleMode: ScaleModeId;
  marginPreset: MarginPresetId;
  customMarginPt: number;
  background: BackgroundId;
  gridMode: GridMode;
  showPageNumbers: boolean;
  showCaptions: boolean;
  compressionMode: CompressionMode;
  jpegQuality: number;
  maxDpi: DpiOption;
  title: string;
  author: string;
}

export interface ImageSizeEstimate {
  bytes: number;
  outputWidthPx: number;
  outputHeightPx: number;
  willReencode: boolean;
  willConvertFormat: boolean;
}

export interface ImagePlacement {
  imageId: string;
  queueIndex: number;
  filename: string;
  captionText: string;
  rotation: RotationAngle;
  originalWidthPx: number;
  originalHeightPx: number;
  effectiveWidthPx: number;
  effectiveHeightPx: number;
  cellRect: Rect;
  imageAreaRect: Rect;
  drawRect: Rect;
  clipRect: Rect;
  captionRect: Rect | null;
  scaleFactor: number;
  effectiveDpi: number;
  isClipped: boolean;
  outputWidthPx: number;
  outputHeightPx: number;
  estimatedImageBytes: number;
  willReencode: boolean;
  willConvertFormat: boolean;
}

export interface PlannedPage {
  pageNumber: number;
  pageWidthPt: number;
  pageHeightPt: number;
  isLandscape: boolean;
  marginPt: number;
  gridCols: number;
  gridRows: number;
  contentRect: Rect;
  footerRect: Rect | null;
  placements: ImagePlacement[];
}

export type LayoutWarningCode =
  | 'margin_clamped'
  | 'low_dpi'
  | 'clipped_image'
  | 'format_converted';

export interface LayoutWarning {
  code: LayoutWarningCode;
  count: number;
}

export interface PdfLayoutPlan {
  pages: PlannedPage[];
  totalImages: number;
  totalPages: number;
  marginPt: number;
  estimatedBytes: number;
  originalTotalBytes: number;
  estimatedSavingsBytes: number;
  estimatedSavingsRatio: number;
  warnings: LayoutWarning[];
}

export type ValidationIssueCode = 'margin_range' | 'quality_range' | 'invalid_dimensions';

export interface LayoutValidationIssue {
  code: ValidationIssueCode;
  field: string;
}

export function createDefaultConfig(): PdfLayoutConfig {
  return {
    pageSize: 'letter',
    orientation: 'auto',
    scaleMode: 'contain',
    marginPreset: 'standard',
    customMarginPt: 36,
    background: 'white',
    gridMode: 1,
    showPageNumbers: true,
    showCaptions: false,
    compressionMode: 'original',
    jpegQuality: 82,
    maxDpi: 150,
    title: '',
    author: '',
  };
}

export function roundPt(value: number): number {
  return Math.round(value * 100) / 100;
}

export function isSupportedImageMime(mimeType: string): mimeType is SupportedMimeType {
  return (SUPPORTED_MIME_TYPES as readonly string[]).includes(mimeType.toLowerCase());
}

export function inferMimeFromFilename(filename: string): string {
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  return '';
}

export function stripExtension(filename: string): string {
  const trimmed = filename.trim();
  if (!trimmed) return 'image';
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot <= 0) return trimmed;
  return trimmed.slice(0, lastDot);
}

export function sanitizeOutputBasename(rawTitle: string, fallback = 'combined-images'): string {
  const cleaned = sanitizeWinAnsi(rawTitle)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

const VIETNAMESE_CHAR_MAP: Record<string, string> = {
  đ: 'd',
  Đ: 'D',
  '–': '-',
  '—': '-',
  '‘': "'",
  '’': "'",
  '“': '"',
  '”': '"',
  '…': '...',
  '×': 'x',
  '·': '-',
  '•': '-',
  '\u00a0': ' ',
};

export function sanitizeWinAnsi(input: string): string {
  if (!input) return '';
  let out = input.replace(/[\r\n\t]+/g, ' ').normalize('NFD').replace(/\p{M}/gu, '');
  let result = '';
  for (const ch of out) {
    const mapped = VIETNAMESE_CHAR_MAP[ch];
    if (mapped !== undefined) {
      result += mapped;
      continue;
    }
    const code = ch.charCodeAt(0);
    if (code >= 0x20 && code <= 0x7e) {
      result += ch;
    } else if (code >= 0xa0 && code <= 0xff) {
      result += ch;
    }
  }
  return result.replace(/\s+/g, ' ').trim();
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function resolveMarginPt(config: PdfLayoutConfig): number {
  if (config.marginPreset === 'custom') {
    return roundPt(clampNumber(config.customMarginPt, MIN_CUSTOM_MARGIN_PT, MAX_CUSTOM_MARGIN_PT));
  }
  return MARGIN_PRESETS_PT[config.marginPreset];
}

export function effectiveDimensions(
  widthPx: number,
  heightPx: number,
  rotation: RotationAngle,
): { widthPx: number; heightPx: number } {
  const safeW = Math.max(1, Math.round(widthPx));
  const safeH = Math.max(1, Math.round(heightPx));
  if (rotation === 90 || rotation === 270) {
    return { widthPx: safeH, heightPx: safeW };
  }
  return { widthPx: safeW, heightPx: safeH };
}

export function rotateAngle(current: RotationAngle, delta: 90 | -90): RotationAngle {
  const next = (current + delta + 360) % 360;
  return (next === 90 || next === 180 || next === 270 ? next : 0) as RotationAngle;
}

export function reorderItems<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  if (moved !== undefined) {
    next.splice(toIndex, 0, moved);
  }
  return next;
}

export function reverseItems<T>(items: readonly T[]): T[] {
  return [...items].reverse();
}

export function sortItemsByFilename<T extends { filename: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) =>
    a.filename.localeCompare(b.filename, undefined, { numeric: true, sensitivity: 'base' }),
  );
}

export function duplicateItem<T extends { id: string; filename: string }>(
  items: readonly T[],
  index: number,
  newId: string,
): T[] {
  if (index < 0 || index >= items.length || items.length >= MAX_IMAGES) return [...items];
  const source = items[index];
  if (!source) return [...items];
  const copy: T = { ...source, id: newId };
  const next = [...items];
  next.splice(index + 1, 0, copy);
  return next;
}

export function removeItem<T>(items: readonly T[], index: number): T[] {
  if (index < 0 || index >= items.length) return [...items];
  return items.filter((_, i) => i !== index);
}

export function toPdfBottomY(topDownY: number, height: number, pageHeightPt: number): number {
  return roundPt(pageHeightPt - topDownY - height);
}

export function formatTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : `{${key}}`,
  );
}

export function validateConfig(config: PdfLayoutConfig): LayoutValidationIssue[] {
  const issues: LayoutValidationIssue[] = [];
  if (
    config.marginPreset === 'custom' &&
    (!Number.isFinite(config.customMarginPt) ||
      config.customMarginPt < MIN_CUSTOM_MARGIN_PT ||
      config.customMarginPt > MAX_CUSTOM_MARGIN_PT)
  ) {
    issues.push({ code: 'margin_range', field: 'customMarginPt' });
  }
  if (
    config.compressionMode === 'jpeg' &&
    (!Number.isFinite(config.jpegQuality) ||
      config.jpegQuality < MIN_JPEG_QUALITY ||
      config.jpegQuality > MAX_JPEG_QUALITY)
  ) {
    issues.push({ code: 'quality_range', field: 'jpegQuality' });
  }
  return issues;
}

export function computeGridShape(gridMode: GridMode, isLandscape: boolean): {
  cols: number;
  rows: number;
} {
  if (gridMode === 1) return { cols: 1, rows: 1 };
  if (gridMode === 2) return isLandscape ? { cols: 2, rows: 1 } : { cols: 1, rows: 2 };
  return { cols: 2, rows: 2 };
}

function resolvePageSizeForChunk(
  chunk: readonly ImageItemMeta[],
  config: PdfLayoutConfig,
  marginPt: number,
  captionH: number,
  footerH: number,
): { widthPt: number; heightPt: number; cols: number; rows: number } {
  const dims = chunk.map((img) => effectiveDimensions(img.widthPx, img.heightPx, img.rotation));
  const maxImgW = Math.max(...dims.map((d) => d.widthPx));
  const maxImgH = Math.max(...dims.map((d) => d.heightPx));
  const refIsLandscape = maxImgW > maxImgH;

  if (config.pageSize === 'fit') {
    const unitW = (maxImgW * 72) / config.maxDpi;
    const unitH = (maxImgH * 72) / config.maxDpi + captionH;
    let isLandscape = refIsLandscape;
    if (config.orientation === 'portrait') isLandscape = false;
    if (config.orientation === 'landscape') isLandscape = true;

    const { cols, rows } = computeGridShape(config.gridMode, isLandscape);
    let pageW = cols * unitW + (cols - 1) * GRID_GUTTER_PT + marginPt * 2;
    let pageH = rows * unitH + (rows - 1) * GRID_GUTTER_PT + marginPt * 2 + footerH;

    if (config.orientation === 'portrait' && pageW > pageH) {
      const swap = pageW;
      pageW = pageH;
      pageH = swap;
    } else if (config.orientation === 'landscape' && pageH > pageW) {
      const swap = pageW;
      pageW = pageH;
      pageH = swap;
    }

    return {
      widthPt: roundPt(Math.max(72, pageW)),
      heightPt: roundPt(Math.max(72, pageH)),
      cols,
      rows,
    };
  }

  const preset = PAGE_PRESETS[config.pageSize];
  const shortSide = Math.min(preset.widthPt, preset.heightPt);
  const longSide = Math.max(preset.widthPt, preset.heightPt);
  const isSquare = preset.widthPt === preset.heightPt;

  let widthPt = preset.widthPt;
  let heightPt = preset.heightPt;

  if (!isSquare) {
    if (config.orientation === 'portrait') {
      widthPt = shortSide;
      heightPt = longSide;
    } else if (config.orientation === 'landscape') {
      widthPt = longSide;
      heightPt = shortSide;
    } else {
      // Auto per page/image
      if (config.gridMode === 1) {
        widthPt = refIsLandscape ? longSide : shortSide;
        heightPt = refIsLandscape ? shortSide : longSide;
      } else {
        // Keep natural preset aspect unless images strongly favor landscape in 2-up
        const avgRatio =
          dims.reduce((sum, d) => sum + d.widthPx / d.heightPx, 0) / Math.max(1, dims.length);
        const autoLandscape = config.gridMode === 2 ? avgRatio < 0.85 : avgRatio > 1.15;
        widthPt = autoLandscape ? longSide : shortSide;
        heightPt = autoLandscape ? shortSide : longSide;
      }
    }
  }

  const { cols, rows } = computeGridShape(config.gridMode, widthPt >= heightPt);
  return {
    widthPt: roundPt(widthPt),
    heightPt: roundPt(heightPt),
    cols,
    rows,
  };
}

function computeDrawRect(
  area: Rect,
  effW: number,
  effH: number,
  scaleMode: ScaleModeId,
  pageSize: PageSizeId,
  targetDpi: DpiOption,
): { drawRect: Rect; isClipped: boolean; scaleFactor: number } {
  const safeAreaW = Math.max(1, area.w);
  const safeAreaH = Math.max(1, area.h);

  if (pageSize === 'fit' && scaleMode === 'original') {
    const scale = Math.min(safeAreaW / effW, safeAreaH / effH);
    const drawW = effW * scale;
    const drawH = effH * scale;
    return {
      drawRect: {
        x: roundPt(area.x + (safeAreaW - drawW) / 2),
        y: roundPt(area.y + (safeAreaH - drawH) / 2),
        w: roundPt(drawW),
        h: roundPt(drawH),
      },
      isClipped: false,
      scaleFactor: scale,
    };
  }

  if (scaleMode === 'contain') {
    const scale = Math.min(safeAreaW / effW, safeAreaH / effH);
    const drawW = effW * scale;
    const drawH = effH * scale;
    return {
      drawRect: {
        x: roundPt(area.x + (safeAreaW - drawW) / 2),
        y: roundPt(area.y + (safeAreaH - drawH) / 2),
        w: roundPt(drawW),
        h: roundPt(drawH),
      },
      isClipped: false,
      scaleFactor: scale,
    };
  }

  if (scaleMode === 'cover') {
    const scale = Math.max(safeAreaW / effW, safeAreaH / effH);
    const drawW = effW * scale;
    const drawH = effH * scale;
    const isClipped = drawW > safeAreaW + 0.5 || drawH > safeAreaH + 0.5;
    return {
      drawRect: {
        x: roundPt(area.x + (safeAreaW - drawW) / 2),
        y: roundPt(area.y + (safeAreaH - drawH) / 2),
        w: roundPt(drawW),
        h: roundPt(drawH),
      },
      isClipped,
      scaleFactor: scale,
    };
  }

  // Original DPI mode (72 pt per inch / targetDpi)
  const scale = 72 / targetDpi;
  const drawW = effW * scale;
  const drawH = effH * scale;
  const isClipped = drawW > safeAreaW + 0.5 || drawH > safeAreaH + 0.5;
  return {
    drawRect: {
      x: roundPt(area.x + (safeAreaW - drawW) / 2),
      y: roundPt(area.y + (safeAreaH - drawH) / 2),
      w: roundPt(drawW),
      h: roundPt(drawH),
    },
    isClipped,
    scaleFactor: scale,
  };
}

export function estimateImagePdfBytes(
  item: ImageItemMeta,
  config: PdfLayoutConfig,
  drawWidthPt: number,
  drawHeightPt: number,
): ImageSizeEstimate {
  const eff = effectiveDimensions(item.widthPx, item.heightPx, item.rotation);
  const mime = item.mimeType.toLowerCase();
  const isNativePdfMime = mime === 'image/jpeg' || mime === 'image/png';
  const needsRotationBake = item.rotation !== 0;

  if (config.compressionMode === 'original' && isNativePdfMime && !needsRotationBake) {
    return {
      bytes: Math.max(512, Math.round(item.sizeBytes)),
      outputWidthPx: eff.widthPx,
      outputHeightPx: eff.heightPx,
      willReencode: false,
      willConvertFormat: false,
    };
  }

  if (config.compressionMode === 'original') {
    // WebP/GIF must be rasterized to PNG for lossless embedding, or rotated PNG/JPEG re-encoded.
    const estimated =
      mime === 'image/jpeg'
        ? Math.max(2048, Math.round(item.sizeBytes * 1.05))
        : Math.max(2048, Math.round(item.sizeBytes * (isNativePdfMime ? 1.0 : 1.45)));
    return {
      bytes: estimated,
      outputWidthPx: eff.widthPx,
      outputHeightPx: eff.heightPx,
      willReencode: needsRotationBake || !isNativePdfMime,
      willConvertFormat: !isNativePdfMime,
    };
  }

  // JPEG recompression with optional downscale capped at config.maxDpi
  const targetMaxW = Math.max(1, Math.round((Math.max(1, drawWidthPt) / 72) * config.maxDpi));
  const targetMaxH = Math.max(1, Math.round((Math.max(1, drawHeightPt) / 72) * config.maxDpi));
  const downscale = Math.min(1, targetMaxW / eff.widthPx, targetMaxH / eff.heightPx);
  const outputWidthPx = Math.max(1, Math.round(eff.widthPx * downscale));
  const outputHeightPx = Math.max(1, Math.round(eff.heightPx * downscale));

  const quality = clampNumber(config.jpegQuality, MIN_JPEG_QUALITY, MAX_JPEG_QUALITY);
  const qNorm = (quality - MIN_JPEG_QUALITY) / (MAX_JPEG_QUALITY - MIN_JPEG_QUALITY);
  const bitsPerPixel = 0.28 + qNorm * 0.28 + qNorm * qNorm * 0.92;
  const rawEstimate = Math.round((outputWidthPx * outputHeightPx * bitsPerPixel) / 8);

  return {
    bytes: Math.max(2048, rawEstimate),
    outputWidthPx,
    outputHeightPx,
    willReencode: true,
    willConvertFormat: mime !== 'image/jpeg',
  };
}

export function computePdfLayout(
  images: readonly ImageItemMeta[],
  config: PdfLayoutConfig,
): PdfLayoutPlan {
  const requestedMargin = resolveMarginPt(config);
  const captionH = config.showCaptions ? CAPTION_HEIGHT_PT : 0;
  const footerH = config.showPageNumbers ? FOOTER_HEIGHT_PT : 0;
  const originalTotalBytes = images.reduce((sum, img) => sum + Math.max(0, Math.round(img.sizeBytes)), 0);

  if (images.length === 0) {
    return {
      pages: [],
      totalImages: 0,
      totalPages: 0,
      marginPt: requestedMargin,
      estimatedBytes: 0,
      originalTotalBytes: 0,
      estimatedSavingsBytes: 0,
      estimatedSavingsRatio: 0,
      warnings: [],
    };
  }

  const pages: PlannedPage[] = [];
  let clampedMarginCount = 0;
  let lowDpiCount = 0;
  let clippedCount = 0;
  let convertedCount = 0;
  let imageBytesTotal = 0;

  for (let offset = 0; offset < images.length; offset += config.gridMode) {
    const chunk = images.slice(offset, offset + config.gridMode);
    const { widthPt, heightPt, cols, rows } = resolvePageSizeForChunk(
      chunk,
      config,
      requestedMargin,
      captionH,
      footerH,
    );

    const maxSafeMargin = Math.max(
      0,
      Math.floor((Math.min(widthPt, heightPt - footerH) - GRID_GUTTER_PT - 24) / 2),
    );
    const marginPt = Math.min(requestedMargin, maxSafeMargin);
    if (marginPt < requestedMargin) clampedMarginCount += 1;

    const contentRect: Rect = {
      x: roundPt(marginPt),
      y: roundPt(marginPt),
      w: roundPt(Math.max(12, widthPt - marginPt * 2)),
      h: roundPt(Math.max(12, heightPt - marginPt * 2 - footerH)),
    };

    const footerRect: Rect | null = config.showPageNumbers
      ? {
          x: roundPt(marginPt),
          y: roundPt(heightPt - marginPt - footerH),
          w: contentRect.w,
          h: FOOTER_HEIGHT_PT,
        }
      : null;

    const cellW = (contentRect.w - (cols - 1) * GRID_GUTTER_PT) / cols;
    const cellH = (contentRect.h - (rows - 1) * GRID_GUTTER_PT) / rows;

    const placements: ImagePlacement[] = chunk.map((img, slotIdx) => {
      const col = slotIdx % cols;
      const row = Math.floor(slotIdx / cols);
      const cellRect: Rect = {
        x: roundPt(contentRect.x + col * (cellW + GRID_GUTTER_PT)),
        y: roundPt(contentRect.y + row * (cellH + GRID_GUTTER_PT)),
        w: roundPt(Math.max(10, cellW)),
        h: roundPt(Math.max(10, cellH)),
      };

      const imageAreaRect: Rect = {
        x: cellRect.x,
        y: cellRect.y,
        w: cellRect.w,
        h: roundPt(Math.max(10, cellRect.h - captionH)),
      };

      const captionRect: Rect | null = config.showCaptions
        ? {
            x: cellRect.x,
            y: roundPt(imageAreaRect.y + imageAreaRect.h),
            w: cellRect.w,
            h: CAPTION_HEIGHT_PT,
          }
        : null;

      const eff = effectiveDimensions(img.widthPx, img.heightPx, img.rotation);
      const { drawRect, isClipped, scaleFactor } = computeDrawRect(
        imageAreaRect,
        eff.widthPx,
        eff.heightPx,
        config.scaleMode,
        config.pageSize,
        config.maxDpi,
      );

      const est = estimateImagePdfBytes(img, config, drawRect.w, drawRect.h);
      imageBytesTotal += est.bytes;

      const effectiveDpi =
        drawRect.w > 0 ? Math.round((est.outputWidthPx * 72) / drawRect.w) : 0;

      if (effectiveDpi > 0 && effectiveDpi < 100) lowDpiCount += 1;
      if (isClipped) clippedCount += 1;
      if (est.willConvertFormat) convertedCount += 1;

      return {
        imageId: img.id,
        queueIndex: offset + slotIdx,
        filename: img.filename,
        captionText: stripExtension(img.filename),
        rotation: img.rotation,
        originalWidthPx: Math.max(1, Math.round(img.widthPx)),
        originalHeightPx: Math.max(1, Math.round(img.heightPx)),
        effectiveWidthPx: eff.widthPx,
        effectiveHeightPx: eff.heightPx,
        cellRect,
        imageAreaRect,
        drawRect,
        clipRect: imageAreaRect,
        captionRect,
        scaleFactor: Math.round(scaleFactor * 1000) / 1000,
        effectiveDpi,
        isClipped,
        outputWidthPx: est.outputWidthPx,
        outputHeightPx: est.outputHeightPx,
        estimatedImageBytes: est.bytes,
        willReencode: est.willReencode,
        willConvertFormat: est.willConvertFormat,
      };
    });

    pages.push({
      pageNumber: pages.length + 1,
      pageWidthPt: widthPt,
      pageHeightPt: heightPt,
      isLandscape: widthPt >= heightPt,
      marginPt,
      gridCols: cols,
      gridRows: rows,
      contentRect,
      footerRect,
      placements,
    });
  }

  const overhead =
    BASE_PDF_OVERHEAD_BYTES +
    pages.length * PAGE_PDF_OVERHEAD_BYTES +
    (config.showPageNumbers || config.showCaptions ? FONT_PDF_OVERHEAD_BYTES : 0);

  const estimatedBytes = imageBytesTotal + overhead;
  const estimatedSavingsBytes = Math.max(0, originalTotalBytes - estimatedBytes);
  const estimatedSavingsRatio =
    originalTotalBytes > 0 ? (originalTotalBytes - estimatedBytes) / originalTotalBytes : 0;

  const warnings: LayoutWarning[] = [];
  if (clampedMarginCount > 0) warnings.push({ code: 'margin_clamped', count: clampedMarginCount });
  if (lowDpiCount > 0) warnings.push({ code: 'low_dpi', count: lowDpiCount });
  if (clippedCount > 0) warnings.push({ code: 'clipped_image', count: clippedCount });
  if (convertedCount > 0) warnings.push({ code: 'format_converted', count: convertedCount });

  return {
    pages,
    totalImages: images.length,
    totalPages: pages.length,
    marginPt: requestedMargin,
    estimatedBytes,
    originalTotalBytes,
    estimatedSavingsBytes,
    estimatedSavingsRatio,
    warnings,
  };
}
