export type PairingVibe = 'editorial' | 'modern' | 'tech' | 'classic';
export type ReadingThemeId = 'light-paper' | 'warm-sepia' | 'slate-dark' | 'high-contrast';
export type PreviewLayoutId = 'article' | 'landing' | 'ui';
export type CodeFormatId = 'css-vars' | 'google-link' | 'google-import' | 'tailwind';
export type FontRoleCategory = 'serif' | 'sans' | 'slab' | 'display' | 'mono';
export type WcagGrade = 'AAA' | 'AA' | 'AA Large' | 'Fail';

export type FontSpec = {
  /** Exact Google Fonts family name */
  family: string;
  /** Google Fonts CSS2 API axis & weight query fragment */
  googleQuery: string;
  /** Visual classification */
  category: FontRoleCategory;
  /** Offline-safe local/system CSS fallback stack preserving visual contrast */
  fallbackStack: string;
  /** Available default weights for the slider/select */
  weights: readonly number[];
  /** Recommended default weight */
  defaultWeight: number;
};

export type FontPairing = {
  id: string;
  label: string;
  archetypeKey: string;
  noteKey: string;
  vibe: PairingVibe;
  heading: FontSpec;
  body: FontSpec;
  defaults: {
    headingSize: number;
    headingWeight: number;
    headingLineHeight: number;
    headingLetterSpacing: number;
    bodySize: number;
    bodyWeight: number;
    bodyLineHeight: number;
    bodyLetterSpacing: number;
    measureCh: number;
  };
};

export type ReadingTheme = {
  id: ReadingThemeId;
  labelKey: string;
  isDark: boolean;
  bg: string;
  surface: string;
  heading: string;
  body: string;
  muted: string;
  accent: string;
  accentText: string;
  border: string;
  badgeBg: string;
};

export type TypographyControls = {
  headingSize: number;
  headingWeight: number;
  headingLineHeight: number;
  headingLetterSpacing: number;
  bodySize: number;
  bodyWeight: number;
  bodyLineHeight: number;
  bodyLetterSpacing: number;
  measureCh: number;
  swapped: boolean;
};

export type ContrastResult = {
  ratio: number;
  rounded: string;
  grade: WcagGrade;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
};

export type TextValidationError = 'empty' | 'too_long';

export const VIBE_FILTERS: readonly (PairingVibe | 'all')[] = [
  'all',
  'editorial',
  'modern',
  'tech',
  'classic',
];

export const PREVIEW_LAYOUTS: readonly PreviewLayoutId[] = ['article', 'landing', 'ui'];

export const CODE_FORMATS: readonly CodeFormatId[] = [
  'css-vars',
  'google-link',
  'google-import',
  'tailwind',
];

export const BOUNDS = {
  headingSize: { min: 24, max: 72, step: 1 },
  headingWeight: { min: 400, max: 800, step: 100 },
  headingLineHeight: { min: 0.95, max: 1.5, step: 0.05 },
  headingLetterSpacing: { min: -0.06, max: 0.12, step: 0.005 },
  bodySize: { min: 14, max: 24, step: 1 },
  bodyWeight: { min: 400, max: 700, step: 100 },
  bodyLineHeight: { min: 1.25, max: 2.1, step: 0.05 },
  bodyLetterSpacing: { min: -0.03, max: 0.08, step: 0.005 },
  measureCh: { min: 50, max: 80, step: 1 },
  maxHeadingChars: 160,
  maxBodyChars: 1200,
} as const;

export const FONT_WEIGHT_OPTIONS: readonly number[] = [400, 500, 600, 700, 800];

export const READING_THEMES: readonly ReadingTheme[] = [
  {
    id: 'light-paper',
    labelKey: 'themeLightPaper',
    isDark: false,
    bg: '#FAF9F6',
    surface: '#FFFFFF',
    heading: '#18181B',
    body: '#27272A',
    muted: '#52525B',
    accent: '#1D4ED8',
    accentText: '#FFFFFF',
    border: '#E4E4E7',
    badgeBg: '#EFF6FF',
  },
  {
    id: 'warm-sepia',
    labelKey: 'themeWarmSepia',
    isDark: false,
    bg: '#F4ECD8',
    surface: '#FAF4E6',
    heading: '#2E2115',
    body: '#3E2F20',
    muted: '#6B5744',
    accent: '#9A3412',
    accentText: '#FFFFFF',
    border: '#D9CCB0',
    badgeBg: '#EDE2C9',
  },
  {
    id: 'slate-dark',
    labelKey: 'themeSlateDark',
    isDark: true,
    bg: '#0F172A',
    surface: '#1E293B',
    heading: '#F8FAFC',
    body: '#CBD5E1',
    muted: '#94A3B8',
    accent: '#60A5FA',
    accentText: '#0F172A',
    border: '#334155',
    badgeBg: '#172554',
  },
  {
    id: 'high-contrast',
    labelKey: 'themeHighContrast',
    isDark: true,
    bg: '#000000',
    surface: '#0A0A0A',
    heading: '#FFFFFF',
    body: '#F4F4F5',
    muted: '#D4D4D8',
    accent: '#FACC15',
    accentText: '#000000',
    border: '#FFFFFF',
    badgeBg: '#1C1917',
  },
];

export const FONT_PAIRINGS: readonly FontPairing[] = [
  {
    id: 'playfair-inter',
    label: 'Playfair Display + Inter',
    archetypeKey: 'archPlayfairInter',
    noteKey: 'notePlayfairInter',
    vibe: 'editorial',
    heading: {
      family: 'Playfair Display',
      googleQuery: 'Playfair+Display:wght@500;600;700;800',
      category: 'serif',
      fallbackStack: "'Playfair Display', Didot, 'Bodoni MT', 'Times New Roman', Georgia, serif",
      weights: [500, 600, 700, 800],
      defaultWeight: 700,
    },
    body: {
      family: 'Inter',
      googleQuery: 'Inter:wght@400;500;600;700',
      category: 'sans',
      fallbackStack: "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 400,
    },
    defaults: {
      headingSize: 44,
      headingWeight: 700,
      headingLineHeight: 1.1,
      headingLetterSpacing: -0.02,
      bodySize: 17,
      bodyWeight: 400,
      bodyLineHeight: 1.65,
      bodyLetterSpacing: 0,
      measureCh: 65,
    },
  },
  {
    id: 'fraunces-jakarta',
    label: 'Fraunces + Plus Jakarta Sans',
    archetypeKey: 'archFrauncesJakarta',
    noteKey: 'noteFrauncesJakarta',
    vibe: 'editorial',
    heading: {
      family: 'Fraunces',
      googleQuery: 'Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700',
      category: 'serif',
      fallbackStack: "'Fraunces', 'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif",
      weights: [400, 600, 700],
      defaultWeight: 600,
    },
    body: {
      family: 'Plus Jakarta Sans',
      googleQuery: 'Plus+Jakarta+Sans:wght@400;500;600;700',
      category: 'sans',
      fallbackStack: "'Plus Jakarta Sans', 'Avenir Next', 'Segoe UI', system-ui, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 400,
    },
    defaults: {
      headingSize: 42,
      headingWeight: 600,
      headingLineHeight: 1.12,
      headingLetterSpacing: -0.015,
      bodySize: 17,
      bodyWeight: 400,
      bodyLineHeight: 1.65,
      bodyLetterSpacing: 0,
      measureCh: 64,
    },
  },
  {
    id: 'space-dm',
    label: 'Space Grotesk + DM Sans',
    archetypeKey: 'archSpaceDm',
    noteKey: 'noteSpaceDm',
    vibe: 'tech',
    heading: {
      family: 'Space Grotesk',
      googleQuery: 'Space+Grotesk:wght@400;500;600;700',
      category: 'display',
      fallbackStack: "'Space Grotesk', 'Avenir Next', 'Century Gothic', 'Trebuchet MS', system-ui, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 700,
    },
    body: {
      family: 'DM Sans',
      googleQuery: 'DM+Sans:wght@400;500;600;700',
      category: 'sans',
      fallbackStack: "'DM Sans', 'Helvetica Neue', 'Segoe UI', Arial, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 400,
    },
    defaults: {
      headingSize: 42,
      headingWeight: 700,
      headingLineHeight: 1.08,
      headingLetterSpacing: -0.03,
      bodySize: 16,
      bodyWeight: 400,
      bodyLineHeight: 1.6,
      bodyLetterSpacing: 0,
      measureCh: 66,
    },
  },
  {
    id: 'merriweather-source',
    label: 'Merriweather + Source Sans 3',
    archetypeKey: 'archMerriweatherSource',
    noteKey: 'noteMerriweatherSource',
    vibe: 'classic',
    heading: {
      family: 'Merriweather',
      googleQuery: 'Merriweather:wght@400;700;900',
      category: 'serif',
      fallbackStack: "'Merriweather', Georgia, Cambria, 'Times New Roman', Times, serif",
      weights: [400, 700],
      defaultWeight: 700,
    },
    body: {
      family: 'Source Sans 3',
      googleQuery: 'Source+Sans+3:wght@400;500;600;700',
      category: 'sans',
      fallbackStack: "'Source Sans 3', 'Segoe UI', 'Liberation Sans', Helvetica, Arial, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 400,
    },
    defaults: {
      headingSize: 38,
      headingWeight: 700,
      headingLineHeight: 1.2,
      headingLetterSpacing: -0.01,
      bodySize: 18,
      bodyWeight: 400,
      bodyLineHeight: 1.72,
      bodyLetterSpacing: 0,
      measureCh: 62,
    },
  },
  {
    id: 'oswald-lato',
    label: 'Oswald + Lato',
    archetypeKey: 'archOswaldLato',
    noteKey: 'noteOswaldLato',
    vibe: 'editorial',
    heading: {
      family: 'Oswald',
      googleQuery: 'Oswald:wght@400;500;600;700',
      category: 'display',
      fallbackStack: "'Oswald', 'Arial Narrow', 'Bahnschrift Condensed', 'Franklin Gothic Medium', Impact, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 700,
    },
    body: {
      family: 'Lato',
      googleQuery: 'Lato:wght@400;700;900',
      category: 'sans',
      fallbackStack: "'Lato', 'Trebuchet MS', 'Helvetica Neue', Arial, sans-serif",
      weights: [400, 700],
      defaultWeight: 400,
    },
    defaults: {
      headingSize: 48,
      headingWeight: 700,
      headingLineHeight: 1.02,
      headingLetterSpacing: 0.01,
      bodySize: 16,
      bodyWeight: 400,
      bodyLineHeight: 1.62,
      bodyLetterSpacing: 0.005,
      measureCh: 65,
    },
  },
  {
    id: 'lora-work',
    label: 'Lora + Work Sans',
    archetypeKey: 'archLoraWork',
    noteKey: 'noteLoraWork',
    vibe: 'classic',
    heading: {
      family: 'Lora',
      googleQuery: 'Lora:wght@400;500;600;700',
      category: 'serif',
      fallbackStack: "'Lora', 'Iowan Old Style', Constantia, 'Lucida Bright', Georgia, serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 600,
    },
    body: {
      family: 'Work Sans',
      googleQuery: 'Work+Sans:wght@400;500;600;700',
      category: 'sans',
      fallbackStack: "'Work Sans', 'Liberation Sans', 'Helvetica Neue', Arial, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 400,
    },
    defaults: {
      headingSize: 40,
      headingWeight: 600,
      headingLineHeight: 1.18,
      headingLetterSpacing: -0.01,
      bodySize: 17,
      bodyWeight: 400,
      bodyLineHeight: 1.68,
      bodyLetterSpacing: 0,
      measureCh: 64,
    },
  },
  {
    id: 'sora-inter',
    label: 'Sora + Inter',
    archetypeKey: 'archSoraInter',
    noteKey: 'noteSoraInter',
    vibe: 'modern',
    heading: {
      family: 'Sora',
      googleQuery: 'Sora:wght@400;500;600;700',
      category: 'display',
      fallbackStack: "'Sora', 'Avenir Next', 'Segoe UI', system-ui, -apple-system, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 600,
    },
    body: {
      family: 'Inter',
      googleQuery: 'Inter:wght@400;500;600;700',
      category: 'sans',
      fallbackStack: "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 400,
    },
    defaults: {
      headingSize: 40,
      headingWeight: 600,
      headingLineHeight: 1.12,
      headingLetterSpacing: -0.025,
      bodySize: 16,
      bodyWeight: 400,
      bodyLineHeight: 1.6,
      bodyLetterSpacing: -0.005,
      measureCh: 66,
    },
  },
  {
    id: 'bitter-open',
    label: 'Bitter + Open Sans',
    archetypeKey: 'archBitterOpen',
    noteKey: 'noteBitterOpen',
    vibe: 'modern',
    heading: {
      family: 'Bitter',
      googleQuery: 'Bitter:wght@400;500;600;700',
      category: 'slab',
      fallbackStack: "'Bitter', Rockwell, 'Courier New', 'Liberation Serif', Georgia, serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 700,
    },
    body: {
      family: 'Open Sans',
      googleQuery: 'Open+Sans:wght@400;500;600;700',
      category: 'sans',
      fallbackStack: "'Open Sans', 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 400,
    },
    defaults: {
      headingSize: 38,
      headingWeight: 700,
      headingLineHeight: 1.18,
      headingLetterSpacing: -0.01,
      bodySize: 16,
      bodyWeight: 400,
      bodyLineHeight: 1.65,
      bodyLetterSpacing: 0,
      measureCh: 68,
    },
  },
  {
    id: 'cormorant-montserrat',
    label: 'Cormorant Garamond + Montserrat',
    archetypeKey: 'archCormorantMontserrat',
    noteKey: 'noteCormorantMontserrat',
    vibe: 'editorial',
    heading: {
      family: 'Cormorant Garamond',
      googleQuery: 'Cormorant+Garamond:wght@400;500;600;700',
      category: 'serif',
      fallbackStack: "'Cormorant Garamond', Garamond, 'EB Garamond', Baskerville, 'Times New Roman', serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 600,
    },
    body: {
      family: 'Montserrat',
      googleQuery: 'Montserrat:wght@400;500;600;700',
      category: 'sans',
      fallbackStack: "'Montserrat', Avenir, 'Century Gothic', 'Helvetica Neue', Arial, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 400,
    },
    defaults: {
      headingSize: 50,
      headingWeight: 600,
      headingLineHeight: 1.05,
      headingLetterSpacing: -0.01,
      bodySize: 15,
      bodyWeight: 400,
      bodyLineHeight: 1.7,
      bodyLetterSpacing: 0.015,
      measureCh: 62,
    },
  },
  {
    id: 'instrument-geist',
    label: 'Instrument Serif + Geist',
    archetypeKey: 'archInstrumentGeist',
    noteKey: 'noteInstrumentGeist',
    vibe: 'modern',
    heading: {
      family: 'Instrument Serif',
      googleQuery: 'Instrument+Serif:ital@0;1',
      category: 'serif',
      fallbackStack: "'Instrument Serif', Baskerville, 'Bodoni MT', Didot, Georgia, serif",
      weights: [400],
      defaultWeight: 400,
    },
    body: {
      family: 'Geist',
      googleQuery: 'Geist:wght@400;500;600;700',
      category: 'sans',
      fallbackStack: "'Geist', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 400,
    },
    defaults: {
      headingSize: 52,
      headingWeight: 400,
      headingLineHeight: 1.04,
      headingLetterSpacing: -0.02,
      bodySize: 16,
      bodyWeight: 400,
      bodyLineHeight: 1.62,
      bodyLetterSpacing: -0.005,
      measureCh: 65,
    },
  },
  {
    id: 'plex-serif-sans',
    label: 'IBM Plex Serif + IBM Plex Sans',
    archetypeKey: 'archPlexSerifSans',
    noteKey: 'notePlexSerifSans',
    vibe: 'classic',
    heading: {
      family: 'IBM Plex Serif',
      googleQuery: 'IBM+Plex+Serif:wght@400;500;600;700',
      category: 'serif',
      fallbackStack: "'IBM Plex Serif', Cambria, 'Liberation Serif', Georgia, serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 600,
    },
    body: {
      family: 'IBM Plex Sans',
      googleQuery: 'IBM+Plex+Sans:wght@400;500;600;700',
      category: 'sans',
      fallbackStack: "'IBM Plex Sans', 'Segoe UI', 'Liberation Sans', Arial, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 400,
    },
    defaults: {
      headingSize: 38,
      headingWeight: 600,
      headingLineHeight: 1.18,
      headingLetterSpacing: -0.015,
      bodySize: 16,
      bodyWeight: 400,
      bodyLineHeight: 1.65,
      bodyLetterSpacing: 0,
      measureCh: 68,
    },
  },
  {
    id: 'jetbrains-geist',
    label: 'JetBrains Mono + Geist',
    archetypeKey: 'archJetbrainsGeist',
    noteKey: 'noteJetbrainsGeist',
    vibe: 'tech',
    heading: {
      family: 'JetBrains Mono',
      googleQuery: 'JetBrains+Mono:wght@400;500;600;700',
      category: 'mono',
      fallbackStack: "'JetBrains Mono', 'Cascadia Code', 'SF Mono', Consolas, 'Liberation Mono', ui-monospace, monospace",
      weights: [400, 500, 600, 700],
      defaultWeight: 600,
    },
    body: {
      family: 'Geist',
      googleQuery: 'Geist:wght@400;500;600;700',
      category: 'sans',
      fallbackStack: "'Geist', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
      weights: [400, 500, 600, 700],
      defaultWeight: 400,
    },
    defaults: {
      headingSize: 34,
      headingWeight: 600,
      headingLineHeight: 1.18,
      headingLetterSpacing: -0.025,
      bodySize: 16,
      bodyWeight: 400,
      bodyLineHeight: 1.64,
      bodyLetterSpacing: 0,
      measureCh: 66,
    },
  },
];

export function filterPairingsByVibe(vibe: PairingVibe | 'all'): FontPairing[] {
  const list: FontPairing[] = [...FONT_PAIRINGS];
  if (vibe === 'all') return list;
  return list.filter((p) => p.vibe === vibe);
}

export function getPairingById(id: string): FontPairing | undefined {
  return FONT_PAIRINGS.find((p) => p.id === id);
}

export function getThemeById(id: ReadingThemeId): ReadingTheme {
  return READING_THEMES.find((t) => t.id === id) ?? READING_THEMES[0];
}

export function controlsFromPairing(pairing: FontPairing, swapped = false): TypographyControls {
  return {
    ...pairing.defaults,
    swapped,
  };
}

export function resolveActiveFonts(
  pairing: FontPairing,
  swapped: boolean,
): { heading: FontSpec; body: FontSpec } {
  if (swapped) {
    return { heading: pairing.body, body: pairing.heading };
  }
  return { heading: pairing.heading, body: pairing.body };
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeControls(controls: TypographyControls): TypographyControls {
  return {
    headingSize: clampNumber(controls.headingSize, BOUNDS.headingSize.min, BOUNDS.headingSize.max),
    headingWeight: clampNumber(
      Math.round(controls.headingWeight / 100) * 100,
      BOUNDS.headingWeight.min,
      BOUNDS.headingWeight.max,
    ),
    headingLineHeight: Number(
      clampNumber(
        controls.headingLineHeight,
        BOUNDS.headingLineHeight.min,
        BOUNDS.headingLineHeight.max,
      ).toFixed(2),
    ),
    headingLetterSpacing: Number(
      clampNumber(
        controls.headingLetterSpacing,
        BOUNDS.headingLetterSpacing.min,
        BOUNDS.headingLetterSpacing.max,
      ).toFixed(3),
    ),
    bodySize: clampNumber(controls.bodySize, BOUNDS.bodySize.min, BOUNDS.bodySize.max),
    bodyWeight: clampNumber(
      Math.round(controls.bodyWeight / 100) * 100,
      BOUNDS.bodyWeight.min,
      BOUNDS.bodyWeight.max,
    ),
    bodyLineHeight: Number(
      clampNumber(
        controls.bodyLineHeight,
        BOUNDS.bodyLineHeight.min,
        BOUNDS.bodyLineHeight.max,
      ).toFixed(2),
    ),
    bodyLetterSpacing: Number(
      clampNumber(
        controls.bodyLetterSpacing,
        BOUNDS.bodyLetterSpacing.min,
        BOUNDS.bodyLetterSpacing.max,
      ).toFixed(3),
    ),
    measureCh: Math.round(clampNumber(controls.measureCh, BOUNDS.measureCh.min, BOUNDS.measureCh.max)),
    swapped: Boolean(controls.swapped),
  };
}

export function computeScaleRatio(headingSize: number, bodySize: number): number {
  const safeBody = bodySize > 0 ? bodySize : 16;
  return Number((headingSize / safeBody).toFixed(2));
}

export function validateSampleText(
  text: string,
  maxChars: number,
): { ok: true; value: string } | { ok: false; error: TextValidationError } {
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }
  if (text.length > maxChars) {
    return { ok: false, error: 'too_long' };
  }
  return { ok: true, value: trimmed };
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Invalid 6-digit hex color: ${hex}`);
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function channelLuminance(channel: number): number {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex);
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function evaluateWcagContrast(foregroundHex: string, backgroundHex: string): ContrastResult {
  const raw = contrastRatio(foregroundHex, backgroundHex);
  const rounded = raw.toFixed(2);
  const aaNormal = raw >= 4.5;
  const aaLarge = raw >= 3;
  const aaaNormal = raw >= 7;
  const aaaLarge = raw >= 4.5;

  let grade: WcagGrade = 'Fail';
  if (aaaNormal) {
    grade = 'AAA';
  } else if (aaNormal) {
    grade = 'AA';
  } else if (aaLarge) {
    grade = 'AA Large';
  }

  return {
    ratio: raw,
    rounded,
    grade,
    aaNormal,
    aaLarge,
    aaaNormal,
    aaaLarge,
  };
}

export function buildGoogleFontsUrl(pairing: FontPairing): string {
  const queries: string[] = [pairing.heading.googleQuery];
  if (pairing.body.family !== pairing.heading.family) {
    queries.push(pairing.body.googleQuery);
  }
  const uniqueQueries: string[] = Array.from(new Set(queries));
  const queryParams = uniqueQueries.map((q) => `family=${q}`).join('&');
  return `https://fonts.googleapis.com/css2?${queryParams}&display=swap`;
}

export function formatCodeSnippet(
  pairing: FontPairing,
  controls: TypographyControls,
  theme: ReadingTheme,
  format: CodeFormatId,
): string {
  const safe = sanitizeControls(controls);
  const active = resolveActiveFonts(pairing, safe.swapped);
  const googleUrl = buildGoogleFontsUrl(pairing);

  switch (format) {
    case 'google-link':
      return [
        '<link rel="preconnect" href="https://fonts.googleapis.com">',
        '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
        `<link href="${googleUrl}" rel="stylesheet">`,
      ].join('\n');

    case 'google-import':
      return `@import url('${googleUrl}');`;

    case 'tailwind':
      return [
        '@theme {',
        `  --font-display: ${active.heading.fallbackStack};`,
        `  --font-body: ${active.body.fallbackStack};`,
        `  --text-heading: ${(safe.headingSize / 16).toFixed(3).replace(/\.?0+$/, '')}rem;`,
        `  --text-body: ${(safe.bodySize / 16).toFixed(3).replace(/\.?0+$/, '')}rem;`,
        `  --tracking-heading: ${safe.headingLetterSpacing}em;`,
        `  --tracking-body: ${safe.bodyLetterSpacing}em;`,
        `  --leading-heading: ${safe.headingLineHeight};`,
        `  --leading-body: ${safe.bodyLineHeight};`,
        `  --container-measure: ${safe.measureCh}ch;`,
        '}',
      ].join('\n');

    case 'css-vars':
      return [
        ':root {',
        `  --font-heading: ${active.heading.fallbackStack};`,
        `  --font-body: ${active.body.fallbackStack};`,
        `  --heading-size: ${safe.headingSize}px;`,
        `  --heading-weight: ${safe.headingWeight};`,
        `  --heading-line-height: ${safe.headingLineHeight};`,
        `  --heading-letter-spacing: ${safe.headingLetterSpacing}em;`,
        `  --body-size: ${safe.bodySize}px;`,
        `  --body-weight: ${safe.bodyWeight};`,
        `  --body-line-height: ${safe.bodyLineHeight};`,
        `  --body-letter-spacing: ${safe.bodyLetterSpacing}em;`,
        `  --reading-measure: ${safe.measureCh}ch;`,
        `  --color-bg: ${theme.bg};`,
        `  --color-heading: ${theme.heading};`,
        `  --color-body: ${theme.body};`,
        `  --color-muted: ${theme.muted};`,
        `  --color-accent: ${theme.accent};`,
        '}',
      ].join('\n');
  }
}

export function estimateReadingMinutes(text: string): number {
  const words = text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  if (words.length === 0) return 0;
  return Math.max(1, Math.round(words.length / 200));
}
