export type Alignment = 'left' | 'center' | 'right';
export type ExportFormat = 'pretty' | 'compact' | 'box' | 'html' | 'csv' | 'tsv' | 'json';
export type ImportFormat = 'auto' | 'markdown' | 'tsv' | 'csv' | 'json';
export type DetectedFormat = 'markdown' | 'tsv' | 'csv' | 'json';
export type SortDirection = 'asc' | 'desc';
export type SortMode = 'auto' | 'text' | 'numeric';
export type BoxStyle = 'unicode' | 'ascii';

export type TableData = {
  rows: string[][];
  alignments: Alignment[];
  hasHeader: boolean;
};

export type FormatOptions = {
  escapePipes?: boolean;
  convertNewlines?: boolean;
  trimCells?: boolean;
  boxStyle?: BoxStyle;
  indentJson?: boolean;
  prettyHtml?: boolean;
  csvDelimiter?: ',' | '\t';
};

export type TableStats = {
  rows: number;
  dataRows: number;
  cols: number;
  cells: number;
  chars: number;
  emptyRows: number;
  maxColWidth: number;
};

export type ParseErrorCode =
  | 'empty'
  | 'tooLarge'
  | 'tooManyRows'
  | 'tooManyCols'
  | 'invalidJson'
  | 'invalidTable';

export type ParseResult =
  | { ok: true; table: TableData; detected: DetectedFormat }
  | { ok: false; error: ParseErrorCode };

export const MAX_ROWS = 500;
export const MAX_COLS = 50;
export const MAX_IMPORT_CHARS = 500_000;
export const MAX_CELL_CHARS = 10_000;

const COMBINING_MARK_RE = /^\p{Mark}$/u;
const EXTENDED_PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;
const EMOJI_PRESENTATION_RE = /\p{Emoji_Presentation}/u;
const REGIONAL_INDICATOR_RE = /^[\u{1F1E6}-\u{1F1FF}]{2}$/u;
const SEPARATOR_CELL_RE = /^:?-{1,}:?$/;

function isZeroWidthCodePoint(cp: number): boolean {
  return (
    cp <= 0x1f ||
    (cp >= 0x7f && cp <= 0x9f) ||
    cp === 0x00ad ||
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0x200b && cp <= 0x200f) ||
    (cp >= 0x202a && cp <= 0x202e) ||
    (cp >= 0x2060 && cp <= 0x206f) ||
    (cp >= 0xfe00 && cp <= 0xfe0f) ||
    cp === 0xfeff ||
    (cp >= 0x1f3fb && cp <= 0x1f3ff) ||
    (cp >= 0xe0100 && cp <= 0xe01ef)
  );
}

function isWideCodePoint(cp: number): boolean {
  return (
    (cp >= 0x1100 && cp <= 0x115f) ||
    cp === 0x2329 ||
    cp === 0x232a ||
    (cp >= 0x2e80 && cp <= 0x303e) ||
    (cp >= 0x3040 && cp <= 0x3247) ||
    (cp >= 0x3250 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0xa4cf) ||
    (cp >= 0xa960 && cp <= 0xa97f) ||
    (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xfe10 && cp <= 0xfe19) ||
    (cp >= 0xfe30 && cp <= 0xfe6f) ||
    (cp >= 0xff00 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x1f000 && cp <= 0x1faff) ||
    (cp >= 0x20000 && cp <= 0x2fffd) ||
    (cp >= 0x30000 && cp <= 0x3fffd)
  );
}

let cachedSegmenter: Intl.Segmenter | null | undefined;

function getGraphemes(text: string): string[] {
  if (cachedSegmenter === undefined) {
    cachedSegmenter =
      typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
        ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
        : null;
  }
  if (cachedSegmenter) {
    const out: string[] = [];
    for (const part of cachedSegmenter.segment(text)) {
      out.push(part.segment);
    }
    return out;
  }
  return Array.from(text);
}

/**
 * Calculates monospace display width of a string, treating CJK ideographs,
 * fullwidth characters, and emoji grapheme clusters as width 2, and combining
 * marks, variation selectors, and control characters as width 0.
 */
export function displayWidth(text: string): number {
  if (!text) return 0;
  let width = 0;
  for (const grapheme of getGraphemes(text)) {
    if (grapheme.length === 1) {
      const cp = grapheme.codePointAt(0)!;
      if (isZeroWidthCodePoint(cp) || COMBINING_MARK_RE.test(grapheme)) continue;
      width += isWideCodePoint(cp) || EMOJI_PRESENTATION_RE.test(grapheme) ? 2 : 1;
      continue;
    }

    if (REGIONAL_INDICATOR_RE.test(grapheme)) {
      width += 2;
      continue;
    }

    if (grapheme.includes('\u200d') || EXTENDED_PICTOGRAPHIC_RE.test(grapheme)) {
      // Handle text-presentation characters followed by VS15 (U+FE0E) as width 1.
      if (grapheme.includes('\ufe0e') && !grapheme.includes('\u200d')) {
        const firstCp = grapheme.codePointAt(0)!;
        width += isWideCodePoint(firstCp) ? 2 : 1;
      } else {
        width += 2;
      }
      continue;
    }

    // Multi-codepoint base + combining marks (e.g., Vietnamese NFC/NFD letters).
    let baseWidth = 0;
    for (const ch of grapheme) {
      const cp = ch.codePointAt(0)!;
      if (isZeroWidthCodePoint(cp) || COMBINING_MARK_RE.test(ch)) continue;
      baseWidth += isWideCodePoint(cp) ? 2 : 1;
    }
    width += baseWidth;
  }
  return width;
}

export function padCell(text: string, targetWidth: number, alignment: Alignment): string {
  const pad = Math.max(0, targetWidth - displayWidth(text));
  if (pad === 0) return text;
  if (alignment === 'right') return ' '.repeat(pad) + text;
  if (alignment === 'center') {
    const leftPad = Math.floor(pad / 2);
    const rightPad = pad - leftPad;
    return ' '.repeat(leftPad) + text + ' '.repeat(rightPad);
  }
  return text + ' '.repeat(pad);
}

/**
 * Escapes unescaped pipe characters as `\|` without double-escaping existing `\|`.
 */
export function escapeMarkdownPipes(text: string): string {
  let out = '';
  let backslashes = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\') {
      backslashes++;
      out += ch;
    } else if (ch === '|') {
      if (backslashes % 2 === 0) {
        out += '\\|';
      } else {
        out += '|';
      }
      backslashes = 0;
    } else {
      backslashes = 0;
      out += ch;
    }
  }
  return out;
}

/**
 * Unescapes `\|` back to `|` for visual grid editing.
 */
export function unescapeMarkdownPipes(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\' && text[i + 1] === '|') {
      out += '|';
      i++;
    } else {
      out += text[i];
    }
  }
  return out;
}

export function sanitizeMarkdownCell(value: string, options: FormatOptions = {}): string {
  const escapePipes = options.escapePipes !== false;
  const convertNewlines = options.convertNewlines !== false;
  const trimCells = options.trimCells !== false;

  let text = value.replace(/\r\n?/g, '\n');
  if (trimCells) {
    text = text.trim();
  }
  if (convertNewlines) {
    text = text.replace(/\n/g, '<br>');
  } else {
    text = text.replace(/\n/g, ' ');
  }
  if (escapePipes) {
    text = escapeMarkdownPipes(text);
  }
  return text;
}

export function normalizeTable(table: TableData): TableData {
  const colCount = Math.max(
    1,
    table.alignments.length,
    ...table.rows.map((row) => row.length),
  );
  const rows =
    table.rows.length > 0
      ? table.rows.map((row) => {
          const next = row.slice(0, colCount).map((cell) => String(cell ?? '').slice(0, MAX_CELL_CHARS));
          while (next.length < colCount) next.push('');
          return next;
        })
      : [Array.from({ length: colCount }, () => '')];

  const alignments: Alignment[] = Array.from(
    { length: colCount },
    (_, i) => table.alignments[i] ?? 'left',
  );

  return {
    rows,
    alignments,
    hasHeader: Boolean(table.hasHeader),
  };
}

export function createEmptyTable(rows = 3, cols = 3, hasHeader = true): TableData {
  const safeRows = Math.max(1, Math.min(MAX_ROWS, rows));
  const safeCols = Math.max(1, Math.min(MAX_COLS, cols));
  return {
    rows: Array.from({ length: safeRows }, () => Array.from({ length: safeCols }, () => '')),
    alignments: Array.from({ length: safeCols }, () => 'left' as Alignment),
    hasHeader,
  };
}

export function cycleAlignment(alignment: Alignment): Alignment {
  if (alignment === 'left') return 'center';
  if (alignment === 'center') return 'right';
  return 'left';
}

export function setCell(table: TableData, rowIdx: number, colIdx: number, value: string): TableData {
  const norm = normalizeTable(table);
  if (rowIdx < 0 || rowIdx >= norm.rows.length) return norm;
  if (colIdx < 0 || colIdx >= norm.alignments.length) return norm;
  const rows = norm.rows.map((row, r) =>
    r === rowIdx ? row.map((cell, c) => (c === colIdx ? value.slice(0, MAX_CELL_CHARS) : cell)) : row,
  );
  return { ...norm, rows };
}

export function setAlignment(table: TableData, colIdx: number, alignment: Alignment): TableData {
  const norm = normalizeTable(table);
  if (colIdx < 0 || colIdx >= norm.alignments.length) return norm;
  const alignments = norm.alignments.map((a, i) => (i === colIdx ? alignment : a));
  return { ...norm, alignments };
}

export function addRow(table: TableData, atIndex?: number): TableData {
  const norm = normalizeTable(table);
  if (norm.rows.length >= MAX_ROWS) return norm;
  const colCount = norm.alignments.length;
  const emptyRow = Array.from({ length: colCount }, () => '');
  const idx =
    atIndex === undefined ? norm.rows.length : Math.max(0, Math.min(norm.rows.length, atIndex));
  const rows = [...norm.rows.slice(0, idx), emptyRow, ...norm.rows.slice(idx)];
  return { ...norm, rows };
}

export function removeRow(table: TableData, rowIdx: number): TableData {
  const norm = normalizeTable(table);
  if (norm.rows.length <= 1 || rowIdx < 0 || rowIdx >= norm.rows.length) return norm;
  const rows = norm.rows.filter((_, idx) => idx !== rowIdx);
  return { ...norm, rows };
}

export function moveRow(table: TableData, fromIdx: number, toIdx: number): TableData {
  const norm = normalizeTable(table);
  if (
    fromIdx < 0 ||
    fromIdx >= norm.rows.length ||
    toIdx < 0 ||
    toIdx >= norm.rows.length ||
    fromIdx === toIdx
  ) {
    return norm;
  }
  const rows = norm.rows.slice();
  const [moved] = rows.splice(fromIdx, 1);
  rows.splice(toIdx, 0, moved);
  return { ...norm, rows };
}

export function addColumn(table: TableData, atIndex?: number): TableData {
  const norm = normalizeTable(table);
  const colCount = norm.alignments.length;
  if (colCount >= MAX_COLS) return norm;
  const idx = atIndex === undefined ? colCount : Math.max(0, Math.min(colCount, atIndex));
  const rows = norm.rows.map((row) => [...row.slice(0, idx), '', ...row.slice(idx)]);
  const alignments: Alignment[] = [
    ...norm.alignments.slice(0, idx),
    'left',
    ...norm.alignments.slice(idx),
  ];
  return { ...norm, rows, alignments };
}

export function removeColumn(table: TableData, colIdx: number): TableData {
  const norm = normalizeTable(table);
  if (norm.alignments.length <= 1 || colIdx < 0 || colIdx >= norm.alignments.length) return norm;
  const rows = norm.rows.map((row) => row.filter((_, idx) => idx !== colIdx));
  const alignments = norm.alignments.filter((_, idx) => idx !== colIdx);
  return { ...norm, rows, alignments };
}

export function moveColumn(table: TableData, fromIdx: number, toIdx: number): TableData {
  const norm = normalizeTable(table);
  const colCount = norm.alignments.length;
  if (
    fromIdx < 0 ||
    fromIdx >= colCount ||
    toIdx < 0 ||
    toIdx >= colCount ||
    fromIdx === toIdx
  ) {
    return norm;
  }
  const alignments = norm.alignments.slice();
  const [movedAlign] = alignments.splice(fromIdx, 1);
  alignments.splice(toIdx, 0, movedAlign);

  const rows = norm.rows.map((row) => {
    const next = row.slice();
    const [movedCell] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, movedCell);
    return next;
  });

  return { ...norm, rows, alignments };
}

export function transposeTable(table: TableData): TableData {
  const norm = normalizeTable(table);
  const oldRows = norm.rows.length;
  const oldCols = norm.alignments.length;
  if (oldCols > MAX_ROWS || oldRows > MAX_COLS) return norm;
  const rows = Array.from({ length: oldCols }, (_, c) =>
    Array.from({ length: oldRows }, (_, r) => norm.rows[r][c]),
  );
  const alignments: Alignment[] = Array.from(
    { length: oldRows },
    (_, i) => norm.alignments[i] ?? 'left',
  );
  return {
    rows,
    alignments,
    hasHeader: norm.hasHeader,
  };
}

export function clearEmptyRows(table: TableData): TableData {
  const norm = normalizeTable(table);
  const header = norm.hasHeader ? [norm.rows[0]] : [];
  const body = norm.hasHeader ? norm.rows.slice(1) : norm.rows;
  const kept = body.filter((row) => row.some((cell) => cell.trim().length > 0));
  const combined = [...header, ...kept];
  if (combined.length === 0) {
    return {
      ...norm,
      rows: [Array.from({ length: norm.alignments.length }, () => '')],
    };
  }
  return { ...norm, rows: combined };
}

function parseNumericValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const cleaned = trimmed
    .replace(/[$€£¥₫,\s]/g, '')
    .replace(/%$/, '')
    .replace(/^\((.*)\)$/, '-$1');
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function sortByColumn(
  table: TableData,
  colIdx: number,
  direction: SortDirection = 'asc',
  mode: SortMode = 'auto',
): TableData {
  const norm = normalizeTable(table);
  if (colIdx < 0 || colIdx >= norm.alignments.length) return norm;
  const header = norm.hasHeader ? [norm.rows[0]] : [];
  const body = (norm.hasHeader ? norm.rows.slice(1) : norm.rows).slice();
  if (body.length <= 1) return norm;

  const nonEmpty = body.map((row) => row[colIdx].trim()).filter(Boolean);
  const useNumeric =
    mode === 'numeric' ||
    (mode === 'auto' && nonEmpty.length > 0 && nonEmpty.every((v) => parseNumericValue(v) !== null));

  const factor = direction === 'asc' ? 1 : -1;

  body.sort((a, b) => {
    const rawA = a[colIdx].trim();
    const rawB = b[colIdx].trim();
    if (!rawA && !rawB) return 0;
    if (!rawA) return 1;
    if (!rawB) return -1;

    if (useNumeric) {
      const numA = parseNumericValue(rawA);
      const numB = parseNumericValue(rawB);
      if (numA !== null && numB !== null) return (numA - numB) * factor;
      if (numA !== null) return -1;
      if (numB !== null) return 1;
    }

    return rawA.localeCompare(rawB, undefined, { numeric: true, sensitivity: 'base' }) * factor;
  });

  return { ...norm, rows: [...header, ...body] };
}

function splitMarkdownRow(line: string): string[] {
  const trimmed = line.trim();
  const cells: string[] = [];
  let current = '';
  let backslashes = 0;

  let start = 0;
  let end = trimmed.length;
  if (trimmed.startsWith('|')) start = 1;
  if (trimmed.endsWith('|') && trimmed.length > start) {
    let trailingBackslashes = 0;
    for (let i = trimmed.length - 2; i >= 0 && trimmed[i] === '\\'; i--) {
      trailingBackslashes++;
    }
    if (trailingBackslashes % 2 === 0) {
      end = trimmed.length - 1;
    }
  }

  for (let i = start; i < end; i++) {
    const ch = trimmed[i];
    if (ch === '\\') {
      backslashes++;
      current += ch;
    } else if (ch === '|' && backslashes % 2 === 0) {
      cells.push(current.trim());
      current = '';
      backslashes = 0;
    } else {
      backslashes = 0;
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseSeparatorRow(cells: string[]): Alignment[] | null {
  if (cells.length === 0) return null;
  const aligns: Alignment[] = [];
  for (const cell of cells) {
    const compact = cell.replace(/\s+/g, '');
    if (!SEPARATOR_CELL_RE.test(compact)) return null;
    const left = compact.startsWith(':');
    const right = compact.endsWith(':');
    if (left && right) aligns.push('center');
    else if (right) aligns.push('right');
    else aligns.push('left');
  }
  return aligns;
}

function unescapeImportedMarkdownCell(cell: string): string {
  return unescapeMarkdownPipes(cell).replace(/<br\s*\/?>/gi, '\n');
}

export function detectFormat(raw: string): DetectedFormat {
  const trimmed = raw.trim();
  if (!trimmed) return 'csv';

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed !== null && typeof parsed === 'object') return 'json';
    } catch {
      // Not valid JSON; continue checking other formats.
    }
  }

  const lines = trimmed
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length >= 2) {
    const pipeLines = lines.filter((l) => l.includes('|'));
    if (pipeLines.length >= 2) {
      const maybeSep = splitMarkdownRow(pipeLines[1]);
      if (parseSeparatorRow(maybeSep)) return 'markdown';
      // Also recognize messy unaligned pipe tables without explicit separator row.
      const colCounts = pipeLines.map((l) => splitMarkdownRow(l).length);
      if (colCounts[0] >= 2 && colCounts.every((c) => c === colCounts[0])) {
        return 'markdown';
      }
    }
  }

  if (lines.some((l) => l.includes('\t'))) return 'tsv';
  return 'csv';
}

export function parseMarkdownTable(raw: string): ParseResult {
  const lines = raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return { ok: false, error: 'empty' };

  const parsedRows = lines.map(splitMarkdownRow);
  let sepIdx = -1;
  let alignments: Alignment[] = [];

  for (let i = 0; i < Math.min(2, parsedRows.length); i++) {
    const sep = parseSeparatorRow(parsedRows[i]);
    if (sep) {
      sepIdx = i;
      alignments = sep;
      break;
    }
  }

  const dataRows = parsedRows
    .filter((_, idx) => idx !== sepIdx)
    .map((row) => row.map(unescapeImportedMarkdownCell));

  if (dataRows.length === 0) return { ok: false, error: 'invalidTable' };

  const colCount = Math.max(alignments.length, ...dataRows.map((r) => r.length));
  if (dataRows.length > MAX_ROWS) return { ok: false, error: 'tooManyRows' };
  if (colCount > MAX_COLS) return { ok: false, error: 'tooManyCols' };

  return {
    ok: true,
    detected: 'markdown',
    table: normalizeTable({
      rows: dataRows,
      alignments: Array.from({ length: colCount }, (_, i) => alignments[i] ?? 'left'),
      hasHeader: sepIdx !== 0,
    }),
  };
}

/**
 * RFC 4180 compliant parser supporting quoted fields, escaped quotes (`""`),
 * and embedded newlines inside quotes.
 */
export function parseDelimited(raw: string, delimiter: ',' | '\t'): ParseResult {
  const text = raw.replace(/\r\n?/g, '\n');
  if (!text.trim()) return { ok: false, error: 'empty' };

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"' && field.length === 0) {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0 || text[text.length - 1] !== '\n') {
    row.push(field);
    rows.push(row);
  }

  // Drop trailing completely empty rows created by extra newlines.
  while (rows.length > 0 && rows[rows.length - 1].every((c) => c === '')) {
    rows.pop();
  }

  if (rows.length === 0) return { ok: false, error: 'empty' };
  if (rows.length > MAX_ROWS) return { ok: false, error: 'tooManyRows' };

  const colCount = Math.max(...rows.map((r) => r.length));
  if (colCount > MAX_COLS) return { ok: false, error: 'tooManyCols' };

  return {
    ok: true,
    detected: delimiter === '\t' ? 'tsv' : 'csv',
    table: normalizeTable({
      rows,
      alignments: Array.from({ length: colCount }, () => 'left' as Alignment),
      hasHeader: true,
    }),
  };
}

function stringifyJsonCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

export function parseJsonTable(raw: string): ParseResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'empty' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'invalidJson' };
  }

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) return { ok: false, error: 'empty' };

    if (parsed.every((item) => Array.isArray(item))) {
      const rows = (parsed as unknown[][]).map((row) => row.map(stringifyJsonCell));
      if (rows.length > MAX_ROWS) return { ok: false, error: 'tooManyRows' };
      const colCount = Math.max(...rows.map((r) => r.length));
      if (colCount > MAX_COLS) return { ok: false, error: 'tooManyCols' };
      return {
        ok: true,
        detected: 'json',
        table: normalizeTable({
          rows,
          alignments: Array.from({ length: colCount }, () => 'left' as Alignment),
          hasHeader: true,
        }),
      };
    }

    const objects = parsed.filter(
      (item): item is Record<string, unknown> =>
        item !== null && typeof item === 'object' && !Array.isArray(item),
    );
    if (objects.length === 0) return { ok: false, error: 'invalidJson' };

    const headers: string[] = [];
    const seen = new Set<string>();
    for (const obj of objects) {
      for (const key of Object.keys(obj)) {
        if (!seen.has(key)) {
          seen.add(key);
          headers.push(key);
        }
      }
    }

    if (headers.length === 0) return { ok: false, error: 'invalidJson' };
    if (headers.length > MAX_COLS) return { ok: false, error: 'tooManyCols' };
    if (objects.length + 1 > MAX_ROWS) return { ok: false, error: 'tooManyRows' };

    const rows = [
      headers,
      ...objects.map((obj) => headers.map((key) => stringifyJsonCell(obj[key]))),
    ];

    return {
      ok: true,
      detected: 'json',
      table: normalizeTable({
        rows,
        alignments: Array.from({ length: headers.length }, () => 'left' as Alignment),
        hasHeader: true,
      }),
    };
  }

  if (parsed !== null && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    const headers = Object.keys(obj);
    if (headers.length === 0) return { ok: false, error: 'empty' };
    if (headers.length > MAX_COLS) return { ok: false, error: 'tooManyCols' };
    return {
      ok: true,
      detected: 'json',
      table: normalizeTable({
        rows: [headers, headers.map((k) => stringifyJsonCell(obj[k]))],
        alignments: Array.from({ length: headers.length }, () => 'left' as Alignment),
        hasHeader: true,
      }),
    };
  }

  return { ok: false, error: 'invalidJson' };
}

export function importTable(raw: string, format: ImportFormat = 'auto'): ParseResult {
  if (!raw.trim()) return { ok: false, error: 'empty' };
  if (raw.length > MAX_IMPORT_CHARS) return { ok: false, error: 'tooLarge' };

  const target = format === 'auto' ? detectFormat(raw) : format;
  switch (target) {
    case 'markdown':
      return parseMarkdownTable(raw);
    case 'tsv':
      return parseDelimited(raw, '\t');
    case 'csv':
      return parseDelimited(raw, ',');
    case 'json':
      return parseJsonTable(raw);
  }
}

function buildAlignmentMarker(alignment: Alignment, width: number): string {
  const w = Math.max(3, width);
  if (alignment === 'center') return ':' + '-'.repeat(w - 2) + ':';
  if (alignment === 'right') return '-'.repeat(w - 1) + ':';
  return ':' + '-'.repeat(w - 1);
}

export function formatPrettyMarkdown(table: TableData, options: FormatOptions = {}): string {
  const norm = normalizeTable(table);
  const colCount = norm.alignments.length;
  const sanitized = norm.rows.map((row) => row.map((cell) => sanitizeMarkdownCell(cell, options)));

  const headerRow = norm.hasHeader ? sanitized[0] : Array.from({ length: colCount }, () => '');
  const bodyRows = norm.hasHeader ? sanitized.slice(1) : sanitized;
  const allRows = [headerRow, ...bodyRows];

  const colWidths = Array.from({ length: colCount }, (_, c) => {
    let max = 3;
    for (const row of allRows) {
      const w = displayWidth(row[c]);
      if (w > max) max = w;
    }
    return max;
  });

  const renderRow = (row: string[]): string =>
    '| ' +
    row.map((cell, c) => padCell(cell, colWidths[c], norm.alignments[c])).join(' | ') +
    ' |';

  const separator =
    '| ' +
    colWidths.map((w, c) => buildAlignmentMarker(norm.alignments[c], w)).join(' | ') +
    ' |';

  return [renderRow(headerRow), separator, ...bodyRows.map(renderRow)].join('\n');
}

export function formatCompactMarkdown(table: TableData, options: FormatOptions = {}): string {
  const norm = normalizeTable(table);
  const colCount = norm.alignments.length;
  const sanitized = norm.rows.map((row) => row.map((cell) => sanitizeMarkdownCell(cell, options)));

  const headerRow = norm.hasHeader ? sanitized[0] : Array.from({ length: colCount }, () => '');
  const bodyRows = norm.hasHeader ? sanitized.slice(1) : sanitized;

  const renderRow = (row: string[]): string => '|' + row.join('|') + '|';
  const separator =
    '|' + norm.alignments.map((a) => buildAlignmentMarker(a, 3)).join('|') + '|';

  return [renderRow(headerRow), separator, ...bodyRows.map(renderRow)].join('\n');
}

export function formatBoxTable(table: TableData, options: FormatOptions = {}): string {
  const norm = normalizeTable(table);
  const colCount = norm.alignments.length;
  const style: BoxStyle = options.boxStyle ?? 'unicode';
  const trimCells = options.trimCells !== false;

  const chars =
    style === 'ascii'
      ? { tl: '+', tm: '+', tr: '+', ml: '+', mm: '+', mr: '+', bl: '+', bm: '+', br: '+', h: '-', v: '|' }
      : { tl: '┌', tm: '┬', tr: '┐', ml: '├', mm: '┼', mr: '┤', bl: '└', bm: '┴', br: '┘', h: '─', v: '│' };

  const cellLines = norm.rows.map((row) =>
    row.map((cell) => {
      const normalized = cell.replace(/\r\n?/g, '\n');
      const lines = normalized.split('\n').map((l) => (trimCells ? l.trim() : l));
      return lines.length > 0 ? lines : [''];
    }),
  );

  const colWidths = Array.from({ length: colCount }, (_, c) => {
    let max = 1;
    for (const row of cellLines) {
      for (const line of row[c]) {
        const w = displayWidth(line);
        if (w > max) max = w;
      }
    }
    return max;
  });

  const makeRule = (left: string, mid: string, right: string): string =>
    left + colWidths.map((w) => chars.h.repeat(w + 2)).join(mid) + right;

  const out: string[] = [makeRule(chars.tl, chars.tm, chars.tr)];

  cellLines.forEach((row, rIdx) => {
    const lineCount = Math.max(...row.map((lines) => lines.length));
    for (let l = 0; l < lineCount; l++) {
      const rendered = row
        .map((lines, c) => ' ' + padCell(lines[l] ?? '', colWidths[c], norm.alignments[c]) + ' ')
        .join(chars.v);
      out.push(chars.v + rendered + chars.v);
    }
    if (norm.hasHeader && rIdx === 0 && cellLines.length > 1) {
      out.push(makeRule(chars.ml, chars.mm, chars.mr));
    }
  });

  out.push(makeRule(chars.bl, chars.bm, chars.br));
  return out.join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatHtmlTable(table: TableData, options: FormatOptions = {}): string {
  const norm = normalizeTable(table);
  const pretty = options.prettyHtml !== false;
  const convertNewlines = options.convertNewlines !== false;
  const trimCells = options.trimCells !== false;

  const renderContent = (raw: string): string => {
    let text = raw.replace(/\r\n?/g, '\n');
    if (trimCells) text = text.trim();
    const escaped = escapeHtml(text);
    return convertNewlines ? escaped.replace(/\n/g, '<br>') : escaped.replace(/\n/g, ' ');
  };

  const renderCell = (tag: 'th' | 'td', value: string, align: Alignment): string => {
    const styleAttr = align === 'left' ? '' : ` style="text-align: ${align}"`;
    return `<${tag}${styleAttr}>${renderContent(value)}</${tag}>`;
  };

  const headerRow = norm.hasHeader ? norm.rows[0] : null;
  const bodyRows = norm.hasHeader ? norm.rows.slice(1) : norm.rows;

  if (!pretty) {
    const head = headerRow
      ? `<thead><tr>${headerRow.map((cell, c) => renderCell('th', cell, norm.alignments[c])).join('')}</tr></thead>`
      : '';
    const body = bodyRows.length
      ? `<tbody>${bodyRows.map((row) => `<tr>${row.map((cell, c) => renderCell('td', cell, norm.alignments[c])).join('')}</tr>`).join('')}</tbody>`
      : '';
    return `<table>${head}${body}</table>`;
  }

  const lines: string[] = ['<table>'];
  if (headerRow) {
    lines.push('  <thead>');
    lines.push('    <tr>');
    headerRow.forEach((cell, c) => {
      lines.push('      ' + renderCell('th', cell, norm.alignments[c]));
    });
    lines.push('    </tr>');
    lines.push('  </thead>');
  }
  if (bodyRows.length > 0) {
    lines.push('  <tbody>');
    for (const row of bodyRows) {
      lines.push('    <tr>');
      row.forEach((cell, c) => {
        lines.push('      ' + renderCell('td', cell, norm.alignments[c]));
      });
      lines.push('    </tr>');
    }
    lines.push('  </tbody>');
  }
  lines.push('</table>');
  return lines.join('\n');
}

function escapeCsvField(value: string, delimiter: ',' | '\t'): string {
  const needsQuote =
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r');
  if (!needsQuote) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

export function formatDelimited(
  table: TableData,
  delimiter: ',' | '\t' = ',',
  options: FormatOptions = {},
): string {
  const norm = normalizeTable(table);
  const trimCells = options.trimCells !== false;
  return norm.rows
    .map((row) =>
      row
        .map((cell) => {
          const text = cell.replace(/\r\n?/g, '\n');
          return escapeCsvField(trimCells ? text.trim() : text, delimiter);
        })
        .join(delimiter),
    )
    .join('\n');
}

function makeUniqueHeaders(row: string[]): string[] {
  const counts = new Map<string, number>();
  return row.map((raw, idx) => {
    const base = raw.trim() || `column_${idx + 1}`;
    const count = counts.get(base) ?? 0;
    counts.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
}

export function formatJson(table: TableData, options: FormatOptions = {}): string {
  const norm = normalizeTable(table);
  const indent = options.indentJson === false ? 0 : 2;
  const trimCells = options.trimCells !== false;
  const clean = (cell: string): string => (trimCells ? cell.trim() : cell);

  if (!norm.hasHeader) {
    const matrix = norm.rows.map((row) => row.map(clean));
    return JSON.stringify(matrix, null, indent);
  }

  const headers = makeUniqueHeaders(norm.rows[0]);
  const objects = norm.rows.slice(1).map((row) => {
    const obj: Record<string, string> = {};
    headers.forEach((key, idx) => {
      obj[key] = clean(row[idx]);
    });
    return obj;
  });

  return JSON.stringify(objects, null, indent);
}

export function exportTable(
  table: TableData,
  format: ExportFormat,
  options: FormatOptions = {},
): string {
  switch (format) {
    case 'pretty':
      return formatPrettyMarkdown(table, options);
    case 'compact':
      return formatCompactMarkdown(table, options);
    case 'box':
      return formatBoxTable(table, options);
    case 'html':
      return formatHtmlTable(table, options);
    case 'csv':
      return formatDelimited(table, ',', options);
    case 'tsv':
      return formatDelimited(table, '\t', options);
    case 'json':
      return formatJson(table, options);
  }
}

export function getExportExtension(format: ExportFormat): string {
  switch (format) {
    case 'pretty':
    case 'compact':
      return 'md';
    case 'box':
      return 'txt';
    case 'html':
      return 'html';
    case 'csv':
      return 'csv';
    case 'tsv':
      return 'tsv';
    case 'json':
      return 'json';
  }
}

export function getExportMimeType(format: ExportFormat): string {
  switch (format) {
    case 'pretty':
    case 'compact':
      return 'text/markdown';
    case 'box':
      return 'text/plain';
    case 'html':
      return 'text/html';
    case 'csv':
      return 'text/csv';
    case 'tsv':
      return 'text/tab-separated-values';
    case 'json':
      return 'application/json';
  }
}

export function getTableStats(table: TableData, outputText = ''): TableStats {
  const norm = normalizeTable(table);
  const rows = norm.rows.length;
  const cols = norm.alignments.length;
  const body = norm.hasHeader ? norm.rows.slice(1) : norm.rows;
  const emptyRows = body.filter((row) => row.every((cell) => cell.trim().length === 0)).length;

  let maxColWidth = 0;
  for (let c = 0; c < cols; c++) {
    let colMax = 0;
    for (const row of norm.rows) {
      const w = displayWidth(row[c]);
      if (w > colMax) colMax = w;
    }
    if (colMax > maxColWidth) maxColWidth = colMax;
  }

  return {
    rows,
    dataRows: body.length,
    cols,
    cells: rows * cols,
    chars: outputText.length,
    emptyRows,
    maxColWidth,
  };
}
