import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACCESS_MULTIPLIERS,
  BOUNDS,
  BOX_ORDER,
  buildChecklistText,
  buildCsvReport,
  calculateEstimate,
  clampBuffer,
  clampInt,
  convertVolume,
  createDefaultInput,
  createPresetQuantities,
  ft3ToM3,
  getTruckFitStatus,
  m3ToFt3,
  PRESET_ORDER,
  ROOM_ORDER,
  TRUCK_SIZES,
  validateCustomItem,
  type ExportLabels,
} from '../src/apps/moving-truck-box-estimator/moving.ts';

function sampleLabels(): ExportLabels {
  return {
    presetLabel: '2-Bedroom Apt',
    packingStyleLabel: 'Average',
    originAccessLabel: '1 Flight Stairs',
    destAccessLabel: 'Ground / Ramp',
    unitLabel: 'ft³',
    roomLabels: {
      living: 'Living Room',
      bedroom: 'Bedroom',
      kitchen: 'Kitchen & Dining',
      office: 'Home Office',
      garage: 'Garage / Storage',
    },
    itemLabels: {
      'sofa-3': '3-Seat Sofa',
      loveseat: 'Loveseat',
      'coffee-table': 'Coffee Table',
      'tv-stand': 'TV Stand',
      'tv-flat': 'Flat-Screen TV',
      bookshelf: 'Bookshelf',
      'floor-lamp': 'Floor Lamp',
      'rug-large': 'Large Rug',
      'bed-queen': 'Queen/King Bed',
      'bed-twin': 'Twin/Full Bed',
      dresser: 'Dresser',
      nightstand: 'Nightstand',
      'wardrobe-armoire': 'Wardrobe',
      'mirror-tall': 'Tall Mirror',
      'dining-table': 'Dining Table',
      'dining-chair': 'Dining Chair',
      fridge: 'Refrigerator',
      'microwave-rack': 'Microwave Rack',
      'bar-stool': 'Bar Stool',
      'washer-dryer': 'Washer/Dryer',
      desk: 'Desk',
      'office-chair': 'Office Chair',
      'filing-cabinet': 'Filing Cabinet',
      'monitor-pc': 'Monitor / PC',
      printer: 'Printer',
      bike: 'Bicycle',
      'storage-tote': 'Storage Bin',
      'shelving-rack': 'Shelving Rack',
      'lawn-mower': 'Lawn Mower',
      toolbox: 'Toolbox',
      suitcase: 'Suitcase',
    },
    boxLabels: {
      small: 'Small Box',
      medium: 'Medium Box',
      large: 'Large Box',
      wardrobe: 'Wardrobe Box',
      dish: 'Dish Pack',
    },
    truckLabels: {
      'cargo-van': 'Cargo Van',
      '10ft': '10 ft Truck',
      '12ft': '12 ft Truck',
      '15ft': '15 ft Truck',
      '17ft': '17 ft Truck',
      '20ft': '20 ft Truck',
      '26ft': '26 ft Truck',
    },
    statusLabels: {
      'too-small': 'Too Small',
      tight: 'Tight',
      ideal: 'Ideal Fit',
      'extra-room': 'Extra Room',
    },
    checklistTitle: 'Moving Checklist',
    recommendedTruckHeading: 'Recommended Truck',
    volumeSummaryHeading: 'Volume Summary',
    boxesHeading: 'Boxes',
    suppliesHeading: 'Supplies',
    tapeLabel: 'Packing Tape',
    blanketsLabel: 'Moving Blankets',
    bubbleWrapLabel: 'Bubble Wrap',
    carryTimeHeading: 'Carry Time',
    twoMoversLabel: '2 Movers',
    threeMoversLabel: '3 Movers',
    truckComparisonHeading: 'Truck Comparison',
    inventoryHeading: 'Inventory',
    multipleTripsLabel: 'Multiple Trips Required',
    loadLabel: 'Load',
    unloadLabel: 'Unload',
    totalLabel: 'Total',
    hoursUnit: 'hr',
    rollsUnit: 'rolls',
    furnitureLabel: 'Furniture',
    boxesVolLabel: 'Packed Boxes',
    bufferLabel: 'Packing Buffer',
    effectiveLabel: 'Effective Load',
    csvColSection: 'Section',
    csvColCategory: 'Category',
    csvColItem: 'Item',
    csvColQty: 'Qty',
    csvColUnitVol: 'Unit Vol',
    csvColTotalVol: 'Total Vol',
    csvColNotes: 'Notes',
    csvSecSummary: 'Summary',
    csvSecInventory: 'Inventory',
    csvSecBoxes: 'Boxes',
    csvSecSupplies: 'Supplies',
    csvSecTrucks: 'Trucks',
    dayOfTasks: ['Reserve parking', 'Label fragile boxes'],
  };
}

test('default 2BR preset worked example matches exact math', () => {
  const input = createDefaultInput();
  const result = calculateEstimate(input);

  // Room volumes: Living 138, Bedroom 182, Kitchen 71, Office 58, Garage 38 => 487 ft³
  const roomMap = Object.fromEntries(result.rooms.map((r) => [r.room, r.volumeFt3]));
  assert.equal(roomMap.living, 138);
  assert.equal(roomMap.bedroom, 182);
  assert.equal(roomMap.kitchen, 71);
  assert.equal(roomMap.office, 58);
  assert.equal(roomMap.garage, 38);
  assert.equal(result.furnitureVolumeFt3, 487);

  // Boxes (average 1.0x): 18 small, 14 medium, 8 large, 3 wardrobe, 3 dish = 46 boxes
  assert.deepEqual(result.boxes.counts, {
    small: 18,
    medium: 14,
    large: 8,
    wardrobe: 3,
    dish: 3,
  });
  assert.equal(result.boxes.totalBoxes, 46);
  // Volume: 18*1.5 + 14*3 + 8*4.5 + 3*12 + 3*5.25 = 27 + 42 + 36 + 36 + 15.75 = 156.75 ft³
  assert.equal(result.boxes.totalBoxVolumeFt3, 156.75);

  // Supplies
  assert.equal(result.boxes.tapeRolls, 5);
  assert.equal(result.boxes.bubbleWrapRolls, 5);
  assert.equal(result.boxes.movingBlankets, 23);

  // Totals with 10% packing buffer
  assert.equal(result.rawSubtotalFt3, 643.75);
  assert.equal(result.bufferVolumeFt3, 64.375);
  assert.equal(result.effectiveVolumeFt3, 708.125);

  // Truck fit comparison: 15ft is minimum fit (93.2% Tight), 17ft is recommended (81.9% Ideal Fit)
  assert.equal(result.trucks.length, 7);
  assert.equal(result.minimumFitTruck?.id, '15ft');
  assert.equal(result.minimumFitTruck?.utilizationPct, 93.2);
  assert.equal(result.minimumFitTruck?.status, 'tight');
  assert.equal(result.recommendedTruck?.id, '17ft');
  assert.equal(result.recommendedTruck?.utilizationPct, 81.9);
  assert.equal(result.recommendedTruck?.status, 'ideal');
  assert.equal(result.overflowFt3, 0);

  // Carry time: origin stairs1 (1.35x), destination ground (1.0x)
  assert.equal(result.carryTime.twoMovers.loadHours, 3.93);
  assert.equal(result.carryTime.twoMovers.unloadHours, 2.61);
  assert.equal(result.carryTime.twoMovers.totalHours, 6.54);
  assert.equal(result.carryTime.threeMovers.loadHours, 2.86);
  assert.equal(result.carryTime.threeMovers.unloadHours, 1.91);
  assert.equal(result.carryTime.threeMovers.totalHours, 4.77);
  assert.equal(result.carryTime.hoursSavedWithThree, 1.77);
});

test('all 7 standard truck capacities match specification', () => {
  assert.deepEqual(
    TRUCK_SIZES.map((t) => ({ id: t.id, capacityFt3: t.capacityFt3 })),
    [
      { id: 'cargo-van', capacityFt3: 240 },
      { id: '10ft', capacityFt3: 400 },
      { id: '12ft', capacityFt3: 475 },
      { id: '15ft', capacityFt3: 760 },
      { id: '17ft', capacityFt3: 865 },
      { id: '20ft', capacityFt3: 1015 },
      { id: '26ft', capacityFt3: 1680 },
    ],
  );
});

test('all 5 home size presets produce strictly increasing total volumes', () => {
  let prev = 0;
  for (const preset of PRESET_ORDER) {
    const input = {
      ...createDefaultInput(),
      preset,
      quantities: createPresetQuantities(preset),
    };
    const res = calculateEstimate(input);
    assert.ok(res.effectiveVolumeFt3 > prev, `${preset} should exceed previous preset`);
    assert.equal(res.rooms.length, ROOM_ORDER.length);
    prev = res.effectiveVolumeFt3;
  }
});

test('packing styles scale box counts and total volume accurately', () => {
  const base = createDefaultInput();
  const minRes = calculateEstimate({ ...base, packingStyle: 'minimalist' });
  const avgRes = calculateEstimate({ ...base, packingStyle: 'average' });
  const colRes = calculateEstimate({ ...base, packingStyle: 'collector' });

  assert.ok(minRes.boxes.totalBoxes < avgRes.boxes.totalBoxes);
  assert.ok(avgRes.boxes.totalBoxes < colRes.boxes.totalBoxes);
  assert.ok(minRes.effectiveVolumeFt3 < avgRes.effectiveVolumeFt3);
  assert.ok(avgRes.effectiveVolumeFt3 < colRes.effectiveVolumeFt3);
  assert.ok(minRes.boxes.tapeRolls <= avgRes.boxes.tapeRolls);
  assert.ok(avgRes.boxes.tapeRolls <= colRes.boxes.tapeRolls);
});

test('unit conversions ft3 <-> m3 are accurate round-trip', () => {
  const ft3 = 708.125;
  const m3 = ft3ToM3(ft3);
  assert.ok(Math.abs(m3 - 20.051867) < 0.001);
  assert.ok(Math.abs(m3ToFt3(m3) - ft3) < 1e-9);
  assert.equal(convertVolume(ft3, 'ft3'), ft3);
  assert.equal(convertVolume(ft3, 'm3'), m3);
});

test('buffer clamping and zero-to-25 range affect effective volume monotonically', () => {
  assert.equal(clampBuffer(-10), 0);
  assert.equal(clampBuffer(50), 25);
  assert.equal(clampBuffer(Number.NaN), BOUNDS.defaultBufferPct);

  const base = createDefaultInput();
  const buf0 = calculateEstimate({ ...base, bufferPct: 0 });
  const buf25 = calculateEstimate({ ...base, bufferPct: 25 });
  assert.equal(buf0.effectiveVolumeFt3, buf0.rawSubtotalFt3);
  assert.equal(buf0.bufferVolumeFt3, 0);
  assert.equal(buf25.bufferVolumeFt3, 160.938);
  assert.ok(buf25.effectiveVolumeFt3 > buf0.effectiveVolumeFt3);
});

test('custom items add to volume, blankets, room totals, and overflow beyond 26ft truck', () => {
  const base = createDefaultInput();
  const res = calculateEstimate({
    ...base,
    customItems: [
      { id: 'c1', name: 'Grand Piano', room: 'living', qty: 1, volumeFt3: 120 },
      { id: 'c2', name: 'Industrial Rack', room: 'garage', qty: 3, volumeFt3: 400 },
    ],
  });
  // furniture increased by 120 + 1200 = 1320
  assert.equal(res.furnitureVolumeFt3, 487 + 1320);
  assert.equal(res.recommendedTruck, null);
  assert.equal(res.minimumFitTruck, null);
  assert.ok(res.overflowFt3 > 0);
  assert.equal(res.boxes.movingBlankets, 23 + Math.ceil(4 * 0.5));
});

test('validateCustomItem catches missing name, invalid qty, invalid volume, and limit', () => {
  assert.deepEqual(validateCustomItem('Safe', 1, 15, 'ft3', 0), []);
  assert.ok(validateCustomItem('   ', 1, 15, 'ft3', 0).includes('errCustomNameRequired'));
  assert.ok(validateCustomItem('Safe', 0, 15, 'ft3', 0).includes('errCustomQtyRange'));
  assert.ok(validateCustomItem('Safe', 100, 15, 'ft3', 0).includes('errCustomQtyRange'));
  assert.ok(validateCustomItem('Safe', 1, 0, 'ft3', 0).includes('errCustomVolumeRange'));
  assert.ok(validateCustomItem('Safe', 1, 600, 'ft3', 0).includes('errCustomVolumeRange'));
  assert.ok(validateCustomItem('Safe', 1, 20, 'm3', 0).includes('errCustomVolumeRange'));
  assert.ok(
    validateCustomItem('Safe', 1, 15, 'ft3', BOUNDS.maxCustomItems).includes('errCustomLimitReached'),
  );
});

test('stairs and elevator conditions scale carry time properly', () => {
  const base = createDefaultInput();
  const ground = calculateEstimate({
    ...base,
    originAccess: 'ground',
    destinationAccess: 'ground',
  });
  const stairs2 = calculateEstimate({
    ...base,
    originAccess: 'stairs2',
    destinationAccess: 'stairs2',
  });
  assert.ok(ACCESS_MULTIPLIERS.stairs2 > ACCESS_MULTIPLIERS.ground);
  assert.ok(stairs2.carryTime.twoMovers.totalHours > ground.carryTime.twoMovers.totalHours);
  assert.ok(stairs2.carryTime.threeMovers.totalHours < stairs2.carryTime.twoMovers.totalHours);
});

test('getTruckFitStatus classifies all thresholds', () => {
  assert.equal(getTruckFitStatus(100.1), 'too-small');
  assert.equal(getTruckFitStatus(100), 'tight');
  assert.equal(getTruckFitStatus(88.1), 'tight');
  assert.equal(getTruckFitStatus(88), 'ideal');
  assert.equal(getTruckFitStatus(60), 'ideal');
  assert.equal(getTruckFitStatus(59.9), 'extra-room');
});

test('checklist and CSV export include RFC 4180 escaping and all sections', () => {
  const input = {
    ...createDefaultInput(),
    customItems: [{ id: 'c1', name: 'Desk, "Corner"', room: 'office' as const, qty: 1, volumeFt3: 20 }],
  };
  const result = calculateEstimate(input);
  const labels = sampleLabels();

  const checklist = buildChecklistText(input, result, labels);
  assert.ok(checklist.includes('Moving Checklist'));
  assert.ok(checklist.includes('17 ft Truck'));
  assert.ok(checklist.includes('Desk, "Corner" ×1'));
  assert.ok(checklist.includes('Reserve parking'));

  const csv = buildCsvReport(input, result, labels);
  assert.ok(csv.includes('"Desk, ""Corner"""'));
  assert.ok(csv.includes('Cargo Van'));
  assert.ok(csv.includes('26 ft Truck'));
  for (const boxType of BOX_ORDER) {
    assert.ok(csv.includes(labels.boxLabels[boxType]));
  }
});

test('clampInt guards NaN and bounds', () => {
  assert.equal(clampInt(Number.NaN, 0, 99), 0);
  assert.equal(clampInt(-5, 0, 99), 0);
  assert.equal(clampInt(150, 0, 99), 99);
  assert.equal(clampInt(3.6, 0, 99), 4);
});
