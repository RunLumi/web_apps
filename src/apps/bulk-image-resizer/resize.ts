export type ResizeMode = 'percent' | 'width' | 'height' | 'long-edge' | 'fit-box' | 'exact';

export type ExactFitStrategy = 'cover' | 'contain' | 'stretch';

export type ConcreteFormat = 'image/webp' | 'image/jpeg' | 'image/png';

export type OutputFormat = 'original' | ConcreteFormat;

export type PresetId =
  | 'hd-1920'
  | 'blog-1200'
  | 'email-800'
  | 'og-1200x630'
  | 'ig-square'
  | 'ig-portrait'
  | 'uhd-4k'
  | 'half-50';

export type ResizeSettings = {
  mode: ResizeMode;
  percent: number;
  width: number;
  height: number;
  longEdge: number;
  fitStrategy: ExactFitStrategy;
  preventUpscale: boolean;
  format: OutputFormat;
  qualityPct: number;
  filenameTemplate: string;
  bgHex: string;
};

export type ResizePreset = {
  id: PresetId;
  settings: Partial<ResizeSettings>;
};

export type TargetDimensions = {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  cropX: number;
  cropY: number;
  cropWidth: number;
  cropHeight: number;
  drawX: number;
  drawY: number;
  drawWidth: number;
  drawHeight: number;
  skippedUpscale: boolean;
  areaChangePct: number;
  scaleFactor: number;
  needsPadFill: boolean;
};

export type StepDimension = {
  width: number;
  height: number;
};

export type DemoPhotoSpec = {
  id: 'coastal' | 'atelier' | 'ceramic' | 'canyon';
  name: string;
  width: number;
  height: number;
  mime: ConcreteFormat;
  estimatedBytes: number;
};

export type FileMetaResult =
  { ok: true; normalizedMime: ConcreteFormat } | { ok: false; error: 'empty' | 'too_large' | 'type' };

export type BatchAdmissionResult = {
  acceptedCount: number;
  rejectedCount: number;
};

export type BatchItemMetrics = {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  originalBytes: number;
  outputBytes: number;
  skippedUpscale: boolean;
};

export type BatchSavingsSummary = {
  totalOriginalPixels: number;
  totalTargetPixels: number;
  pixelReductionPct: number;
  totalOriginalBytes: number;
  totalOutputBytes: number;
  byteSavingsBytes: number;
  byteSavingsPct: number;
  resizedCount: number;
  skippedCount: number;
};

export type ZipEntry = {
  name: string;
  data: Uint8Array;
  modifiedAt?: Date;
};

export type SettingsValidationIssue = 'percent' | 'width' | 'height' | 'longEdge' | 'quality' | 'bgHex';

export const MAX_BATCH_FILES = 50;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MIN_PERCENT = 10;
export const MAX_PERCENT = 200;
export const MIN_PIXEL = 16;
export const MAX_PIXEL = 10000;
export const MIN_QUALITY_PCT = 10;
export const MAX_QUALITY_PCT = 100;
export const MAX_TEMPLATE_LENGTH = 60;
export const MAX_STEP_HALVING_PASSES = 16;
export const DEFAULT_BG_HEX = '#FFFFFF';
export const DEFAULT_TEMPLATE = '{name}_{w}x{h}';
export const DEFAULT_QUALITY_PCT = 85;

export const ACCEPTED_MIMES: readonly ConcreteFormat[] = ['image/png', 'image/jpeg', 'image/webp'];

export const ACCEPTED_EXTENSIONS: readonly string[] = ['.png', '.jpg', '.jpeg', '.webp'];

export const RESIZE_MODES: readonly ResizeMode[] = [
  'percent',
  'width',
  'height',
  'long-edge',
  'fit-box',
  'exact',
];

export const FIT_STRATEGIES: readonly ExactFitStrategy[] = ['cover', 'contain', 'stretch'];

export const OUTPUT_FORMATS: readonly OutputFormat[] = [
  'original',
  'image/webp',
  'image/jpeg',
  'image/png',
];

export const DEFAULT_SETTINGS: ResizeSettings = {
  mode: 'long-edge',
  percent: 50,
  width: 1200,
  height: 1200,
  longEdge: 1200,
  fitStrategy: 'cover',
  preventUpscale: true,
  format: 'image/webp',
  qualityPct: DEFAULT_QUALITY_PCT,
  filenameTemplate: DEFAULT_TEMPLATE,
  bgHex: DEFAULT_BG_HEX,
};

export const RESIZE_PRESETS: readonly ResizePreset[] = [
  { id: 'hd-1920', settings: { mode: 'long-edge', longEdge: 1920 } },
  { id: 'blog-1200', settings: { mode: 'width', width: 1200 } },
  { id: 'email-800', settings: { mode: 'width', width: 800 } },
  {
    id: 'og-1200x630',
    settings: { mode: 'exact', width: 1200, height: 630, fitStrategy: 'cover' },
  },
  {
    id: 'ig-square',
    settings: { mode: 'exact', width: 1080, height: 1080, fitStrategy: 'cover' },
  },
  {
    id: 'ig-portrait',
    settings: { mode: 'exact', width: 1080, height: 1350, fitStrategy: 'cover' },
  },
  { id: 'uhd-4k', settings: { mode: 'long-edge', longEdge: 3840 } },
  { id: 'half-50', settings: { mode: 'percent', percent: 50 } },
];

export const DEMO_PHOTO_SPECS: readonly DemoPhotoSpec[] = [
  {
    id: 'coastal',
    name: 'coastal-horizon.jpg',
    width: 2400,
    height: 1600,
    mime: 'image/jpeg',
    estimatedBytes: 2_840_000,
  },
  {
    id: 'atelier',
    name: 'vertical-atelier.jpg',
    width: 1600,
    height: 2400,
    mime: 'image/jpeg',
    estimatedBytes: 2_420_000,
  },
  {
    id: 'ceramic',
    name: 'ceramic-study.png',
    width: 1800,
    height: 1800,
    mime: 'image/png',
    estimatedBytes: 3_150_000,
  },
  {
    id: 'canyon',
    name: 'canyon-panorama.webp',
    width: 2560,
    height: 1080,
    mime: 'image/webp',
    estimatedBytes: 1_680_000,
  },
];

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function isValidHexColor(input: string): boolean {
  const trimmed = input.trim();
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed);
}

export function normalizeHexColor(input: string, fallback = DEFAULT_BG_HEX): string {
  const trimmed = input.trim();
  if (!isValidHexColor(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

export function validateResizeSettings(settings: ResizeSettings): SettingsValidationIssue[] {
  const issues: SettingsValidationIssue[] = [];
  if (
    settings.mode === 'percent' &&
    (!Number.isFinite(settings.percent) ||
      settings.percent < MIN_PERCENT ||
      settings.percent > MAX_PERCENT)
  ) {
    issues.push('percent');
  }
  if (
    (settings.mode === 'width' || settings.mode === 'fit-box' || settings.mode === 'exact') &&
    (!Number.isFinite(settings.width) || settings.width < MIN_PIXEL || settings.width > MAX_PIXEL)
  ) {
    issues.push('width');
  }
  if (
    (settings.mode === 'height' || settings.mode === 'fit-box' || settings.mode === 'exact') &&
    (!Number.isFinite(settings.height) || settings.height < MIN_PIXEL || settings.height > MAX_PIXEL)
  ) {
    issues.push('height');
  }
  if (
    settings.mode === 'long-edge' &&
    (!Number.isFinite(settings.longEdge) ||
      settings.longEdge < MIN_PIXEL ||
      settings.longEdge > MAX_PIXEL)
  ) {
    issues.push('longEdge');
  }
  if (
    !Number.isFinite(settings.qualityPct) ||
    settings.qualityPct < MIN_QUALITY_PCT ||
    settings.qualityPct > MAX_QUALITY_PCT
  ) {
    issues.push('quality');
  }
  if (!isValidHexColor(settings.bgHex)) {
    issues.push('bgHex');
  }
  return issues;
}

export function validateFileMeta(name: string, mimeType: string, sizeBytes: number): FileMetaResult {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { ok: false, error: 'empty' };
  }
  if (sizeBytes > MAX_FILE_BYTES) {
    return { ok: false, error: 'too_large' };
  }
  const lowerMime = mimeType.trim().toLowerCase();
  const lowerName = name.trim().toLowerCase();
  if (lowerMime === 'image/png' || lowerName.endsWith('.png')) {
    return { ok: true, normalizedMime: 'image/png' };
  }
  if (
    lowerMime === 'image/jpeg' ||
    lowerMime === 'image/jpg' ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg')
  ) {
    return { ok: true, normalizedMime: 'image/jpeg' };
  }
  if (lowerMime === 'image/webp' || lowerName.endsWith('.webp')) {
    return { ok: true, normalizedMime: 'image/webp' };
  }
  return { ok: false, error: 'type' };
}

export function validateBatchAdmission(
  existingCount: number,
  incomingCount: number,
  maxFiles = MAX_BATCH_FILES,
): BatchAdmissionResult {
  const safeExisting = Math.max(0, Math.floor(existingCount));
  const safeIncoming = Math.max(0, Math.floor(incomingCount));
  const remaining = Math.max(0, maxFiles - safeExisting);
  const acceptedCount = Math.min(remaining, safeIncoming);
  return {
    acceptedCount,
    rejectedCount: safeIncoming - acceptedCount,
  };
}

export function resolveOutputFormat(setting: OutputFormat, sourceMime: ConcreteFormat): ConcreteFormat {
  if (setting === 'original') return sourceMime;
  return setting;
}

export function formatToExtension(format: ConcreteFormat): string {
  if (format === 'image/webp') return 'webp';
  if (format === 'image/png') return 'png';
  return 'jpg';
}

function buildIdentityTarget(srcW: number, srcH: number, skippedUpscale: boolean): TargetDimensions {
  return {
    sourceWidth: srcW,
    sourceHeight: srcH,
    targetWidth: srcW,
    targetHeight: srcH,
    cropX: 0,
    cropY: 0,
    cropWidth: srcW,
    cropHeight: srcH,
    drawX: 0,
    drawY: 0,
    drawWidth: srcW,
    drawHeight: srcH,
    skippedUpscale,
    areaChangePct: 0,
    scaleFactor: 1,
    needsPadFill: false,
  };
}

export function computeTargetDimensions(
  sourceWidth: number,
  sourceHeight: number,
  settings: ResizeSettings,
): TargetDimensions {
  const srcW = Math.max(1, Math.round(Number.isFinite(sourceWidth) ? sourceWidth : 1));
  const srcH = Math.max(1, Math.round(Number.isFinite(sourceHeight) ? sourceHeight : 1));
  const srcArea = srcW * srcH;

  const pct = clamp(settings.percent, MIN_PERCENT, MAX_PERCENT);
  const reqW = Math.round(clamp(settings.width, MIN_PIXEL, MAX_PIXEL));
  const reqH = Math.round(clamp(settings.height, MIN_PIXEL, MAX_PIXEL));
  const reqLong = Math.round(clamp(settings.longEdge, MIN_PIXEL, MAX_PIXEL));

  if (settings.mode === 'percent') {
    if (settings.preventUpscale && pct > 100) {
      return buildIdentityTarget(srcW, srcH, true);
    }
    const scale = pct / 100;
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));
    return {
      sourceWidth: srcW,
      sourceHeight: srcH,
      targetWidth: dstW,
      targetHeight: dstH,
      cropX: 0,
      cropY: 0,
      cropWidth: srcW,
      cropHeight: srcH,
      drawX: 0,
      drawY: 0,
      drawWidth: dstW,
      drawHeight: dstH,
      skippedUpscale: false,
      areaChangePct: ((dstW * dstH - srcArea) / srcArea) * 100,
      scaleFactor: scale,
      needsPadFill: false,
    };
  }

  if (settings.mode === 'width') {
    if (settings.preventUpscale && srcW < reqW) {
      return buildIdentityTarget(srcW, srcH, true);
    }
    const scale = reqW / srcW;
    const dstW = reqW;
    const dstH = Math.max(1, Math.round(srcH * scale));
    return {
      sourceWidth: srcW,
      sourceHeight: srcH,
      targetWidth: dstW,
      targetHeight: dstH,
      cropX: 0,
      cropY: 0,
      cropWidth: srcW,
      cropHeight: srcH,
      drawX: 0,
      drawY: 0,
      drawWidth: dstW,
      drawHeight: dstH,
      skippedUpscale: false,
      areaChangePct: ((dstW * dstH - srcArea) / srcArea) * 100,
      scaleFactor: scale,
      needsPadFill: false,
    };
  }

  if (settings.mode === 'height') {
    if (settings.preventUpscale && srcH < reqH) {
      return buildIdentityTarget(srcW, srcH, true);
    }
    const scale = reqH / srcH;
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = reqH;
    return {
      sourceWidth: srcW,
      sourceHeight: srcH,
      targetWidth: dstW,
      targetHeight: dstH,
      cropX: 0,
      cropY: 0,
      cropWidth: srcW,
      cropHeight: srcH,
      drawX: 0,
      drawY: 0,
      drawWidth: dstW,
      drawHeight: dstH,
      skippedUpscale: false,
      areaChangePct: ((dstW * dstH - srcArea) / srcArea) * 100,
      scaleFactor: scale,
      needsPadFill: false,
    };
  }

  if (settings.mode === 'long-edge') {
    const longest = Math.max(srcW, srcH);
    if (settings.preventUpscale && longest < reqLong) {
      return buildIdentityTarget(srcW, srcH, true);
    }
    const scale = reqLong / longest;
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));
    return {
      sourceWidth: srcW,
      sourceHeight: srcH,
      targetWidth: dstW,
      targetHeight: dstH,
      cropX: 0,
      cropY: 0,
      cropWidth: srcW,
      cropHeight: srcH,
      drawX: 0,
      drawY: 0,
      drawWidth: dstW,
      drawHeight: dstH,
      skippedUpscale: false,
      areaChangePct: ((dstW * dstH - srcArea) / srcArea) * 100,
      scaleFactor: scale,
      needsPadFill: false,
    };
  }

  if (settings.mode === 'fit-box') {
    const scale = Math.min(reqW / srcW, reqH / srcH);
    if (settings.preventUpscale && scale > 1) {
      return buildIdentityTarget(srcW, srcH, true);
    }
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));
    return {
      sourceWidth: srcW,
      sourceHeight: srcH,
      targetWidth: dstW,
      targetHeight: dstH,
      cropX: 0,
      cropY: 0,
      cropWidth: srcW,
      cropHeight: srcH,
      drawX: 0,
      drawY: 0,
      drawWidth: dstW,
      drawHeight: dstH,
      skippedUpscale: false,
      areaChangePct: ((dstW * dstH - srcArea) / srcArea) * 100,
      scaleFactor: scale,
      needsPadFill: false,
    };
  }

  // Exact dimensions mode: cover | contain | stretch
  if (settings.preventUpscale && (srcW < reqW || srcH < reqH)) {
    return buildIdentityTarget(srcW, srcH, true);
  }

  if (settings.fitStrategy === 'stretch') {
    return {
      sourceWidth: srcW,
      sourceHeight: srcH,
      targetWidth: reqW,
      targetHeight: reqH,
      cropX: 0,
      cropY: 0,
      cropWidth: srcW,
      cropHeight: srcH,
      drawX: 0,
      drawY: 0,
      drawWidth: reqW,
      drawHeight: reqH,
      skippedUpscale: false,
      areaChangePct: ((reqW * reqH - srcArea) / srcArea) * 100,
      scaleFactor: Math.max(reqW / srcW, reqH / srcH),
      needsPadFill: false,
    };
  }

  if (settings.fitStrategy === 'contain') {
    const scale = Math.min(reqW / srcW, reqH / srcH);
    const drawW = Math.max(1, Math.round(srcW * scale));
    const drawH = Math.max(1, Math.round(srcH * scale));
    const drawX = Math.floor((reqW - drawW) / 2);
    const drawY = Math.floor((reqH - drawH) / 2);
    const needsPadFill = drawW < reqW || drawH < reqH;
    return {
      sourceWidth: srcW,
      sourceHeight: srcH,
      targetWidth: reqW,
      targetHeight: reqH,
      cropX: 0,
      cropY: 0,
      cropWidth: srcW,
      cropHeight: srcH,
      drawX,
      drawY,
      drawWidth: drawW,
      drawHeight: drawH,
      skippedUpscale: false,
      areaChangePct: ((reqW * reqH - srcArea) / srcArea) * 100,
      scaleFactor: scale,
      needsPadFill,
    };
  }

  // cover crop
  const srcRatio = srcW / srcH;
  const dstRatio = reqW / reqH;
  let cropW = srcW;
  let cropH = srcH;
  let cropX = 0;
  let cropY = 0;

  if (srcRatio > dstRatio) {
    cropW = Math.max(1, Math.round(srcH * dstRatio));
    cropX = Math.floor((srcW - cropW) / 2);
  } else if (srcRatio < dstRatio) {
    cropH = Math.max(1, Math.round(srcW / dstRatio));
    cropY = Math.floor((srcH - cropH) / 2);
  }

  return {
    sourceWidth: srcW,
    sourceHeight: srcH,
    targetWidth: reqW,
    targetHeight: reqH,
    cropX,
    cropY,
    cropWidth: cropW,
    cropHeight: cropH,
    drawX: 0,
    drawY: 0,
    drawWidth: reqW,
    drawHeight: reqH,
    skippedUpscale: false,
    areaChangePct: ((reqW * reqH - srcArea) / srcArea) * 100,
    scaleFactor: Math.max(reqW / cropW, reqH / cropH),
    needsPadFill: false,
  };
}

export function buildStepHalvingPlan(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): StepDimension[] {
  const srcW = Math.max(1, Math.round(sourceWidth));
  const srcH = Math.max(1, Math.round(sourceHeight));
  const dstW = Math.max(1, Math.round(targetWidth));
  const dstH = Math.max(1, Math.round(targetHeight));

  const steps: StepDimension[] = [];
  let curW = srcW;
  let curH = srcH;

  while (steps.length < MAX_STEP_HALVING_PASSES - 1 && (curW * 0.5 > dstW || curH * 0.5 > dstH)) {
    const nextW = curW * 0.5 > dstW ? Math.max(dstW, Math.round(curW * 0.5)) : dstW;
    const nextH = curH * 0.5 > dstH ? Math.max(dstH, Math.round(curH * 0.5)) : dstH;
    if (nextW === curW && nextH === curH) break;
    steps.push({ width: nextW, height: nextH });
    curW = nextW;
    curH = nextH;
  }

  steps.push({ width: dstW, height: dstH });
  return steps;
}

export function sanitizeFilenameStem(raw: string): string {
  const withoutExt = raw.replace(/\.[^.]+$/, '');
  const cleaned = withoutExt
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  return cleaned || 'image';
}

export function sanitizeTemplateFragment(raw: string): string {
  return raw
    .slice(0, MAX_TEMPLATE_LENGTH)
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '')
    .trim();
}

export function buildOutputFilename(
  originalName: string,
  template: string,
  targetWidth: number,
  targetHeight: number,
  outputSetting: OutputFormat,
  sourceMime: ConcreteFormat,
): string {
  const stem = sanitizeFilenameStem(originalName);
  const resolvedFormat = resolveOutputFormat(outputSetting, sourceMime);
  const ext = formatToExtension(resolvedFormat);
  const w = String(Math.max(1, Math.round(targetWidth)));
  const h = String(Math.max(1, Math.round(targetHeight)));

  const safeTemplate = sanitizeTemplateFragment(template);
  let outStem: string;

  if (!safeTemplate) {
    outStem = `${stem}_${w}x${h}`;
  } else if (
    safeTemplate.includes('{name}') ||
    safeTemplate.includes('{w}') ||
    safeTemplate.includes('{h}')
  ) {
    outStem = safeTemplate
      .replaceAll('{name}', stem)
      .replaceAll('{w}', w)
      .replaceAll('{h}', h)
      .replaceAll('{ext}', ext);
  } else {
    outStem = `${stem}${safeTemplate}`;
  }

  const finalStem = outStem.replace(/^[-.]+|[-.]+$/g, '') || stem;
  return `${finalStem}.${ext}`;
}

/**
 * Makes every output name unique. Collisions with names generated earlier are
 * also caught: ["a.png", "a.png", "a-2.png"] becomes ["a.png", "a-2.png", "a-2-2.png"].
 * The comparison ignores case, as most file systems do.
 */
export function dedupeFilenames(names: readonly string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const key = name.toLowerCase();
    if (!used.has(key)) {
      used.add(key);
      return name;
    }
    const dotIdx = name.lastIndexOf('.');
    const stem = dotIdx <= 0 ? name : name.slice(0, dotIdx);
    const ext = dotIdx <= 0 ? '' : name.slice(dotIdx);
    let n = 2;
    let candidate = `${stem}-${n}${ext}`;
    while (used.has(candidate.toLowerCase())) {
      n += 1;
      candidate = `${stem}-${n}${ext}`;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

const FORMAT_BYTE_FACTORS: Record<ConcreteFormat, number> = {
  'image/webp': 0.72,
  'image/jpeg': 1.0,
  'image/png': 2.25,
};

export function estimateOutputBytes(
  originalBytes: number,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  sourceMime: ConcreteFormat,
  outputSetting: OutputFormat,
  qualityPct: number,
): number {
  const safeBytes = Math.max(1024, Number.isFinite(originalBytes) ? originalBytes : 1024);
  const srcArea = Math.max(1, srcW * srcH);
  const dstArea = Math.max(1, dstW * dstH);
  const areaRatio = dstArea / srcArea;
  // Compression scales slightly sub-linearly with pixel area
  const pixelScale = Math.pow(areaRatio, 0.92);

  const dstMime = resolveOutputFormat(outputSetting, sourceMime);
  const formatFactor = FORMAT_BYTE_FACTORS[dstMime] / FORMAT_BYTE_FACTORS[sourceMime];

  const q = clamp(qualityPct, MIN_QUALITY_PCT, MAX_QUALITY_PCT);
  const qualityFactor = dstMime === 'image/png' ? 1 : 0.32 + Math.pow(q / 100, 1.8) * 0.92;

  return Math.max(1024, Math.round(safeBytes * pixelScale * formatFactor * qualityFactor));
}

export function computeBatchSavings(items: readonly BatchItemMetrics[]): BatchSavingsSummary {
  let totalOriginalPixels = 0;
  let totalTargetPixels = 0;
  let totalOriginalBytes = 0;
  let totalOutputBytes = 0;
  let resizedCount = 0;
  let skippedCount = 0;

  for (const item of items) {
    totalOriginalPixels += Math.max(0, item.sourceWidth) * Math.max(0, item.sourceHeight);
    totalTargetPixels += Math.max(0, item.targetWidth) * Math.max(0, item.targetHeight);
    totalOriginalBytes += Math.max(0, item.originalBytes);
    totalOutputBytes += Math.max(0, item.outputBytes);
    if (item.skippedUpscale) skippedCount += 1;
    else resizedCount += 1;
  }

  const pixelReductionPct =
    totalOriginalPixels > 0
      ? ((totalOriginalPixels - totalTargetPixels) / totalOriginalPixels) * 100
      : 0;
  const byteSavingsBytes = totalOriginalBytes - totalOutputBytes;
  const byteSavingsPct = totalOriginalBytes > 0 ? (byteSavingsBytes / totalOriginalBytes) * 100 : 0;

  return {
    totalOriginalPixels,
    totalTargetPixels,
    pixelReductionPct,
    totalOriginalBytes,
    totalOutputBytes,
    byteSavingsBytes,
    byteSavingsPct,
    resizedCount,
    skippedCount,
  };
}

// IEEE 802.3 CRC-32 lookup table (polynomial 0xEDB88320)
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

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function dateToDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

/**
 * Zero-dependency pure-TS UTF-8 STORE (uncompressed) ZIP archive writer.
 * Uses UTF-8 general-purpose flag (bit 11 = 0x0800) and IEEE 802.3 CRC-32.
 */
export function createStoreZip(entries: readonly ZipEntry[]): Uint8Array {
  if (entries.length > 0xffff) {
    throw new RangeError('ZIP archive supports at most 65,535 entries.');
  }

  const encoder = new TextEncoder();
  const now = new Date();

  type PreparedEntry = {
    nameBytes: Uint8Array;
    data: Uint8Array;
    crc: number;
    dosTime: number;
    dosDate: number;
    localHeaderOffset: number;
  };

  const prepared: PreparedEntry[] = [];
  let localSectionSize = 0;
  let centralDirSize = 0;

  for (const entry of entries) {
    const cleanName = entry.name.replace(/^[/\\]+/, '') || 'file';
    const nameBytes = encoder.encode(cleanName);
    const { dosTime, dosDate } = dateToDosDateTime(entry.modifiedAt ?? now);
    const crc = crc32(entry.data);
    prepared.push({
      nameBytes,
      data: entry.data,
      crc,
      dosTime,
      dosDate,
      localHeaderOffset: localSectionSize,
    });
    localSectionSize += 30 + nameBytes.length + entry.data.length;
    centralDirSize += 46 + nameBytes.length;
  }

  const totalSize = localSectionSize + centralDirSize + 22;
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer, out.byteOffset, out.byteLength);

  let offset = 0;
  for (const item of prepared) {
    // Local file header signature
    view.setUint32(offset, 0x04034b50, true);
    view.setUint16(offset + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(offset + 6, 0x0800, true); // General purpose flag: UTF-8
    view.setUint16(offset + 8, 0, true); // Compression method: STORE (0)
    view.setUint16(offset + 10, item.dosTime, true);
    view.setUint16(offset + 12, item.dosDate, true);
    view.setUint32(offset + 14, item.crc, true);
    view.setUint32(offset + 18, item.data.length, true); // Compressed size
    view.setUint32(offset + 22, item.data.length, true); // Uncompressed size
    view.setUint16(offset + 26, item.nameBytes.length, true);
    view.setUint16(offset + 28, 0, true); // Extra field length
    out.set(item.nameBytes, offset + 30);
    offset += 30 + item.nameBytes.length;
    out.set(item.data, offset);
    offset += item.data.length;
  }

  const centralDirOffset = offset;
  for (const item of prepared) {
    // Central directory file header signature
    view.setUint32(offset, 0x02014b50, true);
    view.setUint16(offset + 4, 20, true); // Version made by
    view.setUint16(offset + 6, 20, true); // Version needed to extract
    view.setUint16(offset + 8, 0x0800, true); // UTF-8 flag
    view.setUint16(offset + 10, 0, true); // STORE method
    view.setUint16(offset + 12, item.dosTime, true);
    view.setUint16(offset + 14, item.dosDate, true);
    view.setUint32(offset + 16, item.crc, true);
    view.setUint32(offset + 20, item.data.length, true);
    view.setUint32(offset + 24, item.data.length, true);
    view.setUint16(offset + 28, item.nameBytes.length, true);
    view.setUint16(offset + 30, 0, true); // Extra field length
    view.setUint16(offset + 32, 0, true); // File comment length
    view.setUint16(offset + 34, 0, true); // Disk number start
    view.setUint16(offset + 36, 0, true); // Internal file attributes
    view.setUint32(offset + 38, 0, true); // External file attributes
    view.setUint32(offset + 42, item.localHeaderOffset, true);
    out.set(item.nameBytes, offset + 46);
    offset += 46 + item.nameBytes.length;
  }

  // End of central directory record
  view.setUint32(offset, 0x06054b50, true);
  view.setUint16(offset + 4, 0, true); // Disk number
  view.setUint16(offset + 6, 0, true); // Disk with CD
  view.setUint16(offset + 8, prepared.length, true); // Entries on this disk
  view.setUint16(offset + 10, prepared.length, true); // Total entries
  view.setUint32(offset + 12, centralDirSize, true); // CD size
  view.setUint32(offset + 16, centralDirOffset, true); // CD offset
  view.setUint16(offset + 20, 0, true); // Comment length

  return out;
}
