import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  buildPackingFilename,
  buildPackingTextSummary,
  computePacking,
  convertWeight,
  createDefaultPacking,
  createSamplePacking,
  formatAddressLines,
  formatWeight,
  hasNonWinAnsi,
  isWinAnsiChar,
  LABEL_4X6_DIMENSIONS_PT,
  MAX_FIELD_LENGTH,
  MAX_ITEMS,
  MAX_NOTES_LENGTH,
  MAX_QTY,
  MAX_UNIT_WEIGHT,
  PAPER_DIMENSIONS_PT,
  parseQuantityInput,
  parseWeightInput,
  sanitizeForWinAnsi,
  type CarrierPreset,
  type DocMode,
  type PackingItemInput,
  type PaperSizeId,
  type WeightUnit,
} from '../src/apps/packing-slip-creator/packing.ts';

test('sample packing slip matches worked example exactly', () => {
  const sample = createSamplePacking();
  const res = computePacking(sample);
  if (!res.ok) assert.fail(res.error.code);

  const v = res.value;
  assert.equal(v.lineItemCount, 3);
  assert.equal(v.totalOrdered, 11);
  assert.equal(v.totalShipped, 9);
  assert.equal(v.totalBackordered, 2);
  assert.equal(v.hasBackorder, true);
  assert.equal(v.totalWeight, 2.1);
  assert.equal(v.totalWeightKg, 2.1);
  assert.equal(v.totalWeightLb, 4.63);
  assert.equal(v.displayCarrier, 'UPS');
  assert.equal(v.hasNonWinAnsiText, false);

  assert.equal(v.items[0].qtyBackordered, 0);
  assert.equal(v.items[0].lineWeight, 1.4);
  assert.equal(v.items[1].qtyBackordered, 2);
  assert.equal(v.items[1].lineWeight, 0.6);
  assert.equal(v.items[2].qtyBackordered, 0);
  assert.equal(v.items[2].lineWeight, 0.1);

  assert.deepEqual(v.pageDimensionsPt.slip, PAPER_DIMENSIONS_PT.letter);
  assert.deepEqual(v.pageDimensionsPt.label, LABEL_4X6_DIMENSIONS_PT);
  assert.equal(v.pageDimensionsPt.label.width, 288);
  assert.equal(v.pageDimensionsPt.label.height, 432);
});

test('default packing input computes cleanly', () => {
  const input = createDefaultPacking('2026-12-20');
  const res = computePacking(input);
  if (!res.ok) assert.fail(res.error.code);

  assert.equal(res.value.lineItemCount, 1);
  assert.equal(res.value.totalOrdered, 1);
  assert.equal(res.value.totalShipped, 1);
  assert.equal(res.value.totalBackordered, 0);
  assert.equal(res.value.totalWeightKg, 0);
  assert.equal(res.value.totalWeightLb, 0);
  assert.equal(res.value.hasBackorder, false);
});

test('weight conversion between kg and lb is accurate and handles A4 slip sizing', () => {
  assert.equal(convertWeight(2.1, 'kg', 'lb'), 4.63);
  assert.equal(convertWeight(10, 'lb', 'kg'), 4.54);
  assert.equal(convertWeight(5.556, 'kg', 'kg'), 5.56);
  assert.equal(convertWeight(Number.NaN, 'kg', 'lb'), 0);

  const sample = createSamplePacking();
  sample.weightUnit = 'lb';
  sample.paperSize = 'a4';
  sample.items = [
    {
      id: 'w1',
      sku: 'BOX-1',
      description: 'Parcel',
      qtyOrdered: 2,
      qtyShipped: 2,
      unitWeight: 5,
    },
  ];
  const res = computePacking(sample);
  if (!res.ok) assert.fail(res.error.code);

  assert.equal(res.value.totalWeight, 10);
  assert.equal(res.value.totalWeightLb, 10);
  assert.equal(res.value.totalWeightKg, 4.54);
  assert.deepEqual(res.value.pageDimensionsPt.slip, PAPER_DIMENSIONS_PT.a4);
});

test('custom carrier works when provided and errors when blank', () => {
  const missing = createSamplePacking();
  missing.carrier = 'custom';
  missing.customCarrier = '   ';
  const badRes = computePacking(missing);
  assert.equal(badRes.ok, false);
  if (!badRes.ok) {
    assert.equal(badRes.error.code, 'customCarrierRequired');
  }

  const valid = createSamplePacking();
  valid.carrier = 'custom';
  valid.customCarrier = '  Regional Express  ';
  const okRes = computePacking(valid);
  if (!okRes.ok) assert.fail(okRes.error.code);
  assert.equal(okRes.value.displayCarrier, 'Regional Express');
});

test('validation rejects invalid modes, paper sizes, carriers, units, and text lengths', () => {
  const badMode = createSamplePacking();
  badMode.mode = 'invalid' as DocMode;
  const r1 = computePacking(badMode);
  assert.equal(r1.ok, false);
  if (!r1.ok) assert.equal(r1.error.code, 'invalidMode');

  const badPaper = createSamplePacking();
  badPaper.paperSize = 'tabloid' as PaperSizeId;
  const r2 = computePacking(badPaper);
  assert.equal(r2.ok, false);
  if (!r2.ok) assert.equal(r2.error.code, 'invalidPaperSize');

  const badCarrier = createSamplePacking();
  badCarrier.carrier = 'unknown' as CarrierPreset;
  const r3 = computePacking(badCarrier);
  assert.equal(r3.ok, false);
  if (!r3.ok) assert.equal(r3.error.code, 'invalidCarrier');

  const badUnit = createSamplePacking();
  badUnit.weightUnit = 'oz' as WeightUnit;
  const r4 = computePacking(badUnit);
  assert.equal(r4.ok, false);
  if (!r4.ok) assert.equal(r4.error.code, 'invalidWeightUnit');

  const longField = createSamplePacking();
  longField.shipTo.name = 'A'.repeat(MAX_FIELD_LENGTH + 1);
  const r5 = computePacking(longField);
  assert.equal(r5.ok, false);
  if (!r5.ok) assert.equal(r5.error.code, 'fieldTooLong');

  const longNotes = createSamplePacking();
  longNotes.notes = 'B'.repeat(MAX_NOTES_LENGTH + 1);
  const r6 = computePacking(longNotes);
  assert.equal(r6.ok, false);
  if (!r6.ok) assert.equal(r6.error.code, 'notesTooLong');
});

test('validation rejects invalid item counts, quantities, backorder overflow, and weights', () => {
  const emptyItems = createSamplePacking();
  const emptyList: PackingItemInput[] = [];
  emptyItems.items = emptyList;
  const rEmpty = computePacking(emptyItems);
  assert.equal(rEmpty.ok, false);
  if (!rEmpty.ok) assert.equal(rEmpty.error.code, 'invalidItemsCount');

  const tooMany = createSamplePacking();
  tooMany.items = Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({
    id: `it-${i}`,
    sku: `SKU-${i}`,
    description: 'Item',
    qtyOrdered: 1,
    qtyShipped: 1,
    unitWeight: 0.1,
  }));
  const rMany = computePacking(tooMany);
  assert.equal(rMany.ok, false);
  if (!rMany.ok) assert.equal(rMany.error.code, 'invalidItemsCount');

  const negOrdered = createSamplePacking();
  negOrdered.items[0].qtyOrdered = -1;
  const rOrd = computePacking(negOrdered);
  assert.equal(rOrd.ok, false);
  if (!rOrd.ok) {
    assert.equal(rOrd.error.code, 'invalidQtyOrdered');
    assert.equal(rOrd.error.row, 1);
  }

  const fracOrdered = createSamplePacking();
  fracOrdered.items[0].qtyOrdered = 2.5;
  const rFrac = computePacking(fracOrdered);
  assert.equal(rFrac.ok, false);
  if (!rFrac.ok) assert.equal(rFrac.error.code, 'invalidQtyOrdered');

  const hugeShipped = createSamplePacking();
  hugeShipped.items[1].qtyShipped = MAX_QTY + 1;
  const rHuge = computePacking(hugeShipped);
  assert.equal(rHuge.ok, false);
  if (!rHuge.ok) {
    assert.equal(rHuge.error.code, 'invalidQtyShipped');
    assert.equal(rHuge.error.row, 2);
  }

  const overShipped = createSamplePacking();
  overShipped.items[1].qtyOrdered = 3;
  overShipped.items[1].qtyShipped = 4;
  const rOver = computePacking(overShipped);
  assert.equal(rOver.ok, false);
  if (!rOver.ok) {
    assert.equal(rOver.error.code, 'shippedExceedsOrdered');
    assert.equal(rOver.error.row, 2);
  }

  const badWeight = createSamplePacking();
  badWeight.items[2].unitWeight = MAX_UNIT_WEIGHT + 1;
  const rWt = computePacking(badWeight);
  assert.equal(rWt.ok, false);
  if (!rWt.ok) {
    assert.equal(rWt.error.code, 'invalidUnitWeight');
    assert.equal(rWt.error.row, 3);
  }
});

test('WinAnsi detection and Vietnamese transliteration sanitize cleanly', () => {
  assert.equal(hasNonWinAnsi('Northwind Supply Co. — Order #1'), false);
  assert.equal(hasNonWinAnsi('Phiếu đóng gói — Đơn hàng ₫'), true);

  const sanitized = sanitizeForWinAnsi('Đường Lê Lợi, Hà Nội — 50.000₫');
  assert.equal(sanitized, 'Duong Lê Loi, Hà Noi — 50.000VND');
  for (const ch of sanitized) {
    assert.equal(isWinAnsiChar(ch), true);
  }

  const sample = createSamplePacking();
  sample.shipTo.name = 'Nguyễn Minh Đức';
  const res = computePacking(sample);
  if (!res.ok) assert.fail(res.error.code);
  assert.equal(res.value.hasNonWinAnsiText, true);
});

test('filename builder sanitizes order number per mode', () => {
  assert.equal(buildPackingFilename('slip', 'ORD-2026-4812'), 'packing-slip-ord-2026-4812.pdf');
  assert.equal(buildPackingFilename('label', ' #4812 / A '), 'shipping-label-4812-a.pdf');
  assert.equal(buildPackingFilename('both', '   '), 'packing-and-label.pdf');
});

test('address formatter skips blank lines and text summary includes key totals', () => {
  const lines = formatAddressLines({
    name: '  Maya Lin  ',
    company: '',
    street: '740 Harbor Blvd',
    cityStatePostal: 'Portland, OR 97209',
    country: '   ',
    phone: '+1 (503) 555-0142',
  });
  assert.deepEqual(lines, ['Maya Lin', '740 Harbor Blvd', 'Portland, OR 97209', '+1 (503) 555-0142']);

  const sample = createSamplePacking();
  const res = computePacking(sample);
  if (!res.ok) assert.fail(res.error.code);

  const summary = buildPackingTextSummary(sample, res.value, {
    heading: 'Packing slip',
    orderNo: 'Order #',
    shipDate: 'Ship date',
    carrier: 'Carrier',
    carrierName: 'UPS',
    trackingNo: 'Tracking #',
    packageNo: 'Package #',
    shipFrom: 'Ship from',
    shipTo: 'Ship to',
    items: 'Line items',
    sku: 'SKU',
    ordered: 'Ordered',
    shipped: 'Shipped',
    backordered: 'Backord.',
    weight: 'Ship wt.',
    totalShipped: 'Units shipped',
    totalBackordered: 'Backordered',
    totalWeight: 'Package weight',
    notes: 'Notes',
    defaultItem: 'Item',
  });

  assert.match(summary, /PACKING SLIP/);
  assert.match(summary, /Order #: ORD-2026-4812/);
  assert.match(summary, /Tracking #: 1Z999AA10123456784/);
  assert.match(summary, /\[FLT-20\] Unbleached paper filters/);
  assert.match(summary, /Units shipped: 9/);
  assert.match(summary, /Backordered: 2/);
  assert.match(summary, /Package weight: 2\.10 kg \(4\.63 lb\)/);
  assert.match(summary, /Returns accepted within 30 days\./);
});

test('quantity text is whole digits, and anything else is an error rather than 0 or 1', () => {
  assert.equal(parseQuantityInput(' 12 '), 12);
  assert.equal(parseQuantityInput('0'), 0);
  assert.equal(parseQuantityInput('-1'), -1);
  for (const raw of ['', '1.000', '1,000', '2.5', '1e3', 'abc']) {
    assert.ok(Number.isNaN(parseQuantityInput(raw)), raw);
  }

  const sample = createSamplePacking();
  sample.items[0].qtyShipped = parseQuantityInput('');
  const res = computePacking(sample);
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.error.code, 'invalidQtyShipped');
});

test('unit weight accepts a decimal comma and refuses an ambiguous thousands comma', () => {
  assert.equal(parseWeightInput('0.35'), 0.35);
  assert.equal(parseWeightInput('0,35'), 0.35);
  assert.equal(parseWeightInput('0,350'), 0.35);
  assert.equal(parseWeightInput('0.'), 0);
  assert.equal(parseWeightInput(',5'), 0.5);
  assert.equal(parseWeightInput(''), 0);
  for (const raw of ['1,250', '1,000.5', '1.000,5', '1e3', 'abc']) {
    assert.ok(Number.isNaN(parseWeightInput(raw)), raw);
  }

  const sample = createSamplePacking();
  sample.items[1].unitWeight = parseWeightInput('1,250');
  const res = computePacking(sample);
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.error.code, 'invalidUnitWeight');
});

test('a single line shows the same weight as the package total', () => {
  for (const unitWeight of [1.005, 1.0045, 0.125, 2]) {
    const sample = createSamplePacking();
    sample.items = [{ ...sample.items[0], qtyOrdered: 1, qtyShipped: 1, unitWeight }];
    const res = computePacking(sample);
    if (!res.ok) assert.fail(res.error.code);
    assert.equal(
      formatWeight(res.value.items[0].lineWeight, 'kg'),
      formatWeight(res.value.totalWeightKg, 'kg'),
      String(unitWeight),
    );
  }
});

test('the package total equals the sum of the line weights the slip prints', () => {
  const sample = createSamplePacking();
  sample.items = [
    { id: 'w1', sku: 'BOX-A', description: 'Parcel', qtyOrdered: 1, qtyShipped: 1, unitWeight: 0.125 },
    { id: 'w2', sku: 'BOX-B', description: 'Parcel', qtyOrdered: 1, qtyShipped: 1, unitWeight: 0.125 },
  ];
  const res = computePacking(sample);
  if (!res.ok) assert.fail(res.error.code);

  assert.deepEqual(
    res.value.items.map((item) => item.lineWeight),
    [0.13, 0.13],
  );
  assert.equal(res.value.totalWeight, 0.26);
  assert.equal(res.value.totalWeightKg, 0.26);
  assert.equal(res.value.totalWeightLb, 0.57);
});

test('the prefilled package number takes the wording the page passes in', () => {
  assert.equal(createSamplePacking().packageNumber, '1 of 1');
  assert.equal(createDefaultPacking('2027-01-01').packageNumber, '1 of 1');
  assert.equal(createSamplePacking('1 von 1').packageNumber, '1 von 1');
  assert.equal(createDefaultPacking('2027-01-01', '1 sur 1').packageNumber, '1 sur 1');
});

test('a duplicated row with an invalid number starts with an empty draft, not NaN', () => {
  const source = readFileSync(
    new URL('../src/apps/packing-slip-creator/App.tsx', import.meta.url),
    'utf8',
  );
  assert.match(source, /useState\(\(\) => \(Number\.isNaN\(value\) \? '' : String\(value\)\)\)/);
});
