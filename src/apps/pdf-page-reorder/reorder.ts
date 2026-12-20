export type RotationAngle = 0 | 90 | 180 | 270;

export interface SourcePageMeta {
  pageNumber: number;
  width: number;
  height: number;
  rotation: number;
}

export interface PageItem {
  uid: string;
  sourcePage: number;
  width: number;
  height: number;
  baseRotation: RotationAngle;
  rotationDelta: RotationAngle;
  isDuplicate: boolean;
}

export interface OrderParseError {
  code: 'empty' | 'invalidSyntax' | 'outOfRange' | 'tooManyPages';
  token?: string;
  page?: number;
  totalPages?: number;
  maxPages?: number;
}

export type OrderParseResult =
  | { ok: true; pages: number[] }
  | { ok: false; error: OrderParseError };

export interface ReorderHistoryState {
  items: PageItem[];
  past: PageItem[][];
  nextUid: number;
}

export interface ReorderSummary {
  originalCount: number;
  outputCount: number;
  deletedCount: number;
  duplicatedCount: number;
  rotatedCount: number;
  reordered: boolean;
  hasChanges: boolean;
}

export interface SamplePageSpec {
  pageNumber: number;
  label: string;
  accentHex: string;
  bgHex: string;
  accentRgb: readonly [number, number, number];
  bgRgb: readonly [number, number, number];
}

export const MAX_OUTPUT_PAGES = 500;
export const MAX_UNDO_STEPS = 40;
export const LARGE_PDF_BYTES = 50 * 1024 * 1024;
export const SAMPLE_PDF_FILENAME = 'sample-6-pages.pdf';

export const SAMPLE_PAGE_SPECS: readonly SamplePageSpec[] = [
  {
    pageNumber: 1,
    label: 'Cover',
    accentHex: '#2563eb',
    bgHex: '#eff6ff',
    accentRgb: [0.145, 0.388, 0.922],
    bgRgb: [0.937, 0.965, 1],
  },
  {
    pageNumber: 2,
    label: 'Summary',
    accentHex: '#059669',
    bgHex: '#ecfdf5',
    accentRgb: [0.02, 0.588, 0.412],
    bgRgb: [0.925, 0.992, 0.961],
  },
  {
    pageNumber: 3,
    label: 'Timeline',
    accentHex: '#d97706',
    bgHex: '#fffbeb',
    accentRgb: [0.851, 0.467, 0.024],
    bgRgb: [1, 0.984, 0.922],
  },
  {
    pageNumber: 4,
    label: 'Budget',
    accentHex: '#7c3aed',
    bgHex: '#f5f3ff',
    accentRgb: [0.486, 0.227, 0.929],
    bgRgb: [0.961, 0.953, 1],
  },
  {
    pageNumber: 5,
    label: 'Charts',
    accentHex: '#e11d48',
    bgHex: '#fff1f2',
    accentRgb: [0.882, 0.114, 0.282],
    bgRgb: [1, 0.945, 0.949],
  },
  {
    pageNumber: 6,
    label: 'Appendix',
    accentHex: '#0891b2',
    bgHex: '#ecfeff',
    accentRgb: [0.031, 0.569, 0.698],
    bgRgb: [0.925, 0.996, 1],
  },
];

/**
 * Normalizes any degree value to one of 0, 90, 180, or 270.
 */
export function normalizeRotation(angle: number): RotationAngle {
  if (!Number.isFinite(angle)) return 0;
  const snapped = Math.round(angle / 90) * 90;
  const mod = ((snapped % 360) + 360) % 360;
  if (mod === 90) return 90;
  if (mod === 180) return 180;
  if (mod === 270) return 270;
  return 0;
}

/**
 * Combines a page's original rotation with a user delta modulo 360.
 */
export function getEffectiveRotation(baseRotation: number, delta: number): RotationAngle {
  return normalizeRotation(normalizeRotation(baseRotation) + normalizeRotation(delta));
}

export function isLargePdfFile(bytes: number): boolean {
  return Number.isFinite(bytes) && bytes > LARGE_PDF_BYTES;
}

export function createPageItems(sourcePages: readonly SourcePageMeta[]): PageItem[] {
  return sourcePages.map((page) => ({
    uid: `p-${page.pageNumber}`,
    sourcePage: page.pageNumber,
    width: page.width,
    height: page.height,
    baseRotation: normalizeRotation(page.rotation),
    rotationDelta: 0,
    isDuplicate: false,
  }));
}

export function createInitialHistory(sourcePages: readonly SourcePageMeta[]): ReorderHistoryState {
  const items = createPageItems(sourcePages);
  return {
    items,
    past: [],
    nextUid: items.length + 1,
  };
}

export function pushHistory(
  state: ReorderHistoryState,
  nextItems: PageItem[],
  nextUid = state.nextUid,
): ReorderHistoryState {
  const past = [...state.past, state.items];
  const trimmed = past.length > MAX_UNDO_STEPS ? past.slice(past.length - MAX_UNDO_STEPS) : past;
  return {
    items: nextItems,
    past: trimmed,
    nextUid,
  };
}

export function undoHistory(state: ReorderHistoryState): ReorderHistoryState {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    items: previous,
    past: state.past.slice(0, -1),
    nextUid: state.nextUid,
  };
}

/**
 * Returns a new array with the element at fromIndex moved to toIndex.
 */
export function movePage(
  items: readonly PageItem[],
  fromIndex: number,
  toIndex: number,
): PageItem[] {
  const len = items.length;
  if (
    len < 2 ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= len ||
    toIndex >= len ||
    fromIndex === toIndex
  ) {
    return items.slice();
  }
  const next = items.slice();
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function movePageFirst(items: readonly PageItem[], index: number): PageItem[] {
  return movePage(items, index, 0);
}

export function movePageLast(items: readonly PageItem[], index: number): PageItem[] {
  return movePage(items, index, items.length - 1);
}

export function reversePages(items: readonly PageItem[]): PageItem[] {
  return items.slice().reverse();
}

/**
 * Groups 1-based odd-positioned pages first, followed by even-positioned pages.
 */
export function oddThenEvenPages(items: readonly PageItem[]): PageItem[] {
  const odd: PageItem[] = [];
  const even: PageItem[] = [];
  for (let i = 0; i < items.length; i++) {
    if (i % 2 === 0) {
      odd.push(items[i]);
    } else {
      even.push(items[i]);
    }
  }
  return [...odd, ...even];
}

export function rotatePageAt(
  items: readonly PageItem[],
  index: number,
  delta: number,
): PageItem[] {
  if (index < 0 || index >= items.length) return items.slice();
  return items.map((item, i) =>
    i === index
      ? {
          ...item,
          rotationDelta: normalizeRotation(item.rotationDelta + delta),
        }
      : item,
  );
}

export function duplicatePageAt(
  items: readonly PageItem[],
  index: number,
  newUid: string,
): PageItem[] {
  if (index < 0 || index >= items.length) return items.slice();
  const source = items[index];
  const copy: PageItem = {
    ...source,
    uid: newUid,
    isDuplicate: true,
  };
  const next = items.slice();
  next.splice(index + 1, 0, copy);
  return next;
}

export function deletePageAt(items: readonly PageItem[], index: number): PageItem[] {
  if (index < 0 || index >= items.length) return items.slice();
  return [...items.slice(0, index), ...items.slice(index + 1)];
}

/**
 * Appends any source page numbers missing from the current list in ascending order.
 */
export function restoreDeletedPages(
  items: readonly PageItem[],
  sourcePages: readonly SourcePageMeta[],
  nextUidStart: number,
): { items: PageItem[]; restoredCount: number; nextUid: number } {
  const present = new Set<number>();
  for (const item of items) {
    present.add(item.sourcePage);
  }

  let nextUid = nextUidStart;
  const restored: PageItem[] = [];
  for (const src of sourcePages) {
    if (present.has(src.pageNumber)) continue;
    restored.push({
      uid: `p-r-${nextUid}`,
      sourcePage: src.pageNumber,
      width: src.width,
      height: src.height,
      baseRotation: normalizeRotation(src.rotation),
      rotationDelta: 0,
      isDuplicate: false,
    });
    nextUid += 1;
  }

  return {
    items: restored.length > 0 ? [...items, ...restored] : items.slice(),
    restoredCount: restored.length,
    nextUid,
  };
}

export function resetOriginalOrder(sourcePages: readonly SourcePageMeta[]): PageItem[] {
  return createPageItems(sourcePages);
}

const SINGLE_PAGE_RE = /^\d+$/;
const PAGE_RANGE_RE = /^(\d+)-(\d+)$/;

/**
 * Parses a custom page order expression such as "6, 1-3, 5, 4" or "4-2, 1, 1".
 * Supports ascending and descending ranges and intentional duplicates.
 */
export function parseCustomOrder(
  input: string,
  totalSourcePages: number,
  maxOutputPages = MAX_OUTPUT_PAGES,
): OrderParseResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: { code: 'empty' } };
  }

  if (!Number.isInteger(totalSourcePages) || totalSourcePages < 1) {
    return { ok: false, error: { code: 'outOfRange', page: 1, totalPages: 0 } };
  }

  // Normalize en-dash / em-dash ranges to ASCII hyphen and split on comma, semicolon, or whitespace
  const normalized = trimmed.replace(/[–—]/g, '-');
  const tokens = normalized
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  if (tokens.length === 0) {
    return { ok: false, error: { code: 'empty' } };
  }

  const pages: number[] = [];

  for (const token of tokens) {
    if (SINGLE_PAGE_RE.test(token)) {
      const page = Number(token);
      if (!Number.isSafeInteger(page) || page < 1 || page > totalSourcePages) {
        return {
          ok: false,
          error: { code: 'outOfRange', token, page, totalPages: totalSourcePages },
        };
      }
      pages.push(page);
      if (pages.length > maxOutputPages) {
        return {
          ok: false,
          error: { code: 'tooManyPages', maxPages: maxOutputPages },
        };
      }
      continue;
    }

    const match = PAGE_RANGE_RE.exec(token);
    if (!match) {
      return {
        ok: false,
        error: { code: 'invalidSyntax', token },
      };
    }

    const start = Number(match[1]);
    const end = Number(match[2]);
    if (!Number.isSafeInteger(start) || start < 1 || start > totalSourcePages) {
      return {
        ok: false,
        error: { code: 'outOfRange', token, page: start, totalPages: totalSourcePages },
      };
    }
    if (!Number.isSafeInteger(end) || end < 1 || end > totalSourcePages) {
      return {
        ok: false,
        error: { code: 'outOfRange', token, page: end, totalPages: totalSourcePages },
      };
    }

    const step = start <= end ? 1 : -1;
    for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
      pages.push(p);
      if (pages.length > maxOutputPages) {
        return {
          ok: false,
          error: { code: 'tooManyPages', maxPages: maxOutputPages },
        };
      }
    }
  }

  return { ok: true, pages };
}

/**
 * Rebuilds a page list from a validated sequence of 1-based source page numbers.
 */
export function applyCustomOrder(
  sourcePages: readonly SourcePageMeta[],
  pageNumbers: readonly number[],
  nextUidStart: number,
): { items: PageItem[]; nextUid: number } {
  const byNumber = new Map<number, SourcePageMeta>();
  for (const page of sourcePages) {
    byNumber.set(page.pageNumber, page);
  }

  const seen = new Set<number>();
  let nextUid = nextUidStart;
  const items: PageItem[] = [];

  for (const pageNumber of pageNumbers) {
    const meta = byNumber.get(pageNumber);
    if (!meta) continue;
    const isDuplicate = seen.has(pageNumber);
    seen.add(pageNumber);
    items.push({
      uid: `p-c-${nextUid}`,
      sourcePage: meta.pageNumber,
      width: meta.width,
      height: meta.height,
      baseRotation: normalizeRotation(meta.rotation),
      rotationDelta: 0,
      isDuplicate,
    });
    nextUid += 1;
  }

  return { items, nextUid };
}

/**
 * Compacts the current page order into a human-friendly range expression.
 * Ascending runs of 3 or more consecutive pages become "start-end".
 */
export function formatOrderExpression(items: readonly PageItem[]): string {
  if (items.length === 0) return '';
  const nums = items.map((item) => item.sourcePage);
  const parts: string[] = [];

  let i = 0;
  while (i < nums.length) {
    const start = nums[i];
    let end = start;
    let j = i + 1;
    while (j < nums.length && nums[j] === end + 1) {
      end = nums[j];
      j += 1;
    }

    const runLength = j - i;
    if (runLength >= 3) {
      parts.push(`${start}-${end}`);
      i = j;
    } else {
      parts.push(String(start));
      i += 1;
    }
  }

  return parts.join(', ');
}

export function computeReorderSummary(
  items: readonly PageItem[],
  originalCount: number,
): ReorderSummary {
  const safeOriginal = Math.max(0, originalCount);
  const present = new Set<number>();
  let rotatedCount = 0;

  for (const item of items) {
    if (item.sourcePage >= 1 && item.sourcePage <= safeOriginal) {
      present.add(item.sourcePage);
    }
    if (item.rotationDelta !== 0) {
      rotatedCount += 1;
    }
  }

  const deletedCount = safeOriginal - present.size;
  const duplicatedCount = items.length - present.size;

  let reordered = items.length !== safeOriginal;
  if (!reordered) {
    for (let i = 0; i < items.length; i++) {
      if (items[i].sourcePage !== i + 1) {
        reordered = true;
        break;
      }
    }
  }

  return {
    originalCount: safeOriginal,
    outputCount: items.length,
    deletedCount,
    duplicatedCount,
    rotatedCount,
    reordered,
    hasChanges: deletedCount > 0 || duplicatedCount > 0 || rotatedCount > 0 || reordered,
  };
}

/**
 * Finds the sample page accent color for a source page number (or undefined for uploaded PDFs).
 */
export function getSamplePageSpec(pageNumber: number): SamplePageSpec | undefined {
  return SAMPLE_PAGE_SPECS.find((spec) => spec.pageNumber === pageNumber);
}

/**
 * Builds a safe output filename ending in "-reordered.pdf".
 */
export function buildReorderedPdfFilename(originalName: string): string {
  const trimmed = originalName.trim();
  const baseOnly = trimmed.replace(/^.*[\\/]/, '');
  const withoutExt = baseOnly.replace(/\.pdf$/i, '').trim();
  const cleaned = withoutExt
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return 'document-reordered.pdf';
  }
  if (/-reordered$/i.test(cleaned)) {
    return `${cleaned}.pdf`;
  }
  return `${cleaned}-reordered.pdf`;
}
