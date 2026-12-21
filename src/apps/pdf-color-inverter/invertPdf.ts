export type InvertMode =
  | 'smart-dark'
  | 'classic-invert'
  | 'midnight-blue'
  | 'sepia-night'
  | 'custom';

export type DpiOption = 96 | 144 | 200 | 240;
export type OutputFormat = 'jpeg' | 'png';
export type WcagGrade = 'AAA' | 'AA' | 'A' | 'low';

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

export interface InvertPreset {
  id: InvertMode;
  bgHex: string;
  fgHex: string;
  isClassic: boolean;
}

export interface InvertOptions {
  mode: InvertMode;
  strength: number;
  contrast: number;
  brightness: number;
  preserveHue: boolean;
  customBg: string;
  customFg: string;
}

export interface TransformMetrics {
  pixelCount: number;
  avgLuminanceBefore: number;
  avgLuminanceAfter: number;
  luminanceDelta: number;
  estimatedOledSavingsFraction: number;
  paletteContrastRatio: number;
  wcagGrade: WcagGrade;
  darkPixelShareBefore: number;
  darkPixelShareAfter: number;
}

export interface TransformResult {
  pixels: Uint8ClampedArray;
  metrics: TransformMetrics;
}

export type PageRangeErrorCode = 'invalidTotal' | 'invalidSyntax' | 'reversedRange' | 'outOfBounds';

export interface PageRangeResult {
  pages: number[];
  error: PageRangeErrorCode | null;
  invalidToken: string | null;
}

export const DPI_OPTIONS: readonly DpiOption[] = [96, 144, 200, 240];
export const OUTPUT_FORMATS: readonly OutputFormat[] = ['jpeg', 'png'];

export const MIN_STRENGTH = 0;
export const MAX_STRENGTH = 100;
export const MIN_CONTRAST = 0.8;
export const MAX_CONTRAST = 1.6;
export const MIN_BRIGHTNESS = -40;
export const MAX_BRIGHTNESS = 40;
export const MIN_JPEG_QUALITY = 0.5;
export const MAX_JPEG_QUALITY = 0.98;
export const MAX_PDF_BYTES = 100 * 1024 * 1024;
export const MAX_PAGE_RENDER_DIM = 4096;

export const INVERT_PRESETS: readonly InvertPreset[] = [
  { id: 'smart-dark', bgHex: '#121417', fgHex: '#e8eaed', isClassic: false },
  { id: 'classic-invert', bgHex: '#000000', fgHex: '#ffffff', isClassic: true },
  { id: 'midnight-blue', bgHex: '#0f172a', fgHex: '#e2e8f0', isClassic: false },
  { id: 'sepia-night', bgHex: '#1e1914', fgHex: '#f3e8d2', isClassic: false },
  { id: 'custom', bgHex: '#161b22', fgHex: '#f0f6fc', isClassic: false },
];

export const DEFAULT_INVERT_OPTIONS: InvertOptions = {
  mode: 'smart-dark',
  strength: 100,
  contrast: 1,
  brightness: 0,
  preserveHue: false,
  customBg: '#161b22',
  customFg: '#f0f6fc',
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampOptions(options: InvertOptions): InvertOptions {
  return {
    mode: options.mode,
    strength: clamp(options.strength, MIN_STRENGTH, MAX_STRENGTH),
    contrast: clamp(options.contrast, MIN_CONTRAST, MAX_CONTRAST),
    brightness: clamp(options.brightness, MIN_BRIGHTNESS, MAX_BRIGHTNESS),
    preserveHue: Boolean(options.preserveHue),
    customBg: normalizeHexColor(options.customBg, '#161b22'),
    customFg: normalizeHexColor(options.customFg, '#f0f6fc'),
  };
}

export function parseHexColor(input: string): RgbColor | null {
  const cleaned = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = Number.parseInt(cleaned[0] + cleaned[0], 16);
    const g = Number.parseInt(cleaned[1] + cleaned[1], 16);
    const b = Number.parseInt(cleaned[2] + cleaned[2], 16);
    return { r, g, b };
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const r = Number.parseInt(cleaned.slice(0, 2), 16);
    const g = Number.parseInt(cleaned.slice(2, 4), 16);
    const b = Number.parseInt(cleaned.slice(4, 6), 16);
    return { r, g, b };
  }
  return null;
}

export function normalizeHexColor(input: string, fallback: string): string {
  const parsed = parseHexColor(input);
  if (!parsed) return fallback.toLowerCase();
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(parsed.r)}${toHex(parsed.g)}${toHex(parsed.b)}`;
}

export function resolvePresetColors(options: InvertOptions): { bg: RgbColor; fg: RgbColor; isClassic: boolean } {
  const preset = INVERT_PRESETS.find((item) => item.id === options.mode) ?? INVERT_PRESETS[0];
  if (options.mode === 'custom') {
    const bg = parseHexColor(options.customBg) ?? parseHexColor(preset.bgHex)!;
    const fg = parseHexColor(options.customFg) ?? parseHexColor(preset.fgHex)!;
    return { bg, fg, isClassic: false };
  }
  return {
    bg: parseHexColor(preset.bgHex)!,
    fg: parseHexColor(preset.fgHex)!,
    isClassic: preset.isClassic,
  };
}

function srgbToLinear(channel: number): number {
  const s = clamp(channel, 0, 255) / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/**
 * WCAG 2.1 relative luminance in [0, 1].
 */
export function relativeLuminance(r: number, g: number, b: number): number {
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

/**
 * WCAG contrast ratio in [1, 21].
 */
export function contrastRatio(a: RgbColor, b: RgbColor): number {
  const l1 = relativeLuminance(a.r, a.g, a.b);
  const l2 = relativeLuminance(b.r, b.g, b.b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function classifyWcagGrade(ratio: number): WcagGrade {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'A';
  return 'low';
}

/**
 * Relative OLED subpixel draw proxy in [0, 1].
 * Blue emitters typically require more current than green/red at equal linear output.
 */
export function estimateOledPower(r: number, g: number, b: number): number {
  const rLin = srgbToLinear(r);
  const gLin = srgbToLinear(g);
  const bLin = srgbToLinear(b);
  return 0.28 * rLin + 0.30 * gLin + 0.42 * bLin;
}

export function rgbToHsl(r: number, g: number, b: number): HslColor {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;

  if (delta === 0) {
    return { h: 0, s: 0, l };
  }

  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let h = 0;
  if (max === rn) {
    h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) * 60;
  } else if (max === gn) {
    h = ((bn - rn) / delta + 2) * 60;
  } else {
    h = ((rn - gn) / delta + 4) * 60;
  }

  return { h, s, l };
}

function hueToChannel(p: number, q: number, tInput: number): number {
  let t = tInput;
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}

export function hslToRgb(h: number, s: number, l: number): RgbColor {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 1);
  const ln = clamp(l, 0, 1);

  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hUnit = hn / 360;

  return {
    r: Math.round(hueToChannel(p, q, hUnit + 1 / 3) * 255),
    g: Math.round(hueToChannel(p, q, hUnit) * 255),
    b: Math.round(hueToChannel(p, q, hUnit - 1 / 3) * 255),
  };
}

function mapLinearRamp(channel: number, bgChannel: number, fgChannel: number): number {
  const t = 1 - channel / 255;
  return bgChannel + (fgChannel - bgChannel) * t;
}

function applyToneAdjustments(channel: number, contrast: number, brightness: number): number {
  const shifted = channel + brightness;
  return (shifted - 128) * contrast + 128;
}

/**
 * Pure per-pixel transform supporting classic RGB inversion, tinted dark ramps,
 * optional hue-preserving HSL lightness flip, contrast, brightness, and blend strength.
 */
export function transformPixel(
  r: number,
  g: number,
  b: number,
  options: InvertOptions,
  resolved: { bg: RgbColor; fg: RgbColor; isClassic: boolean },
  bgHslL: number,
  fgHslL: number,
): RgbColor {
  let outR: number;
  let outG: number;
  let outB: number;

  if (options.preserveHue) {
    const hsl = rgbToHsl(r, g, b);
    const flippedL = 1 - hsl.l;

    if (resolved.isClassic) {
      const rgb = hslToRgb(hsl.h, hsl.s, flippedL);
      outR = rgb.r;
      outG = rgb.g;
      outB = rgb.b;
    } else {
      const rampR = mapLinearRamp(r, resolved.bg.r, resolved.fg.r);
      const rampG = mapLinearRamp(g, resolved.bg.g, resolved.fg.g);
      const rampB = mapLinearRamp(b, resolved.bg.b, resolved.fg.b);

      // Keep low-saturation pixels strictly on the soft dark-mode paper/ink ramp.
      // For colorful charts, badges, and syntax colors, preserve hue while mapping
      // lightness into the target theme's luminance span.
      const chromaBlend = clamp((hsl.s - 0.08) / 0.22, 0, 1);
      if (chromaBlend <= 0) {
        outR = rampR;
        outG = rampG;
        outB = rampB;
      } else {
        const minL = Math.min(bgHslL, fgHslL);
        const maxL = Math.max(bgHslL, fgHslL);
        const mappedL = clamp(minL + (maxL - minL) * flippedL, 0.06, 0.94);
        const satBoost = clamp(hsl.s * 1.05, 0, 0.95);
        const hueRgb = hslToRgb(hsl.h, satBoost, mappedL);
        outR = rampR + (hueRgb.r - rampR) * chromaBlend;
        outG = rampG + (hueRgb.g - rampG) * chromaBlend;
        outB = rampB + (hueRgb.b - rampB) * chromaBlend;
      }
    }
  } else if (resolved.isClassic) {
    outR = 255 - r;
    outG = 255 - g;
    outB = 255 - b;
  } else {
    outR = mapLinearRamp(r, resolved.bg.r, resolved.fg.r);
    outG = mapLinearRamp(g, resolved.bg.g, resolved.fg.g);
    outB = mapLinearRamp(b, resolved.bg.b, resolved.fg.b);
  }

  outR = applyToneAdjustments(outR, options.contrast, options.brightness);
  outG = applyToneAdjustments(outG, options.contrast, options.brightness);
  outB = applyToneAdjustments(outB, options.contrast, options.brightness);

  const alpha = options.strength / 100;
  return {
    r: clamp(Math.round(r + (outR - r) * alpha), 0, 255),
    g: clamp(Math.round(g + (outG - g) * alpha), 0, 255),
    b: clamp(Math.round(b + (outB - b) * alpha), 0, 255),
  };
}

/**
 * Transforms an RGBA Uint8ClampedArray buffer without mutating the input array
 * and collects luminance, dark-pixel coverage, and estimated OLED power metrics.
 */
export function transformImageData(source: Uint8ClampedArray, rawOptions: InvertOptions): TransformResult {
  if (source.length % 4 !== 0) {
    throw new Error('RGBA pixel buffer length must be a multiple of 4.');
  }

  const options = clampOptions(rawOptions);
  const resolved = resolvePresetColors(options);
  const bgHslL = rgbToHsl(resolved.bg.r, resolved.bg.g, resolved.bg.b).l;
  const fgHslL = rgbToHsl(resolved.fg.r, resolved.fg.g, resolved.fg.b).l;

  const pixels = new Uint8ClampedArray(source.length);
  const pixelCount = source.length / 4;

  // Build LUT for fast linear ramp when preserveHue is false (avoids per-pixel math on 4K pages).
  const canUseChannelLut = !options.preserveHue;
  const lutR = canUseChannelLut ? new Uint8Array(256) : null;
  const lutG = canUseChannelLut ? new Uint8Array(256) : null;
  const lutB = canUseChannelLut ? new Uint8Array(256) : null;
  if (lutR && lutG && lutB) {
    const blend = options.strength / 100;
    for (let v = 0; v < 256; v++) {
      const baseR = resolved.isClassic ? 255 - v : mapLinearRamp(v, resolved.bg.r, resolved.fg.r);
      const baseG = resolved.isClassic ? 255 - v : mapLinearRamp(v, resolved.bg.g, resolved.fg.g);
      const baseB = resolved.isClassic ? 255 - v : mapLinearRamp(v, resolved.bg.b, resolved.fg.b);
      const adjR = applyToneAdjustments(baseR, options.contrast, options.brightness);
      const adjG = applyToneAdjustments(baseG, options.contrast, options.brightness);
      const adjB = applyToneAdjustments(baseB, options.contrast, options.brightness);
      lutR[v] = clamp(Math.round(v + (adjR - v) * blend), 0, 255);
      lutG[v] = clamp(Math.round(v + (adjG - v) * blend), 0, 255);
      lutB[v] = clamp(Math.round(v + (adjB - v) * blend), 0, 255);
    }
  }

  let lumBeforeSum = 0;
  let lumAfterSum = 0;
  let powerBeforeSum = 0;
  let powerAfterSum = 0;
  let darkBeforeCount = 0;
  let darkAfterCount = 0;

  // Linear sRGB LUT for fast luminance & OLED power accumulation.
  const linLut = new Float64Array(256);
  for (let v = 0; v < 256; v++) {
    linLut[v] = srgbToLinear(v);
  }

  for (let i = 0; i < source.length; i += 4) {
    const sr = source[i];
    const sg = source[i + 1];
    const sb = source[i + 2];
    const sa = source[i + 3];

    let dr: number;
    let dg: number;
    let db: number;

    if (lutR && lutG && lutB) {
      dr = lutR[sr];
      dg = lutG[sg];
      db = lutB[sb];
    } else {
      const next = transformPixel(sr, sg, sb, options, resolved, bgHslL, fgHslL);
      dr = next.r;
      dg = next.g;
      db = next.b;
    }

    pixels[i] = dr;
    pixels[i + 1] = dg;
    pixels[i + 2] = db;
    pixels[i + 3] = sa;

    const sLinR = linLut[sr];
    const sLinG = linLut[sg];
    const sLinB = linLut[sb];
    const dLinR = linLut[dr];
    const dLinG = linLut[dg];
    const dLinB = linLut[db];

    const lumBefore = 0.2126 * sLinR + 0.7152 * sLinG + 0.0722 * sLinB;
    const lumAfter = 0.2126 * dLinR + 0.7152 * dLinG + 0.0722 * dLinB;
    lumBeforeSum += lumBefore;
    lumAfterSum += lumAfter;

    if (lumBefore < 0.25) darkBeforeCount += 1;
    if (lumAfter < 0.25) darkAfterCount += 1;

    powerBeforeSum += 0.28 * sLinR + 0.30 * sLinG + 0.42 * sLinB;
    powerAfterSum += 0.28 * dLinR + 0.30 * dLinG + 0.42 * dLinB;
  }

  const denom = pixelCount > 0 ? pixelCount : 1;
  const avgLumBefore = lumBeforeSum / denom;
  const avgLumAfter = lumAfterSum / denom;
  const avgPowerBefore = powerBeforeSum / denom;
  const avgPowerAfter = powerAfterSum / denom;
  const oledSavings = avgPowerBefore > 0.0001 ? (avgPowerBefore - avgPowerAfter) / avgPowerBefore : 0;

  const pairRatio = contrastRatio(resolved.bg, resolved.fg);

  return {
    pixels,
    metrics: {
      pixelCount,
      avgLuminanceBefore: avgLumBefore,
      avgLuminanceAfter: avgLumAfter,
      luminanceDelta: avgLumAfter - avgLumBefore,
      estimatedOledSavingsFraction: clamp(oledSavings, -1, 1),
      paletteContrastRatio: pairRatio,
      wcagGrade: classifyWcagGrade(pairRatio),
      darkPixelShareBefore: darkBeforeCount / denom,
      darkPixelShareAfter: darkAfterCount / denom,
    },
  };
}

/**
 * Parses a 1-based page range string such as "1-3, 5" against totalPages.
 * Empty string selects all pages.
 */
export function parsePageRange(input: string, totalPages: number): PageRangeResult {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    return { pages: [], error: 'invalidTotal', invalidToken: null };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return {
      pages: Array.from({ length: totalPages }, (_, index) => index + 1),
      error: null,
      invalidToken: null,
    };
  }

  const tokens = trimmed.split(',').map((token) => token.trim());
  const selected = new Set<number>();

  for (const token of tokens) {
    if (!token) {
      return { pages: [], error: 'invalidSyntax', invalidToken: trimmed };
    }

    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      const start = Number.parseInt(rangeMatch[1], 10);
      const end = Number.parseInt(rangeMatch[2], 10);
      if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
        return { pages: [], error: 'outOfBounds', invalidToken: token };
      }
      if (start > end) {
        return { pages: [], error: 'reversedRange', invalidToken: token };
      }
      for (let page = start; page <= end; page++) {
        selected.add(page);
      }
      continue;
    }

    if (/^\d+$/.test(token)) {
      const page = Number.parseInt(token, 10);
      if (page < 1 || page > totalPages) {
        return { pages: [], error: 'outOfBounds', invalidToken: token };
      }
      selected.add(page);
      continue;
    }

    return { pages: [], error: 'invalidSyntax', invalidToken: token };
  }

  return {
    pages: [...selected].sort((a, b) => a - b),
    error: null,
    invalidToken: null,
  };
}

/**
 * Computes PDF.js render scale for a target DPI while keeping canvas dimensions safe.
 */
export function computeRenderScale(dpi: DpiOption, widthPt: number, heightPt: number): number {
  const safeWidth = widthPt > 0 ? widthPt : 612;
  const safeHeight = heightPt > 0 ? heightPt : 792;
  const desiredScale = dpi / 72;
  const widthCap = MAX_PAGE_RENDER_DIM / safeWidth;
  const heightCap = MAX_PAGE_RENDER_DIM / safeHeight;
  return clamp(Math.min(desiredScale, widthCap, heightCap), 0.25, 6);
}

function stripExtensionAndSanitize(name: string): string {
  const base = name.trim().replace(/\.pdf$/i, '').replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '');
  return base || 'document';
}

export function sanitizeOutputFilename(originalName: string, mode: InvertMode): string {
  return `${stripExtensionAndSanitize(originalName)}-${mode}.pdf`;
}

export function sanitizePngFilename(originalName: string, pageNumber: number, mode: InvertMode): string {
  const safePage = Math.max(1, Math.floor(pageNumber));
  return `${stripExtensionAndSanitize(originalName)}-page-${safePage}-${mode}.png`;
}

export function estimateEffectiveResolution(widthPt: number, heightPt: number, dpi: DpiOption): { widthPx: number; heightPx: number } {
  const scale = computeRenderScale(dpi, widthPt, heightPt);
  return {
    widthPx: Math.max(1, Math.round((widthPt > 0 ? widthPt : 612) * scale)),
    heightPx: Math.max(1, Math.round((heightPt > 0 ? heightPt : 792) * scale)),
  };
}
