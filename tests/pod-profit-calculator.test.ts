import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import {
  buildPodCsv,
  calculatePod,
  DEFAULT_POD_INPUT,
  formatPodField,
  invalidPodFields,
  parsePodField,
  MAX_PCT_VALUE,
  MAX_POD_VALUE,
  PLATFORM_PRESETS,
  type PodInput,
  roundUpToCent,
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
  assert.ok(result.roiPct !== null);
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
  assert.ok(losing.roiPct !== null && losing.roiPct < 0);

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

test('ROI is null, not 0%, when total cost is zero and every output stays finite', () => {
  const free: PodInput = {
    ...DEFAULT_POD_INPUT,
    baseCost: 0,
    fulfillmentShipping: 0,
    adCostPerOrder: 0,
    transactionPct: 0,
    paymentPct: 0,
    paymentFixed: 0,
    listingFee: 0,
  };
  const result = calculatePod(free);
  assert.ok(result);
  assert.equal(result.totalCost, 0);
  assert.ok(result.netProfit > 0);
  assert.equal(result.roiPct, null);
  for (const [key, value] of Object.entries(result)) {
    if (typeof value === 'number') assert.ok(Number.isFinite(value), `${key} is ${value}`);
  }
  assert.ok(buildPodCsv(result, {}).split('\n').includes('ROI (%),'));

  // The smallest positive cost still gives a finite, large return instead of null.
  const tinyCost = calculatePod({ ...free, baseCost: 0.01 });
  assert.ok(tinyCost && tinyCost.roiPct !== null);
  assert.ok(Number.isFinite(tinyCost.roiPct) && tinyCost.roiPct > 1000);
});

test('roundUpToCent rounds money up to whole cents without float drift', () => {
  assert.equal(roundUpToCent(0), 0);
  assert.equal(roundUpToCent(-0.004), 0);
  assert.equal(roundUpToCent(17), 17);
  assert.equal(roundUpToCent(0.1 + 0.2), 0.3);
  assert.equal(roundUpToCent(0.000001), 0.01);
  assert.equal(roundUpToCent(11.764705), 11.77);
  assert.equal(roundUpToCent(17.054199), 17.06);
});

test('break-even price shown and exported is rounded up so it never loses money', () => {
  const result = calculatePod(DEFAULT_POD_INPUT);
  assert.ok(result);
  const shown = roundUpToCent(result.breakEvenPrice);
  assert.equal(shown, 17.06);

  const atShown = calculatePod({ ...DEFAULT_POD_INPUT, retailPrice: shown });
  assert.ok(atShown && atShown.netProfit >= 0 && atShown.netProfit < 0.01);

  // The former display, rounded down to 17.05, leaves a small loss.
  const belowShown = calculatePod({ ...DEFAULT_POD_INPUT, retailPrice: 17.05 });
  assert.ok(belowShown && belowShown.netProfit < 0);

  const lines = buildPodCsv(result, {}).split('\n');
  assert.ok(lines.includes('Break-even retail price,17.06'));

  // When shipping already covers all costs, the break-even price stays at zero.
  const covered = calculatePod({ ...DEFAULT_POD_INPUT, shippingCharged: 50, baseCost: 5 });
  assert.ok(covered);
  assert.equal(covered.breakEvenPrice, 0);
  assert.equal(roundUpToCent(covered.breakEvenPrice), 0);
});

test('every locale keeps titles within 60 and descriptions within 155 characters', () => {
  const dir = new URL('../src/apps/pod-profit-calculator/locales/', import.meta.url);
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const { title, description } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    assert.ok(
      title.length > 0 && title.length <= 60,
      file + ' title has ' + title.length + ' characters',
    );
    assert.ok(
      description.length > 0 && description.length <= 155,
      file + ' description has ' + description.length + ' characters',
    );
  }
});

test('fields accept a decimal comma in comma locales and reject invalid text', () => {
  assert.equal(parsePodField('4,99', 'fr'), 4.99);
  assert.equal(parsePodField('4,99', 'pt-BR'), 4.99);
  assert.equal(parsePodField('4.99', 'it'), 4.99);
  assert.equal(parsePodField('1.250,5', 'it'), 1250.5);
  assert.equal(parsePodField('1,250.5', 'en'), 1250.5);
  assert.equal(formatPodField(4.99, 'pt-PT'), '4,99');
  assert.equal(formatPodField(4.99, 'en'), '4.99');
  for (const bad of ['', '   ', 'abc', '4,9,9']) {
    assert.ok(Number.isNaN(parsePodField(bad, 'fr')), bad);
  }
  for (const value of Object.values(DEFAULT_POD_INPUT)) {
    assert.equal(parsePodField(formatPodField(value, 'fr'), 'fr'), value);
  }
});

test('invalid fields are named so the form can mark them', () => {
  assert.deepEqual(invalidPodFields(DEFAULT_POD_INPUT), []);
  assert.deepEqual(invalidPodFields({ ...DEFAULT_POD_INPUT, retailPrice: 0 }), ['retailPrice']);
  assert.deepEqual(invalidPodFields({ ...DEFAULT_POD_INPUT, baseCost: MAX_POD_VALUE }), []);
  assert.deepEqual(invalidPodFields({ ...DEFAULT_POD_INPUT, baseCost: Number.NaN, discountPct: 100 }), [
    'baseCost',
    'discountPct',
  ]);
  assert.deepEqual(invalidPodFields({ ...DEFAULT_POD_INPUT, transactionPct: 60, paymentPct: 40 }), [
    'transactionPct',
    'paymentPct',
  ]);
});

test('CSV follows the locale layout with semicolons and decimal commas', () => {
  const result = calculatePod(DEFAULT_POD_INPUT);
  assert.ok(result);
  const lines = buildPodCsv(
    result,
    { metric: 'a;b', value: 'c,d' },
    {
      delimiter: ';',
      decimal: ',',
    },
  ).split('\n');
  assert.equal(lines[0], '"a;b";c,d');
  assert.ok(lines.includes('Net profit per unit;9,91'));
  assert.ok(lines.includes('Monthly units;100'));
  assert.equal(buildPodCsv(result, { value: 'c,d' }).split('\n')[0], 'Metric,"c,d"');
});

test('costs that cancel revenue give a profit of exactly zero, never "-0.00"', () => {
  const noFees: PodInput = {
    ...DEFAULT_POD_INPUT,
    shippingCharged: 0,
    transactionPct: 0,
    paymentPct: 0,
    paymentFixed: 0,
    listingFee: 0,
    adCostPerOrder: 0,
  };
  // 8.05 + 4.99 is 13.04, but the float sum is slightly larger than 13.04.
  const even = calculatePod({
    ...noFees,
    retailPrice: 13.04,
    baseCost: 8.05,
    fulfillmentShipping: 4.99,
  });
  assert.ok(even);
  assert.ok(Object.is(even.netProfit, 0));
  assert.ok(Object.is(even.profitMarginPct, 0));
  assert.ok(Object.is(even.roiPct, 0));
  assert.ok(Object.is(even.monthlyProfit, 0));
  assert.ok(buildPodCsv(even, {}).split('\n').includes('Net profit per unit,0.00'));

  // Boundary: a real loss far below a cent keeps its sign, also at the largest accepted amounts.
  const loss = calculatePod({
    ...noFees,
    retailPrice: 13.04,
    baseCost: 8.050001,
    fulfillmentShipping: 4.99,
  });
  assert.ok(loss && loss.netProfit < 0);
  const large = calculatePod({
    ...noFees,
    retailPrice: MAX_POD_VALUE - 0.01,
    baseCost: MAX_POD_VALUE,
    fulfillmentShipping: 0,
  });
  assert.ok(large && large.netProfit < -0.009);

  // Failure path: a one cent loss is still reported as a loss.
  const cent = calculatePod({
    ...noFees,
    retailPrice: 13.03,
    baseCost: 8.05,
    fulfillmentShipping: 4.99,
  });
  assert.ok(cent && cent.netProfit < 0);
  assert.ok(buildPodCsv(cent, {}).split('\n').includes('Net profit per unit,-0.01'));
});
