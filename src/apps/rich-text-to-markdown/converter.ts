export const MAX_INPUT_LENGTH = 500_000;
const MAX_DEPTH = 128;
const MAX_NODES = 120_000;

export type HeadingStyle = 'atx' | 'setext';
export type BulletMarker = '-' | '*';
export type StrongMarker = '**' | '__';
export type LinkStyle = 'inline' | 'reference';
export type HeadingOffset = 0 | 1 | 2;
export type WrapWidth = 0 | 80 | 100;

export type ConvertOptions = {
  headingStyle: HeadingStyle;
  bulletMarker: BulletMarker;
  strongMarker: StrongMarker;
  linkStyle: LinkStyle;
  headingOffset: HeadingOffset;
  wrapWidth: WrapWidth;
  stripImages: boolean;
  includeFrontmatter: boolean;
  normalizeTypography: boolean;
  unwrapGoogleRedirects: boolean;
  cleanupWordArtifacts: boolean;
};

export const DEFAULT_OPTIONS: ConvertOptions = {
  headingStyle: 'atx',
  bulletMarker: '-',
  strongMarker: '**',
  linkStyle: 'inline',
  headingOffset: 0,
  wrapWidth: 0,
  stripImages: false,
  includeFrontmatter: false,
  normalizeTypography: true,
  unwrapGoogleRedirects: true,
  cleanupWordArtifacts: true,
};

export type ConversionStats = {
  inputBytes: number;
  outputBytes: number;
  savedBytes: number;
  reductionRatio: number;
  headings: number;
  lists: number;
  tables: number;
  links: number;
  images: number;
  codeBlocks: number;
  blockquotes: number;
  words: number;
  lines: number;
  tagsStripped: number;
  styleAttrsStripped: number;
  commentsStripped: number;
  msoArtifactsStripped: number;
  redirectsUnwrapped: number;
  dangerousBlocksStripped: number;
  markupBytes: number;
  styleBytes: number;
  removedBlockBytes: number;
  retainedContentBytes: number;
};

export type ConversionResult = {
  markdown: string;
  stats: ConversionStats;
  firstHeading: string;
};

type HtmlElement = {
  type: 'element';
  tag: string;
  attrs: Record<string, string>;
  children: HtmlNode[];
};

type HtmlText = {
  type: 'text';
  value: string;
};

type HtmlNode = HtmlElement | HtmlText;

type Align = 'left' | 'center' | 'right' | null;

type MutableCounters = {
  headings: number;
  lists: number;
  tables: number;
  links: number;
  images: number;
  codeBlocks: number;
  blockquotes: number;
  tagsStripped: number;
  styleAttrsStripped: number;
  commentsStripped: number;
  msoArtifactsStripped: number;
  redirectsUnwrapped: number;
  dangerousBlocksStripped: number;
  markupBytes: number;
  styleBytes: number;
  removedBlockBytes: number;
};

type SerializerContext = {
  options: ConvertOptions;
  counters: MutableCounters;
  refs: { url: string; title: string; index: number }[];
  refMap: Map<string, number>;
  firstHeading: string;
  inPre: boolean;
  inTableCell: boolean;
  listDepth: number;
};

const VOID_TAGS = new Set<string>([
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

const RAW_DROP_TAGS = new Set<string>([
  'script',
  'style',
  'xml',
  'head',
  'title',
  'noscript',
  'template',
  'iframe',
  'object',
  'applet',
  'svg',
  'math',
]);

const RAW_TEXT_TAGS = new Set<string>(['textarea']);

const WRAPPER_STRIP_TAGS = new Set<string>([
  'span',
  'font',
  'center',
  'u',
  'big',
  'small',
  'label',
  'abbr',
  'cite',
  'dfn',
  'var',
  'bdi',
  'bdo',
  'time',
  'colgroup',
  'col',
  'meta',
  'link',
  'html',
  'body',
]);

const OPTIONAL_CLOSE_ON_OPEN: Record<string, Set<string>> = {
  p: new Set<string>([
    'address',
    'article',
    'aside',
    'blockquote',
    'div',
    'dl',
    'fieldset',
    'footer',
    'form',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'header',
    'hr',
    'main',
    'nav',
    'ol',
    'p',
    'pre',
    'section',
    'table',
    'ul',
  ]),
  li: new Set<string>(['li']),
  dt: new Set<string>(['dt', 'dd']),
  dd: new Set<string>(['dt', 'dd']),
  td: new Set<string>(['td', 'th', 'tr']),
  th: new Set<string>(['td', 'th', 'tr']),
  tr: new Set<string>(['tr']),
  thead: new Set<string>(['tbody', 'tfoot']),
  tbody: new Set<string>(['tbody', 'tfoot']),
  colgroup: new Set<string>(['thead', 'tbody', 'tfoot', 'tr']),
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00A0',
  ensp: ' ',
  emsp: ' ',
  thinsp: ' ',
  shy: '\u00AD',
  zwj: '\u200D',
  zwnj: '\u200C',
  mdash: '\u2014',
  ndash: '\u2013',
  hellip: '\u2026',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201C',
  rdquo: '\u201D',
  sbquo: '\u201A',
  bdquo: '\u201E',
  laquo: '\u00AB',
  raquo: '\u00BB',
  copy: '\u00A9',
  reg: '\u00AE',
  trade: '\u2122',
  sect: '\u00A7',
  para: '\u00B6',
  deg: '\u00B0',
  plusmn: '\u00B1',
  times: '\u00D7',
  divide: '\u00F7',
  frac12: '\u00BD',
  frac14: '\u00BC',
  frac34: '\u00BE',
  bull: '\u2022',
  middot: '\u00B7',
  larr: '\u2190',
  uarr: '\u2191',
  rarr: '\u2192',
  darr: '\u2193',
  harr: '\u2194',
  crarr: '\u21B5',
  check: '\u2713',
  cross: '\u2717',
  euro: '\u20AC',
  pound: '\u00A3',
  yen: '\u00A5',
  cent: '\u00A2',
  prime: '\u2032',
  Prime: '\u2033',
  minus: '\u2212',
  ne: '\u2260',
  le: '\u2264',
  ge: '\u2265',
  infin: '\u221E',
};

const encoder = new TextEncoder();

function byteLength(text: string): number {
  return encoder.encode(text).length;
}

export function decodeHtmlEntities(input: string): string {
  if (!input.includes('&')) return input;
  return input.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]+);/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = parseInt(entity.slice(2), 16);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) {
        return '';
      }
      return String.fromCodePoint(code);
    }
    if (entity.startsWith('#')) {
      const code = parseInt(entity.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) {
        return '';
      }
      return String.fromCodePoint(code);
    }
    const mapped = NAMED_ENTITIES[entity] ?? NAMED_ENTITIES[entity.toLowerCase()];
    return mapped !== undefined ? mapped : full;
  });
}

function parseStyleMap(styleText: string): Record<string, string> {
  const result: Record<string, string> = {};
  const parts = styleText.split(';');
  for (const part of parts) {
    const colon = part.indexOf(':');
    if (colon === -1) continue;
    const key = part.slice(0, colon).trim().toLowerCase();
    const val = part.slice(colon + 1).trim();
    if (key) {
      result[key] = val;
    }
  }
  return result;
}

function parseAttributes(
  raw: string,
  counters: MutableCounters,
  cleanupWord: boolean,
): Record<string, string> {
  const attrs: Record<string, string> = {};
  let i = 0;
  const len = raw.length;

  while (i < len) {
    while (i < len && /[\s/]/.test(raw[i])) i++;
    if (i >= len) break;

    const nameStart = i;
    while (i < len && !/[\s=/>]/.test(raw[i])) i++;
    const name = raw.slice(nameStart, i).toLowerCase();
    if (!name) {
      i++;
      continue;
    }

    while (i < len && /\s/.test(raw[i])) i++;

    let value = '';
    let rawAttrSlice = name;
    if (i < len && raw[i] === '=') {
      i++;
      while (i < len && /\s/.test(raw[i])) i++;
      if (i < len && (raw[i] === '"' || raw[i] === "'")) {
        const quote = raw[i];
        i++;
        const valStart = i;
        while (i < len && raw[i] !== quote) i++;
        value = raw.slice(valStart, i);
        if (i < len) i++;
        rawAttrSlice = raw.slice(nameStart, i);
      } else {
        const valStart = i;
        while (i < len && !/[\s>]/.test(raw[i])) i++;
        value = raw.slice(valStart, i);
        rawAttrSlice = raw.slice(nameStart, i);
      }
    }

    const decoded = decodeHtmlEntities(value);
    attrs[name] = decoded;

    if (name === 'style') {
      counters.styleAttrsStripped++;
      counters.styleBytes += byteLength(rawAttrSlice) + 1;
      if (cleanupWord && /mso-/i.test(decoded)) {
        const msoMatches = decoded.match(/mso-[a-z0-9-]+/gi);
        counters.msoArtifactsStripped += msoMatches ? msoMatches.length : 1;
      }
    } else if (name === 'class') {
      if (cleanupWord && /\bmso/i.test(decoded)) {
        counters.msoArtifactsStripped++;
        counters.styleBytes += byteLength(rawAttrSlice) + 1;
      }
    } else if (name === 'id' && /^docs-internal-guid/i.test(decoded)) {
      counters.msoArtifactsStripped++;
      counters.styleBytes += byteLength(rawAttrSlice) + 1;
    } else if (
      name.startsWith('on') ||
      name.startsWith('data-sheets-') ||
      name.startsWith('data-mce-') ||
      name.startsWith('data-pm-') ||
      name === 'dir' ||
      name === 'lang' ||
      name === 'face' ||
      name === 'color' ||
      name === 'size' ||
      name === 'bgcolor' ||
      name === 'valign'
    ) {
      counters.styleBytes += byteLength(rawAttrSlice) + 1;
    }
  }

  return attrs;
}

function isWordNamespaceTag(tag: string): boolean {
  return (
    tag.startsWith('o:') ||
    tag.startsWith('w:') ||
    tag.startsWith('v:') ||
    tag.startsWith('m:') ||
    tag.startsWith('st1:') ||
    tag.startsWith('x:')
  );
}

function findTagEnd(html: string, startIndex: number): number {
  let i = startIndex;
  const len = html.length;
  let quote: string | null = null;
  while (i < len) {
    const ch = html[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else {
      if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '>') return i;
    }
    i++;
  }
  return -1;
}

function parseHtmlTree(
  html: string,
  counters: MutableCounters,
  cleanupWord: boolean,
): HtmlElement {
  const root: HtmlElement = { type: 'element', tag: 'root', attrs: {}, children: [] };
  const stack: HtmlElement[] = [root];
  let nodeCount = 0;

  const pushNode = (node: HtmlNode) => {
    if (nodeCount >= MAX_NODES) return;
    nodeCount++;
    stack[stack.length - 1].children.push(node);
  };

  let i = 0;
  const len = html.length;

  while (i < len) {
    const lt = html.indexOf('<', i);
    if (lt === -1) {
      const text = decodeHtmlEntities(html.slice(i));
      if (text) pushNode({ type: 'text', value: text });
      break;
    }

    if (lt > i) {
      const text = decodeHtmlEntities(html.slice(i, lt));
      if (text) pushNode({ type: 'text', value: text });
    }

    // Comments (including MS Word conditional comments <!--[if ...]>...<![endif]-->)
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      const stop = end === -1 ? len : end + 3;
      const chunk = html.slice(lt, stop);
      counters.commentsStripped++;
      counters.removedBlockBytes += byteLength(chunk);
      if (cleanupWord && /\[if\s+[^\]]*mso|<!\[endif\]/i.test(chunk)) {
        counters.msoArtifactsStripped++;
      }
      i = stop;
      continue;
    }

    // Processing instruction <?xml ...?> or doctype <!DOCTYPE ...>
    if (html.startsWith('<?', lt) || html.startsWith('<!', lt)) {
      const gt = html.indexOf('>', lt + 2);
      const stop = gt === -1 ? len : gt + 1;
      const chunk = html.slice(lt, stop);
      if (html.startsWith('<?xml', lt) || /<!\[if/i.test(chunk)) {
        counters.msoArtifactsStripped++;
      }
      counters.removedBlockBytes += byteLength(chunk);
      counters.commentsStripped++;
      i = stop;
      continue;
    }

    // Closing tag </tag>
    if (html[lt + 1] === '/') {
      const gt = html.indexOf('>', lt + 2);
      if (gt === -1) {
        pushNode({ type: 'text', value: html.slice(lt) });
        break;
      }
      const rawTag = html.slice(lt, gt + 1);
      counters.markupBytes += byteLength(rawTag);
      const tagName = html.slice(lt + 2, gt).trim().toLowerCase().split(/\s+/)[0] ?? '';
      if (tagName) {
        for (let s = stack.length - 1; s >= 1; s--) {
          if (stack[s].tag === tagName) {
            stack.length = s;
            break;
          }
        }
      }
      i = gt + 1;
      continue;
    }

    // Opening tag
    const nextChar = html[lt + 1];
    if (!nextChar || !/[a-zA-Z]/.test(nextChar)) {
      pushNode({ type: 'text', value: '<' });
      i = lt + 1;
      continue;
    }

    const gt = findTagEnd(html, lt + 1);
    if (gt === -1) {
      pushNode({ type: 'text', value: html.slice(lt) });
      break;
    }

    const rawTag = html.slice(lt, gt + 1);
    const inner = html.slice(lt + 1, gt);
    const selfClosing = inner.trimEnd().endsWith('/');
    const cleanedInner = selfClosing ? inner.trimEnd().slice(0, -1) : inner;

    let nameEnd = 0;
    while (nameEnd < cleanedInner.length && !/[\s/]/.test(cleanedInner[nameEnd])) {
      nameEnd++;
    }
    const tag = cleanedInner.slice(0, nameEnd).toLowerCase();
    const rawAttrs = cleanedInner.slice(nameEnd);
    const attrs = parseAttributes(rawAttrs, counters, cleanupWord);
    counters.markupBytes += byteLength(rawTag);

    // Strip raw dangerous / non-content blocks including their contents
    if (RAW_DROP_TAGS.has(tag)) {
      counters.dangerousBlocksStripped++;
      counters.tagsStripped++;
      if (tag === 'xml' || tag === 'style') {
        if (cleanupWord && tag === 'xml') counters.msoArtifactsStripped++;
      }
      if (!selfClosing) {
        const closeRe = new RegExp(`</${tag}\\s*>`, 'i');
        const rest = html.slice(gt + 1);
        const match = closeRe.exec(rest);
        if (match) {
          const dropped = rest.slice(0, match.index + match[0].length);
          counters.removedBlockBytes += byteLength(dropped);
          i = gt + 1 + match.index + match[0].length;
        } else {
          counters.removedBlockBytes += byteLength(rest);
          i = len;
        }
      } else {
        i = gt + 1;
      }
      continue;
    }

    if (RAW_TEXT_TAGS.has(tag)) {
      const closeRe = new RegExp(`</${tag}\\s*>`, 'i');
      const rest = html.slice(gt + 1);
      const match = closeRe.exec(rest);
      const content = match ? rest.slice(0, match.index) : rest;
      const decoded = decodeHtmlEntities(content);
      if (decoded) pushNode({ type: 'text', value: decoded });
      i = match ? gt + 1 + match.index + match[0].length : len;
      continue;
    }

    if (isWordNamespaceTag(tag) && cleanupWord) {
      counters.msoArtifactsStripped++;
      counters.tagsStripped++;
    } else if (WRAPPER_STRIP_TAGS.has(tag)) {
      counters.tagsStripped++;
    }

    // Close optional parent tags
    while (stack.length > 1) {
      const parentTag = stack[stack.length - 1].tag;
      const closeSet = OPTIONAL_CLOSE_ON_OPEN[parentTag];
      if (closeSet && closeSet.has(tag)) {
        stack.pop();
      } else {
        break;
      }
    }

    const element: HtmlElement = {
      type: 'element',
      tag,
      attrs,
      children: [],
    };
    pushNode(element);

    if (!selfClosing && !VOID_TAGS.has(tag) && stack.length < MAX_DEPTH) {
      stack.push(element);
    }

    i = gt + 1;
  }

  return root;
}

export function sanitizeUrl(raw: string): string {
  const trimmed = raw.trim().replace(/[\u0000-\u001F\u007F]+/g, '');
  if (!trimmed) return '';
  if (trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../')) {
    return trimmed;
  }
  const colonIdx = trimmed.indexOf(':');
  if (colonIdx === -1) {
    // Relative path without leading slash
    return trimmed;
  }
  const scheme = trimmed.slice(0, colonIdx).toLowerCase();
  if (scheme === 'http' || scheme === 'https' || scheme === 'mailto') {
    return trimmed;
  }
  return '';
}

export function unwrapGoogleRedirectUrl(rawUrl: string): {
  url: string;
  unwrapped: boolean;
  blocked?: boolean;
} {
  const trimmed = rawUrl.trim();
  const match = /^https?:\/\/(?:www\.)?google\.[a-z.]+\/url\?(.+)$/i.exec(trimmed);
  if (!match) return { url: rawUrl, unwrapped: false };

  const query = match[1];
  const pairs = query.split('&');
  for (const pair of pairs) {
    const eq = pair.indexOf('=');
    if (eq === -1) continue;
    const key = pair.slice(0, eq).toLowerCase();
    if (key === 'q' || key === 'url') {
      const encodedVal = pair.slice(eq + 1);
      try {
        const decoded = decodeURIComponent(encodedVal.replace(/\+/g, ' '));
        const safe = sanitizeUrl(decoded);
        if (safe && /^https?:\/\//i.test(safe)) {
          return { url: safe, unwrapped: true };
        }
        return { url: '', unwrapped: false, blocked: true };
      } catch {
        return { url: rawUrl, unwrapped: false };
      }
    }
  }
  return { url: rawUrl, unwrapped: false };
}

function normalizeInlineText(text: string, normalizeTypography: boolean, inPre: boolean): string {
  if (inPre) return text.replace(/\r\n?/g, '\n');

  let out = text
    .replace(/\r\n?/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
    .replace(/\u00A0/g, ' ');

  if (normalizeTypography) {
    out = out
      .replace(/[\u201C\u201D\u201E\u00AB\u00BB]/g, '"')
      .replace(/[\u2018\u2019\u201A]/g, "'");
  }

  return out.replace(/[ \t\n\f]+/g, ' ');
}

function getInlineStyleFlags(el: HtmlElement): {
  bold: boolean;
  normalWeight: boolean;
  italic: boolean;
  strike: boolean;
  monospace: boolean;
} {
  const styleText = el.attrs.style ?? '';
  const styles = styleText ? parseStyleMap(styleText) : {};

  const weight = (styles['font-weight'] ?? '').toLowerCase();
  const fontStyle = (styles['font-style'] ?? '').toLowerCase();
  const decoration = (styles['text-decoration'] ?? styles['text-decoration-line'] ?? '').toLowerCase();
  const fontFamily = (styles['font-family'] ?? '').toLowerCase();

  const weightNum = parseInt(weight, 10);
  const bold =
    weight === 'bold' ||
    weight === 'bolder' ||
    (Number.isFinite(weightNum) && weightNum >= 600);
  const normalWeight =
    weight === 'normal' ||
    weight === 'lighter' ||
    (Number.isFinite(weightNum) && weightNum > 0 && weightNum <= 500);
  const italic = fontStyle === 'italic' || fontStyle === 'oblique';
  const strike = decoration.includes('line-through');
  const monospace =
    el.tag === 'span' &&
    /\b(courier|consolas|monaco|menlo|monospace|fira code|jetbrains mono|source code pro)\b/i.test(
      fontFamily,
    );

  return { bold, normalWeight, italic, strike, monospace };
}

function detectCodeLanguage(pre: HtmlElement, code?: HtmlElement): string {
  const candidates: string[] = [
    code?.attrs['data-lang'] ?? '',
    code?.attrs['data-language'] ?? '',
    code?.attrs.class ?? '',
    pre.attrs['data-lang'] ?? '',
    pre.attrs['data-language'] ?? '',
    pre.attrs.class ?? '',
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    const trimmed = raw.trim();
    const langMatch =
      /(?:^|\s)(?:language|lang)-([a-z0-9_+#-]+)/i.exec(trimmed) ??
      /(?:^|\s)brush:\s*([a-z0-9_+#-]+)/i.exec(trimmed);
    if (langMatch) {
      return langMatch[1].toLowerCase();
    }
    const bareMatch = /^(?:hljs\s+)?(js|ts|jsx|tsx|javascript|typescript|py|python|sql|json|html|css|scss|bash|sh|shell|zsh|yaml|yml|xml|go|rust|java|c|cpp|csharp|cs|php|ruby|rb|swift|kotlin|md|markdown)$/i.exec(
      trimmed,
    );
    if (bareMatch) {
      return bareMatch[1].toLowerCase();
    }
  }
  return '';
}

function getPlainText(node: HtmlNode, preserveNewlines = false): string {
  if (node.type === 'text') {
    return node.value;
  }
  if (node.tag === 'br') return preserveNewlines ? '\n' : ' ';
  const parts = node.children.map((c) => getPlainText(c, preserveNewlines));
  return parts.join('');
}

function getWordHeadingLevel(el: HtmlElement): number | null {
  const cls = (el.attrs.class ?? '').toLowerCase();
  if (!cls) return null;
  if (/\bmsotitle\b/.test(cls)) return 1;
  if (/\bmsosubtitle\b/.test(cls)) return 2;
  const match = /\bmsoheading([1-6])\b/.exec(cls);
  if (match) return parseInt(match[1], 10);
  return null;
}

function isWordQuote(el: HtmlElement): boolean {
  const cls = (el.attrs.class ?? '').toLowerCase();
  return /\bmso(?:intense)?quote\b/.test(cls);
}

type WordListInfo = {
  ordered: boolean;
  level: number;
};

function parseWordListParagraph(el: HtmlElement): WordListInfo | null {
  if (el.tag !== 'p') return null;
  const cls = el.attrs.class ?? '';
  const style = el.attrs.style ?? '';
  const isMsoList = /\bmsoListParagraph/i.test(cls) || /mso-list\s*:/i.test(style);
  if (!isMsoList) return null;

  const levelMatch = /level(\d+)/i.exec(style);
  const level = levelMatch ? Math.max(1, Math.min(6, parseInt(levelMatch[1], 10))) : 1;

  const rawText = getPlainText(el).replace(/\u00A0/g, ' ').trimStart();
  const ordered = /^(?:\d+|[a-zA-Z])[.)]\s+/.test(rawText);
  return { ordered, level };
}

function stripLeadingListMarker(text: string): string {
  return text
    .replace(/^[\u2022\u00B7\u25AA\u25CF\u25CB\u25E6\uF0B7\uF0A7o\-–—*]\s+/u, '')
    .replace(/^(?:\d+|[a-zA-Z])[.)]\s+/, '');
}

function registerReferenceLink(ctx: SerializerContext, url: string, title: string): number {
  const key = `${url}\n${title}`;
  const existing = ctx.refMap.get(key);
  if (existing !== undefined) return existing;
  const index = ctx.refs.length + 1;
  ctx.refMap.set(key, index);
  ctx.refs.push({ url, title, index });
  return index;
}

function wrapInlineMarker(content: string, marker: string): string {
  if (!content) return '';
  // Preserve leading/trailing whitespace outside markers so Markdown stays valid
  const leadingMatch = /^(\s*)/.exec(content);
  const trailingMatch = /(\s*)$/.exec(content);
  const leading = leadingMatch ? leadingMatch[1] : '';
  const trailing = trailingMatch ? trailingMatch[1] : '';
  const core = content.slice(leading.length, content.length - trailing.length);
  if (!core) return content;
  return `${leading}${marker}${core}${marker}${trailing}`;
}

function formatInlineCode(raw: string): string {
  const normalized = raw.replace(/\r\n?/g, ' ').replace(/\u00A0/g, ' ').replace(/\n+/g, ' ');
  if (!normalized) return '';
  const backtickRuns = normalized.match(/`+/g);
  let fence = '`';
  if (backtickRuns) {
    const maxLen = backtickRuns.reduce((max, run) => Math.max(max, run.length), 0);
    fence = '`'.repeat(maxLen + 1);
  }
  const needsPad =
    normalized.startsWith('`') ||
    normalized.endsWith('`') ||
    (normalized.startsWith(' ') && normalized.endsWith(' ') && normalized.trim().length > 0);
  return needsPad ? `${fence} ${normalized} ${fence}` : `${fence}${normalized}${fence}`;
}

function serializeInline(node: HtmlNode, ctx: SerializerContext): string {
  if (node.type === 'text') {
    return normalizeInlineText(node.value, ctx.options.normalizeTypography, ctx.inPre);
  }

  const { tag, attrs, children } = node;

  if (tag === 'br') {
    return ctx.inTableCell ? '<br>' : '  \n';
  }

  if (tag === 'hr') {
    return '\n---\n';
  }

  if (tag === 'img') {
    if (ctx.options.stripImages) return '';
    const rawSrc = attrs.src ?? '';
    const safeSrc = sanitizeUrl(rawSrc);
    if (!safeSrc) return attrs.alt ?? '';
    ctx.counters.images++;
    const alt = (attrs.alt ?? '').replace(/[\[\]]/g, '\\$&').replace(/\s+/g, ' ').trim();
    const title = (attrs.title ?? '').trim().replace(/"/g, '\\"');
    return title ? `![${alt}](${safeSrc} "${title}")` : `![${alt}](${safeSrc})`;
  }

  if (tag === 'code' || tag === 'kbd' || tag === 'samp' || tag === 'tt') {
    const raw = getPlainText(node, false);
    if (!raw.trim() && !raw.includes(' ')) return '';
    return formatInlineCode(raw);
  }

  if (isWordNamespaceTag(tag) && ctx.options.cleanupWordArtifacts) {
    // Word inserts <o:p>&nbsp;</o:p> everywhere as empty spacing artifacts
    const inner = children.map((c) => serializeInline(c, ctx)).join('');
    return inner.trim() ? inner : '';
  }

  if (tag === 'a') {
    const label = children.map((c) => serializeInline(c, ctx)).join('').trim();
    let href = attrs.href ?? '';
    if (ctx.options.unwrapGoogleRedirects && href) {
      const unwrapped = unwrapGoogleRedirectUrl(href);
      href = unwrapped.url;
      if (unwrapped.unwrapped) ctx.counters.redirectsUnwrapped++;
    }
    const safeHref = sanitizeUrl(href);
    if (!safeHref) return label;
    ctx.counters.links++;
    const title = (attrs.title ?? '').trim().replace(/"/g, '\\"');
    const displayLabel = label || safeHref;

    if (ctx.options.linkStyle === 'reference') {
      const refIdx = registerReferenceLink(ctx, safeHref, title);
      return `[${displayLabel}][${refIdx}]`;
    }
    const formattedUrl = /\s|[()]/.test(safeHref) ? `<${safeHref}>` : safeHref;
    return title ? `[${displayLabel}](${formattedUrl} "${title}")` : `[${displayLabel}](${formattedUrl})`;
  }

  if (tag === 'input' && (attrs.type ?? '').toLowerCase() === 'checkbox') {
    return 'checked' in attrs ? '[x] ' : '[ ] ';
  }

  const styleFlags = getInlineStyleFlags(node);
  const innerRaw = children.map((c) => serializeInline(c, ctx)).join('');

  if (!innerRaw) return '';

  // Handle Google Docs quirk: <b id="docs-internal-guid-..." style="font-weight:normal;"> wraps entire doc!
  const isDocsRootB =
    (tag === 'b' || tag === 'strong') &&
    (styleFlags.normalWeight || /^docs-internal-guid/i.test(attrs.id ?? ''));

  let out = innerRaw;

  if (tag === 'mark') {
    out = wrapInlineMarker(out, '==');
  } else if (tag === 'del' || tag === 's' || tag === 'strike') {
    out = wrapInlineMarker(out, '~~');
  } else if (tag === 'em' || tag === 'i') {
    out = wrapInlineMarker(out, '*');
  } else if ((tag === 'strong' || tag === 'b') && !isDocsRootB) {
    out = wrapInlineMarker(out, ctx.options.strongMarker);
  } else if (tag === 'span' || tag === 'font' || isDocsRootB) {
    if (styleFlags.monospace) {
      out = formatInlineCode(getPlainText(node, false));
    } else {
      if (styleFlags.strike) out = wrapInlineMarker(out, '~~');
      if (styleFlags.italic) out = wrapInlineMarker(out, '*');
      if (styleFlags.bold && !styleFlags.normalWeight) {
        out = wrapInlineMarker(out, ctx.options.strongMarker);
      }
    }
  }

  return out;
}

function serializeInlineChildren(children: HtmlNode[], ctx: SerializerContext): string {
  const raw = children.map((c) => serializeInline(c, ctx)).join('');
  // Collapse redundant spaces around newlines while keeping intentional <br> (two trailing spaces)
  return raw
    .split('\n')
    .map((line) => {
      const hasHardBreak = / {2}$/.test(line);
      const cleaned = line.replace(/[ \t]+/g, ' ').trim();
      return hasHardBreak && cleaned ? `${cleaned}  ` : cleaned;
    })
    .join('\n')
    .trim();
}

function cleanCellText(text: string): string {
  return text
    .replace(/\r\n?/g, ' ')
    .replace(/\n+/g, '<br>')
    .replace(/\|/g, '\\|')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractAlign(el: HtmlElement): Align {
  const attrAlign = (el.attrs.align ?? '').toLowerCase().trim();
  const styleMap = parseStyleMap(el.attrs.style ?? '');
  const styleAlign = (styleMap['text-align'] ?? '').toLowerCase().trim();
  const val = styleAlign || attrAlign;
  if (val === 'left' || val === 'start') return 'left';
  if (val === 'center') return 'center';
  if (val === 'right' || val === 'end') return 'right';
  return null;
}

function collectTableRows(tableEl: HtmlElement): {
  headerRows: HtmlElement[];
  bodyRows: HtmlElement[];
} {
  const headerRows: HtmlElement[] = [];
  const bodyRows: HtmlElement[] = [];

  for (const child of tableEl.children) {
    if (child.type !== 'element') continue;
    if (child.tag === 'thead') {
      for (const row of child.children) {
        if (row.type === 'element' && row.tag === 'tr') headerRows.push(row);
      }
    } else if (child.tag === 'tbody' || child.tag === 'tfoot') {
      for (const row of child.children) {
        if (row.type === 'element' && row.tag === 'tr') bodyRows.push(row);
      }
    } else if (child.tag === 'tr') {
      const hasTh = child.children.some((c) => c.type === 'element' && c.tag === 'th');
      if (headerRows.length === 0 && bodyRows.length === 0 && hasTh) {
        headerRows.push(child);
      } else {
        bodyRows.push(child);
      }
    }
  }

  if (headerRows.length === 0 && bodyRows.length > 0) {
    headerRows.push(bodyRows.shift()!);
  }

  return { headerRows, bodyRows };
}

function serializeTable(tableEl: HtmlElement, ctx: SerializerContext): string {
  const { headerRows, bodyRows } = collectTableRows(tableEl);
  if (headerRows.length === 0 && bodyRows.length === 0) return '';

  const prevCell = ctx.inTableCell;
  ctx.inTableCell = true;

  const parseRow = (row: HtmlElement): { cells: string[]; aligns: Align[] } => {
    const cells: string[] = [];
    const aligns: Align[] = [];
    for (const child of row.children) {
      if (child.type === 'element' && (child.tag === 'td' || child.tag === 'th')) {
        const text = cleanCellText(serializeInlineChildren(child.children, ctx));
        cells.push(text);
        aligns.push(extractAlign(child));
      }
    }
    return { cells, aligns };
  };

  const parsedHeader = headerRows[0] ? parseRow(headerRows[0]) : { cells: [], aligns: [] };
  const parsedBody = bodyRows.map(parseRow);

  ctx.inTableCell = prevCell;

  const colCount = Math.max(
    parsedHeader.cells.length,
    ...parsedBody.map((r) => r.cells.length),
  );
  if (colCount === 0) return '';

  ctx.counters.tables++;

  const padRow = (cells: string[]): string[] =>
    Array.from({ length: colCount }, (_, idx) => cells[idx] ?? '');

  const aligns: Align[] = Array.from({ length: colCount }, (_, idx) => {
    if (parsedHeader.aligns[idx]) return parsedHeader.aligns[idx];
    for (const row of parsedBody) {
      if (row.aligns[idx]) return row.aligns[idx];
    }
    return null;
  });

  const sepCells = aligns.map((align) => {
    if (align === 'center') return ':---:';
    if (align === 'right') return '---:';
    if (align === 'left') return ':---';
    return '---';
  });

  const lines: string[] = [
    `| ${padRow(parsedHeader.cells).join(' | ')} |`,
    `| ${sepCells.join(' | ')} |`,
    ...parsedBody.map((row) => `| ${padRow(row.cells).join(' | ')} |`),
  ];

  return lines.join('\n');
}

function wrapParagraph(text: string, width: WrapWidth): string {
  if (!width || text.includes('\n')) return text;
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= width) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.join('\n');
}

function serializeCodeBlock(preEl: HtmlElement, ctx: SerializerContext): string {
  const codeChild = preEl.children.find(
    (c): c is HtmlElement => c.type === 'element' && c.tag === 'code',
  );
  const lang = detectCodeLanguage(preEl, codeChild);
  const rawCode = getPlainText(codeChild ?? preEl, true)
    .replace(/\r\n?/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/^\n/, '')
    .replace(/\n$/, '');

  const backtickRuns = rawCode.match(/`+/g);
  let fenceLen = 3;
  if (backtickRuns) {
    for (const run of backtickRuns) {
      if (run.length >= fenceLen) fenceLen = run.length + 1;
    }
  }
  const fence = '`'.repeat(fenceLen);
  ctx.counters.codeBlocks++;
  return `${fence}${lang}\n${rawCode}\n${fence}`;
}

function serializeList(listEl: HtmlElement, ctx: SerializerContext): string {
  const ordered = listEl.tag === 'ol';
  const startAttr = parseInt(listEl.attrs.start ?? '1', 10);
  let itemNum = Number.isFinite(startAttr) && startAttr >= 0 ? startAttr : 1;

  const isTopLevel = ctx.listDepth === 0;
  if (isTopLevel) ctx.counters.lists++;
  ctx.listDepth++;

  const itemBlocks: string[] = [];

  for (const child of listEl.children) {
    if (child.type !== 'element' || child.tag !== 'li') continue;

    // Detect checkbox task list item
    let checkedState: boolean | null = null;
    const inlineNodes: HtmlNode[] = [];
    const nestedLists: HtmlElement[] = [];

    for (const liChild of child.children) {
      if (liChild.type === 'element' && (liChild.tag === 'ul' || liChild.tag === 'ol')) {
        nestedLists.push(liChild);
      } else if (
        liChild.type === 'element' &&
        liChild.tag === 'input' &&
        (liChild.attrs.type ?? '').toLowerCase() === 'checkbox'
      ) {
        checkedState = 'checked' in liChild.attrs;
      } else if (liChild.type === 'element' && liChild.tag === 'p') {
        // Unwrap tight <p> inside <li>, checking for leading checkbox
        let foundCheck = false;
        for (const pChild of liChild.children) {
          if (
            !foundCheck &&
            pChild.type === 'element' &&
            pChild.tag === 'input' &&
            (pChild.attrs.type ?? '').toLowerCase() === 'checkbox'
          ) {
            checkedState = 'checked' in pChild.attrs;
            foundCheck = true;
          } else {
            inlineNodes.push(pChild);
          }
        }
      } else {
        inlineNodes.push(liChild);
      }
    }

    let text = serializeInlineChildren(inlineNodes, ctx).replace(/^\s+/, '');
    if (checkedState === null) {
      if (/^\[x\]\s+/i.test(text)) {
        checkedState = true;
        text = text.replace(/^\[x\]\s+/i, '');
      } else if (/^\[ \]\s+/.test(text)) {
        checkedState = false;
        text = text.replace(/^\[ \]\s+/, '');
      }
    }

    const marker = ordered ? `${itemNum++}. ` : `${ctx.options.bulletMarker} `;
    const checkboxPrefix = checkedState === null ? '' : checkedState ? '[x] ' : '[ ] ';
    const indent = ' '.repeat(ordered ? Math.max(3, marker.length) : 2);

    const wrappedText =
      ctx.options.wrapWidth > 0
        ? wrapParagraph(text, ctx.options.wrapWidth)
        : text;
    const textLines = wrappedText.split('\n');
    let entry = `${marker}${checkboxPrefix}${textLines[0] ?? ''}`;
    for (let k = 1; k < textLines.length; k++) {
      entry += `\n${indent}${textLines[k]}`;
    }

    for (const subList of nestedLists) {
      const subText = serializeList(subList, ctx);
      if (subText) {
        const indentedSub = subText
          .split('\n')
          .map((line) => `${indent}${line}`)
          .join('\n');
        entry += `\n${indentedSub}`;
      }
    }

    itemBlocks.push(entry);
  }

  ctx.listDepth--;
  return itemBlocks.join('\n');
}

function serializeHeading(level: number, inner: string, ctx: SerializerContext): string {
  const clean = inner.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (!ctx.firstHeading) ctx.firstHeading = clean;
  ctx.counters.headings++;

  const shifted = Math.min(6, Math.max(1, level + ctx.options.headingOffset));
  if (ctx.options.headingStyle === 'setext' && (shifted === 1 || shifted === 2)) {
    const underlineChar = shifted === 1 ? '=' : '-';
    const len = Math.max(3, clean.length);
    return `${clean}\n${underlineChar.repeat(len)}`;
  }
  return `${'#'.repeat(shifted)} ${clean}`;
}

function serializeBlocks(nodes: HtmlNode[], ctx: SerializerContext): string[] {
  const blocks: string[] = [];
  let inlineBuffer: HtmlNode[] = [];

  const flushInline = () => {
    if (inlineBuffer.length === 0) return;
    const text = serializeInlineChildren(inlineBuffer, ctx);
    inlineBuffer = [];
    if (text) {
      blocks.push(
        ctx.options.wrapWidth > 0 ? wrapParagraph(text, ctx.options.wrapWidth) : text,
      );
    }
  };

  let idx = 0;
  while (idx < nodes.length) {
    const node = nodes[idx];

    if (node.type === 'text') {
      inlineBuffer.push(node);
      idx++;
      continue;
    }

    const { tag, attrs, children } = node;

    // Group consecutive Microsoft Word fake list paragraphs into real Markdown lists
    if (ctx.options.cleanupWordArtifacts && parseWordListParagraph(node)) {
      flushInline();
      const wordListLines: string[] = [];
      const levelCounters: number[] = [];
      ctx.counters.lists++;

      while (idx < nodes.length) {
        const cur = nodes[idx];
        if (cur.type === 'text' && !cur.value.replace(/\u00A0/g, ' ').trim()) {
          idx++;
          continue;
        }
        if (cur.type !== 'element') break;
        const info = parseWordListParagraph(cur);
        if (!info) break;

        ctx.counters.msoArtifactsStripped++;
        const levelIdx = info.level - 1;
        while (levelCounters.length > info.level) levelCounters.pop();
        if (levelCounters.length < info.level) {
          while (levelCounters.length < info.level) levelCounters.push(0);
        }
        levelCounters[levelIdx]++;
        const marker = info.ordered ? `${levelCounters[levelIdx]}. ` : `${ctx.options.bulletMarker} `;
        const indent = '  '.repeat(levelIdx);
        const content = stripLeadingListMarker(serializeInlineChildren(cur.children, ctx));
        if (content) {
          wordListLines.push(`${indent}${marker}${content}`);
        }
        idx++;
      }

      if (wordListLines.length > 0) {
        blocks.push(wordListLines.join('\n'));
      }
      continue;
    }

    // Google Docs wraps the entire pasted fragment in <b id="docs-internal-guid-..." style="font-weight:normal;">
    const isDocsContainer =
      (tag === 'b' || tag === 'strong') &&
      (/^docs-internal-guid/i.test(attrs.id ?? '') ||
        getInlineStyleFlags(node).normalWeight);

    if (isDocsContainer && hasBlockChild(children)) {
      flushInline();
      blocks.push(...serializeBlocks(children, ctx));
      idx++;
      continue;
    }

    if (/^h[1-6]$/.test(tag)) {
      flushInline();
      const level = parseInt(tag[1], 10);
      const inner = serializeInlineChildren(children, ctx);
      const heading = serializeHeading(level, inner, ctx);
      if (heading) blocks.push(heading);
      idx++;
      continue;
    }

    if (tag === 'p' || tag === 'div' || tag === 'section' || tag === 'article' || tag === 'main' || tag === 'header' || tag === 'footer' || tag === 'aside' || tag === 'figure' || tag === 'figcaption' || tag === 'center' || tag === 'html' || tag === 'body' || tag === 'root') {
      if (ctx.options.cleanupWordArtifacts && tag === 'p') {
        const wordHeading = getWordHeadingLevel(node);
        if (wordHeading !== null) {
          flushInline();
          ctx.counters.msoArtifactsStripped++;
          const inner = serializeInlineChildren(children, ctx);
          const heading = serializeHeading(wordHeading, inner, ctx);
          if (heading) blocks.push(heading);
          idx++;
          continue;
        }
        if (isWordQuote(node)) {
          flushInline();
          ctx.counters.msoArtifactsStripped++;
          ctx.counters.blockquotes++;
          const inner = serializeInlineChildren(children, ctx);
          if (inner) {
            blocks.push(inner.split('\n').map((l) => `> ${l}`).join('\n'));
          }
          idx++;
          continue;
        }
      }

      if (hasBlockChild(children)) {
        flushInline();
        blocks.push(...serializeBlocks(children, ctx));
      } else {
        flushInline();
        const text = serializeInlineChildren(children, ctx);
        if (text) {
          blocks.push(
            ctx.options.wrapWidth > 0 ? wrapParagraph(text, ctx.options.wrapWidth) : text,
          );
        }
      }
      idx++;
      continue;
    }

    if (tag === 'blockquote') {
      flushInline();
      const innerBlocks = serializeBlocks(children, ctx);
      if (innerBlocks.length > 0) {
        ctx.counters.blockquotes++;
        const quoted = innerBlocks
          .join('\n\n')
          .split('\n')
          .map((line) => (line ? `> ${line}` : '>'))
          .join('\n');
        blocks.push(quoted);
      }
      idx++;
      continue;
    }

    if (tag === 'pre') {
      flushInline();
      blocks.push(serializeCodeBlock(node, ctx));
      idx++;
      continue;
    }

    if (tag === 'ul' || tag === 'ol') {
      flushInline();
      const listMd = serializeList(node, ctx);
      if (listMd) blocks.push(listMd);
      idx++;
      continue;
    }

    if (tag === 'table') {
      flushInline();
      const tableMd = serializeTable(node, ctx);
      if (tableMd) blocks.push(tableMd);
      idx++;
      continue;
    }

    if (tag === 'hr') {
      flushInline();
      blocks.push('---');
      idx++;
      continue;
    }

    if (isWordNamespaceTag(tag) && ctx.options.cleanupWordArtifacts) {
      // Unwrap only if it holds meaningful text
      if (getPlainText(node).replace(/\u00A0/g, ' ').trim()) {
        inlineBuffer.push(node);
      }
      idx++;
      continue;
    }

    // Inline or unknown element
    inlineBuffer.push(node);
    idx++;
  }

  flushInline();
  return blocks;
}

const BLOCK_TAGS = new Set<string>([
  'address',
  'article',
  'aside',
  'blockquote',
  'center',
  'div',
  'dl',
  'fieldset',
  'figure',
  'figcaption',
  'footer',
  'form',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hr',
  'li',
  'main',
  'nav',
  'ol',
  'p',
  'pre',
  'section',
  'table',
  'ul',
]);

function hasBlockChild(nodes: HtmlNode[]): boolean {
  for (const node of nodes) {
    if (node.type === 'element') {
      if (BLOCK_TAGS.has(node.tag)) return true;
      if (hasBlockChild(node.children)) return true;
    }
  }
  return false;
}

function buildFrontmatter(title: string, words: number): string {
  const safeTitle = (title || 'Untitled Document').replace(/"/g, '\\"');
  return `---\ntitle: "${safeTitle}"\nwords: ${words}\n---`;
}

function countWords(text: string): number {
  const stripped = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`~>|[\]()-]/g, ' ')
    .trim();
  if (!stripped) return 0;
  return stripped.split(/\s+/).filter(Boolean).length;
}

export function convertHtmlToMarkdown(
  html: string,
  partialOptions: Partial<ConvertOptions> = {},
): ConversionResult {
  if (html.length > MAX_INPUT_LENGTH) {
    throw new Error('limit');
  }

  const options: ConvertOptions = { ...DEFAULT_OPTIONS, ...partialOptions };
  const inputBytes = byteLength(html);

  const counters: MutableCounters = {
    headings: 0,
    lists: 0,
    tables: 0,
    links: 0,
    images: 0,
    codeBlocks: 0,
    blockquotes: 0,
    tagsStripped: 0,
    styleAttrsStripped: 0,
    commentsStripped: 0,
    msoArtifactsStripped: 0,
    redirectsUnwrapped: 0,
    dangerousBlocksStripped: 0,
    markupBytes: 0,
    styleBytes: 0,
    removedBlockBytes: 0,
  };

  if (!html.trim()) {
    return {
      markdown: '',
      firstHeading: '',
      stats: {
        inputBytes: 0,
        outputBytes: 0,
        savedBytes: 0,
        reductionRatio: 0,
        headings: 0,
        lists: 0,
        tables: 0,
        links: 0,
        images: 0,
        codeBlocks: 0,
        blockquotes: 0,
        words: 0,
        lines: 0,
        tagsStripped: 0,
        styleAttrsStripped: 0,
        commentsStripped: 0,
        msoArtifactsStripped: 0,
        redirectsUnwrapped: 0,
        dangerousBlocksStripped: 0,
        markupBytes: 0,
        styleBytes: 0,
        removedBlockBytes: 0,
        retainedContentBytes: 0,
      },
    };
  }

  const root = parseHtmlTree(html, counters, options.cleanupWordArtifacts);
  const ctx: SerializerContext = {
    options,
    counters,
    refs: [],
    refMap: new Map(),
    firstHeading: '',
    inPre: false,
    inTableCell: false,
    listDepth: 0,
  };

  const blocks = serializeBlocks(root.children, ctx);
  let body = blocks.join('\n\n').trim();

  if (options.linkStyle === 'reference' && ctx.refs.length > 0) {
    const defLines = ctx.refs.map((ref) =>
      ref.title
        ? `[${ref.index}]: ${ref.url} "${ref.title}"`
        : `[${ref.index}]: ${ref.url}`,
    );
    body = `${body}\n\n${defLines.join('\n')}`;
  }

  const words = countWords(body);
  const markdown =
    options.includeFrontmatter && body
      ? `${buildFrontmatter(ctx.firstHeading, words)}\n\n${body}`
      : body;

  const outputBytes = byteLength(markdown);
  const savedBytes = Math.max(0, inputBytes - outputBytes);
  const reductionRatio = inputBytes > 0 ? Math.max(0, (inputBytes - outputBytes) / inputBytes) : 0;
  const lines = markdown ? markdown.split('\n').length : 0;

  // Compute byte anatomy that sums cleanly to inputBytes for visual breakdown SVG
  const rawRemoved = counters.removedBlockBytes;
  const rawStyle = counters.styleBytes;
  const rawMarkup = Math.max(0, counters.markupBytes - rawStyle);
  const accounted = rawRemoved + rawStyle + rawMarkup;
  const retainedContentBytes = Math.max(0, inputBytes - accounted);

  return {
    markdown,
    firstHeading: ctx.firstHeading,
    stats: {
      inputBytes,
      outputBytes,
      savedBytes,
      reductionRatio,
      headings: counters.headings,
      lists: counters.lists,
      tables: counters.tables,
      links: counters.links,
      images: counters.images,
      codeBlocks: counters.codeBlocks,
      blockquotes: counters.blockquotes,
      words,
      lines,
      tagsStripped: counters.tagsStripped,
      styleAttrsStripped: counters.styleAttrsStripped,
      commentsStripped: counters.commentsStripped,
      msoArtifactsStripped: counters.msoArtifactsStripped,
      redirectsUnwrapped: counters.redirectsUnwrapped,
      dangerousBlocksStripped: counters.dangerousBlocksStripped,
      markupBytes: rawMarkup,
      styleBytes: rawStyle,
      removedBlockBytes: rawRemoved,
      retainedContentBytes,
    },
  };
}

export function cleanPlainTextPaste(text: string, normalizeTypography = true): string {
  let out = text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
    .replace(/\u00A0/g, ' ');
  if (normalizeTypography) {
    out = out
      .replace(/[\u201C\u201D\u201E\u00AB\u00BB]/g, '"')
      .replace(/[\u2018\u2019\u201A]/g, "'");
  }
  return out
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtmlForPlainText(block.trim()).replace(/\n/g, '<br>')}</p>`)
    .filter((p) => p !== '<p></p>')
    .join('\n');
}

function escapeHtmlForPlainText(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
