export type Rgb = [number, number, number];

export type DuotonePresetId = 'bw' | 'sepia' | 'cyanotype' | 'emerald' | 'sunset' | 'plum';

export type DuotonePreset = {
  shadow: string;
  highlight: string;
  contrast: number;
};

export const PRESET_IDS: readonly DuotonePresetId[] = [
  'bw',
  'sepia',
  'cyanotype',
  'emerald',
  'sunset',
  'plum',
];

export const PRESETS: Record<DuotonePresetId, DuotonePreset> = {
  bw: { shadow: '#0f172a', highlight: '#ffffff', contrast: 15 },
  sepia: { shadow: '#2b1d0e', highlight: '#f6e7cb', contrast: 10 },
  cyanotype: { shadow: '#0b2545', highlight: '#e0f2fe', contrast: 15 },
  emerald: { shadow: '#062c22', highlight: '#d1fae5', contrast: 15 },
  sunset: { shadow: '#2d142c', highlight: '#ffbe76', contrast: 20 },
  plum: { shadow: '#1e1035', highlight: '#f5d0fe', contrast: 15 },
};

export const MAX_FILE_BYTES = 20_000_000;
export const MAX_MEGAPIXELS = 24_000_000;
export const MIN_INTENSITY = 0;
export const MAX_INTENSITY = 100;
export const MIN_CONTRAST = -50;
export const MAX_CONTRAST = 80;

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Parses a 3-digit or 6-digit hex color string (with or without leading `#`) into an RGB tuple.
 */
export function hexToRgb(hex: string): Rgb | null {
  const trimmed = hex.trim();
  const match6 = /^#?([0-9a-f]{6})$/i.exec(trimmed);
  if (match6) {
    const raw = match6[1];
    return [
      parseInt(raw.slice(0, 2), 16),
      parseInt(raw.slice(2, 4), 16),
      parseInt(raw.slice(4, 6), 16),
    ];
  }

  const match3 = /^#?([0-9a-f]{3})$/i.exec(trimmed);
  if (match3) {
    const raw = match3[1];
    return [
      parseInt(raw[0] + raw[0], 16),
      parseInt(raw[1] + raw[1], 16),
      parseInt(raw[2] + raw[2], 16),
    ];
  }

  return null;
}

/**
 * Applies a duotone or monochrome filter to an RGBA pixel buffer without mutating the input array.
 */
export function applyDuotonePixels(
  data: Uint8ClampedArray,
  opts: { shadow: Rgb; highlight: Rgb; intensity: number; contrast: number },
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data.length);
  const { shadow, highlight, intensity, contrast } = opts;
  const factor = Math.max(0, 1 + contrast / 100);
  const t = clamp01(intensity / 100);

  const dr = highlight[0] - shadow[0];
  const dg = highlight[1] - shadow[1];
  const db = highlight[2] - shadow[2];

  for (let i = 0; i + 3 < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const adj = clamp01((lum - 0.5) * factor + 0.5);

    const duoR = shadow[0] + dr * adj;
    const duoG = shadow[1] + dg * adj;
    const duoB = shadow[2] + db * adj;

    out[i] = Math.round(r + (duoR - r) * t);
    out[i + 1] = Math.round(g + (duoG - g) * t);
    out[i + 2] = Math.round(b + (duoB - b) * t);
    out[i + 3] = data[i + 3];
  }

  return out;
}
