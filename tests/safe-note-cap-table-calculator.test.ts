import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildCapTableCsv,
  calculateCapTable,
  escapeCsvCell,
  exitSliderToValuation,
  exitValuationToSlider,
  PRESETS,
  type CapTableInput,
} from '../src/apps/safe-note-cap-table-calculator/capTable.ts';

const approx = (actual: number, expected: number, tol = 1e-4, msg?: string) => {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    msg ?? `Expected ${actual} to be within ${tol} of ${expected}`,
  );
};

describe('SAFE Note Post-Money Valuation & Cap Table Calculator', () => {
  it('computes Typical YC Seed preset exactly (pre-money option pool shuffle)', () => {
    const res = calculateCapTable(PRESETS['typical-yc-seed']);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const d = res.data;
    assert.equal(d.postMoneyValuation, 25_000_000);
    approx(d.seriesAOwnershipPct, 0.2, 1e-6);
    approx(d.optionPoolOwnershipPct, 0.1, 1e-6);
    approx(d.totalSafeOwnershipPct, 0.07, 1e-6);
    approx(d.founderOwnershipPct, 0.63, 1e-6);
    approx(d.founderDilutionPct, 0.37, 1e-6);
    approx(d.seriesAPrice, 1.575, 1e-5);
    approx(d.totalShares, 15_873_015.873, 1.0);

    // SAFE details
    const safe = d.safes[0];
    assert.equal(safe.trigger, 'cap');
    approx(safe.preSeriesAOwnershipPct, 0.1, 1e-6);
    approx(safe.effectivePrice, 0.9, 1e-6);
    approx(safe.shares, 1_111_111.111, 1.0);
    approx(safe.proRataNextRoundAmount, 500_000, 1.0);

    // Option pool mode comparison
    approx(d.poolModeComparison.preMoneyPoolFounderPct, 0.63, 1e-6);
    approx(d.poolModeComparison.postMoneyPoolFounderPct, 0.648, 1e-6);
    approx(d.poolModeComparison.founderPctSavedWithPostMoneyPool, 0.018, 1e-6);

    // Exit waterfall at $100M (all convert)
    assert.equal(d.waterfall.allConverted, true);
    assert.equal(d.waterfall.isPariPassu, false);
    const founderWf = d.waterfall.rows.find((r) => r.kind === 'founders')!;
    const safeWf = d.waterfall.rows.find((r) => r.kind === 'safe')!;
    const seriesAWf = d.waterfall.rows.find((r) => r.kind === 'series-a')!;
    const poolWf = d.waterfall.rows.find((r) => r.kind === 'option-pool')!;
    approx(founderWf.proceeds, 63_000_000, 1.0);
    approx(safeWf.proceeds, 7_000_000, 1.0);
    approx(safeWf.moic!, 7.0, 1e-4);
    approx(seriesAWf.proceeds, 20_000_000, 1.0);
    approx(seriesAWf.moic!, 4.0, 1e-4);
    approx(poolWf.proceeds, 10_000_000, 1.0);

    // Ownership sums to 100%
    const sumPct = d.rows.reduce((acc, r) => acc + r.ownershipPct, 0);
    approx(sumPct, 1.0, 1e-8);
  });

  it('computes Pre-Money vs Post-Money Shock accurately', () => {
    const res = calculateCapTable(PRESETS['pre-vs-post-shock']);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const d = res.data;
    // Post-money: two $2M @ $10M cap SAFEs = 40% pre-Series-A, founders 60% * 70% = 42%
    approx(d.comparison.allPostMoney.founderPct, 0.42, 1e-6);
    approx(d.comparison.allPostMoney.safesPct, 0.28, 1e-6);

    // Pre-money: T = 21,212,121.21, founders = 10M / T = 47.142857%
    approx(d.comparison.allPreMoney.founderPct, 10 / (14 / 0.66), 1e-6);
    approx(d.comparison.allPreMoney.safesPct, 4.8484848 / (14 / 0.66), 1e-5);

    // Founder shock: post-money loses ~5.14 percentage points
    approx(d.comparison.founderPctDiffPostVsPre, 0.42 - 10 / (14 / 0.66), 1e-6);
    assert.ok(d.comparison.founderPctDiffPostVsPre < -0.05);
    assert.ok(d.comparison.founderExitDiffPostVsPre < -5_000_000);
  });

  it('handles Uncapped MFN inheritance and discount-vs-cap trigger', () => {
    const res = calculateCapTable(PRESETS['uncapped-mfn-seed']);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const d = res.data;
    const mfn = d.safes[0];
    const preSeed = d.safes[1];
    const discBridge = d.safes[2];

    // MFN inherits $10M cap & 20% discount from Pre-Seed Fund
    assert.equal(mfn.resolvedCap, 10_000_000);
    assert.equal(mfn.inheritedCapFrom, 'Pre-Seed Fund');
    assert.equal(mfn.resolvedDiscountPct, 20);
    assert.equal(mfn.inheritedDiscountFrom, 'Pre-Seed Fund');

    // Discount bridge has no cap, only 20% discount
    assert.equal(discBridge.trigger, 'discount');
    approx(discBridge.effectivePrice, d.seriesAPrice * 0.8, 1e-6);

    // Pre-Seed and MFN both compare $10M cap vs 20% discount on $12M pre-money
    assert.equal(mfn.trigger, preSeed.trigger);
    approx(mfn.effectivePrice, preSeed.effectivePrice, 1e-6);

    const sumPct = d.rows.reduce((acc, r) => acc + r.ownershipPct, 0);
    approx(sumPct, 1.0, 1e-8);
    const sumExit = d.waterfall.rows.reduce((acc, r) => acc + r.proceeds, 0);
    approx(sumExit, d.waterfall.exitValuation, 1.0);
  });

  it('computes Stacked Post-Money SAFEs preset cleanly', () => {
    const res = calculateCapTable(PRESETS['stacked-post-money']);
    assert.equal(res.ok, true);
    if (!res.ok) return;

    const d = res.data;
    const sumPct = d.rows.reduce((acc, r) => acc + r.ownershipPct, 0);
    approx(sumPct, 1.0, 1e-8);
    const sumShares = d.rows.reduce((acc, r) => acc + r.shares, 0);
    approx(sumShares, d.totalShares, 1.0);
    const sumExit = d.waterfall.rows.reduce((acc, r) => acc + r.proceeds, 0);
    approx(sumExit, 150_000_000, 1.0);

    // Check cap ownerships sum before Series A: 0.5/8 + 2/12 + 1.5/15 = 0.0625 + 0.166667 + 0.1 = 0.329167
    const preASum = d.safes.reduce((acc, s) => acc + s.preSeriesAOwnershipPct, 0);
    approx(preASum, 0.5 / 8 + 2 / 12 + 1.5 / 15, 1e-5);
  });

  it('handles exit waterfall liquidation preference and pari-passu downside', () => {
    const base = PRESETS['typical-yc-seed'];

    // Exit at $5M (below $6M total preference -> pari passu)
    const low = calculateCapTable({ ...base, exitValuation: 5_000_000 });
    assert.equal(low.ok, true);
    if (!low.ok) return;
    assert.equal(low.data.waterfall.isPariPassu, true);
    assert.equal(low.data.waterfall.rows.find((r) => r.kind === 'founders')!.proceeds, 0);
    approx(low.data.waterfall.rows.find((r) => r.kind === 'safe')!.proceeds, 5_000_000 / 6, 1.0);
    approx(low.data.waterfall.rows.find((r) => r.kind === 'series-a')!.proceeds, (5_000_000 * 5) / 6, 1.0);

    // Exit at $15M (nobody converts; both take 1x pref)
    const mid = calculateCapTable({ ...base, exitValuation: 15_000_000 });
    assert.equal(mid.ok, true);
    if (!mid.ok) return;
    assert.equal(mid.data.waterfall.isPariPassu, false);
    assert.equal(mid.data.waterfall.allConverted, false);
    const midSafe = mid.data.waterfall.rows.find((r) => r.kind === 'safe')!;
    const midSeriesA = mid.data.waterfall.rows.find((r) => r.kind === 'series-a')!;
    const midFounders = mid.data.waterfall.rows.find((r) => r.kind === 'founders')!;
    assert.equal(midSafe.decision, 'preference');
    approx(midSafe.proceeds, 1_000_000, 1.0);
    assert.equal(midSeriesA.decision, 'preference');
    approx(midSeriesA.proceeds, 5_000_000, 1.0);
    const sumMid = mid.data.waterfall.rows.reduce((acc, r) => acc + r.proceeds, 0);
    approx(sumMid, 15_000_000, 1.0);
    assert.ok(midFounders.proceeds > 7_000_000 && midFounders.proceeds < 9_000_000);
  });

  it('handles zero SAFEs and down-round uncapped SAFEs (series-a trigger)', () => {
    const zeroSafe: CapTableInput = {
      founderShares: 10_000_000,
      existingOptionPoolShares: 0,
      safes: [],
      seriesAPreMoney: 20_000_000,
      seriesARaised: 5_000_000,
      targetOptionPoolPct: 10,
      optionPoolMode: 'pre-money',
      exitValuation: 50_000_000,
    };
    const r0 = calculateCapTable(zeroSafe);
    assert.equal(r0.ok, true);
    if (!r0.ok) return;
    approx(r0.data.founderOwnershipPct, 0.7, 1e-6);
    approx(r0.data.seriesAOwnershipPct, 0.2, 1e-6);
    approx(r0.data.optionPoolOwnershipPct, 0.1, 1e-6);

    const uncappedNoDisc: CapTableInput = {
      ...zeroSafe,
      safes: [
        {
          id: 'u1',
          name: 'Plain SAFE',
          amount: 1_000_000,
          valuationCap: null,
          discountPct: 0,
          type: 'post-money',
          proRata: false,
        },
      ],
    };
    const r1 = calculateCapTable(uncappedNoDisc);
    assert.equal(r1.ok, true);
    if (!r1.ok) return;
    assert.equal(r1.data.safes[0].trigger, 'series-a');
    approx(r1.data.safes[0].effectivePrice, r1.data.seriesAPrice, 1e-6);
  });

  it('validates invalid bounds and prevents impossible dilution', () => {
    const base = PRESETS['typical-yc-seed'];
    assert.deepEqual(calculateCapTable({ ...base, founderShares: 0 }), {
      ok: false,
      error: 'err_founderSharesRange',
    });
    assert.deepEqual(calculateCapTable({ ...base, seriesAPreMoney: Number.NaN }), {
      ok: false,
      error: 'err_invalidNumber',
    });
    assert.equal(
      calculateCapTable({
        ...base,
        seriesAPreMoney: 1_000_000,
        seriesARaised: 9_000_000, // 90%
        targetOptionPoolPct: 15, // + 15% = 105%
        optionPoolMode: 'pre-money',
      }).ok,
      false,
    );
    assert.equal(
      calculateCapTable({
        ...base,
        safes: [
          {
            id: 'x',
            name: 'Over-subscribed',
            amount: 10_000_000,
            valuationCap: 10_000_000,
            discountPct: 0,
            type: 'post-money',
            proRata: false,
          },
        ],
      }).ok,
      false,
    );
    assert.equal(
      calculateCapTable({
        ...base,
        safes: [{ ...base.safes[0], discountPct: 60 }],
      }).ok,
      false,
    );
  });

  it('escapes CSV formula injection and builds clean CSV', () => {
    assert.equal(escapeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
    assert.equal(escapeCsvCell('+1+2'), "'+1+2");
    assert.equal(escapeCsvCell('-100'), "'-100");
    assert.equal(escapeCsvCell('@SUM(A1)'), "'@SUM(A1)");
    assert.equal(escapeCsvCell('Normal Name'), 'Normal Name');
    assert.equal(escapeCsvCell('A, B'), '"A, B"');

    const res = calculateCapTable(PRESETS['typical-yc-seed']);
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const csv = buildCapTableCsv(res.data, {
      stakeholder: 'Stakeholder',
      type: 'Type',
      invested: 'Invested',
      effectivePrice: 'Price',
      trigger: 'Trigger',
      shares: 'Shares',
      ownershipPct: 'Ownership',
      exitProceeds: 'Exit',
      moic: 'MOIC',
      founders: 'Founders',
      seriesA: 'Series A',
      optionPool: 'Option pool',
      safePost: 'Post-Money SAFE',
      safePre: 'Pre-Money SAFE',
      safeMfn: 'MFN SAFE',
      triggerCap: 'Cap',
      triggerDiscount: 'Discount',
      triggerSeriesA: 'Series A',
    });
    const lines = csv.split('\n');
    assert.equal(lines.length, 5); // header + 4 rows
    assert.ok(lines[2].includes('YC Seed SAFE'));
    assert.ok(lines[2].includes('7.00%'));
    assert.ok(lines[2].includes('7.00x'));
  });

  it('maps exit slider values logarithmically between $5M and $1B', () => {
    assert.equal(exitSliderToValuation(0), 5_000_000);
    assert.equal(exitSliderToValuation(100), 1_000_000_000);
    const s = exitValuationToSlider(100_000_000);
    const v = exitSliderToValuation(s);
    approx(v, 100_000_000, 10_000_000);
  });
});
