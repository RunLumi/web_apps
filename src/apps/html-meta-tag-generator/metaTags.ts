export type OgType = 'website' | 'article' | 'product';
export type TwitterCardType = 'summary_large_image' | 'summary';
export type MaxImagePreview = 'large' | 'standard' | 'none';
export type PresetId = 'saas' | 'blog' | 'product' | 'docs';
export type ExportTab = 'html' | 'nextjs' | 'json';
export type AuditStatus = 'pass' | 'warn' | 'fail';

export interface HreflangEntry {
  lang: string;
  url: string;
}

export interface MetaTagState {
  // Core SEO
  title: string;
  description: string;
  canonicalUrl: string;
  language: string;
  author: string;
  viewport: string;
  // Robots
  robotsIndex: boolean;
  robotsFollow: boolean;
  robotsNoarchive: boolean;
  robotsNosnippet: boolean;
  robotsMaxSnippet: string;
  robotsMaxImagePreview: MaxImagePreview;
  // Theme color
  themeColorLight: string;
  themeColorDark: string;
  // Open Graph
  ogType: OgType;
  ogTitle: string;
  ogDescription: string;
  ogUrl: string;
  ogSiteName: string;
  ogLocale: string;
  ogImage: string;
  ogImageWidth: string;
  ogImageHeight: string;
  ogImageAlt: string;
  // Article fields (when ogType === 'article')
  articlePublishedTime: string;
  articleModifiedTime: string;
  articleAuthor: string;
  articleSection: string;
  // Twitter / X Card
  twitterCard: TwitterCardType;
  twitterSite: string;
  twitterCreator: string;
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
  twitterImageAlt: string;
  // Hreflang
  hreflangs: HreflangEntry[];
  hreflangXDefault: string;
}

export interface PixelMeasurement {
  chars: number;
  pixels: number;
  limitDesktop: number;
  limitMobile?: number;
  ratioDesktop: number;
  ratioMobile?: number;
  status: 'empty' | 'short' | 'optimal' | 'truncated';
  mobileTruncated?: boolean;
  truncatedDesktopText: string;
  truncatedMobileText?: string;
}

export type AuditCode =
  | 'title_missing'
  | 'title_short'
  | 'title_optimal'
  | 'title_long'
  | 'desc_missing'
  | 'desc_short'
  | 'desc_optimal'
  | 'desc_mobile_warn'
  | 'desc_long'
  | 'canonical_missing'
  | 'canonical_invalid'
  | 'canonical_http'
  | 'canonical_https'
  | 'robots_no_index'
  | 'robots_nofollow'
  | 'robots_ok'
  | 'og_image_missing'
  | 'og_image_invalid'
  | 'og_image_incomplete'
  | 'og_image_ok'
  | 'og_core_ok'
  | 'og_core_incomplete'
  | 'og_core_missing'
  | 'twitter_ok'
  | 'twitter_incomplete'
  | 'twitter_invalid_handle'
  | 'theme_ok'
  | 'theme_missing'
  | 'theme_invalid'
  | 'hreflang_none'
  | 'hreflang_ok'
  | 'hreflang_invalid'
  | 'hreflang_duplicate'
  | 'hreflang_no_self'
  | 'hreflang_no_default'
  | 'article_date_invalid'
  | 'article_date_order';

export interface AuditCheck {
  id: string;
  status: AuditStatus;
  points: number;
  maxPoints: number;
  code: AuditCode;
  detail?: string;
}

export interface AuditResult {
  score: number;
  maxScore: number;
  passedCount: number;
  warningCount: number;
  failedCount: number;
  checks: AuditCheck[];
  grade: 'excellent' | 'good' | 'needs_work' | 'critical';
}

export const TITLE_MIN_PX = 250;
export const TITLE_MAX_PX = 600;
export const DESC_MIN_PX = 380;
export const DESC_MOBILE_MAX_PX = 680;
export const DESC_DESKTOP_MAX_PX = 920;
export const DEFAULT_VIEWPORT = 'width=device-width, initial-scale=1';
export const MAX_HREFLANG_LINKS = 20;
export const MAX_TEXT_LENGTH = 600;
export const MAX_URL_LENGTH = 500;

export const OG_TYPES: readonly OgType[] = ['website', 'article', 'product'];
export const TWITTER_CARDS: readonly TwitterCardType[] = ['summary_large_image', 'summary'];
export const MAX_IMAGE_PREVIEWS: readonly MaxImagePreview[] = ['large', 'standard', 'none'];
export const PRESET_IDS: readonly PresetId[] = ['saas', 'blog', 'product', 'docs'];

// Approximate Arial/Roboto advance widths at 20px (SERP title) in px.
const ARIAL_20_WIDTHS: Record<string, number> = {
  ' ': 5.6, '!': 5.6, '"': 7.1, '#': 11.1, '$': 11.1, '%': 17.8, '&': 13.3, "'": 3.8,
  '(': 6.7, ')': 6.7, '*': 7.8, '+': 11.7, ',': 5.6, '-': 6.7, '.': 5.6, '/': 5.6,
  '0': 11.1, '1': 11.1, '2': 11.1, '3': 11.1, '4': 11.1, '5': 11.1, '6': 11.1, '7': 11.1,
  '8': 11.1, '9': 11.1, ':': 5.6, ';': 5.6, '<': 11.7, '=': 11.7, '>': 11.7, '?': 11.1,
  '@': 20.3,
  'A': 13.3, 'B': 13.3, 'C': 14.4, 'D': 14.4, 'E': 13.3, 'F': 12.2, 'G': 15.6, 'H': 14.4,
  'I': 5.6, 'J': 10.0, 'K': 13.3, 'L': 11.1, 'M': 16.7, 'N': 14.4, 'O': 15.6, 'P': 13.3,
  'Q': 15.6, 'R': 14.4, 'S': 13.3, 'T': 12.2, 'U': 14.4, 'V': 13.3, 'W': 18.9, 'X': 13.3,
  'Y': 13.3, 'Z': 12.2,
  '[': 5.6, '\\': 5.6, ']': 5.6, '^': 9.4, '_': 11.1, '`': 6.7,
  'a': 11.1, 'b': 11.1, 'c': 10.0, 'd': 11.1, 'e': 11.1, 'f': 5.6, 'g': 11.1, 'h': 11.1,
  'i': 4.4, 'j': 4.4, 'k': 10.0, 'l': 4.4, 'm': 16.7, 'n': 11.1, 'o': 11.1, 'p': 11.1,
  'q': 11.1, 'r': 6.7, 's': 10.0, 't': 5.6, 'u': 11.1, 'v': 10.0, 'w': 14.4, 'x': 10.0,
  'y': 10.0, 'z': 10.0,
  '{': 6.7, '|': 5.2, '}': 6.7, '~': 11.7,
  '–': 11.1, '—': 20.0, '·': 5.6, '…': 20.0, '“': 6.7, '”': 6.7, '‘': 4.4, '’': 4.4,
  'đ': 11.1, 'Đ': 14.4, 'ł': 4.4, 'Ł': 11.1, 'ß': 12.2, 'ı': 4.4,
};

const CJK_WIDE_RE = /[\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/;

function charWidthPx(ch: string, fontSize: 20 | 14): number {
  const scale = fontSize / 20;
  if (CJK_WIDE_RE.test(ch)) {
    return 19.5 * scale;
  }
  const direct = ARIAL_20_WIDTHS[ch];
  if (direct !== undefined) {
    return direct * scale;
  }
  const base = ch.normalize('NFD').replace(/\p{M}/gu, '');
  if (base.length === 1 && ARIAL_20_WIDTHS[base] !== undefined) {
    return ARIAL_20_WIDTHS[base] * scale;
  }
  if (base === '') {
    return 0;
  }
  return 11.1 * scale;
}

/**
 * Estimates rendered text width in CSS pixels using Arial glyph advance widths.
 */
export function measureTextPixels(text: string, fontSize: 20 | 14): number {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return 0;
  let total = 0;
  for (const ch of clean) {
    total += charWidthPx(ch, fontSize);
  }
  return Math.round(total);
}

/**
 * Truncates text at a word boundary so it fits inside `maxPx` including an ellipsis.
 */
export function truncateToPixels(text: string, fontSize: 20 | 14, maxPx: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (measureTextPixels(clean, fontSize) <= maxPx) return clean;

  const ellipsis = '…';
  const ellipsisWidth = charWidthPx(ellipsis, fontSize);
  const budget = Math.max(0, maxPx - ellipsisWidth);

  let width = 0;
  let cutIndex = 0;
  let lastSpace = -1;
  const chars = Array.from(clean);

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i] ?? '';
    const w = charWidthPx(ch, fontSize);
    if (width + w > budget) break;
    width += w;
    cutIndex = i + 1;
    if (ch === ' ') lastSpace = i;
  }

  const end = lastSpace > Math.floor(cutIndex * 0.6) ? lastSpace : cutIndex;
  return chars.slice(0, end).join('').trimEnd() + ellipsis;
}

export function measureTitle(title: string): PixelMeasurement {
  const clean = title.replace(/\s+/g, ' ').trim();
  const pixels = measureTextPixels(clean, 20);
  const ratioDesktop = Math.min(2, pixels / TITLE_MAX_PX);
  let status: PixelMeasurement['status'] = 'optimal';
  if (!clean) status = 'empty';
  else if (pixels < TITLE_MIN_PX) status = 'short';
  else if (pixels > TITLE_MAX_PX) status = 'truncated';

  return {
    chars: Array.from(clean).length,
    pixels,
    limitDesktop: TITLE_MAX_PX,
    ratioDesktop,
    status,
    truncatedDesktopText: truncateToPixels(clean, 20, TITLE_MAX_PX),
  };
}

export function measureDescription(description: string): PixelMeasurement {
  const clean = description.replace(/\s+/g, ' ').trim();
  const pixels = measureTextPixels(clean, 14);
  const ratioDesktop = Math.min(2, pixels / DESC_DESKTOP_MAX_PX);
  const ratioMobile = Math.min(2, pixels / DESC_MOBILE_MAX_PX);
  let status: PixelMeasurement['status'] = 'optimal';
  if (!clean) status = 'empty';
  else if (pixels < DESC_MIN_PX) status = 'short';
  else if (pixels > DESC_DESKTOP_MAX_PX) status = 'truncated';

  return {
    chars: Array.from(clean).length,
    pixels,
    limitDesktop: DESC_DESKTOP_MAX_PX,
    limitMobile: DESC_MOBILE_MAX_PX,
    ratioDesktop,
    ratioMobile,
    status,
    mobileTruncated: pixels > DESC_MOBILE_MAX_PX,
    truncatedDesktopText: truncateToPixels(clean, 14, DESC_DESKTOP_MAX_PX),
    truncatedMobileText: truncateToPixels(clean, 14, DESC_MOBILE_MAX_PX),
  };
}

/**
 * Escapes text for safe inclusion inside double-quoted HTML attribute values and HTML text nodes.
 */
export function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function escapeHtmlText(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return false;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isHttpsUrl(raw: string): boolean {
  if (!isValidHttpUrl(raw)) return false;
  try {
    return new URL(raw.trim()).protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidHexColor(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed);
}

export function isValidTwitterHandle(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^@[A-Za-z0-9_]{1,15}$/.test(trimmed);
}

export function isValidHreflangCode(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase() === 'x-default') return true;
  return /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,4})*$/.test(trimmed);
}

export function isValidIsoDate(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/.test(trimmed)) {
    return false;
  }
  const ts = Date.parse(trimmed);
  return Number.isFinite(ts);
}

export function parsePositiveInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function extractDomainDisplay(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'runlumi.app';
  try {
    const u = new URL(trimmed);
    return u.hostname;
  } catch {
    return trimmed.replace(/^https?:\/\//i, '').split('/')[0] || 'runlumi.app';
  }
}

export function extractBreadcrumbDisplay(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'runlumi.app';
  try {
    const u = new URL(trimmed);
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length === 0) return u.origin;
    return `${u.origin} › ${parts.slice(0, 3).join(' › ')}`;
  } catch {
    return trimmed;
  }
}

export function buildRobotsContent(state: MetaTagState): string {
  const parts: string[] = [];
  parts.push(state.robotsIndex ? 'index' : 'noindex');
  parts.push(state.robotsFollow ? 'follow' : 'nofollow');
  if (state.robotsNoarchive) parts.push('noarchive');
  if (state.robotsNosnippet) parts.push('nosnippet');
  const maxSnippet = state.robotsMaxSnippet.trim();
  if (maxSnippet !== '' && /^-?\d+$/.test(maxSnippet) && !state.robotsNosnippet) {
    parts.push(`max-snippet:${maxSnippet}`);
  }
  if (state.robotsMaxImagePreview && !state.robotsNosnippet) {
    parts.push(`max-image-preview:${state.robotsMaxImagePreview}`);
  }
  return parts.join(', ');
}

export function resolveEffectiveMeta(state: MetaTagState) {
  const title = state.title.trim();
  const description = state.description.trim();
  const canonicalUrl = state.canonicalUrl.trim();
  const ogTitle = state.ogTitle.trim() || title;
  const ogDescription = state.ogDescription.trim() || description;
  const ogUrl = state.ogUrl.trim() || canonicalUrl;
  const ogImage = state.ogImage.trim();
  const ogImageAlt = state.ogImageAlt.trim();
  const twitterTitle = state.twitterTitle.trim() || ogTitle;
  const twitterDescription = state.twitterDescription.trim() || ogDescription;
  const twitterImage = state.twitterImage.trim() || ogImage;
  const twitterImageAlt = state.twitterImageAlt.trim() || ogImageAlt;
  const robots = buildRobotsContent(state);

  return {
    title,
    description,
    canonicalUrl,
    ogTitle,
    ogDescription,
    ogUrl,
    ogImage,
    ogImageAlt,
    twitterTitle,
    twitterDescription,
    twitterImage,
    twitterImageAlt,
    robots,
  };
}

function normalizeUrlForCompare(raw: string): string {
  const trimmed = raw.trim();
  try {
    const u = new URL(trimmed);
    const cleanPath = u.pathname === '/' ? '/' : u.pathname.replace(/\/+$/, '');
    return `${u.protocol}//${u.host.toLowerCase()}${cleanPath}${u.search}`;
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, '');
  }
}

/**
 * Runs a transparent 100-point SEO completeness audit across core SEO,
 * robots safety, Open Graph, Twitter/X Card, theme-color, and hreflang links.
 */
export function auditMetaTags(state: MetaTagState): AuditResult {
  const checks: AuditCheck[] = [];
  const eff = resolveEffectiveMeta(state);
  const titleMeasure = measureTitle(eff.title);
  const descMeasure = measureDescription(eff.description);

  // 1. Title (18 pts)
  if (titleMeasure.status === 'empty') {
    checks.push({ id: 'title', status: 'fail', points: 0, maxPoints: 18, code: 'title_missing' });
  } else if (titleMeasure.status === 'short') {
    checks.push({
      id: 'title',
      status: 'warn',
      points: 10,
      maxPoints: 18,
      code: 'title_short',
      detail: `${titleMeasure.pixels}px`,
    });
  } else if (titleMeasure.status === 'truncated') {
    checks.push({
      id: 'title',
      status: 'warn',
      points: 12,
      maxPoints: 18,
      code: 'title_long',
      detail: `${titleMeasure.pixels}px`,
    });
  } else {
    checks.push({
      id: 'title',
      status: 'pass',
      points: 18,
      maxPoints: 18,
      code: 'title_optimal',
      detail: `${titleMeasure.pixels}px`,
    });
  }

  // 2. Description (16 pts)
  if (descMeasure.status === 'empty') {
    checks.push({ id: 'description', status: 'fail', points: 0, maxPoints: 16, code: 'desc_missing' });
  } else if (descMeasure.status === 'short') {
    checks.push({
      id: 'description',
      status: 'warn',
      points: 9,
      maxPoints: 16,
      code: 'desc_short',
      detail: `${descMeasure.pixels}px`,
    });
  } else if (descMeasure.status === 'truncated') {
    checks.push({
      id: 'description',
      status: 'warn',
      points: 10,
      maxPoints: 16,
      code: 'desc_long',
      detail: `${descMeasure.pixels}px`,
    });
  } else if (descMeasure.mobileTruncated) {
    checks.push({
      id: 'description',
      status: 'pass',
      points: 16,
      maxPoints: 16,
      code: 'desc_mobile_warn',
      detail: `${descMeasure.pixels}px`,
    });
  } else {
    checks.push({
      id: 'description',
      status: 'pass',
      points: 16,
      maxPoints: 16,
      code: 'desc_optimal',
      detail: `${descMeasure.pixels}px`,
    });
  }

  // 3. Canonical URL (14 pts)
  if (!eff.canonicalUrl) {
    checks.push({ id: 'canonical', status: 'fail', points: 0, maxPoints: 14, code: 'canonical_missing' });
  } else if (!isValidHttpUrl(eff.canonicalUrl)) {
    checks.push({ id: 'canonical', status: 'fail', points: 0, maxPoints: 14, code: 'canonical_invalid' });
  } else if (!isHttpsUrl(eff.canonicalUrl)) {
    checks.push({ id: 'canonical', status: 'warn', points: 7, maxPoints: 14, code: 'canonical_http' });
  } else {
    checks.push({ id: 'canonical', status: 'pass', points: 14, maxPoints: 14, code: 'canonical_https' });
  }

  // 4. Robots (10 pts)
  if (!state.robotsIndex) {
    checks.push({ id: 'robots', status: 'fail', points: 0, maxPoints: 10, code: 'robots_no_index' });
  } else if (!state.robotsFollow) {
    checks.push({ id: 'robots', status: 'warn', points: 5, maxPoints: 10, code: 'robots_nofollow' });
  } else {
    checks.push({ id: 'robots', status: 'pass', points: 10, maxPoints: 10, code: 'robots_ok' });
  }

  // 5. Open Graph Image + Dimensions + Alt (14 pts)
  if (!eff.ogImage) {
    checks.push({ id: 'og_image', status: 'fail', points: 0, maxPoints: 14, code: 'og_image_missing' });
  } else if (!isValidHttpUrl(eff.ogImage)) {
    checks.push({ id: 'og_image', status: 'fail', points: 0, maxPoints: 14, code: 'og_image_invalid' });
  } else {
    let imgPts = 6;
    if (isHttpsUrl(eff.ogImage)) imgPts += 2;
    const w = parsePositiveInt(state.ogImageWidth);
    const h = parsePositiveInt(state.ogImageHeight);
    const hasDims = w !== null && h !== null && w >= 600 && h >= 315;
    if (hasDims) imgPts += 3;
    const hasAlt = eff.ogImageAlt.length > 0;
    if (hasAlt) imgPts += 3;

    if (imgPts === 14) {
      checks.push({
        id: 'og_image',
        status: 'pass',
        points: 14,
        maxPoints: 14,
        code: 'og_image_ok',
        detail: `${w}×${h}`,
      });
    } else {
      checks.push({
        id: 'og_image',
        status: 'warn',
        points: imgPts,
        maxPoints: 14,
        code: 'og_image_incomplete',
      });
    }
  }

  // 6. Open Graph Core (10 pts)
  let ogPts = 0;
  if (eff.ogTitle) ogPts += 2;
  if (eff.ogDescription) ogPts += 2;
  if (eff.ogUrl && isValidHttpUrl(eff.ogUrl)) ogPts += 2;
  if (state.ogSiteName.trim()) ogPts += 2;
  if (state.ogLocale.trim()) ogPts += 2;
  checks.push({
    id: 'og_core',
    status: ogPts === 10 ? 'pass' : ogPts >= 4 ? 'warn' : 'fail',
    points: ogPts,
    maxPoints: 10,
    code: ogPts === 10 ? 'og_core_ok' : ogPts >= 4 ? 'og_core_incomplete' : 'og_core_missing',
  });

  // 7. Twitter / X Card (10 pts)
  const siteRaw = state.twitterSite.trim();
  const creatorRaw = state.twitterCreator.trim();
  const siteInvalid = siteRaw.length > 0 && !isValidTwitterHandle(siteRaw);
  const creatorInvalid = creatorRaw.length > 0 && !isValidTwitterHandle(creatorRaw);
  let twPts = 4; // card type is always valid enum
  if (!siteInvalid && siteRaw.length > 0) twPts += 3;
  if (!creatorInvalid && creatorRaw.length > 0) twPts += 3;
  if (siteInvalid || creatorInvalid) {
    checks.push({
      id: 'twitter',
      status: 'fail',
      points: twPts,
      maxPoints: 10,
      code: 'twitter_invalid_handle',
    });
  } else if (twPts === 10) {
    checks.push({ id: 'twitter', status: 'pass', points: 10, maxPoints: 10, code: 'twitter_ok' });
  } else {
    checks.push({
      id: 'twitter',
      status: 'warn',
      points: twPts,
      maxPoints: 10,
      code: 'twitter_incomplete',
    });
  }

  // 8. Theme color (4 pts)
  const lightRaw = state.themeColorLight.trim();
  const darkRaw = state.themeColorDark.trim();
  const lightInvalid = lightRaw.length > 0 && !isValidHexColor(lightRaw);
  const darkInvalid = darkRaw.length > 0 && !isValidHexColor(darkRaw);
  if (lightInvalid || darkInvalid) {
    checks.push({ id: 'theme_color', status: 'fail', points: 0, maxPoints: 4, code: 'theme_invalid' });
  } else if (lightRaw) {
    checks.push({ id: 'theme_color', status: 'pass', points: 4, maxPoints: 4, code: 'theme_ok' });
  } else {
    checks.push({ id: 'theme_color', status: 'warn', points: 2, maxPoints: 4, code: 'theme_missing' });
  }

  // 9. Hreflang Alternates (4 pts)
  const nonEmptyHreflangs = state.hreflangs.filter(
    (entry) => entry.lang.trim().length > 0 || entry.url.trim().length > 0,
  );
  if (nonEmptyHreflangs.length === 0) {
    checks.push({ id: 'hreflang', status: 'pass', points: 4, maxPoints: 4, code: 'hreflang_none' });
  } else {
    const seenCodes = new Set<string>();
    let hasInvalid = false;
    let hasDuplicate = false;
    let hasSelf = false;
    const pageLang = state.language.trim().toLowerCase();
    const normCanonical = eff.canonicalUrl ? normalizeUrlForCompare(eff.canonicalUrl) : '';

    for (const entry of nonEmptyHreflangs) {
      const code = entry.lang.trim().toLowerCase();
      const href = entry.url.trim();
      if (!isValidHreflangCode(code) || !isHttpsUrl(href)) {
        hasInvalid = true;
      }
      if (code && seenCodes.has(code)) {
        hasDuplicate = true;
      }
      seenCodes.add(code);
      if (
        normCanonical &&
        normalizeUrlForCompare(href) === normCanonical &&
        (code === pageLang || (pageLang && code.startsWith(pageLang + '-')))
      ) {
        hasSelf = true;
      }
    }

    const xDefaultValid =
      state.hreflangXDefault.trim().length > 0 && isHttpsUrl(state.hreflangXDefault.trim());

    if (hasInvalid) {
      checks.push({ id: 'hreflang', status: 'fail', points: 0, maxPoints: 4, code: 'hreflang_invalid' });
    } else if (hasDuplicate) {
      checks.push({
        id: 'hreflang',
        status: 'fail',
        points: 0,
        maxPoints: 4,
        code: 'hreflang_duplicate',
      });
    } else if (!hasSelf) {
      checks.push({
        id: 'hreflang',
        status: 'warn',
        points: 2,
        maxPoints: 4,
        code: 'hreflang_no_self',
      });
    } else if (!xDefaultValid) {
      checks.push({
        id: 'hreflang',
        status: 'warn',
        points: 2,
        maxPoints: 4,
        code: 'hreflang_no_default',
      });
    } else {
      checks.push({
        id: 'hreflang',
        status: 'pass',
        points: 4,
        maxPoints: 4,
        code: 'hreflang_ok',
        detail: `${nonEmptyHreflangs.length}`,
      });
    }
  }

  // Optional Article Date Sanity Penalties (do not inflate maxScore above 100)
  let penalty = 0;
  if (state.ogType === 'article') {
    const pub = state.articlePublishedTime.trim();
    const mod = state.articleModifiedTime.trim();
    const pubBad = pub.length > 0 && !isValidIsoDate(pub);
    const modBad = mod.length > 0 && !isValidIsoDate(mod);
    if (pubBad || modBad) {
      penalty += 4;
      checks.push({
        id: 'article_dates',
        status: 'fail',
        points: 0,
        maxPoints: 0,
        code: 'article_date_invalid',
      });
    } else if (pub && mod && Date.parse(mod) < Date.parse(pub)) {
      penalty += 3;
      checks.push({
        id: 'article_dates',
        status: 'warn',
        points: 0,
        maxPoints: 0,
        code: 'article_date_order',
      });
    }
  }

  const rawScore = checks.reduce((sum, c) => sum + c.points, 0) - penalty;
  const score = Math.max(0, Math.min(100, rawScore));
  const passedCount = checks.filter((c) => c.status === 'pass').length;
  const warningCount = checks.filter((c) => c.status === 'warn').length;
  const failedCount = checks.filter((c) => c.status === 'fail').length;

  let grade: AuditResult['grade'] = 'critical';
  if (score >= 90) grade = 'excellent';
  else if (score >= 75) grade = 'good';
  else if (score >= 50) grade = 'needs_work';

  return {
    score,
    maxScore: 100,
    passedCount,
    warningCount,
    failedCount,
    checks,
    grade,
  };
}

/**
 * Generates properly escaped HTML <head> meta, link, Open Graph, Twitter Card,
 * theme-color, article, and hreflang tags.
 */
export function buildHtmlHeadTags(state: MetaTagState): string {
  const eff = resolveEffectiveMeta(state);
  const lines: string[] = [];

  lines.push('<meta charset="utf-8" />');
  const viewport = state.viewport.trim() || DEFAULT_VIEWPORT;
  lines.push(`<meta name="viewport" content="${escapeHtmlAttr(viewport)}" />`);

  if (eff.title) {
    lines.push(`<title>${escapeHtmlText(eff.title)}</title>`);
  }
  if (eff.description) {
    lines.push(`<meta name="description" content="${escapeHtmlAttr(eff.description)}" />`);
  }
  if (state.author.trim()) {
    lines.push(`<meta name="author" content="${escapeHtmlAttr(state.author.trim())}" />`);
  }
  lines.push(`<meta name="robots" content="${escapeHtmlAttr(eff.robots)}" />`);

  const light = state.themeColorLight.trim();
  const dark = state.themeColorDark.trim();
  if (light && dark && isValidHexColor(light) && isValidHexColor(dark)) {
    lines.push(
      `<meta name="theme-color" content="${escapeHtmlAttr(light)}" media="(prefers-color-scheme: light)" />`,
    );
    lines.push(
      `<meta name="theme-color" content="${escapeHtmlAttr(dark)}" media="(prefers-color-scheme: dark)" />`,
    );
  } else if (light && isValidHexColor(light)) {
    lines.push(`<meta name="theme-color" content="${escapeHtmlAttr(light)}" />`);
  } else if (dark && isValidHexColor(dark)) {
    lines.push(`<meta name="theme-color" content="${escapeHtmlAttr(dark)}" />`);
  }

  if (eff.canonicalUrl) {
    lines.push(`<link rel="canonical" href="${escapeHtmlAttr(eff.canonicalUrl)}" />`);
  }

  // Hreflang alternates
  const validHreflangs = state.hreflangs.filter(
    (entry) => entry.lang.trim().length > 0 && entry.url.trim().length > 0,
  );
  if (validHreflangs.length > 0) {
    lines.push('');
    for (const entry of validHreflangs) {
      lines.push(
        `<link rel="alternate" hreflang="${escapeHtmlAttr(entry.lang.trim())}" href="${escapeHtmlAttr(entry.url.trim())}" />`,
      );
    }
    if (state.hreflangXDefault.trim()) {
      lines.push(
        `<link rel="alternate" hreflang="x-default" href="${escapeHtmlAttr(state.hreflangXDefault.trim())}" />`,
      );
    }
  }

  // Open Graph
  lines.push('');
  lines.push('<!-- Open Graph -->');
  lines.push(`<meta property="og:type" content="${escapeHtmlAttr(state.ogType)}" />`);
  if (eff.ogTitle) {
    lines.push(`<meta property="og:title" content="${escapeHtmlAttr(eff.ogTitle)}" />`);
  }
  if (eff.ogDescription) {
    lines.push(
      `<meta property="og:description" content="${escapeHtmlAttr(eff.ogDescription)}" />`,
    );
  }
  if (eff.ogUrl) {
    lines.push(`<meta property="og:url" content="${escapeHtmlAttr(eff.ogUrl)}" />`);
  }
  if (state.ogSiteName.trim()) {
    lines.push(
      `<meta property="og:site_name" content="${escapeHtmlAttr(state.ogSiteName.trim())}" />`,
    );
  }
  if (state.ogLocale.trim()) {
    lines.push(`<meta property="og:locale" content="${escapeHtmlAttr(state.ogLocale.trim())}" />`);
  }
  if (eff.ogImage) {
    lines.push(`<meta property="og:image" content="${escapeHtmlAttr(eff.ogImage)}" />`);
    const w = parsePositiveInt(state.ogImageWidth);
    const h = parsePositiveInt(state.ogImageHeight);
    if (w !== null) {
      lines.push(`<meta property="og:image:width" content="${w}" />`);
    }
    if (h !== null) {
      lines.push(`<meta property="og:image:height" content="${h}" />`);
    }
    if (eff.ogImageAlt) {
      lines.push(`<meta property="og:image:alt" content="${escapeHtmlAttr(eff.ogImageAlt)}" />`);
    }
  }

  // Article specifics
  if (state.ogType === 'article') {
    if (state.articlePublishedTime.trim()) {
      lines.push(
        `<meta property="article:published_time" content="${escapeHtmlAttr(state.articlePublishedTime.trim())}" />`,
      );
    }
    if (state.articleModifiedTime.trim()) {
      lines.push(
        `<meta property="article:modified_time" content="${escapeHtmlAttr(state.articleModifiedTime.trim())}" />`,
      );
    }
    if (state.articleAuthor.trim()) {
      lines.push(
        `<meta property="article:author" content="${escapeHtmlAttr(state.articleAuthor.trim())}" />`,
      );
    }
    if (state.articleSection.trim()) {
      lines.push(
        `<meta property="article:section" content="${escapeHtmlAttr(state.articleSection.trim())}" />`,
      );
    }
  }

  // Twitter / X Card
  lines.push('');
  lines.push('<!-- Twitter / X Card -->');
  lines.push(`<meta name="twitter:card" content="${escapeHtmlAttr(state.twitterCard)}" />`);
  if (state.twitterSite.trim()) {
    lines.push(
      `<meta name="twitter:site" content="${escapeHtmlAttr(state.twitterSite.trim())}" />`,
    );
  }
  if (state.twitterCreator.trim()) {
    lines.push(
      `<meta name="twitter:creator" content="${escapeHtmlAttr(state.twitterCreator.trim())}" />`,
    );
  }
  if (eff.twitterTitle) {
    lines.push(`<meta name="twitter:title" content="${escapeHtmlAttr(eff.twitterTitle)}" />`);
  }
  if (eff.twitterDescription) {
    lines.push(
      `<meta name="twitter:description" content="${escapeHtmlAttr(eff.twitterDescription)}" />`,
    );
  }
  if (eff.twitterImage) {
    lines.push(`<meta name="twitter:image" content="${escapeHtmlAttr(eff.twitterImage)}" />`);
  }
  if (eff.twitterImageAlt) {
    lines.push(
      `<meta name="twitter:image:alt" content="${escapeHtmlAttr(eff.twitterImageAlt)}" />`,
    );
  }

  return lines.join('\n');
}

/**
 * Generates a TypeScript Next.js App Router `export const metadata: Metadata = { ... }` snippet.
 */
export function buildNextJsMetadata(state: MetaTagState): string {
  const eff = resolveEffectiveMeta(state);
  const metadata: Record<string, unknown> = {};

  if (eff.title) metadata.title = eff.title;
  if (eff.description) metadata.description = eff.description;
  if (state.author.trim()) metadata.authors = [{ name: state.author.trim() }];

  const alternates: Record<string, unknown> = {};
  if (eff.canonicalUrl) alternates.canonical = eff.canonicalUrl;
  const languages: Record<string, string> = {};
  for (const entry of state.hreflangs) {
    const code = entry.lang.trim();
    const href = entry.url.trim();
    if (code && href) languages[code] = href;
  }
  if (state.hreflangXDefault.trim()) {
    languages['x-default'] = state.hreflangXDefault.trim();
  }
  if (Object.keys(languages).length > 0) {
    alternates.languages = languages;
  }
  if (Object.keys(alternates).length > 0) {
    metadata.alternates = alternates;
  }

  const robotsObj: Record<string, unknown> = {
    index: state.robotsIndex,
    follow: state.robotsFollow,
    noarchive: state.robotsNoarchive || undefined,
    nosnippet: state.robotsNosnippet || undefined,
  };
  if (!state.robotsNosnippet) {
    const maxSnippet = state.robotsMaxSnippet.trim();
    if (maxSnippet !== '' && /^-?\d+$/.test(maxSnippet)) {
      robotsObj['max-snippet'] = Number(maxSnippet);
    }
    robotsObj['max-image-preview'] = state.robotsMaxImagePreview;
  }
  metadata.robots = cleanUndefined(robotsObj);

  const openGraph: Record<string, unknown> = {
    type: state.ogType === 'product' ? 'website' : state.ogType,
    title: eff.ogTitle || undefined,
    description: eff.ogDescription || undefined,
    url: eff.ogUrl || undefined,
    siteName: state.ogSiteName.trim() || undefined,
    locale: state.ogLocale.trim() || undefined,
  };
  if (eff.ogImage) {
    const w = parsePositiveInt(state.ogImageWidth);
    const h = parsePositiveInt(state.ogImageHeight);
    openGraph.images = [
      cleanUndefined({
        url: eff.ogImage,
        width: w ?? undefined,
        height: h ?? undefined,
        alt: eff.ogImageAlt || undefined,
      }),
    ];
  }
  if (state.ogType === 'article') {
    if (state.articlePublishedTime.trim()) {
      openGraph.publishedTime = state.articlePublishedTime.trim();
    }
    if (state.articleModifiedTime.trim()) {
      openGraph.modifiedTime = state.articleModifiedTime.trim();
    }
    if (state.articleAuthor.trim()) {
      openGraph.authors = [state.articleAuthor.trim()];
    }
    if (state.articleSection.trim()) {
      openGraph.section = state.articleSection.trim();
    }
  }
  metadata.openGraph = cleanUndefined(openGraph);

  const twitter: Record<string, unknown> = {
    card: state.twitterCard,
    site: state.twitterSite.trim() || undefined,
    creator: state.twitterCreator.trim() || undefined,
    title: eff.twitterTitle || undefined,
    description: eff.twitterDescription || undefined,
    images: eff.twitterImage
      ? [
          eff.twitterImageAlt
            ? { url: eff.twitterImage, alt: eff.twitterImageAlt }
            : eff.twitterImage,
        ]
      : undefined,
  };
  metadata.twitter = cleanUndefined(twitter);

  const light = state.themeColorLight.trim();
  const dark = state.themeColorDark.trim();
  const viewportLines: string[] = [];
  if ((light && isValidHexColor(light)) || (dark && isValidHexColor(dark))) {
    const colors: Array<Record<string, string>> = [];
    if (light && isValidHexColor(light)) {
      colors.push({ media: '(prefers-color-scheme: light)', color: light });
    }
    if (dark && isValidHexColor(dark)) {
      colors.push({ media: '(prefers-color-scheme: dark)', color: dark });
    }
    viewportLines.push(
      `export const viewport: Viewport = ${JSON.stringify({ themeColor: colors }, null, 2)};`,
    );
  }

  const header =
    viewportLines.length > 0
      ? "import type { Metadata, Viewport } from 'next';\n\n"
      : "import type { Metadata } from 'next';\n\n";

  return (
    header +
    `export const metadata: Metadata = ${JSON.stringify(metadata, null, 2)};` +
    (viewportLines.length > 0 ? `\n\n${viewportLines.join('\n')}` : '')
  );
}

/**
 * Generates an Astro Layout SEO props object ready to spread into a BaseLayout component.
 */
export function buildAstroPropsSnippet(state: MetaTagState): string {
  const eff = resolveEffectiveMeta(state);
  const props: Record<string, unknown> = {
    lang: state.language.trim() || 'en',
    title: eff.title,
    description: eff.description,
    canonical: eff.canonicalUrl,
    robots: eff.robots,
    themeColor: state.themeColorLight.trim() || undefined,
    themeColorDark: state.themeColorDark.trim() || undefined,
    ogType: state.ogType,
    ogImage: eff.ogImage || undefined,
    ogImageWidth: parsePositiveInt(state.ogImageWidth) ?? undefined,
    ogImageHeight: parsePositiveInt(state.ogImageHeight) ?? undefined,
    ogImageAlt: eff.ogImageAlt || undefined,
    siteName: state.ogSiteName.trim() || undefined,
    locale: state.ogLocale.trim() || undefined,
    twitterCard: state.twitterCard,
    twitterSite: state.twitterSite.trim() || undefined,
    twitterCreator: state.twitterCreator.trim() || undefined,
    alternates: state.hreflangs
      .filter((entry) => entry.lang.trim() && entry.url.trim())
      .map((entry) => ({ hreflang: entry.lang.trim(), href: entry.url.trim() })),
  };
  return `---\nconst seoProps = ${JSON.stringify(cleanUndefined(props), null, 2)};\n---\n\n<BaseLayout {...seoProps} />`;
}

/**
 * Builds a complete JSON manifest including resolved values, pixel metrics,
 * Astro props, and the 0–100 SEO completeness audit report.
 */
export function buildJsonManifest(state: MetaTagState): string {
  const eff = resolveEffectiveMeta(state);
  const audit = auditMetaTags(state);
  const manifest = {
    generatedBy: 'RunLumi HTML Meta Tag & Open Graph Generator',
    metrics: {
      title: {
        chars: measureTitle(eff.title).chars,
        pixels: measureTitle(eff.title).pixels,
        limitDesktopPx: TITLE_MAX_PX,
        status: measureTitle(eff.title).status,
      },
      description: {
        chars: measureDescription(eff.description).chars,
        pixels: measureDescription(eff.description).pixels,
        limitMobilePx: DESC_MOBILE_MAX_PX,
        limitDesktopPx: DESC_DESKTOP_MAX_PX,
        status: measureDescription(eff.description).status,
      },
    },
    audit: {
      score: audit.score,
      maxScore: audit.maxScore,
      grade: audit.grade,
      passed: audit.passedCount,
      warnings: audit.warningCount,
      errors: audit.failedCount,
      checks: audit.checks,
    },
    head: {
      language: state.language.trim() || 'en',
      viewport: state.viewport.trim() || DEFAULT_VIEWPORT,
      title: eff.title,
      description: eff.description,
      canonical: eff.canonicalUrl,
      robots: eff.robots,
      author: state.author.trim() || undefined,
      themeColor: {
        light: state.themeColorLight.trim() || undefined,
        dark: state.themeColorDark.trim() || undefined,
      },
    },
    openGraph: cleanUndefined({
      type: state.ogType,
      title: eff.ogTitle,
      description: eff.ogDescription,
      url: eff.ogUrl,
      siteName: state.ogSiteName.trim() || undefined,
      locale: state.ogLocale.trim() || undefined,
      image: eff.ogImage || undefined,
      imageWidth: parsePositiveInt(state.ogImageWidth) ?? undefined,
      imageHeight: parsePositiveInt(state.ogImageHeight) ?? undefined,
      imageAlt: eff.ogImageAlt || undefined,
      publishedTime:
        state.ogType === 'article' ? state.articlePublishedTime.trim() || undefined : undefined,
      modifiedTime:
        state.ogType === 'article' ? state.articleModifiedTime.trim() || undefined : undefined,
    }),
    twitter: cleanUndefined({
      card: state.twitterCard,
      site: state.twitterSite.trim() || undefined,
      creator: state.twitterCreator.trim() || undefined,
      title: eff.twitterTitle,
      description: eff.twitterDescription,
      image: eff.twitterImage || undefined,
      imageAlt: eff.twitterImageAlt || undefined,
    }),
    hreflang: {
      alternates: state.hreflangs
        .filter((e) => e.lang.trim() && e.url.trim())
        .map((e) => ({ lang: e.lang.trim(), url: e.url.trim() })),
      xDefault: state.hreflangXDefault.trim() || undefined,
    },
  };

  return JSON.stringify(manifest, null, 2);
}

/**
 * Wraps the generated `<head>` tags into a standalone downloadable HTML5 snippet file.
 */
export function buildDownloadableHtmlDocument(state: MetaTagState): string {
  const lang = state.language.trim() || 'en';
  const tags = buildHtmlHeadTags(state)
    .split('\n')
    .map((line) => (line ? `    ${line}` : ''))
    .join('\n');
  const title = escapeHtmlText(state.title.trim() || 'Document');
  return [
    '<!doctype html>',
    `<html lang="${escapeHtmlAttr(lang)}">`,
    '  <head>',
    tags,
    '  </head>',
    '  <body>',
    `    <main><h1>${title}</h1></main>`,
    '  </body>',
    '</html>',
    '',
  ].join('\n');
}

function cleanUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== '') {
      out[k] = v;
    }
  }
  return out;
}

export function createPresetState(preset: PresetId): MetaTagState {
  switch (preset) {
    case 'saas':
      return {
        title: 'RunLumi Web Apps — Fast Browser Tools, Zero Uploads',
        description:
          'Over 270 free privacy-first browser utilities for developers, writers, and analysts. Runs locally with zero tracking or server uploads.',
        canonicalUrl: 'https://runlumi.app/webapps/',
        language: 'en',
        author: 'RunLumi Team',
        viewport: DEFAULT_VIEWPORT,
        robotsIndex: true,
        robotsFollow: true,
        robotsNoarchive: false,
        robotsNosnippet: false,
        robotsMaxSnippet: '-1',
        robotsMaxImagePreview: 'large',
        themeColorLight: '#2563eb',
        themeColorDark: '#0f172a',
        ogType: 'website',
        ogTitle: 'RunLumi Web Apps — Fast Browser Tools, Zero Uploads',
        ogDescription:
          'Free privacy-first browser utilities for developers, writers, and SEO leads. Everything executes locally in your browser.',
        ogUrl: 'https://runlumi.app/webapps/',
        ogSiteName: 'RunLumi',
        ogLocale: 'en_US',
        ogImage: 'https://runlumi.app/webapps/og/index.png',
        ogImageWidth: '1200',
        ogImageHeight: '630',
        ogImageAlt: 'RunLumi Web Apps grid preview showing developer and SEO utilities',
        articlePublishedTime: '',
        articleModifiedTime: '',
        articleAuthor: '',
        articleSection: '',
        twitterCard: 'summary_large_image',
        twitterSite: '@runlumi',
        twitterCreator: '@runlumi_team',
        twitterTitle: '',
        twitterDescription: '',
        twitterImage: '',
        twitterImageAlt: '',
        hreflangs: [
          { lang: 'en', url: 'https://runlumi.app/webapps/' },
          { lang: 'vi', url: 'https://runlumi.app/webapps/vi/' },
        ],
        hreflangXDefault: 'https://runlumi.app/webapps/',
      };

    case 'blog':
      return {
        title: 'HTML Meta Tags Checklist for Faster Indexing | RunLumi',
        description:
          'A practical technical SEO guide covering pixel-width SERP limits, Open Graph cards, canonical HTTPS rules, and hreflang self-references.',
        canonicalUrl: 'https://runlumi.app/webapps/html-meta-tag-generator/',
        language: 'en',
        author: 'Minh Nguyen',
        viewport: DEFAULT_VIEWPORT,
        robotsIndex: true,
        robotsFollow: true,
        robotsNoarchive: false,
        robotsNosnippet: false,
        robotsMaxSnippet: '-1',
        robotsMaxImagePreview: 'large',
        themeColorLight: '#0f766e',
        themeColorDark: '#111827',
        ogType: 'article',
        ogTitle: 'HTML Meta Tags Checklist for Faster Indexing',
        ogDescription:
          'Pixel-width title rules, Open Graph image sizing, Twitter cards, and common robots mistakes explained by a technical SEO lead.',
        ogUrl: 'https://runlumi.app/webapps/html-meta-tag-generator/',
        ogSiteName: 'RunLumi Engineering',
        ogLocale: 'en_US',
        ogImage: 'https://runlumi.app/webapps/og/html-meta-tag-generator.png',
        ogImageWidth: '1200',
        ogImageHeight: '630',
        ogImageAlt: 'Technical SEO checklist diagram with HTML meta tags and SERP preview',
        articlePublishedTime: '2026-10-12T08:00:00Z',
        articleModifiedTime: '2026-11-04T14:30:00Z',
        articleAuthor: 'Minh Nguyen',
        articleSection: 'Technical SEO',
        twitterCard: 'summary_large_image',
        twitterSite: '@runlumi',
        twitterCreator: '@minhseo',
        twitterTitle: '',
        twitterDescription: '',
        twitterImage: '',
        twitterImageAlt: '',
        hreflangs: [
          { lang: 'en', url: 'https://runlumi.app/webapps/html-meta-tag-generator/' },
          { lang: 'vi', url: 'https://runlumi.app/webapps/vi/html-meta-tag-generator/' },
        ],
        hreflangXDefault: 'https://runlumi.app/webapps/html-meta-tag-generator/',
      };

    case 'product':
      return {
        title: 'RunLumi JSON-LD Schema Builder — Rich Results Tool',
        description:
          'Build and validate FAQPage, Article, Product, and LocalBusiness structured data right in your browser with live SERP previews.',
        canonicalUrl: 'https://runlumi.app/webapps/json-ld-schema-generator/',
        language: 'en',
        author: 'RunLumi',
        viewport: DEFAULT_VIEWPORT,
        robotsIndex: true,
        robotsFollow: true,
        robotsNoarchive: false,
        robotsNosnippet: false,
        robotsMaxSnippet: '160',
        robotsMaxImagePreview: 'large',
        themeColorLight: '#4f46e5',
        themeColorDark: '#0b1020',
        ogType: 'product',
        ogTitle: 'JSON-LD Schema Markup Generator & Validator',
        ogDescription:
          'Generate valid Schema.org structured data, check 0–100 rich result readiness, and copy safely escaped script tags.',
        ogUrl: 'https://runlumi.app/webapps/json-ld-schema-generator/',
        ogSiteName: 'RunLumi',
        ogLocale: 'en_US',
        ogImage: 'https://runlumi.app/webapps/og/json-ld-schema-generator.png',
        ogImageWidth: '1200',
        ogImageHeight: '630',
        ogImageAlt: 'JSON-LD Schema Generator interface with Product preview card',
        articlePublishedTime: '',
        articleModifiedTime: '',
        articleAuthor: '',
        articleSection: '',
        twitterCard: 'summary_large_image',
        twitterSite: '@runlumi',
        twitterCreator: '@runlumi_dev',
        twitterTitle: '',
        twitterDescription: '',
        twitterImage: '',
        twitterImageAlt: '',
        hreflangs: [],
        hreflangXDefault: '',
      };

    case 'docs':
      return {
        title: 'RunLumi Sitemap & Robots.txt Docs — Crawl Setup',
        description:
          'Step-by-step documentation for generating XML sitemaps, configuring robots.txt rules, and avoiding accidental noindex issues.',
        canonicalUrl: 'https://runlumi.app/webapps/robots-txt-generator/',
        language: 'en',
        author: 'RunLumi Docs',
        viewport: DEFAULT_VIEWPORT,
        robotsIndex: true,
        robotsFollow: true,
        robotsNoarchive: false,
        robotsNosnippet: false,
        robotsMaxSnippet: '-1',
        robotsMaxImagePreview: 'standard',
        themeColorLight: '#0284c7',
        themeColorDark: '#0f172a',
        ogType: 'website',
        ogTitle: 'Crawl Setup Docs: Robots.txt & XML Sitemaps',
        ogDescription:
          'Reference documentation for clean indexing, crawl budgets, and multi-locale hreflang discovery.',
        ogUrl: 'https://runlumi.app/webapps/robots-txt-generator/',
        ogSiteName: 'RunLumi Docs',
        ogLocale: 'en_US',
        ogImage: 'https://runlumi.app/webapps/og/robots-txt-generator.png',
        ogImageWidth: '1200',
        ogImageHeight: '630',
        ogImageAlt: 'RunLumi documentation banner for robots.txt and sitemap setup',
        articlePublishedTime: '',
        articleModifiedTime: '',
        articleAuthor: '',
        articleSection: '',
        twitterCard: 'summary',
        twitterSite: '@runlumi',
        twitterCreator: '@runlumi_docs',
        twitterTitle: '',
        twitterDescription: '',
        twitterImage: '',
        twitterImageAlt: '',
        hreflangs: [
          { lang: 'en', url: 'https://runlumi.app/webapps/robots-txt-generator/' },
          { lang: 'vi', url: 'https://runlumi.app/webapps/vi/robots-txt-generator/' },
        ],
        hreflangXDefault: 'https://runlumi.app/webapps/robots-txt-generator/',
      };
  }
}

export function createEmptyState(): MetaTagState {
  return {
    title: '',
    description: '',
    canonicalUrl: '',
    language: 'en',
    author: '',
    viewport: DEFAULT_VIEWPORT,
    robotsIndex: true,
    robotsFollow: true,
    robotsNoarchive: false,
    robotsNosnippet: false,
    robotsMaxSnippet: '',
    robotsMaxImagePreview: 'large',
    themeColorLight: '',
    themeColorDark: '',
    ogType: 'website',
    ogTitle: '',
    ogDescription: '',
    ogUrl: '',
    ogSiteName: '',
    ogLocale: '',
    ogImage: '',
    ogImageWidth: '',
    ogImageHeight: '',
    ogImageAlt: '',
    articlePublishedTime: '',
    articleModifiedTime: '',
    articleAuthor: '',
    articleSection: '',
    twitterCard: 'summary_large_image',
    twitterSite: '',
    twitterCreator: '',
    twitterTitle: '',
    twitterDescription: '',
    twitterImage: '',
    twitterImageAlt: '',
    hreflangs: [],
    hreflangXDefault: '',
  };
}
