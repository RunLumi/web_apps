export type ThemeId =
  | 'editorial_serif'
  | 'modern_sans'
  | 'technical_docs'
  | 'minimal_mono'
  | 'warm_memo';

export type PaperSizeId = 'a4' | 'letter';
export type MarginPresetId = 'narrow' | 'normal' | 'wide';
export type PresetId = 'technical_rfc' | 'release_notes' | 'meeting_tasks' | 'academic_brief';
export type TableAlign = 'left' | 'center' | 'right';
export type FontFamilyKind = 'serif' | 'sans';

export const THEME_IDS: readonly ThemeId[] = [
  'editorial_serif',
  'modern_sans',
  'technical_docs',
  'minimal_mono',
  'warm_memo',
];

export const PAPER_SIZE_IDS: readonly PaperSizeId[] = ['a4', 'letter'];
export const MARGIN_PRESET_IDS: readonly MarginPresetId[] = ['narrow', 'normal', 'wide'];
export const PRESET_IDS: readonly PresetId[] = [
  'technical_rfc',
  'release_notes',
  'meeting_tasks',
  'academic_brief',
];

export const MAX_MARKDOWN_CHARS = 150_000;
export const MAX_UPLOAD_BYTES = 512_000;
export const MAX_FILENAME_LENGTH = 80;
export const MAX_HEADER_LENGTH = 100;
export const MIN_FONT_SIZE = 9;
export const MAX_FONT_SIZE = 13;
export const MIN_LINE_HEIGHT = 1.2;
export const MAX_LINE_HEIGHT = 1.9;
export const WORDS_PER_MINUTE = 200;

export interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

export interface PaperSpec {
  id: PaperSizeId;
  widthPt: number;
  heightPt: number;
  aspectCss: string;
}

export const PAPER_SPECS: Record<PaperSizeId, PaperSpec> = {
  a4: { id: 'a4', widthPt: 595.28, heightPt: 841.89, aspectCss: '210 / 297' },
  letter: { id: 'letter', widthPt: 612, heightPt: 792, aspectCss: '8.5 / 11' },
};

export interface MarginSpec {
  id: MarginPresetId;
  horizontalPt: number;
  topPt: number;
  bottomPt: number;
  previewPaddingPct: string;
}

export const MARGIN_PRESETS: Record<MarginPresetId, MarginSpec> = {
  narrow: {
    id: 'narrow',
    horizontalPt: 36,
    topPt: 40,
    bottomPt: 42,
    previewPaddingPct: '6%',
  },
  normal: {
    id: 'normal',
    horizontalPt: 54,
    topPt: 54,
    bottomPt: 54,
    previewPaddingPct: '9%',
  },
  wide: {
    id: 'wide',
    horizontalPt: 72,
    topPt: 66,
    bottomPt: 66,
    previewPaddingPct: '12%',
  },
};

export interface ThemeConfig {
  id: ThemeId;
  bodyFont: FontFamilyKind;
  headingFont: FontFamilyKind;
  headingUnderline: boolean;
  coverStyle: 'rule' | 'band' | 'boxed';
  accentHex: string;
  accentDarkHex: string;
  inkHex: string;
  mutedHex: string;
  surfaceTintHex: string;
  codeBgHex: string;
  codeBorderHex: string;
  codeTextHex: string;
  quoteBgHex: string;
  tableHeaderBgHex: string;
  tableHeaderTextHex: string;
  tableZebraHex: string;
  borderHex: string;
  linkHex: string;
  accentRgb: RgbTuple;
  accentDarkRgb: RgbTuple;
  inkRgb: RgbTuple;
  mutedRgb: RgbTuple;
  surfaceTintRgb: RgbTuple;
  codeBgRgb: RgbTuple;
  codeBorderRgb: RgbTuple;
  codeTextRgb: RgbTuple;
  quoteBgRgb: RgbTuple;
  tableHeaderBgRgb: RgbTuple;
  tableHeaderTextRgb: RgbTuple;
  tableZebraRgb: RgbTuple;
  borderRgb: RgbTuple;
  linkRgb: RgbTuple;
}

export const THEME_CONFIGS: Record<ThemeId, ThemeConfig> = {
  editorial_serif: {
    id: 'editorial_serif',
    bodyFont: 'serif',
    headingFont: 'serif',
    headingUnderline: true,
    coverStyle: 'rule',
    accentHex: '#7a2e3a',
    accentDarkHex: '#4f1b24',
    inkHex: '#1f1c19',
    mutedHex: '#635b54',
    surfaceTintHex: '#f8f5f0',
    codeBgHex: '#f5f2ed',
    codeBorderHex: '#d8d0c5',
    codeTextHex: '#332c26',
    quoteBgHex: '#faf7f2',
    tableHeaderBgHex: '#4f1b24',
    tableHeaderTextHex: '#ffffff',
    tableZebraHex: '#f8f5f0',
    borderHex: '#d5cdc2',
    linkHex: '#7a2e3a',
    accentRgb: { r: 0.478, g: 0.18, b: 0.227 },
    accentDarkRgb: { r: 0.31, g: 0.106, b: 0.141 },
    inkRgb: { r: 0.122, g: 0.11, b: 0.098 },
    mutedRgb: { r: 0.388, g: 0.357, b: 0.329 },
    surfaceTintRgb: { r: 0.973, g: 0.961, b: 0.941 },
    codeBgRgb: { r: 0.961, g: 0.949, b: 0.929 },
    codeBorderRgb: { r: 0.847, g: 0.816, b: 0.773 },
    codeTextRgb: { r: 0.2, g: 0.173, b: 0.149 },
    quoteBgRgb: { r: 0.98, g: 0.969, b: 0.949 },
    tableHeaderBgRgb: { r: 0.31, g: 0.106, b: 0.141 },
    tableHeaderTextRgb: { r: 1, g: 1, b: 1 },
    tableZebraRgb: { r: 0.973, g: 0.961, b: 0.941 },
    borderRgb: { r: 0.835, g: 0.804, b: 0.761 },
    linkRgb: { r: 0.478, g: 0.18, b: 0.227 },
  },
  modern_sans: {
    id: 'modern_sans',
    bodyFont: 'sans',
    headingFont: 'sans',
    headingUnderline: false,
    coverStyle: 'band',
    accentHex: '#1e3a5f',
    accentDarkHex: '#0f172a',
    inkHex: '#1e293b',
    mutedHex: '#64748b',
    surfaceTintHex: '#f1f5f9',
    codeBgHex: '#f1f5f9',
    codeBorderHex: '#cbd5e1',
    codeTextHex: '#0f172a',
    quoteBgHex: '#f8fafc',
    tableHeaderBgHex: '#1e3a5f',
    tableHeaderTextHex: '#ffffff',
    tableZebraHex: '#f8fafc',
    borderHex: '#cbd5e1',
    linkHex: '#1d4ed8',
    accentRgb: { r: 0.118, g: 0.227, b: 0.373 },
    accentDarkRgb: { r: 0.059, g: 0.09, b: 0.165 },
    inkRgb: { r: 0.118, g: 0.161, b: 0.231 },
    mutedRgb: { r: 0.392, g: 0.455, b: 0.545 },
    surfaceTintRgb: { r: 0.945, g: 0.961, b: 0.976 },
    codeBgRgb: { r: 0.945, g: 0.961, b: 0.976 },
    codeBorderRgb: { r: 0.796, g: 0.835, b: 0.882 },
    codeTextRgb: { r: 0.059, g: 0.09, b: 0.165 },
    quoteBgRgb: { r: 0.973, g: 0.98, b: 0.988 },
    tableHeaderBgRgb: { r: 0.118, g: 0.227, b: 0.373 },
    tableHeaderTextRgb: { r: 1, g: 1, b: 1 },
    tableZebraRgb: { r: 0.973, g: 0.98, b: 0.988 },
    borderRgb: { r: 0.796, g: 0.835, b: 0.882 },
    linkRgb: { r: 0.114, g: 0.306, b: 0.847 },
  },
  technical_docs: {
    id: 'technical_docs',
    bodyFont: 'sans',
    headingFont: 'sans',
    headingUnderline: true,
    coverStyle: 'boxed',
    accentHex: '#1d4ed8',
    accentDarkHex: '#1e3a8a',
    inkHex: '#111827',
    mutedHex: '#4b5563',
    surfaceTintHex: '#eff6ff',
    codeBgHex: '#f3f4f6',
    codeBorderHex: '#93c5fd',
    codeTextHex: '#111827',
    quoteBgHex: '#eff6ff',
    tableHeaderBgHex: '#dbeafe',
    tableHeaderTextHex: '#1e3a8a',
    tableZebraHex: '#f9fafb',
    borderHex: '#bfdbfe',
    linkHex: '#1d4ed8',
    accentRgb: { r: 0.114, g: 0.306, b: 0.847 },
    accentDarkRgb: { r: 0.118, g: 0.227, b: 0.541 },
    inkRgb: { r: 0.067, g: 0.094, b: 0.153 },
    mutedRgb: { r: 0.294, g: 0.333, b: 0.388 },
    surfaceTintRgb: { r: 0.937, g: 0.965, b: 1 },
    codeBgRgb: { r: 0.953, g: 0.957, b: 0.965 },
    codeBorderRgb: { r: 0.576, g: 0.773, b: 0.992 },
    codeTextRgb: { r: 0.067, g: 0.094, b: 0.153 },
    quoteBgRgb: { r: 0.937, g: 0.965, b: 1 },
    tableHeaderBgRgb: { r: 0.859, g: 0.918, b: 0.996 },
    tableHeaderTextRgb: { r: 0.118, g: 0.227, b: 0.541 },
    tableZebraRgb: { r: 0.976, g: 0.98, b: 0.984 },
    borderRgb: { r: 0.749, g: 0.859, b: 0.996 },
    linkRgb: { r: 0.114, g: 0.306, b: 0.847 },
  },
  minimal_mono: {
    id: 'minimal_mono',
    bodyFont: 'sans',
    headingFont: 'sans',
    headingUnderline: true,
    coverStyle: 'rule',
    accentHex: '#18181b',
    accentDarkHex: '#09090b',
    inkHex: '#18181b',
    mutedHex: '#52525b',
    surfaceTintHex: '#f4f4f5',
    codeBgHex: '#f4f4f5',
    codeBorderHex: '#a1a1aa',
    codeTextHex: '#09090b',
    quoteBgHex: '#fafafa',
    tableHeaderBgHex: '#18181b',
    tableHeaderTextHex: '#ffffff',
    tableZebraHex: '#f4f4f5',
    borderHex: '#d4d4d8',
    linkHex: '#18181b',
    accentRgb: { r: 0.094, g: 0.094, b: 0.106 },
    accentDarkRgb: { r: 0.035, g: 0.035, b: 0.043 },
    inkRgb: { r: 0.094, g: 0.094, b: 0.106 },
    mutedRgb: { r: 0.322, g: 0.322, b: 0.357 },
    surfaceTintRgb: { r: 0.957, g: 0.957, b: 0.961 },
    codeBgRgb: { r: 0.957, g: 0.957, b: 0.961 },
    codeBorderRgb: { r: 0.631, g: 0.631, b: 0.667 },
    codeTextRgb: { r: 0.035, g: 0.035, b: 0.043 },
    quoteBgRgb: { r: 0.98, g: 0.98, b: 0.98 },
    tableHeaderBgRgb: { r: 0.094, g: 0.094, b: 0.106 },
    tableHeaderTextRgb: { r: 1, g: 1, b: 1 },
    tableZebraRgb: { r: 0.957, g: 0.957, b: 0.961 },
    borderRgb: { r: 0.831, g: 0.831, b: 0.847 },
    linkRgb: { r: 0.094, g: 0.094, b: 0.106 },
  },
  warm_memo: {
    id: 'warm_memo',
    bodyFont: 'sans',
    headingFont: 'serif',
    headingUnderline: false,
    coverStyle: 'band',
    accentHex: '#854d27',
    accentDarkHex: '#4f2c14',
    inkHex: '#29221d',
    mutedHex: '#6e5d52',
    surfaceTintHex: '#fbf6f0',
    codeBgHex: '#f6efe6',
    codeBorderHex: '#dbcbb8',
    codeTextHex: '#3b2b20',
    quoteBgHex: '#fbf6f0',
    tableHeaderBgHex: '#6b3e1f',
    tableHeaderTextHex: '#ffffff',
    tableZebraHex: '#faf5ee',
    borderHex: '#d9c9b8',
    linkHex: '#854d27',
    accentRgb: { r: 0.522, g: 0.302, b: 0.153 },
    accentDarkRgb: { r: 0.31, g: 0.173, b: 0.078 },
    inkRgb: { r: 0.161, g: 0.133, b: 0.114 },
    mutedRgb: { r: 0.431, g: 0.365, b: 0.322 },
    surfaceTintRgb: { r: 0.984, g: 0.965, b: 0.941 },
    codeBgRgb: { r: 0.965, g: 0.937, b: 0.902 },
    codeBorderRgb: { r: 0.859, g: 0.796, b: 0.722 },
    codeTextRgb: { r: 0.231, g: 0.169, b: 0.125 },
    quoteBgRgb: { r: 0.984, g: 0.965, b: 0.941 },
    tableHeaderBgRgb: { r: 0.42, g: 0.243, b: 0.122 },
    tableHeaderTextRgb: { r: 1, g: 1, b: 1 },
    tableZebraRgb: { r: 0.98, g: 0.961, b: 0.933 },
    borderRgb: { r: 0.851, g: 0.788, b: 0.722 },
    linkRgb: { r: 0.522, g: 0.302, b: 0.153 },
  },
};

export interface ExportOptions {
  theme: ThemeId;
  paperSize: PaperSizeId;
  margin: MarginPresetId;
  fontSizePt: number;
  lineHeight: number;
  headerTitle: string;
  showPageNumbers: boolean;
  showToc: boolean;
  showCoverHeader: boolean;
  filename: string;
}

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  theme: 'technical_docs',
  paperSize: 'a4',
  margin: 'normal',
  fontSizePt: 10.5,
  lineHeight: 1.45,
  headerTitle: 'RFC-042: Local-First Sync Engine',
  showPageNumbers: true,
  showToc: true,
  showCoverHeader: true,
  filename: 'rfc-042-sync-engine.pdf',
};

export type InlineNode =
  | { type: 'text'; value: string }
  | { type: 'strong'; children: InlineNode[] }
  | { type: 'em'; children: InlineNode[] }
  | { type: 'strike'; children: InlineNode[] }
  | { type: 'code'; value: string }
  | { type: 'link'; text: InlineNode[]; href: string };

export interface ListItemNode {
  children: InlineNode[];
  checked: boolean | null;
  subLists: BlockNode[];
}

export type BlockNode =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; id: string; children: InlineNode[]; text: string }
  | { type: 'paragraph'; children: InlineNode[] }
  | { type: 'code'; lang: string; value: string }
  | { type: 'blockquote'; blocks: BlockNode[] }
  | { type: 'list'; ordered: boolean; start: number; items: ListItemNode[] }
  | { type: 'table'; alignments: TableAlign[]; headers: InlineNode[][]; rows: InlineNode[][][] }
  | { type: 'hr' };

export interface TocEntry {
  id: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
}

export interface DocumentStats {
  words: number;
  chars: number;
  readingTimeMinutes: number;
  headings: number;
  tables: number;
  codeBlocks: number;
  blockquotes: number;
  taskTotal: number;
  taskDone: number;
  estimatedPages: number;
}

export type ValidationErrorCode =
  | 'empty_markdown'
  | 'too_long'
  | 'font_range'
  | 'line_height_range';

export interface ValidationIssue {
  code: ValidationErrorCode;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
}

const WINANSI_MAP: Record<string, string> = {
  '\u2018': "'",
  '\u2019': "'",
  '\u201A': ',',
  '\u201C': '"',
  '\u201D': '"',
  '\u201E': '"',
  '\u2013': '-',
  '\u2014': ' - ',
  '\u2015': '-',
  '\u2026': '...',
  '\u2022': '*',
  '\u25E6': '-',
  '\u25AA': '-',
  '\u00A0': ' ',
  '\u200B': '',
  '\u200C': '',
  '\u200D': '',
  '\uFEFF': '',
  '\u2192': '->',
  '\u2190': '<-',
  '\u2194': '<->',
  '\u21D2': '=>',
  '\u2264': '<=',
  '\u2265': '>=',
  '\u2260': '!=',
  '\u00D7': 'x',
  '\u00F7': '/',
  '\u00B1': '+/-',
  '\u2610': '[ ]',
  '\u2611': '[x]',
  '\u2713': 'v',
  '\u2714': 'v',
  '\u0111': 'd',
  '\u0110': 'D',
  '\u0142': 'l',
  '\u0141': 'L',
  '\u00DF': 'ss',
};

function isWinAnsiSafeCode(code: number): boolean {
  return code === 9 || (code >= 32 && code <= 126) || (code >= 160 && code <= 255);
}

function containsExtendedLatin(input: string): boolean {
  for (const ch of input) {
    const code = ch.charCodeAt(0);
    if (
      (code >= 0x0100 && code <= 0x024f) ||
      (code >= 0x1e00 && code <= 0x1eff)
    ) {
      return true;
    }
  }
  return false;
}

function transliterateChar(ch: string, stripAllDiacritics: boolean): string {
  const mapped = WINANSI_MAP[ch];
  if (mapped !== undefined) return mapped;
  const code = ch.charCodeAt(0);
  if (!stripAllDiacritics && isWinAnsiSafeCode(code)) return ch;
  if (code >= 32 && code <= 126) return ch;
  const decomposed = ch.normalize('NFD').replace(/\p{M}/gu, '');
  let out = '';
  for (const d of decomposed) {
    const dMapped = WINANSI_MAP[d];
    if (dMapped !== undefined) {
      out += dMapped;
    } else if (isWinAnsiSafeCode(d.charCodeAt(0))) {
      out += d;
    }
  }
  return out || '';
}

export function sanitizeWinAnsi(input: string): string {
  const stripAll = containsExtendedLatin(input);
  let out = '';
  for (const ch of input) {
    out += transliterateChar(ch, stripAll);
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function sanitizeWinAnsiPreserveSpaces(input: string): string {
  const stripAll = containsExtendedLatin(input);
  let out = '';
  for (const ch of input) {
    out += ch === '\t' ? '  ' : transliterateChar(ch, stripAll);
  }
  return out;
}

export function sanitizeWinAnsiMultiline(input: string): string {
  return input
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => sanitizeWinAnsiPreserveSpaces(line).replace(/\s+$/g, ''))
    .join('\n');
}

export function hasNonWinAnsi(input: string): boolean {
  for (const ch of input) {
    if (ch === '\n' || ch === '\r' || ch === '\t') continue;
    if (!isWinAnsiSafeCode(ch.charCodeAt(0))) return true;
  }
  return false;
}

export function isSafeHref(rawHref: string): boolean {
  const trimmed = rawHref.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('./')) return true;
  const lower = trimmed.toLowerCase();
  return (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    lower.startsWith('mailto:')
  );
}

export function sanitizePdfFilename(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\.pdf$/i, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[\u0111\u0110]/g, 'd')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_FILENAME_LENGTH - 4);
  return `${cleaned || 'document'}.pdf`;
}

export function slugifyHeading(text: string): string {
  const base = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[\u0111\u0110]/g, 'd')
    .replace(/[^a-z0-9\s-]+/g, '')
    .trim()
    .replace(/\s+/g, '-');
  return base || 'section';
}

export function inlineToPlainText(nodes: readonly InlineNode[]): string {
  let out = '';
  for (const node of nodes) {
    if (node.type === 'text' || node.type === 'code') {
      out += node.value;
    } else if (node.type === 'link') {
      out += inlineToPlainText(node.text);
    } else {
      out += inlineToPlainText(node.children);
    }
  }
  return out;
}

export function parseInline(input: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let i = 0;

  const pushText = (chunk: string) => {
    if (!chunk) return;
    const prev = nodes[nodes.length - 1];
    if (prev && prev.type === 'text') {
      prev.value += chunk;
    } else {
      nodes.push({ type: 'text', value: chunk });
    }
  };

  while (i < input.length) {
    const ch = input[i];

    // Escaped ASCII punctuation
    if (ch === '\\' && i + 1 < input.length && /[\\`*_{}[\]()#+\-.!|>~]/.test(input[i + 1])) {
      pushText(input[i + 1]);
      i += 2;
      continue;
    }

    // Inline code span (supports multi-backtick fences)
    if (ch === '`') {
      let tickLen = 0;
      while (i + tickLen < input.length && input[i + tickLen] === '`') tickLen += 1;
      const closeIdx = input.indexOf('`'.repeat(tickLen), i + tickLen);
      if (closeIdx !== -1) {
        let codeVal = input.slice(i + tickLen, closeIdx);
        if (codeVal.length >= 2 && codeVal.startsWith(' ') && codeVal.endsWith(' ')) {
          codeVal = codeVal.slice(1, -1);
        }
        nodes.push({ type: 'code', value: codeVal });
        i = closeIdx + tickLen;
        continue;
      }
      pushText('`'.repeat(tickLen));
      i += tickLen;
      continue;
    }

    // Links: [text](url)
    if (ch === '[') {
      const closeBracket = findMatchingBracket(input, i);
      if (closeBracket !== -1 && input[closeBracket + 1] === '(') {
        const closeParen = input.indexOf(')', closeBracket + 2);
        if (closeParen !== -1) {
          const labelRaw = input.slice(i + 1, closeBracket);
          const hrefRaw = input.slice(closeBracket + 2, closeParen).trim();
          const hrefToken = hrefRaw.split(/\s+/)[0] ?? '';
          const parsedLabel = parseInline(labelRaw);
          if (isSafeHref(hrefToken)) {
            nodes.push({ type: 'link', text: parsedLabel, href: hrefToken });
          } else {
            nodes.push(...parsedLabel);
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Strikethrough: ~~text~~
    if (ch === '~' && input[i + 1] === '~') {
      const closeIdx = input.indexOf('~~', i + 2);
      if (closeIdx !== -1 && closeIdx > i + 2) {
        nodes.push({ type: 'strike', children: parseInline(input.slice(i + 2, closeIdx)) });
        i = closeIdx + 2;
        continue;
      }
    }

    // Strong + Em: ***text*** or ___text___
    if ((ch === '*' || ch === '_') && input[i + 1] === ch && input[i + 2] === ch) {
      const marker = ch.repeat(3);
      const closeIdx = input.indexOf(marker, i + 3);
      if (closeIdx !== -1 && closeIdx > i + 3) {
        nodes.push({
          type: 'strong',
          children: [{ type: 'em', children: parseInline(input.slice(i + 3, closeIdx)) }],
        });
        i = closeIdx + 3;
        continue;
      }
    }

    // Strong: **text** or __text__
    if ((ch === '*' || ch === '_') && input[i + 1] === ch) {
      const marker = ch + ch;
      const closeIdx = input.indexOf(marker, i + 2);
      if (closeIdx !== -1 && closeIdx > i + 2 && (ch === '*' || !isWordChar(input[i - 1]))) {
        nodes.push({ type: 'strong', children: parseInline(input.slice(i + 2, closeIdx)) });
        i = closeIdx + 2;
        continue;
      }
    }

    // Em: *text* or _text_
    if (ch === '*' || ch === '_') {
      if (ch === '_' && isWordChar(input[i - 1])) {
        pushText(ch);
        i += 1;
        continue;
      }
      const closeIdx = findSingleEmphasisClose(input, i, ch);
      if (closeIdx !== -1) {
        nodes.push({ type: 'em', children: parseInline(input.slice(i + 1, closeIdx)) });
        i = closeIdx + 1;
        continue;
      }
    }

    pushText(ch);
    i += 1;
  }

  return nodes;
}

function isWordChar(ch: string | undefined): boolean {
  return Boolean(ch && /[a-zA-Z0-9]/.test(ch));
}

function findMatchingBracket(text: string, openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < text.length; i += 1) {
    if (text[i] === '\\') {
      i += 1;
      continue;
    }
    if (text[i] === '[') depth += 1;
    else if (text[i] === ']') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findSingleEmphasisClose(text: string, openIdx: number, marker: '*' | '_'): number {
  if (openIdx + 1 >= text.length || /\s/.test(text[openIdx + 1])) return -1;
  for (let i = openIdx + 1; i < text.length; i += 1) {
    if (text[i] === '\\') {
      i += 1;
      continue;
    }
    if (text[i] === '`') {
      const nextTick = text.indexOf('`', i + 1);
      if (nextTick !== -1) {
        i = nextTick;
        continue;
      }
    }
    if (text[i] === marker && !/\s/.test(text[i - 1])) {
      if (marker === '_' && isWordChar(text[i + 1])) continue;
      if (text[i + 1] === marker) {
        i += 1;
        continue;
      }
      return i;
    }
  }
  return -1;
}

function isHorizontalRule(line: string): boolean {
  return /^\s{0,3}(?:(\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/.test(line);
}

function parseFenceOpen(line: string): { marker: '`' | '~'; count: number; lang: string } | null {
  const match = line.match(/^\s{0,3}(`{3,}|~{3,})([^\n]*)$/);
  if (!match) return null;
  const fence = match[1];
  const info = match[2].trim();
  const marker = fence[0] as '`' | '~';
  if (marker === '`' && info.includes('`')) return null;
  const lang = info.split(/\s+/)[0] ?? '';
  return { marker, count: fence.length, lang };
}

function isFenceClose(line: string, marker: '`' | '~', minCount: number): boolean {
  const re = new RegExp(`^\\s{0,3}${marker}{${minCount},}\\s*$`);
  return re.test(line);
}

function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) trimmed = trimmed.slice(0, -1);

  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      current += '|';
      i += 1;
      continue;
    }
    if (trimmed[i] === '|') {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += trimmed[i];
  }
  cells.push(current.trim());
  return cells;
}

function parseTableAlignRow(line: string): TableAlign[] | null {
  if (!line.includes('|') && !line.includes('-')) return null;
  const cells = splitTableRow(line);
  if (cells.length === 0) return null;
  const aligns: TableAlign[] = [];
  for (const cell of cells) {
    if (!/^:?-{2,}:?$/.test(cell)) return null;
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    if (left && right) aligns.push('center');
    else if (right) aligns.push('right');
    else aligns.push('left');
  }
  return aligns;
}

interface ParsedListMarker {
  indent: number;
  ordered: boolean;
  start: number;
  content: string;
  checked: boolean | null;
}

function parseListMarker(line: string): ParsedListMarker | null {
  const expanded = line.replace(/^\t+/, (tabs) => '  '.repeat(tabs.length));
  const unordered = expanded.match(/^(\s*)([-*+])\s+(.*)$/);
  if (unordered) {
    let content = unordered[3];
    let checked: boolean | null = null;
    const task = content.match(/^\[([ xX])\]\s+(.*)$/);
    if (task) {
      checked = task[1].toLowerCase() === 'x';
      content = task[2];
    }
    return {
      indent: unordered[1].length,
      ordered: false,
      start: 1,
      content,
      checked,
    };
  }
  const ordered = expanded.match(/^(\s*)(\d{1,6})[.)]\s+(.*)$/);
  if (ordered) {
    return {
      indent: ordered[1].length,
      ordered: true,
      start: Math.max(1, Number.parseInt(ordered[2], 10)),
      content: ordered[3],
      checked: null,
    };
  }
  return null;
}

export function parseMarkdown(markdown: string): BlockNode[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const slugCounts = new Map<string, number>();

  const nextSlug = (text: string): string => {
    const base = slugifyHeading(text);
    const seen = slugCounts.get(base) ?? 0;
    slugCounts.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen + 1}`;
  };

  const parseListBlock = (
    startIndex: number,
    baseIndent: number,
    ordered: boolean,
  ): { block: BlockNode; nextIndex: number } => {
    const firstMarker = parseListMarker(lines[startIndex])!;
    const items: ListItemNode[] = [];
    let i = startIndex;

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) {
        // Allow single blank line only if next non-blank line continues same list level
        const nextNonBlank = findNextNonBlank(lines, i + 1);
        if (nextNonBlank === -1) {
          i += 1;
          break;
        }
        const peek = parseListMarker(lines[nextNonBlank]);
        if (peek && peek.indent === baseIndent && peek.ordered === ordered) {
          i = nextNonBlank;
          continue;
        }
        if (peek && peek.indent > baseIndent) {
          i = nextNonBlank;
          continue;
        }
        break;
      }

      const marker = parseListMarker(line);
      if (!marker) {
        // Continuation line indented past marker
        const leadingSpaces = line.replace(/^\t+/, (t) => '  '.repeat(t.length)).match(/^(\s*)/)?.[1].length ?? 0;
        if (items.length > 0 && leadingSpaces > baseIndent) {
          const prev = items[items.length - 1];
          const extra = line.trim();
          prev.children.push({ type: 'text', value: ' ' }, ...parseInline(extra));
          i += 1;
          continue;
        }
        break;
      }

      if (marker.indent < baseIndent) break;
      if (marker.indent > baseIndent) {
        if (items.length === 0) break;
        const nested = parseListBlock(i, marker.indent, marker.ordered);
        items[items.length - 1].subLists.push(nested.block);
        i = nested.nextIndex;
        continue;
      }
      if (marker.ordered !== ordered) break;

      items.push({
        children: parseInline(marker.content),
        checked: marker.checked,
        subLists: [],
      });
      i += 1;
    }

    return {
      block: {
        type: 'list',
        ordered,
        start: firstMarker.start,
        items,
      },
      nextIndex: i,
    };
  };

  const parseBlocksRange = (startIndex: number, endIndex: number): BlockNode[] => {
    const blocks: BlockNode[] = [];
    let i = startIndex;

    while (i < endIndex) {
      const line = lines[i];

      if (!line.trim()) {
        i += 1;
        continue;
      }

      // Fenced code block
      const fence = parseFenceOpen(line);
      if (fence) {
        const codeLines: string[] = [];
        i += 1;
        while (i < endIndex && !isFenceClose(lines[i], fence.marker, fence.count)) {
          codeLines.push(lines[i]);
          i += 1;
        }
        if (i < endIndex) i += 1; // skip closing fence
        blocks.push({ type: 'code', lang: fence.lang, value: codeLines.join('\n') });
        continue;
      }

      // ATX Heading (# - ######)
      const headingMatch = line.match(/^\s{0,3}(#{1,6})\s+(.*)$/);
      if (headingMatch) {
        const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6;
        const rawText = headingMatch[2].replace(/\s+#+\s*$/, '').trim();
        const children = parseInline(rawText);
        const plain = inlineToPlainText(children).trim();
        blocks.push({ type: 'heading', level, id: nextSlug(plain), children, text: plain });
        i += 1;
        continue;
      }

      // Horizontal rule
      if (isHorizontalRule(line)) {
        blocks.push({ type: 'hr' });
        i += 1;
        continue;
      }

      // GFM pipe table
      if (i + 1 < endIndex && line.includes('|')) {
        const alignments = parseTableAlignRow(lines[i + 1]);
        if (alignments) {
          const rawHeaders = splitTableRow(line);
          if (rawHeaders.length === alignments.length) {
            const headers = rawHeaders.map((cell) => parseInline(cell));
            const rows: InlineNode[][][] = [];
            i += 2;
            while (i < endIndex && lines[i].trim() && lines[i].includes('|')) {
              const rawRow = splitTableRow(lines[i]);
              const padded: InlineNode[][] = [];
              for (let c = 0; c < alignments.length; c += 1) {
                padded.push(parseInline(rawRow[c] ?? ''));
              }
              rows.push(padded);
              i += 1;
            }
            blocks.push({ type: 'table', alignments, headers, rows });
            continue;
          }
        }
      }

      // Blockquote
      if (/^\s{0,3}>\s?/.test(line)) {
        const quoteLines: string[] = [];
        while (i < endIndex && /^\s{0,3}>\s?/.test(lines[i])) {
          quoteLines.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
          i += 1;
        }
        const nestedAst = parseMarkdown(quoteLines.join('\n'));
        blocks.push({ type: 'blockquote', blocks: nestedAst });
        continue;
      }

      // List (unordered, ordered, or task)
      const listMarker = parseListMarker(line);
      if (listMarker) {
        const listResult = parseListBlock(i, listMarker.indent, listMarker.ordered);
        blocks.push(listResult.block);
        i = listResult.nextIndex;
        continue;
      }

      // Paragraph (accumulate lazy continuation lines)
      const paraLines: string[] = [line.trim()];
      i += 1;
      while (i < endIndex) {
        const next = lines[i];
        if (!next.trim()) break;
        if (
          parseFenceOpen(next) ||
          /^\s{0,3}#{1,6}\s+/.test(next) ||
          isHorizontalRule(next) ||
          /^\s{0,3}>\s?/.test(next) ||
          parseListMarker(next)
        ) {
          break;
        }
        if (i + 1 < endIndex && next.includes('|') && parseTableAlignRow(lines[i + 1])) {
          break;
        }
        paraLines.push(next.trim());
        i += 1;
      }
      blocks.push({ type: 'paragraph', children: parseInline(paraLines.join(' ')) });
    }

    return blocks;
  };

  return parseBlocksRange(0, lines.length);
}

function findNextNonBlank(lines: readonly string[], startIndex: number): number {
  for (let i = startIndex; i < lines.length; i += 1) {
    if (lines[i].trim()) return i;
  }
  return -1;
}

export function extractToc(blocks: readonly BlockNode[], maxDepth = 3): TocEntry[] {
  const entries: TocEntry[] = [];
  for (const block of blocks) {
    if (block.type === 'heading' && block.level <= maxDepth) {
      entries.push({ id: block.id, level: block.level, text: block.text });
    }
  }
  return entries;
}

export function extractDocumentTitle(blocks: readonly BlockNode[], fallback: string): string {
  for (const block of blocks) {
    if (block.type === 'heading' && block.level === 1 && block.text.trim()) {
      return block.text.trim();
    }
  }
  for (const block of blocks) {
    if (block.type === 'heading' && block.text.trim()) {
      return block.text.trim();
    }
  }
  return fallback;
}

function countTasksInBlocks(blocks: readonly BlockNode[]): { total: number; done: number } {
  let total = 0;
  let done = 0;
  for (const block of blocks) {
    if (block.type === 'list') {
      for (const item of block.items) {
        if (item.checked !== null) {
          total += 1;
          if (item.checked) done += 1;
        }
        const nested = countTasksInBlocks(item.subLists);
        total += nested.total;
        done += nested.done;
      }
    } else if (block.type === 'blockquote') {
      const nested = countTasksInBlocks(block.blocks);
      total += nested.total;
      done += nested.done;
    }
  }
  return { total, done };
}

function countStructure(blocks: readonly BlockNode[]): {
  headings: number;
  tables: number;
  codeBlocks: number;
  blockquotes: number;
} {
  let headings = 0;
  let tables = 0;
  let codeBlocks = 0;
  let blockquotes = 0;

  for (const block of blocks) {
    if (block.type === 'heading') headings += 1;
    else if (block.type === 'table') tables += 1;
    else if (block.type === 'code') codeBlocks += 1;
    else if (block.type === 'blockquote') {
      blockquotes += 1;
      const inner = countStructure(block.blocks);
      headings += inner.headings;
      tables += inner.tables;
      codeBlocks += inner.codeBlocks;
      blockquotes += inner.blockquotes;
    }
  }

  return { headings, tables, codeBlocks, blockquotes };
}

function estimateContentHeightPt(blocks: readonly BlockNode[], contentW: number, fontSizePt: number, lineHeight: number): number {
  const lh = fontSizePt * lineHeight;
  const approxCharsPerLine = Math.max(24, Math.floor(contentW / (fontSizePt * 0.52)));
  let total = 0;

  for (const block of blocks) {
    if (block.type === 'heading') {
      total += fontSizePt * (block.level === 1 ? 2.4 : block.level === 2 ? 1.9 : 1.55) + 14;
    } else if (block.type === 'paragraph') {
      const text = inlineToPlainText(block.children);
      const lines = Math.max(1, Math.ceil(text.length / approxCharsPerLine));
      total += lines * lh + fontSizePt * 0.75;
    } else if (block.type === 'code') {
      const codeLines = block.value.split('\n').length;
      total += codeLines * (fontSizePt * 0.85 * 1.38) + 28;
    } else if (block.type === 'table') {
      total += (block.rows.length + 1) * (fontSizePt * 1.9 + 8) + 14;
    } else if (block.type === 'blockquote') {
      total += estimateContentHeightPt(block.blocks, contentW - 22, fontSizePt * 0.96, lineHeight) + 14;
    } else if (block.type === 'list') {
      for (const item of block.items) {
        const text = inlineToPlainText(item.children);
        const lines = Math.max(1, Math.ceil(text.length / Math.max(18, approxCharsPerLine - 4)));
        total += lines * lh + 4;
        if (item.subLists.length > 0) {
          total += estimateContentHeightPt(item.subLists, contentW - 18, fontSizePt, lineHeight);
        }
      }
      total += fontSizePt * 0.5;
    } else if (block.type === 'hr') {
      total += 16;
    }
  }

  return total;
}

export function computeDocumentStats(
  markdown: string,
  blocks: readonly BlockNode[],
  options: ExportOptions,
): DocumentStats {
  const trimmed = markdown.trim();
  const words = trimmed
    ? trimmed
        .replace(/```[\s\S]*?```/g, (m) => m.replace(/```/g, ' '))
        .replace(/[#*_~`>|[\]()-]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter((w) => w.length > 0).length
    : 0;
  const chars = markdown.length;
  const readingTimeMinutes = words > 0 ? Math.max(1, Math.ceil(words / WORDS_PER_MINUTE)) : 0;

  const structure = countStructure(blocks);
  const tasks = countTasksInBlocks(blocks);

  const paper = PAPER_SPECS[options.paperSize];
  const margin = MARGIN_PRESETS[options.margin];
  const contentW = paper.widthPt - margin.horizontalPt * 2;
  const usableH = paper.heightPt - margin.topPt - margin.bottomPt - 28;

  let estimatedHeight = estimateContentHeightPt(blocks, contentW, options.fontSizePt, options.lineHeight);
  if (options.showCoverHeader && trimmed) estimatedHeight += 72;
  if (options.showToc) {
    const tocEntries = extractToc(blocks, 3);
    if (tocEntries.length > 0) {
      estimatedHeight += 28 + tocEntries.length * 14.5 + 16;
    }
  }

  const estimatedPages = trimmed ? Math.max(1, Math.ceil(estimatedHeight / usableH)) : 0;

  return {
    words,
    chars,
    readingTimeMinutes,
    headings: structure.headings,
    tables: structure.tables,
    codeBlocks: structure.codeBlocks,
    blockquotes: structure.blockquotes,
    taskTotal: tasks.total,
    taskDone: tasks.done,
    estimatedPages,
  };
}

export function validateExportOptions(
  markdown: string,
  options: ExportOptions,
): ValidationResult {
  const errors: ValidationIssue[] = [];
  if (!markdown.trim()) {
    errors.push({ code: 'empty_markdown' });
  } else if (markdown.length > MAX_MARKDOWN_CHARS) {
    errors.push({ code: 'too_long' });
  }
  if (
    !Number.isFinite(options.fontSizePt) ||
    options.fontSizePt < MIN_FONT_SIZE ||
    options.fontSizePt > MAX_FONT_SIZE
  ) {
    errors.push({ code: 'font_range' });
  }
  if (
    !Number.isFinite(options.lineHeight) ||
    options.lineHeight < MIN_LINE_HEIGHT ||
    options.lineHeight > MAX_LINE_HEIGHT
  ) {
    errors.push({ code: 'line_height_range' });
  }
  return { valid: errors.length === 0, errors };
}

export function buildPlainTextSummary(
  blocks: readonly BlockNode[],
  stats: DocumentStats,
  options: ExportOptions,
  labels: {
    docTitleFallback: string;
    wordsLabel: string;
    readTimeLabel: string;
    pagesLabel: string;
    headingsLabel: string;
    tocLabel: string;
  },
): string {
  const title = extractDocumentTitle(blocks, labels.docTitleFallback);
  const toc = extractToc(blocks, 3);
  const lines: string[] = [
    title,
    '='.repeat(Math.min(60, Math.max(12, title.length))),
    `${labels.wordsLabel}: ${stats.words} | ${labels.readTimeLabel}: ${stats.readingTimeMinutes} min | ${labels.pagesLabel}: ${stats.estimatedPages} | ${labels.headingsLabel}: ${stats.headings}`,
    `Export: ${sanitizePdfFilename(options.filename)} (${options.paperSize.toUpperCase()})`,
  ];

  if (toc.length > 0) {
    lines.push('', labels.tocLabel);
    for (const entry of toc) {
      lines.push(`${'  '.repeat(entry.level - 1)}- ${entry.text}`);
    }
  }

  return lines.join('\n');
}

export interface PresetDocument {
  id: PresetId;
  defaultHeaderTitle: string;
  defaultFilename: string;
  defaultTheme: ThemeId;
  markdown: string;
}

const PRESETS: Record<PresetId, PresetDocument> = {
  technical_rfc: {
    id: 'technical_rfc',
    defaultHeaderTitle: 'RFC-042: Local-First Sync Engine',
    defaultFilename: 'rfc-042-sync-engine.pdf',
    defaultTheme: 'technical_docs',
    markdown: `# RFC-042: Local-First Sync Engine

> **Status:** Proposed for Q4 engineering review. All replication stays encrypted at rest and resolves deterministically without a central coordinator.

## 1. Motivation

Desktop and browser tools need sub-50 ms writes even when offline. Traditional request-response APIs block user input whenever cellular links drop or regional gateways spike.

By adopting a hybrid **CRDT + append-only log** architecture, every client mutates local state immediately and reconciles deltas when connectivity returns.

## 2. Protocol Design

Each mutation emits a compact envelope signed with the workspace key:

\`\`\`ts
interface SyncEnvelope {
  id: string;
  clock: number;
  actor: string;
  payload: Uint8Array;
}

export function mergeClock(local: number, remote: number): number {
  return Math.max(local, remote) + 1;
}
\`\`\`

### Conflict Resolution Rules

- **Scalar fields:** Last-Write-Wins using Lamport clock, breaking ties by \`actor\` ID.
- **Ordered collections:** Fractional indexing with periodic compaction.
  - Garbage-collect tombstones older than 30 days.
  - Compact snapshot chunks above 256 KB.
- **Security:** Reject envelopes whose signature fails verification. See [Crypto Spec](#security-notes).

## 3. Performance Benchmarks

| Metric | REST Baseline | Local-First CRDT | Target SLA |
| :--- | :---: | :---: | ---: |
| Median write latency | 184 ms | 4 ms | < 20 ms |
| P99 offline recovery | 4.2 s | 190 ms | < 500 ms |
| Storage overhead (10k ops) | 1.0x | 1.35x | < 2.0x |
| Monthly sync bandwidth | 420 MB | 68 MB | < 150 MB |

---

## 4. Rollout Checklist

- [x] Finalize binary envelope schema and fuzz tests
- [x] Benchmark snapshot compaction on mobile Safari
- [ ] Run shadow replication across 5% of workspaces
- [ ] Publish migration guide and rollback runbook

*Drafted by Systems Architecture. Send feedback before Friday 17:00 UTC.*
`,
  },
  release_notes: {
    id: 'release_notes',
    defaultHeaderTitle: 'Lumi Workspace v4.8 Release Notes',
    defaultFilename: 'lumi-workspace-v4-8-release-notes.pdf',
    defaultTheme: 'modern_sans',
    markdown: `# Lumi Workspace v4.8 Release Notes

Welcome to **v4.8**! This release introduces instant PDF typesetting, tighter keyboard navigation, and smaller offline bundles across every browser.

## Highlights

- **Vector PDF Engine:** Export multi-page Markdown specifications with *real* TOC page numbers, zebra tables, and widow/orphan heading protection.
- **Command Palette Shortcuts:** Press \`Cmd+K\` or \`Ctrl+K\` to jump straight to recent exports and presets.
- **Zero-Upload Privacy:** Every conversion, preview, and file download runs locally in memory.

> Tip: Teams migrating from v4.6 can enable the new export preset flags without changing existing configuration files.

## Quick Upgrade

\`\`\`bash
npm install @lumi/workspace@4.8.0
npx lumi verify --strict
\`\`\`

## Platform Compatibility

| Platform | Minimum Version | PDF Export | Status |
| :--- | :---: | :---: | ---: |
| Chromium / Edge | 114+ | Full vector | Supported |
| Firefox | 118+ | Full vector | Supported |
| Safari | 16.4+ | Full vector | Supported |
| Legacy IE | 11 | N/A | ~~Deprecated~~ |

## Migration Checklist

- [x] Update workspace package to \`4.8.0\`
- [ ] Verify custom margin presets in QA
- [ ] Share updated PDF template links with Design
`,
  },
  meeting_tasks: {
    id: 'meeting_tasks',
    defaultHeaderTitle: 'Q4 Platform Planning Sync',
    defaultFilename: 'q4-platform-planning-sync.pdf',
    defaultTheme: 'warm_memo',
    markdown: `# Q4 Platform Planning Sync

**Date:** December 18, 2026  
**Facilitator:** Hannah Nguyen  
**Attendees:** Marcus, Priya, David, Sofia

> **Decision Summary:** Ship the offline PDF exporter in Sprint 14, freeze schema changes on January 8, and dedicate 20% capacity to accessibility audits.

## Agenda & Notes

1. Reviewed customer feedback from 42 enterprise interviews.
   - Export speed and table formatting ranked as top priorities.
   - Multiple teams requested **A4 and US Letter** presets out of the box.
2. Agreed to keep *no external font requests* so documents generate instantly behind strict firewalls.
3. Deferred collaborative comments to Q1 so we can polish vector pagination first.

## Action Items

- [x] Audit WCAG contrast ratios for all five PDF themes (Priya)
- [ ] Draft release announcement and changelog summary (Hannah)
- [ ] Add automated page-count assertions to CI pipeline (Marcus)
- [ ] Confirm enterprise support escalation contacts (David)

## Risks & Mitigations

| Risk | Likelihood | Impact | Owner |
| :--- | :---: | :---: | ---: |
| Very wide tables clip text | Medium | High | Marcus |
| Non-Latin glyphs fail export | Low | High | Sofia |
| Large docs slow low-end phones | Medium | Medium | David |

---

*Next check-in: Monday at 10:00 AM UTC.*
`,
  },
  academic_brief: {
    id: 'academic_brief',
    defaultHeaderTitle: 'Client-Side PDF Synthesis Study',
    defaultFilename: 'client-side-pdf-synthesis-brief.pdf',
    defaultTheme: 'editorial_serif',
    markdown: `# Latency Bounds in Client-Side PDF Synthesis

*Prepared for the Applied Document Systems Workshop*

> **Abstract.** Server-rendered document pipelines introduce network round-trips, cold starts, and privacy exposure for sensitive drafts. This brief evaluates deterministic, single-pass vector PDF layout executed directly inside the browser runtime.

## 1. Methodology

We parsed a corpus of 120 structured Markdown reports containing headings, nested lists, fenced code listings, and pipe tables. Each document was laid out under three margin configurations using pure vector drawing primitives.

### Key Constraints

1. Zero third-party API calls or headless Chromium workers.
2. Predictable typography metrics across **A4** and **US Letter** paper sizes.
3. Graceful transliteration for extended Unicode characters when using standard PDF Type 1 fonts.

## 2. Empirical Results

| Document Class | Avg Words | Pages | Build Time | File Size |
| :--- | :---: | :---: | ---: | ---: |
| Short memo | 420 | 1 | 18 ms | 14 KB |
| Engineering RFC | 1,850 | 4 | 46 ms | 41 KB |
| Research brief | 3,400 | 7 | 89 ms | 76 KB |
| API handbook | 6,900 | 14 | 164 ms | 142 KB |

## 3. Two-Pass TOC Resolution

To avoid approximate page indices, headings are recorded during layout and patched into reserved table-of-contents lines immediately prior to serialization:

\`\`\`text
Pass 1: Layout blocks -> record heading -> actualPageIndex
Pass 2: Write resolved page numbers into TOC rows
Output: Valid PDF byte stream with exact pagination
\`\`\`

## 4. Conclusion

Pure client-side vector generation consistently produces publication-grade multi-page PDFs in under **170 ms** even for 14-page technical handbooks, eliminating server latency while keeping user content private.
`,
  },
};

export function getPresetDocument(id: PresetId): PresetDocument {
  return PRESETS[id];
}
