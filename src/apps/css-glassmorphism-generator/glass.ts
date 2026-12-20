export type Rgb = {
  r: number;
  g: number;
  b: number;
};

export type BackdropId =
  | 'aurora-mesh'
  | 'sunset-silk'
  | 'deep-midnight'
  | 'geometric-light'
  | 'solid';

export type PresetId =
  | 'frosted-light'
  | 'smoked-obsidian'
  | 'apple-toolbar'
  | 'tinted-amber'
  | 'aurora-translucent'
  | 'ultra-crisp-clear'
  | 'matte-paper-glass'
  | 'neon-edge-dark';

export type OutputTab = 'css' | 'tailwind' | 'html';

export type WcagLevel = 'AAA' | 'AA' | 'AA Large' | 'Fail';

export type ValidationErrorCode =
  | 'invalid_blur'
  | 'invalid_opacity'
  | 'invalid_saturation'
  | 'invalid_tint_color'
  | 'invalid_border_color'
  | 'invalid_border_width'
  | 'invalid_border_opacity'
  | 'invalid_radius'
  | 'invalid_text_color';

export type Result<T, E = ValidationErrorCode> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export type GlassConfig = {
  blur: number;
  opacity: number;
  saturation: number;
  tintColor: string;
  borderWidth: number;
  borderOpacity: number;
  borderColor: string;
  radius: number;
  shadow: boolean;
  specular: boolean;
  grain: boolean;
  textColor: string;
};

export type BackdropSpec = {
  id: BackdropId;
  labelKey: string;
  lightExtreme: string;
  darkExtreme: string;
  backgroundColor: string;
  backgroundImage: string;
  backgroundSize?: string;
  defaultSolid?: string;
};

export type GlassPreset = {
  id: PresetId;
  labelKey: string;
  recommendedBackdrop: BackdropId;
  config: GlassConfig;
};

export type ReadabilityReport = {
  lightExtremeHex: string;
  darkExtremeHex: string;
  compositedOnLight: string;
  compositedOnDark: string;
  ratioOnLight: number;
  ratioOnDark: number;
  worstRatio: number;
  bestRatio: number;
  worstLevel: WcagLevel;
  onLightLevel: WcagLevel;
  onDarkLevel: WcagLevel;
  aaPass: boolean;
  aaaPass: boolean;
  aaLargePass: boolean;
};

export type GlassStats = {
  blurPx: number;
  saturationPercent: number;
  opacityFraction: number;
  contrastRatio: number;
  worstLevel: WcagLevel;
  cssBytes: number;
};

export const GLASS_BOUNDS = {
  blur: { min: 0, max: 40, step: 1 },
  opacity: { min: 0, max: 0.9, step: 0.01 },
  saturation: { min: 50, max: 220, step: 5 },
  borderWidth: { min: 0, max: 4, step: 0.5 },
  borderOpacity: { min: 0, max: 100, step: 1 },
  radius: { min: 0, max: 48, step: 1 },
} as const;

export const DEFAULT_TINT_HEX = '#ffffff';
export const DEFAULT_BORDER_HEX = '#ffffff';
export const DEFAULT_TEXT_HEX = '#ffffff';
export const DEFAULT_SOLID_BACKDROP = '#1e293b';
export const DEFAULT_SELECTOR = '.glass-card';

export const OUTPUT_TABS: readonly OutputTab[] = ['css', 'tailwind', 'html'];

export const BACKDROPS: readonly BackdropSpec[] = [
  {
    id: 'aurora-mesh',
    labelKey: 'backdropAuroraMesh',
    lightExtreme: '#2563eb',
    darkExtreme: '#0b1026',
    backgroundColor: '#0b1026',
    backgroundImage:
      'radial-gradient(at 18% 22%, rgba(37, 99, 235, 0.78) 0px, transparent 52%), ' +
      'radial-gradient(at 82% 18%, rgba(124, 58, 237, 0.72) 0px, transparent 50%), ' +
      'radial-gradient(at 74% 80%, rgba(13, 148, 136, 0.65) 0px, transparent 52%), ' +
      'radial-gradient(at 24% 84%, rgba(79, 70, 229, 0.68) 0px, transparent 54%)',
  },
  {
    id: 'sunset-silk',
    labelKey: 'backdropSunsetSilk',
    lightExtreme: '#fdba74',
    darkExtreme: '#2e1065',
    backgroundColor: '#2e1065',
    backgroundImage:
      'radial-gradient(at 14% 26%, rgba(251, 146, 60, 0.85) 0px, transparent 52%), ' +
      'radial-gradient(at 86% 24%, rgba(244, 63, 94, 0.74) 0px, transparent 52%), ' +
      'radial-gradient(at 52% 76%, rgba(253, 186, 116, 0.68) 0px, transparent 54%), ' +
      'linear-gradient(135deg, #2e1065 0%, #831843 52%, #ea580c 100%)',
  },
  {
    id: 'deep-midnight',
    labelKey: 'backdropDeepMidnight',
    lightExtreme: '#3b82f6',
    darkExtreme: '#020617',
    backgroundColor: '#020617',
    backgroundImage:
      'radial-gradient(at 25% 20%, rgba(59, 130, 246, 0.56) 0px, transparent 52%), ' +
      'radial-gradient(at 80% 72%, rgba(14, 165, 233, 0.44) 0px, transparent 50%), ' +
      'radial-gradient(at 50% 50%, rgba(30, 41, 59, 0.72) 0px, transparent 68%), ' +
      'linear-gradient(160deg, #020617 0%, #0f172a 55%, #172554 100%)',
  },
  {
    id: 'geometric-light',
    labelKey: 'backdropGeometricLight',
    lightExtreme: '#f8fafc',
    darkExtreme: '#94a3b8',
    backgroundColor: '#e2e8f0',
    backgroundImage:
      'radial-gradient(at 18% 24%, rgba(56, 189, 248, 0.42) 0px, transparent 48%), ' +
      'radial-gradient(at 84% 78%, rgba(244, 114, 182, 0.34) 0px, transparent 50%), ' +
      'radial-gradient(at 72% 20%, rgba(251, 191, 36, 0.32) 0px, transparent 46%), ' +
      'linear-gradient(90deg, rgba(15, 23, 42, 0.08) 1px, transparent 1px), ' +
      'linear-gradient(180deg, rgba(15, 23, 42, 0.08) 1px, transparent 1px)',
    backgroundSize: 'auto, auto, auto, 28px 28px, 28px 28px',
  },
  {
    id: 'solid',
    labelKey: 'backdropSolid',
    lightExtreme: DEFAULT_SOLID_BACKDROP,
    darkExtreme: DEFAULT_SOLID_BACKDROP,
    backgroundColor: DEFAULT_SOLID_BACKDROP,
    backgroundImage: 'none',
    defaultSolid: DEFAULT_SOLID_BACKDROP,
  },
];

export const PRESETS: readonly GlassPreset[] = [
  {
    id: 'frosted-light',
    labelKey: 'presetFrostedLight',
    recommendedBackdrop: 'aurora-mesh',
    config: {
      blur: 16,
      opacity: 0.22,
      saturation: 180,
      tintColor: '#ffffff',
      borderWidth: 1,
      borderOpacity: 42,
      borderColor: '#ffffff',
      radius: 20,
      shadow: true,
      specular: true,
      grain: false,
      textColor: '#f8fafc',
    },
  },
  {
    id: 'smoked-obsidian',
    labelKey: 'presetSmokedObsidian',
    recommendedBackdrop: 'deep-midnight',
    config: {
      blur: 20,
      opacity: 0.62,
      saturation: 150,
      tintColor: '#0f172a',
      borderWidth: 1,
      borderOpacity: 22,
      borderColor: '#ffffff',
      radius: 20,
      shadow: true,
      specular: true,
      grain: true,
      textColor: '#f8fafc',
    },
  },
  {
    id: 'apple-toolbar',
    labelKey: 'presetAppleToolbar',
    recommendedBackdrop: 'geometric-light',
    config: {
      blur: 24,
      opacity: 0.72,
      saturation: 180,
      tintColor: '#f8fafc',
      borderWidth: 1,
      borderOpacity: 60,
      borderColor: '#ffffff',
      radius: 16,
      shadow: true,
      specular: true,
      grain: false,
      textColor: '#0f172a',
    },
  },
  {
    id: 'tinted-amber',
    labelKey: 'presetTintedAmber',
    recommendedBackdrop: 'sunset-silk',
    config: {
      blur: 14,
      opacity: 0.24,
      saturation: 165,
      tintColor: '#fef3c7',
      borderWidth: 1,
      borderOpacity: 45,
      borderColor: '#fde68a',
      radius: 22,
      shadow: true,
      specular: true,
      grain: false,
      textColor: '#ffffff',
    },
  },
  {
    id: 'aurora-translucent',
    labelKey: 'presetAuroraTranslucent',
    recommendedBackdrop: 'aurora-mesh',
    config: {
      blur: 18,
      opacity: 0.16,
      saturation: 200,
      tintColor: '#67e8f9',
      borderWidth: 1,
      borderOpacity: 38,
      borderColor: '#a5f3fc',
      radius: 24,
      shadow: true,
      specular: true,
      grain: false,
      textColor: '#ffffff',
    },
  },
  {
    id: 'ultra-crisp-clear',
    labelKey: 'presetUltraCrispClear',
    recommendedBackdrop: 'sunset-silk',
    config: {
      blur: 6,
      opacity: 0.1,
      saturation: 120,
      tintColor: '#ffffff',
      borderWidth: 1.5,
      borderOpacity: 50,
      borderColor: '#ffffff',
      radius: 18,
      shadow: false,
      specular: true,
      grain: false,
      textColor: '#ffffff',
    },
  },
  {
    id: 'matte-paper-glass',
    labelKey: 'presetMattePaperGlass',
    recommendedBackdrop: 'geometric-light',
    config: {
      blur: 28,
      opacity: 0.82,
      saturation: 110,
      tintColor: '#f8fafc',
      borderWidth: 1,
      borderOpacity: 68,
      borderColor: '#ffffff',
      radius: 14,
      shadow: true,
      specular: false,
      grain: true,
      textColor: '#0f172a',
    },
  },
  {
    id: 'neon-edge-dark',
    labelKey: 'presetNeonEdgeDark',
    recommendedBackdrop: 'deep-midnight',
    config: {
      blur: 16,
      opacity: 0.64,
      saturation: 190,
      tintColor: '#020617',
      borderWidth: 1.5,
      borderOpacity: 65,
      borderColor: '#38bdf8',
      radius: 20,
      shadow: true,
      specular: true,
      grain: false,
      textColor: '#e0f2fe',
    },
  },
];

export const TEXT_SWATCHES: readonly string[] = ['#0f172a', '#1e293b', '#f8fafc', '#ffffff'];
export const TINT_SWATCHES: readonly string[] = [
  '#ffffff',
  '#f8fafc',
  '#0f172a',
  '#020617',
  '#67e8f9',
  '#fef3c7',
  '#f472b6',
];

export function cloneGlassConfig(config: GlassConfig): GlassConfig {
  return { ...config };
}

export function createDefaultPreset(): GlassPreset {
  const first = PRESETS[0];
  return {
    id: first.id,
    labelKey: first.labelKey,
    recommendedBackdrop: first.recommendedBackdrop,
    config: cloneGlassConfig(first.config),
  };
}

export function getPresetById(id: PresetId): GlassPreset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}

export function getBackdropById(id: BackdropId): BackdropSpec {
  const found = BACKDROPS.find((item) => item.id === id);
  return found ?? BACKDROPS[0];
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function formatDecimal(value: number, maxDecimals: number = 2): string {
  return Number(value.toFixed(maxDecimals)).toString();
}

const HEX6_RE = /^#([0-9a-fA-F]{6})$/;
const HEX3_RE = /^#([0-9a-fA-F]{3})$/;

export function isValidHexColor(raw: string): boolean {
  const trimmed = raw.trim();
  return HEX6_RE.test(trimmed) || HEX3_RE.test(trimmed);
}

export function normalizeHex6(raw: string, fallback: string = DEFAULT_TINT_HEX): string {
  const trimmed = raw.trim().toLowerCase();
  if (HEX6_RE.test(trimmed)) return trimmed;
  const match3 = HEX3_RE.exec(trimmed);
  if (match3) {
    const chars = match3[1];
    return `#${chars[0]}${chars[0]}${chars[1]}${chars[1]}${chars[2]}${chars[2]}`;
  }
  const fb = fallback.trim().toLowerCase();
  if (HEX6_RE.test(fb)) return fb;
  return DEFAULT_TINT_HEX;
}

export function parseHexRgb(raw: string): Result<Rgb> {
  const trimmed = raw.trim();
  if (!isValidHexColor(trimmed)) {
    return { ok: false, error: 'invalid_tint_color' };
  }
  const hex = normalizeHex6(trimmed);
  return {
    ok: true,
    value: {
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16),
    },
  };
}

export function rgbToHex(rgb: Rgb): string {
  const toHex = (channel: number): string =>
    Math.round(clampNumber(channel, 0, 255)).toString(16).padStart(2, '0');
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

export function hexToRgbaString(hex: string, alpha: number): string {
  const parsed = parseHexRgb(hex);
  const rgb: Rgb = parsed.ok ? parsed.value : { r: 255, g: 255, b: 255 };
  const clampedAlpha = roundTo(clampNumber(alpha, 0, 1), 3);
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${formatDecimal(clampedAlpha, 2)})`;
}

export function compositeOver(foreground: Rgb, alpha: number, background: Rgb): Rgb {
  const a = clampNumber(alpha, 0, 1);
  return {
    r: Math.round(foreground.r * a + background.r * (1 - a)),
    g: Math.round(foreground.g * a + background.g * (1 - a)),
    b: Math.round(foreground.b * a + background.b * (1 - a)),
  };
}

function linearizeChannel(channel255: number): number {
  const srgb = clampNumber(channel255, 0, 255) / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb: Rgb): number {
  const r = linearizeChannel(rgb.r);
  const g = linearizeChannel(rgb.g);
  const b = linearizeChannel(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(colorA: Rgb, colorB: Rgb): number {
  const l1 = relativeLuminance(colorA);
  const l2 = relativeLuminance(colorB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function getWcagLevel(ratio: number): WcagLevel {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA Large';
  return 'Fail';
}

export function evaluateReadability(
  config: GlassConfig,
  lightExtremeHex: string,
  darkExtremeHex: string,
): ReadabilityReport {
  const normLight = normalizeHex6(lightExtremeHex, '#ffffff');
  const normDark = normalizeHex6(darkExtremeHex, '#000000');
  const normTint = normalizeHex6(config.tintColor, DEFAULT_TINT_HEX);
  const normText = normalizeHex6(config.textColor, DEFAULT_TEXT_HEX);

  const tintRgbResult = parseHexRgb(normTint);
  const textRgbResult = parseHexRgb(normText);
  const lightRgbResult = parseHexRgb(normLight);
  const darkRgbResult = parseHexRgb(normDark);

  const tintRgb: Rgb = tintRgbResult.ok ? tintRgbResult.value : { r: 255, g: 255, b: 255 };
  const textRgb: Rgb = textRgbResult.ok ? textRgbResult.value : { r: 255, g: 255, b: 255 };
  const lightRgb: Rgb = lightRgbResult.ok ? lightRgbResult.value : { r: 255, g: 255, b: 255 };
  const darkRgb: Rgb = darkRgbResult.ok ? darkRgbResult.value : { r: 0, g: 0, b: 0 };

  const compLight = compositeOver(tintRgb, config.opacity, lightRgb);
  const compDark = compositeOver(tintRgb, config.opacity, darkRgb);

  const ratioOnLight = contrastRatio(textRgb, compLight);
  const ratioOnDark = contrastRatio(textRgb, compDark);
  const worstRatio = Math.min(ratioOnLight, ratioOnDark);
  const bestRatio = Math.max(ratioOnLight, ratioOnDark);

  return {
    lightExtremeHex: normLight,
    darkExtremeHex: normDark,
    compositedOnLight: rgbToHex(compLight),
    compositedOnDark: rgbToHex(compDark),
    ratioOnLight,
    ratioOnDark,
    worstRatio,
    bestRatio,
    worstLevel: getWcagLevel(worstRatio),
    onLightLevel: getWcagLevel(ratioOnLight),
    onDarkLevel: getWcagLevel(ratioOnDark),
    aaPass: worstRatio >= 4.5,
    aaaPass: worstRatio >= 7,
    aaLargePass: worstRatio >= 3,
  };
}

export function getBackdropExtremes(
  backdropId: BackdropId,
  solidColorHex: string,
  hasCustomImage: boolean,
): { light: string; dark: string } {
  if (hasCustomImage) {
    return { light: '#ffffff', dark: '#000000' };
  }
  if (backdropId === 'solid') {
    const normalized = normalizeHex6(solidColorHex, DEFAULT_SOLID_BACKDROP);
    return { light: normalized, dark: normalized };
  }
  const spec = getBackdropById(backdropId);
  return { light: spec.lightExtreme, dark: spec.darkExtreme };
}

export function validateGlassConfig(config: GlassConfig): Result<GlassConfig> {
  if (
    !Number.isFinite(config.blur) ||
    config.blur < GLASS_BOUNDS.blur.min ||
    config.blur > GLASS_BOUNDS.blur.max
  ) {
    return { ok: false, error: 'invalid_blur' };
  }
  if (
    !Number.isFinite(config.opacity) ||
    config.opacity < GLASS_BOUNDS.opacity.min ||
    config.opacity > GLASS_BOUNDS.opacity.max
  ) {
    return { ok: false, error: 'invalid_opacity' };
  }
  if (
    !Number.isFinite(config.saturation) ||
    config.saturation < GLASS_BOUNDS.saturation.min ||
    config.saturation > GLASS_BOUNDS.saturation.max
  ) {
    return { ok: false, error: 'invalid_saturation' };
  }
  if (!isValidHexColor(config.tintColor)) {
    return { ok: false, error: 'invalid_tint_color' };
  }
  if (!isValidHexColor(config.borderColor)) {
    return { ok: false, error: 'invalid_border_color' };
  }
  if (
    !Number.isFinite(config.borderWidth) ||
    config.borderWidth < GLASS_BOUNDS.borderWidth.min ||
    config.borderWidth > GLASS_BOUNDS.borderWidth.max
  ) {
    return { ok: false, error: 'invalid_border_width' };
  }
  if (
    !Number.isFinite(config.borderOpacity) ||
    config.borderOpacity < GLASS_BOUNDS.borderOpacity.min ||
    config.borderOpacity > GLASS_BOUNDS.borderOpacity.max
  ) {
    return { ok: false, error: 'invalid_border_opacity' };
  }
  if (
    !Number.isFinite(config.radius) ||
    config.radius < GLASS_BOUNDS.radius.min ||
    config.radius > GLASS_BOUNDS.radius.max
  ) {
    return { ok: false, error: 'invalid_radius' };
  }
  if (!isValidHexColor(config.textColor)) {
    return { ok: false, error: 'invalid_text_color' };
  }

  return {
    ok: true,
    value: {
      ...config,
      tintColor: normalizeHex6(config.tintColor),
      borderColor: normalizeHex6(config.borderColor, DEFAULT_BORDER_HEX),
      textColor: normalizeHex6(config.textColor, DEFAULT_TEXT_HEX),
    },
  };
}

export function buildGrainDataUri(): string {
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180' viewBox='0 0 180 180'>` +
    `<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/></filter>` +
    `<rect width='180' height='180' filter='url(#n)' opacity='0.075'/>` +
    `</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function buildBackdropFilterValue(config: GlassConfig): string {
  const parts: string[] = [];
  if (config.blur > 0) {
    parts.push(`blur(${formatDecimal(config.blur, 1)}px)`);
  }
  if (config.saturation !== 100) {
    parts.push(`saturate(${formatDecimal(config.saturation, 0)}%)`);
  }
  if (parts.length === 0) return 'none';
  return parts.join(' ');
}

export function buildBoxShadowValue(config: GlassConfig): string {
  const parts: string[] = [];
  if (config.shadow) {
    parts.push('0 18px 42px rgba(2, 6, 23, 0.24)');
  }
  if (config.specular) {
    parts.push('inset 0 1px 0 rgba(255, 255, 255, 0.45)');
  }
  if (parts.length === 0) return 'none';
  return parts.join(', ');
}

export function buildFallbackAlpha(opacity: number): number {
  const clamped = clampNumber(opacity, 0, 0.9);
  return roundTo(Math.min(0.95, Math.max(0.84, clamped + 0.45)), 2);
}

export function buildGlassCss(
  config: GlassConfig,
  options: { includeFallback?: boolean; selector?: string } = {},
): string {
  const includeFallback = options.includeFallback ?? true;
  const selector = options.selector ?? DEFAULT_SELECTOR;
  const bg = hexToRgbaString(config.tintColor, config.opacity);
  const backdropValue = buildBackdropFilterValue(config);
  const shadowValue = buildBoxShadowValue(config);

  const lines: string[] = [`${selector} {`, `  background-color: ${bg};`];

  if (backdropValue !== 'none') {
    lines.push(`  backdrop-filter: ${backdropValue};`);
    lines.push(`  -webkit-backdrop-filter: ${backdropValue};`);
  }

  if (config.borderWidth > 0 && config.borderOpacity > 0) {
    const borderRgba = hexToRgbaString(config.borderColor, config.borderOpacity / 100);
    lines.push(`  border: ${formatDecimal(config.borderWidth, 1)}px solid ${borderRgba};`);
  } else {
    lines.push('  border: none;');
  }

  lines.push(`  border-radius: ${formatDecimal(config.radius, 0)}px;`);

  if (shadowValue !== 'none') {
    lines.push(`  box-shadow: ${shadowValue};`);
  }

  if (config.grain) {
    lines.push(`  background-image: ${buildGrainDataUri()};`);
  }

  lines.push(`  color: ${normalizeHex6(config.textColor, DEFAULT_TEXT_HEX)};`);
  lines.push('}');

  if (includeFallback && backdropValue !== 'none') {
    const fallbackBg = hexToRgbaString(config.tintColor, buildFallbackAlpha(config.opacity));
    lines.push('');
    lines.push('@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {');
    lines.push(`  ${selector} {`);
    lines.push(`    background-color: ${fallbackBg};`);
    lines.push('  }');
    lines.push('}');
  }

  return lines.join('\n');
}

export function buildGlassTailwind(config: GlassConfig): string {
  const classes: string[] = [];
  const tintHex = normalizeHex6(config.tintColor, DEFAULT_TINT_HEX);
  const opacityPct = Math.round(clampNumber(config.opacity, 0, 1) * 100);

  classes.push(`bg-[${tintHex}]/[${formatDecimal(opacityPct / 100, 2)}]`);

  if (config.blur > 0) {
    classes.push(`backdrop-blur-[${formatDecimal(config.blur, 1)}px]`);
  }
  if (config.saturation !== 100) {
    classes.push(`backdrop-saturate-[${formatDecimal(config.saturation / 100, 2)}]`);
  }

  if (config.borderWidth > 0 && config.borderOpacity > 0) {
    const borderHex = normalizeHex6(config.borderColor, DEFAULT_BORDER_HEX);
    const borderPct = Math.round(clampNumber(config.borderOpacity, 0, 100));
    if (config.borderWidth === 1) {
      classes.push('border');
    } else {
      classes.push(`border-[${formatDecimal(config.borderWidth, 1)}px]`);
    }
    classes.push(`border-[${borderHex}]/[${formatDecimal(borderPct / 100, 2)}]`);
  }

  classes.push(`rounded-[${formatDecimal(config.radius, 0)}px]`);

  if (config.shadow && config.specular) {
    classes.push('shadow-[0_18px_42px_rgba(2,6,23,0.24),inset_0_1px_0_rgba(255,255,255,0.45)]');
  } else if (config.shadow) {
    classes.push('shadow-[0_18px_42px_rgba(2,6,23,0.24)]');
  } else if (config.specular) {
    classes.push('shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]');
  }

  classes.push(`text-[${normalizeHex6(config.textColor, DEFAULT_TEXT_HEX)}]`);

  return classes.join(' ');
}

export function buildGlassHtml(
  config: GlassConfig,
  options: { includeFallback?: boolean; selector?: string } = {},
): string {
  const css = buildGlassCss(config, options);
  const indentedCss = css
    .split('\n')
    .map((line) => (line ? `  ${line}` : ''))
    .join('\n');

  return [
    '<style>',
    indentedCss,
    '</style>',
    '',
    '<div class="glass-card" style="padding: 24px; max-width: 360px;">',
    '  <h2 style="margin: 0 0 8px; font-size: 1.25rem;">Frosted Surface</h2>',
    '  <p style="margin: 0; opacity: 0.9; line-height: 1.5;">',
    '    Layered blur, tint, border, and specular highlight ready for production UI.',
    '  </p>',
    '</div>',
  ].join('\n');
}

export function buildOutputForTab(
  config: GlassConfig,
  tab: OutputTab,
  options: { includeFallback?: boolean } = {},
): string {
  if (tab === 'tailwind') {
    return buildGlassTailwind(config);
  }
  if (tab === 'html') {
    return buildGlassHtml(config, options);
  }
  return buildGlassCss(config, options);
}

export function getUtf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function getGlassStats(
  config: GlassConfig,
  readability: ReadabilityReport,
  options: { includeFallback?: boolean } = {},
): GlassStats {
  const css = buildGlassCss(config, options);
  return {
    blurPx: config.blur,
    saturationPercent: config.saturation,
    opacityFraction: config.opacity,
    contrastRatio: readability.worstRatio,
    worstLevel: readability.worstLevel,
    cssBytes: getUtf8ByteLength(css),
  };
}

export function getRecommendedTextColor(
  config: GlassConfig,
  lightExtremeHex: string,
  darkExtremeHex: string,
): string {
  const darkCandidate = evaluateReadability(
    { ...config, textColor: '#0f172a' },
    lightExtremeHex,
    darkExtremeHex,
  );
  const lightCandidate = evaluateReadability(
    { ...config, textColor: '#f8fafc' },
    lightExtremeHex,
    darkExtremeHex,
  );
  return darkCandidate.worstRatio >= lightCandidate.worstRatio ? '#0f172a' : '#f8fafc';
}
