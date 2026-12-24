export type SortOrder = 'original' | 'alpha' | 'domain';
export type OutputMode = 'urls' | 'domains' | 'markdown' | 'csv';

export type ExtractOptions = {
  dedupe: boolean;
  stripWww: boolean;
  stripTracking: boolean;
  sortOrder: SortOrder;
};

export type ExtractedUrl = {
  url: string;
  domain: string;
  protocol: string;
  path: string;
  query: string;
  count: number;
};

export type DomainStat = {
  domain: string;
  count: number;
  uniqueUrls: number;
};

export type ExtractResult = {
  totalFound: number;
  uniqueUrls: number;
  uniqueDomains: number;
  urls: ExtractedUrl[];
  domains: DomainStat[];
  duplicatesRemoved: number;
};

export const MAX_INPUT_LENGTH = 500_000;

export const SAMPLE_TEXT = [
  'Check out our docs at https://developer.mozilla.org/en-US/docs/Web/API/URL.',
  'Read the overview on https://en.wikipedia.org/wiki/Uniform_Resource_Locator_(URI), or visit www.example.com/pricing?utm_source=newsletter&plan=pro!',
  'Backup link: https://developer.mozilla.org/en-US/docs/Web/API/URL?utm_medium=email',
  'Full reference: (https://www.example.com/pricing?utm_source=newsletter&plan=pro).',
].join('\n');

const TRACKING_PARAMS: ReadonlySet<string> = new Set([
  'fbclid',
  'gclid',
  'gclsrc',
  'dclid',
  'msclkid',
  'yclid',
  'mc_cid',
  'mc_eid',
  'igshid',
]);

// A URL also ends at CJK and full-width punctuation, which is often written without a space,
// and at "](", where a Markdown link's text ends and its target begins.
const URL_PATTERN =
  /((?:https?|ftp):\/\/(?:(?!\]\()[^\s<>"'`\u3001\u3002\u3008-\u3011\uff01\uff08\uff09\uff0c\uff0e\uff1a\uff1b\uff1f])+|(?<![a-z0-9@._/:+-])www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d{1,5})?(?:[/?#](?:(?!\]\()[^\s<>"'`\u3001\u3002\u3008-\u3011\uff01\uff08\uff09\uff0c\uff0e\uff1a\uff1b\uff1f])*)?)/gi;

const ALWAYS_TRIM_CHARS: ReadonlySet<string> = new Set([
  '.',
  ',',
  ';',
  ':',
  '!',
  '?',
  "'",
  '"',
  '`',
  '\u201d',
  '\u2019',
  '\u201c',
  '\u2018',
  '\u00bb',
  '\u00ab',
  '\u203a',
  '\u2039',
]);

const PAIRED_CLOSERS: Readonly<Record<string, string>> = {
  ')': '(',
  ']': '[',
  '}': '{',
};

function countChar(str: string, ch: string): number {
  let count = 0;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === ch) count++;
  }
  return count;
}

export function trimTrailingPunctuation(raw: string): string {
  // Count the brackets once: recounting after every trimmed character stalls on long runs.
  const surplus: Record<string, number> = {};
  for (const [closer, opener] of Object.entries(PAIRED_CLOSERS)) {
    surplus[closer] = countChar(raw, closer) - countChar(raw, opener);
  }

  let end = raw.length;
  while (end > 0) {
    const last = raw[end - 1];
    if (!ALWAYS_TRIM_CHARS.has(last)) {
      if (!(surplus[last] > 0)) break;
      surplus[last]--;
    }
    end--;
  }
  return raw.slice(0, end);
}

// Markdown bold, italic or strikethrough markers that opened right before a link also close
// right after it. Markers with no opener are left alone, because "*" and "~" are valid in URLs.
function trimEmphasis(raw: string, input: string, index: number): string {
  const trimmed = trimTrailingPunctuation(raw);
  const opener = /(?:\*{1,3}|~~)$/.exec(input.slice(Math.max(0, index - 3), index))?.[0];
  if (!opener || !trimmed.endsWith(opener)) return trimmed;
  return trimTrailingPunctuation(trimmed.slice(0, -opener.length));
}

function isTrackingParam(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.startsWith('utm_') || TRACKING_PARAMS.has(lower);
}

function hasExplicitRootSlash(rawWithoutScheme: string): boolean {
  const firstSlash = rawWithoutScheme.indexOf('/');
  if (firstSlash === -1) return false;
  const firstQuery = rawWithoutScheme.indexOf('?');
  const firstHash = rawWithoutScheme.indexOf('#');
  const firstDelim = Math.min(
    firstQuery === -1 ? Infinity : firstQuery,
    firstHash === -1 ? Infinity : firstHash,
  );
  return firstSlash < firstDelim;
}

function isValidHost(hostname: string): boolean {
  if (!hostname) return false;
  if (hostname === 'localhost') return true;
  if (hostname.startsWith('[') && hostname.endsWith(']')) return true;
  return hostname.includes('.') && !hostname.startsWith('.') && !hostname.endsWith('.');
}

type ParsedCandidate = {
  url: string;
  canonicalKey: string;
  domain: string;
  protocol: string;
  path: string;
  query: string;
};

function parseCandidate(trimmed: string, options: ExtractOptions): ParsedCandidate | null {
  const cleaned = trimmed.replaceAll('&amp;', '&');
  if (!cleaned) return null;

  const isBareWww = /^www\./i.test(cleaned);
  const withScheme = isBareWww ? `https://${cleaned}` : cleaned;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return null;
  }

  const protocol = parsed.protocol.replace(/:$/, '').toLowerCase();
  if (protocol !== 'http' && protocol !== 'https' && protocol !== 'ftp') {
    return null;
  }

  const rawHostname = parsed.hostname.toLowerCase();
  if (!isValidHost(rawHostname)) {
    return null;
  }

  const domain = options.stripWww ? rawHostname.replace(/^www\./, '') : rawHostname;
  const rawHost = parsed.host.toLowerCase();
  const displayHost = options.stripWww ? rawHost.replace(/^www\./, '') : rawHost;

  let query = parsed.search;
  if (options.stripTracking && query) {
    // Filter the raw segments so that kept parameters are not re-encoded.
    const segments = query.slice(1).split('&');
    const kept = segments.filter((segment) => {
      const [name] = new URLSearchParams(`&${segment}`).keys();
      return name === undefined || !isTrackingParam(name);
    });
    if (kept.length !== segments.length) {
      query = kept.some(Boolean) ? `?${kept.join('&')}` : '';
    }
  }

  const afterScheme = withScheme.slice(withScheme.indexOf('://') + 3);
  const pathForUrl =
    parsed.pathname === '/' && !hasExplicitRootSlash(afterScheme) ? '' : parsed.pathname;

  const finalUrl = `${protocol}://${displayHost}${pathForUrl}${query}${parsed.hash}`;
  const canonicalKey = `${protocol}://${displayHost}${parsed.pathname}${query}${parsed.hash}`;

  return {
    url: finalUrl,
    canonicalKey,
    domain,
    protocol,
    path: parsed.pathname,
    query,
  };
}

export function extractUrls(input: string, options: ExtractOptions): ExtractResult {
  if (input.length > MAX_INPUT_LENGTH) {
    throw new Error('INPUT_TOO_LARGE');
  }

  const empty: ExtractResult = {
    totalFound: 0,
    uniqueUrls: 0,
    uniqueDomains: 0,
    urls: [],
    domains: [],
    duplicatesRemoved: 0,
  };

  if (!input.trim()) return empty;

  URL_PATTERN.lastIndex = 0;

  type InternalEntry = ExtractedUrl & { order: number; key: string };
  const allEntries: InternalEntry[] = [];
  const uniqueMap = new Map<string, InternalEntry>();
  const domainCounts = new Map<string, { count: number; uniqueKeys: Set<string> }>();

  let match: RegExpExecArray | null;
  let totalFound = 0;

  while ((match = URL_PATTERN.exec(input)) !== null) {
    const parsed = parseCandidate(trimEmphasis(match[0], input, match.index), options);
    if (!parsed) continue;

    totalFound++;

    const domainEntry = domainCounts.get(parsed.domain);
    if (domainEntry) {
      domainEntry.count++;
      domainEntry.uniqueKeys.add(parsed.canonicalKey);
    } else {
      domainCounts.set(parsed.domain, {
        count: 1,
        uniqueKeys: new Set([parsed.canonicalKey]),
      });
    }

    const existing = uniqueMap.get(parsed.canonicalKey);
    if (existing) {
      existing.count++;
    } else {
      uniqueMap.set(parsed.canonicalKey, {
        url: parsed.url,
        domain: parsed.domain,
        protocol: parsed.protocol,
        path: parsed.path,
        query: parsed.query,
        count: 1,
        order: uniqueMap.size,
        key: parsed.canonicalKey,
      });
    }

    if (!options.dedupe) {
      allEntries.push({
        url: parsed.url,
        domain: parsed.domain,
        protocol: parsed.protocol,
        path: parsed.path,
        query: parsed.query,
        count: 1,
        order: allEntries.length,
        key: parsed.canonicalKey,
      });
    }
  }

  const chosen = options.dedupe ? Array.from(uniqueMap.values()) : allEntries;

  if (options.sortOrder === 'alpha') {
    chosen.sort((a, b) => a.url.localeCompare(b.url) || a.order - b.order);
  } else if (options.sortOrder === 'domain') {
    chosen.sort(
      (a, b) =>
        a.domain.localeCompare(b.domain) || a.url.localeCompare(b.url) || a.order - b.order,
    );
  }

  const domains: DomainStat[] = Array.from(domainCounts.entries())
    .map(([domain, info]) => ({
      domain,
      count: info.count,
      uniqueUrls: info.uniqueKeys.size,
    }))
    .sort((a, b) => b.count - a.count || a.domain.localeCompare(b.domain));

  const urls: ExtractedUrl[] = chosen.map(({ url, domain, protocol, path, query, count }) => ({
    url,
    domain,
    protocol,
    path,
    query,
    count,
  }));

  return {
    totalFound,
    uniqueUrls: uniqueMap.size,
    uniqueDomains: domainCounts.size,
    urls,
    domains,
    duplicatesRemoved: options.dedupe ? totalFound - uniqueMap.size : 0,
  };
}

function escapeCsvField(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n') || value.includes('\r')) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

// A Markdown link destination may only hold parentheses that pair up in order.
function markdownDestination(url: string): string {
  let depth = 0;
  for (let i = 0; i < url.length && depth >= 0; i++) {
    if (url[i] === '(') depth++;
    else if (url[i] === ')') depth--;
  }
  return depth === 0 ? url : url.replaceAll('(', '%28').replaceAll(')', '%29');
}

export function formatOutput(
  result: ExtractResult,
  mode: OutputMode,
  sortOrder: SortOrder,
): string {
  if (result.urls.length === 0) return '';

  if (mode === 'urls') {
    return result.urls.map((item) => item.url).join('\n');
  }

  if (mode === 'domains') {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of result.urls) {
      if (!seen.has(item.domain)) {
        seen.add(item.domain);
        list.push(item.domain);
      }
    }
    if (sortOrder === 'alpha' || sortOrder === 'domain') {
      list.sort((a, b) => a.localeCompare(b));
    }
    return list.join('\n');
  }

  if (mode === 'markdown') {
    return result.urls.map((item) => `[${item.domain}](${markdownDestination(item.url)})`).join('\n');
  }

  const header = 'URL,Domain,Protocol,Path,Count';
  const rows = result.urls.map((item) =>
    [
      escapeCsvField(item.url),
      escapeCsvField(item.domain),
      escapeCsvField(item.protocol),
      escapeCsvField(item.path),
      String(item.count),
    ].join(','),
  );
  return [header, ...rows].join('\r\n');
}
