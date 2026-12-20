export type WatermarkMode = 'text' | 'image';

export type PlacementMode = 'diagonal' | 'center' | 'anchor' | 'tiled';

export type AnchorPosition = 'TL' | 'TC' | 'TR' | 'ML' | 'MC' | 'MR' | 'BL' | 'BC' | 'BR';

export type PageRangeMode = 'all' | 'odd' | 'even' | 'first' | 'skipFirst' | 'custom';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface PageDimensions {
  width: number;
  height: number;
}

export interface PlacementInstance {
  x: number;
  y: number;
  centerX: number;
  centerY: number;
  rotationDeg: number;
  row?: number;
  col?: number;
}

export interface WatermarkLayoutOptions {
  placement: PlacementMode;
  anchor: AnchorPosition;
  rotationDeg: number;
  marginPt: number;
  tileRows: number;
  tileCols: number;
  tileGapX: number;
  tileGapY: number;
}

export type PageRangeResult =
  | { ok: true; pages: number[] }
  | { ok: false; reason: 'empty' | 'syntax' | 'outOfRange' | 'reversed' };

export type HexColorResult =
  | { ok: true; hex: string; rgb: RgbColor }
  | { ok: false };

export type WatermarkTextValidation =
  | { ok: true; value: string }
  | { ok: false; reason: 'empty' | 'tooLong' };

export interface WatermarkPlanSummary {
  targetedPages: number;
  skippedPages: number;
  stampsPerPage: number;
  totalStamps: number;
}

export const ANCHOR_POSITIONS: readonly AnchorPosition[] = [
  'TL',
  'TC',
  'TR',
  'ML',
  'MC',
  'MR',
  'BL',
  'BC',
  'BR',
];

export const TEXT_PRESETS: readonly string[] = [
  'CONFIDENTIAL',
  'DRAFT',
  'SAMPLE',
  'DO NOT COPY',
  'Page {page} of {total}',
];

export const DEFAULT_PAGE_SIZE: PageDimensions = { width: 612, height: 792 };

export const MIN_FONT_SIZE: number = 8;
export const MAX_FONT_SIZE: number = 160;
export const MIN_OPACITY_PERCENT: number = 5;
export const MAX_OPACITY_PERCENT: number = 100;
export const MIN_ROTATION: number = -90;
export const MAX_ROTATION: number = 90;
export const MIN_DIAGONAL_ROTATION: number = -45;
export const MAX_DIAGONAL_ROTATION: number = 45;
export const MIN_MARGIN_PT: number = 0;
export const MAX_MARGIN_PT: number = 150;
export const MIN_TILE_COUNT: number = 1;
export const MAX_TILE_COUNT: number = 8;
export const MIN_TILE_GAP_PT: number = 0;
export const MAX_TILE_GAP_PT: number = 160;
export const MIN_IMAGE_SCALE_PERCENT: number = 5;
export const MAX_IMAGE_SCALE_PERCENT: number = 95;
export const MAX_WATERMARK_TEXT_LENGTH: number = 160;
export const LARGE_PDF_BYTES: number = 50 * 1024 * 1024;
export const MAX_LOGO_BYTES: number = 10 * 1024 * 1024;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Transliterates Unicode text to safe WinAnsi/ASCII characters so pdf-lib's
 * StandardFonts.Helvetica never throws on unsupported code points.
 */
export function sanitizeWinAnsi(text: string): string {
  return text
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/\u0111/g, 'd')
    .replace(/\u0110/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, '?');
}

/**
 * Expands dynamic `{page}` and `{total}` tokens for a 1-based page number.
 */
export function expandWatermarkTokens(
  template: string,
  pageNumber: number,
  totalPages: number,
): string {
  const safePage = Math.max(1, Math.floor(Number.isFinite(pageNumber) ? pageNumber : 1));
  const safeTotal = Math.max(1, Math.floor(Number.isFinite(totalPages) ? totalPages : 1));
  return template.replace(/\{page\}/g, String(safePage)).replace(/\{total\}/g, String(safeTotal));
}

export function validateWatermarkText(raw: string): WatermarkTextValidation {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, reason: 'empty' };
  }
  if (trimmed.length > MAX_WATERMARK_TEXT_LENGTH) {
    return { ok: false, reason: 'tooLong' };
  }
  return { ok: true, value: trimmed };
}

/**
 * Parses #RGB, RGB, #RRGGBB, or RRGGBB hex strings into normalized 0..1 RGB values
 * suitable for pdf-lib's rgb().
 */
export function parseHexColor(raw: string): HexColorResult {
  if (typeof raw !== 'string') return { ok: false };
  const cleaned = raw.trim().replace(/^#/, '');
  let fullHex = '';

  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    fullHex = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
  } else if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    fullHex = cleaned;
  } else {
    return { ok: false };
  }

  const rByte = parseInt(fullHex.slice(0, 2), 16);
  const gByte = parseInt(fullHex.slice(2, 4), 16);
  const bByte = parseInt(fullHex.slice(4, 6), 16);

  return {
    ok: true,
    hex: `#${fullHex.toLowerCase()}`,
    rgb: {
      r: Math.round((rByte / 255) * 10000) / 10000,
      g: Math.round((gByte / 255) * 10000) / 10000,
      b: Math.round((bByte / 255) * 10000) / 10000,
    },
  };
}

/**
 * Resolves targeted 1-based page numbers for all built-in range presets or a custom
 * expression such as "1-3, 5, 8-10".
 */
export function parsePageRange(
  mode: PageRangeMode,
  customExpr: string,
  totalPages: number,
): PageRangeResult {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    return { ok: false, reason: 'outOfRange' };
  }

  if (mode === 'all') {
    const pages: number[] = [];
    for (let i = 1; i <= totalPages; i += 1) pages.push(i);
    return { ok: true, pages };
  }

  if (mode === 'odd') {
    const pages: number[] = [];
    for (let i = 1; i <= totalPages; i += 2) pages.push(i);
    return { ok: true, pages };
  }

  if (mode === 'even') {
    const pages: number[] = [];
    for (let i = 2; i <= totalPages; i += 2) pages.push(i);
    return { ok: true, pages };
  }

  if (mode === 'first') {
    return { ok: true, pages: [1] };
  }

  if (mode === 'skipFirst') {
    const pages: number[] = [];
    for (let i = 2; i <= totalPages; i += 1) pages.push(i);
    return { ok: true, pages };
  }

  // Custom expression
  const trimmed = customExpr.trim();
  if (!trimmed) {
    return { ok: false, reason: 'empty' };
  }

  const tokens = trimmed.split(',');
  const selected: Set<number> = new Set();

  for (const rawToken of tokens) {
    const token = rawToken.trim();
    if (!token) {
      return { ok: false, reason: 'syntax' };
    }

    const singleMatch = /^(\d+)$/.exec(token);
    if (singleMatch) {
      const pageNum = parseInt(singleMatch[1], 10);
      if (pageNum < 1 || pageNum > totalPages) {
        return { ok: false, reason: 'outOfRange' };
      }
      selected.add(pageNum);
      continue;
    }

    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10);
      const end = parseInt(rangeMatch[2], 10);
      if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
        return { ok: false, reason: 'outOfRange' };
      }
      if (start > end) {
        return { ok: false, reason: 'reversed' };
      }
      for (let i = start; i <= end; i += 1) {
        selected.add(i);
      }
      continue;
    }

    return { ok: false, reason: 'syntax' };
  }

  const sorted = Array.from(selected).sort((a, b) => a - b);
  return { ok: true, pages: sorted };
}

/**
 * Deterministic width/height estimate for Helvetica/Helvetica-Bold text so SVG preview
 * and placement math stay aligned without requiring browser font measurement.
 */
export function estimateTextBox(
  text: string,
  fontSize: number,
  bold: boolean = false,
): { width: number; height: number } {
  const safeSize = Math.max(1, fontSize);
  const weightScale = bold ? 1.05 : 1.0;
  let units = 0;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === ' ') units += 0.28;
    else if ('ijlI|!.,:;'.includes(ch)) units += 0.27;
    else if ('ft()[]{}/\\-'.includes(ch)) units += 0.34;
    else if ('MW@#%&'.includes(ch)) units += 0.85;
    else if (ch >= 'A' && ch <= 'Z') units += 0.67;
    else if (ch >= '0' && ch <= '9') units += 0.56;
    else units += 0.52;
  }

  return {
    width: Math.round(units * safeSize * weightScale * 100) / 100,
    height: Math.round(safeSize * 0.72 * 100) / 100,
  };
}

/**
 * Computes the PDF bottom-left draw origin (x, y) required so that a rectangle of
 * size (boxWidth, boxHeight) rotated counter-clockwise by rotationDeg around (x, y)
 * ends up centered at (centerX, centerY).
 */
export function computeRotatedOrigin(
  centerX: number,
  centerY: number,
  boxWidth: number,
  boxHeight: number,
  rotationDeg: number,
): Point {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const halfW = boxWidth / 2;
  const halfH = boxHeight / 2;
  const dx = halfW * cos - halfH * sin;
  const dy = halfW * sin + halfH * cos;

  return {
    x: Math.round((centerX - dx) * 1000) / 1000,
    y: Math.round((centerY - dy) * 1000) / 1000,
  };
}

/**
 * Computes the center point (PDF coordinates, origin bottom-left) for a 9-point
 * corner/edge anchor accounting for the rotated bounding box and page margin.
 */
export function computeAnchorCenter(
  anchor: AnchorPosition,
  page: PageDimensions,
  boxWidth: number,
  boxHeight: number,
  marginPt: number,
  rotationDeg: number = 0,
): Point {
  const safeMargin = clamp(marginPt, MIN_MARGIN_PT, MAX_MARGIN_PT);
  const rad = (Math.abs(rotationDeg) * Math.PI) / 180;
  const effW = boxWidth * Math.abs(Math.cos(rad)) + boxHeight * Math.abs(Math.sin(rad));
  const effH = boxWidth * Math.abs(Math.sin(rad)) + boxHeight * Math.abs(Math.cos(rad));

  const halfPageW = page.width / 2;
  const halfPageH = page.height / 2;

  const colChar = anchor[1];
  const rowChar = anchor[0];

  let centerX = halfPageW;
  if (colChar === 'L') {
    centerX = Math.min(halfPageW, safeMargin + effW / 2);
  } else if (colChar === 'R') {
    centerX = Math.max(halfPageW, page.width - safeMargin - effW / 2);
  }

  let centerY = halfPageH;
  if (rowChar === 'T') {
    centerY = Math.max(halfPageH, page.height - safeMargin - effH / 2);
  } else if (rowChar === 'B') {
    centerY = Math.min(halfPageH, safeMargin + effH / 2);
  }

  return {
    x: Math.round(centerX * 1000) / 1000,
    y: Math.round(centerY * 1000) / 1000,
  };
}

/**
 * Computes evenly spaced grid cell centers across a PDF page (ordered top row to
 * bottom row, left column to right column) respecting margins and horizontal/vertical gaps.
 */
export function computeTiledCenters(
  page: PageDimensions,
  rows: number,
  cols: number,
  marginPt: number,
  gapX: number,
  gapY: number,
): { centerX: number; centerY: number; row: number; col: number }[] {
  const safeRows = Math.round(clamp(rows, MIN_TILE_COUNT, MAX_TILE_COUNT));
  const safeCols = Math.round(clamp(cols, MIN_TILE_COUNT, MAX_TILE_COUNT));
  const safeMargin = clamp(marginPt, MIN_MARGIN_PT, MAX_MARGIN_PT);
  const safeGapX = clamp(gapX, MIN_TILE_GAP_PT, MAX_TILE_GAP_PT);
  const safeGapY = clamp(gapY, MIN_TILE_GAP_PT, MAX_TILE_GAP_PT);

  const usableW = Math.max(1, page.width - safeMargin * 2 - safeGapX * (safeCols - 1));
  const usableH = Math.max(1, page.height - safeMargin * 2 - safeGapY * (safeRows - 1));
  const cellW = usableW / safeCols;
  const cellH = usableH / safeRows;

  const centers: { centerX: number; centerY: number; row: number; col: number }[] = [];

  for (let row = 0; row < safeRows; row += 1) {
    const centerY = page.height - safeMargin - row * (cellH + safeGapY) - cellH / 2;
    for (let col = 0; col < safeCols; col += 1) {
      const centerX = safeMargin + col * (cellW + safeGapX) + cellW / 2;
      centers.push({
        centerX: Math.round(centerX * 1000) / 1000,
        centerY: Math.round(centerY * 1000) / 1000,
        row,
        col,
      });
    }
  }

  return centers;
}

/**
 * Generates exact PDF placement instances (draw origin + center + rotation) for the
 * selected placement mode.
 */
export function computeWatermarkPlacements(
  page: PageDimensions,
  boxWidth: number,
  boxHeight: number,
  options: WatermarkLayoutOptions,
): PlacementInstance[] {
  const safeRotation =
    options.placement === 'diagonal'
      ? clamp(options.rotationDeg, MIN_DIAGONAL_ROTATION, MAX_DIAGONAL_ROTATION)
      : options.placement === 'center'
        ? clamp(options.rotationDeg, MIN_ROTATION, MAX_ROTATION)
        : clamp(options.rotationDeg, MIN_ROTATION, MAX_ROTATION);

  if (options.placement === 'center' || options.placement === 'diagonal') {
    const cx = page.width / 2;
    const cy = page.height / 2;
    const origin = computeRotatedOrigin(cx, cy, boxWidth, boxHeight, safeRotation);
    return [
      {
        x: origin.x,
        y: origin.y,
        centerX: cx,
        centerY: cy,
        rotationDeg: safeRotation,
      },
    ];
  }

  if (options.placement === 'anchor') {
    const center = computeAnchorCenter(
      options.anchor,
      page,
      boxWidth,
      boxHeight,
      options.marginPt,
      safeRotation,
    );
    const origin = computeRotatedOrigin(center.x, center.y, boxWidth, boxHeight, safeRotation);
    return [
      {
        x: origin.x,
        y: origin.y,
        centerX: center.x,
        centerY: center.y,
        rotationDeg: safeRotation,
      },
    ];
  }

  // Tiled repeat grid
  const centers = computeTiledCenters(
    page,
    options.tileRows,
    options.tileCols,
    options.marginPt,
    options.tileGapX,
    options.tileGapY,
  );
  return centers.map((cell) => {
    const origin = computeRotatedOrigin(
      cell.centerX,
      cell.centerY,
      boxWidth,
      boxHeight,
      safeRotation,
    );
    return {
      x: origin.x,
      y: origin.y,
      centerX: cell.centerX,
      centerY: cell.centerY,
      rotationDeg: safeRotation,
      row: cell.row,
      col: cell.col,
    };
  });
}

/**
 * Scales an image proportionally to a percentage of page width while preventing height
 * overflow beyond 95% of page height.
 */
export function computeImageDrawSize(
  naturalWidth: number,
  naturalHeight: number,
  page: PageDimensions,
  scalePercent: number,
): { width: number; height: number } {
  if (naturalWidth <= 0 || naturalHeight <= 0 || page.width <= 0 || page.height <= 0) {
    return { width: 0, height: 0 };
  }

  const ratio = clamp(scalePercent, MIN_IMAGE_SCALE_PERCENT, MAX_IMAGE_SCALE_PERCENT) / 100;
  let width = page.width * ratio;
  let height = width * (naturalHeight / naturalWidth);

  const maxHeight = page.height * (MAX_IMAGE_SCALE_PERCENT / 100);
  if (height > maxHeight) {
    height = maxHeight;
    width = height * (naturalWidth / naturalHeight);
  }

  return {
    width: Math.round(width * 100) / 100,
    height: Math.round(height * 100) / 100,
  };
}

/**
 * Detects PNG or JPEG format purely from binary magic bytes.
 */
export function detectImageFormat(bytes: Uint8Array): 'png' | 'jpeg' | null {
  if (bytes.byteLength >= 8) {
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    ) {
      return 'png';
    }
  }
  if (bytes.byteLength >= 3) {
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return 'jpeg';
    }
  }
  return null;
}

export function sanitizeBaseFilename(filename: string): string {
  const leaf = filename.split(/[\\/]/).pop() ?? '';
  const withoutExt = leaf.replace(/\.pdf$/i, '').trim();
  const cleaned = withoutExt
    .replace(/[^\p{L}\p{N}._-]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^[._-]+|[._-]+$/g, '');
  return cleaned || 'document';
}

export function sanitizeOutputFilename(filename: string): string {
  const base = sanitizeBaseFilename(filename);
  return `${base}-watermarked.pdf`;
}

export function isLargePdfFile(sizeBytes: number): boolean {
  return sizeBytes > LARGE_PDF_BYTES;
}

export function summarizeWatermarkPlan(
  totalPages: number,
  targetPages: readonly number[],
  placement: PlacementMode,
  tileRows: number,
  tileCols: number,
): WatermarkPlanSummary {
  const safeTotal = Math.max(0, Math.floor(totalPages));
  const targetedPages = targetPages.length;
  const skippedPages = Math.max(0, safeTotal - targetedPages);
  const stampsPerPage =
    placement === 'tiled'
      ? Math.round(clamp(tileRows, MIN_TILE_COUNT, MAX_TILE_COUNT)) *
        Math.round(clamp(tileCols, MIN_TILE_COUNT, MAX_TILE_COUNT))
      : 1;

  return {
    targetedPages,
    skippedPages,
    stampsPerPage,
    totalStamps: targetedPages * stampsPerPage,
  };
}
