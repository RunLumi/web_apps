import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPodCsv,
  calculatePod,
  DEFAULT_POD_INPUT,
  MAX_PCT_VALUE,
  MAX_POD_VALUE,
  PLATFORM_PRESETS,
  type PodInput,
} from '../src/apps/pod-profit-calculator/pod.ts';

const approx = (actual: number, expected: number, tolerance = 1e-4) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
};

test('worked example matches default Etsy t-shirt calculation', () => {
  const result = calculatePod(DEFAULT_POD_INPUT);
  assert.ok(result);

  approx(result.discountedPrice, 28.0);
  approx(result.discountAmount, 0.0);
  approx(result.grossRevenue, 32.99);
  approx(result.transactionFee, 2.14435);
  approx(result.paymentFee, 1.2397);
  approx(result.listingFee, 0.2);
  approx(result.totalFees, 3.58405);
  approx(result.totalCost, 23.08405);
  approx(result.netProfit, 9.90595);
  approx(result.profitMarginPct, 30.027129, 1e-3);
  approx(result.roiPct, 42.912531, 1e-3);
  approx(result.breakEvenPrice, 17.054199, 1e-3);
  approx(result.monthlyRevenue, 3299.0);
  approx(result.monthlyProfit, 990.595);

  const atBreakEven = calculatePod({ ...DEFAULT_POD_INPUT, retailPrice: result.breakEvenPrice });
  assert.ok(atBreakEven);
  approx(atBreakEven.netProfit, 0, 1e-6);
});

test('platform presets contain expected fee structures', () => {
  assert.deepEqual(PLATFORM_PRESETS.etsy, {
    transactionPct: 6.5,
    paymentPct: 3.0,
    paymentFixed: 0.25,
    listingFee: 0.2,
  });
  assert.deepEqual(PLATFORM_PRESETS.shopify, {
    transactionPct: 0,
    paymentPct: 2.9,
    paymentFixed: 0.3,
    listingFee: 0,
  });
  assert.deepEqual(PLATFORM_PRESETS['amazon-merch'], {
    transactionPct: 15,
    paymentPct: 0,
    paymentFixed: 0,
    listingFee: 0,
  });
  assert.deepEqual(PLATFORM_PRESETS.custom, {
    transactionPct: 5,
    paymentPct: 2.9,
    paymentFixed: 0.3,
    listingFee: 0,
  });
});

test('discounts and percentage fees produce exact break-even price', () => {
  const input: PodInput = {
    ...DEFAULT_POD_INPUT,
    ...PLATFORM_PRESETS.shopify,
    retailPrice: 35,
    shippingCharged: 5,
    discountPct: 20,
    baseCost: 12,
    fulfillmentShipping: 4.5,
    adCostPerOrder: 5,
    monthlyUnits: 50,
  };
  const result = calculatePod(input);
  assert.ok(result);

  approx(result.discountedPrice, 28);
  approx(result.discountAmount, 7);
  approx(result.grossRevenue, 33);
  approx(result.transactionFee, 0);
  approx(result.paymentFee, 33 * 0.029 + 0.3);
  approx(result.listingFee, 0);
  approx(result.netProfit, 33 - (12 + 4.5 + (33 * 0.029 + 0.3) + 5));

  const check = calculatePod({ ...input, retailPrice: result.breakEvenPrice });
  assert.ok(check);
  approx(check.netProfit, 0, 1e-6);
});

test('amazon merch preset and zero monthly units work cleanly', () => {
  const input: PodInput = {
    ...DEFAULT_POD_INPUT,
    ...PLATFORM_PRESETS['amazon-merch'],
    retailPrice: 19.99,
    shippingCharged: 0,
    baseCost: 10,
    fulfillmentShipping: 0,
    adCostPerOrder: 0,
    monthlyUnits: 0,
  };
  const result = calculatePod(input);
  assert.ok(result);

  approx(result.transactionFee, 19.99 * 0.15);
  approx(result.paymentFee, 0);
  approx(result.monthlyRevenue, 0);
  approx(result.monthlyProfit, 0);
  approx(result.breakEvenPrice, 10 / 0.85);
});

test('negative profit case and shipping-covered break-even clamp to zero', () => {
  const losing = calculatePod({
    ...DEFAULT_POD_INPUT,
    retailPrice: 10,
    shippingCharged: 0,
  });
  assert.ok(losing);
  assert.ok(losing.netProfit < 0);
  assert.ok(losing.profitMarginPct < 0);
  assert.ok(losing.roiPct < 0);

  const shippingCoversAll = calculatePod({
    ...DEFAULT_POD_INPUT,
    retailPrice: 10,
    shippingCharged: 50,
    baseCost: 5,
    fulfillmentShipping: 5,
    adCostPerOrder: 0,
  });
  assert.ok(shippingCoversAll);
  assert.equal(shippingCoversAll.breakEvenPrice, 0);
});

test('invalid inputs and out-of-range bounds return null', () => {
  assert.equal(calculatePod({ ...DEFAULT_POD_INPUT, retailPrice: 0 }), null);
  assert.equal(calculatePod({ ...DEFAULT_POD_INPUT, retailPrice: -5 }), null);
  assert.equal(calculatePod({ ...DEFAULT_POD_INPUT, retailPrice: Number.NaN }), null);
  assert.equal(calculatePod({ ...DEFAULT_POD_INPUT, retailPrice: Number.POSITIVE_INFINITY }), null);
  assert.equal(calculatePod({ ...DEFAULT_POD_INPUT, retailPrice: MAX_POD_VALUE + 1 }), null);
  assert.equal(calculatePod({ ...DEFAULT_POD_INPUT, shippingCharged: -1 }), null);
  assert.equal(calculatePod({ ...DEFAULT_POD_INPUT, baseCost: -0.01 }), null);
  assert.equal(calculatePod({ ...DEFAULT_POD_INPUT, discountPct: -1 }), null);
  assert.equal(calculatePod({ ...DEFAULT_POD_INPUT, discountPct: MAX_PCT_VALUE + 0.1 }), null);
  assert.equal(calculatePod({ ...DEFAULT_POD_INPUT, transactionPct: 100 }), null);
  assert.equal(calculatePod({ ...DEFAULT_POD_INPUT, paymentPct: 100 }), null);
  assert.equal(calculatePod({ ...DEFAULT_POD_INPUT, transactionPct: 60, paymentPct: 40 }), null);
  assert.equal(calculatePod({ ...DEFAULT_POD_INPUT, monthlyUnits: -10 }), null);
});

test('valid boundary values at MAX_PCT_VALUE succeed when combined fees < 100%', () => {
  const result = calculatePod({
    ...DEFAULT_POD_INPUT,
    discountPct: MAX_PCT_VALUE,
    transactionPct: 99,
    paymentPct: 0,
  });
  assert.ok(result);
  approx(result.discountedPrice, DEFAULT_POD_INPUT.retailPrice * 0.01);
});

test('buildPodCsv formats header, rows, and quotes special labels', () => {
  const result = calculatePod(DEFAULT_POD_INPUT);
  assert.ok(result);
  const csv = buildPodCsv(result, {
    metric: 'Metric, "Name"',
    value: 'Amount',
    grossRevenue: 'Gross revenue',
    netProfit: 'Net profit',
    monthlyProfit: 'Monthly profit',
  });
  const lines = csv.split('\n');
  assert.equal(lines[0], '"Metric, ""Name""",Amount');
  assert.ok(lines.includes('Gross revenue,32.99'));
  assert.ok(lines.includes('Net profit,9.91'));
  assert.ok(lines.includes('Monthly profit,990.60'));
  assert.equal(lines.length, 18);
});
