export const MAX_URL_LENGTH = 200_000;

export type UrlMode = 'component' | 'uri' | 'parse';

export type EncodeScope = 'component' | 'uri';

export type QueryParam = {
  key: string;
  value: string;
  /** The parameter as typed in the URL (name=value), so an unedited parameter rebuilds unchanged. */
  segment?: string;
};

export type ParsedUrl = {
  protocol: string;
  origin: string;
  host: string;
  pathname: string;
  search: string;
  hash: string;
  params: QueryParam[];
};

export function encodeText(input: string, mode: EncodeScope): string {
  if (input.length > MAX_URL_LENGTH) {
    throw new Error('limit');
  }
  return mode === 'uri' ? encodeURI(input) : encodeURIComponent(input);
}

export function decodeText(input: string, mode: EncodeScope, plusAsSpace = false): string | null {
  if (input.length > MAX_URL_LENGTH) {
    return null;
  }
  const normalized = plusAsSpace ? input.replace(/\+/g, ' ') : input;
  try {
    return mode === 'uri' ? decodeURI(normalized) : decodeURIComponent(normalized);
  } catch {
    return null;
  }
}

// A typed host such as example.com/page or localhost:3000/api (dot-separated labels or localhost,
// optional port, then a path, query, fragment or end of input). Scheme-less words like "tel:12345" do not match.
const HOST_LIKE =
  /^(?:localhost|[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)+)(?::\d{1,5})?(?=[/?#]|$)/i;
const HAS_SCHEME_AUTHORITY = /^[a-z][a-z\d+.-]*:\/\//i;

/**
 * Adds https:// to a typed host so it can be parsed. Input that already has a scheme, contains
 * whitespace, or is not host-like is returned unchanged. `assumed` tells the UI to say so.
 */
export function withAssumedScheme(trimmed: string): { value: string; assumed: boolean } {
  if (/\s/.test(trimmed) || HAS_SCHEME_AUTHORITY.test(trimmed) || !HOST_LIKE.test(trimmed)) {
    return { value: trimmed, assumed: false };
  }
  return { value: `https://${trimmed}`, assumed: true };
}

export function parseUrlString(raw: string): ParsedUrl | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
    return null;
  }
  try {
    const parsed = new URL(withAssumedScheme(trimmed).value);
    // URLSearchParams yields one entry per non-empty "&" segment, in the same order.
    const segments = parsed.search
      .slice(1)
      .split('&')
      .filter((segment) => segment !== '');
    const params: QueryParam[] = [];
    for (const [index, [key, value]] of [...parsed.searchParams.entries()].entries()) {
      params.push({ key, value, segment: segments[index] });
    }
    return {
      protocol: parsed.protocol,
      origin: parsed.origin,
      host: parsed.host,
      pathname: parsed.pathname,
      search: parsed.search,
      hash: parsed.hash,
      params,
    };
  } catch {
    return null;
  }
}

/**
 * True when a query key or value cannot be percent-decoded. URLSearchParams does not throw for
 * these: it silently substitutes U+FFFD or keeps the stray %, so a rebuilt URL would differ.
 */
export function hasMalformedQuery(raw: string): boolean {
  const parsed = parseUrlString(raw);
  if (!parsed) return false;
  try {
    for (const part of parsed.search.slice(1).split(/[&=]/)) {
      decodeURIComponent(part);
    }
    return false;
  } catch {
    return true;
  }
}

/**
 * Returns the typed segment when it still reads back as exactly this key and value. An edited
 * parameter, or one that would read back as several pairs, returns undefined and is encoded again.
 */
function unchangedSegment(param: QueryParam): string | undefined {
  const { segment } = param;
  if (segment === undefined || segment.includes('&')) {
    return undefined;
  }
  // The leading "&" keeps URLSearchParams from reading a leading "?" as the query marker.
  const pairs = [...new URLSearchParams(`&${segment}`)];
  const matches = pairs.length === 1 && pairs[0][0] === param.key && pairs[0][1] === param.value;
  return matches ? segment : undefined;
}

export function buildQueryString(params: QueryParam[]): string {
  const pairs: string[] = [];
  for (const param of params) {
    if (param.key === '' && param.value === '') {
      continue;
    }
    pairs.push(
      unchangedSegment(param) ?? `${encodeURIComponent(param.key)}=${encodeURIComponent(param.value)}`,
    );
  }
  return pairs.length > 0 ? `?${pairs.join('&')}` : '';
}

export function rebuildUrl(raw: string, params: QueryParam[]): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
    return null;
  }
  try {
    const next = new URL(withAssumedScheme(trimmed).value);
    next.search = buildQueryString(params);
    return next.href;
  } catch {
    return null;
  }
}
