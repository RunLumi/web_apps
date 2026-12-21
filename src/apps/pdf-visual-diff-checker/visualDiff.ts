/**
 * Pure TypeScript pixel-by-pixel visual diff engine, connected-component
 * bounding-box detector, batch page alignment summarizer, and report builders.
 * Zero React, DOM, fetch, storage, or pdf-lib dependencies.
 */

export type DiffViewMode = 'side-by-side' | 'onion-skin' | 'diff-heatmap' | 'overlay-red-blue';
export type RenderDiffMode = 'diff-heatmap' | 'overlay-red-blue';
export type PageDiffStatus = 'identical' | 'minor' | 'changed' | 'added' | 'removed';
export type RegionKind = 'added' | 'removed' | 'modified';

export type RgbaImage = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

export type BoundingBox = {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  normX: number;
  normY: number;
  normWidth: number;
  normHeight: number;
  intensity: number;
  changedPixels: number;
  kind: RegionKind;
};

export type PixelDiffOptions = {
  threshold?: number;
  mode?: RenderDiffMode;
  gridCols?: number;
  gridRows?: number;
  cellActiveFraction?: number;
  mergeAdjacent?: boolean;
};

export type PixelDiffMetrics = {
  width: number;
  height: number;
  dimensionMismatch: boolean;
  changedPixels: number;
  totalPixels: number;
  changeFraction: number;
  similarityFraction: number;
  addedInkPixels: number;
  removedInkPixels: number;
  meanDelta: number;
  maxDelta: number;
  thresholdUsed: number;
  effectiveColorDistance: number;
  regions: BoundingBox[];
  status: PageDiffStatus;
};

export type PixelDiffResult = PixelDiffMetrics & {
  output: Uint8ClampedArray;
  heatmapOutput: Uint8ClampedArray;
  overlayOutput: Uint8ClampedArray;
};

export type PageSummaryInput = {
  pageNumber: number;
  status: PageDiffStatus;
  similarityFraction: number;
  changeFraction: number;
  changedPixels: number;
  totalPixels: number;
  addedInkPixels: number;
  removedInkPixels: number;
  meanDelta: number;
  widthA: number | null;
  heightA: number | null;
  widthB: number | null;
  heightB: number | null;
  regions: BoundingBox[];
};

export type BatchDiffSummary = {
  totalPagesA: number;
  totalPagesB: number;
  alignedPageCount: number;
  identicalPages: number;
  minorPages: number;
  changedPages: number;
  addedPages: number;
  removedPages: number;
  overallSimilarityFraction: number;
  overallChangeFraction: number;
  totalChangedPixels: number;
  totalPixels: number;
  totalRegions: number;
  totalAddedInkPixels: number;
  totalRemovedInkPixels: number;
  pages: PageSummaryInput[];
};

export type ReportMeta = {
  fileAName: string;
  fileBName: string;
  dpi: number;
  threshold: number;
  generatedAtIso?: string;
};

export const MIN_THRESHOLD = 0;
export const MAX_THRESHOLD = 100;
export const DEFAULT_THRESHOLD = 18;
export const DEFAULT_GRID_COLS = 24;
export const DEFAULT_GRID_ROWS = 32;
export const DEFAULT_CELL_ACTIVE_FRACTION = 0.015;
export const MINOR_CHANGE_THRESHOLD = 0.005;
export const MAX_IMAGE_DIM = 6000;
export const MAX_CANVAS_PIXELS = 12_000_000;
export const MAX_PDF_BYTES = 80 * 1024 * 1024;
export const MAX_COMPARE_PAGES = 60;
export const DPI_OPTIONS = [72, 108, 144, 192] as const;
export type DpiOption = (typeof DPI_OPTIONS)[number];

const MAX_DISTANCE_SCALE = 180;
const INK_DELTA_EPSILON = 12;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function pixelLuminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Maps a 0..100 sensitivity threshold to a Euclidean RGB distance cutoff.
 * White (255,255,255) vs black (0,0,0) has distance ~441.67, so strong ink
 * changes remain visible even at maximum threshold while anti-aliasing halos
 * (~15-30 distance) are suppressed around threshold 15-25.
 */
export function thresholdToDistance(threshold: number): number {
  const clamped = clamp(threshold, MIN_THRESHOLD, MAX_THRESHOLD);
  return (clamped / MAX_THRESHOLD) * MAX_DISTANCE_SCALE;
}

export function validateRgbaImage(image: RgbaImage, label: string): void {
  if (!image || typeof image !== 'object') {
    throw new Error(`${label} image is required.`);
  }
  const { width, height, data } = image;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error(`${label} image dimensions must be positive integers.`);
  }
  if (width > MAX_IMAGE_DIM || height > MAX_IMAGE_DIM) {
    throw new Error(`${label} image dimensions exceed maximum (${MAX_IMAGE_DIM} px).`);
  }
  if (width * height > MAX_CANVAS_PIXELS) {
    throw new Error(`${label} image exceeds maximum pixel budget.`);
  }
  const expected = width * height * 4;
  if (!(data instanceof Uint8ClampedArray) || data.length !== expected) {
    throw new Error(`${label} image buffer length must equal ${expected} bytes.`);
  }
}

export function classifyPageStatus(
  changeFraction: number,
  hasA: boolean,
  hasB: boolean,
): PageDiffStatus {
  if (!hasA && hasB) return 'added';
  if (hasA && !hasB) return 'removed';
  if (changeFraction <= 0) return 'identical';
  if (changeFraction <= MINOR_CHANGE_THRESHOLD) return 'minor';
  return 'changed';
}

function sampleCompositedRgb(
  img: RgbaImage,
  x: number,
  y: number,
  out: [number, number, number],
): void {
  if (x >= img.width || y >= img.height) {
    out[0] = 255;
    out[1] = 255;
    out[2] = 255;
    return;
  }
  const idx = (y * img.width + x) * 4;
  const r = img.data[idx];
  const g = img.data[idx + 1];
  const b = img.data[idx + 2];
  const a = img.data[idx + 3] / 255;
  out[0] = Math.round(r * a + 255 * (1 - a));
  out[1] = Math.round(g * a + 255 * (1 - a));
  out[2] = Math.round(b * a + 255 * (1 - a));
}

export function detectChangedRegions(
  changedMask: Uint8Array,
  addedMask: Uint8Array,
  removedMask: Uint8Array,
  width: number,
  height: number,
  options?: {
    gridCols?: number;
    gridRows?: number;
    cellActiveFraction?: number;
    mergeAdjacent?: boolean;
  },
): BoundingBox[] {
  const cols = Math.round(clamp(options?.gridCols ?? DEFAULT_GRID_COLS, 4, 64));
  const rows = Math.round(clamp(options?.gridRows ?? DEFAULT_GRID_ROWS, 4, 64));
  const activeFrac = clamp(options?.cellActiveFraction ?? DEFAULT_CELL_ACTIVE_FRACTION, 0.001, 0.9);
  const mergeAdjacent = options?.mergeAdjacent ?? true;

  const cellW = width / cols;
  const cellH = height / rows;
  const totalCells = cols * rows;

  const cellChanged = new Uint32Array(totalCells);
  const cellAdded = new Uint32Array(totalCells);
  const cellRemoved = new Uint32Array(totalCells);
  const cellArea = new Uint32Array(totalCells);
  const cellMinX = new Int32Array(totalCells).fill(width);
  const cellMinY = new Int32Array(totalCells).fill(height);
  const cellMaxX = new Int32Array(totalCells).fill(-1);
  const cellMaxY = new Int32Array(totalCells).fill(-1);

  for (let y = 0; y < height; y += 1) {
    const rowIdx = Math.min(rows - 1, Math.floor(y / cellH));
    const rowOffset = y * width;
    for (let x = 0; x < width; x += 1) {
      const colIdx = Math.min(cols - 1, Math.floor(x / cellW));
      const c = rowIdx * cols + colIdx;
      cellArea[c] += 1;
      const p = rowOffset + x;
      if (changedMask[p] === 1) {
        cellChanged[c] += 1;
        if (addedMask[p] === 1) cellAdded[c] += 1;
        if (removedMask[p] === 1) cellRemoved[c] += 1;
        if (x < cellMinX[c]) cellMinX[c] = x;
        if (y < cellMinY[c]) cellMinY[c] = y;
        if (x > cellMaxX[c]) cellMaxX[c] = x;
        if (y > cellMaxY[c]) cellMaxY[c] = y;
      }
    }
  }

  const active = new Uint8Array(totalCells);
  for (let c = 0; c < totalCells; c += 1) {
    if (cellArea[c] === 0 || cellChanged[c] === 0) continue;
    const minNeeded = Math.max(1, Math.ceil(cellArea[c] * activeFrac));
    if (cellChanged[c] >= minNeeded) {
      active[c] = 1;
    }
  }

  const visited = new Uint8Array(totalCells);
  const boxes: BoundingBox[] = [];

  for (let start = 0; start < totalCells; start += 1) {
    if (active[start] === 0 || visited[start] === 1) continue;

    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    let changedSum = 0;
    let addedSum = 0;
    let removedSum = 0;

    if (mergeAdjacent) {
      const queue: number[] = [start];
      visited[start] = 1;

      while (queue.length > 0) {
        const cur = queue.shift()!;
        const cr = Math.floor(cur / cols);
        const cc = cur % cols;

        if (cellMinX[cur] < minX) minX = cellMinX[cur];
        if (cellMinY[cur] < minY) minY = cellMinY[cur];
        if (cellMaxX[cur] > maxX) maxX = cellMaxX[cur];
        if (cellMaxY[cur] > maxY) maxY = cellMaxY[cur];
        changedSum += cellChanged[cur];
        addedSum += cellAdded[cur];
        removedSum += cellRemoved[cur];

        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            if (dr === 0 && dc === 0) continue;
            const nr = cr + dr;
            const nc = cc + dc;
            if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
            const next = nr * cols + nc;
            if (active[next] === 1 && visited[next] === 0) {
              visited[next] = 1;
              queue.push(next);
            }
          }
        }
      }
    } else {
      visited[start] = 1;
      minX = cellMinX[start];
      minY = cellMinY[start];
      maxX = cellMaxX[start];
      maxY = cellMaxY[start];
      changedSum = cellChanged[start];
      addedSum = cellAdded[start];
      removedSum = cellRemoved[start];
    }

    if (maxX < minX || maxY < minY) continue;

    const boxW = maxX - minX + 1;
    const boxH = maxY - minY + 1;
    const boxArea = Math.max(1, boxW * boxH);

    let kind: RegionKind = 'modified';
    if (addedSum > 0 && removedSum === 0) {
      kind = 'added';
    } else if (removedSum > 0 && addedSum === 0) {
      kind = 'removed';
    } else if (addedSum > removedSum * 2) {
      kind = 'added';
    } else if (removedSum > addedSum * 2) {
      kind = 'removed';
    }

    boxes.push({
      id: 0,
      x: minX,
      y: minY,
      width: boxW,
      height: boxH,
      normX: roundTo(minX / width, 4),
      normY: roundTo(minY / height, 4),
      normWidth: roundTo(boxW / width, 4),
      normHeight: roundTo(boxH / height, 4),
      intensity: roundTo(clamp(changedSum / boxArea, 0, 1), 4),
      changedPixels: changedSum,
      kind,
    });
  }

  boxes.sort((a, b) => a.y - b.y || a.x - b.x);
  return boxes.map((box, index) => ({ ...box, id: index + 1 }));
}

/**
 * Computes pixel-by-pixel visual diff between two RGBA buffers.
 * Handles mismatched dimensions by aligning both at top-left (0, 0) on a union canvas.
 */
export function computePixelDiff(
  imgA: RgbaImage,
  imgB: RgbaImage,
  options?: PixelDiffOptions,
): PixelDiffResult {
  validateRgbaImage(imgA, 'Original');
  validateRgbaImage(imgB, 'Revised');

  const width = Math.max(imgA.width, imgB.width);
  const height = Math.max(imgA.height, imgB.height);
  if (width * height > MAX_CANVAS_PIXELS) {
    throw new Error('Combined union canvas exceeds maximum pixel budget.');
  }

  const thresholdUsed = roundTo(clamp(options?.threshold ?? DEFAULT_THRESHOLD, MIN_THRESHOLD, MAX_THRESHOLD), 2);
  const effectiveColorDistance = thresholdToDistance(thresholdUsed);
  const mode: RenderDiffMode = options?.mode ?? 'diff-heatmap';
  const dimensionMismatch = imgA.width !== imgB.width || imgA.height !== imgB.height;

  const totalPixels = width * height;
  const heatmapOutput = new Uint8ClampedArray(totalPixels * 4);
  const overlayOutput = new Uint8ClampedArray(totalPixels * 4);
  const changedMask = new Uint8Array(totalPixels);
  const addedMask = new Uint8Array(totalPixels);
  const removedMask = new Uint8Array(totalPixels);

  const rgbA: [number, number, number] = [255, 255, 255];
  const rgbB: [number, number, number] = [255, 255, 255];

  let changedPixels = 0;
  let addedInkPixels = 0;
  let removedInkPixels = 0;
  let deltaSum = 0;
  let maxDelta = 0;

  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * width;
    for (let x = 0; x < width; x += 1) {
      const p = rowOffset + x;
      const idx = p * 4;

      sampleCompositedRgb(imgA, x, y, rgbA);
      sampleCompositedRgb(imgB, x, y, rgbB);

      const dr = rgbB[0] - rgbA[0];
      const dg = rgbB[1] - rgbA[1];
      const db = rgbB[2] - rgbA[2];
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);

      deltaSum += dist;
      if (dist > maxDelta) maxDelta = dist;

      const lumA = pixelLuminance(rgbA[0], rgbA[1], rgbA[2]);
      const lumB = pixelLuminance(rgbB[0], rgbB[1], rgbB[2]);

      // Anaglyph red/blue overlay: identical shades cancel to neutral gray/black.
      const inkA = 1 - lumA / 255;
      const inkB = 1 - lumB / 255;
      overlayOutput[idx] = Math.round(255 * (1 - inkB));
      overlayOutput[idx + 1] = Math.round(255 * (1 - Math.max(inkA, inkB)));
      overlayOutput[idx + 2] = Math.round(255 * (1 - inkA));
      overlayOutput[idx + 3] = 255;

      const isChanged = thresholdUsed === 0 ? dist > 0 : dist > effectiveColorDistance;

      if (!isChanged) {
        // Dim unchanged grayscale so page context remains legible without visual noise.
        const avgLum = (lumA + lumB) * 0.5;
        const dimmed = Math.round(avgLum * 0.35 + 165);
        heatmapOutput[idx] = dimmed;
        heatmapOutput[idx + 1] = dimmed;
        heatmapOutput[idx + 2] = dimmed;
        heatmapOutput[idx + 3] = 255;
      } else {
        changedPixels += 1;
        changedMask[p] = 1;

        const lumDiff = lumB - lumA; // Negative means B is darker (added ink).
        const strength = clamp(0.45 + (dist / 441.67) * 0.55, 0.45, 1);

        if (lumDiff < -INK_DELTA_EPSILON) {
          // Added ink in Doc B -> vivid blue-indigo highlight.
          addedInkPixels += 1;
          addedMask[p] = 1;
          heatmapOutput[idx] = Math.round(255 * (1 - strength) + 29 * strength);
          heatmapOutput[idx + 1] = Math.round(255 * (1 - strength) + 78 * strength);
          heatmapOutput[idx + 2] = Math.round(255 * (1 - strength) + 216 * strength);
          heatmapOutput[idx + 3] = 255;
        } else if (lumDiff > INK_DELTA_EPSILON) {
          // Removed ink from Doc A -> crisp crimson-red highlight.
          removedInkPixels += 1;
          removedMask[p] = 1;
          heatmapOutput[idx] = Math.round(255 * (1 - strength) + 225 * strength);
          heatmapOutput[idx + 1] = Math.round(255 * (1 - strength) + 29 * strength);
          heatmapOutput[idx + 2] = Math.round(255 * (1 - strength) + 72 * strength);
          heatmapOutput[idx + 3] = 255;
        } else {
          // Hue/color shift with similar luminance -> crisp magenta highlight.
          heatmapOutput[idx] = Math.round(255 * (1 - strength) + 192 * strength);
          heatmapOutput[idx + 1] = Math.round(255 * (1 - strength) + 38 * strength);
          heatmapOutput[idx + 2] = Math.round(255 * (1 - strength) + 211 * strength);
          heatmapOutput[idx + 3] = 255;
        }
      }
    }
  }

  const changeFraction = totalPixels > 0 ? changedPixels / totalPixels : 0;
  const similarityFraction = clamp(1 - changeFraction, 0, 1);
  const meanDelta = totalPixels > 0 ? deltaSum / totalPixels : 0;

  const regions =
    changedPixels > 0
      ? detectChangedRegions(changedMask, addedMask, removedMask, width, height, {
          gridCols: options?.gridCols,
          gridRows: options?.gridRows,
          cellActiveFraction: options?.cellActiveFraction,
          mergeAdjacent: options?.mergeAdjacent,
        })
      : [];

  const status = classifyPageStatus(changeFraction, true, true);

  return {
    width,
    height,
    dimensionMismatch,
    changedPixels,
    totalPixels,
    changeFraction,
    similarityFraction,
    addedInkPixels,
    removedInkPixels,
    meanDelta: roundTo(meanDelta, 2),
    maxDelta: roundTo(maxDelta, 2),
    thresholdUsed,
    effectiveColorDistance: roundTo(effectiveColorDistance, 2),
    regions,
    status,
    output: mode === 'overlay-red-blue' ? overlayOutput : heatmapOutput,
    heatmapOutput,
    overlayOutput,
  };
}

export function summarizeBatchDiff(
  pages: readonly PageSummaryInput[],
  totalPagesA: number,
  totalPagesB: number,
): BatchDiffSummary {
  const pageCountA = Math.max(0, Math.floor(totalPagesA));
  const pageCountB = Math.max(0, Math.floor(totalPagesB));
  const alignedPageCount = Math.min(pageCountA, pageCountB);

  let identicalPages = 0;
  let minorPages = 0;
  let changedPages = 0;
  let addedPages = 0;
  let removedPages = 0;

  for (const page of pages) {
    if (page.status === 'identical') identicalPages += 1;
    else if (page.status === 'minor') minorPages += 1;
    else if (page.status === 'changed') changedPages += 1;
    else if (page.status === 'added') addedPages += 1;
    else if (page.status === 'removed') removedPages += 1;
  }

  const changedCounts: number[] = pages.map((p) => p.changedPixels);
  const totalPixelCounts: number[] = pages.map((p) => p.totalPixels);
  const regionCounts: number[] = pages.map((p) => p.regions.length);
  const addedInkCounts: number[] = pages.map((p) => p.addedInkPixels);
  const removedInkCounts: number[] = pages.map((p) => p.removedInkPixels);

  const totalChangedPixels = changedCounts.reduce((sum, n) => sum + n, 0);
  const totalPixels = totalPixelCounts.reduce((sum, n) => sum + n, 0);
  const totalRegions = regionCounts.reduce((sum, n) => sum + n, 0);
  const totalAddedInkPixels = addedInkCounts.reduce((sum, n) => sum + n, 0);
  const totalRemovedInkPixels = removedInkCounts.reduce((sum, n) => sum + n, 0);

  const overallChangeFraction = totalPixels > 0 ? clamp(totalChangedPixels / totalPixels, 0, 1) : 0;
  const overallSimilarityFraction = clamp(1 - overallChangeFraction, 0, 1);

  return {
    totalPagesA: pageCountA,
    totalPagesB: pageCountB,
    alignedPageCount,
    identicalPages,
    minorPages,
    changedPages,
    addedPages,
    removedPages,
    overallSimilarityFraction,
    overallChangeFraction,
    totalChangedPixels,
    totalPixels,
    totalRegions,
    totalAddedInkPixels,
    totalRemovedInkPixels,
    pages: [...pages],
  };
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (text.includes('"') || text.includes(',') || text.includes('\n') || text.includes('\r')) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function buildCsvReport(summary: BatchDiffSummary, meta: ReportMeta): string {
  const header = [
    'page',
    'status',
    'similarity_pct',
    'changed_pct',
    'changed_pixels',
    'total_pixels',
    'regions',
    'added_ink_pixels',
    'removed_ink_pixels',
    'mean_delta',
    'width_a',
    'height_a',
    'width_b',
    'height_b',
    'file_a',
    'file_b',
    'dpi',
    'threshold',
  ];

  const rows: string[] = [header.join(',')];

  for (const page of summary.pages) {
    const cells: Array<string | number | null> = [
      page.pageNumber,
      page.status,
      roundTo(page.similarityFraction * 100, 2),
      roundTo(page.changeFraction * 100, 2),
      page.changedPixels,
      page.totalPixels,
      page.regions.length,
      page.addedInkPixels,
      page.removedInkPixels,
      roundTo(page.meanDelta, 2),
      page.widthA,
      page.heightA,
      page.widthB,
      page.heightB,
      meta.fileAName,
      meta.fileBName,
      meta.dpi,
      meta.threshold,
    ];
    rows.push(cells.map(escapeCsvCell).join(','));
  }

  return rows.join('\r\n');
}

export function buildJsonReport(summary: BatchDiffSummary, meta: ReportMeta): string {
  const payload = {
    meta: {
      fileAName: meta.fileAName,
      fileBName: meta.fileBName,
      dpi: meta.dpi,
      threshold: meta.threshold,
      generatedAt: meta.generatedAtIso ?? new Date().toISOString(),
    },
    summary: {
      totalPagesA: summary.totalPagesA,
      totalPagesB: summary.totalPagesB,
      alignedPageCount: summary.alignedPageCount,
      identicalPages: summary.identicalPages,
      minorPages: summary.minorPages,
      changedPages: summary.changedPages,
      addedPages: summary.addedPages,
      removedPages: summary.removedPages,
      overallSimilarityPct: roundTo(summary.overallSimilarityFraction * 100, 2),
      overallChangePct: roundTo(summary.overallChangeFraction * 100, 2),
      totalChangedPixels: summary.totalChangedPixels,
      totalPixels: summary.totalPixels,
      totalRegions: summary.totalRegions,
      totalAddedInkPixels: summary.totalAddedInkPixels,
      totalRemovedInkPixels: summary.totalRemovedInkPixels,
    },
    pages: summary.pages.map((page) => ({
      pageNumber: page.pageNumber,
      status: page.status,
      similarityPct: roundTo(page.similarityFraction * 100, 2),
      changePct: roundTo(page.changeFraction * 100, 2),
      changedPixels: page.changedPixels,
      totalPixels: page.totalPixels,
      addedInkPixels: page.addedInkPixels,
      removedInkPixels: page.removedInkPixels,
      meanDelta: roundTo(page.meanDelta, 2),
      dimensionsA: page.widthA && page.heightA ? { width: page.widthA, height: page.heightA } : null,
      dimensionsB: page.widthB && page.heightB ? { width: page.widthB, height: page.heightB } : null,
      regions: page.regions,
    })),
  };

  return JSON.stringify(payload, null, 2);
}

export function buildMarkdownReport(summary: BatchDiffSummary, meta: ReportMeta): string {
  const lines: string[] = [];
  lines.push('# PDF Visual Diff QA Report');
  lines.push('');
  lines.push(`- **Original (A):** ${meta.fileAName} (${summary.totalPagesA} pages)`);
  lines.push(`- **Revised (B):** ${meta.fileBName} (${summary.totalPagesB} pages)`);
  lines.push(`- **Render DPI:** ${meta.dpi}`);
  lines.push(`- **Sensitivity Threshold:** ${meta.threshold}`);
  lines.push(
    `- **Overall Similarity:** ${roundTo(summary.overallSimilarityFraction * 100, 2)}% (${summary.totalChangedPixels} / ${summary.totalPixels} px changed)`,
  );
  lines.push(
    `- **Page Breakdown:** ${summary.identicalPages} identical, ${summary.minorPages} minor, ${summary.changedPages} changed, ${summary.addedPages} added, ${summary.removedPages} removed`,
  );
  lines.push('');
  lines.push('| Page | Status | Similarity | Changed px | Regions | Added ink | Removed ink |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- |');

  for (const page of summary.pages) {
    lines.push(
      `| ${page.pageNumber} | ${page.status} | ${roundTo(page.similarityFraction * 100, 2)}% | ${page.changedPixels} | ${page.regions.length} | ${page.addedInkPixels} | ${page.removedInkPixels} |`,
    );
  }

  const flagged = summary.pages.filter((p) => p.regions.length > 0);
  if (flagged.length > 0) {
    lines.push('');
    lines.push('## Detected Regions');
    for (const page of flagged) {
      const top = page.regions.slice(0, 6);
      lines.push('');
      lines.push(`### Page ${page.pageNumber} (${page.status})`);
      for (const box of top) {
        const xPct = roundTo(box.normX * 100, 1);
        const yPct = roundTo(box.normY * 100, 1);
        const wPct = roundTo(box.normWidth * 100, 1);
        const hPct = roundTo(box.normHeight * 100, 1);
        lines.push(
          `- Zone #${box.id} (${box.kind}): x=${xPct}%, y=${yPct}%, w=${wPct}%, h=${hPct}% (${box.changedPixels} px)`,
        );
      }
      if (page.regions.length > top.length) {
        lines.push(`- ...and ${page.regions.length - top.length} more region(s)`);
      }
    }
  }

  return lines.join('\n');
}

export function sanitizeReportBasename(filename: string): string {
  const withoutExt = filename.replace(/\.pdf$/i, '').trim();
  const cleaned = withoutExt
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'pdf-diff';
}
