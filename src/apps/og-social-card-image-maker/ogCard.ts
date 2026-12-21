export type CardSizeId = 'og' | 'twitter' | 'hd' | 'square';

export type CardTemplateId =
  | 'saas-split'
  | 'minimal-type'
  | 'gradient-poster'
  | 'docs-changelog'
  | 'quote-editorial'
  | 'blog-photo';

export type PaletteId =
  | 'obsidian-indie'
  | 'paper-editorial'
  | 'midnight-cobalt'
  | 'warm-sand'
  | 'forest-signal'
  | 'slate-mono'
  | 'sunset-amber'
  | 'mint-lab';

export type SafeZoneId = 'none' | 'twitter' | 'linkedin' | 'discord';

export type ExportFormat = 'png' | 'jpeg' | 'webp';

export type ContrastLevel = 'AAA' | 'AA' | 'AA-large' | 'fail';

export type CopyStatus = 'empty' | 'optimal' | 'warning';

export type CardSizePreset = {
  id: CardSizeId;
  width: number;
  height: number;
  aspectLabel: string;
  labelKey: 'sizeOg' | 'sizeTwitter' | 'sizeHd' | 'sizeSquare';
};

export type CardTemplatePreset = {
  id: CardTemplateId;
  labelKey:
    | 'templateSaasSplit'
    | 'templateMinimalType'
    | 'templateGradientPoster'
    | 'templateDocsChangelog'
    | 'templateQuoteEditorial'
    | 'templateBlogPhoto';
  supportsBackgroundImage: boolean;
  supportsVersion: boolean;
  supportsAuthor: boolean;
};

export type CardPalette = {
  id: PaletteId;
  labelKey:
    | 'paletteObsidian'
    | 'palettePaper'
    | 'paletteCobalt'
    | 'paletteSand'
    | 'paletteForest'
    | 'paletteSlate'
    | 'paletteSunset'
    | 'paletteMint';
  bg: string;
  bgSecondary: string;
  text: string;
  muted: string;
  accent: string;
  accentSecondary: string;
  border: string;
  badgeBg: string;
  badgeText: string;
  isDark: boolean;
};

export type CardContent = {
  eyebrow: string;
  headline: string;
  subtitle: string;
  domain: string;
  author: string;
  handle: string;
  version: string;
  pageUrl: string;
  imageUrl: string;
};

export type CardStyle = {
  sizeId: CardSizeId;
  templateId: CardTemplateId;
  paletteId: PaletteId;
  bgColor: string;
  textColor: string;
  accentColor: string;
  headlineScale: number;
  paddingScale: number;
  showGrid: boolean;
  showGlow: boolean;
  showBorder: boolean;
  scrimOpacity: number;
  safeZone: SafeZoneId;
};

export type RgbColor = {
  r: number;
  g: number;
  b: number;
};

export type ContrastResult = {
  ratio: number;
  level: ContrastLevel;
  passesNormalAA: boolean;
  passesLargeAA: boolean;
  passesAAA: boolean;
};

export type SafeZoneRect = {
  x: number;
  y: number;
  width: number;
  height: number;
  cropX: number;
  cropY: number;
  insetX: number;
  insetY: number;
  isCropped: boolean;
  aspectRatio: number;
};

export type CopyAnalysis = {
  titleLength: number;
  subtitleLength: number;
  titleTruncated: boolean;
  titleStatus: CopyStatus;
  subtitleTruncated: boolean;
  subtitleStatus: CopyStatus;
};

export type WrapResult = {
  lines: string[];
  truncated: boolean;
};

export type HeadlineLayout = {
  fontSize: number;
  lineHeight: number;
  lines: string[];
  totalHeight: number;
  truncated: boolean;
};

export type CoverDrawRect = {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
};

export type FileValidationResult =
  | { ok: true }
  | { ok: false; code: 'type' | 'size' };

export type DimensionValidationResult =
  | { ok: true }
  | { ok: false; code: 'dimensions' | 'pixels' };

export const CARD_SIZES: readonly CardSizePreset[] = [
  { id: 'og', width: 1200, height: 630, aspectLabel: '1.91:1', labelKey: 'sizeOg' },
  { id: 'twitter', width: 1200, height: 675, aspectLabel: '16:9', labelKey: 'sizeTwitter' },
  { id: 'hd', width: 1600, height: 900, aspectLabel: '16:9', labelKey: 'sizeHd' },
  { id: 'square', width: 1080, height: 1080, aspectLabel: '1:1', labelKey: 'sizeSquare' },
] as const;

export const CARD_TEMPLATES: readonly CardTemplatePreset[] = [
  {
    id: 'saas-split',
    labelKey: 'templateSaasSplit',
    supportsBackgroundImage: false,
    supportsVersion: false,
    supportsAuthor: false,
  },
  {
    id: 'minimal-type',
    labelKey: 'templateMinimalType',
    supportsBackgroundImage: false,
    supportsVersion: false,
    supportsAuthor: false,
  },
  {
    id: 'gradient-poster',
    labelKey: 'templateGradientPoster',
    supportsBackgroundImage: false,
    supportsVersion: false,
    supportsAuthor: false,
  },
  {
    id: 'docs-changelog',
    labelKey: 'templateDocsChangelog',
    supportsBackgroundImage: false,
    supportsVersion: true,
    supportsAuthor: false,
  },
  {
    id: 'quote-editorial',
    labelKey: 'templateQuoteEditorial',
    supportsBackgroundImage: false,
    supportsVersion: false,
    supportsAuthor: true,
  },
  {
    id: 'blog-photo',
    labelKey: 'templateBlogPhoto',
    supportsBackgroundImage: true,
    supportsVersion: false,
    supportsAuthor: true,
  },
] as const;

export const CARD_PALETTES: readonly CardPalette[] = [
  {
    id: 'obsidian-indie',
    labelKey: 'paletteObsidian',
    bg: '#09090B',
    bgSecondary: '#18181B',
    text: '#FAFAFA',
    muted: '#A1A1AA',
    accent: '#6366F1',
    accentSecondary: '#22D3EE',
    border: '#27272A',
    badgeBg: '#1E1B4B',
    badgeText: '#C7D2FE',
    isDark: true,
  },
  {
    id: 'paper-editorial',
    labelKey: 'palettePaper',
    bg: '#FAFAF9',
    bgSecondary: '#F5F5F4',
    text: '#18181B',
    muted: '#57534E',
    accent: '#DC2626',
    accentSecondary: '#EA580C',
    border: '#E7E5E4',
    badgeBg: '#FEE2E2',
    badgeText: '#991B1B',
    isDark: false,
  },
  {
    id: 'midnight-cobalt',
    labelKey: 'paletteCobalt',
    bg: '#0B1120',
    bgSecondary: '#172554',
    text: '#F8FAFC',
    muted: '#94A3B8',
    accent: '#38BDF8',
    accentSecondary: '#818CF8',
    border: '#1E293B',
    badgeBg: '#0C4A6E',
    badgeText: '#BAE6FD',
    isDark: true,
  },
  {
    id: 'warm-sand',
    labelKey: 'paletteSand',
    bg: '#F6F1E7',
    bgSecondary: '#EDE5D5',
    text: '#1C1917',
    muted: '#57534E',
    accent: '#B45309',
    accentSecondary: '#0F766E',
    border: '#D6CFC2',
    badgeBg: '#FEF3C7',
    badgeText: '#92400E',
    isDark: false,
  },
  {
    id: 'forest-signal',
    labelKey: 'paletteForest',
    bg: '#052E16',
    bgSecondary: '#14532D',
    text: '#F0FDF4',
    muted: '#86EFAC',
    accent: '#4ADE80',
    accentSecondary: '#FACC15',
    border: '#166534',
    badgeBg: '#064E3B',
    badgeText: '#A7F3D0',
    isDark: true,
  },
  {
    id: 'slate-mono',
    labelKey: 'paletteSlate',
    bg: '#0F172A',
    bgSecondary: '#1E293B',
    text: '#F1F5F9',
    muted: '#94A3B8',
    accent: '#CBD5E1',
    accentSecondary: '#64748B',
    border: '#334155',
    badgeBg: '#1E293B',
    badgeText: '#E2E8F0',
    isDark: true,
  },
  {
    id: 'sunset-amber',
    labelKey: 'paletteSunset',
    bg: '#1C100B',
    bgSecondary: '#431407',
    text: '#FFFBEB',
    muted: '#FDBA74',
    accent: '#F97316',
    accentSecondary: '#FACC15',
    border: '#7C2D12',
    badgeBg: '#451A03',
    badgeText: '#FED7AA',
    isDark: true,
  },
  {
    id: 'mint-lab',
    labelKey: 'paletteMint',
    bg: '#ECFEFF',
    bgSecondary: '#CFFAFE',
    text: '#083344',
    muted: '#155E75',
    accent: '#0D9488',
    accentSecondary: '#2563EB',
    border: '#A5F3FC',
    badgeBg: '#CCFBF1',
    badgeText: '#115E59',
    isDark: false,
  },
] as const;

export const ACCEPTED_MIME_TYPES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

export const MAX_IMAGE_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 24_000_000;

export const TITLE_OPTIMAL_CHARS = 55;
export const TITLE_WARN_CHARS = 65;
export const SUBTITLE_WARN_CHARS = 155;

export const MIN_HEADLINE_SCALE = 70;
export const MAX_HEADLINE_SCALE = 135;
export const MIN_PADDING_SCALE = 60;
export const MAX_PADDING_SCALE = 140;
export const MIN_SCRIM_OPACITY = 25;
export const MAX_SCRIM_OPACITY = 90;
export const MIN_LOSSY_QUALITY = 50;
export const MAX_LOSSY_QUALITY = 100;

export const DEFAULT_EXPORT_QUALITY = 92;

export const DEFAULT_CARD_STYLE: CardStyle = {
  sizeId: 'og',
  templateId: 'saas-split',
  paletteId: 'obsidian-indie',
  bgColor: '#09090B',
  textColor: '#FAFAFA',
  accentColor: '#6366F1',
  headlineScale: 100,
  paddingScale: 100,
  showGrid: true,
  showGlow: true,
  showBorder: true,
  scrimOpacity: 62,
  safeZone: 'none',
};

export const DEFAULT_PAGE_URL = 'https://runlumi.app/webapps/og-social-card-image-maker/';
export const DEFAULT_IMAGE_URL = 'https://runlumi.app/webapps/og/og-social-card-image-maker.png';

export function getCardSize(id: CardSizeId): CardSizePreset {
  return CARD_SIZES.find((size) => size.id === id) ?? CARD_SIZES[0];
}

export function getCardTemplate(id: CardTemplateId): CardTemplatePreset {
  return CARD_TEMPLATES.find((tpl) => tpl.id === id) ?? CARD_TEMPLATES[0];
}

export function getCardPalette(id: PaletteId): CardPalette {
  return CARD_PALETTES.find((pal) => pal.id === id) ?? CARD_PALETTES[0];
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function parseHexColor(input: string): RgbColor | null {
  const trimmed = input.trim();
  const match = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(trimmed);
  if (!match) return null;
  const raw = match[1];
  const hex =
    raw.length === 3
      ? `${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`
      : raw;
  return {
    r: Number.parseInt(hex.slice(0, 2), 16),
    g: Number.parseInt(hex.slice(2, 4), 16),
    b: Number.parseInt(hex.slice(4, 6), 16),
  };
}

export function normalizeHexColor(input: string, fallback = '#09090B'): string {
  const parsed = parseHexColor(input);
  if (!parsed) {
    const fb = parseHexColor(fallback) ?? { r: 9, g: 9, b: 11 };
    return rgbToHex(fb);
  }
  return rgbToHex(parsed);
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toByte = (v: number): string =>
    Math.round(clampNumber(v, 0, 255))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseHexColor(hex) ?? { r: 0, g: 0, b: 0 };
  const clampedAlpha = clampNumber(alpha, 0, 1);
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clampedAlpha.toFixed(3)})`;
}

export function mixHexColors(hexA: string, hexB: string, ratio: number): string {
  const a = parseHexColor(hexA) ?? { r: 0, g: 0, b: 0 };
  const b = parseHexColor(hexB) ?? { r: 255, g: 255, b: 255 };
  const t = clampNumber(ratio, 0, 1);
  return rgbToHex({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  });
}

function srgbToLinear(channel: number): number {
  const c = clampNumber(channel, 0, 255) / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const rgb = parseHexColor(hex);
  if (!rgb) return 0;
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function evaluateContrast(fgHex: string, bgHex: string): ContrastResult {
  const ratio = computeContrastRatio(fgHex, bgHex);
  const passesAAA = ratio >= 7;
  const passesNormalAA = ratio >= 4.5;
  const passesLargeAA = ratio >= 3;
  const level: ContrastLevel = passesAAA
    ? 'AAA'
    : passesNormalAA
      ? 'AA'
      : passesLargeAA
        ? 'AA-large'
        : 'fail';
  return { ratio, level, passesNormalAA, passesLargeAA, passesAAA };
}

export function isDarkColor(hex: string): boolean {
  return relativeLuminance(hex) < 0.36;
}

export function computeSafeZoneRect(
  cardWidth: number,
  cardHeight: number,
  zone: SafeZoneId,
): SafeZoneRect {
  const w = Math.max(1, Math.round(cardWidth));
  const h = Math.max(1, Math.round(cardHeight));
  const cardRatio = w / h;

  if (zone === 'none') {
    return {
      x: 0,
      y: 0,
      width: w,
      height: h,
      cropX: 0,
      cropY: 0,
      insetX: 0,
      insetY: 0,
      isCropped: false,
      aspectRatio: cardRatio,
    };
  }

  const targetRatio =
    zone === 'twitter' ? 16 / 9 : zone === 'linkedin' ? 1.91 : 1.9;

  let cropW = w;
  let cropH = h;
  if (cardRatio > targetRatio + 0.01) {
    cropW = Math.round(h * targetRatio);
    cropH = h;
  } else if (cardRatio < targetRatio - 0.01) {
    cropW = w;
    cropH = Math.round(w / targetRatio);
  }

  const x = Math.round((w - cropW) / 2);
  const y = Math.round((h - cropH) / 2);
  const insetRatio = zone === 'discord' ? 0.08 : 0.06;
  const insetX = Math.round(cropW * insetRatio);
  const insetY = Math.round(cropH * insetRatio);

  return {
    x,
    y,
    width: cropW,
    height: cropH,
    cropX: x,
    cropY: y,
    insetX,
    insetY,
    isCropped: x > 0 || y > 0,
    aspectRatio: cropW / cropH,
  };
}

export function analyzeCardCopy(title: string, subtitle: string): CopyAnalysis {
  const trimmedTitle = title.trim();
  const trimmedSubtitle = subtitle.trim();
  const titleLength = trimmedTitle.length;
  const subtitleLength = trimmedSubtitle.length;
  const titleTruncated = titleLength > TITLE_WARN_CHARS;
  const subtitleTruncated = subtitleLength > SUBTITLE_WARN_CHARS;

  return {
    titleLength,
    subtitleLength,
    titleTruncated,
    titleStatus:
      titleLength === 0 ? 'empty' : titleTruncated ? 'warning' : 'optimal',
    subtitleTruncated,
    subtitleStatus:
      subtitleLength === 0 ? 'empty' : subtitleTruncated ? 'warning' : 'optimal',
  };
}

export function wrapTextLines(
  text: string,
  maxWidth: number,
  maxLines: number,
  measureWidth: (sample: string) => number,
): WrapResult {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned || maxLines <= 0 || maxWidth <= 0) {
    return { lines: [], truncated: false };
  }

  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';
  let truncated = false;

  const pushWordHardBreak = (word: string): string => {
    let chunk = '';
    for (const ch of word) {
      const candidate = chunk + ch;
      if (chunk && measureWidth(candidate) > maxWidth) {
        if (lines.length < maxLines) {
          lines.push(chunk);
          chunk = ch;
        } else {
          truncated = true;
          return '';
        }
      } else {
        chunk = candidate;
      }
    }
    return chunk;
  };

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (measureWidth(candidate) <= maxWidth) {
      current = candidate;
      continue;
    }

    if (current) {
      lines.push(current);
      if (lines.length >= maxLines) {
        truncated = true;
        current = '';
        break;
      }
      current = '';
    }

    if (measureWidth(word) <= maxWidth) {
      current = word;
    } else {
      current = pushWordHardBreak(word);
      if (lines.length >= maxLines) {
        truncated = true;
        current = '';
        break;
      }
    }
  }

  if (current) {
    if (lines.length < maxLines) {
      lines.push(current);
    } else {
      truncated = true;
    }
  }

  if (truncated && lines.length > 0) {
    const lastIdx = lines.length - 1;
    let lastLine = lines[lastIdx];
    const ellipsis = '…';
    while (lastLine.length > 1 && measureWidth(`${lastLine}${ellipsis}`) > maxWidth) {
      lastLine = lastLine.slice(0, -1).trimEnd();
    }
    lines[lastIdx] = `${lastLine}${ellipsis}`;
  }

  return { lines, truncated };
}

export function computeHeadlineLayout(
  text: string,
  maxWidth: number,
  baseFontSize: number,
  minFontSize: number,
  maxLines: number,
  lineHeightRatio: number,
  measureAtSize?: (sample: string, fontSize: number) => number,
): HeadlineLayout {
  const safeBase = Math.max(12, Math.round(baseFontSize));
  const safeMin = Math.max(12, Math.min(safeBase, Math.round(minFontSize)));
  const measureFn =
    measureAtSize ??
    ((sample: string, fontSize: number): number => sample.length * fontSize * 0.56);

  let best: HeadlineLayout = {
    fontSize: safeBase,
    lineHeight: Math.round(safeBase * lineHeightRatio),
    lines: [],
    totalHeight: 0,
    truncated: false,
  };

  for (let size = safeBase; size >= safeMin; size -= 2) {
    const wrapped = wrapTextLines(text, maxWidth, maxLines, (s) => measureFn(s, size));
    const lineHeight = Math.round(size * lineHeightRatio);
    best = {
      fontSize: size,
      lineHeight,
      lines: wrapped.lines,
      totalHeight: wrapped.lines.length * lineHeight,
      truncated: wrapped.truncated,
    };
    if (!wrapped.truncated) {
      return best;
    }
  }

  return best;
}

export function computeCoverDrawRect(
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number,
): CoverDrawRect {
  const sw0 = Math.max(1, srcWidth);
  const sh0 = Math.max(1, srcHeight);
  const dw = Math.max(1, dstWidth);
  const dh = Math.max(1, dstHeight);
  const srcRatio = sw0 / sh0;
  const dstRatio = dw / dh;

  if (srcRatio > dstRatio) {
    const sw = sh0 * dstRatio;
    const sx = (sw0 - sw) / 2;
    return { sx, sy: 0, sw, sh: sh0, dx: 0, dy: 0, dw, dh };
  }
  const sh = sw0 / dstRatio;
  const sy = (sh0 - sh) / 2;
  return { sx: 0, sy, sw: sw0, sh, dx: 0, dy: 0, dw, dh };
}

export function extractMonogram(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'OG';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function sanitizeDomain(raw: string, fallback = 'runlumi.app'): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const stripped = trimmed
    .replace(/^https?:\/\//i, '')
    .replace(/[/?#].*$/, '')
    .trim();
  return stripped || fallback;
}

export function sanitizeUrl(raw: string, fallback = DEFAULT_PAGE_URL): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return fallback;
    }
    return parsed.href;
  } catch {
    return fallback;
  }
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export type MetaTagInput = {
  title: string;
  description: string;
  pageUrl: string;
  imageUrl: string;
  siteName: string;
  twitterHandle?: string;
  width: number;
  height: number;
  imageAlt?: string;
};

export function buildSocialMetaTags(input: MetaTagInput): string {
  const title = escapeHtmlAttr(input.title.trim());
  const description = escapeHtmlAttr(input.description.trim());
  const pageUrl = escapeHtmlAttr(sanitizeUrl(input.pageUrl, DEFAULT_PAGE_URL));
  const imageUrl = escapeHtmlAttr(sanitizeUrl(input.imageUrl, DEFAULT_IMAGE_URL));
  const siteName = escapeHtmlAttr(sanitizeDomain(input.siteName));
  const imageAlt = escapeHtmlAttr((input.imageAlt || input.title).trim());
  const width = Math.max(1, Math.round(input.width));
  const height = Math.max(1, Math.round(input.height));

  const lines: string[] = [
    '<!-- Open Graph / Facebook / LinkedIn / Discord -->',
    '<meta property="og:type" content="website" />',
    `<meta property="og:site_name" content="${siteName}" />`,
    `<meta property="og:url" content="${pageUrl}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:image" content="${imageUrl}" />`,
    `<meta property="og:image:width" content="${width}" />`,
    `<meta property="og:image:height" content="${height}" />`,
    `<meta property="og:image:alt" content="${imageAlt}" />`,
    '',
    '<!-- X / Twitter Card -->',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${imageUrl}" />`,
    `<meta name="twitter:image:alt" content="${imageAlt}" />`,
  ];

  const handle = (input.twitterHandle ?? '').trim();
  if (handle) {
    const normalizedHandle = handle.startsWith('@') ? handle : `@${handle}`;
    lines.push(`<meta name="twitter:creator" content="${escapeHtmlAttr(normalizedHandle)}" />`);
  }

  return lines.join('\n');
}

export function validateBackgroundFileMeta(file: {
  type: string;
  size: number;
}): FileValidationResult {
  if (!ACCEPTED_MIME_TYPES.includes(file.type)) {
    return { ok: false, code: 'type' };
  }
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_IMAGE_FILE_BYTES) {
    return { ok: false, code: 'size' };
  }
  return { ok: true };
}

export function validateImageDimensions(
  width: number,
  height: number,
): DimensionValidationResult {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { ok: false, code: 'dimensions' };
  }
  if (width * height > MAX_IMAGE_PIXELS) {
    return { ok: false, code: 'pixels' };
  }
  return { ok: true };
}

export function getCanvasMimeType(format: ExportFormat): string {
  if (format === 'jpeg') return 'image/jpeg';
  if (format === 'webp') return 'image/webp';
  return 'image/png';
}

export function buildExportFilename(
  headline: string,
  sizeId: CardSizeId,
  format: ExportFormat,
): string {
  const size = getCardSize(sizeId);
  const slug = headline
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const base = slug || 'og-card';
  return `${base}-${size.width}x${size.height}.${format}`;
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
