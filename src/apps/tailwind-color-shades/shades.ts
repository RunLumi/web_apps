export const SHADE_STOPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

export type ShadeStop = (typeof SHADE_STOPS)[number];
export type LockBaseMode = 'nearest' | '500';
export type ExportFormat = 'tailwind-v4' | 'tailwind-v3' | 'css-vars' | 'oklch' | 'json';
export type WcagGrade = 'AAA' | 'AA' | 'large' | 'fail';

export type Rgb = { r: number; g: number; b: number };
export type Hsl = { h: number; s: number; l: number };
export type Oklab = { l: number; a: number; b: number };
export type Oklch = { l: number; c: number; h: number };

export type ColorSwatch = {
  stop: ShadeStop;
  hex: string;
  rgb: Rgb;
  rgbText: string;
  hsl: Hsl;
  hslText: string;
  oklch: Oklch;
  oklchText: string;
  contrastWhite: number;
  contrastBlack: number;
  wcagWhite: WcagGrade;
  wcagBlack: WcagGrade;
  bestInk: '#ffffff' | '#111827' | '#000000';
  isBase: boolean;
};

export type PresetKey = 'indigo' | 'teal' | 'amber' | 'rose' | 'slate';

export type ColorPreset = {
  key: PresetKey;
  hex: string;
  tokenName: string;
};

export const COLOR_PRESETS: readonly ColorPreset[] = [
  { key: 'indigo', hex: '#4f46e5', tokenName: 'indigo' },
  { key: 'teal', hex: '#0d9488', tokenName: 'teal' },
  { key: 'amber', hex: '#f59e0b', tokenName: 'amber' },
  { key: 'rose', hex: '#e11d48', tokenName: 'rose' },
  { key: 'slate', hex: '#64748b', tokenName: 'slate' },
] as const;

export const EXPORT_FORMATS: readonly ExportFormat[] = [
  'tailwind-v4',
  'tailwind-v3',
  'css-vars',
  'oklch',
  'json',
] as const;

export const DEFAULT_HEX = '#4f46e5';
export const DEFAULT_TOKEN_NAME = 'brand';
export const DEFAULT_LOCK_BASE: LockBaseMode = 'nearest';
export const DEFAULT_FORMAT: ExportFormat = 'tailwind-v4';

export const CONTRAST_WHITE = '#ffffff';
export const CONTRAST_BLACK = '#000000' as const;
export const INK_LIGHT = '#ffffff' as const;
export const INK_DARK = '#111827' as const;

// Perceptual OKLCH lightness targets modeled on Tailwind CSS v4 scales.
const STOP_LIGHTNESS: Record<ShadeStop, number> = {
  50: 0.972,
  100: 0.935,
  200: 0.868,
  300: 0.782,
  400: 0.678,
  500: 0.585,
  600: 0.505,
  700: 0.425,
  800: 0.352,
  900: 0.285,
  950: 0.205,
};

const STOP_500_INDEX = SHADE_STOPS.indexOf(500);
const MAX_TOKEN_LENGTH = 40;

const HEX_3_RE = /^#?([0-9a-fA-F]{3})$/;
const HEX_6_RE = /^#?([0-9a-fA-F]{6})$/;
const JS_IDENT_RE = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/;

export function parseHex(input: string): string | null {
  const trimmed = input.trim();
  const m6 = HEX_6_RE.exec(trimmed);
  if (m6) return `#${m6[1].toLowerCase()}`;
  const m3 = HEX_3_RE.exec(trimmed);
  if (m3) {
    const [r, g, b] = m3[1].toLowerCase();
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

export function sanitizeTokenName(input: string): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_TOKEN_LENGTH)
    .replace(/-+$/g, '');
  return cleaned || DEFAULT_TOKEN_NAME;
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function hexToRgb(hex: string): Rgb {
  const normalized = parseHex(hex);
  if (!normalized) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  return {
    r: parseInt(normalized.slice(1, 3), 16),
    g: parseInt(normalized.slice(3, 5), 16),
    b: parseInt(normalized.slice(5, 7), 16),
  };
}

export function rgbToHex(rgb: Rgb): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

export function srgbToLinear(channel: number): number {
  const c = clamp01(channel);
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(channel: number): number {
  const c = clamp01(channel);
  return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

// Björn Ottosson's OKLab conversion matrices (D65 white point).
export function linearRgbToOklab(r: number, g: number, b: number): Oklab {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return {
    l: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

export function oklabToLinearRgb(oklab: Oklab): { r: number; g: number; b: number } {
  const l_ = oklab.l + 0.3963377774 * oklab.a + 0.2158037573 * oklab.b;
  const m_ = oklab.l - 0.1055613458 * oklab.a - 0.0638541728 * oklab.b;
  const s_ = oklab.l - 0.0894841775 * oklab.a - 1.291485548 * oklab.b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}

export function oklabToOklch(oklab: Oklab): Oklch {
  const c = Math.sqrt(oklab.a * oklab.a + oklab.b * oklab.b);
  let h = (Math.atan2(oklab.b, oklab.a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l: oklab.l, c, h: c < 0.0001 ? 0 : h };
}

export function oklchToOklab(oklch: Oklch): Oklab {
  const rad = (oklch.h * Math.PI) / 180;
  return {
    l: oklch.l,
    a: oklch.c * Math.cos(rad),
    b: oklch.c * Math.sin(rad),
  };
}

export function rgbToOklch(rgb: Rgb): Oklch {
  const lab = linearRgbToOklab(
    srgbToLinear(rgb.r / 255),
    srgbToLinear(rgb.g / 255),
    srgbToLinear(rgb.b / 255),
  );
  return oklabToOklch(lab);
}

function isInLinearSrgbGamut(r: number, g: number, b: number): boolean {
  const eps = 1e-6;
  return r >= -eps && r <= 1 + eps && g >= -eps && g <= 1 + eps && b >= -eps && b <= 1 + eps;
}

/**
 * Converts OKLCH to sRGB while preserving lightness and hue via binary search on chroma.
 */
export function oklchToRgbClamped(oklch: Oklch): { rgb: Rgb; oklch: Oklch } {
  const l = clamp01(oklch.l);
  const h = ((oklch.h % 360) + 360) % 360;
  const requestedC = Math.max(0, oklch.c);

  const raw = oklabToLinearRgb(oklchToOklab({ l, c: requestedC, h }));
  if (isInLinearSrgbGamut(raw.r, raw.g, raw.b)) {
    return {
      rgb: {
        r: clampByte(linearToSrgb(raw.r) * 255),
        g: clampByte(linearToSrgb(raw.g) * 255),
        b: clampByte(linearToSrgb(raw.b) * 255),
      },
      oklch: { l, c: requestedC, h: requestedC < 0.0001 ? 0 : h },
    };
  }

  let lo = 0;
  let hi = requestedC;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    const candidate = oklabToLinearRgb(oklchToOklab({ l, c: mid, h }));
    if (isInLinearSrgbGamut(candidate.r, candidate.g, candidate.b)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const finalLin = oklabToLinearRgb(oklchToOklab({ l, c: lo, h }));
  return {
    rgb: {
      r: clampByte(linearToSrgb(finalLin.r) * 255),
      g: clampByte(linearToSrgb(finalLin.g) * 255),
      b: clampByte(linearToSrgb(finalLin.b) * 255),
    },
    oklch: { l, c: lo, h: lo < 0.0001 ? 0 : h },
  };
}

export function rgbToHsl(rgb: Rgb): Hsl {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    if (max === r) {
      h = ((g - b) / delta) % 6;
    } else if (max === g) {
      h = (b - r) / delta + 2;
    } else {
      h = (r - g) / delta + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function relativeLuminance(rgb: Rgb): number {
  const r = srgbToLinear(rgb.r / 255);
  const g = srgbToLinear(rgb.g / 255);
  const b = srgbToLinear(rgb.b / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexToRgb(hexA));
  const l2 = relativeLuminance(hexToRgb(hexB));
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

/** Rounds to 2 decimals, but never up to a WCAG threshold the raw ratio does not reach. */
export function roundContrast(ratio: number): number {
  const rounded = Math.round(ratio * 100) / 100;
  const crossed = [3, 4.5, 7].some((min) => ratio < min && rounded >= min);
  return crossed ? Math.round(rounded * 100 - 1) / 100 : rounded;
}

export function gradeWcag(ratio: number): WcagGrade {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'large';
  return 'fail';
}

export function formatOklch(oklch: Oklch): string {
  const l = oklch.l.toFixed(4);
  const c = oklch.c.toFixed(4);
  const h = oklch.c < 0.0001 ? '0' : oklch.h.toFixed(2);
  return `oklch(${l} ${c} ${h})`;
}

export function formatHsl(hsl: Hsl): string {
  return `hsl(${hsl.h} ${hsl.s}% ${hsl.l}%)`;
}

export function formatRgb(rgb: Rgb): string {
  return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
}

function findNearestStopIndex(targetL: number): number {
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < SHADE_STOPS.length; i++) {
    const diff = Math.abs(STOP_LIGHTNESS[SHADE_STOPS[i]] - targetL);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Generates an 11-step monotonic lightness ramp passing exactly through (anchorIndex, anchorL).
 */
function buildLightnessCurve(anchorIndex: number, anchorL: number): number[] {
  const lastIndex = SHADE_STOPS.length - 1;
  const lightStart = Math.max(STOP_LIGHTNESS[50], anchorL + (anchorIndex > 0 ? 0.02 * anchorIndex : 0));
  const topL = Math.min(0.992, lightStart);
  const bottomMin = Math.min(STOP_LIGHTNESS[950], anchorL - (anchorIndex < lastIndex ? 0.02 * (lastIndex - anchorIndex) : 0));
  const bottomL = Math.max(0.12, bottomMin);

  const curve: number[] = new Array(SHADE_STOPS.length);
  curve[anchorIndex] = anchorL;

  if (anchorIndex > 0) {
    const refTop = STOP_LIGHTNESS[SHADE_STOPS[0]];
    const refAnchor = STOP_LIGHTNESS[SHADE_STOPS[anchorIndex]];
    const refSpan = refTop - refAnchor;
    for (let i = 0; i < anchorIndex; i++) {
      const refRatio = refSpan > 0 ? (STOP_LIGHTNESS[SHADE_STOPS[i]] - refAnchor) / refSpan : 1 - i / anchorIndex;
      const startL = anchorL >= 0.992 ? anchorL : Math.max(anchorL, topL);
      curve[i] = anchorL + (startL - anchorL) * refRatio;
    }
  }

  if (anchorIndex < lastIndex) {
    const refAnchor = STOP_LIGHTNESS[SHADE_STOPS[anchorIndex]];
    const refBottom = STOP_LIGHTNESS[SHADE_STOPS[lastIndex]];
    const refSpan = refAnchor - refBottom;
    for (let i = anchorIndex + 1; i <= lastIndex; i++) {
      const refRatio =
        refSpan > 0
          ? (refAnchor - STOP_LIGHTNESS[SHADE_STOPS[i]]) / refSpan
          : (i - anchorIndex) / (lastIndex - anchorIndex);
      const endL = anchorL <= 0.12 ? anchorL : Math.min(anchorL, bottomL);
      curve[i] = anchorL - (anchorL - endL) * refRatio;
    }
  }

  return curve;
}

/**
 * Scales chroma smoothly down at the lightest and darkest ends to avoid neon or muddy extremes.
 */
function taperChroma(baseL: number, baseC: number, targetL: number): number {
  if (baseC < 0.0005) return baseC;
  if (targetL >= baseL) {
    const t = clamp01((targetL - baseL) / Math.max(0.01, 1 - baseL));
    return baseC * (1 - 0.86 * Math.pow(t, 1.35));
  }
  const t = clamp01((baseL - targetL) / Math.max(0.01, baseL));
  return baseC * (1 - 0.74 * Math.pow(t, 1.05));
}

/**
 * Label color for text on a swatch. Some mid-tones give neither white nor slate ink 4.5:1;
 * pure black always does there.
 */
export function pickInk(hex: string): ColorSwatch['bestInk'] {
  const light = contrastRatio(hex, INK_LIGHT);
  const dark = contrastRatio(hex, INK_DARK);
  if (Math.max(light, dark) < 4.5) return CONTRAST_BLACK;
  return light >= dark ? INK_LIGHT : INK_DARK;
}

/** True when the lightness range is clipped, so two or more stops share a color. */
export function hasRepeatedShades(swatches: readonly ColorSwatch[]): boolean {
  return new Set(swatches.map((s) => s.hex)).size < swatches.length;
}

function buildSwatch(stop: ShadeStop, hex: string, oklch: Oklch, isBase: boolean): ColorSwatch {
  const rgb = hexToRgb(hex);
  const hsl = rgbToHsl(rgb);
  const contrastWhite = roundContrast(contrastRatio(hex, CONTRAST_WHITE));
  const contrastBlack = roundContrast(contrastRatio(hex, CONTRAST_BLACK));
  return {
    stop,
    hex,
    rgb,
    rgbText: formatRgb(rgb),
    hsl,
    hslText: formatHsl(hsl),
    oklch,
    oklchText: formatOklch(oklch),
    contrastWhite,
    contrastBlack,
    wcagWhite: gradeWcag(contrastWhite),
    wcagBlack: gradeWcag(contrastBlack),
    bestInk: pickInk(hex),
    isBase,
  };
}

export function generateShadeScale(baseHexInput: string, lockBase: LockBaseMode = DEFAULT_LOCK_BASE): ColorSwatch[] {
  const baseHex = parseHex(baseHexInput);
  if (!baseHex) {
    throw new Error(`Invalid hex color: ${baseHexInput}`);
  }
  const baseRgb = hexToRgb(baseHex);
  const baseOklch = rgbToOklch(baseRgb);
  const anchorIndex = lockBase === '500' ? STOP_500_INDEX : findNearestStopIndex(baseOklch.l);
  const lightnessCurve = buildLightnessCurve(anchorIndex, baseOklch.l);

  return SHADE_STOPS.map((stop, idx) => {
    if (idx === anchorIndex) {
      return buildSwatch(stop, baseHex, baseOklch, true);
    }
    const targetL = lightnessCurve[idx];
    const targetC = taperChroma(baseOklch.l, baseOklch.c, targetL);
    const clamped = oklchToRgbClamped({ l: targetL, c: targetC, h: baseOklch.h });
    const hex = rgbToHex(clamped.rgb);
    return buildSwatch(stop, hex, rgbToOklch(clamped.rgb), false);
  });
}

export function formatExport(
  swatches: readonly ColorSwatch[],
  tokenNameInput: string,
  format: ExportFormat,
): string {
  const name = sanitizeTokenName(tokenNameInput);

  switch (format) {
    case 'tailwind-v4': {
      const lines = swatches.map((s) => `  --color-${name}-${s.stop}: ${s.hex};`);
      return `@theme {\n${lines.join('\n')}\n}`;
    }
    case 'oklch': {
      const lines = swatches.map((s) => `  --color-${name}-${s.stop}: ${s.oklchText};`);
      return `@theme {\n${lines.join('\n')}\n}`;
    }
    case 'css-vars': {
      const lines = swatches.map((s) => `  --color-${name}-${s.stop}: ${s.hex};`);
      return `:root {\n${lines.join('\n')}\n}`;
    }
    case 'tailwind-v3': {
      const key = JS_IDENT_RE.test(name) ? name : `'${name}'`;
      const lines = swatches.map((s) => `          ${s.stop}: '${s.hex}',`);
      return [
        'module.exports = {',
        '  theme: {',
        '    extend: {',
        '      colors: {',
        `        ${key}: {`,
        ...lines,
        '        },',
        '      },',
        '    },',
        '  },',
        '};',
      ].join('\n');
    }
    case 'json': {
      const entries: Record<string, string> = {};
      for (const s of swatches) {
        entries[String(s.stop)] = s.hex;
      }
      return JSON.stringify({ [name]: entries }, null, 2);
    }
  }
}

export function getExportExtension(format: ExportFormat): 'css' | 'js' | 'json' {
  if (format === 'tailwind-v3') return 'js';
  if (format === 'json') return 'json';
  return 'css';
}

export function getExportMimeType(format: ExportFormat): string {
  if (format === 'tailwind-v3') return 'text/javascript';
  if (format === 'json') return 'application/json';
  return 'text/css';
}
