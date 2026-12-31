export const MAX_INPUT_LENGTH = 100_000;
export const MAX_COMPARE_LENGTH = 100_000;
export const MAX_LINES = 5_000;
export const DOWNLOAD_EXAMPLE_FILENAME = '.env.example';
export const DOWNLOAD_JSON_FILENAME = 'env.json';
export const DOWNLOAD_COMPOSE_FILENAME = 'docker-compose.env.yml';
export const DOWNLOAD_SHELL_FILENAME = 'env.sh';

export type Severity = 'error' | 'warning';
export type QuoteStyle = 'none' | 'single' | 'double';
export type MaskMode = 'empty' | 'placeholder' | 'asterisks';
export type OutputTab = 'example' | 'json' | 'compose' | 'shell' | 'compare';

export type IssueCode =
  | 'missingEquals'
  | 'emptyKey'
  | 'unclosedQuote'
  | 'invalidKey'
  | 'duplicateKey'
  | 'emptyValue'
  | 'unquotedWhitespace'
  | 'unquotedSpecialChars'
  | 'possibleSecret'
  | 'trailingGarbage';

export type ParseErrorCode = 'inputTooLong' | 'tooManyLines';

export type EnvIssue = {
  line: number;
  endLine?: number;
  severity: Severity;
  code: IssueCode;
  key?: string;
  lines?: number[];
};

export type EnvEntry = {
  key: string;
  value: string;
  rawValue: string;
  line: number;
  endLine: number;
  quote: QuoteStyle;
  hasExport: boolean;
  inlineComment: string;
  sensitive: boolean;
  isSafeKey: boolean;
};

export type EnvAstNode =
  | { kind: 'blank'; line: number; raw: string }
  | { kind: 'comment'; line: number; raw: string }
  | { kind: 'entry'; entry: EnvEntry; raw: string }
  | { kind: 'invalid'; line: number; raw: string };

export type EnvStats = {
  keysParsed: number;
  uniqueKeys: number;
  errorCount: number;
  warningCount: number;
  sensitiveCount: number;
  lineCount: number;
};

export type ParseResult =
  | {
      ok: true;
      entries: EnvEntry[];
      uniqueEntries: EnvEntry[];
      issues: EnvIssue[];
      nodes: EnvAstNode[];
      stats: EnvStats;
    }
  | {
      ok: false;
      error: ParseErrorCode;
    };

export type MaskOptions = {
  mode: MaskMode;
  preserveSafeKeys: boolean;
  preserveComments: boolean;
  preserveExport: boolean;
};

export type CompareResult =
  | {
      ok: true;
      missing: string[];
      extra: string[];
      empty: string[];
      matched: string[];
      templateKeys: number;
      actualKeys: number;
    }
  | {
      ok: false;
      error: ParseErrorCode;
    };

export const SAFE_KEYS: ReadonlySet<string> = new Set([
  'NODE_ENV',
  'APP_ENV',
  'ENV',
  'ENVIRONMENT',
  'PORT',
  'APP_PORT',
  'HOST',
  'HOSTNAME',
  'LOG_LEVEL',
  'DEBUG',
  'APP_DEBUG',
  'TZ',
  'TIMEZONE',
  'LOCALE',
  'LANG',
  'REGION',
  'APP_NAME',
  'API_VERSION',
  'WORKERS',
  'TIMEOUT',
]);

const STANDARD_KEY_RE = /^[A-Z_][A-Z0-9_]*$/;
const SHELL_KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const EXPORT_PREFIX_RE = /^\s*export\s+/;
const SENSITIVE_KEY_RE =
  /(?:SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY|PRIVKEY|API_KEY|APIKEY|ACCESS_KEY|AUTH_KEY|CLIENT_SECRET|WEBHOOK_SECRET|ENCRYPTION_KEY|SIGNING_KEY|CREDENTIAL|SMTP_PASS|DB_PASS|DATABASE_URL|REDIS_URL|MONGODB_URI|MONGO_URL)/;
const UNQUOTED_SPECIAL_RE = /[\s$&#]/;

export const SAMPLE_ENV = [
  '# Application settings (safe defaults)',
  'NODE_ENV=development',
  'PORT=3000 # HTTP server port',
  'LOG_LEVEL=info',
  'export APP_NAME="Lumi Demo App"',
  '',
  '# Placeholder credentials (fake demo values only)',
  'API_KEY=demo_example_value',
  'JWT_SECRET=demo_placeholder_not_real',
  'DATABASE_URL="postgres://demo_user:demo_pass@localhost:5432/demo_db"',
  'PRIVATE_KEY="-----BEGIN DEMO KEY-----\\nDEMO_LINE_ONE\\n-----END DEMO KEY-----"',
  '',
  '# Common issues caught by the validator',
  'debug_mode=true',
  'PORT=8080',
  'EMPTY_WEBHOOK=',
  'BAD_UNQUOTED=hello world & test',
  'COLOR=#2563eb',
  'BROKEN_LINE_NO_EQUALS',
].join('\n');

export const SAMPLE_ENV_EXAMPLE = [
  'NODE_ENV=development',
  'PORT=3000',
  'LOG_LEVEL=info',
  'APP_NAME=""',
  'API_KEY=<YOUR_API_KEY>',
  'JWT_SECRET=<YOUR_JWT_SECRET>',
  'DATABASE_URL=<YOUR_DATABASE_URL>',
  'SMTP_HOST=<YOUR_SMTP_HOST>',
  'EMPTY_WEBHOOK=""',
].join('\n');

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_RE.test(key.toUpperCase());
}

export function isSafeKey(key: string): boolean {
  return SAFE_KEYS.has(key.toUpperCase());
}

function splitInlineCommentAfterQuote(remainder: string): {
  inlineComment: string;
  hasTrailingGarbage: boolean;
} {
  const trimmed = remainder.trimStart();
  if (!trimmed) {
    return { inlineComment: '', hasTrailingGarbage: false };
  }
  if (trimmed.startsWith('#')) {
    return { inlineComment: trimmed, hasTrailingGarbage: false };
  }
  return { inlineComment: '', hasTrailingGarbage: true };
}

function parseQuotedValue(
  lines: readonly string[],
  startLineIdx: number,
  initialRest: string,
  quoteChar: '"' | "'",
): {
  closed: boolean;
  value: string;
  rawValue: string;
  inlineComment: string;
  hasTrailingGarbage: boolean;
  endLineIdx: number;
  rawLines: string[];
} {
  let value = '';
  let rawValue = quoteChar;
  let lineIdx = startLineIdx;
  let cursorText = initialRest.slice(1);
  const rawLines: string[] = [];

  while (lineIdx < lines.length) {
    let i = 0;
    while (i < cursorText.length) {
      const ch = cursorText[i]!;
      if (quoteChar === '"' && ch === '\\') {
        if (i + 1 < cursorText.length) {
          const next = cursorText[i + 1]!;
          rawValue += '\\' + next;
          if (next === 'n') {
            value += '\n';
          } else if (next === 'r') {
            value += '\r';
          } else if (next === 't') {
            value += '\t';
          } else if (next === '"' || next === '\\') {
            value += next;
          } else {
            value += '\\' + next;
          }
          i += 2;
          continue;
        }
        rawValue += ch;
        value += ch;
        i += 1;
        continue;
      }

      if (ch === quoteChar) {
        rawValue += quoteChar;
        const remainder = cursorText.slice(i + 1);
        const { inlineComment, hasTrailingGarbage } = splitInlineCommentAfterQuote(remainder);
        return {
          closed: true,
          value,
          rawValue,
          inlineComment,
          hasTrailingGarbage,
          endLineIdx: lineIdx,
          rawLines,
        };
      }

      rawValue += ch;
      value += ch;
      i += 1;
    }

    lineIdx += 1;
    if (lineIdx < lines.length) {
      value += '\n';
      rawValue += '\n';
      cursorText = lines[lineIdx]!;
      rawLines.push(cursorText);
    }
  }

  return {
    closed: false,
    value,
    rawValue,
    inlineComment: '',
    hasTrailingGarbage: false,
    endLineIdx: lines.length - 1,
    rawLines,
  };
}

function splitUnquotedValueAndComment(rawAfterEq: string): {
  valuePart: string;
  inlineComment: string;
  hasLeadingWhitespace: boolean;
  hasTrailingWhitespace: boolean;
} {
  const leadTrimmed = rawAfterEq.trimStart();
  const hasLeadingWhitespace = rawAfterEq.length !== leadTrimmed.length;

  // An inline comment starts at '#' when preceded by whitespace (e.g. "FOO=   # note" or "FOO=bar # note").
  // When '#' immediately follows '=' (e.g. "COLOR=#ff0000"), keep it in valuePart so unquoted '#' is warned.
  if (leadTrimmed.startsWith('#') && hasLeadingWhitespace) {
    return {
      valuePart: '',
      inlineComment: leadTrimmed,
      hasLeadingWhitespace: false,
      hasTrailingWhitespace: false,
    };
  }

  let commentIdx = -1;
  for (let i = 1; i < leadTrimmed.length; i += 1) {
    if (leadTrimmed[i] === '#' && /\s/.test(leadTrimmed[i - 1]!)) {
      commentIdx = i;
      break;
    }
  }

  if (commentIdx !== -1) {
    const beforeComment = leadTrimmed.slice(0, commentIdx);
    const valuePart = beforeComment.trimEnd();
    return {
      valuePart,
      inlineComment: leadTrimmed.slice(commentIdx),
      hasLeadingWhitespace: hasLeadingWhitespace && valuePart.length > 0,
      hasTrailingWhitespace: false,
    };
  }

  const valuePart = leadTrimmed.trimEnd();
  const hasTrailingWhitespace = leadTrimmed.length !== valuePart.length && valuePart.length > 0;
  return {
    valuePart,
    inlineComment: '',
    hasLeadingWhitespace: hasLeadingWhitespace && valuePart.length > 0,
    hasTrailingWhitespace,
  };
}

export function parseEnv(input: string): ParseResult {
  if (input.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: 'inputTooLong' };
  }

  if (input.length === 0) {
    return {
      ok: true,
      entries: [],
      uniqueEntries: [],
      issues: [],
      nodes: [],
      stats: {
        keysParsed: 0,
        uniqueKeys: 0,
        errorCount: 0,
        warningCount: 0,
        sensitiveCount: 0,
        lineCount: 0,
      },
    };
  }

  const normalized = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const lineTotal = normalized.endsWith('\n') ? lines.length - 1 : lines.length;
  if (lineTotal > MAX_LINES) {
    return { ok: false, error: 'tooManyLines' };
  }

  const entries: EnvEntry[] = [];
  const issues: EnvIssue[] = [];
  const nodes: EnvAstNode[] = [];
  const keyLines = new Map<string, number[]>();

  for (let idx = 0; idx < lines.length; idx += 1) {
    const lineNum = idx + 1;
    const rawLine = lines[idx]!;

    if (/^\s*$/.test(rawLine)) {
      nodes.push({ kind: 'blank', line: lineNum, raw: rawLine });
      continue;
    }

    if (/^\s*#/.test(rawLine)) {
      nodes.push({ kind: 'comment', line: lineNum, raw: rawLine });
      continue;
    }

    let body = rawLine;
    let hasExport = false;
    const exportMatch = EXPORT_PREFIX_RE.exec(rawLine);
    if (exportMatch) {
      hasExport = true;
      body = rawLine.slice(exportMatch[0].length);
    }

    const eqIndex = body.indexOf('=');
    if (eqIndex === -1) {
      issues.push({
        line: lineNum,
        severity: 'error',
        code: 'missingEquals',
      });
      nodes.push({ kind: 'invalid', line: lineNum, raw: rawLine });
      continue;
    }

    const rawKey = body.slice(0, eqIndex);
    const key = rawKey.trim();
    if (!key) {
      issues.push({
        line: lineNum,
        severity: 'error',
        code: 'emptyKey',
      });
      nodes.push({ kind: 'invalid', line: lineNum, raw: rawLine });
      continue;
    }

    if (!STANDARD_KEY_RE.test(key)) {
      issues.push({
        line: lineNum,
        severity: 'warning',
        code: 'invalidKey',
        key,
      });
    }

    const rawAfterEq = body.slice(eqIndex + 1);
    const afterEqTrimStart = rawAfterEq.trimStart();
    const firstChar = afterEqTrimStart[0];

    if (firstChar === '"' || firstChar === "'") {
      if (rawAfterEq.length !== afterEqTrimStart.length) {
        issues.push({
          line: lineNum,
          severity: 'warning',
          code: 'unquotedWhitespace',
          key,
        });
      }

      const quoted = parseQuotedValue(lines, idx, afterEqTrimStart, firstChar);
      const spannedRaw = [rawLine, ...quoted.rawLines].join('\n');

      if (!quoted.closed) {
        issues.push({
          line: lineNum,
          // lineTotal drops the empty slot that follows a final newline.
          endLine: Math.min(quoted.endLineIdx + 1, lineTotal),
          severity: 'error',
          code: 'unclosedQuote',
          key,
        });
        nodes.push({ kind: 'invalid', line: lineNum, raw: spannedRaw });
        idx = quoted.endLineIdx;
        continue;
      }

      if (quoted.hasTrailingGarbage) {
        issues.push({
          line: quoted.endLineIdx + 1,
          severity: 'warning',
          code: 'trailingGarbage',
          key,
        });
      }

      const safe = isSafeKey(key);
      const sensitive = quoted.value.length > 0 && !safe && isSensitiveKey(key);

      if (quoted.value.length === 0) {
        issues.push({
          line: lineNum,
          severity: 'warning',
          code: 'emptyValue',
          key,
        });
      } else if (sensitive) {
        issues.push({
          line: lineNum,
          severity: 'warning',
          code: 'possibleSecret',
          key,
        });
      }

      const entry: EnvEntry = {
        key,
        value: quoted.value,
        rawValue: quoted.rawValue,
        line: lineNum,
        endLine: quoted.endLineIdx + 1,
        quote: firstChar === '"' ? 'double' : 'single',
        hasExport,
        inlineComment: quoted.inlineComment,
        sensitive,
        isSafeKey: safe,
      };
      entries.push(entry);
      nodes.push({ kind: 'entry', entry, raw: spannedRaw });
      const seen = keyLines.get(key);
      if (seen) {
        seen.push(lineNum);
      } else {
        keyLines.set(key, [lineNum]);
      }
      idx = quoted.endLineIdx;
      continue;
    }

    const unquoted = splitUnquotedValueAndComment(rawAfterEq);

    if (unquoted.hasLeadingWhitespace || unquoted.hasTrailingWhitespace) {
      issues.push({
        line: lineNum,
        severity: 'warning',
        code: 'unquotedWhitespace',
        key,
      });
    }

    if (unquoted.valuePart.length > 0 && UNQUOTED_SPECIAL_RE.test(unquoted.valuePart)) {
      issues.push({
        line: lineNum,
        severity: 'warning',
        code: 'unquotedSpecialChars',
        key,
      });
    }

    const safe = isSafeKey(key);
    const sensitive = unquoted.valuePart.length > 0 && !safe && isSensitiveKey(key);

    if (unquoted.valuePart.length === 0) {
      issues.push({
        line: lineNum,
        severity: 'warning',
        code: 'emptyValue',
        key,
      });
    } else if (sensitive) {
      issues.push({
        line: lineNum,
        severity: 'warning',
        code: 'possibleSecret',
        key,
      });
    }

    const entry: EnvEntry = {
      key,
      value: unquoted.valuePart,
      rawValue: unquoted.valuePart,
      line: lineNum,
      endLine: lineNum,
      quote: 'none',
      hasExport,
      inlineComment: unquoted.inlineComment,
      sensitive,
      isSafeKey: safe,
    };
    entries.push(entry);
    nodes.push({ kind: 'entry', entry, raw: rawLine });
    const seen = keyLines.get(key);
    if (seen) {
      seen.push(lineNum);
    } else {
      keyLines.set(key, [lineNum]);
    }
  }

  for (const [key, occurrences] of keyLines.entries()) {
    if (occurrences.length > 1) {
      issues.push({
        line: occurrences[1]!,
        severity: 'warning',
        code: 'duplicateKey',
        key,
        lines: [...occurrences],
      });
    }
  }

  issues.sort((a, b) => {
    if (a.line !== b.line) return a.line - b.line;
    if (a.severity !== b.severity) return a.severity === 'error' ? -1 : 1;
    return compareAscii(a.code, b.code);
  });

  const lastByKey = new Map<string, EnvEntry>();
  for (const entry of entries) {
    lastByKey.set(entry.key, entry);
  }
  const uniqueEntries = [...lastByKey.values()];

  let errorCount = 0;
  let warningCount = 0;
  for (const issue of issues) {
    if (issue.severity === 'error') {
      errorCount += 1;
    } else {
      warningCount += 1;
    }
  }

  let sensitiveCount = 0;
  for (const entry of entries) {
    if (entry.sensitive) sensitiveCount += 1;
  }

  return {
    ok: true,
    entries,
    uniqueEntries,
    issues,
    nodes,
    stats: {
      keysParsed: entries.length,
      uniqueKeys: uniqueEntries.length,
      errorCount,
      warningCount,
      sensitiveCount,
      lineCount: lines.length,
    },
  };
}

function escapeDoubleQuoted(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
}

function formatPreservedEnvValue(entry: EnvEntry): string {
  if (entry.quote === 'double') {
    return `"${escapeDoubleQuoted(entry.value)}"`;
  }
  if (entry.quote === 'single') {
    if (entry.value.includes("'") || entry.value.includes('\n')) {
      return `"${escapeDoubleQuoted(entry.value)}"`;
    }
    return `'${entry.value}'`;
  }
  if (UNQUOTED_SPECIAL_RE.test(entry.value)) {
    return `"${escapeDoubleQuoted(entry.value)}"`;
  }
  return entry.value;
}

export function generateMaskedEnv(nodes: readonly EnvAstNode[], options: MaskOptions): string {
  const out: string[] = [];

  for (const node of nodes) {
    if (node.kind === 'blank') {
      if (options.preserveComments) {
        out.push('');
      }
      continue;
    }

    if (node.kind === 'comment') {
      if (options.preserveComments) {
        out.push(node.raw);
      }
      continue;
    }

    if (node.kind === 'invalid') {
      if (options.preserveComments) {
        out.push(`# [INVALID LINE ${node.line} REMOVED]`);
      }
      continue;
    }

    const { entry } = node;
    const prefix = options.preserveExport && entry.hasExport ? 'export ' : '';
    let maskedValue: string;
    if (options.preserveSafeKeys && entry.isSafeKey) {
      maskedValue = formatPreservedEnvValue(entry);
    } else if (options.mode === 'empty') {
      maskedValue = '""';
    } else if (options.mode === 'placeholder') {
      maskedValue = `<YOUR_${entry.key.toUpperCase()}>`;
    } else {
      maskedValue = '***';
    }

    const commentSuffix =
      options.preserveComments && entry.inlineComment ? ` ${entry.inlineComment}` : '';
    out.push(`${prefix}${entry.key}=${maskedValue}${commentSuffix}`);
  }

  return out.join('\n');
}

function getOrderedEntries(entries: readonly EnvEntry[], sortKeys: boolean): EnvEntry[] {
  const copy = [...entries];
  if (sortKeys) {
    copy.sort((a, b) => compareAscii(a.key, b.key));
  }
  return copy;
}

export function generateJsonOutput(entries: readonly EnvEntry[], sortKeys = true): string {
  const ordered = getOrderedEntries(entries, sortKeys);
  // fromEntries defines own properties, so a key such as __proto__ is kept.
  const record = Object.fromEntries(ordered.map((entry) => [entry.key, entry.value]));
  return JSON.stringify(record, null, 2);
}

function escapeComposeValue(value: string): string {
  return (
    value
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\$/g, '$$$$')
      .replace(/\r/g, '\\r')
      .replace(/\n/g, '\\n')
      .replace(/\t/g, '\\t')
      // Other control characters are not printable in YAML, so they become \xNN escapes.
      .replace(/[\u0000-\u001f\u007f-\u009f]/g, (ch) => {
        return '\\x' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0');
      })
  );
}

export function generateDockerComposeOutput(
  entries: readonly EnvEntry[],
  sortKeys = true,
): string {
  const ordered = getOrderedEntries(entries, sortKeys);
  if (ordered.length === 0) {
    return 'environment: {}';
  }
  const lines = ['environment:'];
  for (const entry of ordered) {
    lines.push(`  ${entry.key}: "${escapeComposeValue(entry.value)}"`);
  }
  return lines.join('\n');
}

function escapeShellSingleQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

export function generateShellExportOutput(entries: readonly EnvEntry[], sortKeys = true): string {
  const ordered = getOrderedEntries(entries, sortKeys);
  const lines: string[] = [];
  for (const entry of ordered) {
    if (!SHELL_KEY_RE.test(entry.key)) {
      lines.push(`# Skipped invalid shell identifier: ${entry.key}`);
      continue;
    }
    lines.push(`export ${entry.key}=${escapeShellSingleQuote(entry.value)}`);
  }
  return lines.join('\n');
}

export function compareEnvWithExample(actualInput: string, templateInput: string): CompareResult {
  if (actualInput.length > MAX_INPUT_LENGTH || templateInput.length > MAX_COMPARE_LENGTH) {
    return { ok: false, error: 'inputTooLong' };
  }

  const actualParsed = parseEnv(actualInput);
  if (!actualParsed.ok) {
    return { ok: false, error: actualParsed.error };
  }

  const templateParsed = parseEnv(templateInput);
  if (!templateParsed.ok) {
    return { ok: false, error: templateParsed.error };
  }

  const actualMap = new Map<string, string>();
  for (const entry of actualParsed.uniqueEntries) {
    actualMap.set(entry.key, entry.value);
  }

  const templateKeys = templateParsed.uniqueEntries.map((entry) => entry.key);
  const templateSet = new Set(templateKeys);

  const missing: string[] = [];
  const empty: string[] = [];
  const matched: string[] = [];

  for (const key of templateKeys) {
    if (!actualMap.has(key)) {
      missing.push(key);
    } else if (actualMap.get(key) === '') {
      empty.push(key);
    } else {
      matched.push(key);
    }
  }

  const extra: string[] = [];
  for (const key of actualMap.keys()) {
    if (!templateSet.has(key)) {
      extra.push(key);
    }
  }

  missing.sort(compareAscii);
  empty.sort(compareAscii);
  matched.sort(compareAscii);
  extra.sort(compareAscii);

  return {
    ok: true,
    missing,
    extra,
    empty,
    matched,
    templateKeys: templateKeys.length,
    actualKeys: actualMap.size,
  };
}
