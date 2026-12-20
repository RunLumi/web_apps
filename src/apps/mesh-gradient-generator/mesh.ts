export const MIN_POINTS = 3;
export const MAX_POINTS = 8;

export const SEED_MIN = 0;
export const SEED_MAX = 999999;

export const COORD_MIN = 0;
export const COORD_MAX = 100;

export const RADIUS_MIN = 15;
export const RADIUS_MAX = 120;

export const OPACITY_MIN = 0.05;
export const OPACITY_MAX = 1;

export const BLUR_MIN = 0;
export const BLUR_MAX = 120;

export const HARMONY_MODES = ['analogous', 'triadic', 'warm', 'cool', 'pastel'] as const;
export type HarmonyMode = (typeof HARMONY_MODES)[number];

export const EXPORT_TABS = ['css', 'svg', 'png'] as const;
export type ExportTab = (typeof EXPORT_TABS)[number];

export const RESOLUTION_IDS = ['desktop', 'qhd', 'mobile', 'og', 'square'] as const;
export type ResolutionId = (typeof RESOLUTION_IDS)[number];

export type WallpaperResolution = {
  id: ResolutionId;
  width: number;
  height: number;
};

export const WALLPAPER_RESOLUTIONS: readonly WallpaperResolution[] = [
  { id: 'desktop', width: 1920, height: 1080 },
  { id: 'qhd', width: 2560, height: 1440 },
  { id: 'mobile', width: 1080, height: 1920 },
  { id: 'og', width: 1200, height: 630 },
  { id: 'square', width: 1080, height: 1080 },
];

export type PresetId =
  | 'aurora'
  | 'sunset'
  | 'cyber'
  | 'matcha'
  | 'coral'
  | 'lavender'
  | 'amber'
  | 'arctic';

export type MeshPoint = {
  id: string;
  color: string;
  x: number;
  y: number;
  radius: number;
  opacity: number;
};

export type MeshConfig = {
  seed: number;
  harmony: HarmonyMode;
  baseColor: string;
  blur: number;
  grain: boolean;
  points: MeshPoint[];
};

export type MeshPreset = MeshConfig & {
  id: PresetId;
};

export type MeshErrorCode =
  | 'INVALID_SEED'
  | 'INVALID_POINTS_COUNT'
  | 'INVALID_COLOR'
  | 'INVALID_COORD'
  | 'INVALID_RADIUS'
  | 'INVALID_OPACITY'
  | 'INVALID_BLUR';

export type MeshExportOutput = {
  baseColor: string;
  blur: number;
  grain: boolean;
  cssValue: string;
  css: string;
  svg: string;
  cssBytes: number;
  svgBytes: number;
  layerCount: number;
  downloadNameSvg: string;
  points: MeshPoint[];
};

export type MeshResult =
  | { ok: true; value: MeshExportOutput }
  | { ok: false; error: MeshErrorCode };

export const MESH_PRESETS: readonly MeshPreset[] = [
  {
    id: 'aurora',
    seed: 42,
    harmony: 'cool',
    baseColor: '#0b1026',
    blur: 48,
    grain: true,
    points: [
      { id: 'p1', color: '#10b981', x: 18, y: 24, radius: 62, opacity: 0.9 },
      { id: 'p2', color: '#06b6d4', x: 78, y: 20, radius: 58, opacity: 0.85 },
      { id: 'p3', color: '#6366f1', x: 52, y: 58, radius: 68, opacity: 0.88 },
      { id: 'p4', color: '#a855f7', x: 84, y: 78, radius: 54, opacity: 0.78 },
      { id: 'p5', color: '#2dd4bf', x: 16, y: 82, radius: 52, opacity: 0.72 },
    ],
  },
  {
    id: 'sunset',
    seed: 108,
    harmony: 'warm',
    baseColor: '#2d142c',
    blur: 44,
    grain: false,
    points: [
      { id: 'p1', color: '#ff7e5f', x: 22, y: 30, radius: 66, opacity: 0.95 },
      { id: 'p2', color: '#feb47b', x: 76, y: 22, radius: 58, opacity: 0.9 },
      { id: 'p3', color: '#f43f5e', x: 54, y: 66, radius: 64, opacity: 0.82 },
      { id: 'p4', color: '#fbbf24', x: 86, y: 76, radius: 48, opacity: 0.8 },
    ],
  },
  {
    id: 'cyber',
    seed: 2077,
    harmony: 'triadic',
    baseColor: '#09090f',
    blur: 42,
    grain: true,
    points: [
      { id: 'p1', color: '#ec4899', x: 16, y: 26, radius: 56, opacity: 0.9 },
      { id: 'p2', color: '#06b6d4', x: 82, y: 28, radius: 60, opacity: 0.88 },
      { id: 'p3', color: '#8b5cf6', x: 48, y: 52, radius: 62, opacity: 0.78 },
      { id: 'p4', color: '#3b82f6', x: 26, y: 82, radius: 54, opacity: 0.8 },
      { id: 'p5', color: '#f43f5e', x: 78, y: 80, radius: 50, opacity: 0.7 },
    ],
  },
  {
    id: 'matcha',
    seed: 314,
    harmony: 'pastel',
    baseColor: '#eef5ec',
    blur: 56,
    grain: false,
    points: [
      { id: 'p1', color: '#a7c957', x: 20, y: 22, radius: 64, opacity: 0.78 },
      { id: 'p2', color: '#6a994e', x: 78, y: 28, radius: 58, opacity: 0.62 },
      { id: 'p3', color: '#dde5b6', x: 48, y: 60, radius: 70, opacity: 0.85 },
      { id: 'p4', color: '#84a98c', x: 80, y: 82, radius: 56, opacity: 0.68 },
    ],
  },
  {
    id: 'coral',
    seed: 512,
    harmony: 'analogous',
    baseColor: '#1a1f36',
    blur: 46,
    grain: false,
    points: [
      { id: 'p1', color: '#fb7185', x: 24, y: 28, radius: 60, opacity: 0.92 },
      { id: 'p2', color: '#fdba74', x: 76, y: 24, radius: 56, opacity: 0.85 },
      { id: 'p3', color: '#14b8a6', x: 22, y: 78, radius: 62, opacity: 0.84 },
      { id: 'p4', color: '#38bdf8', x: 78, y: 74, radius: 58, opacity: 0.76 },
    ],
  },
  {
    id: 'lavender',
    seed: 777,
    harmony: 'pastel',
    baseColor: '#1e1b4b',
    blur: 52,
    grain: true,
    points: [
      { id: 'p1', color: '#c4b5fd', x: 20, y: 26, radius: 64, opacity: 0.86 },
      { id: 'p2', color: '#f9a8d4', x: 78, y: 22, radius: 56, opacity: 0.8 },
      { id: 'p3', color: '#818cf8', x: 52, y: 62, radius: 68, opacity: 0.88 },
      { id: 'p4', color: '#fde68a', x: 82, y: 82, radius: 46, opacity: 0.62 },
    ],
  },
  {
    id: 'amber',
    seed: 888,
    harmony: 'warm',
    baseColor: '#1c1917',
    blur: 50,
    grain: true,
    points: [
      { id: 'p1', color: '#f59e0b', x: 26, y: 30, radius: 60, opacity: 0.88 },
      { id: 'p2', color: '#d97706', x: 72, y: 68, radius: 64, opacity: 0.82 },
      { id: 'p3', color: '#64748b', x: 78, y: 22, radius: 58, opacity: 0.7 },
      { id: 'p4', color: '#b45309', x: 20, y: 80, radius: 52, opacity: 0.75 },
    ],
  },
  {
    id: 'arctic',
    seed: 909,
    harmony: 'cool',
    baseColor: '#e0f2fe',
    blur: 54,
    grain: false,
    points: [
      { id: 'p1', color: '#38bdf8', x: 18, y: 22, radius: 62, opacity: 0.72 },
      { id: 'p2', color: '#818cf8', x: 80, y: 26, radius: 58, opacity: 0.64 },
      { id: 'p3', color: '#5eead4', x: 46, y: 76, radius: 66, opacity: 0.74 },
      { id: 'p4', color: '#f8fafc', x: 78, y: 78, radius: 56, opacity: 0.9 },
    ],
  },
];

export const DEFAULT_CONFIG: MeshConfig = {
  seed: MESH_PRESETS[0].seed,
  harmony: MESH_PRESETS[0].harmony,
  baseColor: MESH_PRESETS[0].baseColor,
  blur: MESH_PRESETS[0].blur,
  grain: MESH_PRESETS[0].grain,
  points: MESH_PRESETS[0].points.map((p) => ({ ...p })),
};

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function createRng(seed: number): () => number {
  let state = (Math.floor(Math.abs(seed)) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function nextSeed(current: number): number {
  const safe = Number.isFinite(current) ? Math.floor(Math.abs(current)) : 42;
  const candidate = (Math.imul(safe + 1, 1664525) + 1013904223) >>> 0;
  return candidate % (SEED_MAX + 1);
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

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const norm = normalizeHexColor(hex);
  if (!norm) return null;
  const r = parseInt(norm.slice(1, 3), 16);
  const g = parseInt(norm.slice(3, 5), 16);
  const b = parseInt(norm.slice(5, 7), 16);
  return { r, g, b };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number): string =>
    Math.round(clamp(n, 0, 255))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const lig = clamp(l, 0, 100) / 100;

  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hue < 60) {
    r1 = c;
    g1 = x;
  } else if (hue < 120) {
    r1 = x;
    g1 = c;
  } else if (hue < 180) {
    g1 = c;
    b1 = x;
  } else if (hue < 240) {
    g1 = x;
    b1 = c;
  } else if (hue < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return rgbToHex((r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255);
}

export function isLightColor(hex: string): boolean {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance > 0.6;
}

export function hexToRgbaString(hex: string, opacity: number): string {
  const rgb = hexToRgb(hex) ?? { r: 0, g: 0, b: 0 };
  const alpha = round2(clamp(opacity, 0, 1));
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

export function clampPoint(point: MeshPoint): MeshPoint {
  return {
    id: point.id,
    color: normalizeHexColor(point.color) ?? '#6366f1',
    x: round1(clamp(point.x, COORD_MIN, COORD_MAX)),
    y: round1(clamp(point.y, COORD_MIN, COORD_MAX)),
    radius: round1(clamp(point.radius, RADIUS_MIN, RADIUS_MAX)),
    opacity: round2(clamp(point.opacity, OPACITY_MIN, OPACITY_MAX)),
  };
}

export function clonePreset(preset: MeshPreset): MeshConfig {
  return {
    seed: preset.seed,
    harmony: preset.harmony,
    baseColor: preset.baseColor,
    blur: preset.blur,
    grain: preset.grain,
    points: preset.points.map((p) => ({ ...p })),
  };
}

export function generateHarmonyMesh(
  seed: number,
  harmony: HarmonyMode,
  count = 5,
  options?: { blur?: number; grain?: boolean },
): MeshConfig {
  const safeSeed = Math.floor(clamp(seed, SEED_MIN, SEED_MAX));
  const safeCount = Math.floor(clamp(count, MIN_POINTS, MAX_POINTS));
  const rng = createRng(safeSeed + harmony.length * 977);

  let baseHue = rng() * 360;
  let baseSat = 45;
  let baseLight = 12;
  const hues: number[] = [];

  if (harmony === 'analogous') {
    baseSat = 42 + rng() * 18;
    baseLight = 10 + rng() * 10;
    for (let i = 0; i < safeCount; i++) {
      hues.push(baseHue + (i - (safeCount - 1) / 2) * 26 + (rng() - 0.5) * 12);
    }
  } else if (harmony === 'triadic') {
    baseSat = 38 + rng() * 16;
    baseLight = 9 + rng() * 9;
    const anchors = [baseHue, baseHue + 120, baseHue + 240];
    for (let i = 0; i < safeCount; i++) {
      hues.push(anchors[i % anchors.length] + (rng() - 0.5) * 22);
    }
  } else if (harmony === 'warm') {
    baseHue = 340 + rng() * 55;
    baseSat = 46 + rng() * 20;
    baseLight = 12 + rng() * 10;
    for (let i = 0; i < safeCount; i++) {
      hues.push(((345 + rng() * 75) % 360));
    }
  } else if (harmony === 'cool') {
    baseHue = 185 + rng() * 90;
    baseSat = 46 + rng() * 18;
    baseLight = 10 + rng() * 9;
    for (let i = 0; i < safeCount; i++) {
      hues.push(165 + rng() * 135);
    }
  } else {
    // pastel
    baseSat = 36 + rng() * 22;
    baseLight = 90 + rng() * 6;
    for (let i = 0; i < safeCount; i++) {
      hues.push(baseHue + i * (360 / safeCount) + (rng() - 0.5) * 28);
    }
  }

  const baseColor = hslToHex(baseHue, baseSat, baseLight);
  const points: MeshPoint[] = [];

  for (let i = 0; i < safeCount; i++) {
    const angle = (i / safeCount) * Math.PI * 2 + rng() * 0.65;
    const dist = 24 + rng() * 22;
    const x = round1(clamp(50 + Math.cos(angle) * dist, 8, 92));
    const y = round1(clamp(50 + Math.sin(angle) * dist, 8, 92));
    const radius = round1(clamp(48 + rng() * 26, RADIUS_MIN, RADIUS_MAX));
    const opacity =
      harmony === 'pastel'
        ? round2(clamp(0.62 + rng() * 0.28, OPACITY_MIN, OPACITY_MAX))
        : round2(clamp(0.7 + rng() * 0.26, OPACITY_MIN, OPACITY_MAX));
    const color =
      harmony === 'pastel'
        ? hslToHex(hues[i], 64 + rng() * 22, 74 + rng() * 12)
        : hslToHex(hues[i], 72 + rng() * 22, 52 + rng() * 16);

    points.push({
      id: `p${i + 1}`,
      color,
      x,
      y,
      radius,
      opacity,
    });
  }

  return {
    seed: safeSeed,
    harmony,
    baseColor,
    blur: options?.blur ?? 48,
    grain: options?.grain ?? false,
    points,
  };
}

export function shuffleHarmonyPositions(config: MeshConfig, nextSeedVal: number): MeshConfig {
  const rng = createRng(nextSeedVal);
  const count = config.points.length;
  const points = config.points.map((point, i) => {
    const angle = (i / count) * Math.PI * 2 + rng() * 0.9;
    const dist = 18 + rng() * 28;
    return clampPoint({
      ...point,
      x: 50 + Math.cos(angle) * dist,
      y: 50 + Math.sin(angle) * dist,
      radius: 44 + rng() * 32,
    });
  });
  return {
    ...config,
    seed: Math.floor(clamp(nextSeedVal, SEED_MIN, SEED_MAX)),
    points,
  };
}

export function addMeshPoint(config: MeshConfig): MeshConfig {
  if (config.points.length >= MAX_POINTS) return config;
  const rng = createRng(config.seed + config.points.length * 131);
  const nextIndex = config.points.length + 1;
  const usedIds = new Set(config.points.map((p) => p.id));
  let idNum = nextIndex;
  while (usedIds.has(`p${idNum}`)) idNum += 1;

  const baseHue = rng() * 360;
  const newPoint: MeshPoint = clampPoint({
    id: `p${idNum}`,
    color:
      config.harmony === 'pastel'
        ? hslToHex(baseHue, 70, 78)
        : hslToHex(baseHue, 82, 60),
    x: 20 + rng() * 60,
    y: 20 + rng() * 60,
    radius: 50 + rng() * 20,
    opacity: config.harmony === 'pastel' ? 0.72 : 0.85,
  });

  return {
    ...config,
    points: [...config.points, newPoint],
  };
}

export function removeMeshPoint(config: MeshConfig, pointId: string): MeshConfig {
  if (config.points.length <= MIN_POINTS) return config;
  const nextPoints = config.points.filter((p) => p.id !== pointId);
  if (nextPoints.length < MIN_POINTS) return config;
  return {
    ...config,
    points: nextPoints,
  };
}

export function validateMeshConfig(
  config: MeshConfig,
): { ok: true; baseColor: string; points: MeshPoint[] } | { ok: false; error: MeshErrorCode } {
  if (
    !Number.isFinite(config.seed) ||
    !Number.isInteger(config.seed) ||
    config.seed < SEED_MIN ||
    config.seed > SEED_MAX
  ) {
    return { ok: false, error: 'INVALID_SEED' };
  }

  if (config.points.length < MIN_POINTS || config.points.length > MAX_POINTS) {
    return { ok: false, error: 'INVALID_POINTS_COUNT' };
  }

  const baseColor = normalizeHexColor(config.baseColor);
  if (!baseColor) {
    return { ok: false, error: 'INVALID_COLOR' };
  }

  if (!Number.isFinite(config.blur) || config.blur < BLUR_MIN || config.blur > BLUR_MAX) {
    return { ok: false, error: 'INVALID_BLUR' };
  }

  const normalizedPoints: MeshPoint[] = [];
  for (const pt of config.points) {
    const color = normalizeHexColor(pt.color);
    if (!color) return { ok: false, error: 'INVALID_COLOR' };
    if (!Number.isFinite(pt.x) || pt.x < COORD_MIN || pt.x > COORD_MAX) {
      return { ok: false, error: 'INVALID_COORD' };
    }
    if (!Number.isFinite(pt.y) || pt.y < COORD_MIN || pt.y > COORD_MAX) {
      return { ok: false, error: 'INVALID_COORD' };
    }
    if (!Number.isFinite(pt.radius) || pt.radius < RADIUS_MIN || pt.radius > RADIUS_MAX) {
      return { ok: false, error: 'INVALID_RADIUS' };
    }
    if (!Number.isFinite(pt.opacity) || pt.opacity < OPACITY_MIN || pt.opacity > OPACITY_MAX) {
      return { ok: false, error: 'INVALID_OPACITY' };
    }
    normalizedPoints.push({
      id: pt.id,
      color,
      x: round1(pt.x),
      y: round1(pt.y),
      radius: round1(pt.radius),
      opacity: round2(pt.opacity),
    });
  }

  return { ok: true, baseColor, points: normalizedPoints };
}

/**
 * Computes effective stop percentage so the blur slider gently softens the
 * falloff curve in pure CSS radial-gradient layers with zero SVG dependency.
 */
function effectiveStopPercent(radius: number, blur: number): number {
  const boost = (clamp(blur, BLUR_MIN, BLUR_MAX) / BLUR_MAX) * 28;
  return round1(clamp(radius * 0.85 + boost, 18, 120));
}

export function buildCssBackgroundImage(config: MeshConfig): string {
  const layers = config.points.map((pt) => {
    const hex = normalizeHexColor(pt.color) ?? '#6366f1';
    const x = round1(clamp(pt.x, COORD_MIN, COORD_MAX));
    const y = round1(clamp(pt.y, COORD_MIN, COORD_MAX));
    const stop = effectiveStopPercent(pt.radius, config.blur);
    const startColor = hexToRgbaString(hex, pt.opacity);
    const endColor = hexToRgbaString(hex, 0);
    return `radial-gradient(circle at ${x}% ${y}%, ${startColor} 0%, ${endColor} ${stop}%)`;
  });
  return layers.join(', ');
}

export function serializeMeshCss(config: MeshConfig): string {
  const baseColor = normalizeHexColor(config.baseColor) ?? '#0b1026';
  const layers = config.points.map((pt) => {
    const hex = normalizeHexColor(pt.color) ?? '#6366f1';
    const x = round1(clamp(pt.x, COORD_MIN, COORD_MAX));
    const y = round1(clamp(pt.y, COORD_MIN, COORD_MAX));
    const stop = effectiveStopPercent(pt.radius, config.blur);
    const startColor = hexToRgbaString(hex, pt.opacity);
    const endColor = hexToRgbaString(hex, 0);
    return `    radial-gradient(circle at ${x}% ${y}%, ${startColor} 0%, ${endColor} ${stop}%)`;
  });

  const lines: string[] = [
    '.mesh-gradient {',
    `  background-color: ${baseColor};`,
    '  background-image:',
    layers.join(',\n') + ';',
    '  background-repeat: no-repeat;',
    '  background-size: cover;',
  ];

  if (config.grain) {
    lines.push('  filter: contrast(1.03);');
  }

  lines.push('}');
  return lines.join('\n');
}

export function serializeMeshSvg(
  config: MeshConfig,
  width = 1600,
  height = 900,
): string {
  const safeW = Math.round(clamp(width, 200, 4096));
  const safeH = Math.round(clamp(height, 200, 4096));
  const baseColor = normalizeHexColor(config.baseColor) ?? '#0b1026';
  const stdDev = round1((clamp(config.blur, BLUR_MIN, BLUR_MAX) / 120) * (Math.max(safeW, safeH) * 0.08));
  const maxDim = Math.max(safeW, safeH);

  const gradDefs = config.points
    .map((pt, i) => {
      const hex = normalizeHexColor(pt.color) ?? '#6366f1';
      const op = round2(clamp(pt.opacity, OPACITY_MIN, OPACITY_MAX));
      return [
        `    <radialGradient id="mg-${i}" cx="50%" cy="50%" r="50%">`,
        `      <stop offset="0%" stop-color="${hex}" stop-opacity="${op}" />`,
        `      <stop offset="100%" stop-color="${hex}" stop-opacity="0" />`,
        '    </radialGradient>',
      ].join('\n');
    })
    .join('\n');

  const blurFilter =
    stdDev > 0
      ? [
          '    <filter id="mesh-blur" x="-30%" y="-30%" width="160%" height="160%">',
          `      <feGaussianBlur stdDeviation="${stdDev}" />`,
          '    </filter>',
        ].join('\n')
      : '';

  const grainFilter = config.grain
    ? [
        '    <filter id="mesh-grain" x="0%" y="0%" width="100%" height="100%">',
        '      <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="3" stitchTiles="stitch" />',
        '      <feColorMatrix type="saturate" values="0" />',
        '    </filter>',
      ].join('\n')
    : '';

  const circles = config.points
    .map((pt, i) => {
      const cx = round1((clamp(pt.x, COORD_MIN, COORD_MAX) / 100) * safeW);
      const cy = round1((clamp(pt.y, COORD_MIN, COORD_MAX) / 100) * safeH);
      const r = round1((clamp(pt.radius, RADIUS_MIN, RADIUS_MAX) / 100) * maxDim * 0.72);
      return `    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#mg-${i})" />`;
    })
    .join('\n');

  const groupOpen = stdDev > 0 ? '  <g filter="url(#mesh-blur)">' : '  <g>';
  const defsParts = [gradDefs, blurFilter, grainFilter].filter(Boolean).join('\n');
  const grainRect = config.grain
    ? `  <rect width="${safeW}" height="${safeH}" filter="url(#mesh-grain)" opacity="0.065" />`
    : '';

  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${safeW} ${safeH}" width="${safeW}" height="${safeH}" preserveAspectRatio="xMidYMid slice">`,
    '  <defs>',
    defsParts,
    '  </defs>',
    `  <rect width="${safeW}" height="${safeH}" fill="${baseColor}" />`,
    groupOpen,
    circles,
    '  </g>',
  ];
  if (grainRect) parts.push(grainRect);
  parts.push('</svg>');

  return parts.join('\n');
}

export function utf8ByteLength(text: string): number {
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

export function getResolution(id: ResolutionId): WallpaperResolution {
  return WALLPAPER_RESOLUTIONS.find((r) => r.id === id) ?? WALLPAPER_RESOLUTIONS[0];
}

export function buildPngFilename(label: string, resolution: WallpaperResolution): string {
  const safe = label.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'custom';
  return `mesh-gradient-${safe}-${resolution.width}x${resolution.height}.png`;
}

export function generateMeshExport(
  config: MeshConfig,
  svgWidth = 1600,
  svgHeight = 900,
): MeshResult {
  const validation = validateMeshConfig(config);
  if (!validation.ok) return validation;

  const cleanConfig: MeshConfig = {
    seed: config.seed,
    harmony: config.harmony,
    baseColor: validation.baseColor,
    blur: round1(config.blur),
    grain: config.grain,
    points: validation.points,
  };

  const cssValue = buildCssBackgroundImage(cleanConfig);
  const css = serializeMeshCss(cleanConfig);
  const svg = serializeMeshSvg(cleanConfig, svgWidth, svgHeight);

  return {
    ok: true,
    value: {
      baseColor: cleanConfig.baseColor,
      blur: cleanConfig.blur,
      grain: cleanConfig.grain,
      cssValue,
      css,
      svg,
      cssBytes: utf8ByteLength(css),
      svgBytes: utf8ByteLength(svg),
      layerCount: cleanConfig.points.length,
      downloadNameSvg: `mesh-gradient-${cleanConfig.seed}.svg`,
      points: cleanConfig.points,
    },
  };
}
