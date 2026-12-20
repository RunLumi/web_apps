import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildInvoiceFilename,
  buildInvoiceTextSummary,
  computeDueDate,
  computeInvoice,
  createDefaultInvoice,
  createSampleInvoice,
  DRAFT_SCHEMA_APP,
  DRAFT_SCHEMA_VERSION,
  formatMoney,
  hasNonWinAnsi,
  INVOICE_THEMES,
  isValidIsoDate,
  MAX_DRAFT_BYTES,
  MAX_FIELD_LENGTH,
  MAX_ITEMS,
  MAX_LONG_TEXT_LENGTH,
  MAX_TAX_LABEL_LENGTH,
  normalizeHexColor,
  PAPER_SIZES,
  parseHexColor,
  parseInvoiceDraft,
  sanitizeForWinAnsi,
  serializeInvoiceDraft,
  type InvoiceInput,
  type TextSummaryLabels,
} from '../src/apps/invoice-pdf-generator/invoice.ts';

const SUMMARY_LABELS: TextSummaryLabels = {
  heading: 'Invoice',
  invoiceNo: 'Invoice #',
  poNo: 'PO #',
  issueDate: 'Issue date',
  dueDate: 'Due date',
  paymentTerms: 'Payment terms',
  paymentTermsName: 'Net 30',
  from: 'From',
  billTo: 'Bill to',
  taxId: 'Tax ID',
  items: 'Line items',
  unitLabels: { hr: 'hr', ea: 'ea', day: 'day', fixed: 'fixed' },
  subtotal: 'Subtotal',
  discount: 'Discount',
  shipping: 'Shipping',
  grandTotal: 'Grand total',
  amountPaid: 'Amount paid',
  balanceDue: 'Balance due',
  overpaid: 'Overpaid',
  statusLabel: 'Status',
  statusText: 'Partial',
  paymentInstructions: 'Payment instructions',
  notes: 'Notes',
  taxExemptMarker: '(non-taxable)',
};

describe('invoice-pdf-generator worked sample example', () => {
  it('computes exact totals matching the documented worked example', () => {
    const sample = createSampleInvoice();
    const res = computeInvoice(sample);
    if (!res.ok) assert.fail(res.error.code);

    assert.equal(res.value.subtotal, 2100);
    assert.equal(res.value.taxableLineSubtotal, 2000);
    assert.equal(res.value.discountAmount, 210);
    assert.equal(res.value.taxableBase, 1800);
    assert.equal(res.value.taxAmount, 144);
    assert.equal(res.value.shipping, 25);
    assert.equal(res.value.grandTotal, 2059);
    assert.equal(res.value.amountPaid, 500);
    assert.equal(res.value.balanceDue, 1559);
    assert.equal(res.value.overpaidAmount, 0);
    assert.equal(res.value.status, 'partial');
    assert.equal(res.value.hasMixedTaxability, true);
    assert.equal(res.value.taxLabel, 'Tax');
    assert.equal(res.value.items.length, 3);
    assert.equal(res.value.items[0].lineTotal, 1200);
    assert.equal(res.value.items[1].lineTotal, 800);
    assert.equal(res.value.items[2].lineTotal, 100);
  });

  it('produces a readable text summary with PO, exempt marker, and totals', () => {
    const sample = createSampleInvoice();
    const res = computeInvoice(sample);
    if (!res.ok) assert.fail(res.error.code);

    const summary = buildInvoiceTextSummary(sample, res.value, SUMMARY_LABELS);
    assert.ok(summary.includes('INV-2026-0108'));
    assert.ok(summary.includes('PO-4490'));
    assert.ok(summary.includes('Northstar Design Studio'));
    assert.ok(summary.includes('Bramble Coffee Roasters'));
    assert.ok(summary.includes('(non-taxable)'));
    assert.ok(summary.includes('$2,100.00'));
    assert.ok(summary.includes('-$210.00'));
    assert.ok(summary.includes('$144.00'));
    assert.ok(summary.includes('$2,059.00'));
    assert.ok(summary.includes('$1,559.00'));
  });
});

describe('invoice-pdf-generator dates & payment terms', () => {
  it('validates ISO calendar dates including leap years', () => {
    assert.equal(isValidIsoDate('2024-02-29'), true);
    assert.equal(isValidIsoDate('2025-02-29'), false);
    assert.equal(isValidIsoDate('2026-13-01'), false);
    assert.equal(isValidIsoDate('2026-00-10'), false);
    assert.equal(isValidIsoDate('2026-12-20'), true);
    assert.equal(isValidIsoDate('20-12-2026'), false);
  });

  it('computes UTC due dates accurately across month/year boundaries and leap years', () => {
    assert.equal(computeDueDate('2026-12-20', 'dueOnReceipt'), '2026-12-20');
    assert.equal(computeDueDate('2026-12-20', 'net7'), '2026-12-27');
    assert.equal(computeDueDate('2026-12-20', 'net15'), '2027-01-04');
    assert.equal(computeDueDate('2026-12-20', 'net30'), '2027-01-19');
    assert.equal(computeDueDate('2026-12-20', 'net60'), '2027-02-18');
    assert.equal(computeDueDate('2024-02-28', 'net7'), '2024-03-06');
    assert.equal(computeDueDate('2026-12-20', 'custom'), null);
    assert.equal(computeDueDate('invalid', 'net30'), null);
  });
});

describe('invoice-pdf-generator tax, discount, shipping & status math', () => {
  it('charges zero tax when all items are non-taxable', () => {
    const inv: InvoiceInput = createDefaultInvoice('2026-12-20');
    inv.items = [{ id: 'a', description: 'Exempt grant', qty: 2, unit: 'ea', rate: 500, taxable: false }];
    inv.taxPercent = 10;
    const res = computeInvoice(inv);
    if (!res.ok) assert.fail(res.error.code);
    assert.equal(res.value.taxableLineSubtotal, 0);
    assert.equal(res.value.taxableBase, 0);
    assert.equal(res.value.taxAmount, 0);
    assert.equal(res.value.grandTotal, 1000);
    assert.equal(res.value.hasMixedTaxability, false);
    assert.equal(res.value.status, 'unpaid');
  });

  it('clamps fixed discount to subtotal and handles overpayment credit', () => {
    const inv: InvoiceInput = createDefaultInvoice('2026-12-20');
    inv.items = [{ id: 'a', description: 'Consulting', qty: 1, unit: 'day', rate: 400, taxable: true }];
    inv.discountType = 'fixed';
    inv.discountValue = 999;
    inv.taxPercent = 10;
    inv.shipping = 20;
    inv.amountPaid = 50;
    const res = computeInvoice(inv);
    if (!res.ok) assert.fail(res.error.code);
    assert.equal(res.value.discountAmount, 400);
    assert.equal(res.value.taxAmount, 0);
    assert.equal(res.value.grandTotal, 20);
    assert.equal(res.value.balanceDue, 0);
    assert.equal(res.value.overpaidAmount, 30);
    assert.equal(res.value.status, 'paid');
  });

  it('marks invoice paid when amountPaid equals grandTotal exactly', () => {
    const inv: InvoiceInput = createDefaultInvoice('2026-12-20');
    inv.items = [{ id: 'a', description: 'Audit', qty: 1, unit: 'fixed', rate: 250, taxable: true }];
    inv.amountPaid = 250;
    const res = computeInvoice(inv);
    if (!res.ok) assert.fail(res.error.code);
    assert.equal(res.value.balanceDue, 0);
    assert.equal(res.value.overpaidAmount, 0);
    assert.equal(res.value.status, 'paid');
  });

  it('supports zero-decimal currencies (VND, JPY) and custom currency codes', () => {
    const vnd: InvoiceInput = createDefaultInvoice('2026-12-20');
    vnd.currencyPreset = 'VND';
    vnd.items = [{ id: 'v', description: 'Thiết kế logo', qty: 1, unit: 'fixed', rate: 2500000, taxable: true }];
    vnd.taxPercent = 8;
    const vndRes = computeInvoice(vnd);
    if (!vndRes.ok) assert.fail(vndRes.error.code);
    assert.equal(vndRes.value.currencyDecimals, 0);
    assert.equal(vndRes.value.currencySuffix, true);
    assert.equal(vndRes.value.taxAmount, 200000);
    assert.equal(vndRes.value.grandTotal, 2700000);
    assert.equal(vndRes.value.hasNonWinAnsiText, true);
    assert.equal(formatMoney(2700000, vndRes.value.currencySymbol, 0, true), '2,700,000 ₫');

    const jpy: InvoiceInput = createDefaultInvoice('2026-12-20');
    jpy.currencyPreset = 'JPY';
    jpy.items = [{ id: 'j', description: 'Icon pack', qty: 3, unit: 'ea', rate: 1500, taxable: false }];
    const jpyRes = computeInvoice(jpy);
    if (!jpyRes.ok) assert.fail(jpyRes.error.code);
    assert.equal(formatMoney(jpyRes.value.grandTotal, jpyRes.value.currencySymbol, 0, false), '¥4,500');

    const chf: InvoiceInput = createDefaultInvoice('2026-12-20');
    chf.currencyPreset = 'custom';
    chf.customCurrency = 'CHF';
    chf.items = [{ id: 'c', description: 'Advisory', qty: 2, unit: 'hr', rate: 120, taxable: false }];
    const chfRes = computeInvoice(chf);
    if (!chfRes.ok) assert.fail(chfRes.error.code);
    assert.equal(formatMoney(chfRes.value.grandTotal, chfRes.value.currencySymbol, 2, false), 'CHF 240.00');
  });

  it('supports all 3 themes and both paper sizes', () => {
    for (const theme of INVOICE_THEMES) {
      for (const paperSize of PAPER_SIZES) {
        const inv: InvoiceInput = createSampleInvoice();
        inv.theme = theme;
        inv.paperSize = paperSize;
        const res = computeInvoice(inv);
        if (!res.ok) assert.fail(res.error.code);
        assert.ok(res.value.paperDimensionsPt.width > 0);
        assert.ok(res.value.paperDimensionsPt.height > 0);
      }
    }
  });

  it('defaults blank tax label to Tax', () => {
    const inv: InvoiceInput = createSampleInvoice();
    inv.taxLabel = '   ';
    const res = computeInvoice(inv);
    if (!res.ok) assert.fail(res.error.code);
    assert.equal(res.value.taxLabel, 'Tax');
  });
});

describe('invoice-pdf-generator formatting, colors & WinAnsi', () => {
  it('normalizes and parses hex colors', () => {
    assert.equal(normalizeHexColor('#1E3A8A'), '#1e3a8a');
    assert.equal(normalizeHexColor('065f46'), '#065f46');
    assert.equal(normalizeHexColor(''), '#1e3a8a');
    assert.equal(normalizeHexColor('#fff'), null);
    assert.equal(normalizeHexColor('not-a-color'), null);

    const parsed = parseHexColor('#00ff80');
    assert.ok(parsed !== null);
    assert.equal(parsed.r, 0);
    assert.equal(parsed.g, 1);
    assert.ok(Math.abs(parsed.b - 128 / 255) < 1e-6);
  });

  it('sanitizes filenames with custom extensions', () => {
    assert.equal(buildInvoiceFilename('INV-2026/0108'), 'invoice-inv-2026-0108.pdf');
    assert.equal(buildInvoiceFilename('  INV #42  ', 'json'), 'invoice-inv-42.json');
    assert.equal(buildInvoiceFilename(''), 'invoice.pdf');
    assert.equal(buildInvoiceFilename('***', 'JSON'), 'invoice.json');
  });

  it('detects and transliterates non-WinAnsi text cleanly', () => {
    assert.equal(hasNonWinAnsi('Hello €100 — Acme LLC'), false);
    assert.equal(hasNonWinAnsi('2,700,000 ₫'), true);
    assert.equal(hasNonWinAnsi('Đồng Nai'), true);
    assert.equal(sanitizeForWinAnsi('Đồng Nai — 500 ₫ → ok'), 'Dong Nai — 500 VND -> ok');
    assert.equal(sanitizeForWinAnsi('Logo ✨'), 'Logo ?');
  });
});

describe('invoice-pdf-generator JSON draft backup', () => {
  it('round-trips a sample invoice through JSON serialize and parse', () => {
    const sample = createSampleInvoice();
    const json = serializeInvoiceDraft(sample);
    const parsed = parseInvoiceDraft(json);
    if (!parsed.ok) assert.fail(parsed.error);
    assert.deepEqual(parsed.value, sample);
  });

  it('rejects oversized, malformed, wrong-schema, wrong-version, and invalid JSON drafts', () => {
    const tooLarge = 'x'.repeat(MAX_DRAFT_BYTES + 1);
    const r1 = parseInvoiceDraft(tooLarge);
    assert.equal(r1.ok, false);
    if (!r1.ok) assert.equal(r1.error, 'draftTooLarge');

    const r2 = parseInvoiceDraft('{not json');
    assert.equal(r2.ok, false);
    if (!r2.ok) assert.equal(r2.error, 'invalidJson');

    const r3 = parseInvoiceDraft(JSON.stringify({ app: 'other-app', version: DRAFT_SCHEMA_VERSION, invoice: {} }));
    assert.equal(r3.ok, false);
    if (!r3.ok) assert.equal(r3.error, 'invalidSchema');

    const r4 = parseInvoiceDraft(JSON.stringify({ app: DRAFT_SCHEMA_APP, version: 99, invoice: {} }));
    assert.equal(r4.ok, false);
    if (!r4.ok) assert.equal(r4.error, 'unsupportedVersion');

    const badInv = createSampleInvoice();
    badInv.taxPercent = 250;
    const r5 = parseInvoiceDraft(serializeInvoiceDraft(badInv));
    assert.equal(r5.ok, false);
    if (!r5.ok) assert.equal(r5.error, 'invalidInvoiceData');
  });
});

describe('invoice-pdf-generator validation errors', () => {
  it('rejects invalid enums, dates, colors, currencies, and bounds', () => {
    const base = createSampleInvoice();

    const checkErr = (mutator: (draft: InvoiceInput) => void, expectedCode: string) => {
      const draft: InvoiceInput = structuredClone(base);
      mutator(draft);
      const res = computeInvoice(draft);
      assert.equal(res.ok, false);
      if (!res.ok) assert.equal(res.error.code, expectedCode);
    };

    checkErr((d) => {
      d.theme = 'fancy' as InvoiceInput['theme'];
    }, 'invalidTheme');
    checkErr((d) => {
      d.paperSize = 'legal' as InvoiceInput['paperSize'];
    }, 'invalidPaperSize');
    checkErr((d) => {
      d.paymentTerms = 'net90' as InvoiceInput['paymentTerms'];
    }, 'invalidPaymentTerms');
    checkErr((d) => {
      d.currencyPreset = 'custom';
      d.customCurrency = '';
    }, 'invalidCurrency');
    checkErr((d) => {
      d.accentColor = 'blue';
    }, 'invalidColor');
    checkErr((d) => {
      d.issueDate = '2026-02-30';
    }, 'invalidDate');
    checkErr((d) => {
      d.items = [];
    }, 'invalidItemsCount');
    checkErr((d) => {
      d.items = Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({
        id: `i-${i}`,
        description: 'x',
        qty: 1,
        unit: 'hr',
        rate: 10,
        taxable: true,
      }));
    }, 'invalidItemsCount');
    checkErr((d) => {
      d.items[0].unit = 'box' as InvoiceInput['items'][number]['unit'];
    }, 'invalidUnit');
    checkErr((d) => {
      d.items[0].qty = -1;
    }, 'invalidQty');
    checkErr((d) => {
      d.items[0].rate = -5;
    }, 'invalidRate');
    checkErr((d) => {
      d.discountType = 'percent';
      d.discountValue = 101;
    }, 'invalidDiscountPercent');
    checkErr((d) => {
      d.discountType = 'fixed';
      d.discountValue = -1;
    }, 'invalidDiscountFixed');
    checkErr((d) => {
      d.taxPercent = 120;
    }, 'invalidTax');
    checkErr((d) => {
      d.shipping = -10;
    }, 'invalidShipping');
    checkErr((d) => {
      d.amountPaid = -5;
    }, 'invalidAmountPaid');
    checkErr((d) => {
      d.sender.name = 'a'.repeat(MAX_FIELD_LENGTH + 1);
    }, 'fieldTooLong');
    checkErr((d) => {
      d.taxLabel = 't'.repeat(MAX_TAX_LABEL_LENGTH + 1);
    }, 'taxLabelTooLong');
    checkErr((d) => {
      d.notes = 'n'.repeat(MAX_LONG_TEXT_LENGTH + 1);
    }, 'longTextTooLong');
  });
});
