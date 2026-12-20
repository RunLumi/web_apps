import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildReceiptFilename,
  buildReceiptTextSummary,
  computeReceipt,
  createDefaultReceipt,
  createSampleReceipt,
  formatMoney,
  hasNonWinAnsi,
  MAX_ITEMS,
  normalizeHexColor,
  numberToWords,
  PAPER_DIMENSIONS_PT,
  parseHexColor,
  sanitizeForWinAnsi,
} from '../src/apps/cash-receipt-generator/receipt.ts';

test('sample receipt matches the documented worked example exactly', () => {
  const sample = createSampleReceipt();
  const res = computeReceipt(sample);
  if (!res.ok) assert.fail(`Expected valid sample receipt, got ${res.error.code}`);

  const totals = res.value;
  assert.equal(totals.currencySymbol, '$');
  assert.equal(totals.currencyDecimals, 2);
  assert.equal(totals.items.length, 2);
  assert.equal(totals.items[0].lineTotal, 100);
  assert.equal(totals.items[1].lineTotal, 30);
  assert.equal(totals.subtotal, 130);
  assert.equal(totals.discountAmount, 13);
  assert.equal(totals.taxableSubtotal, 117);
  assert.equal(totals.taxAmount, 5.85);
  assert.equal(totals.grandTotal, 122.85);
  assert.equal(totals.amountPaid, 130);
  assert.equal(totals.balanceDue, 0);
  assert.equal(totals.changeDue, 7.15);
  assert.equal(totals.isPaidInFull, true);
  assert.equal(totals.amountInWords, 'One hundred twenty-two dollars and 85/100');
  assert.equal(totals.hasNonWinAnsiText, false);
  assert.deepEqual(totals.paperDimensionsPt, PAPER_DIMENSIONS_PT.letter);
});

test('fixed discount caps at subtotal and computes balance due accurately', () => {
  const input = createDefaultReceipt('2026-12-20');
  input.items = [{ id: '1', description: 'Desk lamp', qty: 2, unitPrice: 40 }];
  input.discountType = 'fixed';
  input.discountValue = 15;
  input.taxPercent = 10;
  input.amountPaid = 50;

  const res = computeReceipt(input);
  if (!res.ok) assert.fail(`Unexpected error: ${res.error.code}`);

  assert.equal(res.value.subtotal, 80);
  assert.equal(res.value.discountAmount, 15);
  assert.equal(res.value.taxableSubtotal, 65);
  assert.equal(res.value.taxAmount, 6.5);
  assert.equal(res.value.grandTotal, 71.5);
  assert.equal(res.value.balanceDue, 21.5);
  assert.equal(res.value.changeDue, 0);
  assert.equal(res.value.isPaidInFull, false);

  // Oversized fixed discount clamps to subtotal
  input.discountValue = 500;
  input.amountPaid = 0;
  const clamped = computeReceipt(input);
  if (!clamped.ok) assert.fail(`Unexpected error: ${clamped.error.code}`);
  assert.equal(clamped.value.discountAmount, 80);
  assert.equal(clamped.value.taxableSubtotal, 0);
  assert.equal(clamped.value.taxAmount, 0);
  assert.equal(clamped.value.grandTotal, 0);
  assert.equal(clamped.value.isPaidInFull, true);
});

test('0-decimal currencies (VND and JPY) format and compute without fractions', () => {
  const vnd = createDefaultReceipt();
  vnd.currencyPreset = 'VND';
  vnd.seller.name = 'Cửa hàng Minh Anh';
  vnd.items = [{ id: 'v1', description: 'Cà phê rang xay', qty: 3, unitPrice: 85000 }];
  vnd.taxPercent = 8;
  vnd.amountPaid = 300000;
  vnd.paperSize = 'a4';

  const res = computeReceipt(vnd);
  if (!res.ok) assert.fail(`Unexpected error: ${res.error.code}`);

  assert.equal(res.value.currencySymbol, '₫');
  assert.equal(res.value.currencyDecimals, 0);
  assert.equal(res.value.currencySuffix, true);
  assert.equal(res.value.subtotal, 255000);
  assert.equal(res.value.taxAmount, 20400);
  assert.equal(res.value.grandTotal, 275400);
  assert.equal(res.value.changeDue, 24600);
  assert.equal(res.value.hasNonWinAnsiText, true);
  assert.deepEqual(res.value.paperDimensionsPt, PAPER_DIMENSIONS_PT.a4);
  assert.equal(
    formatMoney(res.value.grandTotal, res.value.currencySymbol, res.value.currencyDecimals, true),
    '275,400 ₫',
  );
  assert.equal(
    res.value.amountInWords,
    'Two hundred seventy-five thousand four hundred dong',
  );

  const jpy = createDefaultReceipt();
  jpy.currencyPreset = 'JPY';
  jpy.items = [{ id: 'j1', description: 'Tea set', qty: 2, unitPrice: 1250 }];
  const jpyRes = computeReceipt(jpy);
  if (!jpyRes.ok) assert.fail(`Unexpected error: ${jpyRes.error.code}`);
  assert.equal(formatMoney(jpyRes.value.grandTotal, '¥', 0, false), '¥2,500');
  assert.equal(jpyRes.value.amountInWords, 'Two thousand five hundred yen');
});

test('custom currency code and symbol formatting', () => {
  const input = createDefaultReceipt();
  input.currencyPreset = 'custom';
  input.customCurrency = 'CHF';
  input.items = [{ id: '1', description: 'Repair', qty: 1, unitPrice: 45.5 }];
  const res = computeReceipt(input);
  if (!res.ok) assert.fail(`Unexpected error: ${res.error.code}`);
  assert.equal(res.value.currencySymbol, 'CHF ');
  assert.equal(formatMoney(45.5, res.value.currencySymbol, 2, false), 'CHF 45.50');
  assert.equal(res.value.amountInWords, 'Forty-five and 50/100');

  input.customCurrency = '   ';
  const bad = computeReceipt(input);
  if (bad.ok) assert.fail('Expected invalidCurrency error');
  assert.equal(bad.error.code, 'invalidCurrency');
});

test('numberToWords handles zero, singular, plural, large amounts, and rounding', () => {
  assert.equal(numberToWords(0, 'USD'), 'Zero dollars and 00/100');
  assert.equal(numberToWords(1, 'USD'), 'One dollar and 00/100');
  assert.equal(numberToWords(1, 'EUR'), 'One euro and 00/100');
  assert.equal(numberToWords(2.05, 'GBP'), 'Two pounds and 05/100');
  assert.equal(numberToWords(125.5, 'USD'), 'One hundred twenty-five dollars and 50/100');
  assert.equal(numberToWords(1000019.99, 'USD'), 'One million nineteen dollars and 99/100');
  assert.equal(numberToWords(1, 'VND'), 'One dong');
  assert.equal(numberToWords(0, 'JPY'), 'Zero yen');
  assert.equal(numberToWords(19.999, 'USD'), 'Twenty dollars and 00/100');
});

test('WinAnsi detection and transliteration preserve supported chars and clean Vietnamese', () => {
  assert.equal(hasNonWinAnsi('Hello €100 £50 ¥200 — café'), false);
  assert.equal(hasNonWinAnsi('Nguyễn Văn Đạt'), true);
  assert.equal(hasNonWinAnsi('500,000 ₫'), true);

  assert.equal(sanitizeForWinAnsi('Nguyễn Văn Đạt'), 'Nguyen Van Dat');
  assert.equal(sanitizeForWinAnsi('500,000 ₫'), '500,000 VND');
  assert.equal(sanitizeForWinAnsi('€120.00 · café'), '€120.00 · café');
  assert.equal(sanitizeForWinAnsi('a → b ≤ c'), 'a -> b <= c');
});

test('hex color normalization and parsing', () => {
  assert.equal(normalizeHexColor(' #1E3A8A '), '#1e3a8a');
  assert.equal(normalizeHexColor('065f46'), '#065f46');
  assert.equal(normalizeHexColor('#12345'), null);
  assert.equal(normalizeHexColor('blue'), null);

  const parsed = parseHexColor('#ff8000');
  assert.ok(parsed);
  assert.equal(parsed.r, 1);
  assert.ok(Math.abs(parsed.g - 128 / 255) < 1e-6);
  assert.equal(parsed.b, 0);
});

test('filename sanitization and plain-text summary builder', () => {
  assert.equal(buildReceiptFilename('RCP-2026-0042'), 'receipt-rcp-2026-0042.pdf');
  assert.equal(buildReceiptFilename('  No.# 12 / A  '), 'receipt-no-12-a.pdf');
  assert.equal(buildReceiptFilename('   '), 'cash-receipt.pdf');

  const sample = createSampleReceipt();
  const res = computeReceipt(sample);
  if (!res.ok) assert.fail(`Unexpected error: ${res.error.code}`);

  const summary = buildReceiptTextSummary(sample, res.value, {
    heading: 'Cash receipt',
    receiptNo: 'Receipt #',
    date: 'Date',
    paymentMethod: 'Payment method',
    paymentMethodName: 'Cash',
    receivedBy: 'Received by',
    receivedFrom: 'Received from',
    items: 'Line items',
    qty: 'Qty',
    unitPrice: 'Unit price',
    lineTotal: 'Line total',
    subtotal: 'Subtotal',
    discount: 'Discount',
    tax: 'Tax',
    grandTotal: 'Grand total',
    amountPaid: 'Amount paid',
    balanceDue: 'Balance due',
    changeDue: 'Change due',
    amountInWords: 'Amount in words',
    notes: 'Notes',
  });

  assert.match(summary, /CASH RECEIPT/);
  assert.match(summary, /RCP-2026-0042/);
  assert.match(summary, /Harbor Studio LLC/);
  assert.match(summary, /Elena Morales/);
  assert.match(summary, /\$122\.85/);
  assert.match(summary, /\$7\.15/);
  assert.match(summary, /One hundred twenty-two dollars and 85\/100/);
});

test('validation rejects invalid bounds cleanly', () => {
  const emptyItems = createDefaultReceipt();
  emptyItems.items = [];
  const r1 = computeReceipt(emptyItems);
  if (r1.ok) assert.fail('Expected invalidItemsCount');
  assert.equal(r1.error.code, 'invalidItemsCount');

  const tooManyItems = createDefaultReceipt();
  tooManyItems.items = Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({
    id: `i-${i}`,
    description: 'x',
    qty: 1,
    unitPrice: 1,
  }));
  const r2 = computeReceipt(tooManyItems);
  if (r2.ok) assert.fail('Expected invalidItemsCount');
  assert.equal(r2.error.code, 'invalidItemsCount');

  const badQty = createDefaultReceipt();
  badQty.items[0].qty = -1;
  const r3 = computeReceipt(badQty);
  if (r3.ok) assert.fail('Expected invalidQty');
  assert.equal(r3.error.code, 'invalidQty');
  assert.equal(r3.error.row, 1);

  const badPrice = createDefaultReceipt();
  badPrice.items[0].unitPrice = Number.NaN;
  const r4 = computeReceipt(badPrice);
  if (r4.ok) assert.fail('Expected invalidUnitPrice');
  assert.equal(r4.error.code, 'invalidUnitPrice');

  const badTax = createDefaultReceipt();
  badTax.taxPercent = 120;
  const r5 = computeReceipt(badTax);
  if (r5.ok) assert.fail('Expected invalidTax');
  assert.equal(r5.error.code, 'invalidTax');

  const badDiscPct = createDefaultReceipt();
  badDiscPct.discountType = 'percent';
  badDiscPct.discountValue = 105;
  const r6 = computeReceipt(badDiscPct);
  if (r6.ok) assert.fail('Expected invalidDiscountPercent');
  assert.equal(r6.error.code, 'invalidDiscountPercent');

  const badColor = createDefaultReceipt();
  badColor.accentColor = 'not-a-color';
  const r7 = computeReceipt(badColor);
  if (r7.ok) assert.fail('Expected invalidColor');
  assert.equal(r7.error.code, 'invalidColor');

  const longNotes = createDefaultReceipt();
  longNotes.notes = 'a'.repeat(601);
  const r8 = computeReceipt(longNotes);
  if (r8.ok) assert.fail('Expected notesTooLong');
  assert.equal(r8.error.code, 'notesTooLong');

  const longField = createDefaultReceipt();
  longField.seller.name = 'b'.repeat(201);
  const r9 = computeReceipt(longField);
  if (r9.ok) assert.fail('Expected fieldTooLong');
  assert.equal(r9.error.code, 'fieldTooLong');
});
