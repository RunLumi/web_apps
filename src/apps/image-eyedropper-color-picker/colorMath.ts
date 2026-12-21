export type Rgb = {
  r: number;
  g: number;
  b: number;
};

export type Rgba = Rgb & {
  a: number;
};

export type LinearRgb = {
  r: number;
  g: number;
  b: number;
};

export type Hsl = {
  h: number;
  s: number;
  l: number;
};

export type Hsv = {
  h: number;
  s: number;
  v: number;
};

export type Cmyk = {
  c: number;
  m: number;
  y: number;
  k: number;
};

export type Oklab = {
  l: number;
  a: number;
  b: number;
};

export type Oklch = {
  l: number;
  c: number;
  h: number;
};

export type SampleRadius = 0 | 1 | 2 | 4;

export type CvdMode = 'normal' | 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia';

export type ExportFormat = 'css' | 'tailwind' | 'json' | 'scss';

export type DemoSceneId = 'sunset' | 'botanical' | 'bauhaus';

export type ContrastGrade = 'AAA' | 'AA' | 'AA Large' | 'Fail';

export type ContrastReport = {
  ratio: number;
  levelNormal: 'AAA' | 'AA' | 'Fail';
  levelLarge: 'AAA' | 'AA' | 'Fail';
  badge: ContrastGrade;
  apcaLc: number;
};

export type CssNamedColorMatch = {
  name: string;
  hex: string;
  rgb: Rgb;
  distance: number;
};

export type ColorFormats = {
  rgb: Rgb;
  linear: LinearRgb;
  hex: string;
  hsl: Hsl;
  hsv: Hsv;
  cmyk: Cmyk;
  oklab: Oklab;
  oklch: Oklch;
  rgbText: string;
  hslText: string;
  hsvText: string;
  cmykText: string;
  oklabText: string;
  oklchText: string;
  nearest: CssNamedColorMatch;
  whiteContrast: ContrastReport;
  blackContrast: ContrastReport;
  bestInk: '#000000' | '#FFFFFF';
};

export type PinnedColor = {
  id: string;
  x: number;
  y: number;
  rgb: Rgb;
  hex: string;
  nearestName: string;
};

export type PaletteSwatch = {
  rgb: Rgb;
  hex: string;
  count: number;
  share: number;
  nearestName: string;
  textColor: '#000000' | '#FFFFFF';
};

export type ExportSwatch = {
  name: string;
  hex: string;
  rgb: Rgb;
  oklch: string;
  subtitle: string;
  textColor: '#000000' | '#FFFFFF';
};

export type SampleResult = {
  rgb: Rgb;
  alpha: number;
  sampleCount: number;
};

export type LoupeGrid = {
  pixels: (string | null)[];
  centerIndex: number;
  size: number;
};

export type FileValidationResult =
  | { ok: true }
  | { ok: false; code: 'empty' | 'tooLarge' | 'type' };

export const ACCEPTED_IMAGE_MIMES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
];

export const ACCEPTED_IMAGE_EXTENSIONS: readonly string[] = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.svg',
];

export const MAX_IMAGE_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_PINNED_COLORS = 16;
export const SAMPLE_RADII: readonly SampleRadius[] = [0, 1, 2, 4];
export const LOUPE_GRID_SIZE = 11;
export const PALETTE_MIN_COUNT = 6;
export const PALETTE_MAX_COUNT = 10;
export const DEFAULT_PALETTE_COUNT = 8;
export const DEMO_WIDTH = 960;
export const DEMO_HEIGHT = 600;
export const CVD_MODES: readonly CvdMode[] = [
  'normal',
  'protanopia',
  'deuteranopia',
  'tritanopia',
  'achromatopsia',
];
export const EXPORT_FORMATS: readonly ExportFormat[] = ['css', 'tailwind', 'json', 'scss'];
export const DEMO_SCENE_IDS: readonly DemoSceneId[] = ['sunset', 'botanical', 'bauhaus'];

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizeRgb(rgb: Rgb): Rgb {
  return {
    r: Math.round(clamp(rgb.r, 0, 255)),
    g: Math.round(clamp(rgb.g, 0, 255)),
    b: Math.round(clamp(rgb.b, 0, 255)),
  };
}

export function rgbToHex(rgb: Rgb): string {
  const n = normalizeRgb(rgb);
  const toHex = (c: number) => c.toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(n.r)}${toHex(n.g)}${toHex(n.b)}`;
}

export function parseHex(input: string): Rgb | null {
  const trimmed = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    return {
      r: parseInt(trimmed[0] + trimmed[0], 16),
      g: parseInt(trimmed[1] + trimmed[1], 16),
      b: parseInt(trimmed[2] + trimmed[2], 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return {
      r: parseInt(trimmed.slice(0, 2), 16),
      g: parseInt(trimmed.slice(2, 4), 16),
      b: parseInt(trimmed.slice(4, 6), 16),
    };
  }
  return null;
}

export function srgbChannelToLinear(channel8: number): number {
  const c = clamp(channel8, 0, 255) / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearToSrgbChannel(linear: number): number {
  const c = clamp(linear, 0, 1);
  const srgb = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(clamp(srgb * 255, 0, 255));
}

export function rgbToLinear(rgb: Rgb): LinearRgb {
  return {
    r: srgbChannelToLinear(rgb.r),
    g: srgbChannelToLinear(rgb.g),
    b: srgbChannelToLinear(rgb.b),
  };
}

export function linearToRgb(linear: LinearRgb): Rgb {
  return {
    r: linearToSrgbChannel(linear.r),
    g: linearToSrgbChannel(linear.g),
    b: linearToSrgbChannel(linear.b),
  };
}

export function rgbToHsl(rgb: Rgb): Hsl {
  const n = normalizeRgb(rgb);
  const r = n.r / 255;
  const g = n.g / 255;
  const b = n.b / 255;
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
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      default:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }

  return {
    h: Math.round(h * 360) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function rgbToHsv(rgb: Rgb): Hsv {
  const n = normalizeRgb(rgb);
  const r = n.r / 255;
  const g = n.g / 255;
  const b = n.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;

  if (d !== 0) {
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      default:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }

  return {
    h: Math.round(h * 360) % 360,
    s: Math.round(s * 100),
    v: Math.round(v * 100),
  };
}

export function rgbToCmyk(rgb: Rgb): Cmyk {
  const n = normalizeRgb(rgb);
  const r = n.r / 255;
  const g = n.g / 255;
  const b = n.b / 255;
  const k = 1 - Math.max(r, g, b);
  if (k >= 1 - 1e-9) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }
  const inv = 1 - k;
  return {
    c: Math.round(((1 - r - k) / inv) * 100),
    m: Math.round(((1 - g - k) / inv) * 100),
    y: Math.round(((1 - b - k) / inv) * 100),
    k: Math.round(k * 100),
  };
}

// Björn Ottosson OKLab matrices (exact sRGB -> linear -> LMS -> OKLab)
export function rgbToOklab(rgb: Rgb): Oklab {
  const lin = rgbToLinear(rgb);
  const l = 0.4122214708 * lin.r + 0.5363325363 * lin.g + 0.0514459929 * lin.b;
  const m = 0.2119034982 * lin.r + 0.6806995451 * lin.g + 0.1073969566 * lin.b;
  const s = 0.0883024619 * lin.r + 0.2817188376 * lin.g + 0.6299787005 * lin.b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return {
    l: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

export function oklabToRgb(lab: Oklab): Rgb {
  const l_ = lab.l + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m_ = lab.l - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s_ = lab.l - 0.0894841775 * lab.a - 1.291485548 * lab.b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return linearToRgb({ r, g, b });
}

export function oklabToOklch(lab: Oklab): Oklch {
  const c = Math.hypot(lab.a, lab.b);
  let h = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (h < 0) h += 360;
  if (c < 1e-5) h = 0;
  return { l: lab.l, c, h };
}

export function oklchToRgb(lch: Oklch): Rgb {
  const rad = (lch.h * Math.PI) / 180;
  return oklabToRgb({
    l: lch.l,
    a: lch.c * Math.cos(rad),
    b: lch.c * Math.sin(rad),
  });
}

export function rgbToOklch(rgb: Rgb): Oklch {
  return oklabToOklch(rgbToOklab(rgb));
}

export function formatRgbCss(rgb: Rgb): string {
  const n = normalizeRgb(rgb);
  return `rgb(${n.r}, ${n.g}, ${n.b})`;
}

export function formatHslCss(hsl: Hsl): string {
  return `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
}

export function formatHsvText(hsv: Hsv): string {
  return `hsv(${hsv.h}°, ${hsv.s}%, ${hsv.v}%)`;
}

export function formatCmykText(cmyk: Cmyk): string {
  return `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`;
}

export function formatOklabCss(lab: Oklab): string {
  const lPct = (lab.l * 100).toFixed(1);
  return `oklab(${lPct}% ${lab.a.toFixed(3)} ${lab.b.toFixed(3)})`;
}

export function formatOklchCss(lch: Oklch): string {
  const lPct = (lch.l * 100).toFixed(1);
  const cVal = lch.c.toFixed(3);
  const hVal = lch.c < 1e-4 ? '0.0' : lch.h.toFixed(1);
  return `oklch(${lPct}% ${cVal} ${hVal})`;
}

export function relativeLuminance(rgb: Rgb): number {
  const lin = rgbToLinear(rgb);
  return 0.2126 * lin.r + 0.7152 * lin.g + 0.0722 * lin.b;
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * APCA-inspired W3-style perceptual lightness contrast (Lc).
 * Positive values indicate dark text on light background; negative values indicate light text on dark background.
 */
export function computeApcaLc(fg: Rgb, bg: Rgb): number {
  const yCoeffR = 0.2126729;
  const yCoeffG = 0.7151522;
  const yCoeffB = 0.072175;
  const exp = 2.4;

  const txtYRaw =
    yCoeffR * Math.pow(clamp(fg.r, 0, 255) / 255, exp) +
    yCoeffG * Math.pow(clamp(fg.g, 0, 255) / 255, exp) +
    yCoeffB * Math.pow(clamp(fg.b, 0, 255) / 255, exp);
  const bgYRaw =
    yCoeffR * Math.pow(clamp(bg.r, 0, 255) / 255, exp) +
    yCoeffG * Math.pow(clamp(bg.g, 0, 255) / 255, exp) +
    yCoeffB * Math.pow(clamp(bg.b, 0, 255) / 255, exp);

  const blkThrs = 0.022;
  const blkClmp = 1.414;
  const txtY = txtYRaw > blkThrs ? txtYRaw : txtYRaw + Math.pow(blkThrs - txtYRaw, blkClmp);
  const bgY = bgYRaw > blkThrs ? bgYRaw : bgYRaw + Math.pow(blkThrs - bgYRaw, blkClmp);

  if (Math.abs(bgY - txtY) < 0.0005) return 0;

  let outputContrast = 0;
  if (bgY > txtY) {
    const sapc = (Math.pow(bgY, 0.56) - Math.pow(txtY, 0.57)) * 1.14;
    outputContrast = sapc < 0.1 ? 0 : sapc - 0.027;
  } else {
    const sapc = (Math.pow(bgY, 0.65) - Math.pow(txtY, 0.62)) * 1.14;
    outputContrast = sapc > -0.1 ? 0 : sapc + 0.027;
  }

  return Math.round(outputContrast * 1000) / 10;
}

export function evaluateContrast(fg: Rgb, bg: Rgb): ContrastReport {
  const ratio = contrastRatio(fg, bg);
  const levelNormal: 'AAA' | 'AA' | 'Fail' = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'Fail';
  const levelLarge: 'AAA' | 'AA' | 'Fail' = ratio >= 4.5 ? 'AAA' : ratio >= 3 ? 'AA' : 'Fail';
  const badge: ContrastGrade =
    ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA Large' : 'Fail';
  return {
    ratio,
    levelNormal,
    levelLarge,
    badge,
    apcaLc: computeApcaLc(fg, bg),
  };
}

export const PURE_WHITE: Rgb = { r: 255, g: 255, b: 255 };
export const PURE_BLACK: Rgb = { r: 0, g: 0, b: 0 };

export function pickReadableInk(bg: Rgb): '#000000' | '#FFFFFF' {
  return contrastRatio(PURE_WHITE, bg) >= contrastRatio(PURE_BLACK, bg) ? '#FFFFFF' : '#000000';
}

// Viénot 1999 / Machado-derived linear sRGB color-blindness simulation matrices
const CVD_MATRICES: Record<Exclude<CvdMode, 'normal'>, readonly number[]> = {
  protanopia: [
    0.152286, 1.052583, -0.204868,
    0.114503, 0.786281, 0.099216,
    -0.003882, -0.048116, 1.051998,
  ],
  deuteranopia: [
    0.367322, 0.860646, -0.227968,
    0.280085, 0.672501, 0.047413,
    -0.01182, 0.04294, 0.968881,
  ],
  tritanopia: [
    1.255528, -0.076749, -0.178779,
    -0.078411, 0.930809, 0.147602,
    0.004733, 0.691367, 0.3039,
  ],
  achromatopsia: [
    0.2126, 0.7152, 0.0722,
    0.2126, 0.7152, 0.0722,
    0.2126, 0.7152, 0.0722,
  ],
};

export function simulateCvd(rgb: Rgb, mode: CvdMode): Rgb {
  if (mode === 'normal') return normalizeRgb(rgb);
  const m = CVD_MATRICES[mode];
  const lin = rgbToLinear(rgb);
  return linearToRgb({
    r: m[0] * lin.r + m[1] * lin.g + m[2] * lin.b,
    g: m[3] * lin.r + m[4] * lin.g + m[5] * lin.b,
    b: m[6] * lin.r + m[7] * lin.g + m[8] * lin.b,
  });
}

// Standard CSS Color Module Level 4 named colors (140 canonical names)
const CSS_NAMED_COLORS_HEX: readonly (readonly [string, string])[] = [
  ['aliceblue', '#F0F8FF'],
  ['antiquewhite', '#FAEBD7'],
  ['aqua', '#00FFFF'],
  ['aquamarine', '#7FFFD4'],
  ['azure', '#F0FFFF'],
  ['beige', '#F5F5DC'],
  ['bisque', '#FFE4C4'],
  ['black', '#000000'],
  ['blanchedalmond', '#FFEBCD'],
  ['blue', '#0000FF'],
  ['blueviolet', '#8A2BE2'],
  ['brown', '#A52A2A'],
  ['burlywood', '#DEB887'],
  ['cadetblue', '#5F9EA0'],
  ['chartreuse', '#7FFF00'],
  ['chocolate', '#D2691E'],
  ['coral', '#FF7F50'],
  ['cornflowerblue', '#6495ED'],
  ['cornsilk', '#FFF8DC'],
  ['crimson', '#DC143C'],
  ['darkblue', '#00008B'],
  ['darkcyan', '#008B8B'],
  ['darkgoldenrod', '#B8860B'],
  ['darkgray', '#A9A9A9'],
  ['darkgreen', '#006400'],
  ['darkkhaki', '#BDB76B'],
  ['darkmagenta', '#8B008B'],
  ['darkolivegreen', '#556B2F'],
  ['darkorange', '#FF8C00'],
  ['darkorchid', '#9932CC'],
  ['darkred', '#8B0000'],
  ['darksalmon', '#E9967A'],
  ['darkseagreen', '#8FBC8F'],
  ['darkslateblue', '#483D8B'],
  ['darkslategray', '#2F4F4F'],
  ['darkturquoise', '#00CED1'],
  ['darkviolet', '#9400D3'],
  ['deeppink', '#FF1493'],
  ['deepskyblue', '#00BFFF'],
  ['dimgray', '#696969'],
  ['dodgerblue', '#1E90FF'],
  ['firebrick', '#B22222'],
  ['floralwhite', '#FFFAF0'],
  ['forestgreen', '#228B22'],
  ['fuchsia', '#FF00FF'],
  ['gainsboro', '#DCDCDC'],
  ['ghostwhite', '#F8F8FF'],
  ['gold', '#FFD700'],
  ['goldenrod', '#DAA520'],
  ['gray', '#808080'],
  ['green', '#008000'],
  ['greenyellow', '#ADFF2F'],
  ['honeydew', '#F0FFF0'],
  ['hotpink', '#FF69B4'],
  ['indianred', '#CD5C5C'],
  ['indigo', '#4B0082'],
  ['ivory', '#FFFFF0'],
  ['khaki', '#F0E68C'],
  ['lavender', '#E6E6FA'],
  ['lavenderblush', '#FFF0F5'],
  ['lawngreen', '#7CFC00'],
  ['lemonchiffon', '#FFFACD'],
  ['lightblue', '#ADD8E6'],
  ['lightcoral', '#F08080'],
  ['lightcyan', '#E0FFFF'],
  ['lightgoldenrodyellow', '#FAFAD2'],
  ['lightgray', '#D3D3D3'],
  ['lightgreen', '#90EE90'],
  ['lightpink', '#FFB6C1'],
  ['lightsalmon', '#FFA07A'],
  ['lightseagreen', '#20B2AA'],
  ['lightskyblue', '#87CEFA'],
  ['lightslategray', '#778899'],
  ['lightsteelblue', '#B0C4DE'],
  ['lightyellow', '#FFFFE0'],
  ['lime', '#00FF00'],
  ['limegreen', '#32CD32'],
  ['linen', '#FAF0E6'],
  ['maroon', '#800000'],
  ['mediumaquamarine', '#66CDAA'],
  ['mediumblue', '#0000CD'],
  ['mediumorchid', '#BA55D3'],
  ['mediumpurple', '#9370DB'],
  ['mediumseagreen', '#3CB371'],
  ['mediumslateblue', '#7B68EE'],
  ['mediumspringgreen', '#00FA9A'],
  ['mediumturquoise', '#48D1CC'],
  ['mediumvioletred', '#C71585'],
  ['midnightblue', '#191970'],
  ['mintcream', '#F5FFFA'],
  ['mistyrose', '#FFE4E1'],
  ['moccasin', '#FFE4B5'],
  ['navajowhite', '#FFDEAD'],
  ['navy', '#000080'],
  ['oldlace', '#FDF5E6'],
  ['olive', '#808000'],
  ['olivedrab', '#6B8E23'],
  ['orange', '#FFA500'],
  ['orangered', '#FF4500'],
  ['orchid', '#DA70D6'],
  ['palegoldenrod', '#EEE8AA'],
  ['palegreen', '#98FB98'],
  ['paleturquoise', '#AFEEEE'],
  ['palevioletred', '#DB7093'],
  ['papayawhip', '#FFEFD5'],
  ['peachpuff', '#FFDAB9'],
  ['peru', '#CD853F'],
  ['pink', '#FFC0CB'],
  ['plum', '#DDA0DD'],
  ['powderblue', '#B0E0E6'],
  ['purple', '#800080'],
  ['rebeccapurple', '#663399'],
  ['red', '#FF0000'],
  ['rosybrown', '#BC8F8F'],
  ['royalblue', '#4169E1'],
  ['saddlebrown', '#8B4513'],
  ['salmon', '#FA8072'],
  ['sandybrown', '#F4A460'],
  ['seagreen', '#2E8B57'],
  ['seashell', '#FFF5EE'],
  ['sienna', '#A0522D'],
  ['silver', '#C0C0C0'],
  ['skyblue', '#87CEEB'],
  ['slateblue', '#6A5ACD'],
  ['slategray', '#708090'],
  ['snow', '#FFFAFA'],
  ['springgreen', '#00FF7F'],
  ['steelblue', '#4682B4'],
  ['tan', '#D2B48C'],
  ['teal', '#008080'],
  ['thistle', '#D8BFD8'],
  ['tomato', '#FF6347'],
  ['turquoise', '#40E0D0'],
  ['violet', '#EE82EE'],
  ['wheat', '#F5DEB3'],
  ['white', '#FFFFFF'],
  ['whitesmoke', '#F5F5F5'],
  ['yellow', '#FFFF00'],
  ['yellowgreen', '#9ACD32'],
];

const PRECOMPUTED_CSS_COLORS: readonly {
  name: string;
  hex: string;
  rgb: Rgb;
  lab: Oklab;
}[] = CSS_NAMED_COLORS_HEX.map(([name, hex]) => {
  const rgb = parseHex(hex)!;
  return { name, hex, rgb, lab: rgbToOklab(rgb) };
});

export function findClosestCssColor(rgb: Rgb): CssNamedColorMatch {
  const target = rgbToOklab(rgb);
  let best = PRECOMPUTED_CSS_COLORS[0];
  let bestDistSq = Infinity;

  for (const entry of PRECOMPUTED_CSS_COLORS) {
    const dl = target.l - entry.lab.l;
    const da = target.a - entry.lab.a;
    const db = target.b - entry.lab.b;
    const distSq = dl * dl + da * da + db * db;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      best = entry;
    }
  }

  return {
    name: best.name,
    hex: best.hex,
    rgb: best.rgb,
    distance: Math.round(Math.sqrt(bestDistSq) * 1000) / 10,
  };
}

export function describeColor(rgb: Rgb): ColorFormats {
  const n = normalizeRgb(rgb);
  const linear = rgbToLinear(n);
  const hsl = rgbToHsl(n);
  const hsv = rgbToHsv(n);
  const cmyk = rgbToCmyk(n);
  const oklab = rgbToOklab(n);
  const oklch = oklabToOklch(oklab);

  return {
    rgb: n,
    linear,
    hex: rgbToHex(n),
    hsl,
    hsv,
    cmyk,
    oklab,
    oklch,
    rgbText: formatRgbCss(n),
    hslText: formatHslCss(hsl),
    hsvText: formatHsvText(hsv),
    cmykText: formatCmykText(cmyk),
    oklabText: formatOklabCss(oklab),
    oklchText: formatOklchCss(oklch),
    nearest: findClosestCssColor(n),
    whiteContrast: evaluateContrast(PURE_WHITE, n),
    blackContrast: evaluateContrast(PURE_BLACK, n),
    bestInk: pickReadableInk(n),
  };
}

export function clampCoordinate(
  x: number,
  y: number,
  width: number,
  height: number,
): { x: number; y: number } {
  const maxX = Math.max(0, Math.floor(width) - 1);
  const maxY = Math.max(0, Math.floor(height) - 1);
  return {
    x: Math.round(clamp(x, 0, maxX)),
    y: Math.round(clamp(y, 0, maxY)),
  };
}

export function stepCoordinate(
  x: number,
  y: number,
  width: number,
  height: number,
  key: string,
  shift: boolean,
): { x: number; y: number } | null {
  const delta = shift ? 10 : 1;
  switch (key) {
    case 'ArrowLeft':
      return clampCoordinate(x - delta, y, width, height);
    case 'ArrowRight':
      return clampCoordinate(x + delta, y, width, height);
    case 'ArrowUp':
      return clampCoordinate(x, y - delta, width, height);
    case 'ArrowDown':
      return clampCoordinate(x, y + delta, width, height);
    case 'Home':
      return { x: 0, y: 0 };
    case 'End':
      return clampCoordinate(width - 1, height - 1, width, height);
    default:
      return null;
  }
}

export function sampleAverageRgba(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  cx: number,
  cy: number,
  radius: number,
): SampleResult {
  if (width <= 0 || height <= 0 || data.length < width * height * 4) {
    return { rgb: { r: 0, g: 0, b: 0 }, alpha: 255, sampleCount: 0 };
  }

  const r = Math.max(0, Math.floor(radius));
  const center = clampCoordinate(cx, cy, width, height);
  const x0 = Math.max(0, center.x - r);
  const x1 = Math.min(width - 1, center.x + r);
  const y0 = Math.max(0, center.y - r);
  const y1 = Math.min(height - 1, center.y + r);

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumA = 0;
  let weightSum = 0;
  let rawR = 0;
  let rawG = 0;
  let rawB = 0;
  let count = 0;

  for (let y = y0; y <= y1; y++) {
    const rowOffset = y * width;
    for (let x = x0; x <= x1; x++) {
      const idx = (rowOffset + x) * 4;
      const pr = data[idx];
      const pg = data[idx + 1];
      const pb = data[idx + 2];
      const pa = data[idx + 3];

      rawR += pr;
      rawG += pg;
      rawB += pb;
      sumA += pa;
      count++;

      if (pa > 0) {
        sumR += pr * pa;
        sumG += pg * pa;
        sumB += pb * pa;
        weightSum += pa;
      }
    }
  }

  if (count === 0) {
    return { rgb: { r: 0, g: 0, b: 0 }, alpha: 0, sampleCount: 0 };
  }

  const rgb: Rgb =
    weightSum > 0
      ? {
          r: Math.round(sumR / weightSum),
          g: Math.round(sumG / weightSum),
          b: Math.round(sumB / weightSum),
        }
      : {
          r: Math.round(rawR / count),
          g: Math.round(rawG / count),
          b: Math.round(rawB / count),
        };

  return {
    rgb,
    alpha: Math.round(sumA / count),
    sampleCount: count,
  };
}

export function extractLoupeGrid(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  cx: number,
  cy: number,
  size = LOUPE_GRID_SIZE,
): LoupeGrid {
  const oddSize = Math.max(3, size % 2 === 0 ? size + 1 : size);
  const half = Math.floor(oddSize / 2);
  const pixels: (string | null)[] = new Array(oddSize * oddSize);
  const center = clampCoordinate(cx, cy, width, height);

  for (let dy = -half; dy <= half; dy++) {
    const py = center.y + dy;
    for (let dx = -half; dx <= half; dx++) {
      const px = center.x + dx;
      const cellIdx = (dy + half) * oddSize + (dx + half);
      if (px < 0 || py < 0 || px >= width || py >= height || data.length < (py * width + px + 1) * 4) {
        pixels[cellIdx] = null;
      } else {
        const i = (py * width + px) * 4;
        if (data[i + 3] < 16) {
          pixels[cellIdx] = null;
        } else {
          pixels[cellIdx] = rgbToHex({ r: data[i], g: data[i + 1], b: data[i + 2] });
        }
      }
    }
  }

  return {
    pixels,
    centerIndex: half * oddSize + half,
    size: oddSize,
  };
}

type ColorBox = {
  pixels: Rgb[];
  rMin: number;
  rMax: number;
  gMin: number;
  gMax: number;
  bMin: number;
  bMax: number;
  dominantRange: number;
  channel: 'r' | 'g' | 'b';
};

function makeColorBox(pixels: Rgb[]): ColorBox {
  let rMin = 255;
  let rMax = 0;
  let gMin = 255;
  let gMax = 0;
  let bMin = 255;
  let bMax = 0;
  for (let i = 0; i < pixels.length; i++) {
    const p = pixels[i];
    if (p.r < rMin) rMin = p.r;
    if (p.r > rMax) rMax = p.r;
    if (p.g < gMin) gMin = p.g;
    if (p.g > gMax) gMax = p.g;
    if (p.b < bMin) bMin = p.b;
    if (p.b > bMax) bMax = p.b;
  }
  const rRange = rMax - rMin;
  const gRange = gMax - gMin;
  const bRange = bMax - bMin;
  let channel: 'r' | 'g' | 'b' = 'r';
  let dominantRange = rRange;
  if (gRange >= rRange && gRange >= bRange) {
    channel = 'g';
    dominantRange = gRange;
  } else if (bRange >= rRange && bRange >= gRange) {
    channel = 'b';
    dominantRange = bRange;
  }
  return { pixels, rMin, rMax, gMin, gMax, bMin, bMax, dominantRange, channel };
}

function averageBox(box: ColorBox): Rgb {
  let r = 0;
  let g = 0;
  let b = 0;
  const n = box.pixels.length;
  for (let i = 0; i < n; i++) {
    r += box.pixels[i].r;
    g += box.pixels[i].g;
    b += box.pixels[i].b;
  }
  return {
    r: Math.round(r / n),
    g: Math.round(g / n),
    b: Math.round(b / n),
  };
}

/**
 * Median-cut dominant palette extractor operating purely on RGBA byte buffers.
 */
export function extractDominantPalette(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  maxColors = DEFAULT_PALETTE_COUNT,
  maxSamples = 12000,
): PaletteSwatch[] {
  const totalPixels = Math.max(0, Math.floor(width) * Math.floor(height));
  if (totalPixels === 0 || data.length < totalPixels * 4) return [];

  const target = Math.round(clamp(maxColors, PALETTE_MIN_COUNT, PALETTE_MAX_COUNT));
  const step = Math.max(1, Math.floor(totalPixels / Math.max(100, maxSamples)));
  const pixels: Rgb[] = [];

  for (let i = 0; i < totalPixels; i += step) {
    const idx = i * 4;
    if (data[idx + 3] < 128) continue;
    pixels.push({ r: data[idx], g: data[idx + 1], b: data[idx + 2] });
  }

  if (pixels.length === 0) return [];

  const boxes: ColorBox[] = [makeColorBox(pixels)];

  while (boxes.length < target) {
    let splitIdx = -1;
    let bestScore = 0;
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      if (box.pixels.length < 2 || box.dominantRange === 0) continue;
      const score = box.dominantRange * Math.sqrt(box.pixels.length);
      if (score > bestScore) {
        bestScore = score;
        splitIdx = i;
      }
    }
    if (splitIdx === -1) break;

    const targetBox = boxes.splice(splitIdx, 1)[0];
    const ch = targetBox.channel;
    targetBox.pixels.sort((a, b) => a[ch] - b[ch]);
    const mid = Math.floor(targetBox.pixels.length / 2);
    // Shift split slightly if the median falls inside a flat run of identical channel values
    // so clean solid regions stay intact instead of creating spurious blended buckets.
    let splitAt = mid;
    if (targetBox.pixels[mid - 1][ch] === targetBox.pixels[mid][ch]) {
      let lo = mid - 1;
      while (lo > 0 && targetBox.pixels[lo - 1][ch] === targetBox.pixels[mid][ch]) lo--;
      let hi = mid + 1;
      while (hi < targetBox.pixels.length && targetBox.pixels[hi][ch] === targetBox.pixels[mid][ch]) hi++;
      if (lo > 0 && hi < targetBox.pixels.length) {
        splitAt = mid - lo <= hi - mid ? lo : hi;
      } else if (lo > 0) {
        splitAt = lo;
      } else if (hi < targetBox.pixels.length) {
        splitAt = hi;
      }
    }
    const left = targetBox.pixels.slice(0, splitAt);
    const right = targetBox.pixels.slice(splitAt);
    if (left.length > 0) boxes.push(makeColorBox(left));
    if (right.length > 0) boxes.push(makeColorBox(right));
  }

  // Merge exact duplicate hex buckets produced by uniform regions
  const merged = new Map<string, { rSum: number; gSum: number; bSum: number; count: number }>();
  for (const box of boxes) {
    const avg = averageBox(box);
    const hex = rgbToHex(avg);
    const existing = merged.get(hex);
    if (existing) {
      existing.rSum += avg.r * box.pixels.length;
      existing.gSum += avg.g * box.pixels.length;
      existing.bSum += avg.b * box.pixels.length;
      existing.count += box.pixels.length;
    } else {
      merged.set(hex, {
        rSum: avg.r * box.pixels.length,
        gSum: avg.g * box.pixels.length,
        bSum: avg.b * box.pixels.length,
        count: box.pixels.length,
      });
    }
  }

  const totalSampled = pixels.length;
  const swatches: PaletteSwatch[] = [];
  for (const bucket of merged.values()) {
    const rgb: Rgb = {
      r: Math.round(bucket.rSum / bucket.count),
      g: Math.round(bucket.gSum / bucket.count),
      b: Math.round(bucket.bSum / bucket.count),
    };
    swatches.push({
      rgb,
      hex: rgbToHex(rgb),
      count: bucket.count,
      share: bucket.count / totalSampled,
      nearestName: findClosestCssColor(rgb).name,
      textColor: pickReadableInk(rgb),
    });
  }

  return swatches.sort((a, b) => b.count - a.count);
}

export function validateImageFileMeta(
  name: string,
  type: string,
  sizeBytes: number,
): FileValidationResult {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, code: 'empty' };
  }
  if (sizeBytes > MAX_IMAGE_FILE_BYTES) {
    return { ok: false, code: 'tooLarge' };
  }
  const lowerType = type.trim().toLowerCase();
  const lowerName = name.trim().toLowerCase();
  const hasMime = ACCEPTED_IMAGE_MIMES.includes(lowerType);
  const hasExt = ACCEPTED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasMime && !hasExt) {
    return { ok: false, code: 'type' };
  }
  return { ok: true };
}

export function sanitizeCssToken(raw: string, fallback: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleaned) return fallback;
  return /^[0-9]/.test(cleaned) ? `c-${cleaned}` : cleaned;
}

function uniqueTokens(swatches: readonly ExportSwatch[]): string[] {
  const used = new Map<string, number>();
  return swatches.map((swatch, idx) => {
    const base = sanitizeCssToken(swatch.name, `color-${idx + 1}`);
    const count = used.get(base) ?? 0;
    used.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  });
}

export function buildCssExport(swatches: readonly ExportSwatch[]): string {
  const tokens = uniqueTokens(swatches);
  const lines = swatches.map((s, i) => `  --color-${tokens[i]}: ${s.hex};`);
  return `:root {\n${lines.join('\n')}\n}`;
}

export function buildTailwindExport(swatches: readonly ExportSwatch[]): string {
  const tokens = uniqueTokens(swatches);
  const lines = swatches.map((s, i) => `  --color-${tokens[i]}: ${s.hex};`);
  return `@theme {\n${lines.join('\n')}\n}`;
}

export function buildScssExport(swatches: readonly ExportSwatch[]): string {
  const tokens = uniqueTokens(swatches);
  return swatches.map((s, i) => `$color-${tokens[i]}: ${s.hex};`).join('\n');
}

export function buildJsonExport(swatches: readonly ExportSwatch[]): string {
  const tokens = uniqueTokens(swatches);
  const payload = swatches.map((s, i) => ({
    token: tokens[i],
    name: s.name,
    hex: s.hex,
    rgb: s.rgb,
    oklch: s.oklch,
  }));
  return JSON.stringify({ palette: payload }, null, 2);
}

export function formatPaletteExport(
  format: ExportFormat,
  swatches: readonly ExportSwatch[],
): string {
  if (swatches.length === 0) return '';
  switch (format) {
    case 'css':
      return buildCssExport(swatches);
    case 'tailwind':
      return buildTailwindExport(swatches);
    case 'scss':
      return buildScssExport(swatches);
    case 'json':
      return buildJsonExport(swatches);
  }
}

export function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function buildSwatchSheetSvg(title: string, swatches: readonly ExportSwatch[]): string {
  const cols = Math.min(4, Math.max(1, swatches.length));
  const rows = Math.max(1, Math.ceil(swatches.length / cols));
  const pad = 32;
  const gap = 16;
  const cardW = 180;
  const cardH = 144;
  const headerH = 56;
  const width = pad * 2 + cols * cardW + (cols - 1) * gap;
  const height = pad * 2 + headerH + rows * cardH + (rows - 1) * gap;

  const cards = swatches
    .map((swatch, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = pad + col * (cardW + gap);
      const y = pad + headerH + row * (cardH + gap);
      return [
        `  <g transform="translate(${x}, ${y})">`,
        `    <rect width="${cardW}" height="${cardH}" rx="12" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1"/>`,
        `    <rect x="0" y="0" width="${cardW}" height="86" rx="12" fill="${escapeXml(swatch.hex)}"/>`,
        `    <rect x="0" y="74" width="${cardW}" height="12" fill="${escapeXml(swatch.hex)}"/>`,
        `    <text x="12" y="108" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="700" fill="#0F172A">${escapeXml(swatch.hex)}</text>`,
        `    <text x="12" y="128" font-family="system-ui, -apple-system, sans-serif" font-size="11" fill="#475569">${escapeXml(swatch.subtitle)}</text>`,
        `  </g>`,
      ].join('\n');
    })
    .join('\n');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `  <rect width="${width}" height="${height}" fill="#F8FAFC"/>`,
    `  <text x="${pad}" y="${pad + 28}" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="700" fill="#0F172A">${escapeXml(title)}</text>`,
    cards,
    `</svg>`,
  ].join('\n');
}
