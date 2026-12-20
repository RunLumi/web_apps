import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildComparisonCsv,
  buildQuoteText,
  calculateFee,
  compareProcessors,
  DEFAULT_FEE_INPUT,
  detectPreset,
  PROCESSOR_PRESETS,
  type ComparisonRow,
  type FeeInput,
} from '../src/apps/payment-fee-reverse-calculator/fees.ts';

function closeTo(actual: number, expected: number, tolerance: number = 1e-6): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

test('worked example: Stripe Online Card reverse gross-up on $100.00 net', () => {
  const res = calculateFee(DEFAULT_FEE_INPUT);
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value.chargeAmount, 103.3);
  assert.equal(res.value.feeAmount, 3.3);
  assert.equal(res.value.netAmount, 100);
  assert.equal(res.value.pennyVariance, 0);
  assert.equal(res.value.wasFeeCapped, false);
  closeTo(res.value.exactUnroundedCharge, 100.3 / 0.971, 1e-9);
  closeTo(res.value.effectiveFeePct, (3.3 / 103.3) * 100, 1e-6);
  assert.equal(res.value.monthlyOrders, 100);
  assert.equal(res.value.monthlyFees, 330);
  assert.equal(res.value.annualFees, 3960);
  assert.equal(res.value.annualNet, 120000);
  assert.equal(res.value.annualGross, 123960);
});

test('PayPal Standard and PayPal Invoicing reverse gross-up penny verification', () => {
  const stdRes = calculateFee({
    ...DEFAULT_FEE_INPUT,
    baseRatePct: PROCESSOR_PRESETS['paypal-standard'].ratePct,
    fixedFee: PROCESSOR_PRESETS['paypal-standard'].fixedFee,
    feeCap: PROCESSOR_PRESETS['paypal-standard'].feeCap,
  });
  if (!stdRes.ok) assert.fail(stdRes.error);
  assert.equal(stdRes.value.chargeAmount, 104.12);
  assert.equal(stdRes.value.feeAmount, 4.12);
  assert.equal(stdRes.value.netAmount, 100);
  assert.equal(stdRes.value.annualFees, 4944);

  const invRes = calculateFee({
    ...DEFAULT_FEE_INPUT,
    baseRatePct: PROCESSOR_PRESETS['paypal-invoice'].ratePct,
    fixedFee: PROCESSOR_PRESETS['paypal-invoice'].fixedFee,
    feeCap: PROCESSOR_PRESETS['paypal-invoice'].feeCap,
  });
  if (!invRes.ok) assert.fail(invRes.error);
  assert.equal(invRes.value.chargeAmount, 103.59);
  assert.equal(invRes.value.feeAmount, 3.59);
  assert.equal(invRes.value.netAmount, 100);
});

test('forward mode deducts exact fee from charged amount', () => {
  const res = calculateFee({
    ...DEFAULT_FEE_INPUT,
    mode: 'forward',
    amount: 100,
  });
  if (!res.ok) assert.fail(res.error);

  assert.equal(res.value.chargeAmount, 100);
  assert.equal(res.value.feeAmount, 3.2);
  assert.equal(res.value.netAmount, 96.8);
  closeTo(res.value.effectiveFeePct, 3.2, 1e-6);
  assert.equal(res.value.monthlyGross, 10000);
  assert.equal(res.value.monthlyFees, 320);
  assert.equal(res.value.monthlyNet, 9680);
});

test('Stripe ACH fee cap applies cleanly in both reverse and forward modes', () => {
  const ach = PROCESSOR_PRESETS['stripe-ach'];

  const smallReverse = calculateFee({
    ...DEFAULT_FEE_INPUT,
    amount: 100,
    baseRatePct: ach.ratePct,
    fixedFee: ach.fixedFee,
    feeCap: ach.feeCap,
  });
  if (!smallReverse.ok) assert.fail(smallReverse.error);
  assert.equal(smallReverse.value.wasFeeCapped, false);
  assert.equal(smallReverse.value.chargeAmount, 100.81);
  assert.equal(smallReverse.value.feeAmount, 0.81);
  assert.equal(smallReverse.value.netAmount, 100);
  assert.equal(smallReverse.value.annualFees, 972);

  const largeReverse = calculateFee({
    ...DEFAULT_FEE_INPUT,
    amount: 1000,
    baseRatePct: ach.ratePct,
    fixedFee: ach.fixedFee,
    feeCap: ach.feeCap,
  });
  if (!largeReverse.ok) assert.fail(largeReverse.error);
  assert.equal(largeReverse.value.wasFeeCapped, true);
  assert.equal(largeReverse.value.chargeAmount, 1005);
  assert.equal(largeReverse.value.feeAmount, 5);
  assert.equal(largeReverse.value.netAmount, 1000);

  const largeForward = calculateFee({
    ...DEFAULT_FEE_INPUT,
    mode: 'forward',
    amount: 1000,
    baseRatePct: ach.ratePct,
    fixedFee: ach.fixedFee,
    feeCap: ach.feeCap,
  });
  if (!largeForward.ok) assert.fail(largeForward.error);
  assert.equal(largeForward.value.wasFeeCapped, true);
  assert.equal(largeForward.value.feeAmount, 5);
  assert.equal(largeForward.value.netAmount, 995);
  closeTo(largeForward.value.effectiveFeePct, 0.5, 1e-6);
});

test('add-on surcharges stack correctly in reverse mode with and without cap', () => {
  const cardWithAddons = calculateFee({
    ...DEFAULT_FEE_INPUT,
    includeInternational: true,
    internationalPct: 1.5,
    includeFx: true,
    fxPct: 1.0,
    includeThirdParty: true,
    thirdPartyPct: 2.0,
  });
  if (!cardWithAddons.ok) assert.fail(cardWithAddons.error);
  closeTo(cardWithAddons.value.addonRatePct, 4.5, 1e-9);
  closeTo(cardWithAddons.value.totalRatePct, 7.4, 1e-9);
  assert.ok(cardWithAddons.value.netAmount >= 100);
  closeTo(cardWithAddons.value.feeAmount, cardWithAddons.value.baseFeeAmount + cardWithAddons.value.addonFeeAmount, 1e-6);

  const expectedCharge = (100 + 0.3) / (1 - 0.074);
  closeTo(cardWithAddons.value.exactUnroundedCharge, expectedCharge, 1e-9);
  // At 108.31, raw fee is 108.31 * 0.074 + 0.30 = 8.31494 -> rounds to 8.31, net = 100.00 exact
  assert.equal(cardWithAddons.value.chargeAmount, 108.31);
  assert.equal(cardWithAddons.value.feeAmount, 8.31);
  assert.equal(cardWithAddons.value.netAmount, 100);

  // Capped base fee + uncapped FX add-on on $1,000 target net
  const achWithFx = calculateFee({
    ...DEFAULT_FEE_INPUT,
    amount: 1000,
    baseRatePct: 0.8,
    fixedFee: 0,
    feeCap: 5,
    includeFx: true,
    fxPct: 1.0,
  });
  if (!achWithFx.ok) assert.fail(achWithFx.error);
  assert.equal(achWithFx.value.wasFeeCapped, true);
  assert.equal(achWithFx.value.baseFeeAmount, 5);
  assert.ok(achWithFx.value.netAmount >= 1000);
  closeTo(achWithFx.value.exactUnroundedCharge, 1005 / 0.99, 1e-9);
});

test('edge cases: zero fee, zero orders, and micro-transaction where fixed fee exceeds charge', () => {
  const zeroFee = calculateFee({
    ...DEFAULT_FEE_INPUT,
    baseRatePct: 0,
    fixedFee: 0,
    feeCap: null,
    monthlyOrders: 0,
  });
  if (!zeroFee.ok) assert.fail(zeroFee.error);
  assert.equal(zeroFee.value.chargeAmount, 100);
  assert.equal(zeroFee.value.feeAmount, 0);
  assert.equal(zeroFee.value.netAmount, 100);
  assert.equal(zeroFee.value.effectiveFeePct, 0);
  assert.equal(zeroFee.value.annualFees, 0);

  const microForward = calculateFee({
    ...DEFAULT_FEE_INPUT,
    mode: 'forward',
    amount: 0.1,
  });
  if (!microForward.ok) assert.fail(microForward.error);
  assert.equal(microForward.value.feeAmount, 0.3);
  assert.equal(microForward.value.netAmount, -0.2);
  closeTo(microForward.value.effectiveFeePct, 300, 1e-9);
});

test('compareProcessors sorts by lowest effective fee % and includes custom row when active', () => {
  const activeRes = calculateFee(DEFAULT_FEE_INPUT);
  if (!activeRes.ok) assert.fail(activeRes.error);
  const rows: ComparisonRow[] = compareProcessors(DEFAULT_FEE_INPUT, 'stripe-card', activeRes.value);
  assert.equal(rows.length, 7);
  assert.equal(rows[0].id, 'stripe-ach');
  assert.equal(rows[0].isCheapest, true);
  assert.equal(rows[rows.length - 1].id, 'paypal-standard');
  for (let i = 1; i < rows.length; i += 1) {
    assert.ok(rows[i].effectiveFeePct >= rows[i - 1].effectiveFeePct - 1e-9);
  }

  const customInput: FeeInput = {
    ...DEFAULT_FEE_INPUT,
    baseRatePct: 0.5,
    fixedFee: 0,
    feeCap: null,
  };
  const customRes = calculateFee(customInput);
  if (!customRes.ok) assert.fail(customRes.error);
  const customRows: ComparisonRow[] = compareProcessors(customInput, 'custom', customRes.value);
  assert.equal(customRows.length, 8);
  assert.equal(customRows[0].id, 'custom');
  assert.equal(customRows[0].isCustom, true);
  assert.equal(customRows[0].isCheapest, true);
});

test('detectPreset matches presets and falls back to custom', () => {
  assert.equal(detectPreset(2.9, 0.3, null, 'shopify-basic'), 'shopify-basic');
  assert.equal(detectPreset(2.9, 0.3, 0, 'square-online'), 'square-online');
  assert.equal(detectPreset(0.8, 0, 5, 'stripe-card'), 'stripe-ach');
  assert.equal(detectPreset(2.1, 0.25, null, 'stripe-card'), 'custom');
});

test('buildComparisonCsv escapes formula prefixes and buildQuoteText includes key numbers', () => {
  const activeRes = calculateFee(DEFAULT_FEE_INPUT);
  if (!activeRes.ok) assert.fail(activeRes.error);
  const rows: ComparisonRow[] = compareProcessors(DEFAULT_FEE_INPUT, 'stripe-card', activeRes.value);
  const ui: Record<string, string> = {
    colProcessor: '=Processor',
    colRateFormula: 'Formula',
    colCharge: 'Charge',
    colFee: 'Fee',
    colNet: 'Net',
    colEffectivePct: 'Effective %',
    colAnnualFees: 'Annual',
    colCapped: 'Capped',
    presetStripeCard: 'Stripe Card',
    presetStripeAch: 'Stripe ACH',
    capShortLabel: 'cap',
    yesLabel: 'Yes',
    noLabel: 'No',
  };

  const csv = buildComparisonCsv(rows, ui);
  const lines = csv.split('\n');
  assert.equal(lines.length, 8);
  assert.ok(lines[0].startsWith('"\'=Processor"'));
  assert.ok(csv.includes('"Stripe ACH"'));
  assert.ok(csv.includes('103.30'));

  const quote = buildQuoteText(activeRes.value, 'stripe-card', ui);
  assert.ok(quote.includes('103.30'));
  assert.ok(quote.includes('3.30'));
  assert.ok(quote.includes('3960.00'));
});

test('validation rejects invalid bounds with specific error codes', () => {
  const badAmount = calculateFee({ ...DEFAULT_FEE_INPUT, amount: 0 });
  if (badAmount.ok) assert.fail('Expected invalidAmount');
  assert.equal(badAmount.error, 'invalidAmount');

  const badRate = calculateFee({ ...DEFAULT_FEE_INPUT, baseRatePct: 96 });
  if (badRate.ok) assert.fail('Expected invalidRate');
  assert.equal(badRate.error, 'invalidRate');

  const badFixed = calculateFee({ ...DEFAULT_FEE_INPUT, fixedFee: -1 });
  if (badFixed.ok) assert.fail('Expected invalidFixedFee');
  assert.equal(badFixed.error, 'invalidFixedFee');

  const badCap = calculateFee({ ...DEFAULT_FEE_INPUT, feeCap: -5 });
  if (badCap.ok) assert.fail('Expected invalidFeeCap');
  assert.equal(badCap.error, 'invalidFeeCap');

  const badAddon = calculateFee({
    ...DEFAULT_FEE_INPUT,
    includeFx: true,
    fxPct: 120,
  });
  if (badAddon.ok) assert.fail('Expected invalidAddonRate');
  assert.equal(badAddon.error, 'invalidAddonRate');

  const totalTooHigh = calculateFee({
    ...DEFAULT_FEE_INPUT,
    baseRatePct: 60,
    includeInternational: true,
    internationalPct: 25,
    includeFx: true,
    fxPct: 20,
  });
  if (totalTooHigh.ok) assert.fail('Expected totalRateTooHigh');
  assert.equal(totalTooHigh.error, 'totalRateTooHigh');

  const badOrders = calculateFee({ ...DEFAULT_FEE_INPUT, monthlyOrders: 12.5 });
  if (badOrders.ok) assert.fail('Expected invalidOrders');
  assert.equal(badOrders.error, 'invalidOrders');
});
