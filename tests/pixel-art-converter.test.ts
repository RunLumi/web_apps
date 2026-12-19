import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PALETTES,
  computePixelGrid,
  nearestColor,
  pixelateImageData,
  type Rgb,
} from '../src/apps/pixel-art-converter/pixelate.ts';

function makeBuffer(width: number, height: number, fill: [number, number, number, number]): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < buf.length; i += 4) {
    buf[i] = fill[0];
    buf[i + 1] = fill[1];
    buf[i + 2] = fill[2];
    buf[i + 3] = fill[3];
  }
  return buf;
}

function getPixel(buf: Uint8ClampedArray, width: number, x: number, y: number): [number, number, number, number] {
  const idx = (y * width + x) * 4;
  return [buf[idx], buf[idx + 1], buf[idx + 2], buf[idx + 3]];
}

function setPixel(
  buf: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
  rgba: [number, number, number, number],
): void {
  const idx = (y * width + x) * 4;
  buf[idx] = rgba[0];
  buf[idx + 1] = rgba[1];
  buf[idx + 2] = rgba[2];
  buf[idx + 3] = rgba[3];
}

describe('pixel-art-converter pure logic', () => {
  it('defines expected palette sizes', () => {
    assert.equal(PALETTES.gameboy.length, 4);
    assert.equal(PALETTES.pico8.length, 16);
    assert.equal(PALETTES.grayscale4.length, 4);
    assert.equal(PALETTES.sunset8.length, 8);
  });

  it('computes pixel grid dimensions and clamps pixelSize to 2..64', () => {
    assert.deepEqual(computePixelGrid(1600, 1200, 16), { cols: 100, rows: 75 });
    assert.deepEqual(computePixelGrid(10, 10, 4), { cols: 3, rows: 3 });
    assert.deepEqual(computePixelGrid(100, 50, 1), { cols: 50, rows: 25 });
    assert.deepEqual(computePixelGrid(100, 50, 128), { cols: 2, rows: 1 });
    assert.deepEqual(computePixelGrid(0, 100, 8), { cols: 0, rows: 0 });
    assert.deepEqual(computePixelGrid(-10, 100, 8), { cols: 0, rows: 0 });
  });

  it('snaps RGB values to nearest color using Euclidean distance', () => {
    assert.deepEqual(nearestColor([15, 56, 15], PALETTES.gameboy), [15, 56, 15]);
    assert.deepEqual(nearestColor([140, 180, 20], PALETTES.gameboy), [139, 172, 15]);
    assert.deepEqual(nearestColor([250, 250, 250], PALETTES.grayscale4), [249, 250, 251]);
    assert.deepEqual(nearestColor([0, 0, 0], PALETTES.grayscale4), [17, 24, 39]);

    const custom: readonly Rgb[] = [
      [0, 0, 0],
      [255, 255, 255],
    ];
    assert.deepEqual(nearestColor([120, 120, 120], custom), [0, 0, 0]);
    assert.deepEqual(nearestColor([140, 140, 140], custom), [255, 255, 255]);
    assert.throws(() => nearestColor([0, 0, 0], []), RangeError);
  });

  it('averages block RGB values crisply in full color mode', () => {
    const src = makeBuffer(4, 2, [0, 0, 0, 255]);
    // Left 2x2 block: two [100, 0, 0], two [200, 100, 50] -> avg [150, 50, 25]
    setPixel(src, 4, 0, 0, [100, 0, 0, 255]);
    setPixel(src, 4, 1, 0, [100, 0, 0, 255]);
    setPixel(src, 4, 0, 1, [200, 100, 50, 255]);
    setPixel(src, 4, 1, 1, [200, 100, 50, 255]);
    // Right 2x2 block: solid [10, 20, 30]
    for (let y = 0; y < 2; y++) {
      for (let x = 2; x < 4; x++) {
        setPixel(src, 4, x, y, [10, 20, 30, 255]);
      }
    }

    const out = pixelateImageData(src, 4, 2, {
      pixelSize: 2,
      palette: 'full',
      showGrid: false,
    });

    assert.deepEqual(getPixel(out, 4, 0, 0), [150, 50, 25, 255]);
    assert.deepEqual(getPixel(out, 4, 1, 1), [150, 50, 25, 255]);
    assert.deepEqual(getPixel(out, 4, 2, 0), [10, 20, 30, 255]);
    assert.deepEqual(getPixel(out, 4, 3, 1), [10, 20, 30, 255]);
  });

  it('quantizes blocks to the Game Boy 4-color palette', () => {
    const src = makeBuffer(4, 2, [0, 0, 0, 255]);
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 2; x++) {
        setPixel(src, 4, x, y, [10, 40, 10, 255]); // closest to #0f380f [15, 56, 15]
      }
      for (let x = 2; x < 4; x++) {
        setPixel(src, 4, x, y, [200, 240, 40, 255]); // closest to #9bbc0f [155, 188, 15]
      }
    }

    const out = pixelateImageData(src, 4, 2, {
      pixelSize: 2,
      palette: 'gameboy',
      showGrid: false,
    });

    assert.deepEqual(getPixel(out, 4, 0, 0), [15, 56, 15, 255]);
    assert.deepEqual(getPixel(out, 4, 1, 1), [15, 56, 15, 255]);
    assert.deepEqual(getPixel(out, 4, 2, 0), [155, 188, 15, 255]);
    assert.deepEqual(getPixel(out, 4, 3, 1), [155, 188, 15, 255]);
  });

  it('ignores fully transparent pixels cleanly and preserves transparency', () => {
    const src = makeBuffer(4, 2, [0, 0, 0, 0]);
    // Left 2x2 block: 1 opaque red pixel + 3 fully transparent bright green pixels (a=0)
    setPixel(src, 4, 0, 0, [200, 20, 40, 255]);
    setPixel(src, 4, 1, 0, [0, 255, 0, 0]);
    setPixel(src, 4, 0, 1, [0, 255, 0, 0]);
    setPixel(src, 4, 1, 1, [0, 255, 0, 0]);
    // Right 2x2 block: entirely transparent with arbitrary RGB
    setPixel(src, 4, 2, 0, [255, 255, 255, 0]);

    const out = pixelateImageData(src, 4, 2, {
      pixelSize: 2,
      palette: 'full',
      showGrid: false,
    });

    // Left block ignores a=0 pixels so color stays [200, 20, 40]
    assert.deepEqual(getPixel(out, 4, 0, 0), [200, 20, 40, 255]);
    assert.deepEqual(getPixel(out, 4, 1, 1), [200, 20, 40, 255]);
    // Right block remains completely transparent
    assert.deepEqual(getPixel(out, 4, 2, 0), [0, 0, 0, 0]);
    assert.deepEqual(getPixel(out, 4, 3, 1), [0, 0, 0, 0]);

    // Semi-transparent cell preserves alpha
    const semi = makeBuffer(2, 2, [80, 120, 160, 128]);
    const semiOut = pixelateImageData(semi, 2, 2, {
      pixelSize: 2,
      palette: 'full',
      showGrid: false,
    });
    assert.deepEqual(getPixel(semiOut, 2, 1, 1), [80, 120, 160, 128]);
  });

  it('draws 1px cell grid lines only when showGrid is true and pixelSize >= 6', () => {
    const src12 = makeBuffer(12, 12, [200, 200, 200, 255]);

    const withGrid = pixelateImageData(src12, 12, 12, {
      pixelSize: 6,
      palette: 'full',
      showGrid: true,
    });
    // Border pixels at cell boundaries differ from interior
    const borderTopLeft = getPixel(withGrid, 12, 0, 0);
    const borderNextCell = getPixel(withGrid, 12, 6, 3);
    const interior = getPixel(withGrid, 12, 2, 2);
    assert.deepEqual(interior, [200, 200, 200, 255]);
    assert.notDeepEqual(borderTopLeft, interior);
    assert.notDeepEqual(borderNextCell, interior);

    // Below pixelSize 6, showGrid does not draw grid lines
    const smallNoGrid = pixelateImageData(src12, 12, 12, {
      pixelSize: 4,
      palette: 'full',
      showGrid: true,
    });
    assert.deepEqual(getPixel(smallNoGrid, 12, 0, 0), [200, 200, 200, 255]);
    assert.deepEqual(getPixel(smallNoGrid, 12, 4, 4), [200, 200, 200, 255]);
  });

  it('handles empty dimensions and rejects invalid buffers', () => {
    assert.equal(
      pixelateImageData(new Uint8ClampedArray(0), 0, 0, {
        pixelSize: 8,
        palette: 'full',
        showGrid: false,
      }).length,
      0,
    );
    assert.throws(
      () =>
        pixelateImageData(new Uint8ClampedArray(4), 4, 4, {
          pixelSize: 8,
          palette: 'full',
          showGrid: false,
        }),
      RangeError,
    );
    assert.throws(
      () =>
        pixelateImageData(new Uint8ClampedArray(0), -1, 4, {
          pixelSize: 8,
          palette: 'full',
          showGrid: false,
        }),
      RangeError,
    );
  });
});
