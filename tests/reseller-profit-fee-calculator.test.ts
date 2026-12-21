import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  buildComparisonCsv,
  buildComparisonSummary,
  calculateComparison,
  DEFAULT_INPUT,
  DEFAULT_SETTINGS,
  evaluatePlatform,
  PLATFORM_ORDER,
  PRESETS,
  round2,
  solveMinimumListPrice,
  type PlatformId,
} from '../src/apps/reseller-profit-fee-calculator/fees.ts';

function getPlatform(result: ReturnType<typeof calculateComparison>, id: PlatformId) {
  assert.equal(result.ok, true);
  const found = result.data.platforms.find((p) => p.id === id);
  assert.ok(found, `Missing platform ${id}`);
  return found;
}

describe('reseller-profit-fee-calculator: exact worked examples & accounting', () => {
  it('matches the Vintage Hoodie worked example across all 8 platforms', () => {
    const res = calculateComparison(DEFAULT_INPUT, DEFAULT_SETTINGS);
    assert.equal(res.ok, true);
    assert.equal(res.data.winnerId, 'vinted');
    assert.equal(res.data.platforms.length, 8);

    const expected: Record<
      PlatformId,
      { fee: number; ship: number; net: number; be: number; target: number }
    > = {
      vinted: { fee: 0, ship: 0.75, net: 52.25, be: 12.75, target: 47.75 },
      depop: { fee: 2.76, ship: 9.25, net: 40.99, be: 22.5, target: 58.79 },
      poshmark: { fee: 13, ship: 0.75, net: 39.25, be: 15.94, target: 59.69 },
      facebook: { fee: 6.5, ship: 9.25, net: 37.25, be: 23.61, target: 62.5 },
      etsy: { fee: 6.78, ship: 9.25, net: 36.97, be: 24.03, target: 62.81 },
      grailed: { fee: 8.78, ship: 9.25, net: 34.97, be: 24.91, target: 65.03 },
      mercari: { fee: 9.03, ship: 9.25, net: 34.72, be: 25.03, target: 65.32 },
      ebay: { fee: 9.66, ship: 9.25, net: 34.09, be: 25.24, target: 66.06 },
    };

    for (const id of PLATFORM_ORDER) {
      const row = getPlatform(res, id);
      const exp = expected[id];
      assert.equal(row.platformFees, exp.fee, `${id} platformFees`);
      assert.equal(row.totalShippingAndPackaging, exp.ship, `${id} shippingPack`);
      assert.equal(row.netProfit, exp.net, `${id} netProfit`);
      assert.equal(row.breakEvenPrice, exp.be, `${id} breakEven`);
      assert.equal(row.targetListPrice, exp.target, `${id} targetListPrice`);
      // Exact accounting identity check
      const recomputed = round2(
        row.grossRevenue -
          row.itemCost -
          row.platformFees -
          row.adBoostFee -
          row.totalShippingAndPackaging,
      );
      assert.equal(row.netProfit, recomputed, `${id} accounting identity`);
    }

    assert.equal(res.data.profitSpread, round2(52.25 - 34.09));
  });

  it('excludes 0%-fee platforms from winner highlight when includeZeroFeeInRanking is false', () => {
    const hoodieRes = calculateComparison(DEFAULT_INPUT, DEFAULT_SETTINGS, {
      includeZeroFeeInRanking: false,
    });
    assert.equal(hoodieRes.ok, true);
    assert.equal(hoodieRes.data.winnerId, 'depop');
    assert.equal(hoodieRes.data.runnerUpId, 'poshmark');

    const teePreset = PRESETS.find((p) => p.id === 'tee');
    assert.ok(teePreset);
    const teeRes = calculateComparison(teePreset.input, DEFAULT_SETTINGS, {
      includeZeroFeeInRanking: false,
    });
    assert.equal(teeRes.ok, true);
    assert.equal(teeRes.data.winnerId, 'poshmark');
    assert.equal(getPlatform(teeRes, 'poshmark').netProfit, 7.65);
    assert.equal(getPlatform(teeRes, 'poshmark').platformFees, 2.95);
    assert.equal(getPlatform(teeRes, 'poshmark').tierKey, 'poshFlatUnder15');
  });

  it('handles all 4 presets with exact penny accounting', () => {
    for (const preset of PRESETS) {
      const settings =
        preset.ebayCategoryRatePct !== undefined
          ? { ...DEFAULT_SETTINGS, ebayCategoryRatePct: preset.ebayCategoryRatePct }
          : DEFAULT_SETTINGS;
      const res = calculateComparison(preset.input, settings);
      assert.equal(res.ok, true, `preset ${preset.id}`);
      for (const row of res.data.platforms) {
        const sum = round2(
          row.netProfit +
            row.itemCost +
            row.platformFees +
            row.adBoostFee +
            row.totalShippingAndPackaging,
        );
        assert.equal(sum, row.grossRevenue, `${preset.id}:${row.id} revenue sum`);
      }
      // Ranking must be sorted descending by netProfit
      for (let i = 1; i < res.data.platforms.length; i++) {
        assert.ok(
          res.data.platforms[i - 1].netProfit >= res.data.platforms[i].netProfit,
          `${preset.id} sorted rank`,
        );
      }
    }
  });
});

describe('reseller-profit-fee-calculator: platform-specific rules & cliffs', () => {
  it('models eBay tax-in-fee-base toggle, $10 fixed-fee step, and promoted ads', () => {
    const withTax = evaluatePlatform('ebay', DEFAULT_INPUT, {
      ...DEFAULT_SETTINGS,
      ebayIncludeTaxInFeeBase: true,
    });
    const noTax = evaluatePlatform('ebay', DEFAULT_INPUT, {
      ...DEFAULT_SETTINGS,
      ebayIncludeTaxInFeeBase: false,
    });
    assert.equal(withTax.platformFees, 9.66);
    assert.equal(noTax.platformFees, 9.01);
    assert.equal(round2(withTax.platformFees - noTax.platformFees), 0.65);

    const lowOrder = evaluatePlatform(
      'ebay',
      { ...DEFAULT_INPUT, listPrice: 8, buyerSalesTaxPct: 0 },
      DEFAULT_SETTINGS,
    );
    assert.equal(lowOrder.tierKey, 'ebayLowOrder');
    assert.equal(lowOrder.sellingFee, round2(8 * 0.1325 + 0.3));

    const promoted = evaluatePlatform('ebay', DEFAULT_INPUT, {
      ...DEFAULT_SETTINGS,
      ebayPromotedPct: 5,
    });
    assert.equal(promoted.adBoostFee, round2(69.88 * 0.05));
    assert.equal(promoted.netProfit, round2(withTax.netProfit - promoted.adBoostFee));
  });

  it('models Poshmark shipping discount and $15 flat-fee cliff', () => {
    const freeShip = evaluatePlatform('poshmark', DEFAULT_INPUT, {
      ...DEFAULT_SETTINGS,
      poshShippingDiscount: 7.97,
    });
    assert.equal(freeShip.totalShippingAndPackaging, round2(7.97 + 0.75));
    assert.equal(freeShip.netProfit, round2(39.25 - 7.97));

    // Dead-zone test: itemCost=12.04, packaging=0, discount=0, targetProfit=0
    // At $14.99 -> fee $2.95 -> net = $12.04 - $12.04 = $0.00 (feasible!)
    // At $15.00 -> fee $3.00 -> net = $12.00 - $12.04 = -$0.04 (infeasible cliff!)
    const cliffInput = {
      ...DEFAULT_INPUT,
      itemCost: 12.04,
      packagingCost: 0,
      buyerShipping: 0,
      sellerShippingCost: 0,
    };
    const cliffPrice = solveMinimumListPrice(
      'poshmark',
      cliffInput,
      { ...DEFAULT_SETTINGS, poshShippingDiscount: 0 },
      0,
    );
    assert.equal(cliffPrice, 14.99);
    assert.equal(
      evaluatePlatform('poshmark', { ...cliffInput, listPrice: 15 }, { ...DEFAULT_SETTINGS, poshShippingDiscount: 0 }).netProfit,
      -0.04,
    );
  });

  it('models Depop US 0% vs legacy 10% and 8% boosted listings', () => {
    const usBase = evaluatePlatform('depop', DEFAULT_INPUT, DEFAULT_SETTINGS);
    const legacy = evaluatePlatform('depop', DEFAULT_INPUT, {
      ...DEFAULT_SETTINGS,
      depopMode: 'legacy',
      depopSellingFeePct: 10,
    });
    assert.equal(usBase.sellingFee, 0);
    assert.equal(legacy.sellingFee, 6.5);
    assert.equal(legacy.netProfit, round2(usBase.netProfit - 6.5));

    const boosted = evaluatePlatform('depop', DEFAULT_INPUT, {
      ...DEFAULT_SETTINGS,
      depopBoosted: true,
      depopBoostPct: 8,
    });
    assert.equal(boosted.adBoostFee, round2(69.88 * 0.08));
  });

  it('models Etsy listing fee and Offsite Ads 12% / 15%', () => {
    const base = evaluatePlatform('etsy', DEFAULT_INPUT, DEFAULT_SETTINGS);
    assert.equal(base.fixedListingFee, 0.2);
    assert.equal(base.adBoostFee, 0);

    const offsite15 = evaluatePlatform('etsy', DEFAULT_INPUT, {
      ...DEFAULT_SETTINGS,
      etsyOffsiteAdsPct: 15,
    });
    assert.equal(offsite15.adBoostFee, round2(65 * 0.15));
    assert.equal(offsite15.tierKey, 'etsyOffsiteAds');
  });

  it('models Facebook Marketplace $0.80 minimum fee tier and local 0% pickup', () => {
    const smallShipped = evaluatePlatform(
      'facebook',
      { ...DEFAULT_INPUT, listPrice: 5, buyerShipping: 0 },
      DEFAULT_SETTINGS,
    );
    assert.equal(smallShipped.sellingFee, 0.8);
    assert.equal(smallShipped.tierKey, 'fbMinFeeTier');

    const local = evaluatePlatform('facebook', DEFAULT_INPUT, {
      ...DEFAULT_SETTINGS,
      fbMode: 'local',
    });
    assert.equal(local.platformFees, 0);
    assert.equal(local.shippingOutlay, 0);
    assert.equal(local.isZeroFeePlatform, true);
    assert.equal(local.netProfit, 52.25);
  });
});

describe('reseller-profit-fee-calculator: reverse solver accuracy & edge cases', () => {
  it('solves the exact minimum penny list price for every platform across multiple targets', () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      ebayPromotedPct: 3,
      depopBoosted: true,
      etsyOffsiteAdsPct: 12,
      poshShippingDiscount: 1.99,
    };
    const targets = [0, 10, 35, 120];
    for (const id of PLATFORM_ORDER) {
      for (const target of targets) {
        const solved = solveMinimumListPrice(id, DEFAULT_INPUT, settings, target);
        assert.notEqual(solved, null, `${id} target=${target}`);
        const atSolved = evaluatePlatform(
          id,
          { ...DEFAULT_INPUT, listPrice: solved! },
          settings,
        );
        assert.ok(
          atSolved.netProfit >= target - 1e-9,
          `${id} target=${target} at ${solved}: net=${atSolved.netProfit}`,
        );
        if (solved! > 0.01) {
          const below = evaluatePlatform(
            id,
            { ...DEFAULT_INPUT, listPrice: round2(solved! - 0.01) },
            settings,
          );
          assert.ok(
            below.netProfit < target - 1e-9,
            `${id} target=${target} one cent below (${round2(solved! - 0.01)}) should miss target, got ${below.netProfit}`,
          );
        }
      }
    }
  });

  it('returns null ROI when itemCost (COGS) is 0', () => {
    const res = calculateComparison({ ...DEFAULT_INPUT, itemCost: 0 }, DEFAULT_SETTINGS);
    assert.equal(res.ok, true);
    for (const row of res.data.platforms) {
      assert.equal(row.roiOnCogsPct, null);
    }
  });

  it('validates bounds and rejects invalid inputs with typed errors', () => {
    assert.deepEqual(
      calculateComparison({ ...DEFAULT_INPUT, listPrice: Number.NaN }, DEFAULT_SETTINGS),
      { ok: false, error: 'invalidNumber' },
    );
    assert.deepEqual(
      calculateComparison({ ...DEFAULT_INPUT, listPrice: 0 }, DEFAULT_SETTINGS),
      { ok: false, error: 'listPriceRange' },
    );
    assert.deepEqual(
      calculateComparison({ ...DEFAULT_INPUT, itemCost: -1 }, DEFAULT_SETTINGS),
      { ok: false, error: 'itemCostRange' },
    );
    assert.deepEqual(
      calculateComparison({ ...DEFAULT_INPUT, buyerShipping: 2000 }, DEFAULT_SETTINGS),
      { ok: false, error: 'shippingRange' },
    );
    assert.deepEqual(
      calculateComparison({ ...DEFAULT_INPUT, packagingCost: 600 }, DEFAULT_SETTINGS),
      { ok: false, error: 'packagingRange' },
    );
    assert.deepEqual(
      calculateComparison({ ...DEFAULT_INPUT, buyerSalesTaxPct: 30 }, DEFAULT_SETTINGS),
      { ok: false, error: 'salesTaxRange' },
    );
    assert.deepEqual(
      calculateComparison({ ...DEFAULT_INPUT, targetProfit: -5 }, DEFAULT_SETTINGS),
      { ok: false, error: 'targetProfitRange' },
    );
    assert.deepEqual(
      calculateComparison(DEFAULT_INPUT, { ...DEFAULT_SETTINGS, ebayCategoryRatePct: 60 }),
      { ok: false, error: 'feeRateRange' },
    );
    assert.deepEqual(
      calculateComparison(DEFAULT_INPUT, {
        ...DEFAULT_SETTINGS,
        ebayCategoryRatePct: 50,
        ebayPromotedPct: 50,
      }),
      { ok: false, error: 'combinedRateTooHigh' },
    );
  });
});

describe('reseller-profit-fee-calculator: CSV, summary, and locale parity', () => {
  it('builds safe CSV output and readable summary text', () => {
    const res = calculateComparison(DEFAULT_INPUT, DEFAULT_SETTINGS);
    assert.equal(res.ok, true);
    const names: Record<PlatformId, string> = {
      ebay: '=eBay',
      poshmark: 'Poshmark',
      depop: 'Depop',
      mercari: 'Mercari',
      grailed: 'Grailed',
      etsy: 'Etsy',
      vinted: 'Vinted',
      facebook: 'Facebook Marketplace',
    };
    const csv = buildComparisonCsv(res.data.platforms, names, {
      platform: 'Platform',
      revenue: 'Revenue',
      platformFees: 'Fees',
      adBoost: 'Ads',
      shippingPack: 'Shipping',
      itemCost: 'COGS',
      netProfit: 'Net Profit',
      marginPct: 'Margin %',
      roiPct: 'ROI %',
      effectiveFeePct: 'Fee %',
      breakEven: 'Break-Even',
      targetPrice: 'Target',
    });
    const lines = csv.split('\n');
    assert.equal(lines.length, 9);
    assert.ok(csv.includes('"\'=eBay"'), 'CSV should neutralize formula prefix');

    const summary = buildComparisonSummary(res.data, names, {
      header: 'Comparison',
      winner: 'Winner',
      netProfit: 'Net',
      fees: 'Fees',
      targetLabel: 'Target',
      targetPrefix: 'list',
    });
    assert.ok(summary.includes('Winner: Vinted ($52.25)'));
    assert.ok(summary.includes('list $66.06'));
  });

  it('maintains strict en.json / vi.json ui parity with zero empty values or TODOs', () => {
    const enRaw = readFileSync(
      new URL('../src/apps/reseller-profit-fee-calculator/locales/en.json', import.meta.url),
      'utf8',
    );
    const viRaw = readFileSync(
      new URL('../src/apps/reseller-profit-fee-calculator/locales/vi.json', import.meta.url),
      'utf8',
    );
    assert.equal(/TODO/i.test(enRaw), false);
    assert.equal(/TODO/i.test(viRaw), false);

    const en = JSON.parse(enRaw) as {
      steps: string[];
      faqs: { q: string; a: string }[];
      ui: Record<string, string>;
    };
    const vi = JSON.parse(viRaw) as {
      steps: string[];
      faqs: { q: string; a: string }[];
      ui: Record<string, string>;
    };

    assert.equal(en.steps.length, 3);
    assert.equal(vi.steps.length, 3);
    assert.equal(en.faqs.length, 3);
    assert.equal(vi.faqs.length, 3);

    const enKeys = Object.keys(en.ui).sort();
    const viKeys = Object.keys(vi.ui).sort();
    assert.deepEqual(enKeys, viKeys);

    for (const key of enKeys) {
      assert.ok(en.ui[key].trim().length > 0, `Empty en ui.${key}`);
      assert.ok(vi.ui[key].trim().length > 0, `Empty vi ui.${key}`);
    }
  });
});
