export const LARGE_PDF_BYTES = 50 * 1024 * 1024;

export const MIN_START_NUMBER = 1;
export const MAX_START_NUMBER = 99999;
export const MIN_FONT_SIZE = 6;
export const MAX_FONT_SIZE = 72;
export const MIN_MARGIN = 4;
export const MAX_MARGIN = 200;
export const MAX_ROMAN = 3999;

export const POSITION_PRESETS = [
  'top-left',
  'top-center',
  'top-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
] as const;

export type PageNumberPosition = (typeof POSITION_PRESETS)[number];

export const FORMAT_PRESETS = [
  'plain',
  'page-n',
  'n-of-total',
  'page-n-of-total',
  'roman-lower',
  'roman-upper',
] as const;

export type PageNumberFormat = (typeof FORMAT_PRESETS)[number];

export interface PageNumberOptions {
  position: PageNumberPosition;
  format: PageNumberFormat;
  startNumber: number;
  skipFirstPage: boolean;
  fromPage: number;
  toPage: number;
  marginPx: number;
  fontSize: number;
  colorHex: string;
}

export const DEFAULT_OPTIONS: PageNumberOptions = {
  position: 'bottom-center',
  format: 'page-n-of-total',
  startNumber: 1,
  skipFirstPage: false,
  fromPage: 1,
  toPage: 1,
  marginPx: 24,
  fontSize: 10,
  colorHex: '#334155',
};

export interface PageSize {
  width: number;
  height: number;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface LabelCoordinates {
  x: number;
  y: number;
  textWidth: number;
}

export type LayoutErrorCode =
  | 'invalidPageCount'
  | 'invalidPosition'
  | 'invalidFormat'
  | 'invalidStartNumber'
  | 'invalidFontSize'
  | 'invalidMargin'
  | 'invalidColor'
  | 'invalidRange'
  | 'noPagesSelected';

export interface LayoutError {
  code: LayoutErrorCode;
  min?: number;
  max?: number;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: LayoutError };

export interface PageNumberPlacement {
  pageNumber: number;
  pageIndex: number;
  displayNumber: number;
  totalDisplayNumber: number;
  label: string;
  x: number;
  y: number;
  textWidth: number;
  fontSize: number;
  colorHex: string;
  position: PageNumberPosition;
  marginPx: number;
}

export interface PageNumberPlan {
  options: PageNumberOptions;
  totalPages: number;
  numberedCount: number;
  skippedCount: number;
  totalDisplayNumber: number;
  firstLabel: string;
  lastLabel: string;
  placements: PageNumberPlacement[];
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const ROMAN_PAIRS: ReadonlyArray<readonly [number, string]> = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

/**
 * Helvetica character width ratios (relative to font size) for deterministic
 * layout calculation without importing pdf-lib in pure logic or tests.
 */
const HELVETICA_WIDTH_RATIOS: Readonly<Record<string, number>> = {
  ' ': 0.278,
  '/': 0.278,
  '-': 0.333,
  '.': 0.278,
  '0': 0.556,
  '1': 0.556,
  '2': 0.556,
  '3': 0.556,
  '4': 0.556,
  '5': 0.556,
  '6': 0.556,
  '7': 0.556,
  '8': 0.556,
  '9': 0.556,
  I: 0.278,
  V: 0.667,
  X: 0.667,
  L: 0.556,
  C: 0.722,
  D: 0.722,
  M: 0.833,
  P: 0.667,
  a: 0.556,
  e: 0.556,
  f: 0.278,
  g: 0.556,
  i: 0.222,
  l: 0.222,
  m: 0.833,
  o: 0.556,
  v: 0.5,
  x: 0.5,
  c: 0.5,
  d: 0.556,
};

export function isLargePdfFile(sizeBytes: number): boolean {
  return Number.isFinite(sizeBytes) && sizeBytes > LARGE_PDF_BYTES;
}

export function isValidPosition(value: string): value is PageNumberPosition {
  return (POSITION_PRESETS as readonly string[]).includes(value);
}

export function isValidFormat(value: string): value is PageNumberFormat {
  return (FORMAT_PRESETS as readonly string[]).includes(value);
}

/**
 * Safely converts an integer in the range 1..3999 to uppercase Roman numerals.
 * Returns an empty string for out-of-range or non-integer values.
 */
export function toRoman(value: number): string {
  if (!Number.isInteger(value) || value < 1 || value > MAX_ROMAN) {
    return '';
  }

  let remaining = value;
  let output = '';

  for (const [amount, numeral] of ROMAN_PAIRS) {
    while (remaining >= amount) {
      output += numeral;
      remaining -= amount;
    }
  }

  return output;
}

/**
 * Formats a single page number label using the chosen preset.
 * Roman numeral formats safely fall back to decimal digits above 3999.
 */
export function formatPageLabel(
  displayNumber: number,
  totalDisplayNumber: number,
  format: PageNumberFormat,
): string {
  switch (format) {
    case 'plain':
      return String(displayNumber);
    case 'page-n':
      return `Page ${displayNumber}`;
    case 'n-of-total':
      return `${displayNumber} / ${totalDisplayNumber}`;
    case 'page-n-of-total':
      return `Page ${displayNumber} of ${totalDisplayNumber}`;
    case 'roman-lower': {
      const roman = toRoman(displayNumber);
      return roman ? roman.toLowerCase() : String(displayNumber);
    }
    case 'roman-upper': {
      const roman = toRoman(displayNumber);
      return roman || String(displayNumber);
    }
  }
}

/**
 * Estimates rendered text width in PDF points for Helvetica at the given font size.
 */
export function estimateTextWidth(text: string, fontSize: number): number {
  if (!text || !Number.isFinite(fontSize) || fontSize <= 0) {
    return 0;
  }

  let totalRatio = 0;
  for (const char of text) {
    totalRatio += HELVETICA_WIDTH_RATIOS[char] ?? 0.556;
  }

  return totalRatio * fontSize;
}

/**
 * Computes PDF (x, y) draw coordinates where origin (0, 0) is bottom-left.
 * Pass `textWidth` when measured by pdf-lib for exact glyph placement.
 */
export function computeLabelCoordinates(params: {
  pageWidth: number;
  pageHeight: number;
  position: PageNumberPosition;
  marginPx: number;
  fontSize: number;
  text: string;
  textWidth?: number;
}): LabelCoordinates {
  const { pageWidth, pageHeight, position, marginPx, fontSize, text } = params;
  const textWidth =
    params.textWidth !== undefined && Number.isFinite(params.textWidth)
      ? params.textWidth
      : estimateTextWidth(text, fontSize);

  let x: number;
  if (position.endsWith('-left')) {
    x = marginPx;
  } else if (position.endsWith('-right')) {
    x = pageWidth - marginPx - textWidth;
  } else {
    x = (pageWidth - textWidth) / 2;
  }

  const y = position.startsWith('top-')
    ? pageHeight - marginPx - fontSize
    : marginPx;

  return { x, y, textWidth };
}

/**
 * Parses a strict #rrggbb hex color string into normalized 0..1 RGB channels.
 */
export function parseHexColor(colorHex: string): RgbColor | null {
  const trimmed = colorHex.trim();
  if (!HEX_COLOR_RE.test(trimmed)) {
    return null;
  }

  const r = Number.parseInt(trimmed.slice(1, 3), 16) / 255;
  const g = Number.parseInt(trimmed.slice(3, 5), 16) / 255;
  const b = Number.parseInt(trimmed.slice(5, 7), 16) / 255;

  return { r, g, b };
}

/**
 * Builds an output filename by appending `-numbered` before the `.pdf` extension.
 */
export function buildNumberedPdfFilename(filename: string): string {
  const trimmed = filename.trim();
  if (!trimmed) {
    return 'document-numbered.pdf';
  }

  const leaf = trimmed.split(/[/\\]/).pop() ?? trimmed;
  if (!leaf) {
    return 'document-numbered.pdf';
  }

  const pdfExtIndex = leaf.toLowerCase().lastIndexOf('.pdf');
  const baseName =
    pdfExtIndex > 0 ? leaf.slice(0, pdfExtIndex) : leaf.replace(/\.pdf$/i, '');

  const safeBase = baseName.trim() || 'document';
  if (safeBase.toLowerCase().endsWith('-numbered')) {
    return `${safeBase}.pdf`;
  }
  return `${safeBase}-numbered.pdf`;
}

/**
 * Validates numbering options against the document's total page count.
 */
export function validateNumberingOptions(
  input: Partial<PageNumberOptions>,
  totalPages: number,
): ValidationResult<PageNumberOptions> {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    return {
      ok: false,
      error: { code: 'invalidPageCount', min: 1 },
    };
  }

  const position = input.position ?? DEFAULT_OPTIONS.position;
  if (!isValidPosition(position)) {
    return {
      ok: false,
      error: { code: 'invalidPosition' },
    };
  }

  const format = input.format ?? DEFAULT_OPTIONS.format;
  if (!isValidFormat(format)) {
    return {
      ok: false,
      error: { code: 'invalidFormat' },
    };
  }

  const startNumber = input.startNumber ?? DEFAULT_OPTIONS.startNumber;
  if (
    !Number.isInteger(startNumber) ||
    startNumber < MIN_START_NUMBER ||
    startNumber > MAX_START_NUMBER
  ) {
    return {
      ok: false,
      error: {
        code: 'invalidStartNumber',
        min: MIN_START_NUMBER,
        max: MAX_START_NUMBER,
      },
    };
  }

  const fontSize = input.fontSize ?? DEFAULT_OPTIONS.fontSize;
  if (
    !Number.isFinite(fontSize) ||
    fontSize < MIN_FONT_SIZE ||
    fontSize > MAX_FONT_SIZE
  ) {
    return {
      ok: false,
      error: {
        code: 'invalidFontSize',
        min: MIN_FONT_SIZE,
        max: MAX_FONT_SIZE,
      },
    };
  }

  const marginPx = input.marginPx ?? DEFAULT_OPTIONS.marginPx;
  if (
    !Number.isFinite(marginPx) ||
    marginPx < MIN_MARGIN ||
    marginPx > MAX_MARGIN
  ) {
    return {
      ok: false,
      error: {
        code: 'invalidMargin',
        min: MIN_MARGIN,
        max: MAX_MARGIN,
      },
    };
  }

  const colorHex = (input.colorHex ?? DEFAULT_OPTIONS.colorHex).trim().toLowerCase();
  if (!parseHexColor(colorHex)) {
    return {
      ok: false,
      error: { code: 'invalidColor' },
    };
  }

  const skipFirstPage = Boolean(input.skipFirstPage);
  const fromPage = input.fromPage ?? 1;
  const toPage = input.toPage ?? totalPages;

  if (
    !Number.isInteger(fromPage) ||
    !Number.isInteger(toPage) ||
    fromPage < 1 ||
    toPage < fromPage ||
    toPage > totalPages
  ) {
    return {
      ok: false,
      error: {
        code: 'invalidRange',
        min: 1,
        max: totalPages,
      },
    };
  }

  let selectedCount = 0;
  for (let pageNumber = fromPage; pageNumber <= toPage; pageNumber++) {
    if (skipFirstPage && pageNumber === 1) continue;
    selectedCount++;
  }

  if (selectedCount === 0) {
    return {
      ok: false,
      error: { code: 'noPagesSelected' },
    };
  }

  return {
    ok: true,
    value: {
      position,
      format,
      startNumber,
      skipFirstPage,
      fromPage,
      toPage,
      marginPx,
      fontSize,
      colorHex,
    },
  };
}

/**
 * Generates the complete page numbering plan with formatted labels and coordinates
 * for every page that should be stamped.
 */
export function planPageNumbers(
  pages: readonly PageSize[],
  input: Partial<PageNumberOptions>,
): ValidationResult<PageNumberPlan> {
  const validated = validateNumberingOptions(input, pages.length);
  if (!validated.ok) {
    return validated;
  }

  const options = validated.value;
  const targetPageIndices: number[] = [];

  for (let i = 0; i < pages.length; i++) {
    const pageNumber = i + 1;
    if (pageNumber < options.fromPage || pageNumber > options.toPage) continue;
    if (options.skipFirstPage && pageNumber === 1) continue;
    targetPageIndices.push(i);
  }

  const numberedCount = targetPageIndices.length;
  const totalDisplayNumber = options.startNumber + numberedCount - 1;
  const placements: PageNumberPlacement[] = [];

  for (let idx = 0; idx < targetPageIndices.length; idx++) {
    const pageIndex = targetPageIndices[idx];
    const pageNumber = pageIndex + 1;
    const size = pages[pageIndex];
    const displayNumber = options.startNumber + idx;
    const label = formatPageLabel(displayNumber, totalDisplayNumber, options.format);
    const coords = computeLabelCoordinates({
      pageWidth: size.width,
      pageHeight: size.height,
      position: options.position,
      marginPx: options.marginPx,
      fontSize: options.fontSize,
      text: label,
    });

    placements.push({
      pageNumber,
      pageIndex,
      displayNumber,
      totalDisplayNumber,
      label,
      x: coords.x,
      y: coords.y,
      textWidth: coords.textWidth,
      fontSize: options.fontSize,
      colorHex: options.colorHex,
      position: options.position,
      marginPx: options.marginPx,
    });
  }

  return {
    ok: true,
    value: {
      options,
      totalPages: pages.length,
      numberedCount,
      skippedCount: pages.length - numberedCount,
      totalDisplayNumber,
      firstLabel: placements[0]?.label ?? '',
      lastLabel: placements[placements.length - 1]?.label ?? '',
      placements,
    },
  };
}
