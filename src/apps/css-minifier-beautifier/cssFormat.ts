export type CssMode = 'minify' | 'beautify';

export type IndentStyle = '2' | '4' | 'tab';

export type PresetId = 'design-system' | 'minified-bundle' | 'keyframes-calc';

export type CssIssueCode =
  | 'unclosedComment'
  | 'unclosedString'
  | 'unclosedBrace'
  | 'unexpectedClosingBrace'
  | 'unclosedParen'
  | 'unexpectedClosingParen'
  | 'unclosedBracket'
  | 'unexpectedClosingBracket';

export interface CssIssue {
  code: CssIssueCode;
  line: number;
  col: number;
}

export interface MinifyOptions {
  removeComments: boolean;
  preserveImportantComments: boolean;
  shortenHex: boolean;
  removeZeroUnits: boolean;
  shortenDecimals: boolean;
  compactFunctions: boolean;
}

export interface BeautifyOptions {
  indent: IndentStyle;
  spaceBeforeBrace: boolean;
  newlineBetweenRules: boolean;
  blankLineBetweenRules: boolean;
  sortProperties: boolean;
}

export interface FormatOptions {
  mode: CssMode;
  minify: MinifyOptions;
  beautify: BeautifyOptions;
}

export interface CssStats {
  originalBytes: number;
  outputBytes: number;
  byteDelta: number;
  savingsFraction: number;
  originalLines: number;
  outputLines: number;
  lineDelta: number;
  ruleCount: number;
  declarationCount: number;
  commentCount: number;
  atRuleCount: number;
  customPropCount: number;
}

export interface CssFormatResult {
  output: string;
  stats: CssStats;
  issues: CssIssue[];
}

export interface DiffRow {
  kind: 'same' | 'added' | 'removed';
  leftLine: number | null;
  rightLine: number | null;
  text: string;
}

export const MAX_CSS_BYTES = 512 * 1024;

export const DEFAULT_MINIFY_OPTIONS: MinifyOptions = {
  removeComments: true,
  preserveImportantComments: true,
  shortenHex: true,
  removeZeroUnits: true,
  shortenDecimals: true,
  compactFunctions: true,
};

export const DEFAULT_BEAUTIFY_OPTIONS: BeautifyOptions = {
  indent: '2',
  spaceBeforeBrace: true,
  newlineBetweenRules: true,
  blankLineBetweenRules: true,
  sortProperties: false,
};

export const DEFAULT_FORMAT_OPTIONS: FormatOptions = {
  mode: 'minify',
  minify: DEFAULT_MINIFY_OPTIONS,
  beautify: DEFAULT_BEAUTIFY_OPTIONS,
};

export const PRESET_ORDER: PresetId[] = ['design-system', 'minified-bundle', 'keyframes-calc'];

export const SAMPLE_PRESETS: Record<PresetId, string> = {
  'design-system': `/*! Lumi Design System v2.4 | MIT License */
:root {
  --brand-primary: #2266ee;
  --brand-surface: #ffffff;
  --brand-border: #ccddeeaa;
  --space-unit: 0.5rem;
  --gap-zero: 0px;
  --toggle-on: ;
  --focus-ring: rgba(34, 102, 238, 0.35);
}

/* Primary interactive card */
.card {
  display: flex;
  flex-direction: column;
  gap: calc(var(--space-unit) * 2 + 0.25rem);
  padding: 1.00rem 1.50rem 0px 1.50rem;
  background-color: var(--brand-surface);
  background-image: url("data:image/svg+xml;charset=utf-8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12'><circle cx='6' cy='6' r='2' fill='#2266ee'/></svg>");
  border: 1px solid var(--brand-border);
  border-radius: 0.75rem;
  box-shadow: 0px 4px 16px rgba(15, 23, 42, 0.08);
  transition: transform 0.2s ease, box-shadow 0.2s ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0px 8px 24px var(--focus-ring);
  }
}

.card > .card__title,
.card > .card__meta {
  margin: 0px 0px 0.5rem 0rem;
  color: #112233;
}

.card__badge + .card__title {
  margin-top: 0.25rem;
}

@supports (backdrop-filter: blur(8px)) {
  .card--glass {
    background: rgba(255, 255, 255, 0.72);
    -webkit-backdrop-filter: blur(8px);
    backdrop-filter: blur(8px);
  }
}

@media (min-width: 768px) {
  .card {
    padding: 2.00rem;
    max-width: clamp(20rem, 50vw + 2rem, 48rem);
  }
}`,

  'minified-bundle': `/*! UI Bundle v1.8 */@layer reset,components;@layer reset{*,*::before,*::after{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,sans-serif;line-height:1.5;color:#1e293b;background:#f8fafc}}@layer components{.btn{display:inline-flex;align-items:center;gap:.5rem;padding:.5rem 1rem;border:1px solid #cbd5e1;border-radius:.5rem;background:#fff;color:#0f172a;font-weight:600;cursor:pointer}.btn:hover{background:#f1f5f9}.btn.primary{background:#2563eb;border-color:#2563eb;color:#fff}.btn.primary:hover{background:#1d4ed8}.toolbar>.btn+.btn{margin-inline-start:.25rem}.panel{padding:1.25rem;border:1px solid #e2e8f0;border-radius:.75rem;background:#fff;box-shadow:0 1px 2px rgba(15,23,42,.06)}@media (max-width:640px){.panel{padding:.875rem}.btn{width:100%;justify-content:center}}}`,

  'keyframes-calc': `/* Motion tokens & math() stress test */
@keyframes pulse-ring {
  0% {
    transform: scale(0.85) rotate(0deg);
    opacity: 0.90;
    box-shadow: 0px 0px 0px 0px rgba(34, 102, 238, 0.50);
  }
  50% {
    transform: scale(1.00) rotate(0deg);
    opacity: 0.40;
    box-shadow: 0px 0px 0px 12px rgba(34, 102, 238, 0.00);
  }
  100% {
    transform: scale(0.85) rotate(0deg);
    opacity: 0.90;
    box-shadow: 0px 0px 0px 0px rgba(34, 102, 238, 0.00);
  }
}

.banner {
  --header-h: 64px;
  --gutter: 0px;
  min-height: calc(100vh - var(--header-h) + 0px);
  width: min(100% - 2rem, 72rem);
  padding-inline: clamp(1rem, 4vw - 0.5rem, 3rem);
  margin-block: max(1rem, 2vh + 0.5rem);
  animation: pulse-ring 2.4s ease-in-out 0s infinite;
  transition-delay: 0ms;
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  background: linear-gradient(90deg, #aabbcc 0%, #ffffff88 100%);
}

.banner::after {
  content: "CSS \"calc(1 + 2)\" /* keep me */";
  display: inline-block;
  margin-inline-start: 0.50rem;
}

.banner[data-state="active"] {
  background-image: url(data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E);
  color: #000000;
}`,
};

type TokenType =
  | 'comment'
  | 'string'
  | 'url'
  | 'whitespace'
  | 'lbrace'
  | 'rbrace'
  | 'lparen'
  | 'rparen'
  | 'lbracket'
  | 'rbracket'
  | 'colon'
  | 'semicolon'
  | 'comma'
  | 'raw';

interface CssToken {
  type: TokenType;
  value: string;
  line: number;
  col: number;
  important?: boolean;
}

type CssNode =
  | { type: 'comment'; value: string; important: boolean }
  | { type: 'at-statement'; name: string; prelude: CssToken[]; hasSemicolon: boolean }
  | { type: 'at-block'; name: string; prelude: CssToken[]; nodes: CssNode[] }
  | { type: 'rule'; selector: CssToken[]; nodes: CssNode[] }
  | {
      type: 'declaration';
      property: string;
      propertyTokens: CssToken[];
      value: CssToken[];
      important: boolean;
      isCustomProp: boolean;
      hasSemicolon: boolean;
    }
  | { type: 'raw'; tokens: CssToken[]; hasSemicolon: boolean };

const LENGTH_ZERO_UNITS = new Set([
  'px',
  'em',
  'rem',
  'ex',
  'ch',
  'cap',
  'ic',
  'lh',
  'rlh',
  'vh',
  'vw',
  'vi',
  'vb',
  'vmin',
  'vmax',
  'svh',
  'svw',
  'svi',
  'svb',
  'svmin',
  'svmax',
  'lvh',
  'lvw',
  'lvi',
  'lvb',
  'lvmin',
  'lvmax',
  'dvh',
  'dvw',
  'dvi',
  'dvb',
  'dvmin',
  'dvmax',
  'cqw',
  'cqh',
  'cqi',
  'cqb',
  'cqmin',
  'cqmax',
  'cm',
  'mm',
  'q',
  'in',
  'pc',
  'pt',
]);

const MATH_FUNCTIONS = new Set([
  'calc',
  '-webkit-calc',
  '-moz-calc',
  'min',
  'max',
  'clamp',
  'round',
  'mod',
  'rem',
  'abs',
  'sign',
]);

const COMBINATOR_CHARS = new Set(['>', '+', '~']);

const encoder = new TextEncoder();

export function getByteLength(text: string): number {
  return encoder.encode(text).length;
}

export function countLines(text: string): number {
  if (!text) return 0;
  let count = 1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\r') {
      count++;
      if (text[i + 1] === '\n') i++;
    } else if (ch === '\n') {
      count++;
    }
  }
  return count;
}

function isIdentChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return /[a-zA-Z0-9_-]/.test(ch) || ch.charCodeAt(0) >= 0x80;
}

function isHexChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return /[0-9a-fA-F]/.test(ch);
}

function isWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';
}

function tokenizeCss(input: string): { tokens: CssToken[]; issues: CssIssue[] } {
  const tokens: CssToken[] = [];
  const issues: CssIssue[] = [];
  const stack: Array<{ kind: 'brace' | 'paren' | 'bracket'; line: number; col: number }> = [];

  let i = 0;
  let line = 1;
  let col = 1;
  const len = input.length;

  const advance = (count = 1): void => {
    for (let k = 0; k < count && i < len; k++) {
      const ch = input[i];
      i++;
      if (ch === '\r') {
        if (input[i] === '\n') i++;
        line++;
        col = 1;
      } else if (ch === '\n' || ch === '\f') {
        line++;
        col = 1;
      } else {
        col++;
      }
    }
  };

  while (i < len) {
    const ch = input[i];
    const startLine = line;
    const startCol = col;

    // Comment /* ... */
    if (ch === '/' && input[i + 1] === '*') {
      const startIdx = i;
      const important = input[i + 2] === '!';
      advance(2);
      let closed = false;
      while (i < len) {
        if (input[i] === '*' && input[i + 1] === '/') {
          advance(2);
          closed = true;
          break;
        }
        advance(1);
      }
      if (!closed) {
        issues.push({ code: 'unclosedComment', line: startLine, col: startCol });
      }
      tokens.push({
        type: 'comment',
        value: input.slice(startIdx, i),
        line: startLine,
        col: startCol,
        important,
      });
      continue;
    }

    // Quoted string '...' or "..."
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const startIdx = i;
      advance(1);
      let closed = false;
      while (i < len) {
        const cur = input[i];
        if (cur === '\\') {
          advance(1);
          if (i < len) advance(1);
          continue;
        }
        if (cur === quote) {
          advance(1);
          closed = true;
          break;
        }
        if (cur === '\n' || cur === '\r' || cur === '\f') {
          break;
        }
        advance(1);
      }
      if (!closed) {
        issues.push({ code: 'unclosedString', line: startLine, col: startCol });
      }
      tokens.push({
        type: 'string',
        value: input.slice(startIdx, i),
        line: startLine,
        col: startCol,
      });
      continue;
    }

    // url(...) safe scanner
    if (
      (ch === 'u' || ch === 'U') &&
      input.slice(i, i + 4).toLowerCase() === 'url(' &&
      !isIdentChar(i > 0 ? input[i - 1] : undefined)
    ) {
      const startIdx = i;
      advance(4); // consume 'url('
      while (i < len && isWhitespace(input[i])) advance(1);

      let closed = false;
      if (i < len && (input[i] === '"' || input[i] === "'")) {
        const quote = input[i];
        const qLine = line;
        const qCol = col;
        advance(1);
        let qClosed = false;
        while (i < len) {
          if (input[i] === '\\') {
            advance(1);
            if (i < len) advance(1);
            continue;
          }
          if (input[i] === quote) {
            advance(1);
            qClosed = true;
            break;
          }
          if (input[i] === '\n' || input[i] === '\r' || input[i] === '\f') break;
          advance(1);
        }
        if (!qClosed) {
          issues.push({ code: 'unclosedString', line: qLine, col: qCol });
        }
        while (i < len && isWhitespace(input[i])) advance(1);
        if (i < len && input[i] === ')') {
          advance(1);
          closed = true;
        }
      } else {
        while (i < len) {
          if (input[i] === '\\') {
            advance(1);
            if (i < len) advance(1);
            continue;
          }
          if (input[i] === ')') {
            advance(1);
            closed = true;
            break;
          }
          advance(1);
        }
      }

      if (!closed) {
        issues.push({ code: 'unclosedParen', line: startLine, col: startCol });
      }
      tokens.push({
        type: 'url',
        value: input.slice(startIdx, i),
        line: startLine,
        col: startCol,
      });
      continue;
    }

    // Whitespace
    if (isWhitespace(ch)) {
      const startIdx = i;
      while (i < len && isWhitespace(input[i])) advance(1);
      tokens.push({
        type: 'whitespace',
        value: input.slice(startIdx, i),
        line: startLine,
        col: startCol,
      });
      continue;
    }

    // Structural punctuation
    if (ch === '{') {
      stack.push({ kind: 'brace', line: startLine, col: startCol });
      advance(1);
      tokens.push({ type: 'lbrace', value: '{', line: startLine, col: startCol });
      continue;
    }
    if (ch === '}') {
      const idx = findLastOpen(stack, 'brace');
      if (idx === -1) {
        issues.push({ code: 'unexpectedClosingBrace', line: startLine, col: startCol });
      } else {
        // Close any unclosed inner items first
        while (stack.length - 1 > idx) {
          const orphan = stack.pop()!;
          issues.push({
            code: orphan.kind === 'paren' ? 'unclosedParen' : orphan.kind === 'bracket' ? 'unclosedBracket' : 'unclosedBrace',
            line: orphan.line,
            col: orphan.col,
          });
        }
        stack.pop();
      }
      advance(1);
      tokens.push({ type: 'rbrace', value: '}', line: startLine, col: startCol });
      continue;
    }
    if (ch === '(') {
      stack.push({ kind: 'paren', line: startLine, col: startCol });
      advance(1);
      tokens.push({ type: 'lparen', value: '(', line: startLine, col: startCol });
      continue;
    }
    if (ch === ')') {
      const idx = findLastOpen(stack, 'paren');
      if (idx === -1) {
        issues.push({ code: 'unexpectedClosingParen', line: startLine, col: startCol });
      } else {
        while (stack.length - 1 > idx) {
          const orphan = stack.pop()!;
          issues.push({
            code: orphan.kind === 'paren' ? 'unclosedParen' : orphan.kind === 'bracket' ? 'unclosedBracket' : 'unclosedBrace',
            line: orphan.line,
            col: orphan.col,
          });
        }
        stack.pop();
      }
      advance(1);
      tokens.push({ type: 'rparen', value: ')', line: startLine, col: startCol });
      continue;
    }
    if (ch === '[') {
      stack.push({ kind: 'bracket', line: startLine, col: startCol });
      advance(1);
      tokens.push({ type: 'lbracket', value: '[', line: startLine, col: startCol });
      continue;
    }
    if (ch === ']') {
      const idx = findLastOpen(stack, 'bracket');
      if (idx === -1) {
        issues.push({ code: 'unexpectedClosingBracket', line: startLine, col: startCol });
      } else {
        while (stack.length - 1 > idx) {
          const orphan = stack.pop()!;
          issues.push({
            code: orphan.kind === 'paren' ? 'unclosedParen' : orphan.kind === 'bracket' ? 'unclosedBracket' : 'unclosedBrace',
            line: orphan.line,
            col: orphan.col,
          });
        }
        stack.pop();
      }
      advance(1);
      tokens.push({ type: 'rbracket', value: ']', line: startLine, col: startCol });
      continue;
    }
    if (ch === ':') {
      advance(1);
      tokens.push({ type: 'colon', value: ':', line: startLine, col: startCol });
      continue;
    }
    if (ch === ';') {
      advance(1);
      tokens.push({ type: 'semicolon', value: ';', line: startLine, col: startCol });
      continue;
    }
    if (ch === ',') {
      advance(1);
      tokens.push({ type: 'comma', value: ',', line: startLine, col: startCol });
      continue;
    }

    // Backslash escape in raw CSS (e.g. \.foo\:bar)
    if (ch === '\\') {
      const startIdx = i;
      advance(1);
      if (i < len) advance(1);
      tokens.push({ type: 'raw', value: input.slice(startIdx, i), line: startLine, col: startCol });
      continue;
    }

    // Raw chunk: read up to next special delimiter
    const startIdx = i;
    advance(1);
    while (i < len) {
      const c = input[i];
      if (
        isWhitespace(c) ||
        c === '{' ||
        c === '}' ||
        c === '(' ||
        c === ')' ||
        c === '[' ||
        c === ']' ||
        c === ':' ||
        c === ';' ||
        c === ',' ||
        c === '"' ||
        c === "'" ||
        c === '\\' ||
        (c === '/' && input[i + 1] === '*')
      ) {
        break;
      }
      if (
        (c === 'u' || c === 'U') &&
        input.slice(i, i + 4).toLowerCase() === 'url(' &&
        !isIdentChar(input[i - 1])
      ) {
        break;
      }
      advance(1);
    }
    tokens.push({
      type: 'raw',
      value: input.slice(startIdx, i),
      line: startLine,
      col: startCol,
    });
  }

  // Remaining unclosed delimiters
  for (let s = stack.length - 1; s >= 0; s--) {
    const item = stack[s];
    issues.push({
      code:
        item.kind === 'brace'
          ? 'unclosedBrace'
          : item.kind === 'paren'
            ? 'unclosedParen'
            : 'unclosedBracket',
      line: item.line,
      col: item.col,
    });
  }

  issues.sort((a, b) => a.line - b.line || a.col - b.col);
  return { tokens, issues };
}

function findLastOpen(
  stack: Array<{ kind: 'brace' | 'paren' | 'bracket'; line: number; col: number }>,
  kind: 'brace' | 'paren' | 'bracket',
): number {
  for (let i = stack.length - 1; i >= 0; i--) {
    if (stack[i].kind === kind) return i;
  }
  return -1;
}

function trimTokens(tokens: CssToken[]): CssToken[] {
  let start = 0;
  let end = tokens.length;
  while (start < end && tokens[start].type === 'whitespace') start++;
  while (end > start && tokens[end - 1].type === 'whitespace') end--;
  return tokens.slice(start, end);
}

function firstMeaningfulToken(tokens: CssToken[]): CssToken | undefined {
  return tokens.find((t) => t.type !== 'whitespace' && t.type !== 'comment');
}

function tokensToString(tokens: CssToken[]): string {
  return tokens.map((t) => t.value).join('');
}

function splitImportant(tokens: CssToken[]): { value: CssToken[]; important: boolean } {
  const trimmed = trimTokens(tokens);
  if (trimmed.length === 0) return { value: trimmed, important: false };

  // Check last non-ws/non-comment tokens for `!important` or `!` + `important`
  let end = trimmed.length - 1;
  while (end >= 0 && (trimmed[end].type === 'whitespace' || trimmed[end].type === 'comment')) {
    end--;
  }
  if (end < 0) return { value: trimmed, important: false };

  const last = trimmed[end];
  if (last.type === 'raw' && /^!important$/i.test(last.value)) {
    const trailingComments = trimmed.slice(end + 1).filter((t) => t.type === 'comment');
    const before = trimTokens(trimmed.slice(0, end));
    return { value: [...before, ...trailingComments], important: true };
  }

  // Case: `!` followed by optional ws and `important`
  if (last.type === 'raw' && /^important$/i.test(last.value)) {
    let bangIdx = end - 1;
    while (bangIdx >= 0 && trimmed[bangIdx].type === 'whitespace') bangIdx--;
    if (bangIdx >= 0 && trimmed[bangIdx].type === 'raw' && trimmed[bangIdx].value === '!') {
      const trailingComments = trimmed.slice(end + 1).filter((t) => t.type === 'comment');
      const before = trimTokens(trimmed.slice(0, bangIdx));
      return { value: [...before, ...trailingComments], important: true };
    }
  }

  return { value: trimmed, important: false };
}

function extractLeadingComments(tokens: CssToken[]): { comments: CssToken[]; rest: CssToken[] } {
  const comments: CssToken[] = [];
  let idx = 0;
  while (idx < tokens.length) {
    if (tokens[idx].type === 'whitespace') {
      idx++;
      continue;
    }
    if (tokens[idx].type === 'comment') {
      comments.push(tokens[idx]);
      idx++;
      continue;
    }
    break;
  }
  return { comments, rest: tokens.slice(idx) };
}

function parseBlock(tokens: CssToken[], startIdx: number, inBlock: boolean): { nodes: CssNode[]; nextIdx: number } {
  const nodes: CssNode[] = [];
  let i = startIdx;
  let buffer: CssToken[] = [];
  let parenDepth = 0;
  let bracketDepth = 0;

  const flushStatement = (hasSemicolon: boolean): void => {
    const { comments, rest } = extractLeadingComments(buffer);
    for (const c of comments) {
      nodes.push({ type: 'comment', value: c.value, important: Boolean(c.important) });
    }
    const trimmed = trimTokens(rest);
    buffer = [];
    if (trimmed.length === 0) return;

    const first = firstMeaningfulToken(trimmed);
    if (first && first.type === 'raw' && first.value.startsWith('@')) {
      const name = first.value.toLowerCase();
      const firstIdx = trimmed.indexOf(first);
      const prelude = trimTokens(trimmed.slice(firstIdx + 1));
      nodes.push({ type: 'at-statement', name, prelude, hasSemicolon });
      return;
    }

    if (inBlock) {
      // Find first top-level colon
      let pd = 0;
      let bd = 0;
      let colonIdx = -1;
      for (let k = 0; k < trimmed.length; k++) {
        const tk = trimmed[k];
        if (tk.type === 'lparen') pd++;
        else if (tk.type === 'rparen' && pd > 0) pd--;
        else if (tk.type === 'lbracket') bd++;
        else if (tk.type === 'rbracket' && bd > 0) bd--;
        else if (tk.type === 'colon' && pd === 0 && bd === 0) {
          colonIdx = k;
          break;
        }
      }
      if (colonIdx !== -1) {
        const propTokens = trimTokens(trimmed.slice(0, colonIdx));
        const rawProp = tokensToString(propTokens).trim();
        const isCustomProp = rawProp.startsWith('--');
        const rawColonToken = trimmed[colonIdx];
        const restColonIdx = rest.indexOf(rawColonToken);
        const rawValTokens = restColonIdx !== -1 ? rest.slice(restColonIdx + 1) : trimmed.slice(colonIdx + 1);
        const valHadWhitespaceOnly =
          rawValTokens.length > 0 && rawValTokens.every((t) => t.type === 'whitespace');
        const { value, important } = splitImportant(rawValTokens);
        const preservedValue: CssToken[] =
          isCustomProp && value.length === 0 && valHadWhitespaceOnly
            ? [{ type: 'whitespace', value: ' ', line: rawColonToken.line, col: rawColonToken.col }]
            : value;
        nodes.push({
          type: 'declaration',
          property: isCustomProp ? rawProp : rawProp.toLowerCase(),
          propertyTokens: propTokens,
          value: preservedValue,
          important,
          isCustomProp,
          hasSemicolon,
        });
        return;
      }
    }

    nodes.push({ type: 'raw', tokens: trimmed, hasSemicolon });
  };

  while (i < tokens.length) {
    const tk = tokens[i];

    if (tk.type === 'lparen') {
      parenDepth++;
      buffer.push(tk);
      i++;
      continue;
    }
    if (tk.type === 'rparen') {
      if (parenDepth > 0) parenDepth--;
      buffer.push(tk);
      i++;
      continue;
    }
    if (tk.type === 'lbracket') {
      bracketDepth++;
      buffer.push(tk);
      i++;
      continue;
    }
    if (tk.type === 'rbracket') {
      if (bracketDepth > 0) bracketDepth--;
      buffer.push(tk);
      i++;
      continue;
    }

    if (parenDepth === 0 && bracketDepth === 0) {
      if (tk.type === 'comment' && buffer.every((t) => t.type === 'whitespace' || t.type === 'comment')) {
        buffer = [];
        nodes.push({ type: 'comment', value: tk.value, important: Boolean(tk.important) });
        i++;
        continue;
      }

      if (tk.type === 'semicolon') {
        flushStatement(true);
        i++;
        continue;
      }

      if (tk.type === 'lbrace') {
        const { comments, rest } = extractLeadingComments(buffer);
        for (const c of comments) {
          nodes.push({ type: 'comment', value: c.value, important: Boolean(c.important) });
        }
        const header = trimTokens(rest);
        buffer = [];
        const child = parseBlock(tokens, i + 1, true);
        i = child.nextIdx;

        const first = firstMeaningfulToken(header);
        if (first && first.type === 'raw' && first.value.startsWith('@')) {
          const name = first.value.toLowerCase();
          const firstIdx = header.indexOf(first);
          const prelude = trimTokens(header.slice(firstIdx + 1));
          nodes.push({ type: 'at-block', name, prelude, nodes: child.nodes });
        } else {
          nodes.push({ type: 'rule', selector: header, nodes: child.nodes });
        }
        continue;
      }

      if (tk.type === 'rbrace') {
        if (inBlock) {
          flushStatement(false);
          return { nodes, nextIdx: i + 1 };
        }
        // Stray closing brace at top-level: flush and keep token as raw so nothing vanishes silently
        flushStatement(false);
        nodes.push({ type: 'raw', tokens: [tk], hasSemicolon: false });
        i++;
        continue;
      }
    }

    buffer.push(tk);
    i++;
  }

  flushStatement(false);
  return { nodes, nextIdx: i };
}

function collectAstStats(nodes: CssNode[], acc: { rules: number; declarations: number; atRules: number; customProps: number }): void {
  for (const node of nodes) {
    if (node.type === 'rule') {
      acc.rules++;
      collectAstStats(node.nodes, acc);
    } else if (node.type === 'at-block') {
      acc.atRules++;
      collectAstStats(node.nodes, acc);
    } else if (node.type === 'at-statement') {
      acc.atRules++;
    } else if (node.type === 'declaration') {
      acc.declarations++;
      if (node.isCustomProp) acc.customProps++;
    }
  }
}

function shortenHexColor(raw: string): string {
  // Replace standalone #aabbcc and #aabbccdd inside raw token text (value context only)
  return raw.replace(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6})(?![0-9a-zA-Z_-])/g, (match, hex: string) => {
    const h = hex.toLowerCase();
    if (h.length === 6) {
      if (h[0] === h[1] && h[2] === h[3] && h[4] === h[5]) {
        return `#${h[0]}${h[2]}${h[4]}`;
      }
      return `#${h}`;
    }
    if (h.length === 8) {
      if (h[0] === h[1] && h[2] === h[3] && h[4] === h[5] && h[6] === h[7]) {
        return `#${h[0]}${h[2]}${h[4]}${h[6]}`;
      }
      return `#${h}`;
    }
    return match;
  });
}

function shortenZeroUnitsAndDecimals(
  raw: string,
  opts: { removeZeroUnits: boolean; shortenDecimals: boolean; allowZeroUnitDrop: boolean },
): string {
  let out = raw;

  if (opts.shortenDecimals) {
    // Strip unnecessary trailing zeros in fractional numbers: 1.50rem -> 1.5rem, 2.00px -> 2px, 0.00 -> 0
    // Avoid touching versions like 1.2.3 by checking surrounding chars
    out = out.replace(/(?<![0-9a-zA-Z_.-])([+-]?\d+)\.(\d+)(?![0-9.])/g, (match, intPart: string, fracPart: string) => {
      const trimmedFrac = fracPart.replace(/0+$/, '');
      if (!trimmedFrac) return intPart;
      return `${intPart}.${trimmedFrac}`;
    });
    // Shorten leading zero: 0.5 -> .5, -0.5 -> -.5, +0.5 -> +.5
    out = out.replace(/(?<![0-9a-zA-Z_.-])([+-]?)0\.(\d+)/g, '$1.$2');
  }

  if (opts.removeZeroUnits && opts.allowZeroUnitDrop) {
    // Replace 0px / 0.0rem / -0em / +0pt with 0 (keeping 0s, 0ms, 0%, 0deg, etc.)
    out = out.replace(/(?<![0-9a-zA-Z_.-])([+-]?)(?:0(?:\.0+)?|\.0+)([a-zA-Z]+)(?![0-9a-zA-Z_-])/g, (match, _sign: string, unit: string) => {
      if (LENGTH_ZERO_UNITS.has(unit.toLowerCase())) {
        return '0';
      }
      return match;
    });
  }

  return out;
}

function compactUrlToken(urlValue: string): string {
  // Preserve url(...) verbatim; only trim outer whitespace inside url( "..." ) when quoted
  const m = urlValue.match(/^url\(\s*(['"])([\s\S]*)\1\s*\)$/i);
  if (m) {
    return `url(${m[1]}${m[2]}${m[1]})`;
  }
  return urlValue;
}

function filterCommentsFromTokens(tokens: CssToken[], minify: MinifyOptions): CssToken[] {
  const out: CssToken[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    if (tk.type === 'comment') {
      const keep = !minify.removeComments || (minify.preserveImportantComments && Boolean(tk.important));
      if (keep) {
        out.push(tk);
      } else {
        // Avoid fusing two adjacent raw/string tokens separated only by a removed comment
        const prev = out[out.length - 1];
        const next = tokens[i + 1];
        if (prev && next && prev.type !== 'whitespace' && next.type !== 'whitespace') {
          if (needsSpaceBetweenRaw(prev, next)) {
            out.push({ type: 'whitespace', value: ' ', line: tk.line, col: tk.col });
          }
        }
      }
      continue;
    }
    out.push(tk);
  }
  return out;
}

function needsSpaceBetweenRaw(prev: CssToken, next: CssToken): boolean {
  if (
    prev.type === 'comma' ||
    prev.type === 'colon' ||
    prev.type === 'semicolon' ||
    prev.type === 'lparen' ||
    prev.type === 'lbrace' ||
    prev.type === 'lbracket' ||
    next.type === 'comma' ||
    next.type === 'semicolon' ||
    next.type === 'rparen' ||
    next.type === 'rbrace' ||
    next.type === 'rbracket'
  ) {
    return false;
  }
  return true;
}

function isPureOperatorToken(tk: CssToken | undefined, op: '+' | '-' | '*' | '/'): boolean {
  return Boolean(tk && tk.type === 'raw' && tk.value === op);
}

function isFunctionNameBeforeParen(tokens: CssToken[], lparenIdx: number): string {
  const prev = lparenIdx > 0 ? tokens[lparenIdx - 1] : undefined;
  if (!prev || prev.type !== 'raw') return '';
  // Extract trailing identifier (e.g. `calc` from `calc`, or `rgb` from `rgb`, or `-webkit-calc`)
  const m = prev.value.match(/([a-zA-Z_-][a-zA-Z0-9_-]*)$/);
  return m ? m[1].toLowerCase() : '';
}

function serializeValueTokens(
  rawTokens: CssToken[],
  mode: CssMode,
  minify: MinifyOptions,
  context: 'value' | 'custom-prop' | 'selector' | 'prelude',
): string {
  const isMinify = mode === 'minify';
  const tokens = isMinify ? filterCommentsFromTokens(rawTokens, minify) : rawTokens;
  // Special case: custom property whose value was intentionally a single space (`--on: ;`)
  if (context === 'custom-prop' && rawTokens.length === 1 && rawTokens[0].type === 'whitespace') {
    return ' ';
  }

  const trimmed = trimTokens(tokens);
  if (trimmed.length === 0) return '';

  // Stack tracking paren contexts: 'math' when inside calc/min/max/clamp/etc.
  const parenStack: Array<'math' | 'other'> = [];
  let bracketDepth = 0;
  const inMath = (): boolean => parenStack.includes('math');

  let out = '';

  const prevNonWs = (idx: number): CssToken | undefined => {
    for (let k = idx - 1; k >= 0; k--) {
      if (trimmed[k].type !== 'whitespace') return trimmed[k];
    }
    return undefined;
  };
  const nextNonWs = (idx: number): CssToken | undefined => {
    for (let k = idx + 1; k < trimmed.length; k++) {
      if (trimmed[k].type !== 'whitespace') return trimmed[k];
    }
    return undefined;
  };

  for (let i = 0; i < trimmed.length; i++) {
    const tk = trimmed[i];

    if (tk.type === 'whitespace') {
      const prev = prevNonWs(i);
      const next = nextNonWs(i);
      if (!prev || !next) continue;

      if (isMinify) {
        // Inside math functions (calc/min/max/clamp), ALWAYS preserve space around + and - operators
        if (
          inMath() &&
          (isPureOperatorToken(prev, '+') ||
            isPureOperatorToken(prev, '-') ||
            isPureOperatorToken(next, '+') ||
            isPureOperatorToken(next, '-'))
        ) {
          out += ' ';
          continue;
        }

        // Remove spaces around commas (when compactFunctions enabled)
        if (minify.compactFunctions && (prev.type === 'comma' || next.type === 'comma')) {
          continue;
        }

        // Remove spaces inside parens / brackets (when compactFunctions enabled)
        if (
          minify.compactFunctions &&
          (prev.type === 'lparen' || next.type === 'rparen' || prev.type === 'lbracket' || next.type === 'rbracket')
        ) {
          continue;
        }

        // In selectors, compact combinators >, +, ~
        if (context === 'selector') {
          const prevIsComb = prev.type === 'raw' && COMBINATOR_CHARS.has(prev.value);
          const nextIsComb = next.type === 'raw' && COMBINATOR_CHARS.has(next.value);
          if (prevIsComb || nextIsComb) {
            continue;
          }
          // Compact space after : in @media (min-width: 768px) only in prelude, NEVER in selector (`a :hover` != `a:hover`)
        }

        if (context === 'prelude') {
          if (prev.type === 'colon' || next.type === 'colon') {
            continue;
          }
        }

        // Remove spaces around / in non-math declaration values if safe? No, keep `16px / 1.5` or `grid-row: 1 / 3` valid as `16px/1.5` and `1/3`
        if (
          context === 'value' &&
          !inMath() &&
          minify.compactFunctions &&
          (isPureOperatorToken(prev, '/') || isPureOperatorToken(next, '/'))
        ) {
          continue;
        }

        // Compact spaces around `=` inside attribute selectors `[attr = "val"]`
        if (
          context === 'selector' &&
          ((prev.type === 'raw' && prev.value.endsWith('=')) || (next.type === 'raw' && next.value.startsWith('=')))
        ) {
          continue;
        }

        // Collapse compact function spaces when compactFunctions is false -> keep single space
        out += ' ';
      } else {
        // Beautify mode: clean normalized single space
        if (prev.type === 'comma' && next.type !== 'comma') {
          out += ' ';
          continue;
        }
        if (prev.type === 'lparen' || next.type === 'rparen' || prev.type === 'lbracket' || next.type === 'rbracket') {
          continue;
        }
        out += ' ';
      }
      continue;
    }

    if (tk.type === 'lparen') {
      const fnName = isFunctionNameBeforeParen(trimmed, i);
      const nextContext: 'math' | 'other' = MATH_FUNCTIONS.has(fnName) ? 'math' : parenStack[parenStack.length - 1] === 'math' && fnName === '' ? 'math' : 'other';
      // Ensure nested parens directly inside calc(...) keep math operator spacing active
      parenStack.push(nextContext);
      out += '(';
      continue;
    }

    if (tk.type === 'rparen') {
      parenStack.pop();
      out += ')';
      continue;
    }

    if (tk.type === 'lbracket') {
      bracketDepth++;
      out += '[';
      continue;
    }

    if (tk.type === 'rbracket') {
      if (bracketDepth > 0) bracketDepth--;
      out += ']';
      continue;
    }

    if (tk.type === 'comma') {
      out += isMinify ? (minify.compactFunctions ? ',' : ', ') : ', ';
      // If beautify and next token is already whitespace, the whitespace branch will emit ' ' cleanly without doubling
      if ((!isMinify || !minify.compactFunctions) && nextNonWs(i) && trimmed[i + 1]?.type === 'whitespace') {
        out = out.slice(0, -1); // let the following whitespace token emit the single space
      }
      continue;
    }

    if (tk.type === 'url') {
      out += isMinify ? compactUrlToken(tk.value) : tk.value;
      continue;
    }

    if (tk.type === 'string' || tk.type === 'comment') {
      out += tk.value;
      continue;
    }

    if (tk.type === 'colon') {
      out += context === 'prelude' && !isMinify ? ': ' : ':';
      if (context === 'prelude' && !isMinify && trimmed[i + 1]?.type === 'whitespace') {
        out = out.slice(0, -1);
      }
      continue;
    }

    if (tk.type === 'raw') {
      let val = tk.value;

      // In minify mode, handle embedded operators inside math functions safely (e.g. `100% + 2rem` stays spaced; `a-b` stays identifier)
      if (isMinify && (context === 'value' || context === 'custom-prop')) {
        if (minify.shortenHex) {
          val = shortenHexColor(val);
        }
        val = shortenZeroUnitsAndDecimals(val, {
          removeZeroUnits: minify.removeZeroUnits,
          shortenDecimals: minify.shortenDecimals,
          allowZeroUnitDrop: context === 'value' && !inMath(),
        });
      }

      if (isMinify && context === 'prelude' && minify.removeZeroUnits && !inMath()) {
        val = shortenZeroUnitsAndDecimals(val, {
          removeZeroUnits: true,
          shortenDecimals: minify.shortenDecimals,
          allowZeroUnitDrop: true,
        });
      }

      if (isMinify && context === 'selector') {
        // Also normalize leading-zero in selectors? No, safer to keep selectors exact except combinator whitespace.
      }

      // Guard: inside math(), if raw token is `+` or `-` and prev non-ws had a space that got consumed, ensure spacing!
      // Already handled by the whitespace branch above; here just handle case where beautify has `calc(100% - 2rem)` without double space.
      if (!isMinify && context === 'selector' && parenStack.length === 0 && bracketDepth === 0 && !val.startsWith('\\')) {
        // Space selector combinators (>, +, ~) cleanly when beautifying (avoid touching escaped chars)
        let expanded = '';
        for (let ci = 0; ci < val.length; ci++) {
          const ch = val[ci];
          if (COMBINATOR_CHARS.has(ch)) {
            const left = expanded.length > 0 ? expanded[expanded.length - 1] : out.length > 0 ? out[out.length - 1] : '';
            const right = val[ci + 1] ?? '';
            if (left && left !== ' ' && left !== '\t' && left !== '\n') expanded += ' ';
            expanded += ch;
            if (right && right !== ' ' && right !== '\t' && right !== '\n') expanded += ' ';
          } else {
            expanded += ch;
          }
        }
        val = expanded;
      }

      if (!isMinify && context === 'prelude' && tk.value.startsWith('(')) {
        out += val;
        continue;
      }

      // Handle selector beautify: ensure space around >, +, ~ if desired (only when separated by whitespace originally, already normalized!)
      out += val;
      continue;
    }

    out += tk.value;
  }

  // Final safeguard for minify mode: ensure no space before `,` inside math/function calls
  if (isMinify && minify.compactFunctions) {
    // Only safe outside strings/urls/comments — already handled structurally above!
  }

  return out;
}

function makeIndent(style: IndentStyle, depth: number): string {
  const unit = style === 'tab' ? '\t' : style === '4' ? '    ' : '  ';
  return unit.repeat(depth);
}

const VENDOR_PREFIX_RE = /^-(?:webkit|moz|ms|o)-/i;

function unprefixedPropName(prop: string): string {
  return prop.replace(VENDOR_PREFIX_RE, '').toLowerCase();
}

function compareDeclarations(a: { property: string; isCustomProp: boolean }, b: { property: string; isCustomProp: boolean }): number {
  // 1. Custom properties stay at top in their original relative order
  if (a.isCustomProp && b.isCustomProp) return 0;
  if (a.isCustomProp) return -1;
  if (b.isCustomProp) return 1;

  // 2. Compare canonical unprefixed name alphabetically
  const baseA = unprefixedPropName(a.property);
  const baseB = unprefixedPropName(b.property);
  if (baseA !== baseB) {
    return baseA < baseB ? -1 : 1;
  }

  // 3. Same unprefixed property: vendor-prefixed comes BEFORE standard unprefixed
  const prefA = VENDOR_PREFIX_RE.test(a.property);
  const prefB = VENDOR_PREFIX_RE.test(b.property);
  if (prefA && !prefB) return -1;
  if (!prefA && prefB) return 1;

  // 4. Preserve relative order among identical names / multiple vendor prefixes
  return 0;
}

function sortDeclarationRuns(nodes: CssNode[]): CssNode[] {
  const result: CssNode[] = [];
  let run: Array<{ comments: Extract<CssNode, { type: 'comment' }>[]; decl: Extract<CssNode, { type: 'declaration' }> }> = [];
  let pendingComments: Extract<CssNode, { type: 'comment' }>[] = [];

  const flushRun = (): void => {
    if (run.length > 0) {
      run.sort((a, b) => compareDeclarations(a.decl, b.decl));
      for (const item of run) {
        for (const c of item.comments) result.push(c);
        result.push(item.decl);
      }
      run = [];
    }
    for (const c of pendingComments) result.push(c);
    pendingComments = [];
  };

  for (const node of nodes) {
    if (node.type === 'comment') {
      pendingComments.push(node);
    } else if (node.type === 'declaration') {
      run.push({ comments: pendingComments, decl: node });
      pendingComments = [];
    } else {
      flushRun();
      result.push(node);
    }
  }
  flushRun();
  return result;
}

function renderMinified(nodes: CssNode[], opts: MinifyOptions): string {
  const parts: string[] = [];

  const visibleNodes = nodes.filter((n) => {
    if (n.type === 'comment') {
      return !opts.removeComments || (opts.preserveImportantComments && n.important);
    }
    return true;
  });

  for (let i = 0; i < visibleNodes.length; i++) {
    const node = visibleNodes[i];
    const isLast = i === visibleNodes.length - 1;

    if (node.type === 'comment') {
      parts.push(node.value);
      continue;
    }

    if (node.type === 'at-statement') {
      const prelude = serializeValueTokens(node.prelude, 'minify', opts, 'prelude');
      parts.push(`${node.name}${prelude ? ' ' + prelude : ''};`);
      continue;
    }

    if (node.type === 'at-block') {
      const prelude = serializeValueTokens(node.prelude, 'minify', opts, 'prelude');
      const inner = renderMinified(node.nodes, opts);
      // Add space between @media and `(` only? Actually `@media(min-width:768px)` is valid, wait: `@media screen and (min-width:768px)` needs space after `@media` when prelude doesn't start with `(`.
      const sep = prelude ? (prelude.startsWith('(') ? '' : ' ') : '';
      parts.push(`${node.name}${sep}${prelude}{${inner}}`);
      continue;
    }

    if (node.type === 'rule') {
      const selector = serializeValueTokens(node.selector, 'minify', opts, 'selector');
      const inner = renderMinified(node.nodes, opts);
      parts.push(`${selector}{${inner}}`);
      continue;
    }

    if (node.type === 'declaration') {
      const val = serializeValueTokens(
        node.value,
        'minify',
        opts,
        node.isCustomProp ? 'custom-prop' : 'value',
      );
      const imp = node.important ? '!important' : '';
      // Drop trailing semicolon before `}` (or end of block)
      const next = visibleNodes[i + 1];
      const omitSemi = isLast || !next;
      parts.push(`${node.property}:${val}${imp}${omitSemi ? '' : ';'}`);
      continue;
    }

    if (node.type === 'raw') {
      const text = serializeValueTokens(node.tokens, 'minify', opts, 'value');
      parts.push(`${text}${node.hasSemicolon && !isLast ? ';' : ''}`);
    }
  }

  return parts.join('');
}

function renderBeautified(nodes: CssNode[], opts: BeautifyOptions, depth: number): string {
  const orderedNodes = opts.sortProperties ? sortDeclarationRuns(nodes) : nodes;
  const ind = makeIndent(opts.indent, depth);
  const braceSep = opts.spaceBeforeBrace ? ' ' : '';
  const pieces: string[] = [];

  const isBlockNode = (n: CssNode | undefined): boolean =>
    Boolean(n && (n.type === 'rule' || n.type === 'at-block'));

  for (let i = 0; i < orderedNodes.length; i++) {
    const node = orderedNodes[i];
    const prev = orderedNodes[i - 1];

    // Determine separator before this node
    let sep = '';
    if (i > 0) {
      if (depth === 0) {
        if (!opts.newlineBetweenRules) {
          sep = ' ';
        } else if (opts.blankLineBetweenRules && (isBlockNode(node) || isBlockNode(prev))) {
          sep = '\n\n';
        } else {
          sep = '\n';
        }
      } else {
        if (opts.blankLineBetweenRules && isBlockNode(node) && prev && prev.type !== 'comment') {
          sep = '\n\n';
        } else {
          sep = '\n';
        }
      }
    }

    if (node.type === 'comment') {
      // Normalize multiline comment indentation only when it's a standalone single line
      pieces.push(`${sep}${ind}${node.value}`);
      continue;
    }

    if (node.type === 'at-statement') {
      const prelude = serializeValueTokens(node.prelude, 'beautify', DEFAULT_MINIFY_OPTIONS, 'prelude');
      pieces.push(`${sep}${ind}${node.name}${prelude ? ' ' + prelude : ''};`);
      continue;
    }

    if (node.type === 'at-block') {
      const prelude = serializeValueTokens(node.prelude, 'beautify', DEFAULT_MINIFY_OPTIONS, 'prelude');
      const header = `${node.name}${prelude ? ' ' + prelude : ''}${braceSep}{`;
      if (node.nodes.length === 0) {
        pieces.push(`${sep}${ind}${header}}`);
      } else {
        const inner = renderBeautified(node.nodes, opts, depth + 1);
        pieces.push(`${sep}${ind}${header}\n${inner}\n${ind}}`);
      }
      continue;
    }

    if (node.type === 'rule') {
      const selector = serializeValueTokens(node.selector, 'beautify', DEFAULT_MINIFY_OPTIONS, 'selector');
      const header = `${selector}${braceSep}{`;
      if (node.nodes.length === 0) {
        pieces.push(`${sep}${ind}${header}}`);
      } else {
        const inner = renderBeautified(node.nodes, opts, depth + 1);
        pieces.push(`${sep}${ind}${header}\n${inner}\n${ind}}`);
      }
      continue;
    }

    if (node.type === 'declaration') {
      const val = serializeValueTokens(
        node.value,
        'beautify',
        DEFAULT_MINIFY_OPTIONS,
        node.isCustomProp ? 'custom-prop' : 'value',
      );
      const imp = node.important ? ' !important' : '';
      const colonSpace = val === ' ' ? ' ' : val ? ' ' : '';
      const renderedVal = val === ' ' ? '' : val;
      pieces.push(`${sep}${ind}${node.property}:${colonSpace}${renderedVal}${imp};`);
      continue;
    }

    if (node.type === 'raw') {
      const text = serializeValueTokens(node.tokens, 'beautify', DEFAULT_MINIFY_OPTIONS, 'value');
      pieces.push(`${sep}${ind}${text}${node.hasSemicolon ? ';' : ''}`);
    }
  }

  return pieces.join('');
}

export function formatCss(input: string, options: FormatOptions = DEFAULT_FORMAT_OPTIONS): CssFormatResult {
  const originalBytes = getByteLength(input);
  const originalLines = countLines(input);

  if (!input.trim()) {
    return {
      output: '',
      stats: {
        originalBytes,
        outputBytes: 0,
        byteDelta: -originalBytes,
        savingsFraction: originalBytes > 0 ? 1 : 0,
        originalLines,
        outputLines: 0,
        lineDelta: -originalLines,
        ruleCount: 0,
        declarationCount: 0,
        commentCount: 0,
        atRuleCount: 0,
        customPropCount: 0,
      },
      issues: [],
    };
  }

  const { tokens, issues } = tokenizeCss(input);
  const commentCount = tokens.reduce((n, t) => n + (t.type === 'comment' ? 1 : 0), 0);

  const { nodes } = parseBlock(tokens, 0, false);
  const astCounts = { rules: 0, declarations: 0, atRules: 0, customProps: 0 };
  collectAstStats(nodes, astCounts);

  const output =
    options.mode === 'minify'
      ? renderMinified(nodes, options.minify)
      : renderBeautified(nodes, options.beautify, 0);

  const outputBytes = getByteLength(output);
  const outputLines = countLines(output);
  const byteDelta = outputBytes - originalBytes;
  const savingsFraction = originalBytes > 0 ? (originalBytes - outputBytes) / originalBytes : 0;

  return {
    output,
    stats: {
      originalBytes,
      outputBytes,
      byteDelta,
      savingsFraction,
      originalLines,
      outputLines,
      lineDelta: outputLines - originalLines,
      ruleCount: astCounts.rules,
      declarationCount: astCounts.declarations,
      commentCount,
      atRuleCount: astCounts.atRules,
      customPropCount: astCounts.customProps,
    },
    issues,
  };
}

/**
 * Generates line-by-line diff rows using LCS (capped at 350 lines per side for responsiveness).
 */
export function computeLineDiff(before: string, after: string): DiffRow[] {
  const a = before ? before.replace(/\r\n?/g, '\n').split('\n') : [];
  const b = after ? after.replace(/\r\n?/g, '\n').split('\n') : [];

  if (a.length === 0 && b.length === 0) return [];

  // Fallback for very large stylesheets so UI never stalls
  if (a.length > 350 || b.length > 350) {
    const rows: DiffRow[] = [];
    const maxLen = Math.max(a.length, b.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < a.length && i < b.length && a[i] === b[i]) {
        rows.push({ kind: 'same', leftLine: i + 1, rightLine: i + 1, text: a[i] });
      } else {
        if (i < a.length) rows.push({ kind: 'removed', leftLine: i + 1, rightLine: null, text: a[i] });
        if (i < b.length) rows.push({ kind: 'added', leftLine: null, rightLine: i + 1, text: b[i] });
      }
    }
    return rows;
  }

  const m = a.length;
  const n = b.length;
  const dp: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      rows.push({ kind: 'same', leftLine: i + 1, rightLine: j + 1, text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ kind: 'removed', leftLine: i + 1, rightLine: null, text: a[i] });
      i++;
    } else {
      rows.push({ kind: 'added', leftLine: null, rightLine: j + 1, text: b[j] });
      j++;
    }
  }
  while (i < m) {
    rows.push({ kind: 'removed', leftLine: i + 1, rightLine: null, text: a[i] });
    i++;
  }
  while (j < n) {
    rows.push({ kind: 'added', leftLine: null, rightLine: j + 1, text: b[j] });
    j++;
  }
  return rows;
}
