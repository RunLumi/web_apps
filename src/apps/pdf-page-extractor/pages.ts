export const LARGE_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_OUTPUT_PAGES = 10_000;

export type PageParseErrorCode =
  'empty' | 'invalidTotal' | 'invalidSyntax' | 'outOfRange' | 'emptySelection' | 'tooManyPages';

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

export type ParseResult = { ok: true; pages: number[] } | { ok: false; error: PageParseError };

const SINGLE_PAGE_RE = /^\d+$/;
const RANGE_RE = /^(\d+)\s*[-–—]\s*(\d+)$/;

/**
 * Folds CJK input-method characters to their ASCII forms: full-width digits and
 * punctuation, the ideographic comma, and the dash-like characters typed for ranges.
 */
function normalizeSelectionInput(input: string): string {
  return input
    .replace(/[\uFF01-\uFF5E]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0))
    .replace(/[\u3001\uFF64]/g, ',')
    .replace(/[~\u301C\u2212\u2010\u2011\u2012\u2015\u30FC\uFF70]/g, '-');
}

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

  const trimmed = normalizeSelectionInput(input).trim();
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

/** Turns a parser error into the localized message shown under the preview. */
export function formatRangeError(
  error: PageParseError,
  ui: Record<string, string>,
  totalPages: number,
): string {
  const fill = (template: string, vars: Record<string, string | number>): string =>
    template.replace(/\{(\w+)\}/g, (match, key) =>
      Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
    );

  switch (error.code) {
    case 'invalidSyntax':
      // A blank token means a doubled, leading or trailing separator.
      if (!error.token?.trim()) return ui.errorRangeStraySeparator;
      return fill(ui.errorRangeSyntax, { token: error.token });
    case 'outOfRange':
      return fill(ui.errorRangeOutOfRange, {
        page: error.page ?? error.token ?? '',
        total: error.totalPages ?? totalPages,
      });
    case 'emptySelection':
      return ui.errorRangeNoPages;
    case 'tooManyPages':
      return fill(ui.errorRangeTooMany, { max: error.maxPages ?? MAX_OUTPUT_PAGES });
    default:
      return ui.errorRangeEmpty;
  }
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

const MAX_RANGE_SLUG_LENGTH = 48;

/**
 * Joins whole range parts up to the length cap, so a long list is never cut inside
 * a page number. A shortened list ends in "-etc".
 */
function buildRangeSlug(rangeLabel: string): string {
  const parts = rangeLabel
    .split(/[,;]/)
    .map((part) =>
      part
        .replace(/[–—]/g, '-')
        .replace(/[^a-zA-Z0-9-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-+|-+$/g, ''),
    )
    .filter(Boolean);

  let slug = '';
  for (const part of parts) {
    const next = slug ? `${slug}-${part}` : part;
    if (next.length > MAX_RANGE_SLUG_LENGTH) {
      return slug ? `${slug}-etc` : part.slice(0, MAX_RANGE_SLUG_LENGTH).replace(/-+$/, '');
    }
    slug = next;
  }
  return slug;
}

const MAX_BASE_NAME_CHARS = 64;
// Leaves room for "-pages-", a full range label and "-etc.pdf" within 255 bytes.
const MAX_BASE_NAME_BYTES = 180;

/** Caps the base name by characters and UTF-8 bytes without splitting a character. */
function truncateBaseName(name: string): string {
  const encoder = new TextEncoder();
  let out = '';
  let bytes = 0;
  for (const char of Array.from(name).slice(0, MAX_BASE_NAME_CHARS)) {
    bytes += encoder.encode(char).length;
    if (bytes > MAX_BASE_NAME_BYTES) break;
    out += char;
  }
  return out;
}

/**
 * Builds a filesystem-safe filename for the extracted PDF.
 * Example: ("report.pdf", "1-3, 5") -> "report-pages-1-3-5.pdf"
 */
export function buildExtractedPdfFilename(originalName: string, rangeLabel: string): string {
  const leaf = originalName.split(/[\\/]/).pop() ?? '';
  const withoutExt = leaf.replace(/\.pdf$/i, '');

  const safeName = withoutExt
    .replace(/[^\p{L}\p{M}\p{N}\u200C\u200D._-]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^[.\u200C\u200D-]+|[.\u200C\u200D-]+$/g, '');
  const cleanBase = truncateBaseName(safeName).replace(/-+$/, '');

  const base = /[\p{L}\p{N}]/u.test(cleanBase) ? cleanBase : 'document';

  const cleanRange = buildRangeSlug(rangeLabel);

  if (!cleanRange) {
    return `${base}-extracted.pdf`;
  }

  return `${base}-pages-${cleanRange}.pdf`;
}

/** Formats a byte count, moving up a unit when rounding would print 1,024. */
export function formatFileSize(
  bytes: number,
  localeCode: string,
  units: { b: string; kb: string; mb: string },
): string {
  const fmt = new Intl.NumberFormat(localeCode, { maximumFractionDigits: 1 });
  if (bytes < 1024) return `${fmt.format(bytes)} ${units.b}`;
  const kb = Math.round((bytes / 1024) * 10) / 10;
  if (kb < 1024) return `${fmt.format(kb)} ${units.kb}`;
  return `${fmt.format(bytes / (1024 * 1024))} ${units.mb}`;
}

/**
 * Returns true when a PDF exceeds the recommended browser memory warning threshold.
 */
export function isLargePdfFile(sizeBytes: number): boolean {
  return sizeBytes > LARGE_PDF_BYTES;
}
