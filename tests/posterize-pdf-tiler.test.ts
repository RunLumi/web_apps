import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cmToIn,
  computeCropMarks,
  computeTilePlan,
  createDefaultConfig,
  createDemoSourceInfo,
  DEMO_POSTER_HEIGHT_PT,
  DEMO_POSTER_WIDTH_PT,
  getSheetDimensionsPt,
  inToPt,
  intersectRect,
  ptToCm,
  ptToIn,
  sanitizeOutputBasename,
  sanitizeWinAnsi,
  validateConfig,
  type SourcePageInfo,
} from '../src/apps/posterize-pdf-tiler/tiler.ts';

const approx = (actual: number, expected: number, eps = 0.02, msg?: string) => {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    msg ?? `Expected ${actual} to be within ${eps} of ${expected}`,
  );
};

describe('posterize-pdf-tiler pure geometry engine', () => {
  it('computes exact worked example: default 2x2 grid on US Letter (12x16 in demo poster)', () => {
    const source = createDemoSourceInfo();
    const config = createDefaultConfig();
    const plan = computeTilePlan(source, config);

    assert.equal(source.widthPt, 864);
    assert.equal(source.heightPt, 1152);
    assert.equal(plan.cols, 2);
    assert.equal(plan.rows, 2);
    assert.equal(plan.resolvedOrientation, 'portrait');
    approx(plan.sheetWidthPt, 612);
    approx(plan.sheetHeightPt, 792);
    approx(plan.marginPt, 18); // 0.25 in
    approx(plan.overlapPt, 18); // 0.25 in
    approx(plan.printableWidthPt, 576); // 8.0 in
    approx(plan.printableHeightPt, 756); // 10.5 in
    approx(plan.stepWidthPt, 558); // 7.75 in
    approx(plan.stepHeightPt, 738); // 10.25 in

    // Grid printable span: 2 * 8 - 0.25 = 15.75 in; 2 * 10.5 - 0.25 = 20.75 in
    approx(ptToIn(plan.gridSpanWidthPt), 15.75, 0.001);
    approx(ptToIn(plan.gridSpanHeightPt), 20.75, 0.001);

    // Scale: min(15.75 / 12, 20.75 / 16) = 1.296875 -> 129.6875%
    approx(plan.scaleFactor, 1.296875, 0.0001);
    approx(plan.scalePct, 129.69, 0.01);

    // Assembled artwork size: 15.5625 x 20.75 in (39.53 x 52.71 cm)
    approx(ptToIn(plan.artworkRect.w), 15.5625, 0.001);
    approx(ptToIn(plan.artworkRect.h), 20.75, 0.001);
    approx(ptToCm(plan.artworkRect.w), 39.53, 0.02);
    approx(ptToCm(plan.artworkRect.h), 52.71, 0.02);

    // 4 printed tile sheets + 1 cover index map = 5 PDF pages
    assert.equal(plan.totalGridTiles, 4);
    assert.equal(plan.activeTileCount, 4);
    assert.equal(plan.skippedTileCount, 0);
    assert.equal(plan.totalPdfPages, 5);
    assert.deepEqual(
      plan.tiles.map((t) => `${t.label}:p${t.printPageNumber}`),
      ['R1-C1:p2', 'R1-C2:p3', 'R2-C1:p4', 'R2-C2:p5'],
    );

    // Verify overlap flags on a 2x2 grid
    assert.equal(plan.tiles[0].hasOverlapLeft, false);
    assert.equal(plan.tiles[0].hasOverlapTop, false);
    assert.equal(plan.tiles[0].hasOverlapRight, true);
    assert.equal(plan.tiles[0].hasOverlapBottom, true);

    assert.equal(plan.tiles[3].hasOverlapLeft, true);
    assert.equal(plan.tiles[3].hasOverlapTop, true);
    assert.equal(plan.tiles[3].hasOverlapRight, false);
    assert.equal(plan.tiles[3].hasOverlapBottom, false);
  });

  it('auto-selects landscape in scale 200% mode to save a full sheet (15 vs 16)', () => {
    const source = createDemoSourceInfo();
    const config = {
      ...createDefaultConfig(),
      sizingMode: 'scale' as const,
      scalePct: 200,
      orientation: 'auto' as const,
    };
    const plan = computeTilePlan(source, config);

    // Portrait needs 4x4=16 sheets; Landscape needs 3x5=15 sheets!
    assert.equal(plan.resolvedOrientation, 'landscape');
    assert.equal(plan.cols, 3);
    assert.equal(plan.rows, 5);
    assert.equal(plan.activeTileCount, 15);
    approx(ptToIn(plan.artworkRect.w), 24.0, 0.001);
    approx(ptToIn(plan.artworkRect.h), 32.0, 0.001);

    const portraitPlan = computeTilePlan(source, { ...config, orientation: 'portrait' });
    assert.equal(portraitPlan.cols, 4);
    assert.equal(portraitPlan.rows, 4);
    assert.equal(portraitPlan.activeTileCount, 16);
  });

  it('solves target physical width 23 in to exact 3x3 portrait grid (9 sheets)', () => {
    const source = createDemoSourceInfo();
    const config = {
      ...createDefaultConfig(),
      sizingMode: 'width' as const,
      targetWidthIn: 23,
      orientation: 'auto' as const,
      includeCoverMap: false,
    };
    const plan = computeTilePlan(source, config);

    assert.equal(plan.resolvedOrientation, 'portrait');
    assert.equal(plan.cols, 3);
    assert.equal(plan.rows, 3);
    assert.equal(plan.activeTileCount, 9);
    assert.equal(plan.totalPdfPages, 9); // no cover map
    approx(plan.scalePct, 191.67, 0.02);
    approx(ptToIn(plan.artworkRect.w), 23.0, 0.001);
    approx(ptToIn(plan.artworkRect.h), 30.67, 0.02);
    assert.equal(plan.tiles[0].printPageNumber, 1);
    assert.equal(plan.tiles[8].printPageNumber, 9);
  });

  it('handles cm-to-inch target width conversion cleanly (90 cm)', () => {
    const source = createDemoSourceInfo();
    const widthIn = cmToIn(90);
    const plan = computeTilePlan(source, {
      ...createDefaultConfig(),
      sizingMode: 'width',
      targetWidthIn: widthIn,
      displayUnit: 'cm',
    });
    approx(ptToCm(plan.artworkRect.w), 90.0, 0.05);
    assert.ok(plan.activeTileCount > 9);
  });

  it('skips blank outer margin tiles accurately for wide panoramic artwork on tall grid', () => {
    const banner: SourcePageInfo = {
      filename: 'wide-banner.pdf',
      pageCount: 1,
      selectedPage: 1,
      widthPt: inToPt(16),
      heightPt: inToPt(9),
      isDemo: false,
    };
    const config = {
      ...createDefaultConfig(),
      sizingMode: 'grid' as const,
      cols: 3,
      rows: 4,
      orientation: 'portrait' as const,
      skipBlankTiles: true,
    };
    const plan = computeTilePlan(banner, config);

    // Rows 1 and 4 are empty outer margins (6 blank tiles skipped, 6 active)
    assert.equal(plan.totalGridTiles, 12);
    assert.equal(plan.skippedTileCount, 6);
    assert.equal(plan.activeTileCount, 6);
    assert.equal(plan.totalPdfPages, 7); // cover + 6 active tiles
    assert.ok(plan.warnings.some((w) => w.code === 'blank_tiles_skipped' && w.count === 6));

    // When skipBlankTiles is disabled, all 12 sheets print
    const keepAll = computeTilePlan(banner, { ...config, skipBlankTiles: false });
    assert.equal(keepAll.skippedTileCount, 0);
    assert.equal(keepAll.activeTileCount, 12);
    assert.equal(keepAll.totalPdfPages, 13);
  });

  it('supports zero overlap and zero margin with borderless inward crop ticks', () => {
    const source = createDemoSourceInfo();
    const config = {
      ...createDefaultConfig(),
      marginIn: 0,
      overlapIn: 0,
      showCutMarks: true,
    };
    const plan = computeTilePlan(source, config);

    approx(plan.marginPt, 0);
    approx(plan.overlapPt, 0);
    approx(plan.gridSpanWidthPt, 2 * 612);
    approx(plan.gridSpanHeightPt, 2 * 792);
    assert.ok(plan.warnings.some((w) => w.code === 'zero_overlap'));
    assert.ok(plan.warnings.some((w) => w.code === 'tiny_margin_cut_marks'));

    const marks = computeCropMarks(612, 792, 0);
    assert.equal(marks.length, 8);
    // All borderless ticks stay inside sheet bounds
    for (const m of marks) {
      assert.ok(m.x1 >= 0 && m.x1 <= 612 && m.x2 >= 0 && m.x2 <= 612);
      assert.ok(m.y1 >= 0 && m.y1 <= 792 && m.y2 >= 0 && m.y2 <= 792);
    }
  });

  it('keeps adjacent tile artwork coordinates seamlessly aligned across overlap seams', () => {
    const source = createDemoSourceInfo();
    const plan = computeTilePlan(source, createDefaultConfig());
    const t00 = plan.tiles[0]; // R1-C1
    const t01 = plan.tiles[1]; // R1-C2

    // R1-C2 starts at R1-C1's right edge minus overlapPt
    approx(t01.spanRect.x, t00.spanRect.x + t00.spanRect.w - plan.overlapPt, 0.001);
    // Same artwork point appears shifted left on R1-C2 by exactly stepWidthPt
    approx(
      t00.fullArtworkOnSheet.x - t01.fullArtworkOnSheet.x,
      plan.stepWidthPt,
      0.001,
    );
    // Same vertical alignment across the same row
    approx(t00.fullArtworkOnSheet.y, t01.fullArtworkOnSheet.y, 0.001);

    const t10 = plan.tiles[2]; // R2-C1
    approx(
      t00.fullArtworkOnSheet.y - t10.fullArtworkOnSheet.y,
      plan.stepHeightPt,
      0.001,
    );
  });

  it('returns correct dimensions for all 4 paper presets and orientations', () => {
    assert.deepEqual(getSheetDimensionsPt('letter', 'portrait'), { widthPt: 612, heightPt: 792 });
    assert.deepEqual(getSheetDimensionsPt('letter', 'landscape'), { widthPt: 792, heightPt: 612 });
    assert.deepEqual(getSheetDimensionsPt('a4', 'portrait'), { widthPt: 595.28, heightPt: 841.89 });
    assert.deepEqual(getSheetDimensionsPt('tabloid', 'landscape'), { widthPt: 1224, heightPt: 792 });
    assert.deepEqual(getSheetDimensionsPt('a3', 'portrait'), { widthPt: 841.89, heightPt: 1190.55 });
  });

  it('emits clear validation errors for out-of-bounds configs and invalid source pages', () => {
    const source = createDemoSourceInfo();
    const base = createDefaultConfig();

    assert.equal(validateConfig(base, source).length, 0);

    assert.ok(
      validateConfig({ ...base, sizingMode: 'grid', cols: 7 }, source).some(
        (i) => i.code === 'grid_range',
      ),
    );
    assert.ok(
      validateConfig({ ...base, sizingMode: 'grid', rows: 0 }, source).some(
        (i) => i.code === 'grid_range',
      ),
    );
    assert.ok(
      validateConfig({ ...base, sizingMode: 'scale', scalePct: 99 }, source).some(
        (i) => i.code === 'scale_range',
      ),
    );
    assert.ok(
      validateConfig({ ...base, sizingMode: 'scale', scalePct: 501 }, source).some(
        (i) => i.code === 'scale_range',
      ),
    );
    assert.ok(
      validateConfig({ ...base, sizingMode: 'width', targetWidthIn: 2 }, source).some(
        (i) => i.code === 'target_width_range',
      ),
    );
    assert.ok(
      validateConfig({ ...base, sizingMode: 'width', targetWidthIn: 150 }, source).some(
        (i) => i.code === 'target_width_range',
      ),
    );
    assert.ok(
      validateConfig({ ...base, marginIn: 1.2 }, source).some((i) => i.code === 'margin_range'),
    );
    assert.ok(
      validateConfig({ ...base, overlapIn: -0.1 }, source).some((i) => i.code === 'overlap_range'),
    );
    assert.ok(
      validateConfig(base, { ...source, selectedPage: 2 }).some(
        (i) => i.code === 'source_page_range',
      ),
    );
    assert.ok(
      validateConfig(base, { ...source, widthPt: 0 }).some(
        (i) => i.code === 'invalid_source_size',
      ),
    );
  });

  it('handles intersectRect, sanitizeWinAnsi, and sanitizeOutputBasename helpers cleanly', () => {
    assert.equal(
      intersectRect({ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 0, w: 10, h: 10 }),
      null,
    );
    assert.deepEqual(
      intersectRect({ x: 0, y: 0, w: 100, h: 80 }, { x: 60, y: 20, w: 80, h: 80 }),
      { x: 60, y: 20, w: 40, h: 60 },
    );
    assert.equal(sanitizeWinAnsi('12 × 16 — “North”'), '12 x 16 - "North"');
    assert.equal(sanitizeOutputBasename('My Blueprint Poster.pdf', 'poster'), 'My-Blueprint-Poster');
    assert.equal(sanitizeOutputBasename('!!!', 'poster-tiled'), 'poster-tiled');
    assert.equal(DEMO_POSTER_WIDTH_PT, 864);
    assert.equal(DEMO_POSTER_HEIGHT_PT, 1152);
  });
});
