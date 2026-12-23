export const MAX_MD_LENGTH = 500_000;

export type Inline =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'strong'; children: Inline[] }
  | { type: 'em'; children: Inline[] }
  | { type: 'del'; children: Inline[] }
  | { type: 'link'; url: string; title?: string; children: Inline[] }
  | { type: 'image'; url: string; alt: string; title?: string };

export type TableAlign = 'left' | 'center' | 'right' | null;

export type ListItem = {
  children: Block[];
  checked?: boolean;
};

export type Block =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; children: Inline[]; slug: string }
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'code'; lang: string; value: string }
  | { type: 'blockquote'; children: Block[] }
  | { type: 'list'; ordered: boolean; start: number; items: ListItem[] }
  | { type: 'table'; align: TableAlign[]; headers: Inline[][]; rows: Inline[][][] }
  | { type: 'hr' };

export type RenderOptions = {
  fullDocument?: boolean;
  title?: string;
  headingIds?: boolean;
};

export type ToHtmlResult = {
  html: string;
  blocks: Block[];
  headings: number;
  words: number;
};

const MAX_BLOCK_DEPTH = 32;
const MAX_INLINE_DEPTH = 16;

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Allows only https://, http://, mailto:, #fragment, or single-leading-/ relative URLs.
 * Rejects control characters and blocks javascript:, data:, vbscript:, protocol-relative //, and /\ (browsers read a backslash as a slash).
 */
export function sanitizeUrl(rawUrl: string): string | null {
  let trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('<') && trimmed.endsWith('>') && trimmed.length >= 2) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  if (!trimmed) return null;

  // Reject ASCII control characters (prevents obfuscated schemes like java\tscript:)
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;

  if (/^(?:https?:\/\/|mailto:|#|\/(?![\/\\]))/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

/**
 * Splits a link or image destination into its URL and optional title: `url`, `<url>`, `url "title"`,
 * `url 'title'` or `url (title)`. Returns null when the text after the URL is not a valid title.
 */
function parseLinkDestination(raw: string): { url: string; title?: string } | null {
  const text = raw.trim();
  const match = text.startsWith('<')
    ? /^<([^>]*)>\s*([\s\S]*)$/.exec(text)
    : /^(\S*)\s*([\s\S]*)$/.exec(text);
  if (!match) return null;
  const url = match[1];
  const rest = match[2].trim();
  if (rest === '') return { url };
  const titled = /^(?:"([^"]*)"|'([^']*)'|\(([^()]*)\))$/.exec(rest);
  if (!titled) return null;
  const title = titled[1] ?? titled[2] ?? titled[3];
  return title ? { url, title } : { url };
}

export function slugifyHeading(text: string): string {
  const slug = text
    .normalize('NFD')
    // Remove accents from Latin letters only, so Japanese dakuten and Indic vowel signs stay intact.
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    // Keep letters, marks and digits from every script, so Japanese, Korean, Cyrillic and Greek headings get readable ids.
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .normalize('NFC');
  return /[\p{L}\p{N}]/u.test(slug) ? slug : 'section';
}

function inlinesToPlainText(inlines: Inline[]): string {
  let out = '';
  for (const node of inlines) {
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
        out += inlinesToPlainText(node.children);
        break;
    }
  }
  return out;
}

function isAsciiWordChar(ch: string | undefined): boolean {
  return ch !== undefined && /[a-zA-Z0-9]/.test(ch);
}

function isWhitespaceChar(ch: string | undefined): boolean {
  return ch === undefined || /\s/.test(ch);
}

function findMatchingBracket(text: string, openIndex: number): number {
  let depth = 1;
  let i = openIndex + 1;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\' && i + 1 < text.length) {
      i += 2;
      continue;
    }
    if (ch === '`') {
      let ticks = 0;
      while (i + ticks < text.length && text[i + ticks] === '`') ticks++;
      const closeTicks = findClosingBackticks(text, i + ticks, ticks);
      if (closeTicks !== -1) {
        i = closeTicks + ticks;
        continue;
      }
      i += ticks;
      continue;
    }
    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }
  return -1;
}

function findClosingBackticks(text: string, start: number, tickCount: number): number {
  let i = start;
  while (i < text.length) {
    if (text[i] === '`') {
      let run = 0;
      while (i + run < text.length && text[i + run] === '`') run++;
      if (run === tickCount) return i;
      i += run;
      continue;
    }
    i++;
  }
  return -1;
}

function findClosingParen(text: string, openParenIndex: number): number {
  let depth = 1;
  let i = openParenIndex + 1;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\\' && i + 1 < text.length) {
      i += 2;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }
  return -1;
}

function findClosingDelimiter(text: string, start: number, delim: string): number {
  const len = delim.length;
  const ch = delim[0];
  let inSingle = false;
  let inDouble = false;
  let i = start;

  while (i <= text.length - len) {
    const cur = text[i];
    if (cur === '\\' && i + 1 < text.length) {
      i += 2;
      continue;
    }
    if (cur === '`') {
      let ticks = 0;
      while (i + ticks < text.length && text[i + ticks] === '`') ticks++;
      const closeTicks = findClosingBackticks(text, i + ticks, ticks);
      if (closeTicks !== -1) {
        i = closeTicks + ticks;
        continue;
      }
      i += ticks;
      continue;
    }

    if (len === 1 && (ch === '*' || ch === '_')) {
      if (text[i] === ch && text[i + 1] === ch) {
        if (inDouble && !isWhitespaceChar(text[i - 1])) {
          inDouble = false;
          i += 2;
          continue;
        }
        if (!inDouble && !isWhitespaceChar(text[i + 2])) {
          inDouble = true;
          i += 2;
          continue;
        }
      }
      if (text[i] === ch && !inDouble) {
        if (ch === '_' && isAsciiWordChar(text[i + 1])) {
          i++;
          continue;
        }
        if (!isWhitespaceChar(text[i - 1]) && i > start) {
          return i;
        }
      }
      i++;
      continue;
    }

    if (len === 2 && (ch === '*' || ch === '_')) {
      if (text.startsWith(delim, i)) {
        if (inSingle && text[i + 2] === ch && !isWhitespaceChar(text[i - 1])) {
          inSingle = false;
          i += 1;
          continue;
        }
        if (ch === '_' && isAsciiWordChar(text[i + 2])) {
          i += 2;
          continue;
        }
        if (!isWhitespaceChar(text[i - 1]) && i > start) {
          return i;
        }
      }
      if (text[i] === ch) {
        if (!inSingle && !isWhitespaceChar(text[i + 1])) {
          inSingle = true;
        } else if (inSingle && !isWhitespaceChar(text[i - 1])) {
          inSingle = false;
        }
      }
      i++;
      continue;
    }

    if (text.startsWith(delim, i)) {
      if (!isWhitespaceChar(text[i - 1]) && i > start) {
        return i;
      }
    }
    i++;
  }
  return -1;
}

function pushText(nodes: Inline[], value: string): void {
  if (!value) return;
  const last = nodes[nodes.length - 1];
  if (last && last.type === 'text') {
    last.value += value;
  } else {
    nodes.push({ type: 'text', value });
  }
}

export function parseInlines(input: string, depth = 0): Inline[] {
  if (!input) return [];
  if (depth > MAX_INLINE_DEPTH) return [{ type: 'text', value: input }];

  const nodes: Inline[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    // Backslash escape for ASCII punctuation
    if (ch === '\\' && i + 1 < input.length && /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/.test(input[i + 1])) {
      pushText(nodes, input[i + 1]);
      i += 2;
      continue;
    }

    // Inline code
    if (ch === '`') {
      let ticks = 0;
      while (i + ticks < input.length && input[i + ticks] === '`') ticks++;
      const closeIdx = findClosingBackticks(input, i + ticks, ticks);
      if (closeIdx !== -1) {
        let code = input.slice(i + ticks, closeIdx);
        if (code.length >= 2 && code.startsWith(' ') && code.endsWith(' ') && /[^ ]/.test(code)) {
          code = code.slice(1, -1);
        }
        nodes.push({ type: 'code', value: code });
        i = closeIdx + ticks;
        continue;
      }
      pushText(nodes, input.slice(i, i + ticks));
      i += ticks;
      continue;
    }

    // Image: ![alt](url)
    if (ch === '!' && input[i + 1] === '[') {
      const closeBracket = findMatchingBracket(input, i + 1);
      if (closeBracket !== -1 && input[closeBracket + 1] === '(') {
        const closeParen = findClosingParen(input, closeBracket + 1);
        if (closeParen !== -1) {
          const alt = input.slice(i + 2, closeBracket);
          const destination = parseLinkDestination(input.slice(closeBracket + 2, closeParen));
          const safeUrl = destination ? sanitizeUrl(destination.url) : null;
          if (safeUrl) {
            const title = destination?.title;
            nodes.push(
              title ? { type: 'image', url: safeUrl, alt, title } : { type: 'image', url: safeUrl, alt },
            );
          } else {
            pushText(nodes, alt);
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Link: [text](url)
    if (ch === '[') {
      const closeBracket = findMatchingBracket(input, i);
      if (closeBracket !== -1 && input[closeBracket + 1] === '(') {
        const closeParen = findClosingParen(input, closeBracket + 1);
        if (closeParen !== -1) {
          const label = input.slice(i + 1, closeBracket);
          const destination = parseLinkDestination(input.slice(closeBracket + 2, closeParen));
          const safeUrl = destination ? sanitizeUrl(destination.url) : null;
          const children = parseInlines(label, depth + 1);
          if (safeUrl) {
            const title = destination?.title;
            nodes.push(
              title
                ? { type: 'link', url: safeUrl, title, children }
                : { type: 'link', url: safeUrl, children },
            );
          } else {
            for (const child of children) {
              if (child.type === 'text') pushText(nodes, child.value);
              else nodes.push(child);
            }
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Double delimiters: **, __, ~~
    if (
      (input.startsWith('**', i) || input.startsWith('__', i) || input.startsWith('~~', i)) &&
      !isWhitespaceChar(input[i + 2])
    ) {
      const delim = input.slice(i, i + 2);
      const canOpen = delim !== '__' || !isAsciiWordChar(input[i - 1]);
      if (canOpen) {
        const closeIdx = findClosingDelimiter(input, i + 2, delim);
        if (closeIdx !== -1) {
          const inner = input.slice(i + 2, closeIdx);
          const children = parseInlines(inner, depth + 1);
          const type = delim === '~~' ? 'del' : 'strong';
          nodes.push({ type, children });
          i = closeIdx + 2;
          continue;
        }
      }
    }

    // Single delimiters: *, _
    if ((ch === '*' || ch === '_') && !isWhitespaceChar(input[i + 1])) {
      const canOpen = ch !== '_' || !isAsciiWordChar(input[i - 1]);
      if (canOpen) {
        const closeIdx = findClosingDelimiter(input, i + 1, ch);
        if (closeIdx !== -1) {
          const inner = input.slice(i + 1, closeIdx);
          nodes.push({ type: 'em', children: parseInlines(inner, depth + 1) });
          i = closeIdx + 1;
          continue;
        }
      }
    }

    // Consume plain text until next special character
    const nextSpecial = input.slice(i + 1).search(/[\\`![*_~]/);
    if (nextSpecial === -1) {
      pushText(nodes, input.slice(i));
      break;
    }
    pushText(nodes, input.slice(i, i + 1 + nextSpecial));
    i += 1 + nextSpecial;
  }

  return nodes;
}

const HR_PATTERN = /^\s{0,3}(?:(\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/;
const HEADING_PATTERN = /^\s{0,3}(#{1,6})(?:$|\s+(.*))$/;
const FENCE_PATTERN = /^\s{0,3}(`{3,}|~{3,})(.*)$/;
const BLOCKQUOTE_PATTERN = /^\s{0,3}>\s?(.*)$/;
const UL_PATTERN = /^(\s*)([-*+])\s+(.*)$/;
const OL_PATTERN = /^(\s*)(\d{1,9})\.\s+(.*)$/;
const TASK_PREFIX_PATTERN = /^\[([ xX])\]\s+(.*)$/;

function splitTableRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) {
    let backslashes = 0;
    for (let k = s.length - 2; k >= 0 && s[k] === '\\'; k--) backslashes++;
    if (backslashes % 2 === 0) s = s.slice(0, -1);
  }

  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') {
      current += '|';
      i++;
      continue;
    }
    if (s[i] === '|') {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += s[i];
  }
  cells.push(current.trim());
  return cells;
}

function parseTableSeparator(line: string): TableAlign[] | null {
  if (!line.includes('|')) return null;
  const cells = splitTableRow(line);
  if (cells.length === 0) return null;
  const aligns: TableAlign[] = [];
  for (const cell of cells) {
    const match = /^(:?)-{1,}(:?)$/.exec(cell);
    if (!match) return null;
    const left = match[1] === ':';
    const right = match[2] === ':';
    if (left && right) aligns.push('center');
    else if (left) aligns.push('left');
    else if (right) aligns.push('right');
    else aligns.push(null);
  }
  return aligns;
}

function matchListStart(line: string): {
  ordered: boolean;
  indent: number;
  start: number;
  contentIndent: number;
  text: string;
} | null {
  const ul = UL_PATTERN.exec(line);
  if (ul) {
    return {
      ordered: false,
      indent: ul[1].length,
      start: 1,
      contentIndent: ul[1].length + 2,
      text: ul[3],
    };
  }
  const ol = OL_PATTERN.exec(line);
  if (ol) {
    return {
      ordered: true,
      indent: ol[1].length,
      start: Number(ol[2]),
      contentIndent: ol[1].length + ol[2].length + 2,
      text: ol[3],
    };
  }
  return null;
}

function isBlockStart(lines: string[], index: number): boolean {
  const line = lines[index];
  if (/^\s*$/.test(line)) return true;
  if (FENCE_PATTERN.test(line)) return true;
  if (HR_PATTERN.test(line)) return true;
  if (HEADING_PATTERN.test(line)) return true;
  if (BLOCKQUOTE_PATTERN.test(line)) return true;
  if (UL_PATTERN.test(line) || OL_PATTERN.test(line)) return true;
  if (
    index + 1 < lines.length &&
    line.includes('|') &&
    parseTableSeparator(lines[index + 1]) !== null
  ) {
    return true;
  }
  return false;
}

function parseBlocks(lines: string[], depth = 0): Block[] {
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (/^\s*$/.test(line)) {
      i++;
      continue;
    }

    // Fenced code block
    const fenceMatch = FENCE_PATTERN.exec(line);
    if (fenceMatch) {
      const fence = fenceMatch[1];
      const fenceChar = fence[0];
      const fenceLen = fence.length;
      const info = fenceMatch[2].trim();
      if (!(fenceChar === '`' && info.includes('`'))) {
        const rawLang = info.split(/\s+/)[0] || '';
        const lang = rawLang.replace(/[^a-zA-Z0-9_+-]/g, '');
        const codeLines: string[] = [];
        i++;
        while (i < lines.length) {
          const closeMatch = FENCE_PATTERN.exec(lines[i]);
          if (
            closeMatch &&
            closeMatch[1][0] === fenceChar &&
            closeMatch[1].length >= fenceLen &&
            closeMatch[2].trim() === ''
          ) {
            i++;
            break;
          }
          codeLines.push(lines[i]);
          i++;
        }
        blocks.push({ type: 'code', lang, value: codeLines.join('\n') });
        continue;
      }
    }

    // Horizontal rule (before list so `---` / `***` / `- - -` are <hr>)
    if (HR_PATTERN.test(line)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Heading
    const headingMatch = HEADING_PATTERN.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6;
      const rawText = (headingMatch[2] ?? '').replace(/\s+#+\s*$/, '').trim();
      const children = parseInlines(rawText);
      const slug = slugifyHeading(inlinesToPlainText(children));
      blocks.push({ type: 'heading', level, children, slug });
      i++;
      continue;
    }

    // Blockquote
    if (BLOCKQUOTE_PATTERN.test(line) && depth < MAX_BLOCK_DEPTH) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const bq = BLOCKQUOTE_PATTERN.exec(lines[i]);
        if (!bq) break;
        quoteLines.push(bq[1]);
        i++;
      }
      blocks.push({ type: 'blockquote', children: parseBlocks(quoteLines, depth + 1) });
      continue;
    }

    // GFM Pipe Table
    if (i + 1 < lines.length && line.includes('|')) {
      const align = parseTableSeparator(lines[i + 1]);
      const headerCells = splitTableRow(line);
      if (align && headerCells.length === align.length) {
        const headers = headerCells.map((cell) => parseInlines(cell));
        const rows: Inline[][][] = [];
        i += 2;
        while (i < lines.length && !isBlockStart(lines, i) && lines[i].includes('|')) {
          const rawCells = splitTableRow(lines[i]);
          const row: Inline[][] = [];
          for (let col = 0; col < align.length; col++) {
            row.push(parseInlines(rawCells[col] ?? ''));
          }
          rows.push(row);
          i++;
        }
        blocks.push({ type: 'table', align, headers, rows });
        continue;
      }
    }

    // Lists (ordered & unordered + GFM task lists)
    const firstList = matchListStart(line);
    if (firstList && depth < MAX_BLOCK_DEPTH) {
      const ordered = firstList.ordered;
      const start = firstList.start;
      const baseIndent = firstList.indent;
      const items: ListItem[] = [];

      while (i < lines.length) {
        const itemHead = matchListStart(lines[i]);
        if (!itemHead || itemHead.ordered !== ordered || itemHead.indent !== baseIndent) {
          break;
        }

        let itemFirstText = itemHead.text;
        let checked: boolean | undefined;
        const taskMatch = TASK_PREFIX_PATTERN.exec(itemFirstText);
        if (taskMatch) {
          checked = taskMatch[1].toLowerCase() === 'x';
          itemFirstText = taskMatch[2];
        }

        const itemLines: string[] = [itemFirstText];
        i++;

        while (i < lines.length) {
          const nextLine = lines[i];
          if (/^\s*$/.test(nextLine)) {
            // Look ahead past blank lines to see if same list continues
            let look = i + 1;
            while (look < lines.length && /^\s*$/.test(lines[look])) look++;
            if (look < lines.length) {
              const leadingSpaces = /^(\s*)/.exec(lines[look])![1].length;
              if (leadingSpaces >= itemHead.contentIndent) {
                itemLines.push('');
                i++;
                continue;
              }
            }
            break;
          }

          const nextHead = matchListStart(nextLine);
          if (nextHead && nextHead.indent <= baseIndent) break;

          const leadingSpaces = /^(\s*)/.exec(nextLine)![1].length;
          if (leadingSpaces >= itemHead.contentIndent) {
            itemLines.push(nextLine.slice(itemHead.contentIndent));
            i++;
            continue;
          }

          if (isBlockStart(lines, i)) break;
          itemLines.push(nextLine.trim());
          i++;
        }

        const itemBlocks = parseBlocks(itemLines, depth + 1);
        items.push(checked === undefined ? { children: itemBlocks } : { children: itemBlocks, checked });

        // Skip single blank line between list items if next item belongs to same list
        if (i < lines.length && /^\s*$/.test(lines[i])) {
          let look = i + 1;
          while (look < lines.length && /^\s*$/.test(lines[look])) look++;
          if (look < lines.length) {
            const nextHead = matchListStart(lines[look]);
            if (nextHead && nextHead.ordered === ordered && nextHead.indent === baseIndent) {
              i = look;
            }
          }
        }
      }

      blocks.push({ type: 'list', ordered, start, items });
      continue;
    }

    // Paragraph
    const paraLines: string[] = [line.trim()];
    i++;
    while (i < lines.length && !isBlockStart(lines, i)) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push({ type: 'paragraph', children: parseInlines(paraLines.join(' ')) });
  }

  return blocks;
}

function assignUniqueHeadingSlugs(blocks: Block[], used = new Set<string>()): void {
  for (const block of blocks) {
    if (block.type === 'heading') {
      // Skip every id already handed out, including suffixed ids such as "intro-1" taken by an earlier heading.
      const base = block.slug || 'section';
      let candidate = base;
      for (let n = 1; used.has(candidate); n++) candidate = `${base}-${n}`;
      used.add(candidate);
      block.slug = candidate;
    } else if (block.type === 'blockquote') {
      assignUniqueHeadingSlugs(block.children, used);
    } else if (block.type === 'list') {
      for (const item of block.items) {
        assignUniqueHeadingSlugs(item.children, used);
      }
    }
  }
}

export function parseMarkdown(source: string): Block[] {
  if (source.length > MAX_MD_LENGTH) {
    throw new Error('limit');
  }
  const normalized = source.replace(/\r\n?/g, '\n');
  const blocks = parseBlocks(normalized.split('\n'));
  assignUniqueHeadingSlugs(blocks);
  return blocks;
}

function renderInlinesHtml(inlines: Inline[]): string {
  let out = '';
  for (const node of inlines) {
    switch (node.type) {
      case 'text':
        out += escapeHtml(node.value);
        break;
      case 'code':
        out += `<code>${escapeHtml(node.value)}</code>`;
        break;
      case 'strong':
        out += `<strong>${renderInlinesHtml(node.children)}</strong>`;
        break;
      case 'em':
        out += `<em>${renderInlinesHtml(node.children)}</em>`;
        break;
      case 'del':
        out += `<del>${renderInlinesHtml(node.children)}</del>`;
        break;
      case 'link': {
        const safeUrl = sanitizeUrl(node.url);
        const inner = renderInlinesHtml(node.children);
        if (!safeUrl) {
          out += inner;
        } else {
          const isExternal = /^https?:\/\//i.test(safeUrl);
          const relAttr = isExternal ? ' rel="noopener noreferrer"' : '';
          const titleAttr = node.title ? ` title="${escapeHtml(node.title)}"` : '';
          out += `<a href="${escapeHtml(safeUrl)}"${titleAttr}${relAttr}>${inner}</a>`;
        }
        break;
      }
      case 'image': {
        const safeUrl = sanitizeUrl(node.url);
        if (!safeUrl) {
          out += escapeHtml(node.alt);
        } else {
          const titleAttr = node.title ? ` title="${escapeHtml(node.title)}"` : '';
          out += `<img src="${escapeHtml(safeUrl)}" alt="${escapeHtml(node.alt)}"${titleAttr}>`;
        }
        break;
      }
    }
  }
  return out;
}

function renderListItemHtml(item: ListItem, headingIds: boolean): string {
  const checkbox =
    item.checked === undefined
      ? ''
      : `<input type="checkbox" disabled${item.checked ? ' checked' : ''}> `;
  const classAttr = item.checked === undefined ? '' : ' class="task-list-item"';

  if (item.children.length === 0) {
    return `<li${classAttr}>${checkbox.trimEnd()}</li>`;
  }

  // Render tight single-paragraph items without wrapping in <p>
  if (
    item.children.length === 1 &&
    item.children[0].type === 'paragraph'
  ) {
    return `<li${classAttr}>${checkbox}${renderInlinesHtml(item.children[0].children)}</li>`;
  }

  if (
    item.children.length >= 2 &&
    item.children[0].type === 'paragraph' &&
    item.children.slice(1).every((b) => b.type === 'list')
  ) {
    const first = renderInlinesHtml(item.children[0].children);
    const rest = renderBlocksHtml(item.children.slice(1), headingIds);
    return `<li${classAttr}>${checkbox}${first}\n${rest}\n</li>`;
  }

  return `<li${classAttr}>${checkbox}${renderBlocksHtml(item.children, headingIds)}</li>`;
}

function renderBlocksHtml(blocks: Block[], headingIds: boolean): string {
  const parts: string[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case 'heading': {
        const idAttr = headingIds && block.slug ? ` id="${escapeHtml(block.slug)}"` : '';
        parts.push(`<h${block.level}${idAttr}>${renderInlinesHtml(block.children)}</h${block.level}>`);
        break;
      }
      case 'paragraph':
        parts.push(`<p>${renderInlinesHtml(block.children)}</p>`);
        break;
      case 'code': {
        const langClass = block.lang ? ` class="language-${escapeHtml(block.lang)}"` : '';
        parts.push(`<pre><code${langClass}>${escapeHtml(block.value)}</code></pre>`);
        break;
      }
      case 'blockquote':
        parts.push(`<blockquote>\n${renderBlocksHtml(block.children, headingIds)}\n</blockquote>`);
        break;
      case 'list': {
        const tag = block.ordered ? 'ol' : 'ul';
        const startAttr = block.ordered && block.start !== 1 ? ` start="${block.start}"` : '';
        const itemsHtml = block.items
          .map((item) => `  ${renderListItemHtml(item, headingIds)}`)
          .join('\n');
        parts.push(`<${tag}${startAttr}>\n${itemsHtml}\n</${tag}>`);
        break;
      }
      case 'table': {
        const headCells = block.headers
          .map((cell, idx) => {
            const align = block.align[idx];
            const styleAttr = align ? ` style="text-align: ${align}"` : '';
            return `      <th${styleAttr}>${renderInlinesHtml(cell)}</th>`;
          })
          .join('\n');
        const bodyRows = block.rows
          .map((row) => {
            const cells = row
              .map((cell, idx) => {
                const align = block.align[idx];
                const styleAttr = align ? ` style="text-align: ${align}"` : '';
                return `      <td${styleAttr}>${renderInlinesHtml(cell)}</td>`;
              })
              .join('\n');
            return `    <tr>\n${cells}\n    </tr>`;
          })
          .join('\n');
        const tbody = bodyRows ? `\n  <tbody>\n${bodyRows}\n  </tbody>` : '';
        parts.push(
          `<table>\n  <thead>\n    <tr>\n${headCells}\n    </tr>\n  </thead>${tbody}\n</table>`,
        );
        break;
      }
      case 'hr':
        parts.push('<hr>');
        break;
    }
  }

  return parts.join('\n');
}

export function renderHtml(blocks: Block[], options: RenderOptions = {}): string {
  const headingIds = options.headingIds ?? false;
  const bodyHtml = renderBlocksHtml(blocks, headingIds);
  if (!options.fullDocument) {
    return bodyHtml;
  }

  const title = escapeHtml((options.title || 'Document').trim() || 'Document');
  return [
    '<!doctype html>',
    '<html>',
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    `  <title>${title}</title>`,
    '</head>',
    '<body>',
    bodyHtml,
    '</body>',
    '</html>',
  ].join('\n');
}

function collectStats(blocks: Block[]): { headings: number; words: number } {
  let headings = 0;
  let words = 0;

  const countWords = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  };

  const walk = (list: Block[]) => {
    for (const block of list) {
      switch (block.type) {
        case 'heading':
          headings++;
          words += countWords(inlinesToPlainText(block.children));
          break;
        case 'paragraph':
          words += countWords(inlinesToPlainText(block.children));
          break;
        case 'code':
          words += countWords(block.value);
          break;
        case 'blockquote':
          walk(block.children);
          break;
        case 'list':
          for (const item of block.items) walk(item.children);
          break;
        case 'table':
          for (const cell of block.headers) words += countWords(inlinesToPlainText(cell));
          for (const row of block.rows) {
            for (const cell of row) words += countWords(inlinesToPlainText(cell));
          }
          break;
        case 'hr':
          break;
      }
    }
  };

  walk(blocks);
  return { headings, words };
}

export function toHtml(source: string, opts: RenderOptions = {}): ToHtmlResult {
  const blocks = parseMarkdown(source);
  const html = renderHtml(blocks, opts);
  const { headings, words } = collectStats(blocks);
  return { html, blocks, headings, words };
}
