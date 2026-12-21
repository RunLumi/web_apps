import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adjustCustomSplit,
  BOUNDS,
  buildBudgetCsv,
  buildSummaryText,
  calculateBudgetSummary,
  calculateCompoundGrowth,
  calculateGrowthSeries,
  computeBarChartGeometry,
  computeDonutSlices,
  createSampleDocument,
  exportBudgetJson,
  getActiveSplit,
  importBudgetJson,
  PRESET_SPLITS,
  toMonthlyIncome,
  validateItemInput,
  validateSplit,
} from '../src/apps/budget-50-30-20-allocator/budget.ts';

test('sample document matches exact worked example totals and bucket statuses', () => {
  const doc = createSampleDocument();
  const split = getActiveSplit(doc.preset, doc.customSplit);
  const summary = calculateBudgetSummary(doc.incomeInput, doc.frequency, split, doc.items);

  assert.equal(summary.monthlyIncome, 5000);
  assert.equal(summary.annualIncome, 60000);
  assert.equal(summary.totalPlanned, 5000);
  assert.equal(summary.unallocated, 0);
  assert.equal(summary.totalPlannedPctOfIncome, 1);
  assert.equal(summary.savingsRatePct, 0.19);

  const needs = summary.buckets.find((b) => b.bucket === 'needs');
  const wants = summary.buckets.find((b) => b.bucket === 'wants');
  const savings = summary.buckets.find((b) => b.bucket === 'savings');

  assert.ok(needs && wants && savings);
  assert.equal(needs.targetAmount, 2500);
  assert.equal(needs.plannedAmount, 2450);
  assert.equal(needs.remaining, 50);
  assert.equal(needs.status, 'under');

  assert.equal(wants.targetAmount, 1500);
  assert.equal(wants.plannedAmount, 1600);
  assert.equal(wants.remaining, -100);
  assert.equal(wants.status, 'over');

  assert.equal(savings.targetAmount, 1000);
  assert.equal(savings.plannedAmount, 950);
  assert.equal(savings.remaining, 50);
  assert.equal(savings.status, 'under');
});

test('toMonthlyIncome converts all pay frequencies accurately and guards invalid inputs', () => {
  assert.equal(toMonthlyIncome(5000, 'monthly'), 5000);
  assert.ok(Math.abs(toMonthlyIncome(2000, 'biweekly') - (2000 * 26) / 12) < 1e-9);
  assert.ok(Math.abs(toMonthlyIncome(1000, 'weekly') - (1000 * 52) / 12) < 1e-9);
  assert.equal(toMonthlyIncome(60000, 'annual'), 5000);
  assert.equal(toMonthlyIncome(-100, 'monthly'), 0);
  assert.equal(toMonthlyIncome(Number.NaN, 'annual'), 0);
});

test('adjustCustomSplit keeps allocation locked to 100% including boundary cases', () => {
  const start = { ...PRESET_SPLITS.classic };
  const s1 = adjustCustomSplit(start, 'needs', 60);
  assert.equal(s1.needs, 60);
  assert.equal(s1.needs + s1.wants + s1.savings, 100);
  assert.equal(validateSplit(s1), 'ok');

  const s2 = adjustCustomSplit(start, 'savings', 100);
  assert.deepEqual(s2, { needs: 0, wants: 0, savings: 100 });

  const s3 = adjustCustomSplit(s2, 'savings', 40);
  assert.equal(s3.savings, 40);
  assert.equal(s3.needs + s3.wants + s3.savings, 100);
  assert.equal(s3.needs, 30);
  assert.equal(s3.wants, 30);
});

test('validateSplit rejects out-of-range and non-100 sums', () => {
  assert.equal(validateSplit({ needs: 50, wants: 30, savings: 20 }), 'ok');
  assert.equal(validateSplit({ needs: -5, wants: 55, savings: 50 }), 'OUT_OF_RANGE');
  assert.equal(validateSplit({ needs: 101, wants: 0, savings: 0 }), 'OUT_OF_RANGE');
  assert.equal(validateSplit({ needs: 50, wants: 30, savings: 15 }), 'SUM_NOT_100');
});

test('validateItemInput enforces name presence, max length, and numeric bounds', () => {
  assert.equal(validateItemInput('Rent', 1650), 'ok');
  assert.equal(validateItemInput('   ', 100), 'NAME_REQUIRED');
  assert.equal(validateItemInput('a'.repeat(BOUNDS.maxNameLength + 1), 100), 'NAME_TOO_LONG');
  assert.equal(validateItemInput('Rent', -1), 'AMOUNT_INVALID');
  assert.equal(validateItemInput('Rent', Number.NaN), 'AMOUNT_INVALID');
  assert.equal(validateItemInput('Rent', BOUNDS.maxAmount + 1), 'AMOUNT_INVALID');
});

test('compound growth preview matches exact worked example projections at 7%', () => {
  const series = calculateGrowthSeries(950, 7);
  assert.deepEqual(
    series.map((p) => ({
      years: p.years,
      contributed: Math.round(p.contributed),
      fv: Math.round(p.futureValue),
      growth: Math.round(p.growth),
    })),
    [
      { years: 1, contributed: 11400, fv: 11773, growth: 373 },
      { years: 5, contributed: 57000, fv: 68013, growth: 11013 },
      { years: 10, contributed: 114000, fv: 164431, growth: 50431 },
      { years: 20, contributed: 228000, fv: 494880, growth: 266880 },
    ],
  );

  const zeroRate = calculateCompoundGrowth(500, 0, 10);
  assert.equal(zeroRate.contributed, 60000);
  assert.equal(zeroRate.futureValue, 60000);
  assert.equal(zeroRate.growth, 0);

  const zeroContrib = calculateCompoundGrowth(0, 7, 10);
  assert.equal(zeroContrib.futureValue, 0);
});

test('SVG bar chart geometry and donut slices compute clean coordinates and handle empty spending', () => {
  const doc = createSampleDocument();
  const summary = calculateBudgetSummary(doc.incomeInput, doc.frequency, PRESET_SPLITS.classic, doc.items);

  const bars = computeBarChartGeometry(summary, 560, 250);
  assert.equal(bars.groups.length, 3);
  assert.equal(bars.groups.find((g) => g.bucket === 'wants')?.isOver, true);
  assert.equal(bars.groups.find((g) => g.bucket === 'needs')?.isOver, false);
  assert.ok(bars.maxValue >= 2500);

  const slices = computeDonutSlices(summary, 74);
  assert.equal(slices.length, 3);
  const fractionSum = slices.map((s) => s.fraction).reduce((acc, v) => acc + v, 0);
  assert.ok(Math.abs(fractionSum - 1) < 1e-9);

  const emptySummary = calculateBudgetSummary(5000, 'monthly', PRESET_SPLITS.classic, []);
  assert.deepEqual(computeDonutSlices(emptySummary, 74), []);
});

test('buildBudgetCsv escapes quotes and neutralizes spreadsheet formula prefixes', () => {
  const doc = createSampleDocument();
  doc.items = [{ id: 'f1', name: '=SUM(A1:A2)', bucket: 'needs', amount: 100 }];
  const summary = calculateBudgetSummary(doc.incomeInput, doc.frequency, PRESET_SPLITS.classic, doc.items);
  const csv = buildBudgetCsv(doc, summary);
  assert.ok(csv.includes('"\'=SUM(A1:A2)"'));
  assert.ok(csv.includes('"Summary"'));
  assert.ok(csv.includes('"Item"'));
});

test('exportBudgetJson and importBudgetJson round-trip cleanly and reject invalid backups', () => {
  const doc = createSampleDocument();
  doc.exportedAt = '2026-12-21';
  const json = exportBudgetJson(doc);
  const okRes = importBudgetJson(json);
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.deepEqual(okRes.doc, doc);
  }

  assert.deepEqual(importBudgetJson('x'.repeat(BOUNDS.maxImportChars + 1)), { ok: false, errorCode: 'TOO_LARGE' });
  assert.deepEqual(importBudgetJson('{bad'), { ok: false, errorCode: 'INVALID_JSON' });
  assert.deepEqual(importBudgetJson('[]'), { ok: false, errorCode: 'INVALID_SCHEMA' });
  assert.deepEqual(importBudgetJson(JSON.stringify({ ...doc, schemaVersion: 2 })), { ok: false, errorCode: 'UNSUPPORTED_VERSION' });
  assert.deepEqual(importBudgetJson(JSON.stringify({ ...doc, currency: 'ZZZ' })), { ok: false, errorCode: 'INVALID_CURRENCY' });
  assert.deepEqual(importBudgetJson(JSON.stringify({ ...doc, frequency: 'daily' })), { ok: false, errorCode: 'INVALID_FREQUENCY' });
  assert.deepEqual(importBudgetJson(JSON.stringify({ ...doc, incomeInput: -5 })), { ok: false, errorCode: 'INVALID_INCOME' });
  assert.deepEqual(importBudgetJson(JSON.stringify({ ...doc, preset: 'unknown' })), { ok: false, errorCode: 'INVALID_PRESET' });
  assert.deepEqual(importBudgetJson(JSON.stringify({ ...doc, customSplit: { needs: 50, wants: 50, savings: 50 } })), { ok: false, errorCode: 'INVALID_SPLIT' });
  assert.deepEqual(importBudgetJson(JSON.stringify({ ...doc, expectedReturnPct: 50 })), { ok: false, errorCode: 'INVALID_RETURN' });
  assert.deepEqual(importBudgetJson(JSON.stringify({ ...doc, items: [{ id: 'a', name: 'X', bucket: 'needs', amount: -1 }] })), { ok: false, errorCode: 'INVALID_ITEMS' });
  assert.deepEqual(
    importBudgetJson(
      JSON.stringify({
        ...doc,
        items: [
          { id: 'dup', name: 'One', bucket: 'needs', amount: 10 },
          { id: 'dup', name: 'Two', bucket: 'wants', amount: 20 },
        ],
      }),
    ),
    { ok: false, errorCode: 'DUPLICATE_ITEM_ID' },
  );
});

test('buildSummaryText outputs concise plain-text plan summary', () => {
  const doc = createSampleDocument();
  const summary = calculateBudgetSummary(doc.incomeInput, doc.frequency, PRESET_SPLITS.classic, doc.items);
  const growth = calculateGrowthSeries(950, 7);
  const text = buildSummaryText(summary, growth, '50/30/20', 7, {
    heading: 'Plan',
    monthlyIncome: 'Income',
    rule: 'Rule',
    totalPlanned: 'Planned',
    unallocated: 'Unallocated',
    savingsRate: 'Savings',
    target: 'Target',
    planned: 'Actual',
    remaining: 'Left',
    overBy: 'Over',
    growthHeading: 'Growth',
    yearsUnit: 'yr',
    bucketNames: { needs: 'Needs', wants: 'Wants', savings: 'Savings' },
    formatMoney: (v) => `$${Math.round(v)}`,
    formatPct: (f) => `${Math.round(f * 100)}%`,
  });

  assert.ok(text.includes('Income: $5000'));
  assert.ok(text.includes('Over $100'));
  assert.ok(text.includes('20 yr: $494880'));
});
