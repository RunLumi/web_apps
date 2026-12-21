/**
 * Pure TypeScript GIF89a animated encoder with:
 * - Luminance-weighted Median-Cut color quantization (32 / 64 / 128 / 256 colors)
 * - Fast 15-bit RGB nearest-color lookup cache
 * - None / Ordered Bayer 4x4 / Floyd-Steinberg error-diffusion dithering
 * - Variable-length GIF LZW compressor (up to 12-bit, exact clear/reset handling)
 * - NETSCAPE2.0 looping extension & Graphic Control Extension delays
 * - GIF binary inspector/validator and output size budget planner
 *
 * Zero React, DOM, network, or storage dependencies.
 */

export type PaletteSize = 32 | 64 | 128 | 256;
export type DitherMode = 'none' | 'bayer' | 'floyd-steinberg';
export type LoopMode = 'forever' | 'once' | 'ping-pong';
export type PaletteMode = 'global' | 'local';
export type PresetId =
  | 'github-readme'
  | 'discord-sticker'
  | 'slack-emoji'
  | 'hq-demo-loop'
  | 'tiny-email';

export type GifSettings = {
  width: number;
  fps: number;
  paletteSize: PaletteSize;
  dither: DitherMode;
  loopMode: LoopMode;
  speed: number;
  startSec: number;
  endSec: number;
};

export type GifPreset = {
  id: PresetId;
  width: number;
  fps: number;
  paletteSize: PaletteSize;
  dither: DitherMode;
  loopMode: LoopMode;
  speed: number;
};

export type GifFrameInput = {
  rgba: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
  delayCs?: number;
};

export type GifEncodeOptions = {
  width: number;
  height: number;
  fps: number;
  paletteSize: PaletteSize;
  dither: DitherMode;
  loopMode: LoopMode;
  speed?: number;
  loopCount?: number;
  paletteMode?: PaletteMode;
  onProgress?: (fraction: number, frameIndex: number, totalFrames: number) => void;
  shouldCancel?: () => boolean;
};

export type GifEncodeResult = {
  bytes: Uint8Array;
  width: number;
  height: number;
  frameCount: number;
  delayCs: number;
  paletteColors: number;
  loopCount: number | null;
  cancelled: boolean;
};

export type GifFrameInfo = {
  left: number;
  top: number;
  width: number;
  height: number;
  delayCs: number;
  disposalMethod: number;
  hasLocalColorTable: boolean;
  localColorTableSize: number;
  minCodeSize: number;
};

export type GifInspection = {
  validHeader: boolean;
  signature: string;
  width: number;
  height: number;
  hasGlobalColorTable: boolean;
  globalColorTableSize: number;
  colorResolutionBits: number;
  backgroundColorIndex: number;
  hasNetscapeLoop: boolean;
  loopCount: number | null;
  frameCount: number;
  frames: GifFrameInfo[];
  hasTrailer: boolean;
  byteLength: number;
  errors: string[];
};

export type PlatformId = 'discord' | 'slack' | 'github';

export type PlatformBudget = {
  id: PlatformId;
  limitBytes: number;
  ratio: number;
  fits: boolean;
};

export type GifEstimate = {
  width: number;
  height: number;
  sourceDurationSec: number;
  outputDurationSec: number;
  sourceFrames: number;
  outputFrames: number;
  delayCs: number;
  delayMs: number;
  estimatedBytes: number;
  bitsPerPixel: number;
  budgets: PlatformBudget[];
};

export type ValidationErrorCode =
  | 'width-range'
  | 'fps-range'
  | 'speed-range'
  | 'trim-order'
  | 'trim-duration'
  | 'palette-invalid'
  | 'dither-invalid'
  | 'loop-invalid';

export const BOUNDS = {
  minWidth: 128,
  maxWidth: 960,
  widthStep: 16,
  minFps: 4,
  maxFps: 24,
  minSpeed: 0.5,
  maxSpeed: 2,
  minDurationSec: 0.2,
  maxClipSec: 30,
  maxFrames: 180,
  maxFileBytes: 200 * 1024 * 1024,
  maxPaletteColors: 256,
  maxSamplePixels: 65536,
} as const;

export const PALETTE_SIZES: readonly PaletteSize[] = [32, 64, 128, 256];
export const DITHER_MODES: readonly DitherMode[] = ['none', 'bayer', 'floyd-steinberg'];
export const LOOP_MODES: readonly LoopMode[] = ['forever', 'once', 'ping-pong'];
export const SPEED_OPTIONS: readonly number[] = [0.5, 0.75, 1, 1.25, 1.5, 2];

export const PLATFORM_LIMITS: ReadonlyArray<{ id: PlatformId; limitBytes: number }> = [
  { id: 'discord', limitBytes: 8_000_000 },
  { id: 'slack', limitBytes: 10_000_000 },
  { id: 'github', limitBytes: 15_000_000 },
];

export const PRESETS: readonly GifPreset[] = [
  {
    id: 'github-readme',
    width: 640,
    fps: 12,
    paletteSize: 128,
    dither: 'floyd-steinberg',
    loopMode: 'forever',
    speed: 1,
  },
  {
    id: 'discord-sticker',
    width: 320,
    fps: 15,
    paletteSize: 128,
    dither: 'floyd-steinberg',
    loopMode: 'forever',
    speed: 1,
  },
  {
    id: 'slack-emoji',
    width: 128,
    fps: 12,
    paletteSize: 64,
    dither: 'bayer',
    loopMode: 'forever',
    speed: 1,
  },
  {
    id: 'hq-demo-loop',
    width: 800,
    fps: 15,
    paletteSize: 256,
    dither: 'floyd-steinberg',
    loopMode: 'forever',
    speed: 1,
  },
  {
    id: 'tiny-email',
    width: 400,
    fps: 8,
    paletteSize: 64,
    dither: 'bayer',
    loopMode: 'forever',
    speed: 1,
  },
];

export const DEFAULT_SETTINGS: GifSettings = {
  width: 640,
  fps: 12,
  paletteSize: 128,
  dither: 'floyd-steinberg',
  loopMode: 'forever',
  speed: 1,
  startSec: 0,
  endSec: 2.5,
};

const ACCEPTED_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v']);
const ACCEPTED_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'video/m4v',
]);

/** 4x4 ordered Bayer threshold matrix normalized to [-0.5, +0.5]. */
const BAYER_4X4: readonly number[] = [
  0 / 16 - 0.5, 8 / 16 - 0.5, 2 / 16 - 0.5, 10 / 16 - 0.5,
  12 / 16 - 0.5, 4 / 16 - 0.5, 14 / 16 - 0.5, 6 / 16 - 0.5,
  3 / 16 - 0.5, 11 / 16 - 0.5, 1 / 16 - 0.5, 9 / 16 - 0.5,
  15 / 16 - 0.5, 7 / 16 - 0.5, 13 / 16 - 0.5, 5 / 16 - 0.5,
];

/**
 * Checks whether a file's MIME type or extension is supported for video decoding.
 */
export function isSupportedVideoFile(mimeType: string, filename: string): boolean {
  const mime = mimeType.toLowerCase().trim().split(';')[0];
  if (mime && ACCEPTED_MIMES.has(mime)) return true;
  const dot = filename.lastIndexOf('.');
  if (dot < 0) return false;
  const ext = filename.slice(dot + 1).toLowerCase();
  return ACCEPTED_EXTENSIONS.has(ext);
}

/**
 * Validates user-configurable GIF encoding settings.
 */
export function validateGifSettings(settings: GifSettings): ValidationErrorCode[] {
  const errors: ValidationErrorCode[] = [];
  if (
    !Number.isFinite(settings.width) ||
    settings.width < BOUNDS.minWidth ||
    settings.width > BOUNDS.maxWidth
  ) {
    errors.push('width-range');
  }
  if (
    !Number.isFinite(settings.fps) ||
    settings.fps < BOUNDS.minFps ||
    settings.fps > BOUNDS.maxFps
  ) {
    errors.push('fps-range');
  }
  if (
    !Number.isFinite(settings.speed) ||
    settings.speed < BOUNDS.minSpeed ||
    settings.speed > BOUNDS.maxSpeed
  ) {
    errors.push('speed-range');
  }
  if (!Number.isFinite(settings.startSec) || !Number.isFinite(settings.endSec)) {
    errors.push('trim-order');
  } else if (settings.endSec <= settings.startSec) {
    errors.push('trim-order');
  } else if (settings.endSec - settings.startSec < BOUNDS.minDurationSec - 1e-6) {
    errors.push('trim-duration');
  }
  if (!PALETTE_SIZES.includes(settings.paletteSize)) {
    errors.push('palette-invalid');
  }
  if (!DITHER_MODES.includes(settings.dither)) {
    errors.push('dither-invalid');
  }
  if (!LOOP_MODES.includes(settings.loopMode)) {
    errors.push('loop-invalid');
  }
  return errors;
}

/**
 * Computes scaled output dimensions keeping source aspect ratio intact.
 */
export function computeScaledDimensions(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
): { width: number; height: number } {
  const safeSrcW = Math.max(1, Math.round(sourceWidth));
  const safeSrcH = Math.max(1, Math.round(sourceHeight));
  const clampedW = Math.max(1, Math.min(BOUNDS.maxWidth, Math.round(targetWidth)));
  const rawH = Math.round((clampedW * safeSrcH) / safeSrcW);
  return {
    width: clampedW,
    height: Math.max(1, rawH),
  };
}

/**
 * Computes exact GIF centisecond frame delay for the target FPS and playback speed.
 * Clamped to a minimum of 2 centiseconds (20 ms) because browsers throttle 0/1 cs to 100 ms.
 */
export function computeFrameDelayCs(fps: number, speed = 1): number {
  const effectiveFps = Math.max(0.5, fps * Math.max(0.1, speed));
  return Math.max(2, Math.round(100 / effectiveFps));
}

/**
 * Generates deterministic sampling timestamps across [startSec, endSec].
 */
export function computeSampleTimestamps(
  startSec: number,
  endSec: number,
  fps: number,
  maxFrames: number = BOUNDS.maxFrames,
): number[] {
  const safeStart = Math.max(0, startSec);
  const safeEnd = Math.max(safeStart, endSec);
  const duration = safeEnd - safeStart;
  if (duration <= 0) return [safeStart];
  const safeFps = Math.max(1, fps);
  const rawCount = Math.max(1, Math.round(duration * safeFps));
  const count = Math.min(maxFrames, rawCount);
  const step = duration / count;
  const times: number[] = [];
  for (let i = 0; i < count; i += 1) {
    times.push(Number((safeStart + i * step).toFixed(4)));
  }
  return times;
}

/**
 * Maps base frame indices [0..n-1] into final GIF frame order.
 * Ping-pong produces a seamless boomerang: [0, 1, ..., n-1, n-2, ..., 1].
 */
export function buildFrameSequenceIndices(frameCount: number, loopMode: LoopMode): number[] {
  const n = Math.max(0, Math.floor(frameCount));
  const forward: number[] = [];
  for (let i = 0; i < n; i += 1) forward.push(i);
  if (loopMode !== 'ping-pong' || n <= 2) return forward;
  for (let i = n - 2; i >= 1; i -= 1) forward.push(i);
  return forward;
}

/**
 * Builds platform limit comparison entries for a given byte size.
 */
export function evaluatePlatformBudgets(byteSize: number): PlatformBudget[] {
  const safeBytes = Math.max(0, Math.round(byteSize));
  return PLATFORM_LIMITS.map(({ id, limitBytes }) => ({
    id,
    limitBytes,
    ratio: safeBytes / limitBytes,
    fits: safeBytes <= limitBytes,
  }));
}

/**
 * Predicts frame count, output duration, delay, and approximate GIF byte size
 * before running the encoder. Uses empirical LZW + palette + dither factors.
 */
export function estimateGifOutput(params: {
  sourceWidth: number;
  sourceHeight: number;
  settings: GifSettings;
}): GifEstimate {
  const { width, height } = computeScaledDimensions(
    params.sourceWidth,
    params.sourceHeight,
    params.settings.width,
  );
  const sourceDurationSec = Math.max(
    BOUNDS.minDurationSec,
    Math.min(BOUNDS.maxClipSec, params.settings.endSec - params.settings.startSec),
  );
  const sourceFrames = Math.min(
    BOUNDS.maxFrames,
    Math.max(1, Math.round(sourceDurationSec * params.settings.fps)),
  );
  const outputFrames =
    params.settings.loopMode === 'ping-pong' && sourceFrames > 2
      ? sourceFrames * 2 - 2
      : sourceFrames;
  const delayCs = computeFrameDelayCs(params.settings.fps, params.settings.speed);
  const delayMs = delayCs * 10;
  const outputDurationSec = (outputFrames * delayCs) / 100;

  // Empirical bits-per-pixel model for typical motion video encoded with GIF LZW
  const paletteBits = Math.log2(params.settings.paletteSize);
  const baseBppByColors: Record<PaletteSize, number> = {
    32: 0.72,
    64: 0.96,
    128: 1.24,
    256: 1.56,
  };
  const ditherFactorByMode: Record<DitherMode, number> = {
    none: 0.82,
    bayer: 1.0,
    'floyd-steinberg': 1.18,
  };
  // Slightly better compression efficiency at larger resolutions due to larger flat regions
  const areaScale = Math.max(0.78, Math.min(1.12, Math.pow((320 * 180) / Math.max(1, width * height), 0.08)));
  const bitsPerPixel = baseBppByColors[params.settings.paletteSize] * ditherFactorByMode[params.settings.dither] * areaScale;
  const headerAndPaletteBytes = 13 + 3 * params.settings.paletteSize + 19 + 1;
  const perFrameOverheadBytes = 8 + 10 + 2;
  const framePayloadBytes = (width * height * bitsPerPixel) / 8;
  // Slightly smaller per-frame cost on repeated frames (first frame sets full entropy)
  const rawEstimate =
    headerAndPaletteBytes +
    outputFrames * (perFrameOverheadBytes + framePayloadBytes * (paletteBits / 8 + 0.35));
  const estimatedBytes = Math.max(headerAndPaletteBytes + 64, Math.round(rawEstimate));

  return {
    width,
    height,
    sourceDurationSec,
    outputDurationSec,
    sourceFrames,
    outputFrames,
    delayCs,
    delayMs,
    estimatedBytes,
    bitsPerPixel,
    budgets: evaluatePlatformBudgets(estimatedBytes),
  };
}

/**
 * Strips extension and unsafe filename characters to create a clean output `.gif` name.
 */
export function buildOutputFilename(inputName: string, presetId?: PresetId): string {
  const trimmed = inputName.trim();
  const base = trimmed.replace(/\.[^.]+$/, '') || 'clip';
  const safe = base
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const stem = safe || 'clip';
  return presetId ? `${stem}-${presetId}.gif` : `${stem}.gif`;
}

/**
 * Generates an equivalent local FFmpeg two-pass palettegen/paletteuse command
 * matching the user's current conversion settings.
 */
export function buildFfmpegCommand(
  settings: GifSettings,
  inputFile = 'input.mp4',
  outputFile = 'output.gif',
): string {
  const safeInput = inputFile.trim() || 'input.mp4';
  const safeOutput = outputFile.trim() || 'output.gif';
  const duration = Math.max(BOUNDS.minDurationSec, settings.endSec - settings.startSec);
  const ditherFilter =
    settings.dither === 'none'
      ? 'dither=none'
      : settings.dither === 'bayer'
        ? 'dither=bayer:bayer_scale=3'
        : 'dither=floyd_steinberg';
  const ptsExpr = settings.speed === 1 ? '' : `,setpts=PTS/${settings.speed.toFixed(2).replace(/\.00$/, '')}`;
  const effectiveFps = Math.max(1, Math.round(settings.fps));
  const loopFlag = settings.loopMode === 'once' ? '-loop -1' : '-loop 0';
  const boomerangGraph =
    settings.loopMode === 'ping-pong'
      ? '[base]split[fwd][revsrc];[revsrc]reverse[rev];[fwd][rev]concat=n=2:v=1:a=0,split[s0][s1];'
      : '[base]split[s0][s1];';
  const filterComplex =
    `fps=${effectiveFps},scale=${Math.round(settings.width)}:-1:flags=lanczos${ptsExpr}[base];` +
    `${boomerangGraph}` +
    `[s0]palettegen=max_colors=${settings.paletteSize}:stats_mode=diff[p];` +
    `[s1][p]paletteuse=${ditherFilter}`;

  return [
    'ffmpeg',
    `-ss ${settings.startSec.toFixed(2)}`,
    `-t ${duration.toFixed(2)}`,
    `-i "${safeInput}"`,
    `-filter_complex "${filterComplex}"`,
    loopFlag,
    `"${safeOutput}"`,
  ].join(' ');
}

/**
 * Finds the smallest power of 2 >= n (clamped between 2 and 256).
 */
function nextPowerOfTwoPalette(n: number): number {
  let p = 2;
  while (p < n && p < 256) p <<= 1;
  return Math.min(256, p);
}

/**
 * Extracts a packed Uint8Array of RGB triplets sampled evenly across frames
 * so global palette quantization stays fast even on high-resolution clips.
 */
function sampleRgbPixels(
  frames: readonly GifFrameInput[],
  maxPixels: number = BOUNDS.maxSamplePixels,
): Uint8Array {
  let totalPixels = 0;
  for (const frame of frames) {
    totalPixels += Math.floor(frame.rgba.length / 4);
  }
  if (totalPixels === 0) return new Uint8Array(0);
  const stride = Math.max(1, Math.floor(totalPixels / maxPixels));
  const estimatedCount = Math.ceil(totalPixels / stride);
  const out = new Uint8Array(estimatedCount * 3);

  let outIdx = 0;
  let seen = 0;
  for (const frame of frames) {
    const data = frame.rgba;
    const len = data.length;
    for (let i = 0; i + 3 < len; i += 4) {
      if (seen % stride === 0 && outIdx + 2 < out.length) {
        const a = data[i + 3];
        if (a === 255) {
          out[outIdx] = data[i];
          out[outIdx + 1] = data[i + 1];
          out[outIdx + 2] = data[i + 2];
        } else {
          // Composite semi-transparent pixels onto dark neutral background
          const alpha = a / 255;
          out[outIdx] = Math.round(data[i] * alpha);
          out[outIdx + 1] = Math.round(data[i + 1] * alpha);
          out[outIdx + 2] = Math.round(data[i + 2] * alpha);
        }
        outIdx += 3;
      }
      seen += 1;
    }
  }
  return out.subarray(0, outIdx);
}

type ColorBox = {
  colors: number[]; // packed 0xRRGGBB ints
  counts: number[]; // occurrence counts aligned with colors
  totalCount: number;
  rMin: number;
  rMax: number;
  gMin: number;
  gMax: number;
  bMin: number;
  bMax: number;
  axis: 0 | 1 | 2;
  score: number;
};

function makeColorBox(colors: number[], counts: number[]): ColorBox {
  let rMin = 255;
  let rMax = 0;
  let gMin = 255;
  let gMax = 0;
  let bMin = 255;
  let bMax = 0;
  let totalCount = 0;

  for (let i = 0; i < colors.length; i += 1) {
    const c = colors[i];
    const r = (c >> 16) & 0xff;
    const g = (c >> 8) & 0xff;
    const b = c & 0xff;
    if (r < rMin) rMin = r;
    if (r > rMax) rMax = r;
    if (g < gMin) gMin = g;
    if (g > gMax) gMax = g;
    if (b < bMin) bMin = b;
    if (b > bMax) bMax = b;
    totalCount += counts[i];
  }

  // Perceptual channel weighting (Rec.601 inspired) to prioritize visible contrast
  const rRange = (rMax - rMin) * 0.299;
  const gRange = (gMax - gMin) * 0.587;
  const bRange = (bMax - bMin) * 0.114;

  let axis: 0 | 1 | 2 = 1;
  let widest = gRange;
  if (rRange > widest) {
    widest = rRange;
    axis = 0;
  }
  if (bRange > widest) {
    widest = bRange;
    axis = 2;
  }

  return {
    colors,
    counts,
    totalCount,
    rMin,
    rMax,
    gMin,
    gMax,
    bMin,
    bMax,
    axis,
    score: widest * Math.log2(Math.max(2, totalCount)),
  };
}

function splitColorBox(box: ColorBox): [ColorBox, ColorBox] | null {
  if (box.colors.length <= 1) return null;
  const indices: number[] = [];
  for (let i = 0; i < box.colors.length; i += 1) indices.push(i);
  const shift = box.axis === 0 ? 16 : box.axis === 1 ? 8 : 0;
  indices.sort((ia, ib) => ((box.colors[ia] >> shift) & 0xff) - ((box.colors[ib] >> shift) & 0xff));

  const half = box.totalCount / 2;
  let acc = 0;
  let splitAt = 1;
  for (let i = 0; i < indices.length - 1; i += 1) {
    acc += box.counts[indices[i]];
    splitAt = i + 1;
    if (acc >= half) break;
  }

  const cLeft: number[] = [];
  const nLeft: number[] = [];
  const cRight: number[] = [];
  const nRight: number[] = [];
  for (let i = 0; i < indices.length; i += 1) {
    const idx = indices[i];
    if (i < splitAt) {
      cLeft.push(box.colors[idx]);
      nLeft.push(box.counts[idx]);
    } else {
      cRight.push(box.colors[idx]);
      nRight.push(box.counts[idx]);
    }
  }
  if (cLeft.length === 0 || cRight.length === 0) return null;
  return [makeColorBox(cLeft, nLeft), makeColorBox(cRight, nRight)];
}

/**
 * Builds a power-of-2 RGB palette (length `3 * paletteLength`) using
 * luminance-weighted Median-Cut quantization on the supplied RGB triplets.
 *
 * Returns `{ palette, colorCount, uniqueColors }` where `uniqueColors <= targetColors`
 * and `palette.length === 3 * colorCount` with `colorCount` a power of 2 in [2, 256].
 */
export function buildMedianCutPalette(
  rgbTriplets: Uint8Array,
  targetColors: PaletteSize,
): { palette: Uint8Array; colorCount: number; uniqueColors: number } {
  const safeTarget = Math.max(2, Math.min(256, Math.round(targetColors)));
  const freq = new Map<number, number>();
  for (let i = 0; i + 2 < rgbTriplets.length; i += 3) {
    const packed = (rgbTriplets[i] << 16) | (rgbTriplets[i + 1] << 8) | rgbTriplets[i + 2];
    freq.set(packed, (freq.get(packed) ?? 0) + 1);
  }

  if (freq.size === 0) {
    const colorCount = nextPowerOfTwoPalette(safeTarget);
    return { palette: new Uint8Array(colorCount * 3), colorCount, uniqueColors: 1 };
  }

  const uniqueColors = freq.size;
  const outputCount = nextPowerOfTwoPalette(safeTarget);
  const palette = new Uint8Array(outputCount * 3);

  // Fast exact path when image already fits inside the target palette
  if (uniqueColors <= safeTarget) {
    let idx = 0;
    for (const packed of freq.keys()) {
      palette[idx * 3] = (packed >> 16) & 0xff;
      palette[idx * 3 + 1] = (packed >> 8) & 0xff;
      palette[idx * 3 + 2] = packed & 0xff;
      idx += 1;
    }
    return { palette, colorCount: outputCount, uniqueColors };
  }

  const initColors: number[] = [];
  const initCounts: number[] = [];
  for (const [packed, count] of freq.entries()) {
    initColors.push(packed);
    initCounts.push(count);
  }

  const boxes: ColorBox[] = [makeColorBox(initColors, initCounts)];
  while (boxes.length < safeTarget) {
    let bestIdx = -1;
    let bestScore = -1;
    for (let i = 0; i < boxes.length; i += 1) {
      if (boxes[i].colors.length > 1 && boxes[i].score > bestScore) {
        bestScore = boxes[i].score;
        bestIdx = i;
      }
    }
    if (bestIdx < 0) break;
    const split = splitColorBox(boxes[bestIdx]);
    if (!split) break;
    boxes.splice(bestIdx, 1, split[0], split[1]);
  }

  const activeCount = Math.min(safeTarget, boxes.length);
  for (let i = 0; i < activeCount; i += 1) {
    const box = boxes[i];
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    for (let j = 0; j < box.colors.length; j += 1) {
      const c = box.colors[j];
      const w = box.counts[j];
      rSum += ((c >> 16) & 0xff) * w;
      gSum += ((c >> 8) & 0xff) * w;
      bSum += (c & 0xff) * w;
    }
    const denom = Math.max(1, box.totalCount);
    palette[i * 3] = Math.round(rSum / denom);
    palette[i * 3 + 1] = Math.round(gSum / denom);
    palette[i * 3 + 2] = Math.round(bSum / denom);
  }

  return { palette, colorCount: outputCount, uniqueColors: activeCount };
}

/**
 * Creates a fast nearest-palette-color finder with a 15-bit (5-5-5) RGB cache
 * and perceptual distance weighting (2*dR^2 + 4*dG^2 + 3*dB^2).
 */
function createPaletteMatcher(
  palette: Uint8Array,
  activeColorCount: number,
): (r: number, g: number, b: number) => number {
  const count = Math.max(1, Math.min(256, activeColorCount));
  const cache = new Int16Array(32768);
  cache.fill(-1);

  return (r: number, g: number, b: number): number => {
    const key = ((r & 0xf8) << 7) | ((g & 0xf8) << 2) | (b >> 3);
    const cached = cache[key];
    if (cached >= 0) return cached;

    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < count; i += 1) {
      const off = i * 3;
      const dr = r - palette[off];
      const dg = g - palette[off + 1];
      const db = b - palette[off + 2];
      const dist = dr * dr * 2 + dg * dg * 4 + db * db * 3;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
        if (dist === 0) break;
      }
    }
    cache[key] = bestIdx;
    return bestIdx;
  };
}

function clampByte(v: number): number {
  if (v <= 0) return 0;
  if (v >= 255) return 255;
  return v;
}

/**
 * Quantizes an RGBA frame buffer into palette indices using the selected dither mode.
 */
export function quantizeFrameToIndices(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  palette: Uint8Array,
  activeColorCount: number,
  dither: DitherMode,
): Uint8Array {
  const pixelCount = width * height;
  const indices = new Uint8Array(pixelCount);
  const findNearest = createPaletteMatcher(palette, activeColorCount);

  if (dither === 'none') {
    for (let i = 0; i < pixelCount; i += 1) {
      const p = i * 4;
      const a = rgba[p + 3];
      const r = a === 255 ? rgba[p] : Math.round((rgba[p] * a) / 255);
      const g = a === 255 ? rgba[p + 1] : Math.round((rgba[p + 1] * a) / 255);
      const b = a === 255 ? rgba[p + 2] : Math.round((rgba[p + 2] * a) / 255);
      indices[i] = findNearest(r, g, b);
    }
    return indices;
  }

  if (dither === 'bayer') {
    // Adaptive spread scaled gently with palette density
    const spread = Math.max(10, Math.round(48 / Math.pow(activeColorCount, 0.25)));
    for (let y = 0; y < height; y += 1) {
      const rowOff = y * width;
      const bayerRow = (y & 3) * 4;
      for (let x = 0; x < width; x += 1) {
        const idx = rowOff + x;
        const p = idx * 4;
        const a = rgba[p + 3];
        const baseR = a === 255 ? rgba[p] : Math.round((rgba[p] * a) / 255);
        const baseG = a === 255 ? rgba[p + 1] : Math.round((rgba[p + 1] * a) / 255);
        const baseB = a === 255 ? rgba[p + 2] : Math.round((rgba[p + 2] * a) / 255);
        const bias = BAYER_4X4[bayerRow + (x & 3)] * spread;
        indices[idx] = findNearest(
          clampByte(Math.round(baseR + bias)),
          clampByte(Math.round(baseG + bias)),
          clampByte(Math.round(baseB + bias)),
        );
      }
    }
    return indices;
  }

  // Floyd-Steinberg error diffusion in Float32 RGB buffer
  const work = new Float32Array(pixelCount * 3);
  for (let i = 0; i < pixelCount; i += 1) {
    const p = i * 4;
    const w = i * 3;
    const a = rgba[p + 3];
    if (a === 255) {
      work[w] = rgba[p];
      work[w + 1] = rgba[p + 1];
      work[w + 2] = rgba[p + 2];
    } else {
      const alpha = a / 255;
      work[w] = rgba[p] * alpha;
      work[w + 1] = rgba[p + 1] * alpha;
      work[w + 2] = rgba[p + 2] * alpha;
    }
  }

  for (let y = 0; y < height; y += 1) {
    const rowOff = y * width;
    const hasNextRow = y + 1 < height;
    for (let x = 0; x < width; x += 1) {
      const idx = rowOff + x;
      const w = idx * 3;
      const oldR = clampByte(work[w]);
      const oldG = clampByte(work[w + 1]);
      const oldB = clampByte(work[w + 2]);

      const palIdx = findNearest(Math.round(oldR), Math.round(oldG), Math.round(oldB));
      indices[idx] = palIdx;

      const pOff = palIdx * 3;
      const errR = oldR - palette[pOff];
      const errG = oldG - palette[pOff + 1];
      const errB = oldB - palette[pOff + 2];

      if (x + 1 < width) {
        const right = w + 3;
        work[right] += errR * (7 / 16);
        work[right + 1] += errG * (7 / 16);
        work[right + 2] += errB * (7 / 16);
      }
      if (hasNextRow) {
        const below = (idx + width) * 3;
        if (x > 0) {
          const bl = below - 3;
          work[bl] += errR * (3 / 16);
          work[bl + 1] += errG * (3 / 16);
          work[bl + 2] += errB * (3 / 16);
        }
        work[below] += errR * (5 / 16);
        work[below + 1] += errG * (5 / 16);
        work[below + 2] += errB * (5 / 16);
        if (x + 1 < width) {
          const br = below + 3;
          work[br] += errR * (1 / 16);
          work[br + 1] += errG * (1 / 16);
          work[br + 2] += errB * (1 / 16);
        }
      }
    }
  }

  return indices;
}

/**
 * Variable-length GIF LZW compressor with exact 12-bit code width tracking,
 * automatic dictionary reset at 4096 entries, and 255-byte sub-block packing.
 */
export function lzwEncode(indices: Uint8Array, minCodeSizeInput: number): Uint8Array {
  const minCodeSize = Math.max(2, Math.min(8, Math.round(minCodeSizeInput)));
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const maxDictSize = 4096;

  // Open-addressing hash table of prime size 5003 (load factor < 0.82 at 4096 entries)
  const TABLE_SIZE = 5003;
  const keys = new Int32Array(TABLE_SIZE);
  const vals = new Int16Array(TABLE_SIZE);
  keys.fill(-1);

  const output: number[] = [];
  let subBlock: number[] = [];
  let curAccum = 0;
  let curBits = 0;

  const flushSubBlock = () => {
    if (subBlock.length === 0) return;
    output.push(subBlock.length);
    for (let i = 0; i < subBlock.length; i += 1) {
      output.push(subBlock[i]);
    }
    subBlock = [];
  };

  const emitByte = (b: number) => {
    subBlock.push(b & 0xff);
    if (subBlock.length === 255) flushSubBlock();
  };

  const emitCode = (code: number, codeSize: number) => {
    curAccum |= code << curBits;
    curBits += codeSize;
    while (curBits >= 8) {
      emitByte(curAccum & 0xff);
      curAccum >>>= 8;
      curBits -= 8;
    }
  };

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;

  emitCode(clearCode, codeSize);

  if (indices.length > 0) {
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i += 1) {
      const k = indices[i];
      const fkey = (prefix << 8) | k;
      let h = ((fkey * 2654435761) >>> 0) % TABLE_SIZE;
      let found = -1;

      while (keys[h] !== -1) {
        if (keys[h] === fkey) {
          found = vals[h];
          break;
        }
        h = (h + 1) % TABLE_SIZE;
      }

      if (found !== -1) {
        prefix = found;
      } else {
        emitCode(prefix, codeSize);
        if (nextCode < maxDictSize) {
          keys[h] = fkey;
          vals[h] = nextCode;
          // GIF decoder runs one entry behind the encoder:
          // bump codeSize when inserting code 2^codeSize (e.g. 512 for 9-bit).
          if (nextCode === (1 << codeSize) && codeSize < 12) {
            codeSize += 1;
          }
          nextCode += 1;
        } else {
          // Table full (nextCode === 4096): emit Clear and reset encoder state
          emitCode(clearCode, codeSize);
          keys.fill(-1);
          codeSize = minCodeSize + 1;
          nextCode = eoiCode + 1;
        }
        prefix = k;
      }
    }
    emitCode(prefix, codeSize);
  }

  emitCode(eoiCode, codeSize);
  if (curBits > 0) {
    emitByte(curAccum & 0xff);
  }
  flushSubBlock();
  // Block terminator
  output.push(0);

  return new Uint8Array(output);
}

class ByteWriter {
  private chunks: number[] = [];

  writeByte(b: number): void {
    this.chunks.push(b & 0xff);
  }

  writeUint16LE(v: number): void {
    this.chunks.push(v & 0xff, (v >> 8) & 0xff);
  }

  writeAscii(text: string): void {
    for (let i = 0; i < text.length; i += 1) {
      this.chunks.push(text.charCodeAt(i) & 0xff);
    }
  }

  writeBytes(bytes: Uint8Array): void {
    for (let i = 0; i < bytes.length; i += 1) {
      this.chunks.push(bytes[i]);
    }
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.chunks);
  }
}

/**
 * Encodes one or more RGBA frames into a spec-compliant animated GIF89a byte buffer.
 */
export function encodeAnimatedGif(
  frames: readonly GifFrameInput[],
  options: GifEncodeOptions,
): GifEncodeResult {
  if (frames.length === 0) {
    throw new Error('At least one frame is required to encode a GIF');
  }
  const width = Math.max(1, Math.min(65535, Math.round(options.width)));
  const height = Math.max(1, Math.min(65535, Math.round(options.height)));
  const speed = options.speed ?? 1;
  const delayCs = computeFrameDelayCs(options.fps, speed);
  const paletteMode: PaletteMode = options.paletteMode ?? 'global';
  const sequenceIndices = buildFrameSequenceIndices(frames.length, options.loopMode);
  const loopCount: number | null =
    options.loopMode === 'once' ? null : Math.max(0, Math.min(65535, Math.round(options.loopCount ?? 0)));

  const useGlobal = paletteMode === 'global' || frames.length === 1;
  const globalPalResult = useGlobal
    ? buildMedianCutPalette(sampleRgbPixels(frames), options.paletteSize)
    : null;
  const globalColorCount = globalPalResult ? globalPalResult.colorCount : options.paletteSize;
  const globalColorBits = Math.max(2, Math.round(Math.log2(globalColorCount)));
  const gctSizeField = Math.max(0, Math.min(7, globalColorBits - 1));

  const writer = new ByteWriter();

  // 1. Header ("GIF89a")
  writer.writeAscii('GIF89a');

  // 2. Logical Screen Descriptor (7 bytes)
  writer.writeUint16LE(width);
  writer.writeUint16LE(height);
  if (globalPalResult) {
    // Packed: GCT flag=1, Color Res=7 (8 bits/channel), Sort=0, GCT Size=gctSizeField
    writer.writeByte(0x80 | 0x70 | gctSizeField);
  } else {
    // No GCT (frames carry Local Color Tables)
    writer.writeByte(0x70);
  }
  writer.writeByte(0); // Background color index
  writer.writeByte(0); // Pixel aspect ratio

  // 3. Global Color Table
  if (globalPalResult) {
    writer.writeBytes(globalPalResult.palette);
  }

  // 4. NETSCAPE2.0 Application Extension (for forever / ping-pong / custom loops)
  if (loopCount !== null) {
    writer.writeByte(0x21); // Extension Introducer
    writer.writeByte(0xff); // Application Extension Label
    writer.writeByte(11); // Block Size
    writer.writeAscii('NETSCAPE2.0');
    writer.writeByte(3); // Sub-block length
    writer.writeByte(1); // Looping sub-block ID
    writer.writeUint16LE(loopCount); // 0 = loop forever
    writer.writeByte(0); // Block terminator
  }

  // Cache quantized frames so ping-pong boomerang reuses encoded pixels cleanly
  const frameCache = new Map<
    number,
    { lzw: Uint8Array; minCodeSize: number; localPalette?: Uint8Array; localSizeField?: number }
  >();

  let cancelled = false;
  const totalOut = sequenceIndices.length;

  for (let outIdx = 0; outIdx < totalOut; outIdx += 1) {
    if (options.shouldCancel?.()) {
      cancelled = true;
      break;
    }

    const srcIdx = sequenceIndices[outIdx];
    const frame = frames[srcIdx];
    const frameW = Math.max(1, Math.min(width, Math.round(frame.width)));
    const frameH = Math.max(1, Math.min(height, Math.round(frame.height)));
    const frameDelayCs = frame.delayCs !== undefined ? Math.max(2, Math.round(frame.delayCs)) : delayCs;

    let cached = frameCache.get(srcIdx);
    if (!cached) {
      let palette: Uint8Array;
      let activeColors: number;
      let minCodeSize: number;
      let localPalette: Uint8Array | undefined;
      let localSizeField: number | undefined;

      if (globalPalResult) {
        palette = globalPalResult.palette;
        activeColors = globalPalResult.uniqueColors;
        minCodeSize = globalColorBits;
      } else {
        const localResult = buildMedianCutPalette(sampleRgbPixels([frame]), options.paletteSize);
        palette = localResult.palette;
        activeColors = localResult.uniqueColors;
        minCodeSize = Math.max(2, Math.round(Math.log2(localResult.colorCount)));
        localPalette = localResult.palette;
        localSizeField = Math.max(0, Math.min(7, minCodeSize - 1));
      }

      const indices = quantizeFrameToIndices(
        frame.rgba,
        frameW,
        frameH,
        palette,
        activeColors,
        options.dither,
      );
      const lzw = lzwEncode(indices, minCodeSize);
      cached = { lzw, minCodeSize, localPalette, localSizeField };
      frameCache.set(srcIdx, cached);
    }

    // Graphic Control Extension (8 bytes)
    writer.writeByte(0x21); // Extension Introducer
    writer.writeByte(0xf9); // Graphic Control Label
    writer.writeByte(4); // Block size
    // Disposal method = 2 (restore to background) cleanly prevents trailing artifacts
    writer.writeByte(0x08);
    writer.writeUint16LE(frameDelayCs);
    writer.writeByte(0); // Transparent color index (unused)
    writer.writeByte(0); // Block terminator

    // Image Descriptor (10 bytes)
    writer.writeByte(0x2c); // Image Separator
    writer.writeUint16LE(0); // Left
    writer.writeUint16LE(0); // Top
    writer.writeUint16LE(frameW);
    writer.writeUint16LE(frameH);
    if (cached.localPalette && cached.localSizeField !== undefined) {
      writer.writeByte(0x80 | cached.localSizeField);
      writer.writeBytes(cached.localPalette);
    } else {
      writer.writeByte(0);
    }

    // Image Data (LZW minimum code size + sub-blocks)
    writer.writeByte(cached.minCodeSize);
    writer.writeBytes(cached.lzw);

    options.onProgress?.((outIdx + 1) / totalOut, outIdx + 1, totalOut);
  }

  // 5. Trailer
  writer.writeByte(0x3b);

  return {
    bytes: writer.toUint8Array(),
    width,
    height,
    frameCount: cancelled ? 0 : totalOut,
    delayCs,
    paletteColors: globalPalResult ? globalPalResult.colorCount : options.paletteSize,
    loopCount,
    cancelled,
  };
}

/**
 * Parses and validates binary GIF89a/GIF87a headers, extensions, color tables,
 * frame counts, delays, and trailer integrity.
 */
export function inspectGifBytes(bytes: Uint8Array): GifInspection {
  const errors: string[] = [];
  const result: GifInspection = {
    validHeader: false,
    signature: '',
    width: 0,
    height: 0,
    hasGlobalColorTable: false,
    globalColorTableSize: 0,
    colorResolutionBits: 0,
    backgroundColorIndex: 0,
    hasNetscapeLoop: false,
    loopCount: null,
    frameCount: 0,
    frames: [],
    hasTrailer: false,
    byteLength: bytes.length,
    errors,
  };

  if (bytes.length < 14) {
    errors.push('File shorter than minimum GIF header (14 bytes)');
    return result;
  }

  const sig = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5]);
  result.signature = sig;
  if (sig !== 'GIF89a' && sig !== 'GIF87a') {
    errors.push(`Invalid GIF signature: ${sig}`);
    return result;
  }
  result.validHeader = true;

  const readU16 = (offset: number): number => bytes[offset] | (bytes[offset + 1] << 8);
  result.width = readU16(6);
  result.height = readU16(8);
  const packed = bytes[10];
  result.hasGlobalColorTable = (packed & 0x80) !== 0;
  result.colorResolutionBits = ((packed >> 4) & 0x07) + 1;
  result.globalColorTableSize = result.hasGlobalColorTable ? 1 << ((packed & 0x07) + 1) : 0;
  result.backgroundColorIndex = bytes[11];

  let pos = 13;
  if (result.hasGlobalColorTable) {
    const gctBytes = result.globalColorTableSize * 3;
    if (pos + gctBytes > bytes.length) {
      errors.push('Truncated Global Color Table');
      return result;
    }
    pos += gctBytes;
  }

  let pendingDelayCs = 0;
  let pendingDisposal = 0;

  while (pos < bytes.length) {
    const intro = bytes[pos];
    pos += 1;

    if (intro === 0x3b) {
      result.hasTrailer = true;
      break;
    }

    if (intro === 0x21) {
      if (pos >= bytes.length) {
        errors.push('Truncated extension label');
        break;
      }
      const label = bytes[pos];
      pos += 1;

      if (label === 0xf9) {
        // Graphic Control Extension
        if (pos + 6 > bytes.length) {
          errors.push('Truncated Graphic Control Extension');
          break;
        }
        const blockSize = bytes[pos];
        if (blockSize === 4) {
          const gcePacked = bytes[pos + 1];
          pendingDisposal = (gcePacked >> 2) & 0x07;
          pendingDelayCs = readU16(pos + 2);
        }
        pos += blockSize + 2;
        // Skip extra sub-blocks if non-standard blockSize != 4
        if (blockSize !== 4 && bytes[pos - 1] !== 0) {
          pos -= 1;
          while (pos < bytes.length && bytes[pos] !== 0) {
            pos += bytes[pos] + 1;
          }
          pos += 1;
        }
        continue;
      }

      if (label === 0xff) {
        // Application Extension
        if (pos >= bytes.length) {
          errors.push('Truncated Application Extension');
          break;
        }
        const appBlockSize = bytes[pos];
        pos += 1;
        let appId = '';
        for (let i = 0; i < appBlockSize && pos + i < bytes.length; i += 1) {
          appId += String.fromCharCode(bytes[pos + i]);
        }
        pos += appBlockSize;

        while (pos < bytes.length) {
          const subLen = bytes[pos];
          pos += 1;
          if (subLen === 0) break;
          if (appId === 'NETSCAPE2.0' && subLen >= 3 && bytes[pos] === 1) {
            result.hasNetscapeLoop = true;
            result.loopCount = readU16(pos + 1);
          }
          pos += subLen;
        }
        continue;
      }

      // Skip all other extensions (Comment, Plain Text, etc.)
      while (pos < bytes.length) {
        const subLen = bytes[pos];
        pos += 1;
        if (subLen === 0) break;
        pos += subLen;
      }
      continue;
    }

    if (intro === 0x2c) {
      // Image Descriptor
      if (pos + 9 > bytes.length) {
        errors.push('Truncated Image Descriptor');
        break;
      }
      const left = readU16(pos);
      const top = readU16(pos + 2);
      const frameW = readU16(pos + 4);
      const frameH = readU16(pos + 6);
      const imgPacked = bytes[pos + 8];
      pos += 9;

      const hasLct = (imgPacked & 0x80) !== 0;
      const lctSize = hasLct ? 1 << ((imgPacked & 0x07) + 1) : 0;
      if (hasLct) {
        const lctBytes = lctSize * 3;
        if (pos + lctBytes > bytes.length) {
          errors.push('Truncated Local Color Table');
          break;
        }
        pos += lctBytes;
      }

      if (pos >= bytes.length) {
        errors.push('Missing LZW minimum code size');
        break;
      }
      const minCodeSize = bytes[pos];
      pos += 1;

      while (pos < bytes.length) {
        const subLen = bytes[pos];
        pos += 1;
        if (subLen === 0) break;
        if (pos + subLen > bytes.length) {
          errors.push('Truncated LZW data sub-block');
          pos = bytes.length;
          break;
        }
        pos += subLen;
      }

      result.frames.push({
        left,
        top,
        width: frameW,
        height: frameH,
        delayCs: pendingDelayCs,
        disposalMethod: pendingDisposal,
        hasLocalColorTable: hasLct,
        localColorTableSize: lctSize,
        minCodeSize,
      });
      result.frameCount += 1;
      pendingDelayCs = 0;
      pendingDisposal = 0;
      continue;
    }

    errors.push(`Unexpected block introducer 0x${intro.toString(16)} at offset ${pos - 1}`);
    break;
  }

  if (!result.hasTrailer) {
    errors.push('Missing GIF trailer byte (0x3B)');
  }

  return result;
}
