export type WaveStyle = 'sine' | 'layered' | 'peaks' | 'terraces' | 'slant' | 'arch';
export type ExportTab = 'svg' | 'css' | 'jsx';

export const WAVE_STYLES: readonly WaveStyle[] = [
  'sine',
  'layered',
  'peaks',
  'terraces',
  'slant',
  'arch',
];

export const WIDTH_PRESETS: readonly number[] = [1440, 1920, 1200, 800];

export const SEED_MIN = 0;
export const SEED_MAX = 999999;
export const COMPLEXITY_MIN = 2;
export const COMPLEXITY_MAX = 12;
export const HEIGHT_MIN = 40;
export const HEIGHT_MAX = 400;
export const AMPLITUDE_MIN = 10;
export const AMPLITUDE_MAX = 100;
export const LAYERS_MIN = 1;
export const LAYERS_MAX = 5;
export const WIDTH_MIN = 320;
export const WIDTH_MAX = 2560;
export const OPACITY_MIN = 0.05;
export const OPACITY_MAX = 1;
export const ANGLE_MIN = 0;
export const ANGLE_MAX = 360;

export type WaveConfig = {
  style: WaveStyle;
  seed: number;
  complexity: number;
  width: number;
  height: number;
  amplitude: number;
  layerCount: number;
  opacityStart: number;
  flipX: boolean;
  flipY: boolean;
  topColor: string;
  bottomColor: string;
  useGradient: boolean;
  gradientColor: string;
  gradientAngle: number;
};

export const DEFAULT_CONFIG: WaveConfig = {
  style: 'layered',
  seed: 42,
  complexity: 5,
  width: 1440,
  height: 160,
  amplitude: 65,
  layerCount: 3,
  opacityStart: 0.2,
  flipX: false,
  flipY: false,
  topColor: '#0f172a',
  bottomColor: '#3b82f6',
  useGradient: false,
  gradientColor: '#8b5cf6',
  gradientAngle: 0,
};

export type WaveErrorCode =
  | 'INVALID_STYLE'
  | 'INVALID_SEED'
  | 'INVALID_COMPLEXITY'
  | 'INVALID_DIMENSIONS'
  | 'INVALID_AMPLITUDE'
  | 'INVALID_LAYERS'
  | 'INVALID_OPACITY'
  | 'INVALID_ANGLE'
  | 'INVALID_COLOR';

export type Result<T> = { ok: true; value: T } | { ok: false; error: WaveErrorCode };

export type WaveLayer = {
  index: number;
  d: string;
  opacity: number;
};

export type GradientCoords = {
  x1: string;
  y1: string;
  x2: string;
  y2: string;
};

export type GeneratedWave = {
  width: number;
  height: number;
  viewBox: string;
  layers: WaveLayer[];
  gradientCoords: GradientCoords;
  topColor: string;
  bottomColor: string;
  gradientColor: string;
  svg: string;
  cssDataUri: string;
  css: string;
  jsx: string;
  svgBytes: number;
  cssBytes: number;
  commandCount: number;
  downloadName: string;
};

type Point = {
  x: number;
  y: number;
};

function round2(n: number): number {
  const rounded = Math.round(n * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function fmt(n: number): string {
  const v = round2(n);
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/\.?0+$/, '');
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic Mulberry32 PRNG — zero Math.random(). */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalizeHexColor(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

export function isLightColor(hex: string): boolean {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return false;
  const r = parseInt(normalized.slice(1, 3), 16) / 255;
  const g = parseInt(normalized.slice(3, 5), 16) / 255;
  const b = parseInt(normalized.slice(5, 7), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.56;
}

export function computeGradientCoords(angleDeg: number): GradientCoords {
  const rad = ((angleDeg % 360) * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const x1 = round2(50 - dx * 50);
  const y1 = round2(50 - dy * 50);
  const x2 = round2(50 + dx * 50);
  const y2 = round2(50 + dy * 50);
  return {
    x1: `${fmt(x1)}%`,
    y1: `${fmt(y1)}%`,
    x2: `${fmt(x2)}%`,
    y2: `${fmt(y2)}%`,
  };
}

export function computeLayerOpacities(layerCount: number, opacityStart: number): number[] {
  if (layerCount <= 1) return [1];
  const opacities: number[] = [];
  for (let i = 0; i < layerCount; i++) {
    const t = i / (layerCount - 1);
    opacities.push(round2(opacityStart + (1 - opacityStart) * t));
  }
  return opacities;
}

function validateConfig(
  config: WaveConfig,
): Result<{ topColor: string; bottomColor: string; gradientColor: string }> {
  if (!WAVE_STYLES.includes(config.style)) {
    return { ok: false, error: 'INVALID_STYLE' };
  }
  if (
    !Number.isFinite(config.seed) ||
    !Number.isInteger(config.seed) ||
    config.seed < SEED_MIN ||
    config.seed > SEED_MAX
  ) {
    return { ok: false, error: 'INVALID_SEED' };
  }
  if (
    !Number.isFinite(config.complexity) ||
    !Number.isInteger(config.complexity) ||
    config.complexity < COMPLEXITY_MIN ||
    config.complexity > COMPLEXITY_MAX
  ) {
    return { ok: false, error: 'INVALID_COMPLEXITY' };
  }
  if (
    !Number.isFinite(config.width) ||
    !Number.isFinite(config.height) ||
    config.width < WIDTH_MIN ||
    config.width > WIDTH_MAX ||
    config.height < HEIGHT_MIN ||
    config.height > HEIGHT_MAX
  ) {
    return { ok: false, error: 'INVALID_DIMENSIONS' };
  }
  if (
    !Number.isFinite(config.amplitude) ||
    config.amplitude < AMPLITUDE_MIN ||
    config.amplitude > AMPLITUDE_MAX
  ) {
    return { ok: false, error: 'INVALID_AMPLITUDE' };
  }
  if (
    !Number.isFinite(config.layerCount) ||
    !Number.isInteger(config.layerCount) ||
    config.layerCount < LAYERS_MIN ||
    config.layerCount > LAYERS_MAX
  ) {
    return { ok: false, error: 'INVALID_LAYERS' };
  }
  if (
    !Number.isFinite(config.opacityStart) ||
    config.opacityStart < OPACITY_MIN ||
    config.opacityStart > OPACITY_MAX
  ) {
    return { ok: false, error: 'INVALID_OPACITY' };
  }
  if (
    !Number.isFinite(config.gradientAngle) ||
    config.gradientAngle < ANGLE_MIN ||
    config.gradientAngle > ANGLE_MAX
  ) {
    return { ok: false, error: 'INVALID_ANGLE' };
  }

  const topColor = normalizeHexColor(config.topColor);
  const bottomColor = normalizeHexColor(config.bottomColor);
  const gradientColor = normalizeHexColor(config.gradientColor);
  if (!topColor || !bottomColor || (config.useGradient && !gradientColor)) {
    return { ok: false, error: 'INVALID_COLOR' };
  }

  return {
    ok: true,
    value: {
      topColor,
      bottomColor,
      gradientColor: gradientColor ?? bottomColor,
    },
  };
}

function layerBaselineRatio(layerIndex: number, layerCount: number, style: WaveStyle): number {
  if (layerCount === 1) {
    if (style === 'slant') return 0.5;
    if (style === 'arch') return 0.54;
    return 0.52;
  }
  const t = layerIndex / (layerCount - 1);
  if (style === 'layered') {
    return 0.34 + t * 0.34;
  }
  if (style === 'peaks') {
    return 0.36 + t * 0.3;
  }
  if (style === 'terraces') {
    return 0.32 + t * 0.36;
  }
  if (style === 'arch') {
    return 0.35 + t * 0.32;
  }
  if (style === 'slant') {
    return 0.34 + t * 0.34;
  }
  return 0.36 + t * 0.3;
}

function transformPoints(
  points: Point[],
  width: number,
  height: number,
  flipX: boolean,
  flipY: boolean,
): Point[] {
  const mapped: Point[] = points.map((p) => ({
    x: round2(clamp(flipX ? width - p.x : p.x, 0, width)),
    y: round2(clamp(flipY ? height - p.y : p.y, 0, height)),
  }));
  if (flipX) {
    mapped.reverse();
  }
  return mapped;
}

function catmullRomToCubicPath(
  points: Point[],
  width: number,
  height: number,
  flipY: boolean,
): string {
  const first = points[0];
  const last = points[points.length - 1];
  const parts: string[] = [`M${fmt(first.x)} ${fmt(first.y)}`];

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = i === 0 ? points[0] : points[i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = i + 2 >= points.length ? points[points.length - 1] : points[i + 2];

    const cp1x = round2(clamp(p1.x + (p2.x - p0.x) / 6, 0, width));
    const cp1y = round2(clamp(p1.y + (p2.y - p0.y) / 6, 0, height));
    const cp2x = round2(clamp(p2.x - (p3.x - p1.x) / 6, 0, width));
    const cp2y = round2(clamp(p2.y - (p3.y - p1.y) / 6, 0, height));

    parts.push(`C${fmt(cp1x)} ${fmt(cp1y)} ${fmt(cp2x)} ${fmt(cp2y)} ${fmt(p2.x)} ${fmt(p2.y)}`);
  }

  const closeY = flipY ? 0 : height;
  parts.push(`L${fmt(last.x)} ${fmt(closeY)}L${fmt(first.x)} ${fmt(closeY)}Z`);
  return parts.join('');
}

function polylinePath(points: Point[], height: number, flipY: boolean): string {
  const first = points[0];
  const last = points[points.length - 1];
  const parts: string[] = [`M${fmt(first.x)} ${fmt(first.y)}`];
  for (let i = 1; i < points.length; i++) {
    parts.push(`L${fmt(points[i].x)} ${fmt(points[i].y)}`);
  }
  const closeY = flipY ? 0 : height;
  parts.push(`L${fmt(last.x)} ${fmt(closeY)}L${fmt(first.x)} ${fmt(closeY)}Z`);
  return parts.join('');
}

function buildSinePoints(
  width: number,
  height: number,
  complexity: number,
  ampPx: number,
  baseY: number,
  rng: () => number,
  layerIndex: number,
): Point[] {
  const samples = Math.max(4, complexity + 1);
  const cycles = Math.max(0.75, complexity / 3.2);
  const phase = rng() * Math.PI * 2 + layerIndex * 1.15;
  const subHarmonicAmp = 0.22 + rng() * 0.2;
  const subHarmonicPhase = rng() * Math.PI * 2;
  const pad = Math.min(6, height * 0.05);
  const pts: Point[] = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = t * width;
    const primary = Math.sin(t * Math.PI * 2 * cycles + phase);
    const secondary = Math.sin(t * Math.PI * 4 * (cycles * 0.5) + subHarmonicPhase) * subHarmonicAmp;
    const wave = (primary + secondary) / (1 + subHarmonicAmp);
    pts.push({
      x,
      y: clamp(baseY + wave * ampPx, pad, height - pad),
    });
  }
  return pts;
}

function buildLayeredPoints(
  width: number,
  height: number,
  complexity: number,
  ampPx: number,
  baseY: number,
  rng: () => number,
  layerIndex: number,
  layerCount: number,
): Point[] {
  const samples = Math.max(5, complexity + 2);
  const freq1 = 1 + (complexity - 2) * 0.22;
  const freq2 = freq1 * 1.7 + rng() * 0.6;
  const phase1 = rng() * Math.PI * 2 + layerIndex * 1.37;
  const phase2 = rng() * Math.PI * 2 - layerIndex * 0.85;
  const slope = (rng() - 0.5) * 0.14 * height * (layerIndex % 2 === 0 ? 1 : -1);
  const layerScale = layerCount > 1 ? 1.05 - (layerIndex / (layerCount - 1)) * 0.25 : 1;
  const pad = Math.min(6, height * 0.05);
  const pts: Point[] = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = t * width;
    const swell =
      Math.sin(t * Math.PI * 2 * freq1 + phase1) * 0.68 +
      Math.cos(t * Math.PI * 2 * freq2 + phase2) * 0.32;
    const drift = (t - 0.5) * slope;
    pts.push({
      x,
      y: clamp(baseY + swell * ampPx * layerScale + drift, pad, height - pad),
    });
  }
  return pts;
}

function buildPeaksPoints(
  width: number,
  height: number,
  complexity: number,
  ampPx: number,
  baseY: number,
  rng: () => number,
  layerIndex: number,
): Point[] {
  const segments = Math.max(2, complexity);
  const stepX = width / segments;
  const pad = Math.min(6, height * 0.05);
  const startUp = (layerIndex + (rng() > 0.5 ? 1 : 0)) % 2 === 0;
  const pts: Point[] = [];

  for (let i = 0; i <= segments; i++) {
    const isEdge = i === 0 || i === segments;
    const x = isEdge ? i * stepX : i * stepX + (rng() - 0.5) * stepX * 0.38;
    const sign = (i % 2 === 0) === startUp ? -1 : 1;
    const mag = 0.55 + rng() * 0.6;
    const y = clamp(baseY + sign * ampPx * mag, pad, height - pad);
    pts.push({ x: clamp(x, 0, width), y });
  }
  return pts;
}

function buildTerracesPoints(
  width: number,
  height: number,
  complexity: number,
  ampPx: number,
  baseY: number,
  rng: () => number,
  layerIndex: number,
): Point[] {
  const steps = Math.max(2, complexity);
  const weights: number[] = [];
  let totalWeight = 0;
  for (let i = 0; i < steps; i++) {
    const w = 0.65 + rng() * 0.8;
    weights.push(w);
    totalWeight += w;
  }

  const pad = Math.min(6, height * 0.05);
  const pts: Point[] = [];
  let cursorX = 0;
  let prevLevel = baseY;
  const direction = layerIndex % 2 === 0 ? 1 : -1;

  for (let i = 0; i < steps; i++) {
    const t = steps > 1 ? i / (steps - 1) - 0.5 : 0;
    const stepVariance = (rng() - 0.5) * 0.9;
    const y = clamp(
      baseY + (t * 1.15 * direction + stepVariance * 0.55) * ampPx,
      pad,
      height - pad,
    );
    const segW = i === steps - 1 ? width - cursorX : (weights[i] / totalWeight) * width;
    const nextX = i === steps - 1 ? width : clamp(cursorX + segW, cursorX + 1, width);

    if (i === 0) {
      pts.push({ x: 0, y });
    } else {
      pts.push({ x: cursorX, y: prevLevel });
      pts.push({ x: cursorX, y });
    }
    pts.push({ x: nextX, y });
    cursorX = nextX;
    prevLevel = y;
  }

  return pts;
}

function buildSlantPoints(
  width: number,
  height: number,
  complexity: number,
  ampPx: number,
  baseY: number,
  rng: () => number,
  layerIndex: number,
): Point[] {
  const pad = Math.min(6, height * 0.05);
  const slopeDir = rng() > 0.5 ? 1 : -1;
  const leftOffset = (0.75 + rng() * 0.45) * ampPx * slopeDir;
  const rightOffset = -(0.75 + rng() * 0.45) * ampPx * slopeDir;

  const yLeft = clamp(baseY + leftOffset + layerIndex * 4, pad, height - pad);
  const yRight = clamp(baseY + rightOffset - layerIndex * 2, pad, height - pad);

  if (complexity <= 3) {
    return [
      { x: 0, y: yLeft },
      { x: width, y: yRight },
    ];
  }

  const breaks = Math.min(6, Math.floor((complexity - 1) / 2));
  const pts: Point[] = [{ x: 0, y: yLeft }];
  for (let i = 1; i <= breaks; i++) {
    const t = i / (breaks + 1);
    const x = t * width;
    const linearY = yLeft + (yRight - yLeft) * t;
    const jitter = (rng() - 0.5) * ampPx * 0.42;
    pts.push({ x, y: clamp(linearY + jitter, pad, height - pad) });
  }
  pts.push({ x: width, y: yRight });
  return pts;
}

function buildArchPath(
  width: number,
  height: number,
  complexity: number,
  ampPx: number,
  baseY: number,
  rng: () => number,
  flipX: boolean,
  flipY: boolean,
  layerIndex: number,
): string {
  const pad = Math.min(6, height * 0.05);
  const archDir = (layerIndex === 0 && rng() < 0.35 ? 1 : -1);
  const apexRatio = 0.38 + rng() * 0.24;
  const edgeDrop = 0.72 + rng() * 0.36;
  const shoulderPull = clamp(0.18 + (complexity - 2) * 0.025, 0.16, 0.42);

  const edgeY = clamp(baseY - archDir * ampPx * edgeDrop * 0.65, pad, height - pad);
  const apexY = clamp(baseY + archDir * ampPx * 1.15, pad, height - pad);
  const leftY = clamp(edgeY + (rng() - 0.5) * ampPx * 0.16, pad, height - pad);
  const rightY = clamp(edgeY + (rng() - 0.5) * ampPx * 0.16, pad, height - pad);

  const rawApexX = apexRatio * width;
  const rawCp1X = rawApexX * (1 - shoulderPull);
  const rawCp2X = rawApexX + (width - rawApexX) * shoulderPull;

  const mapX = (x: number) => round2(clamp(flipX ? width - x : x, 0, width));
  const mapY = (y: number) => round2(clamp(flipY ? height - y : y, 0, height));

  const startX = flipX ? mapX(width) : 0;
  const startY = flipX ? mapY(rightY) : mapY(leftY);
  const endX = flipX ? mapX(0) : width;
  const endY = flipX ? mapY(leftY) : mapY(rightY);

  const cp1x = flipX ? mapX(rawCp2X) : mapX(rawCp1X);
  const cp1y = mapY(apexY);
  const cp2x = flipX ? mapX(rawCp1X) : mapX(rawCp2X);
  const cp2y = mapY(apexY);

  const closeY = flipY ? 0 : height;
  return `M${fmt(startX)} ${fmt(startY)}C${fmt(cp1x)} ${fmt(cp1y)} ${fmt(cp2x)} ${fmt(cp2y)} ${fmt(endX)} ${fmt(endY)}L${fmt(endX)} ${fmt(closeY)}L${fmt(startX)} ${fmt(closeY)}Z`;
}

function buildLayerPath(
  config: WaveConfig,
  layerIndex: number,
): string {
  const { style, seed, complexity, width, height, amplitude, layerCount, flipX, flipY } = config;
  const layerSeed = hashString(`${style}:${seed}:${layerIndex}`);
  const rng = createRng(layerSeed);
  const baseY = height * layerBaselineRatio(layerIndex, layerCount, style);
  const ampPx = height * (amplitude / 100) * 0.42;

  if (style === 'arch') {
    return buildArchPath(width, height, complexity, ampPx, baseY, rng, flipX, flipY, layerIndex);
  }

  if (style === 'sine') {
    const raw = buildSinePoints(width, height, complexity, ampPx, baseY, rng, layerIndex);
    const pts = transformPoints(raw, width, height, flipX, flipY);
    return catmullRomToCubicPath(pts, width, height, flipY);
  }

  if (style === 'layered') {
    const raw = buildLayeredPoints(
      width,
      height,
      complexity,
      ampPx,
      baseY,
      rng,
      layerIndex,
      layerCount,
    );
    const pts = transformPoints(raw, width, height, flipX, flipY);
    return catmullRomToCubicPath(pts, width, height, flipY);
  }

  if (style === 'peaks') {
    const raw = buildPeaksPoints(width, height, complexity, ampPx, baseY, rng, layerIndex);
    const pts = transformPoints(raw, width, height, flipX, flipY);
    return polylinePath(pts, height, flipY);
  }

  if (style === 'terraces') {
    const raw = buildTerracesPoints(width, height, complexity, ampPx, baseY, rng, layerIndex);
    const pts = transformPoints(raw, width, height, flipX, flipY);
    return polylinePath(pts, height, flipY);
  }

  const raw = buildSlantPoints(width, height, complexity, ampPx, baseY, rng, layerIndex);
  const pts = transformPoints(raw, width, height, flipX, flipY);
  return polylinePath(pts, height, flipY);
}

export function encodeSvgDataUri(svg: string): string {
  const withSingleQuotes = svg.replaceAll('"', "'");
  const encoded = withSingleQuotes
    .replaceAll('%', '%25')
    .replaceAll('#', '%23')
    .replaceAll('<', '%3C')
    .replaceAll('>', '%3E')
    .replaceAll('{', '%7B')
    .replaceAll('}', '%7D');
  return `url("data:image/svg+xml,${encoded}")`;
}

function buildSvgMarkup(
  width: number,
  height: number,
  layers: WaveLayer[],
  fillColor: string,
  useGradient: boolean,
  gradientColor: string,
  gradientCoords: GradientCoords,
): string {
  const viewBox = `0 0 ${fmt(width)} ${fmt(height)}`;
  const fillAttr = useGradient ? 'url(#wave-grad)' : fillColor;
  const defs = useGradient
    ? `<defs><linearGradient id="wave-grad" x1="${gradientCoords.x1}" y1="${gradientCoords.y1}" x2="${gradientCoords.x2}" y2="${gradientCoords.y2}"><stop offset="0%" stop-color="${fillColor}"/><stop offset="100%" stop-color="${gradientColor}"/></linearGradient></defs>`
    : '';
  const paths = layers
    .map((layer) => {
      const opacityAttr = layer.opacity < 1 ? ` fill-opacity="${fmt(layer.opacity)}"` : '';
      return `<path d="${layer.d}" fill="${fillAttr}"${opacityAttr}/>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="none">${defs}${paths}</svg>`;
}

function buildCssSnippet(height: number, cssDataUri: string): string {
  return [
    '.wave-divider {',
    '  width: 100%;',
    `  height: ${fmt(height)}px;`,
    '  background-repeat: no-repeat;',
    '  background-size: 100% 100%;',
    `  background-image: ${cssDataUri};`,
    '}',
  ].join('\n');
}

function buildJsxSnippet(
  width: number,
  height: number,
  layers: WaveLayer[],
  fillColor: string,
  useGradient: boolean,
  gradientColor: string,
  gradientCoords: GradientCoords,
): string {
  const viewBox = `0 0 ${fmt(width)} ${fmt(height)}`;
  const fillAttr = useGradient ? 'url(#wave-grad)' : fillColor;
  const lines: string[] = [
    'export function WaveDivider({ className = "" }: { className?: string }) {',
    '  return (',
    '    <svg',
    `      viewBox="${viewBox}"`,
    '      preserveAspectRatio="none"',
    '      aria-hidden="true"',
    '      className={className}',
    '      style={{ display: "block", width: "100%", height: "auto" }}',
    '    >',
  ];

  if (useGradient) {
    lines.push('      <defs>');
    lines.push(
      `        <linearGradient id="wave-grad" x1="${gradientCoords.x1}" y1="${gradientCoords.y1}" x2="${gradientCoords.x2}" y2="${gradientCoords.y2}">`,
    );
    lines.push(`          <stop offset="0%" stopColor="${fillColor}" />`);
    lines.push(`          <stop offset="100%" stopColor="${gradientColor}" />`);
    lines.push('        </linearGradient>');
    lines.push('      </defs>');
  }

  for (const layer of layers) {
    const opacityAttr = layer.opacity < 1 ? ` fillOpacity={${fmt(layer.opacity)}}` : '';
    lines.push(`      <path d="${layer.d}" fill="${fillAttr}"${opacityAttr} />`);
  }

  lines.push('    </svg>');
  lines.push('  );');
  lines.push('}');
  return lines.join('\n');
}

function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

function countPathCommands(layers: WaveLayer[]): number {
  let total = 0;
  for (const layer of layers) {
    const matches = layer.d.match(/[MCLZ]/g);
    total += matches ? matches.length : 0;
  }
  return total;
}

export function generateWaveDivider(config: WaveConfig): Result<GeneratedWave> {
  const valid = validateConfig(config);
  if (!valid.ok) return valid;

  const { topColor, bottomColor, gradientColor } = valid.value;
  const width = round2(config.width);
  const height = round2(config.height);
  const opacities = computeLayerOpacities(config.layerCount, config.opacityStart);

  const layers: WaveLayer[] = [];
  for (let i = 0; i < config.layerCount; i++) {
    layers.push({
      index: i,
      d: buildLayerPath(config, i),
      opacity: opacities[i],
    });
  }

  const gradientCoords = computeGradientCoords(config.gradientAngle);
  const svg = buildSvgMarkup(
    width,
    height,
    layers,
    bottomColor,
    config.useGradient,
    gradientColor,
    gradientCoords,
  );
  const cssDataUri = encodeSvgDataUri(svg);
  const css = buildCssSnippet(height, cssDataUri);
  const jsx = buildJsxSnippet(
    width,
    height,
    layers,
    bottomColor,
    config.useGradient,
    gradientColor,
    gradientCoords,
  );

  return {
    ok: true,
    value: {
      width,
      height,
      viewBox: `0 0 ${fmt(width)} ${fmt(height)}`,
      layers,
      gradientCoords,
      topColor,
      bottomColor,
      gradientColor,
      svg,
      cssDataUri,
      css,
      jsx,
      svgBytes: utf8ByteLength(svg),
      cssBytes: utf8ByteLength(css),
      commandCount: countPathCommands(layers),
      downloadName: `wave-divider-${config.style}-${config.seed}.svg`,
    },
  };
}
