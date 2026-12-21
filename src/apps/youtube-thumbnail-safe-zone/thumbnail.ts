export const YOUTUBE_IDEAL_WIDTH = 1280;
export const YOUTUBE_IDEAL_HEIGHT = 720;
export const YOUTUBE_MIN_WIDTH = 640;
export const YOUTUBE_MIN_HEIGHT = 360;
export const YOUTUBE_ASPECT_RATIO = 16 / 9;
export const YOUTUBE_ASPECT_WARN_TOLERANCE = 0.015;
export const YOUTUBE_ASPECT_FAIL_TOLERANCE = 0.03;

/** Binary 2 MiB ceiling (2,097,152 bytes) enforced by YouTube uploads. */
export const YOUTUBE_MAX_BYTES = 2 * 1024 * 1024;
/** Decimal 2 MB threshold (2,000,000 bytes) used as an early caution zone. */
export const YOUTUBE_SAFE_BYTES = 2_000_000;

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_TITLE_LENGTH = 100;
export const MAX_CHANNEL_LENGTH = 60;
export const MAX_VIEWS_LENGTH = 48;
export const MAX_DURATION_LENGTH = 12;

export const ANALYSIS_SAMPLE_WIDTH = 320;
export const ANALYSIS_SAMPLE_HEIGHT = 180;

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

export const PREVIEW_CONTEXT_WIDTHS = {
  desktop: 360,
  mobile: 320,
  sidebar: 168,
  tv: 480,
} as const;

export const PREVIEW_CONTEXTS: readonly PreviewContextId[] = [
  'desktop',
  'mobile',
  'sidebar',
  'tv',
];

export type PreviewContextId = keyof typeof PREVIEW_CONTEXT_WIDTHS;
export type PreviewTheme = 'dark' | 'light';
export type ExportFormat = 'image/jpeg' | 'image/png' | 'image/webp';
export type AuditStatus = 'pass' | 'warn' | 'fail';
export type RiskLevel = 'low' | 'moderate' | 'high';
export type ClutterLevel = 'clean' | 'balanced' | 'busy';
export type ContrastLevel = 'low' | 'good' | 'punchy';
export type ActiveSlot = 'a' | 'b';

export type OverlayToggles = {
  timestamp: boolean;
  progressBar: boolean;
  hoverActions: boolean;
  roundedCorners: boolean;
  ruleOfThirds: boolean;
  titleFocus: boolean;
};

export const DEFAULT_OVERLAYS: OverlayToggles = {
  timestamp: true,
  progressBar: true,
  hoverActions: false,
  roundedCorners: true,
  ruleOfThirds: false,
  titleFocus: true,
};

export type NormalizedRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type FileMeta = {
  name: string;
  type: string;
  size: number;
};

export type FileValidationResult =
  | { ok: true }
  | { ok: false; reason: 'empty' | 'too_large' | 'unsupported_type' };

export type DurationInfo = {
  valid: boolean;
  normalized: string;
  totalSeconds: number;
  charCount: number;
  digitCount: number;
  colonCount: number;
  hasHours: boolean;
};

export type TimestampPillGeometry = {
  rect: NormalizedRect;
  pxRect: NormalizedRect;
  widthPx: number;
  heightPx: number;
  marginPx: number;
  charCount: number;
  cardWidthPx: number;
  cardHeightPx: number;
};

export type OverlayGeometry = {
  timestamp: NormalizedRect;
  progressTrack: NormalizedRect;
  progressBar: NormalizedRect;
  watchLater: NormalizedRect;
  addToQueue: NormalizedRect;
  titleFocus: NormalizedRect;
  cornerRadiusFracH: number;
  cornerRadiusPxAt1280: number;
};

export type ImageQualityMetrics = {
  meanLuminance: number;
  luminanceStdDev: number;
  p5Luminance: number;
  p95Luminance: number;
  dynamicRange: number;
  contrastRatio: number;
  contrastLevel: ContrastLevel;
  edgeDensity: number;
  clutterScore: number;
  clutterLevel: ClutterLevel;
  timestampEdgeDensity: number;
  timestampLuminanceSpread: number;
  timestampCollisionRisk: number;
  timestampRiskLevel: RiskLevel;
  hoverZoneEdgeDensity: number;
  qualityScore: number;
};

export type SpecCheckId = 'resolution' | 'aspect' | 'fileSize' | 'duration';

export type SpecCheck = {
  id: SpecCheckId;
  status: AuditStatus;
};

export type ThumbnailAuditReport = {
  width: number;
  height: number;
  sizeBytes: number;
  aspectRatio: number;
  aspectLabel: string;
  aspectDeltaPct: number;
  exactIdealResolution: boolean;
  resolutionStatus: AuditStatus;
  aspectStatus: AuditStatus;
  fileSizeStatus: AuditStatus;
  durationStatus: AuditStatus;
  fileSizeOverLimitBytes: number;
  percentOfLimit: number;
  durationInfo: DurationInfo;
  checks: SpecCheck[];
  quality: ImageQualityMetrics | null;
  overallStatus: AuditStatus;
  readinessScore: number;
};

export type AuditSheetLayout = {
  width: number;
  height: number;
  padding: number;
  headerHeight: number;
  mainPreview: NormalizedRect;
  sidebarPanel: NormalizedRect;
  footerY: number;
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function validateThumbnailFile(meta: FileMeta): FileValidationResult {
  if (meta.size <= 0) {
    return { ok: false, reason: 'empty' };
  }
  if (meta.size > MAX_UPLOAD_BYTES) {
    return { ok: false, reason: 'too_large' };
  }
  const lowerName = meta.name.trim().toLowerCase();
  const hasSupportedExt = ACCEPTED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const normalizedMime = meta.type.trim().toLowerCase();
  const hasSupportedMime = ACCEPTED_IMAGE_MIMES.includes(normalizedMime);

  if (!hasSupportedMime && !hasSupportedExt) {
    return { ok: false, reason: 'unsupported_type' };
  }
  if (normalizedMime && !hasSupportedMime && normalizedMime !== 'application/octet-stream') {
    return { ok: false, reason: 'unsupported_type' };
  }
  return { ok: true };
}

export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const ss = String(s).padStart(2, '0');
  if (h > 0) {
    const mm = String(m).padStart(2, '0');
    return `${h}:${mm}:${ss}`;
  }
  return `${m}:${ss}`;
}

export function parseDurationString(raw: string): DurationInfo {
  const trimmed = raw.trim();
  const invalid: DurationInfo = {
    valid: false,
    normalized: '0:00',
    totalSeconds: 0,
    charCount: 0,
    digitCount: 0,
    colonCount: 0,
    hasHours: false,
  };
  if (!trimmed || trimmed.length > MAX_DURATION_LENGTH) {
    return invalid;
  }

  let totalSeconds = 0;
  if (/^\d+$/.test(trimmed)) {
    totalSeconds = Number(trimmed);
    if (!Number.isSafeInteger(totalSeconds) || totalSeconds < 0 || totalSeconds > 359999) {
      return invalid;
    }
  } else if (/^\d{1,3}:\d{2}$/.test(trimmed)) {
    const [mStr, sStr] = trimmed.split(':');
    const minutes = Number(mStr);
    const seconds = Number(sStr);
    if (seconds >= 60 || minutes > 5999) {
      return invalid;
    }
    totalSeconds = minutes * 60 + seconds;
  } else if (/^\d{1,2}:\d{2}:\d{2}$/.test(trimmed)) {
    const [hStr, mStr, sStr] = trimmed.split(':');
    const hours = Number(hStr);
    const minutes = Number(mStr);
    const seconds = Number(sStr);
    if (hours > 99 || minutes >= 60 || seconds >= 60) {
      return invalid;
    }
    totalSeconds = hours * 3600 + minutes * 60 + seconds;
  } else {
    return invalid;
  }

  const normalized = formatDurationSeconds(totalSeconds);
  const digitCount = (normalized.match(/\d/g) ?? []).length;
  const colonCount = (normalized.match(/:/g) ?? []).length;
  return {
    valid: true,
    normalized,
    totalSeconds,
    charCount: normalized.length,
    digitCount,
    colonCount,
    hasHours: totalSeconds >= 3600,
  };
}

/**
 * Computes YouTube's bottom-right duration badge geometry grounded in the
 * 360px desktop Home Feed card (12px medium tabular digits, 5px horizontal pad,
 * 20px pill height, 8px inset from right and bottom edges).
 */
export function computeTimestampPillGeometry(
  durationText: string,
  refWidth = YOUTUBE_IDEAL_WIDTH,
  refHeight = YOUTUBE_IDEAL_HEIGHT,
): TimestampPillGeometry {
  const parsed = parseDurationString(durationText);
  const label = parsed.valid ? parsed.normalized : '12:34';
  const digitCount = (label.match(/\d/g) ?? []).length;
  const colonCount = (label.match(/:/g) ?? []).length;
  const otherCount = Math.max(0, label.length - digitCount - colonCount);

  const cardTextWidth = digitCount * 7.2 + colonCount * 3.9 + otherCount * 6.5;
  const cardWidthPx = Math.max(32, cardTextWidth + 10);
  const cardHeightPx = 20;
  const cardMarginPx = 8;

  const scale = refWidth / 360;
  const widthPx = Math.round(cardWidthPx * scale);
  const heightPx = Math.round(cardHeightPx * scale);
  const marginPx = Math.round(cardMarginPx * scale);

  const pxX = Math.max(0, refWidth - marginPx - widthPx);
  const pxY = Math.max(0, refHeight - marginPx - heightPx);

  return {
    rect: {
      x: pxX / refWidth,
      y: pxY / refHeight,
      w: widthPx / refWidth,
      h: heightPx / refHeight,
    },
    pxRect: {
      x: pxX,
      y: pxY,
      w: widthPx,
      h: heightPx,
    },
    widthPx,
    heightPx,
    marginPx,
    charCount: label.length,
    cardWidthPx: Math.round(cardWidthPx * 10) / 10,
    cardHeightPx,
  };
}

export function computeOverlayGeometry(
  durationText: string,
  watchedPercent = 38,
): OverlayGeometry {
  const pill = computeTimestampPillGeometry(durationText, YOUTUBE_IDEAL_WIDTH, YOUTUBE_IDEAL_HEIGHT);
  const barHeightFrac = 4 / 202.5;
  const watchedFrac = clamp(watchedPercent, 0, 100) / 100;

  const btnSizeW = 28 / 360;
  const btnSizeH = 28 / 202.5;
  const btnMarginX = 8 / 360;
  const btnMarginY = 8 / 202.5;
  const btnGapY = 6 / 202.5;

  const cornerRadiusPxAt360 = 12;
  const cornerRadiusPxAt1280 = Math.round((cornerRadiusPxAt360 * YOUTUBE_IDEAL_WIDTH) / 360);

  return {
    timestamp: pill.rect,
    progressTrack: { x: 0, y: 1 - barHeightFrac, w: 1, h: barHeightFrac },
    progressBar: { x: 0, y: 1 - barHeightFrac, w: watchedFrac, h: barHeightFrac },
    watchLater: {
      x: 1 - btnMarginX - btnSizeW,
      y: btnMarginY,
      w: btnSizeW,
      h: btnSizeH,
    },
    addToQueue: {
      x: 1 - btnMarginX - btnSizeW,
      y: btnMarginY + btnSizeH + btnGapY,
      w: btnSizeW,
      h: btnSizeH,
    },
    titleFocus: {
      x: 0.06,
      y: 0.08,
      w: 0.88,
      h: 0.72,
    },
    cornerRadiusFracH: cornerRadiusPxAt360 / 202.5,
    cornerRadiusPxAt1280,
  };
}

export function rec709Luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function percentileFromHistogram(hist: Uint32Array, total: number, p: number): number {
  if (total <= 0) return 0;
  const target = clamp(p, 0, 1) * total;
  let running = 0;
  for (let i = 0; i < 256; i++) {
    running += hist[i];
    if (running >= target) return i;
  }
  return 255;
}

/**
 * Computes pure pixel-level thumbnail readability, dynamic range, clutter,
 * and bottom-right duration pill collision risk using Rec.709 luminance and
 * Sobel 3x3 edge gradients.
 */
export function analyzeThumbnailPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  durationText: string,
): ImageQualityMetrics {
  const safeW = Math.max(0, Math.floor(width));
  const safeH = Math.max(0, Math.floor(height));
  const count = safeW * safeH;

  if (count === 0 || rgba.length < count * 4) {
    return {
      meanLuminance: 0,
      luminanceStdDev: 0,
      p5Luminance: 0,
      p95Luminance: 0,
      dynamicRange: 0,
      contrastRatio: 1,
      contrastLevel: 'low',
      edgeDensity: 0,
      clutterScore: 0,
      clutterLevel: 'clean',
      timestampEdgeDensity: 0,
      timestampLuminanceSpread: 0,
      timestampCollisionRisk: 0,
      timestampRiskLevel: 'low',
      hoverZoneEdgeDensity: 0,
      qualityScore: 0,
    };
  }

  const luma = new Float32Array(count);
  const hist = new Uint32Array(256);
  let sum = 0;

  for (let i = 0; i < count; i++) {
    const o = i * 4;
    const y = rec709Luminance(rgba[o], rgba[o + 1], rgba[o + 2]);
    luma[i] = y;
    sum += y;
    const bin = Math.min(255, Math.max(0, Math.round(y)));
    hist[bin]++;
  }

  const meanLuminance = sum / count;
  let varianceSum = 0;
  for (let i = 0; i < count; i++) {
    const diff = luma[i] - meanLuminance;
    varianceSum += diff * diff;
  }
  const luminanceStdDev = Math.sqrt(varianceSum / count);
  const p5Luminance = percentileFromHistogram(hist, count, 0.05);
  const p95Luminance = percentileFromHistogram(hist, count, 0.95);
  const dynamicRange = Math.max(0, p95Luminance - p5Luminance);

  // Robust perceptual contrast ratio between P95 highlight and P5 shadow bands
  const contrastRatio = (p95Luminance + 12.75) / (p5Luminance + 12.75);
  const contrastLevel: ContrastLevel =
    contrastRatio >= 5.5 && dynamicRange >= 150
      ? 'punchy'
      : contrastRatio >= 3.2 && dynamicRange >= 95
        ? 'good'
        : 'low';

  const overlay = computeOverlayGeometry(durationText, 0);
  const ts = overlay.timestamp;
  const tsX0 = Math.floor(ts.x * safeW);
  const tsY0 = Math.floor(ts.y * safeH);
  const tsX1 = Math.min(safeW - 1, Math.ceil((ts.x + ts.w) * safeW));
  const tsY1 = Math.min(safeH - 1, Math.ceil((ts.y + ts.h) * safeH));

  const hv = overlay.watchLater;
  const hvX0 = Math.floor(hv.x * safeW);
  const hvY0 = Math.floor(hv.y * safeH);
  const hvX1 = Math.min(safeW - 1, Math.ceil((hv.x + hv.w) * safeW));
  const hvY1 = Math.min(safeH - 1, Math.ceil((overlay.addToQueue.y + overlay.addToQueue.h) * safeH));

  const edgeThreshold = 68;
  let globalTotal = 0;
  let globalEdges = 0;

  let tsTotal = 0;
  let tsEdges = 0;
  let tsMin = 255;
  let tsMax = 0;
  let tsSum = 0;
  let tsSumSq = 0;

  let hvTotal = 0;
  let hvEdges = 0;

  for (let y = 1; y < safeH - 1; y++) {
    for (let x = 1; x < safeW - 1; x++) {
      const idx = y * safeW + x;
      const tl = luma[idx - safeW - 1];
      const tc = luma[idx - safeW];
      const tr = luma[idx - safeW + 1];
      const ml = luma[idx - 1];
      const mr = luma[idx + 1];
      const bl = luma[idx + safeW - 1];
      const bc = luma[idx + safeW];
      const br = luma[idx + safeW + 1];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.abs(gx) + Math.abs(gy);
      const isEdge = mag >= edgeThreshold;

      globalTotal++;
      if (isEdge) globalEdges++;

      if (x >= tsX0 && x <= tsX1 && y >= tsY0 && y <= tsY1) {
        const val = luma[idx];
        tsTotal++;
        if (isEdge) tsEdges++;
        if (val < tsMin) tsMin = val;
        if (val > tsMax) tsMax = val;
        tsSum += val;
        tsSumSq += val * val;
      }

      if (x >= hvX0 && x <= hvX1 && y >= hvY0 && y <= hvY1) {
        hvTotal++;
        if (isEdge) hvEdges++;
      }
    }
  }

  const edgeDensity = globalTotal > 0 ? globalEdges / globalTotal : 0;
  const timestampEdgeDensity = tsTotal > 0 ? tsEdges / tsTotal : 0;
  const hoverZoneEdgeDensity = hvTotal > 0 ? hvEdges / hvTotal : 0;

  let timestampLuminanceSpread = 0;
  if (tsTotal > 0) {
    timestampLuminanceSpread = Math.max(0, tsMax - tsMin);
  }

  // Clutter score peaks around 32%+ edge density (overly noisy textures fail at 168x94)
  const clutterScore = Math.round(clamp((edgeDensity / 0.34) * 100, 0, 100));
  const clutterLevel: ClutterLevel =
    clutterScore <= 38 ? 'clean' : clutterScore <= 68 ? 'balanced' : 'busy';

  // Collision risk combines sharp edges under the timestamp pill (70%) + tonal busyness (30%)
  const tsMean = tsTotal > 0 ? tsSum / tsTotal : 0;
  const tsVar = tsTotal > 0 ? Math.max(0, tsSumSq / tsTotal - tsMean * tsMean) : 0;
  const tsStd = Math.sqrt(tsVar);
  const edgeRisk = clamp(timestampEdgeDensity / 0.25, 0, 1);
  const toneRisk = clamp(tsStd / 65, 0, 1);
  const timestampCollisionRisk = Math.round(clamp((edgeRisk * 0.7 + toneRisk * 0.3) * 100, 0, 100));
  const timestampRiskLevel: RiskLevel =
    timestampCollisionRisk < 30
      ? 'low'
      : timestampCollisionRisk < 62
        ? 'moderate'
        : 'high';

  // Quality score: Contrast (35 pts) + Clean focus balance (30 pts) + Timestamp clearance (35 pts)
  const contrastPts = clamp((dynamicRange / 170) * 35, 0, 35);
  const clutterPenalty = clutterScore > 70 ? (clutterScore - 70) * 0.9 : clutterScore < 4 ? (4 - clutterScore) * 3 : 0;
  const focusPts = clamp(30 - clutterPenalty, 0, 30);
  const tsClearPts = clamp(35 * (1 - timestampCollisionRisk / 100), 0, 35);
  const qualityScore = Math.round(clamp(contrastPts + focusPts + tsClearPts, 0, 100));

  return {
    meanLuminance: round1(meanLuminance),
    luminanceStdDev: round1(luminanceStdDev),
    p5Luminance: Math.round(p5Luminance),
    p95Luminance: Math.round(p95Luminance),
    dynamicRange: Math.round(dynamicRange),
    contrastRatio: round2(contrastRatio),
    contrastLevel,
    edgeDensity: round3(edgeDensity),
    clutterScore,
    clutterLevel,
    timestampEdgeDensity: round3(timestampEdgeDensity),
    timestampLuminanceSpread: Math.round(timestampLuminanceSpread),
    timestampCollisionRisk,
    timestampRiskLevel,
    hoverZoneEdgeDensity: round3(hoverZoneEdgeDensity),
    qualityScore,
  };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function formatAspectRatioLabel(width: number, height: number): string {
  if (width <= 0 || height <= 0) return '0:0';
  const ratio = width / height;
  if (Math.abs(ratio - 16 / 9) / (16 / 9) <= 0.015) return '16:9';
  if (Math.abs(ratio - 16 / 10) / (16 / 10) <= 0.015) return '16:10';
  if (Math.abs(ratio - 4 / 3) / (4 / 3) <= 0.015) return '4:3';
  if (Math.abs(ratio - 1) <= 0.015) return '1:1';
  if (Math.abs(ratio - 9 / 16) / (9 / 16) <= 0.015) return '9:16';
  if (Math.abs(ratio - 21 / 9) / (21 / 9) <= 0.02) return '21:9';
  return `${round2(ratio)}:1`;
}

export function auditThumbnailSpec(input: {
  width: number;
  height: number;
  sizeBytes: number;
  durationText: string;
  quality: ImageQualityMetrics | null;
}): ThumbnailAuditReport {
  const width = Math.max(0, Math.round(input.width));
  const height = Math.max(0, Math.round(input.height));
  const sizeBytes = Math.max(0, Math.round(input.sizeBytes));
  const aspectRatio = width > 0 && height > 0 ? width / height : 0;
  const aspectDelta = aspectRatio > 0 ? Math.abs(aspectRatio - YOUTUBE_ASPECT_RATIO) / YOUTUBE_ASPECT_RATIO : 1;
  const aspectDeltaPct = round1(aspectDelta * 100);
  const exactIdealResolution = width === YOUTUBE_IDEAL_WIDTH && height === YOUTUBE_IDEAL_HEIGHT;

  let resolutionStatus: AuditStatus = 'pass';
  if (width < YOUTUBE_MIN_WIDTH || height < YOUTUBE_MIN_HEIGHT) {
    resolutionStatus = 'fail';
  } else if (width < YOUTUBE_IDEAL_WIDTH || height < YOUTUBE_IDEAL_HEIGHT) {
    resolutionStatus = 'warn';
  }

  let aspectStatus: AuditStatus = 'pass';
  if (aspectDelta > YOUTUBE_ASPECT_FAIL_TOLERANCE) {
    aspectStatus = 'fail';
  } else if (aspectDelta > YOUTUBE_ASPECT_WARN_TOLERANCE) {
    aspectStatus = 'warn';
  }

  let fileSizeStatus: AuditStatus = 'pass';
  if (sizeBytes > YOUTUBE_MAX_BYTES) {
    fileSizeStatus = 'fail';
  } else if (sizeBytes > YOUTUBE_SAFE_BYTES) {
    fileSizeStatus = 'warn';
  }

  const durationInfo = parseDurationString(input.durationText);
  const durationStatus: AuditStatus = durationInfo.valid ? 'pass' : 'warn';

  const checks: SpecCheck[] = [
    { id: 'resolution', status: resolutionStatus },
    { id: 'aspect', status: aspectStatus },
    { id: 'fileSize', status: fileSizeStatus },
    { id: 'duration', status: durationStatus },
  ];

  const statuses: AuditStatus[] = checks.map((c) => c.status);
  let overallStatus: AuditStatus = 'pass';
  if (statuses.includes('fail')) {
    overallStatus = 'fail';
  } else if (statuses.includes('warn') || (input.quality && input.quality.timestampRiskLevel === 'high')) {
    overallStatus = 'warn';
  }

  // Spec score (60 pts max) + visual quality score (40 pts max when available)
  let specScore = 0;
  specScore += resolutionStatus === 'pass' ? 20 : resolutionStatus === 'warn' ? 12 : 0;
  specScore += aspectStatus === 'pass' ? 15 : aspectStatus === 'warn' ? 9 : 0;
  specScore += fileSizeStatus === 'pass' ? 20 : fileSizeStatus === 'warn' ? 14 : 0;
  specScore += durationStatus === 'pass' ? 5 : 2;

  const readinessScore = input.quality
    ? Math.round(clamp(specScore + (input.quality.qualityScore * 0.4), 0, 100))
    : Math.round(clamp((specScore / 60) * 100, 0, 100));

  return {
    width,
    height,
    sizeBytes,
    aspectRatio: round3(aspectRatio),
    aspectLabel: formatAspectRatioLabel(width, height),
    aspectDeltaPct,
    exactIdealResolution,
    resolutionStatus,
    aspectStatus,
    fileSizeStatus,
    durationStatus,
    fileSizeOverLimitBytes: Math.max(0, sizeBytes - YOUTUBE_MAX_BYTES),
    percentOfLimit: round1((sizeBytes / YOUTUBE_MAX_BYTES) * 100),
    durationInfo,
    checks,
    quality: input.quality,
    overallStatus,
    readinessScore,
  };
}

export function estimateCompressionStatus(sizeBytes: number): {
  overLimit: boolean;
  nearLimit: boolean;
  deltaBytes: number;
  percentOfLimit: number;
} {
  const safe = Math.max(0, Math.round(sizeBytes));
  return {
    overLimit: safe > YOUTUBE_MAX_BYTES,
    nearLimit: safe > YOUTUBE_SAFE_BYTES && safe <= YOUTUBE_MAX_BYTES,
    deltaBytes: Math.max(0, safe - YOUTUBE_MAX_BYTES),
    percentOfLimit: round1((safe / YOUTUBE_MAX_BYTES) * 100),
  };
}

export function computeCoverFitRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): { srcX: number; srcY: number; srcW: number; srcH: number } {
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
    return { srcX: 0, srcY: 0, srcW: Math.max(1, srcW), srcH: Math.max(1, srcH) };
  }
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;
  if (srcRatio > dstRatio) {
    const cropW = srcH * dstRatio;
    return { srcX: (srcW - cropW) / 2, srcY: 0, srcW: cropW, srcH };
  }
  const cropH = srcW / dstRatio;
  return { srcX: 0, srcY: (srcH - cropH) / 2, srcW, srcH: cropH };
}

export function sanitizeFilenameStem(filename: string): string {
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  const cleaned = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'youtube-thumbnail';
}

export function buildExportFilename(
  stem: string,
  suffix: string,
  format: ExportFormat,
): string {
  const cleanStem = sanitizeFilenameStem(stem);
  const cleanSuffix = sanitizeFilenameStem(suffix);
  const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
  return `${cleanStem}-${cleanSuffix}.${ext}`;
}

export function computeAuditSheetLayout(width = 1600, height = 1040): AuditSheetLayout {
  const padding = 40;
  const headerHeight = 96;
  const mainW = 960;
  const mainH = 540;
  const sidebarX = padding + mainW + 32;
  const sidebarW = width - sidebarX - padding;
  return {
    width,
    height,
    padding,
    headerHeight,
    mainPreview: { x: padding, y: headerHeight + 16, w: mainW, h: mainH },
    sidebarPanel: { x: sidebarX, y: headerHeight + 16, w: sidebarW, h: mainH },
    footerY: headerHeight + 16 + mainH + 36,
  };
}
