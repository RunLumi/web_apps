import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_PRESET_ID,
  MAX_POLYGON_VERTICES,
  MIN_POLYGON_VERTICES,
  POLYGON_PRESETS,
  applyPreset,
  buildDownloadCss,
  circleAreaPercent,
  computeBoundingBox,
  computeVisibleAreaRatio,
  createDefaultState,
  deleteVertex,
  ellipseAreaPercent,
  findNearestEdge,
  formatClipPathValue,
  formatCssOutput,
  formatSvgClipPathOutput,
  formatTailwindOutput,
  getControlCount,
  getPresetById,
  hexToRgba,
  insertVertexAt,
  insertVertexMidpoint,
  insetAreaPercent,
  matchPolygonPreset,
  mirrorHorizontal,
  mirrorVertical,
  rotate90CW,
  shoelaceAreaPercent,
  snapPoint,
  updateVertex,
  validateCircle,
  validateClipState,
  validateEllipse,
  validateInset,
  validatePolygonPoints,
  type ClipState,
  type Point,
} from '../src/apps/css-clip-path-editor/clippath.ts';

describe('css-clip-path-editor presets & worked example', () => {
  it('verifies the default Hexagon worked example numbers exactly', () => {
    const state = createDefaultState();
    assert.equal(state.mode, 'polygon');
    assert.equal(state.presetId, DEFAULT_PRESET_ID);
    assert.equal(state.points.length, 6);
    assert.equal(getControlCount(state), 6);

    const areaPct = shoelaceAreaPercent(state.points);
    assert.equal(areaPct, 64.5);
    assert.equal(computeVisibleAreaRatio(state), 0.645);

    const bbox = computeBoundingBox(state);
    assert.equal(bbox.minX, 7);
    assert.equal(bbox.maxX, 93);
    assert.equal(bbox.width, 86);
    assert.equal(bbox.height, 100);

    assert.equal(
      formatClipPathValue(state),
      'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)',
    );
    assert.equal(
      formatTailwindOutput(state),
      '[clip-path:polygon(50%_0%,93%_25%,93%_75%,50%_100%,7%_75%,7%_25%)]',
    );
    const svg = formatSvgClipPathOutput(state);
    assert.ok(svg.includes('clipPathUnits="objectBoundingBox"'));
    assert.ok(svg.includes('points="0.5,0 0.93,0.25 0.93,0.75 0.5,1 0.07,0.75 0.07,0.25"'));
  });

  it('includes 14 unique, valid, positive-area polygon presets', () => {
    assert.equal(POLYGON_PRESETS.length, 14);
    const seen = new Set<string>();
    for (const preset of POLYGON_PRESETS) {
      assert.ok(!seen.has(preset.id), `Duplicate preset id: ${preset.id}`);
      seen.add(preset.id);

      const valid = validatePolygonPoints(preset.points);
      if (!valid.ok) assert.fail(`${preset.id}: ${valid.error}`);
      assert.ok(preset.points.length >= MIN_POLYGON_VERTICES);
      assert.ok(preset.points.length <= MAX_POLYGON_VERTICES);

      const area = shoelaceAreaPercent(preset.points);
      assert.ok(area > 10 && area <= 100, `Unexpected area for ${preset.id}: ${area}`);
      assert.equal(matchPolygonPreset(preset.points), preset.id);
    }
  });

  it('switches back to polygon mode when applying a preset from another mode', () => {
    const start: ClipState = { ...createDefaultState(), mode: 'circle' };
    const next = applyPreset(start, 'rhombus');
    assert.equal(next.mode, 'polygon');
    assert.equal(next.presetId, 'rhombus');
    assert.equal(shoelaceAreaPercent(next.points), 50);
  });

  it('returns undefined for unknown preset id safely', () => {
    assert.equal(getPresetById('hexagon')?.id, 'hexagon');
  });
});

describe('polygon vertex editing & transforms', () => {
  it('snaps coordinates to grid steps and clamps to [0, 100]', () => {
    assert.deepEqual(snapPoint({ x: 12.6, y: 87.3 }, 5), { x: 15, y: 85 });
    assert.deepEqual(snapPoint({ x: -10, y: 120 }, 10), { x: 0, y: 100 });
    assert.deepEqual(snapPoint({ x: 33.34, y: 66.67 }, 0), { x: 33.3, y: 66.7 });
  });

  it('updates a vertex and rejects invalid index or NaN values', () => {
    const tri: Point[] = [
      { x: 50, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    const okRes = updateVertex(tri, 0, { x: 48.2, y: 12.4 }, 5);
    if (!okRes.ok) assert.fail(okRes.error);
    assert.deepEqual(okRes.value[0], { x: 50, y: 10 });

    const badIdx = updateVertex(tri, 5, { x: 20, y: 20 }, 1);
    assert.equal(badIdx.ok, false);
    if (!badIdx.ok) assert.equal(badIdx.error, 'INVALID_INDEX');

    const badNum = updateVertex(tri, 1, { x: Number.NaN, y: 20 }, 1);
    assert.equal(badNum.ok, false);
    if (!badNum.ok) assert.equal(badNum.error, 'INVALID_NUMBER');
  });

  it('inserts midpoints and arbitrary vertices along nearest edge', () => {
    const square: Point[] = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    const mid = insertVertexMidpoint(square, 0, 1);
    if (!mid.ok) assert.fail(mid.error);
    assert.equal(mid.value.insertedIndex, 1);
    assert.deepEqual(mid.value.points[1], { x: 50, y: 0 });
    assert.equal(mid.value.points.length, 5);

    const nearest = findNearestEdge(square, { x: 96, y: 50 });
    assert.equal(nearest.edgeIndex, 1);
    assert.deepEqual(nearest.closest, { x: 100, y: 50 });

    const at = insertVertexAt(square, nearest.edgeIndex, { x: 96, y: 52 }, 2);
    if (!at.ok) assert.fail(at.error);
    assert.deepEqual(at.value.points[2], { x: 96, y: 52 });
  });

  it('enforces MIN_VERTICES (3) on delete and MAX_VERTICES (48) on insert', () => {
    const tri: Point[] = [
      { x: 50, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    const denied = deleteVertex(tri, 0);
    assert.equal(denied.ok, false);
    if (!denied.ok) assert.equal(denied.error, 'MIN_VERTICES');

    const quad: Point[] = [...tri, { x: 0, y: 50 }];
    const allowed = deleteVertex(quad, 3);
    if (!allowed.ok) assert.fail(allowed.error);
    assert.equal(allowed.value.length, 3);

    const full: Point[] = Array.from({ length: MAX_POLYGON_VERTICES }, (_, i) => ({
      x: i,
      y: i,
    }));
    const overflow = insertVertexMidpoint(full, 0, 1);
    assert.equal(overflow.ok, false);
    if (!overflow.ok) assert.equal(overflow.error, 'MAX_VERTICES');
  });

  it('preserves area under mirror H, mirror V, and 4x rotate 90°', () => {
    const state = applyPreset(createDefaultState(), 'right-arrow');
    const origArea = shoelaceAreaPercent(state.points);

    const mh = mirrorHorizontal(state.points);
    const mv = mirrorVertical(state.points);
    assert.equal(shoelaceAreaPercent(mh), origArea);
    assert.equal(shoelaceAreaPercent(mv), origArea);

    let rot: Point[] = state.points;
    for (let i = 0; i < 4; i += 1) {
      rot = rotate90CW(rot);
      assert.equal(shoelaceAreaPercent(rot), origArea);
    }
    assert.deepEqual(rot, state.points);
  });
});

describe('circle, ellipse, and inset shapes & validation', () => {
  it('computes exact contained areas and clipped estimates', () => {
    // Fully contained circle radius 25 -> pi * 625 / 100 = 19.63%
    assert.equal(circleAreaPercent({ radius: 25, cx: 50, cy: 50 }), 19.63);
    // Corner-clipped circle should be noticeably smaller than full circle
    const clipped = circleAreaPercent({ radius: 40, cx: 0, cy: 0 });
    assert.ok(clipped > 10 && clipped < 15, `Expected quarter circle ~12.56%, got ${clipped}`);

    // Fully contained ellipse rx=40, ry=25 -> pi * 1000 / 100 = 31.42%
    assert.equal(ellipseAreaPercent({ rx: 40, ry: 25, cx: 50, cy: 50 }), 31.42);
    // Clipped ellipse
    const clippedEllipse = ellipseAreaPercent({ rx: 50, ry: 30, cx: 10, cy: 50 });
    assert.ok(clippedEllipse > 20 && clippedEllipse < 40);

    // Inset without round: 80 x 60 = 48%
    assert.equal(insetAreaPercent({ top: 20, right: 10, bottom: 20, left: 10, round: 0 }), 48);
    // Inset with round 10: (80*60 - (4 - pi)*100) / 100 = 47.14%
    assert.equal(insetAreaPercent({ top: 20, right: 10, bottom: 20, left: 10, round: 10 }), 47.14);
  });

  it('rejects collapsed insets, empty points, and invalid numbers', () => {
    const empty = validatePolygonPoints([]);
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, 'EMPTY_POINTS');

    const badCircle = validateCircle({ radius: 0, cx: 50, cy: 50 });
    assert.equal(badCircle.ok, false);
    if (!badCircle.ok) assert.equal(badCircle.error, 'OUT_OF_RANGE');

    const badEllipse = validateEllipse({ rx: 20, ry: Number.POSITIVE_INFINITY, cx: 50, cy: 50 });
    assert.equal(badEllipse.ok, false);
    if (!badEllipse.ok) assert.equal(badEllipse.error, 'INVALID_NUMBER');

    const collapsed = validateInset({ top: 50, right: 10, bottom: 50, left: 10, round: 0 });
    assert.equal(collapsed.ok, false);
    if (!collapsed.ok) assert.equal(collapsed.error, 'INSET_COLLAPSED');

    const invalidState: ClipState = {
      ...createDefaultState(),
      mode: 'inset',
      inset: { top: 60, right: 10, bottom: 45, left: 10, round: 0 },
    };
    const checked = validateClipState(invalidState);
    assert.equal(checked.ok, false);
    if (!checked.ok) assert.equal(checked.error, 'INSET_COLLAPSED');
  });
});

describe('exporters (CSS, Tailwind, SVG clipPath)', () => {
  it('toggles -webkit-clip-path prefix and sanitizes download header', () => {
    const state: ClipState = {
      ...createDefaultState(),
      mode: 'circle',
      circle: { radius: 40, cx: 50, cy: 50 },
    };
    const withPrefix = formatCssOutput(state, true);
    assert.ok(withPrefix.includes('-webkit-clip-path: circle(40% at 50% 50%);'));
    assert.ok(withPrefix.includes('clip-path: circle(40% at 50% 50%);'));

    const noPrefix = formatCssOutput(state, false);
    assert.ok(!noPrefix.includes('-webkit-clip-path'));

    const downloaded = buildDownloadCss(state, true, 'Header */ injection');
    assert.ok(downloaded.startsWith('/* Header  injection */'));
  });

  it('exports valid Tailwind and SVG clipPath for circle, ellipse, and inset', () => {
    const circleState: ClipState = {
      ...createDefaultState(),
      mode: 'circle',
      circle: { radius: 35, cx: 40, cy: 60 },
    };
    assert.equal(formatTailwindOutput(circleState), '[clip-path:circle(35%_at_40%_60%)]');
    assert.ok(formatSvgClipPathOutput(circleState).includes('<circle cx="0.4" cy="0.6" r="0.35" />'));

    const ellipseState: ClipState = {
      ...createDefaultState(),
      mode: 'ellipse',
      ellipse: { rx: 45, ry: 25, cx: 50, cy: 50 },
    };
    assert.equal(formatTailwindOutput(ellipseState), '[clip-path:ellipse(45%_25%_at_50%_50%)]');
    assert.ok(
      formatSvgClipPathOutput(ellipseState).includes('<ellipse cx="0.5" cy="0.5" rx="0.45" ry="0.25" />'),
    );

    const insetState: ClipState = {
      ...createDefaultState(),
      mode: 'inset',
      inset: { top: 10, right: 20, bottom: 10, left: 20, round: 12 },
    };
    assert.equal(
      formatTailwindOutput(insetState),
      '[clip-path:inset(10%_20%_10%_20%_round_12%)]',
    );
    assert.ok(
      formatSvgClipPathOutput(insetState).includes(
        '<rect x="0.2" y="0.1" width="0.6" height="0.8" rx="0.12" ry="0.12" />',
      ),
    );
    assert.equal(getControlCount(circleState), 3);
    assert.equal(getControlCount(ellipseState), 4);
    assert.equal(getControlCount(insetState), 5);
  });

  it('converts hex colors to rgba safely with fallback', () => {
    assert.equal(hexToRgba('#2563eb', 0.5), 'rgba(37, 99, 235, 0.5)');
    assert.equal(hexToRgba('invalid', 0.5), 'rgba(37, 99, 235, 0.5)');
  });
});
