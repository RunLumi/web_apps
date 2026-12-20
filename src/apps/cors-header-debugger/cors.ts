export type HttpMethod = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

export type ServerTarget =
  | 'nginx'
  | 'cloudflare-workers'
  | 'express'
  | 'caddy'
  | 'apache'
  | 'fastapi';

export type DebugPresetId =
  | 'missing-acao'
  | 'wildcard-credentials'
  | 'missing-auth-header'
  | 'missing-vary-origin'
  | 'options-204-allowed'
  | 'working-credentials';

export type ContentTypeOption =
  | 'none'
  | 'application/json'
  | 'text/plain'
  | 'application/x-www-form-urlencoded'
  | 'multipart/form-data';

export type CorsErrorCode =
  | 'origin-empty'
  | 'origin-invalid'
  | 'origin-scheme'
  | 'origin-has-path'
  | 'target-empty'
  | 'target-invalid'
  | 'target-scheme'
  | 'headers-too-long'
  | 'input-injection';

export type CorsIssueSeverity = 'error' | 'warning';
export type CorsIssueStage = 'preflight' | 'actual' | 'both';

export type CorsIssueCode =
  | 'preflight-status'
  | 'missing-acao'
  | 'multiple-acao'
  | 'acao-trailing-slash'
  | 'wildcard-with-credentials'
  | 'acao-mismatch'
  | 'missing-acac'
  | 'acac-case'
  | 'missing-acam'
  | 'wildcard-methods-credentials'
  | 'method-not-allowed'
  | 'method-case-mismatch'
  | 'missing-acah'
  | 'wildcard-headers-credentials'
  | 'auth-not-covered-by-wildcard'
  | 'header-not-allowed'
  | 'missing-acapn'
  | 'missing-vary-origin'
  | 'invalid-max-age'
  | 'wildcard-expose-credentials'
  | 'malformed-header-line';

export type PreflightReasonCode = 'method' | 'content-type' | 'header' | 'private-network';

export type PreflightReason = {
  code: PreflightReasonCode;
  detail?: string;
};

export type CorsIssue = {
  severity: CorsIssueSeverity;
  stage: CorsIssueStage;
  code: CorsIssueCode;
  header?: string;
  detail?: string;
  expected?: string;
  fix?: string;
};

export type CorsDebugInput = {
  pageOrigin: string;
  targetUrl: string;
  method: HttpMethod;
  contentType: ContentTypeOption;
  requestHeaders: string;
  credentials: boolean;
  privateNetwork: boolean;
  preflightResponseHeaders: string;
  actualResponseHeaders: string;
};

export type CorsConfigInput = {
  allowedOrigins: string;
  allowedMethods: HttpMethod[];
  allowedHeaders: string;
  exposedHeaders: string;
  allowCredentials: boolean;
  maxAge: string;
  varyOrigin: boolean;
  allowPrivateNetwork: boolean;
};

export type CorsConfigWarningCode =
  | 'wildcard-with-credentials'
  | 'wildcard-auth-header'
  | 'wildcard-expose-credentials'
  | 'max-age-capped'
  | 'missing-vary-origin';

export type CorsConfigWarning = {
  code: CorsConfigWarningCode;
  severity: CorsIssueSeverity;
};

export type CorsConfigErrorCode =
  | 'origins-empty'
  | 'origins-limit'
  | 'origin-invalid'
  | 'origin-scheme'
  | 'origin-has-path'
  | 'origin-injection'
  | 'methods-empty'
  | 'headers-limit'
  | 'header-invalid'
  | 'header-injection'
  | 'max-age-invalid';

export type CorsConfigError = {
  field: 'allowedOrigins' | 'allowedMethods' | 'allowedHeaders' | 'exposedHeaders' | 'maxAge';
  code: CorsConfigErrorCode;
  detail?: string;
};

export type CorsAnalysis = {
  verdict: 'pass' | 'blocked';
  requestType: 'same-origin' | 'simple' | 'preflight';
  pageOrigin: string;
  targetUrl: string;
  targetOrigin: string;
  preflightReasons: PreflightReason[];
  preflightStatus: number | null;
  actualStatus: number | null;
  issues: CorsIssue[];
  errorCount: number;
  warningCount: number;
  recommendedHeaders: string[];
  curlPreflight: string;
  curlActual: string;
  actualProvided: boolean;
  suggestedConfig: CorsConfigInput;
};

export type AnalyzeCorsResult =
  | { ok: true; result: CorsAnalysis }
  | { ok: false; error: { field: 'pageOrigin' | 'targetUrl' | 'headers'; code: CorsErrorCode } };

export type GenerateConfigResult =
  | {
      ok: true;
      filename: string;
      config: string;
      lineCount: number;
      warnings: CorsConfigWarning[];
      origins: string[];
      hasWildcard: boolean;
    }
  | { ok: false; error: CorsConfigError };

export const HTTP_METHODS: readonly HttpMethod[] = [
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'DELETE',
  'PATCH',
];

export const CONTENT_TYPES: readonly ContentTypeOption[] = [
  'none',
  'application/json',
  'text/plain',
  'application/x-www-form-urlencoded',
  'multipart/form-data',
];

export const SERVER_TARGETS: readonly { id: ServerTarget; filename: string }[] = [
  { id: 'nginx', filename: 'cors-nginx.conf' },
  { id: 'cloudflare-workers', filename: 'cors-worker.js' },
  { id: 'express', filename: 'cors-express.js' },
  { id: 'caddy', filename: 'Caddyfile' },
  { id: 'apache', filename: '.htaccess' },
  { id: 'fastapi', filename: 'cors_fastapi.py' },
];

export const MAX_INPUT_LENGTH = 8000;
export const MAX_ORIGINS = 25;
export const MAX_HEADERS = 40;
export const MAX_AGE_MAX = 604800;

const SIMPLE_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'POST']);
const SIMPLE_CONTENT_TYPES: ReadonlySet<string> = new Set([
  'application/x-www-form-urlencoded',
  'multipart/form-data',
  'text/plain',
]);
const SAFELISTED_HEADERS: ReadonlySet<string> = new Set([
  'accept',
  'accept-language',
  'content-language',
  'content-type',
  'range',
]);

const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const CONTROL_CHAR_PATTERN = /[\r\n\0\x01-\x08\x0b\x0c\x0e-\x1f\x7f]/;
const CONFIG_INJECTION_PATTERN = /[\r\n\0;"'`\\${}]/;
const STATUS_LINE_PATTERN = /^HTTP\/[0-9.]+\s+(\d{3})\b/i;

export const DEFAULT_DEBUG_INPUT: CorsDebugInput = {
  pageOrigin: 'https://app.example.com',
  targetUrl: 'https://api.example.com/v1/items',
  method: 'POST',
  contentType: 'application/json',
  requestHeaders: 'Authorization',
  credentials: true,
  privateNetwork: false,
  preflightResponseHeaders: [
    'HTTP/1.1 204 No Content',
    'Access-Control-Allow-Origin: *',
    'Access-Control-Allow-Credentials: true',
    'Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers: Authorization, Content-Type',
  ].join('\n'),
  actualResponseHeaders: [
    'HTTP/1.1 200 OK',
    'Access-Control-Allow-Origin: *',
    'Access-Control-Allow-Credentials: true',
  ].join('\n'),
};

export const DEFAULT_CONFIG_INPUT: CorsConfigInput = {
  allowedOrigins: 'https://app.example.com\nhttps://admin.example.com',
  allowedMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: 'Authorization, Content-Type, X-Request-Id',
  exposedHeaders: 'X-Request-Id',
  allowCredentials: true,
  maxAge: '86400',
  varyOrigin: true,
  allowPrivateNetwork: false,
};

export const DEBUG_PRESETS: Readonly<Record<DebugPresetId, CorsDebugInput>> = {
  'missing-acao': {
    pageOrigin: 'https://app.example.com',
    targetUrl: 'https://api.example.com/v1/items',
    method: 'POST',
    contentType: 'application/json',
    requestHeaders: 'Authorization',
    credentials: false,
    privateNetwork: false,
    preflightResponseHeaders: [
      'HTTP/1.1 204 No Content',
      'Access-Control-Allow-Methods: GET, POST, OPTIONS',
      'Access-Control-Allow-Headers: Authorization, Content-Type',
    ].join('\n'),
    actualResponseHeaders: 'HTTP/1.1 200 OK\nContent-Type: application/json',
  },
  'wildcard-credentials': {
    ...DEFAULT_DEBUG_INPUT,
  },
  'missing-auth-header': {
    pageOrigin: 'https://app.example.com',
    targetUrl: 'https://api.example.com/v1/profile',
    method: 'GET',
    contentType: 'none',
    requestHeaders: 'Authorization',
    credentials: false,
    privateNetwork: false,
    preflightResponseHeaders: [
      'HTTP/1.1 204 No Content',
      'Access-Control-Allow-Origin: https://app.example.com',
      'Access-Control-Allow-Methods: GET, POST, OPTIONS',
      'Access-Control-Allow-Headers: Content-Type',
      'Vary: Origin',
    ].join('\n'),
    actualResponseHeaders: [
      'HTTP/1.1 200 OK',
      'Access-Control-Allow-Origin: https://app.example.com',
      'Vary: Origin',
    ].join('\n'),
  },
  'missing-vary-origin': {
    pageOrigin: 'https://app.example.com',
    targetUrl: 'https://api.example.com/v1/items',
    method: 'POST',
    contentType: 'application/json',
    requestHeaders: 'Authorization',
    credentials: false,
    privateNetwork: false,
    preflightResponseHeaders: [
      'HTTP/1.1 204 No Content',
      'Access-Control-Allow-Origin: https://app.example.com',
      'Access-Control-Allow-Methods: GET, POST, OPTIONS',
      'Access-Control-Allow-Headers: Authorization, Content-Type',
      'Access-Control-Max-Age: 86400',
    ].join('\n'),
    actualResponseHeaders: [
      'HTTP/1.1 200 OK',
      'Access-Control-Allow-Origin: https://app.example.com',
    ].join('\n'),
  },
  'options-204-allowed': {
    pageOrigin: 'https://app.example.com',
    targetUrl: 'https://api.example.com/v1/items',
    method: 'PUT',
    contentType: 'application/json',
    requestHeaders: 'X-Api-Key',
    credentials: false,
    privateNetwork: false,
    preflightResponseHeaders: [
      'HTTP/1.1 204 No Content',
      'Access-Control-Allow-Origin: https://app.example.com',
      'Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers: Content-Type, X-Api-Key',
      'Access-Control-Max-Age: 86400',
      'Vary: Origin',
    ].join('\n'),
    actualResponseHeaders: [
      'HTTP/1.1 200 OK',
      'Access-Control-Allow-Origin: https://app.example.com',
      'Vary: Origin',
    ].join('\n'),
  },
  'working-credentials': {
    pageOrigin: 'https://app.example.com',
    targetUrl: 'https://api.example.com/v1/session',
    method: 'POST',
    contentType: 'application/json',
    requestHeaders: 'Authorization',
    credentials: true,
    privateNetwork: false,
    preflightResponseHeaders: [
      'HTTP/1.1 204 No Content',
      'Access-Control-Allow-Origin: https://app.example.com',
      'Access-Control-Allow-Credentials: true',
      'Access-Control-Allow-Methods: GET, POST, PUT, DELETE, PATCH, OPTIONS',
      'Access-Control-Allow-Headers: Authorization, Content-Type',
      'Access-Control-Max-Age: 86400',
      'Vary: Origin',
    ].join('\n'),
    actualResponseHeaders: [
      'HTTP/1.1 200 OK',
      'Access-Control-Allow-Origin: https://app.example.com',
      'Access-Control-Allow-Credentials: true',
      'Access-Control-Expose-Headers: X-Request-Id',
      'Vary: Origin',
    ].join('\n'),
  },
};

export const DEBUG_PRESET_ORDER: readonly DebugPresetId[] = [
  'missing-acao',
  'wildcard-credentials',
  'missing-auth-header',
  'missing-vary-origin',
  'options-204-allowed',
  'working-credentials',
];

function mimeEssence(contentType: string): string {
  return contentType.split(';')[0].trim().toLowerCase();
}

export function shellQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

export function parseOriginValue(
  raw: string,
): { ok: true; origin: string } | { ok: false; code: 'origin-empty' | 'origin-invalid' | 'origin-scheme' | 'origin-has-path' | 'input-injection' } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, code: 'origin-empty' };
  if (CONTROL_CHAR_PATTERN.test(trimmed) || /\s/.test(trimmed)) {
    return { ok: false, code: 'input-injection' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, code: 'origin-invalid' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, code: 'origin-scheme' };
  }
  if (!parsed.hostname) {
    return { ok: false, code: 'origin-invalid' };
  }
  const schemeEnd = trimmed.indexOf('://');
  const afterScheme = schemeEnd >= 0 ? trimmed.slice(schemeEnd + 3) : trimmed;
  if (
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    afterScheme.includes('/') ||
    afterScheme.includes('?') ||
    afterScheme.includes('#')
  ) {
    return { ok: false, code: 'origin-has-path' };
  }
  return { ok: true, origin: parsed.origin };
}

export function parseTargetUrlValue(
  raw: string,
): { ok: true; url: string; origin: string } | { ok: false; code: 'target-empty' | 'target-invalid' | 'target-scheme' | 'input-injection' } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, code: 'target-empty' };
  if (CONTROL_CHAR_PATTERN.test(trimmed) || /\s/.test(trimmed)) {
    return { ok: false, code: 'input-injection' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, code: 'target-invalid' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, code: 'target-scheme' };
  }
  if (!parsed.hostname) {
    return { ok: false, code: 'target-invalid' };
  }
  return { ok: true, url: parsed.href, origin: parsed.origin };
}

export function parseRequestHeaderNames(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const parts = raw.split(/[,\r\n]+/);
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const colonIdx = trimmed.indexOf(':');
    const name = (colonIdx >= 0 ? trimmed.slice(0, colonIdx) : trimmed).trim();
    if (!name) continue;
    const lower = name.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    out.push(name);
  }
  return out;
}

export function parseTokenList(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const parts = raw.split(/[,\r\n]+/);
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

export type ParsedHeaders = {
  headers: Map<string, string[]>;
  statusCode: number | null;
  malformedLines: string[];
  hasAnyContent: boolean;
};

export function parseHeaderBlock(raw: string): { ok: true; data: ParsedHeaders } | { ok: false; code: 'headers-too-long' } {
  if (raw.length > MAX_INPUT_LENGTH) {
    return { ok: false, code: 'headers-too-long' };
  }
  const headers = new Map<string, string[]>();
  const malformedLines: string[] = [];
  let statusCode: number | null = null;
  let hasAnyContent = false;

  const lines = raw.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    hasAnyContent = true;

    const statusMatch = STATUS_LINE_PATTERN.exec(line);
    if (statusMatch) {
      statusCode = Number(statusMatch[1]);
      continue;
    }

    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) {
      malformedLines.push(line);
      continue;
    }

    const name = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();
    if (!HEADER_NAME_PATTERN.test(name)) {
      malformedLines.push(line);
      continue;
    }

    const existing = headers.get(name);
    if (existing) {
      existing.push(value);
    } else {
      headers.set(name, [value]);
    }
  }

  return {
    ok: true,
    data: {
      headers,
      statusCode,
      malformedLines,
      hasAnyContent,
    },
  };
}

function getHeaderValues(headers: Map<string, string[]>, name: string): string[] {
  return headers.get(name.toLowerCase()) ?? [];
}

function splitHeaderTokens(values: string[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    for (const part of value.split(',')) {
      const trimmed = part.trim();
      if (trimmed) out.push(trimmed);
    }
  }
  return out;
}

function checkAllowOrigin(
  headers: Map<string, string[]>,
  pageOrigin: string,
  credentials: boolean,
  stage: CorsIssueStage,
  issues: CorsIssue[],
): { isWildcard: boolean; hasHeader: boolean } {
  const values = getHeaderValues(headers, 'access-control-allow-origin');
  if (values.length === 0) {
    issues.push({
      severity: 'error',
      stage,
      code: 'missing-acao',
      header: 'Access-Control-Allow-Origin',
      expected: credentials ? pageOrigin : pageOrigin,
      fix: `Access-Control-Allow-Origin: ${pageOrigin}`,
    });
    return { isWildcard: false, hasHeader: false };
  }

  if (values.length > 1) {
    issues.push({
      severity: 'error',
      stage,
      code: 'multiple-acao',
      header: 'Access-Control-Allow-Origin',
      detail: values.join(', '),
      expected: pageOrigin,
      fix: `Access-Control-Allow-Origin: ${pageOrigin}`,
    });
    return { isWildcard: false, hasHeader: true };
  }

  const rawValue = values[0].trim();
  if (!rawValue) {
    issues.push({
      severity: 'error',
      stage,
      code: 'missing-acao',
      header: 'Access-Control-Allow-Origin',
      expected: pageOrigin,
      fix: `Access-Control-Allow-Origin: ${pageOrigin}`,
    });
    return { isWildcard: false, hasHeader: false };
  }

  if (rawValue.includes(',')) {
    issues.push({
      severity: 'error',
      stage,
      code: 'multiple-acao',
      header: 'Access-Control-Allow-Origin',
      detail: rawValue,
      expected: pageOrigin,
      fix: `Access-Control-Allow-Origin: ${pageOrigin}`,
    });
    return { isWildcard: false, hasHeader: true };
  }

  if (rawValue === '*') {
    if (credentials) {
      issues.push({
        severity: 'error',
        stage,
        code: 'wildcard-with-credentials',
        header: 'Access-Control-Allow-Origin',
        detail: '*',
        expected: pageOrigin,
        fix: `Access-Control-Allow-Origin: ${pageOrigin}`,
      });
    }
    return { isWildcard: true, hasHeader: true };
  }

  if (rawValue.endsWith('/') && rawValue.slice(0, -1) === pageOrigin) {
    issues.push({
      severity: 'error',
      stage,
      code: 'acao-trailing-slash',
      header: 'Access-Control-Allow-Origin',
      detail: rawValue,
      expected: pageOrigin,
      fix: `Access-Control-Allow-Origin: ${pageOrigin}`,
    });
    return { isWildcard: false, hasHeader: true };
  }

  if (rawValue !== pageOrigin) {
    issues.push({
      severity: 'error',
      stage,
      code: 'acao-mismatch',
      header: 'Access-Control-Allow-Origin',
      detail: rawValue,
      expected: pageOrigin,
      fix: `Access-Control-Allow-Origin: ${pageOrigin}`,
    });
  }

  return { isWildcard: false, hasHeader: true };
}

function checkCredentialsHeader(
  headers: Map<string, string[]>,
  credentials: boolean,
  stage: CorsIssueStage,
  issues: CorsIssue[],
): void {
  if (!credentials) return;
  const values = getHeaderValues(headers, 'access-control-allow-credentials');
  if (values.length === 0) {
    issues.push({
      severity: 'error',
      stage,
      code: 'missing-acac',
      header: 'Access-Control-Allow-Credentials',
      expected: 'true',
      fix: 'Access-Control-Allow-Credentials: true',
    });
    return;
  }
  const value = values[0].trim();
  if (value !== 'true') {
    issues.push({
      severity: 'error',
      stage,
      code: value.toLowerCase() === 'true' ? 'acac-case' : 'missing-acac',
      header: 'Access-Control-Allow-Credentials',
      detail: value,
      expected: 'true',
      fix: 'Access-Control-Allow-Credentials: true',
    });
  }
}

function checkVaryOrigin(
  headers: Map<string, string[]>,
  isWildcard: boolean,
  hasAcao: boolean,
  stage: CorsIssueStage,
  issues: CorsIssue[],
): void {
  if (!hasAcao || isWildcard) return;
  const varyTokens = splitHeaderTokens(getHeaderValues(headers, 'vary')).map((t) => t.toLowerCase());
  if (!varyTokens.includes('origin') && !varyTokens.includes('*')) {
    issues.push({
      severity: 'warning',
      stage,
      code: 'missing-vary-origin',
      header: 'Vary',
      expected: 'Origin',
      fix: 'Vary: Origin',
    });
  }
}

function buildCurlCommand(
  kind: 'preflight' | 'actual',
  targetUrl: string,
  pageOrigin: string,
  method: HttpMethod,
  contentType: ContentTypeOption,
  requestHeaders: string[],
  credentials: boolean,
  privateNetwork: boolean,
): string {
  const lines: string[] = [];
  if (kind === 'preflight') {
    lines.push(`curl -i -X OPTIONS ${shellQuote(targetUrl)} \\`);
    lines.push(`  -H ${shellQuote(`Origin: ${pageOrigin}`)} \\`);
    lines.push(`  -H ${shellQuote(`Access-Control-Request-Method: ${method}`)}${requestHeaders.length > 0 || privateNetwork ? ' \\' : ''}`);
    if (requestHeaders.length > 0) {
      const joined = requestHeaders.map((h) => h.toLowerCase()).join(', ');
      lines.push(`  -H ${shellQuote(`Access-Control-Request-Headers: ${joined}`)}${privateNetwork ? ' \\' : ''}`);
    }
    if (privateNetwork) {
      lines.push(`  -H ${shellQuote('Access-Control-Request-Private-Network: true')}`);
    }
    return lines.join('\n');
  }

  const headerLines: string[] = [`Origin: ${pageOrigin}`];
  if (contentType !== 'none') {
    headerLines.push(`Content-Type: ${contentType}`);
  }
  for (const name of requestHeaders) {
    if (name.toLowerCase() === 'content-type') continue;
    headerLines.push(`${name}: <value>`);
  }
  if (credentials) {
    headerLines.push('Cookie: session=<token>');
  }
  lines.push(`curl -i -X ${method} ${shellQuote(targetUrl)} \\`);
  for (let i = 0; i < headerLines.length; i += 1) {
    const suffix = i < headerLines.length - 1 ? ' \\' : '';
    lines.push(`  -H ${shellQuote(headerLines[i])}${suffix}`);
  }
  return lines.join('\n');
}

export function analyzeCors(input: CorsDebugInput): AnalyzeCorsResult {
  const originRes = parseOriginValue(input.pageOrigin);
  if (!originRes.ok) {
    return { ok: false, error: { field: 'pageOrigin', code: originRes.code } };
  }

  const targetRes = parseTargetUrlValue(input.targetUrl);
  if (!targetRes.ok) {
    return { ok: false, error: { field: 'targetUrl', code: targetRes.code } };
  }

  const preflightParsed = parseHeaderBlock(input.preflightResponseHeaders);
  if (!preflightParsed.ok) {
    return { ok: false, error: { field: 'headers', code: preflightParsed.code } };
  }

  const actualParsed = parseHeaderBlock(input.actualResponseHeaders);
  if (!actualParsed.ok) {
    return { ok: false, error: { field: 'headers', code: actualParsed.code } };
  }

  const pageOrigin = originRes.origin;
  const targetUrl = targetRes.url;
  const targetOrigin = targetRes.origin;

  const userHeaders = parseRequestHeaderNames(input.requestHeaders);
  const allRequestHeaders: string[] = [...userHeaders];
  if (
    input.contentType !== 'none' &&
    !allRequestHeaders.some((h) => h.toLowerCase() === 'content-type')
  ) {
    allRequestHeaders.push('Content-Type');
  }

  const nonSafelistedHeaders: string[] = [];
  const preflightReasons: PreflightReason[] = [];

  if (pageOrigin !== targetOrigin) {
    if (!SIMPLE_METHODS.has(input.method)) {
      preflightReasons.push({ code: 'method', detail: input.method });
    }
    if (input.contentType !== 'none') {
      const essence = mimeEssence(input.contentType);
      if (!SIMPLE_CONTENT_TYPES.has(essence)) {
        preflightReasons.push({ code: 'content-type', detail: essence });
        if (!nonSafelistedHeaders.some((h) => h.toLowerCase() === 'content-type')) {
          nonSafelistedHeaders.push('Content-Type');
        }
      }
    }
    for (const headerName of userHeaders) {
      const lower = headerName.toLowerCase();
      if (lower === 'content-type') {
        if (input.contentType === 'none') {
          preflightReasons.push({ code: 'header', detail: headerName });
          if (!nonSafelistedHeaders.some((h) => h.toLowerCase() === 'content-type')) {
            nonSafelistedHeaders.push(headerName);
          }
        }
        continue;
      }
      if (!SAFELISTED_HEADERS.has(lower)) {
        preflightReasons.push({ code: 'header', detail: headerName });
        if (!nonSafelistedHeaders.some((h) => h.toLowerCase() === lower)) {
          nonSafelistedHeaders.push(headerName);
        }
      }
    }
    if (input.privateNetwork) {
      preflightReasons.push({ code: 'private-network' });
    }
  }

  const requestType: 'same-origin' | 'simple' | 'preflight' =
    pageOrigin === targetOrigin
      ? 'same-origin'
      : preflightReasons.length > 0
        ? 'preflight'
        : 'simple';

  const issues: CorsIssue[] = [];

  const curlRequestHeaders =
    nonSafelistedHeaders.length > 0 ? nonSafelistedHeaders : [];
  const curlPreflight = buildCurlCommand(
    'preflight',
    targetUrl,
    pageOrigin,
    input.method,
    input.contentType,
    curlRequestHeaders,
    input.credentials,
    input.privateNetwork,
  );
  const curlActual = buildCurlCommand(
    'actual',
    targetUrl,
    pageOrigin,
    input.method,
    input.contentType,
    allRequestHeaders,
    input.credentials,
    input.privateNetwork,
  );

  const recommendedMethods: HttpMethod[] = Array.from(
    new Set<HttpMethod>(['GET', 'POST', input.method]),
  );
  const recommendedHeaderList = allRequestHeaders.length > 0 ? allRequestHeaders : [];
  const recommendedHeaders: string[] = [];
  if (requestType !== 'same-origin') {
    recommendedHeaders.push(`Access-Control-Allow-Origin: ${pageOrigin}`);
    if (input.credentials) {
      recommendedHeaders.push('Access-Control-Allow-Credentials: true');
    }
    if (requestType === 'preflight') {
      recommendedHeaders.push(
        `Access-Control-Allow-Methods: ${recommendedMethods.join(', ')}, OPTIONS`,
      );
      if (recommendedHeaderList.length > 0) {
        recommendedHeaders.push(
          `Access-Control-Allow-Headers: ${recommendedHeaderList.join(', ')}`,
        );
      }
      if (input.privateNetwork) {
        recommendedHeaders.push('Access-Control-Allow-Private-Network: true');
      }
      recommendedHeaders.push('Access-Control-Max-Age: 86400');
    }
    recommendedHeaders.push('Vary: Origin');
  }

  const suggestedConfig: CorsConfigInput = {
    allowedOrigins: pageOrigin,
    allowedMethods: recommendedMethods,
    allowedHeaders: recommendedHeaderList.join(', '),
    exposedHeaders: 'X-Request-Id',
    allowCredentials: input.credentials,
    maxAge: '86400',
    varyOrigin: true,
    allowPrivateNetwork: input.privateNetwork,
  };

  if (requestType === 'same-origin') {
    return {
      ok: true,
      result: {
        verdict: 'pass',
        requestType,
        pageOrigin,
        targetUrl,
        targetOrigin,
        preflightReasons: [],
        preflightStatus: preflightParsed.data.statusCode,
        actualStatus: actualParsed.data.statusCode,
        issues: [],
        errorCount: 0,
        warningCount: 0,
        recommendedHeaders: [],
        curlPreflight,
        curlActual,
        actualProvided: actualParsed.data.hasAnyContent,
        suggestedConfig,
      },
    };
  }

  if (requestType === 'preflight') {
    const pre = preflightParsed.data;
    for (const line of pre.malformedLines) {
      issues.push({
        severity: 'warning',
        stage: 'preflight',
        code: 'malformed-header-line',
        detail: line,
      });
    }

    if (pre.statusCode !== null && (pre.statusCode < 200 || pre.statusCode >= 300)) {
      issues.push({
        severity: 'error',
        stage: 'preflight',
        code: 'preflight-status',
        detail: String(pre.statusCode),
        expected: '204',
        fix: 'HTTP/1.1 204 No Content',
      });
    }

    const acaoResult = checkAllowOrigin(pre.headers, pageOrigin, input.credentials, 'preflight', issues);
    checkCredentialsHeader(pre.headers, input.credentials, 'preflight', issues);

    // Check Access-Control-Allow-Methods
    const acamTokens = splitHeaderTokens(getHeaderValues(pre.headers, 'access-control-allow-methods'));
    if (acamTokens.length === 0) {
      issues.push({
        severity: 'error',
        stage: 'preflight',
        code: 'missing-acam',
        header: 'Access-Control-Allow-Methods',
        expected: input.method,
        fix: `Access-Control-Allow-Methods: ${recommendedMethods.join(', ')}, OPTIONS`,
      });
    } else if (acamTokens.includes('*')) {
      if (input.credentials) {
        issues.push({
          severity: 'error',
          stage: 'preflight',
          code: 'wildcard-methods-credentials',
          header: 'Access-Control-Allow-Methods',
          detail: '*',
          expected: input.method,
          fix: `Access-Control-Allow-Methods: ${recommendedMethods.join(', ')}, OPTIONS`,
        });
      }
    } else if (!acamTokens.includes(input.method)) {
      const hasCaseInsensitive = acamTokens.some(
        (m) => m.toUpperCase() === input.method.toUpperCase(),
      );
      issues.push({
        severity: 'error',
        stage: 'preflight',
        code: hasCaseInsensitive ? 'method-case-mismatch' : 'method-not-allowed',
        header: 'Access-Control-Allow-Methods',
        detail: input.method,
        expected: acamTokens.join(', '),
        fix: `Access-Control-Allow-Methods: ${Array.from(new Set([...acamTokens, input.method])).join(', ')}`,
      });
    }

    // Check Access-Control-Allow-Headers
    if (nonSafelistedHeaders.length > 0) {
      const acahTokens = splitHeaderTokens(getHeaderValues(pre.headers, 'access-control-allow-headers'));
      const acahLower = new Set(acahTokens.map((t) => t.toLowerCase()));
      const hasWildcardHeaders = acahLower.has('*');

      if (acahTokens.length === 0) {
        issues.push({
          severity: 'error',
          stage: 'preflight',
          code: 'missing-acah',
          header: 'Access-Control-Allow-Headers',
          detail: nonSafelistedHeaders.join(', '),
          fix: `Access-Control-Allow-Headers: ${recommendedHeaderList.join(', ')}`,
        });
      } else {
        if (hasWildcardHeaders && input.credentials) {
          issues.push({
            severity: 'error',
            stage: 'preflight',
            code: 'wildcard-headers-credentials',
            header: 'Access-Control-Allow-Headers',
            detail: '*',
            expected: nonSafelistedHeaders.join(', '),
            fix: `Access-Control-Allow-Headers: ${recommendedHeaderList.join(', ')}`,
          });
        }

        for (const reqHeader of nonSafelistedHeaders) {
          const lower = reqHeader.toLowerCase();
          if (lower === 'authorization' && !acahLower.has('authorization')) {
            issues.push({
              severity: 'error',
              stage: 'preflight',
              code: hasWildcardHeaders ? 'auth-not-covered-by-wildcard' : 'header-not-allowed',
              header: 'Access-Control-Allow-Headers',
              detail: reqHeader,
              fix: `Access-Control-Allow-Headers: ${Array.from(new Set([...acahTokens.filter((t) => t !== '*'), reqHeader])).join(', ')}`,
            });
          } else if (!hasWildcardHeaders && !acahLower.has(lower)) {
            issues.push({
              severity: 'error',
              stage: 'preflight',
              code: 'header-not-allowed',
              header: 'Access-Control-Allow-Headers',
              detail: reqHeader,
              fix: `Access-Control-Allow-Headers: ${Array.from(new Set([...acahTokens, reqHeader])).join(', ')}`,
            });
          }
        }
      }
    }

    // Check Private Network Access header
    if (input.privateNetwork) {
      const pnaValues = getHeaderValues(pre.headers, 'access-control-allow-private-network');
      if (pnaValues.length === 0 || pnaValues[0].trim() !== 'true') {
        issues.push({
          severity: 'error',
          stage: 'preflight',
          code: 'missing-acapn',
          header: 'Access-Control-Allow-Private-Network',
          expected: 'true',
          fix: 'Access-Control-Allow-Private-Network: true',
        });
      }
    }

    // Check Max-Age validity
    const maxAgeValues = getHeaderValues(pre.headers, 'access-control-max-age');
    if (maxAgeValues.length > 0) {
      const maxAgeRaw = maxAgeValues[0].trim();
      if (!/^\d+$/.test(maxAgeRaw)) {
        issues.push({
          severity: 'warning',
          stage: 'preflight',
          code: 'invalid-max-age',
          header: 'Access-Control-Max-Age',
          detail: maxAgeRaw,
          expected: '86400',
          fix: 'Access-Control-Max-Age: 86400',
        });
      }
    }

    checkVaryOrigin(pre.headers, acaoResult.isWildcard, acaoResult.hasHeader, 'preflight', issues);

    // Check actual response headers if provided
    if (actualParsed.data.hasAnyContent) {
      const act = actualParsed.data;
      for (const line of act.malformedLines) {
        issues.push({
          severity: 'warning',
          stage: 'actual',
          code: 'malformed-header-line',
          detail: line,
        });
      }
      const actAcao = checkAllowOrigin(act.headers, pageOrigin, input.credentials, 'actual', issues);
      checkCredentialsHeader(act.headers, input.credentials, 'actual', issues);
      checkVaryOrigin(act.headers, actAcao.isWildcard, actAcao.hasHeader, 'actual', issues);

      const exposeTokens = splitHeaderTokens(
        getHeaderValues(act.headers, 'access-control-expose-headers'),
      );
      if (input.credentials && exposeTokens.includes('*')) {
        issues.push({
          severity: 'warning',
          stage: 'actual',
          code: 'wildcard-expose-credentials',
          header: 'Access-Control-Expose-Headers',
          detail: '*',
        });
      }
    }
  } else {
    // Simple request: evaluate actual response headers (use actualResponseHeaders if provided, else preflightResponseHeaders box)
    const simpleData = actualParsed.data.hasAnyContent ? actualParsed.data : preflightParsed.data;
    for (const line of simpleData.malformedLines) {
      issues.push({
        severity: 'warning',
        stage: 'actual',
        code: 'malformed-header-line',
        detail: line,
      });
    }
    const acaoResult = checkAllowOrigin(
      simpleData.headers,
      pageOrigin,
      input.credentials,
      'actual',
      issues,
    );
    checkCredentialsHeader(simpleData.headers, input.credentials, 'actual', issues);
    checkVaryOrigin(simpleData.headers, acaoResult.isWildcard, acaoResult.hasHeader, 'actual', issues);

    const exposeTokens = splitHeaderTokens(
      getHeaderValues(simpleData.headers, 'access-control-expose-headers'),
    );
    if (input.credentials && exposeTokens.includes('*')) {
      issues.push({
        severity: 'warning',
        stage: 'actual',
        code: 'wildcard-expose-credentials',
        header: 'Access-Control-Expose-Headers',
        detail: '*',
      });
    }
  }

  let errorCount = 0;
  let warningCount = 0;
  for (const issue of issues) {
    if (issue.severity === 'error') errorCount += 1;
    else warningCount += 1;
  }

  return {
    ok: true,
    result: {
      verdict: errorCount > 0 ? 'blocked' : 'pass',
      requestType,
      pageOrigin,
      targetUrl,
      targetOrigin,
      preflightReasons,
      preflightStatus: preflightParsed.data.statusCode,
      actualStatus: actualParsed.data.statusCode,
      issues,
      errorCount,
      warningCount,
      recommendedHeaders,
      curlPreflight,
      curlActual,
      actualProvided: actualParsed.data.hasAnyContent,
      suggestedConfig,
    },
  };
}

function escapeRegexForApache(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeSingleQuote(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll("'", "\\'");
}

function escapeDoubleQuote(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
}

export function generateCorsConfig(
  input: CorsConfigInput,
  target: ServerTarget,
): GenerateConfigResult {
  const rawOrigins = input.allowedOrigins
    .split(/[\r\n,]+/)
    .map((o) => o.trim())
    .filter(Boolean);

  if (rawOrigins.length === 0) {
    return {
      ok: false,
      error: { field: 'allowedOrigins', code: 'origins-empty' },
    };
  }
  if (rawOrigins.length > MAX_ORIGINS) {
    return {
      ok: false,
      error: { field: 'allowedOrigins', code: 'origins-limit' },
    };
  }

  const origins: string[] = [];
  const seenOrigins = new Set<string>();
  let hasWildcard = false;

  for (const raw of rawOrigins) {
    if (CONFIG_INJECTION_PATTERN.test(raw) || /\s/.test(raw)) {
      return {
        ok: false,
        error: { field: 'allowedOrigins', code: 'origin-injection', detail: raw },
      };
    }
    if (raw === '*') {
      hasWildcard = true;
      if (!seenOrigins.has('*')) {
        seenOrigins.add('*');
        origins.push('*');
      }
      continue;
    }
    const parsed = parseOriginValue(raw);
    if (!parsed.ok) {
      const code: CorsConfigErrorCode =
        parsed.code === 'origin-scheme'
          ? 'origin-scheme'
          : parsed.code === 'origin-has-path'
            ? 'origin-has-path'
            : parsed.code === 'input-injection'
              ? 'origin-injection'
              : 'origin-invalid';
      return {
        ok: false,
        error: { field: 'allowedOrigins', code, detail: raw },
      };
    }
    if (!seenOrigins.has(parsed.origin)) {
      seenOrigins.add(parsed.origin);
      origins.push(parsed.origin);
    }
  }

  if (input.allowedMethods.length === 0) {
    return {
      ok: false,
      error: { field: 'allowedMethods', code: 'methods-empty' },
    };
  }

  const allowedHeaders = parseTokenList(input.allowedHeaders);
  if (allowedHeaders.length > MAX_HEADERS) {
    return {
      ok: false,
      error: { field: 'allowedHeaders', code: 'headers-limit' },
    };
  }
  for (const header of allowedHeaders) {
    if (CONFIG_INJECTION_PATTERN.test(header)) {
      return {
        ok: false,
        error: { field: 'allowedHeaders', code: 'header-injection', detail: header },
      };
    }
    if (header !== '*' && !HEADER_NAME_PATTERN.test(header)) {
      return {
        ok: false,
        error: { field: 'allowedHeaders', code: 'header-invalid', detail: header },
      };
    }
  }

  const exposedHeaders = parseTokenList(input.exposedHeaders);
  if (exposedHeaders.length > MAX_HEADERS) {
    return {
      ok: false,
      error: { field: 'exposedHeaders', code: 'headers-limit' },
    };
  }
  for (const header of exposedHeaders) {
    if (CONFIG_INJECTION_PATTERN.test(header)) {
      return {
        ok: false,
        error: { field: 'exposedHeaders', code: 'header-injection', detail: header },
      };
    }
    if (header !== '*' && !HEADER_NAME_PATTERN.test(header)) {
      return {
        ok: false,
        error: { field: 'exposedHeaders', code: 'header-invalid', detail: header },
      };
    }
  }

  const maxAgeTrimmed = input.maxAge.trim();
  if (!/^\d+$/.test(maxAgeTrimmed)) {
    return {
      ok: false,
      error: { field: 'maxAge', code: 'max-age-invalid' },
    };
  }
  const maxAge = Number(maxAgeTrimmed);
  if (!Number.isFinite(maxAge) || maxAge < 0 || maxAge > MAX_AGE_MAX) {
    return {
      ok: false,
      error: { field: 'maxAge', code: 'max-age-invalid' },
    };
  }

  const warnings: CorsConfigWarning[] = [];
  if (hasWildcard && input.allowCredentials) {
    warnings.push({ code: 'wildcard-with-credentials', severity: 'error' });
  }
  if (
    allowedHeaders.includes('*') &&
    allowedHeaders.some((h) => h.toLowerCase() === 'authorization')
  ) {
    warnings.push({ code: 'wildcard-auth-header', severity: 'warning' });
  }
  if (input.allowCredentials && exposedHeaders.includes('*')) {
    warnings.push({ code: 'wildcard-expose-credentials', severity: 'warning' });
  }
  if (maxAge > 7200) {
    warnings.push({ code: 'max-age-capped', severity: 'warning' });
  }
  if (!hasWildcard && !input.varyOrigin) {
    warnings.push({ code: 'missing-vary-origin', severity: 'warning' });
  }

  const methodsWithOptions = Array.from(new Set([...input.allowedMethods, 'OPTIONS']));
  const methodsStr = methodsWithOptions.join(', ');
  const allowHeadersStr = allowedHeaders.join(', ');
  const exposeHeadersStr = exposedHeaders.join(', ');
  const specificOrigins = origins.filter((o) => o !== '*');

  let config = '';
  let filename = 'cors-nginx.conf';

  switch (target) {
    case 'nginx': {
      filename = 'cors-nginx.conf';
      const lines: string[] = [];
      if (hasWildcard && !input.allowCredentials) {
        lines.push('location /api/ {');
        lines.push('    add_header "Access-Control-Allow-Origin" "*" always;');
        lines.push(`    add_header "Access-Control-Allow-Methods" "${methodsStr}" always;`);
        if (allowHeadersStr) {
          lines.push(`    add_header "Access-Control-Allow-Headers" "${allowHeadersStr}" always;`);
        }
        if (exposeHeadersStr) {
          lines.push(`    add_header "Access-Control-Expose-Headers" "${exposeHeadersStr}" always;`);
        }
        if (input.allowPrivateNetwork) {
          lines.push('    add_header "Access-Control-Allow-Private-Network" "true" always;');
        }
        if (input.varyOrigin) {
          lines.push('    add_header "Vary" "Origin" always;');
        }
        lines.push('');
        lines.push('    if ($request_method = OPTIONS) {');
        lines.push(`        add_header "Access-Control-Allow-Origin" "*" always;`);
        lines.push(`        add_header "Access-Control-Allow-Methods" "${methodsStr}" always;`);
        if (allowHeadersStr) {
          lines.push(`        add_header "Access-Control-Allow-Headers" "${allowHeadersStr}" always;`);
        }
        if (input.allowPrivateNetwork) {
          lines.push('        add_header "Access-Control-Allow-Private-Network" "true" always;');
        }
        lines.push(`        add_header "Access-Control-Max-Age" "${maxAge}" always;`);
        lines.push('        add_header "Content-Length" 0;');
        lines.push('        return 204;');
        lines.push('    }');
        lines.push('');
        lines.push('    proxy_pass http://127.0.0.1:3000;');
        lines.push('}');
      } else {
        if (hasWildcard && input.allowCredentials) {
          lines.push('# WARNING: Access-Control-Allow-Origin: * cannot be combined with credentials.');
          lines.push('# Replace the map below with your exact allowed origins.');
        }
        lines.push('# Place inside the http {} block');
        lines.push('map $http_origin $cors_origin {');
        lines.push('    default "";');
        for (const origin of specificOrigins) {
          lines.push(`    "${escapeDoubleQuote(origin)}" $http_origin;`);
        }
        lines.push('}');
        lines.push('');
        lines.push('# Place inside your server {} block');
        lines.push('location /api/ {');
        lines.push('    add_header "Access-Control-Allow-Origin" $cors_origin always;');
        if (input.allowCredentials) {
          lines.push('    add_header "Access-Control-Allow-Credentials" "true" always;');
        }
        if (exposeHeadersStr) {
          lines.push(`    add_header "Access-Control-Expose-Headers" "${exposeHeadersStr}" always;`);
        }
        if (input.varyOrigin) {
          lines.push('    add_header "Vary" "Origin" always;');
        }
        lines.push('');
        lines.push('    if ($request_method = OPTIONS) {');
        lines.push('        add_header "Access-Control-Allow-Origin" $cors_origin always;');
        if (input.allowCredentials) {
          lines.push('        add_header "Access-Control-Allow-Credentials" "true" always;');
        }
        lines.push(`        add_header "Access-Control-Allow-Methods" "${methodsStr}" always;`);
        if (allowHeadersStr) {
          lines.push(`        add_header "Access-Control-Allow-Headers" "${allowHeadersStr}" always;`);
        }
        if (input.allowPrivateNetwork) {
          lines.push('        add_header "Access-Control-Allow-Private-Network" "true" always;');
        }
        lines.push(`        add_header "Access-Control-Max-Age" "${maxAge}" always;`);
        if (input.varyOrigin) {
          lines.push('        add_header "Vary" "Origin" always;');
        }
        lines.push('        add_header "Content-Length" 0;');
        lines.push('        return 204;');
        lines.push('    }');
        lines.push('');
        lines.push('    proxy_pass http://127.0.0.1:3000;');
        lines.push('}');
      }
      config = lines.join('\n');
      break;
    }

    case 'cloudflare-workers': {
      filename = 'cors-worker.js';
      const originsArray = specificOrigins.map((o) => `  '${escapeSingleQuote(o)}',`).join('\n');
      const lines: string[] = [];
      if (hasWildcard && input.allowCredentials) {
        lines.push('// WARNING: Browsers block Access-Control-Allow-Origin: * with credentials.');
        lines.push('// List explicit allowed origins in ALLOWED_ORIGINS.');
      }
      if (!hasWildcard || input.allowCredentials) {
        lines.push('const ALLOWED_ORIGINS = new Set([');
        if (originsArray) lines.push(originsArray);
        lines.push(']);');
        lines.push('');
      }
      lines.push('function buildCorsHeaders(request) {');
      lines.push('  const headers = new Headers();');
      if (hasWildcard && !input.allowCredentials) {
        lines.push("  headers.set('Access-Control-Allow-Origin', '*');");
      } else {
        lines.push("  const origin = request.headers.get('Origin') || '';");
        lines.push('  if (ALLOWED_ORIGINS.has(origin)) {');
        lines.push("    headers.set('Access-Control-Allow-Origin', origin);");
        if (input.allowCredentials) {
          lines.push("    headers.set('Access-Control-Allow-Credentials', 'true');");
        }
        lines.push('  }');
      }
      if (input.varyOrigin) {
        lines.push("  headers.append('Vary', 'Origin');");
      }
      if (exposeHeadersStr) {
        lines.push(`  headers.set('Access-Control-Expose-Headers', '${escapeSingleQuote(exposeHeadersStr)}');`);
      }
      lines.push('  return headers;');
      lines.push('}');
      lines.push('');
      lines.push('export default {');
      lines.push('  async fetch(request) {');
      lines.push('    const corsHeaders = buildCorsHeaders(request);');
      lines.push('');
      lines.push("    if (request.method === 'OPTIONS') {");
      lines.push(`      corsHeaders.set('Access-Control-Allow-Methods', '${escapeSingleQuote(methodsStr)}');`);
      if (allowHeadersStr) {
        lines.push(`      corsHeaders.set('Access-Control-Allow-Headers', '${escapeSingleQuote(allowHeadersStr)}');`);
      }
      if (input.allowPrivateNetwork) {
        lines.push("      if (request.headers.get('Access-Control-Request-Private-Network') === 'true') {");
        lines.push("        corsHeaders.set('Access-Control-Allow-Private-Network', 'true');");
        lines.push('      }');
      }
      lines.push(`      corsHeaders.set('Access-Control-Max-Age', '${maxAge}');`);
      lines.push('      return new Response(null, { status: 204, headers: corsHeaders });');
      lines.push('    }');
      lines.push('');
      lines.push('    const response = new Response(JSON.stringify({ ok: true }), {');
      lines.push("      headers: { 'Content-Type': 'application/json' },");
      lines.push('    });');
      lines.push('    for (const [key, value] of corsHeaders.entries()) {');
      lines.push('      if (key.toLowerCase() === \'vary\') {');
      lines.push('        response.headers.append(key, value);');
      lines.push('      } else {');
      lines.push('        response.headers.set(key, value);');
      lines.push('      }');
      lines.push('    }');
      lines.push('    return response;');
      lines.push('  },');
      lines.push('};');
      config = lines.join('\n');
      break;
    }

    case 'express': {
      filename = 'cors-express.js';
      const lines: string[] = [];
      lines.push("import express from 'express';");
      lines.push("import cors from 'cors';");
      lines.push('');
      lines.push('const app = express();');
      lines.push('');
      if (hasWildcard && input.allowCredentials) {
        lines.push('// WARNING: Browsers block wildcard (*) origin when credentials is true.');
        lines.push('// Replace with an explicit allowlist of origins.');
      }
      if (hasWildcard && !input.allowCredentials) {
        lines.push('const corsOptions = {');
        lines.push("  origin: '*',");
      } else {
        lines.push('const ALLOWED_ORIGINS = new Set([');
        for (const origin of specificOrigins) {
          lines.push(`  '${escapeSingleQuote(origin)}',`);
        }
        lines.push(']);');
        lines.push('');
        lines.push('const corsOptions = {');
        lines.push('  origin(origin, callback) {');
        lines.push('    if (!origin || ALLOWED_ORIGINS.has(origin)) {');
        lines.push('      callback(null, true);');
        lines.push('    } else {');
        lines.push('      callback(null, false);');
        lines.push('    }');
        lines.push('  },');
      }
      lines.push(`  methods: [${methodsWithOptions.map((m) => `'${m}'`).join(', ')}],`);
      if (allowedHeaders.length > 0) {
        lines.push(`  allowedHeaders: [${allowedHeaders.map((h) => `'${escapeSingleQuote(h)}'`).join(', ')}],`);
      }
      if (exposedHeaders.length > 0) {
        lines.push(`  exposedHeaders: [${exposedHeaders.map((h) => `'${escapeSingleQuote(h)}'`).join(', ')}],`);
      }
      lines.push(`  credentials: ${input.allowCredentials ? 'true' : 'false'},`);
      lines.push(`  maxAge: ${maxAge},`);
      lines.push('  optionsSuccessStatus: 204,');
      lines.push('};');
      lines.push('');
      if (input.varyOrigin) {
        lines.push('app.use((req, res, next) => {');
        lines.push("  res.vary('Origin');");
        if (input.allowPrivateNetwork) {
          lines.push("  if (req.headers['access-control-request-private-network'] === 'true') {");
          lines.push("    res.setHeader('Access-Control-Allow-Private-Network', 'true');");
          lines.push('  }');
        }
        lines.push('  next();');
        lines.push('});');
        lines.push('');
      } else if (input.allowPrivateNetwork) {
        lines.push('app.use((req, res, next) => {');
        lines.push("  if (req.headers['access-control-request-private-network'] === 'true') {");
        lines.push("    res.setHeader('Access-Control-Allow-Private-Network', 'true');");
        lines.push('  }');
        lines.push('  next();');
        lines.push('});');
        lines.push('');
      }
      lines.push('app.use(cors(corsOptions));');
      lines.push("app.options('*', cors(corsOptions));");
      config = lines.join('\n');
      break;
    }

    case 'caddy': {
      filename = 'Caddyfile';
      const lines: string[] = [];
      lines.push('api.example.com {');
      if (hasWildcard && !input.allowCredentials) {
        lines.push('    @cors_preflight method OPTIONS');
        lines.push('    header {');
        lines.push('        Access-Control-Allow-Origin "*"');
        if (exposeHeadersStr) {
          lines.push(`        Access-Control-Expose-Headers "${escapeDoubleQuote(exposeHeadersStr)}"`);
        }
        if (input.varyOrigin) {
          lines.push('        +Vary "Origin"');
        }
        lines.push('    }');
        lines.push('    handle @cors_preflight {');
        lines.push('        header {');
        lines.push(`            Access-Control-Allow-Methods "${escapeDoubleQuote(methodsStr)}"`);
        if (allowHeadersStr) {
          lines.push(`            Access-Control-Allow-Headers "${escapeDoubleQuote(allowHeadersStr)}"`);
        }
        if (input.allowPrivateNetwork) {
          lines.push('            Access-Control-Allow-Private-Network "true"');
        }
        lines.push(`            Access-Control-Max-Age "${maxAge}"`);
        lines.push('        }');
        lines.push('        respond "" 204');
        lines.push('    }');
      } else {
        if (hasWildcard && input.allowCredentials) {
          lines.push('    # WARNING: Wildcard (*) origin cannot be used with credentials.');
          lines.push('    # List explicit allowed origins in @cors_origin below.');
        }
        const escapedMatcher = specificOrigins
          .map((o) => escapeDoubleQuote(o))
          .join(' ');
        lines.push(`    @cors_origin header Origin ${escapedMatcher || 'https://app.example.com'}`);
        lines.push('    @cors_preflight {');
        lines.push('        method OPTIONS');
        lines.push(`        header Origin ${escapedMatcher || 'https://app.example.com'}`);
        lines.push('    }');
        lines.push('    header @cors_origin {');
        lines.push('        Access-Control-Allow-Origin "{http.request.header.Origin}"');
        if (input.allowCredentials) {
          lines.push('        Access-Control-Allow-Credentials "true"');
        }
        if (exposeHeadersStr) {
          lines.push(`        Access-Control-Expose-Headers "${escapeDoubleQuote(exposeHeadersStr)}"`);
        }
        if (input.varyOrigin) {
          lines.push('        +Vary "Origin"');
        }
        lines.push('    }');
        lines.push('    handle @cors_preflight {');
        lines.push('        header {');
        lines.push(`            Access-Control-Allow-Methods "${escapeDoubleQuote(methodsStr)}"`);
        if (allowHeadersStr) {
          lines.push(`            Access-Control-Allow-Headers "${escapeDoubleQuote(allowHeadersStr)}"`);
        }
        if (input.allowPrivateNetwork) {
          lines.push('            Access-Control-Allow-Private-Network "true"');
        }
        lines.push(`            Access-Control-Max-Age "${maxAge}"`);
        lines.push('        }');
        lines.push('        respond "" 204');
        lines.push('    }');
      }
      lines.push('');
      lines.push('    reverse_proxy http://127.0.0.1:3000');
      lines.push('}');
      config = lines.join('\n');
      break;
    }

    case 'apache': {
      filename = '.htaccess';
      const lines: string[] = [];
      lines.push('<IfModule mod_headers.c>');
      if (hasWildcard && !input.allowCredentials) {
        lines.push('    Header always set Access-Control-Allow-Origin "*"');
        lines.push(`    Header always set Access-Control-Allow-Methods "${escapeDoubleQuote(methodsStr)}"`);
        if (allowHeadersStr) {
          lines.push(`    Header always set Access-Control-Allow-Headers "${escapeDoubleQuote(allowHeadersStr)}"`);
        }
        if (exposeHeadersStr) {
          lines.push(`    Header always set Access-Control-Expose-Headers "${escapeDoubleQuote(exposeHeadersStr)}"`);
        }
        if (input.allowPrivateNetwork) {
          lines.push('    Header always set Access-Control-Allow-Private-Network "true"');
        }
        lines.push(`    Header always set Access-Control-Max-Age "${maxAge}"`);
        if (input.varyOrigin) {
          lines.push('    Header always merge Vary "Origin"');
        }
      } else {
        if (hasWildcard && input.allowCredentials) {
          lines.push('    # WARNING: Wildcard (*) origin cannot be used with credentials.');
        }
        const regexPattern = specificOrigins.map((o) => escapeRegexForApache(o)).join('|');
        lines.push(`    SetEnvIf Origin "^(${regexPattern || 'https://app\\.example\\.com'})$" CORS_ORIGIN=$0`);
        lines.push('    Header always set Access-Control-Allow-Origin "%{CORS_ORIGIN}e" env=CORS_ORIGIN');
        if (input.allowCredentials) {
          lines.push('    Header always set Access-Control-Allow-Credentials "true" env=CORS_ORIGIN');
        }
        lines.push(`    Header always set Access-Control-Allow-Methods "${escapeDoubleQuote(methodsStr)}" env=CORS_ORIGIN`);
        if (allowHeadersStr) {
          lines.push(`    Header always set Access-Control-Allow-Headers "${escapeDoubleQuote(allowHeadersStr)}" env=CORS_ORIGIN`);
        }
        if (exposeHeadersStr) {
          lines.push(`    Header always set Access-Control-Expose-Headers "${escapeDoubleQuote(exposeHeadersStr)}" env=CORS_ORIGIN`);
        }
        if (input.allowPrivateNetwork) {
          lines.push('    Header always set Access-Control-Allow-Private-Network "true" env=CORS_ORIGIN');
        }
        lines.push(`    Header always set Access-Control-Max-Age "${maxAge}" env=CORS_ORIGIN`);
        if (input.varyOrigin) {
          lines.push('    Header always merge Vary "Origin"');
        }
      }
      lines.push('</IfModule>');
      lines.push('');
      lines.push('<IfModule mod_rewrite.c>');
      lines.push('    RewriteEngine On');
      lines.push('    RewriteCond %{REQUEST_METHOD} OPTIONS');
      lines.push('    RewriteRule ^(.*)$ $1 [R=204,L]');
      lines.push('</IfModule>');
      config = lines.join('\n');
      break;
    }

    case 'fastapi': {
      filename = 'cors_fastapi.py';
      const lines: string[] = [];
      lines.push('from fastapi import FastAPI');
      lines.push('from fastapi.middleware.cors import CORSMiddleware');
      if (input.allowPrivateNetwork) {
        lines.push('from starlette.middleware.base import BaseHTTPMiddleware');
      }
      lines.push('');
      lines.push('app = FastAPI()');
      lines.push('');
      if (hasWildcard && input.allowCredentials) {
        lines.push('# WARNING: Browsers block allow_origins=["*"] with allow_credentials=True.');
        lines.push('# Provide an explicit allowlist of origins instead.');
      }
      lines.push('app.add_middleware(');
      lines.push('    CORSMiddleware,');
      if (hasWildcard && !input.allowCredentials) {
        lines.push('    allow_origins=["*"],');
      } else {
        const listItems = specificOrigins.map((o) => `        "${escapeDoubleQuote(o)}",`);
        lines.push('    allow_origins=[');
        lines.push(...listItems);
        lines.push('    ],');
      }
      lines.push(`    allow_credentials=${input.allowCredentials ? 'True' : 'False'},`);
      lines.push(`    allow_methods=[${methodsWithOptions.map((m) => `"${m}"`).join(', ')}],`);
      lines.push(`    allow_headers=[${allowedHeaders.map((h) => `"${escapeDoubleQuote(h)}"`).join(', ')}],`);
      if (exposedHeaders.length > 0) {
        lines.push(`    expose_headers=[${exposedHeaders.map((h) => `"${escapeDoubleQuote(h)}"`).join(', ')}],`);
      }
      lines.push(`    max_age=${maxAge},`);
      lines.push(')');
      if (input.allowPrivateNetwork) {
        lines.push('');
        lines.push('class PrivateNetworkMiddleware(BaseHTTPMiddleware):');
        lines.push('    async def dispatch(self, request, call_next):');
        lines.push('        response = await call_next(request)');
        lines.push('        if request.headers.get("access-control-request-private-network") == "true":');
        lines.push('            response.headers["Access-Control-Allow-Private-Network"] = "true"');
        lines.push('        return response');
        lines.push('');
        lines.push('app.add_middleware(PrivateNetworkMiddleware)');
      }
      config = lines.join('\n');
      break;
    }

    default: {
      config = '';
      filename = 'cors-nginx.conf';
    }
  }

  return {
    ok: true,
    filename,
    config,
    lineCount: config.split('\n').length,
    warnings,
    origins,
    hasWildcard,
  };
}
