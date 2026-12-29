export type Platform = 'cloudflare' | 'netlify' | 'htaccess' | 'nginx';
export type StatusCode = 301 | 302 | 307 | 308 | 410;

export type RedirectRule = {
  line: number;
  source: string;
  destination: string;
  status: StatusCode;
};

export type IssueKind =
  | 'loop'
  | 'chain'
  | 'duplicate'
  | 'unsafe-protocol'
  | 'invalid-line'
  | 'invalid-source'
  | 'invalid-destination'
  | 'invalid-status'
  | 'newline-injection';

export type IssueSeverity = 'error' | 'warning';

export type RedirectIssue = {
  kind: IssueKind;
  severity: IssueSeverity;
  line: number;
  source?: string;
  destination?: string;
  detail?: string;
  path?: string[];
};

export type GenerateOptions = {
  platform: Platform;
  defaultStatus: StatusCode;
  netlifyForce?: boolean;
  forceHttps?: boolean;
  preserveQuery?: boolean;
  wildcardTrailingSlash?: boolean;
};

export type RedirectResult = {
  rules: RedirectRule[];
  activeRules: RedirectRule[];
  issues: RedirectIssue[];
  output: string;
  fileName: string;
  mimeType: string;
  ruleCount: number;
  skippedCount: number;
  errorCount: number;
  warningCount: number;
};

export type GenerateError =
  | 'input-limit'
  | 'too-many-rules'
  | 'invalid-status'
  | 'newline-injection';

export type GenerateResponse =
  | { ok: true; data: RedirectResult }
  | { ok: false; error: GenerateError };

export const MAX_INPUT_CHARS = 500_000;
export const MAX_RULES = 2_000;

export const STATUS_CODES: readonly StatusCode[] = [301, 302, 307, 308, 410];
export const PLATFORMS: readonly Platform[] = ['cloudflare', 'netlify', 'htaccess', 'nginx'];

export const DEFAULT_SAMPLE = [
  '/old-blog -> /blog',
  '/about.html -> /about',
  '/services/legacy -> /services',
  '/pricing-old, /pricing',
].join('\n');

const PLATFORM_FILES: Record<Platform, { fileName: string; mimeType: string }> = {
  cloudflare: { fileName: '_redirects', mimeType: 'text/plain' },
  netlify: { fileName: '_redirects', mimeType: 'text/plain' },
  htaccess: { fileName: '.htaccess', mimeType: 'text/plain' },
  nginx: { fileName: 'redirects.conf', mimeType: 'text/plain' },
};

const UNSAFE_PROTOCOL_RE = /^(?:javascript|data|vbscript|file|blob):/i;
const CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/;
const NEWLINE_OR_NULL_RE = /[\r\n\0]/;
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;
// A host typed without a scheme would otherwise become the path "/www.example.com".
const BARE_HOST_RE = /^www\./i;

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isValidStatus(value: number): value is StatusCode {
  return (STATUS_CODES as readonly number[]).includes(value);
}

function stripControlsAndSpaces(value: string): string {
  return value.replace(/[\x00-\x20\x7f]/g, '');
}

function hasUnsafeProtocol(raw: string): boolean {
  const compact = stripControlsAndSpaces(raw);
  return UNSAFE_PROTOCOL_RE.test(compact);
}

function parseStatusToken(token: string): StatusCode | null {
  if (!/^\d{3}$/.test(token)) return null;
  const num = Number(token);
  return isValidStatus(num) ? num : null;
}

function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

// "/new 302" after a comma or tab is a destination followed by its status code.
function splitTrailingStatus(parts: string[]): string[] {
  const match = parts.length === 2 ? /^(\S+)\s+(\d{3})$/.exec(parts[1]) : null;
  return match ? [parts[0], match[1], match[2]] : parts;
}

function splitTokens(rawLine: string): string[] {
  if (rawLine.includes('->') || rawLine.includes('→')) {
    const arrowParts = rawLine.split(/->|→/).map((part) => part.trim());
    if (arrowParts.length === 2) {
      const source = arrowParts[0];
      const rhs = arrowParts[1];
      if (!rhs) return [source];
      const rhsParts = rhs.split(/\s+/).filter(Boolean);
      return [source, ...rhsParts];
    }
    return arrowParts.filter(Boolean);
  }

  if (rawLine.includes('\t')) {
    return splitTrailingStatus(
      rawLine
        .split('\t')
        .map((part) => part.trim())
        .filter((part, idx, arr) => part !== '' || idx < arr.length - 1),
    );
  }

  if (rawLine.includes(',')) {
    return splitTrailingStatus(splitCsvLine(rawLine).filter(Boolean));
  }

  return rawLine.split(/\s+/).filter(Boolean);
}

function normalizeSource(raw: string): { ok: true; value: string } | { ok: false; kind: IssueKind } {
  if (NEWLINE_OR_NULL_RE.test(raw)) {
    return { ok: false, kind: 'newline-injection' };
  }
  const trimmed = raw.trim();
  if (!trimmed || CONTROL_CHAR_RE.test(trimmed) || /\s/.test(trimmed)) {
    return { ok: false, kind: 'invalid-source' };
  }
  if (hasUnsafeProtocol(trimmed) || SCHEME_RE.test(trimmed)) {
    return { ok: false, kind: 'invalid-source' };
  }
  if (trimmed.startsWith('//') || BARE_HOST_RE.test(trimmed)) {
    return { ok: false, kind: 'invalid-source' };
  }
  // None of the four rule formats written here can match a query string or fragment
  // as part of the old path, so such a rule would never fire.
  if (/[?#]/.test(trimmed)) {
    return { ok: false, kind: 'invalid-source' };
  }
  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return { ok: true, value: normalized };
}

function normalizeDestination(
  raw: string,
): { ok: true; value: string } | { ok: false; kind: IssueKind } {
  if (NEWLINE_OR_NULL_RE.test(raw)) {
    return { ok: false, kind: 'newline-injection' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, kind: 'invalid-destination' };
  }
  if (hasUnsafeProtocol(trimmed)) {
    return { ok: false, kind: 'unsafe-protocol' };
  }
  if (CONTROL_CHAR_RE.test(trimmed) || /\s/.test(trimmed)) {
    return { ok: false, kind: 'invalid-destination' };
  }
  if (trimmed.startsWith('//') || BARE_HOST_RE.test(trimmed)) {
    return { ok: false, kind: 'invalid-destination' };
  }
  if (SCHEME_RE.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { ok: false, kind: 'invalid-destination' };
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, kind: 'unsafe-protocol' };
    }
    return { ok: true, value: trimmed };
  }
  return { ok: true, value: trimmed.startsWith('/') ? trimmed : `/${trimmed}` };
}

function canonicalPathKey(path: string, ignoreTrailingSlash: boolean): string {
  if (!ignoreTrailingSlash || path === '/' || SCHEME_RE.test(path)) {
    return path;
  }
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
}

// Rules match the path only, so a destination's query or fragment does not stop a
// redirect from matching again.
function destinationKey(destination: string, ignoreTrailingSlash: boolean): string {
  const path = isExternalUrl(destination) ? destination : destination.replace(/[?#].*$/, '');
  return canonicalPathKey(path, ignoreTrailingSlash);
}

function isExternalUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

function stripTrailingSlash(path: string): string {
  if (path === '/' || !path.endsWith('/')) return path;
  return path.slice(0, -1);
}

function expandTrailingSlashSources(source: string): string[] {
  if (source === '/') return ['/'];
  const base = stripTrailingSlash(source);
  return [base, `${base}/`];
}

// The request query goes before the fragment, because nothing after '#' reaches the server.
function sanitizeNginxDestination(dest: string, preserveQuery: boolean): string {
  const needsQuotes = /[;{}']/.test(dest) || dest.includes(' ');
  const hash = dest.indexOf('#');
  const beforeHash = hash === -1 ? dest : dest.slice(0, hash);
  const fromHash = hash === -1 ? '' : dest.slice(hash);
  const suffix = preserveQuery && !beforeHash.includes('?') ? '$is_args$args' : '';
  const full = `${beforeHash}${suffix}${fromHash}`;
  return needsQuotes ? `"${full.replace(/"/g, '\\"')}"` : full;
}

// Nginx requires quotes around a URI or regex that contains braces or a semicolon.
function quoteNginxPattern(value: string): string {
  return /[;{}]/.test(value) ? `"${value.replace(/"/g, '\\"')}"` : value;
}

// Apache appends the request query to the end of the substitution, so with a fragment it would
// land after the '#'. Writing %{QUERY_STRING} ahead of the '#' keeps the query where the server can
// read it. The RewriteCond covers only the rule after it, so the second rule handles requests with
// no query. With no '?' in the destination, Apache passes the query through even with preserve
// off, so both settings use these rules. With preserve off and a '?' in the destination, Apache
// drops the query, so one rule is enough. Without NE, mod_rewrite escapes '#' to %23, and the
// redirect returns 404.
function htaccessFragmentRules(
  pattern: string,
  status: StatusCode,
  destination: string,
  preserveQuery: boolean,
): string[] {
  const hash = destination.indexOf('#');
  const beforeHash = destination.slice(0, hash);
  const fragment = destination.slice(hash);
  const flags = `R=${status},L,NE`;

  if (beforeHash.includes('?') && !preserveQuery) {
    return [`RewriteRule ${pattern} ${destination} [${flags}]`];
  }

  let separator = '?';
  if (beforeHash.includes('?')) separator = /[?&]$/.test(beforeHash) ? '' : '&';
  return [
    'RewriteCond %{QUERY_STRING} .',
    `RewriteRule ${pattern} ${beforeHash}${separator}%{QUERY_STRING}${fragment} [${flags}]`,
    `RewriteRule ${pattern} ${destination} [${flags}]`,
  ];
}

function formatHtaccess(rules: RedirectRule[], options: GenerateOptions): string {
  const lines: string[] = ['RewriteEngine On'];

  if (options.forceHttps) {
    lines.push(
      '',
      '# Force HTTPS',
      'RewriteCond %{HTTPS} !=on',
      'RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]',
    );
  }

  if (rules.length > 0) {
    lines.push('');
  }

  for (const rule of rules) {
    const rawPath = rule.source === '/' ? '' : rule.source.slice(1);
    let pattern: string;
    if (options.wildcardTrailingSlash && rawPath.length > 0) {
      const base = rawPath.endsWith('/') ? rawPath.slice(0, -1) : rawPath;
      pattern = base ? `^${escapeRegex(base)}/?$` : '^$';
    } else {
      pattern = rawPath ? `^${escapeRegex(rawPath)}$` : '^$';
    }

    if (rule.status === 410) {
      lines.push(`RewriteRule ${pattern} - [G,L]`);
      continue;
    }

    if (rule.destination.includes('#')) {
      const preserve = Boolean(options.preserveQuery);
      lines.push(...htaccessFragmentRules(pattern, rule.status, rule.destination, preserve));
      continue;
    }

    const flags = [`R=${rule.status}`, 'L'];
    if (options.preserveQuery) flags.push('QSA');
    lines.push(`RewriteRule ${pattern} ${rule.destination} [${flags.join(',')}]`);
  }

  return lines.join('\n');
}

function formatCloudflareOrNetlify(
  rules: RedirectRule[],
  options: GenerateOptions,
): string {
  const isNetlify = options.platform === 'netlify';
  const lines: string[] = [];
  const emitted = new Set<string>();
  let has410 = false;

  for (const rule of rules) {
    const sources = options.wildcardTrailingSlash
      ? expandTrailingSlashSources(rule.source)
      : [rule.source];

    for (const src of sources) {
      if (emitted.has(src)) continue;
      emitted.add(src);

      if (rule.status === 410) {
        has410 = true;
        if (isNetlify) {
          const suffix = options.netlifyForce ? '!' : '';
          lines.push(`${src} / 410${suffix}`);
        } else {
          lines.push(
            `# 410 Gone (not supported in Cloudflare Pages _redirects; use a Pages Function/Worker): ${src}`,
          );
        }
        continue;
      }

      const suffix = isNetlify && options.netlifyForce ? '!' : '';
      lines.push(`${src} ${rule.destination} ${rule.status}${suffix}`);
    }
  }

  if (isNetlify && has410) {
    lines.unshift('# Replace / on 410 rules with your custom 410 page path if needed');
  }

  return lines.join('\n');
}

function formatNginx(rules: RedirectRule[], options: GenerateOptions): string {
  const lines: string[] = [];

  for (const rule of rules) {
    if (options.wildcardTrailingSlash && rule.source !== '/') {
      const base = stripTrailingSlash(rule.source);
      const pattern = quoteNginxPattern(`^${escapeRegex(base)}/?$`);

      if (rule.status === 410) {
        lines.push(`location ~ ${pattern} { return 410; }`);
        continue;
      }

      // rewrite appends the request query to the end of its replacement, which would put it after
      // a fragment. Destinations with a fragment use return, which places the query before '#'.
      if ((rule.status === 301 || rule.status === 302) && !rule.destination.includes('#')) {
        const keyword = rule.status === 301 ? 'permanent' : 'redirect';
        const needsDropQuery = !options.preserveQuery && !rule.destination.includes('?');
        const dest = needsDropQuery ? `${rule.destination}?` : rule.destination;
        const safeDest = /[;{}']/.test(dest) ? `"${dest.replace(/"/g, '\\"')}"` : dest;
        lines.push(`rewrite ${pattern} ${safeDest} ${keyword};`);
      } else {
        const dest = sanitizeNginxDestination(rule.destination, Boolean(options.preserveQuery));
        lines.push(`location ~ ${pattern} { return ${rule.status} ${dest}; }`);
      }
      continue;
    }

    if (rule.status === 410) {
      lines.push(`location = ${quoteNginxPattern(rule.source)} { return 410; }`);
      continue;
    }

    const dest = sanitizeNginxDestination(rule.destination, Boolean(options.preserveQuery));
    lines.push(`location = ${quoteNginxPattern(rule.source)} { return ${rule.status} ${dest}; }`);
  }

  return lines.join('\n');
}

export function formatRules(
  rules: RedirectRule[],
  options: GenerateOptions,
): { ok: true; output: string } | { ok: false; error: GenerateError } {
  if (!isValidStatus(options.defaultStatus)) {
    return { ok: false, error: 'invalid-status' };
  }

  for (const rule of rules) {
    if (!isValidStatus(rule.status)) {
      return { ok: false, error: 'invalid-status' };
    }
    if (
      NEWLINE_OR_NULL_RE.test(rule.source) ||
      NEWLINE_OR_NULL_RE.test(rule.destination)
    ) {
      return { ok: false, error: 'newline-injection' };
    }
  }

  if (options.platform === 'htaccess') {
    return { ok: true, output: formatHtaccess(rules, options) };
  }
  if (options.platform === 'nginx') {
    return { ok: true, output: formatNginx(rules, options) };
  }
  return { ok: true, output: formatCloudflareOrNetlify(rules, options) };
}

export function generateRedirects(
  input: string,
  options: GenerateOptions,
): GenerateResponse {
  if (!isValidStatus(options.defaultStatus)) {
    return { ok: false, error: 'invalid-status' };
  }

  if (input.length > MAX_INPUT_CHARS) {
    return { ok: false, error: 'input-limit' };
  }

  const rawLines = input.split(/\r?\n/);
  const contentLines = rawLines.filter((line) => {
    const trimmed = line.trim();
    return trimmed.length > 0 && !trimmed.startsWith('#');
  });

  if (contentLines.length > MAX_RULES) {
    return { ok: false, error: 'too-many-rules' };
  }

  const issues: RedirectIssue[] = [];
  const parsedRules: RedirectRule[] = [];
  const seenSources = new Map<string, number>();
  const ignoreSlash = Boolean(options.wildcardTrailingSlash);

  for (let i = 0; i < rawLines.length; i += 1) {
    const lineNum = i + 1;
    const rawLine = rawLines[i];
    if (rawLine.includes('\0')) {
      issues.push({
        kind: 'newline-injection',
        severity: 'error',
        line: lineNum,
        detail: rawLine.slice(0, 60),
      });
      continue;
    }

    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const tokens = splitTokens(trimmed);
    if (tokens.length === 0) continue;

    if (tokens.length === 1) {
      if (options.defaultStatus !== 410) {
        issues.push({
          kind: 'invalid-line',
          severity: 'error',
          line: lineNum,
          detail: trimmed,
        });
        continue;
      }
      const src = normalizeSource(tokens[0]);
      if (!src.ok) {
        issues.push({
          kind: src.kind,
          severity: 'error',
          line: lineNum,
          source: tokens[0],
        });
        continue;
      }
      const key = canonicalPathKey(src.value, ignoreSlash);
      if (seenSources.has(key)) {
        issues.push({
          kind: 'duplicate',
          severity: 'warning',
          line: lineNum,
          source: src.value,
          detail: String(seenSources.get(key)),
        });
        continue;
      }
      seenSources.set(key, lineNum);
      parsedRules.push({ line: lineNum, source: src.value, destination: '', status: 410 });
      continue;
    }

    if (tokens.length > 3) {
      issues.push({
        kind: 'invalid-line',
        severity: 'error',
        line: lineNum,
        detail: trimmed,
      });
      continue;
    }

    const src = normalizeSource(tokens[0]);
    if (!src.ok) {
      issues.push({
        kind: src.kind,
        severity: 'error',
        line: lineNum,
        source: tokens[0],
      });
      continue;
    }

    let status: StatusCode = options.defaultStatus;
    let rawDest = tokens[1];

    if (tokens.length === 3) {
      const explicit = parseStatusToken(tokens[2]);
      if (!explicit) {
        issues.push({
          kind: 'invalid-status',
          severity: 'error',
          line: lineNum,
          source: src.value,
          detail: tokens[2],
        });
        continue;
      }
      status = explicit;
    } else {
      const maybeStatus = parseStatusToken(tokens[1]);
      if (maybeStatus === 410) {
        status = 410;
        rawDest = '';
      }
    }

    let destination = '';
    if (status === 410) {
      destination = '';
    } else {
      const dest = normalizeDestination(rawDest);
      if (!dest.ok) {
        issues.push({
          kind: dest.kind,
          severity: 'error',
          line: lineNum,
          source: src.value,
          destination: rawDest,
        });
        continue;
      }
      destination = dest.value;
    }

    const key = canonicalPathKey(src.value, ignoreSlash);
    if (seenSources.has(key)) {
      issues.push({
        kind: 'duplicate',
        severity: 'warning',
        line: lineNum,
        source: src.value,
        destination,
        detail: String(seenSources.get(key)),
      });
      continue;
    }
    seenSources.set(key, lineNum);

    parsedRules.push({
      line: lineNum,
      source: src.value,
      destination,
      status,
    });
  }

  // Build adjacency map for loop and chain detection (only non-410, internal destinations)
  const ruleByKey = new Map<string, RedirectRule>();
  for (const rule of parsedRules) {
    if (rule.status !== 410) {
      ruleByKey.set(canonicalPathKey(rule.source, ignoreSlash), rule);
    }
  }

  const loopLines = new Set<number>();
  const reportedLoops = new Set<string>();

  // Detect self-loops and multi-step cycles
  for (const rule of parsedRules) {
    if (rule.status === 410 || isExternalUrl(rule.destination)) continue;

    const startKey = canonicalPathKey(rule.source, ignoreSlash);
    const destKey = destinationKey(rule.destination, ignoreSlash);

    if (startKey === destKey) {
      loopLines.add(rule.line);
      const sig = `${startKey}->${startKey}`;
      if (!reportedLoops.has(sig)) {
        reportedLoops.add(sig);
        issues.push({
          kind: 'loop',
          severity: 'error',
          line: rule.line,
          source: rule.source,
          destination: rule.destination,
          path: [rule.source, rule.destination],
        });
      }
      continue;
    }

    // Walk forward to see if we revisit startKey or enter a cycle
    const visitedKeys = new Map<string, number>([[startKey, 0]]);
    const path: string[] = [rule.source];
    let currentKey = destKey;
    let currentLabel = rule.destination;
    let steps = 0;

    while (steps < MAX_RULES) {
      steps += 1;
      if (visitedKeys.has(currentKey)) {
        const cycleStart = visitedKeys.get(currentKey)!;
        const cyclePath = [...path.slice(cycleStart), currentLabel];
        const canonicalCycle = cyclePath
          .slice(0, -1)
          .map((p) => destinationKey(p, ignoreSlash))
          .sort()
          .join('|');
        loopLines.add(rule.line);
        if (!reportedLoops.has(canonicalCycle)) {
          reportedLoops.add(canonicalCycle);
          issues.push({
            kind: 'loop',
            severity: 'error',
            line: rule.line,
            source: rule.source,
            destination: rule.destination,
            path: cyclePath,
          });
        }
        break;
      }

      const nextRule = ruleByKey.get(currentKey);
      if (!nextRule || isExternalUrl(nextRule.destination)) break;

      visitedKeys.set(currentKey, path.length);
      path.push(currentLabel);
      currentKey = destinationKey(nextRule.destination, ignoreSlash);
      currentLabel = nextRule.destination;
    }
  }

  // Detect redirect chains (A -> B, B -> C) for rules that are not part of a loop
  for (const rule of parsedRules) {
    if (rule.status === 410 || isExternalUrl(rule.destination) || loopLines.has(rule.line)) {
      continue;
    }

    const startKey = canonicalPathKey(rule.source, ignoreSlash);
    const nextKey = destinationKey(rule.destination, ignoreSlash);
    const nextRule = ruleByKey.get(nextKey);
    if (!nextRule || loopLines.has(nextRule.line)) continue;

    const chain: string[] = [rule.source, rule.destination];
    const visited = new Set<string>([startKey, nextKey]);
    let cursor: RedirectRule | undefined = nextRule;

    while (cursor && chain.length <= 20) {
      chain.push(cursor.destination);
      if (isExternalUrl(cursor.destination)) break;
      const followingKey = destinationKey(cursor.destination, ignoreSlash);
      if (visited.has(followingKey)) break;
      visited.add(followingKey);
      cursor = ruleByKey.get(followingKey);
    }

    issues.push({
      kind: 'chain',
      severity: 'warning',
      line: rule.line,
      source: rule.source,
      destination: rule.destination,
      path: chain,
    });
  }

  // Exclude loop rules from active executable output so broken infinite loops aren't deployed
  const activeRules = parsedRules.filter((rule) => !loopLines.has(rule.line));

  const formatted = formatRules(activeRules, options);
  if (!formatted.ok) {
    return formatted;
  }

  const skippedLoopLines = parsedRules
    .filter((rule) => loopLines.has(rule.line))
    .map((rule) => `# Skipped redirect loop (line ${rule.line}): ${rule.source} -> ${rule.destination}`);

  const outputParts: string[] = [];
  if (skippedLoopLines.length > 0) {
    outputParts.push(skippedLoopLines.join('\n'));
  }
  if (formatted.output) {
    outputParts.push(formatted.output);
  }

  const fileMeta = PLATFORM_FILES[options.platform];
  const errorCount = issues.filter((issue) => issue.severity === 'error').length;
  const warningCount = issues.filter((issue) => issue.severity === 'warning').length;

  return {
    ok: true,
    data: {
      rules: parsedRules,
      activeRules,
      issues,
      output: outputParts.join('\n\n'),
      fileName: fileMeta.fileName,
      mimeType: fileMeta.mimeType,
      ruleCount: activeRules.length,
      skippedCount: parsedRules.length - activeRules.length,
      errorCount,
      warningCount,
    },
  };
}
