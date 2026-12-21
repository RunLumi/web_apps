export const BYTES_PER_KB = 1024;
export const TARGET_KB_PRESETS = [20, 50, 100, 200, 500, 1024] as const;
export const MIN_TARGET_KB = 5;
export const MAX_TARGET_KB = 10_000;
export const MAX_INPUT_BYTES = 20 * 1024 * 1024;
export const MAX_INPUT_PIXELS = 24_000_000;
export const DEFAULT_MIN_QUALITY = 0.1;
export const DEFAULT_MAX_QUALITY = 0.98;
export const DEFAULT_QUALITY_ITERATIONS = 8;
export const DEFAULT_SCALE_FACTOR = 0.85;
export const DEFAULT_MAX_RESIZE_STEPS = 10;
export const DEFAULT_MIN_DIMENSION_PX = 64;

export const ACCEPTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
] as const;

export const OUTPUT_FORMATS = ['image/jpeg', 'image/webp'] as const;
export type OutputFormat = (typeof OUTPUT_FORMATS)[number];

export const MATTE_PRESETS = ['#ffffff', '#f3f4f6', '#000000', '#e0f2fe'] as const;

export type AttemptStatus = 'fits' | 'tooLarge' | 'bestFit';

export type CompressionAttempt = {
  iteration: number;
  resizeStep: number;
  scale: number;
  width: number;
  height: number;
  quality: number;
  bytes: number;
  status: AttemptStatus;
  withinTarget: boolean;
  deltaBytes: number;
};

export type EncodeRequest = {
  width: number;
  height: number;
  quality: number;
  scale: number;
  resizeStep: number;
};

export type EncodeResult<T = unknown> = {
  bytes: number;
  data: T;
};

export type SolveOptions = {
  originalWidth: number;
  originalHeight: number;
  minQuality?: number;
  maxQuality?: number;
  qualityIterations?: number;
  allowResize?: boolean;
  scaleFactor?: number;
  maxResizeSteps?: number;
  minDimensionPx?: number;
  originalBytes?: number;
  shouldAbort?: () => boolean;
};

export type SolveResult<T = unknown> = {
  metTarget: boolean;
  targetBytes: number;
  quality: number;
  width: number;
  height: number;
  scale: number;
  resizeStep: number;
  bytes: number;
  data: T;
  attempts: CompressionAttempt[];
  bestAttemptIndex: number;
  savingsBytes: number | null;
  savingsFraction: number | null;
};

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: 'empty' | 'invalid' | 'range' };

export function kbToBytes(kb: number): number {
  return Math.round(kb * BYTES_PER_KB);
}

export function bytesToKb(bytes: number): number {
  return bytes / BYTES_PER_KB;
}

export function validateTargetKb(raw: string): ValidationResult<number> {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'empty' };
  const normalized = trimmed.replaceAll(',', '');
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
    return { ok: false, error: 'invalid' };
  }
  if (parsed < MIN_TARGET_KB || parsed > MAX_TARGET_KB) {
    return { ok: false, error: 'range' };
  }
  return { ok: true, value: parsed };
}

export function validateImageFile(
  mimeType: string,
  sizeBytes: number,
): { ok: true } | { ok: false; error: 'format' | 'size' } {
  const normalized = mimeType.toLowerCase();
  const allowed: readonly string[] = ACCEPTED_MIME_TYPES;
  if (!allowed.includes(normalized)) {
    return { ok: false, error: 'format' };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_INPUT_BYTES) {
    return { ok: false, error: 'size' };
  }
  return { ok: true };
}

export function validateImageDimensions(
  width: number,
  height: number,
): { ok: true } | { ok: false; error: 'dimensions' } {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < 1 ||
    height < 1 ||
    width * height > MAX_INPUT_PIXELS
  ) {
    return { ok: false, error: 'dimensions' };
  }
  return { ok: true };
}

export function isValidMatteColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function computeScaledDimensions(
  originalWidth: number,
  originalHeight: number,
  scale: number,
): { width: number; height: number } {
  const safeScale = Math.max(0.01, Math.min(1, scale));
  return {
    width: Math.max(1, Math.round(originalWidth * safeScale)),
    height: Math.max(1, Math.round(originalHeight * safeScale)),
  };
}

export function computeSavingsFraction(originalBytes: number, outputBytes: number): number {
  if (!Number.isFinite(originalBytes) || originalBytes <= 0) return 0;
  return (originalBytes - outputBytes) / originalBytes;
}

export function formatOutputFilename(
  originalName: string,
  targetKb: number,
  format: OutputFormat,
): string {
  const cleaned = originalName
    .trim()
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const baseName = cleaned || 'image';
  const ext = format === 'image/jpeg' ? 'jpg' : 'webp';
  return `${baseName}-${Math.round(targetKb)}kb.${ext}`;
}

function roundQuality(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function roundScale(value: number): number {
  return Math.round(value * 10000) / 10000;
}

type TrackedCandidate<T> = {
  index: number;
  bytes: number;
  quality: number;
  width: number;
  height: number;
  scale: number;
  resizeStep: number;
  data: T;
};

/**
 * Binary-searches encoder quality within [minQuality, maxQuality] to stay
 * strictly <= targetBytes while maximizing output quality. When even the
 * minimum quality exceeds targetBytes and allowResize is true, steps image
 * dimensions down by scaleFactor until the target is met or limits are hit.
 */
export async function solveTargetFileSize<T>(
  targetBytes: number,
  encodeFn: (request: EncodeRequest) => Promise<EncodeResult<T>>,
  options: SolveOptions,
): Promise<SolveResult<T>> {
  if (!Number.isFinite(targetBytes) || targetBytes <= 0) {
    throw new Error('Target bytes must be a positive finite number.');
  }

  const originalWidth = Math.round(options.originalWidth);
  const originalHeight = Math.round(options.originalHeight);
  if (
    !Number.isFinite(originalWidth) ||
    !Number.isFinite(originalHeight) ||
    originalWidth < 1 ||
    originalHeight < 1
  ) {
    throw new Error('Original dimensions must be positive integers.');
  }

  const minQuality = options.minQuality ?? DEFAULT_MIN_QUALITY;
  const maxQuality = options.maxQuality ?? DEFAULT_MAX_QUALITY;
  if (minQuality <= 0 || minQuality > 1 || maxQuality < minQuality || maxQuality > 1) {
    throw new Error('Quality bounds must satisfy 0 < minQuality <= maxQuality <= 1.');
  }

  const qualityIterations = Math.max(1, Math.round(options.qualityIterations ?? DEFAULT_QUALITY_ITERATIONS));
  const allowResize = options.allowResize ?? true;
  const scaleFactor = options.scaleFactor ?? DEFAULT_SCALE_FACTOR;
  if (scaleFactor <= 0.1 || scaleFactor >= 1) {
    throw new Error('Scale factor must be strictly between 0.1 and 1.');
  }

  const maxResizeSteps = allowResize
    ? Math.max(0, Math.round(options.maxResizeSteps ?? DEFAULT_MAX_RESIZE_STEPS))
    : 0;
  const minDimensionPx = Math.max(1, Math.round(options.minDimensionPx ?? DEFAULT_MIN_DIMENSION_PX));
  const effectiveMinDim = Math.min(minDimensionPx, Math.min(originalWidth, originalHeight));
  const shouldAbort = options.shouldAbort;

  const attempts: CompressionAttempt[] = [];
  const state: {
    bestWithin: TrackedCandidate<T> | null;
    smallestOverall: TrackedCandidate<T> | null;
  } = {
    bestWithin: null,
    smallestOverall: null,
  };
  let lastWidth = -1;
  let lastHeight = -1;
  let stopAfterThisStep = false;

  const recordAttempt = async (
    resizeStep: number,
    scale: number,
    width: number,
    height: number,
    quality: number,
  ): Promise<TrackedCandidate<T>> => {
    const q = roundQuality(quality);
    const s = roundScale(scale);
    const encoded = await encodeFn({ width, height, quality: q, scale: s, resizeStep });
    const bytes = Math.max(0, Math.round(encoded.bytes));
    const withinTarget = bytes <= targetBytes;
    const index = attempts.length;

    attempts.push({
      iteration: index + 1,
      resizeStep,
      scale: s,
      width,
      height,
      quality: q,
      bytes,
      status: withinTarget ? 'fits' : 'tooLarge',
      withinTarget,
      deltaBytes: bytes - targetBytes,
    });

    const candidate: TrackedCandidate<T> = {
      index,
      bytes,
      quality: q,
      width,
      height,
      scale: s,
      resizeStep,
      data: encoded.data,
    };

    if (state.smallestOverall === null || bytes < state.smallestOverall.bytes) {
      state.smallestOverall = candidate;
    }

    if (withinTarget) {
      if (
        state.bestWithin === null ||
        candidate.resizeStep < state.bestWithin.resizeStep ||
        (candidate.resizeStep === state.bestWithin.resizeStep &&
          candidate.quality > state.bestWithin.quality) ||
        (candidate.resizeStep === state.bestWithin.resizeStep &&
          candidate.quality === state.bestWithin.quality &&
          candidate.bytes > state.bestWithin.bytes)
      ) {
        state.bestWithin = candidate;
      }
    }

    return candidate;
  };

  for (let resizeStep = 0; resizeStep <= maxResizeSteps; resizeStep++) {
    if (shouldAbort?.()) {
      throw new Error('Compression aborted.');
    }

    let scale = resizeStep === 0 ? 1 : Math.pow(scaleFactor, resizeStep);
    let dims = computeScaledDimensions(originalWidth, originalHeight, scale);

    if (resizeStep > 0) {
      const minSide = Math.min(dims.width, dims.height);
      if (minSide <= effectiveMinDim) {
        scale = effectiveMinDim / Math.min(originalWidth, originalHeight);
        dims = computeScaledDimensions(originalWidth, originalHeight, scale);
        stopAfterThisStep = true;
      }
      if (dims.width === lastWidth && dims.height === lastHeight) {
        if (stopAfterThisStep) break;
        continue;
      }
    }

    lastWidth = dims.width;
    lastHeight = dims.height;

    const { width, height } = dims;
    const testedQualities = new Map<number, TrackedCandidate<T>>();

    const evalQuality = async (q: number): Promise<TrackedCandidate<T>> => {
      const key = roundQuality(q);
      const cached = testedQualities.get(key);
      if (cached) return cached;
      const candidate = await recordAttempt(resizeStep, scale, width, height, key);
      testedQualities.set(key, candidate);
      return candidate;
    };

    // Check max quality first: if it already fits, no binary search needed.
    const maxCandidate = await evalQuality(maxQuality);
    if (maxCandidate.bytes <= targetBytes) {
      break;
    }

    if (shouldAbort?.()) {
      throw new Error('Compression aborted.');
    }

    // Check min quality next: if even min quality exceeds target, step down resolution.
    const minCandidate = await evalQuality(minQuality);
    if (minCandidate.bytes > targetBytes) {
      if (stopAfterThisStep) break;
      continue;
    }

    // Binary search quality in [minQuality, maxQuality] to maximize quality <= targetBytes.
    let lo = minQuality;
    let hi = maxQuality;
    for (let iter = 0; iter < qualityIterations; iter++) {
      if (shouldAbort?.()) {
        throw new Error('Compression aborted.');
      }
      const mid = roundQuality((lo + hi) / 2);
      if (mid <= roundQuality(lo) || mid >= roundQuality(hi)) {
        break;
      }
      const candidate = await evalQuality(mid);
      if (candidate.bytes <= targetBytes) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    if (state.bestWithin !== null) {
      break;
    }
    if (stopAfterThisStep) break;
  }

  const chosen = state.bestWithin ?? state.smallestOverall;
  if (!chosen) {
    throw new Error('No compression attempts were executed.');
  }

  attempts[chosen.index] = {
    ...attempts[chosen.index],
    status: 'bestFit',
  };

  const originalBytes = options.originalBytes;
  const savingsBytes =
    typeof originalBytes === 'number' && Number.isFinite(originalBytes) && originalBytes > 0
      ? originalBytes - chosen.bytes
      : null;
  const savingsFraction =
    typeof originalBytes === 'number' && Number.isFinite(originalBytes) && originalBytes > 0
      ? computeSavingsFraction(originalBytes, chosen.bytes)
      : null;

  return {
    metTarget: state.bestWithin !== null,
    targetBytes,
    quality: chosen.quality,
    width: chosen.width,
    height: chosen.height,
    scale: chosen.scale,
    resizeStep: chosen.resizeStep,
    bytes: chosen.bytes,
    data: chosen.data,
    attempts,
    bestAttemptIndex: chosen.index,
    savingsBytes,
    savingsFraction,
  };
}
