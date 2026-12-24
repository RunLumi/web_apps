import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import {
  buildMarginCsv,
  calculateMarginMarkup,
  carryOverFields,
  DEFAULT_MARGIN_INPUT,
  errorField,
  MARGIN_REFERENCE_TABLE,
  marginFromMarkup,
  MARKUP_REFERENCE_TABLE,
  markupFromMargin,
  MAX_AMOUNT,
  MAX_UNITS,
  referenceRowInput,
} from '../src/apps/margin-markup-calculator/margin.ts';
import { formatNumber } from '../src/lib/i18n/format.ts';
import type { LocaleId } from '../src/lib/i18n/locales.ts';

const EPS = 1e-9;

test('cost-price default example matches worked values exactly', () => {
  const res = calculateMarginMarkup(DEFAULT_MARGIN_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.value.cost, 60);
  assert.equal(res.value.sellingPrice, 100);
  assert.equal(res.value.grossProfit, 40);
  assert.ok(Math.abs(res.value.grossMarginPct - 40) < EPS);
  assert.ok(res.value.markupPct !== null && Math.abs(res.value.markupPct - 200 / 3) < EPS);
  assert.ok(Math.abs(res.value.costSharePct - 60) < EPS);
  assert.ok(Math.abs(res.value.profitSharePct - 40) < EPS);
  assert.equal(res.value.isLoss, false);
  assert.equal(res.value.isBreakEven, false);
  assert.equal(res.value.totalRevenue, 10000);
  assert.equal(res.value.totalCost, 6000);
  assert.equal(res.value.totalGrossProfit, 4000);
});

test('cost-margin mode solves selling price, profit, and markup', () => {
  const res = calculateMarginMarkup({
    ...DEFAULT_MARGIN_INPUT,
    mode: 'cost-margin',
    cost: 60,
    targetMarginPct: 40,
    units: 25,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.ok(Math.abs(res.value.sellingPrice - 100) < EPS);
  assert.ok(Math.abs(res.value.grossProfit - 40) < EPS);
  assert.ok(Math.abs(res.value.grossMarginPct - 40) < EPS);
  assert.ok(res.value.markupPct !== null && Math.abs(res.value.markupPct - 200 / 3) < EPS);
  assert.ok(Math.abs(res.value.totalRevenue - 2500) < EPS);
  assert.ok(Math.abs(res.value.totalGrossProfit - 1000) < EPS);
});

test('cost-markup mode solves selling price, profit, and gross margin', () => {
  const res = calculateMarginMarkup({
    ...DEFAULT_MARGIN_INPUT,
    mode: 'cost-markup',
    cost: 60,
    targetMarkupPct: 50,
    units: 10,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.ok(Math.abs(res.value.sellingPrice - 90) < EPS);
  assert.ok(Math.abs(res.value.grossProfit - 30) < EPS);
  assert.ok(Math.abs(res.value.grossMarginPct - 100 / 3) < EPS);
  assert.ok(res.value.markupPct !== null && Math.abs(res.value.markupPct - 50) < EPS);
  assert.ok(Math.abs(res.value.totalRevenue - 900) < EPS);
  assert.ok(Math.abs(res.value.totalCost - 600) < EPS);
  assert.ok(Math.abs(res.value.totalGrossProfit - 300) < EPS);
});

test('loss scenarios return negative margin and markup cleanly', () => {
  const res = calculateMarginMarkup({
    ...DEFAULT_MARGIN_INPUT,
    mode: 'cost-price',
    cost: 100,
    sellingPrice: 80,
    units: 5,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.value.isLoss, true);
  assert.equal(res.value.isBreakEven, false);
  assert.equal(res.value.grossProfit, -20);
  assert.ok(Math.abs(res.value.grossMarginPct - -25) < EPS);
  assert.ok(res.value.markupPct !== null && Math.abs(res.value.markupPct - -20) < EPS);
  assert.ok(Math.abs(res.value.costSharePct - 125) < EPS);
  assert.equal(res.value.totalGrossProfit, -100);

  const fromNegMarkup = calculateMarginMarkup({
    ...DEFAULT_MARGIN_INPUT,
    mode: 'cost-markup',
    cost: 100,
    targetMarkupPct: -20,
    units: 1,
  });
  assert.equal(fromNegMarkup.ok, true);
  if (!fromNegMarkup.ok) return;
  assert.equal(fromNegMarkup.value.isLoss, true);
  assert.ok(Math.abs(fromNegMarkup.value.sellingPrice - 80) < EPS);
  assert.ok(Math.abs(fromNegMarkup.value.grossMarginPct - -25) < EPS);
});

test('break-even and zero-cost boundary cases', () => {
  const breakEven = calculateMarginMarkup({
    ...DEFAULT_MARGIN_INPUT,
    mode: 'cost-price',
    cost: 50,
    sellingPrice: 50,
    units: 4,
  });
  assert.equal(breakEven.ok, true);
  if (!breakEven.ok) return;
  assert.equal(breakEven.value.isBreakEven, true);
  assert.equal(breakEven.value.isLoss, false);
  assert.equal(breakEven.value.grossProfit, 0);
  assert.equal(breakEven.value.grossMarginPct, 0);
  assert.equal(breakEven.value.markupPct, 0);

  const zeroCost = calculateMarginMarkup({
    ...DEFAULT_MARGIN_INPUT,
    mode: 'cost-price',
    cost: 0,
    sellingPrice: 40,
    units: 3,
  });
  assert.equal(zeroCost.ok, true);
  if (!zeroCost.ok) return;
  assert.equal(zeroCost.value.grossMarginPct, 100);
  assert.equal(zeroCost.value.markupPct, null);
  assert.equal(zeroCost.value.totalGrossProfit, 120);
});

test('strict validation rejects invalid inputs and impossible margin/markup bounds', () => {
  assert.deepEqual(
    calculateMarginMarkup({ ...DEFAULT_MARGIN_INPUT, mode: 'cost-margin', targetMarginPct: 100 }),
    { ok: false, error: 'marginTooHigh' },
  );
  assert.deepEqual(
    calculateMarginMarkup({ ...DEFAULT_MARGIN_INPUT, mode: 'cost-margin', targetMarginPct: 120 }),
    { ok: false, error: 'marginTooHigh' },
  );
  assert.deepEqual(calculateMarginMarkup({ ...DEFAULT_MARGIN_INPUT, mode: 'cost-price', cost: -1 }), {
    ok: false,
    error: 'invalidCost',
  });
  assert.deepEqual(
    calculateMarginMarkup({ ...DEFAULT_MARGIN_INPUT, mode: 'cost-price', sellingPrice: 0 }),
    { ok: false, error: 'invalidPrice' },
  );
  assert.deepEqual(calculateMarginMarkup({ ...DEFAULT_MARGIN_INPUT, mode: 'cost-margin', cost: 0 }), {
    ok: false,
    error: 'costMustBePositive',
  });
  assert.deepEqual(
    calculateMarginMarkup({ ...DEFAULT_MARGIN_INPUT, mode: 'cost-markup', targetMarkupPct: -100 }),
    { ok: false, error: 'markupTooLow' },
  );
  assert.deepEqual(calculateMarginMarkup({ ...DEFAULT_MARGIN_INPUT, units: -5 }), {
    ok: false,
    error: 'invalidUnits',
  });
  assert.deepEqual(
    calculateMarginMarkup({ ...DEFAULT_MARGIN_INPUT, mode: 'cost-price', cost: Number.NaN }),
    { ok: false, error: 'invalidCost' },
  );
});

test('conversion helpers satisfy exact inverse identities and reference tables match', () => {
  const sampleMarkups = [-0.2, 0, 0.1, 0.25, 1 / 3, 0.5, 1, 2.5];
  for (const m of sampleMarkups) {
    const g = marginFromMarkup(m);
    assert.ok(Math.abs(markupFromMargin(g) - m) < EPS);
  }
  assert.ok(Number.isNaN(marginFromMarkup(-1)));
  assert.ok(Number.isNaN(markupFromMargin(1)));

  assert.equal(MARKUP_REFERENCE_TABLE.length, 11);
  assert.ok(MARGIN_REFERENCE_TABLE.length >= 10);

  const row50 = MARKUP_REFERENCE_TABLE.find((r) => r.markupPct === 50);
  assert.ok(row50);
  assert.ok(Math.abs(row50.marginPct - 100 / 3) < EPS);
  assert.ok(Math.abs(row50.multiplier - 1.5) < EPS);

  const row100 = MARKUP_REFERENCE_TABLE.find((r) => r.markupPct === 100);
  assert.ok(row100);
  assert.ok(Math.abs(row100.marginPct - 50) < EPS);
  assert.ok(Math.abs(row100.multiplier - 2) < EPS);
});

test('RFC-4180 CSV export includes calculation rows, reference tables, and escapes special chars', () => {
  const res = calculateMarginMarkup(DEFAULT_MARGIN_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const csv = buildMarginCsv(res.value, {
    csvSectionCalc: 'Summary, "quoted"',
    grossMarginLabel: 'Gross margin (%)',
    markupLabel: 'Markup (%)',
  });

  assert.ok(csv.includes('\r\n'));
  assert.ok(csv.startsWith('"Summary, ""quoted""",'));
  assert.ok(csv.includes('Unit cost,60.00'));
  assert.ok(csv.includes('Selling price,100.00'));
  assert.ok(csv.includes('Gross profit per unit,40.00'));
  assert.ok(csv.includes('Gross margin (%),40.00%'));
  assert.ok(csv.includes('Markup (%),66.67%'));
  assert.ok(csv.includes('Total gross profit,4000.00'));
  assert.ok(csv.includes('50.00%,33.33%,1.50x'));
  assert.ok(csv.includes('40.00%,66.67%,1.67x'));
});

test('switching mode never rounds a valid result into an invalid input', () => {
  const nearFull = calculateMarginMarkup({ ...DEFAULT_MARGIN_INPUT, cost: 1, sellingPrice: 30000 });
  assert.equal(nearFull.ok, true);
  if (!nearFull.ok) return;
  const margin = Number(carryOverFields(nearFull.value).targetMarginPct);
  assert.ok(margin < 100);
  const solved = calculateMarginMarkup({
    ...DEFAULT_MARGIN_INPUT,
    mode: 'cost-margin',
    cost: 1,
    targetMarginPct: margin,
  });
  assert.equal(solved.ok, true);
  if (!solved.ok) return;
  assert.ok(Math.abs(solved.value.sellingPrice - 30000) < 60);

  const tiny = calculateMarginMarkup({ ...DEFAULT_MARGIN_INPUT, cost: 0.001, sellingPrice: 0.001 });
  assert.equal(tiny.ok, true);
  if (!tiny.ok) return;
  assert.equal(carryOverFields(tiny.value).sellingPrice, '0.001');

  const usual = calculateMarginMarkup(DEFAULT_MARGIN_INPUT);
  assert.equal(usual.ok, true);
  if (!usual.ok) return;
  assert.deepEqual(carryOverFields(usual.value), {
    sellingPrice: '100',
    targetMarginPct: '40',
    targetMarkupPct: '66.67',
  });
});

test('CSV follows the semicolon and decimal comma layout', () => {
  const res = calculateMarginMarkup(DEFAULT_MARGIN_INPUT);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  const csv = buildMarginCsv(res.value, { markupLabel: 'A; B' }, { delimiter: ';', decimal: ',' });
  assert.ok(csv.includes('Unit cost;60,00'));
  assert.ok(csv.includes('"A; B";66,67%'));
  assert.ok(csv.includes('50,00%;33,33%;1,50x'));
});

test('applying any reference row reproduces the price that row describes', () => {
  for (const row of [...MARKUP_REFERENCE_TABLE, ...MARGIN_REFERENCE_TABLE]) {
    const target = Number(referenceRowInput(row));
    const res = calculateMarginMarkup({
      ...DEFAULT_MARGIN_INPUT,
      mode: row.source === 'markup' ? 'cost-markup' : 'cost-margin',
      cost: 6000,
      targetMarkupPct: target,
      targetMarginPct: target,
    });
    assert.equal(res.ok, true);
    if (!res.ok) continue;
    assert.equal(res.value.sellingPrice.toFixed(2), (6000 * row.multiplier).toFixed(2));
  }
});

test('each validation error points at the input that caused it', () => {
  const cases = [
    [{ cost: -1 }, 'cost'],
    [{ mode: 'cost-margin', cost: 0 }, 'cost'],
    [{ sellingPrice: 0 }, 'sellingPrice'],
    [{ mode: 'cost-margin', targetMarginPct: 100 }, 'targetMarginPct'],
    [{ mode: 'cost-markup', targetMarkupPct: -100 }, 'targetMarkupPct'],
    [{ units: Number.NaN }, 'units'],
  ] as const;
  for (const [patch, field] of cases) {
    const res = calculateMarginMarkup({ ...DEFAULT_MARGIN_INPUT, ...patch });
    assert.equal(res.ok, false);
    if (res.ok) continue;
    assert.equal(errorField(res.error), field);
  }
  assert.equal(errorField('overflow'), null);
});

test('out-of-range messages state the upper limit in every locale', () => {
  const tooBig = MAX_AMOUNT + 1;
  assert.deepEqual(calculateMarginMarkup({ ...DEFAULT_MARGIN_INPUT, sellingPrice: tooBig }), {
    ok: false,
    error: 'invalidPrice',
  });
  const dir = new URL('../src/apps/margin-markup-calculator/locales/', import.meta.url);
  for (const file of readdirSync(dir)) {
    const id = file.replace('.json', '') as LocaleId;
    const { ui } = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    for (const [key, max] of [
      ['errorInvalidCost', MAX_AMOUNT],
      ['errorInvalidPrice', MAX_AMOUNT],
      ['errorInvalidUnits', MAX_UNITS],
    ] as const) {
      assert.ok(ui[key].includes(formatNumber(id, max)), `${id} ${key}`);
    }
  }
});
