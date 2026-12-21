export type AspectPresetId = '9:16' | '4:5' | '1:1' | '2:3' | '16:9';
export type ResolutionTierId = 'high' | 'hd' | 'compact';
export type FramingMode = 'crop' | 'blur-stack' | 'letterbox';
export type LetterboxStyle = 'solid' | 'gradient';
export type SafeZonePlatform = 'none' | 'tiktok' | 'reels' | 'shorts';

export type AspectPreset = {
  id: AspectPresetId;
  ratio: number;
  widthRatio: number;
  heightRatio: number;
  baseWidth: number;
  baseHeight: number;
  platformHintKey: string;
};

export type ResolutionTier = {
  id: ResolutionTierId;
  shortEdge: number;
};

export type PixelRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type Dimensions = {
  width: number;
  height: number;
};

export type CropComputation = {
  rect: PixelRect;
  sourceArea: number;
  cropArea: number;
  areaKeptFraction: number;
  areaCroppedFraction: number;
  effectiveZoom: number;
  scaleToOutput: number;
  isUpscaled: boolean;
};

export type BlurStackLayout = {
  foreground: PixelRect;
  background: PixelRect;
  topBarPx: number;
  bottomBarPx: number;
  leftBarPx: number;
  rightBarPx: number;
  appliedOffsetY: number;
  wasClamped: boolean;
};

export type LetterboxLayout = {
  foreground: PixelRect;
  topBarPx: number;
  bottomBarPx: number;
  leftBarPx: number;
  rightBarPx: number;
  appliedOffsetY: number;
  wasClamped: boolean;
};

export type SafeZoneRects = {
  platform: Exclude<SafeZonePlatform, 'none'>;
  top: PixelRect;
  bottom: PixelRect;
  rightRail: PixelRect;
};

export type SafeZoneOverlap = {
  top: boolean;
  bottom: boolean;
  rightRail: boolean;
  any: boolean;
};

export type AspectShift = {
  sourceRatio: number;
  targetRatio: number;
  sourceLabel: string;
  targetLabel: string;
  orientationChange: 'landscape-to-portrait' | 'portrait-to-landscape' | 'same-orientation';
  ratioFactor: number;
};

export type FfmpegCommandParams = {
  inputFilename: string;
  outputFilename?: string;
  mode: FramingMode;
  presetId: AspectPresetId;
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  cropRect: PixelRect;
  foregroundRect: PixelRect;
  blurRadius: number;
  bgBrightness: number;
  letterboxStyle: LetterboxStyle;
  letterboxColor: string;
  letterboxColorEnd?: string;
};

export type DemoSceneState = {
  progress: number;
  speakerX: number;
  speakerBobY: number;
  pulsePhase: number;
  waveOffset: number;
  timeLabel: string;
};

export const BOUNDS = {
  maxFileBytes: 500 * 1024 * 1024,
  minDimension: 16,
  maxDimension: 7680,
  panMin: 0,
  panMax: 1,
  zoomMin: 1,
  zoomMax: 2.5,
  zoomStep: 0.05,
  blurMin: 0,
  blurMax: 60,
  bgZoomMin: 1.05,
  bgZoomMax: 1.6,
  bgBrightnessMin: 0.3,
  bgBrightnessMax: 1.2,
  offsetYMin: -0.35,
  offsetYMax: 0.35,
  demoDurationSec: 8,
  demoWidth: 1280,
  demoHeight: 720,
} as const;

export const ACCEPTED_VIDEO_EXTENSIONS: readonly string[] = ['.mp4', '.mov', '.webm', '.m4v'];
export const ACCEPTED_VIDEO_MIME_PREFIXES: readonly string[] = [
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-m4v',
];

export const ASPECT_PRESETS: readonly AspectPreset[] = [
  {
    id: '9:16',
    ratio: 9 / 16,
    widthRatio: 9,
    heightRatio: 16,
    baseWidth: 1080,
    baseHeight: 1920,
    platformHintKey: 'preset916Hint',
  },
  {
    id: '4:5',
    ratio: 4 / 5,
    widthRatio: 4,
    heightRatio: 5,
    baseWidth: 1080,
    baseHeight: 1350,
    platformHintKey: 'preset45Hint',
  },
  {
    id: '1:1',
    ratio: 1,
    widthRatio: 1,
    heightRatio: 1,
    baseWidth: 1080,
    baseHeight: 1080,
    platformHintKey: 'preset11Hint',
  },
  {
    id: '2:3',
    ratio: 2 / 3,
    widthRatio: 2,
    heightRatio: 3,
    baseWidth: 1000,
    baseHeight: 1500,
    platformHintKey: 'preset23Hint',
  },
  {
    id: '16:9',
    ratio: 16 / 9,
    widthRatio: 16,
    heightRatio: 9,
    baseWidth: 1920,
    baseHeight: 1080,
    platformHintKey: 'preset169Hint',
  },
];

export const RESOLUTION_TIERS: readonly ResolutionTier[] = [
  { id: 'high', shortEdge: 1080 },
  { id: 'hd', shortEdge: 720 },
  { id: 'compact', shortEdge: 540 },
];

export const FRAMING_MODES: readonly FramingMode[] = ['crop', 'blur-stack', 'letterbox'];
export const SAFE_ZONE_PLATFORMS: readonly SafeZonePlatform[] = ['none', 'tiktok', 'reels', 'shorts'];

const SAFE_ZONE_RATIOS: Record<
  Exclude<SafeZonePlatform, 'none'>,
  { topH: number; bottomH: number; rightW: number; rightTop: number; rightBottom: number }
> = {
  tiktok: { topH: 0.1, bottomH: 0.24, rightW: 0.15, rightTop: 0.32, rightBottom: 0.76 },
  reels: { topH: 0.12, bottomH: 0.22, rightW: 0.14, rightTop: 0.38, rightBottom: 0.78 },
  shorts: { topH: 0.1, bottomH: 0.2, rightW: 0.14, rightTop: 0.36, rightBottom: 0.8 },
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/** Rounds to nearest even integer (H.264 / yuv420p safe). */
export function toEven(value: number, min = 2): number {
  if (!Number.isFinite(value)) return min;
  const rounded = Math.round(value / 2) * 2;
  return Math.max(min, rounded);
}

/** Floors to even integer (never exceeds upper bound). */
export function floorEven(value: number, min = 0): number {
  if (!Number.isFinite(value)) return min;
  const floored = Math.floor(value / 2) * 2;
  return Math.max(min, floored);
}

export function getAspectPreset(id: AspectPresetId): AspectPreset {
  return ASPECT_PRESETS.find((p) => p.id === id) ?? ASPECT_PRESETS[0];
}

export function getResolutionTier(id: ResolutionTierId): ResolutionTier {
  return RESOLUTION_TIERS.find((t) => t.id === id) ?? RESOLUTION_TIERS[0];
}

export function computeOutputDimensions(
  presetId: AspectPresetId,
  tierId: ResolutionTierId,
): Dimensions {
  const preset = getAspectPreset(presetId);
  if (tierId === 'high') {
    return {
      width: toEven(preset.baseWidth),
      height: toEven(preset.baseHeight),
    };
  }
  const tier = getResolutionTier(tierId);
  const shortEdge = tier.shortEdge;
  if (preset.widthRatio <= preset.heightRatio) {
    const width = toEven(shortEdge);
    const height = toEven((width * preset.heightRatio) / preset.widthRatio);
    return { width, height };
  }
  const height = toEven(shortEdge);
  const width = toEven((height * preset.widthRatio) / preset.heightRatio);
  return { width, height };
}

export function validateSourceDimensions(width: number, height: number): boolean {
  return (
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width >= BOUNDS.minDimension &&
    height >= BOUNDS.minDimension &&
    width <= BOUNDS.maxDimension &&
    height <= BOUNDS.maxDimension
  );
}

export function isAcceptedVideoFile(fileName: string, mimeType: string): boolean {
  const lowerMime = mimeType.toLowerCase().trim();
  if (lowerMime && ACCEPTED_VIDEO_MIME_PREFIXES.some((prefix) => lowerMime.startsWith(prefix))) {
    return true;
  }
  const lowerName = fileName.toLowerCase().trim();
  return ACCEPTED_VIDEO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
}

export function normalizeHexColor(input: string, fallback = '#0f172a'): string {
  const trimmed = input.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

export function isValidHexColor(input: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(input.trim());
}

/**
 * Computes exact even H.264-safe crop rectangle in source pixels.
 * All coordinates and dimensions are guaranteed non-negative even integers within source bounds.
 */
export function computeCropRect(params: {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  panX: number;
  panY: number;
  zoom: number;
}): CropComputation {
  const srcW = Math.max(2, floorEven(params.sourceWidth, 2));
  const srcH = Math.max(2, floorEven(params.sourceHeight, 2));
  const tgtW = Math.max(2, toEven(params.targetWidth, 2));
  const tgtH = Math.max(2, toEven(params.targetHeight, 2));
  const panX = clamp(params.panX, BOUNDS.panMin, BOUNDS.panMax);
  const panY = clamp(params.panY, BOUNDS.panMin, BOUNDS.panMax);
  const zoom = clamp(params.zoom, BOUNDS.zoomMin, BOUNDS.zoomMax);

  const srcRatio = srcW / srcH;
  const tgtRatio = tgtW / tgtH;

  let baseCropW: number;
  let baseCropH: number;
  if (srcRatio > tgtRatio) {
    baseCropH = srcH;
    baseCropW = srcH * tgtRatio;
  } else {
    baseCropW = srcW;
    baseCropH = srcW / tgtRatio;
  }

  const rawW = baseCropW / zoom;
  const rawH = baseCropH / zoom;

  let w = Math.min(srcW, toEven(rawW, 2));
  let h = Math.min(srcH, toEven(rawH, 2));
  if (w > srcW) w = srcW;
  if (h > srcH) h = srcH;

  const maxX = Math.max(0, srcW - w);
  const maxY = Math.max(0, srcH - h);

  const x = Math.min(maxX, floorEven(maxX * panX, 0));
  const y = Math.min(maxY, floorEven(maxY * panY, 0));

  const sourceArea = srcW * srcH;
  const cropArea = w * h;
  const areaKeptFraction = sourceArea > 0 ? clamp(cropArea / sourceArea, 0, 1) : 1;
  const scaleToOutput = w > 0 ? tgtW / w : 1;

  return {
    rect: { x, y, w, h },
    sourceArea,
    cropArea,
    areaKeptFraction,
    areaCroppedFraction: clamp(1 - areaKeptFraction, 0, 1),
    effectiveZoom: baseCropW > 0 ? baseCropW / w : zoom,
    scaleToOutput,
    isUpscaled: tgtW > w || tgtH > h,
  };
}

/**
 * Computes fit-inside foreground geometry with clamped vertical offset.
 */
export function computeLetterboxLayout(params: {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  fgOffsetY?: number;
}): LetterboxLayout {
  const srcW = Math.max(2, params.sourceWidth);
  const srcH = Math.max(2, params.sourceHeight);
  const tgtW = Math.max(2, toEven(params.targetWidth, 2));
  const tgtH = Math.max(2, toEven(params.targetHeight, 2));
  const offsetRatio = clamp(params.fgOffsetY ?? 0, BOUNDS.offsetYMin, BOUNDS.offsetYMax);

  const srcRatio = srcW / srcH;
  const tgtRatio = tgtW / tgtH;

  let fgW: number;
  let fgH: number;
  if (srcRatio >= tgtRatio) {
    fgW = tgtW;
    fgH = Math.min(tgtH, toEven(tgtW / srcRatio, 2));
  } else {
    fgH = tgtH;
    fgW = Math.min(tgtW, toEven(tgtH * srcRatio, 2));
  }

  const fgX = floorEven((tgtW - fgW) / 2, 0);
  const centeredY = (tgtH - fgH) / 2;
  const maxY = Math.max(0, tgtH - fgH);
  const requestedY = centeredY + offsetRatio * tgtH;
  const clampedRawY = clamp(requestedY, 0, maxY);
  const fgY = Math.min(maxY, floorEven(clampedRawY, 0));
  const wasClamped = Math.abs(requestedY - clampedRawY) > 1;

  return {
    foreground: { x: fgX, y: fgY, w: fgW, h: fgH },
    topBarPx: fgY,
    bottomBarPx: Math.max(0, tgtH - (fgY + fgH)),
    leftBarPx: fgX,
    rightBarPx: Math.max(0, tgtW - (fgX + fgW)),
    appliedOffsetY: fgY - floorEven(centeredY, 0),
    wasClamped,
  };
}

/**
 * Computes blurred-background-stack geometry: full source video fitted in center
 * over a cover-scaled, zoomed background copy that eliminates Gaussian blur edge halos.
 */
export function computeBlurStackLayout(params: {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  fgOffsetY?: number;
  bgZoom?: number;
}): BlurStackLayout {
  const fit = computeLetterboxLayout(params);
  const srcW = Math.max(2, params.sourceWidth);
  const srcH = Math.max(2, params.sourceHeight);
  const tgtW = Math.max(2, toEven(params.targetWidth, 2));
  const tgtH = Math.max(2, toEven(params.targetHeight, 2));
  const bgZoom = clamp(params.bgZoom ?? 1.15, BOUNDS.bgZoomMin, BOUNDS.bgZoomMax);

  const srcRatio = srcW / srcH;
  const tgtRatio = tgtW / tgtH;

  let coverW: number;
  let coverH: number;
  if (srcRatio > tgtRatio) {
    coverH = tgtH;
    coverW = tgtH * srcRatio;
  } else {
    coverW = tgtW;
    coverH = tgtW / srcRatio;
  }

  const bgW = toEven(coverW * bgZoom, tgtW);
  const bgH = toEven(coverH * bgZoom, tgtH);
  const bgX = Math.round((tgtW - bgW) / 2);
  const bgY = Math.round((tgtH - bgH) / 2);

  return {
    ...fit,
    background: { x: bgX, y: bgY, w: bgW, h: bgH },
  };
}

export function computeSafeZoneRects(
  platform: SafeZonePlatform,
  targetWidth: number,
  targetHeight: number,
): SafeZoneRects | null {
  if (platform === 'none') return null;
  const cfg = SAFE_ZONE_RATIOS[platform];
  const topH = Math.round(targetHeight * cfg.topH);
  const bottomH = Math.round(targetHeight * cfg.bottomH);
  const rightW = Math.round(targetWidth * cfg.rightW);
  const railY = Math.round(targetHeight * cfg.rightTop);
  const railBottom = Math.round(targetHeight * cfg.rightBottom);

  return {
    platform,
    top: { x: 0, y: 0, w: targetWidth, h: topH },
    bottom: { x: 0, y: targetHeight - bottomH, w: targetWidth, h: bottomH },
    rightRail: {
      x: targetWidth - rightW,
      y: railY,
      w: rightW,
      h: Math.max(0, railBottom - railY),
    },
  };
}

function rectsOverlap(a: PixelRect, b: PixelRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function computeSafeZoneOverlap(
  foreground: PixelRect,
  zones: SafeZoneRects | null,
): SafeZoneOverlap {
  if (!zones) return { top: false, bottom: false, rightRail: false, any: false };
  const top = rectsOverlap(foreground, zones.top);
  const bottom = rectsOverlap(foreground, zones.bottom);
  const rightRail = rectsOverlap(foreground, zones.rightRail);
  return { top, bottom, rightRail, any: top || bottom || rightRail };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function formatRatioLabel(width: number, height: number): string {
  if (width <= 0 || height <= 0) return '—';
  const ratio = width / height;
  const known: readonly [string, number][] = [
    ['9:16', 9 / 16],
    ['16:9', 16 / 9],
    ['4:5', 4 / 5],
    ['5:4', 5 / 4],
    ['4:3', 4 / 3],
    ['3:4', 3 / 4],
    ['2:3', 2 / 3],
    ['3:2', 3 / 2],
    ['1:1', 1],
    ['21:9', 21 / 9],
  ];
  for (const [label, target] of known) {
    if (Math.abs(ratio - target) < 0.025) return label;
  }
  const d = gcd(width, height);
  const rw = Math.round(width / d);
  const rh = Math.round(height / d);
  if (rw <= 32 && rh <= 32) return `${rw}:${rh}`;
  return `${ratio.toFixed(2)}:1`;
}

export function computeAspectShift(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): AspectShift {
  const sourceRatio = sourceHeight > 0 ? sourceWidth / sourceHeight : 1;
  const targetRatio = targetHeight > 0 ? targetWidth / targetHeight : 1;
  const srcOrient = sourceRatio > 1.02 ? 'L' : sourceRatio < 0.98 ? 'P' : 'S';
  const tgtOrient = targetRatio > 1.02 ? 'L' : targetRatio < 0.98 ? 'P' : 'S';
  let orientationChange: AspectShift['orientationChange'] = 'same-orientation';
  if (srcOrient === 'L' && tgtOrient === 'P') orientationChange = 'landscape-to-portrait';
  else if (srcOrient === 'P' && tgtOrient === 'L') orientationChange = 'portrait-to-landscape';

  const ratioFactor =
    sourceRatio > 0 && targetRatio > 0
      ? Math.max(sourceRatio / targetRatio, targetRatio / sourceRatio)
      : 1;

  return {
    sourceRatio,
    targetRatio,
    sourceLabel: formatRatioLabel(sourceWidth, sourceHeight),
    targetLabel: formatRatioLabel(targetWidth, targetHeight),
    orientationChange,
    ratioFactor,
  };
}

/**
 * Updates normalized pan [0..1] based on pointer drag delta over the displayed source frame.
 */
export function computeDragPan(params: {
  startPanX: number;
  startPanY: number;
  deltaPxX: number;
  deltaPxY: number;
  displayWidth: number;
  displayHeight: number;
  cropRect: PixelRect;
  sourceWidth: number;
  sourceHeight: number;
}): { panX: number; panY: number } {
  const slackX = params.sourceWidth - params.cropRect.w;
  const slackY = params.sourceHeight - params.cropRect.h;

  let panX = params.startPanX;
  let panY = params.startPanY;

  if (slackX > 0 && params.displayWidth > 0) {
    const srcDeltaX = (params.deltaPxX / params.displayWidth) * params.sourceWidth;
    panX = clamp(params.startPanX + srcDeltaX / slackX, 0, 1);
  }
  if (slackY > 0 && params.displayHeight > 0) {
    const srcDeltaY = (params.deltaPxY / params.displayHeight) * params.sourceHeight;
    panY = clamp(params.startPanY + srcDeltaY / slackY, 0, 1);
  }
  return { panX, panY };
}

export function sanitizeFilenameStem(name: string, fallback = 'video'): string {
  const withoutExt = name.replace(/\.[^.]+$/, '');
  const cleaned = withoutExt
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

export function sanitizeCliFilename(name: string, fallback = 'input.mp4'): string {
  const cleaned = name.replace(/["'`$\\;\n\r\t|&<>]+/g, '').trim();
  return cleaned || fallback;
}

export function buildOutputFilename(
  sourceName: string,
  presetId: AspectPresetId,
  mode: FramingMode,
  ext: string,
): string {
  const stem = sanitizeFilenameStem(sourceName, 'clip');
  const ratioSlug = presetId.replace(':', 'x');
  const modeSuffix = mode === 'crop' ? '' : mode === 'blur-stack' ? '-blur' : '-letterbox';
  const cleanExt = ext.replace(/^\./, '').toLowerCase() || 'webm';
  return `${stem}-${ratioSlug}${modeSuffix}.${cleanExt}`;
}

export function buildFfmpegCommand(params: FfmpegCommandParams): string {
  const safeIn = sanitizeCliFilename(params.inputFilename, 'input.mp4');
  const safeOut = sanitizeCliFilename(
    params.outputFilename ?? buildOutputFilename(safeIn, params.presetId, params.mode, 'mp4'),
    'output-9x16.mp4',
  );
  const tgtW = toEven(params.targetWidth);
  const tgtH = toEven(params.targetHeight);

  if (params.mode === 'crop') {
    const { x, y, w, h } = params.cropRect;
    const vf = `crop=${w}:${h}:${x}:${y},scale=${tgtW}:${tgtH}:flags=lanczos,setsar=1`;
    return `ffmpeg -i "${safeIn}" -vf "${vf}" -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "${safeOut}"`;
  }

  if (params.mode === 'blur-stack') {
    const fg = params.foregroundRect;
    const blur = Math.round(clamp(params.blurRadius, BOUNDS.blurMin, BOUNDS.blurMax));
    const eqBrightness = clamp(params.bgBrightness - 1, -0.7, 0.2).toFixed(2);
    const lumaRadius = Math.max(1, Math.min(40, blur));
    const filterComplex =
      blur > 0
        ? `[0:v]split=2[bg][fg];[bg]scale=${tgtW}:${tgtH}:force_original_aspect_ratio=increase,crop=${tgtW}:${tgtH},boxblur=luma_radius=${lumaRadius}:luma_power=2,eq=brightness=${eqBrightness}[bgout];[fg]scale=${fg.w}:${fg.h}:flags=lanczos[fgout];[bgout][fgout]overlay=${fg.x}:${fg.y},setsar=1`
        : `[0:v]split=2[bg][fg];[bg]scale=${tgtW}:${tgtH}:force_original_aspect_ratio=increase,crop=${tgtW}:${tgtH},eq=brightness=${eqBrightness}[bgout];[fg]scale=${fg.w}:${fg.h}:flags=lanczos[fgout];[bgout][fgout]overlay=${fg.x}:${fg.y},setsar=1`;
    return `ffmpeg -i "${safeIn}" -filter_complex "${filterComplex}" -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "${safeOut}"`;
  }

  const fg = params.foregroundRect;
  const color = normalizeHexColor(params.letterboxColor, '#0f172a');
  if (params.letterboxStyle === 'gradient' && params.letterboxColorEnd) {
    const colorB = normalizeHexColor(params.letterboxColorEnd, '#1e293b');
    const c1 = color.slice(1);
    const c2 = colorB.slice(1);
    const r1 = parseInt(c1.slice(0, 2), 16);
    const g1 = parseInt(c1.slice(2, 4), 16);
    const b1 = parseInt(c1.slice(4, 6), 16);
    const r2 = parseInt(c2.slice(0, 2), 16);
    const g2 = parseInt(c2.slice(2, 4), 16);
    const b2 = parseInt(c2.slice(4, 6), 16);
    const filterComplex =
      `color=c=${color}:s=${tgtW}x${tgtH}:r=30,format=rgb24,` +
      `geq=r='${r1}+(${r2 - r1})*Y/H':g='${g1}+(${g2 - g1})*Y/H':b='${b1}+(${b2 - b1})*Y/H'[bg];` +
      `[0:v]scale=${fg.w}:${fg.h}:flags=lanczos[fg];` +
      `[bg][fg]overlay=${fg.x}:${fg.y}:shortest=1,setsar=1,format=yuv420p`;
    return `ffmpeg -i "${safeIn}" -filter_complex "${filterComplex}" -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "${safeOut}"`;
  }

  const vf = `scale=${fg.w}:${fg.h}:flags=lanczos,pad=${tgtW}:${tgtH}:${fg.x}:${fg.y}:color=${color},setsar=1`;
  return `ffmpeg -i "${safeIn}" -vf "${vf}" -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "${safeOut}"`;
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function computeDemoSceneState(timeSec: number, durationSec = BOUNDS.demoDurationSec): DemoSceneState {
  const safeDur = Math.max(1, durationSec);
  const wrapped = ((timeSec % safeDur) + safeDur) % safeDur;
  const progress = wrapped / safeDur;
  const angle = progress * Math.PI * 2;
  const speakerX = 0.5 + Math.sin(angle) * 0.22;
  const speakerBobY = Math.sin(angle * 2) * 6;
  const pulsePhase = 0.5 + 0.5 * Math.sin(angle * 3);
  return {
    progress,
    speakerX,
    speakerBobY,
    pulsePhase,
    waveOffset: angle * 2,
    timeLabel: formatTimecode(wrapped),
  };
}
