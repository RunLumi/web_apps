import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLayoutPreview,
  buildShoppingCsv,
  buildShoppingListText,
  calculateFlooring,
  calculateGroutWeightLb,
  convertFlooringInput,
  FLOORING_PRESETS,
  GROUT_DENSITY_G_PER_CM3,
  GROUT_DENSITY_LB_PER_IN3,
  MAX_ZONES,
  PATTERN_WASTE_PCT,
  recommendGroutType,
  sanitizeCsvCell,
  type FlooringInput,
  type RoomZone,
} from '../src/apps/flooring-tile-grout-calculator/flooring.ts';

test('worked example: Kitchen Porcelain matches documented exact outputs', () => {
  const outcome = calculateFlooring(FLOORING_PRESETS.kitchenPorcelain);
  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;
  const d = outcome.data;

  assert.equal(d.grossAreaSqFt, 168);
  assert.equal(d.cutoutAreaSqFt, 18);
  assert.equal(d.netAreaSqFt, 150);
  assert.ok(Math.abs(d.netAreaSqM - 13.9355) < 0.001);
  assert.equal(d.wastePct, 12);
  assert.equal(d.wasteAreaSqFt, 18);
  assert.equal(d.totalAreaSqFt, 168);
  assert.ok(Math.abs(d.totalAreaSqM - 15.6077) < 0.001);

  assert.equal(d.netPieces, 75);
  assert.equal(d.totalPieces, 84);
  assert.equal(d.boxes, 11);
  assert.equal(d.purchasedAreaSqFt, 176);

  assert.equal(d.groutType, 'sanded');
  assert.ok(Math.abs(d.groutWeightLb - 13.0587) < 0.001);
  assert.ok(Math.abs(d.groutWeightKg - 5.9233) < 0.001);
  assert.equal(d.groutBags, 2);
  assert.equal(d.mortarBags, 4);

  assert.equal(d.materialCost, 638);
  assert.equal(d.groutCost, 36);
  assert.equal(d.mortarCost, 96);
  assert.equal(d.laborCost, 1050);
  assert.equal(d.totalCost, 1820);
  assert.ok(Math.abs(d.costPerNetSqFt - 12.1333) < 0.001);
});

test('all 4 presets calculate cleanly with expected material modes and patterns', () => {
  const bath = calculateFlooring(FLOORING_PRESETS.bathroomCeramic);
  assert.equal(bath.ok, true);
  if (bath.ok) {
    assert.equal(bath.data.netAreaSqFt, 42);
    assert.equal(bath.data.wastePct, 10);
    assert.equal(bath.data.groutType, 'sanded');
    assert.equal(bath.data.boxes, 4); // 46.2 / 15 = 3.08 -> 4
  }

  const lvp = calculateFlooring(FLOORING_PRESETS.livingRoomLvp);
  assert.equal(lvp.ok, true);
  if (lvp.ok) {
    assert.equal(lvp.data.materialMode, 'plank');
    assert.equal(lvp.data.netAreaSqFt, 292);
    assert.equal(lvp.data.wastePct, 15);
    assert.ok(Math.abs(lvp.data.totalAreaSqFt - 335.8) < 0.01);
    assert.equal(lvp.data.boxes, 16); // 335.8 / 22 = 15.26 -> 16
    assert.equal(lvp.data.underlaymentRolls, 4); // 335.8 / 100 = 3.358 -> 4
    assert.equal(lvp.data.groutBags, 0);
    assert.equal(lvp.data.mortarBags, 0);
    // Outer perimeter: 2*(18+14) + 2*(10+4) = 64 + 28 = 92 ft; +10% = 101.2 ft
    assert.equal(lvp.data.perimeterFt, 92);
    assert.ok(Math.abs(lvp.data.baseboardFt - 101.2) < 0.001);
  }

  const entry = calculateFlooring(FLOORING_PRESETS.entrywayHerringbone);
  assert.equal(entry.ok, true);
  if (entry.ok) {
    assert.equal(entry.data.netAreaSqFt, 74);
    assert.equal(entry.data.wastePct, 18);
    assert.equal(entry.data.groutType, 'unsanded');
    assert.ok(entry.data.groutWeightLb > 0);
  }
});

test('grout formula matches manual calculation and converts cleanly between Imperial and Metric', () => {
  const manual = ((12 + 12) / (12 * 12)) * 0.125 * 0.375 * 144 * GROUT_DENSITY_LB_PER_IN3 * 100;
  const computed = calculateGroutWeightLb(12, 12, 0.125, 0.375, 100);
  assert.ok(Math.abs(computed - manual) < 1e-9);

  // Metric equivalent: 304.8×304.8 mm, 3.175 mm joint, 9.525 mm depth, 9.290304 m²
  const metricKg =
    ((304.8 + 304.8) / (304.8 * 304.8)) * 3.175 * 9.525 * GROUT_DENSITY_G_PER_CM3 * 9.290304;
  assert.ok(Math.abs(computed * 0.45359237 - metricKg) < 0.001);

  const metricInput = convertFlooringInput(FLOORING_PRESETS.kitchenPorcelain, 'metric');
  const impRes = calculateFlooring(FLOORING_PRESETS.kitchenPorcelain);
  const metRes = calculateFlooring(metricInput);
  assert.equal(impRes.ok, true);
  assert.equal(metRes.ok, true);
  if (impRes.ok && metRes.ok) {
    assert.ok(Math.abs(impRes.data.netAreaSqM - metRes.data.netAreaSqM) < 0.05);
    assert.ok(Math.abs(impRes.data.groutWeightKg - metRes.data.groutWeightKg) < 0.05);
    assert.equal(impRes.data.boxes, metRes.data.boxes);
    assert.equal(impRes.data.mortarBags, metRes.data.mortarBags);
  }
});

test('sanded vs unsanded grout recommendation thresholds', () => {
  assert.equal(recommendGroutType(0.0625, 'imperial'), 'unsanded');
  assert.equal(recommendGroutType(0.124, 'imperial'), 'unsanded');
  assert.equal(recommendGroutType(0.125, 'imperial'), 'sanded');
  assert.equal(recommendGroutType(0.25, 'imperial'), 'sanded');

  assert.equal(recommendGroutType(2, 'metric'), 'unsanded');
  assert.equal(recommendGroutType(2.9, 'metric'), 'unsanded');
  assert.equal(recommendGroutType(3, 'metric'), 'sanded');
  assert.equal(recommendGroutType(5, 'metric'), 'sanded');
});

test('laying patterns and custom waste percentage override', () => {
  assert.equal(PATTERN_WASTE_PCT.straight, 10);
  assert.equal(PATTERN_WASTE_PCT.runningBond, 12);
  assert.equal(PATTERN_WASTE_PCT.offsetThird, 15);
  assert.equal(PATTERN_WASTE_PCT.diagonal, 18);

  const zeroWaste: FlooringInput = {
    ...FLOORING_PRESETS.kitchenPorcelain,
    useCustomWaste: true,
    customWastePct: 0,
  };
  const r0 = calculateFlooring(zeroWaste);
  assert.equal(r0.ok, true);
  if (r0.ok) {
    assert.equal(r0.data.totalAreaSqFt, r0.data.netAreaSqFt);
    assert.equal(r0.data.totalPieces, r0.data.netPieces);
  }

  const maxWaste: FlooringInput = {
    ...FLOORING_PRESETS.kitchenPorcelain,
    useCustomWaste: true,
    customWastePct: 60,
  };
  assert.equal(calculateFlooring(maxWaste).ok, true);

  const badWaste: FlooringInput = {
    ...FLOORING_PRESETS.kitchenPorcelain,
    useCustomWaste: true,
    customWastePct: 65,
  };
  const rBad = calculateFlooring(badWaste);
  assert.equal(rBad.ok, false);
  if (!rBad.ok) assert.equal(rBad.errorKey, 'errorInvalidWaste');
});

test('zone bounds and invalid inputs return localized error keys', () => {
  const emptyZones = calculateFlooring({ ...FLOORING_PRESETS.kitchenPorcelain, zones: [] });
  assert.equal(emptyZones.ok, false);
  if (!emptyZones.ok) assert.equal(emptyZones.errorKey, 'errorNoZones');

  const twelveZones: RoomZone[] = Array.from({ length: MAX_ZONES }, (_, i) => ({
    id: `z${i}`,
    name: `Z${i}`,
    kind: 'add',
    length: 5,
    width: 5,
  }));
  assert.equal(
    calculateFlooring({ ...FLOORING_PRESETS.kitchenPorcelain, zones: twelveZones }).ok,
    true,
  );

  const thirteenZones = [
    ...twelveZones,
    { id: 'z13', name: 'Z13', kind: 'add' as const, length: 5, width: 5 },
  ];
  const tooMany = calculateFlooring({ ...FLOORING_PRESETS.kitchenPorcelain, zones: thirteenZones });
  assert.equal(tooMany.ok, false);
  if (!tooMany.ok) assert.equal(tooMany.errorKey, 'errorTooManyZones');

  const badNet = calculateFlooring({
    ...FLOORING_PRESETS.kitchenPorcelain,
    zones: [
      { id: 'a', name: 'Floor', kind: 'add', length: 5, width: 5 },
      { id: 'b', name: 'Big cutout', kind: 'cutout', length: 6, width: 5 },
    ],
  });
  assert.equal(badNet.ok, false);
  if (!badNet.ok) assert.equal(badNet.errorKey, 'errorNetArea');

  const badZoneDim = calculateFlooring({
    ...FLOORING_PRESETS.kitchenPorcelain,
    zones: [{ id: 'a', name: 'Bad', kind: 'add', length: 0, width: 10 }],
  });
  assert.equal(badZoneDim.ok, false);
  if (!badZoneDim.ok) assert.equal(badZoneDim.errorKey, 'errorInvalidZone');

  const badPiece = calculateFlooring({ ...FLOORING_PRESETS.kitchenPorcelain, pieceLength: -1 });
  assert.equal(badPiece.ok, false);
  if (!badPiece.ok) assert.equal(badPiece.errorKey, 'errorInvalidPiece');

  const badGrout = calculateFlooring({ ...FLOORING_PRESETS.kitchenPorcelain, jointWidth: 0 });
  assert.equal(badGrout.ok, false);
  if (!badGrout.ok) assert.equal(badGrout.errorKey, 'errorInvalidGrout');

  const badCoverage = calculateFlooring({ ...FLOORING_PRESETS.kitchenPorcelain, boxCoverage: 0 });
  assert.equal(badCoverage.ok, false);
  if (!badCoverage.ok) assert.equal(badCoverage.errorKey, 'errorInvalidCoverage');

  const badPrice = calculateFlooring({ ...FLOORING_PRESETS.kitchenPorcelain, pricePerBox: -5 });
  assert.equal(badPrice.ok, false);
  if (!badPrice.ok) assert.equal(badPrice.errorKey, 'errorInvalidPrice');
});

test('layout preview handles diagonal rotation, cutouts, and huge-room simplification', () => {
  const outcome = calculateFlooring(FLOORING_PRESETS.entrywayHerringbone);
  assert.equal(outcome.ok, true);
  if (!outcome.ok) return;

  const preview = buildLayoutPreview(outcome.data.zones, 12, 3, 'diagonal');
  assert.equal(preview.addZones.length, 1);
  assert.equal(preview.addZones[0].rotatedDeg, 45);
  assert.ok(preview.addZones[0].tiles.length > 0);
  assert.equal(preview.cutoutZones.length, 1);

  const huge = calculateFlooring({
    ...FLOORING_PRESETS.bathroomCeramic,
    zones: [{ id: 'h1', name: 'Hall', kind: 'add', length: 200, width: 200 }],
    pieceLength: 4,
    pieceWidth: 4,
  });
  assert.equal(huge.ok, true);
  if (!huge.ok) return;
  const simplified = buildLayoutPreview(huge.data.zones, 4, 4, 'straight');
  assert.equal(simplified.isSimplified, true);
  assert.ok(simplified.addZones[0].tiles.length < 700);
});

test('CSV export neutralizes formula injection and escapes special characters', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(sanitizeCsvCell('+cmd'), "'+cmd");
  assert.equal(sanitizeCsvCell('-1+1'), "'-1+1");
  assert.equal(sanitizeCsvCell('@evil'), "'@evil");
  assert.equal(sanitizeCsvCell('Normal, "Quoted"'), '"Normal, ""Quoted"""');
  assert.equal(sanitizeCsvCell(42), '42');

  const csv = buildShoppingCsv(
    ['Item', 'Qty', 'Notes', 'Cost'],
    [{ item: '=HYPERLINK("x")', quantity: '11 boxes', notes: 'a,b', cost: '$638' }],
  );
  assert.ok(csv.includes("'=HYPERLINK"));
  assert.ok(csv.includes('"a,b"'));
  assert.ok(csv.includes('\r\n'));

  const text = buildShoppingListText(
    'Shopping List',
    ['Net: 150 sq ft'],
    [{ item: 'Tile boxes', quantity: '11 boxes', notes: 'covers 176 sq ft', cost: '$638' }],
    'Total: $638',
  );
  assert.ok(text.includes('- Tile boxes: 11 boxes (covers 176 sq ft) — $638'));
});
