export type FillMode = 'solid' | 'linear-gradient' | 'outline';
export type OutputFormat = 'svg' | 'path';

export type Point2D = {
  x: number;
  y: number;
};

export type GradientCoords = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

export type BlobConfig = {
  points: number;
  complexity: number;
  contrast: number;
  size: number;
  seed: number;
  fillMode: FillMode;
  color1: string;
  color2: string;
  gradientAngle: number;
  strokeWidth: number;
};

export type BlobResult = {
  config: BlobConfig;
  points: Point2D[];
  path: string;
  gradient: GradientCoords;
  gradientId: string;
  viewBox: string;
};

export const POINTS_MIN = 4;
export const POINTS_MAX = 16;
export const DEFAULT_POINTS = 8;

export const COMPLEXITY_MIN = 0;
export const COMPLEXITY_MAX = 100;
export const DEFAULT_COMPLEXITY = 40;

export const CONTRAST_MIN = 10;
export const CONTRAST_MAX = 100;
export const DEFAULT_CONTRAST = 50;

export const SIZE_MIN = 200;
export const SIZE_MAX = 800;
export const SIZE_STEP = 50;
export const DEFAULT_SIZE = 400;

export const SEED_MIN = 0;
export const SEED_MAX = 999999;
export const DEFAULT_SEED = 42;

export const STROKE_MIN = 1;
export const STROKE_MAX = 24;
export const DEFAULT_STROKE_WIDTH = 6;

export const ANGLE_MIN = 0;
export const ANGLE_MAX = 360;
export const DEFAULT_GRADIENT_ANGLE = 135;

export const DEFAULT_COLOR_1 = '#6366f1';
export const DEFAULT_COLOR_2 = '#ec4899';

const HEX_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const MAX_RADIUS_RATIO = 0.4;
const ANGLE_JITTER_FACTOR = 0.24;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return rounded === 0 ? 0 : rounded;
}

function formatNum(value: number): string {
  const rounded = round(value, 2);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, '');
}

/**
 * Deterministic 32-bit PRNG (Mulberry32). Identical seeds always emit identical sequences.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** CJK input methods type full-width ASCII (U+FF01 to U+FF5E); read it as the ASCII it stands for. */
function toHalfWidth(value: string): string {
  return value.replace(/[\uff01-\uff5e]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

export function isValidHex(value: string): boolean {
  return HEX_PATTERN.test(toHalfWidth(value).trim());
}

export function normalizeHex(value: string, fallback = DEFAULT_COLOR_1): string {
  const trimmed = toHalfWidth(value).trim();
  if (!HEX_PATTERN.test(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return trimmed.toLowerCase();
}

export function parseSeedInput(raw: string): { ok: true; value: number } | { ok: false } {
  const trimmed = toHalfWidth(raw).trim();
  if (!/^\d+$/.test(trimmed)) return { ok: false };
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < SEED_MIN || parsed > SEED_MAX) {
    return { ok: false };
  }
  return { ok: true, value: parsed };
}

export function randomSeed(rng: () => number = Math.random): number {
  return Math.floor(clamp(rng(), 0, 0.999999) * (SEED_MAX + 1));
}

export function createDefaultConfig(): BlobConfig {
  return {
    points: DEFAULT_POINTS,
    complexity: DEFAULT_COMPLEXITY,
    contrast: DEFAULT_CONTRAST,
    size: DEFAULT_SIZE,
    seed: DEFAULT_SEED,
    fillMode: 'linear-gradient',
    color1: DEFAULT_COLOR_1,
    color2: DEFAULT_COLOR_2,
    gradientAngle: DEFAULT_GRADIENT_ANGLE,
    strokeWidth: DEFAULT_STROKE_WIDTH,
  };
}

export function sanitizeBlobConfig(input: Partial<BlobConfig>): BlobConfig {
  const base = createDefaultConfig();
  const points = Math.round(clamp(input.points ?? base.points, POINTS_MIN, POINTS_MAX));
  const complexity = Math.round(
    clamp(input.complexity ?? base.complexity, COMPLEXITY_MIN, COMPLEXITY_MAX),
  );
  const contrast = Math.round(clamp(input.contrast ?? base.contrast, CONTRAST_MIN, CONTRAST_MAX));
  const size = Math.round(clamp(input.size ?? base.size, SIZE_MIN, SIZE_MAX));
  const rawSeed = input.seed ?? base.seed;
  const seed = Number.isFinite(rawSeed)
    ? Math.round(clamp(rawSeed, SEED_MIN, SEED_MAX))
    : base.seed;
  const fillMode: FillMode =
    input.fillMode === 'solid' ||
    input.fillMode === 'linear-gradient' ||
    input.fillMode === 'outline'
      ? input.fillMode
      : base.fillMode;
  const color1 = normalizeHex(input.color1 ?? base.color1, base.color1);
  const color2 = normalizeHex(input.color2 ?? base.color2, base.color2);
  const gradientAngle = Math.round(
    clamp(input.gradientAngle ?? base.gradientAngle, ANGLE_MIN, ANGLE_MAX),
  );
  const strokeWidth = Math.round(
    clamp(input.strokeWidth ?? base.strokeWidth, STROKE_MIN, STROKE_MAX),
  );

  return {
    points,
    complexity,
    contrast,
    size,
    seed,
    fillMode,
    color1,
    color2,
    gradientAngle,
    strokeWidth,
  };
}

/**
 * Computes evenly spaced polar vertices around the viewBox center with seeded radial
 * and subtle angular variation. Keeps a safe margin inside viewBox for stroke outlines.
 */
export function generateBlobPoints(
  options: Pick<BlobConfig, 'points' | 'complexity' | 'contrast' | 'size' | 'seed'>,
): Point2D[] {
  const count = Math.round(clamp(options.points, POINTS_MIN, POINTS_MAX));
  const complexity = clamp(options.complexity, COMPLEXITY_MIN, COMPLEXITY_MAX) / 100;
  const contrastFloor = clamp(options.contrast, CONTRAST_MIN, CONTRAST_MAX) / 100;
  const size = Math.round(clamp(options.size, SIZE_MIN, SIZE_MAX));
  const seed = Number.isFinite(options.seed)
    ? Math.round(clamp(options.seed, SEED_MIN, SEED_MAX))
    : DEFAULT_SEED;

  const center = size / 2;
  const maxRadius = size * MAX_RADIUS_RATIO;
  const minRadius = maxRadius * contrastFloor;
  const stepAngle = (Math.PI * 2) / count;
  const rng = mulberry32(seed);

  const vertices: Point2D[] = [];
  for (let i = 0; i < count; i += 1) {
    const radialSample = rng();
    const angleSample = rng();
    const baseAngle = i * stepAngle - Math.PI / 2;
    const angleOffset = (angleSample - 0.5) * stepAngle * ANGLE_JITTER_FACTOR * complexity;
    const angle = baseAngle + angleOffset;
    const variedRadius = minRadius + radialSample * (maxRadius - minRadius);
    const radius = maxRadius * (1 - complexity) + variedRadius * complexity;

    vertices.push({
      x: round(center + Math.cos(angle) * radius, 2),
      y: round(center + Math.sin(angle) * radius, 2),
    });
  }

  return vertices;
}

/**
 * Converts a closed loop of 2D vertices into a C1-smooth cubic Bezier SVG path
 * using uniform Catmull-Rom spline tangents.
 */
export function catmullRomToBezierPath(vertices: readonly Point2D[]): string {
  const n = vertices.length;
  if (n < 3) return '';

  const parts: string[] = [`M ${formatNum(vertices[0].x)} ${formatNum(vertices[0].y)}`];

  for (let i = 0; i < n; i += 1) {
    const p0 = vertices[(i - 1 + n) % n];
    const p1 = vertices[i];
    const p2 = vertices[(i + 1) % n];
    const p3 = vertices[(i + 2) % n];

    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;

    parts.push(
      `C ${formatNum(c1x)} ${formatNum(c1y)}, ${formatNum(c2x)} ${formatNum(c2y)}, ${formatNum(p2.x)} ${formatNum(p2.y)}`,
    );
  }

  parts.push('Z');
  return parts.join(' ');
}

/**
 * Converts a CSS-style gradient angle (0deg = bottom to top, 90deg = left to right,
 * 135deg = top-left to bottom-right) into SVG linearGradient percentage coordinates.
 */
export function gradientCoords(angleDeg: number): GradientCoords {
  const normalized = ((angleDeg % 360) + 360) % 360;
  const rad = (normalized * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);

  return {
    x1: round((0.5 - dx * 0.5) * 100, 1),
    y1: round((0.5 - dy * 0.5) * 100, 1),
    x2: round((0.5 + dx * 0.5) * 100, 1),
    y2: round((0.5 + dy * 0.5) * 100, 1),
  };
}

export function generateBlob(input: Partial<BlobConfig> = {}): BlobResult {
  const config = sanitizeBlobConfig(input);
  const points = generateBlobPoints(config);
  const path = catmullRomToBezierPath(points);
  const gradient = gradientCoords(config.gradientAngle);
  const gradientId = `blob-grad-${config.seed}`;
  const viewBox = `0 0 ${config.size} ${config.size}`;

  return {
    config,
    points,
    path,
    gradient,
    gradientId,
    viewBox,
  };
}

export function generateBlobPath(input: Partial<BlobConfig> = {}): string {
  return generateBlob(input).path;
}

export function formatPathAttribute(path: string): string {
  return `d="${path}"`;
}

/**
 * Generates clean standalone SVG markup with no title element and no dir attribute.
 */
export function buildSvgMarkup(input: Partial<BlobConfig> = {}): string {
  const { config, path, gradient, gradientId, viewBox } = generateBlob(input);
  const lines = [`<svg viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg">`];

  if (config.fillMode === 'linear-gradient') {
    lines.push('  <defs>');
    lines.push(
      `    <linearGradient id="${gradientId}" x1="${gradient.x1}%" y1="${gradient.y1}%" x2="${gradient.x2}%" y2="${gradient.y2}%">`,
    );
    lines.push(`      <stop offset="0%" stop-color="${config.color1}" />`);
    lines.push(`      <stop offset="100%" stop-color="${config.color2}" />`);
    lines.push('    </linearGradient>');
    lines.push('  </defs>');
    lines.push(`  <path d="${path}" fill="url(#${gradientId})" />`);
  } else if (config.fillMode === 'outline') {
    lines.push(
      `  <path d="${path}" fill="none" stroke="${config.color1}" stroke-width="${config.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" />`,
    );
  } else {
    lines.push(`  <path d="${path}" fill="${config.color1}" />`);
  }

  lines.push('</svg>');
  return lines.join('\n');
}

export function formatBlobOutput(
  input: Partial<BlobConfig> = {},
  outputFormat: OutputFormat = 'svg',
): string {
  if (outputFormat === 'path') {
    return formatPathAttribute(generateBlobPath(input));
  }
  return buildSvgMarkup(input);
}
