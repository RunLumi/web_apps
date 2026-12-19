export type Rgb = [number, number, number];

export type PaletteId = 'full' | 'gameboy' | 'pico8' | 'grayscale4' | 'sunset8';

export const PALETTES: Record<Exclude<PaletteId, 'full'>, readonly Rgb[]> = {
  // Classic 4-shade DMG Game Boy green palette
  gameboy: [
    [15, 56, 15],
    [48, 98, 48],
    [139, 172, 15],
    [155, 188, 15],
  ],
  // Canonical 16-color PICO-8 fantasy console palette
  pico8: [
    [0, 0, 0],
    [29, 43, 83],
    [126, 37, 83],
    [0, 135, 81],
    [171, 82, 54],
    [95, 87, 79],
    [194, 195, 199],
    [255, 241, 232],
    [255, 0, 77],
    [255, 163, 0],
    [255, 236, 39],
    [0, 228, 54],
    [41, 173, 255],
    [131, 118, 156],
    [255, 119, 168],
    [255, 204, 170],
  ],
  // 4-shade neutral monochrome palette
  grayscale4: [
    [17, 24, 39],
    [75, 85, 99],
    [156, 163, 175],
    [249, 250, 251],
  ],
  // 8-color warm synthwave/sunset palette
  sunset8: [
    [26, 11, 46],
    [59, 15, 92],
    [122, 28, 114],
    [194, 41, 108],
    [239, 71, 111],
    [255, 123, 84],
    [255, 184, 76],
    [255, 232, 163],
  ],
};

function clampPixelSize(pixelSize: number): number {
  if (!Number.isFinite(pixelSize)) return 2;
  return Math.min(64, Math.max(2, Math.round(pixelSize)));
}

/**
 * Returns the closest color in `palette` to `rgb` using Euclidean RGB distance.
 */
export function nearestColor(rgb: Rgb, palette: readonly Rgb[]): Rgb {
  if (palette.length === 0) {
    throw new RangeError('Palette must contain at least one color.');
  }
  const [r, g, b] = rgb;
  let best = palette[0];
  let bestDist = Infinity;

  for (let i = 0; i < palette.length; i++) {
    const [pr, pg, pb] = palette[i];
    const dr = r - pr;
    const dg = g - pg;
    const db = b - pb;
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = palette[i];
      if (dist === 0) break;
    }
  }
  return best;
}

/**
 * Computes the number of pixel-art block columns and rows for the given dimensions.
 * `pixelSize` is clamped to the inclusive range 2..64.
 */
export function computePixelGrid(
  width: number,
  height: number,
  pixelSize: number,
): { cols: number; rows: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { cols: 0, rows: 0 };
  }
  const size = clampPixelSize(pixelSize);
  return {
    cols: Math.ceil(width / size),
    rows: Math.ceil(height / size),
  };
}

export type PixelateOptions = {
  pixelSize: number;
  palette: PaletteId;
  showGrid: boolean;
};

/**
 * Downsamples an RGBA pixel buffer into crisp `pixelSize × pixelSize` blocks,
 * optionally quantizing each cell to a retro palette and drawing 1px cell borders.
 */
export function pixelateImageData(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  opts: PixelateOptions,
): Uint8ClampedArray {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 0 || height < 0) {
    throw new RangeError('Width and height must be non-negative integers.');
  }
  if (width === 0 || height === 0) {
    return new Uint8ClampedArray(0);
  }
  if (src.length < width * height * 4) {
    throw new RangeError('Source pixel buffer is smaller than width * height * 4.');
  }

  const size = clampPixelSize(opts.pixelSize);
  const out = new Uint8ClampedArray(width * height * 4);
  const paletteColors = opts.palette === 'full' ? null : PALETTES[opts.palette];
  const drawGrid = opts.showGrid && size >= 6;

  for (let cy = 0; cy < height; cy += size) {
    const endY = Math.min(height, cy + size);
    for (let cx = 0; cx < width; cx += size) {
      const endX = Math.min(width, cx + size);

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;
      let visibleCount = 0;

      for (let y = cy; y < endY; y++) {
        const rowOffset = y * width;
        for (let x = cx; x < endX; x++) {
          const idx = (rowOffset + x) * 4;
          const alpha = src[idx + 3];
          if (alpha === 0) continue;
          rSum += src[idx];
          gSum += src[idx + 1];
          bSum += src[idx + 2];
          aSum += alpha;
          visibleCount++;
        }
      }

      if (visibleCount === 0) {
        continue;
      }

      let r = Math.round(rSum / visibleCount);
      let g = Math.round(gSum / visibleCount);
      let b = Math.round(bSum / visibleCount);
      const a = Math.round(aSum / visibleCount);

      if (paletteColors) {
        [r, g, b] = nearestColor([r, g, b], paletteColors);
      }

      let gr = r;
      let gg = g;
      let gb = b;
      if (drawGrid) {
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const target = luma < 64 ? 255 : 0;
        gr = Math.round(r + (target - r) * 0.22);
        gg = Math.round(g + (target - g) * 0.22);
        gb = Math.round(b + (target - b) * 0.22);
      }

      for (let y = cy; y < endY; y++) {
        const rowOffset = y * width;
        const isTopBorder = drawGrid && y === cy;
        for (let x = cx; x < endX; x++) {
          const idx = (rowOffset + x) * 4;
          const isBorder = isTopBorder || (drawGrid && x === cx);
          out[idx] = isBorder ? gr : r;
          out[idx + 1] = isBorder ? gg : g;
          out[idx + 2] = isBorder ? gb : b;
          out[idx + 3] = a;
        }
      }
    }
  }

  return out;
}
