export const LARGE_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_OUTPUT_PAGES = 10_000;

export type PageParseErrorCode =
  | 'empty'
  | 'invalidTotal'
  | 'invalidSyntax'
  | 'outOfRange'
  | 'emptySelection'
  | 'tooManyPages';

export type PageParseError = {
  code: PageParseErrorCode;
  token?: string;
  page?: number;
  totalPages?: number;
  maxPages?: number;
};

export type ParseOptions = {
  preserveOrder?: boolean;
  deduplicate?: boolean;
};

export type ParseResult =
  | { ok: true; pages: number[] }
  | { ok: false; error: PageParseError };

const SINGLE_PAGE_RE = /^\d+$/;
const RANGE_RE = /^(\d+)\s*[-–—]\s*(\d+)$/;

function parsePositiveInt(text: string): number | null {
  const n = Number(text);
  if (!Number.isSafeInteger(n)) return null;
  return n;
}

/**
 * Parses a human-friendly PDF page selection expression against totalPages.
 * Supports integers, ascending/descending ranges (e.g. 3-5 or 5-3),
 * and keywords: all, *, odd, even, first, last.
 */
export function parsePageSelection(
  input: string,
  totalPages: number,
  options: ParseOptions = {},
): ParseResult {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    return { ok: false, error: { code: 'invalidTotal' } };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: { code: 'empty' } };
  }

  const preserveOrder = options.preserveOrder ?? true;
  const deduplicate = options.deduplicate ?? true;

  const rawTokens = trimmed.split(/[,;]/);
  const collected: number[] = [];
  const seen = deduplicate ? new Set<number>() : null;

  const pushPage = (page: number): boolean => {
    if (seen) {
      if (seen.has(page)) return true;
      seen.add(page);
    }
    if (collected.length >= MAX_OUTPUT_PAGES) return false;
    collected.push(page);
    return true;
  };

  for (const rawPart of rawTokens) {
    const rawToken = rawPart.trim();
    if (!rawToken) {
      return { ok: false, error: { code: 'invalidSyntax', token: rawPart } };
    }

    const token = rawToken.toLowerCase();

    if (token === 'all' || token === '*') {
      for (let p = 1; p <= totalPages; p++) {
        if (!pushPage(p)) {
          return { ok: false, error: { code: 'tooManyPages', maxPages: MAX_OUTPUT_PAGES } };
        }
      }
      continue;
    }

    if (token === 'odd') {
      for (let p = 1; p <= totalPages; p += 2) {
        if (!pushPage(p)) {
          return { ok: false, error: { code: 'tooManyPages', maxPages: MAX_OUTPUT_PAGES } };
        }
      }
      continue;
    }

    if (token === 'even') {
      for (let p = 2; p <= totalPages; p += 2) {
        if (!pushPage(p)) {
          return { ok: false, error: { code: 'tooManyPages', maxPages: MAX_OUTPUT_PAGES } };
        }
      }
      continue;
    }

    if (token === 'first') {
      if (!pushPage(1)) {
        return { ok: false, error: { code: 'tooManyPages', maxPages: MAX_OUTPUT_PAGES } };
      }
      continue;
    }

    if (token === 'last') {
      if (!pushPage(totalPages)) {
        return { ok: false, error: { code: 'tooManyPages', maxPages: MAX_OUTPUT_PAGES } };
      }
      continue;
    }

    if (SINGLE_PAGE_RE.test(rawToken)) {
      const page = parsePositiveInt(rawToken);
      if (page === null || page < 1 || page > totalPages) {
        return {
          ok: false,
          error: { code: 'outOfRange', page: page ?? undefined, totalPages, token: rawToken },
        };
      }
      if (!pushPage(page)) {
        return { ok: false, error: { code: 'tooManyPages', maxPages: MAX_OUTPUT_PAGES } };
      }
      continue;
    }

    const rangeMatch = RANGE_RE.exec(rawToken);
    if (rangeMatch) {
      const start = parsePositiveInt(rangeMatch[1]);
      const end = parsePositiveInt(rangeMatch[2]);
      if (start === null || start < 1 || start > totalPages) {
        return {
          ok: false,
          error: { code: 'outOfRange', page: start ?? undefined, totalPages, token: rawToken },
        };
      }
      if (end === null || end < 1 || end > totalPages) {
        return {
          ok: false,
          error: { code: 'outOfRange', page: end ?? undefined, totalPages, token: rawToken },
        };
      }

      const step = start <= end ? 1 : -1;
      for (let p = start; step === 1 ? p <= end : p >= end; p += step) {
        if (!pushPage(p)) {
          return { ok: false, error: { code: 'tooManyPages', maxPages: MAX_OUTPUT_PAGES } };
        }
      }
      continue;
    }

    return { ok: false, error: { code: 'invalidSyntax', token: rawToken } };
  }

  if (collected.length === 0) {
    return { ok: false, error: { code: 'emptySelection' } };
  }

  if (!preserveOrder) {
    collected.sort((a, b) => a - b);
  }

  return { ok: true, pages: collected };
}

/**
 * Formats a list of 1-based page numbers into compact range notation.
 * Example: [1, 2, 3, 5, 8, 9] -> "1-3, 5, 8-9"
 */
export function formatPageRanges(pages: readonly number[]): string {
  if (pages.length === 0) return '';

  const parts: string[] = [];
  let i = 0;

  while (i < pages.length) {
    const start = pages[i];
    if (!Number.isInteger(start) || start < 1) {
      i++;
      continue;
    }

    let end = start;
    while (i + 1 < pages.length && pages[i + 1] === end + 1) {
      end = pages[i + 1];
      i++;
    }

    parts.push(start === end ? String(start) : `${start}-${end}`);
    i++;
  }

  return parts.join(', ');
}

/**
 * Toggles a single 1-based page inside a current selection list.
 */
export function togglePageInSelection(
  currentPages: readonly number[],
  page: number,
  totalPages: number,
  options: ParseOptions = {},
): number[] {
  if (!Number.isInteger(totalPages) || totalPages < 1) return [];
  if (!Number.isInteger(page) || page < 1 || page > totalPages) {
    return [...currentPages];
  }

  const preserveOrder = options.preserveOrder ?? true;
  const deduplicate = options.deduplicate ?? true;

  const exists = currentPages.includes(page);
  let next: number[];

  if (exists) {
    next = currentPages.filter((p) => p !== page);
  } else {
    next = [...currentPages, page];
  }

  if (deduplicate) {
    const seen = new Set<number>();
    next = next.filter((p) => {
      if (seen.has(p)) return false;
      seen.add(p);
      return true;
    });
  }

  if (!preserveOrder) {
    next.sort((a, b) => a - b);
  }

  return next;
}

/**
 * Builds a filesystem-safe filename for the extracted PDF.
 * Example: ("report.pdf", "1-3, 5") -> "report-pages-1-3-5.pdf"
 */
export function buildExtractedPdfFilename(originalName: string, rangeLabel: string): string {
  const leaf = originalName.split(/[\\/]/).pop() ?? '';
  const withoutExt = leaf.replace(/\.pdf$/i, '');

  const cleanBase = withoutExt
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 64)
    .replace(/-+$/, '');

  const base = cleanBase || 'document';

  const cleanRange = rangeLabel
    .replace(/[–—]/g, '-')
    .replace(/[^a-zA-Z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/, '');

  if (!cleanRange) {
    return `${base}-extracted.pdf`;
  }

  return `${base}-pages-${cleanRange}.pdf`;
}

/**
 * Returns true when a PDF exceeds the recommended browser memory warning threshold.
 */
export function isLargePdfFile(sizeBytes: number): boolean {
  return sizeBytes > LARGE_PDF_BYTES;
}
