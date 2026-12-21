export const MAX_MARKDOWN_CHARS = 250_000;
export const MAX_UPLOAD_BYTES = 512 * 1024;
export const MIN_WORD_GOAL = 10;
export const MAX_WORD_GOAL = 100_000;
export const DEFAULT_WORD_GOAL = 500;
export const READING_WPM = 238;
export const SPEAKING_WPM = 150;

export const VIEW_MODE_IDS = ['split', 'write', 'preview'] as const;
export type ViewModeId = (typeof VIEW_MODE_IDS)[number];

export const FONT_FAMILY_IDS = ['serif', 'sans', 'mono'] as const;
export type FontFamilyId = (typeof FONT_FAMILY_IDS)[number];

export const PROSE_WIDTH_IDS = ['narrow', 'balanced', 'wide'] as const;
export type ProseWidthId = (typeof PROSE_WIDTH_IDS)[number];

export const ACCENT_IDS = ['slate', 'indigo', 'emerald', 'amber', 'rose'] as const;
export type AccentId = (typeof ACCENT_IDS)[number];

export const TEMPLATE_IDS = ['product_spec', 'blog_article', 'daily_log', 'blank'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const TOOLBAR_ACTION_IDS = [
  'bold',
  'italic',
  'strike',
  'code',
  'h2',
  'h3',
  'quote',
  'ul',
  'task',
  'codeblock',
  'table',
  'link',
  'hr',
] as const;
export type ToolbarActionId = (typeof TOOLBAR_ACTION_IDS)[number];

export const ACCENT_HEX: Record<AccentId, string> = {
  slate: '#334155',
  indigo: '#4f46e5',
  emerald: '#059669',
  amber: '#d97706',
  rose: '#e11d48',
};

export const PROSE_WIDTH_CSS: Record<ProseWidthId, string> = {
  narrow: '60ch',
  balanced: '72ch',
  wide: '100%',
};

export type InlineNode =
  | { type: 'text'; value: string }
  | { type: 'strong'; children: InlineNode[] }
  | { type: 'em'; children: InlineNode[] }
  | { type: 'del'; children: InlineNode[] }
  | { type: 'code'; value: string }
  | { type: 'link'; href: string; safe: boolean; children: InlineNode[] }
  | { type: 'image'; alt: string; src: string };

export type TableAlign = 'left' | 'center' | 'right' | null;

export type ListItemNode = {
  text: InlineNode[];
  task: boolean;
  checked: boolean;
  sourceLine: number;
  children: ListBlockNode[];
};

export type ListBlockNode = {
  type: 'list';
  ordered: boolean;
  start: number;
  items: ListItemNode[];
  sourceLine: number;
};

export type HeadingBlockNode = {
  type: 'heading';
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  slug: string;
  children: InlineNode[];
  sourceLine: number;
};

export type BlockNode =
  | HeadingBlockNode
  | { type: 'paragraph'; children: InlineNode[]; sourceLine: number }
  | { type: 'code'; lang: string; value: string; sourceLine: number }
  | { type: 'blockquote'; blocks: BlockNode[]; sourceLine: number }
  | ListBlockNode
  | {
      type: 'table';
      alignments: TableAlign[];
      headers: InlineNode[][];
      rows: InlineNode[][][];
      sourceLine: number;
    }
  | { type: 'hr'; sourceLine: number };

export type OutlineItem = {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  slug: string;
  sourceLine: number;
};

export type DocumentStats = {
  words: number;
  chars: number;
  charsNoSpaces: number;
  sentences: number;
  paragraphs: number;
  headings: number;
  tasksTotal: number;
  tasksDone: number;
  readingMinutes: number;
  speakingMinutes: number;
  goalTarget: number;
  goalFraction: number;
  goalReached: boolean;
};

export type ToolbarResult = {
  text: string;
  selectionStart: number;
  selectionEnd: number;
};

export type ToolbarPlaceholders = {
  bold: string;
  italic: string;
  strike: string;
  code: string;
  heading: string;
  quote: string;
  listItem: string;
  taskItem: string;
  codeBlock: string;
  linkText: string;
  tableHeader1: string;
  tableHeader2: string;
  tableHeader3: string;
  tableCell: string;
};

export type HtmlExportOptions = {
  title: string;
  font: FontFamilyId;
  width: ProseWidthId;
  accent: AccentId;
  langCode?: string;
  imageLabelPrefix?: string;
};

export type UploadErrorCode = 'type' | 'size';

export const DEFAULT_PLACEHOLDERS: ToolbarPlaceholders = {
  bold: 'bold text',
  italic: 'italic text',
  strike: 'strikethrough',
  code: 'code',
  heading: 'Heading',
  quote: 'Quote text',
  listItem: 'List item',
  taskItem: 'Task item',
  codeBlock: '// code here',
  linkText: 'link text',
  tableHeader1: 'Column 1',
  tableHeader2: 'Column 2',
  tableHeader3: 'Column 3',
  tableCell: 'Value',
};

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export function normalizeNewlines(source: string): string {
  return source.replace(/\r\n?/g, '\n');
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHref(raw: string): { href: string; safe: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { href: '', safe: false };

  // Strip ASCII control chars and whitespace before scheme inspection to stop obsfuscation.
  const compact = trimmed.replace(/[\u0000-\u0020\u007f]+/g, '');
  if (!compact) return { href: '', safe: false };

  // Relative paths and in-page anchors are safe.
  if (
    compact.startsWith('#') ||
    compact.startsWith('/') ||
    compact.startsWith('./') ||
    compact.startsWith('../') ||
    compact.startsWith('?')
  ) {
    return { href: trimmed, safe: true };
  }

  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(compact);
  if (!schemeMatch) {
    // Plain relative path like "docs/guide.md"
    return { href: trimmed, safe: true };
  }

  const protocol = schemeMatch[1].toLowerCase() + ':';
  if (ALLOWED_PROTOCOLS.has(protocol)) {
    return { href: trimmed, safe: true };
  }

  return { href: '', safe: false };
}

export function slugifyHeading(text: string): string {
  const base = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'section';
}

function makeUniqueSlug(raw: string, seen: Map<string, number>): string {
  const base = slugifyHeading(raw);
  const count = seen.get(base) ?? 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}-${count + 1}`;
}

export function inlineNodesToPlainText(nodes: readonly InlineNode[]): string {
  let out = '';
  for (const node of nodes) {
    switch (node.type) {
      case 'text':
      case 'code':
        out += node.value;
        break;
      case 'image':
        out += node.alt;
        break;
      case 'strong':
      case 'em':
      case 'del':
      case 'link':
        out += inlineNodesToPlainText(node.children);
        break;
    }
  }
  return out;
}

function findClosingDelimiter(input: string, start: number, marker: string): number {
  let idx = start;
  while (idx < input.length) {
    if (input[idx] === '\\' && idx + 1 < input.length) {
      idx += 2;
      continue;
    }
    if (input[idx] === '`') {
      let ticks = 1;
      while (idx + ticks < input.length && input[idx + ticks] === '`') ticks += 1;
      const close = input.indexOf('`'.repeat(ticks), idx + ticks);
      if (close !== -1) {
        idx = close + ticks;
        continue;
      }
      idx += ticks;
      continue;
    }
    if (input.startsWith(marker, idx)) {
      return idx;
    }
    idx += 1;
  }
  return -1;
}

function parseLinkOrImage(
  input: string,
  start: number,
  isImage: boolean,
): { node: InlineNode; nextIndex: number } | null {
  const openBracket = isImage ? start + 1 : start;
  if (input[openBracket] !== '[') return null;

  let depth = 0;
  let closeBracket = -1;
  for (let i = openBracket; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === '\\' && i + 1 < input.length) {
      i += 1;
      continue;
    }
    if (ch === '[') depth += 1;
    else if (ch === ']') {
      depth -= 1;
      if (depth === 0) {
        closeBracket = i;
        break;
      }
    }
  }
  if (closeBracket === -1 || input[closeBracket + 1] !== '(') return null;

  let parenDepth = 1;
  let closeParen = -1;
  for (let i = closeBracket + 2; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === '\\' && i + 1 < input.length) {
      i += 1;
      continue;
    }
    if (ch === '(') parenDepth += 1;
    else if (ch === ')') {
      parenDepth -= 1;
      if (parenDepth === 0) {
        closeParen = i;
        break;
      }
    }
  }
  if (closeParen === -1) return null;

  const label = input.slice(openBracket + 1, closeBracket);
  let target = input.slice(closeBracket + 2, closeParen).trim();

  // Handle angle-bracketed URLs or optional "title" suffix.
  if (target.startsWith('<') && target.includes('>')) {
    target = target.slice(1, target.indexOf('>'));
  } else {
    const titleSplit = /^(\S+)\s+["'(]/.exec(target);
    if (titleSplit) {
      target = titleSplit[1];
    }
  }

  if (isImage) {
    return {
      node: { type: 'image', alt: label.trim(), src: target },
      nextIndex: closeParen + 1,
    };
  }

  const sanitized = sanitizeHref(target);
  return {
    node: {
      type: 'link',
      href: sanitized.href,
      safe: sanitized.safe,
      children: parseInline(label),
    },
    nextIndex: closeParen + 1,
  };
}

function pushText(nodes: InlineNode[], value: string): void {
  if (!value) return;
  const last = nodes[nodes.length - 1];
  if (last && last.type === 'text') {
    last.value += value;
  } else {
    nodes.push({ type: 'text', value });
  }
}

export function parseInline(input: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    // Backslash escape for ASCII punctuation.
    if (ch === '\\' && i + 1 < input.length && /[\\`*_{}[\]()#+\-.!|~>]/.test(input[i + 1])) {
      pushText(nodes, input[i + 1]);
      i += 2;
      continue;
    }

    // Inline code span (supports multi-backtick spans).
    if (ch === '`') {
      let tickLen = 1;
      while (i + tickLen < input.length && input[i + tickLen] === '`') tickLen += 1;
      const fence = '`'.repeat(tickLen);
      const close = input.indexOf(fence, i + tickLen);
      if (close !== -1) {
        let codeValue = input.slice(i + tickLen, close);
        if (codeValue.length >= 2 && codeValue.startsWith(' ') && codeValue.endsWith(' ')) {
          codeValue = codeValue.slice(1, -1);
        }
        nodes.push({ type: 'code', value: codeValue });
        i = close + tickLen;
        continue;
      }
      pushText(nodes, fence);
      i += tickLen;
      continue;
    }

    // Image ![alt](src)
    if (ch === '!' && input[i + 1] === '[') {
      const parsed = parseLinkOrImage(input, i, true);
      if (parsed) {
        nodes.push(parsed.node);
        i = parsed.nextIndex;
        continue;
      }
    }

    // Link [label](href)
    if (ch === '[') {
      const parsed = parseLinkOrImage(input, i, false);
      if (parsed) {
        nodes.push(parsed.node);
        i = parsed.nextIndex;
        continue;
      }
    }

    // Bold + Italic (***text*** or ___text___)
    if (input.startsWith('***', i) || input.startsWith('___', i)) {
      const marker = input.slice(i, i + 3);
      const close = findClosingDelimiter(input, i + 3, marker);
      if (close > i + 3) {
        nodes.push({
          type: 'strong',
          children: [{ type: 'em', children: parseInline(input.slice(i + 3, close)) }],
        });
        i = close + 3;
        continue;
      }
    }

    // Bold (**text** or __text__)
    if (input.startsWith('**', i) || input.startsWith('__', i)) {
      const marker = input.slice(i, i + 2);
      const close = findClosingDelimiter(input, i + 2, marker);
      if (close > i + 2) {
        nodes.push({
          type: 'strong',
          children: parseInline(input.slice(i + 2, close)),
        });
        i = close + 2;
        continue;
      }
    }

    // Strikethrough (~~text~~)
    if (input.startsWith('~~', i)) {
      const close = findClosingDelimiter(input, i + 2, '~~');
      if (close > i + 2) {
        nodes.push({
          type: 'del',
          children: parseInline(input.slice(i + 2, close)),
        });
        i = close + 2;
        continue;
      }
    }

    // Italic (*text* or _text_)
    if (ch === '*' || ch === '_') {
      const prev = i > 0 ? input[i - 1] : '';
      const next = i + 1 < input.length ? input[i + 1] : '';
      const canOpen =
        next !== '' &&
        !/\s/.test(next) &&
        (ch === '*' || !/[a-zA-Z0-9]/.test(prev));
      if (canOpen) {
        const close = findClosingDelimiter(input, i + 1, ch);
        if (close > i + 1 && !/\s/.test(input[close - 1])) {
          nodes.push({
            type: 'em',
            children: parseInline(input.slice(i + 1, close)),
          });
          i = close + 1;
          continue;
        }
      }
    }

    pushText(nodes, ch);
    i += 1;
  }

  return nodes;
}

const FENCE_RE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const HEADING_RE = /^ {0,3}(#{1,6})(?:\s+(.*?))?\s*#*\s*$/;
const HR_RE = /^ {0,3}(?:(\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/;
const BLOCKQUOTE_RE = /^ {0,3}>\s?(.*)$/;
const LIST_ITEM_RE = /^([ \t]*)([-*+]|\d+[.)])\s+(.*)$/;
const TASK_PREFIX_RE = /^\[([ xX])\]\s+(.*)$/;

function countIndent(raw: string): number {
  let width = 0;
  for (const ch of raw) {
    width += ch === '\t' ? 2 : 1;
  }
  return width;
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

function parseTableAlignments(line: string): TableAlign[] | null {
  if (!line.includes('|')) return null;
  const cells = splitTableRow(line);
  if (cells.length === 0) return null;
  const alignments: TableAlign[] = [];
  for (const cell of cells) {
    const trimmed = cell.trim();
    if (!/^:?-{1,}:?$/.test(trimmed)) return null;
    if (trimmed.startsWith(':') && trimmed.endsWith(':')) alignments.push('center');
    else if (trimmed.endsWith(':')) alignments.push('right');
    else if (trimmed.startsWith(':')) alignments.push('left');
    else alignments.push(null);
  }
  return alignments;
}

function isBlockStart(lines: string[], idx: number): boolean {
  const line = lines[idx];
  if (!line.trim()) return true;
  if (FENCE_RE.test(line)) return true;
  if (HEADING_RE.test(line)) return true;
  if (HR_RE.test(line)) return true;
  if (BLOCKQUOTE_RE.test(line)) return true;
  if (LIST_ITEM_RE.test(line)) return true;
  if (
    idx + 1 < lines.length &&
    line.includes('|') &&
    parseTableAlignments(lines[idx + 1]) !== null
  ) {
    return true;
  }
  return false;
}

type RawListEntry = {
  indent: number;
  ordered: boolean;
  start: number;
  task: boolean;
  checked: boolean;
  text: string;
  sourceLine: number;
};

function buildNestedList(entries: RawListEntry[], minIndent: number): ListBlockNode[] {
  const lists: ListBlockNode[] = [];
  let i = 0;

  while (i < entries.length) {
    const entry = entries[i];
    if (entry.indent < minIndent) break;

    const currentIndent = entry.indent;
    const currentOrdered = entry.ordered;
    const list: ListBlockNode = {
      type: 'list',
      ordered: currentOrdered,
      start: currentOrdered ? entry.start : 1,
      items: [],
      sourceLine: entry.sourceLine,
    };

    while (
      i < entries.length &&
      entries[i].indent === currentIndent &&
      entries[i].ordered === currentOrdered
    ) {
      const current = entries[i];
      i += 1;
      const childEntries: RawListEntry[] = [];
      while (i < entries.length && entries[i].indent > currentIndent) {
        childEntries.push(entries[i]);
        i += 1;
      }
      const item: ListItemNode = {
        text: parseInline(current.text),
        task: current.task,
        checked: current.checked,
        sourceLine: current.sourceLine,
        children:
          childEntries.length > 0
            ? buildNestedList(childEntries, childEntries[0].indent)
            : [],
      };
      list.items.push(item);
    }

    lists.push(list);
  }

  return lists;
}

function parseLines(
  lines: string[],
  lineOffset: number,
  seenSlugs: Map<string, number>,
): BlockNode[] {
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = FENCE_RE.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      const fenceChar = marker[0];
      const fenceLen = marker.length;
      const lang = fenceMatch[2].trim().split(/\s+/)[0] || '';
      const startLine = lineOffset + i;
      const codeLines: string[] = [];
      i += 1;
      const closeRe = new RegExp(`^ {0,3}${fenceChar}{${fenceLen},}\\s*$`);
      while (i < lines.length && !closeRe.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({
        type: 'code',
        lang,
        value: codeLines.join('\n'),
        sourceLine: startLine,
      });
      continue;
    }

    // Heading
    const headingMatch = HEADING_RE.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6;
      const rawText = (headingMatch[2] || '').trim();
      const children = parseInline(rawText);
      const plainText = inlineNodesToPlainText(children).trim();
      blocks.push({
        type: 'heading',
        level,
        text: plainText,
        slug: makeUniqueSlug(plainText, seenSlugs),
        children,
        sourceLine: lineOffset + i,
      });
      i += 1;
      continue;
    }

    // Horizontal rule
    if (HR_RE.test(line)) {
      blocks.push({ type: 'hr', sourceLine: lineOffset + i });
      i += 1;
      continue;
    }

    // GFM Table
    if (i + 1 < lines.length && line.includes('|')) {
      const alignments = parseTableAlignments(lines[i + 1]);
      if (alignments) {
        const startLine = lineOffset + i;
        const headerCells = splitTableRow(line);
        const colCount = Math.max(headerCells.length, alignments.length);
        const normAlignments: TableAlign[] = Array.from(
          { length: colCount },
          (_, idx) => alignments[idx] ?? null,
        );
        const headers: InlineNode[][] = Array.from({ length: colCount }, (_, idx) =>
          parseInline(headerCells[idx] ?? ''),
        );
        const rows: InlineNode[][][] = [];
        i += 2;
        while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
          const rowCells = splitTableRow(lines[i]);
          rows.push(
            Array.from({ length: colCount }, (_, idx) => parseInline(rowCells[idx] ?? '')),
          );
          i += 1;
        }
        blocks.push({
          type: 'table',
          alignments: normAlignments,
          headers,
          rows,
          sourceLine: startLine,
        });
        continue;
      }
    }

    // Blockquote
    if (BLOCKQUOTE_RE.test(line)) {
      const startLine = lineOffset + i;
      const quoteLines: string[] = [];
      while (i < lines.length && BLOCKQUOTE_RE.test(lines[i])) {
        const m = BLOCKQUOTE_RE.exec(lines[i])!;
        quoteLines.push(m[1]);
        i += 1;
      }
      blocks.push({
        type: 'blockquote',
        blocks: parseLines(quoteLines, startLine, seenSlugs),
        sourceLine: startLine,
      });
      continue;
    }

    // List (including nested & task lists)
    if (LIST_ITEM_RE.test(line)) {
      const entries: RawListEntry[] = [];
      while (i < lines.length) {
        const current = lines[i];
        if (!current.trim()) break;
        const listMatch = LIST_ITEM_RE.exec(current);
        if (listMatch) {
          const indent = countIndent(listMatch[1]);
          const marker = listMatch[2];
          const ordered = /^\d/.test(marker);
          const start = ordered ? Number.parseInt(marker, 10) || 1 : 1;
          let itemText = listMatch[3];
          let task = false;
          let checked = false;
          const taskMatch = TASK_PREFIX_RE.exec(itemText);
          if (taskMatch) {
            task = true;
            checked = taskMatch[1].toLowerCase() === 'x';
            itemText = taskMatch[2];
          }
          entries.push({
            indent,
            ordered,
            start,
            task,
            checked,
            text: itemText,
            sourceLine: lineOffset + i,
          });
          i += 1;
          continue;
        }
        // Continuation line indented inside previous item.
        if (/^[ \t]+/.test(current) && entries.length > 0 && !FENCE_RE.test(current)) {
          entries[entries.length - 1].text += ' ' + current.trim();
          i += 1;
          continue;
        }
        break;
      }
      const listBlocks = buildNestedList(entries, entries[0].indent);
      for (const lb of listBlocks) {
        blocks.push(lb);
      }
      continue;
    }

    // Paragraph
    const startLine = lineOffset + i;
    const paraLines: string[] = [line.trim()];
    i += 1;
    while (i < lines.length && !isBlockStart(lines, i)) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({
      type: 'paragraph',
      children: parseInline(paraLines.join(' ')),
      sourceLine: startLine,
    });
  }

  return blocks;
}

export function parseMarkdown(source: string): BlockNode[] {
  const normalized = normalizeNewlines(source);
  if (!normalized.trim()) return [];
  const lines = normalized.split('\n');
  return parseLines(lines, 0, new Map());
}

/**
 * Toggles a Markdown task list checkbox ([ ] <-> [x]) on the exact 0-based line index.
 * Ignores lines inside fenced code blocks and preserves original line endings.
 */
export function toggleTaskCheckbox(source: string, lineIndex: number): string {
  const lineEnding = source.includes('\r\n') ? '\r\n' : '\n';
  const lines = normalizeNewlines(source).split('\n');
  if (lineIndex < 0 || lineIndex >= lines.length) return source;

  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;

  for (let i = 0; i <= lineIndex; i += 1) {
    const l = lines[i];
    if (!inFence) {
      const m = FENCE_RE.exec(l);
      if (m) {
        inFence = true;
        fenceChar = m[1][0];
        fenceLen = m[1].length;
        if (i === lineIndex) return source;
      }
    } else {
      const closeRe = new RegExp(`^ {0,3}${fenceChar}{${fenceLen},}\\s*$`);
      if (closeRe.test(l)) {
        inFence = false;
      }
      if (i === lineIndex) return source;
    }
  }

  const target = lines[lineIndex];
  const updated = target.replace(
    /^([ \t]*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\]\s+.*)$/,
    (_, prefix: string, state: string, rest: string) =>
      `${prefix}${state.toLowerCase() === 'x' ? ' ' : 'x'}${rest}`,
  );
  if (updated === target) return source;
  lines[lineIndex] = updated;
  return lines.join(lineEnding);
}

function applyWrapAction(
  source: string,
  start: number,
  end: number,
  marker: string,
  placeholder: string,
): ToolbarResult {
  const mLen = marker.length;
  const selected = source.slice(start, end);

  // Case 1: markers sit directly outside the current selection.
  if (
    start >= mLen &&
    end + mLen <= source.length &&
    source.slice(start - mLen, start) === marker &&
    source.slice(end, end + mLen) === marker
  ) {
    const next = source.slice(0, start - mLen) + selected + source.slice(end + mLen);
    return { text: next, selectionStart: start - mLen, selectionEnd: end - mLen };
  }

  // Case 2: selection itself already starts and ends with the marker.
  if (
    selected.length >= mLen * 2 &&
    selected.startsWith(marker) &&
    selected.endsWith(marker)
  ) {
    const inner = selected.slice(mLen, selected.length - mLen);
    const next = source.slice(0, start) + inner + source.slice(end);
    return { text: next, selectionStart: start, selectionEnd: start + inner.length };
  }

  // Case 3: wrap selection (or placeholder if empty).
  const body = selected || placeholder;
  const inserted = `${marker}${body}${marker}`;
  const next = source.slice(0, start) + inserted + source.slice(end);
  return {
    text: next,
    selectionStart: start + mLen,
    selectionEnd: start + mLen + body.length,
  };
}

function applyLinePrefixAction(
  source: string,
  start: number,
  end: number,
  prefix: string,
  placeholder: string,
  mode: 'heading' | 'quote' | 'ul' | 'task',
): ToolbarResult {
  const lineStart = source.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const nextNl = source.indexOf('\n', end);
  const lineEnd = nextNl === -1 ? source.length : nextNl;
  const chunk = source.slice(lineStart, lineEnd);

  if (!chunk.trim()) {
    const inserted = `${prefix}${placeholder}`;
    const next = source.slice(0, lineStart) + inserted + source.slice(lineEnd);
    return {
      text: next,
      selectionStart: lineStart + prefix.length,
      selectionEnd: lineStart + inserted.length,
    };
  }

  const lines = chunk.split('\n');
  const nonEmpty = lines.filter((l) => l.trim().length > 0);
  const allHavePrefix = nonEmpty.every((l) => {
    if (mode === 'heading') return l.startsWith(prefix);
    if (mode === 'quote') return /^>\s?/.test(l);
    if (mode === 'ul') return /^[-*+]\s+/.test(l) && !/^[-*+]\s+\[[ xX]\]\s+/.test(l);
    return /^[-*+]\s+\[[ xX]\]\s+/.test(l);
  });

  const updated = lines.map((l) => {
    if (!l.trim()) return l;
    if (allHavePrefix) {
      if (mode === 'heading') return l.slice(prefix.length);
      if (mode === 'quote') return l.replace(/^>\s?/, '');
      if (mode === 'ul') return l.replace(/^[-*+]\s+/, '');
      return l.replace(/^[-*+]\s+\[[ xX]\]\s+/, '');
    }
    if (mode === 'heading') {
      return prefix + l.replace(/^#{1,6}\s+/, '');
    }
    if (mode === 'task') {
      const stripped = l.replace(/^[-*+]\s+/, '');
      return prefix + stripped;
    }
    if (mode === 'ul') {
      return prefix + l.replace(/^[-*+]\s+\[[ xX]\]\s+/, '');
    }
    return prefix + l;
  });

  const replacement = updated.join('\n');
  const next = source.slice(0, lineStart) + replacement + source.slice(lineEnd);
  return {
    text: next,
    selectionStart: lineStart,
    selectionEnd: lineStart + replacement.length,
  };
}

export function applyToolbarAction(
  source: string,
  selectionStart: number,
  selectionEnd: number,
  action: ToolbarActionId,
  placeholders: ToolbarPlaceholders = DEFAULT_PLACEHOLDERS,
): ToolbarResult {
  const safeStart = Math.max(0, Math.min(selectionStart, source.length));
  const safeEnd = Math.max(safeStart, Math.min(selectionEnd, source.length));
  const selected = source.slice(safeStart, safeEnd);

  switch (action) {
    case 'bold':
      return applyWrapAction(source, safeStart, safeEnd, '**', placeholders.bold);
    case 'italic':
      return applyWrapAction(source, safeStart, safeEnd, '*', placeholders.italic);
    case 'strike':
      return applyWrapAction(source, safeStart, safeEnd, '~~', placeholders.strike);
    case 'code':
      return applyWrapAction(source, safeStart, safeEnd, '`', placeholders.code);
    case 'h2':
      return applyLinePrefixAction(source, safeStart, safeEnd, '## ', placeholders.heading, 'heading');
    case 'h3':
      return applyLinePrefixAction(source, safeStart, safeEnd, '### ', placeholders.heading, 'heading');
    case 'quote':
      return applyLinePrefixAction(source, safeStart, safeEnd, '> ', placeholders.quote, 'quote');
    case 'ul':
      return applyLinePrefixAction(source, safeStart, safeEnd, '- ', placeholders.listItem, 'ul');
    case 'task':
      return applyLinePrefixAction(source, safeStart, safeEnd, '- [ ] ', placeholders.taskItem, 'task');
    case 'codeblock': {
      const before = source.slice(0, safeStart);
      const after = source.slice(safeEnd);
      const lead = before.length === 0 || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
      const trail = after.length === 0 || after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
      const body = selected || placeholders.codeBlock;
      const open = `${lead}\`\`\`\n`;
      const close = `\n\`\`\`${trail}`;
      const next = before + open + body + close + after;
      return {
        text: next,
        selectionStart: before.length + open.length,
        selectionEnd: before.length + open.length + body.length,
      };
    }
    case 'table': {
      const before = source.slice(0, safeStart);
      const after = source.slice(safeEnd);
      const lead = before.length === 0 || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
      const trail = after.length === 0 || after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
      const h1 = placeholders.tableHeader1;
      const h2 = placeholders.tableHeader2;
      const h3 = placeholders.tableHeader3;
      const c = placeholders.tableCell;
      const tableText = `| ${h1} | ${h2} | ${h3} |\n| --- | --- | --- |\n| ${c} | ${c} | ${c} |\n| ${c} | ${c} | ${c} |`;
      const next = before + lead + tableText + trail + after;
      const startPos = before.length + lead.length + 2;
      return {
        text: next,
        selectionStart: startPos,
        selectionEnd: startPos + h1.length,
      };
    }
    case 'link': {
      const isUrl = /^https?:\/\/\S+$/i.test(selected.trim());
      if (isUrl) {
        const label = placeholders.linkText;
        const inserted = `[${label}](${selected.trim()})`;
        const next = source.slice(0, safeStart) + inserted + source.slice(safeEnd);
        return {
          text: next,
          selectionStart: safeStart + 1,
          selectionEnd: safeStart + 1 + label.length,
        };
      }
      const label = selected || placeholders.linkText;
      const url = 'https://example.com';
      const inserted = `[${label}](${url})`;
      const next = source.slice(0, safeStart) + inserted + source.slice(safeEnd);
      const urlStart = safeStart + label.length + 3;
      return {
        text: next,
        selectionStart: urlStart,
        selectionEnd: urlStart + url.length,
      };
    }
    case 'hr': {
      const before = source.slice(0, safeStart);
      const after = source.slice(safeEnd);
      const lead = before.length === 0 || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
      const trail = after.length === 0 || after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
      const inserted = `${lead}---${trail}`;
      const next = before + inserted + after;
      const caret = before.length + inserted.length;
      return {
        text: next,
        selectionStart: caret,
        selectionEnd: caret,
      };
    }
  }
}

export function extractOutline(blocks: readonly BlockNode[]): OutlineItem[] {
  const outline: OutlineItem[] = [];
  const walk = (list: readonly BlockNode[]) => {
    for (const block of list) {
      if (block.type === 'heading') {
        outline.push({
          level: block.level,
          text: block.text,
          slug: block.slug,
          sourceLine: block.sourceLine,
        });
      } else if (block.type === 'blockquote') {
        walk(block.blocks);
      }
    }
  };
  walk(blocks);
  return outline;
}

export function extractDocumentTitle(blocks: readonly BlockNode[]): string | null {
  let fallback: string | null = null;
  for (const block of blocks) {
    if (block.type === 'heading') {
      if (block.level === 1 && block.text.trim()) return block.text.trim();
      if (!fallback && block.text.trim()) fallback = block.text.trim();
    }
  }
  return fallback;
}

export function sanitizeFilename(
  rawTitle: string | null,
  ext: 'md' | 'html',
  fallback = 'untitled-document',
): string {
  const base = (rawTitle || fallback)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${base || fallback}.${ext}`;
}

export function computeStats(
  source: string,
  blocks: readonly BlockNode[],
  goalTarget = DEFAULT_WORD_GOAL,
): DocumentStats {
  const safeGoal =
    Number.isFinite(goalTarget) && goalTarget > 0
      ? Math.max(MIN_WORD_GOAL, Math.min(MAX_WORD_GOAL, Math.round(goalTarget)))
      : DEFAULT_WORD_GOAL;

  let headings = 0;
  let paragraphs = 0;
  let tasksTotal = 0;
  let tasksDone = 0;
  const textFragments: string[] = [];
  const sentenceFragments: string[] = [];

  const walkList = (list: ListBlockNode) => {
    for (const item of list.items) {
      if (item.task) {
        tasksTotal += 1;
        if (item.checked) tasksDone += 1;
      }
      textFragments.push(inlineNodesToPlainText(item.text));
      for (const child of item.children) {
        walkList(child);
      }
    }
  };

  const walkBlocks = (list: readonly BlockNode[]) => {
    for (const block of list) {
      switch (block.type) {
        case 'heading':
          headings += 1;
          textFragments.push(block.text);
          break;
        case 'paragraph': {
          paragraphs += 1;
          const pText = inlineNodesToPlainText(block.children);
          textFragments.push(pText);
          sentenceFragments.push(pText);
          break;
        }
        case 'blockquote':
          walkBlocks(block.blocks);
          break;
        case 'list':
          walkList(block);
          break;
        case 'table':
          for (const h of block.headers) textFragments.push(inlineNodesToPlainText(h));
          for (const r of block.rows) {
            for (const c of r) textFragments.push(inlineNodesToPlainText(c));
          }
          break;
        case 'code':
          textFragments.push(block.value);
          break;
        case 'hr':
          break;
      }
    }
  };

  walkBlocks(blocks);

  const plainText = textFragments.join('\n').trim();
  const wordMatches = plainText.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  const words = wordMatches ? wordMatches.length : 0;

  // Count sentences across prose paragraphs (excluding table cells, headings, code, and list markers).
  let sentences = 0;
  for (const frag of sentenceFragments) {
    const trimmed = frag.trim();
    if (!trimmed) continue;
    const matches = trimmed.match(/[.!?…]+(?=\s|$)/g);
    sentences += matches ? matches.length : 1;
  }

  const chars = source.length;
  const charsNoSpaces = source.replace(/\s+/g, '').length;
  const readingMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / READING_WPM));
  const speakingMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / SPEAKING_WPM));
  const goalFraction = Math.min(1, words / safeGoal);

  return {
    words,
    chars,
    charsNoSpaces,
    sentences,
    paragraphs,
    headings,
    tasksTotal,
    tasksDone,
    readingMinutes,
    speakingMinutes,
    goalTarget: safeGoal,
    goalFraction,
    goalReached: words >= safeGoal,
  };
}

function renderInlineToHtml(nodes: readonly InlineNode[], imageLabelPrefix: string): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
          return escapeHtml(node.value);
        case 'code':
          return `<code>${escapeHtml(node.value)}</code>`;
        case 'strong':
          return `<strong>${renderInlineToHtml(node.children, imageLabelPrefix)}</strong>`;
        case 'em':
          return `<em>${renderInlineToHtml(node.children, imageLabelPrefix)}</em>`;
        case 'del':
          return `<del>${renderInlineToHtml(node.children, imageLabelPrefix)}</del>`;
        case 'link': {
          const inner = renderInlineToHtml(node.children, imageLabelPrefix);
          if (!node.safe) {
            return `<span class="unsafe-link">${inner}</span>`;
          }
          const rel = /^https?:/i.test(node.href) ? ' rel="noopener noreferrer" target="_blank"' : '';
          return `<a href="${escapeHtml(node.href)}"${rel}>${inner}</a>`;
        }
        case 'image':
          return `<span class="md-image-alt">[${escapeHtml(imageLabelPrefix)}: ${escapeHtml(node.alt || node.src)}]</span>`;
      }
    })
    .join('');
}

function renderListToHtml(list: ListBlockNode, imageLabelPrefix: string): string {
  const tag = list.ordered ? 'ol' : 'ul';
  const startAttr = list.ordered && list.start !== 1 ? ` start="${list.start}"` : '';
  const hasTask = list.items.some((item) => item.task);
  const cls = hasTask ? ' class="task-list"' : '';
  const items = list.items
    .map((item) => {
      const content = renderInlineToHtml(item.text, imageLabelPrefix);
      const children = item.children.map((c) => renderListToHtml(c, imageLabelPrefix)).join('\n');
      if (item.task) {
        const checked = item.checked ? ' checked' : '';
        return `<li class="task-item"><input type="checkbox" disabled${checked} /> <span>${content}</span>${children ? `\n${children}` : ''}</li>`;
      }
      return `<li>${content}${children ? `\n${children}` : ''}</li>`;
    })
    .join('\n');
  return `<${tag}${startAttr}${cls}>\n${items}\n</${tag}>`;
}

export function renderBlocksToHtml(
  blocks: readonly BlockNode[],
  imageLabelPrefix = 'Image',
): string {
  return blocks
    .map((block) => {
      switch (block.type) {
        case 'heading': {
          const inner = renderInlineToHtml(block.children, imageLabelPrefix);
          return `<h${block.level} id="${escapeHtml(block.slug)}">${inner}</h${block.level}>`;
        }
        case 'paragraph':
          return `<p>${renderInlineToHtml(block.children, imageLabelPrefix)}</p>`;
        case 'hr':
          return '<hr />';
        case 'code': {
          const langClass = block.lang
            ? ` class="language-${escapeHtml(block.lang.replace(/[^a-zA-Z0-9_-]/g, ''))}"`
            : '';
          return `<pre><code${langClass}>${escapeHtml(block.value)}</code></pre>`;
        }
        case 'blockquote':
          return `<blockquote>\n${renderBlocksToHtml(block.blocks, imageLabelPrefix)}\n</blockquote>`;
        case 'list':
          return renderListToHtml(block, imageLabelPrefix);
        case 'table': {
          const alignStyle = (a: TableAlign) =>
            a ? ` style="text-align:${a}"` : '';
          const head = block.headers
            .map(
              (cell, idx) =>
                `<th${alignStyle(block.alignments[idx])}>${renderInlineToHtml(cell, imageLabelPrefix)}</th>`,
            )
            .join('');
          const body = block.rows
            .map(
              (row) =>
                `<tr>${row
                  .map(
                    (cell, idx) =>
                      `<td${alignStyle(block.alignments[idx])}>${renderInlineToHtml(cell, imageLabelPrefix)}</td>`,
                  )
                  .join('')}</tr>`,
            )
            .join('\n');
          return `<table>\n<thead><tr>${head}</tr></thead>\n<tbody>\n${body}\n</tbody>\n</table>`;
        }
      }
    })
    .join('\n\n');
}

export function exportStandaloneHtml(source: string, options: HtmlExportOptions): string {
  const blocks = parseMarkdown(source);
  const bodyHtml = renderBlocksToHtml(blocks, options.imageLabelPrefix || 'Image');
  const title = escapeHtml(options.title || 'Markdown Document');
  const langCode = escapeHtml(options.langCode || 'en');
  const accent = ACCENT_HEX[options.accent] || ACCENT_HEX.indigo;
  const maxWidth =
    options.width === 'narrow' ? '60ch' : options.width === 'balanced' ? '72ch' : '96ch';
  const fontStack =
    options.font === 'serif'
      ? "Georgia, 'Iowan Old Style', 'Times New Roman', serif"
      : options.font === 'mono'
        ? "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace"
        : "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

  return `<!doctype html>
<html lang="${langCode}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <style>
    :root { --accent: ${accent}; }
    body { margin: 0; padding: 3rem 1.5rem; background: #fafaf9; color: #1c1917; font-family: ${fontStack}; line-height: 1.7; }
    main { max-width: ${maxWidth}; margin: 0 auto; background: #ffffff; padding: 2.5rem; border-radius: 12px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
    h1, h2, h3, h4 { color: #0f172a; line-height: 1.3; margin-top: 1.8em; margin-bottom: 0.6em; }
    h1 { margin-top: 0; font-size: 2rem; border-bottom: 2px solid var(--accent); padding-bottom: 0.4rem; }
    h2 { font-size: 1.45rem; }
    h3 { font-size: 1.18rem; }
    a { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; }
    blockquote { margin: 1.25rem 0; padding: 0.6rem 1rem; border-left: 3px solid var(--accent); background: #f8fafc; color: #475569; }
    code { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 0.9em; background: #f1f5f9; padding: 0.15em 0.35em; border-radius: 4px; }
    pre { background: #0f172a; color: #f8fafc; padding: 1rem; border-radius: 8px; overflow-x: auto; }
    pre code { background: transparent; padding: 0; color: inherit; }
    table { width: 100%; border-collapse: collapse; margin: 1.25rem 0; }
    th, td { border: 1px solid #e2e8f0; padding: 0.55rem 0.75rem; }
    th { background: #f8fafc; text-align: left; }
    hr { border: none; border-top: 1px solid #e2e8f0; margin: 2rem 0; }
    .task-list { list-style: none; padding-left: 0.25rem; }
    .task-item { display: flex; gap: 0.5rem; align-items: baseline; }
    .unsafe-link { text-decoration: line-through; color: #94a3b8; }
    .md-image-alt { display: inline-block; padding: 0.15rem 0.5rem; border: 1px dashed #cbd5e1; border-radius: 4px; font-size: 0.88em; color: #64748b; }
  </style>
</head>
<body>
  <main>
${bodyHtml}
  </main>
</body>
</html>`;
}

export function validateUpload(filename: string, sizeBytes: number): UploadErrorCode | null {
  if (!/\.(md|markdown|txt)$/i.test(filename)) return 'type';
  if (sizeBytes > MAX_UPLOAD_BYTES) return 'size';
  return null;
}

export function isValidWordGoal(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_WORD_GOAL && value <= MAX_WORD_GOAL;
}

export function getLineCharOffset(source: string, lineIndex: number): number {
  if (lineIndex <= 0) return 0;
  let offset = 0;
  let currentLine = 0;
  while (offset < source.length && currentLine < lineIndex) {
    const nl = source.indexOf('\n', offset);
    if (nl === -1) return source.length;
    offset = nl + 1;
    currentLine += 1;
  }
  return offset;
}

const TEMPLATE_PRODUCT_SPEC = `# RFC: Offline Draft Sync Engine

A calm, local-first sync layer that keeps **long-form writing** fast on flaky networks without surprising *merge conflicts*.

> Design principle: write straight to disk first, reconcile quietly in the background, and never block the cursor.

## Goals & Non-Goals

- Sub-16 ms keystroke latency across documents up to 50,000 words
- Deterministic conflict resolution using per-block CRDT timestamps
  - Works seamlessly across desktop and mobile web tabs
  - Zero ~~silent overwrites~~ when returning from offline mode

## Sync Targets

| Metric | Target | Fallback |
| :--- | :---: | ---: |
| Local save latency | 8 ms | 16 ms |
| Sync retry backoff | 2 s | 30 s |
| Payload size | 12 KB | 64 KB |

## Implementation Checklist

- [x] Define immutable snapshot schema and version header
- [x] Benchmark diff patching on 10,000-word drafts
- [ ] Add end-to-end conflict recovery simulation
- [ ] Publish migration notes on [internal docs](https://example.com/docs/sync-engine)

## Snapshot Envelope

\`\`\`ts
export interface DraftSnapshot {
  id: string;
  revision: number;
  updatedAt: string;
  body: string;
}
\`\`\`

---

Reviewers can leave feedback directly inside the draft before Friday.`;

const TEMPLATE_BLOG_ARTICLE = `# Why Calm Writing Interfaces Help You Think Better

Most editors compete for your attention with sidebars, pop-ups, and flashing status badges. When you remove the noise, **clarity shows up faster**.

## Start with Structure, Not Styling

Write the outline in plain Markdown first:

1. Capture the single core question you want to answer.
2. Draft rough paragraphs without pausing to tweak fonts.
3. Read the finished piece in *Preview Only* mode to catch rhythm issues.

> Good writing tools disappear once your hands find the keyboard.

## A Simple Revision Routine

- [x] Cut filler adjectives from the opening paragraph
- [ ] Verify every example uses concrete numbers
- [ ] Read the final draft aloud for natural pacing

When the draft feels balanced, export clean HTML or keep the portable \`.md\` source right beside your notes.`;

const TEMPLATE_DAILY_LOG = `# Daily Work Log

## Top Priorities

- [ ] Finish API error handling review
- [ ] Draft release notes for v2.4
- [x] Triage overnight customer tickets

## Focus Notes

Spent the morning simplifying the onboarding flow. Reduced two optional steps into a single screen and kept copy under **40 words**.

| Time Block | Focus Area | Status |
| :--- | :--- | ---: |
| 09:00 – 11:00 | Onboarding copy | Done |
| 13:30 – 15:00 | Spec review | In progress |

## End-of-Day Reflection

- What moved the needle today?
- What should wait until tomorrow?`;

export function getTemplateContent(id: TemplateId): string {
  switch (id) {
    case 'product_spec':
      return TEMPLATE_PRODUCT_SPEC;
    case 'blog_article':
      return TEMPLATE_BLOG_ARTICLE;
    case 'daily_log':
      return TEMPLATE_DAILY_LOG;
    case 'blank':
      return '';
  }
}
