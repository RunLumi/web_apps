export type SplitMode = 'ranges' | 'everyN' | 'burst' | 'half';

export type FilenamePattern = 'partRange' | 'range' | 'part' | 'page';

export type SplitGroup = {
  index: number;
  label: string;
  pages: number[];
  rangeText: string;
  pageCount: number;
  filename: string;
  colorIndex: number;
};

export type SplitPlanErrorCode =
  | 'emptyInput'
  | 'invalidSyntax'
  | 'outOfRange'
  | 'invalidStep'
  | 'invalidBreak'
  | 'tooManyPages'
  | 'tooManyOutputs'
  | 'noPages';

export type SplitPlanError = {
  code: SplitPlanErrorCode;
  token?: string;
  page?: number;
  totalPages?: number;
  max?: number;
};

export type SplitPlanStats = {
  totalSourcePages: number;
  totalOutputFiles: number;
  totalOutputPages: number;
  uniqueSourcePagesUsed: number;
  duplicatedPages: number;
  omittedPages: number;
  coverageFraction: number;
  minPagesPerFile: number;
  maxPagesPerFile: number;
};

export type SplitPlanSuccess = {
  ok: true;
  groups: SplitGroup[];
  stats: SplitPlanStats;
  /** 1-based page index -> list of 0-based group indices containing that page */
  pageAssignments: number[][];
};

export type SplitPlanFailure = {
  ok: false;
  error: SplitPlanError;
};

export type SplitPlanResult = SplitPlanSuccess | SplitPlanFailure;

export type BuildSplitPlanOptions = {
  mode: SplitMode;
  totalPages: number;
  rangesInput?: string;
  everyN?: number;
  splitAfterPage?: number;
  baseName?: string;
  filenamePattern?: FilenamePattern;
};

export type ZipEntryInput = {
  name: string;
  data: Uint8Array;
  modified?: Date;
};

export const MAX_OUTPUT_FILES = 500;
export const MAX_TOTAL_OUTPUT_PAGES = 10_000;
export const MAX_EVERY_N = 10_000;
export const LARGE_PDF_BYTES = 50 * 1024 * 1024;
export const PALETTE_SIZE = 8;

const textEncoder = new TextEncoder();

export function isLargePdfFile(byteLength: number): boolean {
  return byteLength > LARGE_PDF_BYTES;
}

export function normalizeDashes(input: string): string {
  return input.replace(/[\u2012\u2013\u2014\u2015\u2212]/g, '-');
}

export function sanitizeFilenameStem(rawName: string): string {
  const withoutExt = rawName.trim().replace(/\.pdf$/i, '');
  const cleaned = withoutExt
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  const truncated = cleaned.slice(0, 80).replace(/[-.]+$/g, '');
  return truncated || 'document';
}

export function formatCompactRanges(pages: readonly number[]): string {
  if (pages.length === 0) return '';

  const segments: string[] = [];
  let i = 0;

  while (i < pages.length) {
    const start = pages[i];
    let end = start;
    let direction: 0 | 1 | -1 = 0;

    while (i + 1 < pages.length) {
      const next = pages[i + 1];
      const delta = next - end;
      if (direction === 0) {
        if (delta === 1 || delta === -1) {
          direction = delta;
          end = next;
          i += 1;
        } else {
          break;
        }
      } else if (delta === direction) {
        end = next;
        i += 1;
      } else {
        break;
      }
    }

    if (start === end) {
      segments.push(String(start));
    } else if (Math.abs(end - start) === 1 && direction !== 0) {
      segments.push(String(start), String(end));
    } else {
      segments.push(`${start}-${end}`);
    }
    i += 1;
  }

  return segments.join(', ');
}

function toFilenameRangeSlug(rangeText: string): string {
  const slug = rangeText
    .replace(/,\s*/g, '_')
    .replace(/[^0-9A-Za-z_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '');
  return (slug || 'pages').slice(0, 48).replace(/[-_]+$/g, '') || 'pages';
}

function padPartNumber(index1Based: number, totalGroups: number): string {
  const width = Math.max(2, String(Math.max(1, totalGroups)).length);
  return String(index1Based).padStart(width, '0');
}

export function deduplicateFilenames(names: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((raw) => {
    const key = raw.toLowerCase();
    const count = seen.get(key) ?? 0;
    if (count === 0) {
      seen.set(key, 1);
      return raw;
    }

    let suffix = count + 1;
    const dotIndex = raw.lastIndexOf('.');
    const stem = dotIndex > 0 ? raw.slice(0, dotIndex) : raw;
    const ext = dotIndex > 0 ? raw.slice(dotIndex) : '';
    let candidate = `${stem}-${suffix}${ext}`;
    while (seen.has(candidate.toLowerCase())) {
      suffix += 1;
      candidate = `${stem}-${suffix}${ext}`;
    }
    seen.set(key, suffix);
    seen.set(candidate.toLowerCase(), 1);
    return candidate;
  });
}

export function buildSplitFilename(
  baseStem: string,
  pattern: FilenamePattern,
  index1Based: number,
  totalGroups: number,
  pages: readonly number[],
  rangeText: string,
): string {
  const stem = sanitizeFilenameStem(baseStem);
  const part = padPartNumber(index1Based, totalGroups);
  const slug = toFilenameRangeSlug(rangeText);

  if (pattern === 'part') {
    return `${stem}-part-${part}.pdf`;
  }
  if (pattern === 'range') {
    return `${stem}-p${slug}.pdf`;
  }
  if (pattern === 'page') {
    if (pages.length === 1) {
      const pageWidth = Math.max(2, String(Math.max(1, totalGroups)).length);
      const pageStr = String(pages[0]).padStart(pageWidth, '0');
      return `${stem}-page-${pageStr}.pdf`;
    }
    const first = pages[0];
    const last = pages[pages.length - 1];
    return `${stem}-p${first}-${last}.pdf`;
  }
  return `${stem}-part-${part}-p${slug}.pdf`;
}

function resolveEndpoint(
  rawToken: string,
  totalPages: number,
): { ok: true; page: number } | { ok: false; error: SplitPlanError } {
  const token = rawToken.trim().toLowerCase();
  if (!token) {
    return { ok: false, error: { code: 'invalidSyntax', token: rawToken } };
  }
  if (token === 'first') return { ok: true, page: 1 };
  if (token === 'last' || token === 'end') return { ok: true, page: totalPages };
  if (!/^\d+$/.test(token)) {
    return { ok: false, error: { code: 'invalidSyntax', token: rawToken } };
  }
  const page = Number(token);
  if (!Number.isSafeInteger(page) || page < 1 || page > totalPages) {
    return {
      ok: false,
      error: { code: 'outOfRange', page, totalPages, token: rawToken },
    };
  }
  return { ok: true, page };
}

function parseSingleTokenToPages(
  rawToken: string,
  totalPages: number,
): { ok: true; pages: number[] } | { ok: false; error: SplitPlanError } {
  const token = normalizeDashes(rawToken).trim();
  if (!token) {
    return { ok: false, error: { code: 'invalidSyntax', token: rawToken } };
  }

  const lower = token.toLowerCase();
  if (lower === 'all') {
    return { ok: true, pages: Array.from({ length: totalPages }, (_, i) => i + 1) };
  }
  if (lower === 'odd') {
    const pages: number[] = [];
    for (let p = 1; p <= totalPages; p += 2) pages.push(p);
    return { ok: true, pages };
  }
  if (lower === 'even') {
    const pages: number[] = [];
    for (let p = 2; p <= totalPages; p += 2) pages.push(p);
    return { ok: true, pages };
  }
  if (lower === 'first') {
    return { ok: true, pages: [1] };
  }
  if (lower === 'last' || lower === 'end') {
    return { ok: true, pages: [totalPages] };
  }

  if (token.includes('-')) {
    const parts = token.split('-');
    if (parts.length !== 2) {
      return { ok: false, error: { code: 'invalidSyntax', token } };
    }
    const leftRaw = parts[0].trim();
    const rightRaw = parts[1].trim();
    if (!leftRaw && !rightRaw) {
      return { ok: false, error: { code: 'invalidSyntax', token } };
    }

    const startRes = leftRaw
      ? resolveEndpoint(leftRaw, totalPages)
      : ({ ok: true, page: 1 } as const);
    if (!startRes.ok) return startRes;

    const endRes = rightRaw
      ? resolveEndpoint(rightRaw, totalPages)
      : ({ ok: true, page: totalPages } as const);
    if (!endRes.ok) return endRes;

    const pages: number[] = [];
    const step = startRes.page <= endRes.page ? 1 : -1;
    const rangeLen = Math.abs(endRes.page - startRes.page) + 1;
    if (rangeLen > MAX_TOTAL_OUTPUT_PAGES) {
      return { ok: false, error: { code: 'tooManyPages', max: MAX_TOTAL_OUTPUT_PAGES } };
    }
    for (let p = startRes.page; step > 0 ? p <= endRes.page : p >= endRes.page; p += step) {
      pages.push(p);
    }
    return { ok: true, pages };
  }

  const single = resolveEndpoint(token, totalPages);
  if (!single.ok) return single;
  return { ok: true, pages: [single.page] };
}

/**
 * Parses custom split range expressions into groups of 1-based page numbers.
 * - With semicolons (`1-2, 5; 3-4, 6`): each semicolon segment forms one output PDF.
 * - Without semicolons (`1-3, 4-6, 7-end`): each comma item forms one output PDF.
 */
export function parseRangeGroups(
  input: string,
  totalPages: number,
): { ok: true; rawGroups: number[][] } | { ok: false; error: SplitPlanError } {
  const normalized = normalizeDashes(input).trim();
  if (!normalized) {
    return { ok: false, error: { code: 'emptyInput' } };
  }

  const usesSemicolon = normalized.includes(';');
  const rawSegments = usesSemicolon ? normalized.split(';') : normalized.split(',');

  const rawGroups: number[][] = [];
  let totalOutputPages = 0;

  for (const segment of rawSegments) {
    const trimmedSegment = segment.trim();
    if (!trimmedSegment) {
      return { ok: false, error: { code: 'invalidSyntax', token: usesSemicolon ? ';' : ',' } };
    }

    const tokens = usesSemicolon ? trimmedSegment.split(',') : [trimmedSegment];
    const groupPages: number[] = [];

    for (const token of tokens) {
      const trimmedToken = token.trim();
      if (!trimmedToken) {
        return { ok: false, error: { code: 'invalidSyntax', token: ',' } };
      }

      const parsed = parseSingleTokenToPages(trimmedToken, totalPages);
      if (!parsed.ok) return parsed;

      if (parsed.pages.length === 0) {
        return { ok: false, error: { code: 'noPages', token: trimmedToken } };
      }

      totalOutputPages += parsed.pages.length;
      if (totalOutputPages > MAX_TOTAL_OUTPUT_PAGES) {
        return { ok: false, error: { code: 'tooManyPages', max: MAX_TOTAL_OUTPUT_PAGES } };
      }

      groupPages.push(...parsed.pages);
    }

    if (groupPages.length === 0) {
      return { ok: false, error: { code: 'noPages' } };
    }

    rawGroups.push(groupPages);
    if (rawGroups.length > MAX_OUTPUT_FILES) {
      return { ok: false, error: { code: 'tooManyOutputs', max: MAX_OUTPUT_FILES } };
    }
  }

  if (rawGroups.length === 0) {
    return { ok: false, error: { code: 'emptyInput' } };
  }

  return { ok: true, rawGroups };
}

export function buildSplitPlan(options: BuildSplitPlanOptions): SplitPlanResult {
  const {
    mode,
    totalPages,
    rangesInput = '',
    everyN = 1,
    splitAfterPage,
    baseName = 'document.pdf',
    filenamePattern = 'partRange',
  } = options;

  if (!Number.isInteger(totalPages) || totalPages < 1) {
    return { ok: false, error: { code: 'noPages' } };
  }

  let rawGroups: number[][] = [];

  if (mode === 'ranges') {
    const parsed = parseRangeGroups(rangesInput, totalPages);
    if (!parsed.ok) return parsed;
    rawGroups = parsed.rawGroups;
  } else if (mode === 'everyN') {
    if (!Number.isInteger(everyN) || everyN < 1 || everyN > MAX_EVERY_N) {
      return { ok: false, error: { code: 'invalidStep', max: MAX_EVERY_N } };
    }
    const count = Math.ceil(totalPages / everyN);
    if (count > MAX_OUTPUT_FILES) {
      return { ok: false, error: { code: 'tooManyOutputs', max: MAX_OUTPUT_FILES } };
    }
    for (let start = 1; start <= totalPages; start += everyN) {
      const end = Math.min(totalPages, start + everyN - 1);
      const group: number[] = [];
      for (let p = start; p <= end; p += 1) group.push(p);
      rawGroups.push(group);
    }
  } else if (mode === 'burst') {
    if (totalPages > MAX_OUTPUT_FILES) {
      return { ok: false, error: { code: 'tooManyOutputs', max: MAX_OUTPUT_FILES } };
    }
    for (let p = 1; p <= totalPages; p += 1) {
      rawGroups.push([p]);
    }
  } else {
    // mode === 'half'
    if (totalPages < 2) {
      return { ok: false, error: { code: 'invalidBreak', totalPages } };
    }
    const breakPage =
      splitAfterPage === undefined ? Math.ceil(totalPages / 2) : splitAfterPage;
    if (!Number.isInteger(breakPage) || breakPage < 1 || breakPage >= totalPages) {
      return { ok: false, error: { code: 'invalidBreak', page: breakPage, totalPages } };
    }
    const first: number[] = [];
    for (let p = 1; p <= breakPage; p += 1) first.push(p);
    const second: number[] = [];
    for (let p = breakPage + 1; p <= totalPages; p += 1) second.push(p);
    rawGroups = [first, second];
  }

  if (rawGroups.length === 0) {
    return { ok: false, error: { code: 'noPages' } };
  }

  const totalGroups = rawGroups.length;
  const stem = sanitizeFilenameStem(baseName);
  const rawFilenames = rawGroups.map((pages, idx) => {
    const rangeText = formatCompactRanges(pages);
    return buildSplitFilename(stem, filenamePattern, idx + 1, totalGroups, pages, rangeText);
  });
  const uniqueFilenames = deduplicateFilenames(rawFilenames);

  const pageAssignments: number[][] = Array.from({ length: totalPages + 1 }, () => []);
  let totalOutputPages = 0;
  let minPagesPerFile = Infinity;
  let maxPagesPerFile = 0;

  const groups: SplitGroup[] = rawGroups.map((pages, idx) => {
    const rangeText = formatCompactRanges(pages);
    totalOutputPages += pages.length;
    if (pages.length < minPagesPerFile) minPagesPerFile = pages.length;
    if (pages.length > maxPagesPerFile) maxPagesPerFile = pages.length;

    for (const page of pages) {
      pageAssignments[page].push(idx);
    }

    return {
      index: idx,
      label: `#${idx + 1}`,
      pages,
      rangeText,
      pageCount: pages.length,
      filename: uniqueFilenames[idx],
      colorIndex: idx % PALETTE_SIZE,
    };
  });

  let uniqueSourcePagesUsed = 0;
  let omittedPages = 0;
  for (let p = 1; p <= totalPages; p += 1) {
    if (pageAssignments[p].length > 0) {
      uniqueSourcePagesUsed += 1;
    } else {
      omittedPages += 1;
    }
  }

  const duplicatedPages = totalOutputPages - uniqueSourcePagesUsed;
  const stats: SplitPlanStats = {
    totalSourcePages: totalPages,
    totalOutputFiles: groups.length,
    totalOutputPages,
    uniqueSourcePagesUsed,
    duplicatedPages,
    omittedPages,
    coverageFraction: totalPages > 0 ? uniqueSourcePagesUsed / totalPages : 0,
    minPagesPerFile: minPagesPerFile === Infinity ? 0 : minPagesPerFile,
    maxPagesPerFile,
  };

  return {
    ok: true,
    groups,
    stats,
    pageAssignments,
  };
}

export function buildZipArchiveName(baseName: string, fileCount: number): string {
  const stem = sanitizeFilenameStem(baseName);
  return `${stem}-split-${fileCount}-files.zip`;
}

export function buildDefaultRangeExpression(totalPages: number): string {
  if (totalPages <= 1) return '1';
  if (totalPages === 2) return '1, 2';
  const mid = Math.ceil(totalPages / 2);
  if (totalPages <= 5) return `1-${mid}, ${mid + 1}-${totalPages}`;
  const third = Math.ceil(totalPages / 3);
  const twoThirds = Math.min(totalPages - 1, third * 2);
  return `1-${third}, ${third + 1}-${twoThirds}, ${twoThirds + 1}-end`;
}

export function formatPlanSummaryText(groups: readonly SplitGroup[]): string {
  return groups
    .map((group) => `${group.filename} (${group.rangeText} | ${group.pageCount}p)`)
    .join('\n');
}

// ---------------------------------------------------------------------------
// Pure-TypeScript IEEE 802.3 CRC-32 & Method-0 Stored ZIP Bundler
// ---------------------------------------------------------------------------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.min(2107, Math.max(1980, date.getFullYear()));
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { dosTime, dosDate };
}

function sanitizeZipEntryName(rawName: string): string {
  const cleaned = rawName
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\.\.\//g, '')
    .replace(/[\u0000-\u001f]+/g, '');
  return cleaned || 'file.pdf';
}

/**
 * Creates a standard PKZIP archive using method 0 (STORE, no compression).
 * Ideal for already-compressed PDF bytes and requires zero external dependencies.
 */
export function buildStoredZip(entries: readonly ZipEntryInput[]): Uint8Array {
  const safeNames = deduplicateFilenames(entries.map((entry) => sanitizeZipEntryName(entry.name)));
  const prepared = entries.map((entry, idx) => {
    const nameBytes = textEncoder.encode(safeNames[idx]);
    const data = entry.data;
    const checksum = crc32(data);
    const { dosTime, dosDate } = toDosTimeDate(entry.modified ?? new Date(2026, 0, 1, 0, 0, 0));
    return {
      nameBytes,
      data,
      checksum,
      dosTime,
      dosDate,
    };
  });

  let localSectionSize = 0;
  let centralSectionSize = 0;

  for (const item of prepared) {
    localSectionSize += 30 + item.nameBytes.length + item.data.length;
    centralSectionSize += 46 + item.nameBytes.length;
  }

  const totalSize = localSectionSize + centralSectionSize + 22;
  const output = new Uint8Array(totalSize);
  const view = new DataView(output.buffer);

  const offsets: number[] = [];
  let cursor = 0;

  // 1. Local file headers + raw file data
  for (const item of prepared) {
    offsets.push(cursor);
    view.setUint32(cursor, 0x04034b50, true); // Local file header signature
    view.setUint16(cursor + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(cursor + 6, 0x0800, true); // General purpose bit flag (UTF-8)
    view.setUint16(cursor + 8, 0, true); // Compression method (0 = STORE)
    view.setUint16(cursor + 10, item.dosTime, true);
    view.setUint16(cursor + 12, item.dosDate, true);
    view.setUint32(cursor + 14, item.checksum, true);
    view.setUint32(cursor + 18, item.data.length, true); // Compressed size
    view.setUint32(cursor + 22, item.data.length, true); // Uncompressed size
    view.setUint16(cursor + 26, item.nameBytes.length, true);
    view.setUint16(cursor + 28, 0, true); // Extra field length
    cursor += 30;

    output.set(item.nameBytes, cursor);
    cursor += item.nameBytes.length;

    output.set(item.data, cursor);
    cursor += item.data.length;
  }

  // 2. Central directory headers
  const centralDirOffset = cursor;
  for (let i = 0; i < prepared.length; i += 1) {
    const item = prepared[i];
    view.setUint32(cursor, 0x02014b50, true); // Central directory signature
    view.setUint16(cursor + 4, 20, true); // Version made by
    view.setUint16(cursor + 6, 20, true); // Version needed to extract
    view.setUint16(cursor + 8, 0x0800, true); // General purpose bit flag (UTF-8)
    view.setUint16(cursor + 10, 0, true); // Compression method (0 = STORE)
    view.setUint16(cursor + 12, item.dosTime, true);
    view.setUint16(cursor + 14, item.dosDate, true);
    view.setUint32(cursor + 16, item.checksum, true);
    view.setUint32(cursor + 20, item.data.length, true);
    view.setUint32(cursor + 24, item.data.length, true);
    view.setUint16(cursor + 28, item.nameBytes.length, true);
    view.setUint16(cursor + 30, 0, true); // Extra field length
    view.setUint16(cursor + 32, 0, true); // File comment length
    view.setUint16(cursor + 34, 0, true); // Disk number start
    view.setUint16(cursor + 36, 0, true); // Internal file attributes
    view.setUint32(cursor + 38, 0, true); // External file attributes
    view.setUint32(cursor + 42, offsets[i], true); // Relative offset of local header
    cursor += 46;

    output.set(item.nameBytes, cursor);
    cursor += item.nameBytes.length;
  }

  // 3. End of central directory record (EOCD)
  view.setUint32(cursor, 0x06054b50, true); // EOCD signature
  view.setUint16(cursor + 4, 0, true); // Disk number
  view.setUint16(cursor + 6, 0, true); // Disk with central dir
  view.setUint16(cursor + 8, prepared.length, true); // Entries on this disk
  view.setUint16(cursor + 10, prepared.length, true); // Total entries
  view.setUint32(cursor + 12, centralSectionSize, true); // Central dir size
  view.setUint32(cursor + 16, centralDirOffset, true); // Central dir offset
  view.setUint16(cursor + 20, 0, true); // Comment length

  return output;
}
