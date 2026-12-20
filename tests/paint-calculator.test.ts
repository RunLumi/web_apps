import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPaintCsv,
  buildShoppingListText,
  calculatePaint,
  convertArea,
  convertCoverage,
  convertLength,
  DEFAULT_CONTAINER_PRICES,
  DEFAULT_PAINT_INPUT,
  getContainerSpecs,
  LITERS_PER_GALLON,
  optimizeContainerMix,
  STANDARD_DOOR_SQ_M,
  STANDARD_WINDOW_SQ_M,
  type PaintInput,
} from '../src/apps/paint-calculator/paint.ts';

test('worked example: 12x14x9 ft bedroom with 1 door, 2 windows, 2 coats smooth drywall, 10% buffer', () => {
  const res = calculatePaint(DEFAULT_PAINT_INPUT);
  if (!res.ok) assert.fail(res.error);

  const d = res.data;
  assert.equal(d.grossWallArea, 468);
  assert.equal(d.doorDeductionArea, 21);
  assert.equal(d.windowDeductionArea, 30);
  assert.equal(d.totalDeductions, 51);
  assert.equal(d.netWallArea, 417);
  assert.equal(d.ceilingArea, 0);
  assert.equal(d.totalPaintableArea, 417);
  assert.equal(d.coatedArea, 834);
  assert.ok(Math.abs(d.totalAreaWithBuffer - 917.4) < 1e-6);
  assert.ok(Math.abs(d.paintVolume - 2.2935) < 1e-6);
  assert.ok(Math.abs(d.paintVolumeAlt - 2.2935 * LITERS_PER_GALLON) < 1e-6);
  assert.equal(d.smallestUnitsNeeded, 10);

  // Optimal mix with $185 (5-gal), $42 (1-gal), $16 (1-qt) -> 2x1-gal + 2x1-qt = $116
  assert.deepEqual(
    d.paintMix.items.map((item) => ({ id: item.id, count: item.count })),
    [
      { id: 'large', count: 0 },
      { id: 'medium', count: 2 },
      { id: 'small', count: 2 },
    ],
  );
  assert.equal(d.paintMix.totalVolume, 2.5);
  assert.ok(Math.abs(d.paintMix.leftoverVolume - 0.2065) < 1e-6);
  assert.equal(d.paintMix.totalCans, 4);
  assert.equal(d.paintMix.totalCost, 116);
});

test('optimizer switches to 3x1-gal when 1-qt price rises', () => {
  const specs = getContainerSpecs('imperial', { large: 185, medium: 42, small: 25 });
  const mix = optimizeContainerMix(2.2935, specs, 'cost');
  assert.deepEqual(
    mix.items.map((item) => ({ id: item.id, count: item.count })),
    [
      { id: 'large', count: 0 },
      { id: 'medium', count: 3 },
      { id: 'small', count: 0 },
    ],
  );
  assert.equal(mix.totalVolume, 3);
  assert.equal(mix.totalCost, 126);
});

test('optimizer chooses 5-gal bucket when cheaper than smaller cans', () => {
  const specs = getContainerSpecs('imperial', DEFAULT_CONTAINER_PRICES.imperial);
  const mix = optimizeContainerMix(4.5, specs, 'cost');
  assert.deepEqual(
    mix.items.map((item) => ({ id: item.id, count: item.count })),
    [
      { id: 'large', count: 1 },
      { id: 'medium', count: 0 },
      { id: 'small', count: 0 },
    ],
  );
  assert.equal(mix.totalCost, 185);
  assert.equal(mix.totalVolume, 5);
  assert.ok(Math.abs(mix.leftoverVolume - 0.5) < 1e-9);
});

test('optimizer handles floating-point exact boundary and zero volume', () => {
  const specs = getContainerSpecs('imperial', DEFAULT_CONTAINER_PRICES.imperial);
  const exact = optimizeContainerMix(2.0000000000000004, specs, 'cost');
  assert.equal(exact.totalVolume, 2);
  assert.equal(exact.items[1].count, 2);
  assert.equal(exact.items[2].count, 0);

  const zero = optimizeContainerMix(0, specs, 'cost');
  assert.equal(zero.totalCans, 0);
  assert.equal(zero.totalCost, 0);
  assert.equal(zero.totalVolume, 0);
});

test('optimizer handles very large commercial job accurately and quickly', () => {
  const specs = getContainerSpecs('imperial', DEFAULT_CONTAINER_PRICES.imperial);
  // 552.5 gal -> 110 buckets (550 gal) + 2x1-gal + 2x1-qt (2.5 gal)
  const mix = optimizeContainerMix(552.5, specs, 'cost');
  assert.equal(mix.items[0].count, 110);
  assert.equal(mix.items[1].count, 2);
  assert.equal(mix.items[2].count, 2);
  assert.equal(mix.totalVolume, 552.5);
  assert.equal(mix.totalCost, 110 * 185 + 2 * 42 + 2 * 16);
});

test('ceiling option adds length x width to paintable area', () => {
  const input: PaintInput = { ...DEFAULT_PAINT_INPUT, includeCeiling: true };
  const res = calculatePaint(input);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.ceilingArea, 168);
  assert.equal(res.data.totalPaintableArea, 417 + 168);
  assert.equal(res.data.coatedArea, (417 + 168) * 2);
});

test('primer toggle calculates 1-coat primer volume and leftover-minimizing mix', () => {
  const input: PaintInput = {
    ...DEFAULT_PAINT_INPUT,
    includePrimer: true,
    primerCoverage: 300,
  };
  const res = calculatePaint(input);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.includePrimer, true);
  assert.ok(Math.abs(res.data.primerArea - 417 * 1.1) < 1e-6);
  assert.ok(Math.abs(res.data.primerVolume - (417 * 1.1) / 300) < 1e-6);
  assert.ok(res.data.primerMix !== null);
  // 1.529 gal -> 7 qt = 1.75 gal -> 1x1-gal + 3x1-qt (leftover 0.221 gal)
  assert.equal(res.data.primerMix?.totalVolume, 1.75);
  assert.deepEqual(
    res.data.primerMix?.items.map((i) => i.count),
    [0, 1, 3],
  );
});

test('custom walls mode sums wall segments and deducts cutouts', () => {
  const input: PaintInput = {
    ...DEFAULT_PAINT_INPUT,
    mode: 'walls',
    walls: [
      { id: 'w1', label: '1', width: 10, height: 8 },
      { id: 'w2', label: '2', width: 15, height: 8 },
      { id: 'w3', label: '3', width: 12, height: 10 },
    ],
    doors: 0,
    windows: 1,
    windowArea: 20,
    customCutout: 30,
    coats: 1,
    wastePct: 0,
  };
  const res = calculatePaint(input);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.data.grossWallArea, 80 + 120 + 120);
  assert.equal(res.data.totalDeductions, 50);
  assert.equal(res.data.totalPaintableArea, 270);
  assert.ok(Math.abs(res.data.paintVolume - 270 / 400) < 1e-9);
});

test('metric mode calculates m² and optimal 18L / 5L / 1L container mix', () => {
  const input: PaintInput = {
    units: 'metric',
    mode: 'room',
    length: 4,
    width: 5,
    height: 2.8,
    includeCeiling: false,
    walls: [],
    doors: 1,
    doorArea: STANDARD_DOOR_SQ_M,
    windows: 1,
    windowArea: STANDARD_WINDOW_SQ_M,
    customCutout: 0,
    surface: 'smooth',
    customCoverage: 9.8,
    coats: 2,
    includePrimer: false,
    primerCoverage: 7.4,
    wastePct: 10,
    prices: { ...DEFAULT_CONTAINER_PRICES.metric },
  };
  const res = calculatePaint(input);
  if (!res.ok) assert.fail(res.error);

  // Gross = 2*(4+5)*2.8 = 50.4 m², net = 50.4 - 1.95 - 1.4 = 47.05 m²
  // 2 coats * 1.1 = 103.51 m² -> / 9.8 = 10.5622 L -> 11 L needed
  assert.ok(Math.abs(res.data.grossWallArea - 50.4) < 1e-6);
  assert.ok(Math.abs(res.data.totalPaintableArea - 47.05) < 1e-6);
  assert.ok(Math.abs(res.data.paintVolume - 103.51 / 9.8) < 1e-6);
  assert.equal(res.data.smallestUnitsNeeded, 11);
  // 2x5L + 1x1L = 2*48 + 14 = 110 (vs 1x18L = 150)
  assert.deepEqual(
    res.data.paintMix.items.map((i) => i.count),
    [0, 2, 1],
  );
  assert.equal(res.data.paintMix.totalCost, 110);
});

test('surface presets adjust coverage rates properly', () => {
  const masonry = calculatePaint({ ...DEFAULT_PAINT_INPUT, surface: 'masonry' });
  const smooth = calculatePaint({ ...DEFAULT_PAINT_INPUT, surface: 'smooth' });
  if (!masonry.ok) assert.fail(masonry.error);
  if (!smooth.ok) assert.fail(smooth.error);

  assert.equal(masonry.data.coverageRate, 225);
  assert.ok(masonry.data.paintVolume > smooth.data.paintVolume);

  const custom = calculatePaint({
    ...DEFAULT_PAINT_INPUT,
    surface: 'custom',
    customCoverage: 500,
  });
  if (!custom.ok) assert.fail(custom.error);
  assert.equal(custom.data.coverageRate, 500);
});

test('unit conversion helpers round-trip reasonably', () => {
  assert.ok(Math.abs(convertLength(10, 'metric') - 3.05) < 0.01);
  assert.ok(Math.abs(convertArea(100, 'metric') - 9.29) < 0.01);
  assert.ok(Math.abs(convertCoverage(400, 'metric') - 9.82) < 0.02);
});

test('validation rejects invalid inputs with exact error codes', () => {
  const r1 = calculatePaint({ ...DEFAULT_PAINT_INPUT, length: 0 });
  assert.equal(r1.ok, false);
  if (!r1.ok) assert.equal(r1.error, 'invalid_room_dimensions');

  const r2 = calculatePaint({ ...DEFAULT_PAINT_INPUT, mode: 'walls', walls: [] });
  assert.equal(r2.ok, false);
  if (!r2.ok) assert.equal(r2.error, 'invalid_walls');

  const r3 = calculatePaint({ ...DEFAULT_PAINT_INPUT, doors: 1.5 });
  assert.equal(r3.ok, false);
  if (!r3.ok) assert.equal(r3.error, 'invalid_deductions');

  const r4 = calculatePaint({ ...DEFAULT_PAINT_INPUT, customCutout: 600 });
  assert.equal(r4.ok, false);
  if (!r4.ok) assert.equal(r4.error, 'deductions_exceed_area');

  const r5 = calculatePaint({
    ...DEFAULT_PAINT_INPUT,
    surface: 'custom',
    customCoverage: 0,
  });
  assert.equal(r5.ok, false);
  if (!r5.ok) assert.equal(r5.error, 'invalid_coverage');

  const r6 = calculatePaint({ ...DEFAULT_PAINT_INPUT, coats: 5 });
  assert.equal(r6.ok, false);
  if (!r6.ok) assert.equal(r6.error, 'invalid_coats');

  const r7 = calculatePaint({
    ...DEFAULT_PAINT_INPUT,
    includePrimer: true,
    primerCoverage: -10,
  });
  assert.equal(r7.ok, false);
  if (!r7.ok) assert.equal(r7.error, 'invalid_primer_coverage');

  const r8 = calculatePaint({ ...DEFAULT_PAINT_INPUT, wastePct: 30 });
  assert.equal(r8.ok, false);
  if (!r8.ok) assert.equal(r8.error, 'invalid_waste');

  const r9 = calculatePaint({
    ...DEFAULT_PAINT_INPUT,
    prices: { large: -5, medium: 42, small: 16 },
  });
  assert.equal(r9.ok, false);
  if (!r9.ok) assert.equal(r9.error, 'invalid_prices');
});

test('CSV and shopping list builders contain accurate rows and labels', () => {
  const res = calculatePaint({ ...DEFAULT_PAINT_INPUT, includePrimer: true });
  if (!res.ok) assert.fail(res.error);

  const ui: Record<string, string> = {
    currencySymbol: '$',
    unitSqFt: 'sq ft',
    unitSqM: 'm²',
    unitGal: 'gal',
    unitL: 'L',
    unitSqFtGal: 'sq ft/gal',
    unitSqML: 'm²/L',
    can5Gal: '5-gal bucket',
    can1Gal: '1-gal can',
    can1Qt: '1-qt can',
    can18L: '18 L bucket',
    can5L: '5 L can',
    can1L: '1 L can',
    csvItem: 'Item',
    csvValue: 'Value',
    grossWallArea: 'Gross wall area',
    doorDeduction: 'Door deductions',
    windowDeduction: 'Window deductions',
    customCutoutLabel: 'Custom cutout area',
    netWallArea: 'Net wall area',
    ceilingArea: 'Ceiling area',
    statPaintableArea: 'Paintable area',
    coatsLabel: 'Number of coats',
    coatedArea: 'Total coated area',
    wasteLabel: 'Waste & touch-up buffer',
    wasteShort: 'buffer',
    areaWithBuffer: 'Area with waste buffer',
    coverageRateLabel: 'Coverage rate',
    statPaintNeeded: 'Paint needed',
    paintMixTitle: 'Optimal paint can mix',
    primerMixTitle: 'Recommended primer mix (1 coat)',
    primerNeeded: 'Primer needed',
    purchasedVolume: 'Purchased volume',
    leftoverVolume: 'Estimated leftover',
    statEstimatedCost: 'Estimated cost',
    shoppingListHeading: 'Paint Shopping List',
  };

  const csv = buildPaintCsv(res.data, ui);
  assert.ok(csv.includes('Item,Value'));
  assert.ok(csv.includes('468.00 sq ft'));
  assert.ok(csv.includes('2.29 gal'));
  assert.ok(csv.includes('116.00'));
  assert.ok(csv.includes('Primer needed'));

  const list = buildShoppingListText(res.data, ui);
  assert.ok(list.includes('Paint Shopping List'));
  assert.ok(list.includes('2 × 1-gal can'));
  assert.ok(list.includes('2 × 1-qt can'));
  assert.ok(list.includes('$116.00'));
  assert.ok(list.includes('Recommended primer mix (1 coat)'));
});
