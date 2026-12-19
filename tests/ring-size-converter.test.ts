import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  circumferenceToDiameter,
  diameterToCircumference,
  findByUsSize,
  findClosestByCircumference,
  findClosestByDiameter,
  RING_SIZES,
} from '../src/apps/ring-size-converter/ring.ts';

test('contains 21 standard half-step US sizes from 3 to 13', () => {
  assert.equal(RING_SIZES.length, 21);
  assert.equal(RING_SIZES[0].us, 3);
  assert.equal(RING_SIZES.at(-1)?.us, 13);
  assert.equal(Math.abs(diameterToCircumference(17.3) - 54.35) < 0.01, true);
  assert.equal(Math.abs(circumferenceToDiameter(54.4) - 17.316) < 0.01, true);
});

test('matches worked example: 17.3 mm diameter -> US 7, UK N 1/2, EU 54, JP 14', () => {
  const byDiam = findClosestByDiameter(17.3);
  assert.ok(byDiam);
  assert.equal(byDiam.us, 7);
  assert.equal(byDiam.uk, 'N 1/2');
  assert.equal(byDiam.eu, 54);
  assert.equal(byDiam.jp, 14);
  assert.equal(byDiam.circumferenceMm, 54.4);
});

test('finds closest sizes by circumference and exact US lookup', () => {
  const byCirc = findClosestByCircumference(57.1);
  assert.ok(byCirc);
  assert.equal(byCirc.us, 8);
  assert.equal(byCirc.uk, 'P 1/2');

  const us10 = findByUsSize(10);
  assert.ok(us10);
  assert.equal(us10.eu, 62);
  assert.equal(findByUsSize(7.25), null);
});

test('enforces valid diameter and circumference bounds', () => {
  assert.equal(findClosestByDiameter(11.9), null);
  assert.equal(findClosestByDiameter(25.1), null);
  assert.equal(findClosestByDiameter(Number.NaN), null);
  assert.equal(findClosestByCircumference(37.9), null);
  assert.equal(findClosestByCircumference(80.1), null);
  assert.ok(findClosestByDiameter(12));
  assert.ok(findClosestByDiameter(25));
  assert.ok(findClosestByCircumference(38));
  assert.ok(findClosestByCircumference(80));
});
