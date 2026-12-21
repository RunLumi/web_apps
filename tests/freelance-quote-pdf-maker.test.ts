import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildPlainTextSummary,
  calculateExpiryDate,
  calculateQuoteTotals,
  createEmptyQuote,
  createSampleQuote,
  formatMoneyForPdf,
  formatTemplate,
  isValidEmail,
  isValidIsoDate,
  parseQuoteDraft,
  reorderList,
  SAMPLE_IDS,
  sanitizeOutputBasename,
  sanitizeWinAnsi,
  sanitizeWinAnsiMultiline,
  serializeQuoteDraft,
  validateQuote,
} from '../src/apps/freelance-quote-pdf-maker/quote.ts';

describe('freelance-quote-pdf-maker samples & worked example', () => {
  it('loads all 3 starter samples with zero validation errors and balanced milestones', () => {
    for (const sampleId of SAMPLE_IDS) {
      const form = createSampleQuote(sampleId);
      const totals = calculateQuoteTotals(form);
      const issues = validateQuote(form, totals);
      const errors = issues.filter((i) => i.severity === 'error');

      assert.equal(errors.length, 0, `${sampleId} errors: ${errors.map((e) => e.code).join(', ')}`);
      assert.equal(totals.milestonesBalanced, true, `${sampleId} milestones should sum to 100%`);
      assert.ok(totals.total > 0, `${sampleId} total should be positive`);
      assert.ok(totals.optionalLines.length > 0, `${sampleId} should showcase optional add-ons`);
    }
  });

  it('matches the documented Product Design Sprint worked example to the exact cent', () => {
    const form = createSampleQuote('design_sprint');
    const totals = calculateQuoteTotals(form);

    assert.equal(calculateExpiryDate(form.issueDate, form.validityDays), '2026-05-15');
    assert.equal(totals.baseLines.length, 4);
    assert.equal(totals.optionalLines.length, 2);

    assert.equal(totals.baseSubtotal, 7500);
    assert.equal(totals.taxableBaseSubtotal, 7100);
    assert.equal(totals.globalDiscountAmount, 750);
    assert.equal(totals.discountedBase, 6750);
    assert.equal(totals.taxableAfterDiscount, 6390);
    assert.equal(totals.taxAmount, 511.2);
    assert.equal(totals.total, 7261.2);

    assert.equal(totals.depositAmount, 3630.6);
    assert.equal(totals.balanceDue, 3630.6);

    assert.equal(totals.optionalSubtotal, 3000);
    assert.equal(totals.optionalTaxEstimate, 240);
    assert.equal(totals.optionalTotalWithTax, 3240);
    assert.equal(totals.totalIfAllOptionalAccepted, 10501.2);

    assert.deepEqual(
      totals.computedMilestones.map((m) => m.amount),
      [3630.6, 1815.3, 1815.3],
    );
  });

  it('excludes optional add-ons from base total, deposit, and milestones', () => {
    const form = createSampleQuote('design_sprint');
    const baseline = calculateQuoteTotals(form);

    form.items.push({
      id: 'extra-opt',
      title: 'Executive Readout Deck',
      description: 'Slides for board review.',
      quantity: 1,
      unit: 'fixed',
      unitRate: 5000,
      discountPct: 0,
      taxable: true,
      optional: true,
    });

    const next = calculateQuoteTotals(form);
    assert.equal(next.baseSubtotal, baseline.baseSubtotal);
    assert.equal(next.total, baseline.total);
    assert.equal(next.depositAmount, baseline.depositAmount);
    assert.equal(next.optionalSubtotal, baseline.optionalSubtotal + 5000);
    assert.equal(next.optionalTaxEstimate, baseline.optionalTaxEstimate + 400);
    assert.equal(next.totalIfAllOptionalAccepted, baseline.totalIfAllOptionalAccepted + 5400);
  });
});

describe('freelance-quote-pdf-maker calculations & edge cases', () => {
  it('handles fixed discounts with pro-rata taxable allocation', () => {
    const form = createEmptyQuote('2026-04-15');
    form.studioName = 'Studio';
    form.clientCompany = 'Client';
    form.projectTitle = 'Site';
    form.currency = 'USD';
    form.taxRatePct = 10;
    form.discountMode = 'fixed';
    form.discountValue = 200;
    form.items = [
      {
        id: '1',
        title: 'Design',
        description: '',
        quantity: 1,
        unit: 'fixed',
        unitRate: 600,
        discountPct: 0,
        taxable: true,
        optional: false,
      },
      {
        id: '2',
        title: 'Hosting Pass-through',
        description: '',
        quantity: 1,
        unit: 'fixed',
        unitRate: 400,
        discountPct: 0,
        taxable: false,
        optional: false,
      },
    ];

    const totals = calculateQuoteTotals(form);
    // 20% global discount (200 / 1000) → taxable 600 * 0.8 = 480 → tax 10% = 48
    assert.equal(totals.baseSubtotal, 1000);
    assert.equal(totals.globalDiscountAmount, 200);
    assert.equal(totals.discountedBase, 800);
    assert.equal(totals.taxableAfterDiscount, 480);
    assert.equal(totals.taxAmount, 48);
    assert.equal(totals.total, 848);
  });

  it('rounds zero-decimal currencies (VND, JPY) cleanly and keeps milestones exact', () => {
    const form = createEmptyQuote('2026-04-15');
    form.studioName = 'Studio';
    form.clientCompany = 'Client';
    form.projectTitle = 'Landing Page';
    form.currency = 'VND';
    form.taxRatePct = 8;
    form.items = [
      {
        id: 'v1',
        title: 'Thiet ke UI',
        description: '',
        quantity: 1,
        unit: 'fixed',
        unitRate: 10_000_000,
        discountPct: 0,
        taxable: true,
        optional: false,
      },
    ];
    form.milestones = [
      { id: 'm1', label: 'A', percentage: 33.33, dueTrigger: '' },
      { id: 'm2', label: 'B', percentage: 33.33, dueTrigger: '' },
      { id: 'm3', label: 'C', percentage: 33.34, dueTrigger: '' },
    ];

    const totals = calculateQuoteTotals(form);
    assert.equal(totals.total, 10_800_000);
    const msSum = totals.computedMilestones.reduce((s, m) => s + m.amount, 0);
    assert.equal(msSum, 10_800_000);
    assert.equal(formatMoneyForPdf(10_800_000, 'VND'), 'VND 10,800,000');
    assert.equal(formatMoneyForPdf(125000, 'JPY'), 'JPY 125,000');
    assert.equal(formatMoneyForPdf(7261.2, 'USD'), '$7,261.20');
  });

  it('calculates expiry dates accurately in UTC including leap years', () => {
    assert.equal(calculateExpiryDate('2028-02-15', 14), '2028-02-29');
    assert.equal(calculateExpiryDate('2028-02-15', 30), '2028-03-16');
    assert.equal(calculateExpiryDate('2026-12-15', 30), '2027-01-14');
    assert.equal(calculateExpiryDate('invalid-date', 30), '');
    assert.equal(isValidIsoDate('2026-02-29'), false);
    assert.equal(isValidIsoDate('2028-02-29'), true);
  });

  it('reorders items safely without mutating input array', () => {
    const items = ['a', 'b', 'c'];
    assert.deepEqual(reorderList(items, 0, 1), ['b', 'a', 'c']);
    assert.deepEqual(reorderList(items, 2, -1), ['a', 'c', 'b']);
    assert.deepEqual(reorderList(items, 0, -1), ['a', 'b', 'c']);
    assert.deepEqual(reorderList(items, 2, 1), ['a', 'b', 'c']);
    assert.deepEqual(items, ['a', 'b', 'c']);
  });
});

describe('freelance-quote-pdf-maker validation, serialization & WinAnsi', () => {
  it('flags invalid inputs and unbalanced milestones', () => {
    const form = createEmptyQuote('2026-04-15');
    form.issueDate = 'not-a-date';
    form.senderEmail = 'bad-email';
    form.clientEmail = 'also-bad';
    form.items[0].optional = true;
    form.taxRatePct = 80;
    form.depositPct = 120;
    form.discountValue = -5;
    form.milestones = [
      { id: 'm1', label: 'Half', percentage: 40, dueTrigger: '' },
      { id: 'm2', label: 'Rest', percentage: 30, dueTrigger: '' },
    ];

    const totals = calculateQuoteTotals(form);
    const codes = validateQuote(form, totals)
      .filter((i) => i.severity === 'error')
      .map((i) => i.code);

    assert.ok(codes.includes('studio_name_required'));
    assert.ok(codes.includes('client_company_required'));
    assert.ok(codes.includes('project_title_required'));
    assert.ok(codes.includes('issue_date_invalid'));
    assert.ok(codes.includes('sender_email_invalid'));
    assert.ok(codes.includes('client_email_invalid'));
    assert.ok(codes.includes('no_base_items'));
    assert.ok(codes.includes('invalid_line_item'));
    assert.ok(codes.includes('discount_out_of_range'));
    assert.ok(codes.includes('tax_out_of_range'));
    assert.ok(codes.includes('deposit_out_of_range'));
    assert.ok(codes.includes('milestones_sum_mismatch'));
  });

  it('flags fixed discount exceeding base subtotal', () => {
    const form = createSampleQuote('design_sprint');
    form.discountMode = 'fixed';
    form.discountValue = 99_999;
    const totals = calculateQuoteTotals(form);
    const codes = validateQuote(form, totals).map((i) => i.code);
    assert.ok(codes.includes('discount_exceeds_subtotal'));
  });

  it('round-trips JSON drafts and rejects malformed JSON or wrong schemas', () => {
    const sample = createSampleQuote('fullstack_mvp');
    const json = serializeQuoteDraft(sample);
    const parsed = parseQuoteDraft(json);

    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.form.studioName, sample.studioName);
      assert.equal(parsed.form.currency, 'EUR');
      assert.equal(parsed.form.items.length, sample.items.length);
      assert.equal(parsed.form.milestones.length, sample.milestones.length);
    }

    const badJson = parseQuoteDraft('{not json');
    assert.deepEqual(badJson, { ok: false, error: 'invalid_json' });

    const badSchema = parseQuoteDraft(JSON.stringify({ hello: 'world' }));
    assert.deepEqual(badSchema, { ok: false, error: 'invalid_schema' });
  });

  it('sanitizes Vietnamese diacritics and typography safely for WinAnsi PDFs', () => {
    assert.equal(
      sanitizeWinAnsi('Báo giá thiết kế — Đặng Minh Khôi (“ưu đãi” 10% · 500₫)'),
      'Bao gia thiet ke - Dang Minh Khoi ("uu dai" 10% · 500VND)',
    );
    assert.equal(
      sanitizeWinAnsiMultiline('Dòng 1: “Tháng 4”\r\nDòng 2: Đặt cọc 50%'),
      'Dong 1: "Thang 4"\nDong 2: Dat coc 50%',
    );
    assert.equal(sanitizeOutputBasename('Q-2026-041 / Báo giá #1'), 'q-2026-041-bao-gia-1');
    assert.equal(isValidEmail('studio@northstar.local'), true);
    assert.equal(formatTemplate('Page {p} of {t}', { p: 1, t: 3 }), 'Page 1 of 3');
  });

  it('builds a clean plain-text summary including add-ons and milestones', () => {
    const form = createSampleQuote('design_sprint');
    const totals = calculateQuoteTotals(form);
    const text = buildPlainTextSummary(
      form,
      totals,
      {
        quoteHeading: 'Estimate',
        quoteNo: 'Quote #',
        issued: 'Issued',
        validUntil: 'Valid until',
        preparedFor: 'Prepared for',
        from: 'From',
        baseScope: 'Base scope',
        optionalAddons: 'Optional add-ons',
        subtotal: 'Subtotal',
        discount: 'Discount',
        tax: 'Tax',
        total: 'Total',
        deposit: 'Deposit',
        balance: 'Balance',
        optionalTotal: 'Add-ons total',
        combinedTotal: 'Combined total',
        milestonesHeading: 'Payment schedule',
        exclusionsHeading: 'Exclusions',
        termsHeading: 'Terms',
        unitLabels: { hr: 'hr', day: 'day', milestone: 'milestone', fixed: 'fixed', page: 'page' },
      },
      'en-US',
    );

    assert.ok(text.includes('Q-2026-041'));
    assert.ok(text.includes('2026-05-15'));
    assert.ok(text.includes('$7,261.20'));
    assert.ok(text.includes('$10,501.20'));
    assert.ok(text.includes('Design System Token Kit'));
    assert.ok(text.includes('Kickoff Deposit (50%)'));
  });
});
