import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBlueprintSvg,
  centerFootprint,
  computeStacks,
  DEFAULT_DIAMETER,
  generateShapePlan,
  is3dMode,
  isShapeMode,
  isThicknessMode,
  MAX_SIZE,
  MIN_SIZE,
  STACK_SIZE,
  stackUnit,
  totalLayersFor,
  viewLayerLabel,
} from '../src/apps/minecraft-circle-generator/voxel.ts';

function assertSymmetric4Way(grid: boolean[][], label: string): void {
  const h = grid.length;
  const w = grid[0].length;
  for (let z = 0; z < h; z++) {
    for (let x = 0; x < w; x++) {
      assert.equal(
        grid[z][x],
        grid[z][w - 1 - x],
        `${label}: horizontal symmetry failed at (${x}, ${z})`,
      );
      assert.equal(
        grid[z][x],
        grid[h - 1 - z][x],
        `${label}: vertical symmetry failed at (${x}, ${z})`,
      );
    }
  }
}

test('helpers validate shape modes, thickness modes, and stack math', () => {
  assert.equal(isShapeMode('circle'), true);
  assert.equal(isShapeMode('disc'), true);
  assert.equal(isShapeMode('ellipse'), true);
  assert.equal(isShapeMode('dome'), true);
  assert.equal(isShapeMode('sphere'), true);
  assert.equal(isShapeMode('cube'), false);

  assert.equal(isThicknessMode('thin'), true);
  assert.equal(isThicknessMode('thick'), true);
  assert.equal(isThicknessMode('filled'), true);
  assert.equal(isThicknessMode('hollow'), false);

  assert.equal(is3dMode('dome'), true);
  assert.equal(is3dMode('sphere'), true);
  assert.equal(is3dMode('circle'), false);

  assert.deepEqual(computeStacks(0), { total: 0, stacks: 0, remainder: 0 });
  assert.deepEqual(computeStacks(48), { total: 48, stacks: 0, remainder: 48 });
  assert.deepEqual(computeStacks(64), { total: 64, stacks: 1, remainder: 0 });
  assert.deepEqual(computeStacks(369), { total: 369, stacks: 5, remainder: 49 });
  assert.deepEqual(computeStacks(-10), { total: 0, stacks: 0, remainder: 0 });
  assert.equal(STACK_SIZE, 64);

  assert.equal(totalLayersFor('circle', 17), 1);
  assert.equal(totalLayersFor('dome', 17), 9);
  assert.equal(totalLayersFor('dome', 16), 8);
  assert.equal(totalLayersFor('sphere', 17), 17);
});

test('worked example: diameter 17 circle, thick circle, disc, dome, and sphere', () => {
  assert.equal(DEFAULT_DIAMETER, 17);

  const circleThin = generateShapePlan({
    mode: 'circle',
    thickness: 'thin',
    width: 17,
    height: 17,
  });
  if (!circleThin.ok) assert.fail(circleThin.error);
  assert.equal(circleThin.value.totalBlocks, 48);
  assert.deepEqual(circleThin.value.totalStacks, { total: 48, stacks: 0, remainder: 48 });
  assert.equal(circleThin.value.totalLayers, 1);
  assert.equal(circleThin.value.slice.centerX, 8);
  assert.equal(circleThin.value.slice.centerZ, 8);
  assert.equal(circleThin.value.slice.ghost, null);
  assertSymmetric4Way(circleThin.value.slice.cells, 'circle17-thin');

  const circleThick = generateShapePlan({
    mode: 'circle',
    thickness: 'thick',
    width: 17,
    height: 17,
  });
  if (!circleThick.ok) assert.fail(circleThick.error);
  assert.equal(circleThick.value.totalBlocks, 64);
  assert.deepEqual(circleThick.value.totalStacks, { total: 64, stacks: 1, remainder: 0 });
  assertSymmetric4Way(circleThick.value.slice.cells, 'circle17-thick');

  const disc = generateShapePlan({
    mode: 'disc',
    thickness: 'thin', // forced to filled for disc mode
    width: 17,
    height: 17,
  });
  if (!disc.ok) assert.fail(disc.error);
  assert.equal(disc.value.thickness, 'filled');
  assert.equal(disc.value.totalBlocks, 225);
  assert.deepEqual(disc.value.totalStacks, { total: 225, stacks: 3, remainder: 33 });
  assertSymmetric4Way(disc.value.slice.cells, 'disc17');

  const dome = generateShapePlan({
    mode: 'dome',
    thickness: 'thin',
    width: 17,
    height: 17,
    layerY: 1,
  });
  if (!dome.ok) assert.fail(dome.error);
  assert.equal(dome.value.totalLayers, 9);
  assert.equal(dome.value.totalBlocks, 369);
  assert.deepEqual(dome.value.totalStacks, { total: 369, stacks: 5, remainder: 49 });
  assert.equal(dome.value.layers[0].blocks, 48);
  assert.equal(dome.value.layers[8].blocks, 25);
  // Base of hollow dome is an open ring, not filled at center.
  assert.equal(dome.value.slice.cells[8][8], false);

  const domeCap = generateShapePlan({
    mode: 'dome',
    thickness: 'thin',
    width: 17,
    height: 17,
    layerY: 9,
  });
  if (!domeCap.ok) assert.fail(domeCap.error);
  // Top cap is watertight (center block is filled).
  assert.equal(domeCap.value.slice.cells[8][8], true);
  assert.ok(domeCap.value.slice.ghost !== null);

  const sphere = generateShapePlan({
    mode: 'sphere',
    thickness: 'thin',
    width: 17,
    height: 17,
    layerY: 9,
  });
  if (!sphere.ok) assert.fail(sphere.error);
  assert.equal(sphere.value.totalLayers, 17);
  assert.equal(sphere.value.totalBlocks, 690);
  assert.deepEqual(sphere.value.totalStacks, { total: 690, stacks: 10, remainder: 50 });
  // Exact 3D identity: 2 * hemisphere - equator === full sphere.
  assert.equal(2 * dome.value.totalBlocks - dome.value.layers[0].blocks, sphere.value.totalBlocks);
  assert.equal(sphere.value.slice.blockCount, 48);
});

test('classic small odd and even circles match standard Minecraft patterns', () => {
  const c4 = generateShapePlan({ mode: 'circle', thickness: 'thin', width: 4, height: 4 });
  if (!c4.ok) assert.fail(c4.error);
  assert.equal(c4.value.totalBlocks, 8);
  assert.equal(c4.value.slice.centerX, 1.5);
  assert.equal(c4.value.slice.centerZ, 1.5);
  assertSymmetric4Way(c4.value.slice.cells, 'circle4');

  const c5 = generateShapePlan({ mode: 'circle', thickness: 'thin', width: 5, height: 5 });
  if (!c5.ok) assert.fail(c5.error);
  assert.equal(c5.value.totalBlocks, 12);
  assertSymmetric4Way(c5.value.slice.cells, 'circle5');

  const c7 = generateShapePlan({ mode: 'circle', thickness: 'thin', width: 7, height: 7 });
  if (!c7.ok) assert.fail(c7.error);
  assert.equal(c7.value.totalBlocks, 16);
  assertSymmetric4Way(c7.value.slice.cells, 'circle7');
});

test('ellipse supports independent width and height with symmetry', () => {
  const ellipse = generateShapePlan({
    mode: 'ellipse',
    thickness: 'thin',
    width: 21,
    height: 13,
  });
  if (!ellipse.ok) assert.fail(ellipse.error);
  assert.equal(ellipse.value.width, 21);
  assert.equal(ellipse.value.height, 13);
  assert.equal(ellipse.value.slice.cells.length, 13);
  assert.equal(ellipse.value.slice.cells[0].length, 21);
  assert.equal(ellipse.value.totalBlocks, 48);
  assertSymmetric4Way(ellipse.value.slice.cells, 'ellipse21x13');
});

test('dome layer ghost matches previous layer grid and cumulative totals reconcile', () => {
  const y1 = generateShapePlan({
    mode: 'dome',
    thickness: 'thick',
    width: 12,
    height: 12,
    layerY: 1,
  });
  if (!y1.ok) assert.fail(y1.error);
  assert.equal(y1.value.totalLayers, 6);
  assert.equal(y1.value.slice.ghost, null);

  const y2 = generateShapePlan({
    mode: 'dome',
    thickness: 'thick',
    width: 12,
    height: 12,
    layerY: 2,
  });
  if (!y2.ok) assert.fail(y2.error);
  assert.deepEqual(y2.value.slice.ghost, y1.value.slice.cells);

  let running = 0;
  for (const layer of y2.value.layers) {
    running += layer.blocks;
    assert.equal(layer.cumulativeBlocks, running);
    assert.equal(layer.stacks * 64 + layer.remainder, layer.blocks);
  }
  assert.equal(running, y2.value.totalBlocks);
});

test('SVG, ASCII, and CSV exports follow strict safety and format rules', () => {
  const res = generateShapePlan({
    mode: 'dome',
    thickness: 'thin',
    width: 11,
    height: 11,
    layerY: 3,
  });
  if (!res.ok) assert.fail(res.error);
  const svg = buildBlueprintSvg(res.value, {
    showGrid: true,
    showCenter: true,
    showQuadrants: true,
    showGhost: true,
    ariaLabel: 'Test <Dome> & "Plan"',
  });

  assert.match(svg, /^<svg /);
  assert.match(svg, /<\/svg>$/);
  assert.equal(svg.includes('<title'), false);
  assert.equal(/\sdir=/.test(svg), false);
  assert.equal(svg.includes('style="direction:ltr"'), true);
  assert.equal(svg.includes('&lt;Dome&gt; &amp; &quot;Plan&quot;'), true);

  const asciiLines = res.value.ascii.split('\n');
  assert.equal(asciiLines.length, 1 + 11);
  assert.match(asciiLines[0], /^# dome \(thin\) 11x11 \| Y=3\/6 \| blocks=\d+$/);

  const csvLines = res.value.csv.split('\n');
  assert.equal(csvLines[0], 'Y,Blocks,CumulativeBlocks,Stacks,Remainder,SpanX,SpanZ');
  assert.equal(csvLines.length, 1 + 6);
});

test('boundary sizes 3 and 65 succeed cleanly', () => {
  const minPlan = generateShapePlan({
    mode: 'circle',
    thickness: 'thin',
    width: MIN_SIZE,
    height: MIN_SIZE,
  });
  if (!minPlan.ok) assert.fail(minPlan.error);
  assert.equal(minPlan.value.width, 3);
  assert.ok(minPlan.value.totalBlocks > 0);

  const maxPlan = generateShapePlan({
    mode: 'circle',
    thickness: 'thin',
    width: MAX_SIZE,
    height: MAX_SIZE,
  });
  if (!maxPlan.ok) assert.fail(maxPlan.error);
  assert.equal(maxPlan.value.width, 65);
  assertSymmetric4Way(maxPlan.value.slice.cells, 'circle65');
});

test('invalid dimensions and layers return discriminated errors', () => {
  const nonInt = generateShapePlan({
    mode: 'circle',
    thickness: 'thin',
    width: 10.5,
    height: 10.5,
  });
  assert.equal(nonInt.ok, false);
  if (!nonInt.ok) assert.equal(nonInt.error, 'invalidSize');

  const nanSize = generateShapePlan({
    mode: 'ellipse',
    thickness: 'thin',
    width: 10,
    height: Number.NaN,
  });
  assert.equal(nanSize.ok, false);
  if (!nanSize.ok) assert.equal(nanSize.error, 'invalidSize');

  const tooSmall = generateShapePlan({
    mode: 'circle',
    thickness: 'thin',
    width: 2,
    height: 2,
  });
  assert.equal(tooSmall.ok, false);
  if (!tooSmall.ok) assert.equal(tooSmall.error, 'sizeOutOfBounds');

  const tooBig = generateShapePlan({
    mode: 'ellipse',
    thickness: 'thin',
    width: 66,
    height: 12,
  });
  assert.equal(tooBig.ok, false);
  if (!tooBig.ok) assert.equal(tooBig.error, 'sizeOutOfBounds');

  const badLayerZero = generateShapePlan({
    mode: 'dome',
    thickness: 'thin',
    width: 17,
    height: 17,
    layerY: 0,
  });
  assert.equal(badLayerZero.ok, false);
  if (!badLayerZero.ok) assert.equal(badLayerZero.error, 'layerOutOfBounds');

  const badLayerHigh = generateShapePlan({
    mode: 'dome',
    thickness: 'thin',
    width: 17,
    height: 17,
    layerY: 10,
  });
  assert.equal(badLayerHigh.ok, false);
  if (!badLayerHigh.ok) assert.equal(badLayerHigh.error, 'layerOutOfBounds');
});

test('center footprint follows each axis, so a mixed-parity ellipse is not called odd', () => {
  assert.deepEqual(centerFootprint(17, 17), { x: 1, z: 1 });
  assert.deepEqual(centerFootprint(MIN_SIZE, MAX_SIZE - 1), { x: 1, z: 2 });
  assert.deepEqual(centerFootprint(16, 13), { x: 2, z: 1 });

  const plan = generateShapePlan({ mode: 'ellipse', thickness: 'filled', width: 7, height: 6 });
  if (!plan.ok) assert.fail(plan.error);
  assert.equal(plan.value.slice.centerX, 3);
  assert.equal(plan.value.slice.centerZ, 2.5);
});

test('CSV export uses the requested delimiter and stays comma-separated by default', () => {
  const comma = generateShapePlan({ mode: 'dome', thickness: 'thin', width: 17, height: 17 });
  if (!comma.ok) assert.fail(comma.error);
  assert.equal(comma.value.csv.split('\n')[0], 'Y,Blocks,CumulativeBlocks,Stacks,Remainder,SpanX,SpanZ');

  const semi = generateShapePlan({
    mode: 'dome',
    thickness: 'thin',
    width: 17,
    height: 17,
    csvDelimiter: ';',
  });
  if (!semi.ok) assert.fail(semi.error);
  const lines = semi.value.csv.split('\n');
  assert.equal(lines[0], 'Y;Blocks;CumulativeBlocks;Stacks;Remainder;SpanX;SpanZ');
  assert.equal(lines[1], '1;48;48;0;48;17;17');
  assert.equal(lines.length, 1 + 9);
});

test('worked example: diameter 17 circle has a centered 5-block flat edge on every side', () => {
  const plan = generateShapePlan({ mode: 'circle', thickness: 'thin', width: 17, height: 17 });
  if (!plan.ok) assert.fail(plan.error);
  const { cells } = plan.value.slice;
  const edge = '......#####......';
  const draw = (line: boolean[]) => line.map((on) => (on ? '#' : '.')).join('');
  assert.equal(draw(cells[0]), edge);
  assert.equal(draw(cells[16]), edge);
  assert.equal(draw(cells.map((row) => row[0])), edge);
  assert.equal(draw(cells.map((row) => row[16])), edge);
});

test('stack noun follows the plural rule of the page locale', () => {
  const unit = (code: string, n: number) => stackUnit(code, n, 'one', 'many');
  assert.deepEqual(
    [0, 1, 2].map((n) => unit('en', n)),
    ['many', 'one', 'many'],
  );
  assert.deepEqual(
    [0, 1, 2].map((n) => unit('fr', n)),
    ['one', 'one', 'many'],
  );
  for (const n of [0, 1, 2, 64]) assert.equal(unit('ja', n), 'many', String(n));
});

test('each layer row button has its own accessible name that starts with its visible text', () => {
  const first = viewLayerLabel('View', 'Layer (Y)', '1');
  assert.equal(first, 'View: Layer (Y) 1');
  assert.notEqual(first, viewLayerLabel('View', 'Layer (Y)', '2'));
});
