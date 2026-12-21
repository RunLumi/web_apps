/**
 * Pure TypeScript engine for Glassmorphism CSS Card Studio (#204).
 * Zero React, DOM, fetch, or storage imports so Node 24 tests run directly.
 */

export type ArchetypeId = 'pricing' | 'profile' | 'kpi' | 'player' | 'auth' | 'notification';

export type SceneId =
  | 'aurora-cobalt'
  | 'solar-terracotta'
  | 'nordic-mist'
  | 'emerald-glass'
  | 'prism-studio'
  | 'obsidian-neon';

export type DepthPresetId = 'flat' | 'floating' | 'layered' | 'frosted-heavy';

export type TextPolarity = 'light' | 'dark';

export type ExportTab = 'css' | 'tailwind' | 'react';

export type ControlTab = 'component' | 'surface' | 'geometry' | 'export';

export type WcagLevel = 'AAA' | 'AA' | 'AA Large' | 'Fail';

export type RgbColor = {
  r: number;
  g: number;
  b: number;
};

export type GlassStudioConfig = {
  archetype: ArchetypeId;
  sceneId: SceneId;
  depthPreset: DepthPresetId;
  textPolarity: TextPolarity;
  tintColor: string;
  tintOpacity: number;
  blur: number;
  saturation: number;
  borderWidth: number;
  borderStrength: number;
  lightAngle: number;
  outerRadius: number;
  padding: number;
  innerPadding: number;
  tiltEnabled: boolean;
  tiltMax: number;
  perspective: number;
  showGeometryOverlay: boolean;
  explodedLayers: boolean;
  layerGap: number;
  includeFallback: boolean;
};

export type StudioBound = {
  min: number;
  max: number;
  step: number;
};

export const STUDIO_BOUNDS = {
  tintOpacity: { min: 0.04, max: 0.88, step: 0.01 },
  blur: { min: 0, max: 48, step: 1 },
  saturation: { min: 100, max: 240, step: 5 },
  borderWidth: { min: 0, max: 3, step: 0.5 },
  borderStrength: { min: 0.05, max: 0.9, step: 0.01 },
  lightAngle: { min: 0, max: 360, step: 1 },
  outerRadius: { min: 8, max: 48, step: 1 },
  padding: { min: 8, max: 36, step: 1 },
  innerPadding: { min: 6, max: 20, step: 1 },
  tiltMax: { min: 0, max: 22, step: 1 },
  perspective: { min: 500, max: 2000, step: 50 },
  layerGap: { min: 0, max: 40, step: 2 },
} as const satisfies Record<string, StudioBound>;

export type ArchetypeMeta = {
  id: ArchetypeId;
  labelKey: string;
  summaryKey: string;
  defaultLayerCount: number;
};

export const CARD_ARCHETYPES: readonly ArchetypeMeta[] = [
  { id: 'pricing', labelKey: 'archPricing', summaryKey: 'archPricingDesc', defaultLayerCount: 3 },
  { id: 'profile', labelKey: 'archProfile', summaryKey: 'archProfileDesc', defaultLayerCount: 3 },
  { id: 'kpi', labelKey: 'archKpi', summaryKey: 'archKpiDesc', defaultLayerCount: 3 },
  { id: 'player', labelKey: 'archPlayer', summaryKey: 'archPlayerDesc', defaultLayerCount: 3 },
  { id: 'auth', labelKey: 'archAuth', summaryKey: 'archAuthDesc', defaultLayerCount: 3 },
  {
    id: 'notification',
    labelKey: 'archNotification',
    summaryKey: 'archNotificationDesc',
    defaultLayerCount: 5,
  },
];

export type DepthPreset = {
  id: DepthPresetId;
  labelKey: string;
  tintOpacity: number;
  blur: number;
  saturation: number;
  borderWidth: number;
  borderStrength: number;
  shadowBlur: number;
  shadowSpread: number;
  shadowAlpha: number;
  innerLift: number;
  ctaLift: number;
  rimHighlight: number;
};

export const DEPTH_PRESETS: readonly DepthPreset[] = [
  {
    id: 'flat',
    labelKey: 'depthFlat',
    tintOpacity: 0.14,
    blur: 10,
    saturation: 140,
    borderWidth: 1,
    borderStrength: 0.22,
    shadowBlur: 10,
    shadowSpread: 0,
    shadowAlpha: 0.1,
    innerLift: 0.06,
    ctaLift: 0.16,
    rimHighlight: 0.35,
  },
  {
    id: 'floating',
    labelKey: 'depthFloating',
    tintOpacity: 0.18,
    blur: 20,
    saturation: 175,
    borderWidth: 1,
    borderStrength: 0.38,
    shadowBlur: 36,
    shadowSpread: -8,
    shadowAlpha: 0.3,
    innerLift: 0.1,
    ctaLift: 0.24,
    rimHighlight: 0.65,
  },
  {
    id: 'layered',
    labelKey: 'depthLayered',
    tintOpacity: 0.22,
    blur: 26,
    saturation: 195,
    borderWidth: 1.5,
    borderStrength: 0.48,
    shadowBlur: 48,
    shadowSpread: -10,
    shadowAlpha: 0.38,
    innerLift: 0.14,
    ctaLift: 0.3,
    rimHighlight: 0.82,
  },
  {
    id: 'frosted-heavy',
    labelKey: 'depthFrostedHeavy',
    tintOpacity: 0.38,
    blur: 40,
    saturation: 210,
    borderWidth: 1.5,
    borderStrength: 0.56,
    shadowBlur: 56,
    shadowSpread: -12,
    shadowAlpha: 0.34,
    innerLift: 0.18,
    ctaLift: 0.34,
    rimHighlight: 0.72,
  },
];

export type StudioScene = {
  id: SceneId;
  labelKey: string;
  backgroundColor: string;
  backgroundImage: string;
  lightHex: string;
  midHex: string;
  darkHex: string;
  recommendedPolarity: TextPolarity;
  recommendedTint: string;
  orbPrimary: string;
  orbSecondary: string;
  accentGradient: string;
};

export const STUDIO_SCENES: readonly StudioScene[] = [
  {
    id: 'aurora-cobalt',
    labelKey: 'sceneAuroraCobalt',
    backgroundColor: '#0b1026',
    backgroundImage:
      'radial-gradient(circle at 18% 22%, rgba(56, 189, 248, 0.72) 0%, transparent 46%), radial-gradient(circle at 82% 18%, rgba(168, 85, 247, 0.68) 0%, transparent 44%), radial-gradient(circle at 64% 82%, rgba(37, 99, 235, 0.65) 0%, transparent 48%), linear-gradient(135deg, #0b1026 0%, #172554 52%, #0f172a 100%)',
    lightHex: '#38bdf8',
    midHex: '#1e3a8a',
    darkHex: '#0b1026',
    recommendedPolarity: 'light',
    recommendedTint: '#0f172a',
    orbPrimary: 'linear-gradient(135deg, #38bdf8, #818cf8)',
    orbSecondary: 'linear-gradient(135deg, #c084fc, #2563eb)',
    accentGradient: 'linear-gradient(135deg, #38bdf8, #818cf8)',
  },
  {
    id: 'solar-terracotta',
    labelKey: 'sceneSolarTerracotta',
    backgroundColor: '#2a121e',
    backgroundImage:
      'radial-gradient(circle at 20% 24%, rgba(251, 146, 60, 0.78) 0%, transparent 46%), radial-gradient(circle at 80% 30%, rgba(244, 63, 94, 0.68) 0%, transparent 44%), radial-gradient(circle at 52% 84%, rgba(250, 204, 21, 0.45) 0%, transparent 45%), linear-gradient(135deg, #3b1328 0%, #6d1f35 48%, #2a121e 100%)',
    lightHex: '#fb923c',
    midHex: '#7f2438',
    darkHex: '#2a121e',
    recommendedPolarity: 'light',
    recommendedTint: '#2a121e',
    orbPrimary: 'linear-gradient(135deg, #fde047, #fb923c)',
    orbSecondary: 'linear-gradient(135deg, #fb7185, #be123c)',
    accentGradient: 'linear-gradient(135deg, #fb923c, #f43f5e)',
  },
  {
    id: 'nordic-mist',
    labelKey: 'sceneNordicMist',
    backgroundColor: '#e2e8f0',
    backgroundImage:
      'radial-gradient(circle at 16% 20%, rgba(125, 211, 252, 0.65) 0%, transparent 48%), radial-gradient(circle at 82% 24%, rgba(196, 181, 253, 0.62) 0%, transparent 46%), radial-gradient(circle at 60% 80%, rgba(153, 246, 228, 0.62) 0%, transparent 48%), linear-gradient(135deg, #f8fafc 0%, #e0e7ff 50%, #f1f5f9 100%)',
    lightHex: '#f8fafc',
    midHex: '#cbd5e1',
    darkHex: '#94a3b8',
    recommendedPolarity: 'dark',
    recommendedTint: '#ffffff',
    orbPrimary: 'linear-gradient(135deg, #7dd3fc, #a5b4fc)',
    orbSecondary: 'linear-gradient(135deg, #99f6e4, #c4b5fd)',
    accentGradient: 'linear-gradient(135deg, #0284c7, #6366f1)',
  },
  {
    id: 'emerald-glass',
    labelKey: 'sceneEmeraldGlass',
    backgroundColor: '#05201c',
    backgroundImage:
      'radial-gradient(circle at 22% 20%, rgba(52, 211, 153, 0.68) 0%, transparent 46%), radial-gradient(circle at 80% 72%, rgba(20, 184, 166, 0.65) 0%, transparent 45%), radial-gradient(circle at 72% 16%, rgba(163, 230, 53, 0.35) 0%, transparent 42%), linear-gradient(135deg, #041c1a 0%, #064e3b 52%, #022c22 100%)',
    lightHex: '#34d399',
    midHex: '#065f46',
    darkHex: '#05201c',
    recommendedPolarity: 'light',
    recommendedTint: '#05201c',
    orbPrimary: 'linear-gradient(135deg, #6ee7b7, #14b8a6)',
    orbSecondary: 'linear-gradient(135deg, #a3e635, #059669)',
    accentGradient: 'linear-gradient(135deg, #34d399, #06b6d4)',
  },
  {
    id: 'prism-studio',
    labelKey: 'scenePrismStudio',
    backgroundColor: '#eef2f6',
    backgroundImage:
      'radial-gradient(circle at 18% 76%, rgba(251, 191, 36, 0.42) 0%, transparent 42%), radial-gradient(circle at 82% 22%, rgba(56, 189, 248, 0.46) 0%, transparent 44%), radial-gradient(circle at 52% 48%, rgba(244, 114, 182, 0.34) 0%, transparent 46%), linear-gradient(120deg, #f8fafc 0%, #e2e8f0 50%, #f5f3ff 100%)',
    lightHex: '#ffffff',
    midHex: '#d4dbe6',
    darkHex: '#8b9cb5',
    recommendedPolarity: 'dark',
    recommendedTint: '#ffffff',
    orbPrimary: 'linear-gradient(135deg, #38bdf8, #f472b6)',
    orbSecondary: 'linear-gradient(135deg, #fbbf24, #a78bfa)',
    accentGradient: 'linear-gradient(135deg, #2563eb, #ec4899)',
  },
  {
    id: 'obsidian-neon',
    labelKey: 'sceneObsidianNeon',
    backgroundColor: '#09090b',
    backgroundImage:
      'radial-gradient(circle at 20% 25%, rgba(236, 72, 153, 0.56) 0%, transparent 42%), radial-gradient(circle at 78% 22%, rgba(34, 211, 238, 0.55) 0%, transparent 44%), radial-gradient(circle at 50% 85%, rgba(99, 102, 241, 0.52) 0%, transparent 44%), linear-gradient(135deg, #09090b 0%, #18181b 55%, #09090b 100%)',
    lightHex: '#22d3ee',
    midHex: '#27273a',
    darkHex: '#09090b',
    recommendedPolarity: 'light',
    recommendedTint: '#0f172a',
    orbPrimary: 'linear-gradient(135deg, #22d3ee, #6366f1)',
    orbSecondary: 'linear-gradient(135deg, #ec4899, #8b5cf6)',
    accentGradient: 'linear-gradient(135deg, #22d3ee, #ec4899)',
  },
];

export const TINT_SWATCHES: readonly string[] = [
  '#ffffff',
  '#f8fafc',
  '#e0f2fe',
  '#fef3c7',
  '#1e293b',
  '#0f172a',
];

export const QUICK_LIGHT_ANGLES: readonly number[] = [45, 135, 225, 315];

export const EXPORT_TABS: readonly ExportTab[] = ['css', 'tailwind', 'react'];

export const CONTROL_TABS: readonly ControlTab[] = ['component', 'surface', 'geometry', 'export'];

export const KPI_SPARKLINE: readonly number[] = [38, 52, 46, 68, 62, 79, 74, 94];

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function formatDecimal(value: number, decimals = 2): string {
  return roundTo(value, decimals).toFixed(decimals);
}

export function createDefaultConfig(): GlassStudioConfig {
  return {
    archetype: 'pricing',
    sceneId: 'aurora-cobalt',
    depthPreset: 'floating',
    textPolarity: 'light',
    tintColor: '#0f172a',
    tintOpacity: 0.56,
    blur: 20,
    saturation: 175,
    borderWidth: 1,
    borderStrength: 0.38,
    lightAngle: 135,
    outerRadius: 28,
    padding: 20,
    innerPadding: 12,
    tiltEnabled: true,
    tiltMax: 12,
    perspective: 1000,
    showGeometryOverlay: false,
    explodedLayers: false,
    layerGap: 22,
    includeFallback: true,
  };
}

export function getSceneById(id: SceneId): StudioScene {
  return STUDIO_SCENES.find((s) => s.id === id) ?? STUDIO_SCENES[0];
}

export function getDepthPresetById(id: DepthPresetId): DepthPreset {
  return DEPTH_PRESETS.find((p) => p.id === id) ?? DEPTH_PRESETS[1];
}

export function getArchetypeById(id: ArchetypeId): ArchetypeMeta {
  return CARD_ARCHETYPES.find((a) => a.id === id) ?? CARD_ARCHETYPES[0];
}

export function isValidHexColor(raw: string): boolean {
  return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw.trim());
}

export function normalizeHex6(raw: string, fallback = '#ffffff'): string {
  const trimmed = raw.trim();
  if (!isValidHexColor(trimmed)) return fallback.toLowerCase();
  const bare = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  if (bare.length === 3) {
    return (
      '#' +
      bare[0] +
      bare[0] +
      bare[1] +
      bare[1] +
      bare[2] +
      bare[2]
    ).toLowerCase();
  }
  return ('#' + bare).toLowerCase();
}

export function hexToRgb(hex: string, fallback = '#ffffff'): RgbColor {
  const safe = normalizeHex6(hex, fallback);
  return {
    r: parseInt(safe.slice(1, 3), 16),
    g: parseInt(safe.slice(3, 5), 16),
    b: parseInt(safe.slice(5, 7), 16),
  };
}

export function rgbToHex(rgb: RgbColor): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

export function hexToRgbaString(hex: string, alpha: number, fallback = '#ffffff'): string {
  const { r, g, b } = hexToRgb(hex, fallback);
  const a = roundTo(clamp(alpha, 0, 1), 3);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/**
 * Alpha-composites foreground hex color at opacity [0,1] over an opaque backdrop hex.
 */
export function compositeHex(fgHex: string, opacity: number, bgHex: string): string {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  const a = clamp(opacity, 0, 1);
  return rgbToHex({
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
  });
}

function srgbToLinear(channel: number): number {
  const c = clamp(channel, 0, 255) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function getWcagLevel(ratio: number): WcagLevel {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA Large';
  return 'Fail';
}

export type ContrastEvaluation = {
  textColor: string;
  mutedTextColor: string;
  midComposited: string;
  lightComposited: string;
  darkComposited: string;
  midRatio: number;
  lightRatio: number;
  darkRatio: number;
  worstRatio: number;
  worstLevel: WcagLevel;
  midLevel: WcagLevel;
  lightLevel: WcagLevel;
  darkLevel: WcagLevel;
  worstHex: string;
  aaPass: boolean;
};

export function getTextColorForPolarity(polarity: TextPolarity): string {
  return polarity === 'light' ? '#f8fafc' : '#0f172a';
}

export function evaluateGlassContrast(
  config: Pick<GlassStudioConfig, 'tintColor' | 'tintOpacity' | 'textPolarity' | 'sceneId'>,
): ContrastEvaluation {
  const scene = getSceneById(config.sceneId);
  const textColor = getTextColorForPolarity(config.textPolarity);
  const mutedTextColor =
    config.textPolarity === 'light' ? 'rgba(248, 250, 252, 0.74)' : 'rgba(15, 23, 42, 0.72)';

  const midComposited = compositeHex(config.tintColor, config.tintOpacity, scene.midHex);
  const lightComposited = compositeHex(config.tintColor, config.tintOpacity, scene.lightHex);
  const darkComposited = compositeHex(config.tintColor, config.tintOpacity, scene.darkHex);

  const midRatio = roundTo(getContrastRatio(textColor, midComposited), 2);
  const lightRatio = roundTo(getContrastRatio(textColor, lightComposited), 2);
  const darkRatio = roundTo(getContrastRatio(textColor, darkComposited), 2);

  const pairs: { ratio: number; hex: string }[] = [
    { ratio: midRatio, hex: midComposited },
    { ratio: lightRatio, hex: lightComposited },
    { ratio: darkRatio, hex: darkComposited },
  ];
  const worst = pairs.reduce((acc, item) => (item.ratio < acc.ratio ? item : acc), pairs[0]);

  return {
    textColor,
    mutedTextColor,
    midComposited,
    lightComposited,
    darkComposited,
    midRatio,
    lightRatio,
    darkRatio,
    worstRatio: worst.ratio,
    worstHex: worst.hex,
    worstLevel: getWcagLevel(worst.ratio),
    midLevel: getWcagLevel(midRatio),
    lightLevel: getWcagLevel(lightRatio),
    darkLevel: getWcagLevel(darkRatio),
    aaPass: worst.ratio >= 4.5,
  };
}

export function getRecommendedPolarity(
  config: Pick<GlassStudioConfig, 'tintColor' | 'tintOpacity' | 'sceneId'>,
): TextPolarity {
  const lightEval = evaluateGlassContrast({ ...config, textPolarity: 'light' });
  const darkEval = evaluateGlassContrast({ ...config, textPolarity: 'dark' });
  return darkEval.worstRatio > lightEval.worstRatio ? 'dark' : 'light';
}

/**
 * Concentric corner radius calculator.
 * Ensures nested rounded rectangles stay optically parallel:
 *   innerRadius = max(0, outerRadius - padding)
 */
export type ConcentricRadii = {
  outerRadius: number;
  padding: number;
  innerPadding: number;
  innerRadius: number;
  chipRadius: number;
  buttonRadius: number;
  isExactConcentric: boolean;
  recommendedMinOuter: number;
  opticalRatio: number;
};

export function computeConcentricRadii(
  outerRadiusInput: number,
  paddingInput: number,
  innerPaddingInput = 12,
): ConcentricRadii {
  const outerRadius = Math.round(
    clamp(outerRadiusInput, STUDIO_BOUNDS.outerRadius.min, STUDIO_BOUNDS.outerRadius.max),
  );
  const padding = Math.round(
    clamp(paddingInput, STUDIO_BOUNDS.padding.min, STUDIO_BOUNDS.padding.max),
  );
  const innerPadding = Math.round(
    clamp(innerPaddingInput, STUDIO_BOUNDS.innerPadding.min, STUDIO_BOUNDS.innerPadding.max),
  );

  const innerRadius = Math.max(0, outerRadius - padding);
  const chipRadius =
    innerRadius > 0
      ? Math.max(4, Math.round(innerRadius * 0.72))
      : Math.max(4, Math.round(outerRadius * 0.35));
  const buttonRadius =
    innerRadius > 0
      ? Math.max(6, Math.round(innerRadius * 0.9))
      : Math.max(6, Math.round(outerRadius * 0.45));

  return {
    outerRadius,
    padding,
    innerPadding,
    innerRadius,
    chipRadius,
    buttonRadius,
    isExactConcentric: outerRadius > padding,
    recommendedMinOuter: padding + 6,
    opticalRatio: outerRadius > 0 ? roundTo(innerRadius / outerRadius, 2) : 0,
  };
}

/**
 * Directional specular light vector from CSS angle (0° = top, 90° = right, 180° = bottom, 270° = left).
 */
export type LightVector = {
  angle: number;
  x: number;
  y: number;
  topBorderAlpha: number;
  rightBorderAlpha: number;
  bottomBorderAlpha: number;
  leftBorderAlpha: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  specularGradient: string;
};

export function computeLightVector(
  angleInput: number,
  borderStrengthInput: number,
  presetRimHighlight = 0.65,
): LightVector {
  const angle = ((Math.round(angleInput) % 360) + 360) % 360;
  const rad = (angle * Math.PI) / 180;
  // Direction the CSS linear-gradient light travels toward (0° = up, 90° = right, 135° = down-right).
  // The specular origin (brightest rim edge) is opposite this travel vector, matching linear-gradient(angle, white 0%, transparent 70%).
  const x = roundTo(Math.sin(rad), 4);
  const y = roundTo(-Math.cos(rad), 4);
  const originX = -x;
  const originY = -y;

  const strength = clamp(
    borderStrengthInput,
    STUDIO_BOUNDS.borderStrength.min,
    STUDIO_BOUNDS.borderStrength.max,
  );
  const sideAlpha = (dot: number) => {
    // Dot with light-origin vector in [-1, 1] maps smoothly from dim back edge (0.28x) to bright lit edge (1.35x)
    const normalized = (dot + 1) / 2;
    return roundTo(clamp(strength * (0.28 + normalized * 1.07), 0.04, 0.95), 3);
  };

  const shadowOffsetX = roundTo(x * 12, 1);
  const shadowOffsetY = roundTo(y * 12 + 12, 1);
  const specAlpha = roundTo(clamp(0.18 + presetRimHighlight * 0.24, 0.1, 0.5), 3);
  const specularGradient = `linear-gradient(${angle}deg, rgba(255, 255, 255, ${specAlpha}) 0%, rgba(255, 255, 255, 0.04) 42%, rgba(255, 255, 255, 0) 70%)`;

  return {
    angle,
    x: roundTo(originX, 4),
    y: roundTo(originY, 4),
    topBorderAlpha: sideAlpha(-originY),
    rightBorderAlpha: sideAlpha(originX),
    bottomBorderAlpha: sideAlpha(originY),
    leftBorderAlpha: sideAlpha(-originX),
    shadowOffsetX,
    shadowOffsetY,
    specularGradient,
  };
}

export type LayerTokens = {
  radii: ConcentricRadii;
  light: LightVector;
  base: {
    background: string;
    backdropFilter: string;
    borderTopColor: string;
    borderRightColor: string;
    borderBottomColor: string;
    borderLeftColor: string;
    borderWidth: number;
    boxShadow: string;
    specularOverlay: string;
    radius: number;
  };
  inner: {
    background: string;
    borderColor: string;
    backdropFilter: string;
    radius: number;
    padding: number;
  };
  elevated: {
    background: string;
    borderColor: string;
    boxShadow: string;
    radius: number;
  };
  ghostBack1: {
    background: string;
    borderColor: string;
    radius: number;
  };
  ghostBack2: {
    background: string;
    borderColor: string;
    radius: number;
  };
};

export function computeLayerTokens(config: GlassStudioConfig): LayerTokens {
  const preset = getDepthPresetById(config.depthPreset);
  const radii = computeConcentricRadii(config.outerRadius, config.padding, config.innerPadding);
  const light = computeLightVector(config.lightAngle, config.borderStrength, preset.rimHighlight);

  const blur = roundTo(clamp(config.blur, STUDIO_BOUNDS.blur.min, STUDIO_BOUNDS.blur.max), 1);
  const saturation = Math.round(
    clamp(config.saturation, STUDIO_BOUNDS.saturation.min, STUDIO_BOUNDS.saturation.max),
  );
  const tintOpacity = clamp(
    config.tintOpacity,
    STUDIO_BOUNDS.tintOpacity.min,
    STUDIO_BOUNDS.tintOpacity.max,
  );
  const borderWidth = roundTo(
    clamp(config.borderWidth, STUDIO_BOUNDS.borderWidth.min, STUDIO_BOUNDS.borderWidth.max),
    1,
  );

  const tintRgb = hexToRgb(config.tintColor);
  const isDarkTint = tintRgb.r * 0.299 + tintRgb.g * 0.587 + tintRgb.b * 0.114 < 120;
  const rimHex = isDarkTint ? '#cbd5e1' : '#ffffff';

  const baseBackground = hexToRgbaString(config.tintColor, tintOpacity);
  const backdropFilter = `blur(${blur}px) saturate(${saturation}%)`;

  const innerAlpha = clamp(tintOpacity + preset.innerLift, 0.08, 0.94);
  const innerBg = isDarkTint
    ? hexToRgbaString('#ffffff', 0.08 + preset.innerLift * 0.35)
    : hexToRgbaString(config.tintColor, innerAlpha);

  const ctaBaseHex = config.textPolarity === 'light' ? '#ffffff' : '#0f172a';
  const ctaAlpha =
    config.textPolarity === 'light'
      ? clamp(0.18 + preset.ctaLift * 0.5, 0.16, 0.44)
      : clamp(0.84 + preset.ctaLift * 0.15, 0.82, 0.96);

  const insetTopAlpha = roundTo(clamp(light.topBorderAlpha * 0.85, 0.08, 0.72), 3);
  const directionalDrop = `${light.shadowOffsetX}px ${light.shadowOffsetY}px ${preset.shadowBlur}px ${preset.shadowSpread}px rgba(2, 6, 23, ${preset.shadowAlpha})`;
  const insetRim = `inset ${roundTo(-light.x * 1.5, 1)}px ${roundTo(-light.y * 1.5, 1)}px 0 rgba(255, 255, 255, ${insetTopAlpha})`;
  const insetGlow = `inset 0 0 24px rgba(255, 255, 255, ${roundTo(clamp(preset.rimHighlight * 0.12, 0.02, 0.14), 3)})`;

  return {
    radii,
    light,
    base: {
      background: baseBackground,
      backdropFilter,
      borderTopColor: hexToRgbaString(rimHex, light.topBorderAlpha),
      borderRightColor: hexToRgbaString(rimHex, light.rightBorderAlpha),
      borderBottomColor: hexToRgbaString(rimHex, light.bottomBorderAlpha),
      borderLeftColor: hexToRgbaString(rimHex, light.leftBorderAlpha),
      borderWidth,
      boxShadow: `${directionalDrop}, ${insetRim}, ${insetGlow}`,
      specularOverlay: light.specularGradient,
      radius: radii.outerRadius,
    },
    inner: {
      background: innerBg,
      borderColor: hexToRgbaString(rimHex, clamp(config.borderStrength * 0.75, 0.06, 0.72)),
      backdropFilter: `blur(${roundTo(blur * 0.65, 1)}px)`,
      radius: radii.innerRadius,
      padding: radii.innerPadding,
    },
    elevated: {
      background: hexToRgbaString(ctaBaseHex, ctaAlpha),
      borderColor: hexToRgbaString(rimHex, clamp(config.borderStrength * 1.15, 0.16, 0.85)),
      boxShadow: `0 10px 24px -10px rgba(2, 6, 23, ${roundTo(clamp(preset.shadowAlpha + 0.12, 0.16, 0.52), 2)}), inset 0 1px 0 rgba(255, 255, 255, 0.45)`,
      radius: radii.buttonRadius,
    },
    ghostBack1: {
      background: hexToRgbaString(config.tintColor, clamp(tintOpacity * 0.72, 0.04, 0.5)),
      borderColor: hexToRgbaString(rimHex, clamp(config.borderStrength * 0.55, 0.06, 0.5)),
      radius: radii.outerRadius,
    },
    ghostBack2: {
      background: hexToRgbaString(config.tintColor, clamp(tintOpacity * 0.46, 0.03, 0.35)),
      borderColor: hexToRgbaString(rimHex, clamp(config.borderStrength * 0.35, 0.04, 0.36)),
      radius: radii.outerRadius,
    },
  };
}

export type TiltResult = {
  rotateX: number;
  rotateY: number;
  glareX: number;
  glareY: number;
  transform: string;
};

/**
 * Computes safe 3D tilt transform from normalized pointer position nx, ny in [-1, 1].
 */
export function computeTiltTransform(
  nx: number,
  ny: number,
  config: Pick<GlassStudioConfig, 'tiltEnabled' | 'tiltMax' | 'perspective'>,
): TiltResult {
  if (!config.tiltEnabled || config.tiltMax <= 0) {
    return {
      rotateX: 0,
      rotateY: 0,
      glareX: 50,
      glareY: 50,
      transform: 'none',
    };
  }
  const safeX = clamp(nx, -1, 1);
  const safeY = clamp(ny, -1, 1);
  const maxTilt = clamp(config.tiltMax, STUDIO_BOUNDS.tiltMax.min, STUDIO_BOUNDS.tiltMax.max);
  const perspective = Math.round(
    clamp(config.perspective, STUDIO_BOUNDS.perspective.min, STUDIO_BOUNDS.perspective.max),
  );

  const rotateX = roundTo(-safeY * maxTilt, 2);
  const rotateY = roundTo(safeX * maxTilt, 2);
  const glareX = roundTo((safeX + 1) * 50, 1);
  const glareY = roundTo((safeY + 1) * 50, 1);

  return {
    rotateX,
    rotateY,
    glareX,
    glareY,
    transform: `perspective(${perspective}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
  };
}

export function buildCssExport(config: GlassStudioConfig): string {
  const tokens = computeLayerTokens(config);
  const contrast = evaluateGlassContrast(config);
  const fallbackAlpha = roundTo(clamp(config.tintOpacity + 0.56, 0.78, 0.96), 2);
  const fallbackBg = hexToRgbaString(config.tintColor, fallbackAlpha);

  const lines: string[] = [
    `:root {`,
    `  --glass-radius-outer: ${tokens.radii.outerRadius}px;`,
    `  --glass-padding: ${tokens.radii.padding}px;`,
    `  --glass-radius-inner: ${tokens.radii.innerRadius}px; /* max(0, ${tokens.radii.outerRadius} - ${tokens.radii.padding}) */`,
    `  --glass-radius-button: ${tokens.radii.buttonRadius}px;`,
    `  --glass-radius-chip: ${tokens.radii.chipRadius}px;`,
    `  --glass-blur: ${config.blur}px;`,
    `  --glass-sat: ${config.saturation}%;`,
    `  --glass-light-angle: ${tokens.light.angle}deg;`,
    `  --glass-text: ${contrast.textColor};`,
    `}`,
    ``,
    `/* Layer 1: Primary glass card (${config.archetype} / ${config.depthPreset}) */`,
    `.glass-card {`,
    `  position: relative;`,
    `  padding: var(--glass-padding);`,
    `  border-radius: var(--glass-radius-outer);`,
    `  color: var(--glass-text);`,
    `  background: ${tokens.base.background};`,
    `  -webkit-backdrop-filter: ${tokens.base.backdropFilter};`,
    `  backdrop-filter: ${tokens.base.backdropFilter};`,
    `  border-style: solid;`,
    `  border-width: ${tokens.base.borderWidth}px;`,
    `  border-top-color: ${tokens.base.borderTopColor};`,
    `  border-right-color: ${tokens.base.borderRightColor};`,
    `  border-bottom-color: ${tokens.base.borderBottomColor};`,
    `  border-left-color: ${tokens.base.borderLeftColor};`,
    `  box-shadow: ${tokens.base.boxShadow};`,
    `  background-image: ${tokens.base.specularOverlay};`,
    `  transform-style: preserve-3d;`,
    `  transition: transform 220ms ease, box-shadow 220ms ease;`,
    `}`,
    ``,
    `/* Layer 2: Nested concentric sub-panel */`,
    `.glass-panel {`,
    `  padding: ${tokens.inner.padding}px;`,
    `  border-radius: var(--glass-radius-inner);`,
    `  background: ${tokens.inner.background};`,
    `  border: 1px solid ${tokens.inner.borderColor};`,
    `  -webkit-backdrop-filter: ${tokens.inner.backdropFilter};`,
    `  backdrop-filter: ${tokens.inner.backdropFilter};`,
    `}`,
    ``,
    `/* Layer 3: Elevated interactive CTA */`,
    `.glass-button {`,
    `  border-radius: var(--glass-radius-button);`,
    `  background: ${tokens.elevated.background};`,
    `  border: 1px solid ${tokens.elevated.borderColor};`,
    `  box-shadow: ${tokens.elevated.boxShadow};`,
    `  color: ${config.textPolarity === 'light' ? '#0f172a' : '#f8fafc'};`,
    `}`,
  ];

  if (config.tiltEnabled && config.tiltMax > 0) {
    lines.push(
      ``,
      `@media (prefers-reduced-motion: no-preference) {`,
      `  .glass-card:hover {`,
      `    transform: perspective(${config.perspective}px) rotateX(${roundTo(config.tiltMax * 0.45, 1)}deg) rotateY(-${roundTo(config.tiltMax * 0.45, 1)}deg);`,
      `  }`,
      `}`,
    );
  }

  if (config.includeFallback) {
    lines.push(
      ``,
      `@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {`,
      `  .glass-card {`,
      `    background: ${fallbackBg};`,
      `  }`,
      `}`,
    );
  }

  return lines.join('\n');
}

export function buildTailwindExport(config: GlassStudioConfig): string {
  const tokens = computeLayerTokens(config);
  const contrast = evaluateGlassContrast(config);
  const alphaPct = Math.round(config.tintOpacity * 100);
  const borderClass =
    config.borderWidth === 0
      ? 'border-0'
      : config.borderWidth === 1
        ? 'border'
        : `border-[${config.borderWidth}px]`;

  const lines: string[] = [
    `<!-- Layer 1: Primary glass card (${config.archetype} / concentric outer ${tokens.radii.outerRadius}px -> inner ${tokens.radii.innerRadius}px) -->`,
    `<article class="relative p-[${tokens.radii.padding}px] rounded-[${tokens.radii.outerRadius}px] ${borderClass} border-white/${Math.round(config.borderStrength * 100)} bg-[${normalizeHex6(config.tintColor)}]/${alphaPct} backdrop-blur-[${config.blur}px] backdrop-saturate-[${config.saturation}%] text-[${contrast.textColor}] shadow-[${tokens.light.shadowOffsetX}px_${tokens.light.shadowOffsetY}px_36px_-8px_rgba(2,6,23,0.3)] transition-transform duration-200">`,
    `  <!-- Layer 2: Nested concentric sub-panel -->`,
    `  <div class="p-[${tokens.inner.padding}px] rounded-[${tokens.radii.innerRadius}px] border border-white/${Math.round(config.borderStrength * 75)} bg-white/${Math.min(95, alphaPct + 10)}">`,
    `    <!-- Card inner anatomy -->`,
    `  </div>`,
    ``,
    `  <!-- Layer 3: Elevated action button -->`,
    `  <button type="button" class="mt-4 w-full rounded-[${tokens.radii.buttonRadius}px] border border-white/50 ${config.textPolarity === 'light' ? 'bg-white/25 text-slate-950' : 'bg-slate-900/90 text-white'} px-4 py-2.5 font-semibold shadow-lg">`,
    `    Action`,
    `  </button>`,
    `</article>`,
  ];

  return lines.join('\n');
}

export function buildReactExport(config: GlassStudioConfig): string {
  const tokens = computeLayerTokens(config);
  const contrast = evaluateGlassContrast(config);

  const lines: string[] = [
    `import type { CSSProperties } from 'react';`,
    ``,
    `const cardStyle: CSSProperties = {`,
    `  padding: ${tokens.radii.padding},`,
    `  borderRadius: ${tokens.radii.outerRadius},`,
    `  color: '${contrast.textColor}',`,
    `  background: '${tokens.base.background}',`,
    `  backgroundImage: '${tokens.base.specularOverlay}',`,
    `  backdropFilter: '${tokens.base.backdropFilter}',`,
    `  WebkitBackdropFilter: '${tokens.base.backdropFilter}',`,
    `  borderStyle: 'solid',`,
    `  borderWidth: ${tokens.base.borderWidth},`,
    `  borderTopColor: '${tokens.base.borderTopColor}',`,
    `  borderRightColor: '${tokens.base.borderRightColor}',`,
    `  borderBottomColor: '${tokens.base.borderBottomColor}',`,
    `  borderLeftColor: '${tokens.base.borderLeftColor}',`,
    `  boxShadow: '${tokens.base.boxShadow}',`,
    `};`,
    ``,
    `const innerPanelStyle: CSSProperties = {`,
    `  padding: ${tokens.inner.padding},`,
    `  borderRadius: ${tokens.radii.innerRadius}, // max(0, ${tokens.radii.outerRadius} - ${tokens.radii.padding})`,
    `  background: '${tokens.inner.background}',`,
    `  border: '1px solid ${tokens.inner.borderColor}',`,
    `};`,
    ``,
    `const ctaStyle: CSSProperties = {`,
    `  borderRadius: ${tokens.radii.buttonRadius},`,
    `  background: '${tokens.elevated.background}',`,
    `  border: '1px solid ${tokens.elevated.borderColor}',`,
    `  boxShadow: '${tokens.elevated.boxShadow}',`,
    `  color: '${config.textPolarity === 'light' ? '#0f172a' : '#f8fafc'}',`,
    `};`,
    ``,
    `export function GlassCard() {`,
    `  return (`,
    `    <article style={cardStyle}>`,
    `      <div style={innerPanelStyle}>Concentric inner layer</div>`,
    `      <button type="button" style={ctaStyle}>Primary action</button>`,
    `    </article>`,
    `  );`,
    `}`,
  ];

  return lines.join('\n');
}

export function buildExportCode(config: GlassStudioConfig, tab: ExportTab): string {
  if (tab === 'tailwind') return buildTailwindExport(config);
  if (tab === 'react') return buildReactExport(config);
  return buildCssExport(config);
}

export function buildStandaloneHtml(config: GlassStudioConfig, titleText = 'Glassmorphism Card'): string {
  const scene = getSceneById(config.sceneId);
  const css = buildCssExport(config);
  const safeTitle = titleText.replace(/[<>&"]/g, (ch) =>
    ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : '&quot;',
  );
  return [
    `<!doctype html>`,
    `<html lang="en">`,
    `<head>`,
    `  <meta charset="utf-8" />`,
    `  <meta name="viewport" content="width=device-width, initial-scale=1" />`,
    `  <title>${safeTitle}</title>`,
    `  <style>`,
    `    * { box-sizing: border-box; }`,
    `    body {`,
    `      margin: 0;`,
    `      min-height: 100vh;`,
    `      display: grid;`,
    `      place-items: center;`,
    `      padding: 24px;`,
    `      font-family: system-ui, -apple-system, sans-serif;`,
    `      background-color: ${scene.backgroundColor};`,
    `      background-image: ${scene.backgroundImage};`,
    `    }`,
    `    .glass-card { width: min(100%, 340px); }`,
    `    .glass-button { width: 100%; padding: 11px 16px; font-weight: 700; cursor: pointer; margin-top: 14px; }`,
    css
      .split('\n')
      .map((line) => '    ' + line)
      .join('\n'),
    `  </style>`,
    `</head>`,
    `<body>`,
    `  <article class="glass-card">`,
    `    <div class="glass-panel">`,
    `      <strong>${safeTitle}</strong>`,
    `      <p style="margin: 8px 0 0; opacity: 0.82;">Concentric radius: outer ${config.outerRadius}px, inner ${Math.max(0, config.outerRadius - config.padding)}px.</p>`,
    `    </div>`,
    `    <button type="button" class="glass-button">Continue</button>`,
    `  </article>`,
    `</body>`,
    `</html>`,
  ].join('\n');
}

export type StudioStats = {
  innerRadius: number;
  worstRatio: number;
  midRatio: number;
  cssBytes: number;
  layerCount: number;
};

export function getUtf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function getStudioStats(config: GlassStudioConfig): StudioStats {
  const radii = computeConcentricRadii(config.outerRadius, config.padding, config.innerPadding);
  const contrast = evaluateGlassContrast(config);
  const css = buildCssExport(config);
  const arch = getArchetypeById(config.archetype);

  return {
    innerRadius: radii.innerRadius,
    worstRatio: contrast.worstRatio,
    midRatio: contrast.midRatio,
    cssBytes: getUtf8ByteLength(css),
    layerCount: arch.defaultLayerCount,
  };
}
