export type CvdType =
  | 'normal'
  | 'deuteranomaly'
  | 'deuteranopia'
  | 'protanomaly'
  | 'protanopia'
  | 'tritanomaly'
  | 'tritanopia'
  | 'achromatopsia';

export type Matrix3x3 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export type Rgb = {
  r: number;
  g: number;
  b: number;
};

export type Lab = {
  l: number;
  a: number;
  b: number;
};

export type DistinctionStatus = 'good' | 'caution' | 'poor';

export type PaletteItem = {
  id: string;
  hex: string;
  name?: string;
  labelKey?: string;
};

export type PairComparison = {
  id: string;
  a: PaletteItem;
  b: PaletteItem;
  simulatedHexA: string;
  simulatedHexB: string;
  originalDeltaE: number;
  simulatedDeltaE: number;
  retentionPct: number;
  status: DistinctionStatus;
};

export type CvdInfo = {
  id: CvdType;
  labelKey: string;
  descKey: string;
  prevalenceKey: string;
  severity: number;
  matrix: Matrix3x3;
};

export const MAX_PALETTE_COLORS = 8;
export const MIN_PALETTE_COLORS = 2;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_MEGAPIXELS = 24_000_000;

export const DELTA_E_GOOD = 30;
export const DELTA_E_CAUTION = 15;

export const IDENTITY_MATRIX: Matrix3x3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

// Machado, Oliveira & Fernandes (2009) severity = 1.0 linear-RGB matrices
// (aligned with Viénot 1999 dichromat projections, row sums normalized to 1.000000).
const PROTANOPIA_MATRIX: Matrix3x3 = [
  0.152285, 1.052583, -0.204868,
  0.114503, 0.786281, 0.099216,
  -0.003882, -0.048116, 1.051998,
];

const DEUTERANOPIA_MATRIX: Matrix3x3 = [
  0.367322, 0.860646, -0.227968,
  0.280085, 0.672501, 0.047414,
  -0.01182, 0.04294, 0.96888,
];

const TRITANOPIA_MATRIX: Matrix3x3 = [
  1.255528, -0.076749, -0.178779,
  -0.078411, 0.930809, 0.147602,
  0.004733, 0.691367, 0.3039,
];

// Rec. 709 linear-RGB relative luminance for complete monochrome vision.
const ACHROMATOPSIA_MATRIX: Matrix3x3 = [
  0.2126, 0.7152, 0.0722,
  0.2126, 0.7152, 0.0722,
  0.2126, 0.7152, 0.0722,
];

function interpolateMatrix(target: Matrix3x3, severity: number): Matrix3x3 {
  const s = Math.max(0, Math.min(1, severity));
  const inv = 1 - s;
  return [
    inv * IDENTITY_MATRIX[0] + s * target[0],
    inv * IDENTITY_MATRIX[1] + s * target[1],
    inv * IDENTITY_MATRIX[2] + s * target[2],
    inv * IDENTITY_MATRIX[3] + s * target[3],
    inv * IDENTITY_MATRIX[4] + s * target[4],
    inv * IDENTITY_MATRIX[5] + s * target[5],
    inv * IDENTITY_MATRIX[6] + s * target[6],
    inv * IDENTITY_MATRIX[7] + s * target[7],
    inv * IDENTITY_MATRIX[8] + s * target[8],
  ];
}

export const CVD_TYPES: readonly CvdInfo[] = [
  {
    id: 'normal',
    labelKey: 'cvdNormal',
    descKey: 'cvdNormalDesc',
    prevalenceKey: 'prevNormal',
    severity: 0,
    matrix: IDENTITY_MATRIX,
  },
  {
    id: 'deuteranomaly',
    labelKey: 'cvdDeuteranomaly',
    descKey: 'cvdDeuteranomalyDesc',
    prevalenceKey: 'prevDeuteranomaly',
    severity: 0.6,
    matrix: interpolateMatrix(DEUTERANOPIA_MATRIX, 0.6),
  },
  {
    id: 'deuteranopia',
    labelKey: 'cvdDeuteranopia',
    descKey: 'cvdDeuteranopiaDesc',
    prevalenceKey: 'prevDeuteranopia',
    severity: 1,
    matrix: DEUTERANOPIA_MATRIX,
  },
  {
    id: 'protanomaly',
    labelKey: 'cvdProtanomaly',
    descKey: 'cvdProtanomalyDesc',
    prevalenceKey: 'prevProtanomaly',
    severity: 0.6,
    matrix: interpolateMatrix(PROTANOPIA_MATRIX, 0.6),
  },
  {
    id: 'protanopia',
    labelKey: 'cvdProtanopia',
    descKey: 'cvdProtanopiaDesc',
    prevalenceKey: 'prevProtanopia',
    severity: 1,
    matrix: PROTANOPIA_MATRIX,
  },
  {
    id: 'tritanomaly',
    labelKey: 'cvdTritanomaly',
    descKey: 'cvdTritanomalyDesc',
    prevalenceKey: 'prevTritanomaly',
    severity: 0.6,
    matrix: interpolateMatrix(TRITANOPIA_MATRIX, 0.6),
  },
  {
    id: 'tritanopia',
    labelKey: 'cvdTritanopia',
    descKey: 'cvdTritanopiaDesc',
    prevalenceKey: 'prevTritanopia',
    severity: 1,
    matrix: TRITANOPIA_MATRIX,
  },
  {
    id: 'achromatopsia',
    labelKey: 'cvdAchromatopsia',
    descKey: 'cvdAchromatopsiaDesc',
    prevalenceKey: 'prevAchromatopsia',
    severity: 1,
    matrix: ACHROMATOPSIA_MATRIX,
  },
];

export const CVD_MAP: Readonly<Record<CvdType, CvdInfo>> = Object.fromEntries(
  CVD_TYPES.map((info) => [info.id, info]),
) as Record<CvdType, CvdInfo>;

export const DEFAULT_PALETTE: readonly PaletteItem[] = [
  { id: 'error', hex: '#dc2626', labelKey: 'swatchError' },
  { id: 'success', hex: '#16a34a', labelKey: 'swatchSuccess' },
  { id: 'info', hex: '#2563eb', labelKey: 'swatchInfo' },
  { id: 'warning', hex: '#f59e0b', labelKey: 'swatchWarning' },
];

export function isCvdType(value: string): value is CvdType {
  return Object.prototype.hasOwnProperty.call(CVD_MAP, value);
}

/**
 * Convert a single sRGB channel in [0, 1] to linear light (IEC 61966-2-1).
 */
export function srgbToLinear(c: number): number {
  const clamped = c < 0 ? 0 : c > 1 ? 1 : c;
  return clamped <= 0.04045 ? clamped / 12.92 : Math.pow((clamped + 0.055) / 1.055, 2.4);
}

/**
 * Convert a single linear-light channel to sRGB in [0, 1] (IEC 61966-2-1).
 */
export function linearToSrgb(c: number): number {
  const clamped = c < 0 ? 0 : c > 1 ? 1 : c;
  return clamped <= 0.0031308
    ? 12.92 * clamped
    : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}

const SRGB_TO_LINEAR_LUT = new Float64Array(256);
for (let i = 0; i < 256; i++) {
  SRGB_TO_LINEAR_LUT[i] = srgbToLinear(i / 255);
}

function clampByte(n: number): number {
  const r = Math.round(n);
  return r < 0 ? 0 : r > 255 ? 255 : r;
}

function linearToSrgbByte(c: number): number {
  if (c <= 0) return 0;
  if (c >= 1) return 255;
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return clampByte(s * 255);
}

const HEX_RE = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function parseHex(hex: string): Rgb | null {
  const trimmed = hex.trim();
  const match = HEX_RE.exec(trimmed);
  if (!match) return null;
  let raw = match[1];
  if (raw.length === 3) {
    raw = raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2];
  }
  const n = Number.parseInt(raw, 16);
  return {
    r: (n >> 16) & 0xff,
    g: (n >> 8) & 0xff,
    b: n & 0xff,
  };
}

export function isValidHex(hex: string): boolean {
  return parseHex(hex) !== null;
}

/** True when a typed hex draft exists (even an empty one) and is not a color. */
export function isInvalidDraft(draft: string | undefined): boolean {
  return draft !== undefined && !isValidHex(draft);
}

export function normalizeHex(hex: string): string | null {
  const rgb = parseHex(hex);
  return rgb ? rgbToHex(rgb) : null;
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const toPair = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${toPair(r)}${toPair(g)}${toPair(b)}`;
}

export function simulateRgb(rgb: Rgb, type: CvdType): Rgb {
  const r = clampByte(rgb.r);
  const g = clampByte(rgb.g);
  const b = clampByte(rgb.b);
  if (type === 'normal') return { r, g, b };

  const lr = SRGB_TO_LINEAR_LUT[r];
  const lg = SRGB_TO_LINEAR_LUT[g];
  const lb = SRGB_TO_LINEAR_LUT[b];

  if (type === 'achromatopsia') {
    const lum = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
    const v = linearToSrgbByte(lum);
    return { r: v, g: v, b: v };
  }

  // Exact gray preservation for achromatic pixels.
  if (r === g && g === b) return { r, g, b };

  const m = CVD_MAP[type].matrix;
  const sr = m[0] * lr + m[1] * lg + m[2] * lb;
  const sg = m[3] * lr + m[4] * lg + m[5] * lb;
  const sb = m[6] * lr + m[7] * lg + m[8] * lb;

  return {
    r: linearToSrgbByte(sr),
    g: linearToSrgbByte(sg),
    b: linearToSrgbByte(sb),
  };
}

export function simulateColorHex(hex: string, type: CvdType): string {
  const rgb = parseHex(hex);
  if (!rgb) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  return rgbToHex(simulateRgb(rgb, type));
}

/**
 * Simulate color vision deficiency on an RGBA pixel buffer (Uint8ClampedArray).
 * Alpha bytes are always preserved untouched.
 * When `inPlace` is false (default), a new Uint8ClampedArray is returned.
 */
export function simulateImageBuffer(
  rgba: Uint8ClampedArray,
  type: CvdType,
  inPlace = false,
): Uint8ClampedArray {
  if (rgba.length % 4 !== 0) {
    throw new Error('RGBA buffer length must be a multiple of 4.');
  }

  const out = inPlace ? rgba : new Uint8ClampedArray(rgba);
  if (type === 'normal') return out;

  const lut = SRGB_TO_LINEAR_LUT;

  if (type === 'achromatopsia') {
    for (let i = 0; i < out.length; i += 4) {
      const lum = 0.2126 * lut[out[i]] + 0.7152 * lut[out[i + 1]] + 0.0722 * lut[out[i + 2]];
      const v = linearToSrgbByte(lum);
      out[i] = v;
      out[i + 1] = v;
      out[i + 2] = v;
      // out[i + 3] alpha left untouched
    }
    return out;
  }

  const m = CVD_MAP[type].matrix;
  const m0 = m[0];
  const m1 = m[1];
  const m2 = m[2];
  const m3 = m[3];
  const m4 = m[4];
  const m5 = m[5];
  const m6 = m[6];
  const m7 = m[7];
  const m8 = m[8];

  for (let i = 0; i < out.length; i += 4) {
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];
    if (r === g && g === b) continue;

    const lr = lut[r];
    const lg = lut[g];
    const lb = lut[b];

    out[i] = linearToSrgbByte(m0 * lr + m1 * lg + m2 * lb);
    out[i + 1] = linearToSrgbByte(m3 * lr + m4 * lg + m5 * lb);
    out[i + 2] = linearToSrgbByte(m6 * lr + m7 * lg + m8 * lb);
    // out[i + 3] alpha left untouched
  }

  return out;
}

function labF(t: number): number {
  const delta = 6 / 29;
  return t > delta * delta * delta ? Math.cbrt(t) : t / (3 * delta * delta) + 4 / 29;
}

/**
 * Convert sRGB (0..255) to CIE L*a*b* using D65 reference white.
 */
export function rgbToLab(rgb: Rgb): Lab {
  const r = SRGB_TO_LINEAR_LUT[clampByte(rgb.r)];
  const g = SRGB_TO_LINEAR_LUT[clampByte(rgb.g)];
  const b = SRGB_TO_LINEAR_LUT[clampByte(rgb.b)];

  // sRGB linear -> CIE XYZ (D65)
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = (0.2126729 * r + 0.7151522 * g + 0.072175 * b) / 1.0;
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;

  const fx = labF(x);
  const fy = labF(y);
  const fz = labF(z);

  return {
    l: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

/**
 * Compute perceptual CIE76 Euclidean distance (ΔE*76) between two RGB colors.
 */
export function deltaE76Rgb(a: Rgb, b: Rgb): number {
  const la = rgbToLab(a);
  const lb = rgbToLab(b);
  const dl = la.l - lb.l;
  const da = la.a - lb.a;
  const db = la.b - lb.b;
  return Math.sqrt(dl * dl + da * da + db * db);
}

/**
 * Compute perceptual CIE76 Euclidean distance (ΔE*76) between two hex colors.
 */
export function deltaE76(hexA: string, hexB: string): number {
  const a = parseHex(hexA);
  const b = parseHex(hexB);
  if (!a || !b) {
    throw new Error(`Invalid hex color pair: ${hexA}, ${hexB}`);
  }
  return deltaE76Rgb(a, b);
}

export function classifyDeltaE(deltaE: number): DistinctionStatus {
  if (deltaE >= DELTA_E_GOOD) return 'good';
  if (deltaE >= DELTA_E_CAUTION) return 'caution';
  return 'poor';
}

export function analyzePalettePairs(
  items: readonly PaletteItem[],
  type: CvdType,
): PairComparison[] {
  const pairs: PairComparison[] = [];
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    const rgbA = parseHex(a.hex);
    if (!rgbA) continue;
    const simRgbA = simulateRgb(rgbA, type);
    const simHexA = rgbToHex(simRgbA);

    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      const rgbB = parseHex(b.hex);
      if (!rgbB) continue;
      const simRgbB = simulateRgb(rgbB, type);
      const simHexB = rgbToHex(simRgbB);

      const originalDeltaE = deltaE76Rgb(rgbA, rgbB);
      const simulatedDeltaE = deltaE76Rgb(simRgbA, simRgbB);
      const retentionPct =
        originalDeltaE > 0.0001
          ? Math.min(100, Math.round((simulatedDeltaE / originalDeltaE) * 100))
          : 100;

      pairs.push({
        id: `${a.id}-${b.id}`,
        a,
        b,
        simulatedHexA: simHexA,
        simulatedHexB: simHexB,
        originalDeltaE,
        simulatedDeltaE,
        retentionPct,
        status: classifyDeltaE(simulatedDeltaE),
      });
    }
  }
  return pairs;
}

/**
 * Text shown in the editable name field. A typed name is kept as typed, so a
 * space or an emptied field is not trimmed or refilled while the user edits.
 */
export function nameFieldValue(item: PaletteItem, fallback: string): string {
  return item.name ?? fallback;
}

/** A simulated photo is current only while its type is still the selected one. */
export function resultForType<T extends { type: CvdType }>(
  result: T | undefined,
  type: CvdType,
): T | undefined {
  return result?.type === type ? result : undefined;
}

export function formatCssPalette(
  items: readonly PaletteItem[],
  type: CvdType,
  resolveLabel: (item: PaletteItem) => string,
): string {
  const used = new Set<string>();
  const lines = [
    `/* Simulated: ${type} */`,
    ...items.map((item) => {
      const slug = resolveLabel(item)
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
        .replace(/^-+|-+$/g, '') || item.id;
      // A repeated property name would silently override the earlier color.
      let name = slug;
      for (let n = 2; used.has(name); n++) name = `${slug}-${n}`;
      used.add(name);
      const sim = simulateColorHex(item.hex, type);
      return `--color-${name}: ${sim}; /* original: ${normalizeHex(item.hex) ?? item.hex} */`;
    }),
  ];
  return lines.join('\n');
}
