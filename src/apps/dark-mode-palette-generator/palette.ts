export type Result<T, E = PaletteErrorCode> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export type PaletteErrorCode =
  | 'INVALID_HEX'
  | 'INVALID_STRATEGY'
  | 'INVALID_TARGET'
  | 'CHROMA_OUT_OF_RANGE'
  | 'ELEVATION_OUT_OF_RANGE';

export type ColorField =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'background'
  | 'surface'
  | 'text';

export type DarkStrategyId = 'oled' | 'charcoal' | 'brand-slate' | 'sepia';

export type ContrastTargetId = 'aa' | 'aaa';

export type WcagGrade = 'AAA' | 'AA' | 'AA-large' | 'FAIL';

export type ExportTabId = 'css' | 'tailwind' | 'json';

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Oklab {
  l: number;
  a: number;
  b: number;
}

export interface Oklch {
  l: number;
  c: number;
  h: number;
}

export interface BrandColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
}

export interface PaletteOptions {
  strategy: DarkStrategyId;
  target: ContrastTargetId;
  chromaRetention: number;
  elevationScale: number;
}

export type PresetId =
  | 'editorial-indigo'
  | 'forest-emerald'
  | 'terracotta-craft'
  | 'ocean-teal';

export interface BrandPreset {
  id: PresetId;
  colors: BrandColors;
}

export interface DarkTokenSet {
  surface0: string;
  surface1: string;
  surface2: string;
  surface3: string;
  surface4: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryHover: string;
  primaryOn: string;
  primarySoft: string;
  primarySoftFg: string;
  secondary: string;
  secondaryOn: string;
  secondarySoft: string;
  secondarySoftFg: string;
  accent: string;
  accentOn: string;
  accentSoft: string;
  accentSoftFg: string;
  success: string;
  successBg: string;
  successBorder: string;
  successText: string;
  warning: string;
  warningBg: string;
  warningBorder: string;
  warningText: string;
  danger: string;
  dangerBg: string;
  dangerBorder: string;
  dangerText: string;
  info: string;
  infoBg: string;
  infoBorder: string;
  infoText: string;
}

export interface LightDerivedTokens {
  background: string;
  surface: string;
  surfaceElevated: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryOn: string;
  primarySoft: string;
  primarySoftFg: string;
  secondary: string;
  secondaryOn: string;
  accent: string;
  accentOn: string;
  successBg: string;
  successBorder: string;
  successText: string;
}

export type ContrastCheckId =
  | 'textPrimaryOnSurface0'
  | 'textPrimaryOnSurface1'
  | 'textSecondaryOnSurface1'
  | 'textMutedOnSurface1'
  | 'primaryOnSurface1'
  | 'primaryOnBtn'
  | 'primarySoftPair'
  | 'secondaryOnSurface1'
  | 'secondaryOnBtn'
  | 'accentOnSurface1'
  | 'accentOnBtn'
  | 'successPair'
  | 'warningPair'
  | 'dangerPair'
  | 'infoPair';

export interface ContrastCheck {
  id: ContrastCheckId;
  fg: string;
  bg: string;
  ratio: number;
  targetRatio: number;
  grade: WcagGrade;
  pass: boolean;
}

export interface SurfaceStep {
  level: 0 | 1 | 2 | 3 | 4;
  token: 'surface0' | 'surface1' | 'surface2' | 'surface3' | 'surface4';
  hex: string;
  luminance: number;
  oklch: Oklch;
}

export interface GeneratedPalette {
  strategy: DarkStrategyId;
  target: ContrastTargetId;
  targetRatio: number;
  chromaRetention: number;
  elevationScale: number;
  inputLight: BrandColors;
  light: LightDerivedTokens;
  dark: DarkTokenSet;
  surfaces: SurfaceStep[];
  brandOklchShift: {
    primaryLight: Oklch;
    primaryDark: Oklch;
    secondaryLight: Oklch;
    secondaryDark: Oklch;
    accentLight: Oklch;
    accentDark: Oklch;
  };
  checks: ContrastCheck[];
  allPassed: boolean;
  minRatio: number;
}

export const CHROMA_MIN = 0.4;
export const CHROMA_MAX = 1.0;
export const DEFAULT_CHROMA = 0.78;

export const ELEVATION_MIN = 0.6;
export const ELEVATION_MAX = 1.5;
export const DEFAULT_ELEVATION = 1.0;

export const DEFAULT_STRATEGY: DarkStrategyId = 'brand-slate';
export const DEFAULT_TARGET: ContrastTargetId = 'aa';

export const STRATEGIES: readonly DarkStrategyId[] = [
  'oled',
  'charcoal',
  'brand-slate',
  'sepia',
];

export const TARGETS: readonly ContrastTargetId[] = ['aa', 'aaa'];

export const BRAND_PRESETS: readonly BrandPreset[] = [
  {
    id: 'editorial-indigo',
    colors: {
      primary: '#4338ca',
      secondary: '#0f766e',
      accent: '#d97706',
      background: '#faf9f6',
      surface: '#ffffff',
      text: '#18181b',
    },
  },
  {
    id: 'forest-emerald',
    colors: {
      primary: '#047857',
      secondary: '#334155',
      accent: '#b45309',
      background: '#f6f8f6',
      surface: '#ffffff',
      text: '#14221a',
    },
  },
  {
    id: 'terracotta-craft',
    colors: {
      primary: '#c2410c',
      secondary: '#4d7c0f',
      accent: '#7c3aed',
      background: '#fbf7f2',
      surface: '#ffffff',
      text: '#271b16',
    },
  },
  {
    id: 'ocean-teal',
    colors: {
      primary: '#0e7490',
      secondary: '#1d4ed8',
      accent: '#e11d48',
      background: '#f4f8fa',
      surface: '#ffffff',
      text: '#0f1e28',
    },
  },
];

export const DEFAULT_BRAND_COLORS: BrandColors = {
  primary: '#4338ca',
  secondary: '#0f766e',
  accent: '#d97706',
  background: '#faf9f6',
  surface: '#ffffff',
  text: '#18181b',
};

export const DEFAULT_OPTIONS: PaletteOptions = {
  strategy: DEFAULT_STRATEGY,
  target: DEFAULT_TARGET,
  chromaRetention: DEFAULT_CHROMA,
  elevationScale: DEFAULT_ELEVATION,
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizeHex(raw: string): Result<string> {
  const trimmed = raw.trim();
  const stripped = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  if (/^[0-9a-fA-F]{3}$/.test(stripped)) {
    const r = stripped.charAt(0);
    const g = stripped.charAt(1);
    const b = stripped.charAt(2);
    return { ok: true, value: `#${r}${r}${g}${g}${b}${b}`.toLowerCase() };
  }
  if (/^[0-9a-fA-F]{6}$/.test(stripped)) {
    return { ok: true, value: `#${stripped.toLowerCase()}` };
  }
  return { ok: false, error: 'INVALID_HEX' };
}

export function parseHexColor(raw: string): Result<Rgb> {
  const norm = normalizeHex(raw);
  if (!norm.ok) return norm;
  const hex = norm.value;
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
  return { ok: true, value: { r, g, b } };
}

export function rgbToHex(rgb: Rgb): string {
  const toByte = (v: number): string => {
    const n = Math.round(clamp(v, 0, 1) * 255);
    return n.toString(16).padStart(2, '0');
  };
  return `#${toByte(rgb.r)}${toByte(rgb.g)}${toByte(rgb.b)}`;
}

export function srgbToLinear(c: number): number {
  const v = clamp(c, 0, 1);
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(c: number): number {
  const v = clamp(c, 0, 1);
  return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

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

export function oklabToLinearRgbUnclamped(lab: Oklab): Rgb {
  const l_ = lab.l + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.l - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.l - 0.0894841775 * lab.a - 1.291485548 * lab.b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return {
    r: +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}

export function oklabToOklch(lab: Oklab): Oklch {
  const c = Math.hypot(lab.a, lab.b);
  let h = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return {
    l: lab.l,
    c,
    h: c < 1e-6 ? 0 : h,
  };
}

export function oklchToOklab(lch: Oklch): Oklab {
  const rad = (lch.h * Math.PI) / 180;
  return {
    l: lch.l,
    a: lch.c * Math.cos(rad),
    b: lch.c * Math.sin(rad),
  };
}

export function rgbToOklch(rgb: Rgb): Oklch {
  const lab = linearRgbToOklab(
    srgbToLinear(rgb.r),
    srgbToLinear(rgb.g),
    srgbToLinear(rgb.b),
  );
  return oklabToOklch(lab);
}

export function isInLinearSrgbGamut(rgb: Rgb): boolean {
  const eps = 1e-6;
  return (
    rgb.r >= -eps &&
    rgb.r <= 1 + eps &&
    rgb.g >= -eps &&
    rgb.g <= 1 + eps &&
    rgb.b >= -eps &&
    rgb.b <= 1 + eps
  );
}

export function oklchToSrgbGamutMapped(lch: Oklch): Rgb {
  const clampedL = clamp(lch.l, 0, 1);
  if (clampedL <= 0.0001) return { r: 0, g: 0, b: 0 };
  if (clampedL >= 0.9999) return { r: 1, g: 1, b: 1 };

  const targetC = Math.max(0, lch.c);
  const direct = oklabToLinearRgbUnclamped(
    oklchToOklab({ l: clampedL, c: targetC, h: lch.h }),
  );
  if (isInLinearSrgbGamut(direct)) {
    return {
      r: linearToSrgb(direct.r),
      g: linearToSrgb(direct.g),
      b: linearToSrgb(direct.b),
    };
  }

  let lo = 0;
  let hi = targetC;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) * 0.5;
    const candidate = oklabToLinearRgbUnclamped(
      oklchToOklab({ l: clampedL, c: mid, h: lch.h }),
    );
    if (isInLinearSrgbGamut(candidate)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const mapped = oklabToLinearRgbUnclamped(
    oklchToOklab({ l: clampedL, c: lo, h: lch.h }),
  );
  return {
    r: linearToSrgb(mapped.r),
    g: linearToSrgb(mapped.g),
    b: linearToSrgb(mapped.b),
  };
}

export function oklchToHex(lch: Oklch): string {
  return rgbToHex(oklchToSrgbGamutMapped(lch));
}

export function hexToOklch(raw: string): Result<Oklch> {
  const rgb = parseHexColor(raw);
  if (!rgb.ok) return rgb;
  return { ok: true, value: rgbToOklch(rgb.value) };
}

export function relativeLuminanceFromRgb(rgb: Rgb): number {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function relativeLuminance(hex: string): Result<number> {
  const rgb = parseHexColor(hex);
  if (!rgb.ok) return rgb;
  return { ok: true, value: relativeLuminanceFromRgb(rgb.value) };
}

export function contrastRatioFromLuminance(l1: number, l2: number): number {
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function contrastRatio(fgHex: string, bgHex: string): Result<number> {
  const fg = relativeLuminance(fgHex);
  if (!fg.ok) return fg;
  const bg = relativeLuminance(bgHex);
  if (!bg.ok) return bg;
  return { ok: true, value: contrastRatioFromLuminance(fg.value, bg.value) };
}

export function wcagGrade(ratio: number): WcagGrade {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA-large';
  return 'FAIL';
}

export function formatOklchCss(lch: Oklch): string {
  const lPct = (clamp(lch.l, 0, 1) * 100).toFixed(1);
  const cVal = Math.max(0, lch.c).toFixed(3);
  const hVal = (((lch.h % 360) + 360) % 360).toFixed(1);
  return `oklch(${lPct}% ${cVal} ${hVal})`;
}

export function targetRatioFor(target: ContrastTargetId): number {
  return target === 'aaa' ? 7 : 4.5;
}

export function blendHex(hexA: string, hexB: string, t: number): string {
  const a = parseHexColor(hexA);
  const b = parseHexColor(hexB);
  if (!a.ok || !b.ok) return hexA;
  const f = clamp(t, 0, 1);
  return rgbToHex({
    r: a.value.r + (b.value.r - a.value.r) * f,
    g: a.value.g + (b.value.g - a.value.g) * f,
    b: a.value.b + (b.value.b - a.value.b) * f,
  });
}

function ratioAgainstBg(lch: Oklch, bgLum: number): { hex: string; ratio: number } {
  const rgb = oklchToSrgbGamutMapped(lch);
  const hex = rgbToHex(rgb);
  const parsed = parseHexColor(hex);
  const lum = parsed.ok ? relativeLuminanceFromRgb(parsed.value) : relativeLuminanceFromRgb(rgb);
  return { hex, ratio: contrastRatioFromLuminance(lum, bgLum) };
}

export function tuneColorForContrast(
  initial: Oklch,
  bgHex: string,
  minRatio: number,
  prefer: 'lighter' | 'darker' | 'auto' = 'auto',
): { hex: string; oklch: Oklch; ratio: number } {
  const bgLumRes = relativeLuminance(bgHex);
  const bgLum = bgLumRes.ok ? bgLumRes.value : 0.02;

  const whiteRatio = contrastRatioFromLuminance(1, bgLum);
  const blackRatio = contrastRatioFromLuminance(0, bgLum);
  const direction: 'lighter' | 'darker' =
    prefer === 'auto' ? (whiteRatio >= blackRatio ? 'lighter' : 'darker') : prefer;

  const startL = clamp(initial.l, 0, 1);
  const startCheck = ratioAgainstBg({ l: startL, c: initial.c, h: initial.h }, bgLum);
  if (startCheck.ratio >= minRatio) {
    return {
      hex: startCheck.hex,
      oklch: { l: startL, c: initial.c, h: initial.h },
      ratio: startCheck.ratio,
    };
  }

  // Binary search lightness toward extreme in preferred direction
  const extremeL = direction === 'lighter' ? 1 : 0;
  const maxC = Math.max(0, initial.c);

  const extremeTest = ratioAgainstBg({ l: extremeL, c: maxC, h: initial.h }, bgLum);
  if (extremeTest.ratio >= minRatio) {
    let lo = startL;
    let hi = extremeL;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) * 0.5;
      const test = ratioAgainstBg({ l: mid, c: maxC, h: initial.h }, bgLum);
      if (test.ratio >= minRatio) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    const finalLch: Oklch = { l: hi, c: maxC, h: initial.h };
    const finalRes = ratioAgainstBg(finalLch, bgLum);
    return { hex: finalRes.hex, oklch: finalLch, ratio: finalRes.ratio };
  }

  // Gradually reduce chroma while staying near extreme lightness so we preserve as much hue as possible
  let cLo = 0;
  let cHi = maxC;
  for (let i = 0; i < 18; i++) {
    const cMid = (cLo + cHi) * 0.5;
    const test = ratioAgainstBg({ l: extremeL, c: cMid, h: initial.h }, bgLum);
    if (test.ratio >= minRatio) {
      cLo = cMid;
    } else {
      cHi = cMid;
    }
  }
  const reducedLch: Oklch = { l: extremeL, c: cLo, h: initial.h };
  const reducedRes = ratioAgainstBg(reducedLch, bgLum);
  if (reducedRes.ratio >= minRatio) {
    return { hex: reducedRes.hex, oklch: reducedLch, ratio: reducedRes.ratio };
  }

  // Absolute fallback: pure white or black depending on whichever yields higher contrast
  const fallbackHex = whiteRatio >= blackRatio ? '#ffffff' : '#000000';
  const fallbackLum = whiteRatio >= blackRatio ? 1 : 0;
  const fallbackLch: Oklch = { l: fallbackLum, c: 0, h: 0 };
  return {
    hex: fallbackHex,
    oklch: fallbackLch,
    ratio: contrastRatioFromLuminance(fallbackLum, bgLum),
  };
}

export function pickOnColor(bgHex: string, minRatio: number, hueHint: number = 0): string {
  const lumRes = relativeLuminance(bgHex);
  const bgLum = lumRes.ok ? lumRes.value : 0.2;
  const whiteRatio = contrastRatioFromLuminance(1, bgLum);
  const blackRatio = contrastRatioFromLuminance(0, bgLum);

  if (whiteRatio >= blackRatio) {
    const softWhite: Oklch = { l: 0.97, c: 0.006, h: hueHint };
    return tuneColorForContrast(softWhite, bgHex, minRatio, 'lighter').hex;
  }
  const deepInk: Oklch = { l: 0.16, c: 0.015, h: hueHint };
  return tuneColorForContrast(deepInk, bgHex, minRatio, 'darker').hex;
}

function buildDarkSurfaceLadder(
  strategy: DarkStrategyId,
  primaryHue: number,
  elevationScale: number,
): SurfaceStep[] {
  const scale = clamp(elevationScale, ELEVATION_MIN, ELEVATION_MAX);

  let baseHue = primaryHue;
  let baseL = 0.185;
  let stepL = 0.036 * scale;
  let baseC = 0.005;
  let stepC = 0.001;

  if (strategy === 'oled') {
    baseL = 0.122;
    stepL = 0.033 * scale;
    baseC = 0.004;
    stepC = 0.0015;
    baseHue = primaryHue;
  } else if (strategy === 'charcoal') {
    baseL = 0.182;
    stepL = 0.038 * scale;
    baseC = 0.005;
    stepC = 0.0012;
    baseHue = 255;
  } else if (strategy === 'brand-slate') {
    baseL = 0.18;
    stepL = 0.04 * scale;
    baseC = 0.018;
    stepC = 0.003;
    baseHue = primaryHue;
  } else {
    // sepia warm dark
    baseL = 0.185;
    stepL = 0.038 * scale;
    baseC = 0.017;
    stepC = 0.002;
    baseHue = 68;
  }

  const tokenNames: readonly ('surface0' | 'surface1' | 'surface2' | 'surface3' | 'surface4')[] = [
    'surface0',
    'surface1',
    'surface2',
    'surface3',
    'surface4',
  ];

  const steps: SurfaceStep[] = [];
  let prevLum = -1;

  for (let i = 0; i < 5; i++) {
    const level = i as 0 | 1 | 2 | 3 | 4;
    let hex: string;
    let lch: Oklch;

    if (strategy === 'oled' && i === 0) {
      hex = '#050608';
      const parsed = hexToOklch(hex);
      lch = parsed.ok ? parsed.value : { l: baseL, c: baseC, h: baseHue };
    } else {
      let l = clamp(baseL + stepL * i, 0.08, 0.48);
      const c = clamp(baseC + stepC * i, 0, 0.035);
      lch = { l, c, h: baseHue };
      hex = oklchToHex(lch);

      // Guarantee strict luminance monotonicity across rounding steps
      let lumRes = relativeLuminance(hex);
      let lum = lumRes.ok ? lumRes.value : 0;
      let guard = 0;
      while (lum <= prevLum && guard < 16) {
        l = clamp(l + 0.012, 0.08, 0.55);
        lch = { l, c, h: baseHue };
        hex = oklchToHex(lch);
        lumRes = relativeLuminance(hex);
        lum = lumRes.ok ? lumRes.value : 0;
        guard++;
      }
    }

    const lumFinal = relativeLuminance(hex);
    const luminance = lumFinal.ok ? lumFinal.value : 0;
    prevLum = luminance;

    steps.push({
      level,
      token: tokenNames[i] ?? 'surface0',
      hex,
      luminance,
      oklch: lch,
    });
  }

  return steps;
}

function makeContrastCheck(
  id: ContrastCheckId,
  fg: string,
  bg: string,
  targetRatio: number,
): ContrastCheck {
  const ratioRes = contrastRatio(fg, bg);
  const ratio = ratioRes.ok ? ratioRes.value : 1;
  return {
    id,
    fg,
    bg,
    ratio,
    targetRatio,
    grade: wcagGrade(ratio),
    pass: ratio >= targetRatio,
  };
}

function tuneAgainstSurfaces(
  initial: Oklch,
  surfaces: readonly string[],
  minRatio: number,
  prefer: 'lighter' | 'darker' | 'auto' = 'lighter',
): { hex: string; oklch: Oklch } {
  let candidate = tuneColorForContrast(initial, surfaces[0] ?? '#111317', minRatio, prefer);
  for (let i = 1; i < surfaces.length; i++) {
    const bg = surfaces[i] ?? '#111317';
    const check = contrastRatio(candidate.hex, bg);
    if (!check.ok || check.value < minRatio) {
      candidate = tuneColorForContrast(candidate.oklch, bg, minRatio, prefer);
    }
  }
  return { hex: candidate.hex, oklch: candidate.oklch };
}

function buildDarkAccentGroup(
  lightOklch: Oklch,
  surface0: string,
  surface1: string,
  surface2: string,
  chromaRetention: number,
  targetRatio: number,
  minChromaFloor: number,
): {
  base: string;
  hover: string;
  on: string;
  soft: string;
  softFg: string;
  darkOklch: Oklch;
} {
  // Tame oversaturated chroma to prevent neon halation on dark surfaces
  const tamedC = clamp(lightOklch.c * chromaRetention, minChromaFloor, 0.2);
  const initialL = clamp(
    Math.max(lightOklch.l + 0.16, targetRatio >= 7 ? 0.78 : 0.68),
    0.58,
    0.88,
  );
  const tuned = tuneAgainstSurfaces(
    { l: initialL, c: tamedC, h: lightOklch.h },
    [surface0, surface1, surface2],
    targetRatio,
    'lighter',
  );
  const hover = oklchToHex({
    l: clamp(tuned.oklch.l + 0.06, 0.1, 0.96),
    c: clamp(tuned.oklch.c * 0.94, 0, 0.22),
    h: tuned.oklch.h,
  });
  const on = pickOnColor(tuned.hex, targetRatio, tuned.oklch.h);

  const soft = oklchToHex({
    l: clamp(0.27, 0.2, 0.34),
    c: clamp(tamedC * 0.34, 0.02, 0.07),
    h: lightOklch.h,
  });
  const softFg = tuneColorForContrast(
    { l: 0.82, c: clamp(tamedC * 0.62, 0.04, 0.13), h: lightOklch.h },
    soft,
    targetRatio,
    'lighter',
  ).hex;

  return {
    base: tuned.hex,
    hover,
    on,
    soft,
    softFg,
    darkOklch: tuned.oklch,
  };
}

function buildSemanticDark(
  hue: number,
  surface0: string,
  surface1: string,
  chromaRetention: number,
  targetRatio: number,
  baseChroma: number,
): {
  main: string;
  bg: string;
  border: string;
  text: string;
} {
  const c = clamp(baseChroma * chromaRetention, 0.05, 0.18);
  const bg = oklchToHex({
    l: 0.24,
    c: clamp(c * 0.38, 0.025, 0.06),
    h: hue,
  });
  const border = oklchToHex({
    l: 0.39,
    c: clamp(c * 0.58, 0.04, 0.09),
    h: hue,
  });
  const mainTuned = tuneAgainstSurfaces(
    { l: 0.72, c, h: hue },
    [surface0, surface1],
    targetRatio,
    'lighter',
  );
  const textTuned = tuneColorForContrast(
    { l: 0.82, c: clamp(c * 0.72, 0.04, 0.12), h: hue },
    bg,
    targetRatio,
    'lighter',
  );

  return {
    main: mainTuned.hex,
    bg,
    border,
    text: textTuned.hex,
  };
}

export function generateDarkPalette(
  inputColors: BrandColors,
  options: PaletteOptions,
): Result<GeneratedPalette> {
  if (!STRATEGIES.includes(options.strategy)) {
    return { ok: false, error: 'INVALID_STRATEGY' };
  }
  if (!TARGETS.includes(options.target)) {
    return { ok: false, error: 'INVALID_TARGET' };
  }
  if (
    !Number.isFinite(options.chromaRetention) ||
    options.chromaRetention < CHROMA_MIN ||
    options.chromaRetention > CHROMA_MAX
  ) {
    return { ok: false, error: 'CHROMA_OUT_OF_RANGE' };
  }
  if (
    !Number.isFinite(options.elevationScale) ||
    options.elevationScale < ELEVATION_MIN ||
    options.elevationScale > ELEVATION_MAX
  ) {
    return { ok: false, error: 'ELEVATION_OUT_OF_RANGE' };
  }

  const pNorm = normalizeHex(inputColors.primary);
  if (!pNorm.ok) return pNorm;
  const sNorm = normalizeHex(inputColors.secondary);
  if (!sNorm.ok) return sNorm;
  const aNorm = normalizeHex(inputColors.accent);
  if (!aNorm.ok) return aNorm;
  const bgNorm = normalizeHex(inputColors.background);
  if (!bgNorm.ok) return bgNorm;
  const sfNorm = normalizeHex(inputColors.surface);
  if (!sfNorm.ok) return sfNorm;
  const txNorm = normalizeHex(inputColors.text);
  if (!txNorm.ok) return txNorm;

  const inputLight: BrandColors = {
    primary: pNorm.value,
    secondary: sNorm.value,
    accent: aNorm.value,
    background: bgNorm.value,
    surface: sfNorm.value,
    text: txNorm.value,
  };

  const pLchRes = hexToOklch(inputLight.primary);
  const sLchRes = hexToOklch(inputLight.secondary);
  const aLchRes = hexToOklch(inputLight.accent);
  const tLchRes = hexToOklch(inputLight.text);

  if (!pLchRes.ok || !sLchRes.ok || !aLchRes.ok || !tLchRes.ok) {
    return { ok: false, error: 'INVALID_HEX' };
  }

  const primaryLightOklch = pLchRes.value;
  const secondaryLightOklch = sLchRes.value;
  const accentLightOklch = aLchRes.value;
  const textLightOklch = tLchRes.value;

  const targetRatio = targetRatioFor(options.target);
  const surfaces = buildDarkSurfaceLadder(
    options.strategy,
    primaryLightOklch.h,
    options.elevationScale,
  );

  const surface0 = surfaces[0]?.hex ?? '#111317';
  const surface1 = surfaces[1]?.hex ?? '#181b21';
  const surface2 = surfaces[2]?.hex ?? '#21252d';
  const surface3 = surfaces[3]?.hex ?? '#2b303a';
  const surface4 = surfaces[4]?.hex ?? '#363c48';

  const surfaceHue = surfaces[1]?.oklch.h ?? primaryLightOklch.h;
  const surfaceChroma = surfaces[1]?.oklch.c ?? 0.008;

  const borderSubtle = oklchToHex({
    l: clamp((surfaces[2]?.oklch.l ?? 0.25) + 0.09, 0.24, 0.42),
    c: clamp(surfaceChroma * 1.15, 0.004, 0.025),
    h: surfaceHue,
  });
  const borderStrong = oklchToHex({
    l: clamp((surfaces[2]?.oklch.l ?? 0.25) + 0.19, 0.34, 0.56),
    c: clamp(surfaceChroma * 1.25, 0.006, 0.032),
    h: surfaceHue,
  });

  // Text ladder tuned against surface0, surface1, and surface2 so cards never drop below target
  const textTintHue = options.strategy === 'sepia' ? 68 : surfaceHue;
  const textTintC =
    options.strategy === 'sepia'
      ? 0.015
      : options.strategy === 'brand-slate'
        ? 0.011
        : 0.004;

  const textPrimary = tuneAgainstSurfaces(
    { l: 0.93, c: textTintC, h: textTintHue },
    [surface0, surface1, surface2],
    Math.max(targetRatio, 7.5),
    'lighter',
  ).hex;
  const textSecondary = tuneAgainstSurfaces(
    { l: 0.81, c: textTintC * 0.95, h: textTintHue },
    [surface0, surface1, surface2],
    targetRatio,
    'lighter',
  ).hex;
  const textMuted = tuneAgainstSurfaces(
    { l: 0.68, c: textTintC * 0.9, h: textTintHue },
    [surface0, surface1],
    targetRatio,
    'lighter',
  ).hex;

  const primaryGroup = buildDarkAccentGroup(
    primaryLightOklch,
    surface0,
    surface1,
    surface2,
    options.chromaRetention,
    targetRatio,
    0.04,
  );
  const secondaryGroup = buildDarkAccentGroup(
    secondaryLightOklch,
    surface0,
    surface1,
    surface2,
    options.chromaRetention,
    targetRatio,
    0.035,
  );
  const accentGroup = buildDarkAccentGroup(
    accentLightOklch,
    surface0,
    surface1,
    surface2,
    options.chromaRetention,
    targetRatio,
    0.04,
  );

  const success = buildSemanticDark(
    152,
    surface0,
    surface1,
    options.chromaRetention,
    targetRatio,
    0.15,
  );
  const warning = buildSemanticDark(
    78,
    surface0,
    surface1,
    options.chromaRetention,
    targetRatio,
    0.15,
  );
  const danger = buildSemanticDark(
    24,
    surface0,
    surface1,
    options.chromaRetention,
    targetRatio,
    0.17,
  );
  const info = buildSemanticDark(
    248,
    surface0,
    surface1,
    options.chromaRetention,
    targetRatio,
    0.14,
  );

  const dark: DarkTokenSet = {
    surface0,
    surface1,
    surface2,
    surface3,
    surface4,
    borderSubtle,
    borderStrong,
    textPrimary,
    textSecondary,
    textMuted,
    primary: primaryGroup.base,
    primaryHover: primaryGroup.hover,
    primaryOn: primaryGroup.on,
    primarySoft: primaryGroup.soft,
    primarySoftFg: primaryGroup.softFg,
    secondary: secondaryGroup.base,
    secondaryOn: secondaryGroup.on,
    secondarySoft: secondaryGroup.soft,
    secondarySoftFg: secondaryGroup.softFg,
    accent: accentGroup.base,
    accentOn: accentGroup.on,
    accentSoft: accentGroup.soft,
    accentSoftFg: accentGroup.softFg,
    success: success.main,
    successBg: success.bg,
    successBorder: success.border,
    successText: success.text,
    warning: warning.main,
    warningBg: warning.bg,
    warningBorder: warning.border,
    warningText: warning.text,
    danger: danger.main,
    dangerBg: danger.bg,
    dangerBorder: danger.border,
    dangerText: danger.text,
    info: info.main,
    infoBg: info.bg,
    infoBorder: info.border,
    infoText: info.text,
  };

  // Derived light-side companions for faithful side-by-side UI preview
  const lightBorderSubtle = blendHex(inputLight.surface, inputLight.text, 0.12);
  const lightBorderStrong = blendHex(inputLight.surface, inputLight.text, 0.24);
  const lightSurfaceElevated = blendHex(inputLight.background, inputLight.surface, 0.5);
  const lightSecondaryText = tuneColorForContrast(
    { l: clamp(textLightOklch.l + 0.18, 0.3, 0.5), c: textLightOklch.c * 0.6, h: textLightOklch.h },
    inputLight.surface,
    4.5,
    'darker',
  ).hex;
  const lightMutedText = tuneColorForContrast(
    { l: 0.5, c: textLightOklch.c * 0.4, h: textLightOklch.h },
    inputLight.surface,
    4.5,
    'darker',
  ).hex;
  const lightPrimarySoft = blendHex(inputLight.surface, inputLight.primary, 0.11);
  const lightPrimarySoftFg = tuneColorForContrast(
    primaryLightOklch,
    lightPrimarySoft,
    4.5,
    'darker',
  ).hex;
  const lightSuccessBg = oklchToHex({ l: 0.95, c: 0.03, h: 152 });
  const lightSuccessBorder = oklchToHex({ l: 0.84, c: 0.07, h: 152 });
  const lightSuccessText = tuneColorForContrast(
    { l: 0.42, c: 0.12, h: 152 },
    lightSuccessBg,
    4.5,
    'darker',
  ).hex;

  const light: LightDerivedTokens = {
    background: inputLight.background,
    surface: inputLight.surface,
    surfaceElevated: lightSurfaceElevated,
    borderSubtle: lightBorderSubtle,
    borderStrong: lightBorderStrong,
    textPrimary: inputLight.text,
    textSecondary: lightSecondaryText,
    textMuted: lightMutedText,
    primary: inputLight.primary,
    primaryOn: pickOnColor(inputLight.primary, 4.5, primaryLightOklch.h),
    primarySoft: lightPrimarySoft,
    primarySoftFg: lightPrimarySoftFg,
    secondary: inputLight.secondary,
    secondaryOn: pickOnColor(inputLight.secondary, 4.5, secondaryLightOklch.h),
    accent: inputLight.accent,
    accentOn: pickOnColor(inputLight.accent, 4.5, accentLightOklch.h),
    successBg: lightSuccessBg,
    successBorder: lightSuccessBorder,
    successText: lightSuccessText,
  };

  const checks: ContrastCheck[] = [
    makeContrastCheck('textPrimaryOnSurface0', dark.textPrimary, dark.surface0, targetRatio),
    makeContrastCheck('textPrimaryOnSurface1', dark.textPrimary, dark.surface1, targetRatio),
    makeContrastCheck('textSecondaryOnSurface1', dark.textSecondary, dark.surface1, targetRatio),
    makeContrastCheck('textMutedOnSurface1', dark.textMuted, dark.surface1, targetRatio),
    makeContrastCheck('primaryOnSurface1', dark.primary, dark.surface1, targetRatio),
    makeContrastCheck('primaryOnBtn', dark.primaryOn, dark.primary, targetRatio),
    makeContrastCheck('primarySoftPair', dark.primarySoftFg, dark.primarySoft, targetRatio),
    makeContrastCheck('secondaryOnSurface1', dark.secondary, dark.surface1, targetRatio),
    makeContrastCheck('secondaryOnBtn', dark.secondaryOn, dark.secondary, targetRatio),
    makeContrastCheck('accentOnSurface1', dark.accent, dark.surface1, targetRatio),
    makeContrastCheck('accentOnBtn', dark.accentOn, dark.accent, targetRatio),
    makeContrastCheck('successPair', dark.successText, dark.successBg, targetRatio),
    makeContrastCheck('warningPair', dark.warningText, dark.warningBg, targetRatio),
    makeContrastCheck('dangerPair', dark.dangerText, dark.dangerBg, targetRatio),
    makeContrastCheck('infoPair', dark.infoText, dark.infoBg, targetRatio),
  ];

  const allPassed = checks.every((c) => c.pass);
  const minRatio = checks.reduce((min, c) => (c.ratio < min ? c.ratio : min), checks[0]?.ratio ?? 0);

  return {
    ok: true,
    value: {
      strategy: options.strategy,
      target: options.target,
      targetRatio,
      chromaRetention: options.chromaRetention,
      elevationScale: options.elevationScale,
      inputLight,
      light,
      dark,
      surfaces,
      brandOklchShift: {
        primaryLight: primaryLightOklch,
        primaryDark: primaryGroup.darkOklch,
        secondaryLight: secondaryLightOklch,
        secondaryDark: secondaryGroup.darkOklch,
        accentLight: accentLightOklch,
        accentDark: accentGroup.darkOklch,
      },
      checks,
      allPassed,
      minRatio,
    },
  };
}

function darkTokenEntries(dark: DarkTokenSet): [string, string][] {
  return [
    ['--surface-0', dark.surface0],
    ['--surface-1', dark.surface1],
    ['--surface-2', dark.surface2],
    ['--surface-3', dark.surface3],
    ['--surface-4', dark.surface4],
    ['--border-subtle', dark.borderSubtle],
    ['--border-strong', dark.borderStrong],
    ['--text-primary', dark.textPrimary],
    ['--text-secondary', dark.textSecondary],
    ['--text-muted', dark.textMuted],
    ['--brand-primary', dark.primary],
    ['--brand-primary-hover', dark.primaryHover],
    ['--brand-primary-on', dark.primaryOn],
    ['--brand-primary-soft', dark.primarySoft],
    ['--brand-primary-soft-fg', dark.primarySoftFg],
    ['--brand-secondary', dark.secondary],
    ['--brand-secondary-on', dark.secondaryOn],
    ['--brand-secondary-soft', dark.secondarySoft],
    ['--brand-secondary-soft-fg', dark.secondarySoftFg],
    ['--brand-accent', dark.accent],
    ['--brand-accent-on', dark.accentOn],
    ['--brand-accent-soft', dark.accentSoft],
    ['--brand-accent-soft-fg', dark.accentSoftFg],
    ['--status-success', dark.success],
    ['--status-success-bg', dark.successBg],
    ['--status-success-border', dark.successBorder],
    ['--status-success-text', dark.successText],
    ['--status-warning', dark.warning],
    ['--status-warning-bg', dark.warningBg],
    ['--status-warning-border', dark.warningBorder],
    ['--status-warning-text', dark.warningText],
    ['--status-danger', dark.danger],
    ['--status-danger-bg', dark.dangerBg],
    ['--status-danger-border', dark.dangerBorder],
    ['--status-danger-text', dark.dangerText],
    ['--status-info', dark.info],
    ['--status-info-bg', dark.infoBg],
    ['--status-info-border', dark.infoBorder],
    ['--status-info-text', dark.infoText],
  ];
}

export function exportCssVariables(
  palette: GeneratedPalette,
  mode: 'both' | 'data-theme' | 'media' = 'both',
): string {
  const lightLines = [
    ['--surface-0', palette.light.background],
    ['--surface-1', palette.light.surface],
    ['--surface-2', palette.light.surfaceElevated],
    ['--border-subtle', palette.light.borderSubtle],
    ['--border-strong', palette.light.borderStrong],
    ['--text-primary', palette.light.textPrimary],
    ['--text-secondary', palette.light.textSecondary],
    ['--text-muted', palette.light.textMuted],
    ['--brand-primary', palette.light.primary],
    ['--brand-primary-on', palette.light.primaryOn],
    ['--brand-primary-soft', palette.light.primarySoft],
    ['--brand-primary-soft-fg', palette.light.primarySoftFg],
    ['--brand-secondary', palette.light.secondary],
    ['--brand-secondary-on', palette.light.secondaryOn],
    ['--brand-accent', palette.light.accent],
    ['--brand-accent-on', palette.light.accentOn],
  ]
    .map(([k, v]) => `  ${k}: ${v};`)
    .join('\n');

  const darkLines = darkTokenEntries(palette.dark)
    .map(([k, v]) => `  ${k}: ${v};`)
    .join('\n');

  const darkMediaLines = darkTokenEntries(palette.dark)
    .map(([k, v]) => `    ${k}: ${v};`)
    .join('\n');

  const parts: string[] = [
    `/* Generated OKLCH dark mode palette — strategy: ${palette.strategy}, WCAG ${palette.target.toUpperCase()} (${palette.targetRatio}:1) */`,
    `:root {\n  color-scheme: light;\n${lightLines}\n}`,
  ];

  if (mode === 'both' || mode === 'data-theme') {
    parts.push(`[data-theme="dark"] {\n  color-scheme: dark;\n${darkLines}\n}`);
  }
  if (mode === 'both' || mode === 'media') {
    parts.push(
      `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n    color-scheme: dark;\n${darkMediaLines}\n  }\n}`,
    );
  }

  return parts.join('\n\n');
}

export function exportTailwindTheme(palette: GeneratedPalette): string {
  const lines = darkTokenEntries(palette.dark)
    .map(([k, v]) => `  --color-${k.slice(2)}: ${v};`)
    .join('\n');

  return [
    `/* Tailwind CSS v4 @theme block — Dark (${palette.strategy}, WCAG ${palette.target.toUpperCase()}) */`,
    `@theme {`,
    lines,
    `}`,
    ``,
    `/* Example usage: bg-surface-1 text-text-primary border border-border-subtle bg-brand-primary text-brand-primary-on */`,
  ].join('\n');
}

export function exportDesignTokensJson(palette: GeneratedPalette): string {
  const token = (value: string, description: string) => ({
    $type: 'color',
    $value: value,
    $description: description,
  });

  const doc = {
    $meta: {
      generator: 'OKLCH Dark Mode Palette Generator',
      strategy: palette.strategy,
      wcagTarget: palette.target.toUpperCase(),
      targetRatio: palette.targetRatio,
      chromaRetention: palette.chromaRetention,
      elevationScale: palette.elevationScale,
      allContrastChecksPassed: palette.allPassed,
      minimumContrastRatio: Number(palette.minRatio.toFixed(2)),
    },
    light: {
      primary: token(palette.inputLight.primary, 'Light brand primary'),
      secondary: token(palette.inputLight.secondary, 'Light brand secondary'),
      accent: token(palette.inputLight.accent, 'Light brand accent'),
      background: token(palette.inputLight.background, 'Light page canvas'),
      surface: token(palette.inputLight.surface, 'Light card surface'),
      text: token(palette.inputLight.text, 'Light primary ink'),
    },
    dark: {
      surface: {
        '0': token(palette.dark.surface0, 'Base canvas / elevation 0'),
        '1': token(palette.dark.surface1, 'Card / container / elevation 1'),
        '2': token(palette.dark.surface2, 'Elevated panel / hover / elevation 2'),
        '3': token(palette.dark.surface3, 'Popover / modal / elevation 3'),
        '4': token(palette.dark.surface4, 'Overlay / tooltip / elevation 4'),
      },
      border: {
        subtle: token(palette.dark.borderSubtle, 'Low-emphasis hairline border'),
        strong: token(palette.dark.borderStrong, 'High-emphasis focus/input border'),
      },
      text: {
        primary: token(palette.dark.textPrimary, 'Primary readable text'),
        secondary: token(palette.dark.textSecondary, 'Secondary supporting text'),
        muted: token(palette.dark.textMuted, 'Muted caption and metadata text'),
      },
      brand: {
        primary: token(palette.dark.primary, 'Dark primary action / link'),
        primaryHover: token(palette.dark.primaryHover, 'Dark primary hover'),
        primaryOn: token(palette.dark.primaryOn, 'Text on dark primary'),
        primarySoft: token(palette.dark.primarySoft, 'Tinted primary badge background'),
        primarySoftFg: token(palette.dark.primarySoftFg, 'Text on primary soft badge'),
        secondary: token(palette.dark.secondary, 'Dark secondary action'),
        secondaryOn: token(palette.dark.secondaryOn, 'Text on dark secondary'),
        accent: token(palette.dark.accent, 'Dark accent highlight'),
        accentOn: token(palette.dark.accentOn, 'Text on dark accent'),
      },
      semantic: {
        success: token(palette.dark.success, 'Success accent'),
        successBg: token(palette.dark.successBg, 'Success banner surface'),
        successBorder: token(palette.dark.successBorder, 'Success border'),
        successText: token(palette.dark.successText, 'Success banner text'),
        warning: token(palette.dark.warning, 'Warning accent'),
        warningBg: token(palette.dark.warningBg, 'Warning banner surface'),
        warningBorder: token(palette.dark.warningBorder, 'Warning border'),
        warningText: token(palette.dark.warningText, 'Warning banner text'),
        danger: token(palette.dark.danger, 'Danger accent'),
        dangerBg: token(palette.dark.dangerBg, 'Danger banner surface'),
        dangerBorder: token(palette.dark.dangerBorder, 'Danger border'),
        dangerText: token(palette.dark.dangerText, 'Danger banner text'),
        info: token(palette.dark.info, 'Info accent'),
        infoBg: token(palette.dark.infoBg, 'Info banner surface'),
        infoBorder: token(palette.dark.infoBorder, 'Info border'),
        infoText: token(palette.dark.infoText, 'Info banner text'),
      },
    },
  };

  return JSON.stringify(doc, null, 2);
}

export function buildExportOutput(tab: ExportTabId, palette: GeneratedPalette): string {
  if (tab === 'tailwind') return exportTailwindTheme(palette);
  if (tab === 'json') return exportDesignTokensJson(palette);
  return exportCssVariables(palette, 'both');
}

export function colorsMatch(a: BrandColors, b: BrandColors): boolean {
  const fields: readonly ColorField[] = [
    'primary',
    'secondary',
    'accent',
    'background',
    'surface',
    'text',
  ];
  for (const field of fields) {
    const an = normalizeHex(a[field]);
    const bn = normalizeHex(b[field]);
    if (!an.ok || !bn.ok || an.value !== bn.value) return false;
  }
  return true;
}
