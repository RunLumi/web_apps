import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBreakdownSummaryText,
  buildEtsyCsv,
  buildSensitivityCurve,
  calculateEtsyOrder,
  COUNTRY_PRESETS,
  DEFAULT_ETSY_INPUT,
  escapeCsvCell,
  OFFSITE_ADS_CAP,
  SHOP_PRESETS,
  simulateMonthlyShop,
  solvePriceForTargetMargin,
  solvePriceForTargetProfit,
  solveTargetPrice,
} from '../src/apps/etsy-fee-profit-calculator/etsy.ts';

function assertClose(actual: number, expected: number, tolerance = 1e-4, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${msg ?? 'Expected close values'}: got ${actual}, expected ${expected} (tol ${tolerance})`,
  );
}

test('default Handmade Candle worked example matches exact math', () => {
  const res = calculateEtsyOrder(DEFAULT_ETSY_INPUT);
  assert.ok(res !== null);

  assertClose(res.orderRevenue, 33.5, 1e-6);
  assertClose(res.listingFee, 0.2, 1e-6);
  assertClose(res.transactionFee, 2.1775, 1e-6);
  assertClose(res.paymentProcessingFee, 1.255, 1e-6);
  assertClose(res.offsiteAdsFee, 0, 1e-6);
  assertClose(res.totalEtsyFees, 3.6325, 1e-6);
  assertClose(res.effectiveFeePct, 10.843284, 1e-4);
  assertClose(res.totalCosts, 18.8325, 1e-6);
  assertClose(res.netProfit, 14.6675, 1e-6);
  assertClose(res.netMarginPct, 43.783582, 1e-4);
  assertClose(res.roiPct, 77.883977, 1e-4);
  assert.ok(res.breakEvenPrice !== null);
  assertClose(res.breakEvenPrice, 11.792818, 1e-4);

  const sim = simulateMonthlyShop(DEFAULT_ETSY_INPUT);
  assert.ok(sim !== null);
  assert.equal(sim.offsiteAdsRateApplied, 15);
  assertClose(sim.blendedFeesPerOrder, 4.38625, 1e-5);
  assertClose(sim.blendedEffectiveFeePct, 13.093284, 1e-4);
  assertClose(sim.blendedProfitPerOrder, 13.91375, 1e-5);
  assertClose(sim.monthlyRevenue, 2010, 1e-4);
  assertClose(sim.monthlyProfit, 834.825, 1e-4);
  assertClose(sim.annualRunRateProfit, 10017.9, 1e-4);
});

test('all shop presets calculate valid orders', () => {
  for (const preset of Object.values(SHOP_PRESETS)) {
    const res = calculateEtsyOrder({
      ...DEFAULT_ETSY_INPUT,
      ...preset.values,
    });
    assert.ok(res !== null, `Preset ${preset.id} should be valid`);
    assert.ok(res.netProfit > 0, `Preset ${preset.id} should yield positive profit`);
  }

  // Digital Printable: zero COGS and zero shipping
  const digital = calculateEtsyOrder({
    ...DEFAULT_ETSY_INPUT,
    ...SHOP_PRESETS.digital.values,
  });
  assert.ok(digital !== null);
  assertClose(digital.orderRevenue, 9.5);
  assertClose(digital.totalCogs, 0);
  assertClose(digital.actualShippingCost, 0);

  // POD Tee: 10% discount applies to item price, NOT shipping charged
  const pod = calculateEtsyOrder({
    ...DEFAULT_ETSY_INPUT,
    ...SHOP_PRESETS['pod-tee'].values,
  });
  assert.ok(pod !== null);
  assertClose(pod.discountAmount, 3.2);
  assertClose(pod.discountedItemTotal, 28.8);
  assertClose(pod.orderRevenue, 33.79);

  // Custom Jewelry: gift wrap is included in transaction fee base
  const jewelry = calculateEtsyOrder({
    ...DEFAULT_ETSY_INPUT,
    ...SHOP_PRESETS.jewelry.values,
  });
  assert.ok(jewelry !== null);
  assertClose(jewelry.orderRevenue, 73);
  assertClose(jewelry.transactionFee, 73 * 0.065);
});

test('auto-renew toggle and quantity scale listing fees and COGS', () => {
  const on = calculateEtsyOrder({
    ...DEFAULT_ETSY_INPUT,
    quantity: 3,
    autoRenewSold: true,
  });
  const off = calculateEtsyOrder({
    ...DEFAULT_ETSY_INPUT,
    quantity: 3,
    autoRenewSold: false,
  });
  assert.ok(on !== null && off !== null);
  assertClose(on.listingFee, 0.6);
  assertClose(off.listingFee, 0);
  assertClose(on.totalCogs, 22.5);
  assertClose(on.netProfit - off.netProfit, -0.6);
  assertClose(on.profitPerUnit, on.netProfit / 3);
});

test('country presets apply regulatory fee and optional currency conversion', () => {
  const uk = calculateEtsyOrder({
    ...DEFAULT_ETSY_INPUT,
    paymentPct: COUNTRY_PRESETS.uk.paymentPct,
    paymentFixed: COUNTRY_PRESETS.uk.paymentFixed,
    regulatoryPct: COUNTRY_PRESETS.uk.regulatoryPct,
    currencyConversionEnabled: true,
    currencyConversionPct: 2.5,
  });
  assert.ok(uk !== null);
  assertClose(uk.paymentProcessingFee, 33.5 * 0.04 + 0.2);
  assertClose(uk.regulatoryFee, 33.5 * 0.0032);
  assertClose(uk.currencyConversionFee, 33.5 * 0.025);

  const eu = calculateEtsyOrder({
    ...DEFAULT_ETSY_INPUT,
    paymentPct: COUNTRY_PRESETS.eu.paymentPct,
    paymentFixed: COUNTRY_PRESETS.eu.paymentFixed,
    regulatoryPct: COUNTRY_PRESETS.eu.regulatoryPct,
  });
  assert.ok(eu !== null);
  assertClose(eu.paymentProcessingFee, 33.5 * 0.04 + 0.3);
  assertClose(eu.regulatoryFee, 33.5 * 0.004);
  assertClose(eu.currencyConversionFee, 0);
});

test('offsite ads fee respects 12%, 15%, and $100 per-order cap', () => {
  const small12 = calculateEtsyOrder({
    ...DEFAULT_ETSY_INPUT,
    offsiteAdsRate: 12,
  });
  assert.ok(small12 !== null);
  assertClose(small12.offsiteAdsFee, 33.5 * 0.12);
  assert.equal(small12.offsiteAdsCapped, false);

  const large15 = calculateEtsyOrder({
    ...DEFAULT_ETSY_INPUT,
    itemPrice: 1200,
    shippingCharged: 0,
    offsiteAdsRate: 15,
  });
  assert.ok(large15 !== null);
  assert.equal(large15.offsiteAdsFee, OFFSITE_ADS_CAP);
  assert.equal(large15.offsiteAdsCapped, true);
});

test('Etsy Ads ROAS mode scales ad cost with revenue and handles 0 ROAS', () => {
  const roas4 = calculateEtsyOrder({
    ...DEFAULT_ETSY_INPUT,
    adMode: 'roas',
    adRoas: 4,
  });
  assert.ok(roas4 !== null);
  assertClose(roas4.etsyAdsCost, 33.5 / 4);

  const roas0 = calculateEtsyOrder({
    ...DEFAULT_ETSY_INPUT,
    adMode: 'roas',
    adRoas: 0,
  });
  assert.ok(roas0 !== null);
  assertClose(roas0.etsyAdsCost, 0);
});

test('reverse target price solver handles break-even, profit, margin, and $100 offsite ads cap', () => {
  // Default target profit $15
  const priceProfit = solvePriceForTargetProfit(DEFAULT_ETSY_INPUT, 15);
  assert.ok(priceProfit !== null);
  assertClose(priceProfit, 28.367403, 1e-4);
  const checkProfit = calculateEtsyOrder({ ...DEFAULT_ETSY_INPUT, itemPrice: priceProfit });
  assert.ok(checkProfit !== null);
  assertClose(checkProfit.netProfit, 15, 1e-4);

  // Target margin 35%
  const priceMargin = solvePriceForTargetMargin(DEFAULT_ETSY_INPUT, 35);
  assert.ok(priceMargin !== null);
  assertClose(priceMargin, 22.698198, 1e-4);
  const checkMargin = calculateEtsyOrder({ ...DEFAULT_ETSY_INPUT, itemPrice: priceMargin });
  assert.ok(checkMargin !== null);
  assertClose(checkMargin.netMarginPct, 35, 1e-4);

  // Break-even round-trip
  const base = calculateEtsyOrder(DEFAULT_ETSY_INPUT);
  assert.ok(base !== null && base.breakEvenPrice !== null);
  const beCheck = calculateEtsyOrder({ ...DEFAULT_ETSY_INPUT, itemPrice: base.breakEvenPrice });
  assert.ok(beCheck !== null);
  assertClose(beCheck.netProfit, 0, 1e-4);

  // Capped Offsite Ads regime (high-ticket target profit)
  const cappedInput = {
    ...DEFAULT_ETSY_INPUT,
    cogsPerUnit: 250,
    actualShippingCost: 20,
    offsiteAdsRate: 15 as const,
  };
  const cappedTarget = solveTargetPrice(cappedInput, 'profit', 600);
  assert.ok(cappedTarget.requiredPrice !== null && cappedTarget.projectedOrder !== null);
  assert.equal(cappedTarget.projectedOrder.offsiteAdsCapped, true);
  assertClose(cappedTarget.projectedOrder.offsiteAdsFee, 100, 1e-6);
  assertClose(cappedTarget.projectedOrder.netProfit, 600, 1e-4);

  // Capped Offsite Ads regime with target margin
  const cappedMargin = solveTargetPrice(cappedInput, 'margin', 50);
  assert.ok(cappedMargin.requiredPrice !== null && cappedMargin.projectedOrder !== null);
  assert.equal(cappedMargin.projectedOrder.offsiteAdsCapped, true);
  assertClose(cappedMargin.projectedOrder.netMarginPct, 50, 1e-4);

  // High margin (80%) becomes reachable once the $100 Offsite Ads cap kicks in!
  const cappedHighMargin = solveTargetPrice(
    { ...DEFAULT_ETSY_INPUT, offsiteAdsRate: 15 },
    'margin',
    80,
  );
  assert.ok(cappedHighMargin.requiredPrice !== null && cappedHighMargin.projectedOrder !== null);
  assert.equal(cappedHighMargin.projectedOrder.offsiteAdsCapped, true);
  assertClose(cappedHighMargin.projectedOrder.netMarginPct, 80, 1e-4);

  // Truly unreachable margin (> 100% - 6.5% - 3% = 90.5%) returns null
  const impossible = solvePriceForTargetMargin(
    { ...DEFAULT_ETSY_INPUT, offsiteAdsRate: 15 },
    92,
  );
  assert.equal(impossible, null);
});

test('sensitivity curve spans break-even and switches from negative to positive profit', () => {
  const curve = buildSensitivityCurve(DEFAULT_ETSY_INPUT, 21);
  assert.equal(curve.length, 21);
  assert.ok(curve[0].netProfit < 0);
  assert.ok(curve[curve.length - 1].netProfit > 0);
  for (let i = 1; i < curve.length; i++) {
    assert.ok(curve[i].price > curve[i - 1].price);
    assert.ok(curve[i].netProfit > curve[i - 1].netProfit);
  }
});

test('CSV export neutralizes formula injection and preserves negative numeric values', () => {
  assert.equal(escapeCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeCsvCell('-cmd'), "'-cmd");
  assert.equal(escapeCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapeCsvCell('\t=1+1'), "'\t=1+1");
  assert.equal(escapeCsvCell('=1,2'), "\"'=1,2\"");
  assert.equal(escapeCsvCell('-5.20'), '-5.20');
  assert.equal(escapeCsvCell('Item "A", B'), '"Item ""A"", B"');

  const res = calculateEtsyOrder(DEFAULT_ETSY_INPUT)!;
  const sim = simulateMonthlyShop(DEFAULT_ETSY_INPUT)!;
  const csv = buildEtsyCsv(res, sim, { colItem: '=EVIL', netProfit: 'Net profit' });
  assert.ok(csv.startsWith("'=EVIL,Amount\n"));
  assert.ok(csv.includes('Net profit,14.67'));

  const text = buildBreakdownSummaryText(res, sim, '$', { netProfit: 'Net profit' });
  assert.ok(text.includes('Net profit: $14.67'));
});

test('invalid and out-of-bounds inputs return null', () => {
  assert.equal(calculateEtsyOrder({ ...DEFAULT_ETSY_INPUT, itemPrice: -1 }), null);
  assert.equal(calculateEtsyOrder({ ...DEFAULT_ETSY_INPUT, quantity: 0 }), null);
  assert.equal(calculateEtsyOrder({ ...DEFAULT_ETSY_INPUT, quantity: 1.5 }), null);
  assert.equal(calculateEtsyOrder({ ...DEFAULT_ETSY_INPUT, discountPct: 100 }), null);
  assert.equal(
    calculateEtsyOrder({ ...DEFAULT_ETSY_INPUT, transactionPct: 60, paymentPct: 50 }),
    null,
  );
  assert.equal(calculateEtsyOrder({ ...DEFAULT_ETSY_INPUT, itemPrice: Number.NaN }), null);
});
