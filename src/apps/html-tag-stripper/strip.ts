export const MAX_HTML_LENGTH = 1_000_000;

export type StripHtmlOptions = {
  preserveLineBreaks: boolean;
  removeComments: boolean;
  removeScriptsAndStyles: boolean;
  decodeEntities: boolean;
  keepLinkUrls: boolean;
};

export type StripHtmlResult = {
  text: string;
  tagsRemoved: number;
  words: number;
  chars: number;
};

const RAW_TEXT_TAGS = new Set(['script', 'style', 'noscript', 'svg']);
const BLOCK_CLOSE_BREAK_TAGS = new Set([
  'p',
  'div',
  'li',
  'tr',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
]);
const BLOCK_OPEN_BREAK_TAGS = new Set([
  'p',
  'div',
  'li',
  'tr',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'hr',
  'section',
  'article',
  'header',
  'footer',
  'main',
  'aside',
  'nav',
  'pre',
]);
const VOID_TAGS = new Set([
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

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  AMP: '&',
  lt: '<',
  LT: '<',
  gt: '>',
  GT: '>',
  quot: '"',
  QUOT: '"',
  apos: "'",
  nbsp: ' ',
  NBSP: ' ',
  mdash: '\u2014',
  ndash: '\u2013',
  hellip: '\u2026',
  copy: '\u00a9',
  COPY: '\u00a9',
  reg: '\u00ae',
  REG: '\u00ae',
  trade: '\u2122',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
  bull: '\u2022',
  middot: '\u00b7',
};

// HTML 4 names for U+00A0 to U+00FF, in code point order. Names already in the table keep their value.
const LATIN1_ENTITY_NAMES = [
  'nbsp',
  'iexcl',
  'cent',
  'pound',
  'curren',
  'yen',
  'brvbar',
  'sect',
  'uml',
  'copy',
  'ordf',
  'laquo',
  'not',
  'shy',
  'reg',
  'macr',
  'deg',
  'plusmn',
  'sup2',
  'sup3',
  'acute',
  'micro',
  'para',
  'middot',
  'cedil',
  'sup1',
  'ordm',
  'raquo',
  'frac14',
  'frac12',
  'frac34',
  'iquest',
  'Agrave',
  'Aacute',
  'Acirc',
  'Atilde',
  'Auml',
  'Aring',
  'AElig',
  'Ccedil',
  'Egrave',
  'Eacute',
  'Ecirc',
  'Euml',
  'Igrave',
  'Iacute',
  'Icirc',
  'Iuml',
  'ETH',
  'Ntilde',
  'Ograve',
  'Oacute',
  'Ocirc',
  'Otilde',
  'Ouml',
  'times',
  'Oslash',
  'Ugrave',
  'Uacute',
  'Ucirc',
  'Uuml',
  'Yacute',
  'THORN',
  'szlig',
  'agrave',
  'aacute',
  'acirc',
  'atilde',
  'auml',
  'aring',
  'aelig',
  'ccedil',
  'egrave',
  'eacute',
  'ecirc',
  'euml',
  'igrave',
  'iacute',
  'icirc',
  'iuml',
  'eth',
  'ntilde',
  'ograve',
  'oacute',
  'ocirc',
  'otilde',
  'ouml',
  'divide',
  'oslash',
  'ugrave',
  'uacute',
  'ucirc',
  'uuml',
  'yacute',
  'thorn',
  'yuml',
];
const SYMBOL_ENTITIES: [string, number][] = [
  ['euro', 0x20ac],
  ['dagger', 0x2020],
  ['Dagger', 0x2021],
  ['permil', 0x2030],
  ['lsaquo', 0x2039],
  ['rsaquo', 0x203a],
  ['sbquo', 0x201a],
  ['bdquo', 0x201e],
  ['prime', 0x2032],
  ['Prime', 0x2033],
  ['larr', 0x2190],
  ['uarr', 0x2191],
  ['rarr', 0x2192],
  ['darr', 0x2193],
  ['harr', 0x2194],
  ['minus', 0x2212],
  ['le', 0x2264],
  ['ge', 0x2265],
  ['ne', 0x2260],
  ['frasl', 0x2044],
  ['hearts', 0x2665],
];
LATIN1_ENTITY_NAMES.forEach((name, index) => {
  if (!(name in NAMED_ENTITIES)) NAMED_ENTITIES[name] = String.fromCharCode(0xa0 + index);
});
for (const [name, codePoint] of SYMBOL_ENTITIES) {
  if (!(name in NAMED_ENTITIES)) NAMED_ENTITIES[name] = String.fromCodePoint(codePoint);
}

// Numeric references from 0x80 to 0x9F name Windows-1252 characters, as the HTML parsing rules say.
// The five unassigned code points (0x81, 0x8D, 0x8F, 0x90, 0x9D) keep their own code points.
const WINDOWS_1252_C1 = new Map<number, number>([
  [0x80, 0x20ac],
  [0x82, 0x201a],
  [0x83, 0x0192],
  [0x84, 0x201e],
  [0x85, 0x2026],
  [0x86, 0x2020],
  [0x87, 0x2021],
  [0x88, 0x02c6],
  [0x89, 0x2030],
  [0x8a, 0x0160],
  [0x8b, 0x2039],
  [0x8c, 0x0152],
  [0x8e, 0x017d],
  [0x91, 0x2018],
  [0x92, 0x2019],
  [0x93, 0x201c],
  [0x94, 0x201d],
  [0x95, 0x2022],
  [0x96, 0x2013],
  [0x97, 0x2014],
  [0x98, 0x02dc],
  [0x99, 0x2122],
  [0x9a, 0x0161],
  [0x9b, 0x203a],
  [0x9c, 0x0153],
  [0x9e, 0x017e],
  [0x9f, 0x0178],
]);

function isAsciiLetter(code: number): boolean {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isTagNameChar(code: number): boolean {
  return (
    isAsciiLetter(code) ||
    (code >= 48 && code <= 57) ||
    code === 45 || // -
    code === 58 // :
  );
}

function isWhitespaceChar(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f' || ch === '\v';
}

function isSafeCodePoint(cp: number): boolean {
  if (!Number.isInteger(cp) || cp < 1 || cp > 0x10ffff) return false;
  if (cp >= 0xd800 && cp <= 0xdfff) return false;
  if (cp < 0x20 && cp !== 0x09 && cp !== 0x0a && cp !== 0x0d) return false;
  return true;
}

/**
 * Decodes common named, decimal, and hex HTML entities in a single pass.
 */
function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]*);/g, (full, body: string) => {
    if (body[0] === '#') {
      const isHex = body[1] === 'x' || body[1] === 'X';
      const numStr = isHex ? body.slice(2) : body.slice(1);
      const cp = Number.parseInt(numStr, isHex ? 16 : 10);
      const windows1252 = WINDOWS_1252_C1.get(cp);
      if (windows1252 !== undefined) return String.fromCodePoint(windows1252);
      return isSafeCodePoint(cp) ? String.fromCodePoint(cp) : full;
    }
    return Object.hasOwn(NAMED_ENTITIES, body) ? NAMED_ENTITIES[body] : full;
  });
}

function isSafeLinkUrl(rawHref: string, decodeEntities: boolean): string | null {
  const decoded = (decodeEntities ? decodeHtmlEntities(rawHref) : rawHref).trim();
  if (/^(https?:\/\/|mailto:)/i.test(decoded)) {
    return decoded;
  }
  return null;
}

/**
 * Extracts the `href` attribute value from an `<a ...>` attribute slice.
 */
function extractHrefAttribute(attrsSlice: string): string | null {
  let i = 0;
  const len = attrsSlice.length;

  while (i < len) {
    // A stray `>` (left over from a quoted attribute name) is skipped too, so the scan always advances.
    while (i < len && (isWhitespaceChar(attrsSlice[i]) || '/>'.includes(attrsSlice[i]))) i++;
    if (i >= len) break;

    const nameStart = i;
    while (
      i < len &&
      !isWhitespaceChar(attrsSlice[i]) &&
      attrsSlice[i] !== '=' &&
      attrsSlice[i] !== '/' &&
      attrsSlice[i] !== '>'
    ) {
      i++;
    }
    const attrName = attrsSlice.slice(nameStart, i).toLowerCase();

    while (i < len && isWhitespaceChar(attrsSlice[i])) i++;
    let attrVal = '';
    if (i < len && attrsSlice[i] === '=') {
      i++;
      while (i < len && isWhitespaceChar(attrsSlice[i])) i++;
      if (i < len && (attrsSlice[i] === '"' || attrsSlice[i] === "'")) {
        const quote = attrsSlice[i];
        i++;
        const valStart = i;
        while (i < len && attrsSlice[i] !== quote) i++;
        attrVal = attrsSlice.slice(valStart, i);
        if (i < len && attrsSlice[i] === quote) i++;
      } else {
        const valStart = i;
        while (i < len && !isWhitespaceChar(attrsSlice[i]) && attrsSlice[i] !== '>') i++;
        attrVal = attrsSlice.slice(valStart, i);
      }
    }

    if (attrName === 'href') {
      return attrVal;
    }
  }

  return null;
}

/**
 * Finds the matching closing tag for raw-text elements like script, style, noscript, or svg.
 */
function findClosingRawTag(
  input: string,
  startPos: number,
  tagName: string,
  visited: Uint8Array,
): { start: number; end: number } | null {
  const len = input.length;
  const targetLen = tagName.length;
  let depth = 1;
  let i = startPos;

  while (i < len) {
    const lt = input.indexOf('<', i);
    if (lt === -1) return null;

    // Track nested <svg> tags when stripping <svg>...</svg>
    if (tagName === 'svg' && input[lt + 1] !== '/') {
      const maybeOpen = input.slice(lt + 1, lt + 1 + targetLen).toLowerCase();
      const afterOpen = input[lt + 1 + targetLen];
      if (maybeOpen === 'svg' && (afterOpen === undefined || isWhitespaceChar(afterOpen) || afterOpen === '>' || afterOpen === '/')) {
        const closeBracket = findTagCloseBracket(input, lt + 1 + targetLen, visited);
        if (closeBracket !== -1) {
          const selfClosed = input[closeBracket - 1] === '/';
          if (!selfClosed) depth++;
          i = closeBracket + 1;
          continue;
        }
      }
    }

    if (input[lt + 1] === '/') {
      const candidate = input.slice(lt + 2, lt + 2 + targetLen).toLowerCase();
      if (candidate === tagName) {
        let p = lt + 2 + targetLen;
        if (p === len || isWhitespaceChar(input[p]) || input[p] === '>' || input[p] === '/') {
          p = input.indexOf('>', p);
          // No `>` left anywhere, so no later closing tag can complete either.
          if (p === -1) return null;
          depth--;
          if (depth === 0) {
            return { start: lt, end: p + 1 };
          }
          i = p + 1;
          continue;
        }
      }
    }

    i = lt + 1;
  }

  return null;
}

/**
 * Scans forward from inside a tag to its closing `>`, respecting quoted attributes.
 *
 * `visited` records unquoted positions already scanned. A later scan only reaches one if the
 * earlier scan failed, so it can stop there: input with many unclosed tags stays linear.
 */
function findTagCloseBracket(input: string, startPos: number, visited: Uint8Array): number {
  const len = input.length;
  let pos = startPos;
  while (pos < len) {
    if (visited[pos]) return -1;
    visited[pos] = 1;
    const ch = input[pos];
    if (ch === '"' || ch === "'") {
      pos = input.indexOf(ch, pos + 1);
      if (pos === -1) return -1;
      pos++;
      continue;
    }
    if (ch === '>') return pos;
    pos++;
  }
  return -1;
}

function appendBreakOrSpace(out: string[], preserveLineBreaks: boolean, forceNewline = false): void {
  const last = out.length > 0 ? out[out.length - 1] : '';
  if (preserveLineBreaks) {
    if (forceNewline) {
      out.push('\n');
    } else if (last !== '' && !last.endsWith('\n') && last !== '- ') {
      out.push('\n');
    }
  } else if (last !== '' && !isWhitespaceChar(last[last.length - 1]) && last !== '- ') {
    out.push(' ');
  }
}

function normalizeWhitespace(raw: string, preserveLineBreaks: boolean): string {
  const normalizedNewlines = raw.replace(/\r\n?/g, '\n');

  if (!preserveLineBreaks) {
    return normalizedNewlines.replace(/\s+/g, ' ').trim();
  }

  const lines = normalizedNewlines.split('\n').map((line) =>
    line.replace(/[ \t\f\v\u00a0]+/g, ' ').trim(),
  );

  const collapsed: string[] = [];
  let consecutiveEmpty = 0;

  for (const line of lines) {
    if (line === '') {
      if (collapsed.length === 0) continue;
      consecutiveEmpty++;
      if (consecutiveEmpty <= 1) {
        collapsed.push('');
      }
    } else {
      consecutiveEmpty = 0;
      collapsed.push(line);
    }
  }

  while (collapsed.length > 0 && collapsed[collapsed.length - 1] === '') {
    collapsed.pop();
  }

  return collapsed.join('\n');
}

/**
 * Strips HTML tags, comments, and optionally scripts/styles into clean plain text
 * using a pure character state-machine parser (zero DOM usage).
 */
export function stripHtml(input: string, opts: StripHtmlOptions): StripHtmlResult {
  if (input.length > MAX_HTML_LENGTH) {
    throw new Error('limit');
  }

  const len = input.length;
  const out: string[] = [];
  const linkStack: (string | null)[] = [];
  const visited = new Uint8Array(len);
  let tagsRemoved = 0;
  let i = 0;
  let textStart = 0;

  const flushText = (end: number) => {
    if (end > textStart) {
      const slice = input.slice(textStart, end);
      out.push(opts.decodeEntities ? decodeHtmlEntities(slice) : slice);
    }
  };

  while (i < len) {
    const lt = input.indexOf('<', i);
    if (lt === -1) break;

    // 1. HTML comment: <!-- ... -->
    if (input.startsWith('<!--', lt)) {
      flushText(lt);
      const closeComment = input.indexOf('-->', lt + 4);
      const end = closeComment === -1 ? len : closeComment + 3;
      if (opts.removeComments) {
        tagsRemoved++;
      } else {
        const rawComment = input.slice(lt, end);
        out.push(opts.decodeEntities ? decodeHtmlEntities(rawComment) : rawComment);
      }
      i = end;
      textStart = end;
      continue;
    }

    // 2. CDATA section: <![CDATA[ ... ]]>
    if (input.startsWith('<![CDATA[', lt)) {
      flushText(lt);
      const closeCdata = input.indexOf(']]>', lt + 9);
      if (closeCdata === -1) {
        out.push(input.slice(lt + 9));
        tagsRemoved++;
        i = len;
        textStart = len;
      } else {
        out.push(input.slice(lt + 9, closeCdata));
        tagsRemoved++;
        i = closeCdata + 3;
        textStart = i;
      }
      continue;
    }

    // 3. DOCTYPE / declaration / processing instruction: <!...> or <?...>
    if (input[lt + 1] === '!' || input[lt + 1] === '?') {
      const closeBracket = findTagCloseBracket(input, lt + 2, visited);
      if (closeBracket !== -1) {
        flushText(lt);
        tagsRemoved++;
        i = closeBracket + 1;
        textStart = i;
        continue;
      }
      i = lt + 1;
      continue;
    }

    // 4. Standard opening or closing tag: <tag ...> or </tag>
    const isClosing = input[lt + 1] === '/';
    const nameStart = isClosing ? lt + 2 : lt + 1;
    if (nameStart >= len || !isAsciiLetter(input.charCodeAt(nameStart))) {
      i = lt + 1;
      continue;
    }

    let nameEnd = nameStart + 1;
    while (nameEnd < len && isTagNameChar(input.charCodeAt(nameEnd))) {
      nameEnd++;
    }

    // After tag name, expect whitespace, '>', or '/'
    if (
      nameEnd < len &&
      !isWhitespaceChar(input[nameEnd]) &&
      input[nameEnd] !== '>' &&
      input[nameEnd] !== '/'
    ) {
      i = lt + 1;
      continue;
    }

    const closeBracket = findTagCloseBracket(input, nameEnd, visited);
    if (closeBracket === -1) {
      i = lt + 1;
      continue;
    }

    flushText(lt);
    tagsRemoved++;

    const tagName = input.slice(nameStart, nameEnd).toLowerCase();
    const selfClosing = !isClosing && (input[closeBracket - 1] === '/' || VOID_TAGS.has(tagName));
    const afterTag = closeBracket + 1;

    if (!isClosing && !selfClosing && opts.removeScriptsAndStyles && RAW_TEXT_TAGS.has(tagName)) {
      const rawClose = findClosingRawTag(input, afterTag, tagName, visited);
      if (rawClose) {
        tagsRemoved++;
        i = rawClose.end;
        textStart = rawClose.end;
      } else {
        i = len;
        textStart = len;
      }
      continue;
    }

    if (tagName === 'br') {
      appendBreakOrSpace(out, opts.preserveLineBreaks, true);
    } else if (!isClosing) {
      if (tagName === 'li') {
        appendBreakOrSpace(out, opts.preserveLineBreaks, false);
        if (opts.preserveLineBreaks) {
          out.push('- ');
        }
      } else if (BLOCK_OPEN_BREAK_TAGS.has(tagName)) {
        appendBreakOrSpace(out, opts.preserveLineBreaks, false);
      } else if (tagName === 'a' && !selfClosing) {
        const attrs = input.slice(nameEnd, closeBracket);
        const href = extractHrefAttribute(attrs);
        linkStack.push(href ? isSafeLinkUrl(href, opts.decodeEntities) : null);
      }
    } else {
      if (tagName === 'a') {
        const href = linkStack.length > 0 ? linkStack.pop() : null;
        if (opts.keepLinkUrls && href) {
          out.push(` (${href})`);
        }
      } else if (BLOCK_CLOSE_BREAK_TAGS.has(tagName)) {
        appendBreakOrSpace(out, opts.preserveLineBreaks, false);
      } else if (tagName === 'td' || tagName === 'th') {
        const last = out.length > 0 ? out[out.length - 1] : '';
        if (last !== '' && !isWhitespaceChar(last[last.length - 1])) {
          out.push(' ');
        }
      }
    }

    i = afterTag;
    textStart = afterTag;
  }

  flushText(len);

  const text = normalizeWhitespace(out.join(''), opts.preserveLineBreaks);
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;

  return {
    text,
    tagsRemoved,
    words,
    chars: text.length,
  };
}
