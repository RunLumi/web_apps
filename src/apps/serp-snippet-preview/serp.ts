export type SerpDevice = 'desktop' | 'mobile';
export type SerpTheme = 'light' | 'dark';
export type SerpFont = 'title' | 'snippet';
export type BudgetStatus = 'empty' | 'short' | 'good' | 'over';

export type DeviceBudget = {
  titleMaxPx: number;
  titleSoftCharsMin: number;
  titleSoftCharsMax: number;
  descriptionMaxPx: number;
  descriptionSoftCharsMin: number;
  descriptionSoftCharsMax: number;
};

export const SERP_BUDGETS: Record<SerpDevice, DeviceBudget> = {
  desktop: {
    titleMaxPx: 580,
    titleSoftCharsMin: 50,
    titleSoftCharsMax: 60,
    descriptionMaxPx: 920,
    descriptionSoftCharsMin: 150,
    descriptionSoftCharsMax: 160,
  },
  mobile: {
    titleMaxPx: 580,
    titleSoftCharsMin: 55,
    titleSoftCharsMax: 65,
    descriptionMaxPx: 680,
    descriptionSoftCharsMin: 110,
    descriptionSoftCharsMax: 120,
  },
};

export const SERP_LIMITS = {
  maxTitleChars: 300,
  maxDescriptionChars: 600,
  maxUrlChars: 500,
  maxDateChars: 40,
  maxKeywordChars: 120,
} as const;

export const TRUNCATION_SUFFIX = ' …';
export const DATE_SEPARATOR = ' — ';

export const DEFAULT_SAMPLE = {
  title: 'Free Image Compressor Online — Shrink PNG & JPG | Lumi',
  url: 'https://runlumi.app/webapps/image-compressor',
  description:
    'Compress images (PNG, JPG, WebP) right in your browser with zero uploads. Adjust quality, compare sizes, and download smaller files.',
  date: '',
  keyword: 'compress images',
} as const;

/**
 * Advance widths (px) calibrated to Arial 20px (Google SERP title metrics).
 * Snippet metrics (Arial 14px) scale proportionally by 14 / 20 = 0.7.
 */
const ARIAL_20PX_WIDTHS: Record<string, number> = {
  ' ': 5.6,
  '!': 5.6,
  '"': 7.1,
  '#': 11.1,
  $: 11.1,
  '%': 17.8,
  '&': 13.3,
  "'": 3.8,
  '(': 6.7,
  ')': 6.7,
  '*': 7.8,
  '+': 11.7,
  ',': 5.6,
  '-': 6.7,
  '.': 5.6,
  '/': 5.6,
  '0': 11.1,
  '1': 11.1,
  '2': 11.1,
  '3': 11.1,
  '4': 11.1,
  '5': 11.1,
  '6': 11.1,
  '7': 11.1,
  '8': 11.1,
  '9': 11.1,
  ':': 5.6,
  ';': 5.6,
  '<': 11.7,
  '=': 11.7,
  '>': 11.7,
  '?': 11.1,
  '@': 20.3,
  A: 13.3,
  B: 13.3,
  C: 14.4,
  D: 14.4,
  E: 13.3,
  F: 12.2,
  G: 15.6,
  H: 14.4,
  I: 5.6,
  J: 10.0,
  K: 13.3,
  L: 11.1,
  M: 16.7,
  N: 14.4,
  O: 15.6,
  P: 13.3,
  Q: 15.6,
  R: 14.4,
  S: 13.3,
  T: 12.2,
  U: 14.4,
  V: 13.3,
  W: 18.9,
  X: 13.3,
  Y: 13.3,
  Z: 12.2,
  '[': 5.6,
  '\\': 5.6,
  ']': 5.6,
  '^': 9.4,
  _: 11.1,
  '`': 6.7,
  a: 11.1,
  b: 11.1,
  c: 10.0,
  d: 11.1,
  e: 11.1,
  f: 5.6,
  g: 11.1,
  h: 11.1,
  i: 4.4,
  j: 4.4,
  k: 10.0,
  l: 4.4,
  m: 16.7,
  n: 11.1,
  o: 11.1,
  p: 11.1,
  q: 11.1,
  r: 6.7,
  s: 10.0,
  t: 5.6,
  u: 11.1,
  v: 10.0,
  w: 14.4,
  x: 10.0,
  y: 10.0,
  z: 10.0,
  '{': 6.7,
  '|': 5.2,
  '}': 6.7,
  '~': 11.7,
  '–': 11.1,
  '—': 20.0,
  '…': 20.0,
  '›': 6.7,
  '‹': 6.7,
  '‘': 4.4,
  '’': 4.4,
  '“': 6.7,
  '”': 6.7,
  '·': 5.6,
  '•': 7.0,
  '€': 11.1,
  '£': 11.1,
  '¥': 11.1,
  '©': 14.7,
  '®': 14.7,
  '™': 20.0,
  '°': 8.0,
  '×': 11.7,
  '÷': 11.7,
  '±': 11.0,
  ß: 12.2,
  đ: 11.1,
  Đ: 14.4,
  ł: 4.4,
  Ł: 11.1,
  æ: 17.8,
  Æ: 20.0,
  œ: 17.8,
  Œ: 20.0,
  ø: 12.2,
  Ø: 15.6,
};

const FULLWIDTH_PATTERN =
  /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE10-\uFE19\uFE30-\uFE6F\uFF01-\uFF60\uFFE0-\uFFE6]/;
const EMOJI_PATTERN = /[\p{Extended_Pictographic}]/u;
const COMBINING_MARK_PATTERN = /^\p{M}$/u;
const WIDE_CYRILLIC = new Set(['Ж', 'М', 'Ф', 'Ш', 'Щ', 'Ы', 'Ю', 'ж', 'м', 'ф', 'ш', 'щ', 'ы', 'ю']);

const DEFAULT_20PX_WIDTH = 11.1;
const FULLWIDTH_20PX_WIDTH = 20.0;
const EMOJI_20PX_WIDTH = 22.0;
const SNIPPET_SCALE = 14 / 20;

export function getCharWidthPx(char: string, font: SerpFont): number {
  if (!char) return 0;
  if (COMBINING_MARK_PATTERN.test(char)) return 0;

  const scale = font === 'title' ? 1 : SNIPPET_SCALE;

  if (char === '\t') return ARIAL_20PX_WIDTHS[' '] * 4 * scale;
  if (char === '\r' || char === '\n') return ARIAL_20PX_WIDTHS[' '] * scale;

  const direct = ARIAL_20PX_WIDTHS[char];
  if (direct !== undefined) return direct * scale;

  if (EMOJI_PATTERN.test(char)) return EMOJI_20PX_WIDTH * scale;
  if (FULLWIDTH_PATTERN.test(char)) return FULLWIDTH_20PX_WIDTH * scale;
  if (WIDE_CYRILLIC.has(char)) return 16.0 * scale;

  // Strip combining marks for accented Latin characters (e.g. Vietnamese, French, German).
  const base = char.normalize('NFD').replace(/\p{M}/gu, '');
  if (base.length === 1 && ARIAL_20PX_WIDTHS[base] !== undefined) {
    return ARIAL_20PX_WIDTHS[base] * scale;
  }

  return DEFAULT_20PX_WIDTH * scale;
}

export function normalizeInlineText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function measureTextPx(text: string, font: SerpFont): number {
  if (!text) return 0;
  let total = 0;
  for (const char of text) {
    total += getCharWidthPx(char, font);
  }
  return Math.round(total);
}

export type TruncationResult = {
  text: string;
  truncated: boolean;
  widthPx: number;
};

export function truncateAtPixelWidth(
  text: string,
  maxPx: number,
  font: SerpFont,
): TruncationResult {
  const normalized = normalizeInlineText(text);
  if (!normalized) {
    return { text: '', truncated: false, widthPx: 0 };
  }
  if (maxPx <= 0) {
    return { text: '', truncated: true, widthPx: 0 };
  }

  const fullWidth = measureTextPx(normalized, font);
  if (fullWidth <= maxPx) {
    return { text: normalized, truncated: false, widthPx: fullWidth };
  }

  let suffixWidth = 0;
  for (const ch of TRUNCATION_SUFFIX) {
    suffixWidth += getCharWidthPx(ch, font);
  }

  const available = maxPx - suffixWidth;
  if (available <= 0) {
    const trimmedSuffix = TRUNCATION_SUFFIX.trim();
    return {
      text: trimmedSuffix,
      truncated: true,
      widthPx: measureTextPx(trimmedSuffix, font),
    };
  }

  const chars = Array.from(normalized);
  let width = 0;
  let fitIndex = 0;

  for (let i = 0; i < chars.length; i += 1) {
    const chWidth = getCharWidthPx(chars[i], font);
    if (width + chWidth > available) break;
    width += chWidth;
    fitIndex = i + 1;
  }

  const prefix = chars.slice(0, fitIndex).join('');
  let cutPrefix = prefix;

  // Prefer breaking on a word boundary unless the next character is already a space or end.
  const nextChar = chars[fitIndex];
  if (nextChar !== ' ' && nextChar !== undefined) {
    const lastSpace = prefix.lastIndexOf(' ');
    if (lastSpace > 0) {
      cutPrefix = prefix.slice(0, lastSpace);
    }
  }

  cutPrefix = cutPrefix.trimEnd();
  if (!cutPrefix) {
    cutPrefix = prefix.trimEnd() || chars[0];
  }

  const output = cutPrefix + TRUNCATION_SUFFIX;
  return {
    text: output,
    truncated: true,
    widthPx: measureTextPx(output, font),
  };
}

export function evaluateBudgetStatus(widthPx: number, maxPx: number): BudgetStatus {
  if (widthPx <= 0) return 'empty';
  if (widthPx > maxPx) return 'over';
  if (widthPx < maxPx * 0.55) return 'short';
  return 'good';
}

export type ParsedBreadcrumb = {
  display: string;
  siteName: string;
  host: string;
  canonicalUrl: string;
  valid: boolean;
};

function safeDecodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function parseUrlBreadcrumb(rawUrl: string): ParsedBreadcrumb {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      display: '',
      siteName: '',
      host: '',
      canonicalUrl: '',
      valid: true,
    };
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed);
  if (hasScheme && !/^https?:\/\//i.test(trimmed)) {
    return {
      display: '',
      siteName: '',
      host: '',
      canonicalUrl: '',
      valid: false,
    };
  }

  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        display: '',
        siteName: '',
        host: '',
        canonicalUrl: '',
        valid: false,
      };
    }

    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    if (!host || !host.includes('.')) {
      return {
        display: '',
        siteName: '',
        host: '',
        canonicalUrl: '',
        valid: false,
      };
    }

    const segments = parsed.pathname
      .split('/')
      .map((s) => safeDecodeSegment(s.trim()))
      .filter(Boolean);

    const display = [host, ...segments].join(' › ');
    const siteName = host;

    return {
      display,
      siteName,
      host,
      canonicalUrl: parsed.href,
      valid: true,
    };
  } catch {
    return {
      display: '',
      siteName: '',
      host: '',
      canonicalUrl: '',
      valid: false,
    };
  }
}

export function formatBreadcrumb(rawUrl: string): string {
  return parseUrlBreadcrumb(rawUrl).display;
}

export type HighlightSegment = {
  text: string;
  highlight: boolean;
};

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function tokenizeKeywordMatches(text: string, query: string): HighlightSegment[] {
  if (!text) return [];
  const rawTerms = query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 10);

  if (rawTerms.length === 0) {
    return [{ text, highlight: false }];
  }

  const uniqueTerms = Array.from(new Set(rawTerms.map((t) => t.toLowerCase()))).sort(
    (a, b) => b.length - a.length,
  );

  const pattern = new RegExp(`(${uniqueTerms.map(escapeRegExp).join('|')})`, 'giu');
  const parts = text.split(pattern);
  const termSet = new Set(uniqueTerms);

  const segments: HighlightSegment[] = [];
  for (const part of parts) {
    if (!part) continue;
    const isMatch = termSet.has(part.toLowerCase());
    const prev = segments[segments.length - 1];
    if (prev && prev.highlight === isMatch) {
      prev.text += part;
    } else {
      segments.push({ text: part, highlight: isMatch });
    }
  }

  return segments.length > 0 ? segments : [{ text, highlight: false }];
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildMetaTagsHtml(
  title: string,
  description: string,
  canonicalUrl?: string,
): string {
  const cleanTitle = normalizeInlineText(title);
  const cleanDescription = normalizeInlineText(description);
  const lines = [
    `<title>${escapeHtml(cleanTitle)}</title>`,
    `<meta name="description" content="${escapeHtml(cleanDescription)}">`,
  ];

  if (canonicalUrl) {
    const parsed = parseUrlBreadcrumb(canonicalUrl);
    if (parsed.valid && parsed.canonicalUrl) {
      lines.push(`<link rel="canonical" href="${escapeHtml(parsed.canonicalUrl)}">`);
    }
  }

  return lines.join('\n');
}

export type SerpAnalysisInput = {
  title: string;
  url: string;
  description: string;
  date: string;
  keyword: string;
  device: SerpDevice;
};

export type SerpAnalysis = {
  budget: DeviceBudget;
  titleText: string;
  titleChars: number;
  titlePx: number;
  titlePercent: number;
  titleStatus: BudgetStatus;
  titlePreview: TruncationResult;
  descriptionText: string;
  descriptionChars: number;
  descriptionRawPx: number;
  datePrefix: string;
  datePrefixPx: number;
  descriptionPx: number;
  descriptionPercent: number;
  descriptionStatus: BudgetStatus;
  descriptionPreview: TruncationResult;
  breadcrumb: ParsedBreadcrumb;
  metaTagsHtml: string;
};

export function analyzeSerpSnippet(input: SerpAnalysisInput): SerpAnalysis {
  const budget = SERP_BUDGETS[input.device];
  const titleText = normalizeInlineText(input.title);
  const descriptionText = normalizeInlineText(input.description);
  const cleanDate = normalizeInlineText(input.date);

  const titlePx = measureTextPx(titleText, 'title');
  const titlePreview = truncateAtPixelWidth(titleText, budget.titleMaxPx, 'title');

  const descriptionRawPx = measureTextPx(descriptionText, 'snippet');
  const datePrefix = cleanDate ? `${cleanDate}${DATE_SEPARATOR}` : '';
  const datePrefixPx = datePrefix ? measureTextPx(datePrefix, 'snippet') : 0;
  const effectiveDescriptionText = datePrefix ? `${datePrefix}${descriptionText}` : descriptionText;
  const descriptionPx = measureTextPx(effectiveDescriptionText, 'snippet');

  const descriptionBodyMaxPx = Math.max(0, budget.descriptionMaxPx - datePrefixPx);
  const descriptionPreview = truncateAtPixelWidth(
    descriptionText,
    descriptionBodyMaxPx,
    'snippet',
  );

  const breadcrumb = parseUrlBreadcrumb(input.url);
  const metaTagsHtml = buildMetaTagsHtml(
    titleText,
    descriptionText,
    breadcrumb.valid && breadcrumb.canonicalUrl ? breadcrumb.canonicalUrl : undefined,
  );

  return {
    budget,
    titleText,
    titleChars: Array.from(titleText).length,
    titlePx,
    titlePercent: Math.round((titlePx / budget.titleMaxPx) * 100),
    titleStatus: evaluateBudgetStatus(titlePx, budget.titleMaxPx),
    titlePreview,
    descriptionText,
    descriptionChars: Array.from(descriptionText).length,
    descriptionRawPx,
    datePrefix,
    datePrefixPx,
    descriptionPx,
    descriptionPercent: Math.round((descriptionPx / budget.descriptionMaxPx) * 100),
    // A date prefix alone is not a description.
    descriptionStatus: descriptionText
      ? evaluateBudgetStatus(descriptionPx, budget.descriptionMaxPx)
      : 'empty',
    descriptionPreview,
    breadcrumb,
    metaTagsHtml,
  };
}
