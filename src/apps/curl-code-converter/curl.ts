export const MAX_INPUT_LENGTH = 65_536;

export type OutputLanguage =
  | 'js-fetch'
  | 'ts-fetch'
  | 'axios'
  | 'python-requests'
  | 'go-http'
  | 'rust-reqwest'
  | 'php-curl'
  | 'http-raw';

export const OUTPUT_LANGUAGES: readonly OutputLanguage[] = [
  'js-fetch',
  'ts-fetch',
  'axios',
  'python-requests',
  'go-http',
  'rust-reqwest',
  'php-curl',
  'http-raw',
];

export type PresetId =
  | 'json-post'
  | 'get-query'
  | 'multipart'
  | 'basic-webhook'
  | 'graphql';

export interface KeyValue {
  key: string;
  value: string;
}

export interface FormField {
  name: string;
  value: string;
  isFile: boolean;
  filePath?: string;
  contentType?: string;
}

export type WarningCode =
  | 'unknown-flag'
  | 'secret-header'
  | 'insecure-tls'
  | 'missing-flag-value'
  | 'ignored-url-arg'
  | 'multiple-bodies'
  | 'invalid-url'
  | 'raw-body-with-get'
  | 'head-method';

export interface CurlWarning {
  code: WarningCode;
  detail: string;
}

export type BodyKind =
  | 'none'
  | 'json'
  | 'form-urlencoded'
  | 'multipart'
  | 'raw';

export type CurlAuth =
  | { type: 'basic'; username: string; password: string }
  | { type: 'bearer'; token: string }
  | null;

export interface ParsedCurlRequest {
  method: string;
  methodExplicit: boolean;
  url: string;
  baseUrl: string;
  protocol: string;
  host: string;
  path: string;
  hash: string;
  queryParams: KeyValue[];
  headers: KeyValue[];
  cookies: KeyValue[];
  auth: CurlAuth;
  bodyKind: BodyKind;
  rawBody: string | null;
  jsonBody: unknown;
  hasValidJson: boolean;
  formFields: KeyValue[];
  multipartFields: FormField[];
  followRedirects: boolean;
  insecure: boolean;
  compressed: boolean;
  includeHeaders: boolean;
  silent: boolean;
  showError: boolean;
  verbose: boolean;
  headOnly: boolean;
  getFlag: boolean;
  userAgent: string | null;
  referer: string | null;
  warnings: CurlWarning[];
  ignoredFlags: string[];
}

export interface CodeGenOptions {
  asyncAwait: boolean;
  prettyJson: boolean;
  extractQueryParams: boolean;
  inlineAuthHelper: boolean;
  typeScriptTyping: boolean;
  warnSecrets: boolean;
}

export const DEFAULT_CODE_GEN_OPTIONS: CodeGenOptions = {
  asyncAwait: true,
  prettyJson: true,
  extractQueryParams: true,
  inlineAuthHelper: true,
  typeScriptTyping: true,
  warnSecrets: true,
};

export type ParseErrorCode =
  | 'empty-input'
  | 'input-too-long'
  | 'unterminated-quote'
  | 'missing-url'
  | 'not-curl-command';

export type ParseResult =
  | { ok: true; request: ParsedCurlRequest }
  | { ok: false; error: ParseErrorCode; detail?: string };

export interface PresetDefinition {
  id: PresetId;
  command: string;
}

export const CURL_PRESETS: readonly PresetDefinition[] = [
  {
    id: 'json-post',
    command: `curl -X POST 'https://api.runlumi.app/v1/orders?dry_run=true' \\
  -H 'Accept: application/json' \\
  -H 'Content-Type: application/json' \\
  -H 'Authorization: Bearer rl_live_demo_token_9f2a4c' \\
  -H 'X-Request-Id: req-2026-0042' \\
  -L --compressed \\
  -d '{"customerId":"cus_8492","currency":"USD","items":[{"sku":"PRO-ANNUAL","qty":1,"price":99}],"metadata":{"source":"web"}}'`,
  },
  {
    id: 'get-query',
    command: `curl -G 'https://api.runlumi.app/v1/products/search' \\
  -H 'Accept: application/json' \\
  -A 'RunLumi-CLI/2.4' \\
  --data-urlencode 'q=mechanical keyboard' \\
  --data-urlencode 'category=peripherals' \\
  --data-urlencode 'limit=25' \\
  --data-urlencode 'sort=price_asc'`,
  },
  {
    id: 'multipart',
    command: `curl -X POST 'https://api.runlumi.app/v1/documents/upload' \\
  -H 'Authorization: Bearer rl_live_upload_token_7c1d' \\
  -F 'title=Q4 Release Notes' \\
  -F 'folder=releases' \\
  -F 'visibility=internal' \\
  -F 'file=@./reports/q4-notes.pdf;type=application/pdf'`,
  },
  {
    id: 'basic-webhook',
    command: `curl -X POST 'https://api.acme.invalid/hooks/billing-events' \\
  -u 'hook_client:demo_secret_8841' \\
  -H 'Content-Type: application/x-www-form-urlencoded' \\
  -e 'https://billing.runlumi.app/settings' \\
  -b 'env=staging; retry_count=2' \\
  -L -sS \\
  --data-urlencode 'event=invoice.paid' \\
  --data-urlencode 'invoice_id=inv_10293' \\
  --data-urlencode 'amount=49.00'`,
  },
  {
    id: 'graphql',
    command: `curl --json '{"query":"query GetWorkspace($id: ID!, $limit: Int) { workspace(id: $id) { name members(first: $limit) { email role } } }","variables":{"id":"ws_01JQ8","limit":10},"operationName":"GetWorkspace"}' \\
  -H 'X-API-Key: rk_demo_graphql_5512a' \\
  'https://api.runlumi.app/graphql'`,
  },
];

export const LANGUAGE_FILE_EXTENSIONS: Record<OutputLanguage, string> = {
  'js-fetch': 'js',
  'ts-fetch': 'ts',
  axios: 'ts',
  'python-requests': 'py',
  'go-http': 'go',
  'rust-reqwest': 'rs',
  'php-curl': 'php',
  'http-raw': 'http',
};

export const LANGUAGE_MIME_TYPES: Record<OutputLanguage, string> = {
  'js-fetch': 'text/javascript',
  'ts-fetch': 'text/typescript',
  axios: 'text/typescript',
  'python-requests': 'text/x-python',
  'go-http': 'text/x-go',
  'rust-reqwest': 'text/x-rust',
  'php-curl': 'application/x-httpd-php',
  'http-raw': 'text/plain',
};

// ---------------------------------------------------------------------------
// POSIX Shell Lexer
// ---------------------------------------------------------------------------

type LexResult =
  | { ok: true; tokens: string[] }
  | { ok: false; error: 'unterminated-quote'; detail: string };

function decodeAnsiCEscape(input: string, index: number): { value: string; next: number } {
  const ch = input[index];
  switch (ch) {
    case 'a':
      return { value: '\u0007', next: index + 1 };
    case 'b':
      return { value: '\b', next: index + 1 };
    case 'e':
    case 'E':
      return { value: '\u001b', next: index + 1 };
    case 'f':
      return { value: '\f', next: index + 1 };
    case 'n':
      return { value: '\n', next: index + 1 };
    case 'r':
      return { value: '\r', next: index + 1 };
    case 't':
      return { value: '\t', next: index + 1 };
    case 'v':
      return { value: '\v', next: index + 1 };
    case '\\':
      return { value: '\\', next: index + 1 };
    case "'":
      return { value: "'", next: index + 1 };
    case '"':
      return { value: '"', next: index + 1 };
    case '?':
      return { value: '?', next: index + 1 };
    case 'x': {
      const hex = input.slice(index + 1, index + 3);
      if (/^[0-9a-fA-F]{1,2}/.test(hex)) {
        const match = hex.match(/^[0-9a-fA-F]{1,2}/)![0];
        return { value: String.fromCharCode(parseInt(match, 16)), next: index + 1 + match.length };
      }
      return { value: '\\x', next: index + 1 };
    }
    case 'u': {
      const match = input.slice(index + 1, index + 5).match(/^[0-9a-fA-F]{1,4}/);
      if (match) {
        return { value: String.fromCodePoint(parseInt(match[0], 16)), next: index + 1 + match[0].length };
      }
      return { value: '\\u', next: index + 1 };
    }
    case 'U': {
      const match = input.slice(index + 1, index + 9).match(/^[0-9a-fA-F]{1,8}/);
      if (match) {
        const code = parseInt(match[0], 16);
        if (code <= 0x10ffff) {
          return { value: String.fromCodePoint(code), next: index + 1 + match[0].length };
        }
      }
      return { value: '\\U', next: index + 1 };
    }
    default: {
      if (ch >= '0' && ch <= '7') {
        const match = input.slice(index, index + 3).match(/^[0-7]{1,3}/)![0];
        return { value: String.fromCharCode(parseInt(match, 8) & 0xff), next: index + match.length };
      }
      return { value: '\\' + ch, next: index + 1 };
    }
  }
}

export function tokenizeShell(raw: string): LexResult {
  const tokens: string[] = [];
  let current = '';
  let inToken = false;
  let i = 0;
  const len = raw.length;

  const flush = () => {
    if (inToken) {
      tokens.push(current);
      current = '';
      inToken = false;
    }
  };

  while (i < len) {
    const ch = raw[i];

    // Whitespace outside quotes
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      flush();
      i += 1;
      continue;
    }

    // Shell comment at start of token
    if (ch === '#' && !inToken) {
      while (i < len && raw[i] !== '\n') {
        i += 1;
      }
      continue;
    }

    // Line continuation or escape outside quotes
    if (ch === '\\') {
      if (i + 1 < len && raw[i + 1] === '\n') {
        i += 2;
        continue;
      }
      if (i + 2 < len && raw[i + 1] === '\r' && raw[i + 2] === '\n') {
        i += 3;
        continue;
      }
      if (i + 1 < len) {
        current += raw[i + 1];
        inToken = true;
        i += 2;
        continue;
      }
      // Trailing single backslash
      current += '\\';
      inToken = true;
      i += 1;
      continue;
    }

    // ANSI-C quoting: $'...'
    if (ch === '$' && i + 1 < len && raw[i + 1] === "'") {
      inToken = true;
      i += 2;
      let closed = false;
      while (i < len) {
        const c = raw[i];
        if (c === "'") {
          closed = true;
          i += 1;
          break;
        }
        if (c === '\\' && i + 1 < len) {
          const decoded = decodeAnsiCEscape(raw, i + 1);
          current += decoded.value;
          i = decoded.next;
          continue;
        }
        current += c;
        i += 1;
      }
      if (!closed) {
        return { ok: false, error: 'unterminated-quote', detail: "$'" };
      }
      continue;
    }

    // Single quote: '...' (strict literal)
    if (ch === "'") {
      inToken = true;
      i += 1;
      let closed = false;
      while (i < len) {
        if (raw[i] === "'") {
          closed = true;
          i += 1;
          break;
        }
        current += raw[i];
        i += 1;
      }
      if (!closed) {
        return { ok: false, error: 'unterminated-quote', detail: "'" };
      }
      continue;
    }

    // Double quote: "..."
    if (ch === '"') {
      inToken = true;
      i += 1;
      let closed = false;
      while (i < len) {
        const c = raw[i];
        if (c === '"') {
          closed = true;
          i += 1;
          break;
        }
        if (c === '\\' && i + 1 < len) {
          const next = raw[i + 1];
          if (next === '\n') {
            i += 2;
            continue;
          }
          if (next === '\r' && i + 2 < len && raw[i + 2] === '\n') {
            i += 3;
            continue;
          }
          if (next === '\\' || next === '"' || next === '$' || next === '`') {
            current += next;
            i += 2;
            continue;
          }
        }
        current += c;
        i += 1;
      }
      if (!closed) {
        return { ok: false, error: 'unterminated-quote', detail: '"' };
      }
      continue;
    }

    current += ch;
    inToken = true;
    i += 1;
  }

  flush();
  return { ok: true, tokens };
}

// ---------------------------------------------------------------------------
// Header / Form / Secret Helpers
// ---------------------------------------------------------------------------

const SECRET_HEADER_NAMES = new Set([
  'authorization',
  'proxy-authorization',
  'x-api-key',
  'api-key',
  'apikey',
  'x-auth-token',
  'x-access-token',
  'x-secret-key',
  'private-token',
  'x-gitlab-token',
  'x-github-token',
  'stripe-signature',
  'x-webhook-secret',
  'cookie',
]);

const SECRET_VALUE_PATTERNS: readonly RegExp[] = [
  /\bsk_(?:live|test)_[A-Za-z0-9_-]{6,}/,
  /\brk_(?:live|test|demo)_[A-Za-z0-9_-]{6,}/,
  /\brl_(?:live|test|demo)_[A-Za-z0-9_-]{6,}/,
  /\bgh[pousr]_[A-Za-z0-9]{10,}/,
  /\bglpat-[A-Za-z0-9_-]{10,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bAIza[0-9A-Za-z_-]{20,}/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/,
];

function isSensitiveHeader(key: string, value: string): boolean {
  const lower = key.toLowerCase();
  if (SECRET_HEADER_NAMES.has(lower)) {
    return value.trim().length > 0;
  }
  if (/(?:secret|token|api[-_]?key|password|credential)/i.test(lower)) {
    return value.trim().length > 0;
  }
  return SECRET_VALUE_PATTERNS.some((re) => re.test(value));
}

function parseHeaderLine(line: string): KeyValue | null {
  const colonIdx = line.indexOf(':');
  if (colonIdx !== -1) {
    const key = line.slice(0, colonIdx).trim();
    const value = line.slice(colonIdx + 1).trim();
    if (!key) return null;
    return { key, value };
  }
  // curl allows "Header;" to send an empty header
  const semiIdx = line.indexOf(';');
  if (semiIdx !== -1) {
    const key = line.slice(0, semiIdx).trim();
    if (!key) return null;
    return { key, value: '' };
  }
  return null;
}

function parseCookies(cookieStr: string): KeyValue[] {
  const out: KeyValue[] = [];
  for (const part of cookieStr.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) {
      out.push({ key: trimmed, value: '' });
    } else {
      out.push({
        key: trimmed.slice(0, eqIdx).trim(),
        value: trimmed.slice(eqIdx + 1).trim(),
      });
    }
  }
  return out;
}

function encodeDataUrlencode(raw: string): string {
  const eqIdx = raw.indexOf('=');
  if (eqIdx === -1) {
    return encodeURIComponent(raw);
  }
  const key = raw.slice(0, eqIdx);
  const val = raw.slice(eqIdx + 1);
  if (!key) {
    return encodeURIComponent(val);
  }
  return `${key}=${encodeURIComponent(val)}`;
}

function parseFormField(raw: string, forceString: boolean): FormField {
  const eqIdx = raw.indexOf('=');
  if (eqIdx === -1) {
    return { name: raw.trim(), value: '', isFile: false };
  }
  const name = raw.slice(0, eqIdx).trim();
  let rest = raw.slice(eqIdx + 1);
  let contentType: string | undefined;

  // Extract ;type=... directive if not forced literal
  if (!forceString) {
    const typeMatch = rest.match(/;type=([^;]+)(?:;.*)?$/i);
    if (typeMatch) {
      contentType = typeMatch[1].trim();
      rest = rest.slice(0, typeMatch.index);
    } else {
      // Strip optional trailing ;filename=... for path extraction
      const extraSemi = rest.indexOf(';');
      if (extraSemi !== -1 && (rest.startsWith('@') || rest.startsWith('<'))) {
        rest = rest.slice(0, extraSemi);
      }
    }
  }

  if (!forceString && rest.startsWith('@')) {
    let filePath = rest.slice(1);
    if (
      (filePath.startsWith('"') && filePath.endsWith('"')) ||
      (filePath.startsWith("'") && filePath.endsWith("'"))
    ) {
      filePath = filePath.slice(1, -1);
    }
    return { name, value: filePath, isFile: true, filePath, contentType };
  }

  return { name, value: rest, isFile: false, contentType };
}

function getHeader(headers: KeyValue[], name: string): string | undefined {
  const target = name.toLowerCase();
  for (let i = headers.length - 1; i >= 0; i -= 1) {
    if (headers[i].key.toLowerCase() === target) return headers[i].value;
  }
  return undefined;
}

function upsertHeader(headers: KeyValue[], key: string, value: string): void {
  const target = key.toLowerCase();
  const idx = headers.findIndex((h) => h.key.toLowerCase() === target);
  if (idx !== -1) {
    headers[idx] = { key, value };
  } else {
    headers.push({ key, value });
  }
}

function parseFormUrlencodedBody(raw: string): KeyValue[] {
  const params = new URLSearchParams(raw);
  const items: KeyValue[] = [];
  params.forEach((value, key) => {
    items.push({ key, value });
  });
  return items;
}

function looksLikeFormUrlencoded(raw: string): boolean {
  if (!raw || /\s/.test(raw.replace(/\+/g, ' '))) {
    // Allow spaces only if already encoded, otherwise raw text with spaces probably isn't form data
    if (/[\r\n]/.test(raw)) return false;
  }
  const parts = raw.split('&');
  return parts.length > 0 && parts.every((p) => p.includes('=') && p.indexOf('=') > 0);
}

function encodeBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  // Fallback pure-JS base64 encoder (should not be hit in Node 24 or modern browsers)
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    result += chars[b0 >> 2];
    result += chars[((b0 & 3) << 4) | (b1 >> 4)];
    result += i + 1 < bytes.length ? chars[((b1 & 15) << 2) | (b2 >> 6)] : '=';
    result += i + 2 < bytes.length ? chars[b2 & 63] : '=';
  }
  return result;
}

function isCurlExecutable(token: string): boolean {
  const normalized = token.replace(/\\/g, '/').toLowerCase();
  const base = normalized.split('/').pop() ?? '';
  return base === 'curl' || base === 'curl.exe';
}

// ---------------------------------------------------------------------------
// cURL Parser
// ---------------------------------------------------------------------------

interface DataEntry {
  raw: string;
  urlencoded: boolean;
}

const VALUE_SHORT_FLAGS = new Set(['X', 'H', 'd', 'F', 'u', 'b', 'A', 'e']);
const BOOL_SHORT_FLAGS = new Set(['L', 'k', 'G', 'I', 's', 'S', 'v', 'i']);

export function parseCurlCommand(
  input: string,
  options?: { warnSecrets?: boolean },
): ParseResult {
  const warnSecrets = options?.warnSecrets ?? true;

  if (input.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: 'input-too-long', detail: String(MAX_INPUT_LENGTH) };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty-input' };
  }

  const lexed = tokenizeShell(trimmed);
  if (!lexed.ok) {
    return { ok: false, error: lexed.error, detail: lexed.detail };
  }

  let tokens = lexed.tokens;
  if (tokens.length === 0) {
    return { ok: false, error: 'empty-input' };
  }

  // Strip optional shell prompt "$"
  if (tokens[0] === '$' && tokens.length > 1) {
    tokens = tokens.slice(1);
  }

  if (!isCurlExecutable(tokens[0])) {
    return { ok: false, error: 'not-curl-command', detail: tokens[0] };
  }

  let methodExplicit = false;
  let method = '';
  let urlArg: string | null = null;
  const headers: KeyValue[] = [];
  const cookies: KeyValue[] = [];
  const dataEntries: DataEntry[] = [];
  const multipartFields: FormField[] = [];
  let hasJsonFlag = false;
  let basicAuth: { username: string; password: string } | null = null;
  let followRedirects = false;
  let insecure = false;
  let compressed = false;
  let includeHeaders = false;
  let silent = false;
  let showError = false;
  let verbose = false;
  let headOnly = false;
  let getFlag = false;
  let userAgent: string | null = null;
  let referer: string | null = null;
  const warnings: CurlWarning[] = [];
  const ignoredFlags: string[] = [];

  const warn = (code: WarningCode, detail: string) => {
    warnings.push({ code, detail });
  };

  let endOfOptions = false;
  let i = 1;

  const consumeValue = (flagName: string, inlineVal?: string): string | null => {
    if (inlineVal !== undefined) return inlineVal;
    if (i + 1 >= tokens.length) {
      warn('missing-flag-value', flagName);
      return null;
    }
    i += 1;
    return tokens[i];
  };

  const applyHeader = (raw: string) => {
    const parsed = parseHeaderLine(raw);
    if (!parsed) return;
    if (parsed.value === '' && raw.includes(':') && !raw.includes(';')) {
      // Remove default/previously set header when "Header:" is passed with empty value
      const target = parsed.key.toLowerCase();
      const idx = headers.findIndex((h) => h.key.toLowerCase() === target);
      if (idx !== -1) headers.splice(idx, 1);
      return;
    }
    if (parsed.key.toLowerCase() === 'cookie') {
      cookies.push(...parseCookies(parsed.value));
    }
    if (parsed.key.toLowerCase() === 'user-agent') {
      userAgent = parsed.value;
    }
    if (parsed.key.toLowerCase() === 'referer') {
      referer = parsed.value;
    }
    upsertHeader(headers, parsed.key, parsed.value);
  };

  const applyUrl = (candidate: string) => {
    if (urlArg === null) {
      urlArg = candidate;
    } else {
      warn('ignored-url-arg', candidate);
    }
  };

  const applyLongFlag = (flag: string, inlineVal?: string, displayFlag?: string) => {
    const label = displayFlag ?? flag;
    switch (flag) {
      case '--request': {
        const val = consumeValue(label, inlineVal);
        if (val !== null) {
          method = val.toUpperCase();
          methodExplicit = true;
        }
        return;
      }
      case '--header': {
        const val = consumeValue(label, inlineVal);
        if (val !== null) applyHeader(val);
        return;
      }
      case '--data':
      case '--data-ascii':
      case '--data-raw':
      case '--data-binary': {
        const val = consumeValue(label, inlineVal);
        if (val !== null) dataEntries.push({ raw: val, urlencoded: false });
        return;
      }
      case '--data-urlencode': {
        const val = consumeValue(label, inlineVal);
        if (val !== null) dataEntries.push({ raw: val, urlencoded: true });
        return;
      }
      case '--json': {
        const val = consumeValue(label, inlineVal);
        if (val !== null) {
          hasJsonFlag = true;
          dataEntries.push({ raw: val, urlencoded: false });
        }
        return;
      }
      case '--form': {
        const val = consumeValue(label, inlineVal);
        if (val !== null) multipartFields.push(parseFormField(val, false));
        return;
      }
      case '--form-string': {
        const val = consumeValue(label, inlineVal);
        if (val !== null) multipartFields.push(parseFormField(val, true));
        return;
      }
      case '--user': {
        const val = consumeValue(label, inlineVal);
        if (val !== null) {
          const colon = val.indexOf(':');
          if (colon === -1) {
            basicAuth = { username: val, password: '' };
          } else {
            basicAuth = {
              username: val.slice(0, colon),
              password: val.slice(colon + 1),
            };
          }
        }
        return;
      }
      case '--cookie': {
        const val = consumeValue(label, inlineVal);
        if (val !== null) {
          const parsed = parseCookies(val);
          cookies.push(...parsed);
        }
        return;
      }
      case '--user-agent': {
        const val = consumeValue(label, inlineVal);
        if (val !== null) {
          userAgent = val;
          upsertHeader(headers, 'User-Agent', val);
        }
        return;
      }
      case '--referer': {
        const val = consumeValue(label, inlineVal);
        if (val !== null) {
          referer = val;
          upsertHeader(headers, 'Referer', val);
        }
        return;
      }
      case '--url': {
        const val = consumeValue(label, inlineVal);
        if (val !== null) applyUrl(val);
        return;
      }
      case '--location':
        followRedirects = true;
        return;
      case '--insecure':
        insecure = true;
        return;
      case '--get':
        getFlag = true;
        return;
      case '--head':
        headOnly = true;
        return;
      case '--silent':
        silent = true;
        return;
      case '--show-error':
        showError = true;
        return;
      case '--verbose':
        verbose = true;
        return;
      case '--include':
        includeHeaders = true;
        return;
      case '--compressed':
        compressed = true;
        return;
      default: {
        ignoredFlags.push(flag);
        warn('unknown-flag', flag);
        // If flag had no '=' and the next token looks like a non-flag, non-URL value,
        // avoid swallowing URLs blindly — just leave the next token for URL parsing.
      }
    }
  };

  while (i < tokens.length) {
    const tok = tokens[i];

    if (endOfOptions) {
      applyUrl(tok);
      i += 1;
      continue;
    }

    if (tok === '--') {
      endOfOptions = true;
      i += 1;
      continue;
    }

    if (tok.startsWith('--')) {
      const eqIdx = tok.indexOf('=');
      if (eqIdx !== -1) {
        applyLongFlag(tok.slice(0, eqIdx), tok.slice(eqIdx + 1));
      } else {
        applyLongFlag(tok);
      }
      i += 1;
      continue;
    }

    if (tok.startsWith('-') && tok.length > 1) {
      const cluster = tok.slice(1);
      for (let c = 0; c < cluster.length; c += 1) {
        const flagChar = cluster[c];
        if (VALUE_SHORT_FLAGS.has(flagChar)) {
          const attached = c + 1 < cluster.length ? cluster.slice(c + 1) : undefined;
          const shortFlag = `-${flagChar}`;
          switch (flagChar) {
            case 'X':
              applyLongFlag('--request', attached, shortFlag);
              break;
            case 'H':
              applyLongFlag('--header', attached, shortFlag);
              break;
            case 'd':
              applyLongFlag('--data', attached, shortFlag);
              break;
            case 'F':
              applyLongFlag('--form', attached, shortFlag);
              break;
            case 'u':
              applyLongFlag('--user', attached, shortFlag);
              break;
            case 'b':
              applyLongFlag('--cookie', attached, shortFlag);
              break;
            case 'A':
              applyLongFlag('--user-agent', attached, shortFlag);
              break;
            case 'e':
              applyLongFlag('--referer', attached, shortFlag);
              break;
          }
          break;
        }
        if (BOOL_SHORT_FLAGS.has(flagChar)) {
          switch (flagChar) {
            case 'L':
              followRedirects = true;
              break;
            case 'k':
              insecure = true;
              break;
            case 'G':
              getFlag = true;
              break;
            case 'I':
              headOnly = true;
              break;
            case 's':
              silent = true;
              break;
            case 'S':
              showError = true;
              break;
            case 'v':
              verbose = true;
              break;
            case 'i':
              includeHeaders = true;
              break;
          }
        } else {
          const unknown = `-${flagChar}`;
          ignoredFlags.push(unknown);
          warn('unknown-flag', unknown);
        }
      }
      i += 1;
      continue;
    }

    applyUrl(tok);
    i += 1;
  }

  const resolvedUrl = urlArg as string | null;
  if (!resolvedUrl) {
    return { ok: false, error: 'missing-url' };
  }

  // Merge cookies into a Cookie header if -b was used without explicit Cookie header
  if (cookies.length > 0 && !getHeader(headers, 'cookie')) {
    const cookieHeaderValue = cookies
      .map((c) => (c.value !== '' ? `${c.key}=${c.value}` : c.key))
      .join('; ');
    headers.push({ key: 'Cookie', value: cookieHeaderValue });
  }

  // Build combined data payload if present
  const hasData = dataEntries.length > 0;
  const hasMultipart = multipartFields.length > 0;

  if (hasData && hasMultipart) {
    warn('multiple-bodies', '-d/-F');
  }

  const combinedData = hasData
    ? dataEntries
        .map((entry) => (entry.urlencoded ? encodeDataUrlencode(entry.raw) : entry.raw))
        .join('&')
    : null;

  // Normalize URL & parse query params
  let normalizedInputUrl = resolvedUrl.trim();
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(normalizedInputUrl)) {
    if (/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$|\?)/i.test(normalizedInputUrl)) {
      normalizedInputUrl = `http://${normalizedInputUrl}`;
    } else {
      normalizedInputUrl = `https://${normalizedInputUrl}`;
    }
  }

  let parsedUrl: URL | null = null;
  try {
    parsedUrl = new URL(normalizedInputUrl);
  } catch {
    warn('invalid-url', resolvedUrl);
  }

  let finalUrl = normalizedInputUrl;
  let baseUrl = normalizedInputUrl;
  let protocol = 'https:';
  let host = '';
  let path = '/';
  let hash = '';
  const queryParams: KeyValue[] = [];

  if (parsedUrl) {
    if (getFlag && combinedData !== null && combinedData.length > 0) {
      const extraParams = new URLSearchParams(combinedData);
      extraParams.forEach((value, key) => {
        parsedUrl!.searchParams.append(key, value);
      });
    }
    parsedUrl.searchParams.forEach((value, key) => {
      queryParams.push({ key, value });
    });
    protocol = parsedUrl.protocol;
    host = parsedUrl.host;
    path = parsedUrl.pathname || '/';
    hash = parsedUrl.hash;
    baseUrl = `${parsedUrl.origin}${parsedUrl.pathname}`;
    finalUrl = parsedUrl.toString();
  }

  // Determine HTTP method
  if (!methodExplicit) {
    if (headOnly) {
      method = 'HEAD';
    } else if (getFlag) {
      method = 'GET';
    } else if (hasData || hasMultipart) {
      method = 'POST';
    } else {
      method = 'GET';
    }
  }

  if (headOnly) {
    warn('head-method', method);
  }

  // Resolve body kind & JSON parsing
  let bodyKind: BodyKind = 'none';
  let rawBody: string | null = null;
  let jsonBody: unknown = undefined;
  let hasValidJson = false;
  let formFields: KeyValue[] = [];

  if (!getFlag && hasMultipart) {
    bodyKind = 'multipart';
  } else if (!getFlag && combinedData !== null) {
    rawBody = combinedData;
    const explicitContentType = getHeader(headers, 'content-type')?.toLowerCase() ?? '';

    if (hasJsonFlag) {
      if (!explicitContentType) {
        headers.push({ key: 'Content-Type', value: 'application/json' });
      }
      if (!getHeader(headers, 'accept')) {
        headers.push({ key: 'Accept', value: 'application/json' });
      }
    }

    const activeContentType = getHeader(headers, 'content-type')?.toLowerCase() ?? '';
    const trimmedBody = combinedData.trim();

    if (hasJsonFlag || activeContentType.includes('application/json') || activeContentType.includes('+json')) {
      try {
        jsonBody = JSON.parse(trimmedBody);
        hasValidJson = true;
        bodyKind = 'json';
      } catch {
        bodyKind = 'raw';
      }
    } else if (activeContentType.includes('application/x-www-form-urlencoded')) {
      bodyKind = 'form-urlencoded';
      formFields = parseFormUrlencodedBody(combinedData);
    } else if (
      (trimmedBody.startsWith('{') && trimmedBody.endsWith('}')) ||
      (trimmedBody.startsWith('[') && trimmedBody.endsWith(']'))
    ) {
      try {
        jsonBody = JSON.parse(trimmedBody);
        hasValidJson = true;
        bodyKind = 'json';
      } catch {
        bodyKind = 'raw';
      }
    } else if (
      dataEntries.some((d) => d.urlencoded) ||
      looksLikeFormUrlencoded(combinedData)
    ) {
      bodyKind = 'form-urlencoded';
      formFields = parseFormUrlencodedBody(combinedData);
      if (!explicitContentType) {
        headers.push({
          key: 'Content-Type',
          value: 'application/x-www-form-urlencoded',
        });
      }
    } else {
      bodyKind = 'raw';
    }

    if (method === 'GET' && rawBody.length > 0) {
      warn('raw-body-with-get', method);
    }
  }

  // Detect auth
  let auth: CurlAuth = null;
  const resolvedBasicAuth = basicAuth as { username: string; password: string } | null;
  if (resolvedBasicAuth) {
    auth = { type: 'basic', username: resolvedBasicAuth.username, password: resolvedBasicAuth.password };
  } else {
    const authHeader = getHeader(headers, 'authorization');
    if (authHeader) {
      const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
      if (bearerMatch) {
        auth = { type: 'bearer', token: bearerMatch[1].trim() };
      }
    }
  }

  // Warnings
  if (insecure) {
    warn('insecure-tls', '-k / --insecure');
  }

  if (warnSecrets) {
    if (basicAuth) {
      warn('secret-header', 'Authorization (Basic)');
    }
    const seenSecretHeaders = new Set<string>();
    for (const h of headers) {
      const lower = h.key.toLowerCase();
      if (isSensitiveHeader(h.key, h.value) && !seenSecretHeaders.has(lower)) {
        seenSecretHeaders.add(lower);
        warn('secret-header', h.key);
      }
    }
  }

  return {
    ok: true,
    request: {
      method,
      methodExplicit,
      url: finalUrl,
      baseUrl,
      protocol,
      host,
      path,
      hash,
      queryParams,
      headers,
      cookies,
      auth,
      bodyKind,
      rawBody,
      jsonBody,
      hasValidJson,
      formFields,
      multipartFields,
      followRedirects,
      insecure,
      compressed,
      includeHeaders,
      silent,
      showError,
      verbose,
      headOnly,
      getFlag,
      userAgent,
      referer,
      warnings,
      ignoredFlags,
    },
  };
}

// ---------------------------------------------------------------------------
// Language Escaping & Formatting Helpers
// ---------------------------------------------------------------------------

function escapeJsSingle(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function jsStr(value: string): string {
  return `'${escapeJsSingle(value)}'`;
}

function escapeDouble(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    const code = value.charCodeAt(i);
    if (ch === '\\') out += '\\\\';
    else if (ch === '"') out += '\\"';
    else if (ch === '\r') out += '\\r';
    else if (ch === '\n') out += '\\n';
    else if (ch === '\t') out += '\\t';
    else if (code < 0x20 || code === 0x7f) {
      out += `\\u${code.toString(16).padStart(4, '0')}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function dqStr(value: string): string {
  return `"${escapeDouble(value)}"`;
}

function escapePhpSingle(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function phpStr(value: string): string {
  return `'${escapePhpSingle(value)}'`;
}

function escapeRustStr(value: string): string {
  return dqStr(value);
}

function escapeGoStr(value: string): string {
  return dqStr(value);
}

function jsObjectKey(key: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : jsStr(key);
}

function formatJsonValue(value: unknown, pretty: boolean): string {
  return JSON.stringify(value, null, pretty ? 2 : undefined);
}

function indentLines(text: string, spaces: number): string {
  const pad = ' '.repeat(spaces);
  return text
    .split('\n')
    .map((line, idx) => (idx === 0 ? line : pad + line))
    .join('\n');
}

function formatPythonValue(value: unknown, pretty: boolean, level = 0): string {
  if (value === null || value === undefined) return 'None';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'None';
  if (typeof value === 'string') return dqStr(value);

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    if (!pretty) {
      return `[${value.map((v) => formatPythonValue(v, false, level + 1)).join(', ')}]`;
    }
    const pad = '    '.repeat(level + 1);
    const closePad = '    '.repeat(level);
    const items = value.map((v) => `${pad}${formatPythonValue(v, true, level + 1)}`);
    return `[\n${items.join(',\n')},\n${closePad}]`;
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return '{}';
    if (!pretty) {
      return `{${entries
        .map(([k, v]) => `${dqStr(k)}: ${formatPythonValue(v, false, level + 1)}`)
        .join(', ')}}`;
    }
    const pad = '    '.repeat(level + 1);
    const closePad = '    '.repeat(level);
    const items = entries.map(
      ([k, v]) => `${pad}${dqStr(k)}: ${formatPythonValue(v, true, level + 1)}`,
    );
    return `{\n${items.join(',\n')},\n${closePad}}`;
  }

  return dqStr(String(value));
}

function formatPhpValue(value: unknown, pretty: boolean, level = 0): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'null';
  if (typeof value === 'string') return phpStr(value);

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    if (!pretty) {
      return `[${value.map((v) => formatPhpValue(v, false, level + 1)).join(', ')}]`;
    }
    const pad = '    '.repeat(level + 1);
    const closePad = '    '.repeat(level);
    return `[\n${value
      .map((v) => `${pad}${formatPhpValue(v, true, level + 1)}`)
      .join(',\n')},\n${closePad}]`;
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return '[]';
    if (!pretty) {
      return `[${entries
        .map(([k, v]) => `${phpStr(k)} => ${formatPhpValue(v, false, level + 1)}`)
        .join(', ')}]`;
    }
    const pad = '    '.repeat(level + 1);
    const closePad = '    '.repeat(level);
    return `[\n${entries
      .map(([k, v]) => `${pad}${phpStr(k)} => ${formatPhpValue(v, true, level + 1)}`)
      .join(',\n')},\n${closePad}]`;
  }

  return phpStr(String(value));
}

function getEffectiveHeadersForClient(
  req: ParsedCurlRequest,
  opts: { skipAuthHeader?: boolean; skipContentTypeForMultipart?: boolean; skipCookieHeader?: boolean } = {},
): KeyValue[] {
  return req.headers.filter((h) => {
    const lower = h.key.toLowerCase();
    if (opts.skipAuthHeader && lower === 'authorization') return false;
    if (opts.skipCookieHeader && lower === 'cookie') return false;
    if (
      opts.skipContentTypeForMultipart &&
      lower === 'content-type' &&
      h.value.toLowerCase().includes('multipart/form-data')
    ) {
      return false;
    }
    return true;
  });
}

function buildUrlWithHash(req: ParsedCurlRequest, extractParams: boolean): string {
  if (extractParams && req.queryParams.length > 0) {
    return `${req.baseUrl}${req.hash}`;
  }
  return req.url;
}

function formatKeyValueObjectJs(pairs: KeyValue[], indent = 2): string {
  const pad = ' '.repeat(indent);
  const entries = pairs.map((p) => `${pad}${jsObjectKey(p.key)}: ${jsStr(p.value)},`);
  return `{\n${entries.join('\n')}\n}`;
}

function buildJsFetchLike(
  req: ParsedCurlRequest,
  options: CodeGenOptions,
  isTypeScript: boolean,
): string {
  const lines: string[] = [];
  const typed = isTypeScript && options.typeScriptTyping;
  const extractParams = options.extractQueryParams && req.queryParams.length > 0;
  const useBearerHelper = options.inlineAuthHelper && req.auth?.type === 'bearer';
  const useBasicHelper = options.inlineAuthHelper && req.auth?.type === 'basic';

  if (typed) {
    lines.push('type ApiResponse = Record<string, unknown>;');
    lines.push('');
  }

  const bodyIndent = options.asyncAwait ? '  ' : '';

  if (options.asyncAwait) {
    lines.push(
      typed
        ? 'async function sendRequest(): Promise<ApiResponse> {'
        : 'async function sendRequest() {',
    );
  }

  if (useBearerHelper && req.auth?.type === 'bearer') {
    lines.push(`${bodyIndent}const token = ${jsStr(req.auth.token)};`);
  }
  if (useBasicHelper && req.auth?.type === 'basic') {
    lines.push(
      `${bodyIndent}const basicAuth = btoa(${jsStr(`${req.auth.username}:${req.auth.password}`)});`,
    );
  }

  // URL setup
  if (extractParams) {
    lines.push(`${bodyIndent}const url = new URL(${jsStr(req.baseUrl + req.hash)});`);
    for (const p of req.queryParams) {
      lines.push(`${bodyIndent}url.searchParams.append(${jsStr(p.key)}, ${jsStr(p.value)});`);
    }
  } else {
    lines.push(`${bodyIndent}const url = ${jsStr(req.url)};`);
  }

  // Body setup
  let bodyExpr: string | null = null;
  if (req.bodyKind === 'multipart') {
    lines.push(`${bodyIndent}const formData = new FormData();`);
    for (const field of req.multipartFields) {
      if (field.isFile) {
        const comment = field.filePath ? ` // Attach File/Blob from ${field.filePath}` : '';
        lines.push(
          `${bodyIndent}formData.append(${jsStr(field.name)}, new Blob([]), ${jsStr(
            field.filePath?.split(/[\\/]/).pop() || 'file',
          )});${comment}`,
        );
      } else {
        lines.push(`${bodyIndent}formData.append(${jsStr(field.name)}, ${jsStr(field.value)});`);
      }
    }
    bodyExpr = 'formData';
  } else if (req.bodyKind === 'form-urlencoded') {
    lines.push(`${bodyIndent}const body = new URLSearchParams();`);
    for (const f of req.formFields) {
      lines.push(`${bodyIndent}body.append(${jsStr(f.key)}, ${jsStr(f.value)});`);
    }
    bodyExpr = 'body';
  } else if (req.bodyKind === 'json' && req.hasValidJson) {
    const formatted = formatJsonValue(req.jsonBody, options.prettyJson);
    const jsonVar = indentLines(formatted, bodyIndent.length);
    bodyExpr = `JSON.stringify(${jsonVar})`;
  } else if (req.bodyKind === 'raw' && req.rawBody !== null) {
    bodyExpr = jsStr(req.rawBody);
  }

  // Headers
  const headerEntries = getEffectiveHeadersForClient(req, {
    skipAuthHeader: useBearerHelper || useBasicHelper,
    skipContentTypeForMultipart: req.bodyKind === 'multipart',
  });

  const headerLines: string[] = [];
  if (useBearerHelper) {
    headerLines.push(`${bodyIndent}    Authorization: \`Bearer \${token}\`,`);
  } else if (useBasicHelper) {
    headerLines.push(`${bodyIndent}    Authorization: \`Basic \${basicAuth}\`,`);
  } else if (req.auth?.type === 'basic') {
    const encoded = encodeBase64Utf8(`${req.auth.username}:${req.auth.password}`);
    headerLines.push(`${bodyIndent}    Authorization: ${jsStr(`Basic ${encoded}`)},`);
  }

  for (const h of headerEntries) {
    headerLines.push(`${bodyIndent}    ${jsObjectKey(h.key)}: ${jsStr(h.value)},`);
  }

  lines.push('');
  lines.push(
    typed
      ? `${bodyIndent}const requestInit: RequestInit = {`
      : `${bodyIndent}const requestInit = {`,
  );
  lines.push(`${bodyIndent}  method: ${jsStr(req.method)},`);
  if (headerLines.length > 0) {
    lines.push(`${bodyIndent}  headers: {`);
    lines.push(...headerLines);
    lines.push(`${bodyIndent}  },`);
  }
  if (bodyExpr !== null && req.method !== 'GET' && req.method !== 'HEAD') {
    lines.push(`${bodyIndent}  body: ${bodyExpr},`);
  }
  if (req.followRedirects) {
    lines.push(`${bodyIndent}  redirect: 'follow',`);
  }
  lines.push(`${bodyIndent}};`);
  lines.push('');

  if (options.asyncAwait) {
    lines.push(`${bodyIndent}const response = await fetch(url, requestInit);`);
    lines.push(`${bodyIndent}if (!response.ok) {`);
    lines.push(`${bodyIndent}  throw new Error(\`HTTP \${response.status}: \${response.statusText}\`);`);
    lines.push(`${bodyIndent}}`);
    if (req.method === 'HEAD') {
      lines.push(`${bodyIndent}return Object.fromEntries(response.headers.entries());`);
    } else if (typed) {
      lines.push(`${bodyIndent}const data: ApiResponse = await response.json();`);
      lines.push(`${bodyIndent}return data;`);
    } else {
      lines.push(`${bodyIndent}const data = await response.json();`);
      lines.push(`${bodyIndent}return data;`);
    }
    lines.push('}');
    lines.push('');
    lines.push('sendRequest().then(console.log).catch(console.error);');
  } else {
    lines.push('fetch(url, requestInit)');
    lines.push('  .then((response) => {');
    lines.push('    if (!response.ok) {');
    lines.push('      throw new Error(`HTTP ${response.status}: ${response.statusText}`);');
    lines.push('    }');
    lines.push(
      req.method === 'HEAD'
        ? '    return Object.fromEntries(response.headers.entries());'
        : typed
          ? '    return response.json() as Promise<ApiResponse>;'
          : '    return response.json();',
    );
    lines.push('  })');
    lines.push('  .then((data) => console.log(data))');
    lines.push('  .catch((error) => console.error(error));');
  }

  return lines.join('\n');
}

function generateAxios(req: ParsedCurlRequest, options: CodeGenOptions): string {
  const lines: string[] = [];
  const typed = options.typeScriptTyping;
  const extractParams = options.extractQueryParams && req.queryParams.length > 0;
  const useBearerHelper = options.inlineAuthHelper && req.auth?.type === 'bearer';
  const useBasicHelper = req.auth?.type === 'basic';

  if (typed) {
    lines.push("import axios, { type AxiosRequestConfig, type AxiosResponse } from 'axios';");
    lines.push('');
    lines.push('type ApiResponse = Record<string, unknown>;');
  } else {
    lines.push("import axios from 'axios';");
  }

  if (req.insecure) {
    lines.push("import https from 'node:https';");
  }

  lines.push('');

  const bodyIndent = options.asyncAwait ? '  ' : '';
  if (options.asyncAwait) {
    lines.push(
      typed
        ? 'async function sendRequest(): Promise<ApiResponse> {'
        : 'async function sendRequest() {',
    );
  }

  if (useBearerHelper && req.auth?.type === 'bearer') {
    lines.push(`${bodyIndent}const token = ${jsStr(req.auth.token)};`);
  }

  if (req.bodyKind === 'multipart') {
    lines.push(`${bodyIndent}const formData = new FormData();`);
    for (const field of req.multipartFields) {
      if (field.isFile) {
        lines.push(
          `${bodyIndent}formData.append(${jsStr(field.name)}, new Blob([]), ${jsStr(
            field.filePath?.split(/[\\/]/).pop() || 'file',
          )});`,
        );
      } else {
        lines.push(`${bodyIndent}formData.append(${jsStr(field.name)}, ${jsStr(field.value)});`);
      }
    }
  } else if (req.bodyKind === 'form-urlencoded') {
    lines.push(`${bodyIndent}const data = new URLSearchParams();`);
    for (const f of req.formFields) {
      lines.push(`${bodyIndent}data.append(${jsStr(f.key)}, ${jsStr(f.value)});`);
    }
  }

  const headerEntries = getEffectiveHeadersForClient(req, {
    skipAuthHeader: useBearerHelper || useBasicHelper,
    skipContentTypeForMultipart: req.bodyKind === 'multipart',
  });

  lines.push(
    typed
      ? `${bodyIndent}const config: AxiosRequestConfig = {`
      : `${bodyIndent}const config = {`,
  );
  lines.push(`${bodyIndent}  method: ${jsStr(req.method.toLowerCase())},`);
  lines.push(`${bodyIndent}  url: ${jsStr(buildUrlWithHash(req, extractParams))},`);

  if (extractParams) {
    lines.push(`${bodyIndent}  params: ${indentLines(formatKeyValueObjectJs(req.queryParams, 4), bodyIndent.length)},`);
  }

  if (useBasicHelper && req.auth?.type === 'basic') {
    lines.push(`${bodyIndent}  auth: {`);
    lines.push(`${bodyIndent}    username: ${jsStr(req.auth.username)},`);
    lines.push(`${bodyIndent}    password: ${jsStr(req.auth.password)},`);
    lines.push(`${bodyIndent}  },`);
  }

  const headerLines: string[] = [];
  if (useBearerHelper) {
    headerLines.push(`${bodyIndent}    Authorization: \`Bearer \${token}\`,`);
  }
  for (const h of headerEntries) {
    headerLines.push(`${bodyIndent}    ${jsObjectKey(h.key)}: ${jsStr(h.value)},`);
  }
  if (headerLines.length > 0) {
    lines.push(`${bodyIndent}  headers: {`);
    lines.push(...headerLines);
    lines.push(`${bodyIndent}  },`);
  }

  if (req.bodyKind === 'multipart') {
    lines.push(`${bodyIndent}  data: formData,`);
  } else if (req.bodyKind === 'form-urlencoded') {
    lines.push(`${bodyIndent}  data,`);
  } else if (req.bodyKind === 'json' && req.hasValidJson) {
    const formatted = formatJsonValue(req.jsonBody, options.prettyJson);
    lines.push(`${bodyIndent}  data: ${indentLines(formatted, bodyIndent.length + 2)},`);
  } else if (req.bodyKind === 'raw' && req.rawBody !== null) {
    lines.push(`${bodyIndent}  data: ${jsStr(req.rawBody)},`);
  }

  if (req.followRedirects) {
    lines.push(`${bodyIndent}  maxRedirects: 5,`);
  }
  if (req.insecure) {
    lines.push(`${bodyIndent}  httpsAgent: new https.Agent({ rejectUnauthorized: false }),`);
  }

  lines.push(`${bodyIndent}};`);
  lines.push('');

  if (options.asyncAwait) {
    lines.push(
      typed
        ? `${bodyIndent}const response: AxiosResponse<ApiResponse> = await axios.request<ApiResponse>(config);`
        : `${bodyIndent}const response = await axios.request(config);`,
    );
    lines.push(`${bodyIndent}return response.data;`);
    lines.push('}');
    lines.push('');
    lines.push('sendRequest().then(console.log).catch(console.error);');
  } else {
    lines.push(typed ? 'axios.request<ApiResponse>(config)' : 'axios.request(config)');
    lines.push('  .then((response) => console.log(response.data))');
    lines.push('  .catch((error) => console.error(error));');
  }

  return lines.join('\n');
}

function generatePythonRequests(req: ParsedCurlRequest, options: CodeGenOptions): string {
  const lines: string[] = ['import requests', ''];
  const extractParams = options.extractQueryParams && req.queryParams.length > 0;
  const useBearerHelper = options.inlineAuthHelper && req.auth?.type === 'bearer';
  const useBasicAuth = req.auth?.type === 'basic';
  const useCookiesDict = req.cookies.length > 0;

  if (useBearerHelper && req.auth?.type === 'bearer') {
    lines.push(`token = ${dqStr(req.auth.token)}`);
  }

  lines.push(`url = ${dqStr(buildUrlWithHash(req, extractParams))}`);

  const headerEntries = getEffectiveHeadersForClient(req, {
    skipAuthHeader: useBearerHelper || useBasicAuth,
    skipCookieHeader: useCookiesDict,
    skipContentTypeForMultipart: req.bodyKind === 'multipart',
  });

  if (headerEntries.length > 0 || useBearerHelper) {
    lines.push('headers = {');
    if (useBearerHelper) {
      lines.push('    "Authorization": f"Bearer {token}",');
    }
    for (const h of headerEntries) {
      lines.push(`    ${dqStr(h.key)}: ${dqStr(h.value)},`);
    }
    lines.push('}');
  }

  if (extractParams) {
    // Preserve repeated query keys using list of tuples if needed
    const hasDuplicates =
      new Set(req.queryParams.map((p) => p.key)).size !== req.queryParams.length;
    if (hasDuplicates) {
      lines.push('params = [');
      for (const p of req.queryParams) {
        lines.push(`    (${dqStr(p.key)}, ${dqStr(p.value)}),`);
      }
      lines.push(']');
    } else {
      lines.push('params = {');
      for (const p of req.queryParams) {
        lines.push(`    ${dqStr(p.key)}: ${dqStr(p.value)},`);
      }
      lines.push('}');
    }
  }

  if (useCookiesDict) {
    lines.push('cookies = {');
    for (const c of req.cookies) {
      lines.push(`    ${dqStr(c.key)}: ${dqStr(c.value)},`);
    }
    lines.push('}');
  }

  const callArgs: string[] = [dqStr(req.method), 'url'];
  if (headerEntries.length > 0 || useBearerHelper) callArgs.push('headers=headers');
  if (extractParams) callArgs.push('params=params');
  if (useCookiesDict) callArgs.push('cookies=cookies');
  if (useBasicAuth && req.auth?.type === 'basic') {
    callArgs.push(`auth=(${dqStr(req.auth.username)}, ${dqStr(req.auth.password)})`);
  }

  if (req.bodyKind === 'json' && req.hasValidJson) {
    lines.push(`payload = ${formatPythonValue(req.jsonBody, options.prettyJson)}`);
    callArgs.push('json=payload');
  } else if (req.bodyKind === 'form-urlencoded') {
    lines.push('data = {');
    for (const f of req.formFields) {
      lines.push(`    ${dqStr(f.key)}: ${dqStr(f.value)},`);
    }
    lines.push('}');
    callArgs.push('data=data');
  } else if (req.bodyKind === 'multipart') {
    const textFields = req.multipartFields.filter((f) => !f.isFile);
    const fileFields = req.multipartFields.filter((f) => f.isFile);
    if (textFields.length > 0) {
      lines.push('data = {');
      for (const f of textFields) {
        lines.push(`    ${dqStr(f.name)}: ${dqStr(f.value)},`);
      }
      lines.push('}');
      callArgs.push('data=data');
    }
    if (fileFields.length > 0) {
      lines.push('files = {');
      for (const f of fileFields) {
        const path = f.filePath || 'file';
        const fname = path.split(/[\\/]/).pop() || 'file';
        if (f.contentType) {
          lines.push(
            `    ${dqStr(f.name)}: (${dqStr(fname)}, open(${dqStr(path)}, "rb"), ${dqStr(f.contentType)}),`,
          );
        } else {
          lines.push(`    ${dqStr(f.name)}: (${dqStr(fname)}, open(${dqStr(path)}, "rb")),`);
        }
      }
      lines.push('}');
      callArgs.push('files=files');
    }
  } else if (req.bodyKind === 'raw' && req.rawBody !== null) {
    lines.push(`data = ${dqStr(req.rawBody)}`);
    callArgs.push('data=data');
  }

  if (req.followRedirects) callArgs.push('allow_redirects=True');
  if (req.insecure) callArgs.push('verify=False');

  lines.push('');
  lines.push('response = requests.request(');
  for (const arg of callArgs) {
    lines.push(`    ${arg},`);
  }
  lines.push(')');
  lines.push('response.raise_for_status()');
  lines.push('print(response.status_code)');
  lines.push('print(response.text)');

  return lines.join('\n');
}

function generateGoHttp(req: ParsedCurlRequest, options: CodeGenOptions): string {
  const imports = new Set<string>(['fmt', 'io', 'net/http']);
  const extractParams = options.extractQueryParams && req.queryParams.length > 0;
  const useBasicAuth = req.auth?.type === 'basic';
  const useBearerHelper = options.inlineAuthHelper && req.auth?.type === 'bearer';

  if (extractParams || req.bodyKind === 'form-urlencoded') {
    imports.add('net/url');
  }
  if (req.bodyKind === 'json' && req.hasValidJson) {
    imports.add('bytes');
  } else if (req.bodyKind === 'form-urlencoded' || req.bodyKind === 'raw') {
    imports.add('strings');
  } else if (req.bodyKind === 'multipart') {
    imports.add('bytes');
    imports.add('mime/multipart');
    if (req.multipartFields.some((f) => f.isFile)) {
      imports.add('os');
    }
  }
  if (req.insecure) {
    imports.add('crypto/tls');
  }

  const sortedImports = Array.from(imports).sort();
  const lines: string[] = ['package main', '', 'import ('];
  for (const imp of sortedImports) {
    lines.push(`\t"${imp}"`);
  }
  lines.push(')', '', 'func main() {');

  if (extractParams) {
    lines.push(`\tu, err := url.Parse(${escapeGoStr(req.baseUrl + req.hash)})`);
    lines.push('\tif err != nil {');
    lines.push('\t\tpanic(err)');
    lines.push('\t}');
    lines.push('\tq := u.Query()');
    for (const p of req.queryParams) {
      lines.push(`\tq.Add(${escapeGoStr(p.key)}, ${escapeGoStr(p.value)})`);
    }
    lines.push('\tu.RawQuery = q.Encode()');
    lines.push('\ttargetURL := u.String()');
  } else {
    lines.push(`\ttargetURL := ${escapeGoStr(req.url)}`);
  }

  let bodyArg = 'nil';
  let multipartContentType = false;

  if (req.bodyKind === 'json' && req.hasValidJson) {
    const jsonText = formatJsonValue(req.jsonBody, options.prettyJson);
    lines.push(`\tpayload := []byte(${escapeGoStr(jsonText)})`);
    bodyArg = 'bytes.NewReader(payload)';
  } else if (req.bodyKind === 'form-urlencoded') {
    lines.push('\tform := url.Values{}');
    for (const f of req.formFields) {
      lines.push(`\tform.Add(${escapeGoStr(f.key)}, ${escapeGoStr(f.value)})`);
    }
    bodyArg = 'strings.NewReader(form.Encode())';
  } else if (req.bodyKind === 'multipart') {
    multipartContentType = true;
    lines.push('\tvar buf bytes.Buffer');
    lines.push('\twriter := multipart.NewWriter(&buf)');
    for (const f of req.multipartFields) {
      if (f.isFile) {
        const path = f.filePath || 'file';
        const fname = path.split(/[\\/]/).pop() || 'file';
        lines.push(`\tpart, err := writer.CreateFormFile(${escapeGoStr(f.name)}, ${escapeGoStr(fname)})`);
        lines.push('\tif err != nil { panic(err) }');
        lines.push(`\tf, err := os.Open(${escapeGoStr(path)})`);
        lines.push('\tif err != nil { panic(err) }');
        lines.push('\t_, err = io.Copy(part, f)');
        lines.push('\tf.Close()');
        lines.push('\tif err != nil { panic(err) }');
      } else {
        lines.push(`\tif err := writer.WriteField(${escapeGoStr(f.name)}, ${escapeGoStr(f.value)}); err != nil { panic(err) }`);
      }
    }
    lines.push('\tif err := writer.Close(); err != nil { panic(err) }');
    bodyArg = '&buf';
  } else if (req.bodyKind === 'raw' && req.rawBody !== null) {
    bodyArg = `strings.NewReader(${escapeGoStr(req.rawBody)})`;
  }

  lines.push('');
  lines.push(`\treq, err := http.NewRequest(${escapeGoStr(req.method)}, targetURL, ${bodyArg})`);
  lines.push('\tif err != nil {');
  lines.push('\t\tpanic(err)');
  lines.push('\t}');

  if (multipartContentType) {
    lines.push('\treq.Header.Set("Content-Type", writer.FormDataContentType())');
  }

  if (useBearerHelper && req.auth?.type === 'bearer') {
    lines.push(`\ttoken := ${escapeGoStr(req.auth.token)}`);
    lines.push('\treq.Header.Set("Authorization", "Bearer "+token)');
  }
  if (useBasicAuth && req.auth?.type === 'basic') {
    lines.push(`\treq.SetBasicAuth(${escapeGoStr(req.auth.username)}, ${escapeGoStr(req.auth.password)})`);
  }

  const headerEntries = getEffectiveHeadersForClient(req, {
    skipAuthHeader: useBearerHelper || useBasicAuth,
    skipContentTypeForMultipart: req.bodyKind === 'multipart',
  });
  for (const h of headerEntries) {
    lines.push(`\treq.Header.Set(${escapeGoStr(h.key)}, ${escapeGoStr(h.value)})`);
  }

  if (req.insecure) {
    lines.push('\tclient := &http.Client{');
    lines.push('\t\tTransport: &http.Transport{');
    lines.push('\t\t\tTLSClientConfig: &tls.Config{InsecureSkipVerify: true},');
    lines.push('\t\t},');
    lines.push('\t}');
  } else {
    lines.push('\tclient := &http.Client{}');
  }

  lines.push('\tresp, err := client.Do(req)');
  lines.push('\tif err != nil {');
  lines.push('\t\tpanic(err)');
  lines.push('\t}');
  lines.push('\tdefer resp.Body.Close()');
  lines.push('');
  lines.push('\tbody, err := io.ReadAll(resp.Body)');
  lines.push('\tif err != nil {');
  lines.push('\t\tpanic(err)');
  lines.push('\t}');
  lines.push('\tfmt.Printf("Status: %s\\n%s\\n", resp.Status, string(body))');
  lines.push('}');

  return lines.join('\n');
}

function generateRustReqwest(req: ParsedCurlRequest, options: CodeGenOptions): string {
  const extractParams = options.extractQueryParams && req.queryParams.length > 0;
  const useBearer = options.inlineAuthHelper && req.auth?.type === 'bearer';
  const useBasic = req.auth?.type === 'basic';

  const lines: string[] = [];
  if (req.bodyKind === 'multipart') {
    lines.push('use reqwest::multipart;');
  }
  lines.push('use reqwest::{Client, Method};');
  if (req.bodyKind === 'json' && req.hasValidJson) {
    lines.push('use serde_json::json;');
  }
  lines.push('');
  lines.push('#[tokio::main]');
  lines.push('async fn main() -> Result<(), Box<dyn std::error::Error>> {');

  if (req.insecure) {
    lines.push('    let client = Client::builder()');
    lines.push('        .danger_accept_invalid_certs(true)');
    lines.push('        .build()?;');
  } else {
    lines.push('    let client = Client::new();');
  }

  if (req.bodyKind === 'multipart') {
    lines.push('    let form = multipart::Form::new()');
    for (const f of req.multipartFields) {
      if (f.isFile) {
        const path = f.filePath || 'file';
        lines.push(`        .file(${escapeRustStr(f.name)}, ${escapeRustStr(path)}).await?`);
      } else {
        lines.push(`        .text(${escapeRustStr(f.name)}, ${escapeRustStr(f.value)})`);
      }
    }
    lines.push('        ;');
  }

  if (useBearer && req.auth?.type === 'bearer') {
    lines.push(`    let token = ${escapeRustStr(req.auth.token)};`);
  }

  const targetUrl = buildUrlWithHash(req, extractParams);
  lines.push(`    let method = Method::from_bytes(b${escapeRustStr(req.method)})?;`);
  lines.push(`    let response = client`);
  lines.push(`        .request(method, ${escapeRustStr(targetUrl)})`);

  if (extractParams) {
    lines.push('        .query(&[');
    for (const p of req.queryParams) {
      lines.push(`            (${escapeRustStr(p.key)}, ${escapeRustStr(p.value)}),`);
    }
    lines.push('        ])');
  }

  if (useBearer) {
    lines.push('        .bearer_auth(token)');
  } else if (useBasic && req.auth?.type === 'basic') {
    lines.push(
      `        .basic_auth(${escapeRustStr(req.auth.username)}, Some(${escapeRustStr(req.auth.password)}))`,
    );
  }

  const headerEntries = getEffectiveHeadersForClient(req, {
    skipAuthHeader: useBearer || useBasic,
    skipContentTypeForMultipart: req.bodyKind === 'multipart',
  });
  for (const h of headerEntries) {
    lines.push(`        .header(${escapeRustStr(h.key)}, ${escapeRustStr(h.value)})`);
  }

  if (req.bodyKind === 'json' && req.hasValidJson) {
    const jsonFormatted = formatJsonValue(req.jsonBody, options.prettyJson);
    lines.push(`        .json(&json!(${indentLines(jsonFormatted, 8)}))`);
  } else if (req.bodyKind === 'form-urlencoded') {
    lines.push('        .form(&[');
    for (const f of req.formFields) {
      lines.push(`            (${escapeRustStr(f.key)}, ${escapeRustStr(f.value)}),`);
    }
    lines.push('        ])');
  } else if (req.bodyKind === 'multipart') {
    lines.push('        .multipart(form)');
  } else if (req.bodyKind === 'raw' && req.rawBody !== null) {
    lines.push(`        .body(${escapeRustStr(req.rawBody)})`);
  }

  lines.push('        .send()');
  lines.push('        .await?;');
  lines.push('');
  lines.push('    println!("Status: {}", response.status());');
  lines.push('    println!("{}", response.text().await?);');
  lines.push('    Ok(())');
  lines.push('}');

  return lines.join('\n');
}

function generatePhpCurl(req: ParsedCurlRequest, options: CodeGenOptions): string {
  const lines: string[] = ['<?php', ''];
  const extractParams = options.extractQueryParams && req.queryParams.length > 0;
  const useBasic = req.auth?.type === 'basic';
  const useBearer = options.inlineAuthHelper && req.auth?.type === 'bearer';

  if (useBearer && req.auth?.type === 'bearer') {
    lines.push(`$token = ${phpStr(req.auth.token)};`);
  }

  if (extractParams) {
    lines.push('$params = [');
    for (const p of req.queryParams) {
      lines.push(`    ${phpStr(p.key)} => ${phpStr(p.value)},`);
    }
    lines.push('];');
    lines.push(`$url = ${phpStr(req.baseUrl)} . '?' . http_build_query($params)${req.hash ? ` . ${phpStr(req.hash)}` : ''};`);
  } else {
    lines.push(`$url = ${phpStr(req.url)};`);
  }

  lines.push('');
  lines.push('$ch = curl_init();');
  lines.push('curl_setopt_array($ch, [');
  lines.push('    CURLOPT_URL => $url,');
  lines.push('    CURLOPT_RETURNTRANSFER => true,');
  lines.push(`    CURLOPT_CUSTOMREQUEST => ${phpStr(req.method)},`);

  if (req.headOnly) {
    lines.push('    CURLOPT_NOBODY => true,');
  }
  if (req.followRedirects) {
    lines.push('    CURLOPT_FOLLOWLOCATION => true,');
  }
  if (req.compressed) {
    lines.push("    CURLOPT_ENCODING => '',");
  }
  if (req.insecure) {
    lines.push('    CURLOPT_SSL_VERIFYPEER => false,');
    lines.push('    CURLOPT_SSL_VERIFYHOST => 0,');
  }
  if (useBasic && req.auth?.type === 'basic') {
    lines.push(`    CURLOPT_USERPWD => ${phpStr(`${req.auth.username}:${req.auth.password}`)},`);
  }

  const headerEntries = getEffectiveHeadersForClient(req, {
    skipAuthHeader: useBearer || useBasic,
    skipContentTypeForMultipart: req.bodyKind === 'multipart',
  });

  if (headerEntries.length > 0 || useBearer) {
    lines.push('    CURLOPT_HTTPHEADER => [');
    if (useBearer) {
      lines.push(`        'Authorization: Bearer ' . $token,`);
    }
    for (const h of headerEntries) {
      lines.push(`        ${phpStr(`${h.key}: ${h.value}`)},`);
    }
    lines.push('    ],');
  }

  if (req.bodyKind === 'json' && req.hasValidJson) {
    lines.push(
      `    CURLOPT_POSTFIELDS => json_encode(${indentLines(formatPhpValue(req.jsonBody, options.prettyJson), 4)}),`,
    );
  } else if (req.bodyKind === 'form-urlencoded') {
    lines.push('    CURLOPT_POSTFIELDS => http_build_query([');
    for (const f of req.formFields) {
      lines.push(`        ${phpStr(f.key)} => ${phpStr(f.value)},`);
    }
    lines.push('    ]),');
  } else if (req.bodyKind === 'multipart') {
    lines.push('    CURLOPT_POSTFIELDS => [');
    for (const f of req.multipartFields) {
      if (f.isFile) {
        const path = f.filePath || 'file';
        const mime = f.contentType ? `, ${phpStr(f.contentType)}` : '';
        lines.push(`        ${phpStr(f.name)} => new CURLFile(${phpStr(path)}${mime}),`);
      } else {
        lines.push(`        ${phpStr(f.name)} => ${phpStr(f.value)},`);
      }
    }
    lines.push('    ],');
  } else if (req.bodyKind === 'raw' && req.rawBody !== null) {
    lines.push(`    CURLOPT_POSTFIELDS => ${phpStr(req.rawBody)},`);
  }

  lines.push(']);');
  lines.push('');
  lines.push('$response = curl_exec($ch);');
  lines.push('if ($response === false) {');
  lines.push("    fwrite(STDERR, 'cURL Error: ' . curl_error($ch) . PHP_EOL);");
  lines.push('    curl_close($ch);');
  lines.push('    exit(1);');
  lines.push('}');
  lines.push('$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);');
  lines.push('curl_close($ch);');
  lines.push('');
  lines.push('echo "Status: {$status}" . PHP_EOL;');
  lines.push('echo $response . PHP_EOL;');

  return lines.join('\n');
}

function generateHttpRaw(req: ParsedCurlRequest, options: CodeGenOptions): string {
  let target = req.path || '/';
  if (req.queryParams.length > 0) {
    const qs = new URLSearchParams();
    for (const p of req.queryParams) {
      qs.append(p.key, p.value);
    }
    target += `?${qs.toString()}`;
  }

  const lines: string[] = [`${req.method} ${target} HTTP/1.1`];
  if (req.host && !getHeader(req.headers, 'host')) {
    lines.push(`Host: ${req.host}`);
  }

  if (req.auth?.type === 'basic' && !getHeader(req.headers, 'authorization')) {
    const encoded = encodeBase64Utf8(`${req.auth.username}:${req.auth.password}`);
    lines.push(`Authorization: Basic ${encoded}`);
  }

  let bodyStr = '';
  if (req.bodyKind === 'json' && req.hasValidJson) {
    bodyStr = formatJsonValue(req.jsonBody, options.prettyJson);
  } else if (req.bodyKind === 'form-urlencoded' && req.rawBody !== null) {
    bodyStr = req.rawBody;
  } else if (req.bodyKind === 'raw' && req.rawBody !== null) {
    bodyStr = req.rawBody;
  } else if (req.bodyKind === 'multipart') {
    const boundary = '----RunLumiFormBoundary7MA4YWxkTrZu0gW';
    const parts: string[] = [];
    for (const f of req.multipartFields) {
      parts.push(`--${boundary}`);
      if (f.isFile) {
        const fname = f.filePath?.split(/[\\/]/).pop() || 'file';
        parts.push(
          `Content-Disposition: form-data; name="${f.name}"; filename="${fname}"`,
        );
        parts.push(`Content-Type: ${f.contentType || 'application/octet-stream'}`);
        parts.push('');
        parts.push(`<contents of ${f.filePath || fname}>`);
      } else {
        parts.push(`Content-Disposition: form-data; name="${f.name}"`);
        parts.push('');
        parts.push(f.value);
      }
    }
    parts.push(`--${boundary}--`);
    bodyStr = parts.join('\n');
    if (!getHeader(req.headers, 'content-type')) {
      lines.push(`Content-Type: multipart/form-data; boundary=${boundary}`);
    }
  }

  for (const h of req.headers) {
    lines.push(`${h.key}: ${h.value}`);
  }

  if (bodyStr && !getHeader(req.headers, 'content-length')) {
    const byteLen = new TextEncoder().encode(bodyStr).length;
    lines.push(`Content-Length: ${byteLen}`);
  }

  if (bodyStr) {
    lines.push('');
    lines.push(bodyStr);
  }

  return lines.join('\n');
}

export function generateCode(
  req: ParsedCurlRequest,
  language: OutputLanguage,
  options: CodeGenOptions = DEFAULT_CODE_GEN_OPTIONS,
): string {
  switch (language) {
    case 'js-fetch':
      return buildJsFetchLike(req, options, false);
    case 'ts-fetch':
      return buildJsFetchLike(req, options, true);
    case 'axios':
      return generateAxios(req, options);
    case 'python-requests':
      return generatePythonRequests(req, options);
    case 'go-http':
      return generateGoHttp(req, options);
    case 'rust-reqwest':
      return generateRustReqwest(req, options);
    case 'php-curl':
      return generatePhpCurl(req, options);
    case 'http-raw':
      return generateHttpRaw(req, options);
  }
}
