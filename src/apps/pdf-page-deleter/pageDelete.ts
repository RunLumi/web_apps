export const A4_WIDTH_PT = 595.28;
export const A4_HEIGHT_PT = 841.89;
export const LARGE_PDF_THRESHOLD_BYTES = 20 * 1024 * 1024;
export const SAMPLE_DEMO_PAGE_COUNT = 10;
export const SAMPLE_DEMO_BLANK_PAGES: readonly number[] = [7];
export const DEFAULT_DEMO_FILENAME = 'lumi-demo-10-pages.pdf';

export type PageInfo = {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  rotation: number;
  isLikelyBlank: boolean;
};

export type RangeParseErrorCode = 'invalidSyntax' | 'outOfRange' | 'reversedRange';

export type RangeParseError = {
  code: RangeParseErrorCode;
  token: string;
  page?: number;
  start?: number;
  end?: number;
  totalPages: number;
};

export type RangeParseResult =
  | { ok: true; pages: number[] }
  | { ok: false; error: RangeParseError };

export type PageMappingEntry = {
  originalPage: number;
  newPage: number | null;
  status: 'kept' | 'deleted';
};

export type DeletePlanStats = {
  totalPages: number;
  deletedCount: number;
  keptCount: number;
  removedFraction: number;
  wouldRemoveAll: boolean;
};

export type DeletePlan = {
  deletedPages: number[];
  keptPages: number[];
  mapping: PageMappingEntry[];
  stats: DeletePlanStats;
};

export type PartitionSegment = {
  start: number;
  end: number;
  count: number;
  status: 'kept' | 'deleted';
};

export const SAMPLE_DEMO_PAGES: readonly PageInfo[] = Array.from(
  { length: SAMPLE_DEMO_PAGE_COUNT },
  (_, index) => {
    const pageNumber = index + 1;
    return {
      pageNumber,
      widthPt: A4_WIDTH_PT,
      heightPt: A4_HEIGHT_PT,
      rotation: 0,
      isLikelyBlank: SAMPLE_DEMO_BLANK_PAGES.includes(pageNumber),
    };
  },
);

export function isLargePdfFile(byteLength: number): boolean {
  return Number.isFinite(byteLength) && byteLength >= LARGE_PDF_THRESHOLD_BYTES;
}

function parseEndpoint(raw: string, totalPages: number): { ok: true; value: number } | { ok: false } {
  const token = raw.trim().toLowerCase();
  if (!token) return { ok: false };
  if (token === 'first') return { ok: true, value: 1 };
  if (token === 'end' || token === 'last') return { ok: true, value: totalPages };
  if (!/^\d+$/.test(token)) return { ok: false };
  const parsed = Number.parseInt(token, 10);
  if (!Number.isSafeInteger(parsed)) return { ok: false };
  return { ok: true, value: parsed };
}

/**
 * Parses a tolerant page-deletion range expression into sorted unique 1-based page numbers.
 * Supports single pages, inclusive ranges, and keywords ("first", "last", "end").
 * Empty input is valid and resolves to zero pages.
 */
export function parseDeleteRanges(input: string, totalPages: number): RangeParseResult {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    return {
      ok: false,
      error: {
        code: 'outOfRange',
        token: input.trim(),
        page: 1,
        totalPages: Math.max(0, Math.floor(totalPages)),
      },
    };
  }

  const normalized = input.replace(/[\u2012\u2013\u2014\u2212]/g, '-').replace(/;/g, ',').trim();
  if (!normalized) {
    return { ok: true, pages: [] };
  }

  const rawTokens = normalized.split(',');
  const result = new Set<number>();

  for (const rawPart of rawTokens) {
    const token = rawPart.trim();
    if (!token) continue;

    if (token.includes('-')) {
      const pieces = token.split('-');
      if (pieces.length !== 2) {
        return {
          ok: false,
          error: { code: 'invalidSyntax', token, totalPages },
        };
      }

      const startParsed = parseEndpoint(pieces[0], totalPages);
      const endParsed = parseEndpoint(pieces[1], totalPages);
      if (!startParsed.ok || !endParsed.ok) {
        return {
          ok: false,
          error: { code: 'invalidSyntax', token, totalPages },
        };
      }

      const start = startParsed.value;
      const end = endParsed.value;

      if (start < 1 || start > totalPages) {
        return {
          ok: false,
          error: { code: 'outOfRange', token, page: start, totalPages },
        };
      }
      if (end < 1 || end > totalPages) {
        return {
          ok: false,
          error: { code: 'outOfRange', token, page: end, totalPages },
        };
      }
      if (start > end) {
        return {
          ok: false,
          error: { code: 'reversedRange', token, start, end, totalPages },
        };
      }

      for (let p = start; p <= end; p += 1) {
        result.add(p);
      }
      continue;
    }

    const single = parseEndpoint(token, totalPages);
    if (!single.ok) {
      return {
        ok: false,
        error: { code: 'invalidSyntax', token, totalPages },
      };
    }

    const page = single.value;
    if (page < 1 || page > totalPages) {
      return {
        ok: false,
        error: { code: 'outOfRange', token, page, totalPages },
      };
    }
    result.add(page);
  }

  return { ok: true, pages: [...result].sort((a, b) => a - b) };
}

/**
 * Normalizes any list of page numbers into sorted unique integers inside [1, totalPages].
 */
export function normalizeSelection(selected: readonly number[], totalPages: number): number[] {
  if (!Number.isInteger(totalPages) || totalPages < 1) return [];
  const valid: number[] = selected.filter(
    (p): p is number => Number.isInteger(p) && p >= 1 && p <= totalPages,
  );
  return [...new Set<number>(valid)].sort((a, b) => a - b);
}

/**
 * Formats a list of 1-based page numbers into a compact range string (e.g. "2, 4-6, 9-10").
 */
export function formatDeleteRanges(pages: readonly number[], totalPages: number): string {
  const sorted = normalizeSelection(pages, totalPages);
  if (sorted.length === 0) return '';

  const parts: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i += 1) {
    const current = sorted[i];
    if (current === prev + 1) {
      prev = current;
      continue;
    }
    parts.push(start === prev ? `${start}` : `${start}-${prev}`);
    start = current;
    prev = current;
  }

  parts.push(start === prev ? `${start}` : `${start}-${prev}`);
  return parts.join(', ');
}

export function selectOddPages(totalPages: number): number[] {
  if (!Number.isInteger(totalPages) || totalPages < 1) return [];
  const pages: number[] = [];
  for (let p = 1; p <= totalPages; p += 2) {
    pages.push(p);
  }
  return pages;
}

export function selectEvenPages(totalPages: number): number[] {
  if (!Number.isInteger(totalPages) || totalPages < 1) return [];
  const pages: number[] = [];
  for (let p = 2; p <= totalPages; p += 2) {
    pages.push(p);
  }
  return pages;
}

export function selectFirstPage(totalPages: number): number[] {
  return Number.isInteger(totalPages) && totalPages >= 1 ? [1] : [];
}

export function selectLastPage(totalPages: number): number[] {
  return Number.isInteger(totalPages) && totalPages >= 1 ? [totalPages] : [];
}

export function selectBlankHintPages(
  pages: readonly Pick<PageInfo, 'pageNumber' | 'isLikelyBlank'>[],
): number[] {
  const blanks: number[] = pages
    .filter((p) => p.isLikelyBlank && Number.isInteger(p.pageNumber) && p.pageNumber >= 1)
    .map((p) => p.pageNumber);
  return [...new Set<number>(blanks)].sort((a, b) => a - b);
}

export function invertSelection(selected: readonly number[], totalPages: number): number[] {
  if (!Number.isInteger(totalPages) || totalPages < 1) return [];
  const set = new Set<number>(normalizeSelection(selected, totalPages));
  const out: number[] = [];
  for (let p = 1; p <= totalPages; p += 1) {
    if (!set.has(p)) out.push(p);
  }
  return out;
}

export function togglePageSelection(
  selected: readonly number[],
  pageNumber: number,
  totalPages: number,
): number[] {
  if (!Number.isInteger(totalPages) || totalPages < 1) return [];
  const set = new Set<number>(normalizeSelection(selected, totalPages));
  if (Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber <= totalPages) {
    if (set.has(pageNumber)) {
      set.delete(pageNumber);
    } else {
      set.add(pageNumber);
    }
  }
  return [...set].sort((a, b) => a - b);
}

/**
 * Computes kept/deleted page lists, sequential new page mapping, and removal statistics.
 */
export function buildDeletePlan(selectedToDelete: readonly number[], totalPages: number): DeletePlan {
  const safeTotal = Number.isInteger(totalPages) && totalPages > 0 ? totalPages : 0;
  const deletedPages = normalizeSelection(selectedToDelete, safeTotal);
  const deletedSet = new Set<number>(deletedPages);
  const keptPages: number[] = [];
  const mapping: PageMappingEntry[] = [];

  let nextNewPage = 1;
  for (let p = 1; p <= safeTotal; p += 1) {
    if (deletedSet.has(p)) {
      mapping.push({ originalPage: p, newPage: null, status: 'deleted' });
    } else {
      keptPages.push(p);
      mapping.push({ originalPage: p, newPage: nextNewPage, status: 'kept' });
      nextNewPage += 1;
    }
  }

  const deletedCount = deletedPages.length;
  const keptCount = keptPages.length;
  const removedFraction = safeTotal > 0 ? deletedCount / safeTotal : 0;
  const wouldRemoveAll = safeTotal > 0 && keptCount === 0;

  return {
    deletedPages,
    keptPages,
    mapping,
    stats: {
      totalPages: safeTotal,
      deletedCount,
      keptCount,
      removedFraction,
      wouldRemoveAll,
    },
  };
}

/**
 * Groups consecutive kept/deleted pages into compact run-length segments for large PDF strips.
 */
export function buildPartitionSegments(
  deletedPages: readonly number[],
  totalPages: number,
): PartitionSegment[] {
  const safeTotal = Number.isInteger(totalPages) && totalPages > 0 ? totalPages : 0;
  if (safeTotal === 0) return [];
  const deletedSet = new Set<number>(normalizeSelection(deletedPages, safeTotal));
  const segments: PartitionSegment[] = [];

  let runStart = 1;
  let runStatus: 'kept' | 'deleted' = deletedSet.has(1) ? 'deleted' : 'kept';

  for (let p = 2; p <= safeTotal; p += 1) {
    const status: 'kept' | 'deleted' = deletedSet.has(p) ? 'deleted' : 'kept';
    if (status === runStatus) continue;
    segments.push({
      start: runStart,
      end: p - 1,
      count: p - runStart,
      status: runStatus,
    });
    runStart = p;
    runStatus = status;
  }

  segments.push({
    start: runStart,
    end: safeTotal,
    count: safeTotal - runStart + 1,
    status: runStatus,
  });

  return segments;
}

/**
 * Builds the default output PDF filename from a source filename.
 */
export function buildDefaultOutputFilename(sourceFilename: string): string {
  const trimmed = sourceFilename.trim();
  const base = trimmed
    ? trimmed.replace(/\.pdf$/i, '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').trim()
    : 'document';
  const safeBase = base.replace(/[. ]+$/g, '') || 'document';
  return `${safeBase}-pages-removed.pdf`;
}

/**
 * Sanitizes a user-edited output PDF filename and ensures a .pdf extension.
 */
export function sanitizeOutputFilename(raw: string, fallbackSource = 'document.pdf'): string {
  const cleaned = raw
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/\.pdf$/i, '')
    .replace(/[. ]+$/g, '')
    .trim();

  if (!cleaned) {
    return buildDefaultOutputFilename(fallbackSource);
  }
  return `${cleaned}.pdf`;
}

/**
 * Formats a concise copyable summary of the planned page removal.
 */
export function formatDeleteSummaryText(
  sourceName: string,
  outputName: string,
  plan: DeletePlan,
): string {
  const deletedRange = formatDeleteRanges(plan.deletedPages, plan.stats.totalPages) || 'none';
  const keptRange = formatDeleteRanges(plan.keptPages, plan.stats.totalPages) || 'none';
  const pct = Math.round(plan.stats.removedFraction * 100);
  const lines: string[] = [
    `Source: ${sourceName}`,
    `Output: ${outputName}`,
    `Delete: ${deletedRange} (${plan.stats.deletedCount}/${plan.stats.totalPages}, ${pct}%)`,
    `Keep: ${keptRange} (${plan.stats.keptCount} pages)`,
  ];

  const previewMap: string[] = plan.mapping
    .filter((entry) => entry.status === 'kept' && entry.newPage !== null)
    .slice(0, 20)
    .map((entry) => `${entry.originalPage}->${entry.newPage}`);

  if (previewMap.length > 0) {
    const suffix = plan.keptPages.length > 20 ? ', ...' : '';
    lines.push(`Mapping: ${previewMap.join(', ')}${suffix}`);
  }

  return lines.join('\n');
}
