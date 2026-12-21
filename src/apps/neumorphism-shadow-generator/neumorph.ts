export type ShapeType = 'flat' | 'concave' | 'convex' | 'pressed';
export type DirectionPreset = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
export type OutputTab = 'css-vars' | 'css' | 'tailwind' | 'tokens';
export type PreviewMode = 'card' | 'buttons' | 'toggle' | 'input' | 'music';
export type WcagLevel = 'AAA' | 'AA' | 'AA Large' | 'Fail';
export type PaletteId =
  | 'cloud-gray'
  | 'warm-sand'
  | 'slate-dark'
  | 'sage-mint'
  | 'soft-lavender'
  | 'midnight-navy';

export type Rgb = { r: number; g: number; b: number };
export type Hsl = { h: number; s: number; l: number };
export type Oklab = { L: number; a: number; b: number };

export type NeumorphConfig = {
  baseColor: string;
  size: number;
  radius: number;
  distance: number;
  blur: number;
  intensity: number;
  opacity: number;
  warmth: number;
  angle: number;
  shape: ShapeType;
  textColor: string;
};

export type PalettePreset = {
  id: PaletteId;
  labelKey: string;
  baseColor: string;
  textColor: string;
  intensity: number;
  distance: number;
  blur: number;
  radius: number;
};

export type LightVector = {
  angle: number;
  rad: number;
  lightX: number;
  lightY: number;
  shadowX: number;
  shadowY: number;
  highlightX: number;
  highlightY: number;
  gradientAngle: number;
};

export type DerivedColors = {
  baseHex: string;
  baseLab: Oklab;
  baseHsl: Hsl;
  lightHex: string;
  darkHex: string;
  surfaceLightHex: string;
  surfaceDarkHex: string;
  lightCss: string;
  darkCss: string;
  isVeryLight: boolean;
  isVeryDark: boolean;
};

export type SurfaceContrast = {
  baseHex: string;
  textHex: string;
  ratio: number;
  level: WcagLevel;
  aaPass: boolean;
  aaLargePass: boolean;
  aaaPass: boolean;
  recommendedInk: string;
  recommendedRatio: number;
  darkInkHex: string;
  darkInkRatio: number;
  lightInkHex: string;
  lightInkRatio: number;
};

export type ComputedNeumorph = {
  config: NeumorphConfig;
  vector: LightVector;
  colors: DerivedColors;
  boxShadow: string;
  background: string;
  contrast: SurfaceContrast;
  activeDirection: DirectionPreset | null;
};

export const NEUMORPH_BOUNDS = {
  size: { min: 100, max: 320, step: 4 },
  radius: { min: 0, max: 160, step: 2 },
  distance: { min: 2, max: 40, step: 1 },
  blur: { min: 4, max: 80, step: 1 },
  intensity: { min: 0.05, max: 0.45, step: 0.01 },
  opacity: { min: 0.25, max: 1, step: 0.05 },
  warmth: { min: -30, max: 30, step: 1 },
  angle: { min: 0, max: 359, step: 1 },
} as const;

export const SHAPES: readonly { id: ShapeType; labelKey: string }[] = [
  { id: 'flat', labelKey: 'shapeFlat' },
  { id: 'concave', labelKey: 'shapeConcave' },
  { id: 'convex', labelKey: 'shapeConvex' },
  { id: 'pressed', labelKey: 'shapePressed' },
] as const;

export const DIRECTION_PRESETS: readonly {
  id: DirectionPreset;
  labelKey: string;
  angle: number;
}[] = [
  { id: 'top-left', labelKey: 'dirTopLeft', angle: 315 },
  { id: 'top-right', labelKey: 'dirTopRight', angle: 45 },
  { id: 'bottom-left', labelKey: 'dirBottomLeft', angle: 225 },
  { id: 'bottom-right', labelKey: 'dirBottomRight', angle: 135 },
] as const;

export const OUTPUT_TABS: readonly { id: OutputTab; labelKey: string }[] = [
  { id: 'css-vars', labelKey: 'tabCssVars' },
  { id: 'css', labelKey: 'tabCss' },
  { id: 'tailwind', labelKey: 'tabTailwind' },
  { id: 'tokens', labelKey: 'tabTokens' },
] as const;

export const PREVIEW_MODES: readonly { id: PreviewMode; labelKey: string }[] = [
  { id: 'card', labelKey: 'previewCard' },
  { id: 'buttons', labelKey: 'previewButtons' },
  { id: 'toggle', labelKey: 'previewToggle' },
  { id: 'input', labelKey: 'previewInput' },
  { id: 'music', labelKey: 'previewMusic' },
] as const;

export const PALETTES: readonly PalettePreset[] = [
  {
    id: 'cloud-gray',
    labelKey: 'paletteCloudGray',
    baseColor: '#e0e5ec',
    textColor: '#1e293b',
    intensity: 0.16,
    distance: 14,
    blur: 28,
    radius: 28,
  },
  {
    id: 'warm-sand',
    labelKey: 'paletteWarmSand',
    baseColor: '#ebe4d8',
    textColor: '#2c241b',
    intensity: 0.15,
    distance: 12,
    blur: 24,
    radius: 24,
  },
  {
    id: 'slate-dark',
    labelKey: 'paletteSlateDark',
    baseColor: '#1e293b',
    textColor: '#e2e8f0',
    intensity: 0.19,
    distance: 12,
    blur: 24,
    radius: 24,
  },
  {
    id: 'sage-mint',
    labelKey: 'paletteSageMint',
    baseColor: '#dce8e1',
    textColor: '#14332a',
    intensity: 0.15,
    distance: 14,
    blur: 28,
    radius: 28,
  },
  {
    id: 'soft-lavender',
    labelKey: 'paletteSoftLavender',
    baseColor: '#e6e2f0',
    textColor: '#281f47',
    intensity: 0.16,
    distance: 14,
    blur: 28,
    radius: 32,
  },
  {
    id: 'midnight-navy',
    labelKey: 'paletteMidnightNavy',
    baseColor: '#111827',
    textColor: '#f1f5f9',
    intensity: 0.2,
    distance: 12,
    blur: 24,
    radius: 24,
  },
] as const;

export function createDefaultConfig(): NeumorphConfig {
  const first = PALETTES[0];
  return {
    baseColor: first.baseColor,
    size: 200,
    radius: first.radius,
    distance: first.distance,
    blur: first.blur,
    intensity: first.intensity,
    opacity: 1,
    warmth: 0,
    angle: 315,
    shape: 'flat',
    textColor: first.textColor,
  };
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

export function normalizeAngle(angle: number): number {
  if (!Number.isFinite(angle)) return 0;
  const mod = ((Math.round(angle) % 360) + 360) % 360;
  return normalizeZero(mod);
}

export function formatDecimal(value: number, digits = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toFixed(digits);
}

const HEX_PATTERN = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function isValidHexColor(raw: string): boolean {
  return HEX_PATTERN.test(raw.trim());
}

export function normalizeHex6(raw: string, fallback = '#e0e5ec'): string {
  const trimmed = raw.trim();
  const match = HEX_PATTERN.exec(trimmed);
  if (!match) {
    return HEX_PATTERN.test(fallback.trim())
      ? normalizeHex6(fallback, '#e0e5ec')
      : '#e0e5ec';
  }
  const digits = match[1].toLowerCase();
  if (digits.length === 3) {
    return `#${digits[0]}${digits[0]}${digits[1]}${digits[1]}${digits[2]}${digits[2]}`;
  }
  return `#${digits}`;
}

export function hexToRgb(hex: string): Rgb {
  const clean = normalizeHex6(hex);
  return {
    r: parseInt(clean.slice(1, 3), 16),
    g: parseInt(clean.slice(3, 5), 16),
    b: parseInt(clean.slice(5, 7), 16),
  };
}

export function rgbToHex(rgb: Rgb): string {
  const toByte = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${toByte(rgb.r)}${toByte(rgb.g)}${toByte(rgb.b)}`;
}

export function hexToRgbaString(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const a = clamp(alpha, 0, 1);
  const formattedAlpha = Number(a.toFixed(2));
  return `rgba(${r}, ${g}, ${b}, ${formattedAlpha})`;
}

export function rgbToHsl(rgb: Rgb): Hsl {
  const r = clamp(rgb.r, 0, 255) / 255;
  const g = clamp(rgb.g, 0, 255) / 255;
  const b = clamp(rgb.b, 0, 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) {
    return { h: 0, s: 0, l: Math.round(l * 100) };
  }
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) {
    h = (g - b) / d + (g < b ? 6 : 0);
  } else if (max === g) {
    h = (b - r) / d + 2;
  } else {
    h = (r - g) / d + 4;
  }
  h *= 60;
  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function srgbToLinear(channel0to255: number): number {
  const c = clamp(channel0to255, 0, 255) / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(linear: number): number {
  const c = clamp(linear, 0, 1);
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return clamp(Math.round(s * 255), 0, 255);
}

export function rgbToOklab(rgb: Rgb): Oklab {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

export function oklabToRgb(lab: Oklab): Rgb {
  const l_ = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.L - 0.0894841775 * lab.a - 1.291485548 * lab.b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return {
    r: linearToSrgb(r),
    g: linearToSrgb(g),
    b: linearToSrgb(b),
  };
}

export function oklabToHex(lab: Oklab): string {
  return rgbToHex(oklabToRgb(lab));
}

export function deriveShadowColors(
  baseHexRaw: string,
  intensityRaw: number,
  warmthRaw = 0,
  opacityRaw = 1,
): DerivedColors {
  const baseHex = normalizeHex6(baseHexRaw);
  const intensity = clamp(intensityRaw, NEUMORPH_BOUNDS.intensity.min, NEUMORPH_BOUNDS.intensity.max);
  const warmth = clamp(warmthRaw, NEUMORPH_BOUNDS.warmth.min, NEUMORPH_BOUNDS.warmth.max);
  const opacity = clamp(opacityRaw, NEUMORPH_BOUNDS.opacity.min, NEUMORPH_BOUNDS.opacity.max);

  const baseRgb = hexToRgb(baseHex);
  const baseLab = rgbToOklab(baseRgb);
  const baseHsl = rgbToHsl(baseRgb);

  const isVeryLight = baseLab.L > 0.93;
  const isVeryDark = baseLab.L < 0.23;

  // Perceptually balanced lightness shifts so bright bases (#f8fafc) avoid gray mud
  // and dark bases (#111827) retain rich chromatic depth above dead pure black.
  const lightDelta = intensity * (0.64 - 0.14 * baseLab.L);
  const darkDelta = intensity * (0.52 + 0.2 * baseLab.L);

  const lightL = clamp(baseLab.L + lightDelta, 0, 1);
  const darkL = clamp(baseLab.L - darkDelta, 0.075, 1);

  const warmShift = warmth * 0.0012;
  // Soft gamut-aware chroma rolloff near white prevents cyan/pink clipping artifacts.
  const lightChromaScale =
    baseLab.L < 0.999 ? clamp(((1 - lightL) / (1 - baseLab.L)) * 0.85, 0, 0.85) : 0;
  const darkChromaScale = clamp(1 + intensity * 0.2, 1, 1.18);

  const lightLab: Oklab = {
    L: lightL,
    a: baseLab.a * lightChromaScale + warmShift * 0.55,
    b: baseLab.b * lightChromaScale + warmShift * 1.35,
  };
  const darkLab: Oklab = {
    L: darkL,
    a: baseLab.a * darkChromaScale - warmShift * 0.45,
    b: baseLab.b * darkChromaScale - warmShift * 1.1,
  };

  // Gentle surface face shading for concave / convex tactile curvature
  const surfaceLightL = clamp(baseLab.L + intensity * 0.28, 0, 1);
  const surfaceLightChroma =
    baseLab.L < 0.999 ? clamp((1 - surfaceLightL) / (1 - baseLab.L), 0.3, 1) : 0;
  const surfaceLightLab: Oklab = {
    L: surfaceLightL,
    a: baseLab.a * surfaceLightChroma + warmShift * 0.25,
    b: baseLab.b * surfaceLightChroma + warmShift * 0.55,
  };
  const surfaceDarkLab: Oklab = {
    L: clamp(baseLab.L - intensity * 0.26, 0.08, 1),
    a: baseLab.a * 1.05 - warmShift * 0.2,
    b: baseLab.b * 1.05 - warmShift * 0.45,
  };

  const lightHex = oklabToHex(lightLab);
  const darkHex = oklabToHex(darkLab);
  const surfaceLightHex = oklabToHex(surfaceLightLab);
  const surfaceDarkHex = oklabToHex(surfaceDarkLab);

  const lightCss = opacity < 1 ? hexToRgbaString(lightHex, opacity) : lightHex;
  const darkCss = opacity < 1 ? hexToRgbaString(darkHex, opacity) : darkHex;

  return {
    baseHex,
    baseLab,
    baseHsl,
    lightHex,
    darkHex,
    surfaceLightHex,
    surfaceDarkHex,
    lightCss,
    darkCss,
    isVeryLight,
    isVeryDark,
  };
}

export function computeLightVector(angleRaw: number, distanceRaw: number): LightVector {
  const angle = normalizeAngle(angleRaw);
  const distance = clamp(distanceRaw, NEUMORPH_BOUNDS.distance.min, NEUMORPH_BOUNDS.distance.max);
  const rad = (angle * Math.PI) / 180;

  // 0° = Top (0, -1), 90° = Right (+1, 0), 180° = Bottom (0, +1), 270° = Left (-1, 0)
  const lightX = normalizeZero(Number(Math.sin(rad).toFixed(4)));
  const lightY = normalizeZero(Number((-Math.cos(rad)).toFixed(4)));

  // Shadow is cast opposite the light source
  const shadowX = normalizeZero(Math.round(-lightX * distance));
  const shadowY = normalizeZero(Math.round(-lightY * distance));
  const highlightX = normalizeZero(-shadowX);
  const highlightY = normalizeZero(-shadowY);

  // CSS linear-gradient angle going from light side toward shadow side
  const gradientAngle = normalizeAngle(angle + 180);

  return {
    angle,
    rad,
    lightX,
    lightY,
    shadowX,
    shadowY,
    highlightX,
    highlightY,
    gradientAngle,
  };
}

export function findDirectionPreset(angleRaw: number): DirectionPreset | null {
  const angle = normalizeAngle(angleRaw);
  const match = DIRECTION_PRESETS.find((preset) => preset.angle === angle);
  return match ? match.id : null;
}

export function buildBoxShadowValue(
  vector: LightVector,
  blurRaw: number,
  colors: DerivedColors,
  shape: ShapeType,
): string {
  const blur = Math.round(clamp(blurRaw, NEUMORPH_BOUNDS.blur.min, NEUMORPH_BOUNDS.blur.max));
  const prefix = shape === 'pressed' ? 'inset ' : '';
  const darkLayer = `${prefix}${vector.shadowX}px ${vector.shadowY}px ${blur}px ${colors.darkCss}`;
  const lightLayer = `${prefix}${vector.highlightX}px ${vector.highlightY}px ${blur}px ${colors.lightCss}`;
  return `${darkLayer}, ${lightLayer}`;
}

export function buildBackgroundValue(
  vector: LightVector,
  colors: DerivedColors,
  shape: ShapeType,
): string {
  if (shape === 'convex') {
    return `linear-gradient(${vector.gradientAngle}deg, ${colors.surfaceLightHex}, ${colors.surfaceDarkHex})`;
  }
  if (shape === 'concave') {
    return `linear-gradient(${vector.gradientAngle}deg, ${colors.surfaceDarkHex}, ${colors.surfaceLightHex})`;
  }
  return colors.baseHex;
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);
  return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

export function getWcagLevel(ratio: number): WcagLevel {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA Large';
  return 'Fail';
}

export function evaluateSurfaceContrast(
  baseHexRaw: string,
  textHexRaw: string,
): SurfaceContrast {
  const baseHex = normalizeHex6(baseHexRaw);
  const textHex = normalizeHex6(textHexRaw, '#1e293b');
  const ratio = contrastRatio(baseHex, textHex);
  const level = getWcagLevel(ratio);

  const darkInkHex = '#0f172a';
  const lightInkHex = '#f8fafc';
  const darkInkRatio = contrastRatio(baseHex, darkInkHex);
  const lightInkRatio = contrastRatio(baseHex, lightInkHex);

  const recommendedInk = darkInkRatio >= lightInkRatio ? darkInkHex : lightInkHex;
  const recommendedRatio = Math.max(darkInkRatio, lightInkRatio);

  return {
    baseHex,
    textHex,
    ratio,
    level,
    aaPass: ratio >= 4.5,
    aaLargePass: ratio >= 3,
    aaaPass: ratio >= 7,
    recommendedInk,
    recommendedRatio,
    darkInkHex,
    darkInkRatio,
    lightInkHex,
    lightInkRatio,
  };
}

export function computeNeumorph(input: NeumorphConfig): ComputedNeumorph {
  const config: NeumorphConfig = {
    baseColor: normalizeHex6(input.baseColor),
    size: Math.round(clamp(input.size, NEUMORPH_BOUNDS.size.min, NEUMORPH_BOUNDS.size.max)),
    radius: Math.round(clamp(input.radius, NEUMORPH_BOUNDS.radius.min, NEUMORPH_BOUNDS.radius.max)),
    distance: Math.round(
      clamp(input.distance, NEUMORPH_BOUNDS.distance.min, NEUMORPH_BOUNDS.distance.max),
    ),
    blur: Math.round(clamp(input.blur, NEUMORPH_BOUNDS.blur.min, NEUMORPH_BOUNDS.blur.max)),
    intensity: Number(
      clamp(input.intensity, NEUMORPH_BOUNDS.intensity.min, NEUMORPH_BOUNDS.intensity.max).toFixed(
        2,
      ),
    ),
    opacity: Number(
      clamp(input.opacity, NEUMORPH_BOUNDS.opacity.min, NEUMORPH_BOUNDS.opacity.max).toFixed(2),
    ),
    warmth: Math.round(clamp(input.warmth, NEUMORPH_BOUNDS.warmth.min, NEUMORPH_BOUNDS.warmth.max)),
    angle: normalizeAngle(input.angle),
    shape: input.shape,
    textColor: normalizeHex6(input.textColor, '#1e293b'),
  };

  const vector = computeLightVector(config.angle, config.distance);
  const colors = deriveShadowColors(
    config.baseColor,
    config.intensity,
    config.warmth,
    config.opacity,
  );
  const boxShadow = buildBoxShadowValue(vector, config.blur, colors, config.shape);
  const background = buildBackgroundValue(vector, colors, config.shape);
  const contrast = evaluateSurfaceContrast(config.baseColor, config.textColor);
  const activeDirection = findDirectionPreset(config.angle);

  return {
    config,
    vector,
    colors,
    boxShadow,
    background,
    contrast,
    activeDirection,
  };
}

export function buildCssVariablesCode(state: ComputedNeumorph): string {
  const { config, colors, boxShadow, background } = state;
  return [
    ':root {',
    `  --nm-bg: ${colors.baseHex};`,
    `  --nm-light: ${colors.lightCss};`,
    `  --nm-dark: ${colors.darkCss};`,
    `  --nm-ink: ${config.textColor};`,
    `  --nm-radius: ${config.radius}px;`,
    `  --nm-surface: ${background};`,
    `  --nm-shadow: ${boxShadow};`,
    '}',
    '',
    '.neumorph-surface {',
    '  background: var(--nm-surface);',
    '  color: var(--nm-ink);',
    '  border-radius: var(--nm-radius);',
    '  box-shadow: var(--nm-shadow);',
    '}',
  ].join('\n');
}

export function buildPlainCssCode(state: ComputedNeumorph): string {
  const { config, boxShadow, background } = state;
  return [
    '.neumorph-surface {',
    `  width: ${config.size}px;`,
    `  height: ${config.size}px;`,
    `  border-radius: ${config.radius}px;`,
    `  background: ${background};`,
    `  color: ${config.textColor};`,
    `  box-shadow: ${boxShadow};`,
    '}',
  ].join('\n');
}

export function buildTailwindClassCode(state: ComputedNeumorph): string {
  const { config, colors, boxShadow, vector } = state;
  const twShadow = boxShadow.replace(/,\s*/g, ',').replace(/\s+/g, '_');
  const twBg =
    config.shape === 'convex'
      ? `bg-[linear-gradient(${vector.gradientAngle}deg,${colors.surfaceLightHex},${colors.surfaceDarkHex})]`
      : config.shape === 'concave'
        ? `bg-[linear-gradient(${vector.gradientAngle}deg,${colors.surfaceDarkHex},${colors.surfaceLightHex})]`
        : `bg-[${colors.baseHex}]`;

  return [
    `rounded-[${config.radius}px]`,
    twBg,
    `text-[${config.textColor}]`,
    `shadow-[${twShadow}]`,
  ].join(' ');
}

export function buildTokensJsonCode(state: ComputedNeumorph): string {
  const { config, vector, colors, boxShadow, background, contrast } = state;
  const tokens = {
    neumorphism: {
      shape: config.shape,
      surface: {
        base: { value: colors.baseHex, type: 'color' },
        ink: { value: config.textColor, type: 'color' },
        highlight: { value: colors.lightCss, type: 'color' },
        shadow: { value: colors.darkCss, type: 'color' },
        background: { value: background, type: 'color' },
      },
      geometry: {
        size: { value: `${config.size}px`, type: 'dimension' },
        radius: { value: `${config.radius}px`, type: 'borderRadius' },
        distance: { value: `${config.distance}px`, type: 'dimension' },
        blur: { value: `${config.blur}px`, type: 'dimension' },
        intensity: { value: config.intensity, type: 'number' },
        opacity: { value: config.opacity, type: 'number' },
        warmth: { value: config.warmth, type: 'number' },
      },
      lighting: {
        angleDeg: vector.angle,
        gradientAngleDeg: vector.gradientAngle,
        shadowOffset: { x: `${vector.shadowX}px`, y: `${vector.shadowY}px` },
        highlightOffset: { x: `${vector.highlightX}px`, y: `${vector.highlightY}px` },
      },
      shadow: {
        value: boxShadow,
        type: 'boxShadow',
      },
      accessibility: {
        contrastRatio: Number(contrast.ratio.toFixed(2)),
        wcagLevel: contrast.level,
        recommendedInk: contrast.recommendedInk,
      },
    },
  };
  return JSON.stringify(tokens, null, 2);
}

export function buildOutputForTab(state: ComputedNeumorph, tab: OutputTab): string {
  switch (tab) {
    case 'css-vars':
      return buildCssVariablesCode(state);
    case 'css':
      return buildPlainCssCode(state);
    case 'tailwind':
      return buildTailwindClassCode(state);
    case 'tokens':
      return buildTokensJsonCode(state);
  }
}

export function getExportFilename(tab: OutputTab): string {
  switch (tab) {
    case 'css-vars':
      return 'neumorphism-vars.css';
    case 'css':
      return 'neumorphism.css';
    case 'tailwind':
      return 'neumorphism-tailwind.txt';
    case 'tokens':
      return 'neumorphism-tokens.json';
  }
}

export function getExportMimeType(tab: OutputTab): string {
  if (tab === 'tokens') return 'application/json';
  if (tab === 'tailwind') return 'text/plain';
  return 'text/css';
}
