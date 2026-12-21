export type PackId =
  | 'twitch-emote'
  | 'twitch-badge'
  | 'discord-emote'
  | 'discord-sticker'
  | 'youtube-emote'
  | 'slack-kick-emoji';

export type FitMode = 'contain' | 'cover' | 'pad-bottom';
export type ScaleMode = 'smooth' | 'pixel';
export type LimitStatus = 'pass' | 'warn' | 'fail';
export type PreviewBackdrop = 'checker' | 'dark' | 'light';

export type PlatformPack = {
  id: PackId;
  sizes: readonly number[];
  maxBytes: number;
  limitLabelKb: number;
  chatDisplayPx: number;
  isBadge: boolean;
  isSticker: boolean;
};

export type RgbaImage = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

export type Bounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PlacementRect = {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
};

export type LimitEvaluation = {
  status: LimitStatus;
  ratio: number;
  remainingBytes: number;
  limitBytes: number;
};

export type ZipEntry = {
  name: string;
  data: Uint8Array;
};

export type FileValidationResult =
  | { ok: true }
  | { ok: false; error: 'empty' | 'too_large' | 'type' };

export type ProcessingOptions = {
  autoTrim: boolean;
  paddingPct: number;
  fitMode: FitMode;
  scaleMode: ScaleMode;
  removeBg: boolean;
  bgTolerance: number;
  outlineEnabled: boolean;
  outlinePx: number;
  outlineColor: string;
  sharpenEnabled: boolean;
  sharpenAmount: number;
};

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const ACCEPTED_MIMES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
];
export const ACCEPTED_EXTENSIONS: readonly string[] = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
];

export const DEFAULT_EMOTE_NAME = 'hype_star';
export const DEMO_SIZE = 512;
export const MAX_EMOTE_NAME_LENGTH = 40;

export const MIN_PADDING_PCT = 0;
export const MAX_PADDING_PCT = 25;
export const DEFAULT_PADDING_PCT = 5;

export const MIN_TOLERANCE = 0;
export const MAX_TOLERANCE = 100;
export const DEFAULT_TOLERANCE = 24;

export const MIN_OUTLINE_PX = 1;
export const MAX_OUTLINE_PX = 4;
export const DEFAULT_OUTLINE_PX = 2;
export const DEFAULT_OUTLINE_COLOR = '#FFFFFF';

export const MIN_SHARPEN_AMOUNT = 0;
export const MAX_SHARPEN_AMOUNT = 100;
export const DEFAULT_SHARPEN_AMOUNT = 40;

export const ALPHA_TRIM_THRESHOLD = 16;
export const WARN_LIMIT_RATIO = 0.85;
export const MAX_WORKING_EDGE = 1024;

export const PLATFORM_PACKS: readonly PlatformPack[] = [
  {
    id: 'twitch-emote',
    sizes: [112, 56, 28],
    maxBytes: 1_048_576,
    limitLabelKb: 1024,
    chatDisplayPx: 28,
    isBadge: false,
    isSticker: false,
  },
  {
    id: 'twitch-badge',
    sizes: [72, 36, 18],
    maxBytes: 25_600,
    limitLabelKb: 25,
    chatDisplayPx: 18,
    isBadge: true,
    isSticker: false,
  },
  {
    id: 'discord-emote',
    sizes: [128],
    maxBytes: 262_144,
    limitLabelKb: 256,
    chatDisplayPx: 32,
    isBadge: false,
    isSticker: false,
  },
  {
    id: 'discord-sticker',
    sizes: [320],
    maxBytes: 524_288,
    limitLabelKb: 512,
    chatDisplayPx: 96,
    isBadge: false,
    isSticker: true,
  },
  {
    id: 'youtube-emote',
    sizes: [48, 24],
    maxBytes: 1_048_576,
    limitLabelKb: 1024,
    chatDisplayPx: 24,
    isBadge: false,
    isSticker: false,
  },
  {
    id: 'slack-kick-emoji',
    sizes: [128],
    maxBytes: 131_072,
    limitLabelKb: 128,
    chatDisplayPx: 28,
    isBadge: false,
    isSticker: false,
  },
];

export const DEFAULT_PROCESSING_OPTIONS: ProcessingOptions = {
  autoTrim: true,
  paddingPct: DEFAULT_PADDING_PCT,
  fitMode: 'contain',
  scaleMode: 'smooth',
  removeBg: false,
  bgTolerance: DEFAULT_TOLERANCE,
  outlineEnabled: false,
  outlinePx: DEFAULT_OUTLINE_PX,
  outlineColor: DEFAULT_OUTLINE_COLOR,
  sharpenEnabled: true,
  sharpenAmount: DEFAULT_SHARPEN_AMOUNT,
};

export function getPlatformPack(id: PackId): PlatformPack {
  return PLATFORM_PACKS.find((p) => p.id === id) ?? PLATFORM_PACKS[0];
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function isValidHexColor(raw: string): boolean {
  const trimmed = raw.trim();
  return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed);
}

export function normalizeHexColor(raw: string, fallback = DEFAULT_OUTLINE_COLOR): string {
  const trimmed = raw.trim();
  const match = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(trimmed);
  if (!match) return fallback.toUpperCase();
  const digits = match[1].toUpperCase();
  if (digits.length === 3) {
    return `#${digits[0]}${digits[0]}${digits[1]}${digits[1]}${digits[2]}${digits[2]}`;
  }
  return `#${digits}`;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const normalized = normalizeHexColor(hex, '#FFFFFF');
  return {
    r: parseInt(normalized.slice(1, 3), 16),
    g: parseInt(normalized.slice(3, 5), 16),
    b: parseInt(normalized.slice(5, 7), 16),
  };
}

export function sanitizeEmoteName(raw: string): string {
  const cleaned = raw
    .trim()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/-/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, MAX_EMOTE_NAME_LENGTH)
    .replace(/_+$/g, '');
  return cleaned || DEFAULT_EMOTE_NAME;
}

export function stripFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot <= 0) return filename;
  return filename.slice(0, lastDot);
}

export function buildSizeFilename(baseName: string, size: number): string {
  const safe = sanitizeEmoteName(baseName);
  const s = Math.max(1, Math.round(size));
  return `${safe}_${s}x${s}.png`;
}

export function buildZipFilename(baseName: string, packId: PackId): string {
  const safe = sanitizeEmoteName(baseName);
  return `${safe}_${packId}.zip`;
}

export function validateEmoteFileMeta(
  filename: string,
  mime: string,
  sizeBytes: number,
): FileValidationResult {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: 'empty' };
  }
  if (sizeBytes > MAX_FILE_BYTES) {
    return { ok: false, error: 'too_large' };
  }
  const lowerMime = mime.toLowerCase().trim();
  const lowerName = filename.toLowerCase().trim();
  const mimeOk = lowerMime !== '' && ACCEPTED_MIMES.includes(lowerMime);
  const extOk = ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!mimeOk && !extOk) {
    return { ok: false, error: 'type' };
  }
  return { ok: true };
}

export function evaluateByteLimit(actualBytes: number, limitBytes: number): LimitEvaluation {
  const safeBytes = Math.max(0, Math.round(actualBytes));
  const safeLimit = Math.max(1, Math.round(limitBytes));
  const ratio = safeBytes / safeLimit;
  let status: LimitStatus = 'pass';
  if (safeBytes > safeLimit) {
    status = 'fail';
  } else if (ratio >= WARN_LIMIT_RATIO) {
    status = 'warn';
  }
  return {
    status,
    ratio,
    remainingBytes: safeLimit - safeBytes,
    limitBytes: safeLimit,
  };
}

export function formatKbValue(bytes: number): string {
  if (bytes <= 0) return '0.0';
  return (bytes / 1024).toFixed(bytes >= 1024 * 100 ? 0 : 1);
}

export function cloneRgbaImage(img: RgbaImage): RgbaImage {
  return {
    width: img.width,
    height: img.height,
    data: new Uint8ClampedArray(img.data),
  };
}

function colorDistanceRgb(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Flood-fills from the four corners and border pixels matching any opaque corner
 * reference color within the Euclidean RGB tolerance derived from `tolerancePct` (0..100).
 */
export function removeEdgeBackground(img: RgbaImage, tolerancePct: number): RgbaImage {
  const out = cloneRgbaImage(img);
  const { width, height, data } = out;
  if (width <= 0 || height <= 0) return out;

  const tol = clampNumber(tolerancePct, MIN_TOLERANCE, MAX_TOLERANCE);
  const maxRgbDist = Math.sqrt(3 * 255 * 255); // ~441.67
  const threshold = (tol / 100) * maxRgbDist;

  const cornerCoords: readonly [number, number][] = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];

  const refs: { r: number; g: number; b: number }[] = [];
  for (const [cx, cy] of cornerCoords) {
    const idx = (cy * width + cx) * 4;
    if (data[idx + 3] >= ALPHA_TRIM_THRESHOLD) {
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      // Deduplicate close reference colors
      const already = refs.some((ref) => colorDistanceRgb(ref.r, ref.g, ref.b, r, g, b) <= 8);
      if (!already) refs.push({ r, g, b });
    }
  }

  if (refs.length === 0) return out;

  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const matchesRef = (idx: number): boolean => {
    const a = data[idx + 3];
    if (a < ALPHA_TRIM_THRESHOLD) return true;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    for (let i = 0; i < refs.length; i++) {
      const ref = refs[i];
      if (colorDistanceRgb(r, g, b, ref.r, ref.g, ref.b) <= threshold) {
        return true;
      }
    }
    return false;
  };

  const tryEnqueue = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const pos = y * width + x;
    if (visited[pos] === 1) return;
    const idx = pos * 4;
    if (matchesRef(idx)) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  // Seed along all four border edges so enclosed border-touching wedges clear too
  for (let x = 0; x < width; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    tryEnqueue(0, y);
    tryEnqueue(width - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    const idx = pos * 4;
    data[idx + 3] = 0;

    const x = pos % width;
    const y = (pos - x) / width;

    if (x > 0) tryEnqueue(x - 1, y);
    if (x + 1 < width) tryEnqueue(x + 1, y);
    if (y > 0) tryEnqueue(x, y - 1);
    if (y + 1 < height) tryEnqueue(x, y + 1);
  }

  return out;
}

export function findOpaqueBounds(
  img: RgbaImage,
  alphaThreshold = ALPHA_TRIM_THRESHOLD,
): Bounds | null {
  const { width, height, data } = img;
  if (width <= 0 || height <= 0) return null;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowStart = y * width * 4;
    for (let x = 0; x < width; x++) {
      const a = data[rowStart + x * 4 + 3];
      if (a >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

export function trimTransparentBorders(
  img: RgbaImage,
  alphaThreshold = ALPHA_TRIM_THRESHOLD,
): { image: RgbaImage; bounds: Bounds | null; trimmed: boolean } {
  const bounds = findOpaqueBounds(img, alphaThreshold);
  if (!bounds) {
    return { image: cloneRgbaImage(img), bounds: null, trimmed: false };
  }
  if (
    bounds.x === 0 &&
    bounds.y === 0 &&
    bounds.width === img.width &&
    bounds.height === img.height
  ) {
    return { image: cloneRgbaImage(img), bounds, trimmed: false };
  }

  const outData = new Uint8ClampedArray(bounds.width * bounds.height * 4);
  for (let y = 0; y < bounds.height; y++) {
    const srcOffset = ((bounds.y + y) * img.width + bounds.x) * 4;
    const dstOffset = y * bounds.width * 4;
    outData.set(img.data.subarray(srcOffset, srcOffset + bounds.width * 4), dstOffset);
  }

  return {
    image: { width: bounds.width, height: bounds.height, data: outData },
    bounds,
    trimmed: true,
  };
}

export function computePlacementRect(
  srcW: number,
  srcH: number,
  targetSize: number,
  fitMode: FitMode,
  paddingPct: number,
  extraInsetPx = 0,
): PlacementRect {
  const safeSrcW = Math.max(1, Math.round(srcW));
  const safeSrcH = Math.max(1, Math.round(srcH));
  const safeTarget = Math.max(1, Math.round(targetSize));
  const clampedPadPct = clampNumber(paddingPct, MIN_PADDING_PCT, MAX_PADDING_PCT);
  const rawPadPx = Math.round(safeTarget * (clampedPadPct / 100));
  const maxAllowedInset = Math.floor((safeTarget - 1) / 2);
  const insetPx = Math.max(0, Math.min(maxAllowedInset, rawPadPx + Math.max(0, Math.round(extraInsetPx))));
  const inner = Math.max(1, safeTarget - insetPx * 2);

  if (fitMode === 'cover') {
    const side = Math.min(safeSrcW, safeSrcH);
    const sx = Math.floor((safeSrcW - side) / 2);
    const sy = Math.floor((safeSrcH - side) / 2);
    return {
      sx,
      sy,
      sw: side,
      sh: side,
      dx: insetPx,
      dy: insetPx,
      dw: inner,
      dh: inner,
    };
  }

  const scale = Math.min(inner / safeSrcW, inner / safeSrcH);
  const dw = Math.max(1, Math.min(inner, Math.round(safeSrcW * scale)));
  const dh = Math.max(1, Math.min(inner, Math.round(safeSrcH * scale)));
  const dx = Math.round(insetPx + (inner - dw) / 2);
  const dy =
    fitMode === 'pad-bottom'
      ? safeTarget - insetPx - dh
      : Math.round(insetPx + (inner - dh) / 2);

  return {
    sx: 0,
    sy: 0,
    sw: safeSrcW,
    sh: safeSrcH,
    dx,
    dy,
    dw,
    dh,
  };
}

export function computeStepHalvingSizes(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): { width: number; height: number }[] {
  const steps: { width: number; height: number }[] = [];
  let cw = Math.max(1, Math.round(srcW));
  let ch = Math.max(1, Math.round(srcH));
  const tw = Math.max(1, Math.round(dstW));
  const th = Math.max(1, Math.round(dstH));

  while (cw * 0.5 >= tw && ch * 0.5 >= th) {
    cw = Math.max(tw, Math.floor(cw * 0.5));
    ch = Math.max(th, Math.floor(ch * 0.5));
    if (cw === tw && ch === th) break;
    steps.push({ width: cw, height: ch });
  }
  return steps;
}

function sampleCropNearest(
  src: RgbaImage,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
): RgbaImage {
  const out = new Uint8ClampedArray(dw * dh * 4);
  for (let y = 0; y < dh; y++) {
    const srcY = Math.min(src.height - 1, Math.max(0, sy + Math.floor(((y + 0.5) * sh) / dh)));
    for (let x = 0; x < dw; x++) {
      const srcX = Math.min(src.width - 1, Math.max(0, sx + Math.floor(((x + 0.5) * sw) / dw)));
      const sIdx = (srcY * src.width + srcX) * 4;
      const dIdx = (y * dw + x) * 4;
      out[dIdx] = src.data[sIdx];
      out[dIdx + 1] = src.data[sIdx + 1];
      out[dIdx + 2] = src.data[sIdx + 2];
      out[dIdx + 3] = src.data[sIdx + 3];
    }
  }
  return { width: dw, height: dh, data: out };
}

/**
 * Premultiplied-alpha bilinear resize for halo-free smooth transparency scaling.
 */
function resizeBilinearPremul(src: RgbaImage, dw: number, dh: number): RgbaImage {
  const out = new Uint8ClampedArray(dw * dh * 4);
  const { width: sw, height: sh, data: sd } = src;
  const xRatio = sw / dw;
  const yRatio = sh / dh;

  for (let y = 0; y < dh; y++) {
    const syf = (y + 0.5) * yRatio - 0.5;
    const y0 = Math.max(0, Math.min(sh - 1, Math.floor(syf)));
    const y1 = Math.max(0, Math.min(sh - 1, y0 + 1));
    const fy = Math.max(0, Math.min(1, syf - y0));

    for (let x = 0; x < dw; x++) {
      const sxf = (x + 0.5) * xRatio - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(sxf)));
      const x1 = Math.max(0, Math.min(sw - 1, x0 + 1));
      const fx = Math.max(0, Math.min(1, sxf - x0));

      const i00 = (y0 * sw + x0) * 4;
      const i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4;
      const i11 = (y1 * sw + x1) * 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const a00 = sd[i00 + 3] / 255;
      const a10 = sd[i10 + 3] / 255;
      const a01 = sd[i01 + 3] / 255;
      const a11 = sd[i11 + 3] / 255;

      const alpha = a00 * w00 + a10 * w10 + a01 * w01 + a11 * w11;
      const dIdx = (y * dw + x) * 4;

      if (alpha <= 0.0005) {
        out[dIdx] = 0;
        out[dIdx + 1] = 0;
        out[dIdx + 2] = 0;
        out[dIdx + 3] = 0;
        continue;
      }

      const pr =
        sd[i00] * a00 * w00 +
        sd[i10] * a10 * w10 +
        sd[i01] * a01 * w01 +
        sd[i11] * a11 * w11;
      const pg =
        sd[i00 + 1] * a00 * w00 +
        sd[i10 + 1] * a10 * w10 +
        sd[i01 + 1] * a01 * w01 +
        sd[i11 + 1] * a11 * w11;
      const pb =
        sd[i00 + 2] * a00 * w00 +
        sd[i10 + 2] * a10 * w10 +
        sd[i01 + 2] * a01 * w01 +
        sd[i11 + 2] * a11 * w11;

      out[dIdx] = Math.round(clampNumber(pr / alpha, 0, 255));
      out[dIdx + 1] = Math.round(clampNumber(pg / alpha, 0, 255));
      out[dIdx + 2] = Math.round(clampNumber(pb / alpha, 0, 255));
      out[dIdx + 3] = Math.round(clampNumber(alpha * 255, 0, 255));
    }
  }

  return { width: dw, height: dh, data: out };
}

function cropRgba(src: RgbaImage, sx: number, sy: number, sw: number, sh: number): RgbaImage {
  if (sx === 0 && sy === 0 && sw === src.width && sh === src.height) {
    return src;
  }
  const out = new Uint8ClampedArray(sw * sh * 4);
  for (let y = 0; y < sh; y++) {
    const srcOffset = ((sy + y) * src.width + sx) * 4;
    const dstOffset = y * sw * 4;
    out.set(src.data.subarray(srcOffset, srcOffset + sw * 4), dstOffset);
  }
  return { width: sw, height: sh, data: out };
}

export function resizeRgba(
  src: RgbaImage,
  targetSize: number,
  fitMode: FitMode,
  paddingPct: number,
  scaleMode: ScaleMode,
  extraInsetPx = 0,
): { image: RgbaImage; placement: PlacementRect } {
  const safeTarget = Math.max(1, Math.round(targetSize));
  const placement = computePlacementRect(
    src.width,
    src.height,
    safeTarget,
    fitMode,
    paddingPct,
    extraInsetPx,
  );

  let sprite: RgbaImage;
  if (scaleMode === 'pixel') {
    sprite = sampleCropNearest(
      src,
      placement.sx,
      placement.sy,
      placement.sw,
      placement.sh,
      placement.dw,
      placement.dh,
    );
  } else {
    let working = cropRgba(src, placement.sx, placement.sy, placement.sw, placement.sh);
    const steps = computeStepHalvingSizes(working.width, working.height, placement.dw, placement.dh);
    for (const step of steps) {
      working = resizeBilinearPremul(working, step.width, step.height);
    }
    sprite = resizeBilinearPremul(working, placement.dw, placement.dh);
  }

  const canvasData = new Uint8ClampedArray(safeTarget * safeTarget * 4);
  for (let y = 0; y < sprite.height; y++) {
    const dstY = placement.dy + y;
    if (dstY < 0 || dstY >= safeTarget) continue;
    const srcOffset = y * sprite.width * 4;
    const dstOffset = (dstY * safeTarget + placement.dx) * 4;
    canvasData.set(sprite.data.subarray(srcOffset, srcOffset + sprite.width * 4), dstOffset);
  }

  return {
    image: { width: safeTarget, height: safeTarget, data: canvasData },
    placement,
  };
}

/**
 * Adds a smooth circular sticker outline at target scale behind non-transparent pixels.
 */
export function applyOutline(img: RgbaImage, radiusPx: number, colorHex: string): RgbaImage {
  const { width, height, data } = img;
  const r = clampNumber(radiusPx, MIN_OUTLINE_PX, MAX_OUTLINE_PX);
  const ceilR = Math.ceil(r + 1);
  const rgb = hexToRgb(colorHex);
  const out = new Uint8ClampedArray(data.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const sa = data[idx + 3] / 255;

      // Fast path for fully opaque interior pixels
      if (sa >= 0.995) {
        out[idx] = data[idx];
        out[idx + 1] = data[idx + 1];
        out[idx + 2] = data[idx + 2];
        out[idx + 3] = data[idx + 3];
        continue;
      }

      let bestOutlineAlpha = 0;
      const yMin = Math.max(0, y - ceilR);
      const yMax = Math.min(height - 1, y + ceilR);
      const xMin = Math.max(0, x - ceilR);
      const xMax = Math.min(width - 1, x + ceilR);

      for (let ny = yMin; ny <= yMax; ny++) {
        const dy = ny - y;
        for (let nx = xMin; nx <= xMax; nx++) {
          const nIdx = (ny * width + nx) * 4;
          const na = data[nIdx + 3];
          if (na < ALPHA_TRIM_THRESHOLD) continue;
          const dx = nx - x;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist <= r + 1) {
            const edgeFactor = clampNumber(r + 1 - dist, 0, 1);
            const candidate = (na / 255) * edgeFactor;
            if (candidate > bestOutlineAlpha) {
              bestOutlineAlpha = candidate;
            }
          }
        }
      }

      if (bestOutlineAlpha <= 0 && sa <= 0) continue;

      // Alpha-composite source OVER outline
      const outA = sa + bestOutlineAlpha * (1 - sa);
      if (outA <= 0.0005) continue;

      const sr = data[idx];
      const sg = data[idx + 1];
      const sb = data[idx + 2];
      const outR = (sr * sa + rgb.r * bestOutlineAlpha * (1 - sa)) / outA;
      const outG = (sg * sa + rgb.g * bestOutlineAlpha * (1 - sa)) / outA;
      const outB = (sb * sa + rgb.b * bestOutlineAlpha * (1 - sa)) / outA;

      out[idx] = Math.round(clampNumber(outR, 0, 255));
      out[idx + 1] = Math.round(clampNumber(outG, 0, 255));
      out[idx + 2] = Math.round(clampNumber(outB, 0, 255));
      out[idx + 3] = Math.round(clampNumber(outA * 255, 0, 255));
    }
  }

  return { width, height, data: out };
}

/**
 * Post-resize 3x3 unsharp mask preserving alpha channel strictly unchanged.
 */
export function applyUnsharpMask(img: RgbaImage, amountPct: number): RgbaImage {
  const pct = clampNumber(amountPct, MIN_SHARPEN_AMOUNT, MAX_SHARPEN_AMOUNT);
  if (pct <= 0) return cloneRgbaImage(img);

  const { width, height, data } = img;
  const out = new Uint8ClampedArray(data);
  const strength = (pct / 100) * 1.1;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      if (data[idx + 3] < ALPHA_TRIM_THRESHOLD) continue;

      let blurR = 0;
      let blurG = 0;
      let blurB = 0;
      let wSum = 0;

      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const nIdx = ((y + ky) * width + (x + kx)) * 4;
          const na = data[nIdx + 3] / 255;
          if (na <= 0.05) continue;
          const kernelW = ky === 0 && kx === 0 ? 4 : ky === 0 || kx === 0 ? 2 : 1;
          const w = kernelW * na;
          blurR += data[nIdx] * w;
          blurG += data[nIdx + 1] * w;
          blurB += data[nIdx + 2] * w;
          wSum += w;
        }
      }

      if (wSum <= 0.001) continue;
      blurR /= wSum;
      blurG /= wSum;
      blurB /= wSum;

      out[idx] = Math.round(clampNumber(data[idx] + strength * (data[idx] - blurR), 0, 255));
      out[idx + 1] = Math.round(
        clampNumber(data[idx + 1] + strength * (data[idx + 1] - blurG), 0, 255),
      );
      out[idx + 2] = Math.round(
        clampNumber(data[idx + 2] + strength * (data[idx + 2] - blurB), 0, 255),
      );
    }
  }

  return { width, height, data: out };
}

export function processEmoteForSize(
  preparedSource: RgbaImage,
  targetSize: number,
  options: ProcessingOptions,
): { image: RgbaImage; placement: PlacementRect } {
  const extraInsetPx =
    options.outlineEnabled && options.outlinePx > 0
      ? Math.min(Math.floor((targetSize - 4) / 4), Math.round(options.outlinePx))
      : 0;

  let { image, placement } = resizeRgba(
    preparedSource,
    targetSize,
    options.fitMode,
    options.paddingPct,
    options.scaleMode,
    extraInsetPx,
  );

  if (options.sharpenEnabled && options.sharpenAmount > 0 && targetSize <= 128) {
    image = applyUnsharpMask(image, options.sharpenAmount);
  }

  if (options.outlineEnabled && options.outlinePx > 0) {
    image = applyOutline(image, options.outlinePx, options.outlineColor);
  }

  return { image, placement };
}

// ---------- Pure TS IEEE 802.3 CRC32 + STORE ZIP writer ----------

const CRC32_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

const utf8Encoder = new TextEncoder();

/**
 * Builds a valid ZIP 2.0 archive using STORE (compression method 0), ideal for already-compressed PNGs.
 * Zero external dependencies and deterministic DOS timestamps.
 */
export function buildStoredZip(entries: readonly ZipEntry[]): Uint8Array {
  const encodedNames = entries.map((entry) => utf8Encoder.encode(entry.name));
  const checksums = entries.map((entry) => crc32(entry.data));

  let localTotal = 0;
  let centralTotal = 0;
  for (let i = 0; i < entries.length; i++) {
    const nameLen = encodedNames[i].length;
    const dataLen = entries[i].data.length;
    localTotal += 30 + nameLen + dataLen;
    centralTotal += 46 + nameLen;
  }

  const endRecordSize = 22;
  const output = new Uint8Array(localTotal + centralTotal + endRecordSize);
  const view = new DataView(output.buffer);

  // Deterministic DOS date/time: 2026-01-01 00:00:00
  const dosTime = 0x0000;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;

  const localOffsets: number[] = [];
  let offset = 0;

  for (let i = 0; i < entries.length; i++) {
    const nameBytes = encodedNames[i];
    const data = entries[i].data;
    const crc = checksums[i];
    localOffsets.push(offset);

    view.setUint32(offset, 0x04034b50, true); // Local file header signature
    view.setUint16(offset + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(offset + 6, 0x0800, true); // General purpose flag (UTF-8)
    view.setUint16(offset + 8, 0, true); // Compression method: STORE
    view.setUint16(offset + 10, dosTime, true);
    view.setUint16(offset + 12, dosDate, true);
    view.setUint32(offset + 14, crc, true);
    view.setUint32(offset + 18, data.length, true); // Compressed size
    view.setUint32(offset + 22, data.length, true); // Uncompressed size
    view.setUint16(offset + 26, nameBytes.length, true);
    view.setUint16(offset + 28, 0, true); // Extra field length
    offset += 30;

    output.set(nameBytes, offset);
    offset += nameBytes.length;

    output.set(data, offset);
    offset += data.length;
  }

  const centralStart = offset;
  for (let i = 0; i < entries.length; i++) {
    const nameBytes = encodedNames[i];
    const data = entries[i].data;
    const crc = checksums[i];

    view.setUint32(offset, 0x02014b50, true); // Central directory header signature
    view.setUint16(offset + 4, 20, true); // Version made by
    view.setUint16(offset + 6, 20, true); // Version needed
    view.setUint16(offset + 8, 0x0800, true); // UTF-8 flag
    view.setUint16(offset + 10, 0, true); // STORE
    view.setUint16(offset + 12, dosTime, true);
    view.setUint16(offset + 14, dosDate, true);
    view.setUint32(offset + 16, crc, true);
    view.setUint32(offset + 20, data.length, true);
    view.setUint32(offset + 24, data.length, true);
    view.setUint16(offset + 28, nameBytes.length, true);
    view.setUint16(offset + 30, 0, true); // Extra field len
    view.setUint16(offset + 32, 0, true); // Comment len
    view.setUint16(offset + 34, 0, true); // Disk number
    view.setUint16(offset + 36, 0, true); // Internal file attrs
    view.setUint32(offset + 38, 0, true); // External file attrs
    view.setUint32(offset + 42, localOffsets[i], true); // Relative offset
    offset += 46;

    output.set(nameBytes, offset);
    offset += nameBytes.length;
  }

  const centralSize = offset - centralStart;
  view.setUint32(offset, 0x06054b50, true); // End of central directory signature
  view.setUint16(offset + 4, 0, true); // Disk number
  view.setUint16(offset + 6, 0, true); // Start disk
  view.setUint16(offset + 8, entries.length, true); // Entries on disk
  view.setUint16(offset + 10, entries.length, true); // Total entries
  view.setUint32(offset + 12, centralSize, true);
  view.setUint32(offset + 16, centralStart, true);
  view.setUint16(offset + 20, 0, true); // Comment length

  return output;
}
