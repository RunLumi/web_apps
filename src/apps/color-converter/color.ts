export type RgbaColor = {
  r: number; // 0..255 integer
  g: number; // 0..255 integer
  b: number; // 0..255 integer
  a: number; // 0..1
};

export type HslColor = {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
  a: number; // 0..1
};

export type HsvColor = {
  h: number; // 0..360
  s: number; // 0..100
  v: number; // 0..100
  a: number; // 0..1
};

export type OklchColor = {
  l: number; // 0..1
  c: number; // >= 0
  h: number; // 0..360
  a: number; // 0..1
};

export type CmykColor = {
  c: number; // 0..100
  m: number; // 0..100
  y: number; // 0..100
  k: number; // 0..100
};

export type InputFormat = 'hex' | 'rgb' | 'hsl' | 'hsv' | 'oklch' | 'named';

export type ColorErrorCode =
  | 'empty'
  | 'tooLong'
  | 'invalidFormat'
  | 'rgbOutOfRange'
  | 'hslOutOfRange'
  | 'hsvOutOfRange'
  | 'oklchOutOfRange'
  | 'alphaOutOfRange';

export type ParsedColor = {
  rgba: RgbaColor;
  inputFormat: InputFormat;
  outOfGamut: boolean;
  sourceOklch?: OklchColor;
  matchedName?: string;
};

export type ParseResult =
  | { ok: true; value: ParsedColor }
  | { ok: false; error: ColorErrorCode };

export type WcagLevel = 'AAA' | 'AA' | 'AA_LARGE' | 'FAIL';

export type ContrastResult = {
  ratio: number;
  level: WcagLevel;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
};

export type FormattedColor = {
  hex: string;
  hex6: string;
  rgb: string;
  rgbModern: string;
  hsl: string;
  hsv: string;
  oklch: string;
  cmyk: string;
  cssSwatch: string;
};

export type ColorPreset = {
  id: 'indigo' | 'emerald' | 'amber' | 'rose' | 'slate';
  hex: string;
};

export const DEFAULT_HEX = '#4f46e5';

export const MAX_INPUT_LENGTH = 200;

export const COLOR_PRESETS: readonly ColorPreset[] = [
  { id: 'indigo', hex: '#4f46e5' },
  { id: 'emerald', hex: '#10b981' },
  { id: 'amber', hex: '#f59e0b' },
  { id: 'rose', hex: '#f43f5e' },
  { id: 'slate', hex: '#64748b' },
];

const CSS_NAMED_COLORS: Readonly<Record<string, string>> = {
  aliceblue: '#f0f8ff',
  antiquewhite: '#faebd7',
  aqua: '#00ffff',
  aquamarine: '#7fffd4',
  azure: '#f0ffff',
  beige: '#f5f5dc',
  bisque: '#ffe4c4',
  black: '#000000',
  blanchedalmond: '#ffebcd',
  blue: '#0000ff',
  blueviolet: '#8a2be2',
  brown: '#a52a2a',
  burlywood: '#deb887',
  cadetblue: '#5f9ea0',
  chartreuse: '#7fff00',
  chocolate: '#d2691e',
  coral: '#ff7f50',
  cornflowerblue: '#6495ed',
  cornsilk: '#fff8dc',
  crimson: '#dc143c',
  cyan: '#00ffff',
  darkblue: '#00008b',
  darkcyan: '#008b8b',
  darkgoldenrod: '#b8860b',
  darkgray: '#a9a9a9',
  darkgreen: '#006400',
  darkgrey: '#a9a9a9',
  darkkhaki: '#bdb76b',
  darkmagenta: '#8b008b',
  darkolivegreen: '#556b2f',
  darkorange: '#ff8c00',
  darkorchid: '#9932cc',
  darkred: '#8b0000',
  darksalmon: '#e9967a',
  darkseagreen: '#8fbc8f',
  darkslateblue: '#483d8b',
  darkslategray: '#2f4f4f',
  darkslategrey: '#2f4f4f',
  darkturquoise: '#00ced1',
  darkviolet: '#9400d3',
  deeppink: '#ff1493',
  deepskyblue: '#00bfff',
  dimgray: '#696969',
  dimgrey: '#696969',
  dodgerblue: '#1e90ff',
  firebrick: '#b22222',
  floralwhite: '#fffaf0',
  forestgreen: '#228b22',
  fuchsia: '#ff00ff',
  gainsboro: '#dcdcdc',
  ghostwhite: '#f8f8ff',
  gold: '#ffd700',
  goldenrod: '#daa520',
  gray: '#808080',
  green: '#008000',
  greenyellow: '#adff2f',
  grey: '#808080',
  honeydew: '#f0fff0',
  hotpink: '#ff69b4',
  indianred: '#cd5c5c',
  indigo: '#4b0082',
  ivory: '#fffff0',
  khaki: '#f0e68c',
  lavender: '#e6e6fa',
  lavenderblush: '#fff0f5',
  lawngreen: '#7cfc00',
  lemonchiffon: '#fffacd',
  lightblue: '#add8e6',
  lightcoral: '#f08080',
  lightcyan: '#e0ffff',
  lightgoldenrodyellow: '#fafad2',
  lightgray: '#d3d3d3',
  lightgreen: '#90ee90',
  lightgrey: '#d3d3d3',
  lightpink: '#ffb6c1',
  lightsalmon: '#ffa07a',
  lightseagreen: '#20b2aa',
  lightskyblue: '#87cefa',
  lightslategray: '#778899',
  lightslategrey: '#778899',
  lightsteelblue: '#b0c4de',
  lightyellow: '#ffffe0',
  lime: '#00ff00',
  limegreen: '#32cd32',
  linen: '#faf0e6',
  magenta: '#ff00ff',
  maroon: '#800000',
  mediumaquamarine: '#66cdaa',
  mediumblue: '#0000cd',
  mediumorchid: '#ba55d3',
  mediumpurple: '#9370db',
  mediumseagreen: '#3cb371',
  mediumslateblue: '#7b68ee',
  mediumspringgreen: '#00fa9a',
  mediumturquoise: '#48d1cc',
  mediumvioletred: '#c71585',
  midnightblue: '#191970',
  mintcream: '#f5fffa',
  mistyrose: '#ffe4e1',
  moccasin: '#ffe4b5',
  navajowhite: '#ffdead',
  navy: '#000080',
  oldlace: '#fdf5e6',
  olive: '#808000',
  olivedrab: '#6b8e23',
  orange: '#ffa500',
  orangered: '#ff4500',
  orchid: '#da70d6',
  palegoldenrod: '#eee8aa',
  palegreen: '#98fb98',
  paleturquoise: '#afeeee',
  palevioletred: '#db7093',
  papayawhip: '#ffefd5',
  peachpuff: '#ffdab9',
  peru: '#cd853f',
  pink: '#ffc0cb',
  plum: '#dda0dd',
  powderblue: '#b0e0e6',
  purple: '#800080',
  rebeccapurple: '#663399',
  red: '#ff0000',
  rosybrown: '#bc8f8f',
  royalblue: '#4169e1',
  saddlebrown: '#8b4513',
  salmon: '#fa8072',
  sandybrown: '#f4a460',
  seagreen: '#2e8b57',
  seashell: '#fff5ee',
  sienna: '#a0522d',
  silver: '#c0c0c0',
  skyblue: '#87ceeb',
  slateblue: '#6a5acd',
  slategray: '#708090',
  slategrey: '#708090',
  snow: '#fffafa',
  springgreen: '#00ff7f',
  steelblue: '#4682b4',
  tan: '#d2b48c',
  teal: '#008080',
  thistle: '#d8bfd8',
  tomato: '#ff6347',
  turquoise: '#40e0d0',
  violet: '#ee82ee',
  wheat: '#f5deb3',
  white: '#ffffff',
  whitesmoke: '#f5f5f5',
  yellow: '#ffff00',
  yellowgreen: '#9acd32',
};

const GAMUT_EPSILON = 1e-4;
const NUM_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function normalizeHue(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function toHexByte(value: number): string {
  return clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0');
}

function formatAlpha(a: number): string {
  return String(roundTo(clamp(a, 0, 1), 3));
}

export function srgbToLinear(c: number): number {
  const clamped = clamp(c, 0, 1);
  return clamped <= 0.04045 ? clamped / 12.92 : ((clamped + 0.055) / 1.055) ** 2.4;
}

export function linearToSrgb(c: number): number {
  const sign = c < 0 ? -1 : 1;
  const abs = Math.abs(c);
  if (abs <= 0.0031308) return 12.92 * c;
  return sign * (1.055 * abs ** (1 / 2.4) - 0.055);
}

function linearSrgbToOklab(r: number, g: number, b: number): [number, number, number] {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return [
    0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  ];
}

function oklabToLinearSrgb(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

function isLinearInGamut(r: number, g: number, b: number): boolean {
  return (
    r >= -GAMUT_EPSILON &&
    r <= 1 + GAMUT_EPSILON &&
    g >= -GAMUT_EPSILON &&
    g <= 1 + GAMUT_EPSILON &&
    b >= -GAMUT_EPSILON &&
    b <= 1 + GAMUT_EPSILON
  );
}

export function rgbaToOklch(rgba: RgbaColor): OklchColor {
  const lr = srgbToLinear(rgba.r / 255);
  const lg = srgbToLinear(rgba.g / 255);
  const lb = srgbToLinear(rgba.b / 255);
  const [L, a, b] = linearSrgbToOklab(lr, lg, lb);
  const c = Math.sqrt(a * a + b * b);
  const h = c < 1e-6 ? 0 : normalizeHue((Math.atan2(b, a) * 180) / Math.PI);
  return {
    l: clamp(L, 0, 1),
    c: Math.max(0, c),
    h,
    a: clamp(rgba.a, 0, 1),
  };
}

export function oklchToRgba(oklch: OklchColor): { rgba: RgbaColor; outOfGamut: boolean } {
  const alpha = clamp(oklch.a, 0, 1);
  const hRad = (oklch.h * Math.PI) / 180;
  const rawA = oklch.c * Math.cos(hRad);
  const rawB = oklch.c * Math.sin(hRad);
  const [rawR, rawG, rawBch] = oklabToLinearSrgb(oklch.l, rawA, rawB);

  const inGamut = isLinearInGamut(rawR, rawG, rawBch);
  let lr = rawR;
  let lg = rawG;
  let lb = rawBch;

  if (!inGamut) {
    const clampedL = clamp(oklch.l, 0, 1);
    if (clampedL <= 0) {
      lr = 0;
      lg = 0;
      lb = 0;
    } else if (clampedL >= 1) {
      lr = 1;
      lg = 1;
      lb = 1;
    } else {
      // Binary search chroma downward to find the closest in-gamut sRGB color at same L and H.
      let low = 0;
      let high = oklch.c;
      let best: [number, number, number] = oklabToLinearSrgb(clampedL, 0, 0);
      for (let i = 0; i < 24; i += 1) {
        const mid = (low + high) / 2;
        const candidate = oklabToLinearSrgb(clampedL, mid * Math.cos(hRad), mid * Math.sin(hRad));
        if (isLinearInGamut(candidate[0], candidate[1], candidate[2])) {
          best = candidate;
          low = mid;
        } else {
          high = mid;
        }
      }
      [lr, lg, lb] = best;
    }
  }

  return {
    rgba: {
      r: clamp(Math.round(clamp(linearToSrgb(lr), 0, 1) * 255), 0, 255),
      g: clamp(Math.round(clamp(linearToSrgb(lg), 0, 1) * 255), 0, 255),
      b: clamp(Math.round(clamp(linearToSrgb(lb), 0, 1) * 255), 0, 255),
      a: alpha,
    },
    outOfGamut: !inGamut,
  };
}

export function rgbaToHsl(rgba: RgbaColor): HslColor {
  const r = clamp(rgba.r, 0, 255) / 255;
  const g = clamp(rgba.g, 0, 255) / 255;
  const b = clamp(rgba.b, 0, 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
        break;
      case g:
        h = ((b - r) / d + 2) * 60;
        break;
      default:
        h = ((r - g) / d + 4) * 60;
        break;
    }
  }

  return {
    h: normalizeHue(h),
    s: s * 100,
    l: l * 100,
    a: clamp(rgba.a, 0, 1),
  };
}

export function hslToRgba(hsl: HslColor): RgbaColor {
  const h = normalizeHue(hsl.h);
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
    r: clamp(Math.round((r1 + m) * 255), 0, 255),
    g: clamp(Math.round((g1 + m) * 255), 0, 255),
    b: clamp(Math.round((b1 + m) * 255), 0, 255),
    a: clamp(hsl.a, 0, 1),
  };
}

export function rgbaToHsv(rgba: RgbaColor): HsvColor {
  const r = clamp(rgba.r, 0, 255) / 255;
  const g = clamp(rgba.g, 0, 255) / 255;
  const b = clamp(rgba.b, 0, 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
        break;
      case g:
        h = ((b - r) / d + 2) * 60;
        break;
      default:
        h = ((r - g) / d + 4) * 60;
        break;
    }
  }

  return {
    h: normalizeHue(h),
    s: max === 0 ? 0 : (d / max) * 100,
    v: max * 100,
    a: clamp(rgba.a, 0, 1),
  };
}

export function hsvToRgba(hsv: HsvColor): RgbaColor {
  const h = normalizeHue(hsv.h);
  const s = clamp(hsv.s, 0, 100) / 100;
  const v = clamp(hsv.v, 0, 100) / 100;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;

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
    r: clamp(Math.round((r1 + m) * 255), 0, 255),
    g: clamp(Math.round((g1 + m) * 255), 0, 255),
    b: clamp(Math.round((b1 + m) * 255), 0, 255),
    a: clamp(hsv.a, 0, 1),
  };
}

export function rgbaToCmyk(rgba: RgbaColor): CmykColor {
  const r = clamp(rgba.r, 0, 255) / 255;
  const g = clamp(rgba.g, 0, 255) / 255;
  const b = clamp(rgba.b, 0, 255) / 255;
  const max = Math.max(r, g, b);
  const k = 1 - max;

  if (k >= 1) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }

  const denom = 1 - k;
  return {
    c: ((1 - r - k) / denom) * 100,
    m: ((1 - g - k) / denom) * 100,
    y: ((1 - b - k) / denom) * 100,
    k: k * 100,
  };
}

export function rgbaToHex(rgba: RgbaColor, includeAlpha = true): string {
  const base = `#${toHexByte(rgba.r)}${toHexByte(rgba.g)}${toHexByte(rgba.b)}`;
  if (!includeAlpha || rgba.a >= 0.9995) {
    return base;
  }
  return `${base}${toHexByte(rgba.a * 255)}`;
}

export function formatColor(rgba: RgbaColor): FormattedColor {
  const hex6 = rgbaToHex(rgba, false);
  const hex = rgbaToHex(rgba, true);
  const hasAlpha = rgba.a < 0.9995;
  const aStr = formatAlpha(rgba.a);

  const r = clamp(Math.round(rgba.r), 0, 255);
  const g = clamp(Math.round(rgba.g), 0, 255);
  const b = clamp(Math.round(rgba.b), 0, 255);

  const rgb = hasAlpha ? `rgba(${r}, ${g}, ${b}, ${aStr})` : `rgb(${r}, ${g}, ${b})`;
  const rgbModern = hasAlpha ? `rgb(${r} ${g} ${b} / ${aStr})` : `rgb(${r} ${g} ${b})`;

  const hslVal = rgbaToHsl(rgba);
  const hHsl = Math.round(hslVal.h) % 360;
  const sHsl = Math.round(hslVal.s);
  const lHsl = Math.round(hslVal.l);
  const hsl = hasAlpha
    ? `hsl(${hHsl}, ${sHsl}%, ${lHsl}%, ${aStr})`
    : `hsl(${hHsl}, ${sHsl}%, ${lHsl}%)`;

  const hsvVal = rgbaToHsv(rgba);
  const hHsv = Math.round(hsvVal.h) % 360;
  const sHsv = Math.round(hsvVal.s);
  const vHsv = Math.round(hsvVal.v);
  const hsv = hasAlpha
    ? `hsv(${hHsv}, ${sHsv}%, ${vHsv}%, ${aStr})`
    : `hsv(${hHsv}, ${sHsv}%, ${vHsv}%)`;

  const oklchVal = rgbaToOklch(rgba);
  const lOk = roundTo(oklchVal.l, 3).toFixed(3);
  const cOk = roundTo(oklchVal.c, 3).toFixed(3);
  const hOk = roundTo(oklchVal.h, 1).toFixed(1);
  const oklch = hasAlpha
    ? `oklch(${lOk} ${cOk} ${hOk} / ${aStr})`
    : `oklch(${lOk} ${cOk} ${hOk})`;

  const cmykVal = rgbaToCmyk(rgba);
  const cmyk = `cmyk(${Math.round(cmykVal.c)}%, ${Math.round(cmykVal.m)}%, ${Math.round(cmykVal.y)}%, ${Math.round(cmykVal.k)}%)`;

  return {
    hex,
    hex6,
    rgb,
    rgbModern,
    hsl,
    hsv,
    oklch,
    cmyk,
    cssSwatch: hasAlpha ? `rgba(${r}, ${g}, ${b}, ${aStr})` : hex6,
  };
}

export function relativeLuminance(rgba: RgbaColor): number {
  const lr = srgbToLinear(rgba.r / 255);
  const lg = srgbToLinear(rgba.g / 255);
  const lb = srgbToLinear(rgba.b / 255);
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function compositeOver(fg: RgbaColor, bg: RgbaColor): RgbaColor {
  const a = clamp(fg.a, 0, 1);
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

export function contrastRatio(foreground: RgbaColor, background: RgbaColor): number {
  const effectiveFg = foreground.a < 0.9995 ? compositeOver(foreground, background) : foreground;
  const l1 = relativeLuminance(effectiveFg);
  const l2 = relativeLuminance(background);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function evaluateContrast(foreground: RgbaColor, background: RgbaColor): ContrastResult {
  const ratio = contrastRatio(foreground, background);
  const aaaNormal = ratio >= 7;
  const aaNormal = ratio >= 4.5;
  const aaaLarge = ratio >= 4.5;
  const aaLarge = ratio >= 3;
  const level: WcagLevel = aaaNormal ? 'AAA' : aaNormal ? 'AA' : aaLarge ? 'AA_LARGE' : 'FAIL';
  return {
    ratio,
    level,
    aaNormal,
    aaLarge,
    aaaNormal,
    aaaLarge,
  };
}

export function generateTintsAndShades(rgba: RgbaColor): { tints: string[]; shades: string[] } {
  const tintFactors = [0.85, 0.68, 0.5, 0.34, 0.18];
  const shadeFactors = [0.16, 0.32, 0.48, 0.64, 0.8];

  const tints = tintFactors.map((t) =>
    rgbaToHex(
      {
        r: Math.round(rgba.r + (255 - rgba.r) * t),
        g: Math.round(rgba.g + (255 - rgba.g) * t),
        b: Math.round(rgba.b + (255 - rgba.b) * t),
        a: 1,
      },
      false,
    ),
  );

  const shades = shadeFactors.map((s) =>
    rgbaToHex(
      {
        r: Math.round(rgba.r * (1 - s)),
        g: Math.round(rgba.g * (1 - s)),
        b: Math.round(rgba.b * (1 - s)),
        a: 1,
      },
      false,
    ),
  );

  return { tints, shades };
}

function parseAlphaToken(raw: string): number | null {
  const token = raw.trim().toLowerCase();
  if (token.endsWith('%')) {
    const numStr = token.slice(0, -1);
    if (!NUM_PATTERN.test(numStr)) return null;
    const pct = Number(numStr);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return null;
    return pct / 100;
  }
  if (!NUM_PATTERN.test(token)) return null;
  const val = Number(token);
  if (!Number.isFinite(val) || val < 0 || val > 1) return null;
  return val;
}

function parseAngleToken(raw: string): number | null {
  const token = raw.trim().toLowerCase();
  if (token === 'none') return 0;

  let value: number;
  if (token.endsWith('deg')) {
    const s = token.slice(0, -3);
    if (!NUM_PATTERN.test(s)) return null;
    value = Number(s);
  } else if (token.endsWith('rad')) {
    const s = token.slice(0, -3);
    if (!NUM_PATTERN.test(s)) return null;
    value = (Number(s) * 180) / Math.PI;
  } else if (token.endsWith('turn')) {
    const s = token.slice(0, -4);
    if (!NUM_PATTERN.test(s)) return null;
    value = Number(s) * 360;
  } else if (token.endsWith('grad')) {
    const s = token.slice(0, -4);
    if (!NUM_PATTERN.test(s)) return null;
    value = Number(s) * 0.9;
  } else if (NUM_PATTERN.test(token)) {
    value = Number(token);
  } else {
    return null;
  }

  return Number.isFinite(value) ? normalizeHue(value) : null;
}

function splitFunctionArgs(body: string): { channels: string[]; alphaRaw?: string } | null {
  const trimmed = body.trim();
  if (!trimmed) return null;

  if (trimmed.includes('/')) {
    const slashParts = trimmed.split('/');
    if (slashParts.length !== 2) return null;
    const channelPart = slashParts[0].trim();
    const alphaRaw = slashParts[1].trim();
    if (!channelPart || !alphaRaw) return null;
    const channels = channelPart.includes(',')
      ? channelPart.split(',').map((p) => p.trim())
      : channelPart.split(/\s+/);
    if (channels.length !== 3) return null;
    return { channels, alphaRaw };
  }

  if (trimmed.includes(',')) {
    const parts = trimmed.split(',').map((p) => p.trim());
    if (parts.some((p) => !p)) return null;
    if (parts.length === 3) return { channels: parts };
    if (parts.length === 4) return { channels: parts.slice(0, 3), alphaRaw: parts[3] };
    return null;
  }

  const parts = trimmed.split(/\s+/);
  if (parts.length === 3) return { channels: parts };
  return null;
}

function parseHex(raw: string): ParseResult | null {
  const hex = raw.startsWith('#') ? raw.slice(1) : raw;
  if (!/^[0-9a-f]+$/i.test(hex)) return null;

  let r: number;
  let g: number;
  let b: number;
  let a = 1;

  if (hex.length === 3 || hex.length === 4) {
    r = parseInt(hex[0] + hex[0], 16);
    g = parseInt(hex[1] + hex[1], 16);
    b = parseInt(hex[2] + hex[2], 16);
    if (hex.length === 4) {
      a = parseInt(hex[3] + hex[3], 16) / 255;
    }
  } else if (hex.length === 6 || hex.length === 8) {
    r = parseInt(hex.slice(0, 2), 16);
    g = parseInt(hex.slice(2, 4), 16);
    b = parseInt(hex.slice(4, 6), 16);
    if (hex.length === 8) {
      a = parseInt(hex.slice(6, 8), 16) / 255;
    }
  } else {
    return null;
  }

  return {
    ok: true,
    value: {
      rgba: { r, g, b, a },
      inputFormat: 'hex',
      outOfGamut: false,
    },
  };
}

function parseRgbChannel(raw: string): number | null {
  const token = raw.trim().toLowerCase();
  if (token.endsWith('%')) {
    const s = token.slice(0, -1);
    if (!NUM_PATTERN.test(s)) return null;
    const pct = Number(s);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return null;
    return Math.round((pct / 100) * 255);
  }
  if (!NUM_PATTERN.test(token)) return null;
  const val = Number(token);
  if (!Number.isFinite(val) || val < 0 || val > 255) return null;
  return Math.round(val);
}

function parsePercentToken(raw: string): number | null {
  const token = raw.trim().toLowerCase();
  if (!token.endsWith('%')) return null;
  const s = token.slice(0, -1);
  if (!NUM_PATTERN.test(s)) return null;
  const val = Number(s);
  if (!Number.isFinite(val) || val < 0 || val > 100) return null;
  return val;
}

function parseRgbFunction(body: string): ParseResult {
  const split = splitFunctionArgs(body);
  if (!split) return { ok: false, error: 'invalidFormat' };

  const r = parseRgbChannel(split.channels[0]);
  const g = parseRgbChannel(split.channels[1]);
  const b = parseRgbChannel(split.channels[2]);
  if (r === null || g === null || b === null) {
    return { ok: false, error: 'rgbOutOfRange' };
  }

  let a = 1;
  if (split.alphaRaw !== undefined) {
    const parsedAlpha = parseAlphaToken(split.alphaRaw);
    if (parsedAlpha === null) return { ok: false, error: 'alphaOutOfRange' };
    a = parsedAlpha;
  }

  return {
    ok: true,
    value: {
      rgba: { r, g, b, a },
      inputFormat: 'rgb',
      outOfGamut: false,
    },
  };
}

function parseHslFunction(body: string): ParseResult {
  const split = splitFunctionArgs(body);
  if (!split) return { ok: false, error: 'invalidFormat' };

  const h = parseAngleToken(split.channels[0]);
  const s = parsePercentToken(split.channels[1]);
  const l = parsePercentToken(split.channels[2]);
  if (h === null || s === null || l === null) {
    return { ok: false, error: 'hslOutOfRange' };
  }

  let a = 1;
  if (split.alphaRaw !== undefined) {
    const parsedAlpha = parseAlphaToken(split.alphaRaw);
    if (parsedAlpha === null) return { ok: false, error: 'alphaOutOfRange' };
    a = parsedAlpha;
  }

  return {
    ok: true,
    value: {
      rgba: hslToRgba({ h, s, l, a }),
      inputFormat: 'hsl',
      outOfGamut: false,
    },
  };
}

function parseHsvFunction(body: string): ParseResult {
  const split = splitFunctionArgs(body);
  if (!split) return { ok: false, error: 'invalidFormat' };

  const h = parseAngleToken(split.channels[0]);
  const s = parsePercentToken(split.channels[1]);
  const v = parsePercentToken(split.channels[2]);
  if (h === null || s === null || v === null) {
    return { ok: false, error: 'hsvOutOfRange' };
  }

  let a = 1;
  if (split.alphaRaw !== undefined) {
    const parsedAlpha = parseAlphaToken(split.alphaRaw);
    if (parsedAlpha === null) return { ok: false, error: 'alphaOutOfRange' };
    a = parsedAlpha;
  }

  return {
    ok: true,
    value: {
      rgba: hsvToRgba({ h, s, v, a }),
      inputFormat: 'hsv',
      outOfGamut: false,
    },
  };
}

function parseOklchFunction(body: string): ParseResult {
  const split = splitFunctionArgs(body);
  if (!split) return { ok: false, error: 'invalidFormat' };

  const lRaw = split.channels[0].trim().toLowerCase();
  let l: number;
  if (lRaw.endsWith('%')) {
    const numStr = lRaw.slice(0, -1);
    if (!NUM_PATTERN.test(numStr)) return { ok: false, error: 'oklchOutOfRange' };
    const pct = Number(numStr);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      return { ok: false, error: 'oklchOutOfRange' };
    }
    l = pct / 100;
  } else {
    if (!NUM_PATTERN.test(lRaw)) return { ok: false, error: 'oklchOutOfRange' };
    l = Number(lRaw);
    if (!Number.isFinite(l) || l < 0 || l > 1) {
      return { ok: false, error: 'oklchOutOfRange' };
    }
  }

  const cRaw = split.channels[1].trim().toLowerCase();
  let c: number;
  if (cRaw.endsWith('%')) {
    const numStr = cRaw.slice(0, -1);
    if (!NUM_PATTERN.test(numStr)) return { ok: false, error: 'oklchOutOfRange' };
    const pct = Number(numStr);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      return { ok: false, error: 'oklchOutOfRange' };
    }
    c = (pct / 100) * 0.4;
  } else {
    if (!NUM_PATTERN.test(cRaw)) return { ok: false, error: 'oklchOutOfRange' };
    c = Number(cRaw);
    if (!Number.isFinite(c) || c < 0 || c > 1) {
      return { ok: false, error: 'oklchOutOfRange' };
    }
  }

  const h = parseAngleToken(split.channels[2]);
  if (h === null) return { ok: false, error: 'oklchOutOfRange' };

  let a = 1;
  if (split.alphaRaw !== undefined) {
    const parsedAlpha = parseAlphaToken(split.alphaRaw);
    if (parsedAlpha === null) return { ok: false, error: 'alphaOutOfRange' };
    a = parsedAlpha;
  }

  const sourceOklch: OklchColor = { l, c, h, a };
  const converted = oklchToRgba(sourceOklch);

  return {
    ok: true,
    value: {
      rgba: converted.rgba,
      inputFormat: 'oklch',
      outOfGamut: converted.outOfGamut,
      sourceOklch,
    },
  };
}

export function parseColor(input: string): ParseResult {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: 'empty' };
  if (trimmed.length > MAX_INPUT_LENGTH) return { ok: false, error: 'tooLong' };

  const lower = trimmed.toLowerCase();

  // Named CSS colors
  const namedHex = CSS_NAMED_COLORS[lower];
  if (namedHex) {
    const parsed = parseHex(namedHex);
    if (parsed && parsed.ok) {
      return {
        ok: true,
        value: {
          ...parsed.value,
          inputFormat: 'named',
          matchedName: lower,
        },
      };
    }
  }

  // Hex (#rgb, #rgba, #rrggbb, #rrggbbaa, or bare hex without #)
  if (lower.startsWith('#') || /^[0-9a-f]{3,4}$|^[0-9a-f]{6}$|^[0-9a-f]{8}$/i.test(lower)) {
    const parsed = parseHex(lower);
    if (parsed) return parsed;
    return { ok: false, error: 'invalidFormat' };
  }

  // Functional notations
  const fnMatch = /^([a-z]+)\(([^()]*)\)$/i.exec(lower);
  if (fnMatch) {
    const name = fnMatch[1];
    const body = fnMatch[2];
    if (name === 'rgb' || name === 'rgba') return parseRgbFunction(body);
    if (name === 'hsl' || name === 'hsla') return parseHslFunction(body);
    if (name === 'hsv' || name === 'hsb') return parseHsvFunction(body);
    if (name === 'oklch') return parseOklchFunction(body);
  }

  return { ok: false, error: 'invalidFormat' };
}
