export const MAX_INPUT_LENGTH = 500_000;
export const MAX_LINES = 60_000;
export const SITEMAP_MAX_URLS = 50_000;
export const SITEMAP_MAX_BYTES = 52_428_800; // 50 MiB uncompressed sitemaps.org limit
export const MAX_LOC_LENGTH = 2_048;

export const DOWNLOAD_SITEMAP_FILENAME = 'sitemap.xml';
export const DOWNLOAD_INDEX_FILENAME = 'sitemap-index.xml';
export const DOWNLOAD_URLS_FILENAME = 'urls.txt';

export const VALID_CHANGEFREQS = [
  'always',
  'hourly',
  'daily',
  'weekly',
  'monthly',
  'yearly',
  'never',
] as const;

export type ChangeFreq = (typeof VALID_CHANGEFREQS)[number];
export type TrailingSlashMode = 'keep' | 'strip' | 'add';
export type LastModMode = 'none' | 'today' | 'custom';
export type XmlFormatMode = 'pretty' | 'minified';

export type ParseErrorCode =
  | 'inputTooLong'
  | 'tooManyLines'
  | 'invalidCustomLastMod'
  | 'invalidPriority'
  | 'invalidChunkSize'
  | 'invalidHreflangLocales'
  | 'invalidIndexBaseUrl';

export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export type DiagnosticCode =
  | 'invalidUrl'
  | 'nonHttpProtocol'
  | 'duplicateUrl'
  | 'upgradedHttps'
  | 'strippedHash'
  | 'strippedQuery'
  | 'normalizedSlash'
  | 'invalidLastMod'
  | 'invalidChangeFreq'
  | 'invalidPriority'
  | 'urlTooLong';

export type UrlDiagnostic = {
  line: number;
  severity: DiagnosticSeverity;
  code: DiagnosticCode;
  raw: string;
  normalized?: string;
  duplicateOfLine?: number;
  detail?: string;
};

export type HreflangAlternate = {
  hreflang: string;
  href: string;
};

export type SitemapEntry = {
  loc: string;
  lastmod?: string;
  changefreq?: ChangeFreq;
  priority?: string;
  alternates?: HreflangAlternate[];
  sourceLine: number;
};

export type SitemapOptions = {
  enforceHttps: boolean;
  trailingSlash: TrailingSlashMode;
  stripQuery: boolean;
  stripHash: boolean;
  deduplicate: boolean;
  sortAlphabetically: boolean;
  defaultLastModMode: LastModMode;
  defaultLastModCustom: string;
  todayDate: string;
  defaultChangeFreq: ChangeFreq | '';
  defaultPriority: string;
  hreflangEnabled: boolean;
  hreflangLocales: string;
  hreflangDefault: string;
  hreflangStripExistingPrefix: boolean;
  hreflangOmitDefaultPrefix: boolean;
  chunkSize: number;
  indexBaseUrl: string;
  indexFilenamePrefix: string;
  format: XmlFormatMode;
  includeDeclaration: boolean;
};

export type SitemapFile = {
  filename: string;
  xml: string;
  urlCount: number;
  byteSize: number;
  exceedsByteLimit: boolean;
  exceedsUrlLimit: boolean;
};

export type SitemapStats = {
  inputLines: number;
  validUrls: number;
  duplicatesRemoved: number;
  invalidCount: number;
  normalizedCount: number;
  totalByteSize: number;
  maxFileByteSize: number;
  fileCount: number;
  hasHreflang: boolean;
  exceedsLimit: boolean;
};

export type SitemapResult =
  | {
      ok: true;
      entries: SitemapEntry[];
      diagnostics: UrlDiagnostic[];
      files: SitemapFile[];
      indexXml: string | null;
      indexByteSize: number;
      cleanUrlsText: string;
      stats: SitemapStats;
    }
  | {
      ok: false;
      error: ParseErrorCode;
    };

export const SAMPLE_URLS = [
  'https://example.com/',
  'https://example.com/pricing',
  'http://example.com/features#overview',
  'https://example.com/docs/getting-started',
  'https://example.com/blog/launch-notes,2026-03-15,monthly,0.8',
  'https://example.com/pricing/',
  'https://example.com/contact',
].join('\n');

export function getDefaultOptions(todayDate: string): SitemapOptions {
  return {
    enforceHttps: true,
    trailingSlash: 'strip',
    stripQuery: false,
    stripHash: true,
    deduplicate: true,
    sortAlphabetically: false,
    defaultLastModMode: 'none',
    defaultLastModCustom: todayDate,
    todayDate,
    defaultChangeFreq: '',
    defaultPriority: '',
    hreflangEnabled: false,
    hreflangLocales: 'en, vi, ja',
    hreflangDefault: 'en',
    hreflangStripExistingPrefix: true,
    hreflangOmitDefaultPrefix: false,
    chunkSize: SITEMAP_MAX_URLS,
    indexBaseUrl: '',
    indexFilenamePrefix: 'sitemap',
    format: 'pretty',
    includeDeclaration: true,
  };
}

const XML_CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;

export function escapeXml(value: string): string {
  return value
    .replace(XML_CONTROL_CHARS, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const textEncoder = new TextEncoder();

export function utf8ByteLength(value: string): number {
  return textEncoder.encode(value).byteLength;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const W3C_DATETIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

function isRealCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidIsoDate(value: string): boolean {
  const trimmed = value.trim();
  const dateMatch = ISO_DATE_RE.exec(trimmed);
  if (dateMatch) {
    return isRealCalendarDate(
      Number(dateMatch[1]),
      Number(dateMatch[2]),
      Number(dateMatch[3]),
    );
  }
  const dateTimeMatch = W3C_DATETIME_RE.exec(trimmed);
  if (dateTimeMatch) {
    return isRealCalendarDate(
      Number(dateTimeMatch[1]),
      Number(dateTimeMatch[2]),
      Number(dateTimeMatch[3]),
    );
  }
  return false;
}

export function isValidDateOnly(value: string): boolean {
  const trimmed = value.trim();
  const dateMatch = ISO_DATE_RE.exec(trimmed);
  if (!dateMatch) return false;
  return isRealCalendarDate(
    Number(dateMatch[1]),
    Number(dateMatch[2]),
    Number(dateMatch[3]),
  );
}

export function parsePriority(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^(?:0(?:\.\d+)?|1(?:\.0+)?|\.\d+)$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0 || num > 1) return null;
  return num.toFixed(1);
}

const VALID_CHANGEFREQ_SET: ReadonlySet<string> = new Set(VALID_CHANGEFREQS);

function isChangeFreq(value: string): value is ChangeFreq {
  return VALID_CHANGEFREQ_SET.has(value);
}

const LOCALE_TAG_RE = /^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/i;

function normalizeLocaleTag(tag: string): string {
  const parts = tag.split('-');
  return parts
    .map((part, index) => {
      if (index === 0) return part.toLowerCase();
      if (part.length === 2 && /^[a-zA-Z]{2}$/.test(part)) return part.toUpperCase();
      if (part.length === 4 && /^[a-zA-Z]{4}$/.test(part)) {
        return part[0].toUpperCase() + part.slice(1).toLowerCase();
      }
      return part.toLowerCase();
    })
    .join('-');
}

export function parseHreflangLocales(raw: string): string[] | null {
  const tokens = raw
    .split(/[,\s;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length === 0) return null;

  const seen = new Set<string>();
  const result: string[] = [];
  for (const token of tokens) {
    if (!LOCALE_TAG_RE.test(token)) return null;
    const normalized = normalizeLocaleTag(token);
    const key = normalized.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(normalized);
    }
  }
  return result.length > 0 ? result : null;
}

export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function isCsvHeaderRow(fields: string[]): boolean {
  if (fields.length < 2) return false;
  const first = fields[0].toLowerCase();
  const second = fields[1].toLowerCase();
  const urlHeaders = new Set(['url', 'loc', 'location', 'link', 'address']);
  const metaHeaders = new Set(['lastmod', 'last_mod', 'modified', 'changefreq', 'priority']);
  return urlHeaders.has(first) && metaHeaders.has(second);
}

function normalizeUrlString(
  rawUrl: string,
  options: SitemapOptions,
  line: number,
  diagnostics: UrlDiagnostic[],
): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    diagnostics.push({
      line,
      severity: 'error',
      code: 'invalidUrl',
      raw: rawUrl,
    });
    return null;
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol !== 'http:' && protocol !== 'https:') {
    diagnostics.push({
      line,
      severity: 'error',
      code: 'nonHttpProtocol',
      raw: rawUrl,
      detail: protocol,
    });
    return null;
  }

  const hadHash = parsed.hash.length > 0;
  const hadQuery = parsed.search.length > 0;
  const originalPath = parsed.pathname;

  if (options.enforceHttps && protocol === 'http:') {
    parsed.protocol = 'https:';
    diagnostics.push({
      line,
      severity: 'info',
      code: 'upgradedHttps',
      raw: rawUrl,
    });
  }

  if (options.stripHash && hadHash) {
    parsed.hash = '';
    diagnostics.push({
      line,
      severity: 'info',
      code: 'strippedHash',
      raw: rawUrl,
    });
  }

  if (options.stripQuery && hadQuery) {
    parsed.search = '';
    diagnostics.push({
      line,
      severity: 'info',
      code: 'strippedQuery',
      raw: rawUrl,
    });
  }

  if (options.trailingSlash === 'strip' && parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
    parsed.pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    if (parsed.pathname !== originalPath) {
      diagnostics.push({
        line,
        severity: 'info',
        code: 'normalizedSlash',
        raw: rawUrl,
      });
    }
  } else if (options.trailingSlash === 'add' && !parsed.pathname.endsWith('/')) {
    const lastSegment = parsed.pathname.split('/').pop() ?? '';
    const looksLikeFile = /\.[a-z0-9]{1,8}$/i.test(lastSegment);
    if (!looksLikeFile) {
      parsed.pathname = parsed.pathname + '/';
      diagnostics.push({
        line,
        severity: 'info',
        code: 'normalizedSlash',
        raw: rawUrl,
      });
    }
  }

  const finalUrl = parsed.toString();
  if (finalUrl.length > MAX_LOC_LENGTH) {
    diagnostics.push({
      line,
      severity: 'warning',
      code: 'urlTooLong',
      raw: rawUrl,
      normalized: finalUrl,
      detail: String(finalUrl.length),
    });
  }

  return finalUrl;
}

function buildLocalizedUrl(
  baseEntryUrl: string,
  targetLocale: string,
  localeLowerSet: ReadonlySet<string>,
  options: SitemapOptions,
  defaultLocaleLower: string,
): string {
  const parsed = new URL(baseEntryUrl);
  const rawSegments = parsed.pathname.split('/').filter(Boolean);
  let restSegments = rawSegments;

  if (
    options.hreflangStripExistingPrefix &&
    rawSegments.length > 0 &&
    localeLowerSet.has(rawSegments[0].toLowerCase())
  ) {
    restSegments = rawSegments.slice(1);
  }

  const omitPrefix =
    options.hreflangOmitDefaultPrefix &&
    defaultLocaleLower !== '' &&
    targetLocale.toLowerCase() === defaultLocaleLower;

  const targetSegments = omitPrefix ? restSegments : [targetLocale.toLowerCase(), ...restSegments];
  const hadTrailingSlash = parsed.pathname.endsWith('/');

  let nextPath = targetSegments.length === 0 ? '/' : '/' + targetSegments.join('/');
  if (options.trailingSlash === 'add') {
    if (!nextPath.endsWith('/')) {
      const last = targetSegments[targetSegments.length - 1] ?? '';
      if (!/\.[a-z0-9]{1,8}$/i.test(last)) {
        nextPath += '/';
      }
    }
  } else if (options.trailingSlash === 'keep' && hadTrailingSlash && !nextPath.endsWith('/')) {
    nextPath += '/';
  }

  parsed.pathname = nextPath;
  return parsed.toString();
}

function sanitizeFilenamePrefix(prefix: string): string {
  const cleaned = prefix
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'sitemap';
}

function renderUrlsetXml(
  entries: SitemapEntry[],
  hasHreflang: boolean,
  format: XmlFormatMode,
  includeDeclaration: boolean,
): string {
  const nl = format === 'pretty' ? '\n' : '';
  const ind1 = format === 'pretty' ? '  ' : '';
  const ind2 = format === 'pretty' ? '    ' : '';

  const parts: string[] = [];
  if (includeDeclaration) {
    parts.push('<?xml version="1.0" encoding="UTF-8"?>');
  }

  const openTag = hasHreflang
    ? '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'
    : '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
  parts.push(openTag);

  for (const entry of entries) {
    const inner: string[] = [`${ind2}<loc>${escapeXml(entry.loc)}</loc>`];
    if (entry.lastmod) {
      inner.push(`${ind2}<lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
    }
    if (entry.changefreq) {
      inner.push(`${ind2}<changefreq>${escapeXml(entry.changefreq)}</changefreq>`);
    }
    if (entry.priority) {
      inner.push(`${ind2}<priority>${escapeXml(entry.priority)}</priority>`);
    }
    if (entry.alternates && entry.alternates.length > 0) {
      for (const alt of entry.alternates) {
        inner.push(
          `${ind2}<xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}" />`,
        );
      }
    }
    parts.push(`${ind1}<url>${nl}${inner.join(nl)}${nl}${ind1}</url>`);
  }

  parts.push('</urlset>');
  return parts.join(nl);
}

function renderSitemapIndexXml(
  baseOrigin: string,
  filenames: string[],
  lastmod: string | undefined,
  format: XmlFormatMode,
  includeDeclaration: boolean,
): string {
  const nl = format === 'pretty' ? '\n' : '';
  const ind1 = format === 'pretty' ? '  ' : '';
  const ind2 = format === 'pretty' ? '    ' : '';
  const trimmedBase = baseOrigin.replace(/\/+$/, '');

  const parts: string[] = [];
  if (includeDeclaration) {
    parts.push('<?xml version="1.0" encoding="UTF-8"?>');
  }
  parts.push('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');

  for (const filename of filenames) {
    const loc = `${trimmedBase}/${filename}`;
    const inner: string[] = [`${ind2}<loc>${escapeXml(loc)}</loc>`];
    if (lastmod) {
      inner.push(`${ind2}<lastmod>${escapeXml(lastmod)}</lastmod>`);
    }
    parts.push(`${ind1}<sitemap>${nl}${inner.join(nl)}${nl}${ind1}</sitemap>`);
  }

  parts.push('</sitemapindex>');
  return parts.join(nl);
}

export function generateSitemap(input: string, options: SitemapOptions): SitemapResult {
  if (input.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: 'inputTooLong' };
  }

  const rawLines = input.split(/\r?\n/);
  if (rawLines.length > MAX_LINES) {
    return { ok: false, error: 'tooManyLines' };
  }

  let defaultLastMod: string | undefined;
  if (options.defaultLastModMode === 'today') {
    if (options.todayDate && isValidDateOnly(options.todayDate)) {
      defaultLastMod = options.todayDate.trim();
    }
  } else if (options.defaultLastModMode === 'custom') {
    const custom = options.defaultLastModCustom.trim();
    if (!custom || !isValidDateOnly(custom)) {
      return { ok: false, error: 'invalidCustomLastMod' };
    }
    defaultLastMod = custom;
  }

  let defaultPriority: string | undefined;
  if (options.defaultPriority.trim() !== '') {
    const parsedPriority = parsePriority(options.defaultPriority);
    if (parsedPriority === null) {
      return { ok: false, error: 'invalidPriority' };
    }
    defaultPriority = parsedPriority;
  }

  const chunkSize = Math.floor(options.chunkSize);
  if (!Number.isFinite(chunkSize) || chunkSize < 1 || chunkSize > SITEMAP_MAX_URLS) {
    return { ok: false, error: 'invalidChunkSize' };
  }

  let hreflangLocales: string[] = [];
  if (options.hreflangEnabled) {
    const parsedLocales = parseHreflangLocales(options.hreflangLocales);
    if (!parsedLocales) {
      return { ok: false, error: 'invalidHreflangLocales' };
    }
    hreflangLocales = parsedLocales;
  }

  let normalizedIndexBase = '';
  if (options.indexBaseUrl.trim() !== '') {
    try {
      const parsedBase = new URL(options.indexBaseUrl.trim());
      if (parsedBase.protocol !== 'http:' && parsedBase.protocol !== 'https:') {
        return { ok: false, error: 'invalidIndexBaseUrl' };
      }
      normalizedIndexBase = parsedBase.toString().replace(/\/+$/, '');
    } catch {
      return { ok: false, error: 'invalidIndexBaseUrl' };
    }
  }

  const diagnostics: UrlDiagnostic[] = [];
  const baseEntries: SitemapEntry[] = [];
  const seenUrls = new Map<string, number>();

  let inputLines = 0;
  let duplicatesRemoved = 0;
  let invalidCount = 0;
  let normalizedCount = 0;
  let headerChecked = false;

  for (let i = 0; i < rawLines.length; i++) {
    const lineNum = i + 1;
    const trimmed = rawLines[i].trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const fields = trimmed.includes(',') ? parseCsvLine(trimmed) : [trimmed];
    if (!headerChecked) {
      headerChecked = true;
      if (isCsvHeaderRow(fields)) {
        continue;
      }
    }

    inputLines++;
    const rawUrl = fields[0];
    const lineDiagStart = diagnostics.length;
    const normalizedUrl = normalizeUrlString(rawUrl, options, lineNum, diagnostics);

    if (!normalizedUrl) {
      invalidCount++;
      continue;
    }

    const hadNormalization = diagnostics
      .slice(lineDiagStart)
      .some(
        (d) =>
          d.code === 'upgradedHttps' ||
          d.code === 'strippedHash' ||
          d.code === 'strippedQuery' ||
          d.code === 'normalizedSlash',
      );
    if (hadNormalization) normalizedCount++;

    if (options.deduplicate) {
      const existingLine = seenUrls.get(normalizedUrl);
      if (existingLine !== undefined) {
        duplicatesRemoved++;
        diagnostics.push({
          line: lineNum,
          severity: 'warning',
          code: 'duplicateUrl',
          raw: rawUrl,
          normalized: normalizedUrl,
          duplicateOfLine: existingLine,
        });
        continue;
      }
      seenUrls.set(normalizedUrl, lineNum);
    }

    let lastmod = defaultLastMod;
    if (fields[1] && fields[1].trim() !== '') {
      const rawLastMod = fields[1].trim();
      if (isValidIsoDate(rawLastMod)) {
        lastmod = rawLastMod;
      } else {
        diagnostics.push({
          line: lineNum,
          severity: 'warning',
          code: 'invalidLastMod',
          raw: rawUrl,
          detail: rawLastMod,
        });
      }
    }

    let changefreq: ChangeFreq | undefined =
      options.defaultChangeFreq !== '' ? options.defaultChangeFreq : undefined;
    if (fields[2] && fields[2].trim() !== '') {
      const rawFreq = fields[2].trim().toLowerCase();
      if (isChangeFreq(rawFreq)) {
        changefreq = rawFreq;
      } else {
        diagnostics.push({
          line: lineNum,
          severity: 'warning',
          code: 'invalidChangeFreq',
          raw: rawUrl,
          detail: fields[2].trim(),
        });
      }
    }

    let priority = defaultPriority;
    if (fields[3] && fields[3].trim() !== '') {
      const parsedLinePriority = parsePriority(fields[3]);
      if (parsedLinePriority !== null) {
        priority = parsedLinePriority;
      } else {
        diagnostics.push({
          line: lineNum,
          severity: 'warning',
          code: 'invalidPriority',
          raw: rawUrl,
          detail: fields[3].trim(),
        });
      }
    }

    baseEntries.push({
      loc: normalizedUrl,
      lastmod,
      changefreq,
      priority,
      sourceLine: lineNum,
    });
  }

  let finalEntries: SitemapEntry[] = baseEntries;
  let hasHreflang = false;

  if (options.hreflangEnabled && hreflangLocales.length > 0 && baseEntries.length > 0) {
    hasHreflang = true;
    const localeLowerSet = new Set(hreflangLocales.map((l) => l.toLowerCase()));
    const rawDefault = options.hreflangDefault.trim().toLowerCase();
    const defaultLocaleMatch =
      rawDefault && localeLowerSet.has(rawDefault) ? rawDefault : '';

    const expanded: SitemapEntry[] = [];
    const seenExpanded = new Set<string>();

    for (const entry of baseEntries) {
      const alternates: HreflangAlternate[] = hreflangLocales.map((localeTag) => ({
        hreflang: localeTag,
        href: buildLocalizedUrl(entry.loc, localeTag, localeLowerSet, options, defaultLocaleMatch),
      }));

      if (defaultLocaleMatch) {
        const defaultAlt = alternates.find(
          (alt) => alt.hreflang.toLowerCase() === defaultLocaleMatch,
        );
        if (defaultAlt) {
          alternates.push({ hreflang: 'x-default', href: defaultAlt.href });
        }
      }

      for (const alt of alternates) {
        if (alt.hreflang === 'x-default') continue;
        if (options.deduplicate && seenExpanded.has(alt.href)) continue;
        seenExpanded.add(alt.href);
        expanded.push({
          loc: alt.href,
          lastmod: entry.lastmod,
          changefreq: entry.changefreq,
          priority: entry.priority,
          alternates,
          sourceLine: entry.sourceLine,
        });
      }
    }
    finalEntries = expanded;
  }

  if (options.sortAlphabetically) {
    finalEntries = [...finalEntries].sort((a, b) => a.loc.localeCompare(b.loc));
  }

  const files: SitemapFile[] = [];
  let indexXml: string | null = null;
  let indexByteSize = 0;

  if (finalEntries.length > 0) {
    const needsSplit = finalEntries.length > chunkSize;
    const prefix = sanitizeFilenamePrefix(options.indexFilenamePrefix);

    if (!needsSplit) {
      const xml = renderUrlsetXml(
        finalEntries,
        hasHreflang,
        options.format,
        options.includeDeclaration,
      );
      const byteSize = utf8ByteLength(xml);
      files.push({
        filename: DOWNLOAD_SITEMAP_FILENAME,
        xml,
        urlCount: finalEntries.length,
        byteSize,
        exceedsByteLimit: byteSize > SITEMAP_MAX_BYTES,
        exceedsUrlLimit: finalEntries.length > SITEMAP_MAX_URLS,
      });
    } else {
      const chunkFilenames: string[] = [];
      let part = 1;
      for (let i = 0; i < finalEntries.length; i += chunkSize) {
        const slice = finalEntries.slice(i, i + chunkSize);
        const filename = `${prefix}-${part}.xml`;
        chunkFilenames.push(filename);
        const xml = renderUrlsetXml(
          slice,
          hasHreflang,
          options.format,
          options.includeDeclaration,
        );
        const byteSize = utf8ByteLength(xml);
        files.push({
          filename,
          xml,
          urlCount: slice.length,
          byteSize,
          exceedsByteLimit: byteSize > SITEMAP_MAX_BYTES,
          exceedsUrlLimit: slice.length > SITEMAP_MAX_URLS,
        });
        part++;
      }

      const fallbackOrigin = new URL(finalEntries[0].loc).origin;
      const effectiveBase = normalizedIndexBase || fallbackOrigin;
      indexXml = renderSitemapIndexXml(
        effectiveBase,
        chunkFilenames,
        defaultLastMod,
        options.format,
        options.includeDeclaration,
      );
      indexByteSize = utf8ByteLength(indexXml);
    }
  }

  let totalByteSize = indexByteSize;
  let maxFileByteSize = indexByteSize;
  let exceedsLimit = indexByteSize > SITEMAP_MAX_BYTES;
  for (const file of files) {
    totalByteSize += file.byteSize;
    if (file.byteSize > maxFileByteSize) maxFileByteSize = file.byteSize;
    if (file.exceedsByteLimit || file.exceedsUrlLimit) exceedsLimit = true;
  }

  const cleanUrlsText = finalEntries.map((entry) => entry.loc).join('\n');

  return {
    ok: true,
    entries: finalEntries,
    diagnostics,
    files,
    indexXml,
    indexByteSize,
    cleanUrlsText,
    stats: {
      inputLines,
      validUrls: finalEntries.length,
      duplicatesRemoved,
      invalidCount,
      normalizedCount,
      totalByteSize,
      maxFileByteSize,
      fileCount: files.length,
      hasHreflang,
      exceedsLimit,
    },
  };
}
