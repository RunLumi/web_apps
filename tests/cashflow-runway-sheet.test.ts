import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASELINE_SCENARIO,
  BOUNDS,
  addMonths,
  buildCsvProjection,
  calculateProjection,
  computeGroupedBarGeometry,
  computeRunwayCurveGeometry,
  createSampleDocument,
  exportDocumentJson,
  importDocumentJson,
  isValidMonth,
  itemOccursInMonth,
  monthDiff,
  validateCashflowItemInput,
  type CashflowDocument,
  type CashflowItem,
} from '../src/apps/cashflow-runway-sheet/cashflow.ts';

test('month helpers handle valid months, diffs, and year rollovers', () => {
  assert.equal(isValidMonth('2027-01'), true);
  assert.equal(isValidMonth('2027-12'), true);
  assert.equal(isValidMonth('2027-00'), false);
  assert.equal(isValidMonth('2027-13'), false);
  assert.equal(isValidMonth('1969-12'), false);
  assert.equal(isValidMonth('2027-1'), false);
  assert.equal(monthDiff('2027-01', '2028-03'), 14);
  assert.equal(addMonths('2027-11', 3), '2028-02');
  assert.equal(addMonths('2027-01', 0), '2027-01');
  assert.equal(addMonths('2027-01', 12), '2028-01');
});

test('itemOccursInMonth respects frequency and optional endMonth', () => {
  const quarterly: CashflowItem = {
    id: 'q1',
    name: 'Quarterly Tax',
    side: 'outflow',
    category: 'tax',
    amount: 3000,
    frequency: 'quarterly',
    startMonth: '2027-03',
    endMonth: '2027-09',
  };
  assert.equal(itemOccursInMonth(quarterly, '2027-02'), false);
  assert.equal(itemOccursInMonth(quarterly, '2027-03'), true);
  assert.equal(itemOccursInMonth(quarterly, '2027-04'), false);
  assert.equal(itemOccursInMonth(quarterly, '2027-06'), true);
  assert.equal(itemOccursInMonth(quarterly, '2027-09'), true);
  assert.equal(itemOccursInMonth(quarterly, '2027-12'), false);

  const oneTime: CashflowItem = {
    id: 'o1',
    name: 'Grant',
    side: 'inflow',
    category: 'grant',
    amount: 25000,
    frequency: 'one-time',
    startMonth: '2027-05',
  };
  assert.equal(itemOccursInMonth(oneTime, '2027-04'), false);
  assert.equal(itemOccursInMonth(oneTime, '2027-05'), true);
  assert.equal(itemOccursInMonth(oneTime, '2027-06'), false);

  const annual: CashflowItem = {
    id: 'a1',
    name: 'Insurance',
    side: 'outflow',
    category: 'other-outflow',
    amount: 2400,
    frequency: 'annual',
    startMonth: '2027-02',
  };
  assert.equal(itemOccursInMonth(annual, '2027-02'), true);
  assert.equal(itemOccursInMonth(annual, '2027-08'), false);
  assert.equal(itemOccursInMonth(annual, '2028-02'), true);
});

test('worked example: pre-loaded sample baseline and +5%/-10% scenario reconcile exactly', () => {
  const doc = createSampleDocument();
  const baseline = calculateProjection(doc, {
    ...BASELINE_SCENARIO,
    fundingMonth: doc.startMonth,
  });

  // Double-entry reconciliation check across all 24 months
  assert.equal(baseline.rows.length, 24);
  assert.equal(baseline.allReconciled, true);
  assert.equal(baseline.reconciliationDelta, 0);

  // Month 1 (2027-01): 180,000 + 18,500 - 29,500 = 169,000
  const m1 = baseline.rows[0];
  assert.equal(m1.month, '2027-01');
  assert.equal(m1.openingCash, 180_000);
  assert.equal(m1.inflows, 18_500);
  assert.equal(m1.outflows, 29_500);
  assert.equal(m1.netCashflow, -11_000);
  assert.equal(m1.closingCash, 169_000);

  // Month 2 (2027-02) includes $2,400 annual insurance
  const m2 = baseline.rows[1];
  assert.equal(m2.month, '2027-02');
  assert.equal(m2.outflows, 31_900);
  assert.equal(m2.closingCash, 155_600);

  // Month 3 (2027-03) includes $3,000 quarterly tax
  const m3 = baseline.rows[2];
  assert.equal(m3.month, '2027-03');
  assert.equal(m3.outflows, 32_500);
  assert.equal(m3.closingCash, 141_600);

  // Baseline runs out of cash in 2028-03 (Month 15) at 14.7 months
  assert.equal(baseline.zeroCashMonth, '2028-03');
  assert.equal(baseline.runwayMonths, 14.7);
  assert.equal(baseline.status, 'default-dead');
  assert.equal(baseline.rows[13].closingCash, 9_200);
  assert.equal(baseline.rows[14].closingCash, -4_800);

  // Scenario (+5% monthly revenue growth, -10% expense cut)
  const scenario = calculateProjection(doc);
  assert.equal(scenario.allReconciled, true);
  assert.equal(scenario.reconciliationDelta, 0);
  assert.equal(scenario.zeroCashMonth, null);
  assert.equal(scenario.runwayMonths, null);
  assert.equal(scenario.status, 'default-alive');
  assert.ok(scenario.lowestCash.amount > 100_000);
  assert.ok(scenario.breakEvenMonth !== null);

  // Verify exact Month 1 scenario numbers
  assert.equal(scenario.rows[0].inflows, 18_500);
  assert.equal(scenario.rows[0].outflows, 26_550);
  assert.equal(scenario.rows[0].netCashflow, -8_050);
  assert.equal(scenario.rows[0].closingCash, 171_950);

  // Print deterministic scenario values for worked example inspection
  // (assertions below lock them in once verified)
  assert.equal(scenario.lowestCash.month, '2027-09');
  assert.equal(scenario.breakEvenMonth, '2027-10');
});

test('funding injection lands in exact month and improves runway', () => {
  const doc = createSampleDocument();
  const injected = calculateProjection(doc, {
    monthlyRevenueGrowthPct: 0,
    expenseAdjustPct: 0,
    fundingInjection: 60_000,
    fundingMonth: '2027-06',
  });
  assert.equal(injected.allReconciled, true);
  const june = injected.rows.find((r) => r.month === '2027-06');
  assert.ok(june);
  assert.equal(june.fundingInjection, 60_000);
  assert.equal(june.inflows, 78_500);
  assert.ok(injected.runwayMonths !== null && injected.runwayMonths > 19);
});

test('watch status when cash stays >= 0 during horizon but still burning', () => {
  const doc: CashflowDocument = {
    schema: 'lumi-cashflow-runway-sheet',
    version: 1,
    currency: 'USD',
    startMonth: '2027-01',
    horizonMonths: 12,
    startingCash: 200_000,
    items: [
      {
        id: 'burn',
        name: 'Monthly burn',
        side: 'outflow',
        category: 'payroll',
        amount: 5_000,
        frequency: 'monthly',
        startMonth: '2027-01',
      },
    ],
    scenario: {
      monthlyRevenueGrowthPct: 0,
      expenseAdjustPct: 0,
      fundingInjection: 0,
      fundingMonth: '2027-01',
    },
  };
  const proj = calculateProjection(doc);
  assert.equal(proj.zeroCashMonth, null);
  assert.equal(proj.status, 'watch');
  assert.equal(proj.finalClosingCash, 140_000);
});

test('zero starting cash with net burn yields 0 runway', () => {
  const doc = createSampleDocument();
  doc.startingCash = 0;
  const proj = calculateProjection(doc, {
    ...BASELINE_SCENARIO,
    fundingMonth: doc.startMonth,
  });
  assert.equal(proj.runwayMonths, 0);
  assert.equal(proj.zeroCashMonth, '2027-01');
  assert.equal(proj.status, 'default-dead');
});

test('validateCashflowItemInput rejects invalid entries and accepts valid ones', () => {
  assert.deepEqual(
    validateCashflowItemInput(
      {
        name: '   ',
        side: 'inflow',
        category: 'revenue',
        amountRaw: '500',
        frequency: 'monthly',
        startMonth: '2027-01',
      },
      0,
    ),
    { ok: false, errorCode: 'NAME_REQUIRED' },
  );

  assert.deepEqual(
    validateCashflowItemInput(
      {
        name: 'A'.repeat(BOUNDS.maxNameLength + 1),
        side: 'inflow',
        category: 'revenue',
        amountRaw: '500',
        frequency: 'monthly',
        startMonth: '2027-01',
      },
      0,
    ),
    { ok: false, errorCode: 'NAME_TOO_LONG' },
  );

  assert.deepEqual(
    validateCashflowItemInput(
      {
        name: 'Seed',
        side: 'inflow',
        category: 'grant',
        amountRaw: '-100',
        frequency: 'one-time',
        startMonth: '2027-01',
      },
      0,
    ),
    { ok: false, errorCode: 'AMOUNT_INVALID' },
  );

  assert.deepEqual(
    validateCashflowItemInput(
      {
        name: 'Contractor',
        side: 'outflow',
        category: 'payroll',
        amountRaw: '4000',
        frequency: 'monthly',
        startMonth: '2027-05',
        endMonthRaw: '2027-04',
      },
      0,
    ),
    { ok: false, errorCode: 'END_BEFORE_START' },
  );

  assert.deepEqual(
    validateCashflowItemInput(
      {
        name: 'Limit test',
        side: 'inflow',
        category: 'revenue',
        amountRaw: '100',
        frequency: 'monthly',
        startMonth: '2027-01',
      },
      BOUNDS.maxItems,
    ),
    { ok: false, errorCode: 'ITEM_LIMIT' },
  );

  const ok = validateCashflowItemInput(
    {
      name: 'Retainer Client',
      side: 'inflow',
      category: 'services',
      amountRaw: '6500.5',
      frequency: 'monthly',
      startMonth: '2027-02',
      endMonthRaw: '2027-12',
    },
    3,
  );
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.item.amount, 6500.5);
    assert.equal(ok.item.endMonth, '2027-12');
  }
});

test('JSON export/import round-trips cleanly and rejects corrupted payloads', () => {
  const doc = createSampleDocument();
  const json = exportDocumentJson(doc);
  const parsed = importDocumentJson(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.document.currency, 'USD');
    assert.equal(parsed.document.startingCash, 180_000);
    assert.equal(parsed.document.items.length, doc.items.length);
    assert.equal(parsed.document.scenario.monthlyRevenueGrowthPct, 5);
  }

  assert.deepEqual(importDocumentJson('not json'), { ok: false, errorCode: 'INVALID_JSON' });
  assert.deepEqual(importDocumentJson('{"schema":"wrong","version":1}'), {
    ok: false,
    errorCode: 'INVALID_SCHEMA',
  });
  assert.deepEqual(importDocumentJson('{"schema":"lumi-cashflow-runway-sheet","version":99}'), {
    ok: false,
    errorCode: 'UNSUPPORTED_VERSION',
  });
  assert.deepEqual(importDocumentJson(' '.repeat(BOUNDS.maxJsonBytes + 10)), {
    ok: false,
    errorCode: 'TOO_LARGE',
  });

  const badCurrency = { ...doc, currency: 'XYZ' };
  assert.deepEqual(importDocumentJson(JSON.stringify(badCurrency)), {
    ok: false,
    errorCode: 'INVALID_CURRENCY',
  });

  const badHorizon = { ...doc, horizonMonths: 15 };
  assert.deepEqual(importDocumentJson(JSON.stringify(badHorizon)), {
    ok: false,
    errorCode: 'INVALID_HORIZON',
  });

  const dupIds = {
    ...doc,
    items: [doc.items[0], { ...doc.items[0] }],
  };
  assert.deepEqual(importDocumentJson(JSON.stringify(dupIds)), {
    ok: false,
    errorCode: 'DUPLICATE_ITEM_ID',
  });

  const sideMismatch = {
    ...doc,
    items: [{ ...doc.items[0], side: 'outflow', category: 'revenue' }],
  };
  assert.deepEqual(importDocumentJson(JSON.stringify(sideMismatch)), {
    ok: false,
    errorCode: 'INVALID_ITEM',
  });
});

test('CSV export follows RFC 4180 CRLF and includes reconciliation columns', () => {
  const doc = createSampleDocument();
  const base = calculateProjection(doc, { ...BASELINE_SCENARIO, fundingMonth: doc.startMonth });
  const scen = calculateProjection(doc);
  const csv = buildCsvProjection(base.rows, scen.rows, doc.currency);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 25); // header + 24 months
  assert.ok(lines[0].startsWith('Month,Currency,Opening_Cash,Inflows,Outflows'));
  assert.ok(lines[1].endsWith(',TRUE'));
});

test('SVG chart geometry helpers generate finite non-empty coordinates', () => {
  const doc = createSampleDocument();
  const base = calculateProjection(doc, { ...BASELINE_SCENARIO, fundingMonth: doc.startMonth });
  const scen = calculateProjection(doc);

  const curve = computeRunwayCurveGeometry(base.rows, scen.rows, doc.startingCash, 680, 270);
  assert.equal(curve.baselinePoints.length, 24);
  assert.equal(curve.scenarioPoints.length, 24);
  assert.ok(curve.baselinePath.startsWith('M'));
  assert.ok(curve.scenarioPath.startsWith('M'));
  assert.ok(Number.isFinite(curve.zeroY));
  assert.ok(curve.dangerHeight >= 0);

  const bars = computeGroupedBarGeometry(scen.rows, 680, 250);
  assert.equal(bars.bars.length, 24);
  assert.ok(bars.yTicks.length >= 2);
  for (const bar of bars.bars) {
    assert.ok(Number.isFinite(bar.inflowY) && bar.inflowH >= 0);
    assert.ok(Number.isFinite(bar.outflowY) && bar.outflowH >= 0);
  }
});
