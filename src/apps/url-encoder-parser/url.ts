export const MAX_URL_LENGTH = 200_000;

export type UrlMode = 'component' | 'uri' | 'parse';

export type EncodeScope = 'component' | 'uri';

export type QueryParam = {
  key: string;
  value: string;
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

export function decodeText(
  input: string,
  mode: EncodeScope,
  plusAsSpace = false,
): string | null {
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

export function parseUrlString(raw: string): ParsedUrl | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    const params: QueryParam[] = [];
    for (const [key, value] of parsed.searchParams.entries()) {
      params.push({ key, value });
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

export function buildQueryString(params: QueryParam[]): string {
  const pairs: string[] = [];
  for (const param of params) {
    if (param.key === '' && param.value === '') {
      continue;
    }
    pairs.push(`${encodeURIComponent(param.key)}=${encodeURIComponent(param.value)}`);
  }
  return pairs.length > 0 ? `?${pairs.join('&')}` : '';
}

export function rebuildUrl(raw: string, params: QueryParam[]): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
    return null;
  }
  try {
    const next = new URL(trimmed);
    next.search = buildQueryString(params);
    return next.href;
  } catch {
    return null;
  }
}
