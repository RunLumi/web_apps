// Pure TypeScript OpenAPI / Swagger parser, bidirectional JSON <-> YAML converter,
// recursive $ref resolver, sample JSON synthesizer, snippet generator, and linter.
// Zero React, DOM, fetch, or storage dependencies.

export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MAX_DEPTH = 64;
export const MAX_REF_DEPTH = 10;

export const HTTP_METHODS = [
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'options',
] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];
export type SnippetLang = 'curl' | 'fetch' | 'python';
export type SpecVersionKind = 'openapi-3.1' | 'openapi-3.0' | 'swagger-2.0' | 'unknown';
export type LintSeverity = 'error' | 'warning' | 'info';

export type LintCode =
  | 'missing-title'
  | 'missing-version'
  | 'missing-operation-id'
  | 'missing-summary'
  | 'missing-response-description'
  | 'unresolved-ref'
  | 'unused-schema'
  | 'missing-path-param'
  | 'deprecated-endpoint';

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

export type JsonObject = { [key: string]: JsonValue };

export type ParseErrorCode = 'empty' | 'limit' | 'parse' | 'not-object' | 'max-depth';

export type ParseSpecError = {
  code: ParseErrorCode;
  message: string;
  line: number;
  col: number;
};

export type ParseSpecResult =
  | {
      ok: true;
      format: 'json' | 'yaml';
      data: JsonObject;
      tabIndentWarning: boolean;
      inputBytes: number;
    }
  | {
      ok: false;
      error: ParseSpecError;
    };

export type ConvertResult =
  | {
      ok: true;
      sourceFormat: 'json' | 'yaml';
      targetFormat: 'json' | 'yaml';
      output: string;
      inputBytes: number;
      outputBytes: number;
      tabIndentWarning: boolean;
    }
  | {
      ok: false;
      error: ParseSpecError;
    };

export type LintIssue = {
  code: LintCode;
  severity: LintSeverity;
  location: string;
  detail: string;
};

export type ParsedParameter = {
  name: string;
  location: string;
  required: boolean;
  deprecated: boolean;
  description: string;
  typeLabel: string;
  example: JsonValue | undefined;
  schema: JsonObject | null;
};

export type SchemaTreeNode = {
  name: string;
  required: boolean;
  typeLabel: string;
  description: string;
  ref: string;
  circular: boolean;
  unresolved: boolean;
  format: string;
  enumValues: string[];
  example: JsonValue | undefined;
  defaultValue: JsonValue | undefined;
  children: SchemaTreeNode[];
};

export type ParsedMediaType = {
  mediaType: string;
  schema: JsonObject | null;
  ref: string;
  tree: SchemaTreeNode | null;
  sampleJson: string;
};

export type ParsedRequestBody = {
  required: boolean;
  description: string;
  contentTypes: ParsedMediaType[];
};

export type ParsedResponse = {
  status: string;
  description: string;
  ref: string;
  contentTypes: ParsedMediaType[];
};

export type ParsedSecurityRequirement = {
  name: string;
  type: string;
  scheme: string;
  inLocation: string;
  scopes: string[];
};

export type ParsedEndpoint = {
  id: string;
  method: HttpMethod;
  path: string;
  summary: string;
  description: string;
  operationId: string;
  tags: string[];
  deprecated: boolean;
  security: ParsedSecurityRequirement[];
  parameters: ParsedParameter[];
  requestBody: ParsedRequestBody | null;
  responses: ParsedResponse[];
  baseUrl: string;
};

export type ParsedSchemaEntry = {
  name: string;
  ref: string;
  typeLabel: string;
  description: string;
  requiredCount: number;
  propertyCount: number;
  tree: SchemaTreeNode;
  usedByEndpoints: string[];
  usedByCount: number;
  raw: JsonObject;
};

export type ParsedSecurityScheme = {
  name: string;
  type: string;
  scheme: string;
  bearerFormat: string;
  inLocation: string;
  headerName: string;
  description: string;
};

export type ParsedTag = {
  name: string;
  description: string;
  count: number;
};

export type SpecStats = {
  endpointCount: number;
  tagCount: number;
  schemaCount: number;
  deprecatedCount: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  healthScore: number;
};

export type ParsedSpec = {
  versionKind: SpecVersionKind;
  versionRaw: string;
  title: string;
  apiVersion: string;
  description: string;
  contactName: string;
  licenseName: string;
  servers: Array<{ url: string; description: string }>;
  primaryServerUrl: string;
  tags: ParsedTag[];
  endpoints: ParsedEndpoint[];
  schemas: ParsedSchemaEntry[];
  securitySchemes: ParsedSecurityScheme[];
  methodCounts: Record<HttpMethod, number>;
  lint: LintIssue[];
  stats: SpecStats;
};

// ---------------------------------------------------------------------------
// Type Guards & Utilities
// ---------------------------------------------------------------------------

function isObject(value: JsonValue | undefined): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function asString(value: JsonValue | undefined, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asBoolean(value: JsonValue | undefined): boolean {
  return value === true;
}

export function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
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

function sortJsonKeys(value: JsonValue): JsonValue {
  if (Array.isArray(value)) {
    return value.map((item) => sortJsonKeys(item));
  }
  if (isObject(value)) {
    const sorted: JsonObject = {};
    for (const key of Object.keys(value).sort((a, b) => a.localeCompare(b))) {
      sorted[key] = sortJsonKeys(value[key]);
    }
    return sorted;
  }
  return value;
}

function makeParseError(
  code: ParseErrorCode,
  message: string,
  line = 1,
  col = 1,
): { ok: false; error: ParseSpecError } {
  return { ok: false, error: { code, message, line, col } };
}

class YamlSyntaxError extends Error {
  readonly line: number;
  readonly col: number;
  readonly code: ParseErrorCode;

  constructor(message: string, line: number, col = 1, code: ParseErrorCode = 'parse') {
    super(message);
    this.name = 'YamlSyntaxError';
    this.line = line;
    this.col = col;
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Zero-dependency YAML Parser (tuned for OpenAPI 3.0 / 3.1 / Swagger 2.0)
// ---------------------------------------------------------------------------

type YamlLine = {
  number: number;
  indent: number;
  content: string;
  raw: string;
};

const YAML_BOOL_WORDS = new Set(['true', 'false', 'yes', 'no', 'on', 'off', 'y', 'n']);
const YAML_INT_RE = /^[-+]?(?:0|[1-9][0-9]*)$/;
const YAML_FLOAT_RE = /^[-+]?(?:[0-9]+\.[0-9]*|\.[0-9]+|[0-9]+)(?:[eE][-+]?[0-9]+)?$/;

function stripInlineComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inSingle) {
      if (ch === "'") {
        if (line[i + 1] === "'") {
          i += 1;
        } else {
          inSingle = false;
        }
      }
      continue;
    }
    if (inDouble) {
      if (ch === '\\') {
        i += 1;
      } else if (ch === '"') {
        inDouble = false;
      }
      continue;
    }
    if (ch === "'") {
      inSingle = true;
    } else if (ch === '"') {
      inDouble = true;
    } else if (ch === '#' && (i === 0 || line[i - 1] === ' ' || line[i - 1] === '\t')) {
      return line.slice(0, i).trimEnd();
    }
  }
  return line.trimEnd();
}

function findUnquotedColon(text: string): number {
  let inSingle = false;
  let inDouble = false;
  let bracketDepth = 0;
  let braceDepth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inSingle) {
      if (ch === "'") {
        if (text[i + 1] === "'") i += 1;
        else inSingle = false;
      }
      continue;
    }
    if (inDouble) {
      if (ch === '\\') i += 1;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '[') bracketDepth += 1;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (ch === '{') braceDepth += 1;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
    else if (ch === ':' && bracketDepth === 0 && braceDepth === 0) {
      const next = text[i + 1];
      if (next === undefined || next === ' ' || next === '\t') {
        return i;
      }
    }
  }
  return -1;
}

function unescapeDoubleQuoted(raw: string, lineNum: number): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    const next = raw[i + 1];
    if (next === undefined) {
      throw new YamlSyntaxError('Trailing backslash in double-quoted string', lineNum, i + 1);
    }
    i += 1;
    switch (next) {
      case '"':
        out += '"';
        break;
      case '\\':
        out += '\\';
        break;
      case '/':
        out += '/';
        break;
      case 'n':
        out += '\n';
        break;
      case 'r':
        out += '\r';
        break;
      case 't':
        out += '\t';
        break;
      case 'b':
        out += '\b';
        break;
      case 'f':
        out += '\f';
        break;
      case '0':
        out += '\0';
        break;
      case ' ':
        out += ' ';
        break;
      case 'u': {
        const hex = raw.slice(i + 1, i + 5);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
          throw new YamlSyntaxError(`Invalid \\u escape sequence: \\u${hex}`, lineNum, i + 1);
        }
        out += String.fromCharCode(parseInt(hex, 16));
        i += 4;
        break;
      }
      default:
        out += next;
        break;
    }
  }
  return out;
}

function parseQuotedString(text: string, lineNum: number): string {
  if (text.startsWith("'")) {
    if (text.length < 2 || !text.endsWith("'")) {
      throw new YamlSyntaxError('Unterminated single-quoted string', lineNum, 1);
    }
    return text.slice(1, -1).replaceAll("''", "'");
  }
  if (text.startsWith('"')) {
    if (text.length < 2 || !text.endsWith('"')) {
      throw new YamlSyntaxError('Unterminated double-quoted string', lineNum, 1);
    }
    return unescapeDoubleQuoted(text.slice(1, -1), lineNum);
  }
  return text;
}

function parseScalar(raw: string, lineNum: number): JsonValue {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    // Verify the closing quote actually matches the opening quote (not `"a" "b"`).
    if (isSingleCompleteQuoted(trimmed)) {
      return parseQuotedString(trimmed, lineNum);
    }
  }
  if (trimmed.startsWith('"') && !trimmed.endsWith('"')) {
    throw new YamlSyntaxError('Unterminated double-quoted string', lineNum, 1);
  }
  if (trimmed.startsWith("'") && !trimmed.endsWith("'")) {
    throw new YamlSyntaxError('Unterminated single-quoted string', lineNum, 1);
  }
  if (trimmed === 'null' || trimmed === 'Null' || trimmed === 'NULL' || trimmed === '~') {
    return null;
  }
  if (trimmed === 'true' || trimmed === 'True' || trimmed === 'TRUE') {
    return true;
  }
  if (trimmed === 'false' || trimmed === 'False' || trimmed === 'FALSE') {
    return false;
  }
  if (YAML_INT_RE.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isSafeInteger(num)) return num;
  }
  if (YAML_FLOAT_RE.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num)) return num;
  }
  return trimmed;
}

function isSingleCompleteQuoted(text: string): boolean {
  const quote = text[0];
  if (quote !== '"' && quote !== "'") return false;
  for (let i = 1; i < text.length; i += 1) {
    const ch = text[i];
    if (quote === "'") {
      if (ch === "'") {
        if (text[i + 1] === "'") {
          i += 1;
        } else {
          return i === text.length - 1;
        }
      }
    } else {
      if (ch === '\\') {
        i += 1;
      } else if (ch === '"') {
        return i === text.length - 1;
      }
    }
  }
  return false;
}

function parseKey(raw: string, lineNum: number): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("'") || trimmed.startsWith('"')) {
    return parseQuotedString(trimmed, lineNum);
  }
  return trimmed;
}

function splitFlowTopLevel(text: string, lineNum: number): string[] {
  const parts: string[] = [];
  let start = 0;
  let inSingle = false;
  let inDouble = false;
  let depth = 0;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inSingle) {
      if (ch === "'") {
        if (text[i + 1] === "'") i += 1;
        else inSingle = false;
      }
      continue;
    }
    if (inDouble) {
      if (ch === '\\') i += 1;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '[' || ch === '{') depth += 1;
    else if (ch === ']' || ch === '}') depth -= 1;
    else if (ch === ',' && depth === 0) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  if (inSingle || inDouble) {
    throw new YamlSyntaxError('Unterminated quoted string inside flow collection', lineNum, 1);
  }
  const tail = text.slice(start).trim();
  if (tail.length > 0) parts.push(tail);
  return parts;
}

function isBalancedFlow(text: string): boolean {
  let inSingle = false;
  let inDouble = false;
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inSingle) {
      if (ch === "'") {
        if (text[i + 1] === "'") i += 1;
        else inSingle = false;
      }
      continue;
    }
    if (inDouble) {
      if (ch === '\\') i += 1;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '[' || ch === '{') depth += 1;
    else if (ch === ']' || ch === '}') {
      depth -= 1;
      if (depth < 0) return false;
    }
  }
  return !inSingle && !inDouble && depth === 0;
}

function parseFlowValue(text: string, lineNum: number, depth: number): JsonValue {
  if (depth > MAX_DEPTH) {
    throw new YamlSyntaxError(`Maximum nesting depth (${MAX_DEPTH}) exceeded`, lineNum, 1, 'max-depth');
  }
  const trimmed = text.trim();
  if (trimmed.startsWith('[')) {
    if (!trimmed.endsWith(']')) {
      throw new YamlSyntaxError('Unterminated flow array', lineNum, 1);
    }
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    const items = splitFlowTopLevel(inner, lineNum);
    return items.map((item) => parseFlowValue(item, lineNum, depth + 1));
  }
  if (trimmed.startsWith('{')) {
    if (!trimmed.endsWith('}')) {
      throw new YamlSyntaxError('Unterminated flow object', lineNum, 1);
    }
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return {};
    const entries = splitFlowTopLevel(inner, lineNum);
    const obj: JsonObject = {};
    for (const entry of entries) {
      const colonIdx = findUnquotedColon(entry);
      if (colonIdx === -1) {
        const key = parseKey(entry, lineNum);
        obj[key] = null;
      } else {
        const key = parseKey(entry.slice(0, colonIdx), lineNum);
        const valText = entry.slice(colonIdx + 1).trim();
        obj[key] = valText === '' ? null : parseFlowValue(valText, lineNum, depth + 1);
      }
    }
    return obj;
  }
  return parseScalar(trimmed, lineNum);
}

function isBlockScalarHeader(val: string): boolean {
  return /^[|>][-+]?[1-9]?$/.test(val.trim());
}

export function parseYaml(input: string): { data: JsonValue; tabIndentWarning: boolean } {
  const normalized = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const rawLines = normalized.split('\n');
  let tabIndentWarning = false;

  const lines: YamlLine[] = [];
  for (let i = 0; i < rawLines.length; i += 1) {
    const rawLine = rawLines[i];
    const match = rawLine.match(/^[ \t]*/);
    const leading = match ? match[0] : '';
    let indent = 0;
    for (const ch of leading) {
      if (ch === '\t') {
        tabIndentWarning = true;
        indent += 2;
      } else {
        indent += 1;
      }
    }
    const rest = rawLine.slice(leading.length);
    const trimmed = rest.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (trimmed === '---' || trimmed === '...') {
      if (lines.length === 0 && trimmed === '---') continue;
      if (trimmed === '...') break;
      continue;
    }
    const withoutComment = stripInlineComment(rest);
    if (!withoutComment.trim()) continue;
    lines.push({
      number: i + 1,
      indent,
      content: withoutComment,
      raw: rawLine,
    });
  }

  if (lines.length === 0) {
    return { data: {}, tabIndentWarning };
  }

  let idx = 0;

  function collectBlockScalar(header: string, parentIndent: number, headerLineNum: number): string {
    const style = header[0]; // '|' or '>'
    let chomp: 'clip' | 'strip' | 'keep' = 'clip';
    let explicitIndent = 0;
    for (let i = 1; i < header.length; i += 1) {
      const ch = header[i];
      if (ch === '-') chomp = 'strip';
      else if (ch === '+') chomp = 'keep';
      else if (ch >= '1' && ch <= '9') explicitIndent = Number(ch);
    }

    const startRawIndex = headerLineNum; // 0-based index of the next line in rawLines
    const blockRawLines: string[] = [];
    let baseIndent = explicitIndent > 0 ? parentIndent + explicitIndent : -1;

    let rawCursor = startRawIndex;
    while (rawCursor < rawLines.length) {
      const lineStr = rawLines[rawCursor];
      const stripped = lineStr.replace(/^\t+/, (tabs) => {
        tabIndentWarning = true;
        return '  '.repeat(tabs.length);
      });
      const spacesMatch = stripped.match(/^ */);
      const spaces = spacesMatch ? spacesMatch[0].length : 0;
      const isBlank = stripped.trim().length === 0;

      if (isBlank) {
        blockRawLines.push('');
        rawCursor += 1;
        continue;
      }

      if (baseIndent === -1) {
        if (spaces <= parentIndent) break;
        baseIndent = spaces;
      } else if (spaces < baseIndent) {
        break;
      }

      blockRawLines.push(stripped.slice(baseIndent));
      rawCursor += 1;
    }

    // Advance parsed lines index past any lines consumed by this block scalar.
    while (idx < lines.length && lines[idx].number <= rawCursor) {
      idx += 1;
    }

    // Trim trailing blank lines based on chomping indicator.
    let trailingBlanks = 0;
    while (
      blockRawLines.length > 0 &&
      blockRawLines[blockRawLines.length - 1] === ''
    ) {
      blockRawLines.pop();
      trailingBlanks += 1;
    }

    let result: string;
    if (style === '|') {
      result = blockRawLines.join('\n');
    } else {
      // Folded block scalar: single newlines between non-empty lines become spaces.
      const foldedParts: string[] = [];
      for (let i = 0; i < blockRawLines.length; i += 1) {
        const cur = blockRawLines[i];
        if (i === 0) {
          foldedParts.push(cur);
        } else {
          const prev = blockRawLines[i - 1];
          if (cur === '' || prev === '' || cur.startsWith(' ') || prev.startsWith(' ')) {
            foldedParts.push('\n' + cur);
          } else {
            foldedParts.push(' ' + cur);
          }
        }
      }
      result = foldedParts.join('');
    }

    if (blockRawLines.length === 0 && trailingBlanks === 0) {
      return '';
    }
    if (chomp === 'strip') return result;
    if (chomp === 'keep') return result + '\n' + '\n'.repeat(trailingBlanks);
    return result + '\n';
  }

  function consumeMultilineFlow(firstText: string, lineNum: number, depth: number): JsonValue {
    let buffer = firstText;
    while (!isBalancedFlow(buffer) && idx < lines.length) {
      buffer += ' ' + lines[idx].content.trim();
      idx += 1;
    }
    return parseFlowValue(buffer, lineNum, depth);
  }

  function parseNode(minIndent: number, depth: number): JsonValue {
    if (depth > MAX_DEPTH) {
      const ln = lines[idx]?.number ?? 1;
      throw new YamlSyntaxError(`Maximum nesting depth (${MAX_DEPTH}) exceeded`, ln, 1, 'max-depth');
    }
    if (idx >= lines.length) return null;
    const line = lines[idx];
    if (line.indent < minIndent) return null;

    if (line.content === '-' || line.content.startsWith('- ')) {
      return parseSequence(line.indent, depth);
    }

    if (line.content.startsWith('[') || line.content.startsWith('{')) {
      const first = line.content.trim();
      idx += 1;
      return consumeMultilineFlow(first, line.number, depth);
    }

    const colonIdx = findUnquotedColon(line.content);
    if (colonIdx !== -1) {
      return parseMapping(line.indent, depth);
    }

    idx += 1;
    return parseScalar(line.content, line.number);
  }

  function parseInlineMappingAfterDash(
    firstContent: string,
    dashIndent: number,
    entryIndent: number,
    lineNum: number,
    depth: number,
  ): JsonObject {
    const obj: JsonObject = {};
    const colonIdx = findUnquotedColon(firstContent);
    const key = parseKey(firstContent.slice(0, colonIdx), lineNum);
    const valPart = firstContent.slice(colonIdx + 1).trim();

    if (isBlockScalarHeader(valPart)) {
      obj[key] = collectBlockScalar(valPart, dashIndent, lineNum);
    } else if (valPart === '') {
      if (idx < lines.length && lines[idx].indent > dashIndent) {
        obj[key] = parseNode(lines[idx].indent, depth + 1);
      } else {
        obj[key] = null;
      }
    } else if (valPart.startsWith('[') || valPart.startsWith('{')) {
      obj[key] = consumeMultilineFlow(valPart, lineNum, depth + 1);
    } else {
      obj[key] = parseScalar(valPart, lineNum);
    }

    // Parse remaining sibling keys aligned with the first key after `- `.
    while (idx < lines.length) {
      const nextLine = lines[idx];
      if (nextLine.indent < entryIndent) break;
      if (nextLine.indent === dashIndent && (nextLine.content === '-' || nextLine.content.startsWith('- '))) {
        break;
      }
      if (nextLine.indent !== entryIndent) {
        if (nextLine.indent > entryIndent) {
          throw new YamlSyntaxError('Unexpected indentation in sequence mapping item', nextLine.number, nextLine.indent + 1);
        }
        break;
      }
      const nextColon = findUnquotedColon(nextLine.content);
      if (nextColon === -1) {
        throw new YamlSyntaxError(`Expected mapping key: value, got "${nextLine.content}"`, nextLine.number, nextLine.indent + 1);
      }
      const nextKey = parseKey(nextLine.content.slice(0, nextColon), nextLine.number);
      const nextVal = nextLine.content.slice(nextColon + 1).trim();
      idx += 1;

      if (isBlockScalarHeader(nextVal)) {
        obj[nextKey] = collectBlockScalar(nextVal, nextLine.indent, nextLine.number);
      } else if (nextVal === '') {
        if (idx < lines.length && lines[idx].indent > nextLine.indent) {
          obj[nextKey] = parseNode(lines[idx].indent, depth + 1);
        } else {
          obj[nextKey] = null;
        }
      } else if (nextVal.startsWith('[') || nextVal.startsWith('{')) {
        obj[nextKey] = consumeMultilineFlow(nextVal, nextLine.number, depth + 1);
      } else {
        obj[nextKey] = parseScalar(nextVal, nextLine.number);
      }
    }

    return obj;
  }

  function parseSequence(seqIndent: number, depth: number): JsonValue[] {
    if (depth > MAX_DEPTH) {
      const ln = lines[idx]?.number ?? 1;
      throw new YamlSyntaxError(`Maximum nesting depth (${MAX_DEPTH}) exceeded`, ln, 1, 'max-depth');
    }
    const items: JsonValue[] = [];
    while (idx < lines.length) {
      const line = lines[idx];
      if (line.indent < seqIndent) break;
      if (line.indent > seqIndent) {
        throw new YamlSyntaxError('Unexpected indentation in sequence', line.number, line.indent + 1);
      }
      if (!(line.content === '-' || line.content.startsWith('- '))) {
        break;
      }

      const afterDashRaw = line.content.slice(1);
      const spacesAfterDash = afterDashRaw.match(/^ */)?.[0].length ?? 0;
      const entryIndent = seqIndent + 1 + spacesAfterDash;
      const afterDash = afterDashRaw.trim();
      idx += 1;

      if (afterDash === '') {
        if (idx < lines.length && lines[idx].indent > seqIndent) {
          items.push(parseNode(lines[idx].indent, depth + 1));
        } else {
          items.push(null);
        }
        continue;
      }

      if (isBlockScalarHeader(afterDash)) {
        items.push(collectBlockScalar(afterDash, seqIndent, line.number));
        continue;
      }

      if (afterDash.startsWith('[') || afterDash.startsWith('{')) {
        items.push(consumeMultilineFlow(afterDash, line.number, depth + 1));
        continue;
      }

      if (afterDash === '-' || afterDash.startsWith('- ')) {
        // Nested compact sequence: `- - item`
        const nestedIndent = entryIndent;
        const synthetic: YamlLine = {
          number: line.number,
          indent: nestedIndent,
          content: afterDash,
          raw: line.raw,
        };
        lines.splice(idx, 0, synthetic);
        items.push(parseSequence(nestedIndent, depth + 1));
        continue;
      }

      const colonIdx = findUnquotedColon(afterDash);
      if (colonIdx !== -1) {
        items.push(parseInlineMappingAfterDash(afterDash, seqIndent, entryIndent, line.number, depth));
        continue;
      }

      items.push(parseScalar(afterDash, line.number));
    }
    return items;
  }

  function parseMapping(mapIndent: number, depth: number): JsonObject {
    if (depth > MAX_DEPTH) {
      const ln = lines[idx]?.number ?? 1;
      throw new YamlSyntaxError(`Maximum nesting depth (${MAX_DEPTH}) exceeded`, ln, 1, 'max-depth');
    }
    const obj: JsonObject = {};
    while (idx < lines.length) {
      const line = lines[idx];
      if (line.indent < mapIndent) break;
      if (line.indent > mapIndent) {
        throw new YamlSyntaxError('Unexpected indentation in mapping', line.number, line.indent + 1);
      }
      if (line.content === '-' || line.content.startsWith('- ')) {
        break;
      }

      const colonIdx = findUnquotedColon(line.content);
      if (colonIdx === -1) {
        throw new YamlSyntaxError(`Expected "key: value", got "${line.content}"`, line.number, line.indent + 1);
      }
      const key = parseKey(line.content.slice(0, colonIdx), line.number);
      const valPart = line.content.slice(colonIdx + 1).trim();
      idx += 1;

      if (isBlockScalarHeader(valPart)) {
        obj[key] = collectBlockScalar(valPart, mapIndent, line.number);
      } else if (valPart === '') {
        if (idx < lines.length && lines[idx].indent > mapIndent) {
          obj[key] = parseNode(lines[idx].indent, depth + 1);
        } else if (
          idx < lines.length &&
          lines[idx].indent === mapIndent &&
          (lines[idx].content === '-' || lines[idx].content.startsWith('- '))
        ) {
          // Common OpenAPI YAML style: sequence aligned directly with its parent key.
          obj[key] = parseSequence(mapIndent, depth + 1);
        } else {
          obj[key] = null;
        }
      } else if (valPart.startsWith('[') || valPart.startsWith('{')) {
        obj[key] = consumeMultilineFlow(valPart, line.number, depth + 1);
      } else {
        obj[key] = parseScalar(valPart, line.number);
      }
    }
    return obj;
  }

  const data = parseNode(lines[0].indent, 0);
  if (idx < lines.length) {
    throw new YamlSyntaxError(`Unexpected content: "${lines[idx].content}"`, lines[idx].number, lines[idx].indent + 1);
  }
  return { data, tabIndentWarning };
}

// ---------------------------------------------------------------------------
// Zero-dependency YAML Serializer (clean OpenAPI output)
// ---------------------------------------------------------------------------

const YAML_NEEDS_QUOTE_RE = /^$|^\s|\s$|^[-?:,[\]{}#&*!|>'"%@`]|:\s|:$|\s#|[\[\]{},]/;

function needsYamlQuotes(value: string, isKey: boolean): boolean {
  if (value === '') return true;
  if (value.includes('\n') || value.includes('\r')) return false; // handled via block scalar for values
  if (isKey) {
    if (value.startsWith('/') || value.includes('{') || value.includes('}')) return true;
    if (/^\d+(?:\.\d+)?$/.test(value)) return true;
  }
  const lower = value.toLowerCase();
  if (YAML_BOOL_WORDS.has(lower) || lower === 'null' || lower === '~') return true;
  if (YAML_INT_RE.test(value) || YAML_FLOAT_RE.test(value)) return true;
  if (YAML_NEEDS_QUOTE_RE.test(value)) return true;
  return false;
}

function formatYamlString(value: string, isKey: boolean): string {
  if (isKey) {
    if (needsYamlQuotes(value, true) || value.includes('\n') || value.includes('\r')) {
      return JSON.stringify(value);
    }
    return value;
  }
  if (needsYamlQuotes(value, false)) {
    // Prefer single quotes when clean and free of control chars / single quotes.
    if (!value.includes("'") && !value.includes('\n') && !value.includes('\r') && !value.includes('\t')) {
      return `'${value}'`;
    }
    return JSON.stringify(value);
  }
  return value;
}

export function stringifyYaml(
  value: JsonValue,
  options?: { indent?: 2 | 4; sortKeys?: boolean },
): string {
  const indentSize = options?.indent ?? 2;
  const padUnit = ' '.repeat(indentSize);
  const normalized = options?.sortKeys ? sortJsonKeys(value) : value;

  function emit(node: JsonValue, level: number): string {
    const pad = padUnit.repeat(level);

    if (node === null) return 'null';
    if (typeof node === 'boolean') return node ? 'true' : 'false';
    if (typeof node === 'number') return Number.isFinite(node) ? String(node) : 'null';
    if (typeof node === 'string') {
      if (node.includes('\n')) {
        const cleanLines = node.replace(/\r\n?/g, '\n');
        const hasTrailing = cleanLines.endsWith('\n');
        const body = hasTrailing ? cleanLines.slice(0, -1) : cleanLines;
        const header = hasTrailing ? '|' : '|-';
        const childPad = padUnit.repeat(level + 1);
        return (
          header +
          '\n' +
          body
            .split('\n')
            .map((line) => (line === '' ? '' : childPad + line))
            .join('\n')
        );
      }
      return formatYamlString(node, false);
    }

    if (Array.isArray(node)) {
      if (node.length === 0) return '[]';
      const lines: string[] = [];
      for (const item of node) {
        if (isObject(item) && Object.keys(item).length > 0) {
          const objLines = emitMappingLines(item, level + 1);
          const first = objLines[0].slice(padUnit.repeat(level + 1).length);
          const rest = objLines.slice(1);
          lines.push(`${pad}- ${first}`);
          for (const restLine of rest) {
            lines.push(restLine);
          }
        } else if (Array.isArray(item) && item.length > 0) {
          lines.push(`${pad}-`);
          lines.push(emit(item, level + 1));
        } else {
          lines.push(`${pad}- ${emit(item, level)}`);
        }
      }
      return lines.join('\n');
    }

    const keys = Object.keys(node);
    if (keys.length === 0) return '{}';
    return emitMappingLines(node, level).join('\n');
  }

  function emitMappingLines(obj: JsonObject, level: number): string[] {
    const pad = padUnit.repeat(level);
    const lines: string[] = [];
    for (const key of Object.keys(obj)) {
      const val = obj[key];
      const keyText = formatYamlString(key, true);
      if (isObject(val) && Object.keys(val).length > 0) {
        lines.push(`${pad}${keyText}:`);
        lines.push(...emitMappingLines(val, level + 1));
      } else if (Array.isArray(val) && val.length > 0) {
        lines.push(`${pad}${keyText}:`);
        lines.push(emit(val, level + 1));
      } else if (typeof val === 'string' && val.includes('\n')) {
        lines.push(`${pad}${keyText}: ${emit(val, level)}`);
      } else {
        lines.push(`${pad}${keyText}: ${emit(val, level)}`);
      }
    }
    return lines;
  }

  return emit(normalized, 0) + '\n';
}

export function stringifyJson(
  value: JsonValue,
  options?: { indent?: 2 | 4; minify?: boolean; sortKeys?: boolean },
): string {
  const normalized = options?.sortKeys ? sortJsonKeys(value) : value;
  if (options?.minify) return JSON.stringify(normalized);
  return JSON.stringify(normalized, null, options?.indent ?? 2);
}

// ---------------------------------------------------------------------------
// Parsing & Bidirectional Conversion Entry Points
// ---------------------------------------------------------------------------

function extractJsonErrorLocation(input: string, message: string): { line: number; col: number } {
  const posMatch = message.match(/position\s+(\d+)/i);
  if (!posMatch) return { line: 1, col: 1 };
  const pos = Number(posMatch[1]);
  let line = 1;
  let col = 1;
  for (let i = 0; i < Math.min(pos, input.length); i += 1) {
    if (input[i] === '\n') {
      line += 1;
      col = 1;
    } else {
      col += 1;
    }
  }
  return { line, col };
}

function measureDepth(value: JsonValue, depth = 0): number {
  if (depth > MAX_DEPTH) return depth;
  if (Array.isArray(value)) {
    let max = depth;
    for (const item of value) {
      max = Math.max(max, measureDepth(item, depth + 1));
      if (max > MAX_DEPTH) return max;
    }
    return max;
  }
  if (isObject(value)) {
    let max = depth;
    for (const k of Object.keys(value)) {
      max = Math.max(max, measureDepth(value[k], depth + 1));
      if (max > MAX_DEPTH) return max;
    }
    return max;
  }
  return depth;
}

export function parseSpecText(input: string): ParseSpecResult {
  const inputBytes = utf8ByteLength(input);
  if (inputBytes > MAX_INPUT_BYTES) {
    return makeParseError('limit', 'Input exceeds 2 MB limit.');
  }
  const trimmed = input.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return makeParseError('empty', 'Input is empty.');
  }

  const looksLikeJson = trimmed.startsWith('{') || trimmed.startsWith('[');
  if (looksLikeJson) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return makeParseError('not-object', 'Root OpenAPI document must be an object.');
      }
      const data = parsed as JsonObject;
      if (measureDepth(data) > MAX_DEPTH) {
        return makeParseError('max-depth', `Maximum nesting depth (${MAX_DEPTH}) exceeded.`);
      }
      return { ok: true, format: 'json', data, tabIndentWarning: false, inputBytes };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON';
      const loc = extractJsonErrorLocation(trimmed, msg);
      return makeParseError('parse', msg, loc.line, loc.col);
    }
  }

  try {
    const yamlParsed = parseYaml(input);
    if (!isObject(yamlParsed.data)) {
      return makeParseError('not-object', 'Root OpenAPI document must be an object.');
    }
    return {
      ok: true,
      format: 'yaml',
      data: yamlParsed.data,
      tabIndentWarning: yamlParsed.tabIndentWarning,
      inputBytes,
    };
  } catch (err) {
    if (err instanceof YamlSyntaxError) {
      return makeParseError(err.code, err.message, err.line, err.col);
    }
    const msg = err instanceof Error ? err.message : 'Invalid YAML';
    return makeParseError('parse', msg, 1, 1);
  }
}

export function convertFormat(
  input: string,
  target: 'yaml' | 'json',
  options?: { indent?: 2 | 4; minify?: boolean; sortKeys?: boolean },
): ConvertResult {
  const parsed = parseSpecText(input);
  if (!parsed.ok) return parsed;
  const output =
    target === 'yaml'
      ? stringifyYaml(parsed.data, { indent: options?.indent, sortKeys: options?.sortKeys })
      : stringifyJson(parsed.data, {
          indent: options?.indent,
          minify: options?.minify,
          sortKeys: options?.sortKeys,
        });
  return {
    ok: true,
    sourceFormat: parsed.format,
    targetFormat: target,
    output,
    inputBytes: parsed.inputBytes,
    outputBytes: utf8ByteLength(output),
    tabIndentWarning: parsed.tabIndentWarning,
  };
}

// ---------------------------------------------------------------------------
// $ref Resolver, Schema Tree Builder & Sample JSON Synthesizer
// ---------------------------------------------------------------------------

function unescapePointerSegment(segment: string): string {
  return segment.replaceAll('~1', '/').replaceAll('~0', '~');
}

export function resolveRef(root: JsonObject, ref: string): JsonValue | undefined {
  if (!ref.startsWith('#/')) return undefined;
  const segments = ref
    .slice(2)
    .split('/')
    .map((s) => unescapePointerSegment(decodeURIComponentSafe(s)));
  let current: JsonValue = root;
  for (const seg of segments) {
    if (Array.isArray(current)) {
      const i = Number(seg);
      if (!Number.isInteger(i) || i < 0 || i >= current.length) return undefined;
      current = current[i];
    } else if (isObject(current) && Object.prototype.hasOwnProperty.call(current, seg)) {
      current = current[seg];
    } else {
      return undefined;
    }
  }
  return current;
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function refDisplayName(ref: string): string {
  const parts = ref.split('/');
  return parts[parts.length - 1] || ref;
}

function schemaTypeLabel(root: JsonObject, schema: JsonObject | null, depth = 0): string {
  if (!schema || depth > 4) return 'any';
  if (typeof schema.$ref === 'string') {
    return refDisplayName(schema.$ref);
  }
  if (Array.isArray(schema.type)) {
    return schema.type.filter((t): t is string => typeof t === 'string').join(' | ') || 'any';
  }
  const typeStr = asString(schema.type);
  if (typeStr === 'array') {
    const items = isObject(schema.items) ? schema.items : null;
    return `array<${schemaTypeLabel(root, items, depth + 1)}>`;
  }
  if (typeStr) {
    const fmt = asString(schema.format);
    return fmt ? `${typeStr} (${fmt})` : typeStr;
  }
  if (Array.isArray(schema.enum) && schema.enum.length > 0) return 'enum';
  if (Array.isArray(schema.oneOf)) return 'oneOf';
  if (Array.isArray(schema.anyOf)) return 'anyOf';
  if (Array.isArray(schema.allOf)) return 'allOf';
  if (isObject(schema.properties)) return 'object';
  return 'object';
}

export function buildSchemaTree(
  root: JsonObject,
  schema: JsonObject,
  name: string,
  required = false,
  visited: Set<string> = new Set(),
  depth = 0,
): SchemaTreeNode {
  const ref = asString(schema.$ref);
  const baseNode: SchemaTreeNode = {
    name,
    required,
    typeLabel: schemaTypeLabel(root, schema),
    description: asString(schema.description),
    ref,
    circular: false,
    unresolved: false,
    format: asString(schema.format),
    enumValues: Array.isArray(schema.enum) ? schema.enum.map((v) => String(v)) : [],
    example: schema.example,
    defaultValue: schema.default,
    children: [],
  };

  if (depth >= MAX_REF_DEPTH) {
    baseNode.circular = true;
    return baseNode;
  }

  let effective = schema;
  let nextVisited = visited;

  if (ref) {
    if (visited.has(ref)) {
      baseNode.circular = true;
      baseNode.typeLabel = `${refDisplayName(ref)} (cycle)`;
      return baseNode;
    }
    const target = resolveRef(root, ref);
    if (!isObject(target)) {
      baseNode.unresolved = true;
      return baseNode;
    }
    effective = target;
    nextVisited = new Set(visited);
    nextVisited.add(ref);
    baseNode.typeLabel = refDisplayName(ref);
    if (!baseNode.description) baseNode.description = asString(target.description);
    if (!baseNode.format) baseNode.format = asString(target.format);
    if (baseNode.enumValues.length === 0 && Array.isArray(target.enum)) {
      baseNode.enumValues = target.enum.map((v) => String(v));
    }
    if (baseNode.example === undefined) baseNode.example = target.example;
    if (baseNode.defaultValue === undefined) baseNode.defaultValue = target.default;
  }

  const requiredSet = new Set<string>();
  if (Array.isArray(effective.required)) {
    for (const r of effective.required) {
      if (typeof r === 'string') requiredSet.add(r);
    }
  }

  if (isObject(effective.properties)) {
    for (const propName of Object.keys(effective.properties)) {
      const propVal = effective.properties[propName];
      if (isObject(propVal)) {
        baseNode.children.push(
          buildSchemaTree(root, propVal, propName, requiredSet.has(propName), nextVisited, depth + 1),
        );
      }
    }
  }

  if (effective.type === 'array' && isObject(effective.items)) {
    const itemTree = buildSchemaTree(root, effective.items, '[]', false, nextVisited, depth + 1);
    if (itemTree.children.length > 0 || itemTree.ref || itemTree.enumValues.length > 0) {
      baseNode.children.push(itemTree);
    }
  }

  for (const combiner of ['allOf', 'oneOf', 'anyOf'] as const) {
    const list = effective[combiner];
    if (!Array.isArray(list)) continue;
    if (combiner === 'allOf') {
      for (const part of list) {
        if (!isObject(part)) continue;
        const sub = buildSchemaTree(root, part, combiner, false, nextVisited, depth + 1);
        for (const child of sub.children) {
          baseNode.children.push(child);
        }
      }
    } else {
      list.forEach((part, index) => {
        if (!isObject(part)) return;
        baseNode.children.push(
          buildSchemaTree(root, part, `${combiner}[${index}]`, false, nextVisited, depth + 1),
        );
      });
    }
  }

  return baseNode;
}

export function synthesizeSample(
  root: JsonObject,
  schema: JsonObject | null,
  visited: Set<string> = new Set(),
  depth = 0,
): JsonValue {
  if (!schema || depth > 6) return null;

  if (schema.example !== undefined) return schema.example;
  if (Array.isArray(schema.examples) && schema.examples.length > 0) return schema.examples[0];
  if (schema.default !== undefined) return schema.default;

  if (typeof schema.$ref === 'string') {
    if (visited.has(schema.$ref)) return {};
    const target = resolveRef(root, schema.$ref);
    if (!isObject(target)) return {};
    const nextVisited = new Set(visited);
    nextVisited.add(schema.$ref);
    return synthesizeSample(root, target, nextVisited, depth + 1);
  }

  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    return schema.enum[0];
  }

  if (Array.isArray(schema.allOf) && schema.allOf.length > 0) {
    const merged: JsonObject = {};
    for (const part of schema.allOf) {
      if (!isObject(part)) continue;
      const sample = synthesizeSample(root, part, visited, depth + 1);
      if (isObject(sample)) {
        Object.assign(merged, sample);
      }
    }
    return merged;
  }

  for (const combiner of ['oneOf', 'anyOf'] as const) {
    const list = schema[combiner];
    if (Array.isArray(list) && list.length > 0 && isObject(list[0])) {
      return synthesizeSample(root, list[0], visited, depth + 1);
    }
  }

  const primaryType = Array.isArray(schema.type)
    ? asString(schema.type.find((t) => typeof t === 'string' && t !== 'null'))
    : asString(schema.type);

  if (primaryType === 'object' || (!primaryType && isObject(schema.properties))) {
    const obj: JsonObject = {};
    if (isObject(schema.properties)) {
      for (const prop of Object.keys(schema.properties)) {
        const propSchema = schema.properties[prop];
        if (isObject(propSchema)) {
          obj[prop] = synthesizeSample(root, propSchema, visited, depth + 1);
        }
      }
    }
    return obj;
  }

  if (primaryType === 'array') {
    if (isObject(schema.items)) {
      return [synthesizeSample(root, schema.items, visited, depth + 1)];
    }
    return [];
  }

  if (primaryType === 'boolean') return true;
  if (primaryType === 'integer') return 1;
  if (primaryType === 'number') return 1.5;
  if (primaryType === 'null') return null;

  const format = asString(schema.format);
  switch (format) {
    case 'uuid':
      return '550e8400-e29b-41d4-a716-446655440000';
    case 'date-time':
      return '2026-04-15T10:30:00Z';
    case 'date':
      return '2026-04-15';
    case 'email':
      return 'dev@taskflow.local';
    case 'uri':
    case 'url':
      return 'https://api.taskflow.local/v1/resource';
    default:
      return 'string';
  }
}

// ---------------------------------------------------------------------------
// OpenAPI 3.x & Swagger 2.0 Spec Normalizer + Linter
// ---------------------------------------------------------------------------

function detectVersion(root: JsonObject): { kind: SpecVersionKind; raw: string } {
  const openapi = asString(root.openapi);
  if (openapi.startsWith('3.1')) return { kind: 'openapi-3.1', raw: openapi };
  if (openapi.startsWith('3.0') || openapi.startsWith('3.')) {
    return { kind: 'openapi-3.0', raw: openapi };
  }
  const swagger = asString(root.swagger);
  if (swagger.startsWith('2.')) return { kind: 'swagger-2.0', raw: swagger };
  return { kind: 'unknown', raw: openapi || swagger || '' };
}

function collectRefs(value: JsonValue, out: Set<string>, seen: Set<JsonValue> = new Set()): void {
  if (value === null || typeof value !== 'object') return;
  if (seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) collectRefs(item, out, seen);
    return;
  }
  for (const key of Object.keys(value)) {
    if (key === '$ref' && typeof value[key] === 'string') {
      out.add(value[key]);
    } else {
      collectRefs(value[key], out, seen);
    }
  }
}

function collectReachableSchemaRefs(
  root: JsonObject,
  node: JsonValue,
  visited: Set<string>,
  schemaPrefix: string,
): void {
  const directRefs = new Set<string>();
  collectRefs(node, directRefs);
  for (const ref of directRefs) {
    if (visited.has(ref)) continue;
    visited.add(ref);
    if (ref.startsWith(schemaPrefix)) {
      const target = resolveRef(root, ref);
      if (target !== undefined) {
        collectReachableSchemaRefs(root, target, visited, schemaPrefix);
      }
    }
  }
}

function extractPathTemplates(path: string): string[] {
  const names: string[] = [];
  const re = /\{([^}]+)\}/g;
  let match = re.exec(path);
  while (match !== null) {
    names.push(match[1].trim());
    match = re.exec(path);
  }
  return names;
}

function parseParameterList(root: JsonObject, rawParams: JsonValue | undefined): ParsedParameter[] {
  if (!Array.isArray(rawParams)) return [];
  const parsed: ParsedParameter[] = [];
  for (const item of rawParams) {
    if (!isObject(item)) continue;
    let obj = item;
    if (typeof item.$ref === 'string') {
      const target = resolveRef(root, item.$ref);
      if (isObject(target)) obj = target;
    }
    const schema = isObject(obj.schema) ? obj.schema : null;
    const typeLabel = schema
      ? schemaTypeLabel(root, schema)
      : asString(obj.type) || 'string';
    const example =
      obj.example !== undefined
        ? obj.example
        : schema?.example !== undefined
          ? schema.example
          : undefined;
    parsed.push({
      name: asString(obj.name),
      location: asString(obj.in, 'query'),
      required: asBoolean(obj.required) || asString(obj.in) === 'path',
      deprecated: asBoolean(obj.deprecated),
      description: asString(obj.description),
      typeLabel,
      example,
      schema,
    });
  }
  return parsed;
}

function mergeParameters(pathParams: ParsedParameter[], opParams: ParsedParameter[]): ParsedParameter[] {
  const byKey = new Map<string, ParsedParameter>();
  for (const p of pathParams) byKey.set(`${p.location}:${p.name}`, p);
  for (const p of opParams) byKey.set(`${p.location}:${p.name}`, p);
  return Array.from(byKey.values());
}

export function parseOpenApiSpec(root: JsonObject): ParsedSpec {
  const { kind: versionKind, raw: versionRaw } = detectVersion(root);
  const info = isObject(root.info) ? root.info : {};
  const title = asString(info.title).trim();
  const apiVersion = asString(info.version).trim();
  const description = asString(info.description).trim();
  const contactName = isObject(info.contact) ? asString(info.contact.name).trim() : '';
  const licenseName = isObject(info.license) ? asString(info.license.name).trim() : '';

  // Servers (OpenAPI 3.x) or host/basePath (Swagger 2.0)
  const servers: Array<{ url: string; description: string }> = [];
  if (Array.isArray(root.servers)) {
    for (const s of root.servers) {
      if (isObject(s) && typeof s.url === 'string' && s.url.trim()) {
        servers.push({ url: s.url.trim(), description: asString(s.description).trim() });
      }
    }
  } else if (typeof root.host === 'string' && root.host.trim()) {
    const scheme =
      Array.isArray(root.schemes) && typeof root.schemes[0] === 'string'
        ? root.schemes[0]
        : 'https';
    const basePath = asString(root.basePath, '');
    servers.push({ url: `${scheme}://${root.host.trim()}${basePath}`, description: '' });
  }
  const primaryServerUrl = servers[0]?.url ?? '';

  // Security Schemes
  const components = isObject(root.components) ? root.components : {};
  const rawSecSchemes = isObject(components.securitySchemes)
    ? components.securitySchemes
    : isObject(root.securityDefinitions)
      ? root.securityDefinitions
      : {};
  const securitySchemeMap = new Map<string, ParsedSecurityScheme>();
  const securitySchemes: ParsedSecurityScheme[] = [];
  for (const name of Object.keys(rawSecSchemes)) {
    const raw = rawSecSchemes[name];
    if (!isObject(raw)) continue;
    const entry: ParsedSecurityScheme = {
      name,
      type: asString(raw.type, 'http'),
      scheme: asString(raw.scheme),
      bearerFormat: asString(raw.bearerFormat),
      inLocation: asString(raw.in),
      headerName: asString(raw.name),
      description: asString(raw.description),
    };
    securitySchemeMap.set(name, entry);
    securitySchemes.push(entry);
  }

  function resolveSecurityList(rawSec: JsonValue | undefined): ParsedSecurityRequirement[] {
    if (!Array.isArray(rawSec)) return [];
    const reqs: ParsedSecurityRequirement[] = [];
    for (const item of rawSec) {
      if (!isObject(item)) continue;
      for (const secName of Object.keys(item)) {
        const scopesRaw = item[secName];
        const scopes = Array.isArray(scopesRaw)
          ? scopesRaw.filter((s): s is string => typeof s === 'string')
          : [];
        const schemeDef = securitySchemeMap.get(secName);
        reqs.push({
          name: secName,
          type: schemeDef?.type ?? 'unknown',
          scheme: schemeDef?.scheme ?? '',
          inLocation: schemeDef?.inLocation ?? '',
          scopes,
        });
      }
    }
    return reqs;
  }

  const rootSecurity = resolveSecurityList(root.security);

  // Schemas catalog
  const schemaPrefix = isObject(components.schemas)
    ? '#/components/schemas/'
    : isObject(root.definitions)
      ? '#/definitions/'
      : '#/components/schemas/';
  const rawSchemas = isObject(components.schemas)
    ? components.schemas
    : isObject(root.definitions)
      ? root.definitions
      : {};

  // Endpoints & method counts
  const methodCounts: Record<HttpMethod, number> = {
    get: 0,
    post: 0,
    put: 0,
    patch: 0,
    delete: 0,
    head: 0,
    options: 0,
  };

  const tagDescriptions = new Map<string, string>();
  const tagCounts = new Map<string, number>();
  if (Array.isArray(root.tags)) {
    for (const t of root.tags) {
      if (isObject(t) && typeof t.name === 'string' && t.name.trim()) {
        const name = t.name.trim();
        tagDescriptions.set(name, asString(t.description).trim());
        tagCounts.set(name, 0);
      }
    }
  }

  const endpoints: ParsedEndpoint[] = [];
  const lint: LintIssue[] = [];
  const schemaUsageByEndpoints = new Map<string, Set<string>>();
  for (const schemaName of Object.keys(rawSchemas)) {
    schemaUsageByEndpoints.set(`${schemaPrefix}${schemaName}`, new Set());
  }
  const allReachableSchemaRefs = new Set<string>();

  const paths = isObject(root.paths) ? root.paths : {};
  for (const pathKey of Object.keys(paths)) {
    const pathItem = paths[pathKey];
    if (!isObject(pathItem)) continue;
    const pathLevelParams = parseParameterList(root, pathItem.parameters);
    const pathTemplateNames = extractPathTemplates(pathKey);

    for (const method of HTTP_METHODS) {
      const op = pathItem[method];
      if (!isObject(op)) continue;

      methodCounts[method] += 1;
      const endpointLabel = `${method.toUpperCase()} ${pathKey}`;
      const opId = asString(op.operationId).trim();
      const summary = asString(op.summary).trim();
      const opDescription = asString(op.description).trim();
      const deprecated = asBoolean(op.deprecated);

      const tags =
        Array.isArray(op.tags) && op.tags.length > 0
          ? op.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim())
          : ['default'];
      for (const tag of tags) {
        tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
      }

      const opParams = parseParameterList(root, op.parameters);
      const parameters = mergeParameters(pathLevelParams, opParams);

      // Swagger 2.0 body parameter fallback
      let requestBody: ParsedRequestBody | null = null;
      if (isObject(op.requestBody)) {
        let rbObj = op.requestBody;
        if (typeof rbObj.$ref === 'string') {
          const resolved = resolveRef(root, rbObj.$ref);
          if (isObject(resolved)) rbObj = resolved;
        }
        const contentTypes: ParsedMediaType[] = [];
        if (isObject(rbObj.content)) {
          for (const mediaType of Object.keys(rbObj.content)) {
            const mtObj = rbObj.content[mediaType];
            if (!isObject(mtObj)) continue;
            const schema = isObject(mtObj.schema) ? mtObj.schema : null;
            const ref = schema ? asString(schema.$ref) : '';
            const tree = schema ? buildSchemaTree(root, schema, 'body', asBoolean(rbObj.required)) : null;
            const sampleJson = schema
              ? JSON.stringify(synthesizeSample(root, schema), null, 2)
              : '';
            contentTypes.push({ mediaType, schema, ref, tree, sampleJson });
          }
        }
        requestBody = {
          required: asBoolean(rbObj.required),
          description: asString(rbObj.description),
          contentTypes,
        };
      } else {
        const bodyParam = parameters.find((p) => p.location === 'body' && p.schema);
        if (bodyParam && bodyParam.schema) {
          const mediaType =
            Array.isArray(op.consumes) && typeof op.consumes[0] === 'string'
              ? op.consumes[0]
              : 'application/json';
          requestBody = {
            required: bodyParam.required,
            description: bodyParam.description,
            contentTypes: [
              {
                mediaType,
                schema: bodyParam.schema,
                ref: asString(bodyParam.schema.$ref),
                tree: buildSchemaTree(root, bodyParam.schema, 'body', bodyParam.required),
                sampleJson: JSON.stringify(synthesizeSample(root, bodyParam.schema), null, 2),
              },
            ],
          };
        }
      }

      // Responses
      const responses: ParsedResponse[] = [];
      if (isObject(op.responses)) {
        for (const status of Object.keys(op.responses)) {
          const rawResp = op.responses[status];
          if (!isObject(rawResp)) continue;
          const respRef = asString(rawResp.$ref);
          let respObj = rawResp;
          if (respRef) {
            const target = resolveRef(root, respRef);
            if (isObject(target)) respObj = target;
          }
          const respDesc = asString(respObj.description).trim();
          const contentTypes: ParsedMediaType[] = [];

          if (isObject(respObj.content)) {
            for (const mediaType of Object.keys(respObj.content)) {
              const mtObj = respObj.content[mediaType];
              if (!isObject(mtObj)) continue;
              const schema = isObject(mtObj.schema) ? mtObj.schema : null;
              const ref = schema ? asString(schema.$ref) : '';
              const tree = schema ? buildSchemaTree(root, schema, 'response', false) : null;
              const sampleJson = schema
                ? JSON.stringify(synthesizeSample(root, schema), null, 2)
                : '';
              contentTypes.push({ mediaType, schema, ref, tree, sampleJson });
            }
          } else if (isObject(respObj.schema)) {
            // Swagger 2.0 response schema
            const mediaType =
              Array.isArray(op.produces) && typeof op.produces[0] === 'string'
                ? op.produces[0]
                : 'application/json';
            contentTypes.push({
              mediaType,
              schema: respObj.schema,
              ref: asString(respObj.schema.$ref),
              tree: buildSchemaTree(root, respObj.schema, 'response', false),
              sampleJson: JSON.stringify(synthesizeSample(root, respObj.schema), null, 2),
            });
          }

          if (!respDesc) {
            lint.push({
              code: 'missing-response-description',
              severity: 'warning',
              location: `${endpointLabel} → ${status}`,
              detail: status,
            });
          }

          responses.push({ status, description: respDesc, ref: respRef, contentTypes });
        }
      }

      const security =
        op.security !== undefined ? resolveSecurityList(op.security) : rootSecurity;

      // Track reachable schema references for this endpoint
      const endpointRefs = new Set<string>();
      collectReachableSchemaRefs(root, op, endpointRefs, schemaPrefix);
      for (const param of pathLevelParams) {
        if (param.schema) collectReachableSchemaRefs(root, param.schema, endpointRefs, schemaPrefix);
      }
      for (const ref of endpointRefs) {
        allReachableSchemaRefs.add(ref);
        const set = schemaUsageByEndpoints.get(ref);
        if (set) set.add(endpointLabel);
      }

      // Endpoint-level lint checks
      if (!opId) {
        lint.push({
          code: 'missing-operation-id',
          severity: 'warning',
          location: endpointLabel,
          detail: endpointLabel,
        });
      }
      if (!summary) {
        lint.push({
          code: 'missing-summary',
          severity: 'warning',
          location: endpointLabel,
          detail: endpointLabel,
        });
      }
      for (const tmplName of pathTemplateNames) {
        const declared = parameters.some(
          (p) => p.location === 'path' && p.name === tmplName,
        );
        if (!declared) {
          lint.push({
            code: 'missing-path-param',
            severity: 'error',
            location: endpointLabel,
            detail: tmplName,
          });
        }
      }
      if (deprecated) {
        lint.push({
          code: 'deprecated-endpoint',
          severity: 'info',
          location: endpointLabel,
          detail: opId || endpointLabel,
        });
      }

      endpoints.push({
        id: `${method}:${pathKey}`,
        method,
        path: pathKey,
        summary,
        description: opDescription,
        operationId: opId,
        tags,
        deprecated,
        security,
        parameters,
        requestBody,
        responses,
        baseUrl: primaryServerUrl,
      });
    }
  }

  // Document-level lint checks
  if (!title) {
    lint.unshift({
      code: 'missing-title',
      severity: 'error',
      location: 'info.title',
      detail: 'info.title',
    });
  }
  if (!apiVersion) {
    lint.unshift({
      code: 'missing-version',
      severity: 'error',
      location: 'info.version',
      detail: 'info.version',
    });
  }

  // Unresolved $ref check across the entire document
  const allDocRefs = new Set<string>();
  collectRefs(root, allDocRefs);
  for (const ref of allDocRefs) {
    if (ref.startsWith('#/') && resolveRef(root, ref) === undefined) {
      lint.push({
        code: 'unresolved-ref',
        severity: 'error',
        location: ref,
        detail: ref,
      });
    }
  }

  // Build schema catalog + unused schema lint check
  const schemas: ParsedSchemaEntry[] = [];
  for (const schemaName of Object.keys(rawSchemas)) {
    const raw = rawSchemas[schemaName];
    if (!isObject(raw)) continue;
    const ref = `${schemaPrefix}${schemaName}`;
    const tree = buildSchemaTree(root, raw, schemaName, false, new Set([ref]));
    const usedBy = Array.from(schemaUsageByEndpoints.get(ref) ?? []);
    if (!allReachableSchemaRefs.has(ref)) {
      lint.push({
        code: 'unused-schema',
        severity: 'warning',
        location: ref,
        detail: schemaName,
      });
    }
    const requiredCount = Array.isArray(raw.required) ? raw.required.length : 0;
    const propertyCount = isObject(raw.properties) ? Object.keys(raw.properties).length : 0;
    schemas.push({
      name: schemaName,
      ref,
      typeLabel: schemaTypeLabel(root, raw),
      description: asString(raw.description),
      requiredCount,
      propertyCount,
      tree,
      usedByEndpoints: usedBy,
      usedByCount: usedBy.length,
      raw,
    });
  }

  // Tags summary
  const tags: ParsedTag[] = [];
  for (const [name, count] of tagCounts.entries()) {
    tags.push({
      name,
      description: tagDescriptions.get(name) ?? '',
      count,
    });
  }

  // Health score & stats
  const errorCount = lint.filter((i) => i.severity === 'error').length;
  const warningCount = lint.filter((i) => i.severity === 'warning').length;
  const infoCount = lint.filter((i) => i.severity === 'info').length;
  const deprecatedCount = endpoints.filter((e) => e.deprecated).length;
  const rawScore = 100 - errorCount * 15 - warningCount * 7 - infoCount * 2;
  const healthScore = Math.max(0, Math.min(100, rawScore));

  return {
    versionKind,
    versionRaw,
    title,
    apiVersion,
    description,
    contactName,
    licenseName,
    servers,
    primaryServerUrl,
    tags,
    endpoints,
    schemas,
    securitySchemes,
    methodCounts,
    lint,
    stats: {
      endpointCount: endpoints.length,
      tagCount: tags.length,
      schemaCount: schemas.length,
      deprecatedCount,
      errorCount,
      warningCount,
      infoCount,
      healthScore,
    },
  };
}

// ---------------------------------------------------------------------------
// Code Snippet Generator (curl, fetch JS/TS, Python requests)
// ---------------------------------------------------------------------------

function sampleParamValue(param: ParsedParameter): string {
  if (param.example !== undefined && param.example !== null) {
    return String(param.example);
  }
  const schema = param.schema;
  if (schema) {
    if (Array.isArray(schema.enum) && schema.enum.length > 0) return String(schema.enum[0]);
    if (schema.default !== undefined && schema.default !== null) return String(schema.default);
    const t = asString(schema.type);
    if (t === 'integer') return '20';
    if (t === 'number') return '1.5';
    if (t === 'boolean') return 'true';
    if (schema.format === 'uuid') return '550e8400-e29b-41d4-a716-446655440000';
  }
  if (param.location === 'path') {
    if (param.name.toLowerCase().includes('id')) return 'tsk_01j9k8';
    return 'sample';
  }
  return 'value';
}

function escapeSingleQuoteShell(value: string): string {
  return value.replaceAll("'", "'\"'\"'");
}

export function generateSnippet(endpoint: ParsedEndpoint, lang: SnippetLang): string {
  const base = (endpoint.baseUrl || 'https://api.taskflow.local/v1').replace(/\/+$/, '');
  let resolvedPath = endpoint.path;
  for (const param of endpoint.parameters) {
    if (param.location === 'path') {
      resolvedPath = resolvedPath.replaceAll(
        `{${param.name}}`,
        encodeURIComponent(sampleParamValue(param)),
      );
    }
  }

  const queryParams = endpoint.parameters.filter((p) => p.location === 'query');
  const queryString =
    queryParams.length > 0
      ? '?' +
        queryParams
          .slice(0, 3)
          .map((p) => `${encodeURIComponent(p.name)}=${encodeURIComponent(sampleParamValue(p))}`)
          .join('&')
      : '';
  const fullUrl = `${base}${resolvedPath}${queryString}`;

  const headers: Array<[string, string]> = [];
  for (const sec of endpoint.security) {
    if (sec.type === 'http' && sec.scheme.toLowerCase() === 'bearer') {
      headers.push(['Authorization', 'Bearer YOUR_API_TOKEN']);
      break;
    }
    if (sec.type === 'apiKey' && sec.inLocation === 'header') {
      headers.push(['X-API-Key', 'YOUR_API_KEY']);
      break;
    }
  }

  const jsonBody =
    endpoint.requestBody?.contentTypes.find((c) => c.mediaType.includes('json')) ??
    endpoint.requestBody?.contentTypes[0];
  const hasBody = Boolean(jsonBody && jsonBody.sampleJson);
  if (hasBody && jsonBody) {
    headers.push(['Content-Type', jsonBody.mediaType || 'application/json']);
  }

  const methodUpper = endpoint.method.toUpperCase();

  if (lang === 'curl') {
    const lines = [`curl -X ${methodUpper} "${fullUrl}"`];
    for (const [k, v] of headers) {
      lines.push(`  -H "${k}: ${v}"`);
    }
    if (hasBody && jsonBody) {
      lines.push(`  -d '${escapeSingleQuoteShell(jsonBody.sampleJson)}'`);
    }
    return lines.join(' \\\n');
  }

  if (lang === 'fetch') {
    const lines: string[] = [];
    const options: string[] = [`  method: '${methodUpper}'`];
    if (headers.length > 0) {
      const headerBlock = headers.map(([k, v]) => `    '${k}': '${v}'`).join(',\n');
      options.push(`  headers: {\n${headerBlock},\n  }`);
    }
    if (hasBody && jsonBody) {
      options.push(`  body: JSON.stringify(${jsonBody.sampleJson.replace(/\n/g, '\n  ')})`);
    }
    lines.push(`const response = await fetch('${fullUrl}', {`);
    lines.push(options.join(',\n'));
    lines.push('});');
    lines.push('');
    lines.push('if (!response.ok) {');
    lines.push('  throw new Error(`HTTP ${response.status}`);');
    lines.push('}');
    lines.push('const data = await response.json();');
    lines.push('console.log(data);');
    return lines.join('\n');
  }

  // python requests
  const lines = ['import requests', ''];
  lines.push(`url = "${fullUrl}"`);
  if (headers.length > 0) {
    lines.push('headers = {');
    for (const [k, v] of headers) {
      lines.push(`    "${k}": "${v}",`);
    }
    lines.push('}');
  }
  if (hasBody && jsonBody) {
    const pyBody = jsonBody.sampleJson
      .replace(/\btrue\b/g, 'True')
      .replace(/\bfalse\b/g, 'False')
      .replace(/\bnull\b/g, 'None');
    lines.push(`payload = ${pyBody}`);
  }
  const callArgs = ['url'];
  if (headers.length > 0) callArgs.push('headers=headers');
  if (hasBody) callArgs.push('json=payload');
  lines.push('');
  lines.push(`response = requests.${endpoint.method}(${callArgs.join(', ')})`);
  lines.push('response.raise_for_status()');
  lines.push('print(response.json())');
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Built-in Sample Spec: TaskFlow API (OpenAPI 3.1.0)
// ---------------------------------------------------------------------------

export const SAMPLE_OPENAPI_SPEC: JsonObject = {
  openapi: '3.1.0',
  info: {
    title: 'TaskFlow API',
    version: '1.4.0',
    description:
      'Workspace task tracking and project coordination API with Bearer authentication and structured error payloads.',
    contact: {
      name: 'TaskFlow Platform Team',
    },
    license: {
      name: 'MIT',
    },
  },
  servers: [
    {
      url: 'https://api.taskflow.local/v1',
      description: 'Primary local gateway',
    },
    {
      url: 'https://staging.taskflow.local/v1',
      description: 'Staging environment',
    },
  ],
  tags: [
    { name: 'Tasks', description: 'Create, inspect, update, and remove workspace tasks.' },
    { name: 'Projects', description: 'Browse active and archived projects.' },
    { name: 'Users', description: 'Legacy directory search endpoints.' },
  ],
  security: [{ bearerAuth: [] }],
  paths: {
    '/tasks': {
      get: {
        tags: ['Tasks'],
        summary: 'List workspace tasks',
        description: 'Returns a paginated list of tasks filtered by status or project.',
        operationId: 'listTasks',
        parameters: [
          {
            name: 'status',
            in: 'query',
            required: false,
            description: 'Filter tasks by workflow status.',
            schema: {
              type: 'string',
              enum: ['todo', 'in_progress', 'done'],
            },
            example: 'in_progress',
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            description: 'Maximum items returned per page.',
            schema: {
              type: 'integer',
              minimum: 1,
              maximum: 100,
              default: 20,
            },
            example: 25,
          },
        ],
        responses: {
          '200': {
            description: 'Paginated list of matching tasks.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TaskListResponse' },
              },
            },
          },
          '400': {
            description: 'Invalid query parameter supplied.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
      post: {
        tags: ['Tasks'],
        summary: 'Create a new task',
        description: 'Adds a new task inside a project and optionally assigns it to a member.',
        operationId: 'createTask',
        requestBody: {
          required: true,
          description: 'Task payload to create.',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateTaskRequest' },
            },
          },
        },
        responses: {
          '201': {
            description: 'Task created successfully.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Task' },
              },
            },
          },
          '400': {
            description: 'Validation failed on the request body.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/tasks/{taskId}': {
      parameters: [
        {
          name: 'taskId',
          in: 'path',
          required: true,
          description: 'Unique identifier of the task.',
          schema: { type: 'string' },
          example: 'tsk_01j9k8',
        },
      ],
      get: {
        tags: ['Tasks'],
        summary: 'Get a task by ID',
        operationId: 'getTask',
        responses: {
          '200': {
            description: 'Full task record.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Task' },
              },
            },
          },
          '404': {
            description: 'Task not found.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
      patch: {
        tags: ['Tasks'],
        summary: 'Update task fields',
        operationId: 'updateTask',
        requestBody: {
          required: true,
          description: 'Fields to modify on the existing task.',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateTaskRequest' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Updated task record.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Task' },
              },
            },
          },
          '400': {
            description: 'Invalid update payload.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          '404': {
            description: 'Task not found.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
      delete: {
        tags: ['Tasks'],
        summary: 'Delete a task',
        operationId: 'deleteTask',
        responses: {
          '204': {
            description: 'Task permanently deleted.',
          },
          '404': {
            description: 'Task not found.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/projects': {
      get: {
        tags: ['Projects'],
        summary: 'List workspace projects',
        operationId: 'listProjects',
        parameters: [
          {
            name: 'archived',
            in: 'query',
            required: false,
            description: 'Include archived projects when true.',
            schema: { type: 'boolean', default: false },
          },
        ],
        responses: {
          '200': {
            description: 'Array of projects.',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/Project' },
                },
              },
            },
          },
        },
      },
    },
    '/users/legacy-search': {
      get: {
        tags: ['Users'],
        summary: 'Legacy user lookup',
        description: 'Deprecated endpoint retained temporarily for older clients. Migrate to the v2 directory filter.',
        deprecated: true,
        parameters: [
          {
            name: 'q',
            in: 'query',
            required: true,
            description: 'Email or display name query.',
            schema: { type: 'string' },
            example: 'minh',
          },
        ],
        responses: {
          '200': {
            description: 'Matching user summaries.',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/UserSummary' },
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Pass a signed JWT access token in the Authorization header.',
      },
    },
    schemas: {
      Task: {
        type: 'object',
        description: 'A tracked unit of work inside a project.',
        required: ['id', 'title', 'status', 'projectId'],
        properties: {
          id: { type: 'string', example: 'tsk_01j9k8' },
          title: { type: 'string', example: 'Ship OpenAPI viewer' },
          status: {
            type: 'string',
            enum: ['todo', 'in_progress', 'done'],
            example: 'in_progress',
          },
          priority: {
            type: 'string',
            enum: ['low', 'medium', 'high'],
            default: 'medium',
          },
          projectId: { type: 'string', example: 'prj_core' },
          dueDate: { type: 'string', format: 'date', example: '2026-05-01' },
          assignee: { $ref: '#/components/schemas/UserSummary' },
        },
      },
      CreateTaskRequest: {
        type: 'object',
        description: 'Payload required to create a new task.',
        required: ['title', 'projectId'],
        properties: {
          title: { type: 'string', example: 'Audit response schemas' },
          projectId: { type: 'string', example: 'prj_core' },
          priority: {
            type: 'string',
            enum: ['low', 'medium', 'high'],
            example: 'high',
          },
          dueDate: { type: 'string', format: 'date', example: '2026-05-01' },
        },
      },
      UpdateTaskRequest: {
        type: 'object',
        description: 'Partial update fields for an existing task.',
        properties: {
          title: { type: 'string', example: 'Audit all OpenAPI schemas' },
          status: {
            type: 'string',
            enum: ['todo', 'in_progress', 'done'],
            example: 'done',
          },
          priority: {
            type: 'string',
            enum: ['low', 'medium', 'high'],
            example: 'medium',
          },
        },
      },
      TaskListResponse: {
        type: 'object',
        description: 'Paginated container of task items.',
        required: ['items', 'total'],
        properties: {
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/Task' },
          },
          total: { type: 'integer', example: 42 },
          nextCursor: { type: 'string', example: 'cur_abc123' },
        },
      },
      Project: {
        type: 'object',
        description: 'Workspace project grouping related tasks.',
        required: ['id', 'name', 'archived'],
        properties: {
          id: { type: 'string', example: 'prj_core' },
          name: { type: 'string', example: 'Core Platform' },
          archived: { type: 'boolean', example: false },
          owner: { $ref: '#/components/schemas/UserSummary' },
        },
      },
      UserSummary: {
        type: 'object',
        description: 'Lightweight user reference embedded in tasks and projects.',
        required: ['id', 'name', 'email'],
        properties: {
          id: { type: 'string', example: 'usr_minh' },
          name: { type: 'string', example: 'Minh Nguyen' },
          email: { type: 'string', format: 'email', example: 'minh@taskflow.local' },
        },
      },
      ErrorResponse: {
        type: 'object',
        description: 'Standard API error envelope.',
        required: ['code', 'message'],
        properties: {
          code: { type: 'string', example: 'VALIDATION_ERROR' },
          message: { type: 'string', example: 'Task title must not be empty.' },
          requestId: { type: 'string', example: 'req_9821f' },
        },
      },
    },
  },
};

export const SAMPLE_OPENAPI_YAML = stringifyYaml(SAMPLE_OPENAPI_SPEC, { indent: 2 });
export const SAMPLE_OPENAPI_JSON = stringifyJson(SAMPLE_OPENAPI_SPEC, { indent: 2 });
