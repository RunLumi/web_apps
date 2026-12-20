import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BAR_PRESETS,
  KG_PLATES,
  LB_PLATES,
  WARMUP_PERCENTS,
  computeBuiltLoad,
  createInventoryPreset,
  formatPlateShortList,
  generateWarmupRamp,
  getBarPresetWeight,
  kgToLb,
  lbToKg,
  solveBarbellLoad,
  type PlateInventory,
} from '../src/apps/barbell-plate-calculator/barbell.ts';

function assertClose(actual: number, expected: number, epsilon = 1e-6, message?: string) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `${message ?? 'Expected close numbers'}: got ${actual}, expected ${expected} (diff ${Math.abs(actual - expected)})`,
  );
}

test('225 lb on 45 lb bar loads exactly 2x45 lb per side', () => {
  const res = solveBarbellLoad({
    targetWeight: 225,
    unit: 'lb',
    barWeight: 45,
    useCollars: false,
  });
  assert.equal(res.ok, true);
  assert.equal(res.value.isExact, true);
  assert.equal(res.value.achievableTotal, 225);
  assert.equal(res.value.requestedPerSide, 90);
  assert.equal(res.value.loadedPerSide, 90);
  assert.equal(res.value.deltaTotal, 0);
  assert.equal(res.value.totalPlateCount, 4);
  assert.deepEqual(
    res.value.platesPerSide.map((p) => ({ w: p.spec.weight, c: p.count })),
    [{ w: 45, c: 2 }],
  );
  assert.equal(formatPlateShortList(res.value.platesPerSide, 'lb'), '2×45 lb');
});

test('100 kg on 20 kg bar loads exactly 1x25 + 1x15 kg per side', () => {
  const res = solveBarbellLoad({
    targetWeight: 100,
    unit: 'kg',
    barWeight: 20,
    useCollars: false,
  });
  assert.equal(res.ok, true);
  assert.equal(res.value.isExact, true);
  assert.equal(res.value.achievableTotal, 100);
  assert.equal(res.value.requestedPerSide, 40);
  assert.equal(res.value.loadedPerSide, 40);
  assert.equal(res.value.totalPlateCount, 4);
  assert.deepEqual(
    res.value.platesPerSide.map((p) => ({ w: p.spec.weight, c: p.count })),
    [
      { w: 25, c: 1 },
      { w: 15, c: 1 },
    ],
  );
  assert.equal(formatPlateShortList(res.value.platesPerSide, 'kg'), '1×25 + 1×15 kg');
  assertClose(res.value.convertedTotalLb, 220.462262, 1e-3);
});

test('authentic IPF kg colors and lb/kg plate denominations are defined', () => {
  assert.deepEqual(
    KG_PLATES.map((p) => p.weight),
    [25, 20, 15, 10, 5, 2.5, 1.25, 0.5, 0.25],
  );
  assert.deepEqual(
    LB_PLATES.map((p) => p.weight),
    [45, 35, 25, 10, 5, 2.5, 1.25],
  );

  const colorMap = Object.fromEntries(KG_PLATES.map((p) => [p.weight, p.fill]));
  assert.equal(colorMap[25], '#dc2626'); // Red
  assert.equal(colorMap[20], '#2563eb'); // Blue
  assert.equal(colorMap[15], '#eab308'); // Yellow
  assert.equal(colorMap[10], '#16a34a'); // Green
  assert.equal(colorMap[5], '#f8fafc'); // White
  assert.equal(colorMap[2.5], '#18181b'); // Black
});

test('all bar presets return expected kg and lb weights', () => {
  assert.equal(BAR_PRESETS.length, 5);
  assert.equal(getBarPresetWeight('mens', 'kg'), 20);
  assert.equal(getBarPresetWeight('mens', 'lb'), 45);
  assert.equal(getBarPresetWeight('womens', 'kg'), 15);
  assert.equal(getBarPresetWeight('womens', 'lb'), 35);
  assert.equal(getBarPresetWeight('trap', 'kg'), 25);
  assert.equal(getBarPresetWeight('trap', 'lb'), 55);
  assert.equal(getBarPresetWeight('ez', 'kg'), 10);
  assert.equal(getBarPresetWeight('ez', 'lb'), 25);
  assert.equal(getBarPresetWeight('training', 'kg'), 10);
  assert.equal(getBarPresetWeight('training', 'lb'), 15);
});

test('collar deduction handles 2.5 kg each (5 kg pair) and 5 lb pair accurately', () => {
  const kgRes = solveBarbellLoad({
    targetWeight: 100,
    unit: 'kg',
    barWeight: 20,
    useCollars: true,
  });
  assert.equal(kgRes.ok, true);
  assert.equal(kgRes.value.collarPerSide, 2.5);
  assert.equal(kgRes.value.collarTotal, 5);
  assert.equal(kgRes.value.requestedPerSide, 37.5);
  assert.equal(kgRes.value.isExact, true);
  assert.deepEqual(
    kgRes.value.platesPerSide.map((p) => ({ w: p.spec.weight, c: p.count })),
    [
      { w: 25, c: 1 },
      { w: 10, c: 1 },
      { w: 2.5, c: 1 },
    ],
  );

  const lbRes = solveBarbellLoad({
    targetWeight: 225,
    unit: 'lb',
    barWeight: 45,
    useCollars: true,
  });
  assert.equal(lbRes.ok, true);
  assert.equal(lbRes.value.collarPerSide, 2.5);
  assert.equal(lbRes.value.collarTotal, 5);
  assert.equal(lbRes.value.requestedPerSide, 87.5);
  assert.equal(lbRes.value.isExact, true);
  assert.deepEqual(
    lbRes.value.platesPerSide.map((p) => ({ w: p.spec.weight, c: p.count })),
    [
      { w: 45, c: 1 },
      { w: 35, c: 1 },
      { w: 5, c: 1 },
      { w: 2.5, c: 1 },
    ],
  );
});

test('exact vs rounded achievable weight when microplates are unavailable', () => {
  const inv = createInventoryPreset('kg', 'unlimited');
  inv['2.5'] = { enabled: false, pairs: 2 };
  inv['1.25'] = { enabled: false, pairs: 2 };
  inv['0.5'] = { enabled: false, pairs: 2 };
  inv['0.25'] = { enabled: false, pairs: 2 };

  const res = solveBarbellLoad({
    targetWeight: 75, // 27.5 kg/side -> closest without <=2.5 kg is 25 kg/side (70 kg total)
    unit: 'kg',
    barWeight: 20,
    useCollars: false,
    inventory: inv,
  });
  assert.equal(res.ok, true);
  assert.equal(res.value.isExact, false);
  assert.equal(res.value.achievableTotal, 70);
  assert.equal(res.value.remainderPerSide, 2.5);
  assert.equal(res.value.deltaTotal, -5);
  assert.equal(res.value.limitedByInventory, true);
});

test('inventory cap substitutes next-largest plates and solves non-greedy exact match', () => {
  // Only 2x 20kg plates owned, 25kg disabled -> target 140 kg (60 kg/side)
  const capInv = createInventoryPreset('kg', 'commercial');
  capInv['25'] = { enabled: false, pairs: 0 };
  capInv['20'] = { enabled: true, pairs: 2 };
  capInv['15'] = { enabled: true, pairs: 2 };
  capInv['10'] = { enabled: true, pairs: 2 };
  capInv['5'] = { enabled: true, pairs: 2 };

  const capped = solveBarbellLoad({
    targetWeight: 140,
    unit: 'kg',
    barWeight: 20,
    useCollars: false,
    inventory: capInv,
  });
  assert.equal(capped.ok, true);
  assert.equal(capped.value.isExact, true);
  assert.equal(capped.value.achievableTotal, 140);
  assert.deepEqual(
    capped.value.platesPerSide.map((p) => ({ w: p.spec.weight, c: p.count })),
    [
      { w: 20, c: 2 },
      { w: 15, c: 1 },
      { w: 5, c: 1 },
    ],
  );

  // Non-greedy case: 1x20 + 2x15 only, target 80 kg (30 kg/side) -> greedy would take 1x20 (rem 10),
  // solver finds exact 2x15 = 30 kg/side!
  const nonGreedyInv: PlateInventory = {
    '25': { enabled: false, pairs: 0 },
    '20': { enabled: true, pairs: 1 },
    '15': { enabled: true, pairs: 2 },
    '10': { enabled: false, pairs: 0 },
    '5': { enabled: false, pairs: 0 },
    '2.5': { enabled: false, pairs: 0 },
    '1.25': { enabled: false, pairs: 0 },
    '0.5': { enabled: false, pairs: 0 },
    '0.25': { enabled: false, pairs: 0 },
  };
  const nonGreedy = solveBarbellLoad({
    targetWeight: 80,
    unit: 'kg',
    barWeight: 20,
    useCollars: false,
    inventory: nonGreedyInv,
  });
  assert.equal(nonGreedy.ok, true);
  assert.equal(nonGreedy.value.isExact, true);
  assert.equal(nonGreedy.value.achievableTotal, 80);
  assert.deepEqual(
    nonGreedy.value.platesPerSide.map((p) => ({ w: p.spec.weight, c: p.count })),
    [{ w: 15, c: 2 }],
  );
});

test('warm-up ramp generates 40% to 100% with exact loading and below-bar flags', () => {
  const rows = generateWarmupRamp({
    oneRepMax: 100,
    unit: 'kg',
    barWeight: 20,
    useCollars: false,
  });
  assert.deepEqual(
    rows.map((r) => r.percent),
    [...WARMUP_PERCENTS],
  );
  assert.equal(rows.length, 10);

  const row40 = rows.find((r) => r.percent === 40);
  const row75 = rows.find((r) => r.percent === 75);
  const row100 = rows.find((r) => r.percent === 100);
  assert.ok(row40 && row75 && row100);
  assert.equal(row40.achievableTotal, 40);
  assert.equal(formatPlateShortList(row40.platesPerSide, 'kg'), '1×10 kg');
  assert.equal(row75.achievableTotal, 75);
  assert.equal(formatPlateShortList(row75.platesPerSide, 'kg'), '1×25 + 1×2.5 kg');
  assert.equal(row100.achievableTotal, 100);
  assert.equal(formatPlateShortList(row100.platesPerSide, 'kg'), '1×25 + 1×15 kg');

  // Light 1RM with collars flags 40% (16 kg) below bar + collars (25 kg)
  const lightRows = generateWarmupRamp({
    oneRepMax: 40,
    unit: 'kg',
    barWeight: 20,
    useCollars: true,
  });
  const light40 = lightRows.find((r) => r.percent === 40);
  assert.ok(light40);
  assert.equal(light40.belowMinimum, true);
  assert.equal(light40.achievableTotal, 25);
});

test('reverse build mode and unit conversions round-trip accurately', () => {
  const built = computeBuiltLoad({
    unit: 'lb',
    barWeight: 45,
    useCollars: true,
    countsPerSide: { '45': 2, '10': 1 },
  });
  // 45 bar + 5 collars + 2*(90 + 10) = 250 lb
  assert.equal(built.totalWeight, 250);
  assert.equal(built.loadedPerSide, 100);
  assert.equal(built.totalPlateCount, 6);
  assert.equal(built.expandedPlates.length, 3);
  assertClose(kgToLb(lbToKg(250)), 250, 1e-9);
});

test('boundary cases and invalid inputs return typed errors', () => {
  // Exact empty bar
  const emptyBar = solveBarbellLoad({
    targetWeight: 20,
    unit: 'kg',
    barWeight: 20,
    useCollars: false,
  });
  assert.equal(emptyBar.ok, true);
  assert.equal(emptyBar.value.isExact, true);
  assert.equal(emptyBar.value.totalPlateCount, 0);
  assert.equal(emptyBar.value.achievableTotal, 20);

  // Target < bar weight
  const belowBar = solveBarbellLoad({
    targetWeight: 15,
    unit: 'kg',
    barWeight: 20,
    useCollars: false,
  });
  assert.deepEqual(belowBar, { ok: false, error: 'belowBar' });

  // Target >= bar but < bar + collars
  const belowCollars = solveBarbellLoad({
    targetWeight: 22.5,
    unit: 'kg',
    barWeight: 20,
    useCollars: true,
  });
  assert.deepEqual(belowCollars, { ok: false, error: 'belowBarWithCollars' });

  // Invalid target / bar
  assert.deepEqual(
    solveBarbellLoad({ targetWeight: 0, unit: 'kg', barWeight: 20, useCollars: false }),
    { ok: false, error: 'invalidTarget' },
  );
  assert.deepEqual(
    solveBarbellLoad({ targetWeight: Number.NaN, unit: 'lb', barWeight: 45, useCollars: false }),
    { ok: false, error: 'invalidTarget' },
  );
  assert.deepEqual(
    solveBarbellLoad({ targetWeight: 100, unit: 'kg', barWeight: -5, useCollars: false }),
    { ok: false, error: 'invalidBar' },
  );
  assert.deepEqual(
    solveBarbellLoad({ targetWeight: 5000, unit: 'lb', barWeight: 45, useCollars: false }),
    { ok: false, error: 'invalidTarget' },
  );
});
