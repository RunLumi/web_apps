export type HarmonyRule =
  | 'complementary'
  | 'analogous'
  | 'triadic'
  | 'split-complementary'
  | 'tetradic'
  | 'square'
  | 'monochromatic';

export type ColorModel = 'oklch' | 'hsl';

export type CvdMode =
  | 'normal'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'achromatopsia';

export type ExportFormat = 'css' | 'tailwind' | 'json' | 'scss' | 'svg';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  h: number;
  s: number;
  l: number;
}

export interface OklabColor {
  l: number;
  a: number;
  b: number;
}

export interface OklchColor {
  l: number;
  c: number;
  h: number;
}

export type RampStepKey = 100 | 300 | 500 | 700 | 900;

export interface RampStep {
  step: RampStepKey;
  hex: string;
  rgb: RgbColor;
  oklch: OklchColor;
}

export interface ContrastRating {
  ratio: number;
  aaLarge: boolean;
  aa: boolean;
  aaa: boolean;
  level: 'AAA' | 'AA' | 'AA Large' | 'Fail';
}

export interface PaletteSwatch {
  id: string;
  index: number;
  name: string;
  hex: string;
  rgb: RgbColor;
  hsl: HslColor;
  oklch: OklchColor;
  hueOffset: number;
  angle: number;
  locked: boolean;
  ramp: RampStep[];
  wcagWhite: ContrastRating;
  wcagDark: ContrastRating;
  bestInk: 'white' | 'dark';
}

export interface PalettePreset {
  id: string;
  labelKey: string;
  hex: string;
  rule: HarmonyRule;
  model: ColorModel;
  spread: number;
}

export interface HarmonyConfig {
  baseHex: string;
  rule: HarmonyRule;
  model: ColorModel;
  spread: number;
  seed: number;
}

export interface UiRoleAssignment {
  dominantBg: string;
  dominantSurface: string;
  dominantBorder: string;
  dominantText: string;
  dominantMuted: string;
  secondaryBg: string;
  secondaryText: string;
  accentBg: string;
  accentText: string;
  secondarySoftBg: string;
  accentSoftBg: string;
  dominantSwatchIndex: number;
  secondarySwatchIndex: number;
  accentSwatchIndex: number;
}

export interface ContrastMatrixCell {
  targetId: string;
  rating: ContrastRating;
}

export interface ContrastMatrixRow {
  swatchId: string;
  hex: string;
  vsWhite: ContrastRating;
  vsDark: ContrastRating;
  vsSiblings: ContrastMatrixCell[];
}

export interface WheelSegment {
  startAngle: number;
  endAngle: number;
  hex: string;
}

export const HARMONY_RULES: readonly HarmonyRule[] = [
  'complementary',
  'analogous',
  'triadic',
  'split-complementary',
  'tetradic',
  'square',
  'monochromatic',
];

export const COLOR_MODELS: readonly ColorModel[] = ['oklch', 'hsl'];

export const CVD_MODES: readonly CvdMode[] = [
  'normal',
  'protanopia',
  'deuteranopia',
  'tritanopia',
  'achromatopsia',
];

export const EXPORT_FORMATS: readonly ExportFormat[] = [
  'css',
  'tailwind',
  'json',
  'scss',
  'svg',
];

export const RAMP_STEPS: readonly RampStepKey[] = [100, 300, 500, 700, 900];

export const WHITE_HEX = '#ffffff';
export const DARK_HEX = '#0f172a';
export const WHITE_RGB: RgbColor = { r: 255, g: 255, b: 255 };
export const DARK_RGB: RgbColor = { r: 15, g: 23, b: 42 };

export const BOUNDS = {
  spreadMin: 15,
  spreadMax: 60,
  hueMin: 0,
  hueMax: 360,
  oklchLMin: 0.2,
  oklchLMax: 0.9,
  oklchCMin: 0,
  oklchCMax: 0.34,
  hslSMin: 0,
  hslSMax: 100,
  hslLMin: 12,
  hslLMax: 90,
} as const;

export const STARTER_PRESETS: readonly PalettePreset[] = [
  {
    id: 'ocean-teal',
    labelKey: 'presetOceanTeal',
    hex: '#0f766e',
    rule: 'triadic',
    model: 'oklch',
    spread: 30,
  },
  {
    id: 'terracotta-clay',
    labelKey: 'presetTerracottaClay',
    hex: '#c25e3e',
    rule: 'split-complementary',
    model: 'oklch',
    spread: 30,
  },
  {
    id: 'forest-sage',
    labelKey: 'presetForestSage',
    hex: '#4d6b53',
    rule: 'analogous',
    model: 'oklch',
    spread: 28,
  },
  {
    id: 'royal-indigo',
    labelKey: 'presetRoyalIndigo',
    hex: '#3f46a8',
    rule: 'complementary',
    model: 'oklch',
    spread: 30,
  },
  {
    id: 'nordic-slate',
    labelKey: 'presetNordicSlate',
    hex: '#476078',
    rule: 'monochromatic',
    model: 'oklch',
    spread: 30,
  },
  {
    id: 'warm-amber',
    labelKey: 'presetWarmAmber',
    hex: '#c97e1c',
    rule: 'tetradic',
    model: 'hsl',
    spread: 30,
  },
];

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function wrapHue(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function normalizeHex(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/.test(cleaned)) {
    const [r, g, b] = cleaned;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (/^[0-9a-f]{6}$/.test(cleaned)) {
    return `#${cleaned}`;
  }
  return null;
}

export function isValidHex(raw: string): boolean {
  return normalizeHex(raw) !== null;
}

export function hexToRgb(hex: string): RgbColor {
  const norm = normalizeHex(hex);
  if (!norm) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  return {
    r: parseInt(norm.slice(1, 3), 16),
    g: parseInt(norm.slice(3, 5), 16),
    b: parseInt(norm.slice(5, 7), 16),
  };
}

export function rgbToHex(rgb: RgbColor): string {
  const toByte = (n: number) =>
    Math.round(clamp(n, 0, 255))
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(rgb.r)}${toByte(rgb.g)}${toByte(rgb.b)}`;
}

export function srgbToLinear(channel01: number): number {
  const c = clamp(channel01, 0, 1);
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function linearToSrgb(channelLinear: number): number {
  const c = clamp(channelLinear, 0, 1);
  return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
}

export function rgbToHsl(rgb: RgbColor): HslColor {
  const r = clamp(rgb.r, 0, 255) / 255;
  const g = clamp(rgb.g, 0, 255) / 255;
  const b = clamp(rgb.b, 0, 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;

  if (delta < 1e-6) {
    return { h: 0, s: 0, l: roundTo(l * 100, 1) };
  }

  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let h = 0;
  if (max === r) {
    h = (g - b) / delta + (g < b ? 6 : 0);
  } else if (max === g) {
    h = (b - r) / delta + 2;
  } else {
    h = (r - g) / delta + 4;
  }
  return {
    h: roundTo(wrapHue(h * 60), 1),
    s: roundTo(clamp(s * 100, 0, 100), 1),
    l: roundTo(clamp(l * 100, 0, 100), 1),
  };
}

export function hslToRgb(hsl: HslColor): RgbColor {
  const h = wrapHue(hsl.h);
  const s = clamp(hsl.s, 0, 100) / 100;
  const l = clamp(hsl.l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (h < 60) {
    r1 = c;
    g1 = x;
  } else if (h < 120) {
    r1 = x;
    g1 = c;
  } else if (h < 180) {
    g1 = c;
    b1 = x;
  } else if (h < 240) {
    g1 = x;
    b1 = c;
  } else if (h < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: Math.round(clamp((r1 + m) * 255, 0, 255)),
    g: Math.round(clamp((g1 + m) * 255, 0, 255)),
    b: Math.round(clamp((b1 + m) * 255, 0, 255)),
  };
}

// Björn Ottosson's OKLab matrices (exact sRGB D65 reference)
export function rgbToOklab(rgb: RgbColor): OklabColor {
  const r = srgbToLinear(rgb.r / 255);
  const g = srgbToLinear(rgb.g / 255);
  const b = srgbToLinear(rgb.b / 255);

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

export function oklabToLinearRgb(lab: OklabColor): { r: number; g: number; b: number } {
  const l_ = lab.l + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.l - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.l - 0.0894841775 * lab.a - 1.291485548 * lab.b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}

function isInLinearSrgbGamut(lin: { r: number; g: number; b: number }): boolean {
  const eps = 1e-4;
  return (
    lin.r >= -eps &&
    lin.r <= 1 + eps &&
    lin.g >= -eps &&
    lin.g <= 1 + eps &&
    lin.b >= -eps &&
    lin.b <= 1 + eps
  );
}

export function rgbToOklch(rgb: RgbColor): OklchColor {
  const lab = rgbToOklab(rgb);
  const c = Math.hypot(lab.a, lab.b);
  const h = c < 1e-5 ? 0 : wrapHue((Math.atan2(lab.b, lab.a) * 180) / Math.PI);
  return {
    l: roundTo(clamp(lab.l, 0, 1), 4),
    c: roundTo(Math.max(0, c), 4),
    h: roundTo(h, 1),
  };
}

/**
 * Converts OKLCH to sRGB with binary-search chroma reduction when out of gamut,
 * keeping perceptual lightness (L) and hue (H) faithful.
 */
export function oklchToRgb(lch: OklchColor): { rgb: RgbColor; clamped: boolean } {
  const targetL = clamp(lch.l, 0, 1);
  const targetC = Math.max(0, lch.c);
  const rad = (wrapHue(lch.h) * Math.PI) / 180;
  const cosH = Math.cos(rad);
  const sinH = Math.sin(rad);

  const testLin = (c: number) =>
    oklabToLinearRgb({ l: targetL, a: c * cosH, b: c * sinH });

  let lin = testLin(targetC);
  let clamped = false;

  if (!isInLinearSrgbGamut(lin)) {
    clamped = true;
    let lo = 0;
    let hi = targetC;
    for (let i = 0; i < 18; i += 1) {
      const mid = (lo + hi) / 2;
      const candidate = testLin(mid);
      if (isInLinearSrgbGamut(candidate)) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    lin = testLin(lo);
  }

  return {
    rgb: {
      r: Math.round(linearToSrgb(lin.r) * 255),
      g: Math.round(linearToSrgb(lin.g) * 255),
      b: Math.round(linearToSrgb(lin.b) * 255),
    },
    clamped,
  };
}

export function formatOklch(lch: OklchColor): string {
  return `oklch(${lch.l.toFixed(3)} ${lch.c.toFixed(3)} ${lch.h.toFixed(1)})`;
}

export function formatRgb(rgb: RgbColor): string {
  return `rgb(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)})`;
}

export function formatHsl(hsl: HslColor): string {
  return `hsl(${hsl.h.toFixed(1)}, ${hsl.s.toFixed(0)}%, ${hsl.l.toFixed(0)}%)`;
}

export function relativeLuminance(rgb: RgbColor): number {
  const r = srgbToLinear(rgb.r / 255);
  const g = srgbToLinear(rgb.g / 255);
  const b = srgbToLinear(rgb.b / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(fg: RgbColor, bg: RgbColor): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return roundTo((lighter + 0.05) / (darker + 0.05), 2);
}

export function rateContrast(fg: RgbColor, bg: RgbColor): ContrastRating {
  const ratio = contrastRatio(fg, bg);
  const aaa = ratio >= 7;
  const aa = ratio >= 4.5;
  const aaLarge = ratio >= 3;
  const level = aaa ? 'AAA' : aa ? 'AA' : aaLarge ? 'AA Large' : 'Fail';
  return { ratio, aaLarge, aa, aaa, level };
}

export function pickBestInk(rgb: RgbColor): 'white' | 'dark' {
  const w = contrastRatio(WHITE_RGB, rgb);
  const d = contrastRatio(DARK_RGB, rgb);
  return w >= d ? 'white' : 'dark';
}

export function usesSpreadAngle(rule: HarmonyRule): boolean {
  return rule === 'analogous' || rule === 'split-complementary';
}

export function getRuleOffsets(rule: HarmonyRule, spread: number): number[] {
  const s = clamp(Math.round(spread), BOUNDS.spreadMin, BOUNDS.spreadMax);
  switch (rule) {
    case 'complementary':
      return [0, 180];
    case 'analogous':
      return [-s, 0, s];
    case 'triadic':
      return [0, 120, 240];
    case 'split-complementary':
      return [0, 180 - s, 180 + s];
    case 'tetradic':
      return [0, 60, 180, 240];
    case 'square':
      return [0, 90, 180, 270];
    case 'monochromatic':
      return [0, 0, 0, 0, 0];
  }
}

export function buildTintShadeRamp(baseOklch: OklchColor): RampStep[] {
  const anchorL = clamp(baseOklch.l, 0.34, 0.74);
  const targets: Record<RampStepKey, { l: number; cFactor: number }> = {
    100: { l: 0.945, cFactor: 0.24 },
    300: { l: Math.min(0.84, anchorL + 0.22), cFactor: 0.62 },
    500: { l: anchorL, cFactor: 1.0 },
    700: { l: Math.max(0.32, anchorL - 0.16), cFactor: 0.94 },
    900: { l: 0.22, cFactor: 0.62 },
  };

  return RAMP_STEPS.map((step) => {
    const t = targets[step];
    const desired: OklchColor = {
      l: t.l,
      c: clamp(baseOklch.c * t.cFactor, 0, BOUNDS.oklchCMax),
      h: baseOklch.h,
    };
    const { rgb } = oklchToRgb(desired);
    return {
      step,
      hex: rgbToHex(rgb),
      rgb,
      oklch: rgbToOklch(rgb),
    };
  });
}

function buildMonochromaticSpecs(
  baseRgb: RgbColor,
  model: ColorModel,
): { rgb: RgbColor; offset: number; angle: number }[] {
  if (model === 'oklch') {
    const base = rgbToOklch(baseRgb);
    const steps: { l: number; cMul: number }[] = [
      { l: 0.88, cMul: 0.34 },
      { l: 0.72, cMul: 0.74 },
      { l: clamp(base.l, 0.28, 0.78), cMul: 1.0 },
      { l: Math.max(0.28, Math.min(0.5, base.l - 0.17)), cMul: 0.92 },
      { l: 0.23, cMul: 0.66 },
    ];
    return steps.map((st, idx) => {
      if (idx === 2) {
        return { rgb: baseRgb, offset: 0, angle: roundTo(base.h, 1) };
      }
      const { rgb } = oklchToRgb({
        l: st.l,
        c: clamp(base.c * st.cMul, 0, BOUNDS.oklchCMax),
        h: base.h,
      });
      return { rgb, offset: 0, angle: roundTo(base.h, 1) };
    });
  }

  const base = rgbToHsl(baseRgb);
  const steps: { l: number; sMul: number }[] = [
    { l: 88, sMul: 0.68 },
    { l: 69, sMul: 0.86 },
    { l: clamp(base.l, 22, 74), sMul: 1.0 },
    { l: Math.max(22, Math.min(46, base.l - 16)), sMul: 1.04 },
    { l: 17, sMul: 0.92 },
  ];
  return steps.map((st, idx) => {
    if (idx === 2) {
      return { rgb: baseRgb, offset: 0, angle: roundTo(base.h, 1) };
    }
    return {
      rgb: hslToRgb({
        h: base.h,
        s: clamp(base.s * st.sMul, 0, 100),
        l: clamp(st.l, 8, 94),
      }),
      offset: 0,
      angle: roundTo(base.h, 1),
    };
  });
}

function makeSwatch(
  index: number,
  rgb: RgbColor,
  hueOffset: number,
  angle: number,
  locked: boolean,
): PaletteSwatch {
  const hex = rgbToHex(rgb);
  const hsl = rgbToHsl(rgb);
  const oklch = rgbToOklch(rgb);
  const wcagWhite = rateContrast(WHITE_RGB, rgb);
  const wcagDark = rateContrast(DARK_RGB, rgb);
  return {
    id: `swatch-${index + 1}`,
    index,
    name: `color-${index + 1}`,
    hex,
    rgb,
    hsl,
    oklch,
    hueOffset,
    angle: roundTo(wrapHue(angle), 1),
    locked,
    ramp: buildTintShadeRamp(oklch),
    wcagWhite,
    wcagDark,
    bestInk: wcagWhite.ratio >= wcagDark.ratio ? 'white' : 'dark',
  };
}

export function generatePalette(
  config: HarmonyConfig,
  previousSwatches?: readonly PaletteSwatch[],
): PaletteSwatch[] {
  const normBase = normalizeHex(config.baseHex);
  if (!normBase) {
    throw new Error(`Invalid base hex color: ${config.baseHex}`);
  }
  const baseRgb = hexToRgb(normBase);
  const offsets = getRuleOffsets(config.rule, config.spread);

  if (config.rule === 'monochromatic') {
    const specs = buildMonochromaticSpecs(baseRgb, config.model);
    return specs.map((spec, idx) => {
      const prev = previousSwatches?.[idx];
      if (prev?.locked) {
        return { ...prev, id: `swatch-${idx + 1}`, index: idx, name: `color-${idx + 1}` };
      }
      return makeSwatch(idx, spec.rgb, spec.offset, spec.angle, false);
    });
  }

  const baseOklch = rgbToOklch(baseRgb);
  const baseHsl = rgbToHsl(baseRgb);

  return offsets.map((offset, idx) => {
    const prev = previousSwatches?.[idx];
    if (prev?.locked) {
      return { ...prev, id: `swatch-${idx + 1}`, index: idx, name: `color-${idx + 1}` };
    }

    if (offset === 0) {
      const angle = config.model === 'oklch' ? baseOklch.h : baseHsl.h;
      return makeSwatch(idx, baseRgb, 0, angle, false);
    }

    if (config.model === 'oklch') {
      const targetHue = wrapHue(baseOklch.h + offset);
      const { rgb } = oklchToRgb({
        l: baseOklch.l,
        c: baseOklch.c,
        h: targetHue,
      });
      return makeSwatch(idx, rgb, offset, targetHue, false);
    }

    const targetHue = wrapHue(baseHsl.h + offset);
    const rgb = hslToRgb({
      h: targetHue,
      s: baseHsl.s,
      l: baseHsl.l,
    });
    return makeSwatch(idx, rgb, offset, targetHue, false);
  });
}

export function createDefaultConfig(): HarmonyConfig {
  const preset = STARTER_PRESETS[0];
  return {
    baseHex: preset.hex,
    rule: preset.rule,
    model: preset.model,
    spread: preset.spread,
    seed: 104729,
  };
}

export function applyPreset(preset: PalettePreset, seed = 104729): HarmonyConfig {
  return {
    baseHex: preset.hex,
    rule: preset.rule,
    model: preset.model,
    spread: preset.spread,
    seed,
  };
}

/**
 * Mulberry32 deterministic PRNG — reproducible across Node, browsers, and tests.
 */
export function nextPrng(seed: number): { value: number; nextSeed: number } {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextSeed: (seed + 0x6d2b79f5) | 0 };
}

/**
 * Deterministic randomize step: keeps locked swatches untouched while generating
 * a fresh balanced base color in OKLCH space.
 */
export function randomizeUnlockedConfig(config: HarmonyConfig): HarmonyConfig {
  const r1 = nextPrng(config.seed);
  const r2 = nextPrng(r1.nextSeed);
  const r3 = nextPrng(r2.nextSeed);

  const hue = roundTo(r1.value * 360, 1);
  const l = roundTo(0.42 + r2.value * 0.24, 3);
  const c = roundTo(0.09 + r3.value * 0.11, 3);
  const { rgb } = oklchToRgb({ l, c, h: hue });

  return {
    ...config,
    baseHex: rgbToHex(rgb),
    seed: r3.nextSeed,
  };
}

/**
 * Viénot, Brettel & Mollon (1999) linearized sRGB simulation matrices for CVD.
 */
export function simulateCvd(rgb: RgbColor, mode: CvdMode): RgbColor {
  if (mode === 'normal') return { ...rgb };

  const r = srgbToLinear(rgb.r / 255);
  const g = srgbToLinear(rgb.g / 255);
  const b = srgbToLinear(rgb.b / 255);

  let sr = r;
  let sg = g;
  let sb = b;

  if (mode === 'protanopia') {
    sr = 0.152286 * r + 1.052583 * g - 0.204868 * b;
    sg = 0.114503 * r + 0.786281 * g + 0.099216 * b;
    sb = -0.003882 * r - 0.048116 * g + 1.051998 * b;
  } else if (mode === 'deuteranopia') {
    sr = 0.367322 * r + 0.860646 * g - 0.227968 * b;
    sg = 0.280085 * r + 0.672501 * g + 0.047413 * b;
    sb = -0.01182 * r + 0.04294 * g + 0.968881 * b;
  } else if (mode === 'tritanopia') {
    sr = 1.255528 * r - 0.076749 * g - 0.178779 * b;
    sg = -0.078411 * r + 0.930809 * g + 0.147602 * b;
    sb = 0.004733 * r + 0.691367 * g + 0.3039 * b;
  } else if (mode === 'achromatopsia') {
    const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sr = gray;
    sg = gray;
    sb = gray;
  }

  return {
    r: Math.round(linearToSrgb(sr) * 255),
    g: Math.round(linearToSrgb(sg) * 255),
    b: Math.round(linearToSrgb(sb) * 255),
  };
}

export function buildContrastMatrix(swatches: readonly PaletteSwatch[]): ContrastMatrixRow[] {
  return swatches.map((sw) => ({
    swatchId: sw.id,
    hex: sw.hex,
    vsWhite: sw.wcagWhite,
    vsDark: sw.wcagDark,
    vsSiblings: swatches.map((other) => ({
      targetId: other.id,
      rating: rateContrast(sw.rgb, other.rgb),
    })),
  }));
}

export function assignUiRoles(swatches: readonly PaletteSwatch[]): UiRoleAssignment {
  const safe = swatches[0];
  const dominantIndex = swatches.length >= 3 ? 0 : 0;
  const secondaryIndex = swatches.length >= 2 ? 1 : 0;
  const accentIndex = swatches.length >= 3 ? 2 : swatches.length >= 2 ? 1 : 0;

  const dom = swatches[dominantIndex] ?? safe;
  const sec = swatches[secondaryIndex] ?? dom;
  const acc = swatches[accentIndex] ?? sec;

  const dominantBg = dom.ramp[0].hex;
  const dominantBgRgb = dom.ramp[0].rgb;
  const domDeep = dom.ramp[4];
  const dominantText =
    contrastRatio(domDeep.rgb, dominantBgRgb) >= 7 ? domDeep.hex : DARK_HEX;
  const dominantMuted =
    contrastRatio(dom.ramp[3].rgb, dominantBgRgb) >= 4.5 ? dom.ramp[3].hex : '#475569';

  return {
    dominantBg,
    dominantSurface: WHITE_HEX,
    dominantBorder: dom.ramp[1].hex,
    dominantText,
    dominantMuted,
    secondaryBg: sec.hex,
    secondaryText: sec.bestInk === 'white' ? WHITE_HEX : DARK_HEX,
    accentBg: acc.hex,
    accentText: acc.bestInk === 'white' ? WHITE_HEX : DARK_HEX,
    secondarySoftBg: sec.ramp[0].hex,
    accentSoftBg: acc.ramp[0].hex,
    dominantSwatchIndex: dominantIndex,
    secondarySwatchIndex: secondaryIndex,
    accentSwatchIndex: accentIndex,
  };
}

export function buildWheelSegments(
  model: ColorModel,
  oklchL: number,
  oklchC: number,
  hslS: number,
  hslL: number,
  segments = 72,
): WheelSegment[] {
  const list: WheelSegment[] = [];
  const step = 360 / segments;
  for (let i = 0; i < segments; i += 1) {
    const startAngle = i * step;
    const midAngle = startAngle + step / 2;
    let rgb: RgbColor;
    if (model === 'oklch') {
      rgb = oklchToRgb({
        l: clamp(oklchL, 0.45, 0.8),
        c: clamp(Math.max(oklchC, 0.13), 0.1, 0.2),
        h: midAngle,
      }).rgb;
    } else {
      rgb = hslToRgb({
        h: midAngle,
        s: clamp(Math.max(hslS, 65), 40, 100),
        l: clamp(hslL, 42, 62),
      });
    }
    list.push({
      startAngle,
      endAngle: startAngle + step,
      hex: rgbToHex(rgb),
    });
  }
  return list;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function exportCss(
  swatches: readonly PaletteSwatch[],
  rule: HarmonyRule,
  model: ColorModel,
): string {
  const lines = [
    `/* Harmony palette: ${rule} (${model.toUpperCase()}) */`,
    ':root {',
  ];
  for (const sw of swatches) {
    lines.push(`  --harmony-${sw.index + 1}: ${sw.hex};`);
    for (const step of sw.ramp) {
      lines.push(`  --harmony-${sw.index + 1}-${step.step}: ${step.hex};`);
    }
  }
  lines.push('}');
  return lines.join('\n');
}

export function exportTailwindV4(
  swatches: readonly PaletteSwatch[],
  rule: HarmonyRule,
  model: ColorModel,
): string {
  const lines = [
    `/* Tailwind v4 theme tokens: ${rule} (${model.toUpperCase()}) */`,
    '@theme {',
  ];
  for (const sw of swatches) {
    lines.push(`  --color-harmony-${sw.index + 1}: ${sw.hex};`);
    for (const step of sw.ramp) {
      lines.push(`  --color-harmony-${sw.index + 1}-${step.step}: ${step.hex};`);
    }
  }
  lines.push('}');
  return lines.join('\n');
}

export function exportJson(
  swatches: readonly PaletteSwatch[],
  rule: HarmonyRule,
  model: ColorModel,
  spread: number,
): string {
  const payload = {
    rule,
    model,
    spread: usesSpreadAngle(rule) ? spread : undefined,
    swatches: swatches.map((sw) => ({
      name: sw.name,
      hex: sw.hex,
      rgb: formatRgb(sw.rgb),
      hsl: formatHsl(sw.hsl),
      oklch: formatOklch(sw.oklch),
      angle: sw.angle,
      hueOffset: sw.hueOffset,
      locked: sw.locked,
      wcag: {
        onWhite: sw.wcagWhite.ratio,
        onDark: sw.wcagDark.ratio,
        bestInk: sw.bestInk,
      },
      scale: Object.fromEntries(sw.ramp.map((st) => [String(st.step), st.hex])),
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function exportScss(
  swatches: readonly PaletteSwatch[],
  rule: HarmonyRule,
  model: ColorModel,
): string {
  const lines = [`// Harmony palette: ${rule} (${model.toUpperCase()})`];
  for (const sw of swatches) {
    lines.push(`$harmony-${sw.index + 1}: ${sw.hex};`);
    for (const step of sw.ramp) {
      lines.push(`$harmony-${sw.index + 1}-${step.step}: ${step.hex};`);
    }
  }
  lines.push('');
  lines.push('$harmony-palette: (');
  for (const sw of swatches) {
    const entries = sw.ramp.map((st) => `${st.step}: ${st.hex}`).join(', ');
    lines.push(`  "${sw.name}": (${entries}),`);
  }
  lines.push(');');
  return lines.join('\n');
}

export function exportSvgCard(
  swatches: readonly PaletteSwatch[],
  rule: HarmonyRule,
  model: ColorModel,
): string {
  const width = 960;
  const height = 420;
  const pad = 28;
  const headerH = 56;
  const gap = 12;
  const count = Math.max(1, swatches.length);
  const colW = (width - pad * 2 - gap * (count - 1)) / count;
  const mainH = 220;
  const rampY = pad + headerH + mainH + 14;
  const rampH = 44;
  const stepW = colW / RAMP_STEPS.length;

  const titleText = escapeXml(`${rule.toUpperCase()} · ${model.toUpperCase()}`);
  const cols = swatches
    .map((sw, idx) => {
      const x = pad + idx * (colW + gap);
      const y = pad + headerH;
      const ink = sw.bestInk === 'white' ? '#ffffff' : '#0f172a';
      const offsetLabel =
        sw.hueOffset === 0 ? '0 deg' : `${sw.hueOffset > 0 ? '+' : ''}${sw.hueOffset} deg`;
      const rampRects = sw.ramp
        .map(
          (st, si) =>
            `<rect x="${(x + si * stepW).toFixed(1)}" y="${rampY}" width="${(stepW + 0.4).toFixed(1)}" height="${rampH}" fill="${st.hex}" />`,
        )
        .join('');
      return [
        `<rect x="${x.toFixed(1)}" y="${y}" width="${colW.toFixed(1)}" height="${mainH}" rx="12" fill="${sw.hex}" />`,
        `<text x="${(x + 14).toFixed(1)}" y="${y + mainH - 46}" font-family="system-ui, sans-serif" font-size="16" font-weight="700" fill="${ink}">${escapeXml(sw.hex.toUpperCase())}</text>`,
        `<text x="${(x + 14).toFixed(1)}" y="${y + mainH - 26}" font-family="system-ui, sans-serif" font-size="11" fill="${ink}" fill-opacity="0.88">${escapeXml(formatOklch(sw.oklch))}</text>`,
        `<text x="${(x + 14).toFixed(1)}" y="${y + mainH - 10}" font-family="system-ui, sans-serif" font-size="11" fill="${ink}" fill-opacity="0.72">${escapeXml(offsetLabel)}</text>`,
        `<g clip-path="inset(0 round 8px)">${rampRects}</g>`,
      ].join('\n    ');
    })
    .join('\n    ');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    `  <rect width="${width}" height="${height}" rx="16" fill="#f8fafc" />`,
    `  <text x="${pad}" y="${pad + 26}" font-family="system-ui, sans-serif" font-size="20" font-weight="700" fill="#0f172a">${titleText}</text>`,
    `  <text x="${width - pad}" y="${pad + 26}" text-anchor="end" font-family="system-ui, sans-serif" font-size="13" fill="#475569">${swatches.length} swatches</text>`,
    `    ${cols}`,
    `  <text x="${pad}" y="${height - 18}" font-family="system-ui, sans-serif" font-size="11" fill="#64748b">Generated with RunLumi Color Harmony Palette Generator</text>`,
    `</svg>`,
  ].join('\n');
}
