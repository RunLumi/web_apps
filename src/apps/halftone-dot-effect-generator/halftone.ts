export type PrintMode = 'mono' | 'duotone' | 'cmyk' | 'bayer';

export type DotShape = 'circle' | 'diamond' | 'square' | 'line' | 'cross';

export type PalettePresetId =
  | 'newsprint'
  | 'riso-pink-blue'
  | 'blueprint'
  | 'pop-yellow-black'
  | 'sage-cream'
  | 'classic-bw';

export type RgbColor = {
  r: number;
  g: number;
  b: number;
};

export type CmykColor = {
  c: number;
  m: number;
  y: number;
  k: number;
};

export type PalettePreset = {
  id: PalettePresetId;
  paperHex: string;
  inkHex: string;
  secondaryInkHex: string;
  recommendedMode: PrintMode;
};

export type HalftoneSettings = {
  mode: PrintMode;
  shape: DotShape;
  cellSize: number;
  angleDeg: number;
  contrast: number;
  brightness: number;
  gamma: number;
  minRadiusRatio: number;
  maxRadiusRatio: number;
  invert: boolean;
  misregisterPx: number;
  paperHex: string;
  inkHex: string;
  secondaryInkHex: string;
};

export type HalftoneDot = {
  x: number;
  y: number;
  radius: number;
  density: number;
  angleDeg: number;
};

export type PlateKey = 'mono' | 'duo-a' | 'duo-b' | 'c' | 'm' | 'y' | 'k';

export type HalftonePlate = {
  key: PlateKey;
  colorHex: string;
  angleDeg: number;
  opacity: number;
  dots: HalftoneDot[];
};

export type HalftoneStats = {
  totalDots: number;
  plateCount: number;
  avgDensity: number;
  inkCoverageFraction: number;
};

export type SvgBuildResult = {
  svg: string;
  elementCount: number;
  truncated: boolean;
};

export type ValidationResult<T, E extends string> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export const ACCEPTED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_PIXELS = 40_000_000;
export const MAX_PROCESS_DIMENSION = 1400;
export const MAX_SVG_ELEMENTS = 18_000;

export const MIN_CELL_SIZE = 4;
export const MAX_CELL_SIZE = 32;
export const MIN_ANGLE_DEG = 0;
export const MAX_ANGLE_DEG = 90;
export const MIN_CONTRAST = -100;
export const MAX_CONTRAST = 100;
export const MIN_BRIGHTNESS = -100;
export const MAX_BRIGHTNESS = 100;
export const MIN_GAMMA = 0.4;
export const MAX_GAMMA = 2.4;
export const MIN_RADIUS_RATIO = 0;
export const MAX_RADIUS_RATIO_CAP = 0.85;
export const MIN_MISREGISTER_PX = 0;
export const MAX_MISREGISTER_PX = 12;

export const PRINT_MODES: readonly PrintMode[] = ['mono', 'duotone', 'cmyk', 'bayer'] as const;
export const DOT_SHAPES: readonly DotShape[] = [
  'circle',
  'diamond',
  'square',
  'line',
  'cross',
] as const;

export const CMYK_SCREEN_ANGLES = {
  c: 15,
  m: 75,
  y: 0,
  k: 45,
} as const;

export const CMYK_INK_HEX = {
  c: '#00a0e9',
  m: '#e4007f',
  y: '#ffd800',
  k: '#1c1917',
} as const;

export const BAYER_4X4: readonly (readonly [number, number, number, number])[] = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

export const PALETTE_PRESETS: readonly PalettePreset[] = [
  {
    id: 'newsprint',
    paperHex: '#f4efe2',
    inkHex: '#1f1d1a',
    secondaryInkHex: '#7c6f64',
    recommendedMode: 'mono',
  },
  {
    id: 'riso-pink-blue',
    paperHex: '#fbf6ed',
    inkHex: '#1d4ed8',
    secondaryInkHex: '#ff48b0',
    recommendedMode: 'duotone',
  },
  {
    id: 'blueprint',
    paperHex: '#0b2545',
    inkHex: '#dbeafe',
    secondaryInkHex: '#38bdf8',
    recommendedMode: 'mono',
  },
  {
    id: 'pop-yellow-black',
    paperHex: '#fde047',
    inkHex: '#111827',
    secondaryInkHex: '#dc2626',
    recommendedMode: 'duotone',
  },
  {
    id: 'sage-cream',
    paperHex: '#f5f1e6',
    inkHex: '#1e3a2f',
    secondaryInkHex: '#c2593f',
    recommendedMode: 'duotone',
  },
  {
    id: 'classic-bw',
    paperHex: '#ffffff',
    inkHex: '#0a0a0a',
    secondaryInkHex: '#4b5563',
    recommendedMode: 'mono',
  },
] as const;

export const DEFAULT_SETTINGS: HalftoneSettings = {
  mode: 'cmyk',
  shape: 'circle',
  cellSize: 8,
  angleDeg: 45,
  contrast: 12,
  brightness: 0,
  gamma: 1,
  minRadiusRatio: 0,
  maxRadiusRatio: 0.6,
  invert: false,
  misregisterPx: 1,
  paperHex: '#f4efe2',
  inkHex: '#1d4ed8',
  secondaryInkHex: '#ff48b0',
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function normalizeHexColor(input: string, fallback: string): string {
  const trimmed = input.trim();
  const six = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (six) return '#' + six[1].toLowerCase();
  const three = /^#?([0-9a-fA-F]{3})$/.exec(trimmed);
  if (three) {
    const [r, g, b] = three[1].toLowerCase().split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

export function hexToRgb(hex: string): RgbColor {
  const safe = normalizeHexColor(hex, '#000000');
  return {
    r: parseInt(safe.slice(1, 3), 16),
    g: parseInt(safe.slice(3, 5), 16),
    b: parseInt(safe.slice(5, 7), 16),
  };
}

export function rgbLuminance(r: number, g: number, b: number): number {
  const cr = clamp(r, 0, 255);
  const cg = clamp(g, 0, 255);
  const cb = clamp(b, 0, 255);
  return (0.2126 * cr + 0.7152 * cg + 0.0722 * cb) / 255;
}

/**
 * Standard key-black RGB -> CMYK separation matching offset press plates.
 * Returns channel densities normalized in [0, 1].
 */
export function rgbToCmyk(r: number, g: number, b: number): CmykColor {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;

  const maxChannel = Math.max(rn, gn, bn);
  const k = 1 - maxChannel;
  if (maxChannel <= 0) {
    return { c: 0, m: 0, y: 0, k: 1 };
  }
  return {
    c: clamp((maxChannel - rn) / maxChannel, 0, 1),
    m: clamp((maxChannel - gn) / maxChannel, 0, 1),
    y: clamp((maxChannel - bn) / maxChannel, 0, 1),
    k: clamp(k, 0, 1),
  };
}

/**
 * Applies brightness shift, smooth contrast scaling, and gamma curve to a [0, 1] density.
 */
export function applyToneCurve(
  value01: number,
  contrast: number,
  brightness: number,
  gamma: number,
): number {
  let v = clamp(value01, 0, 1);

  const safeBrightness = clamp(brightness, MIN_BRIGHTNESS, MAX_BRIGHTNESS);
  v = clamp(v + safeBrightness / 200, 0, 1);

  const safeContrast = clamp(contrast, MIN_CONTRAST, MAX_CONTRAST) * 1.28;
  const factor = (259 * (safeContrast + 255)) / (255 * (259 - safeContrast));
  v = clamp(factor * (v - 0.5) + 0.5, 0, 1);

  const safeGamma = clamp(gamma, MIN_GAMMA, MAX_GAMMA);
  v = clamp(Math.pow(v, 1 / safeGamma), 0, 1);

  return v;
}

/**
 * Converts ink density [0, 1] into dot radius using area-proportional sqrt scaling
 * so visual ink coverage grows linearly with tonal density.
 */
export function densityToRadius(
  density: number,
  cellSize: number,
  minRadiusRatio: number,
  maxRadiusRatio: number,
  invert: boolean,
): number {
  const safeCell = clamp(cellSize, MIN_CELL_SIZE, MAX_CELL_SIZE);
  const safeMin = clamp(minRadiusRatio, MIN_RADIUS_RATIO, 0.5);
  const safeMax = clamp(maxRadiusRatio, Math.max(0.2, safeMin), MAX_RADIUS_RATIO_CAP);
  const raw = clamp(density, 0, 1);
  const effective = invert ? 1 - raw : raw;

  if (effective <= 0.004 && safeMin <= 0) {
    return 0;
  }
  const scaled = safeMin + (safeMax - safeMin) * Math.sqrt(effective);
  return clamp(safeCell * scaled, 0, safeCell * safeMax);
}

export function clampSettings(input: HalftoneSettings): HalftoneSettings {
  const minRadiusRatio = clamp(input.minRadiusRatio, MIN_RADIUS_RATIO, 0.5);
  const maxRadiusRatio = clamp(
    input.maxRadiusRatio,
    Math.max(0.2, minRadiusRatio),
    MAX_RADIUS_RATIO_CAP,
  );
  return {
    mode: PRINT_MODES.includes(input.mode) ? input.mode : DEFAULT_SETTINGS.mode,
    shape: DOT_SHAPES.includes(input.shape) ? input.shape : DEFAULT_SETTINGS.shape,
    cellSize: Math.round(clamp(input.cellSize, MIN_CELL_SIZE, MAX_CELL_SIZE)),
    angleDeg: clamp(input.angleDeg, MIN_ANGLE_DEG, MAX_ANGLE_DEG),
    contrast: clamp(input.contrast, MIN_CONTRAST, MAX_CONTRAST),
    brightness: clamp(input.brightness, MIN_BRIGHTNESS, MAX_BRIGHTNESS),
    gamma: clamp(input.gamma, MIN_GAMMA, MAX_GAMMA),
    minRadiusRatio,
    maxRadiusRatio,
    invert: Boolean(input.invert),
    misregisterPx: clamp(input.misregisterPx, MIN_MISREGISTER_PX, MAX_MISREGISTER_PX),
    paperHex: normalizeHexColor(input.paperHex, DEFAULT_SETTINGS.paperHex),
    inkHex: normalizeHexColor(input.inkHex, DEFAULT_SETTINGS.inkHex),
    secondaryInkHex: normalizeHexColor(input.secondaryInkHex, DEFAULT_SETTINGS.secondaryInkHex),
  };
}

export function rotatePoint(
  x: number,
  y: number,
  cx: number,
  cy: number,
  angleRad: number,
): { x: number; y: number } {
  const dx = x - cx;
  const dy = y - cy;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

function sampleRegionRgb(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  cx: number,
  cy: number,
  sampleRadius: number,
): RgbColor {
  const step = Math.max(1, Math.floor(sampleRadius * 0.65));
  const x0 = Math.max(0, Math.floor(cx - sampleRadius));
  const x1 = Math.min(width - 1, Math.ceil(cx + sampleRadius));
  const y0 = Math.max(0, Math.floor(cy - sampleRadius));
  const y1 = Math.min(height - 1, Math.ceil(cy + sampleRadius));

  if (x0 > x1 || y0 > y1) {
    const px = Math.round(clamp(cx, 0, width - 1));
    const py = Math.round(clamp(cy, 0, height - 1));
    const idx = (py * width + px) * 4;
    return {
      r: pixels[idx],
      g: pixels[idx + 1],
      b: pixels[idx + 2],
    };
  }

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;

  for (let y = y0; y <= y1; y += step) {
    const rowOffset = y * width;
    for (let x = x0; x <= x1; x += step) {
      const idx = (rowOffset + x) * 4;
      const a = pixels[idx + 3] / 255;
      // Blend transparent pixels against white paper so alpha edges fade cleanly
      sumR += pixels[idx] * a + 255 * (1 - a);
      sumG += pixels[idx + 1] * a + 255 * (1 - a);
      sumB += pixels[idx + 2] * a + 255 * (1 - a);
      count += 1;
    }
  }

  if (count === 0) return { r: 255, g: 255, b: 255 };
  return {
    r: sumR / count,
    g: sumG / count,
    b: sumB / count,
  };
}

function extractPlateDensity(rgb: RgbColor, plateKey: PlateKey): number {
  switch (plateKey) {
    case 'mono':
      return 1 - rgbLuminance(rgb.r, rgb.g, rgb.b);
    case 'duo-a': {
      // Primary shadow plate favors darker & cooler tones
      const lumDark = 1 - rgbLuminance(rgb.r, rgb.g, rgb.b);
      const coolBias = clamp((rgb.b - rgb.r) / 255, -0.25, 0.25) * 0.35;
      return clamp(lumDark * 0.92 + Math.max(0, coolBias), 0, 1);
    }
    case 'duo-b': {
      // Secondary accent plate emphasizes midtones & warmer highlights
      const lumDark = 1 - rgbLuminance(rgb.r, rgb.g, rgb.b);
      const warmBias = clamp((rgb.r - rgb.b) / 255, 0, 1);
      const midtoneBoost = Math.sin(lumDark * Math.PI) * 0.32;
      return clamp(lumDark * 0.65 + warmBias * 0.45 + midtoneBoost * 0.45, 0, 1);
    }
    case 'c':
      return rgbToCmyk(rgb.r, rgb.g, rgb.b).c;
    case 'm':
      return rgbToCmyk(rgb.r, rgb.g, rgb.b).m;
    case 'y':
      return rgbToCmyk(rgb.r, rgb.g, rgb.b).y;
    case 'k':
      return rgbToCmyk(rgb.r, rgb.g, rgb.b).k;
  }
}

export function generatePlateDots(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  plateKey: PlateKey,
  angleDeg: number,
  settings: HalftoneSettings,
  offsetX = 0,
  offsetY = 0,
): HalftoneDot[] {
  if (width <= 0 || height <= 0 || pixels.length < width * height * 4) {
    return [];
  }

  const safe = clampSettings(settings);
  const cell = safe.cellSize;
  const cx = width / 2;
  const cy = height / 2;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Project all 4 image corners into rotated screen coordinates to guarantee full coverage
  const corners = [
    rotatePoint(0, 0, cx, cy, -rad),
    rotatePoint(width, 0, cx, cy, -rad),
    rotatePoint(0, height, cx, cy, -rad),
    rotatePoint(width, height, cx, cy, -rad),
  ];

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const pt of corners) {
    if (pt.x < minU) minU = pt.x;
    if (pt.x > maxU) maxU = pt.x;
    if (pt.y < minV) minV = pt.y;
    if (pt.y > maxV) maxV = pt.y;
  }

  const startU = Math.floor((minU - cell) / cell) * cell;
  const endU = maxU + cell;
  const startV = Math.floor((minV - cell) / cell) * cell;
  const endV = maxV + cell;
  const sampleRadius = Math.max(1, cell * 0.42);
  const dots: HalftoneDot[] = [];

  for (let v = startV; v <= endV; v += cell) {
    const dv = v - cy;
    for (let u = startU; u <= endU; u += cell) {
      const du = u - cx;
      const sx = cx + du * cos - dv * sin;
      const sy = cy + du * sin + dv * cos;

      if (sx < -cell * 0.5 || sx > width + cell * 0.5 || sy < -cell * 0.5 || sy > height + cell * 0.5) {
        continue;
      }

      const rgb = sampleRegionRgb(pixels, width, height, sx, sy, sampleRadius);
      const rawDensity = extractPlateDensity(rgb, plateKey);
      // Adjust luminance tone curve cleanly: brightness lifts light areas (reduces ink),
      // contrast sharpens separation, gamma bends midtones.
      const curvedDensity = applyToneCurve(
        rawDensity,
        safe.contrast,
        -safe.brightness,
        safe.gamma,
      );
      const radius = densityToRadius(
        curvedDensity,
        cell,
        safe.minRadiusRatio,
        safe.maxRadiusRatio,
        safe.invert,
      );

      if (radius < 0.35) continue;

      dots.push({
        x: sx + offsetX,
        y: sy + offsetY,
        radius,
        density: safe.invert ? 1 - curvedDensity : curvedDensity,
        angleDeg,
      });
    }
  }

  return dots;
}

export function buildHalftonePlates(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  settings: HalftoneSettings,
): HalftonePlate[] {
  const safe = clampSettings(settings);
  const mis = safe.misregisterPx;

  if (safe.mode === 'bayer') {
    return [];
  }

  if (safe.mode === 'mono') {
    return [
      {
        key: 'mono',
        colorHex: safe.inkHex,
        angleDeg: safe.angleDeg,
        opacity: 1,
        dots: generatePlateDots(pixels, width, height, 'mono', safe.angleDeg, safe, 0, 0),
      },
    ];
  }

  if (safe.mode === 'duotone') {
    const angleA = safe.angleDeg;
    const angleB = (safe.angleDeg + 30) % 90;
    return [
      {
        key: 'duo-b',
        colorHex: safe.secondaryInkHex,
        angleDeg: angleB,
        opacity: 0.9,
        dots: generatePlateDots(
          pixels,
          width,
          height,
          'duo-b',
          angleB,
          safe,
          mis * 0.55,
          mis * 0.35,
        ),
      },
      {
        key: 'duo-a',
        colorHex: safe.inkHex,
        angleDeg: angleA,
        opacity: 0.92,
        dots: generatePlateDots(
          pixels,
          width,
          height,
          'duo-a',
          angleA,
          safe,
          -mis * 0.55,
          -mis * 0.35,
        ),
      },
    ];
  }

  // True 4-plate CMYK offset rosette: C=15°, M=75°, Y=0°, K=45°
  return [
    {
      key: 'y',
      colorHex: CMYK_INK_HEX.y,
      angleDeg: CMYK_SCREEN_ANGLES.y,
      opacity: 0.92,
      dots: generatePlateDots(
        pixels,
        width,
        height,
        'y',
        CMYK_SCREEN_ANGLES.y,
        safe,
        0,
        mis * 0.7,
      ),
    },
    {
      key: 'c',
      colorHex: CMYK_INK_HEX.c,
      angleDeg: CMYK_SCREEN_ANGLES.c,
      opacity: 0.92,
      dots: generatePlateDots(
        pixels,
        width,
        height,
        'c',
        CMYK_SCREEN_ANGLES.c,
        safe,
        -mis * 0.75,
        mis * 0.25,
      ),
    },
    {
      key: 'm',
      colorHex: CMYK_INK_HEX.m,
      angleDeg: CMYK_SCREEN_ANGLES.m,
      opacity: 0.92,
      dots: generatePlateDots(
        pixels,
        width,
        height,
        'm',
        CMYK_SCREEN_ANGLES.m,
        safe,
        mis * 0.75,
        -mis * 0.25,
      ),
    },
    {
      key: 'k',
      colorHex: CMYK_INK_HEX.k,
      angleDeg: CMYK_SCREEN_ANGLES.k,
      opacity: 0.95,
      dots: generatePlateDots(pixels, width, height, 'k', CMYK_SCREEN_ANGLES.k, safe, 0, 0),
    },
  ];
}

export function bayerThreshold(x: number, y: number): number {
  const row = ((Math.floor(y) % 4) + 4) % 4;
  const col = ((Math.floor(x) % 4) + 4) % 4;
  return (BAYER_4X4[row][col] + 0.5) / 16;
}

/**
 * Crisp retro Bayer 4×4 ordered dithering.
 * Scales pixel block size with cellSize so dot pitch directly tunes the stipple grain.
 */
export function renderBayerDitherPixels(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  settings: HalftoneSettings,
): Uint8ClampedArray {
  const safe = clampSettings(settings);
  const out = new Uint8ClampedArray(width * height * 4);
  if (width <= 0 || height <= 0 || src.length < width * height * 4) {
    return out;
  }

  const block = Math.max(1, Math.round(safe.cellSize / 4));
  const paper = hexToRgb(safe.paperHex);
  const ink = hexToRgb(safe.inkHex);

  for (let by = 0; by < height; by += block) {
    const bh = Math.min(block, height - by);
    const cellY = Math.floor(by / block);
    for (let bx = 0; bx < width; bx += block) {
      const bw = Math.min(block, width - bx);
      const cellX = Math.floor(bx / block);

      let sumLum = 0;
      let count = 0;
      for (let yy = 0; yy < bh; yy += 1) {
        const rowOff = (by + yy) * width;
        for (let xx = 0; xx < bw; xx += 1) {
          const idx = (rowOff + bx + xx) * 4;
          const a = src[idx + 3] / 255;
          const r = src[idx] * a + 255 * (1 - a);
          const g = src[idx + 1] * a + 255 * (1 - a);
          const b = src[idx + 2] * a + 255 * (1 - a);
          sumLum += 1 - rgbLuminance(r, g, b);
          count += 1;
        }
      }

      const rawDensity = count > 0 ? sumLum / count : 0;
      const curved = applyToneCurve(rawDensity, safe.contrast, -safe.brightness, safe.gamma);
      const effective = safe.invert ? 1 - curved : curved;
      const isInk = effective >= bayerThreshold(cellX, cellY);
      const col = isInk ? ink : paper;

      for (let yy = 0; yy < bh; yy += 1) {
        const rowOff = (by + yy) * width;
        for (let xx = 0; xx < bw; xx += 1) {
          const idx = (rowOff + bx + xx) * 4;
          out[idx] = col.r;
          out[idx + 1] = col.g;
          out[idx + 2] = col.b;
          out[idx + 3] = 255;
        }
      }
    }
  }

  return out;
}

/**
 * Pure grayscale Floyd-Steinberg error-diffusion dithering.
 * Input values are [0, 255] grayscale luminance; output values are 0 (ink) or 255 (paper).
 */
export function floydSteinbergDitherGray(
  luma: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height);
  if (width <= 0 || height <= 0 || luma.length < width * height) {
    return out;
  }

  const work = new Float32Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    work[i] = luma[i];
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      const oldVal = work[idx];
      const newVal = oldVal >= 128 ? 255 : 0;
      const err = oldVal - newVal;
      out[idx] = newVal;

      if (x + 1 < width) work[idx + 1] += (err * 7) / 16;
      if (y + 1 < height) {
        if (x - 1 >= 0) work[idx + width - 1] += (err * 3) / 16;
        work[idx + width] += (err * 5) / 16;
        if (x + 1 < width) work[idx + width + 1] += (err * 1) / 16;
      }
    }
  }

  return out;
}

export function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
}

export function buildDotSvgElement(
  dot: HalftoneDot,
  shape: DotShape,
  cellSize: number,
): string {
  const x = fmt(dot.x);
  const y = fmt(dot.y);
  const r = fmt(dot.radius);
  const rot = fmt(dot.angleDeg);

  switch (shape) {
    case 'circle':
      return `<circle cx="${x}" cy="${y}" r="${r}"/>`;
    case 'square': {
      const size = fmt(dot.radius * 1.72);
      const half = fmt(-dot.radius * 0.86);
      return `<rect x="${half}" y="${half}" width="${size}" height="${size}" transform="translate(${x} ${y}) rotate(${rot})"/>`;
    }
    case 'diamond': {
      const d = fmt(dot.radius * 1.28);
      return `<polygon points="0,-${d} ${d},0 0,${d} -${d},0" transform="translate(${x} ${y}) rotate(${rot})"/>`;
    }
    case 'line': {
      const halfLen = fmt(cellSize * 0.56);
      const thickness = fmt(Math.max(0.6, dot.radius * 1.45));
      return `<line x1="-${halfLen}" y1="0" x2="${halfLen}" y2="0" stroke-width="${thickness}" stroke-linecap="butt" transform="translate(${x} ${y}) rotate(${rot})"/>`;
    }
    case 'cross': {
      const arm = fmt(dot.radius * 1.22);
      const thickness = fmt(Math.max(0.6, dot.radius * 0.58));
      return `<path d="M-${arm} 0H${arm}M0-${arm}V${arm}" stroke-width="${thickness}" stroke-linecap="round" transform="translate(${x} ${y}) rotate(${rot})"/>`;
    }
  }
}

/**
 * Generates a standalone, print-ready vector SVG from halftone plates.
 * Safe for screen printers, laser cutters, and Illustrator import.
 */
export function buildHalftoneSvg(
  plates: readonly HalftonePlate[],
  width: number,
  height: number,
  settings: HalftoneSettings,
  maxElements = MAX_SVG_ELEMENTS,
): SvgBuildResult {
  const safe = clampSettings(settings);
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const paperFill = escapeXml(safe.paperHex);
  const isStroked = safe.shape === 'line' || safe.shape === 'cross';

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${safeW} ${safeH}" width="${safeW}" height="${safeH}">`,
    `<rect width="${safeW}" height="${safeH}" fill="${paperFill}"/>`,
  ];

  let count = 0;
  let truncated = false;

  for (const plate of plates) {
    if (plate.dots.length === 0) continue;
    const color = escapeXml(plate.colorHex);
    const blendAttr =
      plates.length > 1 ? ' style="mix-blend-mode:multiply"' : '';
    const opAttr = plate.opacity < 0.995 ? ` opacity="${fmt(plate.opacity)}"` : '';
    const paintAttr = isStroked
      ? `fill="none" stroke="${color}"`
      : `fill="${color}"`;
    parts.push(`<g data-plate="${escapeXml(plate.key)}" ${paintAttr}${opAttr}${blendAttr}>`);

    for (const dot of plate.dots) {
      if (count >= maxElements) {
        truncated = true;
        break;
      }
      parts.push(buildDotSvgElement(dot, safe.shape, safe.cellSize));
      count += 1;
    }
    parts.push('</g>');
    if (truncated) break;
  }

  parts.push('</svg>');

  return {
    svg: parts.join('\n'),
    elementCount: count,
    truncated,
  };
}

export function computeHalftoneStats(
  plates: readonly HalftonePlate[],
  width: number,
  height: number,
): HalftoneStats {
  const canvasArea = Math.max(1, width * height);
  let totalDots = 0;
  let sumDensity = 0;
  let totalDotArea = 0;

  for (const plate of plates) {
    for (const dot of plate.dots) {
      totalDots += 1;
      sumDensity += dot.density;
      totalDotArea += Math.PI * dot.radius * dot.radius;
    }
  }

  return {
    totalDots,
    plateCount: plates.length,
    avgDensity: totalDots > 0 ? sumDensity / totalDots : 0,
    inkCoverageFraction: clamp(totalDotArea / canvasArea, 0, 1),
  };
}

export function validateImageFileMeta(
  mimeType: string,
  sizeBytes: number,
): ValidationResult<true, 'invalid_type' | 'invalid_size'> {
  if (!(ACCEPTED_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return { ok: false, error: 'invalid_type' };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_FILE_BYTES) {
    return { ok: false, error: 'invalid_size' };
  }
  return { ok: true, value: true };
}

export function validateImageDimensions(
  width: number,
  height: number,
): ValidationResult<{ width: number; height: number }, 'invalid_dimensions' | 'too_many_pixels'> {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    return { ok: false, error: 'invalid_dimensions' };
  }
  const w = Math.floor(width);
  const h = Math.floor(height);
  if (w * h > MAX_PIXELS) {
    return { ok: false, error: 'too_many_pixels' };
  }
  return { ok: true, value: { width: w, height: h } };
}
