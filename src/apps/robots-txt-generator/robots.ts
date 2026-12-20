export const GOOGLE_SIZE_LIMIT_BYTES = 500 * 1024; // 500 KiB = 512,000 bytes
export const MAX_INPUT_BYTES = 1_000_000;
export const MAX_LINES = 10_000;
export const MAX_PATH_LENGTH = 2_048;
export const MAX_TEST_PATHS = 50;
export const DOWNLOAD_FILENAME = 'robots.txt';

export const MATRIX_BOTS = [
  'Googlebot',
  'Bingbot',
  'GPTBot',
  'ClaudeBot',
  'Applebot',
  'PerplexityBot',
] as const;

export const KNOWN_BOTS = [
  '*',
  'Googlebot',
  'Bingbot',
  'GPTBot',
  'ClaudeBot',
  'Applebot',
  'PerplexityBot',
  'CCBot',
] as const;

export type RuleType = 'allow' | 'disallow';

export type RobotsRule = {
  line: number;
  type: RuleType;
  pattern: string;
  rawLine: string;
};

export type RobotsGroup = {
  id: string;
  startLine: number;
  userAgents: string[];
  rules: RobotsRule[];
  crawlDelay: number | null;
  crawlDelayLine: number | null;
};

export type RobotsSitemap = {
  line: number;
  url: string;
};

export type LintSeverity = 'error' | 'warning' | 'info';

export type LintCode =
  | 'missingColon'
  | 'unknownDirective'
  | 'orphanRule'
  | 'emptyUserAgent'
  | 'invalidUserAgent'
  | 'missingLeadingSlash'
  | 'emptySitemap'
  | 'relativeSitemap'
  | 'invalidCrawlDelay'
  | 'crawlDelayIgnored'
  | 'conflictingRule'
  | 'duplicateRule'
  | 'trailingDollarQuirk'
  | 'fileTooLarge'
  | 'deprecatedHost'
  | 'nonStandardDirective';

export type LintIssue = {
  line: number;
  severity: LintSeverity;
  code: LintCode;
  detail?: string;
};

export type RobotsStats = {
  groupCount: number;
  ruleCount: number;
  sitemapCount: number;
  issueCount: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  byteSize: number;
  lineCount: number;
};

export type ParseErrorCode = 'inputTooLarge' | 'tooManyLines';

export type ParseResult =
  | {
      ok: true;
      groups: RobotsGroup[];
      sitemaps: RobotsSitemap[];
      issues: LintIssue[];
      stats: RobotsStats;
    }
  | {
      ok: false;
      error: ParseErrorCode;
    };

export type BuilderRule = {
  id: string;
  type: RuleType;
  path: string;
};

export type BuilderGroup = {
  id: string;
  userAgents: string[];
  rules: BuilderRule[];
  crawlDelay: string;
};

export type BuilderConfig = {
  groups: BuilderGroup[];
  sitemaps: string[];
};

export type PresetId = 'standard' | 'blockAi' | 'staging' | 'wordpressSaas' | 'ecommerce';

export type MatchVerdict = 'allowed' | 'disallowed';

export type MatchReason =
  | 'matchedRule'
  | 'tieBreakAllow'
  | 'emptyDisallow'
  | 'noMatchingRule'
  | 'noMatchingGroup';

export type MatchCandidate = {
  rule: RobotsRule;
  matchLength: number;
};

export type PathMatchError = 'invalidPath' | 'pathTooLong';

export type PathMatchResult =
  | {
      ok: true;
      input: string;
      normalizedPath: string;
      userAgent: string;
      matchedGroupAgents: string[];
      verdict: MatchVerdict;
      reason: MatchReason;
      winningRule: RobotsRule | null;
      matchLength: number;
      tieBrokenByAllow: boolean;
      candidates: MatchCandidate[];
    }
  | {
      ok: false;
      error: PathMatchError;
    };

export type MatrixCell = {
  bot: string;
  verdict: MatchVerdict;
  line: number | null;
  matchLength: number;
  ruleType: RuleType | null;
  pattern: string | null;
  tieBrokenByAllow: boolean;
};

export type MatrixRow = {
  input: string;
  normalizedPath: string;
  cells: MatrixCell[];
};

export const DEFAULT_TEST_PATHS: readonly string[] = [
  '/admin/login',
  '/api/v1/health',
  '/api/v1/users',
  '/blog/post?ref=1',
  '/products?sort=price',
  '/assets/logo.png',
];

export const DEFAULT_ROBOTS_TXT = [
  '# Default robots.txt example',
  'User-agent: *',
  'Allow: /',
  'Allow: /api/v1/health$',
  'Disallow: /admin/',
  'Disallow: /api/',
  'Disallow: /*?sort=',
  'Crawl-delay: 2',
  '',
  'User-agent: Googlebot',
  'Allow: /assets/',
  'Disallow: /admin/',
  'Disallow: /internal/',
  '',
  'User-agent: GPTBot',
  'Disallow: /',
  '',
  'Sitemap: https://example.com/sitemap.xml',
].join('\n');

export const DEFAULT_BUILDER_CONFIG: BuilderConfig = {
  groups: [
    {
      id: 'g-1',
      userAgents: ['*'],
      rules: [
        { id: 'r-1', type: 'allow', path: '/' },
        { id: 'r-2', type: 'allow', path: '/api/v1/health$' },
        { id: 'r-3', type: 'disallow', path: '/admin/' },
        { id: 'r-4', type: 'disallow', path: '/api/' },
        { id: 'r-5', type: 'disallow', path: '/*?sort=' },
      ],
      crawlDelay: '2',
    },
    {
      id: 'g-2',
      userAgents: ['Googlebot'],
      rules: [
        { id: 'r-6', type: 'allow', path: '/assets/' },
        { id: 'r-7', type: 'disallow', path: '/admin/' },
        { id: 'r-8', type: 'disallow', path: '/internal/' },
      ],
      crawlDelay: '',
    },
    {
      id: 'g-3',
      userAgents: ['GPTBot'],
      rules: [{ id: 'r-9', type: 'disallow', path: '/' }],
      crawlDelay: '',
    },
  ],
  sitemaps: ['https://example.com/sitemap.xml'],
};

const utf8Encoder = new TextEncoder();

export function getUtf8ByteLength(text: string): number {
  return utf8Encoder.encode(text).length;
}

function isUnreservedByte(byte: number): boolean {
  return (
    (byte >= 0x41 && byte <= 0x5a) || // A-Z
    (byte >= 0x61 && byte <= 0x7a) || // a-z
    (byte >= 0x30 && byte <= 0x39) || // 0-9
    byte === 0x2d || // -
    byte === 0x2e || // .
    byte === 0x5f || // _
    byte === 0x7e // ~
  );
}

/**
 * Normalizes percent-encoding per RFC 9309 §2.2.2:
 * - Uppercases hex digits of existing %XX escapes.
 * - Decodes percent-encoded unreserved ASCII characters (A-Z, a-z, 0-9, -, ., _, ~).
 * - Percent-encodes raw spaces and non-ASCII UTF-8 bytes as uppercase %XX.
 */
export function normalizePercentEncoding(value: string): string {
  const bytes: number[] = [];
  let i = 0;
  while (i < value.length) {
    if (
      value[i] === '%' &&
      i + 2 < value.length &&
      /^[0-9a-fA-F]{2}$/.test(value.slice(i + 1, i + 3))
    ) {
      const hex = value.slice(i + 1, i + 3).toUpperCase();
      const byteVal = parseInt(hex, 16);
      if (isUnreservedByte(byteVal)) {
        bytes.push(byteVal);
      } else {
        bytes.push(0x25, hex.charCodeAt(0), hex.charCodeAt(1));
      }
      i += 3;
      continue;
    }

    const codePoint = value.codePointAt(i);
    if (codePoint === undefined) {
      break;
    }
    const char = String.fromCodePoint(codePoint);
    if (codePoint === 0x20 || codePoint > 0x7f) {
      const encoded = utf8Encoder.encode(char);
      for (const b of encoded) {
        const hex = b.toString(16).toUpperCase().padStart(2, '0');
        bytes.push(0x25, hex.charCodeAt(0), hex.charCodeAt(1));
      }
    } else {
      bytes.push(codePoint);
    }
    i += char.length;
  }

  return String.fromCharCode(...bytes);
}

/**
 * Extracts and normalizes the request target path (+ query string) from either
 * a full http/https URL or a relative path. Strips URL fragments (#...).
 */
export function normalizeTestPath(rawInput: string): { ok: true; path: string } | { ok: false; error: PathMatchError } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'invalidPath' };
  }
  if (trimmed.length > MAX_PATH_LENGTH) {
    return { ok: false, error: 'pathTooLong' };
  }

  let pathWithQuery: string;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      pathWithQuery = parsed.pathname + parsed.search;
    } catch {
      return { ok: false, error: 'invalidPath' };
    }
  } else {
    const hashIndex = trimmed.indexOf('#');
    const withoutFragment = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed;
    if (!withoutFragment) {
      return { ok: false, error: 'invalidPath' };
    }
    pathWithQuery = withoutFragment.startsWith('/') ? withoutFragment : `/${withoutFragment}`;
  }

  return { ok: true, path: normalizePercentEncoding(pathWithQuery) };
}

/**
 * Deterministic iterative wildcard matcher for RFC 9309 patterns (no regex backtracking / ReDoS).
 * Supports `*` (matches 0+ characters) and trailing `$` (end-of-path anchor).
 * Note: RFC 9309 rules are prefix matches unless anchored with a trailing `$`.
 */
export function patternMatchesPath(normalizedPattern: string, normalizedPath: string): boolean {
  if (!normalizedPattern) return false;

  const anchored = normalizedPattern.endsWith('$');
  const pattern = anchored ? normalizedPattern.slice(0, -1) : normalizedPattern;

  let pIdx = 0;
  let sIdx = 0;
  let starIdx = -1;
  let matchIdx = 0;

  while (sIdx < normalizedPath.length) {
    if (pIdx < pattern.length && pattern[pIdx] === '*') {
      // Collapse consecutive wildcards.
      while (pIdx < pattern.length && pattern[pIdx] === '*') {
        pIdx += 1;
      }
      if (pIdx === pattern.length) {
        return true;
      }
      starIdx = pIdx;
      matchIdx = sIdx;
      continue;
    }

    if (pIdx < pattern.length && pattern[pIdx] === normalizedPath[sIdx]) {
      pIdx += 1;
      sIdx += 1;
      continue;
    }

    if (pIdx === pattern.length && !anchored) {
      return true;
    }

    if (starIdx !== -1) {
      matchIdx += 1;
      sIdx = matchIdx;
      pIdx = starIdx;
      continue;
    }

    return false;
  }

  while (pIdx < pattern.length && pattern[pIdx] === '*') {
    pIdx += 1;
  }

  return pIdx === pattern.length;
}

function stripComment(line: string): string {
  const idx = line.indexOf('#');
  return idx >= 0 ? line.slice(0, idx) : line;
}

function isValidSitemapUrl(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  try {
    const parsed = new URL(url);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

const VALID_USER_AGENT_RE = /^(?:\*|[A-Za-z0-9_-]+)$/;

export function parseRobotsTxt(raw: string): ParseResult {
  const cleaned = raw.startsWith('\uFEFF') ? raw.slice(1) : raw;
  const byteSize = getUtf8ByteLength(cleaned);
  if (byteSize > MAX_INPUT_BYTES) {
    return { ok: false, error: 'inputTooLarge' };
  }

  const lines = cleaned.split(/\r?\n/);
  if (lines.length > MAX_LINES) {
    return { ok: false, error: 'tooManyLines' };
  }

  const groups: RobotsGroup[] = [];
  const sitemaps: RobotsSitemap[] = [];
  const issues: LintIssue[] = [];

  if (byteSize > GOOGLE_SIZE_LIMIT_BYTES) {
    issues.push({
      line: 1,
      severity: 'warning',
      code: 'fileTooLarge',
      detail: String(byteSize),
    });
  }

  let currentGroup: RobotsGroup | null = null;
  let lastDirectiveWasUserAgent = false;
  let groupCounter = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const lineNum = i + 1;
    const rawLine = lines[i] ?? '';
    const content = stripComment(rawLine).trim();
    if (!content) {
      continue;
    }

    const colonIdx = content.indexOf(':');
    if (colonIdx === -1) {
      issues.push({
        line: lineNum,
        severity: 'error',
        code: 'missingColon',
        detail: content.slice(0, 60),
      });
      lastDirectiveWasUserAgent = false;
      continue;
    }

    const directive = content.slice(0, colonIdx).trim().toLowerCase();
    const value = content.slice(colonIdx + 1).trim();

    if (directive === 'user-agent') {
      if (!value) {
        issues.push({
          line: lineNum,
          severity: 'error',
          code: 'emptyUserAgent',
        });
        lastDirectiveWasUserAgent = false;
        continue;
      }

      if (!VALID_USER_AGENT_RE.test(value)) {
        issues.push({
          line: lineNum,
          severity: 'warning',
          code: 'invalidUserAgent',
          detail: value,
        });
      }

      if (currentGroup && lastDirectiveWasUserAgent) {
        currentGroup.userAgents.push(value);
      } else {
        groupCounter += 1;
        currentGroup = {
          id: `grp-${groupCounter}`,
          startLine: lineNum,
          userAgents: [value],
          rules: [],
          crawlDelay: null,
          crawlDelayLine: null,
        };
        groups.push(currentGroup);
      }
      lastDirectiveWasUserAgent = true;
      continue;
    }

    if (directive === 'sitemap') {
      if (!value) {
        issues.push({
          line: lineNum,
          severity: 'error',
          code: 'emptySitemap',
        });
      } else if (!isValidSitemapUrl(value)) {
        issues.push({
          line: lineNum,
          severity: 'error',
          code: 'relativeSitemap',
          detail: value,
        });
      }
      sitemaps.push({ line: lineNum, url: value });
      continue;
    }

    if (directive === 'allow' || directive === 'disallow') {
      lastDirectiveWasUserAgent = false;
      if (!currentGroup) {
        issues.push({
          line: lineNum,
          severity: 'error',
          code: 'orphanRule',
          detail: directive === 'allow' ? 'Allow' : 'Disallow',
        });
        continue;
      }

      if (value && !value.startsWith('/')) {
        issues.push({
          line: lineNum,
          severity: 'warning',
          code: 'missingLeadingSlash',
          detail: value,
        });
      }

      if (value.includes('$') && value.indexOf('$') < value.length - 1) {
        issues.push({
          line: lineNum,
          severity: 'info',
          code: 'trailingDollarQuirk',
          detail: value,
        });
      }

      currentGroup.rules.push({
        line: lineNum,
        type: directive,
        pattern: value,
        rawLine: rawLine.trim(),
      });
      continue;
    }

    if (directive === 'crawl-delay') {
      lastDirectiveWasUserAgent = false;
      if (!currentGroup) {
        issues.push({
          line: lineNum,
          severity: 'error',
          code: 'orphanRule',
          detail: 'Crawl-delay',
        });
        continue;
      }

      const parsedDelay = Number(value);
      if (!value || !Number.isFinite(parsedDelay) || parsedDelay < 0) {
        issues.push({
          line: lineNum,
          severity: 'error',
          code: 'invalidCrawlDelay',
          detail: value,
        });
      } else {
        currentGroup.crawlDelay = parsedDelay;
        currentGroup.crawlDelayLine = lineNum;
        issues.push({
          line: lineNum,
          severity: 'info',
          code: 'crawlDelayIgnored',
          detail: value,
        });
      }
      continue;
    }

    lastDirectiveWasUserAgent = false;

    if (directive === 'host') {
      issues.push({
        line: lineNum,
        severity: 'info',
        code: 'deprecatedHost',
        detail: value,
      });
      continue;
    }

    if (directive === 'clean-param' || directive === 'request-rate' || directive === 'visit-time') {
      issues.push({
        line: lineNum,
        severity: 'info',
        code: 'nonStandardDirective',
        detail: content.slice(0, colonIdx).trim(),
      });
      continue;
    }

    issues.push({
      line: lineNum,
      severity: 'warning',
      code: 'unknownDirective',
      detail: content.slice(0, colonIdx).trim(),
    });
  }

  // Group-level duplicate and conflict checks.
  for (const group of groups) {
    const allowLines = new Map<string, number>();
    const disallowLines = new Map<string, number>();

    for (const rule of group.rules) {
      const normalized = rule.pattern ? normalizePercentEncoding(rule.pattern) : '';
      if (!normalized) continue;

      if (rule.type === 'allow') {
        if (allowLines.has(normalized)) {
          issues.push({
            line: rule.line,
            severity: 'info',
            code: 'duplicateRule',
            detail: rule.pattern,
          });
        } else {
          allowLines.set(normalized, rule.line);
        }
        if (disallowLines.has(normalized)) {
          issues.push({
            line: rule.line,
            severity: 'warning',
            code: 'conflictingRule',
            detail: rule.pattern,
          });
        }
      } else {
        if (disallowLines.has(normalized)) {
          issues.push({
            line: rule.line,
            severity: 'info',
            code: 'duplicateRule',
            detail: rule.pattern,
          });
        } else {
          disallowLines.set(normalized, rule.line);
        }
        if (allowLines.has(normalized)) {
          issues.push({
            line: rule.line,
            severity: 'warning',
            code: 'conflictingRule',
            detail: rule.pattern,
          });
        }
      }
    }
  }

  issues.sort((a, b) => a.line - b.line);

  let ruleCount = 0;
  for (const group of groups) {
    ruleCount += group.rules.length;
  }

  let errorCount = 0;
  let warningCount = 0;
  let infoCount = 0;
  for (const issue of issues) {
    if (issue.severity === 'error') errorCount += 1;
    else if (issue.severity === 'warning') warningCount += 1;
    else infoCount += 1;
  }

  const lineCount = cleaned === '' ? 0 : lines.length;

  return {
    ok: true,
    groups,
    sitemaps,
    issues,
    stats: {
      groupCount: groups.length,
      ruleCount,
      sitemapCount: sitemaps.length,
      issueCount: issues.length,
      errorCount,
      warningCount,
      infoCount,
      byteSize,
      lineCount,
    },
  };
}

function extractProductToken(userAgent: string): string {
  const trimmed = userAgent.trim().toLowerCase();
  const slashIdx = trimmed.indexOf('/');
  const token = slashIdx >= 0 ? trimmed.slice(0, slashIdx) : trimmed;
  return token || '*';
}

/**
 * Selects matching RFC 9309 groups for a given crawler user-agent.
 * - Longest matching product token prefix wins (case-insensitive).
 * - Multiple groups sharing the winning token length are combined.
 * - Falls back to `*` groups if no specific product token matches.
 */
export function selectMatchingGroups(
  groups: readonly RobotsGroup[],
  targetUserAgent: string,
): { matchedGroups: RobotsGroup[]; matchedAgents: string[] } {
  const targetToken = extractProductToken(targetUserAgent);

  if (targetToken === '*') {
    const wildcardGroups = groups.filter((g) => g.userAgents.some((ua) => ua.trim() === '*'));
    return {
      matchedGroups: wildcardGroups,
      matchedAgents: wildcardGroups.length > 0 ? ['*'] : [],
    };
  }

  let bestLength = 0;
  const matchedSpecific: RobotsGroup[] = [];
  const matchedAgentSet = new Set<string>();

  for (const group of groups) {
    let groupBestLen = 0;
    const groupMatchedAgents: string[] = [];

    for (const ua of group.userAgents) {
      const token = ua.trim().toLowerCase();
      if (!token || token === '*') continue;
      if (targetToken === token || targetToken.startsWith(token)) {
        if (token.length > groupBestLen) {
          groupBestLen = token.length;
          groupMatchedAgents.length = 0;
          groupMatchedAgents.push(ua.trim());
        } else if (token.length === groupBestLen) {
          groupMatchedAgents.push(ua.trim());
        }
      }
    }

    if (groupBestLen > 0) {
      if (groupBestLen > bestLength) {
        bestLength = groupBestLen;
        matchedSpecific.length = 0;
        matchedSpecific.push(group);
        matchedAgentSet.clear();
        for (const a of groupMatchedAgents) matchedAgentSet.add(a);
      } else if (groupBestLen === bestLength) {
        matchedSpecific.push(group);
        for (const a of groupMatchedAgents) matchedAgentSet.add(a);
      }
    }
  }

  if (matchedSpecific.length > 0) {
    return {
      matchedGroups: matchedSpecific,
      matchedAgents: Array.from(matchedAgentSet),
    };
  }

  const wildcardGroups = groups.filter((g) => g.userAgents.some((ua) => ua.trim() === '*'));
  return {
    matchedGroups: wildcardGroups,
    matchedAgents: wildcardGroups.length > 0 ? ['*'] : [],
  };
}

/**
 * Evaluates a URL or path against parsed RFC 9309 groups for a specific User-agent.
 */
export function matchPath(
  groups: readonly RobotsGroup[],
  rawPath: string,
  userAgent: string,
): PathMatchResult {
  const normalized = normalizeTestPath(rawPath);
  if (!normalized.ok) {
    return normalized;
  }

  const ua = userAgent.trim() || '*';
  const { matchedGroups, matchedAgents } = selectMatchingGroups(groups, ua);

  if (matchedGroups.length === 0) {
    return {
      ok: true,
      input: rawPath.trim(),
      normalizedPath: normalized.path,
      userAgent: ua,
      matchedGroupAgents: [],
      verdict: 'allowed',
      reason: 'noMatchingGroup',
      winningRule: null,
      matchLength: 0,
      tieBrokenByAllow: false,
      candidates: [],
    };
  }

  const candidates: MatchCandidate[] = [];
  let hasEmptyDisallow = false;

  for (const group of matchedGroups) {
    for (const rule of group.rules) {
      if (!rule.pattern) {
        if (rule.type === 'disallow') {
          hasEmptyDisallow = true;
        }
        continue;
      }

      const normPattern = normalizePercentEncoding(rule.pattern);
      if (patternMatchesPath(normPattern, normalized.path)) {
        const matchLength = getUtf8ByteLength(normPattern);
        candidates.push({ rule, matchLength });
      }
    }
  }

  if (candidates.length === 0) {
    return {
      ok: true,
      input: rawPath.trim(),
      normalizedPath: normalized.path,
      userAgent: ua,
      matchedGroupAgents: matchedAgents,
      verdict: 'allowed',
      reason: hasEmptyDisallow ? 'emptyDisallow' : 'noMatchingRule',
      winningRule: null,
      matchLength: 0,
      tieBrokenByAllow: false,
      candidates: [],
    };
  }

  candidates.sort((a, b) => {
    if (b.matchLength !== a.matchLength) return b.matchLength - a.matchLength;
    if (a.rule.type !== b.rule.type) return a.rule.type === 'allow' ? -1 : 1;
    return a.rule.line - b.rule.line;
  });

  const winner = candidates[0]!;
  const tieBrokenByAllow =
    winner.rule.type === 'allow' &&
    candidates.some(
      (c) => c.matchLength === winner.matchLength && c.rule.type === 'disallow',
    );

  return {
    ok: true,
    input: rawPath.trim(),
    normalizedPath: normalized.path,
    userAgent: ua,
    matchedGroupAgents: matchedAgents,
    verdict: winner.rule.type === 'allow' ? 'allowed' : 'disallowed',
    reason: tieBrokenByAllow ? 'tieBreakAllow' : 'matchedRule',
    winningRule: winner.rule,
    matchLength: winner.matchLength,
    tieBrokenByAllow,
    candidates,
  };
}

/**
 * Evaluates a batch of paths (one per line) across multiple crawlers.
 */
export function evaluateMatrix(
  groups: readonly RobotsGroup[],
  paths: readonly string[],
  bots: readonly string[] = MATRIX_BOTS,
): MatrixRow[] {
  const rows: MatrixRow[] = [];
  const cleanedPaths = paths
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
    .slice(0, MAX_TEST_PATHS);

  for (const rawPath of cleanedPaths) {
    const norm = normalizeTestPath(rawPath);
    if (!norm.ok) continue;

    const cells: MatrixCell[] = [];
    for (const bot of bots) {
      const res = matchPath(groups, rawPath, bot);
      if (!res.ok) {
        cells.push({
          bot,
          verdict: 'allowed',
          line: null,
          matchLength: 0,
          ruleType: null,
          pattern: null,
          tieBrokenByAllow: false,
        });
        continue;
      }
      cells.push({
        bot,
        verdict: res.verdict,
        line: res.winningRule ? res.winningRule.line : null,
        matchLength: res.matchLength,
        ruleType: res.winningRule ? res.winningRule.type : null,
        pattern: res.winningRule ? res.winningRule.pattern : null,
        tieBrokenByAllow: res.tieBrokenByAllow,
      });
    }

    rows.push({
      input: rawPath,
      normalizedPath: norm.path,
      cells,
    });
  }

  return rows;
}

/**
 * Serializes a BuilderConfig into clean, RFC 9309 compliant robots.txt text.
 */
export function generateRobotsTxt(config: BuilderConfig): string {
  const blocks: string[] = [];

  for (const group of config.groups) {
    const agents = group.userAgents.map((a) => a.trim()).filter(Boolean);
    if (agents.length === 0) continue;

    const lines: string[] = [];
    for (const agent of agents) {
      lines.push(`User-agent: ${agent}`);
    }

    for (const rule of group.rules) {
      const directive = rule.type === 'allow' ? 'Allow' : 'Disallow';
      const path = rule.path.trim();
      if (!path && rule.type === 'allow') continue;
      lines.push(path ? `${directive}: ${path}` : `${directive}:`);
    }

    const delay = group.crawlDelay.trim();
    if (delay) {
      lines.push(`Crawl-delay: ${delay}`);
    }

    blocks.push(lines.join('\n'));
  }

  const sitemaps = config.sitemaps.map((s) => s.trim()).filter(Boolean);
  if (sitemaps.length > 0) {
    blocks.push(sitemaps.map((s) => `Sitemap: ${s}`).join('\n'));
  }

  return blocks.join('\n\n');
}

/**
 * Hydrates a BuilderConfig from parsed robots.txt groups and sitemaps.
 */
export function configFromParsed(
  groups: readonly RobotsGroup[],
  sitemaps: readonly RobotsSitemap[],
): BuilderConfig {
  return {
    groups: groups.map((g, gIdx) => ({
      id: `g-${gIdx + 1}`,
      userAgents: [...g.userAgents],
      rules: g.rules.map((r, rIdx) => ({
        id: `r-${gIdx + 1}-${rIdx + 1}`,
        type: r.type,
        path: r.pattern,
      })),
      crawlDelay: g.crawlDelay !== null ? String(g.crawlDelay) : '',
    })),
    sitemaps: sitemaps.map((s) => s.url).filter(Boolean),
  };
}

export function getPresetConfig(preset: PresetId): BuilderConfig {
  switch (preset) {
    case 'standard':
      return {
        groups: [
          {
            id: 'std-1',
            userAgents: ['*'],
            rules: [{ id: 'std-r1', type: 'allow', path: '/' }],
            crawlDelay: '',
          },
        ],
        sitemaps: ['https://example.com/sitemap.xml'],
      };
    case 'blockAi':
      return {
        groups: [
          {
            id: 'ai-1',
            userAgents: ['*'],
            rules: [
              { id: 'ai-r1', type: 'allow', path: '/' },
              { id: 'ai-r2', type: 'disallow', path: '/admin/' },
            ],
            crawlDelay: '',
          },
          {
            id: 'ai-2',
            userAgents: ['GPTBot', 'ClaudeBot', 'CCBot', 'PerplexityBot'],
            rules: [{ id: 'ai-r3', type: 'disallow', path: '/' }],
            crawlDelay: '',
          },
        ],
        sitemaps: ['https://example.com/sitemap.xml'],
      };
    case 'staging':
      return {
        groups: [
          {
            id: 'stg-1',
            userAgents: ['*'],
            rules: [{ id: 'stg-r1', type: 'disallow', path: '/' }],
            crawlDelay: '',
          },
        ],
        sitemaps: [],
      };
    case 'wordpressSaas':
      return {
        groups: [
          {
            id: 'wp-1',
            userAgents: ['*'],
            rules: [
              { id: 'wp-r1', type: 'allow', path: '/wp-admin/admin-ajax.php' },
              { id: 'wp-r2', type: 'disallow', path: '/wp-admin/' },
              { id: 'wp-r3', type: 'disallow', path: '/admin/' },
              { id: 'wp-r4', type: 'disallow', path: '/api/private/' },
              { id: 'wp-r5', type: 'disallow', path: '/search' },
              { id: 'wp-r6', type: 'disallow', path: '/*?s=' },
            ],
            crawlDelay: '',
          },
        ],
        sitemaps: ['https://example.com/sitemap_index.xml'],
      };
    case 'ecommerce':
      return {
        groups: [
          {
            id: 'ec-1',
            userAgents: ['*'],
            rules: [
              { id: 'ec-r1', type: 'allow', path: '/products/' },
              { id: 'ec-r2', type: 'allow', path: '/categories/' },
              { id: 'ec-r3', type: 'disallow', path: '/cart/' },
              { id: 'ec-r4', type: 'disallow', path: '/checkout/' },
              { id: 'ec-r5', type: 'disallow', path: '/account/' },
              { id: 'ec-r6', type: 'disallow', path: '/*?sort=' },
              { id: 'ec-r7', type: 'disallow', path: '/*?filter=' },
              { id: 'ec-r8', type: 'disallow', path: '/*?sessionid=' },
            ],
            crawlDelay: '2',
          },
        ],
        sitemaps: ['https://example.com/sitemap.xml'],
      };
  }
}
