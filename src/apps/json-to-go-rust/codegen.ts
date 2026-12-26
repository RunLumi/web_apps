export type TargetLang = 'go' | 'rust';

export type CodegenOptions = {
  target: TargetLang;
  rootName: string;
  omitEmpty: boolean;
  pubFields: boolean;
  inlineNested: boolean;
  useAny: boolean;
};

export type CodegenErrorCode = 'empty' | 'tooLarge' | 'maxDepth' | 'invalidJson';

export type CodegenStats = {
  structCount: number;
  fieldCount: number;
  nullableCount: number;
  optionalCount: number;
};

export type CodegenResult =
  | {
      ok: true;
      code: string;
      fileName: string;
      stats: CodegenStats;
    }
  | {
      ok: false;
      error: CodegenErrorCode;
      line?: number;
      column?: number;
      detail?: string;
    };

export type FormatResult =
  | { ok: true; code: string }
  | { ok: false; error: CodegenErrorCode; line?: number; column?: number; detail?: string };

export const MAX_JSON_BYTES = 500 * 1024;
export const MAX_JSON_DEPTH = 32;

export const DEFAULT_OPTIONS: CodegenOptions = {
  target: 'go',
  rootName: 'UserResponse',
  omitEmpty: true,
  pubFields: true,
  inlineNested: false,
  useAny: true,
};

export const DEFAULT_JSON = `{
  "id": 42,
  "user_name": "linh_nguyen",
  "api_url": "https://api.example.com/v1/users/42",
  "is_active": true,
  "balance": 124.5,
  "address": {
    "city": "Hanoi",
    "zip_code": "100000"
  },
  "posts": [
    {
      "id": 101,
      "title": "Getting started with Go structs",
      "summary": "Quick guide to mapping JSON payloads."
    },
    {
      "id": 102,
      "title": "Using Serde in Rust",
      "summary": null
    }
  ]
}`;

type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonObject | JsonArray;
type JsonObject = { [key: string]: JsonValue };
type JsonArray = JsonValue[];

type TypeNode =
  | { kind: 'any' }
  | { kind: 'string' }
  | { kind: 'int' }
  | { kind: 'float' }
  | { kind: 'bool' }
  | { kind: 'null' }
  | { kind: 'array'; element: TypeNode }
  | { kind: 'object'; fields: FieldShape[]; nameHint: string }
  | { kind: 'nullable'; inner: TypeNode };

type FieldShape = {
  key: string;
  type: TypeNode;
  optional: boolean;
  nullable: boolean;
};

type ParseResult =
  | { ok: true; value: JsonValue }
  | { ok: false; error: CodegenErrorCode; line?: number; column?: number; detail?: string };

const GO_INITIALISMS: Readonly<Record<string, string>> = {
  acl: 'ACL',
  api: 'API',
  ascii: 'ASCII',
  cpu: 'CPU',
  css: 'CSS',
  dns: 'DNS',
  eof: 'EOF',
  gid: 'GID',
  guid: 'GUID',
  html: 'HTML',
  http: 'HTTP',
  https: 'HTTPS',
  id: 'ID',
  ip: 'IP',
  json: 'JSON',
  lhs: 'LHS',
  qps: 'QPS',
  ram: 'RAM',
  rhs: 'RHS',
  rpc: 'RPC',
  sla: 'SLA',
  smtp: 'SMTP',
  sql: 'SQL',
  ssh: 'SSH',
  tcp: 'TCP',
  tls: 'TLS',
  ttl: 'TTL',
  udp: 'UDP',
  ui: 'UI',
  uid: 'UID',
  uri: 'URI',
  url: 'URL',
  utf8: 'UTF8',
  uuid: 'UUID',
  vm: 'VM',
  xml: 'XML',
  xmpp: 'XMPP',
  xsrf: 'XSRF',
  xss: 'XSS',
};

const RUST_RAW_KEYWORDS: ReadonlySet<string> = new Set([
  'as',
  'async',
  'await',
  'break',
  'const',
  'continue',
  'dyn',
  'else',
  'enum',
  'extern',
  'false',
  'fn',
  'for',
  'if',
  'impl',
  'in',
  'let',
  'loop',
  'match',
  'mod',
  'move',
  'mut',
  'pub',
  'ref',
  'return',
  'static',
  'struct',
  'trait',
  'true',
  'type',
  'unsafe',
  'use',
  'where',
  'while',
  'abstract',
  'become',
  'box',
  'do',
  'final',
  'macro',
  'override',
  'priv',
  'try',
  'typeof',
  'unsized',
  'virtual',
  'yield',
  'gen',
]);

// A generated struct with one of these names would not compile, or would shadow the
// std type or serde derive that the generated code itself uses.
const RUST_RESERVED_TYPE_NAMES = ['Self', 'String', 'Vec', 'Option', 'Serialize', 'Deserialize'];

const RUST_STRICT_KEYWORDS: ReadonlySet<string> = new Set(['self', 'super', 'crate', 'Self']);

const textEncoder = new TextEncoder();

function byteLength(input: string): number {
  return textEncoder.encode(input).byteLength;
}

function offsetToLineCol(source: string, offset: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, source.length));
  let line = 1;
  let lastNewline = -1;
  for (let i = 0; i < clamped; i++) {
    if (source.charCodeAt(i) === 10) {
      line++;
      lastNewline = i;
    }
  }
  return { line, column: clamped - lastNewline };
}

function extractLocation(
  source: string,
  message: string,
): { line?: number; column?: number } {
  const lineColMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(message);
  if (lineColMatch) {
    return {
      line: Number(lineColMatch[1]),
      column: Number(lineColMatch[2]),
    };
  }
  const posMatch = /position\s+(\d+)/i.exec(message);
  if (posMatch) {
    return offsetToLineCol(source, Number(posMatch[1]));
  }
  return {};
}

function measureDepth(value: JsonValue): number {
  let maxDepth = 0;
  const stack: Array<{ node: JsonValue; depth: number }> = [{ node: value, depth: 0 }];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current.depth > maxDepth) {
      maxDepth = current.depth;
    }
    if (maxDepth > MAX_JSON_DEPTH) {
      return maxDepth;
    }
    const { node, depth } = current;
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        const item = node[i];
        if (item !== null && typeof item === 'object') {
          stack.push({ node: item, depth: depth + 1 });
        }
      }
    } else if (node !== null && typeof node === 'object') {
      const keys = Object.keys(node);
      for (let i = 0; i < keys.length; i++) {
        const child = node[keys[i]];
        if (child !== null && typeof child === 'object') {
          stack.push({ node: child, depth: depth + 1 });
        }
      }
    }
  }

  return maxDepth;
}

function parseJsonSafely(input: string): ParseResult {
  if (!input.trim()) {
    return { ok: false, error: 'empty' };
  }
  if (byteLength(input) > MAX_JSON_BYTES) {
    return { ok: false, error: 'tooLarge' };
  }

  let parsed: JsonValue;
  try {
    parsed = JSON.parse(input) as JsonValue;
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    const { line, column } = extractLocation(input, detail);
    return { ok: false, error: 'invalidJson', line, column, detail };
  }

  if (measureDepth(parsed) > MAX_JSON_DEPTH) {
    return { ok: false, error: 'maxDepth' };
  }

  return { ok: true, value: parsed };
}

export function formatJsonInput(input: string): FormatResult {
  const parsed = parseJsonSafely(input);
  if (!parsed.ok) {
    return parsed;
  }
  return { ok: true, code: JSON.stringify(parsed.value, null, 2) };
}

function splitWords(raw: string): string[] {
  const cleaned = raw
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim();
  if (!cleaned) return [];
  return cleaned.split(/\s+/);
}

function toGoIdentifier(raw: string, fallback: string): string {
  const words = splitWords(raw);
  if (words.length === 0) return fallback;

  const converted = words
    .map((word) => {
      const lower = word.toLowerCase();
      if (Object.hasOwn(GO_INITIALISMS, lower)) {
        return GO_INITIALISMS[lower];
      }
      if (lower.length > 2 && lower.endsWith('s')) {
        const stem = lower.slice(0, -1);
        if (Object.hasOwn(GO_INITIALISMS, stem)) {
          return `${GO_INITIALISMS[stem]}s`;
        }
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join('');

  if (!converted) return fallback;
  return /^[0-9]/.test(converted) ? `Field${converted}` : converted;
}

function toSnakeCase(raw: string): string {
  const words = splitWords(raw);
  if (words.length === 0) return 'field';
  const joined = words.map((w) => w.toLowerCase()).join('_');
  if (!joined) return 'field';
  return /^[0-9]/.test(joined) ? `field_${joined}` : joined;
}

function singularize(name: string): string {
  if (/ies$/i.test(name) && name.length > 3) {
    return `${name.slice(0, -3)}y`;
  }
  if (/(ches|shes|xes|zes|sses)$/i.test(name) && name.length > 4) {
    return name.slice(0, -2);
  }
  if (/s$/i.test(name) && !/(ss|us|is)$/i.test(name) && name.length > 2) {
    return name.slice(0, -1);
  }
  return name;
}

function sanitizeRootName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'Root';
  return toGoIdentifier(trimmed, 'Root');
}

function makeFileName(rootName: string, target: TargetLang): string {
  const base = toSnakeCase(rootName).replace(/^field_/, '') || 'schema';
  const ext = target === 'go' ? 'go' : 'rs';
  return `${base}.${ext}`;
}

function escapeGoString(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
}

function escapeRustString(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
}

// encoding/json reads a field's name from the text of its tag before the first comma, and it
// uses that name only when every character is a letter or digit (Unicode L or Nd), a space, or
// one of the punctuation marks below. Any other name is ignored, and the field silently maps to
// its Go name instead of the key. The tag is also written inside a backtick raw string, which
// cannot hold a backtick.
const GO_JSON_TAG_PUNCTUATION = '!#$%&()*+-./:;<=>?@[]^_{|}~ ';
const LETTER_OR_DIGIT = /^[\p{L}\p{Nd}]$/u;

// Returns why a Go json tag cannot name this JSON key, or null when it can.
function goJsonTagProblem(key: string): string | null {
  if (key === '') return 'is empty, and a Go json tag cannot name an empty key';
  if (key.includes(',')) return 'contains a comma, which ends the name in a Go json tag';
  for (const ch of key) {
    if (!GO_JSON_TAG_PUNCTUATION.includes(ch) && !LETTER_OR_DIGIT.test(ch)) {
      return 'has characters that a Go json tag cannot hold';
    }
  }
  return null;
}

// Writes a JSON key as a double-quoted Go comment. Control and invisible characters are escaped,
// so the comment stays readable and cannot break the source file.
function quoteForGoComment(key: string): string {
  return JSON.stringify(key).replace(/[\p{C}\p{Zl}\p{Zp}]/gu, (ch) => {
    const cp = ch.codePointAt(0) ?? 0;
    const hex = cp.toString(16).toUpperCase();
    return cp > 0xffff ? `\\U${hex.padStart(8, '0')}` : `\\u${hex.padStart(4, '0')}`;
  });
}

// One Go struct field line. `note` is a comment line written above the field, or null.
type GoFieldRow = { fieldName: string; typeStr: string; tag: string; note: string | null };

// Only an inline struct or array of structs makes a type span lines; such a field has no type column.
function isMultiLine(typeStr: string): boolean {
  return typeStr.includes('\n');
}

function isPlainObject(value: JsonValue): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function unwrapNullable(node: TypeNode): { inner: TypeNode; nullable: boolean } {
  if (node.kind === 'nullable') {
    return { inner: node.inner, nullable: true };
  }
  if (node.kind === 'null') {
    return { inner: { kind: 'any' }, nullable: true };
  }
  return { inner: node, nullable: false };
}

function mergeTypes(a: TypeNode, b: TypeNode): TypeNode {
  if (a.kind === 'null' && b.kind === 'null') return { kind: 'null' };
  if (a.kind === 'null') {
    const u = unwrapNullable(b);
    return { kind: 'nullable', inner: u.inner };
  }
  if (b.kind === 'null') {
    const u = unwrapNullable(a);
    return { kind: 'nullable', inner: u.inner };
  }

  const ua = unwrapNullable(a);
  const ub = unwrapNullable(b);
  const isNullable = ua.nullable || ub.nullable;
  const merged = mergeNonNullTypes(ua.inner, ub.inner);
  if (merged.kind === 'any') {
    return { kind: 'any' };
  }
  return isNullable ? { kind: 'nullable', inner: merged } : merged;
}

function mergeNonNullTypes(a: TypeNode, b: TypeNode): TypeNode {
  if (a.kind === 'any' || b.kind === 'any') return { kind: 'any' };
  if (a.kind === b.kind) {
    if (a.kind === 'array' && b.kind === 'array') {
      return { kind: 'array', element: mergeTypes(a.element, b.element) };
    }
    if (a.kind === 'object' && b.kind === 'object') {
      return mergeObjectShapes(a, b);
    }
    return a;
  }
  if ((a.kind === 'int' && b.kind === 'float') || (a.kind === 'float' && b.kind === 'int')) {
    return { kind: 'float' };
  }
  return { kind: 'any' };
}

function mergeObjectShapes(
  a: Extract<TypeNode, { kind: 'object' }>,
  b: Extract<TypeNode, { kind: 'object' }>,
): Extract<TypeNode, { kind: 'object' }> {
  const mapA = new Map(a.fields.map((f) => [f.key, f]));
  const mapB = new Map(b.fields.map((f) => [f.key, f]));
  const order: string[] = [];
  for (const f of a.fields) order.push(f.key);
  for (const f of b.fields) {
    if (!mapA.has(f.key)) order.push(f.key);
  }

  const fields: FieldShape[] = order.map((key) => {
    const fa = mapA.get(key);
    const fb = mapB.get(key);
    if (fa && fb) {
      const merged = mergeTypes(fa.type, fb.type);
      return {
        key,
        type: unwrapNullable(merged).inner,
        optional: fa.optional || fb.optional,
        nullable: fa.nullable || fb.nullable || merged.kind === 'nullable' || merged.kind === 'null',
      };
    }
    const existing = fa ?? fb!;
    return {
      key,
      type: existing.type,
      optional: true,
      nullable: existing.nullable,
    };
  });

  return {
    kind: 'object',
    nameHint: a.nameHint || b.nameHint,
    fields,
  };
}

function inferType(value: JsonValue, nameHint: string): TypeNode {
  if (value === null) return { kind: 'null' };
  if (typeof value === 'boolean') return { kind: 'bool' };
  if (typeof value === 'string') return { kind: 'string' };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { kind: 'int' } : { kind: 'float' };
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return { kind: 'array', element: { kind: 'any' } };
    }
    const itemHint = singularize(nameHint);
    const allObjects = value.every((item) => isPlainObject(item));
    if (allObjects) {
      const shape = inferMergedObjectArray(value as JsonObject[], itemHint);
      return { kind: 'array', element: shape };
    }
    let element = inferType(value[0], itemHint);
    for (let i = 1; i < value.length; i++) {
      element = mergeTypes(element, inferType(value[i], itemHint));
    }
    return { kind: 'array', element };
  }
  return inferObject(value, nameHint);
}

function inferObject(obj: JsonObject, nameHint: string): Extract<TypeNode, { kind: 'object' }> {
  const keys = Object.keys(obj);
  const fields: FieldShape[] = keys.map((key) => {
    const rawVal = obj[key];
    const childHint = toGoIdentifier(key, 'Field');
    if (rawVal === null) {
      return { key, type: { kind: 'null' }, optional: false, nullable: true };
    }
    const inferred = inferType(rawVal, childHint);
    const unwrapped = unwrapNullable(inferred);
    return {
      key,
      type: unwrapped.inner,
      optional: false,
      nullable: unwrapped.nullable,
    };
  });
  return { kind: 'object', fields, nameHint };
}

function inferMergedObjectArray(
  items: JsonObject[],
  nameHint: string,
): Extract<TypeNode, { kind: 'object' }> {
  const keyOrder: string[] = [];
  const keySeen = new Set<string>();
  const keyPresence = new Map<string, number>();
  const keyTypes = new Map<string, TypeNode>();
  const keyNullable = new Map<string, boolean>();

  for (const item of items) {
    const keys = Object.keys(item);
    for (const key of keys) {
      if (!keySeen.has(key)) {
        keySeen.add(key);
        keyOrder.push(key);
        keyPresence.set(key, 0);
        keyNullable.set(key, false);
      }
      keyPresence.set(key, (keyPresence.get(key) ?? 0) + 1);

      const rawVal = item[key];
      const childHint = toGoIdentifier(key, 'Field');
      if (rawVal === null) {
        keyNullable.set(key, true);
        if (!keyTypes.has(key)) {
          keyTypes.set(key, { kind: 'null' });
        }
      } else {
        const inferred = inferType(rawVal, childHint);
        const unwrapped = unwrapNullable(inferred);
        if (unwrapped.nullable) {
          keyNullable.set(key, true);
        }
        const prev = keyTypes.get(key);
        if (!prev || prev.kind === 'null') {
          keyTypes.set(key, unwrapped.inner);
        } else {
          const merged = mergeTypes(prev, unwrapped.inner);
          const mergedUnwrapped = unwrapNullable(merged);
          if (mergedUnwrapped.nullable) {
            keyNullable.set(key, true);
          }
          keyTypes.set(key, mergedUnwrapped.inner);
        }
      }
    }
  }

  const fields: FieldShape[] = keyOrder.map((key) => ({
    key,
    type: keyTypes.get(key) ?? { kind: 'any' },
    optional: (keyPresence.get(key) ?? 0) < items.length,
    nullable: keyNullable.get(key) ?? false,
  }));

  return { kind: 'object', fields, nameHint };
}

class NameRegistry {
  private readonly used: Set<string>;

  constructor(reserved: readonly string[] = []) {
    this.used = new Set(reserved);
  }

  reserve(preferred: string, fallback = 'Type'): string {
    const base = toGoIdentifier(preferred, fallback);
    if (!this.used.has(base)) {
      this.used.add(base);
      return base;
    }
    let suffix = 2;
    while (this.used.has(`${base}${suffix}`)) {
      suffix++;
    }
    const candidate = `${base}${suffix}`;
    this.used.add(candidate);
    return candidate;
  }
}

function uniqueFieldName(used: Set<string>, base: string, separator = ''): string {
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let suffix = 2;
  while (used.has(`${base}${separator}${suffix}`)) {
    suffix++;
  }
  const next = `${base}${separator}${suffix}`;
  used.add(next);
  return next;
}

function renderGo(
  rootType: TypeNode,
  rootName: string,
  options: CodegenOptions,
): { code: string; stats: CodegenStats } {
  const anyType = options.useAny ? 'any' : 'interface{}';
  const registry = new NameRegistry();
  const declarations: string[] = [];
  const stats: CodegenStats = {
    structCount: 0,
    fieldCount: 0,
    nullableCount: 0,
    optionalCount: 0,
  };

  const renderStructBody = (
    fields: FieldShape[],
    indent: string,
  ): string => {
    if (fields.length === 0) {
      return '{}';
    }
    const usedNames = new Set<string>();
    const rows = fields.map((field): GoFieldRow => {
      stats.fieldCount++;
      if (field.nullable) stats.nullableCount++;
      if (field.optional) stats.optionalCount++;

      const rawName = toGoIdentifier(field.key, 'Field');
      const fieldName = uniqueFieldName(usedNames, rawName);
      let typeStr = renderType(field.type, fieldName, indent + '\t');

      const shouldPointer = field.nullable || field.optional;
      if (shouldPointer && canGoPointer(field.type, typeStr, anyType)) {
        typeStr = `*${typeStr}`;
      }

      // A tag that cannot name the key would change the mapping without any error, so the field
      // is left unmapped and its comment says why.
      const problem = goJsonTagProblem(field.key);
      if (problem !== null) {
        return {
          fieldName,
          typeStr,
          tag: '`json:"-"`',
          note: `// Not mapped: JSON key ${quoteForGoComment(field.key)} ${problem}; json:"-" skips this field.`,
        };
      }

      const tagValue = options.omitEmpty
        ? `${escapeGoString(field.key)},omitempty`
        : // A bare "-" tag means "skip this field"; "-," maps the key named "-".
          escapeGoString(field.key === '-' ? '-,' : field.key);
      return { fieldName, typeStr, tag: `\`json:"${tagValue}"\``, note: null };
    });

    // gofmt aligns the names and types of consecutive fields, and a comment line ends that alignment.
    // A field whose type spans lines (an inline struct) has no type column, so its type is not padded,
    // and the field after it starts a new alignment group: the group ends with that field.
    const lines: string[] = [];
    let group: GoFieldRow[] = [];
    const flushGroup = (): void => {
      if (group.length === 0) return;
      const single = group.filter((r) => !isMultiLine(r.typeStr));
      const maxName = Math.max(...group.map((r) => r.fieldName.length));
      const maxType = Math.max(0, ...single.map((r) => r.typeStr.length));
      for (const r of group) {
        const type = isMultiLine(r.typeStr) ? r.typeStr : r.typeStr.padEnd(maxType);
        lines.push(`${indent}\t${r.fieldName.padEnd(maxName)} ${type} ${r.tag}`);
      }
      group = [];
    };
    for (const r of rows) {
      if (r.note !== null) {
        flushGroup();
        lines.push(`${indent}\t${r.note}`);
      }
      group.push(r);
      if (isMultiLine(r.typeStr)) {
        flushGroup();
      }
    }
    flushGroup();
    return `{\n${lines.join('\n')}\n${indent}}`;
  };

  const canGoPointer = (node: TypeNode, rendered: string, currentAny: string): boolean => {
    if (node.kind === 'null' || node.kind === 'any') return false;
    if (rendered === currentAny || rendered.startsWith('[]') || rendered.startsWith('*')) {
      return false;
    }
    return true;
  };

  const renderType = (node: TypeNode, hint: string, indent: string): string => {
    switch (node.kind) {
      case 'any':
      case 'null':
        return anyType;
      case 'string':
        return 'string';
      case 'int':
        return 'int64';
      case 'float':
        return 'float64';
      case 'bool':
        return 'bool';
      case 'nullable': {
        const inner = renderType(node.inner, hint, indent);
        return canGoPointer(node.inner, inner, anyType) ? `*${inner}` : inner;
      }
      case 'array': {
        const elemHint = singularize(hint);
        return `[]${renderType(node.element, elemHint, indent)}`;
      }
      case 'object': {
        if (options.inlineNested) {
          stats.structCount++;
          return `struct ${renderStructBody(node.fields, indent)}`;
        }
        const structName = registry.reserve(node.nameHint || hint, 'SubStruct');
        stats.structCount++;
        const body = renderStructBody(node.fields, '');
        declarations.push(`type ${structName} struct ${body}`);
        return structName;
      }
    }
  };

  const resolvedRoot = registry.reserve(rootName, 'Root');

  if (rootType.kind === 'object') {
    stats.structCount++;
    const body = renderStructBody(rootType.fields, '');
    declarations.unshift(`type ${resolvedRoot} struct ${body}`);
  } else {
    const typeExpr = renderType(rootType, resolvedRoot, '');
    declarations.unshift(`type ${resolvedRoot} ${typeExpr}`);
  }

  return {
    code: declarations.join('\n\n'),
    stats,
  };
}

function formatRustFieldIdent(
  rawKey: string,
  used: Set<string>,
): { ident: string; needsRename: boolean } {
  const snake = toSnakeCase(rawKey);

  if (RUST_STRICT_KEYWORDS.has(snake)) {
    const ident = uniqueFieldName(used, `${snake}_`, '_');
    return { ident, needsRename: true };
  }

  const baseIdent = uniqueFieldName(used, snake, '_');
  const needsRename = rawKey !== baseIdent;

  if (RUST_RAW_KEYWORDS.has(baseIdent)) {
    return { ident: `r#${baseIdent}`, needsRename };
  }
  return { ident: baseIdent, needsRename };
}

function renderRust(
  rootType: TypeNode,
  rootName: string,
  options: CodegenOptions,
): { code: string; stats: CodegenStats } {
  const registry = new NameRegistry(RUST_RESERVED_TYPE_NAMES);
  const declarations: string[] = [];
  const vis = options.pubFields ? 'pub ' : '';
  const derive = '#[derive(Debug, Clone, Serialize, Deserialize)]';
  const stats: CodegenStats = {
    structCount: 0,
    fieldCount: 0,
    nullableCount: 0,
    optionalCount: 0,
  };

  const renderStructDecl = (
    name: string,
    fields: FieldShape[],
  ): string => {
    stats.structCount++;
    if (fields.length === 0) {
      return `${derive}\n${vis}struct ${name} {}`;
    }
    const usedNames = new Set<string>();
    const lines: string[] = [];

    for (const field of fields) {
      stats.fieldCount++;
      if (field.nullable) stats.nullableCount++;
      if (field.optional) stats.optionalCount++;

      const { ident, needsRename } = formatRustFieldIdent(field.key, usedNames);
      const childHint = toGoIdentifier(field.key, 'Field');
      let typeStr = renderType(field.type, childHint);

      const isOpt = field.nullable || field.optional;
      if (isOpt && !typeStr.startsWith('Option<')) {
        typeStr = `Option<${typeStr}>`;
      }

      if (needsRename) {
        lines.push(`    #[serde(rename = "${escapeRustString(field.key)}")]`);
      }
      lines.push(`    ${vis}${ident}: ${typeStr},`);
    }

    return `${derive}\n${vis}struct ${name} {\n${lines.join('\n')}\n}`;
  };

  const renderType = (node: TypeNode, hint: string): string => {
    switch (node.kind) {
      case 'any':
        return 'serde_json::Value';
      case 'null':
        return 'Option<serde_json::Value>';
      case 'string':
        return 'String';
      case 'int':
        return 'i64';
      case 'float':
        return 'f64';
      case 'bool':
        return 'bool';
      case 'nullable': {
        const inner = renderType(node.inner, hint);
        return inner.startsWith('Option<') ? inner : `Option<${inner}>`;
      }
      case 'array': {
        const elemHint = singularize(hint);
        return `Vec<${renderType(node.element, elemHint)}>`;
      }
      case 'object': {
        const structName = registry.reserve(node.nameHint || hint, 'SubStruct');
        declarations.push(renderStructDecl(structName, node.fields));
        return structName;
      }
    }
  };

  const resolvedRoot = registry.reserve(rootName, 'Root');

  if (rootType.kind === 'object') {
    declarations.unshift(renderStructDecl(resolvedRoot, rootType.fields));
  } else {
    const typeExpr = renderType(rootType, resolvedRoot);
    declarations.unshift(`${vis}type ${resolvedRoot} = ${typeExpr};`);
  }

  const header =
    stats.structCount > 0 ? 'use serde::{Deserialize, Serialize};\n\n' : '';

  return {
    code: header + declarations.join('\n\n'),
    stats,
  };
}

export function generateCode(
  input: string,
  partialOptions: Partial<CodegenOptions> = {},
): CodegenResult {
  const options: CodegenOptions = { ...DEFAULT_OPTIONS, ...partialOptions };
  const parsed = parseJsonSafely(input);
  if (!parsed.ok) {
    return parsed;
  }

  const rootName = sanitizeRootName(options.rootName);
  const rootType = inferType(parsed.value, rootName);
  const rendered =
    options.target === 'go'
      ? renderGo(rootType, rootName, options)
      : renderRust(rootType, rootName, options);

  return {
    ok: true,
    code: rendered.code,
    fileName: makeFileName(rootName, options.target),
    stats: rendered.stats,
  };
}
