export const PT_PER_IN = 72;
export const MM_PER_IN = 25.4;
export const PT_PER_MM = PT_PER_IN / MM_PER_IN;

/** Minimum retained width/height in points (0.25 in) to guarantee valid non-empty boxes. */
export const MIN_CROP_SIZE_PT = 18;

/** Warning threshold for large PDF files processed in browser memory. */
export const LARGE_FILE_BYTES = 50 * 1024 * 1024;

/** Safety cap on parsed page range outputs. */
export const MAX_SCOPED_PAGES = 10_000;

export const A4_WIDTH_PT = 595.28;
export const A4_HEIGHT_PT = 841.89;
export const LETTER_WIDTH_PT = 612;
export const LETTER_HEIGHT_PT = 792;

export type CropUnit = 'pt' | 'mm' | 'in' | 'pct';
export type DisplayUnit = 'pt' | 'mm' | 'in';
export type BoxMode = 'cropOnly' | 'cropAndMedia';
export type PageScope = 'all' | 'odd' | 'even' | 'single' | 'custom';
export type CropPresetId = 'academic' | 'uniformHalfIn' | 'bookGutter' | 'reset';

export type Margins = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export type PageBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CropRangeErrorCode = 'emptyRange' | 'invalidSyntax' | 'outOfRange';

export type CropRangeError = {
  code: CropRangeErrorCode;
  token?: string;
  page?: number;
  totalPages?: number;
};

export type CropRangeResult =
  | { ok: true; pages: number[] }
  | { ok: false; error: CropRangeError };

export type CropComputation = {
  original: PageBox;
  cropped: PageBox;
  trimPt: Margins;
  clamped: boolean;
  originalAreaPt2: number;
  croppedAreaPt2: number;
  areaSavedFraction: number;
  widthDeltaPt: number;
  heightDeltaPt: number;
  isEffective: boolean;
  mirrored: boolean;
};

export type PageCropSummary = {
  pageNumber: number;
  inScope: boolean;
  mirrored: boolean;
  original: PageBox;
  cropped: PageBox;
  trimPt: Margins;
  clamped: boolean;
  areaSavedFraction: number;
  isEffective: boolean;
};

export type DocumentCropStats = {
  affectedCount: number;
  totalPages: number;
  clampedCount: number;
  averageAreaSavedFraction: number;
  totalAreaSavedFraction: number;
};

function sanitizeNonNegative(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return value;
}

export function roundForUnit(value: number, unit: CropUnit): number {
  if (!Number.isFinite(value)) return 0;
  const factor = unit === 'in' ? 1000 : 10;
  return Math.round(value * factor) / factor;
}

export function toPoints(value: number, unit: CropUnit, axisSizePt: number): number {
  const safeValue = sanitizeNonNegative(value);
  const safeAxis = Math.max(0, Number.isFinite(axisSizePt) ? axisSizePt : 0);
  switch (unit) {
    case 'pt':
      return safeValue;
    case 'mm':
      return safeValue * PT_PER_MM;
    case 'in':
      return safeValue * PT_PER_IN;
    case 'pct':
      return (safeValue / 100) * safeAxis;
  }
}

export function fromPoints(pt: number, unit: CropUnit, axisSizePt: number): number {
  const safePt = sanitizeNonNegative(pt);
  const safeAxis = Number.isFinite(axisSizePt) && axisSizePt > 0 ? axisSizePt : 0;
  switch (unit) {
    case 'pt':
      return safePt;
    case 'mm':
      return safePt / PT_PER_MM;
    case 'in':
      return safePt / PT_PER_IN;
    case 'pct':
      return safeAxis > 0 ? (safePt / safeAxis) * 100 : 0;
  }
}

export function convertMargins(
  margins: Margins,
  fromUnit: CropUnit,
  toUnit: CropUnit,
  pageWidthPt: number,
  pageHeightPt: number,
): Margins {
  if (fromUnit === toUnit) {
    return {
      top: roundForUnit(sanitizeNonNegative(margins.top), toUnit),
      right: roundForUnit(sanitizeNonNegative(margins.right), toUnit),
      bottom: roundForUnit(sanitizeNonNegative(margins.bottom), toUnit),
      left: roundForUnit(sanitizeNonNegative(margins.left), toUnit),
    };
  }

  const topPt = toPoints(margins.top, fromUnit, pageHeightPt);
  const bottomPt = toPoints(margins.bottom, fromUnit, pageHeightPt);
  const leftPt = toPoints(margins.left, fromUnit, pageWidthPt);
  const rightPt = toPoints(margins.right, fromUnit, pageWidthPt);

  return {
    top: roundForUnit(fromPoints(topPt, toUnit, pageHeightPt), toUnit),
    right: roundForUnit(fromPoints(rightPt, toUnit, pageWidthPt), toUnit),
    bottom: roundForUnit(fromPoints(bottomPt, toUnit, pageHeightPt), toUnit),
    left: roundForUnit(fromPoints(leftPt, toUnit, pageWidthPt), toUnit),
  };
}

export function getDisplayUnit(unit: CropUnit): DisplayUnit {
  return unit === 'pct' ? 'pt' : unit;
}

export function getStepForUnit(unit: CropUnit): number {
  switch (unit) {
    case 'in':
      return 0.05;
    case 'mm':
      return 1;
    case 'pct':
      return 0.5;
    case 'pt':
    default:
      return 1;
  }
}

export function getPresetMargins(
  presetId: CropPresetId,
  unit: CropUnit,
  pageWidthPt: number,
  pageHeightPt: number,
): { margins: Margins; mirrorOddEven: boolean } {
  let ptMargins: Margins;
  let mirrorOddEven = false;

  switch (presetId) {
    case 'academic':
      // Trim 0.75 in running header/footer, 0.5 in outer sides
      ptMargins = { top: 54, right: 36, bottom: 54, left: 36 };
      break;
    case 'uniformHalfIn':
      // Uniform 0.5 in (36 pt / 12.7 mm) trim on all four sides
      ptMargins = { top: 36, right: 36, bottom: 36, left: 36 };
      break;
    case 'bookGutter':
      // Deeper inner binding gutter (left on odd pages, mirrored to right on even pages)
      ptMargins = { top: 36, right: 28, bottom: 40, left: 64 };
      mirrorOddEven = true;
      break;
    case 'reset':
    default:
      ptMargins = { top: 0, right: 0, bottom: 0, left: 0 };
      break;
  }

  return {
    margins: convertMargins(ptMargins, 'pt', unit, pageWidthPt, pageHeightPt),
    mirrorOddEven,
  };
}

export function resolveMarginsForPage(
  marginsPt: Margins,
  pageNumber: number,
  mirrorOddEven: boolean,
): { trimPt: Margins; mirrored: boolean } {
  const isEven = pageNumber % 2 === 0;
  if (mirrorOddEven && isEven) {
    return {
      trimPt: {
        top: marginsPt.top,
        right: marginsPt.left,
        bottom: marginsPt.bottom,
        left: marginsPt.right,
      },
      mirrored: true,
    };
  }

  return {
    trimPt: { ...marginsPt },
    mirrored: false,
  };
}

function clampAxisPair(
  start: number,
  end: number,
  axisSize: number,
  minSize: number,
): { start: number; end: number; clamped: boolean } {
  const safeStart = sanitizeNonNegative(start);
  const safeEnd = sanitizeNonNegative(end);
  const maxTotal = Math.max(0, axisSize - minSize);
  const total = safeStart + safeEnd;

  if (total <= maxTotal + 1e-6) {
    return { start: safeStart, end: safeEnd, clamped: false };
  }

  if (maxTotal <= 0 || total <= 0) {
    return { start: 0, end: 0, clamped: true };
  }

  const scale = maxTotal / total;
  return {
    start: safeStart * scale,
    end: safeEnd * scale,
    clamped: true,
  };
}

/**
 * Computes exact resulting PDF CropBox coordinates (origin at bottom-left)
 * with proportional clamping to guarantee positive retained width & height.
 */
export function computePageCrop(
  box: PageBox,
  rawMargins: Margins,
  unit: CropUnit,
  pageNumber: number,
  mirrorOddEven: boolean,
  minSizePt: number = MIN_CROP_SIZE_PT,
): CropComputation {
  const origWidth = Math.max(1, Number.isFinite(box.width) ? box.width : A4_WIDTH_PT);
  const origHeight = Math.max(1, Number.isFinite(box.height) ? box.height : A4_HEIGHT_PT);
  const origX = Number.isFinite(box.x) ? box.x : 0;
  const origY = Number.isFinite(box.y) ? box.y : 0;

  const basePt: Margins = {
    top: toPoints(rawMargins.top, unit, origHeight),
    right: toPoints(rawMargins.right, unit, origWidth),
    bottom: toPoints(rawMargins.bottom, unit, origHeight),
    left: toPoints(rawMargins.left, unit, origWidth),
  };

  const { trimPt: orientedPt, mirrored } = resolveMarginsForPage(
    basePt,
    pageNumber,
    mirrorOddEven,
  );

  const effectiveMinW = Math.min(Math.max(1, minSizePt), origWidth);
  const effectiveMinH = Math.min(Math.max(1, minSizePt), origHeight);

  const horiz = clampAxisPair(orientedPt.left, orientedPt.right, origWidth, effectiveMinW);
  const vert = clampAxisPair(orientedPt.bottom, orientedPt.top, origHeight, effectiveMinH);

  const clamped = horiz.clamped || vert.clamped;
  const trimPt: Margins = {
    top: vert.end,
    right: horiz.end,
    bottom: vert.start,
    left: horiz.start,
  };

  const cropped: PageBox = {
    x: origX + trimPt.left,
    y: origY + trimPt.bottom,
    width: Math.max(effectiveMinW, origWidth - trimPt.left - trimPt.right),
    height: Math.max(effectiveMinH, origHeight - trimPt.top - trimPt.bottom),
  };

  const originalAreaPt2 = origWidth * origHeight;
  const croppedAreaPt2 = cropped.width * cropped.height;
  const areaSavedFraction =
    originalAreaPt2 > 0
      ? Math.max(0, Math.min(1, (originalAreaPt2 - croppedAreaPt2) / originalAreaPt2))
      : 0;

  const isEffective =
    trimPt.top > 0.01 || trimPt.right > 0.01 || trimPt.bottom > 0.01 || trimPt.left > 0.01;

  return {
    original: { x: origX, y: origY, width: origWidth, height: origHeight },
    cropped,
    trimPt,
    clamped,
    originalAreaPt2,
    croppedAreaPt2,
    areaSavedFraction,
    widthDeltaPt: origWidth - cropped.width,
    heightDeltaPt: origHeight - cropped.height,
    isEffective,
    mirrored,
  };
}

function parsePageEndpoint(token: string, totalPages: number): number | null {
  const lower = token.trim().toLowerCase();
  if (lower === 'first') return 1;
  if (lower === 'last' || lower === 'end') return totalPages;
  if (/^\d+$/.test(lower)) return Number(lower);
  return null;
}

/**
 * Parses a custom page range expression like "1-2, 4, 7-end, odd" into
 * deduplicated sorted 1-based page numbers.
 */
export function parsePageRange(input: string, totalPages: number): CropRangeResult {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    return { ok: false, error: { code: 'outOfRange', page: 1, totalPages: 0 } };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: { code: 'emptyRange' } };
  }

  const selected = new Set<number>();
  const parts = trimmed.split(',');

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) {
      return { ok: false, error: { code: 'invalidSyntax', token: rawPart || ',' } };
    }

    const lower = part.toLowerCase();
    if (lower === 'all') {
      for (let p = 1; p <= totalPages; p += 1) {
        selected.add(p);
        if (selected.size > MAX_SCOPED_PAGES) break;
      }
      continue;
    }

    if (lower === 'odd') {
      for (let p = 1; p <= totalPages; p += 2) {
        selected.add(p);
        if (selected.size > MAX_SCOPED_PAGES) break;
      }
      continue;
    }

    if (lower === 'even') {
      for (let p = 2; p <= totalPages; p += 2) {
        selected.add(p);
        if (selected.size > MAX_SCOPED_PAGES) break;
      }
      continue;
    }

    if (part.includes('-')) {
      const segments = part.split('-');
      if (segments.length !== 2) {
        return { ok: false, error: { code: 'invalidSyntax', token: part } };
      }

      const start = parsePageEndpoint(segments[0], totalPages);
      const end = parsePageEndpoint(segments[1], totalPages);
      if (start === null || end === null) {
        return { ok: false, error: { code: 'invalidSyntax', token: part } };
      }
      if (start < 1 || start > totalPages) {
        return { ok: false, error: { code: 'outOfRange', page: start, totalPages } };
      }
      if (end < 1 || end > totalPages) {
        return { ok: false, error: { code: 'outOfRange', page: end, totalPages } };
      }

      const low = Math.min(start, end);
      const high = Math.max(start, end);
      for (let p = low; p <= high; p += 1) {
        selected.add(p);
        if (selected.size > MAX_SCOPED_PAGES) break;
      }
      continue;
    }

    const page = parsePageEndpoint(part, totalPages);
    if (page === null) {
      return { ok: false, error: { code: 'invalidSyntax', token: part } };
    }
    if (page < 1 || page > totalPages) {
      return { ok: false, error: { code: 'outOfRange', page, totalPages } };
    }
    selected.add(page);
  }

  const pages: number[] = Array.from(selected).sort((a, b) => a - b);
  if (pages.length === 0) {
    return { ok: false, error: { code: 'emptyRange' } };
  }

  return { ok: true, pages };
}

export function resolveTargetPages(
  scope: PageScope,
  totalPages: number,
  singlePage: number,
  customRangeInput: string,
): CropRangeResult {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    return { ok: false, error: { code: 'outOfRange', page: 1, totalPages: 0 } };
  }

  switch (scope) {
    case 'all':
      return { ok: true, pages: Array.from({ length: totalPages }, (_, i) => i + 1) };
    case 'odd': {
      const pages: number[] = [];
      for (let p = 1; p <= totalPages; p += 2) pages.push(p);
      return { ok: true, pages };
    }
    case 'even': {
      const pages: number[] = [];
      for (let p = 2; p <= totalPages; p += 2) pages.push(p);
      if (pages.length === 0) {
        return { ok: false, error: { code: 'outOfRange', page: 2, totalPages } };
      }
      return { ok: true, pages };
    }
    case 'single': {
      const page = Math.floor(singlePage);
      if (!Number.isFinite(singlePage) || page < 1 || page > totalPages) {
        return { ok: false, error: { code: 'outOfRange', page: Number.isFinite(singlePage) ? page : 0, totalPages } };
      }
      return { ok: true, pages: [page] };
    }
    case 'custom':
    default:
      return parsePageRange(customRangeInput, totalPages);
  }
}

export function buildDocumentCropPreview(
  pages: readonly PageBox[],
  rawMargins: Margins,
  unit: CropUnit,
  mirrorOddEven: boolean,
  targetPages: ReadonlySet<number>,
): { summaries: PageCropSummary[]; stats: DocumentCropStats } {
  const summaries: PageCropSummary[] = pages.map((box, idx) => {
    const pageNumber = idx + 1;
    const inScope = targetPages.has(pageNumber);

    if (!inScope) {
      return {
        pageNumber,
        inScope: false,
        mirrored: false,
        original: { ...box },
        cropped: { ...box },
        trimPt: { top: 0, right: 0, bottom: 0, left: 0 },
        clamped: false,
        areaSavedFraction: 0,
        isEffective: false,
      };
    }

    const comp = computePageCrop(box, rawMargins, unit, pageNumber, mirrorOddEven);
    return {
      pageNumber,
      inScope: true,
      mirrored: comp.mirrored,
      original: comp.original,
      cropped: comp.cropped,
      trimPt: comp.trimPt,
      clamped: comp.clamped,
      areaSavedFraction: comp.areaSavedFraction,
      isEffective: comp.isEffective,
    };
  });

  const scoped: PageCropSummary[] = summaries.filter((item) => item.inScope);
  const clampedItems: PageCropSummary[] = scoped.filter((item) => item.clamped);
  const savedFractions: number[] = scoped.map((item) => item.areaSavedFraction);
  const sumFractions = savedFractions.reduce((acc, v) => acc + v, 0);

  const origAreas: number[] = summaries.map((s) => s.original.width * s.original.height);
  const cropAreas: number[] = summaries.map((s) => s.cropped.width * s.cropped.height);
  const totalOrigArea = origAreas.reduce((acc, v) => acc + v, 0);
  const totalCropArea = cropAreas.reduce((acc, v) => acc + v, 0);

  return {
    summaries,
    stats: {
      affectedCount: scoped.length,
      totalPages: summaries.length,
      clampedCount: clampedItems.length,
      averageAreaSavedFraction: scoped.length > 0 ? sumFractions / scoped.length : 0,
      totalAreaSavedFraction:
        totalOrigArea > 0 ? Math.max(0, Math.min(1, (totalOrigArea - totalCropArea) / totalOrigArea)) : 0,
    },
  };
}

export function sanitizeFilenameStem(filename: string): string {
  const withoutExt = filename.replace(/\.pdf$/i, '').trim();
  const cleaned = withoutExt
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'document';
}

export function buildCroppedFilename(originalName: string, boxMode: BoxMode): string {
  const stem = sanitizeFilenameStem(originalName);
  const suffix = boxMode === 'cropAndMedia' ? 'trimmed' : 'cropped';
  return `${stem}-${suffix}.pdf`;
}

export function isLargePdfFile(sizeBytes: number): boolean {
  return Number.isFinite(sizeBytes) && sizeBytes > LARGE_FILE_BYTES;
}

export function formatCropSummaryText(
  filename: string,
  boxMode: BoxMode,
  displayUnit: DisplayUnit,
  computation: CropComputation,
  affectedCount: number,
  totalPages: number,
): string {
  const fmt = (pt: number) => roundForUnit(fromPoints(pt, displayUnit, 1), displayUnit);
  const modeLabel = boxMode === 'cropAndMedia' ? 'MediaBox + CropBox' : 'CropBox';
  const origW = fmt(computation.original.width);
  const origH = fmt(computation.original.height);
  const cropW = fmt(computation.cropped.width);
  const cropH = fmt(computation.cropped.height);
  const savedPct = (computation.areaSavedFraction * 100).toFixed(1);

  return [
    `File: ${filename || 'sample-a4.pdf'}`,
    `Mode: ${modeLabel}`,
    `Scope: ${affectedCount} / ${totalPages} page(s)`,
    `Before: ${origW} x ${origH} ${displayUnit}`,
    `After: ${cropW} x ${cropH} ${displayUnit}`,
    `Trim (${displayUnit}): T=${fmt(computation.trimPt.top)}, R=${fmt(computation.trimPt.right)}, B=${fmt(computation.trimPt.bottom)}, L=${fmt(computation.trimPt.left)}`,
    `Area trimmed: ${savedPct}%`,
  ].join('\n');
}
