export type IconShape = 'circle' | 'rounded' | 'square' | 'none';
export type IconSymbol = 'monogram' | 'geometric' | 'spark' | 'shield' | 'bars' | 'orbit';
export type ThemeMode = 'light' | 'dark';
export type SvgRenderMode = 'adaptive' | 'light' | 'dark';
export type ContrastGrade = 'aaa' | 'aa' | 'aa_large' | 'low' | 'vanishes';
export type PresetKey = 'adaptive_badge' | 'monogram' | 'geometric_mark' | 'dark_trap';
export type ManifestDisplay = 'standalone' | 'minimal-ui' | 'browser';

export type FaviconConfig = {
  shape: IconShape;
  symbol: IconSymbol;
  monogram: string;
  lightBg: string;
  lightFg: string;
  darkBg: string;
  darkFg: string;
  siteName: string;
  shortName: string;
  domain: string;
  tabTitle: string;
  themeColor: string;
  manifestDisplay: ManifestDisplay;
};

export type BrowserSurfaceId =
  | 'chrome_light_active'
  | 'chrome_light_inactive'
  | 'chrome_dark_active'
  | 'chrome_dark_inactive'
  | 'safari_light'
  | 'safari_dark'
  | 'firefox_light'
  | 'firefox_dark'
  | 'bookmarks_light'
  | 'bookmarks_dark'
  | 'google_serp';

export type BrowserSurface = {
  id: BrowserSurfaceId;
  group: 'chrome' | 'safari' | 'firefox' | 'bookmarks' | 'serp';
  mode: ThemeMode;
  bgHex: string;
  textHex: string;
  mutedHex: string;
  pixelSize: number;
};

export type SurfaceAuditRow = {
  surface: BrowserSurface;
  iconColorHex: string;
  surfaceRatio: number;
  innerRatio: number | null;
  effectiveRatio: number;
  grade: ContrastGrade;
  vanishes: boolean;
  needsBorder: boolean;
  noteCode:
    | 'ok_high'
    | 'ok_good'
    | 'ok_shape_only'
    | 'low_surface'
    | 'low_inner'
    | 'vanishes_surface'
    | 'vanishes_inner';
};

export type AuditSummary = {
  rows: SurfaceAuditRow[];
  lightMinRatio: number;
  darkMinRatio: number;
  overallMinRatio: number;
  passingCount: number;
  warningCount: number;
  vanishingCount: number;
  vanishingLight: boolean;
  vanishingDark: boolean;
  legibilityScore: number;
};

export type IconSizeSpec = {
  size: number;
  fileName: string;
  surfaceKey: 'tab' | 'retina_tab' | 'windows_site' | 'apple_touch' | 'android_192' | 'android_512';
  required: boolean;
  exportPng: boolean;
};

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: 'empty' | 'invalid_hex' | 'too_long' | 'invalid_domain' };

export type UploadValidationResult =
  | { ok: true; extension: 'png' | 'svg' | 'ico' | 'webp' }
  | { ok: false; code: 'empty_file' | 'unsupported_type' | 'file_too_large' };

export type HexRgb = { r: number; g: number; b: number };

export const MAX_MONOGRAM_LENGTH = 2;
export const MAX_TITLE_LENGTH = 60;
export const MAX_SITE_NAME_LENGTH = 40;
export const MAX_SHORT_NAME_LENGTH = 16;
export const MAX_DOMAIN_LENGTH = 64;
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export const ALLOWED_UPLOAD_EXTENSIONS: readonly ('png' | 'svg' | 'ico' | 'webp')[] = [
  'png',
  'svg',
  'ico',
  'webp',
];

export const ALLOWED_UPLOAD_MIMES: readonly string[] = [
  'image/png',
  'image/svg+xml',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  'image/webp',
];

export const BROWSER_SURFACES: readonly BrowserSurface[] = [
  {
    id: 'chrome_light_active',
    group: 'chrome',
    mode: 'light',
    bgHex: '#ffffff',
    textHex: '#202124',
    mutedHex: '#5f6368',
    pixelSize: 16,
  },
  {
    id: 'chrome_light_inactive',
    group: 'chrome',
    mode: 'light',
    bgHex: '#dee1e6',
    textHex: '#3c4043',
    mutedHex: '#5f6368',
    pixelSize: 16,
  },
  {
    id: 'chrome_dark_active',
    group: 'chrome',
    mode: 'dark',
    bgHex: '#35363a',
    textHex: '#e8eaed',
    mutedHex: '#9aa0a6',
    pixelSize: 16,
  },
  {
    id: 'chrome_dark_inactive',
    group: 'chrome',
    mode: 'dark',
    bgHex: '#202124',
    textHex: '#bdc1c6',
    mutedHex: '#9aa0a6',
    pixelSize: 16,
  },
  {
    id: 'safari_light',
    group: 'safari',
    mode: 'light',
    bgHex: '#f5f5f7',
    textHex: '#1d1d1f',
    mutedHex: '#6e6e73',
    pixelSize: 16,
  },
  {
    id: 'safari_dark',
    group: 'safari',
    mode: 'dark',
    bgHex: '#28282b',
    textHex: '#f5f5f7',
    mutedHex: '#a1a1a6',
    pixelSize: 16,
  },
  {
    id: 'firefox_light',
    group: 'firefox',
    mode: 'light',
    bgHex: '#f9f9fb',
    textHex: '#15141a',
    mutedHex: '#5b5b66',
    pixelSize: 16,
  },
  {
    id: 'firefox_dark',
    group: 'firefox',
    mode: 'dark',
    bgHex: '#2b2a33',
    textHex: '#fbfbfe',
    mutedHex: '#cfcfd8',
    pixelSize: 16,
  },
  {
    id: 'bookmarks_light',
    group: 'bookmarks',
    mode: 'light',
    bgHex: '#f1f3f4',
    textHex: '#202124',
    mutedHex: '#5f6368',
    pixelSize: 16,
  },
  {
    id: 'bookmarks_dark',
    group: 'bookmarks',
    mode: 'dark',
    bgHex: '#292a2d',
    textHex: '#e8eaed',
    mutedHex: '#9aa0a6',
    pixelSize: 16,
  },
  {
    id: 'google_serp',
    group: 'serp',
    mode: 'light',
    bgHex: '#ffffff',
    textHex: '#1a0dab',
    mutedHex: '#4d5156',
    pixelSize: 32,
  },
];

export const ICON_SIZE_CHECKLIST: readonly IconSizeSpec[] = [
  { size: 16, fileName: 'favicon-16x16.png', surfaceKey: 'tab', required: true, exportPng: true },
  { size: 32, fileName: 'favicon-32x32.png', surfaceKey: 'retina_tab', required: true, exportPng: true },
  { size: 48, fileName: 'favicon-48x48.png', surfaceKey: 'windows_site', required: false, exportPng: false },
  { size: 180, fileName: 'apple-touch-icon.png', surfaceKey: 'apple_touch', required: true, exportPng: true },
  { size: 192, fileName: 'icon-192.png', surfaceKey: 'android_192', required: true, exportPng: false },
  { size: 512, fileName: 'icon-512.png', surfaceKey: 'android_512', required: true, exportPng: true },
];

export const FAVICON_PRESETS: Record<PresetKey, Partial<FaviconConfig>> = {
  adaptive_badge: {
    shape: 'rounded',
    symbol: 'monogram',
    monogram: 'L',
    lightBg: '#1d4ed8',
    lightFg: '#ffffff',
    darkBg: '#60a5fa',
    darkFg: '#0f172a',
    themeColor: '#1d4ed8',
  },
  monogram: {
    shape: 'circle',
    symbol: 'monogram',
    monogram: 'R',
    lightBg: '#111827',
    lightFg: '#f8fafc',
    darkBg: '#f8fafc',
    darkFg: '#111827',
    themeColor: '#111827',
  },
  geometric_mark: {
    shape: 'none',
    symbol: 'geometric',
    monogram: 'G',
    lightBg: '#ffffff',
    lightFg: '#0f766e',
    darkBg: '#1e293b',
    darkFg: '#5eead4',
    themeColor: '#0f766e',
  },
  dark_trap: {
    shape: 'none',
    symbol: 'shield',
    monogram: 'D',
    lightBg: '#ffffff',
    lightFg: '#18181b',
    darkBg: '#202124',
    darkFg: '#27272a',
    themeColor: '#18181b',
  },
};

export function createDefaultConfig(overrides?: Partial<FaviconConfig>): FaviconConfig {
  return {
    shape: 'rounded',
    symbol: 'monogram',
    monogram: 'L',
    lightBg: '#1d4ed8',
    lightFg: '#ffffff',
    darkBg: '#60a5fa',
    darkFg: '#0f172a',
    siteName: 'Lumi Studio',
    shortName: 'Lumi',
    domain: 'lumistudio.design',
    tabTitle: 'Lumi Studio — Design QA Workspace',
    themeColor: '#1d4ed8',
    manifestDisplay: 'standalone',
    ...overrides,
  };
}

export function normalizeHex(input: string): string {
  const cleaned = input.trim().toLowerCase();
  if (!cleaned) return '';
  const raw = cleaned.startsWith('#') ? cleaned.slice(1) : cleaned;
  if (/^[0-9a-f]{3}$/.test(raw)) {
    return `#${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`;
  }
  if (/^[0-9a-f]{6}$/.test(raw)) {
    return `#${raw}`;
  }
  return '';
}

export function validateHexColor(input: string): ValidationResult<string> {
  if (!input.trim()) {
    return { ok: false, code: 'empty' };
  }
  const normalized = normalizeHex(input);
  if (!normalized) {
    return { ok: false, code: 'invalid_hex' };
  }
  return { ok: true, value: normalized };
}

export function hexToRgb(hex: string): HexRgb {
  const normalized = normalizeHex(hex);
  if (!normalized) {
    return { r: 0, g: 0, b: 0 };
  }
  return {
    r: Number.parseInt(normalized.slice(1, 3), 16),
    g: Number.parseInt(normalized.slice(3, 5), 16),
    b: Number.parseInt(normalized.slice(5, 7), 16),
  };
}

function srgbChannelToLinear(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** WCAG 2.1 relative luminance in [0, 1]. */
export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const rl = srgbChannelToLinear(r);
  const gl = srgbChannelToLinear(g);
  const bl = srgbChannelToLinear(b);
  return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
}

/** WCAG 2.1 contrast ratio in [1, 21]. */
export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function classifyContrast(ratio: number): ContrastGrade {
  if (ratio >= 7) return 'aaa';
  if (ratio >= 4.5) return 'aa';
  if (ratio >= 3) return 'aa_large';
  if (ratio >= 1.5) return 'low';
  return 'vanishes';
}

export function roundRatio(ratio: number): number {
  return Math.round(ratio * 100) / 100;
}

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function sanitizeMonogram(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return 'A';
  return Array.from(trimmed).slice(0, MAX_MONOGRAM_LENGTH).join('');
}

export function sanitizeDomain(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/[^a-z0-9.-]/g, '');
  return cleaned.slice(0, MAX_DOMAIN_LENGTH) || 'mysite.app';
}

export function sanitizeShortName(value: string, fallback = 'App'): string {
  const trimmed = value.trim().slice(0, MAX_SHORT_NAME_LENGTH);
  return trimmed || fallback;
}

export function sanitizeSiteName(value: string, fallback = 'Web App'): string {
  const trimmed = value.trim().slice(0, MAX_SITE_NAME_LENGTH);
  return trimmed || fallback;
}

export function validateDomain(input: string): ValidationResult<string> {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, code: 'empty' };
  if (trimmed.length > MAX_DOMAIN_LENGTH) return { ok: false, code: 'too_long' };
  const stripped = trimmed.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i.test(stripped)) {
    return { ok: false, code: 'invalid_domain' };
  }
  return { ok: true, value: stripped.toLowerCase() };
}

export function validateIconFile(
  fileName: string,
  mimeType: string,
  sizeBytes: number,
): UploadValidationResult {
  if (sizeBytes <= 0) {
    return { ok: false, code: 'empty_file' };
  }
  if (sizeBytes > MAX_UPLOAD_BYTES) {
    return { ok: false, code: 'file_too_large' };
  }
  const lowerName = fileName.trim().toLowerCase();
  const dotIdx = lowerName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? lowerName.slice(dotIdx + 1) : '';
  const mime = mimeType.trim().toLowerCase();

  let matched: 'png' | 'svg' | 'ico' | 'webp' | null = null;
  if (ext === 'png' || mime === 'image/png') matched = 'png';
  else if (ext === 'svg' || mime === 'image/svg+xml') matched = 'svg';
  else if (ext === 'ico' || mime === 'image/x-icon' || mime === 'image/vnd.microsoft.icon') {
    matched = 'ico';
  } else if (ext === 'webp' || mime === 'image/webp') matched = 'webp';

  if (!matched) {
    return { ok: false, code: 'unsupported_type' };
  }
  return { ok: true, extension: matched };
}

function buildBackgroundShapeSvg(shape: IconShape): string {
  switch (shape) {
    case 'circle':
      return '<circle class="bg" cx="32" cy="32" r="30"/>';
    case 'rounded':
      return '<rect class="bg" x="2" y="2" width="60" height="60" rx="14"/>';
    case 'square':
      return '<rect class="bg" x="2" y="2" width="60" height="60"/>';
    case 'none':
      return '';
  }
}

function buildSymbolSvg(symbol: IconSymbol, monogram: string, shape: IconShape): string {
  const isBare = shape === 'none';
  switch (symbol) {
    case 'monogram': {
      const safeGlyph = escapeXml(sanitizeMonogram(monogram));
      const glyphCount = Array.from(sanitizeMonogram(monogram)).length;
      const fontSize = isBare ? (glyphCount > 1 ? 36 : 48) : glyphCount > 1 ? 28 : 38;
      return `<text class="fg" x="32" y="34" text-anchor="middle" dominant-baseline="central" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-size="${fontSize}" font-weight="800">${safeGlyph}</text>`;
    }
    case 'geometric':
      return isBare
        ? '<polygon class="fg" points="32,4 58,32 32,60 6,32"/><circle class="accent" cx="32" cy="32" r="9"/>'
        : '<polygon class="fg" points="32,12 52,32 32,52 12,32"/><circle class="bg" cx="32" cy="32" r="7"/>';
    case 'spark':
      return isBare
        ? '<path class="fg" d="M32 4 L39 25 L60 32 L39 39 L32 60 L25 39 L4 32 L25 25 Z"/>'
        : '<path class="fg" d="M32 12 L37.5 26.5 L52 32 L37.5 37.5 L32 52 L26.5 37.5 L12 32 L26.5 26.5 Z"/>';
    case 'shield':
      return isBare
        ? '<path class="fg" d="M32 6 L54 14 V31 C54 45 44 54 32 59 C20 54 10 45 10 31 V14 Z"/>'
        : '<path class="fg" d="M32 13 L48 19 V31 C48 41 40.5 47.5 32 51 C23.5 47.5 16 41 16 31 V19 Z"/>';
    case 'bars':
      return isBare
        ? '<rect class="fg" x="8" y="32" width="12" height="24" rx="4"/><rect class="fg" x="26" y="18" width="12" height="38" rx="4"/><rect class="fg" x="44" y="8" width="12" height="48" rx="4"/>'
        : '<rect class="fg" x="15" y="33" width="8" height="17" rx="3"/><rect class="fg" x="28" y="23" width="8" height="27" rx="3"/><rect class="fg" x="41" y="14" width="8" height="36" rx="3"/>';
    case 'orbit':
      return isBare
        ? '<circle class="fg" cx="32" cy="32" r="10"/><ellipse class="fg-stroke" cx="32" cy="32" rx="25" ry="11" fill="none" stroke-width="5" transform="rotate(-28 32 32)"/>'
        : '<circle class="fg" cx="32" cy="32" r="7"/><ellipse class="fg-stroke" cx="32" cy="32" rx="19" ry="8" fill="none" stroke-width="4" transform="rotate(-28 32 32)"/>';
  }
}

/**
 * Generates a clean, self-contained SVG favicon.
 * - `adaptive`: embeds `@media (prefers-color-scheme: dark)` CSS so browsers switch automatically.
 * - `light` / `dark`: locks colors for accurate side-by-side tab chrome previews & PNG exports.
 */
export function buildFaviconSvg(config: FaviconConfig, mode: SvgRenderMode = 'adaptive'): string {
  const lightBg = normalizeHex(config.lightBg) || '#1d4ed8';
  const lightFg = normalizeHex(config.lightFg) || '#ffffff';
  const darkBg = normalizeHex(config.darkBg) || '#60a5fa';
  const darkFg = normalizeHex(config.darkFg) || '#0f172a';
  const isBare = config.shape === 'none';

  let styleBody: string;
  if (mode === 'light') {
    styleBody = `.bg{fill:${lightBg}}.fg{fill:${lightFg}}.fg-stroke{stroke:${lightFg}}.accent{fill:#ffffff}`;
  } else if (mode === 'dark') {
    styleBody = `.bg{fill:${darkBg}}.fg{fill:${darkFg}}.fg-stroke{stroke:${darkFg}}.accent{fill:#0f172a}`;
  } else {
    const lightRules = isBare
      ? `.fg{fill:${lightFg}}.fg-stroke{stroke:${lightFg}}.accent{fill:#ffffff}`
      : `.bg{fill:${lightBg}}.fg{fill:${lightFg}}.fg-stroke{stroke:${lightFg}}`;
    const darkRules = isBare
      ? `.fg{fill:${darkFg}}.fg-stroke{stroke:${darkFg}}.accent{fill:#0f172a}`
      : `.bg{fill:${darkBg}}.fg{fill:${darkFg}}.fg-stroke{stroke:${darkFg}}`;
    styleBody = `${lightRules}@media (prefers-color-scheme:dark){${darkRules}}`;
  }

  const bgSvg = buildBackgroundShapeSvg(config.shape);
  const symbolSvg = buildSymbolSvg(config.symbol, config.monogram, config.shape);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><style>${styleBody}</style>${bgSvg}${symbolSvg}</svg>`;
}

export function svgToDataUri(svg: string): string {
  const encoded = encodeURIComponent(svg)
    .replaceAll('%20', ' ')
    .replaceAll('%3D', '=')
    .replaceAll('%3A', ':')
    .replaceAll('%2F', '/')
    .replaceAll('%22', "'");
  return `data:image/svg+xml;charset=utf-8,${encoded}`;
}

export function invertColorForDark(hex: string): string {
  const normalized = normalizeHex(hex);
  if (!normalized) return '#e2e8f0';
  const { r, g, b } = hexToRgb(normalized);
  const lum = getRelativeLuminance(normalized);
  if (lum < 0.25) {
    // Lift dark color to a bright pastel tint preserving hue
    const mix = (c: number) => Math.min(255, Math.round(c + (255 - c) * 0.62));
    return `#${mix(r).toString(16).padStart(2, '0')}${mix(g).toString(16).padStart(2, '0')}${mix(b).toString(16).padStart(2, '0')}`;
  }
  if (lum > 0.72) {
    return '#0f172a';
  }
  const darken = (c: number) => Math.max(0, Math.round(c * 0.35));
  return `#${darken(r).toString(16).padStart(2, '0')}${darken(g).toString(16).padStart(2, '0')}${darken(b).toString(16).padStart(2, '0')}`;
}

function getSymbolComplexityPenalty(symbol: IconSymbol, monogram: string, shape: IconShape): number {
  const isBare = shape === 'none';
  if (symbol === 'monogram') {
    const len = Array.from(sanitizeMonogram(monogram)).length;
    return len > 1 ? (isBare ? 6 : 10) : 0;
  }
  if (symbol === 'geometric' || symbol === 'shield' || symbol === 'spark') return 3;
  if (symbol === 'bars') return isBare ? 5 : 8;
  return isBare ? 8 : 12;
}

export function auditFaviconContrast(config: FaviconConfig): AuditSummary {
  const lightBg = normalizeHex(config.lightBg) || '#1d4ed8';
  const lightFg = normalizeHex(config.lightFg) || '#ffffff';
  const darkBg = normalizeHex(config.darkBg) || '#60a5fa';
  const darkFg = normalizeHex(config.darkFg) || '#0f172a';
  const isBare = config.shape === 'none';

  const rows: SurfaceAuditRow[] = BROWSER_SURFACES.map((surface) => {
    const activeBg = surface.mode === 'light' ? lightBg : darkBg;
    const activeFg = surface.mode === 'light' ? lightFg : darkFg;

    const iconColorHex = isBare ? activeFg : activeBg;
    const surfaceRatio = roundRatio(getContrastRatio(iconColorHex, surface.bgHex));
    const innerRatio = isBare ? null : roundRatio(getContrastRatio(activeFg, activeBg));
    const effectiveRatio = innerRatio === null ? surfaceRatio : roundRatio(Math.min(surfaceRatio, innerRatio));
    const grade = classifyContrast(effectiveRatio);
    const vanishes = effectiveRatio < 1.5;
    const needsBorder = !isBare && surfaceRatio < 1.8;

    let noteCode: SurfaceAuditRow['noteCode'];
    if (surfaceRatio < 1.5) noteCode = 'vanishes_surface';
    else if (innerRatio !== null && innerRatio < 1.5) noteCode = 'vanishes_inner';
    else if (innerRatio !== null && innerRatio < 3) noteCode = 'low_inner';
    else if (surfaceRatio < 1.8 && innerRatio !== null && innerRatio >= 4.5) noteCode = 'ok_shape_only';
    else if (surfaceRatio < 3) noteCode = 'low_surface';
    else if (effectiveRatio >= 7) noteCode = 'ok_high';
    else noteCode = 'ok_good';

    return {
      surface,
      iconColorHex,
      surfaceRatio,
      innerRatio,
      effectiveRatio,
      grade,
      vanishes,
      needsBorder,
      noteCode,
    };
  });

  const lightRows = rows.filter((r) => r.surface.mode === 'light');
  const darkRows = rows.filter((r) => r.surface.mode === 'dark');

  const lightMinRatio = roundRatio(Math.min(...lightRows.map((r) => r.effectiveRatio)));
  const darkMinRatio = roundRatio(Math.min(...darkRows.map((r) => r.effectiveRatio)));
  const overallMinRatio = roundRatio(Math.min(lightMinRatio, darkMinRatio));

  const passingCount = rows.filter((r) => r.effectiveRatio >= 3).length;
  const warningCount = rows.filter((r) => r.effectiveRatio >= 1.5 && r.effectiveRatio < 3).length;
  const vanishingCount = rows.filter((r) => r.vanishes).length;
  const vanishingLight = lightRows.some((r) => r.vanishes);
  const vanishingDark = darkRows.some((r) => r.vanishes);

  // Pixel-legibility score (0–100): weighs surface visibility, inner mark contrast, and 16x16 simplicity
  const avgEffective = rows.reduce((sum, r) => sum + Math.min(r.effectiveRatio, 7), 0) / rows.length;
  const baseContrastPoints = (avgEffective / 7) * 55;
  const minSurfacePoints = (Math.min(overallMinRatio, 4.5) / 4.5) * 30;
  const simplicityPenalty = getSymbolComplexityPenalty(config.symbol, config.monogram, config.shape);
  const vanishingPenalty = vanishingCount * 8;
  const rawScore = baseContrastPoints + minSurfacePoints + 15 - simplicityPenalty - vanishingPenalty;
  const legibilityScore = Math.max(0, Math.min(100, Math.round(rawScore)));

  return {
    rows,
    lightMinRatio,
    darkMinRatio,
    overallMinRatio,
    passingCount,
    warningCount,
    vanishingCount,
    vanishingLight,
    vanishingDark,
    legibilityScore,
  };
}

export function generateFaviconHtml(config: FaviconConfig): string {
  const themeColor = normalizeHex(config.themeColor) || normalizeHex(config.lightBg) || '#1d4ed8';
  const darkThemeColor = normalizeHex(config.darkBg) || '#0f172a';
  const lines = [
    '<link rel="icon" href="/favicon.ico" sizes="32x32">',
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180">',
    '<link rel="manifest" href="/site.webmanifest">',
    `<meta name="theme-color" content="${themeColor}" media="(prefers-color-scheme: light)">`,
    `<meta name="theme-color" content="${darkThemeColor}" media="(prefers-color-scheme: dark)">`,
  ];
  return lines.join('\n');
}

export function generateWebManifest(config: FaviconConfig): string {
  const siteName = sanitizeSiteName(config.siteName);
  const shortName = sanitizeShortName(config.shortName, siteName.slice(0, MAX_SHORT_NAME_LENGTH));
  const themeColor = normalizeHex(config.themeColor) || normalizeHex(config.lightBg) || '#1d4ed8';
  const backgroundColor = normalizeHex(config.lightBg) || '#ffffff';

  const manifest = {
    name: siteName,
    short_name: shortName,
    theme_color: themeColor,
    background_color: backgroundColor,
    display: config.manifestDisplay,
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };

  return JSON.stringify(manifest, null, 2);
}

export function formatSvgByteSize(svg: string): number {
  let bytes = 0;
  for (let i = 0; i < svg.length; i++) {
    const code = svg.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}
