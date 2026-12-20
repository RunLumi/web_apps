import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSpecSheet,
  calculateGeometry,
  convertLength,
  convertVolume,
  DEFAULT_DIMENSIONS,
  MATERIAL_DENSITY_KG_M3,
  MAX_DENSITY,
  MAX_DIMENSION,
  MAX_TARGET_VOLUME,
  POUND_IN_KG,
  resolveDensity,
  solveDimensionFromVolume,
  US_GALLON_IN_LITERS,
} from '../src/apps/geometry-3d-volume-calculator/geometry3d.ts';

function assertClose(actual: number, expected: number, tolerance = 1e-6): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

test('worked example: cylinder r=5cm, h=10cm with water density', () => {
  const res = calculateGeometry(
    'cylinder',
    { r: 5, R: 8, h: 10, l: 10, w: 6 },
    'cm',
    MATERIAL_DENSITY_KG_M3.water,
  );
  if (!res.ok) assert.fail(res.error);
  const v = res.value;

  assertClose(v.volume, 250 * Math.PI, 1e-6);
  assertClose(v.volume, 785.3982, 1e-4);
  assertClose(v.baseArea ?? 0, 25 * Math.PI, 1e-6);
  assertClose(v.baseArea ?? 0, 78.5398, 1e-4);
  assertClose(v.lateralSurfaceArea, 100 * Math.PI, 1e-6);
  assertClose(v.lateralSurfaceArea, 314.1593, 1e-4);
  assertClose(v.totalSurfaceArea, 150 * Math.PI, 1e-6);
  assertClose(v.totalSurfaceArea, 471.2389, 1e-4);
  assertClose(v.liters, 0.7854, 1e-4);
  assertClose(v.usGallons, 0.2075, 1e-4);
  assertClose(v.weightKg, 0.7854, 1e-4);
  assertClose(v.weightLb, 1.7315, 1e-4);
  assertClose(v.diameter ?? 0, 10, 1e-6);
  assertClose(v.circumference ?? 0, 10 * Math.PI, 1e-6);
  assert.ok(v.formulas.some((line) => line.includes('5²') && line.includes('10')));
});

test('cone r=5cm, h=12cm gives exact 5-12-13 slant height', () => {
  const res = calculateGeometry(
    'cone',
    { r: 5, R: 8, h: 12, l: 10, w: 6 },
    'cm',
    MATERIAL_DENSITY_KG_M3.water,
  );
  if (!res.ok) assert.fail(res.error);
  const v = res.value;

  assertClose(v.slantHeight ?? 0, 13, 1e-9);
  assertClose(v.volume, 100 * Math.PI, 1e-6);
  assertClose(v.volume, 314.1593, 1e-4);
  assertClose(v.lateralSurfaceArea, 65 * Math.PI, 1e-6);
  assertClose(v.lateralSurfaceArea, 204.2035, 1e-4);
  assertClose(v.baseArea ?? 0, 25 * Math.PI, 1e-6);
  assertClose(v.totalSurfaceArea, 90 * Math.PI, 1e-6);
});

test('sphere r=3m computes exact volume, surface area, great circle, and steel weight', () => {
  const res = calculateGeometry(
    'sphere',
    { r: 3, R: 8, h: 10, l: 10, w: 6 },
    'm',
    MATERIAL_DENSITY_KG_M3.steel,
  );
  if (!res.ok) assert.fail(res.error);
  const v = res.value;

  assertClose(v.volume, 36 * Math.PI, 1e-6);
  assertClose(v.totalSurfaceArea, 36 * Math.PI, 1e-6);
  assertClose(v.lateralSurfaceArea, 36 * Math.PI, 1e-6);
  assertClose(v.crossSectionArea ?? 0, 9 * Math.PI, 1e-6);
  assertClose(v.diameter ?? 0, 6, 1e-9);
  assertClose(v.weightKg, 36 * Math.PI * 7850, 1e-3);
  assertClose(v.weightLb, v.weightKg / POUND_IN_KG, 1e-3);
  assertClose(v.liters, v.volume * 1000, 1e-3);
  assertClose(v.usGallons, v.liters / US_GALLON_IN_LITERS, 1e-3);
});

test('box l=3, w=4, h=12 gives exact space diagonal 13', () => {
  const res = calculateGeometry(
    'box',
    { r: 5, R: 8, h: 12, l: 3, w: 4 },
    'm',
    MATERIAL_DENSITY_KG_M3.concrete,
  );
  if (!res.ok) assert.fail(res.error);
  const v = res.value;

  assertClose(v.volume, 144, 1e-9);
  assertClose(v.baseArea ?? 0, 12, 1e-9);
  assertClose(v.lateralSurfaceArea, 2 * 12 * (3 + 4), 1e-9);
  assertClose(v.totalSurfaceArea, 2 * (12 + 36 + 48), 1e-9);
  assertClose(v.spaceDiagonal ?? 0, 13, 1e-9);
  assertClose(v.weightKg, 144 * 2400, 1e-6);
});

test('frustum R=8, r=4, h=3 gives exact slant height 5', () => {
  const res = calculateGeometry(
    'frustum',
    { r: 4, R: 8, h: 3, l: 10, w: 6 },
    'cm',
    MATERIAL_DENSITY_KG_M3.aluminum,
  );
  if (!res.ok) assert.fail(res.error);
  const v = res.value;

  assertClose(v.slantHeight ?? 0, 5, 1e-9);
  assertClose(v.volume, (1 / 3) * Math.PI * 3 * (64 + 32 + 16), 1e-6);
  assertClose(v.baseArea ?? 0, 64 * Math.PI, 1e-6);
  assertClose(v.topBaseArea ?? 0, 16 * Math.PI, 1e-6);
  assertClose(v.lateralSurfaceArea, Math.PI * 12 * 5, 1e-6);
  assertClose(v.totalSurfaceArea, Math.PI * (60 + 64 + 16), 1e-6);
});

test('torus R=8, r=3 computes exact volume and surface area', () => {
  const res = calculateGeometry(
    'torus',
    { r: 3, R: 8, h: 10, l: 10, w: 6 },
    'cm',
    MATERIAL_DENSITY_KG_M3.oak,
  );
  if (!res.ok) assert.fail(res.error);
  const v = res.value;

  assertClose(v.volume, 2 * Math.PI * Math.PI * 8 * 9, 1e-6);
  assertClose(v.totalSurfaceArea, 4 * Math.PI * Math.PI * 8 * 3, 1e-6);
  assertClose(v.crossSectionArea ?? 0, 9 * Math.PI, 1e-6);
});

test('hollow cylinder R=5, r=3, h=10 computes wall volume, cavity, and thickness', () => {
  const res = calculateGeometry(
    'hollow-cylinder',
    { r: 3, R: 5, h: 10, l: 10, w: 6 },
    'cm',
    MATERIAL_DENSITY_KG_M3.steel,
  );
  if (!res.ok) assert.fail(res.error);
  const v = res.value;

  assertClose(v.wallThickness ?? 0, 2, 1e-9);
  assertClose(v.volume, 160 * Math.PI, 1e-6);
  assertClose(v.innerCavityVolume ?? 0, 90 * Math.PI, 1e-6);
  assertClose(v.baseArea ?? 0, 16 * Math.PI, 1e-6);
  assertClose(v.lateralSurfaceArea, 160 * Math.PI, 1e-6);
  assertClose(v.totalSurfaceArea, 192 * Math.PI, 1e-6);
});

test('unit conversions preserve physical capacity across mm, cm, m, in, ft', () => {
  const cmRes = calculateGeometry(
    'cylinder',
    { r: 5, R: 8, h: 10, l: 10, w: 6 },
    'cm',
    MATERIAL_DENSITY_KG_M3.water,
  );
  if (!cmRes.ok) assert.fail(cmRes.error);

  const rIn = convertLength(5, 'cm', 'in');
  const hIn = convertLength(10, 'cm', 'in');
  assertClose(rIn, 1.9685, 1e-4);
  assertClose(hIn, 3.937, 1e-4);

  const inRes = calculateGeometry(
    'cylinder',
    { r: rIn, R: 8, h: hIn, l: 10, w: 6 },
    'in',
    MATERIAL_DENSITY_KG_M3.water,
  );
  if (!inRes.ok) assert.fail(inRes.error);

  assertClose(inRes.value.liters, cmRes.value.liters, 1e-6);
  assertClose(inRes.value.usGallons, cmRes.value.usGallons, 1e-6);
  assertClose(inRes.value.weightKg, cmRes.value.weightKg, 1e-6);
  assertClose(convertVolume(cmRes.value.volume, 'cm', 'in'), inRes.value.volume, 1e-4);
  assertClose(convertVolume(cmRes.value.volume, 'cm', 'mm'), cmRes.value.volume * 1000, 1e-4);
  assertClose(convertLength(1, 'ft', 'in'), 12, 1e-9);
});

test('reverse solver recovers missing dimensions accurately for all 7 shapes', () => {
  const cases: readonly {
    shape: Parameters<typeof solveDimensionFromVolume>[0];
    solveFor: Parameters<typeof solveDimensionFromVolume>[2];
  }[] = [
    { shape: 'cylinder', solveFor: 'h' },
    { shape: 'cylinder', solveFor: 'r' },
    { shape: 'cone', solveFor: 'h' },
    { shape: 'cone', solveFor: 'r' },
    { shape: 'sphere', solveFor: 'r' },
    { shape: 'box', solveFor: 'h' },
    { shape: 'box', solveFor: 'l' },
    { shape: 'box', solveFor: 'w' },
    { shape: 'frustum', solveFor: 'h' },
    { shape: 'torus', solveFor: 'r' },
    { shape: 'torus', solveFor: 'R' },
    { shape: 'hollow-cylinder', solveFor: 'h' },
  ];

  for (const tc of cases) {
    const baseDims = DEFAULT_DIMENSIONS[tc.shape];
    const forward = calculateGeometry(tc.shape, baseDims, 'cm', MATERIAL_DENSITY_KG_M3.water);
    if (!forward.ok) assert.fail(`${tc.shape}: ${forward.error}`);

    const perturbed = { ...baseDims, [tc.solveFor]: 999 };
    const reversed = solveDimensionFromVolume(
      tc.shape,
      forward.value.volume,
      tc.solveFor,
      perturbed,
      'cm',
      MATERIAL_DENSITY_KG_M3.water,
    );
    if (!reversed.ok) assert.fail(`${tc.shape}.${tc.solveFor}: ${reversed.error}`);

    assertClose(reversed.value.dims[tc.solveFor], baseDims[tc.solveFor], 1e-6);
    assertClose(reversed.value.totalSurfaceArea, forward.value.totalSurfaceArea, 1e-5);
    assert.equal(reversed.value.mode, 'reverse');
    assert.equal(reversed.value.solvedKey, tc.solveFor);
  }
});

test('validation rejects invalid, non-positive, out-of-range, and impossible geometry inputs', () => {
  const nanRes = calculateGeometry('cylinder', { r: Number.NaN, R: 8, h: 10, l: 10, w: 6 }, 'cm', 1000);
  assert.deepEqual(nanRes, { ok: false, error: 'invalidNumber' });

  const zeroRes = calculateGeometry('sphere', { r: 0, R: 8, h: 10, l: 10, w: 6 }, 'cm', 1000);
  assert.deepEqual(zeroRes, { ok: false, error: 'mustBePositive' });

  const bigDim = calculateGeometry('box', { r: 5, R: 8, h: MAX_DIMENSION + 1, l: 2, w: 2 }, 'cm', 1000);
  assert.deepEqual(bigDim, { ok: false, error: 'dimensionOutOfRange' });

  const badTorus = calculateGeometry('torus', { r: 8, R: 8, h: 10, l: 10, w: 6 }, 'cm', 1000);
  assert.deepEqual(badTorus, { ok: false, error: 'torusMinorTooLarge' });

  const badPipe = calculateGeometry('hollow-cylinder', { r: 6, R: 5, h: 10, l: 10, w: 6 }, 'cm', 1000);
  assert.deepEqual(badPipe, { ok: false, error: 'innerRadiusTooLarge' });

  const badVol = solveDimensionFromVolume('sphere', MAX_TARGET_VOLUME * 2, 'r', DEFAULT_DIMENSIONS.sphere, 'cm', 1000);
  assert.deepEqual(badVol, { ok: false, error: 'volumeOutOfRange' });

  const badTorusReverseR = solveDimensionFromVolume(
    'torus',
    2 * Math.PI * Math.PI * 5 * 36,
    'r',
    { r: 1, R: 5, h: 10, l: 10, w: 6 },
    'cm',
    1000,
  );
  assert.deepEqual(badTorusReverseR, { ok: false, error: 'torusMinorTooLarge' });

  assert.deepEqual(resolveDensity('custom', 0), { ok: false, error: 'mustBePositive' });
  assert.deepEqual(resolveDensity('custom', MAX_DENSITY + 1), { ok: false, error: 'densityOutOfRange' });
  assert.deepEqual(resolveDensity('custom', Number.NaN), { ok: false, error: 'invalidNumber' });
});

test('buildSpecSheet formats full readable summary with formulas', () => {
  const res = calculateGeometry(
    'cylinder',
    { r: 5, R: 8, h: 10, l: 10, w: 6 },
    'cm',
    MATERIAL_DENSITY_KG_M3.water,
  );
  if (!res.ok) assert.fail(res.error);

  const sheet = buildSpecSheet(res.value, {
    shapeName: 'Cylinder',
    modeLabel: 'From dimensions',
    solvedLabel: 'Solved',
    volumeLabel: 'Volume (V)',
    totalAreaLabel: 'Total surface area',
    lateralAreaLabel: 'Lateral / curved area',
    baseAreaLabel: 'Base area (1 end)',
    topBaseAreaLabel: 'Top base area',
    crossSectionLabel: 'Cross-section area',
    slantHeightLabel: 'Slant height (s)',
    spaceDiagonalLabel: 'Space diagonal (d)',
    innerVolumeLabel: 'Inner cavity volume',
    wallThicknessLabel: 'Wall thickness (t)',
    diameterLabel: 'Diameter (d)',
    circumferenceLabel: 'Circumference (C)',
    litersLabel: 'Capacity (liters)',
    gallonsLabel: 'Capacity (US gallons)',
    densityLabel: 'Density',
    weightLabel: 'Estimated weight',
    materialName: 'Water',
    formulasHeading: 'Substituted formulas',
    unitLiters: 'L',
    unitGallons: 'US gal',
    unitKg: 'kg',
    unitLb: 'lb',
    unitDensity: 'kg/m³',
  });

  assert.ok(sheet.includes('Cylinder (From dimensions)'));
  assert.ok(sheet.includes('785.3982 cm³'));
  assert.ok(sheet.includes('471.2389 cm²'));
  assert.ok(sheet.includes('0.7854 L'));
  assert.ok(sheet.includes('Substituted formulas'));
});
