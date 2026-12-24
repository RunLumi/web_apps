import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import {
  circumferenceToDiameter,
  diameterToCircumference,
  findByUsSize,
  findClosestByCircumference,
  findClosestByDiameter,
  matchForMode,
  measurementText,
  RING_SIZES,
  type Measurement,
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
  assert.equal(findClosestByDiameter(Number.NaN), null);
  assert.equal(findClosestByCircumference(Number.POSITIVE_INFINITY), null);
  assert.equal(findClosestByDiameter(13.8), null);
  assert.equal(findClosestByDiameter(22.5), null);
  assert.equal(findClosestByCircumference(43.4), null);
  assert.equal(findClosestByCircumference(70.5), null);
  assert.equal(findClosestByDiameter(13.9)?.us, 3);
  assert.equal(findClosestByDiameter(22.4)?.us, 13);
  assert.equal(findClosestByCircumference(43.5)?.us, 3);
  assert.equal(findClosestByCircumference(70.4)?.us, 13);
});

test('does not report an end size for measurements far outside the chart', () => {
  // These were previously accepted and shown as US 3 or US 13.
  assert.equal(findClosestByDiameter(12), null);
  assert.equal(findClosestByDiameter(25), null);
  assert.equal(findClosestByCircumference(38), null);
  assert.equal(findClosestByCircumference(80), null);
});

test('every chart row, rounded as displayed, converts back to the same size', () => {
  for (const entry of RING_SIZES) {
    assert.equal(findClosestByDiameter(Number(entry.insideDiameterMm.toFixed(1)))?.us, entry.us);
    assert.equal(findClosestByCircumference(entry.circumferenceMm)?.us, entry.us);
  }
});

test('switching lookup mode keeps the typed measurement and the matched size', () => {
  // 17.0 mm sits between chart rows; it used to be overwritten with the row value 16.9.
  const typed: Measurement = { kind: 'diameter', text: '17.0' };
  assert.equal(measurementText(typed, 'circumference'), '53.41');
  assert.equal(measurementText(typed, 'diameter'), '17.0');
  for (const mode of ['diameter', 'circumference', 'us'] as const) {
    assert.equal(matchForMode(typed, mode)?.us, 6.5);
  }
  // 43.5 mm is accepted as a circumference although 13.85 mm is below the diameter limit.
  const low: Measurement = { kind: 'circumference', text: '43.5' };
  assert.equal(measurementText(low, 'diameter'), '13.85');
  assert.equal(matchForMode(low, 'diameter')?.us, 3);
  const picked: Measurement = { kind: 'us', us: 7 };
  assert.equal(measurementText(picked, 'diameter'), '17.3');
  assert.equal(measurementText(picked, 'circumference'), '54.4');
});

test('switching lookup mode with empty or out-of-chart input invents no measurement', () => {
  const empty: Measurement = { kind: 'diameter', text: '' };
  assert.equal(measurementText(empty, 'circumference'), '');
  assert.equal(matchForMode(empty, 'circumference'), null);
  assert.equal(matchForMode(empty, 'us')?.us, 7);
  assert.equal(measurementText(empty, 'diameter'), '');
  const far: Measurement = { kind: 'diameter', text: '30' };
  assert.equal(matchForMode(far, 'circumference'), null);
  assert.equal(measurementText(far, 'diameter'), '30');
});

test('every locale keeps titles within 60 and descriptions within 155 characters', () => {
  const dir = new URL('../src/apps/ring-size-converter/locales/', import.meta.url);
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const { title, description } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(
      title.length > 0 && title.length <= 60,
      file + ' title has ' + title.length + ' characters',
    );
    assert.ok(
      description.length > 0 && description.length <= 155,
      file + ' description has ' + description.length + ' characters',
    );
  }
});
