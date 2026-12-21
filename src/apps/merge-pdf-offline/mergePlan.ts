export const MAX_FILES = 40;
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const MAX_TOTAL_PAGES = 2000;
export const MAX_PAGE_RANGE_LENGTH = 200;

export const PAGE_SIZE_PRESETS = {
  letter: { width: 612, height: 792 },
  a4: { width: 595.28, height: 841.89 },
} as const;

export const MERGE_MODES = ['append', 'interleave'] as const;
export type MergeMode = (typeof MERGE_MODES)[number];

export const PAGE_SIZE_MODES = ['original', 'letter', 'a4'] as const;
export type PageSizeMode = (typeof PAGE_SIZE_MODES)[number];

export type DemoKind = 'executive' | 'financials' | 'appendix';

export const FILE_PALETTE = [
  '#2563EB', // cobalt blue
  '#0F766E', // deep teal
  '#B45309', // warm amber
  '#7C3AED', // royal violet
  '#BE123C', // crimson
  '#047857', // emerald
  '#1D4ED8', // indigo blue
  '#9A3412', // terracotta
] as const;

export interface PdfQueueItem {
  id: string;
  filename: string;
  pageCount: number;
  sizeBytes: number;
  pageRange: string;
  isDemo: boolean;
  demoKind?: DemoKind;
  colorIndex: number;
}

export interface MergeConfig {
  mode: MergeMode;
  reverseSecondDoc: boolean;
  addBlankBetweenFiles: boolean;
  pageSize: PageSizeMode;
  addPageNumbers: boolean;
  title: string;
  author: string;
  subject: string;
  outputFilename: string;
}

export type PageRangeErrorCode =
  | 'range_too_long'
  | 'invalid_token'
  | 'page_out_of_range'
  | 'empty_selection';

export type PageRangeParseResult =
  | { ok: true; indices: number[]; isDefault: boolean }
  | { ok: false; error: PageRangeErrorCode; token?: string };

export interface PlannedOutputPage {
  outputPageNumber: number;
  kind: 'source' | 'blank';
  sourceId?: string;
  sourceFilename?: string;
  sourceOrderIndex?: number;
  sourcePageNumber?: number;
  sourceColorIndex?: number;
}

export interface OutlineEntry {
  sourceId: string;
  sourceOrderIndex: number;
  title: string;
  startPageIndex: number;
  endPageIndex: number;
  pageCount: number;
  colorIndex: number;
}

export interface FilePlanSummary {
  id: string;
  filename: string;
  orderIndex: number;
  totalPages: number;
  selectedPages: number;
  selectedIndices: number[];
  rangeError: PageRangeErrorCode | null;
  rangeErrorToken?: string;
  isDefaultRange: boolean;
  startOutputPage: number | null;
  endOutputPage: number | null;
  sizeBytes: number;
  colorIndex: number;
}

export type InterleaveNoteCode = 'single_file' | 'extra_files_appended' | null;

export interface MergePlan {
  pages: PlannedOutputPage[];
  blankPagesAdded: number;
  totalSourcePages: number;
  totalSelectedPages: number;
  totalOutputPages: number;
  estimatedBytes: number;
  files: FilePlanSummary[];
  outline: OutlineEntry[];
  hasRangeErrors: boolean;
  exceedsMaxPages: boolean;
  interleaveNote: InterleaveNoteCode;
}

export interface TargetPageDimensions {
  width: number;
  height: number;
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
  needsScale: boolean;
}

export const DEMO_FILE_SPECS: ReadonlyArray<{
  id: string;
  filename: string;
  pageCount: number;
  sizeBytes: number;
  demoKind: DemoKind;
  colorIndex: number;
}> = [
  {
    id: 'demo-executive',
    filename: '01-executive-summary.pdf',
    pageCount: 2,
    sizeBytes: 4200,
    demoKind: 'executive',
    colorIndex: 0,
  },
  {
    id: 'demo-financials',
    filename: '02-q4-financials.pdf',
    pageCount: 3,
    sizeBytes: 6400,
    demoKind: 'financials',
    colorIndex: 1,
  },
  {
    id: 'demo-appendix',
    filename: '03-appendix-notes.pdf',
    pageCount: 1,
    sizeBytes: 2800,
    demoKind: 'appendix',
    colorIndex: 2,
  },
];

const PDF_BASE_OVERHEAD_BYTES = 1400;
const PDF_BLANK_PAGE_BYTES = 450;
const PDF_PAGE_NUMBER_BYTES = 380;
const PDF_RESIZE_WRAPPER_BYTES = 220;

export function createDefaultMergeConfig(): MergeConfig {
  return {
    mode: 'append',
    reverseSecondDoc: true,
    addBlankBetweenFiles: false,
    pageSize: 'original',
    addPageNumbers: false,
    title: '',
    author: '',
    subject: '',
    outputFilename: 'merged-document',
  };
}

export function createDemoQueueItems(prefix = ''): PdfQueueItem[] {
  return DEMO_FILE_SPECS.map((spec) => ({
    id: prefix ? `${prefix}-${spec.id}` : spec.id,
    filename: spec.filename,
    pageCount: spec.pageCount,
    sizeBytes: spec.sizeBytes,
    pageRange: '',
    isDemo: true,
    demoKind: spec.demoKind,
    colorIndex: spec.colorIndex,
  }));
}

export function getFileColor(colorIndex: number): string {
  const len = FILE_PALETTE.length;
  const idx = ((Math.trunc(colorIndex) % len) + len) % len;
  return FILE_PALETTE[idx];
}

export function formatTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match,
  );
}

export function sanitizeOutputBasename(raw: string, fallback = 'merged-document'): string {
  const cleanFallback = fallback.trim() || 'merged-document';
  const stripped = raw
    .trim()
    .replace(/\.pdf$/i, '')
    .replace(/[/\\]+/g, '-')
    .replace(/[<>:"|?*\u0000-\u001f]+/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  if (!stripped) return cleanFallback;
  return stripped.slice(0, 80).replace(/[-.]+$/g, '') || cleanFallback;
}

/**
 * Normalizes text to safe WinAnsi ASCII so pdf-lib standard Helvetica fonts
 * never throw when stamping page-number footers or synthetic document labels.
 */
export function sanitizeWinAnsi(text: string): string {
  return text
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u00D7/g, 'x')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u0110]/g, 'D')
    .replace(/[\u0111]/g, 'd')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

export function isPdfFilename(name: string): boolean {
  return /\.pdf$/i.test(name.trim());
}

/**
 * Checks for the `%PDF-` header signature within the first 1024 bytes,
 * following ISO 32000-1 section 7.5.2.
 */
export function hasPdfMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 5) return false;
  const limit = Math.min(bytes.byteLength - 5, 1024);
  for (let i = 0; i <= limit; i += 1) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

export function parsePageRange(input: string, totalPages: number): PageRangeParseResult {
  const safeTotal = Math.max(0, Math.trunc(totalPages));
  const trimmed = input.trim();

  if (safeTotal === 0) {
    return { ok: false, error: 'empty_selection' };
  }

  if (trimmed.length === 0) {
    return {
      ok: true,
      indices: Array.from({ length: safeTotal }, (_, i) => i),
      isDefault: true,
    };
  }

  if (trimmed.length > MAX_PAGE_RANGE_LENGTH) {
    return { ok: false, error: 'range_too_long' };
  }

  const tokens = trimmed
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  if (tokens.length === 0) {
    return {
      ok: true,
      indices: Array.from({ length: safeTotal }, (_, i) => i),
      isDefault: true,
    };
  }

  const indices: number[] = [];

  for (const rawToken of tokens) {
    const token = rawToken.toLowerCase().replace(/\s+/g, '');

    if (token === 'all') {
      for (let p = 1; p <= safeTotal; p += 1) indices.push(p - 1);
      continue;
    }
    if (token === 'odd') {
      for (let p = 1; p <= safeTotal; p += 2) indices.push(p - 1);
      continue;
    }
    if (token === 'even') {
      for (let p = 2; p <= safeTotal; p += 2) indices.push(p - 1);
      continue;
    }
    if (token === 'reverse' || token === 'rev') {
      for (let p = safeTotal; p >= 1; p -= 1) indices.push(p - 1);
      continue;
    }

    if (/^\d+$/.test(token)) {
      const page = Number(token);
      if (!Number.isSafeInteger(page) || page < 1 || page > safeTotal) {
        return { ok: false, error: 'page_out_of_range', token: rawToken };
      }
      indices.push(page - 1);
      continue;
    }

    const rangeMatch = /^(\d*|start)?-(\d*|end)?$/.exec(token);
    if (rangeMatch) {
      const startPart = rangeMatch[1] ?? '';
      const endPart = rangeMatch[2] ?? '';
      if (startPart === '' && endPart === '') {
        return { ok: false, error: 'invalid_token', token: rawToken };
      }

      const startPage =
        startPart === '' || startPart === 'start' ? 1 : Number(startPart);
      const endPage =
        endPart === '' || endPart === 'end' ? safeTotal : Number(endPart);

      if (
        !Number.isSafeInteger(startPage) ||
        !Number.isSafeInteger(endPage) ||
        startPage < 1 ||
        startPage > safeTotal ||
        endPage < 1 ||
        endPage > safeTotal
      ) {
        return { ok: false, error: 'page_out_of_range', token: rawToken };
      }

      const step = startPage <= endPage ? 1 : -1;
      for (let p = startPage; step > 0 ? p <= endPage : p >= endPage; p += step) {
        indices.push(p - 1);
        if (indices.length > MAX_TOTAL_PAGES) {
          return { ok: false, error: 'range_too_long', token: rawToken };
        }
      }
      continue;
    }

    return { ok: false, error: 'invalid_token', token: rawToken };
  }

  if (indices.length === 0) {
    return { ok: false, error: 'empty_selection' };
  }

  return { ok: true, indices, isDefault: false };
}

export function reorderItems<T>(items: readonly T[], from: number, to: number): T[] {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= items.length ||
    to >= items.length
  ) {
    return items.slice();
  }
  const next = items.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function naturalCompareFilenames(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

export function sortItemsByName<T extends { filename: string }>(
  items: readonly T[],
  direction: 'asc' | 'desc' = 'asc',
): T[] {
  const factor = direction === 'asc' ? 1 : -1;
  return items
    .slice()
    .sort((a, b) => naturalCompareFilenames(a.filename, b.filename) * factor);
}

export function reverseItems<T>(items: readonly T[]): T[] {
  return items.slice().reverse();
}

export function removeItem<T>(items: readonly T[], index: number): T[] {
  if (index < 0 || index >= items.length) return items.slice();
  return items.filter((_, i) => i !== index);
}

export function duplicateItem<T extends { id: string }>(
  items: readonly T[],
  index: number,
  newId: string,
): T[] {
  if (index < 0 || index >= items.length) return items.slice();
  const next = items.slice();
  const copy = { ...next[index], id: newId };
  next.splice(index + 1, 0, copy);
  return next;
}

export function computeTargetPageDimensions(
  srcWidth: number,
  srcHeight: number,
  pageSize: PageSizeMode,
): TargetPageDimensions {
  const safeW = Math.max(1, srcWidth);
  const safeH = Math.max(1, srcHeight);

  if (pageSize === 'original') {
    return {
      width: safeW,
      height: safeH,
      drawX: 0,
      drawY: 0,
      drawW: safeW,
      drawH: safeH,
      needsScale: false,
    };
  }

  const preset = PAGE_SIZE_PRESETS[pageSize];
  const isLandscape = safeW > safeH;
  const targetW = isLandscape ? preset.height : preset.width;
  const targetH = isLandscape ? preset.width : preset.height;

  const scale = Math.min(targetW / safeW, targetH / safeH);
  const drawW = safeW * scale;
  const drawH = safeH * scale;
  const drawX = (targetW - drawW) / 2;
  const drawY = (targetH - drawH) / 2;

  return {
    width: targetW,
    height: targetH,
    drawX,
    drawY,
    drawW,
    drawH,
    needsScale: true,
  };
}

export function computeMergePlan(
  items: readonly PdfQueueItem[],
  config: MergeConfig,
): MergePlan {
  const fileSummaries: FilePlanSummary[] = [];
  let totalSourcePages = 0;
  let totalSelectedPages = 0;
  let hasRangeErrors = false;
  let proportionalSourceBytes = 0;

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const safePages = Math.max(0, Math.trunc(item.pageCount));
    totalSourcePages += safePages;

    const parsed = parsePageRange(item.pageRange, safePages);
    if (!parsed.ok) {
      hasRangeErrors = true;
      fileSummaries.push({
        id: item.id,
        filename: item.filename,
        orderIndex: i,
        totalPages: safePages,
        selectedPages: 0,
        selectedIndices: [],
        rangeError: parsed.error,
        rangeErrorToken: parsed.token,
        isDefaultRange: false,
        startOutputPage: null,
        endOutputPage: null,
        sizeBytes: item.sizeBytes,
        colorIndex: item.colorIndex,
      });
      continue;
    }

    const selectedCount = parsed.indices.length;
    totalSelectedPages += selectedCount;
    if (safePages > 0) {
      proportionalSourceBytes += item.sizeBytes * (selectedCount / safePages);
    }

    fileSummaries.push({
      id: item.id,
      filename: item.filename,
      orderIndex: i,
      totalPages: safePages,
      selectedPages: selectedCount,
      selectedIndices: parsed.indices,
      rangeError: null,
      isDefaultRange: parsed.isDefault,
      startOutputPage: null,
      endOutputPage: null,
      sizeBytes: item.sizeBytes,
      colorIndex: item.colorIndex,
    });
  }

  const activeFiles = fileSummaries.filter((f) => f.selectedPages > 0);
  const pages: PlannedOutputPage[] = [];
  let blankPagesAdded = 0;
  let interleaveNote: InterleaveNoteCode = null;

  const pushSourcePage = (file: FilePlanSummary, zeroBasedPageIdx: number) => {
    pages.push({
      outputPageNumber: pages.length + 1,
      kind: 'source',
      sourceId: file.id,
      sourceFilename: file.filename,
      sourceOrderIndex: file.orderIndex,
      sourcePageNumber: zeroBasedPageIdx + 1,
      sourceColorIndex: file.colorIndex,
    });
  };

  const pushBlankPage = () => {
    blankPagesAdded += 1;
    pages.push({
      outputPageNumber: pages.length + 1,
      kind: 'blank',
    });
  };

  if (config.mode === 'interleave' && activeFiles.length > 0) {
    if (activeFiles.length === 1) {
      interleaveNote = 'single_file';
      const only = activeFiles[0];
      for (const idx of only.selectedIndices) {
        pushSourcePage(only, idx);
      }
    } else {
      const first = activeFiles[0];
      const second = activeFiles[1];
      const firstIndices = first.selectedIndices;
      const secondIndices = config.reverseSecondDoc
        ? second.selectedIndices.slice().reverse()
        : second.selectedIndices;

      const maxLen = Math.max(firstIndices.length, secondIndices.length);
      for (let i = 0; i < maxLen; i += 1) {
        if (i < firstIndices.length) pushSourcePage(first, firstIndices[i]);
        if (i < secondIndices.length) pushSourcePage(second, secondIndices[i]);
      }

      if (activeFiles.length > 2) {
        interleaveNote = 'extra_files_appended';
        for (let f = 2; f < activeFiles.length; f += 1) {
          if (config.addBlankBetweenFiles) pushBlankPage();
          const extra = activeFiles[f];
          for (const idx of extra.selectedIndices) {
            pushSourcePage(extra, idx);
          }
        }
      }
    }
  } else {
    for (let f = 0; f < activeFiles.length; f += 1) {
      if (f > 0 && config.addBlankBetweenFiles) pushBlankPage();
      const file = activeFiles[f];
      for (const idx of file.selectedIndices) {
        pushSourcePage(file, idx);
      }
    }
  }

  // Record exact first & last output page numbers per file and build bookmark outline
  const outline: OutlineEntry[] = [];
  for (const file of activeFiles) {
    let firstOut: number | null = null;
    let lastOut: number | null = null;
    for (const page of pages) {
      if (page.kind === 'source' && page.sourceId === file.id) {
        if (firstOut === null) firstOut = page.outputPageNumber;
        lastOut = page.outputPageNumber;
      }
    }
    file.startOutputPage = firstOut;
    file.endOutputPage = lastOut;
    if (firstOut !== null && lastOut !== null) {
      outline.push({
        sourceId: file.id,
        sourceOrderIndex: file.orderIndex,
        title: file.filename.replace(/\.pdf$/i, ''),
        startPageIndex: firstOut - 1,
        endPageIndex: lastOut - 1,
        pageCount: file.selectedPages,
        colorIndex: file.colorIndex,
      });
    }
  }

  const totalOutputPages = pages.length;
  const exceedsMaxPages = totalOutputPages > MAX_TOTAL_PAGES;

  const estimatedBytes =
    totalOutputPages === 0
      ? 0
      : Math.round(
          PDF_BASE_OVERHEAD_BYTES +
            proportionalSourceBytes +
            blankPagesAdded * PDF_BLANK_PAGE_BYTES +
            (config.addPageNumbers ? totalOutputPages * PDF_PAGE_NUMBER_BYTES : 0) +
            (config.pageSize !== 'original' ? activeFiles.length * PDF_RESIZE_WRAPPER_BYTES : 0),
        );

  return {
    pages,
    blankPagesAdded,
    totalSourcePages,
    totalSelectedPages,
    totalOutputPages,
    estimatedBytes,
    files: fileSummaries,
    outline,
    hasRangeErrors,
    exceedsMaxPages,
    interleaveNote,
  };
}
