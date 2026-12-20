export const MAX_JSON_INPUT_LENGTH = 250_000;
export const MAX_NESTING_DEPTH = 256;

export type IndentMode = '2' | '4' | 'tab' | 'minify';

export type PresetId = 'api-response' | 'config-comments' | 'geojson';

export type JsonValueType = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';

export type JsonErrorHintCode =
  | 'empty'
  | 'too-large'
  | 'max-depth'
  | 'trailing-comma'
  | 'single-quotes'
  | 'comment'
  | 'unquoted-key'
  | 'unclosed-string'
  | 'unclosed-brace'
  | 'unclosed-bracket'
  | 'unexpected-comma'
  | 'missing-comma'
  | 'missing-colon'
  | 'invalid-escape'
  | 'invalid-number'
  | 'unexpected-token';

export type JsonErrorInfo = {
  hintCode: JsonErrorHintCode;
  line: number;
  column: number;
  offset: number;
  codeLine: string;
  pointerLine: string;
  snippet: string;
  detail: string;
};

export type AutoFixResult = {
  text: string;
  removedComments: number;
  removedTrailingCommas: number;
  changed: boolean;
};

export type JsonStats = {
  rawBytes: number;
  outputBytes: number;
  formattedBytes: number;
  minifiedBytes: number;
  maxDepth: number;
  totalKeys: number;
  objects: number;
  arrays: number;
  primitives: number;
  strings: number;
  numbers: number;
  booleans: number;
  nulls: number;
};

export type JsonTreeNode = {
  id: string;
  path: string;
  key: string | number | null;
  type: JsonValueType;
  value?: string | number | boolean | null;
  childCount?: number;
  depth: number;
  children?: JsonTreeNode[];
};

export type FilteredTreeResult = {
  node: JsonTreeNode | null;
  matchCount: number;
  directMatches: Set<string>;
  expandedAncestors: Set<string>;
};

export type JsonPathMatch = {
  path: string;
  value: unknown;
};

export type JsonPathResult =
  | {
      ok: true;
      matches: JsonPathMatch[];
      count: number;
    }
  | {
      ok: false;
      errorCode: 'empty-path' | 'invalid-path';
      detail: string;
    };

export type JsonProcessOptions = {
  indent: IndentMode;
  sortKeys: boolean;
  autoFix: boolean;
};

export type JsonProcessResult =
  | {
      ok: true;
      value: unknown;
      formatted: string;
      minified: string;
      tree: JsonTreeNode;
      stats: JsonStats;
      autoFix: AutoFixResult;
    }
  | {
      ok: false;
      error: JsonErrorInfo;
      autoFix: AutoFixResult;
    };

export const DEFAULT_OPTIONS: JsonProcessOptions = {
  indent: '2',
  sortKeys: false,
  autoFix: false,
};

export const JSON_PRESETS: Record<PresetId, { json: string; defaultAutoFix: boolean; samplePath: string }> = {
  'api-response': {
    defaultAutoFix: false,
    samplePath: '$.data.users[*].email',
    json: JSON.stringify(
      {
        status: 'ok',
        requestId: 'req_01J8K9M2',
        meta: {
          page: 1,
          perPage: 2,
          total: 42,
          docs: 'https://api.example.com/docs/v2',
        },
        data: {
          users: [
            {
              id: 101,
              name: 'Minh Nguyen',
              email: 'minh@example.com',
              active: true,
              roles: ['admin', 'editor'],
              lastLogin: null,
            },
            {
              id: 102,
              name: 'Claire Dubois',
              email: 'claire@example.com',
              active: false,
              roles: ['viewer'],
              lastLogin: '2026-11-18T09:30:00Z',
            },
          ],
        },
      },
      null,
      2,
    ),
  },
  'config-comments': {
    defaultAutoFix: true,
    samplePath: '$.endpoints.proxy',
    json: `{
  // Application runtime configuration
  "appName": "lumi-worker",
  "version": "2.4.1",
  /* Notice: URLs with // or /* inside strings remain untouched */
  "endpoints": {
    "primary": "https://api.example.com/v2",
    "proxy": "https://edge.example.com/a/*b*/c",
  },
  "features": {
    "retryLimit": 3,
    "strictMode": true,
    "allowedOrigins": [
      "https://app.example.com",
      "https://admin.example.com",
    ],
  },
}`,
  },
  geojson: {
    defaultAutoFix: false,
    samplePath: '$.features[*].properties.city',
    json: JSON.stringify(
      {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {
              city: 'Ho Chi Minh City',
              country: 'VN',
              timezone: 'Asia/Ho_Chi_Minh',
            },
            geometry: {
              type: 'Point',
              coordinates: [106.6297, 10.8231],
            },
          },
          {
            type: 'Feature',
            properties: {
              city: 'Tokyo',
              country: 'JP',
              timezone: 'Asia/Tokyo',
            },
            geometry: {
              type: 'Point',
              coordinates: [139.6917, 35.6895],
            },
          },
        ],
      },
      null,
      2,
    ),
  },
};

export function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

export function locateOffset(
  text: string,
  rawOffset: number,
): {
  line: number;
  column: number;
  offset: number;
  codeLine: string;
  pointerLine: string;
  snippet: string;
} {
  const offset = Math.max(0, Math.min(rawOffset, text.length));
  let line = 1;
  let lineStart = 0;

  for (let i = 0; i < offset; i++) {
    const ch = text.charCodeAt(i);
    if (ch === 10) {
      line += 1;
      lineStart = i + 1;
    } else if (ch === 13) {
      if (i + 1 < offset && text.charCodeAt(i + 1) === 10) {
        i += 1;
      }
      line += 1;
      lineStart = i + 1;
    }
  }

  let lineEnd = text.length;
  for (let i = lineStart; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    if (ch === 10 || ch === 13) {
      lineEnd = i;
      break;
    }
  }

  const column = offset - lineStart + 1;
  const fullLine = text.slice(lineStart, lineEnd);
  const MAX_WINDOW = 90;
  let codeLine = fullLine;
  let pointerPos = column - 1;

  if (fullLine.length > MAX_WINDOW) {
    const half = 40;
    const start = Math.max(0, pointerPos - half);
    const end = Math.min(fullLine.length, start + MAX_WINDOW);
    const prefix = start > 0 ? '...' : '';
    const suffix = end < fullLine.length ? '...' : '';
    codeLine = prefix + fullLine.slice(start, end) + suffix;
    pointerPos = prefix.length + (pointerPos - start);
  }

  const pointerLine = ' '.repeat(Math.max(0, pointerPos)) + '^';
  const linePrefix = `${line} | `;
  const gutterPad = ' '.repeat(linePrefix.length);
  const snippet = `${linePrefix}${codeLine}\n${gutterPad}${pointerLine}`;

  return {
    line,
    column,
    offset,
    codeLine,
    pointerLine,
    snippet,
  };
}

function makeError(
  source: string,
  offset: number,
  hintCode: JsonErrorHintCode,
  detail: string,
): JsonErrorInfo {
  const loc = locateOffset(source, offset);
  return {
    hintCode,
    line: loc.line,
    column: loc.column,
    offset: loc.offset,
    codeLine: loc.codeLine,
    pointerLine: loc.pointerLine,
    snippet: loc.snippet,
    detail,
  };
}

function isWhitespace(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 13;
}

function isDigit(code: number): boolean {
  return code >= 48 && code <= 57;
}

function isIdentStart(code: number): boolean {
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 95 ||
    code === 36
  );
}

/**
 * Safely strips // and /* ... *\/ comments and trailing commas outside JSON strings.
 * Preserves string contents verbatim (including URLs like https://... or /* inside quotes).
 */
export function autoFixJson(source: string): AutoFixResult {
  // Pass 1: strip line & block comments outside double-quoted strings
  let withoutComments = '';
  let removedComments = 0;
  let inString = false;

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    const next = i + 1 < source.length ? source[i + 1] : '';

    if (inString) {
      withoutComments += ch;
      if (ch === '\\' && i + 1 < source.length) {
        withoutComments += source[i + 1];
        i += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      withoutComments += ch;
      continue;
    }

    if (ch === '/' && next === '/') {
      removedComments += 1;
      i += 2;
      while (i < source.length && source[i] !== '\n' && source[i] !== '\r') {
        i += 1;
      }
      if (i < source.length) {
        withoutComments += source[i];
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      removedComments += 1;
      i += 2;
      while (i < source.length) {
        if (source[i] === '*' && source[i + 1] === '/') {
          i += 1;
          break;
        }
        if (source[i] === '\n' || source[i] === '\r') {
          withoutComments += source[i];
        }
        i += 1;
      }
      continue;
    }

    withoutComments += ch;
  }

  // Pass 2: strip trailing commas before } or ] outside double-quoted strings
  let fixed = '';
  let removedTrailingCommas = 0;
  inString = false;

  for (let i = 0; i < withoutComments.length; i++) {
    const ch = withoutComments[i];

    if (inString) {
      fixed += ch;
      if (ch === '\\' && i + 1 < withoutComments.length) {
        fixed += withoutComments[i + 1];
        i += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      fixed += ch;
      continue;
    }

    if (ch === ',') {
      let j = i + 1;
      while (j < withoutComments.length && isWhitespace(withoutComments.charCodeAt(j))) {
        j += 1;
      }
      const lookahead = withoutComments[j];
      if (lookahead === '}' || lookahead === ']') {
        removedTrailingCommas += 1;
        continue;
      }
    }

    fixed += ch;
  }

  return {
    text: fixed,
    removedComments,
    removedTrailingCommas,
    changed: removedComments > 0 || removedTrailingCommas > 0,
  };
}

/**
 * Deterministic recursive-descent JSON syntax checker that pinpoints exact
 * offset/line/column and classifies common developer mistakes.
 */
export function diagnoseJsonError(source: string): JsonErrorInfo {
  const len = source.length;
  let pos = 0;

  const skipWs = (): void => {
    while (pos < len && isWhitespace(source.charCodeAt(pos))) {
      pos += 1;
    }
  };

  const peek = (): string => (pos < len ? source[pos] : '');

  const checkComment = (): JsonErrorInfo | null => {
    if (source[pos] === '/' && (source[pos + 1] === '/' || source[pos + 1] === '*')) {
      return makeError(source, pos, 'comment', 'Comments are not allowed in strict JSON');
    }
    return null;
  };

  const parseString = (): JsonErrorInfo | null => {
    const start = pos;
    pos += 1; // skip opening "
    while (pos < len) {
      const code = source.charCodeAt(pos);
      if (code === 34) {
        pos += 1;
        return null;
      }
      if (code === 92) {
        pos += 1;
        if (pos >= len) {
          return makeError(source, start, 'unclosed-string', 'Unterminated string escape');
        }
        const esc = source[pos];
        if (
          esc === '"' ||
          esc === '\\' ||
          esc === '/' ||
          esc === 'b' ||
          esc === 'f' ||
          esc === 'n' ||
          esc === 'r' ||
          esc === 't'
        ) {
          pos += 1;
        } else if (esc === 'u') {
          pos += 1;
          for (let k = 0; k < 4; k++) {
            const hex = pos < len ? source[pos] : '';
            if (!/^[0-9a-fA-F]$/.test(hex)) {
              return makeError(source, pos - k - 1, 'invalid-escape', 'Invalid Unicode escape sequence');
            }
            pos += 1;
          }
        } else {
          return makeError(source, pos - 1, 'invalid-escape', `Invalid escape sequence \\${esc}`);
        }
        continue;
      }
      if (code < 0x20) {
        if (code === 10 || code === 13) {
          return makeError(source, start, 'unclosed-string', 'Unterminated string literal before newline');
        }
        return makeError(source, pos, 'unexpected-token', 'Unescaped control character in string');
      }
      pos += 1;
    }
    return makeError(source, start, 'unclosed-string', 'Unterminated string literal');
  };

  const parseNumber = (): JsonErrorInfo | null => {
    const start = pos;
    if (source[pos] === '-') {
      pos += 1;
      if (pos >= len || !isDigit(source.charCodeAt(pos))) {
        return makeError(source, start, 'invalid-number', 'Expected digit after minus sign');
      }
    }

    if (source[pos] === '0') {
      pos += 1;
      if (pos < len && isDigit(source.charCodeAt(pos))) {
        return makeError(source, start, 'invalid-number', 'Leading zeros are not allowed in JSON numbers');
      }
    } else if (pos < len && isDigit(source.charCodeAt(pos))) {
      while (pos < len && isDigit(source.charCodeAt(pos))) pos += 1;
    } else {
      return makeError(source, start, 'invalid-number', 'Invalid number');
    }

    if (source[pos] === '.') {
      pos += 1;
      if (pos >= len || !isDigit(source.charCodeAt(pos))) {
        return makeError(source, pos, 'invalid-number', 'Expected digit after decimal point');
      }
      while (pos < len && isDigit(source.charCodeAt(pos))) pos += 1;
    }

    if (source[pos] === 'e' || source[pos] === 'E') {
      pos += 1;
      if (source[pos] === '+' || source[pos] === '-') pos += 1;
      if (pos >= len || !isDigit(source.charCodeAt(pos))) {
        return makeError(source, pos, 'invalid-number', 'Expected digit in exponent');
      }
      while (pos < len && isDigit(source.charCodeAt(pos))) pos += 1;
    }

    return null;
  };

  const parseLiteral = (literal: string): JsonErrorInfo | null => {
    const start = pos;
    for (let i = 0; i < literal.length; i++) {
      if (source[pos + i] !== literal[i]) {
        return makeError(source, start, 'unexpected-token', `Invalid literal near "${source.slice(start, start + 8)}"`);
      }
    }
    pos += literal.length;
    return null;
  };

  const parseObject = (depth: number): JsonErrorInfo | null => {
    if (depth > MAX_NESTING_DEPTH) {
      return makeError(source, pos, 'max-depth', `Nesting exceeds maximum depth of ${MAX_NESTING_DEPTH}`);
    }
    const openPos = pos;
    pos += 1; // skip {
    skipWs();

    const commentErr = checkComment();
    if (commentErr) return commentErr;

    if (peek() === '}') {
      pos += 1;
      return null;
    }

    if (peek() === ',') {
      return makeError(source, pos, 'unexpected-comma', 'Unexpected comma at start of object');
    }

    while (pos < len) {
      skipWs();
      const cErr = checkComment();
      if (cErr) return cErr;

      const ch = peek();
      if (ch === '') {
        return makeError(source, openPos, 'unclosed-brace', 'Unclosed object brace "{"');
      }
      if (ch === "'") {
        return makeError(source, pos, 'single-quotes', 'Single quotes are not valid; use double quotes');
      }
      if (ch === ',') {
        return makeError(source, pos, 'unexpected-comma', 'Unexpected comma in object');
      }
      if (ch !== '"') {
        if (isIdentStart(source.charCodeAt(pos))) {
          return makeError(source, pos, 'unquoted-key', 'Object keys must be wrapped in double quotes');
        }
        return makeError(source, pos, 'unexpected-token', `Expected object key string, found "${ch}"`);
      }

      const keyErr = parseString();
      if (keyErr) return keyErr;

      skipWs();
      const colonComment = checkComment();
      if (colonComment) return colonComment;

      if (peek() !== ':') {
        return makeError(source, pos, 'missing-colon', 'Expected ":" after object key');
      }
      pos += 1;

      const valErr = parseValue(depth + 1);
      if (valErr) return valErr;

      skipWs();
      const afterComment = checkComment();
      if (afterComment) return afterComment;

      const sep = peek();
      if (sep === '}') {
        pos += 1;
        return null;
      }
      if (sep === ',') {
        const commaPos = pos;
        pos += 1;
        skipWs();
        const afterCommaComment = checkComment();
        if (afterCommaComment) return afterCommaComment;
        if (peek() === '}') {
          return makeError(source, commaPos, 'trailing-comma', 'Trailing comma before "}"');
        }
        if (peek() === ',') {
          return makeError(source, pos, 'unexpected-comma', 'Duplicate comma in object');
        }
        continue;
      }
      if (sep === '') {
        return makeError(source, openPos, 'unclosed-brace', 'Unclosed object brace "{"');
      }
      return makeError(source, pos, 'missing-comma', `Expected "," or "}" before "${sep}"`);
    }

    return makeError(source, openPos, 'unclosed-brace', 'Unclosed object brace "{"');
  };

  const parseArray = (depth: number): JsonErrorInfo | null => {
    if (depth > MAX_NESTING_DEPTH) {
      return makeError(source, pos, 'max-depth', `Nesting exceeds maximum depth of ${MAX_NESTING_DEPTH}`);
    }
    const openPos = pos;
    pos += 1; // skip [
    skipWs();

    const commentErr = checkComment();
    if (commentErr) return commentErr;

    if (peek() === ']') {
      pos += 1;
      return null;
    }

    if (peek() === ',') {
      return makeError(source, pos, 'unexpected-comma', 'Unexpected comma at start of array');
    }

    while (pos < len) {
      const valErr = parseValue(depth + 1);
      if (valErr) return valErr;

      skipWs();
      const afterComment = checkComment();
      if (afterComment) return afterComment;

      const sep = peek();
      if (sep === ']') {
        pos += 1;
        return null;
      }
      if (sep === ',') {
        const commaPos = pos;
        pos += 1;
        skipWs();
        const afterCommaComment = checkComment();
        if (afterCommaComment) return afterCommaComment;
        if (peek() === ']') {
          return makeError(source, commaPos, 'trailing-comma', 'Trailing comma before "]"');
        }
        if (peek() === ',') {
          return makeError(source, pos, 'unexpected-comma', 'Duplicate comma in array');
        }
        continue;
      }
      if (sep === '') {
        return makeError(source, openPos, 'unclosed-bracket', 'Unclosed array bracket "["');
      }
      return makeError(source, pos, 'missing-comma', `Expected "," or "]" before "${sep}"`);
    }

    return makeError(source, openPos, 'unclosed-bracket', 'Unclosed array bracket "["');
  };

  const parseValue = (depth: number): JsonErrorInfo | null => {
    skipWs();
    if (pos >= len) {
      return makeError(source, pos, 'unexpected-token', 'Unexpected end of JSON input');
    }
    const cErr = checkComment();
    if (cErr) return cErr;

    const ch = source[pos];
    if (ch === '{') return parseObject(depth);
    if (ch === '[') return parseArray(depth);
    if (ch === '"') return parseString();
    if (ch === "'") {
      return makeError(source, pos, 'single-quotes', 'Single quotes are not valid; use double quotes');
    }
    if (ch === '-' || isDigit(source.charCodeAt(pos))) return parseNumber();
    if (ch === 't') return parseLiteral('true');
    if (ch === 'f') return parseLiteral('false');
    if (ch === 'n') return parseLiteral('null');
    if (ch === 'N' && source.slice(pos, pos + 3) === 'NaN') {
      return makeError(source, pos, 'invalid-number', 'NaN is not valid JSON');
    }
    if (ch === 'I' && source.slice(pos, pos + 8) === 'Infinity') {
      return makeError(source, pos, 'invalid-number', 'Infinity is not valid JSON');
    }
    if (ch === ',') {
      return makeError(source, pos, 'unexpected-comma', 'Unexpected comma');
    }
    return makeError(source, pos, 'unexpected-token', `Unexpected token "${ch}"`);
  };

  skipWs();
  if (pos >= len) {
    return makeError(source, 0, 'empty', 'Input is empty');
  }

  const rootErr = parseValue(0);
  if (rootErr) return rootErr;

  skipWs();
  if (pos < len) {
    const cErr = checkComment();
    if (cErr) return cErr;
    return makeError(source, pos, 'unexpected-token', `Unexpected trailing character "${source[pos]}"`);
  }

  return makeError(source, 0, 'unexpected-token', 'Invalid JSON');
}

export function sortJsonKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sortJsonKeys(item));
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    const keys = Object.keys(record).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    for (const key of keys) {
      sorted[key] = sortJsonKeys(record[key]);
    }
    return sorted;
  }
  return value;
}

export function getJsonValueType(value: unknown): JsonValueType {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  const t = typeof value;
  if (t === 'object') return 'object';
  if (t === 'string') return 'string';
  if (t === 'number') return 'number';
  return 'boolean';
}

const SIMPLE_KEY_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export function formatJsonPathSegment(parentPath: string, key: string | number): string {
  if (typeof key === 'number') {
    return `${parentPath}[${key}]`;
  }
  if (SIMPLE_KEY_PATTERN.test(key)) {
    return `${parentPath}.${key}`;
  }
  const escaped = key.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return `${parentPath}['${escaped}']`;
}

export function buildJsonTree(value: unknown): JsonTreeNode {
  const build = (
    val: unknown,
    path: string,
    key: string | number | null,
    depth: number,
  ): JsonTreeNode => {
    const type = getJsonValueType(val);
    if (type === 'array') {
      const arr = val as unknown[];
      const children = arr.map((item, idx) =>
        build(item, formatJsonPathSegment(path, idx), idx, depth + 1),
      );
      return {
        id: path,
        path,
        key,
        type,
        childCount: arr.length,
        depth,
        children,
      };
    }
    if (type === 'object') {
      const obj = val as Record<string, unknown>;
      const entries = Object.entries(obj);
      const children = entries.map(([k, v]) =>
        build(v, formatJsonPathSegment(path, k), k, depth + 1),
      );
      return {
        id: path,
        path,
        key,
        type,
        childCount: entries.length,
        depth,
        children,
      };
    }
    return {
      id: path,
      path,
      key,
      type,
      value: val as string | number | boolean | null,
      depth,
    };
  };

  return build(value, '$', null, 0);
}

export function collectExpandablePaths(root: JsonTreeNode, maxDepth = Infinity): Set<string> {
  const paths = new Set<string>();
  const walk = (node: JsonTreeNode): void => {
    if (node.children && node.children.length > 0 && node.depth <= maxDepth) {
      paths.add(node.id);
      for (const child of node.children) {
        walk(child);
      }
    }
  };
  walk(root);
  return paths;
}

export function filterJsonTree(root: JsonTreeNode, rawQuery: string): FilteredTreeResult {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return {
      node: root,
      matchCount: 0,
      directMatches: new Set<string>(),
      expandedAncestors: new Set<string>(),
    };
  }

  const directMatches = new Set<string>();
  const expandedAncestors = new Set<string>();

  const matchesSelf = (node: JsonTreeNode): boolean => {
    if (node.key !== null && String(node.key).toLowerCase().includes(query)) {
      return true;
    }
    if (node.type !== 'object' && node.type !== 'array') {
      if (String(node.value).toLowerCase().includes(query)) {
        return true;
      }
    }
    return false;
  };

  const visit = (node: JsonTreeNode): JsonTreeNode | null => {
    const selfHit = matchesSelf(node);
    if (selfHit) {
      directMatches.add(node.id);
    }

    if (!node.children) {
      return selfHit ? node : null;
    }

    const filteredChildren: JsonTreeNode[] = [];
    for (const child of node.children) {
      const result = visit(child);
      if (result) {
        filteredChildren.push(result);
      }
    }

    if (filteredChildren.length > 0) {
      expandedAncestors.add(node.id);
      return {
        ...node,
        children: selfHit ? node.children : filteredChildren,
      };
    }

    if (selfHit) {
      return node;
    }

    return null;
  };

  const filtered = visit(root);
  return {
    node: filtered,
    matchCount: directMatches.size,
    directMatches,
    expandedAncestors,
  };
}

export function computeJsonStats(
  rawText: string,
  value: unknown,
  formattedText: string,
  minifiedText: string,
): JsonStats {
  let maxDepth = 0;
  let totalKeys = 0;
  let objects = 0;
  let arrays = 0;
  let strings = 0;
  let numbers = 0;
  let booleans = 0;
  let nulls = 0;

  const walk = (val: unknown, depth: number): void => {
    const type = getJsonValueType(val);
    if (type === 'array') {
      arrays += 1;
      const arr = val as unknown[];
      const nextDepth = depth + 1;
      if (nextDepth > maxDepth) maxDepth = nextDepth;
      for (const item of arr) {
        walk(item, nextDepth);
      }
      return;
    }
    if (type === 'object') {
      objects += 1;
      const obj = val as Record<string, unknown>;
      const keys = Object.keys(obj);
      totalKeys += keys.length;
      const nextDepth = depth + 1;
      if (nextDepth > maxDepth) maxDepth = nextDepth;
      for (const key of keys) {
        walk(obj[key], nextDepth);
      }
      return;
    }
    if (type === 'string') strings += 1;
    else if (type === 'number') numbers += 1;
    else if (type === 'boolean') booleans += 1;
    else nulls += 1;
  };

  walk(value, 0);

  return {
    rawBytes: utf8ByteLength(rawText),
    outputBytes: utf8ByteLength(formattedText),
    formattedBytes: utf8ByteLength(JSON.stringify(value, null, 2)),
    minifiedBytes: utf8ByteLength(minifiedText),
    maxDepth,
    totalKeys,
    objects,
    arrays,
    primitives: strings + numbers + booleans + nulls,
    strings,
    numbers,
    booleans,
    nulls,
  };
}

export function formatJsonInput(raw: string, options: JsonProcessOptions): JsonProcessResult {
  const emptyFix: AutoFixResult = {
    text: raw,
    removedComments: 0,
    removedTrailingCommas: 0,
    changed: false,
  };

  if (raw.length > MAX_JSON_INPUT_LENGTH) {
    return {
      ok: false,
      autoFix: emptyFix,
      error: makeError(raw, 0, 'too-large', `Input exceeds ${MAX_JSON_INPUT_LENGTH} characters`),
    };
  }

  if (!raw.trim()) {
    return {
      ok: false,
      autoFix: emptyFix,
      error: makeError(raw, 0, 'empty', 'Input is empty'),
    };
  }

  const fixResult = options.autoFix ? autoFixJson(raw) : emptyFix;
  const candidate = fixResult.text;

  if (!candidate.trim()) {
    return {
      ok: false,
      autoFix: fixResult,
      error: makeError(candidate, 0, 'empty', 'Input is empty after removing comments'),
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    return {
      ok: false,
      autoFix: fixResult,
      error: diagnoseJsonError(candidate),
    };
  }

  // Verify nesting depth doesn't exceed safe recursion limit
  const depthCheck = (val: unknown, d: number): boolean => {
    if (d > MAX_NESTING_DEPTH) return false;
    if (Array.isArray(val)) {
      for (const item of val) {
        if (!depthCheck(item, d + 1)) return false;
      }
    } else if (val !== null && typeof val === 'object') {
      for (const k of Object.keys(val as Record<string, unknown>)) {
        if (!depthCheck((val as Record<string, unknown>)[k], d + 1)) return false;
      }
    }
    return true;
  };

  if (!depthCheck(parsed, 0)) {
    return {
      ok: false,
      autoFix: fixResult,
      error: makeError(candidate, 0, 'max-depth', `Nesting exceeds maximum depth of ${MAX_NESTING_DEPTH}`),
    };
  }

  const value = options.sortKeys ? sortJsonKeys(parsed) : parsed;
  const minified = JSON.stringify(value);
  let formatted = minified;
  if (options.indent === '2') formatted = JSON.stringify(value, null, 2);
  else if (options.indent === '4') formatted = JSON.stringify(value, null, 4);
  else if (options.indent === 'tab') formatted = JSON.stringify(value, null, '\t');

  const tree = buildJsonTree(value);
  const stats = computeJsonStats(raw, value, formatted, minified);

  return {
    ok: true,
    value,
    formatted,
    minified,
    tree,
    stats,
    autoFix: fixResult,
  };
}

type PathToken =
  | { kind: 'prop'; name: string }
  | { kind: 'index'; index: number }
  | { kind: 'slice'; start: number | null; end: number | null }
  | { kind: 'wildcard' }
  | { kind: 'recursive-prop'; name: string }
  | { kind: 'recursive-wildcard' };

function parseJsonPath(expression: string): PathToken[] | null {
  const expr = expression.trim();
  if (!expr || expr[0] !== '$') return null;

  const tokens: PathToken[] = [];
  let i = 1;

  const readQuoted = (quote: string): string | null => {
    i += 1; // skip opening quote
    let out = '';
    while (i < expr.length) {
      const ch = expr[i];
      if (ch === '\\' && i + 1 < expr.length) {
        out += expr[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote) {
        i += 1;
        return out;
      }
      out += ch;
      i += 1;
    }
    return null;
  };

  while (i < expr.length) {
    if (expr[i] === '.') {
      if (expr[i + 1] === '.') {
        i += 2;
        if (expr[i] === '*') {
          i += 1;
          tokens.push({ kind: 'recursive-wildcard' });
          continue;
        }
        if (expr[i] === '[') {
          i += 1;
          if (expr[i] === '*' && expr[i + 1] === ']') {
            i += 2;
            tokens.push({ kind: 'recursive-wildcard' });
            continue;
          }
          if (expr[i] === "'" || expr[i] === '"') {
            const name = readQuoted(expr[i]);
            if (name === null || expr[i] !== ']') return null;
            i += 1;
            tokens.push({ kind: 'recursive-prop', name });
            continue;
          }
          return null;
        }
        const start = i;
        while (i < expr.length && /^[A-Za-z0-9_$-]$/.test(expr[i])) i += 1;
        if (i === start) return null;
        tokens.push({ kind: 'recursive-prop', name: expr.slice(start, i) });
        continue;
      }

      i += 1;
      if (expr[i] === '*') {
        i += 1;
        tokens.push({ kind: 'wildcard' });
        continue;
      }
      const start = i;
      while (i < expr.length && /^[A-Za-z0-9_$-]$/.test(expr[i])) i += 1;
      if (i === start) return null;
      tokens.push({ kind: 'prop', name: expr.slice(start, i) });
      continue;
    }

    if (expr[i] === '[') {
      i += 1;
      while (i < expr.length && expr[i] === ' ') i += 1;
      if (expr[i] === '*' && expr[i + 1] === ']') {
        i += 2;
        tokens.push({ kind: 'wildcard' });
        continue;
      }
      if (expr[i] === "'" || expr[i] === '"') {
        const name = readQuoted(expr[i]);
        while (i < expr.length && expr[i] === ' ') i += 1;
        if (name === null || expr[i] !== ']') return null;
        i += 1;
        tokens.push({ kind: 'prop', name });
        continue;
      }

      const closeIdx = expr.indexOf(']', i);
      if (closeIdx === -1) return null;
      const inside = expr.slice(i, closeIdx).trim();
      i = closeIdx + 1;

      if (/^-?\d+$/.test(inside)) {
        tokens.push({ kind: 'index', index: Number(inside) });
        continue;
      }

      const sliceMatch = /^(-?\d*):(-?\d*)$/.exec(inside);
      if (sliceMatch && inside !== ':') {
        const startVal = sliceMatch[1] === '' ? null : Number(sliceMatch[1]);
        const endVal = sliceMatch[2] === '' ? null : Number(sliceMatch[2]);
        tokens.push({ kind: 'slice', start: startVal, end: endVal });
        continue;
      }

      if (inside === ':') {
        tokens.push({ kind: 'slice', start: null, end: null });
        continue;
      }

      return null;
    }

    return null;
  }

  return tokens;
}

export function evaluateJsonPath(root: unknown, expression: string): JsonPathResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { ok: false, errorCode: 'empty-path', detail: 'Enter a JSONPath expression starting with $' };
  }

  const tokens = parseJsonPath(trimmed);
  if (!tokens) {
    return { ok: false, errorCode: 'invalid-path', detail: `Invalid JSONPath syntax: ${trimmed}` };
  }

  let current: JsonPathMatch[] = [{ path: '$', value: root }];

  const collectRecursive = (
    node: JsonPathMatch,
    targetName: string | null,
    out: JsonPathMatch[],
  ): void => {
    const val = node.value;
    if (Array.isArray(val)) {
      for (let idx = 0; idx < val.length; idx++) {
        const child: JsonPathMatch = {
          path: formatJsonPathSegment(node.path, idx),
          value: val[idx],
        };
        if (targetName === null) {
          out.push(child);
        }
        collectRecursive(child, targetName, out);
      }
    } else if (val !== null && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      for (const key of Object.keys(obj)) {
        const child: JsonPathMatch = {
          path: formatJsonPathSegment(node.path, key),
          value: obj[key],
        };
        if (targetName === null || key === targetName) {
          out.push(child);
        }
        collectRecursive(child, targetName, out);
      }
    }
  };

  for (const token of tokens) {
    const next: JsonPathMatch[] = [];

    for (const item of current) {
      const val = item.value;

      if (token.kind === 'prop') {
        if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
          const obj = val as Record<string, unknown>;
          if (Object.prototype.hasOwnProperty.call(obj, token.name)) {
            next.push({
              path: formatJsonPathSegment(item.path, token.name),
              value: obj[token.name],
            });
          }
        }
      } else if (token.kind === 'index') {
        if (Array.isArray(val)) {
          const idx = token.index < 0 ? val.length + token.index : token.index;
          if (idx >= 0 && idx < val.length) {
            next.push({
              path: formatJsonPathSegment(item.path, idx),
              value: val[idx],
            });
          }
        }
      } else if (token.kind === 'slice') {
        if (Array.isArray(val)) {
          const len = val.length;
          const rawStart = token.start === null ? 0 : token.start < 0 ? len + token.start : token.start;
          const rawEnd = token.end === null ? len : token.end < 0 ? len + token.end : token.end;
          const start = Math.max(0, Math.min(rawStart, len));
          const end = Math.max(0, Math.min(rawEnd, len));
          for (let idx = start; idx < end; idx++) {
            next.push({
              path: formatJsonPathSegment(item.path, idx),
              value: val[idx],
            });
          }
        }
      } else if (token.kind === 'wildcard') {
        if (Array.isArray(val)) {
          for (let idx = 0; idx < val.length; idx++) {
            next.push({
              path: formatJsonPathSegment(item.path, idx),
              value: val[idx],
            });
          }
        } else if (val !== null && typeof val === 'object') {
          const obj = val as Record<string, unknown>;
          for (const key of Object.keys(obj)) {
            next.push({
              path: formatJsonPathSegment(item.path, key),
              value: obj[key],
            });
          }
        }
      } else if (token.kind === 'recursive-prop') {
        collectRecursive(item, token.name, next);
      } else if (token.kind === 'recursive-wildcard') {
        collectRecursive(item, null, next);
      }
    }

    current = next;
  }

  return {
    ok: true,
    matches: current,
    count: current.length,
  };
}
