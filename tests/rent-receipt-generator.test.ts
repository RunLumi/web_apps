import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  buildRentReceiptFilename,
  buildRentReceiptSummary,
  computeRentReceipt,
  createDefaultRentReceipt,
  createSampleRentReceipt,
  CURRENCY_META,
  formatMoney,
  getMonthRange,
  getNextMonthUpdate,
  hasNonWinAnsi,
  incrementReceiptNumber,
  isValidIsoDate,
  MAX_ADDONS,
  MAX_AMOUNT,
  MAX_FIELD_LENGTH,
  MAX_NOTES_LENGTH,
  numberToWordsEn,
  numberToWordsVi,
  sanitizeForWinAnsi,
  shiftMonthPeriod,
} from '../src/apps/rent-receipt-generator/receipt.ts';

test('worked sample receipt matches exact totals, status, and words (EN & VI)', () => {
  const sample = createSampleRentReceipt();
  const res = computeRentReceipt(sample, 'en');
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.value.baseRent, 1850);
  assert.equal(res.value.chargesTotal, 1975);
  assert.equal(res.value.creditsTotal, 50);
  assert.equal(res.value.currentPeriodTotal, 1925);
  assert.equal(res.value.previousBalance, 0);
  assert.equal(res.value.totalDue, 1925);
  assert.equal(res.value.amountPaid, 1925);
  assert.equal(res.value.remainingBalance, 0);
  assert.equal(res.value.creditBalance, 0);
  assert.equal(res.value.paymentStatus, 'paidInFull');
  assert.equal(
    res.value.amountInWordsEn,
    'One thousand nine hundred twenty-five dollars and 00/100',
  );
  assert.equal(
    res.value.amountInWordsVi,
    'Một nghìn chín trăm hai mươi lăm đô la Mỹ chẵn',
  );
  assert.equal(
    buildRentReceiptFilename(sample.receiptNumber, sample.periodFrom),
    'rent-receipt-rr-2026-05.pdf',
  );
});

test('partial payment and overpayment/credit statuses', () => {
  const partialInput = {
    ...createSampleRentReceipt(),
    amountPaid: 1500,
  };
  const partialRes = computeRentReceipt(partialInput, 'en');
  assert.equal(partialRes.ok, true);
  if (!partialRes.ok) return;
  assert.equal(partialRes.value.paymentStatus, 'partial');
  assert.equal(partialRes.value.remainingBalance, 425);
  assert.equal(partialRes.value.creditBalance, 0);

  const overpaidInput = {
    ...createSampleRentReceipt(),
    amountPaid: 2000,
  };
  const overpaidRes = computeRentReceipt(overpaidInput, 'en');
  assert.equal(overpaidRes.ok, true);
  if (!overpaidRes.ok) return;
  assert.equal(overpaidRes.value.paymentStatus, 'overpaid');
  assert.equal(overpaidRes.value.remainingBalance, 0);
  assert.equal(overpaidRes.value.creditBalance, 75);
});

test('previous balance supports prior debt and prior credit', () => {
  const debtRes = computeRentReceipt(
    { ...createSampleRentReceipt(), previousBalance: 200, amountPaid: 2125 },
    'en',
  );
  assert.equal(debtRes.ok, true);
  if (!debtRes.ok) return;
  assert.equal(debtRes.value.totalDue, 2125);
  assert.equal(debtRes.value.remainingBalance, 0);
  assert.equal(debtRes.value.paymentStatus, 'paidInFull');

  const creditRes = computeRentReceipt(
    { ...createSampleRentReceipt(), previousBalance: -125, amountPaid: 1800 },
    'en',
  );
  assert.equal(creditRes.ok, true);
  if (!creditRes.ok) return;
  assert.equal(creditRes.value.totalDue, 1800);
  assert.equal(creditRes.value.paymentStatus, 'paidInFull');
});

test('formats all 7 currencies accurately', () => {
  assert.equal(formatMoney(1925, CURRENCY_META.USD), '$1,925.00');
  assert.equal(formatMoney(1250.5, CURRENCY_META.EUR), '€1,250.50');
  assert.equal(formatMoney(980, CURRENCY_META.GBP), '£980.00');
  assert.equal(formatMoney(2100, CURRENCY_META.CAD), 'CA$2,100.00');
  assert.equal(formatMoney(640.25, CURRENCY_META.AUD), 'A$640.25');
  assert.equal(formatMoney(15000000, CURRENCY_META.VND), '15,000,000 ₫');
  assert.equal(formatMoney(15000000, CURRENCY_META.VND, true), '15,000,000 VND');
  assert.equal(formatMoney(3200, CURRENCY_META.SGD), 'S$3,200.00');
});

test('number-to-words edge cases in English and Vietnamese', () => {
  assert.equal(numberToWordsEn(0, 'USD'), 'Zero dollars and 00/100');
  assert.equal(numberToWordsEn(1, 'USD'), 'One dollar and 00/100');
  assert.equal(numberToWordsEn(15000000, 'VND'), 'Fifteen million dong');
  assert.equal(numberToWordsEn(1234.56, 'GBP'), 'One thousand two hundred thirty-four pounds and 56/100');

  assert.equal(numberToWordsVi(0, 'VND'), 'Không đồng chẵn');
  assert.equal(numberToWordsVi(15000000, 'VND'), 'Mười lăm triệu đồng chẵn');
  assert.equal(numberToWordsVi(105, 'USD'), 'Một trăm lẻ năm đô la Mỹ chẵn');
  assert.equal(numberToWordsVi(21.5, 'USD'), 'Hai mươi mốt đô la Mỹ và năm mươi xu');
  assert.equal(numberToWordsVi(24, 'EUR'), 'Hai mươi tư euro chẵn');
});

test('date, leap year, receipt number increment, and next-month helpers', () => {
  assert.equal(isValidIsoDate('2028-02-29'), true);
  assert.equal(isValidIsoDate('2026-02-29'), false);
  assert.deepEqual(getMonthRange(2028, 2), { from: '2028-02-01', to: '2028-02-29' });
  assert.deepEqual(shiftMonthPeriod('2026-12-15', 1), { from: '2027-01-01', to: '2027-01-31' });
  assert.equal(incrementReceiptNumber('RR-2026-05'), 'RR-2026-06');
  assert.equal(incrementReceiptNumber('RCP-0099'), 'RCP-0100');
  assert.equal(incrementReceiptNumber('LEASE'), 'LEASE-02');

  const nextPatch = getNextMonthUpdate(createSampleRentReceipt(), 150);
  assert.equal(nextPatch.receiptNumber, 'RR-2026-06');
  assert.equal(nextPatch.datePaid, '2026-06-01');
  assert.equal(nextPatch.periodFrom, '2026-06-01');
  assert.equal(nextPatch.periodTo, '2026-06-30');
  assert.equal(nextPatch.previousBalance, 150);
});

test('WinAnsi detection and Vietnamese transliteration', () => {
  assert.equal(hasNonWinAnsi('Maple Court $1,925.00'), false);
  assert.equal(hasNonWinAnsi('15,000,000 ₫'), true);
  assert.equal(hasNonWinAnsi('Nguyễn Văn Đông'), true);
  assert.equal(sanitizeForWinAnsi('15,000,000 ₫'), '15,000,000 VND');
  assert.equal(sanitizeForWinAnsi('Nguyễn Văn Đông'), 'Nguyen Van Dông');
  assert.equal(sanitizeForWinAnsi('Một nghìn đồng'), 'Mot nghìn dong');
  assert.equal(hasNonWinAnsi(sanitizeForWinAnsi('Nguyễn Văn Đông · 15,000,000 ₫')), false);
});

test('summary builder outputs clean structured text', () => {
  const sample = createSampleRentReceipt();
  const res = computeRentReceipt(sample, 'en');
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const text = buildRentReceiptSummary(sample, res.value, {
    heading: 'Rent receipt',
    receiptNo: 'Receipt #',
    datePaid: 'Date paid',
    period: 'Period',
    tenant: 'Tenant',
    landlord: 'Landlord',
    property: 'Property',
    unit: 'Unit',
    paymentMethod: 'Payment method',
    paymentMethodName: 'Bank transfer',
    reference: 'Ref',
    baseRent: 'Base rent',
    previousBalance: 'Previous balance',
    totalDue: 'Total due',
    amountPaid: 'Amount paid',
    remainingBalance: 'Remaining balance',
    creditBalance: 'Credit balance',
    paidInFull: 'Paid in full',
    partialPayment: 'Partial payment',
    overpaidCredit: 'Overpaid',
    statusLabel: 'Status',
    amountInWords: 'Amount in words',
    notes: 'Notes',
    defaultAddon: 'Additional item',
  });
  assert.match(text, /RENT RECEIPT/);
  assert.match(text, /RR-2026-05/);
  assert.match(text, /\$1,925\.00/);
  assert.match(text, /Paid in full/);
});

test('validation rejects invalid bounds, dates, colors, and oversized inputs', () => {
  const base = createDefaultRentReceipt('2026-05-01');

  const badColor = computeRentReceipt({ ...base, accentColor: 'green' });
  assert.equal(badColor.ok, false);
  if (!badColor.ok) assert.equal(badColor.error.code, 'invalidColor');

  const badDate = computeRentReceipt({ ...base, datePaid: '2026-13-01' });
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.error.code, 'invalidDate');

  const badOrder = computeRentReceipt({ ...base, periodFrom: '2026-06-01', periodTo: '2026-05-01' });
  assert.equal(badOrder.ok, false);
  if (!badOrder.ok) assert.equal(badOrder.error.code, 'invalidPeriodOrder');

  const badRent = computeRentReceipt({ ...base, baseRent: -10 });
  assert.equal(badRent.ok, false);
  if (!badRent.ok) assert.equal(badRent.error.code, 'invalidBaseRent');

  const badAddonCount = computeRentReceipt({
    ...base,
    addons: Array.from({ length: MAX_ADDONS + 1 }, (_, i) => ({
      id: `a-${i}`,
      label: 'Fee',
      amount: 10,
      kind: 'charge' as const,
    })),
  });
  assert.equal(badAddonCount.ok, false);
  if (!badAddonCount.ok) assert.equal(badAddonCount.error.code, 'invalidAddonCount');

  const badAddonAmt = computeRentReceipt({
    ...base,
    addons: [{ id: 'a-1', label: 'Fee', amount: MAX_AMOUNT + 1, kind: 'charge' }],
  });
  assert.equal(badAddonAmt.ok, false);
  if (!badAddonAmt.ok) assert.equal(badAddonAmt.error.code, 'invalidAddonAmount');

  const longField = computeRentReceipt({ ...base, tenantName: 'x'.repeat(MAX_FIELD_LENGTH + 1) });
  assert.equal(longField.ok, false);
  if (!longField.ok) assert.equal(longField.error.code, 'fieldTooLong');

  const longNotes = computeRentReceipt({ ...base, notes: 'x'.repeat(MAX_NOTES_LENGTH + 1) });
  assert.equal(longNotes.ok, false);
  if (!longNotes.ok) assert.equal(longNotes.error.code, 'notesTooLong');
});

test('EN and VI locales have exact 1:1 ui key parity and no empty strings', () => {
  const en = JSON.parse(
    readFileSync(new URL('../src/apps/rent-receipt-generator/locales/en.json', import.meta.url), 'utf8'),
  ) as { ui: Record<string, string> };
  const vi = JSON.parse(
    readFileSync(new URL('../src/apps/rent-receipt-generator/locales/vi.json', import.meta.url), 'utf8'),
  ) as { ui: Record<string, string> };

  const enKeys = Object.keys(en.ui).sort();
  const viKeys = Object.keys(vi.ui).sort();
  assert.deepEqual(viKeys, enKeys);
  for (const key of enKeys) {
    assert.ok(en.ui[key].trim().length > 0, `Empty EN ui.${key}`);
    assert.ok(vi.ui[key].trim().length > 0, `Empty VI ui.${key}`);
  }
});
