export type UrlPattern = 'subfolder' | 'subdomain' | 'query';
export type OutputFormat = 'html' | 'xml' | 'http';
export type HttpHeaderMode = 'header' | 'nginx';
export type IssueSeverity = 'error' | 'warning' | 'info';

export type HreflangEntry = {
  id: string;
  code: string;
  url: string;
  hasReturnTags: boolean;
};

export type LocalePreset = {
  code: string;
  label: string;
  segment: string;
};

export type ValidationIssue = {
  id: string;
  entryId?: string;
  severity: IssueSeverity;
  code:
    | 'empty-code'
    | 'underscore'
    | 'mistake-en-uk'
    | 'mistake-jp'
    | 'mistake-kr'
    | 'mistake-cn'
    | 'mistake-tw'
    | 'mistake-cz'
    | 'mistake-dk'
    | 'mistake-se'
    | 'mistake-gr'
    | 'mistake-in'
    | 'legacy-iw'
    | 'invalid-syntax'
    | 'region-only'
    | 'unknown-language'
    | 'unknown-script'
    | 'unknown-region'
    | 'casing'
    | 'note-zh-cn'
    | 'note-zh-tw'
    | 'note-zh-sg'
    | 'note-zh-hk'
    | 'empty-url'
    | 'relative-url'
    | 'invalid-url'
    | 'url-too-long'
    | 'insecure-http'
    | 'url-fragment'
    | 'duplicate-code'
    | 'duplicate-url'
    | 'missing-x-default'
    | 'missing-canonical'
    | 'canonical-mismatch'
    | 'non-reciprocal'
    | 'x-default-shared'
    | 'empty-cluster';
  entryCode?: string;
  suggestion?: string;
  detail?: string;
};

export type MatrixStatus = 'self' | 'reciprocal' | 'one-way' | 'missing';

export type MatrixCell = {
  fromId: string;
  toId: string;
  status: MatrixStatus;
};

export type AuditResult = {
  validEntries: HreflangEntry[];
  issues: ValidationIssue[];
  errorCount: number;
  warningCount: number;
  infoCount: number;
  score: number;
  hasXDefault: boolean;
  canonicalStatus: 'ok' | 'missing' | 'mismatch';
  reciprocalPairs: number;
  totalDirectedPairs: number;
  reciprocalRate: number;
  matrixEntries: HreflangEntry[];
  matrix: MatrixCell[][];
};

export type BulkBuildInput = {
  origin: string;
  slug: string;
  pattern: UrlPattern;
  queryParam: string;
  codes: string[];
  includeXDefault: boolean;
  lowercasePath: boolean;
};

export type BulkBuildResult = {
  ok: true;
  entries: HreflangEntry[];
} | {
  ok: false;
  error: 'invalid-origin' | 'empty-codes' | 'too-many-entries' | 'invalid-query-param';
};

export const MAX_ENTRIES = 60;
export const MAX_URL_LENGTH = 2048;
export const DEFAULT_ORIGIN = 'https://yourdomain.example';
export const DEFAULT_SLUG = '/pricing/';
export const DEFAULT_QUERY_PARAM = 'lang';

export const LOCALE_PRESETS: readonly LocalePreset[] = [
  { code: 'en', label: 'English', segment: 'en' },
  { code: 'es-419', label: 'Spanish (LatAm)', segment: 'es-419' },
  { code: 'es-ES', label: 'Spanish (Spain)', segment: 'es-es' },
  { code: 'de', label: 'German', segment: 'de' },
  { code: 'ja', label: 'Japanese', segment: 'ja' },
  { code: 'fr', label: 'French', segment: 'fr' },
  { code: 'pt-BR', label: 'Portuguese (Brazil)', segment: 'pt-br' },
  { code: 'pt-PT', label: 'Portuguese (Portugal)', segment: 'pt-pt' },
  { code: 'it', label: 'Italian', segment: 'it' },
  { code: 'nl', label: 'Dutch', segment: 'nl' },
  { code: 'ko', label: 'Korean', segment: 'ko' },
  { code: 'zh-Hans', label: 'Chinese (Simplified)', segment: 'zh-hans' },
  { code: 'zh-Hant', label: 'Chinese (Traditional)', segment: 'zh-hant' },
  { code: 'vi', label: 'Vietnamese', segment: 'vi' },
  { code: 'ar', label: 'Arabic', segment: 'ar' },
  { code: 'he', label: 'Hebrew', segment: 'he' },
  { code: 'hi', label: 'Hindi', segment: 'hi' },
  { code: 'id', label: 'Indonesian', segment: 'id' },
  { code: 'tr', label: 'Turkish', segment: 'tr' },
  { code: 'th', label: 'Thai', segment: 'th' },
  { code: 'pl', label: 'Polish', segment: 'pl' },
  { code: 'sv', label: 'Swedish', segment: 'sv' },
  { code: 'nb', label: 'Norwegian Bokmål', segment: 'nb' },
  { code: 'da', label: 'Danish', segment: 'da' },
  { code: 'fi', label: 'Finnish', segment: 'fi' },
];

export const DEFAULT_ENTRIES: readonly HreflangEntry[] = [
  { id: 'row-en', code: 'en', url: 'https://yourdomain.example/en/pricing/', hasReturnTags: true },
  { id: 'row-es-419', code: 'es-419', url: 'https://yourdomain.example/es-419/pricing/', hasReturnTags: true },
  { id: 'row-de', code: 'de', url: 'https://yourdomain.example/de/pricing/', hasReturnTags: true },
  { id: 'row-ja', code: 'ja', url: 'https://yourdomain.example/ja/pricing/', hasReturnTags: true },
  { id: 'row-x-default', code: 'x-default', url: 'https://yourdomain.example/pricing/', hasReturnTags: true },
];

export const ISO_639_1_CODES: ReadonlySet<string> = new Set([
  'aa', 'ab', 'ae', 'af', 'ak', 'am', 'an', 'ar', 'as', 'av', 'ay', 'az',
  'ba', 'be', 'bg', 'bh', 'bi', 'bm', 'bn', 'bo', 'br', 'bs',
  'ca', 'ce', 'ch', 'co', 'cr', 'cs', 'cu', 'cv', 'cy',
  'da', 'de', 'dv', 'dz',
  'ee', 'el', 'en', 'eo', 'es', 'et', 'eu',
  'fa', 'ff', 'fi', 'fj', 'fo', 'fr', 'fy',
  'ga', 'gd', 'gl', 'gn', 'gu', 'gv',
  'ha', 'he', 'hi', 'ho', 'hr', 'ht', 'hu', 'hy', 'hz',
  'ia', 'id', 'ie', 'ig', 'ii', 'ik', 'io', 'is', 'it', 'iu',
  'ja', 'jv',
  'ka', 'kg', 'ki', 'kj', 'kk', 'kl', 'km', 'kn', 'ko', 'kr', 'ks', 'ku', 'kv', 'kw', 'ky',
  'la', 'lb', 'lg', 'li', 'ln', 'lo', 'lt', 'lu', 'lv',
  'mg', 'mh', 'mi', 'mk', 'ml', 'mn', 'mr', 'ms', 'mt', 'my',
  'na', 'nb', 'nd', 'ne', 'ng', 'nl', 'nn', 'no', 'nr', 'nv', 'ny',
  'oc', 'oj', 'om', 'or', 'os',
  'pa', 'pi', 'pl', 'ps', 'pt',
  'qu',
  'rm', 'rn', 'ro', 'ru', 'rw',
  'sa', 'sc', 'sd', 'se', 'sg', 'si', 'sk', 'sl', 'sm', 'sn', 'so', 'sq', 'sr', 'ss', 'st', 'su', 'sv', 'sw',
  'ta', 'te', 'tg', 'th', 'ti', 'tk', 'tl', 'tn', 'to', 'tr', 'ts', 'tt', 'tw', 'ty',
  'ug', 'uk', 'ur', 'uz',
  've', 'vi', 'vo',
  'wa', 'wo',
  'xh',
  'yi', 'yo',
  'za', 'zh', 'zu',
]);

const EXTRA_LANG_CODES: ReadonlySet<string> = new Set([
  'ast', 'ceb', 'cmn', 'fil', 'gsw', 'haw', 'nds', 'yue',
]);

export const ISO_15924_SCRIPTS: ReadonlySet<string> = new Set([
  'Arab', 'Armn', 'Beng', 'Bopo', 'Cyrl', 'Deva', 'Ethi', 'Geor', 'Grek',
  'Gujr', 'Guru', 'Hang', 'Hani', 'Hans', 'Hant', 'Hebr', 'Hira', 'Jpan',
  'Kana', 'Khmr', 'Knda', 'Kore', 'Laoo', 'Latn', 'Mlym', 'Mong', 'Mymr',
  'Orya', 'Sinh', 'Taml', 'Telu', 'Tfng', 'Thai', 'Tibt',
]);

export const ISO_3166_1_REGIONS: ReadonlySet<string> = new Set([
  'AD', 'AE', 'AF', 'AG', 'AI', 'AL', 'AM', 'AO', 'AR', 'AS', 'AT', 'AU', 'AW', 'AX', 'AZ',
  'BA', 'BB', 'BD', 'BE', 'BF', 'BG', 'BH', 'BI', 'BJ', 'BL', 'BM', 'BN', 'BO', 'BQ', 'BR', 'BS', 'BT', 'BW', 'BY', 'BZ',
  'CA', 'CC', 'CD', 'CF', 'CG', 'CH', 'CI', 'CK', 'CL', 'CM', 'CN', 'CO', 'CR', 'CU', 'CV', 'CW', 'CX', 'CY', 'CZ',
  'DE', 'DJ', 'DK', 'DM', 'DO', 'DZ',
  'EC', 'EE', 'EG', 'EH', 'ER', 'ES', 'ET',
  'FI', 'FJ', 'FK', 'FM', 'FO', 'FR',
  'GA', 'GB', 'GD', 'GE', 'GF', 'GG', 'GH', 'GI', 'GL', 'GM', 'GN', 'GP', 'GQ', 'GR', 'GT', 'GU', 'GW', 'GY',
  'HK', 'HN', 'HR', 'HT', 'HU',
  'ID', 'IE', 'IL', 'IM', 'IN', 'IO', 'IQ', 'IR', 'IS', 'IT',
  'JE', 'JM', 'JO', 'JP',
  'KE', 'KG', 'KH', 'KI', 'KM', 'KN', 'KP', 'KR', 'KW', 'KY', 'KZ',
  'LA', 'LB', 'LC', 'LI', 'LK', 'LR', 'LS', 'LT', 'LU', 'LV', 'LY',
  'MA', 'MC', 'MD', 'ME', 'MF', 'MG', 'MH', 'MK', 'ML', 'MM', 'MN', 'MO', 'MP', 'MQ', 'MR', 'MS', 'MT', 'MU', 'MV', 'MW', 'MX', 'MY', 'MZ',
  'NA', 'NC', 'NE', 'NF', 'NG', 'NI', 'NL', 'NO', 'NP', 'NR', 'NU', 'NZ',
  'OM',
  'PA', 'PE', 'PF', 'PG', 'PH', 'PK', 'PL', 'PM', 'PR', 'PS', 'PT', 'PW', 'PY',
  'QA',
  'RE', 'RO', 'RS', 'RU', 'RW',
  'SA', 'SB', 'SC', 'SD', 'SE', 'SG', 'SH', 'SI', 'SJ', 'SK', 'SL', 'SM', 'SN', 'SO', 'SR', 'SS', 'ST', 'SV', 'SX', 'SY', 'SZ',
  'TC', 'TD', 'TG', 'TH', 'TJ', 'TK', 'TL', 'TM', 'TN', 'TO', 'TR', 'TT', 'TV', 'TW', 'TZ',
  'UA', 'UG', 'US', 'UY', 'UZ',
  'VA', 'VC', 'VE', 'VG', 'VI', 'VN', 'VU',
  'WF', 'WS',
  'XK',
  'YE', 'YT',
  'ZA', 'ZM', 'ZW',
]);

export const UN_M49_REGIONS: ReadonlySet<string> = new Set([
  '001', '002', '005', '009', '011', '013', '014', '015', '017', '018', '019',
  '021', '029', '030', '034', '035', '039', '053', '054', '057', '061',
  '142', '143', '145', '150', '151', '154', '155', '202', '419',
]);

const MISTAKE_MAP: Record<
  string,
  { code: ValidationIssue['code']; severity: IssueSeverity; suggestion: string }
> = {
  'en-uk': { code: 'mistake-en-uk', severity: 'error', suggestion: 'en-GB' },
  jp: { code: 'mistake-jp', severity: 'error', suggestion: 'ja' },
  kr: { code: 'mistake-kr', severity: 'error', suggestion: 'ko' },
  cn: { code: 'mistake-cn', severity: 'error', suggestion: 'zh-Hans' },
  tw: { code: 'mistake-tw', severity: 'error', suggestion: 'zh-Hant' },
  cz: { code: 'mistake-cz', severity: 'error', suggestion: 'cs' },
  dk: { code: 'mistake-dk', severity: 'error', suggestion: 'da' },
  se: { code: 'mistake-se', severity: 'error', suggestion: 'sv' },
  gr: { code: 'mistake-gr', severity: 'error', suggestion: 'el' },
  in: { code: 'mistake-in', severity: 'error', suggestion: 'hi' },
  iw: { code: 'legacy-iw', severity: 'warning', suggestion: 'he' },
};

const ZH_NOTES: Record<
  string,
  { code: ValidationIssue['code']; suggestion: string }
> = {
  'zh-cn': { code: 'note-zh-cn', suggestion: 'zh-Hans' },
  'zh-tw': { code: 'note-zh-tw', suggestion: 'zh-Hant' },
  'zh-sg': { code: 'note-zh-sg', suggestion: 'zh-Hans' },
  'zh-hk': { code: 'note-zh-hk', suggestion: 'zh-Hant-HK' },
};

export function createEntryId(prefix = 'row'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${rand}`;
}

export function normalizeSlug(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '/';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function parseOrigin(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function normalizeUrlForCompare(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    parsed.hash = '';
    parsed.hostname = parsed.hostname.toLowerCase();
    return parsed.href;
  } catch {
    return null;
  }
}

export function canonicalizeHreflangCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const replaced = trimmed.replaceAll('_', '-');
  const lower = replaced.toLowerCase();
  if (lower === 'x-default') return 'x-default';
  if (Object.hasOwn(MISTAKE_MAP, lower)) {
    return MISTAKE_MAP[lower].suggestion;
  }
  const parts = replaced.split('-').filter((part) => part.length > 0);
  if (parts.length === 0) return '';
  const lang = parts[0].toLowerCase();
  if (parts.length === 1) return lang;
  if (parts.length === 2) {
    const second = parts[1];
    if (/^[a-zA-Z]{4}$/.test(second)) {
      return `${lang}-${second[0].toUpperCase()}${second.slice(1).toLowerCase()}`;
    }
    return `${lang}-${second.toUpperCase()}`;
  }
  if (parts.length === 3) {
    const script = parts[1];
    const region = parts[2];
    const normScript = `${script[0].toUpperCase()}${script.slice(1).toLowerCase()}`;
    return `${lang}-${normScript}-${region.toUpperCase()}`;
  }
  return replaced;
}

export function validateHreflangCode(
  raw: string,
  entryId?: string,
): { valid: boolean; normalized: string; issues: ValidationIssue[] } {
  const trimmed = raw.trim();
  const issues: ValidationIssue[] = [];
  const makeId = (suffix: string) => `${entryId ?? 'code'}-${suffix}`;

  if (!trimmed) {
    issues.push({ id: makeId('empty-code'), entryId, severity: 'error', code: 'empty-code' });
    return { valid: false, normalized: '', issues };
  }

  if (trimmed.includes('_')) {
    const suggestion = canonicalizeHreflangCode(trimmed);
    issues.push({
      id: makeId('underscore'),
      entryId,
      severity: 'error',
      code: 'underscore',
      entryCode: trimmed,
      suggestion,
    });
    return { valid: false, normalized: trimmed.toLowerCase(), issues };
  }

  const lower = trimmed.toLowerCase();

  if (lower === 'x-default') {
    if (trimmed !== 'x-default') {
      issues.push({
        id: makeId('casing'),
        entryId,
        severity: 'warning',
        code: 'casing',
        entryCode: trimmed,
        suggestion: 'x-default',
      });
    }
    return { valid: true, normalized: 'x-default', issues };
  }

  if (Object.hasOwn(MISTAKE_MAP, lower)) {
    const entry = MISTAKE_MAP[lower];
    issues.push({
      id: makeId(entry.code),
      entryId,
      severity: entry.severity,
      code: entry.code,
      entryCode: trimmed,
      suggestion: entry.suggestion,
    });
    return { valid: entry.severity !== 'error', normalized: lower, issues };
  }

  if (/^[A-Z]{2}$/.test(trimmed)) {
    if (ISO_3166_1_REGIONS.has(trimmed) && !ISO_639_1_CODES.has(lower)) {
      issues.push({
        id: makeId('region-only'),
        entryId,
        severity: 'error',
        code: 'region-only',
        entryCode: trimmed,
      });
      return { valid: false, normalized: lower, issues };
    }
    if (trimmed === 'US' || trimmed === 'GB' || trimmed === 'MX' || trimmed === 'CA' || trimmed === 'AU') {
      issues.push({
        id: makeId('region-only'),
        entryId,
        severity: 'error',
        code: 'region-only',
        entryCode: trimmed,
      });
      return { valid: false, normalized: lower, issues };
    }
  }

  const bcp47Match = /^([a-zA-Z]{2,3})(?:-([a-zA-Z]{4}))?(?:-([a-zA-Z]{2}|[0-9]{3}))?$/.exec(trimmed);
  if (!bcp47Match) {
    issues.push({
      id: makeId('invalid-syntax'),
      entryId,
      severity: 'error',
      code: 'invalid-syntax',
      entryCode: trimmed,
    });
    return { valid: false, normalized: lower, issues };
  }

  const langPart = bcp47Match[1];
  const scriptPart = bcp47Match[2];
  const regionPart = bcp47Match[3];
  const langLower = langPart.toLowerCase();

  if (
    (langLower.length === 2 && !ISO_639_1_CODES.has(langLower)) ||
    (langLower.length === 3 && !EXTRA_LANG_CODES.has(langLower))
  ) {
    issues.push({
      id: makeId('unknown-language'),
      entryId,
      severity: 'error',
      code: 'unknown-language',
      entryCode: trimmed,
      detail: langLower,
    });
    return { valid: false, normalized: lower, issues };
  }

  let canonicalScript = '';
  if (scriptPart) {
    canonicalScript = `${scriptPart[0].toUpperCase()}${scriptPart.slice(1).toLowerCase()}`;
    if (!ISO_15924_SCRIPTS.has(canonicalScript)) {
      issues.push({
        id: makeId('unknown-script'),
        entryId,
        severity: 'error',
        code: 'unknown-script',
        entryCode: trimmed,
        detail: canonicalScript,
      });
      return { valid: false, normalized: lower, issues };
    }
  }

  let canonicalRegion = '';
  if (regionPart) {
    canonicalRegion = regionPart.toUpperCase();
    const isValidRegion = /^[0-9]{3}$/.test(canonicalRegion)
      ? UN_M49_REGIONS.has(canonicalRegion)
      : ISO_3166_1_REGIONS.has(canonicalRegion);
    if (!isValidRegion) {
      issues.push({
        id: makeId('unknown-region'),
        entryId,
        severity: 'error',
        code: 'unknown-region',
        entryCode: trimmed,
        detail: canonicalRegion,
      });
      return { valid: false, normalized: lower, issues };
    }
  }

  const canonical = [langLower, canonicalScript, canonicalRegion].filter((part) => part.length > 0).join('-');
  if (trimmed !== canonical) {
    issues.push({
      id: makeId('casing'),
      entryId,
      severity: 'warning',
      code: 'casing',
      entryCode: trimmed,
      suggestion: canonical,
    });
  }

  if (Object.hasOwn(ZH_NOTES, lower)) {
    const note = ZH_NOTES[lower];
    issues.push({
      id: makeId(note.code),
      entryId,
      severity: 'info',
      code: note.code,
      entryCode: trimmed,
      suggestion: note.suggestion,
    });
  }

  return { valid: true, normalized: canonical.toLowerCase(), issues };
}

export function validateEntryUrl(
  raw: string,
  entryId?: string,
): { valid: boolean; normalized: string | null; issues: ValidationIssue[] } {
  const trimmed = raw.trim();
  const issues: ValidationIssue[] = [];
  const makeId = (suffix: string) => `${entryId ?? 'url'}-${suffix}`;

  if (!trimmed) {
    issues.push({ id: makeId('empty-url'), entryId, severity: 'error', code: 'empty-url' });
    return { valid: false, normalized: null, issues };
  }

  if (trimmed.length > MAX_URL_LENGTH) {
    issues.push({
      id: makeId('url-too-long'),
      entryId,
      severity: 'error',
      code: 'url-too-long',
      detail: String(MAX_URL_LENGTH),
    });
    return { valid: false, normalized: null, issues };
  }

  if (!/^https?:\/\//i.test(trimmed)) {
    if (trimmed.startsWith('/') || trimmed.startsWith('?') || trimmed.startsWith('#')) {
      issues.push({ id: makeId('relative-url'), entryId, severity: 'error', code: 'relative-url' });
    } else {
      issues.push({ id: makeId('invalid-url'), entryId, severity: 'error', code: 'invalid-url' });
    }
    return { valid: false, normalized: null, issues };
  }

  if (/\s/.test(trimmed)) {
    issues.push({ id: makeId('invalid-url'), entryId, severity: 'error', code: 'invalid-url' });
    return { valid: false, normalized: null, issues };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    issues.push({ id: makeId('invalid-url'), entryId, severity: 'error', code: 'invalid-url' });
    return { valid: false, normalized: null, issues };
  }

  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    issues.push({ id: makeId('invalid-url'), entryId, severity: 'error', code: 'invalid-url' });
    return { valid: false, normalized: null, issues };
  }

  if (parsed.protocol === 'http:') {
    issues.push({
      id: makeId('insecure-http'),
      entryId,
      severity: 'warning',
      code: 'insecure-http',
      suggestion: `https://${trimmed.slice(7)}`,
    });
  }

  if (parsed.hash) {
    const noHash = trimmed.slice(0, trimmed.indexOf('#'));
    issues.push({
      id: makeId('url-fragment'),
      entryId,
      severity: 'warning',
      code: 'url-fragment',
      suggestion: noHash,
    });
  }

  parsed.hash = '';
  parsed.hostname = parsed.hostname.toLowerCase();
  return { valid: true, normalized: parsed.href, issues };
}

export function buildBulkEntries(input: BulkBuildInput): BulkBuildResult {
  const originUrl = parseOrigin(input.origin);
  if (!originUrl || !originUrl.hostname.includes('.')) {
    return { ok: false, error: 'invalid-origin' };
  }

  const queryParam = input.queryParam.trim() || DEFAULT_QUERY_PARAM;
  if (input.pattern === 'query' && !/^[a-zA-Z0-9_-]{1,32}$/.test(queryParam)) {
    return { ok: false, error: 'invalid-query-param' };
  }

  const uniqueCodes: string[] = [];
  const seen = new Set<string>();
  for (const rawCode of input.codes) {
    const code = rawCode.trim();
    if (!code) continue;
    const key = code.toLowerCase();
    if (key === 'x-default' || seen.has(key)) continue;
    seen.add(key);
    uniqueCodes.push(code);
  }

  if (uniqueCodes.length === 0) {
    return { ok: false, error: 'empty-codes' };
  }

  const totalCount = uniqueCodes.length + (input.includeXDefault ? 1 : 0);
  if (totalCount > MAX_ENTRIES) {
    return { ok: false, error: 'too-many-entries' };
  }

  const slugNormalized = normalizeSlug(input.slug);
  const slugUrl = new URL(slugNormalized, originUrl.origin);
  const baseHost = originUrl.hostname.replace(/^www\./i, '');
  const protocol = originUrl.protocol;
  const portSuffix = originUrl.port ? `:${originUrl.port}` : '';
  const pathPart = slugUrl.pathname;
  const existingParams = slugUrl.searchParams;

  const entries: HreflangEntry[] = uniqueCodes.map((code, index) => {
    const segment = input.lowercasePath ? code.toLowerCase() : code;
    let builtUrl = '';

    if (input.pattern === 'subfolder') {
      const target = new URL(originUrl.origin);
      target.pathname = `/${segment}${pathPart}`;
      existingParams.forEach((value, key) => {
        target.searchParams.append(key, value);
      });
      builtUrl = target.href;
    } else if (input.pattern === 'subdomain') {
      const sub = segment.toLowerCase();
      const target = new URL(`${protocol}//${sub}.${baseHost}${portSuffix}`);
      target.pathname = pathPart;
      existingParams.forEach((value, key) => {
        target.searchParams.append(key, value);
      });
      builtUrl = target.href;
    } else {
      const target = new URL(originUrl.origin);
      target.pathname = pathPart;
      existingParams.forEach((value, key) => {
        if (key !== queryParam) target.searchParams.append(key, value);
      });
      target.searchParams.set(queryParam, code);
      builtUrl = target.href;
    }

    return {
      id: `bulk-${index + 1}-${code.toLowerCase()}`,
      code,
      url: builtUrl,
      hasReturnTags: true,
    };
  });

  if (input.includeXDefault) {
    const fallback = new URL(originUrl.origin);
    fallback.pathname = pathPart;
    existingParams.forEach((value, key) => {
      if (input.pattern !== 'query' || key !== queryParam) {
        fallback.searchParams.append(key, value);
      }
    });
    entries.push({
      id: 'bulk-x-default',
      code: 'x-default',
      url: fallback.href,
      hasReturnTags: true,
    });
  }

  return { ok: true, entries };
}

export function auditHreflangCluster(
  entries: readonly HreflangEntry[],
  options: {
    activeEntryId?: string;
    includeCanonical?: boolean;
    canonicalOverride?: string;
  } = {},
): AuditResult {
  const issues: ValidationIssue[] = [];
  const includeCanonical = options.includeCanonical ?? true;
  const canonicalOverride = (options.canonicalOverride ?? '').trim();

  if (entries.length === 0) {
    issues.push({ id: 'cluster-empty', severity: 'error', code: 'empty-cluster' });
    return {
      validEntries: [],
      issues,
      errorCount: 1,
      warningCount: 0,
      infoCount: 0,
      score: 0,
      hasXDefault: false,
      canonicalStatus: includeCanonical ? 'ok' : 'missing',
      reciprocalPairs: 0,
      totalDirectedPairs: 0,
      reciprocalRate: 0,
      matrixEntries: [],
      matrix: [],
    };
  }

  const seenCodes = new Map<string, string>();
  const seenLocaleUrls = new Map<string, string>();
  const xDefaultUrls: { id: string; url: string }[] = [];
  const validEntries: HreflangEntry[] = [];
  let hasXDefault = false;

  for (const entry of entries) {
    const codeCheck = validateHreflangCode(entry.code, entry.id);
    const urlCheck = validateEntryUrl(entry.url, entry.id);

    issues.push(...codeCheck.issues, ...urlCheck.issues);

    if (codeCheck.valid && codeCheck.normalized === 'x-default') {
      hasXDefault = true;
      if (urlCheck.normalized) {
        xDefaultUrls.push({ id: entry.id, url: urlCheck.normalized });
      }
    }

    if (codeCheck.normalized) {
      const prevCodeEntry = seenCodes.get(codeCheck.normalized);
      if (prevCodeEntry) {
        issues.push({
          id: `${entry.id}-duplicate-code`,
          entryId: entry.id,
          severity: 'error',
          code: 'duplicate-code',
          entryCode: entry.code.trim(),
        });
      } else {
        seenCodes.set(codeCheck.normalized, entry.id);
      }
    }

    if (urlCheck.normalized && codeCheck.normalized !== 'x-default') {
      const prevUrlCode = seenLocaleUrls.get(urlCheck.normalized);
      if (prevUrlCode) {
        issues.push({
          id: `${entry.id}-duplicate-url`,
          entryId: entry.id,
          severity: 'error',
          code: 'duplicate-url',
          entryCode: entry.code.trim(),
          detail: prevUrlCode,
        });
      } else {
        seenLocaleUrls.set(urlCheck.normalized, entry.code.trim());
      }
    }

    if (codeCheck.valid && urlCheck.valid) {
      validEntries.push({
        id: entry.id,
        code: entry.code.trim(),
        url: entry.url.trim(),
        hasReturnTags: entry.hasReturnTags,
      });
    }
  }

  for (const xd of xDefaultUrls) {
    const matchedCode = seenLocaleUrls.get(xd.url);
    if (matchedCode) {
      issues.push({
        id: `${xd.id}-x-default-shared`,
        entryId: xd.id,
        severity: 'info',
        code: 'x-default-shared',
        entryCode: 'x-default',
        detail: matchedCode,
      });
    }
  }

  if (!hasXDefault) {
    issues.push({
      id: 'cluster-missing-x-default',
      severity: 'warning',
      code: 'missing-x-default',
    });
  }

  const activeEntry =
    validEntries.find((entry) => entry.id === options.activeEntryId) ?? validEntries[0];

  let canonicalStatus: 'ok' | 'missing' | 'mismatch' = 'ok';
  if (!includeCanonical) {
    canonicalStatus = 'missing';
    issues.push({
      id: 'cluster-missing-canonical',
      severity: 'warning',
      code: 'missing-canonical',
    });
  } else if (activeEntry && canonicalOverride) {
    const activeNorm = normalizeUrlForCompare(activeEntry.url);
    const overrideNorm = normalizeUrlForCompare(canonicalOverride);
    if (!overrideNorm || overrideNorm !== activeNorm) {
      canonicalStatus = 'mismatch';
      issues.push({
        id: 'cluster-canonical-mismatch',
        entryId: activeEntry.id,
        severity: 'error',
        code: 'canonical-mismatch',
        entryCode: activeEntry.code,
        suggestion: activeEntry.url,
      });
    }
  }

  const matrixEntries = validEntries.slice(0, 12);
  let reciprocalPairs = 0;
  let totalDirectedPairs = 0;

  const matrix: MatrixCell[][] = validEntries.map((fromEntry) =>
    validEntries.map((toEntry) => {
      if (fromEntry.id === toEntry.id) {
        return {
          fromId: fromEntry.id,
          toId: toEntry.id,
          status: fromEntry.hasReturnTags ? 'self' : 'missing',
        };
      }
      totalDirectedPairs += 1;
      if (fromEntry.hasReturnTags && toEntry.hasReturnTags) {
        reciprocalPairs += 1;
        return { fromId: fromEntry.id, toId: toEntry.id, status: 'reciprocal' };
      }
      if (fromEntry.hasReturnTags && !toEntry.hasReturnTags) {
        return { fromId: fromEntry.id, toId: toEntry.id, status: 'one-way' };
      }
      return { fromId: fromEntry.id, toId: toEntry.id, status: 'missing' };
    }),
  );

  for (const entry of validEntries) {
    if (!entry.hasReturnTags && validEntries.length > 1) {
      issues.push({
        id: `${entry.id}-non-reciprocal`,
        entryId: entry.id,
        severity: 'error',
        code: 'non-reciprocal',
        entryCode: entry.code,
      });
    }
  }

  const reciprocalRate =
    totalDirectedPairs > 0
      ? reciprocalPairs / totalDirectedPairs
      : validEntries.length === 1 && validEntries[0].hasReturnTags
        ? 1
        : 0;

  const errorIssues: ValidationIssue[] = issues.filter((item) => item.severity === 'error');
  const warningIssues: ValidationIssue[] = issues.filter((item) => item.severity === 'warning');
  const infoIssues: ValidationIssue[] = issues.filter((item) => item.severity === 'info');

  const rawScore = 100 - errorIssues.length * 20 - warningIssues.length * 8;
  const score = Math.max(0, Math.min(100, rawScore));

  return {
    validEntries,
    issues,
    errorCount: errorIssues.length,
    warningCount: warningIssues.length,
    infoCount: infoIssues.length,
    score,
    hasXDefault,
    canonicalStatus,
    reciprocalPairs,
    totalDirectedPairs,
    reciprocalRate,
    matrixEntries,
    matrix: matrix.slice(0, matrixEntries.length).map((row) => row.slice(0, matrixEntries.length)),
  };
}

export function escapeAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export function generateHtmlTags(
  entries: readonly HreflangEntry[],
  options: {
    activeEntryId?: string;
    includeCanonical?: boolean;
    canonicalOverride?: string;
  } = {},
): string {
  if (entries.length === 0) return '';
  const includeCanonical = options.includeCanonical ?? true;
  const activeEntry = entries.find((entry) => entry.id === options.activeEntryId) ?? entries[0];
  const canonicalUrl = (options.canonicalOverride ?? '').trim() || activeEntry.url;
  const lines: string[] = [];

  if (includeCanonical && canonicalUrl) {
    lines.push(`<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`);
  }

  for (const entry of entries) {
    lines.push(
      `<link rel="alternate" hreflang="${escapeAttr(entry.code)}" href="${escapeAttr(entry.url)}" />`,
    );
  }

  return lines.join('\n');
}

export function generateXmlSitemap(entries: readonly HreflangEntry[]): string {
  if (entries.length === 0) return '';
  const uniqueLocs: string[] = [];
  const seenLocs = new Set<string>();

  for (const entry of entries) {
    const key = normalizeUrlForCompare(entry.url) ?? entry.url;
    if (!seenLocs.has(key)) {
      seenLocs.add(key);
      uniqueLocs.push(entry.url);
    }
  }

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ];

  for (const loc of uniqueLocs) {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(loc)}</loc>`);
    for (const entry of entries) {
      lines.push(
        `    <xhtml:link rel="alternate" hreflang="${escapeXml(entry.code)}" href="${escapeXml(entry.url)}" />`,
      );
    }
    lines.push('  </url>');
  }

  lines.push('</urlset>');
  return lines.join('\n');
}

export function generateHttpLinkHeader(
  entries: readonly HreflangEntry[],
  mode: HttpHeaderMode = 'header',
): string {
  if (entries.length === 0) return '';
  const parts = entries.map(
    (entry) => `<${entry.url}>; rel="alternate"; hreflang="${entry.code.replaceAll('"', '')}"`,
  );
  const value = parts.join(', ');
  if (mode === 'nginx') {
    const escaped = value.replaceAll("'", "\\'");
    return `add_header Link '${escaped}';`;
  }
  return `Link: ${value}`;
}

export function getOutputMeta(format: OutputFormat): { filename: string; mimeType: string } {
  if (format === 'xml') {
    return { filename: 'hreflang-sitemap.xml', mimeType: 'application/xml' };
  }
  if (format === 'http') {
    return { filename: 'hreflang-link-header.txt', mimeType: 'text/plain' };
  }
  return { filename: 'hreflang-tags.html', mimeType: 'text/html' };
}
