import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  amountToWords,
  buildItemFieldRows,
  buildPlainTextSummary,
  computePricing,
  createDefaultForm,
  createSampleForm,
  isValidIsoDate,
  MAX_PRICE_AMOUNT,
  parseMoneyInput,
  sanitizeOutputFilename,
  sanitizeWinAnsi,
  sanitizeWinAnsiMultiline,
  TEMPLATE_IDS,
  validateBillOfSale,
} from '../src/apps/bill-of-sale-pdf-generator/billOfSale.ts';

const itemLabels = {
  year: 'Year',
  make: 'Make',
  model: 'Model',
  bodyStyle: 'Body Style',
  color: 'Color',
  vin: 'VIN',
  odometer: 'Odometer',
  odometerStatus: 'Odometer Status',
  plateOrTitle: 'Title #',
  itemName: 'Item',
  brand: 'Brand',
  serialNumber: 'Serial #',
  condition: 'Condition',
  accessories: 'Accessories',
  makeModel: 'Make & Model',
  lengthFt: 'Length',
  hullId: 'HIN',
  motorSerial: 'Motor Serial',
  registrationNumber: 'Registration',
  trailerInfo: 'Trailer',
  assetId: 'Asset ID',
  meterHours: 'Meter Hours',
  attachments: 'Attachments',
  itemType: 'Item Type',
  specs: 'Specs',
  yes: 'Yes',
  no: 'No',
  conditionMap: {
    new: 'New',
    like_new: 'Like New',
    good: 'Good',
    fair: 'Fair',
    for_parts: 'For Parts',
  },
  odometerStatusMap: {
    actual: 'Actual',
    exceeds: 'Exceeds limits',
    not_actual: 'Not actual',
  },
  notProvided: 'Not provided',
};

describe('amountToWords', () => {
  it('converts worked example $12,450.00 accurately', () => {
    assert.equal(
      amountToWords(12450, 'USD'),
      'Twelve thousand four hundred fifty dollars and 00/100',
    );
  });

  it('handles zero, singular dollar, and exact cents', () => {
    assert.equal(amountToWords(0, 'USD'), 'Zero dollars and 00/100');
    assert.equal(amountToWords(1, 'USD'), 'One dollar and 00/100');
    assert.equal(amountToWords(1.05, 'USD'), 'One dollar and 05/100');
    assert.equal(amountToWords(249.99, 'USD'), 'Two hundred forty-nine dollars and 99/100');
  });

  it('handles cent rounding carry and large values', () => {
    assert.equal(amountToWords(99.999, 'USD'), 'One hundred dollars and 00/100');
    assert.equal(
      amountToWords(1000250.5, 'USD'),
      'One million two hundred fifty dollars and 50/100',
    );
  });

  it('supports alternate currencies and integer VND', () => {
    assert.equal(amountToWords(500, 'EUR'), 'Five hundred euros and 00/100');
    assert.equal(amountToWords(1, 'GBP'), 'One pound sterling and 00/100');
    assert.equal(amountToWords(25000000, 'VND'), 'Twenty-five million Vietnamese dong');
  });

  it('rejects negative and non-finite inputs', () => {
    assert.equal(amountToWords(-5, 'USD'), '');
    assert.equal(amountToWords(Number.NaN, 'USD'), '');
  });
});

describe('parseMoneyInput & computePricing', () => {
  it('parses comma/dollar formatted amounts safely', () => {
    assert.equal(parseMoneyInput('$12,450.00'), 12450);
    assert.equal(parseMoneyInput(''), 0);
    assert.equal(parseMoneyInput('  1850.5  '), 1850.5);
    assert.equal(parseMoneyInput('-100'), null);
    assert.equal(parseMoneyInput('10.999'), null);
    assert.equal(parseMoneyInput('abc'), null);
  });

  it('matches worked example balance due ($12,450.00 - $500.00 = $11,950.00)', () => {
    const sample = createSampleForm('vehicle');
    const pricing = computePricing(sample);
    assert.equal(pricing.valid, true);
    assert.equal(pricing.price, 12450);
    assert.equal(pricing.tax, 0);
    assert.equal(pricing.deposit, 500);
    assert.equal(pricing.balanceDue, 11950);
  });

  it('adds sales tax and clamps negative balance to zero', () => {
    const eqp = createSampleForm('equipment');
    const eqpPricing = computePricing(eqp);
    assert.equal(eqpPricing.price, 7400);
    assert.equal(eqpPricing.tax, 610.5);
    assert.equal(eqpPricing.subtotalWithTax, 8010.5);
    assert.equal(eqpPricing.balanceDue, 8010.5);

    const overDeposit = createSampleForm('property');
    overDeposit.salePrice = '100';
    overDeposit.depositPaid = '250';
    assert.equal(computePricing(overDeposit).balanceDue, 0);
  });

  it('treats gift transfers as zero price', () => {
    const gift = createSampleForm('vehicle');
    gift.paymentMethod = 'gift';
    gift.salePrice = '9999';
    const pricing = computePricing(gift);
    assert.equal(pricing.price, 0);
    assert.equal(pricing.valid, true);
  });
});

describe('templates & validation', () => {
  it('creates valid sample forms with zero errors or warnings for all 5 templates', () => {
    assert.equal(TEMPLATE_IDS.length, 5);
    for (const tpl of TEMPLATE_IDS) {
      const sample = createSampleForm(tpl);
      const issues = validateBillOfSale(sample);
      assert.equal(issues.length, 0, `Expected 0 issues for template ${tpl}`);
      const rows = buildItemFieldRows(sample, itemLabels);
      assert.ok(rows.length >= 6, `Expected >= 6 item rows for template ${tpl}`);
    }
  });

  it('flags required names, invalid dates, bad prices, and warranty bounds', () => {
    const blank = createDefaultForm('vehicle');
    blank.salePrice = 'not-a-number';
    blank.transferDate = '2026-02-30';
    blank.warrantyType = 'limited';
    blank.warrantyDays = 0;

    const issues = validateBillOfSale(blank);
    const codes = new Set(issues.map((i) => i.code));
    assert.ok(codes.has('seller_name_required'));
    assert.ok(codes.has('buyer_name_required'));
    assert.ok(codes.has('price_invalid'));
    assert.ok(codes.has('date_invalid'));
    assert.ok(codes.has('warranty_days_invalid'));
    assert.ok(codes.has('vehicle_desc_recommended'));
  });

  it('flags price above maximum and warns on non-17-char VIN', () => {
    const form = createSampleForm('vehicle');
    form.salePrice = String(MAX_PRICE_AMOUNT + 1);
    form.vehicle.vin = 'SHORTVIN123';

    const issues = validateBillOfSale(form);
    const codes = new Set(issues.map((i) => i.code));
    assert.ok(codes.has('price_out_of_range'));
    assert.ok(codes.has('vin_length_warning'));
  });

  it('validates ISO calendar dates strictly', () => {
    assert.equal(isValidIsoDate('2026-10-15'), true);
    assert.equal(isValidIsoDate('2024-02-29'), true);
    assert.equal(isValidIsoDate('2026-02-29'), false);
    assert.equal(isValidIsoDate('15/10/2026'), false);
  });
});

describe('WinAnsi sanitization, filename & plain-text summary', () => {
  it('transliterates Vietnamese diacritics, đ/Đ, smart quotes, and dashes safely', () => {
    assert.equal(sanitizeWinAnsi('Nguyễn Văn Đạt — “Hà Nội”'), 'Nguyen Van Dat - "Ha Noi"');
    assert.equal(sanitizeWinAnsi('20€ • 100₫'), '20EUR - 100VND');
    assert.equal(sanitizeWinAnsiMultiline('Dòng 1\r\nDòng 2…'), 'Dong 1\nDong 2...');
  });

  it('generates clean output filenames matching the worked example', () => {
    assert.equal(
      sanitizeOutputFilename('vehicle', 'BOS-2026-041'),
      'bill-of-sale-vehicle-bos-2026-041.pdf',
    );
    assert.equal(sanitizeOutputFilename('boat', '   '), 'bill-of-sale-boat.pdf');
  });

  it('builds a readable plain-text summary containing price, words, and seller/buyer', () => {
    const sample = createSampleForm('vehicle');
    const rows = buildItemFieldRows(sample, itemLabels);
    const text = buildPlainTextSummary(sample, rows, 'Motor Vehicle', "Cashier's Check", {
      docTitle: 'Bill of Sale',
      templateLabel: 'Template',
      refLabel: 'Ref #',
      dateLabel: 'Date',
      locationLabel: 'Location',
      sellerHeading: 'Seller',
      buyerHeading: 'Buyer',
      itemHeading: 'Asset Description',
      paymentHeading: 'Payment',
      priceLabel: 'Purchase Price',
      amountWordsLabel: 'Written Amount',
      taxLabel: 'Sales Tax',
      depositLabel: 'Deposit Paid',
      balanceDueLabel: 'Balance Due',
      methodLabel: 'Method',
      tradeLabel: 'Trade-In',
      termsHeading: 'Terms',
      asIsText: 'Sold AS-IS.',
      limitedWarrantyText: 'Limited warranty for {days} days.',
      lienFreeText: 'Free of liens.',
      odometerDisclosureText: 'Odometer verified.',
      additionalTermsLabel: 'Notes',
      witnessNote: 'Witness lines included.',
      notaryNote: 'Notary block included.',
      disclaimerText: 'General template only.',
      notProvided: 'Not provided',
    });

    assert.ok(text.includes('Alex Morgan'));
    assert.ok(text.includes('Jordan Rivera'));
    assert.ok(text.includes('$12,450.00'));
    assert.ok(text.includes('Twelve thousand four hundred fifty dollars and 00/100'));
    assert.ok(text.includes('$11,950.00'));
    assert.ok(text.includes('19XFC1F35LE001234'));
  });
});
