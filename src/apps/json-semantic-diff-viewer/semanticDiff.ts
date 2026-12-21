export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;
export interface JsonObject {
  [key: string]: JsonValue;
}
export type JsonArray = JsonValue[];

export type JsonType = 'null' | 'boolean' | 'number' | 'string' | 'array' | 'object';
export type ArrayMatchMode = 'index' | 'identity' | 'multiset';
export type DiffKind = 'added' | 'removed' | 'modified' | 'type-changed' | 'moved' | 'unchanged';
export type PresetId = 'reordered-api' | 'config-drift' | 'array-reorder' | 'type-precision';

export type DiffOptions = {
  ignoreKeyOrder: boolean;
  ignoreArrayOrder: boolean;
  arrayMatchMode: ArrayMatchMode;
  identityKey: string;
  numericEpsilon: number;
  treatNullAsMissing: boolean;
  caseInsensitiveStrings: boolean;
  ignorePaths: string;
};

export type DiffEntry = {
  id: string;
  kind: DiffKind;
  path: string;
  pointer: string;
  depth: number;
  hasLeft: boolean;
  hasRight: boolean;
  leftValue?: JsonValue;
  rightValue?: JsonValue;
  leftType?: JsonType;
  rightType?: JsonType;
  leftIndex?: number;
  rightIndex?: number;
  identity?: string;
  fromPointer?: string;
};

export type JsonPatchOp =
  | { op: 'add'; path: string; value: JsonValue }
  | { op: 'remove'; path: string }
  | { op: 'replace'; path: string; value: JsonValue }
  | { op: 'move'; from: string; path: string };

export type DiffWarningCode = 'identity-fallback' | 'multiset-patch-approx';

export type DiffWarning = {
  code: DiffWarningCode;
  path: string;
};

export type DiffSummary = {
  added: number;
  removed: number;
  modified: number;
  typeChanged: number;
  moved: number;
  unchanged: number;
  ignored: number;
  totalChanges: number;
  totalCompared: number;
  identical: boolean;
  keyOrderDifferences: number;
  similarity: number;
};

export type DiffErrorCode =
  | 'left-empty'
  | 'right-empty'
  | 'left-too-large'
  | 'right-too-large'
  | 'left-invalid-json'
  | 'right-invalid-json'
  | 'max-depth'
  | 'max-nodes'
  | 'invalid-epsilon'
  | 'too-many-ignore-patterns'
  | 'invalid-ignore-pattern'
  | 'invalid-identity-key';

export type DiffError = {
  code: DiffErrorCode;
  side?: 'left' | 'right';
  detail?: string;
  line?: number;
  column?: number;
};

export type DiffResult =
  | {
      ok: true;
      entries: DiffEntry[];
      summary: DiffSummary;
      patch: JsonPatchOp[];
      canonicalLeft: string;
      canonicalRight: string;
      ignoredPaths: string[];
      warnings: DiffWarning[];
      effectiveArrayMode: ArrayMatchMode;
    }
  | {
      ok: false;
      error: DiffError;
    };

export type DiffPreset = {
  id: PresetId;
  left: string;
  right: string;
  options: DiffOptions;
};

export const MAX_INPUT_CHARS = 500_000;
export const MAX_DEPTH = 64;
export const MAX_NODES = 15_000;
export const MAX_IGNORE_PATTERNS = 50;
export const MAX_IDENTITY_KEY_LENGTH = 64;

export const COMMON_IDENTITY_KEYS: readonly string[] = ['id', 'key', 'name', 'slug', 'uuid', 'code'];

export const DEFAULT_DIFF_OPTIONS: DiffOptions = {
  ignoreKeyOrder: true,
  ignoreArrayOrder: false,
  arrayMatchMode: 'index',
  identityKey: 'id',
  numericEpsilon: 0,
  treatNullAsMissing: false,
  caseInsensitiveStrings: false,
  ignorePaths: '',
};

export const PRESET_ORDER: readonly PresetId[] = [
  'reordered-api',
  'config-drift',
  'array-reorder',
  'type-precision',
];

export const DIFF_PRESETS: Readonly<Record<PresetId, DiffPreset>> = {
  'reordered-api': {
    id: 'reordered-api',
    left: JSON.stringify(
      {
        status: 'ok',
        code: 200,
        data: {
          id: 'usr_8842',
          email: 'linh.tran@example.com',
          active: true,
          roles: ['editor', 'billing'],
          profile: {
            displayName: 'Linh Tran',
            timezone: 'Asia/Ho_Chi_Minh',
            locale: 'vi-VN',
          },
        },
        meta: {
          requestId: 'req_01j8k2',
          cached: false,
        },
      },
      null,
      2,
    ),
    right: JSON.stringify(
      {
        meta: {
          cached: false,
          requestId: 'req_01j8k2',
        },
        code: 200,
        data: {
          profile: {
            locale: 'vi-VN',
            displayName: 'Linh Tran',
            timezone: 'Asia/Ho_Chi_Minh',
          },
          roles: ['editor', 'billing'],
          active: true,
          email: 'linh.tran@example.com',
          id: 'usr_8842',
        },
        status: 'ok',
      },
      null,
      2,
    ),
    options: {
      ignoreKeyOrder: true,
      ignoreArrayOrder: false,
      arrayMatchMode: 'index',
      identityKey: 'id',
      numericEpsilon: 0,
      treatNullAsMissing: false,
      caseInsensitiveStrings: false,
      ignorePaths: '',
    },
  },
  'config-drift': {
    id: 'config-drift',
    left: JSON.stringify(
      {
        service: 'checkout-api',
        env: 'staging',
        updatedAt: '2026-04-01T08:15:00Z',
        meta: {
          requestId: 'cfg-stg-104',
          deployedBy: 'ci-bot',
        },
        server: {
          port: 8080,
          timeoutMs: 3000,
          keepAlive: true,
        },
        features: {
          applePay: true,
          legacyCart: true,
        },
        corsOrigins: ['https://staging.example.com', 'http://localhost:3000'],
      },
      null,
      2,
    ),
    right: JSON.stringify(
      {
        service: 'checkout-api',
        env: 'production',
        updatedAt: '2026-04-02T14:40:00Z',
        meta: {
          requestId: 'cfg-prd-889',
          deployedBy: 'release-bot',
        },
        server: {
          timeoutMs: 5000,
          port: 8080,
          keepAlive: true,
          maxConnections: 512,
        },
        features: {
          applePay: true,
          instantRefund: false,
        },
        corsOrigins: ['https://app.example.com', 'https://admin.example.com'],
      },
      null,
      2,
    ),
    options: {
      ignoreKeyOrder: true,
      ignoreArrayOrder: false,
      arrayMatchMode: 'index',
      identityKey: 'id',
      numericEpsilon: 0,
      treatNullAsMissing: false,
      caseInsensitiveStrings: false,
      ignorePaths: '$.updatedAt, $.meta.requestId',
    },
  },
  'array-reorder': {
    id: 'array-reorder',
    left: JSON.stringify(
      {
        orderId: 'ORD-5021',
        currency: 'USD',
        items: [
          { id: 101, sku: 'KB-MECH', qty: 1, price: 129.0, timestamp: '2026-04-01T10:00:00Z' },
          { id: 102, sku: 'MS-WIRE', qty: 2, price: 45.5, timestamp: '2026-04-01T10:01:00Z' },
          { id: 103, sku: 'HUB-USB', qty: 1, price: 32.0, timestamp: '2026-04-01T10:02:00Z' },
        ],
      },
      null,
      2,
    ),
    right: JSON.stringify(
      {
        currency: 'USD',
        orderId: 'ORD-5021',
        items: [
          { id: 103, sku: 'HUB-USB', qty: 1, price: 32.0, timestamp: '2026-04-02T09:11:00Z' },
          { id: 101, sku: 'KB-MECH', qty: 1, price: 119.0, timestamp: '2026-04-02T09:12:00Z' },
          { id: 102, sku: 'MS-WIRE', qty: 2, price: 45.5, timestamp: '2026-04-02T09:13:00Z' },
          { id: 104, sku: 'PAD-XL', qty: 1, price: 24.0, timestamp: '2026-04-02T09:14:00Z' },
        ],
      },
      null,
      2,
    ),
    options: {
      ignoreKeyOrder: true,
      ignoreArrayOrder: false,
      arrayMatchMode: 'identity',
      identityKey: 'id',
      numericEpsilon: 0,
      treatNullAsMissing: false,
      caseInsensitiveStrings: false,
      ignorePaths: '$.items[*].timestamp',
    },
  },
  'type-precision': {
    id: 'type-precision',
    left: JSON.stringify(
      {
        sensorId: 'temp-09',
        status: 'ACTIVE',
        httpCode: 200,
        reading: 23.4502,
        voltage: 3.3001,
        note: null,
        tags: ['edge', 'v2', 'asia'],
      },
      null,
      2,
    ),
    right: JSON.stringify(
      {
        sensorId: 'temp-09',
        status: 'active',
        httpCode: '200',
        reading: 23.4508,
        voltage: 3.3004,
        tags: ['asia', 'edge', 'v2'],
        firmware: '2.4.1',
      },
      null,
      2,
    ),
    options: {
      ignoreKeyOrder: true,
      ignoreArrayOrder: true,
      arrayMatchMode: 'multiset',
      identityKey: 'id',
      numericEpsilon: 0.001,
      treatNullAsMissing: true,
      caseInsensitiveStrings: true,
      ignorePaths: '',
    },
  },
};

type PathSegment = string | number;

type PatternToken =
  | { kind: 'deep' }
  | { kind: 'wildcard' }
  | { kind: 'index'; value: number }
  | { kind: 'key'; value: string }
  | { kind: 'glob'; value: string };

type CompiledPattern = {
  raw: string;
  tokens: PatternToken[];
};

type DiffState = {
  entries: DiffEntry[];
  patch: JsonPatchOp[];
  ignoredPaths: string[];
  warnings: DiffWarning[];
  nodeCount: number;
  keyOrderDifferences: number;
  nextId: number;
  patterns: CompiledPattern[];
  options: DiffOptions;
  effectiveArrayMode: ArrayMatchMode;
};

class DiffAbortError extends Error {
  readonly code: 'max-depth' | 'max-nodes';
  constructor(code: 'max-depth' | 'max-nodes') {
    super(code);
    this.code = code;
  }
}

export function getJsonType(value: JsonValue): JsonType {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value as JsonType;
}

export function isPlainObject(value: JsonValue): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** RFC 6901 JSON Pointer token escaping: '~' -> '~0', '/' -> '~1'. */
export function escapePointerToken(token: string): string {
  return token.replaceAll('~', '~0').replaceAll('/', '~1');
}

/** RFC 6901 JSON Pointer token unescaping: '~1' -> '/', '~0' -> '~'. */
export function unescapePointerToken(token: string): string {
  return token.replaceAll('~1', '/').replaceAll('~0', '~');
}

export function appendPointer(base: string, segment: PathSegment): string {
  return `${base}/${escapePointerToken(String(segment))}`;
}

export function splitPointer(pointer: string): string[] {
  if (pointer === '') return [];
  if (!pointer.startsWith('/')) {
    throw new Error(`Invalid JSON Pointer: ${pointer}`);
  }
  return pointer.slice(1).split('/').map(unescapePointerToken);
}

const IDENTIFIER_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export function appendJsonPath(base: string, segment: PathSegment): string {
  if (typeof segment === 'number') {
    return `${base}[${segment}]`;
  }
  if (IDENTIFIER_PATTERN.test(segment)) {
    return `${base}.${segment}`;
  }
  const escaped = segment.replaceAll('\\', '\\\\').replaceAll("'", "\\'");
  return `${base}['${escaped}']`;
}

export function formatSegmentsAsJsonPath(segments: readonly PathSegment[]): string {
  let out = '$';
  for (const seg of segments) {
    out = appendJsonPath(out, seg);
  }
  return out;
}

export function formatSegmentsAsPointer(segments: readonly PathSegment[]): string {
  let out = '';
  for (const seg of segments) {
    out = appendPointer(out, seg);
  }
  return out;
}

/** Deterministic string compare matching UTF-16 code unit order. */
function compareKeys(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Glob matcher using '*' wildcard only (zero RegExp creation, immune to ReDoS). */
function matchGlob(pattern: string, text: string): boolean {
  let p = 0;
  let t = 0;
  let starIdx = -1;
  let matchIdx = 0;

  while (t < text.length) {
    if (p < pattern.length && pattern[p] === text[t]) {
      p += 1;
      t += 1;
    } else if (p < pattern.length && pattern[p] === '*') {
      starIdx = p;
      matchIdx = t;
      p += 1;
    } else if (starIdx !== -1) {
      p = starIdx + 1;
      matchIdx += 1;
      t = matchIdx;
    } else {
      return false;
    }
  }

  while (p < pattern.length && pattern[p] === '*') {
    p += 1;
  }
  return p === pattern.length;
}

/** Parse ignore patterns from comma/newline separated string. */
export function parseIgnorePatterns(
  raw: string,
): { ok: true; patterns: CompiledPattern[] } | { ok: false; error: DiffError } {
  const parts = raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (parts.length > MAX_IGNORE_PATTERNS) {
    return {
      ok: false,
      error: {
        code: 'too-many-ignore-patterns',
        detail: String(parts.length),
      },
    };
  }

  const patterns: CompiledPattern[] = [];

  for (const part of parts) {
    const tokens = compileSinglePattern(part);
    if (!tokens) {
      return {
        ok: false,
        error: {
          code: 'invalid-ignore-pattern',
          detail: part,
        },
      };
    }
    patterns.push({ raw: part, tokens });
  }

  return { ok: true, patterns };
}

function compileSinglePattern(raw: string): PatternToken[] | null {
  // Support RFC 6901 JSON Pointer syntax: /meta/requestId
  if (raw.startsWith('/')) {
    const segments = raw.slice(1).split('/').map(unescapePointerToken);
    if (segments.some((s) => s.length === 0)) return null;
    return segments.map((seg) => {
      if (seg === '*') return { kind: 'wildcard' };
      if (/^\d+$/.test(seg)) return { kind: 'index', value: Number(seg) };
      if (seg.includes('*')) return { kind: 'glob', value: seg };
      return { kind: 'key', value: seg };
    });
  }

  let cursor = raw;
  if (cursor === '$') return null;
  if (cursor.startsWith('$')) {
    cursor = cursor.slice(1);
  }

  const tokens: PatternToken[] = [];
  let i = 0;

  while (i < cursor.length) {
    if (cursor[i] === '.') {
      if (cursor[i + 1] === '.') {
        tokens.push({ kind: 'deep' });
        i += 2;
        if (i >= cursor.length) return null;
      } else {
        i += 1;
        if (i >= cursor.length) return null;
      }
      if (cursor[i] === '[') continue;
      if (cursor[i] === '.') return null;
      let start = i;
      while (i < cursor.length && cursor[i] !== '.' && cursor[i] !== '[') {
        i += 1;
      }
      const key = cursor.slice(start, i);
      if (!key) return null;
      if (key === '*') {
        tokens.push({ kind: 'wildcard' });
      } else if (key.includes('*')) {
        tokens.push({ kind: 'glob', value: key });
      } else {
        tokens.push({ kind: 'key', value: key });
      }
    } else if (cursor[i] === '[') {
      i += 1;
      if (i >= cursor.length) return null;
      if (cursor[i] === '*') {
        if (cursor[i + 1] !== ']') return null;
        tokens.push({ kind: 'wildcard' });
        i += 2;
      } else if (cursor[i] === "'" || cursor[i] === '"') {
        const quote = cursor[i];
        i += 1;
        let key = '';
        let closed = false;
        while (i < cursor.length) {
          const ch = cursor[i];
          if (ch === '\\' && i + 1 < cursor.length) {
            key += cursor[i + 1];
            i += 2;
          } else if (ch === quote) {
            closed = true;
            i += 1;
            break;
          } else {
            key += ch;
            i += 1;
          }
        }
        if (!closed || cursor[i] !== ']') return null;
        i += 1;
        tokens.push(key.includes('*') ? { kind: 'glob', value: key } : { kind: 'key', value: key });
      } else {
        let start = i;
        while (i < cursor.length && cursor[i] !== ']') {
          i += 1;
        }
        if (cursor[i] !== ']') return null;
        const inner = cursor.slice(start, i).trim();
        i += 1;
        if (!/^\d+$/.test(inner)) return null;
        tokens.push({ kind: 'index', value: Number(inner) });
      }
    } else {
      // Bare leading key like "updatedAt.nested"
      let start = i;
      while (i < cursor.length && cursor[i] !== '.' && cursor[i] !== '[') {
        i += 1;
      }
      const key = cursor.slice(start, i);
      if (!key) return null;
      if (key === '*') {
        tokens.push({ kind: 'wildcard' });
      } else if (key.includes('*')) {
        tokens.push({ kind: 'glob', value: key });
      } else {
        tokens.push({ kind: 'key', value: key });
      }
    }
  }

  return tokens.length > 0 ? tokens : null;
}

function tokenMatchesSegment(token: PatternToken, segment: PathSegment): boolean {
  switch (token.kind) {
    case 'wildcard':
      return true;
    case 'index':
      return typeof segment === 'number' && segment === token.value;
    case 'key':
      return typeof segment === 'string' && segment === token.value;
    case 'glob':
      return typeof segment === 'string' && matchGlob(token.value, segment);
    case 'deep':
      return false;
  }
}

function matchTokens(
  tokens: readonly PatternToken[],
  tIdx: number,
  segments: readonly PathSegment[],
  sIdx: number,
): boolean {
  if (tIdx === tokens.length) return sIdx === segments.length;
  const token = tokens[tIdx];
  if (token.kind === 'deep') {
    // Match zero or more segments before matching next token
    for (let k = sIdx; k <= segments.length; k += 1) {
      if (matchTokens(tokens, tIdx + 1, segments, k)) return true;
    }
    return false;
  }
  if (sIdx === segments.length) return false;
  if (!tokenMatchesSegment(token, segments[sIdx])) return false;
  return matchTokens(tokens, tIdx + 1, segments, sIdx + 1);
}

function isPathIgnored(patterns: readonly CompiledPattern[], segments: readonly PathSegment[]): boolean {
  if (segments.length === 0 || patterns.length === 0) return false;
  for (const pattern of patterns) {
    if (matchTokens(pattern.tokens, 0, segments, 0)) {
      return true;
    }
  }
  return false;
}

/** Extract line & column from JS JSON.parse SyntaxError when available. */
function extractJsonErrorLocation(
  text: string,
  message: string,
): { line?: number; column?: number } {
  const lineColMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  if (lineColMatch) {
    return {
      line: Number(lineColMatch[1]),
      column: Number(lineColMatch[2]),
    };
  }
  const posMatch = message.match(/position\s+(\d+)/i);
  if (posMatch) {
    const pos = Math.min(Math.max(0, Number(posMatch[1])), text.length);
    let line = 1;
    let column = 1;
    for (let i = 0; i < pos; i += 1) {
      if (text[i] === '\n') {
        line += 1;
        column = 1;
      } else {
        column += 1;
      }
    }
    return { line, column };
  }
  return {};
}

export function parseJsonDocument(
  raw: string,
  side: 'left' | 'right',
): { ok: true; value: JsonValue } | { ok: false; error: DiffError } {
  if (raw.length > MAX_INPUT_CHARS) {
    return {
      ok: false,
      error: {
        code: side === 'left' ? 'left-too-large' : 'right-too-large',
        side,
        detail: String(raw.length),
      },
    };
  }
  if (raw.trim().length === 0) {
    return {
      ok: false,
      error: {
        code: side === 'left' ? 'left-empty' : 'right-empty',
        side,
      },
    };
  }
  try {
    const parsed = JSON.parse(raw) as JsonValue;
    return { ok: true, value: parsed };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON';
    const loc = extractJsonErrorLocation(raw, message);
    return {
      ok: false,
      error: {
        code: side === 'left' ? 'left-invalid-json' : 'right-invalid-json',
        side,
        detail: message,
        ...loc,
      },
    };
  }
}

export function formatJsonText(raw: string, sortKeys = false): { ok: true; formatted: string } | { ok: false; error: DiffError } {
  const parsed = parseJsonDocument(raw, 'left');
  if (!parsed.ok) return parsed;
  const value = sortKeys
    ? canonicalizeValue(parsed.value, {
        ...DEFAULT_DIFF_OPTIONS,
        ignoreKeyOrder: true,
        ignoreArrayOrder: false,
        arrayMatchMode: 'index',
      }, 0)
    : parsed.value;
  return { ok: true, formatted: JSON.stringify(value, null, 2) };
}

function getEffectiveArrayMode(options: DiffOptions): ArrayMatchMode {
  if (options.ignoreArrayOrder) return 'multiset';
  return options.arrayMatchMode;
}

export function canonicalizeValue(
  value: JsonValue,
  options: DiffOptions,
  depth = 0,
): JsonValue {
  if (depth > MAX_DEPTH) {
    throw new DiffAbortError('max-depth');
  }
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'number' && Object.is(value, -0)) return 0;
    return value;
  }
  if (Array.isArray(value)) {
    const mapped = value.map((item) => canonicalizeValue(item, options, depth + 1));
    if (getEffectiveArrayMode(options) === 'multiset') {
      const decorated = mapped.map((item) => ({
        item,
        sortKey: canonicalComparisonKey(item, options, depth + 1),
      }));
      decorated.sort((a, b) => compareKeys(a.sortKey, b.sortKey));
      return decorated.map((d) => d.item);
    }
    return mapped;
  }
  const keys = Object.keys(value);
  if (options.ignoreKeyOrder) {
    keys.sort(compareKeys);
  }
  const out: JsonObject = {};
  for (const key of keys) {
    out[key] = canonicalizeValue(value[key], options, depth + 1);
  }
  return out;
}

export function canonicalizeJson(value: JsonValue, options: DiffOptions): string {
  return JSON.stringify(canonicalizeValue(value, options, 0), null, 2);
}

function canonicalComparisonKey(value: JsonValue, options: DiffOptions, depth = 0): string {
  if (depth > MAX_DEPTH) {
    throw new DiffAbortError('max-depth');
  }
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    const normalized = Object.is(value, -0) ? 0 : value;
    if (options.numericEpsilon > 0) {
      return `n:${normalized}`;
    }
    return JSON.stringify(normalized);
  }
  if (typeof value === 'string') {
    return JSON.stringify(options.caseInsensitiveStrings ? value.toLowerCase() : value);
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => canonicalComparisonKey(item, options, depth + 1));
    if (getEffectiveArrayMode(options) === 'multiset') {
      items.sort(compareKeys);
    }
    return `[${items.join(',')}]`;
  }
  const keys = Object.keys(value);
  if (options.ignoreKeyOrder) keys.sort(compareKeys);
  const parts: string[] = [];
  for (const key of keys) {
    if (options.treatNullAsMissing && value[key] === null) continue;
    parts.push(`${JSON.stringify(key)}:${canonicalComparisonKey(value[key], options, depth + 1)}`);
  }
  return `{${parts.join(',')}}`;
}

export function areValuesSemanticallyEqual(
  left: JsonValue,
  right: JsonValue,
  options: DiffOptions,
  depth = 0,
): boolean {
  if (depth > MAX_DEPTH) {
    throw new DiffAbortError('max-depth');
  }
  const leftType = getJsonType(left);
  const rightType = getJsonType(right);
  if (leftType !== rightType) return false;

  if (leftType === 'null') return true;
  if (leftType === 'boolean') return left === right;
  if (leftType === 'number') {
    const l = left as number;
    const r = right as number;
    if (l === r) return true;
    if (options.numericEpsilon > 0) {
      return Math.abs(l - r) <= options.numericEpsilon;
    }
    return false;
  }
  if (leftType === 'string') {
    const l = left as string;
    const r = right as string;
    return options.caseInsensitiveStrings ? l.toLowerCase() === r.toLowerCase() : l === r;
  }
  if (leftType === 'array') {
    const lArr = left as JsonArray;
    const rArr = right as JsonArray;
    if (lArr.length !== rArr.length) return false;
    if (getEffectiveArrayMode(options) === 'multiset') {
      const used = new Array<boolean>(rArr.length).fill(false);
      for (const lItem of lArr) {
        let matched = false;
        for (let j = 0; j < rArr.length; j += 1) {
          if (used[j]) continue;
          if (areValuesSemanticallyEqual(lItem, rArr[j], options, depth + 1)) {
            used[j] = true;
            matched = true;
            break;
          }
        }
        if (!matched) return false;
      }
      return true;
    }
    for (let i = 0; i < lArr.length; i += 1) {
      if (!areValuesSemanticallyEqual(lArr[i], rArr[i], options, depth + 1)) {
        return false;
      }
    }
    return true;
  }

  const lObj = left as JsonObject;
  const rObj = right as JsonObject;
  const lKeys = Object.keys(lObj);
  const rKeys = Object.keys(rObj);
  const allKeys = new Set<string>([...lKeys, ...rKeys]);

  for (const key of allKeys) {
    const hasL = Object.prototype.hasOwnProperty.call(lObj, key);
    const hasR = Object.prototype.hasOwnProperty.call(rObj, key);
    if (!hasL && hasR) {
      if (options.treatNullAsMissing && rObj[key] === null) continue;
      return false;
    }
    if (hasL && !hasR) {
      if (options.treatNullAsMissing && lObj[key] === null) continue;
      return false;
    }
    if (!areValuesSemanticallyEqual(lObj[key], rObj[key], options, depth + 1)) {
      return false;
    }
  }
  return true;
}

function bumpNode(state: DiffState): void {
  state.nodeCount += 1;
  if (state.nodeCount > MAX_NODES) {
    throw new DiffAbortError('max-nodes');
  }
}

function pushEntry(state: DiffState, entry: Omit<DiffEntry, 'id'>): void {
  state.nextId += 1;
  state.entries.push({
    ...entry,
    id: `d${state.nextId}`,
  });
}

function canUseIdentityMatch(
  leftArr: JsonArray,
  rightArr: JsonArray,
  identityKey: string,
): { ok: true; leftKeys: string[]; rightKeys: string[]; displayIds: Map<string, string> } | { ok: false } {
  if (!identityKey) return { ok: false };
  if (leftArr.length === 0 && rightArr.length === 0) {
    return { ok: true, leftKeys: [], rightKeys: [], displayIds: new Map() };
  }

  const leftKeys: string[] = [];
  const rightKeys: string[] = [];
  const displayIds = new Map<string, string>();
  const leftSeen = new Set<string>();
  const rightSeen = new Set<string>();

  for (const item of leftArr) {
    if (!isPlainObject(item) || !Object.prototype.hasOwnProperty.call(item, identityKey)) {
      return { ok: false };
    }
    const rawId = item[identityKey];
    if (typeof rawId !== 'string' && typeof rawId !== 'number') {
      return { ok: false };
    }
    const key = `${typeof rawId}:${String(rawId)}`;
    if (leftSeen.has(key)) return { ok: false };
    leftSeen.add(key);
    leftKeys.push(key);
    displayIds.set(key, `${identityKey}=${String(rawId)}`);
  }

  for (const item of rightArr) {
    if (!isPlainObject(item) || !Object.prototype.hasOwnProperty.call(item, identityKey)) {
      return { ok: false };
    }
    const rawId = item[identityKey];
    if (typeof rawId !== 'string' && typeof rawId !== 'number') {
      return { ok: false };
    }
    const key = `${typeof rawId}:${String(rawId)}`;
    if (rightSeen.has(key)) return { ok: false };
    rightSeen.add(key);
    rightKeys.push(key);
    displayIds.set(key, `${identityKey}=${String(rawId)}`);
  }

  return { ok: true, leftKeys, rightKeys, displayIds };
}

function diffNodes(
  state: DiffState,
  left: JsonValue,
  right: JsonValue,
  segments: PathSegment[],
  displayPath: string,
  pointer: string,
  depth: number,
  emitPatch: boolean,
): void {
  if (depth > MAX_DEPTH) {
    throw new DiffAbortError('max-depth');
  }
  bumpNode(state);

  if (segments.length > 0 && isPathIgnored(state.patterns, segments)) {
    state.ignoredPaths.push(displayPath);
    return;
  }

  const leftType = getJsonType(left);
  const rightType = getJsonType(right);

  if (leftType !== rightType) {
    pushEntry(state, {
      kind: 'type-changed',
      path: displayPath,
      pointer,
      depth,
      hasLeft: true,
      hasRight: true,
      leftValue: left,
      rightValue: right,
      leftType,
      rightType,
    });
    if (emitPatch) {
      state.patch.push({ op: 'replace', path: pointer, value: right });
    }
    return;
  }

  if (leftType === 'null' || leftType === 'boolean' || leftType === 'number' || leftType === 'string') {
    const equal = areValuesSemanticallyEqual(left, right, state.options, depth);
    pushEntry(state, {
      kind: equal ? 'unchanged' : 'modified',
      path: displayPath,
      pointer,
      depth,
      hasLeft: true,
      hasRight: true,
      leftValue: left,
      rightValue: right,
      leftType,
      rightType,
    });
    if (!equal && emitPatch) {
      state.patch.push({ op: 'replace', path: pointer, value: right });
    }
    return;
  }

  if (leftType === 'array') {
    diffArrays(
      state,
      left as JsonArray,
      right as JsonArray,
      segments,
      displayPath,
      pointer,
      depth,
      emitPatch,
    );
    return;
  }

  diffObjects(
    state,
    left as JsonObject,
    right as JsonObject,
    segments,
    displayPath,
    pointer,
    depth,
    emitPatch,
  );
}

function detectKeyOrderDrift(leftKeys: readonly string[], rightKeys: readonly string[]): boolean {
  const rightSet = new Set(rightKeys);
  const commonLeft = leftKeys.filter((k) => rightSet.has(k));
  if (commonLeft.length < 2) return false;
  const leftSet = new Set(leftKeys);
  const commonRight = rightKeys.filter((k) => leftSet.has(k));
  for (let i = 0; i < commonLeft.length; i += 1) {
    if (commonLeft[i] !== commonRight[i]) return true;
  }
  return false;
}

function diffObjects(
  state: DiffState,
  left: JsonObject,
  right: JsonObject,
  segments: PathSegment[],
  displayPath: string,
  pointer: string,
  depth: number,
  emitPatch: boolean,
): void {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);

  if (detectKeyOrderDrift(leftKeys, rightKeys)) {
    state.keyOrderDifferences += 1;
  }

  const orderedKeys = state.options.ignoreKeyOrder
    ? Array.from(new Set([...leftKeys, ...rightKeys])).sort(compareKeys)
    : Array.from(new Set([...leftKeys, ...rightKeys]));

  if (orderedKeys.length === 0) {
    pushEntry(state, {
      kind: 'unchanged',
      path: displayPath,
      pointer,
      depth,
      hasLeft: true,
      hasRight: true,
      leftValue: left,
      rightValue: right,
      leftType: 'object',
      rightType: 'object',
    });
    return;
  }

  // If key order matters, record moved entries for keys whose relative index changed
  if (!state.options.ignoreKeyOrder) {
    const rightSet = new Set(rightKeys);
    const leftSet = new Set(leftKeys);
    const commonLeft = leftKeys.filter((k) => rightSet.has(k));
    const commonRight = rightKeys.filter((k) => leftSet.has(k));
    commonLeft.forEach((key, lPos) => {
      const rPos = commonRight.indexOf(key);
      if (rPos !== lPos) {
        const childSegs = [...segments, key];
        if (!isPathIgnored(state.patterns, childSegs)) {
          pushEntry(state, {
            kind: 'moved',
            path: appendJsonPath(displayPath, key),
            pointer: appendPointer(pointer, key),
            depth: depth + 1,
            hasLeft: true,
            hasRight: true,
            leftIndex: lPos,
            rightIndex: rPos,
            leftValue: left[key],
            rightValue: right[key],
            leftType: getJsonType(left[key]),
            rightType: getJsonType(right[key]),
          });
        }
      }
    });
  }

  for (const key of orderedKeys) {
    const childSegs = [...segments, key];
    const childPath = appendJsonPath(displayPath, key);
    const childPointer = appendPointer(pointer, key);
    const hasL = Object.prototype.hasOwnProperty.call(left, key);
    const hasR = Object.prototype.hasOwnProperty.call(right, key);

    if (isPathIgnored(state.patterns, childSegs)) {
      state.ignoredPaths.push(childPath);
      continue;
    }

    if (hasL && !hasR) {
      if (state.options.treatNullAsMissing && left[key] === null) {
        pushEntry(state, {
          kind: 'unchanged',
          path: childPath,
          pointer: childPointer,
          depth: depth + 1,
          hasLeft: true,
          hasRight: false,
          leftValue: null,
          leftType: 'null',
        });
        continue;
      }
      pushEntry(state, {
        kind: 'removed',
        path: childPath,
        pointer: childPointer,
        depth: depth + 1,
        hasLeft: true,
        hasRight: false,
        leftValue: left[key],
        leftType: getJsonType(left[key]),
      });
      if (emitPatch) {
        state.patch.push({ op: 'remove', path: childPointer });
      }
      continue;
    }

    if (!hasL && hasR) {
      if (state.options.treatNullAsMissing && right[key] === null) {
        pushEntry(state, {
          kind: 'unchanged',
          path: childPath,
          pointer: childPointer,
          depth: depth + 1,
          hasLeft: false,
          hasRight: true,
          rightValue: null,
          rightType: 'null',
        });
        continue;
      }
      pushEntry(state, {
        kind: 'added',
        path: childPath,
        pointer: childPointer,
        depth: depth + 1,
        hasLeft: false,
        hasRight: true,
        rightValue: right[key],
        rightType: getJsonType(right[key]),
      });
      if (emitPatch) {
        state.patch.push({ op: 'add', path: childPointer, value: right[key] });
      }
      continue;
    }

    diffNodes(state, left[key], right[key], childSegs, childPath, childPointer, depth + 1, emitPatch);
  }
}

function diffArrays(
  state: DiffState,
  left: JsonArray,
  right: JsonArray,
  segments: PathSegment[],
  displayPath: string,
  pointer: string,
  depth: number,
  emitPatch: boolean,
): void {
  if (left.length === 0 && right.length === 0) {
    pushEntry(state, {
      kind: 'unchanged',
      path: displayPath,
      pointer,
      depth,
      hasLeft: true,
      hasRight: true,
      leftValue: left,
      rightValue: right,
      leftType: 'array',
      rightType: 'array',
    });
    return;
  }

  const mode = state.effectiveArrayMode;

  if (mode === 'multiset') {
    diffArraysMultiset(state, left, right, segments, displayPath, pointer, depth, emitPatch);
    return;
  }

  if (mode === 'identity') {
    const check = canUseIdentityMatch(left, right, state.options.identityKey.trim());
    if (check.ok) {
      diffArraysByIdentity(
        state,
        left,
        right,
        check.leftKeys,
        check.rightKeys,
        check.displayIds,
        segments,
        displayPath,
        pointer,
        depth,
        emitPatch,
      );
      return;
    }
    state.warnings.push({ code: 'identity-fallback', path: displayPath });
  }

  diffArraysByIndex(state, left, right, segments, displayPath, pointer, depth, emitPatch);
}

function diffArraysByIndex(
  state: DiffState,
  left: JsonArray,
  right: JsonArray,
  segments: PathSegment[],
  displayPath: string,
  pointer: string,
  depth: number,
  emitPatch: boolean,
): void {
  const minLen = Math.min(left.length, right.length);

  for (let i = 0; i < minLen; i += 1) {
    diffNodes(
      state,
      left[i],
      right[i],
      [...segments, i],
      appendJsonPath(displayPath, i),
      appendPointer(pointer, i),
      depth + 1,
      emitPatch,
    );
  }

  if (left.length > right.length) {
    for (let i = right.length; i < left.length; i += 1) {
      const childSegs = [...segments, i];
      const childPath = appendJsonPath(displayPath, i);
      if (isPathIgnored(state.patterns, childSegs)) {
        state.ignoredPaths.push(childPath);
        continue;
      }
      pushEntry(state, {
        kind: 'removed',
        path: childPath,
        pointer: appendPointer(pointer, i),
        depth: depth + 1,
        hasLeft: true,
        hasRight: false,
        leftIndex: i,
        leftValue: left[i],
        leftType: getJsonType(left[i]),
      });
    }
    if (emitPatch) {
      // Remove from highest index downward so indices do not shift
      for (let i = left.length - 1; i >= right.length; i -= 1) {
        if (!isPathIgnored(state.patterns, [...segments, i])) {
          state.patch.push({ op: 'remove', path: appendPointer(pointer, i) });
        }
      }
    }
  } else if (right.length > left.length) {
    for (let i = left.length; i < right.length; i += 1) {
      const childSegs = [...segments, i];
      const childPath = appendJsonPath(displayPath, i);
      const childPointer = appendPointer(pointer, i);
      if (isPathIgnored(state.patterns, childSegs)) {
        state.ignoredPaths.push(childPath);
        continue;
      }
      pushEntry(state, {
        kind: 'added',
        path: childPath,
        pointer: childPointer,
        depth: depth + 1,
        hasLeft: false,
        hasRight: true,
        rightIndex: i,
        rightValue: right[i],
        rightType: getJsonType(right[i]),
      });
      if (emitPatch) {
        state.patch.push({ op: 'add', path: childPointer, value: right[i] });
      }
    }
  }
}

function diffArraysByIdentity(
  state: DiffState,
  left: JsonArray,
  right: JsonArray,
  leftKeys: readonly string[],
  rightKeys: readonly string[],
  displayIds: ReadonlyMap<string, string>,
  segments: PathSegment[],
  displayPath: string,
  pointer: string,
  depth: number,
  emitPatch: boolean,
): void {
  const leftIndexMap = new Map<string, number>();
  leftKeys.forEach((k, i) => leftIndexMap.set(k, i));

  const rightIndexMap = new Map<string, number>();
  rightKeys.forEach((k, i) => rightIndexMap.set(k, i));

  // Build RFC 6902 patch sequentially using a simulated working array so ops always match
  const working: { key: string; value: JsonValue }[] = left.map((value, i) => ({
    key: leftKeys[i],
    value,
  }));

  // Step 1: Remove items missing from right (highest index first)
  const removedEntries: { idx: number; key: string }[] = [];
  for (let i = left.length - 1; i >= 0; i -= 1) {
    const key = leftKeys[i];
    if (!rightIndexMap.has(key)) {
      removedEntries.push({ idx: i, key });
      const label = displayIds.get(key) ?? key;
      const itemPath = `${displayPath}[${label}]`;
      const itemPointer = appendPointer(pointer, i);
      pushEntry(state, {
        kind: 'removed',
        path: itemPath,
        pointer: itemPointer,
        depth: depth + 1,
        hasLeft: true,
        hasRight: false,
        leftIndex: i,
        leftValue: left[i],
        leftType: getJsonType(left[i]),
        identity: label,
      });
      if (emitPatch) {
        state.patch.push({ op: 'remove', path: itemPointer });
        working.splice(i, 1);
      }
    }
  }

  // Step 2: Add items only in right (append in working array)
  for (let j = 0; j < right.length; j += 1) {
    const key = rightKeys[j];
    if (!leftIndexMap.has(key)) {
      const label = displayIds.get(key) ?? key;
      const itemPath = `${displayPath}[${label}]`;
      const finalPointer = appendPointer(pointer, j);
      pushEntry(state, {
        kind: 'added',
        path: itemPath,
        pointer: finalPointer,
        depth: depth + 1,
        hasLeft: false,
        hasRight: true,
        rightIndex: j,
        rightValue: right[j],
        rightType: getJsonType(right[j]),
        identity: label,
      });
      if (emitPatch) {
        const insertAt = working.length;
        state.patch.push({ op: 'add', path: appendPointer(pointer, insertAt), value: right[j] });
        working.push({ key, value: right[j] });
      }
    }
  }

  // Step 3: Reorder working array to match right order using RFC 6902 move ops
  if (emitPatch) {
    for (let targetIdx = 0; targetIdx < right.length; targetIdx += 1) {
      const targetKey = rightKeys[targetIdx];
      const curIdx = working.findIndex((item) => item.key === targetKey);
      if (curIdx !== -1 && curIdx !== targetIdx) {
        state.patch.push({
          op: 'move',
          from: appendPointer(pointer, curIdx),
          path: appendPointer(pointer, targetIdx),
        });
        const [movedItem] = working.splice(curIdx, 1);
        working.splice(targetIdx, 0, movedItem);
      }
    }
  }

  // Step 4: Detect moved status & recursively diff matched objects at their final right index
  for (let j = 0; j < right.length; j += 1) {
    const key = rightKeys[j];
    const i = leftIndexMap.get(key);
    if (i === undefined) continue;

    const label = displayIds.get(key) ?? key;
    const itemPath = `${displayPath}[${label}]`;
    const fromPointer = appendPointer(pointer, i);
    const toPointer = appendPointer(pointer, j);
    const itemSegs = [...segments, j];

    const moved = i !== j;
    if (moved) {
      pushEntry(state, {
        kind: 'moved',
        path: itemPath,
        pointer: toPointer,
        fromPointer,
        depth: depth + 1,
        hasLeft: true,
        hasRight: true,
        leftIndex: i,
        rightIndex: j,
        leftValue: left[i],
        rightValue: right[j],
        leftType: getJsonType(left[i]),
        rightType: getJsonType(right[j]),
        identity: label,
      });
    }

    const prevLen = state.entries.length;
    diffNodes(
      state,
      left[i],
      right[j],
      itemSegs,
      itemPath,
      toPointer,
      depth + 1,
      emitPatch,
    );

    // If an item moved and also had nested diffs, we keep both the `moved` entry and nested field diffs.
    // If an item moved and was otherwise identical, keep the `moved` entry and avoid duplicating an `unchanged` spam row.
    if (moved) {
      const addedSlice = state.entries.slice(prevLen);
      const allUnchanged = addedSlice.length > 0 && addedSlice.every((e) => e.kind === 'unchanged');
      if (allUnchanged) {
        state.entries.splice(prevLen, addedSlice.length);
      }
    }
  }

  void removedEntries;
}

function diffArraysMultiset(
  state: DiffState,
  left: JsonArray,
  right: JsonArray,
  segments: PathSegment[],
  displayPath: string,
  pointer: string,
  depth: number,
  emitPatch: boolean,
): void {
  const rightMatched = new Array<boolean>(right.length).fill(false);
  const leftMatched = new Array<boolean>(left.length).fill(false);

  // Fast exact pass by canonical comparison key
  const buckets = new Map<string, number[]>();
  for (let j = 0; j < right.length; j += 1) {
    const key = canonicalComparisonKey(right[j], state.options, depth + 1);
    const list = buckets.get(key);
    if (list) list.push(j);
    else buckets.set(key, [j]);
  }

  for (let i = 0; i < left.length; i += 1) {
    const key = canonicalComparisonKey(left[i], state.options, depth + 1);
    const list = buckets.get(key);
    if (list && list.length > 0) {
      const j = list.shift()!;
      leftMatched[i] = true;
      rightMatched[j] = true;
      pushEntry(state, {
        kind: 'unchanged',
        path: appendJsonPath(displayPath, i),
        pointer: appendPointer(pointer, j),
        depth: depth + 1,
        hasLeft: true,
        hasRight: true,
        leftIndex: i,
        rightIndex: j,
        leftValue: left[i],
        rightValue: right[j],
        leftType: getJsonType(left[i]),
        rightType: getJsonType(right[j]),
      });
    }
  }

  // Fuzzy pass when numeric epsilon is enabled (handles values within tolerance)
  if (state.options.numericEpsilon > 0) {
    for (let i = 0; i < left.length; i += 1) {
      if (leftMatched[i]) continue;
      for (let j = 0; j < right.length; j += 1) {
        if (rightMatched[j]) continue;
        if (areValuesSemanticallyEqual(left[i], right[j], state.options, depth + 1)) {
          leftMatched[i] = true;
          rightMatched[j] = true;
          pushEntry(state, {
            kind: 'unchanged',
            path: appendJsonPath(displayPath, i),
            pointer: appendPointer(pointer, j),
            depth: depth + 1,
            hasLeft: true,
            hasRight: true,
            leftIndex: i,
            rightIndex: j,
            leftValue: left[i],
            rightValue: right[j],
            leftType: getJsonType(left[i]),
            rightType: getJsonType(right[j]),
          });
          break;
        }
      }
    }
  }

  let hasUnmatched = false;

  // Record unmatched removals (descending for patch safety)
  for (let i = left.length - 1; i >= 0; i -= 1) {
    if (leftMatched[i]) continue;
    const childSegs = [...segments, i];
    const childPath = appendJsonPath(displayPath, i);
    if (isPathIgnored(state.patterns, childSegs)) {
      state.ignoredPaths.push(childPath);
      continue;
    }
    hasUnmatched = true;
    pushEntry(state, {
      kind: 'removed',
      path: childPath,
      pointer: appendPointer(pointer, i),
      depth: depth + 1,
      hasLeft: true,
      hasRight: false,
      leftIndex: i,
      leftValue: left[i],
      leftType: getJsonType(left[i]),
    });
    if (emitPatch) {
      state.patch.push({ op: 'remove', path: appendPointer(pointer, i) });
    }
  }

  // Record unmatched additions
  for (let j = 0; j < right.length; j += 1) {
    if (rightMatched[j]) continue;
    const childSegs = [...segments, j];
    const childPath = appendJsonPath(displayPath, j);
    if (isPathIgnored(state.patterns, childSegs)) {
      state.ignoredPaths.push(childPath);
      continue;
    }
    hasUnmatched = true;
    pushEntry(state, {
      kind: 'added',
      path: childPath,
      pointer: appendPointer(pointer, j),
      depth: depth + 1,
      hasLeft: false,
      hasRight: true,
      rightIndex: j,
      rightValue: right[j],
      rightType: getJsonType(right[j]),
    });
    if (emitPatch) {
      state.patch.push({ op: 'add', path: `${pointer}/-`, value: right[j] });
    }
  }

  if (hasUnmatched && emitPatch) {
    state.warnings.push({ code: 'multiset-patch-approx', path: displayPath });
  }
}

export function diffJsonStrings(
  leftRaw: string,
  rightRaw: string,
  options: DiffOptions = DEFAULT_DIFF_OPTIONS,
): DiffResult {
  if (!Number.isFinite(options.numericEpsilon) || options.numericEpsilon < 0) {
    return {
      ok: false,
      error: {
        code: 'invalid-epsilon',
        detail: String(options.numericEpsilon),
      },
    };
  }

  const trimmedIdentity = options.identityKey.trim();
  if (trimmedIdentity.length > MAX_IDENTITY_KEY_LENGTH) {
    return {
      ok: false,
      error: {
        code: 'invalid-identity-key',
        detail: trimmedIdentity,
      },
    };
  }

  const parsedPatterns = parseIgnorePatterns(options.ignorePaths);
  if (!parsedPatterns.ok) return parsedPatterns;

  const leftParsed = parseJsonDocument(leftRaw, 'left');
  if (!leftParsed.ok) return leftParsed;

  const rightParsed = parseJsonDocument(rightRaw, 'right');
  if (!rightParsed.ok) return rightParsed;

  const effectiveOptions: DiffOptions = {
    ...options,
    identityKey: trimmedIdentity || 'id',
  };

  const state: DiffState = {
    entries: [],
    patch: [],
    ignoredPaths: [],
    warnings: [],
    nodeCount: 0,
    keyOrderDifferences: 0,
    nextId: 0,
    patterns: parsedPatterns.patterns,
    options: effectiveOptions,
    effectiveArrayMode: getEffectiveArrayMode(effectiveOptions),
  };

  try {
    diffNodes(state, leftParsed.value, rightParsed.value, [], '$', '', 0, true);
    const canonicalLeft = canonicalizeJson(leftParsed.value, effectiveOptions);
    const canonicalRight = canonicalizeJson(rightParsed.value, effectiveOptions);

    const summary = computeSummary(state);

    return {
      ok: true,
      entries: state.entries,
      summary,
      patch: state.patch,
      canonicalLeft,
      canonicalRight,
      ignoredPaths: state.ignoredPaths,
      warnings: state.warnings,
      effectiveArrayMode: state.effectiveArrayMode,
    };
  } catch (err) {
    if (err instanceof DiffAbortError) {
      return { ok: false, error: { code: err.code } };
    }
    throw err;
  }
}

function computeSummary(state: DiffState): DiffSummary {
  let added = 0;
  let removed = 0;
  let modified = 0;
  let typeChanged = 0;
  let moved = 0;
  let unchanged = 0;

  for (const entry of state.entries) {
    switch (entry.kind) {
      case 'added':
        added += 1;
        break;
      case 'removed':
        removed += 1;
        break;
      case 'modified':
        modified += 1;
        break;
      case 'type-changed':
        typeChanged += 1;
        break;
      case 'moved':
        moved += 1;
        break;
      case 'unchanged':
        unchanged += 1;
        break;
    }
  }

  const totalChanges = added + removed + modified + typeChanged + moved;
  const totalCompared = totalChanges + unchanged;
  const similarity = totalCompared === 0 ? 1 : unchanged / totalCompared;

  return {
    added,
    removed,
    modified,
    typeChanged,
    moved,
    unchanged,
    ignored: state.ignoredPaths.length,
    totalChanges,
    totalCompared,
    identical: totalChanges === 0,
    keyOrderDifferences: state.keyOrderDifferences,
    similarity,
  };
}

/** Deep-clone a JSON value cleanly for patch application. */
function cloneJson<T extends JsonValue>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => cloneJson(v)) as T;
  const out: JsonObject = {};
  for (const key of Object.keys(value)) {
    out[key] = cloneJson(value[key]);
  }
  return out as T;
}

/** Apply RFC 6902 JSON Patch ops (supports add, remove, replace, move) to verify round-trips. */
export function applyJsonPatch(document: JsonValue, ops: readonly JsonPatchOp[]): JsonValue {
  let root: JsonValue = cloneJson(document);

  const removeAt = (path: string): JsonValue => {
    const tokens = splitPointer(path);
    if (tokens.length === 0) {
      throw new Error('Cannot remove root document');
    }
    const parentTokens = tokens.slice(0, -1);
    const key = tokens[tokens.length - 1];
    const parent = resolvePointer(root, parentTokens);
    if (Array.isArray(parent)) {
      const idx = Number(key);
      if (!Number.isInteger(idx) || idx < 0 || idx >= parent.length) {
        throw new Error(`Array index out of bounds: ${path}`);
      }
      return parent.splice(idx, 1)[0];
    }
    if (isPlainObject(parent)) {
      const val = parent[key];
      delete parent[key];
      return val;
    }
    throw new Error(`Parent is not a container: ${path}`);
  };

  const addAt = (path: string, value: JsonValue): void => {
    const tokens = splitPointer(path);
    if (tokens.length === 0) {
      root = cloneJson(value);
      return;
    }
    const parentTokens = tokens.slice(0, -1);
    const key = tokens[tokens.length - 1];
    const parent = resolvePointer(root, parentTokens);
    if (Array.isArray(parent)) {
      if (key === '-') {
        parent.push(cloneJson(value));
      } else {
        const idx = Number(key);
        if (!Number.isInteger(idx) || idx < 0 || idx > parent.length) {
          throw new Error(`Array index out of bounds: ${path}`);
        }
        parent.splice(idx, 0, cloneJson(value));
      }
      return;
    }
    if (isPlainObject(parent)) {
      parent[key] = cloneJson(value);
      return;
    }
    throw new Error(`Parent is not a container: ${path}`);
  };

  for (const op of ops) {
    switch (op.op) {
      case 'add':
        addAt(op.path, op.value);
        break;
      case 'remove':
        removeAt(op.path);
        break;
      case 'replace': {
        const tokens = splitPointer(op.path);
        if (tokens.length === 0) {
          root = cloneJson(op.value);
        } else {
          const parent = resolvePointer(root, tokens.slice(0, -1));
          const key = tokens[tokens.length - 1];
          if (Array.isArray(parent)) {
            const idx = Number(key);
            if (!Number.isInteger(idx) || idx < 0 || idx >= parent.length) {
              throw new Error(`Array index out of bounds: ${op.path}`);
            }
            parent[idx] = cloneJson(op.value);
          } else if (isPlainObject(parent)) {
            parent[key] = cloneJson(op.value);
          } else {
            throw new Error(`Parent is not a container: ${op.path}`);
          }
        }
        break;
      }
      case 'move': {
        const val = removeAt(op.from);
        addAt(op.path, val);
        break;
      }
    }
  }

  return root;
}

function resolvePointer(root: JsonValue, tokens: readonly string[]): JsonValue {
  let cur: JsonValue = root;
  for (const token of tokens) {
    if (Array.isArray(cur)) {
      const idx = Number(token);
      if (!Number.isInteger(idx) || idx < 0 || idx >= cur.length) {
        throw new Error(`Array index out of bounds at token ${token}`);
      }
      cur = cur[idx];
    } else if (isPlainObject(cur)) {
      if (!Object.prototype.hasOwnProperty.call(cur, token)) {
        throw new Error(`Missing object key ${token}`);
      }
      cur = cur[token];
    } else {
      throw new Error(`Cannot traverse non-container at token ${token}`);
    }
  }
  return cur;
}

export function formatCompactValue(value: JsonValue | undefined, maxLen = 80): string {
  if (value === undefined) return '—';
  const raw = JSON.stringify(value);
  if (raw.length <= maxLen) return raw;
  return `${raw.slice(0, maxLen - 1)}…`;
}
