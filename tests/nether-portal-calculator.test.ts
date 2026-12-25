import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  buildWaypoint,
  comparePortalDistance,
  convertPortalCoords,
  DEFAULT_COMPARE_COORDS,
  DEFAULT_NETHER_COORDS,
  DEFAULT_OVERWORLD_COORDS,
  formatCoords,
  formatTpCommand,
  getNetherYStatus,
  getRecommendedNetherY,
  invalidAxes,
  MAX_XZ,
  MAX_Y,
  MIN_XZ,
  MIN_Y,
} from '../src/apps/nether-portal-calculator/portal.ts';

test('converts default Overworld worked example (800, 64, -400) to Nether (100, 64, -50)', () => {
  const res = convertPortalCoords(DEFAULT_OVERWORLD_COORDS, 'overworld-to-nether');
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.deepEqual(res.value.output, DEFAULT_NETHER_COORDS);
  assert.deepEqual(res.value.overworld, { x: 800, y: 64, z: -400 });
  assert.deepEqual(res.value.nether, { x: 100, y: 64, z: -50 });
  assert.equal(formatCoords(res.value.output), '100, 64, -50');
  assert.equal(res.value.tpCommand, '/tp 100 64 -50');
  assert.equal(res.value.tpOverworldCommand, '/tp 800 64 -400');
  assert.equal(res.value.yStatus, 'safe');
  assert.equal(res.value.recommendedNetherY, 64);
});

test('uses floor() toward negative infinity for negative Overworld coordinates', () => {
  const res = convertPortalCoords({ x: -1, y: 64, z: -9 }, 'overworld-to-nether');
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.deepEqual(res.value.nether, { x: -1, y: 64, z: -2 });
  assert.equal(res.value.tpCommand, '/tp -1 64 -2');

  const edge = convertPortalCoords({ x: -8, y: 70, z: 7 }, 'overworld-to-nether');
  assert.equal(edge.ok, true);
  if (!edge.ok) return;
  assert.deepEqual(edge.value.nether, { x: -1, y: 70, z: 0 });
});

test('converts Nether coordinates (100, 64, -50) back to Overworld (800, 64, -400)', () => {
  const res = convertPortalCoords(DEFAULT_NETHER_COORDS, 'nether-to-overworld');
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.deepEqual(res.value.output, DEFAULT_OVERWORLD_COORDS);
  assert.equal(formatCoords(res.value.output), '800, 64, -400');
  assert.equal(res.value.tpCommand, '/tp 800 64 -400');
  assert.equal(res.value.tpNetherCommand, '/tp 100 64 -50');
});

test('classifies Nether Y-level safety bands and recommends safe Y in 10..120', () => {
  assert.equal(getNetherYStatus(-20), 'belowNether');
  assert.equal(getRecommendedNetherY(-20), 10);

  assert.equal(getNetherYStatus(0), 'lowBedrock');
  assert.equal(getNetherYStatus(9), 'lowBedrock');
  assert.equal(getRecommendedNetherY(5), 10);

  assert.equal(getNetherYStatus(10), 'safe');
  assert.equal(getNetherYStatus(64), 'safe');
  assert.equal(getNetherYStatus(120), 'safe');
  assert.equal(getRecommendedNetherY(64), 64);

  assert.equal(getNetherYStatus(121), 'nearRoof');
  assert.equal(getNetherYStatus(128), 'nearRoof');
  assert.equal(getRecommendedNetherY(125), 120);

  assert.equal(getNetherYStatus(129), 'aboveRoof');
  assert.equal(getNetherYStatus(200), 'aboveRoof');
  assert.equal(getRecommendedNetherY(200), 120);

  const below = convertPortalCoords({ x: 80, y: -10, z: 80 }, 'overworld-to-nether');
  assert.equal(below.ok, true);
  if (below.ok) {
    assert.equal(below.value.yStatus, 'belowNether');
    assert.equal(below.value.recommendedNetherY, 10);
  }

  const above = convertPortalCoords({ x: 80, y: 150, z: 80 }, 'overworld-to-nether');
  assert.equal(above.ok, true);
  if (above.ok) {
    assert.equal(above.value.yStatus, 'aboveRoof');
    assert.equal(above.value.recommendedNetherY, 120);
  }
});

test('computes Euclidean distance and portal-linking conflict accurately', () => {
  // Worked example pair: (800, 64, -400) vs (920, 64, -380)
  const conflictOw = comparePortalDistance(
    DEFAULT_OVERWORLD_COORDS,
    DEFAULT_COMPARE_COORDS,
    'overworld',
  );
  assert.equal(conflictOw.ok, true);
  if (!conflictOw.ok) return;

  assert.ok(Math.abs(conflictOw.value.horizontalDistance - 121.6552506) < 1e-4);
  assert.ok(Math.abs(conflictOw.value.netherDirectDistance - 15.206906) < 1e-4);
  assert.equal(conflictOw.value.netherManhattanDistance, (120 + 20) / 8);
  assert.equal(conflictOw.value.conflict, true);
  assert.equal(conflictOw.value.overworldConflict, true);
  assert.equal(conflictOw.value.netherConflict, true);

  // Farther pair in Overworld: no conflict
  const safeOw = comparePortalDistance(
    { x: 0, y: 64, z: 0 },
    { x: 200, y: 64, z: 0 },
    'overworld',
  );
  assert.equal(safeOw.ok, true);
  if (safeOw.ok) {
    assert.equal(safeOw.value.horizontalDistance, 200);
    assert.equal(safeOw.value.netherDirectDistance, 25);
    assert.equal(safeOw.value.conflict, false);
    assert.equal(safeOw.value.blocksSaved, 175);
  }

  // Exact boundary in Nether (16 blocks = conflict, 17 blocks = clear)
  const boundaryNether = comparePortalDistance(
    { x: 0, y: 64, z: 0 },
    { x: 16, y: 64, z: 0 },
    'nether',
  );
  assert.equal(boundaryNether.ok, true);
  if (boundaryNether.ok) {
    assert.equal(boundaryNether.value.conflict, true);
    assert.equal(boundaryNether.value.overworldEquivalentDistance, 128);
  }

  const outsideNether = comparePortalDistance(
    { x: 0, y: 64, z: 0 },
    { x: 17, y: 64, z: 0 },
    'nether',
  );
  assert.equal(outsideNether.ok, true);
  if (outsideNether.ok) {
    assert.equal(outsideNether.value.conflict, false);
    assert.equal(outsideNether.value.overworldEquivalentDistance, 136);
  }
});

test('formats /tp command and builds hub waypoints cleanly', () => {
  assert.equal(formatTpCommand({ x: 100, y: 64, z: -50 }), '/tp 100 64 -50');

  const wp = buildWaypoint(1, '  Spawn Base  ', { x: 800, y: 64, z: -400 }, 'overworld-to-nether');
  assert.equal(wp.ok, true);
  if (!wp.ok) return;

  assert.equal(wp.value.name, 'Spawn Base');
  assert.deepEqual(wp.value.overworld, { x: 800, y: 64, z: -400 });
  assert.deepEqual(wp.value.nether, { x: 100, y: 64, z: -50 });
  assert.equal(wp.value.tpNetherCommand, '/tp 100 64 -50');
  assert.equal(wp.value.tpOverworldCommand, '/tp 800 64 -400');
});

test('rejects invalid numbers, world border violations, Y bounds, and Nether x8 overflow', () => {
  const nanRes = convertPortalCoords({ x: Number.NaN, y: 64, z: 0 }, 'overworld-to-nether');
  assert.equal(nanRes.ok, false);
  if (!nanRes.ok) assert.equal(nanRes.error, 'invalidNumber');

  const xzHigh = convertPortalCoords({ x: MAX_XZ + 1, y: 64, z: 0 }, 'overworld-to-nether');
  assert.equal(xzHigh.ok, false);
  if (!xzHigh.ok) assert.equal(xzHigh.error, 'xzOutOfBounds');

  const xzLow = convertPortalCoords({ x: 0, y: 64, z: MIN_XZ - 1 }, 'overworld-to-nether');
  assert.equal(xzLow.ok, false);
  if (!xzLow.ok) assert.equal(xzLow.error, 'xzOutOfBounds');

  const yLow = convertPortalCoords({ x: 0, y: MIN_Y - 1, z: 0 }, 'overworld-to-nether');
  assert.equal(yLow.ok, false);
  if (!yLow.ok) assert.equal(yLow.error, 'yOutOfBounds');

  const yHigh = convertPortalCoords({ x: 0, y: MAX_Y + 1, z: 0 }, 'overworld-to-nether');
  assert.equal(yHigh.ok, false);
  if (!yHigh.ok) assert.equal(yHigh.error, 'yOutOfBounds');

  const overflow = convertPortalCoords({ x: 4_000_000, y: 64, z: 0 }, 'nether-to-overworld');
  assert.equal(overflow.ok, false);
  if (!overflow.ok) assert.equal(overflow.error, 'overworldOutOfBounds');

  const distErr = comparePortalDistance(
    { x: 0, y: 64, z: 0 },
    { x: MAX_XZ + 10, y: 64, z: 0 },
    'overworld',
  );
  assert.equal(distErr.ok, false);
  if (!distErr.ok) assert.equal(distErr.error, 'xzOutOfBounds');
});

test('accepts the last Nether coordinate that stays inside the border after x8', () => {
  const edge = convertPortalCoords({ x: 3_750_000, y: 64, z: -3_750_000 }, 'nether-to-overworld');
  assert.equal(edge.ok, true);
  if (edge.ok) assert.deepEqual(edge.value.overworld, { x: MAX_XZ, y: 64, z: MIN_XZ });

  const past = convertPortalCoords({ x: 0, y: 64, z: -3_750_001 }, 'nether-to-overworld');
  assert.equal(past.ok, false);
});

test('names the coordinate fields that caused a validation error', () => {
  assert.deepEqual(invalidAxes({ x: 0, y: Number.NaN, z: 0 }, 'invalidNumber'), ['y']);
  assert.deepEqual(invalidAxes({ x: MAX_XZ, y: 999, z: MIN_XZ - 1 }, 'xzOutOfBounds'), ['z']);
  assert.deepEqual(invalidAxes({ x: 0, y: MIN_Y - 1, z: 0 }, 'yOutOfBounds'), ['y']);
  assert.deepEqual(invalidAxes({ x: 3_750_001, y: 64, z: 3_750_000 }, 'overworldOutOfBounds'), ['x']);
});

test('links the error messages to the invalid coordinate inputs', () => {
  const app = readFileSync(
    new URL('../src/apps/nether-portal-calculator/App.tsx', import.meta.url),
    'utf8',
  );
  assert.equal(app.match(/\{\.\.\.inputError\('[xyz]'\)\}/g)?.length, 3);
  assert.equal(app.match(/\{\.\.\.compareInputError\('[xyz]'\)\}/g)?.length, 3);
  assert.match(app, /<p id=\{inputErrorId\} role="alert">/);
  assert.match(app, /<p id=\{compareErrorId\} role="alert">/);
});

test('measures portal distance between whole blocks, like the converter', () => {
  // Decimal input: the same block is zero distance apart.
  const same = comparePortalDistance(
    { x: 800, y: 64, z: -401 },
    { x: 800.9, y: 64.5, z: -400.2 },
    'overworld',
  );
  assert.equal(same.ok, true);
  if (same.ok) assert.equal(same.value.distance3d, 0);

  // Boundary: block 128 is still inside the radius, block 129 is outside.
  const inside = comparePortalDistance({ x: 0, y: 64, z: 0 }, { x: 128.9, y: 64, z: 0 }, 'overworld');
  assert.equal(inside.ok, true);
  if (inside.ok) assert.equal(inside.value.conflict, true);
  const outside = comparePortalDistance({ x: 0, y: 64, z: 0 }, { x: -128.1, y: 64, z: 0 }, 'overworld');
  assert.equal(outside.ok, true);
  if (outside.ok) assert.equal(outside.value.conflict, false);

  // Failure path: bounds are checked before rounding down.
  const past = comparePortalDistance(
    { x: 0, y: 64, z: 0 },
    { x: MAX_XZ + 0.5, y: 64, z: 0 },
    'overworld',
  );
  assert.equal(past.ok, false);
});

test('names each waypoint Remove button after its portal', () => {
  const app = readFileSync(
    new URL('../src/apps/nether-portal-calculator/App.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(app.includes('aria-label={`${ui.removeWaypoint}: ${wp.name}`}'));
});
