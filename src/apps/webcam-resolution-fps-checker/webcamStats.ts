export type ResolutionPresetId = '4k' | '1440p' | '1080p' | '720p' | '480p';

export type ResolutionPreset = {
  id: ResolutionPresetId;
  shortLabel: string;
  width: number;
  height: number;
  idealFps: number;
};

export const RESOLUTION_PRESETS: readonly ResolutionPreset[] = [
  { id: '4k', shortLabel: '4K', width: 3840, height: 2160, idealFps: 30 },
  { id: '1440p', shortLabel: '1440p', width: 2560, height: 1440, idealFps: 30 },
  { id: '1080p', shortLabel: '1080p', width: 1920, height: 1080, idealFps: 30 },
  { id: '720p', shortLabel: '720p', width: 1280, height: 720, idealFps: 30 },
  { id: '480p', shortLabel: '480p', width: 640, height: 480, idealFps: 30 },
];

export const DEFAULT_PRESET_ID: ResolutionPresetId = '1080p';
export const HISTOGRAM_BINS = 64;
export const SHADOW_CRUSH_THRESHOLD = 16;
export const HIGHLIGHT_CLIP_THRESHOLD = 240;
export const MAX_FPS_SAMPLES = 45;

export type LightingSceneId = 'balanced' | 'dim' | 'overexposed' | 'warm' | 'cool';

export const LIGHTING_SCENES: readonly LightingSceneId[] = [
  'balanced',
  'dim',
  'overexposed',
  'warm',
  'cool',
];

export type LightingGrade = 'balanced' | 'slightly-dark' | 'underexposed' | 'overexposed';

export type ColorTempBias = 'warm' | 'neutral' | 'cool';

export type ProbeMatchStatus = 'exact' | 'scaled-down' | 'scaled-up';

export type FrameAnalysis = {
  sampleCount: number;
  bins: number;
  lumaHist: number[];
  rHist: number[];
  gHist: number[];
  bHist: number[];
  maxBinCount: number;
  meanLuma: number;
  meanR: number;
  meanG: number;
  meanB: number;
  contrastStdDev: number;
  dynamicRange: number;
  p5Luma: number;
  p95Luma: number;
  shadowCrushRatio: number;
  highlightClipRatio: number;
  warmCoolBias: number;
  colorTempBias: ColorTempBias;
  estimatedKelvin: number;
  lightingGrade: LightingGrade;
};

export type FpsMetrics = {
  fps: number;
  minFps: number;
  maxFps: number;
  avgFrameMs: number;
  jitterMs: number;
  samples: number;
};

export type WebcamReportInput = {
  source: 'camera' | 'calibration';
  deviceLabel: string;
  targetPreset: ResolutionPreset;
  actualWidth: number;
  actualHeight: number;
  reportedFrameRate: number | null;
  facingMode: string | null;
  mirrored: boolean;
  guideEnabled: boolean;
  fps: FpsMetrics;
  analysis: FrameAnalysis;
  timestampIso: string;
};

export type WebcamDiagnosticReport = {
  tool: 'webcam-resolution-fps-checker';
  version: 1;
  capturedAt: string;
  source: 'camera' | 'calibration';
  device: string;
  probe: {
    presetId: ResolutionPresetId;
    targetResolution: string;
    actualResolution: string;
    matchStatus: ProbeMatchStatus;
    aspectRatio: string;
    aspectNumeric: number;
    megapixels: number;
    reportedFrameRate: number | null;
    facingMode: string | null;
  };
  overlays: {
    mirrored: boolean;
    framingGuides: boolean;
  };
  performance: {
    measuredFps: number;
    minFps: number;
    maxFps: number;
    avgFrameMs: number;
    jitterMs: number;
    samples: number;
  };
  lighting: {
    grade: LightingGrade;
    meanBrightness: number;
    contrastStdDev: number;
    dynamicRange: number;
    p5Luma: number;
    p95Luma: number;
    shadowCrushPct: number;
    highlightClipPct: number;
    meanRgb: { r: number; g: number; b: number };
    warmCoolBias: number;
    colorTempBias: ColorTempBias;
    estimatedKelvin: number;
  };
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function getResolutionPreset(id: ResolutionPresetId): ResolutionPreset {
  const found = RESOLUTION_PRESETS.find((preset) => preset.id === id);
  return found ?? RESOLUTION_PRESETS[2];
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.floor(a));
  let y = Math.abs(Math.floor(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function computeAspectRatioLabel(width: number, height: number): string {
  const w = Math.floor(width);
  const h = Math.floor(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return '0:0';
  }
  const divisor = gcd(w, h);
  return `${Math.round(w / divisor)}:${Math.round(h / divisor)}`;
}

export function computeMegapixels(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return 0;
  }
  return roundTo((width * height) / 1_000_000, 2);
}

export function evaluateResolutionProbe(
  targetWidth: number,
  targetHeight: number,
  actualWidth: number,
  actualHeight: number,
): ProbeMatchStatus {
  const targetArea = Math.max(0, targetWidth * targetHeight);
  const actualArea = Math.max(0, actualWidth * actualHeight);
  if (actualWidth === targetWidth && actualHeight === targetHeight) {
    return 'exact';
  }
  if (actualArea < targetArea) {
    return 'scaled-down';
  }
  if (actualArea > targetArea) {
    return 'scaled-up';
  }
  return 'exact';
}

export function classifyLightingGrade(
  meanLuma: number,
  shadowCrushRatio: number,
  highlightClipRatio: number,
): LightingGrade {
  if (meanLuma >= 198 || highlightClipRatio >= 0.14) {
    return 'overexposed';
  }
  if (meanLuma < 72 || (shadowCrushRatio >= 0.28 && meanLuma < 96)) {
    return 'underexposed';
  }
  if (meanLuma < 102 || shadowCrushRatio >= 0.16) {
    return 'slightly-dark';
  }
  return 'balanced';
}

export function classifyColorTempBias(warmCoolBias: number): ColorTempBias {
  if (warmCoolBias >= 0.045) return 'warm';
  if (warmCoolBias <= -0.045) return 'cool';
  return 'neutral';
}

export function estimateKelvinFromBias(warmCoolBias: number): number {
  // Heuristic relative white-balance estimate centered at 5500K daylight.
  // Positive (R > B) shifts warmer (lower Kelvin); negative (B > R) shifts cooler (higher Kelvin).
  const clampedBias = clamp(warmCoolBias, -0.35, 0.35);
  const kelvin = 5500 - clampedBias * 7500;
  return Math.round(clamp(kelvin, 2700, 9000) / 50) * 50;
}

function emptyFrameAnalysis(bins: number): FrameAnalysis {
  return {
    sampleCount: 0,
    bins,
    lumaHist: new Array<number>(bins).fill(0),
    rHist: new Array<number>(bins).fill(0),
    gHist: new Array<number>(bins).fill(0),
    bHist: new Array<number>(bins).fill(0),
    maxBinCount: 1,
    meanLuma: 0,
    meanR: 0,
    meanG: 0,
    meanB: 0,
    contrastStdDev: 0,
    dynamicRange: 0,
    p5Luma: 0,
    p95Luma: 0,
    shadowCrushRatio: 0,
    highlightClipRatio: 0,
    warmCoolBias: 0,
    colorTempBias: 'neutral',
    estimatedKelvin: 5500,
    lightingGrade: 'underexposed',
  };
}

function percentileFromFullHist(counts256: readonly number[], total: number, p: number): number {
  if (total <= 0) return 0;
  const target = clamp(p, 0, 1) * total;
  let running = 0;
  for (let i = 0; i < 256; i += 1) {
    running += counts256[i];
    if (running >= target) return i;
  }
  return 255;
}

export function analyzeFrameRgba(
  rgba: Uint8ClampedArray | Uint8Array | readonly number[],
  pixelStride = 1,
  bins = HISTOGRAM_BINS,
): FrameAnalysis {
  const safeBins = clamp(Math.floor(bins), 8, 256);
  const safeStride = Math.max(1, Math.floor(pixelStride));
  const totalPixels = Math.floor(rgba.length / 4);
  if (totalPixels <= 0) {
    return emptyFrameAnalysis(safeBins);
  }

  const lumaHist = new Array<number>(safeBins).fill(0);
  const rHist = new Array<number>(safeBins).fill(0);
  const gHist = new Array<number>(safeBins).fill(0);
  const bHist = new Array<number>(safeBins).fill(0);
  const luma256 = new Array<number>(256).fill(0);

  let sampleCount = 0;
  let sumLuma = 0;
  let sumLumaSq = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let shadowCount = 0;
  let highlightCount = 0;

  const binScale = safeBins / 256;

  for (let p = 0; p < totalPixels; p += safeStride) {
    const idx = p * 4;
    const r = clamp(rgba[idx] ?? 0, 0, 255);
    const g = clamp(rgba[idx + 1] ?? 0, 0, 255);
    const b = clamp(rgba[idx + 2] ?? 0, 0, 255);
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const lumaInt = clamp(Math.round(luma), 0, 255);

    sampleCount += 1;
    sumLuma += luma;
    sumLumaSq += luma * luma;
    sumR += r;
    sumG += g;
    sumB += b;

    if (luma <= SHADOW_CRUSH_THRESHOLD) shadowCount += 1;
    if (luma >= HIGHLIGHT_CLIP_THRESHOLD) highlightCount += 1;

    luma256[lumaInt] += 1;
    lumaHist[Math.min(safeBins - 1, Math.floor(luma * binScale))] += 1;
    rHist[Math.min(safeBins - 1, Math.floor(r * binScale))] += 1;
    gHist[Math.min(safeBins - 1, Math.floor(g * binScale))] += 1;
    bHist[Math.min(safeBins - 1, Math.floor(b * binScale))] += 1;
  }

  if (sampleCount <= 0) {
    return emptyFrameAnalysis(safeBins);
  }

  const meanLumaRaw = sumLuma / sampleCount;
  const meanRRaw = sumR / sampleCount;
  const meanGRaw = sumG / sampleCount;
  const meanBRaw = sumB / sampleCount;
  const variance = Math.max(0, sumLumaSq / sampleCount - meanLumaRaw * meanLumaRaw);
  const contrastStdDev = Math.sqrt(variance);
  const p5Luma = percentileFromFullHist(luma256, sampleCount, 0.05);
  const p95Luma = percentileFromFullHist(luma256, sampleCount, 0.95);
  const dynamicRange = Math.max(0, p95Luma - p5Luma);
  const shadowCrushRatio = shadowCount / sampleCount;
  const highlightClipRatio = highlightCount / sampleCount;
  const warmCoolBias = (meanRRaw - meanBRaw) / 255;

  let maxBinCount = 1;
  for (let i = 0; i < safeBins; i += 1) {
    if (lumaHist[i] > maxBinCount) maxBinCount = lumaHist[i];
    if (rHist[i] > maxBinCount) maxBinCount = rHist[i];
    if (gHist[i] > maxBinCount) maxBinCount = gHist[i];
    if (bHist[i] > maxBinCount) maxBinCount = bHist[i];
  }

  const lightingGrade = classifyLightingGrade(meanLumaRaw, shadowCrushRatio, highlightClipRatio);
  const colorTempBias = classifyColorTempBias(warmCoolBias);
  const estimatedKelvin = estimateKelvinFromBias(warmCoolBias);

  return {
    sampleCount,
    bins: safeBins,
    lumaHist,
    rHist,
    gHist,
    bHist,
    maxBinCount,
    meanLuma: roundTo(meanLumaRaw, 1),
    meanR: roundTo(meanRRaw, 1),
    meanG: roundTo(meanGRaw, 1),
    meanB: roundTo(meanBRaw, 1),
    contrastStdDev: roundTo(contrastStdDev, 1),
    dynamicRange,
    p5Luma,
    p95Luma,
    shadowCrushRatio: roundTo(shadowCrushRatio, 4),
    highlightClipRatio: roundTo(highlightClipRatio, 4),
    warmCoolBias: roundTo(warmCoolBias, 3),
    colorTempBias,
    estimatedKelvin,
    lightingGrade,
  };
}

export function buildHistogramPolyline(
  counts: readonly number[],
  maxCount: number,
  width: number,
  height: number,
): string {
  if (counts.length === 0 || width <= 0 || height <= 0) return '';
  const safeMax = Math.max(1, maxCount);
  const lastIndex = Math.max(1, counts.length - 1);
  const points: string[] = [];
  for (let i = 0; i < counts.length; i += 1) {
    const x = roundTo((i / lastIndex) * width, 2);
    const norm = clamp(counts[i] / safeMax, 0, 1);
    const y = roundTo(height - norm * (height - 4) - 2, 2);
    points.push(`${x},${y}`);
  }
  return points.join(' ');
}

export function buildHistogramAreaPath(
  counts: readonly number[],
  maxCount: number,
  width: number,
  height: number,
): string {
  const polyline = buildHistogramPolyline(counts, maxCount, width, height);
  if (!polyline) return '';
  return `M 0,${height} L ${polyline.replaceAll(' ', ' L ')} L ${width},${height} Z`;
}

export function computeRollingFps(
  timestampsMs: readonly number[],
  maxSamples = MAX_FPS_SAMPLES,
): FpsMetrics {
  if (!Array.isArray(timestampsMs) || timestampsMs.length < 2) {
    return {
      fps: 0,
      minFps: 0,
      maxFps: 0,
      avgFrameMs: 0,
      jitterMs: 0,
      samples: 0,
    };
  }

  const limit = Math.max(2, Math.floor(maxSamples));
  const slice =
    timestampsMs.length > limit
      ? timestampsMs.slice(timestampsMs.length - limit)
      : timestampsMs;

  const deltas: number[] = [];
  for (let i = 1; i < slice.length; i += 1) {
    const dt = slice[i] - slice[i - 1];
    if (Number.isFinite(dt) && dt > 0.5 && dt < 2000) {
      deltas.push(dt);
    }
  }

  if (deltas.length === 0) {
    return {
      fps: 0,
      minFps: 0,
      maxFps: 0,
      avgFrameMs: 0,
      jitterMs: 0,
      samples: 0,
    };
  }

  const totalMs = deltas.reduce((acc, val) => acc + val, 0);
  const avgFrameMs = totalMs / deltas.length;
  const variance =
    deltas.reduce((acc, val) => acc + (val - avgFrameMs) ** 2, 0) / deltas.length;
  const jitterMs = Math.sqrt(variance);
  const minDt = Math.min(...deltas);
  const maxDt = Math.max(...deltas);

  return {
    fps: roundTo(1000 / avgFrameMs, 1),
    minFps: roundTo(1000 / maxDt, 1),
    maxFps: roundTo(1000 / minDt, 1),
    avgFrameMs: roundTo(avgFrameMs, 1),
    jitterMs: roundTo(jitterMs, 1),
    samples: deltas.length,
  };
}

export function buildWebcamReport(input: WebcamReportInput): WebcamDiagnosticReport {
  const safeW = Math.max(0, Math.round(input.actualWidth));
  const safeH = Math.max(0, Math.round(input.actualHeight));
  const aspectNumeric = safeH > 0 ? roundTo(safeW / safeH, 3) : 0;

  return {
    tool: 'webcam-resolution-fps-checker',
    version: 1,
    capturedAt: input.timestampIso,
    source: input.source,
    device: input.deviceLabel,
    probe: {
      presetId: input.targetPreset.id,
      targetResolution: `${input.targetPreset.width}x${input.targetPreset.height}`,
      actualResolution: `${safeW}x${safeH}`,
      matchStatus: evaluateResolutionProbe(
        input.targetPreset.width,
        input.targetPreset.height,
        safeW,
        safeH,
      ),
      aspectRatio: computeAspectRatioLabel(safeW, safeH),
      aspectNumeric,
      megapixels: computeMegapixels(safeW, safeH),
      reportedFrameRate:
        input.reportedFrameRate !== null && Number.isFinite(input.reportedFrameRate)
          ? roundTo(input.reportedFrameRate, 1)
          : null,
      facingMode: input.facingMode,
    },
    overlays: {
      mirrored: input.mirrored,
      framingGuides: input.guideEnabled,
    },
    performance: {
      measuredFps: input.fps.fps,
      minFps: input.fps.minFps,
      maxFps: input.fps.maxFps,
      avgFrameMs: input.fps.avgFrameMs,
      jitterMs: input.fps.jitterMs,
      samples: input.fps.samples,
    },
    lighting: {
      grade: input.analysis.lightingGrade,
      meanBrightness: input.analysis.meanLuma,
      contrastStdDev: input.analysis.contrastStdDev,
      dynamicRange: input.analysis.dynamicRange,
      p5Luma: input.analysis.p5Luma,
      p95Luma: input.analysis.p95Luma,
      shadowCrushPct: roundTo(input.analysis.shadowCrushRatio * 100, 1),
      highlightClipPct: roundTo(input.analysis.highlightClipRatio * 100, 1),
      meanRgb: {
        r: input.analysis.meanR,
        g: input.analysis.meanG,
        b: input.analysis.meanB,
      },
      warmCoolBias: input.analysis.warmCoolBias,
      colorTempBias: input.analysis.colorTempBias,
      estimatedKelvin: input.analysis.estimatedKelvin,
    },
  };
}

export function serializeWebcamReport(report: WebcamDiagnosticReport): string {
  return JSON.stringify(report, null, 2);
}

export function evaluateCameraErrorCode(
  error: unknown,
): 'not-allowed' | 'not-found' | 'not-readable' | 'overconstrained' | 'unsupported' | 'unknown' {
  if (!error || typeof error !== 'object') return 'unknown';
  const name = 'name' in error && typeof error.name === 'string' ? error.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'not-allowed';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'not-found';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'not-readable';
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return 'overconstrained';
    case 'NotSupportedError':
    case 'TypeError':
      return 'unsupported';
    default:
      return 'unknown';
  }
}
