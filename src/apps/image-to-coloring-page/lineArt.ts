export type LineArtAlgorithm = 'xdog' | 'bold-kids' | 'pencil' | 'stencil';
export type InkColorId = 'black' | 'charcoal' | 'blueprint';
export type PaperSizeId = 'letter' | 'a4';
export type DemoSceneId = 'garden-house' | 'whale-waves' | 'flower-vase';
export type ViewMode = 'split' | 'line-art' | 'original';
export type TonerRating = 'minimal' | 'balanced' | 'heavy';

export type LineArtSettings = {
  algorithm: LineArtAlgorithm;
  thickness: number;
  detail: number;
  smoothing: number;
  threshold: number;
  softShadeHint: boolean;
  speckleCleanup: number;
  inkColor: InkColorId;
  invert: boolean;
  transparentBg: boolean;
};

export type ColoringStats = {
  width: number;
  height: number;
  totalPixels: number;
  inkPixels: number;
  inkCoverage: number;
  binaryInkFraction: number;
  paperWhiteFraction: number;
  removedSpeckles: number;
  tonerRating: TonerRating;
};

export type LineArtResult = {
  rgba: Uint8ClampedArray;
  inkMask: Float32Array;
  stats: ColoringStats;
};

export type PaperSpec = {
  id: PaperSizeId;
  width: number;
  height: number;
  dpi: number;
  marginPx: number;
  innerPadPx: number;
  headerHeight: number;
  footerHeight: number;
};

export type PrintableSheetLayout = {
  canvasWidth: number;
  canvasHeight: number;
  frameX: number;
  frameY: number;
  frameW: number;
  frameH: number;
  headerY: number;
  headerHeight: number;
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
  footerY: number;
};

export type FileValidationResult =
  | { ok: true }
  | { ok: false; code: 'type' | 'size' | 'empty' };

export const ALGORITHMS: readonly LineArtAlgorithm[] = [
  'xdog',
  'bold-kids',
  'pencil',
  'stencil',
] as const;

export const DEMO_SCENES: readonly DemoSceneId[] = [
  'garden-house',
  'whale-waves',
  'flower-vase',
] as const;

export const INK_COLOR_IDS: readonly InkColorId[] = ['black', 'charcoal', 'blueprint'] as const;

export const INK_COLORS: Record<InkColorId, { hex: string; rgb: readonly [number, number, number] }> = {
  black: { hex: '#000000', rgb: [0, 0, 0] },
  charcoal: { hex: '#262320', rgb: [38, 35, 32] },
  blueprint: { hex: '#134074', rgb: [19, 64, 116] },
};

export const CHALK_BG_RGB: readonly [number, number, number] = [22, 27, 34];
export const CHALK_INK_RGB: readonly [number, number, number] = [245, 247, 250];
export const PAPER_BG_RGB: readonly [number, number, number] = [255, 255, 255];

export const MIN_THICKNESS = 1;
export const MAX_THICKNESS = 4;
export const MIN_DETAIL = 10;
export const MAX_DETAIL = 100;
export const MIN_SMOOTHING = 0;
export const MAX_SMOOTHING = 3;
export const MIN_THRESHOLD = 10;
export const MAX_THRESHOLD = 95;
export const MIN_SPECKLE = 0;
export const MAX_SPECKLE = 3;

export const MAX_PROCESS_DIM = 1280;
export const DEMO_WIDTH = 960;
export const DEMO_HEIGHT = 720;
export const MAX_TITLE_LENGTH = 64;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export const ACCEPTED_IMAGE_MIMES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
];

export const ACCEPTED_IMAGE_EXTENSIONS: readonly string[] = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
];

export const SPECKLE_MAX_AREA: readonly number[] = [0, 4, 9, 18];

export const PAPER_SPECS: Record<PaperSizeId, PaperSpec> = {
  letter: {
    id: 'letter',
    width: 1700, // 8.5 in * 200 DPI
    height: 2200, // 11 in * 200 DPI
    dpi: 200,
    marginPx: 90,
    innerPadPx: 46,
    headerHeight: 150,
    footerHeight: 60,
  },
  a4: {
    id: 'a4',
    width: 1654, // 210 mm at 200 DPI
    height: 2339, // 297 mm at 200 DPI
    dpi: 200,
    marginPx: 90,
    innerPadPx: 46,
    headerHeight: 150,
    footerHeight: 60,
  },
};

export const DEFAULT_SETTINGS: LineArtSettings = {
  algorithm: 'xdog',
  thickness: 2,
  detail: 58,
  smoothing: 1,
  threshold: 55,
  softShadeHint: false,
  speckleCleanup: 2,
  inkColor: 'black',
  invert: false,
  transparentBg: false,
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function normalizeSettings(input?: Partial<LineArtSettings>): LineArtSettings {
  const algorithm =
    input?.algorithm && ALGORITHMS.includes(input.algorithm)
      ? input.algorithm
      : DEFAULT_SETTINGS.algorithm;
  const inkColor =
    input?.inkColor && INK_COLOR_IDS.includes(input.inkColor)
      ? input.inkColor
      : DEFAULT_SETTINGS.inkColor;
  return {
    algorithm,
    thickness: Math.round(clamp(input?.thickness ?? DEFAULT_SETTINGS.thickness, MIN_THICKNESS, MAX_THICKNESS)),
    detail: Math.round(clamp(input?.detail ?? DEFAULT_SETTINGS.detail, MIN_DETAIL, MAX_DETAIL)),
    smoothing: Math.round(clamp(input?.smoothing ?? DEFAULT_SETTINGS.smoothing, MIN_SMOOTHING, MAX_SMOOTHING)),
    threshold: Math.round(clamp(input?.threshold ?? DEFAULT_SETTINGS.threshold, MIN_THRESHOLD, MAX_THRESHOLD)),
    softShadeHint: Boolean(input?.softShadeHint ?? DEFAULT_SETTINGS.softShadeHint),
    speckleCleanup: Math.round(clamp(input?.speckleCleanup ?? DEFAULT_SETTINGS.speckleCleanup, MIN_SPECKLE, MAX_SPECKLE)),
    inkColor,
    invert: Boolean(input?.invert ?? DEFAULT_SETTINGS.invert),
    transparentBg: Boolean(input?.transparentBg ?? DEFAULT_SETTINGS.transparentBg),
  };
}

function assertDimensions(width: number, height: number, rgbaLength?: number): void {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new Error(`Invalid image dimensions: ${width}x${height}`);
  }
  if (rgbaLength !== undefined && rgbaLength !== width * height * 4) {
    throw new Error(`Expected RGBA buffer of length ${width * height * 4}, received ${rgbaLength}`);
  }
}

/**
 * Converts RGBA pixels into Rec.709 grayscale luminance (0..255),
 * compositing semi-transparent pixels over pure white paper.
 */
export function rgbaToGrayscale(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): Float32Array {
  assertDimensions(width, height, rgba.length);
  const total = width * height;
  const gray = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const alpha = rgba[o + 3] / 255;
    const r = rgba[o] * alpha + 255 * (1 - alpha);
    const g = rgba[o + 1] * alpha + 255 * (1 - alpha);
    const b = rgba[o + 2] * alpha + 255 * (1 - alpha);
    gray[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return gray;
}

export function gaussianKernel1D(sigma: number): Float32Array {
  if (sigma <= 0.05) return new Float32Array([1]);
  const radius = Math.max(1, Math.min(24, Math.ceil(sigma * 3)));
  const size = radius * 2 + 1;
  const kernel = new Float32Array(size);
  const twoSigmaSq = 2 * sigma * sigma;
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const val = Math.exp(-(i * i) / twoSigmaSq);
    kernel[i + radius] = val;
    sum += val;
  }
  for (let i = 0; i < size; i++) {
    kernel[i] /= sum;
  }
  return kernel;
}

/**
 * Separable Gaussian blur with clamp-to-edge boundaries.
 */
export function separableGaussianBlur(
  src: Float32Array,
  width: number,
  height: number,
  sigma: number,
): Float32Array {
  assertDimensions(width, height);
  if (src.length !== width * height) {
    throw new Error(`Expected grayscale buffer of length ${width * height}, received ${src.length}`);
  }
  if (sigma <= 0.05) {
    return new Float32Array(src);
  }
  const kernel = gaussianKernel1D(sigma);
  const radius = (kernel.length - 1) >> 1;
  const temp = new Float32Array(width * height);
  const dst = new Float32Array(width * height);

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        const sx = x + k < 0 ? 0 : x + k >= width ? width - 1 : x + k;
        acc += src[row + sx] * kernel[k + radius];
      }
      temp[row + x] = acc;
    }
  }

  // Vertical pass
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) {
        const sy = y + k < 0 ? 0 : y + k >= height ? height - 1 : y + k;
        acc += temp[sy * width + x] * kernel[k + radius];
      }
      dst[row + x] = acc;
    }
  }

  return dst;
}

/**
 * Sobel edge gradient magnitude normalized into 0..255.
 */
export function sobelGradientMagnitude(
  gray: Float32Array,
  width: number,
  height: number,
): Float32Array {
  assertDimensions(width, height);
  const mag = new Float32Array(width * height);
  if (width < 3 || height < 3) return mag;

  for (let y = 1; y < height - 1; y++) {
    const rowPrev = (y - 1) * width;
    const rowCurr = y * width;
    const rowNext = (y + 1) * width;
    for (let x = 1; x < width - 1; x++) {
      const p00 = gray[rowPrev + x - 1];
      const p01 = gray[rowPrev + x];
      const p02 = gray[rowPrev + x + 1];
      const p10 = gray[rowCurr + x - 1];
      const p12 = gray[rowCurr + x + 1];
      const p20 = gray[rowNext + x - 1];
      const p21 = gray[rowNext + x];
      const p22 = gray[rowNext + x + 1];

      const gx = -p00 + p02 - 2 * p10 + 2 * p12 - p20 + p22;
      const gy = -p00 - 2 * p01 - p02 + p20 + 2 * p21 + p22;
      mag[rowCurr + x] = Math.min(255, Math.hypot(gx, gy) * 0.25);
    }
  }
  return mag;
}

/**
 * Morphological dilation of ink strength (0..1) for smooth pen-to-marker thickness.
 * level 0 -> unchanged (1px), level 1 -> cross (+), level 2 -> 3x3 square, level 3 -> radius-2 disc.
 */
export function dilateInk(
  inkMask: Float32Array,
  width: number,
  height: number,
  level: number,
): Float32Array {
  assertDimensions(width, height);
  const steps = Math.round(clamp(level, 0, 4));
  if (steps <= 0) return new Float32Array(inkMask);

  const offsets: Array<readonly [number, number]> = [];
  if (steps === 1) {
    offsets.push([0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]);
  } else if (steps === 2) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        offsets.push([dx, dy]);
      }
    }
  } else if (steps === 3) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dy * dy <= 4.5) offsets.push([dx, dy]);
      }
    }
  } else {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        offsets.push([dx, dy]);
      }
    }
  }

  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let best = inkMask[row + x];
      if (best < 0.999) {
        for (let k = 0; k < offsets.length; k++) {
          const nx = x + offsets[k][0];
          const ny = y + offsets[k][1];
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const v = inkMask[ny * width + nx];
          if (v > best) {
            best = v;
            if (best >= 0.999) break;
          }
        }
      }
      out[row + x] = best;
    }
  }
  return out;
}

/**
 * Iterative 8-connected component speckle removal.
 * Removes isolated tiny ink dots whose connected area <= maxComponentArea.
 */
export function removeSpeckles(
  inkMask: Float32Array,
  width: number,
  height: number,
  maxComponentArea: number,
  inkThreshold = 0.2,
): { mask: Float32Array; removedPixels: number; removedComponents: number } {
  assertDimensions(width, height);
  const out = new Float32Array(inkMask);
  if (maxComponentArea <= 0) {
    return { mask: out, removedPixels: 0, removedComponents: 0 };
  }

  const total = width * height;
  const visited = new Uint8Array(total);
  const queue: number[] = [];
  const component: number[] = [];
  let removedPixels = 0;
  let removedComponents = 0;

  for (let i = 0; i < total; i++) {
    if (visited[i] || out[i] < inkThreshold) continue;

    visited[i] = 1;
    queue.length = 0;
    component.length = 0;
    queue.push(i);
    component.push(i);
    let head = 0;
    let keepComponent = false;

    while (head < queue.length) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;

      const x0 = x > 0 ? x - 1 : 0;
      const x1 = x + 1 < width ? x + 1 : width - 1;
      const y0 = y > 0 ? y - 1 : 0;
      const y1 = y + 1 < height ? y + 1 : height - 1;

      for (let ny = y0; ny <= y1; ny++) {
        const nrow = ny * width;
        for (let nx = x0; nx <= x1; nx++) {
          const nidx = nrow + nx;
          if (visited[nidx] || out[nidx] < inkThreshold) continue;
          visited[nidx] = 1;
          queue.push(nidx);
          if (!keepComponent) {
            if (component.length < maxComponentArea) {
              component.push(nidx);
            } else {
              keepComponent = true;
            }
          }
        }
      }
    }

    if (!keepComponent && component.length <= maxComponentArea) {
      for (let c = 0; c < component.length; c++) {
        out[component[c]] = 0;
      }
      removedPixels += component.length;
      removedComponents += 1;
    }
  }

  return { mask: out, removedPixels, removedComponents };
}

/**
 * Algorithm 1: Clean Coloring Book (XDoG / Extended Difference of Gaussians).
 * Produces silky, crisp outlines with almost zero muddy noise.
 */
export function computeXDoGInk(
  gray: Float32Array,
  width: number,
  height: number,
  settings: LineArtSettings,
): Float32Array {
  const sigma1 = 0.6 + settings.smoothing * 0.3;
  const sigma2 = sigma1 * 1.65;
  const g1 = separableGaussianBlur(gray, width, height, sigma1);
  const g2 = separableGaussianBlur(gray, width, height, sigma2);

  // Detail (10..100) controls edge sharpness weight p
  const detailNorm = (settings.detail - MIN_DETAIL) / (MAX_DETAIL - MIN_DETAIL);
  const p = 10 + detailNorm * 34;

  // Threshold (10..95) maps to luminance cutoff eps
  const thrNorm = (settings.threshold - MIN_THRESHOLD) / (MAX_THRESHOLD - MIN_THRESHOLD);
  const eps = -0.1 + thrNorm * 0.52;
  const phi = 12 + detailNorm * 14;

  const total = width * height;
  const ink = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const a = g1[i] / 255;
    const b = g2[i] / 255;
    const d = (1 + p) * a - p * b;
    let val = 1;
    if (d < eps) {
      val = 1 + Math.tanh(phi * (d - eps));
    }
    const rawInk = clamp(1 - val, 0, 1);
    ink[i] = rawInk < 0.08 ? 0 : rawInk;
  }
  return ink;
}

/**
 * Algorithm 2: Bold Kids Outline (Sobel + Adaptive Local Threshold + Bold Strokes).
 * Creates chunky, marker-friendly outlines ideal for crayons and younger artists.
 */
export function computeBoldKidsInk(
  gray: Float32Array,
  width: number,
  height: number,
  settings: LineArtSettings,
): Float32Array {
  const preSigma = 0.65 + settings.smoothing * 0.45;
  const smoothed = separableGaussianBlur(gray, width, height, preSigma);
  const mag = sobelGradientMagnitude(smoothed, width, height);
  const localMag = separableGaussianBlur(mag, width, height, 4.5);

  const detailNorm = (settings.detail - MIN_DETAIL) / (MAX_DETAIL - MIN_DETAIL);
  const thrNorm = (settings.threshold - MIN_THRESHOLD) / (MAX_THRESHOLD - MIN_THRESHOLD);

  // Higher detail lowers required gradient; higher threshold captures bolder lines
  const baseCutoff = 44 - detailNorm * 24 - (thrNorm - 0.5) * 18;
  const adaptiveWeight = 0.35;

  const total = width * height;
  const ink = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const cutoff = Math.max(7, baseCutoff + localMag[i] * adaptiveWeight);
    const ratio = (mag[i] - cutoff) / 6;
    if (ratio <= 0) {
      ink[i] = 0;
    } else if (ratio >= 1) {
      ink[i] = 1;
    } else {
      ink[i] = ratio * ratio * (3 - 2 * ratio);
    }
  }
  return ink;
}

/**
 * Algorithm 3: Pencil Sketch (Color-Dodge Invert Blur).
 * Yields delicate 2B graphite outlines with natural soft tonal shading.
 */
export function computePencilSketchInk(
  gray: Float32Array,
  width: number,
  height: number,
  settings: LineArtSettings,
): Float32Array {
  const total = width * height;
  const pre = settings.smoothing > 0
    ? separableGaussianBlur(gray, width, height, settings.smoothing * 0.45)
    : gray;

  const inverted = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    inverted[i] = 255 - pre[i];
  }

  const detailNorm = (settings.detail - MIN_DETAIL) / (MAX_DETAIL - MIN_DETAIL);
  const blurSigma = 2.6 + detailNorm * 8.4;
  const blurredInv = separableGaussianBlur(inverted, width, height, blurSigma);

  const thrNorm = (settings.threshold - MIN_THRESHOLD) / (MAX_THRESHOLD - MIN_THRESHOLD);
  const gamma = 1.65 - thrNorm * 0.85; // higher threshold -> darker graphite lines
  const paperCutoff = 0.94 - thrNorm * 0.08;

  const ink = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const denom = 255 - blurredInv[i];
    const dodge = denom <= 1 ? 255 : Math.min(255, (pre[i] * 255) / denom);
    let tone = dodge / 255;
    if (tone >= paperCutoff) {
      ink[i] = 0;
      continue;
    }
    tone = Math.pow(clamp(tone / paperCutoff, 0, 1), gamma);
    ink[i] = clamp(1 - tone, 0, 1);
  }
  return ink;
}

/**
 * Builds an integral image (summed-area table) with padded size (width+1) x (height+1).
 */
function buildIntegralImage(gray: Float32Array, width: number, height: number): Float64Array {
  const stride = width + 1;
  const sat = new Float64Array(stride * (height + 1));
  for (let y = 1; y <= height; y++) {
    let rowSum = 0;
    const gRow = (y - 1) * width;
    const sRow = y * stride;
    const sPrev = (y - 1) * stride;
    for (let x = 1; x <= width; x++) {
      rowSum += gray[gRow + x - 1];
      sat[sRow + x] = sat[sPrev + x] + rowSum;
    }
  }
  return sat;
}

/**
 * Algorithm 4: Adaptive Stencil (Local Mean Threshold via Integral Image).
 * Produces high-contrast comic / woodcut coloring artwork.
 */
export function computeAdaptiveStencilInk(
  gray: Float32Array,
  width: number,
  height: number,
  settings: LineArtSettings,
): Float32Array {
  const pre = settings.smoothing > 0
    ? separableGaussianBlur(gray, width, height, 0.55 + settings.smoothing * 0.45)
    : gray;

  const detailNorm = (settings.detail - MIN_DETAIL) / (MAX_DETAIL - MIN_DETAIL);
  const thrNorm = (settings.threshold - MIN_THRESHOLD) / (MAX_THRESHOLD - MIN_THRESHOLD);

  const minDim = Math.min(width, height);
  const baseRadius = Math.max(3, Math.min(18, Math.round(minDim * 0.018 + 3)));
  const radius = Math.max(2, Math.round(baseRadius + (1 - detailNorm) * 4));
  const biasC = 18 - thrNorm * 14; // higher threshold -> smaller C -> more ink

  const sat = buildIntegralImage(pre, width, height);
  const stride = width + 1;
  const ink = new Float32Array(width * height);

  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        sat[(y1 + 1) * stride + (x1 + 1)] -
        sat[y0 * stride + (x1 + 1)] -
        sat[(y1 + 1) * stride + x0] +
        sat[y0 * stride + x0];
      const localMean = sum / area;
      const diff = localMean - biasC - pre[row + x];
      if (diff <= -1.5) {
        ink[row + x] = 0;
      } else if (diff >= 1.5) {
        ink[row + x] = 1;
      } else {
        ink[row + x] = (diff + 1.5) / 3;
      }
    }
  }

  return ink;
}

export function computeStatsFromInkMask(
  inkMask: Float32Array,
  width: number,
  height: number,
  removedSpeckles: number,
): ColoringStats {
  const totalPixels = width * height;
  let sumInk = 0;
  let inkPixels = 0;
  let whitePixels = 0;

  for (let i = 0; i < totalPixels; i++) {
    const v = clamp(inkMask[i], 0, 1);
    sumInk += v;
    if (v >= 0.5) inkPixels++;
    if (v < 0.05) whitePixels++;
  }

  const inkCoverage = totalPixels > 0 ? sumInk / totalPixels : 0;
  const binaryInkFraction = totalPixels > 0 ? inkPixels / totalPixels : 0;
  const paperWhiteFraction = totalPixels > 0 ? whitePixels / totalPixels : 1;
  const tonerRating: TonerRating =
    inkCoverage < 0.14 ? 'minimal' : inkCoverage <= 0.3 ? 'balanced' : 'heavy';

  return {
    width,
    height,
    totalPixels,
    inkPixels,
    inkCoverage,
    binaryInkFraction,
    paperWhiteFraction,
    removedSpeckles,
    tonerRating,
  };
}

/**
 * Full pure-TS coloring page conversion pipeline.
 * Works identically in Node.js unit tests and in the browser.
 */
export function renderLineArt(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  rawSettings?: Partial<LineArtSettings>,
): LineArtResult {
  assertDimensions(width, height, rgba.length);
  const settings = normalizeSettings(rawSettings);
  const gray = rgbaToGrayscale(rgba, width, height);

  let rawMask: Float32Array;
  switch (settings.algorithm) {
    case 'bold-kids':
      rawMask = computeBoldKidsInk(gray, width, height, settings);
      break;
    case 'pencil':
      rawMask = computePencilSketchInk(gray, width, height, settings);
      break;
    case 'stencil':
      rawMask = computeAdaptiveStencilInk(gray, width, height, settings);
      break;
    case 'xdog':
    default:
      rawMask = computeXDoGInk(gray, width, height, settings);
      break;
  }

  // Remove isolated tiny noise dots BEFORE thickening lines
  const maxArea = SPECKLE_MAX_AREA[settings.speckleCleanup] ?? 0;
  const cleaned =
    maxArea > 0
      ? removeSpeckles(rawMask, width, height, maxArea, settings.algorithm === 'pencil' ? 0.16 : 0.25)
      : { mask: rawMask, removedPixels: 0, removedComponents: 0 };

  // Bold Kids adds +1 stroke boost for crayon-friendly chunky outlines
  const baseDilate = settings.thickness - 1;
  const effectiveDilate =
    settings.algorithm === 'bold-kids' ? Math.min(4, baseDilate + 1) : baseDilate;
  const thickMask = dilateInk(cleaned.mask, width, height, effectiveDilate);

  const total = width * height;
  const finalMask = new Float32Array(total);
  if (settings.softShadeHint) {
    const shadeBlur = separableGaussianBlur(gray, width, height, 1.4);
    for (let i = 0; i < total; i++) {
      const hint = clamp((242 - shadeBlur[i]) / 242, 0, 1) * 0.24;
      finalMask[i] = clamp(Math.max(thickMask[i], hint), 0, 1);
    }
  } else {
    finalMask.set(thickMask);
  }

  const stats = computeStatsFromInkMask(
    finalMask,
    width,
    height,
    cleaned.removedComponents,
  );

  const outRgba = new Uint8ClampedArray(total * 4);
  const inkRgb = settings.invert ? CHALK_INK_RGB : INK_COLORS[settings.inkColor].rgb;
  const bgRgb = settings.invert ? CHALK_BG_RGB : PAPER_BG_RGB;

  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const ink = finalMask[i];
    if (settings.transparentBg) {
      outRgba[o] = inkRgb[0];
      outRgba[o + 1] = inkRgb[1];
      outRgba[o + 2] = inkRgb[2];
      outRgba[o + 3] = Math.round(ink * 255);
    } else {
      const inv = 1 - ink;
      outRgba[o] = Math.round(bgRgb[0] * inv + inkRgb[0] * ink);
      outRgba[o + 1] = Math.round(bgRgb[1] * inv + inkRgb[1] * ink);
      outRgba[o + 2] = Math.round(bgRgb[2] * inv + inkRgb[2] * ink);
      outRgba[o + 3] = 255;
    }
  }

  return {
    rgba: outRgba,
    inkMask: finalMask,
    stats,
  };
}

export function computeProcessSize(
  srcW: number,
  srcH: number,
  maxDim = MAX_PROCESS_DIM,
): { width: number; height: number } {
  if (!Number.isFinite(srcW) || !Number.isFinite(srcH) || srcW <= 0 || srcH <= 0) {
    throw new Error(`Invalid source dimensions: ${srcW}x${srcH}`);
  }
  const bound = Math.max(64, Math.round(maxDim));
  const longest = Math.max(srcW, srcH);
  if (longest <= bound) {
    return { width: Math.round(srcW), height: Math.round(srcH) };
  }
  const scale = bound / longest;
  return {
    width: Math.max(1, Math.round(srcW * scale)),
    height: Math.max(1, Math.round(srcH * scale)),
  };
}

/**
 * Computes exact print-ready sheet layout geometry (US Letter or A4 at 200 DPI).
 */
export function computePrintableSheetLayout(
  imgW: number,
  imgH: number,
  paperSize: PaperSizeId,
  includeHeader: boolean,
  includeFrame: boolean,
): PrintableSheetLayout {
  const spec = PAPER_SPECS[paperSize];
  const frameX = spec.marginPx;
  const frameY = spec.marginPx;
  const frameW = spec.width - spec.marginPx * 2;
  const frameH = spec.height - spec.marginPx * 2;
  const pad = includeFrame ? spec.innerPadPx : 12;
  const headerHeight = includeHeader ? spec.headerHeight : 0;
  const footerHeight = includeFrame ? spec.footerHeight : 16;

  const boxX = frameX + pad;
  const boxY = frameY + pad + headerHeight;
  const boxW = frameW - pad * 2;
  const boxH = frameH - pad * 2 - headerHeight - footerHeight;

  const safeImgW = Math.max(1, imgW);
  const safeImgH = Math.max(1, imgH);
  const imgAspect = safeImgW / safeImgH;
  const boxAspect = boxW / boxH;

  let drawW = boxW;
  let drawH = boxH;
  if (imgAspect > boxAspect) {
    drawW = boxW;
    drawH = Math.round(boxW / imgAspect);
  } else {
    drawH = boxH;
    drawW = Math.round(boxH * imgAspect);
  }

  const drawX = Math.round(boxX + (boxW - drawW) / 2);
  const drawY = Math.round(boxY + (boxH - drawH) / 2);

  return {
    canvasWidth: spec.width,
    canvasHeight: spec.height,
    frameX,
    frameY,
    frameW,
    frameH,
    headerY: frameY + pad,
    headerHeight,
    drawX,
    drawY,
    drawW,
    drawH,
    footerY: frameY + frameH - Math.round(footerHeight * 0.5),
  };
}

export function validateImageFileMeta(
  mimeType: string,
  fileName: string,
  sizeBytes: number,
): FileValidationResult {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, code: 'empty' };
  }
  if (sizeBytes > MAX_FILE_BYTES) {
    return { ok: false, code: 'size' };
  }
  const lowerMime = mimeType.trim().toLowerCase();
  const lowerName = fileName.trim().toLowerCase();
  const hasAllowedMime = ACCEPTED_IMAGE_MIMES.includes(lowerMime);
  const hasAllowedExt = ACCEPTED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasAllowedMime && !hasAllowedExt) {
    return { ok: false, code: 'type' };
  }
  return { ok: true };
}

export function sanitizeFilenameStem(name: string): string {
  const withoutExt = name.replace(/\.[a-z0-9]{1,8}$/i, '');
  const cleaned = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'coloring-page';
}

export function buildExportFilename(stem: string, suffix: string): string {
  const cleanStem = sanitizeFilenameStem(stem);
  const cleanSuffix = suffix
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleanSuffix ? `${cleanStem}-${cleanSuffix}.png` : `${cleanStem}.png`;
}

export function sanitizeTitle(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE_LENGTH);
}
