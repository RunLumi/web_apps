import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASPECT_PRESETS,
  buildCaptionFontCss,
  buildCollageFilename,
  clampPan,
  clampZoom,
  COLLAGE_LAYOUTS,
  computeCellImageDrawRect,
  computeCellPixelRects,
  computeExportDimensions,
  computeLayoutMetricsSummary,
  computeScaledMetrics,
  createInitialTransforms,
  DEFAULT_CELL_TRANSFORM,
  findCellAtPoint,
  formatPanDeltaFromDrag,
  getCollageLayout,
  getLayoutsByCount,
  isDarkHexColor,
  isValidHexColor,
  MAX_FILE_SIZE_BYTES,
  normalizeHexColor,
  rotateNext,
  shuffleIndices,
  swapArrayItems,
  validateImageFileMeta,
} from '../src/apps/photo-collage-grid-maker/collage.ts';

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
  eps = 1e-6,
): boolean {
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return ox > eps && oy > eps;
}

test('all 14 collage layouts have valid normalized non-overlapping cells', () => {
  assert.equal(COLLAGE_LAYOUTS.length, 14);
  for (const layout of COLLAGE_LAYOUTS) {
    assert.equal(layout.cells.length, layout.photoCount, `count mismatch on ${layout.id}`);
    for (let i = 0; i < layout.cells.length; i++) {
      const c = layout.cells[i];
      assert.ok(c.x >= -1e-6 && c.y >= -1e-6, `${layout.id}[${i}] origin out of bounds`);
      assert.ok(c.w > 0 && c.h > 0, `${layout.id}[${i}] non-positive size`);
      assert.ok(c.x + c.w <= 1 + 1e-6, `${layout.id}[${i}] exceeds right bound`);
      assert.ok(c.y + c.h <= 1 + 1e-6, `${layout.id}[${i}] exceeds bottom bound`);
      for (let j = i + 1; j < layout.cells.length; j++) {
        assert.equal(
          rectsOverlap(c, layout.cells[j]),
          false,
          `${layout.id} cells ${i} and ${j} overlap`,
        );
      }
    }
    if (layout.id !== 'two-offset') {
      const areaSum = layout.cells.reduce((acc, c) => acc + c.w * c.h, 0);
      assert.ok(Math.abs(areaSum - 1) < 1e-4, `${layout.id} area sum ${areaSum} != 1`);
    }
  }
});

test('getLayoutsByCount groups all counts 2 through 6', () => {
  assert.equal(getLayoutsByCount(2).length, 3);
  assert.equal(getLayoutsByCount(3).length, 3);
  assert.equal(getLayoutsByCount(4).length, 4);
  assert.equal(getLayoutsByCount(5).length, 2);
  assert.equal(getLayoutsByCount(6).length, 2);
});

test('worked example: 2x2 Classic on 1:1 at 2000px matches exact published metrics', () => {
  const dims = computeExportDimensions('1:1', 2000);
  assert.deepEqual(dims, { width: 2000, height: 2000 });

  const scaled = computeScaledMetrics(dims.width, dims.height, 24, 12, 12, false);
  assert.equal(scaled.paddingPx, 40);
  assert.equal(scaled.gapPx, 20);
  assert.equal(scaled.radiusPx, 20);
  assert.equal(scaled.captionBarHeightPx, 0);

  const layout = getCollageLayout('four-grid-2x2');
  const rects = computeCellPixelRects(
    dims.width,
    dims.height,
    scaled.paddingPx,
    scaled.gapPx,
    scaled.captionBarHeightPx,
    layout,
  );
  assert.equal(rects.length, 4);
  assert.deepEqual(rects[0], { x: 40, y: 40, w: 950, h: 950 });
  assert.deepEqual(rects[1], { x: 1010, y: 40, w: 950, h: 950 });
  assert.deepEqual(rects[2], { x: 40, y: 1010, w: 950, h: 950 });
  assert.deepEqual(rects[3], { x: 1010, y: 1010, w: 950, h: 950 });

  const summary = computeLayoutMetricsSummary(
    rects,
    dims.width,
    dims.height,
    scaled.paddingPx,
    scaled.captionBarHeightPx,
  );
  assert.equal(summary.contentWidth, 1920);
  assert.equal(summary.contentHeight, 1920);
  assert.ok(Math.abs(summary.coverageRatio * 100 - 97.9) < 0.05);

  assert.equal(
    buildCollageFilename('four-grid-2x2', '1:1', 2000, 'image/jpeg'),
    'collage-four-grid-2x2-1x1-2000px.jpg',
  );
});

test('four-bento preserves exact uniform inner gap on 4:5 portrait at 2000px', () => {
  const dims = computeExportDimensions('4:5', 2000);
  assert.deepEqual(dims, { width: 1600, height: 2000 });
  const scaled = computeScaledMetrics(dims.width, dims.height, 24, 12, 12, false);
  const rects = computeCellPixelRects(
    dims.width,
    dims.height,
    scaled.paddingPx,
    scaled.gapPx,
    0,
    getCollageLayout('four-bento'),
  );
  // Gap between cell 0 (left) and cell 1 (top-right)
  assert.ok(Math.abs(rects[1].x - (rects[0].x + rects[0].w) - 20) < 1e-6);
  // Gap between cell 1 (top-right) and cell 2 (bottom-right)
  assert.ok(Math.abs(rects[2].y - (rects[1].y + rects[1].h) - 20) < 1e-6);
  // Gap between cell 0 (top-left) and cell 3 (bottom-left)
  assert.ok(Math.abs(rects[3].y - (rects[0].y + rects[0].h) - 20) < 1e-6);
});

test('two-offset keeps outer top/bottom edges flush and exact shared center gap', () => {
  const rects = computeCellPixelRects(1200, 1200, 24, 16, 0, getCollageLayout('two-offset'));
  assert.equal(rects[0].y, 24);
  assert.ok(Math.abs(rects[1].y + rects[1].h - (1200 - 24)) < 1e-6);
  assert.ok(Math.abs(rects[1].x - (rects[0].x + rects[0].w) - 16) < 1e-6);
});

test('export dimensions work across all 6 aspect ratio presets', () => {
  assert.equal(ASPECT_PRESETS.length, 6);
  assert.deepEqual(computeExportDimensions('1200x630', 1200), { width: 1200, height: 630 });
  assert.deepEqual(computeExportDimensions('16:9', 1600 as 2000), { width: 1600, height: 900 });
  assert.deepEqual(computeExportDimensions('9:16', 1600 as 2000), { width: 900, height: 1600 });
  assert.deepEqual(computeExportDimensions('3:2', 3000), { width: 3000, height: 2000 });
  assert.deepEqual(computeExportDimensions('4:5', 3000), { width: 2400, height: 3000 });
});

test('scaled style metrics scale proportionally relative to 1200px reference', () => {
  const s1200 = computeScaledMetrics(1200, 1200, 24, 12, 18, true);
  assert.equal(s1200.paddingPx, 24);
  assert.equal(s1200.gapPx, 12);
  assert.equal(s1200.radiusPx, 18);
  assert.equal(s1200.captionBarHeightPx, 76);

  const s3000 = computeScaledMetrics(3000, 2000, 24, 12, 18, true);
  assert.equal(s3000.paddingPx, 60);
  assert.equal(s3000.gapPx, 30);
  assert.equal(s3000.radiusPx, 45);
  assert.equal(s3000.captionBarHeightPx, 190);
});

test('cell cover-crop transform handles zoom, pan bounds, and 90deg rotation', () => {
  const cell = { x: 100, y: 50, w: 400, h: 400 };
  const base = computeCellImageDrawRect(cell, 800, 400, DEFAULT_CELL_TRANSFORM);
  assert.equal(base.baseScale, 1);
  assert.equal(base.drawWidth, 800);
  assert.equal(base.drawHeight, 400);
  assert.equal(base.maxOffsetX, 200);
  assert.equal(base.maxOffsetY, 0);

  const pannedRight = computeCellImageDrawRect(cell, 800, 400, {
    ...DEFAULT_CELL_TRANSFORM,
    panX: 100,
  });
  assert.equal(pannedRight.offsetX, 200);

  const rotated = computeCellImageDrawRect(cell, 800, 400, {
    ...DEFAULT_CELL_TRANSFORM,
    rotationDeg: 90,
    zoom: 2,
  });
  assert.equal(rotated.effWidth, 400);
  assert.equal(rotated.effHeight, 800);
  assert.equal(rotated.finalScale, 2);
  assert.equal(rotated.drawWidth, 800);
  assert.equal(rotated.drawHeight, 1600);
});

test('drag pan delta helper and bounds clamping behave cleanly', () => {
  assert.equal(clampZoom(0.2), 1);
  assert.equal(clampZoom(8), 3);
  assert.equal(clampPan(-250), -100);
  assert.equal(clampPan(250), 100);
  assert.deepEqual(formatPanDeltaFromDrag(100, 0, 200, 0, 0, 0), { panX: 50, panY: 0 });
  assert.deepEqual(formatPanDeltaFromDrag(500, -500, 200, 200, 0, 0), { panX: 100, panY: -100 });
});

test('rotation cycle, hit-testing, swap, and deterministic shuffle', () => {
  assert.equal(rotateNext(0), 90);
  assert.equal(rotateNext(90), 180);
  assert.equal(rotateNext(180), 270);
  assert.equal(rotateNext(270), 0);

  const rects = [
    { x: 0, y: 0, w: 100, h: 100 },
    { x: 120, y: 0, w: 100, h: 100 },
  ];
  assert.equal(findCellAtPoint(rects, 50, 50), 0);
  assert.equal(findCellAtPoint(rects, 150, 50), 1);
  assert.equal(findCellAtPoint(rects, 110, 50), -1);

  assert.deepEqual(swapArrayItems(['a', 'b', 'c'], 0, 2), ['c', 'b', 'a']);
  assert.deepEqual(swapArrayItems(['a', 'b'], -1, 1), ['a', 'b']);

  const perm = shuffleIndices(4, 48);
  assert.equal(perm.length, 4);
  assert.deepEqual([...perm].sort(), [0, 1, 2, 3]);
  assert.equal(perm.every((v, i) => v === i), false);
});

test('hex validation, normalization, luminance, and filename formatting', () => {
  assert.equal(isValidHexColor('#fff'), true);
  assert.equal(isValidHexColor('#12ABef'), true);
  assert.equal(isValidHexColor('123456'), false);
  assert.equal(isValidHexColor('#12345'), false);

  assert.equal(normalizeHexColor('#abc'), '#AABBCC');
  assert.equal(normalizeHexColor('bad', '#F4EFE6'), '#F4EFE6');
  assert.equal(isDarkHexColor('#12151C'), true);
  assert.equal(isDarkHexColor('#F4EFE6'), false);

  assert.equal(
    buildCollageFilename('five-magazine', '4:5', 3000, 'image/webp'),
    'collage-five-magazine-4x5-3000px.webp',
  );
  assert.equal(
    buildCollageFilename('two-offset', '1200x630', 1200, 'image/png'),
    'collage-two-offset-1200x630-1200px.png',
  );
  assert.match(buildCaptionFontCss('serif', 24, false), /Georgia/);
  assert.match(buildCaptionFontCss('mono', 16, true), /monospace/);
});

test('image file validation enforces MIME/extension, non-empty, and 25MB limit', () => {
  assert.deepEqual(validateImageFileMeta('shot.jpg', 'image/jpeg', 1024), { ok: true });
  assert.deepEqual(validateImageFileMeta('shot.WEBP', '', 2048), { ok: true });
  assert.deepEqual(validateImageFileMeta('empty.png', 'image/png', 0), {
    ok: false,
    error: 'empty',
  });
  assert.deepEqual(validateImageFileMeta('huge.png', 'image/png', MAX_FILE_SIZE_BYTES + 1), {
    ok: false,
    error: 'too_large',
  });
  assert.deepEqual(validateImageFileMeta('notes.pdf', 'application/pdf', 1000), {
    ok: false,
    error: 'type',
  });
  assert.equal(createInitialTransforms().length, 6);
});
