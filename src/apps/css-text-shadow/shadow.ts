export const MAX_LAYERS = 6;

export type TextShadowLayer = {
  x: number;
  y: number;
  blur: number;
  alpha: number;
  color: string;
};

export type TextShadowState = {
  layers: TextShadowLayer[];
  textColor: string;
  bgColor: string;
};

export const RANGES = {
  x: [-80, 80],
  y: [-80, 80],
  blur: [0, 120],
  alpha: [0, 100],
} as const;

export type PresetKey = 'soft' | 'neon' | 'retro' | 'extrude';

export const PRESET_KEYS: readonly PresetKey[] = ['soft', 'neon', 'retro', 'extrude'];

export const PRESETS: Record<PresetKey, TextShadowState> = {
  soft: {
    textColor: '#102a43',
    bgColor: '#f8fafc',
    layers: [{ x: 0, y: 4, blur: 12, alpha: 45, color: '#006093' }],
  },
  neon: {
    textColor: '#f0fdfa',
    bgColor: '#090d16',
    layers: [
      { x: 0, y: 0, blur: 6, alpha: 95, color: '#ffffff' },
      { x: 0, y: 0, blur: 18, alpha: 85, color: '#22d3ee' },
      { x: 0, y: 0, blur: 42, alpha: 75, color: '#06b6d4' },
      { x: 0, y: 0, blur: 84, alpha: 55, color: '#0284c7' },
    ],
  },
  retro: {
    textColor: '#fef08a',
    bgColor: '#1e1b4b',
    layers: [
      { x: 3, y: 3, blur: 0, alpha: 100, color: '#f97316' },
      { x: 6, y: 6, blur: 0, alpha: 100, color: '#ec4899' },
      { x: 9, y: 9, blur: 0, alpha: 100, color: '#6366f1' },
    ],
  },
  extrude: {
    textColor: '#ffffff',
    bgColor: '#0f172a',
    layers: [
      { x: 1, y: 1, blur: 0, alpha: 100, color: '#475569' },
      { x: 2, y: 2, blur: 0, alpha: 100, color: '#334155' },
      { x: 3, y: 3, blur: 0, alpha: 100, color: '#1e293b' },
      { x: 4, y: 4, blur: 0, alpha: 100, color: '#0f172a' },
      { x: 6, y: 10, blur: 18, alpha: 55, color: '#000000' },
    ],
  },
};

export const INITIAL_STATE: TextShadowState = PRESETS.neon;

const STRICT_INT = /^(?:0|-?[1-9]\d{0,2})$/;
const HEX6 = /^[0-9a-f]{6}$/i;

function normalizeHex(hex: string): string {
  const cleaned = hex.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(cleaned)) return cleaned;
  if (/^[0-9a-f]{6}$/.test(cleaned)) return '#' + cleaned;
  return '#000000';
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function parseBoundedInt(raw: string, min: number, max: number): number | null {
  if (!STRICT_INT.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n;
}

/** Return a deep copy of a TextShadowState so presets are never mutated. */
export function cloneState(state: TextShadowState): TextShadowState {
  return {
    textColor: normalizeHex(state.textColor),
    bgColor: normalizeHex(state.bgColor),
    layers: state.layers.slice(0, MAX_LAYERS).map((layer) => ({
      x: clampInt(layer.x, RANGES.x[0], RANGES.x[1]),
      y: clampInt(layer.y, RANGES.y[0], RANGES.y[1]),
      blur: clampInt(layer.blur, RANGES.blur[0], RANGES.blur[1]),
      alpha: clampInt(layer.alpha, RANGES.alpha[0], RANGES.alpha[1]),
      color: normalizeHex(layer.color),
    })),
  };
}

/** Check whether two states have identical normalized values. */
export function statesEqual(a: TextShadowState, b: TextShadowState): boolean {
  if (
    normalizeHex(a.textColor) !== normalizeHex(b.textColor) ||
    normalizeHex(a.bgColor) !== normalizeHex(b.bgColor) ||
    a.layers.length !== b.layers.length
  ) {
    return false;
  }
  return a.layers.every((layer, idx) => {
    const other = b.layers[idx];
    return (
      layer.x === other.x &&
      layer.y === other.y &&
      layer.blur === other.blur &&
      layer.alpha === other.alpha &&
      normalizeHex(layer.color) === normalizeHex(other.color)
    );
  });
}

/** Format a single text-shadow layer using modern rgb(r g b / a%) syntax. */
export function formatLayerCss(layer: TextShadowLayer): string {
  const x = clampInt(layer.x, RANGES.x[0], RANGES.x[1]);
  const y = clampInt(layer.y, RANGES.y[0], RANGES.y[1]);
  const blur = clampInt(layer.blur, RANGES.blur[0], RANGES.blur[1]);
  const alpha = clampInt(layer.alpha, RANGES.alpha[0], RANGES.alpha[1]);
  const hex = normalizeHex(layer.color);
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${x}px ${y}px ${blur}px rgb(${r} ${g} ${b} / ${alpha}%)`;
}

/** Format the comma-separated CSS value for inline style.textShadow. */
export function formatTextShadowValue(layers: TextShadowLayer[]): string {
  if (layers.length === 0) return 'none';
  return layers.slice(0, MAX_LAYERS).map(formatLayerCss).join(', ');
}

/** Format the full CSS text-shadow declaration. */
export function formatTextShadowCss(layers: TextShadowLayer[]): string {
  return `text-shadow: ${formatTextShadowValue(layers)};`;
}

/** Serialize state into a compact URL hash string without the leading #. */
export function serializeState(state: TextShadowState): string {
  const textHex = normalizeHex(state.textColor).slice(1);
  const bgHex = normalizeHex(state.bgColor).slice(1);
  const layers = state.layers.slice(0, MAX_LAYERS).map((layer) => {
    const x = clampInt(layer.x, RANGES.x[0], RANGES.x[1]);
    const y = clampInt(layer.y, RANGES.y[0], RANGES.y[1]);
    const blur = clampInt(layer.blur, RANGES.blur[0], RANGES.blur[1]);
    const alpha = clampInt(layer.alpha, RANGES.alpha[0], RANGES.alpha[1]);
    const color = normalizeHex(layer.color).slice(1);
    return `${x},${y},${blur},${alpha},${color}`;
  });
  return `${textHex},${bgHex}~${layers.join('~')}`;
}

/** Parse and strictly validate a URL hash into a TextShadowState, or return null. */
export function parseState(hash: string): TextShadowState | null {
  if (typeof hash !== 'string') return null;
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (raw.length === 0 || raw.length > 512) return null;

  const segments = raw.split('~');
  if (segments.length < 2 || segments.length > 1 + MAX_LAYERS) return null;

  const colors = segments[0].split(',');
  if (colors.length !== 2 || !HEX6.test(colors[0]) || !HEX6.test(colors[1])) {
    return null;
  }

  const layers: TextShadowLayer[] = [];
  for (const seg of segments.slice(1)) {
    const fields = seg.split(',');
    if (fields.length !== 5) return null;
    const x = parseBoundedInt(fields[0], RANGES.x[0], RANGES.x[1]);
    const y = parseBoundedInt(fields[1], RANGES.y[0], RANGES.y[1]);
    const blur = parseBoundedInt(fields[2], RANGES.blur[0], RANGES.blur[1]);
    const alpha = parseBoundedInt(fields[3], RANGES.alpha[0], RANGES.alpha[1]);
    if (x === null || y === null || blur === null || alpha === null || !HEX6.test(fields[4])) {
      return null;
    }
    layers.push({
      x,
      y,
      blur,
      alpha,
      color: '#' + fields[4].toLowerCase(),
    });
  }

  return {
    textColor: '#' + colors[0].toLowerCase(),
    bgColor: '#' + colors[1].toLowerCase(),
    layers,
  };
}
