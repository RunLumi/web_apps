export type ElevationSystemId = 'material' | 'ios' | 'tailwind' | 'minimal';
export type ExportFormat = 'css' | 'tailwind' | 'json';
export type SurfaceMode = 'light' | 'dark';

export type Rgb = {
  r: number;
  g: number;
  b: number;
};

export type ShadowLayer = {
  x: number;
  y: number;
  blur: number;
  spread: number;
  alpha: number;
  inset?: boolean;
};

export type ElevationLevel = {
  token: string;
  layers: readonly ShadowLayer[];
};

export type ElevationSystem = {
  id: ElevationSystemId;
  defaultLevel: string;
  levels: readonly ElevationLevel[];
};

export type ShadowOptions = {
  tint: string;
  opacity: number;
  darkHighlight: boolean;
};

export const DEFAULT_TINT = '#000000';
export const DEFAULT_OPACITY = 1;
export const OPACITY_MIN = 0.5;
export const OPACITY_MAX = 2.0;
export const OPACITY_STEP = 0.05;
export const DARK_HIGHLIGHT_CSS = 'inset 0 0 0 1px rgba(255, 255, 255, 0.08)';

export const DEFAULT_OPTIONS: ShadowOptions = {
  tint: DEFAULT_TINT,
  opacity: DEFAULT_OPACITY,
  darkHighlight: false,
};

export const TINT_PRESETS = [
  { id: 'black', hex: '#000000' },
  { id: 'slate', hex: '#0f172a' },
  { id: 'indigo', hex: '#1e1b4b' },
  { id: 'midnight', hex: '#172554' },
] as const;

export const SYSTEM_IDS: readonly ElevationSystemId[] = [
  'material',
  'ios',
  'tailwind',
  'minimal',
];

export const EXPORT_FORMATS: readonly ExportFormat[] = ['css', 'tailwind', 'json'];

export const ELEVATION_SYSTEMS: Readonly<Record<ElevationSystemId, ElevationSystem>> = {
  material: {
    id: 'material',
    defaultLevel: '4',
    levels: [
      { token: '0', layers: [] },
      {
        token: '1',
        layers: [
          { x: 0, y: 2, blur: 1, spread: -1, alpha: 0.2 },
          { x: 0, y: 1, blur: 1, spread: 0, alpha: 0.14 },
          { x: 0, y: 1, blur: 3, spread: 0, alpha: 0.12 },
        ],
      },
      {
        token: '2',
        layers: [
          { x: 0, y: 3, blur: 1, spread: -2, alpha: 0.2 },
          { x: 0, y: 2, blur: 2, spread: 0, alpha: 0.14 },
          { x: 0, y: 1, blur: 5, spread: 0, alpha: 0.12 },
        ],
      },
      {
        token: '3',
        layers: [
          { x: 0, y: 3, blur: 3, spread: -2, alpha: 0.2 },
          { x: 0, y: 3, blur: 4, spread: 0, alpha: 0.14 },
          { x: 0, y: 1, blur: 8, spread: 0, alpha: 0.12 },
        ],
      },
      {
        token: '4',
        layers: [
          { x: 0, y: 2, blur: 4, spread: -1, alpha: 0.2 },
          { x: 0, y: 4, blur: 5, spread: 0, alpha: 0.14 },
          { x: 0, y: 1, blur: 10, spread: 0, alpha: 0.12 },
        ],
      },
      {
        token: '6',
        layers: [
          { x: 0, y: 3, blur: 5, spread: -1, alpha: 0.2 },
          { x: 0, y: 6, blur: 10, spread: 0, alpha: 0.14 },
          { x: 0, y: 1, blur: 18, spread: 0, alpha: 0.12 },
        ],
      },
      {
        token: '8',
        layers: [
          { x: 0, y: 5, blur: 5, spread: -3, alpha: 0.2 },
          { x: 0, y: 8, blur: 10, spread: 1, alpha: 0.14 },
          { x: 0, y: 3, blur: 14, spread: 2, alpha: 0.12 },
        ],
      },
      {
        token: '12',
        layers: [
          { x: 0, y: 7, blur: 8, spread: -4, alpha: 0.2 },
          { x: 0, y: 12, blur: 17, spread: 2, alpha: 0.14 },
          { x: 0, y: 5, blur: 22, spread: 4, alpha: 0.12 },
        ],
      },
      {
        token: '16',
        layers: [
          { x: 0, y: 8, blur: 10, spread: -5, alpha: 0.2 },
          { x: 0, y: 16, blur: 24, spread: 2, alpha: 0.14 },
          { x: 0, y: 6, blur: 30, spread: 5, alpha: 0.12 },
        ],
      },
      {
        token: '24',
        layers: [
          { x: 0, y: 11, blur: 15, spread: -7, alpha: 0.2 },
          { x: 0, y: 24, blur: 38, spread: 3, alpha: 0.14 },
          { x: 0, y: 9, blur: 46, spread: 8, alpha: 0.12 },
        ],
      },
    ],
  },
  ios: {
    id: 'ios',
    defaultLevel: '3',
    levels: [
      { token: '0', layers: [] },
      {
        token: '1',
        layers: [
          { x: 0, y: 1, blur: 2, spread: 0, alpha: 0.04 },
          { x: 0, y: 1, blur: 3, spread: 0, alpha: 0.06 },
        ],
      },
      {
        token: '2',
        layers: [
          { x: 0, y: 2, blur: 6, spread: 0, alpha: 0.06 },
          { x: 0, y: 1, blur: 2, spread: 0, alpha: 0.04 },
        ],
      },
      {
        token: '3',
        layers: [
          { x: 0, y: 6, blur: 16, spread: -2, alpha: 0.08 },
          { x: 0, y: 2, blur: 6, spread: -1, alpha: 0.05 },
        ],
      },
      {
        token: '4',
        layers: [
          { x: 0, y: 12, blur: 28, spread: -4, alpha: 0.12 },
          { x: 0, y: 4, blur: 10, spread: -2, alpha: 0.06 },
        ],
      },
      {
        token: '5',
        layers: [
          { x: 0, y: 20, blur: 44, spread: -8, alpha: 0.16 },
          { x: 0, y: 8, blur: 18, spread: -4, alpha: 0.08 },
        ],
      },
    ],
  },
  tailwind: {
    id: 'tailwind',
    defaultLevel: 'md',
    levels: [
      { token: 'none', layers: [] },
      {
        token: '2xs',
        layers: [{ x: 0, y: 1, blur: 0, spread: 0, alpha: 0.05 }],
      },
      {
        token: 'xs',
        layers: [{ x: 0, y: 1, blur: 2, spread: 0, alpha: 0.05 }],
      },
      {
        token: 'sm',
        layers: [
          { x: 0, y: 1, blur: 3, spread: 0, alpha: 0.1 },
          { x: 0, y: 1, blur: 2, spread: -1, alpha: 0.1 },
        ],
      },
      {
        token: 'md',
        layers: [
          { x: 0, y: 4, blur: 6, spread: -1, alpha: 0.1 },
          { x: 0, y: 2, blur: 4, spread: -2, alpha: 0.1 },
        ],
      },
      {
        token: 'lg',
        layers: [
          { x: 0, y: 10, blur: 15, spread: -3, alpha: 0.1 },
          { x: 0, y: 4, blur: 6, spread: -4, alpha: 0.1 },
        ],
      },
      {
        token: 'xl',
        layers: [
          { x: 0, y: 20, blur: 25, spread: -5, alpha: 0.1 },
          { x: 0, y: 8, blur: 10, spread: -6, alpha: 0.1 },
        ],
      },
      {
        token: '2xl',
        layers: [{ x: 0, y: 25, blur: 50, spread: -12, alpha: 0.25 }],
      },
    ],
  },
  minimal: {
    id: 'minimal',
    defaultLevel: '2',
    levels: [
      { token: '0', layers: [] },
      {
        token: '1',
        layers: [{ x: 0, y: 1, blur: 2, spread: 0, alpha: 0.05 }],
      },
      {
        token: '2',
        layers: [
          { x: 0, y: 1, blur: 3, spread: 0, alpha: 0.06 },
          { x: 0, y: 1, blur: 2, spread: 0, alpha: 0.04 },
        ],
      },
      {
        token: '3',
        layers: [
          { x: 0, y: 4, blur: 10, spread: -2, alpha: 0.07 },
          { x: 0, y: 2, blur: 4, spread: -2, alpha: 0.04 },
        ],
      },
      {
        token: '4',
        layers: [
          { x: 0, y: 10, blur: 24, spread: -6, alpha: 0.09 },
          { x: 0, y: 3, blur: 8, spread: -3, alpha: 0.05 },
        ],
      },
      {
        token: '5',
        layers: [
          { x: 0, y: 20, blur: 40, spread: -12, alpha: 0.12 },
          { x: 0, y: 8, blur: 16, spread: -6, alpha: 0.06 },
        ],
      },
    ],
  },
};

const HEX_SHORT_RE = /^#([0-9a-f]{3})$/i;
const HEX_FULL_RE = /^#([0-9a-f]{6})$/i;

export function normalizeHex(raw: string): string | null {
  const trimmed = raw.trim();
  const prefixed = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  const shortMatch = HEX_SHORT_RE.exec(prefixed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].toLowerCase();
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  const fullMatch = HEX_FULL_RE.exec(prefixed);
  if (fullMatch) {
    return `#${fullMatch[1].toLowerCase()}`;
  }
  return null;
}

export function isValidHexColor(raw: string): boolean {
  return normalizeHex(raw) !== null;
}

export function hexToRgb(raw: string): Rgb | null {
  const normalized = normalizeHex(raw);
  if (!normalized) return null;
  const r = Number.parseInt(normalized.slice(1, 3), 16);
  const g = Number.parseInt(normalized.slice(3, 5), 16);
  const b = Number.parseInt(normalized.slice(5, 7), 16);
  return { r, g, b };
}

export function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_OPACITY;
  const clamped = Math.min(OPACITY_MAX, Math.max(OPACITY_MIN, value));
  return Math.round(clamped * 100) / 100;
}

/** Slider readout in the page's own decimal convention, matching the localized copy. */
export function formatMultiplier(value: number, lang: string): string {
  return new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }).format(clampOpacity(value));
}

export function formatAlpha(alpha: number): string {
  const clamped = Math.min(1, Math.max(0, alpha));
  const rounded = Math.round(clamped * 1000) / 1000;
  return String(rounded);
}

function formatPx(value: number): string {
  return value === 0 ? '0' : `${value}px`;
}

export function formatShadowLayer(
  layer: ShadowLayer,
  rgb: Rgb,
  opacityMultiplier: number,
): string {
  const prefix = layer.inset ? 'inset ' : '';
  const alpha = formatAlpha(layer.alpha * opacityMultiplier);
  return `${prefix}${formatPx(layer.x)} ${formatPx(layer.y)} ${formatPx(layer.blur)} ${formatPx(layer.spread)} rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

export function formatLevelValue(level: ElevationLevel, options: ShadowOptions): string {
  if (level.layers.length === 0) {
    return 'none';
  }
  const rgb = hexToRgb(options.tint) ?? { r: 0, g: 0, b: 0 };
  const multiplier = clampOpacity(options.opacity);
  const parts = level.layers.map((layer) => formatShadowLayer(layer, rgb, multiplier));
  if (options.darkHighlight) {
    parts.push(DARK_HIGHLIGHT_CSS);
  }
  return parts.join(', ');
}

export function formatBoxShadowRule(level: ElevationLevel, options: ShadowOptions): string {
  return `box-shadow: ${formatLevelValue(level, options)};`;
}

export function getTokenVarName(systemId: ElevationSystemId, token: string): string {
  return systemId === 'tailwind' ? `--shadow-${token}` : `--shadow-${systemId}-${token}`;
}

export function exportCssVariables(systemId: ElevationSystemId, options: ShadowOptions): string {
  const system = ELEVATION_SYSTEMS[systemId];
  const lines = system.levels.map((level) => {
    const varName = getTokenVarName(systemId, level.token);
    return `  ${varName}: ${formatLevelValue(level, options)};`;
  });
  return `:root {\n${lines.join('\n')}\n}`;
}

export function exportTailwindV4Theme(
  systemId: ElevationSystemId,
  options: ShadowOptions,
): string {
  const system = ELEVATION_SYSTEMS[systemId];
  const lines = system.levels.map((level) => {
    const varName = getTokenVarName(systemId, level.token);
    return `  ${varName}: ${formatLevelValue(level, options)};`;
  });
  return `@theme {\n${lines.join('\n')}\n}`;
}

export function exportDesignTokensJson(
  systemId: ElevationSystemId,
  options: ShadowOptions,
): string {
  const system = ELEVATION_SYSTEMS[systemId];
  const tint = normalizeHex(options.tint) ?? DEFAULT_TINT;
  const opacityMultiplier = clampOpacity(options.opacity);
  const rgb = hexToRgb(tint) ?? { r: 0, g: 0, b: 0 };

  const shadow: Record<
    string,
    {
      $type: 'shadow';
      $value: string;
      layers: string[];
    }
  > = {};

  for (const level of system.levels) {
    const layers = level.layers.map((layer) => formatShadowLayer(layer, rgb, opacityMultiplier));
    if (options.darkHighlight && level.layers.length > 0) {
      layers.push(DARK_HIGHLIGHT_CSS);
    }
    shadow[level.token] = {
      $type: 'shadow',
      $value: layers.length === 0 ? 'none' : layers.join(', '),
      layers,
    };
  }

  return JSON.stringify(
    {
      system: systemId,
      options: {
        tint,
        opacityMultiplier,
        darkModeHighlight: options.darkHighlight,
      },
      shadow,
    },
    null,
    2,
  );
}

export function exportScale(
  systemId: ElevationSystemId,
  format: ExportFormat,
  options: ShadowOptions,
): string {
  if (format === 'tailwind') return exportTailwindV4Theme(systemId, options);
  if (format === 'json') return exportDesignTokensJson(systemId, options);
  return exportCssVariables(systemId, options);
}

export function getExportFileName(systemId: ElevationSystemId, format: ExportFormat): {
  name: string;
  type: string;
} {
  if (format === 'tailwind') {
    return { name: `elevation-${systemId}-tailwind.css`, type: 'text/css' };
  }
  if (format === 'json') {
    return { name: `elevation-${systemId}-tokens.json`, type: 'application/json' };
  }
  return { name: `elevation-${systemId}.css`, type: 'text/css' };
}
