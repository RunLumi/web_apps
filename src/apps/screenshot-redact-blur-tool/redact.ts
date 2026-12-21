export type RedactMode = 'pixelate' | 'blur' | 'solid' | 'scramble';
export type RedactShape = 'rect' | 'ellipse';
export type SolidColorId = 'black' | 'slate' | 'white' | 'amber';
export type ExportFormat = 'png' | 'jpeg' | 'webp';
export type SecurityLevel = 'high' | 'medium' | 'weak';

export type RedactRegion = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  mode: RedactMode;
  shape: RedactShape;
  blockSize: number;
  blurRadius: number;
  solidColor: SolidColorId;
  seed: number;
  visible: boolean;
};

export type RectBounds = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type PixelBuffer = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

export type HistoryState<T> = {
  past: T[];
  present: T;
  future: T[];
};

export type RedactionStats = {
  totalRegions: number;
  visibleRegions: number;
  coveredPixels: number;
  totalPixels: number;
  coverageFraction: number;
  highSecurityCount: number;
  mediumSecurityCount: number;
  weakBlurCount: number;
};

export type FileValidationError = 'empty' | 'too_large' | 'unsupported_type' | null;

export const MIN_BLOCK_SIZE = 4;
export const MAX_BLOCK_SIZE = 48;
export const DEFAULT_BLOCK_SIZE = 16;

export const MIN_BLUR_RADIUS = 4;
export const MAX_BLUR_RADIUS = 40;
export const DEFAULT_BLUR_RADIUS = 16;

export const MIN_QUALITY_PCT = 10;
export const MAX_QUALITY_PCT = 100;
export const DEFAULT_QUALITY_PCT = 92;

export const MIN_REGION_SIZE = 4;
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 8192;
export const MAX_HISTORY = 50;

export const DEMO_WIDTH = 1080;
export const DEMO_HEIGHT = 680;
export const DEMO_FILENAME = 'invoice-dashboard-demo.png';

export const REDACT_MODES: readonly RedactMode[] = ['pixelate', 'blur', 'solid', 'scramble'];
export const REDACT_SHAPES: readonly RedactShape[] = ['rect', 'ellipse'];
export const SOLID_COLOR_IDS: readonly SolidColorId[] = ['black', 'slate', 'white', 'amber'];
export const EXPORT_FORMATS: readonly ExportFormat[] = ['png', 'jpeg', 'webp'];

export const ACCEPTED_IMAGE_MIMES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
];
export const ACCEPTED_EXTENSIONS = '.png,.jpg,.jpeg,.webp';

export const SOLID_COLOR_HEX: Readonly<Record<SolidColorId, string>> = {
  black: '#09090B',
  slate: '#334155',
  white: '#FFFFFF',
  amber: '#F59E0B',
};

export const SOLID_COLOR_RGBA: Readonly<
  Record<SolidColorId, readonly [number, number, number, number]>
> = {
  black: [9, 9, 11, 255],
  slate: [51, 65, 85, 255],
  white: [255, 255, 255, 255],
  amber: [245, 158, 11, 255],
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function clampBlockSize(value: number): number {
  return Math.round(clamp(value, MIN_BLOCK_SIZE, MAX_BLOCK_SIZE));
}

export function clampBlurRadius(value: number): number {
  return Math.round(clamp(value, MIN_BLUR_RADIUS, MAX_BLUR_RADIUS));
}

export function clampQualityPct(value: number): number {
  return Math.round(clamp(value, MIN_QUALITY_PCT, MAX_QUALITY_PCT));
}

export function clampRegion(
  region: RectBounds,
  imgWidth: number,
  imgHeight: number,
): RectBounds {
  const safeW = Math.max(0, Math.floor(imgWidth));
  const safeH = Math.max(0, Math.floor(imgHeight));
  if (safeW === 0 || safeH === 0) {
    return { x: 0, y: 0, w: 0, h: 0 };
  }

  let rx = Number.isFinite(region.x) ? region.x : 0;
  let ry = Number.isFinite(region.y) ? region.y : 0;
  let rw = Number.isFinite(region.w) ? region.w : 0;
  let rh = Number.isFinite(region.h) ? region.h : 0;

  if (rw < 0) {
    rx += rw;
    rw = -rw;
  }
  if (rh < 0) {
    ry += rh;
    rh = -rh;
  }

  const x1 = Math.round(clamp(rx, 0, safeW));
  const y1 = Math.round(clamp(ry, 0, safeH));
  const x2 = Math.round(clamp(rx + rw, 0, safeW));
  const y2 = Math.round(clamp(ry + rh, 0, safeH));

  return {
    x: x1,
    y: y1,
    w: Math.max(0, x2 - x1),
    h: Math.max(0, y2 - y1),
  };
}

export function normalizeRectFromPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  imgWidth: number,
  imgHeight: number,
): RectBounds {
  const left = Math.min(x1, x2);
  const top = Math.min(y1, y2);
  const width = Math.abs(x2 - x1);
  const height = Math.abs(y2 - y1);
  return clampRegion({ x: left, y: top, w: width, h: height }, imgWidth, imgHeight);
}

export function isPointInRegion(
  px: number,
  py: number,
  region: Pick<RedactRegion, 'x' | 'y' | 'w' | 'h' | 'shape'>,
): boolean {
  if (region.w <= 0 || region.h <= 0) return false;
  if (px < region.x || px >= region.x + region.w || py < region.y || py >= region.y + region.h) {
    return false;
  }
  if (region.shape === 'rect') {
    return true;
  }
  const rx = region.w / 2;
  const ry = region.h / 2;
  const cx = region.x + rx;
  const cy = region.y + ry;
  const dx = (px + 0.5 - cx) / rx;
  const dy = (py + 0.5 - cy) / ry;
  return dx * dx + dy * dy <= 1.0001;
}

export function findTopRegionAtPoint(
  regions: readonly RedactRegion[],
  px: number,
  py: number,
  includeHidden = false,
): RedactRegion | null {
  for (let i = regions.length - 1; i >= 0; i -= 1) {
    const region = regions[i];
    if (!region) continue;
    if (!includeHidden && !region.visible) continue;
    if (isPointInRegion(px, py, region)) {
      return region;
    }
  }
  return null;
}

export function createRegionId(counter: number): string {
  const safe = Math.max(1, Math.floor(counter));
  return `reg-${safe}`;
}

export function createSeedFromRect(
  x: number,
  y: number,
  w: number,
  h: number,
  salt = 1,
): number {
  let hash = 2166136261 >>> 0;
  const values = [Math.round(x), Math.round(y), Math.round(w), Math.round(h), Math.round(salt)];
  for (const val of values) {
    hash ^= val >>> 0;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash === 0 ? 0x9e3779b9 : hash;
}

export function getModeSecurityLevel(mode: RedactMode, blockSize: number): SecurityLevel {
  if (mode === 'solid' || mode === 'scramble') {
    return 'high';
  }
  if (mode === 'pixelate') {
    const size = clampBlockSize(blockSize);
    if (size >= 16) return 'high';
    if (size >= 10) return 'medium';
    return 'weak';
  }
  return 'weak';
}

export function createInitialDemoRegions(): RedactRegion[] {
  return [
    {
      id: 'reg-1',
      x: 78,
      y: 176,
      w: 96,
      h: 96,
      mode: 'pixelate',
      shape: 'ellipse',
      blockSize: 12,
      blurRadius: DEFAULT_BLUR_RADIUS,
      solidColor: 'black',
      seed: createSeedFromRect(78, 176, 96, 96, 1),
      visible: true,
    },
    {
      id: 'reg-2',
      x: 98,
      y: 352,
      w: 640,
      h: 42,
      mode: 'solid',
      shape: 'rect',
      blockSize: DEFAULT_BLOCK_SIZE,
      blurRadius: DEFAULT_BLUR_RADIUS,
      solidColor: 'black',
      seed: createSeedFromRect(98, 352, 640, 42, 2),
      visible: true,
    },
  ];
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isPixelInsideClamped(
  px: number,
  py: number,
  bounds: RectBounds,
  shape: RedactShape,
): boolean {
  if (shape === 'rect') return true;
  const rx = bounds.w / 2;
  const ry = bounds.h / 2;
  if (rx <= 0 || ry <= 0) return false;
  const cx = bounds.x + rx;
  const cy = bounds.y + ry;
  const dx = (px + 0.5 - cx) / rx;
  const dy = (py + 0.5 - cy) / ry;
  return dx * dx + dy * dy <= 1.0001;
}

/**
 * Applies opaque solid fill across the clamped rect/ellipse region mask,
 * irreversibly destroying all underlying RGBA values.
 */
export function applySolidRegion(buffer: PixelBuffer, region: RedactRegion): void {
  const bounds = clampRegion(region, buffer.width, buffer.height);
  if (bounds.w <= 0 || bounds.h <= 0) return;

  const rgba = SOLID_COLOR_RGBA[region.solidColor] ?? SOLID_COLOR_RGBA.black;
  const data = buffer.data;
  const stride = buffer.width * 4;
  const endY = bounds.y + bounds.h;
  const endX = bounds.x + bounds.w;

  for (let y = bounds.y; y < endY; y += 1) {
    const rowStart = y * stride;
    for (let x = bounds.x; x < endX; x += 1) {
      if (!isPixelInsideClamped(x, y, bounds, region.shape)) continue;
      const idx = rowStart + x * 4;
      data[idx] = rgba[0];
      data[idx + 1] = rgba[1];
      data[idx + 2] = rgba[2];
      data[idx + 3] = rgba[3];
    }
  }
}

/**
 * Applies mosaic pixelation across the clamped rect/ellipse region mask.
 * Only pixels inside the shape mask are sampled and written so edges never bleed.
 */
export function applyPixelateRegion(buffer: PixelBuffer, region: RedactRegion): void {
  const bounds = clampRegion(region, buffer.width, buffer.height);
  if (bounds.w <= 0 || bounds.h <= 0) return;

  const block = clampBlockSize(region.blockSize);
  const data = buffer.data;
  const stride = buffer.width * 4;
  const endY = bounds.y + bounds.h;
  const endX = bounds.x + bounds.w;

  for (let by = bounds.y; by < endY; by += block) {
    const cellEndY = Math.min(by + block, endY);
    for (let bx = bounds.x; bx < endX; bx += block) {
      const cellEndX = Math.min(bx + block, endX);
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;
      let count = 0;

      for (let y = by; y < cellEndY; y += 1) {
        const rowStart = y * stride;
        for (let x = bx; x < cellEndX; x += 1) {
          if (!isPixelInsideClamped(x, y, bounds, region.shape)) continue;
          const idx = rowStart + x * 4;
          sumR += data[idx];
          sumG += data[idx + 1];
          sumB += data[idx + 2];
          sumA += data[idx + 3];
          count += 1;
        }
      }

      if (count === 0) continue;
      const avgR = Math.round(sumR / count);
      const avgG = Math.round(sumG / count);
      const avgB = Math.round(sumB / count);
      const avgA = Math.round(sumA / count);

      for (let y = by; y < cellEndY; y += 1) {
        const rowStart = y * stride;
        for (let x = bx; x < cellEndX; x += 1) {
          if (!isPixelInsideClamped(x, y, bounds, region.shape)) continue;
          const idx = rowStart + x * 4;
          data[idx] = avgR;
          data[idx + 1] = avgG;
          data[idx + 2] = avgB;
          data[idx + 3] = avgA;
        }
      }
    }
  }
}

/**
 * Applies a fast 3-pass separable sliding-window box blur (approximating Gaussian blur)
 * strictly within the clamped region buffer and writes back only inside the shape mask.
 */
export function applyBoxBlurRegion(
  buffer: PixelBuffer,
  region: RedactRegion,
  passes = 3,
): void {
  const bounds = clampRegion(region, buffer.width, buffer.height);
  if (bounds.w <= 0 || bounds.h <= 0) return;

  const radius = clampBlurRadius(region.blurRadius);
  const passCount = Math.max(1, Math.min(5, Math.round(passes)));
  const w = bounds.w;
  const h = bounds.h;
  const stride = buffer.width * 4;
  const data = buffer.data;

  const bufA = new Uint8ClampedArray(w * h * 4);
  const bufB = new Uint8ClampedArray(w * h * 4);

  for (let ly = 0; ly < h; ly += 1) {
    const srcOffset = (bounds.y + ly) * stride + bounds.x * 4;
    const dstOffset = ly * w * 4;
    bufA.set(data.subarray(srcOffset, srcOffset + w * 4), dstOffset);
  }

  const rowStride = w * 4;

  for (let pass = 0; pass < passCount; pass += 1) {
    // Horizontal pass: bufA -> bufB
    for (let ly = 0; ly < h; ly += 1) {
      const row = ly * rowStride;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;

      const initEnd = Math.min(w - 1, radius);
      for (let k = 0; k <= initEnd; k += 1) {
        const idx = row + k * 4;
        sumR += bufA[idx];
        sumG += bufA[idx + 1];
        sumB += bufA[idx + 2];
        sumA += bufA[idx + 3];
      }
      let winCount = initEnd + 1;

      for (let lx = 0; lx < w; lx += 1) {
        const dstIdx = row + lx * 4;
        bufB[dstIdx] = Math.round(sumR / winCount);
        bufB[dstIdx + 1] = Math.round(sumG / winCount);
        bufB[dstIdx + 2] = Math.round(sumB / winCount);
        bufB[dstIdx + 3] = Math.round(sumA / winCount);

        const addX = lx + radius + 1;
        if (addX < w) {
          const addIdx = row + addX * 4;
          sumR += bufA[addIdx];
          sumG += bufA[addIdx + 1];
          sumB += bufA[addIdx + 2];
          sumA += bufA[addIdx + 3];
          winCount += 1;
        }
        const remX = lx - radius;
        if (remX >= 0) {
          const remIdx = row + remX * 4;
          sumR -= bufA[remIdx];
          sumG -= bufA[remIdx + 1];
          sumB -= bufA[remIdx + 2];
          sumA -= bufA[remIdx + 3];
          winCount -= 1;
        }
      }
    }

    // Vertical pass: bufB -> bufA
    for (let lx = 0; lx < w; lx += 1) {
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;

      const initEnd = Math.min(h - 1, radius);
      for (let k = 0; k <= initEnd; k += 1) {
        const idx = k * rowStride + lx * 4;
        sumR += bufB[idx];
        sumG += bufB[idx + 1];
        sumB += bufB[idx + 2];
        sumA += bufB[idx + 3];
      }
      let winCount = initEnd + 1;

      for (let ly = 0; ly < h; ly += 1) {
        const dstIdx = ly * rowStride + lx * 4;
        bufA[dstIdx] = Math.round(sumR / winCount);
        bufA[dstIdx + 1] = Math.round(sumG / winCount);
        bufA[dstIdx + 2] = Math.round(sumB / winCount);
        bufA[dstIdx + 3] = Math.round(sumA / winCount);

        const addY = ly + radius + 1;
        if (addY < h) {
          const addIdx = addY * rowStride + lx * 4;
          sumR += bufB[addIdx];
          sumG += bufB[addIdx + 1];
          sumB += bufB[addIdx + 2];
          sumA += bufB[addIdx + 3];
          winCount += 1;
        }
        const remY = ly - radius;
        if (remY >= 0) {
          const remIdx = remY * rowStride + lx * 4;
          sumR -= bufB[remIdx];
          sumG -= bufB[remIdx + 1];
          sumB -= bufB[remIdx + 2];
          sumA -= bufB[remIdx + 3];
          winCount -= 1;
        }
      }
    }
  }

  for (let ly = 0; ly < h; ly += 1) {
    const py = bounds.y + ly;
    const dstRow = py * stride;
    const srcRow = ly * rowStride;
    for (let lx = 0; lx < w; lx += 1) {
      const px = bounds.x + lx;
      if (!isPixelInsideClamped(px, py, bounds, region.shape)) continue;
      const dstIdx = dstRow + px * 4;
      const srcIdx = srcRow + lx * 4;
      data[dstIdx] = bufA[srcIdx];
      data[dstIdx + 1] = bufA[srcIdx + 1];
      data[dstIdx + 2] = bufA[srcIdx + 2];
      data[dstIdx + 3] = bufA[srcIdx + 3];
    }
  }
}

/**
 * Deterministically shuffles all pixels inside the region mask using Mulberry32 + Fisher-Yates
 * so visual structures and characters vanish completely while remaining reproducible for tests.
 */
export function applyScrambleRegion(buffer: PixelBuffer, region: RedactRegion): void {
  const bounds = clampRegion(region, buffer.width, buffer.height);
  if (bounds.w <= 0 || bounds.h <= 0) return;

  const data = buffer.data;
  const stride = buffer.width * 4;
  const indices: number[] = [];
  const endY = bounds.y + bounds.h;
  const endX = bounds.x + bounds.w;

  for (let y = bounds.y; y < endY; y += 1) {
    const rowStart = y * stride;
    for (let x = bounds.x; x < endX; x += 1) {
      if (!isPixelInsideClamped(x, y, bounds, region.shape)) continue;
      indices.push(rowStart + x * 4);
    }
  }

  const count = indices.length;
  if (count <= 1) return;

  const sourceCopy = new Uint8ClampedArray(count * 4);
  const perm = new Uint32Array(count);

  for (let i = 0; i < count; i += 1) {
    const srcIdx = indices[i];
    const outIdx = i * 4;
    sourceCopy[outIdx] = data[srcIdx];
    sourceCopy[outIdx + 1] = data[srcIdx + 1];
    sourceCopy[outIdx + 2] = data[srcIdx + 2];
    sourceCopy[outIdx + 3] = data[srcIdx + 3];
    perm[i] = i;
  }

  const rng = createMulberry32(region.seed || createSeedFromRect(bounds.x, bounds.y, bounds.w, bounds.h));
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = perm[i];
    perm[i] = perm[j];
    perm[j] = tmp;
  }

  for (let i = 0; i < count; i += 1) {
    const dstIdx = indices[i];
    const srcIdx = perm[i] * 4;
    data[dstIdx] = sourceCopy[srcIdx];
    data[dstIdx + 1] = sourceCopy[srcIdx + 1];
    data[dstIdx + 2] = sourceCopy[srcIdx + 2];
    data[dstIdx + 3] = sourceCopy[srcIdx + 3];
  }
}

/**
 * Returns a fresh redacted PixelBuffer without mutating the source buffer.
 */
export function applyRedactionToBuffer(
  source: PixelBuffer,
  regions: readonly RedactRegion[],
): PixelBuffer {
  const out: PixelBuffer = {
    width: source.width,
    height: source.height,
    data: new Uint8ClampedArray(source.data),
  };

  for (const region of regions) {
    if (!region.visible) continue;
    switch (region.mode) {
      case 'pixelate':
        applyPixelateRegion(out, region);
        break;
      case 'blur':
        applyBoxBlurRegion(out, region, 3);
        break;
      case 'solid':
        applySolidRegion(out, region);
        break;
      case 'scramble':
        applyScrambleRegion(out, region);
        break;
    }
  }

  return out;
}

export function computeRedactionStats(
  regions: readonly RedactRegion[],
  imgWidth: number,
  imgHeight: number,
): RedactionStats {
  const safeW = Math.max(0, Math.floor(imgWidth));
  const safeH = Math.max(0, Math.floor(imgHeight));
  const totalPixels = safeW * safeH;
  const visible = regions.filter((r) => r.visible);

  let highSecurityCount = 0;
  let mediumSecurityCount = 0;
  let weakBlurCount = 0;

  for (const r of visible) {
    const level = getModeSecurityLevel(r.mode, r.blockSize);
    if (level === 'high') highSecurityCount += 1;
    else if (level === 'medium') mediumSecurityCount += 1;
    else weakBlurCount += 1;
  }

  let coveredPixels = 0;
  if (totalPixels > 0 && visible.length > 0) {
    if (totalPixels <= 2_500_000) {
      const mask = new Uint8Array(totalPixels);
      for (const r of visible) {
        const bounds = clampRegion(r, safeW, safeH);
        const endY = bounds.y + bounds.h;
        const endX = bounds.x + bounds.w;
        for (let y = bounds.y; y < endY; y += 1) {
          const rowOffset = y * safeW;
          for (let x = bounds.x; x < endX; x += 1) {
            if (!isPixelInsideClamped(x, y, bounds, r.shape)) continue;
            const pos = rowOffset + x;
            if (mask[pos] === 0) {
              mask[pos] = 1;
              coveredPixels += 1;
            }
          }
        }
      }
    } else {
      let approx = 0;
      for (const r of visible) {
        const bounds = clampRegion(r, safeW, safeH);
        const rectArea = bounds.w * bounds.h;
        approx += r.shape === 'ellipse' ? Math.round((rectArea * Math.PI) / 4) : rectArea;
      }
      coveredPixels = Math.min(totalPixels, approx);
    }
  }

  return {
    totalRegions: regions.length,
    visibleRegions: visible.length,
    coveredPixels,
    totalPixels,
    coverageFraction: totalPixels > 0 ? coveredPixels / totalPixels : 0,
    highSecurityCount,
    mediumSecurityCount,
    weakBlurCount,
  };
}

export function createHistory<T>(initial: T): HistoryState<T> {
  return {
    past: [],
    present: initial,
    future: [],
  };
}

export function pushHistory<T>(
  history: HistoryState<T>,
  next: T,
  maxSize = MAX_HISTORY,
): HistoryState<T> {
  const limit = Math.max(1, Math.floor(maxSize));
  const nextPast = [...history.past, history.present];
  if (nextPast.length > limit) {
    nextPast.splice(0, nextPast.length - limit);
  }
  return {
    past: nextPast,
    present: next,
    future: [],
  };
}

export function undoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  return {
    past: [...history.past, history.present],
    present: next,
    future: history.future.slice(1),
  };
}

export function canUndo<T>(history: HistoryState<T>): boolean {
  return history.past.length > 0;
}

export function canRedo<T>(history: HistoryState<T>): boolean {
  return history.future.length > 0;
}

export function validateImageFileMeta(file: {
  type: string;
  size: number;
  name: string;
}): FileValidationError {
  if (file.size <= 0) return 'empty';
  if (file.size > MAX_IMAGE_BYTES) return 'too_large';
  const normalizedType = file.type.trim().toLowerCase();
  const lowerName = file.name.trim().toLowerCase();
  const mimeOk = ACCEPTED_IMAGE_MIMES.includes(normalizedType);
  const extOk =
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.webp');
  if (!mimeOk && !extOk) return 'unsupported_type';
  return null;
}

export function getExportMime(format: ExportFormat): string {
  switch (format) {
    case 'jpeg':
      return 'image/jpeg';
    case 'webp':
      return 'image/webp';
    case 'png':
    default:
      return 'image/png';
  }
}

export function getFormatExtension(format: ExportFormat): string {
  return format === 'jpeg' ? 'jpg' : format;
}

export function buildExportFilename(sourceName: string, format: ExportFormat): string {
  const trimmed = sourceName.trim();
  const base = trimmed.replace(/\.[^/.]+$/, '');
  const sanitized = base
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const stem = sanitized || 'screenshot';
  return `${stem}-redacted.${getFormatExtension(format)}`;
}
