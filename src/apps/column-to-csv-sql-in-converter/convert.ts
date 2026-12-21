export type Direction = 'to-list' | 'to-column';

export type OutputFormat =
  | 'sql-in-string'
  | 'sql-in-number'
  | 'sql-values'
  | 'delimited'
  | 'json-array'
  | 'code-array'
  | 'regex'
  | 'graphql'
  | 'html-li';

export type SqlDialect = 'ansi' | 'mysql-backslash';
export type SqlOperator = 'IN' | 'NOT IN';

export type DelimiterPreset =
  | 'comma'
  | 'comma-space'
  | 'semicolon'
  | 'pipe'
  | 'tab'
  | 'space'
  | 'custom';

export type ReverseDelimiterPreset =
  | 'auto'
  | 'comma'
  | 'semicolon'
  | 'pipe'
  | 'tab'
  | 'space'
  | 'custom';

export type SortMode =
  | 'original'
  | 'asc'
  | 'desc'
  | 'numeric-asc'
  | 'numeric-desc'
  | 'length-asc'
  | 'length-desc';

export type CaseTransform = 'keep' | 'upper' | 'lower';

export type SamplePresetId = 'orders' | 'emails' | 'uuids' | 'skus';

export type WarningCode =
  | 'non-numeric'
  | 'stray-quote'
  | 'sql-injection-pattern'
  | 'oracle-chunked'
  | 'oracle-limit-exceeded'
  | 'reverse-no-tokens';

export type WarningDetail = {
  code: WarningCode;
  count: number;
  samples: string[];
};

export type ConvertOptions = {
  direction: Direction;
  format: OutputFormat;
  sqlDialect: SqlDialect;
  sqlOperator: SqlOperator;
  columnName: string;
  chunkSize: number;
  delimiterPreset: DelimiterPreset;
  customDelimiter: string;
  trim: boolean;
  skipBlanks: boolean;
  stripQuotes: boolean;
  dedupe: boolean;
  sort: SortMode;
  caseTransform: CaseTransform;
  prefix: string;
  suffix: string;
  wrap: string;
  itemsPerLine: number;
  skipInvalidNumbers: boolean;
  reverseDelimiter: ReverseDelimiterPreset;
  reverseCustomDelimiter: string;
  reverseUnwrapSql: boolean;
  reverseUnescapeSql: boolean;
};

export type PipelineStats = {
  inputLines: number;
  validItems: number;
  blanksSkipped: number;
  duplicatesRemoved: number;
  invalidFound: number;
  invalidSkipped: number;
  chunksGenerated: number;
  outputChars: number;
};

export type ConvertErrorCode = 'limit-chars' | 'limit-items' | 'invalid-chunk' | 'invalid-wrap';

export type ConvertSuccess = {
  ok: true;
  output: string;
  items: string[];
  stats: PipelineStats;
  warnings: WarningDetail[];
  extension: 'sql' | 'json' | 'html' | 'txt';
  mimeType: string;
};

export type ConvertFailure = {
  ok: false;
  error: ConvertErrorCode;
};

export type ConvertResult = ConvertSuccess | ConvertFailure;

export const MAX_INPUT_CHARS = 500_000;
export const MAX_ITEMS = 50_000;
export const MAX_CHUNK_SIZE = 100_000;
export const MAX_ITEMS_PER_LINE = 500;
export const ORACLE_IN_LIMIT = 1_000;

export const DEFAULT_OPTIONS: ConvertOptions = {
  direction: 'to-list',
  format: 'sql-in-string',
  sqlDialect: 'ansi',
  sqlOperator: 'IN',
  columnName: '',
  chunkSize: 1000,
  delimiterPreset: 'comma-space',
  customDelimiter: ', ',
  trim: true,
  skipBlanks: true,
  stripQuotes: true,
  dedupe: true,
  sort: 'original',
  caseTransform: 'keep',
  prefix: '',
  suffix: '',
  wrap: '',
  itemsPerLine: 0,
  skipInvalidNumbers: true,
  reverseDelimiter: 'auto',
  reverseCustomDelimiter: ',',
  reverseUnwrapSql: true,
  reverseUnescapeSql: true,
};

export const SAMPLE_PRESETS: Record<SamplePresetId, { text: string; suggestedFormat: OutputFormat }> = {
  orders: {
    suggestedFormat: 'sql-in-string',
    text: [
      'ORD-10421',
      'ORD-10422',
      'ORD-10421',
      '',
      '  ORD-10425  ',
      "O'Brien-10426",
      "'ORD-10428'",
      'ORD-10429',
      'ORD-10422',
      '   ',
      'ORD-10435',
    ].join('\n'),
  },
  emails: {
    suggestedFormat: 'sql-in-string',
    text: [
      'Alice.Nguyen@Example.com',
      'bob.tran@example.com',
      'alice.nguyen@example.com',
      '  Carol.Le@Example.com  ',
      '',
      'david.pham@example.com',
      'bob.tran@example.com',
      'emma.vo@example.com',
    ].join('\n'),
  },
  uuids: {
    suggestedFormat: 'json-array',
    text: [
      '550e8400-e29b-41d4-a716-446655440000',
      '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
      '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      '550e8400-e29b-41d4-a716-446655440000',
      '',
      'f47ac10b-58cc-4372-a567-0e02b2c3d479',
      '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
    ].join('\n'),
  },
  skus: {
    suggestedFormat: 'sql-in-number',
    text: [
      '10042',
      '10008',
      '10042',
      '',
      '20519',
      'SKU-BAD-99',
      '30011',
      '  40920  ',
      'N/A',
      '15005',
    ].join('\n'),
  },
};

export const SAMPLE_REVERSE_INPUT =
  "order_id IN ('ORD-10421', 'O''Brien-2', 'Smith, Jane', 'ORD-10425')\nOR order_id IN ('ORD-10428', 'ORD-10429')";

const STRICT_NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

const SQL_INJECTION_PATTERNS: readonly RegExp[] = [
  /--/,
  /\/\*/,
  /\*\//,
  /;\s*(?:drop|delete|insert|update|alter|create|truncate|exec|execute|union|select|merge)\b/i,
  /'\s*(?:or|and)\s+(?:'?\d+'?\s*=\s*'?\d+'?|true\b)/i,
  /\bunion\s+(?:all\s+)?select\b/i,
  /\bxp_cmdshell\b/i,
];

const REGEX_META_RE = /[.*+?^${}()|[\]\\]/g;

export function escapeRegex(value: string): string {
  return value.replace(REGEX_META_RE, '\\$&');
}

export function escapeSqlString(value: string, dialect: SqlDialect): string {
  if (dialect === 'mysql-backslash') {
    return value.replaceAll('\\', '\\\\').replaceAll("'", "\\'");
  }
  return value.replaceAll("'", "''");
}

export function escapeCodeSingleQuote(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll("'", "\\'")
    .replaceAll('\r', '\\r')
    .replaceAll('\n', '\\n')
    .replaceAll('\t', '\\t');
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function isStrictNumber(value: string): boolean {
  if (!value || !STRICT_NUMBER_RE.test(value)) return false;
  return Number.isFinite(Number(value));
}

export function stripSurroundingQuotes(value: string): string {
  if (value.length < 2) return value;
  const first = value[0];
  const last = value[value.length - 1];
  if (first === "'" && last === "'") {
    return value.slice(1, -1).replaceAll("''", "'");
  }
  if (first === '"' && last === '"') {
    return value.slice(1, -1).replaceAll('""', '"');
  }
  if (first === '`' && last === '`') {
    return value.slice(1, -1).replaceAll('``', '`');
  }
  return value;
}

export function resolveDelimiter(preset: DelimiterPreset, customDelimiter: string): string {
  switch (preset) {
    case 'comma':
      return ',';
    case 'comma-space':
      return ', ';
    case 'semicolon':
      return '; ';
    case 'pipe':
      return ' | ';
    case 'tab':
      return '\t';
    case 'space':
      return ' ';
    case 'custom':
      return customDelimiter;
  }
}

function resolveReverseDelimiter(
  preset: ReverseDelimiterPreset,
  customDelimiter: string,
  sample: string,
): string {
  switch (preset) {
    case 'comma':
      return ',';
    case 'semicolon':
      return ';';
    case 'pipe':
      return '|';
    case 'tab':
      return '\t';
    case 'space':
      return ' ';
    case 'custom':
      return customDelimiter || ',';
    case 'auto': {
      // Score delimiters outside quotes so commas inside quotes do not mislead auto-detection.
      const candidates = [',', ';', '|', '\t'];
      let best = ',';
      let bestCount = 0;
      for (const candidate of candidates) {
        const count = countUnquoted(sample, candidate);
        if (count > bestCount) {
          bestCount = count;
          best = candidate;
        }
      }
      if (bestCount > 0) return best;
      if (/\s+/.test(sample.trim())) return ' ';
      return ',';
    }
  }
}

function countUnquoted(input: string, delimiter: string): number {
  let inQuote: string | null = null;
  let count = 0;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuote) {
      if (ch === '\\' && i + 1 < input.length) {
        i += 1;
        continue;
      }
      if (ch === inQuote) {
        if (input[i + 1] === inQuote) {
          i += 1;
        } else {
          inQuote = null;
        }
      }
    } else if (ch === "'" || ch === '"') {
      inQuote = ch;
    } else if (input.startsWith(delimiter, i)) {
      count += 1;
      i += delimiter.length - 1;
    }
  }
  return count;
}

function unwrapSqlClauses(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Handle HTML <li>...</li> lists.
  if (/<li\b[^>]*>/i.test(trimmed)) {
    const matches: string[] = [];
    const liRe = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
    let m: RegExpExecArray | null = liRe.exec(trimmed);
    while (m !== null) {
      matches.push(decodeBasicHtmlEntities(m[1].trim()));
      m = liRe.exec(trimmed);
    }
    if (matches.length > 0) return matches.join('\n');
  }

  // Handle chunked SQL clauses like: col IN ('a', 'b') OR col IN ('c', 'd')
  // Extract the inner content of every IN (...) / NOT IN (...) block.
  const inClauseRe = /(?:^|\b(?:or|and|where)\s+)?(?:[\w."`[\]]+\s+)?(?:not\s+)?in\s*\(([\s\S]*?)\)(?=\s*(?:\b(?:or|and)\b|;|$))/gi;
  const extracted: string[] = [];
  let inMatch: RegExpExecArray | null = inClauseRe.exec(trimmed);
  while (inMatch !== null) {
    extracted.push(inMatch[1]);
    inMatch = inClauseRe.exec(trimmed);
  }
  if (extracted.length > 0) {
    return extracted.join(',');
  }

  // Handle SQL VALUES tuples: VALUES ('a'), ('b') or ('a'), ('b')
  const withoutValues = trimmed.replace(/^values\s+/i, '').replace(/;\s*$/, '').trim();
  if (/^\([^()]*\)(?:\s*,\s*\([^()]*\))+$/s.test(withoutValues)) {
    const tupleValues: string[] = [];
    const tupleRe = /\(([^()]*)\)/g;
    let tm: RegExpExecArray | null = tupleRe.exec(withoutValues);
    while (tm !== null) {
      tupleValues.push(tm[1].trim());
      tm = tupleRe.exec(withoutValues);
    }
    if (tupleValues.length > 0) return tupleValues.join('\n');
  }

  // Strip a single balanced outer wrapper: (...) or [...]
  const strippedSemi = trimmed.replace(/;\s*$/, '').trim();
  if (
    (strippedSemi.startsWith('(') && strippedSemi.endsWith(')')) ||
    (strippedSemi.startsWith('[') && strippedSemi.endsWith(']'))
  ) {
    const inner = strippedSemi.slice(1, -1).trim();
    // Avoid stripping if parens close early e.g. ('a'), ('b')
    if (isBalancedInner(strippedSemi, strippedSemi[0], strippedSemi[strippedSemi.length - 1])) {
      return inner;
    }
  }

  return trimmed;
}

function isBalancedInner(text: string, open: string, close: string): boolean {
  let depth = 0;
  let inQuote: string | null = null;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuote) {
      if (ch === '\\' && i + 1 < text.length) {
        i += 1;
        continue;
      }
      if (ch === inQuote) {
        if (text[i + 1] === inQuote) {
          i += 1;
        } else {
          inQuote = null;
        }
      }
    } else if (ch === "'" || ch === '"') {
      inQuote = ch;
    } else if (ch === open) {
      depth += 1;
    } else if (ch === close) {
      depth -= 1;
      if (depth === 0 && i < text.length - 1) return false;
    }
  }
  return depth === 0;
}

function decodeBasicHtmlEntities(value: string): string {
  return value
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&');
}

function splitDelimitedRespectingQuotes(
  input: string,
  delimiter: string,
  unescapeSql: boolean,
): string[] {
  if (!input) return [];

  if (delimiter === ' ') {
    // Space-delimited splits on runs of whitespace outside quotes.
    const tokens: string[] = [];
    let current = '';
    let inQuote: string | null = null;
    for (let i = 0; i < input.length; i += 1) {
      const ch = input[i];
      if (inQuote) {
        if (unescapeSql && ch === '\\' && i + 1 < input.length) {
          current += ch + input[i + 1];
          i += 1;
        } else if (ch === inQuote) {
          if (input[i + 1] === inQuote) {
            current += ch + ch;
            i += 1;
          } else {
            inQuote = null;
            current += ch;
          }
        } else {
          current += ch;
        }
      } else if (ch === "'" || ch === '"') {
        inQuote = ch;
        current += ch;
      } else if (/\s/.test(ch)) {
        if (current.length > 0) {
          tokens.push(current);
          current = '';
        }
      } else {
        current += ch;
      }
    }
    if (current.length > 0) tokens.push(current);
    return tokens;
  }

  const tokens: string[] = [];
  let current = '';
  let inQuote: string | null = null;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuote) {
      if (ch === '\\' && i + 1 < input.length) {
        if (unescapeSql) {
          const next = input[i + 1];
          if (next === 'n') current += '\n';
          else if (next === 'r') current += '\r';
          else if (next === 't') current += '\t';
          else current += next;
        } else {
          current += ch + input[i + 1];
        }
        i += 1;
      } else if (ch === inQuote) {
        if (input[i + 1] === inQuote) {
          current += unescapeSql ? ch : ch + ch;
          i += 1;
        } else {
          inQuote = null;
          current += ch;
        }
      } else {
        current += ch;
      }
    } else if (ch === "'" || ch === '"') {
      inQuote = ch;
      current += ch;
    } else if (input.startsWith(delimiter, i)) {
      tokens.push(current);
      current = '';
      i += delimiter.length - 1;
    } else {
      current += ch;
    }
  }
  tokens.push(current);
  return tokens;
}

function unquoteToken(token: string, unescapeSql: boolean): string {
  const trimmed = token.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if ((first === "'" && last === "'") || (first === '"' && last === '"')) {
      const inner = trimmed.slice(1, -1);
      if (!unescapeSql) return inner;
      return first === "'"
        ? inner.replaceAll("''", "'")
        : inner.replaceAll('""', '"');
    }
  }
  return token;
}

function sortItems(items: string[], sort: SortMode): string[] {
  if (sort === 'original') return items;
  const copy = [...items];
  switch (sort) {
    case 'asc':
      return copy.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    case 'desc':
      return copy.sort((a, b) => b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' }));
    case 'numeric-asc':
      return copy.sort((a, b) => compareNumeric(a, b, 1));
    case 'numeric-desc':
      return copy.sort((a, b) => compareNumeric(a, b, -1));
    case 'length-asc':
      return copy.sort((a, b) => a.length - b.length || a.localeCompare(b));
    case 'length-desc':
      return copy.sort((a, b) => b.length - a.length || a.localeCompare(b));
  }
}

function compareNumeric(a: string, b: string, dir: 1 | -1): number {
  const aNum = isStrictNumber(a);
  const bNum = isStrictNumber(b);
  if (aNum && bNum) return (Number(a) - Number(b)) * dir;
  if (aNum) return -1;
  if (bNum) return 1;
  return a.localeCompare(b) * dir;
}

function formatLines(tokens: string[], separator: string, itemsPerLine: number): string {
  if (tokens.length === 0) return '';
  if (itemsPerLine <= 0 || tokens.length <= itemsPerLine) {
    return tokens.join(separator);
  }
  const lines: string[] = [];
  for (let i = 0; i < tokens.length; i += itemsPerLine) {
    const slice = tokens.slice(i, i + itemsPerLine);
    const isLast = i + itemsPerLine >= tokens.length;
    lines.push(slice.join(separator) + (isLast ? '' : separator.trimEnd()));
  }
  return lines.join('\n');
}

function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  if (chunkSize <= 0 || items.length <= chunkSize) return [items];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

function detectInjectionSamples(items: string[]): string[] {
  const samples: string[] = [];
  for (const item of items) {
    if (SQL_INJECTION_PATTERNS.some((re) => re.test(item))) {
      samples.push(item);
      if (samples.length >= 5) break;
    }
  }
  return samples;
}

function countMatching(items: string[], predicate: (item: string) => boolean): {
  count: number;
  samples: string[];
} {
  let count = 0;
  const samples: string[] = [];
  for (const item of items) {
    if (predicate(item)) {
      count += 1;
      if (samples.length < 5) samples.push(item);
    }
  }
  return { count, samples };
}

function getOutputMeta(direction: Direction, format: OutputFormat): {
  extension: 'sql' | 'json' | 'html' | 'txt';
  mimeType: string;
} {
  if (direction === 'to-column') return { extension: 'txt', mimeType: 'text/plain' };
  switch (format) {
    case 'sql-in-string':
    case 'sql-in-number':
    case 'sql-values':
      return { extension: 'sql', mimeType: 'application/sql' };
    case 'json-array':
      return { extension: 'json', mimeType: 'application/json' };
    case 'html-li':
      return { extension: 'html', mimeType: 'text/html' };
    default:
      return { extension: 'txt', mimeType: 'text/plain' };
  }
}

export function convertList(rawInput: string, options: ConvertOptions): ConvertResult {
  if (rawInput.length > MAX_INPUT_CHARS) {
    return { ok: false, error: 'limit-chars' };
  }
  if (!Number.isInteger(options.chunkSize) || options.chunkSize < 0 || options.chunkSize > MAX_CHUNK_SIZE) {
    return { ok: false, error: 'invalid-chunk' };
  }
  if (!Number.isInteger(options.itemsPerLine) || options.itemsPerLine < 0 || options.itemsPerLine > MAX_ITEMS_PER_LINE) {
    return { ok: false, error: 'invalid-wrap' };
  }

  const normalizedInput = rawInput.replaceAll('\r\n', '\n').replaceAll('\r', '\n');
  const warnings: WarningDetail[] = [];

  // 1. Parse raw tokens depending on direction.
  let rawTokens: string[];
  let inputLines: number;

  if (options.direction === 'to-column') {
    const cleaned = options.reverseUnwrapSql ? unwrapSqlClauses(normalizedInput) : normalizedInput;
    if (!cleaned.trim()) {
      return {
        ok: true,
        output: '',
        items: [],
        stats: {
          inputLines: normalizedInput ? 1 : 0,
          validItems: 0,
          blanksSkipped: 0,
          duplicatesRemoved: 0,
          invalidFound: 0,
          invalidSkipped: 0,
          chunksGenerated: 0,
          outputChars: 0,
        },
        warnings: [],
        ...getOutputMeta(options.direction, options.format),
      };
    }

    // If unwrapSqlClauses converted HTML <li> or SQL VALUES tuples into newline-separated items, split by newline.
    const isHtmlLi = options.reverseUnwrapSql && /<li\b[^>]*>/i.test(normalizedInput);
    const isSqlValues =
      options.reverseUnwrapSql &&
      /^\([^()]*\)(?:\s*,\s*\([^()]*\))+$/s.test(
        normalizedInput.trim().replace(/^values\s+/i, '').replace(/;\s*$/, '').trim(),
      );

    if (isHtmlLi) {
      rawTokens = cleaned.split('\n');
    } else if (isSqlValues) {
      rawTokens = cleaned.split('\n');
      if (options.reverseUnescapeSql) {
        rawTokens = rawTokens.map((tok) => unquoteToken(tok, true));
      }
    } else {
      const revDelim = resolveReverseDelimiter(
        options.reverseDelimiter,
        options.reverseCustomDelimiter,
        cleaned,
      );
      rawTokens = splitDelimitedRespectingQuotes(cleaned, revDelim, options.reverseUnescapeSql);
      if (options.reverseUnescapeSql) {
        rawTokens = rawTokens.map((tok) => unquoteToken(tok, true));
      }
    }
    inputLines = rawTokens.length;
  } else {
    if (normalizedInput.length === 0) {
      return {
        ok: true,
        output: '',
        items: [],
        stats: {
          inputLines: 0,
          validItems: 0,
          blanksSkipped: 0,
          duplicatesRemoved: 0,
          invalidFound: 0,
          invalidSkipped: 0,
          chunksGenerated: 0,
          outputChars: 0,
        },
        warnings: [],
        ...getOutputMeta(options.direction, options.format),
      };
    }
    rawTokens = normalizedInput.split('\n');
    inputLines = rawTokens.length;
  }

  if (rawTokens.length > MAX_ITEMS) {
    return { ok: false, error: 'limit-items' };
  }

  // 2. Transform pipeline: trim -> skip blanks -> strip quotes -> case -> prefix/suffix.
  let blanksSkipped = 0;
  let processed: string[] = [];
  for (const raw of rawTokens) {
    let val = options.trim ? raw.trim() : raw;
    if (val.trim().length === 0) {
      if (options.skipBlanks) {
        blanksSkipped += 1;
        continue;
      }
    }
    if (options.stripQuotes && options.direction === 'to-list') {
      val = stripSurroundingQuotes(val);
      if (options.trim) val = val.trim();
      if (val.trim().length === 0 && options.skipBlanks) {
        blanksSkipped += 1;
        continue;
      }
    }
    if (options.caseTransform === 'upper') val = val.toUpperCase();
    else if (options.caseTransform === 'lower') val = val.toLowerCase();

    if (options.prefix || options.suffix) {
      val = `${options.prefix}${val}${options.suffix}`;
    }
    processed.push(val);
  }

  // 3. Deduplicate (preserving first occurrence order).
  let duplicatesRemoved = 0;
  if (options.dedupe) {
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const item of processed) {
      if (seen.has(item)) {
        duplicatesRemoved += 1;
      } else {
        seen.add(item);
        unique.push(item);
      }
    }
    processed = unique;
  }

  // 4. Sort.
  processed = sortItems(processed, options.sort);

  // 5. Numeric validation in SQL numeric IN mode.
  let invalidFound = 0;
  let invalidSkipped = 0;
  if (options.direction === 'to-list' && options.format === 'sql-in-number') {
    const invalidResult = countMatching(processed, (item) => !isStrictNumber(item));
    invalidFound = invalidResult.count;
    if (invalidFound > 0) {
      warnings.push({
        code: 'non-numeric',
        count: invalidFound,
        samples: invalidResult.samples,
      });
      if (options.skipInvalidNumbers) {
        processed = processed.filter((item) => isStrictNumber(item));
        invalidSkipped = invalidFound;
      }
    }
  }

  // 6. Security & data quality warnings.
  if (options.direction === 'to-list' && processed.length > 0) {
    const quoteCheck = countMatching(processed, (item) => item.includes("'"));
    if (quoteCheck.count > 0 && (options.format === 'sql-in-string' || options.format === 'sql-values' || options.format === 'code-array')) {
      warnings.push({
        code: 'stray-quote',
        count: quoteCheck.count,
        samples: quoteCheck.samples,
      });
    }

    const injectionMatch = countMatching(processed, (item) =>
      SQL_INJECTION_PATTERNS.some((re) => re.test(item)),
    );
    if (
      injectionMatch.count > 0 &&
      (options.format === 'sql-in-string' || options.format === 'sql-in-number' || options.format === 'sql-values')
    ) {
      warnings.push({
        code: 'sql-injection-pattern',
        count: injectionMatch.count,
        samples: detectInjectionSamples(processed),
      });
    }
  }

  // 7. Format output.
  let output = '';
  let chunksGenerated = processed.length > 0 ? 1 : 0;

  if (options.direction === 'to-column') {
    if (processed.length === 0) {
      warnings.push({ code: 'reverse-no-tokens', count: 0, samples: [] });
    }
    output = processed.join('\n');
  } else if (processed.length > 0) {
    const col = options.columnName.trim();
    const op = options.sqlOperator === 'NOT IN' ? 'NOT IN' : 'IN';
    const isSqlIn = options.format === 'sql-in-string' || options.format === 'sql-in-number';

    if (isSqlIn) {
      const chunks = chunkArray(processed, options.chunkSize);
      chunksGenerated = chunks.length;

      if (chunks.length > 1) {
        warnings.push({
          code: 'oracle-chunked',
          count: chunks.length,
          samples: [String(options.chunkSize)],
        });
      } else if (options.chunkSize === 0 && processed.length > ORACLE_IN_LIMIT) {
        warnings.push({
          code: 'oracle-limit-exceeded',
          count: processed.length,
          samples: [String(ORACLE_IN_LIMIT)],
        });
      }

      const formattedChunks = chunks.map((chunk) => {
        const tokens =
          options.format === 'sql-in-string'
            ? chunk.map((item) => `'${escapeSqlString(item, options.sqlDialect)}'`)
            : chunk;
        const body = formatLines(tokens, ', ', options.itemsPerLine);
        const prefix = col ? `${col} ${op}` : op;
        if (options.itemsPerLine > 0 && chunk.length > options.itemsPerLine) {
          return `${prefix} (\n  ${body.replaceAll('\n', '\n  ')}\n)`;
        }
        return `${prefix} (${body})`;
      });

      const joiner = options.sqlOperator === 'NOT IN' ? '\nAND ' : '\nOR ';
      output = formattedChunks.join(joiner);
    } else if (options.format === 'sql-values') {
      const tokens = processed.map((item) => `('${escapeSqlString(item, options.sqlDialect)}')`);
      output = formatLines(tokens, ', ', options.itemsPerLine);
    } else if (options.format === 'delimited') {
      const delim = resolveDelimiter(options.delimiterPreset, options.customDelimiter);
      const wrapStr = options.wrap;
      const tokens = wrapStr ? processed.map((item) => `${wrapStr}${item}${wrapStr}`) : processed;
      output = formatLines(tokens, delim, options.itemsPerLine);
    } else if (options.format === 'json-array') {
      if (options.itemsPerLine === 1) {
        output = JSON.stringify(processed, null, 2);
      } else if (options.itemsPerLine > 1 && processed.length > options.itemsPerLine) {
        const tokens = processed.map((item) => JSON.stringify(item));
        const body = formatLines(tokens, ', ', options.itemsPerLine);
        output = `[\n  ${body.replaceAll('\n', '\n  ')}\n]`;
      } else {
        output = `[${processed.map((item) => JSON.stringify(item)).join(', ')}]`;
      }
    } else if (options.format === 'code-array') {
      const tokens = processed.map((item) => `'${escapeCodeSingleQuote(item)}'`);
      if (options.itemsPerLine > 0 && processed.length > options.itemsPerLine) {
        const body = formatLines(tokens, ', ', options.itemsPerLine);
        output = `[\n  ${body.replaceAll('\n', '\n  ')}\n]`;
      } else {
        output = `[${tokens.join(', ')}]`;
      }
    } else if (options.format === 'regex') {
      const tokens = processed.map((item) => escapeRegex(item));
      output = `(${tokens.join('|')})`;
    } else if (options.format === 'graphql') {
      const tokens = options.itemsPerLine > 0
        ? formatLines(processed, ', ', options.itemsPerLine)
        : processed.join(', ');
      if (options.itemsPerLine > 0 && processed.length > options.itemsPerLine) {
        output = `[\n  ${tokens.replaceAll('\n', '\n  ')}\n]`;
      } else {
        output = `[${tokens}]`;
      }
    } else if (options.format === 'html-li') {
      output = processed.map((item) => `<li>${escapeHtml(item)}</li>`).join('\n');
    }
  }

  const meta = getOutputMeta(options.direction, options.format);
  return {
    ok: true,
    output,
    items: processed,
    stats: {
      inputLines,
      validItems: processed.length,
      blanksSkipped,
      duplicatesRemoved,
      invalidFound,
      invalidSkipped,
      chunksGenerated,
      outputChars: output.length,
    },
    warnings,
    ...meta,
  };
}
