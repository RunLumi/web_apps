export type SpaceReplacement = '-' | '_' | '+';

export type PresetId =
  | 'newsletter'
  | 'paid-search'
  | 'social-post'
  | 'affiliate'
  | 'qr-print';

export type UtmPreset = {
  id: PresetId;
  source: string;
  medium: string;
  campaign: string;
  idValue: string;
  term: string;
  content: string;
};

export type UtmOptions = {
  lowercase: boolean;
  replaceSpacesWith: SpaceReplacement;
};

export type UtmInput = {
  baseUrl: string;
  source: string;
  medium: string;
  campaign: string;
  id?: string;
  term?: string;
  content?: string;
};

export type UtmParams = {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_id?: string;
  utm_term?: string;
  utm_content?: string;
};

export type UtmWarning =
  | 'MIXED_CASE_DISABLED'
  | 'REPLACED_EXISTING_UTM'
  | 'HAS_HASH_FRAGMENT';

export type UtmErrorCode =
  | 'EMPTY_URL'
  | 'URL_TOO_LONG'
  | 'INVALID_PROTOCOL'
  | 'INVALID_URL'
  | 'MISSING_SOURCE'
  | 'MISSING_MEDIUM'
  | 'MISSING_CAMPAIGN'
  | 'PARAM_TOO_LONG'
  | 'TOO_MANY_ROWS';

export type UtmBuildSuccess = {
  ok: true;
  url: string;
  baseOriginAndPath: string;
  hash: string;
  params: UtmParams;
  preservedQueryCount: number;
  overwrittenUtmCount: number;
  warnings: UtmWarning[];
};

export type UtmResult = UtmBuildSuccess | { ok: false; error: UtmErrorCode };

export type BulkCampaignRow = {
  rowId: string;
  label: string;
  baseUrl: string;
  source: string;
  medium: string;
  campaign: string;
  id: string;
  term: string;
  content: string;
  taggedUrl: string;
};

export type BulkRowResult =
  | { ok: true; row: BulkCampaignRow }
  | { ok: false; error: UtmErrorCode };

export const MAX_URL_LENGTH = 2048;
export const MAX_PARAM_LENGTH = 200;
export const MAX_LABEL_LENGTH = 120;
export const MAX_BULK_ROWS = 500;

export const UTM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_id',
  'utm_term',
  'utm_content',
] as const;

const UTM_KEY_SET: ReadonlySet<string> = new Set(UTM_KEYS);

export const DEFAULT_OPTIONS: UtmOptions = {
  lowercase: true,
  replaceSpacesWith: '-',
};

export const DEFAULT_INPUT: UtmInput = {
  baseUrl: 'https://runlumi.app/webapps',
  source: 'newsletter',
  medium: 'email',
  campaign: 'spring_launch',
  id: '',
  term: '',
  content: '',
};

export const CHANNEL_PRESETS: readonly UtmPreset[] = [
  {
    id: 'newsletter',
    source: 'newsletter',
    medium: 'email',
    campaign: 'spring_launch',
    idValue: '',
    term: '',
    content: 'header_cta',
  },
  {
    id: 'paid-search',
    source: 'google',
    medium: 'cpc',
    campaign: 'spring_launch',
    idValue: '',
    term: 'web_apps',
    content: 'text_ad_a',
  },
  {
    id: 'social-post',
    source: 'linkedin',
    medium: 'social',
    campaign: 'spring_launch',
    idValue: '',
    term: '',
    content: 'carousel_post',
  },
  {
    id: 'affiliate',
    source: 'partner_blog',
    medium: 'referral',
    campaign: 'spring_launch',
    idValue: '',
    term: '',
    content: 'review_link',
  },
  {
    id: 'qr-print',
    source: 'flyer',
    medium: 'qr',
    campaign: 'spring_launch',
    idValue: '',
    term: '',
    content: 'event_booth',
  },
];

export const CSV_HEADERS = [
  'Label',
  'Base URL',
  'Source',
  'Medium',
  'Campaign',
  'ID',
  'Term',
  'Content',
  'Tagged URL',
] as const;

const SCHEME_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const UPPERCASE_PATTERN = /\p{Lu}/u;

export type UtmField = 'baseUrl' | 'source' | 'medium' | 'campaign';

/** The one input an error belongs to, or null when no single input is at fault. */
export function errorField(code: UtmErrorCode): UtmField | null {
  switch (code) {
    case 'EMPTY_URL':
    case 'URL_TOO_LONG':
    case 'INVALID_PROTOCOL':
    case 'INVALID_URL':
      return 'baseUrl';
    case 'MISSING_SOURCE':
      return 'source';
    case 'MISSING_MEDIUM':
      return 'medium';
    case 'MISSING_CAMPAIGN':
      return 'campaign';
    default:
      return null;
  }
}

/**
 * Normalizes a single UTM parameter value according to hygiene rules.
 */
export function normalizeUtmValue(raw: string, options: UtmOptions): string {
  const collapsed = raw.trim().replace(/\s+/g, options.replaceSpacesWith);
  return options.lowercase ? collapsed.toLowerCase() : collapsed;
}

/**
 * Prepares a value for URLSearchParams so that '+' space replacement renders
 * as literal '+' in query strings rather than '%2B'.
 */
function toSearchParamValue(raw: string, options: UtmOptions): string {
  const collapsed = raw.trim().replace(/\s+/g, options.replaceSpacesWith === '+' ? ' ' : options.replaceSpacesWith);
  return options.lowercase ? collapsed.toLowerCase() : collapsed;
}

function queryKey(segment: string): string {
  return new URLSearchParams('&' + segment).keys().next().value ?? '';
}

/**
 * Sets one UTM parameter in a list of raw query segments. Every other segment keeps its
 * original bytes: URLSearchParams would re-encode the whole query (`%20` to `+`, `?flag`
 * to `?flag=`), which can break signed or app-specific links.
 */
function setQuerySegment(segments: string[], key: string, value: string): string[] {
  const next = new URLSearchParams([[key, value]]).toString();
  const target = segments.findIndex((segment) => queryKey(segment) === key);
  const out = segments.flatMap((segment, index) => {
    if (index === target) return [next];
    return queryKey(segment).toLowerCase() === key ? [] : [segment];
  });
  if (target === -1) out.push(next);
  return out;
}

/**
 * Strictly validates an http:// or https:// URL without allowing script or data schemes.
 */
export function parseHttpUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: UtmErrorCode } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'EMPTY_URL' };
  }
  if (trimmed.length > MAX_URL_LENGTH) {
    return { ok: false, error: 'URL_TOO_LONG' };
  }
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) {
    return { ok: false, error: 'INVALID_URL' };
  }
  if (!SCHEME_PATTERN.test(trimmed)) {
    return { ok: false, error: 'INVALID_URL' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'INVALID_URL' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'INVALID_PROTOCOL' };
  }
  if (!parsed.hostname) {
    return { ok: false, error: 'INVALID_URL' };
  }

  return { ok: true, url: parsed };
}

/**
 * Builds a clean, GA4-ready UTM campaign URL preserving existing query params and #fragment hash.
 */
export function buildUtmUrl(
  input: UtmInput,
  options: UtmOptions = DEFAULT_OPTIONS,
): UtmResult {
  const parsedRes = parseHttpUrl(input.baseUrl);
  if (!parsedRes.ok) {
    return { ok: false, error: parsedRes.error };
  }

  const rawValues = {
    utm_source: input.source,
    utm_medium: input.medium,
    utm_campaign: input.campaign,
    utm_id: input.id ?? '',
    utm_term: input.term ?? '',
    utm_content: input.content ?? '',
  };

  const normalized = {
    utm_source: normalizeUtmValue(rawValues.utm_source, options),
    utm_medium: normalizeUtmValue(rawValues.utm_medium, options),
    utm_campaign: normalizeUtmValue(rawValues.utm_campaign, options),
    utm_id: normalizeUtmValue(rawValues.utm_id, options),
    utm_term: normalizeUtmValue(rawValues.utm_term, options),
    utm_content: normalizeUtmValue(rawValues.utm_content, options),
  };

  if (!normalized.utm_source) return { ok: false, error: 'MISSING_SOURCE' };
  if (!normalized.utm_medium) return { ok: false, error: 'MISSING_MEDIUM' };
  if (!normalized.utm_campaign) return { ok: false, error: 'MISSING_CAMPAIGN' };

  for (const key of UTM_KEYS) {
    if (normalized[key].length > MAX_PARAM_LENGTH) {
      return { ok: false, error: 'PARAM_TOO_LONG' };
    }
  }

  const parsed = parsedRes.url;
  let preservedQueryCount = 0;
  let overwrittenUtmCount = 0;
  const seenOverwritten = new Set<string>();

  for (const key of parsed.searchParams.keys()) {
    const lowerKey = key.toLowerCase();
    if (UTM_KEY_SET.has(lowerKey)) {
      const provided = normalized[lowerKey as (typeof UTM_KEYS)[number]];
      if (provided) {
        if (!seenOverwritten.has(lowerKey)) {
          seenOverwritten.add(lowerKey);
          overwrittenUtmCount += 1;
        }
      } else {
        preservedQueryCount += 1;
      }
    } else {
      preservedQueryCount += 1;
    }
  }

  const params: UtmParams = {
    utm_source: normalized.utm_source,
    utm_medium: normalized.utm_medium,
    utm_campaign: normalized.utm_campaign,
  };

  let segments = parsed.search.slice(1).split('&').filter(Boolean);

  for (const key of UTM_KEYS) {
    const value = normalized[key];
    if (!value) continue;
    if (key === 'utm_id') params.utm_id = value;
    if (key === 'utm_term') params.utm_term = value;
    if (key === 'utm_content') params.utm_content = value;

    segments = setQuerySegment(segments, key, toSearchParamValue(rawValues[key], options));
  }
  parsed.search = segments.join('&');
  const url = parsed.toString();
  // The limit applies to the link the user copies, which can be longer than the base URL.
  if (url.length > MAX_URL_LENGTH) {
    return { ok: false, error: 'URL_TOO_LONG' };
  }

  const warnings: UtmWarning[] = [];
  if (
    !options.lowercase &&
    UTM_KEYS.some((key) => UPPERCASE_PATTERN.test(rawValues[key]))
  ) {
    warnings.push('MIXED_CASE_DISABLED');
  }
  if (overwrittenUtmCount > 0) {
    warnings.push('REPLACED_EXISTING_UTM');
  }
  if (parsed.hash.length > 0) {
    warnings.push('HAS_HASH_FRAGMENT');
  }

  return {
    ok: true,
    url,
    baseOriginAndPath: `${parsed.origin}${parsed.pathname}`,
    hash: parsed.hash,
    params,
    preservedQueryCount,
    overwrittenUtmCount,
    warnings,
  };
}

/**
 * Validates and creates a normalized row for the bulk campaign queue.
 */
export function createBulkRow(
  rowId: string,
  label: string,
  input: UtmInput,
  options: UtmOptions = DEFAULT_OPTIONS,
  existingCount = 0,
): BulkRowResult {
  if (existingCount >= MAX_BULK_ROWS) {
    return { ok: false, error: 'TOO_MANY_ROWS' };
  }

  const res = buildUtmUrl(input, options);
  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  // The cut can fall inside a surrogate pair (emoji); drop the orphaned first half.
  const cleanLabel = label
    .trim()
    .slice(0, MAX_LABEL_LENGTH)
    .replace(/[\uD800-\uDBFF]$/, '');
  return {
    ok: true,
    row: {
      rowId,
      label: cleanLabel || `${res.params.utm_source} / ${res.params.utm_medium}`,
      baseUrl: input.baseUrl.trim(),
      source: res.params.utm_source,
      medium: res.params.utm_medium,
      campaign: res.params.utm_campaign,
      id: res.params.utm_id ?? '',
      term: res.params.utm_term ?? '',
      content: res.params.utm_content ?? '',
      taggedUrl: res.url,
    },
  };
}

/**
 * Builds one bulk row per channel preset for the given destination. An empty or invalid
 * destination returns the error; it never falls back to a sample URL.
 */
export function createPresetRows(
  baseUrl: string,
  options: UtmOptions,
  existingCount: number,
  nextRowId: () => string,
  labelFor: (id: PresetId) => string,
): { rows: BulkCampaignRow[]; error: UtmErrorCode | null } {
  const rows: BulkCampaignRow[] = [];
  for (const preset of CHANNEL_PRESETS) {
    const res = createBulkRow(
      nextRowId(),
      labelFor(preset.id),
      {
        baseUrl,
        source: preset.source,
        medium: preset.medium,
        campaign: preset.campaign,
        id: preset.idValue,
        term: preset.term,
        content: preset.content,
      },
      options,
      existingCount + rows.length,
    );
    if (!res.ok) return { rows, error: res.error };
    rows.push(res.row);
  }
  return { rows, error: null };
}

/**
 * Escapes a single CSV field according to RFC-4180.
 */
export function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

/**
 * Exports a bulk list of campaign rows as RFC-4180 CSV with CRLF line endings.
 */
export function exportBulkCsv(rows: readonly BulkCampaignRow[]): string {
  const lines = [CSV_HEADERS.map(escapeCsvField).join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.label,
        row.baseUrl,
        row.source,
        row.medium,
        row.campaign,
        row.id,
        row.term,
        row.content,
        row.taggedUrl,
      ]
        .map(escapeCsvField)
        .join(','),
    );
  }
  return lines.join('\r\n');
}

/**
 * Finds a channel preset definition by its ID.
 */
export function getPreset(presetId: PresetId): UtmPreset {
  return CHANNEL_PRESETS.find((p) => p.id === presetId) ?? CHANNEL_PRESETS[0];
}
