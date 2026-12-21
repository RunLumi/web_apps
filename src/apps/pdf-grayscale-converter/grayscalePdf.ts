export type GrayscaleMode =
  | 'ink-saver'
  | 'luminance'
  | 'rec601'
  | 'high-contrast-bw'
  | 'adaptive-bw'
  | 'channel-red'
  | 'channel-green'
  | 'channel-blue';

export type DpiOption = 96 | 144 | 200 | 300;
export type OutputFormat = 'jpeg' | 'png';

export type GrayscaleOptions = {
  mode: GrayscaleMode;
  threshold: number;
  gamma: number;
  contrast: number;
  whiteClip: number;
  adaptiveBlockSize: number;
  adaptiveSensitivity: number;
};

export type CmykCoverage = {
  c: number;
  m: number;
  y: number;
  k: number;
  total: number;
};

export type InkCoverageReport = {
  colorCmyk: CmykCoverage;
  grayK: number;
  savedPercent: number;
  savedAbsolute: number;
  colorCostPer100: number;
  grayCostPer100: number;
  savingsPer100: number;
  isPureBw: boolean;
};

export type HistogramBuckets = {
  colorBins: number[];
  grayBins: number[];
  maxCount: number;
  totalPixels: number;
  pureWhiteShare: number;
  pureBlackShare: number;
};

export type PixelBuffer = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

export type ParsedPageRange = {
  pages: number[];
  normalized: string;
  error: 'empty' | 'syntax' | 'outOfRange' | null;
  invalidToken?: string;
};

export type PageMetrics = {
  pageNumber: number;
  ink: InkCoverageReport;
  histogram: HistogramBuckets;
  sourceWidthPx: number;
  sourceHeightPx: number;
};

export type AggregateSummary = {
  pagesCount: number;
  avgColorInk: number;
  avgGrayInk: number;
  avgSavedPercent: number;
  totalColorCostPer100: number;
  totalGrayCostPer100: number;
  totalSavingsPer100: number;
  pureWhiteShare: number;
  pureBlackShare: number;
};

export const GRAYSCALE_MODES: readonly GrayscaleMode[] = [
  'ink-saver',
  'luminance',
  'rec601',
  'high-contrast-bw',
  'adaptive-bw',
  'channel-red',
  'channel-green',
  'channel-blue',
];

export const DPI_OPTIONS: readonly DpiOption[] = [96, 144, 200, 300];
export const HISTOGRAM_BUCKET_COUNT = 16;
export const MAX_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_PAGES_PROCESS = 100;
export const MAX_CANVAS_SIDE_PX = 4096;
export const DEFAULT_COLOR_COST_PER_PAGE = 0.12;
export const DEFAULT_SAMPLE_FILENAME = 'lumi-color-report-sample.pdf';

export const DEFAULT_OPTIONS: GrayscaleOptions = {
  mode: 'ink-saver',
  threshold: 145,
  gamma: 1.0,
  contrast: 12,
  whiteClip: 224,
  adaptiveBlockSize: 17,
  adaptiveSensitivity: 0.12,
};

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clampByte(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(255, Math.max(0, Math.round(value)));
}

export function isBinaryMode(mode: GrayscaleMode): boolean {
  return mode === 'high-contrast-bw' || mode === 'adaptive-bw';
}

export function sanitizeOptions(raw: Partial<GrayscaleOptions>): GrayscaleOptions {
  const mode: GrayscaleMode =
    raw.mode && GRAYSCALE_MODES.includes(raw.mode) ? raw.mode : DEFAULT_OPTIONS.mode;

  const threshold = Math.round(clampNumber(raw.threshold ?? DEFAULT_OPTIONS.threshold, 60, 220));
  const gamma = Number(clampNumber(raw.gamma ?? DEFAULT_OPTIONS.gamma, 0.5, 2.2).toFixed(2));
  const contrast = Math.round(clampNumber(raw.contrast ?? DEFAULT_OPTIONS.contrast, -50, 80));
  const whiteClip = Math.round(clampNumber(raw.whiteClip ?? DEFAULT_OPTIONS.whiteClip, 160, 255));

  const rawBlock = Math.round(
    clampNumber(raw.adaptiveBlockSize ?? DEFAULT_OPTIONS.adaptiveBlockSize, 7, 41),
  );
  const adaptiveBlockSize = rawBlock % 2 === 0 ? Math.min(41, rawBlock + 1) : rawBlock;
  const adaptiveSensitivity = Number(
    clampNumber(raw.adaptiveSensitivity ?? DEFAULT_OPTIONS.adaptiveSensitivity, 0.02, 0.35).toFixed(
      2,
    ),
  );

  return {
    mode,
    threshold,
    gamma,
    contrast,
    whiteClip,
    adaptiveBlockSize,
    adaptiveSensitivity,
  };
}

export function rgbToCmyk(
  r: number,
  g: number,
  b: number,
): { c: number; m: number; y: number; k: number } {
  const rf = clampNumber(r, 0, 255) / 255;
  const gf = clampNumber(g, 0, 255) / 255;
  const bf = clampNumber(b, 0, 255) / 255;
  const maxVal = Math.max(rf, gf, bf);
  const k = 1 - maxVal;

  if (k >= 1 - 1e-9) {
    return { c: 0, m: 0, y: 0, k: 1 };
  }

  const denom = 1 - k;
  return {
    c: (1 - rf - k) / denom,
    m: (1 - gf - k) / denom,
    y: (1 - bf - k) / denom,
    k,
  };
}

export function rawChannelLuma(r: number, g: number, b: number, mode: GrayscaleMode): number {
  switch (mode) {
    case 'rec601':
      return 0.299 * r + 0.587 * g + 0.114 * b;
    case 'channel-red':
      return r;
    case 'channel-green':
      return g;
    case 'channel-blue':
      return b;
    case 'ink-saver':
    case 'luminance':
    case 'high-contrast-bw':
    case 'adaptive-bw':
    default:
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
}

export function applyToneAdjustments(
  luma: number,
  opts: GrayscaleOptions,
  applyWhiteClip = true,
): number {
  let value = clampNumber(luma, 0, 255);

  if (opts.mode === 'ink-saver') {
    value = Math.pow(value / 255, 0.72) * 255;
  }

  if (opts.contrast !== 0) {
    const c = opts.contrast;
    const factor = (259 * (c + 255)) / (255 * (259 - c));
    value = factor * (value - 128) + 128;
    value = clampNumber(value, 0, 255);
  }

  if (Math.abs(opts.gamma - 1) > 1e-4) {
    value = Math.pow(value / 255, 1 / opts.gamma) * 255;
    value = clampNumber(value, 0, 255);
  }

  if (applyWhiteClip) {
    const effectiveClip = opts.mode === 'ink-saver' ? Math.min(opts.whiteClip, 212) : opts.whiteClip;
    if (effectiveClip < 255 && value >= effectiveClip) {
      return 255;
    }
  }

  return clampByte(value);
}

/**
 * O(W*H) Sauvola local adaptive thresholding using integral images.
 * Removes uneven scanner lighting & paper shadows while keeping text razor-sharp.
 */
export function computeAdaptiveThresholdBuffer(
  gray: Uint8Array,
  width: number,
  height: number,
  blockSize: number,
  sensitivity: number,
): Uint8Array {
  const out = new Uint8Array(width * height);
  if (width <= 0 || height <= 0) return out;

  const stride = width + 1;
  const integral = new Float64Array(stride * (height + 1));
  const integralSq = new Float64Array(stride * (height + 1));

  for (let y = 0; y < height; y += 1) {
    let rowSum = 0;
    let rowSumSq = 0;
    const rowOffset = (y + 1) * stride;
    const prevOffset = y * stride;
    const srcOffset = y * width;

    for (let x = 0; x < width; x += 1) {
      const v = gray[srcOffset + x];
      rowSum += v;
      rowSumSq += v * v;
      integral[rowOffset + x + 1] = integral[prevOffset + x + 1] + rowSum;
      integralSq[rowOffset + x + 1] = integralSq[prevOffset + x + 1] + rowSumSq;
    }
  }

  const radius = Math.floor(Math.max(3, blockSize) / 2);

  for (let y = 0; y < height; y += 1) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    const topOffset = y0 * stride;
    const bottomOffset = (y1 + 1) * stride;
    const rowStart = y * width;

    for (let x = 0; x < width; x += 1) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);
      const count = (x1 - x0 + 1) * (y1 - y0 + 1);

      const sum =
        integral[bottomOffset + x1 + 1] -
        integral[topOffset + x1 + 1] -
        integral[bottomOffset + x0] +
        integral[topOffset + x0];

      const sumSq =
        integralSq[bottomOffset + x1 + 1] -
        integralSq[topOffset + x1 + 1] -
        integralSq[bottomOffset + x0] +
        integralSq[topOffset + x0];

      const mean = sum / count;
      const variance = Math.max(0, sumSq / count - mean * mean);
      const stdDev = Math.sqrt(variance);

      const threshold = mean * (1 + sensitivity * (stdDev / 128 - 1));
      const pixel = gray[rowStart + x];
      // Preserve solid dark regions while turning shadowed paper cleanly white.
      out[rowStart + x] = pixel <= 24 ? 0 : pixel >= threshold ? 255 : 0;
    }
  }

  return out;
}

export function buildHistogramFromBins(
  colorBinsRaw: Uint32Array,
  grayBinsRaw: Uint32Array,
  totalPixels: number,
  pureWhiteCount: number,
  pureBlackCount: number,
): HistogramBuckets {
  const bucketWidth = 256 / HISTOGRAM_BUCKET_COUNT;
  const colorBins: number[] = [];
  const grayBins: number[] = [];
  let maxCount = 0;

  for (let b = 0; b < HISTOGRAM_BUCKET_COUNT; b += 1) {
    const start = b * bucketWidth;
    const end = start + bucketWidth;
    let cSum = 0;
    let gSum = 0;
    for (let i = start; i < end; i += 1) {
      cSum += colorBinsRaw[i];
      gSum += grayBinsRaw[i];
    }
    colorBins.push(cSum);
    grayBins.push(gSum);
    if (cSum > maxCount) maxCount = cSum;
    if (gSum > maxCount) maxCount = gSum;
  }

  return {
    colorBins,
    grayBins,
    maxCount,
    totalPixels,
    pureWhiteShare: totalPixels > 0 ? pureWhiteCount / totalPixels : 0,
    pureBlackShare: totalPixels > 0 ? pureBlackCount / totalPixels : 0,
  };
}

export function calculateCostEstimate(
  colorTotalPercent: number,
  grayKPercent: number,
  costPerColorPage: number,
): { colorCostPer100: number; grayCostPer100: number; savingsPer100: number } {
  const safeCost = clampNumber(costPerColorPage, 0.01, 5.0);
  const colorCostPer100 = Number((safeCost * 100).toFixed(2));
  const ratio = colorTotalPercent > 0 ? grayKPercent / colorTotalPercent : 0;
  const clampedRatio = clampNumber(ratio, 0, 1);
  const grayCostPer100 = Number((colorCostPer100 * clampedRatio).toFixed(2));
  const savingsPer100 = Number(Math.max(0, colorCostPer100 - grayCostPer100).toFixed(2));
  return { colorCostPer100, grayCostPer100, savingsPer100 };
}

export function convertImageToGrayscale(
  src: PixelBuffer,
  rawOptions: Partial<GrayscaleOptions>,
  costPerColorPage = DEFAULT_COLOR_COST_PER_PAGE,
): { output: PixelBuffer; ink: InkCoverageReport; histogram: HistogramBuckets } {
  const width = Math.max(0, Math.floor(src.width));
  const height = Math.max(0, Math.floor(src.height));
  const pixelCount = width * height;
  const expectedLength = pixelCount * 4;

  if (pixelCount === 0 || src.data.length < expectedLength) {
    throw new Error('Invalid pixel buffer dimensions for grayscale conversion.');
  }

  const opts = sanitizeOptions(rawOptions);
  const outputData = new Uint8ClampedArray(expectedLength);
  const colorBinsRaw = new Uint32Array(256);
  const grayBinsRaw = new Uint32Array(256);

  let sumC = 0;
  let sumM = 0;
  let sumY = 0;
  let sumK = 0;

  const intermediate = opts.mode === 'adaptive-bw' ? new Uint8Array(pixelCount) : null;

  for (let i = 0; i < pixelCount; i += 1) {
    const idx = i * 4;
    const rawR = src.data[idx];
    const rawG = src.data[idx + 1];
    const rawB = src.data[idx + 2];
    const alpha = src.data[idx + 3];

    // Composite against white paper for accurate ink & luminance calculation.
    const af = alpha / 255;
    const r = rawR * af + 255 * (1 - af);
    const g = rawG * af + 255 * (1 - af);
    const b = rawB * af + 255 * (1 - af);

    const cmyk = rgbToCmyk(r, g, b);
    sumC += cmyk.c;
    sumM += cmyk.m;
    sumY += cmyk.y;
    sumK += cmyk.k;

    const refLuma = clampByte(0.2126 * r + 0.7152 * g + 0.0722 * b);
    colorBinsRaw[refLuma] += 1;

    const baseLuma = rawChannelLuma(r, g, b, opts.mode);
    if (intermediate) {
      intermediate[i] = applyToneAdjustments(baseLuma, opts, false);
    } else if (opts.mode === 'high-contrast-bw') {
      const pre = applyToneAdjustments(baseLuma, opts, false);
      const bw = pre >= opts.threshold ? 255 : 0;
      outputData[idx] = bw;
      outputData[idx + 1] = bw;
      outputData[idx + 2] = bw;
      outputData[idx + 3] = alpha;
    } else {
      const adjusted = applyToneAdjustments(baseLuma, opts, true);
      outputData[idx] = adjusted;
      outputData[idx + 1] = adjusted;
      outputData[idx + 2] = adjusted;
      outputData[idx + 3] = alpha;
    }
  }

  if (intermediate) {
    const adaptive = computeAdaptiveThresholdBuffer(
      intermediate,
      width,
      height,
      opts.adaptiveBlockSize,
      opts.adaptiveSensitivity,
    );
    for (let i = 0; i < pixelCount; i += 1) {
      const idx = i * 4;
      const bw = adaptive[i];
      outputData[idx] = bw;
      outputData[idx + 1] = bw;
      outputData[idx + 2] = bw;
      outputData[idx + 3] = src.data[idx + 3];
    }
  }

  let sumGrayK = 0;
  let pureWhiteCount = 0;
  let pureBlackCount = 0;

  for (let i = 0; i < pixelCount; i += 1) {
    const idx = i * 4;
    const af = outputData[idx + 3] / 255;
    const compositeGray = outputData[idx] * af + 255 * (1 - af);
    const roundedGray = clampByte(compositeGray);
    grayBinsRaw[roundedGray] += 1;
    sumGrayK += 1 - compositeGray / 255;
    if (roundedGray === 255) pureWhiteCount += 1;
    if (roundedGray === 0) pureBlackCount += 1;
  }

  const cPct = Number(((sumC / pixelCount) * 100).toFixed(2));
  const mPct = Number(((sumM / pixelCount) * 100).toFixed(2));
  const yPct = Number(((sumY / pixelCount) * 100).toFixed(2));
  const kPct = Number(((sumK / pixelCount) * 100).toFixed(2));
  const colorTotal = Number((cPct + mPct + yPct + kPct).toFixed(2));
  const grayKPct = Number(((sumGrayK / pixelCount) * 100).toFixed(2));

  const savedAbsolute = Number(Math.max(0, colorTotal - grayKPct).toFixed(2));
  const savedPercent =
    colorTotal > 0 ? clampNumber((colorTotal - grayKPct) / colorTotal, 0, 1) : 0;

  const costs = calculateCostEstimate(colorTotal, grayKPct, costPerColorPage);

  return {
    output: { data: outputData, width, height },
    ink: {
      colorCmyk: { c: cPct, m: mPct, y: yPct, k: kPct, total: colorTotal },
      grayK: grayKPct,
      savedPercent,
      savedAbsolute,
      colorCostPer100: costs.colorCostPer100,
      grayCostPer100: costs.grayCostPer100,
      savingsPer100: costs.savingsPer100,
      isPureBw: isBinaryMode(opts.mode),
    },
    histogram: buildHistogramFromBins(
      colorBinsRaw,
      grayBinsRaw,
      pixelCount,
      pureWhiteCount,
      pureBlackCount,
    ),
  };
}

export function parsePageRange(input: string, totalPages: number): ParsedPageRange {
  if (!Number.isInteger(totalPages) || totalPages <= 0) {
    return { pages: [], normalized: '', error: 'empty' };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    const allPages = Array.from({ length: totalPages }, (_, i) => i + 1);
    return {
      pages: allPages,
      normalized: totalPages === 1 ? '1' : `1-${totalPages}`,
      error: null,
    };
  }

  const tokens = trimmed.split(/[\s,;]+/).filter(Boolean);
  const selected = new Set<number>();

  for (const token of tokens) {
    const singleMatch = /^(\d+)$/.exec(token);
    if (singleMatch) {
      const page = Number(singleMatch[1]);
      if (page < 1 || page > totalPages) {
        return { pages: [], normalized: '', error: 'outOfRange', invalidToken: token };
      }
      selected.add(page);
      continue;
    }

    const rangeMatch = /^(\d+)-(\d+)$/.exec(token);
    if (rangeMatch) {
      const rawStart = Number(rangeMatch[1]);
      const rawEnd = Number(rangeMatch[2]);
      const start = Math.min(rawStart, rawEnd);
      const end = Math.max(rawStart, rawEnd);
      if (start < 1 || end > totalPages) {
        return { pages: [], normalized: '', error: 'outOfRange', invalidToken: token };
      }
      for (let p = start; p <= end; p += 1) {
        selected.add(p);
      }
      continue;
    }

    return { pages: [], normalized: '', error: 'syntax', invalidToken: token };
  }

  const pages = [...selected].sort((a, b) => a - b);
  return {
    pages,
    normalized: compressPageList(pages),
    error: null,
  };
}

function compressPageList(pages: readonly number[]): string {
  if (pages.length === 0) return '';
  const parts: string[] = [];
  let start = pages[0];
  let prev = pages[0];

  for (let i = 1; i < pages.length; i += 1) {
    const curr = pages[i];
    if (curr === prev + 1) {
      prev = curr;
    } else {
      parts.push(start === prev ? String(start) : `${start}-${prev}`);
      start = curr;
      prev = curr;
    }
  }
  parts.push(start === prev ? String(start) : `${start}-${prev}`);
  return parts.join(', ');
}

export function computeCanvasDimensions(
  pageWidthPt: number,
  pageHeightPt: number,
  dpi: DpiOption,
): { widthPx: number; heightPx: number; scale: number } {
  const safeW = Math.max(1, pageWidthPt);
  const safeH = Math.max(1, pageHeightPt);
  const rawScale = dpi / 72;
  const maxRawSide = Math.max(safeW * rawScale, safeH * rawScale);
  const capRatio = maxRawSide > MAX_CANVAS_SIDE_PX ? MAX_CANVAS_SIDE_PX / maxRawSide : 1;
  const scale = rawScale * capRatio;
  return {
    widthPx: Math.max(1, Math.round(safeW * scale)),
    heightPx: Math.max(1, Math.round(safeH * scale)),
    scale,
  };
}

export function sanitizeOutputFilename(filename: string, mode: GrayscaleMode): string {
  const base = filename
    .trim()
    .replace(/\.pdf$/i, '')
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const cleanBase = base || 'document';
  const suffix = isBinaryMode(mode) ? 'bw' : mode === 'ink-saver' ? 'ink-saver' : 'grayscale';
  return `${cleanBase}-${suffix}.pdf`;
}

export function aggregatePageMetrics(metrics: readonly PageMetrics[]): AggregateSummary {
  if (metrics.length === 0) {
    return {
      pagesCount: 0,
      avgColorInk: 0,
      avgGrayInk: 0,
      avgSavedPercent: 0,
      totalColorCostPer100: 0,
      totalGrayCostPer100: 0,
      totalSavingsPer100: 0,
      pureWhiteShare: 0,
      pureBlackShare: 0,
    };
  }

  const colorTotals: number[] = metrics.map((m) => m.ink.colorCmyk.total);
  const grayTotals: number[] = metrics.map((m) => m.ink.grayK);
  const colorCosts: number[] = metrics.map((m) => m.ink.colorCostPer100);
  const grayCosts: number[] = metrics.map((m) => m.ink.grayCostPer100);
  const whiteShares: number[] = metrics.map((m) => m.histogram.pureWhiteShare);
  const blackShares: number[] = metrics.map((m) => m.histogram.pureBlackShare);

  const count = metrics.length;
  const avgColorInk = colorTotals.reduce((acc, v) => acc + v, 0) / count;
  const avgGrayInk = grayTotals.reduce((acc, v) => acc + v, 0) / count;
  const avgColorCost = colorCosts.reduce((acc, v) => acc + v, 0) / count;
  const avgGrayCost = grayCosts.reduce((acc, v) => acc + v, 0) / count;
  const avgWhite = whiteShares.reduce((acc, v) => acc + v, 0) / count;
  const avgBlack = blackShares.reduce((acc, v) => acc + v, 0) / count;

  const avgSavedPercent =
    avgColorInk > 0 ? clampNumber((avgColorInk - avgGrayInk) / avgColorInk, 0, 1) : 0;

  return {
    pagesCount: count,
    avgColorInk: Number(avgColorInk.toFixed(2)),
    avgGrayInk: Number(avgGrayInk.toFixed(2)),
    avgSavedPercent,
    totalColorCostPer100: Number(avgColorCost.toFixed(2)),
    totalGrayCostPer100: Number(avgGrayCost.toFixed(2)),
    totalSavingsPer100: Number(Math.max(0, avgColorCost - avgGrayCost).toFixed(2)),
    pureWhiteShare: avgWhite,
    pureBlackShare: avgBlack,
  };
}
