export const ACCEPTED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 24_000_000;
export const MIN_SWATCHES = 3;
export const MAX_SWATCHES = 12;
export const DEFAULT_SWATCHES = 6;
export const DEFAULT_ALPHA_THRESHOLD = 128;
export const MAX_SAMPLE_EDGE = 240;

export const WHITE_RGB: Rgb = { r: 255, g: 255, b: 255 };
export const BLACK_RGB: Rgb = { r: 0, g: 0, b: 0 };

export type SortMode = 'dominance' | 'hue' | 'lightness' | 'saturation';
export type ExportFormat = 'css' | 'tailwind' | 'json' | 'scss' | 'csv';
export type WcagGrade = 'AAA' | 'AA' | 'AA-large' | 'fail';

export type ValidationError =
  | 'invalid_type'
  | 'invalid_size'
  | 'invalid_dimensions'
  | 'too_many_pixels'
  | 'invalid_data'
  | 'no_usable_pixels'
  | 'invalid_count'
  | 'invalid_hex';

export type Result<T, E extends string = ValidationError> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export type Rgb = {
  r: number;
  g: number;
  b: number;
};

export type Hsl = {
  h: number;
  s: number;
  l: number;
};

export type Oklch = {
  l: number;
  c: number;
  h: number;
};

export type Swatch = {
  id: string;
  label: string;
  rgb: Rgb;
  hex: string;
  hsl: Hsl;
  oklch: Oklch;
  count: number;
  share: number;
  luminance: number;
  contrastWhite: number;
  contrastBlack: number;
  bestTextHex: '#FFFFFF' | '#000000';
  bestContrast: number;
};

export type PaletteStats = {
  swatchCount: number;
  sampledPixels: number;
  skippedPixels: number;
  dominantHex: string;
  bestLightDarkContrast: number;
  bestLightDarkHex: string;
  bestLightDarkAgainst: '#FFFFFF' | '#000000';
  hueSpreadDeg: number;
};

export type PaletteResult = {
  swatches: Swatch[];
  stats: PaletteStats;
};

export type ExtractOptions = {
  count?: number;
  alphaThreshold?: number;
  ignoreExtremes?: boolean;
  sortBy?: SortMode;
};

export type ContrastPair = {
  ratio: number;
  grade: WcagGrade;
};

export type ContrastMatrixRow = {
  id: string;
  label: string;
  hex: string;
  vsWhite: ContrastPair;
  vsBlack: ContrastPair;
  cells: Array<{ id: string; hex: string; ratio: number; grade: WcagGrade }>;
};

export type ContrastMatrix = {
  headers: Array<{ id: string; label: string; hex: string }>;
  rows: ContrastMatrixRow[];
};

type WeightedColor = {
  r: number;
  g: number;
  b: number;
  count: number;
};

type ColorBox = {
  colors: WeightedColor[];
  pixelCount: number;
  rMin: number;
  rMax: number;
  gMin: number;
  gMax: number;
  bMin: number;
  bMax: number;
};

export function clampByte(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function validateImageFileMeta(
  mimeType: string,
  sizeBytes: number,
): Result<{ mimeType: string; sizeBytes: number }, 'invalid_type' | 'invalid_size'> {
  const normalized = mimeType.trim().toLowerCase();
  if (!(ACCEPTED_MIME_TYPES as readonly string[]).includes(normalized)) {
    return { ok: false, error: 'invalid_type' };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_FILE_BYTES) {
    return { ok: false, error: 'invalid_size' };
  }
  return { ok: true, value: { mimeType: normalized, sizeBytes } };
}

export function validateImageDimensions(
  width: number,
  height: number,
): Result<{ width: number; height: number }, 'invalid_dimensions' | 'too_many_pixels'> {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    return { ok: false, error: 'invalid_dimensions' };
  }
  const w = Math.floor(width);
  const h = Math.floor(height);
  if (w * h > MAX_IMAGE_PIXELS) {
    return { ok: false, error: 'too_many_pixels' };
  }
  return { ok: true, value: { width: w, height: h } };
}

export function computeSampleDimensions(
  width: number,
  height: number,
  maxEdge: number = MAX_SAMPLE_EDGE,
): { width: number; height: number } {
  const safeW = Math.max(1, Math.floor(Number.isFinite(width) ? width : 1));
  const safeH = Math.max(1, Math.floor(Number.isFinite(height) ? height : 1));
  const safeMax = Math.max(16, Math.floor(Number.isFinite(maxEdge) ? maxEdge : MAX_SAMPLE_EDGE));
  const longest = Math.max(safeW, safeH);
  if (longest <= safeMax) {
    return { width: safeW, height: safeH };
  }
  const scale = safeMax / longest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

export function rgbToHex(rgb: Rgb): string {
  const r = clampByte(rgb.r).toString(16).padStart(2, '0');
  const g = clampByte(rgb.g).toString(16).padStart(2, '0');
  const b = clampByte(rgb.b).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`.toUpperCase();
}

export function parseHexColor(input: string): Result<Rgb, 'invalid_hex'> {
  const cleaned = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = Number.parseInt(cleaned[0] + cleaned[0], 16);
    const g = Number.parseInt(cleaned[1] + cleaned[1], 16);
    const b = Number.parseInt(cleaned[2] + cleaned[2], 16);
    return { ok: true, value: { r, g, b } };
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const r = Number.parseInt(cleaned.slice(0, 2), 16);
    const g = Number.parseInt(cleaned.slice(2, 4), 16);
    const b = Number.parseInt(cleaned.slice(4, 6), 16);
    return { ok: true, value: { r, g, b } };
  }
  return { ok: false, error: 'invalid_hex' };
}

export function rgbToHsl(rgb: Rgb): Hsl {
  const r = clampByte(rgb.r) / 255;
  const g = clampByte(rgb.g) / 255;
  const b = clampByte(rgb.b) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === r) {
      h = ((g - b) / delta + (g < b ? 6 : 0)) * 60;
    } else if (max === g) {
      h = ((b - r) / delta + 2) * 60;
    } else {
      h = ((r - g) / delta + 4) * 60;
    }
  }

  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function srgbToLinear(channelByte: number): number {
  const c = clampByte(channelByte) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function rgbToOklch(rgb: Rgb): Oklch {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const lCbrt = Math.cbrt(l);
  const mCbrt = Math.cbrt(m);
  const sCbrt = Math.cbrt(s);

  const okL = 0.2104542553 * lCbrt + 0.793617785 * mCbrt - 0.0040720468 * sCbrt;
  const okA = 1.9779984951 * lCbrt - 2.428592205 * mCbrt + 0.4505937099 * sCbrt;
  const okB = 0.0259040371 * lCbrt + 0.7827717662 * mCbrt - 0.808675766 * sCbrt;

  const chroma = Math.sqrt(okA * okA + okB * okB);
  let hue = (Math.atan2(okB, okA) * 180) / Math.PI;
  if (hue < 0) hue += 360;
  if (chroma < 0.0005) hue = 0;

  return {
    l: Number(Math.max(0, Math.min(1, okL)).toFixed(3)),
    c: Number(chroma.toFixed(3)),
    h: Number((hue % 360).toFixed(1)),
  };
}

export function formatRgb(rgb: Rgb): string {
  return `rgb(${clampByte(rgb.r)}, ${clampByte(rgb.g)}, ${clampByte(rgb.b)})`;
}

export function formatHsl(hsl: Hsl): string {
  return `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%)`;
}

export function formatOklch(oklch: Oklch): string {
  return `oklch(${oklch.l.toFixed(3)} ${oklch.c.toFixed(3)} ${oklch.h.toFixed(1)})`;
}

export function relativeLuminance(rgb: Rgb): number {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const lumA = relativeLuminance(a);
  const lumB = relativeLuminance(b);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function getWcagGrade(ratio: number): WcagGrade {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA-large';
  return 'fail';
}

export function buildContrastMatrix(swatches: readonly Swatch[]): ContrastMatrix {
  const headers = swatches.map((swatch) => ({
    id: swatch.id,
    label: swatch.label,
    hex: swatch.hex,
  }));

  const rows: ContrastMatrixRow[] = swatches.map((rowSwatch) => ({
    id: rowSwatch.id,
    label: rowSwatch.label,
    hex: rowSwatch.hex,
    vsWhite: {
      ratio: rowSwatch.contrastWhite,
      grade: getWcagGrade(rowSwatch.contrastWhite),
    },
    vsBlack: {
      ratio: rowSwatch.contrastBlack,
      grade: getWcagGrade(rowSwatch.contrastBlack),
    },
    cells: swatches.map((colSwatch) => {
      const ratio = contrastRatio(rowSwatch.rgb, colSwatch.rgb);
      return {
        id: colSwatch.id,
        hex: colSwatch.hex,
        ratio,
        grade: getWcagGrade(ratio),
      };
    }),
  }));

  return { headers, rows };
}

export function computeHueSpreadDeg(swatches: readonly Swatch[]): number {
  const chromaticHues: number[] = [];
  for (const swatch of swatches) {
    if (swatch.hsl.s >= 10 && swatch.hsl.l > 5 && swatch.hsl.l < 95) {
      chromaticHues.push(((swatch.hsl.h % 360) + 360) % 360);
    }
  }
  if (chromaticHues.length < 2) return 0;

  chromaticHues.sort((a, b) => a - b);
  let maxGap = 0;
  for (let i = 1; i < chromaticHues.length; i += 1) {
    const gap = chromaticHues[i] - chromaticHues[i - 1];
    if (gap > maxGap) maxGap = gap;
  }
  const wrapGap = 360 - chromaticHues[chromaticHues.length - 1] + chromaticHues[0];
  if (wrapGap > maxGap) maxGap = wrapGap;

  return Math.max(0, Math.min(360, Math.round(360 - maxGap)));
}

function makeColorBox(colors: WeightedColor[]): ColorBox {
  let rMin = 255;
  let rMax = 0;
  let gMin = 255;
  let gMax = 0;
  let bMin = 255;
  let bMax = 0;
  let pixelCount = 0;

  for (const c of colors) {
    if (c.r < rMin) rMin = c.r;
    if (c.r > rMax) rMax = c.r;
    if (c.g < gMin) gMin = c.g;
    if (c.g > gMax) gMax = c.g;
    if (c.b < bMin) bMin = c.b;
    if (c.b > bMax) bMax = c.b;
    pixelCount += c.count;
  }

  return { colors, pixelCount, rMin, rMax, gMin, gMax, bMin, bMax };
}

function boxMaxRange(box: ColorBox): { channel: 'r' | 'g' | 'b'; range: number } {
  const rRange = box.rMax - box.rMin;
  const gRange = box.gMax - box.gMin;
  const bRange = box.bMax - box.bMin;
  if (rRange >= gRange && rRange >= bRange) return { channel: 'r', range: rRange };
  if (gRange >= rRange && gRange >= bRange) return { channel: 'g', range: gRange };
  return { channel: 'b', range: bRange };
}

function splitBox(box: ColorBox): [ColorBox, ColorBox] | null {
  if (box.colors.length <= 1) return null;
  const { channel } = boxMaxRange(box);

  const sorted = [...box.colors].sort((a, b) => {
    const primary = a[channel] - b[channel];
    if (primary !== 0) return primary;
    if (a.r !== b.r) return a.r - b.r;
    if (a.g !== b.g) return a.g - b.g;
    return a.b - b.b;
  });

  const targetHalf = box.pixelCount / 2;
  let cumulative = 0;
  let splitIndex = 1;

  for (let i = 0; i < sorted.length - 1; i += 1) {
    cumulative += sorted[i].count;
    splitIndex = i + 1;
    if (cumulative >= targetHalf) break;
  }

  return [makeColorBox(sorted.slice(0, splitIndex)), makeColorBox(sorted.slice(splitIndex))];
}

function boxAverageRgb(box: ColorBox): Rgb {
  if (box.pixelCount <= 0) return { r: 0, g: 0, b: 0 };
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (const c of box.colors) {
    sumR += c.r * c.count;
    sumG += c.g * c.count;
    sumB += c.b * c.count;
  }
  return {
    r: clampByte(sumR / box.pixelCount),
    g: clampByte(sumG / box.pixelCount),
    b: clampByte(sumB / box.pixelCount),
  };
}

function createSwatch(id: string, label: string, rgb: Rgb, count: number, share: number): Swatch {
  const safeRgb: Rgb = {
    r: clampByte(rgb.r),
    g: clampByte(rgb.g),
    b: clampByte(rgb.b),
  };
  const lum = relativeLuminance(safeRgb);
  const contrastWhite = contrastRatio(safeRgb, WHITE_RGB);
  const contrastBlack = contrastRatio(safeRgb, BLACK_RGB);
  const useWhite = contrastWhite >= contrastBlack;

  return {
    id,
    label,
    rgb: safeRgb,
    hex: rgbToHex(safeRgb),
    hsl: rgbToHsl(safeRgb),
    oklch: rgbToOklch(safeRgb),
    count,
    share,
    luminance: lum,
    contrastWhite,
    contrastBlack,
    bestTextHex: useWhite ? '#FFFFFF' : '#000000',
    bestContrast: useWhite ? contrastWhite : contrastBlack,
  };
}

export function sortSwatches(swatches: readonly Swatch[], sortBy: SortMode): Swatch[] {
  const copy = [...swatches];
  if (sortBy === 'hue') {
    return copy.sort((a, b) => {
      const aChromatic = a.hsl.s >= 8 ? 0 : 1;
      const bChromatic = b.hsl.s >= 8 ? 0 : 1;
      if (aChromatic !== bChromatic) return aChromatic - bChromatic;
      if (aChromatic === 0 && a.hsl.h !== b.hsl.h) return a.hsl.h - b.hsl.h;
      if (a.hsl.l !== b.hsl.l) return a.hsl.l - b.hsl.l;
      return b.share - a.share || a.hex.localeCompare(b.hex);
    });
  }
  if (sortBy === 'lightness') {
    return copy.sort((a, b) => b.hsl.l - a.hsl.l || b.share - a.share || a.hex.localeCompare(b.hex));
  }
  if (sortBy === 'saturation') {
    return copy.sort((a, b) => b.hsl.s - a.hsl.s || b.share - a.share || a.hex.localeCompare(b.hex));
  }
  return copy.sort((a, b) => b.share - a.share || a.hex.localeCompare(b.hex));
}

export function computePaletteStats(
  swatches: readonly Swatch[],
  sampledPixels: number,
  skippedPixels: number,
): PaletteStats {
  let dominant = swatches[0] ?? null;
  let bestSwatch = swatches[0] ?? null;

  for (const s of swatches) {
    if (!dominant || s.share > dominant.share) {
      dominant = s;
    }
    if (!bestSwatch || s.bestContrast > bestSwatch.bestContrast) {
      bestSwatch = s;
    }
  }

  return {
    swatchCount: swatches.length,
    sampledPixels,
    skippedPixels,
    dominantHex: dominant ? dominant.hex : '#000000',
    bestLightDarkContrast: bestSwatch ? bestSwatch.bestContrast : 1,
    bestLightDarkHex: bestSwatch ? bestSwatch.hex : '#000000',
    bestLightDarkAgainst: bestSwatch ? bestSwatch.bestTextHex : '#FFFFFF',
    hueSpreadDeg: computeHueSpreadDeg(swatches),
  };
}

export function extractPaletteFromRgba(
  rgba: Uint8ClampedArray | Uint8Array | readonly number[],
  width: number,
  height: number,
  options: ExtractOptions = {},
): Result<PaletteResult, ValidationError> {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    return { ok: false, error: 'invalid_dimensions' };
  }
  const w = Math.floor(width);
  const h = Math.floor(height);
  const expectedLength = w * h * 4;
  if (rgba.length < expectedLength) {
    return { ok: false, error: 'invalid_data' };
  }

  const rawCount = options.count ?? DEFAULT_SWATCHES;
  if (
    !Number.isFinite(rawCount) ||
    Math.floor(rawCount) !== rawCount ||
    rawCount < MIN_SWATCHES ||
    rawCount > MAX_SWATCHES
  ) {
    return { ok: false, error: 'invalid_count' };
  }
  const targetCount = rawCount;
  const alphaThreshold = Math.max(0, Math.min(255, Math.round(options.alphaThreshold ?? DEFAULT_ALPHA_THRESHOLD)));
  const ignoreExtremes = Boolean(options.ignoreExtremes);
  const sortBy: SortMode = options.sortBy ?? 'dominance';

  const colorCounts = new Map<number, number>();
  let sampledPixels = 0;
  let skippedPixels = 0;

  for (let i = 0; i < expectedLength; i += 4) {
    const a = rgba[i + 3];
    if (a < alphaThreshold) {
      skippedPixels += 1;
      continue;
    }
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];

    if (ignoreExtremes) {
      const isNearWhite = r >= 245 && g >= 245 && b >= 245;
      const isNearBlack = r <= 10 && g <= 10 && b <= 10;
      if (isNearWhite || isNearBlack) {
        skippedPixels += 1;
        continue;
      }
    }

    const key = (r << 16) | (g << 8) | b;
    colorCounts.set(key, (colorCounts.get(key) ?? 0) + 1);
    sampledPixels += 1;
  }

  if (sampledPixels === 0 || colorCounts.size === 0) {
    return { ok: false, error: 'no_usable_pixels' };
  }

  const initialColors: WeightedColor[] = [];
  for (const [key, count] of colorCounts.entries()) {
    initialColors.push({
      r: (key >> 16) & 255,
      g: (key >> 8) & 255,
      b: key & 255,
      count,
    });
  }

  const boxes: ColorBox[] = [makeColorBox(initialColors)];

  while (boxes.length < targetCount) {
    let bestIndex = -1;
    let bestScore = -1;

    for (let i = 0; i < boxes.length; i += 1) {
      const box = boxes[i];
      if (box.colors.length <= 1) continue;
      const { range } = boxMaxRange(box);
      const score = range * Math.sqrt(box.pixelCount);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }

    if (bestIndex === -1 || bestScore <= 0) break;

    const targetBox = boxes[bestIndex];
    const split = splitBox(targetBox);
    if (!split) break;
    boxes.splice(bestIndex, 1, split[0], split[1]);
  }

  const rawSwatches: Swatch[] = boxes.map((box, index) => {
    const avg = boxAverageRgb(box);
    const share = box.pixelCount / sampledPixels;
    return createSwatch(`swatch-${index + 1}`, `color-${index + 1}`, avg, box.pixelCount, share);
  });

  // Sort by dominance first so assigned IDs/labels follow visual weight consistently
  const byDominance = sortSwatches(rawSwatches, 'dominance').map((swatch, index) => ({
    ...swatch,
    id: `swatch-${index + 1}`,
    label: `color-${index + 1}`,
  }));

  const sorted = sortBy === 'dominance' ? byDominance : sortSwatches(byDominance, sortBy);
  const stats = computePaletteStats(sorted, sampledPixels, skippedPixels);

  return { ok: true, value: { swatches: sorted, stats } };
}

export function recomputeSwatchFromHex(swatch: Swatch, hexInput: string): Result<Swatch, 'invalid_hex'> {
  const parsed = parseHexColor(hexInput);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }
  return {
    ok: true,
    value: createSwatch(swatch.id, swatch.label, parsed.value, swatch.count, swatch.share),
  };
}

export function slugifyToken(label: string, fallback: string): string {
  const ascii = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!ascii) return fallback;
  return /^[0-9]/.test(ascii) ? `c-${ascii}` : ascii;
}

function getUniqueTokens(swatches: readonly Swatch[]): string[] {
  const seen = new Map<string, number>();
  return swatches.map((swatch, index) => {
    const base = slugifyToken(swatch.label, `color-${index + 1}`);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  });
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function exportCssVariables(swatches: readonly Swatch[], prefix = 'color'): string {
  const safePrefix = slugifyToken(prefix, 'color');
  const tokens = getUniqueTokens(swatches);
  const lines = [':root {'];
  for (let i = 0; i < swatches.length; i += 1) {
    const s = swatches[i];
    const pct = (s.share * 100).toFixed(1);
    lines.push(`  --${safePrefix}-${tokens[i]}: ${s.hex}; /* ${pct}% · ${formatRgb(s.rgb)} */`);
  }
  lines.push('}');
  return lines.join('\n');
}

export function exportTailwindConfig(swatches: readonly Swatch[], prefix = 'palette'): string {
  const safePrefix = slugifyToken(prefix, 'palette');
  const tokens = getUniqueTokens(swatches);
  const lines = [
    '// tailwind.config.js',
    'export default {',
    '  theme: {',
    '    extend: {',
    '      colors: {',
    `        '${safePrefix}': {`,
  ];
  for (let i = 0; i < swatches.length; i += 1) {
    lines.push(`          '${tokens[i]}': '${swatches[i].hex}',`);
  }
  lines.push('        },', '      },', '    },', '  },', '};');
  return lines.join('\n');
}

export function exportJson(swatches: readonly Swatch[], paletteName = 'image-palette'): string {
  const tokens = getUniqueTokens(swatches);
  const payload = {
    name: paletteName,
    count: swatches.length,
    colors: swatches.map((s, i) => ({
      token: tokens[i],
      label: s.label,
      hex: s.hex,
      rgb: s.rgb,
      hsl: s.hsl,
      oklch: s.oklch,
      share: Number(s.share.toFixed(4)),
      percent: Number((s.share * 100).toFixed(2)),
      contrastWhite: Number(s.contrastWhite.toFixed(2)),
      contrastBlack: Number(s.contrastBlack.toFixed(2)),
      bestTextHex: s.bestTextHex,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function exportScss(swatches: readonly Swatch[], prefix = 'color'): string {
  const safePrefix = slugifyToken(prefix, 'color');
  const tokens = getUniqueTokens(swatches);
  const lines: string[] = [];
  for (let i = 0; i < swatches.length; i += 1) {
    lines.push(`$${safePrefix}-${tokens[i]}: ${swatches[i].hex};`);
  }
  lines.push('', `$${safePrefix}-palette: (`);
  for (let i = 0; i < swatches.length; i += 1) {
    const comma = i < swatches.length - 1 ? ',' : '';
    lines.push(`  '${tokens[i]}': $${safePrefix}-${tokens[i]}${comma}`);
  }
  lines.push(');');
  return lines.join('\n');
}

export function exportCsv(swatches: readonly Swatch[]): string {
  const tokens = getUniqueTokens(swatches);
  const rows: string[] = [
    'token,label,hex,rgb,hsl,oklch,share_pct,contrast_white,contrast_black,best_text',
  ];
  for (let i = 0; i < swatches.length; i += 1) {
    const s = swatches[i];
    const cells = [
      tokens[i],
      s.label,
      s.hex,
      formatRgb(s.rgb),
      formatHsl(s.hsl),
      formatOklch(s.oklch),
      (s.share * 100).toFixed(1),
      s.contrastWhite.toFixed(2),
      s.contrastBlack.toFixed(2),
      s.bestTextHex,
    ];
    rows.push(cells.map(escapeCsvCell).join(','));
  }
  return rows.join('\n');
}

export function exportPalette(
  swatches: readonly Swatch[],
  format: ExportFormat,
  options: { prefix?: string; paletteName?: string } = {},
): string {
  if (format === 'css') return exportCssVariables(swatches, options.prefix);
  if (format === 'tailwind') return exportTailwindConfig(swatches, options.prefix ?? 'palette');
  if (format === 'json') return exportJson(swatches, options.paletteName);
  if (format === 'scss') return exportScss(swatches, options.prefix);
  return exportCsv(swatches);
}

export function getExportExtension(format: ExportFormat): string {
  if (format === 'css') return 'css';
  if (format === 'tailwind') return 'js';
  if (format === 'json') return 'json';
  if (format === 'scss') return 'scss';
  return 'csv';
}

export function getExportMimeType(format: ExportFormat): string {
  if (format === 'css') return 'text/css';
  if (format === 'tailwind') return 'text/javascript';
  if (format === 'json') return 'application/json';
  if (format === 'scss') return 'text/plain';
  return 'text/csv';
}

export function buildExportFilename(sourceName: string, extension: string): string {
  const withoutExt = sourceName.replace(/\.[^.]+$/, '');
  const base = slugifyToken(withoutExt, 'image');
  const safeExt = extension.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'txt';
  return `${base}-palette.${safeExt}`;
}
