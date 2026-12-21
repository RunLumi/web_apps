export const MAX_PDF_BYTES = 100 * 1024 * 1024;
export const MAX_PAGES_PROCESS = 100;
export const MAX_RECEIPTS_PER_PAGE = 8;
export const DEFAULT_MAX_REGIONS_PER_PAGE = 6;
export const MAX_OUTPUT_RECEIPTS = 160;
export const DEFAULT_SAMPLE_FILENAME = 'scanned-receipts-bundle.pdf';

export const EXPENSE_CATEGORIES = [
  'Meals',
  'Travel',
  'Supplies',
  'Software',
  'Lodging',
  'Other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const COMMON_CURRENCIES = [
  'USD',
  'EUR',
  'GBP',
  'VND',
  'JPY',
  'CAD',
  'AUD',
  'SGD',
] as const;

export type SplitWorkflow = 'autoCrop' | 'pageRange';

export type CropBoxNorm = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type RgbaBuffer = {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array;
};

export type DetectionOptions = {
  whiteThreshold?: number;
  paddingPct?: number;
  minAreaRatio?: number;
  minGapRatio?: number;
  maxRegions?: number;
  maxGridDim?: number;
  cellInkDensity?: number;
  dilateRadius?: number;
  blankThreshold?: number;
};

export type DetectedRegion = {
  box: CropBoxNorm;
  inkRatio: number;
  source: 'island' | 'gap' | 'full';
};

export type PageRangeGroup = {
  pages: number[];
  rangeLabel: string;
};

export type PageRangeError = {
  code: 'invalidSyntax' | 'outOfRange' | 'tooManyOutputs';
  token?: string;
  page?: number;
  totalPages?: number;
  max?: number;
};

export type PageRangeParseResult =
  | { ok: true; groups: PageRangeGroup[] }
  | { ok: false; error: PageRangeError };

export type ReceiptMeta = {
  id: string;
  pageNumber: number;
  pages: number[];
  box: CropBoxNorm;
  isFullPage: boolean;
  vendor: string;
  date: string;
  amount: string;
  currency: string;
  category: ExpenseCategory;
  include: boolean;
  inkRatio: number;
  isBlank: boolean;
  customFilename?: string;
};

export type CategoryTotal = {
  category: ExpenseCategory;
  amount: number;
  count: number;
  fraction: number;
};

export type CurrencyTotal = {
  currency: string;
  amount: number;
  count: number;
};

export type ExpenseSummary = {
  includedCount: number;
  excludedCount: number;
  blankCount: number;
  totalAmount: number;
  primaryCurrency: string;
  hasMixedCurrencies: boolean;
  currencyTotals: CurrencyTotal[];
  categoryTotals: CategoryTotal[];
};

export type ZipEntry = {
  name: string;
  data: Uint8Array;
};

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}

/**
 * Computes the fraction of non-white (ink/content) pixels in an RGBA buffer
 * or within a normalized crop rectangle. Transparent pixels blend over white.
 */
export function computeInkRatio(
  buf: RgbaBuffer,
  whiteThreshold = 236,
  box?: CropBoxNorm,
): number {
  const { width, height, data } = buf;
  if (width <= 0 || height <= 0 || data.length < width * height * 4) return 0;

  const x0 = box ? Math.max(0, Math.floor(clamp01(box.x) * width)) : 0;
  const y0 = box ? Math.max(0, Math.floor(clamp01(box.y) * height)) : 0;
  const x1 = box ? Math.min(width, Math.ceil(clamp01(box.x + box.w) * width)) : width;
  const y1 = box ? Math.min(height, Math.ceil(clamp01(box.y + box.h) * height)) : height;

  const spanW = x1 - x0;
  const spanH = y1 - y0;
  if (spanW <= 0 || spanH <= 0) return 0;

  let ink = 0;
  let total = 0;

  for (let y = y0; y < y1; y += 1) {
    const rowBase = y * width * 4;
    for (let x = x0; x < x1; x += 1) {
      const idx = rowBase + x * 4;
      const a = data[idx + 3] / 255;
      const r = data[idx] * a + 255 * (1 - a);
      const g = data[idx + 1] * a + 255 * (1 - a);
      const b = data[idx + 2] * a + 255 * (1 - a);
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma < whiteThreshold) {
        ink += 1;
      }
      total += 1;
    }
  }

  return total > 0 ? ink / total : 0;
}

export function isBlankPage(inkRatio: number, blankThreshold = 0.004): boolean {
  if (!Number.isFinite(inkRatio) || inkRatio <= 0) return true;
  return inkRatio < blankThreshold;
}

type GridRect = {
  x0: number;
  y0: number;
  x1: number; // exclusive
  y1: number; // exclusive
  source: 'island' | 'gap';
};

function dilateBinaryMask(
  mask: Uint8Array,
  gw: number,
  gh: number,
  radiusX: number,
  radiusY: number,
): Uint8Array {
  const horiz = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y += 1) {
    const row = y * gw;
    for (let x = 0; x < gw; x += 1) {
      let on = 0;
      const sx = Math.max(0, x - radiusX);
      const ex = Math.min(gw - 1, x + radiusX);
      for (let kx = sx; kx <= ex; kx += 1) {
        if (mask[row + kx] === 1) {
          on = 1;
          break;
        }
      }
      horiz[row + x] = on;
    }
  }

  const out = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y += 1) {
    const sy = Math.max(0, y - radiusY);
    const ey = Math.min(gh - 1, y + radiusY);
    for (let x = 0; x < gw; x += 1) {
      let on = 0;
      for (let ky = sy; ky <= ey; ky += 1) {
        if (horiz[ky * gw + x] === 1) {
          on = 1;
          break;
        }
      }
      out[y * gw + x] = on;
    }
  }
  return out;
}

function findConnectedIslands(mask: Uint8Array, gw: number, gh: number): GridRect[] {
  const visited = new Uint8Array(gw * gh);
  const islands: GridRect[] = [];
  const queueX = new Int32Array(gw * gh);
  const queueY = new Int32Array(gw * gh);

  for (let sy = 0; sy < gh; sy += 1) {
    for (let sx = 0; sx < gw; sx += 1) {
      const start = sy * gw + sx;
      if (mask[start] === 0 || visited[start] === 1) continue;

      let head = 0;
      let tail = 0;
      queueX[tail] = sx;
      queueY[tail] = sy;
      tail += 1;
      visited[start] = 1;

      let minX = sx;
      let maxX = sx;
      let minY = sy;
      let maxY = sy;

      while (head < tail) {
        const cx = queueX[head];
        const cy = queueY[head];
        head += 1;

        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const neighbors = [
          [cx - 1, cy],
          [cx + 1, cy],
          [cx, cy - 1],
          [cx, cy + 1],
        ];
        for (let i = 0; i < neighbors.length; i += 1) {
          const nx = neighbors[i][0];
          const ny = neighbors[i][1];
          if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
          const nIdx = ny * gw + nx;
          if (mask[nIdx] === 1 && visited[nIdx] === 0) {
            visited[nIdx] = 1;
            queueX[tail] = nx;
            queueY[tail] = ny;
            tail += 1;
          }
        }
      }

      islands.push({ x0: minX, y0: minY, x1: maxX + 1, y1: maxY + 1, source: 'island' });
    }
  }

  return islands;
}

function tightenGridRect(rawMask: Uint8Array, gw: number, rect: GridRect): GridRect | null {
  let minX = rect.x1;
  let maxX = -1;
  let minY = rect.y1;
  let maxY = -1;

  for (let y = rect.y0; y < rect.y1; y += 1) {
    const row = y * gw;
    for (let x = rect.x0; x < rect.x1; x += 1) {
      if (rawMask[row + x] === 1) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return { x0: minX, y0: minY, x1: maxX + 1, y1: maxY + 1, source: rect.source };
}

function splitByWhiteGapsRecursive(
  splitMask: Uint8Array,
  rawMask: Uint8Array,
  gw: number,
  gh: number,
  rect: GridRect,
  minGapCols: number,
  minGapRows: number,
  minSideFrac: number,
  depth = 0,
): GridRect[] {
  if (depth >= 4) return [rect];
  const rw = rect.x1 - rect.x0;
  const rh = rect.y1 - rect.y0;
  if (rw < minGapCols * 3 && rh < minGapRows * 3) return [rect];

  const colSums: number[] = new Array(rw).fill(0);
  const rowSums: number[] = new Array(rh).fill(0);
  let totalActive = 0;

  for (let y = rect.y0; y < rect.y1; y += 1) {
    const row = y * gw;
    for (let x = rect.x0; x < rect.x1; x += 1) {
      if (splitMask[row + x] === 1) {
        colSums[x - rect.x0] += 1;
        rowSums[y - rect.y0] += 1;
        totalActive += 1;
      }
    }
  }

  if (totalActive === 0) return [];

  const findWidestInnerGap = (
    sums: number[],
    minGapLen: number,
    minMassFrac: number,
  ): { start: number; end: number; len: number } | null => {
    const prefix: number[] = new Array(sums.length + 1).fill(0);
    for (let i = 0; i < sums.length; i += 1) {
      prefix[i + 1] = prefix[i] + sums[i];
    }
    const minMass = totalActive * minMassFrac;
    let best: { start: number; end: number; len: number } | null = null;
    let i = 0;
    while (i < sums.length) {
      if (sums[i] === 0) {
        const start = i;
        while (i < sums.length && sums[i] === 0) i += 1;
        const end = i;
        const len = end - start;
        const leftMass = prefix[start];
        const rightMass = totalActive - prefix[end];
        if (len >= minGapLen && leftMass >= minMass && rightMass >= minMass) {
          if (!best || len > best.len) {
            best = { start, end, len };
          }
        }
      } else {
        i += 1;
      }
    }
    return best;
  };

  // Require wider gaps relative to page dimensions so internal whitespace inside
  // a single receipt does not falsely slice it into header/body fragments.
  const effectiveMinColGap = Math.max(minGapCols, Math.round(gw * 0.032));
  const effectiveMinRowGap = Math.max(minGapRows, Math.round(gh * 0.08));

  const xGap = findWidestInnerGap(colSums, effectiveMinColGap, minSideFrac);
  const yGap = findWidestInnerGap(rowSums, effectiveMinRowGap, minSideFrac);

  const xScore = xGap ? xGap.len / Math.max(1, gw) : 0;
  const yScore = yGap ? yGap.len / Math.max(1, gh) : 0;

  if (!xGap && !yGap) return [rect];

  let leftRect: GridRect | null = null;
  let rightRect: GridRect | null = null;

  if (xScore >= yScore && xGap) {
    leftRect = tightenGridRect(rawMask, gw, {
      x0: rect.x0,
      y0: rect.y0,
      x1: rect.x0 + xGap.start,
      y1: rect.y1,
      source: 'gap',
    });
    rightRect = tightenGridRect(rawMask, gw, {
      x0: rect.x0 + xGap.end,
      y0: rect.y0,
      x1: rect.x1,
      y1: rect.y1,
      source: 'gap',
    });
  } else if (yGap) {
    leftRect = tightenGridRect(rawMask, gw, {
      x0: rect.x0,
      y0: rect.y0,
      x1: rect.x1,
      y1: rect.y0 + yGap.start,
      source: 'gap',
    });
    rightRect = tightenGridRect(rawMask, gw, {
      x0: rect.x0,
      y0: rect.y0 + yGap.end,
      x1: rect.x1,
      y1: rect.y1,
      source: 'gap',
    });
  }

  if (!leftRect || !rightRect) return [rect];

  return [
    ...splitByWhiteGapsRecursive(splitMask, rawMask, gw, gh, leftRect, minGapCols, minGapRows, minSideFrac, depth + 1),
    ...splitByWhiteGapsRecursive(splitMask, rawMask, gw, gh, rightRect, minGapCols, minGapRows, minSideFrac, depth + 1),
  ];
}

function rectsOverlapSignificantly(a: GridRect, b: GridRect): boolean {
  const ix0 = Math.max(a.x0, b.x0);
  const iy0 = Math.max(a.y0, b.y0);
  const ix1 = Math.min(a.x1, b.x1);
  const iy1 = Math.min(a.y1, b.y1);
  if (ix1 <= ix0 || iy1 <= iy0) return false;
  const inter = (ix1 - ix0) * (iy1 - iy0);
  const areaA = (a.x1 - a.x0) * (a.y1 - a.y0);
  const areaB = (b.x1 - b.x0) * (b.y1 - b.y0);
  return inter / Math.min(areaA, areaB) > 0.35;
}

function mergeOverlappingRects(rects: GridRect[]): GridRect[] {
  const working = rects.map((r) => ({ ...r }));
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < working.length; i += 1) {
      for (let j = i + 1; j < working.length; j += 1) {
        if (rectsOverlapSignificantly(working[i], working[j])) {
          working[i] = {
            x0: Math.min(working[i].x0, working[j].x0),
            y0: Math.min(working[i].y0, working[j].y0),
            x1: Math.max(working[i].x1, working[j].x1),
            y1: Math.max(working[i].y1, working[j].y1),
            source: working[i].source,
          };
          working.splice(j, 1);
          merged = true;
          break;
        }
      }
      if (merged) break;
    }
  }
  return working;
}

function expandNormalizedBox(box: CropBoxNorm, padFrac: number): CropBoxNorm {
  const x0 = clamp01(box.x - padFrac);
  const y0 = clamp01(box.y - padFrac);
  const x1 = clamp01(box.x + box.w + padFrac);
  const y1 = clamp01(box.y + box.h + padFrac);
  return {
    x: x0,
    y: y0,
    w: Math.max(0.01, x1 - x0),
    h: Math.max(0.01, y1 - y0),
  };
}

function sortRectsReadingOrder(rects: readonly GridRect[], gh: number): GridRect[] {
  const bandTol = Math.max(2, gh * 0.14);
  return [...rects].sort((a, b) => {
    const cyA = (a.y0 + a.y1) / 2;
    const cyB = (b.y0 + b.y1) / 2;
    if (Math.abs(cyA - cyB) <= bandTol) {
      return a.x0 - b.x0;
    }
    return cyA - cyB;
  });
}

/**
 * Detects 1–6 (configurable) individual receipts on a flatbed scanner RGBA buffer
 * using downsampled morphological closing, connected-component island detection,
 * and recursive horizontal/vertical white-gap projection splitting.
 */
export function detectReceiptRegions(
  buf: RgbaBuffer,
  options: DetectionOptions = {},
): DetectedRegion[] {
  const { width, height, data } = buf;
  if (width <= 0 || height <= 0 || data.length < width * height * 4) {
    return [];
  }

  const whiteThreshold = options.whiteThreshold ?? 236;
  const paddingPct = options.paddingPct ?? 1.5;
  const minAreaRatio = options.minAreaRatio ?? 0.025;
  const minGapRatio = options.minGapRatio ?? 0.028;
  const maxRegions = Math.max(1, Math.min(MAX_RECEIPTS_PER_PAGE, options.maxRegions ?? DEFAULT_MAX_REGIONS_PER_PAGE));
  const maxGridDim = Math.max(64, Math.min(240, options.maxGridDim ?? 160));
  const cellInkDensity = options.cellInkDensity ?? 0.02;
  const dilateRadius = options.dilateRadius ?? 2;
  const blankThreshold = options.blankThreshold ?? 0.004;

  const pageInk = computeInkRatio(buf, whiteThreshold);
  if (isBlankPage(pageInk, blankThreshold)) {
    return [];
  }

  const scale = maxGridDim / Math.max(width, height);
  const gw = Math.max(16, Math.round(width * scale));
  const gh = Math.max(16, Math.round(height * scale));
  const cellW = width / gw;
  const cellH = height / gh;

  const rawMask = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy += 1) {
    const y0 = Math.floor(gy * cellH);
    const y1 = Math.min(height, Math.max(y0 + 1, Math.floor((gy + 1) * cellH)));
    for (let gx = 0; gx < gw; gx += 1) {
      const x0 = Math.floor(gx * cellW);
      const x1 = Math.min(width, Math.max(x0 + 1, Math.floor((gx + 1) * cellW)));
      let inkCount = 0;
      let sampleCount = 0;
      for (let y = y0; y < y1; y += 1) {
        const rowBase = y * width * 4;
        for (let x = x0; x < x1; x += 1) {
          const idx = rowBase + x * 4;
          const a = data[idx + 3] / 255;
          const r = data[idx] * a + 255 * (1 - a);
          const g = data[idx + 1] * a + 255 * (1 - a);
          const b = data[idx + 2] * a + 255 * (1 - a);
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          if (luma < whiteThreshold) inkCount += 1;
          sampleCount += 1;
        }
      }
      if (sampleCount > 0 && inkCount / sampleCount >= cellInkDensity) {
        rawMask[gy * gw + gx] = 1;
      }
    }
  }

  // Bridge text lines and itemized sections vertically inside the same receipt
  // while keeping horizontal dilation conservative so side-by-side receipts stay open.
  const radiusX = Math.max(1, dilateRadius);
  const radiusY = Math.max(4, Math.min(6, Math.round(gh * 0.032)));
  const closedMask = dilateBinaryMask(rawMask, gw, gh, radiusX, radiusY);
  const islands = findConnectedIslands(closedMask, gw, gh);
  const gridArea = gw * gh;
  const minIslandArea = gridArea * minAreaRatio;

  const candidateRects: GridRect[] = [];
  for (const isl of islands) {
    const tight = tightenGridRect(rawMask, gw, isl);
    if (!tight) continue;
    const area = (tight.x1 - tight.x0) * (tight.y1 - tight.y0);
    if (area < minIslandArea) continue;

    // Attempt recursive white-gap split only on reasonably large islands
    const minGapCols = Math.max(2, Math.round(gw * minGapRatio));
    const minGapRows = Math.max(3, Math.round(gh * minGapRatio));
    if (area >= gridArea * 0.16) {
      const splitParts = splitByWhiteGapsRecursive(
        closedMask,
        rawMask,
        gw,
        gh,
        tight,
        minGapCols,
        minGapRows,
        0.15,
      );
      for (const part of splitParts) {
        const partArea = (part.x1 - part.x0) * (part.y1 - part.y0);
        if (partArea >= minIslandArea) {
          candidateRects.push(part);
        }
      }
    } else {
      candidateRects.push(tight);
    }
  }

  // If no single island survived area filtering (e.g., ultra sparse receipt), fallback to whole page ink bbox
  if (candidateRects.length === 0) {
    const whole = tightenGridRect(rawMask, gw, {
      x0: 0,
      y0: 0,
      x1: gw,
      y1: gh,
      source: 'island',
    });
    if (!whole) {
      return [
        {
          box: { x: 0, y: 0, w: 1, h: 1 },
          inkRatio: pageInk,
          source: 'full',
        },
      ];
    }
    const padFrac = Math.max(0, Math.min(0.08, paddingPct / 100));
    const normBox = expandNormalizedBox(
      {
        x: whole.x0 / gw,
        y: whole.y0 / gh,
        w: (whole.x1 - whole.x0) / gw,
        h: (whole.y1 - whole.y0) / gh,
      },
      padFrac,
    );
    return [
      {
        box: normBox,
        inkRatio: computeInkRatio(buf, whiteThreshold, normBox),
        source: 'full',
      },
    ];
  }

  let merged = mergeOverlappingRects(candidateRects);

  // If more than maxRegions found, keep the largest ones by bounding area
  if (merged.length > maxRegions) {
    merged = merged
      .sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0))
      .slice(0, maxRegions);
  }

  const ordered = sortRectsReadingOrder(merged, gh);
  const padFrac = Math.max(0, Math.min(0.08, paddingPct / 100));

  return ordered.map((r) => {
    const rawBox: CropBoxNorm = {
      x: r.x0 / gw,
      y: r.y0 / gh,
      w: (r.x1 - r.x0) / gw,
      h: (r.y1 - r.y0) / gh,
    };
    const box = expandNormalizedBox(rawBox, padFrac);
    return {
      box,
      inkRatio: computeInkRatio(buf, whiteThreshold, box),
      source: r.source,
    };
  });
}

export function formatPageRangeLabel(pages: readonly number[]): string {
  if (pages.length === 0) return '';
  if (pages.length === 1) return String(pages[0]);
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const parts: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      parts.push(start === prev ? `${start}` : `${start}-${prev}`);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  parts.push(start === prev ? `${start}` : `${start}-${prev}`);
  return parts.join('+');
}

/**
 * Parses a comma-separated receipt page-group specification such as "1-2, 3, 4-5".
 * Empty input produces one group per page: [1], [2], ..., [totalPages].
 */
export function parsePageRangeGroups(input: string, totalPages: number): PageRangeParseResult {
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    return { ok: false, error: { code: 'outOfRange', page: 1, totalPages: Math.max(0, totalPages) } };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    if (totalPages > MAX_OUTPUT_RECEIPTS) {
      return { ok: false, error: { code: 'tooManyOutputs', max: MAX_OUTPUT_RECEIPTS } };
    }
    const groups: PageRangeGroup[] = [];
    for (let p = 1; p <= totalPages; p += 1) {
      groups.push({ pages: [p], rangeLabel: String(p) });
    }
    return { ok: true, groups };
  }

  const tokens = trimmed.split(',').map((t) => t.trim()).filter(Boolean);
  if (tokens.length === 0) {
    return { ok: false, error: { code: 'invalidSyntax', token: input } };
  }
  if (tokens.length > MAX_OUTPUT_RECEIPTS) {
    return { ok: false, error: { code: 'tooManyOutputs', max: MAX_OUTPUT_RECEIPTS } };
  }

  const resolveEndpoint = (raw: string): number | null => {
    const low = raw.trim().toLowerCase();
    if (low === 'end' || low === 'last') return totalPages;
    if (low === 'first' || low === 'start') return 1;
    if (!/^\d+$/.test(low)) return null;
    return Number(low);
  };

  const groups: PageRangeGroup[] = [];
  for (const token of tokens) {
    if (token.includes('-')) {
      const halves = token.split('-');
      if (halves.length !== 2) {
        return { ok: false, error: { code: 'invalidSyntax', token } };
      }
      const start = resolveEndpoint(halves[0]);
      const end = resolveEndpoint(halves[1]);
      if (start === null || end === null || start < 1 || end < 1) {
        return { ok: false, error: { code: 'invalidSyntax', token } };
      }
      if (start > totalPages || end > totalPages) {
        return {
          ok: false,
          error: { code: 'outOfRange', page: Math.max(start, end), totalPages },
        };
      }
      if (start > end) {
        return { ok: false, error: { code: 'invalidSyntax', token } };
      }
      const pages: number[] = [];
      for (let p = start; p <= end; p += 1) {
        pages.push(p);
      }
      groups.push({ pages, rangeLabel: formatPageRangeLabel(pages) });
    } else {
      const p = resolveEndpoint(token);
      if (p === null || p < 1) {
        return { ok: false, error: { code: 'invalidSyntax', token } };
      }
      if (p > totalPages) {
        return { ok: false, error: { code: 'outOfRange', page: p, totalPages } };
      }
      groups.push({ pages: [p], rangeLabel: String(p) });
    }
  }

  return { ok: true, groups };
}

export function sanitizeSlug(input: string, fallback = 'receipt'): string {
  const cleaned = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function parseExpenseAmount(raw: string): number | null {
  const cleaned = raw.trim().replace(/[^\d.,-]/g, '');
  if (!cleaned) return null;

  // Handle thousand separators vs decimal dot cleanly
  let normalized = cleaned;
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');
  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      // European: 1.250,50
      normalized = cleaned.replaceAll('.', '').replace(',', '.');
    } else {
      // US: 1,250.50
      normalized = cleaned.replaceAll(',', '');
    }
  } else if (hasComma) {
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      normalized = cleaned.replace(',', '.');
    } else {
      normalized = cleaned.replaceAll(',', '');
    }
  }

  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0 || num > 1_000_000_000) return null;
  return num;
}

export function formatAmountForFilename(raw: string | number): string {
  const parsed = typeof raw === 'number' ? raw : parseExpenseAmount(raw);
  if (parsed === null || !Number.isFinite(parsed) || parsed < 0) return '';
  return parsed.toFixed(2);
}

export function buildReceiptFilename(meta: {
  date?: string;
  vendor?: string;
  amount?: string;
  index: number;
  pageLabel?: string;
  customFilename?: string;
}): string {
  if (meta.customFilename && meta.customFilename.trim()) {
    const stem = sanitizeSlug(meta.customFilename.replace(/\.pdf$/i, ''), 'receipt');
    return `${stem}.pdf`;
  }

  const parts: string[] = [];
  const dateTrimmed = (meta.date ?? '').trim();
  if (dateTrimmed && isValidIsoDate(dateTrimmed)) {
    parts.push(dateTrimmed);
  }
  const vendorTrimmed = (meta.vendor ?? '').trim();
  if (vendorTrimmed) {
    parts.push(sanitizeSlug(vendorTrimmed, 'vendor'));
  }
  const amountFormatted = formatAmountForFilename(meta.amount ?? '');
  if (amountFormatted) {
    parts.push(amountFormatted);
  }

  if (parts.length === 0) {
    const padded = String(meta.index + 1).padStart(2, '0');
    const pagePart = meta.pageLabel ? `_p${meta.pageLabel.replace(/[^0-9a-zA-Z+-]/g, '')}` : '';
    return `receipt-${padded}${pagePart}.pdf`;
  }

  return `${parts.join('_')}.pdf`;
}

export function assignUniqueReceiptFilenames(
  receipts: readonly Pick<
    ReceiptMeta,
    'id' | 'date' | 'vendor' | 'amount' | 'pages' | 'customFilename'
  >[],
): Map<string, string> {
  const out = new Map<string, string>();
  const used = new Set<string>();

  for (let i = 0; i < receipts.length; i += 1) {
    const r = receipts[i];
    const baseName = buildReceiptFilename({
      date: r.date,
      vendor: r.vendor,
      amount: r.amount,
      index: i,
      pageLabel: formatPageRangeLabel(r.pages),
      customFilename: r.customFilename,
    });

    const stem = baseName.replace(/\.pdf$/i, '');
    let candidate = baseName;
    let suffix = 2;
    while (used.has(candidate.toLowerCase())) {
      candidate = `${stem}-${suffix}.pdf`;
      suffix += 1;
    }
    used.add(candidate.toLowerCase());
    out.set(r.id, candidate);
  }

  return out;
}

export function summarizeExpenses(receipts: readonly ReceiptMeta[]): ExpenseSummary {
  const categoryMap = new Map<ExpenseCategory, { amount: number; count: number }>();
  for (const cat of EXPENSE_CATEGORIES) {
    categoryMap.set(cat, { amount: 0, count: 0 });
  }

  const currencyMap = new Map<string, { amount: number; count: number }>();
  let includedCount = 0;
  let excludedCount = 0;
  let blankCount = 0;
  let totalAmount = 0;

  for (const r of receipts) {
    if (r.isBlank) blankCount += 1;
    if (!r.include) {
      excludedCount += 1;
      continue;
    }
    includedCount += 1;
    const amt = parseExpenseAmount(r.amount) ?? 0;
    totalAmount += amt;

    const cur = (r.currency || 'USD').trim().toUpperCase();
    const curBucket = currencyMap.get(cur) ?? { amount: 0, count: 0 };
    curBucket.amount += amt;
    curBucket.count += 1;
    currencyMap.set(cur, curBucket);

    const catBucket = categoryMap.get(r.category) ?? { amount: 0, count: 0 };
    catBucket.amount += amt;
    catBucket.count += 1;
    categoryMap.set(r.category, catBucket);
  }

  const currencyTotals: CurrencyTotal[] = [...currencyMap.entries()]
    .map(([currency, bucket]) => ({
      currency,
      amount: Math.round(bucket.amount * 100) / 100,
      count: bucket.count,
    }))
    .sort((a, b) => b.amount - a.amount || b.count - a.count);

  const primaryCurrency = currencyTotals[0]?.currency ?? 'USD';
  const hasMixedCurrencies = currencyTotals.length > 1;

  const categoryTotals: CategoryTotal[] = EXPENSE_CATEGORIES.map((category) => {
    const bucket = categoryMap.get(category) ?? { amount: 0, count: 0 };
    const amount = Math.round(bucket.amount * 100) / 100;
    const fraction = totalAmount > 0 ? amount / totalAmount : 0;
    return {
      category,
      amount,
      count: bucket.count,
      fraction,
    };
  }).sort((a, b) => b.amount - a.amount || b.count - a.count);

  return {
    includedCount,
    excludedCount,
    blankCount,
    totalAmount: Math.round(totalAmount * 100) / 100,
    primaryCurrency,
    hasMixedCurrencies,
    currencyTotals,
    categoryTotals,
  };
}

/**
 * RFC 4180 CSV escaping with spreadsheet formula-injection protection.
 */
export function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  const trimmedLeading = str.replace(/^[ ]+/, '');
  const needsFormulaGuard =
    /^[=+\-@\t\r]/.test(str) || /^[=+\-@\t\r]/.test(trimmedLeading);
  const safe = needsFormulaGuard ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function buildExpenseCsv(
  receipts: readonly ReceiptMeta[],
  filenames: ReadonlyMap<string, string>,
): string {
  const header = [
    'Filename',
    'Date',
    'Vendor',
    'Amount',
    'Currency',
    'Category',
    'SourcePages',
    'Mode',
    'Included',
  ];
  const lines: string[] = [header.join(',')];

  for (const r of receipts) {
    const amt = parseExpenseAmount(r.amount);
    const row = [
      filenames.get(r.id) ?? '',
      r.date,
      r.vendor,
      amt !== null ? amt.toFixed(2) : '',
      r.currency,
      r.category,
      formatPageRangeLabel(r.pages),
      r.isFullPage ? 'full-page' : 'cropped-region',
      r.include ? 'yes' : 'no',
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  return lines.join('\r\n') + '\r\n';
}

export function buildExpenseJson(
  receipts: readonly ReceiptMeta[],
  filenames: ReadonlyMap<string, string>,
): string {
  const summary = summarizeExpenses(receipts);
  const payload = {
    summary: {
      includedCount: summary.includedCount,
      excludedCount: summary.excludedCount,
      totalAmount: summary.totalAmount,
      primaryCurrency: summary.primaryCurrency,
      hasMixedCurrencies: summary.hasMixedCurrencies,
      currencyTotals: summary.currencyTotals,
      categoryTotals: summary.categoryTotals,
    },
    receipts: receipts.map((r) => ({
      filename: filenames.get(r.id) ?? '',
      date: r.date,
      vendor: r.vendor,
      amount: parseExpenseAmount(r.amount),
      currency: r.currency,
      category: r.category,
      sourcePages: r.pages,
      cropBox: r.isFullPage ? null : r.box,
      include: r.include,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function sanitizeZipName(baseName: string, receiptCount: number): string {
  const stem = sanitizeSlug(baseName.replace(/\.pdf$/i, ''), 'receipts');
  return `${stem}-split-${receiptCount}.zip`;
}

// IEEE 802.3 CRC-32 lookup table
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Pure-TS method-0 (stored, uncompressed) ZIP builder with UTF-8 filenames
 * and IEEE 802.3 CRC-32 checksums. Works identically in browsers and Node 24.
 */
export function buildStoredZip(entries: readonly ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((Math.floor(now.getSeconds() / 2)) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  type PreparedEntry = {
    nameBytes: Uint8Array;
    data: Uint8Array;
    crc: number;
    offset: number;
  };

  const prepared: PreparedEntry[] = [];
  let localTotalSize = 0;
  let centralTotalSize = 0;

  for (const entry of entries) {
    const safeName = entry.name.replace(/\\/g, '/').replace(/^\/+/, '');
    const nameBytes = encoder.encode(safeName);
    const data = new Uint8Array(entry.data);
    const crc = computeCrc32(data);
    prepared.push({ nameBytes, data, crc, offset: localTotalSize });
    localTotalSize += 30 + nameBytes.length + data.length;
    centralTotalSize += 46 + nameBytes.length;
  }

  const totalSize = localTotalSize + centralTotalSize + 22;
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);
  let pos = 0;

  // Local file headers + data
  for (const item of prepared) {
    view.setUint32(pos, 0x04034b50, true); pos += 4; // Local header signature
    view.setUint16(pos, 20, true); pos += 2;         // Version needed (2.0)
    view.setUint16(pos, 0x0800, true); pos += 2;     // UTF-8 filename flag
    view.setUint16(pos, 0, true); pos += 2;          // Method 0 (stored)
    view.setUint16(pos, dosTime, true); pos += 2;
    view.setUint16(pos, dosDate, true); pos += 2;
    view.setUint32(pos, item.crc, true); pos += 4;
    view.setUint32(pos, item.data.length, true); pos += 4;
    view.setUint32(pos, item.data.length, true); pos += 4;
    view.setUint16(pos, item.nameBytes.length, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;          // Extra field length
    out.set(item.nameBytes, pos); pos += item.nameBytes.length;
    out.set(item.data, pos); pos += item.data.length;
  }

  const centralStart = pos;

  // Central directory entries
  for (const item of prepared) {
    view.setUint32(pos, 0x02014b50, true); pos += 4; // Central dir signature
    view.setUint16(pos, 20, true); pos += 2;         // Version made by
    view.setUint16(pos, 20, true); pos += 2;         // Version needed
    view.setUint16(pos, 0x0800, true); pos += 2;     // UTF-8 flag
    view.setUint16(pos, 0, true); pos += 2;          // Method 0 (stored)
    view.setUint16(pos, dosTime, true); pos += 2;
    view.setUint16(pos, dosDate, true); pos += 2;
    view.setUint32(pos, item.crc, true); pos += 4;
    view.setUint32(pos, item.data.length, true); pos += 4;
    view.setUint32(pos, item.data.length, true); pos += 4;
    view.setUint16(pos, item.nameBytes.length, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;          // Extra len
    view.setUint16(pos, 0, true); pos += 2;          // Comment len
    view.setUint16(pos, 0, true); pos += 2;          // Disk start
    view.setUint16(pos, 0, true); pos += 2;          // Internal attrs
    view.setUint32(pos, 0, true); pos += 4;          // External attrs
    view.setUint32(pos, item.offset, true); pos += 4;// Local header offset
    out.set(item.nameBytes, pos); pos += item.nameBytes.length;
  }

  // End of central directory record
  view.setUint32(pos, 0x06054b50, true); pos += 4;
  view.setUint16(pos, 0, true); pos += 2;
  view.setUint16(pos, 0, true); pos += 2;
  view.setUint16(pos, prepared.length, true); pos += 2;
  view.setUint16(pos, prepared.length, true); pos += 2;
  view.setUint32(pos, centralTotalSize, true); pos += 4;
  view.setUint32(pos, centralStart, true); pos += 4;
  view.setUint16(pos, 0, true); pos += 2;

  return new Uint8Array(out);
}
