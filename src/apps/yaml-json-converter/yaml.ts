export type Direction = 'yaml-to-json' | 'json-to-yaml';
export type IndentOption = 2 | 4 | 'tab';
export type QuoteStyle = 'auto' | 'always-single' | 'always-double';
export type PresetId = 'k8s' | 'gha' | 'docker' | 'openapi';

export type YamlScalar = null | boolean | number | string;
export type YamlObject = { [key: string]: YamlValue };
export type YamlValue = YamlScalar | YamlValue[] | YamlObject;

export type YamlWarningCode =
  | 'tab-indent'
  | 'duplicate-key'
  | 'norway-gotcha'
  | 'numeric-string'
  | 'multi-doc';

export type YamlWarning = {
  code: YamlWarningCode;
  line: number;
  col: number;
  detail: string;
};

export type YamlErrorCode =
  | 'limit'
  | 'syntax'
  | 'unexpected-indent'
  | 'unterminated-quote'
  | 'unterminated-flow'
  | 'unknown-alias'
  | 'invalid-anchor'
  | 'max-depth'
  | 'alias-limit'
  | 'invalid-json'
  | 'invalid-escape';

export type YamlParseError = {
  code: YamlErrorCode;
  message: string;
  line: number;
  col: number;
  snippet: string;
};

export type TypeCounts = {
  string: number;
  number: number;
  boolean: number;
  null: number;
  array: number;
  object: number;
};

export type StructureStats = {
  keys: number;
  maxDepth: number;
  arrayItems: number;
  totalNodes: number;
  typeCounts: TypeCounts;
  inputBytes: number;
  outputBytes: number;
  byteDelta: number;
  byteDeltaRatio: number;
};

export type ParseResult =
  | {
      ok: true;
      value: YamlValue;
      documents: YamlValue[];
      isMultiDoc: boolean;
      warnings: YamlWarning[];
      commentCount: number;
    }
  | {
      ok: false;
      error: YamlParseError;
      warnings: YamlWarning[];
    };

export type ConvertOptions = {
  direction: Direction;
  indent: IndentOption;
  quoteStyle: QuoteStyle;
  flowThreshold: number;
  sortKeys: boolean;
  minifyJson: boolean;
  stripComments: boolean;
  docStartMarker: boolean;
};

export type ConvertResult =
  | {
      ok: true;
      output: string;
      parsed: YamlValue;
      isMultiDoc: boolean;
      documentCount: number;
      warnings: YamlWarning[];
      commentCount: number;
      stats: StructureStats;
    }
  | {
      ok: false;
      error: YamlParseError;
      warnings: YamlWarning[];
    };

export type SerializeYamlOptions = {
  indent?: IndentOption;
  quoteStyle?: QuoteStyle;
  flowThreshold?: number;
  sortKeys?: boolean;
  docStartMarker?: boolean;
  isMultiDoc?: boolean;
};

export type SerializeJsonOptions = {
  indent?: IndentOption;
  minify?: boolean;
  sortKeys?: boolean;
};

export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MAX_NESTING_DEPTH = 64;
export const MAX_ALIAS_EXPANSIONS = 1000;

const NORWAY_WORDS: ReadonlySet<string> = new Set([
  'yes',
  'no',
  'y',
  'n',
  'on',
  'off',
]);

const RESERVED_PLAIN_WORDS: ReadonlySet<string> = new Set([
  'null',
  '~',
  'true',
  'false',
  'yes',
  'no',
  'y',
  'n',
  'on',
  'off',
  '.inf',
  '-.inf',
  '+.inf',
  '.nan',
]);

const textEncoder = new TextEncoder();

export function utf8ByteLength(text: string): number {
  return textEncoder.encode(text).length;
}

class InternalParseError extends Error {
  readonly code: YamlErrorCode;
  readonly line: number;
  readonly col: number;

  constructor(code: YamlErrorCode, message: string, line: number, col: number) {
    super(message);
    this.code = code;
    this.line = line;
    this.col = col;
  }
}

type LineEntry = {
  raw: string;
  text: string; // tabs expanded to 2 spaces for indentation recovery
  indent: number;
  lineNo: number; // 1-based original line number
  hadTabIndent: boolean;
};

type AnchorStore = Map<string, YamlValue>;

function makeSnippet(lines: readonly string[], lineNo: number): string {
  const idx = lineNo - 1;
  if (idx < 0 || idx >= lines.length) return '';
  const line = lines[idx];
  return line.length > 120 ? line.slice(0, 120) + '...' : line;
}

function isBlankOrComment(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.length === 0 || trimmed.startsWith('#');
}

function isDocStartLine(text: string): boolean {
  if (!text.startsWith('---')) return false;
  if (text.length === 3) return true;
  const ch = text[3];
  return ch === ' ' || ch === '\t';
}

function isDocEndLine(text: string): boolean {
  if (!text.startsWith('...')) return false;
  if (text.length === 3) return true;
  const ch = text[3];
  return ch === ' ' || ch === '\t';
}

function isDirectiveLine(text: string): boolean {
  return /^%(YAML|TAG)\b/.test(text);
}

function expandLeadingTabs(raw: string): { text: string; hadTab: boolean; firstTabCol: number } {
  let out = '';
  let hadTab = false;
  let firstTabCol = -1;
  let i = 0;
  while (i < raw.length && (raw[i] === ' ' || raw[i] === '\t')) {
    if (raw[i] === '\t') {
      if (!hadTab) {
        hadTab = true;
        firstTabCol = i + 1;
      }
      out += '  ';
    } else {
      out += ' ';
    }
    i++;
  }
  return { text: out + raw.slice(i), hadTab, firstTabCol };
}

function leadingSpaces(text: string): number {
  let count = 0;
  while (count < text.length && text[count] === ' ') count++;
  return count;
}

/**
 * Finds the index of an inline YAML comment '#' outside single/double quotes.
 * Per YAML 1.2, a comment must either start at index 0 or follow whitespace.
 */
function findInlineCommentIndex(input: string): number {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inSingle) {
      if (ch === "'") {
        if (input[i + 1] === "'") {
          i++;
        } else {
          inSingle = false;
        }
      }
      continue;
    }
    if (inDouble) {
      if (ch === '\\') {
        i++;
      } else if (ch === '"') {
        inDouble = false;
      }
      continue;
    }
    if (ch === "'") {
      inSingle = true;
    } else if (ch === '"') {
      inDouble = true;
    } else if (ch === '#') {
      if (i === 0 || input[i - 1] === ' ' || input[i - 1] === '\t') {
        return i;
      }
    }
  }
  return -1;
}

function stripInlineComment(input: string): { value: string; hadComment: boolean } {
  const idx = findInlineCommentIndex(input);
  if (idx === -1) return { value: input, hadComment: false };
  return { value: input.slice(0, idx).trimEnd(), hadComment: true };
}

/**
 * Strips comments from raw YAML text while preserving quoted strings and block scalars.
 */
export function stripYamlComments(input: string): string {
  const normalized = input.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const result: string[] = [];
  let blockIndent: number | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const expanded = expandLeadingTabs(line);
    const indent = leadingSpaces(expanded.text);
    const trimmed = expanded.text.trim();

    if (blockIndent !== null) {
      if (trimmed.length === 0 || indent > blockIndent) {
        result.push(line);
        continue;
      }
      blockIndent = null;
    }

    if (trimmed.startsWith('#')) {
      continue;
    }

    const stripped = stripInlineComment(line);
    const cleanLine = stripped.hadComment ? stripped.value : line;
    result.push(cleanLine);

    const afterClean = cleanLine.trimEnd();
    if (/(?:^|[\s:])[|>][+-]?[1-9]?$/.test(afterClean)) {
      blockIndent = indent;
    }
  }

  return result.join('\n');
}

function deepCloneValue(value: YamlValue, state: { expansions: number }, line: number, col: number): YamlValue {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  state.expansions++;
  if (state.expansions > MAX_ALIAS_EXPANSIONS) {
    throw new InternalParseError(
      'alias-limit',
      'Alias expansion limit exceeded (possible circular or exponential anchor).',
      line,
      col,
    );
  }
  if (Array.isArray(value)) {
    return value.map((item) => deepCloneValue(item, state, line, col));
  }
  const plain: YamlObject = {};
  for (const key of Object.keys(value)) {
    plain[key] = deepCloneValue(value[key], state, line, col);
  }
  return plain;
}

function isPlainObject(val: YamlValue): val is YamlObject {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Checks whether a plain unquoted scalar triggers YAML 1.1 Norway problem
 * or leading-zero / trailing-zero numeric gotchas.
 */
function inspectPlainScalarWarnings(
  raw: string,
  lineNo: number,
  col: number,
  warnings: YamlWarning[],
  isKey: boolean,
): void {
  const lower = raw.toLowerCase();
  if (NORWAY_WORDS.has(lower)) {
    warnings.push({
      code: 'norway-gotcha',
      line: lineNo,
      col,
      detail: raw,
    });
    return;
  }

  if (isKey) return;

  // Leading-zero multi-digit integer (e.g. postal code 02138, file mode 0755)
  if (/^[-+]?0[0-9]+$/.test(raw)) {
    warnings.push({
      code: 'numeric-string',
      line: lineNo,
      col,
      detail: raw,
    });
    return;
  }

  // Unquoted decimal with trailing zero(s) like 1.10 or 3.20 that drops precision in JSON/YAML
  if (/^[-+]?[0-9]+\.[0-9]*0$/.test(raw)) {
    warnings.push({
      code: 'numeric-string',
      line: lineNo,
      col,
      detail: raw,
    });
  }
}

/**
 * Resolves a plain (unquoted) YAML 1.2 Core Schema scalar token.
 */
function resolvePlainScalar(
  raw: string,
  lineNo: number,
  col: number,
  warnings: YamlWarning[],
  isKey = false,
): YamlScalar {
  const trimmed = raw.trim();
  if (trimmed === '') return null;

  inspectPlainScalarWarnings(trimmed, lineNo, col, warnings, isKey);

  // If used as a mapping key, keep keys as strings
  if (isKey) return trimmed;

  // Null
  if (trimmed === 'null' || trimmed === 'Null' || trimmed === 'NULL' || trimmed === '~') {
    return null;
  }

  // Boolean (YAML 1.2 Core Schema)
  if (trimmed === 'true' || trimmed === 'True' || trimmed === 'TRUE') {
    return true;
  }
  if (trimmed === 'false' || trimmed === 'False' || trimmed === 'FALSE') {
    return false;
  }

  // Special floats
  const lower = trimmed.toLowerCase();
  if (lower === '.inf' || lower === '+.inf') return Infinity;
  if (lower === '-.inf') return -Infinity;
  if (lower === '.nan') return NaN;

  // Hex integer
  if (/^[-+]?0[xX][0-9a-fA-F]+$/.test(trimmed)) {
    const sign = trimmed.startsWith('-') ? -1 : 1;
    const hex = trimmed.replace(/^[-+]?0[xX]/, '');
    return sign * parseInt(hex, 16);
  }

  // Octal integer (YAML 1.2: 0o prefix)
  if (/^[-+]?0[oO][0-7]+$/.test(trimmed)) {
    const sign = trimmed.startsWith('-') ? -1 : 1;
    const oct = trimmed.replace(/^[-+]?0[oO]/, '');
    return sign * parseInt(oct, 8);
  }

  // Decimal integer
  if (/^[-+]?[0-9]+$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num)) return num;
  }

  // Floating-point / scientific notation
  if (/^[-+]?(?:[0-9]+\.[0-9]*|\.[0-9]+)(?:[eE][-+]?[0-9]+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num)) return num;
  }
  if (/^[-+]?[0-9]+[eE][-+]?[0-9]+$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num)) return num;
  }

  return trimmed;
}

/**
 * Unescapes a double-quoted YAML string starting at index 0 (which must be '"').
 * Returns the decoded string and the index immediately after the closing quote.
 */
function parseDoubleQuoted(
  input: string,
  lineNo: number,
  col: number,
): { value: string; endIndex: number } {
  let out = '';
  let i = 1;
  while (i < input.length) {
    const ch = input[i];
    if (ch === '"') {
      return { value: out, endIndex: i + 1 };
    }
    if (ch === '\\') {
      i++;
      if (i >= input.length) {
        throw new InternalParseError(
          'unterminated-quote',
          'Unterminated escape sequence in double-quoted string.',
          lineNo,
          col + i,
        );
      }
      const esc = input[i];
      switch (esc) {
        case '\\':
          out += '\\';
          break;
        case '"':
          out += '"';
          break;
        case '/':
          out += '/';
          break;
        case '0':
          out += '\0';
          break;
        case 'a':
          out += '\x07';
          break;
        case 'b':
          out += '\b';
          break;
        case 't':
        case '\t':
          out += '\t';
          break;
        case 'n':
          out += '\n';
          break;
        case 'v':
          out += '\v';
          break;
        case 'f':
          out += '\f';
          break;
        case 'r':
          out += '\r';
          break;
        case 'e':
          out += '\x1b';
          break;
        case ' ':
          out += ' ';
          break;
        case '\n':
          // Escaped newline swallows following leading whitespace on next line
          while (i + 1 < input.length && (input[i + 1] === ' ' || input[i + 1] === '\t')) {
            i++;
          }
          break;
        case 'x': {
          const hex = input.slice(i + 1, i + 3);
          if (!/^[0-9a-fA-F]{2}$/.test(hex)) {
            throw new InternalParseError(
              'invalid-escape',
              `Invalid \\x escape sequence: \\x${hex}`,
              lineNo,
              col + i,
            );
          }
          out += String.fromCharCode(parseInt(hex, 16));
          i += 2;
          break;
        }
        case 'u': {
          const hex = input.slice(i + 1, i + 5);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
            throw new InternalParseError(
              'invalid-escape',
              `Invalid \\u escape sequence: \\u${hex}`,
              lineNo,
              col + i,
            );
          }
          out += String.fromCharCode(parseInt(hex, 16));
          i += 4;
          break;
        }
        case 'U': {
          const hex = input.slice(i + 1, i + 9);
          if (!/^[0-9a-fA-F]{8}$/.test(hex)) {
            throw new InternalParseError(
              'invalid-escape',
              `Invalid \\U escape sequence: \\U${hex}`,
              lineNo,
              col + i,
            );
          }
          const cp = parseInt(hex, 16);
          if (cp > 0x10ffff) {
            throw new InternalParseError(
              'invalid-escape',
              `Unicode code point out of range: \\U${hex}`,
              lineNo,
              col + i,
            );
          }
          out += String.fromCodePoint(cp);
          i += 8;
          break;
        }
        default:
          throw new InternalParseError(
            'invalid-escape',
            `Unknown escape sequence: \\${esc}`,
            lineNo,
            col + i,
          );
      }
      i++;
      continue;
    }
    if (ch === '\n') {
      // Fold newlines inside double-quoted multiline strings
      let newlines = 0;
      while (i < input.length && (input[i] === '\n' || input[i] === ' ' || input[i] === '\t')) {
        if (input[i] === '\n') newlines++;
        i++;
      }
      out += newlines > 1 ? '\n'.repeat(newlines - 1) : ' ';
      continue;
    }
    out += ch;
    i++;
  }
  throw new InternalParseError(
    'unterminated-quote',
    'Unterminated double-quoted string.',
    lineNo,
    col,
  );
}

/**
 * Unescapes a single-quoted YAML string starting at index 0 (which must be '\'').
 */
function parseSingleQuoted(
  input: string,
  lineNo: number,
  col: number,
): { value: string; endIndex: number } {
  let out = '';
  let i = 1;
  while (i < input.length) {
    const ch = input[i];
    if (ch === "'") {
      if (input[i + 1] === "'") {
        out += "'";
        i += 2;
        continue;
      }
      return { value: out, endIndex: i + 1 };
    }
    if (ch === '\n') {
      let newlines = 0;
      while (i < input.length && (input[i] === '\n' || input[i] === ' ' || input[i] === '\t')) {
        if (input[i] === '\n') newlines++;
        i++;
      }
      out += newlines > 1 ? '\n'.repeat(newlines - 1) : ' ';
      continue;
    }
    out += ch;
    i++;
  }
  throw new InternalParseError(
    'unterminated-quote',
    'Unterminated single-quoted string.',
    lineNo,
    col,
  );
}

/**
 * Splits a mapping line into { key, rest, keyCol } if it represents a YAML mapping entry.
 * Returns null if the line is not a mapping entry.
 */
function splitMappingLine(
  trimmed: string,
  baseCol: number,
  lineNo: number,
): { key: string; rest: string; wasQuoted: boolean } | null {
  if (!trimmed || trimmed.startsWith('#')) return null;
  if (trimmed.startsWith('- ') || trimmed === '-') return null;

  // Quoted key
  if (trimmed[0] === '"') {
    const parsed = parseDoubleQuoted(trimmed, lineNo, baseCol);
    const after = trimmed.slice(parsed.endIndex);
    const match = /^\s*:(?:\s+(.*)|$)/.exec(after);
    if (!match) return null;
    return { key: parsed.value, rest: (match[1] ?? '').trimEnd(), wasQuoted: true };
  }
  if (trimmed[0] === "'") {
    const parsed = parseSingleQuoted(trimmed, lineNo, baseCol);
    const after = trimmed.slice(parsed.endIndex);
    const match = /^\s*:(?:\s+(.*)|$)/.exec(after);
    if (!match) return null;
    return { key: parsed.value, rest: (match[1] ?? '').trimEnd(), wasQuoted: true };
  }

  // Flow keys/values starting with '[' or '{' are not plain block mappings
  if (trimmed[0] === '[' || trimmed[0] === '{') return null;
  // Alias/anchor on standalone line without mapping separator
  // Plain key: look for ':' followed by whitespace or end-of-line outside quotes
  let inSingle = false;
  let inDouble = false;
  let bracketDepth = 0;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (inSingle) {
      if (ch === "'") {
        if (trimmed[i + 1] === "'") i++;
        else inSingle = false;
      }
      continue;
    }
    if (inDouble) {
      if (ch === '\\') i++;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
    } else if (ch === '"') {
      inDouble = true;
    } else if (ch === '[' || ch === '{') {
      bracketDepth++;
    } else if (ch === ']' || ch === '}') {
      bracketDepth = Math.max(0, bracketDepth - 1);
    } else if (ch === '#' && i > 0 && (trimmed[i - 1] === ' ' || trimmed[i - 1] === '\t')) {
      return null;
    } else if (ch === ':' && bracketDepth === 0) {
      const next = trimmed[i + 1];
      if (next === undefined || next === ' ' || next === '\t') {
        const keyPart = trimmed.slice(0, i).trim();
        if (keyPart.length === 0) return null;
        // Ensure anchor/alias at start isn't misinterpreted unless it's a key
        if (keyPart.startsWith('&') || keyPart.startsWith('*')) return null;
        const rest = trimmed.slice(i + 1).trim();
        return { key: keyPart, rest, wasQuoted: false };
      }
    }
  }
  return null;
}

/**
 * Extracts an optional leading YAML anchor (&name) from a value string.
 */
function extractAnchor(
  text: string,
  lineNo: number,
  col: number,
): { anchor: string | null; rest: string } {
  if (!text.startsWith('&')) {
    return { anchor: null, rest: text };
  }
  const match = /^&([^\s,[\]{}]+)(?:\s+(.*)|$)/.exec(text);
  if (!match) {
    throw new InternalParseError('invalid-anchor', 'Invalid YAML anchor syntax.', lineNo, col);
  }
  return { anchor: match[1], rest: (match[2] ?? '').trim() };
}

class FlowParser {
  private readonly src: string;
  private pos = 0;
  private readonly baseLine: number;
  private readonly baseCol: number;
  private readonly anchors: AnchorStore;
  private readonly warnings: YamlWarning[];
  private readonly aliasState: { expansions: number };

  constructor(
    src: string,
    baseLine: number,
    baseCol: number,
    anchors: AnchorStore,
    warnings: YamlWarning[],
    aliasState: { expansions: number },
  ) {
    this.src = src;
    this.baseLine = baseLine;
    this.baseCol = baseCol;
    this.anchors = anchors;
    this.warnings = warnings;
    this.aliasState = aliasState;
  }

  private location(): { line: number; col: number } {
    let line = this.baseLine;
    let lastNl = -1;
    for (let i = 0; i < this.pos; i++) {
      if (this.src[i] === '\n') {
        line++;
        lastNl = i;
      }
    }
    const col = lastNl === -1 ? this.baseCol + this.pos : this.pos - lastNl;
    return { line, col };
  }

  private skipWsAndComments(): void {
    while (this.pos < this.src.length) {
      const ch = this.src[this.pos];
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
        this.pos++;
      } else if (ch === '#') {
        while (this.pos < this.src.length && this.src[this.pos] !== '\n') {
          this.pos++;
        }
      } else {
        break;
      }
    }
  }

  parseRoot(): YamlValue {
    this.skipWsAndComments();
    const value = this.parseValue(0);
    this.skipWsAndComments();
    if (this.pos < this.src.length) {
      const loc = this.location();
      throw new InternalParseError(
        'syntax',
        `Unexpected trailing token '${this.src[this.pos]}' after flow collection.`,
        loc.line,
        loc.col,
      );
    }
    return value;
  }

  private parseValue(depth: number): YamlValue {
    if (depth > MAX_NESTING_DEPTH) {
      const loc = this.location();
      throw new InternalParseError(
        'max-depth',
        `Maximum nesting depth (${MAX_NESTING_DEPTH}) exceeded.`,
        loc.line,
        loc.col,
      );
    }
    this.skipWsAndComments();
    const ch = this.src[this.pos];
    if (ch === undefined) return null;

    if (ch === '&') {
      const loc = this.location();
      const m = /^&([^\s,[\]{}]+)/.exec(this.src.slice(this.pos));
      if (!m) {
        throw new InternalParseError('invalid-anchor', 'Invalid anchor name.', loc.line, loc.col);
      }
      const name = m[1];
      this.pos += m[0].length;
      this.skipWsAndComments();
      const val = this.parseValue(depth);
      this.anchors.set(name, val);
      return val;
    }

    if (ch === '*') {
      const loc = this.location();
      const m = /^\*([^\s,[\]{}]+)/.exec(this.src.slice(this.pos));
      if (!m) {
        throw new InternalParseError('unknown-alias', 'Invalid alias syntax.', loc.line, loc.col);
      }
      const name = m[1];
      this.pos += m[0].length;
      if (!this.anchors.has(name)) {
        throw new InternalParseError('unknown-alias', `Unknown alias '*${name}'.`, loc.line, loc.col);
      }
      return deepCloneValue(this.anchors.get(name)!, this.aliasState, loc.line, loc.col);
    }

    if (ch === '[') return this.parseArray(depth + 1);
    if (ch === '{') return this.parseObject(depth + 1);
    if (ch === '"') {
      const loc = this.location();
      const parsed = parseDoubleQuoted(this.src.slice(this.pos), loc.line, loc.col);
      this.pos += parsed.endIndex;
      return parsed.value;
    }
    if (ch === "'") {
      const loc = this.location();
      const parsed = parseSingleQuoted(this.src.slice(this.pos), loc.line, loc.col);
      this.pos += parsed.endIndex;
      return parsed.value;
    }

    return this.parsePlain(false);
  }

  private parseArray(depth: number): YamlValue[] {
    const startLoc = this.location();
    this.pos++; // skip '['
    const arr: YamlValue[] = [];
    this.skipWsAndComments();

    while (this.pos < this.src.length) {
      if (this.src[this.pos] === ']') {
        this.pos++;
        return arr;
      }
      const item = this.parseValue(depth);
      arr.push(item);
      this.skipWsAndComments();
      const next = this.src[this.pos];
      if (next === ',') {
        this.pos++;
        this.skipWsAndComments();
        if (this.src[this.pos] === ']') {
          this.pos++;
          return arr;
        }
      } else if (next === ']') {
        this.pos++;
        return arr;
      } else {
        const loc = this.location();
        throw new InternalParseError(
          'unterminated-flow',
          "Expected ',' or ']' in flow array.",
          loc.line,
          loc.col,
        );
      }
    }

    throw new InternalParseError(
      'unterminated-flow',
      "Unterminated flow array: missing closing ']'.",
      startLoc.line,
      startLoc.col,
    );
  }

  private parseObject(depth: number): YamlObject {
    const startLoc = this.location();
    this.pos++; // skip '{'
    const obj: YamlObject = {};
    const seenKeys = new Set<string>();
    this.skipWsAndComments();

    while (this.pos < this.src.length) {
      if (this.src[this.pos] === '}') {
        this.pos++;
        return obj;
      }

      const keyLoc = this.location();
      let key: string;
      const ch = this.src[this.pos];
      if (ch === '"') {
        const parsed = parseDoubleQuoted(this.src.slice(this.pos), keyLoc.line, keyLoc.col);
        key = parsed.value;
        this.pos += parsed.endIndex;
      } else if (ch === "'") {
        const parsed = parseSingleQuoted(this.src.slice(this.pos), keyLoc.line, keyLoc.col);
        key = parsed.value;
        this.pos += parsed.endIndex;
      } else {
        key = String(this.parsePlain(true) ?? '');
      }

      this.skipWsAndComments();
      if (this.src[this.pos] !== ':') {
        const loc = this.location();
        throw new InternalParseError(
          'syntax',
          `Expected ':' after key '${key}' in flow object.`,
          loc.line,
          loc.col,
        );
      }
      this.pos++; // skip ':'
      this.skipWsAndComments();

      let val: YamlValue;
      if (this.src[this.pos] === ',' || this.src[this.pos] === '}') {
        val = null;
      } else {
        val = this.parseValue(depth);
      }

      if (key === '<<') {
        applyMerge(obj, val, keyLoc.line, keyLoc.col);
      } else {
        if (seenKeys.has(key)) {
          this.warnings.push({
            code: 'duplicate-key',
            line: keyLoc.line,
            col: keyLoc.col,
            detail: key,
          });
        }
        seenKeys.add(key);
        obj[key] = val;
      }

      this.skipWsAndComments();
      const next = this.src[this.pos];
      if (next === ',') {
        this.pos++;
        this.skipWsAndComments();
        if (this.src[this.pos] === '}') {
          this.pos++;
          return obj;
        }
      } else if (next === '}') {
        this.pos++;
        return obj;
      } else {
        const loc = this.location();
        throw new InternalParseError(
          'unterminated-flow',
          "Expected ',' or '}' in flow object.",
          loc.line,
          loc.col,
        );
      }
    }

    throw new InternalParseError(
      'unterminated-flow',
      "Unterminated flow object: missing closing '}'.",
      startLoc.line,
      startLoc.col,
    );
  }

  private parsePlain(isKey: boolean): YamlScalar {
    const loc = this.location();
    const start = this.pos;
    while (this.pos < this.src.length) {
      const ch = this.src[this.pos];
      if (ch === ',' || ch === ']' || ch === '}' || ch === '\n') break;
      if (isKey && ch === ':') break;
      if (!isKey && ch === ':' && (this.src[this.pos + 1] === ' ' || this.src[this.pos + 1] === '\t' || this.src[this.pos + 1] === ',' || this.src[this.pos + 1] === '}')) {
        break;
      }
      if (ch === '#' && this.pos > start && (this.src[this.pos - 1] === ' ' || this.src[this.pos - 1] === '\t')) {
        break;
      }
      this.pos++;
    }
    const raw = this.src.slice(start, this.pos).trim();
    if (isKey && raw.length === 0) {
      throw new InternalParseError('syntax', 'Empty key in flow object.', loc.line, loc.col);
    }
    return resolvePlainScalar(raw, loc.line, loc.col, this.warnings, isKey);
  }
}

function applyMerge(target: YamlObject, source: YamlValue, lineNo: number, col: number): void {
  const candidates: YamlObject[] = [];
  if (isPlainObject(source)) {
    candidates.push(source);
  } else if (Array.isArray(source)) {
    for (const item of source) {
      if (!isPlainObject(item)) {
        throw new InternalParseError(
          'syntax',
          'Merge key sequence items must be mappings.',
          lineNo,
          col,
        );
      }
      candidates.push(item);
    }
  } else {
    throw new InternalParseError(
      'syntax',
      'Merge key value must be a mapping or sequence of mappings.',
      lineNo,
      col,
    );
  }
  // YAML merge spec: earlier entries in sequence take priority over later entries,
  // and explicit keys in target always take priority over merged keys.
  for (const cand of candidates) {
    for (const k of Object.keys(cand)) {
      if (!Object.prototype.hasOwnProperty.call(target, k)) {
        target[k] = cand[k];
      }
    }
  }
}

/**
 * Checks whether a flow collection starting with '[' or '{' is balanced on a single string.
 */
function hasBalancedFlow(text: string): boolean {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inSingle) {
      if (ch === "'") {
        if (text[i + 1] === "'") i++;
        else inSingle = false;
      }
      continue;
    }
    if (inDouble) {
      if (ch === '\\') i++;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '#' && (i === 0 || text[i - 1] === ' ' || text[i - 1] === '\t')) break;
    else if (ch === '[' || ch === '{') depth++;
    else if (ch === ']' || ch === '}') {
      depth--;
      if (depth === 0) return true;
    }
  }
  return false;
}

class BlockParser {
  private readonly lines: LineEntry[];
  private idx = 0;
  private readonly anchors: AnchorStore = new Map();
  private readonly warnings: YamlWarning[];
  private readonly aliasState = { expansions: 0 };

  constructor(lines: LineEntry[], warnings: YamlWarning[]) {
    this.lines = lines;
    this.warnings = warnings;
  }

  private skipIgnorable(): void {
    while (this.idx < this.lines.length && isBlankOrComment(this.lines[this.idx].text)) {
      this.idx++;
    }
  }

  parseDocument(): YamlValue {
    this.skipIgnorable();
    if (this.idx >= this.lines.length) return null;
    const result = this.parseNode(this.lines[this.idx].indent, 0);
    this.skipIgnorable();
    if (this.idx < this.lines.length) {
      const line = this.lines[this.idx];
      throw new InternalParseError(
        'unexpected-indent',
        `Unexpected indentation or content at line ${line.lineNo}.`,
        line.lineNo,
        line.indent + 1,
      );
    }
    return result;
  }

  private parseNode(minIndent: number, depth: number): YamlValue {
    if (depth > MAX_NESTING_DEPTH) {
      const cur = this.lines[this.idx] ?? this.lines[this.lines.length - 1];
      throw new InternalParseError(
        'max-depth',
        `Maximum nesting depth (${MAX_NESTING_DEPTH}) exceeded.`,
        cur?.lineNo ?? 1,
        1,
      );
    }

    this.skipIgnorable();
    if (this.idx >= this.lines.length) return null;

    const line = this.lines[this.idx];
    if (line.indent < minIndent) return null;

    const stripped = stripInlineComment(line.text.trimStart()).value;
    const col = line.indent + 1;

    // Sequence entry?
    if (stripped === '-' || stripped.startsWith('- ')) {
      return this.parseSequence(line.indent, depth);
    }

    // Standalone anchor on its own line (e.g., `&defaults\n  a: 1`)
    if (/^&([^\s,[\]{}]+)$/.test(stripped)) {
      const name = stripped.slice(1);
      this.idx++;
      this.skipIgnorable();
      if (this.idx >= this.lines.length || this.lines[this.idx].indent < line.indent) {
        this.anchors.set(name, null);
        return null;
      }
      const val = this.parseNode(this.lines[this.idx].indent, depth);
      this.anchors.set(name, val);
      return val;
    }

    // Mapping entry?
    if (splitMappingLine(stripped, col, line.lineNo) !== null) {
      return this.parseMapping(line.indent, depth);
    }

    // Scalar, flow collection, block scalar, or alias
    return this.parseSingleValueLine(stripped, line.indent, line.lineNo, col, depth);
  }

  private parseMapping(mapIndent: number, depth: number): YamlObject {
    const obj: YamlObject = {};
    const seenKeys = new Set<string>();
    const pendingMerges: Array<{ val: YamlValue; lineNo: number; col: number }> = [];

    while (true) {
      this.skipIgnorable();
      if (this.idx >= this.lines.length) break;
      const line = this.lines[this.idx];
      if (line.indent < mapIndent) break;
      if (line.indent > mapIndent) {
        throw new InternalParseError(
          'unexpected-indent',
          `Unexpected indentation (expected ${mapIndent} spaces, got ${line.indent}).`,
          line.lineNo,
          line.indent + 1,
        );
      }

      const trimmed = line.text.trimStart();
      const col = line.indent + 1;
      const mapping = splitMappingLine(trimmed, col, line.lineNo);
      if (mapping === null) {
        if (trimmed === '-' || trimmed.startsWith('- ')) break;
        throw new InternalParseError(
          'syntax',
          `Expected a mapping entry ('key: value') at line ${line.lineNo}.`,
          line.lineNo,
          col,
        );
      }

      if (!mapping.wasQuoted) {
        inspectPlainScalarWarnings(mapping.key, line.lineNo, col, this.warnings, true);
      }

      this.idx++;
      const val = this.parseMappingValue(mapping.rest, mapIndent, line.lineNo, col + mapping.key.length + 1, depth + 1);

      if (mapping.key === '<<' && !mapping.wasQuoted) {
        pendingMerges.push({ val, lineNo: line.lineNo, col });
      } else {
        if (seenKeys.has(mapping.key)) {
          this.warnings.push({
            code: 'duplicate-key',
            line: line.lineNo,
            col,
            detail: mapping.key,
          });
        }
        seenKeys.add(mapping.key);
        obj[mapping.key] = val;
      }
    }

    // Apply merges after explicit keys so explicit keys always win
    for (const m of pendingMerges) {
      applyMerge(obj, m.val, m.lineNo, m.col);
    }

    return obj;
  }

  private parseMappingValue(
    rawRest: string,
    parentIndent: number,
    lineNo: number,
    col: number,
    depth: number,
  ): YamlValue {
    const restNoComment = stripInlineComment(rawRest).value.trim();

    if (restNoComment === '') {
      this.skipIgnorable();
      if (this.idx >= this.lines.length) return null;
      const next = this.lines[this.idx];
      const nextTrimmed = next.text.trimStart();
      // Support zero-indented sequences under a mapping key (common in Kubernetes/CI)
      if (next.indent === parentIndent && (nextTrimmed === '-' || nextTrimmed.startsWith('- '))) {
        return this.parseSequence(next.indent, depth);
      }
      if (next.indent <= parentIndent) return null;
      return this.parseNode(next.indent, depth);
    }

    // Check leading anchor
    const { anchor, rest } = extractAnchor(restNoComment, lineNo, col);
    let value: YamlValue;
    if (anchor !== null && rest === '') {
      this.skipIgnorable();
      if (this.idx >= this.lines.length || this.lines[this.idx].indent <= parentIndent) {
        value = null;
      } else {
        value = this.parseNode(this.lines[this.idx].indent, depth);
      }
      this.anchors.set(anchor, value);
      return value;
    }

    value = this.parseSingleValueLine(rest, parentIndent, lineNo, col, depth);
    if (anchor !== null) {
      this.anchors.set(anchor, value);
    }
    return value;
  }

  private parseSequence(seqIndent: number, depth: number): YamlValue[] {
    const arr: YamlValue[] = [];

    while (true) {
      this.skipIgnorable();
      if (this.idx >= this.lines.length) break;
      const line = this.lines[this.idx];
      if (line.indent < seqIndent) break;
      if (line.indent > seqIndent) {
        throw new InternalParseError(
          'unexpected-indent',
          `Unexpected indentation in sequence (expected ${seqIndent} spaces, got ${line.indent}).`,
          line.lineNo,
          line.indent + 1,
        );
      }

      const trimmed = line.text.trimStart();
      if (!(trimmed === '-' || trimmed.startsWith('- '))) break;

      const afterDashRaw = trimmed === '-' ? '' : trimmed.slice(2);
      const afterDashSpaces = leadingSpaces(afterDashRaw);
      const itemIndent = seqIndent + 2 + afterDashSpaces;
      const afterDash = afterDashRaw.trimStart();
      const itemCol = seqIndent + 3 + afterDashSpaces;

      this.idx++;

      const afterNoComment = stripInlineComment(afterDash).value.trim();

      if (afterNoComment === '') {
        this.skipIgnorable();
        if (this.idx >= this.lines.length || this.lines[this.idx].indent <= seqIndent) {
          arr.push(null);
        } else {
          arr.push(this.parseNode(this.lines[this.idx].indent, depth + 1));
        }
        continue;
      }

      // Check anchor before sequence item value
      const { anchor, rest } = extractAnchor(afterNoComment, line.lineNo, itemCol);
      if (anchor !== null && rest === '') {
        this.skipIgnorable();
        const nested =
          this.idx >= this.lines.length || this.lines[this.idx].indent <= seqIndent
            ? null
            : this.parseNode(this.lines[this.idx].indent, depth + 1);
        this.anchors.set(anchor, nested);
        arr.push(nested);
        continue;
      }

      // Nested compact sequence: `- - item`
      if (rest === '-' || rest.startsWith('- ')) {
        // Push a synthetic line for the inner sequence item
        const synthLine: LineEntry = {
          raw: line.raw,
          text: ' '.repeat(itemIndent) + rest,
          indent: itemIndent,
          lineNo: line.lineNo,
          hadTabIndent: false,
        };
        this.lines.splice(this.idx, 0, synthLine);
        const val = this.parseSequence(itemIndent, depth + 1);
        if (anchor !== null) this.anchors.set(anchor, val);
        arr.push(val);
        continue;
      }

      // Compact mapping inside sequence: `- name: api`
      const inlineMap = splitMappingLine(rest, itemCol, line.lineNo);
      if (inlineMap !== null) {
        const obj: YamlObject = {};
        const seenKeys = new Set<string>();
        const pendingMerges: Array<{ val: YamlValue; lineNo: number; col: number }> = [];

        if (!inlineMap.wasQuoted) {
          inspectPlainScalarWarnings(inlineMap.key, line.lineNo, itemCol, this.warnings, true);
        }

        const firstVal = this.parseMappingValue(
          inlineMap.rest,
          itemIndent,
          line.lineNo,
          itemCol + inlineMap.key.length + 1,
          depth + 1,
        );
        if (inlineMap.key === '<<' && !inlineMap.wasQuoted) {
          pendingMerges.push({ val: firstVal, lineNo: line.lineNo, col: itemCol });
        } else {
          seenKeys.add(inlineMap.key);
          obj[inlineMap.key] = firstVal;
        }

        // Read subsequent keys at itemIndent
        while (true) {
          this.skipIgnorable();
          if (this.idx >= this.lines.length) break;
          const next = this.lines[this.idx];
          if (next.indent < itemIndent) break;
          if (next.indent > itemIndent) {
            throw new InternalParseError(
              'unexpected-indent',
              `Unexpected indentation inside sequence mapping (expected ${itemIndent}, got ${next.indent}).`,
              next.lineNo,
              next.indent + 1,
            );
          }
          const nextTrimmed = next.text.trimStart();
          const nextCol = next.indent + 1;
          const nextMap = splitMappingLine(nextTrimmed, nextCol, next.lineNo);
          if (nextMap === null) break;

          if (!nextMap.wasQuoted) {
            inspectPlainScalarWarnings(nextMap.key, next.lineNo, nextCol, this.warnings, true);
          }

          this.idx++;
          const nextVal = this.parseMappingValue(
            nextMap.rest,
            itemIndent,
            next.lineNo,
            nextCol + nextMap.key.length + 1,
            depth + 1,
          );
          if (nextMap.key === '<<' && !nextMap.wasQuoted) {
            pendingMerges.push({ val: nextVal, lineNo: next.lineNo, col: nextCol });
          } else {
            if (seenKeys.has(nextMap.key)) {
              this.warnings.push({
                code: 'duplicate-key',
                line: next.lineNo,
                col: nextCol,
                detail: nextMap.key,
              });
            }
            seenKeys.add(nextMap.key);
            obj[nextMap.key] = nextVal;
          }
        }

        for (const m of pendingMerges) {
          applyMerge(obj, m.val, m.lineNo, m.col);
        }

        if (anchor !== null) this.anchors.set(anchor, obj);
        arr.push(obj);
        continue;
      }

      const val = this.parseSingleValueLine(rest, seqIndent, line.lineNo, itemCol, depth + 1);
      if (anchor !== null) this.anchors.set(anchor, val);
      arr.push(val);
    }

    return arr;
  }

  private parseSingleValueLine(
    text: string,
    parentIndent: number,
    lineNo: number,
    col: number,
    depth: number,
  ): YamlValue {
    // Check block scalar header: |, |-, |+, >, >-, >+ with optional indent indicator
    const blockMatch = /^([|>])([+-]?)([1-9]?)(?:\s+#.*)?$/.exec(text);
    if (blockMatch) {
      const style = blockMatch[1] as '|' | '>';
      const chomp = (blockMatch[2] || '') as '' | '-' | '+';
      const explicitIndent = blockMatch[3] ? Number(blockMatch[3]) : null;
      return this.parseBlockScalar(style, chomp, parentIndent, explicitIndent);
    }

    // Alias reference
    if (text.startsWith('*')) {
      const aliasMatch = /^\*([^\s,[\]{}]+)$/.exec(text);
      if (!aliasMatch) {
        throw new InternalParseError('unknown-alias', 'Invalid alias syntax.', lineNo, col);
      }
      const name = aliasMatch[1];
      if (!this.anchors.has(name)) {
        throw new InternalParseError('unknown-alias', `Unknown alias '*${name}'.`, lineNo, col);
      }
      return deepCloneValue(this.anchors.get(name)!, this.aliasState, lineNo, col);
    }

    // Flow collection (single or multi-line)
    if (text.startsWith('[') || text.startsWith('{')) {
      let combined = text;
      while (!hasBalancedFlow(combined) && this.idx < this.lines.length) {
        combined += '\n' + this.lines[this.idx].text;
        this.idx++;
      }
      const flow = new FlowParser(
        combined,
        lineNo,
        col,
        this.anchors,
        this.warnings,
        this.aliasState,
      );
      return flow.parseRoot();
    }

    // Double-quoted scalar (single or multi-line)
    if (text.startsWith('"')) {
      let combined = text;
      let parsed: { value: string; endIndex: number } | null = null;
      while (parsed === null) {
        try {
          parsed = parseDoubleQuoted(combined, lineNo, col);
        } catch (err) {
          if (
            err instanceof InternalParseError &&
            err.code === 'unterminated-quote' &&
            this.idx < this.lines.length
          ) {
            combined += '\n' + this.lines[this.idx].text.trimStart();
            this.idx++;
          } else {
            throw err;
          }
        }
      }
      const after = stripInlineComment(combined.slice(parsed.endIndex)).value.trim();
      if (after.length > 0) {
        throw new InternalParseError(
          'syntax',
          `Unexpected characters after closing quote: '${after}'.`,
          lineNo,
          col + parsed.endIndex,
        );
      }
      return parsed.value;
    }

    // Single-quoted scalar (single or multi-line)
    if (text.startsWith("'")) {
      let combined = text;
      let parsed: { value: string; endIndex: number } | null = null;
      while (parsed === null) {
        try {
          parsed = parseSingleQuoted(combined, lineNo, col);
        } catch (err) {
          if (
            err instanceof InternalParseError &&
            err.code === 'unterminated-quote' &&
            this.idx < this.lines.length
          ) {
            combined += '\n' + this.lines[this.idx].text.trimStart();
            this.idx++;
          } else {
            throw err;
          }
        }
      }
      const after = stripInlineComment(combined.slice(parsed.endIndex)).value.trim();
      if (after.length > 0) {
        throw new InternalParseError(
          'syntax',
          `Unexpected characters after closing quote: '${after}'.`,
          lineNo,
          col + parsed.endIndex,
        );
      }
      return parsed.value;
    }

    // Handle multi-line continuation for plain scalar lines that are deeper indented
    let plain = text;
    void depth;
    while (this.idx < this.lines.length) {
      const next = this.lines[this.idx];
      const nextTrimmed = next.text.trim();
      if (nextTrimmed === '' || nextTrimmed.startsWith('#')) {
        // Peek ahead past blanks to see if continuation follows? Only if not mapping/seq
        break;
      }
      if (next.indent <= parentIndent) break;
      if (nextTrimmed === '-' || nextTrimmed.startsWith('- ')) break;
      if (splitMappingLine(nextTrimmed, next.indent + 1, next.lineNo) !== null) break;
      plain += ' ' + stripInlineComment(nextTrimmed).value;
      this.idx++;
    }

    return resolvePlainScalar(plain, lineNo, col, this.warnings, false);
  }

  private parseBlockScalar(
    style: '|' | '>',
    chomp: '' | '-' | '+',
    parentIndent: number,
    explicitIndent: number | null,
  ): string {
    const rawLines: string[] = [];
    let contentIndent: number | null =
      explicitIndent !== null ? parentIndent + explicitIndent : null;

    while (this.idx < this.lines.length) {
      const line = this.lines[this.idx];
      const isBlank = line.text.trim().length === 0;
      if (isBlank) {
        rawLines.push(line.text);
        this.idx++;
        continue;
      }
      const ind = line.indent;
      if (contentIndent === null) {
        if (ind <= parentIndent) break;
        contentIndent = ind;
      } else if (ind < contentIndent) {
        break;
      }
      rawLines.push(line.text);
      this.idx++;
    }

    if (rawLines.length === 0) return '';

    // Trim trailing empty lines while remembering how many for chomp='+'
    let trailingBlanks = 0;
    while (rawLines.length > 0 && rawLines[rawLines.length - 1].trim().length === 0) {
      rawLines.pop();
      trailingBlanks++;
    }

    if (rawLines.length === 0) {
      return chomp === '+' ? '\n'.repeat(trailingBlanks) : '';
    }

    const baseIndent = contentIndent ?? parentIndent + 2;
    const sliced = rawLines.map((l) => (l.length >= baseIndent ? l.slice(baseIndent) : ''));

    let body: string;
    if (style === '|') {
      body = sliced.join('\n');
    } else {
      // Folded style '>'
      const parts: string[] = [];
      for (let i = 0; i < sliced.length; i++) {
        const cur = sliced[i];
        const prev = i > 0 ? sliced[i - 1] : null;
        if (i === 0) {
          parts.push(cur);
        } else if (cur === '') {
          parts.push('\n');
        } else if (prev === '') {
          parts.push(cur);
        } else if (cur.startsWith(' ') || (prev !== null && prev.startsWith(' '))) {
          parts.push('\n' + cur);
        } else {
          parts.push(' ' + cur);
        }
      }
      body = parts.join('');
    }

    if (chomp === '-') {
      return body;
    }
    if (chomp === '+') {
      return body + '\n' + '\n'.repeat(trailingBlanks);
    }
    return body + '\n';
  }
}

/**
 * Splits a normalized YAML stream into document line groups on top-level `---` / `...`.
 */
function splitDocuments(lines: LineEntry[]): LineEntry[][] {
  const docs: LineEntry[][] = [];
  let current: LineEntry[] = [];
  let sawMarker = false;
  let blockIndent: number | null = null;

  const pushCurrent = (force: boolean) => {
    const hasContent = current.some(
      (l) => !isBlankOrComment(l.text) && !isDirectiveLine(l.text.trimStart()),
    );
    if (hasContent || force) {
      docs.push(current);
    }
    current = [];
  };

  for (const entry of lines) {
    const trimmed = entry.text.trim();

    if (blockIndent !== null) {
      if (trimmed.length === 0 || entry.indent > blockIndent) {
        current.push(entry);
        continue;
      }
      blockIndent = null;
    }

    if (entry.indent === 0 && isDocStartLine(entry.text)) {
      if (current.length > 0 && current.some((l) => !isBlankOrComment(l.text) && !isDirectiveLine(l.text.trimStart()))) {
        pushCurrent(false);
      } else {
        current = [];
      }
      sawMarker = true;
      // Inline content after `---` on the same line (e.g. `--- scalar`)
      const inline = entry.text.slice(3).trim();
      if (inline && !inline.startsWith('#')) {
        current.push({
          raw: inline,
          text: inline,
          indent: 0,
          lineNo: entry.lineNo,
          hadTabIndent: false,
        });
      }
      continue;
    }

    if (entry.indent === 0 && isDocEndLine(entry.text)) {
      pushCurrent(false);
      sawMarker = false;
      continue;
    }

    if (entry.indent === 0 && !sawMarker && isDirectiveLine(entry.text)) {
      continue;
    }

    current.push(entry);

    const stripped = stripInlineComment(entry.text).value.trimEnd();
    if (/(?:^|[\s:])[|>][+-]?[1-9]?$/.test(stripped)) {
      blockIndent = entry.indent;
    }
  }

  pushCurrent(false);
  return docs;
}

export function parseYaml(input: string): ParseResult {
  if (utf8ByteLength(input) > MAX_INPUT_BYTES) {
    return {
      ok: false,
      error: {
        code: 'limit',
        message: 'Input exceeds the 2 MB size limit.',
        line: 1,
        col: 1,
        snippet: '',
      },
      warnings: [],
    };
  }

  const normalized = input.replace(/\r\n?/g, '\n');
  const rawLines = normalized.split('\n');
  const warnings: YamlWarning[] = [];
  let commentCount = 0;
  let inBlockIndent: number | null = null;

  const entries: LineEntry[] = rawLines.map((raw, idx) => {
    const expanded = expandLeadingTabs(raw);
    const indent = leadingSpaces(expanded.text);
    const trimmed = expanded.text.trim();
    const lineNo = idx + 1;

    if (inBlockIndent !== null) {
      if (trimmed.length === 0 || indent > inBlockIndent) {
        return { raw, text: expanded.text, indent, lineNo, hadTabIndent: false };
      }
      inBlockIndent = null;
    }

    if (expanded.hadTab && trimmed.length > 0 && !trimmed.startsWith('#')) {
      warnings.push({
        code: 'tab-indent',
        line: lineNo,
        col: expanded.firstTabCol,
        detail: '\\t',
      });
    }

    if (trimmed.startsWith('#')) {
      commentCount++;
    } else if (findInlineCommentIndex(raw) !== -1) {
      commentCount++;
    }

    const stripped = stripInlineComment(expanded.text).value.trimEnd();
    if (/(?:^|[\s:])[|>][+-]?[1-9]?$/.test(stripped)) {
      inBlockIndent = indent;
    }

    return {
      raw,
      text: expanded.text,
      indent,
      lineNo,
      hadTabIndent: expanded.hadTab,
    };
  });

  // Handle completely empty or comment-only input
  if (entries.every((l) => isBlankOrComment(l.text) || isDirectiveLine(l.text.trimStart()) || isDocStartLine(l.text) || isDocEndLine(l.text))) {
    return {
      ok: true,
      value: null,
      documents: [],
      isMultiDoc: false,
      warnings,
      commentCount,
    };
  }

  try {
    const docGroups = splitDocuments(entries);
    const documents: YamlValue[] = [];
    for (const group of docGroups) {
      const parser = new BlockParser(group, warnings);
      documents.push(parser.parseDocument());
    }

    if (documents.length === 0) {
      return {
        ok: true,
        value: null,
        documents: [],
        isMultiDoc: false,
        warnings,
        commentCount,
      };
    }

    const isMultiDoc = documents.length > 1;
    if (isMultiDoc) {
      warnings.push({
        code: 'multi-doc',
        line: 1,
        col: 1,
        detail: String(documents.length),
      });
    }

    return {
      ok: true,
      value: isMultiDoc ? documents : documents[0],
      documents,
      isMultiDoc,
      warnings,
      commentCount,
    };
  } catch (err) {
    if (err instanceof InternalParseError) {
      return {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
          line: err.line,
          col: err.col,
          snippet: makeSnippet(rawLines, err.line),
        },
        warnings,
      };
    }
    return {
      ok: false,
      error: {
        code: 'syntax',
        message: err instanceof Error ? err.message : 'Syntax error.',
        line: 1,
        col: 1,
        snippet: makeSnippet(rawLines, 1),
      },
      warnings,
    };
  }
}

/**
 * Recursively sorts object keys alphabetically (A→Z).
 */
export function sortObjectKeys(value: YamlValue): YamlValue {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(sortObjectKeys);
  const sorted: YamlObject = {};
  const keys = Object.keys(value).sort((a, b) => a.localeCompare(b));
  for (const key of keys) {
    sorted[key] = sortObjectKeys(value[key]);
  }
  return sorted;
}

function getIndentUnit(indent: IndentOption): string {
  if (indent === 'tab') return '\t';
  return ' '.repeat(indent);
}

function needsQuotes(str: string): boolean {
  if (str.length === 0) return true;
  if (str.trim() !== str) return true;
  if (RESERVED_PLAIN_WORDS.has(str.toLowerCase())) return true;
  if (str === '---' || str === '...') return true;
  if (/^[-?:,[\]{}#&*!|>'"%@`]/.test(str)) return true;
  if (/:\s/.test(str) || str.endsWith(':')) return true;
  if (/\s#/.test(str)) return true;
  if (/[\n\r\t\0\x07\x08\x0b\x0c\x1b]/.test(str)) return true;
  // Looks like a number (decimal, hex, octal, float, scientific)
  if (/^[-+]?(?:0[xX][0-9a-fA-F]+|0[oO][0-7]+|[0-9]+(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?|\.[0-9]+(?:[eE][-+]?[0-9]+)?)$/.test(str)) {
    return true;
  }
  return false;
}

function escapeDoubleQuoted(str: string): string {
  let out = '"';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    switch (ch) {
      case '\\':
        out += '\\\\';
        break;
      case '"':
        out += '\\"';
        break;
      case '\n':
        out += '\\n';
        break;
      case '\r':
        out += '\\r';
        break;
      case '\t':
        out += '\\t';
        break;
      case '\0':
        out += '\\0';
        break;
      case '\b':
        out += '\\b';
        break;
      case '\f':
        out += '\\f';
        break;
      default: {
        const code = str.charCodeAt(i);
        if (code < 0x20) {
          out += '\\x' + code.toString(16).padStart(2, '0');
        } else {
          out += ch;
        }
      }
    }
  }
  return out + '"';
}

function escapeSingleQuoted(str: string): string {
  return "'" + str.replace(/'/g, "''") + "'";
}

function formatKey(key: string, quoteStyle: QuoteStyle): string {
  if (quoteStyle === 'always-double') return escapeDoubleQuoted(key);
  if (quoteStyle === 'always-single') return escapeSingleQuoted(key);
  if (needsQuotes(key)) {
    return /[\n\r\t\0]/.test(key) ? escapeDoubleQuoted(key) : escapeSingleQuoted(key);
  }
  return key;
}

function isSimplePrimitive(value: YamlValue): value is YamlScalar {
  if (value === null || typeof value === 'boolean' || typeof value === 'number') return true;
  if (typeof value === 'string' && !value.includes('\n')) return true;
  return false;
}

function formatScalarYaml(value: YamlScalar, quoteStyle: QuoteStyle): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return '.nan';
    if (value === Infinity) return '.inf';
    if (value === -Infinity) return '-.inf';
    return String(value);
  }
  if (quoteStyle === 'always-double') return escapeDoubleQuoted(value);
  if (quoteStyle === 'always-single') {
    return value.includes('\n') ? escapeDoubleQuoted(value) : escapeSingleQuoted(value);
  }
  return needsQuotes(value) ? escapeDoubleQuoted(value) : value;
}

function serializeYamlNode(
  value: YamlValue,
  depth: number,
  unit: string,
  quoteStyle: QuoteStyle,
  flowThreshold: number,
): string {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'string' && value.includes('\n') && quoteStyle === 'auto') {
      const chomp = value.endsWith('\n') ? '|' : '|-';
      const content = value.endsWith('\n') ? value.slice(0, -1) : value;
      const pad = unit.repeat(depth + 1);
      const indented = content
        .split('\n')
        .map((line) => (line.length === 0 ? '' : pad + line))
        .join('\n');
      return `${chomp}\n${indented}`;
    }
    return formatScalarYaml(value, quoteStyle);
  }

  const pad = unit.repeat(depth);

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    if (
      flowThreshold > 0 &&
      value.length <= flowThreshold &&
      value.every((item) => isSimplePrimitive(item))
    ) {
      const items = value.map((item) => formatScalarYaml(item as YamlScalar, quoteStyle));
      const inline = `[${items.join(', ')}]`;
      if (inline.length <= 80) return inline;
    }
    return value
      .map((item) => {
        if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
          const keys = Object.keys(item);
          if (keys.length === 0) return `${pad}- {}`;
          const inner = serializeYamlNode(item, depth + 1, unit, quoteStyle, flowThreshold);
          const innerTrimmed = inner.slice(unit.repeat(depth + 1).length);
          // Align first line right after `- `
          const lines = innerTrimmed.split('\n');
          return `${pad}- ${lines.join('\n')}`;
        }
        if (Array.isArray(item) && item.length > 0 && !(flowThreshold > 0 && item.length <= flowThreshold && item.every(isSimplePrimitive))) {
          const inner = serializeYamlNode(item, depth + 1, unit, quoteStyle, flowThreshold);
          return `${pad}-\n${inner}`;
        }
        const rendered = serializeYamlNode(item, depth + 1, unit, quoteStyle, flowThreshold);
        return `${pad}- ${rendered}`;
      })
      .join('\n');
  }

  const keys = Object.keys(value);
  if (keys.length === 0) return '{}';

  return keys
    .map((key) => {
      const child = value[key];
      const k = formatKey(key, quoteStyle);
      if (child === null || typeof child !== 'object') {
        if (typeof child === 'string' && child.includes('\n') && quoteStyle === 'auto') {
          const block = serializeYamlNode(child, depth, unit, quoteStyle, flowThreshold);
          return `${pad}${k}: ${block}`;
        }
        return `${pad}${k}: ${formatScalarYaml(child, quoteStyle)}`;
      }
      if (Array.isArray(child)) {
        if (child.length === 0) return `${pad}${k}: []`;
        if (
          flowThreshold > 0 &&
          child.length <= flowThreshold &&
          child.every((item) => isSimplePrimitive(item))
        ) {
          const items = child.map((item) => formatScalarYaml(item as YamlScalar, quoteStyle));
          const inline = `[${items.join(', ')}]`;
          if (inline.length <= 80) return `${pad}${k}: ${inline}`;
        }
        const rendered = serializeYamlNode(child, depth + 1, unit, quoteStyle, flowThreshold);
        return `${pad}${k}:\n${rendered}`;
      }
      const childKeys = Object.keys(child);
      if (childKeys.length === 0) return `${pad}${k}: {}`;
      const rendered = serializeYamlNode(child, depth + 1, unit, quoteStyle, flowThreshold);
      return `${pad}${k}:\n${rendered}`;
    })
    .join('\n');
}

export function stringifyYaml(value: YamlValue, options: SerializeYamlOptions = {}): string {
  const indent = options.indent ?? 2;
  const quoteStyle = options.quoteStyle ?? 'auto';
  const flowThreshold = options.flowThreshold ?? 0;
  const sortKeys = options.sortKeys ?? false;
  const docStartMarker = options.docStartMarker ?? false;
  const unit = getIndentUnit(indent);

  if (options.isMultiDoc && Array.isArray(value)) {
    return value
      .map((doc) => {
        const prepared = sortKeys ? sortObjectKeys(doc) : doc;
        return `---\n${serializeYamlNode(prepared, 0, unit, quoteStyle, flowThreshold)}`;
      })
      .join('\n');
  }

  const prepared = sortKeys ? sortObjectKeys(value) : value;
  const body = serializeYamlNode(prepared, 0, unit, quoteStyle, flowThreshold);
  return docStartMarker ? `---\n${body}` : body;
}

export function stringifyJson(value: YamlValue, options: SerializeJsonOptions = {}): string {
  const prepared = options.sortKeys ? sortObjectKeys(value) : value;
  const replacer = (_key: string, v: unknown): unknown => {
    if (typeof v === 'number' && !Number.isFinite(v)) {
      return String(v);
    }
    return v;
  };
  if (options.minify) {
    return JSON.stringify(prepared, replacer);
  }
  const space = options.indent === 'tab' ? '\t' : (options.indent ?? 2);
  return JSON.stringify(prepared, replacer, space);
}

function positionToLineCol(input: string, pos: number): { line: number; col: number } {
  const clamped = Math.max(0, Math.min(pos, input.length));
  let line = 1;
  let col = 1;
  for (let i = 0; i < clamped; i++) {
    if (input[i] === '\n') {
      line++;
      col = 1;
    } else {
      col++;
    }
  }
  return { line, col };
}

function findJsonDuplicateKeys(input: string, warnings: YamlWarning[]): void {
  let i = 0;
  const stack: Array<Set<string>> = [];
  const expectKey: boolean[] = [];

  const skipWs = () => {
    while (i < input.length && /\s/.test(input[i])) i++;
  };

  while (i < input.length) {
    skipWs();
    const ch = input[i];
    if (ch === '{') {
      stack.push(new Set());
      expectKey.push(true);
      i++;
    } else if (ch === '}') {
      stack.pop();
      expectKey.pop();
      i++;
    } else if (ch === '[') {
      expectKey.push(false);
      i++;
    } else if (ch === ']') {
      expectKey.pop();
      i++;
    } else if (ch === ',' && stack.length > 0 && expectKey[expectKey.length - 1] === false) {
      i++;
    } else if (ch === '"') {
      const start = i;
      i++;
      while (i < input.length) {
        if (input[i] === '\\') {
          i += 2;
        } else if (input[i] === '"') {
          i++;
          break;
        } else {
          i++;
        }
      }
      const rawStr = input.slice(start, i);
      const saved = i;
      skipWs();
      if (input[i] === ':' && stack.length > 0 && expectKey[expectKey.length - 1] === true) {
        try {
          const key = JSON.parse(rawStr) as string;
          const top = stack[stack.length - 1];
          if (top.has(key)) {
            const loc = positionToLineCol(input, start);
            warnings.push({
              code: 'duplicate-key',
              line: loc.line,
              col: loc.col,
              detail: key,
            });
          } else {
            top.add(key);
          }
        } catch {
          // ignore malformed strings; JSON.parse will report syntax error
        }
        i++;
      } else {
        i = saved;
      }
    } else {
      i++;
    }
  }
}

export function parseJson(input: string): ParseResult {
  if (utf8ByteLength(input) > MAX_INPUT_BYTES) {
    return {
      ok: false,
      error: {
        code: 'limit',
        message: 'Input exceeds the 2 MB size limit.',
        line: 1,
        col: 1,
        snippet: '',
      },
      warnings: [],
    };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return {
      ok: true,
      value: null,
      documents: [],
      isMultiDoc: false,
      warnings: [],
      commentCount: 0,
    };
  }

  const warnings: YamlWarning[] = [];
  const rawLines = input.replace(/\r\n?/g, '\n').split('\n');

  try {
    const parsed = JSON.parse(input) as YamlValue;
    findJsonDuplicateKeys(input, warnings);
    return {
      ok: true,
      value: parsed,
      documents: [parsed],
      isMultiDoc: false,
      warnings,
      commentCount: 0,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON syntax.';
    let line = 1;
    let col = 1;

    const lineColMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(msg);
    const posMatch = /position\s+(\d+)/i.exec(msg);
    if (lineColMatch) {
      line = Number(lineColMatch[1]);
      col = Number(lineColMatch[2]);
    } else if (posMatch) {
      const loc = positionToLineCol(input, Number(posMatch[1]));
      line = loc.line;
      col = loc.col;
    }

    return {
      ok: false,
      error: {
        code: 'invalid-json',
        message: msg,
        line,
        col,
        snippet: makeSnippet(rawLines, line),
      },
      warnings,
    };
  }
}

export function analyzeStructure(
  value: YamlValue,
  inputText: string,
  outputText: string,
): StructureStats {
  const typeCounts: TypeCounts = {
    string: 0,
    number: 0,
    boolean: 0,
    null: 0,
    array: 0,
    object: 0,
  };
  let keys = 0;
  let arrayItems = 0;
  let maxDepth = 0;
  let totalNodes = 0;

  function walk(node: YamlValue, depth: number): void {
    totalNodes++;
    if (node === null) {
      typeCounts.null++;
      return;
    }
    if (typeof node === 'string') {
      typeCounts.string++;
      return;
    }
    if (typeof node === 'number') {
      typeCounts.number++;
      return;
    }
    if (typeof node === 'boolean') {
      typeCounts.boolean++;
      return;
    }
    if (Array.isArray(node)) {
      typeCounts.array++;
      if (depth + 1 > maxDepth) maxDepth = depth + 1;
      arrayItems += node.length;
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    typeCounts.object++;
    if (depth + 1 > maxDepth) maxDepth = depth + 1;
    const objKeys = Object.keys(node);
    keys += objKeys.length;
    for (const k of objKeys) {
      walk(node[k], depth + 1);
    }
  }

  if (inputText.trim().length > 0) {
    walk(value, 0);
  }

  const inputBytes = utf8ByteLength(inputText);
  const outputBytes = utf8ByteLength(outputText);
  const byteDelta = outputBytes - inputBytes;
  const byteDeltaRatio = inputBytes > 0 ? byteDelta / inputBytes : 0;

  return {
    keys,
    maxDepth,
    arrayItems,
    totalNodes,
    typeCounts,
    inputBytes,
    outputBytes,
    byteDelta,
    byteDeltaRatio,
  };
}

export function convert(input: string, options: ConvertOptions): ConvertResult {
  if (!input.trim()) {
    return {
      ok: true,
      output: '',
      parsed: null,
      isMultiDoc: false,
      documentCount: 0,
      warnings: [],
      commentCount: 0,
      stats: analyzeStructure(null, input, ''),
    };
  }

  if (options.direction === 'yaml-to-json') {
    const source = options.stripComments ? stripYamlComments(input) : input;
    const parsed = parseYaml(source);
    if (!parsed.ok) {
      return parsed;
    }
    const output = stringifyJson(parsed.value, {
      indent: options.indent,
      minify: options.minifyJson,
      sortKeys: options.sortKeys,
    });
    return {
      ok: true,
      output,
      parsed: parsed.value,
      isMultiDoc: parsed.isMultiDoc,
      documentCount: parsed.documents.length,
      warnings: parsed.warnings,
      commentCount: parsed.commentCount,
      stats: analyzeStructure(parsed.value, input, output),
    };
  }

  const parsed = parseJson(input);
  if (!parsed.ok) {
    return parsed;
  }
  const output = stringifyYaml(parsed.value, {
    indent: options.indent,
    quoteStyle: options.quoteStyle,
    flowThreshold: options.flowThreshold,
    sortKeys: options.sortKeys,
    docStartMarker: options.docStartMarker,
  });
  return {
    ok: true,
    output,
    parsed: parsed.value,
    isMultiDoc: false,
    documentCount: 1,
    warnings: parsed.warnings,
    commentCount: 0,
    stats: analyzeStructure(parsed.value, input, output),
  };
}

export const PRESET_YAML: Record<PresetId, string> = {
  k8s: `# Kubernetes Deployment manifest
apiVersion: apps/v1
kind: Deployment
metadata:
  name: runlumi-web
  namespace: production
  labels: {app: runlumi-web, tier: frontend}
spec:
  replicas: 3
  selector:
    matchLabels:
      app: runlumi-web
  template:
    metadata:
      labels:
        app: runlumi-web
    spec:
      containers:
        - name: web
          image: ghcr.io/runlumi/web:1.10.2
          ports:
            - containerPort: 8080
              protocol: TCP
          args: ["--host", "0.0.0.0", "--port", "8080"]
          env:
            - name: NODE_ENV
              value: production
            - name: LOG_LEVEL
              value: info
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
            limits:
              cpu: 500m
              memory: 512Mi
          readinessProbe:
            httpGet:
              path: /healthz
              port: 8080
            initialDelaySeconds: 5
            periodSeconds: 10
`,
  gha: `# GitHub Actions CI Workflow
name: CI Pipeline
on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

permissions:
  contents: read

jobs:
  test:
    name: Build & Test
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        node-version: ["20", "22", "24"]
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: \${{ matrix.node-version }}
          cache: npm
      - name: Install dependencies
        run: npm ci
      - name: Run checks
        run: |
          npm run typecheck
          npm test
        env:
          CI: true
          TELEMETRY_DISABLED: "1"
`,
  docker: `# Docker Compose stack with YAML anchors & merge keys
x-common-env: &common-env
  TZ: Asia/Ho_Chi_Minh
  LOG_FORMAT: json
  RETRY_LIMIT: 3

services:
  api:
    image: node:24-alpine
    restart: unless-stopped
    ports: ["3000:3000"]
    environment:
      <<: *common-env
      DATABASE_URL: postgres://app:secret@db:5432/runlumi
      PORT: 3000
    command: |-
      sh -c "node migrate.js && node server.js"
    depends_on:
      - db
      - redis
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/health"]
      interval: 15s
      timeout: 3s
      retries: 3

  db:
    image: postgres:16-alpine
    environment:
      <<: *common-env
      POSTGRES_DB: runlumi
      POSTGRES_USER: app
      POSTGRES_PASSWORD: secret
    volumes:
      - pgdata:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    command: ["redis-server", "--appendonly", "yes"]

volumes:
  pgdata: null
`,
  openapi: `# Service configuration & OpenAPI excerpt
openapi: 3.1.0
info:
  title: RunLumi Public API
  version: 2.4.0
  summary: Privacy-first browser utility metadata
  description: >
    Read-only endpoint returning localized tool catalogs,
    category definitions, and build checksums.
  contact:
    name: Platform Team
    email: ops@runlumi.app
servers:
  - url: https://runlumi.app/api/v2
    description: Production edge
  - url: http://localhost:4321/api/v2
    description: Local dev server
paths:
  /tools:
    get:
      operationId: listTools
      deprecated: false
      tags: [catalog, i18n]
      parameters:
        - name: locale
          in: query
          required: true
          schema: {type: string, default: en}
        - name: limit
          in: query
          required: false
          schema: {type: integer, minimum: 1, maximum: 100}
      responses:
        "200":
          description: Localized tool entries returned
          cacheControl: max-age=300
`,
};
