import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyBoxBlurRegion,
  applyPixelateRegion,
  applyRedactionToBuffer,
  applyScrambleRegion,
  applySolidRegion,
  buildExportFilename,
  canRedo,
  canUndo,
  clampBlockSize,
  clampBlurRadius,
  clampQualityPct,
  clampRegion,
  computeRedactionStats,
  createHistory,
  createInitialDemoRegions,
  createRegionId,
  createSeedFromRect,
  DEMO_HEIGHT,
  DEMO_WIDTH,
  findTopRegionAtPoint,
  getExportMime,
  getFormatExtension,
  getModeSecurityLevel,
  isPointInRegion,
  MAX_BLOCK_SIZE,
  MAX_BLUR_RADIUS,
  MAX_IMAGE_BYTES,
  MAX_QUALITY_PCT,
  MIN_BLOCK_SIZE,
  MIN_BLUR_RADIUS,
  MIN_QUALITY_PCT,
  normalizeRectFromPoints,
  pushHistory,
  redoHistory,
  SOLID_COLOR_RGBA,
  undoHistory,
  validateImageFileMeta,
  type PixelBuffer,
  type RedactRegion,
} from '../src/apps/screenshot-redact-blur-tool/redact.ts';

function makeGradientBuffer(width: number, height: number): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      data[idx] = (x * 17 + y * 5) % 256;
      data[idx + 1] = (y * 19 + x * 3) % 256;
      data[idx + 2] = (x * 11 + y * 13) % 256;
      data[idx + 3] = 255;
    }
  }
  return { width, height, data };
}

function makeRegion(overrides: Partial<RedactRegion> = {}): RedactRegion {
  return {
    id: 'reg-test',
    x: 0,
    y: 0,
    w: 8,
    h: 8,
    mode: 'solid',
    shape: 'rect',
    blockSize: 4,
    blurRadius: 4,
    solidColor: 'black',
    seed: 12345,
    visible: true,
    ...overrides,
  };
}

function getPixel(buf: PixelBuffer, x: number, y: number): [number, number, number, number] {
  const idx = (y * buf.width + x) * 4;
  return [buf.data[idx], buf.data[idx + 1], buf.data[idx + 2], buf.data[idx + 3]];
}

describe('region geometry & clamping', () => {
  it('clamps out-of-bounds and negative-size rectangles safely', () => {
    assert.deepEqual(clampRegion({ x: -10, y: -5, w: 30, h: 25 }, 100, 80), {
      x: 0,
      y: 0,
      w: 20,
      h: 20,
    });
    assert.deepEqual(clampRegion({ x: 80, y: 70, w: 50, h: 40 }, 100, 80), {
      x: 80,
      y: 70,
      w: 20,
      h: 10,
    });
    assert.deepEqual(clampRegion({ x: 50, y: 50, w: -20, h: -10 }, 100, 80), {
      x: 30,
      y: 40,
      w: 20,
      h: 10,
    });
    assert.deepEqual(clampRegion({ x: 10, y: 10, w: 20, h: 20 }, 0, 80), {
      x: 0,
      y: 0,
      w: 0,
      h: 0,
    });
  });

  it('normalizes drag points in any direction', () => {
    assert.deepEqual(normalizeRectFromPoints(90, 70, 10, 20, 100, 80), {
      x: 10,
      y: 20,
      w: 80,
      h: 50,
    });
    assert.deepEqual(normalizeRectFromPoints(-5, 95, 120, 10, 100, 80), {
      x: 0,
      y: 10,
      w: 100,
      h: 70,
    });
  });

  it('handles rect and ellipse hit-testing masks accurately', () => {
    const rect = { x: 10, y: 10, w: 20, h: 20, shape: 'rect' as const };
    assert.equal(isPointInRegion(10, 10, rect), true);
    assert.equal(isPointInRegion(29, 29, rect), true);
    assert.equal(isPointInRegion(30, 29, rect), false);
    assert.equal(isPointInRegion(9, 15, rect), false);

    const ellipse = { x: 10, y: 10, w: 20, h: 20, shape: 'ellipse' as const };
    assert.equal(isPointInRegion(19, 19, ellipse), true); // center
    assert.equal(isPointInRegion(10, 10, ellipse), false); // corner outside circle
    assert.equal(isPointInRegion(29, 29, ellipse), false); // opposite corner outside circle
    assert.equal(isPointInRegion(19, 10, ellipse), true); // top edge center
  });

  it('returns topmost matching region with optional hidden filtering', () => {
    const r1 = makeRegion({ id: 'bottom', x: 0, y: 0, w: 50, h: 50, visible: true });
    const r2 = makeRegion({ id: 'top-hidden', x: 10, y: 10, w: 30, h: 30, visible: false });
    assert.equal(findTopRegionAtPoint([r1, r2], 20, 20, false)?.id, 'bottom');
    assert.equal(findTopRegionAtPoint([r1, r2], 20, 20, true)?.id, 'top-hidden');
    assert.equal(findTopRegionAtPoint([r1, r2], 80, 80, true), null);
  });

  it('clamps strength and quality bounds', () => {
    assert.equal(clampBlockSize(1), MIN_BLOCK_SIZE);
    assert.equal(clampBlockSize(999), MAX_BLOCK_SIZE);
    assert.equal(clampBlurRadius(0), MIN_BLUR_RADIUS);
    assert.equal(clampBlurRadius(100), MAX_BLUR_RADIUS);
    assert.equal(clampQualityPct(2), MIN_QUALITY_PCT);
    assert.equal(clampQualityPct(150), MAX_QUALITY_PCT);
  });
});

describe('pixel redaction processors', () => {
  it('applySolidRegion overwrites inside mask and leaves outside untouched', () => {
    const buf = makeGradientBuffer(10, 10);
    const originalOutside = getPixel(buf, 0, 0);
    const region = makeRegion({
      x: 2,
      y: 2,
      w: 4,
      h: 4,
      mode: 'solid',
      shape: 'rect',
      solidColor: 'amber',
    });

    applySolidRegion(buf, region);
    assert.deepEqual(getPixel(buf, 0, 0), originalOutside);
    assert.deepEqual(getPixel(buf, 2, 2), [...SOLID_COLOR_RGBA.amber]);
    assert.deepEqual(getPixel(buf, 5, 5), [...SOLID_COLOR_RGBA.amber]);
    assert.notDeepEqual(getPixel(buf, 6, 6), [...SOLID_COLOR_RGBA.amber]);
  });

  it('applySolidRegion respects ellipse mask corners', () => {
    const buf = makeGradientBuffer(20, 20);
    const cornerBefore = getPixel(buf, 2, 2);
    const region = makeRegion({
      x: 2,
      y: 2,
      w: 16,
      h: 16,
      mode: 'solid',
      shape: 'ellipse',
      solidColor: 'black',
    });

    applySolidRegion(buf, region);
    assert.deepEqual(getPixel(buf, 10, 10), [...SOLID_COLOR_RGBA.black]);
    assert.deepEqual(getPixel(buf, 2, 2), cornerBefore);
  });

  it('applyPixelateRegion produces uniform RGBA blocks inside mask', () => {
    const buf = makeGradientBuffer(12, 12);
    const outsideBefore = getPixel(buf, 11, 11);
    const region = makeRegion({
      x: 0,
      y: 0,
      w: 8,
      h: 8,
      mode: 'pixelate',
      shape: 'rect',
      blockSize: 4,
    });

    applyPixelateRegion(buf, region);

    // Every pixel in top-left 4x4 block must be identical
    const blockA = getPixel(buf, 0, 0);
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        assert.deepEqual(getPixel(buf, x, y), blockA);
      }
    }

    // Bottom-right block inside region must be uniform and different from blockA
    const blockB = getPixel(buf, 4, 4);
    assert.deepEqual(getPixel(buf, 7, 7), blockB);
    assert.notDeepEqual(blockA, blockB);

    // Outside pixel stays unchanged
    assert.deepEqual(getPixel(buf, 11, 11), outsideBefore);
  });

  it('applyBoxBlurRegion smooths sharp high-contrast edges inside mask', () => {
    const width = 16;
    const height = 16;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = (y * width + x) * 4;
        const val = x < 8 ? 0 : 255;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    const buf: PixelBuffer = { width, height, data };
    const region = makeRegion({
      x: 2,
      y: 2,
      w: 12,
      h: 12,
      mode: 'blur',
      shape: 'rect',
      blurRadius: 4,
    });

    applyBoxBlurRegion(buf, region, 3);

    // Outside remains pure black / pure white
    assert.equal(getPixel(buf, 0, 8)[0], 0);
    assert.equal(getPixel(buf, 15, 8)[0], 255);

    // Across the center boundary, values should now be blended gray
    const leftCenter = getPixel(buf, 7, 8)[0];
    const rightCenter = getPixel(buf, 8, 8)[0];
    assert.ok(leftCenter > 20 && leftCenter < 235, `expected blurred left edge, got ${leftCenter}`);
    assert.ok(rightCenter > 20 && rightCenter < 235, `expected blurred right edge, got ${rightCenter}`);
  });

  it('applyScrambleRegion is deterministic and preserves multiset of pixels', () => {
    const bufA = makeGradientBuffer(10, 10);
    const bufB = makeGradientBuffer(10, 10);
    const outsideBefore = getPixel(bufA, 9, 9);

    const region = makeRegion({
      x: 1,
      y: 1,
      w: 6,
      h: 6,
      mode: 'scramble',
      shape: 'rect',
      seed: 987654321,
    });

    const originalColors: string[] = [];
    for (let y = 1; y < 7; y += 1) {
      for (let x = 1; x < 7; x += 1) {
        originalColors.push(getPixel(bufA, x, y).join(','));
      }
    }
    originalColors.sort();

    applyScrambleRegion(bufA, region);
    applyScrambleRegion(bufB, region);

    // Deterministic output across identical runs
    assert.deepEqual(bufA.data, bufB.data);

    // Outside untouched
    assert.deepEqual(getPixel(bufA, 9, 9), outsideBefore);

    // Exact same pixels, shuffled order
    const scrambledColors: string[] = [];
    for (let y = 1; y < 7; y += 1) {
      for (let x = 1; x < 7; x += 1) {
        scrambledColors.push(getPixel(bufA, x, y).join(','));
      }
    }
    assert.notDeepEqual(scrambledColors, [...originalColors].sort());
    scrambledColors.sort();
    assert.deepEqual(scrambledColors, originalColors);
  });

  it('applyRedactionToBuffer does not mutate source buffer and skips hidden regions', () => {
    const source = makeGradientBuffer(12, 12);
    const snapshot = new Uint8ClampedArray(source.data);
    const hidden = makeRegion({ id: 'h1', x: 0, y: 0, w: 6, h: 6, mode: 'solid', visible: false });
    const visible = makeRegion({
      id: 'v1',
      x: 6,
      y: 6,
      w: 6,
      h: 6,
      mode: 'solid',
      solidColor: 'white',
      visible: true,
    });

    const out = applyRedactionToBuffer(source, [hidden, visible]);
    assert.deepEqual(source.data, snapshot);
    assert.deepEqual(getPixel(out, 1, 1), getPixel(source, 1, 1));
    assert.deepEqual(getPixel(out, 8, 8), [...SOLID_COLOR_RGBA.white]);
  });
});

describe('demo worked example & security stats', () => {
  it('matches exact pixel coverage and security breakdown for built-in demo invoice', () => {
    const demoRegions = createInitialDemoRegions();
    assert.equal(demoRegions.length, 2);

    const stats = computeRedactionStats(demoRegions, DEMO_WIDTH, DEMO_HEIGHT);
    assert.equal(stats.totalPixels, 734400);
    assert.equal(stats.coveredPixels, 34112); // 7,232 ellipse + 26,880 rect
    assert.equal(stats.visibleRegions, 2);
    assert.equal(stats.highSecurityCount, 1);
    assert.equal(stats.mediumSecurityCount, 1);
    assert.equal(stats.weakBlurCount, 0);
    assert.ok(Math.abs(stats.coverageFraction - 34112 / 734400) < 1e-12);
  });

  it('does not double-count overlapping visible regions', () => {
    const r1 = makeRegion({ id: 'a', x: 0, y: 0, w: 10, h: 10, visible: true });
    const r2 = makeRegion({ id: 'b', x: 5, y: 5, w: 10, h: 10, visible: true });
    const stats = computeRedactionStats([r1, r2], 20, 20);
    assert.equal(stats.coveredPixels, 175); // 100 + 100 - 25 overlap
  });

  it('grades redaction modes accurately', () => {
    assert.equal(getModeSecurityLevel('solid', 4), 'high');
    assert.equal(getModeSecurityLevel('scramble', 4), 'high');
    assert.equal(getModeSecurityLevel('pixelate', 16), 'high');
    assert.equal(getModeSecurityLevel('pixelate', 12), 'medium');
    assert.equal(getModeSecurityLevel('pixelate', 8), 'weak');
    assert.equal(getModeSecurityLevel('blur', 40), 'weak');
  });
});

describe('undo/redo history stack', () => {
  it('supports push, undo, redo, branch discard, and max size cap', () => {
    let hist = createHistory<string[]>(['a']);
    assert.equal(canUndo(hist), false);
    assert.equal(canRedo(hist), false);

    hist = pushHistory(hist, ['a', 'b'], 3);
    hist = pushHistory(hist, ['a', 'b', 'c'], 3);
    assert.equal(canUndo(hist), true);
    assert.equal(canRedo(hist), false);

    hist = undoHistory(hist);
    assert.deepEqual(hist.present, ['a', 'b']);
    assert.equal(canRedo(hist), true);

    hist = redoHistory(hist);
    assert.deepEqual(hist.present, ['a', 'b', 'c']);
    assert.equal(canRedo(hist), false);

    // Push after undo clears redo branch
    hist = undoHistory(hist);
    hist = pushHistory(hist, ['a', 'x'], 3);
    assert.equal(canRedo(hist), false);
    assert.deepEqual(hist.present, ['a', 'x']);

    // Respects maxSize limit
    hist = pushHistory(hist, ['1'], 2);
    hist = pushHistory(hist, ['2'], 2);
    hist = pushHistory(hist, ['3'], 2);
    assert.equal(hist.past.length, 2);
  });

  it('generates stable region IDs and deterministic seeds', () => {
    assert.equal(createRegionId(1), 'reg-1');
    assert.equal(createRegionId(42), 'reg-42');
    const s1 = createSeedFromRect(10, 20, 30, 40, 1);
    const s2 = createSeedFromRect(10, 20, 30, 40, 1);
    const s3 = createSeedFromRect(10, 20, 30, 40, 2);
    assert.equal(s1, s2);
    assert.notEqual(s1, s3);
  });
});

describe('file validation & export filename helpers', () => {
  it('validates empty, oversized, unsupported, and valid image files', () => {
    assert.equal(validateImageFileMeta({ type: 'image/png', size: 0, name: 'a.png' }), 'empty');
    assert.equal(
      validateImageFileMeta({ type: 'image/png', size: MAX_IMAGE_BYTES + 1, name: 'a.png' }),
      'too_large',
    );
    assert.equal(
      validateImageFileMeta({ type: 'application/pdf', size: 1024, name: 'doc.pdf' }),
      'unsupported_type',
    );
    assert.equal(validateImageFileMeta({ type: 'image/png', size: 1024, name: 'ok.png' }), null);
    assert.equal(validateImageFileMeta({ type: 'image/webp', size: 1024, name: 'ok.webp' }), null);
    assert.equal(validateImageFileMeta({ type: '', size: 1024, name: 'photo.JPG' }), null);
  });

  it('builds sanitized redacted filenames and MIME types', () => {
    assert.equal(buildExportFilename('My Shot (2026).PNG', 'png'), 'my-shot-2026-redacted.png');
    assert.equal(buildExportFilename('invoice.webp', 'jpeg'), 'invoice-redacted.jpg');
    assert.equal(buildExportFilename('   ', 'webp'), 'screenshot-redacted.webp');
    assert.equal(getExportMime('png'), 'image/png');
    assert.equal(getExportMime('jpeg'), 'image/jpeg');
    assert.equal(getExportMime('webp'), 'image/webp');
    assert.equal(getFormatExtension('jpeg'), 'jpg');
  });
});
