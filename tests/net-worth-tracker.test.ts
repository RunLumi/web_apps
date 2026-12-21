import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_ID,
  BOUNDS,
  buildCsvLedger,
  calculateMilestones,
  calculateRunwayMonths,
  calculateSnapshotSeries,
  calculateSnapshotTotals,
  calculateTimelineMetrics,
  computeDonutArcs,
  computeTrajectoryGeometry,
  createSampleDocument,
  csvCell,
  exportDocumentJson,
  importDocumentJson,
  isValidIsoDate,
  SCHEMA_VERSION,
  validateItemInput,
  type BalanceItem,
  type Snapshot,
} from '../src/apps/net-worth-tracker/netWorth.ts';

describe('net-worth-tracker sample & worked example verification', () => {
  it('matches all worked example totals for Dec 2026, Nov 2026, and Jul 2026', () => {
    const doc = createSampleDocument();
    const series = calculateSnapshotSeries(doc.snapshots);
    assert.equal(series.length, 6);

    const jul = series[0];
    const nov = series[4];
    const dec = series[5];

    // Jul 2026
    assert.equal(jul.totals.totalAssets, 536_500);
    assert.equal(jul.totals.totalLiabilities, 286_500);
    assert.equal(jul.totals.netWorth, 250_000);

    // Nov 2026
    assert.equal(nov.totals.totalAssets, 557_400);
    assert.equal(nov.totals.totalLiabilities, 276_400);
    assert.equal(nov.totals.netWorth, 281_000);

    // Dec 2026 (matches worked example in en.json & vi.json)
    assert.equal(dec.totals.assetByCategory.cash, 35_000);
    assert.equal(dec.totals.assetByCategory.retirement, 116_000);
    assert.equal(dec.totals.assetByCategory.brokerage, 48_000);
    assert.equal(dec.totals.assetByCategory['real-estate'], 340_000);
    assert.equal(dec.totals.assetByCategory.vehicles, 19_000);
    assert.equal(dec.totals.assetByCategory.crypto, 8_000);
    assert.equal(dec.totals.totalAssets, 566_000);

    assert.equal(dec.totals.liabilityByCategory.mortgage, 248_000);
    assert.equal(dec.totals.liabilityByCategory['auto-loan'], 9_500);
    assert.equal(dec.totals.liabilityByCategory['student-loans'], 14_000);
    assert.equal(dec.totals.liabilityByCategory['credit-cards'], 2_500);
    assert.equal(dec.totals.liabilityByCategory['other-debt'], 0);
    assert.equal(dec.totals.totalLiabilities, 274_000);

    assert.equal(dec.totals.netWorth, 292_000);
    assert.ok(dec.totals.debtToAssetRatio !== null);
    assert.equal(Math.round(dec.totals.debtToAssetRatio * 1000) / 10, 48.4);

    assert.equal(dec.totals.liquidAssets, 83_000);
    assert.equal(dec.totals.liquidLiabilities, 2_500);
    assert.equal(dec.totals.liquidNetWorth, 80_500);

    const runway = calculateRunwayMonths(dec.totals.liquidAssets, doc.monthlyExpenses);
    assert.equal(runway, 20);

    const metrics = calculateTimelineMetrics(series);
    assert.equal(metrics.momChange, 11_000);
    assert.ok(metrics.momChangePct !== null);
    assert.equal(Math.round(metrics.momChangePct * 1000) / 10, 3.9);
    assert.equal(metrics.periodChange, 42_000);
    assert.ok(metrics.periodChangePct !== null);
    assert.equal(Math.round(metrics.periodChangePct * 1000) / 10, 16.8);
    assert.ok(metrics.monthlyPace !== null && metrics.monthlyPace > 8_000);
    assert.ok(metrics.cagr !== null && metrics.cagr > 0.3);
  });
});

describe('ratios, totals, and boundary cases', () => {
  it('handles empty balance sheet cleanly', () => {
    const totals = calculateSnapshotTotals([]);
    assert.equal(totals.totalAssets, 0);
    assert.equal(totals.totalLiabilities, 0);
    assert.equal(totals.netWorth, 0);
    assert.equal(totals.debtToAssetRatio, 0);
    assert.equal(calculateRunwayMonths(totals.liquidAssets, 0), null);
  });

  it('returns null debt-to-asset ratio when debt exists without assets', () => {
    const items: BalanceItem[] = [
      { id: 'd1', name: 'Card', side: 'liability', category: 'credit-cards', value: 5_000, liquidity: 'liquid' },
    ];
    const totals = calculateSnapshotTotals(items);
    assert.equal(totals.netWorth, -5_000);
    assert.equal(totals.debtToAssetRatio, null);
    assert.equal(totals.liquidNetWorth, -5_000);
  });

  it('handles single snapshot and negative-base timeline without NaN', () => {
    const snaps: Snapshot[] = [
      {
        id: 's1',
        date: '2026-01-01',
        label: 'Jan',
        items: [
          { id: 'd1', name: 'Loan', side: 'liability', category: 'student-loans', value: 20_000, liquidity: 'illiquid' },
        ],
      },
    ];
    const single = calculateTimelineMetrics(calculateSnapshotSeries(snaps));
    assert.equal(single.momChange, null);
    assert.equal(single.cagr, null);
    assert.equal(single.monthlyPace, null);

    snaps.push({
      id: 's2',
      date: '2026-07-01',
      label: 'Jul',
      items: [
        { id: 'a1', name: 'Savings', side: 'asset', category: 'cash', value: 10_000, liquidity: 'liquid' },
      ],
    });
    const pair = calculateTimelineMetrics(calculateSnapshotSeries(snaps));
    assert.equal(pair.periodChange, 30_000);
    assert.equal(pair.periodChangePct, null);
    assert.equal(pair.cagr, null);
  });

  it('computes milestones progress, reached, and next target accurately', () => {
    const ms = calculateMilestones(292_000, [500_000, 100_000, 250_000, 100_000, 1_000_000, -50]);
    assert.deepEqual(ms.map((m) => m.target), [100_000, 250_000, 500_000, 1_000_000]);
    assert.equal(ms[0].reached, true);
    assert.equal(ms[1].reached, true);
    assert.equal(ms[2].isNext, true);
    assert.equal(ms[2].remaining, 208_000);
    assert.equal(ms[3].isNext, false);
    assert.ok(Math.abs(ms[2].progress - 0.584) < 0.001);
  });
});

describe('SVG geometry helpers', () => {
  it('computes donut arcs for empty, single-category, and multi-category assets', () => {
    const empty = calculateSnapshotTotals([]);
    assert.equal(computeDonutArcs(empty.assetByCategory).length, 0);

    const single = calculateSnapshotTotals([
      { id: 'a1', name: 'Cash', side: 'asset', category: 'cash', value: 10_000, liquidity: 'liquid' },
    ]);
    const singleArcs = computeDonutArcs(single.assetByCategory);
    assert.equal(singleArcs.length, 1);
    assert.equal(singleArcs[0].isFullCircle, true);
    assert.equal(singleArcs[0].share, 1);

    const doc = createSampleDocument();
    const dec = calculateSnapshotSeries(doc.snapshots)[5];
    const arcs = computeDonutArcs(dec.totals.assetByCategory);
    assert.equal(arcs.length, 6);
    const totalShare = arcs.reduce((acc, a) => acc + a.share, 0);
    assert.ok(Math.abs(totalShare - 1) < 1e-9);
  });

  it('computes trajectory geometry including negative net worth floor', () => {
    const snaps: Snapshot[] = [
      {
        id: 's1',
        date: '2026-01-01',
        label: 'Jan',
        items: [
          { id: 'a1', name: 'Cash', side: 'asset', category: 'cash', value: 5_000, liquidity: 'liquid' },
          { id: 'd1', name: 'Debt', side: 'liability', category: 'student-loans', value: 15_000, liquidity: 'illiquid' },
        ],
      },
    ];
    const geo = computeTrajectoryGeometry(calculateSnapshotSeries(snaps), 640, 260);
    assert.ok(geo.yMin < 0);
    assert.ok(geo.yMax > 0);
    assert.equal(geo.points.length, 1);
    assert.ok(geo.ticks.some((t) => t.value === 0));
    assert.ok(geo.points[0].netWorthY > geo.zeroY);
  });
});

describe('JSON import/export schema validation', () => {
  it('round-trips a full document cleanly', () => {
    const original = createSampleDocument();
    const json = exportDocumentJson(original);
    const res = importDocumentJson(json);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.doc.app, APP_ID);
      assert.equal(res.doc.schemaVersion, SCHEMA_VERSION);
      assert.equal(res.doc.snapshots.length, 6);
      assert.equal(res.doc.activeSnapshotId, 'snap-2026-12');
      assert.equal(res.doc.monthlyExpenses, 4_150);
    }
  });

  it('rejects malformed, oversized, and schema-invalid JSON payloads', () => {
    assert.deepEqual(importDocumentJson('x'.repeat(BOUNDS.maxImportChars + 1)), {
      ok: false,
      errorCode: 'TOO_LARGE',
    });
    assert.deepEqual(importDocumentJson('{not json'), {
      ok: false,
      errorCode: 'INVALID_JSON',
    });
    assert.deepEqual(importDocumentJson('[]'), {
      ok: false,
      errorCode: 'INVALID_SCHEMA',
    });
    assert.deepEqual(
      importDocumentJson(JSON.stringify({ ...createSampleDocument(), schemaVersion: 99 })),
      { ok: false, errorCode: 'UNSUPPORTED_VERSION' },
    );
    assert.deepEqual(
      importDocumentJson(JSON.stringify({ ...createSampleDocument(), currency: 'BTC' })),
      { ok: false, errorCode: 'INVALID_CURRENCY' },
    );
    assert.deepEqual(
      importDocumentJson(JSON.stringify({ ...createSampleDocument(), monthlyExpenses: -10 })),
      { ok: false, errorCode: 'INVALID_EXPENSES' },
    );
    assert.deepEqual(
      importDocumentJson(JSON.stringify({ ...createSampleDocument(), milestones: [-1] })),
      { ok: false, errorCode: 'INVALID_MILESTONES' },
    );
    assert.deepEqual(
      importDocumentJson(JSON.stringify({ ...createSampleDocument(), snapshots: [] })),
      { ok: false, errorCode: 'INVALID_SNAPSHOTS' },
    );
    assert.deepEqual(
      importDocumentJson(JSON.stringify({ ...createSampleDocument(), activeSnapshotId: 'missing' })),
      { ok: false, errorCode: 'INVALID_ACTIVE_SNAPSHOT' },
    );

    const dupSnap = createSampleDocument();
    dupSnap.snapshots[1].id = dupSnap.snapshots[0].id;
    assert.deepEqual(importDocumentJson(JSON.stringify(dupSnap)), {
      ok: false,
      errorCode: 'DUPLICATE_SNAPSHOT_ID',
    });

    const badDate = createSampleDocument();
    badDate.snapshots[0].date = '2026-02-29';
    assert.deepEqual(importDocumentJson(JSON.stringify(badDate)), {
      ok: false,
      errorCode: 'INVALID_DATE',
    });

    const badCategory = createSampleDocument();
    badCategory.snapshots[0].items[0].category = 'mortgage'; // liability category on asset
    assert.deepEqual(importDocumentJson(JSON.stringify(badCategory)), {
      ok: false,
      errorCode: 'INVALID_ITEM',
    });

    const dupItem = createSampleDocument();
    dupItem.snapshots[0].items[1].id = dupItem.snapshots[0].items[0].id;
    assert.deepEqual(importDocumentJson(JSON.stringify(dupItem)), {
      ok: false,
      errorCode: 'DUPLICATE_ITEM_ID',
    });
  });
});

describe('date/item validation and CSV ledger safety', () => {
  it('validates leap years and real calendar dates', () => {
    assert.equal(isValidIsoDate('2024-02-29'), true);
    assert.equal(isValidIsoDate('2026-02-29'), false);
    assert.equal(isValidIsoDate('2026-04-31'), false);
    assert.equal(isValidIsoDate('2026-12-01'), true);
  });

  it('validates line item input bounds', () => {
    assert.equal(
      validateItemInput({ name: '   ', side: 'asset', category: 'cash', value: 100, liquidity: 'liquid' }),
      'NAME_REQUIRED',
    );
    assert.equal(
      validateItemInput({ name: 'a'.repeat(81), side: 'asset', category: 'cash', value: 100, liquidity: 'liquid' }),
      'NAME_TOO_LONG',
    );
    assert.equal(
      validateItemInput({ name: 'House', side: 'asset', category: 'mortgage', value: 100, liquidity: 'illiquid' }),
      'INVALID_CATEGORY',
    );
    assert.equal(
      validateItemInput({ name: 'Cash', side: 'asset', category: 'cash', value: -5, liquidity: 'liquid' }),
      'INVALID_VALUE',
    );
    assert.equal(
      validateItemInput({ name: 'Cash', side: 'asset', category: 'cash', value: 100, liquidity: 'liquid' }),
      'ok',
    );
  });

  it('escapes commas/quotes and neutralizes spreadsheet formula injection in CSV', () => {
    assert.equal(csvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(csvCell('+cmd'), "'+cmd");
    assert.equal(csvCell('-100'), "'-100");
    assert.equal(csvCell('@evil'), "'@evil");
    assert.equal(csvCell('Checking, "Primary"'), '"Checking, ""Primary"""');

    const snaps: Snapshot[] = [
      {
        id: 's1',
        date: '2026-12-01',
        label: 'Dec 2026',
        items: [
          { id: 'a1', name: '=HYPERLINK("x")', side: 'asset', category: 'cash', value: 1234, liquidity: 'liquid' },
        ],
      },
    ];
    const csv = buildCsvLedger(snaps, 'USD');
    const lines = csv.split('\n');
    assert.equal(lines.length, 2);
    assert.ok(lines[1].includes('"\'=HYPERLINK(""x"")"'));
  });
});
