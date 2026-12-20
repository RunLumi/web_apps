import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildExportFilename,
  computeSignedArea,
  computeTraceDimensions,
  computeUtf8ByteLength,
  extractIsoContours,
  formatByteSize,
  formatCoord,
  normalizeHexColor,
  pixelLuminance,
  rgbToHex,
  simplifyClosedLoop,
  smoothClosedLoop,
  traceRgbaToSvg,
  validateImageDimensions,
  validateImageFileMeta,
  type Point,
} from '../src/apps/raster-to-svg-tracer/tracer.ts';

function createRgba(
  width: number,
  height: number,
  fill: [number, number, number, number] = [255, 255, 255, 255],
): Uint8ClampedArray {
  const buf: Uint8ClampedArray = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const idx = i * 4;
    buf[idx] = fill[0];
    buf[idx + 1] = fill[1];
    buf[idx + 2] = fill[2];
    buf[idx + 3] = fill[3];
  }
  return buf;
}

function fillRectRgba(
  buf: Uint8ClampedArray,
  width: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: [number, number, number, number],
): void {
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const idx = (y * width + x) * 4;
      buf[idx] = color[0];
      buf[idx + 1] = color[1];
      buf[idx + 2] = color[2];
      buf[idx + 3] = color[3];
    }
  }
}

describe('validation & helpers', () => {
  it('validates image mime types and byte bounds', () => {
    const okPng = validateImageFileMeta('image/png', 1024);
    assert.equal(okPng.ok, true);

    const okWebp = validateImageFileMeta('IMAGE/WEBP', 5000);
    assert.equal(okWebp.ok, true);

    const badType = validateImageFileMeta('image/gif', 1024);
    assert.equal(badType.ok, false);
    if (!badType.ok) assert.equal(badType.error, 'invalid_type');

    const emptyFile = validateImageFileMeta('image/png', 0);
    assert.equal(emptyFile.ok, false);
    if (!emptyFile.ok) assert.equal(emptyFile.error, 'empty');

    const tooLarge = validateImageFileMeta('image/jpeg', 12 * 1024 * 1024 + 1);
    assert.equal(tooLarge.ok, false);
    if (!tooLarge.ok) assert.equal(tooLarge.error, 'too_large');
  });

  it('validates image dimensions and downscales proportionally', () => {
    const valid = validateImageDimensions(1200, 800);
    assert.equal(valid.ok, true);
    if (!valid.ok) assert.fail(valid.error);
    assert.deepEqual(valid.value, { width: 1200, height: 800 });

    const badDim = validateImageDimensions(0, 100);
    assert.equal(badDim.ok, false);
    if (!badDim.ok) assert.equal(badDim.error, 'invalid_dimensions');

    const huge = validateImageDimensions(5000, 5000);
    assert.equal(huge.ok, false);
    if (!huge.ok) assert.equal(huge.error, 'too_many_pixels');

    assert.deepEqual(computeTraceDimensions(640, 320, 160), { width: 160, height: 80 });
    assert.deepEqual(computeTraceDimensions(96, 48, 160), { width: 96, height: 48 });
  });

  it('normalizes hex colors, filenames, coordinates, and byte lengths', () => {
    assert.equal(normalizeHexColor('#abc'), '#AABBCC');
    assert.equal(normalizeHexColor('0f172a'), '#0F172A');
    assert.equal(normalizeHexColor('invalid', '#112233'), '#112233');
    assert.equal(rgbToHex(15, 23, 42), '#0F172A');

    assert.equal(buildExportFilename('My Logo!.PNG'), 'my-logo.svg');
    assert.equal(buildExportFilename('Biểu trưng 2026.jpg'), 'biểu-trưng-2026.svg');
    assert.equal(buildExportFilename('...'), 'traced-vector.svg');

    assert.equal(formatCoord(12.0, 2), '12');
    assert.equal(formatCoord(3.5, 2), '3.5');
    assert.equal(formatCoord(-0.001, 1), '0');
    assert.equal(formatCoord(7.46, 0), '7');

    assert.equal(formatByteSize(512), '512 B');
    assert.equal(formatByteSize(2048), '2.0 KB');
    assert.equal(computeUtf8ByteLength('abc'), 3);
    assert.equal(computeUtf8ByteLength('é'), 2);
    assert.equal(Math.round(pixelLuminance(255, 255, 255, 0)), 255);
    assert.equal(Math.round(pixelLuminance(0, 0, 0, 255)), 0);
  });
});

describe('geometry algorithms', () => {
  it('computes signed area and runs RDP simplification and Chaikin smoothing', () => {
    const square: Point[] = [
      { x: 0, y: 0 },
      { x: 5, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    assert.equal(computeSignedArea(square), 100);

    const simplified = simplifyClosedLoop(square, 0.1);
    assert.equal(simplified.length, 4);

    const smoothed = smoothClosedLoop(simplified, 1, 20, 20);
    assert.equal(smoothed.length, 8);
    // Chaikin reduces corners inward while staying bounded inside [0, 10]
    for (const pt of smoothed) {
      assert.ok(pt.x >= 0 && pt.x <= 10);
      assert.ok(pt.y >= 0 && pt.y <= 10);
    }
  });

  it('extracts closed iso-contours even when foreground touches canvas border', () => {
    const w = 6;
    const h = 6;
    const field: Float32Array = new Float32Array((w + 2) * (h + 2));
    field.fill(-1);
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 3; x += 1) {
        field[(y + 1) * (w + 2) + (x + 1)] = 1;
      }
    }
    const contours = extractIsoContours(field, w, h);
    assert.equal(contours.length, 1);
    assert.ok(contours[0].length >= 4);
    for (const pt of contours[0]) {
      assert.ok(pt.x >= 0 && pt.x <= w);
      assert.ok(pt.y >= 0 && pt.y <= h);
    }
  });
});

describe('traceRgbaToSvg', () => {
  it('traces the worked example: 8x8 hollow frame in monochrome mode', () => {
    const w = 8;
    const h = 8;
    const rgba = createRgba(w, h, [255, 255, 255, 255]);
    fillRectRgba(rgba, w, 1, 1, 6, 6, [0, 0, 0, 255]);
    fillRectRgba(rgba, w, 3, 3, 4, 4, [255, 255, 255, 255]);

    const res = traceRgbaToSvg(rgba, w, h, {
      mode: 'monochrome',
      threshold: 128,
      invert: false,
      fillColor: '#1E293B',
      transparentBg: true,
      tolerance: 0,
      smoothing: 0,
      minArea: 0,
      precision: 1,
    });

    if (!res.ok) assert.fail(res.error);
    assert.equal(res.value.pathCount, 1);
    assert.equal(res.value.contourCount, 2); // outer frame + inner hole
    assert.equal(res.value.layers[0].color, '#1E293B');
    assert.ok(res.value.svg.includes('fill-rule="evenodd"'));
    assert.ok(res.value.svg.includes('viewBox="0 0 8 8"'));
    assert.ok(!res.value.svg.includes('<rect'));
    assert.equal(res.value.svgBytes, computeUtf8ByteLength(res.value.svg));
  });

  it('respects threshold bounds, invert toggle, solid background, and speckle filter', () => {
    const w = 16;
    const h = 16;
    const rgba = createRgba(w, h, [255, 255, 255, 255]);
    fillRectRgba(rgba, w, 3, 3, 9, 9, [0, 0, 0, 255]);
    // 1x1 speckle noise dot (area ~0.5 px^2)
    fillRectRgba(rgba, w, 13, 13, 13, 13, [0, 0, 0, 255]);

    const withSpeckle = traceRgbaToSvg(rgba, w, h, {
      mode: 'monochrome',
      threshold: 128,
      minArea: 0,
      tolerance: 0,
      smoothing: 0,
    });
    if (!withSpeckle.ok) assert.fail(withSpeckle.error);
    assert.equal(withSpeckle.value.contourCount, 2);

    const filtered = traceRgbaToSvg(rgba, w, h, {
      mode: 'monochrome',
      threshold: 128,
      minArea: 4,
      tolerance: 0.8,
      smoothing: 1,
      transparentBg: false,
      backgroundColor: '#f8fafc',
    });
    if (!filtered.ok) assert.fail(filtered.error);
    assert.equal(filtered.value.contourCount, 1);
    assert.ok(filtered.value.svg.includes('<rect width="16" height="16" fill="#F8FAFC"/>'));

    const emptyAtZero = traceRgbaToSvg(rgba, w, h, {
      mode: 'monochrome',
      threshold: 0,
      invert: false,
    });
    if (!emptyAtZero.ok) assert.fail(emptyAtZero.error);
    assert.equal(emptyAtZero.value.pathCount, 0);

    const inverted = traceRgbaToSvg(rgba, w, h, {
      mode: 'monochrome',
      threshold: 128,
      invert: true,
      minArea: 0,
    });
    if (!inverted.ok) assert.fail(inverted.error);
    assert.equal(inverted.value.pathCount, 1);
    assert.equal(inverted.value.contourCount, 3); // white canvas + black square hole + dot hole
  });

  it('reduces vertex count when increasing RDP tolerance', () => {
    const w = 40;
    const h = 40;
    const rgba = createRgba(w, h, [255, 255, 255, 255]);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (Math.hypot(x - 19.5, y - 19.5) <= 13) {
          fillRectRgba(rgba, w, x, y, x, y, [20, 30, 50, 255]);
        }
      }
    }

    const raw = traceRgbaToSvg(rgba, w, h, {
      mode: 'monochrome',
      tolerance: 0,
      smoothing: 0,
      precision: 1,
    });
    const simplified = traceRgbaToSvg(rgba, w, h, {
      mode: 'monochrome',
      tolerance: 2.0,
      smoothing: 0,
      precision: 1,
    });
    if (!raw.ok) assert.fail(raw.error);
    if (!simplified.ok) assert.fail(simplified.error);

    assert.ok(simplified.value.vertexCount < raw.value.vertexCount);
    assert.ok(simplified.value.svgBytes < raw.value.svgBytes);
  });

  it('traces multi-layer posterized color bands back-to-front', () => {
    const w = 24;
    const h = 24;
    const rgba = createRgba(w, h, [248, 250, 252, 255]); // light bg
    fillRectRgba(rgba, w, 2, 2, 21, 21, [233, 196, 106, 255]); // ochre
    fillRectRgba(rgba, w, 5, 5, 18, 18, [42, 157, 143, 255]); // teal
    fillRectRgba(rgba, w, 8, 8, 15, 15, [29, 53, 87, 255]); // navy

    const transparent = traceRgbaToSvg(rgba, w, h, {
      mode: 'posterized',
      layers: 4,
      transparentBg: true,
      minArea: 4,
      tolerance: 0.4,
      smoothing: 0,
    });
    if (!transparent.ok) assert.fail(transparent.error);
    assert.equal(transparent.value.pathCount, 3); // skips lightest bg band
    assert.ok(transparent.value.layers[0].luminance >= transparent.value.layers[1].luminance);
    assert.ok(transparent.value.layers[1].luminance >= transparent.value.layers[2].luminance);

    const solid = traceRgbaToSvg(rgba, w, h, {
      mode: 'posterized',
      layers: 4,
      transparentBg: false,
      minArea: 4,
      tolerance: 0.4,
      smoothing: 0,
    });
    if (!solid.ok) assert.fail(solid.error);
    assert.equal(solid.value.pathCount, 4);
  });

  it('returns typed errors for invalid dimensions, buffer length, and empty transparent image', () => {
    const badDims = traceRgbaToSvg(new Uint8ClampedArray(16), 0, 4);
    assert.equal(badDims.ok, false);
    if (!badDims.ok) assert.equal(badDims.error, 'invalid_dimensions');

    const badLen = traceRgbaToSvg(new Uint8ClampedArray(10), 4, 4);
    assert.equal(badLen.ok, false);
    if (!badLen.ok) assert.equal(badLen.error, 'invalid_rgba_length');

    const emptyPoster = traceRgbaToSvg(createRgba(4, 4, [0, 0, 0, 0]), 4, 4, {
      mode: 'posterized',
      layers: 3,
    });
    assert.equal(emptyPoster.ok, false);
    if (!emptyPoster.ok) assert.equal(emptyPoster.error, 'empty_image');
  });
});
