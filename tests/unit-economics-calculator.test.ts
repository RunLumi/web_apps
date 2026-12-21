import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  buildBreakEvenCurve,
  buildCsvReport,
  buildSummaryText,
  calculateUnitEconomics,
  CURRENCY_ORDER,
  DEFAULT_INPUT,
  PRESET_ORDER,
  PRESETS,
  validateInput,
  type ReportLabels,
} from '../src/apps/unit-economics-calculator/unitEconomics.ts';

function near(actual: number, expected: number, eps = 1e-6, label?: string): void {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label ? `${label}: ` : ''}expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

const sampleLabels: ReportLabels = {
  title: 'Unit Economics & Contribution Margin Report',
  colLineItem: 'Line item',
  colPerUnit: 'Per unit',
  colPctNet: '% of net rev',
  colMonthly: 'Monthly total',
  grossPrice: 'Selling price (gross)',
  discount: 'Discounts & promo',
  returns: 'Returns & refunds',
  netRevenue: 'Net revenue',
  cogs: 'COGS',
  inboundFreight: 'Inbound freight & duties',
  cm1: 'Gross profit / CM1',
  outboundShipping: 'Outbound shipping & fulfillment',
  packaging: 'Packaging & inserts',
  paymentFees: 'Payment processing fees',
  marketplaceCommission: 'Marketplace / affiliate commission',
  variableSupport: 'Variable support / hosting',
  cm2: 'CM2 (after fulfillment & fees)',
  cac: 'Paid marketing CAC',
  cm3: 'CM3 (exact unit contribution)',
  monthlyFixedOverhead: 'Monthly fixed overhead',
  monthlyOperatingProfit: 'Monthly operating profit',
  breakEvenUnits: 'Break-even units / mo',
  breakEvenNetRevenue: 'Break-even net rev / mo',
  breakEvenUnitsPreCac: 'Pre-CAC (CM2):',
  expectedLifetimeOrders: 'Expected lifetime orders (total)',
  grossProfitLtv: 'Gross-profit LTV (CM1)',
  contributionLtv: 'Contribution LTV (CM2)',
  netLifetimeProfit: 'Net lifetime profit',
  ltvToCac: 'LTV : CAC (CM2 basis)',
  cacPaybackOrders: 'CAC payback',
  notApplicable: 'N/A',
  unitsLabel: 'units',
};

describe('unit-economics-calculator', () => {
  it('matches the exact worked DTC e-commerce example', () => {
    const val = validateInput(DEFAULT_INPUT);
    assert.equal(val.valid, true);
    assert.deepEqual(val.errors, []);

    const res = calculateUnitEconomics(DEFAULT_INPUT);
    near(res.sellingPrice, 80, 1e-9, 'sellingPrice');
    near(res.discountAmount, 8, 1e-9, 'discountAmount');
    near(res.priceAfterDiscount, 72, 1e-9, 'priceAfterDiscount');
    near(res.returnAllowance, 3.6, 1e-9, 'returnAllowance');
    near(res.netRevenue, 68.4, 1e-9, 'netRevenue');

    near(res.totalDirectCogs, 20, 1e-9, 'totalDirectCogs');
    near(res.grossProfit, 48.4, 1e-9, 'grossProfit');
    near(res.cm1, 48.4, 1e-9, 'cm1');
    near(res.cm1MarginFraction, 48.4 / 68.4, 1e-9, 'cm1MarginFraction');
    near(res.cm1MarginFraction * 100, 70.7602339, 1e-5, 'cm1MarginPct');

    near(res.paymentPercentFee, 1.8, 1e-9, 'paymentPercentFee (2.5% of $72)');
    near(res.totalPaymentFees, 2.1, 1e-9, 'totalPaymentFees');
    near(res.totalFulfillment, 9, 1e-9, 'totalFulfillment');
    near(res.totalFeesAndSupport, 3.4, 1e-9, 'totalFeesAndSupport');
    near(res.cm2, 36, 1e-9, 'cm2');
    near(res.cm2MarginFraction * 100, 52.6315789, 1e-5, 'cm2MarginPct');

    near(res.cm3, 20, 1e-9, 'cm3');
    near(res.cm3MarginFraction * 100, 29.239766, 1e-5, 'cm3MarginPct');

    assert.equal(res.breakEvenUnits, 500);
    near(res.breakEvenNetRevenue ?? 0, 34200, 1e-9, 'breakEvenNetRevenue');
    assert.equal(res.breakEvenUnitsPreCac, 278);

    near(res.monthlyOperatingProfit, 6000, 1e-9, 'monthlyOperatingProfit');
    assert.equal(res.aboveBreakEven, true);
    assert.equal(res.marginOfSafetyUnits, 300);

    near(res.expectedLifetimeOrders, 2.5, 1e-9, 'expectedLifetimeOrders');
    near(res.grossProfitLtv, 121, 1e-9, 'grossProfitLtv');
    near(res.contributionLtv, 90, 1e-9, 'contributionLtv');
    near(res.netLifetimeProfit, 74, 1e-9, 'netLifetimeProfit');
    near(res.ltvToCacContribution ?? 0, 5.625, 1e-9, 'ltvToCacContribution');
    near(res.cacPaybackOrders ?? 0, 16 / 36, 1e-9, 'cacPaybackOrders');
    assert.equal(res.cacPaybackMonths, null);
  });

  it('validates and computes all 3 business model presets cleanly', () => {
    for (const presetId of PRESET_ORDER) {
      const preset = PRESETS[presetId];
      assert.equal(validateInput(preset).valid, true, `preset ${presetId} must be valid`);
      const res = calculateUnitEconomics(preset);
      assert.ok(res.netRevenue > 0);
      assert.ok(res.cm1 > res.cm2 || preset.outboundShipping + preset.packaging + preset.paymentFixedFee + preset.variableSupport === 0);
      assert.ok(res.cm3 > 0, `preset ${presetId} should start with positive CM3`);
      assert.ok(res.breakEvenUnits !== null && res.breakEvenUnits > 0);
      if (preset.ltvMode === 'churn') {
        assert.ok(res.cacPaybackMonths !== null);
        near(res.expectedLifetimeOrders, 100 / preset.monthlyChurnPct, 1e-9);
      }
    }
  });

  it('maintains exact waterfall continuity from gross price to CM3', () => {
    const res = calculateUnitEconomics(PRESETS['subscription-box']);
    assert.equal(res.waterfall.length, 11);
    const gross = res.waterfall[0];
    const net = res.waterfall[3];
    const cm1 = res.waterfall[5];
    const cm2 = res.waterfall[8];
    const cm3 = res.waterfall[10];

    near(gross.endY + res.waterfall[1].value + res.waterfall[2].value, net.value, 1e-9);
    near(net.value + res.waterfall[4].value, cm1.value, 1e-9);
    near(cm1.value + res.waterfall[6].value + res.waterfall[7].value, cm2.value, 1e-9);
    near(cm2.value + res.waterfall[9].value, cm3.value, 1e-9);
    near(res.waterfall[9].startY, cm2.value, 1e-9);
    near(res.waterfall[9].endY, cm3.value, 1e-9);
  });

  it('calculates payment fees on discounted price and commissions on net revenue', () => {
    const res = calculateUnitEconomics({
      ...DEFAULT_INPUT,
      sellingPrice: 100,
      discountPct: 20, // collected gross = 80
      returnRatePct: 25, // net revenue = 60
      paymentProcessingPct: 3,
      paymentFixedFee: 0.5,
      marketplaceCommissionPct: 10,
      variableSupport: 0,
    });
    near(res.priceAfterDiscount, 80, 1e-9);
    near(res.netRevenue, 60, 1e-9);
    near(res.paymentPercentFee, 2.4, 1e-9, '3% of $80');
    near(res.totalPaymentFees, 2.9, 1e-9);
    near(res.marketplaceCommission, 6, 1e-9, '10% of $60');
  });

  it('handles edge cases: zero CAC, zero overhead, negative CM2 and negative CM3', () => {
    const zeroCac = calculateUnitEconomics({ ...DEFAULT_INPUT, cac: 0, monthlyFixedOverhead: 0 });
    assert.equal(zeroCac.ltvToCacContribution, null);
    assert.equal(zeroCac.ltvToCacGross, null);
    assert.equal(zeroCac.breakEvenUnits, 0);
    near(zeroCac.cacPaybackOrders ?? -1, 0, 1e-9);

    const negCm3 = calculateUnitEconomics({ ...DEFAULT_INPUT, cac: 45 });
    assert.equal(negCm3.unitProfitablePreCac, true);
    assert.equal(negCm3.unitProfitablePostCac, false);
    assert.equal(negCm3.breakEvenUnits, null);
    assert.equal(negCm3.breakEvenNetRevenue, null);
    assert.ok(negCm3.breakEvenUnitsPreCac !== null && negCm3.breakEvenUnitsPreCac > 0);
    assert.equal(negCm3.aboveBreakEven, null);

    const negCm2 = calculateUnitEconomics({ ...DEFAULT_INPUT, cogs: 90 });
    assert.equal(negCm2.unitProfitablePreCac, false);
    assert.equal(negCm2.unitProfitablePostCac, false);
    assert.equal(negCm2.breakEvenUnits, null);
    assert.equal(negCm2.breakEvenUnitsPreCac, null);
    assert.equal(negCm2.cacPaybackOrders, null);
  });

  it('builds a break-even curve crossing zero at break-even units', () => {
    const res = calculateUnitEconomics(DEFAULT_INPUT);
    const { maxUnits, points } = buildBreakEvenCurve(res, 20);
    assert.ok(maxUnits >= (res.breakEvenUnits ?? 0));
    assert.equal(points.length, 21);
    near(points[0].profitCm3, -DEFAULT_INPUT.monthlyFixedOverhead, 1e-9);
    assert.ok(points[points.length - 1].profitCm3 > 0);
    const beProfit = (res.breakEvenUnits ?? 0) * res.cm3 - res.monthlyFixedOverhead;
    near(beProfit, 0, 1e-9);
  });

  it('rejects invalid and out-of-range inputs', () => {
    assert.equal(validateInput({ ...DEFAULT_INPUT, sellingPrice: 0 }).valid, false);
    assert.equal(validateInput({ ...DEFAULT_INPUT, discountPct: 100 }).valid, false);
    assert.equal(validateInput({ ...DEFAULT_INPUT, returnRatePct: -1 }).valid, false);
    assert.equal(validateInput({ ...DEFAULT_INPUT, cogs: -5 }).valid, false);
    assert.equal(validateInput({ ...DEFAULT_INPUT, cac: Number.NaN }).valid, false);
    assert.equal(validateInput({ ...DEFAULT_INPUT, paymentProcessingPct: 60 }).valid, false);
    assert.equal(validateInput({ ...DEFAULT_INPUT, marketplaceCommissionPct: 95 }).valid, false);
    assert.equal(validateInput({ ...DEFAULT_INPUT, ltvMode: 'repeats', expectedLifetimeOrders: 0.5 }).valid, false);
    assert.equal(validateInput({ ...DEFAULT_INPUT, ltvMode: 'churn', monthlyChurnPct: 0 }).valid, false);
  });

  it('generates valid CSV and summary text for supported currencies', () => {
    const res = calculateUnitEconomics(DEFAULT_INPUT);
    assert.equal(CURRENCY_ORDER.length, 7);

    const csv = buildCsvReport(res, 'USD', sampleLabels);
    const csvLines = csv.split('\n');
    assert.ok(csvLines.length >= 25);
    assert.ok(csvLines[0].includes('USD'));
    assert.ok(csv.includes('68.40'));
    assert.ok(csv.includes('500'));

    const csvVnd = buildCsvReport(res, 'VND', sampleLabels);
    assert.ok(csvVnd.includes('VND'));

    const summary = buildSummaryText(res, 'USD', sampleLabels);
    assert.ok(summary.includes('$68.40'));
    assert.ok(summary.includes('$20.00'));
    assert.ok(summary.includes('5.63x'));
    assert.ok(summary.includes('500 units'));
  });

  it('enforces exact 1:1 ui key parity and non-empty strings between en.json and vi.json', () => {
    const en = JSON.parse(
      readFileSync(new URL('../src/apps/unit-economics-calculator/locales/en.json', import.meta.url), 'utf8'),
    ) as { title: string; description: string; steps: string[]; example: string; faqs: { q: string; a: string }[]; ui: Record<string, string> };
    const vi = JSON.parse(
      readFileSync(new URL('../src/apps/unit-economics-calculator/locales/vi.json', import.meta.url), 'utf8'),
    ) as { title: string; description: string; steps: string[]; example: string; faqs: { q: string; a: string }[]; ui: Record<string, string> };

    const enKeys = Object.keys(en.ui).sort();
    const viKeys = Object.keys(vi.ui).sort();
    assert.deepEqual(enKeys, viKeys);
    assert.equal(en.steps.length, 3);
    assert.equal(vi.steps.length, 3);
    assert.ok(en.faqs.length >= 2);
    assert.ok(vi.faqs.length >= 2);

    for (const k of enKeys) {
      assert.ok(en.ui[k].trim().length > 0, `empty en.ui.${k}`);
      assert.ok(vi.ui[k].trim().length > 0, `empty vi.ui.${k}`);
    }
  });
});
