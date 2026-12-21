/**
 * Pure WCAG 2.1 / 2.2 Focus Ring & Button State Audit Engine.
 * Zero React, DOM, fetch, or storage dependencies.
 */

export type RingStyle = 'solid' | 'dashed' | 'double-halo';
export type CheckStatus = 'pass' | 'fail' | 'info';
export type AuditErrorKey =
  | 'errPageBg'
  | 'errButtonBg'
  | 'errButtonText'
  | 'errBorderColor'
  | 'errRingColor'
  | 'errHaloColor'
  | 'errBorderWidth'
  | 'errRingWidth'
  | 'errRingOffset'
  | 'errBorderRadius'
  | 'errPadX'
  | 'errPadY'
  | 'errFontSize'
  | 'errFontWeight';

export type PresetId =
  | 'high-contrast-cobalt'
  | 'emerald-dark-mode'
  | 'brutalist-black-yellow'
  | 'warm-terracotta'
  | 'subtle-slate';

export type ButtonStateId = 'default' | 'hover' | 'focus' | 'active' | 'disabled';

export type RgbColor = {
  r: number;
  g: number;
  b: number;
};

export type HslColor = {
  h: number;
  s: number;
  l: number;
};

export type StyleConfig = {
  pageBg: string;
  buttonBg: string;
  buttonText: string;
  borderColor: string;
  borderWidth: number;
  ringColor: string;
  haloColor: string;
  ringWidth: number;
  ringOffset: number;
  ringStyle: RingStyle;
  borderRadius: number;
  padX: number;
  padY: number;
  fontSize: number;
  fontWeight: number;
};

export type PresetDefinition = {
  id: PresetId;
  expectedPass: boolean;
  config: StyleConfig;
};

export type ContrastCheck = {
  id: 'textVsFill' | 'borderVsPage' | 'ringVsPage' | 'ringVsFill';
  sc: string;
  ratio: number;
  required: number;
  aaaThreshold?: number;
  passesAaa?: boolean;
  status: CheckStatus;
  foreground: string;
  background: string;
  suggestion: string | null;
  noteKey?: 'largeTextActive' | 'normalTextActive' | 'borderZeroFallback' | 'offsetSeparated' | 'doubleHaloTouch';
};

export type AreaCheck = {
  componentWidth: number;
  componentHeight: number;
  componentPerimeter: number;
  minRequiredArea: number;
  actualArea: number;
  effectiveArea: number;
  dashFactor: number;
  areaRatio: number;
  passesThickness: boolean;
  passesArea: boolean;
  status: CheckStatus;
};

export type StateDeltaCheck = {
  hoverBg: string;
  hoverTextRatio: number;
  hoverDeltaRatio: number;
  hoverDeltaLuminance: number;
  hoverPasses: boolean;
  activeBg: string;
  activeTextRatio: number;
  disabledBgComposited: string;
  disabledTextComposited: string;
  disabledVsDefaultRatio: number;
  disabledTextRatio: number;
  disabledDistinguishable: boolean;
};

export type BackdropId = 'white' | 'light-gray' | 'dark-slate' | 'true-black';

export type BackdropResult = {
  id: BackdropId;
  surfaceHex: string;
  ringRatio: number;
  haloRatio: number | null;
  effectiveRatio: number;
  passes: boolean;
  passesRingAlone: boolean;
};

export type AuditSummary = {
  textVsFill: ContrastCheck;
  borderVsPage: ContrastCheck;
  ringVsPage: ContrastCheck;
  ringVsFill: ContrastCheck;
  area: AreaCheck;
  states: StateDeltaCheck;
  backdrops: BackdropResult[];
  isLargeText: boolean;
  passedCoreCount: number;
  totalCoreCount: number;
  overallPass: boolean;
  wcagAaTextPass: boolean;
  wcagAaaTextPass: boolean;
  wcag2413Pass: boolean;
  failingBackdropCount: number;
  suggestions: {
    buttonText: string | null;
    borderColor: string | null;
    ringColor: string | null;
  };
};

export const BOUNDS = {
  minBorderWidth: 0,
  maxBorderWidth: 6,
  minRingWidth: 1,
  maxRingWidth: 6,
  minRingOffset: -2,
  maxRingOffset: 8,
  minBorderRadius: 0,
  maxBorderRadius: 32,
  minPadX: 8,
  maxPadX: 48,
  minPadY: 4,
  maxPadY: 28,
  minFontSize: 12,
  maxFontSize: 28,
  minFontWeight: 400,
  maxFontWeight: 800,
} as const;

export const RING_STYLES: readonly RingStyle[] = ['solid', 'dashed', 'double-halo'];

export const BACKDROPS: readonly { id: BackdropId; hex: string }[] = [
  { id: 'white', hex: '#FFFFFF' },
  { id: 'light-gray', hex: '#F1F5F9' },
  { id: 'dark-slate', hex: '#1E293B' },
  { id: 'true-black', hex: '#000000' },
];

export const PRESET_ORDER: readonly PresetId[] = [
  'high-contrast-cobalt',
  'emerald-dark-mode',
  'brutalist-black-yellow',
  'warm-terracotta',
  'subtle-slate',
];

export const PRESETS: Readonly<Record<PresetId, PresetDefinition>> = {
  'high-contrast-cobalt': {
    id: 'high-contrast-cobalt',
    expectedPass: true,
    config: {
      pageBg: '#F8FAFC',
      buttonBg: '#1D4ED8',
      buttonText: '#FFFFFF',
      borderColor: '#1E3A8A',
      borderWidth: 1,
      ringColor: '#0F172A',
      haloColor: '#FFFFFF',
      ringWidth: 3,
      ringOffset: 2,
      ringStyle: 'solid',
      borderRadius: 8,
      padX: 20,
      padY: 11,
      fontSize: 15,
      fontWeight: 600,
    },
  },
  'emerald-dark-mode': {
    id: 'emerald-dark-mode',
    expectedPass: true,
    config: {
      pageBg: '#0F172A',
      buttonBg: '#047857',
      buttonText: '#FFFFFF',
      borderColor: '#34D399',
      borderWidth: 1,
      ringColor: '#34D399',
      haloColor: '#0F172A',
      ringWidth: 3,
      ringOffset: 2,
      ringStyle: 'double-halo',
      borderRadius: 10,
      padX: 22,
      padY: 12,
      fontSize: 15,
      fontWeight: 600,
    },
  },
  'brutalist-black-yellow': {
    id: 'brutalist-black-yellow',
    expectedPass: true,
    config: {
      pageBg: '#FEF9C3',
      buttonBg: '#111827',
      buttonText: '#FDE047',
      borderColor: '#000000',
      borderWidth: 2,
      ringColor: '#000000',
      haloColor: '#FFFFFF',
      ringWidth: 4,
      ringOffset: 3,
      ringStyle: 'solid',
      borderRadius: 2,
      padX: 24,
      padY: 12,
      fontSize: 16,
      fontWeight: 700,
    },
  },
  'warm-terracotta': {
    id: 'warm-terracotta',
    expectedPass: false,
    config: {
      pageBg: '#FFF7ED',
      buttonBg: '#EA580C',
      buttonText: '#FFFFFF',
      borderColor: '#FB923C',
      borderWidth: 1,
      ringColor: '#FDBA74',
      haloColor: '#FFFFFF',
      ringWidth: 1,
      ringOffset: 0,
      ringStyle: 'dashed',
      borderRadius: 12,
      padX: 18,
      padY: 10,
      fontSize: 14,
      fontWeight: 500,
    },
  },
  'subtle-slate': {
    id: 'subtle-slate',
    expectedPass: false,
    config: {
      pageBg: '#FFFFFF',
      buttonBg: '#E2E8F0',
      buttonText: '#64748B',
      borderColor: '#CBD5E1',
      borderWidth: 1,
      ringColor: '#CBD5E1',
      haloColor: '#FFFFFF',
      ringWidth: 2,
      ringOffset: 1,
      ringStyle: 'solid',
      borderRadius: 6,
      padX: 16,
      padY: 9,
      fontSize: 14,
      fontWeight: 500,
    },
  },
};

export const DEFAULT_CONFIG: StyleConfig = { ...PRESETS['high-contrast-cobalt'].config };

const HEX_PATTERN = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function normalizeHex(input: string): string | null {
  const trimmed = input.trim();
  const match = HEX_PATTERN.exec(trimmed);
  if (!match) return null;
  let hex = match[1].toUpperCase();
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  return '#' + hex;
}

export function isValidHex(input: string): boolean {
  return normalizeHex(input) !== null;
}

export function hexToRgb(hex: string): RgbColor {
  const norm = normalizeHex(hex);
  if (!norm) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  const value = parseInt(norm.slice(1), 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toPair = (n: number) => clampByte(n).toString(16).padStart(2, '0').toUpperCase();
  return `#${toPair(r)}${toPair(g)}${toPair(b)}`;
}

export function rgbToHsl({ r, g, b }: RgbColor): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;

  if (d === 0) {
    return { h: 0, s: 0, l };
  }

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  h /= 6;
  return { h: h * 360, s, l };
}

function hueToChannel(p: number, q: number, t: number): number {
  let wrapped = t;
  if (wrapped < 0) wrapped += 1;
  if (wrapped > 1) wrapped -= 1;
  if (wrapped < 1 / 6) return p + (q - p) * 6 * wrapped;
  if (wrapped < 1 / 2) return q;
  if (wrapped < 2 / 3) return p + (q - p) * (2 / 3 - wrapped) * 6;
  return p;
}

export function hslToRgb({ h, s, l }: HslColor): RgbColor {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s === 0) {
    const v = clampByte(l * 255);
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: clampByte(hueToChannel(p, q, hn + 1 / 3) * 255),
    g: clampByte(hueToChannel(p, q, hn) * 255),
    b: clampByte(hueToChannel(p, q, hn - 1 / 3) * 255),
  };
}

/**
 * WCAG 2.1 / 2.2 relative luminance (sRGB IEC 61966-2-1 threshold 0.04045).
 */
export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const lin = (channel: number): number => {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * WCAG 2.x contrast ratio between two hex colors (1.00 to 21.00).
 */
export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Alpha-composite a foreground hex color at opacity alpha in [0, 1] over a background hex.
 */
export function compositeOver(fgHex: string, bgHex: string, alpha: number): string {
  const a = Math.max(0, Math.min(1, alpha));
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  return rgbToHex({
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
  });
}

/**
 * Shift a color's HSL lightness deterministically for hover/active preview states.
 */
export function shiftLightness(hex: string, deltaL: number): string {
  const hsl = rgbToHsl(hexToRgb(hex));
  const nextL = Math.max(0.03, Math.min(0.97, hsl.l + deltaL));
  return rgbToHex(hslToRgb({ h: hsl.h, s: hsl.s, l: nextL }));
}

export function deriveHoverColor(buttonBg: string): string {
  const lum = relativeLuminance(buttonBg);
  return lum > 0.35 ? shiftLightness(buttonBg, -0.09) : shiftLightness(buttonBg, 0.09);
}

export function deriveActiveColor(buttonBg: string): string {
  const lum = relativeLuminance(buttonBg);
  return lum > 0.35 ? shiftLightness(buttonBg, -0.16) : shiftLightness(buttonBg, 0.16);
}

/**
 * Binary-search nearest compliant color preserving hue (and saturation where possible).
 * Returns null if foreground already meets minRatio against all provided backgrounds.
 */
export function suggestCompliantColor(
  fgHex: string,
  backgrounds: string | readonly string[],
  minRatio: number,
): string | null {
  const bgs = typeof backgrounds === 'string' ? [backgrounds] : backgrounds;
  const normFg = normalizeHex(fgHex);
  if (!normFg || bgs.length === 0) return null;

  const passesAll = (candidate: string) =>
    bgs.every((bg) => contrastRatio(candidate, bg) >= minRatio);

  if (passesAll(normFg)) return null;

  const baseHsl = rgbToHsl(hexToRgb(normFg));

  const searchDirection = (targetLightness: number): { hex: string; distance: number } | null => {
    const startHex = rgbToHex(hslToRgb({ h: baseHsl.h, s: baseHsl.s, l: targetLightness }));
    if (!passesAll(startHex)) return null;

    let lo = Math.min(baseHsl.l, targetLightness);
    let hi = Math.max(baseHsl.l, targetLightness);
    let best = startHex;

    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      const cand = rgbToHex(hslToRgb({ h: baseHsl.h, s: baseHsl.s, l: mid }));
      if (passesAll(cand)) {
        best = cand;
        if (targetLightness < baseHsl.l) {
          lo = mid;
        } else {
          hi = mid;
        }
      } else if (targetLightness < baseHsl.l) {
        hi = mid;
      } else {
        lo = mid;
      }
    }

    const bestL = rgbToHsl(hexToRgb(best)).l;
    return { hex: best, distance: Math.abs(bestL - baseHsl.l) };
  };

  const darker = searchDirection(0);
  const lighter = searchDirection(1);

  if (darker && lighter) {
    return darker.distance <= lighter.distance ? darker.hex : lighter.hex;
  }
  if (darker) return darker.hex;
  if (lighter) return lighter.hex;

  // Fallback to pure black or white if hue saturation prevents reaching minRatio
  const blackMin = Math.min(...bgs.map((bg) => contrastRatio('#000000', bg)));
  const whiteMin = Math.min(...bgs.map((bg) => contrastRatio('#FFFFFF', bg)));
  if (blackMin >= minRatio || blackMin >= whiteMin) {
    return '#000000';
  }
  return '#FFFFFF';
}

export function isLargeText(fontSize: number, fontWeight: number): boolean {
  return fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
}

export function roundedRectPerimeter(width: number, height: number, radius: number): number {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  return 2 * (width + height) - (8 - 2 * Math.PI) * r;
}

export function roundedRectArea(width: number, height: number, radius: number): number {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  return width * height - (4 - Math.PI) * r * r;
}

export function validateConfig(config: StyleConfig): AuditErrorKey[] {
  const errors: AuditErrorKey[] = [];
  if (!isValidHex(config.pageBg)) errors.push('errPageBg');
  if (!isValidHex(config.buttonBg)) errors.push('errButtonBg');
  if (!isValidHex(config.buttonText)) errors.push('errButtonText');
  if (!isValidHex(config.borderColor)) errors.push('errBorderColor');
  if (!isValidHex(config.ringColor)) errors.push('errRingColor');
  if (!isValidHex(config.haloColor)) errors.push('errHaloColor');

  const checkRange = (val: number, min: number, max: number, key: AuditErrorKey) => {
    if (!Number.isFinite(val) || val < min || val > max) errors.push(key);
  };

  checkRange(config.borderWidth, BOUNDS.minBorderWidth, BOUNDS.maxBorderWidth, 'errBorderWidth');
  checkRange(config.ringWidth, BOUNDS.minRingWidth, BOUNDS.maxRingWidth, 'errRingWidth');
  checkRange(config.ringOffset, BOUNDS.minRingOffset, BOUNDS.maxRingOffset, 'errRingOffset');
  checkRange(config.borderRadius, BOUNDS.minBorderRadius, BOUNDS.maxBorderRadius, 'errBorderRadius');
  checkRange(config.padX, BOUNDS.minPadX, BOUNDS.maxPadX, 'errPadX');
  checkRange(config.padY, BOUNDS.minPadY, BOUNDS.maxPadY, 'errPadY');
  checkRange(config.fontSize, BOUNDS.minFontSize, BOUNDS.maxFontSize, 'errFontSize');
  checkRange(config.fontWeight, BOUNDS.minFontWeight, BOUNDS.maxFontWeight, 'errFontWeight');
  return errors;
}

export function computeAreaCheck(config: StyleConfig): AreaCheck {
  // Representative button dimensions ("Save changes" ~ 6.2em glyph run)
  const componentWidth = Math.round(config.padX * 2 + config.fontSize * 6.2 + config.borderWidth * 2);
  const componentHeight = Math.round(config.padY * 2 + config.fontSize * 1.25 + config.borderWidth * 2);
  const r = Math.min(config.borderRadius, componentWidth / 2, componentHeight / 2);

  const componentPerimeter = roundedRectPerimeter(componentWidth, componentHeight, r);
  const minRequiredArea = 2 * componentPerimeter;

  const innerOffset = config.ringOffset;
  const innerW = Math.max(4, componentWidth + 2 * innerOffset);
  const innerH = Math.max(4, componentHeight + 2 * innerOffset);
  const innerR = Math.max(0, Math.min(r + innerOffset, innerW / 2, innerH / 2));

  const outerW = innerW + 2 * config.ringWidth;
  const outerH = innerH + 2 * config.ringWidth;
  const outerR = Math.max(0, Math.min(innerR + config.ringWidth, outerW / 2, outerH / 2));

  const actualArea = Math.max(
    0,
    roundedRectArea(outerW, outerH, outerR) - roundedRectArea(innerW, innerH, innerR),
  );

  // Dashed outlines render roughly 50% lit pixels along the perimeter
  const dashFactor = config.ringStyle === 'dashed' ? 0.5 : 1;
  const effectiveArea = actualArea * dashFactor;
  const areaRatio = minRequiredArea > 0 ? effectiveArea / minRequiredArea : 0;
  const passesThickness = config.ringWidth >= 2;
  const passesArea = areaRatio >= 1;

  return {
    componentWidth,
    componentHeight,
    componentPerimeter,
    minRequiredArea,
    actualArea,
    effectiveArea,
    dashFactor,
    areaRatio,
    passesThickness,
    passesArea,
    status: passesArea ? 'pass' : 'fail',
  };
}

export function auditStyle(config: StyleConfig): AuditSummary {
  const pageBg = normalizeHex(config.pageBg)!;
  const buttonBg = normalizeHex(config.buttonBg)!;
  const buttonText = normalizeHex(config.buttonText)!;
  const borderColor = normalizeHex(config.borderColor)!;
  const ringColor = normalizeHex(config.ringColor)!;
  const haloColor = normalizeHex(config.haloColor)!;

  const largeText = isLargeText(config.fontSize, config.fontWeight);
  const textAaThreshold = largeText ? 3.0 : 4.5;
  const textAaaThreshold = largeText ? 4.5 : 7.0;

  // 1. Text vs Button Fill (SC 1.4.3)
  const textRatio = contrastRatio(buttonText, buttonBg);
  const textSuggestion = suggestCompliantColor(buttonText, buttonBg, textAaThreshold);
  const textVsFill: ContrastCheck = {
    id: 'textVsFill',
    sc: '1.4.3',
    ratio: textRatio,
    required: textAaThreshold,
    aaaThreshold: textAaaThreshold,
    passesAaa: textRatio >= textAaaThreshold,
    status: textRatio >= textAaThreshold ? 'pass' : 'fail',
    foreground: buttonText,
    background: buttonBg,
    suggestion: textSuggestion,
    noteKey: largeText ? 'largeTextActive' : 'normalTextActive',
  };

  // 2. Button Border vs Page Bg (SC 1.4.11)
  const hasBorder = config.borderWidth > 0;
  const borderFg = hasBorder ? borderColor : buttonBg;
  const borderRatio = contrastRatio(borderFg, pageBg);
  const borderSuggestion = hasBorder ? suggestCompliantColor(borderColor, pageBg, 3.0) : null;
  const borderVsPage: ContrastCheck = {
    id: 'borderVsPage',
    sc: '1.4.11',
    ratio: borderRatio,
    required: 3.0,
    status: borderRatio >= 3.0 ? 'pass' : 'fail',
    foreground: borderFg,
    background: pageBg,
    suggestion: borderSuggestion,
    noteKey: hasBorder ? undefined : 'borderZeroFallback',
  };

  // 3. Focus Ring vs Page Bg (SC 1.4.11 / SC 2.4.13)
  const ringPageRatio = contrastRatio(ringColor, pageBg);
  const ringTouchesFill = config.ringOffset <= 0;
  const ringSuggestionBgs = ringTouchesFill ? [pageBg, buttonBg] : [pageBg];
  const ringSuggestion = suggestCompliantColor(ringColor, ringSuggestionBgs, 3.0);
  const ringVsPage: ContrastCheck = {
    id: 'ringVsPage',
    sc: '1.4.11 / 2.4.13',
    ratio: ringPageRatio,
    required: 3.0,
    status: ringPageRatio >= 3.0 ? 'pass' : 'fail',
    foreground: ringColor,
    background: pageBg,
    suggestion: ringSuggestion,
  };

  // 4. Focus Ring vs Button Fill (SC 2.4.13 adjacent/inset touch)
  const ringFillRatio = contrastRatio(ringColor, buttonBg);
  const requiresFillContrast = ringTouchesFill;
  const ringVsFillStatus: CheckStatus = requiresFillContrast
    ? ringFillRatio >= 3.0
      ? 'pass'
      : 'fail'
    : 'info';
  const ringVsFill: ContrastCheck = {
    id: 'ringVsFill',
    sc: '2.4.13',
    ratio: ringFillRatio,
    required: 3.0,
    status: ringVsFillStatus,
    foreground: ringColor,
    background: buttonBg,
    suggestion: requiresFillContrast ? suggestCompliantColor(ringColor, [pageBg, buttonBg], 3.0) : null,
    noteKey:
      config.ringStyle === 'double-halo' && !requiresFillContrast
        ? 'doubleHaloTouch'
        : !requiresFillContrast
          ? 'offsetSeparated'
          : undefined,
  };

  // 5. Focus Indicator Area (SC 2.4.13)
  const area = computeAreaCheck(config);

  // 6. Hover / Active / Disabled State Checks
  const hoverBg = deriveHoverColor(buttonBg);
  const activeBg = deriveActiveColor(buttonBg);
  const hoverTextRatio = contrastRatio(buttonText, hoverBg);
  const hoverDeltaRatio = contrastRatio(hoverBg, buttonBg);
  const hoverDeltaLuminance = Math.abs(relativeLuminance(hoverBg) - relativeLuminance(buttonBg));
  const hoverPasses = hoverDeltaLuminance >= 0.03 || hoverDeltaRatio >= 1.15;

  const disabledOpacity = 0.45;
  const disabledBgComposited = compositeOver(buttonBg, pageBg, disabledOpacity);
  const disabledTextComposited = compositeOver(buttonText, disabledBgComposited, 0.72);
  const disabledVsDefaultRatio = contrastRatio(disabledBgComposited, buttonBg);
  const disabledTextRatio = contrastRatio(disabledTextComposited, disabledBgComposited);
  const disabledDistinguishable = disabledVsDefaultRatio >= 1.25;

  const states: StateDeltaCheck = {
    hoverBg,
    hoverTextRatio,
    hoverDeltaRatio,
    hoverDeltaLuminance,
    hoverPasses,
    activeBg,
    activeTextRatio: contrastRatio(buttonText, activeBg),
    disabledBgComposited,
    disabledTextComposited,
    disabledVsDefaultRatio,
    disabledTextRatio,
    disabledDistinguishable,
  };

  // 7. Dual-Surface Backdrop Checker
  const backdrops: BackdropResult[] = BACKDROPS.map((b) => {
    const rawRing = contrastRatio(ringColor, b.hex);
    const halo = config.ringStyle === 'double-halo' ? contrastRatio(haloColor, b.hex) : null;
    const effective = halo !== null ? Math.max(rawRing, halo) : rawRing;
    return {
      id: b.id,
      surfaceHex: b.hex,
      ringRatio: rawRing,
      haloRatio: halo,
      effectiveRatio: effective,
      passes: effective >= 3.0,
      passesRingAlone: rawRing >= 3.0,
    };
  });

  const coreChecks: CheckStatus[] = [
    textVsFill.status,
    borderVsPage.status,
    ringVsPage.status,
    area.status,
    ...(requiresFillContrast ? [ringVsFill.status] : []),
  ];
  const passedCoreCount = coreChecks.filter((s) => s === 'pass').length;
  const totalCoreCount = coreChecks.length;
  const wcagAaTextPass = textVsFill.status === 'pass';
  const wcagAaaTextPass = Boolean(textVsFill.passesAaa);
  const wcag2413Pass =
    ringVsPage.status === 'pass' &&
    area.passesArea &&
    (!requiresFillContrast || ringVsFill.status === 'pass');

  return {
    textVsFill,
    borderVsPage,
    ringVsPage,
    ringVsFill,
    area,
    states,
    backdrops,
    isLargeText: largeText,
    passedCoreCount,
    totalCoreCount,
    overallPass: passedCoreCount === totalCoreCount,
    wcagAaTextPass,
    wcagAaaTextPass,
    wcag2413Pass,
    failingBackdropCount: backdrops.filter((b) => !b.passes).length,
    suggestions: {
      buttonText: textVsFill.suggestion,
      borderColor: borderVsPage.suggestion,
      ringColor: ringVsPage.suggestion ?? (requiresFillContrast ? ringVsFill.suggestion : null),
    },
  };
}

export function buildCssSnippet(config: StyleConfig, audit: AuditSummary): string {
  const pageBg = normalizeHex(config.pageBg) ?? config.pageBg;
  const buttonBg = normalizeHex(config.buttonBg) ?? config.buttonBg;
  const buttonText = normalizeHex(config.buttonText) ?? config.buttonText;
  const borderColor = normalizeHex(config.borderColor) ?? config.borderColor;
  const ringColor = normalizeHex(config.ringColor) ?? config.ringColor;
  const haloColor = normalizeHex(config.haloColor) ?? config.haloColor;

  const focusLines: string[] = [];
  if (config.ringStyle === 'double-halo') {
    const innerSpread = Math.max(2, config.ringOffset > 0 ? config.ringOffset : 2);
    focusLines.push('  outline: none;');
    focusLines.push(
      `  box-shadow: 0 0 0 ${innerSpread}px ${haloColor}, 0 0 0 ${innerSpread + config.ringWidth}px ${ringColor};`,
    );
  } else {
    const outlineStyle = config.ringStyle === 'dashed' ? 'dashed' : 'solid';
    focusLines.push(`  outline: ${config.ringWidth}px ${outlineStyle} ${ringColor};`);
    focusLines.push(`  outline-offset: ${config.ringOffset}px;`);
  }

  return [
    '.btn-tested {',
    `  background-color: ${buttonBg};`,
    `  color: ${buttonText};`,
    `  border: ${config.borderWidth}px solid ${config.borderWidth > 0 ? borderColor : 'transparent'};`,
    `  border-radius: ${config.borderRadius}px;`,
    `  padding: ${config.padY}px ${config.padX}px;`,
    `  font-size: ${config.fontSize}px;`,
    `  font-weight: ${config.fontWeight};`,
    '  line-height: 1.25;',
    '  cursor: pointer;',
    '  transition: background-color 140ms ease, transform 80ms ease;',
    '}',
    '',
    `/* Page surface reference: ${pageBg} */`,
    '.btn-tested:hover:not(:disabled) {',
    `  background-color: ${audit.states.hoverBg};`,
    '}',
    '',
    '.btn-tested:focus-visible {',
    ...focusLines,
    '}',
    '',
    '.btn-tested:active:not(:disabled) {',
    `  background-color: ${audit.states.activeBg};`,
    '  transform: translateY(1px);',
    '}',
    '',
    '.btn-tested:disabled {',
    '  opacity: 0.45;',
    '  cursor: not-allowed;',
    '}',
  ].join('\n');
}

export function buildAuditReportJson(config: StyleConfig, audit: AuditSummary): string {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const payload = {
    standard: 'WCAG 2.1 / 2.2',
    config,
    overallPass: audit.overallPass,
    score: `${audit.passedCoreCount}/${audit.totalCoreCount}`,
    wcagAaTextPass: audit.wcagAaTextPass,
    wcagAaaTextPass: audit.wcagAaaTextPass,
    wcag2413Pass: audit.wcag2413Pass,
    checks: {
      textVsFill: {
        sc: audit.textVsFill.sc,
        ratio: round2(audit.textVsFill.ratio),
        required: audit.textVsFill.required,
        aaaThreshold: audit.textVsFill.aaaThreshold,
        passesAaa: audit.textVsFill.passesAaa,
        status: audit.textVsFill.status,
        suggestion: audit.textVsFill.suggestion,
      },
      borderVsPage: {
        sc: audit.borderVsPage.sc,
        ratio: round2(audit.borderVsPage.ratio),
        required: audit.borderVsPage.required,
        status: audit.borderVsPage.status,
        suggestion: audit.borderVsPage.suggestion,
      },
      ringVsPage: {
        sc: audit.ringVsPage.sc,
        ratio: round2(audit.ringVsPage.ratio),
        required: audit.ringVsPage.required,
        status: audit.ringVsPage.status,
        suggestion: audit.ringVsPage.suggestion,
      },
      ringVsFill: {
        sc: audit.ringVsFill.sc,
        ratio: round2(audit.ringVsFill.ratio),
        required: audit.ringVsFill.required,
        status: audit.ringVsFill.status,
        suggestion: audit.ringVsFill.suggestion,
      },
    },
    focusArea2413: {
      componentWidth: audit.area.componentWidth,
      componentHeight: audit.area.componentHeight,
      componentPerimeterPx: round2(audit.area.componentPerimeter),
      minRequiredAreaPx2: round2(audit.area.minRequiredArea),
      effectiveAreaPx2: round2(audit.area.effectiveArea),
      dashFactor: audit.area.dashFactor,
      areaRatio: round2(audit.area.areaRatio),
      passesThickness2px: audit.area.passesThickness,
      passesArea: audit.area.passesArea,
    },
    states: {
      hoverBg: audit.states.hoverBg,
      hoverTextRatio: round2(audit.states.hoverTextRatio),
      hoverDeltaRatio: round2(audit.states.hoverDeltaRatio),
      hoverPasses: audit.states.hoverPasses,
      activeBg: audit.states.activeBg,
      activeTextRatio: round2(audit.states.activeTextRatio),
      disabledBgComposited: audit.states.disabledBgComposited,
      disabledVsDefaultRatio: round2(audit.states.disabledVsDefaultRatio),
      disabledDistinguishable: audit.states.disabledDistinguishable,
    },
    backdrops: audit.backdrops.map((b) => ({
      id: b.id,
      surfaceHex: b.surfaceHex,
      ringRatio: round2(b.ringRatio),
      haloRatio: b.haloRatio !== null ? round2(b.haloRatio) : null,
      effectiveRatio: round2(b.effectiveRatio),
      passes: b.passes,
    })),
    suggestions: audit.suggestions,
  };
  return JSON.stringify(payload, null, 2);
}
