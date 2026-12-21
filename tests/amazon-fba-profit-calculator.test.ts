import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFbaCsv,
  buildSensitivityCurve,
  buildSummaryText,
  calculateFbaComparison,
  CATEGORY_ORDER,
  classifyFbaSize,
  cmToIn,
  DEFAULT_FBA_INPUT,
  getReferralRatePct,
  inToCm,
  kgToLb,
  lbToKg,
  PRODUCT_PRESET_ORDER,
  PRODUCT_PRESETS,
  solveTargetPrice,
  type FbaInput,
} from '../src/apps/amazon-fba-profit-calculator/fba.ts';

test('size-tier classifier covers Small Standard, Large Standard, Large Bulky, and Extra-Large', () => {
  const small = classifyFbaSize(12, 3, 0.5, 0.55);
  assert.equal(small.tier, 'small-standard');
  assert.equal(small.isOversize, false);
  assert.equal(small.usedDimWeight, false);
  assert.equal(small.baseFulfillmentFee, 3.43);

  // Dimensional weight dominates on bulky lightweight Large Standard box
  const lamp = classifyFbaSize(11, 7, 5, 1.85);
  assert.equal(lamp.tier, 'large-standard');
  assert.equal(lamp.usedDimWeight, true);
  assert.ok(Math.abs(lamp.dimWeightLb - 385 / 139) < 1e-6);
  assert.equal(lamp.baseFulfillmentFee, 6.62);

  // Thickness > 0.75 in moves lightweight item into Large Standard
  const hub = classifyFbaSize(6, 4, 1.2, 0.42);
  assert.equal(hub.tier, 'large-standard');
  assert.equal(hub.usedDimWeight, false);
  assert.equal(hub.baseFulfillmentFee, 3.9);

  // Large Bulky (<= 59x33x33, L+G <= 130, weight <= 50)
  const bulky = classifyFbaSize(24, 16, 12, 18);
  assert.equal(bulky.tier, 'large-bulky');
  assert.equal(bulky.isOversize, true);
  assert.ok(bulky.baseFulfillmentFee > 9.61);

  // Extra-Large tiers (note dimensional weight L*W*H / 139 applies up to 150 lb!)
  const xlSmall = classifyFbaSize(65, 12, 8, 30); // dim 44.89 lb
  assert.equal(xlSmall.tier, 'extra-large-0-50');
  assert.equal(xlSmall.isOversize, true);

  const xlMid = classifyFbaSize(65, 15, 9, 40); // dim 63.13 lb
  assert.equal(xlMid.tier, 'extra-large-50-70');
  assert.equal(xlMid.usedDimWeight, true);

  const xlHigh = classifyFbaSize(65, 20, 10, 90); // dim 93.53 lb
  assert.equal(xlHigh.tier, 'extra-large-70-150');

  // Extra-Large 150+ lb uses unit weight only
  const xlHeavy = classifyFbaSize(80, 40, 40, 165);
  assert.equal(xlHeavy.tier, 'extra-large-150-plus');
  assert.equal(xlHeavy.usedDimWeight, false);
  assert.equal(xlHeavy.shippingWeightLb, 165);
});

test('metric and imperial conversion helpers round-trip cleanly', () => {
  assert.ok(Math.abs(cmToIn(inToCm(11)) - 11) < 1e-9);
  assert.ok(Math.abs(kgToLb(lbToKg(1.85)) - 1.85) < 1e-9);
});

test('all 12 category referral presets, tiered $10 threshold, and $0.30 minimum fee', () => {
  assert.equal(CATEGORY_ORDER.length, 12);
  assert.equal(getReferralRatePct('amazon-device', 25, 15), 45);
  assert.equal(getReferralRatePct('home-kitchen', 25, 15), 15);
  assert.equal(getReferralRatePct('electronics', 25, 15), 8);
  assert.equal(getReferralRatePct('apparel', 25, 15), 17);
  assert.equal(getReferralRatePct('automotive', 25, 15), 12);
  assert.equal(getReferralRatePct('custom', 25, 11.5), 11.5);

  // Beauty/Health and Grocery use 8% <= $10, 15% > $10
  assert.equal(getReferralRatePct('beauty-health', 10, 15), 8);
  assert.equal(getReferralRatePct('beauty-health', 10.01, 15), 15);
  assert.equal(getReferralRatePct('grocery', 9.99, 15), 8);
  assert.equal(getReferralRatePct('grocery', 12, 15), 15);

  // Minimum $0.30 referral fee applies to low-price items
  const lowPrice = calculateFbaComparison({ ...DEFAULT_FBA_INPUT, sellingPrice: 1 });
  assert.ok(lowPrice !== null);
  assert.equal(lowPrice.fba.referralFee, 0.3);
  assert.equal(lowPrice.fba.minReferralApplied, true);

  // Zero selling price charges zero referral fee
  const zeroPrice = calculateFbaComparison({ ...DEFAULT_FBA_INPUT, sellingPrice: 0 });
  assert.ok(zeroPrice !== null);
  assert.equal(zeroPrice.fba.referralFee, 0);
  assert.equal(zeroPrice.fba.minReferralApplied, false);
});

test('worked example matches default Wireless Desk Lamp figures exactly', () => {
  const res = calculateFbaComparison(DEFAULT_FBA_INPUT);
  assert.ok(res !== null);

  assert.equal(res.size.tier, 'large-standard');
  assert.equal(res.size.usedDimWeight, true);
  assert.equal(res.size.dimWeightLb.toFixed(2), '2.77');
  assert.equal(res.size.cubicFeet.toFixed(4), '0.2228');

  assert.equal(res.fba.fulfillmentFee.toFixed(2), '6.62');
  assert.equal(res.fba.referralFee.toFixed(2), '5.25');
  assert.equal(res.fba.inboundPlacementFee.toFixed(2), '0.30');
  assert.equal(res.fba.storageFee.toFixed(2), '0.17');
  assert.equal(res.fba.totalMarketplaceFees.toFixed(2), '12.34');
  assert.equal(res.fba.effectiveFeePct.toFixed(2), '35.27');
  assert.equal(res.fba.landedCogs.toFixed(2), '10.25');
  assert.equal(res.fba.ppcCost.toFixed(2), '5.25');
  assert.equal(res.fba.refundAdminFee.toFixed(2), '1.05');
  assert.equal(res.fba.returnCost.toFixed(2), '1.23');
  assert.equal(res.fba.totalCosts.toFixed(2), '29.07');
  assert.equal(res.fba.netProfit.toFixed(2), '5.92');
  assert.equal(res.fba.netMarginPct.toFixed(2), '16.91');
  assert.equal(res.fba.roiPct.toFixed(2), '34.12');
  assert.equal(res.fba.monthlyRevenue.toFixed(2), '10497.00');
  assert.equal(res.fba.monthlyProfit.toFixed(2), '1775.27');
  assert.equal(res.fba.annualProfit.toFixed(2), '21303.24');

  // FBM comparison
  assert.equal(res.fbm.fulfillmentFee.toFixed(2), '9.50');
  assert.equal(res.fbm.netProfit.toFixed(2), '3.51');
  assert.equal(res.fbm.netMarginPct.toFixed(2), '10.04');
  assert.equal(res.profitDeltaFbaMinusFbm.toFixed(2), '2.41');
  assert.equal(res.breakEvenFba, 26.09);
  assert.equal(res.breakEvenFbm, 29.71);

  // Reverse target price solver
  const targetProfit = solveTargetPrice(DEFAULT_FBA_INPUT, 'fba', 'profit', 10);
  assert.equal(targetProfit.requiredPrice, 41.14);
  assert.ok((targetProfit.projected?.netProfit ?? 0) >= 10);

  const targetMargin = solveTargetPrice(DEFAULT_FBA_INPUT, 'fba', 'margin', 25);
  assert.equal(targetMargin.requiredPrice, 41.82);
  assert.ok((targetMargin.projected?.netMarginPct ?? 0) >= 25);
});

test('all four product presets compute cleanly with valid break-even prices', () => {
  for (const id of PRODUCT_PRESET_ORDER) {
    const presetInput: FbaInput = { ...DEFAULT_FBA_INPUT, ...PRODUCT_PRESETS[id].values };
    const res = calculateFbaComparison(presetInput);
    assert.ok(res !== null, `preset ${id} should be valid`);
    assert.ok(res.fba.netProfit > 0, `preset ${id} FBA profit should be positive`);
    assert.ok(res.breakEvenFba !== null && res.breakEvenFba < presetInput.sellingPrice);
  }
});

test('Q4 peak storage increases fee for both standard and oversize items', () => {
  const stdOff = calculateFbaComparison({ ...DEFAULT_FBA_INPUT, storageSeason: 'off-peak' });
  const stdPeak = calculateFbaComparison({ ...DEFAULT_FBA_INPUT, storageSeason: 'peak' });
  assert.ok(stdOff && stdPeak);
  assert.ok(stdPeak.fba.storageFee > stdOff.fba.storageFee * 3);

  const overBase: FbaInput = {
    ...DEFAULT_FBA_INPUT,
    lengthIn: 30,
    widthIn: 20,
    heightIn: 15,
    weightLb: 22,
  };
  const overOff = calculateFbaComparison({ ...overBase, storageSeason: 'off-peak' });
  const overPeak = calculateFbaComparison({ ...overBase, storageSeason: 'peak' });
  assert.ok(overOff && overPeak);
  assert.equal(overOff.size.isOversize, true);
  assert.ok(overPeak.fba.storageFee > overOff.fba.storageFee * 2);
});

test('PPC unit mode, FBA fee override, low-inventory fee, and refund admin cap', () => {
  const custom = calculateFbaComparison({
    ...DEFAULT_FBA_INPUT,
    sellingPrice: 300,
    category: 'home-kitchen',
    ppcMode: 'unit',
    ppcSpendPerUnit: 12,
    fbaFeeOverride: 8.5,
    lowInventoryFeePerUnit: 0.45,
  });
  assert.ok(custom !== null);
  assert.equal(custom.fba.ppcCost, 12);
  assert.equal(custom.fba.fulfillmentFee, 8.5);
  assert.equal(custom.fba.lowInventoryFee, 0.45);
  // 20% of $45 referral fee = $9, capped at $5.00
  assert.equal(custom.fba.refundAdminFee, 5);
});

test('reverse solver handles $10 tier cliff and rejects unreachable margin targets', () => {
  const beautyInput: FbaInput = {
    ...DEFAULT_FBA_INPUT,
    category: 'beauty-health',
    unitCost: 1.5,
    freightDutyPerUnit: 0.3,
    prepPackagingPerUnit: 0.2,
    lengthIn: 6,
    widthIn: 3,
    heightIn: 0.5,
    weightLb: 0.25,
    ppcAcosPct: 10,
    returnRatePct: 2,
  };
  const solved = solveTargetPrice(beautyInput, 'fba', 'profit', 1);
  assert.ok(solved.requiredPrice !== null && solved.requiredPrice <= 10);
  assert.ok((solved.projected?.netProfit ?? 0) >= 1);

  const impossible = solveTargetPrice(
    { ...DEFAULT_FBA_INPUT, ppcAcosPct: 60, returnRatePct: 30 },
    'fba',
    'margin',
    40,
  );
  assert.equal(impossible.requiredPrice, null);
  assert.equal(impossible.projected, null);
});

test('sensitivity curve, CSV export formula safety, and summary text', () => {
  const curve = buildSensitivityCurve(DEFAULT_FBA_INPUT, 15);
  assert.equal(curve.length, 15);
  assert.ok(curve[0].price < curve[14].price);

  const csv = buildFbaCsv(curve, {
    colPrice: '=Price',
    colFbaProfit: 'FBA Profit',
    colFbaMargin: 'FBA Margin',
    colFbmProfit: 'FBM Profit',
    colFbmMargin: 'FBM Margin',
  });
  assert.ok(csv.startsWith("'=Price,"), 'formula-like CSV header must be neutralized');

  const res = calculateFbaComparison(DEFAULT_FBA_INPUT);
  assert.ok(res !== null);
  const summary = buildSummaryText(res, 'fba', 'Large Standard', {
    modeLabel: 'Mode',
    modeFba: 'FBA',
    modeFbm: 'FBM',
    sizeTierLabel: 'Tier',
    dimWeightLabel: 'Dim',
    shippingWeightLabel: 'Ship',
    sellingPrice: 'Price',
    referralFee: 'Referral',
    fbaFulfillmentFee: 'FBA Fee',
    fbmFulfillmentCost: 'FBM Fee',
    storageFee: 'Storage',
    landedCogsLabel: 'COGS',
    ppcCost: 'PPC',
    returnCost: 'Returns',
    netProfitLabel: 'Net Profit',
    breakEvenPrice: 'BE',
    notAvailable: 'N/A',
    monthlyProfit: 'Monthly',
    annualProfit: 'Annual',
  });
  assert.ok(summary.includes('$5.92'));
  assert.ok(summary.includes('Large Standard'));
});

test('invalid and out-of-bounds inputs return null', () => {
  assert.equal(calculateFbaComparison({ ...DEFAULT_FBA_INPUT, sellingPrice: -1 }), null);
  assert.equal(calculateFbaComparison({ ...DEFAULT_FBA_INPUT, lengthIn: 0 }), null);
  assert.equal(calculateFbaComparison({ ...DEFAULT_FBA_INPUT, weightLb: Number.NaN }), null);
  assert.equal(calculateFbaComparison({ ...DEFAULT_FBA_INPUT, ppcAcosPct: 100 }), null);
  assert.equal(calculateFbaComparison({ ...DEFAULT_FBA_INPUT, returnRatePct: 100 }), null);
  assert.equal(calculateFbaComparison({ ...DEFAULT_FBA_INPUT, fbaFeeOverride: -5 }), null);
  assert.equal(solveTargetPrice(DEFAULT_FBA_INPUT, 'fba', 'margin', 99).requiredPrice, null);
});
