export type PatternId =
  | 'diagonal-stripes'
  | 'orthogonal-stripes'
  | 'barber-double-stripe'
  | 'cross-hatch'
  | 'blueprint-grid'
  | 'dot-matrix'
  | 'polka-dots'
  | 'checkerboard'
  | 'zigzag-chevron'
  | 'diamond-argyle'
  | 'isometric-cubes'
  | 'paper-linen';

export type PaletteId =
  | 'blueprint'
  | 'kraft-paper'
  | 'matcha'
  | 'caution-tape'
  | 'minimal-gray'
  | 'terracotta'
  | 'midnight'
  | 'nordic-linen'
  | 'mint-grid'
  | 'editorial-cream';

export type ExportTab = 'css' | 'svg-data-uri' | 'svg' | 'tailwind';
export type PreviewMode = 'surface' | 'card' | 'overlay';
export type OverlayInkMode = 'auto' | 'dark' | 'light';

export type PatternPalette = {
  id: PaletteId;
  primaryColor: string;
  secondaryColor: string;
  baseColor: string;
};

export type PatternConfig = {
  patternId: PatternId;
  angle: number;
  strokeWidth: number;
  tileSize: number;
  opacity: number;
  primaryColor: string;
  secondaryColor: string;
  baseColor: string;
  useSecondary: boolean;
  className: string;
};

export type ConfigErrors = {
  className?: string;
  primaryColor?: string;
  secondaryColor?: string;
  baseColor?: string;
  angle?: string;
  strokeWidth?: string;
  tileSize?: string;
  opacity?: string;
};

export type WcagGrade = 'AAA' | 'AA' | 'AA Large' | 'Fail';

export type ContrastReport = {
  averageHex: string;
  darkInkHex: string;
  lightInkHex: string;
  darkRatio: number;
  lightRatio: number;
  bestInkHex: string;
  bestInkTone: 'dark' | 'light';
  bestRatio: number;
  grade: WcagGrade;
  darkGrade: WcagGrade;
  lightGrade: WcagGrade;
};

export type CssPreviewStyle = {
  backgroundColor: string;
  backgroundImage: string;
  backgroundSize?: string;
  backgroundPosition?: string;
};

export type TileSize = {
  width: number;
  height: number;
};

export type ByteMetrics = {
  bytes: number;
  gzipBytes: number;
};

export type PatternOutput = {
  safeClassName: string;
  tile: TileSize;
  previewStyle: CssPreviewStyle;
  css: string;
  svgDataUri: string;
  svgDataUriCss: string;
  svg: string;
  tailwind: string;
  contrast: ContrastReport;
  metrics: {
    css: ByteMetrics;
    svgDataUriCss: ByteMetrics;
    svg: ByteMetrics;
    tailwind: ByteMetrics;
  };
};

export const BOUNDS = {
  angleMin: 0,
  angleMax: 180,
  strokeMin: 1,
  strokeMax: 40,
  tileMin: 8,
  tileMax: 120,
  opacityMin: 5,
  opacityMax: 100,
  classNameMaxLen: 36,
} as const;

export const QUICK_ANGLES = [0, 45, 90, 135] as const;

export const PATTERN_IDS: readonly PatternId[] = [
  'diagonal-stripes',
  'orthogonal-stripes',
  'barber-double-stripe',
  'cross-hatch',
  'blueprint-grid',
  'dot-matrix',
  'polka-dots',
  'checkerboard',
  'zigzag-chevron',
  'diamond-argyle',
  'isometric-cubes',
  'paper-linen',
] as const;

export const CURATED_PALETTES: readonly PatternPalette[] = [
  {
    id: 'blueprint',
    primaryColor: '#38bdf8',
    secondaryColor: '#1d4ed8',
    baseColor: '#0c2340',
  },
  {
    id: 'kraft-paper',
    primaryColor: '#8c6239',
    secondaryColor: '#b08968',
    baseColor: '#e6d5b8',
  },
  {
    id: 'matcha',
    primaryColor: '#4a6b4e',
    secondaryColor: '#8ca986',
    baseColor: '#eef3ea',
  },
  {
    id: 'caution-tape',
    primaryColor: '#18181b',
    secondaryColor: '#d97706',
    baseColor: '#facc15',
  },
  {
    id: 'minimal-gray',
    primaryColor: '#64748b',
    secondaryColor: '#cbd5e1',
    baseColor: '#f8fafc',
  },
  {
    id: 'terracotta',
    primaryColor: '#c2593f',
    secondaryColor: '#e08b6f',
    baseColor: '#fbf1ec',
  },
  {
    id: 'midnight',
    primaryColor: '#6366f1',
    secondaryColor: '#334155',
    baseColor: '#0f172a',
  },
  {
    id: 'nordic-linen',
    primaryColor: '#64748b',
    secondaryColor: '#a8a29e',
    baseColor: '#f5f4f0',
  },
  {
    id: 'mint-grid',
    primaryColor: '#0f766e',
    secondaryColor: '#5eead4',
    baseColor: '#f0fdfa',
  },
  {
    id: 'editorial-cream',
    primaryColor: '#292524',
    secondaryColor: '#a89a85',
    baseColor: '#faf6ef',
  },
] as const;

export const DEFAULT_CONFIG: PatternConfig = {
  patternId: 'diagonal-stripes',
  angle: 45,
  strokeWidth: 4,
  tileSize: 24,
  opacity: 40,
  primaryColor: '#0f766e',
  secondaryColor: '#5eead4',
  baseColor: '#f0fdfa',
  useSecondary: true,
  className: 'bg-pattern',
};

const HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const CLASS_NAME_RE = /^[a-z][a-z0-9_-]{0,35}$/;

export function createDefaultConfig(): PatternConfig {
  return { ...DEFAULT_CONFIG };
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function roundNum(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function fmt(value: number, digits = 2): string {
  const r = roundNum(value, digits);
  return Object.is(r, -0) ? '0' : String(r);
}

export function isValidHexColor(value: string): boolean {
  return HEX_RE.test(value.trim());
}

export function normalizeHex6(value: string, fallback = '#000000'): string {
  const trimmed = value.trim().toLowerCase();
  if (!HEX_RE.test(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return trimmed;
}

export function isValidClassName(value: string): boolean {
  return CLASS_NAME_RE.test(value.trim());
}

export function sanitizeClassName(value: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^[^a-z]+/, '')
    .slice(0, BOUNDS.classNameMaxLen);
  return cleaned || 'bg-pattern';
}

export function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHex6(hex, '#000000');
  const r = Number.parseInt(norm.slice(1, 3), 16);
  const g = Number.parseInt(norm.slice(3, 5), 16);
  const b = Number.parseInt(norm.slice(5, 7), 16);
  return [r, g, b];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) =>
    Math.round(clamp(v, 0, 255))
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

export function invertHexColor(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(255 - r, 255 - g, 255 - b);
}

export function swapPatternColors(config: PatternConfig): PatternConfig {
  return {
    ...config,
    primaryColor: config.secondaryColor,
    secondaryColor: config.primaryColor,
  };
}

export function invertPatternColors(config: PatternConfig): PatternConfig {
  return {
    ...config,
    primaryColor: invertHexColor(config.primaryColor),
    secondaryColor: invertHexColor(config.secondaryColor),
    baseColor: invertHexColor(config.baseColor),
  };
}

export function formatRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  const a = roundNum(clamp(alpha, 0, 1), 3);
  if (a >= 1) return normalizeHex6(hex);
  return `rgba(${r}, ${g}, ${b}, ${fmt(a, 3)})`;
}

export function blendRgb(
  fg: [number, number, number],
  bg: [number, number, number],
  alpha: number,
): [number, number, number] {
  const a = clamp(alpha, 0, 1);
  return [
    fg[0] * a + bg[0] * (1 - a),
    fg[1] * a + bg[1] * (1 - a),
    fg[2] * a + bg[2] * (1 - a),
  ];
}

function channelToLinear(c: number): number {
  const s = clamp(c / 255, 0, 1);
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb: [number, number, number]): number {
  return (
    0.2126 * channelToLinear(rgb[0]) +
    0.7152 * channelToLinear(rgb[1]) +
    0.0722 * channelToLinear(rgb[2])
  );
}

export function contrastRatio(
  fg: [number, number, number],
  bg: [number, number, number],
): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

export function gradeContrast(ratio: number): WcagGrade {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA Large';
  return 'Fail';
}

export function validateConfig(config: PatternConfig): ConfigErrors {
  const errors: ConfigErrors = {};
  if (!isValidClassName(config.className)) errors.className = 'className';
  if (!isValidHexColor(config.primaryColor)) errors.primaryColor = 'primaryColor';
  if (!isValidHexColor(config.secondaryColor)) errors.secondaryColor = 'secondaryColor';
  if (!isValidHexColor(config.baseColor)) errors.baseColor = 'baseColor';
  if (!Number.isFinite(config.angle) || config.angle < BOUNDS.angleMin || config.angle > BOUNDS.angleMax) {
    errors.angle = 'angle';
  }
  if (
    !Number.isFinite(config.strokeWidth) ||
    config.strokeWidth < BOUNDS.strokeMin ||
    config.strokeWidth > BOUNDS.strokeMax
  ) {
    errors.strokeWidth = 'strokeWidth';
  }
  if (
    !Number.isFinite(config.tileSize) ||
    config.tileSize < BOUNDS.tileMin ||
    config.tileSize > BOUNDS.tileMax
  ) {
    errors.tileSize = 'tileSize';
  }
  if (
    !Number.isFinite(config.opacity) ||
    config.opacity < BOUNDS.opacityMin ||
    config.opacity > BOUNDS.opacityMax
  ) {
    errors.opacity = 'opacity';
  }
  return errors;
}

export function getEffectiveTile(config: PatternConfig): TileSize {
  const t = Math.round(clamp(config.tileSize, BOUNDS.tileMin, BOUNDS.tileMax));
  if (config.patternId === 'isometric-cubes') {
    return { width: t, height: Math.max(14, Math.round(t * 1.732)) };
  }
  return { width: t, height: t };
}

function getEffectiveStroke(config: PatternConfig, tile: TileSize): number {
  const maxAllowed = Math.max(1, Math.floor(tile.width / 2));
  return clamp(Math.round(config.strokeWidth), BOUNDS.strokeMin, maxAllowed);
}

/**
 * Estimates the visible foreground coverage fractions [primary, secondary]
 * over a single repeating cell, used for blended average WCAG contrast.
 */
export function getPatternCoverage(
  config: PatternConfig,
): { primary: number; secondary: number; secondaryAlphaScale: number } {
  const tile = getEffectiveTile(config);
  const t = tile.width;
  const w = getEffectiveStroke(config, tile);
  const sec = config.useSecondary;

  switch (config.patternId) {
    case 'diagonal-stripes':
    case 'orthogonal-stripes': {
      const w2 = sec ? Math.max(1, Math.round(w * 0.5)) : 0;
      const clampedW2 = Math.min(w2, Math.max(0, t - w));
      return {
        primary: clamp(w / t, 0, 1),
        secondary: sec ? clamp(clampedW2 / t, 0, 1 - w / t) : 0,
        secondaryAlphaScale: 0.75,
      };
    }
    case 'barber-double-stripe': {
      const bw = Math.min(w, Math.max(1, Math.floor(t / 3)));
      return {
        primary: clamp(bw / t, 0, 0.5),
        secondary: sec ? clamp(bw / t, 0, 0.5) : 0,
        secondaryAlphaScale: 1,
      };
    }
    case 'cross-hatch': {
      const f = clamp(w / t, 0, 1);
      if (!sec) {
        const union = 1 - (1 - f) * (1 - f);
        return { primary: union, secondary: 0, secondaryAlphaScale: 1 };
      }
      return {
        primary: f,
        secondary: clamp(f * (1 - f), 0, 1 - f),
        secondaryAlphaScale: 0.85,
      };
    }
    case 'blueprint-grid': {
      const minorW = Math.max(1, Math.round(w * 0.5));
      const fMajor = clamp(w / t, 0, 1);
      const majorUnion = 1 - (1 - fMajor) * (1 - fMajor);
      const fMinor = clamp(minorW / (t / 2), 0, 1);
      const minorUnion = sec ? (1 - (1 - fMinor) * (1 - fMinor)) * (1 - majorUnion) : 0;
      return {
        primary: majorUnion,
        secondary: minorUnion,
        secondaryAlphaScale: 0.55,
      };
    }
    case 'dot-matrix': {
      const r = Math.min(w, Math.max(1, t * 0.42));
      const area1 = (Math.PI * r * r) / (t * t);
      const r2 = Math.max(1, r * 0.4);
      const area2 = sec ? (Math.PI * r2 * r2) / (t * t) : 0;
      return {
        primary: clamp(area1, 0, 1),
        secondary: clamp(area2, 0, 1 - clamp(area1, 0, 1)),
        secondaryAlphaScale: 0.7,
      };
    }
    case 'polka-dots': {
      const r = Math.min(w, Math.max(1, t * 0.34));
      const area = (Math.PI * r * r) / (t * t);
      return sec
        ? {
            primary: clamp(area, 0, 0.5),
            secondary: clamp(area, 0, 0.5),
            secondaryAlphaScale: 0.9,
          }
        : {
            primary: clamp(area * 2, 0, 0.95),
            secondary: 0,
            secondaryAlphaScale: 1,
          };
    }
    case 'checkerboard':
      return {
        primary: 0.5,
        secondary: sec ? 0.5 : 0,
        secondaryAlphaScale: 0.85,
      };
    case 'zigzag-chevron': {
      const pct = clamp(0.14 + (w / t) * 0.36, 0.14, 0.32);
      const cov = clamp(pct * 1.45, 0.15, 0.5);
      return sec
        ? { primary: cov, secondary: cov, secondaryAlphaScale: 0.8 }
        : { primary: clamp(cov * 1.6, 0.2, 0.75), secondary: 0, secondaryAlphaScale: 1 };
    }
    case 'diamond-argyle': {
      const stitch = clamp((w * 0.5) / t, 0.02, 0.22);
      return sec
        ? { primary: 0.44, secondary: clamp(stitch * 1.8, 0.04, 0.35), secondaryAlphaScale: 0.85 }
        : { primary: 0.48, secondary: 0, secondaryAlphaScale: 1 };
    }
    case 'isometric-cubes': {
      return {
        primary: 0.36,
        secondary: sec ? 0.28 : 0,
        secondaryAlphaScale: 0.6,
      };
    }
    case 'paper-linen': {
      const thread = clamp(Math.min(2, w * 0.35) / t, 0.04, 0.28);
      return sec
        ? { primary: thread, secondary: thread, secondaryAlphaScale: 0.55 }
        : { primary: clamp(thread * 1.8, 0.06, 0.42), secondary: 0, secondaryAlphaScale: 1 };
    }
  }
}

export function computeContrastReport(config: PatternConfig): ContrastReport {
  const baseRgb = hexToRgb(config.baseColor);
  const primRgb = hexToRgb(config.primaryColor);
  const secRgb = hexToRgb(config.secondaryColor);
  const alpha = clamp(config.opacity, BOUNDS.opacityMin, BOUNDS.opacityMax) / 100;
  const cov = getPatternCoverage(config);

  const primBlended = blendRgb(primRgb, baseRgb, alpha);
  const secBlended = blendRgb(secRgb, baseRgb, alpha * cov.secondaryAlphaScale);
  const baseWeight = Math.max(0, 1 - cov.primary - cov.secondary);

  const avgRgb: [number, number, number] = [
    baseRgb[0] * baseWeight + primBlended[0] * cov.primary + secBlended[0] * cov.secondary,
    baseRgb[1] * baseWeight + primBlended[1] * cov.primary + secBlended[1] * cov.secondary,
    baseRgb[2] * baseWeight + primBlended[2] * cov.primary + secBlended[2] * cov.secondary,
  ];

  const darkInkHex = '#0f172a';
  const lightInkHex = '#ffffff';
  const darkRatio = roundNum(contrastRatio([15, 23, 42], avgRgb), 2);
  const lightRatio = roundNum(contrastRatio([255, 255, 255], avgRgb), 2);

  const useDark = darkRatio >= lightRatio;
  const bestRatio = useDark ? darkRatio : lightRatio;

  return {
    averageHex: rgbToHex(avgRgb[0], avgRgb[1], avgRgb[2]),
    darkInkHex,
    lightInkHex,
    darkRatio,
    lightRatio,
    bestInkHex: useDark ? darkInkHex : lightInkHex,
    bestInkTone: useDark ? 'dark' : 'light',
    bestRatio,
    grade: gradeContrast(bestRatio),
    darkGrade: gradeContrast(darkRatio),
    lightGrade: gradeContrast(lightRatio),
  };
}

function buildCssStyle(config: PatternConfig): CssPreviewStyle {
  const tile = getEffectiveTile(config);
  const t = tile.width;
  const h = tile.height;
  const half = roundNum(t / 2, 2);
  const w = getEffectiveStroke(config, tile);
  const angle = Math.round(clamp(config.angle, BOUNDS.angleMin, BOUNDS.angleMax));
  const alpha = clamp(config.opacity, BOUNDS.opacityMin, BOUNDS.opacityMax) / 100;
  const base = normalizeHex6(config.baseColor, '#f0fdfa');
  const primHex = normalizeHex6(config.primaryColor, '#0f766e');
  const secHex = normalizeHex6(config.secondaryColor, '#5eead4');
  const sec = config.useSecondary;

  const p = formatRgba(primHex, alpha);
  const s = formatRgba(secHex, alpha);

  switch (config.patternId) {
    case 'diagonal-stripes':
    case 'orthogonal-stripes': {
      if (!sec) {
        return {
          backgroundColor: base,
          backgroundImage: `repeating-linear-gradient(${angle}deg, ${p} 0, ${p} ${w}px, transparent ${w}px, transparent ${t}px)`,
        };
      }
      const w2 = Math.min(Math.max(1, Math.round(w * 0.5)), Math.max(1, t - w - 1));
      const secStart = Math.round(t / 2);
      const secEnd = Math.min(t, secStart + w2);
      const sSoft = formatRgba(secHex, alpha * 0.75);
      if (secStart <= w) {
        return {
          backgroundColor: base,
          backgroundImage: `repeating-linear-gradient(${angle}deg, ${p} 0, ${p} ${w}px, ${sSoft} ${w}px, ${sSoft} ${Math.min(t, w + w2)}px, transparent ${Math.min(t, w + w2)}px, transparent ${t}px)`,
        };
      }
      return {
        backgroundColor: base,
        backgroundImage: `repeating-linear-gradient(${angle}deg, ${p} 0, ${p} ${w}px, transparent ${w}px, transparent ${secStart}px, ${sSoft} ${secStart}px, ${sSoft} ${secEnd}px, transparent ${secEnd}px, transparent ${t}px)`,
      };
    }

    case 'barber-double-stripe': {
      const bw = Math.min(w, Math.max(1, Math.floor(t / 3)));
      const sStart = Math.round(t / 2);
      const sColor = sec ? s : p;
      return {
        backgroundColor: base,
        backgroundImage: `repeating-linear-gradient(${angle}deg, ${p} 0, ${p} ${bw}px, transparent ${bw}px, transparent ${sStart}px, ${sColor} ${sStart}px, ${sColor} ${sStart + bw}px, transparent ${sStart + bw}px, transparent ${t}px)`,
      };
    }

    case 'cross-hatch': {
      const crossAngle = (angle + 90) % 360;
      const sColor = sec ? formatRgba(secHex, alpha * 0.85) : p;
      return {
        backgroundColor: base,
        backgroundImage: [
          `repeating-linear-gradient(${angle}deg, ${p} 0, ${p} ${w}px, transparent ${w}px, transparent ${t}px)`,
          `repeating-linear-gradient(${crossAngle}deg, ${sColor} 0, ${sColor} ${w}px, transparent ${w}px, transparent ${t}px)`,
        ].join(', '),
      };
    }

    case 'blueprint-grid': {
      const crossAngle = (angle + 90) % 360;
      const layers = [
        `repeating-linear-gradient(${angle}deg, ${p} 0, ${p} ${w}px, transparent ${w}px, transparent ${t}px)`,
        `repeating-linear-gradient(${crossAngle}deg, ${p} 0, ${p} ${w}px, transparent ${w}px, transparent ${t}px)`,
      ];
      if (sec) {
        const minorT = Math.max(4, roundNum(t / 2, 2));
        const minorW = Math.max(1, Math.round(w * 0.5));
        const sMinor = formatRgba(secHex, alpha * 0.55);
        layers.push(
          `repeating-linear-gradient(${angle}deg, ${sMinor} 0, ${sMinor} ${minorW}px, transparent ${minorW}px, transparent ${minorT}px)`,
          `repeating-linear-gradient(${crossAngle}deg, ${sMinor} 0, ${sMinor} ${minorW}px, transparent ${minorW}px, transparent ${minorT}px)`,
        );
      }
      return {
        backgroundColor: base,
        backgroundImage: layers.join(', '),
      };
    }

    case 'dot-matrix': {
      const r = roundNum(Math.min(w, Math.max(1, t * 0.42)), 2);
      const layers = [`radial-gradient(circle, ${p} ${fmt(r)}px, transparent ${fmt(r + 0.5)}px)`];
      if (sec) {
        const r2 = roundNum(Math.max(1, r * 0.4), 2);
        const sDot = formatRgba(secHex, alpha * 0.7);
        layers.push(`radial-gradient(circle, ${sDot} ${fmt(r2)}px, transparent ${fmt(r2 + 0.5)}px)`);
        return {
          backgroundColor: base,
          backgroundImage: layers.join(', '),
          backgroundSize: `${t}px ${t}px`,
          backgroundPosition: `0 0, ${fmt(half)}px ${fmt(half)}px`,
        };
      }
      return {
        backgroundColor: base,
        backgroundImage: layers[0],
        backgroundSize: `${t}px ${t}px`,
      };
    }

    case 'polka-dots': {
      const r = roundNum(Math.min(w, Math.max(1, t * 0.34)), 2);
      const sDot = sec ? formatRgba(secHex, alpha * 0.9) : p;
      return {
        backgroundColor: base,
        backgroundImage: [
          `radial-gradient(circle, ${p} ${fmt(r)}px, transparent ${fmt(r + 0.5)}px)`,
          `radial-gradient(circle, ${sDot} ${fmt(r)}px, transparent ${fmt(r + 0.5)}px)`,
        ].join(', '),
        backgroundSize: `${t}px ${t}px`,
        backgroundPosition: `0 0, ${fmt(half)}px ${fmt(half)}px`,
      };
    }

    case 'checkerboard': {
      const sSquare = sec ? formatRgba(secHex, alpha * 0.85) : 'transparent';
      return {
        backgroundColor: base,
        backgroundImage: `repeating-conic-gradient(${p} 0% 25%, ${sSquare} 25% 50%)`,
        backgroundSize: `${t}px ${t}px`,
      };
    }

    case 'zigzag-chevron': {
      const stop = fmt(clamp(14 + (w / t) * 36, 14, 30), 1);
      const sLayer = sec ? formatRgba(secHex, alpha * 0.8) : p;
      return {
        backgroundColor: base,
        backgroundImage: [
          `linear-gradient(135deg, ${p} ${stop}%, transparent ${stop}%)`,
          `linear-gradient(225deg, ${p} ${stop}%, transparent ${stop}%)`,
          `linear-gradient(45deg, ${sLayer} ${stop}%, transparent ${stop}%)`,
          `linear-gradient(315deg, ${sLayer} ${stop}%, transparent ${stop}%)`,
        ].join(', '),
        backgroundSize: `${t}px ${t}px`,
        backgroundPosition: `${fmt(half)}px 0, ${fmt(half)}px 0, 0 0, 0 0`,
      };
    }

    case 'diamond-argyle': {
      const pSoft = formatRgba(primHex, alpha * 0.65);
      const layers = [
        `linear-gradient(135deg, ${pSoft} 25%, transparent 25%)`,
        `linear-gradient(225deg, ${pSoft} 25%, transparent 25%)`,
        `linear-gradient(45deg, ${pSoft} 25%, transparent 25%)`,
        `linear-gradient(315deg, ${pSoft} 25%, transparent 25%)`,
      ];
      if (sec) {
        const stitchW = Math.max(1, Math.round(w * 0.4));
        const sStitch = formatRgba(secHex, alpha * 0.85);
        const stitchPeriod = roundNum(t * 0.7071, 2);
        layers.push(
          `repeating-linear-gradient(45deg, ${sStitch} 0, ${sStitch} ${stitchW}px, transparent ${stitchW}px, transparent ${fmt(stitchPeriod)}px)`,
          `repeating-linear-gradient(135deg, ${sStitch} 0, ${sStitch} ${stitchW}px, transparent ${stitchW}px, transparent ${fmt(stitchPeriod)}px)`,
        );
        return {
          backgroundColor: base,
          backgroundImage: layers.join(', '),
          backgroundSize: `${t}px ${t}px, ${t}px ${t}px, ${t}px ${t}px, ${t}px ${t}px, auto, auto`,
          backgroundPosition: `${fmt(half)}px 0, ${fmt(half)}px 0, 0 0, 0 0, 0 0, 0 0`,
        };
      }
      return {
        backgroundColor: base,
        backgroundImage: layers.join(', '),
        backgroundSize: `${t}px ${t}px`,
        backgroundPosition: `${fmt(half)}px 0, ${fmt(half)}px 0, 0 0, 0 0`,
      };
    }

    case 'isometric-cubes': {
      const sTop = sec ? formatRgba(secHex, alpha * 0.6) : formatRgba(primHex, alpha * 0.35);
      const halfW = fmt(t / 2, 2);
      const halfH = fmt(h / 2, 2);
      const side = `linear-gradient(30deg, ${p} 12%, transparent 12.5%, transparent 87%, ${p} 87.5%, ${p})`;
      const sideAlt = `linear-gradient(150deg, ${p} 12%, transparent 12.5%, transparent 87%, ${p} 87.5%, ${p})`;
      const top = `linear-gradient(60deg, ${sTop} 25%, transparent 25.5%, transparent 75%, ${sTop} 75%, ${sTop})`;
      return {
        backgroundColor: base,
        backgroundImage: [side, sideAlt, side, sideAlt, top, top].join(', '),
        backgroundSize: `${t}px ${h}px`,
        backgroundPosition: `0 0, 0 0, ${halfW}px ${halfH}px, ${halfW}px ${halfH}px, 0 0, ${halfW}px ${halfH}px`,
      };
    }

    case 'paper-linen': {
      const tw = Math.max(1, Math.min(2, Math.round(w * 0.35)));
      const pWarp = formatRgba(primHex, alpha * 0.38);
      const pSlub = formatRgba(primHex, alpha * 0.16);
      const sWeft = sec ? formatRgba(secHex, alpha * 0.42) : formatRgba(primHex, alpha * 0.28);
      const sSlub = sec ? formatRgba(secHex, alpha * 0.18) : formatRgba(primHex, alpha * 0.12);
      const fineT = Math.max(3, Math.round(t / 4));
      return {
        backgroundColor: base,
        backgroundImage: [
          `repeating-linear-gradient(0deg, ${pWarp} 0, ${pWarp} ${tw}px, transparent ${tw}px, transparent ${fineT}px)`,
          `repeating-linear-gradient(90deg, ${sWeft} 0, ${sWeft} ${tw}px, transparent ${tw}px, transparent ${fineT}px)`,
          `repeating-linear-gradient(0deg, transparent 0, transparent ${Math.max(2, Math.round(t / 2))}px, ${pSlub} ${Math.max(2, Math.round(t / 2))}px, ${pSlub} ${Math.min(t, Math.round(t / 2) + tw * 2)}px, transparent ${Math.min(t, Math.round(t / 2) + tw * 2)}px, transparent ${t}px)`,
          `repeating-linear-gradient(90deg, transparent 0, transparent ${Math.max(2, Math.round(t / 2))}px, ${sSlub} ${Math.max(2, Math.round(t / 2))}px, ${sSlub} ${Math.min(t, Math.round(t / 2) + tw * 2)}px, transparent ${Math.min(t, Math.round(t / 2) + tw * 2)}px, transparent ${t}px)`,
        ].join(', '),
      };
    }
  }
}

/**
 * Generates the exact 1x1 seamless standalone SVG tile matching the config.
 * Contains zero <title> elements, zero dir attributes, and zero external URLs.
 */
export function buildStandaloneSvg(config: PatternConfig): string {
  const tile = getEffectiveTile(config);
  const t = tile.width;
  const h = tile.height;
  const half = t / 2;
  const w = getEffectiveStroke(config, tile);
  const angle = Math.round(clamp(config.angle, BOUNDS.angleMin, BOUNDS.angleMax));
  const alpha = roundNum(clamp(config.opacity, BOUNDS.opacityMin, BOUNDS.opacityMax) / 100, 3);
  const base = normalizeHex6(config.baseColor, '#f0fdfa');
  const prim = normalizeHex6(config.primaryColor, '#0f766e');
  const secHex = normalizeHex6(config.secondaryColor, '#5eead4');
  const sec = config.useSecondary;

  let body = '';

  switch (config.patternId) {
    case 'diagonal-stripes':
    case 'orthogonal-stripes': {
      const w2 = Math.min(Math.max(1, Math.round(w * 0.5)), Math.max(1, t - w - 1));
      const secStart = sec && half <= w ? w : Math.round(half);
      const secOp = fmt(alpha * 0.75, 3);
      if (angle === 0 || angle === 180) {
        const secBar = sec
          ? `<rect x="0" y="${secStart}" width="${t}" height="${w2}" fill="${secHex}" fill-opacity="${secOp}"/>`
          : '';
        body = `<rect width="${t}" height="${t}" fill="${base}"/><rect x="0" y="0" width="${t}" height="${w}" fill="${prim}" fill-opacity="${fmt(alpha, 3)}"/>${secBar}`;
        break;
      }
      if (angle === 90) {
        const secBar = sec
          ? `<rect x="${secStart}" y="0" width="${w2}" height="${t}" fill="${secHex}" fill-opacity="${secOp}"/>`
          : '';
        body = `<rect width="${t}" height="${t}" fill="${base}"/><rect x="0" y="0" width="${w}" height="${t}" fill="${prim}" fill-opacity="${fmt(alpha, 3)}"/>${secBar}`;
        break;
      }
      if (angle === 45 || angle === 135) {
        const lines: string[] = [];
        const addDiag = (offset: number, color: string, sw: number, op: string) => {
          if (angle === 45) {
            lines.push(
              `<line x1="${fmt(offset - t)}" y1="${fmt(t * 2)}" x2="${fmt(offset + t * 2)}" y2="${fmt(-t)}" stroke="${color}" stroke-width="${fmt(sw)}" stroke-opacity="${op}"/>`,
            );
          } else {
            lines.push(
              `<line x1="${fmt(offset - t)}" y1="${fmt(-t)}" x2="${fmt(offset + t * 2)}" y2="${fmt(t * 2)}" stroke="${color}" stroke-width="${fmt(sw)}" stroke-opacity="${op}"/>`,
            );
          }
        };
        for (const shift of [-t, 0, t]) {
          addDiag(shift, prim, w, fmt(alpha, 3));
          if (sec) addDiag(shift + half, secHex, w2, secOp);
        }
        body = `<rect width="${t}" height="${t}" fill="${base}"/>${lines.join('')}`;
        break;
      }
      const secLine = sec
        ? `<rect x="${secStart}" y="0" width="${w2}" height="${t}" fill="${secHex}" fill-opacity="${secOp}"/>`
        : '';
      const rot = angle - 90;
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${t}" viewBox="0 0 ${t} ${t}"><defs><pattern id="p" width="${t}" height="${t}" patternUnits="userSpaceOnUse" patternTransform="rotate(${rot})"><rect width="${t}" height="${t}" fill="${base}"/><rect x="0" y="0" width="${w}" height="${t}" fill="${prim}" fill-opacity="${fmt(alpha, 3)}"/>${secLine}</pattern></defs><rect width="${t}" height="${t}" fill="url(#p)"/></svg>`;
    }

    case 'barber-double-stripe': {
      const bw = Math.min(w, Math.max(1, Math.floor(t / 3)));
      const sStart = Math.round(half);
      const sColor = sec ? secHex : prim;
      if (angle === 0 || angle === 180) {
        body = `<rect width="${t}" height="${t}" fill="${base}"/><rect x="0" y="0" width="${t}" height="${bw}" fill="${prim}" fill-opacity="${fmt(alpha, 3)}"/><rect x="0" y="${sStart}" width="${t}" height="${bw}" fill="${sColor}" fill-opacity="${fmt(alpha, 3)}"/>`;
        break;
      }
      if (angle === 90) {
        body = `<rect width="${t}" height="${t}" fill="${base}"/><rect x="0" y="0" width="${bw}" height="${t}" fill="${prim}" fill-opacity="${fmt(alpha, 3)}"/><rect x="${sStart}" y="0" width="${bw}" height="${t}" fill="${sColor}" fill-opacity="${fmt(alpha, 3)}"/>`;
        break;
      }
      if (angle === 45 || angle === 135) {
        const lines: string[] = [];
        const addDiag = (offset: number, color: string) => {
          if (angle === 45) {
            lines.push(
              `<line x1="${fmt(offset - t)}" y1="${fmt(t * 2)}" x2="${fmt(offset + t * 2)}" y2="${fmt(-t)}" stroke="${color}" stroke-width="${fmt(bw)}" stroke-opacity="${fmt(alpha, 3)}"/>`,
            );
          } else {
            lines.push(
              `<line x1="${fmt(offset - t)}" y1="${fmt(-t)}" x2="${fmt(offset + t * 2)}" y2="${fmt(t * 2)}" stroke="${color}" stroke-width="${fmt(bw)}" stroke-opacity="${fmt(alpha, 3)}"/>`,
            );
          }
        };
        for (const shift of [-t, 0, t]) {
          addDiag(shift, prim);
          addDiag(shift + half, sColor);
        }
        body = `<rect width="${t}" height="${t}" fill="${base}"/>${lines.join('')}`;
        break;
      }
      const rot = angle - 90;
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${t}" viewBox="0 0 ${t} ${t}"><defs><pattern id="p" width="${t}" height="${t}" patternUnits="userSpaceOnUse" patternTransform="rotate(${rot})"><rect width="${t}" height="${t}" fill="${base}"/><rect x="0" y="0" width="${bw}" height="${t}" fill="${prim}" fill-opacity="${fmt(alpha, 3)}"/><rect x="${sStart}" y="0" width="${bw}" height="${t}" fill="${sColor}" fill-opacity="${fmt(alpha, 3)}"/></pattern></defs><rect width="${t}" height="${t}" fill="url(#p)"/></svg>`;
    }

    case 'cross-hatch': {
      const sColor = sec ? secHex : prim;
      const sOp = fmt(sec ? alpha * 0.85 : alpha, 3);
      if (angle === 0 || angle === 90 || angle === 180) {
        body = `<rect width="${t}" height="${t}" fill="${base}"/><rect x="0" y="0" width="${w}" height="${t}" fill="${prim}" fill-opacity="${fmt(alpha, 3)}"/><rect x="0" y="0" width="${t}" height="${w}" fill="${sColor}" fill-opacity="${sOp}"/>`;
        break;
      }
      if (angle === 45 || angle === 135) {
        const lines: string[] = [];
        for (const shift of [-t, 0, t]) {
          lines.push(
            `<line x1="${fmt(shift - t)}" y1="${fmt(t * 2)}" x2="${fmt(shift + t * 2)}" y2="${fmt(-t)}" stroke="${prim}" stroke-width="${w}" stroke-opacity="${fmt(alpha, 3)}"/>`,
            `<line x1="${fmt(shift - t)}" y1="${fmt(-t)}" x2="${fmt(shift + t * 2)}" y2="${fmt(t * 2)}" stroke="${sColor}" stroke-width="${w}" stroke-opacity="${sOp}"/>`,
          );
        }
        body = `<rect width="${t}" height="${t}" fill="${base}"/>${lines.join('')}`;
        break;
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${t}" viewBox="0 0 ${t} ${t}"><defs><pattern id="p" width="${t}" height="${t}" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})"><rect width="${t}" height="${t}" fill="${base}"/><rect x="0" y="0" width="${w}" height="${t}" fill="${prim}" fill-opacity="${fmt(alpha, 3)}"/><rect x="0" y="0" width="${t}" height="${w}" fill="${sColor}" fill-opacity="${sOp}"/></pattern></defs><rect width="${t}" height="${t}" fill="url(#p)"/></svg>`;
    }

    case 'blueprint-grid': {
      const minorT = half;
      const minorW = Math.max(1, Math.round(w * 0.5));
      if (angle === 0 || angle === 90 || angle === 180) {
        const minorLines = sec
          ? `<line x1="${fmt(minorT)}" y1="0" x2="${fmt(minorT)}" y2="${t}" stroke="${secHex}" stroke-opacity="${fmt(alpha * 0.55, 3)}" stroke-width="${minorW}"/><line x1="0" y1="${fmt(minorT)}" x2="${t}" y2="${fmt(minorT)}" stroke="${secHex}" stroke-opacity="${fmt(alpha * 0.55, 3)}" stroke-width="${minorW}"/>`
          : '';
        body = `<rect width="${t}" height="${t}" fill="${base}"/>${minorLines}<path d="M ${t} 0 L 0 0 0 ${t}" fill="none" stroke="${prim}" stroke-opacity="${fmt(alpha, 3)}" stroke-width="${w}"/>`;
        break;
      }
      const minorLines = sec
        ? `<line x1="${fmt(minorT)}" y1="0" x2="${fmt(minorT)}" y2="${t}" stroke="${secHex}" stroke-opacity="${fmt(alpha * 0.55, 3)}" stroke-width="${minorW}"/><line x1="0" y1="${fmt(minorT)}" x2="${t}" y2="${fmt(minorT)}" stroke="${secHex}" stroke-opacity="${fmt(alpha * 0.55, 3)}" stroke-width="${minorW}"/>`
        : '';
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${t}" viewBox="0 0 ${t} ${t}"><defs><pattern id="p" width="${t}" height="${t}" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})"><rect width="${t}" height="${t}" fill="${base}"/>${minorLines}<path d="M ${t} 0 L 0 0 0 ${t}" fill="none" stroke="${prim}" stroke-opacity="${fmt(alpha, 3)}" stroke-width="${w}"/></pattern></defs><rect width="${t}" height="${t}" fill="url(#p)"/></svg>`;
    }

    case 'dot-matrix': {
      const r = Math.min(w, Math.max(1, t * 0.42));
      const r2 = Math.max(1, r * 0.4);
      const secondary = sec
        ? `<circle cx="0" cy="0" r="${fmt(r2)}" fill="${secHex}" fill-opacity="${fmt(alpha * 0.7, 3)}"/><circle cx="${t}" cy="0" r="${fmt(r2)}" fill="${secHex}" fill-opacity="${fmt(alpha * 0.7, 3)}"/><circle cx="0" cy="${t}" r="${fmt(r2)}" fill="${secHex}" fill-opacity="${fmt(alpha * 0.7, 3)}"/><circle cx="${t}" cy="${t}" r="${fmt(r2)}" fill="${secHex}" fill-opacity="${fmt(alpha * 0.7, 3)}"/>`
        : '';
      body = `<rect width="${t}" height="${t}" fill="${base}"/><circle cx="${fmt(half)}" cy="${fmt(half)}" r="${fmt(r)}" fill="${prim}" fill-opacity="${fmt(alpha, 3)}"/>${secondary}`;
      break;
    }

    case 'polka-dots': {
      const r = Math.min(w, Math.max(1, t * 0.34));
      const sColor = sec ? secHex : prim;
      const sOp = sec ? alpha * 0.9 : alpha;
      body = `<rect width="${t}" height="${t}" fill="${base}"/><circle cx="${fmt(half)}" cy="${fmt(half)}" r="${fmt(r)}" fill="${prim}" fill-opacity="${fmt(alpha, 3)}"/><circle cx="0" cy="0" r="${fmt(r)}" fill="${sColor}" fill-opacity="${fmt(sOp, 3)}"/><circle cx="${t}" cy="0" r="${fmt(r)}" fill="${sColor}" fill-opacity="${fmt(sOp, 3)}"/><circle cx="0" cy="${t}" r="${fmt(r)}" fill="${sColor}" fill-opacity="${fmt(sOp, 3)}"/><circle cx="${t}" cy="${t}" r="${fmt(r)}" fill="${sColor}" fill-opacity="${fmt(sOp, 3)}"/>`;
      break;
    }

    case 'checkerboard': {
      const sq = fmt(half);
      const secRects = sec
        ? `<rect x="${sq}" y="0" width="${sq}" height="${sq}" fill="${secHex}" fill-opacity="${fmt(alpha * 0.85, 3)}"/><rect x="0" y="${sq}" width="${sq}" height="${sq}" fill="${secHex}" fill-opacity="${fmt(alpha * 0.85, 3)}"/>`
        : '';
      body = `<rect width="${t}" height="${t}" fill="${base}"/><rect x="0" y="0" width="${sq}" height="${sq}" fill="${prim}" fill-opacity="${fmt(alpha, 3)}"/><rect x="${sq}" y="${sq}" width="${sq}" height="${sq}" fill="${prim}" fill-opacity="${fmt(alpha, 3)}"/>${secRects}`;
      break;
    }

    case 'zigzag-chevron': {
      const sColor = sec ? secHex : prim;
      const sOp = sec ? alpha * 0.8 : alpha;
      const band = clamp((w / t) * t, 2, t * 0.45);
      body = `<rect width="${t}" height="${t}" fill="${base}"/><path d="M 0 ${fmt(half)} L ${fmt(half)} 0 L ${t} ${fmt(half)}" fill="none" stroke="${prim}" stroke-width="${fmt(band)}" stroke-opacity="${fmt(alpha, 3)}" stroke-linecap="square"/><path d="M 0 ${t} L ${fmt(half)} ${fmt(half)} L ${t} ${t}" fill="none" stroke="${sColor}" stroke-width="${fmt(band)}" stroke-opacity="${fmt(sOp, 3)}" stroke-linecap="square"/>`;
      break;
    }

    case 'diamond-argyle': {
      const stitchW = Math.max(1, roundNum(w * 0.4, 2));
      const stitch = sec
        ? `<path d="M 0 0 L ${t} ${t} M ${t} 0 L 0 ${t}" fill="none" stroke="${secHex}" stroke-opacity="${fmt(alpha * 0.85, 3)}" stroke-width="${fmt(stitchW)}"/>`
        : '';
      body = `<rect width="${t}" height="${t}" fill="${base}"/><polygon points="${fmt(half)},0 ${t},${fmt(half)} ${fmt(half)},${t} 0,${fmt(half)}" fill="${prim}" fill-opacity="${fmt(alpha * 0.65, 3)}"/>${stitch}`;
      break;
    }

    case 'isometric-cubes': {
      const sTop = sec ? secHex : prim;
      const sOp = sec ? alpha * 0.6 : alpha * 0.35;
      const y1 = roundNum(h * 0.25, 2);
      const y2 = roundNum(h * 0.5, 2);
      const y3 = roundNum(h * 0.75, 2);
      body = `<rect width="${t}" height="${h}" fill="${base}"/><polygon points="${fmt(half)},0 ${t},${fmt(y1)} ${fmt(half)},${fmt(y2)} 0,${fmt(y1)}" fill="${sTop}" fill-opacity="${fmt(sOp, 3)}"/><polygon points="0,${fmt(y1)} ${fmt(half)},${fmt(y2)} ${fmt(half)},${fmt(y3)} 0,${fmt(y2)}" fill="${prim}" fill-opacity="${fmt(alpha * 0.75, 3)}"/><polygon points="${t},${fmt(y1)} ${t},${fmt(y2)} ${fmt(half)},${fmt(y3)} ${fmt(half)},${fmt(y2)}" fill="${prim}" fill-opacity="${fmt(alpha * 0.45, 3)}"/><path d="M ${fmt(half)} 0 L ${t} ${fmt(y1)} L ${t} ${fmt(y3)} L ${fmt(half)} ${h} L 0 ${fmt(y3)} L 0 ${fmt(y1)} Z" fill="none" stroke="${prim}" stroke-opacity="${fmt(alpha * 0.4, 3)}" stroke-width="1"/>`;
      break;
    }

    case 'paper-linen': {
      const tw = Math.max(1, Math.min(2, roundNum(w * 0.35, 1)));
      const fine = Math.max(3, Math.round(t / 4));
      const lines: string[] = [];
      for (let pos = 0; pos < t; pos += fine) {
        lines.push(
          `<line x1="0" y1="${pos}" x2="${t}" y2="${pos}" stroke="${prim}" stroke-opacity="${fmt(alpha * 0.38, 3)}" stroke-width="${fmt(tw)}"/>`,
        );
        lines.push(
          `<line x1="${pos}" y1="0" x2="${pos}" y2="${t}" stroke="${sec ? secHex : prim}" stroke-opacity="${fmt(alpha * (sec ? 0.42 : 0.28), 3)}" stroke-width="${fmt(tw)}"/>`,
        );
      }
      const slubPos = Math.round(half);
      lines.push(
        `<rect x="0" y="${slubPos}" width="${t}" height="${fmt(tw * 2)}" fill="${prim}" fill-opacity="${fmt(alpha * 0.16, 3)}"/>`,
        `<rect x="${slubPos}" y="0" width="${fmt(tw * 2)}" height="${t}" fill="${sec ? secHex : prim}" fill-opacity="${fmt(alpha * (sec ? 0.18 : 0.12), 3)}"/>`,
      );
      body = `<rect width="${t}" height="${t}" fill="${base}"/>${lines.join('')}`;
      break;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${h}" viewBox="0 0 ${t} ${h}">${body}</svg>`;
}

/**
 * Encodes an inline SVG string into a strict standards-compliant data URI
 * with `;charset=utf-8,` guaranteed.
 */
export function encodeSvgDataUri(svg: string): string {
  const compact = svg.replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim();
  const encoded = compact
    .replace(/"/g, "'")
    .replace(/%/g, '%25')
    .replace(/#/g, '%23')
    .replace(/\{/g, '%7B')
    .replace(/\}/g, '%7D')
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E');
  return `data:image/svg+xml;charset=utf-8,${encoded}`;
}

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

/**
 * Deterministic, dependency-free gzip byte estimator for pure-TS browser + Node use.
 * Accounts for the 18-byte gzip header/trailer and repeated token compression ratios.
 */
export function estimateGzipBytes(text: string): number {
  const bytes = new TextEncoder().encode(text);
  const n = bytes.length;
  if (n === 0) return 18;

  // Measure unique byte diversity + 3-byte trigram repetition for realistic DEFLATE estimate
  const trigrams = new Map<string, number>();
  let repeats = 0;
  for (let i = 0; i <= n - 3; i += 1) {
    const key = `${bytes[i]}-${bytes[i + 1]}-${bytes[i + 2]}`;
    const count = trigrams.get(key) ?? 0;
    if (count > 0) repeats += 1;
    trigrams.set(key, count + 1);
  }

  const repeatRatio = n > 3 ? repeats / (n - 2) : 0;
  const compressionFactor = clamp(0.86 - repeatRatio * 0.58, 0.24, 0.92);
  const payload = Math.max(2, Math.ceil(n * compressionFactor));
  return 18 + payload;
}

function measure(text: string): ByteMetrics {
  return {
    bytes: utf8ByteLength(text),
    gzipBytes: estimateGzipBytes(text),
  };
}

function formatCssRule(selector: string, style: CssPreviewStyle, indent = '  '): string {
  const lines = [
    `${selector} {`,
    `${indent}background-color: ${style.backgroundColor};`,
    `${indent}background-image: ${style.backgroundImage};`,
  ];
  if (style.backgroundSize) lines.push(`${indent}background-size: ${style.backgroundSize};`);
  if (style.backgroundPosition) {
    lines.push(`${indent}background-position: ${style.backgroundPosition};`);
  }
  lines.push('}');
  return lines.join('\n');
}

export function generatePatternOutput(config: PatternConfig): PatternOutput {
  const safeClassName = sanitizeClassName(config.className);
  const tile = getEffectiveTile(config);
  const previewStyle = buildCssStyle(config);
  const css = formatCssRule(`.${safeClassName}`, previewStyle);

  const svg = buildStandaloneSvg(config);
  const svgDataUri = encodeSvgDataUri(svg);
  const svgDataUriCss = [
    `.${safeClassName} {`,
    `  background-color: ${previewStyle.backgroundColor};`,
    `  background-image: url("${svgDataUri}");`,
    `  background-repeat: repeat;`,
    `  background-size: ${tile.width}px ${tile.height}px;`,
    `}`,
  ].join('\n');

  const tailwind = formatCssRule(`@utility ${safeClassName}`, previewStyle);
  const contrast = computeContrastReport(config);

  return {
    safeClassName,
    tile,
    previewStyle,
    css,
    svgDataUri,
    svgDataUriCss,
    svg,
    tailwind,
    contrast,
    metrics: {
      css: measure(css),
      svgDataUriCss: measure(svgDataUriCss),
      svg: measure(svg),
      tailwind: measure(tailwind),
    },
  };
}
