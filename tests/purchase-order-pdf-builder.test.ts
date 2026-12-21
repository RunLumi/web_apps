import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addLineItem,
  buildItemsCsv,
  buildPlainTextSummary,
  computePoTotals,
  createBlankForm,
  createEmptyLineItem,
  createSampleForm,
  csvEscape,
  formatMoney,
  formatQuantity,
  isValidIsoDate,
  MAX_LINE_ITEMS,
  moveLineItem,
  parseNumericInput,
  removeLineItem,
  sanitizeOutputFilename,
  sanitizeWinAnsi,
  sanitizeWinAnsiMultiline,
  validatePoForm,
  type UnitId,
} from '../src/apps/purchase-order-pdf-builder/po.ts';

const unitLabels: Record<UnitId, string> = {
  ea: 'ea',
  box: 'box',
  pack: 'pack',
  hr: 'hr',
  kg: 'kg',
  set: 'set',
};

describe('Purchase Order PDF Builder — worked example & math', () => {
  it('matches the exact worked example totals for Hardware / IT Equipment (PO-2026-1042)', () => {
    const form = createSampleForm('it_hardware');
    const totals = computePoTotals(form);

    assert.equal(form.poNumber, 'PO-2026-1042');
    assert.equal(totals.lineCount, 4);
    assert.equal(totals.totalUnits, 24);
    assert.equal(totals.lines[0].net, 6887.5);
    assert.equal(totals.lines[1].net, 3400);
    assert.equal(totals.lines[2].net, 832.5);
    assert.equal(totals.lines[3].net, 380);
    assert.equal(totals.grossSubtotal, 11955);
    assert.equal(totals.discountTotal, 455);
    assert.equal(totals.subtotal, 11500);
    assert.equal(totals.taxableSubtotal, 11120);
    assert.equal(totals.taxRatePct, 8.25);
    assert.equal(totals.taxAmount, 917.4);
    assert.equal(totals.shippingFee, 145);
    assert.equal(totals.otherFee, 0);
    assert.equal(totals.grandTotal, 12562.4);

    assert.equal(sanitizeOutputFilename(form.poNumber, 'pdf'), 'purchase-order-po-2026-1042.pdf');
    assert.equal(sanitizeOutputFilename(form.poNumber, 'csv'), 'purchase-order-po-2026-1042-items.csv');
  });

  it('validates all 3 industry sample presets with zero errors or warnings', () => {
    for (const preset of ['it_hardware', 'packaging_supplies', 'creative_agency'] as const) {
      const form = createSampleForm(preset);
      const issues = validatePoForm(form);
      assert.equal(issues.length, 0, `Expected 0 issues for preset ${preset}, got ${JSON.stringify(issues)}`);
    }
  });

  it('computes packaging_supplies preset accurately', () => {
    const form = createSampleForm('packaging_supplies');
    const totals = computePoTotals(form);
    // 40*32.50 = 1300 (-5% = 65 -> 1235), 8*68 = 544, 15*24 = 360, 6*45 = 270 (-10% = 27 -> 243)
    assert.equal(totals.grossSubtotal, 2474);
    assert.equal(totals.discountTotal, 92);
    assert.equal(totals.subtotal, 2382);
    assert.equal(totals.taxableSubtotal, 0);
    assert.equal(totals.taxAmount, 0);
    assert.equal(totals.shippingFee, 210);
    assert.equal(totals.otherFee, 35);
    assert.equal(totals.grandTotal, 2627);
  });

  it('handles zero-decimal currencies (VND, JPY) cleanly for UI and PDF ASCII mode', () => {
    assert.equal(formatMoney(1250000.6, 'VND', false), '1,250,001 ₫');
    assert.equal(formatMoney(1250000.6, 'VND', true), '1,250,001 VND');
    assert.equal(formatMoney(9800.4, 'JPY', false), '¥9,800');
    assert.equal(formatMoney(9800.4, 'JPY', true), 'JPY 9,800');
    assert.equal(formatMoney(12562.4, 'USD', false), '$12,562.40');
    assert.equal(formatMoney(150.5, 'EUR', true), 'EUR 150.50');
    assert.equal(formatMoney(-42.1, 'GBP', true), '-GBP 42.10');
  });

  it('parses numbers with commas and formats fractional quantities cleanly', () => {
    assert.equal(parseNumericInput('1,250.50'), 1250.5);
    assert.equal(parseNumericInput('  '), null);
    assert.equal(parseNumericInput('abc'), null);
    assert.equal(formatQuantity(1250.5), '1,250.5');
    assert.equal(formatQuantity(1000), '1,000');
  });
});

describe('Purchase Order PDF Builder — validation & bounds', () => {
  it('validates real ISO calendar dates strictly', () => {
    assert.equal(isValidIsoDate('2026-10-15'), true);
    assert.equal(isValidIsoDate('2024-02-29'), true);
    assert.equal(isValidIsoDate('2026-02-29'), false);
    assert.equal(isValidIsoDate('2026-02-30'), false);
    assert.equal(isValidIsoDate('2026-13-01'), false);
    assert.equal(isValidIsoDate('15/10/2026'), false);
  });

  it('reports all expected errors on a blank invalid form', () => {
    const form = createBlankForm();
    form.issueDate = '2026-02-30';
    form.items = [];
    form.taxRatePct = '120';
    form.shippingFee = '-5';
    form.otherFee = 'abc';

    const codes = new Set(validatePoForm(form).map((i) => i.code));
    assert.equal(codes.has('po_number_required'), true);
    assert.equal(codes.has('issue_date_invalid'), true);
    assert.equal(codes.has('buyer_company_required'), true);
    assert.equal(codes.has('vendor_company_required'), true);
    assert.equal(codes.has('no_line_items'), true);
    assert.equal(codes.has('tax_rate_invalid'), true);
    assert.equal(codes.has('shipping_fee_invalid'), true);
    assert.equal(codes.has('other_fee_invalid'), true);
  });

  it('flags delivery date before issue date and invalid item numbers', () => {
    const form = createSampleForm('it_hardware');
    form.deliveryDate = '2026-10-01'; // before issueDate 2026-10-15
    form.items[0].quantity = '0';
    form.items[1].unitPrice = '-10';
    form.items[2].discountPct = '105';
    form.items[3].description = '   ';

    const issues = validatePoForm(form);
    const codes = new Set(issues.map((i) => i.code));
    assert.equal(codes.has('delivery_before_issue'), true);
    assert.equal(codes.has('item_qty_invalid'), true);
    assert.equal(codes.has('item_price_invalid'), true);
    assert.equal(codes.has('item_discount_invalid'), true);
    assert.equal(codes.has('item_desc_required'), true);
  });

  it('emits warnings for custom payment terms and malformed email', () => {
    const form = createSampleForm('it_hardware');
    form.paymentTerms = 'custom';
    form.customPaymentTerms = '';
    form.vendor.email = 'not-an-email';
    const warnings = validatePoForm(form).filter((i) => i.severity === 'warning');
    const codes = new Set(warnings.map((i) => i.code));
    assert.equal(codes.has('custom_terms_recommended'), true);
    assert.equal(codes.has('email_format_warning'), true);
  });
});

describe('Purchase Order PDF Builder — line item operations', () => {
  it('adds, reorders, and removes line items immutably', () => {
    let items = [createEmptyLineItem('a'), createEmptyLineItem('b')];
    items = addLineItem(items, 'c');
    assert.deepEqual(
      items.map((i) => i.id),
      ['a', 'b', 'c'],
    );

    const movedUp = moveLineItem(items, 2, 'up');
    assert.deepEqual(
      movedUp.map((i) => i.id),
      ['a', 'c', 'b'],
    );
    // Original unchanged
    assert.deepEqual(
      items.map((i) => i.id),
      ['a', 'b', 'c'],
    );

    // Out-of-bounds moves are safe no-ops
    assert.equal(moveLineItem(items, 0, 'up'), items);
    assert.equal(moveLineItem(items, 2, 'down'), items);

    const removed = removeLineItem(movedUp, 'c');
    assert.deepEqual(
      removed.map((i) => i.id),
      ['a', 'b'],
    );
  });

  it('enforces MAX_LINE_ITEMS cap when adding rows', () => {
    let items = Array.from({ length: MAX_LINE_ITEMS }, (_, i) => createEmptyLineItem(`r-${i}`));
    const afterAdd = addLineItem(items, 'overflow');
    assert.equal(afterAdd.length, MAX_LINE_ITEMS);
  });
});

describe('Purchase Order PDF Builder — WinAnsi, CSV & summary exports', () => {
  it('transliterates Vietnamese diacritics, đ/Đ, currency symbols, and smart punctuation safely', () => {
    const raw = 'Đơn hàng “Thử nghiệm” — Giá: 500.000₫ / €120…';
    const safe = sanitizeWinAnsi(raw);
    assert.equal(safe, 'Don hang "Thu nghiem" - Gia: 500.000VND / EUR 120...');
    for (let i = 0; i < safe.length; i += 1) {
      const code = safe.charCodeAt(i);
      assert.equal(code >= 0x20 && code <= 0x7e, true, `Unexpected char code ${code}`);
    }
  });

  it('preserves explicit newlines in multiline sanitization', () => {
    const out = sanitizeWinAnsiMultiline('Dòng 1\r\nDòng 2\n\nDòng 3');
    assert.equal(out, 'Dong 1\nDong 2\n\nDong 3');
  });

  it('escapes CSV values and neutralizes spreadsheet formula injection', () => {
    assert.equal(csvEscape('plain'), 'plain');
    assert.equal(csvEscape('12" Laptop, Pro'), '"12"" Laptop, Pro"');
    assert.equal(csvEscape('=SUM(A1:A5)'), "'=SUM(A1:A5)");
    assert.equal(csvEscape('+1-555-0100'), "'+1-555-0100");
    assert.equal(csvEscape('@cmd'), "'@cmd");
  });

  it('builds a valid CSV export for the sample PO', () => {
    const form = createSampleForm('it_hardware');
    const totals = computePoTotals(form);
    const csv = buildItemsCsv(
      form,
      totals,
      {
        poNumber: 'PO Number',
        sku: 'SKU',
        description: 'Description',
        unit: 'Unit',
        quantity: 'Qty',
        unitPrice: 'Unit Price',
        discountPct: 'Discount %',
        taxable: 'Taxable',
        lineTotal: 'Line Total',
        currency: 'Currency',
        yes: 'Yes',
        no: 'No',
      },
      unitLabels,
    );

    const lines = csv.split('\r\n');
    assert.equal(lines.length, 5); // header + 4 items
    assert.match(lines[1], /^PO-2026-1042,LT-14PRO,/);
    assert.match(lines[1], /,6887\.50,USD$/);
    assert.match(lines[4], /,No,380\.00,USD$/);
  });

  it('builds a readable plain-text summary containing key PO numbers and totals', () => {
    const form = createSampleForm('it_hardware');
    const totals = computePoTotals(form);
    const summary = buildPlainTextSummary(form, totals, 'Net 30', 'Express', unitLabels, {
      docTitle: 'Purchase Order',
      poNumberLabel: 'PO #',
      issueDateLabel: 'Issue Date',
      deliveryDateLabel: 'Delivery Date',
      paymentTermsLabel: 'Payment Terms',
      shippingMethodLabel: 'Shipping',
      incotermsLabel: 'Incoterms',
      buyerHeading: 'Buyer',
      vendorHeading: 'Vendor',
      shipToHeading: 'Ship-To',
      sameAsBillTo: 'Same as Bill-To',
      itemsHeading: 'Line Items',
      skuLabel: 'SKU',
      qtyLabel: 'Qty',
      unitPriceLabel: 'Unit Price',
      discountLabel: 'disc',
      taxableBadge: 'Tax',
      subtotalLabel: 'Subtotal',
      discountTotalLabel: 'Discounts',
      taxLabel: 'Tax',
      shippingFeeLabel: 'Shipping',
      otherFeeLabel: 'Other',
      grandTotalLabel: 'Grand Total',
      notesHeading: 'Notes',
      deliveryNotesHeading: 'Delivery Instructions',
      approvalsHeading: 'Approvals',
      requestedByLabel: 'Requested By',
      approvedByLabel: 'Approved By',
      notProvided: 'N/A',
    });

    assert.match(summary, /PO-2026-1042/);
    assert.match(summary, /Northwind Operations LLC/);
    assert.match(summary, /Meridian Hardware Supply/);
    assert.match(summary, /\$12,562\.40/);
    assert.match(summary, /Incoterms: DDP/);
  });

  it('sanitizes tricky PO numbers into clean safe filenames', () => {
    assert.equal(sanitizeOutputFilename('  PO/2026 #99 (Draft)! '), 'purchase-order-po-2026-99-draft.pdf');
    assert.equal(sanitizeOutputFilename('   ', 'pdf'), 'purchase-order.pdf');
    assert.equal(sanitizeOutputFilename('Đơn số 5', 'csv'), 'purchase-order-don-so-5-items.csv');
  });
});
