export type SortOrder = 'original' | 'alpha' | 'domain';
export type OutputFormat = 'lines' | 'comma' | 'semicolon' | 'json' | 'csv';
export type EmailType = 'standard' | 'role' | 'disposable';

export type ExtractOptions = {
  dedupe: boolean;
  caseSensitiveLocal: boolean;
  lowercase: boolean;
  decodeObfuscated: boolean;
  excludeRole: boolean;
  excludeDisposable: boolean;
  includeDomains: string;
  excludeDomains: string;
  sortOrder: SortOrder;
};

export type ExtractedEmail = {
  email: string;
  localPart: string;
  domain: string;
  occurrences: number;
  type: EmailType;
  obfuscated: boolean;
};

export type DomainStat = {
  domain: string;
  uniqueCount: number;
  totalOccurrences: number;
};

export type ExtractStats = {
  totalFound: number;
  uniqueEmails: number;
  duplicatesRemoved: number;
  uniqueDomains: number;
  roleCount: number;
  disposableCount: number;
  obfuscatedDecoded: number;
  excludedCount: number;
};

export type ExtractErrorCode = 'INPUT_TOO_LARGE';

export type ExtractOutcome =
  | {
      ok: true;
      emails: ExtractedEmail[];
      domains: DomainStat[];
      stats: ExtractStats;
    }
  | {
      ok: false;
      error: ExtractErrorCode;
    };

export const MAX_INPUT_LENGTH = 500_000;
export const MAX_FILE_BYTES = 2_000_000;

export const DEFAULT_OPTIONS: ExtractOptions = {
  dedupe: true,
  caseSensitiveLocal: false,
  lowercase: true,
  decodeObfuscated: true,
  excludeRole: false,
  excludeDisposable: false,
  includeDomains: '',
  excludeDomains: '',
  sortOrder: 'original',
};

export const SAMPLE_TEXT = [
  'From: Ada Lovelace <Ada@Example.com>',
  'Cc: "Sales Team" <sales@example.com>, ada@example.com',
  'Reply note: reach Grace via mailto:grace.hopper@acme.org?subject=Launch',
  'System alerts come from noreply@acme.org (do not reply).',
  'Contact directory: linus@devteam.io, <a href="mailto:maya.chen@devteam.io">Maya</a>',
  'Obfuscated listing: info [at] example [dot] org',
  'Duplicate check: SALES@EXAMPLE.COM and grace.hopper@acme.org',
].join('\n');

export const ROLE_PREFIXES: ReadonlySet<string> = new Set([
  'noreply',
  'no-reply',
  'no_reply',
  'donotreply',
  'do-not-reply',
  'admin',
  'administrator',
  'support',
  'help',
  'helpdesk',
  'info',
  'information',
  'postmaster',
  'mailer-daemon',
  'sales',
  'marketing',
  'billing',
  'accounting',
  'accounts',
  'contact',
  'hello',
  'office',
  'press',
  'media',
  'privacy',
  'security',
  'abuse',
  'webmaster',
  'hostmaster',
  'root',
  'system',
  'alerts',
  'notifications',
  'newsletter',
  'team',
  'hr',
  'jobs',
  'careers',
  'legal',
  'compliance',
  'feedback',
  'orders',
  'service',
]);

export const DISPOSABLE_DOMAINS: ReadonlySet<string> = new Set([
  'mailinator.com',
  'guerrillamail.com',
  'guerrillamail.org',
  'guerrillamail.net',
  'sharklasers.com',
  '10minutemail.com',
  '10minutemail.net',
  'tempmail.com',
  'temp-mail.org',
  'throwawaymail.com',
  'yopmail.com',
  'yopmail.fr',
  'trashmail.com',
  'trashmail.net',
  'fakeinbox.com',
  'getnada.com',
  'maildrop.cc',
  'dispostable.com',
  'mohmal.com',
  'mintemail.com',
  'mailnesia.com',
  'emailondeck.com',
  'tempr.email',
  'mytemp.email',
  'burnermail.io',
]);

const ASSET_TLDS: ReadonlySet<string> = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'svg',
  'ico',
  'bmp',
  'avif',
  'css',
  'js',
  'mjs',
  'cjs',
  'map',
  'woff',
  'woff2',
  'ttf',
  'eot',
]);

const OBFUSCATED_EMAIL_PATTERN =
  /(?<![A-Za-z0-9._%+-])([A-Za-z0-9._%+-]+)(?:\s*(?:\[at\]|\(at\)|\{at\})\s*|\s*@\s*)([A-Za-z0-9-]+(?:\s*(?:\[dot\]|\(dot\)|\{dot\}|\.)\s*[A-Za-z0-9-]+)+)(?![A-Za-z0-9-])/gi;

const STANDARD_EMAIL_PATTERN =
  /(?<![A-Za-z0-9._%+-])([A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+)@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)(?![A-Za-z0-9-])/g;

type RawMatch = {
  localPart: string;
  domain: string;
  start: number;
  end: number;
  obfuscated: boolean;
};

function normalizeObfuscatedDomain(raw: string): string {
  return raw
    .replace(/\s*(?:\[dot\]|\(dot\)|\{dot\})\s*/gi, '.')
    .replace(/\s*\.\s*/g, '.')
    .toLowerCase();
}

function isValidEmailParts(localPart: string, domain: string): boolean {
  if (!localPart || !domain) return false;
  if (localPart.length > 64 || domain.length > 253) return false;
  if (localPart.length + 1 + domain.length > 254) return false;

  if (localPart.startsWith('.') || localPart.endsWith('.') || localPart.includes('..')) {
    return false;
  }

  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return false;
  }

  const labels = domain.split('.');
  if (labels.length < 2) return false;

  for (const label of labels) {
    if (!label || label.length > 63) return false;
    if (label.startsWith('-') || label.endsWith('-')) return false;
    if (!/^[a-z0-9-]+$/i.test(label)) return false;
  }

  const tld = labels[labels.length - 1].toLowerCase();
  if (tld.length < 2 || /^\d+$/.test(tld)) return false;
  if (ASSET_TLDS.has(tld)) return false;

  return true;
}

export function isRoleLocalPart(localPart: string): boolean {
  const normalized = localPart.toLowerCase();
  const base = normalized.split('+')[0];
  return ROLE_PREFIXES.has(base);
}

export function isDisposableDomain(domain: string): boolean {
  const lower = domain.toLowerCase();
  if (DISPOSABLE_DOMAINS.has(lower)) return true;
  for (const blocked of DISPOSABLE_DOMAINS) {
    if (lower.endsWith('.' + blocked)) return true;
  }
  return false;
}

export function classifyEmail(localPart: string, domain: string): EmailType {
  if (isDisposableDomain(domain)) return 'disposable';
  if (isRoleLocalPart(localPart)) return 'role';
  return 'standard';
}

export function parseDomainFilter(raw: string): string[] {
  if (!raw.trim()) return [];
  const seen = new Set<string>();
  const domains: string[] = [];
  const parts = raw.split(/[,;\s]+/);

  for (const part of parts) {
    let cleaned = part.trim().toLowerCase();
    if (!cleaned) continue;
    cleaned = cleaned.replace(/^@+/, '').replace(/^\*\./, '').replace(/^\.+|\.+$/g, '');
    if (!cleaned) continue;
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      domains.push(cleaned);
    }
  }

  return domains;
}

function matchesDomainList(domain: string, list: readonly string[]): boolean {
  const lower = domain.toLowerCase();
  for (const item of list) {
    if (lower === item || lower.endsWith('.' + item)) {
      return true;
    }
  }
  return false;
}

function stripMailtoPrefix(rawLocal: string, start: number): { local: string; start: number } {
  const mailtoIdx = rawLocal.toLowerCase().lastIndexOf('mailto:');
  if (mailtoIdx !== -1) {
    return {
      local: rawLocal.slice(mailtoIdx + 7),
      start: start + mailtoIdx + 7,
    };
  }
  return { local: rawLocal, start };
}

function trimTrailingDomainDot(domain: string, end: number): { domain: string; end: number } {
  let cleaned = domain;
  let adjustedEnd = end;
  while (cleaned.endsWith('.')) {
    cleaned = cleaned.slice(0, -1);
    adjustedEnd--;
  }
  return { domain: cleaned, end: adjustedEnd };
}

function spansOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function scanRawMatches(input: string, decodeObfuscated: boolean): RawMatch[] {
  const matches: RawMatch[] = [];
  const obfuscatedSpans: Array<{ start: number; end: number }> = [];

  if (decodeObfuscated) {
    OBFUSCATED_EMAIL_PATTERN.lastIndex = 0;
    let obfMatch: RegExpExecArray | null;
    while ((obfMatch = OBFUSCATED_EMAIL_PATTERN.exec(input)) !== null) {
      const full = obfMatch[0];
      // Skip plain standard addresses without obfuscation tokens/whitespace around @
      const hasObfuscationToken =
        /\[at\]|\(at\)|\{at\}|\[dot\]|\(dot\)|\{dot\}|\s+@|@\s+/i.test(full);
      if (!hasObfuscationToken) continue;

      const rawLocal = obfMatch[1];
      const rawDomain = obfMatch[2];
      const trimmedLocal = stripMailtoPrefix(rawLocal, obfMatch.index);
      const normalizedDomain = normalizeObfuscatedDomain(rawDomain);
      const trimmedDomain = trimTrailingDomainDot(
        normalizedDomain,
        obfMatch.index + full.length,
      );

      if (!isValidEmailParts(trimmedLocal.local, trimmedDomain.domain)) continue;

      obfuscatedSpans.push({ start: trimmedLocal.start, end: trimmedDomain.end });
      matches.push({
        localPart: trimmedLocal.local,
        domain: trimmedDomain.domain,
        start: trimmedLocal.start,
        end: trimmedDomain.end,
        obfuscated: true,
      });
    }
  }

  STANDARD_EMAIL_PATTERN.lastIndex = 0;
  let stdMatch: RegExpExecArray | null;
  while ((stdMatch = STANDARD_EMAIL_PATTERN.exec(input)) !== null) {
    const rawLocal = stdMatch[1];
    const rawDomain = stdMatch[2];
    const trimmedLocal = stripMailtoPrefix(rawLocal, stdMatch.index);
    const trimmedDomain = trimTrailingDomainDot(
      rawDomain.toLowerCase(),
      stdMatch.index + stdMatch[0].length,
    );

    if (
      obfuscatedSpans.some((span) =>
        spansOverlap(trimmedLocal.start, trimmedDomain.end, span.start, span.end),
      )
    ) {
      continue;
    }

    if (!isValidEmailParts(trimmedLocal.local, trimmedDomain.domain)) continue;

    matches.push({
      localPart: trimmedLocal.local,
      domain: trimmedDomain.domain,
      start: trimmedLocal.start,
      end: trimmedDomain.end,
      obfuscated: false,
    });
  }

  matches.sort((a, b) => a.start - b.start || a.end - b.end);
  return matches;
}

export function extractEmails(input: string, options: ExtractOptions): ExtractOutcome {
  if (input.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: 'INPUT_TOO_LARGE' };
  }

  if (!input.trim()) {
    return {
      ok: true,
      emails: [],
      domains: [],
      stats: {
        totalFound: 0,
        uniqueEmails: 0,
        duplicatesRemoved: 0,
        uniqueDomains: 0,
        roleCount: 0,
        disposableCount: 0,
        obfuscatedDecoded: 0,
        excludedCount: 0,
      },
    };
  }

  const includeList = parseDomainFilter(options.includeDomains);
  const excludeList = parseDomainFilter(options.excludeDomains);
  const rawMatches = scanRawMatches(input, options.decodeObfuscated);

  type InternalEntry = ExtractedEmail & { order: number; key: string };

  const uniqueMap = new Map<string, InternalEntry>();
  const allEntries: InternalEntry[] = [];
  const domainMap = new Map<string, { total: number; uniqueKeys: Set<string> }>();

  let totalFound = 0;
  let excludedCount = 0;
  let obfuscatedDecoded = 0;

  for (const raw of rawMatches) {
    const type = classifyEmail(raw.localPart, raw.domain);

    if (options.excludeRole && type === 'role') {
      excludedCount++;
      continue;
    }
    if (options.excludeDisposable && type === 'disposable') {
      excludedCount++;
      continue;
    }
    if (includeList.length > 0 && !matchesDomainList(raw.domain, includeList)) {
      excludedCount++;
      continue;
    }
    if (excludeList.length > 0 && matchesDomainList(raw.domain, excludeList)) {
      excludedCount++;
      continue;
    }

    totalFound++;
    if (raw.obfuscated) obfuscatedDecoded++;

    const domainLower = raw.domain.toLowerCase();
    const displayLocal = options.lowercase ? raw.localPart.toLowerCase() : raw.localPart;
    const keyLocal = options.caseSensitiveLocal ? raw.localPart : raw.localPart.toLowerCase();
    const key = `${keyLocal}@${domainLower}`;
    const displayEmail = `${displayLocal}@${domainLower}`;

    const domainInfo = domainMap.get(domainLower);
    if (domainInfo) {
      domainInfo.total++;
      domainInfo.uniqueKeys.add(key);
    } else {
      domainMap.set(domainLower, { total: 1, uniqueKeys: new Set([key]) });
    }

    const existing = uniqueMap.get(key);
    if (existing) {
      existing.occurrences++;
      if (raw.obfuscated) existing.obfuscated = true;
    } else {
      uniqueMap.set(key, {
        email: displayEmail,
        localPart: displayLocal,
        domain: domainLower,
        occurrences: 1,
        type,
        obfuscated: raw.obfuscated,
        order: uniqueMap.size,
        key,
      });
    }

    if (!options.dedupe) {
      allEntries.push({
        email: displayEmail,
        localPart: displayLocal,
        domain: domainLower,
        occurrences: 1,
        type,
        obfuscated: raw.obfuscated,
        order: allEntries.length,
        key,
      });
    }
  }

  const chosen = options.dedupe ? Array.from(uniqueMap.values()) : allEntries;

  if (options.sortOrder === 'alpha') {
    chosen.sort((a, b) => a.email.localeCompare(b.email) || a.order - b.order);
  } else if (options.sortOrder === 'domain') {
    chosen.sort(
      (a, b) =>
        a.domain.localeCompare(b.domain) ||
        a.localPart.localeCompare(b.localPart) ||
        a.order - b.order,
    );
  }

  const uniqueValues = Array.from(uniqueMap.values());
  const roleCount = uniqueValues.filter((entry) => entry.type === 'role').length;
  const disposableCount = uniqueValues.filter((entry) => entry.type === 'disposable').length;

  const emails: ExtractedEmail[] = chosen.map(
    ({ email, localPart, domain, occurrences, type, obfuscated }) => ({
      email,
      localPart,
      domain,
      occurrences,
      type,
      obfuscated,
    }),
  );

  const domains: DomainStat[] = Array.from(domainMap.entries())
    .map(([domain, info]) => ({
      domain,
      uniqueCount: info.uniqueKeys.size,
      totalOccurrences: info.total,
    }))
    .sort((a, b) => b.totalOccurrences - a.totalOccurrences || a.domain.localeCompare(b.domain));

  return {
    ok: true,
    emails,
    domains,
    stats: {
      totalFound,
      uniqueEmails: uniqueMap.size,
      duplicatesRemoved: options.dedupe ? totalFound - uniqueMap.size : 0,
      uniqueDomains: domainMap.size,
      roleCount,
      disposableCount,
      obfuscatedDecoded,
      excludedCount,
    },
  };
}

function escapeCsvField(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n') || value.includes('\r')) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function formatEmails(
  emails: readonly ExtractedEmail[],
  format: OutputFormat,
  typeLabel: (type: EmailType) => string = (t: EmailType) => t,
): string {
  if (emails.length === 0) return '';

  if (format === 'lines') {
    return emails.map((item) => item.email).join('\n');
  }

  if (format === 'comma') {
    return emails.map((item) => item.email).join(', ');
  }

  if (format === 'semicolon') {
    return emails.map((item) => item.email).join('; ');
  }

  if (format === 'json') {
    return JSON.stringify(
      emails.map((item) => item.email),
      null,
      2,
    );
  }

  const header = 'Email,Local Part,Domain,Occurrences,Type';
  const rows = emails.map((item) =>
    [
      escapeCsvField(item.email),
      escapeCsvField(item.localPart),
      escapeCsvField(item.domain),
      String(item.occurrences),
      escapeCsvField(typeLabel(item.type)),
    ].join(','),
  );
  return [header, ...rows].join('\r\n');
}
