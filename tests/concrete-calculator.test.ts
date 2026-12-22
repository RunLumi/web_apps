import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildConcreteCsv,
  calculateConcrete,
  convertDimension,
  CUBIC_METERS_PER_CUBIC_FOOT,
  DEFAULT_CONCRETE_INPUT,
  type ConcreteInput,
} from '../src/apps/concrete-calculator/concrete.ts';

function assertClose(actual: number, expected: number, eps = 1e-6) {
  assert(Math.abs(actual - expected) <= eps, `Expected ${actual} to be within ${eps} of ${expected}`);
}

test('calculateConcrete matches worked default slab example (10 ft x 10 ft x 4 in, 10% waste)', () => {
  const res = calculateConcrete(DEFAULT_CONCRETE_INPUT);
  assert.notEqual(res, null);
  if (!res) return;

  assertClose(res.netCubicFeet, 100 / 3, 1e-9);
  assertClose(res.netCubicYards, 100 / 81, 1e-9);
  assertClose(res.netCubicMeters, (100 / 3) * CUBIC_METERS_PER_CUBIC_FOOT, 1e-9);
  assertClose(res.netCubicMeters, 0.9438948864, 1e-9);

  assertClose(res.totalCubicFeet, (100 / 3) * 1.1, 1e-9);
  assertClose(res.totalCubicYards, (100 / 81) * 1.1, 1e-9);
  assertClose(res.totalCubicMeters, 1.03828437504, 1e-9);

  assert.equal(res.bags40lb, 123);
  assert.equal(res.bags60lb, 82);
  assert.equal(res.bags80lb, 62);
  assert.equal(res.bags25kg, 84);

  assertClose(res.weightLb, ((100 / 3) * 1.1 * 40) / 0.3, 1e-6);
  assertClose(res.weightKg, res.weightLb * 0.45359237, 1e-6);
});

test('calculates imperial round column / sonotube with quantity multiplier', () => {
  const res = calculateConcrete({
    ...DEFAULT_CONCRETE_INPUT,
    shape: 'column',
    units: 'imperial',
    diameter: 12, // 1 ft diameter -> radius 0.5 ft -> area = PI * 0.25 sq ft
    height: 4, // 4 ft tall -> PI * 0.25 * 4 = PI cu ft per column
    quantity: 6,
    wastePct: 0,
  });
  assert.notEqual(res, null);
  if (!res) return;

  const expectedCuFt = Math.PI * 6;
  assertClose(res.netCubicFeet, expectedCuFt, 1e-9);
  assertClose(res.totalCubicFeet, expectedCuFt, 1e-9);
  assertClose(res.netCubicYards, expectedCuFt / 27, 1e-9);
  assert.equal(res.bags80lb, Math.ceil(expectedCuFt / 0.6));
  assert.equal(res.bags60lb, Math.ceil(expectedCuFt / 0.45));
  assert.equal(res.bags40lb, Math.ceil(expectedCuFt / 0.3));
});

test('calculates imperial footing / curb accurately', () => {
  const res = calculateConcrete({
    ...DEFAULT_CONCRETE_INPUT,
    shape: 'footing',
    units: 'imperial',
    length: 30, // 30 ft
    width: 12, // 12 in = 1 ft
    thickness: 8, // 8 in = 2/3 ft
    quantity: 2,
    wastePct: 5,
  });
  assert.notEqual(res, null);
  if (!res) return;

  const netCuFt = 30 * 1 * (8 / 12) * 2; // 40 cu ft
  const totalCuFt = netCuFt * 1.05; // 42 cu ft
  assertClose(res.netCubicFeet, 40, 1e-9);
  assertClose(res.totalCubicFeet, 42, 1e-9);
  assert.equal(res.bags80lb, 70); // 42 / 0.60 = 70 exactly
  assert.equal(res.bags60lb, 94); // ceil(42 / 0.45 = 93.333) = 94
  assert.equal(res.bags40lb, 140); // 42 / 0.30 = 140 exactly
});

test('calculates metric slab, column, and footing accurately', () => {
  const slab = calculateConcrete({
    ...DEFAULT_CONCRETE_INPUT,
    shape: 'slab',
    units: 'metric',
    length: 4, // 4 m
    width: 2.5, // 2.5 m
    thickness: 10, // 10 cm = 0.1 m -> 1.0 m3
    quantity: 1,
    wastePct: 0,
  });
  assert.notEqual(slab, null);
  if (slab) {
    assertClose(slab.netCubicMeters, 1.0, 1e-9);
    assertClose(slab.totalCubicMeters, 1.0, 1e-9);
    assert.equal(slab.bags25kg, 80); // 1.0 / 0.0125 = 80
  }

  const column = calculateConcrete({
    ...DEFAULT_CONCRETE_INPUT,
    shape: 'column',
    units: 'metric',
    diameter: 40, // 40 cm -> radius 0.2 m -> area = PI * 0.04 m2
    height: 3, // 3 m -> 0.12 * PI m3
    quantity: 2,
    wastePct: 10,
  });
  assert.notEqual(column, null);
  if (column) {
    const netM3 = Math.PI * 0.2 * 0.2 * 3 * 2;
    assertClose(column.netCubicMeters, netM3, 1e-9);
    assertClose(column.totalCubicMeters, netM3 * 1.1, 1e-9);
    assert.equal(column.bags25kg, Math.ceil((netM3 * 1.1) / 0.0125));
  }

  const footing = calculateConcrete({
    ...DEFAULT_CONCRETE_INPUT,
    shape: 'footing',
    units: 'metric',
    length: 10, // 10 m
    width: 40, // 40 cm = 0.4 m
    thickness: 25, // 25 cm = 0.25 m -> 1.0 m3
    quantity: 1,
    wastePct: 15,
  });
  assert.notEqual(footing, null);
  if (footing) {
    assertClose(footing.netCubicMeters, 1.0, 1e-9);
    assertClose(footing.totalCubicMeters, 1.15, 1e-9);
    assert.equal(footing.bags25kg, 92); // 1.15 / 0.0125 = 92
  }
});

test('handles floating-point exact bag boundaries without off-by-one ceil', () => {
  const res = calculateConcrete({
    ...DEFAULT_CONCRETE_INPUT,
    shape: 'slab',
    units: 'imperial',
    length: 0.9,
    width: 1,
    thickness: 4, // 0.9 * 1 * (4/12) = 0.30 cu ft exactly
    quantity: 1,
    wastePct: 0,
  });
  assert.notEqual(res, null);
  if (!res) return;

  assertClose(res.totalCubicFeet, 0.3, 1e-9);
  assert.equal(res.bags40lb, 1);
  assert.equal(res.bags60lb, 1);
  assert.equal(res.bags80lb, 1);
});

test('handles boundary values for quantity and wastePct', () => {
  const minBoundary = calculateConcrete({
    ...DEFAULT_CONCRETE_INPUT,
    length: 0.01,
    width: 0.01,
    thickness: 0.01,
    quantity: 1,
    wastePct: 0,
  });
  assert.notEqual(minBoundary, null);
  if (minBoundary) {
    assert.equal(minBoundary.bags40lb, 1);
    assert.equal(minBoundary.bags60lb, 1);
    assert.equal(minBoundary.bags80lb, 1);
    assert.equal(minBoundary.bags25kg, 1);
  }

  const maxBoundary = calculateConcrete({
    ...DEFAULT_CONCRETE_INPUT,
    quantity: 1000,
    wastePct: 50,
  });
  assert.notEqual(maxBoundary, null);
  if (maxBoundary) {
    assertClose(maxBoundary.netCubicFeet, (100 / 3) * 1000, 1e-6);
    assertClose(maxBoundary.totalCubicFeet, (100 / 3) * 1000 * 1.5, 1e-6);
  }
});

test('ignores inactive shape dimensions and rejects invalid active inputs', () => {
  const slabZeroColumnFields = calculateConcrete({
    shape: 'slab',
    units: 'imperial',
    length: 10,
    width: 10,
    thickness: 4,
    diameter: 0,
    height: 0,
    quantity: 1,
    wastePct: 10,
  });
  assert.notEqual(slabZeroColumnFields, null);

  const invalidPatches: Partial<ConcreteInput>[] = [
    { length: 0 },
    { length: -1 },
    { length: 100001 },
    { length: Number.NaN },
    { width: 0 },
    { width: Number.POSITIVE_INFINITY },
    { thickness: -0.5 },
    { shape: 'column', diameter: 0 },
    { shape: 'column', height: -2 },
    { quantity: 0 },
    { quantity: 1.5 },
    { quantity: 1001 },
    { wastePct: -1 },
    { wastePct: 50.1 },
    { wastePct: Number.NaN },
  ];

  for (const patch of invalidPatches) {
    assert.equal(
      calculateConcrete({ ...DEFAULT_CONCRETE_INPUT, ...patch }),
      null,
      `Expected null for patch ${JSON.stringify(patch)}`,
    );
  }
});

test('buildConcreteCsv produces RFC-4180 CSV with escaped headers and accurate rows', () => {
  const res = calculateConcrete(DEFAULT_CONCRETE_INPUT);
  assert.notEqual(res, null);
  if (!res) return;

  const csv = buildConcreteCsv(res, {
    csvItem: 'Metric, "Field"',
    csvValue: 'Estimate',
    bag80lb: '80 lb bags',
    totalCubicYards: 'Total cu yd',
  });

  const lines = csv.split('\r\n');
  assert.equal(lines[0], '"Metric, ""Field""",Estimate');
  assert(lines.includes('Total cu yd,1.3580'));
  assert(lines.includes('80 lb bags,62'));
});

test('unit switching round-trips dimensions without drift', () => {
  const meters = convertDimension('10', 0.3048);
  assert.equal(meters, '3.048');
  assert.equal(convertDimension(meters, 1 / 0.3048), '10');
  assert.equal(convertDimension(convertDimension('12', 2.54), 1 / 2.54), '12');
  assert.equal(convertDimension(convertDimension('3', 1 / 0.3048), 0.3048), '3');
});

test('convertDimension keeps tiny values positive and leaves invalid text alone', () => {
  assert(Number(convertDimension('0.00001', 0.3048)) > 0);
  for (const raw of ['', ' ', '0', '-2', 'abc']) {
    assert.equal(convertDimension(raw, 0.3048), raw);
  }
});

test('buildConcreteCsv follows a semicolon and decimal comma layout', () => {
  const res = calculateConcrete(DEFAULT_CONCRETE_INPUT);
  assert.notEqual(res, null);
  if (!res) return;

  const csv = buildConcreteCsv(
    res,
    { csvItem: 'Item; field', totalCubicYards: 'Total, cu yd' },
    { delimiter: ';', decimal: ',' },
  );
  const lines = csv.split('\r\n');
  assert.equal(lines[0], '"Item; field";Value');
  assert(lines.includes('Total, cu yd;1,3580'));
  assert(lines.includes('80 lb bags (0.60 cu ft);62'));
});
