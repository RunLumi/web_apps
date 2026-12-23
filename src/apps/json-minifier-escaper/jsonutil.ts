export type OperationMode = 'minify' | 'prettify' | 'escape' | 'unescape' | 'ndjson';
export type IndentOption = '2' | '4' | 'tab';
export type NdjsonDirection = 'to-ndjson' | 'from-ndjson';

export type SyntaxTipCode =
  | 'trailingComma'
  | 'singleQuotes'
  | 'unquotedKey'
  | 'unclosedString'
  | 'commentsNotAllowed'
  | 'jsKeyword'
  | 'unescapedControlChar'
  | 'invalidEscape'
  | 'unexpectedEnd'
  | 'generic';

export type JsonErrorCode =
  | 'empty'
  | 'tooLarge'
  | 'maxDepth'
  | 'invalidJson'
  | 'invalidEscape'
  | 'notJsonArray'
  | 'invalidNdjsonLine';

export type TransformOptions = {
  sortKeys: boolean;
  removeNulls: boolean;
  removeEmpty: boolean;
};

export type ProcessOptions = {
  mode: OperationMode;
  indent: IndentOption;
  transforms: TransformOptions;
  escapeUnicode: boolean;
  omitOuterQuotes: boolean;
  autoPrettifyUnescape: boolean;
  ndjsonDirection: NdjsonDirection;
};

export type SyntaxErrorDetail = {
  line: number;
  column: number;
  snippet: string;
  caret: string;
  tip: SyntaxTipCode;
  rawMessage: string;
};

export type JsonStats = {
  inputBytes: number;
  outputBytes: number;
  deltaBytes: number;
  savedFraction: number;
  depth: number;
  keyCount: number;
};

export type ProcessSuccess = {
  ok: true;
  output: string;
  fileName: string;
  mimeType: string;
  stats: JsonStats;
  escapeSource?: 'json' | 'raw';
  unwrapPasses?: number;
  assumedOuterQuotes?: boolean;
  alreadyUnescaped?: boolean;
  resultKind?: 'json' | 'text';
  ndjsonCount?: number;
};

export type ProcessFailure = {
  ok: false;
  error: JsonErrorCode;
  detail?: SyntaxErrorDetail;
};

export type ProcessResult = ProcessSuccess | ProcessFailure;

export const MAX_INPUT_BYTES = 1_000_000;
export const MAX_DEPTH = 64;
export const MAX_UNWRAP_PASSES = 10;

export const DEFAULT_OPTIONS: ProcessOptions = {
  mode: 'minify',
  indent: '2',
  transforms: {
    sortKeys: false,
    removeNulls: false,
    removeEmpty: false,
  },
  escapeUnicode: false,
  omitOuterQuotes: false,
  autoPrettifyUnescape: true,
  ndjsonDirection: 'to-ndjson',
};

export const SAMPLE_JSON = `{
  "service": "checkout-api",
  "version": "2.4.0",
  "active": true,
  "region": "Hanoi, Việt Nam",
  "deprecatedNote": null,
  "emptyTag": "",
  "emptyList": [],
  "emptyMeta": {},
  "endpoints": [
    {
      "url": "/v2/orders",
      "method": "POST",
      "timeoutMs": 5000
    },
    {
      "url": "/v2/health",
      "method": "GET",
      "timeoutMs": 1000
    }
  ]
}`;

export const SAMPLE_ESCAPED = `"{\\"service\\":\\"checkout-api\\",\\"env\\":\\"prod\\",\\"retries\\":3,\\"note\\":\\"line1\\\\nline2\\"}"`;

export const SAMPLE_DOUBLE_ESCAPED = `"\\"{\\\\\\"id\\\\\\":42,\\\\\\"status\\\\\\":\\\\\\"ok\\\\\\",\\\\\\"city\\\\\\":\\\\\\"Hà Nội\\\\\\"}\\""`;

export const SAMPLE_ARRAY_JSON = `[
  { "id": 101, "event": "signup", "plan": "free" },
  { "id": 102, "event": "upgrade", "plan": "pro" },
  { "id": 103, "event": "invoice_paid", "plan": "pro" }
]`;

export const SAMPLE_NDJSON = `{"id":101,"event":"signup","plan":"free"}
{"id":102,"event":"upgrade","plan":"pro"}
{"id":103,"event":"invoice_paid","plan":"pro"}`;

const textEncoder = new TextEncoder();

class MaxDepthError extends Error {
  constructor() {
    super('maxDepth');
  }
}

export function utf8ByteLength(value: string): number {
  return textEncoder.encode(value).byteLength;
}

export function indentValue(option: IndentOption): string | number {
  switch (option) {
    case '4':
      return 4;
    case 'tab':
      return '\t';
    case '2':
    default:
      return 2;
  }
}

/** Indentation text matching `indentValue`, for `reformatJsonText`. */
export function indentUnit(option: IndentOption): string {
  switch (option) {
    case '4':
      return '    ';
    case 'tab':
      return '\t';
    case '2':
    default:
      return '  ';
  }
}

const JSON_SPACE = new Set([' ', '\t', '\n', '\r']);
const JSON_BOUNDARY = new Set(['{', '}', '[', ']', ',', ':', '"', ' ', '\t', '\n', '\r']);

/**
 * Re-spaces JSON text that has already parsed. Every string, number and literal is copied exactly
 * as written, so JSON.stringify(JSON.parse(text)) problems do not apply: 12345678901234567890 keeps
 * its digits, 1.50 keeps its trailing zero, and object keys keep the source order. Pass indent =
 * null for minified output. Empty objects and arrays stay on one line, as JSON.stringify writes them.
 */
export function reformatJsonText(source: string, indent: string | null): string {
  const out: string[] = [];
  const length = source.length;
  const lineBreak = (level: number): string => (indent === null ? '' : '\n' + indent.repeat(level));
  let level = 0;
  let i = 0;

  while (i < length) {
    const ch = source[i];
    if (ch === '"') {
      let end = i + 1;
      while (end < length && source[end] !== '"') {
        end += source[end] === '\\' ? 2 : 1;
      }
      out.push(source.slice(i, end + 1));
      i = end + 1;
    } else if (ch === '{' || ch === '[') {
      const closer = ch === '{' ? '}' : ']';
      let next = i + 1;
      while (next < length && JSON_SPACE.has(source[next])) next++;
      if (source[next] === closer) {
        out.push(ch + closer);
        i = next + 1;
      } else {
        level++;
        out.push(ch + lineBreak(level));
        i++;
      }
    } else if (ch === '}' || ch === ']') {
      level--;
      out.push(lineBreak(level) + ch);
      i++;
    } else if (ch === ',') {
      out.push(',' + lineBreak(level));
      i++;
    } else if (ch === ':') {
      out.push(indent === null ? ':' : ': ');
      i++;
    } else if (JSON_SPACE.has(ch)) {
      i++;
    } else {
      let end = i;
      while (end < length && !JSON_BOUNDARY.has(source[end])) end++;
      out.push(source.slice(i, end));
      i = end;
    }
  }
  return out.join('');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isEmptyValue(value: unknown): boolean {
  if (value === '') return true;
  if (Array.isArray(value)) return value.length === 0;
  if (isPlainObject(value)) return Object.keys(value).length === 0;
  return false;
}

function compareKeys(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function applyTransforms(value: unknown, transforms: TransformOptions, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new MaxDepthError();
  }

  if (Array.isArray(value)) {
    const nextItems: unknown[] = [];
    for (let i = 0; i < value.length; i++) {
      const transformed = applyTransforms(value[i], transforms, depth + 1);
      if (transforms.removeNulls && transformed === null) continue;
      if (transforms.removeEmpty && isEmptyValue(transformed)) continue;
      nextItems.push(transformed);
    }
    return nextItems;
  }

  if (isPlainObject(value)) {
    const rawKeys = Object.keys(value);
    const keys = transforms.sortKeys ? [...rawKeys].sort(compareKeys) : rawKeys;
    const nextObj: Record<string, unknown> = {};
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const transformed = applyTransforms(value[key], transforms, depth + 1);
      if (transforms.removeNulls && transformed === null) continue;
      if (transforms.removeEmpty && isEmptyValue(transformed)) continue;
      nextObj[key] = transformed;
    }
    return nextObj;
  }

  return value;
}

export function measureStructure(value: unknown): { depth: number; keyCount: number } {
  let maxDepth = 0;
  let keyCount = 0;

  const visit = (node: unknown, currentDepth: number): void => {
    if (currentDepth > MAX_DEPTH) {
      throw new MaxDepthError();
    }
    if (Array.isArray(node)) {
      const nextDepth = currentDepth + 1;
      if (nextDepth > maxDepth) maxDepth = nextDepth;
      for (let i = 0; i < node.length; i++) {
        visit(node[i], nextDepth);
      }
      return;
    }
    if (isPlainObject(node)) {
      const nextDepth = currentDepth + 1;
      if (nextDepth > maxDepth) maxDepth = nextDepth;
      const keys = Object.keys(node);
      keyCount += keys.length;
      for (let i = 0; i < keys.length; i++) {
        visit(node[keys[i]], nextDepth);
      }
    }
  };

  visit(value, 0);
  return { depth: maxDepth, keyCount };
}

export function escapeNonAscii(jsonStringLiteral: string): string {
  let out = '';
  for (let i = 0; i < jsonStringLiteral.length; i++) {
    const code = jsonStringLiteral.charCodeAt(i);
    if (code > 0x7f) {
      out += '\\u' + code.toString(16).padStart(4, '0');
    } else {
      out += jsonStringLiteral[i];
    }
  }
  return out;
}

export function escapeAsJsonString(
  rawText: string,
  escapeUnicode = false,
  omitOuterQuotes = false,
): string {
  const escaped = JSON.stringify(rawText);
  const withUnicode = escapeUnicode ? escapeNonAscii(escaped) : escaped;
  if (omitOuterQuotes && withUnicode.length >= 2) {
    return withUnicode.slice(1, -1);
  }
  return withUnicode;
}

function positionToLineColumn(source: string, position: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(position, source.length));
  let line = 1;
  let column = 1;
  for (let i = 0; i < clamped; i++) {
    const ch = source.charCodeAt(i);
    if (ch === 10) {
      line += 1;
      column = 1;
    } else if (ch === 13) {
      if (source.charCodeAt(i + 1) === 10) {
        i += 1;
      }
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }
  return { line, column };
}

function buildSnippetAndCaret(
  source: string,
  line: number,
  column: number,
): { snippet: string; caret: string } {
  const lines = source.split(/\r\n|\r|\n/);
  const lineIndex = Math.max(0, Math.min(line - 1, Math.max(0, lines.length - 1)));
  const fullLine = (lines[lineIndex] ?? '').replace(/\t/g, ' ');
  const colIndex = Math.max(0, Math.min(column - 1, fullLine.length));

  const maxWidth = 72;
  if (fullLine.length <= maxWidth) {
    return {
      snippet: fullLine,
      caret: ' '.repeat(colIndex) + '^',
    };
  }

  const start = Math.max(0, Math.min(colIndex - 30, fullLine.length - maxWidth));
  const end = Math.min(fullLine.length, start + maxWidth);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < fullLine.length ? '…' : '';
  const snippet = prefix + fullLine.slice(start, end) + suffix;
  const caretPos = prefix.length + (colIndex - start);
  return {
    snippet,
    caret: ' '.repeat(Math.max(0, caretPos)) + '^',
  };
}

function detectSyntaxTip(source: string, message: string): SyntaxTipCode {
  const lower = message.toLowerCase();

  if (lower.includes('bad escaped character') || lower.includes('invalid escape')) {
    return 'invalidEscape';
  }
  if (lower.includes('bad control character') || lower.includes('control character')) {
    return 'unescapedControlChar';
  }
  if (lower.includes('unterminated string')) {
    return 'unclosedString';
  }
  if (/,\s*[}\]]/.test(source)) {
    return 'trailingComma';
  }
  if (/(^|[\s{[:,])'[^'\r\n]*'(\s*[:,}\]]|$)/.test(source)) {
    return 'singleQuotes';
  }
  if (/(^|[\s{,])\/\/|\/\*/.test(source)) {
    return 'commentsNotAllowed';
  }
  if (/([{,]\s*)[A-Za-z_$][\w$-]*\s*:/.test(source)) {
    return 'unquotedKey';
  }
  if (/:\s*(undefined|NaN|-?Infinity)\b/.test(source)) {
    return 'jsKeyword';
  }
  if (
    lower.includes('unexpected end') ||
    lower.includes('end of json input') ||
    (lower.includes("expected ',' or '}'") && source.trimEnd().slice(-1) !== '}') ||
    (lower.includes("expected ',' or ']'") && source.trimEnd().slice(-1) !== ']')
  ) {
    return 'unexpectedEnd';
  }
  return 'generic';
}

export function locateJsonError(source: string, error: unknown, lineOffset = 0): SyntaxErrorDetail {
  const rawMessage = error instanceof Error ? error.message : String(error);
  let line = 1;
  let column = 1;

  const lineColMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(rawMessage);
  const posMatch = /position\s+(\d+)/i.exec(rawMessage);

  if (lineColMatch) {
    line = Math.max(1, Number(lineColMatch[1]));
    column = Math.max(1, Number(lineColMatch[2]));
  } else if (posMatch) {
    const lc = positionToLineColumn(source, Number(posMatch[1]));
    line = lc.line;
    column = lc.column;
  } else if (source.length > 0 && /unexpected end|end of json input/i.test(rawMessage)) {
    const lc = positionToLineColumn(source, source.length);
    line = lc.line;
    column = lc.column;
  }

  const { snippet, caret } = buildSnippetAndCaret(source, line, column);
  const tip = detectSyntaxTip(source, rawMessage);

  return {
    line: line + lineOffset,
    column,
    snippet,
    caret,
    tip,
    rawMessage,
  };
}

function buildStats(input: string, output: string, parsed?: unknown): JsonStats {
  const inputBytes = utf8ByteLength(input);
  const outputBytes = utf8ByteLength(output);
  const deltaBytes = inputBytes - outputBytes;
  const savedFraction = inputBytes > 0 ? deltaBytes / inputBytes : 0;

  if (parsed === undefined) {
    return {
      inputBytes,
      outputBytes,
      deltaBytes,
      savedFraction,
      depth: 0,
      keyCount: 0,
    };
  }

  const { depth, keyCount } = measureStructure(parsed);
  return {
    inputBytes,
    outputBytes,
    deltaBytes,
    savedFraction,
    depth,
    keyCount,
  };
}

function hasAnyTransform(transforms: TransformOptions): boolean {
  return transforms.sortKeys || transforms.removeNulls || transforms.removeEmpty;
}

function parseJsonStrict(
  source: string,
): { ok: true; value: unknown } | { ok: false; detail: SyntaxErrorDetail } {
  try {
    return { ok: true, value: JSON.parse(source) };
  } catch (err) {
    return { ok: false, detail: locateJsonError(source, err) };
  }
}

function processStandard(input: string, options: ProcessOptions, pretty: boolean): ProcessResult {
  const parsedRes = parseJsonStrict(input);
  if (!parsedRes.ok) {
    return { ok: false, error: 'invalidJson', detail: parsedRes.detail };
  }

  try {
    const transforming = hasAnyTransform(options.transforms);
    const transformed = transforming
      ? applyTransforms(parsedRes.value, options.transforms)
      : parsedRes.value;
    // Without cleanup transforms the source is only re-spaced, so numbers and key order survive.
    let output: string;
    if (!transforming) {
      output = reformatJsonText(input, pretty ? indentUnit(options.indent) : null);
    } else if (pretty) {
      output = JSON.stringify(transformed, null, indentValue(options.indent));
    } else {
      output = JSON.stringify(transformed);
    }

    return {
      ok: true,
      output,
      fileName: pretty ? 'formatted.json' : 'minified.json',
      mimeType: 'application/json',
      stats: buildStats(input, output, transformed),
    };
  } catch (err) {
    if (err instanceof MaxDepthError) {
      return { ok: false, error: 'maxDepth' };
    }
    return { ok: false, error: 'invalidJson', detail: locateJsonError(input, err) };
  }
}

function processEscape(input: string, options: ProcessOptions): ProcessResult {
  const trimmed = input.trim();
  let sourceForEscape = input;
  let escapeSource: 'json' | 'raw' = 'raw';
  let parsedForStats: unknown = undefined;

  if (trimmed.length > 0) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      const transforming = hasAnyTransform(options.transforms);
      const transformed = transforming ? applyTransforms(parsed, options.transforms) : parsed;
      sourceForEscape = transforming ? JSON.stringify(transformed) : reformatJsonText(trimmed, null);
      escapeSource = 'json';
      parsedForStats = transformed;
    } catch (err) {
      if (err instanceof MaxDepthError) {
        return { ok: false, error: 'maxDepth' };
      }
      sourceForEscape = input;
      escapeSource = 'raw';
    }
  }

  const output = escapeAsJsonString(sourceForEscape, options.escapeUnicode, options.omitOuterQuotes);

  return {
    ok: true,
    output,
    fileName: 'escaped.txt',
    mimeType: 'text/plain',
    stats: buildStats(input, output, parsedForStats),
    escapeSource,
  };
}

function processUnescape(input: string, options: ProcessOptions): ProcessResult {
  let current = input.trim();
  let unwrapPasses = 0;
  let assumedOuterQuotes = false;

  for (let pass = 0; pass < MAX_UNWRAP_PASSES; pass++) {
    try {
      const parsed: unknown = JSON.parse(current);
      if (typeof parsed === 'string') {
        current = parsed;
        unwrapPasses += 1;
        continue;
      }

      const transformed = hasAnyTransform(options.transforms)
        ? applyTransforms(parsed, options.transforms)
        : parsed;
      const output = options.autoPrettifyUnescape
        ? JSON.stringify(transformed, null, indentValue(options.indent))
        : JSON.stringify(transformed);

      return {
        ok: true,
        output,
        fileName: 'unescaped.json',
        mimeType: 'application/json',
        stats: buildStats(input, output, transformed),
        unwrapPasses,
        assumedOuterQuotes,
        alreadyUnescaped: unwrapPasses === 0,
        resultKind: 'json',
      };
    } catch (err) {
      if (err instanceof MaxDepthError) {
        return { ok: false, error: 'maxDepth' };
      }

      if (
        pass === 0 &&
        !current.startsWith('"') &&
        !current.endsWith('"') &&
        !/[\r\n]/.test(current) &&
        /\\["\\/bfnrtu]/.test(current)
      ) {
        try {
          const wrapped = JSON.parse(`"${current}"`);
          if (typeof wrapped === 'string') {
            current = wrapped;
            unwrapPasses += 1;
            assumedOuterQuotes = true;
            continue;
          }
        } catch {
          return {
            ok: false,
            error: 'invalidEscape',
            detail: locateJsonError(current, err),
          };
        }
      }

      if (unwrapPasses > 0) {
        return {
          ok: true,
          output: current,
          fileName: 'unescaped.txt',
          mimeType: 'text/plain',
          stats: buildStats(input, current),
          unwrapPasses,
          assumedOuterQuotes,
          resultKind: 'text',
        };
      }

      return {
        ok: false,
        error: 'invalidEscape',
        detail: locateJsonError(current, err),
      };
    }
  }

  // Reached MAX_UNWRAP_PASSES while still holding a string; check if it's JSON
  try {
    const finalParsed: unknown = JSON.parse(current);
    if (typeof finalParsed !== 'string') {
      const transformed = hasAnyTransform(options.transforms)
        ? applyTransforms(finalParsed, options.transforms)
        : finalParsed;
      const output = options.autoPrettifyUnescape
        ? JSON.stringify(transformed, null, indentValue(options.indent))
        : JSON.stringify(transformed);
      return {
        ok: true,
        output,
        fileName: 'unescaped.json',
        mimeType: 'application/json',
        stats: buildStats(input, output, transformed),
        unwrapPasses,
        assumedOuterQuotes,
        resultKind: 'json',
      };
    }
  } catch (err) {
    if (err instanceof MaxDepthError) {
      return { ok: false, error: 'maxDepth' };
    }
  }

  return {
    ok: true,
    output: current,
    fileName: 'unescaped.txt',
    mimeType: 'text/plain',
    stats: buildStats(input, current),
    unwrapPasses,
    assumedOuterQuotes,
    resultKind: 'text',
  };
}

function processNdjson(input: string, options: ProcessOptions): ProcessResult {
  if (options.ndjsonDirection === 'to-ndjson') {
    const parsedRes = parseJsonStrict(input);
    if (!parsedRes.ok) {
      return { ok: false, error: 'invalidJson', detail: parsedRes.detail };
    }
    if (!Array.isArray(parsedRes.value)) {
      return { ok: false, error: 'notJsonArray' };
    }

    try {
      const lines: string[] = [];
      const transformedItems: unknown[] = [];
      for (let i = 0; i < parsedRes.value.length; i++) {
        const transformed = hasAnyTransform(options.transforms)
          ? applyTransforms(parsedRes.value[i], options.transforms)
          : parsedRes.value[i];
        transformedItems.push(transformed);
        lines.push(JSON.stringify(transformed));
      }
      const output = lines.join('\n');
      return {
        ok: true,
        output,
        fileName: 'data.ndjson',
        mimeType: 'application/x-ndjson',
        stats: buildStats(input, output, transformedItems),
        ndjsonCount: lines.length,
      };
    } catch (err) {
      if (err instanceof MaxDepthError) {
        return { ok: false, error: 'maxDepth' };
      }
      return { ok: false, error: 'invalidJson', detail: locateJsonError(input, err) };
    }
  }

  const rawLines = input.split(/\r\n|\r|\n/);
  const items: unknown[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const rawLine = rawLines[i];
    if (!rawLine.trim()) continue;
    try {
      const parsed: unknown = JSON.parse(rawLine);
      const transformed = hasAnyTransform(options.transforms)
        ? applyTransforms(parsed, options.transforms)
        : parsed;
      items.push(transformed);
    } catch (err) {
      if (err instanceof MaxDepthError) {
        return { ok: false, error: 'maxDepth' };
      }
      return {
        ok: false,
        error: 'invalidNdjsonLine',
        detail: locateJsonError(rawLine, err, i),
      };
    }
  }

  const output = JSON.stringify(items, null, indentValue(options.indent));
  return {
    ok: true,
    output,
    fileName: 'array.json',
    mimeType: 'application/json',
    stats: buildStats(input, output, items),
    ndjsonCount: items.length,
  };
}

export function processJson(input: string, options: ProcessOptions = DEFAULT_OPTIONS): ProcessResult {
  if (!input.trim()) {
    return { ok: false, error: 'empty' };
  }

  if (utf8ByteLength(input) > MAX_INPUT_BYTES) {
    return { ok: false, error: 'tooLarge' };
  }

  try {
    switch (options.mode) {
      case 'minify':
        return processStandard(input, options, false);
      case 'prettify':
        return processStandard(input, options, true);
      case 'escape':
        return processEscape(input, options);
      case 'unescape':
        return processUnescape(input, options);
      case 'ndjson':
        return processNdjson(input, options);
      default:
        return processStandard(input, options, false);
    }
  } catch (err) {
    if (err instanceof MaxDepthError) {
      return { ok: false, error: 'maxDepth' };
    }
    return { ok: false, error: 'invalidJson', detail: locateJsonError(input, err) };
  }
}
