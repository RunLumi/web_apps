export type NoiseType = 'fractalNoise' | 'turbulence';
export type StitchMode = 'stitch' | 'noStitch';
export type BlendMode = 'overlay' | 'soft-light' | 'multiply' | 'screen' | 'normal';
export type OutputTab = 'svg' | 'dataUri' | 'overlayCss' | 'tailwind';
export type SurfaceMode = 'gradient' | 'solid';

export type PresetId =
  | 'film-grain'
  | 'risograph'
  | 'paper-fiber'
  | 'frosted-glass'
  | 'darkroom'
  | 'brushed-horizontal'
  | 'diagonal-linen';

export type ValidationErrorCode =
  | 'invalid_type'
  | 'invalid_stitch'
  | 'invalid_blend'
  | 'invalid_freq_x'
  | 'invalid_freq_y'
  | 'invalid_octaves'
  | 'invalid_seed'
  | 'invalid_tile_size'
  | 'invalid_opacity'
  | 'invalid_contrast'
  | 'invalid_brightness'
  | 'invalid_hex'
  | 'invalid_angle';

export type Result<T> = { ok: true; value: T } | { ok: false; error: ValidationErrorCode };

export type NoiseConfig = {
  type: NoiseType;
  baseFreqX: number;
  baseFreqY: number;
  lockFreq: boolean;
  numOctaves: number;
  seed: number;
  stitchTiles: StitchMode;
  monochrome: boolean;
  opacity: number;
  contrast: number;
  brightness: number;
  blendMode: BlendMode;
  tileSize: number;
};

export type SurfaceConfig = {
  mode: SurfaceMode;
  color1: string;
  color2: string;
  angle: number;
};

export type NoisePreset = {
  id: PresetId;
  labelKey: string;
  config: NoiseConfig;
  surface: SurfaceConfig;
};

export const BASE_FREQ_MIN = 0.01;
export const BASE_FREQ_MAX = 2.0;
export const BASE_FREQ_STEP = 0.01;

export const OCTAVES_MIN = 1;
export const OCTAVES_MAX = 5;

export const SEED_MIN = 0;
export const SEED_MAX = 999;

export const TILE_SIZE_MIN = 100;
export const TILE_SIZE_MAX = 600;
export const TILE_SIZE_STEP = 10;
export const DEFAULT_TILE_SIZE = 240;

export const OPACITY_MIN = 0.02;
export const OPACITY_MAX = 1.0;
export const OPACITY_STEP = 0.01;

export const CONTRAST_MIN = 0.5;
export const CONTRAST_MAX = 3.0;
export const CONTRAST_STEP = 0.05;

export const BRIGHTNESS_MIN = -0.5;
export const BRIGHTNESS_MAX = 0.5;
export const BRIGHTNESS_STEP = 0.02;

export const ANGLE_MIN = 0;
export const ANGLE_MAX = 360;

export const NOISE_TYPES: readonly NoiseType[] = ['fractalNoise', 'turbulence'];
export const STITCH_MODES: readonly StitchMode[] = ['stitch', 'noStitch'];
export const BLEND_MODES: readonly BlendMode[] = [
  'overlay',
  'soft-light',
  'multiply',
  'screen',
  'normal',
];
export const OUTPUT_TABS: readonly OutputTab[] = ['svg', 'dataUri', 'overlayCss', 'tailwind'];

export const DEFAULT_SURFACE: SurfaceConfig = {
  mode: 'gradient',
  color1: '#4f46e5',
  color2: '#ec4899',
  angle: 135,
};

export const PRESETS: readonly NoisePreset[] = [
  {
    id: 'film-grain',
    labelKey: 'presetFilmGrain',
    config: {
      type: 'fractalNoise',
      baseFreqX: 0.75,
      baseFreqY: 0.75,
      lockFreq: true,
      numOctaves: 4,
      seed: 42,
      stitchTiles: 'stitch',
      monochrome: true,
      opacity: 0.28,
      contrast: 1.2,
      brightness: 0,
      blendMode: 'overlay',
      tileSize: 240,
    },
    surface: { mode: 'gradient', color1: '#4f46e5', color2: '#ec4899', angle: 135 },
  },
  {
    id: 'risograph',
    labelKey: 'presetRisograph',
    config: {
      type: 'turbulence',
      baseFreqX: 0.85,
      baseFreqY: 0.85,
      lockFreq: true,
      numOctaves: 2,
      seed: 17,
      stitchTiles: 'stitch',
      monochrome: true,
      opacity: 0.42,
      contrast: 2.0,
      brightness: -0.06,
      blendMode: 'multiply',
      tileSize: 220,
    },
    surface: { mode: 'gradient', color1: '#fef3c7', color2: '#fb923c', angle: 120 },
  },
  {
    id: 'paper-fiber',
    labelKey: 'presetPaperFiber',
    config: {
      type: 'fractalNoise',
      baseFreqX: 0.06,
      baseFreqY: 0.48,
      lockFreq: false,
      numOctaves: 5,
      seed: 108,
      stitchTiles: 'stitch',
      monochrome: true,
      opacity: 0.34,
      contrast: 1.35,
      brightness: 0.02,
      blendMode: 'soft-light',
      tileSize: 300,
    },
    surface: { mode: 'gradient', color1: '#f5efe6', color2: '#d6c7b2', angle: 160 },
  },
  {
    id: 'frosted-glass',
    labelKey: 'presetFrostedGlass',
    config: {
      type: 'fractalNoise',
      baseFreqX: 1.15,
      baseFreqY: 1.15,
      lockFreq: true,
      numOctaves: 3,
      seed: 256,
      stitchTiles: 'stitch',
      monochrome: true,
      opacity: 0.2,
      contrast: 1.1,
      brightness: 0.06,
      blendMode: 'screen',
      tileSize: 180,
    },
    surface: { mode: 'gradient', color1: '#0f172a', color2: '#0284c7', angle: 145 },
  },
  {
    id: 'darkroom',
    labelKey: 'presetDarkroom',
    config: {
      type: 'fractalNoise',
      baseFreqX: 1.35,
      baseFreqY: 1.35,
      lockFreq: true,
      numOctaves: 4,
      seed: 777,
      stitchTiles: 'stitch',
      monochrome: true,
      opacity: 0.38,
      contrast: 1.65,
      brightness: -0.04,
      blendMode: 'overlay',
      tileSize: 200,
    },
    surface: { mode: 'gradient', color1: '#18181b', color2: '#52525b', angle: 150 },
  },
  {
    id: 'brushed-horizontal',
    labelKey: 'presetBrushedHorizontal',
    config: {
      type: 'fractalNoise',
      baseFreqX: 0.02,
      baseFreqY: 0.92,
      lockFreq: false,
      numOctaves: 3,
      seed: 314,
      stitchTiles: 'stitch',
      monochrome: true,
      opacity: 0.26,
      contrast: 1.4,
      brightness: 0,
      blendMode: 'soft-light',
      tileSize: 320,
    },
    surface: { mode: 'gradient', color1: '#334155', color2: '#94a3b8', angle: 90 },
  },
  {
    id: 'diagonal-linen',
    labelKey: 'presetDiagonalLinen',
    config: {
      type: 'turbulence',
      baseFreqX: 0.35,
      baseFreqY: 0.68,
      lockFreq: false,
      numOctaves: 2,
      seed: 512,
      stitchTiles: 'stitch',
      monochrome: false,
      opacity: 0.22,
      contrast: 1.25,
      brightness: 0,
      blendMode: 'overlay',
      tileSize: 260,
    },
    surface: { mode: 'gradient', color1: '#065f46', color2: '#14b8a6', angle: 135 },
  },
];

export function createDefaultConfig(): NoiseConfig {
  return { ...PRESETS[0].config };
}

export function createDefaultSurface(): SurfaceConfig {
  return { ...DEFAULT_SURFACE };
}

export function getPreset(id: PresetId): NoisePreset {
  const found = PRESETS.find((preset) => preset.id === id);
  return found ?? PRESETS[0];
}

export function roundTo(value: number, decimals = 3): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatNumberCompact(value: number, maxDecimals = 3): string {
  const rounded = roundTo(value, maxDecimals);
  return String(rounded);
}

export function formatBaseFrequency(config: Pick<NoiseConfig, 'baseFreqX' | 'baseFreqY'>): string {
  const fx = roundTo(config.baseFreqX, 3);
  const fy = roundTo(config.baseFreqY, 3);
  if (fx === fy) return String(fx);
  return `${fx} ${fy}`;
}

export function computeIntercept(contrast: number, brightness: number): number {
  return roundTo((1 - contrast) / 2 + brightness, 3);
}

export function randomSeed(): number {
  return Math.floor(Math.random() * (SEED_MAX - SEED_MIN + 1)) + SEED_MIN;
}

export function isValidHex(raw: string): boolean {
  const trimmed = raw.trim();
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed);
}

export function normalizeHex(raw: string, fallback: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

export function parseSeedInput(raw: string): Result<number> {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: 'invalid_seed' };
  }
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < SEED_MIN || value > SEED_MAX) {
    return { ok: false, error: 'invalid_seed' };
  }
  return { ok: true, value };
}

export function parseFrequencyInput(raw: string, axis: 'x' | 'y' = 'x'): Result<number> {
  const error: ValidationErrorCode = axis === 'y' ? 'invalid_freq_y' : 'invalid_freq_x';
  const trimmed = raw.trim();
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return { ok: false, error };
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < BASE_FREQ_MIN || value > BASE_FREQ_MAX) {
    return { ok: false, error };
  }
  return { ok: true, value: roundTo(value, 3) };
}

export function validateNoiseConfig(config: NoiseConfig): Result<NoiseConfig> {
  if (!NOISE_TYPES.includes(config.type)) {
    return { ok: false, error: 'invalid_type' };
  }
  if (!STITCH_MODES.includes(config.stitchTiles)) {
    return { ok: false, error: 'invalid_stitch' };
  }
  if (!BLEND_MODES.includes(config.blendMode)) {
    return { ok: false, error: 'invalid_blend' };
  }
  if (
    !Number.isFinite(config.baseFreqX) ||
    config.baseFreqX < BASE_FREQ_MIN ||
    config.baseFreqX > BASE_FREQ_MAX
  ) {
    return { ok: false, error: 'invalid_freq_x' };
  }
  if (
    !Number.isFinite(config.baseFreqY) ||
    config.baseFreqY < BASE_FREQ_MIN ||
    config.baseFreqY > BASE_FREQ_MAX
  ) {
    return { ok: false, error: 'invalid_freq_y' };
  }
  if (
    !Number.isInteger(config.numOctaves) ||
    config.numOctaves < OCTAVES_MIN ||
    config.numOctaves > OCTAVES_MAX
  ) {
    return { ok: false, error: 'invalid_octaves' };
  }
  if (!Number.isInteger(config.seed) || config.seed < SEED_MIN || config.seed > SEED_MAX) {
    return { ok: false, error: 'invalid_seed' };
  }
  if (
    !Number.isFinite(config.tileSize) ||
    config.tileSize < TILE_SIZE_MIN ||
    config.tileSize > TILE_SIZE_MAX
  ) {
    return { ok: false, error: 'invalid_tile_size' };
  }
  if (
    !Number.isFinite(config.opacity) ||
    config.opacity < OPACITY_MIN ||
    config.opacity > OPACITY_MAX
  ) {
    return { ok: false, error: 'invalid_opacity' };
  }
  if (
    !Number.isFinite(config.contrast) ||
    config.contrast < CONTRAST_MIN ||
    config.contrast > CONTRAST_MAX
  ) {
    return { ok: false, error: 'invalid_contrast' };
  }
  if (
    !Number.isFinite(config.brightness) ||
    config.brightness < BRIGHTNESS_MIN ||
    config.brightness > BRIGHTNESS_MAX
  ) {
    return { ok: false, error: 'invalid_brightness' };
  }

  return {
    ok: true,
    value: {
      ...config,
      baseFreqX: roundTo(config.baseFreqX, 3),
      baseFreqY: config.lockFreq ? roundTo(config.baseFreqX, 3) : roundTo(config.baseFreqY, 3),
      tileSize: Math.round(config.tileSize),
      opacity: roundTo(config.opacity, 2),
      contrast: roundTo(config.contrast, 2),
      brightness: roundTo(config.brightness, 2),
    },
  };
}

export function validateSurfaceConfig(surface: SurfaceConfig): Result<SurfaceConfig> {
  if (!isValidHex(surface.color1)) {
    return { ok: false, error: 'invalid_hex' };
  }
  if (surface.mode === 'gradient' && !isValidHex(surface.color2)) {
    return { ok: false, error: 'invalid_hex' };
  }
  if (!Number.isFinite(surface.angle) || surface.angle < ANGLE_MIN || surface.angle > ANGLE_MAX) {
    return { ok: false, error: 'invalid_angle' };
  }
  return {
    ok: true,
    value: {
      mode: surface.mode,
      color1: normalizeHex(surface.color1, DEFAULT_SURFACE.color1),
      color2: normalizeHex(surface.color2, DEFAULT_SURFACE.color2),
      angle: Math.round(surface.angle),
    },
  };
}

export function buildSvgMarkup(
  config: NoiseConfig,
  options: { includeOpacity?: boolean } = {},
): string {
  const includeOpacity = options.includeOpacity ?? true;
  const size = Math.round(config.tileSize);
  const baseFreq = formatBaseFrequency(config);
  const effectiveFreq = config.lockFreq ? formatBaseFrequency({ baseFreqX: config.baseFreqX, baseFreqY: config.baseFreqX }) : baseFreq;
  const slope = roundTo(config.contrast, 2);
  const intercept = computeIntercept(config.contrast, config.brightness);
  const needsTransfer = slope !== 1 || intercept !== 0;

  const filterLines: string[] = [
    `    <feTurbulence type="${config.type}" baseFrequency="${effectiveFreq}" numOctaves="${config.numOctaves}" seed="${config.seed}" stitchTiles="${config.stitchTiles}" />`,
  ];

  if (config.monochrome) {
    filterLines.push(`    <feColorMatrix type="saturate" values="0" />`);
  }

  if (needsTransfer) {
    const slopeStr = formatNumberCompact(slope, 2);
    const interceptStr = formatNumberCompact(intercept, 3);
    filterLines.push(`    <feComponentTransfer>`);
    filterLines.push(`      <feFuncR type="linear" slope="${slopeStr}" intercept="${interceptStr}" />`);
    filterLines.push(`      <feFuncG type="linear" slope="${slopeStr}" intercept="${interceptStr}" />`);
    filterLines.push(`      <feFuncB type="linear" slope="${slopeStr}" intercept="${interceptStr}" />`);
    filterLines.push(`    </feComponentTransfer>`);
  }

  const opacityAttr =
    includeOpacity && roundTo(config.opacity, 2) < 1
      ? ` opacity="${formatNumberCompact(config.opacity, 2)}"`
      : '';

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
    `  <filter id="noise" x="0%" y="0%" width="100%" height="100%">`,
    ...filterLines,
    `  </filter>`,
    `  <rect width="100%" height="100%" filter="url(#noise)"${opacityAttr} />`,
    `</svg>`,
  ].join('\n');
}

export function encodeSvgDataUri(
  svgMarkup: string,
  options: { encodeSpaces?: boolean } = {},
): string {
  const minified = svgMarkup
    .replace(/>\s+</g, '><')
    .replace(/\s+/g, ' ')
    .trim();

  let encoded = minified
    .replace(/%/g, '%25')
    .replace(/"/g, "'")
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E')
    .replace(/#/g, '%23')
    .replace(/\{/g, '%7B')
    .replace(/\}/g, '%7D');

  if (options.encodeSpaces) {
    encoded = encoded.replace(/ /g, '%20');
  }

  return `data:image/svg+xml,${encoded}`;
}

export function buildCssDataUri(config: NoiseConfig): string {
  const size = Math.round(config.tileSize);
  const svg = buildSvgMarkup(config, { includeOpacity: true });
  const uri = encodeSvgDataUri(svg);
  return [
    `background-image: url("${uri}");`,
    `background-repeat: repeat;`,
    `background-size: ${size}px ${size}px;`,
  ].join('\n');
}

export function buildCssOverlay(config: NoiseConfig): string {
  const size = Math.round(config.tileSize);
  const svg = buildSvgMarkup(config, { includeOpacity: false });
  const uri = encodeSvgDataUri(svg);
  const opacity = formatNumberCompact(config.opacity, 2);
  return [
    `.grain-surface {`,
    `  position: relative;`,
    `  isolation: isolate;`,
    `}`,
    ``,
    `.grain-surface::before {`,
    `  content: "";`,
    `  position: absolute;`,
    `  inset: 0;`,
    `  pointer-events: none;`,
    `  background-image: url("${uri}");`,
    `  background-repeat: repeat;`,
    `  background-size: ${size}px ${size}px;`,
    `  opacity: ${opacity};`,
    `  mix-blend-mode: ${config.blendMode};`,
    `}`,
  ].join('\n');
}

export function buildTailwindUtility(config: NoiseConfig): string {
  const size = Math.round(config.tileSize);
  const svg = buildSvgMarkup(config, { includeOpacity: false });
  const uri = encodeSvgDataUri(svg, { encodeSpaces: true });
  const opacity = formatNumberCompact(config.opacity, 2);
  const blendClass = `mix-blend-${config.blendMode}`;
  const opacityClass = opacity === '1' ? '' : ` opacity-[${opacity}]`;
  // Escape single quotes inside single-quoted Tailwind arbitrary url() safely
  const tailwindUri = uri.replace(/'/g, '%27');
  return `<div class="pointer-events-none absolute inset-0 bg-[url('${tailwindUri}')] bg-repeat bg-[length:${size}px_${size}px]${opacityClass} ${blendClass}"></div>`;
}

export function buildOutputForTab(config: NoiseConfig, tab: OutputTab): string {
  switch (tab) {
    case 'svg':
      return buildSvgMarkup(config, { includeOpacity: true });
    case 'dataUri':
      return buildCssDataUri(config);
    case 'overlayCss':
      return buildCssOverlay(config);
    case 'tailwind':
      return buildTailwindUtility(config);
    default:
      return buildSvgMarkup(config, { includeOpacity: true });
  }
}

export function buildSurfaceBackground(surface: SurfaceConfig): string {
  if (surface.mode === 'solid') {
    return surface.color1;
  }
  return `linear-gradient(${Math.round(surface.angle)}deg, ${surface.color1} 0%, ${surface.color2} 100%)`;
}

export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function getNoiseStats(config: NoiseConfig): {
  type: NoiseType;
  baseFrequency: string;
  svgBytes: number;
  dataUriBytes: number;
  dataUri: string;
  svgMarkup: string;
} {
  const svgMarkup = buildSvgMarkup(config, { includeOpacity: true });
  const dataUri = encodeSvgDataUri(svgMarkup);
  const effectiveFreq = config.lockFreq
    ? formatBaseFrequency({ baseFreqX: config.baseFreqX, baseFreqY: config.baseFreqX })
    : formatBaseFrequency(config);
  return {
    type: config.type,
    baseFrequency: effectiveFreq,
    svgBytes: byteLength(svgMarkup),
    dataUriBytes: byteLength(dataUri),
    dataUri,
    svgMarkup,
  };
}
