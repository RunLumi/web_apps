import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildCaptionLabel,
  buildOutputFilename,
  computeAspectRatioLabel,
  computeStitchLayout,
  DEFAULT_OPTIONS,
  estimateMimeExtension,
  formatMegapixels,
  isAcceptedImageMime,
  isValidHexColor,
  moveItem,
  nextRotation,
  removeItemById,
  resolveBackgroundColor,
  reverseItems,
  rotateDimensions,
  sampleSlidesToItems,
  stripFileExtension,
  validateStitchOptions,
  type StitchItem,
  type StitchOptions,
} from '../src/apps/image-stitcher-combiner/stitcher.ts';

describe('image-stitcher-combiner geometry and helpers', () => {
  it('computes the exact worked example for Sample Trio in vertical match-width mode', () => {
    const trio = sampleSlidesToItems();
    const layout = computeStitchLayout(trio, DEFAULT_OPTIONS);

    assert.equal(trio.length, 3);
    assert.equal(layout.rawWidth, 948);
    assert.equal(layout.rawHeight, 2495);
    assert.equal(layout.width, 948);
    assert.equal(layout.height, 2495);
    assert.equal(layout.wasCapped, false);
    assert.equal(layout.scaleFactor, 1);
    assert.equal(layout.megapixels, 2.37);
    assert.equal(layout.rows, 3);
    assert.equal(layout.cols, 1);
    assert.equal(layout.tiles.length, 3);

    // Tile 1: 800x600 scaled to width 900 -> 900x675 at (24, 24)
    assert.equal(layout.tiles[0].x, 24);
    assert.equal(layout.tiles[0].y, 24);
    assert.equal(layout.tiles[0].width, 900);
    assert.equal(layout.tiles[0].height, 675);

    // Tile 2: 600x800 scaled to width 900 -> 900x1200 at (24, 24 + 675 + 16 = 715)
    assert.equal(layout.tiles[1].x, 24);
    assert.equal(layout.tiles[1].y, 715);
    assert.equal(layout.tiles[1].width, 900);
    assert.equal(layout.tiles[1].height, 1200);

    // Tile 3: 900x540 stays 900x540 at (24, 715 + 1200 + 16 = 1931)
    assert.equal(layout.tiles[2].x, 24);
    assert.equal(layout.tiles[2].y, 1931);
    assert.equal(layout.tiles[2].width, 900);
    assert.equal(layout.tiles[2].height, 540);
  });

  it('computes horizontal match-height layout accurately', () => {
    const trio = sampleSlidesToItems();
    const opts: StitchOptions = {
      ...DEFAULT_OPTIONS,
      mode: 'horizontal',
      sizing: 'match-height',
    };
    const layout = computeStitchLayout(trio, opts);

    // Max height = 800 -> widths: 1067, 600, 1333
    assert.equal(layout.rows, 1);
    assert.equal(layout.cols, 3);
    assert.equal(layout.width, 3080);
    assert.equal(layout.height, 848);
    assert.equal(layout.megapixels, 2.61);
    assert.equal(layout.tiles[0].width, 1067);
    assert.equal(layout.tiles[1].width, 600);
    assert.equal(layout.tiles[2].width, 1333);
    assert.equal(layout.tiles[0].height, 800);
    assert.equal(layout.tiles[1].height, 800);
    assert.equal(layout.tiles[2].height, 800);
  });

  it('computes grid layout with configurable columns and cross-axis alignment', () => {
    const items: StitchItem[] = [
      { id: 'a', name: 'a.png', width: 400, height: 200, rotation: 0 },
      { id: 'b', name: 'b.png', width: 200, height: 400, rotation: 0 },
      { id: 'c', name: 'c.png', width: 300, height: 300, rotation: 0 },
    ];
    const layout = computeStitchLayout(items, {
      ...DEFAULT_OPTIONS,
      mode: 'grid',
      columns: 2,
      sizing: 'original',
      align: 'center',
      gap: 10,
      padding: 20,
      radius: 0,
    });

    assert.equal(layout.cols, 2);
    assert.equal(layout.rows, 2);
    // Col 0 max width: max(400, 300) = 400; Col 1 max width: 200
    // Row 0 max height: max(200, 400) = 400; Row 1 max height: 300
    assert.equal(layout.width, 20 + 400 + 10 + 200 + 20);
    assert.equal(layout.height, 20 + 400 + 10 + 300 + 20);
    // Tile 0 (400x200) vertically centered in row 0 (height 400)
    assert.equal(layout.tiles[0].x, 20);
    assert.equal(layout.tiles[0].y, 20 + 100);
    // Tile 2 (300x300) horizontally centered in col 0 (width 400)
    assert.equal(layout.tiles[2].x, 20 + 50);
    assert.equal(layout.tiles[2].y, 20 + 400 + 10);
  });

  it('supports fit-largest and fit-smallest sizing strategies', () => {
    const items: StitchItem[] = [
      { id: 'a', name: 'wide.png', width: 1000, height: 500, rotation: 0 },
      { id: 'b', name: 'small.png', width: 500, height: 250, rotation: 0 },
    ];

    const largest = computeStitchLayout(items, {
      ...DEFAULT_OPTIONS,
      sizing: 'fit-largest',
      gap: 0,
      padding: 0,
    });
    assert.equal(largest.tiles[0].width, 1000);
    assert.equal(largest.tiles[0].height, 500);
    assert.equal(largest.tiles[1].width, 1000);
    assert.equal(largest.tiles[1].height, 500);

    const smallest = computeStitchLayout(items, {
      ...DEFAULT_OPTIONS,
      sizing: 'fit-smallest',
      gap: 0,
      padding: 0,
    });
    assert.equal(smallest.tiles[0].width, 500);
    assert.equal(smallest.tiles[0].height, 250);
    assert.equal(smallest.tiles[1].width, 500);
    assert.equal(smallest.tiles[1].height, 250);
  });

  it('aligns tiles to start, center, and end on cross axis', () => {
    const items: StitchItem[] = [
      { id: 'wide', name: 'w.png', width: 400, height: 200, rotation: 0 },
      { id: 'narrow', name: 'n.png', width: 200, height: 200, rotation: 0 },
    ];

    const start = computeStitchLayout(items, {
      ...DEFAULT_OPTIONS,
      mode: 'vertical',
      sizing: 'original',
      align: 'start',
      padding: 10,
      gap: 0,
    });
    const center = computeStitchLayout(items, {
      ...DEFAULT_OPTIONS,
      mode: 'vertical',
      sizing: 'original',
      align: 'center',
      padding: 10,
      gap: 0,
    });
    const end = computeStitchLayout(items, {
      ...DEFAULT_OPTIONS,
      mode: 'vertical',
      sizing: 'original',
      align: 'end',
      padding: 10,
      gap: 0,
    });

    assert.equal(start.tiles[1].x, 10);
    assert.equal(center.tiles[1].x, 110);
    assert.equal(end.tiles[1].x, 210);
  });

  it('swaps dimensions on 90/270 degree rotations and cycles rotation cleanly', () => {
    assert.deepEqual(rotateDimensions(800, 400, 0), { width: 800, height: 400 });
    assert.deepEqual(rotateDimensions(800, 400, 90), { width: 400, height: 800 });
    assert.deepEqual(rotateDimensions(800, 400, 180), { width: 800, height: 400 });
    assert.deepEqual(rotateDimensions(800, 400, 270), { width: 400, height: 800 });
    assert.equal(nextRotation(0), 90);
    assert.equal(nextRotation(90), 180);
    assert.equal(nextRotation(180), 270);
    assert.equal(nextRotation(270), 0);

    const layout = computeStitchLayout(
      [{ id: 'r', name: 'r.png', width: 800, height: 400, rotation: 90 }],
      { ...DEFAULT_OPTIONS, padding: 0, gap: 0, sizing: 'original' },
    );
    assert.equal(layout.width, 400);
    assert.equal(layout.height, 800);
  });

  it('caps output dimensions proportionally when exceeding maxDimension', () => {
    const huge: StitchItem[] = [
      { id: '1', name: 'one.png', width: 4000, height: 3000, rotation: 0 },
      { id: '2', name: 'two.png', width: 4000, height: 3000, rotation: 0 },
    ];
    const layout = computeStitchLayout(huge, {
      ...DEFAULT_OPTIONS,
      mode: 'vertical',
      sizing: 'original',
      gap: 0,
      padding: 0,
      maxDimension: 4096,
    });

    assert.equal(layout.rawWidth, 4000);
    assert.equal(layout.rawHeight, 6000);
    assert.equal(layout.wasCapped, true);
    assert.equal(layout.height, 4096);
    assert.equal(layout.width, Math.round(4000 * (4096 / 6000)));
    assert.ok(layout.scaleFactor < 1);
  });

  it('reserves caption space below tiles and generates divider lines inside gaps', () => {
    const layout = computeStitchLayout(sampleSlidesToItems(), {
      ...DEFAULT_OPTIONS,
      captionPosition: 'below',
      captionShowIndex: true,
      captionShowFilename: true,
      captionFontSize: 20,
      dividerEnabled: true,
      dividerWidth: 2,
      gap: 20,
      padding: 10,
    });

    assert.equal(layout.dividers.length, 2);
    assert.equal(layout.tiles[0].captionHeight, 38);
    // First divider y sits centered in the gap after tile 0 image + caption
    assert.equal(layout.dividers[0].y1, 10 + 675 + 38 + 10);
    assert.equal(layout.dividers[0].x1, 10);
    assert.equal(layout.dividers[0].x2, layout.width - 10);
  });

  it('handles empty item lists safely', () => {
    const layout = computeStitchLayout([], DEFAULT_OPTIONS);
    assert.equal(layout.width, 0);
    assert.equal(layout.height, 0);
    assert.equal(layout.megapixels, 0);
    assert.equal(layout.aspectRatioLabel, '—');
    assert.deepEqual(layout.tiles, []);
    assert.deepEqual(layout.dividers, []);
  });

  it('reorders, reverses, and removes items immutably', () => {
    const list = [{ id: '1' }, { id: '2' }, { id: '3' }];
    assert.deepEqual(
      moveItem(list, 0, 1).map((x) => x.id),
      ['2', '1', '3'],
    );
    assert.deepEqual(
      moveItem(list, 0, -1).map((x) => x.id),
      ['1', '2', '3'],
    );
    assert.deepEqual(
      reverseItems(list).map((x) => x.id),
      ['3', '2', '1'],
    );
    assert.deepEqual(
      removeItemById(list, '2').map((x) => x.id),
      ['1', '3'],
    );
    assert.equal(list.length, 3);
  });

  it('validates options and catches out-of-range inputs', () => {
    assert.deepEqual(validateStitchOptions(DEFAULT_OPTIONS), []);
    const errors = validateStitchOptions({
      ...DEFAULT_OPTIONS,
      columns: 9,
      gap: -5,
      padding: 200,
      radius: 100,
      dividerEnabled: true,
      dividerColor: 'not-a-hex',
      dividerWidth: 0,
      backgroundPreset: 'custom',
      backgroundColor: '#123',
      captionFontSize: 4,
      maxDimension: 100,
    });
    assert.equal(errors.length, 9);
    assert.ok(errors.includes('errorColumnsRange'));
    assert.ok(errors.includes('errorGapRange'));
    assert.ok(errors.includes('errorPaddingRange'));
    assert.ok(errors.includes('errorRadiusRange'));
    assert.ok(errors.includes('errorDividerColor'));
    assert.ok(errors.includes('errorDividerWidthRange'));
    assert.ok(errors.includes('errorBackgroundColor'));
    assert.ok(errors.includes('errorCaptionSizeRange'));
    assert.ok(errors.includes('errorMaxDimensionRange'));
  });

  it('resolves backgrounds, validates mime/colors, and formats labels and filenames', () => {
    assert.equal(resolveBackgroundColor('transparent', '#000000', 'image/png'), null);
    assert.equal(resolveBackgroundColor('transparent', '#000000', 'image/webp'), null);
    assert.equal(resolveBackgroundColor('transparent', '#000000', 'image/jpeg'), '#ffffff');
    assert.equal(resolveBackgroundColor('white', '#000000', 'image/png'), '#ffffff');
    assert.equal(resolveBackgroundColor('dark', '#000000', 'image/png'), '#0f172a');
    assert.equal(resolveBackgroundColor('custom', '#336699', 'image/png'), '#336699');

    assert.equal(isValidHexColor('#a1B2c3'), true);
    assert.equal(isValidHexColor('#12345'), false);
    assert.equal(isAcceptedImageMime('image/webp'), true);
    assert.equal(isAcceptedImageMime('image/svg+xml'), false);

    assert.equal(stripFileExtension('vacation.photo.png'), 'vacation.photo');
    assert.equal(stripFileExtension('noext'), 'noext');
    assert.equal(buildCaptionLabel('aurora-ridge.png', 0, true, true), '#1 · aurora-ridge');
    assert.equal(buildCaptionLabel('aurora-ridge.png', 2, true, false), '#3');
    assert.equal(buildCaptionLabel('aurora-ridge.png', 2, false, true), 'aurora-ridge');
    assert.equal(buildCaptionLabel('aurora-ridge.png', 2, false, false), '');

    assert.equal(computeAspectRatioLabel(1920, 1080), '16:9');
    assert.equal(computeAspectRatioLabel(800, 600), '4:3');
    assert.equal(formatMegapixels(1920, 1080), 2.07);
    assert.equal(estimateMimeExtension('image/jpeg'), 'jpg');
    assert.equal(
      buildOutputFilename('grid', 4, 'image/webp', 1200, 900),
      'stitched-grid-4x-1200x900.webp',
    );
  });
});
