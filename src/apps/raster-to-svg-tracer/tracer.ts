export type TraceMode = 'monochrome' | 'posterized';

export type Point = {
  x: number;
  y: number;
};

export type TraceOptions = {
  mode: TraceMode;
  threshold: number;
  invert: boolean;
  fillColor: string;
  transparentBg: boolean;
  backgroundColor: string;
  layers: number;
  tolerance: number;
  smoothing: number;
  minArea: number;
  precision: number;
};

export type TracedLayer = {
  color: string;
  luminance: number;
  pathData: string;
  contourCount: number;
  vertexCount: number;
};

export type TraceResult = {
  svg: string;
  width: number;
  height: number;
  mode: TraceMode;
  layers: TracedLayer[];
  pathCount: number;
  contourCount: number;
  vertexCount: number;
  svgBytes: number;
};

export type Result<T, E extends string = string> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export type FileMetaError = 'invalid_type' | 'empty' | 'too_large';
export type DimensionError = 'invalid_dimensions' | 'too_many_pixels';
export type TraceError = 'invalid_dimensions' | 'invalid_rgba_length' | 'empty_image';

export const ACCEPTED_MIME_TYPES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
];

export const MAX_FILE_BYTES = 12 * 1024 * 1024;
export const MAX_INPUT_SIDE = 4096;
export const MAX_INPUT_PIXELS = 16_000_000;
export const MAX_TRACE_SIDE = 256;
export const DEFAULT_TRACE_SIDE = 160;

export const MIN_THRESHOLD = 0;
export const MAX_THRESHOLD = 255;
export const DEFAULT_THRESHOLD = 128;

export const MIN_LAYERS = 2;
export const MAX_LAYERS = 6;
export const DEFAULT_LAYERS = 4;

export const MIN_TOLERANCE = 0;
export const MAX_TOLERANCE = 4;
export const DEFAULT_TOLERANCE = 0.8;

export const MIN_SMOOTHING = 0;
export const MAX_SMOOTHING = 3;
export const DEFAULT_SMOOTHING = 1;

export const MIN_SPECKLE_AREA = 0;
export const MAX_SPECKLE_AREA = 50;
export const DEFAULT_SPECKLE_AREA = 4;

export const MIN_PRECISION = 0;
export const MAX_PRECISION = 2;
export const DEFAULT_PRECISION = 1;

export const DEFAULT_FILL_COLOR = '#1E293B';
export const DEFAULT_BG_COLOR = '#FFFFFF';
export const DEFAULT_SAMPLE_NAME = 'botanical-badge.png';

const HEX_COLOR_RE = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const MAX_CHAIKIN_POINTS = 4096;

export const DEFAULT_TRACE_OPTIONS: TraceOptions = {
  mode: 'monochrome',
  threshold: DEFAULT_THRESHOLD,
  invert: false,
  fillColor: DEFAULT_FILL_COLOR,
  transparentBg: true,
  backgroundColor: DEFAULT_BG_COLOR,
  layers: DEFAULT_LAYERS,
  tolerance: DEFAULT_TOLERANCE,
  smoothing: DEFAULT_SMOOTHING,
  minArea: DEFAULT_SPECKLE_AREA,
  precision: DEFAULT_PRECISION,
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function validateImageFileMeta(
  mimeType: string,
  byteSize: number,
): Result<true, FileMetaError> {
  const normalized = mimeType.trim().toLowerCase();
  if (!ACCEPTED_MIME_TYPES.includes(normalized)) {
    return { ok: false, error: 'invalid_type' };
  }
  if (!Number.isFinite(byteSize) || byteSize <= 0) {
    return { ok: false, error: 'empty' };
  }
  if (byteSize > MAX_FILE_BYTES) {
    return { ok: false, error: 'too_large' };
  }
  return { ok: true, value: true };
}

export function validateImageDimensions(
  width: number,
  height: number,
): Result<{ width: number; height: number }, DimensionError> {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return { ok: false, error: 'invalid_dimensions' };
  }
  const w = Math.floor(width);
  const h = Math.floor(height);
  if (w > MAX_INPUT_SIDE || h > MAX_INPUT_SIDE || w * h > MAX_INPUT_PIXELS) {
    return { ok: false, error: 'too_many_pixels' };
  }
  return { ok: true, value: { width: w, height: h } };
}

export function computeTraceDimensions(
  width: number,
  height: number,
  maxSide: number = DEFAULT_TRACE_SIDE,
): { width: number; height: number } {
  const safeMax = Math.max(16, Math.min(MAX_TRACE_SIDE, Math.round(maxSide)));
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const longest = Math.max(w, h);
  if (longest <= safeMax) {
    return { width: w, height: h };
  }
  const scale = safeMax / longest;
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

export function normalizeHexColor(
  raw: string,
  fallback: string = DEFAULT_FILL_COLOR,
): string {
  const match = HEX_COLOR_RE.exec(raw.trim());
  if (!match) return fallback;
  const digits = match[1].toUpperCase();
  if (digits.length === 3) {
    return `#${digits[0]}${digits[0]}${digits[1]}${digits[1]}${digits[2]}${digits[2]}`;
  }
  return `#${digits}`;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const rr = Math.round(clamp(r, 0, 255)).toString(16).padStart(2, '0');
  const gg = Math.round(clamp(g, 0, 255)).toString(16).padStart(2, '0');
  const bb = Math.round(clamp(b, 0, 255)).toString(16).padStart(2, '0');
  return `#${rr}${gg}${bb}`.toUpperCase();
}

export function computeUtf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

export function formatByteSize(bytes: number): string {
  const safe = Math.max(0, Math.round(bytes));
  if (safe < 1024) return `${safe} B`;
  if (safe < 1024 * 1024) return `${(safe / 1024).toFixed(1)} KB`;
  return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildExportFilename(sourceName: string): string {
  const base = sourceName
    .replace(/\.[^.]+$/, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  const slug = base || 'traced-vector';
  return `${slug}.svg`;
}

export function pixelLuminance(r: number, g: number, b: number, a: number): number {
  const alpha = clamp(a / 255, 0, 1);
  const rEff = r * alpha + 255 * (1 - alpha);
  const gEff = g * alpha + 255 * (1 - alpha);
  const bEff = b * alpha + 255 * (1 - alpha);
  return 0.2126 * rEff + 0.7152 * gEff + 0.0722 * bEff;
}

/**
 * Signed polygon area using the shoelace formula.
 */
export function computeSignedArea(points: readonly Point[]): number {
  const n = points.length;
  if (n < 3) return 0;
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    sum += p1.x * p2.y - p2.x * p1.y;
  }
  return sum * 0.5;
}

/**
 * Perpendicular distance from point p to line segment a-b.
 */
function pointToSegmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-12) {
    return Math.hypot(p.x - a.x, p.y - a.y);
  }
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

/**
 * Iterative (stack-safe) Ramer-Douglas-Peucker simplification for an open polyline.
 */
function simplifyOpenRdp(points: readonly Point[], tolerance: number): Point[] {
  const n = points.length;
  if (n <= 2 || tolerance <= 0) {
    return points.map((pt) => ({ x: pt.x, y: pt.y }));
  }

  const keep: Uint8Array = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;

  const stack: Array<[number, number]> = [[0, n - 1]];
  while (stack.length > 0) {
    const range = stack.pop()!;
    const start = range[0];
    const end = range[1];
    if (end - start <= 1) continue;

    let maxDist = -1;
    let maxIdx = -1;
    const a = points[start];
    const b = points[end];

    for (let i = start + 1; i < end; i += 1) {
      const dist = pointToSegmentDistance(points[i], a, b);
      if (dist > maxDist) {
        maxDist = dist;
        maxIdx = i;
      }
    }

    if (maxDist > tolerance && maxIdx > start && maxIdx < end) {
      keep[maxIdx] = 1;
      stack.push([start, maxIdx]);
      stack.push([maxIdx, end]);
    }
  }

  const result: Point[] = [];
  for (let i = 0; i < n; i += 1) {
    if (keep[i] === 1) {
      result.push({ x: points[i].x, y: points[i].y });
    }
  }
  return result;
}

/**
 * Closed-loop Ramer-Douglas-Peucker simplification.
 * Splits at the point farthest from vertex 0 so both halves remain well-conditioned.
 */
export function simplifyClosedLoop(points: readonly Point[], tolerance: number): Point[] {
  const n = points.length;
  if (n <= 3 || tolerance <= 0) {
    return points.map((pt) => ({ x: pt.x, y: pt.y }));
  }

  let farthestIdx = 1;
  let maxDistSq = -1;
  const origin = points[0];
  for (let i = 1; i < n; i += 1) {
    const dx = points[i].x - origin.x;
    const dy = points[i].y - origin.y;
    const dSq = dx * dx + dy * dy;
    if (dSq > maxDistSq) {
      maxDistSq = dSq;
      farthestIdx = i;
    }
  }

  const firstHalf: Point[] = [];
  for (let i = 0; i <= farthestIdx; i += 1) {
    firstHalf.push(points[i]);
  }
  const secondHalf: Point[] = [];
  for (let i = farthestIdx; i < n; i += 1) {
    secondHalf.push(points[i]);
  }
  secondHalf.push(points[0]);

  const simpFirst = simplifyOpenRdp(firstHalf, tolerance);
  const simpSecond = simplifyOpenRdp(secondHalf, tolerance);

  const merged: Point[] = [];
  for (let i = 0; i < simpFirst.length - 1; i += 1) {
    merged.push(simpFirst[i]);
  }
  for (let i = 0; i < simpSecond.length - 1; i += 1) {
    merged.push(simpSecond[i]);
  }

  if (merged.length < 3) {
    return points.map((pt) => ({ x: pt.x, y: pt.y }));
  }
  return merged;
}

/**
 * Closed-loop Chaikin corner-cutting curve smoothing.
 */
export function smoothClosedLoop(
  points: readonly Point[],
  iterations: number,
  maxWidth: number,
  maxHeight: number,
): Point[] {
  const steps = Math.max(0, Math.min(MAX_SMOOTHING, Math.round(iterations)));
  let current: Point[] = points.map((pt) => ({ x: pt.x, y: pt.y }));
  if (steps === 0 || current.length < 3) return current;

  for (let iter = 0; iter < steps; iter += 1) {
    const n = current.length;
    if (n * 2 > MAX_CHAIKIN_POINTS) break;
    const next: Point[] = [];
    for (let i = 0; i < n; i += 1) {
      const a = current[i];
      const b = current[(i + 1) % n];
      next.push({
        x: clamp(0.75 * a.x + 0.25 * b.x, 0, maxWidth),
        y: clamp(0.75 * a.y + 0.25 * b.y, 0, maxHeight),
      });
      next.push({
        x: clamp(0.25 * a.x + 0.75 * b.x, 0, maxWidth),
        y: clamp(0.25 * a.y + 0.75 * b.y, 0, maxHeight),
      });
    }
    current = next;
  }
  return current;
}

/**
 * Marching Squares iso-contour extraction on a padded scalar field.
 * Grid cell (cx, cy) corresponds to sample corners at world coords (cx - 0.5, cy - 0.5).
 * Values > 0 are treated as foreground; values <= 0 are treated as background.
 * Every contour keeps the foreground on the right-hand side of its directed walk,
 * guaranteeing a strictly 2-regular graph and closed loops only.
 */
export function extractIsoContours(
  field: Float32Array,
  width: number,
  height: number,
): Point[][] {
  const pw = width + 2;
  const ph = height + 2;

  const hEdgeId = (ex: number, ey: number): number => (ey * pw + ex) * 2;
  const vEdgeId = (ex: number, ey: number): number => (ey * pw + ex) * 2 + 1;

  const edgePos = (edgeId: number): Point => {
    const isVert = (edgeId & 1) === 1;
    const cellIdx = (edgeId - (edgeId & 1)) / 2;
    const ey = Math.floor(cellIdx / pw);
    const ex = cellIdx - ey * pw;

    if (!isVert) {
      const v0 = field[ey * pw + ex];
      const v1 = field[ey * pw + ex + 1];
      const denom = v1 - v0;
      const t = Math.abs(denom) > 1e-6 ? clamp(-v0 / denom, 0.02, 0.98) : 0.5;
      return {
        x: clamp(ex - 0.5 + t, 0, width),
        y: clamp(ey - 0.5, 0, height),
      };
    }

    const v0 = field[ey * pw + ex];
    const v1 = field[(ey + 1) * pw + ex];
    const denom = v1 - v0;
    const t = Math.abs(denom) > 1e-6 ? clamp(-v0 / denom, 0.02, 0.98) : 0.5;
    return {
      x: clamp(ex - 0.5, 0, width),
      y: clamp(ey - 0.5 + t, 0, height),
    };
  };

  // Directed adjacency map: fromEdgeId -> toEdgeId
  const nextEdge: Map<number, number> = new Map();

  for (let cy = 0; cy < ph - 1; cy += 1) {
    const row0 = cy * pw;
    const row1 = (cy + 1) * pw;
    for (let cx = 0; cx < pw - 1; cx += 1) {
      const tl = field[row0 + cx] > 0 ? 8 : 0;
      const tr = field[row0 + cx + 1] > 0 ? 4 : 0;
      const br = field[row1 + cx + 1] > 0 ? 2 : 0;
      const bl = field[row1 + cx] > 0 ? 1 : 0;
      const mask = tl | tr | br | bl;

      if (mask === 0 || mask === 15) continue;

      const t = hEdgeId(cx, cy);
      const r = vEdgeId(cx + 1, cy);
      const b = hEdgeId(cx, cy + 1);
      const l = vEdgeId(cx, cy);

      switch (mask) {
        case 1:
          nextEdge.set(l, b);
          break;
        case 2:
          nextEdge.set(b, r);
          break;
        case 3:
          nextEdge.set(l, r);
          break;
        case 4:
          nextEdge.set(r, t);
          break;
        case 5:
          nextEdge.set(l, b);
          nextEdge.set(r, t);
          break;
        case 6:
          nextEdge.set(b, t);
          break;
        case 7:
          nextEdge.set(l, t);
          break;
        case 8:
          nextEdge.set(t, l);
          break;
        case 9:
          nextEdge.set(t, b);
          break;
        case 10:
          nextEdge.set(t, l);
          nextEdge.set(b, r);
          break;
        case 11:
          nextEdge.set(t, r);
          break;
        case 12:
          nextEdge.set(r, l);
          break;
        case 13:
          nextEdge.set(r, b);
          break;
        case 14:
          nextEdge.set(b, l);
          break;
        default:
          break;
      }
    }
  }

  const visited: Set<number> = new Set();
  const contours: Point[][] = [];

  for (const startEdge of nextEdge.keys()) {
    if (visited.has(startEdge)) continue;

    const loop: Point[] = [];
    let current = startEdge;
    let safety = nextEdge.size + 4;

    while (!visited.has(current) && safety > 0) {
      visited.add(current);
      loop.push(edgePos(current));
      const following = nextEdge.get(current);
      if (following === undefined) break;
      current = following;
      safety -= 1;
    }

    if (loop.length >= 3) {
      contours.push(loop);
    }
  }

  return contours;
}

function buildMonochromeField(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  threshold: number,
  invert: boolean,
): Float32Array {
  const pw = width + 2;
  const ph = height + 2;
  const field: Float32Array = new Float32Array(pw * ph);
  field.fill(-128);

  const safeThreshold = clamp(threshold, MIN_THRESHOLD, MAX_THRESHOLD);

  for (let y = 0; y < height; y += 1) {
    const rowOut = (y + 1) * pw;
    const rowIn = y * width;
    for (let x = 0; x < width; x += 1) {
      const idx = (rowIn + x) * 4;
      const lum = pixelLuminance(rgba[idx], rgba[idx + 1], rgba[idx + 2], rgba[idx + 3]);
      field[rowOut + x + 1] = invert ? lum - safeThreshold : safeThreshold - lum;
    }
  }

  return field;
}

type PosterCluster = {
  color: string;
  luminance: number;
  count: number;
};

/**
 * Deterministic 1D luminance k-means clustering over opaque pixels using a 256-bin histogram.
 * Returns clusters ordered from lightest (index 0) to darkest (index k - 1).
 */
function buildPosterClusters(
  rgba: Uint8ClampedArray,
  pixelCount: number,
  layerCount: number,
): { labels: Int8Array; clusters: PosterCluster[] } {
  const k = Math.max(MIN_LAYERS, Math.min(MAX_LAYERS, Math.round(layerCount)));
  const hist: Uint32Array = new Uint32Array(256);
  const lumBytes: Uint8Array = new Uint8Array(pixelCount);
  const labels: Int8Array = new Int8Array(pixelCount);
  labels.fill(-1);

  let opaqueCount = 0;
  let minBin = 255;
  let maxBin = 0;

  for (let i = 0; i < pixelCount; i += 1) {
    const idx = i * 4;
    if (rgba[idx + 3] < 16) continue;
    const lum = Math.round(clamp(pixelLuminance(rgba[idx], rgba[idx + 1], rgba[idx + 2], 255), 0, 255));
    lumBytes[i] = lum;
    hist[lum] += 1;
    opaqueCount += 1;
    if (lum < minBin) minBin = lum;
    if (lum > maxBin) maxBin = lum;
  }

  if (opaqueCount === 0) {
    return { labels, clusters: [] };
  }

  // Initialize centroids evenly across the observed luminance span (light -> dark)
  const centroids: Float64Array = new Float64Array(k);
  const span = Math.max(1, maxBin - minBin);
  for (let c = 0; c < k; c += 1) {
    centroids[c] = maxBin - (span * (c + 0.5)) / k;
  }

  // Run deterministic histogram k-means (up to 16 iterations)
  const binAssign: Int8Array = new Int8Array(256);
  const sumW: Float64Array = new Float64Array(k);
  const sumV: Float64Array = new Float64Array(k);

  for (let iter = 0; iter < 16; iter += 1) {
    sumW.fill(0);
    sumV.fill(0);

    for (let b = 0; b < 256; b += 1) {
      const count = hist[b];
      if (count === 0) continue;
      let bestC = 0;
      let bestDist = Math.abs(b - centroids[0]);
      for (let c = 1; c < k; c += 1) {
        const dist = Math.abs(b - centroids[c]);
        if (dist < bestDist) {
          bestDist = dist;
          bestC = c;
        }
      }
      binAssign[b] = bestC;
      sumW[bestC] += count;
      sumV[bestC] += count * b;
    }

    let moved = false;
    for (let c = 0; c < k; c += 1) {
      if (sumW[c] === 0) continue;
      const nextCentroid = sumV[c] / sumW[c];
      if (Math.abs(nextCentroid - centroids[c]) > 0.25) {
        moved = true;
      }
      centroids[c] = nextCentroid;
    }
    if (!moved) break;
  }

  // Re-assign all opaque pixels and compute mean RGB per cluster
  const sumR: Float64Array = new Float64Array(k);
  const sumG: Float64Array = new Float64Array(k);
  const sumB: Float64Array = new Float64Array(k);
  const countC: Uint32Array = new Uint32Array(k);

  for (let i = 0; i < pixelCount; i += 1) {
    const idx = i * 4;
    if (rgba[idx + 3] < 16) continue;
    const lum = lumBytes[i];
    let bestC = 0;
    let bestDist = Math.abs(lum - centroids[0]);
    for (let c = 1; c < k; c += 1) {
      const dist = Math.abs(lum - centroids[c]);
      if (dist < bestDist) {
        bestDist = dist;
        bestC = c;
      }
    }
    labels[i] = bestC;
    sumR[bestC] += rgba[idx];
    sumG[bestC] += rgba[idx + 1];
    sumB[bestC] += rgba[idx + 2];
    countC[bestC] += 1;
  }

  // Keep only non-empty clusters, sorted from lightest to darkest
  const activeIndices: number[] = [];
  for (let c = 0; c < k; c += 1) {
    if (countC[c] > 0) activeIndices.push(c);
  }
  activeIndices.sort((a, b) => centroids[b] - centroids[a]);

  const remap: Int8Array = new Int8Array(k);
  remap.fill(-1);
  const clusters: PosterCluster[] = [];

  for (let pos = 0; pos < activeIndices.length; pos += 1) {
    const orig = activeIndices[pos];
    remap[orig] = pos;
    const n = countC[orig];
    const r = sumR[orig] / n;
    const g = sumG[orig] / n;
    const b = sumB[orig] / n;
    clusters.push({
      color: rgbToHex(r, g, b),
      luminance: Math.round(pixelLuminance(r, g, b, 255)),
      count: n,
    });
  }

  for (let i = 0; i < pixelCount; i += 1) {
    const oldLabel = labels[i];
    if (oldLabel >= 0) {
      labels[i] = remap[oldLabel];
    }
  }

  return { labels, clusters };
}

function buildCumulativeBinaryField(
  labels: Int8Array,
  width: number,
  height: number,
  minClusterIndex: number,
): Float32Array {
  const pw = width + 2;
  const ph = height + 2;
  const field: Float32Array = new Float32Array(pw * ph);
  field.fill(-1);

  for (let y = 0; y < height; y += 1) {
    const rowOut = (y + 1) * pw;
    const rowIn = y * width;
    for (let x = 0; x < width; x += 1) {
      const label = labels[rowIn + x];
      field[rowOut + x + 1] = label >= minClusterIndex ? 1 : -1;
    }
  }

  return field;
}

export function formatCoord(value: number, precision: number): string {
  const p = Math.max(MIN_PRECISION, Math.min(MAX_PRECISION, Math.round(precision)));
  const factor = 10 ** p;
  const rounded = Math.round(value * factor) / factor;
  const safe = Object.is(rounded, -0) || Math.abs(rounded) < 1e-9 ? 0 : rounded;
  if (p === 0) return String(Math.round(safe));
  return safe
    .toFixed(p)
    .replace(/\.0+$/, '')
    .replace(/(\.\d*?)0+$/, '$1');
}

function encodeContoursToPathData(
  contours: readonly Point[][],
  precision: number,
): { pathData: string; contourCount: number; vertexCount: number } {
  const segments: string[] = [];
  let contourCount = 0;
  let vertexCount = 0;

  for (let c = 0; c < contours.length; c += 1) {
    const pts = contours[c];
    if (pts.length < 3) continue;

    const deduped: Array<[string, string]> = [];
    for (let i = 0; i < pts.length; i += 1) {
      const fx = formatCoord(pts[i].x, precision);
      const fy = formatCoord(pts[i].y, precision);
      const prev = deduped.length > 0 ? deduped[deduped.length - 1] : null;
      if (!prev || prev[0] !== fx || prev[1] !== fy) {
        deduped.push([fx, fy]);
      }
    }

    if (deduped.length > 1) {
      const first = deduped[0];
      const last = deduped[deduped.length - 1];
      if (first[0] === last[0] && first[1] === last[1]) {
        deduped.pop();
      }
    }

    if (deduped.length < 3) continue;

    const cmds: string[] = [`M${deduped[0][0]} ${deduped[0][1]}`];
    for (let i = 1; i < deduped.length; i += 1) {
      cmds.push(`L${deduped[i][0]} ${deduped[i][1]}`);
    }
    cmds.push('Z');
    segments.push(cmds.join(''));
    contourCount += 1;
    vertexCount += deduped.length;
  }

  return {
    pathData: segments.join(''),
    contourCount,
    vertexCount,
  };
}

function processFieldToLayer(
  field: Float32Array,
  width: number,
  height: number,
  color: string,
  luminance: number,
  options: TraceOptions,
): TracedLayer | null {
  const rawContours = extractIsoContours(field, width, height);
  const processed: Point[][] = [];
  const minArea = clamp(options.minArea, MIN_SPECKLE_AREA, MAX_SPECKLE_AREA);
  const tolerance = clamp(options.tolerance, MIN_TOLERANCE, MAX_TOLERANCE);
  const smoothing = Math.round(clamp(options.smoothing, MIN_SMOOTHING, MAX_SMOOTHING));

  for (let i = 0; i < rawContours.length; i += 1) {
    const loop = rawContours[i];
    const area = Math.abs(computeSignedArea(loop));
    if (minArea > 0 && area < minArea) continue;
    const simplified = tolerance > 0 ? simplifyClosedLoop(loop, tolerance) : loop;
    const smoothed = smoothing > 0 ? smoothClosedLoop(simplified, smoothing, width, height) : simplified;
    if (smoothed.length >= 3) {
      processed.push(smoothed);
    }
  }

  const encoded = encodeContoursToPathData(processed, options.precision);
  if (encoded.contourCount === 0 || !encoded.pathData) {
    return null;
  }

  return {
    color,
    luminance,
    pathData: encoded.pathData,
    contourCount: encoded.contourCount,
    vertexCount: encoded.vertexCount,
  };
}

export function buildSvgDocument(
  width: number,
  height: number,
  layers: readonly TracedLayer[],
  transparentBg: boolean,
  backgroundColor: string,
): string {
  const safeBg = normalizeHexColor(backgroundColor, DEFAULT_BG_COLOR);
  const lines: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
  ];

  if (!transparentBg) {
    lines.push(`<rect width="${width}" height="${height}" fill="${safeBg}"/>`);
  }

  for (let i = 0; i < layers.length; i += 1) {
    const layer = layers[i];
    lines.push(
      `<path fill="${layer.color}" fill-rule="evenodd" d="${layer.pathData}"/>`,
    );
  }

  lines.push('</svg>');
  return lines.join('\n');
}

/**
 * Traces RGBA pixel data into a clean, compact SVG document.
 */
export function traceRgbaToSvg(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  rawOptions: Partial<TraceOptions> = {},
): Result<TraceResult, TraceError> {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return { ok: false, error: 'invalid_dimensions' };
  }

  const pixelCount = width * height;
  if (rgba.length !== pixelCount * 4) {
    return { ok: false, error: 'invalid_rgba_length' };
  }

  const options: TraceOptions = {
    mode: rawOptions.mode === 'posterized' ? 'posterized' : 'monochrome',
    threshold: clamp(rawOptions.threshold ?? DEFAULT_THRESHOLD, MIN_THRESHOLD, MAX_THRESHOLD),
    invert: Boolean(rawOptions.invert),
    fillColor: normalizeHexColor(rawOptions.fillColor ?? DEFAULT_FILL_COLOR, DEFAULT_FILL_COLOR),
    transparentBg: rawOptions.transparentBg ?? true,
    backgroundColor: normalizeHexColor(
      rawOptions.backgroundColor ?? DEFAULT_BG_COLOR,
      DEFAULT_BG_COLOR,
    ),
    layers: Math.round(clamp(rawOptions.layers ?? DEFAULT_LAYERS, MIN_LAYERS, MAX_LAYERS)),
    tolerance: clamp(rawOptions.tolerance ?? DEFAULT_TOLERANCE, MIN_TOLERANCE, MAX_TOLERANCE),
    smoothing: Math.round(clamp(rawOptions.smoothing ?? DEFAULT_SMOOTHING, MIN_SMOOTHING, MAX_SMOOTHING)),
    minArea: clamp(rawOptions.minArea ?? DEFAULT_SPECKLE_AREA, MIN_SPECKLE_AREA, MAX_SPECKLE_AREA),
    precision: Math.round(clamp(rawOptions.precision ?? DEFAULT_PRECISION, MIN_PRECISION, MAX_PRECISION)),
  };

  const tracedLayers: TracedLayer[] = [];

  if (options.mode === 'monochrome') {
    const field = buildMonochromeField(rgba, width, height, options.threshold, options.invert);
    const layer = processFieldToLayer(
      field,
      width,
      height,
      options.fillColor,
      options.invert ? 255 : 0,
      options,
    );
    if (layer) {
      tracedLayers.push(layer);
    }
  } else {
    const { labels, clusters } = buildPosterClusters(rgba, pixelCount, options.layers);
    if (clusters.length === 0) {
      return { ok: false, error: 'empty_image' };
    }
    const startIdx = options.transparentBg && clusters.length > 1 ? 1 : 0;
    for (let c = startIdx; c < clusters.length; c += 1) {
      const field = buildCumulativeBinaryField(labels, width, height, c);
      const layer = processFieldToLayer(
        field,
        width,
        height,
        clusters[c].color,
        clusters[c].luminance,
        options,
      );
      if (layer) {
        tracedLayers.push(layer);
      }
    }
  }

  const svg = buildSvgDocument(
    width,
    height,
    tracedLayers,
    options.transparentBg,
    options.backgroundColor,
  );

  let contourCount = 0;
  let vertexCount = 0;
  for (let i = 0; i < tracedLayers.length; i += 1) {
    contourCount += tracedLayers[i].contourCount;
    vertexCount += tracedLayers[i].vertexCount;
  }

  return {
    ok: true,
    value: {
      svg,
      width,
      height,
      mode: options.mode,
      layers: tracedLayers,
      pathCount: tracedLayers.length,
      contourCount,
      vertexCount,
      svgBytes: computeUtf8ByteLength(svg),
    },
  };
}
