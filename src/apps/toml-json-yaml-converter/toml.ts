export const MAX_INPUT_BYTES = 2 * 1024 * 1024;
export const MAX_NESTING_DEPTH = 64;

export type Mode = 'toml-to-json' | 'toml-to-yaml' | 'json-to-toml';
export type IndentOption = 2 | 4;
export type YamlQuoteStyle = 'auto' | 'single' | 'double';
export type TomlStyle = 'tables' | 'dotted';
export type PresetId = 'cargo' | 'pyproject' | 'hugo' | 'wrangler';

export type TomlDateKind = 'offset-datetime' | 'local-datetime' | 'local-date' | 'local-time';

export type TomlDate = {
  __tomlDate: TomlDateKind;
  value: string;
};

export type TomlPrimitive = string | number | boolean | null | TomlDate;
export type TomlValue = TomlPrimitive | TomlArray | TomlObject;
export type TomlArray = TomlValue[];
export type TomlObject = { [key: string]: TomlValue };

export type TomlErrorCode =
  | 'limit'
  | 'syntax'
  | 'unterminated-string'
  | 'unterminated-array'
  | 'unterminated-inline-table'
  | 'invalid-key'
  | 'invalid-table'
  | 'duplicate-key'
  | 'redefine-table'
  | 'inline-table-mutate'
  | 'invalid-number'
  | 'invalid-date'
  | 'invalid-escape'
  | 'missing-equals'
  | 'missing-bracket'
  | 'max-depth'
  | 'invalid-json'
  | 'root-not-object';

export type TomlParseError = {
  code: TomlErrorCode;
  message: string;
  line: number;
  col: number;
  snippet: string;
};

export type TomlWarningCode =
  | 'non-finite-float'
  | 'json-null-omitted'
  | 'comments-stripped';

export type TomlWarning = {
  code: TomlWarningCode;
  line: number;
  col: number;
  detail: string;
};

export type TypeCounts = {
  string: number;
  number: number;
  boolean: number;
  date: number;
  array: number;
  table: number;
  null: number;
};

export type ConversionStats = {
  keys: number;
  tables: number;
  arrayItems: number;
  maxDepth: number;
  comments: number;
  inputBytes: number;
  outputBytes: number;
  byteDelta: number;
  byteDeltaRatio: number;
  typeCounts: TypeCounts;
};

export type ConvertOptions = {
  mode: Mode;
  indent: IndentOption;
  minifyJson: boolean;
  sortKeys: boolean;
  tomlStyle: TomlStyle;
  yamlQuoteStyle: YamlQuoteStyle;
};

export type ConvertSuccess = {
  ok: true;
  output: string;
  value: TomlObject;
  stats: ConversionStats;
  warnings: TomlWarning[];
};

export type ConvertFailure = {
  ok: false;
  error: TomlParseError;
  warnings: TomlWarning[];
};

export type ConvertResult = ConvertSuccess | ConvertFailure;

export const PRESET_CONFIGS: Record<PresetId, string> = {
  cargo: `# Rust crate manifest
[package]
name = "runlumi-cli"
version = "1.4.2"
edition = "2021"
license = "MIT"
homepage = "https://runlumi.app/webapps/"
description = """
Fast local config converter \\
and validator for DevOps pipelines."""

[features]
default = ["yaml", "strict-dates"]
yaml = []
strict-dates = ["dep:time"]

[dependencies]
serde = { version = "1.0.215", features = ["derive"] }
toml = "0.8.19"
clap = { version = "4.5", features = ["derive"] }

[[bin]]
name = "lumi-toml"
path = "src/main.rs"

[[bin]]
name = "lumi-check"
path = "src/check.rs"

[profile.release]
opt-level = 3
lto = true
codegen-units = 1
strip = "symbols"
`,
  pyproject: `# Python project configuration (PEP 621)
[build-system]
requires = ["hatchling>=1.25.0"]
build-backend = "hatchling.build"

[project]
name = "lumi-config"
version = "0.9.0"
requires-python = ">=3.11"
readme = "README.md"
keywords = ["toml", "yaml", "json", "cli"]
dependencies = [
  "click>=8.1.7",
  "pydantic>=2.9.0",
]

[[project.authors]]
name = "RunLumi Engineering"
email = "dev@runlumi.app"

[project.urls]
Homepage = "https://runlumi.app/webapps/"

[project.optional-dependencies]
dev = ["pytest>=8.3", "ruff>=0.7"]

[tool.ruff]
line-length = 100
target-version = "py311"

[tool.ruff.lint]
select = ["E", "F", "I", "UP"]
ignore = ["E501"]
`,
  hugo: `# Static site configuration (Hugo / Astro)
title = "RunLumi Docs"
baseURL = "https://runlumi.app/webapps/"
languageCode = "en-us"
publishDate = 2026-04-15T09:30:00Z
paginate = 12
enableRobotsTXT = true

[params]
brand = "RunLumi"
accentColor = "#2563eb"
analytics.enabled = false
analytics.retentionDays = 30
footerNote = '''No tracking scripts, zero external calls.'''

[[menu.main]]
name = "Tools"
url = "/webapps/"
weight = 10

[[menu.main]]
name = "Guides"
url = "/webapps/guides/"
weight = 20

[markup.goldmark.renderer]
unsafe = false

[build]
writeStats = true
cacheExpiry = 0x10_00
`,
  wrangler: `# Cloudflare Workers deployment config
name = "runlumi-edge-api"
main = "src/worker.ts"
compatibility_date = 2026-01-15
compatibility_flags = ["nodejs_compat"]
workers_dev = false

[vars]
ENVIRONMENT = "staging"
MAX_PAYLOAD_BYTES = 2_097_152
FEATURE_MASK = 0b1011
LOG_SAMPLING = 0.25
TIMEOUT_LIMIT = inf

[[kv_namespaces]]
binding = "RATE_LIMIT_KV"
id = "0123456789abcdef0123456789abcdef"

[[d1_databases]]
binding = "CONFIG_DB"
database_name = "lumi_configs"
database_id = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"

[triggers]
crons = ["*/15 * * * *", "0 3 * * *"]

[env.production.vars]
ENVIRONMENT = "production"
LOG_SAMPLING = 0.05
`,
};

export function isTomlDate(value: unknown): value is TomlDate {
  return (
    typeof value === 'object' &&
    value !== null &&
    '__tomlDate' in value &&
    'value' in value &&
    typeof (value as TomlDate).value === 'string'
  );
}

export function isPlainObject(value: unknown): value is TomlObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && !isTomlDate(value);
}

export function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i++;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

class TomlError extends Error {
  readonly code: TomlErrorCode;
  readonly line: number;
  readonly col: number;

  constructor(code: TomlErrorCode, message: string, line: number, col: number) {
    super(message);
    this.code = code;
    this.line = line;
    this.col = col;
  }
}

function buildSnippet(source: string, line: number, col: number): string {
  const lines = source.split(/\r\n|\n|\r/);
  const idx = Math.max(0, Math.min(lines.length - 1, line - 1));
  const rawLine = lines[idx] ?? '';
  const lineNum = String(line);
  const caretCol = Math.max(1, col);
  const pad = ' '.repeat(lineNum.length);
  const pointer = ' '.repeat(Math.min(caretCol - 1, Math.max(0, rawLine.length))) + '^';
  return `${lineNum} | ${rawLine}\n${pad} | ${pointer}`;
}

function toParseError(source: string, err: unknown): TomlParseError {
  if (err instanceof TomlError) {
    return {
      code: err.code,
      message: err.message,
      line: err.line,
      col: err.col,
      snippet: buildSnippet(source, err.line, err.col),
    };
  }
  const msg = err instanceof Error ? err.message : String(err);
  return {
    code: 'syntax',
    message: msg,
    line: 1,
    col: 1,
    snippet: buildSnippet(source, 1, 1),
  };
}

// Track table metadata for strict TOML v1.0.0 redefinition rules
type NodeKind =
  | 'table-root'
  | 'table-explicit'
  | 'table-implicit'
  | 'table-dotted'
  | 'table-inline'
  | 'array-of-tables'
  | 'array-static'
  | 'scalar';

type TableMeta = {
  kind: NodeKind;
  children: Map<string, TableMeta>;
  /** For 'array-of-tables', metadata for the latest table element */
  elements?: TableMeta[];
};

function makeTableMeta(kind: NodeKind): TableMeta {
  return {
    kind,
    children: new Map(),
    elements: kind === 'array-of-tables' ? [] : undefined,
  };
}

function isBareKeyChar(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return (
    (c >= 0x41 && c <= 0x5a) || // A-Z
    (c >= 0x61 && c <= 0x7a) || // a-z
    (c >= 0x30 && c <= 0x39) || // 0-9
    c === 0x5f || // _
    c === 0x2d // -
  );
}

function isControlCharDisallowed(code: number, allowNewline: boolean): boolean {
  if (code === 0x09) return false; // tab allowed
  if (allowNewline && (code === 0x0a || code === 0x0d)) return false;
  return (code >= 0x00 && code <= 0x1f) || code === 0x7f;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 1:
    case 3:
    case 5:
    case 7:
    case 8:
    case 10:
    case 12:
      return 31;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    case 2:
      return isLeapYear(year) ? 29 : 28;
    default:
      return 0;
  }
}

function validateDateParts(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12) return false;
  const maxDay = daysInMonth(year, month);
  return day >= 1 && day <= maxDay;
}

function validateTimeParts(hour: number, minute: number, second: number): boolean {
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59 && second >= 0 && second <= 60;
}

function validateOffsetParts(hour: number, minute: number): boolean {
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

function validateUnderscores(raw: string, allowLeadingSign: boolean): boolean {
  const s = allowLeadingSign && (raw[0] === '+' || raw[0] === '-') ? raw.slice(1) : raw;
  if (s.length === 0) return false;
  if (s.startsWith('_') || s.endsWith('_') || s.includes('__')) return false;
  return true;
}

class TomlParser {
  private readonly src: string;
  private readonly len: number;
  private pos = 0;
  private line = 1;
  private col = 1;
  public commentCount = 0;

  private readonly root: TomlObject = Object.create(null) as TomlObject;
  private readonly rootMeta: TableMeta = makeTableMeta('table-root');
  private currentObj: TomlObject;
  private currentMeta: TableMeta;

  constructor(source: string) {
    // Normalize CRLF -> LF for consistent parsing while preserving accurate line numbers
    this.src = source.replace(/\r\n/g, '\n');
    this.len = this.src.length;
    this.currentObj = this.root;
    this.currentMeta = this.rootMeta;
  }

  private peek(offset = 0): string {
    return this.pos + offset < this.len ? this.src[this.pos + offset] : '';
  }

  private eof(): boolean {
    return this.pos >= this.len;
  }

  private advance(): string {
    const ch = this.src[this.pos++];
    if (ch === '\n') {
      this.line++;
      this.col = 1;
    } else {
      this.col++;
    }
    return ch;
  }

  private fail(code: TomlErrorCode, message: string, line = this.line, col = this.col): never {
    throw new TomlError(code, message, line, col);
  }

  private skipWs(): void {
    while (!this.eof()) {
      const ch = this.peek();
      if (ch === ' ' || ch === '\t') {
        this.advance();
      } else {
        break;
      }
    }
  }

  private skipComment(): void {
    if (this.peek() !== '#') return;
    this.commentCount++;
    this.advance(); // '#'
    while (!this.eof() && this.peek() !== '\n') {
      const code = this.src.charCodeAt(this.pos);
      if (isControlCharDisallowed(code, false)) {
        this.fail('syntax', `Invalid control character U+${code.toString(16).toUpperCase().padStart(4, '0')} in comment`);
      }
      this.advance();
    }
  }

  private skipWsAndNewlinesAndComments(): void {
    while (!this.eof()) {
      const ch = this.peek();
      if (ch === ' ' || ch === '\t' || ch === '\n') {
        this.advance();
      } else if (ch === '\r') {
        this.fail('syntax', 'Bare carriage return (CR) is not allowed in TOML');
      } else if (ch === '#') {
        this.skipComment();
      } else {
        break;
      }
    }
  }

  private expectLineEnd(): void {
    this.skipWs();
    if (this.eof()) return;
    const ch = this.peek();
    if (ch === '#') {
      this.skipComment();
    }
    if (this.eof()) return;
    if (this.peek() === '\n') {
      this.advance();
      return;
    }
    if (this.peek() === '\r') {
      this.fail('syntax', 'Bare carriage return (CR) is not allowed in TOML');
    }
    this.fail('syntax', `Expected newline or end of file, found "${this.peek()}"`);
  }

  public parse(): TomlObject {
    while (!this.eof()) {
      this.skipWsAndNewlinesAndComments();
      if (this.eof()) break;

      const ch = this.peek();
      if (ch === '[') {
        if (this.peek(1) === '[') {
          this.parseArrayTableHeader();
        } else {
          this.parseTableHeader();
        }
        this.expectLineEnd();
      } else {
        this.parseKeyValue(this.currentObj, this.currentMeta, 1);
        this.expectLineEnd();
      }
    }
    return this.root;
  }

  private parseEscapeSequence(): string {
    const escLine = this.line;
    const escCol = this.col;
    if (this.eof()) {
      this.fail('invalid-escape', 'Unterminated escape sequence', escLine, escCol);
    }
    const ch = this.advance();
    switch (ch) {
      case 'b':
        return '\b';
      case 't':
        return '\t';
      case 'n':
        return '\n';
      case 'f':
        return '\f';
      case 'r':
        return '\r';
      case '"':
        return '"';
      case '\\':
        return '\\';
      case 'u':
        return this.parseUnicodeEscape(4, escLine, escCol);
      case 'U':
        return this.parseUnicodeEscape(8, escLine, escCol);
      default:
        this.fail('invalid-escape', `Unknown escape sequence "\\${ch}"`, escLine, escCol);
    }
  }

  private parseUnicodeEscape(digits: number, line: number, col: number): string {
    let hex = '';
    for (let i = 0; i < digits; i++) {
      if (this.eof()) {
        this.fail('invalid-escape', `Incomplete Unicode escape \\${digits === 4 ? 'u' : 'U'}${hex}`, line, col);
      }
      const ch = this.advance();
      if (!/[0-9A-Fa-f]/.test(ch)) {
        this.fail('invalid-escape', `Invalid hex digit "${ch}" in Unicode escape`, line, col);
      }
      hex += ch;
    }
    const codePoint = parseInt(hex, 16);
    if (codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) {
      this.fail('invalid-escape', `Invalid Unicode scalar value U+${hex.toUpperCase()}`, line, col);
    }
    return String.fromCodePoint(codePoint);
  }

  private parseBasicString(): string {
    const startLine = this.line;
    const startCol = this.col;
    this.advance(); // '"'
    let out = '';
    while (!this.eof()) {
      const ch = this.peek();
      if (ch === '"') {
        this.advance();
        return out;
      }
      if (ch === '\n' || ch === '\r') {
        this.fail('unterminated-string', 'Basic string cannot contain unescaped newline', startLine, startCol);
      }
      if (ch === '\\') {
        this.advance();
        out += this.parseEscapeSequence();
      } else {
        const code = this.src.charCodeAt(this.pos);
        if (isControlCharDisallowed(code, false)) {
          this.fail('syntax', `Invalid control character U+${code.toString(16).toUpperCase().padStart(4, '0')} in string`);
        }
        out += this.advance();
      }
    }
    this.fail('unterminated-string', 'Unterminated basic string', startLine, startCol);
  }

  private parseMultilineBasicString(): string {
    const startLine = this.line;
    const startCol = this.col;
    this.advance();
    this.advance();
    this.advance(); // '"""'

    // Per TOML 1.0.0: trim a newline immediately following opening delimiter
    if (this.peek() === '\n') {
      this.advance();
    }

    let out = '';
    while (!this.eof()) {
      const ch = this.peek();
      if (ch === '"') {
        let quoteCount = 0;
        while (this.peek(quoteCount) === '"') quoteCount++;
        if (quoteCount >= 3) {
          const extra = quoteCount - 3;
          if (extra > 2) {
            this.fail('syntax', 'Too many consecutive quotes inside multiline basic string');
          }
          for (let i = 0; i < extra; i++) out += this.advance();
          this.advance();
          this.advance();
          this.advance();
          return out;
        }
        out += this.advance();
        continue;
      }
      if (ch === '\\') {
        const escLine = this.line;
        const escCol = this.col;
        this.advance();
        // Line-ending backslash trims trailing whitespace and subsequent newlines/whitespace
        let look = 0;
        while (this.peek(look) === ' ' || this.peek(look) === '\t') look++;
        if (this.peek(look) === '\n') {
          while (!this.eof() && (this.peek() === ' ' || this.peek() === '\t' || this.peek() === '\n')) {
            this.advance();
          }
          continue;
        }
        if (this.peek() === '\r') {
          this.fail('syntax', 'Bare carriage return (CR) is not allowed in multiline string', escLine, escCol);
        }
        out += this.parseEscapeSequence();
        continue;
      }
      const code = this.src.charCodeAt(this.pos);
      if (isControlCharDisallowed(code, true)) {
        this.fail('syntax', `Invalid control character U+${code.toString(16).toUpperCase().padStart(4, '0')} in multiline string`);
      }
      out += this.advance();
    }
    this.fail('unterminated-string', 'Unterminated multiline basic string', startLine, startCol);
  }

  private parseLiteralString(): string {
    const startLine = this.line;
    const startCol = this.col;
    this.advance(); // "'"
    let out = '';
    while (!this.eof()) {
      const ch = this.peek();
      if (ch === "'") {
        this.advance();
        return out;
      }
      if (ch === '\n' || ch === '\r') {
        this.fail('unterminated-string', 'Literal string cannot contain newline', startLine, startCol);
      }
      const code = this.src.charCodeAt(this.pos);
      if (isControlCharDisallowed(code, false)) {
        this.fail('syntax', `Invalid control character U+${code.toString(16).toUpperCase().padStart(4, '0')} in literal string`);
      }
      out += this.advance();
    }
    this.fail('unterminated-string', 'Unterminated literal string', startLine, startCol);
  }

  private parseMultilineLiteralString(): string {
    const startLine = this.line;
    const startCol = this.col;
    this.advance();
    this.advance();
    this.advance(); // "'''"

    if (this.peek() === '\n') {
      this.advance();
    }

    let out = '';
    while (!this.eof()) {
      const ch = this.peek();
      if (ch === "'") {
        let quoteCount = 0;
        while (this.peek(quoteCount) === "'") quoteCount++;
        if (quoteCount >= 3) {
          const extra = quoteCount - 3;
          if (extra > 2) {
            this.fail('syntax', 'Too many consecutive apostrophes inside multiline literal string');
          }
          for (let i = 0; i < extra; i++) out += this.advance();
          this.advance();
          this.advance();
          this.advance();
          return out;
        }
        out += this.advance();
        continue;
      }
      const code = this.src.charCodeAt(this.pos);
      if (isControlCharDisallowed(code, true)) {
        this.fail('syntax', `Invalid control character U+${code.toString(16).toUpperCase().padStart(4, '0')} in multiline literal string`);
      }
      out += this.advance();
    }
    this.fail('unterminated-string', 'Unterminated multiline literal string', startLine, startCol);
  }

  private parseKeyPart(): string {
    const ch = this.peek();
    if (ch === '"') {
      if (this.peek(1) === '"' && this.peek(2) === '"') {
        this.fail('invalid-key', 'Multiline strings cannot be used as keys');
      }
      return this.parseBasicString();
    }
    if (ch === "'") {
      if (this.peek(1) === "'" && this.peek(2) === "'") {
        this.fail('invalid-key', 'Multiline literal strings cannot be used as keys');
      }
      return this.parseLiteralString();
    }
    let key = '';
    while (!this.eof() && isBareKeyChar(this.peek())) {
      key += this.advance();
    }
    if (!key) {
      this.fail('invalid-key', `Expected key name, found "${ch || 'EOF'}"`);
    }
    return key;
  }

  private parseKeyPath(): string[] {
    const parts: string[] = [];
    this.skipWs();
    parts.push(this.parseKeyPart());
    while (true) {
      this.skipWs();
      if (this.peek() === '.') {
        this.advance();
        this.skipWs();
        parts.push(this.parseKeyPart());
      } else {
        break;
      }
    }
    return parts;
  }

  private parseTableHeader(): void {
    const startLine = this.line;
    const startCol = this.col;
    this.advance(); // '['
    const parts = this.parseKeyPath();
    this.skipWs();
    if (this.peek() !== ']') {
      this.fail('missing-bracket', `Expected closing "]" for table [${parts.join('.')}]`);
    }
    this.advance(); // ']'
    if (parts.length > MAX_NESTING_DEPTH) {
      this.fail('max-depth', `Maximum nesting depth (${MAX_NESTING_DEPTH}) exceeded`, startLine, startCol);
    }

    let targetObj = this.root;
    let targetMeta = this.rootMeta;

    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      const isLast = i === parts.length - 1;
      const existing = targetMeta.children.get(seg);

      if (!existing) {
        const newObj: TomlObject = Object.create(null) as TomlObject;
        const newMeta = makeTableMeta(isLast ? 'table-explicit' : 'table-implicit');
        targetObj[seg] = newObj;
        targetMeta.children.set(seg, newMeta);
        targetObj = newObj;
        targetMeta = newMeta;
      } else if (existing.kind === 'array-of-tables') {
        if (isLast) {
          this.fail('redefine-table', `Cannot redefine array of tables [[${parts.join('.')}]] as a standard table`, startLine, startCol);
        }
        const arr = targetObj[seg] as TomlArray;
        const elems = existing.elements!;
        targetObj = arr[arr.length - 1] as TomlObject;
        targetMeta = elems[elems.length - 1];
      } else if (existing.kind === 'table-inline') {
        this.fail('inline-table-mutate', `Cannot mutate inline table "${parts.slice(0, i + 1).join('.')}"`, startLine, startCol);
      } else if (existing.kind === 'scalar' || existing.kind === 'array-static') {
        this.fail('redefine-table', `Cannot redefine non-table key "${parts.slice(0, i + 1).join('.')}" as a table`, startLine, startCol);
      } else if (isLast) {
        if (existing.kind === 'table-explicit') {
          this.fail('redefine-table', `Table [${parts.join('.')}] is already defined`, startLine, startCol);
        }
        if (existing.kind === 'table-dotted') {
          this.fail('redefine-table', `Cannot reopen table [${parts.join('.')}] previously defined with dotted keys`, startLine, startCol);
        }
        // table-implicit -> promote to table-explicit
        existing.kind = 'table-explicit';
        targetObj = targetObj[seg] as TomlObject;
        targetMeta = existing;
      } else {
        targetObj = targetObj[seg] as TomlObject;
        targetMeta = existing;
      }
    }

    this.currentObj = targetObj;
    this.currentMeta = targetMeta;
  }

  private parseArrayTableHeader(): void {
    const startLine = this.line;
    const startCol = this.col;
    this.advance();
    this.advance(); // '[['
    const parts = this.parseKeyPath();
    this.skipWs();
    if (this.peek() !== ']' || this.peek(1) !== ']') {
      this.fail('missing-bracket', `Expected closing "]]" for array of tables [[${parts.join('.')}]]`);
    }
    this.advance();
    this.advance(); // ']]'
    if (parts.length > MAX_NESTING_DEPTH) {
      this.fail('max-depth', `Maximum nesting depth (${MAX_NESTING_DEPTH}) exceeded`, startLine, startCol);
    }

    let targetObj = this.root;
    let targetMeta = this.rootMeta;

    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      const isLast = i === parts.length - 1;
      const existing = targetMeta.children.get(seg);

      if (!isLast) {
        if (!existing) {
          const newObj: TomlObject = Object.create(null) as TomlObject;
          const newMeta = makeTableMeta('table-implicit');
          targetObj[seg] = newObj;
          targetMeta.children.set(seg, newMeta);
          targetObj = newObj;
          targetMeta = newMeta;
        } else if (existing.kind === 'array-of-tables') {
          const arr = targetObj[seg] as TomlArray;
          const elems = existing.elements!;
          targetObj = arr[arr.length - 1] as TomlObject;
          targetMeta = elems[elems.length - 1];
        } else if (existing.kind === 'table-inline') {
          this.fail('inline-table-mutate', `Cannot mutate inline table "${parts.slice(0, i + 1).join('.')}"`, startLine, startCol);
        } else if (existing.kind === 'scalar' || existing.kind === 'array-static') {
          this.fail('redefine-table', `Cannot redefine non-table key "${parts.slice(0, i + 1).join('.')}" as a table`, startLine, startCol);
        } else {
          targetObj = targetObj[seg] as TomlObject;
          targetMeta = existing;
        }
      } else {
        if (!existing) {
          const newArr: TomlArray = [];
          const arrMeta = makeTableMeta('array-of-tables');
          const elemObj: TomlObject = Object.create(null) as TomlObject;
          const elemMeta = makeTableMeta('table-explicit');
          newArr.push(elemObj);
          arrMeta.elements!.push(elemMeta);
          targetObj[seg] = newArr;
          targetMeta.children.set(seg, arrMeta);
          targetObj = elemObj;
          targetMeta = elemMeta;
        } else if (existing.kind === 'array-of-tables') {
          const arr = targetObj[seg] as TomlArray;
          const elemObj: TomlObject = Object.create(null) as TomlObject;
          const elemMeta = makeTableMeta('table-explicit');
          arr.push(elemObj);
          existing.elements!.push(elemMeta);
          targetObj = elemObj;
          targetMeta = elemMeta;
        } else {
          this.fail('redefine-table', `Cannot append [[${parts.join('.')}]] to existing non-array-of-tables key`, startLine, startCol);
        }
      }
    }

    this.currentObj = targetObj;
    this.currentMeta = targetMeta;
  }

  private parseKeyValue(container: TomlObject, containerMeta: TableMeta, depth: number): void {
    const startLine = this.line;
    const startCol = this.col;
    const parts = this.parseKeyPath();
    this.skipWs();
    if (this.peek() !== '=') {
      this.fail('missing-equals', `Expected "=" after key "${parts.join('.')}"`);
    }
    this.advance(); // '='
    this.skipWs();

    if (depth + parts.length - 1 > MAX_NESTING_DEPTH) {
      this.fail('max-depth', `Maximum nesting depth (${MAX_NESTING_DEPTH}) exceeded`, startLine, startCol);
    }

    const value = this.parseValue(depth + parts.length - 1);
    const valKind: NodeKind = isPlainObject(value)
      ? 'table-inline'
      : Array.isArray(value)
        ? 'array-static'
        : 'scalar';

    let targetObj = container;
    let targetMeta = containerMeta;

    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      const existing = targetMeta.children.get(seg);
      if (!existing) {
        const subObj: TomlObject = Object.create(null) as TomlObject;
        const subMeta = makeTableMeta('table-dotted');
        targetObj[seg] = subObj;
        targetMeta.children.set(seg, subMeta);
        targetObj = subObj;
        targetMeta = subMeta;
      } else if (existing.kind === 'table-inline') {
        this.fail('inline-table-mutate', `Cannot mutate inline table "${parts.slice(0, i + 1).join('.')}"`, startLine, startCol);
      } else if (existing.kind === 'table-explicit') {
        this.fail('redefine-table', `Cannot add dotted key to already-defined table [${parts.slice(0, i + 1).join('.')}]`, startLine, startCol);
      } else if (existing.kind !== 'table-dotted') {
        this.fail('redefine-table', `Cannot use "${parts.slice(0, i + 1).join('.')}" as a table — already assigned a value`, startLine, startCol);
      } else {
        targetObj = targetObj[seg] as TomlObject;
        targetMeta = existing;
      }
    }

    const leaf = parts[parts.length - 1];
    if (targetMeta.children.has(leaf)) {
      this.fail('duplicate-key', `Duplicate key "${parts.join('.')}"`, startLine, startCol);
    }
    targetObj[leaf] = value;
    targetMeta.children.set(leaf, makeTableMeta(valKind));
  }

  private parseValue(depth: number): TomlValue {
    if (depth > MAX_NESTING_DEPTH) {
      this.fail('max-depth', `Maximum nesting depth (${MAX_NESTING_DEPTH}) exceeded`);
    }
    if (this.eof()) {
      this.fail('syntax', 'Expected value, found end of file');
    }
    const ch = this.peek();
    if (ch === '"') {
      if (this.peek(1) === '"' && this.peek(2) === '"') {
        return this.parseMultilineBasicString();
      }
      return this.parseBasicString();
    }
    if (ch === "'") {
      if (this.peek(1) === "'" && this.peek(2) === "'") {
        return this.parseMultilineLiteralString();
      }
      return this.parseLiteralString();
    }
    if (ch === '[') {
      return this.parseArray(depth);
    }
    if (ch === '{') {
      return this.parseInlineTable(depth);
    }
    return this.parseBareValue();
  }

  private parseArray(depth: number): TomlArray {
    const startLine = this.line;
    const startCol = this.col;
    this.advance(); // '['
    const arr: TomlArray = [];

    while (true) {
      this.skipWsAndNewlinesAndComments();
      if (this.eof()) {
        this.fail('unterminated-array', 'Unterminated array', startLine, startCol);
      }
      if (this.peek() === ']') {
        this.advance();
        return arr;
      }
      arr.push(this.parseValue(depth + 1));
      this.skipWsAndNewlinesAndComments();
      if (this.eof()) {
        this.fail('unterminated-array', 'Unterminated array', startLine, startCol);
      }
      if (this.peek() === ',') {
        this.advance();
        continue;
      }
      if (this.peek() === ']') {
        this.advance();
        return arr;
      }
      this.fail('syntax', `Expected "," or "]" in array, found "${this.peek()}"`);
    }
  }

  private parseInlineTable(depth: number): TomlObject {
    const startLine = this.line;
    const startCol = this.col;
    this.advance(); // '{'
    const obj: TomlObject = Object.create(null) as TomlObject;
    const meta = makeTableMeta('table-inline');

    this.skipWs();
    if (this.peek() === '}') {
      this.advance();
      return obj;
    }

    while (true) {
      this.skipWs();
      if (this.eof() || this.peek() === '\n') {
        this.fail('unterminated-inline-table', 'Inline table must be closed on the same line', startLine, startCol);
      }
      if (this.peek() === '}') {
        this.fail('syntax', 'Trailing comma is not allowed in inline tables (TOML v1.0.0)');
      }
      this.parseKeyValue(obj, meta, depth + 1);
      this.skipWs();
      if (this.peek() === '}') {
        this.advance();
        return obj;
      }
      if (this.peek() === ',') {
        this.advance();
        continue;
      }
      this.fail('unterminated-inline-table', `Expected "," or "}" in inline table, found "${this.peek() || 'EOF'}"`, startLine, startCol);
    }
  }

  private parseBareValue(): TomlPrimitive {
    const startLine = this.line;
    const startCol = this.col;
    let raw = '';
    while (!this.eof()) {
      const ch = this.peek();
      if (ch === '\n' || ch === '\r' || ch === ',' || ch === ']' || ch === '}' || ch === '#') {
        break;
      }
      // Handle RFC 3339 space-separated date-time: "1979-05-27 07:32:00Z"
      if (ch === ' ' || ch === '\t') {
        if (
          ch === ' ' &&
          /^\d{4}-\d{2}-\d{2}$/.test(raw) &&
          this.pos + 2 < this.len &&
          /\d/.test(this.src[this.pos + 1]) &&
          /\d/.test(this.src[this.pos + 2])
        ) {
          raw += this.advance();
          continue;
        }
        break;
      }
      raw += this.advance();
    }

    if (!raw) {
      this.fail('syntax', 'Expected a value', startLine, startCol);
    }

    // Booleans
    if (raw === 'true') return true;
    if (raw === 'false') return false;

    // Special floats
    if (raw === 'inf' || raw === '+inf') return Infinity;
    if (raw === '-inf') return -Infinity;
    if (raw === 'nan' || raw === '+nan' || raw === '-nan') return NaN;

    // Dates / Times (RFC 3339)
    const offsetDt = /^(\d{4})-(\d{2})-(\d{2})[Tt ](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?([Zz]|([+-])(\d{2}):(\d{2}))$/.exec(raw);
    if (offsetDt) {
      const [, y, mo, d, h, mi, s, , , , oh, om] = offsetDt;
      if (!validateDateParts(Number(y), Number(mo), Number(d))) {
        this.fail('invalid-date', `Invalid calendar date in "${raw}"`, startLine, startCol);
      }
      if (!validateTimeParts(Number(h), Number(mi), Number(s))) {
        this.fail('invalid-date', `Invalid time in "${raw}"`, startLine, startCol);
      }
      if (oh !== undefined && !validateOffsetParts(Number(oh), Number(om))) {
        this.fail('invalid-date', `Invalid timezone offset in "${raw}"`, startLine, startCol);
      }
      return { __tomlDate: 'offset-datetime', value: raw };
    }

    const localDt = /^(\d{4})-(\d{2})-(\d{2})[Tt ](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?$/.exec(raw);
    if (localDt) {
      const [, y, mo, d, h, mi, s] = localDt;
      if (!validateDateParts(Number(y), Number(mo), Number(d))) {
        this.fail('invalid-date', `Invalid calendar date in "${raw}"`, startLine, startCol);
      }
      if (!validateTimeParts(Number(h), Number(mi), Number(s))) {
        this.fail('invalid-date', `Invalid time in "${raw}"`, startLine, startCol);
      }
      return { __tomlDate: 'local-datetime', value: raw };
    }

    const localDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (localDate) {
      const [, y, mo, d] = localDate;
      if (!validateDateParts(Number(y), Number(mo), Number(d))) {
        this.fail('invalid-date', `Invalid calendar date "${raw}"`, startLine, startCol);
      }
      return { __tomlDate: 'local-date', value: raw };
    }

    const localTime = /^(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?$/.exec(raw);
    if (localTime) {
      const [, h, mi, s] = localTime;
      if (!validateTimeParts(Number(h), Number(mi), Number(s))) {
        this.fail('invalid-date', `Invalid local time "${raw}"`, startLine, startCol);
      }
      return { __tomlDate: 'local-time', value: raw };
    }

    // Hex / Octal / Binary integers
    if (/^0x[0-9A-Fa-f_]+$/.test(raw)) {
      const digits = raw.slice(2);
      if (!validateUnderscores(digits, false)) {
        this.fail('invalid-number', `Invalid underscore placement in hex integer "${raw}"`, startLine, startCol);
      }
      return parseInt(digits.replaceAll('_', ''), 16);
    }
    if (/^0o[0-7_]+$/.test(raw)) {
      const digits = raw.slice(2);
      if (!validateUnderscores(digits, false)) {
        this.fail('invalid-number', `Invalid underscore placement in octal integer "${raw}"`, startLine, startCol);
      }
      return parseInt(digits.replaceAll('_', ''), 8);
    }
    if (/^0b[01_]+$/.test(raw)) {
      const digits = raw.slice(2);
      if (!validateUnderscores(digits, false)) {
        this.fail('invalid-number', `Invalid underscore placement in binary integer "${raw}"`, startLine, startCol);
      }
      return parseInt(digits.replaceAll('_', ''), 2);
    }

    // Reject signed hex/oct/bin
    if (/^[+-]0[xob]/i.test(raw)) {
      this.fail('invalid-number', `Hex, octal, and binary integers cannot have a sign: "${raw}"`, startLine, startCol);
    }

    // Decimal integer
    if (/^[+-]?[0-9_]+$/.test(raw)) {
      if (!validateUnderscores(raw, true)) {
        this.fail('invalid-number', `Invalid underscore placement in integer "${raw}"`, startLine, startCol);
      }
      const unsigned = raw[0] === '+' || raw[0] === '-' ? raw.slice(1) : raw;
      if (unsigned.length > 1 && unsigned.startsWith('0')) {
        this.fail('invalid-number', `Leading zeros are not allowed in decimal integer "${raw}"`, startLine, startCol);
      }
      const clean = raw.replaceAll('_', '');
      const num = Number(clean);
      if (Number.isNaN(num)) {
        this.fail('invalid-number', `Invalid integer "${raw}"`, startLine, startCol);
      }
      return num === 0 && raw.startsWith('-') ? -0 : num;
    }

    // Float
    const floatMatch = /^([+-]?[0-9_]+)(?:\.([0-9_]+))?(?:[eE]([+-]?[0-9_]+))?$/.exec(raw);
    if (floatMatch && (floatMatch[2] !== undefined || floatMatch[3] !== undefined)) {
      const [, intPart, fracPart, expPart] = floatMatch;
      if (!validateUnderscores(intPart, true)) {
        this.fail('invalid-number', `Invalid underscore in float integer part "${raw}"`, startLine, startCol);
      }
      const unsignedInt = intPart[0] === '+' || intPart[0] === '-' ? intPart.slice(1) : intPart;
      if (unsignedInt.length > 1 && unsignedInt.startsWith('0')) {
        this.fail('invalid-number', `Leading zeros are not allowed in float "${raw}"`, startLine, startCol);
      }
      if (fracPart !== undefined && !validateUnderscores(fracPart, false)) {
        this.fail('invalid-number', `Invalid underscore in float fraction "${raw}"`, startLine, startCol);
      }
      if (expPart !== undefined && !validateUnderscores(expPart, true)) {
        this.fail('invalid-number', `Invalid underscore in float exponent "${raw}"`, startLine, startCol);
      }
      const clean = raw.replaceAll('_', '');
      const num = Number(clean);
      if (Number.isNaN(num)) {
        this.fail('invalid-number', `Invalid float "${raw}"`, startLine, startCol);
      }
      return num;
    }

    this.fail('syntax', `Invalid value "${raw}"`, startLine, startCol);
  }
}

export function parseToml(source: string): { value: TomlObject; comments: number } {
  if (utf8ByteLength(source) > MAX_INPUT_BYTES) {
    throw new TomlError('limit', 'Input exceeds the 2 MB size limit', 1, 1);
  }
  const parser = new TomlParser(source);
  const value = parser.parse();
  return { value, comments: parser.commentCount };
}

function sortKeysDeep(value: TomlValue, sortKeys: boolean): TomlValue {
  if (Array.isArray(value)) {
    return value.map((item) => sortKeysDeep(item, sortKeys));
  }
  if (isPlainObject(value)) {
    const obj = value as Record<string, TomlValue>;
    const keys = Object.keys(obj);
    if (sortKeys) {
      keys.sort((a, b) => a.localeCompare(b, 'en'));
    }
    const out: TomlObject = Object.create(null) as TomlObject;
    for (const k of keys) {
      out[k] = sortKeysDeep(obj[k], sortKeys);
    }
    return out;
  }
  return value;
}

function collectStats(root: TomlObject): Omit<ConversionStats, 'comments' | 'inputBytes' | 'outputBytes' | 'byteDelta' | 'byteDeltaRatio'> {
  let keys = 0;
  let tables = 0;
  let arrayItems = 0;
  let maxDepth = 0;
  const typeCounts: TypeCounts = {
    string: 0,
    number: 0,
    boolean: 0,
    date: 0,
    array: 0,
    table: 0,
    null: 0,
  };

  function walk(node: TomlValue, depth: number, isRoot: boolean): void {
    if (depth > maxDepth) maxDepth = depth;
    if (isTomlDate(node)) {
      typeCounts.date++;
    } else if (node === null) {
      typeCounts.null++;
    } else if (typeof node === 'string') {
      typeCounts.string++;
    } else if (typeof node === 'number') {
      typeCounts.number++;
    } else if (typeof node === 'boolean') {
      typeCounts.boolean++;
    } else if (Array.isArray(node)) {
      typeCounts.array++;
      arrayItems += node.length;
      for (const item of node) {
        walk(item, depth + 1, false);
      }
    } else if (isPlainObject(node)) {
      typeCounts.table++;
      if (!isRoot) tables++;
      const nodeKeys = Object.keys(node);
      keys += nodeKeys.length;
      for (const k of nodeKeys) {
        walk(node[k], depth + 1, false);
      }
    }
  }

  walk(root, 0, true);
  return { keys, tables, arrayItems, maxDepth, typeCounts };
}

export function serializeJson(
  root: TomlObject,
  options: { indent: IndentOption; minify: boolean; sortKeys: boolean },
): { text: string; warnings: TomlWarning[] } {
  const warnings: TomlWarning[] = [];
  const prepared = sortKeysDeep(root, options.sortKeys);
  const nonFinitePaths: string[] = [];

  const toPlainJson = (val: TomlValue, path: string): unknown => {
    if (isTomlDate(val)) return val.value;
    if (typeof val === 'number' && !Number.isFinite(val)) {
      nonFinitePaths.push(path || 'value');
      return null;
    }
    if (Array.isArray(val)) {
      return val.map((item, i) => toPlainJson(item, `${path}[${i}]`));
    }
    if (isPlainObject(val)) {
      const obj: Record<string, unknown> = {};
      for (const k of Object.keys(val)) {
        obj[k] = toPlainJson(val[k], path ? `${path}.${k}` : k);
      }
      return obj;
    }
    return val;
  };

  const plain = toPlainJson(prepared, '');
  if (nonFinitePaths.length > 0) {
    warnings.push({
      code: 'non-finite-float',
      line: 1,
      col: 1,
      detail: nonFinitePaths.join(', '),
    });
  }
  const text = options.minify
    ? JSON.stringify(plain)
    : JSON.stringify(plain, null, options.indent);
  return { text, warnings };
}

const YAML_AMBIGUOUS_WORDS = new Set([
  'true', 'false', 'null', 'y', 'n', 'yes', 'no', 'on', 'off',
  'TRUE', 'FALSE', 'NULL', 'Y', 'N', 'YES', 'NO', 'ON', 'OFF',
  'True', 'False', 'Null', 'Yes', 'No', 'On', 'Off',
  '~', '.inf', '-.inf', '+.inf', '.nan',
  '.Inf', '-.Inf', '+.Inf', '.NaN',
  '.INF', '-.INF', '+.INF', '.NAN',
]);

function escapeYamlDouble(value: string): string {
  let out = '"';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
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
      case '\b':
        out += '\\b';
        break;
      case '\f':
        out += '\\f';
        break;
      default: {
        const code = value.charCodeAt(i);
        if (code < 0x20 || code === 0x7f) {
          out += `\\x${code.toString(16).padStart(2, '0')}`;
        } else {
          out += ch;
        }
      }
    }
  }
  return out + '"';
}

function escapeYamlSingle(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function needsYamlQuotes(value: string): boolean {
  if (value.length === 0) return true;
  if (value !== value.trim()) return true;
  if (YAML_AMBIGUOUS_WORDS.has(value)) return true;
  if (/^[+-]?(?:0|[1-9][0-9_]*)(?:\.[0-9_]+)?(?:[eE][+-]?[0-9_]+)?$/.test(value)) return true;
  if (/^0[xXoObB][0-9a-fA-F_]+$/.test(value)) return true;
  if (/^[-?:,[\]{}#&*!|>'"%@`]/.test(value)) return true;
  if (value.includes(': ') || value.endsWith(':') || value.includes(' #') || value.includes('\r') || value.includes('\t')) {
    return true;
  }
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if ((code < 0x20 && code !== 0x0a) || code === 0x7f) return true;
  }
  return false;
}

function formatYamlKey(key: string, quoteStyle: YamlQuoteStyle): string {
  if (quoteStyle === 'double') return escapeYamlDouble(key);
  if (quoteStyle === 'single' && !key.includes('\n')) return escapeYamlSingle(key);
  if (key.includes('\n') || needsYamlQuotes(key) || !/^[A-Za-z0-9_./-]+$/.test(key)) {
    return quoteStyle === 'single' ? escapeYamlSingle(key) : escapeYamlDouble(key);
  }
  return key;
}

function formatYamlScalar(value: TomlPrimitive, quoteStyle: YamlQuoteStyle): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return '.nan';
    if (value === Infinity) return '.inf';
    if (value === -Infinity) return '-.inf';
    return Object.is(value, -0) ? '-0' : String(value);
  }
  if (isTomlDate(value)) {
    if (quoteStyle === 'double') return escapeYamlDouble(value.value);
    if (quoteStyle === 'single') return escapeYamlSingle(value.value);
    // Quote local-time to prevent YAML 1.1 sexagesimal integer coercion
    if (value.__tomlDate === 'local-time') return escapeYamlSingle(value.value);
    return value.value;
  }
  // Plain string
  if (quoteStyle === 'double') return escapeYamlDouble(value);
  if (quoteStyle === 'single') {
    return value.includes('\n') ? escapeYamlDouble(value) : escapeYamlSingle(value);
  }
  if (needsYamlQuotes(value) || value.includes('\n')) {
    return escapeYamlDouble(value);
  }
  return value;
}

export function serializeYaml(
  root: TomlObject,
  options: { indent: IndentOption; sortKeys: boolean; quoteStyle: YamlQuoteStyle },
): string {
  const prepared = sortKeysDeep(root, options.sortKeys) as TomlObject;
  const padUnit = ' '.repeat(options.indent);
  const { quoteStyle } = options;

  const renderNode = (node: TomlValue, depth: number): string => {
    const indentStr = padUnit.repeat(depth);

    if (Array.isArray(node)) {
      if (node.length === 0) return '[]';
      const lines: string[] = [];
      for (const item of node) {
        if (isPlainObject(item)) {
          const itemObj = item as Record<string, TomlValue>;
          const keys = Object.keys(itemObj);
          if (keys.length === 0) {
            lines.push(`${indentStr}- {}`);
          } else {
            const firstKey = keys[0];
            const firstVal = itemObj[firstKey];
            const formattedFirstKey = formatYamlKey(firstKey, quoteStyle);
            if (isPlainObject(firstVal) && Object.keys(firstVal).length > 0) {
              lines.push(`${indentStr}- ${formattedFirstKey}:\n${renderNode(firstVal, depth + 2)}`);
            } else if (Array.isArray(firstVal) && firstVal.length > 0) {
              lines.push(`${indentStr}- ${formattedFirstKey}:\n${renderNode(firstVal, depth + 1)}`);
            } else {
              lines.push(`${indentStr}- ${formattedFirstKey}: ${renderNode(firstVal, depth + 2)}`);
            }
            for (let i = 1; i < keys.length; i++) {
              const k = keys[i];
              const v = itemObj[k];
              const fk = formatYamlKey(k, quoteStyle);
              const subIndent = padUnit.repeat(depth + 1);
              if (isPlainObject(v) && Object.keys(v).length > 0) {
                lines.push(`${subIndent}${fk}:\n${renderNode(v, depth + 2)}`);
              } else if (Array.isArray(v) && v.length > 0) {
                lines.push(`${subIndent}${fk}:\n${renderNode(v, depth + 1)}`);
              } else {
                lines.push(`${subIndent}${fk}: ${renderNode(v, depth + 2)}`);
              }
            }
          }
        } else if (Array.isArray(item)) {
          if (item.length === 0) {
            lines.push(`${indentStr}- []`);
          } else {
            lines.push(`${indentStr}-\n${renderNode(item, depth + 1)}`);
          }
        } else if (
          typeof item === 'string' &&
          quoteStyle === 'auto' &&
          item.includes('\n') &&
          !/[\r\t\x00-\x08\x0b-\x1f\x7f]/.test(item)
        ) {
          const chomp = item.endsWith('\n') ? '|' : '|-';
          const trimmed = item.endsWith('\n') ? item.slice(0, -1) : item;
          const bodyLines = trimmed
            .split('\n')
            .map((ln) => `${padUnit.repeat(depth + 1)}${ln}`)
            .join('\n');
          lines.push(`${indentStr}- ${chomp}\n${bodyLines}`);
        } else {
          lines.push(`${indentStr}- ${formatYamlScalar(item, quoteStyle)}`);
        }
      }
      return lines.join('\n');
    }

    if (isPlainObject(node)) {
      const nodeObj = node as Record<string, TomlValue>;
      const keys = Object.keys(nodeObj);
      if (keys.length === 0) return '{}';
      const lines: string[] = [];
      for (const k of keys) {
        const v = nodeObj[k];
        const fk = formatYamlKey(k, quoteStyle);
        if (isPlainObject(v) && Object.keys(v).length > 0) {
          lines.push(`${indentStr}${fk}:\n${renderNode(v, depth + 1)}`);
        } else if (Array.isArray(v) && v.length > 0) {
          lines.push(`${indentStr}${fk}:\n${renderNode(v, depth)}`);
        } else if (
          typeof v === 'string' &&
          quoteStyle === 'auto' &&
          v.includes('\n') &&
          !/[\r\t\x00-\x08\x0b-\x1f\x7f]/.test(v)
        ) {
          const chomp = v.endsWith('\n') ? '|' : '|-';
          const trimmed = v.endsWith('\n') ? v.slice(0, -1) : v;
          const bodyLines = trimmed
            .split('\n')
            .map((ln) => `${padUnit.repeat(depth + 1)}${ln}`)
            .join('\n');
          lines.push(`${indentStr}${fk}: ${chomp}\n${bodyLines}`);
        } else {
          lines.push(`${indentStr}${fk}: ${renderNode(v, depth + 1)}`);
        }
      }
      return lines.join('\n');
    }

    return formatYamlScalar(node, quoteStyle);
  };

  return renderNode(prepared, 0) + (Object.keys(prepared).length > 0 ? '\n' : '');
}

function escapeTomlString(value: string): string {
  let out = '"';
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    switch (ch) {
      case '\\':
        out += '\\\\';
        break;
      case '"':
        out += '\\"';
        break;
      case '\b':
        out += '\\b';
        break;
      case '\t':
        out += '\\t';
        break;
      case '\n':
        out += '\\n';
        break;
      case '\f':
        out += '\\f';
        break;
      case '\r':
        out += '\\r';
        break;
      default: {
        const code = value.charCodeAt(i);
        if (code < 0x20 || code === 0x7f) {
          out += `\\u${code.toString(16).padStart(4, '0')}`;
        } else {
          out += ch;
        }
      }
    }
  }
  return out + '"';
}

function formatTomlKey(key: string): string {
  if (/^[A-Za-z0-9_-]+$/.test(key)) return key;
  return escapeTomlString(key);
}

function isArrayOfObjects(value: TomlValue): value is TomlObject[] {
  return Array.isArray(value) && value.length > 0 && value.every((item) => isPlainObject(item));
}

export function serializeToml(
  root: TomlObject,
  options: { indent: IndentOption; sortKeys: boolean; style: TomlStyle },
): { text: string; warnings: TomlWarning[] } {
  const prepared = sortKeysDeep(root, options.sortKeys) as TomlObject;
  const warnings: TomlWarning[] = [];
  const omittedPaths: string[] = [];

  const formatInlineValue = (val: TomlValue, path: string): string | null => {
    if (val === null) {
      omittedPaths.push(path);
      return null;
    }
    if (isTomlDate(val)) return val.value;
    if (typeof val === 'boolean') return val ? 'true' : 'false';
    if (typeof val === 'number') {
      if (Number.isNaN(val)) return 'nan';
      if (val === Infinity) return 'inf';
      if (val === -Infinity) return '-inf';
      return Object.is(val, -0) ? '-0' : String(val);
    }
    if (typeof val === 'string') return escapeTomlString(val);
    if (Array.isArray(val)) {
      const items: string[] = [];
      for (let i = 0; i < val.length; i++) {
        const rendered = formatInlineValue(val[i], `${path}[${i}]`);
        if (rendered !== null) items.push(rendered);
      }
      return `[${items.join(', ')}]`;
    }
    const keys = Object.keys(val);
    if (keys.length === 0) return '{}';
    const pairs: string[] = [];
    for (const k of keys) {
      const rendered = formatInlineValue(val[k], path ? `${path}.${k}` : k);
      if (rendered !== null) pairs.push(`${formatTomlKey(k)} = ${rendered}`);
    }
    return `{ ${pairs.join(', ')} }`;
  };

  const sections: string[] = [];

  const writeTable = (obj: TomlObject, prefix: string[]): void => {
    const keys = Object.keys(obj);
    const scalars: Array<[string, TomlValue, string[]]> = [];
    const subTables: Array<[string, TomlObject]> = [];
    const tableArrays: Array<[string[], TomlObject[]]> = [];

    const collectDotted = (target: TomlObject, keyPath: string[]): void => {
      for (const k of Object.keys(target)) {
        const v = target[k];
        const nextPath = [...keyPath, k];
        if (isPlainObject(v) && Object.keys(v).length > 0) {
          collectDotted(v, nextPath);
        } else if (isArrayOfObjects(v)) {
          tableArrays.push([nextPath, v]);
        } else {
          scalars.push([nextPath.map(formatTomlKey).join('.'), v, nextPath]);
        }
      }
    };

    if (options.style === 'dotted' && prefix.length === 0) {
      collectDotted(obj, []);
    } else {
      for (const k of keys) {
        const v = obj[k];
        if (isPlainObject(v)) {
          subTables.push([k, v]);
        } else if (isArrayOfObjects(v)) {
          tableArrays.push([[k], v]);
        } else {
          scalars.push([formatTomlKey(k), v, [k]]);
        }
      }
    }

    const lines: string[] = [];
    for (const [displayKey, v, rawSegs] of scalars) {
      const fullPath = [...prefix, ...rawSegs].join('.');
      const formatted = formatInlineValue(v, fullPath);
      if (formatted !== null) {
        lines.push(`${displayKey} = ${formatted}`);
      }
    }

    if (prefix.length > 0) {
      const header = `[${prefix.map(formatTomlKey).join('.')}]`;
      if (lines.length > 0 || (subTables.length === 0 && tableArrays.length === 0)) {
        sections.push([header, ...lines].join('\n'));
      }
    } else if (lines.length > 0) {
      sections.push(lines.join('\n'));
    }

    for (const [k, sub] of subTables) {
      writeTable(sub, [...prefix, k]);
    }

    for (const [rawSegs, arr] of tableArrays) {
      const fullSegs = [...prefix, ...rawSegs];
      const fullHeader = fullSegs.map(formatTomlKey).join('.');
      for (const elem of arr) {
        const elemLines: string[] = [`[[${fullHeader}]]`];
        const nestedTables: Array<[string, TomlObject]> = [];
        const nestedArrays: Array<[string, TomlObject[]]> = [];
        for (const ek of Object.keys(elem)) {
          const ev = elem[ek];
          if (isPlainObject(ev)) {
            nestedTables.push([ek, ev]);
          } else if (isArrayOfObjects(ev)) {
            nestedArrays.push([ek, ev]);
          } else {
            const formatted = formatInlineValue(ev, `${fullHeader}.${ek}`);
            if (formatted !== null) {
              elemLines.push(`${formatTomlKey(ek)} = ${formatted}`);
            }
          }
        }
        sections.push(elemLines.join('\n'));
        for (const [nk, nSub] of nestedTables) {
          writeTable(nSub, [...fullSegs, nk]);
        }
        for (const [nk, nArr] of nestedArrays) {
          for (const inner of nArr) {
            const innerHeader = `${fullHeader}.${formatTomlKey(nk)}`;
            const innerLines: string[] = [`[[${innerHeader}]]`];
            for (const ik of Object.keys(inner)) {
              const formatted = formatInlineValue(inner[ik], `${innerHeader}.${ik}`);
              if (formatted !== null) {
                innerLines.push(`${formatTomlKey(ik)} = ${formatted}`);
              }
            }
            sections.push(innerLines.join('\n'));
          }
        }
      }
    }
  };

  writeTable(prepared, []);

  if (omittedPaths.length > 0) {
    warnings.push({
      code: 'json-null-omitted',
      line: 1,
      col: 1,
      detail: omittedPaths.join(', '),
    });
  }

  return { text: sections.length > 0 ? sections.join('\n\n') + '\n' : '', warnings };
}

function getLineColFromIndex(source: string, index: number): { line: number; col: number } {
  let line = 1;
  let col = 1;
  for (let i = 0; i < index && i < source.length; i++) {
    if (source[i] === '\n') {
      line++;
      col = 1;
    } else {
      col++;
    }
  }
  return { line, col };
}

function parseJsonWithLocation(source: string): TomlObject {
  if (utf8ByteLength(source) > MAX_INPUT_BYTES) {
    throw new TomlError('limit', 'Input exceeds the 2 MB size limit', 1, 1);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    let line = 1;
    let col = 1;
    const posMatch = /position\s+(\d+)/i.exec(msg);
    if (posMatch) {
      const lc = getLineColFromIndex(source, Number(posMatch[1]));
      line = lc.line;
      col = lc.col;
    } else {
      const lcMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(msg);
      if (lcMatch) {
        line = Number(lcMatch[1]);
        col = Number(lcMatch[2]);
      }
    }
    throw new TomlError('invalid-json', msg, line, col);
  }
  if (!isPlainObject(parsed)) {
    throw new TomlError('root-not-object', 'TOML root must be a JSON object (table)', 1, 1);
  }
  return parsed as TomlObject;
}

export function convert(input: string, options: ConvertOptions): ConvertResult {
  const inputBytes = utf8ByteLength(input);
  if (inputBytes > MAX_INPUT_BYTES) {
    return {
      ok: false,
      error: toParseError(input, new TomlError('limit', 'Input exceeds the 2 MB size limit', 1, 1)),
      warnings: [],
    };
  }

  if (!input.trim()) {
    return {
      ok: true,
      output: '',
      value: Object.create(null) as TomlObject,
      stats: {
        keys: 0,
        tables: 0,
        arrayItems: 0,
        maxDepth: 0,
        comments: 0,
        inputBytes: 0,
        outputBytes: 0,
        byteDelta: 0,
        byteDeltaRatio: 0,
        typeCounts: { string: 0, number: 0, boolean: 0, date: 0, array: 0, table: 0, null: 0 },
      },
      warnings: [],
    };
  }

  try {
    let parsedObj: TomlObject;
    let comments = 0;
    let output = '';
    const warnings: TomlWarning[] = [];

    if (options.mode === 'json-to-toml') {
      parsedObj = parseJsonWithLocation(input);
      const res = serializeToml(parsedObj, {
        indent: options.indent,
        sortKeys: options.sortKeys,
        style: options.tomlStyle,
      });
      output = res.text;
      warnings.push(...res.warnings);
    } else {
      const parsed = parseToml(input);
      parsedObj = parsed.value;
      comments = parsed.comments;
      if (comments > 0) {
        warnings.push({
          code: 'comments-stripped',
          line: 1,
          col: 1,
          detail: String(comments),
        });
      }
      if (options.mode === 'toml-to-json') {
        const res = serializeJson(parsedObj, {
          indent: options.indent,
          minify: options.minifyJson,
          sortKeys: options.sortKeys,
        });
        output = res.text;
        warnings.push(...res.warnings);
      } else {
        output = serializeYaml(parsedObj, {
          indent: options.indent,
          sortKeys: options.sortKeys,
          quoteStyle: options.yamlQuoteStyle,
        });
      }
    }

    const baseStats = collectStats(parsedObj);
    const outputBytes = utf8ByteLength(output);
    const byteDelta = outputBytes - inputBytes;
    const byteDeltaRatio = inputBytes > 0 ? byteDelta / inputBytes : 0;

    return {
      ok: true,
      output,
      value: parsedObj,
      stats: {
        ...baseStats,
        comments,
        inputBytes,
        outputBytes,
        byteDelta,
        byteDeltaRatio,
      },
      warnings,
    };
  } catch (err) {
    return {
      ok: false,
      error: toParseError(input, err),
      warnings: [],
    };
  }
}
