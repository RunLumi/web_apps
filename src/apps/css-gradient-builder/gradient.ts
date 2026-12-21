export type GradientType = 'linear' | 'radial' | 'conic';
export type ColorSpace = 'srgb' | 'oklab' | 'oklch' | 'hsl' | 'lab';
export type HueMethod = 'shorter' | 'longer';
export type RadialShape = 'ellipse' | 'circle';
export type RadialSize = 'farthest-corner' | 'closest-side' | 'closest-corner' | 'farthest-side';
export type ExportTab = 'css' | 'tailwind' | 'svg';
export type PngPresetId = 'og' | 'hd' | 'square';

export type RGB = {
  r: number;
  g: number;
  b: number;
};

export type OKLab = {
  L: number;
  a: number;
  b: number;
};

export type OKLch = {
  L: number;
  C: number;
  h: number;
};

export type HSL = {
  h: number;
  s: number;
  l: number;
};

export type CIELab = {
  L: number;
  a: number;
  b: number;
};

export type ColorStop = {
  id: string;
  color: string;
  alpha: number;
  position: number;
};

export type GradientConfig = {
  type: GradientType;
  repeating: boolean;
  colorSpace: ColorSpace;
  hueMethod: HueMethod;
  angle: number;
  radialShape: RadialShape;
  radialSize: RadialSize;
  posX: number;
  posY: number;
  stops: ColorStop[];
  includeFallback: boolean;
  showOverlay: boolean;
};

export type GradientPreset = {
  id: string;
  nameKey: string;
  type: GradientType;
  repeating: boolean;
  colorSpace: ColorSpace;
  hueMethod: HueMethod;
  angle: number;
  radialShape: RadialShape;
  radialSize: RadialSize;
  posX: number;
  posY: number;
  stops: Omit<ColorStop, 'id'>[];
};

export type PngPreset = {
  id: PngPresetId;
  width: number;
  height: number;
  labelKey: string;
};

export type LightnessSample = {
  pos: number;
  srgbL: number;
  oklabL: number;
  srgbC: number;
  oklabC: number;
  srgbHex: string;
  oklabHex: string;
};

export type LightnessCurveResult = {
  samples: LightnessSample[];
  maxDeltaL: number;
  deadZonePeakPos: number;
  srgbMinL: number;
  oklabMinL: number;
  srgbMinChroma: number;
  oklabMinChroma: number;
  srgbMidChroma: number;
  oklchMidChroma: number;
  maxChromaDrop: number;
  hasDeadZone: boolean;
};

export type ContrastRating = {
  aaLarge: boolean;
  aa: boolean;
  aaa: boolean;
};

export type TextContrastReport = {
  textHex: string;
  worstRatio: number;
  worstPos: number;
  worstStopHex: string;
  avgRatio: number;
  worstRating: ContrastRating;
  avgRating: ContrastRating;
};

export type GradientContrastAudit = {
  white: TextContrastReport;
  dark: TextContrastReport;
  recommended: 'white' | 'dark';
  avgLuminance: number;
  minLuminance: number;
  maxLuminance: number;
};

export type ValidationErrorCode =
  | 'tooFewStops'
  | 'tooManyStops'
  | 'invalidHex'
  | 'angleOutOfRange'
  | 'positionOutOfRange'
  | 'alphaOutOfRange';

export const BOUNDS = {
  minStops: 2,
  maxStops: 8,
  angleMin: 0,
  angleMax: 360,
  posMin: 0,
  posMax: 100,
  alphaMin: 0,
  alphaMax: 1,
} as const;

export const GRADIENT_TYPES: readonly GradientType[] = ['linear', 'radial', 'conic'];
export const COLOR_SPACES: readonly ColorSpace[] = ['srgb', 'oklab', 'oklch', 'hsl', 'lab'];
export const HUE_METHODS: readonly HueMethod[] = ['shorter', 'longer'];
export const RADIAL_SHAPES: readonly RadialShape[] = ['ellipse', 'circle'];
export const RADIAL_SIZES: readonly RadialSize[] = [
  'farthest-corner',
  'closest-side',
  'closest-corner',
  'farthest-side',
];
export const COMPASS_ANGLES: readonly number[] = [0, 45, 90, 135, 180, 225, 270, 315];

export const PNG_PRESETS: readonly PngPreset[] = [
  { id: 'og', width: 1200, height: 630, labelKey: 'pngOg' },
  { id: 'hd', width: 1920, height: 1080, labelKey: 'pngHd' },
  { id: 'square', width: 1080, height: 1080, labelKey: 'pngSquare' },
];

export const GRADIENT_PRESETS: readonly GradientPreset[] = [
  {
    id: 'morning-mist',
    nameKey: 'presetMorningMist',
    type: 'linear',
    repeating: false,
    colorSpace: 'oklab',
    hueMethod: 'shorter',
    angle: 135,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    posX: 50,
    posY: 50,
    stops: [
      { color: '#f8fafc', alpha: 1, position: 0 },
      { color: '#cbd5e1', alpha: 1, position: 52 },
      { color: '#64748b', alpha: 1, position: 100 },
    ],
  },
  {
    id: 'terracotta-sun',
    nameKey: 'presetTerracottaSun',
    type: 'linear',
    repeating: false,
    colorSpace: 'oklab',
    hueMethod: 'shorter',
    angle: 135,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    posX: 50,
    posY: 50,
    stops: [
      { color: '#7c2d12', alpha: 1, position: 0 },
      { color: '#ea580c', alpha: 1, position: 54 },
      { color: '#fed7aa', alpha: 1, position: 100 },
    ],
  },
  {
    id: 'alpine-pine',
    nameKey: 'presetAlpinePine',
    type: 'linear',
    repeating: false,
    colorSpace: 'oklab',
    hueMethod: 'shorter',
    angle: 155,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    posX: 50,
    posY: 50,
    stops: [
      { color: '#064e3b', alpha: 1, position: 0 },
      { color: '#0f766e', alpha: 1, position: 55 },
      { color: '#99f6e4', alpha: 1, position: 100 },
    ],
  },
  {
    id: 'deep-ocean',
    nameKey: 'presetDeepOcean',
    type: 'linear',
    repeating: false,
    colorSpace: 'oklab',
    hueMethod: 'shorter',
    angle: 135,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    posX: 50,
    posY: 50,
    stops: [
      { color: '#0f172a', alpha: 1, position: 0 },
      { color: '#1d4ed8', alpha: 1, position: 55 },
      { color: '#38bdf8', alpha: 1, position: 100 },
    ],
  },
  {
    id: 'matcha-cream',
    nameKey: 'presetMatchaCream',
    type: 'linear',
    repeating: false,
    colorSpace: 'oklch',
    hueMethod: 'shorter',
    angle: 120,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    posX: 50,
    posY: 50,
    stops: [
      { color: '#365314', alpha: 1, position: 0 },
      { color: '#84a98c', alpha: 1, position: 58 },
      { color: '#fefae0', alpha: 1, position: 100 },
    ],
  },
  {
    id: 'obsidian-gold',
    nameKey: 'presetObsidianGold',
    type: 'linear',
    repeating: false,
    colorSpace: 'oklab',
    hueMethod: 'shorter',
    angle: 135,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    posX: 50,
    posY: 50,
    stops: [
      { color: '#18181b', alpha: 1, position: 0 },
      { color: '#44403c', alpha: 1, position: 50 },
      { color: '#d4af37', alpha: 1, position: 100 },
    ],
  },
  {
    id: 'nordic-dusk',
    nameKey: 'presetNordicDusk',
    type: 'linear',
    repeating: false,
    colorSpace: 'oklab',
    hueMethod: 'shorter',
    angle: 135,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    posX: 50,
    posY: 50,
    stops: [
      { color: '#1e293b', alpha: 1, position: 0 },
      { color: '#475569', alpha: 1, position: 48 },
      { color: '#d6c3b8', alpha: 1, position: 100 },
    ],
  },
  {
    id: 'peach-sorbet',
    nameKey: 'presetPeachSorbet',
    type: 'radial',
    repeating: false,
    colorSpace: 'oklab',
    hueMethod: 'shorter',
    angle: 135,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    posX: 30,
    posY: 25,
    stops: [
      { color: '#fff1f2', alpha: 1, position: 0 },
      { color: '#fed7aa', alpha: 1, position: 50 },
      { color: '#e11d48', alpha: 1, position: 100 },
    ],
  },
  {
    id: 'cobalt-sky',
    nameKey: 'presetCobaltSky',
    type: 'linear',
    repeating: false,
    colorSpace: 'oklab',
    hueMethod: 'shorter',
    angle: 135,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    posX: 50,
    posY: 50,
    stops: [
      { color: '#1e3a8a', alpha: 1, position: 0 },
      { color: '#2563eb', alpha: 1, position: 48 },
      { color: '#dbeafe', alpha: 1, position: 100 },
    ],
  },
  {
    id: 'plum-velvet',
    nameKey: 'presetPlumVelvet',
    type: 'linear',
    repeating: false,
    colorSpace: 'oklab',
    hueMethod: 'shorter',
    angle: 135,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    posX: 50,
    posY: 50,
    stops: [
      { color: '#2e1065', alpha: 1, position: 0 },
      { color: '#7e22ce', alpha: 1, position: 55 },
      { color: '#f5d0fe', alpha: 1, position: 100 },
    ],
  },
  {
    id: 'sandstone',
    nameKey: 'presetSandstone',
    type: 'linear',
    repeating: false,
    colorSpace: 'oklab',
    hueMethod: 'shorter',
    angle: 150,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    posX: 50,
    posY: 50,
    stops: [
      { color: '#78350f', alpha: 1, position: 0 },
      { color: '#b45309', alpha: 1, position: 52 },
      { color: '#fef3c7', alpha: 1, position: 100 },
    ],
  },
  {
    id: 'aurora-veil',
    nameKey: 'presetAuroraVeil',
    type: 'linear',
    repeating: false,
    colorSpace: 'oklch',
    hueMethod: 'shorter',
    angle: 125,
    radialShape: 'ellipse',
    radialSize: 'farthest-corner',
    posX: 50,
    posY: 50,
    stops: [
      { color: '#0f4c5c', alpha: 1, position: 0 },
      { color: '#e9c46a', alpha: 1, position: 100 },
    ],
  },
];

let nextStopCounter = 1;

export function makeStopId(): string {
  nextStopCounter += 1;
  return `stop-${nextStopCounter}`;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function isValidHex(raw: string): boolean {
  const s = raw.trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s);
}

export function normalizeHex(raw: string, fallback = '#0f4c5c'): string {
  const s = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  return fallback;
}

export function hexToRgb(hex: string): RGB {
  const clean = normalizeHex(hex).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function rgbToHex(rgb: RGB): string {
  const toByte = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${toByte(rgb.r)}${toByte(rgb.g)}${toByte(rgb.b)}`;
}

export function srgbChannelToLinear(channel01: number): number {
  const c = clamp(channel01, 0, 1);
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function linearChannelToSrgb(channel01: number): number {
  const c = clamp(channel01, 0, 1);
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
}

// Björn Ottosson OKLab conversion matrices (D65)
export function rgbToOklab(rgb: RGB): OKLab {
  const lr = srgbChannelToLinear(rgb.r / 255);
  const lg = srgbChannelToLinear(rgb.g / 255);
  const lb = srgbChannelToLinear(rgb.b / 255);

  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

export function oklabToRgb(lab: OKLab): RGB {
  const l_ = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.L - 0.0894841775 * lab.a - 1.291485548 * lab.b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const lr = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return {
    r: clamp(Math.round(linearChannelToSrgb(lr) * 255), 0, 255),
    g: clamp(Math.round(linearChannelToSrgb(lg) * 255), 0, 255),
    b: clamp(Math.round(linearChannelToSrgb(lb) * 255), 0, 255),
  };
}

export function oklabToOklch(lab: OKLab): OKLch {
  const C = Math.hypot(lab.a, lab.b);
  let h = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { L: lab.L, C, h: C < 1e-6 ? 0 : h };
}

export function oklchToOklab(lch: OKLch): OKLab {
  const rad = (lch.h * Math.PI) / 180;
  return {
    L: lch.L,
    a: lch.C * Math.cos(rad),
    b: lch.C * Math.sin(rad),
  };
}

export function rgbToHsl(rgb: RGB): HSL {
  const r = clamp(rgb.r / 255, 0, 1);
  const g = clamp(rgb.g / 255, 0, 1);
  const b = clamp(rgb.b / 255, 0, 1);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;

  if (d < 1e-7) return { h: 0, s: 0, l };

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return { h: h * 360, s, l };
}

export function hslToRgb(hsl: HSL): RGB {
  const h = (((hsl.h % 360) + 360) % 360) / 360;
  const s = clamp(hsl.s, 0, 1);
  const l = clamp(hsl.l, 0, 1);

  if (s < 1e-7) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hueToRgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  return {
    r: clamp(Math.round(hueToRgb(h + 1 / 3) * 255), 0, 255),
    g: clamp(Math.round(hueToRgb(h) * 255), 0, 255),
    b: clamp(Math.round(hueToRgb(h - 1 / 3) * 255), 0, 255),
  };
}

// CIE Lab via D65 white point
const D65_X = 0.95047;
const D65_Y = 1.0;
const D65_Z = 1.08883;

function labF(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

function labFInv(t: number): number {
  const t3 = t * t * t;
  return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787;
}

export function rgbToLab(rgb: RGB): CIELab {
  const lr = srgbChannelToLinear(rgb.r / 255);
  const lg = srgbChannelToLinear(rgb.g / 255);
  const lb = srgbChannelToLinear(rgb.b / 255);

  const x = (0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / D65_X;
  const y = (0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb) / D65_Y;
  const z = (0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb) / D65_Z;

  const fx = labF(x);
  const fy = labF(y);
  const fz = labF(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function labToRgb(lab: CIELab): RGB {
  const fy = (lab.L + 16) / 116;
  const fx = fy + lab.a / 500;
  const fz = fy - lab.b / 200;

  const x = labFInv(fx) * D65_X;
  const y = labFInv(fy) * D65_Y;
  const z = labFInv(fz) * D65_Z;

  const lr = 3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
  const lg = -0.969266 * x + 1.8760108 * y + 0.041556 * z;
  const lb = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;

  return {
    r: clamp(Math.round(linearChannelToSrgb(lr) * 255), 0, 255),
    g: clamp(Math.round(linearChannelToSrgb(lg) * 255), 0, 255),
    b: clamp(Math.round(linearChannelToSrgb(lb) * 255), 0, 255),
  };
}

export function interpolateHue(h1: number, h2: number, t: number, method: HueMethod): number {
  let a = ((h1 % 360) + 360) % 360;
  let b = ((h2 % 360) + 360) % 360;
  let diff = b - a;

  if (method === 'shorter') {
    if (diff > 180) diff -= 360;
    else if (diff < -180) diff += 360;
  } else {
    if (diff > 0 && diff < 180) diff -= 360;
    else if (diff >= -180 && diff <= 0) diff += 360;
  }

  return (((a + diff * t) % 360) + 360) % 360;
}

export function interpolateColor(
  c1: RGB,
  c2: RGB,
  t: number,
  space: ColorSpace,
  hueMethod: HueMethod = 'shorter',
): RGB {
  const k = clamp(t, 0, 1);
  if (k <= 0) return { ...c1 };
  if (k >= 1) return { ...c2 };

  switch (space) {
    case 'srgb':
      return {
        r: Math.round(c1.r + (c2.r - c1.r) * k),
        g: Math.round(c1.g + (c2.g - c1.g) * k),
        b: Math.round(c1.b + (c2.b - c1.b) * k),
      };

    case 'oklab': {
      const a = rgbToOklab(c1);
      const b = rgbToOklab(c2);
      return oklabToRgb({
        L: a.L + (b.L - a.L) * k,
        a: a.a + (b.a - a.a) * k,
        b: a.b + (b.b - a.b) * k,
      });
    }

    case 'oklch': {
      const a = oklabToOklch(rgbToOklab(c1));
      const b = oklabToOklch(rgbToOklab(c2));
      const aGray = a.C < 1e-4;
      const bGray = b.C < 1e-4;
      const h = aGray ? b.h : bGray ? a.h : interpolateHue(a.h, b.h, k, hueMethod);
      return oklabToRgb(
        oklchToOklab({
          L: a.L + (b.L - a.L) * k,
          C: a.C + (b.C - a.C) * k,
          h,
        }),
      );
    }

    case 'hsl': {
      const a = rgbToHsl(c1);
      const b = rgbToHsl(c2);
      const aGray = a.s < 1e-4;
      const bGray = b.s < 1e-4;
      const h = aGray ? b.h : bGray ? a.h : interpolateHue(a.h, b.h, k, hueMethod);
      return hslToRgb({
        h,
        s: a.s + (b.s - a.s) * k,
        l: a.l + (b.l - a.l) * k,
      });
    }

    case 'lab': {
      const a = rgbToLab(c1);
      const b = rgbToLab(c2);
      return labToRgb({
        L: a.L + (b.L - a.L) * k,
        a: a.a + (b.a - a.a) * k,
        b: a.b + (b.b - a.b) * k,
      });
    }
  }
}

export function sortStops(stops: readonly ColorStop[]): ColorStop[] {
  return [...stops].sort((a, b) => a.position - b.position);
}

export function reverseStops(stops: readonly ColorStop[]): ColorStop[] {
  return sortStops(
    stops.map((stop) => ({
      ...stop,
      position: roundTo(100 - stop.position, 1),
    })),
  );
}

export function distributeStops(stops: readonly ColorStop[]): ColorStop[] {
  const ordered = sortStops(stops);
  if (ordered.length <= 1) return ordered;
  return ordered.map((stop, idx) => ({
    ...stop,
    position: roundTo((idx / (ordered.length - 1)) * 100, 1),
  }));
}

export function sampleGradientAt(
  stops: readonly ColorStop[],
  positionPercent: number,
  space: ColorSpace,
  hueMethod: HueMethod = 'shorter',
): { rgb: RGB; alpha: number; okL: number; okC: number; hex: string } {
  const ordered = sortStops(stops);
  if (ordered.length === 0) {
    const rgb = { r: 15, g: 76, b: 92 };
    const lab = rgbToOklab(rgb);
    return { rgb, alpha: 1, okL: lab.L, okC: Math.hypot(lab.a, lab.b), hex: rgbToHex(rgb) };
  }

  const pos = clamp(positionPercent, 0, 100);
  if (ordered.length === 1 || pos <= ordered[0].position) {
    const rgb = hexToRgb(ordered[0].color);
    const lab = rgbToOklab(rgb);
    return {
      rgb,
      alpha: clamp(ordered[0].alpha, 0, 1),
      okL: lab.L,
      okC: Math.hypot(lab.a, lab.b),
      hex: rgbToHex(rgb),
    };
  }

  const last = ordered[ordered.length - 1];
  if (pos >= last.position) {
    const rgb = hexToRgb(last.color);
    const lab = rgbToOklab(rgb);
    return {
      rgb,
      alpha: clamp(last.alpha, 0, 1),
      okL: lab.L,
      okC: Math.hypot(lab.a, lab.b),
      hex: rgbToHex(rgb),
    };
  }

  for (let i = 0; i < ordered.length - 1; i += 1) {
    const s1 = ordered[i];
    const s2 = ordered[i + 1];
    if (pos >= s1.position && pos <= s2.position) {
      const span = s2.position - s1.position;
      const t = span <= 1e-6 ? 0 : (pos - s1.position) / span;
      const rgb = interpolateColor(hexToRgb(s1.color), hexToRgb(s2.color), t, space, hueMethod);
      const alpha = clamp(s1.alpha + (s2.alpha - s1.alpha) * t, 0, 1);
      const lab = rgbToOklab(rgb);
      return {
        rgb,
        alpha,
        okL: lab.L,
        okC: Math.hypot(lab.a, lab.b),
        hex: rgbToHex(rgb),
      };
    }
  }

  const rgb = hexToRgb(last.color);
  const lab = rgbToOklab(rgb);
  return {
    rgb,
    alpha: clamp(last.alpha, 0, 1),
    okL: lab.L,
    okC: Math.hypot(lab.a, lab.b),
    hex: rgbToHex(rgb),
  };
}

export function addStopAt(
  stops: readonly ColorStop[],
  position: number,
  space: ColorSpace,
  hueMethod: HueMethod = 'shorter',
): ColorStop[] {
  if (stops.length >= BOUNDS.maxStops) return [...stops];
  const clampedPos = roundTo(clamp(position, 0, 100), 0);
  const sample = sampleGradientAt(stops, clampedPos, space, hueMethod);
  return sortStops([
    ...stops,
    {
      id: makeStopId(),
      color: sample.hex,
      alpha: roundTo(sample.alpha, 2),
      position: clampedPos,
    },
  ]);
}

export function duplicateStop(stops: readonly ColorStop[], id: string): ColorStop[] {
  if (stops.length >= BOUNDS.maxStops) return [...stops];
  const target = stops.find((s) => s.id === id);
  if (!target) return [...stops];
  const newPos = target.position >= 94 ? Math.max(0, target.position - 6) : Math.min(100, target.position + 6);
  return sortStops([
    ...stops,
    {
      id: makeStopId(),
      color: target.color,
      alpha: target.alpha,
      position: roundTo(newPos, 0),
    },
  ]);
}

export function removeStop(stops: readonly ColorStop[], id: string): ColorStop[] {
  if (stops.length <= BOUNDS.minStops) return [...stops];
  return stops.filter((s) => s.id !== id);
}

export function buildLightnessCurves(
  stops: readonly ColorStop[],
  sampleCount = 41,
): LightnessCurveResult {
  const count = Math.max(5, Math.round(sampleCount));
  const samples: LightnessSample[] = [];
  let maxDeltaL = 0;
  let deadZonePeakPos = 50;
  let srgbMinL = 1;
  let oklabMinL = 1;
  let srgbMinChroma = 1;
  let oklabMinChroma = 1;
  let maxChromaDrop = 0;

  for (let i = 0; i < count; i += 1) {
    const pos = roundTo((i / (count - 1)) * 100, 1);
    const s = sampleGradientAt(stops, pos, 'srgb', 'shorter');
    const o = sampleGradientAt(stops, pos, 'oklab', 'shorter');

    const deltaL = Math.abs(o.okL - s.okL) * 100;
    if (deltaL > maxDeltaL) {
      maxDeltaL = deltaL;
      deadZonePeakPos = pos;
    }

    const chromaDrop = Math.max(0, o.okC - s.okC);
    if (chromaDrop > maxChromaDrop) {
      maxChromaDrop = chromaDrop;
    }

    if (s.okL < srgbMinL) srgbMinL = s.okL;
    if (o.okL < oklabMinL) oklabMinL = o.okL;
    if (s.okC < srgbMinChroma) srgbMinChroma = s.okC;
    if (o.okC < oklabMinChroma) oklabMinChroma = o.okC;

    samples.push({
      pos,
      srgbL: roundTo(s.okL * 100, 2),
      oklabL: roundTo(o.okL * 100, 2),
      srgbC: roundTo(s.okC, 4),
      oklabC: roundTo(o.okC, 4),
      srgbHex: s.hex,
      oklabHex: o.hex,
    });
  }

  const sMid = sampleGradientAt(stops, 50, 'srgb', 'shorter');
  const cMid = sampleGradientAt(stops, 50, 'oklch', 'shorter');

  return {
    samples,
    maxDeltaL: roundTo(maxDeltaL, 1),
    deadZonePeakPos: roundTo(deadZonePeakPos, 0),
    srgbMinL: roundTo(srgbMinL * 100, 1),
    oklabMinL: roundTo(oklabMinL * 100, 1),
    srgbMinChroma: roundTo(srgbMinChroma, 3),
    oklabMinChroma: roundTo(oklabMinChroma, 3),
    srgbMidChroma: roundTo(sMid.okC, 3),
    oklchMidChroma: roundTo(cMid.okC, 3),
    maxChromaDrop: roundTo(maxChromaDrop, 3),
    hasDeadZone: maxDeltaL >= 3.5 || maxChromaDrop >= 0.035,
  };
}

// WCAG 2.1 contrast math
export function blendOverBackdrop(rgb: RGB, alpha: number, backdrop: RGB = { r: 255, g: 255, b: 255 }): RGB {
  const a = clamp(alpha, 0, 1);
  return {
    r: Math.round(rgb.r * a + backdrop.r * (1 - a)),
    g: Math.round(rgb.g * a + backdrop.g * (1 - a)),
    b: Math.round(rgb.b * a + backdrop.b * (1 - a)),
  };
}

export function relativeLuminance(rgb: RGB): number {
  const lr = srgbChannelToLinear(rgb.r / 255);
  const lg = srgbChannelToLinear(rgb.g / 255);
  const lb = srgbChannelToLinear(rgb.b / 255);
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

export function contrastRatio(lum1: number, lum2: number): number {
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

function rateContrast(ratio: number): ContrastRating {
  return {
    aaLarge: ratio >= 3.0,
    aa: ratio >= 4.5,
    aaa: ratio >= 7.0,
  };
}

export function auditGradientContrast(
  config: Pick<GradientConfig, 'stops' | 'colorSpace' | 'hueMethod'>,
  sampleCount = 21,
): GradientContrastAudit {
  const whiteLum = relativeLuminance({ r: 255, g: 255, b: 255 }); // 1.0
  const darkLum = relativeLuminance({ r: 15, g: 23, b: 42 }); // #0f172a
  const count = Math.max(3, sampleCount);

  let whiteWorst = Infinity;
  let whiteWorstPos = 0;
  let whiteWorstHex = '#000000';

  let darkWorst = Infinity;
  let darkWorstPos = 0;
  let darkWorstHex = '#ffffff';

  let lumSum = 0;
  let minLuminance = 1;
  let maxLuminance = 0;

  for (let i = 0; i < count; i += 1) {
    const pos = (i / (count - 1)) * 100;
    const sample = sampleGradientAt(config.stops, pos, config.colorSpace, config.hueMethod);
    const composited = blendOverBackdrop(sample.rgb, sample.alpha);
    const lum = relativeLuminance(composited);
    const hex = rgbToHex(composited);

    lumSum += lum;
    if (lum < minLuminance) minLuminance = lum;
    if (lum > maxLuminance) maxLuminance = lum;

    const wRatio = contrastRatio(whiteLum, lum);
    if (wRatio < whiteWorst) {
      whiteWorst = wRatio;
      whiteWorstPos = roundTo(pos, 0);
      whiteWorstHex = hex;
    }

    const dRatio = contrastRatio(darkLum, lum);
    if (dRatio < darkWorst) {
      darkWorst = dRatio;
      darkWorstPos = roundTo(pos, 0);
      darkWorstHex = hex;
    }
  }

  const avgLuminance = lumSum / count;
  const whiteAvg = roundTo(contrastRatio(whiteLum, avgLuminance), 2);
  const darkAvg = roundTo(contrastRatio(darkLum, avgLuminance), 2);
  const whiteWorstRounded = roundTo(whiteWorst, 2);
  const darkWorstRounded = roundTo(darkWorst, 2);

  return {
    white: {
      textHex: '#ffffff',
      worstRatio: whiteWorstRounded,
      worstPos: whiteWorstPos,
      worstStopHex: whiteWorstHex,
      avgRatio: whiteAvg,
      worstRating: rateContrast(whiteWorstRounded),
      avgRating: rateContrast(whiteAvg),
    },
    dark: {
      textHex: '#0f172a',
      worstRatio: darkWorstRounded,
      worstPos: darkWorstPos,
      worstStopHex: darkWorstHex,
      avgRatio: darkAvg,
      worstRating: rateContrast(darkWorstRounded),
      avgRating: rateContrast(darkAvg),
    },
    recommended: whiteWorstRounded >= darkWorstRounded ? 'white' : 'dark',
    avgLuminance: roundTo(avgLuminance, 4),
    minLuminance: roundTo(minLuminance, 4),
    maxLuminance: roundTo(maxLuminance, 4),
  };
}

export function formatColorToken(hex: string, alpha: number): string {
  const safeHex = normalizeHex(hex);
  const a = clamp(alpha, 0, 1);
  if (a >= 0.999) return safeHex;
  const { r, g, b } = hexToRgb(safeHex);
  return `rgba(${r}, ${g}, ${b}, ${roundTo(a, 2)})`;
}

export function isPolarSpace(space: ColorSpace): boolean {
  return space === 'oklch' || space === 'hsl';
}

export function buildGradientValue(
  config: GradientConfig,
  options?: { overrideSpace?: ColorSpace; forceStops?: readonly ColorStop[] },
): string {
  const space = options?.overrideSpace ?? config.colorSpace;
  const stops = sortStops(options?.forceStops ?? config.stops);
  const fnName = `${config.repeating ? 'repeating-' : ''}${config.type}-gradient`;

  const spaceClause =
    space === 'srgb'
      ? ''
      : isPolarSpace(space)
        ? `in ${space} ${config.hueMethod} hue`
        : `in ${space}`;

  let headerParts: string[] = [];
  if (config.type === 'linear') {
    const deg = `${roundTo(clamp(config.angle, 0, 360), 0)}deg`;
    headerParts = spaceClause ? [deg, spaceClause] : [deg];
  } else if (config.type === 'radial') {
    const geom = `${config.radialShape} ${config.radialSize} at ${roundTo(config.posX, 0)}% ${roundTo(config.posY, 0)}%`;
    headerParts = spaceClause ? [geom, spaceClause] : [geom];
  } else {
    const geom = `from ${roundTo(clamp(config.angle, 0, 360), 0)}deg at ${roundTo(config.posX, 0)}% ${roundTo(config.posY, 0)}%`;
    headerParts = spaceClause ? [geom, spaceClause] : [geom];
  }

  const stopTokens = stops.map(
    (s) => `${formatColorToken(s.color, s.alpha)} ${roundTo(clamp(s.position, 0, 100), 1)}%`,
  );

  const header = headerParts.join(' ');
  return `${fnName}(${header}, ${stopTokens.join(', ')})`;
}

export function buildResampledCssGradient(
  config: GradientConfig,
  space: ColorSpace,
  sampleStopsCount = 17,
): string {
  const stops = sortStops(config.stops);
  const firstPos = stops[0]?.position ?? 0;
  const lastPos = stops[stops.length - 1]?.position ?? 100;
  const resampled: ColorStop[] = [];

  for (let i = 0; i < sampleStopsCount; i += 1) {
    const t = i / (sampleStopsCount - 1);
    const pos = config.repeating ? firstPos + (lastPos - firstPos) * t : t * 100;
    const s = sampleGradientAt(stops, pos, space, config.hueMethod);
    resampled.push({
      id: `rs-${i}`,
      color: s.hex,
      alpha: roundTo(s.alpha, 3),
      position: roundTo(pos, 1),
    });
  }

  return buildGradientValue(config, { overrideSpace: 'srgb', forceStops: resampled });
}

export function generateCssExport(config: GradientConfig): string {
  const modern = buildGradientValue(config);
  if (config.includeFallback && config.colorSpace !== 'srgb') {
    const fallback = buildGradientValue(config, { overrideSpace: 'srgb' });
    return `background: ${fallback};\nbackground: ${modern};`;
  }
  return `background: ${modern};`;
}

export function generateTailwindExport(config: GradientConfig): string {
  const value = buildGradientValue(config);
  const arbitrary = `bg-[${value.replace(/,\s+/g, ',').replace(/\s+/g, '_')}]`;
  const utilityBlock = `@utility gradient-custom {\n  background-image: ${value};\n}`;
  return `/* Tailwind v4 arbitrary class */\n${arbitrary}\n\n/* Or define a reusable @utility */\n${utilityBlock}`;
}

export function generateSvgExport(config: GradientConfig, width = 1200, height = 630): string {
  const w = Math.max(100, Math.round(width));
  const h = Math.max(100, Math.round(height));
  const stops = sortStops(config.stops);

  if (config.type === 'conic') {
    const slices = 72;
    const cx = roundTo((config.posX / 100) * w, 1);
    const cy = roundTo((config.posY / 100) * h, 1);
    const radius = roundTo(Math.hypot(w, h) * 1.15, 1);
    const paths: string[] = [];

    for (let i = 0; i < slices; i += 1) {
      const a0 = config.angle - 90 + (i / slices) * 360;
      const a1 = config.angle - 90 + ((i + 1.05) / slices) * 360;
      const r0 = (a0 * Math.PI) / 180;
      const r1 = (a1 * Math.PI) / 180;
      const x1 = roundTo(cx + radius * Math.cos(r0), 1);
      const y1 = roundTo(cy + radius * Math.sin(r0), 1);
      const x2 = roundTo(cx + radius * Math.cos(r1), 1);
      const y2 = roundTo(cy + radius * Math.sin(r1), 1);
      const pos = (i / (slices - 1)) * 100;
      const sample = sampleGradientAt(stops, pos, config.colorSpace, config.hueMethod);
      const opacityAttr = sample.alpha < 0.999 ? ` fill-opacity="${roundTo(sample.alpha, 2)}"` : '';
      paths.push(
        `  <path d="M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z" fill="${sample.hex}"${opacityAttr} />`,
      );
    }

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`,
      `  <!-- Conic gradient approximated with ${slices} interpolated slices (${config.colorSpace}) -->`,
      `  <defs><clipPath id="gClip"><rect width="${w}" height="${h}" /></clipPath></defs>`,
      `  <g clip-path="url(#gClip)">`,
      ...paths,
      `  </g>`,
      `</svg>`,
    ].join('\n');
  }

  // Resample stops in non-sRGB spaces so exported SVG matches the perceptual blend
  const stopLines: string[] = [];
  if (config.colorSpace === 'srgb') {
    for (const s of stops) {
      const opacity = s.alpha < 0.999 ? ` stop-opacity="${roundTo(s.alpha, 2)}"` : '';
      stopLines.push(
        `      <stop offset="${roundTo(s.position, 1)}%" stop-color="${normalizeHex(s.color)}"${opacity} />`,
      );
    }
  } else {
    const count = 17;
    for (let i = 0; i < count; i += 1) {
      const pos = (i / (count - 1)) * 100;
      const sample = sampleGradientAt(stops, pos, config.colorSpace, config.hueMethod);
      const opacity = sample.alpha < 0.999 ? ` stop-opacity="${roundTo(sample.alpha, 2)}"` : '';
      stopLines.push(
        `      <stop offset="${roundTo(pos, 1)}%" stop-color="${sample.hex}"${opacity} />`,
      );
    }
  }

  const spread = config.repeating ? ' spreadMethod="repeat"' : '';

  if (config.type === 'radial') {
    const cx = `${roundTo(config.posX, 1)}%`;
    const cy = `${roundTo(config.posY, 1)}%`;
    const r =
      config.radialSize === 'closest-side'
        ? '50%'
        : config.radialSize === 'farthest-side'
          ? '75%'
          : config.radialSize === 'closest-corner'
            ? '65%'
            : '85%';

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`,
      `  <defs>`,
      `    <radialGradient id="g" cx="${cx}" cy="${cy}" r="${r}"${spread}>`,
      ...stopLines,
      `    </radialGradient>`,
      `  </defs>`,
      `  <rect width="${w}" height="${h}" fill="url(#g)" />`,
      `</svg>`,
    ].join('\n');
  }

  // Linear gradient vector from CSS angle (0deg = bottom->top, 90deg = left->right)
  const rad = ((config.angle - 90) * Math.PI) / 180;
  const x1 = roundTo(50 - Math.cos(rad) * 50, 1);
  const y1 = roundTo(50 - Math.sin(rad) * 50, 1);
  const x2 = roundTo(50 + Math.cos(rad) * 50, 1);
  const y2 = roundTo(50 + Math.sin(rad) * 50, 1);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`,
    `  <defs>`,
    `    <linearGradient id="g" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%"${spread}>`,
    ...stopLines,
    `    </linearGradient>`,
    `  </defs>`,
    `  <rect width="${w}" height="${h}" fill="url(#g)" />`,
    `</svg>`,
  ].join('\n');
}

export function validateConfig(config: GradientConfig): ValidationErrorCode[] {
  const errors = new Set<ValidationErrorCode>();
  if (config.stops.length < BOUNDS.minStops) errors.add('tooFewStops');
  if (config.stops.length > BOUNDS.maxStops) errors.add('tooManyStops');
  if (!Number.isFinite(config.angle) || config.angle < BOUNDS.angleMin || config.angle > BOUNDS.angleMax) {
    errors.add('angleOutOfRange');
  }
  for (const s of config.stops) {
    if (!isValidHex(s.color)) errors.add('invalidHex');
    if (!Number.isFinite(s.position) || s.position < BOUNDS.posMin || s.position > BOUNDS.posMax) {
      errors.add('positionOutOfRange');
    }
    if (!Number.isFinite(s.alpha) || s.alpha < BOUNDS.alphaMin || s.alpha > BOUNDS.alphaMax) {
      errors.add('alphaOutOfRange');
    }
  }
  return Array.from(errors);
}

export function applyPreset(preset: GradientPreset): GradientConfig {
  return {
    type: preset.type,
    repeating: preset.repeating,
    colorSpace: preset.colorSpace,
    hueMethod: preset.hueMethod,
    angle: preset.angle,
    radialShape: preset.radialShape,
    radialSize: preset.radialSize,
    posX: preset.posX,
    posY: preset.posY,
    stops: preset.stops.map((s) => ({ ...s, id: makeStopId() })),
    includeFallback: true,
    showOverlay: false,
  };
}

export function createDefaultConfig(): GradientConfig {
  return applyPreset(GRADIENT_PRESETS[11]); // Aurora Veil: #0f4c5c -> #e9c46a in oklch (clearly showcases OKLab vs sRGB!)
}
