export type CspDirectiveName =
  | 'default-src'
  | 'script-src'
  | 'style-src'
  | 'img-src'
  | 'font-src'
  | 'connect-src'
  | 'media-src'
  | 'object-src'
  | 'frame-src'
  | 'frame-ancestors'
  | 'base-uri'
  | 'form-action'
  | 'worker-src'
  | 'manifest-src'
  | 'report-to';

export type CspFlagDirectiveName =
  | 'upgrade-insecure-requests'
  | 'block-all-mixed-content';

export type CspAnyDirectiveName = CspDirectiveName | CspFlagDirectiveName;

export type CspDirectiveGroup =
  | 'fetch'
  | 'document'
  | 'navigation'
  | 'reporting'
  | 'tls';

export interface CspDirectiveSpec {
  readonly name: CspAnyDirectiveName;
  readonly group: CspDirectiveGroup;
  readonly valueless: boolean;
  readonly ignoredInMeta: boolean;
  readonly fallbackToDefault: boolean;
  readonly quickSources: readonly string[];
}

export interface CspExtraDirective {
  name: string;
  values: string[];
}

export interface CspPolicy {
  directives: Partial<Record<CspDirectiveName, string[]>>;
  flags: Record<CspFlagDirectiveName, boolean>;
  reportOnly: boolean;
  extraDirectives: CspExtraDirective[];
}

export type CspPresetId =
  | 'strict-spa'
  | 'astro-static'
  | 'ga-fonts'
  | 'stripe'
  | 'youtube';

export interface CspPreset {
  readonly id: CspPresetId;
  readonly policy: CspPolicy;
}

export type ExportFormat =
  | 'http'
  | 'cloudflare'
  | 'nginx'
  | 'apache'
  | 'nextjs'
  | 'meta';

export type FindingSeverity =
  | 'critical'
  | 'high'
  | 'medium'
  | 'low'
  | 'info'
  | 'pass';

export type CspGrade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';

export interface CspFinding {
  id: string;
  severity: FindingSeverity;
  directive: string;
  penalty: number;
  detailKey:
    | 'findingMissingDefaultSrc'
    | 'findingDefaultSrcWildcard'
    | 'findingDefaultSrcUnsafeInline'
    | 'findingScriptMissing'
    | 'findingScriptUnsafeInline'
    | 'findingScriptUnsafeInlineIgnored'
    | 'findingScriptUnsafeEval'
    | 'findingScriptWasmUnsafeEval'
    | 'findingScriptWildcard'
    | 'findingScriptBroadScheme'
    | 'findingScriptDataUri'
    | 'findingScriptBlobUri'
    | 'findingScriptInsecureHttp'
    | 'findingScriptJsonpHost'
    | 'findingStrictDynamicNoNonce'
    | 'findingStrictDynamicPass'
    | 'findingStrictDynamicIgnoresAllowlist'
    | 'findingScriptSafePass'
    | 'findingObjectSrcNotNone'
    | 'findingObjectSrcNonePass'
    | 'findingBaseUriMissing'
    | 'findingBaseUriPermissive'
    | 'findingBaseUriPass'
    | 'findingFrameAncestorsMissing'
    | 'findingFrameAncestorsWildcard'
    | 'findingFrameAncestorsPass'
    | 'findingFormActionMissing'
    | 'findingFormActionPermissive'
    | 'findingStyleWildcard'
    | 'findingStyleUnsafeInline'
    | 'findingMissingUpgradeInsecure'
    | 'findingUpgradeInsecurePass'
    | 'findingBlockMixedDeprecated'
    | 'findingReportToMissing'
    | 'findingReportUriDeprecated'
    | 'findingReportOnlyActive'
    | 'findingDuplicateDirective'
    | 'findingDuplicateToken'
    | 'findingUnquotedKeyword'
    | 'findingNoneMixed'
    | 'findingUnknownDirective'
    | 'findingInvalidToken'
    | 'findingMetaIgnored';
  params?: Record<string, string>;
}

export interface CspParseDiagnostics {
  duplicateDirectives: string[];
  duplicateTokens: Array<{ directive: string; token: string }>;
  unquotedKeywords: Array<{ directive: string; token: string }>;
  unknownDirectives: string[];
  invalidTokens: Array<{ directive: string; token: string }>;
}

export interface CspEvaluation {
  score: number;
  rawDeductions: number;
  grade: CspGrade;
  findings: CspFinding[];
  metaIgnoredDirectives: string[];
  counts: Record<FindingSeverity, number>;
  effectiveScriptSrc: string[];
  effectiveObjectSrc: string[];
}

export type ParseErrorCode =
  | 'empty-input'
  | 'too-long'
  | 'no-directives';

export type ParseCspResult =
  | {
      ok: true;
      policy: CspPolicy;
      diagnostics: CspParseDiagnostics;
      detectedReportOnly: boolean;
      extractedFromMeta: boolean;
    }
  | {
      ok: false;
      error: ParseErrorCode;
    };

export type TokenValidationError =
  | 'empty-token'
  | 'too-long'
  | 'invalid-chars'
  | 'has-whitespace'
  | 'too-many-sources'
  | 'duplicate-token';

export type TokenValidationResult =
  | { ok: true; token: string; warning?: 'unquoted-keyword' }
  | { ok: false; error: TokenValidationError };

export interface SerializedCsp {
  format: ExportFormat;
  headerName: string;
  headerValue: string;
  snippet: string;
  filename: string;
  omittedInMeta: string[];
  reportOnlyUnsupportedInMeta: boolean;
}

export const MAX_HEADER_LENGTH = 16384;
export const MAX_SOURCES_PER_DIRECTIVE = 64;
export const MAX_TOKEN_LENGTH = 512;

export const CSP_DIRECTIVE_SPECS: readonly CspDirectiveSpec[] = [
  {
    name: 'default-src',
    group: 'fetch',
    valueless: false,
    ignoredInMeta: false,
    fallbackToDefault: false,
    quickSources: ["'none'", "'self'", 'https:'],
  },
  {
    name: 'script-src',
    group: 'fetch',
    valueless: false,
    ignoredInMeta: false,
    fallbackToDefault: true,
    quickSources: [
      "'none'",
      "'self'",
      "'nonce-RANDOM_NONCE'",
      "'strict-dynamic'",
      "'report-sample'",
      "'unsafe-inline'",
      "'unsafe-eval'",
      "'wasm-unsafe-eval'",
    ],
  },
  {
    name: 'style-src',
    group: 'fetch',
    valueless: false,
    ignoredInMeta: false,
    fallbackToDefault: true,
    quickSources: [
      "'none'",
      "'self'",
      "'nonce-RANDOM_NONCE'",
      "'unsafe-inline'",
      'https://fonts.googleapis.com',
    ],
  },
  {
    name: 'img-src',
    group: 'fetch',
    valueless: false,
    ignoredInMeta: false,
    fallbackToDefault: true,
    quickSources: ["'none'", "'self'", 'data:', 'blob:', 'https:'],
  },
  {
    name: 'font-src',
    group: 'fetch',
    valueless: false,
    ignoredInMeta: false,
    fallbackToDefault: true,
    quickSources: ["'none'", "'self'", 'data:', 'https://fonts.gstatic.com'],
  },
  {
    name: 'connect-src',
    group: 'fetch',
    valueless: false,
    ignoredInMeta: false,
    fallbackToDefault: true,
    quickSources: ["'none'", "'self'", 'https:', 'wss:', 'https://api.yourapp.invalid'],
  },
  {
    name: 'media-src',
    group: 'fetch',
    valueless: false,
    ignoredInMeta: false,
    fallbackToDefault: true,
    quickSources: ["'none'", "'self'", 'data:', 'blob:', 'https:'],
  },
  {
    name: 'object-src',
    group: 'fetch',
    valueless: false,
    ignoredInMeta: false,
    fallbackToDefault: true,
    quickSources: ["'none'", "'self'"],
  },
  {
    name: 'frame-src',
    group: 'fetch',
    valueless: false,
    ignoredInMeta: false,
    fallbackToDefault: true,
    quickSources: [
      "'none'",
      "'self'",
      'https://www.youtube-nocookie.com',
      'https://js.stripe.com',
    ],
  },
  {
    name: 'worker-src',
    group: 'fetch',
    valueless: false,
    ignoredInMeta: false,
    fallbackToDefault: true,
    quickSources: ["'none'", "'self'", 'blob:'],
  },
  {
    name: 'manifest-src',
    group: 'fetch',
    valueless: false,
    ignoredInMeta: false,
    fallbackToDefault: true,
    quickSources: ["'none'", "'self'"],
  },
  {
    name: 'base-uri',
    group: 'document',
    valueless: false,
    ignoredInMeta: false,
    fallbackToDefault: false,
    quickSources: ["'none'", "'self'"],
  },
  {
    name: 'form-action',
    group: 'navigation',
    valueless: false,
    ignoredInMeta: false,
    fallbackToDefault: false,
    quickSources: ["'none'", "'self'", 'https:'],
  },
  {
    name: 'frame-ancestors',
    group: 'navigation',
    valueless: false,
    ignoredInMeta: true,
    fallbackToDefault: false,
    quickSources: ["'none'", "'self'"],
  },
  {
    name: 'report-to',
    group: 'reporting',
    valueless: false,
    ignoredInMeta: true,
    fallbackToDefault: false,
    quickSources: ['csp-endpoint'],
  },
  {
    name: 'upgrade-insecure-requests',
    group: 'tls',
    valueless: true,
    ignoredInMeta: false,
    fallbackToDefault: false,
    quickSources: [],
  },
  {
    name: 'block-all-mixed-content',
    group: 'tls',
    valueless: true,
    ignoredInMeta: false,
    fallbackToDefault: false,
    quickSources: [],
  },
];

export const VALUE_DIRECTIVES: readonly CspDirectiveName[] = CSP_DIRECTIVE_SPECS.filter(
  (spec): spec is CspDirectiveSpec & { name: CspDirectiveName } => !spec.valueless,
).map((spec) => spec.name);

export const FLAG_DIRECTIVES: readonly CspFlagDirectiveName[] = [
  'upgrade-insecure-requests',
  'block-all-mixed-content',
];

export const EXPORT_FORMATS: readonly ExportFormat[] = [
  'http',
  'cloudflare',
  'nginx',
  'apache',
  'nextjs',
  'meta',
];

const VALUE_DIRECTIVE_SET: ReadonlySet<string> = new Set(VALUE_DIRECTIVES);
const FLAG_DIRECTIVE_SET: ReadonlySet<string> = new Set(FLAG_DIRECTIVES);

const META_IGNORED_DIRECTIVES: ReadonlySet<string> = new Set([
  'frame-ancestors',
  'report-to',
  'report-uri',
  'sandbox',
]);

const KNOWN_UNQUOTED_KEYWORDS: ReadonlySet<string> = new Set([
  'none',
  'self',
  'unsafe-inline',
  'unsafe-eval',
  'strict-dynamic',
  'unsafe-hashes',
  'report-sample',
  'unsafe-allow-redirects',
  'wasm-unsafe-eval',
]);

const KNOWN_QUOTED_KEYWORDS: ReadonlySet<string> = new Set([
  "'none'",
  "'self'",
  "'unsafe-inline'",
  "'unsafe-eval'",
  "'strict-dynamic'",
  "'unsafe-hashes'",
  "'report-sample'",
  "'unsafe-allow-redirects'",
  "'wasm-unsafe-eval'",
  "'script'",
]);

const KNOWN_EXTRA_DIRECTIVES: ReadonlySet<string> = new Set([
  'report-uri',
  'sandbox',
  'navigate-to',
  'prefetch-src',
  'script-src-elem',
  'script-src-attr',
  'style-src-elem',
  'style-src-attr',
  'require-trusted-types-for',
  'trusted-types',
  'plugin-types',
  'child-src',
  'fenced-frame-src',
]);

const JSONP_BYPASS_HOSTS: readonly string[] = [
  'googleapis.com',
  'ajax.googleapis.com',
  'www.google.com',
  'accounts.google.com',
  'www.gstatic.com',
  'cdn.jsdelivr.net',
  'cdnjs.cloudflare.com',
  'unpkg.com',
  'raw.githubusercontent.com',
  'gist.github.com',
  'cdn.bootcss.com',
  'yandex.st',
  'code.jquery.com',
];

const NONCE_PATTERN = /^'nonce-[A-Za-z0-9+/=_-]+'$/;
const HASH_PATTERN = /^'sha(256|384|512)-[A-Za-z0-9+/=_-]+'$/;
const SCHEME_SOURCE_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:$/;
const REPORT_GROUP_PATTERN = /^[A-Za-z0-9!#$%&'*+\-.^_`|~]+$/;
const CONTROL_OR_FORBIDDEN_PATTERN = /[\u0000-\u001f\u007f;,]/;
const DIRECTIVE_NAME_PATTERN = /^[a-z][a-z0-9-]*$/;

export function clonePolicy(policy: CspPolicy): CspPolicy {
  const directives: Partial<Record<CspDirectiveName, string[]>> = {};
  for (const name of VALUE_DIRECTIVES) {
    const vals = policy.directives[name];
    if (vals !== undefined) {
      directives[name] = [...vals];
    }
  }
  return {
    directives,
    flags: {
      'upgrade-insecure-requests': policy.flags['upgrade-insecure-requests'],
      'block-all-mixed-content': policy.flags['block-all-mixed-content'],
    },
    reportOnly: policy.reportOnly,
    extraDirectives: policy.extraDirectives.map((entry) => ({
      name: entry.name,
      values: [...entry.values],
    })),
  };
}

export function createEmptyPolicy(): CspPolicy {
  return {
    directives: {},
    flags: {
      'upgrade-insecure-requests': false,
      'block-all-mixed-content': false,
    },
    reportOnly: false,
    extraDirectives: [],
  };
}

export const CSP_PRESETS: readonly CspPreset[] = [
  {
    id: 'strict-spa',
    policy: {
      directives: {
        'default-src': ["'none'"],
        'script-src': ["'nonce-RANDOM_NONCE'", "'strict-dynamic'", "'report-sample'"],
        'style-src': ["'self'", "'nonce-RANDOM_NONCE'"],
        'img-src': ["'self'", 'data:'],
        'font-src': ["'self'"],
        'connect-src': ["'self'"],
        'media-src': ["'self'"],
        'object-src': ["'none'"],
        'frame-src': ["'none'"],
        'worker-src': ["'self'"],
        'manifest-src': ["'self'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
      },
      flags: {
        'upgrade-insecure-requests': true,
        'block-all-mixed-content': false,
      },
      reportOnly: false,
      extraDirectives: [],
    },
  },
  {
    id: 'astro-static',
    policy: {
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'https:'],
        'font-src': ["'self'"],
        'connect-src': ["'self'"],
        'object-src': ["'none'"],
        'frame-src': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
      },
      flags: {
        'upgrade-insecure-requests': true,
        'block-all-mixed-content': false,
      },
      reportOnly: false,
      extraDirectives: [],
    },
  },
  {
    id: 'ga-fonts',
    policy: {
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'", 'https://www.googletagmanager.com'],
        'style-src': ["'self'", 'https://fonts.googleapis.com'],
        'img-src': [
          "'self'",
          'data:',
          'https://www.google-analytics.com',
          'https://www.googletagmanager.com',
        ],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'connect-src': [
          "'self'",
          'https://www.google-analytics.com',
          'https://region1.google-analytics.com',
        ],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
      },
      flags: {
        'upgrade-insecure-requests': true,
        'block-all-mixed-content': false,
      },
      reportOnly: false,
      extraDirectives: [],
    },
  },
  {
    id: 'stripe',
    policy: {
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'", 'https://js.stripe.com'],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'https://*.stripe.com'],
        'font-src': ["'self'"],
        'connect-src': ["'self'", 'https://api.stripe.com'],
        'frame-src': ['https://js.stripe.com', 'https://hooks.stripe.com'],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
      },
      flags: {
        'upgrade-insecure-requests': true,
        'block-all-mixed-content': false,
      },
      reportOnly: false,
      extraDirectives: [],
    },
  },
  {
    id: 'youtube',
    policy: {
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'https://i.ytimg.com'],
        'font-src': ["'self'"],
        'connect-src': ["'self'"],
        'media-src': ["'self'"],
        'frame-src': ['https://www.youtube-nocookie.com', 'https://www.youtube.com'],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
      },
      flags: {
        'upgrade-insecure-requests': true,
        'block-all-mixed-content': false,
      },
      reportOnly: false,
      extraDirectives: [],
    },
  },
];

export function getPresetPolicy(id: CspPresetId): CspPolicy {
  const found = CSP_PRESETS.find((preset) => preset.id === id);
  return found ? clonePolicy(found.policy) : createEmptyPolicy();
}

export function isNonceToken(token: string): boolean {
  return NONCE_PATTERN.test(token);
}

export function isHashToken(token: string): boolean {
  return HASH_PATTERN.test(token);
}

export function isNonceOrHash(token: string): boolean {
  return isNonceToken(token) || isHashToken(token);
}

export function isValidSourceShape(directive: string, token: string): boolean {
  if (!token || CONTROL_OR_FORBIDDEN_PATTERN.test(token) || /\s/.test(token)) {
    return false;
  }
  if (directive === 'report-to') {
    return REPORT_GROUP_PATTERN.test(token);
  }
  if (token === '*') return true;
  if (KNOWN_QUOTED_KEYWORDS.has(token.toLowerCase())) return true;
  if (isNonceToken(token) || isHashToken(token)) return true;
  if (SCHEME_SOURCE_PATTERN.test(token)) return true;
  if (token.startsWith("'") || token.endsWith("'")) return false;
  if (token.startsWith('http://') || token.startsWith('https://') || token.startsWith('ws://') || token.startsWith('wss://')) {
    return token.length > 7;
  }
  // Host-source pattern (e.g. *.cdn.yourapp.invalid, cdn.yourapp.invalid:8443/assets/, localhost:3000)
  return /^(\*\.)?[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*(:\d+|:\*)?(\/[^\s;,]*)?$/.test(token);
}

export function validateSourceToken(
  rawToken: string,
  existing: readonly string[],
  directive: CspDirectiveName,
): TokenValidationResult {
  const trimmed = rawToken.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty-token' };
  }
  if (trimmed.length > MAX_TOKEN_LENGTH) {
    return { ok: false, error: 'too-long' };
  }
  if (CONTROL_OR_FORBIDDEN_PATTERN.test(trimmed)) {
    return { ok: false, error: 'invalid-chars' };
  }
  if (/\s/.test(trimmed)) {
    return { ok: false, error: 'has-whitespace' };
  }
  if (existing.length >= MAX_SOURCES_PER_DIRECTIVE) {
    return { ok: false, error: 'too-many-sources' };
  }
  const lower = trimmed.toLowerCase();
  const normalized = KNOWN_QUOTED_KEYWORDS.has(lower) ? lower : trimmed;
  if (existing.some((item) => item === normalized)) {
    return { ok: false, error: 'duplicate-token' };
  }
  if (directive !== 'report-to' && KNOWN_UNQUOTED_KEYWORDS.has(lower)) {
    return { ok: true, token: normalized, warning: 'unquoted-keyword' };
  }
  return { ok: true, token: normalized };
}

export function addDirectiveSource(
  policy: CspPolicy,
  directive: CspDirectiveName,
  rawToken: string,
): { policy: CspPolicy; result: TokenValidationResult } {
  const existing = policy.directives[directive] ?? [];
  const result = validateSourceToken(rawToken, existing, directive);
  if (!result.ok) {
    return { policy, result };
  }
  const next = clonePolicy(policy);
  if (directive === 'report-to') {
    next.directives['report-to'] = [result.token];
  } else {
    next.directives[directive] = [...existing, result.token];
  }
  return { policy: next, result };
}

export function toggleDirectiveSource(
  policy: CspPolicy,
  directive: CspDirectiveName,
  token: string,
): CspPolicy {
  const next = clonePolicy(policy);
  const current = next.directives[directive] ?? [];
  if (current.includes(token)) {
    const filtered = current.filter((item) => item !== token);
    if (filtered.length === 0) {
      delete next.directives[directive];
    } else {
      next.directives[directive] = filtered;
    }
    return next;
  }
  if (current.length >= MAX_SOURCES_PER_DIRECTIVE) {
    return policy;
  }
  if (directive === 'report-to') {
    next.directives['report-to'] = [token];
  } else {
    next.directives[directive] = [...current, token];
  }
  return next;
}

export function removeDirectiveSource(
  policy: CspPolicy,
  directive: CspDirectiveName,
  token: string,
): CspPolicy {
  const current = policy.directives[directive];
  if (!current) return policy;
  const next = clonePolicy(policy);
  const filtered = current.filter((item) => item !== token);
  if (filtered.length === 0) {
    delete next.directives[directive];
  } else {
    next.directives[directive] = filtered;
  }
  return next;
}

export function clearDirective(policy: CspPolicy, directive: CspDirectiveName): CspPolicy {
  const next = clonePolicy(policy);
  delete next.directives[directive];
  return next;
}

export function toggleFlagDirective(
  policy: CspPolicy,
  directive: CspFlagDirectiveName,
): CspPolicy {
  const next = clonePolicy(policy);
  next.flags[directive] = !next.flags[directive];
  return next;
}

export function removeExtraDirective(policy: CspPolicy, name: string): CspPolicy {
  const next = clonePolicy(policy);
  next.extraDirectives = next.extraDirectives.filter((item) => item.name !== name);
  return next;
}

export function parseCspHeader(rawInput: string): ParseCspResult {
  if (rawInput.length > MAX_HEADER_LENGTH) {
    return { ok: false, error: 'too-long' };
  }
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty-input' };
  }

  let body = trimmed;
  let detectedReportOnly = false;
  let extractedFromMeta = false;

  // Support pasting a full HTML <meta http-equiv="Content-Security-Policy" content="..."> tag
  const metaContentMatch = body.match(
    /<meta\b[^>]*\bhttp-equiv\s*=\s*["']?content-security-policy(-report-only)?["']?[^>]*\bcontent\s*=\s*("([^"]*)"|'([^']*)')/i,
  );
  if (metaContentMatch) {
    extractedFromMeta = true;
    detectedReportOnly = Boolean(metaContentMatch[1]);
    body = (metaContentMatch[3] ?? metaContentMatch[4] ?? '').trim();
  } else {
    const headerPrefixMatch = body.match(
      /^content-security-policy(-report-only)?\s*:\s*/i,
    );
    if (headerPrefixMatch) {
      detectedReportOnly = Boolean(headerPrefixMatch[1]);
      body = body.slice(headerPrefixMatch[0].length).trim();
    }
  }

  // Strip surrounding quotes if user pasted just the quoted value
  if (
    body.length >= 2 &&
    ((body.startsWith('"') && body.endsWith('"')) ||
      (body.startsWith("'") && body.endsWith("'") && !body.startsWith("'none'") && !body.startsWith("'self'")))
  ) {
    body = body.slice(1, -1).trim();
  }

  const policy = createEmptyPolicy();
  policy.reportOnly = detectedReportOnly;

  const diagnostics: CspParseDiagnostics = {
    duplicateDirectives: [],
    duplicateTokens: [],
    unquotedKeywords: [],
    unknownDirectives: [],
    invalidTokens: [],
  };

  const seenDirectives = new Set<string>();
  const rawSegments = body.split(';');
  let parsedCount = 0;

  for (const segment of rawSegments) {
    const cleaned = segment.trim();
    if (!cleaned) continue;
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 0) continue;
    const name = parts[0].toLowerCase();
    if (!DIRECTIVE_NAME_PATTERN.test(name)) {
      diagnostics.unknownDirectives.push(name);
      continue;
    }

    parsedCount += 1;

    // CSP3 spec: only the FIRST occurrence of a directive is enforced by browsers
    if (seenDirectives.has(name)) {
      diagnostics.duplicateDirectives.push(name);
      continue;
    }
    seenDirectives.add(name);

    const rawValues = parts.slice(1);

    if (FLAG_DIRECTIVE_SET.has(name)) {
      policy.flags[name as CspFlagDirectiveName] = true;
      continue;
    }

    const dedupedValues: string[] = [];
    const seenValues = new Set<string>();

    for (const rawVal of rawValues.slice(0, MAX_SOURCES_PER_DIRECTIVE)) {
      const val = KNOWN_QUOTED_KEYWORDS.has(rawVal.toLowerCase())
        ? rawVal.toLowerCase()
        : rawVal;
      if (seenValues.has(val)) {
        diagnostics.duplicateTokens.push({ directive: name, token: val });
        continue;
      }
      seenValues.add(val);
      dedupedValues.push(val);

      if (name !== 'report-to' && KNOWN_UNQUOTED_KEYWORDS.has(val.toLowerCase())) {
        diagnostics.unquotedKeywords.push({ directive: name, token: val });
      } else if (
        (VALUE_DIRECTIVE_SET.has(name) || KNOWN_EXTRA_DIRECTIVES.has(name)) &&
        name !== 'report-uri' &&
        name !== 'sandbox' &&
        !isValidSourceShape(name, val)
      ) {
        diagnostics.invalidTokens.push({ directive: name, token: val });
      }
    }

    if (VALUE_DIRECTIVE_SET.has(name)) {
      policy.directives[name as CspDirectiveName] = dedupedValues;
    } else {
      if (!KNOWN_EXTRA_DIRECTIVES.has(name)) {
        diagnostics.unknownDirectives.push(name);
      }
      policy.extraDirectives.push({ name, values: dedupedValues });
    }
  }

  if (parsedCount === 0) {
    return { ok: false, error: 'no-directives' };
  }

  return {
    ok: true,
    policy,
    diagnostics,
    detectedReportOnly,
    extractedFromMeta,
  };
}

function extractHostname(source: string): string | null {
  const lower = source.toLowerCase();
  if (lower.startsWith("'") || lower === '*' || SCHEME_SOURCE_PATTERN.test(lower)) {
    return null;
  }
  const withoutScheme = lower.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  const hostPort = withoutScheme.split('/')[0];
  const host = hostPort.split(':')[0];
  return host || null;
}

function matchesJsonpBypassHost(source: string): string | null {
  const host = extractHostname(source);
  if (!host) return null;
  const bare = host.startsWith('*.') ? host.slice(2) : host;
  for (const risky of JSONP_BYPASS_HOSTS) {
    if (bare === risky || bare.endsWith('.' + risky)) {
      return source;
    }
  }
  return null;
}

function hasBroadScheme(values: readonly string[]): string | null {
  for (const val of values) {
    const lower = val.toLowerCase();
    if (lower === 'https:' || lower === 'http:') return lower;
  }
  return null;
}

function hasInsecureHttpOrigin(values: readonly string[]): string | null {
  for (const val of values) {
    const lower = val.toLowerCase();
    if (lower.startsWith('http://')) return val;
  }
  return null;
}

export function getMetaIgnoredDirectives(policy: CspPolicy): string[] {
  const ignored: string[] = [];
  for (const name of VALUE_DIRECTIVES) {
    const vals = policy.directives[name];
    if (vals && vals.length > 0 && META_IGNORED_DIRECTIVES.has(name)) {
      ignored.push(name);
    }
  }
  for (const extra of policy.extraDirectives) {
    if (META_IGNORED_DIRECTIVES.has(extra.name)) {
      ignored.push(extra.name);
    }
  }
  return ignored;
}

export function evaluateCsp(
  policy: CspPolicy,
  diagnostics?: CspParseDiagnostics,
): CspEvaluation {
  const findings: CspFinding[] = [];
  let deductions = 0;

  const pushFinding = (finding: CspFinding): void => {
    findings.push(finding);
    deductions += finding.penalty;
  };

  const defaultSrc = policy.directives['default-src'];
  const scriptSrcDirect = policy.directives['script-src'];
  const styleSrcDirect = policy.directives['style-src'];
  const objectSrcDirect = policy.directives['object-src'];
  const baseUri = policy.directives['base-uri'];
  const formAction = policy.directives['form-action'];
  const frameAncestors = policy.directives['frame-ancestors'];
  const reportTo = policy.directives['report-to'];
  const reportUriExtra = policy.extraDirectives.find((d) => d.name === 'report-uri');

  const effectiveScriptSrc =
    scriptSrcDirect !== undefined
      ? scriptSrcDirect
      : defaultSrc !== undefined
        ? defaultSrc
        : [];
  const scriptDirectiveLabel = scriptSrcDirect !== undefined ? 'script-src' : 'default-src';

  const effectiveObjectSrc =
    objectSrcDirect !== undefined
      ? objectSrcDirect
      : defaultSrc !== undefined
        ? defaultSrc
        : [];

  const effectiveStyleSrc =
    styleSrcDirect !== undefined
      ? styleSrcDirect
      : defaultSrc !== undefined
        ? defaultSrc
        : [];

  // 1. default-src check
  if (!defaultSrc || defaultSrc.length === 0) {
    pushFinding({
      id: 'default-src-missing',
      severity: 'medium',
      directive: 'default-src',
      penalty: 10,
      detailKey: 'findingMissingDefaultSrc',
    });
  } else {
    if (defaultSrc.includes('*')) {
      pushFinding({
        id: 'default-src-wildcard',
        severity: 'high',
        directive: 'default-src',
        penalty: 20,
        detailKey: 'findingDefaultSrcWildcard',
      });
    }
    if (
      defaultSrc.includes("'unsafe-inline'") &&
      scriptSrcDirect !== undefined &&
      !scriptSrcDirect.includes("'unsafe-inline'")
    ) {
      pushFinding({
        id: 'default-src-unsafe-inline',
        severity: 'low',
        directive: 'default-src',
        penalty: 5,
        detailKey: 'findingDefaultSrcUnsafeInline',
      });
    }
  }

  // 2. Effective script-src checks (highest impact for XSS)
  let hasCriticalScriptIssue = false;
  let hasHighScriptIssue = false;

  if (effectiveScriptSrc.length === 0) {
    hasCriticalScriptIssue = true;
    pushFinding({
      id: 'script-src-missing',
      severity: 'critical',
      directive: 'script-src',
      penalty: 40,
      detailKey: 'findingScriptMissing',
    });
  } else {
    const hasStrictDynamic = effectiveScriptSrc.includes("'strict-dynamic'");
    const hasNonceHash = effectiveScriptSrc.some(isNonceOrHash);
    const hasUnsafeInline = effectiveScriptSrc.includes("'unsafe-inline'");
    const hasUnsafeEval = effectiveScriptSrc.includes("'unsafe-eval'");
    const hasWasmUnsafeEval = effectiveScriptSrc.includes("'wasm-unsafe-eval'");
    const hasWildcard = effectiveScriptSrc.includes('*');
    const broadScheme = hasBroadScheme(effectiveScriptSrc);
    const hasDataUri = effectiveScriptSrc.some((v) => v.toLowerCase() === 'data:');
    const hasBlobUri = effectiveScriptSrc.some((v) => v.toLowerCase() === 'blob:');
    const insecureHttp = hasInsecureHttpOrigin(effectiveScriptSrc);
    const jsonpHosts = effectiveScriptSrc
      .map(matchesJsonpBypassHost)
      .filter((v): v is string => v !== null);
    const hasAllowlistHosts = effectiveScriptSrc.some(
      (v) =>
        v !== '*' &&
        !v.startsWith("'") &&
        !SCHEME_SOURCE_PATTERN.test(v),
    );

    if (hasUnsafeInline) {
      if (hasStrictDynamic || hasNonceHash) {
        pushFinding({
          id: 'script-unsafe-inline-ignored',
          severity: 'info',
          directive: scriptDirectiveLabel,
          penalty: 0,
          detailKey: 'findingScriptUnsafeInlineIgnored',
        });
      } else {
        hasCriticalScriptIssue = true;
        pushFinding({
          id: 'script-unsafe-inline',
          severity: 'critical',
          directive: scriptDirectiveLabel,
          penalty: 30,
          detailKey: 'findingScriptUnsafeInline',
        });
      }
    }

    if (hasUnsafeEval) {
      hasHighScriptIssue = true;
      pushFinding({
        id: 'script-unsafe-eval',
        severity: 'high',
        directive: scriptDirectiveLabel,
        penalty: 20,
        detailKey: 'findingScriptUnsafeEval',
      });
    }

    if (hasWasmUnsafeEval) {
      pushFinding({
        id: 'script-wasm-unsafe-eval',
        severity: 'info',
        directive: scriptDirectiveLabel,
        penalty: 0,
        detailKey: 'findingScriptWasmUnsafeEval',
      });
    }

    if (hasWildcard && !hasStrictDynamic) {
      hasCriticalScriptIssue = true;
      pushFinding({
        id: 'script-wildcard',
        severity: 'critical',
        directive: scriptDirectiveLabel,
        penalty: 35,
        detailKey: 'findingScriptWildcard',
      });
    }

    if (broadScheme && !hasStrictDynamic) {
      hasHighScriptIssue = true;
      pushFinding({
        id: 'script-broad-scheme',
        severity: 'high',
        directive: scriptDirectiveLabel,
        penalty: 25,
        detailKey: 'findingScriptBroadScheme',
        params: { scheme: broadScheme },
      });
    }

    if (hasDataUri && !hasStrictDynamic) {
      hasHighScriptIssue = true;
      pushFinding({
        id: 'script-data-uri',
        severity: 'high',
        directive: scriptDirectiveLabel,
        penalty: 25,
        detailKey: 'findingScriptDataUri',
      });
    }

    if (hasBlobUri && !hasStrictDynamic) {
      pushFinding({
        id: 'script-blob-uri',
        severity: 'medium',
        directive: scriptDirectiveLabel,
        penalty: 10,
        detailKey: 'findingScriptBlobUri',
      });
    }

    if (insecureHttp && !hasStrictDynamic) {
      pushFinding({
        id: 'script-insecure-http',
        severity: 'medium',
        directive: scriptDirectiveLabel,
        penalty: 10,
        detailKey: 'findingScriptInsecureHttp',
        params: { origin: insecureHttp },
      });
    }

    if (jsonpHosts.length > 0 && !hasStrictDynamic) {
      pushFinding({
        id: 'script-jsonp-host',
        severity: 'medium',
        directive: scriptDirectiveLabel,
        penalty: 15,
        detailKey: 'findingScriptJsonpHost',
        params: { hosts: jsonpHosts.slice(0, 3).join(', ') },
      });
    }

    if (hasStrictDynamic) {
      if (!hasNonceHash) {
        pushFinding({
          id: 'strict-dynamic-no-nonce',
          severity: 'medium',
          directive: scriptDirectiveLabel,
          penalty: 10,
          detailKey: 'findingStrictDynamicNoNonce',
        });
      } else {
        pushFinding({
          id: 'strict-dynamic-pass',
          severity: 'pass',
          directive: scriptDirectiveLabel,
          penalty: 0,
          detailKey: 'findingStrictDynamicPass',
        });
        if (hasAllowlistHosts || broadScheme || hasWildcard) {
          pushFinding({
            id: 'strict-dynamic-ignores-allowlist',
            severity: 'info',
            directive: scriptDirectiveLabel,
            penalty: 0,
            detailKey: 'findingStrictDynamicIgnoresAllowlist',
          });
        }
      }
    } else if (
      !hasCriticalScriptIssue &&
      !hasHighScriptIssue &&
      jsonpHosts.length === 0 &&
      !hasBlobUri &&
      !insecureHttp
    ) {
      pushFinding({
        id: 'script-safe-pass',
        severity: 'pass',
        directive: scriptDirectiveLabel,
        penalty: 0,
        detailKey: 'findingScriptSafePass',
      });
    }
  }

  // 3. object-src (must be 'none' to prevent Flash/plugin/embed XSS)
  if (effectiveObjectSrc.length === 1 && effectiveObjectSrc[0] === "'none'") {
    pushFinding({
      id: 'object-src-none-pass',
      severity: 'pass',
      directive: 'object-src',
      penalty: 0,
      detailKey: 'findingObjectSrcNonePass',
    });
  } else {
    hasHighScriptIssue = true;
    pushFinding({
      id: 'object-src-not-none',
      severity: 'high',
      directive: 'object-src',
      penalty: 15,
      detailKey: 'findingObjectSrcNotNone',
    });
  }

  // 4. base-uri (does NOT inherit default-src)
  if (!baseUri || baseUri.length === 0) {
    pushFinding({
      id: 'base-uri-missing',
      severity: 'medium',
      directive: 'base-uri',
      penalty: 10,
      detailKey: 'findingBaseUriMissing',
    });
  } else if (
    baseUri.includes('*') ||
    hasBroadScheme(baseUri) !== null ||
    baseUri.some((v) => v.toLowerCase() === 'data:')
  ) {
    pushFinding({
      id: 'base-uri-permissive',
      severity: 'medium',
      directive: 'base-uri',
      penalty: 10,
      detailKey: 'findingBaseUriPermissive',
    });
  } else {
    pushFinding({
      id: 'base-uri-pass',
      severity: 'pass',
      directive: 'base-uri',
      penalty: 0,
      detailKey: 'findingBaseUriPass',
    });
  }

  // 5. frame-ancestors (clickjacking protection, ignored in <meta>)
  if (!frameAncestors || frameAncestors.length === 0) {
    pushFinding({
      id: 'frame-ancestors-missing',
      severity: 'medium',
      directive: 'frame-ancestors',
      penalty: 10,
      detailKey: 'findingFrameAncestorsMissing',
    });
  } else if (frameAncestors.includes('*')) {
    pushFinding({
      id: 'frame-ancestors-wildcard',
      severity: 'medium',
      directive: 'frame-ancestors',
      penalty: 10,
      detailKey: 'findingFrameAncestorsWildcard',
    });
  } else {
    pushFinding({
      id: 'frame-ancestors-pass',
      severity: 'pass',
      directive: 'frame-ancestors',
      penalty: 0,
      detailKey: 'findingFrameAncestorsPass',
    });
  }

  // 6. form-action (does NOT inherit default-src)
  if (!formAction || formAction.length === 0) {
    pushFinding({
      id: 'form-action-missing',
      severity: 'low',
      directive: 'form-action',
      penalty: 5,
      detailKey: 'findingFormActionMissing',
    });
  } else if (formAction.includes('*') || hasBroadScheme(formAction) !== null) {
    pushFinding({
      id: 'form-action-permissive',
      severity: 'low',
      directive: 'form-action',
      penalty: 5,
      detailKey: 'findingFormActionPermissive',
    });
  }

  // 7. style-src hygiene
  if (effectiveStyleSrc.includes('*')) {
    pushFinding({
      id: 'style-wildcard',
      severity: 'low',
      directive: 'style-src',
      penalty: 5,
      detailKey: 'findingStyleWildcard',
    });
  } else if (
    effectiveStyleSrc.includes("'unsafe-inline'") &&
    !effectiveStyleSrc.some(isNonceOrHash)
  ) {
    pushFinding({
      id: 'style-unsafe-inline',
      severity: 'low',
      directive: 'style-src',
      penalty: 3,
      detailKey: 'findingStyleUnsafeInline',
    });
  }

  // 8. TLS / Transport directives
  if (policy.flags['upgrade-insecure-requests']) {
    pushFinding({
      id: 'upgrade-insecure-pass',
      severity: 'pass',
      directive: 'upgrade-insecure-requests',
      penalty: 0,
      detailKey: 'findingUpgradeInsecurePass',
    });
  } else {
    pushFinding({
      id: 'upgrade-insecure-missing',
      severity: 'low',
      directive: 'upgrade-insecure-requests',
      penalty: 3,
      detailKey: 'findingMissingUpgradeInsecure',
    });
  }

  if (policy.flags['block-all-mixed-content']) {
    pushFinding({
      id: 'block-mixed-deprecated',
      severity: 'info',
      directive: 'block-all-mixed-content',
      penalty: 0,
      detailKey: 'findingBlockMixedDeprecated',
    });
  }

  // 9. Reporting
  if (!reportTo || reportTo.length === 0) {
    if (reportUriExtra) {
      pushFinding({
        id: 'report-uri-deprecated',
        severity: 'info',
        directive: 'report-uri',
        penalty: 0,
        detailKey: 'findingReportUriDeprecated',
      });
    } else {
      pushFinding({
        id: 'report-to-missing',
        severity: 'info',
        directive: 'report-to',
        penalty: 0,
        detailKey: 'findingReportToMissing',
      });
    }
  }

  if (policy.reportOnly) {
    pushFinding({
      id: 'report-only-active',
      severity: 'info',
      directive: 'Content-Security-Policy-Report-Only',
      penalty: 0,
      detailKey: 'findingReportOnlyActive',
    });
  }

  // 10. Structural / syntax checks ('none' mixed with other sources)
  for (const name of VALUE_DIRECTIVES) {
    const vals = policy.directives[name];
    if (vals && vals.length > 1 && vals.includes("'none'")) {
      pushFinding({
        id: `none-mixed-${name}`,
        severity: 'medium',
        directive: name,
        penalty: 5,
        detailKey: 'findingNoneMixed',
      });
    }
  }

  // 11. Parse diagnostics (duplicate directives, duplicate tokens, unquoted keywords, unknown/invalid tokens)
  if (diagnostics) {
    for (const dup of diagnostics.duplicateDirectives) {
      pushFinding({
        id: `dup-dir-${dup}`,
        severity: 'medium',
        directive: dup,
        penalty: 5,
        detailKey: 'findingDuplicateDirective',
      });
    }
    for (const dupTok of diagnostics.duplicateTokens) {
      pushFinding({
        id: `dup-tok-${dupTok.directive}-${dupTok.token}`,
        severity: 'low',
        directive: dupTok.directive,
        penalty: 2,
        detailKey: 'findingDuplicateToken',
        params: { token: dupTok.token },
      });
    }
    for (const unq of diagnostics.unquotedKeywords) {
      pushFinding({
        id: `unquoted-${unq.directive}-${unq.token}`,
        severity: 'high',
        directive: unq.directive,
        penalty: 10,
        detailKey: 'findingUnquotedKeyword',
        params: { token: unq.token },
      });
    }
    for (const unk of diagnostics.unknownDirectives) {
      pushFinding({
        id: `unknown-${unk}`,
        severity: 'low',
        directive: unk,
        penalty: 3,
        detailKey: 'findingUnknownDirective',
      });
    }
    for (const inv of diagnostics.invalidTokens) {
      pushFinding({
        id: `invalid-${inv.directive}-${inv.token}`,
        severity: 'low',
        directive: inv.directive,
        penalty: 3,
        detailKey: 'findingInvalidToken',
        params: { token: inv.token },
      });
    }
  }

  // Also detect unquoted keywords added directly via builder UI
  for (const name of VALUE_DIRECTIVES) {
    if (name === 'report-to') continue;
    const vals = policy.directives[name] ?? [];
    for (const val of vals) {
      const alreadyReported = diagnostics?.unquotedKeywords.some(
        (u) => u.directive === name && u.token === val,
      );
      if (!alreadyReported && KNOWN_UNQUOTED_KEYWORDS.has(val.toLowerCase())) {
        pushFinding({
          id: `ui-unquoted-${name}-${val}`,
          severity: 'high',
          directive: name,
          penalty: 10,
          detailKey: 'findingUnquotedKeyword',
          params: { token: val },
        });
      }
    }
  }

  const metaIgnoredDirectives = getMetaIgnoredDirectives(policy);
  if (metaIgnoredDirectives.length > 0) {
    findings.push({
      id: 'meta-ignored-directives',
      severity: 'info',
      directive: metaIgnoredDirectives.join(', '),
      penalty: 0,
      detailKey: 'findingMetaIgnored',
      params: { directives: metaIgnoredDirectives.join(', ') },
    });
  }

  const score = Math.max(0, Math.min(100, 100 - deductions));

  let grade: CspGrade;
  if (score >= 95 && !hasCriticalScriptIssue && !hasHighScriptIssue) {
    grade = 'A+';
  } else if (score >= 85 && !hasCriticalScriptIssue) {
    grade = 'A';
  } else if (score >= 70 && !hasCriticalScriptIssue) {
    grade = 'B';
  } else if (score >= 55 && !hasCriticalScriptIssue) {
    grade = 'C';
  } else if (score >= 40) {
    grade = 'D';
  } else {
    grade = 'F';
  }

  const severityOrder: Record<FindingSeverity, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
    info: 4,
    pass: 5,
  };
  findings.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  const counts: Record<FindingSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
    pass: 0,
  };
  for (const item of findings) {
    counts[item.severity] += 1;
  }

  return {
    score,
    rawDeductions: deductions,
    grade,
    findings,
    metaIgnoredDirectives,
    counts,
    effectiveScriptSrc,
    effectiveObjectSrc,
  };
}

export function buildPolicyString(
  policy: CspPolicy,
  options?: { excludeMetaIgnored?: boolean },
): string {
  const parts: string[] = [];
  const excludeMeta = Boolean(options?.excludeMetaIgnored);

  for (const name of VALUE_DIRECTIVES) {
    if (excludeMeta && META_IGNORED_DIRECTIVES.has(name)) continue;
    const values = policy.directives[name];
    if (!values || values.length === 0) continue;
    parts.push(`${name} ${values.join(' ')}`);
  }

  for (const flag of FLAG_DIRECTIVES) {
    if (policy.flags[flag]) {
      parts.push(flag);
    }
  }

  for (const extra of policy.extraDirectives) {
    if (excludeMeta && META_IGNORED_DIRECTIVES.has(extra.name)) continue;
    parts.push(
      extra.values.length > 0
        ? `${extra.name} ${extra.values.join(' ')}`
        : extra.name,
    );
  }

  return parts.join('; ');
}

function escapeHtmlAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
}

function escapeDoubleQuoted(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('"', '\\"');
}

export function serializeCsp(
  policy: CspPolicy,
  format: ExportFormat,
): SerializedCsp {
  const headerName = policy.reportOnly
    ? 'Content-Security-Policy-Report-Only'
    : 'Content-Security-Policy';
  const fullHeaderValue = buildPolicyString(policy);
  const metaHeaderValue = buildPolicyString(policy, { excludeMetaIgnored: true });
  const omittedInMeta = getMetaIgnoredDirectives(policy);

  switch (format) {
    case 'http':
      return {
        format,
        headerName,
        headerValue: fullHeaderValue,
        snippet: fullHeaderValue ? `${headerName}: ${fullHeaderValue}` : '',
        filename: 'csp-header.txt',
        omittedInMeta: [],
        reportOnlyUnsupportedInMeta: false,
      };

    case 'cloudflare':
      return {
        format,
        headerName,
        headerValue: fullHeaderValue,
        snippet: fullHeaderValue
          ? `/*\n  ${headerName}: ${fullHeaderValue}`
          : '',
        filename: '_headers',
        omittedInMeta: [],
        reportOnlyUnsupportedInMeta: false,
      };

    case 'nginx':
      return {
        format,
        headerName,
        headerValue: fullHeaderValue,
        snippet: fullHeaderValue
          ? `add_header ${headerName} "${escapeDoubleQuoted(fullHeaderValue)}" always;`
          : '',
        filename: 'csp-nginx.conf',
        omittedInMeta: [],
        reportOnlyUnsupportedInMeta: false,
      };

    case 'apache':
      return {
        format,
        headerName,
        headerValue: fullHeaderValue,
        snippet: fullHeaderValue
          ? `<IfModule mod_headers.c>\n  Header set ${headerName} "${escapeDoubleQuoted(fullHeaderValue)}"\n</IfModule>`
          : '',
        filename: '.htaccess',
        omittedInMeta: [],
        reportOnlyUnsupportedInMeta: false,
      };

    case 'nextjs':
      return {
        format,
        headerName,
        headerValue: fullHeaderValue,
        snippet: fullHeaderValue
          ? `// next.config.js\nconst cspHeader = \`${fullHeaderValue.replaceAll('`', '\\`')}\`;\n\nmodule.exports = {\n  async headers() {\n    return [\n      {\n        source: '/(.*)',\n        headers: [\n          {\n            key: '${headerName}',\n            value: cspHeader,\n          },\n        ],\n      },\n    ];\n  },\n};`
          : '',
        filename: 'next.config.js',
        omittedInMeta: [],
        reportOnlyUnsupportedInMeta: false,
      };

    case 'meta':
      return {
        format,
        headerName: 'Content-Security-Policy',
        headerValue: metaHeaderValue,
        snippet: metaHeaderValue
          ? `<meta http-equiv="Content-Security-Policy" content="${escapeHtmlAttr(metaHeaderValue)}" />`
          : '',
        filename: 'csp-meta.html',
        omittedInMeta,
        reportOnlyUnsupportedInMeta: policy.reportOnly,
      };
  }
}
