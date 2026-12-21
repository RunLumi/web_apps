export type InputFormat = 'html' | 'markdown';
export type SlugStyle = 'github' | 'ascii';
export type AuditSeverity = 'error' | 'warning' | 'info';
export type HeadingSource = 'html' | 'aria' | 'markdown';
export type HiddenReason = 'hidden-attr' | 'aria-hidden' | 'inline-style' | null;

export type OutlineErrorCode = 'INPUT_TOO_LONG' | 'TOO_MANY_HEADINGS';

export type AuditRule =
  | 'missing-h1'
  | 'multiple-h1'
  | 'first-not-h1'
  | 'skipped-level'
  | 'empty-heading'
  | 'long-heading'
  | 'duplicate-heading'
  | 'missing-id'
  | 'hidden-heading';

export interface ParseOptions {
  format: InputFormat;
  includeHiddenInAudit: boolean;
  maxHeadingLength: number;
}

export interface TocOptions {
  slugStyle: SlugStyle;
  useExistingIds: boolean;
  includeHidden: boolean;
  untitledLabel: string;
}

export interface HeadingItem {
  index: number;
  level: number;
  text: string;
  charLength: number;
  id: string;
  source: HeadingSource;
  line: number;
  isHidden: boolean;
  ariaHidden: boolean;
  hiddenAttr: boolean;
  hiddenReason: HiddenReason;
  rawAriaLevel: number | null;
  skippedFrom: number | null;
  missingLevels: number[];
}

export interface AuditIssue {
  key: string;
  rule: AuditRule;
  severity: AuditSeverity;
  headingIndex: number | null;
  line: number | null;
  level: number | null;
  headingText: string;
  fromLevel?: number;
  toLevel?: number;
  missingLevels?: number[];
  charLength?: number;
  count?: number;
  duplicateScope?: 'same-level' | 'cross-level';
  hiddenReason?: Exclude<HiddenReason, null>;
  penalty: number;
}

export interface HeadingTreeNode {
  heading: HeadingItem;
  depth: number;
  children: HeadingTreeNode[];
  hasError: boolean;
  hasWarning: boolean;
  issueRules: AuditRule[];
}

export interface OutlineResult {
  format: InputFormat;
  isEmpty: boolean;
  score: number | null;
  headings: HeadingItem[];
  tree: HeadingTreeNode[];
  issues: AuditIssue[];
  levelCounts: [number, number, number, number, number, number];
  severityCounts: {
    error: number;
    warning: number;
    info: number;
  };
  stats: {
    totalHeadings: number;
    visibleHeadings: number;
    hiddenHeadings: number;
    ariaHeadings: number;
    h1Count: number;
    withIdCount: number;
    maxDepth: number;
  };
}

export type OutlineResponse =
  | { ok: true; data: OutlineResult }
  | { ok: false; error: OutlineErrorCode };

export interface SamplePreset {
  id: 'clean-blog' | 'broken-a11y' | 'saas-docs' | 'markdown-draft';
  format: InputFormat;
  content: string;
}

export const MAX_INPUT_LENGTH = 500_000;
export const MAX_HEADINGS = 2_000;
export const DEFAULT_MAX_HEADING_LENGTH = 70;

export const DEFAULT_PARSE_OPTIONS: ParseOptions = {
  format: 'html',
  includeHiddenInAudit: true,
  maxHeadingLength: DEFAULT_MAX_HEADING_LENGTH,
};

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ensp: ' ',
  emsp: ' ',
  thinsp: ' ',
  mdash: '\u2014',
  ndash: '\u2013',
  hellip: '\u2026',
  copy: '\u00A9',
  reg: '\u00AE',
  trade: '\u2122',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201C',
  rdquo: '\u201D',
  laquo: '\u00AB',
  raquo: '\u00BB',
  times: '\u00D7',
  divide: '\u00F7',
  plusmn: '\u00B1',
  bull: '\u2022',
  middot: '\u00B7',
  sect: '\u00A7',
  para: '\u00B6',
  deg: '\u00B0',
  euro: '\u20AC',
  pound: '\u00A3',
  yen: '\u00A5',
  cent: '\u00A2',
  rarr: '\u2192',
  larr: '\u2190',
  uarr: '\u2191',
  darr: '\u2193',
  harr: '\u2194',
  minus: '\u2212',
  ne: '\u2260',
  le: '\u2264',
  ge: '\u2265',
  approx: '\u2248',
  micro: '\u00B5',
  zwj: '',
  zwnj: '',
};

const RAW_SKIP_TAGS: ReadonlySet<string> = new Set([
  'script',
  'style',
  'textarea',
  'title',
  'noscript',
]);

const NESTED_SKIP_TAGS: ReadonlySet<string> = new Set(['template', 'svg']);

const VOID_TAGS: ReadonlySet<string> = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

const HEADING_TAGS: ReadonlySet<string> = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

const INLINE_CSS_HIDDEN_RE =
  /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\s*(?:!important)?\s*(?:;|$)/i;

const ENTITY_RE = /&(?:#x([0-9a-fA-F]+)|#([0-9]+)|([a-zA-Z][a-zA-Z0-9]+));/g;

export function decodeHtmlEntities(input: string): string {
  if (!input.includes('&')) return input;
  return input.replace(ENTITY_RE, (full, hex?: string, dec?: string, named?: string) => {
    if (hex !== undefined) {
      const cp = Number.parseInt(hex, 16);
      if (cp >= 0 && cp <= 0x10ffff) {
        return cp === 0xa0 ? ' ' : String.fromCodePoint(cp);
      }
      return full;
    }
    if (dec !== undefined) {
      const cp = Number.parseInt(dec, 10);
      if (cp >= 0 && cp <= 0x10ffff) {
        return cp === 0xa0 ? ' ' : String.fromCodePoint(cp);
      }
      return full;
    }
    if (named !== undefined) {
      const key = named.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, key)) {
        return NAMED_ENTITIES[key];
      }
    }
    return full;
  });
}

function normalizeHeadingText(raw: string): string {
  return decodeHtmlEntities(raw).replace(/[\s\u00A0]+/g, ' ').trim();
}

function isWhitespaceChar(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';
}

function isTagNameStart(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isTagNameChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    (code >= 48 && code <= 57) ||
    ch === '-' ||
    ch === '_' ||
    ch === ':'
  );
}

interface ParsedTag {
  name: string;
  isClosing: boolean;
  selfClosing: boolean;
  attrs: Map<string, string>;
  endIndex: number;
  newlineCount: number;
}

function countNewlines(text: string, start: number, end: number): number {
  let count = 0;
  for (let i = start; i < end; i++) {
    if (text.charCodeAt(i) === 10) count++;
  }
  return count;
}

function parseTagAt(html: string, startIndex: number): ParsedTag | null {
  const len = html.length;
  let i = startIndex + 1;
  if (i >= len) return null;

  let isClosing = false;
  if (html[i] === '/') {
    isClosing = true;
    i++;
    if (i >= len || !isTagNameStart(html[i])) return null;
  } else if (!isTagNameStart(html[i])) {
    return null;
  }

  const nameStart = i;
  while (i < len && isTagNameChar(html[i])) {
    i++;
  }
  const name = html.slice(nameStart, i).toLowerCase();
  const attrs = new Map<string, string>();
  let selfClosing = false;

  while (i < len) {
    while (i < len && isWhitespaceChar(html[i])) i++;
    if (i >= len) return null;

    if (html[i] === '>') {
      return {
        name,
        isClosing,
        selfClosing,
        attrs,
        endIndex: i + 1,
        newlineCount: countNewlines(html, startIndex, i + 1),
      };
    }

    if (html[i] === '/' && i + 1 < len && html[i + 1] === '>') {
      selfClosing = true;
      return {
        name,
        isClosing,
        selfClosing,
        attrs,
        endIndex: i + 2,
        newlineCount: countNewlines(html, startIndex, i + 2),
      };
    }

    // Read attribute name
    const attrNameStart = i;
    while (
      i < len &&
      !isWhitespaceChar(html[i]) &&
      html[i] !== '=' &&
      html[i] !== '>' &&
      html[i] !== '/'
    ) {
      i++;
    }
    const attrName = html.slice(attrNameStart, i).toLowerCase();
    if (!attrName) {
      i++;
      continue;
    }

    while (i < len && isWhitespaceChar(html[i])) i++;

    let attrVal = '';
    if (i < len && html[i] === '=') {
      i++;
      while (i < len && isWhitespaceChar(html[i])) i++;
      if (i < len && (html[i] === '"' || html[i] === "'")) {
        const quote = html[i];
        i++;
        const valStart = i;
        while (i < len && html[i] !== quote) i++;
        attrVal = html.slice(valStart, i);
        if (i < len && html[i] === quote) i++;
      } else {
        const valStart = i;
        while (i < len && !isWhitespaceChar(html[i]) && html[i] !== '>') i++;
        attrVal = html.slice(valStart, i);
      }
    }

    if (!isClosing && !attrs.has(attrName)) {
      attrs.set(attrName, attrVal);
    }
  }

  return null;
}

function findRawCloseTag(
  html: string,
  fromIndex: number,
  tagName: string,
): { endIndex: number; newlines: number } {
  const lower = html.toLowerCase();
  const needle = `</${tagName}`;
  let searchFrom = fromIndex;

  while (searchFrom < html.length) {
    const idx = lower.indexOf(needle, searchFrom);
    if (idx === -1) {
      return {
        endIndex: html.length,
        newlines: countNewlines(html, fromIndex, html.length),
      };
    }
    let after = idx + needle.length;
    if (after < html.length && (isWhitespaceChar(html[after]) || html[after] === '>' || html[after] === '/')) {
      while (after < html.length && html[after] !== '>') after++;
      const endIndex = after < html.length ? after + 1 : html.length;
      return {
        endIndex,
        newlines: countNewlines(html, fromIndex, endIndex),
      };
    }
    searchFrom = idx + needle.length;
  }

  return {
    endIndex: html.length,
    newlines: countNewlines(html, fromIndex, html.length),
  };
}

function detectHidden(attrs: Map<string, string>): {
  hiddenAttr: boolean;
  ariaHidden: boolean;
  inlineHidden: boolean;
  reason: HiddenReason;
} {
  const hiddenAttr = attrs.has('hidden');
  const ariaRaw = attrs.get('aria-hidden');
  const ariaHidden = ariaRaw !== undefined && ariaRaw.trim().toLowerCase() === 'true';
  const styleVal = attrs.get('style') ?? '';
  const inlineHidden = styleVal.length > 0 && INLINE_CSS_HIDDEN_RE.test(styleVal);

  let reason: HiddenReason = null;
  if (ariaHidden) reason = 'aria-hidden';
  else if (hiddenAttr) reason = 'hidden-attr';
  else if (inlineHidden) reason = 'inline-style';

  return { hiddenAttr, ariaHidden, inlineHidden, reason };
}

function isAriaHeading(attrs: Map<string, string>): { match: boolean; level: number; rawLevel: number | null } {
  const roleVal = attrs.get('role');
  if (!roleVal) return { match: false, level: 2, rawLevel: null };
  const roles = roleVal.trim().toLowerCase().split(/\s+/);
  if (!roles.includes('heading')) return { match: false, level: 2, rawLevel: null };

  const levelAttr = attrs.get('aria-level');
  if (levelAttr === undefined || levelAttr.trim() === '') {
    return { match: true, level: 2, rawLevel: null };
  }
  const parsed = Number.parseInt(levelAttr.trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return { match: true, level: 2, rawLevel: Number.isFinite(parsed) ? parsed : null };
  }
  return { match: true, level: Math.min(6, parsed), rawLevel: parsed };
}

interface ElementFrame {
  tagName: string;
  hiddenAttr: boolean;
  ariaHidden: boolean;
  inlineHidden: boolean;
  hiddenReason: HiddenReason;
}

interface ActiveHeading {
  tagName: string;
  level: number;
  source: HeadingSource;
  id: string;
  line: number;
  isHidden: boolean;
  ariaHidden: boolean;
  hiddenAttr: boolean;
  hiddenReason: HiddenReason;
  rawAriaLevel: number | null;
  parts: string[];
  stackDepthAtOpen: number;
  innerHiddenDepths: number[];
}

function extractHtmlHeadings(html: string): { headings: HeadingItem[]; tooMany: boolean } {
  const headings: HeadingItem[] = [];
  const elementStack: ElementFrame[] = [];
  const headingStack: ActiveHeading[] = [];
  let skipStack: string[] = [];

  let line = 1;
  let i = 0;
  const len = html.length;

  const isInsideHiddenAncestor = (): {
    hiddenAttr: boolean;
    ariaHidden: boolean;
    inlineHidden: boolean;
    reason: HiddenReason;
  } => {
    let hiddenAttr = false;
    let ariaHidden = false;
    let inlineHidden = false;
    let reason: HiddenReason = null;
    for (let s = elementStack.length - 1; s >= 0; s--) {
      const f = elementStack[s];
      if (f.hiddenAttr) hiddenAttr = true;
      if (f.ariaHidden) ariaHidden = true;
      if (f.inlineHidden) inlineHidden = true;
      if (reason === null && f.hiddenReason !== null) reason = f.hiddenReason;
    }
    return { hiddenAttr, ariaHidden, inlineHidden, reason };
  };

  const pushText = (chunk: string) => {
    if (!chunk || skipStack.length > 0 || headingStack.length === 0) return;
    const active = headingStack[headingStack.length - 1];
    if (active.innerHiddenDepths.length === 0) {
      active.parts.push(chunk);
    }
  };

  const finalizeHeading = (active: ActiveHeading): boolean => {
    const text = normalizeHeadingText(active.parts.join(''));
    headings.push({
      index: headings.length,
      level: active.level,
      text,
      charLength: text.length,
      id: active.id,
      source: active.source,
      line: active.line,
      isHidden: active.isHidden,
      ariaHidden: active.ariaHidden,
      hiddenAttr: active.hiddenAttr,
      hiddenReason: active.hiddenReason,
      rawAriaLevel: active.rawAriaLevel,
      skippedFrom: null,
      missingLevels: [],
    });
    return headings.length > MAX_HEADINGS;
  };

  while (i < len) {
    const lt = html.indexOf('<', i);
    if (lt === -1) {
      const rest = html.slice(i);
      pushText(rest);
      break;
    }

    if (lt > i) {
      const textChunk = html.slice(i, lt);
      line += countNewlines(html, i, lt);
      pushText(textChunk);
      i = lt;
    }

    // HTML comment <!-- ... -->
    if (html.startsWith('<!--', i)) {
      const endComment = html.indexOf('-->', i + 4);
      const next = endComment === -1 ? len : endComment + 3;
      line += countNewlines(html, i, next);
      i = next;
      continue;
    }

    // CDATA <![CDATA[ ... ]]>
    if (html.startsWith('<![CDATA[', i)) {
      const endCdata = html.indexOf(']]>', i + 9);
      const next = endCdata === -1 ? len : endCdata + 3;
      line += countNewlines(html, i, next);
      i = next;
      continue;
    }

    // Declaration / processing instruction <!DOCTYPE ...> or <?xml ...?>
    if (html.startsWith('<!', i) || html.startsWith('<?', i)) {
      const gt = html.indexOf('>', i + 2);
      const next = gt === -1 ? len : gt + 1;
      line += countNewlines(html, i, next);
      i = next;
      continue;
    }

    const tag = parseTagAt(html, i);
    if (!tag) {
      pushText('<');
      i += 1;
      continue;
    }

    const tagStartLine = line;
    line += tag.newlineCount;
    i = tag.endIndex;

    // If inside a nested skip container like <svg> or <template>
    if (skipStack.length > 0) {
      const topSkip = skipStack[skipStack.length - 1];
      if (!tag.isClosing && !tag.selfClosing && tag.name === topSkip) {
        skipStack.push(tag.name);
      } else if (tag.isClosing && tag.name === topSkip) {
        skipStack.pop();
      }
      continue;
    }

    if (!tag.isClosing) {
      // Raw-text skip elements (<script>, <style>, <textarea>, <title>, <noscript>)
      if (RAW_SKIP_TAGS.has(tag.name)) {
        if (!tag.selfClosing) {
          const closed = findRawCloseTag(html, i, tag.name);
          line += closed.newlines;
          i = closed.endIndex;
        }
        continue;
      }

      // Nested skip elements (<svg>, <template>)
      if (NESTED_SKIP_TAGS.has(tag.name)) {
        if (!tag.selfClosing) {
          skipStack.push(tag.name);
        }
        continue;
      }

      // Line break adds space inside heading text so "Hello<br>World" -> "Hello World"
      if (tag.name === 'br') {
        pushText(' ');
        continue;
      }

      const ownHidden = detectHidden(tag.attrs);
      const isVoid = VOID_TAGS.has(tag.name) || tag.selfClosing;

      // Track nested hidden inline wrappers inside an active heading (e.g. <span aria-hidden="true">#</span>)
      if (headingStack.length > 0 && !isVoid) {
        const active = headingStack[headingStack.length - 1];
        const isChildHeading = HEADING_TAGS.has(tag.name) || isAriaHeading(tag.attrs).match;
        if (!isChildHeading && ownHidden.reason !== null) {
          active.innerHiddenDepths.push(elementStack.length);
        }
      }

      const isNativeHeading = HEADING_TAGS.has(tag.name);
      const ariaInfo = !isNativeHeading ? isAriaHeading(tag.attrs) : { match: false, level: 2, rawLevel: null };

      if (isNativeHeading || ariaInfo.match) {
        // Close an already-open native heading if another native heading opens (HTML5 recovery)
        if (isNativeHeading && headingStack.length > 0) {
          const topHeading = headingStack[headingStack.length - 1];
          if (HEADING_TAGS.has(topHeading.tagName)) {
            headingStack.pop();
            if (finalizeHeading(topHeading)) {
              return { headings: headings.slice(0, MAX_HEADINGS), tooMany: true };
            }
          }
        }

        const ancestorHidden = isInsideHiddenAncestor();
        const combinedHiddenAttr = ownHidden.hiddenAttr || ancestorHidden.hiddenAttr;
        const combinedAriaHidden = ownHidden.ariaHidden || ancestorHidden.ariaHidden;
        const combinedInlineHidden = ownHidden.inlineHidden || ancestorHidden.inlineHidden;
        const combinedReason = ownHidden.reason ?? ancestorHidden.reason;
        const isHidden = combinedHiddenAttr || combinedAriaHidden || combinedInlineHidden;

        const level = isNativeHeading ? Number.parseInt(tag.name[1], 10) : ariaInfo.level;
        const source: HeadingSource = isNativeHeading ? 'html' : 'aria';
        const id = decodeHtmlEntities(tag.attrs.get('id') ?? '').trim();

        const newHeading: ActiveHeading = {
          tagName: tag.name,
          level,
          source,
          id,
          line: tagStartLine,
          isHidden,
          ariaHidden: combinedAriaHidden,
          hiddenAttr: combinedHiddenAttr,
          hiddenReason: combinedReason,
          rawAriaLevel: isNativeHeading ? null : ariaInfo.rawLevel,
          parts: [],
          stackDepthAtOpen: elementStack.length,
          innerHiddenDepths: [],
        };

        if (isVoid) {
          if (finalizeHeading(newHeading)) {
            return { headings: headings.slice(0, MAX_HEADINGS), tooMany: true };
          }
        } else {
          headingStack.push(newHeading);
        }
      }

      if (!isVoid) {
        elementStack.push({
          tagName: tag.name,
          hiddenAttr: ownHidden.hiddenAttr,
          ariaHidden: ownHidden.ariaHidden,
          inlineHidden: ownHidden.inlineHidden,
          hiddenReason: ownHidden.reason,
        });
      }
    } else {
      // Closing tag
      // Close matching heading if open
      let closedHeading = false;
      for (let h = headingStack.length - 1; h >= 0; h--) {
        if (headingStack[h].tagName === tag.name) {
          // Finalize any inner unclosed headings first, then this one
          const toClose = headingStack.splice(h);
          for (let c = toClose.length - 1; c >= 0; c--) {
            if (finalizeHeading(toClose[c])) {
              return { headings: headings.slice(0, MAX_HEADINGS), tooMany: true };
            }
          }
          closedHeading = true;
          break;
        }
      }

      // Pop element stack up to matching tag
      for (let s = elementStack.length - 1; s >= 0; s--) {
        if (elementStack[s].tagName === tag.name) {
          elementStack.length = s;
          break;
        }
      }

      // Prune inner hidden depths that belonged to closed elements
      for (const active of headingStack) {
        while (
          active.innerHiddenDepths.length > 0 &&
          active.innerHiddenDepths[active.innerHiddenDepths.length - 1] >= elementStack.length
        ) {
          active.innerHiddenDepths.pop();
        }
      }

      // If closing a container unexpectedly closed an inner heading via stack pop
      if (!closedHeading && headingStack.length > 0) {
        while (
          headingStack.length > 0 &&
          headingStack[headingStack.length - 1].stackDepthAtOpen >= elementStack.length
        ) {
          const popped = headingStack.pop()!;
          if (finalizeHeading(popped)) {
            return { headings: headings.slice(0, MAX_HEADINGS), tooMany: true };
          }
        }
      }
    }
  }

  // Finalize any unclosed headings at EOF
  while (headingStack.length > 0) {
    const popped = headingStack.pop()!;
    if (finalizeHeading(popped)) {
      return { headings: headings.slice(0, MAX_HEADINGS), tooMany: true };
    }
  }

  skipStack = [];
  return { headings, tooMany: false };
}

function stripInlineMarkdown(raw: string): string {
  let text = raw;
  // Images ![alt](url) -> alt
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
  // Links [label](url) -> label
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  // Reference links [label][ref] -> label
  text = text.replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1');
  // Inline code `code` -> code
  text = text.replace(/`([^`]+)`/g, '$1');
  // Strip inline HTML tags inside markdown heading
  text = text.replace(/<[^>]+>/g, '');
  // Bold/italic/strikethrough markers
  text = text.replace(/\*\*\*([^*]+)\*\*\*/g, '$1');
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1');
  text = text.replace(/__([^_]+)__/g, '$1');
  text = text.replace(/~~([^~]+)~~/g, '$1');
  text = text.replace(/\*([^*\s][^*]*?)\*/g, '$1');
  text = text.replace(/(?<!\w)_([^_\s][^_]*?)_(?!\w)/g, '$1');
  // Unescape backslash-escaped markdown punctuation
  text = text.replace(/\\([\\`*_{}[\]()#+\-.!~|])/g, '$1');
  return normalizeHeadingText(text);
}

function extractCustomMarkdownId(rawText: string): { text: string; id: string } {
  const match = rawText.match(/\s*\{#([A-Za-z0-9._:-]+)\}\s*$/);
  if (!match) return { text: rawText, id: '' };
  return {
    text: rawText.slice(0, match.index).trim(),
    id: match[1],
  };
}

function extractMarkdownHeadings(markdown: string): { headings: HeadingItem[]; tooMany: boolean } {
  const headings: HeadingItem[] = [];
  const lines = markdown.split(/\r?\n/);

  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;

  for (let idx = 0; idx < lines.length; idx++) {
    const rawLine = lines[idx];

    // Check fenced code block toggle (0-3 leading spaces + >= 3 backticks or tildes)
    const fenceMatch = rawLine.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
        continue;
      }
      const trailing = fenceMatch[2].trim();
      if (marker[0] === fenceChar && marker.length >= fenceLen && trailing === '') {
        inFence = false;
        fenceChar = '';
        fenceLen = 0;
        continue;
      }
    }

    if (inFence) continue;

    // ATX headings (# through ######)
    const atxMatch = rawLine.match(/^ {0,3}(#{1,6})(?:[ \t]+(.*)|[ \t]*)$/);
    if (atxMatch) {
      const level = atxMatch[1].length;
      let content = (atxMatch[2] ?? '').trim();

      // Extract optional custom anchor ID before stripping closing hashes or after
      let customId = '';
      const idAfter = extractCustomMarkdownId(content);
      if (idAfter.id) {
        content = idAfter.text;
        customId = idAfter.id;
      }

      // Strip optional closing sequence of # preceded by whitespace
      content = content.replace(/(?:^|[ \t]+)#+[ \t]*$/, '').trim();

      if (!customId) {
        const idInner = extractCustomMarkdownId(content);
        if (idInner.id) {
          content = idInner.text;
          customId = idInner.id;
        }
      }

      const text = stripInlineMarkdown(content);
      headings.push({
        index: headings.length,
        level,
        text,
        charLength: text.length,
        id: customId,
        source: 'markdown',
        line: idx + 1,
        isHidden: false,
        ariaHidden: false,
        hiddenAttr: false,
        hiddenReason: null,
        rawAriaLevel: null,
        skippedFrom: null,
        missingLevels: [],
      });
      if (headings.length > MAX_HEADINGS) {
        return { headings: headings.slice(0, MAX_HEADINGS), tooMany: true };
      }
      continue;
    }

    // Setext headings (=== for H1, --- for H2) under a non-empty paragraph line
    if (idx + 1 < lines.length) {
      const nextLine = lines[idx + 1];
      const setextMatch = nextLine.match(/^ {0,3}(={2,}|-{2,})[ \t]*$/);
      const trimmedCurrent = rawLine.trim();
      if (
        setextMatch &&
        trimmedCurrent.length > 0 &&
        !trimmedCurrent.startsWith('>') &&
        !trimmedCurrent.startsWith('- ') &&
        !trimmedCurrent.startsWith('* ') &&
        !/^[-*_]{3,}$/.test(trimmedCurrent)
      ) {
        const level = setextMatch[1][0] === '=' ? 1 : 2;
        const { text: withoutId, id } = extractCustomMarkdownId(trimmedCurrent);
        const text = stripInlineMarkdown(withoutId);
        headings.push({
          index: headings.length,
          level,
          text,
          charLength: text.length,
          id,
          source: 'markdown',
          line: idx + 1,
          isHidden: false,
          ariaHidden: false,
          hiddenAttr: false,
          hiddenReason: null,
          rawAriaLevel: null,
          skippedFrom: null,
          missingLevels: [],
        });
        idx += 1; // Consume underline line
        if (headings.length > MAX_HEADINGS) {
          return { headings: headings.slice(0, MAX_HEADINGS), tooMany: true };
        }
      }
    }
  }

  return { headings, tooMany: false };
}

export function slugifyHeading(text: string, style: SlugStyle): string {
  const trimmed = text.trim();
  if (!trimmed) return 'section';

  if (style === 'ascii') {
    const ascii = trimmed
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[đĐ]/g, 'd')
      .replace(/ł/gi, 'l')
      .replace(/ß/g, 'ss')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return ascii || 'section';
  }

  // GitHub-style slug: lowercase, preserve Unicode letters/numbers/hyphens/spaces, spaces -> '-'
  const gh = trimmed
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
  return gh || 'section';
}

function buildAudit(
  headings: HeadingItem[],
  options: ParseOptions,
): { issues: AuditIssue[]; score: number } {
  const issues: AuditIssue[] = [];
  const audited = options.includeHiddenInAudit
    ? headings
    : headings.filter((h) => !h.isHidden);

  if (headings.length === 0) {
    issues.push({
      key: 'doc-missing-h1',
      rule: 'missing-h1',
      severity: 'error',
      headingIndex: null,
      line: null,
      level: 1,
      headingText: '',
      penalty: 100,
    });
    return { issues, score: 0 };
  }

  // Hidden heading info notes (always surface even if excluded from structural audit)
  for (const h of headings) {
    if (h.isHidden && h.hiddenReason !== null) {
      issues.push({
        key: `hidden-${h.index}`,
        rule: 'hidden-heading',
        severity: 'info',
        headingIndex: h.index,
        line: h.line,
        level: h.level,
        headingText: h.text,
        hiddenReason: h.hiddenReason,
        penalty: 0,
      });
    }
  }

  if (audited.length === 0) {
    issues.push({
      key: 'doc-missing-h1',
      rule: 'missing-h1',
      severity: 'error',
      headingIndex: null,
      line: null,
      level: 1,
      headingText: '',
      penalty: 25,
    });
    return { issues, score: 75 };
  }

  let penalty = 0;

  // 1. Missing H1 / Multiple H1
  const h1s = audited.filter((h) => h.level === 1);
  if (h1s.length === 0) {
    issues.push({
      key: 'doc-missing-h1',
      rule: 'missing-h1',
      severity: 'error',
      headingIndex: null,
      line: null,
      level: 1,
      headingText: '',
      penalty: 25,
    });
    penalty += 25;
  } else if (h1s.length > 1) {
    for (let k = 1; k < h1s.length; k++) {
      const h = h1s[k];
      const p = k === 1 ? 12 : 0;
      issues.push({
        key: `multi-h1-${h.index}`,
        rule: 'multiple-h1',
        severity: 'error',
        headingIndex: h.index,
        line: h.line,
        level: 1,
        headingText: h.text,
        count: h1s.length,
        penalty: p,
      });
      penalty += p;
    }
  }

  // 2. First heading is not H1
  if (audited[0].level !== 1) {
    const first = audited[0];
    issues.push({
      key: `first-not-h1-${first.index}`,
      rule: 'first-not-h1',
      severity: 'warning',
      headingIndex: first.index,
      line: first.line,
      level: first.level,
      headingText: first.text,
      penalty: 8,
    });
    penalty += 8;
  }

  // 3. Skipped levels
  let skipPenalty = 0;
  let prevLevel = audited[0].level;
  for (let i = 1; i < audited.length; i++) {
    const curr = audited[i];
    if (curr.level > prevLevel + 1) {
      const missing: number[] = [];
      for (let m = prevLevel + 1; m < curr.level; m++) missing.push(m);
      curr.skippedFrom = prevLevel;
      curr.missingLevels = missing;

      const p = skipPenalty < 30 ? Math.min(10, 30 - skipPenalty) : 0;
      skipPenalty += p;
      issues.push({
        key: `skip-${curr.index}`,
        rule: 'skipped-level',
        severity: 'error',
        headingIndex: curr.index,
        line: curr.line,
        level: curr.level,
        headingText: curr.text,
        fromLevel: prevLevel,
        toLevel: curr.level,
        missingLevels: missing,
        penalty: p,
      });
    }
    prevLevel = curr.level;
  }
  penalty += skipPenalty;

  // 4. Empty headings
  let emptyPenalty = 0;
  for (const h of audited) {
    if (h.text.length === 0) {
      const p = emptyPenalty < 30 ? Math.min(10, 30 - emptyPenalty) : 0;
      emptyPenalty += p;
      issues.push({
        key: `empty-${h.index}`,
        rule: 'empty-heading',
        severity: 'error',
        headingIndex: h.index,
        line: h.line,
        level: h.level,
        headingText: '',
        penalty: p,
      });
    }
  }
  penalty += emptyPenalty;

  // 5. Long headings (> maxHeadingLength chars)
  let longPenalty = 0;
  const maxLen = Math.max(20, Math.min(200, Math.round(options.maxHeadingLength)));
  for (const h of audited) {
    if (h.charLength > maxLen) {
      const p = longPenalty < 16 ? Math.min(4, 16 - longPenalty) : 0;
      longPenalty += p;
      issues.push({
        key: `long-${h.index}`,
        rule: 'long-heading',
        severity: 'warning',
        headingIndex: h.index,
        line: h.line,
        level: h.level,
        headingText: h.text,
        charLength: h.charLength,
        penalty: p,
      });
    }
  }
  penalty += longPenalty;

  // 6. Duplicate heading text
  let dupPenalty = 0;
  const seenByLevel = new Map<string, HeadingItem>();
  const seenAnyLevel = new Map<string, HeadingItem>();
  for (const h of audited) {
    if (!h.text) continue;
    const norm = h.text.toLowerCase();
    const levelKey = `${h.level}::${norm}`;
    if (seenByLevel.has(levelKey)) {
      const p = dupPenalty < 12 ? Math.min(4, 12 - dupPenalty) : 0;
      dupPenalty += p;
      issues.push({
        key: `dup-same-${h.index}`,
        rule: 'duplicate-heading',
        severity: 'warning',
        headingIndex: h.index,
        line: h.line,
        level: h.level,
        headingText: h.text,
        duplicateScope: 'same-level',
        penalty: p,
      });
    } else if (seenAnyLevel.has(norm)) {
      const p = dupPenalty < 12 ? Math.min(2, 12 - dupPenalty) : 0;
      dupPenalty += p;
      issues.push({
        key: `dup-cross-${h.index}`,
        rule: 'duplicate-heading',
        severity: 'warning',
        headingIndex: h.index,
        line: h.line,
        level: h.level,
        headingText: h.text,
        duplicateScope: 'cross-level',
        penalty: p,
      });
    }
    if (!seenByLevel.has(levelKey)) seenByLevel.set(levelKey, h);
    if (!seenAnyLevel.has(norm)) seenAnyLevel.set(norm, h);
  }
  penalty += dupPenalty;

  // 7. Missing id anchor on H2/H3 (TOC linkability hint)
  let missingIdPenalty = 0;
  for (const h of audited) {
    if ((h.level === 2 || h.level === 3) && h.id.length === 0 && h.text.length > 0) {
      const p = missingIdPenalty < 6 ? 1 : 0;
      missingIdPenalty += p;
      issues.push({
        key: `missing-id-${h.index}`,
        rule: 'missing-id',
        severity: 'info',
        headingIndex: h.index,
        line: h.line,
        level: h.level,
        headingText: h.text,
        penalty: p,
      });
    }
  }
  penalty += missingIdPenalty;

  const score = Math.max(0, Math.min(100, 100 - penalty));
  return { issues, score };
}

function buildTree(headings: HeadingItem[], issues: AuditIssue[]): HeadingTreeNode[] {
  const issuesByHeading = new Map<number, AuditIssue[]>();
  for (const issue of issues) {
    if (issue.headingIndex === null) continue;
    const list = issuesByHeading.get(issue.headingIndex) ?? [];
    list.push(issue);
    issuesByHeading.set(issue.headingIndex, list);
  }

  const roots: HeadingTreeNode[] = [];
  const stack: HeadingTreeNode[] = [];

  for (const h of headings) {
    const hIssues = issuesByHeading.get(h.index) ?? [];
    const node: HeadingTreeNode = {
      heading: h,
      depth: 0,
      children: [],
      hasError: hIssues.some((iss) => iss.severity === 'error'),
      hasWarning: hIssues.some((iss) => iss.severity === 'warning'),
      issueRules: Array.from(new Set(hIssues.map((iss) => iss.rule))),
    };

    while (stack.length > 0 && stack[stack.length - 1].heading.level >= h.level) {
      stack.pop();
    }

    if (stack.length === 0) {
      node.depth = 0;
      roots.push(node);
    } else {
      const parent = stack[stack.length - 1];
      node.depth = parent.depth + 1;
      parent.children.push(node);
    }

    stack.push(node);
  }

  return roots;
}

export function analyzeOutline(input: string, options: Partial<ParseOptions> = {}): OutlineResponse {
  if (input.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: 'INPUT_TOO_LONG' };
  }

  const resolved: ParseOptions = {
    format: options.format ?? DEFAULT_PARSE_OPTIONS.format,
    includeHiddenInAudit: options.includeHiddenInAudit ?? DEFAULT_PARSE_OPTIONS.includeHiddenInAudit,
    maxHeadingLength: options.maxHeadingLength ?? DEFAULT_PARSE_OPTIONS.maxHeadingLength,
  };

  if (input.trim().length === 0) {
    return {
      ok: true,
      data: {
        format: resolved.format,
        isEmpty: true,
        score: null,
        headings: [],
        tree: [],
        issues: [],
        levelCounts: [0, 0, 0, 0, 0, 0],
        severityCounts: { error: 0, warning: 0, info: 0 },
        stats: {
          totalHeadings: 0,
          visibleHeadings: 0,
          hiddenHeadings: 0,
          ariaHeadings: 0,
          h1Count: 0,
          withIdCount: 0,
          maxDepth: 0,
        },
      },
    };
  }

  const extracted =
    resolved.format === 'markdown'
      ? extractMarkdownHeadings(input)
      : extractHtmlHeadings(input);

  if (extracted.tooMany) {
    return { ok: false, error: 'TOO_MANY_HEADINGS' };
  }

  const { headings } = extracted;
  const { issues, score } = buildAudit(headings, resolved);
  const tree = buildTree(headings, issues);

  const levelCounts: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  let visibleHeadings = 0;
  let hiddenHeadings = 0;
  let ariaHeadings = 0;
  let withIdCount = 0;
  let maxDepth = 0;

  for (const h of headings) {
    levelCounts[h.level - 1] += 1;
    if (h.isHidden) hiddenHeadings += 1;
    else visibleHeadings += 1;
    if (h.source === 'aria') ariaHeadings += 1;
    if (h.id.length > 0) withIdCount += 1;
    if (h.level > maxDepth) maxDepth = h.level;
  }

  const severityCounts = {
    error: issues.filter((i) => i.severity === 'error').length,
    warning: issues.filter((i) => i.severity === 'warning').length,
    info: issues.filter((i) => i.severity === 'info').length,
  };

  return {
    ok: true,
    data: {
      format: resolved.format,
      isEmpty: false,
      score,
      headings,
      tree,
      issues,
      levelCounts,
      severityCounts,
      stats: {
        totalHeadings: headings.length,
        visibleHeadings,
        hiddenHeadings,
        ariaHeadings,
        h1Count: levelCounts[0],
        withIdCount,
        maxDepth,
      },
    },
  };
}

export function generateMarkdownToc(headings: HeadingItem[], options: TocOptions): string {
  const filtered = options.includeHidden ? headings : headings.filter((h) => !h.isHidden);
  if (filtered.length === 0) return '';

  const minLevel = Math.min(...filtered.map((h) => h.level));
  const usedSlugs = new Map<string, number>();

  const lines: string[] = [];
  for (const h of filtered) {
    const label = h.text || options.untitledLabel;
    let anchor = '';
    if (options.useExistingIds && h.id) {
      anchor = h.id;
    } else {
      const base = slugifyHeading(label, options.slugStyle);
      const count = usedSlugs.get(base) ?? 0;
      usedSlugs.set(base, count + 1);
      anchor = count === 0 ? base : `${base}-${count}`;
    }
    const indent = '  '.repeat(Math.max(0, h.level - minLevel));
    lines.push(`${indent}- [${label}](#${anchor})`);
  }

  return lines.join('\n');
}

export function generateJsonOutline(result: OutlineResult): string {
  const serializeNode = (node: HeadingTreeNode): Record<string, unknown> => ({
    level: node.heading.level,
    text: node.heading.text,
    id: node.heading.id || null,
    source: node.heading.source,
    line: node.heading.line,
    isHidden: node.heading.isHidden,
    ...(node.children.length > 0 ? { children: node.children.map(serializeNode) } : {}),
  });

  return JSON.stringify(
    {
      format: result.format,
      score: result.score,
      stats: result.stats,
      levelCounts: {
        h1: result.levelCounts[0],
        h2: result.levelCounts[1],
        h3: result.levelCounts[2],
        h4: result.levelCounts[3],
        h5: result.levelCounts[4],
        h6: result.levelCounts[5],
      },
      headings: result.headings.map((h) => ({
        level: h.level,
        text: h.text,
        id: h.id || null,
        source: h.source,
        line: h.line,
        charLength: h.charLength,
        isHidden: h.isHidden,
        hiddenReason: h.hiddenReason,
      })),
      tree: result.tree.map(serializeNode),
      issues: result.issues.map((iss) => ({
        rule: iss.rule,
        severity: iss.severity,
        line: iss.line,
        level: iss.level,
        headingText: iss.headingText,
        ...(iss.missingLevels ? { missingLevels: iss.missingLevels } : {}),
        ...(iss.charLength !== undefined ? { charLength: iss.charLength } : {}),
        ...(iss.count !== undefined ? { count: iss.count } : {}),
        ...(iss.hiddenReason ? { hiddenReason: iss.hiddenReason } : {}),
      })),
    },
    null,
    2,
  );
}

export const SAMPLE_PRESETS: readonly SamplePreset[] = [
  {
    id: 'clean-blog',
    format: 'html',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Ignored Head Title</title>
  <style>h1 { font-size: 2rem; }</style>
</head>
<body>
  <article>
    <h1>Semantic HTML &amp; Heading Structure</h1>
    <p>Well-structured headings help both readers and screen readers navigate quickly.</p>

    <h2 id="why-hierarchy-matters">Why Hierarchy Matters</h2>
    <h3 id="accessibility">Screen Reader Navigation</h3>
    <h3 id="seo-context">Search Engine Context</h3>

    <h2 id="practical-rules">Practical Rules for <code>&lt;h1&gt;</code>&ndash;<code>&lt;h6&gt;</code></h2>
    <h3 id="one-main-title">Keep One Main Title per Page</h3>
    <h3 id="avoid-skipping">Never Skip Levels</h3>
  </article>
</body>
</html>`,
  },
  {
    id: 'broken-a11y',
    format: 'html',
    content: `<!-- Comment containing <h1>Fake Heading</h1> -->
<script>const snippet = "<h1>Not a real heading</h1>";</script>
<main>
  <h2>Welcome Banner</h2>
  <h1>Main Landing Page</h1>
  <h1>Duplicate Hero Title</h1>

  <h2 id="features">Key Features</h2>
  <h4>Fast Deployment</h4>
  <h3></h3>

  <h2 id="features-alt">Key Features</h2>
  <h2 aria-hidden="true">Screen Reader Hidden Heading</h2>
  <h3 id="long-title">This Is an Excessively Long Subheading That Exceeds Seventy Characters for Readability and SEO Audits</h3>
</main>`,
  },
  {
    id: 'saas-docs',
    format: 'html',
    content: `<div class="docs">
  <h1>RunLumi API Reference &mdash; v2.4</h1>
  <div role="heading" aria-level="2" id="authentication">
    <span aria-hidden="true">#</span> Authentication
  </div>
  <div role="heading" aria-level="3" id="bearer-tokens">
    Bearer Tokens &amp; OAuth
  </div>
  <h2 id="endpoints">Core Endpoints</h2>
  <h3 id="webhooks">
    <svg width="16" height="16"><title>Webhook Icon</title></svg>
    Webhooks &amp; Retry Policy
  </h3>
  <template>
    <h2>Template Placeholder Heading</h2>
  </template>
  <h3 id="rate-limits">Rate Limits &#39;2026&#39;</h3>
</div>`,
  },
  {
    id: 'markdown-draft',
    format: 'markdown',
    content: `# Building Fast Static Tools

## Architecture Overview

\`\`\`bash
# Install dependencies (this comment is NOT a heading)
npm install
### Another fake heading inside code fence
\`\`\`

### Pure TypeScript Parsers {#pure-ts}

### Zero-Network Privacy

## Publishing Checklist

#### Pre-flight SEO Audit

Release Notes
---`,
  },
];

export const DEFAULT_PRESET: SamplePreset = SAMPLE_PRESETS[0];
