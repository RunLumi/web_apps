import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGardenCsv,
  calculateGardenPlan,
  convertFieldUnits,
  DEFAULT_GARDEN_INPUT,
} from '../src/apps/garden-spacing-planner/garden.ts';

const labels = new Proxy({} as Record<string, string>, { get: (_, key) => String(key) });
const semicolon = { delimiter: ';', decimal: ',' } as const;

function plan(patch: Partial<typeof DEFAULT_GARDEN_INPUT>) {
  const res = calculateGardenPlan({ ...DEFAULT_GARDEN_INPUT, ...patch });
  if (!res.ok) assert.fail(res.error);
  return res.value;
}

test('switching units keeps a value at a limit valid', () => {
  assert.equal(convertFieldUnits('72', 'spacing', 'metric'), '180');
  assert.equal(convertFieldUnits('60', 'depth', 'metric'), '150');
  assert.equal(convertFieldUnits('100', 'bed', 'metric'), '30');
  assert.equal(convertFieldUnits('2.5', 'spacing', 'imperial'), '1');
  assert.equal(convertFieldUnits('2.5', 'depth', 'imperial'), '1');
  assert.equal(convertFieldUnits('0.15', 'bed', 'imperial'), '0.5');
  plan({
    units: 'metric',
    width: Number(convertFieldUnits('100', 'bed', 'metric')),
    length: Number(convertFieldUnits('100', 'bed', 'metric')),
    depth: Number(convertFieldUnits('60', 'depth', 'metric')),
    spacing: Number(convertFieldUnits('72', 'spacing', 'metric')),
  });
});

test('switching units converts ordinary values and leaves invalid input alone', () => {
  assert.equal(convertFieldUnits('8', 'spacing', 'metric'), '20.32');
  assert.equal(convertFieldUnits('4', 'bed', 'metric'), '1.2192');
  assert.equal(convertFieldUnits('', 'bed', 'metric'), '');
  assert.equal(convertFieldUnits('-3', 'depth', 'metric'), '-3');
  // Already out of range: not silently pulled into range.
  assert.equal(convertFieldUnits('90', 'spacing', 'metric'), '228.6');
});

test('CSV grid shows both staggered row lengths', () => {
  const staggered = plan({ width: 4, length: 4, spacing: 8, pattern: 'triangular' });
  assert.equal(staggered.active.totalPlants, 4 * 6 + 3 * 6);
  const uneven = plan({ width: 4, length: 8, spacing: 7, pattern: 'triangular' });
  const { rows, evenRowCols, oddRowCols } = uneven.active;
  assert.notEqual(evenRowCols, oddRowCols);
  const csv = buildGardenCsv(uneven, 'c', 'p', labels);
  assert.ok(csv.includes(`csvActiveRowsCols,${rows} x ${evenRowCols}/${oddRowCols}\n`), csv);
  const square = buildGardenCsv(plan({}), 'c', 'p', labels);
  assert.ok(square.includes('csvActiveRowsCols,6 x 12\n'));
});

test('CSV follows a semicolon and decimal comma layout', () => {
  const lines = buildGardenCsv(plan({}), 'a;b', 'x, y', labels, semicolon).split('\n');
  assert.ok(lines.includes('csvSoilCuFt;32,00'));
  assert.ok(lines.includes('csvBedDimensions;4,00 x 8,00 unitFt'));
  assert.ok(lines.includes('extraPlantsLabel;+12 (16,7%)'));
  assert.ok(lines.includes('cropLabel;"a;b"'));
  assert.ok(lines.includes('patternLabel;x, y'));
  assert.ok(buildGardenCsv(plan({}), 'c', 'p', labels).includes('csvSoilCuFt,32.00'));
});
