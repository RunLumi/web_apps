import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  BAG_SIZE_ORDER,
  BOUNDS,
  buildCsvReport,
  buildShoppingListText,
  calculateBagVsBulk,
  calculateProject,
  calculateZone,
  ceilToHalf,
  computeShapeArea,
  convertCustomDensity,
  convertPricingUnits,
  convertZoneUnits,
  createDefaultDims,
  createSampleZones,
  escapeCsvCell,
  FT_TO_M,
  getScopeTotals,
  MATERIAL_ORDER,
  MATERIALS,
  validateProject,
  validateZone,
  YD3_TO_M3,
  type BedShape,
  type LandscapeZone,
  type MaterialId,
  type PricingInput,
} from '../src/apps/mulch-gravel-topsoil-calculator/landscape.ts';

function approx(actual: number, expected: number, tol = 1e-2, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    msg ?? `Expected ${actual} to be within ${tol} of ${expected}`,
  );
}

test('computeShapeArea handles all 5 bed shapes accurately', () => {
  const dims = {
    length: 20,
    width: 6,
    diameter: 10,
    outerDiameter: 8,
    innerDiameter: 2,
    base: 10,
    height: 8,
    topWidth: 3,
    bottomWidth: 5,
  };

  assert.equal(computeShapeArea('rectangle', dims), 120);
  approx(computeShapeArea('circle', dims), Math.PI * 25, 1e-6);
  approx(computeShapeArea('ring', dims), Math.PI * (16 - 1), 1e-6);
  assert.equal(computeShapeArea('triangle', dims), 40);
  assert.equal(computeShapeArea('trapezoid', dims), 32);
});

test('exact worked example: 20×6 ft hardwood mulch at 3 in with 10% waste and bag-vs-bulk break-even', () => {
  const zone: LandscapeZone = {
    id: 'front-bed',
    name: 'Front mulch bed',
    shape: 'rectangle',
    materialId: 'hardwood-mulch',
    depth: 3,
    dims: { ...createDefaultDims('imperial'), length: 20, width: 6 },
  };

  const zRes = calculateZone(zone, 'imperial', 10, MATERIALS.custom.densityLbYd3);
  approx(zRes.areaSqFt, 120, 1e-6);
  approx(zRes.adjustedVolumeCuFt, 33.0, 1e-4);
  approx(zRes.adjustedVolumeYd3, 33 / 27, 1e-4);
  approx(zRes.weightLb, (33 / 27) * 600, 1e-4);
  approx(zRes.shortTons, ((33 / 27) * 600) / 2000, 1e-3);

  const pricing: PricingInput = {
    bagSizeId: '2-cu-ft',
    bagPrice: 4.5,
    bulkPricePerUnit: 42,
    deliveryFee: 65,
  };

  const cmp = calculateBagVsBulk({
    scope: 'active-zone',
    unitSystem: 'imperial',
    volumeM3: zRes.adjustedVolumeM3,
    weightKg: zRes.weightKg,
    pricing,
  });

  assert.equal(cmp.bagsNeeded, 17);
  approx(cmp.baggedTotalCost, 76.5, 1e-2);
  approx(cmp.bagCostPerDisplayUnit, 60.75, 1e-2);
  approx(cmp.bulkExactCost, 116.33, 1e-2);
  assert.equal(cmp.bulkRecommendedUnits, 1.5);
  approx(cmp.bulkRecommendedCost, 128.0, 1e-2);
  assert.equal(cmp.cheaperOption, 'bagged');
  approx(cmp.savings, 39.83, 1e-2);
  assert.equal(cmp.breakEvenReason, 'crossing');
  approx(cmp.breakEvenVolumeDisplay ?? 0, 3.47, 1e-2);
  assert.equal(cmp.breakEvenBags, 47);
});

test('all 10 preset materials + custom exist with realistic densities and bag defaults', () => {
  assert.equal(MATERIAL_ORDER.length, 11);
  assert.equal(BAG_SIZE_ORDER.length, 7);
  for (const id of MATERIAL_ORDER) {
    const spec = MATERIALS[id];
    assert.ok(spec.densityLbYd3 >= 400 && spec.densityLbYd3 <= 3000, id);
    assert.ok(spec.densityKgM3 >= 200 && spec.densityKgM3 <= 1800, id);
    assert.ok(spec.defaultDepthIn > 0 && spec.defaultDepthCm > 0, id);
  }
});

test('weight-based bags convert via material density (50 lb crushed limestone vs hardwood mulch)', () => {
  const gravelZone: LandscapeZone = {
    id: 'g1',
    name: 'Drive apron',
    shape: 'rectangle',
    materialId: 'crushed-limestone',
    depth: 3,
    dims: { ...createDefaultDims('imperial'), length: 10, width: 10 },
  };
  const zRes = calculateZone(gravelZone, 'imperial', 0, 1500);
  const cmp50Lb = calculateBagVsBulk({
    scope: 'active-zone',
    unitSystem: 'imperial',
    volumeM3: zRes.adjustedVolumeM3,
    weightKg: zRes.weightKg,
    pricing: {
      bagSizeId: '50-lb',
      bagPrice: 5.2,
      bulkPricePerUnit: 52,
      deliveryFee: 65,
    },
  });
  // 100 sq ft * 0.25 ft = 25 cu ft = 0.9259 yd3 * 2700 lb/yd3 = 2500 lb -> 50 bags of 50 lb
  assert.equal(cmp50Lb.bagsNeeded, 50);
  approx(cmp50Lb.bagVolumeM3 / 0.028316846592, 0.5, 0.01);
});

test('metric volume-based bags (20 L, 40 L, 50 L) work cleanly', () => {
  const zone: LandscapeZone = {
    id: 'm1',
    name: 'Metric bed',
    shape: 'rectangle',
    materialId: 'topsoil-compost',
    depth: 10,
    dims: { ...createDefaultDims('metric'), length: 5, width: 2 },
  };
  // 5 * 2 * 0.1 = 1.0 m3 = 1000 L -> 25 bags of 40 L
  const zRes = calculateZone(zone, 'metric', 0, 890);
  approx(zRes.adjustedVolumeM3, 1.0, 1e-6);
  const cmp = calculateBagVsBulk({
    scope: 'active-zone',
    unitSystem: 'metric',
    volumeM3: zRes.adjustedVolumeM3,
    weightKg: zRes.weightKg,
    pricing: {
      bagSizeId: '40-l',
      bagPrice: 4.9,
      bulkPricePerUnit: 58,
      deliveryFee: 65,
    },
  });
  assert.equal(cmp.bagsNeeded, 25);
  approx(cmp.baggedTotalCost, 122.5, 1e-2);
  approx(cmp.bulkExactCost, 123.0, 1e-2);
  assert.equal(cmp.cheaperOption, 'bagged');
});

test('custom material density overrides default and converts across units', () => {
  const zone: LandscapeZone = {
    id: 'c1',
    name: 'Custom',
    shape: 'rectangle',
    materialId: 'custom',
    depth: 12,
    dims: { ...createDefaultDims('imperial'), length: 3, width: 9 },
  };
  // 3 * 9 * 1 ft = 27 cu ft = 1 yd3 exactly
  const zRes = calculateZone(zone, 'imperial', 0, 1200);
  approx(zRes.adjustedVolumeYd3, 1.0, 1e-6);
  approx(zRes.weightLb, 1200, 1e-2);

  const convertedKgM3 = convertCustomDensity(1200, 'imperial', 'metric');
  const backLbYd3 = convertCustomDensity(convertedKgM3, 'metric', 'imperial');
  approx(backLbYd3, 1200, 2);
});

test('unit conversions preserve volume and bulk price per unit', () => {
  const impZone: LandscapeZone = {
    id: 'u1',
    name: 'Patio',
    shape: 'rectangle',
    materialId: 'pea-gravel',
    depth: 3,
    dims: { ...createDefaultDims('imperial'), length: 20, width: 10 },
  };
  const metZone = convertZoneUnits(impZone, 'imperial', 'metric');
  approx(metZone.dims.length, 20 * FT_TO_M, 0.01);
  approx(metZone.depth, 7.6, 0.1);

  const resImp = calculateZone(impZone, 'imperial', 10, 1500);
  const resMet = calculateZone(metZone, 'metric', 10, 890);
  approx(resMet.adjustedVolumeM3, resImp.adjustedVolumeM3, 0.04);

  const pImp: PricingInput = { bagSizeId: '2-cu-ft', bagPrice: 4.5, bulkPricePerUnit: 42, deliveryFee: 65 };
  const pMet = convertPricingUnits(pImp, 'imperial', 'metric');
  approx(pMet.bulkPricePerUnit, 42 / YD3_TO_M3, 0.05);
  const pBack = convertPricingUnits(pMet, 'metric', 'imperial');
  approx(pBack.bulkPricePerUnit, 42, 0.05);
});

test('sample yard groups materials properly and scope switcher returns exact totals', () => {
  const sample = createSampleZones('imperial', {
    frontBed: 'Front mulch bed',
    treeWell: 'Oak tree well',
    gravelPath: 'Side gravel path',
  });
  assert.equal(sample.length, 3);
  const project = calculateProject(sample, 'imperial', 10, 1500);
  assert.equal(project.groups.length, 3);
  assert.equal(getScopeTotals(project, 'active-zone', sample[0].id).materialId, 'hardwood-mulch');
  assert.equal(getScopeTotals(project, 'active-material', sample[0].id).materialId, 'hardwood-mulch');
  assert.equal(getScopeTotals(project, 'all-zones', sample[0].id).materialId, 'mixed');
  approx(
    getScopeTotals(project, 'all-zones', sample[0].id).volumeM3,
    project.totalAdjustedVolumeM3,
    1e-6,
  );
});

test('ceilToHalf rounds cleanly on boundaries', () => {
  assert.equal(ceilToHalf(0), 0);
  assert.equal(ceilToHalf(1.0), 1.0);
  assert.equal(ceilToHalf(1.01), 1.5);
  assert.equal(ceilToHalf(1.5), 1.5);
  assert.equal(ceilToHalf(1.51), 2.0);
});

test('break-even edge cases: bags always cheaper, bulk always cheaper, zero volume', () => {
  const bagsAlways = calculateBagVsBulk({
    scope: 'active-zone',
    unitSystem: 'imperial',
    volumeM3: 2,
    weightKg: 800,
    pricing: { bagSizeId: '3-cu-ft', bagPrice: 3, bulkPricePerUnit: 60, deliveryFee: 50 },
  });
  assert.equal(bagsAlways.breakEvenReason, 'bags-always-cheaper');
  assert.equal(bagsAlways.breakEvenVolumeDisplay, null);

  const bulkAlways = calculateBagVsBulk({
    scope: 'active-zone',
    unitSystem: 'imperial',
    volumeM3: 2,
    weightKg: 800,
    pricing: { bagSizeId: '2-cu-ft', bagPrice: 5, bulkPricePerUnit: 40, deliveryFee: 0 },
  });
  assert.equal(bulkAlways.breakEvenReason, 'bulk-always-cheaper');
  assert.equal(bulkAlways.breakEvenVolumeDisplay, 0);

  const zero = calculateBagVsBulk({
    scope: 'active-zone',
    unitSystem: 'imperial',
    volumeM3: 0,
    weightKg: 0,
    pricing: { bagSizeId: '2-cu-ft', bagPrice: 0, bulkPricePerUnit: 0, deliveryFee: 0 },
  });
  assert.equal(zero.breakEvenReason, 'zero-volume');
  assert.equal(zero.bagsNeeded, 0);
});

test('validation catches invalid ring, trapezoid, bounds, and pricing errors', () => {
  const badRing: LandscapeZone = {
    id: 'r1',
    name: 'Bad ring',
    shape: 'ring',
    materialId: 'cedar-mulch',
    depth: 3,
    dims: { ...createDefaultDims('imperial'), outerDiameter: 4, innerDiameter: 4 },
  };
  assert.ok(validateZone(badRing, 'imperial').some((i) => i.code === 'ring-inner-gte-outer'));

  const badTrap: LandscapeZone = {
    id: 't1',
    name: 'Bad trap',
    shape: 'trapezoid',
    materialId: 'pea-gravel',
    depth: 3,
    dims: { ...createDefaultDims('imperial'), topWidth: 0, bottomWidth: 0, height: 10 },
  };
  assert.ok(validateZone(badTrap, 'imperial').some((i) => i.code === 'trapezoid-zero-width'));

  const badProj = validateProject({
    zones: [],
    unitSystem: 'imperial',
    customDensityDisplay: 10,
    wastePct: 30,
    pricing: { bagSizeId: '2-cu-ft', bagPrice: -1, bulkPricePerUnit: 5000, deliveryFee: -5 },
  });
  const codes = new Set(badProj.map((i) => i.code));
  assert.ok(codes.has('no-zones'));
  assert.ok(codes.has('invalid-waste'));
  assert.ok(codes.has('invalid-bag-price'));
  assert.ok(codes.has('invalid-bulk-price'));
  assert.ok(codes.has('invalid-delivery-fee'));

  const tooMany = Array.from({ length: BOUNDS.maxZones + 1 }, (_, i) => ({
    ...badRing,
    id: `z-${i}`,
    shape: 'rectangle' as BedShape,
  }));
  assert.ok(
    validateProject({
      zones: tooMany,
      unitSystem: 'imperial',
      customDensityDisplay: 1500,
      wastePct: 10,
      pricing: { bagSizeId: '2-cu-ft', bagPrice: 4, bulkPricePerUnit: 40, deliveryFee: 50 },
    }).some((i) => i.code === 'too-many-zones'),
  );
});

test('CSV escaping and shopping list text generation work properly', () => {
  assert.equal(escapeCsvCell('Bed, "North"'), '"Bed, ""North"""');
  assert.equal(escapeCsvCell('Simple'), 'Simple');

  const zones = createSampleZones('imperial', {
    frontBed: 'Front, "Mulch" Bed',
    treeWell: 'Oak tree well',
    gravelPath: 'Side gravel path',
  });
  const project = calculateProject(zones, 'imperial', 10, 1500);
  const cmp = calculateBagVsBulk({
    scope: 'active-material',
    unitSystem: 'imperial',
    volumeM3: project.groups[0].adjustedVolumeM3,
    weightKg: project.groups[0].weightKg,
    pricing: { bagSizeId: '2-cu-ft', bagPrice: 4.5, bulkPricePerUnit: 42, deliveryFee: 65 },
  });

  const csv = buildCsvReport({
    unitSystem: 'imperial',
    wastePct: 10,
    project,
    materialName: (id: MaterialId) => id,
    shapeName: (s: BedShape) => s,
  });
  assert.ok(csv.includes('"Front, ""Mulch"" Bed"'));
  assert.ok(csv.includes('material_total'));

  const text = buildShoppingListText({
    unitSystem: 'imperial',
    wastePct: 10,
    project,
    comparison: cmp,
    materialName: (id) => id,
    shapeName: (s) => s,
    bagName: (id) => id,
    labels: {
      title: 'Shopping List',
      waste: 'Waste',
      zonesHeading: 'Zones:',
      materialsHeading: 'Materials:',
      comparisonHeading: 'Comparison:',
      bagsLabel: 'Bagged',
      bulkExactLabel: 'Bulk exact',
      bulkOrderLabel: 'Order',
      breakEvenLabel: 'Break-even',
      winnerBags: 'Bags save',
      winnerBulk: 'Bulk saves',
      winnerTie: 'Tie',
      alwaysBags: 'Always bags',
      alwaysBulk: 'Always bulk',
      totalLine: 'Total',
    },
  });
  assert.ok(text.includes('Shopping List'));
  assert.ok(text.includes('3.47 yd³'));
});

test('EN and VI locale files have exact 1:1 ui key parity and clean copy', () => {
  const en = JSON.parse(
    readFileSync(
      resolve('src/apps/mulch-gravel-topsoil-calculator/locales/en.json'),
      'utf8',
    ),
  );
  const vi = JSON.parse(
    readFileSync(
      resolve('src/apps/mulch-gravel-topsoil-calculator/locales/vi.json'),
      'utf8',
    ),
  );

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(enKeys, viKeys);
  assert.notEqual(en.title, vi.title);
  assert.notEqual(en.description, vi.description);
  assert.equal(en.steps.length, 3);
  assert.equal(vi.steps.length, 3);
  assert.ok(en.faqs.length >= 2 && vi.faqs.length >= 2);
  for (const k of enKeys) {
    assert.ok(String(en.ui[k]).trim().length > 0, `Empty EN ui.${k}`);
    assert.ok(String(vi.ui[k]).trim().length > 0, `Empty VI ui.${k}`);
    assert.ok(!/TODO/i.test(String(en.ui[k])), `TODO in EN ui.${k}`);
    assert.ok(!/TODO/i.test(String(vi.ui[k])), `TODO in VI ui.${k}`);
  }
});
