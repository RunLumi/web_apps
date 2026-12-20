export type Result<T, E extends string = string> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export type RenderMode = 'ascii' | 'braille';
export type RampPresetId = 'standard' | 'detailed' | 'blocks' | 'minimal' | 'binary' | 'custom';
export type PreviewTheme = 'light' | 'dark';

export type RampPreset = {
  id: Exclude<RampPresetId, 'custom'>;
  chars: string;
};

export const ACCEPTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_PIXELS = 24_000_000;

export const MIN_OUTPUT_WIDTH = 20;
export const MAX_OUTPUT_WIDTH = 160;
export const DEFAULT_OUTPUT_WIDTH = 64;

export const MIN_ASPECT_CORRECTION = 0.45;
export const MAX_ASPECT_CORRECTION = 0.65;
export const DEFAULT_ASPECT_CORRECTION = 0.5;

export const MIN_BRIGHTNESS = -100;
export const MAX_BRIGHTNESS = 100;
export const MIN_CONTRAST = -100;
export const MAX_CONTRAST = 100;

export const MIN_BRAILLE_THRESHOLD = 0;
export const MAX_BRAILLE_THRESHOLD = 255;
export const DEFAULT_BRAILLE_THRESHOLD = 128;

export const MIN_FONT_SIZE = 4;
export const MAX_FONT_SIZE = 16;
export const DEFAULT_FONT_SIZE = 8;

export const MAX_CUSTOM_RAMP_LENGTH = 128;

export const RAMP_PRESETS: readonly RampPreset[] = [
  { id: 'standard', chars: '@%#*+=-:. ' },
  {
    id: 'detailed',
    chars: "$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,\"^`'. ",
  },
  { id: 'blocks', chars: '█▓▒░ ' },
  { id: 'minimal', chars: '#@. ' },
  { id: 'binary', chars: '01' },
];

export const DEFAULT_RAMP_PRESET: RampPresetId = 'standard';

/**
 * Unicode Braille dot bit masks indexed by [row][col] for a 2×4 dot cell.
 * Dots 1–3,7 occupy the left column; dots 4–6,8 occupy the right column.
 */
const BRAILLE_BIT_MAP: readonly (readonly [number, number])[] = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
];

const BRAILLE_BASE = 0x2800;

export type GridGeometry = {
  cols: number;
  rows: number;
  sampleWidth: number;
  sampleHeight: number;
};

export type ConvertOptions = {
  mode: RenderMode;
  ramp?: string;
  brightness?: number;
  contrast?: number;
  invert?: boolean;
  brailleThreshold?: number;
  backgroundLuminance?: number;
};

export type AsciiStats = {
  mode: RenderMode;
  width: number;
  height: number;
  totalChars: number;
  nonBlankChars: number;
  rampLength: number;
  minLuminance: number;
  maxLuminance: number;
  meanLuminance: number;
};

export type AsciiOutput = {
  text: string;
  lines: string[];
  stats: AsciiStats;
};

export type ConvertError =
  | 'invalid_dimensions'
  | 'invalid_buffer'
  | 'invalid_ramp';

export type FileMetaError = 'invalid_type' | 'invalid_size';
export type DimensionsError = 'invalid_dimensions' | 'too_many_pixels';

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function getRampByPreset(presetId: RampPresetId, customRamp = ''): string {
  if (presetId === 'custom') {
    return customRamp.slice(0, MAX_CUSTOM_RAMP_LENGTH * 2);
  }
  const found = RAMP_PRESETS.find((preset) => preset.id === presetId);
  return found ? found.chars : RAMP_PRESETS[0].chars;
}

export function splitCodePoints(text: string): string[] {
  return [...text];
}

export function validateRamp(ramp: string): Result<string[], 'invalid_ramp'> {
  const chars = splitCodePoints(ramp).slice(0, MAX_CUSTOM_RAMP_LENGTH);
  if (chars.length < 2) {
    return { ok: false, error: 'invalid_ramp' };
  }
  return { ok: true, value: chars };
}

export function validateImageFileMeta(
  mimeType: string,
  sizeBytes: number,
): Result<{ mimeType: string }, FileMetaError> {
  if (!ACCEPTED_MIME_TYPES.includes(mimeType as (typeof ACCEPTED_MIME_TYPES)[number])) {
    return { ok: false, error: 'invalid_type' };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_FILE_BYTES) {
    return { ok: false, error: 'invalid_size' };
  }
  return { ok: true, value: { mimeType } };
}

export function validateImageDimensions(
  width: number,
  height: number,
): Result<{ width: number; height: number }, DimensionsError> {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { ok: false, error: 'invalid_dimensions' };
  }
  const w = Math.floor(width);
  const h = Math.floor(height);
  if (w < 1 || h < 1) {
    return { ok: false, error: 'invalid_dimensions' };
  }
  if (w * h > MAX_PIXELS) {
    return { ok: false, error: 'too_many_pixels' };
  }
  return { ok: true, value: { width: w, height: h } };
}

export function computeTargetGrid(
  srcWidth: number,
  srcHeight: number,
  outputWidth: number,
  aspectCorrection: number,
  mode: RenderMode,
): Result<GridGeometry, 'invalid_dimensions'> {
  if (
    !Number.isFinite(srcWidth) ||
    !Number.isFinite(srcHeight) ||
    srcWidth <= 0 ||
    srcHeight <= 0
  ) {
    return { ok: false, error: 'invalid_dimensions' };
  }

  const cols = Math.round(clamp(outputWidth, MIN_OUTPUT_WIDTH, MAX_OUTPUT_WIDTH));
  const aspect = clamp(aspectCorrection, MIN_ASPECT_CORRECTION, MAX_ASPECT_CORRECTION);

  if (mode === 'braille') {
    const sampleWidth = cols * 2;
    const rawPixelRows = (srcHeight / srcWidth) * sampleWidth * (aspect * 2);
    const rows = Math.max(1, Math.round(rawPixelRows / 4));
    const sampleHeight = rows * 4;
    return {
      ok: true,
      value: {
        cols,
        rows,
        sampleWidth,
        sampleHeight,
      },
    };
  }

  const rows = Math.max(1, Math.round((srcHeight / srcWidth) * cols * aspect));
  return {
    ok: true,
    value: {
      cols,
      rows,
      sampleWidth: cols,
      sampleHeight: rows,
    },
  };
}

/**
 * Perceptual Rec. 601 grayscale luminance in [0, 255].
 */
export function rgbToLuminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Alpha-composite an RGBA pixel against a neutral grayscale background luminance.
 */
export function compositePixelLuminance(
  r: number,
  g: number,
  b: number,
  a: number,
  backgroundLuminance = 255,
): number {
  const lum = rgbToLuminance(r, g, b);
  const alpha = clamp(a, 0, 255) / 255;
  const bg = clamp(backgroundLuminance, 0, 255);
  return lum * alpha + bg * (1 - alpha);
}

/**
 * Apply brightness and contrast adjustments in [-100, +100].
 * Uses the standard 259-factor contrast curve centered at mid-gray (128).
 */
export function adjustLuminance(lum: number, brightness = 0, contrast = 0): number {
  const b = clamp(brightness, MIN_BRIGHTNESS, MAX_BRIGHTNESS) * 2.55;
  const c = clamp(contrast, MIN_CONTRAST, MAX_CONTRAST) * 2.55;
  const factor = (259 * (c + 255)) / (255 * (259 - c));
  const adjusted = factor * (lum - 128) + 128 + b;
  return clamp(adjusted, 0, 255);
}

export function luminanceToChar(lum: number, rampChars: readonly string[]): string {
  if (rampChars.length === 0) return ' ';
  if (rampChars.length === 1) return rampChars[0];
  const normalized = clamp(lum, 0, 255) / 255;
  const index = Math.round(normalized * (rampChars.length - 1));
  return rampChars[index] ?? rampChars[rampChars.length - 1];
}

export function convertRgbaToAscii(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  options: ConvertOptions,
): Result<AsciiOutput, ConvertError> {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1
  ) {
    return { ok: false, error: 'invalid_dimensions' };
  }

  if (pixels.length !== width * height * 4) {
    return { ok: false, error: 'invalid_buffer' };
  }

  const brightness = clamp(options.brightness ?? 0, MIN_BRIGHTNESS, MAX_BRIGHTNESS);
  const contrast = clamp(options.contrast ?? 0, MIN_CONTRAST, MAX_CONTRAST);
  const invert = Boolean(options.invert);
  const backgroundLuminance = options.backgroundLuminance ?? (invert ? 0 : 255);
  const brailleThreshold = clamp(
    options.brailleThreshold ?? DEFAULT_BRAILLE_THRESHOLD,
    MIN_BRAILLE_THRESHOLD,
    MAX_BRAILLE_THRESHOLD,
  );

  let rampChars: string[] = [];
  if (options.mode === 'ascii') {
    const validated = validateRamp(options.ramp ?? RAMP_PRESETS[0].chars);
    if (!validated.ok) {
      return { ok: false, error: validated.error };
    }
    rampChars = validated.value;
  }

  const pixelCount = width * height;
  const adjustedLums = new Float32Array(pixelCount);
  let minLum = 255;
  let maxLum = 0;
  let sumLum = 0;

  for (let i = 0; i < pixelCount; i += 1) {
    const offset = i * 4;
    const rawLum = compositePixelLuminance(
      pixels[offset],
      pixels[offset + 1],
      pixels[offset + 2],
      pixels[offset + 3],
      backgroundLuminance,
    );
    const toned = adjustLuminance(rawLum, brightness, contrast);
    const finalLum = invert ? 255 - toned : toned;
    adjustedLums[i] = finalLum;
    if (finalLum < minLum) minLum = finalLum;
    if (finalLum > maxLum) maxLum = finalLum;
    sumLum += finalLum;
  }

  const lines: string[] = [];
  let nonBlankChars = 0;

  if (options.mode === 'braille') {
    const outCols = Math.ceil(width / 2);
    const outRows = Math.ceil(height / 4);

    for (let row = 0; row < outRows; row += 1) {
      let line = '';
      for (let col = 0; col < outCols; col += 1) {
        let mask = 0;
        for (let dy = 0; dy < 4; dy += 1) {
          const py = row * 4 + dy;
          if (py >= height) continue;
          for (let dx = 0; dx < 2; dx += 1) {
            const px = col * 2 + dx;
            if (px >= width) continue;
            if (adjustedLums[py * width + px] < brailleThreshold) {
              mask |= BRAILLE_BIT_MAP[dy][dx];
            }
          }
        }
        if (mask !== 0) nonBlankChars += 1;
        line += String.fromCharCode(BRAILLE_BASE + mask);
      }
      lines.push(line);
    }

    return {
      ok: true,
      value: {
        text: lines.join('\n'),
        lines,
        stats: {
          mode: 'braille',
          width: outCols,
          height: outRows,
          totalChars: outCols * outRows,
          nonBlankChars,
          rampLength: 256,
          minLuminance: Math.round(minLum),
          maxLuminance: Math.round(maxLum),
          meanLuminance: Math.round(sumLum / pixelCount),
        },
      },
    };
  }

  for (let y = 0; y < height; y += 1) {
    let line = '';
    const rowStart = y * width;
    for (let x = 0; x < width; x += 1) {
      const ch = luminanceToChar(adjustedLums[rowStart + x], rampChars);
      if (ch !== ' ') nonBlankChars += 1;
      line += ch;
    }
    lines.push(line);
  }

  return {
    ok: true,
    value: {
      text: lines.join('\n'),
      lines,
      stats: {
        mode: 'ascii',
        width,
        height,
        totalChars: width * height,
        nonBlankChars,
        rampLength: rampChars.length,
        minLuminance: Math.round(minLum),
        maxLuminance: Math.round(maxLum),
        meanLuminance: Math.round(sumLum / pixelCount),
      },
    },
  };
}

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildHtmlDocument(
  artText: string,
  options: { theme: PreviewTheme; fontSize: number; title?: string },
): string {
  const safeTitle = escapeHtml(options.title?.trim() || 'ASCII Art');
  const safeArt = escapeHtml(artText);
  const fontSize = Math.round(clamp(options.fontSize, MIN_FONT_SIZE, MAX_FONT_SIZE));
  const bg = options.theme === 'dark' ? '#0b1120' : '#f8fafc';
  const fg = options.theme === 'dark' ? '#e2e8f0' : '#0f172a';

  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    `<title>${safeTitle}</title>`,
    `<style>html,body{margin:0;padding:16px;background:${bg};color:${fg};}pre{margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:${fontSize}px;line-height:1;letter-spacing:0;white-space:pre;overflow-x:auto;}</style>`,
    '</head>',
    '<body>',
    `<pre>${safeArt}</pre>`,
    '</body>',
    '</html>',
  ].join('\n');
}

export function buildExportFilename(
  sourceName: string,
  mode: RenderMode,
  ext: 'txt' | 'html',
): string {
  const stripped = sourceName.trim().replace(/\.[^.]+$/, '');
  const slug = stripped
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const base = slug || 'image';
  return `${base}-${mode}.${ext}`;
}
