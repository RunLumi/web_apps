import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildInvoiceCsv,
  calculateInvoice,
  calculateSingleTax,
  DEFAULT_INVOICE_LINES,
  DEFAULT_SINGLE_INPUT,
  escapeCsvCell,
  MAX_AMOUNT,
  MAX_INVOICE_LINES,
  TAX_PRESETS,
  type InvoiceCsvHeaders,
} from '../src/apps/vat-gst-tax-calculator/tax.ts';

const CSV_HEADERS: InvoiceCsvHeaders = {
  colLine: '#',
  colDescription: 'Description',
  colQuantity: 'Qty',
  colUnitPrice: 'Unit price',
  colTaxRate: 'Tax %',
  colNet: 'Net',
  colTax: 'Tax',
  colGross: 'Gross',
  bucketHeading: 'Tax buckets',
  colLinesCount: 'Lines',
  subtotalNetLabel: 'Subtotal net',
  totalTaxLabel: 'Total tax',
  grandTotalLabel: 'Grand total',
};

test('add tax 100 + 20% = 120 and extract round-trips cleanly', () => {
  const added = calculateSingleTax({
    ...DEFAULT_SINGLE_INPUT,
    mode: 'add',
    amount: 100,
    primaryRatePct: 20,
  });
  assert.equal(added.ok, true);
  assert.equal(added.value.taxableNet, 100);
  assert.equal(added.value.totalTax, 20);
  assert.equal(added.value.finalGross, 120);
  assert.equal(added.value.effectiveRatePct, 20);

  const extracted = calculateSingleTax({
    ...DEFAULT_SINGLE_INPUT,
    mode: 'extract',
    amount: added.value.finalGross,
    primaryRatePct: 20,
  });
  assert.equal(extracted.ok, true);
  assert.ok(Math.abs(extracted.value.taxableNet - 100) < 1e-9);
  assert.ok(Math.abs(extracted.value.totalTax - 20) < 1e-9);
  assert.equal(extracted.value.finalGross, 120);
});

test('extract 120 incl 20% VAT equals 100 net + 20 tax and highlights 96 trap', () => {
  const res = calculateSingleTax({
    ...DEFAULT_SINGLE_INPUT,
    mode: 'extract',
    amount: 120,
    primaryRatePct: 20,
  });
  assert.equal(res.ok, true);
  assert.ok(Math.abs(res.value.taxableNet - 100) < 1e-9);
  assert.ok(Math.abs(res.value.totalTax - 20) < 1e-9);
  assert.ok(Math.abs(res.value.naiveWrongNet - 96) < 1e-9);
  assert.ok(Math.abs(res.value.naiveWrongTax - 24) < 1e-9);
  assert.ok(Math.abs(res.value.trapGap - 4) < 1e-9);
});

test('round-trip across all country presets', () => {
  for (const preset of TAX_PRESETS) {
    const net = 250;
    const added = calculateSingleTax({
      ...DEFAULT_SINGLE_INPUT,
      mode: 'add',
      amount: net,
      primaryRatePct: preset.ratePct,
    });
    assert.equal(added.ok, true);

    const extracted = calculateSingleTax({
      ...DEFAULT_SINGLE_INPUT,
      mode: 'extract',
      amount: added.value.finalGross,
      primaryRatePct: preset.ratePct,
    });
    assert.equal(extracted.ok, true);
    assert.ok(Math.abs(extracted.value.taxableNet - net) < 1e-9);
  }
});

test('two-tier additive vs compound tax math and reverse extraction', () => {
  const additive = calculateSingleTax({
    ...DEFAULT_SINGLE_INPUT,
    mode: 'add',
    amount: 100,
    primaryRatePct: 5,
    secondaryEnabled: true,
    secondaryRatePct: 10,
    stackMode: 'additive',
  });
  assert.equal(additive.ok, true);
  assert.ok(Math.abs(additive.value.primaryTax - 5) < 1e-9);
  assert.ok(Math.abs(additive.value.secondaryTax - 10) < 1e-9);
  assert.ok(Math.abs(additive.value.totalTax - 15) < 1e-9);
  assert.ok(Math.abs(additive.value.finalGross - 115) < 1e-9);
  assert.ok(Math.abs(additive.value.effectiveRatePct - 15) < 1e-9);

  const compound = calculateSingleTax({
    ...DEFAULT_SINGLE_INPUT,
    mode: 'add',
    amount: 100,
    primaryRatePct: 5,
    secondaryEnabled: true,
    secondaryRatePct: 10,
    stackMode: 'compound',
  });
  assert.equal(compound.ok, true);
  assert.ok(Math.abs(compound.value.primaryTax - 5) < 1e-9);
  assert.ok(Math.abs(compound.value.secondaryTax - 10.5) < 1e-9);
  assert.ok(Math.abs(compound.value.totalTax - 15.5) < 1e-9);
  assert.ok(Math.abs(compound.value.finalGross - 115.5) < 1e-9);
  assert.ok(Math.abs(compound.value.effectiveRatePct - 15.5) < 1e-9);

  const compoundExtract = calculateSingleTax({
    ...DEFAULT_SINGLE_INPUT,
    mode: 'extract',
    amount: 115.5,
    primaryRatePct: 5,
    secondaryEnabled: true,
    secondaryRatePct: 10,
    stackMode: 'compound',
  });
  assert.equal(compoundExtract.ok, true);
  assert.ok(Math.abs(compoundExtract.value.taxableNet - 100) < 1e-9);
  assert.ok(Math.abs(compoundExtract.value.primaryTax - 5) < 1e-9);
  assert.ok(Math.abs(compoundExtract.value.secondaryTax - 10.5) < 1e-9);
});

test('discount before-tax vs after-tax ordering', () => {
  const fixedBefore = calculateSingleTax({
    ...DEFAULT_SINGLE_INPUT,
    mode: 'add',
    amount: 100,
    primaryRatePct: 20,
    discountType: 'fixed',
    discountValue: 10,
    discountOrder: 'before-tax',
  });
  assert.equal(fixedBefore.ok, true);
  assert.ok(Math.abs(fixedBefore.value.taxableNet - 90) < 1e-9);
  assert.ok(Math.abs(fixedBefore.value.totalTax - 18) < 1e-9);
  assert.ok(Math.abs(fixedBefore.value.finalGross - 108) < 1e-9);

  const fixedAfter = calculateSingleTax({
    ...DEFAULT_SINGLE_INPUT,
    mode: 'add',
    amount: 100,
    primaryRatePct: 20,
    discountType: 'fixed',
    discountValue: 10,
    discountOrder: 'after-tax',
  });
  assert.equal(fixedAfter.ok, true);
  assert.ok(Math.abs(fixedAfter.value.taxableNet - 100) < 1e-9);
  assert.ok(Math.abs(fixedAfter.value.totalTax - 20) < 1e-9);
  assert.ok(Math.abs(fixedAfter.value.grossBeforeDiscount - 120) < 1e-9);
  assert.ok(Math.abs(fixedAfter.value.finalGross - 110) < 1e-9);

  const pctBefore = calculateSingleTax({
    ...DEFAULT_SINGLE_INPUT,
    mode: 'add',
    amount: 100,
    primaryRatePct: 20,
    discountType: 'percent',
    discountValue: 10,
    discountOrder: 'before-tax',
  });
  const pctAfter = calculateSingleTax({
    ...DEFAULT_SINGLE_INPUT,
    mode: 'add',
    amount: 100,
    primaryRatePct: 20,
    discountType: 'percent',
    discountValue: 10,
    discountOrder: 'after-tax',
  });
  assert.equal(pctBefore.ok, true);
  assert.equal(pctAfter.ok, true);
  assert.ok(Math.abs(pctBefore.value.totalTax - 18) < 1e-9);
  assert.ok(Math.abs(pctAfter.value.totalTax - 20) < 1e-9);
  assert.ok(Math.abs(pctBefore.value.finalGross - 108) < 1e-9);
  assert.ok(Math.abs(pctAfter.value.finalGross - 108) < 1e-9);
});

test('multi-line invoice bucket totals match worked example', () => {
  const res = calculateInvoice(DEFAULT_INVOICE_LINES);
  assert.equal(res.ok, true);
  assert.equal(res.value.subtotalNet, 310);
  assert.equal(res.value.totalTax, 43);
  assert.equal(res.value.grandTotal, 353);
  assert.equal(res.value.buckets.length, 3);
  assert.deepEqual(
    res.value.buckets.map((b) => [b.taxRatePct, b.netAmount, b.taxAmount, b.grossAmount]),
    [
      [20, 200, 40, 240],
      [5, 60, 3, 63],
      [0, 50, 0, 50],
    ],
  );
});

test('multi-line invoice merges duplicate tax rate buckets', () => {
  const res = calculateInvoice([
    { id: '1', description: 'A', quantity: 1, unitPrice: 100, taxRatePct: 20 },
    { id: '2', description: 'B', quantity: 2, unitPrice: 25, taxRatePct: 20 },
    { id: '3', description: 'C', quantity: 1, unitPrice: 50, taxRatePct: 0 },
  ]);
  assert.equal(res.ok, true);
  assert.equal(res.value.buckets.length, 2);
  assert.equal(res.value.buckets[0].taxRatePct, 20);
  assert.equal(res.value.buckets[0].lineCount, 2);
  assert.equal(res.value.buckets[0].netAmount, 150);
  assert.equal(res.value.buckets[0].taxAmount, 30);
  assert.equal(res.value.buckets[0].grossAmount, 180);
  assert.equal(res.value.grandTotal, 230);
});

test('CSV escaping prevents formula injection and quotes special characters', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+cmd|calc'), "'+cmd|calc");
  assert.equal(escapeCsvCell('-10+2'), "'-10+2");
  assert.equal(escapeCsvCell('@IMPORT'), "'@IMPORT");
  assert.equal(escapeCsvCell('Widget, "Pro"'), '"Widget, ""Pro"""');
  assert.equal(escapeCsvCell('=1+1,test'), '"\'=1+1,test"');

  const inv = calculateInvoice([
    { id: '1', description: '=HYPERLINK("http://x")', quantity: 1, unitPrice: 100, taxRatePct: 10 },
  ]);
  assert.equal(inv.ok, true);
  const csv = buildInvoiceCsv(inv.value, CSV_HEADERS);
  assert.ok(csv.includes('"\'=HYPERLINK(""http://x"")"'));
  assert.ok(csv.includes('Grand total,110.00'));
});

test('validation guards reject invalid, negative, and out-of-range inputs', () => {
  assert.deepEqual(
    calculateSingleTax({ ...DEFAULT_SINGLE_INPUT, amount: Number.NaN }),
    { ok: false, error: 'invalidNumber' },
  );
  assert.deepEqual(
    calculateSingleTax({ ...DEFAULT_SINGLE_INPUT, amount: -1 }),
    { ok: false, error: 'negativeAmount' },
  );
  assert.deepEqual(
    calculateSingleTax({ ...DEFAULT_SINGLE_INPUT, amount: MAX_AMOUNT + 1 }),
    { ok: false, error: 'amountOutOfRange' },
  );
  assert.deepEqual(
    calculateSingleTax({ ...DEFAULT_SINGLE_INPUT, primaryRatePct: -5 }),
    { ok: false, error: 'rateOutOfRange' },
  );
  assert.deepEqual(
    calculateSingleTax({ ...DEFAULT_SINGLE_INPUT, primaryRatePct: 101 }),
    { ok: false, error: 'rateOutOfRange' },
  );
  assert.deepEqual(
    calculateSingleTax({
      ...DEFAULT_SINGLE_INPUT,
      discountType: 'fixed',
      discountValue: 150,
      discountOrder: 'before-tax',
    }),
    { ok: false, error: 'discountExceedsAmount' },
  );
  assert.deepEqual(
    calculateSingleTax({
      ...DEFAULT_SINGLE_INPUT,
      discountType: 'percent',
      discountValue: 120,
    }),
    { ok: false, error: 'discountOutOfRange' },
  );
  assert.deepEqual(calculateInvoice([]), { ok: false, error: 'noLines' });
  assert.deepEqual(
    calculateInvoice(
      Array.from({ length: MAX_INVOICE_LINES + 1 }, (_, i) => ({
        id: `l-${i}`,
        description: '',
        quantity: 1,
        unitPrice: 10,
        taxRatePct: 10,
      })),
    ),
    { ok: false, error: 'tooManyLines' },
  );
  assert.deepEqual(
    calculateInvoice([{ id: '1', description: '', quantity: 0, unitPrice: 10, taxRatePct: 10 }]),
    { ok: false, error: 'invalidQuantity' },
  );
  assert.deepEqual(
    calculateInvoice([{ id: '1', description: '', quantity: 1, unitPrice: -5, taxRatePct: 10 }]),
    { ok: false, error: 'negativeAmount' },
  );
});

test('zero amount and zero tax rate boundaries compute cleanly without NaN', () => {
  const zeroAmount = calculateSingleTax({
    ...DEFAULT_SINGLE_INPUT,
    mode: 'extract',
    amount: 0,
    primaryRatePct: 20,
  });
  assert.equal(zeroAmount.ok, true);
  assert.equal(zeroAmount.value.taxableNet, 0);
  assert.equal(zeroAmount.value.totalTax, 0);
  assert.equal(zeroAmount.value.netShareFraction, 1);

  const zeroRate = calculateSingleTax({
    ...DEFAULT_SINGLE_INPUT,
    mode: 'extract',
    amount: 50,
    primaryRatePct: 0,
  });
  assert.equal(zeroRate.ok, true);
  assert.equal(zeroRate.value.taxableNet, 50);
  assert.equal(zeroRate.value.totalTax, 0);
  assert.equal(zeroRate.value.trapGap, 0);
});
